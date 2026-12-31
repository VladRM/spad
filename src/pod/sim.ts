/**
 * The road to the dragon (docs/POD.md). Pure and deterministic: no DOM, no clock; chance comes from the seed.
 * push() every sample, tick(now) once per picture, read `view` (ONE object, written again and again), drain() the events.
 * Four clocks: `now` (epoch), `real` = now without the pauses (moves are judged by it), `time` = game seconds, bent by `pace`,
 * and on the road `way` = seconds of running at full speed: who stumbles gets the next thing later. Everything on the road has its place on `way`.
 */
import { clamp, easeOut, random, towards, wrap } from '../comun/util.ts';
import { ANSWERS, RIPOSTE, type Answer, type Blow, type GuardAct, type HeroAct, type Riposte } from '../garzi/types.ts';
import { ARC, BACK, BOB, CAST, CHAIN, CHEER, DRAGON, EASE, EXTRA, FEEL, FIRE, FLY, GATE, HERO, HIGH, LAMPS, LAST, LEAPS, LIGHT, LINES, NEEDS, PEEK, ROLL, SAY_MS, SPECIAL, SPOT, STEP_MS, STRETCH, SWING, THROWS, TOGETHER, TRIP, WAVE, WING, numbers, spacing, type Beat, type Cast, type Step, type Line, type Numbers } from './tuning.ts';
import { Leap, type LeapEvent, type LeapPlace } from '../salt/leap.ts';
import { ALIVE, ARENA, LANDS, LANE, type Ask, type Intent, type Lamp, type Part, type Place, type Recruit, type RoadEvent, type RoadGame, type RoadOptions, type RoadStats, type RoadView, type Thing, type ThingKind } from './types.ts';

const NEVER = -1e9;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
type Side = -1 | 1;
type Mood = NonNullable<Thing['mood']>;
const hop = (k: number, a: number, b: number, from: number, to: number, high: number) => { const u = clamp((k - a) / (b - a)); return lerp(from, to, u) + 4 * high * u * (1 - u); };
const isAlive = (k: ThingKind | 'gap') => (ALIVE as readonly string[]).includes(k), inLane = (k: ThingKind | 'gap') => k === 'wheel' || k === 'trolley';
const tiring = (a: Ask) => a === 'jump' || a === 'duck';

/** A thing of the picture with what the rules need. */
interface Item extends Thing { /** on `way` */ touch: number; seen: number; ox: number; oy: number; /** it comes from the big flyer: his place then */ from: { x: number; y: number; z: number } | null; wave: number; /** struck here */ still: boolean }
/** One demand on the road. */
interface Due { ask: Ask; kind: ThingKind; places: readonly Place[]; touch: number; items: Item[]; stage: 'coming' | 'touched' | 'done'; /** real ms of the touch, of the word, of the first sight */ at: number; hint: number; shown: number; nth: number; of: number; /** lights this one carries: his own, or some missed before */ owed: { by: number }[] }
interface Plan { beat: Step; touch: number }
interface Foe {
  id: number; cast: Cast; ask: Answer; x: number; z: number; yaw: number; fromX: number; fromZ: number; act: GuardAct; t: number; len: number; needs: number; total: number; /** the blow he does now; strikes in this opening */ blow: Blow; took: number; plates: number; from: Side;
  /** This blow, in game seconds. */ end: number; touch: number; swung: boolean; hint: number; shown: number; hurtAt: number; power: number; by: Recruit['hurt']['by']; v: number;
}
interface Swing { t: number; land: number; len: number; landed: boolean; what: 'air' | 'hit' | 'clang'; foe: Foe | null; degrees: number; riposte: Riposte | null; lunge: boolean }
interface Thief { item: Item; mood: Mood; /** on `way`, when this mood began */ since: number; far: number; hp: number; cycle: number; thrown: number; need: number; good: number; /** on `way`: not before that he throws again; when he is down, on `time`: his light is free */ next: number; until: number; laughs: number; /** the player has just stumbled: the last time it is made easier */ last: boolean; fell: boolean }

export class Road implements RoadGame {
  readonly view: RoadView;
  private readonly n: Numbers; private readonly tired: boolean; private readonly rnd: () => number; private readonly mirror: Side; private readonly only: boolean;
  private readonly stats: RoadStats = { seconds: 0, light: 0, lightOf: 0, stumbles: 0, clean: 0, perfect: 0, heartsLost: 0, retries: 0 };
  private events: RoadEvent[] = [];
  // clocks
  private now = 0; private real = 0; private time = 0; private skew = 0; private started = false; private state: 'play' | 'lost' | 'won' = 'play';
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null; private resumedAt = NEVER; private bad = NaN; private good = NaN; private lastT = -Infinity;
  private lag = 0; private early = false; private pace = 1; private stopUntil = 0; private slows = [{ pace: 1, until: 0 }, { pace: 1, until: 0 }, { pace: 1, until: 0 }];
  // the road
  private part: Part; private at: RoadView['at'] = 'run'; private atT = 0; private way = 0; private z0 = 0; private arriveWay = Infinity; private readonly plans: [Plan[], Plan[]] = [[], []]; private queue: Plan[] = []; private dues: Due[] = []; private items: Item[] = [];
  private readonly arenas: [number, number, number] = [0, 0, 0]; private readonly begins: [number, number, number] = [0, 0, 0]; private end = 0;
  /** Before a camera, after a stumble: so many demands are made easier. Lights he has missed: they come again when there is room. */
  private ease = 0; private owed: { by: number }[] = []; private met = new Set<ThingKind>(); private before: Beat | null = null; /** something was left out: the next is seen all the longer */ private open_ = false;
  /** The epic leaps (docs/SALT.md): one gap in a stretch, or none; the one before him. While it holds him, z, y and the pace of the world are its own. */
  private readonly gaps: (LeapPlace | null)[] = [null, null, null]; private epic: Leap | null = null;
  private ids = 0; private groups = 0;
  private lamps: Lamp[] = []; private glow: { n: number; at: number }[] = []; private glowing = new Set<number>(); private lampSide: Side = 1;
  private light = 0; private readied = false; private flyer: Thief | null = null; private trip = { t: 99, len: 1, slow: 1 }; private speed = 0;
  /** The burning sword: how much is left; it has taken its streak and goes out; pups the flame still jumps to; he runs with the wind behind him. */
  private fire = 0; private spent = false; private jumps: { at: number; d: Due; degrees: number; nth: number; of: number }[] = []; private rush = 0; private rushing = false;
  // the mini-arena
  private foes: Foe[] = []; private foe: Foe | null = null; private nth = 0; private nextAt = Infinity; private enterAt = Infinity; private cheerAt = Infinity; /** his own arrow on its way back to him, game seconds */ private back: { f: Foe; at: number } | null = null; private calm = false; private tries = 0; private contact: { at: number } | null = null;
  private chance: { until: number; len: number; since: number } | null = null; private gone = NEVER; private chances = 0; private wait = NEVER;
  // what the player knows
  private known = new Set<string>(); private sore = new Set<string>(); private said = new Set<Line>();
  // the hero
  private y = 0; private z = 0; private yaw = 0; private lateral = 0; private lean = 0; private hearts: number = HERO.hearts; private safeUntil = 0; private mode: 'play' | 'down' | 'won' = 'play'; private modeT = 0; private hurtT = 99; private lunge = 0;
  private held: Place = 0; private dash = { dir: 1 as Side, began: NEVER, to: NEVER, t: 99 }; /** when he last came back to the middle */ private backAt = NEVER; private jump = { began: NEVER, t: 99, up: false, /** pressed again just before he lands */ again: NEVER }; private duck = { on: false, from: NEVER, to: NEVER, t: 0 };
  private shield = { want: false, on: false, from: NEVER, to: NEVER, t: 0, lock: 0 }; private raise = { up: false, at: NEVER, seen: NEVER, told: false }; private special = { t: 99, landed: true };
  private blow: { when: number; at: number; degrees: number; shown: boolean } | null = null; private swing: Swing | null = null;

  constructor(o: RoadOptions) {
    this.tired = !!o.body; this.n = numbers(this.tired); this.rnd = random(o.seed * 2654435 + 71); this.mirror = this.rnd() < 0.5 ? -1 : 1; this.part = o.part ?? 0; this.only = !!o.only;
    this.build(!o.arena); this.light = this.part ? LIGHT[this.part - 1] : 0;
    for (const p of [0, 1] as const) if (p >= this.part && !(o.only && p !== this.part) && !(p === this.part && o.arena)) for (const q of this.plans[p]) this.stats.lightOf += isAlive(q.beat.kind) ? q.beat.n ?? 1 : 0;
    if ((this.part === 2 && !o.arena) || (this.part < 2 && !o.only)) this.stats.lightOf += 3;
    this.z = this.z0 = this.begins[this.part]; this.queue = this.part < 2 ? [...this.plans[this.part as 0 | 1]] : [];
    if (o.arena) { this.at = 'fight'; this.light = this.part === 2 ? 1 : LIGHT[this.part]; this.z = this.arenas[this.part] - ARENA; this.lamps.forEach((l, i) => { if (l.z < this.z) { l.lit = 1; this.glowing.add(i); } }); }
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, part: this.part, at: this.at, progress: 0,
      hero: { x: 0, y: 0, z: this.z, yaw: 0, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: 0, hearts: HERO.hearts, maxHearts: HERO.hearts, safe: false, lean: 0, place: 0, lateral: 0, speed: 0, stumble: 0, fire: 0 },
      things: this.items, lamps: this.lamps, recruits: [], focus: 0, arenas: this.arenas, end: this.end, gaps: this.gaps, leap: null, chance: null, light: this.light, hint: null, sword: null, stats: this.stats };
    this.write();
  }
  start(now: number) {
    if (this.started) return; this.started = true; this.now = this.resumedAt = this.real = now; this.emit({ type: 'part', index: this.part });
    if (this.at === 'fight') { if (this.part === 2) this.full(); this.arrive(); } else this.run(); this.write();
  }
  drain() { const e = this.events; this.events = []; return e; }

  // ───────────── the road is laid out
  private build(far: boolean) {
    const R = this.n.ROAD, set = STRETCH[this.tired ? 1 : 0]; let z = 0;
    for (const p of [0, 1] as const) {
      const all = set[p], beats = all[Math.floor(this.rnd() * all.length)], plan = this.plans[p]; let touch = R.first;
      beats.forEach((b, i) => { if (i) touch += this.long(beats[i - 1]) + spacing(beats[i - 1], b, this.tired) + (b.rest ?? 0) + 0.12 * this.rnd(); plan.push({ beat: b, touch }); if (b.kind === 'gap') this.gaps[p] = this.cleft(z + touch * R.speed, p); }); touch += this.long(beats[beats.length - 1]);
      this.begins[p] = z; const c = this.arenas[p] = z + (touch + R.breath) * R.speed + ARENA;
      for (let at = z + (p ? ARENA + 3 : 2); at < c - ARENA - 1; at += LAMPS.every) this.lamp(at, p < this.part);
      z = c + SPOT.hero;
    }
    this.begins[2] = z; this.last(z + (this.part === 2 && !far ? LAST.usual : LAST.longest) * R.speed + this.dash_); for (let at = z + ARENA + 3; at < this.arenas[2] - ARENA - 1; at += LAMPS.every) this.lamp(at);
  }
  /** From the last strike on the flyer to the middle of the arena. */
  private get dash_() { return ARENA + LAST.after * LAST.sprint * this.n.ROAD.speed; }
  private last(c: number) { this.arenas[2] = c; const g = this.gaps[2] = this.cleft(c + ARENA + GATE.run * this.n.ROAD.speed, 2); this.end = g.land + GATE.stop; }
  /** The end of the flyer's road comes near, once; the lamps behind it go. */
  private near(c: number) { this.last(c); this.view.end = this.end; let n = this.lamps.length; while (n && this.lamps[n - 1].z > c - ARENA - 1 && !this.glowing.has(n - 1)) n--; this.lamps.length = n; for (let z = c + ARENA + 2; z < this.end - 1; z += LAMPS.every / 2) this.lamp(z); }
  /** A gap whose ring lies at z. */
  private cleft(ring: number, p: Part): LeapPlace { const edge = ring + LEAPS.edge, far = edge + LEAPS.wide[p]; return { ring, edge, far, land: far + LEAPS.land }; }
  private lamp(z: number, lit = false) { const g = this.gaps.some(o => o && z > o.edge - 1 && z < o.far + 1); if (g) return; this.lamps.push({ z, side: this.lampSide, lit: lit ? 1 : 0 }); if (lit) this.glowing.add(this.lamps.length - 1); this.lampSide = -this.lampSide as Side; }
  private places(b: Step): readonly Place[] { return !inLane(b.kind) ? [-1, 0, 1] : !b.side ? [0] : [0, (b.side * this.mirror) as Place]; }
  private ask(b: Beat): Ask { return b.kind === 'blaze' ? 'shield' : b.kind === 'column' ? 'jump' : b.kind === 'girder' ? 'duck' : inLane(b.kind) ? (!b.side ? 'side' : b.side * this.mirror > 0 ? 'left' : 'right') : 'slash'; }
  /** Seconds from the first to the last of a streak. */
  private long(b: Step) { return b.kind === 'gap' ? (LEAPS.edge + LEAPS.wide[0] + LEAPS.land) / this.n.ROAD.speed : ((b.n ?? 1) - 1) * this.n.ROAD.beat; }
  /** Quietly easier for a body that has just stumbled. A first meeting is never touched. null = nothing comes: room to breathe. `room` = seconds until the next touch. */
  private softer(b: Beat, next: Step | undefined, room: number): Beat | null {
    if (next?.kind === 'gap') room -= LEAPS.before - this.n.ROAD.gap;
    if (!this.tired || !this.ease || isAlive(b.kind) || b.kind === 'blaze' || !this.met.has(b.kind)) return b;
    if (this.owed.length && this.before?.kind !== 'pup' && next?.kind !== 'pup') return this.again_(1 + Math.floor(Math.max(0, room - this.n.ROAD.gap) / this.n.ROAD.beat));
    return this.before && !isAlive(this.before.kind) && next && isAlive(next.kind) ? null : inLane(b.kind) ? { ...b, side: 0 } : b;
  }
  /** Thieves with the lights he has missed, at most four at once. */
  private again_(most = 4): Beat { return { kind: 'pup', n: Math.min(most, Math.max(2, Math.min(4, this.owed.length))), back: true }; }
  /** Lanes of a streak: neighbours never share one; not before what comes next (nor before the spider in the middle of its net), and the first two, where they can, not behind what came last. */
  private lanes(n: number): Place[] {
    const b = this.before, q = this.queue[0]?.beat, was = b && inLane(b.kind) ? this.places(b) : [], next: readonly Place[] = !q ? [] : inLane(q.kind) ? this.places(q) : q.kind === 'puff' ? [0] : [], out: Place[] = [];
    for (let i = 0; i < n; i++) { const all = ([-1, 0, 1] as const).filter(p => p !== out[i - 1]), good = all.filter(p => !next.includes(p)), best = i < 2 ? good.filter(p => !was.includes(p)) : good, from = best.length ? best : good.length ? good : all; out.push(from[Math.floor(this.rnd() * from.length)]); } return out;
  }
  /** A dead thing is still too far away: what follows it is not to be seen yet. */
  private get hidden() { const most = PEEK[this.tired ? 1 : 0]; return this.dues.some(d => d.stage !== 'done' && !isAlive(d.kind) && d.touch - this.way > most); }
  private gap(after: Ask) { return tiring(after) ? this.n.ROAD.legs : this.n.ROAD.gap; }

  // ───────────── input
  push(i: Intent) {
    if (!this.started || i.t <= this.lastT) return;
    this.lastT = i.t; this.view.sword = i.sword; this.lag += (Math.max(0, this.now - i.t) - this.lag) * 0.08;
    if ((i.dash?.ago ?? 0) > 0 || (i.jump?.ago ?? 0) > 0) this.early = true;
    this.watch(i);
    if (this.paused || i.t < this.resumedAt) return;
    const L = this.epic, mine = !!L?.push(i), busy = !!L?.holds && L.phase !== 'near';
    if (i.trouble) i = { ...i, dash: null, jump: null, slash: null }; if (mine) i = { ...i, duck: false, jump: null }; if (busy) i = { ...i, move: 0, dash: null, slash: null, shield: false, raise: false };
    this.apply(i, i.t - this.skew); this.resolve();
  }
  private watch(i: Intent) {
    if (i.trouble) { this.good = NaN; if (Number.isNaN(this.bad)) this.bad = i.t; else if (i.t - this.bad > this.n.INPUT.badMs && !this.paused) this.halt(Math.max(this.now, i.t), i.trouble); }
    else { this.bad = NaN; if (Number.isNaN(this.good)) this.good = i.t; if (this.paused && this.paused.why !== 'user' && i.t - this.good >= this.n.INPUT.goodMs) this.resume(Math.max(this.now, i.t)); }
  }
  pause(now: number, why: 'user') { this.halt(now, why); }
  private halt(now: number, why: 'missing' | 'close' | 'user') {
    if (this.paused) { if (why === 'user') this.paused.why = why; this.write(); return; }
    if (!this.started || this.state !== 'play') return;
    this.advance(now); if (this.state !== 'play') return; this.paused = { at: this.now, why }; this.emit({ type: 'pause' }); this.write();
  }
  resume(now: number) {
    if (!this.paused) return;
    now = Math.max(now, this.paused.at); this.skew += now - this.paused.at; this.now = this.resumedAt = now; this.paused = null; this.bad = this.good = NaN;
    this.blow = null; this.raise.up = false; this.shield.want = false; this.lower(this.real); this.held = 0; if (this.dash.to > this.real) this.dash.to = this.real; if (this.duck.on) { this.duck.on = false; this.duck.to = this.real; }
    // What was on its way passes by; a blow comes again, slowly.
    this.safeUntil = Math.max(this.safeUntil, this.real + this.n.INPUT.peaceMs); const f = this.foe;
    if (f && (f.act === 'warn' || f.act === 'strike')) { this.contact = null; this.set(f, 'idle'); this.nextAt = this.time + 0.4; this.calm = true; }
    if (this.wait > 0) this.wait = this.real;
    this.emit({ type: 'resume' }); this.write();
  }
  retry(now: number) {
    if (this.state !== 'lost') return;
    this.advance(now); this.now = this.resumedAt = Math.max(this.now, now); this.state = 'play'; this.tries++; this.stats.retries++; this.emit({ type: 'retry' }); this.z = this.arenas[this.part] + SPOT.hero; this.arrive(); this.write();
  }
  /** ms a touch waits for late samples: longer as soon as they come from a camera. */
  private get wait_() { return this.early || this.lag > 25 ? Math.max(160, this.n.INPUT.graceMs) : this.n.INPUT.graceMs; }
  private apply(i: Intent, t: number) {
    const I = this.n.INPUT, s = this.shield, d = this.duck, r = this.raise, D = this.dash; this.lean = i.lean; if (this.mode === 'down') return;
    if (i.duck !== d.on) { d.on = i.duck; if (i.duck) { d.t = 0; d.from = t - I.heldAgoMs; d.to = Infinity; this.interrupt(); this.emit({ type: 'duck' }); } else d.to = Math.max(t, d.from + HERO.duckMs); }
    if (i.shield !== s.want) { s.want = i.shield; if (i.shield) this.lift(t - I.shieldAgoMs); else this.lower(t); }
    if (i.dash) this.aside(i.dash.dir, t - i.dash.ago, i.move === i.dash.dir);
    if (i.move !== this.held) { if (i.move && !i.dash) { if (D.dir === i.move && t - D.began < 900) D.to = Infinity; else this.aside(i.move, t - I.heldAgoMs, true); } else if (!i.move) { if (D.to === Infinity) D.to = Math.max(t, D.began + HERO.stayMs); if (this.tired) this.backAt = t - I.heldAgoMs; } this.held = i.move; }
    if (i.jump && !this.jump.up) { this.leap(t - i.jump.ago); }
    else if (i.jump && !this.tired) this.jump.again = t;
    const armed = this.armed;
    if (i.raise) { if (!r.up) { r.up = true; r.at = t - I.raiseAgoMs; r.told = false; } r.seen = t; }
    else if (r.up && (i.slash || t - r.seen > I.flickerMs)) { r.up = false; if (armed) { this.unleash(); return; } }
    if (!i.slash) return;
    if (this.wait > 0 && ((armed && r.up) || this.real - this.wait > SPECIAL.slash * 1000)) { this.unleash(); return; }
    if (this.special.t < SPECIAL.len) return;
    this.blow = { when: t - i.slash.ago, at: this.real, degrees: i.slash.degrees, shown: false }; this.strike();
  }
  private leap(began: number) { this.interrupt(); this.jump = { began, t: 0, up: true, again: NEVER }; this.emit({ type: 'jump' }); }
  private aside(dir: Side, began: number, held: boolean) { this.interrupt(); this.dash = { dir, began, to: held ? Infinity : began + HERO.stayMs, t: 0 }; this.emit({ type: 'dash', dir }); }
  private lift(from: number) { const s = this.shield; if (s.on || s.lock > 0) return; this.interrupt(); s.on = true; s.from = from; s.to = Infinity; s.t = 0; this.emit({ type: 'shield', on: true }); }
  private lower(t: number) { const s = this.shield; if (!s.on) return; s.on = false; s.to = t; this.emit({ type: 'shield', on: false }); }
  /** Getting out of the way comes before striking; a blow that has not landed yet comes right after. */
  private interrupt() { const s = this.swing; if (s && !s.landed && s.what === 'clang') this.swing = null; }

  // ───────────── the special: only for the last recruit, and time waits for it
  private get up() { return this.raise.up && this.wait > 0 && this.mode === 'play'; }
  private get armed() { return this.up && this.real - Math.max(this.raise.at, this.wait - 400) >= SPECIAL.holdMs; }
  private unleash() { if (this.special.t < SPECIAL.len || !this.foe) return; this.blow = null; this.swing = null; this.raise.up = false; this.wait = NEVER; this.lower(this.real); this.special = { t: 0, landed: false }; this.emit({ type: 'special' }); }

  // ───────────── striking
  private swingAt(what: Swing['what'], degrees: number, foe: Foe | null = null, riposte: Riposte | null = null, told = true) {
    this.swing = { t: 0, land: SWING.land, len: SWING.len, landed: what === 'air', what, foe, degrees, riposte, lunge: what !== 'air' }; this.lower(this.real); if (told) this.emit({ type: 'slash', degrees });
  }
  private strike() {
    const b = this.blow; if (!b || this.mode === 'down' || this.special.t < SPECIAL.len) return; const waited = this.real - b.at, I = this.n.INPUT;
    if (this.at === 'fight') {
      const f = this.foe, s = this.swing; if (s && s.t < s.len * 0.75) { if (waited > I.keptMs) this.blow = null; return; }
      if (!f || f.act === 'beaten' || f.act === 'enter') { this.blow = null; this.swingAt('air', b.degrees); return; }
      if (this.back) { if (waited > I.earlyMs) this.blow = null; return; }
      if (this.chance) { this.blow = null; this.swingAt('hit', b.degrees, f, f.took || f.ask === 'shield' ? null : RIPOSTE[f.ask]); return; }
      // A little late: the next warning has hardly begun.
      if (b.when <= this.gone + 250 && !this.contact && (f.act === 'idle' || f.act === 'warn')) { this.gone = NEVER; this.blow = null; this.nextAt = Infinity; this.open(f, this.n.FIGHT.more, false); this.swingAt('hit', b.degrees, f); return; }
      // Already out of the way and already striking: it waits for the danger to pass.
      if (this.contact || ((f.act === 'warn' || f.act === 'strike') && f.touch - this.time < I.early && this.judgeFoe(f, this.real + (f.touch - this.time) * 1000))) { if (waited > I.earlyMs) this.blow = null; return; }
      this.blow = null; this.swingAt('clang', b.degrees, f); return;
    }
    const reach = this.reach, d = this.dues.find(q => q.stage !== 'done' && isAlive(q.kind)), T = this.flyer;
    if (this.at === 'run' && d && d.touch - this.way <= reach) {
      this.blow = null; this.swingAt('air', b.degrees, null, null, !b.shown); if (this.fire > 0 && !this.spent && d.kind === 'pup') { this.burst(d, b.degrees); return; } this.cut(d, b.degrees);
      for (const q of this.dues) if (q !== d && q.stage !== 'done' && isAlive(q.kind) && q.touch - d.touch <= TOGETHER) this.cut(q, b.degrees); return;
    }
    if (T && T.item.state === 'near') { this.blow = null; this.swingAt('air', b.degrees, null, null, !b.shown); this.caught(T, b.degrees); return; }
    if (!b.shown) { b.shown = true; this.swingAt('air', b.degrees); const o = this.at === 'run' && !(d && d.touch - this.way < reach + I.keptMs / 1000) ? this.dues.find(q => q.stage !== 'done' && q.touch - this.way <= reach) : undefined; if (o) this.emit({ type: 'clank', id: o.items[0].id }); }
    if (waited > I.keptMs) this.blow = null;
  }
  /** Seconds before the touch from which the sword reaches a flyer, in any lane. */
  private get reach() { return this.n.ROAD.reach / this.n.ROAD.speed; }
  /** The burning sword: the flame jumps from pup to pup through the whole streak. Nobody can miss them any more. */
  private burst(first: Due, degrees: number) {
    const id = first.items[0].group, all = this.dues.filter(q => q.stage !== 'done' && q.items[0].group === id); this.spent = this.rushing = true;
    all.forEach((d, i) => { d.stage = 'done'; if (i) this.jumps.push({ at: this.real + i * FIRE.eachMs, d, degrees: degrees + (i % 2 ? 60 : 0), nth: i + 1, of: all.length }); }); this.cut(first, degrees, 1, all.length);
  }
  private burn(dt: number) {
    while (this.jumps.length && this.jumps[0].at <= this.real) { const j = this.jumps.shift()!; this.cut(j.d, j.degrees, j.nth, j.of); }
    if (this.fire > 0 && (this.fire -= dt / (this.spent && !this.jumps.length ? FIRE.spent : FIRE.burns)) <= 0) this.cool();
  }
  private cool() { this.fire = 0; this.spent = false; this.emit({ type: 'cool' }); }
  /** One swing, one flyer: he tumbles away and his light flies to the next lamp ahead. `nth` is given for a streak that burns. */
  private cut(d: Due, degrees: number, nth = 0, of = 0) {
    const o = d.items[0], spider = d.kind === 'puff'; d.stage = 'done'; this.know(d.kind); o.degrees = degrees; o.still = true; this.state_(o, 'cut'); this.stop(spider ? FEEL.webStopMs : !nth ? FEEL.bugStopMs : nth === of ? FIRE.lastStopMs : nth === 1 ? FIRE.stopMs : 0);
    this.emit({ type: 'cut', id: o.id, kind: d.kind, degrees, nth: nth || d.nth, of: of || d.of });
    for (const q of d.owed) { if (this.part === 2) this.purse.light++; else this.stats.light++; this.gain(q.by); }
    if (d.owed.length) this.shine(this.ahead(spider ? 3 : (nth || d.nth) === (of || d.of) ? 2 : 1));
  }
  /** The next dark lamps before him. */
  private ahead(n: number) { const out: number[] = []; for (let i = 0; i < this.lamps.length && out.length < n; i++) if (this.lamps[i].z > this.z + 5 && this.lamps[i].z < this.z + LAMPS.ahead && !this.glowing.has(i)) out.push(i); return out; }
  /** What one flyer of this stretch gives the sword. */
  private get worth() { if (this.part === 2) return 0; const p = this.part; return (LIGHT[p] - (p ? LIGHT[0] : 0)) / this.plans[p].reduce((s, q) => s + (isAlive(q.beat.kind) ? q.beat.n ?? 1 : 0), 0); }
  private gain(by: number) { this.light = Math.min(1, this.light + by); }
  private full() { this.light = 1; if (!this.readied) { this.readied = true; this.emit({ type: 'ready' }); } }
  /** Lamps light one after the other, the nearest first. */
  private shine(which: number[], after = 0, each: number = CHAIN) { const z = this.z + 3; which.filter(i => !this.glowing.has(i)).sort((a, b) => Math.abs(this.lamps[a].z - z) - Math.abs(this.lamps[b].z - z)).forEach((n, k) => { this.glowing.add(n); this.glow.push({ n, at: this.real + after + k * each * 1000 }); }); }
  /** On the road each creature is learnt by itself, in the mini-arena each blow. */
  private know(what: string) { this.known.add(what); this.sore.delete(what); }
  private wants(what: string) { return !this.known.has(what) || this.sore.has(what); }

  // ───────────── running
  private run() { this.at = 'run'; this.atT = 0; this.way = 0; this.epic = this.near_(this.part < 2 ? this.gaps[this.part] : null); this.arriveWay = this.part < 2 ? (this.arenas[this.part] - ARENA - this.z0) / this.n.ROAD.speed : Infinity; if (this.part === 2) this.bring(); }
  private near_(at: LeapPlace | null) { const first = !this.known.has('leap'); return at && new Leap(at, { speed: this.n.ROAD.speed, remind: first ? LEAPS.remind : undefined }); }
  /** One step of the leap; how fast the world runs in it, null = as the road says. */
  private vault(): number | null {
    const L = this.epic; if (!L) return null; const held = L.holds; L.tick(STEP_MS / 1000, this.z, this.y); for (const e of L.drain()) this.leapt(e, L);
    if (held && !L.holds) this.atT = TRIP.start * 0.3; return L.holds ? L.pace : null;
  }
  /** Where he lands, the light goes on. */
  private leapt(e: LeapEvent, L: Leap) {
    this.emit(e); if (e.type === 'gather') { this.blow = this.swing = null; this.raise.up = false; this.lower(this.real); if (this.dash.to > this.real) this.dash.to = this.real; }
    if (e.type === 'touch') { this.known.add('leap'); this.stats.clean++; this.ease = Math.max(0, this.ease - 1); if (this.at === 'run') this.shine(this.ahead(L.kind === 'epic' ? 2 : 1)); }
  }
  private item(kind: ThingKind, places: readonly Place[], touch: number, group: number, x = 0, y = 0): Item {
    const o: Item = { id: ++this.ids, kind, x, y, z: 0, places, group, left: 0, k: 0, state: 'coming', since: 0, degrees: 0, touch, seen: this.way, ox: x, oy: y, from: null, wave: this.rnd() * 6, still: false }; this.items.push(o); return o;
  }
  /** `thrown`: it comes from the big flyer. Returns the first of a streak. */
  private spawn(b: Beat, touch: number, thrown = false): Due {
    this.rushing = false; const ask = this.ask(b), group = ++this.groups, of = b.n ?? 1, lanes = b.kind === 'pup' ? this.lanes(of) : null, look = !this.met.has('pup') || this.rnd() < 0.5 ? 0 : 1, T = this.flyer?.item, first = this.dues.length;
    for (let i = 0; i < of; i++) {
      const places = lanes ? [lanes[i]] : this.places(b), at = touch + i * this.n.ROAD.beat, o = this.item(b.kind, places, at, group, lanes || inLane(b.kind) ? -places.reduce<number>((s, p) => s + p, 0) / places.length * LANE : 0, HIGH[b.kind]);
      if (lanes) o.skin = (look + i) % 2 as 0 | 1; if (thrown && T) { o.from = { x: T.x, y: T.y, z: T.z }; if (!lanes) o.thrown = true; }
      const owed = !isAlive(b.kind) ? [] : b.back ? this.owed.splice(0, 1) : [{ by: this.worth }]; if (this.part === 2 && !b.back) this.purse.of += owed.length;
      this.dues.push({ ask, kind: b.kind, places, touch: at, items: [o], stage: 'coming', at: 0, hint: Infinity, shown: this.real, nth: i + 1, of, owed }); this.emit({ type: 'seen', id: o.id, kind: o.kind, ask: i ? null : ask, seconds: at - this.way });
    }
    this.met.add(b.kind); this.before = b; return this.dues[first];
  }
  private road(dt: number) {
    const R = this.n.ROAD, t = this.trip, L = this.epic; t.t += dt;
    if (L?.holds) { this.speed = Math.min(R.speed, (L.z - this.z) / Math.max(1e-5, dt)); this.z = L.z; this.way = (this.z - this.z0) / R.speed; }
    else { const rate = clamp(this.atT / TRIP.start) * (t.t < t.len ? lerp(t.slow, 1, clamp(t.t / t.len) ** 2) : 1) * (this.flyer?.mood === 'down' ? LAST.sprint : 1) * lerp(1, FIRE.rush, this.rush);
    this.way += dt * rate; this.z = this.z0 + this.way * R.speed; this.speed = R.speed * rate; }
    while (this.queue.length && (this.way >= this.queue[0].touch - R.seen || this.open_) && !this.hidden) { this.open_ = false; const p = this.queue.shift()!; if (p.beat.kind === 'gap') { this.before = null; continue; } const b = this.softer(p.beat, this.queue[0]?.beat, this.queue.length ? this.queue[0].touch - p.touch : 0); if (b) this.spawn(b, p.touch); else { this.before = null; this.open_ = true; } }
    this.rush = towards(this.rush, this.rushing ? 1 : 0, dt / 0.25);
    const d = this.dues[0];
    if (d && d.stage === 'coming') {
      const left = d.touch - this.way, at = this.real + left * 1000;
      if (d.hint === Infinity && !(isAlive(d.kind) ? this.blow : this.judge(d.ask, d.places, at, Infinity, this.since(d)))) {
        const H = this.n.HINT; if (left <= (this.wants(d.kind) ? (d.ask === 'jump' ? H.jump : H.lead) : isAlive(d.kind) ? this.reach * 0.45 : d.ask === 'jump' ? H.lateJump : H.late)) d.hint = this.real;
      }
      if (left <= 0) { d.stage = 'touched'; d.at = this.real; if (!isAlive(d.kind)) for (const o of d.items) this.emit({ type: 'strike', id: o.id, kind: o.kind }); this.resolve(); }
    }
    if (this.flyer) this.chase(this.flyer, dt);
    if (this.way >= this.arriveWay) { this.arrive(); return; }
  }
  /** From the first sight of the fire on a shield counts before a camera even if it was taken back, as against a blow in the arena. */
  private since(d: Due) { return this.tired && d.kind === 'blaze' ? d.shown - this.n.INPUT.shieldAgoMs : Infinity; }
  /** Fire is on its way: the shield is not too heavy now, and one still held comes up again after a blow. */
  private get blazing() { return this.dues.some(d => d.kind === 'blaze' && d.stage !== 'done'); }
  private get safe() { return this.real < this.safeUntil; }
  /** Out of the way? When did that move begin. `told`: real time of the word, `shown`: from which on a held move counts even if it was taken back. */
  private judge(ask: Ask, places: readonly Place[] | null, at: number, told: number, shown: number): { ask: Ask; began: number } | null {
    const I = this.n.INPUT, late = at + (places ? I.roadLateMs : I.lateMs), since = Math.min(at - I.leadMs, told - 50, shown), J = this.jump, D = this.dash;
    if (ask === 'jump') return J.began <= late && (at - J.began <= HERO.airtime * 1000 + I.jumpKeepMs || J.began >= told - 50) ? { ask, began: J.began } : null;
    const ok = (from: number, to: number) => from <= late && (to >= at - I.keepMs || from >= since);
    if (ask === 'duck') return ok(this.duck.from, this.duck.to) ? { ask, began: this.duck.from } : null;
    if (ask === 'shield' && ok(this.shield.from, this.shield.to)) return { ask, began: this.shield.from };
    if (ask === 'slash' || ask === 'special') return null;
    // On the road the place counts, in the mini-arena the step.
    // Before a camera the way back to the middle is a step, too: who stood aside already gets out of it like that.
    if (!places) { for (const b of [D.began, this.backAt]) if (b <= late && b >= since) return { ask: 'side', began: b }; return null; }
    if (ok(D.began, D.to) && !places.includes(D.dir)) return { ask: ask === 'shield' ? 'side' : ask, began: D.began };
    if (D.began <= late && D.to >= at) return null;
    return places.includes(0) ? null : { ask: 'side', began: NEVER };
  }
  private resolve() {
    if (this.state !== 'play') return; const wait = this.wait_;
    if (this.at === 'run') while (this.dues.length && this.dues[0].stage !== 'coming') {
      const d = this.dues[0]; if (d.stage === 'done') { this.dues.shift(); continue; }
      if (isAlive(d.kind)) { if (this.real - d.at < wait) return; this.missed(d); }
      else { const r = this.judge(d.ask, d.places, d.at, d.hint, this.since(d)); if (!r && !this.safe && this.real - d.at < wait) return; if (r) this.evaded(d, r); else if (this.safe) for (const o of d.items) this.state_(o, 'passed'); else this.stumble(d); }
      d.stage = 'done'; this.dues.shift();
    }
    const f = this.foe, c = this.contact; if (!f || !c) return; const r = this.judgeFoe(f, c.at); if (!r && !this.safe && this.real - c.at < wait) return;
    this.contact = null; if (r || this.safe) this.dodged(f, r, c.at); else this.hurt(f);
  }
  private state_(o: Item, s: Item['state']) { o.state = s; o.since = 0; }
  private perfect(ask: Ask, began: number, at: number) { const perfect = began >= at - this.n.INPUT.perfectMs; if (perfect) { this.stats.perfect++; this.slow(FEEL.perfect); } else if (this.at === 'run' && tiring(ask)) this.slow(FEEL.fine); this.emit({ type: 'evade', ask, perfect }); }
  private evaded(d: Due, r: { ask: Ask; began: number }) { for (const o of d.items) this.state_(o, 'passed'); this.stats.clean++; this.ease = Math.max(0, this.ease - 1); this.know(d.kind); this.perfect(r.ask, r.began, d.at); if (d.kind === 'blaze') { this.fire = 1; this.spent = false; this.emit({ type: 'ignite' }); } if (this.flyer) this.flyer.good++; else this.dropped(); }
  /** Who was dodged loses a stolen light: one lamp ahead burns again. */
  private dropped() {
    this.shine(this.ahead(1), 90);
  }
  private stumble(d: Due) { for (const o of d.items) this.state_(o, 'hit'); this.known.add(d.kind); this.sore.add(d.kind); this.stats.stumbles++; this.ease = EASE; this.trip = { t: 0, len: TRIP.stumble, slow: TRIP.slow }; this.hurtT = 0; this.emit({ type: 'stumble', id: d.items[0].id, kind: d.kind }); }
  /** A small flyer flies on, laughing: it costs nothing but his light. Through a net he runs, slowed a little. */
  private missed(d: Due) { if (this.tired) this.owed.push(...d.owed); this.known.add(d.kind); this.sore.add(d.kind); const net = d.kind === 'puff'; this.state_(d.items[0], net ? 'hit' : 'passed'); if (net) this.trip = { t: 0, len: TRIP.webSeconds, slow: TRIP.webSlow }; this.emit({ type: 'missed', id: d.items[0].id, kind: d.kind }); }

  // ───────────── the flyer
  private bring() {
    const item = this.item('dragon', [0], 0, ++this.groups, 0, DRAGON.over); item.hp = 3; item.mood = 'flee'; const N = this.n.FLYER; this.throws = THROWS[Math.floor(this.rnd() * THROWS.length)];
    this.flyer = { item, mood: 'flee', since: 0, far: 0, hp: 3, cycle: 0, thrown: 0, need: this.throws[0].length, good: 0, next: N.hello, until: 0, laughs: 0, last: false, fell: false }; this.extra = Math.floor(this.rnd() * 2) * 2;
    this.emit({ type: 'seen', id: item.id, kind: 'dragon', ask: null, seconds: N.hello }); this.say('dragon');
  }
  private throws: readonly (readonly Beat[])[] = THROWS[0]; private extra = 0;
  private feel(T: Thief, mood: Mood) { T.mood = mood; T.since = this.way; T.item.mood = mood; T.item.since = 0; }
  private chase(T: Thief, dt: number) {
    const N = this.n.FLYER, o = T.item, in_ = this.way - T.since; if (T.mood === 'down') { if (this.time >= T.next) { T.next = Infinity; this.release(); } return; }
    if (T.mood === 'throw' && in_ > 0.4) this.feel(T, 'flee'); if (T.mood === 'hurt' && in_ > N.hurt) this.feel(T, 'flee');
    if (T.mood === 'flee') {
      const quiet = !this.dues.length && !this.jumps.length, late = this.way > N.most;
      // One pot is enough for somebody who has just stumbled and has no light to win back.
      if (this.tired && (this.ease || T.last) && T.thrown === 1 && !this.owed.length && this.before?.kind !== 'blaze') T.need = 1;
      // Who has just stumbled gets his breath back: after the lanterns no creature, the flyer is tired at once.
      if (this.tired && this.ease && T.cycle === 1 && !T.thrown && !T.laughs) T.need = 0;
      if (late && quiet) { T.fell = true; T.hp = 1; T.until = this.way + N.near + N.waits; this.feel(T, 'tired'); }
      // Never two things at once: he waits until the road has been empty for a moment.
      else if (!quiet) T.next = this.way + (this.dues[0]?.kind === 'blaze' ? N.gasp : N.pause);
      else if (T.thrown < T.need) {
        if (this.way >= T.next) {
          const list = T.laughs ? null : this.throws[T.cycle], last = this.tired && this.ease > 0 && T.cycle === 2 && !T.thrown && !T.laughs; /* who has just stumbled: no pot before the last creature, but the lights he still misses after it */ if (last) { T.last = true; T.need = this.owed.length ? 2 : 1; } const b = this.toss(T, list?.[this.tired && T.cycle === 2 ? 1 : T.thrown]), touch = this.way + N.throw;
          this.spawn(b, touch, true); T.thrown++; this.feel(T, 'throw');
        }
      } else { T.until = this.way + N.near + N.chance; this.feel(T, 'tired'); }
    }
    if (T.mood === 'tired') {
      if (o.state === 'coming' && this.way - T.since >= N.near) { this.state_(o, 'near'); this.strike(); }
      else if (o.state === 'near' && this.way >= T.until + this.wait_ / 1000) {
        if (T.fell) { this.swingAt('air', -90); this.caught(T, -90); }
        else { this.emit({ type: 'missed', id: o.id, kind: 'dragon' }); this.sore.add('dragon'); this.state_(o, 'coming'); T.laughs++; this.again(T, 1); T.next += N.jeer; this.feel(T, 'flee'); }
      }
    }
    const to = T.mood === 'tired' ? DRAGON.near : T.mood === 'hurt' ? DRAGON.hurt : DRAGON.far; T.far += (to - T.far) * (1 - Math.exp(-(T.mood === 'tired' ? 5.5 : 3) * dt));
  }
  /** What he throws; before a camera, to somebody who has stumbled, after the first pot something he has stolen: the lights missed before. */
  private toss(T: Thief, b: Beat | undefined): Beat {
    if (this.before?.kind === 'blaze' && b?.kind === 'pup') return this.tired ? { ...b, n: Math.min(b.n ?? 1, FIRE.fewer) } : b;
    if (this.tired && T.thrown > 0 && this.before?.kind !== 'pup' && (this.ease || T.last) && this.owed.length) { T.good++; return this.again_(); }
    b ??= EXTRA[this.extra++ % EXTRA.length]; return this.tired && this.ease && inLane(b.kind) ? { ...b, side: 0 } : b;
  }
  /** Struck, he loses some of his light: small thieves try to carry it away, two or three, the second time the other number. */
  private lose(T: Thief) {
    const touch = this.way + Math.max(this.n.FLYER.lost, this.gap('slash')); if (touch > this.n.FLYER.most) return;
    if (T.hp === 2) this.few = this.rnd() < 0.5 ? 2 : 3; this.before = null;
    // They also have what the player has missed before.
    const old = this.owed.splice(0); this.spawn({ kind: 'pup', n: T.hp === 2 ? this.few : 5 - this.few }, touch, true).owed.push(...old);
  }
  private few = 2;
  /** Lights won back on the flyer's road. The picture reads every light of this stretch as one of his three: they are counted when he is down. */
  private purse = { light: 0, of: 0 };
  private again(T: Thief, need: number) { T.thrown = T.good = 0; T.need = need; T.next = this.way; }
  private caught(T: Thief, degrees: number) {
    const o = T.item; T.hp--; o.hp = T.hp; o.degrees = degrees; this.known.add('dragon'); this.sore.delete('dragon'); this.stop(FEEL.flyerStopMs); this.emit({ type: 'cut', id: o.id, kind: 'dragon', degrees, nth: 3 - T.hp, of: 3 });
    if (T.hp > 0) { this.stats.light++; this.gain((1 - LIGHT[1]) / 3); this.shine(this.robbed); this.state_(o, 'coming'); T.cycle++; T.laughs = 0; if (T.hp === 2) this.say('ouch'); this.again(T, this.tired && T.cycle === 2 ? 1 : this.throws[T.cycle].length); this.feel(T, 'hurt'); this.lose(T); return; }
    this.feel(T, 'down'); T.next = this.time + LAST.free; this.state_(o, 'cut'); this.say('fled'); o.ox = o.x; o.oy = o.y; this.slow(FEEL.dragon); this.near(this.z + this.dash_); this.arriveWay = this.way + (this.dash_ - ARENA) / this.n.ROAD.speed;
  }
  /** Lamps of his road, as far as the arena. */
  private get robbed() { const from = this.begins[2]; return this.lamps.flatMap((l, i) => (l.z > from && l.z < this.z + LAMPS.ahead ? [i] : [])); }
  /** The light he has let go of runs down the bridge, and all of it is counted. */
  private release() {
    this.stats.light += 1 + this.purse.light; this.stats.lightOf += this.purse.of; this.purse = { light: 0, of: 0 }; this.full(); this.shine(this.robbed, 0, LAST.sweep);
  }

  // ───────────── the mini-arena
  private arrive() {
    this.at = 'fight'; this.atT = 0; this.epic = null; this.back = null; this.queue.length = this.dues.length = this.items.length = this.jumps.length = 0; this.rush = 0; this.rushing = false; if (this.fire > 0) this.cool(); this.flyer = null; this.hearts = HERO.hearts; this.mode = 'play'; this.modeT = 0; this.hurtT = 99; this.safeUntil = 0; this.chance = null; this.contact = null; this.blow = null; this.swing = null; this.wait = NEVER; this.gone = NEVER; this.nextAt = this.cheerAt = Infinity; this.calm = false; this.special = { t: 99, landed: true };
    this.foes = []; this.foe = null; this.nth = 0; this.enterAt = this.time + 0.2; this.emit({ type: 'arena', index: this.part });
  }
  private enter() {
    this.enterAt = Infinity; const cast = CAST[this.part][this.nth], c = this.arenas[this.part], side: Side = (this.nth % 2 ? -1 : 1) * this.mirror as Side;
    const f: Foe = { id: 100 * (this.part + 1) + this.nth + 1, cast, ask: ANSWERS[cast.blow][0], x: side * 3, z: c + ARENA, yaw: Math.PI, fromX: side * 3, fromZ: c + ARENA, act: 'enter', t: 0, len: this.n.FIGHT.enter, needs: cast.armour ? 1 : NEEDS * (cast.then ? 2 : 1), total: cast.armour ? 1 : NEEDS * (cast.then ? 2 : 1), blow: cast.blow, took: 0, plates: cast.armour ? 3 : 0, from: this.rnd() < 0.5 ? -1 : 1, end: 0, touch: Infinity, swung: false, hint: Infinity, shown: Infinity, hurtAt: NEVER, power: 0, by: 'burst', v: 0 };
    this.foes = this.foes.filter(o => o.act !== 'beaten' || o.t < 1); this.foes.push(f); this.foe = f; this.emit({ type: 'enter', id: f.id }); if (cast.armour) { this.full(); this.say('armour'); } else if (cast.kind === 'bow') this.say('bow'); else if (this.part === 0) this.say('recruit'); else if (this.part === 1 && !this.nth) this.say('two');
  }
  private warn(f: Foe) {
    this.nextAt = Infinity; const F = this.n.FIGHT; if (f.cast.then) f.blow = f.needs > NEEDS ? f.cast.blow : f.cast.then; f.ask = ANSWERS[f.blow][0]; f.took = 0;
    const seconds = F.warn * (f.cast.quick && !this.tired ? f.cast.quick : 1) + (this.calm ? F.calm : 0) + Math.min(F.mercyMax, this.tries * F.mercy), fly = FLY[f.blow] ?? FLY.usual; this.calm = false;
    f.touch = this.time + seconds; f.end = f.touch - fly; f.swung = false; f.hint = Infinity; f.shown = this.real; f.from = this.rnd() < 0.5 ? -1 : 1; this.set(f, 'warn', f.end - this.time); this.emit({ type: 'warn', id: f.id, ask: f.ask, seconds });
  }
  private judgeFoe(f: Foe, at: number) { for (const a of ANSWERS[f.blow]) { const r = this.judge(a, null, at, a === f.ask ? f.hint : Infinity, this.tired && a !== 'jump' ? f.shown - this.n.INPUT.shieldAgoMs : Infinity); if (r) return r; } return null; }
  private fight(dt: number) {
    const home = this.arenas[this.part] + SPOT.hero, H = this.n.HINT; if (this.z < home) { const v = Math.min(this.n.ROAD.speed, Math.max(0.6, (home - this.z) * 2.6)); this.z = Math.min(home, this.z + v * dt); this.speed = v; } else this.speed = 0;
    if (this.time >= this.enterAt) this.enter(); if (this.time >= this.cheerAt) { this.cheer(); return; }
    const f = this.foe; if (!f || this.state !== 'play') return;
    if (f.act === 'enter' && f.t >= f.len) { this.set(f, 'idle'); this.nextAt = this.time + this.n.FIGHT.ready; }
    if (this.back && this.time >= this.back.at) { this.back = null; this.hit(f, false, 'return'); if (f.act !== 'beaten') this.open(f, this.n.FIGHT.open); this.strike(); return; }
    if (this.time >= this.nextAt) { if (f.cast.armour && this.known.has('stuck')) this.stuck(f); else this.warn(f); }
    if (f.act === 'warn' || f.act === 'strike') {
      const left = f.touch - this.time;
      if (f.hint === Infinity && !this.judgeFoe(f, this.real + left * 1000) && left <= (this.wants('f' + f.ask) ? (f.ask === 'jump' ? H.jump : H.lead) : f.ask === 'jump' ? H.lateJump : H.late)) f.hint = this.real;
      if (!f.swung && this.time >= f.end) { f.swung = true; this.set(f, 'strike', FLY[f.blow] ?? FLY.usual); this.emit({ type: 'swing', id: f.id }); }
      if (left <= 0 && !this.contact) { this.contact = { at: this.real }; this.resolve(); }
    }
    const c = this.chance; if (c && this.time > c.until && !(this.swing && this.swing.what === 'hit' && !this.swing.landed)) { this.chance = null; this.gone = this.real; this.set(f, 'idle'); this.nextAt = this.time + this.n.FIGHT.afterOpen; }
    if (this.wait > 0) { const w = (this.real - this.wait) / 1000; if (w > SPECIAL.alone || (w > SPECIAL.raise && this.armed)) this.unleash(); }
  }
  private dodged(f: Foe, r: { ask: Ask; began: number } | null, at: number) {
    if (r) { this.know('f' + f.ask); this.perfect(r.ask, r.began, at); this.stats.clean++; }
    if (f.cast.armour) { this.known.add('stuck'); this.stuck(f); return; }
    if (!r) { this.set(f, 'idle'); this.nextAt = this.time + 0.4; this.calm = true; return; }
    // Only the shield turns an arrow round, and it does so by itself: the first of his two blows. The sword gives the other one.
    if (r.ask === 'shield' && f.blow === 'arrow') { this.back = { f, at: this.time + BACK }; this.nextAt = Infinity; this.set(f, 'after', BACK); return; }
    this.open(f, this.n.FIGHT.open); this.strike();
  }
  /** His hammer is stuck: he pulls and pulls, until the sword of light comes down on him. */
  private stuck(f: Foe) { this.nextAt = Infinity; this.set(f, 'after', 0); this.wait = this.real; this.known.add('stuck'); this.emit({ type: 'open', id: f.id }); }
  private open(f: Foe, len: number, told = true) { this.set(f, 'open', len); this.chance = { until: this.time + len, len, since: this.real }; this.chances++; if (told) this.emit({ type: 'open', id: f.id }); }
  private hurt(f: Foe) {
    // The last one never takes the last heart: who has come so far finishes.
    if (!(f.cast.armour && this.hearts === 1)) { this.hearts--; this.stats.heartsLost++; } this.hurtT = 0; this.known.add('f' + f.ask); this.sore.add('f' + f.ask); this.blow = null; this.swing = null; this.safeUntil = this.real + HERO.safeMs; this.stop(FEEL.hurtStopMs); this.slow(FEEL.hurt); this.emit({ type: 'hurt', hearts: this.hearts });
    if (this.hearts <= 0) { this.state = 'lost'; this.mode = 'down'; this.modeT = 0; this.lower(this.real); this.slow(FEEL.down); this.set(f, 'idle'); this.nextAt = Infinity; this.emit({ type: 'lost' }); return; }
    this.set(f, 'idle'); this.nextAt = this.time + this.n.FIGHT.afterHurt; this.calm = true; if (f.cast.armour) this.known.add('stuck');
  }
  /** Strikes he still takes in this opening. */
  private left_(f: Foe) { return f.needs % NEEDS || (f.took ? 0 : Math.min(NEEDS, f.needs)); }
  private hit(f: Foe, special: boolean, by?: 'return') {
    if (f.act === 'beaten') return; f.needs--; f.hurtAt = this.real; f.power = special ? 1 : f.needs ? 0.7 : 0.95; f.by = special ? 'special' : by ?? (f.took || f.ask === 'shield' ? 'burst' : RIPOSTE[f.ask]); f.took++; if (special) f.plates = 0;
    this.stop(special ? SPECIAL.stopMs : f.needs ? FEEL.hitStopMs : FEEL.lastStopMs); this.emit({ type: 'hit', id: f.id, nth: special ? 1 : NEEDS - this.left_(f), special });
    // Two blows, two openings: he staggers back and thinks of the other one.
    if (f.needs > 0 && f.needs % NEEDS === 0) { this.chance = null; this.gone = NEVER; f.v = 5; this.set(f, 'idle'); this.nextAt = this.time + this.n.FIGHT.other; this.say('other'); return; }
    if (f.needs > 0) { const c = this.chance, len = Math.max(this.n.FIGHT.more, c ? c.until - this.time : 0); this.set(f, 'open', len); f.v = 1.5; this.chance = { until: this.time + len, len: Math.max(len, c?.len ?? len), since: this.real }; return; }
    this.chance = null; this.nextAt = Infinity; this.set(f, 'beaten', 1); f.v = special ? 13 : 10; this.slow(FEEL.beaten); this.emit({ type: 'beaten', id: f.id }); this.lower(this.real);
    if (++this.nth < CAST[this.part].length) this.enterAt = this.time + this.n.FIGHT.next; else this.cheerAt = this.time + this.n.FIGHT.next;
  }
  private cheer() { this.cheerAt = Infinity; this.at = 'cheer'; this.atT = 0; this.mode = 'won'; this.modeT = 0; this.tries = 0; this.speed = 0; if (this.part === 2) this.shine(this.lamps.map((_, i) => i)); }
  private after() {
    if (this.only && this.part < 2) { this.won(); return; } this.mode = 'play'; this.foes = []; this.foe = null; this.hearts = HERO.hearts;
    if (this.part === 2) { this.at = 'gate'; this.atT = 0; this.z0 = this.z; this.way = 0; this.epic = this.near_(this.gaps[2]); return; }
    this.part = (this.part + 1) as Part; this.z0 = this.begins[this.part]; this.queue = this.part < 2 ? [...this.plans[1]] : []; this.emit({ type: 'part', index: this.part }); this.run();
  }
  /** The way to the gate: over the sea of fire. He has arrived when he stands on the terrace again. */
  private home(dt: number) {
    const L = this.epic!; if (L.phase === 'done') { this.won(); return; }
    if (L.holds) { this.speed = Math.min(this.n.ROAD.speed, (L.z - this.z) / Math.max(1e-5, dt)); this.z = L.z; } else { this.speed = this.n.ROAD.speed * clamp(this.atT / TRIP.start); this.z += this.speed * dt; }
  }
  private won() { this.state = 'won'; this.mode = 'won'; this.modeT = 0; this.speed = 0; this.emit({ type: 'won' }); }

  // ───────────── time
  tick(now: number) { if (!this.started) return; if (this.paused) this.now = Math.max(this.now, now); else this.advance(now); this.write(); }
  private advance(now: number) {
    if (now <= this.now) return; const gap = now - this.now, most = this.n.INPUT.gapMs; if (gap > most) this.skew += gap - most;
    this.now = now; const until = now - this.skew + 1e-6; while (this.real + STEP_MS <= until) this.step();
  }
  private step() {
    this.real += STEP_MS; let pace = 1; for (const s of this.slows) if (this.real < s.until) pace = Math.min(pace, s.pace);
    const held = this.up ? this.real - this.raise.at : 0; if (held > SPECIAL.showMs && held < SPECIAL.slowMs) pace = Math.min(pace, SPECIAL.pace);
    if (this.armed && !this.raise.told) { this.raise.told = true; this.emit({ type: 'raise' }); }
    this.resolve(); if (this.contact || (this.dues[0]?.stage === 'touched' && this.dues[0].kind !== 'pup')) pace = Math.min(pace, FEEL.doubt); if (this.real < this.stopUntil) pace = 0; if (this.state === 'play') pace = this.vault() ?? pace;
    this.pace = pace; const dt = pace * STEP_MS / 1000; this.time += dt; this.atT += dt; if (this.state === 'play') this.stats.seconds += STEP_MS / 1000;
    if (this.state === 'play') {
      if (this.at === 'run') this.road(dt); else if (this.at === 'fight') this.fight(dt); else if (this.at === 'cheer') { if (this.atT >= CHEER) this.after(); }
      else this.home(dt);
      this.strike();
    }
    this.shines(); this.burn(dt); this.body(dt); for (const f of this.foes) this.walk(f, dt); this.drift(dt);
  }
  private shines() {
    for (let i = 0; i < this.glow.length; i++) { const g = this.glow[i], l = this.lamps[g.n]; if (g.at > this.real) continue; if (l.lit === 0) this.emit({ type: 'lamp', index: g.n }); l.lit = Math.min(1, l.lit + STEP_MS / 1000 / LAMPS.rise); if (l.lit >= 1) this.glow.splice(i--, 1); }
  }
  /** Where he stands now. A step made for what is coming holds until it has passed. */
  private get place(): Place {
    if (this.epic?.holds) return 0;
    const D = this.dash; if (this.real < D.to) return D.dir; const f = this.foe, lead = this.n.INPUT.leadMs; let d = null as Due | null; for (const q of this.dues) if (q.stage !== 'done' && !isAlive(q.kind)) { d = q; break; }
    if (this.at === 'run' && d && d.ask !== 'jump' && d.ask !== 'duck' && !d.places.includes(D.dir) && D.began >= Math.min(this.real + (d.touch - this.way) * 1000 - lead, d.hint - 50)) return D.dir;
    if (this.at === 'fight' && f && (f.act === 'warn' || f.act === 'strike') && ANSWERS[f.blow].includes('side') && this.judge('side', null, this.real + (f.touch - this.time) * 1000, f.hint, this.tired ? f.shown : Infinity)) return D.dir;
    return 0;
  }
  private get x() { return -this.lateral * LANE; }
  private body(dt: number) {
    const s = this.shield, j = this.jump, w = this.swing, p = this.special, L = this.epic?.holds ? this.epic : null, own = L ? STEP_MS / 1000 : dt; this.modeT += dt; this.hurtT += dt; this.duck.t += dt; this.dash.t += dt; p.t += dt;
    if (s.on) { s.t += dt; if (s.t >= HERO.shieldHold && !this.blazing) { this.lower(this.real); s.lock = HERO.shieldLock; } } else if (s.lock > 0 && (s.lock -= dt) <= 0 && s.want && this.mode === 'play') this.lift(this.real);
    if (!s.on && s.want && s.lock <= 0 && !(w && w.t < w.land * 2) && this.mode === 'play' && this.blazing) this.lift(this.real);
    this.lateral = towards(this.lateral, this.mode === 'play' ? this.place : 0, own / HERO.aside); if (L && L.phase !== 'near') { j.up = false; j.t = 99; }
    j.t += own; this.y = 0; if (j.up) { const k = j.t / HERO.airtime; if (k >= 1) { j.up = false; this.emit({ type: 'land' }); if (this.mode === 'play' && this.real - j.again <= HERO.rejumpMs) this.leap(this.real); } else this.y = 4 * HERO.jump * k * (1 - k); } if (L && L.phase !== 'near') this.y = L.y;
    let to = 0;
    if (!p.landed) { const k = p.t / SPECIAL.land; to = 1; this.y = 3.2 * clamp(k) * (1 - clamp(k)); if (k >= 1) { p.landed = true; if (this.foe) this.hit(this.foe, true); } } else if (p.t < SPECIAL.len) to = 1;
    if (w) { w.t += dt; if (w.lunge && w.t < w.len * 0.8) to = w.what === 'clang' ? 0.8 : 1; if (!w.landed && w.t >= w.land) { w.landed = true; if (w.foe) { if (w.what === 'hit') this.hit(w.foe, false); else if (w.foe.act !== 'beaten') this.emit({ type: 'clang', id: w.foe.id }); } } if (w.t >= w.len && this.swing === w) this.swing = null; }
    this.lunge = towards(this.lunge, to, dt / (to > this.lunge ? SWING.lunge : SWING.back));
    const f = this.foe, goal = this.at === 'fight' && f && f.act !== 'enter' && f.act !== 'beaten' ? Math.atan2(f.x - this.x, f.z - this.z) : 0; this.yaw += clamp(wrap(goal - this.yaw), -8 * dt, 8 * dt);
  }
  private walk(f: Foe, dt: number) {
    f.t += dt; const c = this.arenas[this.part] + SPOT[f.cast.kind];
    if (f.act === 'enter') { const k = clamp(f.t / f.len / 0.75), e = 0.35 * k + 0.65 * easeOut(k); f.x = lerp(f.fromX, 0, e); f.z = lerp(f.fromZ, c, e); }
    else if (f.act === 'beaten') { f.z += f.v * dt; f.x += Math.sign(f.fromX) * f.v * 0.25 * dt; f.v *= Math.exp(-0.8 * dt); return; }
    else { f.z += f.v * dt; f.v *= Math.exp(-7 * dt); if (f.act !== 'after' && f.act !== 'open') f.z = towards(f.z, c, 2.5 * dt); }
    if (f.act === 'enter' || f.act === 'idle' || f.act === 'warn') f.yaw += clamp(wrap(Math.atan2(this.x * (f.act === 'warn' && f.touch - this.time < 0.5 ? 0 : 1) - f.x, this.z - f.z) - f.yaw), -7 * dt, 7 * dt);
  }
  private drift(dt: number) {
    const R = this.n.ROAD, T = this.flyer;
    for (let i = 0; i < this.items.length; i++) {
      const o = this.items[i]; o.since += dt;
      if (T && o === T.item && T.mood !== 'down') {
        const w = this.time, tired = T.mood === 'tired'; o.z = this.z + T.far + (tired ? 0 : DRAGON.drift * Math.sin(w * 0.9)) * clamp((T.far - 9) / 4); o.left = tired ? Math.max(0, T.until - this.way) : T.far / R.speed; o.k = tired ? clamp((this.way - T.since) / (T.until - T.since)) : 0; 
        const x = T.fell ? 0 : Math.sin(w * DRAGON.sway[2]) * DRAGON.sway[tired ? 1 : 0], y = T.fell ? DRAGON.fell : tired ? DRAGON.low + 0.1 * Math.sin(w * 6) : T.mood === 'hurt' ? DRAGON.reel : DRAGON.high + 0.35 * Math.sin(w * 2.3), soft = 1 - Math.exp(-(tired ? 5.5 : 3) * dt); o.x += (x - o.x) * soft; o.y += (y - o.y) * soft; continue;
      }
      // Struck for the third time: he reels, turns and climbs away to his terrace, straight ahead.
      if (T && o === T.item) { const u = Math.min(1, o.since / 0.5), s = Math.max(0, o.since - 0.5); o.left = T.far / R.speed; o.k = clamp(o.since / LAST.after); o.x = lerp(o.ox, 0, clamp(o.since / 1.5)); o.y = o.oy + 0.7 * u * (2 - u) + 1.5 * s ** 1.6; o.z = this.z + T.far + 1.6 * u * (2 - u) + 6 * s * s; continue; }
      o.left = o.touch - this.way; o.k = clamp((this.way - o.seen) / Math.max(0.01, o.touch - o.seen));
      if (!o.still) {
        o.z = this.z0 + o.touch * R.speed;
        if (inLane(o.kind)) o.z += o.left * ROLL; else if (o.kind === 'blaze') o.z += o.left * WAVE;
        else if (o.kind === 'pup') { const a = this.time * BOB.rate + o.wave; o.z += o.left * WING; o.x = o.ox + BOB.side * Math.sin(a * 0.6) * clamp(o.left / 1.5); o.y = o.oy + BOB.up * Math.sin(a); }
        if (o.from) {
          const bug = o.kind === 'pup', x = bug ? o.x : o.ox, y = bug ? o.y : o.oy;
          if (o.k < LANDS) { const u = o.k / LANDS; o.x = lerp(o.from.x, x, u); o.y = hop(o.k, 0, LANDS, o.from.y, y, bug ? 0.4 : o.kind === 'blaze' ? 0 : ARC); o.z = lerp(o.from.z, o.z, u); } else { o.x = x; o.y = y; }
        }
      }
      if (isAlive(o.kind) && o.kind !== 'dragon' && o.state === 'coming' && o.left <= this.reach) this.state_(o, 'near');
      if (o.z < this.z - 6) this.items.splice(i--, 1);   // who was struck stays where it happened; the net hangs in rags
    }
  }

  // ───────────── small things
  private set(f: Foe, act: GuardAct, len = 0) { f.act = act; f.t = 0; f.len = len; }
  private emit(e: RoadEvent) { this.events.push(e); }
  private stop(ms: number) { this.stopUntil = Math.max(this.stopUntil, this.real + ms); }
  private slow(how: readonly [number, number]) { let s = this.slows[0]; for (const q of this.slows) if (q.until < s.until) s = q; s.pace = how[0]; s.until = this.real + how[1]; }
  private say(id: Line) { if (this.said.has(id)) return; this.said.add(id); this.emit({ type: 'say', text: LINES[id], ms: SAY_MS }); }
  private hint(): Ask | null {
    if (this.state !== 'play' || this.mode !== 'play') return null; if (this.epic?.holds) return this.epic.ask === 'up' ? 'jump' : this.epic.ask; const late = this.n.HINT.strike;
    if (this.at === 'run') {
      const d = this.dues[0], T = this.flyer; if (d && d.stage !== 'done' && d.hint < Infinity) return !isAlive(d.kind) && this.judge(d.ask, d.places, d.stage === 'touched' ? d.at : this.real + (d.touch - this.way) * 1000, d.hint, this.since(d)) ? null : d.ask;
      if (T && T.item.state === 'near' && (this.wants('dragon') || T.fell || T.item.since > late)) return 'slash'; return null;
    }
    const f = this.foe; if (this.at !== 'fight' || !f) return null; if (this.wait > 0) return 'special';
    if (f.act === 'warn' || f.act === 'strike') return f.hint < Infinity && !this.judgeFoe(f, this.contact?.at ?? this.real + (f.touch - this.time) * 1000) ? f.ask : null;
    return this.chance && (this.chances < 3 || (this.real - this.chance.since) / 1000 > late) ? 'slash' : null;
  }
  private get progress() {
    if (this.at !== 'run') return 1; const T = this.flyer; if (!T) return clamp((this.z - this.z0) / (this.arenas[this.part] - ARENA - this.z0));
    return T.mood === 'down' ? clamp(0.9 + 0.1 * (1 - (this.arriveWay - this.way) / ((this.dash_ - ARENA) / this.n.ROAD.speed))) : 0.3 * (3 - T.hp) + 0.3 * clamp(T.good / Math.max(1, T.need)) * 0.8;
  }
  private write() {
    const v = this.view, h = v.hero, w = this.swing, f = this.foe, c = this.chance, held = this.up ? this.real - this.raise.at : 0;
    v.now = this.now; v.time = this.time; v.pace = this.paused ? 0 : this.pace; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null; v.part = this.part; v.at = this.at; v.progress = this.progress; v.end = this.end; v.light = this.light; v.focus = f?.id ?? 0; v.hint = this.hint(); v.leap = this.epic;
    if (c && f) { v.chance ??= { left: 0, k: 0, needs: 0 }; v.chance.left = Math.max(0, c.until - this.time); v.chance.k = clamp(v.chance.left / c.len); v.chance.needs = f.cast.armour ? f.needs : this.left_(f); } else v.chance = null;
    const list = v.recruits as Recruit[]; list.length = Math.min(list.length, this.foes.length);
    this.foes.forEach((g, n) => {
      const o = list[n] ??= { hurt: {} } as Recruit, busy = g.act === 'warn' || g.act === 'strike' || (g.act === 'after' && g.cast.armour);
      o.id = g.id; o.kind = g.cast.kind; o.armour = g.cast.armour; o.needs = g.needs; o.x = g.x; o.z = g.z; o.yaw = g.yaw; o.act = g.act; o.since = g.t; o.k = g.len ? clamp(g.t / g.len) : 0; o.blow = busy ? g.blow : null; o.nth = busy ? 1 : 0; o.of = busy ? 1 : 0; o.left = g.act === 'warn' || g.act === 'strike' ? Math.max(0, g.touch - this.time) : 0; o.from = g.from;
      o.hp = g.needs / g.total; o.plates = g.plates; o.hurt.since = this.real - g.hurtAt; o.hurt.power = g.power; o.hurt.by = g.by;
    });
    let act: HeroAct = 'move', since = this.modeT, k = 0;
    if (this.mode !== 'play') { act = this.mode; k = clamp(since / 1.2); }
    else if (this.special.t < SPECIAL.len) { act = 'special'; since = this.special.t; k = since / SPECIAL.len; }
    else if (this.hurtT < HERO.hurt) { act = 'hurt'; since = this.hurtT; k = since / HERO.hurt; }
    else if (w && w.t < w.len) { act = 'slash'; since = w.t; k = w.t / w.len; }
    else if (held > SPECIAL.showMs) { act = 'raise'; since = held / 1000; k = clamp(held / SPECIAL.holdMs); }
    else if (this.jump.up) { act = 'jump'; since = this.jump.t; k = since / HERO.airtime; }
    else if (this.duck.on || this.real < this.duck.to) { act = 'duck'; since = this.duck.t; k = clamp(since / 0.15); }
    else if (this.dash.t < HERO.aside + 0.1) { act = 'dash'; since = this.dash.t; k = since / (HERO.aside + 0.1); }
    const near = f && this.at === 'fight' ? Math.max(0, f.z - SWING.close - this.z) * this.lunge : 0;
    h.x = this.x * (1 - 0.7 * this.lunge); h.y = this.y; h.z = this.z + near; h.yaw = this.yaw; h.act = act; h.since = since; h.k = k; h.dir = this.dash.dir; h.shield = this.shield.on; h.riposte = act === 'slash' && w ? w.riposte : null; h.degrees = w?.degrees ?? h.degrees;
    h.hearts = Math.max(0, this.hearts); h.safe = this.at === 'fight' && this.mode === 'play' && (this.safe || this.special.t < SPECIAL.len || held > 0); h.lean = this.lean; h.place = this.mode === 'play' ? this.place : 0; h.lateral = this.lateral; h.speed = this.speed; h.stumble = this.at === 'run' && this.trip.t < this.trip.len ? 1 - this.trip.t / this.trip.len : 0; h.fire = Math.max(0, this.fire);
  }
}
