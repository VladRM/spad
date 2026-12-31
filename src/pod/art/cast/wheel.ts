/**
 * The 'wheel': a sun wheel of bronze with ray teeth has broken loose from some great machine and rolls down its lane, clearly taller than the hero: nobody jumps over that, step aside. Two places = one that fills two lanes, twice his height.
 * Tooth after tooth bites into the slabs: it bobs from tooth to tooth, strikes sparks and throws chips of stone. It comes askew, so that one looks through its spokes (thin and open: seen from its edge it was a yellow drum); it sways like a coin. Bigger and heavier than the rings of the lamps, solid, always rolling. No face, no light (docs/POD.md).
 */
import { Quaternion } from 'three';
import { AMBER, DUST, Ink, rnd, smooth, WHITE, type Tone } from '../../../drum-nou/art/things-ink.ts';
import { V, type Frame, type Kit, type MakeActor, type Thing } from './kit.ts';
import { dress, heavyShape } from './heavy-mat.ts';
import { appear, covered, flying, clang, fountain, GONE, GRAVEL, ground, guarded, inWay, knock, landing, leaving, memory, onward, place, press, shudder, smoke, sparks, strain } from './heavy.ts';

/** Its radius, half its width on the road as it stands askew, how much askew: one lane / two. */
const R = [1.10, 1.70] as const, HALF = [0.82, 1.62] as const, TEETH = [10, 12] as const, THICK = [0.18, 0.36] as const, ASKEW = [0.86, 0.80] as const;
const P = V(), A = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion();
const FAINT: Tone = [DUST[0] * 0.7, DUST[1] * 0.62, DUST[2] * 0.6];
const haze = (kit: Kit, x: number, z: number, size: number) => kit.bits.puff(A.set(x, 0.09, z), rnd(-0.5, 0.5), rnd(0.1, 0.35), rnd(0, 0.8), FAINT, size * rnd(0.7, 1.2), rnd(0.35, 0.5));

const make: MakeActor = async (kit) => {
  const small = await heavyShape(kit, 'gear', 5, true), large = await heavyShape(kit, 'giant', 4, true), minds = memory();
  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f), two = o.places.length > 1 ? 1 : 0, r = R[two], half = HALF[two], air = flying(o), s = o.since, over = o.state === 'passed' || o.state === 'hit'; if (over && s > GONE) return;
    // it shows its side towards the middle of the road; from the middle by chance
    const to = Math.abs(o.x) > 0.3 ? Math.sign(o.x) : m.seed > 3 ? 1 : -1, sway = Math.sin(f.t * 5.2 + m.seed);
    let x = o.x, z = press(o, m, f, r + 4.6, r + 0.4 + guarded(m, f, 0.65), inWay(o, f, half)), hop = landing(kit, o, m, f, half, null, two ? 1.5 : 1.2), yaw = to * ASKEW[two] + sway * 0.05, lean = -sway * 0.055 * (over ? 0 : 1); const push = strain(o, m); if (!over) m.vyaw = yaw; if (push > 0) { /* it grinds on towards him */ if (f.g > 0) m.turn -= push * f.dt * 2.2; x += Math.sin(f.t * 61) * 0.012 * push; }
    if (o.state === 'passed') { // away from him and from the lens: it veers, leans over and is gone, whole, faster than he runs
      if (!m.hit) { m.hit = true; const d = o.x - f.hero.x; if (Math.abs(d) > 0.2) m.side = d > 0 ? 1 : -1; }
      const u = smooth(s, -0.05, 0.25); x += m.side * u * (two ? 3 : 1.9); yaw += m.side * 0.5 * u; lean = -m.side * 0.5 * u; z -= s * s * 26; }
    if (o.state === 'hit') { /* it thuds against him, rears, rolls off to the side wobbling like a coin, and he runs past it */ knock(kit, o, m, f, 1.1, GRAVEL); const go = 1 - Math.exp(-s * 6); z = m.hz + 0.9 * Math.sin(Math.min(1, s / 0.45) * Math.PI / 2) - smooth(s, 0.3, GONE) * 5; x = m.vx + m.side * go * (two ? 3.6 : 2.7); yaw = m.vyaw + m.side * go * 0.9; lean = -m.side * (0.35 * go + 0.18 * Math.sin(s * 17) * Math.exp(-s * 2.5)); hop = Math.abs(Math.sin(s * 9)) * 0.3 * Math.exp(-s * 4) * Math.min(1, s * 20); }
    const ring = shudder(m, f), turn = onward(o, m, z, r) + air * 5, step = 2 * Math.PI / TEETH[two], nth = Math.round(turn / step), up = r * Math.cos(turn - nth * step) * Math.abs(Math.cos(lean)) + THICK[two] * Math.abs(Math.sin(lean)) * 0.9; x += ring * 0.05; yaw += ring * 0.05;
    if (nth !== m.foot) { if (m.foot && air === 0 && f.g > 0 && z > f.hero.z - 1) { sparks(kit, x, 0.06, z - 0.3, two ? 20 : 14, -to, two ? 1.25 : 1); kit.chips.burst(A.set(x, 0.12, z + 0.2), two ? 7 : 5, GRAVEL, 2.8, 3.2, 1, two ? 0.20 : 0.15, 0.6, 0, half * 0.4); } m.foot = nth; }
    P.set(x, up + hop + (air > 0 ? Math.max(0, o.y - 0.85) : 0), z); Q.setFromAxisAngle(Y, yaw + air * 1.4).multiply(QB.setFromAxisAngle(Z, lean + air * 0.8 * m.side)).multiply(QB.setFromAxisAngle(X, turn)); const n = two ? large : small, i = place(n, P, Q, r / (two ? 1.62 : 1.05)); n.color(i, WHITE, 1); const here = appear(o), dark = leaving(o, f, z) * here; dress(n, i, P, f, Math.abs(ring), 1 - here * (1 - 0.25 * covered(o, f)));
    if (air === 0) kit.under.floor(Ink.glow, x, z + r * 0.4, half * 5, r * 3.4, DUST, over ? 0.07 * Math.max(0, 1 - s * 4) : 0.07 * here, 0, 0, 0, 0.055);
    ground(kit, x, z - 0.05, half * 1.4, r * 1.05, Math.max(0, hop) + (air > 0 ? o.y : 0), air > 0 ? 0.6 : dark); 
    if (air === 0 && !over) kit.shade(x, z - r * 0.12, half * 1.1, r * 0.45, 0, dark);
    // dust low at its foot, thrown up behind it
    if (!over && air === 0 && f.g > 0 && (m.puff += f.g) > 0.07) { m.puff = 0; haze(kit, x + rnd(-1, 1) * half * 0.7, z + rnd(0.2, 0.8) * r, 0.2); smoke(kit, x + rnd(-0.5, 0.5) * half, z + r * 0.5, -to, two ? 0.9 : 0.62); }
    // where its teeth have bitten: broken slabs that cool
    if (air === 0 && !over) for (let j = 0, k = Math.ceil(turn / step); j < 5; j++, k++) { const back = (k * step - turn) * r, cool = 1 - back / (5 * step * r); kit.under.floor(Ink.scar, x, z + back, half * 1.5, step * r * 1.05, AMBER, 0.9 * dark * smooth(cool, 0, 0.35), k * 3.7, 0.55 + 0.45 * cool, 1, 0.05); }
    if (air === 0) fountain(kit, x - to * half * 0.35, z - 0.3, -to, f.t, two ? 34 : 26, two ? 1.8 : 1.4, dark * (over ? 1 : 0.55 + 0.45 * Math.cos((turn - nth * step) * Math.PI / step)));
  };
  return { kinds: ['wheel'], draw, onEvent(e, o, f) { if (e.type === 'clank' && o?.kind === 'wheel') clang(kit, o, minds.of(o, f), f, 1.1, 0.7); }, after(f) { minds.sweep(f); }, reset() { minds.clear(); } };
};
export default make;
