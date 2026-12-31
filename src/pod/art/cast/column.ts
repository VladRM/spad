/**
 * The 'column': a fallen spire across the whole road, from balustrade to balustrade, low, nothing above it: jump. A pale trunk with eight sides, far lighter than the road (dark it sank into it), its capital, golden bands, a golden point; its foot is broken off.
 * It comes rolling: far away it still leaps, every bounce shakes dust and stones loose; the last second it only rolls, heavy and low, so that its height is clear. The way it rolls ends at the touch: there it is exactly where the rules have it. He jumps, it goes on under the lens (docs/POD.md).
 */
import { Quaternion } from 'three';
import { AMBER, hash, Ink, mix, rnd, smooth, WHITE } from '../../../drum-nou/art/things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { dress, heavyShape } from './heavy-mat.ts';
import { appear, clang, dust, flying, fountain, GONE, GRAVEL, knock, landing, leaving, memory, place, press, settling, shudder, smoke, sparks } from './heavy.ts';

/** Half its thickness at the bands; how fast it rolls towards him, units/s; seconds between two bounces. */
const R = 0.345, RUN = 2, LEAP = 0.44, P = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion();

const make: MakeActor = async (kit) => {
  const body = await heavyShape(kit, 'spire', 5, true), minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    const rest = settling(m), ring = shudder(m, f), left = Math.max(0, o.left), here = appear(o); let z = press(o, m, f, 3, 0.62, o.left < 1.2 && f.v.hero.act !== 'jump' ? 1 - smooth(f.hero.y, 0.1, 0.35) : 0), x = o.x + ring * 0.04, hop = landing(kit, o, m, f, 2.9, GRAVEL, 1.1), yaw = hash(o.id, 3) * 0.05, tilt = rest * 0.035 + ring * 0.012; if (!over) m.vyaw = yaw;
    // the way it still has to roll; what was thrown lies where it fell and only rocks
    if (!o.thrown && !over) {
      z += RUN * left; const leap = smooth(left, 0.95, 1.7), n = Math.floor(left / LEAP); hop = 0.42 * leap * Math.abs(Math.sin(left / LEAP * Math.PI)); tilt += 0.05 * leap * Math.sin(left * 5 + m.seed); yaw += 0.10 * leap * Math.sin(left * 3.1 + m.seed);
      if (n !== m.foot) { if (m.foot && left > 0.85 && f.g > 0) { dust(kit, x, z, 2.9, 12, 0.5); kit.chips.burst(A.set(x, 0.25, z), 8, GRAVEL, 2.8, 3, 0, 0.12, 0.7, 0, 1.8); for (const e of [-2.4, 1]) sparks(kit, x + e, 0.06, z - 0.2, 6, Math.sign(e)); } m.foot = n; }
      if (f.g > 0 && (m.puff += f.g) > 0.04) { m.puff = 0; smoke(kit, x + rnd(-2.6, 2.6), z + 0.4, 0, 0.46); }
      const low = here * (1 - smooth(hop, 0.03, 0.12)); fountain(kit, x - 2.3, z - 0.3, -0.7, f.t, 20, 1.3, low, 1); fountain(kit, x + 1.7, z - 0.3, 0.7, f.t, 20, 1.3, low, 2);
      // the sparks light the slabs under it: it lies dark-edged on a warm strip
      kit.under.floor(Ink.glow, x, z - 0.35, 7.4, 2.6, AMBER, 0.42 * low, 0.1, 0, 0, 0.064);
    }
    if (o.state === 'passed') z -= s * s * 14 + (o.thrown ? 0 : RUN * s);
    if (o.state === 'hit') { /* he stubs his shin: it bounces off ahead of him, skids round to the edge and is gone over it */ knock(kit, o, m, f, 0.4, GRAVEL); const go = 1 - Math.exp(-s * 4.5), off = smooth(s, 0.08, 0.6); z = m.hz + 5 * go; x = m.vx + m.side * 4.4 * off; yaw = m.vyaw + m.side * 1.35 * smooth(s, 0, 0.5); hop = Math.abs(Math.sin(s * 11)) * 0.32 * Math.exp(-s * 3.5) - 1.1 * smooth(s, 0.5, GONE - 0.05); }
    if (air > 0) { yaw += air * 1.6; tilt = Math.sin(air * 4) * 0.45; }
    // it turns as far as it has come; a side of the eight that lies flat holds it a moment
    if (f.g > 0) m.turn += (z - m.was) / R; m.was = z; const spin = m.turn + rest * 0.25 + air * 5; hop += 0.018 * Math.abs(Math.sin(spin * 4)) * (over ? 0 : 1);
    P.set(x, R + hop + Math.abs(tilt) * (air > 0 ? 0 : 2.6) + (air > 0 ? Math.max(0, o.y - 0.35) : 0), z); Q.setFromAxisAngle(Y, yaw).multiply(QB.setFromAxisAngle(Z, tilt)); if (o.id % 2) Q.multiply(QB.setFromAxisAngle(Y, Math.PI)).multiply(QB.setFromAxisAngle(X, -spin)); else Q.multiply(QB.setFromAxisAngle(X, spin));
    const i = place(body, P, Q, 1); body.color(i, WHITE, 1); dress(body, i, P, f, Math.abs(ring), 1 - here);
    const dark = leaving(o, f, z) * here * (o.state === 'hit' ? 1 - smooth(s, 0.3, 0.6) : 1), cx = Math.cos(yaw), cz = -Math.sin(yaw), slim = Math.abs(cx), high = Math.max(0, P.y - R);
    for (let e = -2; e <= 2; e++) { const u = x + e * 1.25 * cx, w = z + e * 1.25 * cz, wide = mix(0.5, 1, slim), deep = mix(2, 1, slim); kit.shade(u, w, 0.95 * wide, 0.55 * deep, high * 1.5, 0.8 * dark); kit.shade(u, w, wide, 0.32 * deep, high * 3, dark); kit.shade(u, w, wide, 0.2 * deep, high * 4, dark); }
    if (o.thrown && !over && air === 0 && f.g > 0 && (m.puff += f.g) > 0.12) { m.puff = 0; dust(kit, x + rnd(-1, 1), z, 1.5, 1, 0.25); }
  };
  return { kinds: ['column'], draw, onEvent(e, o, f) { if (e.type === 'clank' && o?.kind === 'column') clang(kit, o, minds.of(o, f), f, 0.45, 2.6); }, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
