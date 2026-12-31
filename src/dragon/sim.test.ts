import { describe, expect, it } from 'vitest';
import { GOOD, KID, NOTHING, SLASH, SunBot, type SunSkill } from './bot.ts';
import { SunGame } from './sim.ts';
import { BODY, HERO, KEYS, SUNS } from './tuning.ts';
import { ANSWER, type Answer, type Intent, type Kind, type SunEvent, type SunGameView } from './types.ts';

const T0 = 1e12, FRAME = 1000 / 60, seeds = Array.from({ length: 24 }, (_, i) => i + 1);
type Seen = SunEvent & { at: number };
const of = <K extends SunEvent['type']>(all: Seen[], type: K) => all.filter((e): e is Extract<SunEvent, { type: K }> & { at: number } => e.type === type);
const none = (t: number, i: Partial<Intent> = {}): Intent => ({ t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null, ...i });
const SURE: SunSkill = { ...GOOD, jitter: 0, aim: 0, forget: 0, wrong: 0, miss: 0 };

/** `play` drives the game picture by picture; `look` sees every picture. */
function play(g: SunGame, act: (now: number, v: SunGameView) => Intent[], o: { seconds?: number; until?: (v: SunGameView) => boolean; look?: (v: SunGameView) => void; from?: number } = {}) {
  const all: Seen[] = []; let now = o.from ?? T0; const t0 = now; g.start(now);
  while (now - t0 < (o.seconds ?? 700) * 1000 && g.view.state !== 'won' && !o.until?.(g.view)) { now += FRAME; for (const i of act(now, g.view)) g.push(i); g.tick(now); all.push(...g.drain().map(e => ({ ...e, at: now - T0 }))); o.look?.(g.view); if (g.view.state === 'lost') g.retry(now); }
  return { g, all, now, seconds: (now - t0) / 1000, stats: g.view.stats };
}
function game(seed: number, skill: SunSkill, body: boolean, o: Parameters<typeof play>[2] = {}) { const b = new SunBot({ seed, skill, camera: body }); return play(new SunGame({ seed, body }), (now, v) => b.poll(now, v), o); }

describe('players', () => {
  it('the same seed and the same moves make the same game', () => { const a = game(5, KID, true), b = game(5, KID, true); expect(a.all).toEqual(b.all); expect(a.all.length).toBeGreaterThan(100); });
  it('a good player wins and rarely loses a heart; a child wins too', () => {
    const good = seeds.map(s => game(s, GOOD, false)), kid = seeds.map(s => game(s, KID, true));
    expect(good.every(r => r.g.view.state === 'won' && r.stats.retries === 0)).toBe(true); expect(good.reduce((s, r) => s + r.stats.heartsLost, 0) / good.length).toBeLessThan(2.5);
    expect(kid.filter(r => r.g.view.state === 'won' && r.stats.retries <= 2).length).toBeGreaterThanOrEqual(seeds.length - 1); expect(kid.every(r => r.g.view.freed === r.g.view.all)).toBe(true);
  });
  it('who does nothing loses hearts only to dangers, and not soon', () => {
    for (const body of [false, true]) { const r = game(2, NOTHING, body, { seconds: 100 }), lost = of(r.all, 'lost')[0]; expect(lost.at).toBeGreaterThan(45000); expect(of(r.all, 'miss').length).toBeGreaterThan(3); expect(of(r.all, 'hurt').filter(e => e.at <= lost.at).length).toBe(HERO.hearts); }
  });
  it('swinging without end returns suns but is no way to win', () => { const r = game(1, SLASH, false); expect(r.stats.retries).toBeGreaterThan(5); });
});

describe('fairness', () => {
  it('a word that is obeyed at once, or a little later, is always right, even with a tap', () => {
    for (const body of [false, true]) for (const wait of [0, 150, 300, 420]) for (const seed of [1, 2, 3]) {
      let word: Answer | 'raise' | null = null, todo: { at: number; word: Answer | 'raise' } | null = null; const told: { at: number; word: Answer }[] = [];
      const r = play(new SunGame({ seed, body }), (now, v) => {
        if (v.hint !== word) { word = v.hint; if (word) todo = { at: now + wait, word }; if (word && word !== 'raise' && v.open === null && !v.great) told.push({ at: now - T0, word }); }
        const i = none(now, { raise: !!v.great && !v.great.ready }); if (todo && now >= todo.at) { const w = todo.word; todo = null; if (w === 'strike') i.slash = { degrees: -90, power: 0.6, ago: 0 }; else if (w === 'side') i.dash = { dir: 1, ago: 0 }; else if (w === 'jump') i.jump = { ago: 0 }; else if (w === 'duck') i.duck = true; else if (w === 'shield') i.shield = true; }
        return [i];
      }, { seconds: 150 });
      // The first end of that kind after the word is a good one.
      const ends = r.all.flatMap((e): { at: number; word: Answer; ok: boolean }[] => e.type === 'evade' || e.type === 'hurt' ? [{ at: e.at, word: ANSWER[e.kind as Kind], ok: e.type === 'evade' }] : e.type === 'return' || e.type === 'miss' ? [{ at: e.at, word: 'strike', ok: e.type === 'return' }] : []);
      expect(told.length).toBeGreaterThan(8); expect(told.filter(t => ends.find(e => e.word === t.word && e.at >= t.at)?.ok === false).map(t => `${t.word} ${t.at} ${seed} ${wait} ${body}`)).toEqual([]);
    }
  });
  it('everything can be answered, nothing overlaps, no two jumps or squats in a row for a body', () => {
    for (const body of [false, true]) for (const seed of seeds.slice(0, 12)) {
      const n = body ? BODY : KEYS, r = game(seed, SURE, body); expect(r.stats.heartsLost).toBe(0); expect(r.stats.missed).toBe(0);
      const t = of(r.all, 'touch'); t.forEach((e, k) => { const p = t[k - 1]; if (!p) return; expect(e.at - p.at).toBeGreaterThan(n.between * 1000 - 40); if (body && (e.kind === 'wave' || e.kind === 'tail')) expect(e.kind).not.toBe(p.kind); });
      for (const e of of(r.all, 'return')) { const p = t.filter(q => q.at < e.at).at(-1); if (p) expect(e.at - p.at).toBeGreaterThan(n.toSun * 1000 - 120); }
    }
  });
  it('a wound during a rally leaves time for the sun, which never jumps', () => {
    for (const body of [false, true]) for (const seed of seeds.slice(0, 8)) {
      const last = new Map<number, { x: number; y: number; z: number }>(); let far = 0;
      const r = game(seed, { ...SURE, forget: 1 }, body, { look: v => { for (const s of v.suns) { const p = last.get(s.id); if (p) far = Math.max(far, Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z)); last.set(s.id, { x: s.x, y: s.y, z: s.z }); } } });
      const hurts = of(r.all, 'hurt'); expect(hurts.length).toBeGreaterThan(5); expect(r.stats.missed).toBe(0); expect(far).toBeLessThan(0.6);
      for (const h of hurts) { const next = r.all.find(e => e.at > h.at && (e.type === 'return' || e.type === 'touch')); if (next) expect(next.at - h.at).toBeGreaterThan(body ? 1950 : 1350); }
    }
  });
});

describe('the rules', () => {
  const swing = { slash: { degrees: -90, power: 0.6, ago: 0 } };
  /** Up to the first sun, `left` s before its touch. */
  const first = (left: number) => play(new SunGame({ seed: 1 }), now => [none(now)], { until: v => v.suns.some(s => s.state === 'in' && s.left <= left) });
  const then = (r: ReturnType<typeof first>, i: Partial<Intent>, seconds = 1) => { r.g.push(none(r.now + 1, i)); return play(r.g, now => [none(now)], { from: r.now + 1, seconds }); };
  it('a blow that is a little early meets the sun, one far too early does not and costs nothing', () => {
    const a = then(first(0.35), swing); expect(of(a.all, 'return').length).toBe(1); expect(of(a.all, 'return')[0].perfect).toBe(false); expect(of(then(first(0.03), swing).all, 'return')[0].perfect).toBe(true);
    const r = first(0.9), e = then(r, swing, 0.6); expect(of(e.all, 'return').length).toBe(0); expect(of(then(e, swing).all, 'return').length).toBe(1);
  });
  it('a perfect return is one blow and frees one sun at once, never the last of a phase', () => {
    const r = then(first(0.02), swing, 0.3); expect(of(r.all, 'return')[0]).toMatchObject({ perfect: true, n: 1 }); expect(of(r.all, 'free').length).toBe(1); expect(r.g.view.got).toBe(1);
    for (const seed of [1, 2, 3]) {
      const g = game(seed, SURE, false); let n = 0, full = 0;
      g.all.forEach((e, k) => { if (e.type === 'return') { if (n === 0) expect(e.n).toBeLessThanOrEqual(1); expect(e.n).toBeLessThanOrEqual(n + 1); n = e.last ? 0 : e.n; } if (e.type === 'miss') n = 0; if (e.type === 'free' && [SUNS.need[0], SUNS.need[0] + SUNS.need[1], g.g.view.all].includes(e.n)) { full++; expect(g.all[k - 1].type).toBe('hit'); } });
      expect(full).toBe(3);
    }
  });
  it('a missed sun costs the rally, not a heart', () => { const r = then(first(0.1), {}); expect(of(r.all, 'miss').length).toBe(1); expect(r.g.view.hero.hearts).toBe(HERO.hearts); expect(r.g.view.rally).toBe(null); });
  it('a won rally opens the dragon; blows let suns go; a lost phase keeps most of them', () => {
    const r = then(first(0.2), swing, 2); expect(r.g.view.open).toBeGreaterThan(0); expect(r.g.view.got).toBe(SUNS.rally); expect(r.g.view.hero.z).toBeLessThan(-4); const s = then(r, swing, 0.5); expect(of(s.all, 'hit').length).toBe(1); expect(s.g.view.got).toBe(SUNS.rally + 1);
    const l = play(s.g, now => [none(now)], { from: s.now, until: v => v.stats.retries > 0 }); expect(l.g.view.hero.hearts).toBe(HERO.hearts); expect(l.g.view.got).toBe(Math.floor((SUNS.rally + 1) * SUNS.keep));
  });
  it('stops when the player is gone and throws the sun again when he is back', () => {
    const r = first(1.3), gone = play(r.g, now => [none(now, { trouble: 'missing' })], { from: r.now, seconds: 5 }); expect(gone.g.view.state).toBe('paused'); expect(gone.g.view.why).toBe('missing');
    const back = play(r.g, now => [none(now)], { from: gone.now, seconds: 1.6 }); expect(back.g.view.state).toBe('play'); expect(back.g.view.suns[0].state).toBe('serve'); expect(back.stats.missed).toBe(0);
  });
  it('the view never holds a number that is none', () => {
    const check = (o: object): void => { for (const [k, x] of Object.entries(o)) if (typeof x === 'number') { if (!Number.isFinite(x)) throw new Error(k); } else if (x && typeof x === 'object') check(x); };
    game(3, KID, true, { look: check }); game(4, NOTHING, false, { seconds: 60, look: check });
  });
  it('the end cannot be failed: raising and one blow, only blows, or nothing at all', () => {
    for (const [act, max] of [[(v: SunGameView, n: number) => (v.great?.ready ? swing : { raise: n % 40 < 20 }), 7], [(_: SunGameView, n: number) => (n % 30 ? {} : swing), 14.5], [() => ({}), 21.5]] as [(v: SunGameView, n: number) => Partial<Intent>, number][]) {
      const r = game(6, SURE, false, { until: v => !!v.great }); let n = 0; const e = play(r.g, (now, v) => [none(now, act(v, n++))], { from: r.now, seconds: 30 }); expect(e.g.view.state).toBe('won'); expect(e.seconds).toBeLessThan(max); expect(of(e.all, 'launch').length).toBe(1);
    }
  });
});
