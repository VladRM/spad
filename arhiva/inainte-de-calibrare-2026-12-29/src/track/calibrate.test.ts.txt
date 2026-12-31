import { describe, expect, it } from 'vitest';
import { SaberCalibrator } from './calibrate';
import { hueDiff, hueOf } from './color';
import { SaberTracker, wrapDeg } from './saber';
import { GREEN, PINK, Scene, hold, type SceneOpts } from './synth';
import type { CalHint, CalState, Outline } from './types';

const T0 = 1_000_000;
/** Background, then the sword held in the outline (`off` = how far from it, shoulder widths). */
function calibrate(o: SceneOpts, opt: { background?: boolean; angle?: number; off?: number; sec?: number; sword?: boolean; nobody?: boolean } = {}) {
  const sc = new Scene(o), cal = new SaberCalibrator(), hints: CalHint[] = [];
  const at = o.hand === 'left' ? { x: sc.o.cx - 0.7 * sc.u, y: 0.5 } : { x: sc.o.cx + 0.7 * sc.u, y: 0.5 };
  const angle = opt.angle ?? (o.hand === 'left' ? 120 : 60), want = sc.truth({ hand: at, angle });
  const outline: Outline = { hilt: want.hilt, tip: want.tip, r: 0.09 };
  let t = 0, s: CalState | null = null;
  if (opt.background ?? true) {
    cal.start('background');
    for (let i = 0; i < 60 && s?.hint !== 'done'; i++, t += 1 / 30) { s = cal.update(sc.render(t, () => null), sc.landmarks(t, () => null), sc.aspect, T0 + t * 1000); hints.push(s.hint); }
    cal.stop();
  }
  cal.start('outline', outline);
  const pose = hold(sc, angle, 1, { x: at.x + (opt.off ?? 0) * sc.u, y: at.y }), p = opt.sword === false ? () => null : pose;
  s = null;
  for (let i = 0; i < (opt.sec ?? 2.5) * 30 && s?.hint !== 'done'; i++, t += 1 / 30) { s = cal.update(sc.render(t, p, { nobody: opt.nobody }), opt.nobody ? null : sc.landmarks(t, p), sc.aspect, T0 + t * 1000); hints.push(s.hint); }
  return { sc, s: s!, hints, pose, t };
}

describe('calibration', () => {
  for (const light of ['normal', 'warm', 'dim', 'bright'] as const) it(`learns the sword in ${light} light and the tracker works with it`, () => {
    const { sc, s, hints, pose, t } = calibrate({ light, seed: 11 });
    expect(hints).toContain('hide'); expect(hints).toContain('hold');
    expect(s.hint).toBe('done');
    const { profile: p, hilt, tip } = s.result!;
    console.log(light, 'length', p.length.toFixed(2), 'band', p.bandSize.toFixed(3), 'hilt', hilt.clutter, 'tip', tip.clutter, 'suggest', s.result!.suggest.join(' '));
    expect(p.length).toBeGreaterThan(1.75); expect(p.length).toBeLessThan(2.05);
    expect(p.bandSize).toBeGreaterThan(0.14); expect(p.bandSize).toBeLessThan(0.28);
    expect(p.hand).toBe('right');
    expect(hilt.name).toBe('green'); expect(tip.name).toBe('pink');
    // In the dark the tape is hardly stronger than the plant and the books; a warning there is right.
    if (light !== 'dim') expect(hilt.conflict || tip.conflict).toBe(false);
    const ref = sc.profile();
    expect(Math.abs(hueDiff(hueOf(p.hilt), hueOf(ref.hilt)))).toBeLessThan(0.15);
    const tr = new SaberTracker(); tr.setMode('saber', p);
    let ok = 0;
    for (let i = 0; i < 45; i++) { const k = t + i / 30, q = tr.update(sc.render(k, pose), sc.landmarks(k, pose), sc.aspect, T0 + k * 1000); if (i >= 17 && q.confidence > 0.5 && Math.abs(wrapDeg(q.angle - sc.truth(pose(k)).angle)) < 5) ok++; }
    expect(ok).toBeGreaterThanOrEqual(26);
  });
  it('left hand', () => { const { s } = calibrate({ hand: 'left' }); expect(s.result?.profile.hand).toBe('left'); });
  it('works without the background step', () => { const { s } = calibrate({}, { background: false }); expect(s.hint).toBe('done'); expect(s.result!.tip.conflict).toBe(false); });
  it('says what is wrong', () => {
    expect(calibrate({}, { sword: false }).s.hint).toBe('place');
    expect(calibrate({}, { off: 1.2 }).s.hint).toBe('place');
    expect(calibrate({}, { nobody: true }).s.hint).toBe('nobody');
    expect(calibrate({ tipRgb: [90, 240, 90] }).s.hint).toBe('swap');
    const pale = calibrate({ hiltRgb: [170, 200, 165], tipRgb: [215, 172, 190] }).hints; expect(pale.filter(h => h === 'dull').length).toBeGreaterThan(40);
    expect(pale.slice(-75)).not.toContain('done');
  });
  it('a pink T-shirt clashes, on the body', () => {
    const { s } = calibrate({ shirt: [235, 60, 140] }), r = s.result!;
    expect(s.hint).toBe('done');
    expect(r.tip.conflict).toBe(true); expect(r.tip.onBody).toBe(true); expect(r.hilt.conflict).toBe(false);
    expect(r.suggest.indexOf('pink')).toBeGreaterThan(3);
    expect(Math.abs(r.tip.at!.x - 0.89)).toBeLessThan(0.15);
  });
  it('a green object clashes, in the room', () => {
    const { s } = calibrate({ objects: [{ x: 0.35, y: 0.4, r: 0.05, rgb: GREEN }] }), r = s.result!;
    expect(r.hilt.conflict).toBe(true); expect(r.hilt.onBody).toBe(false); expect(r.tip.conflict).toBe(false);
    expect(Math.hypot(r.hilt.at!.x - 0.35, r.hilt.at!.y - 0.4)).toBeLessThan(0.05);
    expect(r.suggest.indexOf('green')).toBeGreaterThan(3);
  });
  it('a pink thing behind the outline is not taken for the band', () => {
    const sc = new Scene(), w = sc.truth({ hand: { x: sc.o.cx + 0.7 * sc.u, y: 0.5 }, angle: 60 });
    expect(calibrate({ objects: [{ ...w.hilt, r: 0.03, rgb: GREEN }, { ...w.tip, r: 0.03, rgb: PINK }] }, { sword: false }).s.hint).toBe('place');
  });
  it('active follows start and stop', () => { const c = new SaberCalibrator(); expect(c.active).toBe(false); c.start('background'); expect(c.active).toBe(true); c.stop(); expect(c.active).toBe(false); });
});
