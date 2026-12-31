import { describe, expect, it } from 'vitest';
import { Battle } from '../core/battle.ts';
import type { BotSkill } from '../core/bot.ts';
import { CLUMSY, GOOD, KID } from '../core/bot.ts';
import { checkLevel, estimate, simulate } from './check.ts';
import level from './dummy.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const play = (s: BotSkill) => (['right', 'left'] as const).flatMap(h => SEEDS.map(n => simulate(level, s, n, h)));
const beats = level.phases.flatMap(p => p.beats);

describe('level 1', () => {
  it('is well formed and short', () => {
    expect(checkLevel(level)).toEqual([]);
    expect(estimate(level)).toBeGreaterThan(60);
    expect(estimate(level)).toBeLessThan(80);
  });
  it('praises nobody for a block that may have failed', () => {
    for (const b of beats) if (b.kind === 'say') expect(`${b.text.ro} ${b.text.en}`).not.toMatch(/bravo|well done|știi pe toate|know it all|nu trece nimic|nothing gets/i);
  });
  it('teaches only the basics: one kind of attack, no holds, no feints, no upward cuts', () => {
    for (const b of beats) {
      expect(b.kind).not.toBe('hold');
      if (b.kind === 'block') { expect(b.attack).toBe('beam'); expect(b.turn).toBeUndefined(); }
      if (b.kind === 'cut') for (const d of b.dirs) expect(d).not.toContain('up');
    }
  });
  it('never says left or right: the words are not mirrored for the left hand', () => {
    for (const b of beats) if (b.kind === 'say') expect(`${b.text.ro} ${b.text.en}`).not.toMatch(/stâng|dreapta|\bleft\b|\bright\b/i);
  });
  it('has at most 14 big swings a minute', () => {
    const swings = beats.reduce((n, b) => n + (b.kind === 'cut' ? b.dirs.length : 0), 0);
    expect(swings / estimate(level) * 60).toBeLessThanOrEqual(14);
  });
  it('a still sword gets each guard again: the lesson is not skipped', () => {
    const b = new Battle(level, { hand: 'right' }), lines: number[] = []; b.start(0);
    for (let t = 33; t < 60_000 && b.view.state !== 'lost' && b.view.phase === 0; t += 33) {
      b.push({ t, angle: 45, hilt: { x: 0, y: 0 }, tip: { x: 1, y: 1 }, ok: true, cut: null, trouble: null }); b.tick(t);
      for (const e of b.drain()) if (e.type === 'windup') lines.push(e.line);
    }
    expect(lines.slice(0, 4)).toEqual([0, 0, 0, 90]);
  });
  it('a good player loses at most one heart on average', () => {
    const r = play(GOOD);
    expect(r.every(x => x.state === 'won')).toBe(true);
    expect(r.reduce((n, x) => n + x.stats.heartsLost, 0) / r.length).toBeLessThanOrEqual(1);
  });
  it('a child wins with at most one retry', () => {
    for (const x of play(KID)) { expect(x.state).toBe('won'); expect(x.stats.retries).toBeLessThanOrEqual(1); }
  });
  it('a clumsy player still gets to the end', () => {
    for (const x of play(CLUMSY)) expect(x.state).toBe('won');
  });
});
