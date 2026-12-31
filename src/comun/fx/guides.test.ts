import { describe, expect, it } from 'vitest';
import { HERO, SWEEP_Y } from '../../act/frame.ts';
import { Brief, fading, GUIDE } from './guides.ts';

/** Seconds a word is seen when it begins `lead` before the blow. */
const seen = (lead: number, brief = new Brief<string>()) => { let n = 0; for (let t = 0; t <= lead + 0.3; t += 0.01) if (brief.pass(t < lead + 0.1 ? 'duck' : null, lead - t)) n++; return n / 100; };

describe('guides', () => {
  it('a word comes at once and is gone after its share of the time', () => {
    for (const lead of [0.37, 0.95, 1.25, 1.9]) { expect(new Brief<string>().pass('duck', lead)).toBe('duck'); expect(seen(lead) / lead).toBeGreaterThan(GUIDE.lasts - 0.03); expect(seen(lead) / lead).toBeLessThan(GUIDE.lasts + 0.04); }
  });
  it('it comes again for the next blow of the same kind, with or without a pause', () => {
    const b = new Brief<string>(); for (let i = 0; i < 2; i++) expect(seen(1, b)).toBeGreaterThan(GUIDE.lasts - 0.05);
    b.clear(); for (let t = 1; t > 0; t -= 0.05) b.pass('duck', t); expect(b.pass('duck', 0.01)).toBeNull(); expect(b.pass('duck', 0.8)).toBe('duck'); expect(b.pass('jump', 0.7)).toBe('jump');
  });
  it('a word that waits for the player stays', () => { const b = new Brief<string>(); for (let i = 0; i < 900; i++) expect(b.pass('special', Infinity)).toBe('special'); });
  it('a sign is whole at the beginning, only a trace at the end, and never gone before the blow', () => {
    expect(fading(0)).toBe(1); expect(fading(GUIDE.lasts - 0.1)).toBe(1); expect(fading(GUIDE.lasts + 0.1)).toBeCloseTo(GUIDE.trace); expect(fading(1)).toBeGreaterThan(0.2);
  });
  it('what passes over a ducking hero is drawn above his helmet, below the top of a standing one', () => {
    for (const y of Object.values(GUIDE.duck)) { expect(y).toBeGreaterThan(HERO.ducked + 0.3); expect(y).toBeGreaterThan(SWEEP_Y); expect(y).toBeLessThan(HERO.tall); }
  });
});
