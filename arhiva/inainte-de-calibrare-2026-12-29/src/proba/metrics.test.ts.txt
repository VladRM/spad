import { expect, test } from 'vitest';
import type { Sample } from './guide.ts';
import { judge } from './metrics.ts';
import { play, type Player } from './sim.ts';

const run = (p: Player = {}) => judge(play(p).guide.log);
const ok = (r: ReturnType<typeof judge>) => Object.fromEntries(r.items.map((i) => [i.key, i.ok]));
const lost = (s: Sample): Sample => ({ ...s, source: 'none', confidence: 0, cut: null });
const guessed = (s: Sample): Sample => ({ ...s, source: 'predicted', confidence: 0.3 });

test('a perfect run passes everything', () => {
  const r = run();
  expect(ok(r)).toEqual({ stillFound: true, stillAngle: true, cutFound: true, cutDir: true, hidden: true });
  expect(r.all).toMatchObject({ count: 10, moved: 10, exact: 10, near: 10, found: 1 });
  expect(r.stillDev!).toBeLessThan(0.01); expect(r.stillJitter!).toBeLessThan(0.01);
  expect(r.hidden!.invented).toBe(0); expect(r.hidden!.frames).toBeGreaterThan(890);
  expect(r.general.analysedFps).toBeCloseTo(30, 0); expect(r.general.latMed).toBe(50);
  expect(r.tips).toEqual([]);
  for (const c of r.cuts) { expect(c.delay!).toBeGreaterThan(200); expect(c.delay!).toBeLessThan(600); expect(c.delayShown).toBe(c.delay! + 50); }
});
test('forearm mode is judged too, without the hidden item', () => {
  const r = run({ mode: 'forearm' });
  expect(r.items.map((i) => i.key)).not.toContain('hidden'); expect(r.items.every((i) => i.ok)).toBe(true);
});
test('frames lost in the middle of a swing count as lost, though the whole window looks fine', () => {
  // Lost whenever the tip is in the middle third of its path.
  const r = run({ tamper: (s, g) => (g.phase === 'go' && Math.hypot(s.tip.x - 0.67, s.tip.y - 0.62) < 0.13 ? lost(s) : s) });
  expect(r.slow.window).toBeGreaterThan(0.8);
  expect(r.slow.found).toBeLessThan(0.65); expect(r.slow.found).toBeGreaterThan(0.3);
  expect(ok(r).cutFound).toBe(false);
});
test('predicted frames are not measured frames', () => {
  const r = run({ tamper: (s, g) => (g.phase === 'go' && Math.hypot(s.tip.x - 0.67, s.tip.y - 0.62) < 0.13 ? guessed(s) : s) });
  expect(r.slow.predicted).toBeGreaterThan(0.35); expect(r.slow.found + r.slow.predicted).toBeCloseTo(1);
  expect(ok(r).cutFound).toBe(false);
});
test('a sword that vanishes for the rest of the swing counts those frames as lost', () => {
  const r = run({ tamper: (s, g, now) => (g.phase === 'go' && g.step?.kind === 'cut' && g.step.speed === 'slow' && g.left(now) < 1800 - 300 - 250 ? lost(s) : s) });
  for (const c of r.cuts.filter((x) => x.speed === 'slow')) { expect(c.moved).toBe(true); expect(c.swingMeasured).toBeLessThan(0.65); expect(c.exact).toBe(false); }
});
test('no movement seen is a failure, not a gap', () => {
  const r = run({ lazy: ['cut-slow-1', 'cut-slow-3'] });
  expect(r.cuts[0]).toMatchObject({ moved: false, swingMeasured: 0, got: null, exact: false, windowMeasured: 1 });
  expect(r.slow.found).toBeCloseTo(0.5); expect(ok(r)).toMatchObject({ cutFound: false, cutDir: false });
});
test('wrong directions: one sector off is reported apart from right', () => {
  const off = run({ cutAs: (d, i) => (i < 2 ? 'down-right' : d) }); // asked down, right
  expect(off.all).toMatchObject({ exact: 8, near: 10 }); expect(ok(off).cutDir).toBe(false);
  const wrong = run({ cutAs: (d, i) => (i === 1 ? 'left' : d) }); // asked right
  expect(wrong.all).toMatchObject({ exact: 9, near: 9 }); expect(ok(wrong).cutDir).toBe(true);
});
test('one invented flash in 30 s fails, and its length is reported', () => {
  let from = 0;
  const r = run({ tamper: (s, g, now) => {
    if (!from && g.step?.kind === 'hidden' && g.phase === 'measure' && g.left(now) < 20000) from = now;
    return from && now - from < 200 ? { ...s, source: 'tip', confidence: 0.5 } : s;
  } });
  expect(ok(r).hidden).toBe(false); expect(r.hidden!.longestMs).toBeGreaterThan(150); expect(r.hidden!.longestMs).toBeLessThan(250);
  expect(r.tips).toContain('clearRoom');
});
test('the sword still leaving during the grace second is not invented', () => {
  const r = run({ tamper: (s, g, now) => (g.step?.kind === 'hidden' && (g.phase === 'ready' || g.left(now) > 30100) ? { ...s, source: 'bands', confidence: 0.9 } : s) });
  expect(r.hidden!.invented).toBe(0);
});
test('still: lost frames, a tilted sword and swapped ends each show', () => {
  const lossy = run({ tamper: (s, g) => (g.phase === 'measure' && Math.round(s.t / 33) % 5 === 0 ? lost(s) : s) });
  expect(lossy.stillFound).toBeCloseTo(0.8, 1); expect(ok(lossy)).toMatchObject({ stillFound: false, stillAngle: true });
  const tilted = run({ tamper: (s) => ({ ...s, angle: s.angle + 14 }) });
  expect(tilted.stillDev).toBeCloseTo(14); expect(ok(tilted).stillAngle).toBe(false); expect(tilted.stillJitter!).toBeLessThan(0.01);
  const swapped = run({ tamper: (s) => ({ ...s, angle: s.angle > 0 ? s.angle - 180 : s.angle + 180 }) });
  expect(swapped.still[0].flipped).toBe(1); expect(swapped.tips).toContain('swapped');
});
test('a pose never found cannot pass on the strength of the others', () => {
  const r = run({ tamper: (s, g) => (g.step?.id === 'still-horizontal' ? lost(s) : s) });
  expect(r.still[1]).toMatchObject({ found: 0, dev: null }); expect(ok(r)).toMatchObject({ stillFound: false, stillAngle: false });
});
test('an aborted attempt is not judged, only counted', () => {
  let from = 0;
  const r = run({ tamper: (s, g, now) => {
    if (!from && g.step?.id === 'still-vertical' && g.phase === 'measure') from = now;
    return from && now - from < 1500 ? { ...lost(s), body: null } : s;
  } });
  expect(r.restarts).toBe(1); expect(r.still).toHaveLength(3); expect(ok(r).stillFound).toBe(true);
});
