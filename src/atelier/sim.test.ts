import { describe, expect, it } from 'vitest';
import { AtelierBot, GOOD, KID, SLOW, type AtelierSkill } from './bot.ts';
import { Atelier, between, kept, shape } from './sim.ts';
import { KEEP, WORK } from './tuning.ts';
import type { AtelierEvent, AtelierOptions, AtelierView, Move } from './types.ts';

const none = (t: number): Move => ({ t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null });
const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);
/** Plays to the end; a loss is tried again at most `tries` times. */
function play(o: AtelierOptions, skill: AtelierSkill, tries = 0, most = 600) {
  const g = new Atelier(o), b = new AtelierBot({ seed: o.seed, skill, body: o.body }), t0 = 1e6; let now = t0, lost = 0; g.start(now);
  while (now - t0 < most * 1000) { now += 1000 / 60; for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); if (g.view.state === 'won') break; if (g.view.state === 'lost') { if (++lost > tries) break; now += 1500; g.retry(now); } }
  return { v: g.view, lost, seconds: (now - t0) / 1000 };
}
/** Runs until `until`, with moves made by hand. */
function run(g: Atelier, from: number, until: (v: AtelierView) => boolean, act?: (now: number) => Move) { const events: AtelierEvent[] = []; let now = from; for (let i = 0; i < 60 * 120 && !until(g.view); i++) { now += 1000 / 60; g.push(act?.(now) ?? none(now)); g.tick(now); events.push(...g.drain()); } return { now, events }; }
const slash = (t: number, degrees: number, plain = false): Move => ({ ...none(t), slash: { degrees, power: 0.6, ago: 0 }, plain });
const floating = (v: AtelierView) => v.blocks.some((b) => b.state === 'float'), struck = (v: AtelierView) => v.hero.act === 'slash';

describe('lines', () => {
  it('have two ends', () => { expect(between(10, 190)).toBe(0); expect(between(-170, 5)).toBe(5); expect(between(85, -85)).toBe(-10); });
  it('leave a small, honest trace on the robot', () => { expect(Math.abs(kept(45))).toBeLessThanOrEqual(KEEP.turn); expect(Math.abs(kept(35))).toBeGreaterThan(Math.abs(kept(20))); expect(shape([0, 0])).toEqual({ turn: 0, short: 0 }); expect(shape([30, -30]).short).toBeGreaterThan(0.05); });
  it('cut clean when near, crooked when further, slip when wrong', () => {
    for (const [off, want] of [[9, 0], [-12, 0], [25, 25], [-38, -38], [60, null]] as const) {
      const g = new Atelier({ seed: 1 }); g.start(0); const { now } = run(g, 0, floating), e = run(g, now, struck, (t) => slash(t, 180 + off)).events, cut = e.find((x) => x.type === 'cut');
      if (want === null) { expect(cut).toBeUndefined(); expect(e.some((x) => x.type === 'slip')).toBe(true); expect(g.view.blocks[0]!.state).toBe('float'); } else { expect(cut).toMatchObject({ clean: want === 0 }); expect((cut as { err: number }).err).toBeCloseTo(want); }
    }
  });
  it('a click without a direction cuts, but visibly beside the line', () => {
    const g = new Atelier({ seed: 3 }); g.start(0); const { now } = run(g, 0, floating), e = run(g, now, struck, (t) => slash(t, -150, true)).events.find((x) => x.type === 'cut'); expect(e).toMatchObject({ clean: false }); expect(Math.abs((e as { err: number }).err)).toBeGreaterThan(20);
  });
  it('turn with their block', () => { const g = new Atelier({ seed: 1, part: 1 }); g.start(0); const { now } = run(g, 0, floating), t = g.view.blocks[0]!.turn; run(g, now, () => g.view.blocks[0]!.turn > t + 8); expect(g.view.blocks[0]!.turn).toBeGreaterThan(t + 8); });
});

describe('the helper on the hook', () => {
  it('is struck by whoever does not wait', () => {
    const g = new Atelier({ seed: 1, part: 1 }); g.start(0); const { now } = run(g, 0, (v) => !!v.passer && v.passer.k > 0.48); expect(g.view.blocks[0]!.covered).toBe(true);
    const e = run(g, now, struck, (t) => slash(t, 0)).events; expect(e.some((x) => x.type === 'oops')).toBe(true); expect(e.some((x) => x.type === 'cut')).toBe(false); expect(g.view.stats.oops).toBe(1);
  });
});

describe('players', () => {
  it('a good one wins at once and gets three stars', () => { for (const seed of SEEDS) for (const body of [false, true]) { const r = play({ seed, body }, GOOD); expect(r.v.state, `seed ${seed}`).toBe('won'); expect(r.v.stats.stars).toBe(3); expect(r.v.stats.clean / r.v.stats.lines).toBeGreaterThan(0.85); expect(Object.values(r.v.robot.pieces).every((p) => p.on)).toBe(true); } });
  it('a child with his body wins with at most one new try', () => { for (const seed of SEEDS) { const r = play({ seed, body: true }, KID, 1); expect(r.v.state, `seed ${seed}`).toBe('won'); } });
  it('a slow one wins with at most two', () => { for (const seed of SEEDS) { const r = play({ seed, body: true }, SLOW, 2); expect(r.v.state, `seed ${seed}`).toBe('won'); } });
  it('on the keys, too, a child needs one new try at most and a slow one gets to the end', () => { for (const seed of SEEDS) { expect(play({ seed }, KID, 1).v.state, `kid ${seed}`).toBe('won'); expect(play({ seed }, SLOW, 4).v.state, `slow ${seed}`).toBe('won'); } });
  it('who does nothing sees the robot built and loses only in the game', () => {
    for (const body of [false, true]) { const r = play({ seed: 2, body }, { ...GOOD, only: 'nothing' }); expect(r.v.part).toBe(2); expect(r.v.state).toBe('lost'); expect(r.v.stats.helped).toBe([...WORK[0], ...WORK[1]].reduce((n, b) => n + b.lines.length, 0)); expect(r.v.stats.stars).toBeLessThan(3); }
  });
  it('who strikes at random does not get the best result', () => { for (const seed of SEEDS) { const r = play({ seed }, { ...GOOD, only: 'random', every: [220, 300] }, 9); expect(r.v.stats.stars, `seed ${seed}`).toBeLessThan(3); expect(r.v.stats.clean / r.v.stats.lines).toBeLessThan(0.75); } });
  it('is never left without something for long', () => {
    for (const seed of [1, 2, 3]) {
      const g = new Atelier({ seed }), b = new AtelierBot({ seed }); let now = 0, empty = 0, worst = 0; g.start(0);
      while (g.view.state === 'play' && now < 3e5) { now += 1000 / 60; for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); const v = g.view, busy = v.blocks.some((x) => x.state !== 'done') || v.things.some((t) => t.state === 'fly') || v.scene === 'spark' || v.scene === 'light'; empty = busy ? 0 : empty + 1 / 60; worst = Math.max(worst, empty); }
      expect(worst).toBeLessThan(3.6);
    }
  });
  it('the same seed gives the same game', () => { const a = play({ seed: 5 }, KID, 3), b = play({ seed: 5 }, KID, 3); expect(a.v.stats).toEqual(b.v.stats); });
});

describe('the life', () => {
  it('a new try keeps the robot and gives the hearts back', () => { const g = new Atelier({ seed: 1, part: 2 }); g.start(0); const { now } = run(g, 0, (v) => v.state === 'lost'); expect(g.view.state).toBe('lost'); g.retry(now); expect(g.view).toMatchObject({ state: 'play', part: 2 }); expect(g.view.hero.hearts).toBe(5); expect(g.view.robot.pieces.head.on).toBe(true); });
  it('stands still in a pause', () => { const g = new Atelier({ seed: 1 }); g.start(0); const { now } = run(g, 0, floating); g.pause(now, 'user'); const t = g.view.time; g.tick(now + 5000); g.resume(now + 5000); g.tick(now + 5008.4); expect(g.view.time - t).toBeLessThan(0.05); });
  it('the last scene cannot be missed', () => { const g = new Atelier({ seed: 1, part: 2 }), b = new AtelierBot({ seed: 1 }); let now = 0; g.start(0); while (g.view.scene !== 'spark' && now < 2e5) { now += 16; for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); } run(g, now, (v) => v.state === 'won'); expect(g.view.state).toBe('won'); });
  it('ends after one part when asked to', () => { const r = play({ seed: 1, part: 0, only: true }, GOOD); expect(r.v.state).toBe('won'); expect(r.v.part).toBe(0); });
});
