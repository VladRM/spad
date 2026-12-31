import { describe, expect, it } from 'vitest';
import { DawnBot, GOOD, KID, SLOW, type DawnSkill } from './bot.ts';
import { Dawn } from './sim.ts';
import { TIME } from './tuning.ts';
import { ANSWER, combo, type DawnEvent, type Intent, type Part } from './types.ts';

const none = (t: number): Intent => ({ t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null });
type E = DawnEvent & { at: number };
function play(skill: DawnSkill, seed: number, body = false, o: { part?: Part; only?: boolean } = {}, limit = 500) {
  const d = new Dawn({ seed, body, ...o }), b = new DawnBot({ seed, skill, body }), all: E[] = []; let t = 1e6; d.start(t); const from = t;
  while (d.view.state !== 'won' && t - from < limit * 1000) { t += 1000 / 60; for (const i of b.poll(t, d.view)) d.push(i); d.tick(t); for (const e of d.drain()) all.push({ ...e, at: t - from }); if (d.view.state === 'lost') { t += 1500; d.retry(t); } }
  return { d, all, seconds: (t - from) / 1000 };
}
/** Runs with a hand: `f` says what the player does at this instant. */
function by(f: (d: Dawn, t: number) => Partial<Intent>, o: ConstructorParameters<typeof Dawn>[0], seconds: number) {
  const d = new Dawn(o), all: E[] = []; let t = 1e6; d.start(t); for (let n = 0; n < seconds * 60; n++) { t += 1000 / 60; d.push({ ...none(t), ...f(d, t) }); d.tick(t); for (const e of d.drain()) all.push({ ...e, at: t - 1e6 }); if (d.view.state !== 'play') break; } return { d, all };
}
/** One pass: the move `move` seconds before the touch, the blow `cut` seconds after the move (negative: before it). */
function once(ask: 'skim' | 'over', move: number, cut: number | null, body = false) {
  let moved = -1, cutted = false; const { all } = by((d, t) => {
    const g = d.view.dragon, i: Partial<Intent> = {}, due = g.ask !== null && g.left <= 9; if (moved < 0 && due && g.left <= move) { moved = t; if (ask === 'skim') i.jump = { ago: 0 }; }
    const lead = cut !== null && cut < 0 && moved < 0 && due && g.left <= move - cut; if (!cutted && cut !== null && (lead || (moved > 0 && t - moved >= cut * 1000))) { cutted = true; i.slash = { degrees: -90, power: 0.6, ago: 0 }; }
    if (ask === 'over' && moved > 0 && t - moved < 700) i.duck = true; return i;
  }, { seed: 1, body, course: [{ ask, off: 'horn' }] }, 10); return all.find((e) => e.type === 'hit' || e.type === 'miss' || e.type === 'hurt')?.type;
}

describe('the dragon of the sun', () => {
  it('a good player reaches the end, alone or with a body', () => { for (const body of [false, true]) for (let s = 1; s <= 6; s++) { const r = play(GOOD, s, body); expect(r.d.view.state).toBe('won'); expect(r.d.view.stats.retries).toBe(0); expect(r.d.view.dragon.plates).toBe(9); } });
  it('children and slow players get to the end, too', () => { for (const k of [KID, SLOW]) for (const body of [false, true]) for (let s = 1; s <= 8; s++) expect(play(k, s, body).d.view.state).toBe('won'); });
  it('leaves a body 3 s between two passes, shows each 2 s before, and asks for each combo at most 6 times a minute', () => {
    for (let s = 1; s <= 5; s++) for (const skill of [GOOD, KID]) {
      const { all } = play(skill, s, true); let last = -1e9; const was = { jump: [] as number[], duck: [] as number[], shield: [] as number[] };
      for (const e of all) { if (e.type === 'warn') expect(e.seconds).toBeGreaterThanOrEqual(2); if (e.type !== 'pass') continue; expect(e.at - last).toBeGreaterThan(2990); last = e.at; if (!combo(e.ask)) continue; const w = was[ANSWER[e.ask]]; w.push(e.at); expect(w.filter((x) => x > e.at - 60000).length).toBeLessThanOrEqual(6); }
    }
  });
  it('one blow counts wherever it falls: before the move, with it, at the top, after the landing', () => { for (const ask of ['skim', 'over'] as const) for (const body of [false, true]) for (const cut of [-0.2, 0, 0.15, 0.35, 0.6, 0.9, 1.1]) expect([ask, body, cut, once(ask, 0.35, cut, body)]).toEqual([ask, body, cut, 'hit']); });
  it('out of the way without a blow: safe, and the pass is lost; far too late is no blow', () => { for (const ask of ['skim', 'over'] as const) { expect(once(ask, 0.35, null)).toBe('miss'); expect(once(ask, 0.35, 2.2)).toBe('miss'); } });
  it('a blow alone does not help, nor does the wrong move', () => { expect(by((d) => ({ slash: d.view.dragon.left < 0.2 ? { degrees: -90, power: 1, ago: 0 } : null }), { seed: 1 }, 9).all.some((e) => e.type === 'hurt')).toBe(true); expect(by(() => ({ duck: true }), { seed: 1 }, 9).all.some((e) => e.type === 'hurt')).toBe(true); });
  it('with a body, a blow in time whose jump or squat was not read costs no heart and does no harm to the dragon', () => {
    const alone = (ask: 'skim' | 'over', left: number, body: boolean) => { let cut = false; return by((d) => { const g = d.view.dragon; if (cut || g.ask !== ask || g.left > left) return {}; cut = true; return { slash: { degrees: -90, power: 0.6, ago: 0 } }; }, { seed: 1, body, course: [{ ask, off: 'horn' }] }, 7.4); };
    for (const ask of ['skim', 'over'] as const) { for (const left of [0.45, 0.2, 0]) { const { d, all } = alone(ask, left, true), said = all.map((e) => e.type); expect(said).toContain('spared'); expect(said).not.toContain('hurt'); expect(said).not.toContain('hit'); expect(d.view.hero.hearts).toBe(5); expect(d.view.dragon.plates).toBe(0); } expect(alone(ask, 1.4, true).all.some((e) => e.type === 'hurt')).toBe(true); expect(alone(ask, 0.2, false).all.some((e) => e.type === 'hurt')).toBe(true); }
  });
  it('the shield in time sends the ball back, too early only stops it, the sword does nothing', () => {
    const on = (left: number) => by((d) => ({ shield: d.view.dragon.ask === 'ball' && d.view.dragon.left < left }), { seed: 1, course: [{ ask: 'ball' }, { ask: 'jet' }] }, 9).all.map((e) => e.type); expect(on(0.3)).toContain('return'); expect(on(2)).toContain('stop'); expect(on(2)).not.toContain('return');
    const cut = by((d) => ({ slash: d.view.dragon.left < 0.2 ? { degrees: 0, power: 1, ago: 0 } : null }), { seed: 1, course: [{ ask: 'ball' }] }, 9).all.map((e) => e.type); expect(cut).toContain('hurt'); expect(cut).not.toContain('return');
  });
  it('who does nothing loses and goes on where he fell', () => { const { d } = by(() => ({}), { seed: 1 }, 90); expect(d.view.state).toBe('lost'); d.retry(1e6 + 1e5); expect(d.view.state).toBe('play'); expect(d.view.hero.hearts).toBe(5); });
  it('who never strikes gets to the end all the same, and the last chain breaks by itself', () => { const { d, all } = play({ ...GOOD, forget: 0, wrong: 0, miss: 1.1 }, 2, false, { part: 2 }); expect(d.view.state).toBe('won'); expect(all.filter((e) => e.type === 'loose')).toHaveLength(6); expect(by((x) => { const g = x.view.dragon; return { duck: ANSWER[g.ask ?? 'skim'] === 'duck', jump: g.ask === 'up' && g.left < 0.3 && g.left > 0.25 ? { ago: 0 } : null }; }, { seed: 1, part: 2 }, 120).all.some((e) => e.type === 'free' && e.by === 'self')).toBe(true); expect(TIME.last).toBeLessThan(10); });
  it('a pause takes back what was on its way', () => { const d = new Dawn({ seed: 1 }); let t = 1e6; d.start(t); while (d.view.dragon.left > 0.5) d.tick(t += 16); d.pause(t, 'user'); d.tick(t += 5000); expect(d.view.state).toBe('paused'); d.resume(t); d.drain(); for (let n = 0; n < 60; n++) d.tick(t += 16); expect(d.drain().some((e) => e.type === 'hurt')).toBe(false); });
});
