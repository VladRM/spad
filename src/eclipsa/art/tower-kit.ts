/**
 * Builds pieces of a round building, seen from outside (after src/zbor/art/shaft-kit.ts, which knows only the inside). Places are written as on a flat drawing of the wall: a = along it (arc at radius `R`, to the right), h = up, d = out of the stone.
 * Corners carry: tint = colour (as on the screen) and kind of paint; quad = place on the face and size of the face, so that the paint can draw edges, courses, panes; aux = shade, light of the windows near by, chance of the window.
 */
import { BufferAttribute, BufferGeometry, type Color } from 'three';
import { INK, K } from './tower-paint.ts';

type P3 = readonly [number, number, number];
export class Round {
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly tint: number[] = []; private readonly quadA: number[] = []; private readonly aux: number[] = []; private readonly idx: number[] = []; private readonly plan: number[] = [];
  /** what throws shade on the wall: a0, a1, h0, h1, how much; what throws light: a, h, half width, half height, strength */ private readonly shades: number[][] = []; private readonly glows: number[][] = [];
  /** written into every corner of the piece of now */ chance = 0; readonly around: number;
  /** R: true radius of the wall; step: how long a chord may be; lean: how much farther out the wall stands at height h */ constructor(readonly R: number, readonly step = 0.9, private readonly lean: (h: number) => number = () => 0) { this.around = 2 * Math.PI * R; }
  get triangles() { return this.idx.length / 3; }
  shade(a0: number, a1: number, h0: number, h1: number, k = 1) { this.shades.push([a0, a1, h0, h1, k]); }
  glow(a: number, h: number, w: number, t: number, k = 1) { this.glows.push([a, h, w, t, k]); }
  private put(a: number, h: number, d: number, n: P3, c: Color, k: number, u: number, v: number, w: number, t: number, ao: number) {
    const q = a / this.R, co = Math.cos(q), si = Math.sin(q), r = this.R + d + this.lean(h); this.pos.push(r * si, h, r * co); this.nor.push(n[0] * co + n[2] * si, n[1], n[2] * co - n[0] * si); this.tint.push(c.r, c.g, c.b, k * 10 / 255); this.quadA.push(u, v, w, t); this.aux.push(ao, 0, this.chance, 0); this.plan.push(a, h, d); return this.pos.length / 3 - 1;
  }
  /** Four corners round the face (a, h, d), normal n in the same axes; u runs along the first side. Long ones are cut to follow the curve. */
  face(p: P3, q: P3, s: P3, t: P3, n: P3, c: Color, k: number, ao: readonly [number, number, number, number] = [1, 1, 1, 1], size?: readonly [number, number]) {
    const l = Math.hypot(n[0], n[1], n[2]) || 1, m: P3 = [n[0] / l, n[1] / l, n[2] / l], cuts = Math.max(1, Math.ceil(Math.abs(q[0] - p[0]) / this.step - 0.01)), w = size?.[0] ?? Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), e = size?.[1] ?? Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]); let was = -1;
    const mix = (x: P3, y: P3, f: number): P3 => [x[0] + (y[0] - x[0]) * f, x[1] + (y[1] - x[1]) * f, x[2] + (y[2] - x[2]) * f];
    for (let i = 0; i <= cuts; i++) { const f = i / cuts, x = mix(p, q, f), y = mix(t, s, f), u = w > 1e3 ? 1e3 + x[0] : f * w, b = this.put(...x, m, c, k, u, 0, w, e, ao[0] + (ao[1] - ao[0]) * f); this.put(...y, m, c, k, u, e, w, e, ao[3] + (ao[2] - ao[3]) * f); if (was >= 0) this.idx.push(was, b, b + 1, was, b + 1, was + 1); was = b; }
  }
  tri(p: P3, q: P3, s: P3, n: P3, c: Color, k: number, ao: readonly [number, number, number] = [1, 1, 1]) { const l = Math.hypot(...n) || 1, m: P3 = [n[0] / l, n[1] / l, n[2] / l], i = this.put(...p, m, c, k, 4.5, 4.5, 9, 9, ao[0]); this.put(...q, m, c, k, 4.5, 4.5, 9, 9, ao[1]); this.put(...s, m, c, k, 4.5, 4.5, 9, 9, ao[2]); this.idx.push(i, i + 1, i + 2); }
  /** A moulding all the way round: its outline from below to above, [d, h]. */
  ring(line: readonly (readonly [number, number])[], c: Color, k: number, o: { shade?: number; low?: Color } = {}) {
    for (let i = 0; i + 1 < line.length; i++) { const [d0, h0] = line[i], [d1, h1] = line[i + 1], n: P3 = [0, -(d1 - d0), h1 - h0], under = d1 > d0 && Math.abs(h1 - h0) < Math.abs(d1 - d0); this.face([0, h0, d0], [this.around, h0, d0], [this.around, h1, d1], [0, h1, d1], n, under ? o.low ?? c : c, k, under ? [0.45, 0.45, 0.9, 0.9] : [0.85, 0.85, 1, 1], [1e4, Math.hypot(d1 - d0, h1 - h0)]); }
    if (o.shade !== 0) { const h = line.map((q) => q[1]); this.shade(-1e4, 1e4, Math.min(...h), Math.max(...h), o.shade ?? 1); }
  }
  /** A block on the wall. */
  box(a0: number, a1: number, h0: number, h1: number, d0: number, d1: number, c: Color, k: number, o: { shade?: number; top?: boolean; low?: boolean } = {}) {
    const f = 0.55; this.face([a0, h0, d1], [a1, h0, d1], [a1, h1, d1], [a0, h1, d1], [0, 0, 1], c, k); if (o.top !== false) this.face([a0, h1, d1], [a1, h1, d1], [a1, h1, d0], [a0, h1, d0], [0, 1, 0], c, k, [1, 1, f, f]); if (o.low !== false) this.face([a0, h0, d1], [a1, h0, d1], [a1, h0, d0], [a0, h0, d0], [0, -1, 0], c, k, [0.8, 0.8, 0.35, 0.35]);
    this.face([a0, h0, d0], [a0, h0, d1], [a0, h1, d1], [a0, h1, d0], [-1, 0, 0], c, k, [f, 1, 1, f]); this.face([a1, h0, d0], [a1, h0, d1], [a1, h1, d1], [a1, h1, d0], [1, 0, 0], c, k, [f, 1, 1, f]); if (o.shade !== 0) this.shade(a0, a1, h0, h1, (o.shade ?? 1) * Math.min(1, d1 * 1.2));
  }
  /** The outline of an arch: from the lower left over the crown to the lower right. */
  private outline(x: number, t: number, n: number): [number, number][] { const o: [number, number][] = [[-x, 0]]; for (let i = 0; i <= n; i++) { const q = Math.PI * (1 - i / n); o.push([Math.cos(q) * x, t - x + Math.sin(q) * x]); } o.push([x, 0]); return o; }
  /** An arch: the opening (kind PANE or ARCH) in a raised frame. */
  arch(a: number, h: number, w: number, t: number, kind: number, o: { n?: number; frame?: number; c?: Color; k?: number; deep?: number; sill?: Color | null; spill?: number; back?: number } = {}) {
    const n = o.n ?? 6, x = w / 2, g = o.frame ?? 0.14, D = o.deep ?? 0.2, B = o.back ?? 0.03, c = o.c ?? INK.pale, k = o.k ?? K.SLAB, p0 = this.outline(x, t, n), p1 = this.outline(x + g, t + g, n), at = (b: readonly [number, number], d: number): P3 => [a + b[0], h + b[1], d];
    for (let i = 0; i < p0.length - 1; i++) { const j = p0.length - 1 - i, m = j - 1; if (i >= m) break; const q = [p0[i], p0[j], p0[m], p0[i + 1]].map((b) => this.put(a + b[0], h + b[1], B, [0, 0, 1], INK.white, kind, b[0], b[1], w, t, 1)); this.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    for (let i = 0; i < p0.length - 1; i++) { const u = p0[i], v = p0[i + 1], u1 = p1[i], v1 = p1[i + 1], nx = v[1] - u[1], ny = -(v[0] - u[0]); this.face(at(u, B), at(v, B), at(v, D), at(u, D), [nx, ny, 0.1], c, k, [0.4, 0.4, 0.9, 0.9], [9, 9]); this.face(at(u, D), at(v, D), at(v1, D), at(u1, D), [0, 0, 1], c, k, [1, 1, 1, 1], [9, g]); this.face(at(u1, D), at(v1, D), at(v1, 0), at(u1, 0), [-nx, -ny, 0.2], c, k, [0.9, 0.9, 0.5, 0.5], [9, 9]); }
    if (o.sill !== null) this.box(a - x - g - 0.05, a + x + g + 0.05, h - 0.13, h, 0, D + 0.12, o.sill ?? INK.gold, K.GOLD, { shade: 0.6 }); this.shade(a - x - g, a + x + g, h, h + t + g, 0.6); if (o.spill !== 0) this.glow(a, h + t * 0.45, x + 0.1, t * 0.4, o.spill ?? 1);
  }
  /** A pointed roof or spike on `sides` corners: from radius r at h0 to r1 at h1. */
  cone(a: number, d: number, h0: number, h1: number, r0: number, r1: number, sides: number, c: Color, k: number, turn = 0) {
    for (let i = 0; i < sides; i++) { const q0 = (i / sides + turn) * 2 * Math.PI, q1 = ((i + 1) / sides + turn) * 2 * Math.PI, m = (q0 + q1) / 2, p = (q: number, r: number, h: number): P3 => [a + Math.cos(q) * r, h, d + Math.sin(q) * r], n: P3 = [Math.cos(m), (r0 - r1) / Math.max(0.05, h1 - h0), Math.sin(m)]; if (r1 < 0.01) this.tri(p(q0, r0, h0), p(q1, r0, h0), p(q0, 0, h1), n, c, k, [0.75, 0.75, 1]); else this.face(p(q0, r0, h0), p(q1, r0, h0), p(q1, r1, h1), p(q0, r1, h1), n, c, k, [0.8, 0.8, 1, 1]); }
  }
  /** The sun of the tower: a round shield of stone in rings of gold, on it a domed sun with long and short rays. r: whole radius. */
  sun(a: number, h: number, d: number, r: number, n = 32, rays = 16) {
    const at = (q: number, e: number, z: number): P3 => [a + Math.sin(q) * e, h + Math.cos(q) * e, z], T = 2 * Math.PI, band = (r0: number, z0: number, r1: number, z1: number, c: Color, k: number, ao: readonly [number, number] = [1, 1]) => { for (let i = 0; i < n; i++) { const q0 = i / n * T, q1 = (i + 1) / n * T, m = (q0 + q1) / 2, s = z0 - z1, f = r1 - r0; this.face(at(q0, r0, z0), at(q1, r0, z0), at(q1, r1, z1), at(q0, r1, z1), [Math.sin(m) * s, Math.cos(m) * s, f], c, k, [ao[0], ao[0], ao[1], ao[1]], [9, Math.abs(f) + Math.abs(s)]); } };
    const f = r * 0.86; band(r, d + 0.16, r + 0.02, 0, INK.bronze, K.GOLD, [0.8, 0.4]); band(r - 0.07, d + 0.24, r, d + 0.16, INK.rich, K.GOLD); band(f, d + 0.24, r - 0.07, d + 0.24, INK.gold, K.GOLD); band(f - 0.06, d, f, d + 0.24, INK.rich, K.GOLD, [0.4, 0.9]);
    band(r * 0.72, d, f - 0.06, d, INK.stone, K.SLAB, [0.9, 0.55]); band(r * 0.68, d + 0.07, r * 0.72, d + 0.07, INK.rich, K.GOLD); band(r * 0.10, d, r * 0.68, d, INK.dark, K.SLAB, [0.5, 0.95]);
    this.shade(a - r, a + r, h - r, h + r, 1); this.glows.push([a, h, r * 0.5, r * 0.5, 0.75]);
    const R0 = r * 0.33, z = d + 0.10, H = 0.34; for (let i = 0; i < rays; i++) { const q = i / rays * T, long = i % 2 ? r * 0.52 : r * 0.78, w = T / rays * 0.46, tip = at(q, long, z + 0.04), l = at(q - w, R0 * 1.12, z), e = at(q + w, R0 * 1.12, z), top = at(q, R0 * 1.02, z + H * 0.75), c = Math.cos(q), s = Math.sin(q); this.tri(l, tip, top, [-c * 0.75 + s * 0.2, s * 0.75 + c * 0.2, 0.9], INK.gold, K.SUN); this.tri(e, tip, top, [c * 0.75 + s * 0.2, -s * 0.75 + c * 0.2, 0.9], INK.rich, K.SUN); }
    band(R0, z + H, R0 * 1.12, z, INK.rich, K.SUN); const m = 12, face = (r0: number, z0: number, r1: number, z1: number) => { for (let i = 0; i < m; i++) { const q0 = i / m * T, q1 = (i + 1) / m * T, g = (q0 + q1) / 2, s = z0 - z1; if (r0 < 0.01) this.tri(at(q0, r1, z1), at(q1, r1, z1), [a, h, z0], [Math.sin(g) * s, Math.cos(g) * s, r1], INK.gold, K.SUN); else this.face(at(q0, r0, z0), at(q1, r0, z0), at(q1, r1, z1), at(q0, r1, z1), [Math.sin(g) * s, Math.cos(g) * s, r1 - r0], INK.gold, K.SUN, undefined, [9, 9]); } };
    face(R0 * 0.62, z + H + 0.20, R0, z + H); face(0, z + H + 0.28, R0 * 0.62, z + H + 0.20);
  }
  /** The stone itself, in a net fine enough to carry shade and the light of the windows. */
  wall(h0: number, h1: number, da: number, dh: number, c: Color, d = 0) {
    const n = Math.round(this.around / da), m = Math.max(1, Math.round((h1 - h0) / dh)), first = this.pos.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = this.around * i / n, h = h0 + (h1 - h0) * j / m; this.put(a, h, d, [0, 0, 1], c, K.STONE, a * 50.45 / this.around, h + 40, 1e4, 1e4, -1); if (i && j) { const b = first + j * (n + 1) + i; this.idx.push(b - n - 2, b - n - 1, b, b - n - 2, b, b - 1); } }
  }
  done() {
    const n = this.pos.length / 3, ao = this.aux, A = this.around, wrap = (x: number) => x - A * Math.round(x / A);
    for (let i = 0; i < n; i++) {
      const a = this.plan[i * 3], h = this.plan[i * 3 + 1], d = this.plan[i * 3 + 2]; let light = 0; for (const [ga, gh, gw, gt, k] of this.glows) { const x = Math.max(0, Math.abs(wrap(a - ga)) - gw); if (x > 2) continue; const y = Math.max(0, Math.abs(h - gh) - gt); if (y > 2) continue; light += k * Math.exp(-(x * x + y * y) * 2.2) * Math.exp(-Math.max(0, d - 0.3) * 0.6); } ao[i * 4 + 1] = Math.min(1, light);
      if (ao[i * 4] < 0) { let s = 0; for (const [a0, a1, h0, h1, k] of this.shades) { const round = a0 < -5e3, m = (a0 + a1) / 2, x = round ? 0 : Math.max(0, Math.abs(wrap(a - m)) - (a1 - a0) / 2); if (x > 1.2) continue; const up = h - h1, dn = h0 - h, y = Math.max(0, up, dn); if (y > 2) continue; s = Math.max(s, k * Math.exp(-x * 2.6 - Math.max(0, up) * 2.4 - Math.max(0, dn) * 1.1)); } ao[i * 4] = 1 - 0.8 * s; }
    }
    const g = new BufferGeometry(), u8 = (a: number[]) => new BufferAttribute(Uint8Array.from(a, (x) => Math.round(Math.max(0, Math.min(1, x)) * 255)), 4, true); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(this.nor, (x) => Math.round(Math.max(-1, Math.min(1, x)) * 127)), 3, true)); g.setAttribute('tint', u8(this.tint)); g.setAttribute('quad', new BufferAttribute(new Float32Array(this.quadA), 4)); g.setAttribute('aux', u8(ao)); g.setIndex(this.idx); return g;
  }
}
