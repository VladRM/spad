import { describe, expect, it } from 'vitest';
import type { DuelStats } from '../types.ts';
import { ALL, duelStars, facts } from './text.ts';

const stats = (c: Partial<DuelStats> = {}): DuelStats => ({ seconds: 183.6, exchanges: 0, parries: 0, perfect: 0, counters: 0, thrown: 0, evaded: 0, best: 0, heartsLost: 3, retries: 0, ...c });
describe('words of the duel', () => {
  it('has both languages, with commas below and not cedillas, and the same blanks', () => {
    for (const [k, [ro, en]] of Object.entries(ALL)) {
      expect(ro && en, k).toBeTruthy(); expect(ro, k).not.toMatch(/[şţŞŢ]/);
      const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort(); expect(blanks(ro), k).toEqual(blanks(en));
    }
  });
  it('keeps the hints short enough to be read at a glance', () => {
    for (const [k, v] of Object.entries(ALL)) if (k.startsWith('hint.')) for (const s of v) expect(s.length, k).toBeLessThanOrEqual(10);
  });
  it('always finds something to be proud of, at most three', () => {
    expect(facts(stats({ counters: 11, thrown: 3, parries: 5, perfect: 4 }), 'ro').map((f) => [f.id, f.value])).toEqual([['plates', '7'], ['parries', '5'], ['thrown', '3']]);
    expect(facts(stats(), 'en')).toEqual([{ id: 'time', value: '3:04', text: 'That is how long you played' }]);
    expect(facts(stats({ heartsLost: 0 }), 'ro')[0]!.id).toBe('hearts');
  });
  it('gives a star to everybody who wins', () => {
    expect([stats({ heartsLost: 4 }), stats({ heartsLost: 5 }), stats({ retries: 2 }), stats({ retries: 5 })].map(duelStars)).toEqual([3, 2, 2, 1]);
  });
});
