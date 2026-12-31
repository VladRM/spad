import { describe, expect, it } from 'vitest';
import { CascadeBot, GOOD, KID, SLOW, type CascadeSkill } from './bot.ts';
import { cast, lay, lineOf } from './sim/course.ts';
import { Cascade } from './sim.ts';
import { tempo } from './tuning.ts';
import { WIDE, type CascadeEvent, type CascadeOptions, type Intent } from './types.ts';

function play(o: CascadeOptions, skill: CascadeSkill, retries = 1, most = 400) {
  const g = new Cascade(o), b = new CascadeBot({ seed: o.seed, skill, body: o.body }), all: (CascadeEvent & { at: number })[] = [], parts = [0, 0, 0]; let now = 1e6, idle = 0, longest = 0; g.start(now);
  for (let s = 0; s < most; s += 1 / 60) {
    now += 1000 / 60; for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); const v = g.view, got = g.drain(); for (const e of got) all.push({ ...e, at: s }); if (v.state === 'play') parts[v.part] += 1 / 60; idle = got.some((e) => e.type === 'line' || e.type === 'warn' || e.type === 'enter' || e.type === 'part' || e.type === 'clang') || v.scene ? 0 : idle + 1 / 60; longest = Math.max(longest, idle);
    if (!Number.isFinite(v.hero.y + v.hero.x + v.crab.y + v.crab.x) || Math.abs(v.hero.x) > WIDE) throw new Error(`lost his place at ${s}`);
    if (v.state === 'won') break; if (v.state === 'lost') { if (v.stats.retries >= retries) break; g.retry(now); }
  }
  return { g, v: g.view, s: g.view.stats, all, parts, longest };
}
const seeds = Array.from({ length: 10 }, (_, i) => i + 1), stroke = (degrees: number, t = 0): Intent => ({ t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: { degrees, power: 0.7, ago: 0 }, sword: null, trouble: null });
const report = (name: string, r: ReturnType<typeof play>[]) => { if (import.meta.env.VITE_SAY) console.log(name, r.map((x) => `${x.v.state[0]}${x.v.part} ${Math.round(x.s.seconds)}s(${x.parts.map(Math.round).join('/')}) ♥-${x.s.heartsLost} r${x.s.retries} *${x.s.stars} ${x.s.sparks}/${x.s.sparksOf} w${x.s.wheels}/${x.s.wheelsOf} b${x.s.bumps} k${x.s.bonks} row${x.s.bestRow} n${x.s.lines} i${x.longest.toFixed(1)}`).join('\n   ')); };

describe('the line', () => {
  it('has two ends and keeps its angle', () => { expect(lineOf(-150)).toBe(30); expect(lineOf(30)).toBe(30); expect(lineOf(135)).toBe(-45); expect(lineOf(-90)).toBe(90); expect(lineOf(180)).toBe(0); });
  it('is a ramp at once, at its true angle, and he runs up it', () => {
    const g = new Cascade({ seed: 1 }); g.start(1000); g.push(stroke(35)); g.tick(1016); const l = g.view.lines[0]; expect(l.kind).toBe('ramp'); expect(Math.atan2(l.y1 - l.y0, l.x1 - l.x0) * 180 / Math.PI).toBeCloseTo(35, 3); expect(g.view.hero.act).toBe('run');
    for (let t = 1032; t < 1500; t += 16) g.tick(t); expect(g.view.hero.y).toBeGreaterThan(1.6); expect(g.view.hero.x).toBeGreaterThan(2);
  });
  it('drawn while he runs lies ready at the end and is taken without a stop', () => {
    const g = new Cascade({ seed: 1 }); g.start(1000); g.push(stroke(43)); g.tick(1016); g.tick(1150); g.push(stroke(-43)); g.tick(1166); expect(g.view.lines.some((l) => l.next)).toBe(true); const seen = new Set<string>(); for (let t = 1182; t < 1900; t += 16) { g.tick(t); seen.add(g.view.hero.act); if (g.view.hero.dir < 0) break; } expect(g.view.hero.dir).toBe(-1); expect(seen.has('air')).toBe(false);
  });
  it('stops at the cliff', () => { expect(cast(4, 0, 30, 3.2, []).hit).toBe('x'); expect(cast(0, 0, 30, 3.2, []).hit).toBe(null); expect(cast(1.4, 0, 90, 5, [{ id: 1, x0: 1, x1: 2, y0: 4, y1: 9 }]).hit).toBe('y'); });
  it('flat: he hangs under it and a log rolls off it', () => {
    const g = new Cascade({ seed: 2, part: 1 }); let now = 1000, t = 0; g.start(now); const all: CascadeEvent[] = []; let under = false;
    for (; t < 1200; t++) { now += 16; const v = g.view, d = v.drops[0]; if (d && d.state === 'fall' && !under) { g.push(stroke(3)); under = true; } else if (!d && ['air', 'slip'].includes(v.hero.act) && !under) g.push(stroke(v.hero.x > 0 ? -45 : 45)); g.tick(now); all.push(...g.drain()); if (all.some((e) => e.type === 'block' || e.type === 'bump')) break; }
    expect(all.some((e) => e.type === 'block')).toBe(true); expect(all.some((e) => e.type === 'bump')).toBe(false);
  });
});
describe('the course', () => {
  it('is the same for the same seed and stays between the cliffs', () => { for (const s of seeds) { const a = lay(s, tempo(false)); expect(lay(s, tempo(false))).toEqual(a); for (const q of a.sparks) expect(Math.abs(q.x)).toBeLessThan(WIDE - 0.4); expect(a.wheels.length).toBe(11); } });
});
describe('players', () => {
  it('a good one gets to the end', () => { const r = seeds.map((seed) => play({ seed }, GOOD, 0)); report('good', r); expect(r.filter((x) => x.v.state === 'won').length).toBe(10); expect(r.filter((x) => x.s.stars === 3).length).toBeGreaterThan(5); });
  it('a good one with his body, too', () => { const r = seeds.map((seed) => play({ seed, body: true }, GOOD, 0)); report('good body', r); expect(r.filter((x) => x.v.state === 'won').length).toBeGreaterThan(8); });
  it('a child needs one more try at most', () => { const r = seeds.map((seed) => play({ seed, body: true }, KID)); report('kid body', r); expect(r.filter((x) => x.v.state === 'won').length).toBe(10); const k = seeds.map((seed) => play({ seed }, KID)); report('kid keys', k); expect(k.filter((x) => x.v.state === 'won').length).toBe(10); });
  it('a slow one gets there with some tries', () => { const r = seeds.map((seed) => play({ seed, body: true }, SLOW, 3, 700)); report('slow body', r); expect(r.filter((x) => x.v.state === 'won').length).toBeGreaterThan(8); });
  it('who does nothing loses, in every part, and the game goes on', () => { for (const part of [0, 1, 2] as const) { const r = play({ seed: 3, part }, { ...GOOD, only: 'nothing' }, 0); expect(r.v.state).toBe('lost'); r.g.retry(9e9); expect(r.v.state).toBe('play'); expect(r.v.hero.hearts).toBe(4); } });
  it('who only waves about does not get the best', () => { const r = seeds.map((seed) => play({ seed }, { ...GOOD, only: 'random' }, 5)); report('random', r); expect(r.every((x) => x.v.state !== 'won' || x.s.stars < 3)).toBe(true); });
});
