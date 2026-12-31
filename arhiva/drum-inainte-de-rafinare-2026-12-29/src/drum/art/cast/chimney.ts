/**
 * The 'chimney' (blender/cast_street.py): lightning hits something on a ledge beside the road, it smokes, leans, falls and lands at k = LAND, and lies in its lane as a heavy lump: step round it.
 * Three of them by id (chimney pots, turret with weathercock, street clock); two places = the long chimney of a works, across both lanes. `twist`: a ball of scrap rolls into its back and heaps up there.
 */
import { LAND } from '../../types.ts';
import { clamp, DUST, hash, mix, PALE, rnd, smooth, VIOLET, WHITE, type Tone } from '../things-ink.ts';
import { Memory, V, type MakeActor, type Thing } from './kit.ts';
import { Color, Quaternion } from 'three';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const PERCH = 4.5, BASE = 4.4, WALL = 5.3, LEAN = 0.05, TIP = 0.3, SMASH = 0.7, LONG = 1.6, THICK = 0.64, /** the short ones lie there so much larger: they must show beside him */ BIG = 1.18, SMOKE = tone('#B9AEDB');
const DIRT: readonly Tone[] = [tone('#D0704C'), tone('#8FB8B4'), tone('#C9A066')], HEAP = [[-0.6, 0.34, 0.1, 0.44], [0.62, 0.3, 0.3, 0.4], [0.1, 1.62, 0.35, 0.36], [-0.25, 0.3, -0.6, 0.34]];
const P = V(), C = V(), A = V(), B = V(), Q = new Quaternion(), QB = new Quaternion(), Z = V(0, 0, 1), Y = V(0, 1, 0), X = V(1, 0, 0);
interface Own { t0: number; early: boolean; down: number; hit: number; smashed: boolean; out: number; puff: number; crumb: number; spin: number }

const make: MakeActor = async (kit) => {
  const model = await kit.load('drum/cast-street'), shape = (n: string, max: number, shadow = false) => kit.shape(model, n, max, shadow);
  const stacks = [shape('brick', 4, true), shape('turret', 4, true), shape('clock', 4, true)], long = shape('long', 3, true), cock = shape('cock', 4), perch = shape('perch', 5), rubble = shape('rubble', 5), junk = shape('junk', 24, true);
  const memory = new Memory<Own>(() => ({ t0: 0, early: true, down: -1, hit: -1, smashed: false, out: 0, puff: 0, crumb: 0, spin: 0 }), (m, o, f) => { m.t0 = f.t; m.early = o.k < 0.15; m.down = o.k > LAND + 0.1 ? f.t - 9 : -1; m.hit = -1; m.out = 0; m.smashed = !!o.twist && o.k > SMASH + 0.05; m.puff = m.crumb = m.spin = 0; });
  const dust = (x: number, y: number, z: number, n: number, wide: number) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(-0.3, 0.3); A.set(x + Math.cos(a) * wide * 0.6, y, z + Math.sin(a) * wide * 0.4); kit.bits.puff(A, Math.cos(a) * rnd(1.5, 3.2), rnd(0.2, 1), Math.sin(a) * rnd(1, 2.4), DUST, rnd(0.3, 0.55), rnd(0.45, 0.8)); } };

  const draw = (o: Thing, f: Parameters<Awaited<ReturnType<MakeActor>>['draw']>[1]) => {
    const m = memory.of(o, f), two = o.places.length > 1, kind = two ? 3 : o.id % 3, age = f.t - m.t0, k = o.k;
    const s = o.x > 0.5 ? 1 : o.x < -0.5 ? -1 : o.group % 2 ? 1 : -1, half = two ? LONG : [0.72, 0.66, 0.72][kind], rest = two ? THICK : half * BIG, bx = s * BASE, dirt = DIRT[two ? 0 : kind], many = two ? long : stacks[kind];
    // ── the ledge it stood on stays on the house
    let i = perch.put(P.set(s * WALL, PERCH, o.z), Q.setFromAxisAngle(Y, s > 0 ? 0 : Math.PI));
    // ── where it is: standing, creaking over the edge, falling, lying
    const lean = smooth((k - LEAN) / (TIP - LEAN)), creak = lean * (1 - lean) * Math.sin(f.t * 34) * 0.12, a = 0.5 * lean * lean + creak, u = clamp((k - TIP) / (LAND - TIP));
    // leaning: about the road side edge of its foot (e = how far that edge is from its middle)
    // (drawn larger while it is up there and far away, its own size once it is down in front of him)
    const g = mix(two ? 1.25 : 1.8, two ? 1 : BIG, u), tallness = half * g, e = (two ? 0.6 : 0.55) * g; let th = s * a; C.set(bx - s * e + s * e * Math.cos(th) - tallness * Math.sin(th), PERCH + s * e * Math.sin(th) + tallness * Math.cos(th), o.z);
    if (u > 0) {
      // one tumble for the short ones, they come down on their feet; the long one is felled like a tree
      const q = u * u, end = two ? Math.PI / 2 : 2 * Math.PI - 0.14; th = s * mix(a, end, two ? q : u * (0.4 + 0.6 * u));
      C.x = mix(C.x, o.x, u); C.y = mix(C.y, rest, q) + Math.sin(u * Math.PI) * 0.45;
    }
    let squash = 0;
    if (k >= LAND) {
      if (m.down < 0) { m.down = f.t; dust(o.x, 0.15, o.z, two ? 16 : 11, two ? 3.2 : 1.6); kit.chips.burst(P.set(o.x, 0.5, o.z), two ? 22 : 14, dirt, 4.5, 3, 0, 0.13, 0.9, 0, two ? 1.3 : 0.5); }
      const l = f.t - m.down; squash = l < 0.16 ? Math.sin(l / 0.16 * Math.PI) * 0.16 : 0; C.y += l < 0.45 ? Math.abs(Math.sin(l * 11)) * 0.32 * Math.exp(-l * 7) : 0; th += l < 0.6 ? s * Math.sin(l * 19) * 0.09 * Math.exp(-l * 6) : 0;
    }
    // ── he ran into it: it is kicked along
    let z = o.z;
    if (o.state === 'hit') {
      // out to the side and over on its flank: low, so that neither he nor the lens goes through it
      if (m.hit < 0) { m.hit = f.t; m.out = two ? 0 : o.x - f.hero.x > 0.2 ? 1 : o.x - f.hero.x < -0.2 ? -1 : -s; kit.chips.burst(P.set(o.x, 0.8, o.z - 0.3), 16, dirt, 4, 3, f.speed * 0.8, 0.12, 0.9, 0, 0.5); dust(o.x, 0.2, o.z, 6, 1.4); }
      const h = f.t - m.hit, go = 1 - Math.exp(-h * 11); z += go * 1.4; C.x += m.out * go * 1.5; th -= (m.out || s * 0.15) * go * 1.45; C.y += Math.sin(clamp(h / 0.35) * Math.PI) * 0.45 - (two ? 0.3 : half * 0.45) * go; m.spin += f.g * 26 * Math.exp(-h * 1.5);
    }
    Q.setFromAxisAngle(Z, th); if (!two && kind === 2) Q.multiply(QB.setFromAxisAngle(Y, -s * 0.18));
    // the node of the long one is about its middle, the others stand on their origin
    P.set(C.x, C.y, z); if (!two) { P.x += tallness * Math.sin(th); P.y -= tallness * Math.cos(th); }
    const wide = (1 + squash * 0.7) * g, tall = (1 - squash) * g; i = many.put(P, Q, wide, two ? wide : tall);
    // scorched and hot from the stroke: a white blink
    if (m.early && age < 0.2) many.light(i, 0, age < 0.12 ? 0.8 : (0.2 - age) * 6);
    if (!two && kind === 1) { m.spin += f.g * (lean > 0 && k < LAND ? 9 : 0.6); A.set(0, 1.33 * tall, 0).applyQuaternion(Q).add(P); QB.copy(Q).multiply(Q.setFromAxisAngle(Y, m.spin + (k > LAND ? 0.35 : 0))); cock.put(A, QB, 1.15 * g); Q.setFromAxisAngle(Z, th); }
    // ── top of it in the world: where the bolt strikes and the smoke comes out
    A.set(0, two ? LONG * g : half * 2.1 * g, 0).applyQuaternion(Q.setFromAxisAngle(Z, th)); A.x += P.x; A.y += P.y; A.z = z;
    if (m.early && age < 0.14) {
      const seed = o.id * 13 + Math.floor(age * 30); B.set(A.x + s * 1.2 + hash(o.id), A.y + 9, o.z + 2); kit.over.bolt(B, A, 16, 0.06, 0.16 * (1 - age * 4), seed, WHITE, VIOLET, 1, 1, 0.8); kit.over.spot(0, A, 1.7 * (1 - age * 4), PALE, 0.8, 1);
      if (!m.crumb) { m.crumb = f.t; kit.bits.burst(A, 14, [WHITE, PALE], 6, 1, 0, 0.09, 0.45); kit.chips.burst(A, 6, dirt, 2.5, 2, 0, 0.09, 0.9, 0); }
    }
    if (k < LAND + 0.12 && age > 0.08 && f.t > m.puff) { m.puff = f.t + 0.09; kit.bits.puff(A, rnd(-0.2, 0.2), rnd(1, 1.7), rnd(-0.2, 0.2), SMOKE, rnd(0.45, 0.7), rnd(0.7, 1.2)); }
    if (k > LEAN + 0.03 && k < TIP + 0.04 && f.t > m.crumb + 0.14) { m.crumb = f.t; B.set(bx - s * 0.6, PERCH, o.z); kit.chips.burst(B, 2, dirt, 0.9, 0.3, 0, 0.1, 1, 0, 0.2); }
    // ── its shadow grows where it will lie
    const come = smooth((k - LEAN) / (LAND - LEAN)); if (come > 0) kit.shade(o.x, z, two ? mix(1, 3.4, come) : mix(0.4, 1.5, come), two ? mix(0.5, 1.4, come) : mix(0.4, 1.25, come), k < LAND ? 2.5 * (1 - come) : 0, 0.55 + 0.35 * come);
    if (k >= LAND) { const size = 1 + squash; if (two) { rubble.put(B.set(o.x - 1.05, 0, o.z), Q.setFromAxisAngle(Y, o.id), 0.9 * size); rubble.put(B.set(o.x + 1.05, 0, o.z + 0.1), Q.setFromAxisAngle(Y, o.id + 2.5), 0.85 * size); } else rubble.put(B.set(o.x, 0, o.z), Q.setFromAxisAngle(Y, o.id), size); }
    if (o.twist && k > 0.4) ball(o, f, m);
  };
  /** The surprise: a ball of scrap comes down the road into its back, bursts and stays as a heap in the same lane. */
  const ball = (o: Thing, f: Parameters<typeof draw>[1], m: Own) => {
    if (o.k < SMASH) {
      const d = (SMASH - o.k) * 40, y = 0.6 + Math.abs(Math.sin(d * 0.7)) * Math.min(2, 0.4 + d * 0.25);   // (high hops: seen over the lump it comes for)
      junk.put(P.set(o.x, y + 0.15, o.z + 0.9 + d), Q.setFromAxisAngle(X, -d / 0.6), 1.3);
      kit.shade(o.x, o.z + 0.9 + d, 0.75, 0.75, y - 0.6); kit.shine(P, 0.9, VIOLET, 0.4); return;
    }
    if (!m.smashed) { m.smashed = true; P.set(o.x, 0.9, o.z + 0.8); kit.chips.burst(P, 20, PALE, 4.5, 3.5, 0, 0.11, 0.8, 0.6, 0.4); kit.bits.burst(P, 22, [WHITE, PALE, VIOLET], 6, 2, 0, 0.09, 0.6); dust(o.x, 0.3, o.z + 0.9, 9, 1.5); }
    for (let i = 0; i < HEAP.length; i++) { const [x, y, z, r] = HEAP[i]; if (o.state === 'hit') break; junk.put(P.set(o.x + x, y, o.z + z), Q.setFromAxisAngle(Z, i * 2.1).multiply(QB.setFromAxisAngle(X, i * 1.3)), r / 0.55); if (i < 3) kit.shine(B.set(o.x + x * 1.15, y + 0.25, o.z + z - 0.2), 0.34, PALE, 0.55 + 0.2 * Math.sin(f.clock * 5 + i * 2)); }
    kit.shade(o.x, o.z + 0.8, 1.4, 1, 0, 0.5);
  };
  return { kinds: ['chimney'], draw, after: (f) => memory.sweep(f), reset: () => memory.clear() };
};
export default make;
