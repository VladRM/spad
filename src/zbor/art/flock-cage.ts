/**
 * The cage of a pup, in pieces from the very beginning (bar, base, roof, crystal), so that it can burst: whole it is their sum, open they fly apart, each on its own way, worked out from the time alone.
 * Shapes by hand, in the paint of the pups (src/pod/art/things-coat.ts: no haze, so it is as clear at sixty units as near). The middle of the cage is 0; 1.75 high, 1.5 wide; the crystal hangs above it in the air.
 */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Quaternion, Vector3, type Group, type ShaderMaterial } from 'three';
import { Many } from '../../drum-nou/art/things-solid.ts';
import { hash, smooth } from '../../drum-nou/art/things-ink.ts';

/** Kinds of things-coat.ts. */
const PAINT = 0, METAL = 2, OWN = 3;
type P = readonly [number, number, number];
const col = (hex: string) => new Color(hex), AU = col('#F09A1C'), PALE = col('#FFC04A'), DEEP = col('#A85A14'), ROOF = col('#5A4BC4'), ICE = col('#8FF4FF'), CORE = col('#F2FFFF'), SHADE = col('#35B4EE');
const U = new Vector3(), W = new Vector3(), N = new Vector3();
class Shape {
  private readonly at: number[] = []; private readonly nor: number[] = []; private readonly tint: number[] = []; private readonly kind: number[] = [];
  /** Flat, seen from both sides; `out` = which way it looks. */
  tri(a: P, b: P, c: P, color: Color, kind: number, out?: P) { U.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); W.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); N.crossVectors(U, W).normalize(); if (out && N.x * out[0] + N.y * out[1] + N.z * out[2] < 0) N.negate(); for (const p of [a, b, c]) { this.at.push(...p); this.nor.push(N.x, N.y, N.z); this.tint.push(color.r, color.g, color.b); this.kind.push(kind); } }
  quad(a: P, b: P, c: P, d: P, color: Color, kind: number, out?: P) { this.tri(a, b, c, color, kind, out); this.tri(a, c, d, color, kind, out); }
  /** Turned round the upright axis: rows of [radius, height], a colour for each band. */
  turned(rows: readonly (readonly [number, number])[], sides: number, paint: (row: number, side: number) => readonly [Color, number]) {
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < sides; i++) { const [r0, y0] = rows[r], [r1, y1] = rows[r + 1], a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2, m = (a + b) / 2, up = (r0 - r1) / Math.max(1e-3, Math.abs(y1 - y0)), p = (t: number, q: number, y: number): P => [Math.sin(t) * q, y, Math.cos(t) * q], [c, k] = paint(r, i); this.quad(p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1), c, k, [Math.sin(m), Math.abs(y1 - y0) < 1e-3 ? (y0 > 0 ? 9 : -9) : up * Math.sign(y1 - y0), Math.cos(m)]); }
  }
  done() { const g = new BufferGeometry(), n = this.kind.length, f = (a: number[], s: number) => new BufferAttribute(new Float32Array(a), s); g.setAttribute('position', f(this.at, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('aCol', f(this.tint, 3)); g.setAttribute('aKind', f(this.kind, 1)); g.setIndex(Array.from({ length: n }, (_, i) => i)); return g; }
}
const BARS = 11, /** how far out a bar stands at the height y */ belly = (y: number) => 0.6 + 0.09 * Math.cos((y + 0.13) * 2.4);
function bar() { const s = new Shape(), n = 5, y0 = -0.7, y1 = 0.46, sides = 5, r = 0.042, p = (i: number, k: number): P => { const y = y0 + (y1 - y0) * i / n, a = k / sides * Math.PI * 2; return [Math.sin(a) * r, y, belly(y) + Math.cos(a) * r]; }; for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) { const a = (k + 0.5) / sides * Math.PI * 2; s.quad(p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k), i === 2 ? PALE : AU, METAL, [Math.sin(a), 0, Math.cos(a)]); } return s.done(); }
function base() { const s = new Shape(); s.turned([[0.0, -0.9], [0.3, -0.88], [0.66, -0.78], [0.74, -0.76], [0.74, -0.68], [0.64, -0.66], [0, -0.66]], 14, (r) => [r === 1 ? DEEP : r === 3 ? PALE : AU, METAL]); return s.done(); }
function roof() { const s = new Shape(); s.turned([[0.6, 0.42], [0.77, 0.42], [0.77, 0.5], [0.52, 0.62], [0.27, 0.8], [0.1, 0.98], [0.1, 1.02], [0.05, 1.05], [0, 1.14]], 14, (r, i) => r < 2 ? [r ? PALE : DEEP, METAL] : r < 5 ? (i % 2 ? [AU, METAL] : [ROOF, PAINT]) : [AU, METAL]); return s.done(); }
/** A long drop of light with six edges: one side of every edge pale, one deep. */
function crystal() { const s = new Shape(), n = 6; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, m = (a + b) / 2, c: P = [Math.sin(a) * 0.115, 0.03, Math.cos(a) * 0.115], d: P = [Math.sin(b) * 0.115, 0.03, Math.cos(b) * 0.115], o: P = [Math.sin(m), 0, Math.cos(m)]; s.tri(c, d, [0, 0.21, 0], i % 2 ? CORE : ICE, OWN, o); s.tri(c, d, [0, -0.17, 0], i % 2 ? ICE : SHADE, OWN, o); } return s.done(); }

const M = new Matrix4(), M2 = new Matrix4(), Q = new Quaternion(), Q2 = new Quaternion(), A = new Vector3(), B = new Vector3(), S = new Vector3(), YY = new Vector3(0, 1, 0), ONE = new Vector3(1, 1, 1);
/** Seconds in which the pieces are seen. */
export const BURST = 1.05, HIGH = 1.36;
export class Cages {
  readonly many: readonly Many[]; private readonly bars: Many; private readonly base: Many; private readonly roof: Many; private readonly gem: Many;
  constructor(root: Group, coat: ShaderMaterial, most = 6) { const make = (g: BufferGeometry, n: number) => { const m = new Many(g, coat, n); m.mesh.receiveShadow = false; m.mesh.renderOrder = 2; root.add(m.mesh); return m; }; this.bars = make(bar(), most * BARS); this.base = make(base(), most); this.roof = make(roof(), most); this.gem = make(crystal(), most); this.many = [this.bars, this.base, this.roof, this.gem]; }
  begin() { for (const m of this.many) m.begin(); }
  end() { for (const m of this.many) m.end(); }
  private put(m: Many, flash: number) { const i = m.put(A, Q); m.mesh.setMatrixAt(i, M); m.light(i, 0, 0, flash); }
  /** Whole; `q` = how it swings; `dim` 0..1: he flew past it. */
  shut(p: Vector3, q: Quaternion, t: number, seed: number, dim: number) {
    const f = dim > 0 ? -dim : 0; M.compose(p, q, ONE); this.put(this.base, f); this.put(this.roof, f); M2.copy(M); for (let i = 0; i < BARS; i++) { M.copy(M2).multiply(TURN[i]); this.put(this.bars, f); }
    if (dim < 1) { A.set(0, HIGH + 0.05 * Math.sin(t * 2.6 + seed), 0).applyQuaternion(q).add(p); M.compose(A, Q.setFromAxisAngle(YY, t * 1.6 + seed), S.setScalar(1 - dim)); this.put(this.gem, 0); }
  }
  /** `s` seconds after the blow: bars out like petals, the roof up like a top, the base down. `on`: the pieces are carried on with him a little, so that he sees them fly. */
  burst(p: Vector3, s: number, seed: number, on: number) {
    if (s >= BURST) return; const k = 1 - smooth(s, BURST * 0.6, BURST), out = (1 - Math.exp(-s * 3.4)) / 3.4, hot = Math.max(0, 1 - s * 5) * 1.3, z = on * s;
    for (let i = 0; i < BARS; i++) { const a = i / BARS * Math.PI * 2 + 0.2, h = hash(i, seed), g = hash(i + 7, seed), v = 7 + 3 * h; B.set(Math.sin(a), 0, Math.cos(a)); A.copy(p).addScaledVector(B, 0.6 + v * out); A.y += (1.5 + 2.5 * g) * s - 7 * s * s; A.z += z; Q.setFromAxisAngle(S.set(Math.cos(a), 0.4 * h, -Math.sin(a)).normalize(), (9 + 5 * g) * s).multiply(Q2.setFromAxisAngle(YY, a)); M.compose(A, Q, S.setScalar(k)).multiply(BACK); this.put(this.bars, hot); }
    A.copy(p); A.y += 5.6 * s - 6.5 * s * s; A.x += 1.6 * s * Math.sign(hash(3, seed)); A.z += z; Q.setFromAxisAngle(S.set(0.35 * hash(5, seed), 0, 1).normalize(), -1.5 * s * Math.sign(hash(3, seed))).multiply(Q2.setFromAxisAngle(YY, s * 21)); M.compose(A, Q, S.setScalar(k)); this.put(this.roof, hot * 0.6);
    A.copy(p); A.y -= 1.2 * s + 8 * s * s; A.z += z; Q.setFromAxisAngle(S.set(1, 0, hash(9, seed)).normalize(), 2.6 * s); M.compose(A, Q, S.setScalar(k)); this.put(this.base, hot * 0.4);
  }
}
const TURN = Array.from({ length: BARS }, (_, i) => new Matrix4().makeRotationY(i / BARS * Math.PI * 2 + 0.2)), /** a flying bar turns about its own middle */ BACK = new Matrix4().makeTranslation(0, 0, -0.66);
