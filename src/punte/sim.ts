/** The rules of the way to the gate: a road in three stretches, each ending in an epic leap (src/salt/leap.ts). Pure and seeded: no picture, no clock. */
import { clamp, random } from '../comun/util.ts';
import { LANE, type Place, type RoadHero } from '../drum-nou/types.ts';
import { Leap } from '../salt/leap.ts';
import { BODY, CLEAR, COURSE, GAP, HERO, HIGH, HILL, HOME, KEYS, KIND, LINES, MERCY, ROLL, SLAB, SLOPE, STEP, STOP, THIEF, WING, type Line, type Tempo } from './tuning.ts';
import { HEARTS, type BridgeEvent, type BridgeOptions, type BridgeRules, type BridgeView, type Gap, type Intent, type Part, type Runner, type Thing, type ThingKind, type Word } from './types.ts';

const LOST = { badMs: 800, goodMs: 1200 }, /** s after a landing the next part begins */ NEXT = 1.1;
type Way = 'jump' | 'duck' | 'side' | 'shield';
interface Item { t: Thing; at: number; ask: Way | 'slash'; judged: boolean; seen: boolean; /** real ms of the touch */ touch: number; of: number; nth: number; wave: number; part: Part }
interface Span { from: number; to: number; dir: number }
const PLACES: readonly Place[] = [-1, 0, 1];
const steep = (k: number) => (k <= 0 || k >= 1 ? 0 : Math.min(1, 4 * k, 4 * (1 - k)));

/** Where everything stands. The gaps lie on whole slabs, the last landing is that of the fight. */
export function lay(T: Tempo, seed: number, body: boolean) {
  const rnd = random(seed * 31 + 5), items: Item[] = [], gaps: Gap[] = [], begins: number[] = [], torches: { at: number; part: Part }[] = []; let z = 0, id = 1, group = 1;
  for (const p of [0, 1, 2] as Part[]) {
    begins.push(z); const from = z, v = () => T.speed * (1 + (p === 1 ? SLOPE * steep((z - from) / (T.speed * HILL)) : 0)); let first = true;
    for (const c of COURSE[p]) {
      if (body && c.keys) continue; z += (first ? c.wait + (p ? CLEAR.after : 0) : Math.max(T.least, c.wait * T.wide)) * v(); first = false;
      if (c.do === 'torch') { torches.push({ at: z, part: p }); continue; }
      const n = c.do === 'bug' ? c.n : 1, look = rnd() < 0.5 ? 0 : 1, turn = rnd() < 0.5 ? 1 : 2, heavy = c.do === 'barrel' || c.do === 'cart'; let lane = Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        if (i) { z += T.streak * v(); lane = (lane + turn) % 3; } const side = heavy && c.with ? (rnd() < 0.5 ? c.with : -c.with) as Place : 0, places: Place[] = c.do === 'bug' ? [PLACES[lane]!] : heavy ? (side ? [0, side] : [c.at]) : [-1, 0, 1], x = -LANE * places.reduce<number>((a, b) => a + b, 0) / places.length;
        items.push({ t: { id: id++, kind: c.do, x, y: HIGH[c.do], z, places, group, left: 99, k: 0, state: 'coming', since: 0, degrees: 0, ...(c.do === 'bug' ? { skin: (look + i) % 2 as 0 | 1 } : {}) }, at: z, ask: c.do === 'bug' ? 'slash' : c.do === 'log' ? 'jump' : c.do === 'beam' ? 'duck' : 'side', judged: false, seen: false, touch: NaN, of: n, nth: i + 1, wave: i * 2 + rnd(), part: p });
      } group++;
    }
    const kind = KIND[p], g = GAP[kind], edge = Math.ceil((z + CLEAR.before * v() + 1.5) / SLAB) * SLAB, far = edge + g.slabs * SLAB; gaps.push({ kind, ring: edge - 1.5, edge, far, land: far + g.land, breaks: edge - 1.5 - g.breaks * T.speed, since: -1 }); z = far + g.land;
  }
  return { items, gaps, begins: begins as [number, number, number], torches };
}

export class Bridge implements BridgeRules {
  readonly view: BridgeView; private readonly out: BridgeEvent[] = []; private readonly T: Tempo; private readonly way: ReturnType<typeof lay>; private readonly hero: RoadHero; private leap: Leap;
  private now = 0; private real = 0; private from = -Infinity; private started = false; private paused = false; private bad = NaN; private good = NaN; private stop = 0; private tries = 0;
  private speed = 0; private airFor = 0.7; private hurtT = 99; private safe = 0; private act: 'move' | 'jump' | 'duck' = 'move'; private actT = 0; private u = 0; private swing = { t: 99, degrees: -40, last: -1e12 }; private kept: { t: number; degrees: number } | null = null;
  private jumps: Span[] = []; private ducks: Span[] = []; private steps: Span[] = []; private guards: Span[] = []; private down = false; private moved = 0; private up = false; private dash: { dir: -1 | 1; to: number } | null = null;
  private readonly learnt: Partial<Record<Word, number>> = {}; private torch = 0; private torchFrom = { x: 0, y: 0, z: 0 }; private torchT = 1; private touch = NaN; private thief: Thing | null = null; private idle = 0; private nextId = 900;
  constructor(private readonly o: BridgeOptions) {
    this.T = o.body ? BODY : KEYS; this.way = lay(this.T, o.seed, !!o.body); const p = o.part ?? 0, mine = (x: { part: Part }) => x.part >= p && (!o.only || x.part === p), slash = this.way.items.filter((i) => mine(i) && i.ask === 'slash').length, others = this.way.items.filter((i) => mine(i) && i.ask !== 'slash').length + this.way.torches.filter(mine).length;
    this.hero = { x: 0, y: 0, z: 0, yaw: 0, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: -40, hearts: HEARTS, maxHearts: HEARTS, safe: false, lean: 0, place: 0, lateral: 0, speed: 0, stumble: 0 }; this.leap = this.next(p);
    this.view = {
      now: 0, time: 0, pace: 1, state: 'play', why: null, part: p, at: 'run', progress: 0, hero: this.hero, things: [], lamps: [], recruits: [], focus: 0, arenas: [1e5, 1e5, 1e5], end: this.way.gaps[2]!.land + 1e4, chance: null, light: 0.2,
      hint: null, hintLeft: Infinity, sword: null, leap: this.leap, gaps: this.way.gaps, shot: null, beetle: { act: 'gone', since: 0, x: 0, y: 0, z: 0 }, slope: 0, begins: this.way.begins,
      stats: { seconds: 0, light: 0, lightOf: slash, stumbles: 0, clean: 0, perfect: 0, heartsLost: 0, retries: 0, hits: 0, hitsOf: slash, dodged: 0, dodgedOf: others, returned: 0, leaps: 0, stars: 3 },
    }; this.place(p);
  }
  private get base() { return this.T.speed * MERCY.speed ** Math.min(MERCY.most, this.tries); }
  private get rate() { return this.base * (1 + SLOPE * this.view.slope); }
  private get wide() { return this.tries ? MERCY.window : 1; }
  private next(p: Part) { return new Leap(this.way.gaps[p]!, { speed: this.base, remind: p === (this.o.part ?? 0) ? 0.05 : undefined }); }
  /** This part from its beginning. */
  private place(p: Part) {
    const v = this.view, h = this.hero; v.part = p; Object.assign(h, { x: 0, y: 0, z: this.way.begins[p], lateral: 0, stumble: 0, place: 0, act: 'move', since: 0, k: 0 }); this.act = 'move'; this.actT = 0; this.leap = v.leap = this.next(p); v.slope = 0; v.progress = 0;
    for (const i of this.way.items) if (i.part < p) i.judged = true; else if (i.part === p) { i.judged = i.seen = false; i.touch = NaN; Object.assign(i.t, { state: 'coming', since: 0, left: 99, k: 0 }); }
    this.way.gaps.forEach((g, i) => { g.since = i < p ? 99 : -1; }); this.torch = this.way.torches.findIndex((t) => t.part >= p); if (this.torch < 0) this.torch = 9; this.thief = null; v.shot = null; (v.things as Thing[]).length = 0; this.beetle(p < 2 ? 'flee' : 'gone', h.z + (p ? 22 : 12));
    for (const l of [this.jumps, this.ducks, this.steps, this.guards]) l.length = 0; this.down = this.up = false; this.moved = 0; h.shield = false; this.kept = null; this.dash = null; this.stop = 0; this.hurtT = 99; this.safe = 0; this.speed = this.base * 0.7; this.swing.t = 99;
  }
  start(now: number) { this.now = this.real = this.from = now; this.started = true; this.emit({ type: 'part', index: this.view.part }); if (this.view.part < 2) this.say('catch', 2200); }
  drain() { return this.out.splice(0); }
  private emit(e: BridgeEvent) { this.out.push(e); }
  private say(l: Line, ms = 2000) { this.emit({ type: 'say', text: LINES[l], ms }); }
  private beetle(act: Runner['act'], z?: number) { const b = this.view.beetle; b.act = act; b.since = 0; if (z !== undefined) b.z = z; }

  // ───────────── what the player does
  push(i: Intent) {
    if (!this.started) return; const v = this.view, T = this.T, lost = i.trouble === 'missing' || i.trouble === 'close' ? i.trouble : null;
    if (lost) { this.good = NaN; if (Number.isNaN(this.bad)) this.bad = i.t; else if (i.t - this.bad > LOST.badMs && !this.paused && v.state === 'play') this.halt(lost); }
    else { this.bad = NaN; if (Number.isNaN(this.good)) this.good = i.t; if (this.paused && v.why !== 'user' && i.t - this.good >= LOST.goodMs) this.resume(Math.max(this.now, i.t)); }
    if (this.paused || v.state !== 'play' || i.t < this.from) return; v.sword = i.sword; this.hero.lean = i.lean; if (i.trouble === 'missing') return;
    const mine = this.leap.push(i), held = this.leap.holds, duck = i.duck && !mine, shield = i.shield && !held; this.hold(this.ducks, duck, this.down, i.t, T.heldAgoMs); this.down = duck;
    if (i.move !== this.moved) { this.hold(this.steps, false, this.moved !== 0, i.t, 0); if (i.move) { this.hold(this.steps, true, false, i.t, T.heldAgoMs, i.move); if (!i.dash && !held) this.aside(i.move); } this.moved = i.move; }
    if (i.dash) { this.dash = { dir: i.dash.dir, to: i.t + HERO.stayMs }; this.steps.splice(this.moved ? -1 : this.steps.length, 0, { from: i.t - i.dash.ago, to: i.t + HERO.stayMs, dir: i.dash.dir }); if (!held) this.aside(i.dash.dir); }
    this.hold(this.guards, shield, this.up, i.t, T.shieldAgoMs); if (shield !== this.up) { this.up = this.hero.shield = shield; this.emit({ type: 'shield', on: shield }); }
    if (i.jump && !mine) { this.jumps.push({ from: i.t - i.jump.ago, to: i.t, dir: 0 }); if (this.act !== 'jump') this.hop(); }
    if (i.slash && !held && i.t - this.swing.last >= HERO.every * 1000) { const { degrees } = i.slash; this.swing = { t: 0, degrees, last: i.t }; this.emit({ type: 'slash', degrees }); if (!this.cut(degrees)) this.kept = { t: i.t, degrees }; }
    for (const l of [this.jumps, this.ducks, this.steps, this.guards]) if (l.length > 12) l.splice(0, 6);
  }
  /** Keeps when something held began and ended; the one that lasts is always the last. */
  private hold(list: Span[], on: boolean, was: boolean, t: number, ago: number, dir = 0) { if (on && !was) list.push({ from: t - ago, to: Infinity, dir }); else if (!on && was) { const s = list.at(-1); if (s) s.to = t; } }
  private aside(dir: -1 | 1) { this.hero.dir = dir; this.emit({ type: 'dash', dir }); }
  private left(z: number) { return (z - this.hero.z) / this.rate; }
  private near(kind: ThingKind) { for (const i of this.way.items) if (!i.judged && i.t.kind === kind) { const l = this.left(i.at); if (l > -0.3) return l; } return 99; }
  private hop() { const left = this.near('log'); this.act = 'jump'; this.actT = this.u = 0; this.airFor = left < HERO.most ? clamp(left + HERO.after, HERO.airtime, HERO.most) : HERO.airtime; this.emit({ type: 'jump' }); }
  /** One swing, one thief. False: none in reach yet. */
  private cut(degrees: number): boolean {
    const v = this.view, i = this.way.items.find((q) => !q.judged && q.ask === 'slash' && q.seen); if (!i || i.t.left > this.T.reach * this.wide) return false;
    i.judged = true; i.t.degrees = degrees; this.set(i.t, 'cut'); v.stats.hits++; v.stats.light++; v.stats.clean++; v.light = Math.min(0.98, v.light + 0.045); this.learn('slash'); this.kept = null; this.stop = STOP.cut; this.emit({ type: 'cut', id: i.t.id, kind: 'bug', degrees, nth: i.nth, of: i.of }); return true;
  }
  private learn(w: Word) { this.learnt[w] = (this.learnt[w] ?? 0) + 1; }
  private set(t: Thing, s: Thing['state']) { t.state = s; t.since = 0; }

  // ───────────── the clock
  tick(now: number) {
    const v = this.view; let left = Math.min(0.25, (now - this.now) / 1000); this.now = Math.max(this.now, now); v.now = now; if (!this.started || this.paused || !(left > 0)) return; this.real = this.now - left * 1000;
    for (; left > 1e-6; left -= STEP) { const d = Math.min(left, STEP); this.real += d * 1000; if (this.stop > 0) { this.stop -= d * 1000; v.pace = 0; } else this.step(d); }
  }
  private step(dt: number) {
    const v = this.view, h = this.hero, l = this.leap, p = v.part;
    if (v.state === 'lost') { v.time += dt * 0.6; h.since += dt; this.speed = h.speed = Math.max(0, this.speed - dt * 14); h.z += h.speed * dt; return; }
    // Before the beetle he stays on his knee: the fight goes on from this picture.
    if (v.state === 'won') { v.time += dt; v.beetle.since += dt; h.speed = 0; if (l.phase === 'down' && (p < 2 || l.since < 0.34)) l.tick(dt, h.z, 0); l.drain(); return; }
    const held = l.holds; l.tick(dt, h.z, h.y); for (const e of l.drain()) { this.emit(e); if (e.type === 'launch') { this.kept = null; if (e.kind === 'epic') { v.stats.leaps++; this.learn('up'); } } else if (e.type === 'touch' && p === 2 && e.kind === 'epic') { h.z = l.z; h.y = 0; this.finish(); return; } }
    const over = this.act === 'jump' && Math.abs(this.near('log')) < 0.3 ? Math.sin(Math.PI * this.u) : 0, pace = l.pace * (l.holds ? 1 : 1 - 0.14 * over), game = dt * pace, begin = v.begins[p]; v.pace = pace; v.time += game; v.stats.seconds += dt; this.hurtT += game; this.safe = Math.max(0, this.safe - game); h.safe = this.safe > 0; this.swing.t += game; this.actT += game;
    v.slope = p === 1 ? steep((h.z - begin) / (this.T.speed * HILL)) : 0;
    // ── his body. A hop or a slide goes on by itself, also into the slow time before a ring.
    if (this.act === 'jump') { this.u = Math.min(1, this.u + (l.holds ? dt : game) / this.airFor); h.y = 4 * HERO.jump * this.u * (1 - this.u); if (this.u >= 1) { this.act = 'move'; this.actT = 0; h.y = 0; this.emit({ type: 'land' }); } }
    else if (this.act === 'duck') { if (!this.down && this.actT > HERO.duck && !(this.near('beam') < HERO.duckHold)) { this.act = 'move'; this.actT = 0; } }
    else if (this.down && !l.holds) { this.act = 'duck'; this.actT = 0; this.emit({ type: 'duck' }); }
    if (this.dash && this.real > this.dash.to) this.dash = null; const want = l.holds ? 0 : this.moved || (this.dash?.dir ?? 0), go = game / HERO.aside; h.place = want as Place; h.lateral += clamp(want - h.lateral, -go, go); if (l.holds) h.lateral *= Math.exp(-7 * dt); h.x = -h.lateral * LANE; h.stumble = this.hurtT < HERO.hurt ? 1 - this.hurtT / HERO.hurt : 0;
    if (l.holds) {
      const wasZ = h.z; h.z = l.z; if (l.phase !== 'near') { h.y = l.y; if (this.act !== 'move') { this.act = 'move'; this.actT = 0; } } h.speed = l.phase === 'near' || l.phase === 'gather' ? Math.min(this.base, (h.z - wasZ) / Math.max(1e-5, game)) : l.flying ? this.base : 0; this.speed = l.phase === 'near' ? this.base : 1.8;
    } else {
      if (held) h.y = 0; this.speed += (this.rate * (1 - (1 - HERO.slow) * h.stumble) - this.speed) * (1 - Math.exp(-5 * game)); h.speed = this.speed; h.z += this.speed * game;
      if (l.phase === 'done') { if (p === 2) { if (h.z >= l.at.land) this.finish(); } else if (l.since > NEXT) { if (this.o.only) this.finish(); else this.begin((p + 1) as Part); } }
    }
    const slashing = this.swing.t < HERO.slash && this.act === 'move' && !l.holds; h.act = slashing ? 'slash' : this.act !== 'move' ? this.act : !l.holds && Math.abs(want - h.lateral) > 0.05 ? 'dash' : 'move'; h.degrees = this.swing.degrees; h.since = slashing ? this.swing.t : this.act === 'jump' ? this.u * 0.72 : this.actT; h.k = slashing ? this.swing.t / HERO.slash : this.act === 'jump' ? this.u : clamp(this.actT / 0.3);
    if (v.state !== 'play') return; this.things(game); this.throws(game); this.breaks(game); this.word(); v.progress = clamp((h.z - v.begins[v.part]) / (this.leap.at.land - v.begins[v.part]));
  }
  private begin(p: Part) { const v = this.view; v.part = p; this.leap = v.leap = this.next(p); this.emit({ type: 'part', index: p }); if (p < 2) { this.beetle('flee', this.hero.z + 22); this.say('catch', 1800); } }
  private finish() {
    const v = this.view, h = this.hero, s = v.stats, bad = s.heartsLost + s.retries * 3; if (v.state !== 'play') return; v.state = 'won'; v.hint = null; v.pace = 1; h.act = 'move'; h.y = 0; h.speed = 0; h.lateral = h.x = 0; s.stars = bad <= 1 ? 3 : bad <= 5 ? 2 : 1;
    if (v.part === 2) { h.z = this.leap.at.land; this.beetle('startle', this.leap.at.land + HOME); this.emit({ type: 'arrive' }); this.say('what', 1600); } this.emit({ type: 'won' });
  }

  // ───────────── what he meets
  private things(dt: number) {
    const v = this.view, h = this.hero, T = this.T, list = v.things as Thing[]; list.length = 0;
    for (const i of this.way.items) {
      const t = i.t; if (i.part > v.part) break; t.left = this.left(i.at); if (t.left > T.seen) break; if (t.left < -1.4 || t.state === 'cut' && t.since > 1.6 || !i.seen && t.left < 0) continue;
      if (!i.seen) { i.seen = true; this.emit({ type: 'seen', id: t.id, kind: t.kind, ask: i.ask, seconds: t.left }); }
      t.k = clamp(1 - t.left / T.seen); t.since += dt; if (t.state !== 'cut') { t.z = i.at + (t.kind === 'barrel' || t.kind === 'cart' ? t.left * ROLL : t.kind === 'bug' ? t.left * WING : 0); if (t.kind === 'bug') t.y = HIGH.bug + 0.12 * Math.sin(v.time * 4.6 + i.wave); }
      list.push(t); if (i.judged) continue;
      if (i.ask === 'slash') {
        if (t.state === 'coming' && t.left <= T.reach) this.set(t, 'near'); if (this.kept && this.real - this.kept.t > T.keptMs) this.kept = null; if (this.kept && this.cut(this.kept.degrees)) { this.swing.t = Math.min(this.swing.t, 0.06); continue; }
        if (t.left < -(T.graceMs + T.lateMs) / 1000) { i.judged = true; this.set(t, 'passed'); this.emit({ type: 'missed', id: t.id, kind: t.kind }); } continue;
      }
      if (t.left > 0) continue; if (Number.isNaN(i.touch)) { i.touch = this.real; this.emit({ type: 'strike', id: t.id, kind: t.kind }); }
      const ok = this.dodged(i.ask as Way, i.touch, t.places); if (ok) { i.judged = true; this.set(t, 'passed'); v.stats.dodged++; v.stats.clean++; if (ok === 2) v.stats.perfect++; this.learn(i.ask); this.emit({ type: 'evade', ask: i.ask as Way, perfect: ok === 2 }); }
      else if (this.real - i.touch > T.lateMs * this.wide + T.graceMs) { i.judged = true; this.set(t, this.safe > 0 ? 'passed' : 'hit'); if (this.safe <= 0) { this.emit({ type: 'stumble', id: t.id, kind: t.kind }); this.hurt(); } }
    }
    if (this.thief) list.push(this.thief); void h;
  }
  /** Was he out of the way at that moment? 2 = only just. */
  private dodged(ask: Way, at: number, places: readonly Place[]): 0 | 1 | 2 {
    const T = this.T, k = this.wide, late = at + T.lateMs * k, early = at - T.keepMs * k, hits = (s: Span) => s.from <= late && s.to >= early, fresh = (s: Span) => (at - s.from < 420 ? 2 : 1), free = (d: number) => !places.includes(d as Place);
    if (ask === 'jump') { const old = Math.max(T.jumpMs * k, this.act === 'jump' ? this.airFor * 1000 + 120 : 0), s = this.jumps.find((q) => q.from <= late && q.from >= at - old); return s ? fresh(s) : 0; }
    if (ask === 'duck') { const s = this.ducks.find(hits); return s ? fresh(s) : 0; }
    if (free(0)) return 1; const s = this.steps.find((q) => hits(q) && free(q.dir)); return s ? fresh(s) : 0;
  }
  private hurt() {
    const v = this.view, h = this.hero; if (this.safe > 0) return; h.hearts--; v.stats.heartsLost++; v.stats.stumbles++; this.hurtT = 0; this.safe = HERO.safe; this.stop = STOP.hurt; this.emit({ type: 'hurt', hearts: h.hearts });
    if (h.hearts <= 0) { v.state = 'lost'; v.hint = null; this.emit({ type: 'lost' }); }
  }

  // ───────────── the torch: only the shield sends it back
  private throws(dt: number) {
    const v = this.view, h = this.hero, T = this.T, next = this.way.torches[this.torch], mine = next?.part === v.part, left = mine ? this.left(next!.at) : 99;
    if (mine && !this.thief && left < T.throw + THIEF.before) { this.thief = { id: this.nextId++, kind: 'thief', x: 0, y: THIEF.high, z: h.z + 26, places: [0], group: 99, left: 9, k: 0, state: 'coming', since: 0, degrees: 0, mood: 'flee', hp: 1 }; this.idle = 0; this.emit({ type: 'seen', id: this.thief.id, kind: 'thief', ask: null, seconds: left }); this.say('torch', 1700); }
    const t = this.thief; if (t) {
      t.since += dt; t.z += (h.z + (t.mood === 'down' ? 16 : THIEF.far) - t.z) * (1 - Math.exp(-6 * dt)); if (t.mood === 'flee') { t.x = 1.1 * Math.sin(v.time * 2.1); t.y = THIEF.high + 0.2 * Math.sin(v.time * 3.3); } t.left = (t.z - h.z) / this.base;
      if (mine && !v.shot && left <= T.throw && t.mood === 'flee') { t.mood = 'throw'; t.since = 0; this.torchFrom = { x: t.x, y: t.y, z: t.z - h.z }; this.touch = NaN; this.torchT = left; v.shot = { id: this.nextId++, act: 'come', x: t.x, y: t.y, z: t.z, left, k: 0, since: 0 }; this.emit({ type: 'throw', id: v.shot.id }); }
      if (t.mood === 'throw' && t.since > 0.5) { t.mood = 'flee'; t.since = 0; } this.idle = v.shot || left < 9 ? 0 : this.idle + dt; if (this.idle > THIEF.after) this.thief = null;
    }
    const s = v.shot; if (!s) return; s.since += dt; const f = this.torchFrom;
    if (s.act === 'come') {
      s.left = this.left(next!.at); const k = s.k = clamp(1 - s.left / this.torchT), k2 = k * k * (3 - 2 * k); s.x = f.x + (h.x - f.x) * k2; s.y = f.y + (1.12 - f.y) * k + 6 * k * (1 - k); s.z = h.z + f.z + (0.75 - f.z) * k; if (s.left > 0) return; if (Number.isNaN(this.touch)) this.touch = this.real;
      const late = this.touch + T.lateMs * this.wide, g = this.guards.find((q) => q.from <= late && q.to >= this.touch - T.keepMs * 0.5);
      if (g) {
        v.stats.dodged++; v.stats.clean++; this.torch++; s.since = 0; const fresh = this.touch - g.from <= (v.stats.returned ? T.reflectMs : T.easyMs) * this.wide; if (fresh) { v.stats.returned++; v.stats.perfect++; this.learn('shield'); s.act = 'back'; s.k = 0; this.torchFrom = { x: s.x, y: s.y, z: 0.75 }; this.stop = STOP.back; this.emit({ type: 'reflect' }); } else { s.act = 'fall'; this.emit({ type: 'stop' }); this.say('early', 2200); } this.emit({ type: 'evade', ask: 'shield', perfect: fresh });
      } else if (this.real > late + T.graceMs) { this.torch++; v.shot = null; if (this.safe <= 0) this.emit({ type: 'burn' }); this.hurt(); }
    } else if (s.act === 'back' && t) {
      const u = s.k = clamp(s.since / 0.42); s.x = f.x + (t.x - f.x) * u; s.y = f.y + (t.y - f.y) * u + 0.6 * Math.sin(Math.PI * u); s.z = h.z + 0.75 + (t.z - h.z - 0.75) * u; if (u < 1) return;
      v.shot = null; t.mood = 'down'; t.hp = 0; t.degrees = 60; this.set(t, 'cut'); this.stop = STOP.bonk; v.light = Math.min(0.98, v.light + 0.12); this.emit({ type: 'bonk' }); this.emit({ type: 'cut', id: t.id, kind: 'thief', degrees: 60, nth: 1, of: 1 }); this.say('ouch', 1500);
    } else if (s.act === 'back' || s.since > 0.5) v.shot = null;
  }

  // ───────────── the beetle and what he breaks
  private breaks(dt: number) {
    const v = this.view, b = v.beetle, h = this.hero, l = this.leap, g = this.way.gaps[v.part]!; b.since += dt; for (const x of this.way.gaps) if (x.since >= 0) x.since += dt;
    if (g.since < 0 && h.z >= g.breaks) { g.since = 0; this.emit({ type: 'break', gap: v.part }); this.beetle(v.part === 2 ? 'wait' : 'stomp', g.land + (v.part === 2 ? HOME : 6.5)); this.say(v.part === 0 ? 'bridge' : v.part === 1 ? 'mill' : 'moat', 2000); }
    if (b.act === 'flee') { b.z += this.base * 1.75 * dt; if (b.since > 4) this.beetle('gone'); } else if (b.act === 'stomp' && b.since > 0.9) this.beetle('laugh'); else if (b.act === 'laugh' && (l.phase === 'air' && l.u > 0.3 || l.phase === 'climb')) this.beetle('flee');
  }

  /** Small words: for the first ones of each kind, and for whoever waits at a ring. */
  private word() {
    const v = this.view, l = this.leap, T = this.T, s = v.shot; v.hint = null; v.hintLeft = Infinity; const known = (w: Word, n = 2) => (this.learnt[w] ?? 0) >= n;
    if (l.holds) { v.hint = l.ask === 'duck' || l.phase === 'near' && !known('up', 1) ? 'charge' : l.ask === 'up' || l.phase === 'gather' && l.light > 0.75 && !known('up', 1) ? 'up' : null; return; }
    if (s?.act === 'come' && s.left < T.word && !this.up && !known('shield', 1)) { v.hint = 'shield'; v.hintLeft = s.left; return; }
    const i = this.way.items.find((q) => !q.judged && q.seen && q.t.left > -0.05); if (!i || i.t.left > (i.ask === 'jump' ? T.wordJump : T.word) || known(i.ask, i.ask === 'slash' ? 3 : 2)) return;
    if (i.ask === 'jump' && this.act === 'jump' || i.ask === 'duck' && this.act === 'duck' || i.ask === 'side' && !i.t.places.includes(this.hero.place)) return; v.hintLeft = i.t.left; v.hint = i.ask !== 'side' ? i.ask : i.t.places.includes(1) ? 'left' : i.t.places.includes(-1) ? 'right' : 'side';
  }

  // ───────────── stops and goes on
  private halt(why: 'missing' | 'close' | 'user') { this.paused = true; this.view.state = 'paused'; this.view.why = why; this.emit({ type: 'pause' }); }
  pause(_now: number, why: 'user') { if (this.view.state === 'play') this.halt(why); else if (this.paused) this.view.why = why; }
  resume(now: number) { if (!this.paused) return; this.paused = false; this.view.state = 'play'; this.view.why = null; this.now = Math.max(this.now, now); this.from = now; this.bad = this.good = NaN; for (const l of [this.ducks, this.steps, this.guards]) for (const s of l) s.to = Math.min(s.to, now); this.down = this.up = this.hero.shield = false; this.moved = 0; this.dash = null; this.emit({ type: 'resume' }); }
  retry(now: number) {
    const v = this.view, s = v.stats, p = v.part; for (const i of this.way.items) if (i.part === p && i.judged) { if (i.t.state === 'cut') { s.hits--; s.light--; } else if (i.t.state === 'passed' && i.ask !== 'slash') s.dodged = Math.max(0, s.dodged - 1); }
    this.now = this.from = now; this.tries++; s.retries++; this.hero.hearts = HEARTS; v.state = 'play'; v.why = null; this.place(p); this.emit({ type: 'retry' }); this.emit({ type: 'part', index: p });
  }
}
