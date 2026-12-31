import { describe, expect, it } from 'vitest';
import { CLUMSY, GOOD, KID, type BotSkill } from '../core/bot.ts';
import { undirected } from '../core/battle.ts';
import { checkLevel, estimate, simulate } from './check.ts';
import dragon from './dragon.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const play = (skill: BotSkill, hand: 'right' | 'left' = 'right') => SEEDS.map(s => simulate(dragon, skill, s, hand));
const beats = dragon.phases.flatMap(p => p.beats);

describe('level 5, the dragon', () => {
  it('is playable by the rules of thumb', () => {
    expect(checkLevel(dragon)).toEqual([]);
    expect(estimate(dragon)).toBeGreaterThan(110); expect(estimate(dragon)).toBeLessThan(140);
  });
  it('uses its own attacks, one feint, and ends with a long hold and a chain of 4-5 plates', () => {
    for (const b of beats) if (b.kind === 'block' || b.kind === 'hold') expect(['fire', 'wing']).toContain(b.attack);
    expect(beats.filter(b => b.kind === 'block' && b.turn).length).toBe(1);
    const last = beats.at(-1)!, holds = beats.flatMap(b => (b.kind === 'hold' ? [b] : []));
    expect(last.kind === 'cut' && last.dirs.length).toBe(5);
    expect(Math.max(...holds.map(b => b.hold))).toBe(holds.at(-1)!.hold);
    // The line also stops where the tracker measures the sword well.
    for (const b of holds) expect([0, 45, 90, 135].some(g => undirected(b.line + b.sweep, g) < 1)).toBe(true);
    // Right hand: from upright leaning to the sword side (45) over the top to flat (180), so the tip never has to dip.
    for (const b of holds) for (const line of [b.line, b.line + b.sweep]) {
      const start = b.line + 90, g = start + (line - b.line) - (start > 180 ? 180 : 0);
      expect(g).toBeGreaterThanOrEqual(45); expect(g).toBeLessThanOrEqual(180);
    }
  });
  it('a good player hardly loses a heart, either hand', () => {
    for (const hand of ['right', 'left'] as const) {
      const r = play(GOOD, hand);
      expect(r.every(x => x.state === 'won')).toBe(true);
      expect(r.reduce((n, x) => n + x.stats.heartsLost, 0) / r.length).toBeLessThanOrEqual(1);
    }
  });
  it('a child wins with at most one retry', () => {
    for (const x of play(KID)) { expect(x.state).toBe('won'); expect(x.stats.retries).toBeLessThanOrEqual(1); }
  });
  it('a clumsy one gets to the end', () => { for (const x of play(CLUMSY)) expect(x.state).toBe('won'); });
});
