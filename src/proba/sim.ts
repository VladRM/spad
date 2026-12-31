/** Test helper: a simulated player who obeys the guide. No camera, no pixels; checks the bookkeeping, not the tracking. */
import type { Cut, CutDir, SaberSource, TrackMode } from '../track/types.ts';
import { DIR_DEG, dirVec, wrap } from './geom.ts';
import { Guide, type Sample } from './guide.ts';

export interface Player {
  mode?: TrackMode; fps?: number;
  /** Changes a finished sample; may drop it by returning null. */
  tamper?: (s: Sample, g: Guide, now: number) => Sample | null;
  /** What it does when asked for `d`; `i` counts cuts from 0. */
  cutAs?: (d: CutDir, i: number) => CutDir;
  /** Does not swing at these step ids. */
  lazy?: string[];
}
export function play(p: Player = {}): { guide: Guide; seconds: number } {
  const guide = new Guide({ mode: p.mode ?? 'saber', hand: 'right', length: 1.6 }), dt = 1000 / (p.fps ?? 30), u = 0.2, c = { x: 0.67, y: 0.62 };
  let now = 1e6, swing = -1, was = '';
  for (; guide.phase !== 'done' && now < 1e6 + 400000; now += dt) {
    guide.tick(now);
    const g = guide.target, st = guide.step, key = `${guide.index}/${guide.attempt}/${guide.phase}`;
    let hilt = { x: 0.9, y: 0.5 }, tip = { x: 0.95, y: 0.82 }, cut: Cut | null = null, source: SaberSource = p.mode === 'forearm' ? 'forearm' : 'bands';
    if (g && typeof g === 'object') ({ hilt, tip } = g);
    else if (typeof g === 'string' && st?.kind === 'cut') {
      if (guide.phase === 'go' && was !== key) swing = now + 300;
      const dir = p.cutAs?.(g, guide.index - 3) ?? g, dur = st.speed === 'slow' ? 500 : 250, d = dirVec(dir), lazy = p.lazy?.includes(st.id);
      const k = guide.phase === 'go' && !lazy ? Math.min(1, Math.max(0, (now - swing) / dur)) : 0;
      tip = { x: c.x + d.x * u * (2.4 * k - 1.2), y: c.y + d.y * u * (2.4 * k - 1.2) }; hilt = { x: c.x + 0.1, y: c.y - 0.3 };
      if (k === 1 && now - dt < swing + dur) cut = { dir, degrees: DIR_DEG[dir], length: 2.4, peak: 8, onset: swing, end: swing + dur, t: now, confidence: 0.9 };
    }
    was = key;
    if (st?.kind === 'hidden') source = 'none';
    const s: Sample = {
      t: now, source, confidence: source === 'none' ? 0 : 0.9, angle: wrap(Math.atan2(tip.y - hilt.y, tip.x - hilt.x) * 180 / Math.PI), hilt, tip, flat: 1, u,
      body: { ...c, u }, aspect: 4 / 3, cut, skipped: 0, luma: 120, pose: 14, read: 1, saber: 1, captureKnown: true, lat: 50, phase: '',
    };
    const out = p.tamper ? p.tamper(s, guide, now) : s;
    if (out) guide.push(out);
  }
  return { guide, seconds: (now - 1e6) / 1000 };
}
