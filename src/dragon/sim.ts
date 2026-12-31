/**
 * The ball game with the dragon (docs/DRAGON.md). Pure and deterministic: no DOM, no clock; chance comes from the seed.
 * push() every sample, tick(now) once per picture, read `view` (ONE object, written again and again), drain() the events.
 * Three clocks: `now` (epoch), `real` = now without the pauses (moves against dangers are judged by it), `time` = seconds of the game, bent by `pace` (suns are judged by it).
 *
 * The course: enter -> (before: dangers -> rally: serve, blows -> final -> struck -> open | laugh) again and again -> next phase … -> great -> launch.
 */
import type { PartRules } from '../comun/part-game.ts';
import { clamp, random } from '../comun/util.ts';
import { ARC, BODY, COAL_R, FEEL, FIRE, GREAT, HERO, HINT_TIMES, INPUT, KEYS, LANE, LINES, MERCY, OPEN, PLACE, PLAN, SAY, STAGE, STEP_MS, SUNS, WAY, type Beat, type Rally } from './tuning.ts';
import { ANSWER, type Answer, type Danger, type DangerView, type DragonAct, type HeroView, type Intent, type Kind, type SunEvent, type SunGameView, type SunState, type SunStats, type SunView } from './types.ts';

type Phase = 0 | 1 | 2;
type Side = -1 | 1;
type Lane = -1 | 0 | 1;
type Stage = 'enter' | 'before' | 'rally' | 'laugh' | 'final' | 'struck' | 'open' | 'breath' | 'great' | 'launch';
interface P { x: number; y: number; z: number }
/** `u` = share of the flight: it follows `touch` even when that is moved away, so nothing ever jumps. */
interface Ball { id: number; state: SunState; t: number; len: number; u: number; touch: number; /** it leaves the dragon */ leave: number; lob: boolean; hits: number; at: P; from: P; aim: number; /** a blow is on its way to it: when they meet */ meet: number; perfect: boolean; /** when the word was shown */ told: number; /** the first of twins: goes home and stays there */ solo: boolean; dir: Side }
interface Thing { id: number; kind: Danger; state: 'wait' | DangerView['state']; start: number; come: number; touch: number; way: number; u: number; t: number; len: number; at: P; lane: Lane; from: Side; evaded: boolean | null; /** real ms of the touch / of the word */ hit: number; told: number; settled: boolean }
const NEVER = -1e9, KINDS: readonly Danger[] = ['coal', 'wave', 'tail', 'fire'];
/** The blade needs so long; a blow that waits for the sun meets it a little before its best point. Lengths as the hero's model knows them (RIPOSTES.return). */
const SWING = { least: 0.12, before: 0.06, land: 0.14, len: 0.36, plain: 0.3, wait: 0.12 };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ALL = SUNS.need.reduce((a, b) => a + b, 0);

export class SunGame implements PartRules<SunGameView, SunEvent> {
  readonly view: SunGameView;
  private readonly n: typeof KEYS; private readonly body: boolean; private readonly rnd: () => number;
  private readonly stats: SunStats = { seconds: 0, returns: 0, perfect: 0, best: 0, evaded: 0, missed: 0, heartsLost: 0, retries: 0 };
  private events: SunEvent[] = [];
  // clocks
  private now = 0; private real = 0; private time = 0; private skew = 0; private started = false; private state: 'play' | 'lost' | 'won' = 'play'; private steps = 0; private readonly past = new Float64Array(256);
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null; private resumedAt = NEVER; private bad = NaN; private good = NaN; private lastT = -Infinity;
  private pace = 1; private stopUntil = 0; private slows = [{ pace: 1, until: 0 }, { pace: 1, until: 0 }, { pace: 1, until: 0 }];
  // course
  private phase: Phase; private stage: Stage = 'enter'; private stageAt = 0; private nextAt = Infinity; private index = 0; private short = 0; private slower = 0; private missedLast = false; private wounded = false; private got = 0;
  private plan: Rally = { before: [], beats: [''] }; private n0 = 0; private streak = 0; private last: Danger | null = null; private ids = 0;
  private balls: Ball[] = []; private things: Thing[] = []; private openUntil = 0; private hits = 0; private hitAt = NEVER; private lands: number[] = []; private opened = 0;
  private lift = 0; private ready = false; private auto = false; private batAt = NEVER; private batDir: Side = 1; private laughAt = NEVER; private hurtAt = NEVER; private power = 0;
  // what the player knows
  private known = new Map<Kind, number>(); private met = new Set<Danger>(); private sore = new Set<Kind>(); private saidAt = NEVER; private said = new Set<string>();
  // the hero
  private x = 0; private y = 0; private z = 0; private lean = 0; private hearts: number = HERO.hearts; private safeUntil = 0; private mode: 'play' | 'down' | 'won' = 'play'; private modeT = 0; private hurtT = 99;
  private move: Lane = 0; private lane: Lane = 0; private lanes: { t: number; lane: Lane }[] = [{ t: NEVER, lane: 0 }]; private dash = { dir: 1 as Side, began: NEVER, start: NEVER, t: 99 };
  private jump = { began: NEVER, t: 99, up: false }; private duck = { want: false, on: false, from: NEVER, to: NEVER, let: 0, t: 0 }; private shield = { want: false, on: false, from: NEVER, to: NEVER, let: 0, t: 0, lock: 0 };
  private raise = { up: false, t: 0 }; private want = { on: false, at: 0, when: 0, degrees: 0 };
  private swing: { t: number; len: number; /** > 0: seconds until it meets a sun */ wait: number; ball: boolean; degrees: number } | null = null; private degrees = -90;

  constructor(o: { seed: number; phase?: Phase; /** the slower tempo for somebody who plays with his body */ body?: boolean }) {
    this.body = !!o.body; this.n = this.body ? BODY : KEYS; this.rnd = random(o.seed * 2654435 + 29); this.phase = o.phase ?? 0;
    const hero: HeroView = { x: 0, y: 0, z: 0, yaw: Math.PI, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: -90, hearts: HERO.hearts, maxHearts: HERO.hearts, safe: false, lean: 0 };
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, phase: this.phase, hero, dragon: { ...PLACE.dragon, act: 'enter', since: 0, k: 0, doing: null, dir: 1, hurt: { since: 1e9, power: 0 } }, suns: [], dangers: [], rally: null, got: 0, need: 0, freed: 0, all: ALL, open: null, great: null, hint: null, sword: null, stats: this.stats };
    this.write();
  }
  start(now: number) { if (this.started) return; this.started = true; this.now = this.resumedAt = this.real = now; this.enter(); this.say('start', true); this.write(); }
  drain() { const e = this.events; this.events = []; return e; }

  // ───────────── input
  push(i: Intent) {
    if (!this.started || i.t <= this.lastT) return;
    this.lastT = i.t; this.view.sword = i.sword; this.watch(i);
    if (this.paused || i.t < this.resumedAt) return;
    this.apply(i.trouble ? { ...i, dash: null, jump: null, slash: null } : i, i.t - this.skew);
  }
  private watch(i: Intent) {
    if (i.trouble) { this.good = NaN; if (Number.isNaN(this.bad)) this.bad = i.t; else if (i.t - this.bad > INPUT.badMs && !this.paused) this.halt(Math.max(this.now, i.t), i.trouble); }
    else { this.bad = NaN; if (Number.isNaN(this.good)) this.good = i.t; if (this.paused && this.paused.why !== 'user' && i.t - this.good >= INPUT.goodMs) this.resume(Math.max(this.now, i.t)); }
  }
  pause(now: number, why: 'user') { this.halt(now, why); }
  private halt(now: number, why: 'missing' | 'close' | 'user') {
    if (this.paused) { if (why === 'user') this.paused.why = why; this.write(); return; }
    if (!this.started || this.state !== 'play') return;
    this.advance(now); if (this.state !== 'play') { this.write(); return; } this.paused = { at: this.now, why }; this.emit({ type: 'pause' }); this.write();
  }
  resume(now: number) {
    if (!this.paused) return;
    now = Math.max(now, this.paused.at); this.skew += now - this.paused.at; this.now = this.resumedAt = now; this.paused = null; this.bad = this.good = NaN;
    this.want.on = this.raise.up = this.duck.want = this.shield.want = false; this.move = 0; this.duck.let = this.shield.let = this.real; this.safeUntil = Math.max(this.safeUntil, this.real + INPUT.peace * 1000);
    // Nothing that was on its way hits somebody who has just come back: it is thrown again from the beginning.
    if (this.stage === 'before') { const rest = this.things.filter(d => !d.settled).map(d => d.kind); this.clear(); this.line(rest); }
    else if (this.stage === 'rally') { this.clear(); this.serve(); }
    else if (this.stage === 'open') this.openUntil = Math.max(this.openUntil, this.time + 1.2);
    this.emit({ type: 'resume' }); this.write();
  }
  /** The same phase again; most of the suns stay free, and it stays as slow as it has become. */
  retry(now: number) {
    if (this.state !== 'lost') return;
    this.advance(now); this.now = this.resumedAt = Math.max(this.now, now); this.state = 'play'; this.mode = 'play'; this.stats.retries++; this.hearts = HERO.hearts; this.got = Math.floor(this.got * SUNS.keep); this.index = Math.max(0, this.index - 1); this.missedLast = false; this.hurtT = 99; this.safeUntil = 0; this.want.on = false; this.swing = null;
    this.emit({ type: 'retry' }); this.enter(); this.write();
  }
  private apply(i: Intent, t: number) {
    const d = this.duck, s = this.shield, r = this.raise, keep = this.n.keepMs; this.lean = i.lean; this.move = i.move;
    if (this.mode !== 'play') return;
    // One lost picture is not a new move: it goes on from where it began.
    if (i.duck !== d.want) { d.want = i.duck; if (!i.duck) d.let = t; else if (!d.on) { if (t - d.to > keep) d.from = t - (this.body ? INPUT.duckAgoMs : 0); d.on = true; d.t = 0; d.to = Infinity; this.quit(); this.emit({ type: 'duck' }); } }
    if (i.shield !== s.want) { s.want = i.shield; if (!i.shield) s.let = t; else if (!s.on && s.lock <= 0) this.cover(t); }
    if (i.dash) {
      this.lane = clamp(this.lane + i.dash.dir, -1, 1) as Lane; this.note(t - i.dash.ago); this.dash = { dir: i.dash.dir, began: t - i.dash.ago, start: t, t: 0 }; this.quit(); this.emit({ type: 'dash', dir: i.dash.dir });
    }
    if (i.jump && !this.jump.up) { this.jump = { began: t - i.jump.ago, t: 0, up: true }; this.quit(); this.emit({ type: 'jump' }); }
    if (i.raise !== r.up) { r.up = i.raise; r.t = 0; if (i.raise) this.emit({ type: 'raise' }); }
    if (i.slash) { this.want = { on: true, at: this.real, when: t - i.slash.ago, degrees: i.slash.degrees }; this.strike(); }
  }
  private cover(t: number) { const s = this.shield; if (t - s.to > this.n.keepMs) s.from = t - (this.body ? INPUT.shieldAgoMs : 0); s.on = true; s.to = Infinity; s.t = 0; this.quit(); this.emit({ type: 'shield', on: true }); }
  private lower(t: number) { const s = this.shield; if (!s.on) return; s.on = false; s.to = t; this.emit({ type: 'shield', on: false }); }
  /** A move ends a blow at the air, never one that is on its way to a sun. */
  private quit() { if (this.swing && !this.swing.ball) this.swing = null; }
  private note(t: number) { this.lanes.push({ t: Math.max(t, this.lanes.at(-1)!.t), lane: this.lane }); if (this.lanes.length > 12) this.lanes.shift(); }
  /** Game seconds at a real moment, bent by the slow motion in between. */
  private when(real: number) { const back = Math.round((this.real - real) / STEP_MS); return back <= 0 ? this.time - back * STEP_MS / 1000 : back < Math.min(256, this.steps) ? this.past[(this.steps - back) & 255] : this.time - back * STEP_MS / 1000; }

  // ───────────── striking
  private strike() {
    const q = this.want; if (!q.on || this.mode !== 'play') return;
    if (this.stage === 'great') { q.on = false; this.swat(q.degrees); if (this.ready || this.time - this.stageAt > GREAT.help[1]) this.launch(); return; }
    if (this.stage === 'open' || this.stage === 'struck' || this.stage === 'final') {
      if (this.stage === 'open' && this.when(q.when) <= this.openUntil && this.hits + this.lands.length < OPEN.most) { if (this.time - this.hitAt < OPEN.every) return; q.on = false; this.hitAt = this.time; this.swat(q.degrees); this.lands.push(this.time + OPEN.landMs / 1000); }
      else if (this.real - q.at > INPUT.bufferMs) { q.on = false; this.swat(q.degrees); }
      return;
    }
    q.on = false; const w = this.when(q.when), S = this.n.strike, open = this.balls.filter(b => b.state === 'in' && b.meet === Infinity).sort((a, b) => a.touch - b.touch);
    const b = open.find(o => w <= o.touch + S.late && (w >= o.touch - S.early || w >= o.told));
    if (!b) { if (!this.shield.on && !this.swing?.ball) this.swat(q.degrees); return; }
    b.meet = Math.max(w + SWING.least, b.touch - SWING.before, this.time); b.perfect = Math.abs(w - b.touch) <= S.perfect;
    this.lower(this.real); this.degrees = q.degrees; this.swing = { t: 0, len: SWING.len, wait: b.meet - this.time, ball: true, degrees: q.degrees }; this.emit({ type: 'slash', degrees: q.degrees });
  }
  private swat(degrees: number) { this.degrees = degrees; this.swing = { t: 0, len: SWING.plain, wait: 0, ball: false, degrees }; this.emit({ type: 'slash', degrees }); }
  private returned(b: Ball) {
    const of = this.plan.beats.length, mate = this.balls.some(o => o !== b && (o.state === 'in' || o.state === 'serve')); this.right('sun'); this.stats.returns++; b.hits++; this.stop(FEEL.returnStopMs);
    if (b.perfect) { this.stats.perfect++; this.slow(FEEL.perfect); this.gift(); this.say('perfect'); }
    b.from = { ...b.at }; b.t = 0; b.meet = Infinity; b.told = Infinity;
    if (mate) { b.state = 'out'; b.len = this.n.out; b.solo = true; this.emit({ type: 'return', id: b.id, perfect: b.perfect, n: this.n0, last: false }); return; }
    this.n0++; this.stats.best = Math.max(this.stats.best, ++this.streak);
    const last = this.n0 >= of; this.emit({ type: 'return', id: b.id, perfect: b.perfect, n: this.n0, last });
    if (last) { b.state = 'final'; b.len = STAGE.final; this.go('final'); } else { b.state = 'out'; b.len = this.n.out; this.beat(b, this.n.out); }
  }
  private launch() { if (this.stage !== 'great') return; this.lift = 1; this.ready = true; if (!this.swing) this.swat(this.degrees); this.slow(FEEL.launch); this.emit({ type: 'launch' }); this.go('launch', STAGE.launch); }

  // ───────────── the course
  private go(stage: Stage, len = Infinity) { this.stage = stage; this.stageAt = this.time; this.nextAt = this.time + len; }
  private clear() { this.balls.length = this.things.length = 0; }
  private enter() { this.clear(); this.go('enter', STAGE.enter); this.emit({ type: 'phase', index: this.phase }); }
  /** Times are longer after misses and wounds. */
  private get m() { return 1 + this.slower; }
  private harder() { this.slower = Math.min(MERCY.most, this.slower + MERCY.more); }
  private next() {
    const s = this.stage;
    if (s === 'enter' || s === 'breath' || s === 'laugh') this.rally();
    else if (s === 'struck') { this.go('open'); this.openUntil = this.time + this.n.open; this.hits = 0; this.lands.length = 0; this.opened++; this.emit({ type: 'open', seconds: this.n.open }); this.say('dizzy'); }
    else if (s === 'launch') { this.state = 'won'; this.mode = 'won'; this.modeT = 0; this.nextAt = Infinity; this.say('friend', true); this.emit({ type: 'won' }); }
    else this.nextAt = Infinity;
  }
  private rally() {
    const list = PLAN[this.phase], i = this.index++, more = i - list.length, base = list[more < 0 ? i : list.length - 2 + (more & 1)], beats = [...base.beats]; let before = [...base.before];
    if (more >= 0) { const other = <T extends Beat>(k: T): T => (k === '' || k === 'twin' || this.rnd() < 0.4 ? k : this.pick() as T); before = before.map(other); beats.forEach((b, n) => { beats[n] = other(b); }); }
    beats.length = Math.max(1, beats.length - this.short); 
    // After a lost rally one danger at most; after a lost one that also cost a heart only the ball.
    if (this.missedLast) before.length = this.wounded ? 0 : Math.min(1, before.length); this.wounded = false;
    this.plan = { before, beats }; this.n0 = this.streak = 0; this.go('before'); this.line(before);
  }
  private pick(): Danger { const all = KINDS.filter(k => k !== this.last && (this.phase > 0 || k === 'coal' || k === 'wave')); return all[Math.floor(this.rnd() * all.length)]; }
  /** Dangers one after another: the next is prepared as soon as the one before is on its way. */
  private line(kinds: readonly Danger[]) {
    let from = this.time, touch = -Infinity, burn = 0;
    for (const k of kinds) { const d = this.danger(k, from, 0, touch + burn + this.n.between * this.m); from = d.come; touch = d.touch; burn = d.kind === 'fire' ? FIRE.burn : 0; }
  }
  private danger(kind: Danger, start: number, len: number, least = -Infinity): Thing {
    // For a body never two jumps or two squats in a row.
    if (this.body && kind === this.last && (kind === 'wave' || kind === 'tail')) kind = 'coal';
    const W = this.n.warn, first = !this.met.has(kind); this.met.add(kind); this.last = kind;
    const usual = first ? W[0] : this.known.get(kind) ? lerp(W[1], W[2], this.phase / 2) : W[1]; if (first || !len) len = Math.max(len, usual * this.m);
    const touch = Math.max(start + len, least), way = len * WAY[kind], d: Thing = { id: ++this.ids, kind, state: 'wait', start: touch - len, come: touch - way, touch, way, u: 0, t: 0, len: len - way, at: { x: 0, y: 0, z: 0 }, lane: 0, from: this.rnd() < 0.5 ? -1 : 1, evaded: null, hit: Infinity, told: Infinity, settled: false };
    this.things.push(d); return d;
  }
  private ball(): Ball { const b: Ball = { id: ++this.ids, state: 'serve', t: 0, len: this.n.serve, u: 0, touch: Infinity, leave: Infinity, lob: false, hits: 0, at: { ...PLACE.mouth }, from: { ...PLACE.mouth }, aim: this.x, meet: Infinity, perfect: false, told: Infinity, solo: false, dir: this.batDir }; this.balls.push(b); this.emit({ type: 'serve', id: b.id }); return b; }
  private serve() { this.go('rally'); const b = this.ball(); b.len = this.n.serve * (this.index < 2 ? this.m : 1); this.beat(b, b.len); }
  /** What happens until the next blow: when the sun leaves the dragon and touches, and what else he throws. */
  private beat(b: Ball, wait: number) {
    const n = this.n, k = this.plan.beats[this.n0], of = this.plan.beats.length, heat = clamp(this.phase * 0.3 + 0.4 * this.n0 / Math.max(1, of - 1)), fly = lerp(n.fly[0], n.fly[1], heat) * this.m;
    b.leave = this.time + wait; b.lob = k !== '' && k !== 'twin'; b.touch = b.leave + fly;
    if (k === '' || k === 'twin') return;
    const d = this.danger(k, this.time, n.toDanger * this.m); b.touch = Math.max(b.touch, d.touch + n.toSun * this.m + (d.kind === 'fire' ? 0.35 : 0));
  }
  private leaves(b: Ball) {
    const served = b.state === 'serve', twin = !b.solo && this.plan.beats[this.n0] === 'twin' && !this.balls.some(o => o !== b && !o.solo);
    if (!served) { this.batAt = this.time; this.batDir = b.dir; } b.state = 'in'; b.t = 0; b.len = b.touch - this.time; b.u = 0; b.from = { ...b.at }; b.aim = this.x; this.emit({ type: served ? 'throw' : 'bat', id: b.id, lob: b.lob });
    if (twin) { const t = this.ball(); t.len = this.n.twin * this.m; t.leave = this.time + t.len; t.touch = b.touch + t.len; }
  }
  private missed(b: Ball) {
    this.stats.missed++; this.sore.add('sun'); this.harder(); this.short = Math.min(3, this.short + 1); this.missedLast = true; this.emit({ type: 'miss', id: b.id });
    for (const o of this.balls) if (o.state !== 'out') { o.state = 'past'; o.t = 0; o.len = STAGE.past; o.from = { ...o.at }; o.meet = Infinity; }
    this.things = this.things.filter(d => d.settled); this.laughAt = this.time; this.go('laugh', this.n.laugh); this.say('miss');
  }
  private struck(b: Ball) {
    this.balls.splice(this.balls.indexOf(b), 1); this.go('struck', STAGE.struck); this.hurtAt = this.real; this.power = 1; this.stop(FEEL.struckStopMs); this.slow(FEEL.last); this.emit({ type: 'struck', id: b.id });
    this.slower = Math.max(0, this.slower - MERCY.less); this.short = Math.max(0, this.short - 1); this.missedLast = false; this.say('struck');
    // The last one of a phase is always set free by his own hand.
    for (let k = 0; k < SUNS.rally; k++) this.gift();
  }
  /** Set free without a blow at the dragon: never the last one of a phase. */
  private gift() { if (this.got < SUNS.need[this.phase] - 1) this.free(); }
  private free() { this.got++; this.emit({ type: 'free', n: this.freed }); }
  private get freed() { let n = this.got; for (let p = 0; p < this.phase; p++) n += SUNS.need[p]; return n; }
  private blow() {
    const last = ++this.hits >= OPEN.most || this.got + 1 >= SUNS.need[this.phase], power = last ? 1 : 0.4 + 0.07 * this.hits; this.hurtAt = this.real; this.power = power; this.stop(last ? OPEN.lastStopMs : OPEN.stopMs); this.emit({ type: 'hit', power, n: this.hits }); this.free();
    if (last) this.close();
  }
  private close() {
    this.lands.length = 0; this.want.on = false; this.emit({ type: 'close' });
    if (this.got < SUNS.need[this.phase]) { this.go('breath', this.n.breath); return; }
    if (this.phase === 2) { this.go('great'); this.lift = 0; this.ready = this.auto = false; this.raise.t = 0; this.emit({ type: 'great' }); this.say('great', true); return; }
    this.phase = (this.phase + 1) as Phase; this.got = this.index = 0; this.hearts = Math.min(HERO.hearts, this.hearts + 1); this.enter(); this.say(this.phase === 1 ? 'tail' : 'twin', true);
  }

  // ───────────── dangers: the fair judgement
  private judge(d: Thing): boolean {
    const at = d.hit, lo = at - this.n.keepMs, hi = at + this.n.lateMs;
    if (d.kind === 'coal') return this.lanes.some((l, n) => l.lane !== d.lane && l.t <= hi && (this.lanes[n + 1]?.t ?? Infinity) >= lo);
    if (d.kind === 'wave') return this.jump.began <= hi && this.jump.began >= lo - HERO.airtime * 1000;
    const h = d.kind === 'tail' ? this.duck : this.shield; return h.from <= hi && h.to >= lo;
  }
  private began(d: Thing) { return d.kind === 'coal' ? this.dash.began : d.kind === 'wave' ? this.jump.began : d.kind === 'tail' ? this.duck.from : this.shield.from; }
  private settle(d: Thing) {
    if (this.safeUntil > d.hit) { d.settled = d.evaded = true; return; }
    const burn = d.kind === 'fire' ? FIRE.burn * 600 : 0;
    if (!this.judge(d)) { if (this.real - d.hit >= this.n.graceMs) this.wound(d); return; }
    if (burn && this.shield.to < d.hit + burn - this.n.keepMs) { this.wound(d); return; }
    if (this.real - d.hit < burn) return;
    d.settled = d.evaded = true; this.stats.evaded++; this.right(d.kind); this.emit({ type: 'evade', kind: d.kind, perfect: this.began(d) >= d.hit - INPUT.perfectMs });
  }
  private wound(d: Thing) {
    d.settled = this.wounded = true; d.evaded = false; this.hearts--; this.stats.heartsLost++; this.hurtT = 0; this.sore.add(d.kind); this.harder(); this.quit(); this.safeUntil = this.real + HERO.safe * 1000; this.laughAt = this.time; this.stop(FEEL.hurtStopMs); this.slow(FEEL.hurt); this.emit({ type: 'hurt', kind: d.kind, hearts: this.hearts });
    if (this.hearts <= 0) { this.clear(); this.state = 'lost'; this.mode = 'down'; this.modeT = 0; this.nextAt = Infinity; this.swing = null; this.lower(this.real); this.duck.on = false; this.say('lost', true); this.emit({ type: 'lost' }); return; }
    // Never punished twice: all that is still to come waits until he stands again.
    const rest = this.things.filter(o => !o.settled), suns = this.balls.filter(b => !b.solo && b.meet === Infinity && b.touch < Infinity), first = Math.min(...rest.map(o => o.touch), ...suns.map(b => b.touch)), by = this.time + this.n.afterHurt - first;
    if (by > 0 && first < Infinity) { for (const o of rest) { o.touch += by; if (o.state !== 'come') o.come += by; if (o.state === 'wait') o.start += by; else if (o.state === 'warn') o.len += by; } for (const b of suns) { b.touch += by; if (b.state === 'serve') { b.leave += by; b.len += by; } } }
    this.say('hurt');
  }
  private right(k: Kind) { this.known.set(k, (this.known.get(k) ?? 0) + 1); this.sore.delete(k); }
  private wants(k: Kind) { return (this.known.get(k) ?? 0) < HINT_TIMES || this.sore.has(k); }
  /** Seconds before the touch at which the word appears: whoever obeys it at once, or half a second later, is right. */
  private lead(d: Thing) { const h = this.n.hint; return d.kind === 'coal' ? Math.min(h, d.way - 0.05) : d.kind === 'wave' ? Math.min(h, HERO.airtime + this.n.keepMs / 1000 - 0.08) : h; }
  /** He did what the word said: the move lasts until the danger has passed, even if the key was only tapped. */
  private hang(kind: Danger, from: number) { return this.things.some(d => d.kind === kind && !d.settled && from >= d.told - 50 && (kind !== 'coal' || d.lane !== this.lane)); }

  // ───────────── time
  tick(now: number) { if (!this.started) return; if (this.paused) this.now = Math.max(this.now, now); else this.advance(now); this.write(); }
  private advance(now: number) {
    if (now <= this.now) return; const gap = now - this.now; if (gap > INPUT.gapMs) this.skew += gap - INPUT.gapMs;
    this.now = now; const until = now - this.skew + 1e-6; while (this.real + STEP_MS <= until) this.step();
  }
  private step() {
    this.past[this.steps++ & 255] = this.time; this.real += STEP_MS; let pace = 1; for (const s of this.slows) if (this.real < s.until) pace = Math.min(pace, s.pace); if (this.real < this.stopUntil) pace = 0;
    this.pace = pace; const dt = pace * STEP_MS / 1000; this.time += dt; if (this.state === 'play') this.stats.seconds += STEP_MS / 1000;
    this.hero(dt);
    if (this.state === 'play') { this.strike(); this.dangers(dt); }
    if (this.state === 'play') { this.suns(dt); this.course(dt); }
  }
  private course(dt: number) {
    if (this.stage === 'before' && this.things.every(d => d.settled && this.time >= d.touch + (d.kind === 'fire' ? FIRE.burn * 0.6 : 0))) this.serve();
    if (this.stage === 'open') { if (this.lands.length && this.time >= this.lands[0]) { this.lands.shift(); this.blow(); } if (this.stage === 'open' && !this.lands.length && this.time > this.openUntil + this.n.graceMs / 1000) this.close(); }
    if (this.stage === 'great') {
      const t = this.time - this.stageAt, up = this.raise.up; if (up && t > GREAT.help[0]) this.auto = true;
      if (!this.ready) { this.lift = clamp(this.lift + (up || this.auto ? dt / GREAT.lift : -dt * GREAT.sink)); if (this.lift >= 1) this.ready = true; }
      if (t > GREAT.help[2]) this.launch();
    }
    if (this.time >= this.nextAt) this.next();
  }
  private dangers(dt: number) {
    for (const d of this.things) {
      d.t += dt;
      if (d.state === 'wait' && this.time >= d.start) { d.state = 'warn'; d.t = 0; this.emit({ type: 'warn', id: d.id, kind: d.kind, seconds: d.touch - this.time }); }
      if (d.state === 'warn') { d.lane = this.lane; if (this.time >= d.come) { d.state = 'come'; d.t = 0; d.len = d.touch - this.time + (d.kind === 'fire' ? FIRE.burn : 0); this.emit({ type: 'come', id: d.id, kind: d.kind }); } }
      else if (d.state === 'come' || d.state === 'over') d.u = this.time < d.touch ? d.u + dt * (1 - d.u) / Math.max(dt, d.touch - this.time + dt) : Math.max(1, d.u + dt / d.way);
      if (d.state !== 'wait' && !d.settled && d.told === Infinity && d.touch - this.time <= this.lead(d) && this.wants(d.kind)) d.told = this.real;
      if (d.hit === Infinity && d.state === 'come' && this.time >= d.touch) { d.hit = this.real; this.emit({ type: 'touch', id: d.id, kind: d.kind }); }
      if (d.hit < Infinity && !d.settled) { this.settle(d); if (this.state !== 'play') return; }
      if (d.state === 'come' && d.settled && this.time >= d.touch + (d.kind === 'fire' ? FIRE.burn : 0.1)) { d.state = 'over'; d.t = 0; d.len = d.kind === 'coal' || d.kind === 'wave' ? 0.9 : 0.35; }
      this.put(d);
    }
    for (let i = this.things.length; i--;) if (this.things[i].state === 'over' && this.things[i].t >= this.things[i].len) this.things.splice(i, 1);
  }
  private put(d: Thing) {
    const u = d.u, p = d.at, z = -6.8;
    if (d.kind === 'coal') { p.x = d.lane * LANE * clamp(u * 2.5); p.y = COAL_R; p.z = lerp(z, 0, u); }
    else if (d.kind === 'wave') { p.x = 0; p.y = 0; p.z = lerp(z, 0, u); }
    else if (d.kind === 'tail') { p.x = d.from * 7 * (1 - u); p.y = 1.5; p.z = -0.9 * Math.abs(1 - u); }
    else { p.x = 0; p.y = lerp(PLACE.mouth.y, 1.2, clamp(u)); p.z = lerp(PLACE.mouth.z, 0, clamp(u)); }
  }
  private suns(dt: number) {
    const S = this.n.strike;
    for (const b of [...this.balls]) {
      b.t += dt; const p = b.at, f = b.from;
      if (b.state === 'serve' || b.state === 'out') {
        const k = clamp(b.t / b.len);
        if (b.state === 'out') { p.x = lerp(f.x, b.solo ? 0 : b.dir * 1.2, k); p.y = lerp(f.y, PLACE.mouth.y, k) + 4 * ARC.out * k * (1 - k); p.z = lerp(f.z, PLACE.mouth.z, k); if (b.solo && k >= 1) { this.balls.splice(this.balls.indexOf(b), 1); continue; } }
        if (!b.solo && this.time >= b.leave) this.leaves(b);
      } else if (b.state === 'in') {
        const left = b.touch - this.time; b.u = left > 0 ? b.u + dt * (1 - b.u) / (left + dt) : 1; b.aim += (this.x - b.aim) * (1 - Math.exp(-(4 + 16 * b.u) * dt));
        const u = b.u, over = Math.max(0, -left); p.x = lerp(f.x, b.aim, u); p.y = lerp(f.y, PLACE.strike.y, u) + 4 * (b.lob ? ARC.lob : ARC.fly) * u * (1 - u); p.z = lerp(f.z, PLACE.strike.z, u) + Math.min(0.8, over * 2);
        // The word: as early as a blow that obeys it at once is still right.
        if (b.told === Infinity && left <= Math.min(this.n.hint, S.early + SWING.wait) && this.wants('sun')) b.told = this.time;
        if (this.time >= b.meet) this.returned(b); else if (b.meet === Infinity && -left > S.late + this.n.graceMs / 1000) { this.missed(b); return; }
      } else if (b.state === 'final') { const k = clamp(b.t / b.len), c = PLACE.chest; p.x = lerp(f.x, c.x, k); p.y = lerp(f.y, c.y, k) + 1.2 * k * (1 - k); p.z = lerp(f.z, c.z, k); if (k >= 1) { this.struck(b); return; } }
      else {
        // Past him, laughing, and in a wide circle home.
        const k = clamp(b.t / b.len), q = 1 - k, a = q * q * q, c = 3 * q * q * k, e = 3 * q * k * k, g = k * k * k; p.x = a * f.x + c * (f.x + b.dir) + e * b.dir * 8; p.y = a * f.y + c * 1.6 + e * 6 + g * PLACE.mouth.y; p.z = a * f.z + c * 3.5 + e * 1 + g * PLACE.mouth.z; if (k >= 1) this.balls.splice(this.balls.indexOf(b), 1);
      }
    }
  }
  private hero(dt: number) {
    const s = this.shield, d = this.duck, j = this.jump, w = this.swing, g = this.dash; this.modeT += dt; this.hurtT += dt; d.t += dt; g.t += dt; this.raise.t += dt;
    if (d.on && !d.want && this.real >= d.from + HERO.duckMs && !this.hang('tail', d.from)) { d.on = false; d.to = Math.max(d.let, d.from + HERO.duckMs); }
    if (s.on) { s.t += dt; if (!s.want && !this.hang('fire', s.from)) this.lower(Math.max(s.let, s.from)); else if (s.t >= HERO.shieldHold && !this.things.some(t => t.kind === 'fire' && t.state !== 'wait')) { this.lower(this.real); s.lock = 0.8; } }
    else if (s.lock > 0 && (s.lock -= dt) <= 0 && s.want && this.mode === 'play') this.cover(this.real);
    if (this.lane && this.move !== this.lane && this.real >= g.start + HERO.dash * 1000 && !this.hang('coal', g.began)) { this.lane = 0; this.note(this.real); }
    j.t += dt; if (j.up) { const k = j.t / HERO.airtime; if (k >= 1) { j.up = false; this.y = 0; this.emit({ type: 'land' }); } else this.y = 4 * HERO.jump * k * (1 - k); }
    if (w) { w.t += dt; if (w.t >= w.wait + w.len - (w.ball ? SWING.land : 0)) this.swing = null; }
    const near = this.stage === 'struck' || this.stage === 'open', tx = near ? 0 : this.lane * LANE, tz = near ? PLACE.near : 0;
    this.x += (tx - this.x) * (1 - Math.exp(-14 * dt)); const pull = (tz - this.z) * (1 - Math.exp(-HERO.back * dt)), top = HERO.backMax * dt; this.z += clamp(pull, -top, top);
  }

  // ───────────── small things
  private emit(e: SunEvent) { this.events.push(e); }
  private stop(ms: number) { this.stopUntil = Math.max(this.stopUntil, this.real + ms); }
  private slow(how: readonly [number, number]) { let s = this.slows[0]; for (const q of this.slows) if (q.until < s.until) s = q; s.pace = how[0]; s.until = this.real + how[1]; }
  private say(id: keyof typeof LINES, sure = false) {
    if (!sure && (this.real - this.saidAt < SAY.every * 1000 || this.said.has(id) || this.rnd() < 0.5)) return;
    this.saidAt = this.real; this.said.add(id); this.emit({ type: 'say', who: 'enemy', text: LINES[id], ms: SAY.ms });
  }
  private hint(): Answer | 'raise' | null {
    if (this.state !== 'play') return null;
    if (this.stage === 'great') return this.ready ? 'strike' : 'raise';
    if (this.stage === 'open') return this.opened < 2 && !this.hits ? 'strike' : null;
    let best: Answer | null = null, at = Infinity;
    for (const d of this.things) if (!d.settled && d.told < Infinity && d.touch < at) { at = d.touch; best = ANSWER[d.kind]; }
    for (const b of this.balls) if (b.state === 'in' && b.meet === Infinity && b.told < Infinity && b.touch < at) { at = b.touch; best = 'strike'; }
    return best;
  }
  private dragon() {
    const g = this.view.dragon, t = this.time, s = this.stage, stay = t - this.stageAt; let act: DragonAct = 'idle', since = stay, len = 1, doing: Kind | null = null;
    // The youngest danger; one that has touched is no longer his business, except the fire.
    const d = this.things.filter(o => o.state === 'warn' || (o.state === 'come' && t < o.touch + (o.kind === 'fire' ? FIRE.burn : 0.25))).at(-1), b = this.balls.find(o => o.state === 'serve');
    if (this.state === 'won' || s === 'launch') { act = 'friend'; } else if (s === 'great') act = 'tired'; else if (s === 'open') { act = 'dizzy'; len = this.n.open; } else if (s === 'struck') { act = 'struck'; len = STAGE.struck; }
    else if (this.state === 'lost' || s === 'laugh') { act = 'laugh'; since = t - this.laughAt; len = this.n.laugh; } else if (s === 'enter') { act = 'enter'; len = STAGE.enter; }
    else if (t - this.batAt < 0.42) { act = 'bat'; since = t - this.batAt; len = 0.42; doing = 'sun'; }
    else if (d) { act = d.state === 'warn' ? 'warn' : 'strike'; since = d.t; len = d.len; doing = d.kind; }
    else if (b) { act = 'serve'; since = b.t; len = b.len; doing = 'sun'; }
    else if (t - this.laughAt < this.n.laugh) { act = 'laugh'; since = t - this.laughAt; len = this.n.laugh; }
    g.act = act; g.since = since; g.k = clamp(since / len); g.doing = doing; g.dir = act === 'warn' || act === 'strike' ? d!.from : this.batDir; g.hurt.since = this.real - this.hurtAt; g.hurt.power = this.power;
  }
  private write() {
    const v = this.view, h = v.hero, w = this.swing, t = this.time;
    v.now = this.now; v.time = t; v.pace = this.paused ? 0 : this.pace; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null; v.phase = this.phase; v.got = this.got; v.need = SUNS.need[this.phase]; v.freed = this.freed; v.hint = this.hint();
    if (this.stage === 'rally' || this.stage === 'final') { v.rally ??= { n: 0, of: 0 }; v.rally.n = this.n0; v.rally.of = this.plan.beats.length; } else v.rally = null;
    v.open = this.stage === 'open' ? Math.max(0, this.openUntil - t) : null; if (this.stage === 'great' || this.stage === 'launch') { v.great ??= { lift: 0, ready: false }; v.great.lift = this.lift; v.great.ready = this.ready; } else v.great = null;
    this.dragon();
    const suns = v.suns as SunView[], list = v.dangers as DangerView[]; suns.length = Math.min(suns.length, this.balls.length);
    this.balls.forEach((b, n) => { const o = suns[n] ??= {} as SunView; o.id = b.id; o.x = b.at.x; o.y = b.at.y; o.z = b.at.z; o.state = b.state; o.since = b.t; o.k = b.state === 'in' ? b.u : clamp(b.t / b.len); o.left = b.state === 'serve' || b.state === 'in' ? Math.max(0, b.touch - t) : 0; o.lob = b.lob; o.hits = b.hits; });
    let n = 0; for (const d of this.things) if (d.state !== 'wait') { const o = list[n++] ??= {} as DangerView; o.id = d.id; o.kind = d.kind; o.state = d.state; o.since = d.t; o.k = clamp(d.t / d.len); o.left = d.touch - t; o.x = d.at.x; o.y = d.at.y; o.z = d.at.z; o.lane = d.lane; o.from = d.from; o.evaded = d.evaded; } list.length = n;
    let act: HeroView['act'] = 'move', since = this.modeT, k = 0;
    if (this.mode !== 'play') { act = this.mode; k = clamp(since / 1.2); }
    else if (this.hurtT < HERO.hurt) { act = 'hurt'; since = this.hurtT; k = since / HERO.hurt; }
    // A blow that waits for its sun is a longer wind-up: the blade lands exactly at the touch.
    else if (w) { act = 'slash'; since = !w.ball ? w.t : w.t < w.wait ? SWING.land * w.t / w.wait : SWING.land + w.t - w.wait; k = clamp(since / w.len); }
    else if (this.jump.up) { act = 'jump'; since = this.jump.t; k = since / HERO.airtime; }
    else if (this.dash.t < HERO.dash) { act = 'dash'; since = this.dash.t; k = since / HERO.dash; }
    else if (this.duck.on) { act = 'duck'; since = this.duck.t; k = clamp(since / 0.15); }
    else if (this.raise.up) { act = 'raise'; since = this.raise.t; k = clamp(since / 0.3); }
    h.x = this.x; h.y = this.y; h.z = this.z; h.act = act; h.since = since; h.k = k; h.dir = this.dash.dir; h.shield = this.shield.on; h.riposte = act === 'slash' && w?.ball ? 'return' : null; h.degrees = this.degrees; h.hearts = Math.max(0, this.hearts); h.safe = this.mode === 'play' && this.real < this.safeUntil; h.lean = this.lean;
  }
}
