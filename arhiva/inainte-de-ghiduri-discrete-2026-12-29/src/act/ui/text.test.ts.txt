import { describe, expect, it } from 'vitest';
import type { ActStats } from '../types.ts';
import { actStars, facts, times } from './text.ts';

const stats = (c: Partial<ActStats> = {}): ActStats => ({ seconds: 183.6, hits: 40, best: 0, heartsLost: 3, perfect: 0, reflected: 0, epics: 0, jumps: 0, ducks: 0, dashes: 0, retries: 0, ...c });
describe('words of the win card', () => {
  it('counts in Romanian', () => {
    expect([1, 2, 12, 19, 20, 100, 101, 112, 120].map((n) => times(n, 'ro'))).toEqual(['o dată', 'de 2 ori', 'de 12 ori', 'de 19 ori', 'de 20 de ori', 'de 100 de ori', 'de 101 ori', 'de 112 ori', 'de 120 de ori']);
    expect([1, 2, 3].map((n) => times(n, 'en'))).toEqual(['once', 'twice', '3 times']);
  });
  it('always finds something to be proud of, at most three, one of them about the body', () => {
    const f = facts(stats({ jumps: 12, ducks: 3, best: 9, perfect: 4, epics: 2 }), 'ro');
    expect(f.map((x) => x.id)).toEqual(['perfect', 'best', 'jumps']);
    expect(f[2]!.text).toBe('Ai sărit de 12 ori!');
    expect(facts(stats(), 'en').map((x) => [x.id, x.value])).toEqual([['time', '3:04']]);
    expect(facts(stats({ seconds: 119.7 }), 'en')[0]!.value).toBe('2:00');
  });
  it('gives a star to everybody who wins', () => {
    expect(actStars(stats({ heartsLost: 0 }))).toBe(3);
    expect(actStars(stats({ heartsLost: 6, retries: 1 }))).toBe(2);
    expect(actStars(stats({ heartsLost: 20, retries: 4 }))).toBe(1);
  });
});
