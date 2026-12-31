import { describe, expect, it } from 'vitest';
import { HERO } from '../frame.ts';
import type { ActInput, Part } from '../types.ts';
import { CLUMSY, GOOD, KID, PASSIVE, TitanBot, type TitanSkill } from './bot.ts';
import { play, type Report } from './measure.ts';
import { Titan } from './sim.ts';
import type { Item } from './threats.ts';
import { DIRECTOR, STORM, THREAT } from './tuning.ts';

const seeds = (n: number, from = 101) => Array.from({ length: n }, (_, i) => from + i), median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
const good = seeds(30).map(s => play(GOOD, s)), kid = seeds(30).map(s => play(KID, s)), clumsy = seeds(20).map(s => play(CLUMSY, s));
const strip = ({ events: _, ...r }: Report) => r;

describe('the whole way', () => {
  it('a good player: about 95 to 125 s, hardly a scratch', () => {
    for (const r of good) { expect(r.state).toBe('won'); expect(r.retries).toBe(0); expect(r.heartsLost).toBeLessThan(6); }
    const m = median(good.map(r => r.seconds)); expect(m).toBeGreaterThan(95); expect(m).toBeLessThan(125); expect(median(good.map(r => r.heartsLost))).toBeLessThanOrEqual(2);
  });
  it('a child: about 110 to 150 s, seldom from the start of a part again', () => {
    for (const r of kid) { expect(r.state).toBe('won'); expect(r.retries).toBeLessThanOrEqual(2); } const m = median(kid.map(r => r.seconds)); expect(m).toBeGreaterThan(110); expect(m).toBeLessThan(150);
    expect(kid.filter(r => r.retries === 0).length).toBeGreaterThan(22);
  });
  it('a clumsy one gets there, too', () => { for (const r of clumsy) { expect(r.state).toBe('won'); expect(r.seconds).toBeLessThan(260); } expect(median(clumsy.map(r => r.seconds))).toBeLessThan(215); });
  it('who does nothing loses within a minute, in every part', () => { for (const part of [0, 1, 2] as Part[]) for (const s of seeds(6)) { const r = play(PASSIVE, s, { retry: false, part }); expect(r.state).toBe('lost'); expect(r.seconds).toBeLessThan(60); } });
  it('one trick is no way: three lightnings whatever comes, only the shield, only running, only slashing', () => {
    const best = median(good.map(r => r.seconds));
    for (const only of ['raise', 'shield', 'run', 'slash'] as TitanSkill['only'][]) {
      const all = seeds(12).map(s => play({ ...GOOD, only }, s, { seconds: 420 })); expect(median(all.map(r => r.seconds)), only).toBeGreaterThan(best * 1.15); expect(median(all.map(r => r.heartsLost)), only).toBeGreaterThan(10); expect(all.filter(r => r.retries).length, only).toBeGreaterThan(10);
    }
  });
  it('more lightning is worth the wait, for who still heeds what is coming', () => { const t = (greed: [number, number]) => median(seeds(16).map(s => play({ ...GOOD, greed }, s).seconds)); expect(t([1, 1])).toBeLessThan(t([0, 0]) * 0.85); });
});

describe('the play in between', () => {
  it('never three seconds without something to do or to choose', () => { for (const r of [...good, ...kid]) expect(r.quiet).toBeLessThan(3); });
  it('everything comes, nothing too often; every means is used', () => {
    for (const r of [...good, ...kid]) { for (const id of ['zap', 'crate', 'wave', 'tail', 'flea']) expect(r.threats[id] ?? 0, id).toBeGreaterThan(0); expect(r.threats.fall).toBeGreaterThanOrEqual(4); expect(r.throws[0] + r.throws[1] + r.throws[2]).toBeGreaterThan(6); }
    for (const f of [(r: Report) => r.stolen, (r: Report) => r.triples, (r: Report) => r.cutOf.crate ?? 0, (r: Report) => r.cutOf.flea ?? 0, (r: Report) => r.reflected, (r: Report) => r.loadingHits]) expect(good.reduce((a, r) => a + f(r), 0) / good.length).toBeGreaterThan(0.9);
  });
  it('is warned long enough every time', () => { for (const r of [...good, ...clumsy]) for (const e of r.events) if (e.type === 'warn') expect(e.seconds).toBeGreaterThanOrEqual(THREAT.least); });
  it('at most nine jumps and nine squats asked for within a minute', () => {
    for (const r of [...good, ...kid]) for (const ids of [['wave', 'crate'], ['tail']]) { const at = r.events.filter(e => e.type === 'warn' && ids.includes(e.threat)).map(e => e.at); for (let i = 0; i + DIRECTOR.effort < at.length; i++) expect(at[i + DIRECTOR.effort] - at[i]).toBeGreaterThan(56); }
  });
  it('fair: answers never get in each other’s way, the tail comes on a level floor, there is always soon a safe moment for the sword', () => {
    let long = 0, moments = 0;
    for (const seed of seeds(10)) for (const skill of [GOOD, KID]) {
      const f = new Titan({ seed, hand: 'left' }), bot = new TitanBot({ seed, skill }); let now = 1e6, safeAt = 0; f.start(now);
      const lands: { kind: string; at: number }[] = [], t = f.threats as unknown as { touch(q: Item): void }, touch = t.touch.bind(f.threats);
      t.touch = q => { if (!q.dx) lands.push({ kind: q.v.kind, at: f.time }); if (q.v.kind === 'tail') expect(Math.abs(f.tilt.now)).toBeLessThan(0.05); touch(q); };
      let from = -1;
      while (f.view.state !== 'won' && now < 1e6 + 4e5) {
        now += 1000 / 60; for (const i of bot.poll(now, f.view)) f.push(i); f.tick(now); f.drain(); if (f.view.state === 'lost') f.retry(now);
        if (!f.open) { safeAt = f.time; from = -1; continue; }
        // Safe: nothing touches him within a second.
        if (f.threats.soonest > 1) { if (from < 0) from = f.time; safeAt = f.time; } else { if (from >= 0) { moments++; if (f.time - from > STORM.at[2] - 0.6) long++; } from = -1; }
        expect(f.time - safeAt, `${seed}`).toBeLessThan(5.5);
      }
      for (let i = 1; i < lands.length; i++) {
        const gap = lands[i].at - lands[i - 1].at; expect(gap, `${seed} ${lands[i - 1].kind} ${lands[i].kind}`).toBeGreaterThan(0.6); if (i > 1) expect(lands[i].at - lands[i - 2].at).toBeGreaterThan(1.5);
        if (lands[i].kind === 'tail' && (lands[i - 1].kind === 'wave' || lands[i - 1].kind === 'crate')) expect(gap).toBeGreaterThan(HERO.airtime + 0.2);
      }
    }
    // Long enough for three: often, not always.
    expect(long / moments).toBeGreaterThan(0.25); expect(long / moments).toBeLessThan(0.85);
  });
  it('is repeatable, hardly depends on the picture rate, and can be played with keys; the bot is an ActInput', () => {
    expect(strip(play(KID, 7))).toEqual(strip(play(KID, 7))); for (const o of [{ fps: 30 }, { fps: 144 }, { camera: false }]) expect(play(GOOD, 7, o).state).toBe('won'); const input: ActInput = new TitanBot({ seed: 1 }); expect(input.kind).toBe('bot');
  });
});
