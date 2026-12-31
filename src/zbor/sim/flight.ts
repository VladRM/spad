/**
 * The flight (docs/ZBOR.md). Pure and deterministic: no DOM, no clock; chance comes from the seed.
 * push() every sample, tick(now) once per picture, read `view` (ONE object, written again and again), drain() the events.
 * Three clocks: `now` (epoch), `real` = now without the pauses, `time` = game seconds, bent by `pace`. Samples wait in a queue and count at the step of their time.
 * A `falling` block has the bounds it comes to rest with from the very beginning and hurts from tip 0.85 on: hy > 5 = it stands across one side (sign of x) and leaves the other free; flat = it lies across the whole width (sign of x = where its foot is) and leaves the way under it.
 * +x is the LEFT of the screen. Beam.degrees, Chain.degrees and slash degrees are as seen on the screen.
 */
import { clamp, random, towards } from '../../comun/util.ts';
import { BALL, BODYBOX, BOLD, CAGE, CHAIN, DRAGON, FALL, FLY, HURT, LINES, MATE, PATIENCE, RAY, SAY_MS, SCENE, SLASH, SPARK, STEP_MS, tempo, type Line, type Tempo } from '../tuning.ts';
import { CHAINS, FLOCK, HEARTS, HIGH, LOW, WIDE, type Ball, type Beam, type Block, type Cage, type Chain, type Chapter, type Dragon, type FlightEvent, type FlightGame, type FlightOptions, type FlightStats, type FlightView, type Flyer, type Intent, type Mate, type Shot, type Spark, type Sun } from '../types.ts';
import { block, city, FOOT, TALL } from './course.ts';
import { ofTower, Tower } from './tower.ts';

type Side = -1 | 1;
type Act = 'beam' | 'balls' | 'topple';
type Hint = FlightView['hint'];
const NEVER = -1e9, X = WIDE - FLY.edge, RAD = Math.PI / 180;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
/** Angle between two undirected lines, 0..90. */
const between = (a: number, b: number) => { const d = (((a - b) % 180) + 180) % 180; return Math.min(d, 180 - d); };

interface Wall extends Block { inside: boolean; done: boolean; bumped: boolean; passed: boolean; /** falling: begins to tip at, takes */ t0: number; len: number }
interface Jail extends Cage { /** the pup has left it */ out: boolean }
interface Pup extends Mate { from: { x: number; y: number; z: number } }
interface Bolt extends Shot { wait: number; left: number }
interface Fire extends Ball { /** ahead of him */ rel: number; tx: number; ty: number; len: number; judged: boolean }
interface Jet extends Beam { t: number; warn: number; vx: number; vy: number; hit: boolean; away: Hint }
/** A hit that waits for the late picture of a camera. */
interface Doubt { by: 'block' | 'beam' | 'ball'; until: number; under: boolean; over: boolean; id: number; /** costs a heart */ hard: boolean }

export class Flight implements FlightGame {
  readonly view: FlightView;
  private readonly T: Tempo; private readonly body: boolean; private readonly only: boolean; private readonly rnd: () => number;
  private events: FlightEvent[] = []; private queue: Intent[] = []; private ids = 0;
  // clocks
  private now = 0; private real = 0; private time = 0; private skew = 0; private started = false; private state: FlightView['state'] = 'play'; private lastT = NEVER;
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null; private resumedAt = NEVER; private bad = NaN; private good = NaN; private slow = { pace: 1, until: 0 };
  // the chapter
  private chapter: Chapter; private z0 = 0; private end = 0; private began = 0; private scene: { what: 'takeoff' | 'netbreak' | 'caught'; t: number; len: number } | null = null; private had = 0; private progress = 0;
  // what stands ahead and is not seen yet, in order of z
  private walls: Block[] = []; private lights: { x: number; y: number; z: number }[] = []; private jails: { x: number; y: number; z: number }[] = [];
  // the picture
  private readonly blocks: Wall[] = []; private readonly sparks: Spark[] = []; private readonly cages: Jail[] = []; private readonly mates: Pup[] = []; private readonly shots: Bolt[] = []; private readonly balls: Fire[] = []; private beam: Jet | null = null;
  private readonly chains: Chain[] = Array.from({ length: CHAINS }, (_, id) => ({ id, x: 0, y: 0, z: 0, degrees: 0, hot: 0, hp: 2 as const }));
  private readonly f: Flyer = { x: 0, y: 0, z: 0, vx: 0, vy: 0, speed: 0, bank: 0, dive: 0, flap: 0, hurt: 0, hearts: HEARTS, shield: false, raise: false, slash: 0, degrees: 0, ray: 0, rush: 0, breath: 1 };
  private readonly d: Dragon = { mood: 'far', act: null, k: 0, x: 0, y: 0, z: 0, since: 0, side: 1 };
  private readonly sun: Sun = { x: 0, y: 0, z: 0, state: 'held', net: 1 };
  private readonly stats: FlightStats = { seconds: 0, sparks: 0, sparksOf: 0, freed: 0, cages: 0, chains: 0, returned: 0, bumps: 0, heartsLost: 0, retries: 0 };
  // the hero
  private move: -1 | 0 | 1 = 0; private tap = { dir: 0 as -1 | 0 | 1, until: 0 }; private lean = 0; private steered = NEVER; private ducks = false; private carry = 0; private catchUp = 0; private flapAt = NEVER;
  private safeUntil = 0; private hurtAt = 0; private slowUntil = 0; private slashAt = NEVER; private raiseAt = NaN; private light = 0; private readyAt = NaN; private row = 0; private rowAt = NEVER; private doubts: Doubt[] = [];
  private melt = 0; private rayTold = 0;
  // the dragon
  private away: number = DRAGON.far; private sore = 0; private dazed = false; private next = Infinity; private acts = 0; private deck: Act[] = []; private shapes: number[] = []; private lastAct: Act | null = null; private act: { what: Act; t: number; left: number; n: number } | null = null;
  private hot: { id: number; left: number; len: number } | null = null; private misses = 0; /** retries of this chapter */ private again = 0; private finalAt = NaN; private tower: Tower | null = null; /** the sun was so far ahead when he caught it */ private caughtAt = 0; /** 1..0 after a clean floor */ private surge = 0; /** how strong it began: a stronger one is not longer */ private kick = 1; private rush = 0; private breath = 1;
  private said = new Set<Line>(); private shown: Record<string, number> = {}; private hintKey = '';

  constructor(o: FlightOptions) {
    this.body = !!o.body; this.T = tempo(this.body); this.only = !!o.only; this.rnd = random(o.seed * 2654435 + 97); this.chapter = o.chapter ?? 0;
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, chapter: this.chapter, progress: 0, scene: 0, flyer: this.f, dragon: this.d, sun: this.sun, chains: this.chains,
      blocks: this.blocks, sparks: this.sparks, cages: this.cages, mates: this.mates, shots: this.shots, balls: this.balls, beam: null, aim: null, light: 0, hint: null, sword: null, stats: this.stats };
    if (this.chapter) { this.light = 0.4; for (let i = 0; i < 4; i++) this.recruit(); }
    this.lay(); if (!this.chapter) this.play('takeoff', SCENE.takeoff); if (this.chapter === 1) this.away = 70; this.place(0); this.write();
  }
  start(now: number) { if (this.started) return; this.started = true; this.now = this.real = this.resumedAt = now; this.emit({ type: 'chapter', index: this.chapter }); if (this.scene) { this.emit({ type: 'scene', what: this.scene.what }); this.say('takeoff'); } else this.say(this.chapter === 1 ? 'chase' : 'fall'); this.tower?.begin(); this.write(); }
  drain() { const e = this.events; this.events = []; return e; }

  // ───────────── input
  push(i: Intent) {
    if (!this.started || i.t <= this.lastT) return;
    this.lastT = i.t; this.view.sword = i.sword;
    if (i.trouble) { this.good = NaN; if (Number.isNaN(this.bad)) this.bad = i.t; else if (i.t - this.bad > this.T.badMs && !this.paused) this.halt(Math.max(this.now, i.t), i.trouble); }
    else { this.bad = NaN; if (Number.isNaN(this.good)) this.good = i.t; if (this.paused && this.paused.why !== 'user' && i.t - this.good >= this.T.goodMs) this.resume(Math.max(this.now, i.t)); }
    if (this.paused || i.t < this.resumedAt || this.state !== 'play') return;
    this.queue.push(i.trouble ? { ...i, lean: this.lean, dash: null, jump: null, slash: null } : i); if (this.queue.length > 400) this.queue.shift();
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
  private let() { this.queue.length = 0; this.move = 0; this.tap.until = 0; if (this.ducks) { this.ducks = false; this.emit({ type: 'dive', on: false }); } if (this.f.shield) { this.f.shield = false; this.emit({ type: 'shield', on: false }); } this.f.raise = false; this.raiseAt = NaN; }
  retry(now: number) {
    if (this.state !== 'lost') return;
    this.skew += Math.max(0, now - this.now); this.now = this.resumedAt = Math.max(this.now, now); this.state = 'play'; this.stats.retries++; this.again++; this.let();
    this.blocks.length = this.sparks.length = this.cages.length = this.shots.length = this.balls.length = this.mates.length = this.doubts.length = 0; this.beam = null; this.act = null; this.hot = null; this.scene = null;
    this.f.hearts = HEARTS; this.f.ray = 0; this.safeUntil = this.time + HURT.safe; this.slowUntil = 0; this.sore = 0;
    const n = Math.max(3, this.had); for (let i = 0; i < n; i++) this.recruit(); this.emit({ type: 'retry' }); this.lay(); this.write();
  }
  /** `late` = ms since the sample. */
  private apply(i: Intent, late: number) {
    const f = this.f;
    if (i.dash && !this.body) { this.tap.dir = i.dash.dir; this.tap.until = this.real + FLY.tapMs; }
    if (i.move !== this.move || (this.body && Math.abs(i.lean - this.lean) > 0.02)) this.steered = this.time; if (i.move) this.steered = this.time;
    this.move = i.move; this.lean = i.lean;
    if (i.duck !== this.ducks) { this.ducks = i.duck; this.steered = this.time; if (i.duck) { this.carry = 0; this.doubt(false, true, this.T.duckAgoMs + late); } this.emit({ type: 'dive', on: i.duck }); }
    if (i.jump) this.flap(i.jump.ago + late);
    if (i.shield !== f.shield) { f.shield = i.shield; if (i.shield) this.doubts = this.doubts.filter(q => q.by !== 'ball'); this.emit({ type: 'shield', on: i.shield }); }
    if (i.raise !== f.raise) { f.raise = i.raise; this.raiseAt = i.raise ? this.real - late : NaN; }
    if (i.slash && !(i.slash.degrees === -90 && f.ray > 0.9)) this.slash(i.slash.degrees, i.slash.ago + late);
  }
  private flap(ago: number) {
    if (this.real - this.flapAt < 200) return; this.flapAt = this.real; this.steered = this.time; const s = Math.min(0.25, ago / 1000);
    this.carry = FLY.carry - s * 0.5; this.catchUp = s; this.f.flap = 1; this.doubt(true, false, ago); this.emit({ type: 'flap' });
  }
  /** He moved in time, the picture was late: the touch does not count. */
  private doubt(over: boolean, under: boolean, ago: number) { this.doubts = this.doubts.filter(q => !((over && q.over) || (under && q.under)) || q.until - this.T.graceMs < this.real - ago); }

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
    const pace = this.real < this.slow.until ? this.slow.pace : 1, dt = pace * STEP_MS / 1000; this.view.pace = pace; this.time += dt; this.stats.seconds += STEP_MS / 1000;
    this.fly(dt); this.reveal(); this.crash(dt); this.gather();
    if (this.scene) { this.scene.t += dt; if (this.scene.t >= this.scene.len) this.after(); }
    else if (this.chapter === 0) { this.progress = clamp((this.f.z - this.z0) / (this.end - this.z0)); if (this.f.z >= this.end) this.go(1); }
    else if (this.chapter === 1) this.chase(dt); else this.plunge(dt);
    this.place(dt); this.fires(dt); this.jet(dt); this.fly2(dt); this.shoot(dt); this.ray(dt);
    for (let i = 0; i < this.doubts.length; i++) if (this.real >= this.doubts[i].until) { const q = this.doubts.splice(i--, 1)[0]; this.hurt(q.by, q.hard); if (this.state !== 'play') return; }
    if (this.light >= 1 && !Number.isNaN(this.raiseAt) && this.real - this.raiseAt >= this.T.raiseMs && !this.scene && Number.isNaN(this.finalAt) && this.tower?.stretch !== 'dive') { this.light = 0; this.readyAt = NaN; this.f.ray = 1; this.rayTold = 0; this.melt = 0; this.emit({ type: 'ray', on: true }); }
  }

  // ───────────── the hero
  private fly(dt: number) {
    const f = this.f, T = this.T, s = FLY, aim = this.pull(), x0 = f.x, y0 = f.y, held = this.move || (this.real < this.tap.until ? this.tap.dir : 0);
    // Chapter 2: a dive falls faster, as long as the breath lasts.
    const falls = this.chapter === 2 && !this.scene && Number.isNaN(this.finalAt), long = this.tower?.stretch === 'dive', low = falls && this.ducks && this.carry <= 0 && (this.breath > 0 || long); this.breath = clamp(this.breath + (low && !long ? -dt / T.RUSH.len : this.ducks ? 0 : dt / T.RUSH.back));
    this.rush += ((low ? 1 : 0) - this.rush) * (1 - Math.exp(-dt / (low ? 0.12 : 0.25))); this.surge = Math.max(0, this.surge - dt * this.kick / FALL.surgeS); f.rush = Math.max(this.rush < 0.01 ? 0 : this.rush, Math.min(1, this.surge)); f.breath = this.breath;
    const want = !Number.isNaN(this.finalAt) && !this.scene ? FALL.drift : T.speed[this.chapter] * (this.time < this.slowUntil ? HURT.slow : 1) * (1 + FALL.rush * this.rush + FALL.surge * this.surge); f.speed = f.speed ? f.speed + (want - f.speed) * (1 - Math.exp(-dt / (falls ? 0.12 : 0.25))) : want; f.z += f.speed * dt;
    if (this.body) {
      let to = clamp(-this.lean * s.span, -X, X); if (aim) to += clamp(aim.x - to, -T.reach, T.reach) * T.pull;
      // Critically damped: no overshoot.
      f.vx = clamp(f.vx + (s.spring * s.spring * (to - f.x) - 2 * s.spring * f.vx) * dt, -s.most, s.most);
    } else {
      let v = -held * s.side; if (aim) { const p = clamp((aim.x - f.x) * 3, -T.pull, T.pull); if (!held || p * v > 0) v += p; }
      f.vx += (v - f.vx) * (1 - Math.exp(-dt / (held ? s.start : s.stop)));
    }
    f.x = clamp(f.x + f.vx * dt, -X, X); if (Math.abs(f.x) >= X && f.x * f.vx > 0) f.vx = 0;
    if (this.catchUp > 0) dt += this.catchUp, this.catchUp = 0;
    this.carry = Math.max(0, this.carry - dt); const up = this.carry > 0;
    let to = up ? s.flap : this.ducks ? s.dive : 0; if (aim && !up) to += clamp(aim.y - to, -1.1, 1.1) * 0.8;
    const w = up ? s.up : this.ducks ? s.diveSpring : f.y > 0.2 ? s.float : s.rise;
    // The closed form of the spring: a long step (`ago`) cannot shake it.
    const q = f.y - to, k = f.vy + w * q, e = Math.exp(-w * dt); f.y = to + (q + k * dt) * e; f.vy = (k - w * (q + k * dt)) * e; f.y = clamp(f.y, LOW + 0.4, HIGH - 0.4);
    this.tower?.wall(dt);
    f.bank += (clamp(-(f.x - x0) / (STEP_MS / 1000) / s.side, -1, 1) - f.bank) * 0.08; f.dive = towards(f.dive, this.ducks && !up ? clamp((0.6 - Math.min(y0, f.y)) / 2, 0.4, 1) : 0, 0.04); f.flap = Math.max(0, f.flap - dt / s.flapS); f.slash = Math.max(0, f.slash - dt / SLASH.len);
    f.hurt = clamp((this.safeUntil - this.time) / HURT.safe);
  }
  /** Where the trail or the opening ahead would have him, if he is nearly right; only for somebody who steers. */
  private pull(): { x: number; y: number } | null {
    const f = this.f, far = f.speed * 0.5, R = this.T.reach; if (this.time - this.steered > 5) return null; let best: { x: number; y: number } | null = null, z = Infinity;
    for (const s of this.sparks) { const d = s.z - f.z; if (!s.got && d > 1 && d < far && d < z && Math.abs(s.x - f.x) < R && Math.abs(s.y - f.y) < R + 0.4) { z = d; best = s; } }
    if (best) return best;
    for (const b of this.blocks) if (b.kind === 'arch' && b.z > f.z && b.z - f.z < f.speed) { const ex = b.hx - 1.3, x = clamp(f.x, b.x - ex, b.x + ex), y = clamp(f.y, b.y - b.hy + 1.1, b.y + b.hy - 1.1); if ((x !== f.x || y !== f.y) && Math.abs(x - f.x) < R) return { x, y }; }
    return null;
  }

  // ───────────── things come and go
  private reveal() {
    const f = this.f, far = f.z + this.T.sight * this.T.speed[this.chapter] * (this.chapter === 2 ? 1.25 : 1);
    while (this.walls.length && this.walls[0].z - this.walls[0].hz <= far) this.add(this.walls.shift()!);
    while (this.lights.length && this.lights[0].z <= far) { this.sparks.push({ id: ++this.ids, ...this.lights.shift()!, got: 0 }); this.stats.sparksOf++; }
    while (this.jails.length && this.jails[0].z <= far) { this.cages.push({ id: ++this.ids, ...this.jails.shift()!, state: 'shut', since: this.time, skin: this.rnd() < 0.5 ? 0 : 1, out: false }); this.stats.cages++; }
    drop(this.blocks, b => b.z + b.hz < f.z - 9 || (b.broken ?? 0) >= 1); drop(this.sparks, s => s.got >= 1 || s.z < f.z - 6); drop(this.cages, c => c.z < f.z - 9);
  }
  private add(b: Block): Wall { const w: Wall = Object.assign(b, { id: ++this.ids, inside: false, done: false, bumped: false, passed: false, t0: 0, len: 0 }); this.blocks.push(w); return w; }
  /** Walls: a touch from the side or a shallow one only pushes; a deep one from the front hurts. */
  private crash(dt: number) {
    const f = this.f; if (this.scene && this.chapter === 2) return;
    for (const b of this.blocks) {
      if (b.broken !== undefined) { b.broken = Math.min(1, b.broken + dt / 0.6); continue; }
      if (ofTower(b)) { this.tower?.meet(b); continue; }
      if (b.kind === 'falling') b.tip = clamp((this.time - b.t0) / b.len) ** 2;
      if (!b.passed && f.z > b.z + b.hz) { b.passed = true; if (!b.bumped) { if (b.kind === 'arch') this.emit({ type: 'pass', id: b.id }); else if (b.kind === 'falling') this.emit({ type: 'evade', act: 'topple' }); } }
      if (f.z < b.z - b.hz || f.z > b.z + b.hz) { b.inside = false; continue; }
      const ax = Math.abs(f.x - b.x), ay = Math.abs(f.y - b.y); let depth: number, px = 0, py = 0;
      if (b.kind === 'arch') { const ox = ax - (b.hx - BODYBOX.x), oy = ay - (b.hy - BODYBOX.y); depth = Math.max(ox, oy); if (ox > 0) px = Math.sign(b.x - f.x); if (oy > 0) py = Math.sign(b.y - f.y); }
      else {
        const gx = b.hx + BODYBOX.x - ax, gy = b.hy + BODYBOX.y - ay; depth = Math.min(gx, gy);
        if (depth <= 0) { if (!b.bumped && depth > -1.1 && f.z >= b.z && !b.done && !this.scene) { b.done = true; this.emit({ type: 'near', id: b.id }); } }
        else {
          // The nearest way out that lies inside the tube.
          const out: [number, number, number][] = [[b.x + b.hx + BODYBOX.x - f.x, 1, 0], [f.x - b.x + b.hx + BODYBOX.x, -1, 0], [b.y + b.hy + BODYBOX.y - f.y, 0, 1], [f.y - b.y + b.hy + BODYBOX.y, 0, -1]];
          let best = Infinity; for (const [d, x, y] of out) if (d < best && Math.abs(f.x + d * x) <= X + 0.05 && f.y + d * y < HIGH - 0.4 && f.y + d * y > LOW + 0.4) { best = d; px = x; py = y; } depth = best;
        }
      }
      if (depth <= 0 || (b.kind === 'falling' && b.tip < 0.85)) { b.inside = true; continue; }
      if (depth === Infinity) depth = 9;
      const push = Math.min(depth, BODYBOX.push * dt); f.x = clamp(f.x + px * push, -X, X); f.y += py * push; if (px * f.vx < 0) f.vx = 0;
      if (!b.bumped) { b.bumped = true; this.stats.bumps++; this.emit({ type: 'bump', id: b.id }); if (!b.inside && depth > BODYBOX.graze) this.touch('block', b.id, b.kind !== 'arch' && b.y + b.hy < 3.6, b.kind !== 'arch' && b.y - b.hy > -3.4); }
      b.inside = true;
    }
  }
  private gather() {
    const f = this.f;
    for (const s of this.sparks) {
      if (s.got) { s.got = Math.min(1, s.got + 0.03); s.x = lerp(s.x, f.x, 0.1); s.y = lerp(s.y, f.y, 0.1); s.z = Math.max(s.z, f.z); continue; }
      if (Math.abs(s.z - f.z) > 1.2 || Math.abs(s.x - f.x) > SPARK.x || Math.abs(s.y - f.y) > SPARK.y) continue;
      s.got = 0.01; this.stats.sparks++; this.row = this.time - this.rowAt < SPARK.row * this.T.room ? this.row + 1 : 1; this.rowAt = this.time; this.gain(SPARK.gain); this.emit({ type: 'spark', id: s.id, row: this.row });
    }
    for (const c of this.cages) if (c.state === 'shut' && c.z < f.z - 1) { c.state = 'missed'; c.since = this.time; }
  }
  private gain(k: number) { if (this.f.ray > 0) return; const was = this.light; this.light = Math.min(1, this.light + k); if (was < 1 && this.light >= 1 - 1e-6) { this.light = 1; this.readyAt = this.time; this.emit({ type: 'ready' }); } }

  // ───────────── hurt
  private touch(by: Doubt['by'], id: number, over: boolean, under: boolean, hard = false) { if (this.time < this.safeUntil || this.scene || !Number.isNaN(this.finalAt)) return; this.doubts.push({ by, id, over, under, hard, until: this.real + this.T.graceMs }); }
  private hurt(by: Doubt['by'], hard: boolean) {
    if (this.time < this.safeUntil || this.scene || this.state !== 'play') return;
    this.hurtAt = this.time; this.safeUntil = this.time + HURT.safe; this.slowUntil = this.time + HURT.slowS; this.slow = { pace: HURT.pace, until: this.real + HURT.paceMs }; this.shown[by] = Math.min(this.shown[by] ?? 0, 1);
    const flock = hard ? 0 : this.flock; for (let n = Math.ceil(flock * MATE.scatter); n > 0; n--) { let m: Pup | null = null; for (const q of this.mates) if (q.state === 'flying' && (!m || q.slot > m.slot)) m = q; if (m) { m.state = 'lost'; m.since = this.time; this.emit({ type: 'mate', id: m.id, lost: true }); } }
    if (!flock) { this.f.hearts--; this.stats.heartsLost++; }
    this.emit({ type: 'hurt', hearts: this.f.hearts, by });
    if (this.f.hearts <= 0) { this.state = 'lost'; this.queue.length = 0; this.emit({ type: 'lost' }); }
  }

  // ───────────── the flock
  private slot(m: { slot: number }) { const s = m.slot % 2 ? 1 : -1, r = m.slot >> 1, t = this.time * 2 + m.slot * 1.7; return { x: this.f.x + s * (2 + 1.15 * r) + 0.2 * Math.sin(t), y: this.f.y + 0.5 + 0.35 * r + 0.25 * Math.sin(t * 1.3), z: this.f.z - 1 - 1.4 * r }; }
  private free() { for (let i = 0; i < FLOCK; i++) if (!this.mates.some(m => m.slot === i && m.state !== 'lost')) return i; return -1; }
  private recruit(c?: { x: number; y: number; z: number; skin: 0 | 1 }) {
    const slot = this.free(); if (slot < 0) { this.gain(0.1); return; } const at = c ? { x: c.x, y: c.y, z: c.z } : this.slot({ slot });
    this.mates.push({ id: ++this.ids, slot, ...at, skin: c?.skin ?? (slot % 2 ? 1 : 0), state: c ? 'joining' : 'flying', since: this.time, from: { ...at } });
  }
  private get flock() { let n = 0; for (const m of this.mates) if (m.state === 'flying') n++; return n; }
  private fly2(dt: number) {
    for (const c of this.cages) if (c.state === 'open' && !c.out && this.time - c.since >= CAGE.open) { c.out = true; this.recruit(c); }
    const k = 1 - Math.exp(-dt * MATE.spring);
    for (const m of this.mates) {
      const p = this.slot(m), t = this.time - m.since;
      if (m.state === 'joining') { const e = ease(t / MATE.join); m.x = lerp(m.from.x, p.x, e); m.y = lerp(m.from.y, p.y, e) + Math.sin(e * Math.PI) * 0.8; m.z = lerp(Math.max(m.from.z, this.f.z + 3 * (1 - e)), p.z, e); if (t >= MATE.join) { m.state = 'flying'; m.since = this.time; const n = this.flock; this.emit({ type: 'join', id: m.id, count: n }); if (n >= 4) this.say('flock'); } }
      else if (m.state === 'flying') { m.x += (p.x - m.x) * k; m.y += (p.y - m.y) * k; m.z = p.z; }
      else { m.x += (m.slot % 2 ? 1 : -1) * 11 * dt; m.y += 5 * dt; m.z += this.f.speed * 0.8 * dt; }
    }
    drop(this.mates, m => m.state === 'lost' && this.time - m.since > MATE.lost);
  }

  // ───────────── the sword
  private aim(): { x: number; y: number; z: number; kind: 'cage' | 'ball' | 'chain' | 'dragon'; id: number } | null {
    const f = this.f; let best: ReturnType<Flight['aim']> = null, least = Infinity; const taken = (kind: string, id: number) => this.shots.some(s => s.mine && s.to?.kind === kind && s.to.id === id);
    const see = (kind: 'cage' | 'ball' | 'chain' | 'dragon', o: { x: number; y: number; z: number }, id: number, score: number) => { if (score < least) { least = score; best = { x: o.x, y: o.y, z: o.z, kind, id }; } };
    if (this.scene) return null;
    for (const b of this.balls) if (!b.back && b.rel > 0.5 && !taken('ball', b.id)) see('ball', b, b.id, -100 + b.rel);
    if (this.hot) see('chain', this.chains[this.hot.id], this.hot.id, -50);
    for (const c of this.cages) if (c.state === 'shut' && c.z - f.z > 1.5 && c.z - f.z < CAGE.range && Math.abs(c.x - f.x) < CAGE.cone && !taken('cage', c.id)) see('cage', c, c.id, Math.hypot(c.x - f.x, c.y - f.y) + (c.z - f.z) * 0.08);
    if (this.chapter === 1 && this.away < 40) see('dragon', this.d, 0, 50); if (this.tower?.open) see('dragon', this.d, 0, -60);
    return best;
  }
  private slash(degrees: number, ago: number) {
    const f = this.f; if (this.state !== 'play') return; if (this.time - this.slashAt < SLASH.every) { f.slash = Math.max(f.slash, 0.6); f.degrees = degrees; return; }
    this.slashAt = this.time; const a = this.aim(), id = ++this.ids; f.slash = 1; f.degrees = degrees;
    let to: Shot['to'] = a && { kind: a.kind, id: a.id };
    if (!to) { let near = SLASH.fast * SLASH.life * 0.9; for (const b of this.blocks) if (b.kind === 'rubble' && b.broken === undefined && b.hx < 2.4 && b.z > f.z && b.z - f.z < near && Math.abs(b.x - f.x) < b.hx + 1.6 && Math.abs(b.y - f.y) < b.hy + 1.6) { near = b.z - f.z; to = { kind: 'block', id: b.id }; } }
    this.shots.push({ id, mine: true, x: f.x, y: f.y + 0.6, z: f.z + 1.5 + Math.min(ago, SLASH.agoMs) / 1000 * SLASH.fast, degrees, to, since: this.time, wait: 0, left: SLASH.life });
    this.emit({ type: 'slash', degrees, id });
    if (this.scene?.what === 'caught') this.emit({ type: 'firework', x: f.x + (this.rnd() - 0.5) * 8, y: f.y + 1 + 3 * this.rnd(), z: f.z + 26 });
    const boss = this.chapter === 1 && this.away < 40; let i = 0;
    for (const m of this.mates) if (m.state === 'flying') this.shots.push({ id: ++this.ids, mine: false, x: m.x, y: m.y, z: m.z, degrees, to: to && to.kind !== 'ball' && to.kind !== 'block' ? { ...to } : boss ? { kind: 'dragon', id: 0 } : null, since: this.time, wait: MATE.shotEvery * ++i, left: SLASH.life });
  }
  private target(to: NonNullable<Shot['to']>): { x: number; y: number; z: number } | null {
    if (to.kind === 'dragon') return this.d.mood === 'gone' ? null : this.d; if (to.kind === 'chain') return this.chains[to.id].hp ? this.chains[to.id] : null;
    if (to.kind === 'ball') { const b = this.balls.find(q => q.id === to.id); return b && !b.back ? b : null; } if (to.kind === 'cage') { const c = this.cages.find(q => q.id === to.id); return c?.state === 'shut' ? c : null; }
    const b = this.blocks.find(q => q.id === to.id); return b && b.broken === undefined ? b : null;
  }
  private shoot(dt: number) {
    for (const s of this.shots) {
      if (s.wait > 0) { s.wait -= dt; s.z += this.f.speed * dt; continue; }
      const v = this.f.speed + SLASH.fast; s.left -= dt; const o = s.to && this.target(s.to); if (s.to && !o) s.to = s.to.kind === 'chain' || s.to.kind === 'cage' ? null : s.to; if (s.to && !o) s.to = null;
      if (o) {
        const own = s.to!.kind === 'dragon' || s.to!.kind === 'chain' ? this.f.speed : s.to!.kind === 'ball' ? this.f.speed - 20 : 0, left = Math.max(0, (o.z - s.z) / (v - own)); s.left = Math.max(s.left, 0.05);
        const k = left > dt ? dt / left : 1; s.x += (o.x - s.x) * k; s.y += (o.y - s.y) * k; if (left <= dt) { s.z = o.z; this.strike(s, o); s.left = 0; continue; }
      }
      s.z += v * dt;
    }
    drop(this.shots, s => s.left <= 0);
  }
  private strike(s: Bolt, o: { x: number; y: number; z: number }) {
    const to = s.to!;
    if (to.kind === 'cage') this.open(to.id);
    else if (to.kind === 'ball') { if (s.mine) this.back(this.balls.find(b => b.id === to.id)!); }
    else if (to.kind === 'block') { if (s.mine) this.blocks.find(b => b.id === to.id)!.broken = 0.01; }
    else if (to.kind === 'dragon') { this.ache(s.mine ? DRAGON.slash : DRAGON.mate, 'shot', o); this.tower?.hit(s.mine ? 1 : this.T.TOWER.mate); }
    else if (s.mine) this.cut(this.chains[to.id], between(s.degrees, this.chains[to.id].degrees + 90) <= this.T.across);
  }
  private open(id: number) { const c = this.cages.find(q => q.id === id); if (c?.state !== 'shut') return; c.state = 'open'; c.since = this.time; this.stats.freed++; this.gain(CAGE.gain); this.emit({ type: 'cage', id }); this.say('cage'); }
  private back(b: Fire) { if (b.back) return; b.back = true; b.since = this.time; this.doubts = this.doubts.filter(q => q.by !== 'ball' || q.id !== b.id); this.stats.returned++; this.gain(CAGE.gain); this.emit({ type: 'return', id: b.id }); }
  /** `clean` = straight across. */
  private cut(c: Chain, clean: boolean) {
    if (!c.hp) return; c.hp = clean || c.hp === 1 ? 0 : 1; this.emit({ type: 'chain', id: c.id, hp: c.hp, clean });
    if (c.hp) { if (this.hot?.id === c.id) this.hot.left = Math.max(this.hot.left, this.T.HOT.len * 0.6); return; }
    this.stats.chains++; c.hot = 0; if (this.hot?.id === c.id) this.hot = null; this.slow = { pace: 0.45, until: this.real + 240 }; const n = this.chains.filter(q => q.hp).length; this.sun.net = n / CHAINS; this.mood('hurt'); this.acts = this.many(); this.dazed = false; this.sore = 0;
    if (!n) { this.beam = null; this.act = null; this.balls.length = 0; this.say('fall'); this.play('netbreak', SCENE.netbreak); return; }
    this.say(n === 1 ? 'last' : 'chain'); this.next = Math.max(this.time + this.T.HOT.after, this.next);
  }
  private ray(dt: number) {
    const f = this.f; if (f.ray <= 0) return; f.ray = Math.max(0, f.ray - dt / RAY.len); const near = (o: { x: number; y: number }, w: number) => Math.abs(o.x - f.x) < w && Math.abs(o.y - f.y) < w + 1;
    for (const c of this.cages) if (c.state === 'shut' && c.z > f.z && c.z - f.z < RAY.range && near(c, RAY.wide)) this.open(c.id);
    for (const b of this.balls) if (!b.back && near(b, RAY.wide + 0.6)) this.back(b);
    for (const b of this.blocks) if (b.kind === 'rubble' && b.broken === undefined && b.z > f.z && b.z - f.z < RAY.range * 0.6 && near(b, RAY.wide * 0.6 + Math.min(b.hx, 2.4))) b.broken = 0.01;
    if (!this.scene && ((this.chapter === 1 && this.away < 40 && Math.abs(this.d.x - f.x) < 5) || this.tower?.open)) {
      this.rayTold -= dt; if (this.rayTold <= 0) { this.rayTold = 0.35; this.ache(DRAGON.ray * 0.35, 'ray', this.d); this.tower?.hit(0.6); }
      if (this.chapter === 1) { this.melt += dt; if (this.melt >= RAY.melt) { this.melt = 0; const c = this.hot ? this.chains[this.hot.id] : this.chains.find(q => q.hp); if (c) this.cut(c, false); } }
    }
    if (f.ray <= 0) this.emit({ type: 'ray', on: false });
  }
  private ache(k: number, by: 'ball' | 'shot' | 'ray', at: { x: number; y: number; z: number }) {
    this.emit({ type: 'struck', by, x: at.x, y: at.y, z: at.z }); this.sore += k; if (by === 'ball') this.say('ouch');
    if (this.chapter !== 1 || this.dazed || this.sore < DRAGON.sore) return;
    // Startled, once between two chains: his flame breaks off and one attack is left out.
    this.dazed = true; this.sore = 0; this.beam = null; if (this.act?.what === 'beam') this.act = null; this.acts = Math.max(0, this.acts - 1); this.mood('hurt'); if (!this.hot && !this.act) this.next = Math.max(this.next, this.time + DRAGON.daze);
  }

  // ───────────── chapters
  private go(c: Chapter) {
    if (this.only) { this.win(); return; }
    this.chapter = c; this.again = 0; if (c === 2) this.f.hearts = Math.min(HEARTS, this.f.hearts + 1); // the freed sun warms him
    this.emit({ type: 'chapter', index: c }); this.lay(); this.say(c === 1 ? 'chase' : 'fall');
  }
  private win() { this.progress = 1; this.state = 'won'; this.queue.length = 0; this.emit({ type: 'won' }); }
  private play(what: 'takeoff' | 'netbreak' | 'caught', len: number) { this.scene = { what, t: 0, len }; if (this.started) this.emit({ type: 'scene', what }); }
  private after() { const s = this.scene!; this.scene = null; if (s.what === 'caught') this.win(); else if (s.what === 'netbreak') { for (let n = this.mates.filter(m => m.state !== 'lost').length; n < MATE.fall && !this.only; n++) this.recruit({ x: n % 2 ? 11 : -11, y: 4, z: this.f.z + 6, skin: n % 2 ? 1 : 0 }); this.go(2); } }
  /** The chapter from its beginning, from where he is. */
  private lay() {
    const f = this.f, T = this.T, late = this.tower?.stretch === 'clock' || this.tower?.stretch === 'dive'; this.z0 = f.z; this.began = this.time; this.progress = 0; this.walls = []; this.lights = []; this.jails = []; this.tower = null; this.surge = 0; this.finalAt = NaN; this.rush = 0; this.breath = 1; this.act = null; this.hot = null; this.beam = null; this.had = this.flock;
    if (this.chapter === 1) {
      for (const c of this.chains) { c.hp = 2; c.hot = 0; } const turn = Math.floor(this.rnd() * CHAINS); this.chains.forEach((c, i) => { c.degrees = CHAIN.degrees[(i + turn) % CHAINS]; });
      this.sun.net = 1; this.sun.state = 'held'; this.misses = 0; this.dazed = false; this.deck = []; this.shapes = []; this.lastAct = null; this.acts = this.many(); this.next = this.time + 1.7; this.mood('flee'); return;
    }
    if (this.chapter) { for (const q of this.chains) { q.hp = 0; q.hot = 0; } this.sun.net = 0; this.sun.state = 'falling'; this.mood('rage'); this.tower = this.shaft(late); this.progress = this.tower.progress; if (this.started) this.tower.begin(); return; }
    const c = city(this.rnd, T, this.z0); this.walls = c.walls; this.lights = c.sparks; this.jails = c.cages; this.end = c.end; this.mood('far');
  }
  private mood(m: Dragon['mood']) { this.d.mood = m; this.d.since = this.time; }

  // ───────────── chapter 1: the chase
  private many() { const t = this.waited, cut = CHAINS - this.chains.filter(c => c.hp).length; return t > PATIENCE.last ? 0 : t > PATIENCE.less || this.misses > 1 ? 1 : cut > 2 ? 3 : 2; }
  private get waited() { return this.time - this.began + Math.min(2, this.again) * PATIENCE.retry; }
  private chase(dt: number) {
    const H = this.T.HOT, h = this.hot, left = this.chains.filter(c => c.hp).length; this.sore = Math.max(0, this.sore - 0.5 * dt);
    this.progress = Math.max(this.progress, clamp((CHAINS - left + (h ? 0.6 : 0.3 * (1 - this.acts / 3))) / CHAINS));
    if (this.d.mood === 'hurt' && this.time - this.d.since > DRAGON.daze) this.mood(left === 1 ? 'rage' : this.act ? 'act' : 'flee');
    if (h) {
      h.left -= dt; this.chains[h.id].hot = clamp(h.left / h.len); if (h.left > 0 || this.shots.some(s => s.mine && s.to?.kind === 'chain')) return;
      this.chains[h.id].hot = 0; this.hot = null; this.misses++; this.acts = this.many(); this.next = this.time + H.after * 0.6; this.dazed = false;
      // Nobody has to strike for ever: at last it melts by itself.
      if (this.waited > PATIENCE.alone) { this.chains[h.id].hp = 1; this.cut(this.chains[h.id], false); } return;
    }
    if (this.act) { this.acting(dt); return; }
    if (this.time < this.next) return;
    if (this.acts > 0) { this.acts--; this.attack(); } else this.heat();
  }
  private heat() {
    const all = this.chains.filter(c => c.hp), c = all.find(q => q.hp === 1) ?? all[0], H = this.T.HOT, len = this.waited > PATIENCE.alone ? PATIENCE.melt : Math.min(H.most, H.len + H.more * this.misses); this.hot = { id: c.id, left: len, len }; c.hot = 1; this.emit({ type: 'hot', id: c.id, seconds: len }); this.say('hot'); this.mood(all.length === 1 ? 'rage' : 'flee');
    // Something to follow while he breathes; nothing burns before its end.
    const v = this.T.speed[1], from = 2.7, s: Side = this.f.x > 0 ? -1 : 1, x0 = this.f.x, far = Math.min(3.8, this.T.ask.x * 0.6), n = 8, long = 1.4;
    for (let i = 0; i < n; i++) { const k = i / (n - 1); this.lights.push({ x: clamp(x0 + s * far * ease(k) , -7, 7), y: Math.sin(k * Math.PI) * -0.8, z: this.f.z + v * (from + long * k) }); }
    if (this.mates.filter(m => m.state !== 'lost').length < MATE.again) this.jails.push({ x: clamp(x0 + s * far, -7, 7), y: 1.9, z: this.f.z + v * (from + long + 0.35) });
    this.next = this.time + from + long - this.T.BEAM.warn * 0.85;
  }
  private attack(again = 0) {
    if (!this.deck.length) this.deck = shuffle(['beam', 'balls', 'topple', 'beam', 'balls', 'topple'], this.rnd); let i = this.deck.findIndex(a => a !== this.lastAct); if (i < 0) { this.deck.push(this.lastAct === 'balls' ? 'beam' : 'balls'); i = this.deck.length - 1; }
    const what = again ? 'beam' : this.deck.splice(i, 1)[0]; this.lastAct = what; this.mood('act'); const T = this.T, f = this.f, cut = CHAINS - this.chains.filter(c => c.hp).length;
    if (what === 'beam') {
      if (!this.shapes.length) this.shapes = shuffle([0, 90, 48, 132], this.rnd); const degrees = this.shapes.pop()!, B = T.BEAM, s: Side = f.x > 0 ? -1 : 1; let y = f.y, vx = 0, vy = 0, away: Hint = s > 0 ? 'left' : 'right';
      if (!degrees) { if (f.y < -2) { y = -3.3; away = 'up'; } else { y = clamp(f.y + 0.5, 0, 1.2); vy = 0.4; away = 'down'; } } else vx = -s * this.T.sweep * (degrees === 90 ? 1 : 0.5) * (this.rnd() < 0.7 ? 1 : 0);
      this.beam = { x: f.x, y, degrees, fierce: this.bold === 2, half: B.half + (this.bold === 2 ? BOLD.wider : this.bold ? BOLD.wide : 0), k: 0, live: false, t: 0, warn: again ? B.again : B.warn, vx, vy, hit: false, away }; this.act = { what, t: 0, left: 0, n: again }; this.emit({ type: 'warn', act: 'beam', seconds: again ? B.again : B.warn });
    } else if (what === 'balls') { const n = Math.min(T.BALLS.most, 2 + (this.calm > BOLD.twice ? cut : Math.min(cut, 1))); this.act = { what, t: 0, left: n, n: 0 }; this.emit({ type: 'warn', act: 'balls', seconds: T.BALLS.warn + T.BALLS.fly }); }
    else {
      const P = T.TOPPLE, z = f.z + P.warn * T.speed[1] + 2.4, w = Math.abs(f.x) < 2 || this.rnd() < 0.7; this.act = { what, t: 0, left: 0, n: 0 }; let b: Block, gx: number, gy = 0;
      if (w) { const s: Side = f.x > 0 ? 1 : -1, edge = clamp(f.x - s * 2.2, -2.2, 2.2), across = (e: number, q: Side, z: number) => { const hx = (WIDE + 4 - q * e) / 2; return block('falling', e + q * hx, (TALL + FOOT) / 2, z, hx, (TALL - FOOT) / 2, 2.4, this.rnd()); }; b = across(edge, s, z); gx = edge - s * 3;
        // Later: another one behind it, from the other side.
        if (cut >= T.twice && this.calm > BOLD.twice) { const e = edge + s * 1.6, z2 = z + P.second * T.speed[1], c = this.add(across(e, -s as Side, z2)); c.t0 = this.time + 0.35 + P.second * 0.6; c.len = P.fall; for (let i = 0; i < 4; i++) this.sparks.push({ id: ++this.ids, x: e + s * 2, y: 0, z: z2 + (i - 1) * 2.6, got: 0 }); this.stats.sparksOf += 4; } }
      else { const s: Side = f.x > 0 ? 1 : -1; b = block('falling', s * 0.5, 0.9, z, WIDE + 3, 1.7, 2.4, this.rnd()); gx = f.x * 0.7; gy = -3.4; }
      const a = this.add(b); a.t0 = this.time + 0.35; a.len = P.fall; for (let i = 0; i < 5; i++) this.sparks.push({ id: ++this.ids, x: gx, y: gy, z: z + (i - 2) * 2.6, got: 0 }); this.stats.sparksOf += 5; this.emit({ type: 'warn', act: 'topple', seconds: P.warn });
    }
  }
  /** Seconds of this chapter without a hit. */
  private get calm() { return this.time - Math.max(this.hurtAt, this.began); }
  /** 0..2: how well he fares, with keys. */
  private get bold() { const calm = this.calm; return this.body ? 0 : calm > BOLD.long ? 2 : calm > BOLD.after ? 1 : 0; }
  /** How many more jets come after the first. */
  private row_(cut: number) { const calm = this.calm; return cut < this.T.twice || calm < BOLD.twice ? 0 : 1 + this.T.more.filter(s => calm > s).length; }
  private acting(dt: number) {
    const a = this.act!, T = this.T, d = this.d; a.t += dt;
    if (a.what === 'beam') { const B = T.BEAM; d.k = clamp(a.t / (B.warn + B.live)); if (!this.beam) { const cut = CHAINS - this.chains.filter(c => c.hp).length; if (a.n < this.row_(cut) && !this.dazed && this.waited < PATIENCE.less) this.attack(a.n + 1); else this.done(B.after); } }
    else if (a.what === 'balls') {
      const B = T.BALLS, every = B.every * (this.bold ? BOLD.balls : 1), total = B.warn + (a.left + a.n - 1) * every; d.k = clamp(a.t / total);
      if (a.left && a.t >= B.warn + a.n * every) { if (!a.n) this.emit({ type: 'act', act: 'balls' }); a.left--; a.n++; const b = this.f; this.balls.push({ id: ++this.ids, x: d.x, y: d.y - 0.6, z: d.z - 2, back: false, since: this.time, rel: DRAGON.ahead - 2, tx: b.x, ty: b.y, len: B.fly, judged: false }); }
      if (!a.left && !this.balls.some(b => !b.back && b.rel > 0)) this.done(0.35);
    } else { const w = this.blocks.find(b => b.kind === 'falling' && !b.passed); d.k = clamp(a.t / T.TOPPLE.warn); if (w && a.n === 0 && w.tip >= 0.99) { a.n = 1; this.emit({ type: 'act', act: 'topple' }); } if (!w) this.done(0.1); }
  }
  private done(rest: number) { this.act = null; this.next = Math.max(this.time, this.time + rest); if (this.d.mood === 'act') this.mood('flee'); }
  private jet(dt: number) {
    const b = this.beam, B = this.T.BEAM; if (!b) return; b.t += dt; b.k = clamp(b.t / b.warn);
    if (!b.live && b.k >= 1) { b.live = true; this.emit({ type: 'act', act: 'beam' }); }
    if (!b.live) return; b.x += b.vx * dt; b.y += b.vy * dt; const r = b.degrees * RAD, f = this.f, far = Math.abs((f.x - b.x) * Math.sin(r) + (f.y - b.y) * Math.cos(r));
    if (far < b.half + 0.3 && !b.hit && this.time >= this.safeUntil) { b.hit = true; this.touch('beam', 0, b.degrees === 0 && b.y < 0, b.degrees === 0 && b.y >= 0, b.fierce); }
    if (b.t >= b.warn + B.live) { if (!b.hit) this.emit({ type: 'evade', act: 'beam' }); this.beam = null; }
  }
  private fires(dt: number) {
    const f = this.f;
    for (const b of this.balls) {
      if (b.back) { b.rel += BALL.back * dt; const k = clamp(dt * BALL.back / Math.max(1, this.d.z - f.z - b.rel)); b.x += (this.d.x - b.x) * k; b.y += (this.d.y - b.y) * k; b.z = f.z + b.rel; if (b.z >= this.d.z) { b.judged = true; b.rel = -99; if (this.chapter === 1 && !this.scene) this.ache(DRAGON.ball, 'ball', this.d); } continue; }
      const v = (DRAGON.ahead - 2) / b.len, left = b.rel / v; if (left > BALL.blind) { b.tx = towards(b.tx, f.x, BALL.homing * dt); b.ty = towards(b.ty, f.y, BALL.homing * dt); }
      if (left > 0) { const k = Math.min(1, dt / Math.max(left, dt)); b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k; } b.rel -= v * dt; b.z = f.z + b.rel;
      if (b.rel <= 0 && !b.judged) { b.judged = true; if (Math.hypot(b.x - f.x, b.y - f.y) < BALL.hit) { if (f.shield) b.rel = -99; else this.touch('ball', b.id, false, true); } }
    }
    drop(this.balls, b => b.rel < -6);
  }

  // ───────────── chapter 2: the tower
  private shaft(late: boolean) {
    const T = this.T; return new Tower({ T, body: this.body, again: this.again, rnd: this.rnd, f: this.f, d: this.d, sun: this.sun, emit: e => this.emit(e), say: l => this.say(l), mood: m => this.mood(m),
      add: b => { let i = this.walls.length; while (i && this.walls[i - 1].z > b.z) i--; this.walls.splice(i, 0, b); }, light: (x, y, z) => { if (this.time - this.began > 0.1 && z < this.f.z + 2.55 * T.speed[2]) return; let i = this.lights.length; while (i && this.lights[i - 1].z > z) i--; this.lights.splice(i, 0, { x, y, z }); }, cage: (x, y, z) => { this.jails.push({ x, y, z }); },
      touch: (id, under) => this.touch('block', id, false, under), bump: () => { this.stats.bumps++; }, friend: most => { if (this.mates.filter(m => m.state !== 'lost').length < most) this.recruit({ x: this.f.x > 0 ? -8 : 8, y: 4, z: this.f.z + 6, skin: this.rnd() < 0.5 ? 0 : 1 }); }, surge: k => { this.surge = this.kick = k; this.gain(CAGE.gain * k); },
      jet: (degrees, warn) => { const f = this.f, s: Side = f.x > 0 ? -1 : 1; this.beam = { x: f.x, y: f.y, degrees, half: T.BEAM.half, k: 0, live: false, t: 0, warn, vx: -s * 1.2, vy: 0, hit: false, away: s > 0 ? 'left' : 'right' }; this.emit({ type: 'warn', act: 'beam', seconds: warn }); }, burning: () => !!this.beam,
      slow: (pace, ms) => { this.slow = { pace, until: this.real + ms }; } }, this.f.z, late);
  }
  private plunge(dt: number) {
    const f = this.f, T = this.T, w = this.tower!; w.step(dt); this.progress = Math.max(this.progress, w.progress); if (!w.final) return;
    if (Number.isNaN(this.finalAt)) { this.finalAt = this.time; this.say('raise'); }
    if ((f.raise && this.time - this.finalAt > 0.2) || this.time - this.finalAt > FALL.wait) {
      this.caughtAt = this.sun.z - f.z; this.sun.state = 'caught'; this.say('caught'); this.emit({ type: 'splash' }); this.emit({ type: 'stretch', name: 'rise' }); w.stretch = 'rise'; this.mood('gone');
      // Up again with the sun: lights on both sides of the way, nothing to fear.
      const v = T.speed[2]; this.lights = Array.from({ length: 18 }, (_, i) => ({ x: 5 * Math.sin(i * 0.42), y: 0.6 * Math.cos(i * 0.42), z: f.z + v * (2.6 + 0.17 * i) }));
      this.play('caught', SCENE.caught);
      for (let n = this.mates.filter(m => m.state !== 'lost').length; n < FLOCK; n++) this.recruit({ x: n % 2 ? 8 : -8, y: 3, z: f.z + 5, skin: n % 2 ? 1 : 0 });
    }
  }

  // ───────────── where the dragon, the sun and the chains are
  private place(dt: number) {
    const f = this.f, d = this.d, s = this.sun, t = this.time, sc = this.scene, k = 1 - Math.exp(-dt * 3), falling = this.chapter === 2 || sc?.what === 'netbreak' || sc?.what === 'caught';
    if (!this.tower || sc) { d.act = this.act?.what ?? null; if (!this.act) d.k = 0; }
    if (!falling) {
      this.away += ((this.chapter ? DRAGON.ahead : DRAGON.far) - this.away) * (dt ? 1 - Math.exp(-dt * 1.8) : this.chapter ? 0 : 1); if (this.chapter === 1) this.away = Math.max(DRAGON.ahead, this.away - dt * 3);
      const x = this.chapter ? 3 * Math.sin(t * 0.55) : 9 * Math.sin(t * 0.25), y = (this.chapter ? DRAGON.y : 8) + 0.5 * Math.sin(t * 1.4); d.x += (x - d.x) * (dt ? k : 1); d.y += (y - d.y) * (dt ? k : 1); d.z = f.z + this.away;
      s.x = d.x; s.y = d.y - (DRAGON.y - DRAGON.sunY); s.z = d.z - 1;
    } else {
      const k1 = dt ? k * 0.6 : 1; if (this.tower && !sc && s.state !== 'caught') { this.tower.place(dt || 1); return; }
      if (s.state === 'caught') { const e = ease((sc?.t ?? 1) / 0.8); s.z = f.z + lerp(this.caughtAt, 1.2, e); s.x += (f.x - s.x) * k; s.y += (f.y + 2 - s.y) * k; } else { if (s.state === 'held' && sc) s.state = 'falling'; s.z = f.z + lerp(DRAGON.ahead, this.T.TOWER.lead * this.T.speed[2], ease((sc?.t ?? 0) / (sc?.len ?? 1))); s.x += (0 - s.x) * k1; s.y += (0 - s.y) * k1; }
      if (sc?.what === 'caught') return; d.x += (-d.side * 17 - d.x) * k1; d.y += (5 - d.y) * k1; d.z += f.speed * dt; d.z += (f.z + 22 - d.z) * k1 * 1.6;
    }
    const X4 = [-2.3, 2.3, -1.7, 1.7], Y4 = [1.5, 1.5, -1.5, -1.5]; for (const c of this.chains) { c.x = s.x + X4[c.id]; c.y = s.y + Y4[c.id]; c.z = s.z - 1.2; }
  }

  // ───────────── what the player is told
  private hint(): Hint {
    const f = this.f; if (this.scene || this.state !== 'play') { this.hintKey = ''; return null; }
    const show = (key: string, kind: string, most: number, h: Hint): Hint => { if (this.hintKey !== key) { if ((this.shown[kind] ?? 0) >= most) return null; this.shown[kind] = (this.shown[kind] ?? 0) + 1; this.hintKey = key; } return h; };
    if (!Number.isNaN(this.finalAt)) return 'raise';
    const b = this.beam; if (b) { const r = b.degrees * RAD; if (Math.abs((f.x - b.x) * Math.sin(r) + (f.y - b.y) * Math.cos(r)) < b.half + 0.7) return show('beam', 'beam', 1e9, b.away); return null; }
    const told = this.tower?.told(); if (told) return show(told.key, told.kind, told.most, told.hint);
    const ahead = f.speed * (this.body ? 2 : 1.3);
    for (const w of this.blocks) {
      if (w.kind === 'arch' || w.kind === 'rubble' || ofTower(w) || w.done || w.z - w.hz < f.z || w.z - w.hz - f.z > (w.kind === 'falling' ? ahead * 1.5 : ahead) || Math.abs(f.x - w.x) > w.hx + 0.6 || Math.abs(f.y - w.y) > w.hy + 0.5) continue;
      const l = w.x + w.hx + 1.1 - f.x, r = f.x - w.x + w.hx + 1.1, okL = w.x + w.hx + 1.1 < X, okR = w.x - w.hx - 1.1 > -X; if (!okL && !okR) return show('w' + w.id, w.kind, 3, w.y - w.hy > -3 ? 'down' : 'up'); return show('w' + w.id, w.kind, 3, okL && (!okR || l < r) ? 'left' : 'right');
    }
    if (this.hot && this.hot.len - this.hot.left > 0.35) return show('hot' + this.stats.chains + this.misses, 'hot', this.misses ? 1e9 : 2, 'slash');
    if (this.balls.some(q => !q.back && q.rel > 0 && q.rel < 24)) return show('ball' + this.next, 'ball', 2, 'slash');
    const a = this.aim(); if (a?.kind === 'cage' && a.z - f.z < CAGE.range * 0.8) return show('c' + a.id, 'cage', this.stats.freed ? 1 : 3, 'slash');
    if (this.light >= 1 && this.time - this.readyAt > 1.5) return 'raise';
    return null;
  }
  private write() {
    const v = this.view; v.now = this.now; v.time = this.time; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null; v.chapter = this.chapter; v.progress = this.progress; v.scene = this.scene ? clamp(this.scene.t / this.scene.len) : this.state === 'won' ? 1 : 0;
    v.beam = this.beam; v.light = this.light; v.aim = this.state === 'play' ? this.aim() : null; v.hint = this.hint(); v.gulp = this.tower?.gulp ?? null; v.stretch = this.tower?.stretch; v.bottom = this.tower?.bottom;
  }
  private say(id: Line) { if (this.said.has(id)) return; this.said.add(id); this.emit({ type: 'say', text: LINES[id], ms: SAY_MS }); }
  private emit(e: FlightEvent) { this.events.push(e); }
}
function drop<T>(a: T[], gone: (o: T) => boolean) { let n = 0; for (let i = 0; i < a.length; i++) if (!gone(a[i])) { if (n !== i) a[n] = a[i]; n++; } a.length = n; }
function shuffle<T>(a: T[], rnd: () => number): T[] { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
