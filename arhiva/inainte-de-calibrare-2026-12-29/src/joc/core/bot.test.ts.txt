import { describe, expect, it } from 'vitest';
import { CutDetector } from '../../track/cuts.ts';
import type { BattleView, Beat, CutDir, Level, SwordSample } from '../types.ts';
import { checkLevel, estimate, simulate } from '../levels/check.ts';
import { LEVELS } from '../levels/index.ts';
import { Battle, DIR_DEG, directed } from './battle.ts';
import { Bot, CLUMSY, GOOD, KID } from './bot.ts';

const T = { ro: 'Bună!', en: 'Hi!' };
const make = (phases: Beat[][], over: Partial<Level> = {}): Level => ({
  id: 'crab', n: 2, arena: 'falls', title: T, place: T, teaches: T, intro: T, outro: T, hearts: 3, blockTol: 28, cutTol: 38, ghost: 'always',
  phases: phases.map((beats, i) => ({ id: `p${i}`, title: T, beats })), reward: { id: 'r', name: T, does: T }, ...over,
});
const block = (line: number, windup = 1700): Beat => ({ kind: 'block', attack: 'claw', line, windup });
const say: Beat = { kind: 'say', who: 'helper', text: T, ms: 2000 };
const DIRS = Object.keys(DIR_DEG) as CutDir[];
const part = (...dirs: CutDir[]): Beat[] => [
  say, block(0), block(90), block(45), { kind: 'cut', dirs, window: 2600 }, block(135),
  { kind: 'block', attack: 'claw', line: 0, windup: 2400, turn: { line: 90, at: 0.4 } },
  { kind: 'hold', attack: 'claw', line: 90, windup: 1800, hold: 2500, sweep: 60 }, { kind: 'rest', ms: 800 },
];
const full = make([part('right', 'down-left', 'up'), part('left', 'up-right', 'down'), part('down-right', 'up-left')]);

/** Cuts as the real detector reports them, so raising the sword is a swing, too. */
class Tracked extends Bot {
  private det = new CutDetector(); raised = 0;
  override poll(now: number, view: BattleView) {
    return super.poll(now, view).map(s => {
      const cut = this.det.push({ t: s.t, source: 'bands', confidence: 0.9, hilt: s.hilt, tip: s.tip, angle: s.angle, omega: 0, tipV: { x: 0, y: 0 }, flat: 1, hand: 'right', u: 1 });
      const b = view.beat; if (cut && b?.kind === 'cut' && directed(cut.degrees, DIR_DEG[b.dir]) > 40) this.raised++;
      return { ...s, cut };
    });
  }
}
function record(l: Level, bot: Bot, hand: 'left' | 'right') {
  const b = new Battle(l, { hand }), out: SwordSample[] = []; let now = 1e6; b.start(now);
  while (b.view.state !== 'won' && now < 1.2e6) { now += 1000 / 30; for (const s of bot.poll(now, b.view)) { out.push(s); b.push(s); } b.tick(now); }
  return { b, out };
}

describe('bot', () => {
  it('a good player wins with every heart, either hand', () => {
    for (const hand of ['right', 'left'] as const) for (let seed = 1; seed <= 10; seed++) {
      const r = simulate(full, GOOD, seed, hand);
      expect(r).toMatchObject({ state: 'won', stats: { heartsLost: 0, cutsMissed: 0, retries: 0, cuts: 8 } });
      expect(Math.abs(r.seconds - estimate(full))).toBeLessThan(12);
    }
  });
  it('a child wins, with some mistakes; a clumsy one too, in the end', () => {
    let lost = 0;
    for (let seed = 1; seed <= 30; seed++) { const r = simulate(full, KID, seed); expect(r.state).toBe('won'); lost += r.stats.heartsLost; }
    expect(lost).toBeGreaterThan(0);
    const won = Array.from({ length: 30 }, (_, i) => simulate(full, CLUMSY, i + 1).state).filter(s => s === 'won').length;
    expect(won).toBeGreaterThan(20);
  });
  it('is repeatable', () => expect(simulate(full, KID, 7)).toEqual(simulate(full, KID, 7)));
  it('fails where it is told to, once', () => {
    const { b } = record(make([[block(0), block(0), { kind: 'cut', dirs: ['right'], window: 3400 }]]), new Bot({ hand: 'right', seed: 3, skill: GOOD, mistakes: [2, 3] }), 'right');
    expect(b.view).toMatchObject({ state: 'won', stats: { heartsLost: 1, blocks: 1, cutsMissed: 1, cuts: 1 } });
  });
  it('raising the sword before a swing is not counted against the player, on any level', () => {
    let raised = 0;
    for (const l of LEVELS) for (const hand of ['right', 'left'] as const) for (let seed = 1; seed <= 4; seed++) {
      const bot = new Tracked({ hand, seed, skill: GOOD }), { b } = record(l, bot, hand); raised += bot.raised;
      expect(b.view, `${l.id} ${hand} ${seed}`).toMatchObject({ state: 'won', stats: { cutsMissed: 0, heartsLost: 0 } });
    }
    expect(raised).toBeGreaterThan(60);
  });
  it('a planned mistake crosses the arrow, and its raising does not follow it', () => {
    for (const dir of DIRS) for (const hand of ['right', 'left'] as const) for (const line of [0, 45, 90, 135]) {
      const want = hand === 'left' ? 540 - DIR_DEG[dir] : DIR_DEG[dir], { b, out } = record(make([[block(line), { kind: 'cut', dirs: [dir], window: 3600 }]]), new Bot({ hand, seed: 4, skill: GOOD, mistakes: [2] }), hand);
      expect(b.view.stats).toMatchObject({ cuts: 1, cutsMissed: 1 });
      const [bad, good] = out.flatMap(s => (s.cut ? [s.cut] : [])); expect(directed(bad.degrees, want)).toBeGreaterThan(65); expect(directed(bad.degrees, want)).toBeLessThan(115); expect(directed(good.degrees, want)).toBeLessThan(25);
      const i = out.findIndex(s => s.t >= bad.onset), a = out[i - 18], z = out[i], far = Math.hypot(z.tip.x - a.tip.x, z.tip.y - a.tip.y);
      if (far > 0.8) expect(directed(Math.atan2(z.tip.y - a.tip.y, z.tip.x - a.tip.x) * 180 / Math.PI, want), `${dir} ${hand} ${line}`).toBeGreaterThan(40);
    }
  });
  it('keeps the guard up between two blows and until the plate shows', () => {
    const l = make([[block(45), block(135), { kind: 'cut', dirs: ['down-left'], window: 3000 }]]), b = new Battle(l, { hand: 'right' }), bot = new Bot({ hand: 'right', seed: 2, skill: GOOD }); let now = 1e6, guard = 0; b.start(now);
    while (b.view.state !== 'won') {
      now += 1000 / 30; for (const s of bot.poll(now, b.view)) b.push(s); b.tick(now);
      for (const e of b.drain()) if (e.type === 'blocked') guard = e.guard;
      const v = b.view; if (guard && !v.beat && v.sword && v.stats.cuts === 0) expect(Math.min(directed(v.sword.angle, guard), directed(v.sword.angle, guard + 180))).toBeLessThan(6);
    }
  });
  it('moves like an arm and its swings are swings for the real detector', () => {
    const l = make([DIRS.map((d): Beat => ({ kind: 'cut', dirs: [d], window: 3000 })), part('right')]);
    for (const hand of ['right', 'left'] as const) {
      const { out } = record(l, new Bot({ hand, seed: 5, skill: GOOD }), hand);
      const cuts = out.filter(s => s.cut); expect(cuts.length).toBe(9);
      for (const c of cuts) {
        const det = new CutDetector(); let seen = null;
        for (const s of [...out.filter(s => s.t >= c.cut!.onset - 1 && s.t <= c.t), { ...c, t: c.t + 33 }]) seen = det.push({ t: s.t, source: 'bands', confidence: 0.9, hilt: s.hilt, tip: s.tip, angle: s.angle, omega: 0, tipV: { x: 0, y: 0 }, flat: 1, hand: 'right', u: 1 }) ?? seen;
        expect(seen).not.toBeNull(); expect(directed(seen!.degrees, c.cut!.degrees)).toBeLessThan(15);
      }
      for (const [i, s] of out.entries()) {
        expect(Math.hypot(s.tip.x - s.hilt.x, s.tip.y - s.hilt.y)).toBeCloseTo(1.6, 5);
        expect(Math.hypot(s.hilt.x - (hand === 'right' ? 0.5 : -0.5), s.hilt.y)).toBeLessThan(1.7);
        if (i) expect(Math.hypot(s.tip.x - out[i - 1].tip.x, s.tip.y - out[i - 1].tip.y)).toBeLessThan(0.75);
      }
    }
  });
});

describe('checkLevel', () => {
  it('accepts a sane level', () => expect(checkLevel(full)).toEqual([]));
  it('names each problem', () => {
    const bad = make([[
      block(20, 900), block(0), block(0), block(0), { kind: 'say', who: 'enemy', text: { ro: 'x'.repeat(61), en: 'ok' }, ms: 1000 },
      { kind: 'block', attack: 'claw', line: 0, windup: 2000, turn: { line: 90, at: 0.7 } },
      { kind: 'hold', attack: 'claw', line: 0, windup: 1500, hold: 900, sweep: 90 }, { kind: 'cut', dirs: ['up', 'up'], window: 1000 },
    ]]);
    const p = checkLevel(bad).join('\n');
    for (const w of ['windup 900', 'guard 110', 'more than 3', '61 characters', '600 ms left', 'hold 900', '100 deg/s', 'window 1000', 'cannot be linked', 'must be 45..150', '2 plates']) expect(p).toContain(w);
    expect(checkLevel({ ...full, n: 1 }).length).toBe(0);
  });
});
