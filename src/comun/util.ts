/** Small mathematics shared by the rules. */
export const TAU = Math.PI * 2;
/** Angle into (-PI, PI]. */
export const wrap = (a: number) => { const m = ((a % TAU) + TAU) % TAU; return m > Math.PI ? m - TAU : m; };
export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const easeOut = (k: number) => 1 - (1 - clamp(k)) ** 3;
/** Moves `a` towards `b` by at most `d`. */
export const towards = (a: number, b: number, d: number) => (Math.abs(b - a) <= d ? b : a + Math.sign(b - a) * d);
/** Seeded, 0..1 (mulberry32). */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
