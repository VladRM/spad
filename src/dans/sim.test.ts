import { describe, expect, it } from 'vitest';
import { DanceBot, GOOD, KID, SLOW, type DanceSkill } from './bot.ts';
import { Dance } from './sim.ts';
import { PUSH, tempo } from './tuning.ts';
import type { DanceEvent, DanceOptions, DanceView, Intent, Move } from './types.ts';

type Seen = DanceEvent & { ms: number; beat: number };
const T0 = 1e12, seeds = Array.from({ length: 10 }, (_, i) => i + 1);
function game(skill: DanceSkill, seed: number, o: Partial<DanceOptions> & { fps?: number; tries?: number; look?: (v: DanceView) => void } = {}) {
  const g = new Dance({ seed, ...o }), b = new DanceBot({ seed, skill, body: o.body }), all: Seen[] = []; let now = T0, lost = 0; g.start(now);
  while (now - T0 < 500e3 && g.view.state !== 'won') {
    now += 1000 / (o.fps ?? 60); for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); for (const e of g.drain()) all.push({ ...e, ms: now - T0, beat: g.view.beat }); o.look?.(g.view);
    if (g.view.state === 'lost') { if (lost++ >= (o.tries ?? 1)) break; g.retry(now); }
  }
  return { state: g.view.state, seconds: (now - T0) / 1000, all, lost, stats: { ...g.view.stats }, view: g.view };
}
/** Somebody who does exactly what the test says. */
class Hand {
  readonly g: Dance; now = T0; all: Seen[] = []; held: Partial<Intent> = {};
  constructor(o: Partial<DanceOptions> = {}) { this.g = new Dance({ seed: 3, ...o }); this.g.start(T0); }
  get v() { return this.g.view; }
  frame(i: Partial<Intent> = {}, ms = 1000 / 60) { this.now += ms; this.g.push({ t: this.now, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null, ...this.held, ...i }); this.g.tick(this.now); for (const e of this.g.drain()) this.all.push({ ...e, ms: this.now - T0, beat: this.v.beat }); }
  do(m: Move) { this.frame(m === 'left' || m === 'right' ? { dash: { dir: m === 'left' ? -1 : 1, ago: 0 } } : m === 'jump' ? { jump: { ago: 0 } } : m === 'slash' ? { slash: { degrees: -90, power: 0.6, ago: 0 } } : { [m]: true }); }
  until(what: (v: DanceView) => boolean, max = 90) { for (let n = 0; n < max * 60; n++) { if (what(this.v)) return true; this.frame(); } return false; }
  count(type: DanceEvent['type']) { return this.all.filter((e) => e.type === type).length; }
}

describe('dancers', () => {
  it('the good one wins at once, keys and body; the show has the right length and nothing is boring', () => {
    for (const body of [false, true]) for (const seed of seeds) {
      const r = game(GOOD, seed, { body }); expect(r.state, `${seed} ${body}`).toBe('won'); expect(r.lost).toBe(0); expect(r.stats.stars).toBeGreaterThanOrEqual(2); expect(r.seconds).toBeGreaterThan(body ? 110 : 90); expect(r.seconds).toBeLessThan(body ? 175 : 150); expect(r.stats.tangled).toBeGreaterThan(1);
    }
  });
  it('the child wins with at most one fall, slowly too', () => {
    for (const body of [false, true]) for (const seed of seeds) { const r = game(KID, seed, { body }); expect(r.state, `kid ${seed} ${body}`).toBe('won'); }
    let won = 0; for (const seed of seeds) if (game(SLOW, seed, { body: true, tries: 2 }).state === 'won') won++; expect(won).toBeGreaterThanOrEqual(8);
  });
  it('who does nothing falls into the hay and may try again: the game never hangs', () => {
    const r = game({ ...GOOD, only: 'nothing' }, 1, { tries: 2 }); expect(r.state).toBe('lost'); expect(r.lost).toBe(3); expect(r.seconds).toBeLessThan(240);
  });
  it('hitting everything at random never earns the best result', () => {
    for (const only of ['slash', 'random', 'all'] as const) for (const seed of seeds) { const r = game({ ...GOOD, only }, seed, { tries: 4 }); expect(r.state === 'won' && r.stats.stars === 3, `${only} ${seed}`).toBe(false); }
  });
  it('is the same again with the same seed, and hardly minds the frame rate', () => {
    const a = game(GOOD, 5), b = game(GOOD, 5), c = game(GOOD, 5, { fps: 27 }); expect(a.all).toEqual(b.all); expect(c.state).toBe('won'); expect(Math.abs(c.seconds - a.seconds)).toBeLessThan(12);
  });
});

describe('the beat', () => {
  it('runs evenly inside a part; every move of his is told within a frame of its beat', () => {
    let last = NaN, part = -1, bpm = 0; game(GOOD, 2, { look: (v) => { if (v.part === part && v.bpm === bpm && v.state === 'play') expect(v.beat - last).toBeCloseTo(v.bpm / 3600, 5); last = v.beat; part = v.part; bpm = v.bpm; } });
    const r = game(GOOD, 2, { look: (v) => { const t = v.beat - v.seg.at; expect(t).toBeGreaterThanOrEqual(0); expect(t).toBeLessThanOrEqual(v.seg.len); } }); expect(r.state).toBe('won');
  });
  it('a pause keeps the beat, and what was missed because of it costs nothing', () => {
    const h = new Hand(); h.until((v) => v.seg.kind === 'answer'); h.frame(); const b = h.v.beat, pos = h.v.goal; h.g.pause(h.now); h.now += 30000; h.g.tick(h.now); expect(h.v.beat).toBeCloseTo(b, 5); h.g.resume(h.now); h.frame(); expect(h.v.beat).toBeGreaterThan(b); expect(h.v.beat - b).toBeLessThan(0.1); h.until((v) => v.seg.kind === 'call'); expect(h.v.goal).toBe(pos);
  });
  it('he shows what is then asked for, in the same rhythm', () => {
    const h = new Hand(); h.until((v) => v.seg.kind === 'call'); const s = h.v.seg, shown = s.acts.map((a) => [a.move, a.at - s.at]); h.until((v) => v.seg.kind === 'answer'); expect(h.v.seg.notes.map((q) => [q.move, q.at - h.v.seg.at])).toEqual(shown);
  });
});

describe('the rules', () => {
  const answer = (h: Hand, wrong = false) => { h.until((v) => v.seg.kind === 'answer'); for (const q of h.v.seg.notes) { h.until((v) => v.beat >= q.at - 0.02); h.do(wrong ? (q.move === 'slash' ? 'jump' : 'slash') : q.move); } };
  it('a good phrase pushes him back, a wrong one the player; one wrong move spoils only itself', () => {
    const h = new Hand(), a = h.v.goal; answer(h); h.until((v) => v.seg.kind !== 'answer'); expect(h.v.goal).toBeCloseTo(a + PUSH.perfect, 5); const b = h.v.goal; answer(h, true); h.until((v) => v.seg.kind !== 'answer'); expect(h.v.goal).toBeLessThan(b);
    const g = new Hand({ part: 1 }); g.until((v) => v.seg.kind === 'answer'); const n = g.v.seg.notes; g.until((v) => v.beat >= n[0].at); g.do(n[0].move === 'slash' ? 'jump' : 'slash'); for (const q of n.slice(1)) { g.until((v) => v.beat >= q.at); g.do(q.move); } expect(n.map((q) => q.state)).toEqual(['miss', 'perfect', 'perfect']);
  });
  it('letting go of the raised sword is no blow', () => {
    const h = new Hand(); h.until((v) => v.seg.kind === 'answer'); h.held = { raise: true }; h.frame(); h.held = {}; const n = h.count('move'); h.frame({ slash: { degrees: -90, power: 1, ago: 0 } }); const wants = h.v.seg.notes.some((q) => q.move === 'slash'); expect(h.count('move') - n).toBe(wants ? 1 : 0);
  });
  const stop = (o: Partial<DanceOptions> = {}) => { const h = new Hand(o); let guard = 0; while (h.v.mood !== 'still' && guard++ < 60) { h.until((v) => v.mood === 'still' || v.seg.kind === 'answer', 6); if (h.v.seg.kind === 'answer') { answer(h); h.until((v) => v.seg.kind !== 'answer'); } } expect(h.v.mood).toBe('still'); return h; };
  it('STAI: who stands still wins it, and the blow brings the music back', () => {
    const h = stop(), a = h.v.goal; h.held = { sword: { t: 0, angle: 10, hilt: { x: 0, y: 0 }, tip: { x: 1, y: 0 }, ok: true, cut: null, trouble: null } }; let x = 0; while (h.v.mood === 'still') { x += 25; h.held.sword!.angle = x; h.frame(); } expect(h.v.mood).toBe('sneeze'); h.until((v) => v.beat >= v.seg.poc - 0.1); h.do('slash'); expect(h.count('poc')).toBeGreaterThan(0); expect(h.v.goal).toBeCloseTo(Math.min(PUSH.edge, a + PUSH.poc), 5);
  });
  it('STAI: a step is seen, but not the end of a move that was under way', () => {
    const h = stop(); h.frame(); h.do('left'); h.until((v) => v.beat > v.seg.cut + 1); expect(h.v.mood).toBe('still'); h.do('jump'); expect(h.v.mood).toBe('caught'); const back = h.v.seg.back; expect(Number.isInteger(back)).toBe(true); h.until((v) => v.beat >= back + 0.05); expect(h.v.mood).toBe('dance');
  });
  it('STAI with the body: noise and swaying are forgiven, a walk and a swing are not', () => {
    const run = (f: (s: number, n: number) => { lean?: number; angle?: number }) => { const h = stop({ body: true }); let n = 0; const at = h.now; while (h.v.mood === 'still') { const s = (h.now - at) / 1000, q = f(s, n++); h.frame({ lean: q.lean ?? 0, sword: { t: h.now, angle: q.angle ?? 60, hilt: { x: 0, y: 0 }, tip: { x: 1, y: 1 }, ok: true, cut: null, trouble: null } }); } return h.v.mood; };
    expect(run((s, n) => ({ lean: 0.1 * Math.sin(s * 2) + (n % 2 ? 0.05 : -0.05), angle: 60 + 15 * Math.sin(n * 2.3) }))).toBe('sneeze');
    expect(run((s) => ({ lean: s < 0.5 ? 0.6 * (1 - s * 2) : 0 }))).toBe('sneeze'); expect(run((s) => ({ lean: s > 1.1 ? Math.min(0.8, (s - 1.1) * 2) : 0 }))).toBe('caught'); expect(run((s) => ({ angle: s > 1.1 ? 60 - Math.min(150, (s - 1.1) * 500) : 60 }))).toBe('caught');
  });
  it('the player leads: four different moves throw the beetle on his back, one and the same does not', () => {
    const lead = (m: Move[]) => { const h = new Hand({ part: 2 }); h.until((v) => v.seg.kind === 'lead'); const s = h.v.seg; m.forEach((x, i) => { h.until((v) => v.beat >= s.at + i * s.step); h.do(x); }); h.until((v) => v.seg.kind === 'copy'); h.until((v) => v.seg.kind !== 'copy'); return h; };
    const a = lead(['left', 'jump', 'shield', 'raise']); expect(a.v.seg.kind).toBe('belly'); expect(a.v.beetle.down).toBe(true); expect(a.v.goal).toBeGreaterThan(PUSH.start); const b = lead(['slash', 'slash', 'slash', 'slash']); expect(b.count('copied')).toBe(1); expect(b.v.goal).toBeLessThan(PUSH.start);
  });
  it('body: the way back to the middle counts as the step that was asked for', () => {
    const T = tempo(true); expect(T.gap).toBe(2); const h = new Hand({ body: true }); h.until((v) => v.seg.kind === 'answer'); const n = h.v.seg.notes; expect(n.map((q) => q.move)).toEqual(['left', 'right']); h.until((v) => v.beat >= n[0].at); h.held = { lean: -0.7 }; h.do('left'); h.until((v) => v.beat >= n[1].at + 0.1); h.held = { lean: 0 }; for (let i = 0; i < 20; i++) h.frame(); expect(n.map((q) => q.state !== 'miss' && q.state !== 'wait')).toEqual([true, true]);
  });
  it('gone from the camera: it waits, and goes on when he is back', () => {
    const h = new Hand({ body: true }); h.until((v) => v.seg.kind === 'call'); for (let i = 0; i < 80; i++) h.frame({ trouble: 'missing' }); expect(h.v.state).toBe('paused'); expect(h.v.why).toBe('missing'); for (let i = 0; i < 60; i++) h.frame(); expect(h.v.state).toBe('play');
  });
});

/** npx vitest run src/dans -t numbers --reporter=verbose */
it('numbers', () => {
  for (const [name, s] of [['good', GOOD], ['kid', KID], ['slow', SLOW], ['random', { ...GOOD, only: 'random' }], ['all', { ...GOOD, only: 'all' }], ['slash', { ...GOOD, only: 'slash' }]] as const) for (const body of [false, true]) {
    const r = seeds.map((seed) => game(s as DanceSkill, seed, { body, tries: 3 })); console.log(name, body ? 'body' : 'keys', 'won', r.filter((x) => x.state === 'won').length, 'falls', r.map((x) => x.lost).join(''), 'stars', r.map((x) => x.stats.stars).join(''), 's', r.map((x) => Math.round(x.seconds)).join(' '), 'tangled', r.map((x) => x.stats.tangled).join(''));
  }
});
