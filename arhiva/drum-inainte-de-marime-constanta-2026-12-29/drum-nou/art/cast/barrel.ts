/**
 * The 'barrel' (the name of the rules): a GIANT round boulder, clearly taller than the hero, that rolls down its lane: nobody jumps over that, step aside. Two places = one that fills two lanes, twice his height.
 * Big chipped planes, a little moss, no cracks and nothing that crumbles off it: it must never look breakable. It rolls on its own corners: it tips over each of them and falls on the next plane with a small thud, a breath of dust at its foot. No face, no light (docs/DRUM-NOU.md).
 */
import { Quaternion } from 'three';
import { DUST, Ink, mix, rnd, smooth, WHITE, type Tone } from '../things-ink.ts';
import { V, type Frame, type Kit, type MakeActor, type Thing } from './kit.ts';
import { dress, footing, heavyShape } from './heavy-mat.ts';
import { appear, flying, GONE, GRAVEL, ground, grown, guarded, heaved, inWay, knock, landing, leaving, memory, onward, place, press, strain } from './heavy.ts';

/** Its radius as it rolls, half its width: one lane / two. */
const R = [1.05, 1.5] as const, HALF = [0.98, 1.55] as const;
const P = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion();

/** Faint dust that stays at the ground. */
const FAINT: Tone = [DUST[0] * 0.5, DUST[1] * 0.5, DUST[2] * 0.55];
const haze = (kit: Kit, x: number, z: number, size: number) => kit.bits.puff(A.set(x, 0.07, z), rnd(-0.4, 0.4), rnd(0.05, 0.2), rnd(-0.3, 0.3), FAINT, size * rnd(0.7, 1.2), rnd(0.3, 0.45));

const make: MakeActor = async (kit) => {
  const small = await heavyShape(kit, 'boulder', 5, true), large = await heavyShape(kit, 'giant', 4, true), feet = [footing(small), footing(large)], minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), two = o.places.length > 1 ? 1 : 0, r = R[two], half = HALF[two], /* one lane: from afar well above his head, and it keeps its bulk until it is near */ far = two ? grown(o) : flying(o) || o.state === 'coming' || o.state === 'near' ? smooth(o.left, 0.35, 1.5) : 0, k = mix(1, two ? 1.08 : 1.61, far), wide = mix(1, two ? 1.06 : 1.42, far), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    let x = o.x, z = press(o, m, f, r + 4.6, r + 0.4 + guarded(m, f, 0.65), inWay(o, f, half)), hop = landing(kit, o, m, f, half, null, two ? 1.5 : 1.2), yaw = Math.sin(z * 0.5 + m.seed) * 0.08, size = heaved(air), lean = 0; const push = strain(o, m); if (!over) m.vyaw = yaw; if (push > 0) { /* it grinds on towards him */ if (f.g > 0) m.turn -= push * f.dt * 2.2; x += Math.sin(f.t * 61) * 0.012 * push; }
    if (o.state === 'passed') { // away from him and from the lens: it veers, tips over the kerb and is gone, whole, faster than he runs
      if (!m.hit) { m.hit = true; const d = o.x - f.hero.x; if (Math.abs(d) > 0.2) m.side = d > 0 ? 1 : -1; }
      const u = smooth(s, -0.05, 0.2); x += m.side * u * (two ? 3.4 : 2.3); yaw += m.side * 0.6 * u; lean = -m.side * 0.7 * u; hop -= u * (two ? 0.9 : 0.35); z -= s * s * 26; }
    if (o.state === 'hit') { /* it thuds against him, gives way a little, rolls off to the side, and he runs past it */ knock(kit, o, m, f, 1.1, GRAVEL); const go = 1 - Math.exp(-s * 6); z = m.hz + 0.9 * Math.sin(Math.min(1, s / 0.45) * Math.PI / 2) - smooth(s, 0.3, GONE) * 5; x = m.vx + m.side * go * (two ? 3.5 : 2.6); yaw = m.vyaw + m.side * go * 0.7; hop = Math.abs(Math.sin(s * 9)) * 0.3 * Math.exp(-s * 4) * Math.min(1, s * 20); }
    
    const turn = onward(o, m, z, r * k * size * (two ? 1.12 : 1.3)) + air * 5, stand = feet[two](turn), drop = (stand - m.foot) / Math.max(1e-3, f.g); m.foot = stand;
    // it has fallen from a corner on the next plane
    const thud = !over && air === 0 && f.g > 0 && m.falling && drop > 0; if (f.g > 0) m.falling = drop < -0.25;
    P.set(x, stand * k * size + hop + (air > 0 ? Math.max(0, o.y - 0.85) : 0), z); Q.setFromAxisAngle(Y, yaw + air * 1.4).multiply(QB.setFromAxisAngle(Z, lean + air * 0.8 * m.side)).multiply(QB.setFromAxisAngle(X, turn)); const n = two ? large : small, i = place(n, P, Q, size * wide, size * k); n.color(i, WHITE, 1); const here = appear(o), dark = leaving(o, f, z) * here; dress(n, i, P, f, 0, true, 1 - here);
    if (air === 0) kit.under.floor(Ink.glow, x, z + r * 0.4, half * wide * 5, r * k * 3.4, DUST, over ? 0.07 * Math.max(0, 1 - s * 4) : 0.07 * here, 0, 0, 0, 0.055);
    ground(kit, x, z - 0.05, half * 1.12 * size, r * 0.92 * size, Math.max(0, hop) + (air > 0 ? o.y : 0), air > 0 ? 0.6 : dark); if (far > 0) { A.set(x, r * k, z); kit.hush(A, half * 1.3, r * 1.3, far, f.v.part === 2 ? 0.25 * here : 0.4 * here); }
    if (air === 0 && !over) { kit.shade(x, z - r * 0.12, half * 1.15 * wide, r * 0.5 * k, 0, dark); kit.shade(x, z - r * 0.1, half * 0.9 * wide, r * 0.32 * k, 0, dark); }
    // whole and hard: nothing breaks off it while it comes (loose chips said "it crumbles, smash it"), only a breath of dust low on the stones
    if (thud) for (let i = -1; i <= 1; i++) haze(kit, x + i * half * 0.7, z - r * 0.25, 0.13);
    if (!over && air === 0 && f.g > 0 && (m.puff += f.g) > 0.09) { m.puff = 0; haze(kit, x + rnd(-1, 1) * half * wide, z + rnd(-0.6, 0.2) * r, 0.14); }
  };
  return { kinds: ['barrel'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
