import { expect, test } from 'vitest';
import { calOutline, SteadyAnchor, stillOutline } from './geom.ts';
import { Guide, steps, TIMING } from './guide.ts';
import { play } from './sim.ts';

test('an obedient player finishes every step once, in about a minute and a half', () => {
  const { guide, seconds } = play();
  expect(guide.phase).toBe('done');
  expect(guide.log.records.map((r) => r.step.id)).toEqual(steps('saber', 'right').map((s) => s.id));
  expect(guide.log.records.every((r) => !r.aborted && r.attempt === 1)).toBe(true);
  expect(seconds).toBeGreaterThan(75); expect(seconds).toBeLessThan(97);
});
test('forearm mode has no hidden step', () => {
  expect(play({ mode: 'forearm' }).guide.log.records.some((r) => r.step.kind === 'hidden')).toBe(false);
});
test('a left-handed player gets the mirror image', () => {
  const dirs = (h: 'left' | 'right') => steps('saber', h).flatMap((s) => (s.kind === 'cut' ? [s.dir] : []));
  expect(dirs('left')[3]).toBe('down-right'); expect(dirs('right')[3]).toBe('down-left');
  expect(dirs('left')[0]).toBe('down');
});
test('leaving the picture pauses, and the same step starts again', () => {
  let left = 0, paused = false;
  const { guide } = play({ tamper: (s, g, now) => {
    if (!left && g.step?.id === 'cut-slow-2' && g.phase === 'go') left = now;
    paused ||= g.phase === 'paused' && g.trouble === 'missing' && g.target === null;
    return left && now - left < 3000 ? { ...s, body: null } : s;
  } });
  const r = guide.log.records.filter((x) => x.step.id === 'cut-slow-2');
  expect(paused).toBe(true);
  expect(r.map((x) => [x.attempt, x.aborted])).toEqual([[1, true], [2, false]]);
  expect(guide.phase).toBe('done');
});
test('a pose lost for a moment does not pause', () => {
  const { guide } = play({ tamper: (s, _, now) => (now % 5000 < 300 ? { ...s, body: null } : s) });
  expect(guide.log.records.every((r) => !r.aborted)).toBe(true);
});
test('too close pauses while the sword is hidden, and the 30 s start over', () => {
  let from = 0;
  const { guide } = play({ tamper: (s, g, now) => {
    if (!from && g.step?.kind === 'hidden' && g.phase === 'measure' && g.left(now) < 15000) from = now;
    return from && now - from < 2500 ? { ...s, body: { ...s.body!, u: 0.55 } } : s;
  } });
  const r = guide.log.records.filter((x) => x.step.kind === 'hidden');
  expect(r.length).toBe(2); expect(r[0].aborted).toBe(true); expect(r[1].to - r[1].from).toBe(TIMING.hidden);
});
test('a silent camera or a sleeping page pauses instead of skipping steps', () => {
  let from = 0;
  const { guide } = play({ tamper: (s, g, now) => { if (!from && g.step?.id === 'still-horizontal' && g.phase === 'measure') from = now; return from && now - from < 4000 ? null : s; } });
  expect(guide.log.records.filter((x) => x.step.id === 'still-horizontal').map((x) => x.aborted)).toEqual([true, false]);
  const g = new Guide({ mode: 'saber', hand: 'right', length: 1.6 });
  g.tick(0); g.tick(60000);
  expect(g.phase).toBe('intro'); expect(g.trouble).toBe('stalled');
});
test('the outline stays put while the player sways, and inside the picture', () => {
  const a = new SteadyAnchor(); let moves = 0;
  for (let t = 0; t < 5000; t += 33) if (a.push({ x: 0.6 + 0.02 * Math.sin(t / 300), y: 0.6, u: 0.2 }, t)) moves++;
  expect(moves).toBe(1);
  for (let t = 5000; t < 7000; t += 33) if (a.push({ x: 0.85, y: 0.6, u: 0.2 }, t)) moves++;
  expect(moves).toBe(2); expect(a.at!.x).toBeCloseTo(0.85);
  for (const x of [0.1, 0.7, 1.3]) for (const u of [0.1, 0.3, 0.48]) for (const hand of ['left', 'right'] as const)
    for (const o of [calOutline({ x, y: 0.7, u }, hand, 2, 4 / 3), ...(['vertical', 'horizontal', 'diagonal'] as const).map((p) => stillOutline(p, { x, y: 0.7, u }, hand, 2, 4 / 3))])
      for (const v of [o.hilt, o.tip]) { expect(v.x).toBeGreaterThan(0); expect(v.x).toBeLessThan(4 / 3); expect(v.y).toBeGreaterThan(0); expect(v.y).toBeLessThan(1); }
});
