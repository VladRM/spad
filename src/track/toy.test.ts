/** The user's own sword without tape (red handle, grey blade, black tip), and learning from two clicks. */
import { describe, expect, it } from 'vitest';
import { SaberCalibrator } from './calibrate';
import { SaberTracker, wrapDeg } from './saber';
import { BLUE, GREEN, PALE_GREEN, PALE_PINK, PINK, RED, SALMON, TOY, YELLOW, type SwordPose } from './synth';
import { FPS, T0, hold, stage, trial, type Cond } from './trial';
import type { CalState } from './types';

const share = (l: CalState[], k: 'hilt' | 'tip', ...r: string[]) => l.filter(s => s.zones && r.includes(s.zones[k].reason)).length / l.length;

describe('the sword without tape', () => {
  for (const seed of [5, 6, 7]) it(`gives reasons, never a result (room ${seed})`, () => {
    const { seen } = hold({ ...TOY, bare: 'both', seed }, 150), late = seen.slice(5);
    console.log('untaped', seed, JSON.stringify(late.reduce((n, s) => { const k = `${s.hint} ${s.zones?.hilt.reason}/${s.zones?.tip.reason}`; n[k] = (n[k] ?? 0) + 1; return n; }, {} as Record<string, number>)));
    expect(seen.some(s => s.hint === 'done')).toBe(false);
    expect(share(late, 'tip', 'dark')).toBeGreaterThan(0.9);
    // The red handle around the fist does have a colour.
    expect(share(late, 'hilt', 'ok', 'grey')).toBeGreaterThan(0.9);
  });
  it('is not tracked either, whatever was calibrated before', () => {
    for (const [hiltRgb, tipRgb] of [[YELLOW, GREEN], [PINK, BLUE], [RED, GREEN]]) {
      const profile = trial({ ...TOY, hiltRgb, tipRgb, ...(hiltRgb === RED ? { hiltLen: 0.27, grip: 0.23 } : {}) }).st.result!.profile;
      const { sc, still, u } = stage({ ...TOY, bare: 'both' }), tr = new SaberTracker(); tr.setMode('saber', profile); tr.debugOn = true;
      const wave = (t: number): SwordPose => { const p = still(t); return { hand: { x: p.hand.x - u * 0.45 * (1 - Math.cos(t * 1.9)), y: p.hand.y }, angle: p.angle + 55 * Math.sin(t * 2.6) }; };
      let sure = 0; const why = new Set<string>();
      for (let i = 0; i < 8 * FPS; i++) { const t = i / FPS, q = tr.update(sc.render(t, wave), sc.landmarks(t, wave), sc.aspect, T0 + t * 1000); if (q.confidence >= 0.5) sure++; else why.add(tr.debug.why); }
      console.log('untaped, tracked with', tipRgb, hiltRgb, 'sure frames', sure, [...why].join(' '));
      expect(sure).toBe(0); expect(why.has('')).toBe(false);
    }
  });
  it('an empty circle is empty', () => {
    const { sc, outline } = stage({ ...TOY }), cal = new SaberCalibrator(); let t = 0, st: CalState | null = null;
    cal.start('background');
    for (let i = 0; i < 60 && st?.hint !== 'done'; i++, t += 1 / FPS) st = cal.update(sc.render(t, () => null), sc.landmarks(t, () => null), sc.aspect, T0 + t * 1000);
    cal.start('outline', outline); const seen: CalState[] = [];
    for (let i = 0; i < 40; i++, t += 1 / FPS) seen.push(cal.update(sc.render(t, () => null), sc.landmarks(t, () => null), sc.aspect, T0 + t * 1000));
    expect(share(seen, 'tip', 'empty', 'background')).toBe(1); expect(share(seen, 'hilt', 'empty', 'background')).toBe(1);
  });
});

describe('two clicks on a kept frame', () => {
  const pick = (c: Cond, off = 0.05) => {
    const { sc, u, still, s } = stage(c), cal = new SaberCalibrator(), T = sc.truth(still(1));
    cal.snap(sc.render(1, still), sc.landmarks(1, still), sc.aspect);
    // A child does not click exactly.
    return { sc, u, still, s, cal, T, r: cal.pick({ x: T.hilt.x + off * u, y: T.hilt.y + off * u }, { x: T.tip.x - off * u, y: T.tip.y + off * u }) };
  };
  const GOOD: Record<string, Cond> = {
    'neon': {}, 'washed pink + green': { tipRgb: PALE_PINK, hiltRgb: PALE_GREEN }, 'salmon at the fist': { hiltRgb: SALMON, tipRgb: PALE_GREEN, grip: 0.2 },
    'toy, pink by the red handle': { ...TOY, tipRgb: BLUE, hiltRgb: PINK, grip: 0.35 }, 'toy, yellow by the red handle': { ...TOY, tipRgb: GREEN, hiltRgb: YELLOW, grip: 0.35 },
    'toy, the red handle itself': { ...TOY, tipRgb: GREEN, hiltRgb: RED, hiltLen: 0.27, grip: 0.23 },
  };
  for (const [k, c] of Object.entries(GOOD)) it(k, () => {
    const { r, sc, u, still, s, T } = pick(c);
    expect(r.zones.hilt.reason).toBe('ok'); expect(r.zones.tip.reason).toBe('ok');
    const p = r.result!.profile, len = Math.hypot(T.tip.x - T.hilt.x, T.tip.y - T.hilt.y) / u;
    expect(Math.abs(p.length / len - 1)).toBeLessThan(0.08);
    const tr = new SaberTracker(); tr.setMode('saber', p); let ok = 0, wrong = 0;
    const play = (t: number): SwordPose => { const q = still(t); return { hand: { x: q.hand.x - s * u * 0.45 * (1 - Math.cos(t * 1.9)), y: q.hand.y }, angle: q.angle + 55 * Math.sin(t * 2.6) }; };
    for (let i = 0; i < 4 * FPS; i++) { const t = i / FPS, q = tr.update(sc.render(t, play), sc.landmarks(t, play), sc.aspect, T0 + t * 1000); if (i < 25 || q.confidence < 0.5) continue; Math.abs(wrapDeg(q.angle - sc.truth(play(t)).angle)) < 15 ? ok++ : wrong++; }
    console.log('pick', k.padEnd(30), 'length', p.length.toFixed(2), 'of', len.toFixed(2), 'right', (100 * ok / (4 * FPS - 25)).toFixed(0) + '%', 'wrong', wrong);
    expect(ok / (4 * FPS - 25)).toBeGreaterThan(0.85); expect(wrong / (4 * FPS - 25)).toBeLessThan(0.05);
  });
  it('refuses only what has no colour, or twice the same', () => {
    // The click lands on the very edge, half on the wall: the background sample tells the two apart.
    const g = hold({ ...TOY, bare: 'both' }, 1), T = g.sc.truth(g.still(g.t)); g.cal.snap(g.sc.render(g.t, g.still), g.sc.landmarks(g.t, g.still), g.sc.aspect);
    const near = g.cal.pick({ x: T.hilt.x + 0.05 * g.u, y: T.hilt.y + 0.05 * g.u }, { x: T.tip.x - 0.05 * g.u, y: T.tip.y + 0.05 * g.u });
    expect(near.result).toBe(null); expect(near.zones.tip.reason).toBe('dark'); expect(near.zones.hilt.reason).toBe('grey');
    const a = pick({ ...TOY, bare: 'both' }, 0).r; expect(a.result).toBe(null); expect(a.zones.tip.reason).toBe('dark'); expect(a.zones.hilt.reason).toBe('grey');
    const b = pick({ tipRgb: GREEN, hiltRgb: GREEN }).r; expect(b.result).toBe(null); expect(b.zones.tip.reason).toBe('alike');
  });
  it('the kept frame survives a refusal, not a success', () => {
    const { cal, T, r } = pick({ tipRgb: GREEN, hiltRgb: PINK }); expect(r.result).not.toBe(null);
    expect(cal.pick(T.hilt, T.tip).result).toBe(null);
  });
});
