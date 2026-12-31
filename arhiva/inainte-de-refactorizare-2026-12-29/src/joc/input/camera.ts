/**
 * The real sword: the camera source of the sword trial, its results turned into SwordSamples. Owns the camera and its frames.
 * Usage: start() (throws, see errorCode) -> if !ready: calibrate() and tick it every picture until done -> poll().
 */
import { absNow, CONF_OK, type TrackMsg, type Vec } from '../../track/types.ts';
import { shoulders, SteadyAnchor, TOO_CLOSE, wrap, type Anchor } from '../../proba/geom.ts';
import type { ErrorCode, Source } from '../../proba/port.ts';
import { loadPlayer, type Player } from '../../proba/store.ts';
import type { BattleView, SwordInput, SwordSample } from '../types.ts';
import { Calibration, isReady, type CalibrationOptions } from './calibrate.ts';
export { errorCode, type ErrorCode } from '../../proba/port.ts';

/** The part of the trial's Source used here. */
export type CameraSource = Pick<Source, 'onTrack' | 'onProgress' | 'onLost' | 'start' | 'stop' | 'setMode' | 'calibrate'> & Partial<Pick<Source, 'snap' | 'pick'>>;
export interface CameraOptions {
  /** Another source, for tests. By default the webcam; the cartoon player with ?fake in development. */
  makeSource?: () => Promise<CameraSource>;
  player?: Player;
  clock?: () => number;
}
/** Sword more than this much turned to the camera: its angle means little. */
const FLAT_OK = 0.3;
/** ms: a lost sword keeps its last good angle; the player may be unseen; silence of the camera. */
const HOLD = 120, GONE = 300, STALL = 700;
/** The shown position glides after a step of the player, 1/e in ms. */
const GLIDE = 220;

const fake = () => import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('fake');
const make = async (): Promise<CameraSource> => {
  if (import.meta.env.DEV && fake()) return new (await import('../../proba/fake.ts')).FakeSource();
  return new (await import('../../track/source.ts')).TrackSource();
};

export class CameraInput implements SwordInput {
  readonly kind = 'camera';
  player: Player;
  source: CameraSource | null = null;
  /** Newest result with its picture (not mirrored; may already be closed). It belongs to us: do not close it. */
  last: TrackMsg | null = null;
  /** The camera went away after a good start. */
  onLost: (code: ErrorCode) => void = () => {};
  /** Loading, 0..1. */
  onProgress: (f: number) => void = () => {};
  calibration: Calibration | null = null;

  private readonly o: CameraOptions;
  private readonly clock: () => number;
  private out: SwordSample[] = [];
  private anchor = new SteadyAnchor();
  private at: Anchor | null = null;
  private t = NaN; private heard = NaN; private body = NaN;
  private close = false;
  private good: { t: number; angle: number; blade: Vec } | null = null;
  private pose = { angle: 80, hilt: { x: 0.8, y: -0.6 }, tip: { x: 1.05, y: 1 } };

  constructor(o: CameraOptions = {}) { this.o = o; this.player = o.player ?? loadPlayer(); this.clock = o.clock ?? absNow; }

  /** Colours known, or playing without a sword. */
  get ready() { return isReady(this.player); }

  /** Asks for the camera. Throws an error with a `code` (see errorCode); 'stopped' when stop() came first. */
  async start() {
    this.stop();
    const gone = () => Object.assign(new Error('stopped'), { code: 'stopped' });
    const token = this.token = {}, s = await (this.o.makeSource ?? make)();
    if (this.token !== token) throw gone();
    this.source = s;
    const mine = () => this.source === s;
    s.onProgress = (f) => { if (mine()) this.onProgress(f); };
    s.onTrack = (m) => { if (mine()) this.track(m); else m.frame?.close(); };
    s.onLost = (c) => { if (mine()) { this.stop(); this.onLost(c); } };
    const p = this.player;
    s.setMode(p.mode, p.mode === 'saber' ? p.profile : null, p.hand);
    try { await s.start(); } catch (e) { if (mine()) this.stop(); throw e; }
    if (!mine()) { s.stop(); throw gone(); }
    this.heard = this.body = this.clock();
  }
  private token: object = {};

  stop() {
    const s = this.source;
    this.source = null; this.token = {}; this.calibration = null;
    s?.stop();
    this.last?.frame?.close(); this.last = null;
    this.out = []; this.anchor.reset(); this.at = null; this.good = null; this.close = false;
    this.t = this.heard = this.body = NaN;
  }

  /** Starts learning the colours (`force`: again) on this camera. It gets every frame by itself; call its tick(now) for every picture. */
  calibrate(o: Omit<CalibrationOptions, 'player'> = {}): Calibration {
    if (!this.source) throw new Error('the camera is not running');
    return this.calibration = new Calibration(this.source, { ...o, player: this.player });
  }

  poll(now: number, view?: BattleView | null): SwordSample[] {
    if (import.meta.env.DEV && fake()) this.puppet(now, view ?? null);
    // A silent camera must stop the fight, too.
    if (this.source && now - this.heard > STALL && !(now - this.t < 100)) { this.t = now; this.out.push({ t: now, ...this.pose, ok: false, cut: null, trouble: 'missing' }); }
    const out = this.out;
    this.out = [];
    return out;
  }

  private track(m: TrackMsg) {
    const now = this.clock();
    this.last?.frame?.close();
    this.last = m; this.heard = now;
    if (this.calibration) { this.calibration.push(m, now); if (this.calibration.done || this.calibration.cancelled) this.calibration = null; }
    if (m.capture <= this.t) return;
    this.out.push(this.sample(m));
    if (this.out.length > 90) this.out.shift(); // nobody is asking: hidden tab
  }

  private sample(m: TrackMsg): SwordSample {
    const t = m.capture, s = m.saber, body = shoulders(m.lm, m.aspect), dt = Number.isNaN(this.t) ? 0 : t - this.t;
    this.t = t;
    this.anchor.push(body, t);
    if (body) { this.body = t; this.close = body.u > (this.close ? TOO_CLOSE * 0.92 : TOO_CLOSE); }
    const to = this.anchor.at ?? this.at ?? body;
    if (to) {
      const a = this.at ?? to, k = 1 - Math.exp(-dt / GLIDE);
      this.at = { x: a.x + (to.x - a.x) * k, y: a.y + (to.y - a.y) * k, u: a.u + (to.u - a.u) * k };
    }
    const trouble = !(t - this.body <= GONE) ? 'missing' : this.close ? 'close' : null, a = this.at;
    let ok = false;
    if (a && a.u > 0.01) {
      const rel = (v: Vec) => ({ x: (v.x - a.x) / a.u, y: (v.y - a.y) / a.u }), seen = s.source !== 'none';
      if (seen && s.confidence >= CONF_OK && s.flat >= FLAT_OK) {
        const hilt = rel(s.hilt), tip = rel(s.tip);
        this.pose = { angle: s.angle, hilt, tip };
        this.good = { t, angle: s.angle, blade: { x: tip.x - hilt.x, y: tip.y - hilt.y } };
        ok = true;
      } else if (this.good && t - this.good.t <= HOLD) {
        const hilt = seen ? rel(s.hilt) : this.pose.hilt, b = this.good.blade;
        this.pose = { angle: this.good.angle, hilt, tip: { x: hilt.x + b.x, y: hilt.y + b.y } };
        ok = true;
      } else if (seen) this.pose = { angle: s.angle, hilt: rel(s.hilt), tip: rel(s.tip) };
    }
    return { t, ...this.pose, ok: ok && !trouble, cut: m.cut, trouble };
  }

  /** Small mirrored picture of the player, filling the rectangle. False when there is none. */
  drawPicture(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): boolean {
    const m = this.last, f = m?.frame;
    if (!f) return false;
    const vw = 'displayWidth' in f ? f.displayWidth : f.width, vh = 'displayHeight' in f ? f.displayHeight : f.height;
    if (!vw || !vh) return false; // closed: taken back by the camera
    const k = Math.max(w / vw, h / vh), sw = w / k, sh = h / k;
    g.save();
    g.translate(x + w, y); g.scale(-1, 1);
    try { g.drawImage(f, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h); return true; }
    catch (e) { if ((e as DOMException).name !== 'InvalidStateError') throw e; return false; }
    finally { g.restore(); }
  }

  // ───────────────────────── development: the cartoon player does what the fight asks
  private act = { key: '', at: 0 };
  private puppet(now: number, v: BattleView | null) {
    const b = v?.state === 'fight' ? v.beat : null, a = this.anchor.at, c = this.calibration?.state;
    let step: string = 'free', target: Window['__proba']['target'] = null, phase = '';
    if (c) { step = c.step === 'hide' ? 'calHide' : 'calOutline'; target = c.outline; }
    else if (a && (b?.kind === 'block' || b?.kind === 'hold')) {
      const r = wrap(b.guard) * Math.PI / 180, x = Math.cos(r) * 0.8 * a.u, y = Math.sin(r) * 0.8 * a.u;
      target = { hilt: { x: a.x - x, y: a.y - y }, tip: { x: a.x + x, y: a.y + y }, r: 0.1 };
    } else if (b?.kind === 'cut') {
      const key = `${v!.beatNo}/${b.step}`;
      if (key !== this.act.key || now - this.act.at > 1500) this.act = { key, at: now };
      target = b.dir; phase = now - this.act.at > 300 ? 'go' : 'ready';
    }
    window.__proba = { step, target, phase, report: null };
  }
}
