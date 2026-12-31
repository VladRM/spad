/** What went wrong and with which colours, as compact text to paste. Never pictures, names or the camera's label. */
import type { Band, CalHint, CalPhase, ColorModel, DebugView, SaberProfile, ZoneReason, ZoneReport } from '../track/types.ts';

export type How = 'outline' | 'click';
export interface Meta { width: number; height: number; path: string; delegate: string; exposure: string; userAgent: string }
export type Zones = Record<Band, ZoneReport>;
/** The last calibration, finished or not. */
export interface CalTry {
  how: How; ok: boolean; seconds: number;
  phase: CalPhase | 'snap' | 'pick'; hint: CalHint | null; zones: Zones | null;
  /** How often each reason came up during the attempt, in frames (or clicks). */
  tally: Record<Band, Partial<Record<ZoneReason, number>>>;
}
export interface CalInfo { how: How | null; profile: SaberProfile | null; last: CalTry | null }
/** One analysed frame, as far as "why is there no sword" is concerned. */
export interface Moment { t: number; source: string; why: string | null; luma: number; u: number }

export const newTry = (how: How): CalTry => ({ how, ok: false, seconds: 0, phase: how === 'click' ? 'snap' : 'background', hint: null, zones: null, tally: { hilt: {}, tip: {} } });
export function addZones(c: CalTry, z: Zones) {
  c.zones = z;
  for (const b of ['hilt', 'tip'] as const) c.tally[b][z[b].reason] = (c.tally[b][z[b].reason] ?? 0) + 1;
}

/** Shares of each word, most frequent first. */
export function shares(words: (string | null)[]): [string, number][] {
  const n = new Map<string, number>();
  for (const w of words) { const k = w === null ? 'unknown' : w || 'ok'; n.set(k, (n.get(k) ?? 0) + 1); }
  return [...n].map(([k, c]): [string, number] => [k, c / words.length]).sort((a, b) => b[1] - a[1]);
}
export const shareText = (s: [string, number][]) => s.map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(', ') || '-';

export function toRgb(c: { y: number; u: number; v: number }): [number, number, number] {
  const k = (x: number) => Math.round(Math.min(255, Math.max(0, x)));
  return [k(c.y + 1.402 * c.v), k(c.y - 0.344 * c.u - 0.714 * c.v), k(c.y + 1.772 * c.u)];
}
export const css = (c: { y: number; u: number; v: number }) => `rgb(${toRgb(c).join()})`;

const f = (x: number, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : '?');
const yuv = (c: { y: number; u: number; v: number }) =>
  `y=${f(c.y)} u=${f(c.u)} v=${f(c.v)} chroma=${f(Math.hypot(c.u, c.v))} hue=${f(Math.atan2(c.v, c.u) * 180 / Math.PI)} rgb=${toRgb(c).join('/')}`;
const model = (c: ColorModel) => `${yuv(c)} hueTol=${f(c.hueTol * 180 / Math.PI)} seed=${f(c.chromaSeed)} join=${f(c.chromaJoin)} luma=${f(c.yMin)}..${f(c.yMax)}`;

export function calLines(c: CalInfo): string[] {
  const L = [`calibrated by: ${c.profile ? c.how ?? 'unknown (older profile)' : 'not calibrated'}`];
  if (c.profile) L.push(`grip band: ${model(c.profile.hilt)}`, `tip band: ${model(c.profile.tip)}`, `length=${f(c.profile.length, 2)} bandSize=${f(c.profile.bandSize, 2)} hand=${c.profile.hand}`);
  const l = c.last;
  if (l && !l.ok) {
    L.push(`last calibration FAILED or unfinished: ${l.how}, stopped at ${l.phase}, hint=${l.hint ?? '-'}, after ${f(l.seconds)} s`);
    for (const b of ['hilt', 'tip'] as const) {
      const z = l.zones?.[b], all = Object.values(l.tally[b]).reduce((a, x) => a + x, 0);
      if (!z) continue;
      const often = Object.entries(l.tally[b]).sort((a, x) => x[1] - a[1]).map(([k, n]) => `${k} ${Math.round(n / all * 100)}%`).join(', ');
      L.push(`  ${b === 'hilt' ? 'grip' : 'tip'} circle: ${z.reason}; ${z.color ? yuv(z.color) : 'no colour'}${z.at ? ` at ${f(z.at.x, 2)},${f(z.at.y, 2)}` : ''}; over the attempt: ${often}`);
    }
    if (!l.zones) L.push('  no zone reports received');
  }
  return L;
}

export interface Live { screen: string; mode: string; hand: string; cameraFps: number; analysedFps: number; lat: number; aspect: number; recent: Moment[]; debug: DebugView | null }
export function diagText(m: Meta, c: CalInfo, x: Live): string {
  const mid = (v: number[]) => (v.length ? v.sort((a, b) => a - b)[v.length >> 1] : NaN);
  const span = x.recent.length > 1 ? (x.recent[x.recent.length - 1].t - x.recent[0].t) / 1000 : 0;
  const L = [
    `Cavalerul de lumină · diagnostic · ${new Date().toISOString().slice(0, 16)}Z`,
    `screen=${x.screen} mode=${x.mode} hand=${x.hand}`,
    `camera ${m.width}x${m.height} aspect ${f(x.aspect, 2)}, ${f(x.cameraFps, 1)} fps, analysed ${f(x.analysedFps, 1)} fps, latency ${f(x.lat)} ms`,
    `luma ${f(mid(x.recent.map((r) => r.luma)))}, shoulders ${f(mid(x.recent.filter((r) => r.u > 0).map((r) => r.u)), 2)}, player seen ${f(100 * x.recent.filter((r) => r.u > 0).length / Math.max(1, x.recent.length))}%`,
    ...calLines(c),
    `last ${f(span)} s: sources: ${shareText(shares(x.recent.map((r) => r.source)))}`,
    `last ${f(span)} s: why: ${shareText(shares(x.recent.map((r) => r.why)))}`,
  ];
  if (x.debug) L.push(`patches now: ${x.debug.blobs.slice(0, 12).map((b) => `${b.band === 'hilt' ? 'grip' : 'tip'}${b.used ? '*' : ''} ${f(b.at.x, 2)},${f(b.at.y, 2)} r=${f(b.r, 3)}`).join('; ') || 'none'}`);
  L.push(`path ${m.path}, delegate ${m.delegate}, exposure ${m.exposure}`, m.userAgent);
  return L.join('\n');
}
