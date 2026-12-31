/**
 * Tests only: a person with a toy sword before a webcam, as the pose model and the sword tracker would report them.
 * Joints in shoulder widths (measured on real model output), body movements in metres with real gravity, then a camera with
 * uneven frame times, the model's own smoothing, noise, unseen wrists, lost frames and a sword that is lost in fast swings.
 */
import type { Hand, SaberState, Vec } from '../../track/types.ts';
import type { BodyFrame } from './body.ts';
import { LM } from './body.ts';

export interface Who { name: string; /** shoulder width, m */ u: number; /** nose and hips against the shoulders, u */ nose: number; hip: number }
export const CHILD: Who = { name: 'child', u: 0.265, nose: 0.72, hip: -1.45 };
export const ADULT: Who = { name: 'adult', u: 0.36, nose: 0.62, hip: -1.53 };

/** Wrist (and elbow, when the arm matters) against the middle of the shoulders, for the RIGHT arm; the left one is mirrored. */
export interface ArmPose { w: [number, number]; e?: [number, number] }
export const ARM = {
  hang: { w: [0.77, -1.5], e: [0.67, -0.8] }, ready: { w: [0.72, -0.6], e: [0.78, -0.75] }, chest: { w: [0.25, -0.42], e: [0.72, -0.8] },
  cross: { w: [-0.18, -0.18], e: [0.5, -0.58] }, /** only the wrists touch */ touch: { w: [-0.05, -0.2], e: [0.55, -0.62] },
  grip: { w: [0.06, -0.55], e: [0.55, -0.85] }, gripUp: { w: [0.05, -0.35], e: [0.6, -0.75] },
  over: { w: [0.3, 1.25], e: [0.75, 0.55] }, brow: { w: [0.3, 0.95], e: [0.8, 0.2] }, folded: { w: [-0.15, -0.65], e: [0.6, -0.75] },
} satisfies Record<string, ArmPose>;

const ease = (s: number) => (s <= 0 ? 0 : s >= 1 ? 1 : s * s * s * (10 - 15 * s + 6 * s * s));
type Track<V> = { at: number; dur: number; to: V }[];
const G = 9.81;

/** Elbow of an arm that has to reach a wrist: bent downwards, outwards when the hand is high. */
function elbow(w: Vec): Vec {
  const dx = w.x - 0.5, dy = w.y, d = Math.min(1.49, Math.max(0.2, Math.hypot(dx, dy))), a = (0.64 - 0.49 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, 0.64 - a * a)) * 0.8;
  const ux = dx / d, uy = dy / d, s = (dy > 0.3 ? -uy : ux) > 0 ? 1 : -1;
  const p = dy > 0.3 ? { x: uy, y: -ux } : { x: uy * s, y: -ux * s };
  return { x: 0.5 + ux * a + p.x * h, y: uy * a + p.y * h };
}

/** A script of movements. All times in seconds. */
export class Script {
  private X: Track<number> = []; private squatT: Track<number> = []; private leanT: Track<number> = []; private bowT: Track<number> = []; private twistT: Track<number> = [];
  private arms: Record<Hand, Track<{ w: Vec; e: Vec }>> = { left: [], right: [] };
  private angle: Track<number> = [{ at: -9, dur: 0.1, to: 75 }];
  private jumps: { at: number; h: number; dip: number }[] = []; private bobs: { at: number; dur: number }[] = [];
  /** Wrists that cannot be seen: visibility and time. */
  hidden: { hand: Hand; from: number; to: number; vis: number }[] = [];
  gone: [number, number][] = [];
  end = 0;
  constructor(readonly swordHand: Hand = 'right') { this.arm('left', -9, 0.1, ARM.hang); this.arm('right', -9, 0.1, ARM.hang); this.arm(swordHand, -8, 0.1, ARM.ready); if (swordHand === 'left') this.turn(-8, 0.1, 105); }
  private till(t: number) { this.end = Math.max(this.end, t); return this; }
  /** Metres from the starting place. */
  to(at: number, m: number, dur = 0.4) { this.X.push({ at, dur, to: m }); if (dur < 1) this.bobs.push({ at, dur }); return this.till(at + dur); }
  /** Metres the shoulders go down. */
  squat(at: number, m: number, dur = 0.35) { this.squatT.push({ at, dur, to: m }); return this.till(at + dur); }
  /** The feet leave the floor at about `at` + 0.33. Returns to standing by itself. */
  jump(at: number, h: number, dip = 0.09) { this.jumps.push({ at, h, dip }); return this.till(at + 1.2); }
  arm(hand: Hand, at: number, dur: number, p: ArmPose) {
    const s = hand === 'left' ? -1 : 1, e = p.e ?? (() => { const q = elbow({ x: p.w[0], y: p.w[1] }); return [q.x, q.y]; })();
    this.arms[hand].push({ at, dur, to: { w: { x: s * p.w[0], y: p.w[1] }, e: { x: s * e[0], y: e[1] } } }); return this.till(at + dur);
  }
  both(at: number, dur: number, p: ArmPose) { return this.arm('left', at, dur, p).arm('right', at, dur, p); }
  /** The torso turns, degrees: + = the left shoulder comes forward. */
  twist(at: number, dur: number, deg: number) { this.twistT.push({ at, dur, to: deg }); return this.till(at + dur); }
  /** Direction of the sword, degrees. */
  turn(at: number, dur: number, deg: number) { this.angle.push({ at, dur, to: deg }); return this.till(at + dur); }
  /** The body goes with the swing: shoulders sideways / down, u. */
  lean(at: number, dur: number, x: number, bow = 0) { this.leanT.push({ at, dur, to: x }); this.bowT.push({ at, dur, to: bow }); return this.till(at + dur); }
  /**
   * A whole swing: wind-up, cut towards `deg` in `dur`, back to the ready pose. `two`: both hands on the handle. Times: the cut itself starts at `at`.
   * `up`: seconds of the wind-up, 0 = none, straight from where the hand is. `wind`: its size.
   */
  swing(at: number, deg: number, dur = 0.24, o: { two?: boolean; free?: ArmPose; reach?: number; stay?: boolean; up?: number; wind?: number } = {}) {
    const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), m = this.swordHand === 'left' ? -1 : 1, k = o.reach ?? 0.65, y0 = -0.25, b = k * (o.wind ?? 1);
    const from = { w: [0.25 - m * c * b, y0 - s * b] as [number, number] }, to = { w: [0.25 + m * c * k, y0 + s * k] as [number, number] }, up = o.up ?? 0.35;
    const go = (t: number, d: number, p: ArmPose) => { if (o.two) this.arm(this.swordHand, t, d, p).arm(m > 0 ? 'left' : 'right', t, d, { w: [-p.w[0] + 0.14, p.w[1] - 0.14], e: [0.55, Math.min(-0.3, p.w[1])] }); else this.arm(this.swordHand, t, d, p); };
    const mean = Math.atan2(0.9, 0.25 * m) * 180 / Math.PI; // the blade points up and forward, its tip leads the hand
    const a = (x: number, y: number) => Math.atan2(0.75 + y * 0.9, 0.2 * m + x * 1.6) * 180 / Math.PI;
    void mean;
    if (up) { go(at - up - 0.05, up, from); this.turn(at - up - 0.05, up, a(-c, -s)); }
    go(at, dur, to); this.turn(at, dur, a(c, s)); this.lean(at, dur, 0.18 * c, s < -0.5 ? 0.18 : 0);
    if (o.stay) return this;
    go(at + dur + 0.12, 0.4, ARM.ready); this.turn(at + dur + 0.12, 0.4, m > 0 ? 75 : 105); this.lean(at + dur + 0.1, 0.4, 0);
    if (o.two) this.arm(m > 0 ? 'left' : 'right', at + dur + 0.12, 0.4, ARM.grip);
    return this;
  }

  private num(k: Track<number>, t: number) { let v = 0; for (const q of k) if (t > q.at) v += (q.to - v) * ease((t - q.at) / q.dur); return v; }
  private vec(k: Track<{ w: Vec; e: Vec }>, t: number) {
    const v = { w: { x: 0, y: 0 }, e: { x: 0, y: 0 } };
    for (const q of k) { if (t <= q.at) continue; const s = ease((t - q.at) / q.dur); for (const n of ['w', 'e'] as const) { v[n].x += (q.to[n].x - v[n].x) * s; v[n].y += (q.to[n].y - v[n].y) * s; } }
    return v;
  }
  /** Height of the body in the air (+) or with bent knees (-), m. */
  private hop(t: number) {
    let y = 0;
    for (const { at, h, dip } of this.jumps) {
      const s = t - at, v0 = Math.sqrt(2 * G * h), down = 0.2, up = Math.min(0.2, 2 * dip / v0), fly = 2 * v0 / G, a = s - down, b = a - up, c = b - fly;
      if (s < 0) continue;
      if (a < 0) y -= dip * ease(s / down);
      else if (b < 0) y -= dip * (1 - (a / up) ** 2);
      else if (c < 0) y += v0 * b - G * b * b / 2;
      else if (c < 0.12) y -= dip * 0.8 * ease(c / 0.12) ;
      else y -= dip * 0.8 * (1 - ease((c - 0.12) / 0.25));
    }
    return y;
  }
  /** Joints in metres from the starting place of the middle of the shoulders. */
  at(t: number, who: Who, o: Mess = {}) {
    const u = who.u, X = this.num(this.X, t), Xs = this.num(this.X, t + 0.02), q = this.num(this.squatT, t), hop = this.hop(t), lean = this.num(this.leanT, t) * u, bow = this.num(this.bowT, t) * u;
    let bob = 0; for (const b of this.bobs) { const k = (t - b.at) / b.dur; if (k > 0 && k < 1) bob -= 0.03 * Math.sin(Math.PI * k); }
    const sway = 0.008 * Math.sin(t * 1.9), breath = 0.003 * Math.sin(t * 1.5);
    const sx = Xs + lean + sway, sy = hop + bob - q - bow + breath, hx = X + lean * 0.3 + sway * 0.7, hy = who.hip * u + hop + bob - q * 0.8 - bow * 0.15;
    const L = this.vec(this.arms.left, t), R = this.vec(this.arms.right, t);
    // Arms fly about while stepping and are never quite still.
    if (o.flail) { let w = 0.25 * Math.sin(t * 5.1); for (const b of this.bobs) { const k = (t - b.at) / 0.6; if (k > 0 && k < 1) w += 1.6 * Math.sin(Math.PI * 2 * k) * (1 - k); } for (const [a, s] of [[L, -1], [R, 1]] as const) if (Math.abs(a.w.y + 0.2) > 0.3) { a.w.x += o.flail * w * (s > 0 ? 1 : 0.8); a.w.y += o.flail * 0.5 * Math.abs(w); a.e.x += o.flail * w * 0.4; } }
    // A lifted arm takes its shoulder along.
    const lift = (a: { e: Vec }) => Math.max(0, a.e.y + 0.3) * 0.2 * u;
    const P = (x: number, y: number): Vec => ({ x, y }), A = (a: Vec) => P(sx + a.x * u, sy + a.y * u), F = (a: { w: Vec; e: Vec }) => { const dx = a.w.x - a.e.x, dy = a.w.y - a.e.y; return A({ x: a.w.x + dx * 0.32, y: a.w.y + dy * 0.32 }); };
    const tw = (this.num(this.twistT, t) + (o.twist ?? 0) * ease((t - 1.5) / 0.6)) * Math.PI / 180, sl = (o.slouch ?? 0) * u * ease((t - 1.5) / 2.5), ct = Math.cos(tw), st = Math.sin(tw);
    /** Turns with the torso: `z` = how far before it, u. */
    const T = (p: Vec, z: number, cx = sx, k = 1): Vec => ({ x: cx + (p.x - cx) * (1 - (1 - ct) * k) + z * u * st * k, y: p.y }), Z = (p: Vec) => (p.y - sy > -1.1 * u ? 0.55 : 0.05), D = (p: Vec, k = 1): Vec => ({ x: p.x, y: p.y - sl * k });
    const wr = this.swordHand === 'left' ? A(L.w) : A(R.w), ang = this.num(this.angle, t) * Math.PI / 180, hid = (h: Hand) => { let v = 0.95; for (const k of this.hidden) if (k.hand === h && t >= k.from && t < k.to) v = k.vis; return v; };
    const arm = (p: Vec) => D(T(p, Z(p))), swh = T(wr, Z(wr)), hilt = { x: swh.x + Math.cos(ang) * 0.1 * u, y: swh.y - sl + Math.sin(ang) * 0.1 * u }, tip = { x: swh.x + Math.cos(ang) * 1.6 * u, y: swh.y - sl + Math.sin(ang) * 1.6 * u };
    return {
      nose: D(T(P(sx + lean * 0.2, sy + who.nose * u - q * 0.05), o.face ? 0 : 0.35), 1.5), lSh: D(T(P(sx - u / 2, sy + lift(L)), 0)), rSh: D(T(P(sx + u / 2, sy + lift(R)), 0)), lEl: D(T(A(L.e), 0.15)), rEl: D(T(A(R.e), 0.15)), lWr: arm(A(L.w)), rWr: arm(A(R.w)), lHa: arm(F(L)), rHa: arm(F(R)),
      lHip: T(P(hx - 0.3 * u, hy), 0, hx, 0.6), rHip: T(P(hx + 0.3 * u, hy), 0, hx, 0.6), hilt, tip, yaw: st, vis: { left: hid('left'), right: hid('right') },
    };
  }
}

/** What real children add. All in u or degrees; it begins after the standing pose was learned. */
export interface Mess { /** torso turned */ twist?: number; /** the face stays towards the screen */ face?: boolean; /** shoulders sink, the head comes forward */ slouch?: number; /** arms swing with every step */ flail?: number; /** loose clothes: joints wander, u */ cloth?: number; /** hips at the lower edge: guessed, seen or not from frame to frame */ knees?: boolean }
export interface Shot extends Mess { who?: Who; /** m */ dist?: number; fps?: number; seed?: number; /** image heights */ noise?: number; /** share of frames in which nobody is found */ drop?: number; /** height of the shoulders in the picture */ top?: number; hips?: boolean; mode?: 'bands' | 'forearm'; x?: number }
export const ASPECT = 16 / 9;
/** Plays the script to the end and a little longer. */
export function* film(s: Script, o: Shot = {}): Generator<BodyFrame> {
  const { who = CHILD, dist = 2.5, fps = 30, noise = 0.0025, drop = 0.02, top = 0.64, hips = true, mode = 'bands' } = o, H = 0.75 * dist;
  let seed = (o.seed ?? 1) * 7919 + 13;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.7;
  const soft = new Map<string, Vec>(), loose = new Map<string, Vec>(); let tp = 0, wasTip: Vec | null = null;
  for (let t = 0; t < s.end + 0.8; t += (1 + (rnd() - 0.5) * 0.3) / fps) {
    const j = s.at(t, who, o), dt = t - tp; tp = t;
    // Slow wandering (about 0.15 s), the same for wrist and fingers.
    const wander = (k: string, by: number): Vec => { const a = loose.get(k) ?? { x: 0, y: 0 }, e = Math.exp(-dt / 0.15), g = by * Math.sqrt(1 - e * e) * who.u / H; const r = { x: a.x * e + gauss() * g, y: a.y * e + gauss() * g }; loose.set(k, r); return r; };
    if (o.cloth || o.knees) for (const [k, ps, m] of [['s', [j.lSh], 0.6], ['S', [j.rSh], 0.6], ['e', [j.lEl], 1.2], ['E', [j.rEl], 1.2], ['w', [j.lWr, j.lHa], 1], ['W', [j.rWr, j.rHa], 1], ['h', [j.lHip], 1.2], ['H', [j.rHip], 1.2]] as const) { const hip = k === 'h' || k === 'H', w = wander(k, (o.cloth ?? 0) * m + (hip && o.knees ? 0.07 : 0)); for (const p of ps) { p.x += w.x * H; p.y += w.y * H; } }
    const hv = !hips ? 0.2 : o.knees ? 0.5 + 0.25 * Math.sin(t * 2.3) + 0.1 * gauss() : 0.95;
    const img = (k: string, p: Vec, n = noise): Vec => {
      const q = { x: ASPECT / 2 + (o.x ?? 0) + p.x / H, y: top + p.y / H }, a = soft.get(k) ?? q, e = 1 - Math.exp(-dt / 0.022);
      const r = { x: a.x + (q.x - a.x) * e, y: a.y + (q.y - a.y) * e }; soft.set(k, r);
      return { x: r.x + gauss() * n, y: r.y + gauss() * n };
    };
    const lm = new Float32Array(33 * 4);
    const put = (i: number, p: Vec, v = 0.98) => { lm[i * 4] = 1 - p.x / ASPECT; lm[i * 4 + 1] = 1 - p.y; lm[i * 4 + 3] = v; };
    const { left, right } = j.vis;
    put(LM.nose, img('nose', j.nose)); put(LM.lSh, img('lSh', j.lSh)); put(LM.rSh, img('rSh', j.rSh)); put(LM.lEl, img('lEl', j.lEl)); put(LM.rEl, img('rEl', j.rEl));
    put(LM.lWr, img('lWr', j.lWr, noise * (left < 0.5 ? 6 : 1.4)), left); put(LM.rWr, img('rWr', j.rWr, noise * (right < 0.5 ? 6 : 1.4)), right);
    for (const i of [LM.lPinky, LM.lIndex]) put(i, img('lHa', j.lHa, noise * 2), left);
    for (const i of [LM.rPinky, LM.rIndex]) put(i, img('rHa', j.rHa, noise * 2), right);
    put(LM.lHip, img('lHip', j.lHip, noise * 1.3), hv); put(LM.rHip, img('rHip', j.rHip, noise * 1.3), hv);
    // The model's depth: about three times too deep, and rough.
    const deep = wander('z', 0.25), z = (1.5 * j.yaw * who.u / H + deep.x / 2) / ASPECT; lm[LM.lSh * 4 + 2] = -z; lm[LM.rSh * 4 + 2] = z;
    const none = rnd() < drop || s.gone.some(([a, b]) => t >= a && t < b), out = (p: Vec) => p.x < 0 || p.y < 0 || p.y > 1 || p.x > ASPECT;
    const raw = (p: Vec): Vec => ({ x: ASPECT / 2 + (o.x ?? 0) + p.x / H + gauss() * noise * 0.6, y: top + p.y / H + gauss() * noise * 0.6 });
    const hand = s.swordHand, u = who.u / H, wr = hand === 'left' ? j.lWr : j.rWr, el = hand === 'left' ? j.lEl : j.rEl;
    let hilt = raw(j.hilt), tip = raw(j.tip), source: SaberState['source'] = mode, confidence = 0.9;
    if (mode === 'forearm') { const d = Math.hypot(wr.x - el.x, wr.y - el.y) || 1, a = { x: (wr.x - el.x) / d, y: (wr.y - el.y) / d }; hilt = raw(wr); tip = { x: hilt.x + a.x * 1.4 * u, y: hilt.y + a.y * 1.4 * u }; }
    else {
      const v = wasTip && dt ? Math.hypot(tip.x - wasTip.x, tip.y - wasTip.y) / dt / u : 0;
      if (out(tip)) { source = 'hilt'; confidence = 0.55; } else if (rnd() < (v > 12 ? 0.25 : 0.04)) { source = 'predicted'; confidence = 0.3; }
    }
    wasTip = tip;
    yield {
      t: 1.7e12 + t * 1000, aspect: ASPECT, lm: none ? null : lm,
      saber: { t: 1.7e12 + t * 1000, source, confidence, hilt, tip, angle: Math.atan2(tip.y - hilt.y, tip.x - hilt.x) * 180 / Math.PI, omega: 0, tipV: { x: 0, y: 0 }, flat: 1, hand, u },
    };
  }
}
