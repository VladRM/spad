import { describe, expect, it } from 'vitest';
import { HERO, PLATE, TAIL_Y } from '../frame.ts';
import type { Intent, Part, Side, Threat, ThreatId, TitanEvent } from '../types.ts';
import { FIGURES } from './director.ts';
import { LINES } from './lines.ts';
import { Titan } from './sim.ts';
import type { Options } from './threats.ts';
import { DIRECTOR, EDGE, FINAL, INPUT, MAST, MOVE, SHIELD, STORM, THREAT } from './tuning.ts';

/** Spinarea driven by hand at 60 pictures a second; nothing comes by itself unless `quiet` is false. */
class Rig {
  f: Titan; now = 1e6; events: TitanEvent[] = []; held: Partial<Intent> = {}; camera = 0;
  constructor(o: { part?: Part; seed?: number; camera?: number; quiet?: boolean } = {}) {
    this.f = new Titan({ seed: o.seed ?? 1, hand: 'right', part: o.part }); this.camera = o.camera ?? 0; this.f.start(this.now);
    this.until(() => this.f.view.state === 'play', 4); this.events.length = 0; if (o.quiet !== false) this.hush();
  }
  hush() { const d = this.f.director as unknown as { plan(): void; floor(): void }; d.plan = d.floor = () => {}; }
  intent(i: Partial<Intent> = {}): Intent { return { t: this.now, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null, ...this.held, ...i }; }
  frame(once: Partial<Intent> = {}) { this.now += 1000 / 60; this.f.push(this.intent({ t: this.now - this.camera, ...once })); this.f.tick(this.now); this.events.push(...this.f.drain()); }
  run(seconds: number) { for (let i = 0; i < Math.round(seconds * 60); i++) this.frame(); }
  until(ok: () => boolean, seconds = 10) { for (let i = 0; i < seconds * 60; i++) { if (ok()) return true; this.frame(); } return ok(); }
  begin(kind: ThreatId, o: Options = {}) { return this.f.threats.begin(kind, { mast: (['A', 'B', 'D'] as const)[this.f.part], ...o }); }
  has(type: TitanEvent['type']) { return this.events.some(e => e.type === type); }
  all<T extends TitanEvent['type']>(type: T) { return this.events.filter((e): e is Extract<TitanEvent, { type: T }> => e.type === type); }
  /** Seconds until the first threat touches him. */
  get due() { return this.f.threats.soonest; }
  get v() { return this.f.view; }
  first<K extends ThreatId>(kind: K) { return this.v.threats.find((q): q is Extract<Threat, { kind: K }> => q.kind === kind); }
  /** Raises the sword for so long. */
  raise(seconds: number) { this.held = { raise: true }; this.run(seconds); this.held = {}; this.frame(); }
  kill(id: 'A' | 'B' | 'C' | 'D') { this.f.masts.hit(id, 99, 3, false); }
}
const slash = (degrees = -90) => ({ slash: { degrees, power: 0.6, ago: 0 } }), dash = (dir: -1 | 1) => ({ dash: { dir, ago: 0 } }), jump = { jump: { ago: 0 } };

describe('moving on the living floor', () => {
  it('a dash goes its way, runs on while the step is held', () => {
    const r = new Rig(); r.frame(dash(1)); r.run(0.6); expect(r.v.hero.x).toBeCloseTo(HERO.dash, 1); r.held = { move: -1 }; r.frame(dash(-1)); r.run(1); expect(r.v.hero.x).toBeLessThan(-HERO.run * 0.5);
  });
  it('slides downhill: gently about 1 unit/s, 2.2 at the steepest; a run beats it easily, a level floor holds', () => {
    for (const [tilt, speed] of [[0.1, 1], [-PLATE.tilt, -2.2], [0, 0]]) { const r = new Rig(); r.f.tilt.lean(tilt, 0.1); r.run(2); expect(r.v.hero.slip).toBeGreaterThan(speed - 0.25); expect(r.v.hero.slip).toBeLessThan(speed + 0.25); }
    const r = new Rig(); r.f.tilt.lean(PLATE.tilt, 0.1); r.run(1.4); const x = r.v.hero.x; r.held = { move: -1 }; r.run(0.6); expect(r.v.hero.x).toBeLessThan(x - 0.6);
  });
  it('one step uphill holds him for a while', () => { const r = new Rig(); r.f.tilt.lean(0.15, 0.1); r.run(1.5); const x = r.v.hero.x; r.frame(dash(-1)); r.run(0.8); expect(r.v.hero.x).toBeLessThan(x - HERO.dash * 0.85); r.run(1); expect(r.v.hero.slip).toBeGreaterThan(1); });
  it('the tilt is announced: event and `coming` before the floor moves', () => {
    const r = new Rig(); r.f.tilt.lean(0.15); r.run(0.6); expect(r.all('tilt')[0].to).toBe(0.15); expect(Math.abs(r.v.tilt)).toBeLessThan(0.03); expect(r.v.coming).toBeGreaterThan(0.08);
  });
  it('jump and squat; the shield slows, the raised sword halves the speed and allows no shield', () => {
    const r = new Rig(); r.frame(jump); let top = 0; while (!r.has('land')) { r.frame(); top = Math.max(top, r.v.hero.y); } expect(top).toBeCloseTo(HERO.jump, 1);
    const speed = (held: Partial<Intent>) => { const q = new Rig(); q.held = { move: 1, ...held }; q.run(0.7); return q.v.hero.v; };
    expect(speed({})).toBeCloseTo(HERO.run, 0); expect(speed({ raise: true }) / speed({})).toBeCloseTo(MOVE.raise, 1); expect(speed({ shield: true })).toBeLessThan(HERO.run * 0.7);
  });
});

describe('the edge', () => {
  it('no dash carries him over; sliding takes a clear while, with a word; then he hangs, loses a heart, is pulled back and is safe', () => {
    const r = new Rig(); r.f.hero.x = 5; r.frame(dash(1)); r.run(0.35); expect(r.v.hero.x).toBeLessThanOrEqual(PLATE.edge - EDGE.strip + 0.05);
    r.f.tilt.lean(PLATE.tilt, 0.1); r.until(() => r.f.hero.slip > 1.5 && r.f.hero.tottering); r.f.hero.x = PLATE.edge - EDGE.strip; const t = r.now; r.frame(); expect(r.v.hint).toBe('left'); r.until(() => r.has('hurt'));
    expect(r.now - t).toBeGreaterThan(1000); expect(r.all('hurt')[0]).toMatchObject({ threat: 'edge', hearts: 4 }); r.frame(); expect(r.v.hero.act).toBe('over');
    r.f.tilt.flat(); r.run(EDGE.hang + EDGE.pull + 0.4); expect(r.v.hero.act).toBe('move'); expect(r.v.hero.x).toBeCloseTo(EDGE.to, 0); expect(r.v.hero.safe).toBe(true); expect(r.v.hero.hearts).toBe(4);
  });
  it('who steps back in time stays', () => { const r = new Rig(); r.f.hero.x = 6; r.f.tilt.lean(PLATE.tilt, 0.1); r.run(1); r.held = { move: -1 }; r.frame(dash(-1)); r.run(1); expect(r.v.hero.hearts).toBe(5); expect(r.v.hero.x).toBeLessThan(5); });
});

describe('lightning from the sky', () => {
  it('comes after 0.35, 1.1 and 2.1 s, never without a full sky, which refills in 3.5 s', () => {
    const r = new Rig(); r.held = { raise: true }; const at: number[] = [], t = r.now; for (let i = 0; i < 180; i++) { const n = r.all('catch').length; r.frame(); if (r.all('catch').length > n) at.push((r.now - t) / 1000); }
    STORM.at.forEach((s, i) => expect(at[i]).toBeCloseTo(s, 1)); expect(at.length).toBe(3); expect(r.v.storm.held).toBe(3); expect(r.has('raise')).toBe(true);
    r.held = {}; r.frame(slash()); r.run(1); r.raise(0.5); expect(r.all('catch').length).toBe(3); const s = new Rig(); s.raise(0.5); s.frame(slash()); const z = s.now; s.until(() => s.v.storm.sky >= 1); expect((s.now - z) / 1000).toBeCloseTo(STORM.refill, 0);
  });
  it('he may lower the sword and move; it lasts about 6 s, then it is gone', () => { const r = new Rig(); r.raise(0.5); r.held = { move: 1 }; r.run(0.8); r.held = {}; expect(r.v.storm.held).toBe(1); r.run(4); expect(r.v.storm.held).toBe(1); r.run(2); expect(r.v.storm.held).toBe(0); expect(r.has('spill')).toBe(true); });
  it('the next blow throws it: one, two, three do 1, 2.3, 4.2', () => {
    const hurt = (s: number) => { const r = new Rig(); r.raise(s); r.frame(slash()); r.run(0.6); expect(r.all('throw')[0].to).toBe('A'); return MAST.hp.A - r.f.masts.get('A').hp; };
    const [a, b, c] = [hurt(0.5), hurt(1.3), hurt(2.3)]; expect(a).toBeCloseTo(STORM.damage[0]); expect(b).toBeGreaterThan(2 * a); expect(c).toBeGreaterThan(3 * a); expect(c).toBeGreaterThan(b + a);
  });
  it('the direction chooses the mast; a steep blow takes the loading or the nearest one; a dead side is forgiven', () => {
    const to = (degrees: number, before?: (r: Rig) => void) => { const r = new Rig({ part: 1 }); before?.(r); r.raise(0.5); r.frame(slash(degrees)); return r.all('throw')[0].to; };
    expect(to(-135)).toBe('B'); expect(to(-40)).toBe('C'); expect(to(180)).toBe('B'); expect(to(0)).toBe('C');
    expect(to(-90, r => { r.f.hero.x = 3; })).toBe('C'); expect(to(-95, r => { r.f.hero.x = -3; })).toBe('B'); expect(to(-90, r => { r.f.hero.x = 3; r.begin('zap', { mast: 'B' }); })).toBe('B');
    expect(to(-135, r => { r.f.masts.get('B').view.state = 'gone'; })).toBe('C');
  });
  it('a mast hit while it loads is dizzy, takes double, and its lightning never comes', () => {
    const r = new Rig(); r.raise(0.5); r.begin('zap'); r.run(0.5); expect(r.v.masts[0].load).toBeGreaterThan(0.2); r.frame(slash()); r.run(0.6);
    expect(r.all('mastHit')[0].loading).toBe(true); expect(r.v.masts[0].state).toBe('stunned'); expect(MAST.hp.A - r.f.masts.get('A').hp).toBeCloseTo(MAST.loading); r.run(2); expect(r.has('strike')).toBe(false); expect(r.v.hero.hearts).toBe(5); r.run(1); expect(r.v.masts[0].state).toBe('awake');
  });
  it('steals the golden lightning: raised shortly before it lands with an empty sword = +2; too long before = hurt, and everything is spilled', () => {
    const go = (left: number, sky: number) => { const r = new Rig(); r.f.storm.sky = sky; r.begin('zap'); r.until(() => r.due < left); r.held = { raise: true }; r.until(() => r.has('steal') || r.has('hurt')); return r; };
    const a = go(0.3, 0); expect(a.all('steal')[0]).toMatchObject({ held: 2, mast: 'A' }); expect(a.v.hero.hearts).toBe(5); expect(go(1, 1).all('steal')[0].held).toBe(3);
    const b = go(1.5, 1); expect(b.has('steal')).toBe(false); expect(b.v.hero.hearts).toBe(4); expect(b.has('spill')).toBe(true); expect(b.v.storm.held).toBe(0);
    const c = new Rig(); c.raise(0.5); c.begin('zap'); c.until(() => c.due < 0.4); c.held = { raise: true }; c.run(1); expect(c.has('steal')).toBe(false); expect(c.v.hero.hearts).toBe(4);
  });
});

describe('what comes, and what helps', () => {
  /** [threat, name of the answer, seconds before the touch, once, held, event] */
  const cases: [ThreatId, string, number, Partial<Intent>, Partial<Intent>, TitanEvent['type']][] = [
    ['zap', 'a step', 0.4, dash(1), {}, 'evade'], ['zap', 'the shield', 0.4, {}, { shield: true }, 'reflect'], ['zap', 'the raised sword', 0.4, {}, { raise: true }, 'steal'],
    ['crate', 'a jump', 0.3, jump, {}, 'evade'], ['crate', 'a cut', 0.3, slash(0), {}, 'cut'], ['wave', 'a jump', 0.3, jump, {}, 'evade'], ['tail', 'a squat', 0.3, {}, { duck: true }, 'evade'],
    ['flea', 'a cut', 0.25, slash(0), {}, 'cut'], ['flea', 'the shield', 0.4, {}, { shield: true }, 'absorb'], ['flea', 'a step', 0.4, dash(1), {}, 'evade'],
  ];
  for (const [id, name, left, once, held, event] of cases) it(`${id}: hurts who stands there, not after ${name}`, () => {
    const a = new Rig(); a.begin(id); a.run(4.5); expect(a.v.hero.hearts).toBe(4); expect(a.all('hurt')[0].threat).toBe(id);
    const b = new Rig(); b.begin(id); b.until(() => b.due < left); b.held = held; b.frame(once); b.run(0.8); b.held = {}; b.run(1.8); expect(b.v.hero.hearts).toBe(5); expect(b.has(event)).toBe(true); expect(b.v.threats.length).toBe(0);
  });
  it('the wrong answer does not help', () => {
    const wrong: [ThreatId, Partial<Intent>, Partial<Intent>][] = [['wave', {}, { duck: true }], ['wave', {}, { shield: true }], ['wave', slash(), {}], ['crate', {}, { shield: true }], ['crate', {}, { duck: true }], ['tail', jump, {}], ['tail', {}, { shield: true }], ['tail', dash(1), {}], ['zap', jump, {}], ['zap', {}, { duck: true }], ['zap', slash(), {}], ['flea', {}, { duck: true }]];
    for (const [id, once, held] of wrong) { const r = new Rig(); r.begin(id); r.until(() => r.due < 0.35); r.held = held; r.frame(once); r.run(1.5); expect(r.v.hero.hearts, `${id} ${JSON.stringify({ ...once, ...held })}`).toBe(4); }
  });
  it('the spot follows him, stops, and is warned about long enough', () => {
    const r = new Rig(); r.begin('zap'); r.held = { move: 1 }; r.run(0.6); expect(Math.abs(r.first('zap')!.x - r.v.hero.x)).toBeLessThan(0.1); r.held = {}; r.until(() => r.has('lock')); const x = r.first('zap')!.x; expect(r.due).toBeCloseTo(THREAT.lock, 1); r.frame(dash(-1)); r.run(0.3); expect(r.first('zap')!.x).toBe(x);
  });
  it('a pair of spots leaves one side free', () => { for (const [dir, hearts] of [[-1, 5], [1, 4]] as const) { const r = new Rig({ part: 2 }); r.begin('zap'); r.begin('zap', { dx: THREAT.twin }); r.until(() => r.due < 0.4); r.frame(dash(dir)); r.run(1); expect(r.v.hero.hearts).toBe(hearts); } });
  it('the shield: crossed early it only holds and is used up, it breaks', () => {
    const r = new Rig(); r.held = { shield: true }; r.begin('zap'); r.run(2.2); expect(r.all('absorb')[0].energy).toBeLessThan(0.3); expect(r.has('reflect')).toBe(false); r.begin('zap'); r.run(2.2); expect(r.all('absorb').length).toBe(1); expect(r.v.hero.hearts).toBeLessThan(5);
    const s = new Rig(); s.begin('zap'); s.until(() => s.due < 0.3); s.held = { shield: true }; s.run(0.6); expect(s.all('mastHit')[0].mast).toBe('A'); expect(s.v.hero.shield.energy).toBeCloseTo(1 - SHIELD.back, 0);
  });
  it('crates come from the high side and pass under a jump; the event of a cut carries the angle of the blow', () => {
    for (const side of ['L', 'R'] as Side[]) {
      const r = new Rig({ part: 1 }); r.begin('crate', { side }); r.until(() => r.first('crate')?.stage === 'hit'); r.run(0.3); expect(Math.sign(r.first('crate')!.v)).toBe(side === 'L' ? 1 : -1);
      r.until(() => r.due < 0.25); r.frame(slash(-123)); expect(r.all('cut')[0]).toMatchObject({ what: 'crate', degrees: -123, combo: 1 }); expect(r.v.threats.length).toBe(0); r.run(2); expect(r.v.hero.hearts).toBe(5);
    }
  });
  it('a blow reaches farther to its own side', () => { const cut = (deg: number) => { const r = new Rig(); r.begin('crate', { side: 'R' }); r.until(() => r.v.threats.some(q => q.kind === 'crate' && q.x < 2.6)); r.frame(slash(deg)); return r.has('cut'); }; expect(cut(0)).toBe(true); expect(cut(180)).toBe(false); });
  it('the tail passes above a squatting hero', () => { expect(TAIL_Y).toBeGreaterThan(HERO.ducked); const r = new Rig({ part: 2 }); r.begin('tail', { side: 'L' }); r.until(() => r.first('tail')?.stage === 'hit'); const x = r.first('tail')!.x; r.frame(); expect(x).toBeLessThan(-7); expect(r.first('tail')!.x).toBeGreaterThan(x); });
  it('after being hurt he is safe for a while; cuts in a row are a combo', () => {
    const r = new Rig(); r.begin('zap'); r.until(() => r.has('hurt')); r.begin('flea').t = 9; r.run(1.2); expect(r.v.hero.hearts).toBe(4);
    const c = new Rig(); for (const _ of [1, 2]) { c.begin('flea'); c.until(() => c.due < 0.2); c.frame(slash()); c.run(0.5); } expect(c.v.combo).toBe(2); expect(c.v.stats.best).toBe(2);
  });
});

describe('a camera sees late', () => {
  const lag = 90, sure = () => { const r = new Rig({ camera: lag }); r.run(1); return r; };
  it('is recognised by its samples; keys are not', () => { expect(sure().f.camera).toBe(true); const k = new Rig(); k.run(1); expect(k.f.camera).toBe(false); });
  for (const [id, once] of [['zap', { dash: { dir: 1 as const, ago: 170 } }], ['wave', { jump: { ago: 170 } }], ['crate', { jump: { ago: 170 } }], ['crate', { slash: { degrees: 0, power: 1, ago: 170 } }], ['flea', { slash: { degrees: 0, power: 1, ago: 170 } }], ['flea', { dash: { dir: 1 as const, ago: 170 } }]] as const) it(`${id}: a ${Object.keys(once)[0]} that began in time and arrives after the touch counts, a later one does not`, () => {
    for (const late of [false, true]) {
      const r = sure(); r.begin(id); r.until(() => r.f.threats.doubt); r.run(0.05); expect(r.has('hurt')).toBe(false); if (late) { r.now += 30; r.frame(id === 'wave' ? { t: r.now + 15, jump: { ago: 0 } } : {}); } else r.frame(once as Partial<Intent>);
      r.run(1); expect(r.v.hero.hearts).toBe(late ? 4 : 5);
    }
  });
  it('damage waits for the camera, hardly at all for keys', () => {
    const wait = (r: Rig) => { r.begin('zap'); r.until(() => r.has('strike')); const t = r.now; r.until(() => r.has('hurt')); return r.now - t; };
    expect(wait(sure())).toBeGreaterThan(INPUT.graceMs - 20); expect(wait(new Rig())).toBeLessThan(60);
  });
});

describe('a dead mast', () => {
  it('falls slowly; it is cut along the blow, or avoided by a step, else it costs a heart, but never the last one', () => {
    const go = (what: 'cut' | 'step' | 'nothing', hearts = 5) => { const r = new Rig(); r.f.hero.hearts = hearts; r.kill('A'); r.until(() => (r.first('fall')?.angle ?? 0) > (what === 'step' ? 0.4 : 0.2)); if (what === 'cut') r.frame(slash(-30)); if (what === 'step') r.frame(dash(1)); r.until(() => r.f.threats.fallen !== null || r.has('lurch') || r.f.masts.get('A').view.state === 'gone'); return r; };
    const c = go('cut'); expect(c.all('cut')[0]).toMatchObject({ what: 'mast', mast: 'A', degrees: -30 }); expect(go('step').v.hero.hearts).toBe(5); expect(go('nothing').v.hero.hearts).toBe(4); const one = go('nothing', 1); expect(one.v.hero.hearts).toBe(1); expect(one.v.state).toBe('play');
  });
  it('the window for the cut is wide, and the word shows in it', () => { const r = new Rig(); r.kill('A'); r.until(() => r.v.hint === 'cut'); const t = r.now; expect(r.v.pace).toBeLessThan(0.7); r.until(() => r.has('strike')); expect(r.now - t).toBeGreaterThan(1500); });
  it('then the giant throws him on: 3 s without danger, a heart back, the next part, nothing left from before', () => {
    const r = new Rig(); r.f.hero.hearts = 3; r.f.hero.x = 3; r.kill('A'); r.until(() => r.v.hint === 'cut'); r.frame(slash()); r.until(() => r.has('lurch'));
    expect(r.v.part).toBe(1); expect(r.v.hero.act).toBe('fly'); expect(r.v.masts.map(m => m.state)).toEqual(['gone', 'awake', 'awake', 'asleep']); const t = r.now; let top = 0; r.until(() => { top = Math.max(top, r.v.hero.y); return r.v.lurch === null; }); expect((r.now - t) / 1000).toBeCloseTo(3, 0); expect(top).toBeGreaterThan(3);
    expect(r.v.hero.hearts).toBe(4); expect(r.v.hero.x).toBeCloseTo(0, 1); expect(r.all('part')[0].index).toBe(1);
  });
  it('in the second part the fight goes on until both are down', () => { const r = new Rig({ part: 1 }); r.kill('B'); r.until(() => r.v.hint === 'cut'); r.frame(slash()); r.run(2.5); expect(r.has('lurch')).toBe(false); expect(r.f.open).toBe(true); r.kill('C'); r.until(() => r.v.hint === 'cut'); r.frame(slash()); expect(r.until(() => r.has('lurch'), 4)).toBe(true); });
  it('the last one waits and cannot fail: a cut, later any move, in the end by itself; then he has won', () => {
    const go = (after: number, once: Partial<Intent>) => { const r = new Rig({ part: 2 }); r.kill('D'); r.until(() => r.f.finalFor >= after, 40); r.frame(once); const cut = r.has('cut'); r.until(() => r.has('cut'), 20); const t = r.f.finalFor; expect(r.until(() => r.v.state === 'won', 15)).toBe(true); expect(r.v.hero.hearts).toBe(5); expect(r.has('won')).toBe(true); return { cut, t }; };
    expect(go(0.2, slash()).cut).toBe(true); expect(go(1, jump).cut).toBe(false); expect(go(FINAL.any + 0.2, jump).cut).toBe(true); expect(go(0.2, {}).cut).toBe(false);
  });
});

describe('the course', () => {
  it('no hearts = lost; again = the same part, full hearts, whole but weaker masts', () => {
    const r = new Rig({ part: 1 }); r.f.masts.get('B').hp = 2; r.f.hero.hearts = 1; r.begin('zap'); r.until(() => r.v.state === 'lost'); expect(r.has('lost')).toBe(true); r.run(1); r.f.retry(r.now); r.frame();
    expect(r.v.state).toBe('play'); expect(r.v.part).toBe(1); expect(r.v.hero.hearts).toBe(5); expect(r.v.masts[1].hp).toBe(1); const hp = r.f.masts.get('B').hp; r.f.masts.hit('B', 1, 1, false); expect(hp - r.f.masts.get('B').hp).toBeGreaterThan(1.2);
  });
  it('waits when nobody is there, and nothing hits who comes back', () => {
    const r = new Rig(); r.begin('zap'); r.until(() => r.due < 0.9); r.held = { trouble: 'missing' }; r.run(1); expect(r.v.state).toBe('paused'); expect(r.v.why).toBe('missing'); const t = r.v.time; r.run(3); expect(r.v.time).toBe(t);
    r.held = {}; r.until(() => r.v.state === 'play'); expect(r.v.threats.length).toBe(0); r.run(1); expect(r.v.hero.hearts).toBe(5);
  });
  it('a pause while the mast falls: it falls again', () => { const r = new Rig(); r.kill('A'); r.until(() => r.v.hint === 'cut'); r.f.pause(r.now, 'user'); r.run(1); r.f.resume(r.now); expect(r.v.threats.length).toBe(0); expect(r.until(() => r.v.hint === 'cut', 5)).toBe(true); });
});

describe('words', () => {
  it('whoever does what the small word says, at once, is safe; it shows the first time and after he was hurt', () => {
    let words = new Set<string>();
    for (const part of [0, 1, 2] as const) for (let seed = 1; seed <= 8; seed++) {
      const r = new Rig({ part, seed, quiet: false }); let last: string | null = null, until = 0;
      for (let i = 0; i < 60 * 25 && r.v.state === 'play'; i++) {
        const w = r.v.hint, once: Partial<Intent> = {}; r.held = r.now < until ? r.held : {};
        if (w && w !== last) {
          words.add(w); const hurt = r.all('hurt').length;
          if (w === 'jump') Object.assign(once, jump); else if (w === 'duck') { r.held = { duck: true }; until = r.now + 1200; } else if (w === 'cut' || w === 'throw') Object.assign(once, slash()); else if (w === 'raise') { r.held = { raise: true }; until = r.now + 450; }
          else Object.assign(once, dash(w === 'right' ? 1 : w === 'left' ? -1 : r.v.hero.x > 0 ? -1 : 1));
          if (w !== 'raise' && w !== 'throw') { const kind = r.f.threats.items.filter(q => !q.done && q.told).sort((a, b) => r.f.threats.due(a) - r.f.threats.due(b))[0]?.v; r.frame(once); if (kind && w !== 'left' && w !== 'right') { r.until(() => !r.v.threats.some(q => q.id === kind.id && q.stage !== 'after'), 1.5); expect(r.all('hurt').slice(hurt).filter(e => e.threat === kind.kind), `${part} ${seed} ${w} ${kind.kind}`).toEqual([]); } last = w; continue; }
        }
        last = w; r.frame(once);
      }
    }
    for (const w of ['side', 'jump', 'duck', 'cut', 'raise', 'throw']) expect([...words]).toContain(w); words = new Set();
  });
  it('lines are short, few, in both languages', () => { const l = Object.values(LINES); expect(l.length).toBeLessThanOrEqual(13); for (const { text } of l) { expect(text.ro.length).toBeLessThan(52); expect(text.en.length).toBeLessThan(52); } });
  it('no figure asks for two different answers too close together', () => {
    const move = { zap: 'side', twin: 'side', flea: 'side', fall: 'side', crate: 'jump', wave: 'jump', tail: 'duck' };
    for (const f of FIGURES) for (let i = 1; i < f.at.length; i++) { const gap = f.at[i] - f.at[i - 1]; expect(gap).toBeGreaterThanOrEqual(1); if (move[f.ids[i - 1]] === 'jump' && move[f.ids[i]] === 'duck') expect(gap).toBeGreaterThan(HERO.airtime + 0.4); }
    expect(DIRECTOR.effort).toBeLessThanOrEqual(9);
  });
});
