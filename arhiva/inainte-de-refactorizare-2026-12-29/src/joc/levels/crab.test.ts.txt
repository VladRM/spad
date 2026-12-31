import { describe, expect, it } from 'vitest';
import { CLUMSY, GOOD, KID, type BotSkill } from '../core/bot.ts';
import type { Hand } from '../types.ts';
import level from './crab.ts';
import { checkLevel, estimate, simulate } from './check.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8], HANDS: Hand[] = ['right', 'left'];
const play = (skill: BotSkill, hand: Hand) => SEEDS.map(seed => simulate(level, skill, seed, hand));
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const beats = level.phases.flatMap(p => p.beats);

describe('level 2, the crab', () => {
  it('is playable on paper', () => {
    expect(checkLevel(level)).toEqual([]);
    expect(estimate(level)).toBeGreaterThan(75); expect(estimate(level)).toBeLessThan(97);
  });
  it('is not tiring: at most 14 swings a minute, none upwards', () => {
    const dirs = beats.flatMap(b => b.kind === 'cut' ? b.dirs : []);
    expect(dirs.length / estimate(level) * 60).toBeLessThan(14);
    expect(dirs.filter(d => d.startsWith('up'))).toEqual([]);
  });
  it('speech fits either hand', () => {
    for (const b of beats) if (b.kind === 'say') expect(`${b.text.ro} ${b.text.en}`).not.toMatch(/stâng|drept|dreapt|\bleft\b|\bright\b/i);
  });
  for (const hand of HANDS) it(`good, child and clumsy players all get to the end (${hand})`, () => {
    const good = play(GOOD, hand), kid = play(KID, hand), clumsy = play(CLUMSY, hand);
    for (const r of [...good, ...kid, ...clumsy]) expect(r.state).toBe('won');
    expect(mean(good.map(r => r.stats.heartsLost))).toBeLessThanOrEqual(1);
    expect(Math.max(...kid.map(r => r.stats.retries))).toBeLessThanOrEqual(1);
  });
});
