/** Chroma-plane classification: two ColorModels are baked into one lookup table so a full frame costs well under a millisecond. */
import type { ColorModel, Landmarks, Planes, SwatchName } from './types';

/** Levels stored in the table. */
export const JOIN = 2, SEED = 3;
/** Bits dropped of Y / of U and V. */
const YS = 5, CS = 1;
const LUT_SIZE = 8 * 128 * 128;

export const TAU = Math.PI * 2;
/** Signed difference a-b of two angles in radians, in [-PI, PI]. */
export const hueDiff = (a: number, b: number) => { const d = (a - b) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
export const hueOf = (m: { u: number; v: number }) => Math.atan2(m.v, m.u);
export const chromaOf = (m: { u: number; v: number }) => Math.hypot(m.u, m.v);

/** The player's own skin in this light: chroma divided by luma, which shading hardly changes, and the radius around it. */
export interface Skin { a: number; b: number; r: number }
export const skinDist = (s: Skin, y: number, u: number, v: number) => Math.hypot(u / Math.max(24, y) - s.a, v / Math.max(24, y) - s.b);

/** Measured around the nose; null when the face is not seen or looks like nothing human. */
export function skinOf(p: Planes, lm: Landmarks, aspect: number): Skin | null {
  if (!lm || lm[3] < 0.5) return null;
  const { w, h } = p, u = Math.hypot((lm[44] - lm[48]) * aspect, lm[45] - lm[49]), cx = lm[0] * w, cy = lm[1] * h, R = Math.max(2, 0.14 * u * h);
  const A: number[] = [], B: number[] = [], step = Math.max(1, Math.round(R / 6));
  for (let y = Math.max(0, Math.ceil(cy - R)); y < Math.min(h, cy + R); y += step) for (let x = Math.max(0, Math.ceil(cx - R)); x < Math.min(w, cx + R); x += step) {
    const i = y * w + x, Y = Math.max(24, p.y[i]);
    A.push((p.u[i] - 128) / Y); B.push((p.v[i] - 128) / Y);
  }
  if (A.length < 9) return null;
  const mid = (q: number[]) => [...q].sort((x, y) => x - y)[q.length >> 1], a = mid(A), b = mid(B);
  if (!(b > 0.01 && a < 0.06 && b < 0.45)) return null;
  const d = A.map((x, i) => Math.hypot(x - a, B[i] - b)).sort((x, y) => x - y);
  return { a, b, r: Math.min(0.085, Math.max(0.05, d[Math.floor(d.length * 0.8)] * 1.6 + 0.015)) };
}

/** Entry = 0, or (band << 2) | level; band 0 = first model, 1 = second. */
export class ColorTable {
  readonly lut = new Uint8Array(LUT_SIZE);
  /** Unit hue vectors and chroma of each model: weights of the centroid. */
  readonly dirU = new Float32Array(2);
  readonly dirV = new Float32Array(2);
  readonly chroma = new Float32Array(2);

  constructor(a: ColorModel, b: ColorModel | null = null, skin: Skin | null = null) { this.build(a, b, skin); }

  build(a: ColorModel, b: ColorModel | null, skin: Skin | null = null) {
    const ms = b ? [a, b] : [a];
    const hue = ms.map(hueOf);
    ms.forEach((m, i) => {
      this.dirU[i] = Math.cos(hue[i]); this.dirV[i] = Math.sin(hue[i]); this.chroma[i] = Math.max(1, chromaOf(m));
    });
    const lut = this.lut;
    // Skin is cut out of a band's range, but never so much that the band's own colour goes with it.
    const cut = ms.map(m => skin ? Math.min(skin.r, 0.55 * skinDist(skin, m.y, m.u, m.v)) : 0);
    for (let u = 0; u < 128; u++) for (let v = 0; v < 128; v++) {
      const cu = u * 2 + 1 - 128, cv = v * 2 + 1 - 128;
      const c = Math.hypot(cu, cv), h = Math.atan2(cv, cu);
      // Nearest hue wins when both tolerances accept the pixel.
      let best = -1, bd = Infinity;
      for (let i = 0; i < ms.length; i++) {
        const d = Math.abs(hueDiff(h, hue[i]));
        if (d <= ms[i].hueTol && c >= ms[i].chromaJoin && d < bd) { best = i; bd = d; }
      }
      let level = 0;
      if (best >= 0) level = c >= ms[best].chromaSeed ? SEED : JOIN;
      for (let y = 0; y < 8; y++) {
        const lo = y << YS, hi = lo + 31;
        lut[(y << 14) | (u << 7) | v] = best >= 0 && hi >= ms[best].yMin && lo <= ms[best].yMax && !(skin && skinDist(skin, lo + 16, cu, cv) < cut[best]) ? (best << 2) | level : 0;
      }
    }
  }

  at(y: number, u: number, v: number) { return this.lut[((y >> YS) << 14) | ((u >> CS) << 7) | (v >> CS)]; }
}

/**
 * Coloured tapes as a webcam reports them (full-range BT.601, some loss of saturation): hue in the (U, V) plane and chroma.
 * Computed from typical RGB, not measured on a real camera.
 */
export const SWATCHES: Record<SwatchName, { hue: number; chroma: number }> = {
  green: { hue: rad(-135), chroma: 75 },
  pink: { hue: rad(80), chroma: 85 },
  orange: { hue: rad(133), chroma: 85 },
  yellow: { hue: rad(169), chroma: 80 },
  blue: { hue: rad(-26), chroma: 75 },
  purple: { hue: rad(33), chroma: 60 },
};
function rad(d: number) { return d * Math.PI / 180; }
export const SWATCH_NAMES = Object.keys(SWATCHES) as SwatchName[];

export function nearestSwatch(m: { u: number; v: number }): SwatchName {
  const h = hueOf(m);
  let best: SwatchName = 'green', bd = Infinity;
  for (const n of SWATCH_NAMES) { const d = Math.abs(hueDiff(h, SWATCHES[n].hue)); if (d < bd) { bd = d; best = n; } }
  return best;
}

/** Thresholds that follow from a measured colour. `spread` = hue deviation (radians) that covers most of its pixels. */
export function makeModel(u: number, v: number, y: number, spread = 0.1): ColorModel {
  const c = Math.hypot(u, v);
  return {
    u, v, y,
    // White balance alone moves the hue by some 15 degrees; the tracker follows slower drifts itself.
    hueTol: Math.min(0.5, Math.max(0.4, spread * 1.8 + 0.1)),
    // Washed-out tape is pale: the floors must stay below it.
    chromaSeed: Math.max(c * 0.5, Math.min(13, c * 0.75)), chromaJoin: Math.max(c * 0.3, Math.min(9, c * 0.5)),
    yMin: Math.max(8, y * 0.25), yMax: Math.min(255, y * 1.9 + 50),
  };
}
/** The same colour under other light. */
export function shifted(m: ColorModel, hue: number, k: number): ColorModel {
  const c = Math.cos(hue) * k, s = Math.sin(hue) * k;
  k = k < 1 ? Math.min(1, k / 0.88) : k; // small changes are noise: leave the levels, which were set against this room
  return { ...m, u: m.u * c - m.v * s, v: m.u * s + m.v * c, chromaSeed: Math.max(Math.min(14, m.chromaSeed), m.chromaSeed * k), chromaJoin: Math.max(Math.min(9, m.chromaJoin), m.chromaJoin * k) };
}
/** The change a passing blurred band makes in the picture: same hue, any strength above the noise. */
export const changeModel = (m: ColorModel, hueTol: number): ColorModel => ({ ...m, hueTol, chromaSeed: 11, chromaJoin: 7, yMin: 0, yMax: 255 });
export const nominalModel = (n: SwatchName): ColorModel =>
  makeModel(SWATCHES[n].chroma * Math.cos(SWATCHES[n].hue), SWATCHES[n].chroma * Math.sin(SWATCHES[n].hue), 140);
