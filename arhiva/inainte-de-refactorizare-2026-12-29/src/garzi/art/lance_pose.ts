/**
 * How the Mosquito stands and strikes. A pose is a flat list of numbers in his own space: +z ahead, +x = RIGHT of the screen (his left hand).
 * Written directly as a silhouette: where the hips are, where the lance is held and where it points; arms and legs follow by themselves (lance.ts).
 * act() is a pure function of the view and of `base`, the pose he had when the act began: so nothing pops, whatever the order of the acts.
 */
import { clamp01, ease, lerp } from '../../joc/art/load.ts';
import type { Blow, GuardView, GuardsView } from '../types.ts';

type V = readonly [number, number, number];
interface Full {
  hip: V; /** forward, to +x, sideways towards -x */ bend: number; twist: number; tilt: number;
  /** Lance: the point held, where it points; where on it the hands are (+x hand, -x hand). */ grip: V; dir: V; u: readonly [number, number];
  /** Hands that are not on the lance: weight, place, open fingers. */ free: readonly [number, number]; handL: V; handR: V; open: readonly [number, number];
  /** Ankles; toes down (+). */ footL: V; footR: V; toe: readonly [number, number];
  /** Head: down, to +x, sideways towards -x. */ nod: number; look: number; cock: number;
  /** Whole figure: turn, metres ahead, to +x and up, squash, somersault forward and sideways, length along the blow. */ turn: number; ahead: number; aside: number; lift: number; squash: number; roll: number; wheel: number; long: number;
  /** Share of the step that makes the point reach the hero. */ lunge: number;
  /** Abdomen up (+); wings: outwards, back, buzz. */ tail: number; out: number; back: number; buzz: number;
}
const ORDER = { hip: 3, bend: 1, twist: 1, tilt: 1, grip: 3, dir: 3, u: 2, free: 2, handL: 3, handR: 3, open: 2, footL: 3, footR: 3, toe: 2, nod: 1, look: 1, cock: 1, turn: 1, ahead: 1, aside: 1, lift: 1, squash: 1, roll: 1, wheel: 1, long: 1, lunge: 1, tail: 1, out: 1, back: 1, buzz: 1 } as const;
/** Place of every field in the list. */
export const I = (() => { const o: Record<string, number> = {}; let n = 0; for (const [k, w] of Object.entries(ORDER)) { o[k] = n; n += w; } return o as Record<keyof typeof ORDER, number>; })();
const SIZE = Object.values(ORDER).reduce((a, b) => a + b, 0);
export type Pose = Float64Array;
export const blank = (): Pose => new Float64Array(SIZE);
function from(base: Pose | null, p: Partial<Full>): Pose { const o = base ? base.slice() : blank(); for (const k in p) { const v = p[k as keyof Full]!; if (typeof v === 'number') o[I[k as keyof Full]] = v; else for (let i = 0; i < v.length; i++) o[I[k as keyof Full] + i] = v[i]; } return o; }
const mix = (o: Pose, a: Pose, b: Pose, k: number) => { for (let i = 0; i < SIZE; i++) o[i] = a[i] + (b[i] - a[i]) * k; return o; };
/** As mix, but a lance that turns right round goes over the top, not through his chest. */
export function blend(o: Pose, a: Pose, b: Pose, k: number): Pose {
  const d = I.dir, against = clamp01(-(a[d] * b[d] + a[d + 1] * b[d + 1] + a[d + 2] * b[d + 2])); mix(o, a, b, k); o[d + 1] += against * 1.6 * k * (1 - k) * 2; return o;
}
/** The same thing from the other side. */
function mirror(p: Pose): Pose {
  const o = p.slice(), swap = (a: number, b: number, w: number) => { for (let i = 0; i < w; i++) { o[a + i] = p[b + i]; o[b + i] = p[a + i]; } };
  for (const k of ['hip', 'grip', 'dir', 'twist', 'tilt', 'look', 'cock', 'turn', 'aside', 'wheel'] as const) o[I[k]] = -p[I[k]];
  swap(I.handL, I.handR, 3); swap(I.footL, I.footR, 3); for (const k of ['handL', 'handR', 'footL', 'footR'] as const) o[I[k]] *= -1;
  for (const k of ['u', 'free', 'open', 'toe'] as const) swap(I[k], I[k] + 1, 1); return o;
}
interface Pair { a: Pose; b: Pose }
const both = (p: Pose): Pair => ({ a: p, b: mirror(p) });
const of = (p: Pair, g: GuardView) => (g.from < 0 ? p.b : p.a);

/** Proud guard: lance upright beside him, fist on the hip, chin up. */
export const PROUD = from(null, {
  hip: [0.04, 1.23, 0], bend: -0.06, twist: 0.22, tilt: -0.05, grip: [-0.62, 1.66, 0.3], dir: [-0.06, 1, 0.03], u: [-0.6, -0.12], free: [1, 0], handL: [0.44, 1.42, 0.12], handR: [-0.6, 1.4, 0.2], open: [0, 0],
  footL: [0.36, 0, 0.16], footR: [-0.26, 0, -0.14], toe: [0, 0], nod: -0.08, squash: 1, long: 1, tail: 0.1, out: 0.55, back: 0.5, buzz: 0.12,
});
const TWO = from(PROUD, { free: [0, 0], twist: 0, tilt: 0 });

interface Set3 { wind: Pair; hit: Pair; end: Pair; /** drawn still farther while it is held */ pull: Pair; quick: number }
const set = (quick: number, wind: Pose, pull: Partial<Full>, hit: Pose, end: Partial<Full>): Set3 => ({ quick, wind: both(wind), pull: both(from(wind, pull)), hit: both(hit), end: both(from(hit, end)) });
/** Written for a blow that comes from +x, the right of the screen. */
const BLOWS: Partial<Record<Blow, Set3>> = {
  // a spider flat on the floor, tail in the air, the lance a long bar along the ground
  low: set(0.13, from(TWO, { hip: [-0.2, 0.62, -0.25], bend: 0.72, twist: 0.45, tilt: 0.12, grip: [1.1, 0.33, 0.4], dir: [1, -0.05, 0.1], u: [-0.42, -1.25], footL: [0.98, 0, 0.12], footR: [-1.2, 0, -0.05], nod: -0.1, cock: 0.22, tail: 1.25, out: 1.25, back: 0.75, buzz: 0.25 }),
    { hip: [-0.38, 0.55, -0.32], grip: [1.42, 0.31, 0.32], twist: 0.7, tilt: 0.2, tail: 1.45 },
    from(TWO, { hip: [-0.05, 0.66, 0.35], bend: 0.85, twist: -0.25, grip: [0.15, 0.3, 1.2], dir: [0, -0.05, 1], u: [-0.1, -0.85], footL: [0.85, 0, 0.45], footR: [-0.95, 0, -0.35], nod: -0.2, tail: 1.0, out: 1.2, back: 0.8, buzz: 1, lunge: 1 }),
    { hip: [0.2, 0.7, 0.3], bend: 0.75, twist: -1.15, tilt: -0.22, grip: [-0.82, 0.42, 0.5], dir: [-1, 0.06, -0.12], u: [-0.12, -0.8], footL: [0.75, 0.16, 0.5], footR: [-0.85, 0, -0.1], toe: [0.3, 0], cock: -0.25 }),
  // an exclamation mark: on his toes, arms straight up, the lance a long bar over the head
  high: set(0.13, from(TWO, { hip: [0, 1.52, -0.12], bend: -0.14, twist: 0.2, tilt: 0.05, grip: [0.46, 3.36, 0.08], dir: [1, 0.03, 0.05], u: [-0.05, -0.85], footL: [0.15, 0.12, 0.05], footR: [-0.15, 0.12, -0.08], toe: [0.75, 0.75], nod: 0.2, cock: -0.12, tail: -0.5, out: 2.0, back: 0.5, buzz: 0.35 }),
    { hip: [-0.1, 1.6, -0.24], bend: -0.26, twist: 0.42, tilt: 0.12, grip: [0.68, 3.42, -0.05] },
    from(TWO, { hip: [0, 1.2, 0.4], bend: 0.35, twist: -0.25, grip: [0.1, 1.72, 1.2], dir: [0, -0.08, 1], u: [-0.1, -0.85], footL: [0.35, 0, 0.75], footR: [-0.35, 0, -0.45], nod: 0.05, tail: 0.5, out: 1.1, back: 0.9, buzz: 1, lunge: 1 }),
    { twist: -1.25, tilt: 0.16, bend: 0.25, grip: [-0.85, 1.78, 0.4], dir: [-1, 0.1, -0.2], u: [-0.12, -0.75], footR: [-0.5, 0.22, -0.55], toe: [0, 0.6], cock: 0.2 }),
  // coiled like a spring: thrown back over the rear leg, the lance drawn to the shoulder, its burning moon of a guard faces you, wings up in a V
  thrust: set(0.1, from(PROUD, { hip: [-0.1, 0.92, -0.7], bend: -0.05, twist: -1.0, tilt: 0.12, grip: [-0.9, 1.84, -0.35], dir: [0.22, -0.17, 1], u: [-0.6, -0.2], free: [1, 0], handL: [0.62, 1.62, 0.5], open: [1, 0], footL: [0.42, 0.06, 0.55], footR: [-0.55, 0, -1.2], toe: [-0.35, 0], nod: 0.12, look: -0.04, cock: 0.26, tail: 0.9, out: 0.42, back: 0.05, buzz: 1 }),
    { hip: [-0.24, 0.72, -1.02], twist: -1.35, bend: 0.08, tilt: 0.2, grip: [-1.02, 1.82, -0.9], dir: [0.22, -0.2, 1], handL: [0.6, 1.5, 0.3], cock: 0.34, out: 0.3, squash: 0.95 },
    from(PROUD, { hip: [0, 0.88, 0.75], bend: 0.62, twist: 0.8, grip: [-0.08, 1.24, 2.0], dir: [0, -0.03, 1], u: [-0.6, -0.16], free: [1, 0], handL: [0.95, 1.55, -0.1], open: [1, 0], footL: [0.28, 0, 1.45], footR: [-0.32, 0, -0.6], toe: [0, 0.6], nod: -0.05, tail: 0.6, out: 0.9, back: 1.35, buzz: 1, long: 1.12, lunge: 1 }),
    { hip: [0, 0.82, 0.95], bend: 0.78, grip: [-0.06, 1.12, 2.3], handL: [0.9, 1.75, 0.1], footR: [-0.4, 0.3, -0.5], toe: [0, 0.9], long: 1 }),
};
const TIRED = from(PROUD, { hip: [0.08, 0.98, -0.2], bend: 0.5, twist: -0.25, tilt: 0.34, grip: [-0.98, 1.66, 0.12], dir: [-0.1, 1, -0.04], u: [-0.42, -0.08], free: [1, 0], handL: [0.52, 0.82, 0.42], open: [0.4, 0], footL: [0.5, 0, 0], footR: [-0.32, 0, -0.1], nod: -0.12, cock: 0.32, tail: -0.35, out: 2.1, back: 0.35, buzz: 0 });
const DIZZY = from(PROUD, { hip: [0, 1.18, -0.05], bend: 0.05, twist: 0, tilt: 0, grip: [-0.72, 1.2, 0.35], dir: [-0.75, 0.6, 0.3], u: [-0.5, -0.1], free: [1, 0], handL: [0.75, 1.25, 0.25], open: [1, 0], footL: [0.34, 0, 0.2], footR: [-0.34, 0, -0.1], nod: 0.15, tail: -0.2, out: 1.6, back: 0.4, buzz: 0 });
/** The first beat when something hits him. */
const STRUCK = {
  // folded like an accordion
  smash: from(PROUD, { hip: [0, 0.6, -0.1], bend: 0.35, twist: 0, squash: 0.58, nod: 0.25, grip: [-0.95, 0.75, 0.3], dir: [-1, 0.25, 0.4], handL: [1.05, 0.95, 0.3], open: [1, 0], footL: [1.0, 0, 0.1], footR: [-1.0, 0, 0.1], tail: 0.9, out: 1.45, back: 0.2 }),
  // his feet are gone from under him: he lies in the air
  legs: from(PROUD, { hip: [0, 1.1, -0.1], bend: 0.2, twist: 0, nod: -0.2, grip: [-0.8, 2.3, 0.3], dir: [-0.5, 1, 0.1], handL: [0.85, 2.2, 0.3], open: [1, 0], footL: [0.75, 0.3, 0.2], footR: [-0.35, -0.1, -0.2], toe: [0.7, 0.7], tail: 1.2, out: 1.0, back: 0.1, buzz: 1 }),
  // spun like a top
  flank: from(PROUD, { hip: [0.25, 1.05, -0.2], bend: 0, twist: 0.6, tilt: 0.42, nod: 0.1, cock: 0.4, grip: [-0.9, 1.75, 0.2], dir: [-1, 0.5, 0.1], handL: [1.0, 1.8, 0.1], open: [1, 0], footL: [0.3, 0, 0], footR: [-0.75, 0.5, 0], toe: [0, 0.6], tail: 0.6, out: 1.3, back: 0.1, buzz: 0.6 }),
  // his own blow comes back: bent over backwards on his heels
  return: from(PROUD, { hip: [0, 1.05, -0.35], bend: -0.75, twist: 0, nod: -0.35, grip: [-0.85, 2.35, -0.2], dir: [-0.65, 0.9, -0.5], handL: [1.0, 2.1, -0.1], open: [1, 0], footL: [0.35, 0.42, 0.65], footR: [-0.32, 0, 0.1], toe: [-0.7, -0.4], tail: -0.4, out: 1.4, back: -0.1, buzz: 0.6 }),
  // knocked off his feet, sitting in the air
  burst: from(PROUD, { hip: [0, 1.2, -0.45], bend: -0.2, twist: -0.3, roll: -0.45, nod: 0.3, grip: [-0.95, 1.7, 0.2], dir: [-0.9, 0.7, 0.2], handL: [0.95, 1.65, 0.5], open: [1, 0], footL: [0.42, 0.75, 0.75], footR: [-0.42, 0.55, 0.85], toe: [-0.6, -0.6], tail: -0.3, out: 1.2, back: 0, buzz: 1 }),
};
const FLAIL = from(PROUD, { hip: [0, 1.3, 0], bend: 0.15, free: [1, 1], handL: [0.85, 2.3, 0.2], handR: [-0.85, 2.3, 0.2], open: [1, 1], footL: [0.4, 0.45, 0.35], footR: [-0.4, 0.3, -0.35], toe: [0.4, 0.4], out: 0.9, back: 0.3, buzz: 1 });

const out3 = (x: number) => 1 - (1 - clamp01(x)) ** 3;
/** Goes past the goal and comes back. */
const over = (x: number, s = 1.6) => { x = clamp01(x) - 1; return 1 + (s + 1) * x * x * x + s * x * x; };
const hash = (n: number) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };
const A = blank(), B = blank(), C = blank();

/** Proud and never still: weight from foot to foot, a twitch of the head, and up on his wings when he likes himself. */
function idle(o: Pose, g: GuardView, v: GuardsView, t: number): Pose {
  o.set(PROUD); const s = Math.sin(t * 2.3 + g.id), n = Math.sin(t * 7.5), beat = Math.floor(t * 1.7 + g.id * 0.37), twitch = clamp01((t * 1.7 + g.id * 0.37 - beat) * 9), aim = lerp(hash(beat - 1), hash(beat), ease(twitch)) - 0.5;
  o[I.hip] += s * 0.07; o[I.hip + 1] += n * 0.022; o[I.tilt] += s * 0.07; o[I.bend] += n * 0.02; o[I.look] = aim * 0.42; o[I.cock] = -aim * 0.3 + s * 0.06; o[I.handL + 1] += n * 0.02; o[I.tail] += Math.sin(t * 3.1) * 0.12;
  const watching = g.id !== v.focus, up = v.hero.act === 'down' ? ease(g.since * 3) : ease((Math.sin(Math.max(0, g.since - (watching ? 0 : 0.7)) * 1.7 - 0.6) - 0.1) * 2);
  if (up > 0) { o[I.lift] = up * (0.3 + Math.sin(t * 9) * 0.03); o[I.buzz] = lerp(o[I.buzz], 1, up); for (const f of [I.footL, I.footR]) { o[f] *= 1 - 0.5 * up; o[f + 1] += 0.02 * up; o[f + 2] -= 0.22 * up; } o[I.toe] = o[I.toe + 1] = 0.7 * up; o[I.nod] -= 0.16 * up; o[I.grip + 1] -= 0.12 * up; o[I.out] = lerp(o[I.out], 0.9, up); }
  return o;
}

/** His pose now. base: the pose at the moment this act began (never changed here). d: metres to the hero. The result is `o`. */
export function act(o: Pose, base: Pose, g: GuardView, v: GuardsView, t: number, d: number): Pose {
  const S = g.blow ? BLOWS[g.blow] : undefined, s = g.since;
  switch (g.act) {
    case 'warn': case 'strike': if (S) {
      const hit = of(S.hit, g), end = of(S.end, g), quick = S.quick, left = g.left;
      if (g.act === 'strike' && left <= 0) { const x = Math.max(0, s - 0.05); blend(o, hit, end, over(x / 0.12, 2.4)); return step(o, hit, d); }
      // quickly into the picture, a little too far; then held, drawn tighter and tighter, shaking
      const go = g.act === 'warn' ? g.k : 1, pull = ease((go - 0.34) / 0.6), W = blend(A, of(S.wind, g), of(S.pull, g), pull); if (go < 0.34) blend(o, base, W, over(go / 0.34)); else o.set(W);
      const shake = Math.sin(t * 61) * 0.02 * pull; o[I.grip + 1] += shake; o[I.hip] += shake * 0.7; o[I.bend] += shake * 0.6; o[I.grip] += Math.cos(t * 47) * 0.012 * pull;
      if (left < quick) { const k = 1 - Math.max(0, left) / quick; C.set(hit); step(C, hit, d); B.set(o); blend(o, B, C, k * k * (1.6 - 0.6 * k)); }
      return o;
    } break;
    case 'after': if (S) {
      // too far, on one leg: a moment to strike back
      const w = Math.exp(-s * 1.1), n = Math.sin(s * 11), m = Math.sin(s * 7.3 + 1); o.set(base); o[I.tilt] += n * 0.13 * w; o[I.hip] += n * 0.07 * w; o[I.hip + 1] += Math.abs(m) * 0.05 * w; o[I.twist] += m * 0.1 * w; o[I.dir + 1] += n * 0.09 * w; o[I.grip + 1] += m * 0.05 * w; o[I.cock] += n * 0.2 * w; o[I.buzz] = 0.8 * w; o[I.lift] = 0;
      const long = s / Math.max(0.02, g.k), from = Math.min(long * 0.6, 0.72), up = ease((s - from) / Math.min(0.42, long * 0.4));
      if (up > 0) { idle(B, g, v, t); if (mocks(v, g)) oops(B, s); A.set(o); blend(o, A, B, up); } return o;
    } break;
    case 'enter': {
      // falls from the sky on his wings, bounces, twirls the lance once round, and there he is
      const a = 0.36, k = g.k; o.set(PROUD); idle(B, g, v, t); const fall = clamp01(k / a), land = clamp01((k - a) / 0.2), show = clamp01((k - a - 0.04) / 0.42);
      if (fall < 1) { mix(o, PROUD, FLAIL, 1); o[I.free + 1] = 0; o[I.grip + 1] = 2.2; o[I.grip] = -0.7; o[I.dir] = -0.5; o[I.lift] = 6.2 * (1 - fall * fall); o[I.wheel] = Math.sin(k * 40) * 0.12; return o; }
      const q = Math.sin(land * Math.PI) * (1 - land * 0.4); blend(A, FLAIL, PROUD, ease(land * 1.6)); A[I.free + 1] = 0; A[I.squash] = 1 - 0.34 * q; A[I.hip + 1] -= 0.4 * q; A[I.footL + 1] *= 0; A[I.footR + 1] *= 0; A[I.footL] += 0.3 * q; A[I.footR] -= 0.3 * q; A[I.buzz] = lerp(1, 0.4, land);
      const turn = Math.sin(show * Math.PI) ** 0.6, w = show * show * (3 - 2 * show) * Math.PI * 2; A[I.grip] = lerp(PROUD[I.grip], -0.5, turn); A[I.grip + 1] = lerp(PROUD[I.grip + 1], 2.0, turn); A[I.grip + 2] = lerp(PROUD[I.grip + 2], 0.85, turn); A[I.dir] = Math.sin(-w) - 0.06; A[I.dir + 1] = Math.cos(w); A[I.dir + 2] = 0.1; A[I.nod] = -0.2 * show; A[I.bend] = -0.14 * show; A[I.u + 1] = lerp(-0.12, -0.05, turn);
      return blend(o, A, B, ease((k - 0.86) / 0.14));
    }
    case 'open': {
      const p = Math.sin(t * 8.5); o.set(TIRED); o[I.hip + 1] += p * 0.05; o[I.bend] += p * 0.08; o[I.nod] += Math.sin(t * 8.5 - 1) * 0.1; o[I.tilt] += Math.sin(t * 2.6) * 0.07; o[I.tail] += p * 0.15; o[I.dir] += Math.sin(t * 2.6) * 0.05; A.set(o); return blend(o, base, A, over(s / 0.28, 1));
    }
    case 'hurt': {
      const by = g.hurt.by, P = STRUCK[by === 'special' || by === 'friend' ? 'burst' : by], k = out3(s / 0.07); A.set(P); const long = Math.max(0.05, s / Math.max(0.05, g.k)), back = ease((s - long * 0.5) / (long * 0.5));
      if (by === 'flank') { A[I.turn] = (Math.cos(v.hero.degrees * Math.PI / 180) < 0 ? 1 : -1) * Math.PI * 2 * ease(s / long); A[I.lift] = 0.25 * Math.sin(Math.PI * clamp01(s / long)); }
      if (by === 'smash') A[I.squash] = 0.58 + 0.16 * Math.sin(s * 26) * Math.exp(-s * 5) + 0.12 * clamp01(s / long);
      if (by === 'legs') A[I.wheel] = (Math.cos(v.hero.degrees * Math.PI / 180) < 0 ? -1 : 1) * 1.35 * out3(s / (long * 0.45));
      if (by === 'legs' || by === 'burst') A[I.lift] = (by === 'legs' ? 0.35 : 0.45) * Math.sin(Math.PI * clamp01(s / long));
      if (by === 'return') { A[I.ahead] = -0.35 * out3(s / long); A[I.footL + 1] *= 0.6 + 0.4 * Math.cos(s * 22); }
      if (k < 1) { B.set(A); blend(A, base, B, k); } idle(B, g, v, t); B[I.turn] = A[I.turn]; return blend(o, A, B, back);
    }
    case 'stunned': {
      const f = g.hurt.by === 'friend', w = Math.sin(s * 4.6), c = Math.cos(s * 4.6), wake = ease((g.k - 0.8) / 0.2); o.set(DIZZY);
      o[I.tilt] = w * 0.34; o[I.bend] = 0.1 + c * 0.2; o[I.hip] = -w * 0.16; o[I.hip + 2] += c * 0.1; o[I.cock] = w * 0.4; o[I.nod] = 0.15 + c * 0.25; o[I.twist] = Math.sin(s * 2.3) * 0.35; o[I.dir] += c * 0.25; o[I.handL + 1] += w * 0.35; o[I.footL + 1] = Math.max(0, w) * 0.2; o[I.footR + 1] = Math.max(0, -w) * 0.2; o[I.squash] = 1 + c * 0.03;
      if (f) { const scold = ease((g.k - 0.5) / 0.12) * (1 - wake), side = other(g, v); B.set(PROUD); B[I.twist] = side * 0.7; B[I.look] = side * 1.05; B[I.bend] = 0.28; B[I.handL] = 0.55 + side * 0.25; B[I.handL + 1] = 2.35 + Math.sin(s * 24) * 0.16; B[I.handL + 2] = 0.5; B[I.buzz] = 1; A.set(o); blend(o, A, B, scold); }
      if (s < 0.4) { const p = f ? STRUCK.flank : STRUCK.return; blend(A, base, p, out3(s / 0.07)); A[I.lift] = 0.3 * Math.sin(Math.PI * clamp01(s / 0.4)); B.set(o); blend(o, A, B, ease((s - 0.16) / 0.24)); }
      if (wake > 0) { idle(B, g, v, t); A.set(o); blend(o, A, B, wake); } return o;
    }
    case 'beaten': {
      // the armour bursts, he stares at himself, and off he goes like a balloon that somebody let go of
      const fly = Math.max(0, s - 0.13); o.set(FLAIL); const f = Math.sin(s * 34); o[I.handL + 1] += f * 0.35; o[I.handR + 1] -= f * 0.35; o[I.footL + 2] += f * 0.4; o[I.footR + 2] -= f * 0.4; o[I.squash] = 1 - 0.42 * Math.exp(-s * 18) * Math.cos(s * 30) + 0.12 * clamp01(fly * 4); o[I.nod] = 0.2;
      o[I.lift] = 3.4 * fly ** 1.25 + 0.5 * Math.sin(fly * 15) * Math.min(1, fly * 4); o[I.aside] = Math.sin(fly * 11) * 0.95 * Math.min(1, fly * 4) * (g.from || 1); o[I.ahead] = -2.6 * fly * fly - 0.7 * fly; o[I.wheel] = Math.sin(fly * 11 + 1.2) * 0.75 * Math.min(1, fly * 5); o[I.roll] = fly * 2.2 * Math.min(1, fly * 2); o[I.turn] = fly * 9; o[I.tail] = -0.6 + f * 0.3;
      if (s < 0.08) { A.set(o); blend(o, base, A, out3(s / 0.08)); } return o;
    }
  }
  idle(A, g, v, t); if (mocks(v, g)) oops(A, s); return blend(o, base, A, ease(s / 0.24));
}
/** A friend has just been hit by a friend: that is always funny. */
export function mocks(v: GuardsView, g: GuardView): boolean { for (const q of v.guards) if (q.id !== g.id && q.hurt.by === 'friend' && q.act === 'stunned') return true; return false; }
/** Oh! The hand before the mouth, the shoulders shake with laughter. */
function oops(o: Pose, s: number) { const j = Math.abs(Math.sin(s * 15)) * 0.05; o[I.free] = 1; o[I.handL] = 0.2; o[I.handL + 1] = 2.12 + j; o[I.handL + 2] = 0.62; o[I.open] = 0.6; o[I.bend] += 0.22 + j; o[I.nod] += 0.1; o[I.hip + 1] += j; }
/** Which side his friend is on, as he sees it: -1 | 1 in his own +x. */
function other(g: GuardView, v: GuardsView): number { for (const q of v.guards) if (q.id !== g.id) return (q.x - g.x) * Math.cos(g.yaw) - (q.z - g.z) * Math.sin(g.yaw) > 0 ? 1 : -1; return 1; }
/** The step forward that takes the point just through the hero, wherever he stands. */
function step(o: Pose, hit: Pose, d: number): Pose { const q = I.dir, l = Math.hypot(hit[q], hit[q + 1], hit[q + 2]), reach = hit[I.grip + 2] + hit[q + 2] / l * 2.1 * hit[I.long]; o[I.ahead] += Math.min(2.6, Math.max(-1.1, d + 0.25 - reach)) * o[I.lunge]; return o; }
/** 0..1: how much this is a blow that is coming (the point turns gold). */
export function danger(g: GuardView): number { return g.act === 'warn' ? ease(g.k / 0.25) : g.act === 'strike' ? (g.left > 0 ? 1 : clamp01(1 - (g.since - 0.06) / 0.08)) : 0; }
