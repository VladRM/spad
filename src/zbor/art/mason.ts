/** Builds stone, bronze and light of the city by hand, for walls whose size only the rules know. The corners carry what the stone of src/pod/art/town-paint.ts reads (as `melt` writes it from the models):
 *  tint = colour and kind (0 stone in courses, .15 polished stone, .3 cloth and leaves, 1 bronze, 2 gold, 3 light), face = place on the wall in units, who = chance of the piece. */
import { BufferAttribute, BufferGeometry, Vector3, type Color } from 'three';
import { srgb } from '../../comun/load.ts';

export const STONE = 0, SLAB = 0.15, CLOTH = 0.3, BRONZE = 1, GOLD = 2, LIGHT = 3;
/** The palette of the bridge (blender/pod_lib.py). */
export const C = { stone: srgb('#847A7E'), pale: srgb('#A69B9A'), deep: srgb('#5A5460'), dusk: srgb('#6E6878'), trim: srgb('#BD8748'), gold: srgb('#E6B45E'), dome: srgb('#565C88'), violet: srgb('#47409A'), leaf: srgb('#4F8A3C'), leaf2: srgb('#86B14C'), bloom: srgb('#F58CB0'), amber: srgb('#FFB746'), ember: srgb('#EE8A2E'), cream: srgb('#FFD877') } as const;
type P = readonly [number, number, number];
const U = new Vector3(), V = new Vector3(), W = new Vector3();

export class Mason {
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly tint: number[] = []; private readonly face: number[] = [];
  get corners() { return this.pos.length / 3; }
  /** Four corners, seen from outside against the clock. */
  quad(a: P, b: P, c: P, d: P, col: Color, kind: number) {
    U.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); V.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); W.copy(U).cross(V); if (W.lengthSq() < 1e-10) { V.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); W.copy(U).cross(V); } W.normalize();
    const t = Math.atan2(W.x, W.z), co = Math.cos(t), si = Math.sin(t), gold = kind === GOLD, w = U.length(), h = Math.max(Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])), flat = Math.min(w, h) < 0.35;
    const put = (p: P, u: number, v: number) => { this.pos.push(p[0], p[1], p[2]); this.nor.push(W.x, W.y, W.z); this.tint.push(col.r, col.g, col.b, kind); if (gold) this.face.push(flat ? 9 : u * w, flat ? 9 : v * h); else this.face.push(p[0] * co - p[2] * si, Math.abs(W.y) > 0.8 ? p[2] : p[1]); };
    put(a, 0, 0); put(b, 1, 0); put(c, 1, 1); put(a, 0, 0); put(c, 1, 1); put(d, 0, 1);
  }
  /** x, y, z from .. to; `top`: how much narrower above. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: Color, kind: number, top = 0, floor = false) {
    const a = x0 + top, b = x1 - top, c = z0 + top, d = z1 - top;
    this.quad([x1, y0, z0], [x0, y0, z0], [a, y1, c], [b, y1, c], col, kind); this.quad([x0, y0, z1], [x1, y0, z1], [b, y1, d], [a, y1, d], col, kind); this.quad([x0, y0, z0], [x0, y0, z1], [a, y1, d], [a, y1, c], col, kind); this.quad([x1, y0, z1], [x1, y0, z0], [b, y1, c], [b, y1, d], col, kind);
    this.quad([a, y1, d], [b, y1, d], [b, y1, c], [a, y1, c], col, kind); if (floor) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, kind);
  }
  /** Turned round an upright axis: rows of [radius, height]. */
  turned(x: number, z: number, rows: readonly (readonly [number, number])[], sides: number, paint: (row: number, side: number) => readonly [Color, number], deep = 1) {
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < sides; i++) {
      const a = (i + 0.5) / sides * Math.PI * 2, b = (i + 1.5) / sides * Math.PI * 2, [r0, y0] = rows[r], [r1, y1] = rows[r + 1], p = (t: number, q: number, y: number): P => [x + Math.sin(t) * q, y, z + Math.cos(t) * q * deep], [c, k] = paint(r, i); this.quad(p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1), c, k);
    }
  }
  /** An arched window with a golden frame. way: 0 it looks at the player (-z), 1 to +x, -1 to -x. */
  window(x: number, y: number, z: number, w: number, h: number, way: 0 | 1 | -1) {
    const at = (u: number, v: number, out: number): P => way === 0 ? [x - u, y + v, z - out] : [x + way * out, y + v, z - way * u], h2 = w / 2, foot = -h / 2, spring = h / 2 - h2 * 1.05, tip = h / 2;
    const ring: [number, number][] = [[-h2, foot], [h2, foot], [h2, spring], [h2 * 0.62, spring + (tip - spring) * 0.62], [0, tip], [-h2 * 0.62, spring + (tip - spring) * 0.62], [-h2, spring]], out: [number, number][] = ring.map(([u, v]) => [u * 1.34, v + (v < 0 ? -0.1 : 0.14) * (h / 2) / 0.9]);
    // the pane: bright below, deep above, a cross of bronze
    const pane = (a: [number, number], b: [number, number], c: [number, number], d: [number, number], col: Color) => this.quad(at(a[0], a[1], 0.05), at(b[0], b[1], 0.05), at(c[0], c[1], 0.05), at(d[0], d[1], 0.05), col, LIGHT); const m = (foot + spring) / 2;
    pane([-h2, foot], [h2, foot], [h2, m], [-h2, m], C.cream); pane([-h2, m], [h2, m], [h2, spring], [-h2, spring], C.amber); pane(ring[6], ring[2], ring[3], ring[5], C.ember); pane(ring[5], ring[3], ring[4], ring[4], C.ember);
    for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; this.quad(at(...out[i], 0.1), at(...out[j], 0.1), at(...ring[j], 0.13), at(...ring[i], 0.13), C.gold, BRONZE); }
    this.quad(at(-0.05, foot, 0.12), at(0.05, foot, 0.12), at(0.05, tip, 0.12), at(-0.05, tip, 0.12), C.deep, BRONZE); this.quad(at(-h2, m - 0.05, 0.12), at(h2, m - 0.05, 0.12), at(h2, m + 0.05, 0.12), at(-h2, m + 0.05, 0.12), C.deep, BRONZE);
  }
  /** A sun of gold on a wall that looks at the player. */
  sun(x: number, y: number, z: number, r: number, rays = 12) {
    for (let i = 0; i < rays; i++) { const a = i / rays * Math.PI * 2, b = (i + 1) / rays * Math.PI * 2, m = (a + b) / 2, l = r * (i % 2 ? 1.9 : 1.6); this.quad([x - Math.sin(a) * r * 1.02, y + Math.cos(a) * r * 1.02, z - 0.2], [x - Math.sin(m) * l, y + Math.cos(m) * l, z - 0.1], [x - Math.sin(b) * r * 1.02, y + Math.cos(b) * r * 1.02, z - 0.2], [x - Math.sin(b) * r * 1.02, y + Math.cos(b) * r * 1.02, z - 0.2], C.gold, BRONZE); this.quad([x, y, z - 0.3], [x - Math.sin(a) * r * 0.8, y + Math.cos(a) * r * 0.8, z - 0.26], [x - Math.sin(b) * r * 0.8, y + Math.cos(b) * r * 0.8, z - 0.26], [x, y, z - 0.3], C.amber, LIGHT); this.quad([x - Math.sin(a) * r * 0.8, y + Math.cos(a) * r * 0.8, z - 0.26], [x - Math.sin(a) * r * 1.05, y + Math.cos(a) * r * 1.05, z - 0.2], [x - Math.sin(b) * r * 1.05, y + Math.cos(b) * r * 1.05, z - 0.2], [x - Math.sin(b) * r * 0.8, y + Math.cos(b) * r * 0.8, z - 0.26], C.gold, BRONZE); }
  }
  /** A long violet cloth with a golden hem and a sun. */
  banner(x: number, y: number, z: number, w: number, h: number) {
    const q = w / 2; this.quad([x + q, y - h, z], [x - q, y - h, z], [x - q, y, z], [x + q, y, z], C.violet, CLOTH); this.quad([x + q, y - h, z], [x, y - h - q * 0.9, z], [x, y - h - q * 0.9, z], [x - q, y - h, z], C.violet, CLOTH); for (const s of [-1, 1]) this.quad([x + s * q + 0.06, y - h, z - 0.03], [x + s * q - 0.06, y - h, z - 0.03], [x + s * q - 0.06, y, z - 0.03], [x + s * q + 0.06, y, z - 0.03], C.gold, BRONZE);
    this.box(x - q - 0.25, x + q + 0.25, y, y + 0.16, z - 0.12, z + 0.04, C.gold, BRONZE); this.sun(x, y - h * 0.42, z + 0.05, q * 0.34, 8);
  }
  /** Leaves that hang over an edge. */
  vines(x0: number, x1: number, y: number, z: number, rnd: () => number) { const n = Math.max(3, Math.round((x1 - x0) / 0.5)); for (let i = 0; i < n; i++) { const x = x0 + (i + rnd()) / n * (x1 - x0), l = 0.5 + 1.7 * rnd() ** 2; for (let k = 0; k < 4; k++) { const s = (0.34 - 0.05 * k) * (0.8 + 0.5 * rnd()), yy = y - l * k / 4, xx = x + (rnd() - 0.5) * 0.3, zz = z - 0.12 - 0.12 * rnd(), c = rnd() < 0.14 ? C.bloom : rnd() < 0.45 ? C.leaf2 : C.leaf; this.quad([xx + s, yy, zz], [xx, yy - s * 1.2, zz - 0.1], [xx - s, yy, zz], [xx, yy + s * 0.9, zz + 0.05], c, CLOTH); } } }
  /** Moves everything built so far. */
  shift(x: number, y: number, z: number) { for (let i = 0; i < this.pos.length; i += 3) { this.pos[i] += x; this.pos[i + 1] += y; this.pos[i + 2] += z; } return this; }
  done(chance = 0) {
    const g = new BufferGeometry(), n = this.pos.length / 3, who = new Float32Array(n * 4); for (let i = 0; i < n; i++) who[i * 4 + 1] = chance; g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3)); g.setAttribute('tint', new BufferAttribute(new Float32Array(this.tint), 4)); g.setAttribute('face', new BufferAttribute(new Float32Array(this.face), 2)); g.setAttribute('who', new BufferAttribute(who, 4)); g.computeBoundingSphere(); return g;
  }
}
/** Chance that is always the same for the same seed. */
export const dice = (seed: number) => { let s = Math.floor(seed * 2147483000) % 2147483647 || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
