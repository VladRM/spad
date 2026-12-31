/**
 * The 'cart': a low handcart of the looters with big stolen street lanterns that still burn has got loose and rolls down its lane towards him. High on it stands a lime beetle, the actor of the scene: it hauls at the long brake with its whole weight, looks at him in panic, waves, hauls again, in vain: step aside.
 * It is on the road and in its lane from the first moment. It tilts from wheel to wheel, shafts and rope flap, the brake shoe sprays sparks. Never like the scarab: tall, warm, on two big wheels.
 * Two places = a wagon twice as wide with three lanterns and a sack. Far away it is drawn larger, above all higher; its true size from NEAR on.
 * Once he has stepped aside the actor keeps its own `ghost`: it tips over the kerb, the lanterns fly home to the street lamps ahead, one after the other, the beetle sits there with a lantern on its head; over in GONE seconds.
 */
import { BufferGeometry, Color, Euler, Float32BufferAttribute, Quaternion } from 'three';
import { clamp, DUST, hash, Ink, mix, PALE, rnd, smooth, WARM, WHITE, type P3, type Tone } from '../things-ink.ts';
import { Many } from '../things-solid.ts';
import { Memory, V, type Frame, type MakeActor, type Thing } from './kit.ts';
import { plunder } from './plunder.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const OAK = tone('#8E4726'), PINE = tone('#B2662F'), DARK = tone('#6A3622'), IRON = tone('#4A4058'), BRASS = tone('#D9A046'), HEMP = tone('#E0B878'), LINEN = tone('#D8B48A'), FOLD = tone('#A87F5C'), TEAL = tone('#2FA79B'), DEEP = tone('#1C5F66'), LIME = tone('#86CC2C'), BROW = tone('#241438'), TONGUE = tone('#C8323C'), SPARK = tone('#FF6A14'), FIRE = tone('#FFA540');
/** Panes: amber above, a bright flame below; bright, but never white, or the frame drowns in it. */ const PANE: Tone = [2.2, 0.8, 0.13], FLAME: Tone = [3.4, 1.7, 0.42];
/** Kinds of things-solid.ts */ const PAINT = 0, METAL = 2, HOT = 4, WOOD = 7;
const NEAR = 6.5, FAR = 12.5, GONE = 0.88, KERB = 3.2, WHEEL = 0.64, /** the wheels show him their spokes */ TOE = 0.5, FLOOR = 0.6, BENCH = 1.02, /** the beetle against the cart */ BUG = 1.42, DOWN = V(0, -1, 0), UP = V(0, 1, 0);

/** Things with flat faces, one geometry. */
class Solid {
  private readonly at: number[] = []; private readonly nor: number[] = []; private readonly col: number[] = []; private readonly kind: number[] = [];
  private face(a: P3, b: P3, c: P3, d: P3, mid: P3, col: Tone, kind: number) { const n = b.clone().sub(a).cross(d.clone().sub(a)); if (n.lengthSq() < 1e-9) n.copy(c).sub(b).cross(d.clone().sub(b)); n.normalize(); const flip = n.dot(a.clone().add(c).multiplyScalar(0.5).sub(mid)) < 0; if (flip) n.negate(); for (const v of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) { this.at.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z); this.col.push(...col); this.kind.push(kind); } }
  /** Middle, size, turned by (rx, ry, rz). */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: Tone, kind = WOOD, rx = 0, ry = 0, rz = 0) {
    const q = new Quaternion().setFromEuler(new Euler(rx, ry, rz)), m = V(x, y, z), p = (i: number) => V((i & 1 ? 0.5 : -0.5) * w, (i & 2 ? 0.5 : -0.5) * h, (i & 4 ? 0.5 : -0.5) * d).applyQuaternion(q).add(m), c = [0, 1, 2, 3, 4, 5, 6, 7].map(p);
    for (const [a, b, e, f] of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) this.face(c[a], c[b], c[e], c[f], m, col, kind); return this;
  }
  /** Turned round the upright through (x, z) from a profile of [radius, height]; `sag` makes it lean and bulge. */
  turn(line: readonly (readonly [number, number])[], n: number, col: Tone, kind: number, x = 0, z = 0, sag = 0) {
    const p = (r: number, y: number, i: number) => { const a = (i + 0.5) / n * Math.PI * 2, b = r * (1 + sag * Math.sin(i % n * 2.4 + y * 5)); return V(x + Math.sin(a) * b, y, z + Math.cos(a) * b); };
    for (let l = 1; l < line.length; l++) { const [r0, y0] = line[l - 1], [r1, y1] = line[l]; for (let i = 0; i < n; i++) this.face(p(r0, y0, i), p(r0, y0, i + 1), p(r1, y1, i + 1), p(r1, y1, i), V(x, (y0 + y1) / 2 + (Math.abs(y1 - y0) < 0.06 ? (l * 2 > line.length ? -0.2 : 0.2) : 0), z), col, kind); } return this;
  }
  done() { const g = new BufferGeometry(); for (const [n, a, k] of [['position', this.at, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['aKind', this.kind, 1]] as const) g.setAttribute(n, new Float32BufferAttribute(a, k)); return g; }
}
/** Where it stands, for half a bed of w. */
const seat = (w: number) => 0.7 - w;
/** The cart itself, `w` = half of its bed: a flat bed of planks, a heavy beam in front, a bench behind; `sack` = where a sack lies. */
function bed(w: number, sack: number | null) {
  const s = new Solid(), n = Math.round(w * 5); for (let i = 0; i < n; i++) s.box((i + 0.5) / n * 2 * w - w, FLOOR - 0.05, 0, 2 * w / n - 0.02, 0.08, 1.06, i % 2 ? OAK : DARK);
  s.box(0, FLOOR + 0.06, -0.54, 2 * w + 0.06, 0.25, 0.1, PINE); s.box(0, FLOOR + 0.1, 0.54, 2 * w + 0.06, 0.34, 0.08, OAK); s.box(0, WHEEL - 0.12, 0, 2 * w + 0.4, 0.1, 0.1, IRON, METAL);
  for (const e of [-1, 1]) {
    s.box(e * w, FLOOR + 0.1, 0, 0.09, 0.32, 1.1, OAK); s.box(e * (w - 0.08), FLOOR + 0.07, -0.6, 0.07, 0.07, 0.05, IRON, METAL);
    s.box(e * w * 0.62, FLOOR - 0.005, -0.62, 0.22, 0.22, 0.14, IRON, METAL);
  }
  const b = seat(w); s.box(b, (FLOOR + BENCH) / 2, 0.4, 1.0, BENCH - FLOOR, 0.3, DARK); s.box(b, BENCH - 0.03, 0.4, 1.14, 0.08, 0.46, PINE); if (sack === null) return s.done(); const x = sack;
  s.turn([[0.2, FLOOR], [0.31, FLOOR + 0.08], [0.33, FLOOR + 0.2], [0.24, FLOOR + 0.36], [0.09, FLOOR + 0.45]], 8, LINEN, PAINT, x, -0.2, 0.06).turn([[0.1, FLOOR + 0.43], [0.1, FLOOR + 0.48]], 7, FOLD, PAINT, x, -0.2).turn([[0.07, FLOOR + 0.47], [0.17, FLOOR + 0.6], [0, FLOOR + 0.55]], 7, LINEN, PAINT, x, -0.2, 0.12); return s.done();
}
/** Turns about x; radius 1. */
function wheel() {
  const s = new Solid(), n = 14; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; s.box(0, Math.cos(a) * 0.87, Math.sin(a) * 0.87, 0.15, 0.16, 0.42, PINE, WOOD, a); s.box(0, Math.cos(a) * 0.975, Math.sin(a) * 0.975, 0.21, 0.07, 0.45, IRON, METAL, a); }
  for (let i = 0; i < 4; i++) s.box(0, 0, 0, 0.09, 1.7, 0.11, i % 2 ? OAK : PINE, WOOD, i * Math.PI / 4); for (let i = 0; i < 2; i++) s.box(0, 0, 0, 0.3, 0.3, 0.3, i ? BRASS : OAK, i ? METAL : WOOD, i * Math.PI / 4); return s.done();
}
/** A whole street lantern, standing on its foot at the origin, 1.27 high with its ring. */
function lantern() {
  const s = new Solid(), n = 6, post = (i: number, r: number, y: number) => { const a = i / n * Math.PI * 2 + Math.PI / n; return V(Math.sin(a) * r, y, Math.cos(a) * r); };
  s.turn([[0, 0], [0.24, 0], [0.27, 0.05], [0.22, 0.11], [0, 0.11]], n, DEEP, PAINT); s.turn([[0.2, 0.11], [0.235, 0.36]], n, FLAME, HOT).turn([[0.235, 0.36], [0.285, 0.72]], n, PANE, HOT);
  for (let i = 0; i < n; i++) { const a = post(i, 0.215, 0.1), b = post(i, 0.3, 0.73), m = a.clone().add(b).multiplyScalar(0.5), t = i / n * Math.PI * 2 + Math.PI / n; const q = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()).multiply(new Quaternion().setFromAxisAngle(UP, t))); s.box(m.x, m.y, m.z, 0.04, b.distanceTo(a), 0.04, DEEP, PAINT, q.x, q.y, q.z); }
  s.turn([[0, 0.7], [0.4, 0.7], [0.41, 0.76], [0.2, 0.95], [0.12, 0.97]], n, TEAL, PAINT).turn([[0.13, 0.95], [0.13, 1.0], [0.05, 1.04], [0, 1.05]], n, BRASS, METAL);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; s.box(Math.cos(a) * 0.1, 1.15 + Math.sin(a) * 0.1, 0, 0.045, 0.085, 0.045, BRASS, METAL, 0, 0, a); } return s.done();
}
/** The brake: a long dark beam from its shoe up, 1.75 long, with a short cross handle. */
const brake = () => new Solid().box(0, 0.82, 0, 0.15, 1.66, 0.13, OAK).box(0, 0.4, 0, 0.17, 0.1, 0.17, IRON, METAL).box(0, 1.25, 0, 0.17, 0.08, 0.17, IRON, METAL).box(0, 1.7, 0, 0.5, 0.14, 0.14, DARK).box(0, -0.02, 0, 0.3, 0.2, 0.5, IRON, METAL).box(0, -0.13, 0, 0.26, 0.08, 0.44, OAK).done();

/** The row: x, z, lean. They stand on the bed. */
type Lot = readonly (readonly [number, number, number])[];
const ROW2: Lot = [[0.42, -0.14, 0.04], [-0.42, -0.14, -0.04]], ROW3: Lot = [[1.12, -0.14, 0.04], [0.26, -0.14, -0.03], [-0.6, -0.14, 0.03]], SIZE = 0.88, HALF = [0.8, 1.56] as const;

interface Mind { seed: number; puff: number; hz: number; gone: boolean; side: number }
interface Ghost { on: boolean; two: boolean; age: number; x0: number; rel0: number; side: number; seed: number; homes: P3[]; n: number }
/** its legs step back into the dark far away */ const SHIN: [number, number, number] = [1, 1, 1], STREAK = new Float32Array(6), P = V(), H = V(), A = V(), B = V(), C = V(), D = V(), G = V(), T = V(), L0 = V(), L1 = V(), Q = new Quaternion(), QB = new Quaternion(), QK = new Quaternion(), QA = new Quaternion(), QL = new Quaternion(), QW = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ');

const make: MakeActor = async (kit) => {
  const model = await kit.load('drum/cast-street'), bug = kit.shape(model, 'bug', 4), eye = kit.shape(model, 'bugeye', 16), arm = kit.shape(model, 'bugarm', 48), { rod: bar } = plunder(kit);
  // lime over its first orange (copies of this file alone): the two of the ladder are orange, and they ask for something else
  for (const who of [bug, arm]) { const col = who.mesh.geometry.getAttribute('color'); for (let i = 0; i < col.count; i++) { const r = col.getX(i), y = col.getY(i); if (r > 0.2 && r > y * 2.3 && col.getZ(i) < 0.15) { const k = y > 0.22 ? 1.25 : 0.85; col.setXYZ(i, LIME[0] * k, LIME[1] * k, LIME[2] * k); } } }
  const add = (g: BufferGeometry, max: number) => { const m = new Many(g, kit.body.material, max); kit.many.push(m); kit.root.add(m.mesh); return m; }, small = add(bed(HALF[0], null), 5), large = add(bed(HALF[1], -1.2), 5), wheels = add(wheel(), 20), lanterns = add(lantern(), 40), levers = add(brake(), 8);
  const minds = new Memory<Mind>(() => ({ seed: 0, puff: 0, hz: 0, gone: false, side: 1 }), (m, o) => { m.seed = hash(o.id, 5) * 3 + 3; m.puff = 0; m.hz = NaN; m.gone = false; m.side = o.x > 0.1 ? 1 : o.x < -0.1 ? -1 : o.id % 2 ? 1 : -1; });
  const ghosts: Ghost[] = Array.from({ length: 3 }, () => ({ on: false, two: false, age: 0, x0: 0, rel0: 0, side: 1, seed: 0, homes: Array.from({ length: 4 }, () => V()), n: 0 })); let speed = 8.5;

  const rod = (a: P3, b: P3, thick: number, col: Tone | null = null) => { D.copy(b).sub(a); const long = D.length(); if (long < 1e-3) return; QA.setFromUnitVectors(DOWN, D.divideScalar(long)); const i = arm.put(a, QA, thick, long); if (col) arm.color(i, col); };
  const at = (out: P3, x: number, y: number, z: number, size: number) => out.set(x, y, z).multiplyScalar(size).applyQuaternion(QK).add(H);
  /** The beetle at H, turned by QK, its mouth `open`; what its hands do: haul at the brake (L0, L1; `panic` 0..1: one lets go and waves over its head), wave both, or, dizzy, hang down while its eyes roll. */
  const beetle = (f: Frame, size: number, open: number, does: 'haul' | 'wave' | 'dizzy', panic = 0) => {
    bug.put(H, QK, size); const t = f.t, dizzy = does === 'dizzy';
    for (let n = -1; n <= 1; n += 2) {
      const a = t * 13 * n; eye.put(at(A, n * 0.165 + (dizzy ? Math.cos(a) * 0.06 : 0), 0.7 + (dizzy ? Math.sin(a) * 0.06 : 0), -0.445, size), QK, size * (dizzy ? 1 : mix(0.8, 0.6, panic)));
      rod(at(A, n * 0.05, 1.0 + 0.05 * panic, -0.42, size), at(B, n * 0.34, 0.9, -0.36, size), 0.6 * size, BROW);
      const w = Math.sin(t * 15 + n * 2) * 0.12; rod(at(A, n * 0.14, 0.9, -0.05, size), at(B, n * (0.36 + w), 1.26, 0.06 + w, size), 0.55 * size);
      const wave = Math.sin(t * 24 + n);
      if (does === 'haul') { if (n < 0) B.copy(L1); else { at(B, 0.72 + 0.2 * wave, 1.12 + 0.1 * wave, -0.16, size); B.lerp(L0, 1 - panic); } rod(at(A, n * 0.28, 0.44, -0.14, size), B, 1.35 * size); }
      else if (dizzy) rod(at(A, n * 0.3, 0.42, -0.06, size), at(B, n * 0.6, 0.12, -0.3, size), size); else rod(at(A, n * 0.3, 0.44, -0.06, size), at(B, n * (0.72 + 0.1 * wave), 0.95 + 0.18 * wave, -0.14, size), 1.1 * size);
    }
    if (open > 0) { eye.put(at(A, 0, 0.33, -0.36, size), QK, size * 2.1 * open, size * 2.0 * open); bar(at(A, 0, 0.26, -0.45, size), at(B, 0, 0.19, -0.42, size), 1.9 * size * open, TONGUE); }
    if (dizzy) for (let n = 0; n < 3; n++) { const a = t * 6 + n * 2.094; at(A, Math.cos(a) * 0.6, 1.0 + Math.sin(a * 2) * 0.05, Math.sin(a) * 0.35, size); kit.over.spot(Ink.glint, A, 0.22 * size, WHITE, 1, 0, 0, 0, a); }
  };
  /** A point of the cart in the world: at P, turned by Q, k times as large. */
  const on = (out: P3, x: number, y: number, z: number, k: number) => out.set(x, y, z).multiplyScalar(k).applyQuaternion(Q).add(P);
  /** The cart and its wheels; `roll` of the wheels. */
  const body = (two: boolean, k: number, roll: number) => {
    (two ? large : small).put(P, Q, k); const w = HALF[two ? 1 : 0] + 0.2;
    for (let e = -1; e <= 1; e += 2) { on(A, e * w, WHEEL, 0, k); QW.copy(Q).multiply(QB.setFromAxisAngle(UP, e * TOE)).multiply(QB.setFromAxisAngle(C.set(1, 0, 0), roll)); wheels.put(A, QW, WHEEL * k); }
  };
  /** A lantern with its foot at p. It burns, and lights a little round itself. */
  const burn = (p: P3, q: Quaternion, size: number, halo: number, tall = size) => {
    lanterns.light(lanterns.put(p, q, size, tall), 0, 0, 0.45); if (halo < 0.02) return; A.set(0, 0.42 * size, 0).applyQuaternion(q).add(p); A.z += 0.45 * size; kit.under.spot(Ink.glow, A, 1.0 * size, WARM, 0.3 * halo); A.set(0, 0.36 * tall, 0).applyQuaternion(q).add(p); A.z -= 0.42 * size; kit.over.spot(Ink.glow, A, 0.4 * size, FIRE, 0.3 * halo);
  };
  /** The brake: its shoe sits on the wheel on his right, thrown over by `lean`; L0 and L1 = where the hands hold it. */
  const lever = (half: number, k: number, lean: number, tall = 1, far = 0) => { on(G, -half - 0.16 - 0.1 * far, WHEEL * 2 + 0.04, 0.02, k); QL.copy(Q).multiply(QB.setFromAxisAngle(C.set(0, 0, 1), lean)); levers.color(levers.put(G, QL, k, k * tall), WHITE, mix(1, 0.5, far)); L0.set(0, 1.42 * k * tall, 0).applyQuaternion(QL).add(G); L1.set(0, 1.62 * k * tall, 0).applyQuaternion(QL).add(G); };
  /** The two shafts, loose in their irons, and what is left of the rope: a long end whips from one, a short one frays at the other. */
  const shafts = (half: number, k: number, t: number, wild: number) => {
    const w = half * 0.62, y0 = FLOOR - 0.02;
    for (let e = -1; e <= 1; e += 2) {
      const y = y0 - 0.2 + (0.2 * Math.sin(t * 12 + e * 1.3) + 0.08 * Math.sin(t * 27 + e)) * wild; on(A, e * w, y0, -0.62, k); on(B, e * w, y, -1.5, k); bar(A, B, 1.5 * k, PINE); on(T, e * w, y, -1.66, k); on(A, e * w, y + 0.02, -1.44, k); bar(A, T, 2.0 * k, IRON);
      if (e > 0) for (let i = 1; i <= 7; i++) { B.copy(T); const u = i / 7, wag = Math.sin(t * 19 - i * 1.15) * u; on(T, w - u * 0.86, y + 0.04 + wag * 0.32, -1.64 - 0.1 * u + Math.cos(t * 13 - i) * 0.16 * u, k); T.y = Math.max(0.05, T.y); bar(B, T, 0.75 * k, HEMP); }
      else for (let n = -1; n <= 1; n++) { on(A, -w + 0.2, y - 0.04 + n * 0.08, -1.74, k); bar(T, A, 0.45 * k, HEMP); }
    }
  };
  /** Orange streaks from A: `n` of them, out to the side `e`, `big` as they fly. */
  const spray = (f: Frame, seed: number, n: number, e: number, big: number, up: number, thick: number) => {
    for (let i = 0; i < n; i++) {
      const life = f.t * 3.6 + hash(i, seed + e), nth = Math.floor(life), u = life - nth, vx = e * (0.8 + 0.6 * hash(nth, i + e)), vy = up + 0.6 * hash(nth + 7, i - e), vz = 0.2 + 0.5 * hash(nth + 3, i);
      for (let j = 0; j < 2; j++) { const t = Math.max(0, u - j * 0.17); STREAK[j * 3] = A.x + vx * t * big; STREAK[j * 3 + 1] = Math.max(0.04, A.y + (vy * t - 1.3 * t * t) * big); STREAK[j * 3 + 2] = A.z + vz * t * big; }
      kit.over.line(STREAK, 2, thick, thick * 0.4, SPARK, 1 - u * u, 0.3, 0.6);
    }
  };
  /** From the brake shoe, where it can be seen from afar, and a little from under the wheels. */
  const sparks = (half: number, k: number, f: Frame, seed: number, far: number) => {
    for (let e = -1; e <= 1; e += 2) { on(A, e * (half + 0.24), 0, -0.1, k); A.y = 0.08; kit.over.spot(Ink.glow, A, 0.3 * k, SPARK, 0.4); spray(f, seed, 5, e, 0.75 * k, 1.1, 0.024 * k); }
    on(A, -half - 0.24, WHEEL * 2, -0.12, k); kit.over.spot(Ink.glow, A, mix(0.42, 0.65, far) * k, SPARK, 0.7); spray(f, seed + 9, 14, -1, mix(1.25, 1.7, far) * k, 0.9, mix(0.04, 0.085, far) * k);
  };

  const draw = (o: Thing, f: Frame) => {
    const m = minds.of(o, f); if (m.gone) return; const two = o.places.length > 1, half = HALF[two ? 1 : 0], hit = o.state === 'hit', s = o.since, lot = two ? ROW3 : ROW2;
    if (o.state === 'passed') {
      m.gone = true; const g = ghosts.find((x) => !x.on) ?? ghosts[0]; g.on = true; g.two = two; g.age = 0; g.x0 = o.x; g.rel0 = Math.min(0.2, o.z - f.hero.z); g.side = o.x - f.hero.x > 0.1 ? 1 : o.x - f.hero.x < -0.1 ? -1 : m.side; g.seed = m.seed; g.n = 0;
      for (const l of f.v.lamps) if (g.n < 4 && l.z > f.hero.z + 11 && l.z < f.hero.z + 34) g.homes[g.n++].set(-l.side * 3.44, 3.2, l.z); return;
    }
    if (hit && Number.isNaN(m.hz)) { m.hz = Math.max(o.z, f.hero.z + 0.9); m.side = o.x - f.hero.x > 0.2 ? 1 : o.x - f.hero.x < -0.2 ? -1 : m.side; kit.bits.burst(A.set(o.x, 1.2, m.hz - 0.4), 14, [WHITE, WARM, PALE], 4, 2, f.speed * 0.6, 0.07, 0.6); for (let i = 0; i < 7; i++) kit.bits.puff(B.set(o.x + rnd(-0.8, 0.8), 0.2, m.hz), rnd(-2, 2), rnd(0.3, 1), f.speed * 0.5, DUST, rnd(0.3, 0.5), 0.6); }
    const go = hit ? 1 - Math.exp(-s * 6) : 0, z = hit ? m.hz + go * 2.4 : o.z, far = hit ? 0 : smooth(z - f.hero.z, NEAR, FAR), k = mix(1, two ? 1.33 : 1.66, far), beat = z * 2.6 + m.seed, /** slow and heavy, two sways a second */ rock = Math.sin(f.t * Math.PI * 4 + m.seed);
    // from wheel to wheel: one is always on the stones
    const lurch = hit ? Math.sin(s * 14) * 0.3 * Math.exp(-s * 3) : rock * (two ? 0.1 : mix(0.15, 0.18, far)), hop = hit ? Math.sin(clamp(s / 0.4) * Math.PI) * 0.6 : Math.abs(Math.sin(lurch)) * (half + 0.2) + Math.max(0, Math.sin(beat * 1.3)) * 0.04, x = o.x + go * m.side * (two ? 2.4 : 2.1), yaw = m.side * (0.1 + Math.sin(beat * 0.45) * 0.07) * (two ? 0.6 : 1) + go * m.side * (two ? 1.2 : 5.5);
    P.set(x, hop * k, z); Q.setFromAxisAngle(C.set(0, 0, 1), lurch).multiply(QB.setFromEuler(E.set(Math.sin(f.t * 10.5 + m.seed) * 0.07, yaw, 0))); body(two, k, -z / WHEEL);
    if (far > 0) { A.set(x, 2.3 * k, z); kit.hush(A, (half + 1.3) * k, 3.1 * k, far, f.v.part === 2 ? 0.26 : f.v.part === 1 ? 0.42 : 0.6); }
    A.set(x, 1.0 * k, z + 0.9 * k); kit.under.spot(Ink.glow, A, (half + 0.7) * k, WARM, hit ? 0.1 : 0.16); kit.shade(x, z, (half + 0.2) * k, 0.75 * k, hop, 0.8);
    for (let i = 0; i < lot.length; i++) {
      const [lx, lz, lean] = lot[i], jump = Math.max(0, Math.sin(beat * 1.31 + i * 2.4) - 0.7) * 0.2; on(G, lx * (two ? 1 : mix(1, 1.16, far)), FLOOR + jump, lz, k); let sway = lean + lurch * 1.35 + Math.sin(beat * 1.9 + i) * 0.05, size = SIZE * k;
      if (hit) { // they go up and come down round it, whole
        const a = i * 2.4 + m.seed, up = Math.max(0, s - i * 0.03); G.x += Math.cos(a) * 1.5 * up + m.side * up; G.z += (1.4 + Math.sin(a)) * 1.6 * up; G.y = Math.max(0.1, G.y + 3.6 * up - 8 * up * up); sway += up * 6 * (i % 2 ? 1 : -1) * Math.exp(-up); size *= 1 - 0.3 * smooth(up, 0.3, 1); }
      burn(G, QL.setFromEuler(E.set(0, yaw, sway)), size, 1, size * mix(1, 1.06, far));
    }
    // half a second of hauling, its whole weight hung back from the brake; half a second of panic: up on its legs, eyes on him, one arm over its head; and again
    const turn = (f.t + m.seed) % 1, panic = hit ? 0 : smooth(turn, 0.48, 0.57) - smooth(turn, 0.92, 1), jerk = Math.sin(f.t * 26) * 0.04 * (1 - panic), grow = mix(1, two ? 1.5 : 1.26, far), size = BUG * k * grow * (hit ? mix(1, 0.75, smooth(s, 0, 0.4)) : 1), sx = seat(half);
    on(H, sx + mix(0.2, -0.02, panic), BENCH, 0.38, k); H.y += (0.4 + 0.1 * panic + Math.abs(rock) * 0.05) * size; let spin = lurch * 0.6 + mix(-0.42, 0.1 * Math.sin(f.t * 18), panic) + jerk;
    if (hit) { H.x += m.side * s * 2.6; H.y = Math.max(0, H.y + 2 * s - 11 * s * s); H.z += s * 2; spin = s < 0.6 ? s * 10 * m.side : Math.sin(s * 7) * 0.15; }
    lever(half, k, mix(-0.2, 0.06, panic) + jerk, mix(1, two ? 1.5 : 1.3, far), far); QK.setFromEuler(E.set(mix(0.12, -0.18, panic), clamp((H.x - f.hero.x) * 0.1, -0.3, 0.3) + 0.25 * (1 - panic), spin)); beetle(f, size, mix(0.85, 1.12, panic), hit ? s > 0.45 ? 'dizzy' : 'wave' : 'haul', panic); shafts(half, k, f.t, 1);
    if (hit) return; SHIN[0] = SHIN[1] = mix(1, 0.42, far); SHIN[2] = mix(1, 0.5, far); for (let n = -1; n <= 1; n += 2) { at(A, n * 0.16, 0.12, 0, size); on(B, sx - 0.12 + n * 0.34 * mix(1, grow, 0.5), BENCH, 0.3, k); rod(A, B, mix(1.5, 1.1, far) * size, SHIN); } sparks(half, k, f, m.seed, far);
    if (f.g > 0 && (m.puff += f.g) > 0.08) { m.puff = 0; const e = Math.random() < 0.5 ? 1 : -1; kit.bits.puff(A.set(x + e * (half + 0.2) * k, 0.1, z + 0.4), e * 0.6, 0.5, 1, DUST, 0.22, 0.45); }
  };

  /** Over the kerb: the cart tips, the lanterns go home, the beetle sits down under one of them. */
  const spill = (g: Ghost, f: Frame) => {
    const t = g.age, out = g.side * 4.6 * clamp((t - 0.45) / 0.42) ** 1.4, rel = mix(g.rel0, 3.2, smooth(t, 0.02, 0.32)) - Math.max(0, t - 0.42) * speed * 0.8, z = f.hero.z + rel, tip = smooth(t, 0.12, 0.42), k = mix(1, g.two ? 0.66 : 0.82, smooth(t, 0, 0.15)), lot = g.two ? ROW3 : ROW2;
    const x = mix(g.x0, g.side * KERB, smooth(t, 0, 0.26)) + out; P.set(x, Math.sin(tip * Math.PI) * 0.5 + tip * 0.6, z); Q.setFromAxisAngle(C.set(0, 0, 1), -g.side * tip * 1.2).multiply(QB.setFromEuler(E.set(0, g.side * tip * 0.6, 0))); body(g.two, k, -t * 22); lever(HALF[g.two ? 1 : 0], k, tip * 0.5); shafts(HALF[g.two ? 1 : 0], k, t, 1 - tip); kit.shade(x, z, 1.0, 0.7, P.y, 0.6);
    for (let i = 0; i < lot.length; i++) {
      const [lx, lz, lean] = lot[i], u = clamp((t - 0.08 - i * 0.05) / 0.52), e = u * u * (3 - 2 * u); if (u >= 1) continue; on(G, lx, FLOOR, lz, k);
      if (g.n) T.copy(g.homes[i % g.n]); else T.set(g.side * 3.44, 3.2, f.hero.z + 14); G.lerp(T, e); G.y += Math.sin(u * Math.PI) * 1.1; const near = smooth(G.distanceTo(f.camera.position), 2.5, 5); if (near < 0.05) continue;
      burn(G, QL.setFromAxisAngle(C.set(0, 0, 1), lean - g.side * tip * 1.2 * (1 - e) + e * 6.28 * (i % 2 ? 1 : -1)), SIZE * mix(k, 1, e) * near * (1 - 0.5 * smooth(u, 0.8, 1)), near * 1.4);
    }
    // off the bench in one bow, plop, a lantern comes down on its head
    const u = clamp(t / 0.36), bx = mix(g.x0 + seat(HALF[g.two ? 1 : 0]), g.side * (KERB - 0.75), smooth(u)) + out; H.set(bx, mix(BENCH + 0.5, 0, u * u) + Math.sin(u * Math.PI) * 0.6, z - 0.7); QK.setFromEuler(E.set(0, 0, (1 - u) * g.side * -1.6 * smooth(t, 0, 0.08) + Math.sin(t * 13) * 0.14 * u)); beetle(f, mix(0.8, 1.05, u), u < 1 ? 1 : 0, u >= 1 ? 'dizzy' : 'wave'); kit.shade(bx, H.z, 0.45, 0.4, H.y, 0.55);
    if (u > 0.6) { at(G, 0, mix(1.5, 0.86, smooth(t, 0.24, 0.42)) , 0, 1); burn(G, QL.copy(QK), 0.72, 0.6); }
  };
  return {
    kinds: ['cart'], draw,
    after(f) { speed = Math.max(6, f.speed); for (const g of ghosts) if (g.on) { g.age += f.g; if (g.age > GONE) g.on = false; else spill(g, f); } minds.sweep(f); },
    reset() { minds.clear(); for (const g of ghosts) g.on = false; },
  };
};
export default make;
