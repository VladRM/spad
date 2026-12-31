/**
 * The 'cart': a heavy handcart heaped with boulders has got loose, nobody on it: step aside. One lane, as tall as the hero; two places = a long wagon that slides down broadside.
 * Two big wheels, two broken shafts that point at him, stones above them: a wall that rattles. It rocks from wheel to wheel and hops. No face, no light (docs/DRUM-NOU.md).
 */
import { Quaternion } from 'three';
import { clamp, mix, smooth, type P3 } from '../things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { BARK, CUTWOOD, dim, dust, flying, GONE, grown, IRON, knock, landing, memory, METAL, OAK, PINE, place, shape, Solid, STEEL, STONE, WHITE, WOOD, WORN } from './heavy.ts';

const WHEEL = 0.7, FLOOR = 0.62, HALF = [0.8, 1.62] as const;
/** A low bed of plain grey planks, no iron on its front (it must not look like a chest); `w`, `d` = half its width and depth. */
function tub(s: Solid, w: number, d: number) {
  s.box(0, FLOOR, 0, 2 * w, 0.14, 2 * d, BARK, WOOD, 0, 0, 0, OAK, 0.03);
  for (const e of [-1, 1]) { s.box(0, FLOOR + 0.15, e * d, 2 * w + 0.12, 0.24, 0.13, OAK, WOOD, e * 0.16, 0, 0, WORN, 0.02); s.box(e * w, FLOOR + 0.15, 0, 0.13, 0.24, 2 * d + 0.1, BARK, WOOD, 0, 0, -e * 0.14, OAK, 0.03); } return s;
}
function cart() {
  const s = tub(new Solid(), 0.58, 0.55); s.box(0, WHEEL, 0, 1.6, 0.14, 0.14, IRON, METAL);
  for (const e of [-1, 1]) { s.box(e * 0.42, FLOOR - 0.12, -1.0, 0.15, 0.15, 1.0, BARK, WOOD, -0.16, e * 0.06, 0, OAK, 0.03); s.box(e * 0.455, FLOOR - 0.21, -1.55, 0.08, 0.1, 0.24, PINE, WOOD, -0.5, e * 0.3); }
  for (const [x, y, z, r, q] of [[-0.36, 1.08, -0.3, 0.42, 1], [0.34, 1.1, -0.28, 0.46, 2], [0.02, 1.14, 0.3, 0.5, 3], [-0.06, 1.56, -0.08, 0.5, 4], [-0.5, 1.2, 0.25, 0.36, 5], [0.48, 1.42, 0.12, 0.36, 6]] as const) s.rock(x, y, z, r, q); return s;
}
function wagon() {
  const s = tub(new Solid(), 1.45, 0.55); for (const e of [-1, 1]) { s.box(e * 0.95, WHEEL - 0.02, 0, 0.14, 0.14, 1.5, IRON, METAL); s.box(e * 1.72, FLOOR + 0.02, -0.1, 0.42, 0.15, 0.15, PINE, WOOD, 0, 0, e * 0.15, WORN, 0.03, CUTWOOD); }
  for (const [x, y, z, r, q] of [[-1.05, 1.24, -0.15, 0.42, 1], [-0.32, 1.26, -0.18, 0.46, 2], [0.45, 1.24, -0.16, 0.43, 3], [1.1, 1.22, -0.12, 0.39, 4], [-0.68, 1.62, 0, 0.46, 5], [0.12, 1.7, 0.02, 0.52, 6], [0.85, 1.56, 0.02, 0.42, 7], [-0.7, 1.2, 0.3, 0.4, 8], [0.6, 1.2, 0.3, 0.4, 9]] as const) s.rock(x, y, z, r, q); return s;
}
/** Turns about x, radius WHEEL: fat, with an iron tyre and four thick spokes. */
function wheel() {
  const s = new Solid(), n = 12, r = WHEEL; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; s.box(0, Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, 0.15, 0.17, r * 0.5, i % 2 ? OAK : BARK, WOOD, a); s.box(0, Math.cos(a) * r * 0.955, Math.sin(a) * r * 0.955, 0.2, 0.09, r * 0.535, IRON, METAL, a); }
  for (let i = 0; i < 2; i++) s.box(0, 0, 0, 0.1, r * 1.6, 0.14, WORN, WOOD, i * Math.PI / 2 + 0.4); return s.box(0, 0, 0, 0.27, 0.26, 0.26, IRON, METAL, 0, 0, 0, STEEL);
}
/** The wheels are darker than the rest. */ const DIM = [0.5, 0.48, 0.56] as const, P = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion(), QW = new Quaternion();

const make: MakeActor = async (kit) => {
  const small = shape(kit, cart(), 5, true), large = shape(kit, wagon(), 4, true), wheels = shape(kit, wheel(), 18), minds = memory();
  const on = (out: P3, x: number, y: number, z: number, k: number) => out.set(x, y, z).multiplyScalar(k).applyQuaternion(Q).add(P);
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), two = o.places.length > 1, half = HALF[two ? 1 : 0], far = grown(o), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    // two heavy sways a second; one wheel is always on the stones
    const wild = over ? 0 : 1; let x = o.x, z = o.z, roll = Math.sin(f.t * 11 + m.seed) * (two ? 0.06 : 0.13) * wild, hop = landing(kit, o, m, f, half, STONE, 1.2) + Math.abs(Math.sin(roll)) * half + Math.max(0, Math.sin(f.t * 17 + m.seed)) * 0.03, yaw = Math.sin(z * 0.4 + m.seed) * 0.06, nod = Math.sin(f.t * 14 + m.seed) * 0.035, k = mix(1, two ? 1.28 : 1.5, far);
    if (o.state === 'passed') { const u = clamp(s / 0.4); x += m.side * (two ? 0.5 : 0.6) * u; yaw += m.side * 0.35 * u; roll = -m.side * 0.35 * Math.sin(clamp(s / 0.6) * Math.PI); k *= 1 - smooth(s, 0.7, GONE); }
    if (o.state === 'hit') { knock(kit, o, m, f, 1.1, STONE); const go = 1 - Math.exp(-s * 5); z = m.hz + go * 1.6 + s * f.speed * 0.4; x += m.side * go * (two ? 3 : 2.5); yaw = m.side * go * 0.8; roll = -m.side * Math.sin(clamp(s / 0.5) * Math.PI) * 0.55; hop = Math.sin(clamp(s / 0.4) * Math.PI) * 0.35; k *= 1 - smooth(s, 0.65, GONE); }
    if (k < 0.02) return; P.set(x, hop + (air > 0 ? Math.max(0, o.y - 1.1) : 0), z); Q.setFromAxisAngle(Y, yaw + air * 4).multiply(QB.setFromAxisAngle(Z, roll + air * 5 * m.side)).multiply(QB.setFromAxisAngle(X, nod + air * 2)); const n = two ? large : small, dark = dim(z, f, 0.45), rim = dim(z, f, 0.2); n.color(place(n, P, Q, k), WHITE, dark);
    for (let e = -1; e <= 1; e += 2) {
      if (!two) { on(A, e * 0.8, WHEEL, 0, k); /* a little open, so that he sees them round */ QW.copy(Q).multiply(QB.setFromAxisAngle(Y, e * 0.4)).multiply(QB.setFromAxisAngle(X, z / WHEEL)); wheels.color(place(wheels, A, QW, k), DIM, rim); }
      else for (let d = -1; d <= 1; d += 2) { on(A, e * 0.95, WHEEL, d * 0.82, k); QW.copy(Q).multiply(QB.setFromAxisAngle(Y, Math.PI / 2)).multiply(QB.setFromAxisAngle(X, Math.sin(f.t * 5 + e) * 0.3)); /* dark: two pale wheels side by side would look like eyes */ wheels.color(place(wheels, A, QW, k), DIM, 0.8 * rim); }
    }
    kit.shade(x, z, (half + 0.15) * k, 0.95 * k, P.y, 0.85); if (far > 0) { A.set(x, 1 * k, z); kit.hush(A, half * 1.5, 1.6, far, f.v.part === 2 ? 0.25 : 0.45); }
    if (!over && air === 0 && f.g > 0 && (m.puff += f.g) > 0.09) { m.puff = 0; dust(kit, x, z + 0.4, half, 2, two ? 0.42 : 0.3, 1.5); }
  };
  return { kinds: ['cart'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
