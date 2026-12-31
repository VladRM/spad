/**
 * The 'trolley': a mine wagon of dull bronze plate heaped with rubble has got loose, nobody on it: step aside. One lane, as tall as the hero; two places = two of them coupled side by side.
 * A tub that widens upwards, upright ribs, small dark wheels under its sides (seen from before they are only edges), and the broad heap: a load, never a figure. It rattles from wheel to wheel, the stones jump. No face, no light (docs/POD.md).
 */
import { Quaternion } from 'three';
import { clamp, smooth, WHITE, type P3 } from '../../../drum-nou/art/things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { dress, heavyShape } from './heavy-mat.ts';
import { appear, covered, dust, flying, GONE, ground, guarded, GRAVEL, inWay, knock, landing, leaving, memory, onward, place, press, remote, SCRAP, settling } from './heavy.ts';

const WHEEL = 0.32, SIZE = 1.0, HALF = [0.92, 1.8] as const, P = V(), B = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QS = new Quaternion(), QB = new Quaternion(), QW = new Quaternion();

const make: MakeActor = async (kit) => {
  const tub = await heavyShape(kit, 'trolley', 6, true), trucks = await heavyShape(kit, 'truck', 12), minds = memory();
  const on = (out: P3, x: number, y: number, z: number, k: number) => out.set(x, y, z).multiplyScalar(k).applyQuaternion(Q).add(P);
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), two = o.places.length > 1, half = HALF[two ? 1 : 0], k = SIZE, far = remote(o), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    const wild = over || air > 0 ? 0 : 1, sway = Math.sin(f.t * 13 + m.seed), shake = Math.sin(f.t * 31 + m.seed * 2) * 0.6 + Math.sin(f.t * 43 + m.seed) * 0.4, rest = settling(m);
    let x = o.x, z = press(o, m, f, 5, 1.15 + guarded(m, f, 0.55), inWay(o, f, half)), tip = sway * (two ? 0.03 : 0.06) * wild + rest * 0.14, hop = landing(kit, o, m, f, half, GRAVEL, 1.2) + Math.abs(Math.sin(tip)) * half * 0.7, yaw = Math.sin(z * 0.4 + m.seed) * 0.07 + (m.seed > 3 ? 0.10 : -0.10); if (!over) m.vyaw = yaw;
    if (o.state === 'passed') { if (s < 0.1) m.side = o.x >= f.hero.x ? 1 : -1; const u = smooth(s, -0.05, 0.3); x += m.side * (two ? 2 : 1.3) * u; yaw += m.side * 0.4 * u; tip = -m.side * 0.3 * Math.sin(clamp(s / 0.6) * Math.PI); z -= s * s * 22; }
    if (o.state === 'hit') { /* on two wheels, a few stones over board, off to the side */ knock(kit, o, m, f, 1.1, SCRAP); if (s < 0.05 && f.g > 0) kit.chips.burst(A.set(m.vx, 1.6, m.hz), 3, GRAVEL, 3, 4, f.speed * 0.5, 0.2, 0.8, 0, 0.5); const go = 1 - Math.exp(-s * 5); z = m.hz + 0.8 * Math.sin(Math.min(1, s / 0.45) * Math.PI / 2) - smooth(s, 0.3, GONE) * 5; x = m.vx + m.side * go * (two ? 3.4 : 2.6); yaw = m.vyaw + m.side * go * 0.8; tip = -m.side * Math.sin(clamp(s / 0.5) * Math.PI) * 0.42; hop = Math.sin(clamp(s / 0.35) * Math.PI) * 0.28; }
    const turn = onward(o, m, z, WHEEL * k); P.set(x, hop + (air > 0 ? Math.max(0, o.y - 1.1) : 0), z); Q.setFromAxisAngle(Y, yaw + air * 2.6).multiply(QB.setFromAxisAngle(Z, tip + air * 1.8 * m.side)).multiply(QB.setFromAxisAngle(X, air * 3.2));
    const late = Math.sin(f.t * 13 + m.seed - 0.9) * wild; QS.copy(Q).multiply(QB.setFromAxisAngle(Z, late * 0.03 + rest * 0.05)).multiply(QB.setFromAxisAngle(X, (Math.sin(f.t * 14 + m.seed) * 0.026 + shake * 0.006) * wild));
    const here = appear(o), haze = 1 - here * (1 - 0.7 * covered(o, f));
    for (let e = two ? -1 : 0; e <= 1; e += 2) {
      on(B, e * 0.86, (Math.abs(late) * 0.03 + shake * 0.008) * wild - Math.abs(rest) * 0.05, 0, k); const i = place(tub, B, QS, k); tub.color(i, WHITE, e > 0 ? 0.92 : 1); dress(tub, i, P, f, 0.04 * wild + Math.abs(rest) * 0.12 + (o.state === 'hit' ? 0.25 * Math.exp(-s * 5) : 0), haze);
      for (let d = -1; d <= 1; d += 2) { on(A, e * 0.86, WHEEL, d * 0.5, k); QW.copy(Q).multiply(QB.setFromAxisAngle(X, turn + d)); const j = place(trucks, A, QW, k); trucks.color(j, WHITE, 0.8); dress(trucks, j, A, f, 0, haze); }
    }
    const dark = air > 0 ? 0.6 : leaving(o, f, z) * here, up = P.y; ground(kit, x, z, half * 1.1, 1.0 * k, up, dark);
    if (far > 0) { A.set(x, 1 * k, z); kit.hush(A, half * 1.5, 1.6, far, 0.28 * here); }
    if (!over && air === 0 && f.g > 0 && (m.puff += f.g) > 0.1) { m.puff = 0; const e = sway > 0 ? -1 : 1; dust(kit, x + e * 0.7 * k, z + 0.6, 0.12, 2, 0.30, 1.5); }
  };
  return { kinds: ['trolley'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
