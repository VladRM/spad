/** Stone, bronze, rock and green for the banks, made in code: boxes and arches with a colour in every corner, one geometry per material, so that a whole bank is a few draw calls. */
import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry, Matrix4, Path, Shape, SphereGeometry, Vector2, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { srgb } from '../../comun/load.ts';
import { random } from '../../comun/util.ts';

export const TONE = { stone: srgb('#cfc4b4'), pale: srgb('#e4dccb'), dark: srgb('#8f8a88'), bronze: srgb('#d29a3c'), roof: srgb('#d8553f'), light: srgb('#5fe9ff'), rock: srgb('#8494a3'), rock2: srgb('#66788c'), moss: srgb('#6fae3e'), leaf: srgb('#8cc84a'), wood: srgb('#9a6238') };
/** Several pieces in one; every piece gets its colour, a little darker below. */
export class Kit {
  private readonly parts: BufferGeometry[] = [];
  add(g: BufferGeometry, c: Color, o: { x?: number; y?: number; z?: number; ry?: number; rz?: number; rx?: number; s?: number | [number, number, number]; shade?: number; flat?: boolean } = {}) {
    let q = g.index ? g.toNonIndexed() : g.clone(); q.deleteAttribute('uv'); const M = new Matrix4(), s = o.s ?? 1; M.makeRotationY(o.ry ?? 0); M.multiply(new Matrix4().makeRotationZ(o.rz ?? 0)); M.multiply(new Matrix4().makeRotationX(o.rx ?? 0)); if (typeof s === 'number') M.scale({ x: s, y: s, z: s } as never); else M.scale({ x: s[0], y: s[1], z: s[2] } as never); M.setPosition(o.x ?? 0, o.y ?? 0, o.z ?? 0); q = q.applyMatrix4(M); if (o.flat) q.computeVertexNormals();
    q.computeBoundingBox(); const p = q.attributes.position, b = q.boundingBox!, n = p.count, col = new Float32Array(n * 3), h = Math.max(1e-3, b.max.y - b.min.y); for (let i = 0; i < n; i++) { const k = 1 - (o.shade ?? 0.18) * (1 - (p.getY(i) - b.min.y) / h); col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; } q.setAttribute('color', new BufferAttribute(col, 3)); this.parts.push(q); return this;
  }
  box(w: number, h: number, d: number, c: Color, x: number, y: number, z: number, round = 0.05) { return this.add(new RoundedBoxGeometry(w, h, d, 1, round), c, { x, y, z }); }
  done() { return mergeGeometries(this.parts)!; }
}
/** One field of the balustrade, `long` metres along z, symmetrical, x = 0 its inner face, going to +x. */
export function bank(long: number) {
  const s = new Kit(), b = new Kit(), g = new Kit(), wall = new Shape(), half = long / 2, H = 1.62; wall.moveTo(-half, 0); wall.lineTo(half, 0); wall.lineTo(half, H); wall.lineTo(-half, H); wall.closePath();
  for (const c of [-long * 0.24, long * 0.24]) { const r = long * 0.155, hole = new Path(); hole.moveTo(c - r, 0.12); hole.lineTo(c - r, 0.62); hole.absarc(c, 0.62, r, Math.PI, 0, true); hole.lineTo(c + r, 0.12); hole.closePath(); wall.holes.push(hole); }
  const w = new ExtrudeGeometry(wall, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1, curveSegments: 7 }); s.add(w, TONE.stone, { x: 0.36, y: 0.5, ry: Math.PI / 2, shade: 0.3 });
  // kerb in two rows of blocks, the foot of the wall, the rail
  const n = 4; for (let i = 0; i < n; i++) { const L = long / n, z = -half + L * (i + 0.5); s.box(0.86, 0.52, L - 0.04, i % 2 ? TONE.pale : TONE.stone, 0.52, 0.3, z, 0.06); s.box(1.1, 0.7, L - 0.03, TONE.dark, 0.5, -0.28, z, 0.05); s.box(0.72, 0.24, L - 0.03, i % 2 ? TONE.stone : TONE.pale, 0.57, 0.5 + H + 0.1, z, 0.05); }
  s.box(0.9, 2.5, 0.8, TONE.pale, 0.56, 1.22, half, 0.06); s.box(1.3, 7, 1.2, TONE.dark, 0.9, -4, half, 0.1); for (const [y, W, h] of [[0.42, 1.06, 0.34], [2.42, 1.1, 0.3], [2.7, 0.92, 0.28], [2.93, 0.62, 0.2]]) b.box(W, h, W * 0.92, TONE.bronze, 0.56, y, half, 0.06);
  g.box(0.06, 0.5, 0.2, TONE.light, 0.09, 1.55, half, 0.02); return { stone: s.done(), bronze: b.done(), glow: g.done() };
}
/** A bridge over the canal. */
export function bridge() {
  const s = new Kit(), b = new Kit(), W = 34, H = 5.4, r = 7.2, q = new Shape(); q.moveTo(-W / 2, -10); q.lineTo(-W / 2, 9.4); q.lineTo(W / 2, 9.4); q.lineTo(W / 2, -10); q.lineTo(r + 7, -10); q.lineTo(r + 7, 2.8); q.absarc(r + 4.9, 2.8, 2.1, 0, Math.PI, false); q.lineTo(r + 2.8, -10); q.lineTo(r, -10); q.lineTo(r, H - 3); q.absellipse(0, H - 3, r, 5.4, 0, Math.PI, false, 0); q.lineTo(-r, -10); q.lineTo(-r - 2.8, -10); q.lineTo(-r - 2.8, 2.8); q.absarc(-r - 4.9, 2.8, 2.1, 0, Math.PI, false); q.lineTo(-r - 7, -10); q.closePath();
  s.add(new ExtrudeGeometry(q, { depth: 3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 14 }), TONE.stone, { z: -1.5, shade: 0.35 }); s.box(W, 0.5, 3.8, TONE.pale, 0, 9.6, 0); for (let i = -6; i <= 6; i++) { s.box(0.5, 1.1, 0.5, TONE.pale, i * 2.6, 10.3, 1.6); s.box(2.3, 0.22, 0.4, TONE.stone, i * 2.6 + 1.3, 10.7, 1.6); } b.box(1.8, 1.5, 0.5, TONE.bronze, 0, 8.3, 1.62, 0.12); return { stone: s.done(), bronze: b.done() };
}
const lathe = (p: [number, number][], n = 18) => new LatheGeometry(p.map(([x, y]) => new Vector2(x, y)), n);
/** Round tower with a red dome; about 11 high, 3.4 in radius. */
export function tower() {
  const s = new Kit(), b = new Kit(), g = new Kit(), roof = new Kit(); s.add(lathe([[3.3, -3], [3.3, 0.4], [3, 0.5], [3, 5.2], [3.5, 5.3], [3.5, 6], [3.1, 6.1]]), TONE.pale, { shade: 0.25 }); roof.add(lathe([[3.3, 6], [3.2, 7], [2.7, 8.1], [1.8, 9], [0.7, 9.55], [0.3, 9.6]]), TONE.roof, { shade: 0.3 }); b.add(lathe([[3.42, 5.95], [3.55, 6.1], [3.42, 6.3], [3.2, 6.3]]), TONE.bronze); b.add(lathe([[0.55, 9.5], [0.6, 9.8], [0.25, 10], [0.42, 10.4], [0.1, 10.8], [0.02, 11.6]], 10), TONE.bronze);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(new BoxGeometry(0.75, 2.2, 0.2), TONE.light, { x: Math.sin(a) * 2.98, z: Math.cos(a) * 2.98, y: 2.9, ry: a, shade: 0 }); s.add(new CylinderGeometry(0.26, 0.3, 5, 8), TONE.stone, { x: Math.sin(a + 0.52) * 3.1, z: Math.cos(a + 0.52) * 3.1, y: 2.8 }); } return { stone: mergeGeometries([s.done(), roof.done()])!, bronze: b.done(), glow: g.done() };
}
/** A cliff, 12 wide, 20 high (its top at y = 0), 13 deep, green above. */
export function cliff(seed: number) {
  const r = random(seed), k = new Kit(), g = new BoxGeometry(12, 20, 13, 6, 9, 6), p = g.attributes.position, h = (x: number, y: number, z: number, s: number) => { const v = Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + s * 11 + seed) * 43758.5; return v - Math.floor(v) - 0.5; };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), top = y > 9.9, wide = 1 + 0.12 * (10 - y) / 20 + 0.16 * Math.sin(Math.round(y / 2.2) * 2.4 + seed); p.setXYZ(i, x * wide + h(x, y, z, 1) * 1.5, y - 10 + (top ? h(x, 0, z, 2) * 0.9 : h(x, y, z, 2) * 0.8), z * wide + h(x, y, z, 3) * 1.5); }
  k.add(g, TONE.rock, { flat: true, shade: 0.42 }); for (let i = 0; i < 4; i++) k.add(new IcosahedronGeometry(1, 0), TONE.rock2, { x: (r() - 0.5) * 12, y: -4 - r() * 12, z: (r() - 0.5) * 13, s: [2 + r() * 2.4, 3 + r() * 4, 2 + r() * 2.4], ry: r() * 6, flat: true, shade: 0.3 });
  k.add(new BoxGeometry(12.6, 0.8, 13.4, 3, 1, 3), TONE.moss, { y: 0.15 }); for (let i = 0; i < 20; i++) { const a = r() * 6.283, q = 0.75 + r() * 0.3; k.add(new IcosahedronGeometry(1, 1), i % 3 ? TONE.moss : TONE.leaf, { x: Math.sin(a) * 6.2 * q, z: Math.cos(a) * 6.6 * q, y: 0.5 + r() * 0.5, s: [1 + r(), 0.7 + r() * 0.7, 1 + r()], ry: r() * 6, shade: 0.45, flat: true }); } return k.done();
}
/** A finger of rock that stands beside the canal in the mist. */
export function finger(seed: number) { const r = random(seed), k = new Kit(); let y = -11; for (let i = 0; i < 5; i++) { const w = 1.9 - i * 0.28; k.add(new IcosahedronGeometry(1, 1), i % 2 ? TONE.rock : TONE.rock2, { x: (r() - 0.5) * 0.7, z: (r() - 0.5) * 0.7, y, s: [w * (0.9 + r() * 0.4), 2.3, w * (0.9 + r() * 0.4)], ry: r() * 6, flat: true, shade: 0.3 }); y += 2.7; } for (let i = 0; i < 5; i++) k.add(new IcosahedronGeometry(1, 1), i % 2 ? TONE.moss : TONE.leaf, { x: (r() - 0.5) * 1.5, z: (r() - 0.5) * 1.5, y: y - 1.1 + r() * 0.5, s: [0.7 + r() * 0.4, 0.5, 0.7 + r() * 0.4], flat: true, shade: 0.4 }); return k.done(); }
/** The trunk he pushes in: 1 = its thick end. Along x, 6 long, 1.5 thick, with roots and broken boughs. */
export function trunk() {
  const k = new Kit(), r = random(4), bark = srgb('#8a5a36'), cut = srgb('#e3b678'); const g = new CylinderGeometry(0.62, 0.86, 6, 11, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 + 0.09 * Math.sin(a * 5 + y * 0.7) + 0.06 * Math.sin(y * 2.3 + a); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } k.add(g, bark, { rz: Math.PI / 2, flat: true, shade: 0.4 });
  k.add(new CylinderGeometry(0.55, 0.55, 0.08, 14), cut, { rz: Math.PI / 2, x: -3.03 }); k.add(new CylinderGeometry(0.3, 0.3, 0.1, 12), srgb('#b98146'), { rz: Math.PI / 2, x: -3.06 }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; k.add(new CylinderGeometry(0.06, 0.24, 1.6, 6), bark, { x: 3.2, y: Math.sin(a) * 0.7, z: Math.cos(a) * 0.7, rz: -Math.PI / 2 + Math.sin(a) * 0.7, ry: -Math.cos(a) * 0.6, flat: true }); } for (const [x, a] of [[-1.6, 0.5], [0.4, -0.4], [1.8, 0.7]]) { k.add(new CylinderGeometry(0.1, 0.2, 1.3, 7), bark, { x, y: 0.95, z: a * 0.5, rz: a, flat: true }); k.add(new IcosahedronGeometry(1, 1), i2(r()), { x: x - Math.sin(a) * 0.7, y: 1.55, z: a * 0.6, s: [0.55, 0.4, 0.5], flat: true, shade: 0.4 }); } return k.done();
}
const i2 = (k: number) => (k > 0.5 ? TONE.moss : TONE.leaf);
/** The round terrace of the basin: stone in rings, light in the gaps, a bronze rim. Its top at y = 0. */
export function terrace(R: number) {
  const s = new Kit(), b = new Kit(), g = new Kit(), ring = (a: number, c: number, y0: number, y1: number, n: number, tone: (i: number) => Color) => { for (let i = 0; i < n; i++) { const q = new Shape(), f = i / n * 6.283 + 0.012, t = (i + 1) / n * 6.283 - 0.012; q.absarc(0, 0, c, f, t, false); q.absarc(0, 0, a, t, f, true); q.closePath(); s.add(new ExtrudeGeometry(q, { depth: y1 - y0, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 5 }), tone(i), { rx: -Math.PI / 2, y: y0, shade: 0.1 }); } };
  ring(0.02, 1.35, -0.3, -0.03, 6, (i) => (i % 2 ? TONE.pale : TONE.stone)); ring(1.55, 3.1, -0.3, -0.03, 12, (i) => (i % 2 ? TONE.stone : TONE.pale)); ring(3.3, R - 0.45, -0.3, -0.03, 18, (i) => (i % 3 ? TONE.stone : TONE.pale)); s.add(new CylinderGeometry(R, R + 0.6, 3, 40), TONE.dark, { y: -1.72 });
  for (const [r, w] of [[1.45, 0.05], [3.2, 0.06]]) g.add(lathe([[r - w, -0.05], [r + w, -0.05]], 48), TONE.light, { shade: 0 }); b.add(lathe([[R - 0.42, -0.4], [R - 0.42, 0], [R - 0.34, 0.07], [R - 0.06, 0.07], [R + 0.02, 0], [R + 0.02, -0.4]], 48), TONE.bronze); return { stone: s.done(), bronze: b.done(), glow: g.done() };
}
export const ball = (r: number, n = 24) => new SphereGeometry(r, n, Math.round(n * 0.7));
