/** For the tests: from the calibration outline to a tracked sword, under the conditions a real webcam and a real toy bring. Still synthetic. */
import { SaberCalibrator } from './calibrate';
import { SaberTracker, wrapDeg } from './saber';
import { Scene, type SceneOpts, type SwordPose } from './synth';
import type { CalState, Outline } from './types';

export const T0 = 1_000_000, FPS = 30;
export interface Cond extends SceneOpts {
  /** How the player holds it against the outline: tilt in degrees, distance in shoulder widths. */
  tilt?: number; beside?: number;
  /** Length the page drew the outline for. */
  drawn?: number;
  noHide?: boolean;
  /** Tremor while calibrating and holding still, 1 = as in the other tests. */
  tremor?: number;
}
export interface Outcome { cal: string; calS: number; first: number; ok: number; right: number; wrong: number; st: CalState }

export function stage(c: Cond) {
  const sc = new Scene({ neck: true, u: 0.16, shoulderY: 0.58, seed: 5, ...c }), u = sc.u, s = sc.o.hand === 'right' ? 1 : -1;
  // As src/proba/geom.ts draws it.
  const hilt = { x: sc.o.cx + s * 1.05 * u, y: sc.o.shoulderY - 0.6 * u }, dir = s > 0 ? 80 : 100, len = (c.drawn ?? 1.6) * u;
  const outline: Outline = { hilt, tip: { x: hilt.x + len * Math.cos(dir / 57.3), y: hilt.y + len * Math.sin(dir / 57.3) }, r: 0.36 * u };
  const ang = dir + (c.tilt ?? 0), trem = c.tremor ?? 1;
  const fist = { x: hilt.x + (c.beside ?? 0) * u - sc.o.grip * u * Math.cos(ang / 57.3), y: hilt.y - sc.o.grip * u * Math.sin(ang / 57.3) };
  const still = (t: number): SwordPose => ({ hand: { x: fist.x + trem * 0.003 * Math.sin(t * 7.1), y: fist.y + trem * 0.003 * Math.sin(t * 5.3 + 1) }, angle: ang + trem * 1.2 * Math.sin(t * 4.7) });
  return { sc, u, s, outline, still };
}

export function trial(c: Cond): Outcome {
  const { sc, u, s, outline, still } = stage(c), cal = new SaberCalibrator();
  let t = 0, st: CalState | null = null;
  const step = (p: (t: number) => SwordPose | null) => { const r = cal.update(sc.render(t, p), sc.landmarks(t, p), sc.aspect, T0 + t * 1000); t += 1 / FPS; return r; };
  cal.start('background');
  for (let i = 0; i < 60 && st?.hint !== 'done'; i++) st = step(c.noHide ? still : () => null);
  cal.start('outline', outline); st = null;
  const from = t;
  for (let i = 0; i < 6 * FPS && st?.hint !== 'done'; i++) st = step(still);
  const calS = t - from;
  if (!st?.result) return { cal: st!.hint, calS, first: NaN, ok: 0, right: 0, wrong: 0, st: st! };
  // Straight on into play: one second still, then waving through the space in front of body, neck and face.
  const tr = new SaberTracker(), b = t; tr.setMode('saber', st.result.profile);
  const play = (x: number): SwordPose => {
    const k = Math.min(1, Math.max(0, x - b - 1) / 0.5), y = x - b - 1, p = still(x);
    return { hand: { x: p.hand.x + k * u * s * (-0.45 + 0.45 * Math.cos(y * 1.9)), y: p.hand.y + k * u * 0.5 * Math.sin(y * 1.3) }, angle: p.angle + k * 55 * Math.sin(y * 2.6) };
  };
  let first = NaN, n = 0, ok = 0, right = 0, wrong = 0;
  for (; t < b + 6; t += 1 / FPS) {
    const q = tr.update(sc.render(t, play), sc.landmarks(t, play), sc.aspect, T0 + t * 1000), T = sc.truth(play(t)), good = q.confidence >= 0.5, near = Math.abs(wrapDeg(q.angle - T.angle)) < 15;
    if (good && Number.isNaN(first)) first = t - b;
    if (t < b + 0.75) continue;
    n++; if (good) ok++; if (good && near) right++; if (good && !near) wrong++;
  }
  return { cal: 'done', calS, first, ok: ok / n, right: right / n, wrong: wrong / n, st };
}

/** Background, then `n` frames with the sword in the outline. */
export function hold(c: Cond, n = 90) {
  const { sc, u, outline, still } = stage(c), cal = new SaberCalibrator(), seen: CalState[] = []; let t = 0, st: CalState | null = null;
  cal.start('background');
  for (let i = 0; i < 60 && st?.hint !== 'done'; i++, t += 1 / FPS) st = cal.update(sc.render(t, () => null), sc.landmarks(t, () => null), sc.aspect, T0 + t * 1000);
  cal.start('outline', outline);
  for (let i = 0; i < n; i++, t += 1 / FPS) { st = cal.update(sc.render(t, still), sc.landmarks(t, still), sc.aspect, T0 + t * 1000); seen.push(st); }
  return { sc, u, cal, still, seen, t };
}
