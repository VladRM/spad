/** Webcam + tracking worker. Emits dated results; knows nothing about the game. Pictures never leave this computer. */
import loaderUrl from '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.js?url';
import wasmUrl from '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.wasm?url';
import { absNow, type CalPhase, type Delegate, type FromWorker, type Hand, type Outline, type PickResult, type SaberProfile, type ToWorker, type TrackMode, type TrackMsg, type Vec } from './types.ts';

export type CameraErrorCode =
  | 'denied' | 'none' | 'busy' | 'start' // opening the camera
  | 'worker' | 'model' | 'browser'       // starting the recognition
  | 'noAccess'                           // no camera API: old browser or not a secure page
  | 'stopped' | 'disconnected';
export class CameraError extends Error {
  override name = 'CameraError';
  constructor(readonly code: CameraErrorCode, detail?: unknown) { super(detail === undefined ? code : `${code}: ${String(detail)}`); }
}

export interface SourceOptions {
  delegate?: Delegate;
  /** Test bench: read the painted frame number. */
  probe?: boolean;
  /** Force the requestVideoFrameCallback path. */
  noProcessor?: boolean;
  deviceId?: string;
}
export interface SourceInfo {
  width: number; height: number;
  /** Frame rate promised by the camera; in poor light many deliver fewer. */
  fps: number;
  path: 'processor' | 'rvfc';
  delegate: Delegate; renderer: string;
  /** Pixel format of the frames; null until the first one has arrived. */
  format: string | null;
}
export interface ExposureInfo {
  /** The camera lets us set it at all. */
  supported: boolean;
  /** A shorter exposure is in use now. */
  applied: boolean;
  /** Exposure in use, when known. */
  exposureMs: number | null;
  reason: 'ok' | 'notSupported' | 'alreadyShort' | 'tooDark' | 'failed' | 'stopped';
}

type ProcessorCtor = new (o: { track: MediaStreamTrack; maxBufferSize?: number }) => { readable: ReadableStream<VideoFrame> };
/** The capabilities and settings TypeScript does not know; exposureTime is in units of 100 microseconds. */
interface CamExtra { exposureMode?: string | string[]; exposureTime?: number | { min: number; max: number; step?: number } }

function cameraError(e: unknown): CameraError {
  const n = (e as DOMException)?.name;
  return new CameraError(
    n === 'NotAllowedError' || n === 'SecurityError' ? 'denied'
      : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'none'
        : n === 'NotReadableError' || n === 'AbortError' ? 'busy' : 'start', e);
}
const NOT_PICKED: PickResult = { result: null, zones: { hilt: { reason: 'empty', color: null, at: null }, tip: { reason: 'empty', color: null, at: null } } };
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Everything that belongs to one start(); a later start() gets a new one, so late callbacks cannot mix. */
interface Session {
  dead: boolean; up: boolean;
  worker: Worker | null; track: MediaStreamTrack | null;
  inFlight: boolean; pull: (() => void) | null;
  abort: (e: Error) => void;
  /** Frames handed to the page, newest last. */
  lent: (VideoFrame | ImageBitmap)[];
  runErrors: number;
  /** Waiting for 'picked', oldest first. */
  picks: ((r: PickResult) => void)[];
  medias: number[]; clock: number; clockDone: boolean; clockTries: number;
  luma: number[];
  /** Set while the exposure is ours: constraints that give it back to the camera. */
  autoExposure: Record<string, unknown> | null;
}

export class TrackSource {
  /** Preview of the camera (not mirrored). */
  readonly video = document.createElement('video');
  info: SourceInfo | null = null;
  /**
   * Every analysed frame. m.frame must be closed by the page. A frame is only lent: it is closed anyway when two
   * newer ones have been delivered, because a camera has few buffers and would stop. It is null when the page is behind.
   */
  onTrack: (m: TrackMsg) => void = (m) => m.frame?.close();
  onProgress: (frac: number) => void = () => {};
  /** Camera unplugged or worker died after a successful start. */
  onLost: (err: CameraErrorCode) => void = () => {};
  /** Something failed on one frame; tracking goes on. */
  onFault: (message: string) => void = (m) => console.error('[track]', m);

  private debugOn = false;
  private s: Session | null = null;
  private mode: { mode: TrackMode; profile: SaberProfile | null; hand?: Hand } | null = null;

  constructor() { this.video.muted = true; this.video.playsInline = true; this.video.autoplay = true; }

  async start(opts: SourceOptions = {}): Promise<SourceInfo> {
    this.stop();
    const s: Session = this.s = {
      dead: false, up: false, worker: null, track: null, inFlight: false, pull: null, abort: () => {}, lent: [], runErrors: 0, picks: [],
      medias: [], clock: NaN, clockDone: false, clockTries: 0, luma: [], autoExposure: null,
    };
    const aborted = new Promise<never>((_, rej) => { s.abort = rej; });
    aborted.catch(() => undefined);
    try {
      // Both at once: the model loads while the player answers the permission prompt.
      const model = this.startWorker(s, opts);
      model.catch(() => undefined);
      await Promise.race([this.openCamera(s, opts), aborted]);
      const ready = await Promise.race([model, aborted]);
      if (this.mode) this.send(s, { type: 'mode', ...this.mode });
      if (this.debugOn) this.send(s, { type: 'debug', on: true });
      const path = this.feed(s, opts);
      const st = s.track!.getSettings();
      this.info = {
        width: st.width ?? this.video.videoWidth, height: st.height ?? this.video.videoHeight, fps: st.frameRate ?? 0,
        path, delegate: ready.delegate, renderer: ready.renderer, format: null,
      };
      return this.info;
    } catch (e) {
      if (this.s === s) this.stop();
      throw e;
    }
  }

  // ───────────────────────── worker
  private startWorker(s: Session, opts: SourceOptions): Promise<{ delegate: Delegate; renderer: string }> {
    const w = s.worker = new Worker(new URL('./track.worker.ts', import.meta.url), { type: 'module', name: 'track' });
    return new Promise((resolve, reject) => {
      const fail = (code: CameraErrorCode, detail: string) => {
        if (s.dead) return;
        this.onFault(detail);
        if (s.up) this.lost(s, code); else reject(new CameraError(code, detail));
      };
      w.onerror = (e) => fail('worker', e.message || 'the worker did not load');
      w.onmessage = (ev: MessageEvent<FromWorker>) => {
        const m = ev.data;
        if (s.dead) { if (m.type === 'track') m.frame?.close(); return; }
        if (m.type === 'track') this.deliver(s, m);
        else if (m.type === 'progress') this.onProgress(m.frac);
        else if (m.type === 'picked') s.picks.shift()?.({ result: m.result, zones: m.zones });
        else if (m.type === 'ready') { s.up = true; resolve(m); }
        else if (m.stage === 'run') {
          // Results that still arrive reset the count, so only a broken pipeline ends the session.
          if (m.message.startsWith('saber:')) { this.onFault(m.message); return; }
          s.inFlight = false;
          if (++s.runErrors >= 10) fail('worker', m.message);
          else { this.onFault(m.message); s.pull?.(); }
        } else fail(m.stage === 'model' ? 'model' : 'browser', m.message);
      };
      this.send(s, {
        type: 'init', loaderUrl: new URL(loaderUrl, location.href).href, wasmUrl: new URL(wasmUrl, location.href).href,
        modelUrl: new URL('models/pose_landmarker_lite.task', document.baseURI).href, delegate: opts.delegate, probe: opts.probe,
      });
    });
  }

  private deliver(s: Session, m: TrackMsg) {
    s.worker?.postMessage({ type: 'ack' }); // private to this pair, see the worker
    s.runErrors = 0; s.inFlight = false;
    this.dateFrame(s, m);
    s.luma.push(m.luma);
    if (s.luma.length > 30) s.luma.shift();
    if (this.info) {
      this.info.delegate = m.delegate;
      if (m.frame) this.info.format = 'format' in m.frame ? m.frame.format ?? 'opaque' : 'bitmap';
    }
    if (m.frame) { s.lent.push(m.frame); if (s.lent.length > 2) s.lent.shift()!.close(); }
    try { this.onTrack(m); } finally { s.pull?.(); }
  }

  private lost(s: Session, code: CameraErrorCode) {
    if (this.s !== s || s.dead) return;
    this.stop();
    this.onLost(code);
  }

  setMode(mode: TrackMode, profile: SaberProfile | null, hand?: Hand) {
    this.mode = { mode, profile, hand };
    if (this.s) this.send(this.s, { type: 'mode', mode, profile, hand });
  }
  /** Progress and result come in TrackMsg.cal. */
  calibrate(phase: CalPhase | null, outline?: Outline) { if (this.s) this.send(this.s, { type: 'calibrate', phase, outline }); }

  /** Keep the next analysed frame in the worker's memory; its TrackMsg has snap = true. */
  snap() { if (this.s) this.send(this.s, { type: 'snap' }); }
  /** Learn the bands from a click on each, on the kept frame. Without a running source: no result. */
  pick(hilt: Vec, tip: Vec): Promise<PickResult> {
    const s = this.s;
    if (!s) return Promise.resolve(NOT_PICKED);
    return new Promise((resolve) => { s.picks.push(resolve); this.send(s, { type: 'pick', hilt, tip }); });
  }
  /** Ask for TrackMsg.debug. */
  debug(on: boolean) { this.debugOn = on; if (this.s) this.send(this.s, { type: 'debug', on }); }

  // ───────────────────────── camera
  private async openCamera(s: Session, opts: SourceOptions) {
    if (!navigator.mediaDevices?.getUserMedia) throw new CameraError('noAccess');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 },
          ...(opts.deviceId ? { deviceId: { exact: opts.deviceId } } : { facingMode: 'user' }),
          // 'none' = a native sensor mode, no scaling step in the browser.
          ...({ resizeMode: { ideal: 'none' } } as object),
        },
      });
    } catch (e) { throw cameraError(e); }
    if (s.dead) { stream.getTracks().forEach((t) => t.stop()); throw new CameraError('stopped'); }
    const track = s.track = stream.getVideoTracks()[0];
    track.contentHint = 'motion';
    track.onended = () => this.lost(s, 'disconnected');
    await this.tune(track);
    if (s.dead) throw new CameraError('stopped');
    this.video.srcObject = stream;
    await this.video.play().catch(() => undefined);
  }

  /** 60 fps in a smaller native mode when the big one is slower, and no driver effects. */
  private async tune(track: MediaStreamTrack) {
    const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & Record<string, unknown>;
    // Effects (blur, face framing) cost milliseconds and move the picture under us.
    const off: Record<string, unknown> = {};
    for (const k of ['backgroundBlur', 'faceFraming', 'eyeGazeCorrection'])
      if (Array.isArray(caps[k]) && (caps[k] as unknown[]).includes(false)) off[k] = false;
    const base = track.getConstraints();
    if ((track.getSettings().frameRate ?? 0) < 50 && (caps.frameRate?.max ?? 0) >= 50) {
      try {
        // 'min' makes it fail, and change nothing, when no size of at least 640x480 is that fast.
        await track.applyConstraints({
          ...base, ...off, width: { min: 640, ideal: 1280 }, height: { min: 480, ideal: 720 }, frameRate: { min: 50, ideal: 60 },
        } as MediaTrackConstraints);
        return;
      } catch { /* stay with the first choice */ }
    }
    if (Object.keys(off).length) await track.applyConstraints({ ...base, ...off } as MediaTrackConstraints).catch(() => undefined);
  }

  /**
   * Less motion blur, when the camera allows it: about 1/120 s, else 1/60 s, else back to automatic when the picture
   * gets too dark. Changes the look of the colours, so call it BEFORE calibration.
   */
  async shortenExposure(): Promise<ExposureInfo> {
    const s = this.s, track = s?.track;
    if (!s || !track || s.dead) return { supported: false, applied: false, exposureMs: null, reason: 'stopped' };
    const caps = (track.getCapabilities?.() ?? {}) as CamExtra;
    const now = () => track.getSettings() as CamExtra;
    const range = caps.exposureTime as { min: number; max: number; step?: number } | undefined;
    const modes = Array.isArray(caps.exposureMode) ? caps.exposureMode : [];
    const ms = () => { const v = now().exposureTime; return typeof v === 'number' && v > 0 ? v / 10 : null; };
    if (!modes.includes('manual') || !range || !(range.max > 0)) return { supported: false, applied: false, exposureMs: ms(), reason: 'notSupported' };
    if (s.autoExposure) return { supported: true, applied: true, exposureMs: ms(), reason: 'ok' };
    const was = ms();
    if (was !== null && was <= 8.4) return { supported: true, applied: false, exposureMs: was, reason: 'alreadyShort' };

    const auto = { advanced: [{ exposureMode: modes.includes('continuous') ? 'continuous' : String(now().exposureMode ?? 'none') }] };
    const mean = (a: number[]) => a.reduce((n, x) => n + x, 0) / a.length;
    const bright = s.luma.length ? mean(s.luma) : NaN;
    let reason: ExposureInfo['reason'] = 'tooDark';
    for (const target of [1000 / 120, 1000 / 60]) {
      if (was !== null && target >= was) break; // would lengthen it
      const step = range.step || 1;
      const time = Math.min(range.max, Math.max(range.min, range.min + Math.round((target * 10 - range.min) / step) * step));
      if (time > target * 10 * 1.5) continue;
      try {
        s.autoExposure = auto;
        // Only camera controls in here: Chrome refuses to mix them with size and frame rate.
        await track.applyConstraints({ advanced: [{ exposureMode: 'manual', exposureTime: time }] } as unknown as MediaTrackConstraints);
      } catch { reason = 'failed'; break; }
      await sleep(400);
      if (s.dead) return { supported: true, applied: false, exposureMs: null, reason: 'stopped' };
      const dim = s.luma.length ? mean(s.luma.slice(-4)) : NaN;
      if (dim >= 60 || dim >= 0.7 * bright) return { supported: true, applied: true, exposureMs: ms() ?? time / 10, reason: 'ok' };
    }
    if (s.autoExposure) await this.restoreExposure(s);
    return { supported: true, applied: false, exposureMs: ms(), reason };
  }
  private async restoreExposure(s: Session) {
    const c = s.autoExposure;
    s.autoExposure = null;
    if (c) await s.track?.applyConstraints(c as MediaTrackConstraints).catch(() => undefined);
  }

  // ───────────────────────── frames
  private feed(s: Session, opts: SourceOptions): SourceInfo['path'] {
    const Proc = (globalThis as unknown as { MediaStreamTrackProcessor?: ProcessorCtor }).MediaStreamTrackProcessor;
    if (Proc && !opts.noProcessor) {
      try {
        // Frames go camera -> worker directly; the main thread never sees them.
        const readable = new Proc({ track: s.track!, maxBufferSize: 1 }).readable;
        this.send(s, { type: 'stream', readable }, [readable as unknown as Transferable]);
        return 'processor';
      } catch (e) { console.warn('[track] MediaStreamTrackProcessor', e); }
    }
    this.feedByCallback(s);
    return 'rvfc';
  }

  /**
   * Frames read straight from the track carry only a media timestamp. The preview <video> shows the same frames with
   * the capture time, but counts media time from its own zero. Real timestamps jitter by microseconds, so the zero is
   * found by sliding one series over the other until they coincide.
   */
  private learnClock(s: Session) {
    const v = this.video;
    if (typeof v.requestVideoFrameCallback !== 'function') return;
    const tries = s.clockTries++;
    const seen: { ts: number; cap: number }[] = [];
    const tick = (_: number, md: { captureTime?: number; mediaTime: number }) => {
      if (s.dead || md.captureTime === undefined) return;
      try {
        const f = new VideoFrame(v); // mediaTime is the same value, rounded
        seen.push({ ts: f.timestamp / 1000, cap: performance.timeOrigin + md.captureTime });
        f.close();
      } catch { return; }
      if (seen.length < 40) { v.requestVideoFrameCallback(tick); return; }
      const ref = seen[20];
      let best = Infinity;
      for (const m of s.medias) {
        const zero = m - ref.ts;
        // The lower quartile tolerates frames the worker never saw.
        const err = seen.map((q) => Math.min(...s.medias.map((x) => Math.abs(x - q.ts - zero)))).sort((a, b) => a - b)[seen.length >> 2];
        if (err < best - 0.02) { best = err; s.clock = ref.cap - m; }
      }
      if (best > 0.5) s.clock = NaN;
      s.medias = []; // a failed match starts over with the next result
      s.clockDone = best <= 0.5 || tries >= 6;
    };
    v.requestVideoFrameCallback(tick);
  }
  private dateFrame(s: Session, m: TrackMsg) {
    if (m.captureKnown) return;
    if (!s.clockDone && m.media > 0) {
      if (!s.medias.length) this.learnClock(s);
      s.medias.push(m.media);
      if (s.medias.length > 90) s.medias.shift();
    }
    const age = m.arrival - m.media - s.clock;
    if (!(age > -2 && age < 400)) return;
    // The worker dated everything with its own estimate; move it all by the same amount.
    const shift = m.arrival - Math.max(0, age) - m.capture;
    m.capture += shift; m.captureKnown = true;
    m.saber.t += shift;
    if (m.cut) { m.cut.onset += shift; m.cut.end += shift; m.cut.t += shift; }
  }

  private feedByCallback(s: Session) {
    const v = this.video;
    let capture = 0, arrival = 0, fresh = false;
    const grab = async () => {
      if (!fresh || s.inFlight || s.dead) return;
      fresh = false; s.inFlight = true;
      const c = capture, a = arrival;
      try {
        const frame = typeof VideoFrame === 'function' ? new VideoFrame(v) : await createImageBitmap(v);
        if (s.dead) { frame.close(); return; }
        this.send(s, { type: 'frame', frame, capture: c, arrival: a }, [frame]);
      } catch { s.inFlight = false; }
    };
    s.pull = () => void grab();
    const onFrame = (_: number, md?: { captureTime?: number }) => {
      if (s.dead) return;
      arrival = absNow();
      const t = md?.captureTime === undefined ? arrival : performance.timeOrigin + md.captureTime;
      capture = arrival - t >= 0 && arrival - t < 400 ? t : arrival;
      fresh = true;
      void grab();
      arm();
    };
    let seen = -1;
    const arm = () => {
      if (typeof v.requestVideoFrameCallback === 'function') v.requestVideoFrameCallback(onFrame);
      else requestAnimationFrame((n) => { if (v.currentTime !== seen) { seen = v.currentTime; onFrame(n); } else if (!s.dead) arm(); });
    };
    arm();
  }

  private send(s: Session, m: ToWorker, transfer: Transferable[] = []) { s.worker?.postMessage(m, transfer); }

  /** May be started again afterwards. */
  stop() {
    const s = this.s;
    if (!s || s.dead) return;
    s.dead = true; this.s = null; this.info = null;
    s.abort(new CameraError('stopped'));
    for (const done of s.picks.splice(0)) done(NOT_PICKED);
    for (const f of s.lent) f.close();
    const track = s.track;
    if (track) {
      track.onended = null;
      // Some cameras keep a manual exposure for the next program, so give it back first, but do not wait for ever.
      if (s.autoExposure) void Promise.race([this.restoreExposure(s), sleep(300)]).then(() => track.stop());
      else track.stop();
    }
    this.video.srcObject = null;
    const w = s.worker; s.worker = null;
    if (w) { w.postMessage({ type: 'stop' } satisfies ToWorker); setTimeout(() => w.terminate(), 500); }
  }
}
