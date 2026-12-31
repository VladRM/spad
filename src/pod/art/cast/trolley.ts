/**
 * The 'trolley': a golden sun dish has been torn off its mount and spins down its lane like a top, taller than the hero: step aside. Two places = two of them side by side.
 * It stands on its bronze foot, leans over, wobbles and swings round; the foot scrapes a fountain of sparks from the slabs. One of its panels is torn: so one sees it spin. No face, no light (docs/POD.md).
 */
import { Quaternion } from 'three';
import { AMBER, clamp, GOLD, Ink, NIGHT, smooth, WHITE } from '../../../drum-nou/art/things-ink.ts';
import { ROLL } from '../../tuning.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { dress, heavyShape } from './heavy-mat.ts';
import { appear, clang, covered, flying, fountain, GONE, GRAVEL, ground, guarded, inWay, knock, landing, leaving, memory, press, SCRAP, settling, shudder, smoke, sparks } from './heavy.ts';

/** So far up its axis is the middle of its weight: that point keeps to the lane, foot and rim swing round it. Half its width; how far apart two of them are. */
/* how far it leans over, so that its bright face looks at him */ const LEAN = 0.72, MIDDLE = 1.12, FOOT = 0.24, HALF = [0.92, 1.8] as const, APART = 0.98, CUT = new Float32Array(27), P = V(), A = V(), C = V(), D = V(), U = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Q = new Quaternion(), QB = new Quaternion();

const make: MakeActor = async (kit) => {
  const dish = await heavyShape(kit, 'dish', 6, true), minds = memory();
  /** The line its foot has cut into the slabs in the last second, still hot where it is now: worked out backwards from its swing. */
  const scratch = (x: number, z: number, t: number, side: number, k: number) => {
    for (let j = 0; j < 9; j++) { const ago = j * 0.13, turn = side * (0.5 + 0.4 * Math.sin(t - ago * 3.1)), s = MIDDLE * Math.sin(LEAN); CUT[j * 3] = x + s * Math.sin(turn); CUT[j * 3 + 1] = 0.045; CUT[j * 3 + 2] = z + s * Math.cos(turn) + ROLL * ago; }
    kit.under.line(CUT, 9, 0.16, 0.10, NIGHT, 0.85 * k, 0, 0.3, 1, 0); kit.under.line(CUT, 7, 0.075, 0.02, AMBER, k, 0.5, 0.8, 0, 0);
  };
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), two = o.places.length > 1, half = HALF[two ? 1 : 0], air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    let x = o.x, z = press(o, m, f, 5, 1.2 + guarded(m, f, 0.55), inWay(o, f, half)), hop = landing(kit, o, m, f, half, GRAVEL, 1.1), wild = 1; const ring = shudder(m, f), rest = settling(m); x += ring * 0.05;
    if (o.state === 'passed') { if (s < 0.1) m.side = o.x >= f.hero.x ? 1 : -1; x += m.side * (two ? 2 : 1.3) * smooth(s, -0.05, 0.3); z -= s * s * 22; }
    if (o.state === 'hit') { /* it bounces off him, reels away to the side, nearly over */ knock(kit, o, m, f, 1.1, SCRAP); if (s < 0.05 && f.g > 0) sparks(kit, m.vx, 1.1, m.hz - 0.8, 8, m.side, 1.3); const go = 1 - Math.exp(-s * 5); z = m.hz + 0.9 * Math.sin(Math.min(1, s / 0.45) * Math.PI / 2) - smooth(s, 0.3, GONE) * 5; x = m.vx + m.side * go * (two ? 3.4 : 2.6); wild = 1 + 1.1 * Math.sin(clamp(s / 0.6) * Math.PI); hop = Math.sin(clamp(s / 0.35) * Math.PI) * 0.28; }
    m.turn += f.g * (15 + air * 6); const here = appear(o), haze = 1 - here * (1 - 0.25 * covered(o, f)), up = hop + (air > 0 ? Math.max(0, o.y - 1.1) : 0), dark = air > 0 ? 0.6 : leaving(o, f, z) * here;
    for (let e = two ? -1 : 0; e <= 1; e += 2) {
      // it leans towards the hero and to one side, so that he sees into the bowl and sees the foot too, and swings round; two of them lean together and never touch
      const t = f.t * 3.1 + m.seed, lean = (LEAN + 0.10 * Math.sin(t * 1.7) + rest * 0.12) * wild + ring * 0.06, to = (two ? 0.4 * Math.sin(t) : (m.seed > 3 ? 1 : -1) * (0.5 + 0.4 * Math.sin(t))) * wild + air * 2.5; Q.setFromAxisAngle(Y, to).multiply(QB.setFromAxisAngle(X, -lean)); if (air > 0) Q.multiply(QB.setFromAxisAngle(X, air * 3.4));
      U.set(0, 1, 0).applyQuaternion(Q); C.set(x + e * APART, up, z); P.copy(C); P.x -= U.x * MIDDLE; P.z -= U.z * MIDDLE; P.y += FOOT * Math.sin(Math.min(1.5, lean)) * 0.9; if (air > 0) { P.copy(C).addScaledVector(U, -MIDDLE); P.y += MIDDLE; } D.copy(P);
      Q.multiply(QB.setFromAxisAngle(Y, (e || 1) * m.turn)); const i = dish.put(P, Q, 1); dish.color(i, WHITE, 1); dress(dish, i, C, f, Math.abs(ring), haze);
      // two thin streaks of light run with the rim
      if (air === 0) { A.copy(D).addScaledVector(U, 1.56); QB.setFromAxisAngle(Y, to).multiply(Q.setFromAxisAngle(X, -lean)); for (let j = 0; j < 2; j++) { const w = 1.12 + j * 0.14; kit.over.quad(Ink.ring, A, P.set(w, 0, 0).applyQuaternion(QB), C.set(0, 0, w).applyQuaternion(QB), GOLD, 0.62 * dark, 0.018, 0); } }
      if (!over && air === 0 && f.g > 0 && (e <= 0 || m.puff === 0)) { m.puff += f.g; if (m.puff > 0.035) { m.puff = 0; m.foot++; if (m.foot % 2 === 0) smoke(kit, D.x, D.z + 0.35, D.x > x ? 0.9 : -0.9, 0.62); if (e < 0 && m.foot % 2) smoke(kit, D.x + 2 * APART, D.z + 0.35, 0.7, 0.5); } }
      if (air === 0 && !over) scratch(x + e * APART, z, t, m.seed > 3 ? 1 : -1, dark);
      if (air === 0) fountain(kit, D.x, D.z - 0.28, D.x > x + e * APART ? 0.9 : -0.9, f.t, two ? 24 : 46, 1.85, dark, e + 2);
      if (two) ground(kit, x + e * APART, z - 0.1, 1.15, 1.1, up, dark);
    }
    if (!two) ground(kit, x, z - 0.1, 1.3, 1.15, up, dark);
  };
  return { kinds: ['trolley'], draw, onEvent(e, o, f) { if (e.type === 'clank' && o?.kind === 'trolley') clang(kit, o, minds.of(o, f), f, 1.1, 0.8); }, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
