import { describe, expect, it } from 'vitest';
import type { GuardStats } from '../types.ts';
import { ALL, bit, facts, guardStars, pick, tier, WORDS, type Word } from './text.ts';

const stats = (c: Partial<GuardStats> = {}): GuardStats => ({ seconds: 183.6, links: 0, best: 0, perfect: 0, heartsLost: 3, specials: 0, friends: 0, retries: 0, ...c });
const shown = (...w: Word[]) => { const p = pick(w.reduce((a, x) => a | bit(x), 0)); return WORDS.filter((x) => p & bit(x)); };
describe('words of the duels', () => {
  it('has both languages, with commas below and not cedillas, and the same blanks', () => {
    for (const [k, [ro, en]] of Object.entries(ALL)) {
      expect(ro && en, k).toBeTruthy(); expect(ro, k).not.toMatch(/[şţŞŢ]/);
      const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort(); expect(blanks(ro), k).toEqual(blanks(en));
    }
  });
  it('keeps the hints short enough to be read at a glance', () => {
    for (const [k, v] of Object.entries(ALL)) if (k.startsWith('hint.')) for (const s of v) expect(s.length, k).toBeLessThanOrEqual(10);
  });
  it('shows at most two texts, danger first', () => {
    expect(shown('chain', 'say', 'danger', 'praise')).toEqual(['danger', 'praise']);
    expect(shown('title', 'say', 'chain')).toEqual(['title', 'say']);
    expect(shown('special', 'chain', 'strike')).toEqual(['strike', 'special']);
    expect(shown('say')).toEqual(['say']); expect(pick(0)).toBe(0);
    for (let i = 0; i < 1 << WORDS.length; i++) { const p = pick(i); expect(WORDS.filter((_, n) => p >> n & 1).length).toBeLessThanOrEqual(2); expect(p & ~i).toBe(0); if (i & bit('danger')) expect(p & bit('danger')).toBeTruthy(); }
  });
  it('changes the style of a chain as it grows', () => { expect([0, 1, 2, 3, 4, 7, 10, 25].map(tier)).toEqual([0, 0, 1, 1, 2, 3, 4, 4]); });
  it('always finds something to be proud of, at most three', () => {
    expect(facts(stats({ best: 9, friends: 2, perfect: 4, specials: 3, links: 30 }), 'ro').map((f) => f.id)).toEqual(['best', 'friends', 'perfect']);
    expect(facts(stats(), 'en')).toEqual([{ id: 'time', value: '3:04', text: 'That is how long the guards lasted' }]);
    expect(facts(stats({ heartsLost: 0 }), 'ro')[0]!.id).toBe('hearts');
  });
  it('gives a star to everybody who wins', () => {
    expect([stats(), stats({ retries: 1, heartsLost: 9 }), stats({ retries: 6, heartsLost: 30 })].map(guardStars)).toEqual([3, 2, 1]);
  });
});
