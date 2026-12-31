import { describe, expect, it } from 'vitest';
import { undirected } from '../core/battle.ts';
import { CLUMSY, GOOD, KID, type BotSkill } from '../core/bot.ts';
import { checkLevel, estimate, simulate } from './check.ts';
import level from './scorpion.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const play = (skill: BotSkill, hand: 'right' | 'left' = 'right') => SEEDS.map(s => simulate(level, skill, s, hand));
const beats = level.phases.flatMap(p => p.beats), blocks = beats.flatMap(b => b.kind === 'block' ? [b] : []);
describe('scorpion', () => {
  it('follows the rules of thumb and lasts 90-110 s', () => {
    expect(checkLevel(level)).toEqual([]);
    expect(estimate(level)).toBeGreaterThan(90);
    expect(estimate(level)).toBeLessThan(110);
  });
  it('a feint cannot be blocked by standing still, and the first line gives nothing away', () => {
    const turning = blocks.filter(b => b.turn), honest = blocks.filter(b => !b.turn);
    expect(turning.length).toBeGreaterThan(honest.length);
    for (const b of turning) expect(undirected(b.turn!.line, b.line)).toBe(90);
    for (const l of [0, 135]) for (const kind of [turning, honest]) expect(kind.some(b => b.line === l)).toBe(true);
  });
  it('a good player hardly loses a heart, either hand', () => {
    for (const hand of ['right', 'left'] as const) {
      const rs = play(GOOD, hand);
      expect(rs.every(r => r.state === 'won')).toBe(true);
      expect(rs.reduce((n, r) => n + r.stats.heartsLost, 0) / rs.length).toBeLessThanOrEqual(1);
    }
  });
  it('a child wins with one retry at most, a clumsy one in the end', () => {
    for (const r of play(KID)) { expect(r.state).toBe('won'); expect(r.stats.retries).toBeLessThanOrEqual(1); }
    for (const r of play(CLUMSY)) expect(r.state).toBe('won');
  });
});
