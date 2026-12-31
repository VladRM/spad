/** TEST ONLY: paints a room, a person and a sword straight into Planes. A crude stand-in for a webcam, not evidence for a real one. */
import type { Hand, Landmarks, Planes, SaberProfile, Vec } from './types';
import { chromaOf, makeModel } from './color';

type RGB = [number, number, number];
export interface Obj { x: number; y: number; r: number; rgb: RGB; /** half size of a box instead of a disc */ box?: Vec }
export interface SwordPose { hand: Vec; /** degrees, scene */ angle: number; /** cos of the tilt towards the camera */ flat?: number }
export interface SceneOpts {
  w?: number; h?: number; u?: number; cx?: number; shoulderY?: number;
  hand?: Hand; length?: number; band?: number;
  hiltRgb?: RGB; tipRgb?: RGB; shirt?: RGB;
  objects?: Obj[];
  light?: 'normal' | 'warm' | 'dim' | 'bright';
  /** Seconds the shutter stays open. */
  exposure?: number;
  /** Colour saturation left by the camera. */
  sat?: number;
  seed?: number;
  /** Landmark noise, image heights. */
  lmNoise?: number;
  /** Share of a band's width that the camera burns out to near white; only the rim keeps its colour. */
  washed?: number;
  /** Colour of the foam between the bands, and of the handle: from behind the fist to `handle` shoulder widths above it. */
  bladeRgb?: RGB; gripRgb?: RGB; handle?: number;
  /** Colour of the last `capLen` of the blade, on both sides of the tip band. */
  capRgb?: RGB; capLen?: number;
  /** No tape on it: nothing but blade, handle and cap. */
  bare?: 'both' | 'hilt' | false;
  /** Length and width of the bands, shoulder widths; default: from `band`. */
  hiltLen?: number; tipLen?: number; bandWidth?: number;
  /** Fist to hilt band, shoulder widths. Small = the fist covers part of the band. */
  grip?: number;
  skin?: RGB;
  /** Bare neck. */
  neck?: boolean;
  /** White balance and light wandering: hue turned by degrees, saturation and light multiplied. */
  drift?: ((t: number) => { hue?: number; sat?: number; gain?: number }) | null;
}
export const GREEN: RGB = [70, 235, 60], PINK: RGB = [255, 45, 150];
/** Neon tape as an overexposing webcam shows it. */
export const PALE_PINK: RGB = [250, 140, 170], SALMON: RGB = [255, 130, 140], PALE_ORANGE: RGB = [255, 165, 100], PALE_GREEN: RGB = [150, 240, 150], PALE_YELLOW: RGB = [240, 240, 140];
export const YELLOW: RGB = [245, 225, 40], BLUE: RGB = [40, 100, 225], RED: RGB = [200, 40, 40];
/** The player's own toy: red handle, grey blade, black tip. Tape goes on top. */
export const TOY: SceneOpts = { gripRgb: RED, handle: 0.22, bladeRgb: [135, 137, 140], capRgb: [22, 22, 24], capLen: 0.35, bandWidth: 0.14, hiltLen: 0.2, tipLen: 0.2, grip: 0.42 };
const SKIN: RGB = [222, 172, 142], FOAM: RGB = [70, 72, 78];
const LIGHT = {
  normal: { k: [1, 1, 1], gain: 1, noise: 1 }, warm: { k: [1.12, 0.95, 0.6], gain: 0.9, noise: 1.3 },
  dim: { k: [1.05, 1, 0.85], gain: 0.22, noise: 2.2 }, bright: { k: [1, 1, 1.03], gain: 1.7, noise: 0.8 },
};
/** Fist to hilt band along the blade, shoulder widths. */
const GRIP = 0.3;

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  const f = () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  return { next: f, gauss: () => Math.sqrt(-2 * Math.log(f() + 1e-12)) * Math.cos(6.2831853 * f()) };
}
const lin = (c: number) => (c / 255) ** 2.2;
const ENC = Uint8Array.from({ length: 4097 }, (_, i) => Math.round(255 * (i / 4096) ** (1 / 2.2)));
const enc = (x: number) => ENC[x >= 1 ? 4096 : x <= 0 ? 0 : (x * 4096) | 0];

export interface Truth { hilt: Vec; tip: Vec; angle: number }

export class Scene {
  readonly w: number; readonly h: number; readonly aspect: number; readonly u: number;
  readonly o: Required<Omit<SceneOpts, 'objects'>> & { objects: Obj[] };
  private bg: Float32Array; private acc: Float32Array;
  private rand: ReturnType<typeof rng>; private tile = new Float32Array(3 * 65536);
  readonly planes: Planes;
  sway = 0;

  constructor(o: SceneOpts = {}) {
    this.o = {
      w: 320, h: 180, u: 0.17, cx: 0.89, shoulderY: 0.6, hand: 'right', length: 1.9, band: 0.2, hiltRgb: GREEN, tipRgb: PINK,
      shirt: [60, 90, 150], objects: [], light: 'normal', exposure: 1 / 60, sat: 0.8, seed: 1, lmNoise: 0.004,
      washed: 0, bladeRgb: FOAM, gripRgb: FOAM, handle: 0.18, capRgb: FOAM, capLen: 0, bare: false, hiltLen: 0, tipLen: 0, bandWidth: 0, grip: GRIP, skin: SKIN, neck: false, drift: null, ...o,
    };
    const { w, h } = this.o;
    this.w = w; this.h = h; this.aspect = w / h; this.u = this.o.u;
    this.rand = rng(this.o.seed);
    this.planes = { w, h, y: new Uint8Array(w * h), u: new Uint8Array(w * h), v: new Uint8Array(w * h) };
    this.acc = new Float32Array(3 * w * h);
    this.bg = new Float32Array(3 * w * h);
    // Noise tile; chroma noise is correlated between neighbours, as after a camera's own processing.
    const T = this.tile, g = this.rand.gauss;
    for (let i = 0; i < 65536; i++) T[i] = g() * 2.5;
    for (const c of [1, 2]) for (let i = 0, p = 0; i < 65536; i++) { const n = g() * 2.2; T[c * 65536 + i] = n * 0.8 + p * 0.6; p = n; }
    this.room();
  }

  /** Beige wall, wooden floor, shelf with books, a plant, a curtain; then the asked-for objects. */
  private room() {
    const { w, h } = this.o, A = this.aspect, r = rng(this.o.seed + 7), b = this.bg;
    const fill = (x0: number, y0: number, x1: number, y1: number, c: RGB, disc = false) => {
      const px = [(1 - x1 / A) * w, (1 - x0 / A) * w], py = [(1 - y1) * h, (1 - y0) * h];
      const mx = (px[0] + px[1]) / 2, my = (py[0] + py[1]) / 2, R = (py[1] - py[0]) / 2;
      for (let y = Math.max(0, Math.round(py[0])); y < Math.min(h, Math.round(py[1])); y++) for (let x = Math.max(0, Math.round(px[0])); x < Math.min(w, Math.round(px[1])); x++) {
        if (disc && (x + 0.5 - mx) ** 2 + (y + 0.5 - my) ** 2 > R * R) continue;
        const i = 3 * (y * w + x), s = 0.92 + 0.16 * r.next();
        for (let k = 0; k < 3; k++) b[i + k] = lin(c[k]) * s;
      }
    };
    fill(0, 0, A, 1, [205, 195, 175]); fill(0, 0, A, 0.18, [150, 110, 72]);
    const books: RGB[] = [[150, 50, 45], [40, 80, 130], [190, 160, 70], [60, 100, 60], [120, 70, 110], [210, 200, 190], [180, 95, 50]];
    for (let i = 0; i < 14; i++) fill(0.05 + i * 0.03, 0.72, 0.078 + i * 0.03, 0.86 + 0.03 * r.next(), books[(r.next() * books.length) | 0]);
    fill(A - 0.28, 0.2, A - 0.02, 0.95, [70, 95, 130]);
    for (let i = 0; i < 12; i++) { const x = A - 0.42 + 0.12 * r.next(), y = 0.2 + 0.2 * r.next(); fill(x, y, x + 0.05, y + 0.05, [65 + 25 * r.next(), 110 + 25 * r.next(), 50], true); }
    for (const o of this.o.objects) { const bx = o.box ?? { x: o.r, y: o.r }; fill(o.x - bx.x, o.y - bx.y, o.x + bx.x, o.y + bx.y, o.rgb, !o.box); }
  }

  truth(p: SwordPose): Truth {
    const a = p.angle / 180 * Math.PI, f = p.flat ?? 1, u = this.u, c = Math.cos(a), s = Math.sin(a), g = this.o.grip * u * f, L = this.o.length * u * f;
    const hilt = { x: p.hand.x + g * c, y: p.hand.y + g * s };
    return { hilt, tip: { x: hilt.x + L * c, y: hilt.y + L * s }, angle: p.angle };
  }

  /** Shoulder, elbow, wrist of the arm that puts the fist at `hand`; two-bone solution, elbow down. */
  private arm(side: Hand, hand: Vec) {
    const u = this.u, S = { x: this.o.cx + this.sway + (side === 'right' ? 0.5 : -0.5) * u, y: this.o.shoulderY };
    const a = 0.8 * u, b = 0.95 * u, dx = hand.x - S.x, dy = hand.y - S.y, d = Math.min(Math.hypot(dx, dy) || 1e-6, 0.999 * (a + b));
    const t = Math.atan2(dy, dx), q = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)))) * (side === 'right' ? -1 : 1);
    const E = { x: S.x + a * Math.cos(t + q), y: S.y + a * Math.sin(t + q) };
    const f = Math.hypot(hand.x - E.x, hand.y - E.y) || 1;
    return { S, E, W: { x: hand.x - 0.2 * u * (hand.x - E.x) / f, y: hand.y - 0.2 * u * (hand.y - E.y) / f }, H: hand };
  }

  /**
   * One frame whose exposure is centred on `t`. `pose` gives the sword at any moment (null = no sword; then `idle` moves the hand).
   * `hide` covers a band as another hand or a sleeve would.
   */
  render(t: number, pose: (t: number) => SwordPose | null, opt: { idle?: (t: number) => Vec; hide?: 'hilt' | 'tip'; other?: (t: number) => Vec; nobody?: boolean } = {}): Planes {
    const { w, h, exposure, hand, band } = this.o, u = this.u, acc = this.acc, A = this.aspect;
    acc.set(this.bg);
    const sx = this.o.cx + this.sway, sy = this.o.shoulderY;
    const skin = this.o.skin.map(lin), shirt = this.o.shirt.map(lin), hair = [60, 42, 30].map(lin), pants = [50, 52, 60].map(lin), foam = this.o.bladeRgb.map(lin), gripC = this.o.gripRgb.map(lin), capC = this.o.capRgb.map(lin), hc = this.o.hiltRgb.map(lin), tc = this.o.tipRgb.map(lin);
    // A capsule, blended by coverage (weight k of the exposure).
    const cap = (a: Vec, b: Vec, r: number, c: number[], buf: Float32Array) => {
      const ax = (1 - a.x / A) * w, ay = (1 - a.y) * h, bx = (1 - b.x / A) * w, by = (1 - b.y) * h, R = r * h, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - R - 1)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + R + 1));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - R - 1)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + R + 1));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - ax, py = y + 0.5 - ay, k = Math.max(0, Math.min(1, (px * dx + py * dy) / l2));
        const m = R + 0.5 - Math.hypot(px - k * dx, py - k * dy);
        if (m <= 0) continue;
        const f = m > 1 ? 1 : m, i = 3 * (y * w + x);
        // Rounded shading so bands are not flat patches.
        const sh = 1.08 - 0.3 * (1 - Math.min(1, m / R));
        for (let q = 0; q < 3; q++) buf[i + q] += f * (c[q] * sh - buf[i + q]);
      }
    };
    if (!opt.nobody) {
      cap({ x: sx, y: sy - 0.15 * u }, { x: sx, y: sy - 1.3 * u }, 0.45 * u, shirt, acc);
      cap({ x: sx - 0.2 * u, y: sy - 1.7 * u }, { x: sx - 0.25 * u, y: -0.1 }, 0.2 * u, pants, acc);
      cap({ x: sx + 0.2 * u, y: sy - 1.7 * u }, { x: sx + 0.25 * u, y: -0.1 }, 0.2 * u, pants, acc);
      if (this.o.neck) cap({ x: sx, y: sy }, { x: sx, y: sy + 0.3 * u }, 0.16 * u, skin, acc);
      cap({ x: sx, y: sy + 0.6 * u }, { x: sx, y: sy + 0.75 * u }, 0.33 * u, hair, acc);
      cap({ x: sx, y: sy + 0.45 * u }, { x: sx, y: sy + 0.6 * u }, 0.27 * u, skin, acc);
      const o = this.arm(hand === 'right' ? 'left' : 'right', opt.other?.(t) ?? this.rest(hand === 'right' ? 'left' : 'right'));
      cap(o.S, o.E, 0.13 * u, shirt, acc); cap(o.E, o.W, 0.09 * u, skin, acc); cap(o.H, o.H, 0.13 * u, skin, acc);
    }
    // Moving parts, averaged over the exposure in linear light.
    const p0 = pose(t - exposure / 2), p1 = pose(t + exposure / 2);
    let N = 1;
    if (p0 && p1) { const a = this.truth(p0), b = this.truth(p1); N = Math.max(1, Math.min(40, Math.ceil(Math.hypot(a.tip.x - b.tip.x, a.tip.y - b.tip.y) * h / 1.5))); }
    const draw = (tt: number, buf: Float32Array) => {
      const p = pose(tt), hd = p?.hand ?? opt.idle?.(tt) ?? this.rest(hand);
      const a = this.arm(hand, hd);
      cap(a.S, a.E, 0.13 * u, shirt, buf);
      if (p) {
        const T = this.truth(p), c = Math.cos(p.angle / 57.29578), s = Math.sin(p.angle / 57.29578), f = p.flat ?? 1;
        const half = 0.5 * band * u * f, e = { x: T.tip.x + 1.3 * half * c, y: T.tip.y + 1.3 * half * s };
        // Bands: length ~ 1.3, width ~ 0.77 of `band`, so sqrt(area) is about `band`.
        const wd = this.o.bandWidth ? 0.5 * this.o.bandWidth * u : 0.385 * band * u, at = (q: Vec, k: number) => ({ x: q.x + k * f * c, y: q.y + k * f * s });
        cap(p.hand, e, wd * 0.95, foam, buf);
        cap(at(p.hand, -0.25 * u), at(p.hand, this.o.handle * u), wd * 0.95, gripC, buf);
        if (this.o.capLen) cap(at(T.tip, -0.5 * this.o.capLen * u), at(T.tip, 0.5 * this.o.capLen * u), wd * 0.97, capC, buf);
        const bandAt = (q: Vec, col: number[], len: number) => {
          const l = len ? Math.max(0.001, 0.5 * len * u - wd) : 0.325 * band * u;
          cap(at(q, -l), at(q, l), wd, col, buf);
          if (this.o.washed) cap(at(q, -l), at(q, l), wd * this.o.washed, col.map(v => 0.88 + 0.12 * v), buf);
        };
        if (opt.hide !== 'hilt' && !this.o.bare) bandAt(T.hilt, hc, this.o.hiltLen);
        if (opt.hide !== 'tip' && this.o.bare !== 'both') bandAt(T.tip, tc, this.o.tipLen);
      }
      cap(a.E, a.W, 0.09 * u, skin, buf); cap(hd, hd, 0.13 * u, skin, buf);
    };
    if (!opt.nobody) {
      if (N === 1) draw(t, acc);
      else {
        const base = Float32Array.from(acc), sum = new Float32Array(acc.length), one = new Float32Array(acc.length);
        for (let i = 0; i < N; i++) { one.set(base); draw(t + exposure * ((i + 0.5) / N - 0.5), one); for (let k = 0; k < sum.length; k++) sum[k] += one[k]; }
        for (let k = 0; k < sum.length; k++) acc[k] = sum[k] / N;
      }
    }
    this.develop(this.o.drift?.(t) ?? {});
    return this.planes;
  }

  /** Light, tone curve, YUV with a slightly soft chroma, noise. */
  private develop(d: { hue?: number; sat?: number; gain?: number }) {
    const { w, h, light } = this.o, sat = this.o.sat * (d.sat ?? 1), g0 = d.gain ?? 1, hc = Math.cos((d.hue ?? 0) / 57.29578), hs = Math.sin((d.hue ?? 0) / 57.29578);
    const { y: Y, u: U, v: V } = this.planes, a = this.acc, L = LIGHT[light], n = w * h;
    const kr = L.k[0] * L.gain * g0, kg = L.k[1] * L.gain * g0, kb = L.k[2] * L.gain * g0, T = this.tile, nz = L.noise;
    const cu = new Float32Array(n), cv = new Float32Array(n), off = (this.rand.next() * 65536) | 0;
    for (let i = 0; i < n; i++) {
      const r = enc(a[3 * i] * kr), g = enc(a[3 * i + 1] * kg), b = enc(a[3 * i + 2] * kb);
      Y[i] = Math.max(0, Math.min(255, 0.299 * r + 0.587 * g + 0.114 * b + T[(i + off) & 65535] * nz));
      const cb = sat * (-0.1687 * r - 0.3313 * g + 0.5 * b), cr = sat * (0.5 * r - 0.4187 * g - 0.0813 * b);
      cu[i] = hc * cb - hs * cr; cv[i] = hs * cb + hc * cr;
    }
    for (let i = 0; i < n; i++) {
      const l = i > 0 ? i - 1 : i, r = i < n - 1 ? i + 1 : i, up = i >= w ? i - w : i, dn = i < n - w ? i + w : i, k = (i * 7 + off) & 65535;
      U[i] = Math.max(0, Math.min(255, 128.5 + 0.6 * cu[i] + 0.1 * (cu[l] + cu[r] + cu[up] + cu[dn]) + T[65536 + k] * nz));
      V[i] = Math.max(0, Math.min(255, 128.5 + 0.6 * cv[i] + 0.1 * (cv[l] + cv[r] + cv[up] + cv[dn]) + T[131072 + k] * nz));
    }
  }

  rest(side: Hand): Vec { return { x: this.o.cx + this.sway + (side === 'right' ? 0.62 : -0.62) * this.u, y: this.o.shoulderY - 1.6 * this.u }; }

  landmarks(t: number, pose: (t: number) => SwordPose | null, opt: { idle?: (t: number) => Vec; other?: (t: number) => Vec } = {}): Landmarks {
    const lm = new Float32Array(33 * 4), u = this.u, sx = this.o.cx + this.sway, sy = this.o.shoulderY, other: Hand = this.o.hand === 'right' ? 'left' : 'right';
    const g = this.rand.gauss, s = this.o.lmNoise;
    const set = (i: number, p: Vec, v = 0.95) => { lm[4 * i] = 1 - (p.x + g() * s) / this.aspect; lm[4 * i + 1] = 1 - (p.y + g() * s); lm[4 * i + 3] = v; };
    for (let i = 0; i <= 10; i++) set(i, { x: sx, y: sy + 0.55 * u });
    const arms = { [this.o.hand]: this.arm(this.o.hand, pose(t)?.hand ?? opt.idle?.(t) ?? this.rest(this.o.hand)), [other]: this.arm(other, opt.other?.(t) ?? this.rest(other)) };
    for (const [side, i] of [['left', 11], ['right', 12]] as const) { const a = arms[side]; set(i, a.S); set(i + 2, a.E); set(i + 4, a.W); }
    for (const [i, d] of [[23, -1], [24, 1]] as const) { set(i, { x: sx + d * 0.3 * u, y: sy - 1.6 * u }); set(i + 2, { x: sx + d * 0.3 * u, y: sy - 2.6 * u }); set(i + 4, { x: sx + d * 0.3 * u, y: sy - 3.5 * u }); }
    return lm;
  }

  /** What a calibration in this light would roughly give, from a clean measurement of the painted colours. */
  profile(): SaberProfile {
    const L = LIGHT[this.o.light], m = (c: RGB) => {
      const [r, g, b] = c.map((x, i) => enc(lin(x) * L.k[i] * L.gain)), s = this.o.sat;
      return makeModel(s * (-0.1687 * r - 0.3313 * g + 0.5 * b), s * (0.5 * r - 0.4187 * g - 0.0813 * b), 0.299 * r + 0.587 * g + 0.114 * b);
    };
    const hilt = m(this.o.hiltRgb), tip = m(this.o.tipRgb);
    if (Math.min(chromaOf(hilt), chromaOf(tip)) < 1) throw new Error('grey band');
    return { version: 1, hilt, tip, length: this.o.length, bandSize: this.o.band, hand: this.o.hand };
  }
}

const mj = (s: number) => { s = Math.max(0, Math.min(1, s)); return s * s * s * (10 - 15 * s + 6 * s * s); };
/** A swing whose tip travels towards `dir` (degrees) at its fastest point: the blade turns through `sweep` while the hand moves along. */
export function swing(s: Scene, dir: number, start: number, dur: number, sweep = 90, turn: 1 | -1 = 1): (t: number) => SwordPose {
  const mid = dir - turn * 90, d = dir / 57.29578, u = s.u;
  const c = { x: s.o.cx + 0.2 * u, y: s.o.shoulderY - 0.4 * u };
  return t => {
    const k = mj((t - start) / dur) - 0.5, w = 0.02 * Math.sin(t * 9);
    return { hand: { x: c.x + (0.6 * k + w * 0.3) * u * Math.cos(d), y: c.y + (0.6 * k + w * 0.3) * u * Math.sin(d) }, angle: mid + turn * k * sweep + 57 * w * 0.4 };
  };
}
/** Held as still as a person can. */
export const hold = (s: Scene, angle: number, flat = 1, at?: Vec) => (t: number): SwordPose => ({
  hand: { x: (at?.x ?? s.o.cx + 0.5 * s.u) + 0.004 * Math.sin(t * 7.1), y: (at?.y ?? s.o.shoulderY - 0.5 * s.u) + 0.004 * Math.sin(t * 5.3 + 1) },
  angle: angle + 1.5 * Math.sin(t * 4.7), flat,
});
