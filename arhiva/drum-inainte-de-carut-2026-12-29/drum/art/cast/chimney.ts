/**
 * The 'chimney' (blender/cast_street.py): it stands on a ledge beside the road, leans, falls and lands at k = LAND, and lies in its lane as a heavy lump: step round it.
 * On each sits a little coral beetle that robs the street of its lamp (plunder.ts): it hangs over the road on a cable that is tied round the chimney; he heaves at it, the chimney rocks with every tug, at k = BOLT a short
 * lightning finishes it and all comes down together: chimney, beetle, lamp and the torn cable behind. He sits on the lump, dizzy, the lamp in his arms. Level with the hero all of it grows small, out of the lens' way.
 * Once he has dodged, the actor keeps its own `ghost` of the beetle (the rules drop the thing soon): it hops to the kerb, runs off between the houses and lets the lamp go, which flies home, warm.
 * One place = the brick one (turret and clock are no longer used); two places = the long chimney of a works, across both lanes. `twist`: a ball of scrap rolls into its back and heaps up there.
 */
import { LAND } from '../../types.ts';
import { clamp, DUST, hash, mix, PALE, rnd, smooth, VIOLET, WARM, WHITE, type Tone } from '../things-ink.ts';
import { plunder } from './plunder.ts';
import { Memory, V, type MakeActor, type Thing } from './kit.ts';
import { Color, Quaternion, type Vector3 as V3 } from 'three';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const PERCH = 4.5, BASE = 4.4, WALL = 5.3, LEAN = 0.05, TIP = 0.3, SMASH = 0.7, LONG = 1.6, THICK = 0.64, /** the short ones lie there so much larger: they must show beside him */ BIG = 1.18, SMOKE = tone('#B9AEDB');
/** where the robber sits on each, in the model's own height: brick, turret, clock */ const SEAT = [[0.04, 1.2, -0.36], [-0.3, 0.98, -0.5], [-0.04, 1.42, -0.05]], BROW = tone('#241438'), UP = V(), D = V(), E = V(), H = V(), QK = new Quaternion(), QA = new Quaternion(), DOWN = V(0, -1, 0);
const DIRT: readonly Tone[] = [tone('#D0704C'), tone('#8FB8B4'), tone('#C9A066')], HEAP = [[-0.6, 0.34, 0.1, 0.44], [0.62, 0.3, 0.3, 0.4], [0.72, 0.8, 0.45, 0.3], [-0.25, 0.3, -0.6, 0.34]];
const P = V(), C = V(), A = V(), B = V(), Q = new Quaternion(), QB = new Quaternion(), Z = V(0, 0, 1), Y = V(0, 1, 0), X = V(1, 0, 0);
/** The beetle he has dodged: x0, y0, rel0 = where it was (rel: ahead of him), side = its kerb. */
interface Ghost { on: boolean; age: number; x0: number; y0: number; rel0: number; size0: number; side: number; seed: number; to: V3 }
/** the bolt, at this k; the rope: colour, the wall over the way it is fixed to */ const BOLT = 0.2, ROPE: Tone = [0.42, 0.34, 0.72], R0 = V(), R1 = V(), R2 = V(), R3 = V(), QL = new Quaternion();
const GONE = 0.85, KERB = 3.3, AHEAD = 3.6;
interface Own { bolt: number; gone: boolean; shrink: number; t0: number; early: boolean; down: number; hit: number; smashed: boolean; out: number; puff: number; crumb: number; spin: number }

/** 0..1: how hard he pulls just now: one long heave after the other. */ const tugs = (t: number) => { const u = (t / 0.36) % 1; return u < 0.55 ? smooth(u / 0.55) : 1 - smooth((u - 0.55) / 0.45); };

const make: MakeActor = async (kit) => {
  const model = await kit.load('drum/cast-street'), shape = (n: string, max: number, shadow = false) => kit.shape(model, n, max, shadow);
  const stacks = [shape('brick', 4, true), shape('turret', 4, true), shape('clock', 4, true)], long = shape('long', 3, true), cock = shape('cock', 4), perch = shape('perch', 5), rubble = shape('rubble', 5), junk = shape('junk', 24), bug = shape('bug', 4), eye = shape('bugeye', 12), arm = shape('bugarm', 48), loot = plunder(kit);
  const ghosts: Ghost[] = Array.from({ length: 3 }, () => ({ on: false, age: 0, x0: 0, y0: 0, rel0: 0, size0: 1, side: 1, seed: 0, to: V() })); let speed = 8.5;
  const memory = new Memory<Own>(() => ({ bolt: -1, gone: false, shrink: 1, t0: 0, early: true, down: -1, hit: -1, smashed: false, out: 0, puff: 0, crumb: 0, spin: 0 }), (m, o, f) => { m.bolt = -1; m.gone = false; m.shrink = 1; m.t0 = f.t; m.early = o.k < 0.15; m.down = o.k > LAND + 0.1 ? f.t - 9 : -1; m.hit = -1; m.out = 0; m.smashed = !!o.twist && o.k > SMASH + 0.05; m.puff = m.crumb = m.spin = 0; });
  const dust = (x: number, y: number, z: number, n: number, wide: number) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(-0.3, 0.3); A.set(x + Math.cos(a) * wide * 0.6, y, z + Math.sin(a) * wide * 0.4); kit.bits.puff(A, Math.cos(a) * rnd(1.5, 3.2), rnd(0.2, 1), Math.sin(a) * rnd(1, 2.4), DUST, rnd(0.3, 0.55), rnd(0.45, 0.8)); } };

  const draw = (o: Thing, f: Parameters<Awaited<ReturnType<MakeActor>>['draw']>[1]) => {
    const m = memory.of(o, f), two = o.places.length > 1, kind: number = two ? 3 : 0 /* always the brick one with its lamp: turret (1) and clock (2) told nobody what they are */, age = f.t - m.t0, k = o.k;
    const s = o.x > 0.5 ? 1 : o.x < -0.5 ? -1 : o.group % 2 ? 1 : -1, half = two ? LONG : [0.72, 0.66, 0.72][kind], rest = two ? THICK : half * BIG, bx = s * BASE, dirt = DIRT[two ? 0 : kind], many = two ? long : stacks[kind];
    // ── the ledge it stood on stays on the house
    let i = perch.put(P.set(s * WALL, PERCH, o.z), Q.setFromAxisAngle(Y, s > 0 ? 0 : Math.PI));
    // ── where it is: standing, creaking over the edge, falling, lying
    const pull = tugs(f.t - m.t0), rock = k < BOLT ? 1 : 1 - smooth((k - BOLT) / 0.05), lean = smooth((k - BOLT) / (TIP - BOLT)), a = 0.42 * lean * lean + pull * rock * (0.13 + 0.7 * k), u = clamp((k - TIP) / (LAND - TIP));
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
    // he has stepped round the long one: it rolls its vents away and settles, out of the lens
    let low = 0; if (two && o.state === 'passed') { low = smooth(o.since / 0.22); Q.multiply(QB.setFromAxisAngle(Y, s * low * 1.57)); }
    // the node of the long one is about its middle, the others stand on their origin
    P.set(C.x, C.y - 0.35 * low, z); if (!two) { P.x += tallness * Math.sin(th); P.y -= tallness * Math.cos(th); }
    // level with him it draws in to little more than half, so that nothing fills the picture or leaves it
    if (o.state !== 'hit') m.shrink = Math.min(m.shrink, mix(1, 0.6, smooth((f.hero.z + 1 - o.z) / 1.1)));
    const sh = m.shrink; P.y *= sh;
    const wide = (1 + squash * 0.7) * g * sh, tall = (1 - squash) * g * sh; i = many.put(P, Q, wide, two ? wide : tall);
    if (o.state !== 'hit') { A.set(C.x, C.y + 0.5 * g, z); kit.hush(A, two ? mix(1.6, 2.6, u) * g : 1.5 * g, (two ? mix(2.4, 1.6, u) : 1.8) * g, smooth((z - f.hero.z - 9) / 7)); }
    // scorched and hot from the stroke: a white blink
    if (m.early && k >= BOLT && m.bolt < 0) m.bolt = f.t; const flash = m.bolt < 0 ? 9 : f.t - m.bolt; if (flash < 0.16) many.light(i, 0, (0.16 - flash) * 4);
    if (!two && kind === 1) { m.spin += f.g * (lean > 0 && k < LAND ? 9 : 0.6); A.set(0, 1.33 * tall, 0).applyQuaternion(Q).add(P); QB.copy(Q).multiply(Q.setFromAxisAngle(Y, m.spin + (k > LAND ? 0.35 : 0))); cock.put(A, QB, 1.15 * g * sh * (o.state === 'passed' ? 1 - 0.4 * smooth(o.since / 0.25) : 1)); Q.setFromAxisAngle(Z, th); }
    // ── top of it in the world: where the bolt strikes and the smoke comes out
    A.set(0, two ? LONG * g : half * 2.1 * g, 0).applyQuaternion(Q.setFromAxisAngle(Z, th)); A.x += P.x; A.y += P.y; A.z = z;
    if (flash < 0.14) {
      const age = flash, seed = o.id * 13 + Math.floor(age * 30); B.set(A.x + s * 1.2 + hash(o.id), A.y + 9, o.z + 2); kit.over.bolt(B, A, 16, 0.06, 0.16 * (1 - age * 4), seed, WHITE, VIOLET, 1, 1, 0.8); kit.over.spot(0, A, 1.7 * (1 - age * 4), PALE, 0.8, 1);
      if (!m.crumb) { m.crumb = f.t; kit.bits.burst(A, 14, [WHITE, PALE], 6, 1, 0, 0.09, 0.45); kit.chips.burst(A, 6, dirt, 2.5, 2, 0, 0.09, 0.9, 0); }
    }
    if (k < LAND + 0.12 && m.bolt >= 0 && flash > 0.08 && f.t > m.puff) { m.puff = f.t + 0.09; kit.bits.puff(A, rnd(-0.2, 0.2), rnd(1, 1.7), rnd(-0.2, 0.2), SMOKE, rnd(0.45, 0.7), rnd(0.7, 1.2)); }
    if (k < TIP + 0.04 && pull > 0.5 && f.t > m.crumb + 0.14) { m.crumb = f.t; B.set(bx - s * 0.6, PERCH, o.z); kit.chips.burst(B, 2, dirt, 0.9, 0.3, 0, 0.1, 1, 0, 0.2); }
    // ── its shadow grows where it will lie
    const come = smooth((k - LEAN) / (LAND - LEAN)); if (come > 0) kit.shade(o.x, z, (two ? mix(1, 3.4, come) : mix(0.4, 1.5, come)) * sh, (two ? mix(0.5, 1.4, come) : mix(0.4, 1.25, come)) * sh, k < LAND ? 2.5 * (1 - come) : 0, 0.55 + 0.35 * come);
    if (k >= LAND) { const size = (1 + squash) * sh; if (two) { rubble.put(B.set(o.x - 1.05, 0, o.z), Q.setFromAxisAngle(Y, o.id), 0.9 * size); rubble.put(B.set(o.x + 1.05, 0, o.z + 0.1), Q.setFromAxisAngle(Y, o.id + 2.5), 0.85 * size); } else rubble.put(B.set(o.x, 0, o.z), Q.setFromAxisAngle(Y, o.id), size); }
    if (o.twist && k > 0.4) ball(o, f, m);
    Q2.setFromAxisAngle(Z, th); robber(o, f, m, s, kind, g, u, pull * rock);
  };
  /** A limb from a (in the beetle's own measure) to b. */
  const rod = (a: V3, b: V3, thick: number) => { E.copy(b).sub(a); const long = E.length(); if (long < 1e-3) return -1; QA.setFromUnitVectors(DOWN, E.divideScalar(long)); return arm.put(a, QA, thick, long); };
  const at = (out: V3, x: number, y: number, z: number, size: number) => out.set(x, y, z).multiplyScalar(size).applyQuaternion(QK).add(H);
  /** Its body and face at H, turned by QK: eyes (scared small, dizzy rolling), brows, feelers, stars; the arms are the caller's. */
  const beetle = (f: Parameters<typeof draw>[1], size: number, big: number, dizzy: number, sly: number) => {
    bug.put(H, QK, size);
    for (let n = -1; n <= 1; n += 2) {
      const a = f.t * 11 * n, pu = dizzy ? Math.cos(a) * 0.06 : 0, pv = dizzy ? Math.sin(a) * 0.06 : -0.05 * sly; eye.put(at(D, n * 0.165 + pu, 0.69 + pv, -0.445, size), QK, size * (1 - 0.3 * big));
      // brows: low and sly at work, high with fright
      const by = 0.89 + 0.08 * big, i = rod(at(UP, n * 0.04, by - 0.05 * sly + 0.03 * big, -0.43, size), at(D, n * 0.34, by + 0.02 * sly - 0.03 * big, -0.37, size), 0.6 * size); if (i >= 0) arm.color(i, BROW);
      // feelers, wagging
      const w = Math.sin(f.t * (dizzy ? 7 : 12) + n * 2) * 0.1; rod(at(UP, n * 0.14, 0.9, -0.05, size), at(D, n * (0.36 + w), 1.24 + 0.05 * big, -0.02 + w, size), 0.55 * size);
    }
    if (dizzy) for (let n = 0; n < 3; n++) { const a = f.t * 5 + n * 2.094; at(D, Math.cos(a) * 0.55, 1.12 + Math.sin(a * 2) * 0.05, Math.sin(a) * 0.35, size); kit.over.spot(6, D, 0.2 * size, WHITE, 1, 0, 0, 0, a); }
  };
  /** An arm from its shoulder to (x, y, z) of its own. */
  const reach = (n: number, x: number, y: number, z: number, size: number) => rod(at(UP, n * 0.3, 0.42, -0.06, size), at(D, x, y, z, size), size);
  /** The robber: tugs at its lamp on the ledge, sees too late, rides the thing down, bounces and sits on top dizzy, looking at him. */
  const Q2 = new Quaternion();
  const robber = (o: Thing, f: Parameters<typeof draw>[1], m: Own, s: number, kind: number, g: number, u: number, heave: number) => {
    if (m.gone) return;
    const two = kind === 3, seat = SEAT[kind] ?? SEAT[0], sh = m.shrink, ahead = o.z - f.hero.z;
    // drawn larger far off, its own size from about seven units on
    const size = mix(two ? 1.45 : 1.65, two ? 1.2 : 1.12, u) * mix(1, 1.4, smooth((ahead - 7) / 9)) * sh;
    const scare = smooth((o.k - BOLT - 0.01) / 0.05), down = o.k >= LAND ? f.t - m.down : -1;
    // on the ledge and in the air it stays above the middle of what it sits on, however that tumbles
    if (two) H.set(mix(s * (BASE - 0.2), o.x + s * 0.55, u), mix(PERCH + 2 * LONG * 1.25 - 0.3, 1.14, u * u) + Math.sin(u * Math.PI) * 0.7, o.z - 0.2);
    else H.set(C.x + seat[0] * g, C.y + (seat[1] - [0.72, 0.66, 0.72][kind]) * g + Math.sin(u * Math.PI) * 0.35, o.z + seat[2] * g);
    H.y *= sh; H.x = o.x + (H.x - o.x) * mix(1, sh, u);
    let yaw = mix(s * 0.6, 0, scare), roll = (1 - scare) * s * -(0.12 + 0.42 * heave); const pitch = 0, big = scare * (down < 0 ? 1 : Math.exp(-down * 2));
    let dizzy = down < 0 ? 0 : 1;
    if (down >= 0) { H.y += down < 0.5 ? Math.sin(down / 0.5 * Math.PI) * 0.8 * sh : 0; roll = Math.sin(f.t * 4.2 + o.id) * 0.16; yaw = Math.sin(f.t * 2.7) * 0.2; }
    if (o.state === 'hit') { const t = o.since; dizzy = 0; H.y += t * 5 - t * t * 4; H.x += (m.out || s) * t * 4; H.z += t * 7; roll = t * 14 * (m.out || s); }
    if (o.state === 'passed') {
      // dodged: from now on it is a ghost of its own
      m.gone = true; const gh = ghosts.find((q) => !q.on) ?? ghosts[0]; gh.on = true; gh.age = 0; gh.x0 = H.x; gh.y0 = H.y; gh.rel0 = H.z - f.hero.z; gh.size0 = size; gh.side = two ? s : o.x - f.hero.x > 0.3 ? 1 : o.x - f.hero.x < -0.3 ? -1 : s; gh.seed = o.id;
      // the lamp goes home: to the next street lamp ahead on that side
      gh.to.set(gh.side * 3.5, 3.5, f.hero.z + 14); let near = 1e9; for (const l of f.v.lamps) if (-l.side === gh.side && l.z > f.hero.z + 11 && l.z < near) near = l.z; if (near < f.hero.z + 24) gh.to.z = near; return;
    }
    QK.setFromAxisAngle(Y, yaw).multiply(QB.setFromAxisAngle(Z, roll)).multiply(QB.setFromAxisAngle(X, pitch));
    const sly = 1 - scare, flail = scare > 0.5 && down < 0 ? 1 : 0, wave = Math.sin(f.t * 22);
    beetle(f, size, big, dizzy, sly);
    // the prize: a street lamp on a rope over the road. The rope is tied round the chimney, he heaves at it; when the thing goes over, the lamp flies into his arms
    const LAMP = 1.35, come = smooth(u), swing = Math.sin(f.t * 8.7) * 0.18 * (1 - come); reach(-1, -0.27, 0.34, -0.46, size); if (flail) reach(1, 0.66 + wave * 0.1, 0.92 + wave * 0.16, -0.16, size); else reach(1, 0.27, 0.34, -0.46, size);
    // where the rope goes round the chimney: twice, as high as its middle
    const up = two ? 0.3 : -0.12, w = (two ? 0.62 : 0.66) * g * sh;
    for (let n = 0; n < 2; n++) { const h = (up + n * 0.22) * g * sh; for (let c = 0; c < 4; c++) { const x0 = c === 0 || c === 3 ? -w : w, z0 = c < 2 ? -w : w, x1 = c < 2 ? w : -w, z1 = c === 1 || c === 2 ? w : -w; R0.set(x0, h, z0).applyQuaternion(Q2); R1.set(x1, h, z1).applyQuaternion(Q2); R0.x += C.x; R0.y += C.y * sh; R0.z += o.z; R1.x += C.x; R1.y += C.y * sh; R1.z += o.z; loot.rod(R0, R1, mix(0.95, 0.6, u) * g * sh, ROPE); } }
    R0.set(-s * w, (up + 0.1) * g * sh, -w).applyQuaternion(Q2); R0.x += C.x; R0.y += C.y * sh; R0.z += o.z;
    // hangs over the road: jerks towards him at every heave
    R1.set(s * (0.4 + 1.0 * heave), 5.9 + 0.5 * heave, o.z - 0.3); at(E, 0, 0.62, -0.62, size); R1.lerp(E, come); QL.setFromAxisAngle(Z, swing + s * heave * 0.35 * (1 - come));
    if (come < 1) { loot.rod(R0, R1, 1.0 * g * (1 - 0.5 * come), ROPE); at(D, 0, 0.34, -0.5, size); loot.rod(D, R1, 0.9 * g * (1 - 0.5 * come), ROPE); }
    if (u <= 0) { R2.set(-s * 5.4, 7.2, o.z + 0.2); loot.rod(R1, R2, 1.3, ROPE); }
    else { // torn off over there: it trails behind and lies on the stones
      R2.copy(R0); for (let n = 1; n <= 7; n++) { const v = n / 7; R3.set(mix(R0.x, o.x - s * 0.5, u) - s * v * 1.9 * mix(1.6, 1, u), Math.max(0.05, mix(R0.y - v * 0.5 + Math.sin(v * 5 + f.t * 14) * 0.3, R0.y * (1 - v * 3), u)), o.z - 0.5 - v * 0.5 + Math.sin(v * 7) * 0.3); loot.rod(R2, R3, 0.75, ROPE); R2.copy(R3); } }
    loot.lamp(R1, QL, LAMP * mix(1.7, 0.74, come) * sh, 0);
  };
  /** The payoff: one hop to the kerb, then it takes to its heels, away from him between the houses; the lamp it has let go flies home into a street lamp ahead, warm. */
  const flee = (gh: Ghost, f: Parameters<typeof draw>[1]) => {
    const t = gh.age, run = clamp((t - 0.3) / 0.5), rel = mix(gh.rel0, AHEAD, smooth(t / 0.3)) - Math.max(0, t - 0.4) * speed * 0.7, x = mix(gh.x0, gh.side * KERB, smooth(t / 0.28)) + gh.side * 4.6 * run ** 1.3;
    const u = smooth(t / 0.3), size = mix(gh.size0, 1.05, u), step = Math.sin(t * 46);
    H.set(x, mix(gh.y0, 0, u) + Math.sin(u * Math.PI) * 0.6 + Math.abs(step) * 0.1 * u, f.hero.z + rel);
    // it shows us its back: leaning into the run, arms up
    QK.setFromAxisAngle(Y, -gh.side * 1.75 * smooth((t - 0.1) / 0.2)).multiply(QB.setFromAxisAngle(X, -0.3 * run)).multiply(QB.setFromAxisAngle(Z, step * 0.16));
    beetle(f, size, 1, 0, 0); reach(1, 0.6, 0.95 + step * 0.14, -0.2, size); reach(-1, -0.6, 0.95 - step * 0.14, -0.2, size);
    kit.shade(x, H.z, 0.5 * size, 0.45 * size, H.y, 0.55); if (run > 0 && f.g > 0 && Math.random() < f.g * 30) kit.bits.puff(P.set(x - gh.side * 0.3, 0.12, H.z), -gh.side, 0.5, 0, DUST, 0.22, 0.4);
    const go = clamp(t / 0.8), e = go * go * (3 - 2 * go); P.set(mix(gh.x0, gh.to.x, smooth(go / 0.6)), mix(gh.y0 + 0.5, gh.to.y, e) + Math.sin(go * Math.PI) * 0.7, mix(f.hero.z + gh.rel0 + 0.8, gh.to.z, e)); const off = smooth((P.distanceTo(f.camera.position) - 3) / 3) * (1 - 0.6 * smooth((go - 0.7) / 0.3)); if (off > 0.02) loot.lamp(P, QL.setFromAxisAngle(Z, Math.sin(t * 16) * 0.3), 0.95 * off, smooth(t / 0.25), off);
  };
  /** The surprise: a ball of scrap comes down the road into its back, bursts and stays as a heap in the same lane. */
  const ball = (o: Thing, f: Parameters<typeof draw>[1], m: Own) => {
    if (o.k < SMASH) {
      const d = (SMASH - o.k) * 40, y = 0.6 + Math.abs(Math.sin(d * 0.7)) * Math.min(2, 0.4 + d * 0.25);   // (high hops: seen over the lump it comes for)
      junk.put(P.set(o.x, y + 0.15, o.z + 0.9 + d), Q.setFromAxisAngle(X, -d / 0.6), 1.3);
      kit.shade(o.x, o.z + 0.9 + d, 0.75, 0.75, y - 0.6); kit.shine(P, 0.9, VIOLET, 0.4); return;
    }
    if (!m.smashed) { m.smashed = true; P.set(o.x, 0.9, o.z + 0.8); kit.chips.burst(P, 20, PALE, 4.5, 3.5, 0, 0.11, 0.8, 0.6, 0.4); kit.bits.burst(P, 22, [WHITE, PALE, VIOLET], 6, 2, 0, 0.09, 0.6); dust(o.x, 0.3, o.z + 0.9, 9, 1.5); }
    for (let i = 0; i < HEAP.length; i++) { const [x, y, z, r] = HEAP[i]; if (o.state === 'hit') break; junk.put(P.set(o.x + x * m.shrink, y * m.shrink, o.z + z), Q.setFromAxisAngle(Z, i * 2.1).multiply(QB.setFromAxisAngle(X, i * 1.3)), r / 0.55 * m.shrink); if (i < 3) kit.shine(B.set(o.x + x * 1.15, y + 0.25, o.z + z - 0.2), 0.34, PALE, 0.55 + 0.2 * Math.sin(f.clock * 5 + i * 2)); }
    kit.shade(o.x, o.z + 0.8, 1.4, 1, 0, 0.5);
  };
  return { kinds: ['chimney'], draw, after(f) { speed = Math.max(6, f.speed); for (const gh of ghosts) if (gh.on) { gh.age += f.g; if (gh.age > GONE) gh.on = false; else flee(gh, f); } memory.sweep(f); },
    reset() { memory.clear(); for (const gh of ghosts) gh.on = false; } };
};
export default make;
