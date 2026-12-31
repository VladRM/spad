/**
 * The 'beam' (the name of the rules): one very thick tree trunk that hangs level across the whole street on two pale ropes, at the height of his head: duck. Open sky above it, nothing at all below.
 * From the camera a bar at his head's height lies over the paving and looks low; so far away it hangs higher, against the end of the street, and sinks to its true height (1.27) 0.7 s before the touch.
 * The paving under it is a little brighter, its shadow lies on the ground well apart from it. Thrown, it falls on its ropes from above. No face, no light (docs/DRUM-NOU.md).
 */
import { Quaternion } from 'three';
import { clamp, Ink, mix, smooth, WARM, type Tone } from '../things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { BARK, CUTWOOD, flying, GONE, knock, memory, OAK, PAINT, PINE, RING, shape, Solid, WOOD, WORN } from './heavy.ts';

const UNDER = 1.27, ROPE: Tone = [0.86, 0.72, 0.5], ROPE2: Tone = [0.62, 0.48, 0.32], BARK2: Tone = [0.17, 0.09, 0.055];
/** A rope from (x0, y0) to (x1, y1), twisted: pieces light and dark in turn. */
const rope = (s: Solid, x0: number, y0: number, x1: number, y1: number, t: number, n: number) => { const a = Math.atan2(x1 - x0, y1 - y0), l = Math.hypot(x1 - x0, y1 - y0) / n; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; s.box(mix(x0, x1, u), mix(y0, y1, u), 0, t, l * 1.04, t, i % 2 ? ROPE : ROPE2, PAINT, 0, 0, -a); } };

/** y = 0 is its underside. */
function trunk() {
  const s = new Solid(), r = 0.33, n = 10, half = 3.35, tone = (i: number, l: number) => (i * 3 + l * 5) % 11 === 0 ? OAK : (i + l * 2) % 3 ? BARK : BARK2;
  s.turn([[-half, r * 0.97], [-2.3, r], [-1.2, r * 0.95], [0.2, r * 1.02], [1.3, r * 0.95], [2.4, r], [half, r * 0.95]], n, tone, WOOD, r, 0, 0.03);
  for (const e of [-1, 1]) {
    s.turn([[e * half, r * 0.96], [e * (half + 0.12), r * 0.8]], n, (i) => i % 2 ? CUTWOOD : WORN, PAINT, r).turn([[e * (half + 0.12), r * 0.8], [e * (half + 0.12), 0]], n, () => RING, PAINT, r);
    for (const d of [-0.1, 0, 0.1]) s.turn([[e * 2.35 + d - 0.05, r], [e * 2.35 + d - 0.04, r + 0.05], [e * 2.35 + d + 0.04, r + 0.05], [e * 2.35 + d + 0.05, r]], n, () => d ? ROPE : ROPE2, PAINT, r); rope(s, e * 2.35, 2 * r, e * 5.6, 11, 0.17, 38);
  }
  s.box(-0.7, 2 * r + 0.07, 0, 0.2, 0.2, 0.2, BARK, WOOD).box(-0.7, 2 * r + 0.18, 0, 0.16, 0.03, 0.16, CUTWOOD, PAINT); return s;
}
const P = V(), X = V(1, 0, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion();
/** So much higher it hangs `left` seconds before the touch: 0.4 at 1.3 s, 0.8 at 2 s. */
const lift = (left: number) => { const u = Math.max(0, left - 0.7); return Math.min(1.05, u * u / (u + 0.12) * 0.8 + 0.03 * smooth(u, 0, 0.3)); };

/** The fall on its ropes, `u` 0 at the start .. 1 when it must hang still: down, two short bounces. */
const fall = (u: number) => u < 0.62 ? 6 * (1 - (u / 0.62) ** 2) : u < 0.86 ? 0.35 * Math.sin((u - 0.62) / 0.24 * Math.PI) : 0.08 * Math.sin(Math.min(1, (u - 0.86) / 0.14) * Math.PI);

const make: MakeActor = async (kit) => {
  const body = shape(kit, trunk(), 4, true), minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    // thrown: the rules bring it from the thief; it is seen where it will hang
    const rest = f.hero.z + Math.max(0, o.left) * f.speed; if (air > 0 && m.puff === 0) { m.puff = 1; m.z0 = rest; } const place = air > 0 ? mix(o.z, m.z0, smooth(air, 0, 0.3)) : o.z;
    // it swings on its ropes, less and less; still when he is there
    const calm = over ? 0 : smooth(o.left, 0.4, 1.4), t = f.t * 2.1 + m.seed; let up = over ? 0 : lift(o.left) + (air > 0 ? fall(1 - air) : 0), z = place + Math.sin(t) * 0.12 * calm, lean = Math.sin(t) * 0.03 * calm, tilt = Math.sin(f.t * 1.5 + m.seed) * 0.01 * calm;
    // who squatted early may stand again already: it gives way more
    if (o.state === 'passed') up = Math.max(m.hz, m.hz = f.v.hero.act === 'duck' ? 0.3 : 0.6) * smooth(s, -0.02, 0.09);
    if (o.state === 'hit') { knock(kit, o, m, f, 1.3, PINE); const go = 1 - Math.exp(-s * 9); up = 2.6 * go; z += 1.6 * go; lean = -0.5 * go; tilt = Math.sin(s * 24) * 0.05 * Math.exp(-s * 5); }
    P.set(0, UNDER + up, z); Q.setFromAxisAngle(Z, tilt).multiply(QB.setFromAxisAngle(X, lean)); body.put(P, Q, 1, 1 + (over ? 0 : 0.35 * smooth(o.left, 0.7, 1.4)));
    // light on the paving in the gap and behind it; in it the shadow, a dark strip
    if (!over) for (let i = -1; i <= 1; i++) kit.under.floor(Ink.glow, i * 1.7, place + 0.6, 4.4, 7, WARM, 0.2, 0, 0, 0, 0.045); for (let i = -4; i <= 4; i++) kit.shade(i * 0.68, place, 1.05, 0.6, 0, 0.5 * clamp(1 - air * 0.6));
  };
  return { kinds: ['beam'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
