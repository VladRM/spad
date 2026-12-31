/**
 * The 'cart': a looters' handcart, heaped high with stolen street lamps that still burn, has got loose and rattles down its lane towards him, a little lime beetle screaming on top: step aside.
 * It is on the road and in its lane from the first moment. It hops over the stones, fishtails so that one sees its wheels, the lamps on it swing and jump. Never like the scarab: tall, bright and warm, on wheels.
 * Two places = a long cart with a wide heap that skids broadside, both big wheels towards him. Far away it is drawn larger; its true size from NEAR on.
 * Once he has stepped aside the actor keeps its own `ghost`: it tips over the kerb, the lamps fly home into the street lamps ahead, one after the other, the beetle sits there with a lamp on its head; over in GONE seconds.
 */
import { BufferGeometry, Color, Euler, Float32BufferAttribute, Quaternion } from 'three';
import { LANE } from '../../types.ts';
import { clamp, DUST, hash, Ink, mix, PALE, rnd, smooth, WARM, WHITE, type P3, type Tone } from '../things-ink.ts';
import { Many } from '../things-solid.ts';
import { Memory, V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { plunder } from './plunder.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const OAK = tone('#7A4426'), PINE = tone('#99592F'), DARK = tone('#45261F'), IRON = tone('#3A2C48'), BRASS = tone('#C98F3C'), ROPE: Tone = [0.42, 0.34, 0.72], AMBER = tone('#FFA53A'), HEART = tone('#FFE9B8'), LIME = tone('#86CC2C'), BROW = tone('#241438'), HORN = tone('#C25A2A');
/** Kinds of things-solid.ts */ const PAINT = 0, METAL = 2, WOOD = 7;
const NEAR = 6, GONE = 0.88, KERB = 3.2, WHEEL = 0.56, DOWN = V(0, -1, 0);

/** Boxes and wheels with flat faces, one geometry. */
class Solid {
  private readonly at: number[] = []; private readonly nor: number[] = []; private readonly col: number[] = []; private readonly kind: number[] = [];
  private face(a: P3, b: P3, c: P3, d: P3, mid: P3, col: Tone, kind: number) { const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), flip = n.dot(a.clone().add(c).multiplyScalar(0.5).sub(mid)) < 0; if (flip) n.negate(); for (const v of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) { this.at.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z); this.col.push(...col); this.kind.push(kind); } }
  /** Middle, size, turned by (rx, ry, rz). */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: Tone, kind = WOOD, rx = 0, ry = 0, rz = 0) {
    const q = new Quaternion().setFromEuler(new Euler(rx, ry, rz)), m = V(x, y, z), p = (i: number) => V((i & 1 ? 0.5 : -0.5) * w, (i & 2 ? 0.5 : -0.5) * h, (i & 4 ? 0.5 : -0.5) * d).applyQuaternion(q).add(m), c = [0, 1, 2, 3, 4, 5, 6, 7].map(p);
    for (const [a, b, e, f] of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) this.face(c[a], c[b], c[e], c[f], m, col, kind); return this;
  }
  done() { const g = new BufferGeometry(); for (const [n, a, k] of [['position', this.at, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['aKind', this.kind, 1]] as const) g.setAttribute(n, new Float32BufferAttribute(a, k)); return g; }
}
/** The box of the cart: rolls along z, the shafts behind it; `long` and `wide`; its floor at .62, boards that lean out. */
function bed(long: number, wide: number) {
  const s = new Solid(), w = wide / 2, l = long / 2; s.box(0, 0.62, 0, wide, 0.09, long, DARK); s.box(0, 0.5, 0, wide + 0.34, 0.09, 0.09, IRON, METAL);
  for (const e of [-1, 1]) {
    for (let n = 0; n < 2; n++) { s.box(e * (w + 0.04 + n * 0.09), 0.76 + n * 0.2, 0, 0.06, 0.18, long + 0.06, n ? PINE : OAK, WOOD, 0, 0, -e * 0.4); s.box(0, 0.76 + n * 0.2, e * (l + 0.04 + n * 0.06), wide + 0.12 + n * 0.16, 0.18, 0.06, n ? OAK : PINE, WOOD, e * 0.3); }
    for (const t of [-1, 1]) s.box(e * (w + 0.1), 0.86, t * (l + 0.02), 0.1, 0.56, 0.1, DARK, WOOD, 0, 0, -e * 0.3);
    s.box(e * w * 0.8, 0.86, l + 0.42, 0.08, 0.08, 1.0, PINE, WOOD, -0.5); s.box(e * w * 0.8, 1.13, l + 0.88, 0.11, 0.11, 0.16, BRASS, METAL, -0.5);
  }
  return s.done();
}
/** Turns about x; radius 1. */
function wheel() {
  const s = new Solid(), n = 12; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; s.box(0, Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.17, 0.19, 0.5, OAK, WOOD, a); s.box(0, Math.cos(a) * 0.985, Math.sin(a) * 0.985, 0.2, 0.05, 0.53, IRON, METAL, a); }
  for (let i = 0; i < 3; i++) s.box(0, 0, 0, 0.11, 1.75, 0.15, PINE, WOOD, i * Math.PI / 3); s.box(0, 0, 0, 0.34, 0.32, 0.32, BRASS, METAL, 0.4); return s.done();
}
/** The heap: x, y of the ring (they hang down from it), z, lean, warm. In the space of the box. */
type Lot = readonly (readonly [number, number, number, number, number])[];
const HEAP: Lot = [[-0.44, 1.62, -0.4, 0.34, 1], [0.44, 1.6, -0.4, -0.34, 1], [0, 1.5, -0.52, 0.04, 0], [-0.46, 1.62, 0.28, 0.32, 0], [0.46, 1.62, 0.28, -0.32, 1], [-0.25, 2.06, -0.14, 0.2, 1], [0.27, 2.08, -0.1, -0.22, 0], [0, 2.02, 0.3, 0, 1], [0.02, 2.46, -0.02, 0.06, 1]];
const WIDE: Lot = [[-0.2, 1.36, -1.3, 0.1, 1], [0.1, 1.38, -0.8, 0, 0], [-0.1, 1.4, -0.28, 0.05, 1], [0.1, 1.38, 0.26, 0, 1], [-0.1, 1.4, 0.78, 0, 0], [0.12, 1.36, 1.28, -0.1, 1], [0, 1.86, -0.98, 0.1, 1], [-0.05, 1.9, -0.46, 0, 0], [0.05, 1.92, 0.06, 0, 1], [0, 1.9, 0.58, 0, 0], [0, 1.84, 1.04, 0, 1], [0, 2.32, -0.26, 0.08, 1], [0, 2.34, 0.34, -0.06, 1]];
const SIZE = 0.76;

interface Mind { seed: number; puff: number; hz: number; gone: boolean; side: number }
interface Ghost { on: boolean; two: boolean; age: number; x0: number; rel0: number; side: number; seed: number; homes: P3[]; n: number }
const P = V(), H = V(), A = V(), B = V(), C = V(), D = V(), G = V(), T = V(), Q = new Quaternion(), QB = new Quaternion(), QK = new Quaternion(), QA = new Quaternion(), QL = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ');

const make: MakeActor = async (kit) => {
  const model = await kit.load('drum/cast-street'), bug = kit.shape(model, 'bug', 4), eye = kit.shape(model, 'bugeye', 12), arm = kit.shape(model, 'bugarm', 40), loot = plunder(kit);
  // lime over its first orange (copies of this file alone): the two of the ladder are orange, and they ask for something else
  for (const who of [bug, arm]) { const col = who.mesh.geometry.getAttribute('color'); for (let i = 0; i < col.count; i++) { const r = col.getX(i), y = col.getY(i); if (r > 0.2 && r > y * 2.3 && col.getZ(i) < 0.15) { const k = y > 0.22 ? 1.25 : 0.85; col.setXYZ(i, LIME[0] * k, LIME[1] * k, LIME[2] * k); } } }
  const add = (g: BufferGeometry, max: number) => { const m = new Many(g, kit.body.material, max); kit.many.push(m); kit.root.add(m.mesh); return m; }, small = add(bed(1.05, 1.0), 4), large = add(bed(2.9, 0.95), 4), wheels = add(wheel(), 20);
  const minds = new Memory<Mind>(() => ({ seed: 0, puff: 0, hz: 0, gone: false, side: 1 }), (m, o) => { m.seed = hash(o.id, 5) * 3 + 3; m.puff = 0; m.hz = NaN; m.gone = false; m.side = o.x > 0.1 ? 1 : o.x < -0.1 ? -1 : o.id % 2 ? 1 : -1; });
  const ghosts: Ghost[] = Array.from({ length: 3 }, () => ({ on: false, two: false, age: 0, x0: 0, rel0: 0, side: 1, seed: 0, homes: Array.from({ length: 4 }, () => V()), n: 0 })); let speed = 8.5;

  const rod = (a: P3, b: P3, thick: number, col: Tone | null = null) => { D.copy(b).sub(a); const long = D.length(); if (long < 1e-3) return; QA.setFromUnitVectors(DOWN, D.divideScalar(long)); const i = arm.put(a, QA, thick, long); if (col) arm.color(i, col); };
  const at = (out: P3, x: number, y: number, z: number, size: number) => out.set(x, y, z).multiplyScalar(size).applyQuaternion(QK).add(H);
  /** The beetle at H, turned by QK, its mouth `open`; dizzy: eyes that roll and stars; arms up and waving, or down. */
  const beetle = (f: Frame, size: number, open: number, dizzy: boolean) => {
    bug.put(H, QK, size); const t = f.t;
    for (let n = -1; n <= 1; n += 2) {
      const a = t * 13 * n; eye.put(at(A, n * 0.165 + (dizzy ? Math.cos(a) * 0.06 : 0), 0.7 + (dizzy ? Math.sin(a) * 0.06 : 0), -0.445, size), QK, size * (dizzy ? 1 : 0.78));
      rod(at(A, n * 0.05, 1.0, -0.42, size), at(B, n * 0.34, 0.9, -0.36, size), 0.6 * size, BROW);
      const w = Math.sin(t * 15 + n * 2) * 0.12; rod(at(A, n * 0.14, 0.9, -0.05, size), at(B, n * (0.36 + w), 1.26, 0.06 + w, size), 0.55 * size);
      const wave = Math.sin(t * 24 + n); if (dizzy) rod(at(A, n * 0.3, 0.42, -0.06, size), at(B, n * 0.6, 0.12, -0.3, size), size); else rod(at(A, n * 0.3, 0.44, -0.06, size), at(B, n * (0.72 + 0.1 * wave), 0.95 + 0.18 * wave, -0.14, size), 1.1 * size);
    }
    if (open > 0) eye.put(at(A, 0, 0.43, -0.4, size), QK, size * 1.5 * open, size * 1.9 * open);
    if (dizzy) for (let n = 0; n < 3; n++) { const a = t * 6 + n * 2.094; at(A, Math.cos(a) * 0.6, 1.0 + Math.sin(a * 2) * 0.05, Math.sin(a) * 0.35, size); kit.over.spot(Ink.glint, A, 0.22 * size, WHITE, 1, 0, 0, 0, a); }
  };
  /** The box and its wheels: at P, turned by Q, K times as large; `roll` of the wheels. */
  const body = (two: boolean, k: number, roll: number) => {
    (two ? large : small).put(P, Q, k); const w = two ? 0.68 : 0.72;
    for (let e = -1; e <= 1; e += 2) for (let n = two ? -1 : 0; n <= (two ? 1 : 0); n += 2) { A.set(e * w, WHEEL, n * 0.86).multiplyScalar(k).applyQuaternion(Q).add(P); QB.setFromAxisAngle(C.set(1, 0, 0), roll); wheels.put(A, QB.premultiply(Q), WHEEL * k); }
  };

  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f); if (m.gone) return; const two = o.places.length > 1, hit = o.state === 'hit', s = o.since, lot = two ? WIDE : HEAP;
    if (o.state === 'passed') {
      m.gone = true; const g = ghosts.find((x) => !x.on) ?? ghosts[0]; g.on = true; g.two = two; g.age = 0; g.x0 = o.x; g.rel0 = Math.min(0.2, o.z - f.hero.z); g.side = o.x - f.hero.x > 0.1 ? 1 : o.x - f.hero.x < -0.1 ? -1 : m.side; g.seed = m.seed; g.n = 0;
      for (const l of f.v.lamps) if (g.n < 4 && l.z > f.hero.z + 11 && l.z < f.hero.z + 34) g.homes[g.n++].set(-l.side * 3.44, 3.9, l.z); return;
    }
    if (hit && Number.isNaN(m.hz)) { m.hz = Math.max(o.z, f.hero.z + 0.9); m.side = o.x - f.hero.x > 0.2 ? 1 : o.x - f.hero.x < -0.2 ? -1 : m.side; kit.bits.burst(A.set(o.x, 1.2, m.hz - 0.4), 14, [WHITE, WARM, PALE], 4, 2, f.speed * 0.6, 0.07, 0.6); for (let i = 0; i < 7; i++) kit.bits.puff(B.set(o.x + rnd(-0.8, 0.8), 0.2, m.hz), rnd(-2, 2), rnd(0.3, 1), f.speed * 0.5, DUST, rnd(0.3, 0.5), 0.6); }
    const go = hit ? 1 - Math.exp(-s * 6) : 0, z = hit ? m.hz + go * 2.4 : o.z, far = hit ? 0 : smooth(z - f.hero.z, NEAR, 17), k = mix(1, two ? 1.62 : 2.0, far), beat = z * 2.6 + m.seed, /** slow and heavy, two sways a second */ rock = Math.sin(f.t * Math.PI * 4 + m.seed);
    // over the stones: a hop, a lurch to one side, the tail swings; the long one comes broadside
    const hop = hit ? Math.sin(clamp(s / 0.4) * Math.PI) * 0.7 : Math.abs(rock) * 0.16, lurch = hit ? Math.sin(s * 14) * 0.3 * Math.exp(-s * 3) : rock * mix(0.13, 0.2, far), x = o.x + go * m.side * (two ? 2.4 : 2.1);
    const yaw = (two ? Math.PI / 2 + Math.sin(beat * 0.37) * 0.13 : m.side * (0.52 + Math.sin(beat * 0.45) * 0.2)) + go * m.side * (two ? 1.2 : 5.5);
    P.set(x, hop * k, z); Q.setFromAxisAngle(C.set(0, 0, 1), lurch).multiply(QB.setFromEuler(E.set(Math.sin(beat + 1) * 0.05, yaw, 0))); body(two, k, -z / WHEEL * (two ? 0.8 : 1));
    // it carries its own light: a glow behind the heap, so that it stands there as one tall shape, and a warm shine on the stones
    if (far > 0) { A.set(x, 1.5 * k, z); kit.hush(A, (two ? 2.3 : 1.7) * k, 2.2 * k, far, 0.85); }
    A.set(x, 1.55 * k, z + 0.9 * k); kit.under.spot(Ink.glow, A, (two ? 3.0 : 2.3) * k, WARM, hit ? 0.15 : 0.3);
    // far away one warm heap, in which the lamps can still be told apart
    if (far > 0) { A.set(0, 1.62 * k, 0).applyQuaternion(Q).add(P); A.z -= 0.75 * k; kit.over.spot(Ink.glow, A, (two ? 1.75 : 1.15) * k, AMBER, 0.3 * far); kit.over.spot(Ink.glow, A, (two ? 1.2 : 0.78) * k, HEART, 0.06 * far); }
    kit.shade(x, z, (two ? 1.9 : 0.95) * k, 0.75 * k, hop, 0.8);
    for (let i = 0; i < lot.length; i++) {
      const [lx, ly, lz, lean, warm] = lot[i], jump = Math.max(0, Math.sin(beat * 1.31 + i * 2.4) - 0.55) * (i > lot.length - 4 ? 0.5 : 0.2);
      G.set(lx, ly + jump, lz).multiplyScalar(k).applyQuaternion(Q).add(P); let sway = lean * (two ? 1 : Math.cos(yaw)) + lurch * 1.5 + Math.sin(beat * 1.9 + i) * 0.13, size = SIZE * k;
      if (hit && i > 1) { // half of the heap goes up and comes down round it
        const a = i * 2.4 + m.seed, up = Math.max(0, s - i * 0.02); G.x += Math.cos(a) * 1.7 * up + m.side * up; G.z += (1.4 + Math.sin(a)) * 1.6 * up; G.y = Math.max(0.55, G.y + 3.4 * up - 8 * up * up); sway += up * 7 * (i % 2 ? 1 : -1) * Math.exp(-up); size *= 1 - 0.35 * smooth(up, 0.3, 1); }
      loot.lamp(G, QL.setFromAxisAngle(C.set(0, 0, 1), sway), size, Math.max(warm, far), i % 2 ? 0.35 : 0.5, warm > 0 || far > 0.5);
    }
    // a rope over the heap
    if (!hit) for (let n = two ? -1 : 0; n <= (two ? 1 : 0); n += 2) for (let e = -1; e <= 1; e += 2) { A.set(e * 0.6, 1.0, n * 0.8 - 0.3).multiplyScalar(k).applyQuaternion(Q).add(P); B.set(e * 0.12, 2.12, n * 0.66 - 0.32).multiplyScalar(k).applyQuaternion(Q).add(P); loot.rod(A, B, 0.55 * k, ROPE); }
    // the beetle on top: up at every hop, screaming at him
    const size = (two ? 0.95 : 0.86) * mix(1, 1.25, far) * k; H.set(0, (two ? 2.2 : 2.32) + Math.abs(Math.sin(beat + 0.7)) * 0.12, 0).multiplyScalar(k).applyQuaternion(Q).add(P); let spin = lurch * 2.2;
    if (hit) { H.x += m.side * s * 2.6; H.y = Math.max(0, H.y + 3 * s - 9 * s * s); H.z += s * 2; spin = s < 0.7 ? s * 9 * m.side : Math.sin(s * 7) * 0.15; }
    QK.setFromEuler(E.set(-0.08, clamp((H.x - f.hero.x) * 0.12, -0.4, 0.4), spin)); beetle(f, size, 1, hit && s > 0.5);
    if (!hit && f.g > 0 && (m.puff += f.g) > 0.07) { m.puff = 0; const e = Math.random() < 0.5 ? 1 : -1; A.set(x + e * (two ? 1.2 : 0.6), 0.1, z + 0.3); kit.bits.puff(A, e * 0.6, 0.5, 1, DUST, 0.24, 0.45); if (Math.random() < 0.5) kit.bits.burst(A, 2, [WARM, WHITE], 2, 1.2, 1, 0.04, 0.3); }
  };

  /** Over the kerb: the box tips, the lamps go home, the beetle sits down under one of them. */
  const spill = (g: Ghost, f: Frame) => {
    const t = g.age, out = g.side * 4.6 * clamp((t - 0.45) / 0.42) ** 1.4, rel = mix(g.rel0, 3.2, smooth(t, 0.02, 0.32)) - Math.max(0, t - 0.42) * speed * 0.8, z = f.hero.z + rel, tip = smooth(t, 0.12, 0.42), k = mix(1, g.two ? 0.66 : 0.82, smooth(t, 0, 0.15)), lot = g.two ? WIDE : HEAP;
    const x = mix(g.x0, g.side * KERB, smooth(t, 0, 0.26)) + out; P.set(x, Math.sin(tip * Math.PI) * 0.5 + tip * 0.35, z); Q.setFromAxisAngle(C.set(0, 0, 1), -g.side * tip * 1.35).multiply(QB.setFromEuler(E.set(0, (g.two ? Math.PI / 2 : g.side * 0.6) - g.side * tip * (g.two ? 1.1 : 0.2), 0))); body(g.two, k, -t * 22); kit.shade(x, z, 1.0, 0.7, P.y, 0.6);
    for (let i = 0; i < lot.length; i++) {
      const [lx, ly, lz, lean] = lot[i], u = clamp((t - 0.1 - i * 0.022) / 0.5), e = u * u * (3 - 2 * u); if (u >= 1) continue; G.set(lx, ly, lz).multiplyScalar(k).applyQuaternion(Q).add(P);
      if (g.n) T.copy(g.homes[i % g.n]); else T.set(g.side * 3.44, 3.9, f.hero.z + 14); G.lerp(T, e); G.y += Math.sin(u * Math.PI) * 1.1; const near = smooth(G.distanceTo(f.camera.position), 2.5, 5); if (near < 0.05) continue;
      loot.lamp(G, QL.setFromAxisAngle(C.set(0, 0, 1), lean + u * 6.28 * (i % 2 ? 1 : -1)), SIZE * mix(k, 0.8, e) * near * (1 - 0.6 * smooth(u, 0.8, 1)), smooth(u, 0, 0.4), near * 0.7, lot[i][4] > 0);
    }
    // off the top in one bow, plop, a lamp comes down on its head
    const u = clamp(t / 0.36), bx = mix(g.x0, g.side * (KERB - 0.75), smooth(u)) + out; H.set(bx, mix(2.2, 0, u * u) + Math.sin(u * Math.PI) * 0.5, z - 0.7); QK.setFromEuler(E.set(0, 0, (1 - u) * g.side * -2 + Math.sin(t * 13) * 0.14 * u)); beetle(f, mix(0.8, 1, smooth(t, 0.2, 0.4)), u < 1 ? 1 : 0, u >= 1); kit.shade(bx, H.z, 0.45, 0.4, H.y, 0.55);
    if (u > 0.6) { at(A, 0, mix(2.0, 1.36, smooth(t, 0.24, 0.42)), 0, 1); loot.lamp(A, QL.copy(QK), 0.98, 1, 0.5); }
  };
  return {
    kinds: ['cart'], draw,
    after(f) { speed = Math.max(6, f.speed); for (const g of ghosts) if (g.on) { g.age += f.g; if (g.age > GONE) g.on = false; else spill(g, f); } minds.sweep(f); },
    reset() { minds.clear(); for (const g of ghosts) g.on = false; },
  };
};
export default make;
