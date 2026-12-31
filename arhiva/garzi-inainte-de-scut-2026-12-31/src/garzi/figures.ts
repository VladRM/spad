/**
 * Hero and guards out of capsules and boxes. A pose is a plain list of numbers in the figure's own space: +z ahead, +x its LEFT hand (for a guard who faces
 * the camera +x is the RIGHT of the screen, for the hero seen from behind it is the left). Weapon first, arms and legs follow it by themselves (two bones each),
 * so a silhouette is written directly: where the hips are, where the weapon is and where it points.
 */
import * as THREE from 'three';
import { BLOW, BURST, RIPOSTES } from './tuning.ts';
import type { Blow, GuardView, HeroView, Kind, Riposte, SwordSample } from './types.ts';

export const LIGHT = '#8FF4FF', GOLD = '#FFC02C';
type V = [number, number, number];
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, out3 = (x: number) => 1 - (1 - clamp(x)) ** 3, in3 = (x: number) => clamp(x) ** 3;

// ───────────────────────── poses
export interface Pose {
  hip: V; /** forward, to its left, sideways towards +x */ bend: number; twist: number; tilt: number;
  /** Weapon: the point held, where it points (tip), turn about itself; where on it each hand is (m from the point held). */
  grip: V; dir: V; roll: number; u: [number, number];
  /** A hand that is not on the weapon: weight, place (left, right). */
  free: [number, number]; handL: V; handR: V;
  footL: V; footR: V; /** head: down, to its left (over what follows the chest) */ nod: number; look: number;
  /** The whole figure: turn, metres ahead, metres up, squash (1 = none). */ turn: number; ahead: number; lift: number; squash: number;
  /** Share of the way to the hero that a longer distance adds. */ lunge: number;
}
const KEYS = ['hip', 'bend', 'twist', 'tilt', 'grip', 'dir', 'roll', 'u', 'free', 'handL', 'handR', 'footL', 'footR', 'nod', 'look', 'turn', 'ahead', 'lift', 'squash', 'lunge'] as const;
const copy = (p: Pose): Pose => { const o: any = {}; for (const k of KEYS) { const v = p[k]; o[k] = Array.isArray(v) ? [...v] : v; } return o; };
const from = (base: Pose, p: Partial<Pose>): Pose => copy({ ...base, ...p });
export function blend(a: Pose, b: Pose, k: number): Pose {
  const o: any = {};
  for (const n of KEYS) { const x = a[n] as any, y = b[n] as any; o[n] = Array.isArray(x) ? x.map((q: number, i: number) => mix(q, y[i], k)) : mix(x, y, k); }
  return o;
}
/** Left and right changed over: the same blow from the other side. */
function mirror(p: Pose): Pose {
  const m = (v: V): V => [-v[0], v[1], v[2]];
  return { ...p, hip: m(p.hip), twist: -p.twist, tilt: -p.tilt, grip: m(p.grip), dir: m(p.dir), roll: -p.roll, u: [p.u[1], p.u[0]], free: [p.free[1], p.free[0]], handL: m(p.handR), handR: m(p.handL), footL: m(p.footR), footR: m(p.footL), look: -p.look, turn: -p.turn };
}

const ZERO: Pose = { hip: [0, 0.95, 0], bend: 0.05, twist: 0, tilt: 0, grip: [0, 1.1, 0.4], dir: [0, 1, 0], roll: 0, u: [0.2, -0.2], free: [0, 0], handL: [0.5, 1, 0.2], handR: [-0.5, 1, 0.2], footL: [0.22, 0, 0.1], footR: [-0.22, 0, -0.1], nod: 0, look: 0, turn: 0, ahead: 0, lift: 0, squash: 1, lunge: 0 };
interface Set3 { /** halfway into the winding up, when it is not a straight way */ pre?: Pose; wind: Pose; hit: Pose; end: Pose; /** seconds before landing at which the blow starts */ quick: number }

const L0 = from(ZERO, { hip: [0, 0.97, 0], twist: 0.35, grip: [-0.18, 1.15, 0.36], dir: [0.42, 0.75, 0.5], u: [0.38, -0.3], footL: [0.26, 0, 0.24], footR: [-0.24, 0, -0.26] });
const H0 = from(ZERO, { hip: [0, 0.92, 0], bend: 0.12, twist: 0.25, grip: [-0.45, 1.25, 0.6], dir: [0.75, 0.62, 0.2], u: [0.45, -0.15], footL: [0.5, 0, 0.15], footR: [-0.5, 0, -0.15] });
const B0 = from(ZERO, { hip: [0, 0.93, 0], twist: -0.5, grip: [0.35, 1.15, 0.5], dir: [0.35, 1, 0], roll: 0.5, u: [0, 0], free: [0, 1], handR: [-0.3, 0.95, 0.25], footL: [0.18, 0, 0.25], footR: [-0.2, 0, -0.25] });
const IDLE: Record<Kind, Pose> = { lance: L0, hammer: H0, bow: B0 };

/** Written for a blow that comes from the right of the screen (+x). */
const BLOWS: Record<Blow, Set3> = {
  // flat on the floor like a spider, the lance a long bar along the ground
  low: {
    quick: 0.12, wind: from(L0, { hip: [0, 0.42, -0.1], bend: 0.85, twist: 0.5, tilt: -0.1, grip: [0.8, 0.26, 0.25], dir: [1, -0.03, 0.05], u: [0.25, -0.5], footL: [0.9, 0, 0.1], footR: [-0.9, 0, -0.1], nod: -0.5 }),
    hit: from(L0, { hip: [-0.1, 0.45, 0.35], bend: 0.95, twist: -0.2, grip: [0.15, 0.24, 1.0], dir: [0, -0.04, 1], u: [0.2, -0.5], footL: [0.7, 0, 0.3], footR: [-0.8, 0, -0.2], nod: -0.6, lunge: 1 }),
    end: from(L0, { hip: [0.15, 0.45, 0.3], bend: 0.9, twist: -0.9, grip: [-0.6, 0.28, 0.45], dir: [-1, 0, 0], u: [0.3, -0.4], footL: [0.8, 0, 0.3], footR: [-0.7, 0, -0.2], nod: -0.5, lunge: 1 }),
  },
  // on the toes, arms straight up, the lance a long bar over the head
  high: {
    quick: 0.12, wind: from(L0, { hip: [0, 1.12, -0.1], bend: -0.12, twist: 0.25, tilt: 0.06, grip: [0.3, 2.42, 0.05], dir: [1, 0.02, 0.05], u: [0.22, -0.62], footL: [0.16, 0.1, 0.05], footR: [-0.16, 0.1, -0.05], nod: 0.25 }),
    hit: from(L0, { hip: [0, 1.0, 0.35], bend: 0.3, twist: -0.2, grip: [0.1, 1.55, 1.0], dir: [0, 0, 1], u: [0.2, -0.45], footL: [0.3, 0, 0.6], footR: [-0.3, 0, -0.3], lunge: 1 }),
    end: from(L0, { hip: [0, 0.98, 0.35], bend: 0.3, twist: -1.0, grip: [-0.65, 1.5, 0.4], dir: [-1, 0.05, -0.1], u: [0.35, -0.3], footL: [0.3, 0, 0.6], footR: [-0.3, 0, -0.3], lunge: 1 }),
  },
  // thrown far back on one leg like a javelin, elbow high, the tip looks at you, the free hand points at you
  thrust: {
    quick: 0.1, wind: from(L0, { hip: [-0.15, 0.78, -0.75], bend: -0.38, twist: -1.05, tilt: 0.28, grip: [-0.62, 1.95, -0.45], dir: [0.36, -0.36, 1], u: [0, 0], free: [1, 0], handL: [0.62, 1.55, 0.35], footL: [0.35, 0.02, 0.75], footR: [-0.4, 0, -1.1], look: 0.5 }),
    hit: from(L0, { hip: [0, 0.78, 0.65], bend: 0.5, twist: 0.75, grip: [-0.1, 1.2, 1.35], dir: [0, -0.02, 1], u: [0, -0.35], free: [1, 0], handL: [0.8, 1.3, -0.2], footL: [0.2, 0, 1.15], footR: [-0.25, 0, -0.55], lunge: 1 }),
    end: from(L0, { hip: [0, 0.76, 0.8], bend: 0.55, twist: 0.8, grip: [-0.1, 1.2, 1.6], dir: [0, -0.02, 1], u: [0, -0.35], free: [1, 0], handL: [0.8, 1.3, -0.3], footL: [0.2, 0, 1.2], footR: [-0.25, 0, -0.55], lunge: 1 }),
  },
  // a tower: the hammer straight up
  slam: {
    quick: 0.13, wind: from(H0, { hip: [0, 1.02, -0.25], bend: -0.32, twist: 0, grip: [0.1, 2.42, -0.1], dir: [0.12, 1, -0.12], u: [0.0, -0.32], footL: [0.42, 0, 0.35], footR: [-0.42, 0, -0.35], nod: 0.35 }),
    hit: from(H0, { hip: [0, 0.72, 0.5], bend: 1.0, twist: 0, grip: [0, 0.72, 1.55], dir: [0, -0.32, 1], u: [0.0, -0.32], footL: [0.55, 0, 0.75], footR: [-0.55, 0, 0], nod: -0.5, lunge: 1 }),
    end: from(H0, { hip: [0, 0.74, 0.45], bend: 0.95, twist: 0, grip: [0, 0.74, 1.55], dir: [0, -0.32, 1], u: [0.0, -0.32], footL: [0.55, 0, 0.75], footR: [-0.55, 0, 0], nod: -0.5, lunge: 1 }),
  },
  // he jumps himself: up in the air with his knees at his ears, the hammer under him
  quake: {
    quick: 0.13, pre: from(H0, { hip: [0, 0.5, 0], bend: 0.5, twist: 0, grip: [0, 1.15, 0.8], dir: [0, -1, 0.05], u: [-0.1, -0.35], footL: [0.65, 0, 0.1], footR: [-0.65, 0, 0.1], nod: -0.2 }),
    wind: from(H0, { hip: [0, 2.05, 0], bend: 0.15, twist: 0, grip: [0, 2.05, 0.72], dir: [0, -1, 0.02], u: [-0.12, -0.4], footL: [0.85, 1.55, 0.15], footR: [-0.85, 1.55, 0.15], nod: 0.3 }),
    hit: from(H0, { hip: [0, 0.55, 0], bend: 0.6, twist: 0, grip: [0, 1.0, 0.8], dir: [0, -1, 0.05], u: [-0.1, -0.35], footL: [0.75, 0, 0], footR: [-0.75, 0, 0], nod: -0.3, squash: 0.86 }),
    end: from(H0, { hip: [0, 0.62, 0], bend: 0.5, twist: 0, grip: [0, 1.0, 0.8], dir: [0, -1, 0.05], u: [-0.1, -0.35], footL: [0.75, 0, 0], footR: [-0.75, 0, 0], nod: -0.3 }),
  },
  // leaning away, both arms and the hammer straight out to the side
  spin: {
    quick: 0.2, wind: from(H0, { hip: [-0.45, 0.78, 0], bend: 0.1, twist: 0.5, tilt: -0.42, grip: [0.95, 1.42, 0.1], dir: [1, 0.06, 0], u: [0, -0.3], footL: [0.75, 0, 0], footR: [-0.75, 0, 0], look: -0.6 }),
    hit: from(H0, { hip: [-0.2, 0.85, 0], bend: 0.05, twist: 0.4, tilt: -0.25, grip: [1.15, 1.3, 0], dir: [1, 0, 0], u: [0, -0.3], footL: [0.5, 0, 0], footR: [-0.5, 0, 0], turn: -Math.PI / 2, lunge: 1 }),
    end: from(H0, { hip: [-0.2, 0.85, 0], bend: 0.05, twist: 0.4, tilt: -0.25, grip: [1.15, 1.3, 0], dir: [1, 0, 0], u: [0, -0.3], footL: [0.5, 0, 0], footR: [-0.5, 0, 0], turn: -Math.PI * 2, lunge: 0.4 }),
  },
  // narrow and tall, the bow upright
  arrow: {
    quick: 0.02, wind: from(B0, { hip: [0, 1.0, -0.05], bend: -0.05, twist: -1.1, grip: [0.22, 1.5, 0.7], dir: [0.04, 1, 0], roll: 0.75, free: [0, 1], handR: [-0.3, 1.5, -0.25], footL: [0.12, 0, 0.35], footR: [-0.14, 0, -0.35], look: 0.7 }),
    hit: from(B0, { hip: [0, 1.0, 0], twist: -1.1, grip: [0.22, 1.5, 0.75], dir: [0.04, 1, 0], roll: 0.75, free: [0, 1], handR: [-0.75, 1.65, -0.3], footL: [0.12, 0, 0.35], footR: [-0.14, 0, -0.35], look: 0.7 }),
    end: from(B0, { hip: [0, 0.98, 0], twist: -0.9, grip: [0.3, 1.4, 0.7], dir: [0.15, 1, 0], roll: 0.7, free: [0, 1], handR: [-0.7, 1.4, -0.2], footL: [0.12, 0, 0.35], footR: [-0.14, 0, -0.35], look: 0.6 }),
  },
  // down on wide knees, the bow lying across like a crossbow
  heavy: {
    quick: 0.02, wind: from(B0, { hip: [0, 0.42, -0.2], bend: -0.12, twist: 0, grip: [0, 1.12, 0.62], dir: [1, 0.0, 0], roll: 0, u: [0.16, 0], free: [0, 1], handR: [-0.05, 1.12, -0.32], footL: [0.8, 0, 0.1], footR: [-0.8, 0, 0.1], nod: 0.1 }),
    hit: from(B0, { hip: [0, 0.5, -0.5], bend: -0.5, twist: 0, grip: [0, 1.4, 0.45], dir: [1, 0.05, 0], u: [0.16, 0], free: [0, 1], handR: [-0.7, 1.5, -0.7], footL: [0.8, 0, 0.1], footR: [-0.8, 0, 0.1] }),
    end: from(B0, { hip: [0, 0.6, -0.4], bend: -0.2, twist: 0, grip: [0, 1.3, 0.5], dir: [1, 0.05, 0], u: [0.16, 0], free: [0, 1], handR: [-0.6, 1.3, -0.5], footL: [0.6, 0, 0.1], footR: [-0.6, 0, 0.1] }),
  },
};
/** The hammer on the floor and the arrows leave him before they touch; every other blow is where it hurts exactly when `left` is 0. */
const SENT: Partial<Record<Blow, true>> = { quake: true, arrow: true, heavy: true };
/** Seconds until his weapon is where the blow happens (the ring and the arrow travel on from there), and since then. */
export const untilBlow = (g: GuardView) => (!g.blow ? 9 : g.act === 'warn' ? g.left - (SENT[g.blow] ? BLOW[g.blow].fly : 0) : g.act === 'strike' && !SENT[g.blow] ? g.left : 0);
export const sinceBlow = (g: GuardView) => (!g.blow || g.act === 'warn' ? -1 : g.act === 'strike' ? (SENT[g.blow] ? g.since : g.left > 0 ? 0 : Math.max(0, g.since - BLOW[g.blow].fly)) : g.since + 0.08);
export const swinging = (g: GuardView) => (g.act === 'warn' || g.act === 'strike') && !!g.blow && untilBlow(g) > 0 && untilBlow(g) < BLOWS[g.blow].quick;

const TIRED: Record<Kind, Pose> = {
  lance: from(L0, { hip: [0, 0.7, -0.1], bend: 0.85, twist: 0, grip: [-0.55, 0.9, 0.35], dir: [0.1, 1, 0], u: [0, 0.15], free: [1, 0], handL: [0.35, 0.55, 0.4], footL: [0.4, 0, 0.1], footR: [-0.35, 0, -0.1], nod: 0.5 }),
  hammer: from(H0, { hip: [0, 0.65, -0.1], bend: 0.85, twist: 0, grip: [0, 0.95, 0.75], dir: [0.05, -1, 0.05], u: [-0.3, -0.4], footL: [0.6, 0, 0], footR: [-0.6, 0, 0], nod: 0.5 }),
  bow: from(B0, { hip: [0, 0.7, -0.1], bend: 0.9, twist: 0, grip: [0.55, 0.75, 0.3], dir: [0.5, 1, 0], u: [0, 0], free: [0, 1], handR: [-0.35, 0.5, 0.4], footL: [0.4, 0, 0.1], footR: [-0.35, 0, -0.1], nod: 0.5 }),
};
/** Thrown back, by each of the ripostes. */
function struck(idle: Pose, by: GuardView['hurt']['by'], big: boolean): Pose {
  const w = big ? 1.5 : 1;
  switch (by) {
    case 'smash': return from(idle, { hip: [0, 0.35, -0.1], bend: 0.9, twist: 0, nod: 0.6, squash: big ? 0.72 : 0.6, grip: [-0.7 * w, 0.35, 0.3], dir: [-1, 0.1, 0.4], footL: [0.75 * w, 0, 0.1], footR: [-0.75 * w, 0, 0.1], free: [1, 0], handL: [0.8 * w, 0.25, 0.3] });
    case 'legs': return from(idle, { hip: [0, 0.75, -0.2], bend: 1.5, twist: 0.3, nod: -0.8, grip: [-0.8 * w, 1.1, 0.8], dir: [-0.8, 0.8, 0.4], footL: [0.35, 1.15, -1.0], footR: [-0.3, 0.9, -1.15], free: [1, 0], handL: [0.6 * w, 0.4, 1.0] });
    case 'flank': return from(idle, { hip: [0.25, 0.75, -0.25], bend: 0.1, twist: 1.0, tilt: 0.75, nod: 0.2, grip: [0.7 * w, 1.75, 0.2], dir: [0.6, 0.8, -0.3], footL: [0.35, 0, 0], footR: [-0.65, 0.45, 0.1], free: [0, 1], handR: [-0.3, 1.9, 0.2] });
    default: return from(idle, { hip: [0, 0.85, -0.4], bend: -0.8, twist: 0, nod: -0.4, grip: [-0.85 * w, 1.75, -0.1], dir: [-0.8, 0.7, -0.2], footL: [0.35, 0.5, 0.55], footR: [-0.35, 0, 0], free: [1, 0], handL: [0.95 * w, 1.75, -0.1] });
  }
}
const LYING = (idle: Pose): Pose => from(idle, { hip: [0, 0.2, -0.5], bend: -1.5, twist: 0.1, nod: 0.1, grip: [-0.95, 0.15, -0.6], dir: [-0.5, 0.05, 0.8], footL: [0.35, 0.05, 0.45], footR: [-0.3, 0.05, 0.4], free: [1, 0], handL: [0.95, 0.1, -0.9], ahead: -0.9 });

const thrown = (B: Set3, g: GuardView, left: number) => { const k = 1 - left / B.quick, side = (p: Pose) => (g.from < 0 && g.kind !== 'bow' ? mirror(p) : p); return blend(side(B.wind), side(B.hit), k * (0.6 + 0.4 * k)); };
/** Where the guard is at this moment. d: metres to the hero (blows reach him wherever he stands). */
export function guardPose(g: GuardView, t: number): Pose {
  const idle = IDLE[g.kind], breath = Math.sin(t * 3 + g.id), big = g.kind === 'hammer', B = g.blow && BLOWS[g.blow], side = (p: Pose) => g.from < 0 && g.kind !== 'bow' ? mirror(p) : p;
  const bob = (p: Pose, a = 1) => { p.hip[1] += breath * 0.02 * a; p.grip[1] += breath * 0.03 * a; return p; };
  switch (g.act) {
    case 'warn': if (B) {
      const left = untilBlow(g), k = g.k, W = side(B.wind); if (left < B.quick) return thrown(B, g, left);
      // fast into the silhouette, then held, drawn a little farther with a tremble that grows
      const go = B.pre ? 0.55 : 0.36;
      if (k < go) { if (!B.pre) return blend(idle, W, out3(k / go)); return k < go * 0.35 ? blend(idle, side(B.pre), smooth(k / go / 0.35)) : blend(side(B.pre), W, out3((k / go - 0.35) / 0.65)); }
      const p = copy(W), pull = smooth((k - go) / (1 - go)), shake = Math.sin(t * 58) * 0.014 * pull, s = Math.sign(W.dir[0]) || 1;
      p.grip[0] += shake + (g.blow === 'low' || g.blow === 'high' || g.blow === 'spin' ? 0.14 * pull * s : 0); p.grip[1] += shake * 0.6 + (g.blow === 'slam' || g.blow === 'quake' ? 0.12 * pull : 0); p.hip[1] += g.blow === 'quake' ? 0.12 * pull : -0.05 * pull; if (g.blow === 'thrust' || g.kind === 'bow') p.handR[2] -= 0.08 * pull;
      return p;
    } break;
    case 'strike': if (B) { const left = untilBlow(g); return left > 0 ? thrown(B, g, left) : blend(side(B.hit), side(B.end), g.blow === 'spin' ? clamp(sinceBlow(g) / 0.3) : out3(sinceBlow(g) / 0.13)); } break;
    case 'after': if (B) {
      const p = side(B.end); if (g.blow === 'slam') { if (g.k > 0.85) return blend(p, idle, smooth((g.k - 0.85) / 0.15)); const tug = Math.max(0, Math.sin(g.since * 13)) * 0.09; const q = copy(p); q.hip[1] += tug; q.bend -= tug * 1.5; return q; }
      const e = copy(p); if (g.blow === 'spin') { e.turn = 0; } return blend(e, idle, smooth((g.k - 0.35) / 0.65));
    } break;
    case 'enter': { const p = copy(idle), f = clamp(g.k / 0.45), land = clamp((g.k - 0.45) / 0.2); p.lift = 6 * (1 - f * f); if (f < 1) { p.footL[1] += 0.2; p.footR[1] += 0.3; p.hip[1] += 0.12; } else { const q = Math.sin(land * Math.PI); p.squash = 1 - 0.3 * q; p.hip[1] -= 0.1 * q; } return bob(p); }
    case 'open': { const p = copy(TIRED[g.kind]), pant = Math.sin(t * 8); p.hip[1] += pant * 0.035; p.bend += pant * 0.07; p.tilt += Math.sin(t * 2.6) * 0.09; return p; }
    case 'stunned': { const p = copy(TIRED[g.kind]); p.bend = 0.05; p.nod = 0; p.hip[1] += 0.15; p.tilt = Math.sin(t * 5) * 0.32; p.twist = Math.sin(t * 2.5) * 0.4; p.nod = 0.3 + Math.sin(t * 5 + 1) * 0.2; p.look = Math.sin(t * 5) * 0.4; return p; }
    case 'hurt': return blend(struck(idle, g.hurt.by, big), idle, smooth((g.k - 0.55) / 0.45));
    case 'beaten': { const a = struck(idle, 'return', big); a.lift = Math.sin(clamp(g.since / 0.45) * Math.PI) * 0.7; const p = blend(a, LYING(idle), smooth(g.since / 0.45)); p.lift = a.lift; return p; }
  }
  return bob(copy(idle));
}

// ───────────────────────── the hero
const HERO: Pose = from(ZERO, { hip: [0, 0.76, 0], bend: 0.12, twist: -0.2, grip: [-0.46, 0.82, 0.22], dir: [-0.85, 0.12, 0.5], u: [0, 0], free: [1, 0], handL: [0.4, 0.82, 0.15], footL: [0.2, 0, 0.16], footR: [-0.2, 0, -0.16] });
const DUCK = from(HERO, { hip: [0, 0.27, 0], bend: 0.75, grip: [-0.6, 0.38, 0.1], dir: [-0.8, 0.05, 0.5], handL: [0.45, 0.1, 0.4], footL: [0.36, 0, 0.22], footR: [-0.34, 0, -0.2], nod: -0.5 });
const JUMP = from(HERO, { hip: [0, 0.9, 0], bend: 0.25, grip: [-0.3, 1.55, 0], dir: [-0.15, 1, -0.45], handL: [0.6, 1.35, 0.1], footL: [0.22, 0.45, 0.1], footR: [-0.2, 0.3, -0.3] });
const RAISE = from(HERO, { hip: [0, 0.78, 0], bend: -0.12, twist: 0, grip: [-0.05, 1.82, 0.02], dir: [0, 1, 0.02], u: [0, 0], free: [0, 0], footL: [0.28, 0, 0.12], footR: [-0.28, 0, -0.12] });
const CHOP = from(HERO, { hip: [0, 0.5, 0.35], bend: 0.8, twist: 0, grip: [0, 0.65, 0.85], dir: [0, -0.35, 1], free: [0, 0], footL: [0.2, 0, 0.75], footR: [-0.25, 0, -0.5], nod: -0.5 });
const HURT = from(HERO, { hip: [0, 0.66, -0.25], bend: -0.55, grip: [-0.75, 1.15, -0.1], dir: [-0.8, 0.5, -0.4], handL: [0.75, 1.2, -0.1], footL: [0.25, 0.25, 0.4], footR: [-0.25, 0, -0.25], nod: 0.3 });
const DOWN = from(HERO, { hip: [0, 0.38, 0], bend: 0.55, twist: 0, grip: [-0.3, 0.8, 0.45], dir: [0, -1, 0.05], handL: [0.3, 0.45, 0.35], footL: [0.22, 0, 0.35], footR: [-0.2, 0.02, -0.4], nod: 0.5 });

/** Seconds from the start of a blow to the middle of its cut, and to its end. */
export const cutTime = (h: HeroView) => { const mid = h.riposte ? RIPOSTES[h.riposte].land : BURST.land; return { mid, end: mid + 0.1 }; };
/** Plane of a blow: the direction in which the tip travels (figure space) and the middle of the circle. */
export function swing(r: Riposte | null, degrees: number): { way: V; mid: V; ahead: V } {
  const a = degrees * Math.PI / 180; let x = -Math.cos(a), y = Math.sin(a);
  const mid: V = r === 'legs' ? [0, 0.42, 0.2] : r === 'smash' ? [0, 1.0, 0.25] : [0, 1.05, 0.2];
  if (r === 'smash') { x *= 0.35; y = -1; } else if (r === 'legs' || r === 'flank') { x = Math.abs(x) < 0.4 ? (x < 0 ? -1 : 1) : x; y *= r === 'legs' ? 0.12 : 0.35; }
  const l = Math.hypot(x, y); return { way: [x / l, y / l, 0], mid, ahead: [0, r === 'smash' ? 0.1 : 0, 1] };
}
/** Angle of the blade in that plane, -2 .. 2 (0 = straight ahead), at `s` seconds. */
export const cutAngle = (s: number, mid: number) => s < mid ? mix(-2, 0, smooth((s / mid - 0.35) / 0.65) * 0.5 + 0.5 * clamp((s / mid - 0.35) / 0.65)) : mix(0, 1.9, out3((s - mid) / 0.1));

export function heroPose(h: HeroView, t: number, sword: SwordSample | null): Pose {
  const run = Math.sin(t * 5), base = copy(HERO); base.hip[1] += run * 0.015; base.grip[1] += run * 0.02;
  base.tilt -= h.lean * 0.12; base.hip[0] -= h.lean * 0.1;
  // the player's own sword, whenever the hero has nothing else to do
  if (sword?.ok && (h.act === 'move' || h.act === 'raise' || h.act === 'dash' || h.act === 'duck')) {
    const dx = -(sword.tip.x - sword.hilt.x), dy = sword.tip.y - sword.hilt.y, l = Math.hypot(dx, dy) || 1, flat = clamp(l / 1.6, 0.35, 1);
    base.dir = [dx / l * flat, dy / l * flat, 0.35 + (1 - flat)]; base.grip = [clamp(-sword.hilt.x * 0.4, -0.75, 0.6), clamp(1.28 + sword.hilt.y * 0.4, 0.7, 1.95), 0.3];
  }
  let p = base;
  switch (h.act) {
    case 'dash': { const k = Math.sin(clamp(h.k) * Math.PI), s = -h.dir; p = blend(base, from(HERO, { hip: [s * 0.12, 0.55, 0], tilt: s * 0.6, bend: 0.3, grip: [-0.55, 0.9, 0.1], dir: [-0.6 - s * 0.5, 0.35, -0.2], footL: s > 0 ? [0.55, 0, 0.1] : [0.75, 0.12, -0.1], footR: s < 0 ? [-0.55, 0, 0.1] : [-0.75, 0.12, -0.1], handL: [0.65, 1.0, -0.1] }), Math.min(1, k * 1.4)); break; }
    case 'jump': p = blend(HERO, JUMP, smooth(Math.max(h.y * 2.5, h.since < 0.2 ? h.since / 0.12 : 0))); break;
    case 'duck': p = blend(base, DUCK, Math.min(out3(h.since / 0.12), 1)); break;
    case 'raise': p = blend(base, RAISE, out3(h.since / 0.18)); p.grip[0] += Math.sin(t * 50) * 0.006; break;
    case 'special': { const s = h.since; p = s < 0.09 ? blend(RAISE, from(RAISE, { grip: [0, 1.75, -0.2], dir: [0, 0.8, -0.7], hip: [0, 0.95, 0.1], footL: [0.2, 0.25, 0.2], footR: [-0.2, 0.2, -0.3] }), smooth(s / 0.09)) : blend(RAISE, CHOP, out3((s - 0.09) / 0.1)); p.ahead = 0.7 * out3((s - 0.05) / 0.14); if (h.k > 0.7) p = blend(p, base, smooth((h.k - 0.7) / 0.3)); break; }
    case 'hurt': p = blend(HURT, base, smooth((h.k - 0.4) / 0.6)); p.ahead = -0.35 * Math.sin(clamp(h.k) * Math.PI); break;
    case 'down': p = blend(HURT, DOWN, smooth(h.since / 0.5)); break;
    case 'won': { p = blend(base, RAISE, smooth(h.since / 0.3)); const j = Math.abs(Math.sin(h.since * 6)) * 0.25 * clamp(1.6 - h.since * 0.5); p.lift = j; p.free = [1, 0]; p.handL = [0.45, 1.6 + j * 0.3, 0.1]; break; }
    case 'slash': {
      const s = h.since, land = cutTime(h).mid, { way, mid } = swing(h.riposte, h.degrees), a = cutAngle(s, land), c = Math.cos(a), n = Math.sin(a), dir: V = [way[0] * n, way[1] * n + 0.02, c];
      const go = out3(s / land), back = smooth((s - land - 0.12) / 0.12), on = smooth(s / 0.05);
      p = from(HERO, { dir, grip: [mid[0] + dir[0] * 0.42, mid[1] + dir[1] * 0.42, mid[2] + dir[2] * 0.42], twist: way[0] * n * 0.9, bend: 0.3, tilt: 0, footL: [0.22, 0, 0.45], footR: [-0.25, 0, -0.35] });
      if (h.riposte === 'smash') { const up = clamp(h.y * 1.2); p.bend = 0.75 + 0.3 * n; p.free = [0, 0]; p.footL = [0.25, 0.45 * up, -0.35]; p.footR = [-0.22, 0.55 * up, -0.5]; p.hip[1] = 0.85; p.nod = -0.4; }
      else if (h.riposte === 'legs') { p.hip = [0, 0.24, 0]; p.bend = -0.25; p.footL = [0.2, 0.05, 0.75]; p.footR = [-0.35, 0, -0.35]; p.handL = [0.55, 0.15, -0.5]; p.nod = 0.1; p.hip[0] = way[0] * 0.3 * go; }
      else if (h.riposte === 'flank') { p.turn = way[0] > 0 ? mix(-Math.PI * 2, 0, go) : mix(Math.PI * 2, 0, go); p.bend = 0.2; p.hip[1] = 0.62; p.hip[0] = 0; p.tilt = way[0] * 0.3; p.footL = [0.45, 0, 0.35]; p.footR = [-0.45, 0, -0.3]; }
      else if (h.riposte === 'return') { p.handL = [0.2, 1.2, 0.95]; p.free = [1, 0]; p.bend = 0.45; p.hip = [0, 0.66, 0.2]; p.footL = [0.25, 0, 0.8]; p.footR = [-0.25, 0, -0.55]; }
      if (on < 1) p = blend(base, { ...p, turn: 0 }, on); if (back > 0) p = blend(p, base, back);
      break;
    }
  }
  if (h.shield && h.act !== 'slash') { p.free = [1, p.free[1]]; p.handL = [0.3, 1.2, 0.5]; p.twist = -0.35; p.hip[1] = Math.min(p.hip[1], 0.68); }
  return p;
}

// ───────────────────────── bodies
const Y = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion();
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
interface Build { hipY: number; torso: number; shoulder: number; hips: number; arm: number; leg: number; thick: number; head: number }
const BUILD: Record<Kind | 'hero', Build> = {
  hero: { hipY: 0.78, torso: 0.44, shoulder: 0.25, hips: 0.12, arm: 0.3, leg: 0.4, thick: 0.075, head: 0.17 },
  lance: { hipY: 1.0, torso: 0.62, shoulder: 0.27, hips: 0.13, arm: 0.44, leg: 0.52, thick: 0.07, head: 0.17 },
  hammer: { hipY: 0.92, torso: 0.8, shoulder: 0.56, hips: 0.27, arm: 0.54, leg: 0.48, thick: 0.15, head: 0.22 },
  bow: { hipY: 0.95, torso: 0.56, shoulder: 0.21, hips: 0.1, arm: 0.42, leg: 0.5, thick: 0.05, head: 0.16 },
};
interface Look { body: string; armour: string; eye: string }
export const LOOK: Record<Kind, Look> = {
  lance: { body: '#0F3D3A', armour: '#2C8272', eye: '#B8FF5A' }, hammer: { body: '#451522', armour: '#9A3442', eye: '#FF6A55' }, bow: { body: '#2A1B55', armour: '#6B4BB8', eye: '#FF8AE2' },
};

/** Puts a part whose length runs along y between two points. */
function between(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, len: number) {
  C.subVectors(b, a); const l = C.length() || 1e-4; m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Y, C.divideScalar(l)); m.scale.y = l / len;
}
interface Limb { up: THREE.Mesh; low: THREE.Mesh; joint: THREE.Mesh; end: THREE.Mesh; len: number }
/** Two bones from a to b with the joint towards `pole`; too far = both stretch a little, that looks like force. */
function reach(l: Limb, a: THREE.Vector3, b: THREE.Vector3, pole: THREE.Vector3) {
  const d = a.distanceTo(b), far = d / (l.len * 2);
  D.subVectors(b, a).divideScalar(d || 1); const bow = far >= 1 ? 0 : Math.sqrt(Math.max(0, l.len * l.len - d * d / 4));
  A.copy(pole).addScaledVector(D, -pole.dot(D)); if (A.lengthSq() < 1e-5) A.set(0, 0, 1); A.normalize();
  const j = B.addVectors(a, b).multiplyScalar(0.5).addScaledVector(A, bow).clone();
  between(l.up, a, j, l.len); between(l.low, j, b, l.len); l.joint.position.copy(j); l.end.position.copy(b);
}

export class Figure {
  /** Placed and turned by the stage. */
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly torso = new THREE.Group(); readonly head = new THREE.Group(); readonly weapon = new THREE.Group();
  readonly plates: THREE.Mesh[] = [];
  /** World places, right after pose(). */
  readonly tip = new THREE.Vector3(); readonly chest = new THREE.Vector3(); readonly crown = new THREE.Vector3(); readonly knees = new THREE.Vector3(); readonly nock = new THREE.Vector3();
  readonly reachTip: number;
  /** The glow of the weapon and what it shines with. */
  readonly glow: THREE.MeshBasicMaterial;
  readonly eye: THREE.MeshBasicMaterial | null = null;
  readonly shield: THREE.Group | null = null;
  private readonly mats: THREE.MeshStandardMaterial[] = []; private readonly own: THREE.Color[] = [];
  private readonly hips: THREE.Mesh; private readonly arms: [Limb, Limb]; private readonly legs: [Limb, Limb];
  private readonly b: Build; private string: [THREE.Mesh, THREE.Mesh] | null = null; readonly bolt: THREE.Mesh | null = null;
  constructor(readonly kind: Kind | 'hero') {
    const b = this.b = BUILD[kind], hero = kind === 'hero', look = hero ? null : LOOK[kind];
    const mat = (c: string, rough = 0.75) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: rough }); this.mats.push(m); this.own.push(new THREE.Color(0)); return m; };
    const main = mat(hero ? '#F4F6FB' : look!.body), second = mat(hero ? '#C9D3EA' : look!.body), plate = hero ? main : mat(look!.armour, 0.45), dark = mat(hero ? '#3A4C86' : '#15131C');
    this.glow = new THREE.MeshBasicMaterial({ color: hero ? LIGHT : '#C9CEDA' });
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o; };
    this.root.add(this.body); this.body.add(this.torso, this.weapon); this.torso.rotation.order = 'YXZ'; this.head.rotation.order = 'YXZ';
    const w = b.shoulder;
    this.hips = mesh(box(b.hips * 2.6, 0.2, b.thick * 3.4), dark, this.body);
    // chest: a wedge, wide above
    const chest = new THREE.CylinderGeometry(w * 1.05, w * 0.62, b.torso, 8, 1); chest.scale(1, 1, 0.68); mesh(chest, main, this.torso, 0, b.torso / 2, 0);
    if (kind === 'hammer') mesh(new THREE.SphereGeometry(0.48, 14, 10), main, this.torso, 0, 0.3, 0.06).scale.set(1.05, 0.9, 0.85);
    this.head.position.set(0, b.torso + b.head * 0.95, 0.03); this.torso.add(this.head);
    const h = b.head;
    if (hero) {
      mesh(new THREE.SphereGeometry(h, 16, 12), main, this.head).scale.set(1, 1.12, 1.05); mesh(box(h * 1.5, h * 0.34, 0.06), dark, this.head, 0, 0.02, h * 0.95);
      mesh(box(0.05, 0.2, 0.34), mat('#E23B4E'), this.head, 0, h * 1.12, -0.05); mesh(box(w * 2.5, 0.1, 0.3), second, this.torso, 0, b.torso * 0.95, 0);
      const s = this.shield = new THREE.Group(), disc = new THREE.MeshBasicMaterial({ color: LIGHT, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }); this.body.add(s);
      s.add(new THREE.Mesh(new THREE.CircleGeometry(0.78, 32), disc), new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: LIGHT }))); s.visible = false;
    } else {
      mesh(kind === 'hammer' ? box(h * 2, h * 1.7, h * 1.8) : new THREE.CapsuleGeometry(h * 0.8, h * 0.9, 4, 12), main, this.head);
      this.eye = new THREE.MeshBasicMaterial({ color: look!.eye }); mesh(box(h * (kind === 'hammer' ? 1.7 : 1.35), h * 0.36, 0.05), this.eye, this.head, 0, 0.03, h * (kind === 'hammer' ? 0.9 : 0.78));
      // his own outline: plume, horns, hood
      if (kind === 'lance') { mesh(new THREE.ConeGeometry(0.07, 0.55, 8), plate, this.head, 0, h * 1.9, -0.05).rotation.x = -0.35; }
      if (kind === 'hammer') for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(0.09, 0.42, 8), plate, this.head, s * h * 1.25, h * 0.95, 0).rotation.z = -s * 0.7;
      if (kind === 'bow') { const c = mesh(new THREE.ConeGeometry(h * 1.5, h * 3, 10, 1, true), second, this.head, 0, h * 0.75, -0.06); c.rotation.x = -0.25; (second as THREE.MeshStandardMaterial).side = THREE.DoubleSide; }
      // plates: chest, then a shoulder on each side; they fly off from the last to the first
      const front = new THREE.CylinderGeometry(w * 1.2, w * 0.82, b.torso * 0.78, 8, 1); front.scale(1, 1, 0.78);
      this.plates.push(mesh(front, plate, this.torso, 0, b.torso * 0.56, 0));
      for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(w * (kind === 'hammer' ? 0.62 : 0.72), 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6); g.scale(1.15, 0.85, 1.1); this.plates.push(mesh(g, plate, this.torso, s * w * 1.3, b.torso * 0.93, 0)); }
    }
    const limb = (len: number, r: number, m: THREE.Material, end: THREE.BufferGeometry, em: THREE.Material): Limb => ({ up: mesh(new THREE.CapsuleGeometry(r, len, 4, 8), m, this.body), low: mesh(new THREE.CapsuleGeometry(r * 0.9, len, 4, 8), m, this.body), joint: mesh(new THREE.SphereGeometry(r * 1.25, 8, 6), plate, this.body), end: mesh(end, em, this.body), len });
    const fist = () => new THREE.SphereGeometry(b.thick * 1.45, 10, 8), boot = () => box(b.thick * 2.5, b.thick * 1.7, b.thick * 4).translate(0, b.thick * 0.85, b.thick * 0.8) as THREE.BufferGeometry;
    this.arms = [limb(b.arm, b.thick * 0.85, second, fist(), dark), limb(b.arm, b.thick * 0.85, second, fist(), dark)]; this.legs = [limb(b.leg, b.thick, second, boot(), dark), limb(b.leg, b.thick, second, boot(), dark)];
    // weapons point along +y; 0 is where they are held
    const wood = mat('#2B2430'); let tip = 1;
    if (hero) { tip = 1.12; mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8), dark, this.weapon, 0, 0, 0); mesh(box(0.26, 0.05, 0.07), second, this.weapon, 0, 0.13, 0); mesh(box(0.095, 0.94, 0.05), this.glow, this.weapon, 0, 0.62, 0).castShadow = false; mesh(new THREE.ConeGeometry(0.066, 0.13, 4), this.glow, this.weapon, 0, 1.15, 0).rotation.y = Math.PI / 4; }
    if (kind === 'lance') { tip = 1.95; mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.35, 8), wood, this.weapon, 0, 0.27, 0); mesh(new THREE.ConeGeometry(0.15, 0.62, 4), this.glow, this.weapon, 0, 1.7, 0).scale.z = 0.5; mesh(new THREE.SphereGeometry(0.1, 8, 6), plate, this.weapon, 0, 1.36, 0); mesh(new THREE.SphereGeometry(0.075, 8, 6), plate, this.weapon, 0, -0.92, 0); }
    if (kind === 'hammer') { tip = 1.05; mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.55, 8), wood, this.weapon, 0, 0.2, 0); mesh(box(0.62, 0.5, 0.62), plate, this.weapon, 0, 0.98, 0); for (const s of [-1, 1]) { mesh(box(0.14, 0.62, 0.74), this.glow, this.weapon, s * 0.36, 0.98, 0); } }
    if (kind === 'bow') {
      tip = 0.95; const curve = new THREE.CatmullRomCurve3([[0, -1.0, -0.42], [0, -0.75, -0.06], [0, -0.3, 0.05], [0, 0, 0], [0, 0.3, 0.05], [0, 0.75, -0.06], [0, 1.0, -0.42]].map((p) => new THREE.Vector3(...p as V)));
      mesh(new THREE.TubeGeometry(curve, 30, 0.052, 7), plate, this.weapon); for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.09, 8, 6), this.glow, this.weapon, 0, s, -0.42);
      const line = new THREE.MeshBasicMaterial({ color: '#E9E4FF' }), cord = () => { const m = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 5), line, this.body); m.castShadow = false; return m; }; this.string = [cord(), cord()];
      this.bolt = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), this.glow, this.body); const head = mesh(new THREE.OctahedronGeometry(0.13), this.glow, this.bolt, 0, 0.5, 0); head.scale.y = 1.6;
    }
    this.reachTip = tip;
  }
  /** white 0..1: flash of a hit. */
  flash(white: number, tint?: THREE.Color) { for (const m of this.mats) m.emissive.setScalar(white * 0.95).lerp(tint ?? m.emissive, tint ? 0.5 : 0); }
  pose(p: Pose, d = 3) {
    const b = this.b, s = p.squash;
    this.body.rotation.y = p.turn; this.body.position.set(0, p.lift, p.ahead + p.lunge * (d - 3)); this.body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    this.hips.position.set(...p.hip); this.hips.rotation.set(p.bend * 0.4, p.twist * 0.5, -p.tilt * 0.5);
    this.torso.position.set(...p.hip); this.torso.rotation.set(p.bend, p.twist, -p.tilt); this.torso.updateMatrix();
    this.head.rotation.set(clamp(-p.bend * 0.75, -0.9, 0.6) + p.nod * 0.5, clamp(-p.twist * 0.85 + p.look * 0.4, -1.3, 1.3), p.tilt * 0.5);
    const dir = new THREE.Vector3(...p.dir).normalize(), grip = new THREE.Vector3(...p.grip);
    this.weapon.position.copy(grip); this.weapon.quaternion.setFromUnitVectors(Y, dir).multiply(Q.setFromAxisAngle(Y, p.roll));
    const pole = new THREE.Vector3();
    for (const i of [0, 1] as const) {
      const sg = i ? -1 : 1, sh = new THREE.Vector3(sg * b.shoulder * 1.12, b.torso * 0.9, 0).applyMatrix4(this.torso.matrix), hand = grip.clone().addScaledVector(dir, p.u[i]);
      hand.lerp(D.set(...(i ? p.handR : p.handL)), p.free[i]);
      // an arm grows at most by a third
      const far = hand.distanceTo(sh), max = b.arm * 2 * 1.35; if (far > max) hand.lerpVectors(sh, hand, max / far);
      reach(this.arms[i], sh, hand, pole.set(sg * 0.9, -0.55, -0.5));
      const hip = new THREE.Vector3(sg * b.hips, -0.04, 0).applyQuaternion(this.hips.quaternion).add(this.hips.position), foot = new THREE.Vector3(...(i ? p.footR : p.footL)); foot.y += b.thick * 1.2;
      const l = foot.distanceTo(hip), most = b.leg * 2 * 1.2; if (l > most) foot.lerpVectors(hip, foot, most / l);
      reach(this.legs[i], hip, foot, pole.set(sg * 0.55, 0.15, 1)); this.legs[i].end.position.y -= b.thick * 1.2; this.legs[i].end.rotation.y = sg * 0.25;
      if (i === 0 && this.shield) { this.shield.position.copy(hand); this.shield.position.z += 0.08; }
    }
    if (this.string && this.bolt) {
      const hand = this.arms[1].end.position, drawn = p.free[1] > 0.5; this.weapon.updateMatrix();
      const mid = drawn && this.bolt.visible ? hand.clone() : new THREE.Vector3(0, 0, -0.42).applyMatrix4(this.weapon.matrix);
      this.string.forEach((c, i) => between(c, new THREE.Vector3(0, i ? 1 : -1, -0.42).applyMatrix4(this.weapon.matrix), mid, 1));
      A.copy(grip).sub(hand).normalize(); const ahead = grip.clone().addScaledVector(A, 0.35); between(this.bolt, hand, ahead, 1); this.nock.copy(ahead);
    }
    this.root.updateMatrixWorld(true);
    this.tip.set(0, this.reachTip, 0).applyMatrix4(this.weapon.matrixWorld); this.chest.set(0, b.torso * 0.6, 0).applyMatrix4(this.torso.matrixWorld); this.crown.set(0, b.head, 0).applyMatrix4(this.head.matrixWorld); this.knees.set(p.hip[0], 0.35, p.hip[2]).applyMatrix4(this.body.matrixWorld); this.nock.applyMatrix4(this.body.matrixWorld);
  }
}

/** Red cloth on the hero's back: a chain of points that is dragged behind him, drawn as a band. */
export class Cape {
  readonly mesh: THREE.Mesh; private readonly pts: THREE.Vector3[] = []; private readonly pos: Float32Array; private fresh = true;
  constructor(private readonly n = 7, private readonly seg = 0.13) {
    this.pos = new Float32Array(n * 2 * 3); const g = new THREE.BufferGeometry(), index: number[] = [];
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); for (let i = 0; i < n; i++) this.pts.push(new THREE.Vector3()); for (let i = 0; i < n - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#D92B41', roughness: 0.8, side: THREE.DoubleSide })); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
  }
  reset() { this.fresh = true; }
  update(torso: THREE.Object3D, height: number, t: number, dt: number) {
    const top = new THREE.Vector3(0, height, -0.17).applyMatrix4(torso.matrixWorld), back = new THREE.Vector3(0, 0, -1).transformDirection(torso.matrixWorld), side = new THREE.Vector3(1, 0, 0).transformDirection(torso.matrixWorld); back.y = Math.min(back.y, 0.1); back.normalize();
    const p = this.pts; if (this.fresh || p[0].distanceTo(top) > 4) { p.forEach((q, i) => q.copy(top).addScaledVector(back, 0.05 * i).setY(top.y - i * this.seg)); this.fresh = false; }
    p[0].copy(top); const fall = 1 - Math.exp(-dt * 9);
    for (let i = 1; i < this.n; i++) {
      const rest = A.copy(p[i - 1]).addScaledVector(back, this.seg * (0.32 + 0.12 * Math.sin(t * 4 - i))).addScaledVector(Y, -this.seg * 0.93); p[i].lerp(rest, fall);
      p[i].y = Math.max(0.04, p[i].y); B.subVectors(p[i], p[i - 1]); const l = B.length() || 1e-3; p[i].copy(p[i - 1]).addScaledVector(B, this.seg / l);
      const in_ = B.subVectors(p[i], top).dot(back); if (in_ < 0.02) p[i].addScaledVector(back, 0.02 - in_);
    }
    p.forEach((q, i) => { const w = 0.17 + i * 0.026; for (const s of [0, 1]) { const o = (i * 2 + s) * 3, k = s ? w : -w; this.pos[o] = q.x + side.x * k; this.pos[o + 1] = q.y + side.y * k; this.pos[o + 2] = q.z + side.z * k; } });
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
}
