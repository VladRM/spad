import { describe, expect, it } from 'vitest';
import { CAREFUL, DuelBot, GOOD, KID, NOTHING, SLASH, type DuelSkill } from './bot.ts';
import { Duel } from './sim.ts';
import { ADVANCE, HERO, NEED } from './tuning.ts';
import { ANSWERS, type Act, type Answer, type Attack, type DuelEvent, type DuelView, type Intent } from './types.ts';

const T0 = 1e12, FRAME = 1000 / 60, seeds = Array.from({ length: 10 }, (_, i) => i + 1), ALL = NEED.reduce((a, b) => a + b, 0);
type Seen = DuelEvent & { at: number };
const of = <K extends DuelEvent['type']>(all: Seen[], type: K) => all.filter((e): e is Extract<DuelEvent, { type: K }> & { at: number } => e.type === type);
const none = (t: number, i: Partial<Intent> = {}): Intent => ({ t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null, ...i });
const SURE: DuelSkill = { ...GOOD, jitter: 0, aim: 0, forget: 0, wrong: 0, miss: 0 };
const swing: Partial<Intent> = { slash: { degrees: -90, power: 0.6, ago: 0 } };

/** `act` drives the game picture by picture; `look` sees every picture. */
function play(g: Duel, act: (now: number, v: DuelView) => Intent[], o: { seconds?: number; until?: (v: DuelView) => boolean; look?: (v: DuelView) => void; from?: number } = {}) {
  const all: Seen[] = []; let now = o.from ?? T0; const t0 = now; g.start(now);
  while (now - t0 < (o.seconds ?? 700) * 1000 && g.view.state !== 'won' && !o.until?.(g.view)) { now += FRAME; for (const i of act(now, g.view)) g.push(i); g.tick(now); all.push(...g.drain().map(e => ({ ...e, at: now - T0 }))); o.look?.(g.view); if (g.view.state === 'lost') g.retry(now); }
  return { g, all, now, seconds: (now - t0) / 1000, stats: g.view.stats };
}
function game(seed: number, skill: DuelSkill, body: boolean, o: Parameters<typeof play>[2] & { act?: Act } = {}) { const b = new DuelBot({ seed, skill, camera: body }); return play(new Duel({ seed, body, act: o.act }), (now, v) => b.poll(now, v), o); }
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

describe('players', () => {
  it('the same seed and the same moves make the same game', () => { const a = game(5, KID, true), b = game(5, KID, true); expect(a.all).toEqual(b.all); expect(a.all.length).toBeGreaterThan(100); });
  it('a good player and a child win, with the keys and with the body', () => {
    for (const body of [false, true]) {
      const good = seeds.map(s => game(s, GOOD, body)), kid = seeds.map(s => game(s, KID, body));
      expect(good.every(r => r.g.view.state === 'won' && r.stats.retries === 0 && r.stats.counters === ALL)).toBe(true); expect(mean(good.map(r => r.stats.heartsLost))).toBeLessThan(2);
      expect(kid.every(r => r.g.view.state === 'won' && r.stats.retries <= 2)).toBe(true); expect(Math.max(...kid.map(r => r.seconds))).toBeLessThan(300);
      const time = mean(good.map(r => r.seconds)), long = mean(kid.map(r => r.seconds)); expect(time).toBeGreaterThan(140); expect(time).toBeLessThan(170); expect(long).toBeGreaterThan(170); expect(long).toBeLessThan(240); expect(mean(kid.map(r => r.stats.heartsLost))).toBeLessThan(5);
    }
  });
  it('who always steps away from the claws wins too, only later', () => { const careful = seeds.map(s => game(s, CAREFUL, true)); expect(careful.every(r => r.g.view.state === 'won' && r.stats.parries === 0)).toBe(true); expect(mean(careful.map(r => r.seconds))).toBeGreaterThan(mean(seeds.map(s => game(s, GOOD, true).seconds)) + 10); });
  it('who does nothing loses, but not soon', () => { for (const body of [false, true]) { const r = game(2, NOTHING, body, { until: v => v.stats.retries > 0 }); expect(r.seconds).toBeGreaterThan(38); expect(of(r.all, 'hurt').length).toBe(HERO.hearts); expect(r.g.view.got).toBe(0); } });
  it('swinging without end is no way to win', () => { for (const body of [false, true]) { const r = game(1, SLASH, body, { seconds: 240 }); expect(r.g.view.state).not.toBe('won'); expect(r.stats.retries).toBeGreaterThan(2); } });
});

describe('fairness', () => {
  it('a word that is obeyed at once, or a little later, is always right, even with a tap', () => {
    for (const body of [false, true]) for (const wait of [0, 200, 400]) for (const act of [0, 1, 2] as Act[]) for (const seed of [1, 2]) {
      // Without a word (he knows it by now) a sure player answers.
      const bot = new DuelBot({ seed, skill: SURE, camera: body }); let word: DuelView['hint'] = null, todo: { at: number; word: DuelView['hint'] } | null = null; const told: { id: number; at: number }[] = [];
      const r = play(new Duel({ seed, body, act }), (now, v) => {
        if (v.hint !== word) { word = v.hint; if (word) todo = { at: now + wait, word }; if (word && v.dragon.attack?.answered === null) told.push({ id: v.dragon.attack.id, at: now }); }
        const known = bot.poll(now, v), i = none(now); if (told.at(-1)?.id !== v.dragon.attack?.id && !v.hint && !todo) return known;
        if (todo && now >= todo.at) { const w = todo.word; todo = null; if (w === 'side') i.dash = { dir: 1, ago: 0 }; else if (w === 'jump') i.jump = { ago: 0 }; else if (w === 'duck') i.duck = true; else if (w === 'shield') i.shield = true; else if (w !== 'raise') i.slash = swing.slash!; }
        return [i];
      }, { until: v => v.act !== act || !!v.great, seconds: 90 });
      expect(told.length).toBeGreaterThan(2); expect(of(r.all, 'hurt').map(e => `${e.kind} act ${act} seed ${seed} wait ${wait} body ${body}`)).toEqual([]); expect(of(r.all, 'close').length).toBe(0);
    }
  });
  it('only one thing is asked at a time, with time for a body to come back; nobody sure is hurt', () => {
    for (const body of [false, true]) for (const seed of seeds.slice(0, 6)) {
      const r = game(seed, { ...SURE, miss: 0.35 }, body); let open = 0, before = -1e9; const kinds: Attack[] = [];
      for (const e of r.all) {
        if (e.type === 'warn') { expect(open).toBe(0); open++; if (e.nth > 1) expect(e.kind).not.toBe(kinds.at(-1)); kinds.push(e.kind); expect(e.seconds).toBeGreaterThan(body ? 1.6 : 1.3); }
        if (e.type === 'over') { open--; before = e.at; }
        if (e.type === 'touch') { expect(e.at - before).toBeGreaterThan(body ? 1650 : 1350); }
      }
      expect(of(r.all, 'hurt').every(e => e.kind === 'claw')).toBe(true); // the ones let go on purpose
    }
  });
  it('what is new comes alone, never the same series twice running, and who errs nowhere meets the mixed ones too', () => {
    for (const body of [false, true]) for (const seed of seeds) for (const skill of [SURE, KID, NOTHING]) {
      const r = game(seed, skill, body, { seconds: 250 }), met = new Set<Attack>(), series: Attack[][] = [], n: number[] = [];
      for (const e of r.all) if (e.type === 'warn') { if (!met.has(e.kind)) expect(e.of, e.kind).toBe(1); met.add(e.kind); if (e.nth === 1) { series.push([]); n.push(e.of); } series.at(-1)!.push(e.kind); }
      // A missed sun is the same sun again; a series broken off by a wound is compared as far as it came.
      series.forEach((s, k) => { if (k && s[0] !== 'sun' && s.length === n[k] && n[k] === n[k - 1]) expect(s.join(), `${seed} ${k}`).not.toBe(series[k - 1].join()); });
      if (skill === SURE) expect(n.filter(x => x >= 3).length).toBe(5);
    }
  });
  it('the view never holds a number that is none', () => {
    const check = (o: object): void => { for (const [k, x] of Object.entries(o)) if (typeof x === 'number') { if (!Number.isFinite(x)) throw new Error(k); } else if (x && typeof x === 'object') check(x); };
    game(3, KID, true, { look: check }); game(4, NOTHING, false, { seconds: 60, look: check });
  });
});

/** A sure player until an attack of this kind is `left` s before its touch. */
function until(kind: Attack, left: number, body: boolean, last = true) {
  const act: Act = kind === 'breath' ? 2 : kind === 'wave' || kind === 'sun' ? 1 : 0;
  const r = game(1, SURE, body, { act, until: v => { const a = v.dragon.attack; return !!a && a.kind === kind && a.answered === null && a.left <= left && (!last || a.nth === a.of); } }); expect(r.g.view.dragon.attack?.kind).toBe(kind); return r;
}
function then(r: { g: Duel; now: number }, act: Partial<Intent> | ((n: number, v: DuelView) => Partial<Intent>), seconds = 2) { let n = 0; return play(r.g, (now, v) => [none(now, typeof act === 'function' ? act(n++, v) : n++ ? {} : act)], { from: r.now, seconds }); }
const MOVE: Record<Answer, (n: number) => Partial<Intent>> = {
  strike: n => (n ? {} : swing), side: n => (n ? { move: n < 40 ? 1 : 0 } : { move: 1, dash: { dir: 1, ago: 0 } }), jump: n => (n ? {} : { jump: { ago: 0 } }), duck: n => ({ duck: n < 45 }), shield: n => ({ shield: n < 100 }),
};

describe('the rules', () => {
  const KINDS: Attack[] = ['claw', 'coal', 'wave', 'tail', 'breath'];
  it('the right answer opens a plate, every other one hurts once and opens nothing', () => {
    for (const body of [false, true]) for (const kind of KINDS) for (const a of Object.keys(MOVE) as Answer[]) {
      const right = ANSWERS[kind][0] === a, s = until(kind, kind === 'claw' ? 0.3 : 0.48, body), hearts = s.g.view.hero.hearts, name = `${kind} ${a} ${body}`;
      if (kind === 'claw' && a === 'side') continue;
      const r = then(s, MOVE[a], 2.4); expect(of(r.all, 'open').length, name).toBe(right ? 1 : 0); expect(of(r.all, 'hurt').length, name).toBe(right ? 0 : 1); expect(r.g.view.hero.hearts, name).toBe(hearts - (right ? 0 : 1));
    }
  });
  it('a step away from the claw is safe and opens nothing, a step towards it hurts', () => {
    for (const body of [false, true]) for (const away of [true, false]) {
      const s = until('claw', 0.3, body), dir = (away ? -s.g.view.dragon.attack!.from : s.g.view.dragon.attack!.from) as -1 | 1, r = then(s, n => (n ? { move: n < 40 ? dir : 0 } : { move: dir, dash: { dir, ago: 0 } }));
      expect(of(r.all, 'hurt').length).toBe(away ? 0 : 1); expect(of(r.all, 'open').length).toBe(0); if (away) expect(of(r.all, 'evade')[0]).toMatchObject({ kind: 'claw', answer: 'side' });
    }
  });
  it('a blow near the touch is perfect, one far too early costs nothing and can be tried again', () => {
    expect(of(then(until('claw', 0.03, false), swing).all, 'parry')[0].perfect).toBe(true); expect(of(then(until('claw', 0.35, false), swing).all, 'parry')[0].perfect).toBe(false);
    const r = then(until('claw', 1.1, false), n => (n === 0 || n === 50 ? swing : {})); expect(of(r.all, 'slash').length).toBe(2); expect(of(r.all, 'parry').length).toBe(1);
  });
  it('one blow at the open plate counts, he leaps there and back; a missed chance takes nothing away', () => {
    for (const body of [false, true]) {
      const open = then(until('claw', 0.05, body), swing, 1.2); expect(open.g.view.dragon.act).toBe('open'); expect(open.g.view.dragon.chance).toMatchObject({ what: 'plate', plate: 0 });
      let z = 0; const hit = play(open.g, now => [none(now, now - open.now < 20 ? swing : {})], { from: open.now, seconds: 1.6, look: v => { z = Math.min(z, v.hero.z); } });
      expect(of(hit.all, 'counter')).toHaveLength(1); expect(hit.g.view.got).toBe(1); expect(hit.g.view.dragon.off).toBe(1); expect(z).toBeLessThan(-4); expect(hit.g.view.hero.z).toBe(0);
      const late = then(then(until('coal', 0.4, body), MOVE.side, 1.6), {}, 4); expect(of(late.all, 'close').length).toBe(1); expect(late.g.view.got).toBe(1); expect(of(late.all, 'hurt').length).toBe(0);
    }
  });
  it('the shield catches the fire, it jumps to the sword and is thrown', () => {
    for (const body of [false, true]) {
      const s = until('breath', 0.4, body); let heat = 0; const r = play(s.g, (now, v) => [none(now, v.dragon.act === 'open' ? swing : { shield: true })], { from: s.now, seconds: 3.4, look: v => { heat = Math.max(heat, v.hero.heat); } });
      expect(heat).toBe(1); expect(of(r.all, 'block').length).toBe(1); expect(of(r.all, 'lit').length).toBe(1); expect(of(r.all, 'counter')[0]).toMatchObject({ what: 'throw' }); expect(r.g.view.hero.lit).toBe(false); expect(r.stats.thrown).toBe(1);
      // Once he knows it, a shield let go too early is one (while the word is shown a tap is enough).
      const known = game(1, SURE, body, { act: 2, until: v => v.got === 2 && v.dragon.attack?.kind === 'breath' && v.dragon.attack.left < 0.4 }), early = then(known, n => ({ shield: n < 26 })); expect(of(early.all, 'hurt').length).toBe(1); expect(of(early.all, 'lit').length).toBe(0);
    }
  });
  it('the loose sun comes after three blows, comes again when it is missed, and ends the act', () => {
    for (const body of [false, true]) {
      const s = until('sun', 0.1, body); expect(s.g.view.got).toBe(NEED[1] - 1); expect(s.g.view.way).toBe(1); expect(of(s.all, 'advance').length).toBe(NEED[1] - 1);
      const m = play(s.g, now => [none(now)], { from: s.now, seconds: 8, until: v => v.dragon.attack?.stage === 'warn' }); expect(of(m.all, 'hurt').length).toBe(0); expect(m.g.view.dragon.attack!.kind).toBe('sun');
      const again = play(m.g, now => [none(now)], { from: m.now, until: v => (v.dragon.attack?.left ?? 9) < 0.1 }), r = then(again, swing, 7); expect(of(r.all, 'counter')[0]).toMatchObject({ what: 'sun', plate: 7, power: 1 }); expect(of(r.all, 'fall').length).toBe(1); expect(r.g.view.act).toBe(2);
    }
  });
  it('after a blow on the bridge he runs on and nothing threatens him', () => {
    const r = game(1, SURE, false, { act: 1, until: v => v.act === 2 }); for (const a of of(r.all, 'advance')) expect(of(r.all, 'warn').some(w => w.at > a.at - 1000 && w.at < a.at + ADVANCE * 1000)).toBe(false);
    let run = 0; game(1, SURE, false, { act: 1, until: v => v.act === 2, look: v => { if (v.hero.act === 'run') run++; } }); expect(run / 60).toBeGreaterThan(3);
  });
  it('a lost act keeps the blows that landed and starts with full hearts', () => {
    const s = game(1, SURE, false, { until: v => v.got === 2 }), l = play(s.g, now => [none(now)], { from: s.now, until: v => v.stats.retries > 0 }); expect(of(l.all, 'lost').length).toBe(1); expect(l.g.view.got).toBe(2); expect(l.g.view.dragon.off).toBe(2); expect(l.g.view.act).toBe(0); expect(l.g.view.hero.hearts).toBe(HERO.hearts); expect(l.g.view.state).toBe('play');
  });
  it('stops when the player is gone and tells the same attack again when he is back', () => {
    const g = until('claw', 1.5, true), away = play(g.g, now => [none(now, { trouble: 'missing' })], { from: g.now, seconds: 6 }); expect(away.g.view.state).toBe('paused'); expect(away.g.view.why).toBe('missing'); const hearts = away.g.view.hero.hearts;
    const back = play(g.g, now => [none(now)], { from: away.now, seconds: 2.4 }); expect(back.g.view.state).toBe('play'); expect(back.g.view.dragon.attack).toMatchObject({ kind: 'claw', stage: 'warn', nth: 1 }); expect(back.g.view.hero.hearts).toBe(hearts);
    const u = until('coal', 0.5, false); u.g.pause(u.now, 'user'); const time = u.g.view.time; play(u.g, now => [none(now)], { from: u.now, seconds: 5 }); expect(u.g.view.state).toBe('paused'); expect(u.g.view.time).toBe(time); u.g.resume(u.now + 6000); expect(u.g.view.state).toBe('play');
  });
  it('the end cannot be failed: raising and one blow, only blows, or nothing at all', () => {
    for (const [act, max] of [[(n: number, v: DuelView) => (v.great?.ready ? swing : { raise: n % 40 < 20 }), 7], [(n: number) => (n % 30 ? {} : swing), 14.5], [() => ({}), 21.5]] as [(n: number, v: DuelView) => Partial<Intent>, number][]) {
      const e = then(game(6, SURE, false, { act: 2, until: v => !!v.great }), act, 30); expect(e.g.view.state).toBe('won'); expect(e.seconds).toBeLessThan(max); expect(of(e.all, 'launch').length).toBe(1);
    }
  });
});
