/** How the hero moves on the road: his own run, slide on the knees, sidestep, stumble. Everything else (blows, jump, special) is the hero of the guards. */
import { blend, clamp, heroPose, mix, out3, smooth, type Pose } from '../../garzi/figures.ts';
import type { RoadHero, SwordSample } from './types.ts';

const TAU = Math.PI * 2;
/** One foot of the cycle: on the ground from ahead to behind, then up and forward with the heel high. */
const foot = (a: number, x: number, w: number): [number, number, number] => { const s = Math.sin(a), c = Math.cos(a); return [x, w * (Math.max(0, -s) * 0.3 + Math.max(0, -s) * Math.max(0, -c) * 0.5), 0.05 + 0.52 * c * w]; };

/** phase: steps so far, in radians (one circle = two steps); w: how much of a run it is, 0..1. */
export function roadPose(h: RoadHero, phase: number, w: number, t: number, sword: SwordSample | null): Pose {
  const base = heroPose(h, t, sword), c = Math.cos(phase), up = Math.abs(Math.sin(phase)); if (w <= 0.01) return base;
  const legs = (p: Pose, k = w): Pose => { p.footL = foot(phase, 0.13, 1).map((q, i) => mix(p.footL[i], q, k)) as Pose['footL']; p.footR = foot(phase + Math.PI, -0.13, 1).map((q, i) => mix(p.footR[i], q, k)) as Pose['footR']; return p; };
  const run: Pose = { ...base, hip: [-h.lean * 0.08, 0.72 + 0.09 * up, 0], bend: 0.42, twist: -0.12 + 0.3 * c, tilt: -h.lean * 0.12 + 0.05 * Math.sin(phase), free: [1, 0], handL: [0.42, 1.0 + 0.12 * Math.max(0, -c), 0.12 - 0.42 * c], u: [0, 0], nod: 0.25 };
  if (!(sword?.ok && h.act === 'move')) { run.grip = [-0.5, 0.86 + 0.05 * up, 0.02 + 0.2 * c]; run.dir = [-0.8, -0.08 + 0.1 * c, -0.62]; }
  legs(run, 1); let p = base;
  switch (h.act) {
    case 'move': case 'won': p = blend(base, run, w); break;
    // a quick step across: he leans into it, one leg swings over
    case 'dash': { const k = Math.sin(clamp(h.k) * Math.PI), s = -h.dir; p = blend(run, { ...run, hip: [s * 0.14, 0.6, 0], tilt: s * 0.62, bend: 0.3, footL: s > 0 ? [0.5, 0, 0.15] : [0.62, 0.3, -0.25], footR: s < 0 ? [-0.5, 0, 0.15] : [-0.62, 0.3, -0.25], handL: [0.72, 1.2, -0.1], grip: [-0.62, 1.0, 0], dir: [-0.8, 0.45, -0.3] }, Math.min(1, k * 1.5)); break; }
    // like a guitarist: on the knees, leaning back, arms wide
    case 'duck': { const shake = Math.sin(t * 40) * 0.012; p = blend(run, { ...run, hip: [0, 0.34 + shake, 0.05], bend: -0.72, twist: 0, tilt: 0.06 * Math.sin(t * 9), footL: [0.28, 0.04, -0.5], footR: [-0.28, 0.04, -0.5], handL: [0.72, 0.62, -0.3], grip: [-0.66, 0.6, -0.2], dir: [-0.85, 0.15, -0.5], nod: 0.9, lift: 0 }, out3(h.since / 0.12)); break; }
    case 'jump': p = { ...base, footL: [0.16, 0.5, 0.42], footR: [-0.16, 0.42, -0.5], bend: 0.3, handL: [0.62, 1.45, 0.25] }; break;
    case 'slash': case 'raise': p = legs(base, 0.85 * w); break;
  }
  if (h.shield && h.act !== 'slash') { p.free = [1, 0]; p.handL = [0.26, 1.12, 0.52]; p.twist = -0.3; legs(p); }
  if (h.stumble > 0) {
    // two, three wild steps with the arms going round, then he has himself again
    const k = smooth(Math.min(1, h.stumble * 1.7)), a = t * 17; p = blend(p, { ...p, hip: [0.12 * Math.sin(a * 0.5), 0.6 + 0.06 * Math.sin(a), 0.1], bend: 0.75 + 0.35 * Math.sin(a * 0.5), tilt: 0.42 * Math.sin(a * 0.5), twist: 0.5 * Math.sin(a * 0.5 + 1), free: [1, 0], handL: [0.62, 1.35 + 0.5 * Math.sin(a), 0.2 + 0.5 * Math.cos(a)], grip: [-0.62, 1.35 - 0.45 * Math.sin(a), 0.2 - 0.45 * Math.cos(a)], dir: [-0.5, 0.8 * Math.cos(a), -0.5 * Math.sin(a)], footL: [0.32, 0.22 * Math.max(0, Math.sin(a)), 0.35 * Math.cos(a)], footR: [-0.32, 0.22 * Math.max(0, -Math.sin(a)), -0.35 * Math.cos(a)], nod: 0.3 * Math.sin(a) }, k);
  }
  return p;
}
export const turnOf = (x: number) => ((x % TAU) + TAU) % TAU;
