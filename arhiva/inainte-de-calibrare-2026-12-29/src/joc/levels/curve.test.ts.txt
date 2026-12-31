/** The five levels judged together: one curve, one new thing each, one story, one voice. */
import { describe, expect, it } from 'vitest';
import type { Beat, Level, Text } from '../types.ts';
import { undirected } from '../core/battle.ts';
import { GOOD, KID } from '../core/bot.ts';
import { checkLevel, estimate, simulate } from './check.ts';
import { LEVELS, levelById } from './index.ts';

type Guard = Extract<Beat, { kind: 'block' | 'hold' }>;
const beatsOf = (l: Level) => l.phases.flatMap(p => p.beats);
const guardsOf = (l: Level) => beatsOf(l).flatMap(b => (b.kind === 'block' || b.kind === 'hold' ? [b as Guard] : []));
const chainsOf = (l: Level) => beatsOf(l).flatMap(b => (b.kind === 'cut' ? [b.dirs] : []));
const saysOf = (l: Level) => beatsOf(l).flatMap(b => (b.kind === 'say' ? [b] : []));
const cardsOf = (l: Level): Text[] => [l.title, l.place, l.teaches, l.intro, l.outro, l.reward.name, l.reward.does, ...l.phases.map(p => p.title)];
const textsOf = (l: Level) => [...cardsOf(l), ...saysOf(l).map(b => b.text)];
/** Two guards with nothing between them, the second announced by nobody. */
const inARow = (l: Level) => l.phases.some(p => p.beats.some((b, i) => (b.kind === 'block' || b.kind === 'hold') && ['block', 'hold'].includes(p.beats[i + 1]?.kind)));
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const never = (a: number[], dir: 'up' | 'down') => a.forEach((x, i) => { if (i) expect(dir === 'up' ? x - a[i - 1] : a[i - 1] - x, a.join(' ')).toBeLessThanOrEqual(0); });

describe('the five levels together', () => {
  it('are in order, clean and unique', () => {
    expect(LEVELS.map(l => l.n)).toEqual([1, 2, 3, 4, 5]);
    for (const l of LEVELS) { expect(checkLevel(l)).toEqual([]); expect(levelById(l.id)).toBe(l); }
    for (const f of [(l: Level) => l.id, (l: Level) => l.arena, (l: Level) => l.reward.id, (l: Level) => l.teaches.ro]) expect(new Set(LEVELS.map(f)).size).toBe(5);
  });
  it('get harder on paper, never easier', () => {
    for (const f of [(l: Level) => l.hearts, (l: Level) => l.blockTol, (l: Level) => l.cutTol, (l: Level) => Math.min(...guardsOf(l).map(b => b.windup))]) never(LEVELS.map(f), 'up');
    never(LEVELS.map(l => Math.max(...chainsOf(l).map(c => c.length))), 'down');
    never(LEVELS.map(estimate), 'down');
  });
  it('each new thing appears in its own level first', () => {
    const first = (f: (l: Level) => boolean) => LEVELS.find(f)?.n;
    expect(first(l => l.ghost !== 'always')).toBe(2);                          // choose the guard alone
    expect(first(l => l.n > 1 && inARow(l))).toBe(3);                          // two knocks in a row (level 1 only practises, unhurried)
    expect(first(l => guardsOf(l).some(b => b.kind === 'block' && !!b.turn))).toBe(4); // the feint
    expect(first(l => guardsOf(l).some(b => b.kind === 'hold'))).toBe(5);      // the hold
  });
  it('no feint is passed by a sword that does not move: at rest (mouse 65, demo 82 degrees), left in the last guard, or in between', () => {
    for (const l of LEVELS) {
      let last = NaN;
      for (const b of beatsOf(l)) {
        if (b.kind === 'cut') last = NaN;
        if (b.kind !== 'block' && b.kind !== 'hold') continue;
        if (b.kind === 'block' && b.turn) {
          const stops = (a: number, line: number) => undirected(a, line + 90) <= l.blockTol, end = b.turn.line;
          for (const a of [65, 82, b.line + 90, ...(Number.isNaN(last) ? [] : [last + 90])]) expect(stops(a, end), `${l.id} ${b.line}->${end}, sword at ${a}`).toBe(false);
          for (let a = 0; a < 180; a++) expect(stops(a, b.line) && stops(a, end), `${l.id} ${b.line}->${end}, sword at ${a}`).toBe(false);
        }
        last = b.kind === 'hold' ? b.line + b.sweep : b.turn?.line ?? b.line;
      }
    }
  });
  it('do not repeat themselves or each other', () => {
    const finales = LEVELS.map(l => chainsOf(l).at(-1)!.join(' '));
    expect(new Set(finales.slice(2)).size).toBe(3);
    for (const l of LEVELS) for (const p of l.phases) {
      // Same number of guards and plates: at most three times before something else happens.
      let guards = 0, shape = '', run = 0;
      for (const b of p.beats) {
        if (b.kind === 'block' || b.kind === 'hold') guards++;
        else if (b.kind === 'cut') { const s = `${guards}/${b.dirs.length}`; run = s === shape ? run + 1 : 1; shape = s; guards = 0; expect(run, `${l.id} ${p.id}`).toBeLessThanOrEqual(3); }
        else { run = 0; shape = ''; }
      }
    }
    for (const l of LEVELS) { const d = chainsOf(l).flat(); d.forEach((x, i) => expect(x === d[i + 1] && x === d[i + 2], `${l.id} ${x}`).toBe(false)); }
  });
  it('are not tiring: at most 10 swings and 10 guards a minute, one upward cut in the whole game', () => {
    for (const l of LEVELS) { const min = estimate(l) / 60; expect(chainsOf(l).flat().length / min).toBeLessThan(10); expect(guardsOf(l).length / min).toBeLessThan(10); }
    expect(LEVELS.flatMap(l => chainsOf(l).flat()).filter(d => d.startsWith('up')).length).toBeLessThanOrEqual(1);
  });
  it('speak with one voice', () => {
    for (const l of LEVELS) {
      for (const { ro, en } of textsOf(l)) {
        expect(ro).not.toMatch(/[şţŞŢ]|\.\.\.|'|Dragonul Solar/); expect(en).not.toMatch(/\.\.\.|'/);
        // Mirrored for the left hand, so no line may name a side.
        expect(`${ro} ${en}`).not.toMatch(/stâng|dreapt|\bleft\b|\bright (side|hand)\b/i);
      }
      // Read aloud by a grown-up or by a young reader: about 17 letters a second at most.
      for (const b of saysOf(l)) expect(b.ms / Math.max(b.text.ro.length, b.text.en.length), b.text.ro).toBeGreaterThanOrEqual(58);
      for (const c of [l.teaches, l.intro, l.outro]) for (const s of [c.ro, c.en]) expect(s.length, s).toBeLessThanOrEqual(165);
    }
  });
  it('a child loses a little more each time, and never needs more than one retry', () => {
    const runs = LEVELS.map(l => (['right', 'left'] as const).flatMap(hand => Array.from({ length: 30 }, (_, i) => simulate(l, KID, i + 1, hand))));
    for (const r of runs.flat()) { expect(r.state).toBe('won'); expect(r.stats.retries).toBeLessThanOrEqual(1); }
    const lost = runs.map(rs => mean(rs.map(r => r.stats.heartsLost)));
    // With fewer runs the noise is larger than the steps between the levels.
    lost.forEach((x, i) => { expect(x).toBeLessThan(2); if (i) expect(x, lost.join(' ')).toBeGreaterThan(lost[i - 1] - 0.2); });
    expect(mean(lost.slice(3))).toBeGreaterThan(mean(lost.slice(0, 2)));
  }, 30_000);
  it('a good player keeps every heart', () => { for (const l of LEVELS) expect(simulate(l, GOOD, 3)).toMatchObject({ state: 'won', stats: { heartsLost: 0, retries: 0 } }); });
});
