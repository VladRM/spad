/**
 * The player before the camera: the sword of src/joc (camera, colours, last picture) and the body reader, joined per frame.
 * Usage: start() (throws, see errorCode) -> if !ready: calibrate() and tick it until done -> show `stance` until done -> poll().
 * Before the stance is known every Intent is neutral.
 */
import { CONF_OK, type TrackMsg, type Vec } from '../../track/types.ts';
import { CameraInput, type CameraOptions, type CameraSource, type ErrorCode } from '../../joc/input/camera.ts';
import type { Calibration, CalibrationOptions } from '../../joc/input/calibrate.ts';
import type { SwordSample } from '../../joc/types.ts';
import type { ActInput, ActView, Intent } from '../types.ts';
import { BodyReader, type Stance } from './body.ts';
export { errorCode, type ErrorCode, type CameraSource } from '../../joc/input/camera.ts';
export type { Stance, StanceHint } from './body.ts';

/** Below this the sword points at the camera and its angle means little. */
const FLAT_OK = 0.3;

const webcam = async (): Promise<CameraSource> => {
  if (import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('fake')) return new (await import('../../proba/fake.ts')).FakeSource();
  return new (await import('../../track/source.ts')).TrackSource();
};

export class ActCamera implements ActInput {
  readonly kind = 'camera';
  /** Camera, player and colours. Its own poll() belongs to us. */
  readonly sword: CameraInput;
  readonly body = new BodyReader();
  /** Every tracked frame, after it was read. The picture in it is only lent. */
  onFrame: (m: TrackMsg) => void = () => {};
  private read: Intent[] = [];
  private token: object = {};
  /** Blade, u, and its angle when it was last seen well. */
  private blade = { x: 0.4, y: 1.5, angle: 75 };

  constructor(o: CameraOptions = {}) {
    const make = o.makeSource ?? webcam;
    this.sword = new CameraInput({ ...o, makeSource: async () => this.tap(await make()) });
    this.body.hand = this.sword.player.hand;
  }

  get player() { return this.sword.player; }
  /** Colours known, or playing without a sword. */
  get ready() { return this.sword.ready; }
  get stance(): Stance { return this.body.stance; }
  get trying() { return this.body.trying; }
  get last(): TrackMsg | null { return this.sword.last; }
  get calibration(): Calibration | null { return this.sword.calibration; }
  get onLost() { return this.sword.onLost; }
  set onLost(f: (code: ErrorCode) => void) { this.sword.onLost = f; }
  get onProgress() { return this.sword.onProgress; }
  set onProgress(f: (share: number) => void) { this.sword.onProgress = f; }

  async start() { this.token = {}; this.read = []; this.body.restart(); await this.sword.start(); }
  stop() { this.token = {}; this.sword.stop(); this.read = []; this.body.restart(); }
  /** Learn the colours (again); afterwards the standing pose is learned anew. */
  calibrate(o?: Omit<CalibrationOptions, 'player'>): Calibration { this.body.restart(); return this.sword.calibrate(o); }
  /** Learn the standing pose again, e.g. when another child takes over. */
  stand() { this.body.restart(); }
  drawPicture(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) { return this.sword.drawPicture(g, x, y, w, h); }

  /** CameraInput sets source.onTrack itself; we stand in between, so both see every message. */
  private tap(s: CameraSource): CameraSource {
    const token = this.token;
    let theirs: (m: TrackMsg) => void = (m) => m.frame?.close();
    const both = (m: TrackMsg) => { theirs(m); if (this.token === token) { this.frame(m); this.onFrame(m); } };
    Object.defineProperty(s, 'onTrack', { configurable: true, get: () => both, set: (f: (m: TrackMsg) => void) => { theirs = f; } });
    return s;
  }

  private frame(m: TrackMsg) {
    if (this.sword.calibration) return; // the sword is behind the back or inside an outline: not the time to learn how the player stands
    this.body.hand = this.sword.player.hand;
    this.read.push(this.body.push({ t: m.capture, aspect: m.aspect, lm: m.lm, saber: m.saber }));
    this.read[this.read.length - 1].sword = this.pose(m);
    if (this.read.length > 90) this.read.shift(); // nobody is asking: hidden tab
  }

  /** The sword against the shoulders as they are now: it goes along with steps, jumps and squats. (SwordSamples of CameraInput stay behind for half a second.) */
  private pose(m: TrackMsg): SwordSample | null {
    const s = m.saber.source === 'none' && this.body.sword?.source === 'forearm' ? this.body.sword : m.saber, a = this.body.shoulders, b = this.blade;
    if (s.source === 'none' || a.u < 0.01) return null;
    const rel = (v: Vec) => ({ x: (v.x - a.x) / a.u, y: (v.y - a.y) / a.u }), hilt = rel(s.hilt), good = s.confidence >= CONF_OK && s.flat >= FLAT_OK;
    if (good) { const tip = rel(s.tip); b.x = tip.x - hilt.x; b.y = tip.y - hilt.y; b.angle = s.angle; }
    return { t: m.capture, angle: b.angle, hilt, tip: { x: hilt.x + b.x, y: hilt.y + b.y }, ok: good, cut: null, trouble: null };
  }

  poll(now: number, _view?: ActView | null): Intent[] {
    // CameraInput knows about distance, absence and a silent camera; the samples are those of the same frames.
    const swords = this.sword.poll(now), out = this.read;
    this.read = [];
    let i = 0;
    for (const s of swords) {
      while (i < out.length && out[i].t < s.t) i++;
      const same = out[i]?.t === s.t ? out[i] : null;
      if (same) { same.trouble = s.trouble ?? same.trouble; if (same.sword) { same.sword.cut = s.cut; same.sword.trouble = same.trouble; } }
      else if (s.trouble === 'missing') out.splice(i, 0, { t: s.t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: 'missing' });
    }
    return out;
  }
}
