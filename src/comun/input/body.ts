/**
 * The whole body as a controller: landmarks + tracked sword -> Intent. Pure: no DOM, no clock, driven by the capture time.
 * The torso engine (signals, push-off, jump, duck) comes from robolt/src/input/body, where it was tuned on real model output;
 * new here: two witnesses for every step, a middle that follows the player, the X of the forearms, the raised sword, slashes.
 *
 * Units: `u` = the player's own shoulder width, so nothing depends on size or distance. x grows to the player's right, y up.
 */
import { OneEuro } from '../../track/filter.ts';
import type { Cut, Hand, Landmarks, SaberState } from '../../track/types.ts';
import type { Intent } from './types.ts';
import type { Moves } from '../store.ts';
import { SwingReader } from './swing.ts';
import { LOWEST, scalesOf, USUAL, type MoveName, type Raw, type Scales } from './moves.ts';

/** Landmark indices of the pose model; left / right are the player's own, the left one has the smaller mirrored x. */
export const LM = { nose: 0, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16, lPinky: 17, rPinky: 18, lIndex: 19, rIndex: 20, lHip: 23, rHip: 24 } as const;

export interface BodyFrame { /** capture, epoch ms */ t: number; aspect: number; lm: Landmarks; saber: SaberState | null }
export type StanceHint = 'nobody' | 'center' | 'closer' | 'back' | 'still' | 'ok';
export interface Stance { hint: StanceHint; /** 0..1 */ progress: number; done: boolean }

export const TUNE = {
  // steps, u and u/s
  sideIn: 0.55, sideOut: 0.3, sideLook: 0.08, /** a step covers this much more than creeping does in half a second */ sideFast: 0.36, crossIn: 0.75, crossV: 2.5, kickV: 1.7, kickX: 0.18, kickSwing: 0.34, slipV: 7,
  /** Coming back this share of the way (or this far) stops the run, even when the player never gets back to the middle. */
  backShare: 0.45, backMin: 0.35,
  /** ms at the side after which that place slowly becomes the middle. */
  settleSide: 6000, /** and how long the old middle is remembered */ homeMs: 20000,
  jumpV: 2.4, jumpPred: 0.22, jumpLook: 0.1, jumpAgain: 450,
  duckIn: 0.86, duckMin: 0.33, duckHard: 0.66, duckLanding: 0.78, duckOut: 0.4, duckLook: 0.08, duckLong: 5000,
  // shield: `cross` = how far the hands have passed each other (negative)
  /** the model often takes the hidden wrist for the one before it, so an X looks like two wrists side by side; then the handle on the wrong side of the body tells, see folded().
   * softGap and shakyGap are generous: a guard that sticks out beside the other wrist pushes the wrists of the body model apart (recordings: the shield read 20 of 30 times at 0.5 / 0.42, 30 of 30 at 0.62 / 0.58) */
  softGap: 0.62, softHilt: -0.13, softMs: 60, shakyGap: 0.58, shakyRise: 0.03, shakyLow: -0.5, shakyMs: 90, /** the handle at most this far below the wrists */ softDrop: 0.35,
  crossOn: -0.22, crossGrip: -0.42, crossOff: 0.1, riseOn: 0.24, riseOff: 0.05, shieldMs: 55, crossMs: 250, shieldOffMs: 90, shieldV: 5.5,
  // raised sword: wrist above the nose
  raiseOn: 0.12, raiseOff: -0.15, raiseMs: 80, raiseV: 6,
  /** ms a doubtful cut (lifting the sword, crossing the arms) waits for the truth. */
  doubt: 160,
  /** The forearm stands in for a sword that was hardly seen lately, until it is seen well again: shares of the frames, and the memory in ms. */
  unseen: 0.2, sharp: 0.6, sightMs: 1500,
  /** wrist path -> tip path; ms the wrist's word waits for the blade's */ reach: 2.6, bladeCut: 3.2, /** Arms that only open after the shield are slower, u/s. */ burst: 22, /** share of the usual speed that makes a downward stroke from rest a blow; ms a stroke across the body waits */ fromRest: 0.65, across: 110, second: 35,
  /** ms between two slashes. */
  oneSwing: 400,
  // somebody else before the player, and the tracker goes along with him: a change of speed no body makes within one frame, u/s; shoulders suddenly this much wider; so far from the middle nobody steps, u
  leap: 8, wider: 1.28, astray: 3.6, /** ms until what was held is let go / until it is said that the player is not seen */ oddHold: 500, oddTell: 700,
  blind: 160, gone: 300, away: 1200,
};
const VIS = 0.5;
/** Length of a made-up blade, u. */
const FORE = 2;

interface Torso { sx: number; ys: number; sw: number; hips: boolean; /** how well they are seen */ sure: number; hx: number; yh: number; nose: boolean; nx: number; ny: number }
/** Torso in scene space; null when the shoulders are not reliably seen. */
function measure(l: Landmarks, aspect: number, o: Torso): boolean {
  if (!l || l[LM.lSh * 4 + 3] < VIS || l[LM.rSh * 4 + 3] < VIS) return false;
  const X = (i: number) => (1 - l[i * 4]) * aspect, Y = (i: number) => 1 - l[i * 4 + 1];
  o.sx = (X(LM.lSh) + X(LM.rSh)) / 2; o.ys = (Y(LM.lSh) + Y(LM.rSh)) / 2;
  o.sw = Math.hypot(X(LM.lSh) - X(LM.rSh), Y(LM.lSh) - Y(LM.rSh));
  o.hx = (X(LM.lHip) + X(LM.rHip)) / 2; o.yh = (Y(LM.lHip) + Y(LM.rHip)) / 2;
  o.sure = o.yh > -0.03 ? Math.min(l[LM.lHip * 4 + 3], l[LM.rHip * 4 + 3]) : 0; o.hips = o.sure > VIS;
  o.nose = l[LM.nose * 4 + 3] > VIS; o.nx = X(LM.nose); o.ny = Y(LM.nose);
  return true;
}
const torso = (): Torso => ({ sx: 0, ys: 0, sw: 0, hips: false, sure: 0, hx: 0, yh: 0, nose: false, nx: 0, ny: 0 });

// ───────────────────────── signals
/** A filtered signal that remembers when its current movement began. Fixed memory. */
class Signal {
  private f = new OneEuro();
  private ts = new Float64Array(32); private vs = new Float64Array(32); private n = 0;
  get x() { return this.f.x; }
  get v() { return this.f.v; }
  push(x: number, t: number) { this.f.push(x, t); this.ts[this.n & 31] = t; this.vs[this.n & 31] = this.f.v; this.n++; }
  /** Where it will be in `s` seconds. */
  at(s: number) { return this.f.x + this.f.v * s; }
  /** Moves the zero, not the signal. */
  shift(d: number) { this.f.x -= d; (this.f as unknown as { raw: number }).raw -= d; }
  /** ms since the speed last rose above 15 % of its present value = since the movement began. */
  onset(t: number): number {
    const v = this.f.v, s = Math.sign(v), least = Math.abs(v) * 0.15;
    let i = this.n - 1; const end = Math.max(0, this.n - 32);
    while (i > end && this.vs[(i - 1) & 31] * s > least) i--;
    return this.n ? Math.min(350, Math.max(0, t - this.ts[Math.max(0, i - 1 >= end ? i - 1 : i) & 31])) : 0;
  }
  reset() { this.f.reset(); this.n = 0; }
}

/** Wrist, elbow and hand of one arm relative to the middle of the shoulders, in u. */
class Arm {
  x = new Signal(); y = new Signal();
  /** Wrist above elbow. */
  rise = 0; ex = 0; /** where the fingers are */ hx = 0;
  speed = 0; /** good enough for everything / for the shield only */ seen = false; faint = false; last = -1e9;
  /** Last time it was quick. */
  fastT = -1e9;
  /** Where it was going when it was last seen at all. */
  gx = 0; gy = -9; gt = -1e9;
  reset() { this.x.reset(); this.y.reset(); this.speed = 0; this.seen = this.faint = false; }
}

// ───────────────────────── reader
export class BodyReader {
  /** Which hand has the sword when the tracker does not know. */
  hand: Hand = 'right';
  private held: Hand = 'right'; private heldT = -1e9;
  readonly stance: Stance = { hint: 'nobody', progress: 0, done: false };
  /** Live shoulders, scene space, lightly filtered: the origin of the sword. u = 0: never seen. */
  readonly shoulders = { x: 0, y: 0, u: 0 };
  /** For the lab: position, speeds, cross. */
  readonly debug = { x: 0, vx: 0, d: 0, vy: 0, cross: 9, rise: 0 };

  /** The same for measuring how large this player moves (moves.ts). */
  readonly raw: Raw = { side: 0, sideV: 0, drop: 0, rise: 0, cut: 0 };

  /** Thresholds of this player: TUNE, lower where the moves were measured to be small. */
  private T = { ...TUNE }; private own: Scales = USUAL; private scale: Scales = USUAL; private probed: MoveName | null = null;
  /** From now on for a player with moves of this size; null = the usual thresholds. Stays through restart(). */
  tune(m: Moves | null | undefined) { this.own = scalesOf(m); this.apply(); }
  /** While measuring: the move that is asked for is seen even when it is very small; null = none. */
  probe(move: MoveName | null) {
    if (move === this.probed) return;
    this.probed = move; this.apply();
    if (move === 'slash') this.blade.usual = this.wrist.usual = this.blade.floor; // arms that flew about in the jumps say nothing about the blows
  }
  private apply() {
    const s = this.scale = { ...this.own }, T = this.T, p = this.probed, G = TUNE;
    if (p && p in s) s[p as keyof Scales] = LOWEST[p as keyof Scales];
    T.sideIn = G.sideIn * s.side; T.sideOut = G.sideOut * s.side; T.sideFast = G.sideFast * s.side;
    T.duckIn = G.duckIn * s.duck; T.duckMin = G.duckMin * s.duck; T.duckHard = G.duckHard * s.duck; T.duckOut = G.duckOut * s.duck; // not duckLanding: knees give as much on landing as ever
    T.jumpV = G.jumpV * s.jump; T.jumpPred = G.jumpPred * s.jump;
    this.blade.expect(s.slash); this.wrist.expect(s.slash);
  }

  /** The place and size of the standing player, scene space. */
  private c = { x: 0, ys: 0, hx: 0, yh: 0, nx: 0, ny: 0, u: 0 };
  /** Standing height before a very long squat was taken for standing; NaN = none. */
  private tall = NaN;
  private b = torso();
  private still: { t: number; b: Torso }[] = [];
  private asked = NaN;
  private t = NaN; private seenT = NaN; private freshT = NaN; private lost = true; private back = false;

  private Sx = new Signal(); private Wx = new Signal(); private X = new Signal(); private S = new Signal(); private W = new Signal();
  private nose = new Signal();
  /** The torso is turned: the nose stands beside the middle of the shoulders, u, and (when the face stays with the screen) one shoulder is nearer than the other, in the model's own depth. */
  private turned = 0; private nearer = 0;
  /** Hands held before the chest then stand off to that side, too: how far, u. The depth is rough (up to 0.45 while standing straight). */
  private get aside() {
    const x = this.turned, z = this.nearer, a = Math.abs(x) < 0.07 ? 0 : 1.4 * x, b = Math.abs(z) < 0.5 ? 0 : 0.18 * z;
    return Math.max(-0.4, Math.min(0.4, a * b < 0 ? 0 : Math.abs(a) > Math.abs(b) ? a : b));
  }
  /** Hips are the second witness; else the nose. Changes only after several frames. */
  private hips = true; private hipVotes = 0; private newT = -1e9; private hipSure = 0; private hipOn = false; private hipT = NaN;

  private side: -1 | 0 | 1 = 0;
  private rest = 0; private far = 0; private stopT = -1e9; private wasSide = 0; /** the place a moment ago */ private lag = 0; private dashT = -1e9; private sideT = 0; private oneGo = false; private rested = true; private wasV = 0; /** the fastest of the movement that ended a run */ private goV = 0; private stepT = NaN;
  /** Where the middle was before a long stay at the side made that place the middle, u from the present one; NaN = nowhere else. */ private home = NaN; private homeT = -1e9;
  private jumpArmed = true; private jumpT = -1e9; private air = false; private landT = -1e9; private low = 0; private lowT = -1e9; private sunk = 0; private wasT = NaN;
  private ducking = false; private duckT = 0; private duckArmed = true; private duckEndT = -1e9; private highT = NaN;

  private L = new Arm(); private R = new Arm();
  private cross = new Signal(); private crossFrames = 0; private crossT = 0; private softFrames = 0; private softT = 0; private apartT = -1e9; private offT = NaN; private shield = false; private shieldEnd = -1e9; private gripT = NaN;
  private raise = false; private raiseT = NaN; private raiseEnd = -1e9; private raiseBlock = false;
  private blade = new SwingReader(0.4); private wrist = new SwingReader(0.7); private tipV = 0; private tip = { x: 0, y: 0, t: NaN };
  /** The last slash: its speed (share of the usual) and direction, to know the arm going back. */
  private last = { t: -1e9, force: 0, deg: 0 };

  /** For trying the moves. `almost`: both hands together before the chest and still no X; `busy`: arms or body are moving. */
  get trying() {
    const fresh = this.stance.done && !this.lost;
    return { almost: fresh && !this.shield && !this.raise && this.t - this.foldT < 150, busy: fresh && (this.shield || this.t - this.foldT < 400 || this.raise || this.ducking || Math.max(this.L.speed, this.R.speed) > 1.6 || Math.abs(this.X.v) > 0.6 || Math.abs(this.S.v) > 0.6) };
  }

  /** Forget the player: learn the standing pose again. */
  restart() {
    this.held = this.hand; this.sharp = 1; this.blunt = false;
    this.still = []; this.asked = NaN; this.lost = true; this.back = false; this.t = this.seenT = NaN; this.tall = NaN; this.c.u = 0;
    this.stance.done = false; this.stance.progress = 0; this.stance.hint = 'nobody';
    this.release(); this.clear(); this.home = NaN;
  }

  /** One camera frame. `sword` is left null for the caller. */
  push(f: BodyFrame): Intent {
    const t = f.t, out: Intent = { t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null };
    if (t <= this.t) return this.fill(out);
    this.t = t; this.raw.cut = 0;
    const b = this.b, u0 = this.c.u;
    let ok = measure(f.lm, f.aspect, b);
    // Side view, or the tracker holds something else: the sizes mean nothing.
    if (ok && this.stance.done && b.sw < u0 * 0.25) ok = false;
    if (Number.isNaN(this.seenT)) this.seenT = t;
    if (ok) { // at the lower edge of the picture they come and go from frame to frame: one opinion for a quarter of a second
      this.hipSure += (b.sure - this.hipSure) * (1 - Math.exp(-Math.min(300, t - this.hipT || 300) / 250)); this.hipT = t;
      b.hips = this.hipOn = b.yh > -0.03 && b.sure > 0.15 && this.hipSure > (this.hipOn ? 0.35 : VIS);
    }
    if (!ok) {
      if (t - this.seenT > TUNE.gone && !this.lost) { this.lost = true; this.release(); }
      if (t - this.seenT > TUNE.away) this.back = true;
      if (!this.stance.done) this.learn(null, f.aspect, t);
      if (this.lost) { out.trouble = t - this.seenT > TUNE.gone ? 'missing' : null; return out; }
      return this.fill(out);
    }
    const hole = t - this.seenT;
    this.seenT = t;
    if (!this.stance.done) { this.follow(b, hole); this.lost = false; if (this.learn(b, f.aspect, t)) this.clear(); return out; }
    if (this.stranger(b, t)) {
      const ms = t - this.odd.t;
      if (ms > TUNE.oddHold) this.release();
      if (ms > TUNE.oddTell) { out.trouble = 'missing'; return out; }
      return this.fill(out);
    }
    // A torso cannot move a body width between two frames.
    if (this.lost || hole > 200 || (hole < 120 && Math.abs((b.sx - this.c.x) / u0 - this.Sx.x) > 1.6 && this.S.x !== 0)) { this.clear(); this.freshT = t; }
    this.lost = false;
    if (this.back && !this.returned(b, t)) { this.follow(b, hole); return out; }

    this.follow(b, hole);
    this.witness(b, t);
    const c = this.c, u = c.u;
    this.Sx.push((b.sx - c.x) / u, t);
    this.S.push((b.ys - c.ys) / u, t);
    if (this.hips ? b.sure > 0.15 : b.nose) {
      this.Wx.push(this.hips ? (b.hx - c.hx) / u : (b.nx - c.nx) / u, t);
      this.W.push(this.hips ? (b.yh - c.yh) / u : (b.ny - c.ny) / u, t);
    }
    if (b.nose) this.nose.push((b.ny - b.ys) / u, t);
    const l = f.lm!, soon = 1 - Math.exp(-Math.min(hole, 200) / 150);
    if (b.nose) this.turned += ((b.nx - b.sx) / u - this.turned) * soon;
    this.nearer += ((l[LM.rSh * 4 + 2] - l[LM.lSh * 4 + 2]) * f.aspect / u - this.nearer) * soon;
    const k = this.hips ? 0.6 : 0.3;
    this.X.push(this.Sx.x * (1 - k) + this.Wx.x * k, t);
    this.arm(this.L, f, 0, t); this.arm(this.R, f, 1, t);
    const saber = this.sword = this.sight(f.saber, t);
    this.tipSpeed(saber, t);

    const still = t - this.freshT > 80, settled = still && t - this.newT > 80; // speeds mean nothing right after a reset
    this.vertical(t, settled, out);
    this.lag += (this.X.x - this.lag) * (1 - Math.exp(-Math.min(hole, 200) / 500));
    this.raw.side = this.X.x; this.raw.sideV = this.X.v; // before a step after a long stay moves the middle
    this.steps(t, settled, out);
    this.arms(t, still, saber);
    this.slashes(t, saber, f, out);
    this.drift(b, t, Math.min(0.1, hole / 1000));
    const d = this.debug;
    d.x = this.X.x; d.vx = this.X.v; d.d = this.S.x; d.vy = this.S.v; d.cross = this.cross.x; d.rise = (this.L.rise + this.R.rise) / 2;
    return this.fill(out);
  }

  /** `t`: since when the tracker holds somebody else, NaN = it does not; `x`: where the player was; `ok`, `calm`: since when the shoulders are quiet again there / near his middle; `rest`: since when they stay `at` some other place: then that is the player now. */
  private odd = { t: NaN, x: 0, ok: NaN, calm: NaN, at: 0, rest: 0 }; private bare = { t: NaN, x: 0, v: 0, sw: 0 };
  private stranger(b: Torso, t: number): boolean {
    const T = TUNE, u = this.c.u, w = this.bare, o = this.odd, dt = t - w.t, v = dt < 100 ? (b.sx - w.x) / u / dt * 1000 : NaN, was = w.x;
    const leap = dt < 45 && Math.abs(v - w.v) > T.leap, grown = dt < 100 && b.sw > T.wider * u && w.sw < 1.12 * u, far = Math.abs(b.sx - this.c.x) > T.astray * u;
    if (dt > 100 || Number.isNaN(dt)) w.sw = b.sw; else w.sw += (b.sw - w.sw) * (1 - Math.exp(-dt / 120));
    w.t = t; w.x = b.sx; w.v = v;
    if (Number.isNaN(o.t)) {
      if (this.back || !leap && !grown && !far) return false;
      o.t = t; o.x = far && !leap ? this.c.x : was; o.ok = o.calm = NaN; o.at = b.sx; o.rest = t; return true;
    }
    const size = b.sw > 0.6 * u && b.sw < 1.2 * u;
    if (!(size && Math.abs(b.sx - o.x) < 0.4 * u && Math.abs(v) < 2)) o.ok = NaN; else if (Number.isNaN(o.ok)) o.ok = t;
    if (!(size && Math.abs(b.sx - this.c.x) < 2.2 * u && Math.abs(v) < 0.8)) o.calm = NaN; else if (Number.isNaN(o.calm)) o.calm = t;
    // A single frame in which the model slipped is only left out.
    if (t - o.t < 80 && Math.abs(b.sx - o.x) < 0.2 * u) { o.t = NaN; return false; }
    if (t - o.ok >= 90 || t - o.calm >= 250) { o.t = NaN; this.clear(); return false; }
    if (Math.abs(b.sx - o.at) > 0.25 * u) { o.at = b.sx; o.rest = t; } else if (t - o.rest > 900) { o.t = NaN; this.back = true; return false; }
    return true;
  }

  private fill(o: Intent): Intent {
    if (!this.stance.done || this.lost) return o;
    o.lean = Math.max(-1, Math.min(1, this.X.x / 1.2)); o.move = this.side; o.duck = this.ducking; o.shield = this.shield; o.raise = this.raise;
    return o;
  }
  private follow(b: Torso, hole: number) {
    const s = this.shoulders;
    if (!s.u || hole > 200) { s.x = b.sx; s.y = b.ys; s.u = this.c.u || b.sw; return; }
    const k = 1 - Math.exp(-hole / 10);
    s.x += (b.sx - s.x) * k; s.y += (b.ys - s.y) * k; s.u += ((this.c.u || b.sw) - s.u) * (1 - Math.exp(-hole / 300));
  }

  // ───────────────────────── standing pose
  /** About a second of standing still. Perfection is not worth waiting for: after a while a poorer place is accepted. */
  private learn(b: Torso | null, aspect: number, t: number): boolean {
    const s = this.stance, fail = (h: StanceHint) => { this.still.length = 0; s.hint = h; s.progress = 0; return false; };
    if (!b) return t - this.seenT > 300 || !this.still.length ? fail('nobody') : false;
    if (Number.isNaN(this.asked)) this.asked = t;
    const wait = t - this.asked, off = Math.abs(b.sx / aspect - 0.5);
    if (b.sw > 0.42 || (b.nose && b.ny > 0.97)) return fail('back');
    if (b.sw < 0.05) return fail('closer');
    if (off > (wait < 5000 ? 0.18 : 0.3)) return fail('center');
    if (!b.hips && wait < 3000) return fail('back');
    const a = this.still[0]?.b;
    if (a && (Math.abs(b.sx - a.sx) > a.sw * 0.2 || Math.abs(b.ys - a.ys) > a.sw * 0.2)) return fail('still');
    this.still.push({ t, b: { ...b } });
    s.hint = 'ok'; s.progress = Math.min(1, (t - this.still[0].t) / 1000);
    if (s.progress < 1 || this.still.length < 8) return false;
    const low = this.still.filter((q) => q.b.hips); // most of the time, or not at all
    this.hips = low.length > this.still.length * 0.6; if (this.hips) this.still = low;
    this.c.u = this.median('sw');
    this.place(); this.c.ys = this.median('ys'); this.c.yh = this.median('yh'); this.c.ny = this.median('ny');
    s.done = true; this.still.length = 0; this.back = false;
    return true;
  }
  private median(k: 'sx' | 'ys' | 'sw' | 'hx' | 'yh' | 'nx' | 'ny') { const v = this.still.map((q) => q.b[k]).sort((p, q) => p - q); return v[v.length >> 1]; }
  private place() { this.c.x = this.median('sx'); this.c.hx = this.median('hx'); this.c.nx = this.median('nx'); }

  /** Somebody comes back after a while: a short look at where they stand now, and whether it is the same distance. */
  private returned(b: Torso, t: number): boolean {
    const a = this.still[0]?.b, c = this.c;
    if (a && (Math.abs(b.sx - a.sx) > a.sw * 0.25 || Math.abs(b.ys - a.ys) > a.sw * 0.25)) this.still.length = 0;
    this.still.push({ t, b: { ...b } });
    if (t - this.still[0].t < 350) return false;
    const u = this.median('sw');
    if (Math.abs(u / c.u - 1) > 0.18) { c.u = u; c.ys = this.median('ys'); c.yh = this.median('yh'); c.ny = this.median('ny'); }
    this.place(); this.still.length = 0; this.back = false; this.clear(); this.home = NaN; this.freshT = t;
    return true;
  }
  /** Hips come and go at the lower edge of the picture: change the witness only for good, and without a jump. */
  private witness(b: Torso, t: number) {
    if (b.hips === this.hips) { this.hipVotes = 0; return; }
    if (++this.hipVotes < 6 || (b.sure > 0.15 && (Math.abs(this.S.v) > 0.5 || Math.abs(this.X.v) > 0.5 || this.air || this.ducking))) return; // not in the middle of a movement, as long as the old one is still there
    const c = this.c;
    this.hips = b.hips; this.hipVotes = 0;
    if (b.hips) { c.hx = b.hx - this.Sx.x * c.u; c.yh = b.yh - this.S.x * c.u; } else { c.nx = b.nx - this.Sx.x * c.u; c.ny = b.ny - this.S.x * c.u; }
    this.Wx.reset(); this.W.reset(); this.newT = t;
  }
  /** New middle, `d` u away from the old one. */
  private shift(d: number) {
    const c = this.c;
    c.x += d * c.u; c.hx += d * c.u; c.nx += d * c.u;
    this.Sx.shift(d); this.Wx.shift(d); this.X.shift(d); this.rest -= d; this.lag -= d; this.far -= d * this.side; this.home -= d;
  }

  // ───────────────────────── left, right
  private steps(t: number, settled: boolean, out: Intent) {
    const T = this.T, x = this.X.x, v = settled ? this.X.v : 0, p = x + v * T.sideLook;
    // From standing to a full run within one short frame: the model slipped, no body does that. The next frame tells.
    const slip = Math.max(Math.abs(this.Sx.v), Math.abs(this.Wx.v)) > T.slipV && Math.abs(this.wasV) < 1.5 && t - this.stepT < 50;
    this.wasV = this.X.v; this.stepT = t;
    if (slip) return;
    if (Math.abs(v) < 0.6) { this.rest = x; this.oneGo = false; this.rested = true; }
    if (this.oneGo) this.goV = Math.max(this.goV, Math.abs(v));
    const swing = this.tipV > 4, kick = swing || !this.hips ? T.kickSwing : T.kickX;
    // Shoulders and hips (or head) push off together; a swing or a bow moves only the shoulders.
    const push = (s: 1 | -1) => s * this.Sx.v > T.kickV && s * this.Wx.v > T.kickV && s * (x - this.rest) > kick && Math.abs(v) > 0.6 * Math.abs(this.S.v);
    const enter = (s: 1 | -1) => {
      if (t - this.stopT < 900 && s === this.wasSide && s * v < 0.9) return false; // on the way back from there
      if (this.oneGo && s !== this.wasSide) return (s * p > T.crossIn && s * x > 0.3) || (s * x > 0.1 && s * v > Math.max(T.crossV, 0.8 * this.goV)); // not when it is already braking: feet land a little past the middle // the same movement goes on through the middle
      if (s * p > T.sideIn + (swing ? 0.1 : 0) && s * this.Sx.x > 0.3 && s * this.Wx.x > 0.25 && s * v > -0.8 && s * (x - this.lag) > T.sideFast) return true;
      return push(s) && s * x > (t - this.stopT < 900 ? 0.35 : -0.2);
    };
    const dash = (s: 1 | -1) => {
      // After a long stay at the side the first step the other way leads back to the old middle: no step, only the middle again.
      if (!this.side && s * this.home > 0.3 && t - this.homeT < T.homeMs) { this.shift(this.home); this.home = NaN; this.wasSide = -s; this.stopT = t; this.oneGo = true; this.goV = Math.abs(v); return; }
      this.side = s; this.far = s * x; this.sideT = this.dashT = t; this.oneGo = this.rested = false; out.dash = { dir: s, ago: this.X.onset(t) }; };
    const s = this.side;
    if (!s) { if (enter(1)) dash(1); else if (enter(-1)) dash(-1); return; }
    this.far = Math.max(this.far, s * x);
    const o = -s as 1 | -1, gone = this.far - s * x, there = t - this.dashT > 200;
    if (s * p < T.sideOut && s * v < 0.5 || (push(o) && gone > 0.15 * this.far) || (there && gone > Math.max(T.backMin, T.backShare * this.far))) {
      this.side = 0; this.wasSide = s; this.stopT = t; this.oneGo = Math.abs(v) >= 0.6; this.goV = 0;
      if (this.homeT < this.sideT) this.home = NaN; // away and back again: this is the middle now
      else if (push(o) || (gone > T.backMin * 0.6 && s * v < -0.8)) { this.shift(this.home); this.home = NaN; } // it was already on its way there
    } else if (this.rested && push(s) && t - this.dashT > 350 && s * (x - this.rest) > 0.25) dash(s); // one more step the same way
  }

  // ───────────────────────── up, down
  private vertical(t: number, settled: boolean, out: Intent) {
    const T = this.T;
    // Both must rise: raised arms or a shrug lift only the shoulders, a nod only the head.
    const d = this.hips ? (this.S.x + this.W.x) / 2 : Math.min(this.S.x, this.W.x + 0.1), v = settled ? Math.min(this.S.v, this.W.v) : 0;
    this.raw.rise = v; this.raw.drop = -this.S.x;
    if (d < this.low || t - this.lowT > 450) { this.low = d; this.lowT = t; }

    // Somebody who has slouched since is standing a little lower.
    if (Math.abs(v) < 0.4 && !this.ducking && !this.air) this.sunk += (Math.max(-0.2, Math.min(0, d)) - this.sunk) * (1 - Math.exp(-Math.min(200, t - this.wasT || 0) / 900));
    this.wasT = t;
    if (this.air && t - this.jumpT > 150 && (d < 0.05 || t - this.jumpT > 1200)) { this.air = false; this.landT = t; }
    if (!this.jumpArmed && t - this.jumpT > T.jumpAgain && !this.air && v < 1.2) this.jumpArmed = true;
    // Standing up after a long squat that had become the usual height: no jump, just the old height again.
    if (!Number.isNaN(this.tall) && (this.tall - this.c.ys) / this.c.u - this.S.x < 0.4) { this.regain(this.tall); this.duckEndT = t; }
    else if (this.jumpArmed && Number.isNaN(this.tall)) {
      // Standing up is also a fast rise, but it ends at standing height.
      const up = this.ducking || t - this.duckEndT < 350 || this.low < -0.3 + this.sunk;
      const go = up ? d > 0.14 + this.sunk && v > T.jumpV * 0.8 : v > T.jumpV && d > -0.25 && d - this.sunk + v * T.jumpLook > T.jumpPred;
      // Hurrying sideways also bounces a little.
      if (go && v > 0.6 * Math.abs(this.X.v)) {
        this.jumpArmed = false; this.jumpT = t; this.air = true; this.ducking = false;
        out.jump = { ago: this.S.onset(t) };
        // Arms fly up in a jump: that is not a raised sword, unless it was up long before.
        if (!this.raise || t - this.raiseT < 450) { this.raise = false; this.raiseT = NaN; this.raiseBlock = true; }
      }
    }

    const drop = -this.S.x, vd = settled ? -this.S.v : 0, p = drop + vd * T.duckLook, bow = this.tipV > 5 ? 0.18 : 0;
    if (!this.ducking) {
      if (drop < T.duckMin) this.duckArmed = true;
      const landing = this.air || t - this.landT < 300; // knees give on landing
      if (this.duckArmed && vd > -0.5 && (landing ? drop > T.duckLanding : drop > T.duckHard + bow || (drop > T.duckMin + bow && p > T.duckIn + bow))) {
        this.ducking = true; this.duckArmed = false; this.duckT = t; this.air = false;
      }
    } else if (t - this.duckT > 120 && p < T.duckOut) { this.ducking = false; this.duckEndT = t; }
    else if (t - this.duckT > T.duckLong && Math.abs(vd) < 0.3) {
      // Nobody squats this long: the player or the camera has moved.
      const was = Number.isNaN(this.tall) ? this.c.ys : this.tall;
      this.regain(this.c.ys - drop * this.c.u); this.tall = was;
      this.ducking = false; this.duckEndT = t;
    }
    // Hanging in the air means the learned height was wrong.
    if (this.S.x < 0.35 || Math.abs(this.S.v) > 0.5) this.highT = t;
    else if (t - this.highT > 900) this.regain(this.b.ys);
  }
  private regain(ys: number) {
    const c = this.c, d = (ys - c.ys) / c.u;
    c.ys = ys; c.yh = this.b.yh - (this.S.x - d) * c.u; c.ny = this.b.ny - (this.S.x - d) * c.u;
    this.S.reset(); this.W.reset(); this.nose.reset(); this.freshT = this.highT = this.t; this.tall = NaN; this.air = false; this.low = 0;
  }

  // ───────────────────────── arms
  private arm(a: Arm, f: BodyFrame, i: 0 | 1, t: number) {
    const l = f.lm!, w = (LM.lWr + i) * 4, e = (LM.lEl + i) * 4, u = this.c.u, vis = l[w + 3], X = (k: number) => ((1 - l[k]) * f.aspect - this.b.sx) / u;
    a.faint = vis > 0.15; a.seen = vis > 0.35;
    if (!a.seen && t - a.last < TUNE.blind) a.seen = true; // a blink: the last position still counts
    if (!a.faint) { if (!a.seen) a.reset(); return; }
    if (t - a.last > 250) a.reset();
    a.faint = true; a.seen = vis > 0.35 || t - a.last < TUNE.blind; if (vis > 0.35) a.last = t;
    const y = 1 - l[w + 1];
    a.x.push(X(w), t); a.y.push((y - this.b.ys) / u, t);
    a.rise = (y - 1 + l[e + 1]) / u; a.ex = X(e);
    const p = (LM.lPinky + i) * 4, q = (LM.lIndex + i) * 4;
    a.hx = Math.min(l[p + 3], l[q + 3]) > 0.3 ? (X(p) + X(q)) / 2 : NaN;
    a.speed = Math.hypot(a.x.v, a.y.v); if (a.speed > 2.5) a.fastT = t;
    a.gx = a.x.at(0.1); a.gy = a.y.at(0.1); a.gt = t;
  }
  /** The sword that was believed in the last frame; `source` 'forearm' while the toy is not seen (other light than when its colours were learned). */
  sword: SaberState | null = null;
  private sharpT = NaN; private sharp = 1; private blunt = false; private readonly fore: SaberState = { t: 0, source: 'forearm', confidence: 0, hilt: { x: 0, y: 0 }, tip: { x: 0, y: 0 }, angle: 0, omega: 0, tipV: { x: 0, y: 0 }, flat: 0, hand: null, u: 0 };
  /** A child whose sword is not seen for a while must still be able to strike: the forearm takes its place until the colours are back. */
  private sight(s: SaberState | null, t: number): SaberState | null {
    if (!s) return s;
    const good = s.source === 'bands' || s.source === 'tip' || s.source === 'forearm';
    this.sharp += ((good ? 1 : 0) - this.sharp) * Math.min(1, (t - this.sharpT) / TUNE.sightMs || 0); this.sharpT = t;
    this.blunt = this.sharp < (this.blunt ? TUNE.sharp : TUNE.unseen);
    const a = this.held === 'left' ? this.L : this.R;
    if (!this.blunt || !a.seen) return s;
    const f = this.fore, u = this.c.u, dx = a.x.x - a.ex, l = Math.hypot(dx, a.rise) || 1, x = dx / l, y = a.rise / l;
    f.t = t; f.u = u; f.hand = this.held; f.flat = Math.min(1.2, l / 0.75); f.confidence = f.flat < 0.2 ? 0.05 : 0.7; f.angle = Math.atan2(y, x) * 180 / Math.PI;
    f.hilt.x = this.b.sx + u * (a.x.x + 0.2 * x); f.hilt.y = this.b.ys + u * (a.y.x + 0.2 * y);
    f.tip.x = f.hilt.x + u * FORE * x; f.tip.y = f.hilt.y + u * FORE * y;
    return f;
  }
  private tipSpeed(s: SaberState | null, t: number) {
    if (!s || !(s.source === 'bands' || s.source === 'tip' || s.source === 'forearm') || !s.u) { if (t - this.tip.t > 200) this.tipV = 0; return; }
    const x = (s.tip.x - this.b.sx) / s.u, y = (s.tip.y - this.b.ys) / s.u, p = this.tip, dt = (t - p.t) / 1000;
    if (dt > 0 && dt < 0.2) this.tipV += (Math.min(40, Math.hypot(x - p.x, y - p.y) / dt) - this.tipV) * Math.min(1, dt / 0.05);
    p.x = x; p.y = y; p.t = t;
  }

  /**
   * Both forearms up before the chest, wrists together: an X or two hands on the handle? The sword tells: behind crossed arms its handle
   * is on the side of the other hand. With bare hands nobody holds a handle; there it is an X when the hands have just met.
   */
  private folded(t: number, s: SaberState | null, keep: boolean): boolean {
    const T = TUNE, { L, R } = this, more = keep ? 0.2 : 0, off = this.aside, eo = off * 0.4;
    const gap = Math.hypot(R.x.x - L.x.x, R.y.x - L.y.x), low = Math.min(L.y.x, R.y.x), top = Math.max(L.y.x, R.y.x), m = this.meet;
    // In poor light the wrists and the elbows shake: what they did over the last tenth of a second counts, not one frame.
    if (s && s.source !== 'bands' && s.source !== 'hilt' && L.ex - eo < -0.25 && R.ex - eo > 0.25 && (keep ? m.gap < 0.62 && m.rise > 0 && m.low > -0.7 : Math.max(L.speed, R.speed) < T.shieldV && t - this.apartT < 1200 && m.gap < T.shakyGap && m.rise > T.shakyRise && m.low > T.shakyLow)) return true;
    if (gap > T.softGap + more || Math.min(L.rise, R.rise) < 0.08 - more / 2 || L.ex - eo > -0.3 || R.ex - eo < 0.3 || low < -0.75 - more || top > 0.5 + more) return false;
    if (!keep && (Math.max(L.speed, R.speed) > T.shieldV || (this.tipV > 9 && (s?.source === 'bands' || s?.source === 'forearm')))) return false;
    if (!s || !s.u || s.source !== 'bands' && s.source !== 'hilt') return keep || (t - this.apartT < 700 && Math.min(L.rise, R.rise) > 0.28 && gap < 0.36 && low > -0.46); // hands on a handle or resting at the chest stay lower
    // The band learned as the handle may be the grip itself, as low as the wrists: it is measured against them.
    const k = this.held === 'left' ? -1 : 1, x = k * ((s.hilt.x - this.b.sx) / s.u - off), y = (s.hilt.y - this.b.ys) / s.u;
    return x < (keep ? 0.15 : Math.min(L.rise, R.rise) < 0.2 ? T.softHilt * 3 : T.softHilt) && y > (L.y.x + R.y.x) / 2 - T.softDrop && (s.source === 'hilt' || s.tip.y > s.hilt.y);
  }
  /** The two wrists over the last tenth of a second: how far apart, how far above the elbows, how high. */
  private meet = { gap: 1, rise: 0, low: -1, t: NaN }; /** when they were last together before the chest, X or not */ private foldT = -1e9;
  private arms(t: number, settled: boolean, s: SaberState | null) {
    const T = TUNE, { L, R, meet: m } = this;
    if (L.faint && R.faint) {
      const k = 1 - Math.exp(-Math.min(200, t - m.t || 200) / T.shakyMs), one = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)); m.t = t; // a wrist that jumps away for one frame does not count for more than a step apart
      m.gap += (one(Math.hypot(R.x.x - L.x.x, R.y.x - L.y.x), 0, 0.9) - m.gap) * k; m.rise += (one(Math.min(L.rise, R.rise), -0.4, 0.5) - m.rise) * k; m.low += (one(Math.min(L.y.x, R.y.x), -1, 0) - m.low) * k;
      if (m.gap < 0.5 && m.low > -0.62 && m.rise > -0.1 && L.ex < -0.2 && R.ex > 0.2) this.foldT = t;
    }
    // The tracker takes the nearest hand for the one with the sword and is slow to correct it: believe it only when it insists while the hands are apart.
    if (!L.seen || !R.seen || Math.hypot(R.x.x - L.x.x, R.y.x - L.y.x) > 0.9) { this.apartT = t; if (!s?.hand || s.hand === this.held || this.shield) this.heldT = t; else if (t - this.heldT > 400) this.held = s.hand; } else this.heldT = t;
    // ── the X: the hands have passed each other, forearms up, before the chest
    let on = false, hold = false, sure = true;
    const off = this.aside, lx = L.x.x - off, rx = R.x.x - off;
    if (L.faint && R.faint) {
      const gap = R.x.x - L.x.x, fingers = R.hx - L.hx, near = Math.hypot(gap, R.y.x - L.y.x) < 0.42;
      this.cross.push(Number.isNaN(fingers) ? gap - 0.1 : (gap + fingers) / 2, t);
      const c = this.cross.x, top = Math.max(L.y.x, R.y.x), low = Math.min(L.y.x, R.y.x), rise = (L.rise + R.rise) / 2, mid = Math.abs(lx + rx) / 2;
      // Both hands on the handle: the wrists stay together, side by side, for a while. Only a wide X counts then.
      if (!near || c < T.crossOn) { if (!near) this.gripT = NaN; } else if (Number.isNaN(this.gripT)) this.gripT = t;
      const grip = t - this.gripT > 300, slow = Math.max(L.speed, R.speed) < T.shieldV && this.tipV < 12;
      on = settled && slow && gap < -0.04 && c < (grip ? T.crossGrip : T.crossOn) && rise > T.riseOn && Math.min(L.rise, R.rise) > 0.08
        && low > -1.05 && top < 0.75 && top - low < 0.5 && mid < 0.55 && L.ex < R.ex;
      sure = (lx > -0.14 && rx < 0.14) || c < -0.65; // a swing that ends before a hand resting at the chest is no X, but that lasts only a moment
      hold = c < T.crossOff && rise > T.riseOff && low > -1.4 && top < 1 && top - low < 0.85 && mid < 0.85;
    } else {
      // One wrist behind the other or behind the sword: the one that is seen speaks for both.
      const a = L.faint ? L : R.faint ? R : null, g = a === L ? R : L, k = a === L ? 1 : -1;
      on = settled && !!a && a.speed < 4 && this.tipV < 10 && k * (a === L ? lx : rx) > -0.02 && Math.abs(a === L ? lx : rx) < 0.7 && a.rise > 0.28 && a.y.x > -0.8 && a.y.x < 0.6 && t - g.gt < 700 && g.gy > -0.85 && g.gy < 0.7 && k * (g.gx - off) < 0.35;
      hold = a ? a.rise > T.riseOff && a.y.x > -1.2 && a.y.x < 0.9 && Math.abs(a.x.x) < 0.9 : this.shield && t - Math.max(L.last, R.last) < 400;
    }
    if (on) { if (!this.crossFrames) this.crossT = t; this.crossFrames = Math.min(3, this.crossFrames + 1); } else if (this.crossFrames) this.crossFrames--; // one shaky frame does not start it anew
    if (L.faint && R.faint && !on && settled && this.folded(t, s, this.shield)) { hold = true; if (!this.softFrames++) this.softT = t; } else this.softFrames = 0;
    if (!this.shield) {
      if (on && this.crossFrames >= 2 && t - this.crossT >= (!L.faint || !R.faint ? 100 : sure ? T.shieldMs : T.crossMs) || this.softFrames >= 2 && t - this.softT >= T.softMs) { this.shield = true; this.offT = NaN; this.raise = false; }
    } else if (hold) this.offT = NaN;
    else if (Number.isNaN(this.offT)) this.offT = t;
    else if (t - this.offT >= T.shieldOffMs - 30) { this.shield = false; this.shieldEnd = t; }

    // ── the sword above the head: the wrist decides, because the tip is often outside of the picture
    const h = this.held, a = h === 'left' ? L : R, o = h === 'left' ? R : L, head = this.nose.x || 0.6;
    const both = a.seen && o.seen && Math.hypot(a.x.x - o.x.x, a.y.x - o.y.x) < 0.6;
    const y = a.seen ? (both ? Math.max(a.y.x, o.y.x) : a.y.x) : s && s.confidence > 0.3 && s.u ? (s.hilt.y - this.b.ys) / s.u : -9;
    const down = !!s && s.confidence >= 0.5 && s.flat > 0.35 && (s.source === 'bands' || s.source === 'forearm') && s.tip.y < s.hilt.y;
    if (this.raiseBlock && !this.air && t - this.landT > 150 && y < head + T.raiseOff) this.raiseBlock = false;
    if (this.raise) { if (y < head + T.raiseOff || this.shield) { this.raise = false; this.raiseEnd = t; this.raiseT = NaN; } }
    else if (y > head + T.raiseOn && !down && !this.shield && !this.raiseBlock && settled && (a.seen ? a.speed : 0) < T.raiseV) {
      if (Number.isNaN(this.raiseT)) this.raiseT = t;
      else if (t - this.raiseT >= T.raiseMs) { this.raise = true; this.raiseT = t; }
    } else this.raiseT = NaN;
  }

  // ───────────────────────── the sword
  /** Strokes relative to the shoulders: a step, a jump or a squat carries the sword along and is no cut. Two witnesses: the tip, and the wrist, which is
   *  still seen when a quick blade is a blur, leaves the picture or has other colours than it should. */
  private rel: SaberState = { t: 0, source: 'none', confidence: 0, hilt: { x: 0, y: 0 }, tip: { x: 0, y: 0 }, angle: 0, omega: 0, tipV: { x: 0, y: 0 }, flat: 0, hand: null, u: 0 };
  /** A blow only the wrist has told of so far. */
  private spare: { cut: Cut; t: number } | null = null;
  private slashes(t: number, s: SaberState | null, f: BodyFrame, out: Intent) {
    const T = TUNE, r = this.rel, h = this.held, a = h === 'left' ? this.L : this.R, real = !!s && s.source !== 'forearm' && s.source !== 'none';
    let go: Cut | null = null, by = this.blade;
    r.t = t;
    if (s && real) {
      r.source = s.source; r.confidence = s.confidence; r.u = s.u; r.tip.x = s.tip.x - this.b.sx; r.tip.y = s.tip.y - this.b.ys;
      go = this.weigh(this.blade.push(r, 0.2), this.blade, t);
    }
    go ??= this.ripe(this.blade, t) ?? this.blade.strike(t, T.bladeCut);
    let w: Cut | null = null;
    if (a.last === t) {
      const l = f.lm!, k = (h === 'left' ? LM.lWr : LM.rWr) * 4;
      r.source = 'forearm'; r.confidence = l[k + 3]; r.u = 1; r.tip.x = ((1 - l[k]) * f.aspect - this.b.sx) / this.c.u * T.reach; r.tip.y = (1 - l[k + 1] - this.b.ys) / this.c.u * T.reach;
      w = this.weigh(this.wrist.push(r, 0.1), this.wrist, t);
    }
    w ??= this.ripe(this.wrist, t) ?? this.wrist.strike(t);
    if (go) this.spare = null; else if (w) this.spare = { cut: w, t };
    if (this.spare && real && this.blade.knows(this.spare.cut.degrees, t)) this.spare = null; // it saw the same and did not take it for a blow
    if (this.spare && (!real || t - this.spare.t >= T.second)) { go = this.spare.cut; by = this.wrist; this.spare = null; }

    for (const { seen } of [this.blade, this.wrist]) if (seen.t === t) this.raw.cut = Math.max(this.raw.cut, seen.peak);
    if (this.shield) { this.blade.drop(); this.wrist.drop(); this.spare = null; return; }
    if (!go) return;
    const force = go.peak / by.usual, last = this.last, o = h === 'left' ? this.R : this.L;
    // Arms that were together before the chest and both fly apart have let go of an X, also of one that was not recognised: the free hand goes, too.
    if (t - this.foldT < 700 && go.onset < this.foldT + 200 && o.fastT > this.foldT - 120 && go.peak < T.burst && !this.raise && Math.hypot(a.x.x - o.x.x, a.y.x - o.y.x) > 0.8) { this.blade.done(); this.wrist.done(); return; }
    // One swing, one slash. The blow from above the head always counts.
    this.blade.done(); this.wrist.done();
    if (t - last.t < T.oneSwing && !this.raise && t - this.raiseEnd > 900) return;
    last.t = t; last.force = force; last.deg = go.degrees;
    this.raw.cut = Math.max(this.raw.cut, go.peak);
    // A gentle child does not strike weakly: measured against its own blows.
    out.slash = { degrees: go.degrees, power: Math.max(0.2, Math.min(1, 0.2 + (go.peak / this.scale.slash * (by === this.wrist ? 1.4 : 1) - 3) / 25)), ago: Math.min(450, Math.max(0, t - go.onset)) };
  }
  /** A stroke that waited long enough: the arms have shown by now whether they lifted the sword or crossed. */
  private ripe(by: SwingReader, t: number): Cut | null {
    const why = by.waiting, c = by.tick(t, why === 'cross' && (this.crossFrames || this.softFrames) ? TUNE.doubt / 2 : 0), a = this.held === 'left' ? this.L : this.R;
    if (c && by === this.wrist && (this.blade.waiting || (this.blade.sees(t) && !this.blade.follows(c)))) return null; // the blade was there and did nothing
    const { L, R } = this;
    if (c && why === 'cross' && (t - this.foldT < 60 || Math.min(L.rise, R.rise) > 0.1 && Math.hypot(R.x.x - L.x.x, R.y.x - L.y.x) < 0.6)) return null; // no X yet, but the arms are there
    return c && (why === 'lift' || Math.sin(c.degrees * Math.PI / 180) > 0.5) && (this.raise || a.y.x > (this.nose.x || 0.6)) ? null : c;
  }
  /** Is this stroke a blow? Not when the arms cross, open again, lift the sword or go back after a slash; when unsure it waits. */
  private weigh(cut: Cut | null, by: SwingReader, t: number): Cut | null {
    if (!cut) return null;
    const T = TUNE, h = this.held, a = h === 'left' ? this.L : this.R, o = h === 'left' ? this.R : this.L, last = this.last, r = cut.degrees * Math.PI / 180, up = Math.sin(r), force = cut.peak / by.usual;
    const back = t - last.t < 1000 && force < (t - last.t > 850 ? 0.75 : by === this.blade ? 0.88 : 1) * last.force && Math.cos(r - last.deg * Math.PI / 180) < -0.3;
    const apart = Math.hypot(a.x.x - o.x.x, a.y.x - o.y.x), together = Math.hypot(a.x.v - o.x.v, a.y.v - o.y.v) < 0.5 * Math.max(a.speed, o.speed) && apart < 0.7;
    // Both arms fly up in a jump and fall again.
    const flap = (this.air || t - this.landT < 450) && o.seen && apart > 0.7 && o.speed > 0.4 * a.speed && Math.abs(up) > 0.6 && a.y.v * o.y.v > 0;
    const meeting = a.seen && o.seen && !together && t - o.fastT < 350 && o.y.at(0.1) > -0.85 && o.rise > 0 && Math.abs(this.R.x.at(0.08) - this.L.x.at(0.08)) < 0.7; // the free hand has just come up to the other
    const crossing = meeting || a.seen && o.seen && !together && (this.R.x.at(0.15) - this.L.x.at(0.15)) < 0.2 && (o.speed > 1.5 ? o.y.v > -0.5 : o.rise > 0.1 && Math.abs(o.x.x) < 0.14) && o.y.at(0.1) > -1.15;
    by.drop(); // an earlier doubtful one was the wind-up of this
    const outward = (h === 'left' ? -1 : 1) * Math.cos(r) > 0.5, burst = outward && cut.peak > T.burst && t - this.shieldEnd < 900; // a cut out of the X, not arms that open
    const opening = !burst && cut.onset < this.shieldEnd + 90 && (force < 0.4 || (t - this.shieldEnd < 400 && outward));
    const same = t - last.t < 200 && Math.cos(r - last.deg * Math.PI / 180) > 0.3; // the other witness has told already
    if (same) last.force = Math.max(last.force, force);
    if (this.shield || back || same || opening || flap) return null;
    if (up > 0.6 && a.y.at(0.12) > (this.nose.x || 0.6)) { by.hold(cut, t, 'lift', T.doubt + 60); return null; }
    if (crossing) { by.hold(cut, t, 'cross', T.doubt); return null; }
// From rest: downwards is a blow, up or outwards is nearly always the wind-up, across the body it may be either. And a blade that is seen would have told of a blow itself.
    const across = (h === 'left' ? 1 : -1) * Math.cos(r);
    const lowering = by === this.wrist && force < 0.85 && cut.peak < 17 && (this.raise || cut.onset < this.raiseEnd + 60); // the raised hand comes down to where the blow begins
    return by.offer(cut, t, by === this.wrist && this.blade.sees(t) && !this.blade.follows(cut) ? 9 : burst || (up < -0.35 && !lowering) ? T.fromRest : 1.1, across > 0.6 && up < 0.4 && force > T.fromRest && by.known > 3 ? T.across : undefined);
  }

  // ───────────────────────── slow following
  /** People creep around while playing. The middle goes after them, quickly when a step back ended somewhere else. */
  private drift(b: Torso, t: number, dt: number) {
    const c = this.c, x = this.X.x;
    if (Math.abs(this.X.v) > (this.side ? 0.6 : 1) || Math.abs(x - this.lag) > this.T.sideFast || Math.abs(this.S.v) > 0.8 || this.air) return;
    if (!this.side) this.shift(x * Math.min(1, dt / (t - this.stopT < 1500 && Math.abs(x) < 0.9 ? 0.35 : Math.abs(x) > 0.35 ? 1.2 : 3)));
    else if (t - this.sideT > TUNE.settleSide) { if (this.homeT < this.sideT || Number.isNaN(this.home)) this.home = 0; this.homeT = t; this.shift(x * Math.min(1, dt / 3)); }
    if (this.ducking || Math.abs(this.S.v) > 0.35) return;
    if (Math.abs(this.S.x) < 0.4 && Number.isNaN(this.tall)) {
      const k = dt / 5;
      c.ys += (b.ys - c.ys) * k;
      if (b.hips) c.yh += (b.yh - c.yh) * k;
      if (b.nose) c.ny += (b.ny - c.ny) * k;
    }
    if (b.sw > c.u * 0.8 && b.sw < c.u * 1.3) c.u += (b.sw - c.u) * (dt / 12);
  }

  /** Lets go of everything that is held. */
  private release() { this.side = 0; this.ducking = this.shield = this.raise = this.air = false; this.jumpArmed = true; }
  private clear() {
    for (const s of [this.Sx, this.Wx, this.X, this.S, this.W, this.nose, this.cross]) s.reset();
    this.L.reset(); this.R.reset(); this.blade.reset(); this.wrist.reset(); this.spare = null; this.crossFrames = this.softFrames = 0; this.meet.gap = 1; this.foldT = -1e9; this.offT = this.raiseT = this.gripT = NaN; this.raiseBlock = false; this.oneGo = false;
    this.odd.t = NaN; this.low = this.lag = this.sunk = 0; this.lowT = -1e9; this.tipV = 0; this.tip.t = this.sharpT = NaN; this.freshT = this.highT = this.t;
  }
}
