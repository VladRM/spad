import { describe, expect, it } from 'vitest';
import type { RoadStats } from '../types.ts';
import { ALL, ARENAS, bit, facts, PARTS, pick, TEXTS, WORDS, type Spoken } from './text.ts';

const stats = (c: Partial<RoadStats> = {}): RoadStats => ({ seconds: 121.6, light: 31, lightOf: 40, stumbles: 2, clean: 14, perfect: 5, heartsLost: 1, retries: 0, ...c });
const shown = (...w: Spoken[]) => { const p = pick(w.reduce((a, x) => a | bit(x), 0)); return TEXTS.filter((x) => p & bit(x)); };
describe('words of the road', () => {
  it('has both languages, with commas below and not cedillas, and the same blanks', () => {
    const all: [string, string, string][] = [...Object.entries(ALL).map(([k, [r, e]]) => [k, r, e] as [string, string, string]), ...[WORDS, PARTS, ARENAS].flatMap((o) => Object.entries(o).map(([k, x]) => [k, x.ro, x.en] as [string, string, string]))];
    for (const [k, ro, en] of all) {
      expect(ro && en, k).toBeTruthy(); expect(ro, k).not.toMatch(/[şţŞŢ]/); expect(ro + en, k).not.toMatch(/ {2}|'/);
      const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort(); expect(blanks(ro), k).toEqual(blanks(en));
    }
  });
  it('keeps the big words short enough to be read at a glance', () => { for (const [k, v] of Object.entries(WORDS)) for (const s of [v.ro, v.en]) expect(s.length, k).toBeLessThanOrEqual(10); });
  it('shows one big text at a time, the word first; only the bubble may stand beside it', () => {
    expect(shown('ready', 'cheer', 'title', 'say', 'word')).toEqual(['word', 'say']);
    expect(shown('say', 'title')).toEqual(['title']); expect(shown('cheer', 'say')).toEqual(['say']); expect(shown('ready', 'cheer')).toEqual(['cheer']); expect(pick(0)).toBe(0);
    for (let i = 0; i < 1 << TEXTS.length; i++) { const p = pick(i), big = p & ~bit('say'); expect(p & ~i).toBe(0); expect(big & (big - 1)).toBe(0); if (i) expect(p).toBeTruthy(); if (i & bit('word')) expect(p & bit('word')).toBeTruthy(); }
  });
  it('tells what went well and never a count of nothing', () => {
    expect(facts(stats(), 'ro').map((f) => [f.id, f.value])).toEqual([['light', '31 din 40'], ['perfect', '5'], ['time', '2:02']]);
    expect(facts(stats({ light: 0, lightOf: 0 }), 'en').map((f) => f.id)).toEqual(['perfect', 'time']);
    expect(facts(stats({ heartsLost: 0 }), 'en')[1]!.id).toBe('hearts');
    expect(facts(stats({ perfect: 0, clean: 20 }), 'ro')[1]!.text).toBe('Feriri reușite'); expect(facts(stats({ perfect: 0, clean: 1 }), 'ro')[1]!.text).toBe('Ferire reușită');
    expect(facts(stats({ perfect: 0, clean: 0, light: 0, lightOf: 0, seconds: 0 }), 'ro')).toEqual([{ id: 'end', value: '', text: 'Ai ajuns până la capăt!' }]);
    for (const f of facts(stats({ light: 40 }))) expect(f.value).not.toMatch(/^0/);
  });
});
