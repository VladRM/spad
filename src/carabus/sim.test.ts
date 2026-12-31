import { describe, expect, it } from 'vitest';
import { BeetleBot, GOOD, KID, SLOW, type BeetleSkill } from './bot.ts';
import { Beetle } from './sim.ts';
import { CRACKS } from './tuning.ts';
import { PIECES, type BeetleEvent, type Intent } from './types.ts';

const none = (t: number): Intent => ({ t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null });
type E = BeetleEvent & { at: number };
function play(skill: BeetleSkill, seed: number, body = false, o: { round?: 0 | 1 | 2; only?: boolean } = {}, limit = 400) {
  const d = new Beetle({ seed, body, ...o }), b = new BeetleBot({ seed, skill, body }), all: E[] = []; let t = 1e6; d.start(t); const from = t;
  while (d.view.state !== 'won' && t - from < limit * 1000) { t += 1000 / 60; for (const i of b.poll(t, d.view)) d.push(i); d.tick(t); for (const e of d.drain()) all.push({ ...e, at: t - from }); if (d.view.state === 'lost') { t += 1500; d.retry(t); } }
  return { d, all, seconds: (t - from) / 1000 };
}
/** Runs with a hand: `f` says what the player does at this instant. */
function by(f: (d: Beetle, t: number) => Partial<Intent>, o: ConstructorParameters<typeof Beetle>[0], seconds: number) {
  const d = new Beetle(o), all: E[] = []; let t = 1e6; d.start(t); for (let n = 0; n < seconds * 60; n++) { t += 1000 / 60; d.push({ ...none(t), ...f(d, t) }); d.tick(t); for (const e of d.drain()) all.push({ ...e, at: t - 1e6 }); if (d.view.state !== 'play') break; } return { d, all };
}
/** Always answers rightly; strikes when `hit`. `early`: raises the shield as soon as the stone is shown. */
const dodge = (o: { hit?: boolean; early?: boolean } = {}) => { let last = -1e9, blow = -1e9; return (d: Beetle, t: number): Partial<Intent> => { const b = d.view.beetle, on = b.act === 'warn' || b.act === 'strike' || b.act === 'charge', near = on && b.left > 0 && b.left < 0.3, once = near && t - last > 800; if (once && (b.ask === 'low' || b.ask === 'charge')) { last = t; return b.ask === 'low' ? { jump: { ago: 0 } } : { dash: { dir: 1, ago: 0 } }; } if (o.hit && d.view.chance && t - blow > 350) { blow = t; return { slash: { degrees: -40, power: 0.5, ago: 0 } }; } return { duck: near && b.ask === 'high', shield: on && b.ask === 'stone' && b.left < (o.early ? 1.4 : 0.35) }; }; };

describe('the stubborn beetle', () => {
  it('a good player reaches the end, alone or with a body, and no armour is left', () => {
    for (const body of [false, true]) for (let s = 1; s <= 8; s++) { const r = play(GOOD, s, body); expect(r.d.view.state).toBe('won'); expect(r.d.view.beetle.off).toBe(PIECES.length); expect(r.d.view.gate.open).toBe(true); expect(r.d.view.stats.retries).toBe(0); }
  });
  it('children and slow players get to the end, too', () => { for (const k of [KID, SLOW]) for (const body of [false, true]) for (let s = 1; s <= 8; s++) expect(play(k, s, body).d.view.state).toBe('won'); });
  it('leaves a body at least 1.5 s between two moves, and shows each at least 1.3 s before', () => {
    for (let s = 1; s <= 8; s++) { const { all } = play(GOOD, s, true); let last = -1e9; for (const e of all) { if (e.type === 'pass') { expect(e.at - last).toBeGreaterThan(1500); last = e.at; } if (e.type === 'warn') expect(e.seconds).toBeGreaterThanOrEqual(1.3); } }
  });
  it('shows everything at least 0.95 s before on the keys', () => { const { all } = play(GOOD, 3); for (const e of all) if (e.type === 'warn') expect(e.seconds).toBeGreaterThanOrEqual(0.95); });
  it('who does nothing is hurt, loses, and may go on where he fell', () => {
    const { d, all } = by(() => ({}), { seed: 1 }, 60); expect(d.view.state).toBe('lost'); expect(all.filter((e) => e.type === 'hurt')).toHaveLength(5); d.retry(1e6 + 70000); expect(d.view.state).toBe('play'); expect(d.view.hero.hearts).toBe(5);
  });
  it('a stone goes back only with a shield raised in time; too early it is only stopped, and the third time he is forgiven', () => {
    const good = by(dodge({ hit: true }), { seed: 1, round: 0, only: true }, 40), early = by(dodge({ hit: true, early: true }), { seed: 1, round: 0, only: true }, 60); expect(good.all.some((e) => e.type === 'reflect')).toBe(true); expect(good.all.some((e) => e.type === 'stop')).toBe(false);
    expect(early.all.filter((e) => e.type === 'stop').length).toBe(2); expect(early.all.some((e) => e.type === 'hurt')).toBe(false); expect(early.d.view.state).toBe('won');
  });
  it('the sword does nothing to a stone', () => { let blow = -1e9; const usual = dodge({ hit: true }), { all } = by((d, t) => { const a = usual(d, t); if (d.view.beetle.ask === 'stone' && d.view.beetle.left < 1) { if (t - blow < 300) return {}; blow = t; return { slash: { degrees: 0, power: 1, ago: 0 } }; } return a; }, { seed: 1, round: 0, only: true }, 40); expect(all.some((e) => e.type === 'hurt' && e.ask === 'stone')).toBe(true); });
  it('who never strikes gets on all the same, and the end ends by itself', () => {
    const { all, d } = by(dodge(), { seed: 2 }, 150); expect(d.view.state).toBe('won'); expect(all.some((e) => e.type === 'hit' || e.type === 'crack')).toBe(false); expect(d.view.beetle.off).toBe(PIECES.length);
  });
  it('the gate cracks with every run and opens with the last', () => { const { all } = by(dodge({ hit: true }), { seed: 1 }, 120), c = all.filter((e) => e.type === 'crash'); expect(c.map((e) => e.type === 'crash' && e.final)).toEqual([false, false, true]); expect(all.filter((e) => e.type === 'crack')).toHaveLength(CRACKS); expect(all.some((e) => e.type === 'gift')).toBe(true); });
  it('a pause takes back what was on its way', () => {
    const d = new Beetle({ seed: 1 }); let t = 1e6; d.start(t); while (d.view.beetle.act !== 'warn') d.tick(t += 16); d.pause(t, 'user'); d.tick(t += 5000); expect(d.view.state).toBe('paused'); d.resume(t); d.drain(); for (let n = 0; n < 60; n++) d.tick(t += 16); expect(d.drain().some((e) => e.type === 'hurt')).toBe(false);
  });
});
