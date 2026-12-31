/**
 * The 'wheel': a great stone wheel with hoops of dull bronze, clearly taller than the hero, has broken loose from some machine and rolls on its edge down its lane: nobody jumps over that, step aside. Two places = one that fills two lanes, twice his height.
 * It comes a little askew, so that one sees its side with the broad spokes and knows what it is; it sways like a coin. Whole and hard, nothing crumbles off it. No face, no light (docs/POD.md).
 */
import { Quaternion } from 'three';
import { DUST, Ink, rnd, smooth, WHITE, type Tone } from '../../../drum-nou/art/things-ink.ts';
import { V, type Frame, type Kit, type MakeActor, type Thing } from './kit.ts';
import { dress, heavyShape } from './heavy-mat.ts';
import { appear, covered, flying, GONE, GRAVEL, ground, guarded, inWay, knock, landing, leaving, memory, onward, place, press, remote, strain } from './heavy.ts';

/** Its radius, half its width on the road as it stands askew, how much askew: one lane / two. */
const R = [1.10, 1.70] as const, HALF = [0.82, 1.62] as const, ASKEW = [0.42, 0.36] as const;
const P = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion();
const FAINT: Tone = [DUST[0] * 0.7, DUST[1] * 0.62, DUST[2] * 0.6];
const haze = (kit: Kit, x: number, z: number, size: number) => kit.bits.puff(A.set(x, 0.09, z), rnd(-0.5, 0.5), rnd(0.1, 0.35), rnd(0, 0.8), FAINT, size * rnd(0.7, 1.2), rnd(0.35, 0.5));

const make: MakeActor = async (kit) => {
  const small = await heavyShape(kit, 'wheel', 5, true), large = await heavyShape(kit, 'giant', 4, true), minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), two = o.places.length > 1 ? 1 : 0, r = R[two], half = HALF[two], far = remote(o), air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    // it shows its side towards the middle of the road; from the middle by chance
    const to = Math.abs(o.x) > 0.3 ? Math.sign(o.x) : m.seed > 3 ? 1 : -1, sway = Math.sin(f.t * 5.2 + m.seed);
    let x = o.x, z = press(o, m, f, r + 4.6, r + 0.4 + guarded(m, f, 0.65), inWay(o, f, half)), hop = landing(kit, o, m, f, half, null, two ? 1.5 : 1.2), yaw = to * ASKEW[two] + sway * 0.05, lean = -sway * 0.055 * (over ? 0 : 1); const push = strain(o, m); if (!over) m.vyaw = yaw; if (push > 0) { /* it grinds on towards him */ if (f.g > 0) m.turn -= push * f.dt * 2.2; x += Math.sin(f.t * 61) * 0.012 * push; }
    if (o.state === 'passed') { // away from him and from the lens: it veers, leans over and is gone, whole, faster than he runs
      if (!m.hit) { m.hit = true; const d = o.x - f.hero.x; if (Math.abs(d) > 0.2) m.side = d > 0 ? 1 : -1; }
      const u = smooth(s, -0.05, 0.25); x += m.side * u * (two ? 3 : 1.9); yaw += m.side * 0.5 * u; lean = -m.side * 0.5 * u; z -= s * s * 26; }
    if (o.state === 'hit') { /* it thuds against him, rears, rolls off to the side wobbling like a coin, and he runs past it */ knock(kit, o, m, f, 1.1, GRAVEL); const go = 1 - Math.exp(-s * 6); z = m.hz + 0.9 * Math.sin(Math.min(1, s / 0.45) * Math.PI / 2) - smooth(s, 0.3, GONE) * 5; x = m.vx + m.side * go * (two ? 3.6 : 2.7); yaw = m.vyaw + m.side * go * 0.9; lean = -m.side * (0.35 * go + 0.18 * Math.sin(s * 17) * Math.exp(-s * 2.5)); hop = Math.abs(Math.sin(s * 9)) * 0.3 * Math.exp(-s * 4) * Math.min(1, s * 20); }
    const turn = onward(o, m, z, r) + air * 5, up = r * Math.abs(Math.cos(lean)) + 0.52 * (two ? 1.95 : 1) * Math.abs(Math.sin(lean)) * 0.9;
    P.set(x, up + hop + (air > 0 ? Math.max(0, o.y - 0.85) : 0), z); Q.setFromAxisAngle(Y, yaw + air * 1.4).multiply(QB.setFromAxisAngle(Z, lean + air * 0.8 * m.side)).multiply(QB.setFromAxisAngle(X, turn)); const n = two ? large : small, i = place(n, P, Q, r / (two ? 1.62 : 1.05)); n.color(i, WHITE, 1); const here = appear(o), dark = leaving(o, f, z) * here; dress(n, i, P, f, 0, 1 - here * (1 - 0.7 * covered(o, f)));
    if (air === 0) kit.under.floor(Ink.glow, x, z + r * 0.4, half * 5, r * 3.4, DUST, over ? 0.07 * Math.max(0, 1 - s * 4) : 0.07 * here, 0, 0, 0, 0.055);
    ground(kit, x, z - 0.05, half * 1.12, r * 0.92, Math.max(0, hop) + (air > 0 ? o.y : 0), air > 0 ? 0.6 : dark); if (far > 0) { A.set(x, r, z); kit.hush(A, half * 1.3, r * 1.3, far, 0.28 * here); }
    if (air === 0 && !over) kit.shade(x, z - r * 0.12, half * 1.1, r * 0.45, 0, dark);
    // dust low at its foot, thrown up behind it
    if (!over && air === 0 && f.g > 0 && (m.puff += f.g) > 0.07) { m.puff = 0; haze(kit, x + rnd(-1, 1) * half * 0.7, z + rnd(0.2, 0.8) * r, 0.2); }
  };
  return { kinds: ['wheel'], draw, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
