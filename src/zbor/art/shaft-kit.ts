/**
 * Builds pieces of the round wall. Places are written as on a flat drawing of it: a = along the wall (arc at R, units), h = up (towards -z of the piece), d = out of the stone towards the axis.
 * Corners carry: tint = colour (as on the screen) and kind of paint; quad = place on the face and size of the face, so that the paint can draw edges, courses, panes; aux = shade, light of the windows near by, chance of the bay.
 */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, type Material } from 'three';
import { LIFT } from '../view/part.ts';

/** Height of the axis of the shaft in the picture. */ export const AXIS = LIFT + 0.5;
export const R = 16, BAYS = 16, BAY = 2 * Math.PI * R / BAYS, H = 12, AROUND = BAY * BAYS;
/** Kinds of paint (shaft-paint.ts). */
export const K = { STONE: 0, SLAB: 1, GOLD: 2, PANE: 3, CLOTH: 4, LEAF: 5, OUT: 6, LAMP: 7, BOOKS: 8, SLIT: 9, DIAL: 10, BRONZE: 11, FLOOR: 12, BLOOM: 13, BLOCK: 14, MOSAIC: 15, SPOT: 16 } as const;
const hex = (s: string) => { const c = new Color(); c.setStyle(s); return c.convertLinearToSRGB(); };
export const INK = {
  wall: hex('#50428A'), cool: hex('#464894'), pale: hex('#8E78A4'), mauve: hex('#6F5C90'), deep: hex('#40356A'), gold: hex('#E89A2C'), rich: hex('#C47420'), bronze: hex('#A9672F'), dark: hex('#5E3A34'), steel: hex('#474C80'), copper: hex('#9A4E30'),
  amber: hex('#FFC21E'), teal: hex('#1FA7B4'), violet: hex('#5B2CC4'), leaf: hex('#3E8E37'), leaf2: hex('#77B93F'), pink: hex('#FF7EB6'), glass: hex('#A8DFF2'), white: hex('#FFFFFF'), book: hex('#8C5638'),
} as const;
type P3 = readonly [number, number, number];
export const dice = (seed: number) => { let s = Math.floor(seed * 7919 + 13) % 2147483647 || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

export class Relief {
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly tint: number[] = []; private readonly quadA: number[] = []; private readonly aux: number[] = []; private readonly idx: number[] = []; private readonly plan: number[] = [];
  /** what throws shade on the wall: a0, a1, h0, h1, how much; what throws light: a, h, half width, half height, strength */ private readonly shades: number[][] = []; private readonly glows: number[][] = [];
  /** the piece of now: chance written into every corner */ chance = 0;
  /** step: how long a chord along the wall may be */ constructor(readonly step = 2.1) {}
  get triangles() { return this.idx.length / 3; }
  shade(a0: number, a1: number, h0: number, h1: number, k = 1) { this.shades.push([a0, a1, h0, h1, k]); }
  glow(a: number, h: number, w: number, t: number, k = 1) { this.glows.push([a, h, w, t, k]); }
  private put(a: number, h: number, d: number, n: P3, c: Color, k: number, u: number, v: number, w: number, t: number, ao: number) {
    const q = a / R, co = Math.cos(q), si = Math.sin(q), r = R - d; this.pos.push(r * co, r * si, -h); this.nor.push(-n[2] * co - n[0] * si, -n[2] * si + n[0] * co, -n[1]); this.tint.push(c.r, c.g, c.b, k * 10 / 255); this.quadA.push(u, v, w, t); this.aux.push(ao, 0, this.chance, 0); this.plan.push(a, h, d); return this.pos.length / 3 - 1;
  }
  /** Four corners round the face (a, h, d), normal n in the same axes; u runs along the first side. Long ones are cut to follow the curve. */
  face(p: P3, q: P3, s: P3, t: P3, n: P3, c: Color, k: number, ao: readonly [number, number, number, number] = [1, 1, 1, 1], size?: readonly [number, number]) {
    const l = Math.hypot(n[0], n[1], n[2]) || 1, m: P3 = [n[0] / l, n[1] / l, n[2] / l], long = Math.abs(q[0] - p[0]), cuts = Math.max(1, Math.ceil(long / this.step - 0.01)), w = size?.[0] ?? Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), e = size?.[1] ?? Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]); let was = -1;
    const mix = (x: P3, y: P3, f: number): P3 => [x[0] + (y[0] - x[0]) * f, x[1] + (y[1] - x[1]) * f, x[2] + (y[2] - x[2]) * f];
    for (let i = 0; i <= cuts; i++) { const f = i / cuts, x = mix(p, q, f), y = mix(t, s, f), u = w > 1e3 ? 1e3 + x[0] : f * w, b = this.put(...x, m, c, k, u, 0, w, e, ao[0] + (ao[1] - ao[0]) * f); this.put(...y, m, c, k, u, e, w, e, ao[3] + (ao[2] - ao[3]) * f); if (was >= 0) this.idx.push(was, b, b + 1, was, b + 1, was + 1); was = b; }
  }
  /** A block on the wall. `round`: it goes round the whole tower. */
  box(a0: number, a1: number, h0: number, h1: number, d0: number, d1: number, c: Color, k: number, o: { slope?: number; round?: boolean; shade?: number; low?: boolean; top?: Color; topKind?: number } = {}) {
    const s = o.slope ?? 0, f = 0.62, t0 = h0 + s * 0, t1 = h1; const wide: readonly [number, number] | undefined = o.round ? [1e4, h1 - h0] : undefined;
    this.face([a0, t0, d1 - s], [a1, t0, d1 - s], [a1, t1, d1], [a0, t1, d1], [0, -s / Math.max(0.1, h1 - h0), 1], c, k, [1, 1, 1, 1], wide);
    this.face([a0, h1, d0], [a1, h1, d0], [a1, h1, d1], [a0, h1, d1], [0, 1, 0], o.top ?? c, o.topKind ?? k, [f, f, 1, 1], o.round ? [1e4, d1 - d0] : undefined);
    if (o.low !== false) this.face([a0, h0, d0], [a1, h0, d0], [a1, h0, d1 - s], [a0, h0, d1 - s], [0, -1, 0], c, k, [f * 0.7, f * 0.7, 0.9, 0.9], o.round ? [1e4, d1 - d0] : undefined);
    if (!o.round) { this.face([a0, h0, d0], [a0, h0, d1 - s], [a0, h1, d1], [a0, h1, d0], [-1, 0, 0], c, k, [f, 1, 1, f]); this.face([a1, h0, d0], [a1, h0, d1 - s], [a1, h1, d1], [a1, h1, d0], [1, 0, 0], c, k, [f, 1, 1, f]); }
    if (o.shade !== 0) this.shade(o.round ? -1e4 : a0, o.round ? 1e4 : a1, h0, h1, (o.shade ?? 1) * Math.min(1, d1 * 0.9));
  }
  /** The outline of an arch: from the lower left over the crown to the lower right, half width x, foot 0, height t. */
  private outline(x: number, t: number, n: number, foot = 0): [number, number][] { const o: [number, number][] = [[-x, foot]]; for (let i = 0; i <= n; i++) { const q = Math.PI * (1 - i / n); o.push([Math.cos(q) * x, t - x + Math.sin(q) * x]); } o.push([x, foot]); return o; }
  /** An arch: pane at the bottom of a deep frame of gold, round it a moulding of stone. `n` cuts of the round. */
  window(a: number, h: number, w: number, t: number, pane: Color, kind: number, o: { n?: number; gold?: number; stone?: number; deep?: number; sill?: boolean; spill?: number; back?: number } = {}) {
    const n = o.n ?? 6, x = w / 2, g = o.gold ?? 0.24, st = o.stone ?? 0.42, D = o.deep ?? 0.42, B = o.back ?? 0.05, p0 = this.outline(x, t, n), p1 = this.outline(x + g, t + g, n), p2 = this.outline(x + g + st, t + g + st, n);
    for (let i = 0; i < p0.length - 1; i++) { const j = p0.length - 1 - i, k = j - 1; if (i >= k) break; const q = (b: [number, number]): P3 => [a + b[0], h + b[1], B]; this.pane(q(p0[i]), q(p0[j]), q(p0[k]), q(p0[i + 1]), a, h, w, t, pane, kind); }
    for (let i = 0; i < p0.length - 1; i++) {
      const at = (b: readonly [number, number], d: number): P3 => [a + b[0], h + b[1], d], u = p0[i], v = p0[i + 1], u1 = p1[i], v1 = p1[i + 1], u2 = p2[i], v2 = p2[i + 1], nx = v[1] - u[1], ny = -(v[0] - u[0]);
      this.face(at(u, B), at(v, B), at(v, D), at(u, D), [nx, ny, 0.1], INK.rich, K.GOLD, [0.6, 0.6, 1, 1]); this.face(at(u, D), at(v, D), at(v1, D), at(u1, D), [0, 0, 1], INK.gold, K.GOLD, [1, 1, 1, 1]);
      if (st > 0) { this.face(at(u1, D), at(v1, D), at(v1, D * 0.7), at(u1, D * 0.7), [-nx, -ny, 0.2], INK.rich, K.GOLD, [0.8, 0.8, 0.6, 0.6]); this.face(at(u1, D * 0.7), at(v1, D * 0.7), at(v2, D * 0.62), at(u2, D * 0.62), [0, 0, 1], INK.pale, K.SLAB); this.face(at(u2, D * 0.62), at(v2, D * 0.62), at(v2, 0), at(u2, 0), [-nx, -ny, 0.2], INK.mauve, K.SLAB, [1, 1, 0.5, 0.5]); }
    }
    if (o.sill !== false) this.box(a - x - g - st - 0.1, a + x + g + st + 0.1, h - 0.36, h, 0, D + 0.42, INK.gold, K.GOLD); this.shade(a - x - g - st, a + x + g + st, h, h + t + g + st, 0.7); if (o.spill !== 0) this.glow(a, h + t / 2, x + 0.4, t / 2 + 0.2, o.spill ?? 1);
  }
  private pane(p: P3, q: P3, s: P3, t: P3, a: number, h: number, w: number, tall: number, c: Color, kind: number) { const put = (x: P3) => this.put(x[0], x[1], x[2], [0, 0, 1], c, kind, x[0] - a, x[1] - h, w, tall, 1), i = put(p); put(q); put(s); put(t); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  /** A round thing that looks at the axis: a disc of paint `kind` in a ring of gold. */
  dial(a: number, h: number, r: number, c: Color, kind: number, n: number, D = 0.5, rim = 0.34) {
    const o = Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * Math.PI * 2), Math.sin(i / n * Math.PI * 2)] as const), at = (b: readonly [number, number], q: number, d: number): P3 => [a + b[0] * q, h + b[1] * q, d];
    const mid = this.put(a, h, 0.1, [0, 0, 1], c, kind, 0, 0, r, r, 1); let was = -1; for (const b of o) { const j = this.put(a + b[0] * r, h + b[1] * r, 0.1, [0, 0, 1], c, kind, b[0] * r, b[1] * r, r, r, 1); if (was >= 0) this.idx.push(mid, was, j); was = j; }
    for (let i = 0; i < n; i++) { const u = o[i], v = o[i + 1]; this.face(at(u, r, 0.1), at(v, r, 0.1), at(v, r, D), at(u, r, D), [-u[0], -u[1], 0], INK.rich, K.GOLD, [0.6, 0.6, 1, 1]); this.face(at(u, r, D), at(v, r, D), at(v, r + rim, D), at(u, r + rim, D), [0, 0, 1], INK.gold, K.GOLD, undefined, [9, rim]); this.face(at(u, r + rim, D), at(v, r + rim, D), at(v, r + rim + 0.12, 0), at(u, r + rim + 0.12, 0), [u[0], u[1], 0.2], INK.bronze, K.BRONZE, [1, 1, 0.5, 0.5], [9, D]); }
    this.shade(a - r, a + r, h - r, h + r, 0.8); this.glow(a, h, r * 0.8, r * 0.8, 1);
  }
  /** A pipe along the wall (up) or, `level`, along the ring. */
  pipe(a0: number, a1: number, h0: number, h1: number, d: number, r: number, c: Color, k: number, sides = 6) {
    const up = Math.abs(h1 - h0) > Math.abs(a1 - a0), n = sides; for (let i = 0; i < n; i++) { const q0 = i / n * 2 * Math.PI, q1 = (i + 1) / n * 2 * Math.PI, m = (q0 + q1) / 2; if (Math.sin(m) < -0.6) continue; const p = (q: number, e: number): P3 => up ? [a0 + Math.cos(q) * r, e ? h1 : h0, d + Math.sin(q) * r] : [e ? a1 : a0, h0 + Math.cos(q) * r, d + Math.sin(q) * r]; const s = 0.55 + 0.45 * Math.max(0, Math.sin(m)), z: readonly [number, number, number, number] = [s, s, s, s]; if (up) this.face(p(q0, 0), p(q1, 0), p(q1, 1), p(q0, 1), [Math.cos(m), 0, Math.sin(m)], c, k, z, [9, 9]); else this.face(p(q0, 0), p(q0, 1), p(q1, 1), p(q1, 0), [0, Math.cos(m), Math.sin(m)], c, k, z, [9, 9]); }
    if (up) this.shade(a0 - r, a0 + r, h0, h1, 0.8);
  }
  /** A ball on a post: a lamp. */
  ball(a: number, h: number, d: number, r: number, c: Color, kind: number, sides = 8, rows = 5) {
    const at = (i: number, j: number) => { const q = i / sides * 2 * Math.PI, e = (j / rows - 0.5) * Math.PI, n: P3 = [Math.cos(q) * Math.cos(e), Math.sin(e), Math.sin(q) * Math.cos(e)]; return this.put(a + n[0] * r, h + n[1] * r, d + n[2] * r, n, c, kind, 9, 9, 9, 9, 1); };
    for (let j = 0; j < rows; j++) { let was = -1; for (let i = 0; i <= sides; i++) { const x = at(i, j); at(i, j + 1); if (was >= 0) this.idx.push(was, x, x + 1, was, x + 1, was + 1); was = x; } }
  }
  /** A cloth with a pointed end that hangs from a rod; the wind from below blows its foot off the wall. */
  banner(a: number, h: number, w: number, t: number, c: Color, d0: number, d1: number, fine: boolean) {
    const x = w / 2, n = fine ? 4 : 1; let was = -1; for (let i = 0; i <= n; i++) { const v = i / n, y = h - t * v, d = d0 + (d1 - d0) * v * v, m: P3 = [0, 2 * (d1 - d0) * v / t, 1], l = this.put(a - x, y, d, m, c, K.CLOTH, -x, t * v, w, t, 1); this.put(a + x, y, d, m, c, K.CLOTH, x, t * v, w, t, 1); if (was >= 0) this.idx.push(was, l, l + 1, was, l + 1, was + 1); was = l; }
    const m: P3 = [0, 0.5, 1], e = this.put(a, h - t - x * 0.95, d1 + 0.1, m, c, K.CLOTH, 0, t + x * 0.95, w, t, 1); this.idx.push(was, was + 1, e); this.box(a - x - 0.3, a + x + 0.3, h - 0.05, h + 0.2, 0, d0 + 0.14, INK.gold, K.GOLD, { shade: 0 }); this.shade(a - x, a + x, h - t, h, 0.8);
  }
  /** Leaves and flowers that hang over an edge. */
  plant(a: number, h: number, d: number, wide: number, down: number, n: number, rnd: () => number) {
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, v = rnd() ** 1.5, x = a + u * wide * (1 - 0.55 * v), y = h + 0.35 - v * down, z = d + 0.1 + 0.5 * rnd() * (1 - 0.4 * v), s = 0.24 + 0.2 * rnd(), q = rnd() * 6.28, flower = rnd() < 0.14, c = flower ? INK.pink : rnd() < 0.4 ? INK.leaf2 : INK.leaf, m: P3 = [u * 0.5, 0.75 - v * 0.7 + 0.5 * (rnd() - 0.5), 0.8], ca = Math.cos(q) * s, sa = Math.sin(q) * s, sh = 0.62 + 0.38 * (1 - v) , lift = flower ? 0.28 : 0;
      const p = (e: number, f: number) => this.put(x + ca * e - sa * f, y + (sa * e + ca * f) * 0.75, z + lift + (sa * e - ca * f) * 0.45, m, c, flower ? K.BLOOM : K.LEAF, e, f, 1, 1, sh), k = flower ? 0.9 : 0.62, b = p(-1, 0); p(0, -k); p(1, 0); p(0, k); this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  /** The stone itself, in a net fine enough to carry shade and the light of the windows. holes: a0, a1, h0, h1 that stay open. */
  wall(a0: number, a1: number, h0: number, h1: number, da: number, dh: number, c: Color, kind: number, d = 0) {
    const n = Math.max(1, Math.round((a1 - a0) / da)), m = Math.max(1, Math.round((h1 - h0) / dh)), first = this.pos.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, h = h0 + (h1 - h0) * j / m; this.put(a, h, d, [0, 0, 1], c, kind, a, h, 1e4, 1e4, -1); if (i && j) { const b = first + j * (n + 1) + i; this.idx.push(b - n - 2, b - n - 1, b, b - n - 2, b, b - 1); } }
  }
  /** Several bays, one after the other; f draws bay i in a = 0 .. BAY. */
  bays(f: (i: number, at: number) => void) { for (let i = 0; i < BAYS; i++) { this.chance = (i * 0.61803) % 1; f(i, i * BAY); } this.chance = 0; }
  done() {
    const n = this.pos.length / 3, ao = this.aux, wrap = (x: number) => x - AROUND * Math.round(x / AROUND);
    for (let i = 0; i < n; i++) {
      const a = this.plan[i * 3], h = this.plan[i * 3 + 1], d = this.plan[i * 3 + 2]; let light = 0; for (const [ga, gh, gw, gt, k] of this.glows) { const x = Math.max(0, Math.abs(wrap(a - ga)) - gw); if (x > 3) continue; const y = Math.max(0, Math.abs(h - gh) - gt); if (y > 3) continue; light += k * Math.exp(-(x * x + y * y) * 0.55) * Math.exp(-Math.max(0, d - 0.5) * 0.5); } ao[i * 4 + 1] = Math.min(1, light);
      if (ao[i * 4] < 0) { let s = 0; for (const [a0, a1, h0, h1, k] of this.shades) { const round = a0 < -5e3, m = (a0 + a1) / 2, x = round ? 0 : Math.max(0, Math.abs(wrap(a - m)) - (a1 - a0) / 2); if (x > 1.6) continue; const up = h - h1, dn = h0 - h, y = Math.max(0, up, dn); if (y > 2.6) continue; s = Math.max(s, k * Math.exp(-x * 1.7 - Math.max(0, up) * 0.75 - Math.max(0, dn) * 1.3)); } ao[i * 4] = 1 - 0.62 * s; }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(this.nor, (x) => Math.round(Math.max(-1, Math.min(1, x)) * 127)), 3, true)); g.setAttribute('tint', new BufferAttribute(Uint8Array.from(this.tint, (x) => Math.round(x * 255)), 4, true)); g.setAttribute('quad', new BufferAttribute(new Float32Array(this.quadA), 4)); g.setAttribute('aux', new BufferAttribute(Uint8Array.from(ao, (x) => Math.round(Math.max(0, Math.min(1, x)) * 255)), 4, true)); g.setIndex(this.idx); return g;
  }
}

/** Many of one piece in one call. who, how: four numbers each for the paint. */
export class Many {
  readonly mesh: InstancedMesh; private readonly who: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; n = 0; private forced = false;
  constructor(g: BufferGeometry, m: Material, readonly most: number, order = 0) { const own = new BufferGeometry(); for (const k in g.attributes) own.setAttribute(k, g.attributes[k]); own.setIndex(g.index); this.who = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage); this.how = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage); own.setAttribute('who', this.who); own.setAttribute('how', this.how); this.mesh = new InstancedMesh(own, m, most); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = this.mesh.castShadow = this.mesh.receiveShadow = false; this.mesh.renderOrder = order; this.mesh.count = 0; this.mesh.visible = false; }
  begin() { this.n = 0; }
  /** Gives the place in the row, -1 when it is full. */
  add(m: Matrix4, a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0) { if (this.n >= this.most) return; this.mesh.setMatrixAt(this.n, m); this.who.setXYZW(this.n, a, b, c, d); this.how.setXYZW(this.n++, e, f, g, h); }
  end() { if (!this.n && this.forced) this.add(NOTHING); const n = this.mesh.count = this.n; this.mesh.visible = n > 0; if (!n) return; for (const x of [this.mesh.instanceMatrix, this.who, this.how]) x.needsUpdate = true; }
  /** Drawn even when there is none, so that shader and buffers are ready. */
  force(on: boolean) { this.forced = on; }
}
const NOTHING = new Matrix4().makeScale(0, 0, 0);
/** Plain pieces in x (screen: to the left), y, z: beams, wheels, stones. grow: how much of the half sizes of the copy (who.x, who.y, who.z) is added to a corner. */
export class Solid {
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly tint: number[] = []; private readonly quadA: number[] = []; private readonly aux: number[] = []; private readonly grow: number[] = []; private readonly idx: number[] = [];
  get triangles() { return this.idx.length / 3; }
  face(p: readonly P3[], n: P3, c: Color, k: number, ao = 1, size: readonly [number, number] | null = null, grow: readonly P3[] | null = null) {
    const len = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), w = size?.[0] ?? len(p[0], p[1]), h = size?.[1] ?? len(p[1], p[2]), l = Math.hypot(...n) || 1, f = this.pos.length / 3, uv = p.length === 4 ? [[0, 0], [w, 0], [w, h], [0, h]] : p.map(() => [w / 2, h / 2]);
    p.forEach((q, i) => { this.pos.push(...q); this.nor.push(n[0] / l, n[1] / l, n[2] / l); this.tint.push(c.r, c.g, c.b, k * 10 / 255); this.quadA.push(size && w > 8.9 ? 4.5 : uv[i][0], uv[i][1], w, h); this.aux.push(ao, 0, 0, 0); this.grow.push(...(grow?.[i] ?? [0, 0, 0])); }); for (let i = 2; i < p.length; i++) this.idx.push(f, f + i - 1, f + i);
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color, k: number, g: { x0?: number; x1?: number; y0?: number; y1?: number; long?: boolean } = {}, back = false) {
    const v = (a: number, b: number, d: number): [P3, P3] => [[a ? x1 : x0, b ? y1 : y0, d ? z1 : z0], [(a ? g.x1 : g.x0) ?? 0, (b ? g.y1 : g.y0) ?? 0, 0]], f = (q: [P3, P3][], n: P3, ao: number, s: [number, number] | null) => this.face(q.map((x) => x[0]), n, c, k, ao, s, q.map((x) => x[1])), L = g.long, dy = y1 - y0, dz = z1 - z0;
    f([v(0, 0, 0), v(1, 0, 0), v(1, 1, 0), v(0, 1, 0)], [0, 0, -1], 1, L ? [9, dy] : null); if (back) f([v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)], [0, 0, 1], 1, L ? [9, dy] : null); f([v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)], [0, -1, 0], 0.7, L ? [9, dz] : null); f([v(0, 1, 0), v(1, 1, 0), v(1, 1, 1), v(0, 1, 1)], [0, 1, 0], 0.9, L ? [9, dz] : null); f([v(0, 0, 0), v(0, 1, 0), v(0, 1, 1), v(0, 0, 1)], [-1, 0, 0], 0.8, null); f([v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)], [1, 0, 0], 0.8, null);
  }
  /** A ring or a disc (r0 = 0) round z: its face at z0 and its outer and inner edge down to z1. */
  disc(r0: number, r1: number, z0: number, z1: number, n: number, c: Color, k: number, o: { x?: number; edge?: Color; gx?: number; inner?: boolean } = {}) {
    const x = o.x ?? 0, g: P3 = [o.gx ?? 0, 0, 0]; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI, m = (a + b) / 2, p = (r: number, q: number, z: number): P3 => [x + Math.cos(q) * r, Math.sin(q) * r, z], G = [g, g, g, g]; if (r0 > 0) this.face([p(r0, a, z0), p(r0, b, z0), p(r1, b, z0), p(r1, a, z0)], [0, 0, -1], c, k, 1, [9, r1 - r0], G); else this.face([p(0, 0, z0), p(r1, a, z0), p(r1, b, z0)], [0, 0, -1], c, k, 1, [9, 9], G); this.face([p(r1, a, z0), p(r1, b, z0), p(r1, b, z1), p(r1, a, z1)], [Math.cos(m), Math.sin(m), 0], o.edge ?? c, k, 0.8, [9, 9], G); if (o.inner && r0 > 0) this.face([p(r0, a, z0), p(r0, b, z0), p(r0, b, z1), p(r0, a, z1)], [-Math.cos(m), -Math.sin(m), 0], o.edge ?? c, k, 0.6, [9, 9], G); }
  }
  done() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(this.nor, (x) => Math.round(x * 127)), 3, true)); g.setAttribute('tint', new BufferAttribute(Uint8Array.from(this.tint, (x) => Math.round(x * 255)), 4, true)); g.setAttribute('quad', new BufferAttribute(new Float32Array(this.quadA), 4)); g.setAttribute('aux', new BufferAttribute(Uint8Array.from(this.aux, (x) => Math.round(x * 255)), 4, true)); g.setAttribute('grow', new BufferAttribute(new Float32Array(this.grow), 3)); g.setIndex(this.idx); return g; }
}
