/**
 * How the Lantern stands and strikes: a proud, pompous, slightly clumsy night watchman. A pose is a flat list of numbers in his own space: +z ahead, +x = RIGHT of the screen (his left hand).
 * Written directly as a silhouette: where the hips are, where the lance is held and where it points; arms and legs follow by themselves (lantern.ts).
 * The head is the exception: nod, look and cock are measured from the camera, not from the chest, so his face is always there to be read.
 * act() is a pure function of the view and of `base`, the pose he had when the act began: so nothing pops, whatever the order of the acts. The timing of the blows is that of the Mosquito.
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
  /** The roof as a hat: lifted, tipped sideways towards -x and forward. */ hat: number; hatTip: number; hatNod: number;
  /** The keys: on the belt 0, round the finger of the +x hand 1; which way they stand there. */ keys: number; spin: number;
}
const ORDER = { hip: 3, bend: 1, twist: 1, tilt: 1, grip: 3, dir: 3, u: 2, free: 2, handL: 3, handR: 3, open: 2, footL: 3, footR: 3, toe: 2, nod: 1, look: 1, cock: 1, turn: 1, ahead: 1, aside: 1, lift: 1, squash: 1, roll: 1, wheel: 1, long: 1, lunge: 1, hat: 1, hatTip: 1, hatNod: 1, keys: 1, spin: 1 } as const;
/** Place of every field in the list. */
export const I = (() => { const o: Record<string, number> = {}; let n = 0; for (const [k, w] of Object.entries(ORDER)) { o[k] = n; n += w; } return o as Record<keyof typeof ORDER, number>; })();
const SIZE = Object.values(ORDER).reduce((a, b) => a + b, 0);
export const TIP = 2.1;
export type Pose = Float64Array;
export const blank = (): Pose => new Float64Array(SIZE);
function from(base: Pose | null, p: Partial<Full>): Pose { const o = base ? base.slice() : blank(); for (const k in p) { const v = p[k as keyof Full]!; if (typeof v === 'number') o[I[k as keyof Full]] = v; else for (let i = 0; i < v.length; i++) o[I[k as keyof Full] + i] = v[i]; } return o; }
/** As a straight mix, but a lance that turns right round goes over the top, not through his chest. */
function blend(o: Pose, a: Pose, b: Pose, k: number): Pose {
  const d = I.dir, against = clamp01(-(a[d] * b[d] + a[d + 1] * b[d + 1] + a[d + 2] * b[d + 2])); for (let i = 0; i < SIZE; i++) o[i] = a[i] + (b[i] - a[i]) * k; o[d + 1] += against * 1.6 * k * (1 - k) * 2; return o;
}
/** The same thing from the other side. */
function mirror(p: Pose, o: Pose = p.slice()): Pose {
  o.set(p); const swap = (a: number, b: number, w: number) => { for (let i = 0; i < w; i++) { o[a + i] = p[b + i]; o[b + i] = p[a + i]; } };
  for (const k of ['hip', 'grip', 'dir', 'twist', 'tilt', 'look', 'cock', 'turn', 'aside', 'wheel', 'hatTip'] as const) o[I[k]] = -p[I[k]];
  swap(I.handL, I.handR, 3); swap(I.footL, I.footR, 3); for (const k of ['handL', 'handR', 'footL', 'footR'] as const) o[I[k]] *= -1;
  for (const k of ['u', 'free', 'open', 'toe'] as const) swap(I[k], I[k] + 1, 1); return o;
}
interface Pair { a: Pose; b: Pose }
const both = (p: Pose): Pair => ({ a: p, b: mirror(p) });
const of = (p: Pair, g: GuardView) => (g.from < 0 ? p.b : p.a);

/** On his post: lance upright beside him, fist on the hip, chest out, hat a little to one side. */
export const PROUD = from(null, {
  hip: [0.03, 1.0, 0], bend: -0.12, twist: 0.12, tilt: -0.04, grip: [-1.1, 1.7, 0.26], dir: [-0.06, 1, 0.02], u: [-0.6, -0.2], free: [1, 0], handL: [0.46, 1.06, 0.16], handR: [-0.7, 1.2, 0.3], open: [0, 0],
  footL: [0.38, 0, 0.12], footR: [-0.36, 0, -0.06], toe: [0, 0], nod: -0.03, cock: 0.05, squash: 1, long: 1, hatTip: -0.05,
});
const TWO = from(PROUD, { free: [0, 0], twist: 0, tilt: 0, bend: 0 });

interface Set3 { wind: Pair; hit: Pair; end: Pair; /** drawn still farther while it is held */ pull: Pair; quick: number }
const set = (quick: number, wind: Pose, pull: Partial<Full>, hit: Pose, end: Partial<Full>): Set3 => ({ quick, wind: both(wind), pull: both(from(wind, pull)), hit: both(hit), end: both(from(hit, end)) });
/** Written for a blow that comes from +x, the right of the screen. */
const BLOWS: Partial<Record<Blow, Set3>> = {
  // squatting like a frog, one palm flat on the floor, the lance out to the side with its point along the ground
  low: set(0.13, from(TWO, { hip: [-0.3, 0.5, -0.3], bend: 0.42, twist: 0.3, tilt: 0.1, grip: [0.98, 0.5, 0.3], dir: [1, -0.17, 0.06], u: [0, -0.7], free: [0, 1], handR: [-0.74, 0.16, 0.62], open: [0, 1], footL: [0.56, 0, 0.16], footR: [-1.12, 0, -0.1], nod: 0.02, cock: 0.13, hatNod: 0.1 }),
    { hip: [-0.44, 0.45, -0.36], grip: [1.12, 0.52, 0.16], twist: 0.52, tilt: 0.2, cock: 0.22 },
    from(TWO, { hip: [-0.05, 0.6, 0.35], bend: 0.62, twist: -0.25, grip: [0.15, 0.3, 1.2], dir: [0, -0.05, 1], u: [-0.1, -0.72], footL: [0.75, 0, 0.45], footR: [-0.85, 0, -0.3], nod: 0.04, hatNod: -0.2, lunge: 1 }),
    { hip: [0.16, 0.66, 0.3], bend: 0.5, twist: -1.1, tilt: -0.2, grip: [-0.86, 0.42, 0.5], dir: [-1, 0.06, -0.12], u: [-0.05, -0.62], footL: [0.7, 0.18, 0.45], footR: [-0.75, 0, -0.1], toe: [0.3, 0], cock: -0.2 }),
  // a weight lifter: legs apart, both arms straight up, the lance a long bar across the point of his roof
  high: set(0.13, from(TWO, { hip: [0, 1.06, -0.08], bend: -0.1, twist: 0.1, grip: [0.92, 3.12, 0.5], dir: [1, 0.02, 0.0], u: [0, -1.64], footL: [0.42, 0, 0.05], footR: [-0.42, 0, 0], nod: -0.02, hatNod: -0.04 }),
    { hip: [-0.1, 1.09, -0.18], bend: -0.22, twist: 0.3, tilt: 0.1, grip: [0.95, 3.16, 0.44], footL: [0.42, 0.1, 0.05], toe: [0.5, 0], cock: 0.12 },
    from(TWO, { hip: [0, 0.96, 0.4], bend: 0.35, twist: -0.25, grip: [0.1, 1.68, 1.2], dir: [0, -0.07, 1], u: [-0.1, -0.72], footL: [0.35, 0, 0.75], footR: [-0.38, 0, -0.4], nod: 0.05, hatNod: -0.22, lunge: 1 }),
    { twist: -1.15, tilt: 0.14, bend: 0.2, grip: [-0.85, 1.6, 0.42], dir: [-1, 0.08, -0.2], u: [-0.05, -0.62], footR: [-0.5, 0.24, -0.45], toe: [0, 0.6], cock: 0.18 }),
  // taking aim: far back over the rear leg, the lance level at his breast, the burning point straight at you
  thrust: set(0.1, from(TWO, { hip: [-0.06, 0.78, -0.55], bend: 0.12, twist: -0.75, tilt: 0.06, grip: [-0.62, 1.2, -0.2], dir: [0.2, -0.03, 1], u: [0.44, -0.36], footL: [0.44, 0, 0.42], footR: [-0.52, 0, -0.95], toe: [-0.25, 0], nod: 0.05, cock: 0.14, hatNod: 0.08 }),
    { hip: [-0.16, 0.66, -0.86], twist: -1.05, tilt: 0.14, grip: [-0.7, 1.14, -0.72], dir: [0.2, -0.02, 1], u: [0.5, -0.4], footL: [0.44, 0.1, 0.42], toe: [-0.45, 0], cock: 0.24, squash: 0.96 },
    from(PROUD, { hip: [0, 0.74, 0.75], bend: 0.5, twist: 0.7, grip: [-0.08, 1.24, 2.0], dir: [0, -0.03, 1], u: [-0.6, -0.12], free: [1, 0], handL: [0.95, 1.5, -0.1], open: [1, 0], footL: [0.3, 0, 1.4], footR: [-0.34, 0, -0.45], toe: [0, 0.6], nod: 0.02, cock: 0, hatNod: -0.28, hatTip: 0, long: 1.12, lunge: 1 }),
    { hip: [0, 0.7, 0.95], bend: 0.62, grip: [-0.06, 1.12, 2.3], handL: [0.9, 1.7, 0.1], footR: [-0.42, 0.28, -0.35], toe: [0, 0.9], long: 1 }),
};
/** Hanging on the lance, whose point stands on the floor. */
const TIRED = from(PROUD, { hip: [0.14, 0.92, -0.12], bend: 0.28, twist: -0.12, tilt: 0.3, grip: [-1.04, 2.08, 0.26], dir: [-0.03, -1, 0.02], u: [0.2, 0.42], free: [1, 0], handL: [0.66, 0.5, 0.34], open: [0.85, 0], footL: [0.5, 0, 0], footR: [-0.34, 0, -0.06], nod: 0.13, look: -0.03, cock: 0.24, hatTip: 0.1, hatNod: 0.07 });
const DIZZY = from(PROUD, { hip: [0, 0.95, -0.05], bend: 0.05, twist: 0, tilt: 0, grip: [-0.86, 1.1, 0.35], dir: [-0.75, 0.6, 0.3], u: [-0.5, -0.1], handL: [0.8, 1.15, 0.25], open: [1, 0], footL: [0.36, 0, 0.2], footR: [-0.36, 0, -0.1], nod: 0.06, hatTip: -0.16 });
/** The first beat when something hits him. */
const STRUCK = {
  // folded like an accordion
  smash: from(PROUD, { hip: [0, 0.52, -0.1], bend: 0.22, twist: 0, squash: 0.62, nod: 0.1, grip: [-1.0, 0.72, 0.3], dir: [-1, 0.25, 0.4], handL: [1.05, 0.95, 0.3], open: [1, 0], footL: [0.85, 0, 0.1], footR: [-0.85, 0, 0.1] }),
  // his feet are gone from under him: he lies in the air
  legs: from(PROUD, { hip: [0, 0.95, -0.1], bend: 0.15, twist: 0, nod: -0.05, grip: [-0.95, 1.95, 0.3], dir: [-0.7, 1, 0.1], handL: [0.95, 1.95, 0.3], open: [1, 0], footL: [0.75, 0.3, 0.2], footR: [-0.4, -0.05, -0.2], toe: [0.7, 0.7] }),
  // spun like a top
  flank: from(PROUD, { hip: [0.2, 0.9, -0.2], bend: 0, twist: 0.5, tilt: 0.34, cock: 0.3, grip: [-1.0, 1.55, 0.2], dir: [-1, 0.5, 0.1], handL: [1.05, 1.6, 0.1], open: [1, 0], footL: [0.3, 0, 0], footR: [-0.75, 0.45, 0], toe: [0, 0.6] }),
  // his own blow comes back: bent over backwards on his heels
  return: from(PROUD, { hip: [0, 0.88, -0.3], bend: -0.6, twist: 0, nod: -0.16, grip: [-1.0, 2.0, -0.1], dir: [-0.7, 0.9, -0.4], handL: [1.1, 1.9, -0.05], open: [1, 0], footL: [0.36, 0.36, 0.6], footR: [-0.34, 0, 0.1], toe: [-0.7, -0.4] }),
  // knocked off his feet, sitting in the air
  burst: from(PROUD, { hip: [0, 0.98, -0.4], bend: -0.15, twist: -0.25, roll: -0.32, nod: 0.12, grip: [-1.0, 1.45, 0.2], dir: [-0.9, 0.7, 0.2], handL: [1.0, 1.45, 0.5], open: [1, 0], footL: [0.44, 0.6, 0.7], footR: [-0.44, 0.45, 0.78], toe: [-0.6, -0.6] }),
};
/** Struck stiff, arms along the body: a lamp post. */
const POST = from(PROUD, { hip: [0, 1.08, 0], bend: -0.04, twist: 0, tilt: 0, free: [1, 1], handL: [0.62, 0.92, 0.05], handR: [-0.62, 0.92, 0.05], open: [1, 1], footL: [0.14, 0, 0.04], footR: [-0.14, 0, 0.04], nod: 0, cock: 0, hatTip: 0 });
/** On the seat of his trousers, legs out, hands beside him. */
const SAT = from(POST, { hip: [0, 0.22, -0.2], bend: 0.24, handL: [0.66, 0.17, 0.12], handR: [-0.66, 0.17, 0.12], open: [1, 1], footL: [0.42, 0.02, 0.66], footR: [-0.42, 0.02, 0.66], toe: [-1.05, -1.05], nod: 0.12, cock: -0.12 });

/** Starts gently, arrives as before. */
const soft = (x: number) => lerp(clamp01(x), ease(x), 0.7);
const out3 = (x: number) => 1 - (1 - clamp01(x)) ** 3;
/** Goes past the goal and comes back. */
const over = (x: number, s = 1.6) => { x = clamp01(x) - 1; return 1 + (s + 1) * x * x * x + s * x * x; };
const A = blank(), B = blank(), C = blank(), D = blank(), E = blank(), F = blank();
/** Seen from his right side (two guards) the lance would stand before his face: then he takes it into the other hand. side 0..1. */
function handed(o: Pose, side: number): Pose { if (side < 0.002) return o; mirror(o, D); if (side > 0.998) { o.set(D); return o; } E.set(o); blend(o, E, D, side); o[I.grip + 2] += 0.5 * Math.sin(Math.PI * side); return o; }
/** Seconds of one round of what he does while he waits: rocks on his heels, swings his keys, straightens his hat. */
const ROUND = 6.4;

/** Pompous and never still. */
function idle(o: Pose, g: GuardView, v: GuardsView, t: number, side: number, joy: number): Pose {
  o.set(PROUD); const s = Math.sin(t * 1.9 + g.id), n = Math.sin(t * 3.8 + g.id * 2), q = (g.since + (g.id !== v.focus ? 1.2 : 0)) % ROUND;
  o[I.hip] += s * 0.05; o[I.hip + 1] += n * 0.014; o[I.tilt] += s * 0.05; o[I.bend] += n * 0.02; o[I.cock] += s * 0.05; o[I.handL + 1] += n * 0.014; o[I.grip + 1] += Math.max(0, n) * 0.01;
  // the keys round the finger, once every round
  const play = ease((q - 0.45) / 0.3) * (1 - ease((q - 2.7) / 0.35));
  if (play > 0) { o[I.keys] = play; o[I.spin] = Math.max(0, q - 0.55) * 11.5; o[I.handL] = lerp(o[I.handL], 0.74, play); o[I.handL + 1] = lerp(o[I.handL + 1], 1.42 + Math.sin(o[I.spin]) * 0.03, play); o[I.handL + 2] = lerp(o[I.handL + 2], 0.42, play); o[I.look] += 0.08 * play; o[I.cock] -= 0.1 * play; }
  // up on his toes, down on his heels, chin up
  const rock = ease((q - 3.3) / 0.25) * (1 - ease((q - 4.9) / 0.3)); if (rock > 0) { const w = Math.sin((q - 3.3) * 7.8); o[I.hip + 1] += rock * (0.05 + 0.05 * w); o[I.hip + 2] += rock * w * 0.05; o[I.toe] = o[I.toe + 1] = rock * w * 0.3; for (const f of [I.footL, I.footR]) o[f + 1] += rock * Math.max(0, w) * 0.07; o[I.bend] -= 0.09 * rock; o[I.nod] -= 0.05 * rock; }
  // a pull at the brim
  const hat = ease((q - 5.2) / 0.22) * (1 - ease((q - 5.95) / 0.25)); if (hat > 0) { o[I.handL] = lerp(o[I.handL], 0.8, hat); o[I.handL + 1] = lerp(o[I.handL + 1], 2.74, hat); o[I.handL + 2] = lerp(o[I.handL + 2], 0.2, hat); o[I.open] = 0.5 * hat; o[I.hatTip] = lerp(o[I.hatTip], 0.08, hat); o[I.cock] -= 0.05 * hat; }
  if (joy > 0.002) { F.set(o); laugh(F, t); E.set(o); blend(o, E, F, joy); }
  return handed(o, side);
}

/** His pose now. base: the pose at the moment this act began (never changed here). d: metres to the hero; side: which hand has the lance; joy 0..1: laughing. The result is `o`. */
export function act(o: Pose, base: Pose, g: GuardView, v: GuardsView, t: number, d: number, side: number, joy: number): Pose {
  const S = g.blow ? BLOWS[g.blow] : undefined, s = g.since;
  switch (g.act) {
    case 'warn': case 'strike': if (S) {
      const hit = of(S.hit, g), end = of(S.end, g), quick = S.quick, left = g.left;
      if (g.act === 'strike' && left <= 0) { const x = Math.max(0, s - 0.05); blend(o, hit, end, over(x / 0.12, 2.4)); return step(o, hit, d); }
      // quickly into the picture, a little too far; then held, drawn tighter and tighter, shaking
      const go = g.act === 'warn' ? g.k : 1, pull = ease((go - 0.34) / 0.6), W = blend(A, of(S.wind, g), of(S.pull, g), pull); if (go < 0.34) blend(o, base, W, over(soft(go / 0.34))); else o.set(W);
      const shake = Math.sin(t * 61) * 0.018 * pull; o[I.grip + 1] += shake; o[I.hip] += shake * 0.6; o[I.bend] += shake * 0.5; o[I.grip] += Math.cos(t * 47) * 0.012 * pull; o[I.hat] += Math.abs(shake) * 0.9;
      if (left < quick) { const k = 1 - Math.max(0, left) / quick; C.set(hit); step(C, hit, d); B.set(o); blend(o, B, C, k * k * (1.6 - 0.6 * k)); }
      return o;
    } break;
    case 'after': if (S) {
      // too far, on one leg: a moment to strike back
      const w = Math.exp(-s * 1.1), n = Math.sin(s * 11), m = Math.sin(s * 7.3 + 1); o.set(base); o[I.tilt] += n * 0.12 * w; o[I.hip] += n * 0.06 * w; o[I.hip + 1] += Math.abs(m) * 0.05 * w; o[I.twist] += m * 0.1 * w; o[I.dir + 1] += n * 0.09 * w; o[I.grip + 1] += m * 0.05 * w; o[I.cock] += n * 0.13 * w; o[I.hatTip] -= n * 0.12 * w; o[I.lift] = 0;
      const long = s / Math.max(0.02, g.k), from_ = Math.min(long * 0.6, 0.72), up = ease((s - from_) / Math.min(0.42, long * 0.4));
      if (up > 0) { idle(B, g, v, t, side, joy); A.set(o); blend(o, A, B, up); } return o;
    } break;
    case 'enter': {
      // three big steps, the lance is planted with a bang, the hat is lifted: good evening
      const k = g.k, WALK = 0.44; idle(B, g, v, t, side, joy); o.set(PROUD); const go = clamp01(k / WALK), land = clamp01((k - WALK) / 0.2), greet = ease((k - 0.5) / 0.17) * (1 - ease((k - 0.8) / 0.18));
      if (go < 1) {
        const w = go * Math.PI * 3, stand = ease((go - 0.72) / 0.28), c = Math.cos(w) * (1 - stand), q = Math.sin(w) * (1 - stand * 0.5); o[I.ahead] = -3.4 * (1 - go); o[I.hip + 1] = 1.02 + Math.abs(q) * 0.07; o[I.bend] = -0.16; o[I.tilt] = c * 0.1; o[I.twist] = c * 0.25; o[I.cock] = -c * 0.08; o[I.hat] = Math.abs(q) * 0.05;
        o[I.footL] = lerp(0.24, o[I.footL], stand); o[I.footR] = lerp(-0.24, o[I.footR], stand); o[I.footL + 2] = lerp(c * 0.5, o[I.footL + 2], stand); o[I.footR + 2] = lerp(-c * 0.5, o[I.footR + 2], stand); o[I.footL + 1] = Math.max(0, -q) * 0.42; o[I.footR + 1] = Math.max(0, q) * 0.42; o[I.toe] = -Math.max(0, -q) * 0.5; o[I.toe + 1] = -Math.max(0, q) * 0.5;
        o[I.handL] = lerp(0.62, o[I.handL], stand); o[I.handL + 1] = lerp(1.2 + Math.abs(c) * 0.12, o[I.handL + 1], stand); o[I.handL + 2] = lerp(-c * 0.55, o[I.handL + 2], stand); o[I.grip + 1] = 1.95 + Math.abs(q) * 0.1; o[I.grip + 2] = 0.32; o[I.dir] = -0.16; return o;
      }
      const q = Math.sin(land * Math.PI) * (1 - land * 0.4); A.set(o); A[I.grip + 1] = lerp(1.95, 1.7, out3(land * 3)); A[I.squash] = 1 - 0.16 * q; A[I.hip + 1] -= 0.14 * q;
      if (greet > 0) { A[I.hat] = 0.26 * greet; A[I.hatTip] = -0.42 * greet; A[I.free] = 1; A[I.handL] = lerp(A[I.handL], 0.8, greet); A[I.handL + 1] = lerp(A[I.handL + 1], 2.92, greet); A[I.handL + 2] = lerp(A[I.handL + 2], 0.12, greet); A[I.open] = 0.5 * greet; A[I.nod] += 0.1 * greet; A[I.bend] = lerp(A[I.bend], 0.12, greet); A[I.cock] += 0.1 * greet; }
      return blend(o, A, B, ease((k - 0.8) / 0.2));
    }
    case 'open': {
      const p = Math.sin(t * 6.8); o.set(TIRED); o[I.hip + 1] += p * 0.035; o[I.bend] += p * 0.06; o[I.nod] += Math.sin(t * 6.8 - 1) * 0.05; o[I.tilt] += Math.sin(t * 2.6) * 0.05; o[I.dir] += Math.sin(t * 2.6) * 0.03; o[I.handL] += Math.sin(t * 2.6) * 0.05; o[I.hatNod] += p * 0.03; handed(o, side); A.set(o); return blend(o, base, A, over(s / 0.28, 1));
    }
    case 'hurt': {
      const by = g.hurt.by, P = STRUCK[by === 'special' || by === 'friend' ? 'burst' : by], k = out3(s / 0.07), way = Math.cos(v.hero.degrees * Math.PI / 180) < 0 ? 1 : -1; A.set(P); const long = Math.max(0.05, s / Math.max(0.05, g.k)), back = ease((s - long * 0.5) / (long * 0.5));
      if (by === 'flank') { A[I.turn] = way * Math.PI * 2 * ease(s / long); A[I.lift] = 0.22 * Math.sin(Math.PI * clamp01(s / long)); }
      if (by === 'smash') A[I.squash] = 0.62 + 0.16 * Math.sin(s * 26) * Math.exp(-s * 5) + 0.12 * clamp01(s / long);
      if (by === 'legs') A[I.wheel] = -way * 0.95 * out3(s / (long * 0.45));
      if (by === 'legs' || by === 'burst') A[I.lift] = (by === 'legs' ? 0.35 : 0.4) * Math.sin(Math.PI * clamp01(s / long));
      if (by === 'return') { A[I.ahead] = -0.35 * out3(s / long); A[I.footL + 1] *= 0.6 + 0.4 * Math.cos(s * 22); }
      if (k < 1) { B.set(A); blend(A, base, B, k); } idle(B, g, v, t, side, joy); B[I.turn] = A[I.turn]; return blend(o, A, B, back);
    }
    case 'stunned': {
      const f = g.hurt.by === 'friend', w = Math.sin(s * 4.6), c = Math.cos(s * 4.6), wake = ease((g.k - 0.8) / 0.2); o.set(DIZZY);
      o[I.tilt] = w * 0.28; o[I.bend] = 0.06 + c * 0.14; o[I.hip] = -w * 0.15; o[I.hip + 2] += c * 0.08; o[I.cock] = w * 0.26; o[I.nod] = 0.05 + c * 0.1; o[I.twist] = Math.sin(s * 2.3) * 0.3; o[I.dir] += c * 0.25; o[I.handL + 1] += w * 0.3; o[I.footL + 1] = Math.max(0, w) * 0.18; o[I.footR + 1] = Math.max(0, -w) * 0.18; o[I.squash] = 1 + c * 0.03; o[I.hatTip] = -w * 0.3; o[I.hatNod] = -c * 0.14; o[I.hat] = 0.04;
      // his friend did that: he turns and wags a finger at him
      if (f) { const scold = ease((g.k - 0.5) / 0.12) * (1 - wake), to = other(g, v); B.set(PROUD); B[I.twist] = to * 0.6; B[I.look] = to * 0.45; B[I.bend] = 0.2; B[I.handL] = 0.62 + to * 0.24; B[I.handL + 1] = 1.95 + Math.sin(s * 24) * 0.16; B[I.handL + 2] = 0.5; B[I.hatTip] = to * -0.12; A.set(o); blend(o, A, B, scold); }
      if (s < 0.4) { const p = f ? STRUCK.flank : STRUCK.return; blend(A, base, p, out3(s / 0.07)); A[I.lift] = 0.3 * Math.sin(Math.PI * clamp01(s / 0.4)); B.set(o); blend(o, A, B, ease((s - 0.16) / 0.24)); }
      if (wake > 0) { idle(B, g, v, t, side, joy); A.set(o); blend(o, A, B, wake); } return o;
    }
    case 'beaten': {
      // a jolt, a puff: the light is out. He stands like a lamp post, sways, and sits down with a bump
      const way = -1, out = clamp01((s - 0.2) / 0.12), thrown = out3(s / 0.62); blend(o, STRUCK.burst, POST, ease(out)); o[I.roll] = 0; o[I.free] = o[I.free + 1] = 1; const sway = clamp01((s - 0.3) / 0.45); o[I.aside] = -1.75 * thrown; o[I.ahead] = -1.35 * thrown; o[I.wheel] = way * Math.sin(sway * Math.PI * 1.55) * 0.2 * sway; o[I.lift] = 0.42 * Math.sin(Math.PI * clamp01(s / 0.36)); o[I.squash] = 1 + 0.1 * Math.sin(Math.PI * clamp01((s - 0.16) / 0.2));
      const drop = clamp01((s - 0.7) / 0.17); if (drop > 0) { A.set(o); blend(o, A, SAT, drop * drop); o[I.aside] = A[I.aside]; o[I.ahead] = A[I.ahead]; o[I.wheel] *= 1 - drop; const b = Math.max(0, s - 0.87); if (b > 0) { o[I.squash] = 1 - 0.24 * Math.exp(-b * 9) * Math.cos(b * 26); o[I.lift] = 0.1 * Math.max(0, Math.sin(Math.min(1, b / 0.16) * Math.PI)); o[I.tilt] = -way * 0.07 * ease(b * 2); o[I.nod] += 0.05 * ease(b * 2.4); o[I.cock] = -way * 0.14 * ease(b * 3); } }
      if (s < 0.08) { A.set(o); blend(o, base, A, out3(s / 0.08)); } return o;
    }
  }
  idle(A, g, v, t, side, joy); return blend(o, base, A, ease(s / 0.24));
}
/** The hero has just been hurt, or lies there. */
export const glad = (v: GuardsView) => v.hero.act === 'hurt' || v.hero.act === 'down' || v.state === 'lost';
/** A friend has just been hit by a friend: that is always funny, as long as he is dizzy. */
export function mocks(v: GuardsView, g: GuardView, already: boolean): boolean { for (const q of v.guards) if (q.id !== g.id && q.act === 'stunned' && (already || q.hurt.by === 'friend')) return true; return false; }
/** Holds his belly, thrown back, everything about him hops. */
function laugh(o: Pose, s: number) { const j = Math.abs(Math.sin(s * 12)); o[I.free] = 1; o[I.handL] = 0.2; o[I.handL + 1] = 1.34 + j * 0.03; o[I.handL + 2] = 0.42; o[I.open] = 0.5; o[I.keys] = 0; o[I.bend] = -0.2 + j * 0.09; o[I.nod] = -0.08 + j * 0.05; o[I.cock] = 0.1 + Math.sin(s * 6.5) * 0.06; o[I.hip + 1] += j * 0.05 - 0.04; o[I.hat] = j * 0.09; o[I.hatNod] = -0.1 * j; o[I.toe] = o[I.toe + 1] = 0; }
/** Which side his friend is on, as he sees it: -1 | 1 in his own +x. */
export function other(g: GuardView, v: GuardsView): number { for (const q of v.guards) if (q.id !== g.id) return (q.x - g.x) * Math.cos(g.yaw) - (q.z - g.z) * Math.sin(g.yaw) > 0 ? 1 : -1; return 1; }
/** The step forward that takes the point just through the hero, wherever he stands. */
function step(o: Pose, hit: Pose, d: number): Pose { const q = I.dir, l = Math.hypot(hit[q], hit[q + 1], hit[q + 2]), reach = hit[I.grip + 2] + hit[q + 2] / l * TIP * hit[I.long]; o[I.ahead] += Math.min(2.6, Math.max(-1.1, d + 0.25 - reach)) * o[I.lunge]; return o; }
/** 0..1: how much this is a blow that is coming (point and flame turn gold). */
export function danger(g: GuardView): number { return g.act === 'warn' ? ease(g.k / 0.25) : g.act === 'strike' ? (g.left > 0 ? 1 : clamp01(1 - (g.since - 0.06) / 0.08)) : 0; }
