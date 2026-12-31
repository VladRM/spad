import { describe, expect, it } from 'vitest';
import { BridgeBot, GOOD, KID, SLOW, type BridgeSkill } from './bot.ts';
import { Bridge, lay } from './sim.ts';
import { BODY, CLEAR, COURSE, KEYS } from './tuning.ts';
import type { BridgeEvent, BridgeOptions, Part } from './types.ts';

function play(o: BridgeOptions, skill: BridgeSkill, tries = 0, most = 240) {
  const g = new Bridge(o), b = new BridgeBot({ seed: o.seed, skill, body: o.body }), all: (BridgeEvent & { t: number })[] = []; let now = 1e6; g.start(now); const begin = now; let left = tries;
  while (now - begin < most * 1000) { now += 1000 / 60; for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); for (const e of g.drain()) all.push({ ...e, t: (now - begin) / 1000 }); if (g.view.state === 'won') break; if (g.view.state === 'lost') { if (left-- <= 0) break; b.stop(); g.retry(now); } }
  return { v: g.view, all, seconds: (now - begin) / 1000, count: b.count };
}
const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe('the way to the gate', () => {
  it('leaves room round every leap and between two demands', () => {
    for (const [T, body] of [[KEYS, false], [BODY, true]] as const) {
      const w = lay(T, 3, body), at = [...w.items.map((i) => i.at), ...w.torches.map((t) => t.at)].sort((a, b) => a - b);
      w.gaps.forEach((g, i) => { const before = at.filter((z) => z < g.ring).at(-1)!, after = at.find((z) => z > g.land); expect((g.ring - before) / T.speed).toBeGreaterThanOrEqual(CLEAR.before - 0.3); if (after) expect((after - g.land) / T.speed).toBeGreaterThanOrEqual(CLEAR.after); if (i) expect(g.land - g.ring).toBeGreaterThan(w.gaps[i - 1]!.land - w.gaps[i - 1]!.ring); });
      if (body) for (let i = 1; i < at.length; i++) expect((at[i]! - at[i - 1]!) / (T.speed * 1.2)).toBeGreaterThan(1.24); // even at the steepest
    }
    for (const p of [0, 1, 2] as Part[]) expect(COURSE[p].length).toBeGreaterThan(5);
  });
  it.each([['keys', false, 66, 84], ['body', true, 74, 96]] as const)('good player, %s: to the gate with all three leaps', (_n, body, lo, hi) => {
    const times: number[] = []; for (const seed of seeds(12)) { const r = play({ seed, body }, GOOD); expect(r.v.state).toBe('won'); expect(r.v.stats.leaps).toBe(3); expect(r.v.hero.z).toBeCloseTo(r.v.gaps[2]!.land, 3); expect(r.all.filter((e) => e.type === 'arrive')).toHaveLength(1); times.push(r.seconds); }
    const mean = times.reduce((a, b) => a + b, 0) / times.length; console.log(_n, 'seconds', mean.toFixed(1)); expect(mean).toBeGreaterThan(lo); expect(mean).toBeLessThan(hi);
  });
  it('children and slow ones arrive, too', () => {
    for (const [name, skill, body] of [['kid keys', KID, false], ['kid body', KID, true], ['slow body', SLOW, true]] as const) { let first = 0, hearts = 0, back = 0; for (const seed of seeds(20)) { const r = play({ seed, body }, skill, 6, 500); expect(r.v.state).toBe('won'); if (!r.v.stats.retries) first++; hearts += r.v.stats.heartsLost; back += r.v.stats.returned; } console.log(name, `${first}/20 at once, hearts ${hearts / 20}, torches back ${back / 40}`); expect(first).toBeGreaterThan(9); }
  });
  it('only the shield stops the torch; the sword alone or nothing loses', () => {
    const sword = play({ seed: 2 }, { ...GOOD, only: 'slash' }, 0, 120); expect(sword.all.some((e) => e.type === 'reflect' || e.type === 'stop')).toBe(false); expect(sword.v.state).toBe('lost');
    const held = play({ seed: 2, part: 0 }, { ...GOOD, only: 'shield' }, 0, 60); expect(held.v.stats.returned).toBe(0);
  });
  it('a leap without a crouch hangs, climbs, costs no heart, and still arrives', () => {
    const r = play({ seed: 4, part: 2 }, { ...GOOD, straight: 1 }); expect(r.v.state).toBe('won'); expect(r.v.stats.leaps).toBe(0); expect(r.all.some((e) => e.type === 'climb')).toBe(true); expect(r.v.hero.z).toBeCloseTo(r.v.gaps[2]!.land, 1);
  });
  it('waits at the ring for ever, and says so', () => {
    const g = new Bridge({ seed: 1, part: 2 }); (g as unknown as { hurt(): void }).hurt = () => {}; let now = 0; g.start(0); for (let i = 0; i < 60 * 40; i++) g.tick(now += 1000 / 60); expect(g.view.leap.phase).toBe('near'); expect(g.view.hint).toBe('charge');
  });
  it('is the same with the same seed; ends after a part when asked; pause holds everything', () => {
    const a = play({ seed: 7 }, KID, 6, 400), b = play({ seed: 7 }, KID, 6, 400); expect(a.v.stats).toEqual(b.v.stats); const c = play({ seed: 7, part: 1, only: true }, GOOD); expect(c.v.state).toBe('won'); expect(c.v.part).toBe(1);
    const g = new Bridge({ seed: 1 }); g.start(0); g.tick(500); g.pause(500, 'user'); const z = g.view.hero.z; g.tick(3000); expect(g.view.hero.z).toBe(z); g.resume(3000); g.tick(3200); expect(g.view.hero.z).toBeGreaterThan(z);
  });
});
