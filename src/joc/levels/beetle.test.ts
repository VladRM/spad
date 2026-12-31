import { describe, expect, it } from 'vitest';
import type { Beat } from '../types.ts';
import { DIR_DEG, directed } from '../core/battle.ts';
import { CLUMSY, GOOD, KID, type BotSkill } from '../core/bot.ts';
import { checkLevel, estimate, simulate } from './check.ts';
import beetle from './beetle.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const beats = beetle.phases.flatMap(p => p.beats);
const play = (skill: BotSkill, hand: 'left' | 'right' = 'right') => SEEDS.map(s => simulate(beetle, skill, s, hand));
const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;

describe('beetle', () => {
  it('keeps the rules of thumb', () => {
    expect(checkLevel(beetle)).toEqual([]);
    expect(estimate(beetle)).toBeGreaterThan(80); expect(estimate(beetle)).toBeLessThan(105);
  });
  it('never asks for a cut that starts far from where the sword is', () => {
    // Where the tip points at the end of each guard (right hand).
    const tip = (line: number) => ({ 45: 135, 135: 45, 90: 180 })[line] ?? NaN;
    let prev: Beat | null = null;
    for (const b of beats) {
      if (b.kind === 'cut') {
        // Only the chop down from the flat sword needs a lift first.
        if (prev?.kind === 'block') expect(directed(DIR_DEG[b.dirs[0]] + 180, tip(prev.line))).toBeLessThanOrEqual(prev.line === 90 && b.dirs[0] === 'down' ? 90 : 0);
        // A chain turns by at least a right angle: the end of one cut is near the start of the next.
        for (let i = 1; i < b.dirs.length; i++) expect(directed(DIR_DEG[b.dirs[i]], DIR_DEG[b.dirs[i - 1]])).toBeGreaterThanOrEqual(90);
      }
      prev = b;
    }
  });
  it('speaks without left and right, because it is mirrored for the left hand', () => {
    for (const b of beats) if (b.kind === 'say') expect(`${b.text.ro} ${b.text.en}`).not.toMatch(/stâng|dreapt|\bleft\b|\bright\b/i);
  });
  it('is won by a good player almost unhurt, either hand', () => {
    for (const hand of ['right', 'left'] as const) {
      const r = play(GOOD, hand);
      expect(r.every(x => x.state === 'won')).toBe(true);
      expect(mean(r.map(x => x.stats.heartsLost))).toBeLessThanOrEqual(1);
    }
  });
  it('is won by a child with one retry at most', () => {
    for (const r of play(KID)) { expect(r.state).toBe('won'); expect(r.stats.retries).toBeLessThanOrEqual(1); }
  });
  it('lets a clumsy player reach the end', () => { for (const r of play(CLUMSY)) expect(r.state).toBe('won'); });
});
