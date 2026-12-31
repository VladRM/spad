/** Where things sit relative to the player. Pure, scene space (mirrored, y up, unit = image height). */
import type { CutDir, Hand, Landmarks, Outline, Vec } from '../track/types.ts';

/** Middle of the shoulders and shoulder width. */
export interface Anchor { x: number; y: number; u: number }
/** Wider than this = the player stands too close. */
export const TOO_CLOSE = 0.5;
/** Largest shoulder width at which a whole swing of a sword of this length (in shoulder widths) stays in the picture; fitted on the synthetic scene. */
export const roomFor = (length: number) => Math.min(0.27, Math.max(0.17, 0.27 - 0.14 * (length - 1.2)));

export const DIR_DEG: Record<CutDir, number> = {
  right: 0, 'up-right': 45, up: 90, 'up-left': 135, left: 180, 'down-left': -135, down: -90, 'down-right': -45,
};
/** Degrees into (-180, 180]. */
export const wrap = (d: number) => { const r = ((d % 360) + 360) % 360; return r > 180 ? r - 360 : r; };
export const dirVec = (d: CutDir): Vec => { const a = DIR_DEG[d] * Math.PI / 180; return { x: Math.cos(a), y: Math.sin(a) }; };
/** How many 45-degree sectors apart, 0..4. */
export const sectors = (a: CutDir, b: CutDir) => Math.round(Math.abs(wrap(DIR_DEG[a] - DIR_DEG[b])) / 45);
export const angleOf = (o: Outline) => Math.atan2(o.tip.y - o.hilt.y, o.tip.x - o.hilt.x) * 180 / Math.PI;

export function point(lm: Landmarks, i: number, aspect: number): Vec | null {
  if (!lm || lm[i * 4 + 3] < 0.4) return null;
  return { x: (1 - lm[i * 4]) * aspect, y: 1 - lm[i * 4 + 1] };
}
export function shoulders(lm: Landmarks, aspect: number): Anchor | null {
  const a = point(lm, 11, aspect), b = point(lm, 12, aspect);
  if (!a || !b) return null;
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  if (x < 0 || x > aspect || y < 0 || y > 1) return null;
  return { x, y, u: Math.hypot(a.x - b.x, a.y - b.y) };
}

/** Holds still while the player sways; moves only after a real change of place. */
export class SteadyAnchor {
  at: Anchor | null = null;
  private run: { t: number; a: Anchor }[] = [];
  /** True when the anchor has just moved. */
  push(a: Anchor | null, t: number): boolean {
    if (!a) return false;
    this.run.push({ t, a });
    while (this.run[0].t < t - 600) this.run.shift();
    if (t - this.run[0].t < 450) return false;
    const m = { x: med(this.run.map((r) => r.a.x)), y: med(this.run.map((r) => r.a.y)), u: med(this.run.map((r) => r.a.u)) };
    const c = this.at;
    if (c && Math.hypot(m.x - c.x, m.y - c.y) < 0.35 * c.u && Math.abs(m.u - c.u) < 0.2 * c.u) return false;
    this.at = m;
    return true;
  }
  reset() { this.at = null; this.run = []; }
}
const med = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];

/** Keeps the whole shape inside the picture: shrinks it if it must, then shifts it. */
function fit(hilt: Vec, tip: Vec, r: number, aspect: number): Outline {
  const m = Math.min(r, 0.06) + 0.02;
  const k = Math.min(1, (aspect - 2 * m) / Math.max(1e-6, Math.abs(tip.x - hilt.x)), (1 - 2 * m) / Math.max(1e-6, Math.abs(tip.y - hilt.y)));
  tip = { x: hilt.x + (tip.x - hilt.x) * k, y: hilt.y + (tip.y - hilt.y) * k };
  const shift = (a: number, b: number, max: number) => Math.max(0, m - Math.min(a, b)) - Math.max(0, Math.max(a, b) - (max - m));
  const dx = shift(hilt.x, tip.x, aspect), dy = shift(hilt.y, tip.y, 1);
  return { hilt: { x: hilt.x + dx, y: hilt.y + dy }, tip: { x: tip.x + dx, y: tip.y + dy }, r };
}
const place = (a: Anchor, hand: Hand, x: number, y: number, deg: number, len: number, r: number, aspect: number) => {
  const s = hand === 'right' ? 1 : -1, c = Math.cos(deg * Math.PI / 180) * s, n = Math.sin(deg * Math.PI / 180);
  const hilt = { x: a.x + s * x * a.u, y: a.y + y * a.u };
  return fit(hilt, { x: hilt.x + c * len * a.u, y: hilt.y + n * len * a.u }, r * a.u, aspect);
};

/** Calibration outline: beside the sword hand, leaning slightly outwards. `len` in shoulder widths. */
export const calOutline = (a: Anchor, hand: Hand, len: number, aspect: number) => place(a, hand, 1.05, -0.6, 80, len, 0.36, aspect);

export type StillPose = 'vertical' | 'horizontal' | 'diagonal';
export function stillOutline(pose: StillPose, a: Anchor, hand: Hand, len: number, aspect: number): Outline {
  if (pose === 'vertical') return place(a, hand, 0.8, -0.6, 90, len, 0.3, aspect);
  if (pose === 'horizontal') return place(a, hand, len / 2, -0.4, 180, len, 0.3, aspect);
  return place(a, hand, 0.55, -0.6, 45, len, 0.3, aspect);
}
