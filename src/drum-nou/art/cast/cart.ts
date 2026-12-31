/**
 * The 'cart': a heavy handcart heaped with boulders has got loose, nobody on it: step aside. One lane, as tall as the hero; two places = a long wagon that slides down broadside.
 * Hewn planks with iron straps, spoked wheels with iron tyres, a deep box whose front board is always in sight, a low broad heap of broken stones in it: a load, never a figure (no head on top, no arms, no legs). The wheels feel every paving stone, the bed swings after them on its springs. No face, no light (docs/DRUM-NOU.md).
 */
import { Quaternion } from 'three';
import { clamp, mix, smooth, WHITE, type P3 } from '../things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { dress, heavyShape } from './heavy-mat.ts';
import { appear, covered, dust, flying, GONE, ground, guarded, GRAVEL, inWay, knock, landing, leaving, memory, onward, place, press, remote, settling } from './heavy.ts';

/** `SIZE`: of the model, one lane / two; `HALF` its half width then. */
const WHEEL = 0.7, SIZE = [1.12, 1.06] as const, HALF = [0.9, 1.72] as const, P = V(), B = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QS = new Quaternion(), QB = new Quaternion(), QW = new Quaternion();

const make: MakeActor = async (kit) => {
  const small = await heavyShape(kit, 'cart', 5, true), large = await heavyShape(kit, 'wagon', 4, true), wheels = await heavyShape(kit, 'wheel', 18, true), minds = memory();
  const on = (out: P3, x: number, y: number, z: number, k: number) => out.set(x, y, z).multiplyScalar(k).applyQuaternion(Q).add(P);
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), two = o.places.length > 1, half = HALF[two ? 1 : 0], k = SIZE[two ? 1 : 0], far = remote(o), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    // two heavy sways a second; one wheel is always on the stones
    const wild = over || air > 0 ? 0 : 1, sway = Math.sin(f.t * 11 + m.seed), shake = Math.sin(f.t * 31 + m.seed * 2) * 0.6 + Math.sin(f.t * 43 + m.seed) * 0.4, rest = settling(m);
    let x = o.x, z = press(o, m, f, 5, 1.1 + guarded(m, f, 0.55), inWay(o, f, half)), tip = sway * (two ? 0.045 : 0.09) * wild + rest * 0.14, hop = landing(kit, o, m, f, half, GRAVEL, 1.2) + Math.abs(Math.sin(tip)) * half, yaw = Math.sin(z * 0.4 + m.seed) * 0.06; if (!over) m.vyaw = yaw;
    if (o.state === 'passed') { if (s < 0.1) m.side = o.x >= f.hero.x ? 1 : -1; const u = smooth(s, -0.05, 0.3); x += m.side * (two ? 2 : 1.3) * u; yaw += m.side * 0.4 * u; tip = -m.side * 0.3 * Math.sin(clamp(s / 0.6) * Math.PI); z -= s * s * 22; }
    if (o.state === 'hit') { knock(kit, o, m, f, 1.1, GRAVEL); const go = 1 - Math.exp(-s * 5); z = m.hz + 0.8 * Math.sin(Math.min(1, s / 0.45) * Math.PI / 2) - smooth(s, 0.3, GONE) * 5; x = m.vx + m.side * go * (two ? 3.2 : 2.5); yaw = m.vyaw + m.side * go * 0.8; tip = -m.side * Math.sin(clamp(s / 0.5) * Math.PI) * 0.4; hop = Math.sin(clamp(s / 0.35) * Math.PI) * 0.28; }
    const turn = onward(o, m, z, WHEEL * k); P.set(x, hop + (air > 0 ? Math.max(0, o.y - 1.1) : 0), z); Q.setFromAxisAngle(Y, yaw + air * 2.6).multiply(QB.setFromAxisAngle(Z, tip + air * 1.8 * m.side)).multiply(QB.setFromAxisAngle(X, air * 3.2));
    // the bed on its springs: late, softer, and it shivers
    const late = Math.sin(f.t * 11 + m.seed - 0.9) * wild; QS.copy(Q).multiply(QB.setFromAxisAngle(Z, late * (two ? 0.02 : 0.045) + rest * 0.05)).multiply(QB.setFromAxisAngle(X, (Math.sin(f.t * 14 + m.seed) * 0.028 + shake * 0.006) * wild)); on(B, 0, (Math.abs(late) * 0.035 + shake * 0.008) * wild - Math.abs(rest) * 0.05, 0, k);
    const here = appear(o), haze = 1 - here * (1 - 0.7 * covered(o, f)), n = two ? large : small, i = place(n, B, QS, k); n.color(i, WHITE, 1); dress(n, i, P, f, 0.045 * wild + Math.abs(rest) * 0.12 + (o.state === 'hit' ? 0.2 * Math.exp(-s * 5) : 0), true, haze);
    for (let e = -1; e <= 1; e += 2) {
      if (!two) { on(A, e * 0.8, WHEEL, 0, k); /* upright and parallel: leaning out they looked like arms */ QW.copy(Q).multiply(QB.setFromAxisAngle(Z, Math.sin(f.t * 9 + e) * 0.012)).multiply(QB.setFromAxisAngle(X, turn)); const j = place(wheels, A, QW, k); wheels.color(j, WHITE, 0.62); dress(wheels, j, A, f, 0, true, haze); }
      else for (let d = -1; d <= 1; d += 2) { on(A, e * 0.95, WHEEL, d * 0.82, k); /* broadside: they do not roll, they are dragged and jerk; dark: two pale wheels side by side would look like eyes */ QW.copy(Q).multiply(QB.setFromAxisAngle(Y, Math.PI / 2)).multiply(QB.setFromAxisAngle(X, m.seed + e + Math.sin(f.t * 5 + e) * 0.3 + shake * 0.03)); const j = place(wheels, A, QW, k); wheels.color(j, WHITE, 0.36); dress(wheels, j, A, f, 0, true, haze); }
    }
    const dark = air > 0 ? 0.6 : leaving(o, f, z) * here, up = P.y; kit.shade(x, z, half + 0.12, 0.95 * k, up, dark * 0.8); if (two) kit.shade(x, z - 0.5 * k, half, 0.4 * k, up * 2, dark); else for (let e = -1; e <= 1; e += 2) { kit.shade(x + e * 0.8 * k, z, 0.24 * k, 0.62 * k, up * 2, dark); kit.shade(x + e * 0.8 * k, z, 0.2 * k, 0.34 * k, up * 4, dark); }
    if (far > 0) { A.set(x, 1 * k, z); kit.hush(A, half * 1.5, 1.6, far, f.v.part === 2 ? 0.25 * here : 0.4 * here); }
    if (!over && air === 0 && f.g > 0 && (m.puff += f.g) > 0.09) { m.puff = 0; const e = sway > 0 ? -1 : 1; if (two) dust(kit, x, z - 0.6, half, 2, 0.4, 1.5); else dust(kit, x + e * 0.8 * k, z + 0.3, 0.12, 2, 0.32, 1.5); kit.chips.burst(A.set(x + e * half * 0.9, 0.08, z - 0.3), 1, GRAVEL, 1.3, 1.6, -0.5, 0.05, 0.4, 0, 0.15); }
  };
  return { kinds: ['cart'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
