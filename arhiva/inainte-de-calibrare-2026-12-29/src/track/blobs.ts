/** Connected components of the two band colours: one pass over the pixels, run based, no allocation per frame. */
import type { Planes } from './types';
import { SEED, type ColorTable } from './color';

export interface Blob {
  area: number; seeds: number;
  /** Sum of chroma along the band's hue. Motion blur spreads it but hardly changes it, unlike the area. */
  mass: number;
  /** Chroma-weighted centroid and variances, plane pixels. */
  cx: number; cy: number; vxx: number; vyy: number; vxy: number;
  x0: number; y0: number; x1: number; y1: number;
  /** Mean chroma / model chroma. */
  q: number;
  /** Mean colour, relative to neutral. */
  mu: number; mv: number;
  /** Long axis (radians, image space) and long/short ratio. */
  axis: number; elong: number;
}
const blank = (): Blob => ({ area: 0, seeds: 0, mass: 0, cx: 0, cy: 0, vxx: 0, vyy: 0, vxy: 0, x0: 0, y0: 0, x1: 0, y1: 0, q: 0, mu: 0, mv: 0, axis: 0, elong: 1 });

const MAX_RUNS = 16384, MAX_BLOBS = 64;

export class BlobFinder {
  /** Blobs of the last scan: found[band][0 .. count[band]-1]. The objects are reused by the next scan. */
  readonly found: [Blob[], Blob[]] = [[], []];
  readonly count: [number, number] = [0, 0];
  /** More runs than fit: the picture is full of these colours. */
  overflow = false;

  private band = new Uint8Array(MAX_RUNS);
  private rx0 = new Int16Array(MAX_RUNS); private rx1 = new Int16Array(MAX_RUNS); private ry = new Int16Array(MAX_RUNS);
  private parent = new Int32Array(MAX_RUNS); private slot = new Int32Array(MAX_RUNS);
  private seeds = new Int32Array(MAX_RUNS); private total = new Int32Array(MAX_RUNS);
  private sw = new Float64Array(MAX_RUNS); private swx = new Float64Array(MAX_RUNS); private swxx = new Float64Array(MAX_RUNS);
  private su = new Int32Array(MAX_RUNS); private sv = new Int32Array(MAX_RUNS);

  constructor() { for (let i = 0; i < MAX_BLOBS; i++) { this.found[0].push(blank()); this.found[1].push(blank()); } }

  /** `level`: least table level that belongs to a blob. `needSeed`: a blob must hold at least one seed pixel. */
  scan(p: Planes, tab: ColorTable, level: number, minArea: number, needSeed = true, X0 = 0, Y0 = 0, X1 = p.w, Y1 = p.h) {
    const { w, y: Y, u: U, v: V } = p, lut = tab.lut;
    const { band, rx0, rx1, ry, parent, seeds, sw, swx, swxx, su, sv } = this;
    X0 = Math.max(0, X0 | 0); Y0 = Math.max(0, Y0 | 0); X1 = Math.min(p.w, X1 | 0); Y1 = Math.min(p.h, Y1 | 0);
    let n = 0, prev = 0, prevEnd = 0;
    this.overflow = false;
    for (let y = Y0; y < Y1; y++) {
      const rowStart = n, row = y * w;
      let cur = -1, s = 0, a = 0, ax = 0, axx = 0, du = 0, dv = 0, cap = 0, tu = 0, tv = 0;
      for (let i = row + X0, end = row + X1; i < end; i++) {
        let c = lut[((Y[i] >> 5) << 14) | ((U[i] >> 1) << 7) | (V[i] >> 1)];
        if (cur < 0 && (c & 3) < level) {
          // Almost every pixel ends here: skip ahead in a tight loop.
          do i++; while (i < end && ((c = lut[((Y[i] >> 5) << 14) | ((U[i] >> 1) << 7) | (V[i] >> 1)]) & 3) < level);
          if (i >= end) break;
        }
        const x = i - row, b = (c & 3) >= level ? c >> 2 : -1;
        if (b !== cur) {
          if (cur >= 0) { rx1[n] = x - 1; seeds[n] = s; sw[n] = a; swx[n] = ax; swxx[n] = axx; su[n] = tu; sv[n] = tv; n++; }
          cur = b;
          if (b >= 0) {
            if (n >= MAX_RUNS) { this.overflow = true; cur = -1; break; }
            band[n] = b; rx0[n] = x; ry[n] = y; parent[n] = n;
            s = 0; a = 0; ax = 0; axx = 0; tu = 0; tv = 0; du = tab.dirU[b]; dv = tab.dirV[b]; cap = tab.chroma[b] * 1.3;
          }
        }
        if (b >= 0) {
          const cu = U[i] - 128, cv = V[i] - 128;
          let g = cu * du + cv * dv;
          tu += cu; tv += cv;
          if (g > cap) g = cap; else if (g < 1) g = 1;
          a += g; ax += g * x; axx += g * x * x;
          if ((c & 3) === SEED) s++;
        }
      }
      if (cur >= 0) { rx1[n] = X1 - 1; seeds[n] = s; sw[n] = a; swx[n] = ax; swxx[n] = axx; su[n] = tu; sv[n] = tv; n++; }
      // Join with the previous row (8-connected).
      let j = prev;
      for (let r = rowStart; r < n; r++) {
        while (j < prevEnd && rx1[j] < rx0[r] - 1) j++;
        for (let k = j; k < prevEnd && rx0[k] <= rx1[r] + 1; k++) if (band[k] === band[r]) this.union(k, r);
      }
      prev = rowStart; prevEnd = n;
      if (this.overflow) break;
    }
    this.collect(n, tab, minArea, needSeed);
  }

  private find(i: number) { const p = this.parent; while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; }
  private union(a: number, b: number) { a = this.find(a); b = this.find(b); if (a < b) this.parent[b] = a; else this.parent[a] = b; }

  private collect(n: number, tab: ColorTable, minArea: number, needSeed: boolean) {
    const { band, rx0, rx1, ry, slot, seeds, total, sw, swx, swxx, su, sv } = this;
    this.count[0] = this.count[1] = 0;
    // Total area and seeds per component first, so specks never take a slot.
    for (let i = 0; i < n; i++) { total[i] = 0; slot[i] = -1; }
    for (let i = 0; i < n; i++) { const r = this.find(i); total[r] += rx1[i] - rx0[i] + 1; if (r !== i) seeds[r] += seeds[i]; }
    for (let i = 0; i < n; i++) {
      const r = this.find(i), b = band[i] as 0 | 1;
      if (total[r] < minArea || (needSeed && !seeds[r]) || slot[r] === -2) continue;
      if (slot[r] < 0) {
        if (this.count[b] >= MAX_BLOBS) {
          // Full: evict the smallest if this one is bigger.
          let m = 0; for (let k = 1; k < MAX_BLOBS; k++) if (this.found[b][k].area < this.found[b][m].area) m = k;
          if (this.found[b][m].area >= total[r]) { slot[r] = -2; continue; }
          for (let k = 0; k < n; k++) if (slot[k] === m && band[k] === b) slot[k] = -2;
          slot[r] = m;
        } else slot[r] = this.count[b]++;
        const o = this.found[b][slot[r]];
        o.area = total[r]; o.seeds = seeds[r]; o.mass = o.cx = o.cy = o.vxx = o.vyy = o.vxy = o.mu = o.mv = 0;
        o.x0 = rx0[i]; o.x1 = rx1[i]; o.y0 = o.y1 = ry[i];
      }
      const o = this.found[b][slot[r]], y = ry[i];
      o.mu += su[i]; o.mv += sv[i];
      o.mass += sw[i]; o.cx += swx[i]; o.cy += sw[i] * y;
      o.vxx += swxx[i]; o.vyy += sw[i] * y * y; o.vxy += swx[i] * y;
      if (rx0[i] < o.x0) o.x0 = rx0[i]; if (rx1[i] > o.x1) o.x1 = rx1[i]; o.y1 = y;
    }
    for (const b of [0, 1] as const) for (let k = 0; k < this.count[b]; k++) {
      const o = this.found[b][k], m = o.mass;
      o.cx /= m; o.cy /= m; o.mu /= o.area; o.mv /= o.area;
      o.vxx = o.vxx / m - o.cx * o.cx; o.vyy = o.vyy / m - o.cy * o.cy; o.vxy = o.vxy / m - o.cx * o.cy;
      shape(o, tab.chroma[b]);
    }
  }

  /** Joins fragments of one band (split by a finger or a highlight): closer than `gap` px and together no heavier than `maxMass`. */
  merge(b: 0 | 1, gap: number, maxMass: number, chroma: number) {
    const f = this.found[b];
    for (let i = 0; i < this.count[b]; i++) {
      if (f[i].mass > maxMass) continue;
      for (let j = i + 1; j < this.count[b]; j++) {
        const p = f[i], q = f[j];
        const gx = Math.max(p.x0, q.x0) - Math.min(p.x1, q.x1), gy = Math.max(p.y0, q.y0) - Math.min(p.y1, q.y1);
        if (gx > gap || gy > gap || p.mass + q.mass > maxMass) continue;
        const m = p.mass + q.mass, a = p.mass / m, c = 1 - a, dx = p.cx - q.cx, dy = p.cy - q.cy;
        p.vxx = a * p.vxx + c * q.vxx + a * c * dx * dx;
        p.vyy = a * p.vyy + c * q.vyy + a * c * dy * dy;
        p.vxy = a * p.vxy + c * q.vxy + a * c * dx * dy;
        p.cx = a * p.cx + c * q.cx; p.cy = a * p.cy + c * q.cy;
        p.mu = (p.mu * p.area + q.mu * q.area) / (p.area + q.area); p.mv = (p.mv * p.area + q.mv * q.area) / (p.area + q.area);
        p.area += q.area; p.seeds += q.seeds; p.mass = m;
        p.x0 = Math.min(p.x0, q.x0); p.y0 = Math.min(p.y0, q.y0); p.x1 = Math.max(p.x1, q.x1); p.y1 = Math.max(p.y1, q.y1);
        shape(p, chroma);
        const last = --this.count[b];
        f[j] = f[last]; f[last] = q;
        j = i; // the grown blob may reach others now
      }
    }
  }
}

function shape(o: Blob, chroma: number) {
  o.q = o.mass / o.area / chroma;
  const d = Math.hypot(o.vxx - o.vyy, 2 * o.vxy), s = o.vxx + o.vyy;
  o.axis = 0.5 * Math.atan2(2 * o.vxy, o.vxx - o.vyy);
  // 1/12 = variance of a single pixel, keeps thin streaks finite.
  o.elong = Math.sqrt((s + d + 1 / 6) / (Math.max(0, s - d) + 1 / 6));
}
