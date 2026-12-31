import { describe, expect, it } from 'vitest';
import { random } from '../comun/util.ts';
import { FlightBot, GOOD, KID, SLOW, type FlightSkill } from './bot.ts';
import { city, EARLY, PATTERNS, type Course, type Dot } from './sim/course.ts';
import { clear, wheel } from './sim/tower.ts';
import { Flight } from './sim.ts';
import { BODYBOX, CHAIN, FLY, HURT, SHAFT, SLASH, tempo } from './tuning.ts';
import { FLOCK, HEARTS, HIGH, WIDE, type Block, type Chapter, type FlightEvent, type FlightOptions, type FlightView, type Intent } from './types.ts';

type Seen = FlightEvent & { at: number; ch: Chapter };
const T0 = 1e12, FRAME = 1000 / 60, seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1), bodies = [false, true] as const;
const of = <K extends FlightEvent['type']>(all: Seen[], type: K) => all.filter((e): e is Extract<FlightEvent, { type: K }> & { at: number; ch: Chapter } => e.type === type);
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
function game(skill: FlightSkill, seed: number, o: Partial<FlightOptions> & { fps?: number; tries?: number; look?: (v: FlightView) => void } = {}) {
  const g = new Flight({ seed, ...o }), b = new FlightBot({ seed, skill, body: o.body }), all: Seen[] = []; let now = T0, lost = 0; g.start(now); const starts = [0, 0, 0], took = [0, 0, 0];
  while (now - T0 < 400e3 && g.view.state !== 'won') {
    now += 1000 / (o.fps ?? 60); for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); for (const e of g.drain()) { if (e.type === 'chapter') starts[e.index] = now; all.push({ ...e, at: now, ch: g.view.chapter }); } o.look?.(g.view); took[g.view.chapter] = (now - starts[g.view.chapter]) / 1000;
    if (g.view.state === 'lost') { if (lost++ >= (o.tries ?? 4)) break; g.retry(now); }
  }
  return { state: g.view.state, seconds: (now - T0) / 1000, all, lost, took, count: b.count, stats: { ...g.view.stats }, view: g.view };
}
/** Somebody with keys, or a body where `lean` says. */
class Hand {
  readonly g: Flight; now = T0; all: Seen[] = []; held: Partial<Intent> = {};
  constructor(o: FlightOptions) { this.g = new Flight(o); this.g.start(T0); this.take(); }
  get v() { return this.g.view; }
  take() { const e = this.g.drain().map(x => ({ ...x, at: this.now, ch: this.v.chapter })); this.all.push(...e); return e; }
  frame(i: Partial<Intent> = {}) { this.now += FRAME; this.g.push({ t: this.now, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null, ...this.held, ...i }); this.g.tick(this.now); return this.take(); }
  wait(s: number, i: Partial<Intent> = {}) { for (let n = 0; n < s * 60; n++) this.frame(i); }
  until(what: (v: FlightView) => boolean, max = 60, i: Partial<Intent> = {}) { for (let n = 0; n < max * 60; n++) { if (what(this.v)) return true; this.frame(i); } return false; }
}
const slash = (degrees = -90, ago = 0) => ({ slash: { degrees, power: 0.7, ago } }), jump = { jump: { ago: 0 } };
const courseOf = (seed: number, body: boolean) => city(random(seed * 2654435 + 97), tempo(body), 0);
/** Does he touch it, with some room around him? */
const inside = (b: Block, x: number, y: number, room = 0.1) => { const ax = Math.abs(x - b.x), ay = Math.abs(y - b.y); return b.kind === 'arch' ? ax > b.hx - BODYBOX.x - room || ay > b.hy - BODYBOX.y - room : ax < b.hx + BODYBOX.x + room && ay < b.hy + BODYBOX.y + room; };

describe('flying', () => {
  it('keys: held he goes, released he stays there, never past the edge; right on the screen is -x', () => {
    const h = new Hand({ seed: 1 }); h.wait(0.4, { move: 1 }); expect(h.v.flyer.x).toBeLessThan(-2.5); expect(h.v.flyer.bank).toBeGreaterThan(0.5); h.wait(0.4); const x = h.v.flyer.x; h.wait(0.5); expect(Math.abs(h.v.flyer.x - x)).toBeLessThan(0.1);
    const w = new Hand({ seed: 1 }); w.wait(1.7, { move: -1 }); expect(w.v.flyer.x).toBeGreaterThan(8); expect(w.v.flyer.x).toBeLessThanOrEqual(WIDE);
    const q = new Hand({ seed: 1 }); q.frame({ move: 1, dash: { dir: 1, ago: 0 } }); q.wait(0.4); expect(q.v.flyer.x).toBeLessThan(-0.5);
  });
  it('body: he flies to where the player stands, without overshoot', () => {
    const h = new Hand({ seed: 1, body: true }); let far = 0; for (let n = 0; n < 90; n++) { h.frame({ lean: 0.5 }); far = Math.min(far, h.v.flyer.x); } expect(h.v.flyer.x).toBeCloseTo(-0.5 * FLY.span, 0); expect(far).toBeGreaterThan(-0.5 * FLY.span - 0.15);
  });
  it('low = a dive as long as it is held; a beat of the wings climbs fast and floats back; a late picture catches up', () => {
    const h = new Hand({ seed: 1 }); h.wait(0.7, { duck: true }); expect(h.v.flyer.y).toBeLessThan(-3.4); expect(h.v.flyer.dive).toBeGreaterThan(0.5); h.wait(1.4); expect(Math.abs(h.v.flyer.y)).toBeLessThan(0.4);
    const j = new Hand({ seed: 1 }); j.frame(jump); let top = 0, at = 0; for (let n = 1; n < 150; n++) { j.frame(); if (j.v.flyer.y > top) { top = j.v.flyer.y; at = n / 60; } } expect(top).toBeGreaterThan(3.5); expect(top).toBeLessThan(HIGH); expect(at).toBeLessThan(0.8); expect(Math.abs(j.v.flyer.y)).toBeLessThan(0.5); expect(of(j.all, 'flap').length).toBe(1);
    const a = new Hand({ seed: 1, body: true }), b = new Hand({ seed: 1, body: true }); a.frame({ jump: { ago: 210 } }); b.frame(jump); a.wait(0.1); b.wait(0.1); expect(a.v.flyer.y).toBeGreaterThan(b.v.flyer.y + 0.8);
  });
});

describe('the course', () => {
  /** Can he get through at the speeds a course may ask for, without a single beat of the wings? Spread over a grid, 0.1 s at a time. */
  function open(c: Course, body: boolean, speed: number, long: number, low = 4): number {
    const T = tempo(body), sx = T.ask.x * 0.1, sy = T.ask.y * 0.1, nx = Math.floor(8.4 / sx), ny = Math.floor(low / sy), W = 2 * nx + 1, H = ny + 1; let now = new Uint8Array(W * H); now[nx] = 1;
    for (let s = 1; s <= long * 10; s++) {
      const z0 = (s - 1) * 0.1 * speed, z1 = z0 + 0.1 * speed, near = c.walls.filter(b => b.z - b.hz <= z1 && b.z + b.hz >= z0), next = new Uint8Array(W * H); let any = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let from = 0; for (let j = Math.max(0, y - 1); j <= Math.min(H - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(W - 1, x + 1); i++) from |= now[j * W + i];
        const px = (x - nx) * sx, py = -y * sy; if (!from || near.some(b => inside(b, px, py))) continue; next[y * W + x] = 1; any++;
      }
      if (!any) return s / 10; now = next;
    }
    return Infinity;
  }
  it('never an impossible wall: a way is there at the speed limits, keys and body; no jump is ever needed', () => {
    for (const body of bodies) for (const seed of seeds(60)) { const T = tempo(body); expect(open(courseOf(seed, body), body, T.speed[0], T.long[0]), `city ${seed} ${body}`).toBe(Infinity); }
  });
  it('two ways through every pattern, no two alike in a row', () => {
    const met = new Set<string>();
    for (const body of bodies) for (const seed of seeds(60)) {
      const c = courseOf(seed, body); c.order.forEach((p, i) => { met.add(p.name); if (i) expect(p.name).not.toBe(c.order[i - 1].name); }); expect(c.order.length).toBeGreaterThanOrEqual(body ? 6 : 9); expect(c.ways.length).toBe(c.order.length * 2); expect(c.cages.length).toBeGreaterThanOrEqual(4); expect(c.cages.length).toBeLessThanOrEqual(c.order.length + 1);
      for (const w of c.ways) for (const p of w.points) for (const b of c.walls) if (Math.abs(p.z - b.z) < b.hz) expect(inside(b, p.x, p.y, 0.05), `${w.pattern} ${w.easy} ${seed} ${body}`).toBe(false);
      for (const s of c.sparks) for (const b of c.walls) if (Math.abs(s.z - b.z) < b.hz) expect(inside(b, s.x, s.y, 0), `spark ${seed} ${body}`).toBe(false);
    }
    expect(met.size).toBe(PATTERNS.length);
  });
  it('both ways can truly be flown, and the lights of the narrow one trace it', () => {
    for (const body of bodies) for (const easy of [true, false]) { let hurts = 0, got = 0, all = 0; for (const seed of seeds(16)) {
      const T = tempo(body), c = courseOf(seed, body), line: Dot[] = [{ x: 0, y: 0, z: 0 }, ...c.ways.filter(w => w.easy === easy).flatMap(w => w.points)], h = new Hand({ seed, body, only: true }); let flapped = 0; const place = new Map<number, Dot>(), ways = c.ways.filter(w => w.easy === easy);
      const at = (z: number) => { let i = 1; while (i < line.length - 1 && line[i].z < z) i++; const a = line[i - 1], b = line[i], k = Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z))); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; };
      while (h.v.state === 'play' && h.v.progress < 1) { for (const s of h.v.sparks) if (!place.has(s.id)) place.set(s.id, { x: s.x, y: s.y, z: s.z }); const f = h.v.flyer, p = at(f.z + 0.12 * T.speed[0]), q = at(f.z + 0.3 * T.speed[0]), d = p.x - f.x - f.vx * 0.08, up = q.y > 2 && h.now - flapped > 750; if (up) flapped = h.now; h.frame({ ...(body ? { lean: -p.x / FLY.span } : { move: Math.abs(d) < 0.25 ? 0 : d > 0 ? -1 : 1 }), duck: q.y < -1.6, ...(up ? jump : {}) }); }
      hurts += of(h.all, 'hurt').length; const took = new Set(of(h.all, 'spark').map(e => e.id)); for (const [id, s] of place) if (ways.some(w => s.z >= w.points[0].z && s.z <= w.points[w.points.length - 1].z) && Math.abs(at(s.z).x - s.x) < 1.2) { all++; if (took.has(id)) got++; } expect(h.v.state).toBe('won');
    } expect(hurts, `${body} ${easy}`).toBeLessThanOrEqual(1); expect(got / all, `lights ${body} ${easy}`).toBeGreaterThan(easy ? 0.75 : 0.85); }
  });
});

describe('the rules', () => {
  it('a crescent finds the cage near the way he flies; the pup joins; at most six', () => {
    const h = new Hand({ seed: 3 }); expect(h.until(v => v.aim?.kind === 'cage', 8)).toBe(true); h.frame(slash()); h.wait(1.9); expect(of(h.all, 'cage').length).toBe(1); expect(of(h.all, 'join')).toMatchObject([{ count: 1 }]); expect(h.v.mates.filter(m => m.state === 'flying').length).toBe(1); expect(h.v.stats.freed).toBe(1);
    for (const seed of seeds(6)) game(GOOD, seed, { look: v => expect(v.mates.filter(m => m.state !== 'lost').length).toBeLessThanOrEqual(FLOCK) });
  });
  it('hit: half of the pups flee, without pups a heart; then nothing for a while; at zero: lost, and this chapter again', () => {
    const h = new Hand({ seed: 4, chapter: 1 }); expect(h.v.mates.length).toBe(4); h.until(v => v.state === 'lost', 200); expect(h.v.state).toBe('lost'); const hurts = of(h.all, 'hurt'); expect(of(h.all, 'mate').length).toBe(4); expect(hurts.map(e => e.hearts)).toEqual([3, 3, 3, 2, 1, 0]);
    hurts.forEach((e, i) => { if (i) expect((e.at - hurts[i - 1].at) / 1000).toBeGreaterThan(HURT.safe - 0.02); });
    h.now += 3000; h.g.retry(h.now); h.take(); expect(h.v).toMatchObject({ state: 'play', chapter: 1 }); expect(h.v.flyer.hearts).toBe(HEARTS); expect(h.v.progress).toBeLessThan(0.1); h.wait(1); expect(h.v.state).toBe('play'); expect(h.v.stats.retries).toBe(1);
  });
  it('nobody floats through: idle he loses in chapter 0 or 1, weaving blindly too', () => { for (const body of bodies) for (const seed of seeds(20)) for (const only of ['nothing', 'weave'] as const) { const r = game({ ...KID, only }, seed, { body, tries: 0 }); expect(r.state, `${only} ${seed} ${body}`).toBe('lost'); expect(r.view.chapter).toBeLessThan(2); } });
  it('the first twelve seconds cost nothing to somebody who does nothing yet, then they do', () => { for (const body of bodies) for (const seed of seeds(40)) { const h = new Hand({ seed, body }); h.wait(EARLY); expect(of(h.all, 'hurt').length + of(h.all, 'bump').length, `${seed} ${body}`).toBe(0); h.wait(14); expect(of(h.all, 'hurt').length).toBeGreaterThan(0); } });
  it('slashing without end and without steering does not win', () => { for (const body of bodies) { const won = seeds(60).filter(seed => game({ ...KID, only: 'slash' }, seed, { body, tries: 0 }).state === 'won').length; expect(won / 60).toBeLessThan(0.05); } });
  it('a swing faster than a real rhythm throws no crescent', () => { const h = new Hand({ seed: 2 }); h.frame(slash()); h.wait(0.2); h.frame(slash()); h.wait(0.05); expect(of(h.all, 'slash').length).toBe(1); h.wait(SLASH.every); h.frame(slash()); h.wait(0.05); expect(of(h.all, 'slash').length).toBe(2); });
  it('key J: of any two swings in a row one goes straight across any chain; with the body the angle still matters', () => {
    const J = [-150, -30, -90], off = (cut: number, chain: number) => { const d = (((cut - chain - 90) % 180) + 180) % 180; return Math.min(d, 180 - d); };
    for (const c of CHAIN.degrees) { for (let i = 0; i < 3; i++) expect(Math.min(off(J[i], c), off(J[(i + 1) % 3], c)), `${c} ${i}`).toBeLessThanOrEqual(tempo(false).across); expect(off(c, c)).toBeGreaterThan(tempo(false).across); } expect(tempo(true).across).toBeGreaterThan(30); expect(tempo(true).across).toBeLessThan(45);
  });
  it('a chain breaks from one cut across it, from two others; missed it gets hot again, longer', () => {
    for (const clean of [true, false]) { const h = new Hand({ seed: 5, chapter: 1 }), dodge = new FlightBot({ seed: 5, skill: { ...GOOD, forget: 0, only: 'dodge' } }); const run = (what: () => boolean) => { for (let n = 0; n < 60 * 60 && !what(); n++) { h.now += FRAME; for (const i of dodge.poll(h.now, h.v)) h.g.push(i); h.g.tick(h.now); h.take(); } };
      run(() => of(h.all, 'hot').length === 2); const [a, b] = of(h.all, 'hot'); expect(b.id).toBe(a.id); expect(b.seconds).toBeGreaterThan(a.seconds); const c = h.v.chains[b.id]; expect(c.hot).toBeGreaterThan(0.9); expect(h.v.aim?.kind).toBe('chain');
      h.frame(slash(c.degrees + (clean ? 90 : 0))); h.wait(0.8); expect(of(h.all, 'chain')).toMatchObject([{ id: c.id, hp: clean ? 0 : 1, clean }]); if (!clean) { h.frame(slash(c.degrees)); h.wait(0.8); expect(of(h.all, 'chain').length).toBe(2); } expect(c.hp).toBe(0); expect(h.v.sun.net).toBe(0.75); }
  });
  it('a ball struck in time flies back to the dragon; the shield only stops it', () => {
    let back = 0, held = 0; for (const seed of seeds(12)) for (const shield of [false, true]) { const h = new Hand({ seed, chapter: 1 }); if (!h.until(v => v.balls.length > 0 || v.state !== 'play', 40) || !h.v.balls.length) continue; h.until(v => v.balls[0].z - v.flyer.z < 15, 3, { shield }); h.frame(shield ? { shield } : slash()); const n = of(h.all, 'hurt').length; h.wait(1.1, { shield });
      if (shield) { held++; expect(of(h.all, 'hurt').filter(e => e.by === 'ball').length).toBe(0); expect(h.v.stats.returned).toBe(0); } else { back++; expect(h.v.stats.returned).toBe(1); expect(of(h.all, 'struck').some(e => e.by === 'ball')).toBe(true); expect(of(h.all, 'hurt').length).toBe(n); } }
    expect(back).toBeGreaterThan(4); expect(held).toBeGreaterThan(4);
  });
  it('full sword + sword up = the ray, three seconds', () => {
    const v0 = new Hand({ seed: 2 }), h = v0; (h.g as unknown as { gain(k: number): void }).gain(1); h.wait(2); expect(of(h.all, 'ready').length).toBe(1); expect(h.v.light).toBe(1); h.wait(0.2, { raise: true }); expect(of(h.all, 'ray')).toMatchObject([{ on: true }]); expect(h.v.light).toBe(0); expect(h.v.flyer.ray).toBeGreaterThan(0.8);
    const at = h.now; h.until(() => of(h.all, 'ray').length === 2, 6); expect((h.now - at) / 1000).toBeGreaterThan(2.6); expect((h.now - at) / 1000).toBeLessThan(4);
  });
  it('pause: time stands still; a missing player pauses it by himself and comes back', () => {
    const h = new Hand({ seed: 2 }); h.wait(1); h.g.pause(h.now, 'user'); const z = h.v.flyer.z; h.wait(2, { move: 1 }); expect(h.v.flyer.z).toBe(z); expect(h.v.why).toBe('user'); h.g.resume(h.now); h.wait(0.5); expect(h.v.flyer.z).toBeGreaterThan(z);
    h.wait(1, { trouble: 'missing' }); expect(h.v).toMatchObject({ state: 'paused', why: 'missing' }); h.wait(1.4); expect(h.v.state).toBe('play'); expect(of(h.all, 'pause').length).toBe(2);
  });
  it('the same seed gives the same game, at any frame rate nearly; another seed another', () => {
    const run = (seed: number) => JSON.stringify(game(KID, seed, { body: true }).all); expect(run(7)).toBe(run(7)); expect(run(7)).not.toBe(run(8)); for (const fps of [30, 144]) expect(game(GOOD, 7, { fps }).state).toBe('won');
  });
});

/** Somebody who knows the way down the tower and flies it no faster than a course may ask for. */
class Guide extends Hand {
  strikes = true; private struck = 0;
  get way() { return (this.g as unknown as { tower: { line: Dot[]; phase: string } | null }).tower; }
  go(o: Partial<Intent> = {}) {
    const v = this.v, f = v.flyer, T = tempo(this.body), p = this.way?.line.find(q => q.z > f.z - 0.5) ?? { x: 0, y: 0, z: f.z }, d = p.x - f.x - f.vx * 0.06, low = p.y < -2 && p.z - f.z < T.speed[2] * (this.body ? 0.9 : 0.6);
    const cut = this.strikes && !!v.gulp && this.now - this.struck > 550; if (cut) this.struck = this.now; return this.frame({ ...(this.body ? { lean: -p.x / FLY.span } : { move: Math.abs(d) < 0.3 ? 0 : d > 0 ? -1 : 1 }), duck: low, ...(cut ? slash() : {}), ...o });
  }
  readonly body: boolean;
  constructor(seed: number, body: boolean) { super({ seed, body, chapter: 2 }); this.body = body; }
  to(stretch: string, o: Partial<Intent> = {}) { for (let n = 0; n < 90 * 60 && this.v.stretch !== stretch && this.v.state === 'play'; n++) this.go(o); expect(this.v.stretch).toBe(stretch); }
}
const sure = (h: Hand) => { (h.g as unknown as { touch(): void }).touch = () => {}; };

describe('the tower of the sun', () => {
  it('the good way is open through every floor, the tail and the clock, at the speeds he really has; at most two dives before the last', () => {
    for (const body of bodies) { let floors = 0, bad = 0; for (const seed of seeds(40)) {
      const h = new Guide(seed, body), low = new Set<number>(), turns = new Set<number>(); for (let n = 0; n < 90 * 60 && h.v.stretch !== 'dive' && h.v.state === 'play'; n++) { h.go(); for (const b of h.v.blocks) { if (b.kind === 'floor' && b.y < -2) low.add(b.id); if (b.kind === 'arm' || b.kind === 'tail') turns.add(b.id); } }
      expect(h.v.stretch).toBe('dive'); expect(low.size).toBeLessThanOrEqual(2); expect(turns.size).toBeGreaterThanOrEqual(body ? 5 : 6); floors += of(h.all, 'clean').length; bad += of(h.all, 'hurt').length + of(h.all, 'crash').length + of(h.all, 'bump').length;
      const rows = of(h.all, 'clean').map(e => e.row); if (!of(h.all, 'crash').length) expect(rows).toEqual(rows.map((_, i) => i + 1));
    } expect(floors).toBeGreaterThan(40 * (body ? 9 : 10)); expect(bad, `${body}`).toBeLessThanOrEqual(2); }
  });
  it('every piece of the clock leaves a wide gap within reach, whatever it is', () => {
    const rnd = random(5); for (const body of bodies) { const T = tempo(body); for (const name of ['bar', 'cross', 'hand', 'gear', 'tail'] as const) for (let n = 0; n < 300; n++) { const from = (rnd() - 0.5) * 12, reach = T.ask.x * 0.8 * T.TOWER.turn[1], w = wheel(name, rnd, 0, from, reach, T.TOWER.room); expect(Math.abs(w.x - from)).toBeLessThanOrEqual(reach); for (const b of w.blocks) { expect(clear(b, w.x, 0, b.turn!), `${name} ${n}`).toBeGreaterThan(0.6); if (b.kind === 'arm') { expect(Math.abs(b.spin!)).toBeGreaterThanOrEqual(25); expect(Math.abs(b.spin!)).toBeLessThanOrEqual(60); } } }
      for (const name of ['bar', 'cross', 'hand', 'gear'] as const) for (let n = 0; n < 200; n++) { const w = wheel(name, rnd, 0, (rnd() - 0.5) * 12, T.ask.x * 0.8 * T.TOWER.turn[1], T.TOWER.room - T.TOWER.bold, T.TOWER.bold); for (const b of w.blocks) { expect(clear(b, w.x, 0, b.turn!), `bold ${name} ${n}`).toBeGreaterThan(0.4); expect(Math.abs(b.spin!)).toBeLessThanOrEqual(60); } }
    }
  });
  it('lost before the clock: from the first floor again; lost in the clock or later: a breath, then the clock again, as often as needed', () => {
    for (const body of bodies) for (const [where, again] of [['fight', 'floors'], ['clock', 'clock'], ['dive', 'clock']] as const) { const h = new Guide(3, body); h.to(where); for (let i = 0; i < 2; i++) {
      const g = h.g as unknown as { state: string }; g.state = 'lost'; h.frame(); h.all.length = 0; h.now += 2000; h.g.retry(h.now); h.take(); expect(h.v).toMatchObject({ state: 'play', chapter: 2, stretch: again }); expect(h.v.flyer.hearts).toBe(HEARTS); expect(of(h.all, 'stretch').map(e => e.name)).toEqual([again]); if (again === 'clock') expect(h.v.progress).toBeCloseTo(0.62, 2); else expect(h.v.progress).toBeLessThan(0.1);
      for (let n = 0; n < 2.4 * 60; n++) { h.go(); for (const b of h.v.blocks) expect(Math.abs(b.z - h.v.flyer.z)).toBeGreaterThan(5); } if (again === 'floors') break; }
      h.to('dive'); h.until(v => v.state === 'won', 30, { duck: true, raise: true }); expect(h.v.state).toBe('won'); expect(of(h.all, 'gulp').length).toBe(again === 'clock' ? 0 : 3); expect(of(h.all, 'stuck').length).toBe(1); }
  });
  it('a floor hides what is behind it: after it there is time to look, before the next hole and before the first thing that turns', () => {
    for (const body of bodies) for (const seed of seeds(20)) { const h = new Guide(seed, body), when = new Map<number, { z: number; t: number; floor: boolean }>(); let was = 0;
      while (h.v.stretch !== 'dive' && h.v.state === 'play') { was = h.v.flyer.z; h.go(); for (const b of h.v.blocks) if ((b.kind === 'floor' || b.kind === 'arm' || b.kind === 'gear' || b.kind === 'tail') && Math.abs(b.x) < 11 && was < b.z && h.v.flyer.z >= b.z) when.set(b.z, { z: b.z, t: h.v.time, floor: b.kind === 'floor' }); }
      const all = [...when.values()]; all.forEach((o, i) => { if (i && all[i - 1].floor) expect(o.t - all[i - 1].t, `${body} ${seed} ${i} ${o.floor}`).toBeGreaterThanOrEqual(o.floor ? (body ? 1.7 : 1.4) : body ? 2.6 : 2.2); }); expect(all.length).toBeGreaterThan(14); }
  });
  it('in the third grab a floor comes well after the warning, and the jaws do not close before it is passed', () => {
    for (const body of bodies) for (const seed of seeds(20)) for (const strikes of [true, false]) { const h = new Guide(seed, body); sure(h); h.strikes = strikes; h.to('clock'); const g = of(h.all, 'gulp')[2].at, end = (strikes ? of(h.all, 'freed') : of(h.all, 'swallow')).slice(-1)[0].at, met = [...of(h.all, 'clean'), ...of(h.all, 'crash')].map(e => e.at).filter(t => t > g); expect(met.length).toBe(1); expect((met[0] - g) / 1000).toBeGreaterThan(1.1); if (!strikes) expect((end - met[0]) / 1000).toBeGreaterThan(1); }
  });
  it('five stretches in their order, each of its length; three grabs from three sides, each announced', () => {
    for (const body of bodies) for (const seed of seeds(12)) { const h = new Guide(seed, body); h.to('dive'); h.until(v => v.state === 'won', 30, { duck: true, raise: true });
      expect(h.v.state).toBe('won'); const st = of(h.all, 'stretch'); expect(st.map(e => e.name)).toEqual(['floors', 'fight', 'clock', 'dive', 'rise']); const len = st.map((e, i) => ((st[i + 1]?.at ?? h.now) - e.at) / 1000); expect(len[0]).toBeGreaterThan(8); expect(len[1]).toBeGreaterThan(11); expect(len[2]).toBeGreaterThan(9); expect(len[3]).toBeGreaterThan(5); expect(len[4]).toBeGreaterThan(5.5); for (const l of len) expect(l).toBeLessThan(21);
      const burst = of(h.all, 'burst'), gulp = of(h.all, 'gulp'); expect(new Set(burst.map(e => e.from)).size).toBe(3); expect(burst[2].from).toBe('below'); expect(of(h.all, 'freed').length).toBe(3); burst.forEach((b, i) => { expect((gulp[i].at - b.at) / 1000).toBeGreaterThan(body ? 1.75 : 1.15); expect(gulp[i].seconds).toBeGreaterThan(body ? 4 : 2.9); }); expect(of(h.all, 'stuck').length).toBe(1); }
  });
  it('not freed he swallows it, burns his tongue and spits it out: time, no heart, and the last grab is easier', () => {
    for (const body of bodies) for (const seed of seeds(6)) { const h = new Guide(seed, body); sure(h); h.strikes = false; h.to('dive'); expect(of(h.all, 'swallow').length).toBe(3); expect(of(h.all, 'spit').length).toBe(3); expect(of(h.all, 'freed').length).toBe(0); expect(h.v.flyer.hearts).toBe(HEARTS); const g = of(h.all, 'gulp'); expect(g[2].seconds).toBeGreaterThan(tempo(body).TOWER.jaws[2] * 1.3); for (const w of of(h.all, 'warn')) expect(w.seconds).toBeGreaterThanOrEqual(body ? 1.5 : 1.1); }
  });
  it('the round wall holds him, softly and without harm', () => { for (const body of bodies) { const h = new Hand({ seed: 1, body, chapter: 2 }); sure(h); for (let n = 0; n < 400; n++) { h.frame({ move: 1, lean: 1, duck: n % 200 > 100 }); const f = h.v.flyer; if (n > 60) expect(Math.hypot(f.x / SHAFT.x, (f.y - SHAFT.y) / SHAFT.up)).toBeLessThan(1.16); } } });
  it('the last dive: low is faster; it cannot be failed; the sword up catches the sun just above the water, or after four seconds it happens by itself', () => {
    const took: number[] = []; for (const low of [true, false]) { const h = new Guide(2, false); h.to('dive'); const from = h.now, n = of(h.all, 'hurt').length; h.until(v => v.progress >= 1, 20, { duck: low }); took.push((h.now - from) / 1000); expect(h.v.hint).toBe('raise'); const at = h.now; h.until(v => v.sun.state === 'caught', 8, { raise: low }); const s = (h.now - at) / 1000; if (low) expect(s).toBeLessThan(0.5); else { expect(s).toBeGreaterThan(3.8); expect(s).toBeLessThan(4.4); }
      expect(h.v.bottom! - h.v.flyer.z).toBeGreaterThan(2); expect(h.v.bottom! - h.v.flyer.z).toBeLessThan(35); expect(of(h.all, 'hurt').length).toBe(n); expect(of(h.all, 'splash').length).toBe(1);
      let z = h.v.flyer.z, x = 0; while (h.v.state === 'play') { h.frame({ move: 1, ...(h.all.length % 2 ? slash() : {}) }); expect(h.v.flyer.z).toBeGreaterThanOrEqual(z); z = h.v.flyer.z; x = Math.min(x, h.v.flyer.x); h.all.push({ type: 'splash', at: 0, ch: 2 }); } expect(h.v.state).toBe('won'); expect(x).toBeLessThan(-5); expect(of(h.all, 'firework').length).toBeGreaterThan(8); expect(h.v.sun.z - h.v.flyer.z).toBeLessThan(2); }
    expect(took[1] - took[0]).toBeGreaterThan(1.8);
  });
  it('nobody falls through: idle or only slashing he loses, and only the first floor is a gift', () => { for (const body of bodies) for (const seed of seeds(20)) for (const only of ['nothing', 'slash'] as const) { const r = game({ ...KID, only }, seed, { body, chapter: 2, tries: 0 }); expect(r.state, `${only} ${seed} ${body}`).toBe('lost'); expect(of(r.all, 'clean').length).toBeLessThanOrEqual(2); } });
});

describe('fair and never empty', () => {
  it('seen in time, warned in time, one demand at a time, never three seconds without anything', () => {
    for (const body of bodies) { const T = tempo(body), worst = { gap: 0, blocks: 0, sparks: 0 }; for (const seed of seeds(24)) {
      const met = new Set<number>(); let busy = 0, live = false;
      const r = game(seed % 2 ? KID : GOOD, seed, { body, look: v => {
        const f = v.flyer, sec = (z: number) => (z - f.z) / T.speed[v.chapter];
        for (const o of [...v.blocks, ...v.cages, ...v.sparks]) if (!met.has(o.id)) { met.add(o.id); if (v.time > 0.5 && !v.stats.retries) expect(sec(o.z), 'seen').toBeGreaterThan(2.5); }
        if (v.beam?.live && !live) { for (const b of v.blocks) if (b.z + b.hz > f.z) expect(b.z - b.hz - f.z, 'a wall behind the flame').toBeGreaterThan(T.speed[v.chapter] * 1.2); expect(v.balls.filter(b => !b.back && b.z > f.z).length).toBe(0); } live = !!v.beam?.live;
        const something = v.scene > 0 || v.dragon.act || v.beam || v.balls.length || v.chains.some(c => c.hot > 0) || v.progress >= 1 || v.blocks.some(b => sec(b.z + b.hz) > 0 && sec(b.z - b.hz) < 1.5) || v.sparks.some(s => !s.got && sec(s.z) > 0 && sec(s.z) < 1) || v.cages.some(c => c.state === 'shut' && sec(c.z) > 0 && sec(c.z) < 1.8); if (something || v.state !== 'play') busy = v.time; worst.gap = Math.max(worst.gap, v.time - busy);
        worst.blocks = Math.max(worst.blocks, v.blocks.length); worst.sparks = Math.max(worst.sparks, v.sparks.length);
      } });
      for (const w of of(r.all, 'warn')) expect(w.seconds, w.act).toBeGreaterThanOrEqual(body ? 1.5 : 1.1);
      const acts = of(r.all, 'warn').filter(w => w.ch === 1); acts.forEach((a, i) => { if (i && !(a.act === 'beam' && a.at - acts[i - 1].at < (body ? 4000 : 3000))) expect(a.act).not.toBe(acts[i - 1].act); });
    } expect(worst.gap).toBeLessThan(3); expect(worst.blocks).toBeLessThan(40); expect(worst.sparks).toBeLessThan(70); }
  });
  it('from the first sight of the flame a safe place is always near enough', () => {
    let n = 0; for (const body of bodies) for (const seed of seeds(30)) { const T = tempo(body); let was = false; game(KID, seed, { body, look: v => { const b = v.beam, f = v.flyer; if (b && !was) { n++; const r = b.degrees * Math.PI / 180, need = b.half + 0.4; // at the worst he stands in the middle of it
      const ways = b.degrees ? [Math.max(...[-1, 1].map(s => 8.4 - s * f.x)) > need / Math.sin(r) + 1 ? need / Math.sin(r) / T.ask.x : 99] : [b.y > -1 ? (f.y - (b.y - need)) / T.ask.y : 0.4, 99]; expect(Math.min(...ways) + (body ? 0.5 : 0.35)).toBeLessThan(T.BEAM.again); } was = !!b; } }); }
    expect(n).toBeGreaterThan(60);
  });
  it('the hands of a slow player are not kept for ever', () => { for (const seed of seeds(3)) { const h = game({ ...GOOD, only: 'dodge', forget: 0 }, seed, { chapter: 1, only: true, tries: 20 }); expect(h.state).toBe('won'); if (!h.lost) expect(h.seconds).toBeLessThan(110); } });
});

describe('the bots', () => {
  for (const body of bodies) for (const [name, skill] of [['GOOD', GOOD], ['KID', KID], ['SLOW', SLOW]] as const) it(`${name} with ${body ? 'the body' : 'keys'} comes to the end`, () => {
    const all = seeds(60).map(seed => game(skill, seed, { body })), mean = (f: (r: typeof all[0]) => number) => all.reduce((s, r) => s + f(r), 0) / all.length, won = all.filter(r => r.state === 'won').length / all.length, first = all.filter(r => r.state === 'won' && !r.lost).length / all.length;
    const len = [0, 1, 2].map(c => median(all.map(r => r.took[c]))), jumps = mean(r => r.count.jump / r.seconds * 60);
    const once = all.filter(r => r.state === 'won' && r.lost < 2).length / all.length, bled = all.filter(r => r.stats.heartsLost > 0).length / all.length;
    expect(won).toBeGreaterThanOrEqual(0.95); expect(once).toBeGreaterThanOrEqual(skill === SLOW ? 0.85 : 0.95); if (skill !== SLOW) expect(first).toBeGreaterThan(0.85); if (skill === GOOD && !body) { expect(bled).toBeGreaterThanOrEqual(0.25); expect(bled).toBeLessThanOrEqual(0.5); } expect(jumps).toBeLessThan(6); expect(len[0]).toBeLessThan(48); expect(len[1]).toBeGreaterThan(28); expect(len[1]).toBeLessThan(75); expect(len[2]).toBeGreaterThan(44); expect(len[2]).toBeLessThan(69);
  });
});
