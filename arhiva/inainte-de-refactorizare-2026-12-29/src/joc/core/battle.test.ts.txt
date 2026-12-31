import { describe, expect, it } from 'vitest';
import type { Beat, BattleEvent, Level, SwordSample } from '../types.ts';
import { Battle, DIR_DEG, TIMES, undirected } from './battle.ts';

const T = { ro: 'a', en: 'a' };
const level = (phases: Beat[][], over: Partial<Level> = {}): Level => ({
  id: 'dummy', n: 2, arena: 'workshop', title: T, place: T, teaches: T, intro: T, outro: T, hearts: 3, blockTol: 25, cutTol: 35, ghost: 'afterMiss',
  phases: phases.map((beats, i) => ({ id: `p${i}`, title: T, beats })), reward: { id: 'r', name: T, does: T }, ...over,
});
const block = (line = 0, windup = 1200): Beat => ({ kind: 'block', attack: 'claw', line, windup });
const cuts = (...dirs: (keyof typeof DIR_DEG)[]): Beat => ({ kind: 'cut', dirs, window: 2000 });

/** Plays by hand: `sword(t)` says what the camera saw at t; frames at 25 fps arrive `delay` ms late. */
class Rig {
  now = 1e6; log: BattleEvent[] = []; b: Battle; delay = 60;
  sword: (t: number) => Partial<SwordSample> | null = () => ({});
  private queue: SwordSample[] = []; private n = 0;
  constructor(l: Level, hand: 'left' | 'right' = 'right', startPhase = 0) { this.b = new Battle(l, { hand, startPhase }); this.b.start(this.now); }
  step() {
    this.now += 10;
    if (this.n++ % 4 === 0) { const s = this.sword(this.now); if (s) this.queue.push({ t: this.now, angle: 90, hilt: { x: 0, y: 0 }, tip: { x: 0, y: 1.6 }, ok: true, cut: null, trouble: null, ...s }); }
    while (this.queue.length && this.queue[0].t + this.delay <= this.now) this.b.push(this.queue.shift()!);
    this.b.tick(this.now); this.log.push(...this.b.drain());
  }
  run(ms: number) { for (const end = this.now + ms; this.now < end;) this.step(); return this; }
  until(type: BattleEvent['type'], max = 60_000) {
    for (const end = this.now + max; this.now < end;) { const n = this.log.length; this.step(); const e = this.log.slice(n).find(e => e.type === type); if (e) return e; }
    throw new Error(`no ${type}; got ${this.types()}`);
  }
  types() { return this.log.map(e => e.type).join(' '); }
  count(t: BattleEvent['type']) { return this.log.filter(e => e.type === t).length; }
  /** One swing seen on the next frame. */
  cut(degrees: number, onset = this.now) {
    const keep = this.sword; let done = false;
    this.sword = t => { if (done) return keep(t); done = true; return { cut: { dir: 'up', degrees, length: 2, peak: 8, onset, end: t, t, confidence: 0.9 } }; };
    this.run(110); this.sword = keep;
  }
  impact() { const b = this.b.view.beat; if (b?.kind !== 'block' && b?.kind !== 'hold') throw new Error('no attack'); return b.impactAt; }
}

describe('block', () => {
  it('blocks with the sword across the line, tells it at once, and wins', () => {
    const r = new Rig(level([[block()]]));
    r.until('windup'); const at = r.impact();
    expect(r.b.view.beat).toMatchObject({ kind: 'block', line: 0, guard: 90, aligned: true });
    expect(r.until('blocked')).toMatchObject({ perfect: true, line: 0, guard: 90 });
    expect(Math.abs(r.now - at)).toBeLessThanOrEqual(60);
    expect(r.b.view.enemy.mood).toBe('blocked');
    r.until('won');
    expect(r.b.view).toMatchObject({ state: 'won', hearts: 3, enemy: { mood: 'defeated' }, stats: { blocks: 1, blocksOf: 1, heartsLost: 0 } });
  });
  it('is not perfect when 20 degrees off, and hits when 45 off, only after the late frames had their chance', () => {
    const a = new Rig(level([[block()]])); a.sword = () => ({ angle: 110 });
    expect(a.until('blocked')).toMatchObject({ perfect: false, guard: 110 });
    const b = new Rig(level([[block()]])); b.sword = () => ({ angle: 45 });
    b.until('windup'); const at = b.impact(); b.until('hit');
    expect(b.now - at).toBeGreaterThanOrEqual(300);
    expect(b.b.view).toMatchObject({ hearts: 2, enemy: { mood: 'laugh' }, hero: { mood: 'hurt' } });
  });
  it('the sword has no direction: tip down is as good', () => {
    const r = new Rig(level([[block()]])); r.sword = () => ({ angle: -88 });
    expect(r.until('blocked')).toMatchObject({ perfect: true });
  });
  it('judges by capture time: right only near the impact, seen 250 ms later', () => {
    const r = new Rig(level([[block()]])); r.delay = 250; r.until('windup'); const at = r.impact();
    r.sword = t => ({ angle: Math.abs(t - at) < 40 ? 90 : 0 });
    r.until('blocked'); expect(r.count('hit')).toBe(0);
    const s = new Rig(level([[block()]])); s.until('windup'); const to = s.impact();
    s.sword = t => ({ angle: Math.abs(t - to) < 170 ? 0 : 90 });
    s.until('hit');
  });
  it('good just before the impact is good', () => {
    const r = new Rig(level([[block()]])); r.until('windup'); const at = r.impact();
    r.sword = t => ({ angle: t > at - 150 && t < at - 70 ? 90 : 0 });
    r.until('blocked'); expect(r.now).toBeGreaterThanOrEqual(at);
  });
  it('does not punish a sword the camera could not see', () => {
    for (const s of [() => ({ ok: false, angle: 0 }), () => null]) {
      const r = new Rig(level([[block()]])); r.sword = s;
      expect(r.until('blocked')).toMatchObject({ perfect: false }); r.until('won');
      expect(r.b.view.hearts).toBe(3);
    }
  });
  it('feint: only the second line counts', () => {
    const l = level([[{ kind: 'block', attack: 'claw', line: 0, windup: 2000, turn: { line: 90, at: 0.4 } }]]);
    const a = new Rig(l); a.until('windup'); expect(a.until('turn')).toMatchObject({ line: 90 });
    expect(a.b.view.beat).toMatchObject({ line: 90, guard: 0, turned: true }); a.until('hit');
    const b = new Rig(l); b.until('windup'); b.sword = () => ({ angle: 180 }); b.until('blocked');
  });
  it('shows the ghost after a failed block until the next good one', () => {
    const r = new Rig(level([[block(), block(), block()]])); const ghost = () => { const b = r.b.view.beat; return b?.kind === 'block' && b.ghost; };
    r.sword = () => ({ angle: 0 }); r.until('windup'); expect(ghost()).toBe(false);
    r.until('hit'); r.sword = () => ({}); r.until('windup'); expect(ghost()).toBe(true);
    r.until('blocked'); r.until('windup'); expect(ghost()).toBe(false);
  });
  it('two blows in a row come as one move; level 1 leaves room to breathe', () => {
    const gap = (n: 1 | 2) => { const r = new Rig(level([[block(), block()]], { n })); r.until('blocked'); const t = r.now; r.until('windup'); const g = r.now - t; r.until('won'); expect(r.b.view.hearts).toBe(3); return g; };
    expect(gap(2)).toBeLessThanOrEqual(300); expect(gap(1)).toBeGreaterThanOrEqual(TIMES.blocked + 450);
  });
  it('level 1 gives a failed guard again before the next idea, twice at most', () => {
    const lines = (good: number) => { const r = new Rig(level([[block(0), block(90)]], { n: 1, hearts: 9 })); r.sword = () => ({ angle: r.count('hit') < good ? 45 : 90 }); r.until('won'); return r.log.flatMap(e => (e.type === 'windup' ? [e.line] : [])); };
    expect(lines(0)).toEqual([0, 90, 90, 90]); expect(lines(1)).toEqual([0, 0, 90, 90, 90]); expect(lines(9)).toEqual([0, 0, 0, 90, 90, 90]);
  });
});

describe('hold', () => {
  const l = level([[{ kind: 'hold', attack: 'fire', line: 0, windup: 1200, hold: 2000, sweep: 60 }]]);
  const follow = (at: number, t: number) => 90 + 60 * Math.max(0, Math.min(1, (t - at) / 2000));
  it('follows the turning line to the end', () => {
    const r = new Rig(l); r.until('windup'); const at = r.impact(); r.sword = t => ({ angle: follow(at, t) });
    r.until('blocked'); expect(r.b.view.enemy.mood).toBe('strike');
    r.run(1000); expect(r.b.view.beat).toMatchObject({ kind: 'hold', aligned: true });
    r.until('holdEnd'); expect(r.now - at).toBeGreaterThanOrEqual(2000); r.until('won');
    expect(r.b.view.stats).toMatchObject({ blocks: 1, blocksOf: 1 });
  });
  it('standing still loses it, with one heart', () => {
    const r = new Rig(l); r.until('blocked'); r.until('hit'); r.until('won');
    expect(r.count('holdEnd')).toBe(0); expect(r.b.view).toMatchObject({ hearts: 2, stats: { blocks: 0, blocksOf: 1 } });
  });
  it('forgives short losses and unseen moments', () => {
    const r = new Rig(l); r.until('windup'); const at = r.impact();
    r.sword = t => { const d = t - at; return { angle: d > 300 && d < 680 ? 0 : follow(at, t), ok: !(d > 900 && d < 1700) }; };
    r.until('holdEnd'); expect(r.count('hit')).toBe(0);
  });
});

describe('cut', () => {
  it('plates one by one, right directions', () => {
    const r = new Rig(level([[cuts('right', 'down-left')]])); r.until('open');
    expect(r.b.view).toMatchObject({ beat: { kind: 'cut', dir: 'right', step: 0, of: 2, any: false }, enemy: { mood: 'dizzy', cut: 0, plates: 2 } });
    r.run(200); r.cut(20); expect(r.b.view.enemy).toMatchObject({ mood: 'cut', cut: 1 });
    r.until('open'); r.run(200); r.cut(-135); r.until('won');
    expect(r.b.view.stats).toMatchObject({ cuts: 2, cutsMissed: 0, heartsLost: 0 });
  });
  it('raising the sword is no mistake, sideways or straight back', () => {
    for (const [deg, rest] of [[90, 400], [180, 400], [180, 1200]]) {
      const r = new Rig(level([[cuts('right')]])); r.until('open'); r.run(100);
      r.cut(deg); r.run(rest); r.cut(0); expect(r.count('cut'), `${deg}/${rest}`).toBe(1); expect(r.b.view.stats.cutsMissed).toBe(0);
    }
  });
  it('a wrong direction leaves the plate open and is told when nothing better follows; its return stroke is not a second miss', () => {
    const r = new Rig(level([[cuts('right')]])); r.until('open'); r.run(200);
    r.cut(90); r.run(100); r.cut(-90); expect(r.count('missed')).toBe(0); r.run(800);
    expect(r.log.filter(e => e.type === 'missed')).toEqual([{ type: 'missed', why: 'direction' }]);
    r.cut(0); expect(r.count('cut')).toBe(1); expect(r.count('open')).toBe(1);
  });
  it('the second wrong swing is a mistake at once, and counts once', () => {
    const r = new Rig(level([[{ kind: 'cut', dirs: ['right'], window: 4000 }]])); r.until('open'); r.run(100);
    r.cut(180); r.run(500); expect(r.count('missed')).toBe(0); r.cut(180); expect(r.count('missed')).toBe(1);
    r.run(100); r.cut(90); r.run(1500); expect(r.count('missed')).toBe(1);
  });
  it('ignores a swing begun before the plate opened', () => {
    const r = new Rig(level([[cuts('right')]])); r.until('open'); r.cut(0, r.now - 200);
    expect(r.count('cut')).toBe(0); r.run(300); r.cut(0); expect(r.count('cut')).toBe(1);
  });
  it('time out: opens again with a longer window, never costs a heart; after 3 misses anything goes', () => {
    const r = new Rig(level([[cuts('up')]])); r.until('open'); const t = r.now;
    expect(r.until('missed')).toMatchObject({ why: 'time' }); const first = r.now - t; r.until('open'); const t2 = r.now;
    r.until('missed'); expect(r.now - t2 - first).toBeCloseTo(1000, -2);
    r.until('open'); r.run(100); r.cut(0); r.run(800); expect(r.b.view.beat).toMatchObject({ kind: 'cut', any: true });
    r.run(300); r.cut(200); r.until('won'); expect(r.b.view).toMatchObject({ hearts: 3, stats: { cuts: 1, cutsMissed: 3 } });
  });
});

describe('flow', () => {
  it('no hearts: lost, retry starts the same phase again with full hearts and the plates of its beginning', () => {
    const r = new Rig(level([[cuts('up')], [cuts('up'), block(), block()]], { hearts: 2 }));
    r.until('open'); r.run(100); r.cut(90); r.until('open'); r.run(100); r.cut(90); r.sword = () => ({ angle: 0 });
    r.until('lost'); expect(r.b.view).toMatchObject({ state: 'lost', hearts: 0, phase: 1, enemy: { cut: 2 } });
    const ms = r.b.view.stats.ms; r.run(5000); expect(r.b.view.stats.ms).toBe(ms);
    r.b.retry(r.now); r.sword = () => ({});
    expect(r.b.view).toMatchObject({ state: 'fight', hearts: 2, phase: 1, enemy: { cut: 1 }, stats: { retries: 1 } });
    r.until('open'); r.run(100); r.cut(90); r.until('won'); expect(r.b.view.enemy.cut).toBe(2);
  });
  it('retry does not repeat what was said before the first attack, only what comes later', () => {
    const say = { kind: 'say', who: 'helper', text: T, ms: 3000 } as const;
    const r = new Rig(level([[say, say, block(), say, block()]], { hearts: 1 })); r.sword = () => ({ angle: 0 }); r.until('lost'); expect(r.count('say')).toBe(2);
    const t = r.now; r.b.retry(r.now); r.sword = () => ({}); r.until('windup'); expect(r.now - t).toBeLessThan(1400); expect(r.count('say')).toBe(2);
    r.until('won'); expect(r.count('say')).toBe(3);
  });
  it('pause by the user gives the whole move again: the hand was on the button', () => {
    const r = new Rig(level([[block(0, 2000)]])); r.until('windup'); r.run(500); const at = r.impact(), no = r.b.view.beatNo;
    r.b.pause(r.now, 'user'); r.run(3000); expect(r.b.view).toMatchObject({ state: 'paused', why: 'user' });
    const k = r.b.view.beat as { k: number }; expect(k.k).toBeCloseTo(0.25, 1);
    r.b.resume(r.now); expect(r.impact()).toBe(at + 3500); expect(r.b.view.beatNo).toBe(no + 1);
    r.until('blocked'); expect(Math.abs(r.now - at - 3500)).toBeLessThanOrEqual(60);
  });
  it('pause by the user: a hold starts again, a plate opens again, speech goes on', () => {
    const h = new Rig(level([[{ kind: 'hold', attack: 'fire', line: 0, windup: 1200, hold: 2000, sweep: 0 }]])); h.until('blocked'); h.run(1000);
    h.b.pause(h.now, 'user'); h.run(500); h.b.resume(h.now); const at = h.impact(); h.sword = t => ({ angle: at - t > 200 ? 0 : 90 }); h.until('won'); expect(h.b.view).toMatchObject({ hearts: 3, stats: { blocks: 1, blocksOf: 1 } });
    const c = new Rig(level([[cuts('up')]])); c.until('open'); c.run(1500); c.b.pause(c.now, 'user'); c.run(500); c.b.resume(c.now); c.until('open'); expect(c.b.view.beat).toMatchObject({ left: 1 });
    const s = new Rig(level([[{ kind: 'say', who: 'helper', text: T, ms: 3000 }, block()]])); s.until('say'); s.run(2000); s.b.pause(s.now, 'user'); s.run(500); s.b.resume(s.now); const t = s.now;
    s.until('windup'); expect(s.now - t).toBeLessThan(1500); expect(s.count('say')).toBe(1);
  });
  it('after a pause of the user the player must stand still again, however long he did before it', () => {
    const r = new Rig(level([[block(0, 2000)]])); r.until('windup'); r.sword = () => ({ trouble: 'missing', ok: false }); r.until('pause');
    r.sword = () => ({}); r.run(500); r.b.pause(r.now, 'user'); r.run(2000); r.b.pause(r.now, 'close');
    const t = r.now; r.until('resume'); expect(r.now - t).toBeGreaterThanOrEqual(1200);
  });
  it('nobody in the picture: pauses, and gives the beat again when the child is back', () => {
    const r = new Rig(level([[block(0, 2000)]])); r.until('windup'); const no = r.b.view.beatNo; r.run(400);
    r.sword = () => ({ trouble: 'missing', ok: false }); r.until('pause'); r.run(4000);
    expect(r.b.view).toMatchObject({ state: 'paused', why: 'missing' });
    r.sword = () => ({}); const t = r.now; r.until('resume'); expect(r.now - t).toBeGreaterThanOrEqual(1200);
    expect(r.b.view.beatNo).toBe(no + 1); expect(r.impact() - r.now).toBeGreaterThan(1900);
    r.until('won'); expect(r.b.view.hearts).toBe(3);
  });
  it('a short trouble does not pause', () => {
    const r = new Rig(level([[block(0, 2000)]])); r.until('windup'); r.sword = () => ({ trouble: 'close' }); r.run(500);
    r.sword = () => ({}); r.until('won'); expect(r.count('pause')).toBe(0);
  });
  it('speech waits its time or is skipped', () => {
    const l = level([[{ kind: 'say', who: 'helper', text: T, ms: 3000 }, block()]]);
    const a = new Rig(l); a.until('say'); const t = a.now; a.until('windup'); expect(a.now - t).toBeGreaterThanOrEqual(3000);
    const b = new Rig(l); b.until('say'); const u = b.now; b.b.skipSay(b.now); b.until('windup'); expect(b.now - u).toBeLessThan(500);
  });
  it('left hand: everything mirrored', () => {
    const l = level([[{ kind: 'block', attack: 'claw', line: 45, windup: 2000, turn: { line: 30, at: 0.3 } }, { kind: 'hold', attack: 'fire', line: 0, windup: 1200, hold: 2000, sweep: 40 }, cuts('down-left', 'up')]]);
    const r = new Rig(l, 'left'); expect(r.until('windup')).toMatchObject({ line: 135 }); expect(r.until('turn')).toMatchObject({ line: 150 });
    r.sword = () => ({ angle: 60 }); r.until('blocked'); r.sword = () => ({ angle: 75 });
    r.until('blocked'); r.run(1000); const b = r.b.view.beat; expect(b?.kind === 'hold' && undirected(b.line, 160)).toBeLessThan(5);
    expect(r.until('open')).toMatchObject({ dir: 'down-right' });
  });
  it('can start at a later phase', () => {
    const r = new Rig(level([[cuts('up', 'down')], [block()]]), 'right', 1); expect(r.until('phase')).toMatchObject({ index: 1 });
    expect(r.b.view.enemy).toMatchObject({ cut: 2, plates: 2 }); r.until('won');
  });
});
