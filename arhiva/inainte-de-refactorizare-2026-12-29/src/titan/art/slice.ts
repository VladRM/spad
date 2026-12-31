/**
 * Cuts a mesh in two along a plane: every shell of it must be closed; several shells may overlap and be of any shape.
 *   const cut = slice(geometry, normal, distance);     // the plane is normal · p = distance, in geometry coordinates; null = it misses
 *   cut.front  the half on the side of the normal, cut.back the other one: closed, their flat faces included (vertex colour CUT);  cut.face  both flat faces alone
 * position, normal and colour are carried along (colour with 3 or 4 numbers). The caller disposes the three geometries.
 * What does not depend on the plane is remembered per geometry: call prepare() while loading, then a cut of 3000 triangles takes about a millisecond.
 * A geometry whose positions are rewritten (a posed puppet) keeps what was prepared as long as its index stays.
 */
import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2, Vector3 } from 'three';
import type { Slice } from '../types.ts';

/** Colour of a fresh cut face; the 4th number tells the shader of props.ts that it is one. */
export const CUT = [0.27, 0.9, 1, 2] as const;

interface Topology { index: ArrayLike<number>; /** vertex -> number of its place in space */ weld: Int32Array; places: number; /** a vertex of each place */ of: Int32Array; /** place -> shell */ shell: Int32Array }
const known = new WeakMap<BufferGeometry, Topology>();

/** Vertices with the same position become one place, connected places one shell. */
export function prepare(g: BufferGeometry): Topology {
  const old = known.get(g); if (old) return old;
  const p = g.attributes.position.array, n = g.attributes.position.count, weld = new Int32Array(n), at = new Map<string, number>(), of: number[] = [];
  let size = 0; for (let i = 0; i < n * 3; i++) size = Math.max(size, Math.abs(p[i])); const grid = 2e5 / (size || 1), q = (x: number) => Math.round(x * grid) + 0;
  for (let i = 0; i < n; i++) { const key = `${q(p[i * 3])},${q(p[i * 3 + 1])},${q(p[i * 3 + 2])}`; let w = at.get(key); if (w === undefined) { at.set(key, w = at.size); of.push(i); } weld[i] = w; }
  const index = g.index?.array ?? Uint32Array.from({ length: n }, (_, i) => i), root = Int32Array.from({ length: at.size }, (_, i) => i);
  const find = (i: number) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) { const a = find(weld[index[i]]); root[find(weld[index[i + 1]])] = a; root[find(weld[index[i + 2]])] = a; }
  for (let i = 0; i < root.length; i++) root[i] = find(i);
  const t = { index, weld, places: at.size, of: Int32Array.from(of), shell: root }; known.set(g, t); return t;
}

/** One half while it grows. The arrays stay for the next cut. */
class Half {
  pos = new Float32Array(0); nor = this.pos; col = this.pos; idx = new Uint32Array(0); map = new Int32Array(0); v = 0; i = 0;
  start(vertices: number, extra: number, indices: number, k: number) {
    const n = vertices + extra;
    if (this.pos.length < n * 3) { this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); }
    if (this.col.length < n * k) this.col = new Float32Array(n * k);
    if (this.idx.length < indices) this.idx = new Uint32Array(indices);
    if (this.map.length < vertices) this.map = new Int32Array(vertices); this.map.fill(-1, 0, vertices); this.v = this.i = 0;
  }
  room(v: number, i: number, k: number) {
    const more = (a: Float32Array<ArrayBuffer>, n: number) => { if (a.length >= n) return a; const b = new Float32Array(Math.ceil(n * 1.3)); b.set(a); return b; };
    this.pos = more(this.pos, (this.v + v) * 3); this.nor = more(this.nor, (this.v + v) * 3); this.col = more(this.col, (this.v + v) * k);
    if (this.idx.length < this.i + i) { const b = new Uint32Array(Math.ceil((this.i + i) * 1.3)); b.set(this.idx); this.idx = b; }
  }
  done(k: number, v0 = 0, i0 = 0) {
    const g = new BufferGeometry(), n = this.v - v0, idx = n > 65535 ? new Uint32Array(this.i - i0) : new Uint16Array(this.i - i0);
    for (let i = 0; i < idx.length; i++) idx[i] = this.idx[i0 + i] - v0;
    g.setAttribute('position', new BufferAttribute(this.pos.slice(v0 * 3, this.v * 3), 3)); g.setAttribute('normal', new BufferAttribute(this.nor.slice(v0 * 3, this.v * 3), 3));
    g.setAttribute('color', new BufferAttribute(this.col.slice(v0 * k, this.v * k), k)); g.setIndex(new BufferAttribute(idx, 1)); return g;
  }
}
const front = new Half(), back = new Half(), flat = new Half();
let far = new Float32Array(0);
interface Loop { at: number[]; pts: Vector2[]; area: number; shell: number; holes: Loop[] }

export const slice: Slice = (g, normal, distance) => {
  const topo = prepare(g), { index, weld, places, of, shell } = topo, P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color?.array, k = g.attributes.color?.itemSize ?? 3;
  const count = g.attributes.position.count, nx = normal.x, ny = normal.y, nz = normal.z;
  if (far.length < places) far = new Float32Array(places);
  let lo = Infinity, hi = -Infinity, size = 0;
  for (let i = 0; i < places; i++) { const o = of[i] * 3, x = P[o], y = P[o + 1], z = P[o + 2], d = far[i] = nx * x + ny * y + nz * z - distance; if (d < lo) lo = d; if (d > hi) hi = d; size = Math.max(size, Math.abs(x), Math.abs(y), Math.abs(z)); }
  const eps = size * 1e-6; if (!(hi > eps && lo < -eps)) return null;
  let crossed = 0;
  for (let i = 0; i < index.length; i += 3) { const s = +(far[weld[index[i]]] >= 0) + +(far[weld[index[i + 1]]] >= 0) + +(far[weld[index[i + 2]]] >= 0); if (s === 1 || s === 2) crossed++; }
  front.start(count, crossed * 2, index.length + crossed * 6, k); back.start(count, crossed * 2, index.length + crossed * 6, k); flat.start(0, 0, 0, k);

  const keep = (h: Half, i: number) => {
    let m = h.map[i]; if (m >= 0) return m;
    m = h.map[i] = h.v++;
    for (let c = 0; c < 3; c++) { h.pos[m * 3 + c] = P[i * 3 + c]; h.nor[m * 3 + c] = N[i * 3 + c]; }
    for (let c = 0; c < k; c++) h.col[m * k + c] = C ? C[i * k + c] : 1; return m;
  };
  // A vertex on the plane counts as in front of it, so an edge is either cut or not, and every outline closes, whatever lies on the plane.
  const nodes = new Map<number, number>(), spot: number[] = [], shells: number[] = [], from: number[] = [], to: number[] = [];
  const node = (a: number, b: number) => {
    let i = weld[a], j = weld[b]; if (i > j) { const u = i; i = j; j = u; }
    const key = i * places + j; let n = nodes.get(key);
    if (n === undefined) { const t = far[i] / (far[i] - far[j]), x = of[i] * 3, y = of[j] * 3; nodes.set(key, n = spot.length / 3); for (let c = 0; c < 3; c++) spot.push(P[x + c] + (P[y + c] - P[x + c]) * t); shells.push(shell[i]); } return n;
  };
  const add = (h: Half, a: number, b: number, n: number) => {
    const m = h.v++, d = far[weld[a]], t = d / (d - far[weld[b]]); let l = 0;
    for (let c = 0; c < 3; c++) { h.pos[m * 3 + c] = spot[n * 3 + c]; const q = h.nor[m * 3 + c] = N[a * 3 + c] + (N[b * 3 + c] - N[a * 3 + c]) * t; l += q * q; }
    l = 1 / (Math.sqrt(l) || 1); for (let c = 0; c < 3; c++) h.nor[m * 3 + c] *= l;
    for (let c = 0; c < k; c++) h.col[m * k + c] = C ? C[a * k + c] + (C[b * k + c] - C[a * k + c]) * t : 1; return m;
  };
  const tri = (h: Half, a: number, b: number, c: number) => { h.idx[h.i++] = a; h.idx[h.i++] = b; h.idx[h.i++] = c; };
  for (let i = 0; i < index.length; i += 3) {
    let a = index[i], b = index[i + 1], c = index[i + 2]; const A = far[weld[a]] >= 0, B = far[weld[b]] >= 0, D = far[weld[c]] >= 0;
    if (A === B && B === D) { const h = A ? front : back; tri(h, keep(h, a), keep(h, b), keep(h, c)); continue; }
    if (A === D) { const t = a; a = b; b = c; c = t; } else if (A === B) { const t = c; c = b; b = a; a = t; }      // a is now alone on its side
    const inFront = far[weld[a]] >= 0, one = inFront ? front : back, two = inFront ? back : front, p = node(a, b), q = node(a, c);
    tri(one, keep(one, a), add(one, a, b, p), add(one, a, c, q));
    const b2 = keep(two, b), c2 = keep(two, c), p2 = add(two, a, b, p), q2 = add(two, a, c, q); tri(two, p2, b2, c2); tri(two, p2, c2, q2);
    from.push(inFront ? q : p); to.push(inFront ? p : q);       // direction of the outline that closes the front half
  }

  // ── outlines of the cut, seen against the normal: outer ones run counterclockwise, holes clockwise
  const next = new Int32Array(from.length).fill(-1), first = new Int32Array(spot.length / 3).fill(-1);
  for (let i = 0; i < from.length; i++) { next[i] = first[from[i]]; first[from[i]] = i; }
  const u = Math.abs(ny) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0); u.cross(normal).normalize(); const v = new Vector3().crossVectors(u, normal), loops: Loop[] = [];
  const flatX = (n: number) => u.x * spot[n * 3] + u.y * spot[n * 3 + 1] + u.z * spot[n * 3 + 2], flatY = (n: number) => v.x * spot[n * 3] + v.y * spot[n * 3 + 1] + v.z * spot[n * 3 + 2];
  for (let s = 0; s < from.length; s++) {
    const start = from[s]; let n = start, edge = first[n]; if (edge < 0) continue;
    const l: Loop = { at: [], pts: [], area: 0, shell: shells[n], holes: [] };
    while (edge >= 0) {
      first[n] = next[edge]; const x = flatX(n), y = flatY(n), last = l.pts[l.pts.length - 1];
      if (!last || Math.abs(last.x - x) + Math.abs(last.y - y) > eps) { l.at.push(n); l.pts.push(new Vector2(x, y)); }
      n = to[edge]; if (n === start) break; edge = first[n];
    }
    while (l.pts.length > 1 && Math.abs(l.pts[0].x - l.pts[l.pts.length - 1].x) + Math.abs(l.pts[0].y - l.pts[l.pts.length - 1].y) <= eps) { l.pts.pop(); l.at.pop(); }
    if (l.pts.length < 3) { if (first[start] >= 0) s--; continue; }
    l.area = ShapeUtils.area(l.pts); if (Math.abs(l.area) > eps * eps) loops.push(l); if (first[start] >= 0) s--;
  }
  const outer = loops.filter((l) => l.area > 0);
  for (const h of loops) if (h.area <= 0) {
    let best: Loop | null = null;
    for (const o of outer) if (o.shell === h.shell && o.area >= -h.area && (!best || o.area < best.area) && inside(h.pts[0], o.pts)) best = o;
    if (best) best.holes.push(h);
    else { h.pts.reverse(); h.at.reverse(); outer.push(h); h.area = -h.area; h.holes = []; }        // inside out: better a face too many than a hole
  }
  for (const o of outer) {
    const at = o.holes.length ? o.at.concat(...o.holes.map((h) => h.at)) : o.at, n = at.length;
    const faces = !o.holes.length && convex(o.pts) ? null : ShapeUtils.triangulateShape(o.pts, o.holes.map((h) => h.pts)), m = faces ? faces.length : n - 2;
    for (const h of [front, back, flat]) h.room(n * 2, m * 6, k);
    const a = cap(front, at, -1), b = cap(back, at, 1), c = cap(flat, at, -1), d = cap(flat, at, 1);
    for (let i = 0; i < m; i++) { const x = faces ? faces[i][0] : 0, y = faces ? faces[i][1] : i + 1, z = faces ? faces[i][2] : i + 2; tri(front, a + x, a + y, a + z); tri(back, b + x, b + z, b + y); tri(flat, c + x, c + y, c + z); tri(flat, d + x, d + z, d + y); }
  }
  function cap(h: Half, at: number[], s: number) {
    const v0 = h.v;
    for (const n of at) { const m = h.v++; for (let c = 0; c < 3; c++) h.pos[m * 3 + c] = spot[n * 3 + c]; h.nor[m * 3] = nx * s; h.nor[m * 3 + 1] = ny * s; h.nor[m * 3 + 2] = nz * s; for (let c = 0; c < k; c++) h.col[m * k + c] = CUT[c]; } return v0;
  }
  return { front: front.done(k), back: back.done(k), face: flat.done(k) };
};

function inside(p: Vector2, poly: Vector2[]) {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a.y > p.y !== b.y > p.y && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) odd = !odd; }
  return odd;
}
/** Runs once around and never turns right. */
function convex(p: Vector2[]) {
  let turn = 0;
  for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n], c = p[(i + 2) % n], x = b.x - a.x, y = b.y - a.y, z = c.x - b.x, w = c.y - b.y, s = x * w - y * z; if (s < -1e-9 * (Math.abs(x) + Math.abs(y)) * (Math.abs(z) + Math.abs(w))) return false; turn += Math.atan2(s, x * z + y * w); }
  return turn < 7;
}
/** Volume, and its middle in `out`, of a closed mesh. */
export function volume(g: BufferGeometry, out?: Vector3): number {
  const p = g.attributes.position.array, idx = g.index!.array; let v = 0, x = 0, y = 0, z = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ax = p[a], ay = p[a + 1], az = p[a + 2], bx = p[b], by = p[b + 1], bz = p[b + 2], cx = p[c], cy = p[c + 1], cz = p[c + 2];
    const d = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx); v += d; x += d * (ax + bx + cx); y += d * (ay + by + cy); z += d * (az + bz + cz);
  }
  if (out) { if (Math.abs(v) > 1e-9) out.set(x, y, z).multiplyScalar(1 / (4 * v)); else out.set(0, 0, 0); } return v / 6;
}
