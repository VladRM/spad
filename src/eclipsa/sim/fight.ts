/**
 * The eclipse (docs/ECLIPSA.md). Pure and deterministic: no DOM, no clock; chance comes from the seed.
 * push() every sample, tick(now) once per picture, read `view` (ONE object, written again and again), drain() the events.
 * Three clocks: `now` (epoch), `real` = now without the pauses, `time` = game seconds, bent by `pace`. Samples wait in a queue and count at the step of their time.
 * An act is a list of beats (`script`), one after the other; the act is over when the pieces that wake up in it have their colours. Only one beat threatens at a time.
 * Clash.left and Clash.push go 1..0; `since` = seconds of the game at which it began.
 */
import { clamp, random, towards } from '../../comun/util.ts';
import { place as pose, type Stance } from '../pose.ts';
import { AIR, AUTO, BODY_PLAN, CLASH, CLOSE, DARK, DISH, FINAL, FLY, HIDE, HURT, LINES, MATE, PAINT, PLACE, POWER, RAIN, REST, SAY_MS, SCENE, SLASH, STEP_MS, tempo, WING, type Line, type Tempo } from '../tuning.ts';
import { FLOCK, HEARTS, HIGH, LOW, PATCHES, WIDE, type Act, type Beam, type Clash, type Dragon, type EclipseEvent, type EclipseGame, type EclipseOptions, type EclipseView, type Hero, type Intent, type Mirror, type Mood, type Patch, type PatchName, type Shade, type Shard, type Stats } from '../types.ts';
import { along, angleTo, at, beside, edge, follow, meets, off, RAD, turn, type P } from './light.ts';

type Side = -1 | 1;
type Scene = 'eclipse' | 'mirrors' | 'dark' | 'last' | 'ascend' | 'sunrise';
type From = 'left' | 'right' | 'above';
export type Beat =
  | { do: 'paint'; count: number; max: number; wake?: PatchName[] } | { do: 'climb'; wake?: PatchName[] } | { do: 'shield'; wake?: PatchName[] } | { do: 'rest' } | { do: 'swarm'; size: 0 | 1 | 2; kind?: boolean }
  | { do: 'rain' } | { do: 'clash'; level: 0 | 1 | 2; mild?: boolean } | { do: 'puzzle'; n: 1 | 2 | 3 } | { do: 'out'; patch: PatchName | null } | { do: 'hunt'; n: 0 | 1; wake?: PatchName[] } | { do: 'ascend' } | { do: 'raise' };
interface Piece extends Patch { act: Act; plan: readonly [number, number, number]; /** is told as lit */ told: boolean; girth: number }
interface Bat extends Shade { t: number; len: number; p0: P; p1: P; patch: Piece | null; phase: number; harmless: boolean; /** the first of a string tells of it when it comes */ tell: { count: number; from: From } | null }
interface Dish extends Mirror { stops: Stop[]; stop: number; from: number; plateY: number; round: number }
type Stop = { kind: 'mirror'; id: number } | { kind: 'dragon'; id: number } | { kind: 'none'; id: number; degrees: number };
interface Splinter extends Shard { tx: number; aimed: boolean }
/** A stretch of his flight, bent towards c. */
interface Leg { x0: number; y0: number; s0: number; cx: number; cy: number; cs: number; x1: number; y1: number; s1: number; t: number; len: number; pass: Side | 0 }
interface Duel extends Clash { t: number; /** which numbers of CLASH */ level: number; mild: boolean; /** still to be moved by the last blows */ go: number; flicker: number; until: number }
type Kind = 'patch' | 'mirror' | 'shade' | 'eyes' | 'breath';
interface Aim { x: number; y: number; kind: Kind; id: number; degrees: number }

const NEVER = -1e9, X = WIDE - FLY.edge;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
const OPEN: readonly PatchName[] = ['chest', 'neck', 'brow'];
const LAST: Record<Act, Scene> = { 0: 'eclipse', 1: 'mirrors', 2: 'dark', 3: 'last' };

export class Eclipse implements EclipseGame {
  readonly view: EclipseView;
  private readonly T: Tempo; private readonly body: boolean; private readonly only: boolean; private readonly rnd: () => number;
  private events: EclipseEvent[] = []; private queue: Intent[] = []; private ids = 0;
  // clocks
  private now = 0; private real = 0; private time = 0; private skew = 0; private started = false; private state: EclipseView['state'] = 'play'; private lastT = NEVER;
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null; private resumedAt = NEVER; private bad = NaN; private good = NaN; private slow = { pace: 1, until: 0 };
  // the act
  private act: Act; private began = 0; private scene: { what: Scene; t: number; len: number } | null = null; private script: Beat[] = []; private beat: Beat | null = null; private t = 0; private step1 = 0; private from = 0; /** clashes lost in this act */ private lostHere = 0; private again = 0;
  // the picture
  private readonly h: Hero = { x: 0, y: FLY.rest, vx: 0, vy: 0, bank: 0, dive: 0, flap: 0, hurt: 0, hearts: HEARTS, shield: false, raise: false, slash: 0, degrees: 0, mates: MATE.first, close: 0 };
  private readonly d: Dragon = { mood: 'arrive', k: 0, since: 0, a: 0, h: 0, x: 0, y: 0, front: true, look: { x: 0, y: 0 }, lit: 0, eyes: 0, cover: null, stance: 'coil', was: 'coil', blend: 1, px: 0, py: 0, size: 1, turn: 0 };
  private readonly patches: Piece[]; private readonly by = new Map<PatchName, Piece>(); private readonly dishes: Dish[] = []; private readonly bats: Bat[] = []; private readonly shards: Splinter[] = []; private duel: Duel | null = null;
  private readonly beam: Beam = { on: true, degrees: 90, path: [], power: 1, half: 0.5, hits: 'sky' };
  private readonly stats: Stats = { seconds: 0, painted: 0, shades: 0, clashes: 0, mirrors: 0, heartsLost: 0, retries: 0 };
  private orbit = 0; /** where the camera looks from while he hides or it is dark */ private base = 0; private height = 0; private gloom = 0; private eclipse = 0; private fold = 1; private moodLen = 1;
  private go: { a0: number; h0: number; a1: number; h1: number; t: number; len: number } | null = null; private dir: Side = 1; private leg: Leg | null = null; private aimAt = { x: 0, y: 0, s: 1 }; private readonly q = { x: 0, y: 0 };
  // the hero
  private move: -1 | 0 | 1 = 0; private tap = { dir: 0 as -1 | 0 | 1, until: 0 }; private lean = 0; private ducks = false; private carry = 0; private catchUp = 0; private flapAt = NEVER; private safeUntil = 0; private slashAt = NEVER; private raiseAt = NaN; /** the last time he moved; until when his light is his */ private awake = 0; private lamp = 0; /** has he moved since the start or the last retry */ private stirred = false; /** the one piece the light may finish by itself */ private kept: Piece | null = null; private stood = { a: NaN, lean: 0 }; /** seconds of this act in which he really played */ private played = 0; private bored = Infinity;
  // the light
  private sword = NaN; private swordAt = NEVER; private hand = 90; private pull = 0; private hold = { until: 0, degrees: 90 }; private past: { t: number; a: number }[] = []; private mark: Aim | null = null; private aims: Aim[] = [];
  // what the beats need
  private wing: { x0: number; pieces: Piece[]; way: Side } | null = null; private quest: { n: 1 | 2 | 3; side: Side; patch: Piece; first: number; t: number; lit: number; helped: number; chain: number[]; /** where the light was a moment ago: a swing carries it away before the blow is told */ kept: number[]; keptAt: number; found: boolean } | null = null;
  private eyes: { n: 0 | 1; t: number; seen: number; /** > 0 open for so long, < 0 shut */ open: number; held: number; missed: number } | null = null; private sinks: { p: Piece; at: number; told: boolean }[] = []; /** how much light each piece had when the act began */ private had: number[] = []; private beats = 1; private steps = 0; private aimedAt = NEVER; private raising = NaN;
  private said = new Set<Line>(); private told: Record<string, boolean> = {}; private glad: { p: Piece; at: number }[] = [];

  constructor(o: EclipseOptions) {
    this.body = !!o.body; this.T = tempo(this.body); this.only = !!o.only; this.rnd = random(o.seed * 2654435 + 131); this.act = o.act ?? 0; this.dir = this.rnd() < 0.5 ? -1 : 1;
    this.patches = PATCHES.map(name => { const [a, h, r, size, act] = BODY_PLAN[name]; return { name, a: 0, h: 0, r, x: 0, y: 0, size, front: true, covered: false, lit: 0, glow: 0, open: false, act, plan: [a, h, r] as const, told: false, girth: size }; }); for (const p of this.patches) this.by.set(p.name, p);
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, act: this.act, progress: 0, scene: null, orbit: 0, height: 0, gloom: 0, eclipse: 0, hero: this.h, beam: this.beam, dragon: this.d, patches: this.patches, mirrors: this.dishes, shades: this.bats, shards: this.shards, clash: null, hint: null, sword: null, stats: this.stats, rest: null, aim: null };
    this.eclipse = this.act ? 1 : 0; this.d.a = this.orbit = this.dir * 12; this.d.h = PLACE.h[this.act]; this.height = this.d.h - PLACE.under;
    this.patches.forEach(p => { p.lit = p.act < this.act ? 1 : 0; }); if (this.act === 2) this.by.get('tail')!.lit = this.by.get('hip')!.lit = 0.45; if (this.act === 3) this.by.get('back')!.lit = this.by.get('legL')!.lit = 0.2; this.lay(); this.place(); this.shine(0); this.write();
  }
  start(now: number) { if (this.started) return; this.started = true; this.now = this.real = this.resumedAt = now; this.emit({ type: 'act', index: this.act }); this.emit({ type: 'scene', what: this.scene!.what }); if (this.d.blend! < 1) this.emit({ type: 'leap', to: this.d.stance! }); this.say(this.act === 0 ? 'eclipse' : this.act === 2 ? 'dark' : this.act === 3 ? 'last' : 'tower'); this.write(); }
  drain() { const e = this.events; this.events = []; return e; }

  // ───────────── input
  push(i: Intent) {
    if (!this.started || i.t <= this.lastT) return;
    this.lastT = i.t; this.view.sword = i.sword;
    if (i.trouble) { this.good = NaN; if (Number.isNaN(this.bad)) this.bad = i.t; else if (i.t - this.bad > this.T.badMs && !this.paused) this.halt(Math.max(this.now, i.t), i.trouble); }
    else { this.bad = NaN; if (Number.isNaN(this.good)) this.good = i.t; if (this.paused && this.paused.why !== 'user' && i.t - this.good >= this.T.goodMs) this.resume(Math.max(this.now, i.t)); }
    if (this.paused || i.t < this.resumedAt || this.state !== 'play') return;
    this.queue.push(i.trouble ? { ...i, lean: this.lean, dash: null, jump: null, slash: null, sword: null } : i); if (this.queue.length > 400) this.queue.shift();
  }
  pause(now: number, why: 'user') { this.halt(now, why); }
  private halt(now: number, why: 'missing' | 'close' | 'user') {
    if (this.paused) { if (why === 'user') this.paused.why = why; this.write(); return; }
    if (!this.started || this.state !== 'play') return;
    this.advance(now); if (this.state !== 'play') return; this.paused = { at: this.now, why }; this.emit({ type: 'pause' }); this.write();
  }
  resume(now: number) {
    if (!this.paused) return;
    now = Math.max(now, this.paused.at); this.skew += now - this.paused.at; this.now = this.resumedAt = now; this.paused = null; this.bad = this.good = NaN; this.let();
    this.safeUntil = Math.max(this.safeUntil, this.time + this.T.peaceMs / 1000); this.emit({ type: 'resume' }); this.write();
  }
  /** Lets go of everything. */
  private let() { this.queue.length = 0; this.move = 0; this.tap.until = 0; this.ducks = false; this.h.shield = this.h.raise = false; this.raiseAt = NaN; this.past.length = 0; this.hold.until = 0; }
  retry(now: number) {
    if (this.state !== 'lost') return;
    this.skew += Math.max(0, now - this.now); this.now = this.resumedAt = Math.max(this.now, now); this.state = 'play'; this.stats.retries++; this.again++; this.let();
    this.h.hearts = HEARTS; this.h.mates = Math.max(MATE.least, this.h.mates); this.emit({ type: 'retry' }); this.lay(); this.safeUntil = this.time + HURT.safe; this.write();
  }
  /** `late` = ms since the sample. */
  private apply(i: Intent, late: number) {
    const h = this.h, some = this.body ? 6 : 2;
    if (i.dash && !this.body) { this.tap.dir = i.dash.dir; this.tap.until = this.real + FLY.tapMs; }
    if (i.move || i.dash || i.jump || i.slash || i.shield || i.raise || i.duck) this.stir(); if (Math.abs(i.lean - this.stood.lean) > 0.06) { this.stood.lean = i.lean; this.stir(); }
    this.move = i.move; this.lean = i.lean; this.ducks = i.duck; if (i.duck) this.carry = 0;
    if (i.jump) this.flap(i.jump.ago + late);
    if (i.sword?.ok) { if (this.body) this.lamp = this.time; if (Number.isNaN(this.stood.a)) this.stood.a = i.sword.angle; else if (Math.abs(turn(this.stood.a, i.sword.angle)) > some) { this.stood.a = i.sword.angle; this.stir(); } this.sword = i.sword.angle; this.swordAt = this.real - late; }
    h.shield = i.shield; if (i.raise !== h.raise) { h.raise = i.raise; this.raiseAt = i.raise ? this.real - late : NaN; }
    if (i.slash) this.slash(i.slash.degrees, i.slash.ago + late);
  }
  private flap(ago: number) {
    if (this.real - this.flapAt < 200) return; this.flapAt = this.real; const s = Math.min(0.25, ago / 1000);
    this.carry = FLY.carry - s * 0.5; this.catchUp = s; this.h.flap = 1; this.emit({ type: 'flap' });
  }
  /** A blow: it turns a dish, or pushes the dark fire; otherwise it is only a sweep of the light. */
  private slash(degrees: number, ago: number) {
    if (this.time - this.slashAt < SLASH.every) return; this.slashAt = this.time; this.h.slash = 1; this.h.degrees = degrees; this.emit({ type: 'slash', degrees });
    if (!this.duel && !this.quest && this.d.mood !== 'inhale') return;
    // The sword swings away with the blow: the light stays where it was before.
    const before = this.real - Math.min(400, ago) - 40; let a = this.hand; for (const p of this.past) { if (p.t > before) break; a = p.a; }
    this.hold = { until: this.real + SLASH.holdMs, degrees: a };
    if (this.duel) this.strike(ago); else if (this.quest) this.turnDish();
  }

  // ───────────── clock
  tick(now: number) { if (!this.started) return; if (this.paused) this.now = Math.max(this.now, now); else this.advance(now); this.write(); }
  private advance(now: number) {
    if (now <= this.now) return; const gap = now - this.now, most = this.T.gapMs; if (gap > most) this.skew += gap - most;
    this.now = now; if (this.state !== 'play') { this.skew = now - this.real; return; }
    const until = now - this.skew + 1e-6;
    while (this.real + STEP_MS <= until && this.state === 'play') {
      this.real += STEP_MS;
      while (this.queue.length && this.queue[0].t - this.skew <= this.real) { const i = this.queue.shift()!; this.apply(i, Math.max(0, this.real - STEP_MS - (i.t - this.skew))); }
      this.step();
    }
  }
  private step() {
    const pace = this.real < this.slow.until ? this.slow.pace : 1, dt = pace * STEP_MS / 1000; this.view.pace = pace; this.time += dt; if (this.here) this.played += dt; this.stats.seconds += STEP_MS / 1000;
    this.fly(dt);
    if (this.scene) { this.scene.t += dt; if (this.scene.t >= this.scene.len) this.after(); if (this.state !== 'play') return; } else this.direct(dt);
    this.climb(dt); this.soar(dt); this.place(); this.point(dt); this.shine(dt); this.fight(dt); if (this.state === 'play') this.flutter(dt); if (this.state === 'play') this.rain(dt);
  }

  // ───────────── the hero: the flight of src/zbor, with +x to the right
  private fly(dt: number) {
    const f = this.h, s = FLY, x0 = f.x, held = this.move || (this.real < this.tap.until ? this.tap.dir : 0);
    if (this.body) f.vx = clamp(f.vx + (s.spring * s.spring * (clamp(this.lean * s.span, -X, X) - f.x) - 2 * s.spring * f.vx) * dt, -s.most, s.most);
    else f.vx += (held * s.side - f.vx) * (1 - Math.exp(-dt / (held ? s.start : s.stop)));
    f.x = clamp(f.x + f.vx * dt, -X, X); if (Math.abs(f.x) >= X && f.x * f.vx > 0) f.vx = 0;
    f.bank += (clamp((f.x - x0) / dt / s.side, -1, 1) - f.bank) * 0.08;
    let q = dt; if (this.catchUp > 0) { q += this.catchUp; this.catchUp = 0; }
    this.carry = Math.max(0, this.carry - q); const up = this.carry > 0, to = s.rest + (up ? s.flap : this.ducks ? s.dive : 0), w = up ? s.up : this.ducks ? s.diveSpring : f.y > s.rest + 0.2 ? s.float : s.rise;
    // The closed form of the spring: a long step (`ago`) cannot shake it.
    const y = f.y - to, k = f.vy + w * y, e = Math.exp(-w * q); f.y = to + (y + k * q) * e; f.vy = (k - w * (y + k * q)) * e; f.y = clamp(f.y, LOW + 0.4, HIGH - 0.4);
    f.dive = towards(f.dive, this.ducks && !up ? 1 : 0, 0.04); f.flap = Math.max(0, f.flap - dt / s.flapS); f.slash = Math.max(0, f.slash - dt / SLASH.len); f.hurt = clamp((this.safeUntil - this.time) / HURT.safe);
    f.close = this.quest ? 0 : clamp((CLOSE.far - Math.hypot(f.x - this.d.px!, f.y - this.d.py!)) / (CLOSE.far - CLOSE.near));
  }
  private get shoulder(): P { return { x: this.h.x, y: this.h.y + FLY.hand }; }
  private hurt(hard: boolean, pups = 1) {
    if (this.time < this.safeUntil || this.scene || this.state !== 'play') return;
    this.safeUntil = this.time + (hard ? HURT.safe : HURT.bite); this.slow = { pace: HURT.pace, until: this.real + HURT.paceMs };
    if (!hard && this.h.mates) { const n = Math.min(this.h.mates, pups); this.h.mates -= n; this.emit({ type: 'mate', lost: n }); this.emit({ type: 'hurt', hearts: this.h.hearts }); return; }
    this.h.hearts--; this.stats.heartsLost++; this.emit({ type: 'hurt', hearts: this.h.hearts });
    if (this.h.hearts <= 0) { this.state = 'lost'; this.queue.length = 0; this.emit({ type: 'lost' }); }
  }

  // ───────────── the acts
  /** The act from its beginning. */
  private lay() {
    const n = this.act, d = this.d; this.began = this.time; this.played = 0; this.beat = null; this.t = 0; this.lostHere = 0; this.steps = 0; this.wing = null; this.quest = null; this.eyes = null; this.duel = null; this.raising = NaN; this.bored = Infinity; this.bats.length = this.shards.length = this.glad.length = this.sinks.length = 0; this.dishes.length = 0; this.hold.until = 0;
    if (this.again || !this.started) { this.fold = 1; if (this.again) this.patches.forEach((p, i) => { p.lit = this.had[i]; }); d.stance = d.was = n === 3 ? 'air' : 'coil'; d.blend = 1; this.leg = null; d.px = this.aimAt.x = n === 3 ? 8 : 0; d.py = this.aimAt.y = PLACE.under; d.size = this.aimAt.s = 1; } else this.had = this.patches.map(p => p.lit);
    if (!this.had.length) this.had = this.patches.map(p => p.lit);
    for (const p of this.patches) { if (p.act >= n) p.lit = Math.min(p.lit, PAINT.shut); p.told = p.lit >= 1; p.open = n < 2 ? p.act < n : n === 3 && !OPEN.includes(p.name); p.glow = 0; }
    this.base = n < 2 ? d.a : this.orbit; if (n === 1) this.build(); if (n < 2) this.go = { a0: d.a, h0: d.h, a1: this.base, h1: PLACE.h[n], t: 0, len: SCENE[LAST[n]] };
    this.script = this.write1(n); this.beats = this.script.length; this.mood(n === 0 ? 'arrive' : n === 2 ? 'dark' : 'cling', SCENE[LAST[n]]); this.play(LAST[n], SCENE[LAST[n]]); if (!this.started || this.again) { this.awake = this.lamp = this.time + SCENE.last - this.T.sleep; this.kept = null; this.stirred = false; } // who has not moved by the end of the scene has no light
    // The wave of darkness runs over him from the tail up, and he lets go of the tower.
    if (n === 2) { let i = 0; for (const p of this.patches) if (p.lit > DARK.left) this.sinks.push({ p, at: this.time + 0.35 + DARK.every * i++, told: false }); this.leap('air'); this.flyTo(this.dir * AIR.x, 3, 0.8, 2, { x: this.dir * 4, y: 5 }); }
    if (n === 3) { this.leap('top'); this.flyTo(AIR.top.x, AIR.top.y, 1, 1.5, { x: d.px! * 0.4, y: 6 }); }
  }
  /** What happens in an act; the seed changes the order. */
  private write1(n: Act): Beat[] {
    const flip = this.rnd() < 0.5, paint = (count: number, max = 5, wake?: PatchName[]): Beat => ({ do: 'paint', count, max, wake });
    if (n === 0) { const a: PatchName[] = flip ? ['tail', 'tailTip'] : ['hip', 'tail'], b: PatchName = flip ? 'hip' : 'tailTip'; return [paint(1, 7, [a[0]]), { do: 'climb', wake: [a[1]] }, paint(1), { do: 'swarm', size: 0, kind: true }, { do: 'climb', wake: [b] }, paint(2), { do: 'shield' }, paint(2), { do: 'rest' }, { do: 'clash', level: 0, mild: true }]; }
    if (n === 1) { const a: Beat = { do: 'swarm', size: 1 }, b: Beat = { do: 'rain' }; return [{ do: 'puzzle', n: 1 }, { do: 'out', patch: 'legR' }, flip ? a : b, { do: 'puzzle', n: 2 }, { do: 'out', patch: null }, flip ? b : a, { do: 'rest' }, { do: 'puzzle', n: 3 }]; }
    if (n === 2) return [{ do: 'hunt', n: 0, wake: ['tailTip', 'tail', 'hip', 'legL', 'legR'] }, { do: 'out', patch: null }, { do: 'swarm', size: 1 }, { do: 'hunt', n: 1, wake: ['wingL', 'wingR', 'armL', 'armR'] }, { do: 'out', patch: null }, { do: 'rest' }, { do: 'clash', level: 1 }];
    const a: Beat = { do: 'swarm', size: 2 }, b: Beat = { do: 'rain' }; return [flip ? a : b, flip ? b : a, { do: 'rest' }, { do: 'ascend' }, { do: 'clash', level: 2 }, { do: 'raise' }];
  }
  private get done() { for (const p of this.patches) if (p.act === this.act && p.lit < 1) return false; return true; }
  /** It takes all the light now: its turn has come, or he had it already and the shadow took some of it. */
  private wants(p: Piece) { return p.lit < 1 && !!p.open; }
  private left() { let n = 0; for (const p of this.patches) if (this.wants(p)) n++; return n; }
  private open(names: readonly PatchName[] | undefined) { if (names) for (const n of names) this.by.get(n)!.open = true; }
  /** Easier for somebody who needs long. */
  private get help() { return 1 + clamp((this.played - this.T.long[this.act]) / 25, 0, 1.5); }
  private stir() { this.awake = this.lamp = this.time; this.kept = null; this.stirred = true; }
  /** Has he light? With the body as long as his sword is seen. */
  private get plays() { return this.time - this.lamp < this.T.sleep; }
  /** Does somebody play? Without him nothing solves itself. */
  private get here() { return this.body ? this.plays : this.time - this.awake < this.T.sleep; }
  /** A hand that rests keeps its light while it does something: in a clash and on a piece that still takes light. A beam that turns by itself may finish one piece, no more. */
  private burn(hit: Piece | null) {
    if (this.body || !this.stirred || !this.plays || !this.beam.on) return; if (this.duel) { if (this.beam.hits === 'breath') this.lamp = this.time; return; }
    if (hit && this.wants(hit) && (this.real - this.swordAt < AUTO.lostMs || !this.kept || this.kept === hit)) { this.kept = hit; this.lamp = this.time; }
  }
  /** An act is over: 0 and 1 when its pieces are awake, 2 with the clash. */
  private get over() { const has = (what: Beat['do']) => this.script.some(b => b.do === what); return this.act < 2 ? this.done && !(this.act && has('puzzle')) : this.act === 2 && !this.script.length; }
  private play(what: Scene, len: number) { this.scene = { what, t: 0, len }; if (this.started) this.emit({ type: 'scene', what }); }
  private after() {
    const s = this.scene!; this.scene = null; if (s.what === 'sunrise') { this.win(); return; }
    this.next();
  }
  private win() { this.state = 'won'; this.queue.length = 0; this.emit({ type: 'won' }); }
  private advanceAct() {
    if (this.only) { this.win(); return; }
    this.act = (this.act + 1) as Act; this.again = 0; this.h.hearts = Math.min(HEARTS, this.h.hearts + 1); this.h.mates = Math.max(MATE.least, this.h.mates); this.emit({ type: 'act', index: this.act }); this.lay();
    this.say(this.act === 1 ? 'tower' : this.act === 2 ? 'dark' : 'last');
  }
  private mood(m: Mood, seconds: number) { this.d.mood = m; this.d.since = this.time; this.d.k = 0; this.moodLen = Math.max(0.01, seconds); if (this.started) this.emit({ type: 'mood', mood: m, seconds }); }
  private cling(s = 3) { if (this.d.mood !== 'cling') this.mood('cling', s); }

  private next() {
    this.wing = null; this.d.cover = null; this.t = 0; this.step1 = 0; this.beat = null;
    if (this.over && !this.glad.length) { this.advanceAct(); return; }
    let b = this.script.shift(); const wake = () => { if (b && 'wake' in b) this.open(b.wake); }; wake();
    // Nothing left to paint: no need to hide it.
    while (b && (b.do === 'paint' || b.do === 'climb') && !this.left()) { b = this.script.shift(); wake(); }
    if (!b) { const p = this.patches.find(q => q.act === this.act && q.lit < 1); if (p) p.open = true; this.script = this.act === 0 ? [{ do: 'paint', count: 2, max: 5 }, { do: 'climb' }] : [{ do: 'out', patch: p?.name ?? null }]; b = this.script.shift()!; }
    this.beat = b; this.from = this.stats.painted; this.enter(b);
  }
  private enter(b: Beat) {
    const T = this.T, d = this.d;
    switch (b.do) {
      case 'paint': this.cling(b.max); break;
      case 'climb': { this.dir = this.rnd() < 0.7 ? (-this.dir as Side) : this.dir; this.move1(d.a + this.dir * (42 + 22 * this.rnd()), PLACE.h[this.act] + (this.rnd() - 0.4) * 2.2, T.climb); this.mood('climb', T.climb); break; }
      case 'shield': {
        // Under the wing the shadow gnaws at what he had.
        if (!this.left()) { const had = this.patches.filter(p => p.lit >= 1 && p.front); if (had.length) this.dim(had[Math.floor(this.rnd() * had.length)], 0.6); }
        const open = this.patches.filter(p => this.wants(p) && p.front); if (!open.length) { this.next(); return; }
        const c = open.find(p => b.wake?.includes(p.name)) ?? open[Math.floor(this.rnd() * open.length)], x0 = this.h.x, way: Side = Math.abs(x0) > X - WING.round ? (x0 > 0 ? -1 : 1) : c.x > x0 ? 1 : -1;
        this.wing = { x0, way, pieces: this.patches.filter(p => Math.hypot(p.x - c.x, p.y - c.y) < WING.near) }; d.cover = { x: c.x, y: c.y, way }; this.mood('shield', T.wing); this.say('wing'); break;
      }
      case 'rest': this.mood('cling', REST); break;
      case 'swarm': { const r = this.rnd(); this.side = b.size ? (r < 0.5 ? 'left' : 'right') : r < 0.38 ? 'left' : r < 0.76 ? 'right' : 'above'; this.mood('swarm', T.warn.swarm); this.emit({ type: 'warn', what: 'swarm', seconds: T.warn.swarm, from: this.side }); this.say('bats'); break; }
      case 'rain': this.mood('swarm', T.warn.rain); this.emit({ type: 'warn', what: 'rain', seconds: T.warn.rain }); break;
      case 'clash': this.inhale(T.warn.breath); this.say('breath'); if (this.coils) this.move1(this.orbit, PLACE.h[this.act] + 1, T.warn.breath); else if (b.level === 1) { const side: Side = this.h.x > 3 ? -1 : this.h.x < -3 ? 1 : d.px! < 0 ? -1 : 1; this.flyTo(side * AIR.side.x, AIR.side.y, 1, T.warn.breath * 0.95); } break;
      case 'puzzle': this.hide(b.n); break;
      case 'out': if (b.patch) this.open([b.patch]); if (this.coils) this.move1(this.base + (this.rnd() - 0.5) * 24, PLACE.h[this.act], 0.8); this.mood('startled', this.coils ? T.stay : T.hover); break;
      case 'hunt': this.eyes = { n: b.n, t: 0, seen: 0, open: -0.4, held: 0, missed: 0 }; this.mood('dark', 4); if (b.n) { const to: Side = d.px! > 0 ? -1 : 1; this.flyTo(to * AIR.x, 1.5, 1, T.pass, { x: this.h.x, y: -4, s: 2.6 }); this.leg!.pass = to; } else this.roam(); break;
      case 'ascend': this.leap('sun'); this.flyTo(AIR.sun.x, AIR.sun.y, 1, SCENE.ascend * 0.9, { x: (this.rnd() < 0.5 ? -1 : 1) * 9, y: 1 }); this.mood('climb', SCENE.ascend); this.beat = null; this.say('sun'); this.play('ascend', SCENE.ascend); break;
      case 'raise': this.raising = this.time; this.mood('startled', FINAL.wait); this.say('raise'); break;
    }
  }
  private side: From = 'left';
  private inhale(seconds: number) { this.step1 = 0; this.from = this.t + seconds; this.mood('inhale', seconds); this.emit({ type: 'warn', what: 'breath', seconds }); }
  /** Where nothing else would happen, a sleeper is bitten. */
  private nag() {
    if (this.time - this.awake < this.T.sleep || (this.beam.power > 0.3 && (this.beam.hits === 'patch' || this.beam.hits === 'mirror'))) { if (this.bored < Infinity && this.time < this.bored) this.bored = Infinity; return; }
    if (this.time >= this.bored) { this.bored = Infinity; this.send(3, this.side, false); this.awake = Math.min(this.awake, this.time - this.T.sleep - AUTO.bored + 2.5); return; }
    if (this.bored === Infinity && this.time - this.awake > this.T.sleep + AUTO.bored && !this.bats.some(q => q.state === 'flying')) { this.side = this.rnd() < 0.5 ? 'left' : 'right'; this.bored = this.time + this.T.warn.swarm; this.emit({ type: 'warn', what: 'swarm', seconds: this.T.warn.swarm, from: this.side }); }
  }
  private direct(dt: number) {
    if (!this.beat) { this.next(); if (!this.beat) return; }
    this.t += dt; const b = this.beat!, t = this.t, T = this.T; this.d.k = clamp((this.time - this.d.since) / this.moodLen);
    for (let i = 0; i < this.glad.length; i++) if (this.time >= this.glad[i].at) { const p = this.glad.splice(i--, 1)[0].p; if (p.lit < 1) { p.lit = 1; p.told = true; this.emit({ type: 'lit', patch: p.name, x: p.x, y: p.y }); } }
    if (b.do === 'puzzle' || b.do === 'hunt') this.nag();
    switch (b.do) {
      case 'paint': if (this.stats.painted - this.from >= b.count || t > b.max || !this.left()) this.next(); break;
      case 'climb': if (t >= T.climb) this.next(); break;
      case 'shield': if (t >= T.wing || (this.stats.painted > this.from && t > 0.8)) this.next(); break;
      case 'rest': if (t >= REST) this.next(); break;
      case 'swarm':
        if (!this.step1 && t >= T.warn.swarm) { this.step1 = 1; const a = this.side, other: From = a === 'left' ? 'right' : 'left', all: From[] = b.size === 0 ? [a] : b.size === 1 ? [a, other] : [a, other, 'above']; all.forEach((q, i) => this.send(T.count[b.size], q, !!b.kind, i * T.waves)); this.cling(); }
        if (this.step1 && !this.bats.some(s => s.state === 'flying')) this.next(); break;
      case 'rain':
        if (t >= T.warn.rain && t < T.warn.rain + RAIN.len) while (this.step1 < (t - T.warn.rain) / RAIN.every) { const aimed = this.step1 % 3 === 1; this.shards.push({ id: ++this.ids, x: this.d.x, y: this.d.y, near: 0, since: this.time, aimed, tx: this.h.x + (aimed ? 0 : (this.rnd() - 0.5) * 14) }); if (!this.step1++) this.emit({ type: 'rain', seconds: RAIN.len }); }
        if (t > T.warn.rain + RAIN.len && !this.shards.length) { this.cling(); this.next(); } break;
      case 'clash':
        // step1: 0 draws breath, 1 fire, 2 it is over.
        if (!this.step1 && t >= this.from) { this.step1 = 1; const L = b.level === 2 ? 2 + this.steps : b.level; this.duel = { at: 0.5, x: 0, y: 0, push: 0, left: 1, big: b.level === 2, weak: 0, t: 0, level: L, mild: !!b.mild, go: 0, flicker: this.gap(L), until: 0, ...(b.level === 2 ? { step: this.steps } : {}) }; this.aimedAt = this.real; this.mood('breath', CLASH.len); this.emit({ type: 'clash', big: b.level === 2 }); }
        else if (this.step1 === 2 && t > this.from && !this.glad.length) this.next(); break;
      case 'puzzle': this.solve(dt); break;
      case 'out': { if (t > (this.coils ? T.stay : T.hover) || (t > 1.2 && !this.patches.some(p => this.wants(p) && p.front)) && !this.glad.length) { this.cling(); this.next(); } break; }
      case 'hunt': this.hunt(dt); break;
      case 'raise': if ((!Number.isNaN(this.raiseAt) && this.real - this.raiseAt >= T.raiseMs) || t >= FINAL.wait) { this.emit({ type: 'raise' }); this.emit({ type: 'sunrise' }); this.beat = null; this.mood('friend', SCENE.sunrise); this.say('friend'); this.play('sunrise', SCENE.sunrise); } break;
    }
  }

  // ───────────── where he is
  private move1(a1: number, h1: number, len: number) { this.go = { a0: this.d.a, h0: this.d.h, a1, h1, t: 0, len }; }
  private climb(dt: number) {
    const g = this.go, d = this.d; if (g) { g.t += dt; const k = ease(g.t / g.len); d.a = lerp(g.a0, g.a1, k); d.h = lerp(g.h0, g.h1, k); if (g.t >= g.len) this.go = null; }
    if (!this.coils) this.base += dt * 1.6; const still = this.act > 0, to = still ? this.base + this.h.x * 0.5 : d.a + this.lean1() + this.h.x * 1.3; this.orbit += (to - this.orbit) * (1 - Math.exp(-dt / 0.9)); this.height += (PLACE.h[this.act] - PLACE.under - this.height) * (1 - Math.exp(-dt / 0.8));
    this.fold += ((this.quest ? 0 : 1) - this.fold) * (1 - Math.exp(-dt / 0.22));
    const sc = this.scene, k = sc ? sc.t / sc.len : 1, dark = this.act === 2 ? (d.mood === 'dark' ? (sc ? ease(k) : 1) : 0.55) : this.act === 1 ? 0.2 : this.act === 3 ? (sc?.what === 'sunrise' ? 0 : 0.35) : 0; this.gloom += (dark - this.gloom) * (1 - Math.exp(-dt / 0.3)); if (sc?.what === 'eclipse') this.eclipse = ease(k); else if (sc?.what === 'sunrise') this.eclipse = 1 - ease(k * 1.4); else this.eclipse = 1;
    for (const q of this.sinks) if (this.time >= q.at) { if (!q.told) { q.told = true; q.p.told = false; this.emit({ type: 'dimmed', patch: q.p.name }); } q.p.lit = towards(q.p.lit, DARK.left, dt * 3.5); }
    if (this.sinks.length && this.sinks.every(q => q.told && q.p.lit <= DARK.left)) this.sinks.length = 0;
  }
  // ───────────── off the tower
  private get coils() { return this.d.stance === 'coil'; }
  /** Where he let go of the tower, seen from the middle of the plate. */
  private den = { a: 0, h: 0 };
  private leap(to: Stance) { const d = this.d; if (d.stance === 'coil') { this.den = { a: d.a - this.orbit, h: d.h - this.height }; d.px = this.aimAt.x = Math.sin((d.a - this.orbit) * RAD) * 8; d.py = this.aimAt.y = d.h - this.height; } d.was = d.stance; d.stance = to; d.blend = 0; if (this.started) this.emit({ type: 'leap', to }); }
  /** A stretch of flight to a place, by way of `c`. */
  private flyTo(x1: number, y1: number, s1: number, len: number, c?: { x: number; y: number; s?: number }) { const x0 = this.aimAt.x, y0 = this.aimAt.y, s0 = this.aimAt.s; this.leg = { x0, y0, s0, cx: c?.x ?? (x0 + x1) / 2, cy: c?.y ?? (y0 + y1) / 2, cs: c?.s ?? (s0 + s1) / 2, x1, y1, s1, t: 0, len, pass: 0 }; }
  /** On to the other side: in the hunt over the whole plate, near and far; otherwise calmly far away. */
  private roam() {
    const wide = !!this.eyes, to: Side = this.aimAt.x > 0 ? -1 : 1, near = this.aimAt.s < 1, r = () => this.rnd();
    if (wide) this.flyTo(to * (5.5 + (AIR.x - 5.5) * r()), near ? 0.4 + 1.8 * r() : 1.8 + 2.2 * r(), near ? 1.1 + 0.3 * r() : AIR.small + 0.15 * r(), this.T.leg * (0.9 + 0.25 * r()), { x: this.aimAt.x * 0.3, y: -0.5 + 5 * r() }); else this.flyTo(to * (6 + 3 * r()), 2.4 + 1.4 * r(), 0.8, this.T.leg * 1.7);
  }
  private soar(dt: number) {
    const d = this.d, g = this.leg, a = this.aimAt, e = this.eyes, m = d.mood; d.blend = Math.min(1, d.blend! + dt / AIR.blend); if (this.coils) { d.px = Math.sin((d.a - this.orbit) * RAD) * 8; d.py = d.h - this.height; d.size = 1; d.turn = 0; return; }
    if (g) {
      // The light slows him down, but he never stands still.
      g.t += dt * (e && !g.pass ? (e.held > 0 ? this.T.held : 1) / Math.min(1.6, this.help) : 1); const k = clamp(g.t / g.len), i = 1 - k, q = (u: number, c: number, w: number) => i * i * u + 2 * i * k * c + k * k * w; a.x = q(g.x0, g.cx, g.x1); a.y = q(g.y0, g.cy, g.y1); a.s = q(g.s0, g.cs, g.s1);
      if (g.pass && k >= 0.5) { this.emit({ type: 'pass', side: g.pass > 0 ? 'right' : 'left' }); this.say('boo'); g.pass = 0; g.t = Math.max(g.t, g.len * 0.5); }
      if (k >= 1) this.leg = null;
    }
    if (!this.leg && d.stance === 'air' && !this.duel && m !== 'startled' && m !== 'inhale' && !this.scene) this.roam();
    if (this.duel?.step === 2) a.x = CLASH.wide * Math.sin(this.duel.t * CLASH.swing) * Math.min(1, this.duel.t);
    const k = 1 - Math.exp(-dt / AIR.round), x = clamp(a.x, -11, 11), y = clamp(a.y, AIR.low, d.stance === 'sun' || this.scene ? 6 : AIR.high) + (g ? 0 : Math.sin(this.time * 2.1) * 0.18), x0 = d.px!; d.px = x0 + (x - x0) * k; d.py = Math.max(AIR.low, d.py! + (y - d.py!) * k); d.size = d.size! + (clamp(a.s, AIR.small, AIR.big) - d.size!) * k;
    const to = d.stance === 'air' ? clamp((d.px - x0) / dt / 6, -1, 1) : 0, w = Math.abs(to) < 0.15 && d.stance === 'air' ? clamp((this.h.x - d.px) / 16, -0.5, 0.5) : to; d.turn = d.turn! + (w - d.turn!) * (1 - Math.exp(-dt / 0.35)); d.a = this.orbit; d.h = d.py + this.height;
  }
  /** His mouth: there the fire begins. */
  private get mouth(): P { return { x: this.d.x, y: this.d.y - 0.5 * this.d.size! }; }

  /** The camera leans to the side of what is wanted, so that the tip of the tail is seen, too. */
  private lean1() { let s = 0, n = 0; if (!this.scene) for (const p of this.patches) if (this.wants(p)) { s += p.plan[0]; n++; } return n ? s / n * 0.35 : 0; }
  private place() {
    const d = this.d, f = this.fold, w = this.wing, sway = Math.sin(this.time * 0.9) * 1.6, rise = Math.sin(this.time * 1.3) * 0.14, q = this.q, a1 = { x: 0, y: 0 }, free = !this.coils || d.blend! < 1, mix = ease(d.blend!), a0 = free ? this.orbit + this.den.a : d.a, h0 = free ? this.height + this.den.h : d.h; let sum = 0;
    for (const p of this.patches) {
      const [da, dh, r] = p.plan; p.a = a0 + da * lerp(HIDE.fold, 1, f) + sway; p.h = h0 + dh * lerp(0.6, 1, f) + rise; p.r = lerp(HIDE.r, r, f); const a = (p.a - this.orbit) * RAD; p.x = Math.sin(a) * p.r; p.y = p.h - this.height; p.front = Math.cos(a) > 0.1; p.size = p.girth;
      if (free) { this.stand(p, d.was!, a1); const x = q.x, y = q.y; this.stand(p, d.stance!, a1); p.x = lerp(x, q.x, mix); p.y = lerp(y, q.y, mix); p.size = p.girth * lerp(d.was === 'coil' ? 1 : d.size!, d.size!, mix); p.front ||= d.was !== 'coil' || mix > 0.4; p.r = Math.max(18, Math.abs(p.x)); p.a = this.orbit + Math.asin(p.x / p.r) / RAD; p.h = p.y + this.height; }
      p.covered = !p.front || (!!w && w.pieces.includes(p) && Math.abs(this.h.x - w.x0) < WING.round); sum += p.lit;
    }
    const b = this.by.get('brow')!; d.x = b.x; d.y = b.y; d.front = free || Math.cos((d.a - this.orbit) * RAD) > 0; d.lit = sum / this.patches.length; const n = this.eyes ? 0.02 : 0.05; d.look.x += (this.h.x - d.look.x) * n; d.look.y += (this.h.y - d.look.y) * n;
    for (const m of this.dishes) { m.a = this.base + m.round; const a = (m.a - this.orbit) * RAD; m.x = Math.sin(a) * m.r; m.y = m.plateY; m.h = m.y + this.height; m.front = Math.abs(m.round) < 90; }
  }

  /** Where a piece is in one stance; coiled = where `place` has just put it. Into `q`. */
  private stand(p: Piece, how: Stance, on: P) { const d = this.d, q = this.q; if (how === 'coil') { q.x = p.x; q.y = p.y; return; } pose(p.name, how, d.turn!, d.size!, on); q.x = d.px! + on.x; q.y = d.py! + on.y; }

  // ───────────── the sword points
  /** Everything the light is wanted for now, most urgent kind only. */
  private look() {
    const s = this.shoulder, out = this.aims; out.length = 0; const add = (x: number, y: number, kind: Kind, id: number) => { out.push({ x, y, kind, id, degrees: angleTo(s.x, s.y, x, y) }); };
    if (this.scene) return; for (const b of this.bats) if (b.state === 'flying' && b.near > (this.duel ? 0.1 : 0.2)) add(b.x, b.y, 'shade', b.id);
    if (out.length) return; if (this.duel || this.d.mood === 'inhale') { const m = this.mouth; add(m.x, m.y, 'breath', 0); return; }
    if (this.quest) { if (this.quest.t > 0.4) add(this.dishes[this.quest.first].x, this.dishes[this.quest.first].y, 'mirror', this.quest.first); return; }
    if (this.eyes && this.eyes.held <= 0) { if (this.eyes.open > 0) add(this.d.x, this.d.y, 'eyes', 0); return; }
    if (this.beat?.do === 'rest') return; this.patches.forEach((p, i) => { if (this.wants(p) && !p.covered) add(p.x, p.y, 'patch', i); });
  }
  private point(dt: number) {
    const T = this.T, b = this.beam; this.look();
    const seen = this.real - this.swordAt, near = (a: number) => { let best: Aim | null = null, least = Infinity; for (const q of this.aims) { const d = Math.abs(turn(a, q.degrees)) - (this.mark && q.kind === this.mark.kind && q.id === this.mark.id ? 9 : 0); if (d < least) { least = d; best = q; } } return best; };
    this.mark = near(this.hand);
    if (seen < 260) { const d = turn(this.hand, this.sword), fast = clamp((Math.abs(d) - 3) / 14); this.hand += d * (1 - Math.exp(-dt / lerp(T.calm, T.quick, fast))); }
    else if (seen > AUTO.lostMs && this.mark) { const d = turn(this.hand, this.mark.degrees), most = (this.eyes ? AUTO.dark : AUTO.turn) * dt; this.hand += clamp(d * dt * 9, -most, most); }
    if (this.hand > 360 || this.hand < -360) this.hand %= 360;
    this.past.push({ t: this.real, a: this.hand }); if (this.past.length > 70) this.past.shift();
    let a = this.hand; if (this.real < this.hold.until) a = this.hold.degrees;
    // Without a sword to follow the light swings with the blow and back.
    else if (seen > AUTO.lostMs && this.time - this.slashAt < AUTO.swing) a += (Math.cos(this.h.degrees * RAD) > 0 ? -1 : 1) * 60 * Math.sin((this.time - this.slashAt) / AUTO.swing * Math.PI);
    // A gentle pull: most of it near the target, none far away, so that the light never sticks.
    const m = near(a), reach = T.reach * (m?.kind === 'shade' ? 0.7 : 1), d = m ? turn(a, m.degrees) : 0, want = m && Math.abs(d) < reach ? d * T.pull * (1 - (d / reach) ** 4) : 0; this.pull += (want - this.pull) * (1 - Math.exp(-dt / 0.05));
    b.degrees = turn(0, a + this.pull); b.on = !this.h.shield; const idle = !this.plays; b.power = towards(b.power, !b.on || idle ? 0 : 1, dt * (b.on && idle ? 1.6 : 6)); b.half = (T.half + MATE.wide * this.h.mates) * (this.d.mood === 'startled' ? POWER.wide : 1) * (0.6 + 0.4 * b.power);
  }

  // ───────────── the light falls
  private shine(dt: number) {
    const b = this.beam, s = this.shoulder, deg = b.degrees, tip = at(s, deg, FLY.tip); let path: P[] = [tip], found = false; const chain: number[] = []; let hit: Piece | null = null;
    b.hits = 'sky';
    if (!b.on || b.power <= 0) { b.path = [tip, tip]; }
    else if (this.duel && this.meetsFire(this.duel)) { path.push({ x: this.duel.x, y: this.duel.y }); b.hits = 'breath'; b.path = path; this.burn(null); }
    else {
      const first = this.quest ? meets(this.dishes, s, deg, b.half * 0.6, [], true) : null;
      if (first) { const way = follow(this.dishes, first, this.quest!.patch, HIDE.near); path = path.concat(way.path); chain.push(...way.dishes); found = way.found && this.quest!.t > HIDE.travel; if (found) hit = this.quest!.patch; b.hits = found ? 'patch' : 'mirror'; }
      else {
        let least = Infinity;
        for (const own of [true, false]) { for (const p of this.patches) { const cap = this.cap(p); if (p.covered || p.lit >= cap || this.wants(p) !== own) continue; const l = along(s, deg, p), o = beside(s, deg, p); if (l < 1 || o > p.size * 0.85 + b.half * 0.7) continue; const score = l * 0.15 + o; if (score < least) { least = score; hit = p; } } if (hit) break; }
        if (hit) { path.push(at(s, deg, along(s, deg, hit))); b.hits = 'patch'; }
        else { const mid = { x: 0, y: PLACE.under }, l = along(s, deg, mid), q = at(s, deg, l); if (l > 0 && Math.abs(q.x) < 7 && q.y < mid.y + 1 && this.d.stance !== 'sun' && this.d.mood !== 'dark') { path.push(q); b.hits = 'tower'; } else path.push(at(s, deg, edge(s, deg))); }
      }
      b.path = path; this.burn(hit);
    }
    for (const p of this.patches) { if (p === hit) continue; p.glow = Math.max(0, p.glow - dt / PAINT.cool); }
    if (hit) this.paint(hit, dt);
    for (const m of this.dishes) { const on = chain.includes(m.id), was = m.glow; m.glow = towards(m.glow, on ? 1 : 0, dt / 0.16); if ((was < 0.5) !== (m.glow < 0.5)) this.emit({ type: 'mirror', id: m.id, on: m.glow >= 0.5 }); this.tune(m, dt); }
    if (this.quest) { if (chain.length) { this.quest.kept = chain; this.quest.keptAt = this.real; } this.quest.chain = chain; this.quest.found = found; }
    if (b.on && b.power > 0) for (const q of this.bats) if (q.state === 'flying' && q.t > 0) { let d = Infinity; for (let i = 1; i < b.path.length; i++) d = Math.min(d, off(b.path[i - 1], b.path[i], q)); if (b.hits === 'patch' || b.hits === 'tower') { const l = along(s, deg, q); if (l > 0) d = Math.min(d, beside(s, deg, q)); } if (d < b.half + q.size) { q.left -= dt / this.T.melt * b.power * this.help; if (b.hits !== 'breath') b.hits = 'shade'; if (q.left <= 0) this.melt(q); } }
  }
  /** So much light a piece takes. */
  private cap(p: Piece) { return !this.scene && p.open ? 1 : PAINT.shut; }
  private paint(p: Piece, dt: number) {
    p.glow = Math.min(1, p.glow + dt / PAINT.warm); const k = dt / this.T.fill * p.glow * this.beam.power * this.help * (0.88 + CLOSE.light * this.h.close!) * (this.d.mood === 'startled' ? (this.coils ? POWER.light : POWER.air) : this.eyes ? PAINT.dark : 1);
    p.lit = Math.min(this.cap(p), p.lit + k); if (p.lit >= 1) this.wake(p, true);
    for (const q of this.patches) if (q !== p && !q.covered && q.lit < Math.min(PAINT.most, this.cap(q)) && Math.hypot(q.x - p.x, q.y - p.y) < PAINT.near) q.lit = Math.min(PAINT.most, this.cap(q), q.lit + k * PAINT.spill);
  }
  /** His own colour again. */
  private wake(p: Piece, mine: boolean) { p.lit = 1; if (p.told) return; p.told = true; if (mine) { this.stats.painted++; if (this.stats.painted === 2) this.say('tickle'); } this.emit({ type: 'lit', patch: p.name, x: p.x, y: p.y }); }
  private dim(p: Piece, by: number) { const was = p.lit; p.lit = Math.max(0.35, p.lit - by); if (was >= 1 && p.lit < 1) { p.told = false; this.emit({ type: 'dimmed', patch: p.name }); } }

  // ───────────── the dishes
  private build() {
    [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(([s, back], id) => { const q = back ? DISH.back : DISH.front, sky = this.sky(s as Side, !!back); this.dishes.push({ id, a: 0, h: 0, r: DISH.r, x: 0, y: 0, plateY: q.y + (this.rnd() - 0.5) * 0.8, round: s * (q.a + (this.rnd() - 0.5) * 4), size: DISH.size, front: !back, degrees: sky, to: { kind: 'none', id: 0 }, glow: 0, turning: 0, first: false, stops: [{ kind: 'none', id: 0, degrees: sky }], stop: 0, from: sky }); });
  }
  private sky(s: Side, back: boolean) { const d = back ? 62 + 40 * this.rnd() : 34 + 12 * this.rnd(); return s > 0 ? d : 180 - d; }
  /** He crawls behind the tower. One dish shines; the light goes from it to the next. 1: all is right; 2: one dish looks away; 3: three dishes, two look away. */
  private hide(n: 1 | 2 | 3) {
    const left = (['back', 'wingL', 'wingR'] as const).map(p => this.by.get(p)!).filter(p => p.lit < 1), patch = left[Math.floor(this.rnd() * left.length)]; if (!patch) { this.next(); return; }
    this.dir = this.rnd() < 0.7 ? (-this.dir as Side) : this.dir; const side = this.dir, front = (s: Side) => (s < 0 ? 0 : 1), last = front(side) + 2, one = n === 3 ? front(-side as Side) : front(this.rnd() < 0.65 ? (-side as Side) : side), chain = n === 3 ? [one, front(side), last] : [one, last], lame = this.rnd() < 0.5 ? one : last;
    for (const m of this.dishes) {
      const s: Side = m.round < 0 ? -1 : 1, sky: Stop = { kind: 'none', id: 0, degrees: this.sky(s, !m.front) }, i = chain.indexOf(m.id), wrong = n === 3 ? m.id === one || m.id === last : n === 2 && m.id === lame; m.first = m.id === one; m.from = m.degrees; m.turning = 1;
      if (i < 0) { m.stops = [sky]; m.stop = 0; continue; } const right: Stop = i === chain.length - 1 ? { kind: 'dragon', id: 0 } : { kind: 'mirror', id: chain[i + 1] }; m.stops = wrong ? [sky, right] : [right]; m.stop = 0;
    }
    // Behind the tower the shadow gnaws at what he had.
    patch.open = true; const had = this.patches.filter(p => p.act === 0 && p.lit >= 1); for (let i = 0; i < 2 && had.length; i++) this.dim(had.splice(Math.floor(this.rnd() * had.length), 1)[0], 0.55);
    this.quest = { n, side, patch, first: one, t: 0, lit: 0, helped: 0, chain: [], kept: [], keptAt: NEVER, found: false };
    this.move1(this.base + side * HIDE.at - patch.plan[0] * HIDE.fold, PLACE.h[1] - PLACE.under + HIDE.y - patch.plan[1] * 0.6, HIDE.travel); this.mood('hide', HIDE.travel); this.say('tower');
  }
  /** Keeps a dish on what it points at, also while it turns and while the camera moves; then looks honestly at what its light meets. */
  private tune(m: Dish, dt: number) {
    const s = m.stops[m.stop], him = this.quest?.patch, q = s.kind === 'mirror' ? this.dishes[s.id] : s.kind === 'dragon' ? him : null, want = s.kind === 'none' ? s.degrees : q ? angleTo(m.x, m.y, q.x, q.y) : m.degrees; m.turning = Math.max(0, m.turning - dt / DISH.turn);
    m.degrees = turn(0, m.from + turn(m.from, want) * ease(1 - m.turning)); if (!m.turning) m.from = m.degrees;
    const next = meets(this.dishes, m, m.degrees, 0, [m.id], false); if (him && beside(m, m.degrees, him) < HIDE.near && along(m, m.degrees, him) > 0 && (!next || along(m, m.degrees, him) < along(m, m.degrees, next))) { m.to.kind = 'dragon'; m.to.id = 0; } else { m.to.kind = next ? 'mirror' : 'none'; m.to.id = next?.id ?? 0; }
  }
  /** A blow turns the last dish the light gets to; once the light has found him nothing turns any more. */
  private turnDish(self = false) {
    const q = this.quest!; if (q.found || q.t < 0.5) return; const way = q.chain.length ? q.chain : this.real - q.keptAt < 550 ? q.kept : q.chain, id = way.length ? way[way.length - 1] : self ? q.first : -1; if (id < 0) return;
    let m = this.dishes[id]; if (self && m.stops.length < 2) m = this.dishes.find(o => o.stops.length > 1 && o.stop === 0) ?? m; if (m.turning > 0 || m.stops.length < 2 || m.stop) return;
    m.stop = 1; m.from = m.degrees; m.turning = 1; this.emit({ type: 'turn', id: m.id });
  }
  private solve(dt: number) {
    const q = this.quest; if (!q) return; q.t += dt; if (q.found && !this.told['behind' + this.act + q.n + this.again]) { this.told['behind' + this.act + q.n + this.again] = true; this.stats.mirrors++; this.emit({ type: 'behind' }); this.say('behind'); }
    if (this.here) q.lit += dt; if (q.lit > this.T.help + q.helped * 2.5) { q.helped++; this.turnDish(true); }
    if (q.patch.lit >= 1) { this.quest = null; for (const m of this.dishes) m.first = false; this.next(); }
  }

  // ───────────── the dark
  /** He flies round the hero. His eyes show, go out, show elsewhere; the light on any part of him slows him down, and held there long enough it startles him. */
  private hunt(dt: number) {
    const e = this.eyes; if (!e) return; const d = this.d, b = this.beam, s = this.shoulder; if (this.here) e.t += dt; let on = false;
    if (b.on && b.power > 0.3) for (const p of this.patches) if (along(s, b.degrees, p) > 1 && beside(s, b.degrees, p) < p.size * 0.85 + b.half) { on = true; break; }
    e.held = on ? 0.35 : e.held - dt; e.seen = on ? e.seen + dt : Math.max(0, e.seen - dt * 0.7); const slow = e.t > 9;
    if (e.open > 0) { e.open -= dt; if (e.open <= 0 && e.held <= 0 && !slow) { e.open = -this.T.blink; e.missed++; if (e.missed === 1) this.say('shy'); } else if (e.open <= 0) e.open = 0.1; } else { e.open += dt; if (e.open >= 0) { e.open = this.T.eyes[e.n] + (this.help - 1) * 2; } }
    if (this.leg?.pass || e.held > 0) e.open = Math.max(e.open, 0.4); d.eyes = towards(d.eyes!, e.open > 0 ? 1 : 0, dt / 0.13);
    if (e.seen >= this.T.track && !this.leg?.pass) this.caught();
  }
  /** Light in his eyes: he forgets to be dark, hangs in the air, everything open. The piece with the most light wakes at once. */
  private caught() {
    this.eyes = null; const d = this.d; d.eyes = 1; this.leg = null; this.aimAt.x = clamp(d.px!, -8, 8); this.aimAt.y = clamp(d.py!, 0.6, 3.4); this.aimAt.s = 1.1; this.emit({ type: 'eyes' }); this.say('found'); let best: Piece | null = null; for (const p of this.patches) if (this.wants(p) && (!best || p.lit > best.lit)) best = p; if (best) this.glad.push({ p: best, at: this.time + 0.3 }); this.next();
  }
  /** The light he won in the clash runs over him, until so many pieces are awake. */
  private spread() { let n = this.patches.filter(p => p.lit >= 1).length, i = 0; for (const own of [true, false]) for (const p of this.patches) if (n < DARK.end && this.wants(p) && (p.act === 2) === own) { n++; this.glad.push({ p, at: this.time + 0.15 + 0.13 * i++ }); } }

  // ───────────── shadows
  /** In arcs from one side: a string of them, so that one sweep goes over all. `kind`: the first ones only want his light, a touch costs nothing. */
  private send(count: number, from: From, kind: boolean, wait = 0) {
    const s = this.shoulder, first = from === 'left' ? 166 : from === 'right' ? 14 : 62 + 56 * this.rnd(), step = (from === 'left' ? -1 : from === 'right' ? 1 : this.rnd() < 0.5 ? -1 : 1) * 11.5, lit = this.patches.filter(p => p.lit >= 1 && !p.covered);
    for (let i = 0; i < count; i++) {
      const th = first + step * i * (from === 'above' ? 0.8 : 1), p0 = at(s, th, edge(s, th) + 0.5), light = lit.length > 0 && (kind || i % 3 === 1), p = light ? lit[Math.floor(this.rnd() * lit.length)] : null;
      this.bats.push({ id: ++this.ids, x: p0.x, y: p0.y, near: 0, size: 0.6, left: 1, goal: p ? 'light' : 'hero', state: 'flying', since: this.time, t: -wait - i * this.T.string, len: this.T.fly * (0.95 + 0.1 * this.rnd()), p0, p1: at(s, th + step * 2.2, 7.5), patch: p, phase: this.rnd() * 6, harmless: kind, tell: i ? null : { count, from } });
    }
  }
  private melt(q: Bat) { q.left = 0; q.state = 'gone'; q.since = this.time; this.stats.shades++; this.emit({ type: 'shade', id: q.id, x: q.x, y: q.y }); }
  private flutter(dt: number) {
    for (const q of this.bats) {
      if (q.state === 'gone') continue; if (q.tell && q.t >= 0) { this.emit({ type: 'swarm', ...q.tell }); q.tell = null; } q.t += dt * (1 + CLOSE.risk * this.h.close!) / Math.min(1.5, this.help); const k = clamp(q.t / q.len), e = k * (0.75 + 0.25 * k), g = q.patch ?? this.shoulder, a = 1 - e;
      q.x = a * a * q.p0.x + 2 * a * e * q.p1.x + e * e * g.x + Math.sin(this.time * 7 + q.phase) * 0.22 * a; q.y = a * a * q.p0.y + 2 * a * e * q.p1.y + e * e * g.y + Math.cos(this.time * 6 + q.phase) * 0.3 * a; q.near = q.patch ? e * 0.35 : e; if (k < 1) continue;
      q.state = 'gone'; q.since = this.time; if (q.patch) { if (!q.patch.covered) this.dim(q.patch, 0.4); } else if (this.time >= this.safeUntil && !this.scene) { this.emit({ type: 'bitten' }); if (!q.harmless) { this.hurt(false, Math.ceil(this.h.mates / 2)); if (this.state !== 'play') return; } }
    }
    drop(this.bats, q => q.state === 'gone' && this.time - q.since > 0.5);
  }

  // ───────────── the shield
  private rain(dt: number) {
    for (const q of this.shards) {
      q.near = Math.min(1, q.near + dt / RAIN.fly); const k = q.near; q.x = lerp(this.d.x, q.tx, k); q.y = lerp(this.d.y, this.h.y + 0.6, k) + Math.sin(k * Math.PI) * 1.5; if (k < 1 || Math.abs(q.tx - this.h.x) > RAIN.wide) continue;
      if (this.h.shield) this.emit({ type: 'blocked' }); else { this.hurt(false, Math.ceil(this.h.mates / 2)); if (this.state !== 'play') return; }
    }
    drop(this.shards, q => q.near >= 1);
  }

  // ───────────── light against dark fire
  private gap(L: number) { const [a, b] = L === 3 ? CLASH.quick : CLASH.gap; return a + (b - a) * this.rnd(); }
  /** Does the light meet the fire? When he sways it must follow him more closely. */
  private meetsFire(c: Duel) { const s = this.shoulder, m = this.mouth; return this.beam.on && this.beam.power > 0.2 && Math.abs(turn(this.beam.degrees, angleTo(s.x, s.y, m.x, m.y))) < this.T.aim * (c.step === 2 ? CLASH.narrow : 1); }
  private strike(ago: number) {
    const c = this.duel!; if (this.real - this.aimedAt > 550) return; const strong = c.weak! > 0 || c.until > c.t - Math.min(300, ago) / 1000, by = CLASH.push[c.level] * (strong ? CLASH.twice : 1) * Math.min(1.4, this.help); c.go += by; c.push = 1; this.emit({ type: 'push', at: clamp(c.at + c.go), ...(strong ? { strong } : {}) });
  }
  private fight(dt: number) {
    const c = this.duel; if (!c) return; const s = this.shoulder, L = c.level, last = c.step !== undefined, m = this.mouth, tip = at(s, angleTo(s.x, s.y, m.x, m.y), FLY.tip); if (this.meetsFire(c)) this.aimedAt = this.real;
    c.push = Math.max(0, c.push - dt / 0.3); const g = Math.min(c.go, dt * 0.9); c.go -= g; c.at += g; c.t += dt;
    if (L !== 2) { if (c.t >= c.flicker && !c.until) c.until = c.t + this.T.weak; if (c.until && c.t >= c.until) { c.until = 0; c.flicker = c.t + this.gap(L); } }
    const easy = (this.lostHere ? CLASH.easier : 1) / Math.min(2, this.help), late = last && this.here && this.real - this.aimedAt < 60 ? clamp((c.t - 2.5) / 2.5) * 0.3 : 0;
    c.at -= dt * ((CLASH.drift[L] + CLASH.sway[L] * Math.sin(c.t * 2.6 + L) + CLASH.wall[L] * Math.max(0, c.at - 0.5) * 2) * easy * (1 + CLOSE.risk * this.h.close!) * (c.until ? 0.4 : 1) + (this.real - this.aimedAt > 350 ? CLASH.off : 0) - late);
    // At the end one of the two runs out of breath: the ball flies to the weaker one.
    if (!last && c.t > CLASH.len - 1.2) c.at += (c.at >= 0.5 ? 1 : -1) * dt * 0.42;
    c.weak = c.until ? clamp(Math.min((c.until - c.t) / 0.12, (this.T.weak - c.until + c.t) / 0.08), 0.01) : 0; if (last) c.at = Math.max(CLASH.floor, c.at);
    c.at = clamp(c.at); c.left = last ? 1 : clamp(1 - c.t / CLASH.len);
    // The ball runs all the way between them, but stays off his face until it is nearly won.
    const long = Math.hypot(m.x - tip.x, m.y - tip.y), stop = Math.max(0.5, 1 - CLASH.clear / long), k = c.at < 0.9 ? c.at / 0.9 * stop : lerp(stop, 1, (c.at - 0.9) / 0.1); c.x = lerp(tip.x, m.x, k); c.y = lerp(tip.y, m.y, k);
    if (c.at >= 1 || (c.left <= 0 && c.at >= 0.5)) this.blast(c, true); else if (c.at <= 0 || c.left <= 0) this.blast(c, false);
  }
  private blast(c: Duel, won: boolean) {
    this.duel = null; this.step1 = 2; this.from = this.t + (won ? 1.5 : 1.2);
    if (won) {
      const wake = (name: PatchName) => { const p = this.by.get(name)!; p.open = true; this.wake(p, false); this.stats.painted++; };
      // Each step of the last one breaks a ring of the eclipse and wakes another piece; the brow comes last.
      if (c.step !== undefined) { wake(OPEN[c.step]); this.steps = c.step + 1; this.emit({ type: 'step', step: this.steps }); if (this.steps < 3) { this.aimAt.x = 0; if (this.steps === 1) this.say('hic'); this.inhale(this.T.breath); return; } }
      this.stats.clashes++; this.emit({ type: 'clashWon', x: c.x, y: c.y }); this.mood('startled', 1.5); if (this.h.mates < FLOCK) this.h.mates++; if (c.level === 0) wake('legL'); else if (c.level === 1) this.spread(); else for (const p of this.patches) if (p.lit < 1) this.glad.push({ p, at: this.time + 0.2 });
      return;
    }
    // The first one only scatters the pups; afterwards it is a heart.
    this.lostHere++; this.emit({ type: 'clashLost' }); this.say('blown'); this.cling(); const lit = this.patches.filter(p => p.lit >= 1 && !p.covered && p.act < 3); if (lit.length) this.dim(lit[Math.floor(this.rnd() * lit.length)], 0.4);
    if (c.level === 0) this.script.unshift({ do: 'paint', count: 1, max: 2.5 }, { do: 'clash', level: 0 }); else this.script.unshift({ do: 'hunt', n: 0 }, { do: 'clash', level: 1 });
    if (c.mild) { const n = Math.min(2, this.h.mates); if (n) { this.h.mates -= n; this.emit({ type: 'mate', lost: n }); } } else this.hurt(true);
  }

  // ───────────── the picture
  private hint(): EclipseView['hint'] {
    const b = this.beat; if (this.scene || !b) return null;
    if (b.do === 'rain') return 'shield'; if (b.do === 'raise') return 'raise'; if (this.bats.some(q => q.state === 'flying') || b.do === 'swarm') return 'sweep';
    if (this.duel) return this.real - this.aimedAt > 500 ? 'aim' : 'slash'; if (this.d.mood === 'inhale') return 'aim';
    if (this.quest) return this.quest.t < 0.5 || this.quest.found ? null : !this.quest.chain.length ? 'mirror' : 'slash';
    if (this.eyes) return 'eyes'; const lost = b.do !== 'rest' && !this.wing && !this.aims.length && this.d.mood === 'cling' ? this.patches.find(p => this.wants(p) && !p.front) : null; if (lost) return turn(this.orbit, lost.a) > 0 ? 'right' : 'left'; if (this.wing) return Math.abs(this.h.x - this.wing.x0) < WING.round ? (this.wing.way > 0 ? 'right' : 'left') : 'aim';
    return b.do !== 'rest' && this.aims.length && !this.patches.some(p => p.open && p.glow > 0.5) ? 'aim' : null;
  }
  private write() {
    const v = this.view, own = this.patches.filter(p => p.act === this.act); v.now = this.now; v.time = this.time; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null; v.act = this.act; v.progress = this.state === 'won' || this.scene?.what === 'sunrise' ? 1 : this.act < 2 ? own.reduce((s, p) => s + p.lit, 0) / own.length : clamp(1 - (this.script.length + (this.beat ? 1 : 0)) / this.beats) * 0.95;
    v.scene = this.scene ? { what: this.scene.what, k: clamp(this.scene.t / this.scene.len) } : null; if (this.scene) this.d.k = v.scene!.k; v.orbit = this.orbit; v.height = this.height; v.gloom = this.gloom; v.eclipse = this.eclipse; v.clash = this.duel; v.hint = this.hint(); v.rest = this.beat?.do === 'rest' && !this.scene ? clamp(this.t / REST) : null; v.aim = v.rest === null && this.mark ? { x: this.mark.x, y: this.mark.y, kind: this.mark.kind } : null;
  }
  private say(id: Line) { if (!this.started || this.said.has(id)) return; this.said.add(id); this.emit({ type: 'say', ...LINES[id], ms: SAY_MS }); }
  private emit(e: EclipseEvent) { this.events.push(e); }
}
function drop<T>(a: T[], gone: (o: T) => boolean) { let n = 0; for (let i = 0; i < a.length; i++) if (!gone(a[i])) { if (n !== i) a[n] = a[i]; n++; } a.length = n; }
