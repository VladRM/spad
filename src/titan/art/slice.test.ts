import { BoxGeometry, BufferAttribute, BufferGeometry, IcosahedronGeometry, SphereGeometry, TorusKnotGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CUT, prepare, slice, volume } from './slice.ts';

/** Several geometries as one, with colours. */
function join(...all: BufferGeometry[]): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const g of all) { const b = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); const n = g.attributes.position.count; for (const i of g.index?.array ?? Array.from({ length: n }, (_, k) => k)) idx.push(i + b); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(pos.length / 3 * 4).fill(0.5), 4)); g.setIndex(idx); return g;
}
/** Sums that are zero for every closed surface, whatever the origin: area vectors. */
export function open(g: BufferGeometry): number {
  const p = g.attributes.position, a = new Vector3(), b = new Vector3(), c = new Vector3(), sum = new Vector3(), idx = g.index!.array; let area = 0;
  for (let i = 0; i < idx.length; i += 3) { a.fromBufferAttribute(p, idx[i]); b.fromBufferAttribute(p, idx[i + 1]).sub(a); c.fromBufferAttribute(p, idx[i + 2]).sub(a); b.cross(c); area += b.length(); sum.add(b); }
  return sum.length() / (area || 1);
}
/** Places where an edge has no partner running the other way. */
function torn(g: BufferGeometry): number {
  const p = g.attributes.position.array, idx = g.index!.array, key = (i: number) => [0, 1, 2].map((c) => Math.round(p[i * 3 + c] * 1e5)).join(), edges = new Map<string, number>();
  for (let i = 0; i < idx.length; i += 3) for (let e = 0; e < 3; e++) { const a = key(idx[i + e]), b = key(idx[i + (e + 1) % 3]); if (a === b) continue; const up = a < b; edges.set(up ? `${a}|${b}` : `${b}|${a}`, (edges.get(up ? `${a}|${b}` : `${b}|${a}`) ?? 0) + (up ? 1 : -1)); }
  return [...edges.values()].filter((n) => n !== 0).length;
}
const check = (g: BufferGeometry, n: Vector3, d: number, rel = 1e-4) => {
  const s = slice(g, n, d)!; expect(s).not.toBeNull(); const all = volume(g), a = volume(s.front), b = volume(s.back);
  expect(Math.abs(a + b - all) / all).toBeLessThan(rel); expect(a).toBeGreaterThan(-1e-6 * all); expect(b).toBeGreaterThan(-1e-6 * all);
  expect(open(s.front)).toBeLessThan(1e-4); expect(open(s.back)).toBeLessThan(1e-4); expect(open(s.face)).toBeLessThan(1e-4);
  const side = (h: BufferGeometry, k: number) => { const p = h.attributes.position, v = new Vector3(); for (let i = 0; i < p.count; i++) expect(k * (v.fromBufferAttribute(p, i).dot(n) - d)).toBeGreaterThan(-1e-4); };
  side(s.front, 1); side(s.back, -1); return s;
};

describe('slice', () => {
  const box = join(new BoxGeometry(2, 2, 2)), knot = join(new TorusKnotGeometry(1, 0.3, 60, 9)), many = join(new BoxGeometry(2, 2, 2), new IcosahedronGeometry(1.2, 2), new TorusKnotGeometry(1.4, 0.2, 80, 8), new BoxGeometry(0.4, 5, 0.4), new SphereGeometry(0.7, 12, 9).translate(2, 0.3, 0));
  it('halves a box: volumes, colours, faces', () => {
    const s = check(box, new Vector3(1, 0, 0), 0.25); expect(volume(s.front)).toBeCloseTo(3, 4); expect(volume(s.back)).toBeCloseTo(5, 4); expect(torn(s.front) + torn(s.back)).toBe(0);
    const c = s.face.attributes.color; expect(c.getW(0)).toBe(CUT[3]); expect(s.front.attributes.color.getX(0)).toBe(0.5);
    const n = s.face.attributes.normal; expect(new Set(Array.from({ length: n.count }, (_, i) => n.getX(i)))).toEqual(new Set([-1, 1])); expect(volume(s.face)).toBeCloseTo(0, 5);
  });
  it('misses politely', () => { expect(slice(box, new Vector3(0, 1, 0), 1.5)).toBeNull(); expect(slice(box, new Vector3(0, 1, 0), 1)).toBeNull(); expect(slice(box, new Vector3(0, 1, 0), -1)).toBeNull(); });
  it('takes planes through corners and along edges', () => {
    const q = Math.SQRT1_2; for (const [n, d] of [[[q, q, 0], 0], [[q, 0, -q], 0], [[1, 1, 1], 0], [[0, 1, 0], 0], [[1, 1, 1], 1]] as const) { const v = new Vector3(...n), l = v.length(); const s = check(box, v.divideScalar(l), d / l); expect(torn(s.front) + torn(s.back)).toBe(0); }
    const ball = join(new SphereGeometry(1, 16, 12)); for (const n of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) check(ball, new Vector3(...(n as [number, number, number])), 0);
  });
  it('cuts holes, knots and heaps of overlapping shells at any angle', () => {
    let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
    for (let i = 0; i < 60; i++) { const n = new Vector3(r(), r(), r()).normalize(); check(knot, n, r() * 0.8); check(many, n, r() * 0.9); }
    const pipe = join(new TorusKnotGeometry(1, 0.3, 60, 9)); expect(slice(pipe, new Vector3(0, 0, 1), 0)!.face.index!.count).toBeGreaterThan(20);
  });
  it('is quick', () => {
    const big = join(new TorusKnotGeometry(1, 0.3, 150, 10)); prepare(big); const n = new Vector3(0.3, 0.8, 0.2).normalize(); for (let i = 0; i < 40; i++) slice(big, n, i / 100);
    const t0 = performance.now(); for (let i = 0; i < 20; i++) slice(big, n, i / 40); const ms = (performance.now() - t0) / 20; console.log(`slice of ${big.index!.count / 3} triangles: ${ms.toFixed(2)} ms`); expect(ms).toBeLessThan(6);
  });
});
