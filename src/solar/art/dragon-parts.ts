/** Shapes of the Sun Dragon that are made in code: the golden solar collector at the root of each wing (rim, eight panes, lens, cracks) and the shutters over the sun in his chest. All face +z, radius 1. */
import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { srgb } from '../../comun/load.ts';

type P = [number, number, number];
class Faces {
  private readonly pos: number[] = []; private readonly col: number[] = []; private readonly c = new Color();
  add(hex: string, ...p: P[]) { this.c.set(hex); for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) { this.pos.push(...q); this.col.push(this.c.r, this.c.g, this.c.b); } return this; }
  box(hex: string, dark: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
    const a: P = [x0, y0, z1], b: P = [x1, y0, z1], c: P = [x1, y1, z1], d: P = [x0, y1, z1], e: P = [x0, y0, z0], f: P = [x1, y0, z0], g: P = [x1, y1, z0], h: P = [x0, y1, z0];
    return this.add(hex, a, b, c, d).add(dark, b, f, g, c).add(dark, e, a, d, h).add(hex, d, c, g, h).add(dark, e, f, b, a);
  }
  done() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3)); g.computeVertexNormals(); return g; }
}
const at = (r: number, a: number, z: number): P => [r * Math.sin(a), r * Math.cos(a), z], TAU = Math.PI * 2;
export const PANES = 8;

/** Rim, back and the arm that holds it to the wing. */
export function collectorRim() {
  const f = new Faces(), N = 16;
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, b = (i + 1) / N * TAU, tone = ['#FFD36B', '#F6BD48', '#E3A038', '#C98429', '#B97424', '#CB882C', '#EDB143', '#FFD877'][Math.floor(i / 2) % 8];
    f.add(tone, at(1.04, a, 0.2), at(0.95, a, 0.38), at(0.95, b, 0.38), at(1.04, b, 0.2)); f.add('#FFDF8A', at(0.95, a, 0.38), at(0.8, a, 0.36), at(0.8, b, 0.36), at(0.95, b, 0.38)); f.add('#8E5520', at(0.8, a, 0.36), at(0.74, a, 0.12), at(0.74, b, 0.12), at(0.8, b, 0.36));
    f.add('#A9682A', at(1.0, a, -0.12), at(1.04, a, 0.2), at(1.04, b, 0.2), at(1.0, b, -0.12)); f.add('#4A2A22', at(0.76, a, 0.1), [0, 0, -0.05], at(0.76, b, 0.1)); f.add('#5A3326', at(1.0, b, -0.12), at(0.5, b, -0.42), at(0.5, a, -0.42), at(1.0, a, -0.12));
  }
  // four golden clasps like the rays of a sun
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU, w = 0.17; f.add('#FFE08C', at(0.72, a, 0.5), at(0.98, a - w, 0.44), at(1.34, a, 0.2)); f.add('#D89530', at(0.72, a, 0.5), at(1.34, a, 0.2), at(0.98, a + w, 0.44)); f.add('#A9682A', at(1.34, a, 0.2), at(0.98, a - w, 0.44), at(0.98, a - w, 0.1)); f.add('#A9682A', at(0.98, a + w, 0.1), at(0.98, a + w, 0.44), at(1.34, a, 0.2)); }
  return f.done();
}
/** One of the eight glass panes; its colour comes from the instance. */
export function collectorPane() {
  const f = new Faces(), a = 0.035, b = TAU / PANES - 0.035, m = (a + b) / 2;
  f.add('#FFFFFF', at(0.3, a, 0.13), at(0.3, b, 0.13), at(0.53, m, 0.19)).add('#E8E0D0', at(0.3, b, 0.13), at(0.76, b, 0.26), at(0.53, m, 0.19)).add('#FFFFFF', at(0.76, b, 0.26), at(0.76, a, 0.26), at(0.53, m, 0.19)).add('#F2EADA', at(0.76, a, 0.26), at(0.3, a, 0.13), at(0.53, m, 0.19));
  return f.done();
}
export function collectorLens() { const g = new IcosahedronGeometry(0.27, 1); g.scale(1, 1, 0.6); g.translate(0, 0, 0.22); const n = g.attributes.position.count; g.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.deleteAttribute('uv'); return g; }
/** Dark jagged lines over the panes. */
export function collectorCrack() {
  const f = new Faces(), line = (...p: [number, number][]) => { for (let i = 0; i < p.length - 1; i++) { const [x, y] = p[i], [u, v] = p[i + 1], l = Math.hypot(u - x, v - y), w = 0.045 * (1 - i / p.length) + 0.012, nx = -(v - y) / l * w, ny = (u - x) / l * w, z = (q: number, r: number) => 0.2 + 0.16 * Math.min(1, Math.hypot(q, r)); f.add('#1A0D12', [x + nx, y + ny, z(x, y) + 0.04], [x - nx, y - ny, z(x, y) + 0.04], [u - nx * 0.6, v - ny * 0.6, z(u, v) + 0.04], [u + nx * 0.6, v + ny * 0.6, z(u, v) + 0.04]); } };
  line([0.1, 0.05], [0.32, 0.22], [0.36, 0.45], [0.6, 0.62]); line([0.32, 0.22], [0.58, 0.2], [0.85, 0.32]); line([0.05, -0.1], [-0.12, -0.36], [0.02, -0.55], [-0.12, -0.86]); line([-0.12, -0.36], [-0.4, -0.42], [-0.62, -0.62]);
  return f.done();
}
/** Half of the golden shield before the sun in his chest: right half, hinge at x = 0.86; turned by half a turn it is the other half. */
export function shutter() {
  const f = new Faces(), z = 0.1, e: P[] = [[0.02, 1.08, z], [0.5, 0.6, z - 0.03], [0.84, 0, z - 0.08], [0.5, -0.6, z - 0.03], [0.02, -1.08, z]], i: P[] = [[0.1, 0.78, z + 0.13], [0.4, 0.46, z + 0.1], [0.62, 0, z + 0.07], [0.4, -0.46, z + 0.1], [0.1, -0.78, z + 0.13]];
  for (let k = 0; k < 4; k++) f.add(['#FFD877', '#F3B740', '#C98326', '#B87420'][k], i[k], e[k], e[k + 1], i[k + 1]);
  f.add('#E9A93A', e[0], i[0], i[4], e[4]); const mid: P = [0.16, 0, z + 0.2]; for (let k = 0; k < 4; k++) f.add(['#C22A3E', '#A81F36', '#8F1830', '#B0243A'][k], i[k + 1], mid, i[k]); f.add('#D23A48', i[0], mid, i[4]);
  f.add('#5E3520', e[4], e[3], e[2], e[1], e[0]); return f.done();
}
/** Armour over an elbow: +z points outwards. */
export function elbow() {
  const f = new Faces(), N = 8, red = ['#C8324A', '#B0243A', '#94182F', '#7E1429', '#7E1429', '#94182F', '#B0243A', '#C8324A'];
  for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU; f.add(red[i], at(0.86, b, -0.3), at(0.92, b, 0.12), at(0.92, a, 0.12), at(0.86, a, -0.3)).add(red[(i + 1) % N], at(0.92, b, 0.12), at(0.44, b, 0.6), at(0.44, a, 0.6), at(0.92, a, 0.12)).add('#E9A93A', at(0.44, b, 0.6), at(0.3, b, 0.74), at(0.3, a, 0.74), at(0.44, a, 0.6)).add(red[(i + 2) % N], at(0.3, b, 0.74), [0, 0, 0.84], at(0.3, a, 0.74)); }
  return f.done();
}
/** The flame that grows between his jaws: three shells in one shape. */
export function mouthful() {
  return mergeGeometries([['#FF5A0A', 1], ['#FFA51E', 0.74], ['#FFF0B0', 0.44]].map(([c, k]) => { const g = new IcosahedronGeometry(k as number, 1), n = g.attributes.position.count, a = new Float32Array(n * 3), q = srgb(c as string); for (let i = 0; i < n; i++) q.toArray(a, i * 3); g.translate(0, 0, (1 - (k as number)) * 0.72); g.setAttribute('color', new BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }))!;
}
