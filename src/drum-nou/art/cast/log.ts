/**
 * The 'log': one thick trunk across the whole road, from gutter to gutter, nothing above it: jump. Its top is a little over half a unit high; thick plates of bark, here and there torn off, pale ends with year rings, two hammered hoops, the stumps of its branches.
 * It turns as far as it moves and lies still when the rules let it lie. He jumps, it goes on under the lens (docs/DRUM-NOU.md).
 */
import { Quaternion } from 'three';
import { hash, mix, smooth, WHITE } from '../things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { dress, footing, heavyShape } from './heavy-mat.ts';
import { appear, distant, dust, flying, GONE, knock, landing, leaving, memory, place, press, roll, settling, SPLINT } from './heavy.ts';

/** Always so much thicker than its model; its half thickness then. */
const THICK = 1.15, R = 0.275 * THICK, P = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion();

const make: MakeActor = async (kit) => {
  const body = await heavyShape(kit, 'log', 5, true), foot = footing(body), minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), far = distant(o), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    const rest = settling(m); let z = press(o, m, f, 3, 0.58, o.left < 1.2 && f.v.hero.act !== 'jump' ? 1 - smooth(f.hero.y, 0.1, 0.35) : 0), x = o.x, hop = landing(kit, o, m, f, 2.9, SPLINT, 1.1), yaw = hash(o.id, 3) * 0.03, tilt = rest * 0.035, spin = roll(m, z, R) + Math.sin(f.t * 2.2 + m.seed) * 0.05 + rest * 0.25; if (!over) m.vyaw = yaw;
    const moved = Math.abs(z - m.foot); m.foot = z; if (o.state === 'passed') z -= s * s * 14; if (o.state === 'hit') { /* he stubs his shin: it bounces off ahead of him, skids round to the gutter and is gone behind the kerb */ knock(kit, o, m, f, 0.4, SPLINT); const go = 1 - Math.exp(-s * 4.5), off = smooth(s, 0.08, 0.6); z = m.hz + 5 * go; x = m.vx + m.side * 4.4 * off; yaw = m.vyaw + m.side * 1.35 * smooth(s, 0, 0.5); hop = Math.abs(Math.sin(s * 11)) * 0.32 * Math.exp(-s * 3.5) - 1.1 * smooth(s, 0.5, GONE - 0.05); spin = m.turn + (z - m.hz) / R; }
    if (air > 0) { yaw += air * 1.6; tilt = Math.sin(air * 4) * 0.45; spin += air * 5; } 
    // half of the unevenness only: its stumps press between the stones
    P.set(x, mix(R, foot(spin) * THICK, 0.35) + 0.01 + hop + Math.abs(tilt) * (air > 0 ? 0 : 3) + (air > 0 ? Math.max(0, o.y - 0.35) : 0), z); Q.setFromAxisAngle(Y, yaw).multiply(QB.setFromAxisAngle(Z, tilt)).multiply(QB.setFromAxisAngle(X, spin)); const i = place(body, P, Q, 1, THICK); body.color(i, WHITE, 1); const here = appear(o); dress(body, i, P, f, 0, true, 1 - here);
    const dark = leaving(o, f, z) * here * (o.state === 'hit' ? 1 - smooth(s, 0.3, 0.6) : 1), cx = Math.cos(yaw), cz = -Math.sin(yaw), slim = Math.abs(cx), high = Math.max(0, P.y - R);
    for (let e = -2; e <= 2; e++) { const u = x + e * 1.25 * cx, w = z + e * 1.25 * cz, wide = mix(0.5, 1, slim), deep = mix(2, 1, slim); kit.shade(u, w, 0.95 * wide, 0.5 * deep, high * 1.5, 0.8 * dark); kit.shade(u, w, wide, 0.3 * deep, high * 3, dark); kit.shade(u, w, wide, 0.2 * deep, high * 4, dark); } if (far > 0) { A.set(x, 0.5, z); kit.hush(A, 3.2, 0.8, far, f.v.part === 2 ? 0.2 * here : 0.35 * here); }
    if (!over && air === 0 && moved > 0.01 && f.g > 0 && (m.puff += f.g) > 0.12) { m.puff = 0; dust(kit, x + hash(z, 7) * 2.8, z + 0.1, 0.2, 1, 0.22, 0.5); /* crumbs of bark */ kit.chips.burst(A.set(x + hash(z, 9) * 2.9, 0.45, z - 0.2), 1, SPLINT, 0.9, 1.3, -0.3, 0.05, 0.55, 0, 0.1); }
  };
  return { kinds: ['log'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
