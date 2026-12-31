import { describe, expect, it } from 'vitest';
import { BODY_ADULT, BODY_KID, BODY_SLOW, CLUMSY, GOOD, GuardsBot, KID, type GuardsSkill } from './bot.ts';
import { BodyBot, type BodySkill } from './body-bot.ts';
import { Guards } from './sim.ts';
import { BLOW, BODY, TEMPO, NICK } from './tuning.ts';
import { ANSWERS, RIPOSTE, type Answer, type GuardsEvent, type GuardsView, type Intent } from './types.ts';

type Round = 0 | 1 | 2 | 3;
type Seen = GuardsEvent & { at: number };
const T0 = 1e12, FRAME = 1000 / 60;
/** Somebody with keys: `act` says what is done in this picture. */
class Hand {
  readonly g: Guards; now = T0; all: Seen[] = []; paces: number[] = []; held = { duck: false, shield: false, raise: false }; private until = { duck: 0, shield: 0, raise: 0 };
  constructor(seed: number, round: Round, body = false) { this.g = new Guards({ seed, round, body }); this.g.start(this.now); }
  get v(): GuardsView { return this.g.view; }
  frame(i: Partial<Intent> = {}, late = 0) {
    this.now += FRAME; for (const k of ['duck', 'shield', 'raise'] as const) this.held[k] = this.now < this.until[k];
    this.g.push({ t: this.now - late, lean: 0, move: 0, ...this.held, dash: null, jump: null, slash: null, sword: null, trouble: null, ...i }); this.g.tick(this.now);
    const e = this.g.drain().map(x => ({ ...x, at: this.now })); this.all.push(...e); return e;
  }
  hold(k: 'duck' | 'shield' | 'raise', ms: number) { this.until[k] = this.now + ms; }
  answer(a: Answer, dir: -1 | 1 = 1): Partial<Intent> { if (a === 'side') return { dash: { dir, ago: 0 } }; if (a === 'jump') return { jump: { ago: 0 } }; this.hold(a, 450); return {}; }
  until_(what: (v: GuardsView) => boolean, max = 20) { for (let n = 0; n < max * 60; n++) { if (what(this.v)) return true; this.frame(); } return false; }
  due() { return this.v.guards.filter(g => g.act === 'warn' || g.act === 'strike' && g.left > 0).sort((a, b) => a.left - b.left)[0]; }
  /** Evades the next blow at `before` s; true when it worked. */
  evade(before = 0.2, a?: Answer) { if (!this.until_(() => { const d = this.due(); return !!d && d.left <= before; })) return false; const b = this.due().blow!; this.frame(this.answer(a ?? ANSWERS[b][0])); const n = this.all.length; for (let k = 0; k < 90; k++) { this.frame(); const e = this.all.slice(n).find(x => x.type === 'evade' || x.type === 'hurt'); if (e) return e.type === 'evade'; } return false; }
  slash = { slash: { degrees: -90, power: 0.7, ago: 0 } };
}
const kinds = <K extends GuardsEvent['type']>(all: Seen[], type: K) => all.filter((e): e is Extract<GuardsEvent, { type: K }> & { at: number } => e.type === type);
function game(skill: GuardsSkill | BodySkill, seed: number, o: { round?: Round; only?: boolean; camera?: boolean; seconds?: number; fps?: number; body?: boolean } = {}) {
  const g = new Guards({ seed, round: o.round, body: o.body }), b = 'understand' in skill ? new BodyBot({ seed, skill }) : new GuardsBot({ seed, skill, camera: o.camera }), all: Seen[] = [], first = [true, true, true, true]; let now = T0, quiet = 0, longest = 0, round = -1, since = 0; g.start(now);
  while (now - T0 < (o.seconds ?? 420) * 1000 && g.view.state !== 'won') {
    now += 1000 / (o.fps ?? 60); for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); const e = g.drain().map(x => ({ ...x, at: now })), v = g.view; all.push(...e);
    if (v.round !== round) { if (o.only && round >= 0) break; round = v.round; since = now; }
    if (v.state === 'lost') { first[v.round] = false; if (o.only) break; g.retry(now); since = now; }
    const busy = v.chance || v.hint || v.shots.length || v.hero.riposte || v.hero.act === 'special' || v.guards.some(q => q.act === 'warn' || q.act === 'strike') || v.guards.every(q => q.act === 'beaten') || now - since < 2000;
    quiet = busy ? 0 : quiet + now - (all.at(-1) ? now - 1000 / (o.fps ?? 60) : now); longest = Math.max(longest, quiet);
  }
  return { state: g.view.state, seconds: (now - T0) / 1000, all, first, longest, stats: { ...g.view.stats }, round: g.view.round };
}
const seeds = Array.from({ length: 30 }, (_, i) => i + 1), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

describe('the rules', () => {
  it('how he got out of it decides the riposte; a riposte is a link', () => {
    for (const round of [0, 1] as Round[]) {
      const h = new Hand(3, round);
      for (let n = 0; n < 2; n++) { expect(h.evade()).toBe(true); const a = kinds(h.all, 'evade').at(-1)!.answer; expect(h.v.chance?.what).toBe(RIPOSTE[a]); h.frame(h.slash); expect(h.v.hero.riposte).toBe(RIPOSTE[a]); h.until_(() => kinds(h.all, 'hit').length > n, 2); expect(kinds(h.all, 'hit').at(-1)!.by).toBe(RIPOSTE[a]); expect(h.v.chain).toBe(n + 1); }
    }
  });
  it('an arrow on the shield flies back by itself, raised in time or early: the same link, no chance, no word, no slash', () => {
    for (const body of [false, true]) for (const before of [0.2, 0.7]) {
      const h = new Hand(3, 2, body);
      for (let n = 0; n < 2; n++) {
        h.until_(() => (h.due()?.left ?? 9) <= before); const hp = h.v.guards[0].hp; h.hold('shield', before * 1000 + 400); h.until_(() => kinds(h.all, 'evade').length > n, 2); const at = h.now;
        expect(h.v.shots.filter(s => s.mine).length).toBe(1); while (kinds(h.all, 'hit').length === n && h.now - at < 1500) { expect(h.v.chance).toBeNull(); expect(h.v.hint).not.toBe('strike'); h.frame(); }
        const hit = kinds(h.all, 'hit')[n]; expect(hit.by).toBe('return'); expect(hit.at - at).toBeLessThan(900); expect(h.v.guards[0].act).toBe('hurt'); expect(h.v.guards[0].hp).toBeLessThan(hp); expect(h.v.chain).toBe(n + 1); expect(h.v.charge).toBe(n + 1);
      }
      expect(kinds(h.all, 'slash').length).toBe(0); expect(kinds(h.all, 'hurt').length).toBe(0);
    }
  });
  it('whoever strikes out of habit while his arrow flies back loses nothing', () => {
    const run = (strike: boolean) => { const h = new Hand(3, 2); h.until_(() => (h.due()?.left ?? 9) <= 0.2); h.hold('shield', 260); h.until_(() => kinds(h.all, 'evade').length > 0, 2); for (let n = 0; n < 40; n++) h.frame(strike && n % 8 === 0 ? h.slash : {}); h.evade(); return h; };
    const a = run(false), b = run(true); expect(kinds(b.all, 'hurt').length).toBe(0); expect(kinds(b.all, 'hit').length).toBe(kinds(a.all, 'hit').length); expect(b.v.guards[0].hp).toBe(a.v.guards[0].hp); expect(kinds(b.all, 'evade').length).toBe(2);
  });
  it('in a rush the arrow flies back, too, and does not stop it; the golden one still goes through the shield; the lance on the shield still needs a slash', () => {
    const r = game(GOOD, 5, { round: 2, only: true }).all, back = r.map((e, i) => ({ e, i })).filter(({ e }) => e.type === 'hit' && e.by === 'return' && e.power === NICK.power); expect(back.length).toBeGreaterThan(0);
    const h = new Hand(3, 2); h.until_(() => h.due()?.blow === 'heavy' && h.due().left < 0.2, 20); h.hold('shield', 700); const lost = kinds(h.all, 'hurt').length; h.until_(() => kinds(h.all, 'hurt').length > lost, 1); expect(kinds(h.all, 'hurt').at(-1)!.blow).toBe('heavy'); expect(h.v.shots.some(s => s.mine)).toBe(false);
    const l = new Hand(3, 0); for (let n = 0; n < 40 && l.due()?.blow !== 'thrust'; n++) { l.until_(() => !!l.due()); if (l.due().blow !== 'thrust') l.evade(); } expect(l.evade(0.2, 'shield')).toBe(true); const hits = kinds(l.all, 'hit').length; expect(l.v.chance?.what).toBe('return'); l.frame(l.slash); l.until_(() => kinds(l.all, 'hit').length > hits, 1); expect(kinds(l.all, 'hit').at(-1)!.by).toBe('return');
  });
  it('the wrong move costs a heart, then a moment of peace, and the series goes on calmly', () => {
    const h = new Hand(3, 0); expect(h.evade(0.2, 'duck')).toBe(false); expect(h.v.hero.hearts).toBe(4); expect(h.v.hero.safe).toBe(true);
    const hurt = h.all.at(-1)!.at, n = kinds(h.all, 'warn').length; h.until_(() => kinds(h.all, 'warn').length > n, 3); const w = kinds(h.all, 'warn').at(-1)!; expect(w.seconds).toBeGreaterThan(1.4); expect(w.at + w.seconds * 1000 - hurt).toBeGreaterThan(1200);
  });
  it('without a slash the chance runs out and the next warning comes at once; a slash at a closed guard only clangs', () => {
    const h = new Hand(3, 0); h.evade(); const n = kinds(h.all, 'warn').length, t = h.now; h.until_(() => kinds(h.all, 'warn').length > n, 4); expect(h.now - t).toBeLessThan(TEMPO.chanceFirst * 1000 + 600);
    h.until_(() => kinds(h.all, 'warn').at(-1)!.at < h.now - 600); h.frame(h.slash); h.until_(() => kinds(h.all, 'clang').length > 0, 0.5); expect(kinds(h.all, 'clang').length).toBe(1); expect(h.v.hero.hearts).toBe(5);
  });
  it('a slash made in the air already waits for the danger to pass; any evading move interrupts a slash', () => {
    const h = new Hand(3, 0); h.until_(() => (h.due()?.left ?? 9) < 0.3); h.frame({ jump: { ago: 0 } }); h.frame(h.slash); h.until_(() => kinds(h.all, 'hit').length > 0, 1.2); expect(kinds(h.all, 'hit')[0].by).toBe('smash'); expect(kinds(h.all, 'clang').length).toBe(0);
    h.until_(() => h.due() !== undefined); h.frame(h.slash); expect(h.v.hero.act).toBe('slash'); h.hold('duck', 300); h.frame(); expect(h.v.hero.act).toBe('duck');
  });
  it('a camera sample that comes after the blow still saves him', () => {
    const h = new Hand(3, 0); const late = 110; for (let n = 0; n < 60; n++) h.frame({}, late);
    while (!((h.due()?.left ?? 9) <= 0.02)) h.frame({}, late); for (let n = 0; n < 5; n++) h.frame({}, late);
    h.frame({ jump: { ago: 100 } }, late); for (let n = 0; n < 12; n++) h.frame({}, late); expect(kinds(h.all, 'hurt').length).toBe(0); expect(kinds(h.all, 'evade').length).toBe(1);
  });
  it('the shield falls after a while and comes back', () => {
    const h = new Hand(3, 2); h.hold('shield', 6000); h.until_(() => h.v.hero.shield, 1); const t = h.now; h.until_(() => !h.v.hero.shield, 4); expect((h.now - t) / 1000).toBeCloseTo(2.5, 0); const u = h.now; h.until_(() => h.v.hero.shield, 3); expect((h.now - u) / 1000).toBeCloseTo(0.8, 0);
  });
  it('three links, then the sword up and down: a whole plate, and he is stunned; hurt takes one charge only', () => {
    const h = new Hand(5, 0); const links = (n: number) => { for (let g = 0; g < 30 && h.v.charge < n; g++) { if (h.v.chance?.what === 'burst') { h.until_(() => !h.v.chance, 4); continue; } if (h.evade() && h.v.chance) { h.frame(h.slash); h.until_(() => !h.v.hero.riposte, 1); } } };
    links(2); h.evade(0.2, 'shield'); expect(h.v.charge).toBe(1); expect(h.v.chain).toBe(0);
    links(3); expect(kinds(h.all, 'ready').length).toBe(1); const hp = h.v.guards[0].hp; h.hold('raise', 420); h.frame(); while (h.held.raise) { h.frame(); expect(h.v.hero.safe || !h.held.raise).toBe(true); } h.frame(h.slash);
    h.until_(() => kinds(h.all, 'hit').at(-1)?.by === 'special', 1); expect(hp - h.v.guards[0].hp).toBeCloseTo(1 / 3, 2); expect(h.v.guards[0].act).toBe('stunned'); expect(h.v.chance?.what).toBe('burst'); expect(h.v.charge).toBe(0);
  });
  it('who does what the hint says, as soon as it says so, is never hurt', () => {
    for (const round of [0, 1, 2, 3] as Round[]) for (const wait of [2, 10, 30]) {
      const h = new Hand(11 + wait, round); let last: GuardsView['hint'] = null, n = 0, answers = 0; const shown = new Map<string, number>();
      for (let k = 0; k < 60 * 14 && h.v.state === 'play'; k++) {
        const hint = h.v.hint; if (hint !== last) { last = hint; n = wait; } let i: Partial<Intent> = {};
        if (hint && n-- === 0) { if (hint === 'strike') i = h.slash; else if (hint === 'special') h.hold('raise', 450); else i = h.answer(hint); if (hint === 'duck' || hint === 'shield') h.hold(hint, 900); }
        for (const e of h.frame(i)) if (e.type === 'hurt') expect(h.now - (shown.get(ANSWERS[e.blow][0]) ?? 0), `${round} ${wait} ${e.blow}`).toBeGreaterThan(700);
        if (hint) { shown.set(hint, h.now); if (hint !== 'strike' && hint !== 'special') answers++; }
      }
      expect(answers).toBeGreaterThan(60);
    }
  });
  it('two at once: a step behind the comrade makes the blow hit him', () => {
    const h = new Hand(4, 3); h.until_(() => h.due()?.blow === 'thrust' && h.due().left < 0.25); const d = h.due(); h.frame(h.answer('side', d.id === h.v.guards[0].id ? 1 : -1)); h.until_(() => kinds(h.all, 'hit').length > 0, 1);
    const e = kinds(h.all, 'hit')[0]; expect(e.by).toBe('friend'); expect(e.id).not.toBe(d.id); expect(h.v.focus).toBe(e.id); expect(h.v.chance?.what).toBe('burst'); expect(h.v.guards.find(g => g.id === e.id)!.act).toBe('stunned');
  });
  it('nobody there: it waits, and what was on its way does not hit him when he is back', () => {
    const h = new Hand(3, 0); h.until_(() => (h.due()?.left ?? 9) < 0.95); for (let n = 0; n < 60; n++) h.frame({ trouble: 'missing' }); expect(h.v.state).toBe('paused'); expect(h.v.why).toBe('missing');
    for (let n = 0; n < 60 * 2.6; n++) h.frame(); expect(h.v.state).toBe('play'); expect(kinds(h.all, 'hurt').length).toBeLessThanOrEqual(1); expect(kinds(h.all, 'resume').length).toBe(1);
  });
});

describe('whole games', () => {
  const good = seeds.map(s => game(GOOD, s)), kid = seeds.map(s => game(KID, s));
  it('a good player needs about two minutes, a child wins most rounds at the first try, a clumsy one gets there', () => {
    for (const r of [...good, ...kid]) expect(r.state).toBe('won'); const m = mean(good.map(r => r.seconds)); expect(m).toBeGreaterThan(108); expect(m).toBeLessThan(142); expect(mean(good.map(r => r.stats.heartsLost))).toBeLessThan(6);
    expect(mean(kid.map(r => r.first.filter(Boolean).length / 4))).toBeGreaterThan(0.8);
    for (const s of seeds.slice(0, 8)) expect(game(CLUMSY, s, { seconds: 900 }).state).toBe('won');
  });
  it('always warned long enough, always something to do, no two answers too close, no series twice in a row', () => {
    for (const r of [...good, ...kid]) {
      expect(r.longest).toBeLessThan(1700); // the longest ones are after a hurt with the special ready: then the sword is the thing to do
      let a: { at: number; id: number } | null = null; const series: string[] = [];
      for (const w of kinds(r.all, 'warn')) { expect(w.seconds).toBeGreaterThanOrEqual(TEMPO.least - 0.01); if (w.nth === 1) series.push(''); series[series.length - 1] += w.blow + ' '; }
      for (const e of kinds(r.all, 'strike')) { const at = e.at + BLOW[e.blow].fly * 1000; if (a && a.id !== e.id) expect(at - a.at).toBeGreaterThan(900); a = { at, id: e.id }; }
      expect(series.filter((s, n) => n && s === series[n - 1] && s.split(' ').length > 3).length).toBe(0);
    }
  });
  it('a rush is not only for getting out of the way: one quick cut after an answer counts, and does not stop it', () => {
    const all = good.flatMap(r => r.all), at = all.map((e, i) => ({ e, i })).filter(({ e }) => e.type === 'hit' && e.by === 'burst' && e.power === NICK.power); expect(at.length).toBeGreaterThan(good.length * 4);
    // After the cut the rush goes on: the next blow lands or the guard is open, he is not thrown back.
    const on = at.filter(({ i }) => all.slice(i + 1, i + 14).some(e => e.type === 'strike' || e.type === 'open' || e.type === 'special' || e.type === 'beaten')); expect(on.length).toBe(at.length);
  });
  it('the comrade gets hit in nearly every game', () => { expect(good.filter(r => r.stats.friends >= 2).length).toBeGreaterThan(24); expect(kid.filter(r => r.stats.friends >= 2).length).toBeGreaterThan(24); });
  it('standing still loses in 13 to 20 s; always the same move never wins a round', () => {
    for (const round of [0, 1, 2, 3] as Round[]) for (const only of ['nothing', 'slash', 'jump', 'duck', 'side', 'shield'] as const) for (const s of seeds.slice(0, 10)) { const r = game({ ...GOOD, only }, s, { round, only: true, seconds: 120 }); expect(r.first[round], `${only} ${round}`).toBe(false); if (only === 'nothing') { expect(r.seconds).toBeGreaterThan(13); expect(r.seconds).toBeLessThan(20); } }
  });
  it('is repeatable, and does not depend on the picture rate or the kind of input', () => {
    const a = game(KID, 7), b = game(KID, 7); expect(b.stats).toEqual(a.stats); expect(b.all).toEqual(a.all); for (const o of [{ fps: 30 }, { fps: 144 }, { camera: false }]) expect(game(GOOD, 7, o).state).toBe('won');
  });
});

describe('the tempo for a body', () => {
  const play = (k: BodySkill, n = 30) => seeds.slice(0, n).map(s => game(k, s, { body: true, seconds: 1200 })), kid = play(BODY_KID), adult = play(BODY_ADULT), slow = play(BODY_SLOW, 12);
  const first = (all: typeof kid) => mean(all.map(r => r.first.filter(Boolean).length / 4)), per10 = (r: typeof kid[0]) => r.all.filter(e => e.type === 'evade' || e.type === 'slash' || e.type === 'special').length / r.stats.seconds * 10;
  it('a child of 6-8 wins at least 85% of the rounds at the first try, a slow one gets there, an adult still loses hearts', () => {
    for (const r of [...kid, ...adult, ...slow]) expect(r.state).toBe('won');
    expect(first(kid)).toBeGreaterThan(0.85); const lost = mean(kid.map(r => r.stats.heartsLost / (4 + r.stats.retries))); expect(lost).toBeGreaterThan(1); expect(lost).toBeLessThan(2.3); expect(mean(kid.map(r => r.stats.seconds))).toBeGreaterThan(150); expect(mean(kid.map(r => r.stats.seconds))).toBeLessThan(215);
    expect(mean(adult.map(r => r.stats.heartsLost))).toBeGreaterThan(1.5); expect(mean(adult.map(per10))).toBeGreaterThan(5); expect(first(slow)).toBeLessThan(0.6);
  });
  it('long warnings, rushes of three, no two jumps or squats in a row, few jumps a minute, never long without a thing to do', () => {
    for (const r of [...kid, ...adult]) {
      expect(r.longest).toBeLessThan(1600); const warns = kinds(r.all, 'warn'), seen = new Set<string>(); for (const w of warns) { expect(w.seconds).toBeGreaterThan(1.38); if (!seen.has(w.blow) && w.nth === 1) expect(w.seconds).toBeGreaterThan(2.3); seen.add(w.blow); }
      const s = kinds(r.all, 'strike'); s.forEach((e, n) => { const p = s[n - 1]; if (p) expect(e.at + BLOW[e.blow].fly * 1000 - p.at - BLOW[p.blow].fly * 1000, `${p.blow} ${e.blow}`).toBeGreaterThan(1450); }); expect(s.filter(e => ANSWERS[e.blow][0] === 'jump').length / r.stats.seconds * 60).toBeLessThan(7);
      let last = ''; for (const w of warns) { const a = ANSWERS[w.blow][0], again = r.all.some(e => (e.type === 'hurt' || e.type === 'resume' || e.type === 'special' || e.type === 'beaten' || e.type === 'round') && e.at > w.at - 9000 && e.at <= w.at); if ((a === 'jump' || a === 'duck') && !again) expect(a).not.toBe(last); last = a; }
    }
  });
  it('who steps, crouches or lifts the shield as soon as he sees it is right; so is a jump on the word', () => {
    for (const round of [0, 1, 2, 3] as Round[]) for (const wait of [6, 25, 45]) {
      const h = new Hand(20 + wait, round, true); let was: string | null = null, n = 0, answers = 0;
      for (let k = 0; k < 60 * 25 && h.v.state === 'play'; k++) {
        const d = h.due(), key = d ? `${d.id} ${d.nth} ${d.blow}${kinds(h.all, 'warn').length}` : null, a = d ? ANSWERS[d.blow!][0] : null, go = a !== 'jump' || h.v.hint === 'jump'; if (key !== was) { was = key; n = wait; } let i: Partial<Intent> = {};
        if (d && go && n >= 0 && n-- === 0) { i = h.answer(a!, answers % 2 ? 1 : -1); answers++; } else if (h.v.chance) i = h.slash; h.frame(i);
      }
      expect(kinds(h.all, 'hurt').map(e => e.blow), `${round} ${wait}`).toEqual([]); expect(answers).toBeGreaterThan(5);
    }
  });
  it('two hurts in a short time make it slower, for a while', () => {
    const h = new Hand(3, 0, true), usual = () => { const w = kinds(h.all, 'warn').at(-1)!; return w.seconds; }; h.until_(() => kinds(h.all, 'hurt').length === 2, 20); h.until_(() => kinds(h.all, 'warn').at(-1)!.at > kinds(h.all, 'hurt').at(-1)!.at, 5); expect(usual()).toBeGreaterThan(BODY.TEMPO.calm * 1.2);
  });
  it('always the same move still loses', () => { for (const round of [0, 1, 2, 3] as Round[]) for (const only of ['nothing', 'slash', 'jump', 'duck', 'side', 'shield'] as const) for (const s of seeds.slice(0, 4)) expect(game({ ...GOOD, only }, s, { round, only: true, seconds: 150, body: true }).first[round], `${only} ${round} ${s}`).toBe(false); });
});
