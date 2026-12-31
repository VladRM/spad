/**
 * Pose + sword tracking, off the render thread.
 * Rule: at most one frame in work and it is always the newest one; anything older is closed unread.
 */
import { PoseLandmarker } from '@mediapipe/tasks-vision';
import { SaberCalibrator } from './calibrate.ts';
import { CutDetector } from './cuts.ts';
import { meanLuma, PlaneReader, readProbe } from './planes.ts';
import { SaberTracker } from './saber.ts';
import { absNow, type CalState, type Cut, type Delegate, type FromWorker, type InitMsg, type Landmarks, type SaberState, type ToWorker } from './types.ts';

/** Private between source.ts and this file: the page took delivery of one TrackMsg. */
type Inbox = ToWorker | { type: 'ack' };

const post = (m: FromWorker, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(m, transfer);

// MediaPipe reports usage statistics to a Google server once a minute and on close, with no switch to turn it off.
// Nothing may leave this computer, so this worker can only talk to the place it was loaded from. MediaPipe gives up
// logging after the first refusal.
const own = (u: string) => { const x = new URL(u, self.location.href); return x.protocol === 'blob:' || x.protocol === 'data:' || x.origin === self.location.origin; };
const realFetch = self.fetch.bind(self);
self.fetch = (input, init) => own(input instanceof Request ? input.url : String(input)) ? realFetch(input, init) : Promise.reject(new TypeError('blocked: not local'));

// This is a module worker, where importScripts() throws. MediaPipe then looks for `self.import`, which also keeps the
// bundler from rewriting the URL of its (ES module) wasm loader. The loader publishes itself in a global that MediaPipe
// clears after use, and a module runs only once, so the global has to be put back for every further instance.
Object.assign(self, {
  import: async (u: string) => {
    const m = await import(/* @vite-ignore */ u) as { default: unknown };
    Object.assign(self, { ModuleFactory: m.default });
  },
});

let landmarker: PoseLandmarker | null = null;
let active: Delegate = 'GPU';
let cfg: InitMsg | null = null;
let stopped = false;

interface Slot { frame: VideoFrame | ImageBitmap; capture: number; known: boolean; arrival: number; media: number }
let latest: Slot | null = null;
let skipped = 0;
let busy = false;
/** Messages sent and not yet received by the page. Each holds a camera buffer, and a camera has only a few. */
let unread = 0;
const MAX_UNREAD = 2;

// setTimeout(0) is clamped; a MessageChannel hop is not, and lets already-delivered frames overwrite `latest`.
const channel = new MessageChannel();
let kicked = false;
channel.port1.onmessage = () => { kicked = false; void run(); };
function kick() { if (!kicked) { kicked = true; channel.port2.postMessage(0); } }

function offer(s: Slot) {
  if (stopped) { s.frame.close(); return; }
  if (latest) { latest.frame.close(); skipped++; }
  latest = s;
  if (!busy) kick();
}

// ── model
async function loadModel(url: string): Promise<Uint8Array> {
  const ctl = new AbortController();
  let timer = setTimeout(() => ctl.abort(), 20_000);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    // A dev server or a single-page host answers a missing file with its index page.
    if (/text\/html/.test(res.headers.get('content-type') ?? '')) throw new Error('model file missing');
    const total = Number(res.headers.get('content-length')) || 5_777_746;
    const parts: Uint8Array[] = [];
    let got = 0;
    for (const rd = res.body.getReader(); ;) {
      const { done, value } = await rd.read();
      if (done) break;
      parts.push(value); got += value.length;
      post({ type: 'progress', frac: Math.min(1, got / total) });
      clearTimeout(timer); timer = setTimeout(() => ctl.abort(), 20_000); // stall timeout, not total
    }
    const buf = new Uint8Array(got);
    let o = 0;
    for (const p of parts) { buf.set(p, o); o += p.length; }
    return buf;
  } finally { clearTimeout(timer); }
}

function rendererName(): string {
  try {
    const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
    if (!gl) return 'none';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch { return 'none'; }
}

async function create(m: InitMsg, model: Uint8Array, delegate: Delegate) {
  return PoseLandmarker.createFromOptions(
    { wasmLoaderPath: m.loaderUrl, wasmBinaryPath: m.wasmUrl },
    {
      baseOptions: { modelAssetBuffer: model.slice(), delegate },
      canvas: new OffscreenCanvas(1, 1),
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    },
  );
}

// ── GPU <-> CPU failover. A GPU busy with other work can make inference ten times slower from one second to the
// next, while the CPU path stays near 20 ms. So a spare is kept ready and the faster one is used.
let spare: PoseLandmarker | null = null;
const SLOW_MS = 26;
let recent: number[] = [], before = Infinity, retryAt = 0;
function balance(ms: number) {
  if (!spare) return;
  recent.push(ms);
  const now = performance.now(), n = recent.length;
  const trial = before < Infinity;
  if (n < (trial ? 6 : 12)) return;
  const m = [...recent].sort((a, b) => a - b)[n >> 1];
  if (trial) { // just switched: keep the change only if it helped
    const worse = m > before;
    before = Infinity; recent = [];
    if (worse) { swap(); retryAt = now + 30_000; }
  } else if (now > retryAt && (m > SLOW_MS || active === 'CPU')) { // from the CPU, look at the GPU again now and then
    before = m; recent = [];
    retryAt = now + 30_000;
    swap();
  } else recent.shift();
}
function swap() {
  [landmarker, spare] = [spare, landmarker];
  active = active === 'GPU' ? 'CPU' : 'GPU';
}

async function init(m: InitMsg) {
  cfg = m;
  let model: Uint8Array;
  try { model = await loadModel(m.modelUrl); }
  catch (e) { post({ type: 'error', stage: 'model', message: String(e) }); return; }

  const renderer = rendererName();
  const software = renderer === 'none' || /swiftshader|llvmpipe|software|basic render/i.test(renderer);
  const order: Delegate[] = m.delegate ? [m.delegate] : software ? ['CPU'] : ['GPU', 'CPU'];
  let err: unknown;
  for (const delegate of order) {
    try {
      const lm = await create(m, model, delegate);
      if (stopped) { lm.close(); return; }
      landmarker = lm; active = delegate;
      if (delegate === 'GPU' && !m.delegate) {
        spare = await create(m, model, 'CPU').catch(() => null);
        if (stopped) { spare?.close(); return; }
      }
      post({ type: 'ready', delegate, renderer });
      return;
    } catch (e) { err = e; }
  }
  post({ type: 'error', stage: 'wasm', message: String(err) });
}

// ── capture-time bookkeeping
/**
 * Frames that carry no captureTime are dated from their media timestamp, which is evenly spaced, plus the smallest
 * delay seen so far. Arrival times alone jitter by milliseconds and would spoil every speed computed from them.
 */
let offset = NaN, lastT = 0;
function dateOf(f: VideoFrame, arrival: number): { t: number; known: boolean } {
  const md = (f as unknown as { metadata?: () => { captureTime?: number } }).metadata?.();
  const c = md?.captureTime;
  if (typeof c === 'number') {
    const t = performance.timeOrigin + c;
    if (arrival - t >= 0 && arrival - t < 400) return { t, known: true };
  }
  const gap = arrival - f.timestamp / 1000;
  offset = Math.abs(gap - offset) < 400 ? Math.min(offset + 0.01, gap) : gap; // the leak follows clock drift
  return { t: f.timestamp / 1000 + offset, known: false };
}

/** While the inference blocks this thread the browser itself drops frames; they show only as holes in the timestamps. */
let lastMedia = NaN, interval = NaN;
function countHoles(media: number) {
  const gap = media - lastMedia;
  lastMedia = media;
  if (!(gap > 0 && gap < 1000)) return;
  if (gap > 1.5 * interval) skipped += Math.round(gap / interval) - 1;
  interval = Number.isNaN(interval) ? gap : Math.min(gap, interval * 1.05); // grows when the camera slows down
}

async function pump(readable: ReadableStream<VideoFrame>) {
  const rd = readable.getReader();
  try {
    while (!stopped) {
      const { done, value } = await rd.read();
      if (done || !value) break;
      const arrival = absNow();
      const c = dateOf(value, arrival);
      countHoles(value.timestamp / 1000);
      offer({ frame: value, capture: c.t, known: c.known, arrival, media: value.timestamp / 1000 });
    }
  } catch { /* track ended */ }
  rd.cancel().catch(() => undefined);
}

// ── one frame
const reader = new PlaneReader();
const tracker = new SaberTracker(), cuts = new CutDetector(), calibrator = new SaberCalibrator();
const NO_SABER: Omit<SaberState, 't'> = {
  source: 'none', confidence: 0, hilt: { x: 0, y: 0 }, tip: { x: 0, y: 0 }, angle: 0, omega: 0, tipV: { x: 0, y: 0 }, flat: 0, hand: null, u: 0,
};
/** The page asked to keep the next frame for 'pick'. */
let snapNext = false;
let clock = 0, lastComplaint = -Infinity;

function pose(frame: VideoFrame | ImageBitmap): Landmarks {
  // MediaPipe smooths landmarks with a One-Euro filter whose *derivative* is low-passed at 1 Hz, so at
  // 30-60 fps it reacts late to a movement that has just begun. The timestamp is used only by that filter:
  // telling it that frames are far apart makes it follow at once. Our own filter does the smoothing.
  clock += 1000;
  const p = landmarker!.detectForVideo(frame, clock).landmarks[0];
  if (!p) return null;
  const lm = new Float32Array(33 * 4);
  for (let i = 0; i < 33; i++) {
    lm[i * 4] = p[i].x; lm[i * 4 + 1] = p[i].y; lm[i * 4 + 2] = p[i].z; lm[i * 4 + 3] = p[i].visibility ?? 1;
  }
  return lm;
}

async function run() {
  const s = latest;
  if (busy || !s || !landmarker || stopped) return;
  busy = true; latest = null;
  let mine: VideoFrame | ImageBitmap | null = s.frame; // whoever holds it closes it
  try {
    const fr = s.frame;
    const [w, h] = 'displayWidth' in fr ? [fr.displayWidth, fr.displayHeight] : [fr.width, fr.height];
    const aspect = w / h, t = lastT = Math.max(s.capture, lastT + 0.1), delegate = active;

    // The copy starts first and may overlap the inference; readMs counts only the time it really adds.
    const t0 = performance.now();
    reader.begin(fr);
    const t1 = performance.now();
    let lm: Landmarks;
    try { lm = pose(fr); }
    catch (e) { // lost GPU: carry on with the spare
      if (spare) { try { landmarker?.close(); } catch { /* already gone */ } landmarker = null; swap(); recent = []; before = Infinity; }
      throw e;
    }
    const t2 = performance.now();
    const planes = await reader.finish();
    const t3 = performance.now();
    if (stopped) return;

    const luma = meanLuma(planes), probe = cfg?.probe ? readProbe(planes) : undefined;
    let saber: SaberState = { ...NO_SABER, t }, cut: Cut | null = null, cal: CalState | null = null, snap: boolean | undefined;
    const t4 = performance.now();
    try {
      if (snapNext) { calibrator.snap(planes, lm, aspect); snapNext = false; snap = true; }
      if (calibrator.active) cal = calibrator.update(planes, lm, aspect, t);
      saber = tracker.update(planes, lm, aspect, t);
      cut = cuts.push(saber);
    } catch (e) { // the pose is still good; say what happened, at most once a second
      if (t4 - lastComplaint > 1000) {
        lastComplaint = t4;
        post({ type: 'error', stage: 'run', message: `saber: ${(e as Error)?.stack ?? String(e)}` });
      }
    }
    const saberMs = performance.now() - t4;

    let frame: VideoFrame | ImageBitmap | null = null;
    if (unread < MAX_UNREAD) { frame = mine; mine = null; }
    unread++;
    post({
      type: 'track', capture: t, captureKnown: s.known, media: s.media, arrival: s.arrival, posted: absNow(),
      inferMs: t2 - t1, readMs: t1 - t0 + t3 - t2, saberMs, aspect, luma, lm, saber, cut, cal, skipped, probe, snap, delegate, frame,
      debug: tracker.debugOn ? tracker.debug : undefined,
    }, [...(lm ? [lm.buffer as ArrayBuffer] : []), ...(frame ? [frame] : [])]);
    skipped = 0;
    balance(t2 - t1);
  } catch (e) {
    await reader.settle();
    if (!stopped) post({ type: 'error', stage: 'run', message: String(e) });
  } finally {
    mine?.close();
    busy = false;
    if (latest) kick();
  }
}

self.onmessage = (ev: MessageEvent<Inbox>) => {
  const m = ev.data;
  if (m.type === 'ack') unread = Math.max(0, unread - 1);
  else if (m.type === 'init') void init(m);
  else if (m.type === 'stream') void pump(m.readable);
  else if (m.type === 'frame') offer({ frame: m.frame, capture: m.capture, known: true, arrival: m.arrival, media: NaN });
  else if (m.type === 'mode') { tracker.setMode(m.mode, m.profile, m.hand); cuts.reset(); }
  else if (m.type === 'calibrate') { if (m.phase) calibrator.start(m.phase, m.outline); else calibrator.stop(); }
  else if (m.type === 'snap') snapNext = true;
  else if (m.type === 'pick') {
    try { post({ type: 'picked', ...calibrator.pick(m.hilt, m.tip) }); } catch (e) { // the page is waiting for an answer
      const none = { reason: 'empty', color: null, at: null } as const;
      post({ type: 'picked', result: null, zones: { hilt: none, tip: none } });
      post({ type: 'error', stage: 'run', message: `pick: ${String(e)}` });
    }
  }
  else if (m.type === 'debug') tracker.debugOn = m.on;
  else if (m.type === 'stop') {
    calibrator.dropSnap();
    stopped = true;
    latest?.frame.close(); latest = null;
    landmarker?.close(); landmarker = null;
    spare?.close(); spare = null;
    self.close();
  }
};
