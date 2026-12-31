/** Dev only: a cartoon player who obeys window.__proba, so every screen can be seen without a camera. Proves nothing about tracking. */
import { absNow, type Band, type CalPhase, type CalResult, type CalState, type ColorModel, type DebugView, type PickResult, type SwatchName, type ZoneReason, type ZoneReport, type Cut, type CutDir, type Hand, type Outline, type SaberProfile, type SaberSource, type TrackMode, type TrackMsg, type Vec } from '../track/types.ts';
import { DIR_DEG, dirVec, wrap } from './geom.ts';
import type { ErrorCode, Exposure, Info, Source } from '../comun/port.ts';

const W = 640, H = 480, A = W / H;
/** ?bands=hilt-tip, e.g. red-black for a sword without tape. */
const PAINT = { green: '#46f05a', pink: '#ff4fb0', orange: '#ff8426', yellow: '#f4e02a', blue: '#2f7dff', purple: '#9b45ff', red: '#c8342c', black: '#17171b', grey: '#9a9ca4' };
type Paint = keyof typeof PAINT;
const yuv = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), y = 0.299 * r + 0.587 * g + 0.114 * b; return { y, u: (b - y) / 1.772, v: (r - y) / 1.402 }; };
const color = ({ u, v, y }: { u: number; v: number; y: number }): ColorModel => ({ u, v, y, hueTol: 0.3, chromaSeed: 40, chromaJoin: 22, yMin: 30, yMax: 250 });

export class FakeSource implements Source {
  readonly video = document.createElement('video');
  info: Info | null = null;
  onTrack: (m: TrackMsg) => void = () => {};
  onProgress: (f: number) => void = () => {};
  onLost: (c: ErrorCode) => void = () => {};
  private q = new URLSearchParams(location.search);
  private c = new OffscreenCanvas(W, H);
  private g = this.c.getContext('2d')!;
  private timer = 0;
  private hand: Hand = 'right';
  private mode: TrackMode = 'saber';
  private profile: SaberProfile | null = null;
  private cal: { phase: CalPhase; from: number; o?: Outline } | null = null;
  private hilt: Vec = { x: 0.95, y: 0.5 }; private tip: Vec = { x: 1, y: 0.85 };
  private swing: { dir: CutDir; from: number; told: boolean } | null = null;
  private lastPhase = '';
  private paints = (this.q.get('bands') ?? 'blue-orange').split('-') as [Paint, Paint];
  private wantSnap = false; private debugOn = false;
  private kept: { hilt: Vec; tip: Vec; u: number } | null = null;
  snap() { this.wantSnap = true; }
  debug(on: boolean) { this.debugOn = on; }
  /** Succeeds only when both clicks really are on the painted bands of the kept frame. */
  async pick(hilt: Vec, tip: Vec): Promise<PickResult> {
    await new Promise((r) => setTimeout(r, 250));
    const k = this.kept;
    if (!k) throw new Error('nothing kept');
    const zone = (b: Band, at: Vec): ZoneReport => {
      const on = Math.hypot(at.x - k[b].x, at.y - k[b].y) < 0.12 * k.u, p = this.paints[b === 'hilt' ? 0 : 1];
      const reason: ZoneReason = !on ? 'empty' : p === 'black' ? 'dark' : p === 'grey' ? 'grey' : (this.q.get('pick') as ZoneReason | null) ?? 'ok';
      return { reason, color: on ? yuv(PAINT[p]) : null, at: on ? k[b] : null };
    };
    const zones = { hilt: zone('hilt', hilt), tip: zone('tip', tip) };
    return { zones, result: zones.hilt.reason === 'ok' && zones.tip.reason === 'ok' ? this.result(null) : null };
  }
  private result(at: Vec | null): CalResult {
    const [a, b] = this.paints, name = (p: Paint): SwatchName => (p === 'red' ? 'orange' : p === 'black' || p === 'grey' ? 'blue' : p);
    return {
      profile: { version: 1, hilt: color(yuv(PAINT[a])), tip: color(yuv(PAINT[b])), length: 1.6, bandSize: 0.28, hand: this.hand },
      hilt: { clutter: 0.02, conflict: false, at: null, onBody: false, name: name(a) },
      tip: { clutter: at ? 1.1 : 0.05, conflict: !!at, at, onBody: false, name: name(b) },
      suggest: (['green', 'yellow', 'pink', 'blue'] as SwatchName[]).filter((c) => c !== a && c !== b),
    };
  }
  private view(source: SaberSource, hilt: Vec, tip: Vec, u: number): DebugView {
    if (!this.profile) return { blobs: [], why: 'no-profile' };
    if (source === 'none') return { blobs: [{ band: 'hilt', at: hilt, r: 0.02, used: false }, { band: 'hilt', at: { x: 0.3, y: 0.35 }, r: 0.03, used: false }], why: this.q.get('why') ?? 'no-tip' };
    return { blobs: [{ band: 'hilt', at: hilt, r: 0.12 * u, used: true }, { band: 'tip', at: tip, r: 0.12 * u, used: true }, { band: 'tip', at: { x: 0.24, y: 0.72 }, r: 0.02, used: false }], why: source === 'predicted' ? 'waiting-motion' : '' };
  }

  async start() {
    for (let i = 0; i <= 10; i++) { this.onProgress(i / 10); await new Promise((r) => setTimeout(r, 60)); }
    const e = this.q.get('error');
    if (e) throw Object.assign(new Error(e), { code: e });
    this.info = { delegate: 'GPU', path: 'fake', width: W, height: H };
    let busy = false;
    this.timer = window.setInterval(() => { if (!busy) { busy = true; void this.step().finally(() => { busy = false; }); } }, 33);
  }
  stop() { clearInterval(this.timer); this.timer = 0; }
  setMode(mode: TrackMode, profile: SaberProfile | null, hand?: Hand) { this.mode = mode; this.profile = profile; if (hand) this.hand = hand; }
  calibrate(phase: CalPhase | null, o?: Outline) { this.cal = phase ? { phase, from: this.cal?.phase === phase ? this.cal.from : absNow(), o } : null; }
  async shortenExposure(): Promise<Exposure> { return { supported: false, applied: false, exposureMs: null, reason: 'fake' }; }

  private calState(t: number, c: { x: number; y: number }): CalState | null {
    if (!this.cal) return null;
    const age = t - this.cal.from, bg = this.cal.phase === 'background', p = Math.min(1, Math.max(0, bg ? age / 1800 : (age - 1500) / 1800));
    if (bg) return { phase: 'background', hint: p < 1 ? 'hide' : 'done', progress: p, result: null };
    const say = (r: string | undefined, p: Paint): ZoneReport => { const reason = (r ?? 'ok') as ZoneReason; return { reason, color: reason === 'empty' ? null : yuv(PAINT[p]), at: null }; };
    const [za, zb] = (this.q.get('zones') ?? '').split('-'), given = this.q.has('zones');
    const zones = { hilt: say(given ? za : age < 1500 ? 'empty' : 'ok', this.paints[0]), tip: say(given ? zb : age < 1500 ? 'empty' : 'ok', this.paints[1]) };
    if (given) return { phase: 'outline', hint: 'place', progress: 0, result: null, zones };
    const bad = this.q.has('conflict');
    return {
      phase: 'outline', hint: age < 1500 ? 'place' : p < 1 ? 'hold' : 'done', progress: p,
      result: p < 1 ? null : this.result(bad ? { x: c.x - 0.62, y: 0.72 } : null), zones,
    };
  }

  private async step() {
    const t = absNow(), P = window.__proba, u = this.q.has('close') ? 0.56 : 0.2, s = this.hand === 'right' ? 1 : -1;
    const c = { x: A / 2 + Math.sin(t / 1900) * 0.008, y: 0.62 };
    const hidden = P?.step === 'hidden' || P?.step === 'calHide' || this.q.has('hide'), gone = this.q.has('gone');
    let h: Vec, p: Vec, cut: Cut | null = null, v: Vec = { x: 0, y: 0 };
    const target = P?.target ?? null;
    if (target && typeof target === 'object') { h = target.hilt; p = target.tip; }
    else if (typeof target === 'string') {
      if (P!.phase === 'go' && this.lastPhase !== 'go') this.swing = { dir: target, from: t + 260, told: false };
      if (P!.phase !== 'go') this.swing = null;
      const d = dirVec(target), dur = P!.step?.includes('slow') ? 480 : 260, k = this.swing ? Math.min(1, Math.max(0, (t - this.swing.from) / dur)) : 0, e = k * k * (3 - 2 * k);
      p = { x: c.x + d.x * u * (e * 2.6 - 1.3), y: c.y - 0.06 + d.y * u * (e * 2.6 - 1.3) };
      h = { x: c.x + s * 0.35 * u + d.x * u * (e - 0.5) * 0.6, y: c.y - 1.5 * u + d.y * u * (e - 0.5) * 0.4 };
      if (this.swing && k >= 1 && !this.swing.told) {
        this.swing.told = true;
        cut = { dir: target, degrees: DIR_DEG[target], length: 2.6, peak: 8, onset: this.swing.from, end: this.swing.from + dur, t, confidence: 0.9 };
      }
    } else {
      const a = (62 + 38 * Math.sin(t / 420)) * Math.PI / 180;
      h = { x: c.x + s * 1.05 * u, y: c.y - 0.5 * u }; p = { x: h.x + s * Math.cos(a) * 1.6 * u, y: h.y + Math.sin(a) * 1.6 * u };
    }
    this.lastPhase = P?.phase ?? '';
    const ease = typeof target === 'string' && P!.phase === 'go' ? 1 : 0.3, was = this.tip;
    const mix = (a: Vec, b: Vec) => ({ x: a.x + (b.x - a.x) * ease, y: a.y + (b.y - a.y) * ease });
    this.hilt = mix(this.hilt, h); this.tip = mix(this.tip, p);
    v = { x: (this.tip.x - was.x) * 30, y: (this.tip.y - was.y) * 30 };
    this.paint(c, u, s, hidden, gone, t);

    let source: SaberSource = gone || hidden ? 'none' : this.mode === 'forearm' ? 'forearm' : this.profile ? 'bands' : 'none', confidence = 0.93;
    if (this.q.has('lossy') && source === 'bands') {
      const r = Math.random();
      if (Math.hypot(v.x, v.y) > 1 && r < 0.45) { source = 'predicted'; confidence = 0.3; } else if (r < 0.12) source = 'none'; else if (r < 0.2) { source = 'hilt'; confidence = 0.55; }
    }
    if (this.q.has('blind')) source = 'none';
    if (this.q.has('guess') && source !== 'none') { source = 'predicted'; confidence = 0.35; }
    if (this.q.has('lossy') && hidden && t % 9000 < 500) { source = 'tip'; confidence = 0.5; }
    if (source === 'none') confidence = 0;
    const lm = gone ? null : new Float32Array(33 * 4);
    const put = (i: number, q: Vec) => { if (lm) { lm[i * 4] = 1 - q.x / A; lm[i * 4 + 1] = 1 - q.y; lm[i * 4 + 3] = 0.95; } };
    for (const k of [-1, 1]) {
      const o = k < 0 ? 0 : 1, hip = { x: c.x + k * 0.33 * u, y: c.y - 1.5 * u }, wrist = k === s && !hidden ? this.hilt : { x: c.x + k * 0.7 * u, y: c.y - 1.3 * u };
      put(11 + o, { x: c.x + k * u / 2, y: c.y }); put(13 + o, { x: c.x + k * 0.8 * u, y: c.y - 0.7 * u }); put(15 + o, wrist); put(23 + o, hip);
    }
    const frame = await createImageBitmap(this.c), arrival = t + 14, info = this.info;
    const cal = this.calState(t, c), hilt = this.hilt, tip = this.tip, snap = this.wantSnap;
    if (snap) { this.wantSnap = false; this.kept = { hilt, tip, u }; (window as unknown as { __fakeKept: unknown }).__fakeKept = this.kept; }
    const debug = this.debugOn ? this.view(source, hilt, tip, u) : undefined;
    // Delivered later, dated when it was painted, like a real frame.
    setTimeout(() => { if (this.info !== info || !this.timer) { frame.close(); return; } this.onTrack({
      type: 'track', capture: t, captureKnown: true, media: t, arrival, posted: absNow(), inferMs: 14.2, readMs: 1.1, saberMs: 1.6, aspect: A, luma: this.q.has('lossy') ? 58 : 118, lm,
      saber: { t, source, confidence, hilt, tip, angle: wrap(Math.atan2(tip.y - hilt.y, tip.x - hilt.x) * 180 / Math.PI), omega: 0, tipV: v, flat: 1, hand: this.hand, u: gone ? 0 : u },
      cut: source === 'none' ? null : cut, cal, skipped: Math.random() < 0.1 ? 1 : 0, snap: snap || undefined, debug, delegate: 'GPU', frame,
    }); }, 38);
  }

  /** Painted mirrored, then flipped, because a camera frame is not mirrored. */
  private paint(c: Vec, u: number, s: number, hidden: boolean, gone: boolean, t: number) {
    const g = this.g, X = (v: Vec): [number, number] => [v.x * H, (1 - v.y) * H], z = u * H;
    g.save(); g.translate(W, 0); g.scale(-1, 1);
    g.fillStyle = '#8c8172'; g.fillRect(0, 0, W, H); g.fillStyle = '#6d6152'; g.fillRect(0, 400, W, 80);
    g.fillStyle = '#d9d2c0'; g.fillRect(60, 60, 110, 130); g.fillStyle = '#9fb9cf'; g.fillRect(70, 70, 90, 110);
    g.fillStyle = '#5b4636'; g.fillRect(500, 150, 100, 250);
    if (this.q.has('conflict')) { g.fillStyle = PAINT[this.paints[1]]; g.beginPath(); g.arc((c.x - 0.62) * H, 0.28 * H, 22, 0, 7); g.fill(); }
    if (!gone) {
      const seg = (a: Vec, b: Vec, w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...X(a)); g.lineTo(...X(b)); g.stroke(); };
      const at = (dx: number, dy: number): Vec => ({ x: c.x + dx * u, y: c.y + dy * u });
      seg(at(-0.22, -1.6), at(-0.25, -3), z * 0.36, '#34465e'); seg(at(0.22, -1.6), at(0.25, -3), z * 0.36, '#34465e');
      seg(at(0, -0.25), at(0, -1.35), z * 0.95, '#7d8ca3');
      const other = at(-s * 0.72, -1.25); seg(at(-s * 0.5, -0.1), other, z * 0.24, '#7d8ca3');
      g.fillStyle = '#d8a886'; g.beginPath(); g.arc(...X(at(0, 0.62)), z * 0.36, 0, 7); g.fill();
      g.fillStyle = '#4d3524'; g.beginPath(); g.arc(...X(at(0, 0.74)), z * 0.36, Math.PI, 0); g.fill();
      const grip = hidden ? at(s * 0.55, -1.2) : { x: this.hilt.x - (this.tip.x - this.hilt.x) * 0.22, y: this.hilt.y - (this.tip.y - this.hilt.y) * 0.22 }, d = { x: this.tip.x - this.hilt.x, y: this.tip.y - this.hilt.y };
      if (!hidden && this.mode === 'saber') {
        const on = (k: number): Vec => ({ x: this.hilt.x + d.x * k, y: this.hilt.y + d.y * k });
        seg(on(-0.3), on(1.1), z * 0.16, '#c9c9cf'); g.lineCap = 'butt';
        for (const [k, col] of [[0, PAINT[this.paints[0]]], [1, PAINT[this.paints[1]]]] as const) { g.strokeStyle = col; g.lineWidth = z * 0.2; g.beginPath(); g.moveTo(...X(on(k - 0.09))); g.lineTo(...X(on(k + 0.09))); g.stroke(); }
      }
      seg(at(s * 0.5, -0.1), at(s * 0.85, -0.7), z * 0.24, '#7d8ca3'); seg(at(s * 0.85, -0.7), grip, z * 0.2, '#7d8ca3');
      g.fillStyle = '#d8a886'; g.beginPath(); g.arc(...X(grip), z * 0.13, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,.02)'; g.fillRect(0, 0, t % 2, 1);
    g.restore();
  }
}
