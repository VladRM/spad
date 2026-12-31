import { describe, expect, it } from 'vitest';
import { EclipseBot, GOOD, KID, SLOW, type EclipseSkill } from './bot.ts';
import type { Beat } from './sim/fight.ts';
import { angleTo, beside, follow, turn } from './sim/light.ts';
import { Eclipse } from './sim.ts';
import { CLASH, DARK, DISH, FINAL, FLY, PAINT, PLACE, REST, SCENE, tempo, WING } from './tuning.ts';
import { HEARTS, PATCHES, WIDE, type Act, type EclipseEvent, type EclipseOptions, type EclipseView, type Intent, type Mirror } from './types.ts';

type Seen = EclipseEvent & { when: number; act: Act };
const T0 = 1e12, FRAME = 1000 / 60, seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1), bodies = [false, true] as const;
const of = <K extends EclipseEvent['type']>(all: Seen[], type: K) => all.filter((e): e is Extract<EclipseEvent, { type: K }> & { when: number; act: Act } => e.type === type);
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
const sample = (t: number, angle: number, ok = true) => ({ t, angle, hilt: { x: 0, y: 0 }, tip: { x: 0, y: 0 }, ok, cut: null, trouble: null });
/** The rules from inside: to begin with one beat. */
interface Inside { script: Beat[]; quest: { n: number; first: number; patch: { x: number; y: number }; found: boolean; chain: number[]; t: number } | null; dishes: (Mirror & { stop: number; stops: { kind: string }[] })[]; wing: unknown; beat: Beat | null }
const inside = (g: Eclipse) => g as unknown as Inside;

function game(skill: EclipseSkill, seed: number, o: Partial<EclipseOptions> & { mouse?: boolean; fps?: number; tries?: number; max?: number; look?: (v: EclipseView, i: Intent[]) => void } = {}) {
  const g = new Eclipse({ seed, ...o }), b = new EclipseBot({ seed, skill, body: o.body, mouse: o.mouse }), all: Seen[] = [], took = [0, 0, 0, 0], dt = 1000 / (o.fps ?? 60); let now = T0, lost = 0; g.start(now);
  while (now - T0 < (o.max ?? 400) * 1000 && g.view.state !== 'won') {
    now += dt; const i = b.poll(now, g.view); for (const q of i) g.push(q); g.tick(now); for (const e of g.drain()) all.push({ ...e, when: now, act: g.view.act }); took[g.view.act] += dt / 1000; o.look?.(g.view, i);
    if (g.view.state === 'lost') { if (lost++ >= (o.tries ?? 5)) break; g.retry(now); }
  }
  return { state: g.view.state, seconds: (now - T0) / 1000, all, lost, took, stats: { ...g.view.stats }, view: g.view };
}
/** Somebody with a sword that points exactly where the test wants. */
class Hand {
  readonly g: Eclipse; now = T0; all: Seen[] = []; held: Partial<Intent> = {};
  constructor(o: EclipseOptions, beats?: Beat[]) { this.g = new Eclipse(o); this.g.start(T0); if (beats) inside(this.g).script = [...beats]; this.take(); }
  get v() { return this.g.view; }
  take() { const e = this.g.drain().map(x => ({ ...x, when: this.now, act: this.v.act })); this.all.push(...e); return e; }
  frame(i: Partial<Intent> = {}) { this.now += FRAME; this.g.push({ t: this.now, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null, ...this.held, ...i }); this.g.tick(this.now); return this.take(); }
  wait(s: number, i: Partial<Intent> = {}) { for (let n = 0; n < s * 60; n++) this.frame(i); }
  until(what: (v: EclipseView) => boolean, max = 30, i: () => Partial<Intent> = () => ({})) { for (let n = 0; n < max * 60; n++) { if (what(this.v)) return true; this.frame(i()); } return false; }
  /** The sword towards a point of the plate. */
  to(p: { x: number; y: number }, ok = true) { return { sword: sample(this.now + FRAME, angleTo(this.v.hero.x, this.v.hero.y + FLY.hand, p.x, p.y), ok) }; }
  at(angle: number, ok = true) { return { sword: sample(this.now + FRAME, angle, ok) }; }
  patch(name: string) { return this.v.patches.find(p => p.name === name)!; }
  get jaws() { return { x: this.v.dragon.x, y: this.v.dragon.y - 0.5 * this.v.dragon.size! }; }
}
/** Somebody who is there and moves a little. */
const alive = (now: number): Partial<Intent> => ({ lean: Math.floor(now / 500) % 2 ? 0.1 : -0.1 });
const slash = (degrees = -30, ago = 0) => ({ slash: { degrees, power: 0.7, ago } });
const still: Beat[] = [{ do: 'paint', count: 9, max: 999, wake: ['tail'] }];

describe('flying before the tower', () => {
  it('as in the flight, right is +x: held he goes, released he stays; low, and a beat of the wings', () => {
    const h = new Hand({ seed: 1 }); h.wait(0.4, { move: 1 }); expect(h.v.hero.x).toBeGreaterThan(2.5); expect(h.v.hero.bank).toBeGreaterThan(0.5); h.wait(0.4); const x = h.v.hero.x; h.wait(0.5); expect(Math.abs(h.v.hero.x - x)).toBeLessThan(0.1);
    h.wait(2, { move: -1 }); expect(h.v.hero.x).toBeLessThan(-10); expect(h.v.hero.x).toBeGreaterThanOrEqual(-WIDE);
    const j = new Hand({ seed: 1 }); j.frame({ jump: { ago: 0 } }); let top = -9; for (let n = 0; n < 60; n++) { j.frame(); top = Math.max(top, j.v.hero.y); } expect(top).toBeGreaterThan(FLY.rest + 3.5); j.wait(1.5); expect(j.v.hero.y).toBeCloseTo(FLY.rest, 0); j.wait(0.7, { duck: true }); expect(j.v.hero.y).toBeLessThan(FLY.rest - 1.8);
    const b = new Hand({ seed: 1, body: true }); b.wait(1.5, { lean: 0.5 }); expect(b.v.hero.x).toBeCloseTo(0.5 * FLY.span, 0);
  });
});

describe('the beam', () => {
  it('goes where the sword points, without a lag one can feel', () => {
    for (const body of bodies) { const h = new Hand({ seed: 2, body }, still); h.wait(1, h.at(170)); let n = 0; while (Math.abs(turn(h.v.beam.degrees, 20)) > 6 && n < 60) { h.frame(h.at(20)); n++; } expect(n / 60).toBeLessThan(body ? 0.2 : 0.1); expect(h.v.beam.path[0].x).toBeGreaterThan(h.v.hero.x); }
  });
  it('a sword not seen for a moment keeps its direction, then the light looks for something useful by itself', () => {
    const h = new Hand({ seed: 2 }, still); h.wait(SCENE.eclipse + 0.1, { ...h.at(170) }); h.frame(h.at(170)); h.wait(0.4, h.at(20, false)); expect(Math.abs(turn(h.v.beam.degrees, 170))).toBeLessThan(5); expect(h.until(v => v.beam.hits === 'patch', 3, () => alive(h.now))).toBe(true);
  });
  it('a gentle pull towards what is wanted, more with the body, none from far away', () => {
    const off = [6, 6, 60].map((by, n) => { const h = new Hand({ seed: 2, body: n === 1 }, still); h.wait(SCENE.eclipse + 0.05, h.at(-90)); let rest = 0; for (let i = 0; i < 12; i++) { const p = h.patch('tail'), a = angleTo(h.v.hero.x, h.v.hero.y + FLY.hand, p.x, p.y); h.frame(h.at(a + by)); rest = Math.abs(turn(h.v.beam.degrees, a)); } return rest; });
    expect(off[0]).toBeLessThan(5); expect(off[1]).toBeLessThan(off[0]); expect(off[2]).toBeGreaterThan(55);
  });
  it('a piece fills in about a second of light and is told once; what is not its turn takes only a share', () => {
    for (const body of bodies) { const h = new Hand({ seed: 3, body }, still); h.wait(SCENE.eclipse + 0.05, h.at(-90)); let n = 0; while (h.patch('tail').lit < 1 && n < 200) { h.frame(h.to(h.patch('tail'))); n++; } expect(n / 60).toBeGreaterThan(0.6); expect(n / 60).toBeLessThan(1.4); const near = h.v.patches.filter(p => p.name !== 'tail' && p.lit > 0.01); expect(near.length).toBeGreaterThan(0); for (const p of near) expect(p.lit).toBeLessThanOrEqual(PAINT.shut + 1e-6); h.wait(0.3, h.to(h.patch('tail'))); expect(of(h.all, 'lit').map(e => e.patch)).toEqual(['tail']); }
  });
  it('near to him the light is stronger', () => { const long = [0, 11].map(x => { const h = new Hand({ seed: 3 }, still); h.until(v => Math.abs(v.hero.x - x) < 0.4 && !v.scene, 6, () => ({ move: Math.abs(x - h.v.hero.x) < 0.4 ? 0 : 1, ...h.at(-90) })); let n = 0; while (h.patch('tail').lit < 1 && n < 300) { h.frame(h.to(h.patch('tail'))); n++; } return { n, close: h.v.hero.close! }; }); expect(long[0].close).toBeGreaterThan(long[1].close + 0.3); expect(long[0].n).toBeLessThan(long[1].n); });
  it('the wing hides a piece; a step to the side and one looks round its edge', () => {
    const h = new Hand({ seed: 4 }, [{ do: 'shield', wake: ['hip'] }, ...still]); h.wait(SCENE.eclipse + 0.2, h.at(-90)); expect(h.v.dragon.mood).toBe('shield'); expect(h.patch('hip').covered).toBe(true); const way = h.v.hint; expect(way === 'left' || way === 'right').toBe(true); const x = h.v.hero.x;
    h.until(() => !h.patch('hip').covered, 1.2, () => ({ move: way === 'left' ? -1 : 1, ...h.at(-90) })); expect(h.patch('hip').covered).toBe(false); expect(Math.abs(h.v.hero.x - x)).toBeGreaterThanOrEqual(WING.round);
  });
});

describe('the mirrors', () => {
  const puzzle = (seed: number, n: 1 | 2 | 3, body = false) => { const h = new Hand({ seed, body, act: 1 }, [{ do: 'puzzle', n }]); h.wait(SCENE.mirrors + 1.4, h.at(-90)); return h; };
  const aim = (h: Hand) => h.to(inside(h.g).dishes[inside(h.g).quest?.first ?? 0]);
  it('every leg of the way lies in the direction of its dish; never more than three jumps, never in a ring', () => {
    const dish = (id: number, x: number, y: number, degrees: number): Mirror => ({ id, a: 0, h: 0, r: 0, x, y, size: 1.5, front: true, degrees, to: { kind: 'none', id: 0 }, glow: 0, turning: 0 });
    const ring = [dish(0, -8, 0, 0), dish(1, 8, 0, 90), dish(2, 8, 7, 180), dish(3, -8, 7, -90)], w = follow(ring, ring[0], null, 1); expect(w.dishes).toEqual([0, 1, 2]); expect(w.path.length).toBe(DISH.jumps + 1); expect(w.found).toBe(false); expect(follow(ring, ring[0], { x: 0, y: 0.5 }, 1).found).toBe(true);
    for (const seed of seeds(20)) { const h = puzzle(seed, 3); for (let n = 0; n < 90; n++) { h.frame(aim(h)); const b = h.v.beam.path; for (const id of inside(h.g).quest?.chain ?? []) { const m = h.v.mirrors[id], k = b.findIndex(p => Math.hypot(p.x - m.x, p.y - m.y) < 0.2); expect(k).toBeGreaterThan(0); if (b[k + 1]) expect(beside(b[k], m.degrees, b[k + 1])).toBeLessThan(DISH.size + 0.1); } } }
  });
  it('the first solves itself, the second needs one blow, the third two; from anywhere he may stand', () => {
    for (const seed of seeds(40)) for (const n of [1, 2, 3] as const) for (const x of [-6, 0, 6]) {
      const h = puzzle(seed, n); h.until(v => Math.abs(v.hero.x - x) < 0.5, 3, () => ({ ...h.at(-90), move: Math.abs(x - h.v.hero.x) < 0.5 ? 0 : x > h.v.hero.x ? 1 : -1 })); h.wait(0.3, h.at(-90)); let blows = 0;
      while (blows < 4) { for (let q = 0; q < 36; q++) h.frame(aim(h)); if (!inside(h.g).quest || inside(h.g).quest!.found) break; h.frame({ ...aim(h), ...slash() }); blows++; }
      expect(blows, `${seed} ${n} ${x}`).toBe(n - 1); expect(of(h.all, 'turn').length).toBe(n - 1); h.wait(1.6, aim(h)); expect(of(h.all, 'behind').length).toBe(1); expect(h.v.stats.mirrors).toBe(1);
    }
  });
  it('a swing that carries the sword away before it is told still turns the dish', () => { for (const seed of seeds(10)) { const h = puzzle(seed, 2, true); h.wait(0.6, aim(h)); for (let n = 0; n < 10; n++) h.frame(h.at(-60)); h.frame({ ...h.at(-60), ...slash(-60, 170) }); h.wait(0.05, h.at(-60)); expect(of(h.all, 'turn').length, `${seed}`).toBe(1); } });
  it('somebody who does not find it out is helped', () => { for (const body of bodies) for (const seed of seeds(10)) { const h = puzzle(seed, 3, body); h.until(() => of(h.all, 'behind').length > 0, 20, () => ({ ...aim(h), ...alive(h.now) })); expect(of(h.all, 'behind').length).toBe(1); expect((h.now - T0) / 1000).toBeLessThan(18); } });
});

describe('shadows, rain, the dark', () => {
  it('light dissolves one in about a fifth of a second; the first swarm costs nothing', () => {
    const h = new Hand({ seed: 5 }, [{ do: 'swarm', size: 0, kind: true }, ...still]); h.until(v => v.shades.some(s => s.near > 0.05), 9, () => h.at(-90)); const id = h.v.shades.find(s => s.near > 0.05)!.id; let n = 0, lit = 0; while (h.v.shades.find(s => s.id === id)?.state === 'flying' && n++ < 60) { const s = h.v.shades.find(q => q.id === id)!; h.frame(h.to(s)); if (s.left < 1) lit++; } expect(lit / 60).toBeGreaterThan(0.12); expect(lit / 60).toBeLessThan(0.3);
    const a = new Hand({ seed: 5 }, [{ do: 'swarm', size: 0, kind: true }, ...still]); a.wait(9, a.at(-90)); expect(of(a.all, 'swarm').length).toBe(1); expect(a.v.hero.hearts).toBe(HEARTS); expect(of(a.all, 'mate').length).toBe(0);
  });
  it('later they bite: pups first, then a heart; those at lit pieces dim them', () => { const swarm: Beat = { do: 'swarm', size: 1 }, h = new Hand({ seed: 6, act: 1 }, [swarm, swarm, swarm, swarm]); h.until(v => v.state === 'lost', 40, () => h.at(-90)); const first = h.all.findIndex(e => e.type === 'mate'), heart = h.all.findIndex(e => e.type === 'hurt' && e.hearts < HEARTS); expect(first).toBeGreaterThan(-1); expect(heart).toBeGreaterThan(first); expect(of(h.all, 'dimmed').length).toBeGreaterThan(0); });
  it('one sweep clears a string', () => { let left = 0; for (const seed of seeds(12)) { const h = new Hand({ seed }, [{ do: 'swarm', size: 0 }, ...still]); h.until(v => v.shades.length > 0, 9, () => h.at(-90)); h.wait(0.7, h.at(-90)); for (let n = 0; n <= 80; n++) h.frame(h.at(175 - n * 2.125)); for (let n = 0; n <= 60; n++) h.frame(h.at(5 + n * 2.8)); left += h.v.shades.filter(s => s.state === 'flying').length; } expect(left / 12).toBeLessThan(1); });
  it('the shield stops the rain; without it pups and hearts are lost', () => { for (const body of bodies) for (const shield of [true, false]) { const h = new Hand({ seed: 7, act: 1, body }, [{ do: 'rain' }, { do: 'rest' }]); h.wait(7, { shield }); expect(of(h.all, 'mate').length > 0).toBe(!shield); expect(of(h.all, 'blocked').length > 0).toBe(shield); if (shield) expect(h.v.beam.on).toBe(false); } });
  it('act 2: a wave of darkness over his pieces, he leaps off the tower and flies over the whole plate, near and far', () => {
    for (const seed of seeds(8)) { const h = new Hand({ seed, act: 2 }); h.wait(SCENE.dark + 0.1, h.at(-90)); expect(of(h.all, 'leap').map(e => e.to)).toEqual(['air']); const dims = of(h.all, 'dimmed'); expect(dims.length).toBeGreaterThanOrEqual(7); expect(dims[dims.length - 1].when - dims[0].when).toBeGreaterThan(700); expect(h.v.dragon.lit).toBeLessThan(0.18); expect(h.v.gloom).toBeGreaterThan(0.7);
      let left = 0, right = 0, small = 9, big = 0, still = 0, x = h.v.dragon.px!, y = h.v.dragon.py!, blinks = 0, open = false; for (let n = 0; n < 60 * 14; n++) { h.frame({ ...h.at(-90 + (n % 40 < 20 ? 0 : 12)) }); const d = h.v.dragon; left = Math.min(left, d.px!); right = Math.max(right, d.px!); small = Math.min(small, d.size!); big = Math.max(big, d.size!); if (Math.hypot(d.px! - x, d.py! - y) < 0.01) still++; x = d.px!; y = d.py!; if (d.eyes! > 0.9 !== open) { open = !open; blinks++; } expect(Math.abs(d.px!) <= 11 && d.py! >= -1).toBe(true); }
      expect(left).toBeLessThan(-5); expect(right).toBeGreaterThan(5); expect(small).toBeLessThan(0.85); expect(big).toBeGreaterThan(1.05); expect(still / 60).toBeLessThan(1); expect(blinks).toBeGreaterThan(5); expect(of(h.all, 'eyes').length).toBe(0); }
  });
  it('held in the light he flies slower and is found after a while; then he hangs there, open', () => {
    for (const body of bodies) for (const seed of seeds(6)) { const h = new Hand({ seed, act: 2, body }); h.wait(SCENE.dark + 0.1, h.at(-90)); const t = h.now; expect(h.until(() => of(h.all, 'eyes').length > 0, 12, () => h.to(h.v.dragon))).toBe(true); expect((h.now - t) / 1000).toBeGreaterThan(tempo(body).track); expect((h.now - t) / 1000).toBeLessThan(7); expect(h.v.dragon.mood).toBe('startled'); h.wait(0.7, h.at(-90)); const x = h.v.dragon.px!; h.wait(0.6, h.at(-90)); expect(Math.abs(h.v.dragon.px! - x)).toBeLessThan(0.8); }
  });
  it('he never jumps on the picture: off the tower, in flight, onto the roof, up to the sun', () => {
    for (const body of bodies) for (const act of [2, 3] as const) for (const seed of seeds(5)) { let was: number[][] | null = null, most = 0; game(GOOD, seed, { body, act, max: 70, look: v => { const at = v.patches.map(p => [p.x, p.y, +p.front]); if (was) at.forEach((p, i) => { if (p[2] && was![i][2]) most = Math.max(most, Math.hypot(p[0] - was![i][0], p[1] - was![i][1])); }); was = at; } }); expect(most, `${act} ${seed} ${body}`).toBeLessThan(2); }
  });
  it('once he passes very near: a "Boo!", no harm', () => { for (const seed of seeds(6)) { const h = new Hand({ seed, act: 2 }, [{ do: 'hunt', n: 1 }]); let big = 0; h.until(() => { big = Math.max(big, h.v.dragon.size!); return of(h.all, 'pass').length > 0; }, 6, () => h.at(-90)); h.wait(1.5, h.at(-90)); expect(of(h.all, 'pass').length).toBe(1); expect(big).toBeGreaterThan(1.3); expect(of(h.all, 'hurt').length).toBe(0); } });
});

describe('light against dark fire', () => {
  /** One clash; of the last one all three steps. */
  const clash = (level: 0 | 1 | 2, seed: number, every: number, aim = true, body = false) => {
    const act = ([0, 2, 3] as const)[level], h = new Hand({ seed, act, body }, [...(level === 2 ? [{ do: 'ascend' } as Beat] : []), { do: 'clash', level }, { do: 'rest' }]), long: number[] = [], ends = () => of(h.all, 'step').length + of(h.all, 'clashWon').length + of(h.all, 'clashLost').length; let next = 0, turns = 0, dir = 0, was = 0, mouth = 99, ball = 99, face = 99, t = 0, wiggle = 0;
    for (let n = 0; n < 60 * 60 && !of(h.all, 'clashWon').length && !of(h.all, 'clashLost').length; n++) {
      const before = ends(), c0 = h.v.clash, hit = !!c0 && every > 0 && h.now >= next; if (hit) next = h.now + every; wiggle = n % 60 < 30 ? 3 : -3; const s = h.to(h.jaws).sword; h.frame({ sword: { ...s, angle: aim ? s.angle + wiggle : -90 + wiggle }, ...(hit ? slash() : {}) }); const c = h.v.clash;
      if (c && !c0) { t = h.now; was = c.at; const tip = h.v.hero.y + FLY.hand; ball = Math.min(ball, Math.hypot(c.x - h.v.hero.x, c.y - tip)); } if (c) { const d = Math.sign(c.at - was); if (d && d !== dir) { turns++; dir = d; } was = c.at; mouth = Math.min(mouth, Math.hypot(h.jaws.x - h.v.hero.x, h.jaws.y - h.v.hero.y - FLY.hand)); if (c.at < 0.85) face = Math.min(face, Math.hypot(h.jaws.x - c.x, h.jaws.y - c.y)); } if (ends() > before) long.push((h.now - t) / 1000);
    }
    return { h, long, won: of(h.all, 'clashWon').length === 1, turns, mouth, ball, face };
  };
  it('a child with one and a half swings a second wins; it sways to and fro, each fire hardly longer than six seconds', () => { for (const body of bodies) for (const level of [0, 1, 2] as const) for (const seed of seeds(10)) { const r = clash(level, seed, 667, true, body); expect(r.won, `${level} ${seed}`).toBe(true); for (const s of r.long) { expect(s).toBeGreaterThan(1.5); expect(s).toBeLessThan(6.6); } expect(r.turns).toBeGreaterThan(3); } });
  it('his mouth is far away and the ball runs the whole way: it begins in the middle and stays off his face', () => { for (const level of [0, 1, 2] as const) for (const seed of seeds(8)) { const r = clash(level, seed, 667); expect(r.mouth).toBeGreaterThanOrEqual(7); expect(r.ball).toBeGreaterThan(3.4); expect(r.face).toBeGreaterThan(1.6); } });
  it('the last one: three steps, each breaks a ring and wakes chest, neck, brow; before it he rises to the sun', () => { for (const seed of seeds(8)) { const r = clash(2, seed, 500), steps = of(r.h.all, 'step'); expect(steps.map(e => e.step)).toEqual([1, 2, 3]); expect(of(r.h.all, 'lit').filter(e => ['chest', 'neck', 'brow'].includes(e.patch)).map(e => e.patch)).toEqual(['chest', 'neck', 'brow']); expect(of(r.h.all, 'leap').map(e => e.to)).toEqual(['top', 'sun']); expect(r.h.v.dragon.stance).toBe('sun'); expect(r.h.v.dragon.y).toBeGreaterThan(5); } });
  it('who does nothing but aim loses slowly, who does not aim sooner', () => { for (const seed of seeds(8)) { const a = clash(1, seed, 0), b = clash(1, seed, 400, false); expect(a.won).toBe(false); expect(a.long[0]).toBeGreaterThan(3.5); expect(b.won).toBe(false); expect(b.long[0]).toBeLessThan(a.long[0]); } });
  it('the last one is won in the end even by somebody who only holds the light on it; no heart is lost', () => { for (const seed of seeds(8)) { const r = clash(2, seed, 0); expect(r.won).toBe(true); for (const s of r.long) expect(s).toBeLessThan(9); expect(r.h.v.hero.hearts).toBe(HEARTS); } });
  it('a blow while his fire flickers pushes twice as far; the flickers never keep a beat', () => {
    const push = [true, false].map(weak => { const h = new Hand({ seed: 4 }, [{ do: 'clash', level: 0 }, { do: 'rest' }]); h.until(v => !!v.clash && (v.clash.weak! > 0.3) === weak && v.clash.left < 0.95, 14, () => ({ ...h.to(h.jaws), ...alive(h.now) })); const a = h.v.clash!.at; h.frame({ ...h.to(h.jaws), ...slash() }); h.frame(h.to(h.jaws)); return of(h.all, 'push')[0].at - a; }); expect(push[0] / push[1]).toBeGreaterThan(1.7); expect(push[0] / push[1]).toBeLessThan(2.4);
    const gaps: number[] = []; for (const seed of seeds(10)) { const h = new Hand({ seed }, [{ do: 'clash', level: 0 }, { do: 'rest' }]); let last = 0, was = false; h.until(v => !!v.clash, 12, () => h.to(h.jaws)); while (h.v.clash) { const w = h.v.clash.weak! > 0; if (w && !was) { if (last) gaps.push((h.now - last) / 1000); last = h.now; } was = w; h.frame({ ...h.to(h.jaws), ...alive(h.now) }); } } expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(0.6);
  });
  it('the first one lost costs only pups, the next one a heart', () => { const h = new Hand({ seed: 3 }, [{ do: 'clash', level: 0, mild: true }]); h.until(() => of(h.all, 'clashLost').length === 2, 40, () => h.at(-90)); expect(of(h.all, 'mate').length).toBe(1); expect(h.v.hero.hearts).toBe(HEARTS - 1); });
});

describe('the frame', () => {
  it('the end: the sword up, or after a while by itself; the sun comes out and he is won', () => { for (const raise of [true, false]) { const h = new Hand({ seed: 2, act: 3 }, [{ do: 'raise' }]); h.wait(SCENE.last + 0.1); expect(h.v.hint).toBe('raise'); const t = h.now; h.until(() => of(h.all, 'sunrise').length > 0, 8, () => ({ raise })); expect((h.now - t) / 1000).toBeLessThan(raise ? 0.3 : FINAL.wait + 0.2); expect(h.v.dragon.mood).toBe('friend'); expect(h.until(v => v.state === 'won', SCENE.sunrise + 1)).toBe(true); expect(h.v.eclipse).toBeLessThan(0.05); } });
  it('lost = this act again, with three hearts; a single act can be played alone', () => { const h = new Hand({ seed: 4 }); h.until(v => v.state === 'lost', 120); expect(h.v.state).toBe('lost'); h.now += 2000; h.g.retry(h.now); h.take(); expect(h.v).toMatchObject({ state: 'play', act: 0 }); expect(h.v.hero.hearts).toBe(HEARTS); expect(h.v.stats.retries).toBe(1); for (const act of [0, 1, 2, 3] as const) { const r = game(GOOD, 3, { act, only: true }); expect(r.state).toBe('won'); expect(r.took.filter(s => s > 0).length).toBe(1); } });
  it('pause: time stands still; a missing player pauses it by himself and comes back', () => { const h = new Hand({ seed: 2 }); h.wait(3); h.g.pause(h.now, 'user'); const t = h.v.time; h.wait(2, { move: 1 }); expect(h.v.time).toBe(t); expect(h.v.why).toBe('user'); h.g.resume(h.now); h.wait(0.5); expect(h.v.time).toBeGreaterThan(t); h.wait(1, { trouble: 'missing' }); expect(h.v).toMatchObject({ state: 'paused', why: 'missing' }); h.wait(1.4); expect(h.v.state).toBe('play'); });
  it('the same seed gives the same game; another another; any frame rate comes to the end', () => { const run = (seed: number) => JSON.stringify(game(KID, seed, { body: true }).all); expect(run(7)).toBe(run(7)); expect(run(7)).not.toBe(run(8)); for (const fps of [30, 144]) expect(game(GOOD, 7, { fps }).state).toBe('won'); });
  it('the plate: a thing is where orbit and height say', () => { const r = Math.PI / 180; let wrong = 0, most = 0; game(GOOD, 5, { look: v => { for (const p of v.patches) { wrong = Math.max(wrong, Math.abs(p.x - Math.sin((p.a - v.orbit) * r) * p.r), Math.abs(p.y - p.h + v.height)); most = Math.max(most, p.lit); } for (const m of v.mirrors) wrong = Math.max(wrong, Math.abs(m.x - Math.sin((m.a - v.orbit) * r) * m.r)); } }); expect(wrong).toBeLessThan(1e-6); expect(most).toBe(1); expect(PLACE.h.length).toBe(4); });
});

describe('fair and never empty', () => {
  it('warned in time, one danger at a time, something to do, a rest before every peak, the arm never long in the air', () => {
    for (const body of bodies) for (const seed of seeds(14)) {
      const T = tempo(body); let gap = 0, empty = 0, crowd = 0, arm = 0, worst = 0, ref = 0, place = 0, rests = 0, resting = false, away = 0;
      const r = game(seed % 3 ? KID : SLOW, seed, { body, look: (v, input) => {
        const bats = v.shades.some(s => s.state === 'flying'), rain = v.shards.length > 0, kinds = +bats + +rain + +!!v.clash; crowd = Math.max(crowd, kinds);
        if (v.rest != null && !resting) rests++; resting = v.rest != null; if (resting) crowd = Math.max(crowd, kinds * 9);
        if (v.scene || v.rest != null || v.aim || v.hint || v.dragon.mood !== 'cling') gap = 0; else gap += 1 / 60; empty = Math.max(empty, gap);
        let moved = false; for (const i of input) { if (i.slash || i.shield || i.move) moved = true; if (Math.abs(i.lean - place) > 0.25) { place = i.lean; moved = true; } if (i.sword && Math.abs(turn(ref, i.sword.angle)) > 30) { ref = i.sword.angle; moved = true; } } away = v.aim ? 0 : away + 1 / 60; arm = moved || v.scene || v.rest != null || away > 0.7 ? 0 : arm + 1 / 60; worst = Math.max(worst, arm);
      } });
      expect(crowd, `${seed} ${body}`).toBeLessThanOrEqual(1); expect(empty).toBeLessThan(3); expect(worst, `arm ${seed} ${body}`).toBeLessThan(8.5); expect(rests).toBeGreaterThanOrEqual(4);
      for (const w of of(r.all, 'warn')) { expect(w.seconds).toBeGreaterThanOrEqual(body ? 1.8 : 1.1); const what = w.what === 'breath' ? 'clash' : w.what, next = r.all.find(e => e.when > w.when && e.type === what); if (next) expect((next.when - w.when) / 1000).toBeGreaterThanOrEqual(T.warn[w.what] - 0.02); }
      expect(of(r.all, 'say').length).toBeLessThanOrEqual(17);
    }
    expect(REST).toBeGreaterThanOrEqual(3); expect(CLASH.len).toBeLessThanOrEqual(6);
  });
  it('no two seeds alike: the order of the pieces changes', () => { const orders = new Set(seeds(20).map(s => of(game(GOOD, s, { max: 24 }).all, 'lit').map(e => PATCHES.indexOf(e.patch)).join())); expect(orders.size).toBeGreaterThan(5); });
  it('the colours tell the story: a quarter, a half, nearly nothing, two thirds, all; the head is black until the end', () => {
    for (const body of bodies) for (const seed of seeds(12)) { const end = [0, 0, 0, 0]; let low = 1, head = 0; game(seed % 2 ? GOOD : KID, seed, { body, look: v => { if (!v.scene) end[v.act] = v.dragon.lit; if (v.act === 2) low = Math.min(low, v.dragon.lit); if (v.act < 3) for (const p of v.patches) if (['chest', 'neck', 'brow'].includes(p.name)) head = Math.max(head, p.lit); } }); const name = `${seed} ${body} ${end.map(x => x.toFixed(2))}`;
      expect(end[0], name).toBeGreaterThan(0.2); expect(end[0], name).toBeLessThan(0.34); expect(end[1], name).toBeGreaterThan(0.42); expect(end[1], name).toBeLessThan(0.62); expect(low).toBeLessThan(0.16); expect(end[2], name).toBeGreaterThan(0.58); expect(end[2], name).toBeLessThan(0.72); expect(end[3]).toBe(1); expect(head).toBeLessThan(0.05); }
  });
  it('the light goes out only when nobody is there: body, 4 s without a sword; a resting hand, 6 s, but not on a piece that takes light nor in a clash', () => {
    const dark = (h: Hand, i: () => Partial<Intent>) => { const t = h.now; return h.until(v => v.beam.power <= 0, 12, i) ? (h.now - t) / 1000 : Infinity; };
    const start = (body: boolean, beats: Beat[] = still) => { const h = new Hand({ seed: 3, body }, beats); h.wait(SCENE.eclipse + 0.1, h.at(170)); h.wait(0.2, { ...h.at(170), duck: true }); return h; };
    let h = start(true); expect(dark(h, () => h.at(170))).toBe(Infinity); const b = dark(h, () => ({})); expect(b).toBeGreaterThan(3.9); expect(b).toBeLessThan(5);
    h = start(false); const m = dark(h, () => h.at(-90)); expect(m).toBeGreaterThan(5.9); expect(m).toBeLessThan(7);
    // A piece that never gets full keeps it; from the moment it is full the six seconds run.
    h = start(false); const tail = h.patch('tail'); h.wait(0.3, h.to(tail)); const a = h.to(tail).sword.angle; const t = h.now; while (h.now - t < 9000) { tail.lit = 0.5; h.frame(h.at(a)); } expect(h.v.beam.power).toBe(1);
    h = start(false, [{ do: 'clash', level: 2 }, { do: 'rest' }]); h.until(v => !!v.clash, 5, () => ({ ...h.to(h.jaws), ...alive(h.now) })); h.wait(9, h.to(h.jaws)); expect(h.v.clash).not.toBeNull(); expect(h.v.beam.power).toBe(1); expect(of(h.all, 'step').length).toBe(0);
  });
  it('nobody before the camera, nobody at the keys: no light, nothing won, from any act', () => {
    for (const body of bodies) for (const act of [0, 1, 2, 3] as const) for (const seed of seeds(3)) { const h = new Hand({ seed, act, body }); h.until(v => v.state === 'lost', 100); const name = `${act} ${seed} ${body}`; expect(h.v.stats.painted + h.v.stats.mirrors + h.v.stats.clashes, name).toBe(0); expect(of(h.all, 'eyes').length + of(h.all, 'step').length, name).toBe(0); expect(h.v.act).toBe(act); if (act < 3) expect(h.v.state, name).toBe('lost'); }
  });
  it('without any input nothing is painted and nothing is won, from any act', () => {
    for (const body of bodies) for (const act of [0, 1, 2, 3] as const) for (const seed of seeds(5)) { let start = NaN; const r = game({ ...KID, only: 'nothing' }, seed, { body, act, tries: 0, max: 150, look: v => { if (!v.scene && Number.isNaN(start)) start = v.dragon.lit; } }), name = `${act} ${seed} ${body}`; expect(r.state, name).not.toBe('won'); expect(r.view.act, name).toBe(act); expect(r.stats.painted + r.stats.mirrors + r.stats.clashes, name).toBe(0); expect(r.view.dragon.lit, name).toBeLessThan(start + 0.03); if (act < 3) expect(r.state, name).toBe('lost'); }
  });
  it('who does nothing loses in the first acts; waving wildly is no way to win', () => {
    for (const body of bodies) { for (const seed of seeds(12)) { const r = game({ ...KID, only: 'nothing' }, seed, { body, tries: 0 }); expect(r.state, `${seed} ${body}`).toBe('lost'); expect(r.view.act).toBeLessThan(2); }
      for (const mouse of body ? [true] : [true, false]) expect(seeds(8).filter(seed => game({ ...KID, only: 'wave' }, seed, { body, mouse, tries: 0, max: 170 }).state === 'won').length).toBeLessThanOrEqual(1); }
    expect(DARK.end).toBe(9);
  });
});

describe('the bots', () => {
  for (const [body, mouse] of [[false, true], [true, true], [false, false]] as const) for (const [name, skill, long] of [['GOOD', GOOD, 135], ['KID', KID, 155], ['SLOW', SLOW, 172]] as const) it(`${name} with ${body ? 'the body' : mouse ? 'keys and mouse' : 'keys alone'} comes to the end`, () => {
    const all = seeds(!mouse ? 20 : skill === SLOW ? 24 : 36).map(seed => game(skill, seed, { body, mouse })), share = (f: (r: typeof all[0]) => boolean) => all.filter(f).length / all.length;
    expect(share(r => r.state === 'won')).toBeGreaterThanOrEqual(0.97); expect(share(r => r.lost < 2)).toBeGreaterThanOrEqual(0.92); expect(share(r => !r.lost)).toBeGreaterThanOrEqual(skill === SLOW ? 0.7 : 0.88); expect(median(all.map(r => r.seconds))).toBeLessThan(long); expect(median(all.map(r => r.seconds))).toBeGreaterThan(98);
    const hits = [0, 1, 2, 3].map(a => all.reduce((s, r) => s + of(r.all, 'hurt').filter(e => e.act === a).length, 0) / all.length); if (!body) { expect(hits[0]).toBeLessThan(hits[1]); expect(hits[1]).toBeLessThan(hits[3]); } expect(median(all.map(r => r.took[0]))).toBeLessThan(35);
  });
});
