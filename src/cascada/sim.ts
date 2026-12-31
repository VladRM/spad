/**
 * Rules of the waterfall (docs/CASCADA.md). No DOM, no three, no clock; chance only from the seed; `view` is one object, written anew.
 *   const c = new Cascade({ seed }); c.start(now); each picture: c.push(intent) …, c.tick(now), c.drain()
 * One stroke = one line of ice, at once. In the climb it is put under his feet (or, while he still runs, at the end of the ramp he is on); in the last part under the feet of the crab.
 */
import { clamp, random, towards } from '../comun/util.ts';
import { cast, lay, lineOf, type Course, type Danger } from './sim/course.ts';
import { AIR, CHASE, CLAW, DROP, FLOW, HIT, LINE, SAY, SCENE, SLIDE, STAR, STOP, TAKE, TOSS, WHIRL, goldAt, tempo, type Tempo } from './tuning.ts';
import { HEARTS, ROUNDS, WIDE, type CascadeEvent, type CascadeOptions, type CascadeStats, type CascadeView, type Crab, type CrabAct, type Hero, type Hint, type Intent, type Line, type LineKind, type Part, type Text } from './types.ts';

const STEP = 1 / 120, RAD = Math.PI / 180;
type Draft = { -readonly [K in keyof CascadeView]: CascadeView[K] extends readonly (infer T)[] ? T[] : CascadeView[K] };
export const kindOf = (d: number): LineKind => (Math.abs(d) < LINE.flat ? 'roof' : Math.abs(d) > LINE.steep ? 'jet' : 'ramp');
/** Height of a line over x. */
export const heightAt = (l: Line, x: number) => (Math.abs(l.x1 - l.x0) < 1e-4 ? Math.max(l.y0, l.y1) : l.y0 + (l.y1 - l.y0) * clamp((x - l.x0) / (l.x1 - l.x0)));

export class Cascade {
  readonly view: CascadeView; private readonly v: Draft; private readonly o: CascadeOptions; private readonly T: Tempo; private readonly way: Course; private readonly rnd: () => number;
  private out: CascadeEvent[] = []; private last = NaN; private rest = 0; private id = 1000; private stop = 0; private strokes: { degrees: number; ago: number }[] = []; private later: { at: number; e: CascadeEvent }[] = [];
  /** Jets in a row; ramps without a stop; how long he floats this time; where the leap to the terrace began. */ private jets = 0; private row = 0; private floatFor = 1; private from = { x: 0, y: 0 };
  private sparkRow = 0; private sparkAt = -9; /** next threat; no other one before; the line a log rolls on */ private threat = 0; private heel: { kind: Danger; at: number } | null = null; private quiet = 0; private bed = new Map<number, number>();
  /** The crab: speed on a ramp, his fall, how long he runs on nothing, tries in this round, wait before he comes. */ private cv = 0; private cvx = 0; private cvy = 0; private airFor = 1; private tries = 0; private hold = 0;
  private said = { toss: 0, bonk: 0, claw: false, comes: false, jet: -99, dance: -99 }; private known = new Set<string>(); private hintFor = 0;

  constructor(o: CascadeOptions) {
    this.o = o; this.T = tempo(!!o.body); const w = this.way = lay(o.seed, this.T); this.rnd = random(o.seed * 977 + 5);
    const stats: CascadeStats = { seconds: 0, sparks: 0, sparksOf: w.sparks.length, wheels: 0, wheelsOf: w.wheels.length, lines: 0, bestRow: 0, bonks: 0, bumps: 0, heartsLost: 0, retries: 0, stars: 0 };
    this.v = { now: 0, time: 0, pace: 1, state: 'play', why: null, part: 0, progress: 0, scene: 0, what: null, mid: w.mid, lip: w.lip, hero: hero(), crab: crab(), lines: [], drops: [], claw: null, whirls: w.whirls, wheels: w.wheels, sparks: w.sparks, rocks: w.rocks, hint: null, sword: null, stats }; this.view = this.v;
  }

  // ───────────────────────── life
  start(now: number) { this.last = now; this.v.now = now; this.enter(this.o.part ?? 0); }
  push(i: Intent) { if (i.sword) this.v.sword = i.sword; if (this.v.state === 'play' && i.slash) this.strokes.push({ degrees: i.slash.degrees, ago: i.slash.ago / 1000 }); }
  tick(now: number) {
    const v = this.v; if (Number.isNaN(this.last)) this.last = now; const dt = clamp((now - this.last) / 1000, 0, 0.25); this.last = now; v.now = now; if (v.state !== 'play') { this.strokes.length = 0; if (v.state === 'won') v.time += dt; return; }
    for (const s of this.strokes) this.stroke(s.degrees, s.ago); this.strokes.length = 0;
    for (this.rest += dt; this.rest >= STEP; this.rest -= STEP) { if (this.stop > 0) { this.stop -= STEP; v.pace = 0; continue; } v.pace = 1; this.step(STEP); if (v.state !== 'play') return; }
  }
  drain() { const o = this.out; this.out = []; return o; }
  pause(_now: number, why: 'user') { if (this.v.state === 'play') { this.v.state = 'paused'; this.v.why = why; this.out.push({ type: 'pause' }); } }
  resume(now: number) { if (this.v.state === 'paused') { this.v.state = 'play'; this.v.why = null; this.last = now; this.strokes.length = 0; this.out.push({ type: 'resume' }); } }
  /** This part again, all hearts. What was found stays found. */
  retry(now: number) { this.last = now; this.v.state = 'play'; this.v.stats.retries++; this.known.clear(); this.out.push({ type: 'retry' }); this.enter(this.v.part); }

  private enter(part: Part) {
    const v = this.v, h = v.hero, c = v.crab; v.part = part; v.scene = v.progress = 0; v.what = null; v.lines.length = v.drops.length = this.later.length = 0; this.heel = null; v.claw = null; v.hint = null; this.row = this.jets = 0; this.stop = this.rest = 0; this.quiet = 1.2; this.tries = 0;
    Object.assign(h, hero()); Object.assign(c, crab()); this.floatFor = this.T.float;
    if (part === 1) { h.y = v.mid + 0.4; h.act = 'air'; this.floatFor = TOSS.float + 1; c.act = 'chase'; c.y = h.y - CHASE.far; this.threat = 0; }
    if (part === 2) { h.y = v.lip; h.act = 'perch'; for (const w of v.wheels) if (w.y > v.lip && w.lit && !w.great) { w.lit = false; v.stats.wheels--; } this.round(0, 0.6); }
    this.out.push({ type: 'part', index: part }); if (part === 2) this.say(SAY.top, 2300);
  }

  // ───────────────────────── a stroke
  private stroke(degrees: number, ago: number) {
    const v = this.v; if (v.scene > 0) return; const d = lineOf(degrees); if (v.hint === 'draw') this.hintFor = Math.min(this.hintFor, 0.2);
    if (v.part === 2) this.under(d); else this.climb(d, ago);
  }
  private climb(d: number, ago: number) {
    const v = this.v, h = v.hero, kind = kindOf(d); if ((h.act === 'tossed' || h.act === 'hit') && h.k < 0.6) return; v.stats.lines++;
    const busy = (h.act === 'run' && h.k < 0.92) || h.act === 'link' || (h.act === 'jet' && h.k < 0.7); let x = h.x, y = h.y;
    // while he still runs, the stroke lies ready at the end; a better one takes its place
    if (busy) { for (const l of v.lines) if (l.next) this.shatter(l); const on = this.on(); if (on) { x = on.x1 + (on.wall && on.kind === 'ramp' && Math.sign(d) === -h.dir ? -0.35 * h.dir : 0); y = on.y1 + LINE.gap; } if (h.act === 'link') { h.act = 'run'; h.k = 1; } }
    const l = this.build(kind, 'hero', x, y, d, LINE.len), fast = busy || h.act === 'hang' || h.act === 'stand' || (h.act !== 'slip' && h.since - ago < this.floatFor * FLOW.within);
    if (kind === 'ramp') { h.flow = clamp(fast ? h.flow + FLOW.step : h.flow * 0.4); this.row = fast ? this.row + 1 : 1; this.jets = 0; } else { if (!fast) this.row = 0; if (kind === 'jet') this.jets++; }
    l.row = this.row; v.stats.bestRow = Math.max(v.stats.bestRow, this.row); l.next = busy;
    this.out.push({ type: 'line', id: l.id, kind, whose: 'hero', x, y, degrees: d, row: l.row, ahead: busy }); if (!busy) this.board(l);
  }
  private build(kind: LineKind, whose: Line['whose'], x: number, y: number, d: number, len: number): Line {
    const v = this.v, side = d < 0 ? -1 : 1, up = Math.abs(d); let x0 = x, y0 = y, x1 = x, y1 = y, wall = false;
    if (kind === 'ramp') { const c = cast(x, y, side > 0 ? up : 180 - up, len, v.rocks), l = c.hit === 'y' ? c.len : Math.max(LINE.least, c.len); wall = c.hit !== null; x1 = clamp(x + side * Math.cos(up * RAD) * l, -WIDE + LINE.skin, WIDE - LINE.skin); y1 = y + Math.sin(up * RAD) * l; }
    else if (kind === 'jet') { const c = cast(x, y, 90, LINE.jet * (this.jets ? LINE.again : 1), v.rocks); y1 = y + c.len; wall = c.hit !== null; }
    else { x0 = x - LINE.half; x1 = x + LINE.half; y0 = y1 = y + LINE.roof; const t = Math.tan(d * RAD) * LINE.half; y0 -= t; y1 += t; }
    const l: Line = { id: this.id++, kind, whose, x0, y0, x1, y1, degrees: d, next: false, state: 'ice', since: 0, row: 0, wall }; v.lines.push(l); if (v.lines.length > 14) v.lines.shift(); return l;
  }
  private on() { const id = this.v.hero.line; return this.v.lines.find((l) => l.id === id) ?? null; }
  private shatter(l: Line) { if (l.state === 'broken') return; l.state = 'broken'; l.since = 0; l.next = false; this.out.push({ type: 'break', id: l.id, x: (l.x0 + l.x1) / 2, y: (l.y0 + l.y1) / 2 }); }
  private clearAhead() { for (const l of this.v.lines) if (l.next) this.shatter(l); }
  /** Steps on it. */
  private board(l: Line) {
    const h = this.v.hero, old = this.on(); if (old?.kind === 'roof' && old !== l) this.shatter(old); l.next = false; h.line = l.id; h.vx = h.vy = 0; h.float = 1;
    if (l.kind === 'ramp') { h.dir = l.degrees < 0 ? -1 : 1; h.slope = Math.abs(l.degrees); h.act = 'run'; h.x = l.x0; h.y = l.y0; this.out.push({ type: 'step', row: l.row }); } else { h.act = l.kind === 'jet' ? 'jet' : 'hang'; h.slope = 0; }
    h.since = h.k = 0;
  }

  // ───────────────────────── one step of the clock
  private step(dt: number) {
    const v = this.v, h = v.hero; v.time += dt; if (v.what !== 'end') v.stats.seconds += dt; h.since += dt; v.crab.since += dt; h.hurt = Math.max(0, h.hurt - dt / 0.9); h.safe = Math.max(0, h.safe - dt);
    for (let i = v.lines.length - 1; i >= 0; i--) { const l = v.lines[i]; l.since += dt; if (l.state === 'ice' && !l.next && l.since > LINE.ice && l.id !== h.line && l.id !== v.crab.line) { l.state = 'melt'; l.since = 0; this.out.push({ type: 'melt', id: l.id }); } else if (l.state !== 'ice' && l.since > LINE.melt) v.lines.splice(i, 1); }
    for (const w of v.wheels) if (w.lit) w.since += dt; for (const s of v.sparks) if (s.got) s.since += dt;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.later[i].at <= v.time) this.out.push(this.later.splice(i, 1)[0].e);
    if (v.hint && (this.hintFor -= dt) <= 0) v.hint = null;
    if (v.scene > 0) { this.scene(dt); return; }
    if (v.part === 2) { this.fall(dt); return; }
    this.move(dt); this.collect(); this.chase(dt); if (v.state !== 'play') return; if (v.part === 1) this.threats(); this.quiet -= dt; this.falling(dt); this.snapping(dt); if (v.state !== 'play') return;
    const from = v.part ? v.mid : 0, to = v.part ? v.lip : v.mid; v.progress = clamp(Math.max(v.progress, (h.y - from) / (to - from)));
    if (v.part === 0 && v.time > 0.7 && !v.stats.lines) this.guide('draw', 9);
    if (h.y < to || h.act === 'hit') return;
    if (this.o.only) { this.win(); return; }
    if (v.part === 0) { v.part = 1; v.progress = 0; this.threat = 0; this.quiet = 1; this.out.push({ type: 'part', index: 1 }); return; }
    v.scene = 1e-6; v.what = 'over'; h.act = 'over'; h.since = 0; this.from = { x: h.x, y: h.y }; v.claw = null; v.drops.length = 0; v.crab.act = 'hidden'; this.clearAhead(); this.out.push({ type: 'scene', what: 'over' });
  }
  private scene(dt: number) {
    const v = this.v, h = v.hero; v.scene = Math.min(1, v.scene + dt / (v.what === 'over' ? SCENE.over : SCENE.end)); const k = v.scene;
    if (v.what === 'over') { const e = k * k * (3 - 2 * k); h.k = k; h.x = this.from.x * (1 - e); h.y = this.from.y + (v.lip - this.from.y) * e + 2.4 * Math.sin(Math.PI * k); h.vy = 2.4 * Math.PI * Math.cos(Math.PI * k) / SCENE.over; if (k >= 1) { const { hearts } = h; this.enter(2); h.hearts = hearts; } return; }
    { const gold = v.lip + goldAt(v.wheels.find((w) => w.great)!.since); for (const w of v.wheels) if (!w.lit && w.y > Math.max(v.lip, gold)) this.light(w.id); } // the light runs down and starts what still stands
    if (v.crab.act === 'splash') { v.crab.k = clamp(v.crab.since / SLIDE.splash); if (v.crab.k >= 1) this.act('beaten'); } if (k >= 1) this.win();
  }
  private win() {
    const s = this.v.stats, share = 0.45 * s.sparks / Math.max(1, s.sparksOf) + 0.3 * s.wheels / Math.max(1, s.wheelsOf) + 0.25 * clamp(1 - s.heartsLost / 3 - s.retries / 2); s.stars = 1 + (share >= STAR.two ? 1 : 0) + (share >= STAR.three ? 1 : 0); this.v.state = 'won'; this.out.push({ type: 'won' });
  }

  /** The hero on the wall. */
  private move(dt: number) {
    const v = this.v, h = v.hero, l = this.on(), quick = 1 + FLOW.fast * h.flow;
    switch (h.act) {
      case 'run': {
        if (!l) { this.fly(0, 0); break; } const len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0), secs = Math.max(0.08, LINE.secs * (len / LINE.len) * (1 - LINE.heavy * 0.7 + LINE.heavy * Math.sin(h.slope * RAD)) / quick); h.k = Math.min(1, h.k + dt / secs); h.vx = (l.x1 - l.x0) / secs; h.vy = (l.y1 - l.y0) / secs; h.x = l.x0 + (l.x1 - l.x0) * h.k; h.y = l.y0 + (l.y1 - l.y0) * h.k;
        if (h.k >= 1) this.done(l); break;
      }
      case 'link': {
        const n = v.lines.find((q) => q.next); if (!n || !l) { this.fly(h.dir * AIR.on * 0.5, AIR.up * 0.6); break; } const k = h.k = Math.min(1, h.k + dt * quick / LINE.link), sx = n.kind === 'roof' ? (n.x0 + n.x1) / 2 : n.x0, sy = n.kind === 'roof' ? (n.y0 + n.y1) / 2 - LINE.roof : n.y0; h.x = l.x1 + (sx - l.x1) * k; h.y = l.y1 + (sy - l.y1) * k + 0.12 * Math.sin(Math.PI * k); if (k >= 1) this.board(n); break;
      }
      case 'jet': {
        if (!l) { this.fly(0, 0); break; } const k = h.k = Math.min(1, h.since / LINE.jetSecs); h.x = l.x0; h.y = l.y0 + (l.y1 - l.y0) * (1 - (1 - k) ** 1.7); h.vy = 6 * (1 - k); if (k >= 1) this.done(l); break;
      }
      case 'hang': h.k = Math.min(1, h.since / LINE.hang); if (!l || l.state !== 'ice' || h.k >= 1) { if (l) this.shatter(l); this.fly(0, 0); } break;
      case 'tossed': { const k = h.k = Math.min(1, h.since / TOSS.secs); h.vy = 2 * TOSS.high * (1 - k) / TOSS.secs; h.y += h.vy * dt; h.x = this.clear(h.x - Math.sign(h.x) * 1.5 * dt, h.y); if (k >= 1) this.fly(0, 0.5, Math.max(TOSS.float, this.T.float)); break; }
      case 'hit': h.k = Math.min(1, h.since / HIT.secs); h.y -= HIT.down * (1 - h.k * 0.6) * dt; h.x = this.clear(h.x + h.vx * dt, h.y); if (h.k >= 1) this.fly(0, 0, this.T.float * 1.2); break;
      case 'air': case 'slip': {
        const w = v.part < 2 ? v.whirls.find((q) => Math.hypot(q.x - h.x, q.y - h.y - 0.8) < WHIRL.r) : undefined; if (w) h.vx += Math.sign(w.x - h.x) * WHIRL.pull * dt;
        h.vx *= Math.exp(-AIR.drag * dt); h.float = h.act === 'slip' ? 0 : clamp(1 - h.since / this.floatFor);
        if (h.act === 'air') { h.vy = Math.max(-AIR.sink, h.vy - AIR.fall * dt); if (h.since > this.floatFor) { h.act = 'slip'; h.since = 0; h.flow = 0; this.row = 0; this.out.push({ type: 'slip' }); } } else h.vy = Math.max(-AIR.most, h.vy - AIR.slip * dt);
        h.x = this.clear(h.x + h.vx * dt, h.y); h.y += h.vy * dt; if (v.part === 0 && h.y <= 0) { h.y = 0; h.act = 'stand'; h.since = 0; h.vx = h.vy = 0; } break;
      }
    }
  }
  /** The end of a ramp or a jet: on to the next one, against the rock, or into the air. */
  private done(l: Line) {
    const v = this.v, h = v.hero; if (v.lines.some((q) => q.next)) { h.act = 'link'; h.since = h.k = 0; return; }
    if (l.kind === 'jet') { this.fly(0, l.wall ? 0 : 2.2); if (l.wall) this.aside(); return; }
    if (l.wall) { this.out.push({ type: 'thud', side: h.dir, x: h.x, y: h.y }); h.flow *= 0.6; this.fly(-h.dir * AIR.off, AIR.offUp); this.aside(); return; }
    this.out.push({ type: 'leap', x: h.x, y: h.y }); this.fly(h.dir * AIR.on * (0.5 + Math.cos(h.slope * RAD)), AIR.up);
  }
  private fly(vx: number, vy: number, float = this.T.float) { const h = this.v.hero; h.act = 'air'; h.since = 0; h.k = 0; h.vx = vx; h.vy = vy; h.float = 1; h.line = 0; this.floatFor = float; }
  /** Under a rock: off to its nearer side, there the way is free. */
  private aside() { const h = this.v.hero, r = this.v.rocks.find((q) => h.x > q.x0 - 0.6 && h.x < q.x1 + 0.6 && h.y < q.y0 + 0.2 && h.y > q.y0 - 3); if (r) { const s = h.x < (r.x0 + r.x1) / 2 ? -1 : 1; h.vx = s * 7; h.dir = s; h.vy = 1.5; } }
  /** Nobody stands inside a rock. */
  private clear(x: number, y: number) { const S = LINE.skin, was = this.v.hero.x; x = clamp(x, -WIDE + S, WIDE - S); for (const r of this.v.rocks) if (y > r.y0 - 1.5 && y < r.y1 && x > r.x0 - S && x < r.x1 + S) x = was < (r.x0 + r.x1) / 2 ? r.x0 - S : r.x1 + S; return x; }

  private collect() {
    const v = this.v, h = v.hero, y = h.y + 0.8;
    for (const s of v.sparks) if (!s.got && Math.abs(s.y - y) < TAKE.spark && Math.hypot(s.x - h.x, s.y - y) < TAKE.spark) { s.got = true; s.since = 0; v.stats.sparks++; this.sparkRow = v.time - this.sparkAt < 0.9 ? this.sparkRow + 1 : 0; this.sparkAt = v.time; this.out.push({ type: 'spark', id: s.id, row: this.sparkRow }); }
    for (const w of v.wheels) if (!w.lit && Math.hypot(w.x - h.x, w.y - y) < TAKE.wheel) this.light(w.id);
  }
  private light(id: number) { const w = this.v.wheels.find((q) => q.id === id)!; w.lit = true; w.since = 0; this.v.stats.wheels++; this.out.push({ type: 'wheel', id, x: w.x, y: w.y, great: w.great }); }

  // ───────────────────────── the crab in the foam below
  private chase(dt: number) {
    const v = this.v, h = v.hero, c = v.crab;
    if (c.act === 'hidden') {
      const high = h.y > this.way.comes; if (!high && !(h.act === 'stand' && h.since > CHASE.late)) return;
      this.act('chase'); c.y = h.y - (high ? CHASE.far * 0.8 : 5); c.x = h.x * 0.5; this.out.push({ type: 'crab', what: 'comes' }); if (!this.said.comes) { this.said.comes = true; this.say(SAY.comes, 2600); } return;
    }
    c.x += (h.x - c.x) * (1 - Math.exp(-1.2 * dt)); const d = h.y - c.y;
    if (c.act === 'chase') c.y += this.T.rise[v.part ? 1 : 0] * (d < 3.5 ? 0.75 : 1) * dt; else if (c.act === 'laugh') { if (c.since > CHASE.laugh) this.act('chase'); } else if (c.act === 'bonk') { c.y -= CHASE.bonk * 2 * Math.max(0, 1 - c.since / 0.8) / 0.8 * dt; if (c.since > CHASE.bonkSecs) this.act('chase'); }
    if (d > CHASE.far) c.y += (d - CHASE.far) * (1 - Math.exp(-4 * dt));
    if (c.act !== 'chase' || d >= CHASE.reach || h.safe > 0 || h.act === 'tossed') return;
    this.act('laugh'); c.y = h.y - CHASE.back; this.out.push({ type: 'crab', what: 'toss' }); this.stop = STOP.toss; if (this.hurt('toss')) return; for (const l of v.lines) this.shatter(l); h.act = 'tossed'; h.since = h.k = 0; h.line = 0; h.safe = TOSS.safe; this.say(SAY.toss[this.said.toss++ % SAY.toss.length], 1500);
  }
  /** True when it was the last heart. */
  private hurt(by: 'toss' | 'claw' | 'wheel') {
    const v = this.v, h = v.hero; h.hearts--; h.hurt = 1; h.flow = 0; this.row = 0; v.stats.heartsLost++; this.out.push({ type: 'hurt', hearts: h.hearts, by }); if (h.hearts > 0) return false;
    v.state = 'lost'; this.out.push({ type: 'lost' }); return true;
  }

  // ───────────────────────── what comes at him
  private threats() {
    const v = this.v, h = v.hero, n = this.heel; if (h.act === 'tossed' || h.act === 'hit') { this.heel = null; return; }
    if (n) { if (v.time >= n.at && !(n.kind === 'claw' && v.claw)) { this.heel = null; this.send(n.kind); } return; }
    const t = this.way.threats[this.threat]; if (!t || h.y < t.y || this.quiet > 0 || v.claw) return; this.threat++; this.send(t.kind); if (t.then) this.heel = { kind: t.then, at: v.time + (t.kind === 'claw' ? this.T.claw : this.T.warn) * this.T.heel };
  }
  private send(kind: Danger) {
    const v = this.v, h = v.hero;
    if (kind === 'claw') { this.quiet = this.T.claw + 1; const side = h.x < 0 ? -1 : 1; v.claw = { id: this.id++, side, x: side * WIDE, y: h.y + 0.9, state: 'warn', k: 0, hit: false }; this.out.push({ type: 'warn', what: 'claw', side, seconds: this.T.claw }); this.guide('aside', this.T.claw * 0.8); if (!this.said.claw) { this.said.claw = true; this.say(SAY.claw, 1500); } return; }
    this.quiet = this.T.warn * 0.9; const wide = kind === 'log' ? DROP.log : DROP.pot, x = clamp(h.x + (this.rnd() - 0.5) * 0.8, -WIDE + wide, WIDE - wide); v.drops.push({ id: this.id++, kind, x, y: h.y + DROP.above, vx: 0, vy: 0, turn: 0, state: 'warn', k: 0 }); this.out.push({ type: 'warn', what: 'drop', side: 0, seconds: this.T.warn }); this.guide('roof', this.T.warn * 0.9);
  }
  private falling(dt: number) {
    const v = this.v, h = v.hero, c = v.crab, H = DROP.high;
    for (let i = v.drops.length - 1; i >= 0; i--) {
      const d = v.drops[i], wide = d.kind === 'log' ? DROP.log : DROP.pot, from = d.y;
      if (d.state === 'warn') { d.k = Math.min(1, d.k + dt / Math.max(0.3, this.T.warn - 0.8 * DROP.above / DROP.speed)); d.y = h.y + DROP.above; if (d.k >= 1) { d.state = 'fall'; d.vy = -DROP.speed; } continue; } // it is on his height when the warning is over
      d.turn += dt * (d.vx ? -d.vx * 1.6 : 1.4);
      if (d.state === 'fall') {
        d.vy = Math.max(-DROP.speed * 1.5, d.vy - 4 * dt); d.y += d.vy * dt; d.x = clamp(d.x + d.vx * dt, -WIDE + 0.5, WIDE - 0.5); d.vx *= Math.exp(-dt);
        const l = v.lines.find((q) => q.state === 'ice' && q.kind !== 'jet' && d.x > Math.min(q.x0, q.x1) - 0.3 && d.x < Math.max(q.x0, q.x1) + 0.3 && from - H >= heightAt(q, d.x) - 0.1 && d.y - H < heightAt(q, d.x));
        if (l) { d.state = 'roll'; this.bed.set(d.id, l.id); d.y = heightAt(l, d.x) + H; d.vx = (Math.abs(l.degrees) > 4 ? -Math.sign(l.degrees) : Math.sign(c.x - d.x) || 1) * DROP.roll * (l.kind === 'roof' ? 0.8 : Math.cos(l.degrees * RAD)); this.out.push({ type: 'block', id: d.id, x: d.x, y: d.y }); }
      } else {
        const bed = this.bed.get(d.id), l = v.lines.find((q) => q.id === bed && q.state === 'ice'); d.x += d.vx * dt; if (!l || d.x < Math.min(l.x0, l.x1) - 0.2 || d.x > Math.max(l.x0, l.x1) + 0.2 || Math.abs(d.x) > WIDE - 0.4) { d.state = 'fall'; d.vy = -2; d.vx *= 0.5; } else d.y = heightAt(l, d.x) + H;
      }
      if (d.state === 'fall' && h.safe <= 0 && h.act !== 'hang' && Math.abs(d.x - h.x) < wide + 0.32 && d.y - H < h.y + 1.5 && d.y + H > h.y + 0.1) { h.act = 'hit'; h.since = h.k = 0; h.line = 0; h.flow = 0; this.row = 0; h.vx = (Math.sign(h.x - d.x) || 1) * 2; h.safe = HIT.safe; h.hurt = 0.6; v.stats.bumps++; this.clearAhead(); d.vy = -4; d.vx = -h.vx; this.out.push({ type: 'bump', id: d.id }); }
      else if (from > h.y + 0.8 && d.y <= h.y + 0.8 && h.safe <= 0 && Math.abs(d.x - h.x) < wide + 1.2) this.out.push({ type: 'near', what: 'drop' });
      if ((c.act === 'chase' || c.act === 'laugh') && d.y < c.y + 1.2 && d.y > c.y - 1 && Math.abs(d.x - c.x) < wide + 1.7) { this.act('bonk'); v.stats.bonks++; this.out.push({ type: 'crab', what: 'bonk' }); this.say(SAY.bonk[this.said.bonk++ % SAY.bonk.length], 1500); this.gone(i); continue; }
      if (d.y < h.y - 13) this.gone(i);
    }
  }
  private gone(i: number) { const [d] = this.v.drops.splice(i, 1); this.bed.delete(d.id); }
  private snapping(dt: number) {
    const v = this.v, c = v.claw, h = v.hero; if (!c) return; const all = CLAW.strike + CLAW.hold;
    if (c.state === 'warn') { c.k = Math.min(1, c.k + dt / this.T.claw); if ((1 - c.k) * this.T.claw > CLAW.lock) c.y += (h.y + 0.9 + Math.max(0, h.vy) * 0.25 - c.y) * (1 - Math.exp(-7 * dt)); if (c.k >= 1) { c.state = 'strike'; c.k = 0; } return; }
    if (c.state === 'back') { c.k += dt / CLAW.back; c.x = c.side * (CLAW.to + (WIDE + 1 - CLAW.to) * clamp(c.k)); if (c.k >= 1) v.claw = null; return; }
    const was = c.k; c.k = Math.min(1, c.k + dt / all); c.x = c.side * (WIDE - (WIDE - CLAW.to) * (1 - (1 - clamp(c.k * all / CLAW.strike)) ** 3));
    if (!c.hit && h.safe <= 0 && h.x * c.side > c.x * c.side - 0.35 && Math.abs(h.y + 0.8 - c.y) < CLAW.half) { c.hit = true; this.stop = STOP.toss; this.out.push({ type: 'snap', side: c.side, y: c.y, hit: true }); if (this.hurt('claw')) return; h.act = 'hit'; h.since = h.k = 0; h.line = 0; h.vx = -c.side * 5; h.safe = HIT.safe + 0.8; this.clearAhead(); }
    if (was < 0.5 && c.k >= 0.5 && !c.hit) this.out.push({ type: 'snap', side: c.side, y: c.y, hit: false }, { type: 'near', what: 'claw' }); if (c.k >= 1) { c.state = 'back'; c.k = 0; }
  }

  // ───────────────────────── the last fall: the same stroke, under the feet of the crab
  private act(a: CrabAct) { const c = this.v.crab; c.act = a; c.since = 0; c.k = 0; }
  private round(n: number, wait: number) { const v = this.v, c = v.crab, s = SLIDE.side[n]; c.round = n; c.needs = SLIDE.needs[n]; c.linked = 0; c.line = 0; c.dir = -s as 1 | -1; c.x = s * (WIDE + 1.2); c.y = v.lip + SLIDE.from[n]; this.tries = 0; this.act('hidden'); this.hold = wait; }
  private under(d: number) {
    const v = this.v, c = v.crab, a = Math.abs(d), kind = kindOf(d), sliding = c.act === 'slide'; if (!['climb', 'air', 'slide', 'dance'].includes(c.act) || (sliding && kind !== 'ramp')) return; v.stats.lines++;
    let x = c.x, y = c.y, l: Line; const on = v.lines.find((q) => q.id === c.line); if (sliding && on) { this.clearAhead(); x = on.x1; y = on.y1 - 0.5; } else if (on) this.shatter(on);
    if (kind === 'ramp') { const down = d > 0 ? -1 : 1, cos = Math.cos(a * RAD), sin = Math.sin(a * RAD), room = Math.max(0, down > 0 ? SLIDE.wide - x : x + SLIDE.wide) / cos, deep = Math.max(0.6, (y - v.lip - SLIDE.pool) / sin), len = Math.max(0.2, Math.min(SLIDE.len, room, deep)); l = { id: this.id++, kind, whose: 'crab', x0: x, y0: y, x1: x + down * cos * len, y1: y - sin * len, degrees: d, next: sliding, state: 'ice', since: 0, row: c.linked + 1, wall: room <= SLIDE.len && room <= deep }; v.lines.push(l); }
    else { l = this.build(kind, 'crab', x, kind === 'roof' ? y - LINE.roof : y, d, 1); if (kind === 'jet') l.y1 = l.y0 + SLIDE.jet; }
    this.out.push({ type: 'line', id: l.id, kind, whose: 'crab', x, y, degrees: d, row: l.row, ahead: sliding }); if (!sliding) this.ride(l);
  }
  private ride(l: Line) {
    const v = this.v, c = v.crab; l.next = false; c.line = l.id;
    if (l.kind === 'ramp') { c.linked++; c.dir = l.degrees > 0 ? -1 : 1; c.slope = Math.abs(l.degrees); this.act('slide'); this.cv = Math.max(SLIDE.speed, this.cv * 0.6); this.out.push({ type: 'slide', linked: c.linked }); if (c.round === ROUNDS - 1 && c.linked === ROUNDS) this.say(SAY.last, 2000); return; }
    c.linked = 0; const jet = l.kind === 'jet', k = jet ? 'jet' : 'dance'; this.act(k); if (v.time - this.said[k] > 6) { this.said[k] = v.time; this.say(SAY[k], 1400); }
  }
  private fall(dt: number) {
    const v = this.v, c = v.crab, top = v.lip + SLIDE.wheel, l = v.lines.find((q) => q.id === c.line) ?? null; v.progress = clamp((c.plates + clamp(c.linked / c.needs) * 0.8) / ROUNDS);
    switch (c.act) {
      case 'hidden': if ((this.hold -= dt) <= 0) { this.act('enter'); this.out.push({ type: 'enter', round: c.round, needs: c.needs }); if (c.round) this.say(SAY.round[c.round], 1900); } break;
      case 'enter': { const k = c.k = Math.min(1, c.since / SLIDE.enter), s = SLIDE.side[c.round]; c.x = s * (WIDE + 1.2 + (SLIDE.x - WIDE - 1.2) * (1 - (1 - k) ** 2)); if (k >= 1) this.act('climb'); break; }
      case 'climb': { // always towards the wheel, whatever is between
        const speed = SLIDE.climb * (this.T.float > 1 ? 0.75 : 1) * (1 + SLIDE.again * Math.min(4, this.tries)), far = Math.max(0.1, top - c.y); c.linked = 0; this.cv = 0; c.y += speed * dt; const sway = SLIDE.sway[c.round] * clamp(far / 3 - 0.3); if (sway) { const to = SLIDE.side[c.round] * sway * Math.cos(c.since * 2.1), was = c.x; c.x = towards(c.x, to, 4.5 * dt); if (Math.abs(c.x - was) > 0.004) c.dir = c.x > was ? 1 : -1; } else c.x = towards(c.x, 0, speed * (Math.abs(c.x) > SLIDE.x ? 1 : 0.75 * Math.min(1, 2.5 / far)) * dt); c.k = clamp(1 - far / SLIDE.wheel); this.guide('under', 4);
        if (c.y >= top) { this.act('wheel'); this.out.push({ type: 'stopped' }); this.say(SAY.stopped, 1600); } break;
      }
      case 'wheel': c.x = towards(c.x, 0, 2 * dt); if (c.since - dt < 0.55 && c.since >= 0.55 && this.hurt('wheel')) return; if (c.since > SLIDE.hold) { this.tries = 0; this.fling(0, 2); } break;
      case 'slide': {
        if (!l) { this.fling(c.dir * 2, 1); break; } const len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0); this.cv = Math.min(SLIDE.most, this.cv + SLIDE.more * dt); c.k = Math.min(1, c.k + this.cv * dt / Math.max(0.3, len)); c.x = l.x0 + (l.x1 - l.x0) * c.k; c.y = l.y0 + (l.y1 - l.y0) * c.k;
        if (c.k >= 1) { if (c.y <= v.lip + SLIDE.pool + 0.05) this.dive(); else if (l.wall) this.clang(); else { const n = this.next(); if (n) this.ride(n); else this.fling(c.dir * 2.5, 1.8); } } break;
      }
      case 'air': { // runs on nothing for a while, as they do in cartoons: time for the next ramp
        c.k = clamp(c.since / this.airFor); this.cvy = Math.max(-SLIDE.sink, this.cvy - 9 * dt); this.cvx *= Math.exp(-2 * dt); c.x = clamp(c.x + this.cvx * dt, -SLIDE.wide, SLIDE.wide); c.y += this.cvy * dt; if (c.linked && c.linked < c.needs) this.guide('again', 1.2);
        if (c.y <= v.lip + SLIDE.pool) this.dive(); else if (c.k >= 1) { if (c.linked) this.tries++; this.act('climb'); } break;
      }
      case 'jet': if (!l) { this.act('climb'); break; } c.k = Math.min(1, c.since / SLIDE.jetSecs); c.y = l.y0 + (l.y1 - l.y0) * (1 - (1 - c.k) ** 2); if (c.k >= 1) this.act('climb'); break;
      case 'dance': c.k = Math.min(1, c.since / SLIDE.dance); if (c.k >= 1 || !l || l.state !== 'ice') { if (l) this.shatter(l); c.line = 0; this.act('climb'); } break;
      case 'bonk': c.k = Math.min(1, c.since / SLIDE.stun); if (c.since > SLIDE.clang) c.y = Math.max(v.lip, c.y - 9 * (c.since - SLIDE.clang) * dt); if (c.k >= 1) this.round(c.round + 1, 0.35); break;
      case 'splash': c.k = Math.min(1, c.since / SLIDE.splash); if (c.k >= 1) { this.tries++; c.x = c.x < 0 ? -SLIDE.x : SLIDE.x; c.y = v.lip + 1.4; this.act('climb'); } break;
    }
  }
  private fling(vx: number, vy: number) { this.act('air'); this.cvx = vx; this.cvy = vy; this.airFor = this.T.air; this.v.crab.line = 0; }
  private next() { return this.v.lines.find((l) => l.next && l.whose === 'crab'); }
  /** Against the cliff: with enough ramps behind him a golden plate comes off, else he only bounces. */
  private clang() {
    const v = this.v, c = v.crab, enough = c.linked >= c.needs; this.out.push({ type: 'clang', x: c.x + c.dir * 1.6, y: c.y + 1, side: c.dir, linked: c.linked, plate: enough }); this.spin(); this.stop = enough ? STOP.clang : STOP.clang / 2;
    if (enough) { c.plates++; this.clearAhead(); if (c.round < ROUNDS - 1) { this.act('bonk'); c.line = 0; } else this.dive(); return; }
    const n = this.next(); if (n) this.ride(n); else this.fling(-c.dir * SLIDE.off, SLIDE.offUp);
  }
  /** Of the wheels at the cliffs the nearest that still stands starts to turn. */
  private spin() { const c = this.v.crab; let best = 9, id = 0; for (const w of this.v.wheels) if (!w.lit && !w.great && w.y > this.v.lip) { const d = Math.abs(w.y - c.y) + (Math.sign(w.x) === c.dir ? 0 : 4); if (d < best) { best = d; id = w.id; } } if (id) this.light(id); }
  /** Into the pool. One ramp too few is forgiven when there was no room for it any more. */
  private dive() {
    const v = this.v, c = v.crab, done = c.linked >= Math.max(1, c.needs - 1), last = c.round === ROUNDS - 1; c.y = v.lip; c.line = 0; this.clearAhead(); this.out.push({ type: 'splash', x: c.x, great: done && last });
    if (!done) { this.act('splash'); return; } if (c.plates <= c.round) c.plates++; if (!last) { this.act('bonk'); return; }
    this.act('splash'); this.stop = STOP.last; v.progress = 1; v.scene = 1e-6; v.what = 'end'; this.light(v.wheels.find((w) => w.great)!.id); this.out.push({ type: 'scene', what: 'end' }); this.say(SAY.end, 4400, SLIDE.splash + 1.3);
  }

  // ───────────────────────── words
  private say(text: Text, ms: number, wait = 0) { const e: CascadeEvent = { type: 'say', who: 'enemy', text, ms }; if (wait) this.later.push({ at: this.v.time + wait, e }); else this.out.push(e); }
  /** Each only at its first two meetings; `draw` and `under` once. */
  private guide(h: NonNullable<Hint>, secs: number) {
    const v = this.v; if (v.hint === h) return; const second = this.known.has(h); if (second && (h === 'draw' || h === 'under' || this.known.has(`${h}2`))) return; this.known.add(second ? `${h}2` : h); v.hint = h; this.hintFor = secs;
  }
}
const hero = (): Hero => ({ x: 0, y: 0, vx: 0, vy: 0, act: 'stand', since: 0, k: 0, dir: 1, slope: 0, flow: 0, float: 1, hearts: HEARTS, hurt: 0, safe: 0, line: 0 });
const crab = (): Crab => ({ act: 'hidden', x: 0, y: -9, since: 0, k: 0, dir: 1, slope: 0, plates: 0, linked: 0, needs: 1, round: 0, line: 0 });
