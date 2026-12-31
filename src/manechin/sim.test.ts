import { describe, expect, it } from 'vitest';
import { DummyBot, GOOD, KID, SLOW, WEAK, type DummySkill } from './bot.ts';
import { Dummy } from './sim.ts';
import { COURSE, CRACKS } from './tuning.ts';
import type { DummyEvent, Intent } from './types.ts';

const none = (t: number): Intent => ({ t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null });
type E = DummyEvent & { at: number };
function play(skill: DummySkill, seed: number, body = false, o: { part?: 0 | 1 | 2; only?: boolean } = {}, limit = 400) {
  const d = new Dummy({ seed, body, ...o }), b = new DummyBot({ seed, skill, body }), all: E[] = []; let t = 1e6; d.start(t); const from = t;
  while (d.view.state !== 'won' && t - from < limit * 1000) { t += 1000 / 60; for (const i of b.poll(t, d.view)) d.push(i); d.tick(t); for (const e of d.drain()) all.push({ ...e, at: t - from }); if (d.view.state === 'lost') { t += 1500; d.retry(t); } }
  return { d, all, seconds: (t - from) / 1000 };
}
/** Runs with a hand: `f` says what the player does at this instant. */
function by(f: (d: Dummy, t: number) => Partial<Intent>, o: ConstructorParameters<typeof Dummy>[0], seconds: number) {
  const d = new Dummy(o), all: E[] = []; let t = 1e6; d.start(t); for (let n = 0; n < seconds * 60; n++) { t += 1000 / 60; d.push({ ...none(t), ...f(d, t) }); d.tick(t); for (const e of d.drain()) all.push({ ...e, at: t - 1e6 }); if (d.view.state !== 'play') break; } return { d, all };
}

describe('the dummy that ran wild', () => {
  it('a good player reaches the end, alone or with a body, and every arm is gone', () => {
    for (const body of [false, true]) for (let s = 1; s <= 6; s++) { const r = play(GOOD, s, body); expect(r.d.view.state).toBe('won'); expect(r.d.view.arms.every((a) => a.act === 'gone')).toBe(true); expect(r.d.view.stats.retries).toBe(0); }
  });
  it('children and slow players get to the end, too', () => { for (const k of [KID, SLOW, WEAK]) for (const body of [false, true]) for (let s = 1; s <= 8; s++) expect(play(k, s, body).d.view.state).toBe('won'); });
  it('is easy enough for a first level: with a body slow players win at once and hardly get hurt', () => {
    for (const [k, wins, hurt] of [[KID, 0.98, 0.7], [SLOW, 0.9, 1.5], [WEAK, 0.7, 9]] as const) { let won = 0, lost = 0; for (let s = 1; s <= 40; s++) { const { stats } = play(k, s, true).d.view; if (!stats.retries) won++; lost += stats.heartsLost; } expect(won / 40).toBeGreaterThanOrEqual(wins); expect(lost / 40).toBeLessThanOrEqual(hurt); }
  });
  it('asks one thing at a time: only the very last link has two', () => { const all = ([0, 1, 2] as const).flatMap((p) => COURSE[p]); expect(all.slice(0, -1).every((l) => l.asks.length === 1)).toBe(true); expect(all.at(-1)!.asks).toHaveLength(2); expect(COURSE[0].every((l) => l.asks[0] === 'low')).toBe(true); });
  it('leaves a body at least 1.5 s between two moves, and shows each at least 2.3 s before, a new one 3 s', () => {
    for (let s = 1; s <= 6; s++) { const { all } = play(GOOD, s, true), met = new Set<string>(); for (const e of all) if (e.type === 'warn' && !met.has(e.ask)) { met.add(e.ask); expect(e.seconds).toBeGreaterThan(2.98); } let last = -1e9; for (const e of all) { if (e.type === 'pass') { expect(e.at - last).toBeGreaterThan(1490); last = e.at; } if (e.type === 'warn') expect(e.seconds).toBeGreaterThan(2.28); } }
  });
  it('shows every arm at least 1.7 s before on the keys', () => { const { all } = play(GOOD, 3); for (const e of all) if (e.type === 'warn') expect(e.seconds).toBeGreaterThan(1.68); });
  it('the first arm waits for the player, however long he takes, and passes under him when he jumps', () => {
    const idle = by(() => ({}), { seed: 1, body: true }, 40); expect(idle.all.some((e) => e.type === 'pass' || e.type === 'hurt')).toBe(false); expect(idle.d.view.waiting).toBe(true); expect(idle.d.view.hint).toBe('jump');
    let done = false; const late = by((d, t) => { if (t > 1e6 + 20000 && !done) { done = true; return { jump: { ago: 0 } }; } void d; return {}; }, { seed: 1, body: true }, 22); expect(late.all.find((e) => e.type === 'evade')).toBeTruthy(); expect(late.d.view.stats.heartsLost).toBe(0);
  });
  it('whoever answers early does not wait, but two touches never come closer than 1.3 s', () => {
    let had = ''; const { all, d } = by((d, t) => { const a = d.view.arms.find((x) => x.act === 'warn'), p = d.view.piston.act === 'warn', key = a ? `${a.id}${a.ask}` : p ? 'p' : ''; void t; if (d.view.chance) return { slash: { degrees: 0, power: 0.5, ago: 0 } }; if (key === had) return { duck: a?.ask === 'high' }; had = key; return a?.ask === 'low' ? { jump: { ago: 0 } } : a ? { duck: true } : p ? { dash: { dir: 1, ago: 0 } } : {}; }, { seed: 3 }, 90);
    expect(d.view.state).toBe('won'); expect(d.view.stats.heartsLost).toBe(0); let last = -1e9; for (const e of all) if (e.type === 'pass') { expect(e.at - last).toBeGreaterThan(1290); last = e.at; }
  });
  it('who keeps making the wrong move loses, and may go on exactly where he fell', () => {
    // whoever is on the wrong foot whenever time does not wait: here the patience is worn out by hand
    const d = new Dummy({ seed: 1, part: 1 }), all: DummyEvent[] = []; let t = 1e6; d.start(t); (d as unknown as { patience: () => number }).patience = () => 1;
    for (let n = 0; n < 60 * 60 && d.view.state === 'play'; n++) { d.push(none(t += 1000 / 60)); d.tick(t); all.push(...d.drain()); } expect(d.view.state).toBe('lost'); expect(all.filter((e) => e.type === 'hurt')).toHaveLength(5); d.retry(t += 2000); expect(d.view.state).toBe('play'); expect(d.view.hero.hearts).toBe(5); expect(d.view.part).toBe(1);
  });
  it('mistakes in the first part cost nothing', () => {
    const d = new Dummy({ seed: 1 }); let t = 1e6; d.start(t); (d as unknown as { patience: () => number }).patience = () => 1; let pushed = 0; for (let n = 0; n < 40 * 60; n++) { d.push(none(t += 1000 / 60)); d.tick(t); for (const e of d.drain()) if (e.type === 'hurt') { pushed++; expect(e.cost).toBe(false); } } expect(pushed).toBeGreaterThan(3); expect(d.view.hero.hearts).toBe(5);
  });
  it('the wrong move does not help: only a jump clears the arm on the floor', () => { const { all } = by((d) => ({ duck: d.view.arms.some((a) => a.act === 'warn' || a.act === 'sweep') }), { seed: 1 }, 6); expect(all.some((e) => e.type === 'evade')).toBe(false); });
  it('who never strikes gets on all the same: the piece comes off by itself', () => {
    let hop = -1e9; const { all } = by((d, t) => { const a = d.view.arms.find((x) => x.act === 'warn' || x.act === 'sweep'); if (a?.ask === 'low' && a.left < 0.6 && a.left > 0 && t - hop > 800) { hop = t; return { jump: { ago: 0 } }; } return { duck: a?.ask === 'high' && a.left < 0.6 }; }, { seed: 2, part: 0, only: true }, 70);
    expect(all.some((e) => e.type === 'won')).toBe(true); expect(all.filter((e) => e.type === 'tear').every((e) => e.type === 'tear' && e.by === 'self')).toBe(true);
  });
  it('the last part ends without a blow, and sooner with them', () => {
    const { all, d } = play({ ...GOOD, forget: 0, wrong: 0, miss: 0 }, 2, false, { part: 2 }); expect(all.filter((e) => e.type === 'crack')).toHaveLength(CRACKS); expect(d.view.scene).toBe('friend');
  });
  it('a pause takes back what was on its way', () => {
    const d = new Dummy({ seed: 1 }); let t = 1e6; d.start(t); while (!d.view.arms.some((a) => a.act === 'warn')) d.tick(t += 16); d.pause(t, 'user'); d.tick(t += 5000); expect(d.view.state).toBe('paused'); d.resume(t); d.drain(); for (let n = 0; n < 60; n++) d.tick(t += 16); expect(d.drain().some((e) => e.type === 'hurt')).toBe(false);
  });
  it('blows of every direction count', () => {
    for (const degrees of [0, 90, 180, -90, -45]) { let hop = -1e9; const { all } = by((d, t) => { const a = d.view.arms.find((x) => x.act === 'warn' || x.act === 'sweep'); if (d.view.chance) return { slash: { degrees, power: 0.5, ago: 0 } }; if (a && a.left < 0.6 && a.left > 0 && t - hop > 800) { hop = t; return { jump: { ago: 0 } }; } return {}; }, { seed: 1 }, 9); expect(all.some((e) => e.type === 'tear')).toBe(true); }
  });
});
