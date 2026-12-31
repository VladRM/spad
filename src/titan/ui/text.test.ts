import { describe, expect, it } from 'vitest';
import { fakeTitan } from '../fake.ts';
import type { TitanStats } from '../types.ts';
import { titanFacts } from './text.ts';

const stats = (c: Partial<TitanStats> = {}): TitanStats => ({ ...fakeTitan().stats, heartsLost: 2, ...c });
describe('proud facts of the way', () => {
  it('takes the rarest two and one about the body', () => {
    const f = titanFacts(stats({ triples: 2, stolen: 1, cuts: 14, caught: 20, jumps: 12, ducks: 3 }), 'ro');
    expect(f.map((x) => [x.id, x.value])).toEqual([['triples', '2'], ['stolen', '1'], ['jumps', '12']]);
    expect(f[2]!.text).toBe('Ai sărit de 12 ori!');
  });
  it('counts one and many differently, also for the body', () => {
    expect(titanFacts(stats({ triples: 1, jumps: 1 }), 'ro').map((x) => x.text)).toEqual(['Un fulger triplu!', 'Ai sărit o dată!']);
    expect(titanFacts(stats({ caught: 5, cuts: 3, perfect: 4 }), 'en')).toHaveLength(3);
  });
  it('praises a way without a scratch first', () => expect(titanFacts(stats({ heartsLost: 0, caught: 5 }), 'en')[0]!.id).toBe('hearts'));
});
