/**
 * The 'barrel' (the name of the rules): a GIANT round boulder, clearly taller than the hero, that rolls down its lane: nobody jumps over that, step aside. Two places = one that fills two lanes, twice his height.
 * Faceted pale stone with dark patches and long cracks that run round it, so that the rolling shows; pebbles and dust at its foot, a tiny hop. No bands, no face, no light (docs/DRUM-NOU.md).
 */
import { IcosahedronGeometry, Quaternion } from 'three';
import { hash, mix, smooth, type P3, type Tone } from '../things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { DARKSTONE, dim, dust, flying, GONE, grown, IRON, knock, landing, memory, PAINT, PALESTONE, place, shape, Solid, STONE, WHITE } from './heavy.ts';

/** Its radius as it rolls, half its width: one lane / two. */
const R = [1.05, 1.5] as const, HALF = [0.87, 1.55] as const;
const DARK: Tone = [DARKSTONE[0] * 0.85, DARKSTONE[1] * 0.85, DARKSTONE[2] * 0.88];
function boulder(r: number, half: number, seed: number) {
  const g = new IcosahedronGeometry(1, 2), a = g.getAttribute('position'), s = new Solid(), O = V(), dirs: P3[] = [];
  // dented by its direction alone, so that neighbours still meet; big flat hollows, small knocks
  const out = (d: P3) => { const k = 0.955 + 0.05 * Math.sin(d.x * 4.1 + seed) * Math.sin(d.y * 3.7 + seed * 2) + 0.045 * hash(Math.round(d.x * 50) + seed, Math.round(d.y * 50) * 3 + Math.round(d.z * 50)); return V(d.x * half * k, d.y * r * k, d.z * r * k); };
  const patch = [V(0.35, 0.8, 0.5), V(-0.5, -0.3, 0.8), V(0.1, -0.75, -0.65), V(-0.4, 0.45, -0.8)].map((v) => v.normalize());
  for (let i = 0; i < a.count; i += 3) {
    const t = [0, 1, 2].map((j) => V(a.getX(i + j), a.getY(i + j), a.getZ(i + j)).normalize()), c = t[0].clone().add(t[1]).add(t[2]).normalize(), h = hash(i, seed); dirs.push(...t);
    s.face(t.map(out), O, patch.some((p, n) => p.dot(c) > 0.955 - n * 0.01) ? DARK : h > 0.35 ? PALESTONE : h > -0.6 ? STONE : DARKSTONE, PAINT);
  }
  // two long cracks along its edges, both on the way it rolls: upright lines, never a pair of spots or a mouth
  for (const [from, to] of [[V(0.25, 0.9, -0.3), V(-0.1, -0.6, -0.8)], [V(-0.3, -0.8, 0.45), V(0.3, 0.6, 0.75)]] as const) {
    let at = dirs.reduce((b, d) => d.distanceTo(from) < b.distanceTo(from) ? d : b); for (let n = 0; n < 7 && at.distanceTo(to) > 0.2; n++) {
      const here = at, next = dirs.filter((d) => d.distanceTo(here) > 0.05 && d.distanceTo(here) < 0.42).reduce((b, d) => d.distanceTo(to) < b.distanceTo(to) ? d : b, here); if (next === here) break;
      const p = out(here).multiplyScalar(1.006), q = out(next).multiplyScalar(1.006), w = q.clone().sub(p).cross(p).normalize().multiplyScalar(r * 0.035 * (1 - n * 0.08)); s.face([p.clone().sub(w), p.clone().add(w), q.clone().add(w), q.clone().sub(w)], O, IRON, PAINT); at = next;
    }
  }
  g.dispose(); return s;
}
const P = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Q = new Quaternion(), QB = new Quaternion();

const make: MakeActor = async (kit) => {
  const small = shape(kit, boulder(R[0], HALF[0], 1), 5, true), large = shape(kit, boulder(R[1], HALF[1], 2), 4, true), minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), two = o.places.length > 1 ? 1 : 0, r = R[two], half = HALF[two], far = grown(o), k = mix(1, two ? 1.05 : 1.3, far), wide = mix(1, two ? 1.04 : 1.12, far), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    let x = o.x, z = o.z, hop = landing(kit, o, m, f, half, STONE, two ? 1.5 : 1.2) + Math.abs(Math.sin(z * 0.9 + m.seed)) * 0.06, yaw = Math.sin(z * 0.5 + m.seed) * 0.08, size = 1;
    if (o.state === 'passed') { // away from him and from the lens, over the kerb and down
      if (!m.hit) { m.hit = true; const d = o.x - f.hero.x; if (Math.abs(d) > 0.2) m.side = d > 0 ? 1 : -1; }
      const u = smooth(s, -0.04, 0.2); x += m.side * u * (two ? 3.4 : 2.4); yaw += m.side * 0.5 * u; size = mix(1, two ? 0.36 : 0.55, u) * (1 - smooth(s, 0.5, GONE)); }
    if (o.state === 'hit') { knock(kit, o, m, f, 1.1, STONE); const go = 1 - Math.exp(-s * 7); z = m.hz + go * 1.6 + s * f.speed * 0.4; x += m.side * go * (two ? 3.6 : 2.7); yaw = m.side * go * 0.9; hop = Math.abs(Math.sin(s * 9)) * 0.35 * Math.exp(-s * 3); size = mix(1, two ? 0.55 : 0.75, go) * (1 - smooth(s, 0.6, GONE)); }
    if (size < 0.02) return; const y = r * k * size * 0.97 + hop + (air > 0 ? Math.max(0, o.y - 0.85) : 0); P.set(x, y, z); Q.setFromAxisAngle(Y, yaw + air * 3).multiply(QB.setFromAxisAngle(X, z / r + m.seed + air * 7)); const n = two ? large : small; n.color(place(n, P, Q, size * wide, size * k), WHITE, dim(z, f, 0.72));
    kit.shade(x, z, half * 1.1 * size, r * 0.9 * size, hop, 0.9); if (far > 0) { A.set(x, r * k, z); kit.hush(A, half * 1.3, r * 1.3, far, f.v.part === 2 ? 0.25 : 0.45); }
    if (!over && air === 0 && f.g > 0 && (m.puff += f.g) > 0.09) { m.puff = 0; /* one puff, now here, now there: two side by side would look like feet */ dust(kit, x + hash(z, 3) * half * 0.9, z - r * 0.2, 0, 1, two ? 0.38 : 0.28, 0); kit.chips.burst(A.set(x, 0.12, z - r * 0.4), two ? 2 : 1, STONE, 1.6, 1.8, -1, 0.07, 0.45, 0, half * 0.7); }
  };
  return { kinds: ['barrel'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
