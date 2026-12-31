/**
 * 'ball': a scarab, bent and marching, pushes a huge ball of stolen cable, wound like yarn, with whole street lanterns sunk in it, down a lane (for two lanes: two of them behind one giant ball). At first sight he yanks the last lantern off its post at the kerb and slaps it into the ball; the post stays behind, bare. 'ladder': two small beetles on stilts carry a long ladder across the road at head height.
 * Bodies: blender/cast_scarab.py; legs, arms, stilts and brows are one limb drawn many times, the pupils live by themselves (startled: small; hit: they spin).
 * Far away the scarab is drawn bigger. Once he has dodged, the actor keeps its own `ghost` of the thing (the rules drop it half a second later): a payoff carried along beside him at the kerb.
 */
import { BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, Quaternion, SphereGeometry, TorusGeometry } from 'three';
import { Memory, V, type Frame, type Kit, type MakeActor, type Thing } from './kit.ts';
import { clamp, DUST, hash, HOT, mix, PALE, smooth, VIOLET, WHITE, type P3, type Tone } from '../things-ink.ts';
import { Many } from '../things-solid.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const TEAL = tone('#2AA897'), DEEP = tone('#15605C'), CORAL = tone('#E8743A'), RUST = tone('#A8481F'), BEAN = tone('#1E1730'), WOOD = tone('#C98A48'), PALEWOOD = tone('#F0BC74'), ASIS: Tone = [1, 1, 1];
const CABLE = tone('#2B2036'), ROPE = tone('#B8692F'), COPPER = tone('#B4713F'), ROOF = tone('#2B7F88'), POST = tone('#3B3868'), /** the scarab: ruby armour, a face like coal */ RUBY = tone('#D00A32'), RUBY2 = tone('#EE1C44'), COAL = tone('#1C121C'), /** a burning pane */ WARMTH: Tone = [1.8, 0.9, 0.22], CREAM = tone('#FFC877'), /** the lower half of his limbs */ SHIN = tone('#7E0A26');
/** Large lanterns sunk in the ball, evenly spread (five in a single one, six in the giant), their roofs towards the way back: they stand upright when they come round to the hero's side. */
const lampsOf = (n: number, wide: number) => Array.from({ length: n }, (_, i) => { const a = i * Math.PI * 2 / n, x = i % 2 ? -wide : wide, r = Math.sqrt(1 - x * x), at = V(x, Math.cos(a) * r, Math.sin(a) * r), up = V(x * 0.35, -Math.sin(a), Math.cos(a)).addScaledVector(at, 0.22).normalize(); return { at, turn: new Quaternion().setFromUnitVectors(V(0, 1, 0), up) }; }), FIVE = lampsOf(5, 0.46), SIX = lampsOf(6, 0.5);
/** Shapes put together to one with flat faces (or `round`), as things-solid.ts wants them. kind: 0 paint, 2 metal, 4 shines, 6 (without current) polished and never washed out far away. */
function joined(parts: readonly (readonly [BufferGeometry, Tone, number, boolean?])[]) {
  const at: number[] = [], nor: number[] = [], col: number[] = [], kind: number[] = [];
  for (const [g, c, k, round] of parts) { const flat = g.toNonIndexed(); if (!round) flat.computeVertexNormals(); const p = flat.getAttribute('position'), n = flat.getAttribute('normal'); for (let i = 0; i < p.count; i++) { at.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(...c); kind.push(k); } }
  const g = new BufferGeometry(); for (const [name, list, n] of [['position', at, 3], ['normal', nor, 3], ['color', col, 3], ['aKind', kind, 1]] as const) g.setAttribute(name, new Float32BufferAttribute(list, n)); return g;
}
/** A lantern of this town round its middle, 1.1 long; the panes apart, for they burn. */
const shell = () => joined([
  [new SphereGeometry(0.4, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.78, 1).translate(0, 0.2, 0), ROOF, 6, true], [new CylinderGeometry(0.46, 0.43, 0.08, 12).translate(0, 0.18, 0), COPPER, 6], [new SphereGeometry(0.095, 8, 6).translate(0, 0.56, 0), COPPER, 6, true],
  [new CylinderGeometry(0.31, 0.2, 0.1, 8).translate(0, -0.42, 0), COPPER, 6],
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i / 8 * Math.PI * 2; return [new CylinderGeometry(0.024, 0.024, 0.54, 4).rotateX(-0.17).rotateY(a).translate(Math.sin(a) * 0.345, -0.11, Math.cos(a) * 0.345), COPPER, 6] as const; }),
]);
const panes = () => joined([[new CylinderGeometry(0.38, 0.285, 0.54, 16).translate(0, -0.11, 0), [1, 1, 1], 4, true]]);
/** Copper-brown cable, lighter than the street, wound to a ball of radius 1: strands side by side, three and three, all over each other. */
function yarn(n = 10, thick = 0.07, core = 0.9, dark = '#2E1418') {
  const tones = ['#6B3220', '#D98A48', '#A85A2E'].map(tone), parts: [BufferGeometry, Tone, number, boolean][] = [[new SphereGeometry(core, 24, 16), tone(dark), 6, true]];
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n, a = i * 2.4, q = new Quaternion().setFromUnitVectors(V(0, 0, 1), V(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)));
    for (let k = -1; k <= 1; k++) { const off = k * thick * 1.79 + hash(i, 4) * 0.22; parts.push([new TorusGeometry(Math.sqrt(0.93 ** 2 - off * off), thick, 5, 28).translate(0, 0, off).applyQuaternion(q), tones[k + 1], 6, true]); }
  }
  return joined(parts);
}
/** A street lamp's post at the origin, its bow towards +x; it ends in a hook at (HOOK, HIGH). */
const HOOK = 0.76, HIGH = 3.95;
const post = () => joined([
  [new CylinderGeometry(0.2, 0.32, 0.6, 8).translate(0, 0.38, 0), DEEP, 0], [new CylinderGeometry(0.36, 0.36, 0.1, 10).translate(0, 0.05, 0), COPPER, 2], [new CylinderGeometry(0.23, 0.23, 0.09, 10).translate(0, 0.7, 0), COPPER, 2],
  [new CylinderGeometry(0.085, 0.12, 3.25, 8).translate(0, 2.3, 0), POST, 0], ...[1.25, 2.45].map((y) => [new CylinderGeometry(0.16, 0.16, 0.08, 10).translate(0, y, 0), COPPER, 2] as const),
  [new TorusGeometry(HOOK / 2, 0.06, 6, 14, Math.PI).translate(HOOK / 2, HIGH, 0), COPPER, 2, true], ...[0, HOOK].map((x) => [new SphereGeometry(0.13, 8, 6).translate(x, HIGH, 0), COPPER, 2, true] as const),
]);
const EYE = V(0.21, 0.07, -0.27), ER = 0.2, BALL = 0.95, /** the giant: its radius, and how much wider than high (it rolls round its long axis) */ GIANT = 1.22, WIDE = 1.27;
/** The theft: the cable snaps, the lantern slaps into the ball, he has it rolling. */
const SNAP = 0.75, SLAP = 1.1, GOES = 1.95;

interface Mind { seed: number; side: number; alarm: number /* seconds since it saw him; not `seen`, which is Memory's */; puff: number; tau: number; gone: boolean; /** seconds since first seen; where that was; does he steal; which place of the ball is still empty */ age: number; z0: number; theft: boolean; slot: number; done: number; way: number }
/** What he has dodged: lives by itself for GONE seconds. x0, rel0: where it was; side: its kerb; nth: the second of two lies further on. */
interface Ghost { on: boolean; ladder: boolean; age: number; x0: number; rel0: number; side: number; seed: number; nth: number; /** the beetle's place; the street lamps where two lanterns go */ bx: number; homes: P3[]; n: number; /** how large its ball was, and where */ r: number; ballX: number }
const GONE = 0.88, KERB = 3.3, TINT: [number, number, number] = [1, 1, 1];
const DOWN = V(0, -1, 0), AX = V(1, 0, 0), E = new Euler(0, 0, 0, 'YXZ');
const A = V(), B = V(), C = V(), D = V(), H = V(), T = V(), P = V(), O = V(), J = V(), L0 = V(), L1 = V(), QL = new Quaternion(), Q = new Quaternion(), QH = new Quaternion(), QB = new Quaternion(), W = new Quaternion();
/** The whole beetle may be thrown about: turned by `TQ` round `PIVOT`, then moved by `MOVE`. */
const TQ = new Quaternion(), PIVOT = V(), MOVE = V();
const out = (p: P3) => p.sub(PIVOT).applyQuaternion(TQ).add(PIVOT).add(MOVE);
/** Drawn `K` times as big, standing on the same spot `BASE`. */
let K = 1; const BASE = V(), big = (p: P3) => p.sub(BASE).multiplyScalar(K).add(BASE);
const still = () => { TQ.identity(); PIVOT.set(0, 0, 0); MOVE.set(0, 0, 0); };
const turn = (q: Quaternion, pitch: number, yaw: number, roll: number) => q.setFromEuler(E.set(pitch, yaw, roll));

const make: MakeActor = async (kit: Kit) => {
  const model = await kit.load('drum/cast-scarab'), shape = (n: string, max: number, shadow = false) => kit.shape(model, n, max, shadow);
  const ladder = shape('ladder', 4, true), limb = shape('limb', 260), paw = shape('paw', 60), pupil = shape('pupil', 32);
  const own = (g: BufferGeometry, max = 40, shadow = false) => { const m = new Many(g, kit.body.material, max, shadow); kit.many.push(m); kit.root.add(m.mesh); return m; }, shells = own(shell()), glass = own(panes()), ball = own(yarn(), 6, true), giant = own(yarn(16, 0.052, 0.935, '#5A2A1C').scale(WIDE, 1, 1), 2, true), posts = own(post(), 6);
  const teal = { body: shape('body', 6, true), head: shape('head', 6) }, coral = { body: shape('body2', 8, true), head: shape('head2', 8) };
  // each creature its own colour, over its first one (these shapes are copies of this file alone): the roller ruby, polished, the front of its head like coal
  for (const [who, isHead] of [[teal.body, false], [teal.head, true]] as const) {
    const g = who.mesh.geometry, col = g.getAttribute('color'), at = g.getAttribute('position'), kind = g.getAttribute('aKind');
    for (let i = 0; i < col.count; i++) { const y = col.getY(i); if (!isHead && y > 0.5 && col.getX(i) > 0.5) { col.setXYZ(i, 0.06, 0.035, 0.06); kind.setX(i, 6); continue; } if (y < col.getX(i) * 1.6 || y < 0.08) continue; const c = isHead && at.getZ(i) < -0.06 && at.getY(i) < 0.18 ? COAL : y > 0.4 ? RUBY2 : RUBY; col.setXYZ(i, c[0], c[1], c[2]); kind.setX(i, 6); }
  }
  const minds = new Memory<Mind>(() => ({ seed: 0, side: 1, alarm: 0, puff: 0, tau: 0, gone: false, age: 0, z0: 0, theft: false, slot: -1, done: 0, way: 1 }), (m, o, f) => { m.seed = hash(o.id, 3) * 3 + 3; m.side = o.id % 2 ? 1 : -1; /* the very first one: on the side where the thief, close by, does not hide the theft */ if (f.v.part === 0 && f.v.time < 4) m.side = -1; m.alarm = 0; m.puff = 0; m.tau = m.seed; m.gone = false; m.age = m.done = 0; m.z0 = o.z; m.theft = o.left > 2.8; m.slot = -1; m.way = m.side; });
  const ghosts: Ghost[] = Array.from({ length: 4 }, () => ({ on: false, ladder: false, age: 0, x0: 0, rel0: 0, side: 1, seed: 0, nth: 0, bx: 0, homes: [V(), V()], n: 0, r: BALL, ballX: 0 }));
  const leave = (ladder: boolean, x0: number, rel0: number, side: number, seed: number, nth: number, bx = x0) => { const g = ghosts.find((q) => !q.on) ?? ghosts[0]; g.on = true; g.ladder = ladder; g.age = 0; g.x0 = x0; g.rel0 = Math.min(0, rel0); g.side = side; g.seed = seed; g.nth = nth; g.bx = bx; g.n = 0; g.r = BALL; return g; };

  /** A limb from a to b (both already where they are in the world). */
  const rod = (a: P3, b: P3, thick: number, c: Tone) => { D.copy(b).sub(a); const long = D.length(); if (long < 1e-3) return; W.setFromUnitVectors(DOWN, D.divideScalar(long)); limb.color(limb.put(a, W, thick, long), c); };
  /** A lantern with its middle at p; `glow` 0..1 how much light round it. */
  const lamp = (p: P3, q: Quaternion, size: number, glow: number, burn = 1) => {
    shells.put(p, q, size); for (let j = 0; j < 3; j++) TINT[j] = WARMTH[j] * burn; glass.color(glass.put(p, q, size), TINT);
    if (glow > 0.02) { L1.set(0, -0.12 * size, 0).applyQuaternion(q).add(p); H.copy(kit.over.eye).sub(L1).normalize(); L1.addScaledVector(H, 0.42 * size); kit.shine(L1, 0.95 * size, CREAM, 0.26 * glow); }
  };
  /** The ball round p, `size` = its radius. The first `flown` lanterns are gone, and the one at `without`. */
  const wound = (p: P3, q: Quaternion, size: number, clock: number, lamps: typeof FIVE, flown = 0, without = -1) => {
    const broad = lamps === SIX ? WIDE : 1, ls = lamps === SIX ? 0.92 : 1.12; (lamps === SIX ? giant : ball).put(p, q, size);
    for (let k = flown; k < lamps.length; k++) { if (k === without) continue; const l = lamps[k]; J.copy(l.at).applyQuaternion(q); const near = clamp((0.35 - J.z) * 1.6); J.multiplyScalar(0.8 * size); J.x *= broad; J.add(p); QL.copy(q).multiply(l.turn); lamp(J, QL, ls * size, near, 0.94 + 0.06 * Math.sin(clock * 7 + k * 2)); }
  };
  /** The posts he has robbed: bare, a cut cable swinging from the hook. They stay where they are. `cut`: seconds since. */
  const bare = Array.from({ length: 4 }, () => ({ on: false, x: 0, z: 0, cut: -1, /** as much larger as he is, far away */ big: 1, size: 1 })); let nextBare = 0;
  const stump = (b: (typeof bare)[0], t: number) => {
    const s = -Math.sign(b.x), k = b.size, hx = b.x + s * HOOK * k, HY = HIGH * k; turn(W, 0, s > 0 ? 0 : Math.PI, 0); P.set(b.x, 0, b.z); posts.put(P, W, k); if (b.cut < 0) return;
    const sway = Math.sin(t * 2.6 + b.z) * 0.12 + Math.sin(b.cut * 13) * 0.5 * Math.exp(-b.cut * 2.2);
    A.set(hx, HY, b.z); B.set(hx + (sway * 0.4 - s * 0.1) * k, HY - 0.5 * k, b.z); rod(A, B, 0.055 * k, CABLE); A.set(hx + (sway - s * 0.06) * k, HY - 1.0 * k, b.z); rod(B, A, 0.055 * k, CABLE); B.set(hx + (sway * 1.5 + s * 0.06) * k, HY - 1.35 * k, b.z); rod(A, B, 0.055 * k, CABLE);
    // bare copper at the cut
    for (let k = -1; k <= 1; k++) { A.set(B.x + k * 0.06, B.y - 0.16, B.z); rod(B, A, 0.022, CORAL); } if (b.cut < 0.6 || Math.sin(t * 13 + b.z) > 0.8) { A.set(B.x, B.y - 0.12, B.z); kit.shine(A, 0.3, WHITE, 0.8); }
  };
  /** Two bones from a to b with the knee towards `bend`. Uses a and b up. */
  const leg = (a: P3, b: P3, bone: number, bx: number, by: number, bz: number, thick: number, c: Tone, c2 = c) => {
    D.copy(b).sub(a); const d = D.length(), h = Math.sqrt(Math.max(0.006, bone * bone - d * d / 4));
    C.set(bx, by, bz).addScaledVector(D, -(bx * D.x + by * D.y + bz * D.z) / Math.max(1e-4, d * d)).normalize(); H.copy(a).addScaledVector(D, 0.5).addScaledVector(C, h);
    rod(a, H, thick, c); rod(H, b, thick * 0.82, c2);
  };
  /** Head at p: eyes that look (gx, gy), shrink with `wide`, spin; brows that go up with `wide`. */
  const face = (who: Many, p: P3, q: Quaternion, size: number, gx: number, gy: number, wide: number, spin: number, /** brows down to the nose */ angry = 0) => {
    who.put(p, q, size);
    for (let s = -1; s <= 1; s += 2) {
      const a = spin * 17 * s, u = spin ? Math.cos(a) * 0.075 : gx, v = spin ? Math.sin(a) * 0.075 : gy;
      A.set(EYE.x * s + u, EYE.y + v, EYE.z - ER * 0.95 + (u * u + v * v) * 2.2).multiplyScalar(size).applyQuaternion(q).add(p); pupil.put(A, q, size * mix(1.12, 0.72, wide));
      // the brow: heavy and low at work; up, the inner end highest, when he is seen
      const up = 0.2 + 0.11 * wide; A.set(s * 0.06, EYE.y + up + 0.07 * wide - 0.04 - 0.09 * angry, -0.5).multiplyScalar(size).applyQuaternion(q).add(p); B.set(s * (0.37 + 0.03 * angry), EYE.y + up - 0.02 + 0.07 * angry, -0.4 - 0.04 * angry).multiplyScalar(size).applyQuaternion(q).add(p); rod(A, B, (0.042 + 0.018 * angry) * size, BEAN);
    }
  };

  /** A place on the pushing beetle: to its right, up, ahead of it; it stands at FOOT, turned by QY. */
  const FOOT = V(), QY = new Quaternion(), on = (p: P3, right: number, up: number, ahead: number) => { p.set(right, up, -ahead).multiplyScalar(K).applyQuaternion(QY).add(FOOT); return out(p); };
  /** One scarab and its ball in the lane x. `other` = the lane of the second one, or NaN. */
  const roller = (o: Thing, f: Frame, m: Mind, x: number, z: number, other: number, nth: number) => {
    const since = o.state === 'hit' ? o.since : 0, hit = o.state === 'hit', two = !Number.isNaN(other), outer = !two || Math.abs(x) > 0.1, steal = m.theft && !hit && m.age < GOES + 0.1, theft = steal && outer;
    // while he steals, the ball waits
    if (steal) z = mix(m.z0, z, smooth(m.age, SLAP, GOES));
    // far off all of it is bigger, two of them less, and further apart; true size from 6 ahead of him
    const up = hit ? Math.max(clamp((f.hero.z - z) / 3.6), clamp(since / 0.36)) : 0;
    // large until about 1.2 s before the touch: tall beetles over smaller balls
    const far = hit ? 0 : smooth(z - f.hero.z, 6, 14), lamps = two ? SIX : FIVE; K = two ? mix(1.22, 1.9, far) - 0.25 * up : mix(1.15, 2.55, far); const R = two ? mix(GIANT, 1.72, far) - 0.25 * up : mix(BALL, 1.75, far), /** as large as the ball is */ S = R / BALL;
    // after a crash it hops over him and over the eye
    const lift = Math.sin(up * Math.PI / 2) * (two ? 5.6 : 4.2), away = two ? Math.sign(x + other) : Math.sign(x - f.hero.x) || (x < 0 ? -1 : 1);
    const /** the kerb the two are at; the giant fills their lanes and never the free one */ kerb = two ? Math.sign(outer ? x : other) : 0, bx = (two ? kerb * mix(0.87, 1.42, far) : x) + up * away * 1.3, /** where this one of the two stands */ own2 = kerb * (outer ? mix(1.96, 2.95, far) : mix(0.38, 0.55, far)) + up * away * 1.3, hop = hit ? 0 : Math.abs(Math.sin(z * Math.PI / 0.95 + (two ? 0 : nth))) * 0.05 * K;
    still(); PIVOT.set(bx, 1.2, z + 1); if (hit) { TQ.setFromAxisAngle(AX, -up * 2.4 - since * 5); MOVE.set(0, lift * 0.85, up * 0.4); }
    /** which side of the ball he pushes on */ const side = two ? kerb : m.side;

    // ── the ball: true to the road it rolls over
    Q.setFromAxisAngle(AX, z / (two ? GIANT : BALL) + m.seed); const slap = steal && m.age > SLAP ? Math.exp(-(m.age - SLAP) * 7) * Math.sin((m.age - SLAP) * 22) : 0; O.set(bx - side * slap * 0.16 * K, R + hop + lift + Math.abs(slap) * 0.14 * K, z);
    if (theft && m.slot < 0) { let best = -9; for (let k = 0; k < lamps.length; k++) { J.copy(lamps[k].at).applyQuaternion(Q); const d = J.x * side * 0.6 + J.y * 0.6 - J.z * 0.6; if (d > best) { best = d; m.slot = k; } } }
    if (!hit && !(two && outer)) { A.set(bx + side * 0.5 * K, 1.1 * K, z + 1.5 * K); kit.hush(A, 1.6 * K, 1.4 * K, Math.min(1, far * 1.6), 0.66); }
    if (!two || !outer) wound(O, Q, R, f.clock, lamps, 0, steal && m.age < SLAP ? m.slot : -1);
    // its warm light on the stones
    if (!hit && !(two && outer)) { kit.shade(bx, z, 0.85 * S, 0.6 * S, 0, 0.75); kit.under.floor(0, bx, z - 0.9 * S, 2.1 * S, 1.5 * S, CREAM, 0.3, 0, 0, 1, 0.06); }
    if (!hit && (!theft || m.age > SLAP) && f.g > 0 && (m.puff += f.g) > 0.1) { m.puff = 0; A.set(bx + side * 1.2 * K, 0.1, z + 1.4 * K); kit.bits.puff(A, side * 0.5, 0.35, 0.7, DUST, 0.2 * K, 0.45); }

    // ── the thief of lanterns: beside it and a little behind, bent, both hands on it, marching
    const grab = theft ? 1 - smooth(m.age, SLAP, SLAP + 0.3) : 0, saw = smooth(m.alarm, 0, 0.14), gait = -z / 0.42, bob = Math.abs(Math.sin(gait)) * 0.05 * (1 - grab), inner = two && !outer;
    const yank = theft ? Math.sin(clamp((m.age - 0.12) / (SNAP - 0.12)) * Math.PI * 3) * 0.1 * (m.age < SNAP ? 1 : 0) : 0, leap = theft && m.age > SNAP ? Math.sin(clamp((m.age - SNAP) / (SLAP - SNAP)) * Math.PI) * 0.45 : 0;
    // two of them: side by side behind the giant, up against its back, heads and shoulders above it
    if (two) FOOT.set(own2, leap * K + mix(0.62, 0.8, far), z + mix(1.25, 1.75, far)); else FOOT.set(bx + side * mix(0.62, 1.5, far), leap * K, z + mix(1.0, 1.7, far));
    const yaw = mix(side * (two ? 0 : 0.36), -side * 0.3, grab); turn(QY, 0, yaw, 0);
    const lean = mix(0.5, -0.12, grab) + yank;
    // round red back, bent over the work
    on(T, 0, 1.02 + bob, -0.3); turn(QB, -lean, yaw, 0).premultiply(TQ); teal.body.put(T, QB, 1.12 * K);
    // the head: at the work, but its eyes are seen
    on(T, side * 0.05, mix(1.84, 1.9, grab) + bob + 0.06 * saw, mix(0.42, 0.12, grab)); turn(QH, -0.05 - 0.12 * saw, mix(yaw * 0.42, yaw * 0.5, grab), -side * 0.1 + Math.sin(gait) * 0.05).premultiply(TQ);
    /* he looks at the hero, wherever the head points */ P.set(f.hero.x, 1.3, f.hero.z).sub(T).normalize().applyQuaternion(QB.copy(QH).invert());
    face(teal.head, T, QH, 1.16 * K, clamp(P.x * 0.16, -0.085, 0.085) * (1 - grab), mix(clamp(P.y * 0.16, -0.06, 0.06), 0.06, grab), hit ? 1 : saw * 0.25, hit ? since + 0.01 : 0, hit ? 0 : 1);
    // the lantern on its way from the hook into the ball; both hands on it
    let held = false;
    if (theft && m.age < SLAP) {
      const b = bare[m.done]; J.copy(lamps[m.slot].at).applyQuaternion(Q).multiplyScalar(0.8 * R); if (two) J.x *= WIDE; J.add(O); QL.copy(Q).multiply(lamps[m.slot].turn); const w = clamp((m.age - SNAP) / (SLAP - SNAP)), hx = b.x - Math.sign(b.x) * HOOK * b.size, HY = HIGH * b.size, pull = m.age < SNAP ? smooth(m.age, 0.1, SNAP) : 1;
      T.set(hx - Math.sign(b.x) * pull * 0.35 + yank * 2, HY - (0.72 + pull * 0.35) * b.size, b.z - pull * 0.1); C.copy(T); T.lerp(J, w * w * (3 - 2 * w)); T.y += Math.sin(w * Math.PI) * 0.7; QH.setFromAxisAngle(PIVOT.set(0, 0, 1), Math.sin(m.age * 24) * 0.2 * pull).slerp(QL, w); J.copy(T); held = true;
      const size = mix(1.1 * b.size, (two ? 0.92 : 1.12) * R, w); lamp(J, QH, size, 1); kit.over.spot(0, J, 2.4 * b.size, CREAM, 0.34);
      if (m.age < SNAP) { A.set(hx, HY, b.z); B.set(0, 0.6 * size, 0).applyQuaternion(QH).add(J); rod(A, B, 0.055, CABLE); }
    }
    for (let s = -1; s <= 1; s += 2) {
      on(A, s * 0.46, 1.24 + bob, 0.12);
      // his hands: on the ball, high and low, or on the lantern
      if (two) { const dx = clamp((own2 - bx) / (R * WIDE) + s * 0.24, -0.84, 0.84); P.set(bx + dx * R * WIDE, R + hop + R * Math.sqrt(1 - dx * dx - 0.05) + Math.sin(gait + s) * 0.05 * K, z + 0.22 * R); }
      else P.set(bx + (side * 0.12 + s * 0.42) * R, R * 1.88 + Math.sin(gait + s) * 0.05 * K, z + 0.1 * R);
      if (hit) on(P, s * 0.9, 1.5 + Math.sin(since * 20 + s) * 0.3, 0.3);
      if (held) { B.set(s * 0.34, -0.1, -0.1).applyQuaternion(QH).add(J); P.lerp(B, grab); }
      O_.copy(P); leg(A, P, 0.5 * K, s * 0.6, -0.5, 0.2, 0.19 * K, RUBY2, SHIN); turn(W, 0.2, yaw + s * 0.3, s * 0.3).premultiply(TQ); paw.color(paw.put(O_, W, 1.6 * K), COAL, 2.5);
      // legs: one pushes far back while the other comes through
      on(A, s * 0.26, 0.72 + bob, -0.2); const u = gait / Math.PI / 2 + (s > 0 ? 0.5 : 0), p = u - Math.floor(u), back = p < 0.55, st = back ? p / 0.55 : 1 - (p - 0.55) / 0.45;
      if (hit) { const a = f.t * 24 + (s > 0 ? Math.PI : 0); on(P, s * 0.45, 0.4 + Math.sin(a) * 0.4, -0.3 + Math.cos(a) * 0.4); }
      else on(P, s * 0.34, 0.1 + (back ? 0 : Math.sin((1 - st) * Math.PI) * 0.3) * (1 - grab), mix(mix(0.22, -0.95, st), s * 0.22, grab)); if (two && !hit) P.y -= FOOT.y;
      O_.copy(P); QH2.setFromAxisAngle(UP, yaw); B.set(0, 0.15, 1).applyQuaternion(QH2); leg(A, P, 0.44 * K, -B.x, B.y, -B.z, 0.17 * K, RUBY2, SHIN); turn(W, back ? -0.35 * st * (1 - grab) : 0.3, yaw, 0).premultiply(TQ); paw.color(paw.put(O_, W, 1.55 * K), RUBY, 1.2);
    }
    if (!hit) kit.shade(FOOT.x, FOOT.z + 0.1, 0.5 * K, 0.5 * K, leap, 0.55);
  };
  const O_ = V(), QH2 = new Quaternion(), UP = V(0, 1, 0);

  /** Where a ghost is: ahead of him to the kerb, then it stays behind; all of it is over in GONE seconds. */
  const relOf = (g: Ghost) => mix(g.rel0, 3.4 + g.nth * 1.6, smooth(g.age, 0.04, 0.34)) - Math.max(0, g.age - 0.42) * f0speed * 0.8;
  /** And over the kerb, away between the houses: how far out by now. */
  const outOf = (g: Ghost, from: number) => g.side * 5 * clamp((g.age - from) / 0.42) ** 1.4;
  let f0speed = 8.5;
  /** Small lights that go round a dizzy head. */
  const stars = (x: number, y: number, z: number, age: number) => { for (let k = 0; k < 3; k++) { const a = age * 9 + k * 2.1; A.set(x + Math.cos(a) * 0.42, y + Math.sin(a * 2) * 0.05, z + Math.sin(a) * 0.3); kit.shine(A, 0.2, HOT, 1); } };

  /** The scarab has lost hold: over its own ball and onto its back, legs kicking. */
  const sprawl = (g: Ghost, f: Frame) => {
    const s = g.age * 1.5, z = f.hero.z + relOf(g), x = mix(g.x0, g.side * (KERB + g.nth * 0.1), smooth(g.age, 0, 0.28)) + outOf(g, 0.36), u = smooth(s, 0.06, 0.6), /** head over heels again, over the kerb */ over = clamp((g.age - 0.4) / 0.4), land = Math.max(0, s - 0.6), thud = Math.exp(-land * 7) * Math.abs(Math.sin(land * 17));
    still(); K = 1;
    // the ball goes on a little, rocking; the giant is the first one's, runs ahead of the two and is over the kerb before them
    const two = g.r > BALL, grow = two ? mix(1.2, 1, u) : 1, holds = !two || g.nth === 0;
    Q.setFromAxisAngle(AX, -s * 7 * Math.exp(-s * 0.9) + g.seed); const R = two ? mix(GIANT, 1.05, smooth(g.age, 0, 0.3)) : mix(BALL, 0.8, smooth(g.age, 0, 0.2)), /** it knocks against the kerb and hops over it */ knock = Math.sin(clamp((g.age - 0.2) / 0.3) * Math.PI) * 0.3;
    if (two) { P.set(mix(g.ballX, g.side * (KERB + 0.5), smooth(g.age, 0, 0.26)) + outOf(g, 0.26), R + knock, z + smooth(g.age, 0, 0.3) * 2.4); turn(QB, 0, 0, -g.side * smooth(g.age, 0.15, 0.7) * 1.6); Q.premultiply(QB); } else P.set(x + g.side * 0.25, R + knock + thud * 0.08, z + 0.9);
    O.copy(P); if (holds) wound(O, Q, R, f.clock, two ? SIX : FIVE, 2);
    // two of its lanterns spring out and go home to the street lamps ahead
    if (holds) for (let k = 0; k < 2; k++) {
      const w = clamp((g.age - 0.14 - k * 0.09) / 0.5), e = w * w * (3 - 2 * w); if (w >= 1) continue; J.copy(O); J.x -= g.side * 0.5; J.y += 0.5; if (g.n) T.copy(g.homes[k % g.n]); else T.set((k ? -1 : 1) * g.side * 3.44, 3.9, f.hero.z + 14); J.lerp(T, e); J.y += Math.sin(w * Math.PI) * 1.2;
      turn(QL, 0, w * 5, (1 - w) * 2 * Math.sin(g.age * 9 + k)); lamp(J, QL, mix(0.65, 0.95, e), 1, 1.15); kit.over.spot(0, J, 1.9, CREAM, 0.4 * Math.sin(Math.min(1, w * 3) * Math.PI / 2));
    }
    if (holds) kit.shade(O.x, O.z, 0.65 * R / 0.8, 0.5 * R / 0.8, 0, 0.6);
    // the scarab: a low tumble round the ball towards the kerb, never above it
    const cx = mix(g.bx, x, smooth(g.age, 0, 0.3)) + g.side * (two ? 0.15 : 0.3) * (1 - u), cy = mix(two ? 1.7 : 0.95, 0.5, u) + thud * 0.1 + Math.sin(over * Math.PI) * 0.22, cz = z + mix(two ? 1.25 : 1.4, two ? -0.3 : -0.85, u);
    turn(QB, mix(-0.36, -1.5 * Math.PI, u), 0, Math.sin(s * 9) * 0.16 * u - g.side * over * 5); T.set(cx, cy, cz); teal.body.put(T, QB, 1.04 * grow);
    // its head, at last: up, facing him, rolling
    T.set(cx - g.side * 0.12 * u + Math.sin(s * 7) * 0.09 * u, cy + mix(0.8, 0.35, Math.min(1, u * 2)), cz + mix(-0.4, -0.55, u)); turn(QH, mix(0, -0.22, u), 0, Math.sin(s * 7) * 0.32 - g.side * over * 5);
    face(teal.head, T, QH, 1.08 * grow, 0, 0, 1, s + 0.01); if (u > 0.9) stars(T.x, T.y + 0.5, T.z, s);
    for (let k = -1; k <= 1; k += 2) {
      const a = s * 21 + (k > 0 ? Math.PI : 0);
      A.set(cx + k * 0.46, cy + 0.12, cz - 0.2); P.set(cx + k * (0.72 + Math.sin(a) * 0.08), cy + 0.32 + Math.cos(a * 0.7) * 0.32, cz - 0.3); O.copy(P); leg(A, P, 0.4, k, -0.5, 0, 0.14, RUBY2, SHIN); turn(W, 0, k * 0.9, k * 0.6); paw.color(paw.put(O, W, 1.05), COAL, 2.5);
      // the hind legs pedal in the air
      A.set(cx + k * 0.3, cy + 0.3, cz + 0.3); P.set(cx + k * 0.6, mix(0.12, cy + 0.8 + Math.sin(a) * 0.3, u), cz - 0.05 + Math.cos(a) * 0.4); O.copy(P); leg(A, P, 0.5, k * 0.8, 0, 0.6, 0.16, RUBY2, SHIN); turn(W, a, -k * 0.25, 0); paw.color(paw.put(O, W, 1.5), RUBY, 1.2);
    }
    kit.shade(cx, cz, 0.55, 0.5, cy - 0.55, 0.55);
  };

  /** He has slipped through below: the ladder whirls round like a sail of the mill with the two at its ends; they slide down it, bonk heads in the middle, and all of it goes over the kerb. */
  const pile = (g: Ghost, f: Frame) => {
    const s = g.age, z = f.hero.z + relOf(g), x = g.side * 2.7 * smooth(s, 0.02, 0.32) + outOf(g, 0.5), whirl = -g.side * Math.PI * 3 * (1 - (1 - clamp(s / 0.46)) ** 1.6) - g.side * Math.max(0, s - 0.5) * 7;
    const meet = smooth(s, 0.3, 0.46), bonk = s > 0.46 ? Math.exp(-(s - 0.46) * 6) : 0, size = mix(1, 0.5, smooth(s, 0, 0.12)), y = 1.75 + Math.sin(clamp(s / 0.46) * Math.PI) * 0.25 - Math.max(0, s - 0.55) * 1.6, cr = Math.cos(whirl), sr = Math.sin(whirl);
    still(); K = 1; Q.setFromEuler(E.set(0, 0, whirl)); P.set(x, y, z); ladder.light(ladder.put(P, Q, size), 0.8);
    for (let k = -1; k <= 1; k++) { A.set(k * 2.2, 0.57, -0.14).multiplyScalar(size).applyQuaternion(Q).add(P); kit.shine(A, 0.3, VIOLET, 0.7); }
    kit.shade(x, z, 1.1, 0.5, y - 0.6, 0.5);
    for (let k = -1; k <= 1; k += 2) {
      const d = k * mix(2.86 * size, 0.42 + bonk * 0.22, meet), bx = x + cr * d, by = y + sr * d, bz = z - 0.12, to = -Math.sign(cr * k) || 1, tilt = mix(whirl, to * -0.25, meet);
      turn(QB, 0, 0, tilt); T.set(bx, by - 0.3, bz + 0.15); coral.body.put(T, QB, 0.66);
      T.set(bx + to * meet * 0.12 - to * bonk * Math.abs(Math.sin(s * 30)) * 0.2, by + 0.38, bz - 0.12); turn(QH, 0, -to * 0.5 * meet * (1 - bonk), Math.sin(s * 24 + k) * 0.35 * (0.4 + bonk));
      face(coral.head, T, QH, 0.86, 0, 0, 1, s > 0.46 ? s : 0); if (s > 0.46) stars(T.x, T.y + 0.42, T.z, s + k);
      for (let j = -1; j <= 1; j += 2) {
        const w = Math.sin(s * 34 + j + k);
        // hands hold on, stilts fly outwards
        A.set(bx + j * 0.28, by - 0.12, bz); P.set(bx + j * 0.42, by + 0.12 + w * 0.12 * meet, bz - 0.14); O.copy(P); leg(A, P, 0.3, j, -0.3, 0, 0.085, CORAL); turn(W, -0.4, j * 0.4, 0); paw.color(paw.put(O, W, 0.9), ASIS);
        A.set(bx + j * 0.18, by - 0.68, bz + 0.1); P.set(bx + j * (0.34 + 0.12 * w) + cr * k * 0.35 * (1 - meet), by - 1.28 + sr * k * 0.35 + 0.1 * w, bz - 0.1); rod(A, P, 0.07, WOOD); turn(W, 0.5, -j * 0.3, w * 0.4); paw.color(paw.put(P, W, 0.95), CORAL, 1.3);
      }
    }
    if (bonk > 0.2) { A.set(x, y + 0.65, z - 0.5); kit.over.spot(6, A, 1.1 * bonk, HOT, bonk, 0, 0, 0, s * 3); }
  };

  /** Two little ones and their ladder. */
  const carry = (o: Thing, f: Frame, m: Mind) => {
    const since = o.state === 'hit' ? o.since : 0, hit = o.state === 'hit', frozen = m.alarm > 0;
    if (!frozen && !hit) m.tau += f.g;
    const tau = m.tau, ring = hit ? Math.exp(-since * 3.5) : 0, saw = smooth(m.alarm, 0, 0.16), /** the two are drawn fatter while they are far */ plump = hit ? 1 : mix(1, 1.4, smooth(o.z - f.hero.z, 7, 15)); K = 1;
    /* far off they march in step: up and down, both leaning to the same side */ const drill = hit ? 0 : (plump - 1) / 0.4, beat = Math.sin(tau * 5), shift = Math.sin(tau * 1.9) * 0.2, lift = ring * Math.abs(Math.sin(since * 21)) * 0.22 + drill * Math.abs(beat) * 0.26, rock = Math.sin(tau * 2.6) * 0.017 + ring * Math.sin(since * 30) * 0.045, y = 1.72 + lift;
    still(); Q.setFromEuler(E.set(0, 0, rock)); P.set(shift, y, o.z); ladder.light(ladder.put(P, Q), 0.6 + 0.12 * Math.sin(f.clock * 6));
    for (let k = -1; k <= 1; k++) { A.set(k * 2.2 + (k ? 0 : 0.05), 0.57, -0.14).applyQuaternion(Q).add(P); kit.shine(A, mix(0.36, 0.48, drill), VIOLET, 0.7); if (drill > 0) kit.shine(A, 0.22, PALE, 0.8 * drill); }
    kit.shade(shift, o.z, 3.4, 0.16, 1.2, 0.5); if (!hit) { A.set(shift, 1.7, o.z + 0.4); kit.hush(A, 3.6, 1.5, smooth(o.z - f.hero.z, 8, 15), 0.36); }
    for (let s = -1; s <= 1; s += 2) {
      // each leans his own way: one pulls, the other pushes
      const tug = Math.sin(tau * 3.8 + (s > 0 ? 0 : 2.2)), bx = s * 2.86 + shift + tug * 0.07, z = o.z, step = frozen || hit ? 0 : 1, high = s * rock * 2.86 + lift;
      const lean = mix(tug * 0.13, beat * 0.2, drill) + ring * s * Math.sin(since * 14) * 0.3;
      turn(QB, -0.06, 0, lean); T.set(bx, 1.3 + high + Math.abs(tug) * 0.04, z + 0.34); coral.body.put(T, QB, 0.74 * plump);
      // head over the ladder: at the other one while they quarrel, at him when they see him
      const talk = Math.sin(tau * 2.4 + s) > 0 ? 1 : 0, mine = s * 0.62 * (1 - saw);
      turn(QH, -0.05 - 0.12 * saw, mine + Math.sin(tau * 14) * 0.2 * talk * step, lean * 1.3 + (talk ? 0 : s * 0.12 * step));
      T.set(bx - lean * 0.5, 2.3 + high + saw * 0.1 + talk * step * Math.abs(Math.sin(tau * 9)) * 0.05, z + 0.18);
      T.y += (plump - 1) * 0.5; face(coral.head, T, QH, 0.94 * plump, s * 0.075 * (1 - saw), 0, saw, hit ? since + 0.01 : 0);
      for (let k = -1; k <= 1; k += 2) {
        A.set(bx + k * 0.33, 1.52 + high, z + 0.24); P.set(bx + k * 0.5, 2.0 + high + k * rock * 0.5, z - 0.08); O.copy(P); leg(A, P, 0.36, k, -0.2, 0.3, 0.085, CORAL);
        turn(W, -0.5, k * 0.2, 0); paw.color(paw.put(O, W, 0.95), ASIS);
        // stilts, lifted in turn as they shuffle
        const u = step * mix(Math.max(0, Math.sin(tau * 9.5 + (k > 0 ? 0 : Math.PI) + s)), Math.max(0, beat * k), drill), foot = 0.03 + u * mix(0.17, 0.5, drill), fx = bx + k * 0.3 + (hit ? k * ring * 0.15 : 0);
        A.set(bx + k * 0.2, 1.06 + high, z + 0.32); P.set(fx, foot, z + 0.3); rod(A, P, 0.062, WOOD);
        A.lerp(P, 0.56); turn(W, 0, -k * 0.3, 0); paw.color(paw.put(A, W, 1.0), CORAL, 1.3);
        B.set(bx + k * 0.16, 1.05 + high, z + 0.34); C.copy(A).y += 0.05; rod(B, C, 0.09, RUST);
        P.y += 0.05; A.copy(P); A.x -= 0.09; P.x += 0.09; rod(A, P, 0.06, PALEWOOD);
        kit.shade(fx, z + 0.3, 0.24, 0.24, foot, 0.55);
      }
    }
  };

  return {
    kinds: ['ball', 'ladder'],
    draw(o, f) {
      const m = minds.of(o, f), pair = o.places.length > 1; if (o.kind === 'ball' && !m.age) {
        // the post he robs: at the kerb on his side, never where a real one stands
        const x = pair ? Math.sign(-o.places[0] - o.places[1]) : m.side; m.done = nextBare = (nextBare + 1) % bare.length; const b = bare[m.done]; b.on = true; b.cut = m.theft ? -1 : 9; b.x = x * (pair ? 4.6 : 4.5); b.big = pair ? 2.3 : 2.2; b.z = o.z + 1.4; for (const l of f.v.lamps) if (-l.side === x && Math.abs(l.z - b.z) < 1.4) b.z = l.z + (b.z < l.z ? -1.5 : 1.5);
      }
      if (o.kind === 'ball') {
        const b = bare[m.done], before = m.age; b.size = mix(1, b.big, smooth(b.z - f.hero.z, 6, 24)); m.age += f.g; if (m.theft && before < SNAP && m.age >= SNAP) { b.cut = 0; A.set(b.x - Math.sign(b.x) * HOOK * b.size, (HIGH - 0.3) * b.size, b.z); kit.bits.burst(A, 14, [WHITE, HOT, CREAM], 4, 1.5, 0, 0.09, 0.5); }
        if (m.theft && before < SLAP && m.age >= SLAP) { A.set(o.x + Math.sign(b.x) * 0.8, 2.2, m.z0 - 0.6); kit.bits.burst(A, 10, [HOT, CREAM], 3, 1.5, 0, 0.08, 0.4); }
        // he stays on the side where the player is not
        if (!pair && m.age > GOES && o.state !== 'hit') { if (Math.abs(f.hero.x) > 0.3) m.way = -Math.sign(f.hero.x); m.side += clamp(m.way - m.side, -f.g * 7, f.g * 7); }
      }
      const dz = o.z - f.hero.z, lost = o.state === 'passed';
      if (m.alarm > 0 || dz < (o.kind === 'ball' ? 17 : 9.5)) m.alarm += f.g;
      // dodged: from now on it is a ghost of its own
      if (lost) {
        if (!m.gone) {
          m.gone = true;
          if (o.kind === 'ladder') leave(true, 0, dz, f.hero.x > 0.3 ? -1 : 1, m.seed, 0);
          else for (let n = 0; n < o.places.length; n++) {
            const x = pair ? -o.places[n] * 1.7 : o.x, s = pair ? Math.sign(-(o.places[0] + o.places[1]) * 0.85 - f.hero.x) || 1 : Math.sign(x - f.hero.x) || (x < 0 ? -1 : 1), g = leave(false, x, dz, s, m.seed, n, pair ? x + Math.sign(-o.places[0] - o.places[1]) * 0.36 : x + m.side);
            if (pair) { g.r = GIANT; g.ballX = -(o.places[0] + o.places[1]) * 0.85; } for (const l of f.v.lamps) if (g.n < 2 && l.z > f.hero.z + 11 && l.z < f.hero.z + 34) g.homes[g.n++].set(-l.side * 3.44, 3.9, l.z);
          }
        }
        return;
      }
      if (o.kind === 'ladder') { carry(o, f, m); return; }
      if (o.places.length < 2) { roller(o, f, m, o.x, o.z, NaN, 0); return; }
      const a = -o.places[0] * 1.7, b = -o.places[1] * 1.7;
      // the outer one, then the middle one, who also draws the giant
      const first = Math.abs(a) > Math.abs(b); roller(o, f, m, first ? a : b, o.z, first ? b : a, 1); roller(o, f, m, first ? b : a, o.z, first ? a : b, 0);
    },
    after(f) {
      f0speed = Math.max(6, f.speed);
      for (const g of ghosts) if (g.on) { g.age += f.g; if (g.age > GONE || relOf(g) < -5) g.on = false; else if (g.ladder) pile(g, f); else sprawl(g, f); }
      for (const b of bare) if (b.on) { if (b.z < f.hero.z - 6) b.on = false; else { if (b.cut >= 0) b.cut += f.g; b.size = mix(1, b.big, smooth(b.z - f.hero.z, 6, 24)); stump(b, f.t); } }
      minds.sweep(f);
    },
    reset() { minds.clear(); for (const b of bare) b.on = false; for (const g of ghosts) g.on = false; },
  };
};
export default make;
