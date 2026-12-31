/**
 * The 'log': one thick trunk across the whole road, from gutter to gutter, nothing above it: jump. Its top is at half a unit; hewn pale ends, iron rings, the stumps of its branches cut short.
 * It turns as far as it moves, so it lies still when the rules let it lie. He jumps, it goes on under the lens (docs/DRUM-NOU.md).
 */
import { Quaternion } from 'three';
import { hash, mix, smooth } from '../things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { BARK, CUTWOOD, distant, flying, GILT, GONE, IRON, knock, landing, memory, METAL, OAK, PAINT, PINE, place, RING, shape, Solid, STEEL, WOOD, WORN } from './heavy.ts';

const R = 0.275, HALF = 3.3;
function trunk() {
  // bark, dark and rough, with a few places rubbed bare; knots and swellings, so that nobody takes it for a pole
  const s = new Solid(), n = 8; s.turn([[-HALF + 0.3, R], [-2.5, R * 0.94], [-1.75, R * 1.04], [-1.1, R * 0.93], [-0.2, R * 1.03], [0.55, R * 0.94], [1.4, R * 1.04], [2.4, R * 0.95], [HALF - 0.3, R * 1.02]], n, (i, l) => (i * 3 + l * 5) % 11 === 0 ? PINE : (i + l * 2) % 3 ? OAK : BARK, WOOD, 0, 0, 0.04);
  for (const e of [-1, 1]) {
    // hewn to a blunt end with the axe: the pale wood is seen from the front
    s.turn([[e * (HALF - 0.3), R * 1.01], [e * HALF, R * 0.66]], n, (i) => i % 2 ? CUTWOOD : WORN, PAINT).turn([[e * HALF, R * 0.66], [e * HALF, 0]], n, () => RING, PAINT);
    for (const x of [2.25, 0.85]) { s.turn([[e * x - 0.09, R], [e * x - 0.09, R + 0.045], [e * x + 0.09, R + 0.045], [e * x + 0.09, R]], n, () => IRON, METAL); for (let i = 0; i < 3; i++) { const a = i * 2.09 + x; s.box(e * x, Math.cos(a) * (R + 0.05), Math.sin(a) * (R + 0.05), 0.1, 0.07, 0.1, STEEL, METAL, a); } } s.turn([[e * 2.25 - e * 0.13, R], [e * 2.25 - e * 0.13, R + 0.03], [e * 2.25 - e * 0.09, R + 0.03]], n, () => GILT, METAL);
  }
  for (const [x, a, l] of [[-1.45, 5.35, 0.2], [0.05, 4.2, 0.13], [1.6, 5.6, 0.18], [-0.35, 1.2, 0.15]] as const) { const c = Math.cos(a), d = Math.sin(a), r = R + l / 2 - 0.02; s.box(x, c * r, d * r, 0.2, l, 0.2, BARK, WOOD, a); s.box(x, c * (r + l / 2 + 0.015), d * (r + l / 2 + 0.015), 0.17, 0.03, 0.17, CUTWOOD, PAINT, a); } return s;
}
const P = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion();

const make: MakeActor = async (kit) => {
  const body = shape(kit, trunk(), 5, true), minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), far = distant(o), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    const k = mix(1, 1.3, far); let z = o.z, x = o.x, hop = landing(kit, o, m, f, 2.9, PINE, 1.1), yaw = hash(o.id, 3) * 0.03, tilt = 0, spin = (z - m.z0) / R + Math.sin(f.t * 2.2 + m.seed) * 0.05, size = 1;
    if (o.state === 'hit') { knock(kit, o, m, f, 0.4, PINE); const go = 1 - Math.exp(-s * 5); z = m.hz + go * 1.3 + s * f.speed * 0.3; yaw = m.side * go * 0.5; hop = Math.abs(Math.sin(s * 9)) * 0.3 * Math.exp(-s * 3); spin += go * 5; x += m.side * go * 1.2; size = 1 - smooth(s, 0.65, GONE); }
    if (air > 0) { yaw += air * 3.1; tilt = Math.sin(air * 6) * 0.7; spin += air * 9; } if (size < 0.02) return;
    P.set(x, (R + 0.02) * k + hop + (air > 0 ? Math.max(0, o.y - 0.35) : 0), z); Q.setFromAxisAngle(Y, yaw).multiply(QB.setFromAxisAngle(Z, tilt)).multiply(QB.setFromAxisAngle(X, spin)); place(body, P, Q, size, k * size);
    for (let i = -1; i <= 1; i++) kit.shade(x + i * 1.9, z, 1.35, 0.62 * k, P.y - R, 0.9); if (far > 0) { A.set(x, 0.5, z); kit.hush(A, 3.2, 0.8, far, f.v.part === 2 ? 0.2 : 0.4); }
  };
  return { kinds: ['log'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
