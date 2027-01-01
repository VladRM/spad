/**
 * The 'beam' (the name of the rules): one very thick tree trunk that hangs level across the whole street on two thick knotted ropes, half peeled, its ends broken off in splinters, at the height of his head: duck. Open sky above it, nothing at all below.
 * From the camera a bar at his head's height lies over the paving and looks low; so far away it hangs higher, against the end of the street, and sinks to its true height (1.27) 0.7 s before the touch.
 * Its soft shadow lies on the ground well apart from it. Thrown, it falls on its ropes from above. No face, no light (docs/DRUM-NOU.md).
 */
import { Quaternion } from 'three';
import { clamp, DUST, hash, mix, rnd, smooth, WHITE } from '../things-ink.ts';
import { V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { dress, heavyShape } from './heavy-mat.ts';
import { appear, flying, GONE, knock, leaving, memory, press, settling, SPLINT } from './heavy.ts';

/** Its underside; so high above it the ropes are tied. y = 0 of the model is its underside. */
const UNDER = 1.27, HIGH = 11, /** how thick, the same all the way; upwards only, its underside stays where the rules have it */ THICK = 1.15;
const P = V(), A = V(), X = V(1, 0, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion();
/** So much higher it hangs `left` seconds before the touch: 0.4 at 1.3 s, 0.8 at 2 s. */
const lift = (left: number) => { const u = Math.max(0, left - 0.7); return Math.min(1.05, u * u / (u + 0.12) * 0.8 + 0.03 * smooth(u, 0, 0.3)); };

/** The fall on its ropes, `u` 0 at the start .. 1 when it must hang still: down, two short bounces. */
const fall = (u: number) => u < 0.62 ? 6 * (1 - (u / 0.62) ** 2) : u < 0.86 ? 0.35 * Math.sin((u - 0.62) / 0.24 * Math.PI) : 0.08 * Math.sin(Math.min(1, (u - 0.86) / 0.14) * Math.PI);

const make: MakeActor = async (kit) => {
  const body = await heavyShape(kit, 'trunk', 4, true), minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    // thrown: the rules bring it from the thief; it is seen where it will hang
    const rest = f.hero.z + Math.max(0, o.left) * f.speed; if (air > 0 && m.puff === 0) { m.puff = 1; m.z0 = rest; } const place = air > 0 ? mix(o.z, m.z0, smooth(air, 0, 0.3)) : press(o, m, f, 2.6, 0.55, o.left < 1.2 && f.v.hero.act !== 'duck' ? 1 : 0);
    // it swings on its ropes, less and less; still when he is there
    const calm = over ? 0 : smooth(o.left, 0.4, 1.4), t = f.t * 2.1 + m.seed, a = Math.sin(t) * 0.021 * calm + settling(m) * 0.012; if (air === 0 && !over) { if (m.landed < 0) m.landed = 0; else m.landed += f.g; }
    // the ropes stay tied where they are: it swings below that point and leans with them; one side a little later than the other
    const here = appear(o); let up = over ? 0 : lift(o.left) + (air > 0 ? fall(1 - air) : 7 * (1 - here) ** 1.5), z = place - Math.sin(a) * HIGH, lean = a, tilt = Math.sin(f.t * 1.5 + m.seed) * 0.009 * calm + settling(m) * 0.012;
    // who squatted early may stand again already: it gives way more
    if (o.state === 'passed') up = Math.max(m.hz, m.hz = f.v.hero.act === 'duck' ? 0.3 : 0.6) * smooth(s, -0.02, 0.09);
    if (o.state === 'hit') { knock(kit, o, m, f, 1.3, SPLINT); const go = 1 - Math.exp(-s * 9); up = 5.5 * go * smooth(s, 0, 0.55); z += 1.8 * go; lean = -0.12 * go; tilt = Math.sin(s * 24) * 0.05 * Math.exp(-s * 5); }
    P.set(0, UNDER + up, z); Q.setFromAxisAngle(Z, tilt).multiply(QB.setFromAxisAngle(X, lean)); const i = body.put(P, Q, 1, THICK); body.color(i, WHITE, 1); dress(body, i, P, f, 0, false, 1 - smooth(here, 0, 0.6));
    // where the ropes bite, dust and crumbs of bark trickle down at the end of every swing
    if (!over && f.g > 0 && (m.foot += f.g * (air > 0 ? 3 : 0.4 + 0.6 * Math.abs(Math.sin(t)))) > 0.11) { m.foot = 0; const e = hash(f.t, 2) > 0 ? 1 : -1, x = e * (2.35 + rnd(-0.3, 0.3)); kit.bits.puff(A.set(x, P.y, z), 0, -0.7, 0, DUST, 0.13, 0.5); kit.chips.burst(A, 1, SPLINT, 0.3, -0.2, 0, 0.04, 0.55, 0, 0.12); }
    // its shadow on the paving: soft, dark, apart from it, swings with it; the road before and behind it lies open
    for (let e = -4; e <= 4; e++) kit.shade(e * 0.7, z, 1.2, 0.95, 0, 0.36 * clamp(1 - air * 0.6) * (over ? 1 - smooth(s, 0, 0.4) : here) * leaving(o, f, z));
  };
  return { kinds: ['beam'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
