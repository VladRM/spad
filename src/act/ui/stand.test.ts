import { describe, expect, it } from 'vitest';
import { fakeView } from '../fake.ts';
import { DIRECTOR } from '../sim/tuning.ts';
import type { BossAct } from '../types.ts';
import { score, weightOf } from '../view/audio.ts';
import { Stand } from './stand.ts';

const { from } = DIRECTOR.stand, view = (core: number, act: BossAct = 'idle', c = {}) => fakeView({ phase: 2, boss: { act, parts: { batteryL: 0, batteryR: 0, core } }, ...c });
describe('the last stand', () => {
  it('begins once, ends when the scorpion is dizzy, and comes again after losing', () => {
    const s = new Stand();
    expect(s.update(view(from + 0.1, 'stunned'))).toBe(false);
    expect(s.update(view(from))).toBe(true); expect(s.update(view(from, 'attack'))).toBe(false); expect(s.on).toBe(true);
    expect(s.update(view(from, 'attack', { state: 'paused' }))).toBe(false); expect(s.on).toBe(true);
    s.update(view(from, 'stunned')); expect(s.on).toBe(false); expect(s.update(view(from))).toBe(false); expect(s.begun).toBe(true);
    s.update(view(from + 0.2)); expect(s.begun).toBe(false); expect(s.update(view(from))).toBe(true);
    s.update(view(from, 'idle', { state: 'lost' })); expect(s.on).toBe(false);
  });
  it('is no matter of the other phases', () => { const s = new Stand(); expect(s.update({ ...view(from), phase: 1 })).toBe(false); expect(s.on).toBe(false); });
  it('has the fullest music of all', () => {
    const count = (section: 'fight' | 'storm') => { let n = 0; for (let i = 0; i < 128; i++) for (const x of score({ section, bar: i >> 4, s: i % 16, level: 4, phase: 2, half: false, fill: 0, open: false })) { n++; expect(x.g).toBeLessThan(1.3); if (x.m) { expect(x.m).toBeGreaterThan(30); expect(x.m).toBeLessThan(96); } } return n; };
    expect(count('storm')).toBeGreaterThan(count('fight'));
  });
});
it('hears whether a blow found an opening', () => {
  for (const n of [1, 2, 3]) { expect(weightOf(Math.min(1, 0.15 + 0.2 * n), n)).toBeLessThan(0.5); expect(weightOf(Math.min(1, 0.45 + 0.2 * n), n)).toBeGreaterThan(0.8); }
});
