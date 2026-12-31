/**
 * The 'column': a fluted column across the whole road, from balustrade to balustrade, nothing above it: jump. Its top is a little over half a unit high; pale stone, a square head with a band of dull bronze at one end, the other end broken.
 * When it is first seen it is just toppling over from its side of the bridge: one crash far ahead, one small bounce, dust, and there it lies. He jumps, it goes on under the lens (docs/POD.md).
 */
import { Quaternion } from 'three';
import { hash, mix, smooth, WHITE } from '../../../drum-nou/art/things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { dress, heavyShape } from './heavy-mat.ts';
import { distant, dust, flying, GONE, GRAVEL, knock, landing, leaving, memory, place, press, settling } from './heavy.ts';

/** Half its thickness; half its length; the seconds of its fall and of the bounce after it. */
const R = 0.335, LONG = 2.95, FALL = 0.62, BOUNCE = 0.24, P = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion();

const make: MakeActor = async (kit) => {
  const body = await heavyShape(kit, 'column', 5, true), minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), far = distant(o), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    const rest = settling(m), side = o.id % 2 ? 1 : -1; let z = press(o, m, f, 3, 0.62, o.left < 1.2 && f.v.hero.act !== 'jump' ? 1 - smooth(f.hero.y, 0.1, 0.35) : 0), x = o.x, hop = landing(kit, o, m, f, 2.9, GRAVEL, 1.1), yaw = hash(o.id, 3) * 0.05, tilt = rest * 0.035, spin = m.seed + rest * 0.25; if (!over) m.vyaw = yaw;
    // the fall: it stands at its side of the bridge, tips, and lies. `up` = the angle from the ground
    let up = 0; if (!over && !o.thrown && o.state === 'coming' && s < FALL + BOUNCE) { up = s < FALL ? 1.42 * (1 - (s / FALL) ** 2.2) : 0.07 * Math.sin((s - FALL) / BOUNCE * Math.PI); if (s >= FALL && !m.falling) { m.falling = true; dust(kit, o.x, z, 2.9, 14, 0.55); kit.chips.burst(A.set(o.x, 0.3, z), 10, GRAVEL, 3.2, 3, 0, 0.12, 0.8, 0, 1.6); } }
    if (o.state === 'passed') z -= s * s * 14; if (o.state === 'hit') { /* he stubs his shin: it bounces off ahead of him, skids round to the edge and is gone over it */ knock(kit, o, m, f, 0.4, GRAVEL); const go = 1 - Math.exp(-s * 4.5), off = smooth(s, 0.08, 0.6); z = m.hz + 5 * go; x = m.vx + m.side * 4.4 * off; yaw = m.vyaw + m.side * 1.35 * smooth(s, 0, 0.5); hop = Math.abs(Math.sin(s * 11)) * 0.32 * Math.exp(-s * 3.5) - 1.1 * smooth(s, 0.5, GONE - 0.05); spin += (z - m.hz) / R; }
    if (air > 0) { yaw += air * 1.6; tilt = Math.sin(air * 4) * 0.45; spin += air * 5; }
    P.set(x, R + 0.01 + hop + Math.abs(tilt) * (air > 0 ? 0 : 3) + (air > 0 ? Math.max(0, o.y - 0.35) : 0), z); if (up > 0) { P.x = side * (LONG + 0.1 - LONG * Math.cos(up)); P.y += LONG * Math.sin(up); }
    // its square head lies at the side where it stood no longer: at the far end of the fall
    Q.setFromAxisAngle(Y, yaw).multiply(QB.setFromAxisAngle(Z, tilt - side * up)); if (side > 0) Q.multiply(QB.setFromAxisAngle(Y, Math.PI)); Q.multiply(QB.setFromAxisAngle(X, air > 0 || o.state === 'hit' ? spin : 0)); const i = place(body, P, Q, 1); body.color(i, WHITE, 1); const here = o.state === 'coming' && !o.thrown ? smooth(s, -0.02, 0.12) : 1; dress(body, i, P, f, 0, 1 - here);
    const dark = leaving(o, f, z) * here * (o.state === 'hit' ? 1 - smooth(s, 0.3, 0.6) : 1) * (1 - smooth(up, 0.1, 0.9)), cx = Math.cos(yaw), cz = -Math.sin(yaw), slim = Math.abs(cx), high = Math.max(0, P.y - R);
    for (let e = -2; e <= 2; e++) { const u = x + e * 1.25 * cx, w = z + e * 1.25 * cz, wide = mix(0.5, 1, slim), deep = mix(2, 1, slim); kit.shade(u, w, 0.95 * wide, 0.55 * deep, high * 1.5, 0.8 * dark); kit.shade(u, w, wide, 0.32 * deep, high * 3, dark); kit.shade(u, w, wide, 0.2 * deep, high * 4, dark); } if (far > 0) { A.set(x, 0.5, z); kit.hush(A, 3.2, 0.8, far, 0.25 * here); }
  };
  return { kinds: ['column'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
