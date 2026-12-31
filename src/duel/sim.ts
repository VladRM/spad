/**
 * The duel with the Sun Dragon (docs/DUEL.md). Pure and deterministic: no DOM, no clock; chance comes from the seed.
 * push() every sample, tick(now) once per picture, read `view` (ONE object, written again and again), drain() the events.
 * Three clocks: `now` (epoch), `real` = now without the pauses (moves against dangers are judged by it), `time` = seconds of the game, bent by `pace` (blows are judged by it).
 *
 * The course: arrive -> (calm -> series: attacks one after another -> thrown -> open -> counter -> hurt | laugh | closed) again and again -> fall -> next act … -> great -> launch.
 * There is never more than ONE attack that asks for something: the next warning begins when the last attack is decided and over. Only what rolls away (`loose`) may overlap.
 *
 * WHICH LANES THE CLAW REACHES: its own side (`from`) and the middle. Only the lane opposite to it (-from) is safe: from the middle one step away from the claw; who already stands there need do nothing.
 *   A blow in time is a parry on every lane, the safe one too.
 */
import { clamp, random } from '../comun/util.ts';
import { ADVANCE, ARRIVE, BODY, BREATH, CATCH, COAL_R, FALL, FEEL, GREAT, HELP, HERO, HINT_TIMES, INPUT, KEYS, LANE, LEAP, LINES, MERCY, NEED, PLACE, PLAN, PLATE_SIDE, REACH, RHYTHM, SAY, STAGE, STEP_MS, VARY, type Move } from './tuning.ts';
import { ANSWERS, type Act, type Answer, type Attack, type AttackView, type Blow, type DragonAct, type DuelEvent, type DuelGame, type DuelStats, type DuelView, type HeroView, type Intent } from './types.ts';

type Side = -1 | 1;
type Lane = -1 | 0 | 1;
type Stage = 'arrive' | 'calm' | 'series' | 'thrown' | 'open' | 'counter' | 'sunBack' | 'hurt' | 'advance' | 'laugh' | 'closed' | 'fall' | 'great' | 'launch';
interface P { x: number; y: number; z: number }
interface Thing {
  id: number; kind: Attack; /** 1, 2, .. */ nth: number; of: number; stage: AttackView['stage']; /** of this stage: seconds since / length */ t: number; len: number; start: number; come: number; touch: number; way: number; /** share of the way */ u: number;
  from: Side; lane: Lane; at: P; home: P; answered: Answer | 'none' | null; perfect: boolean;
  /** real ms of the touch / of the word */ hit: number; told: number; /** a blow is on its way to it: when they meet */ meet: number; /** the fire has met the shield */ block: boolean;
}
const NEVER = -1e9;
/** The blade needs so long to a claw; lengths as the hero's model knows them. */
const SWING = { least: 0.12, land: 0.14, len: 0.36, plain: 0.3, wait: 0.12 };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const BACK = LEAP.out + LEAP.stay, LEAPT = BACK + LEAP.back;

export class Duel implements DuelGame {
  readonly view: DuelView;
  private readonly n: typeof KEYS; private readonly body: boolean; private readonly rnd: () => number;
  private readonly stats: DuelStats = { seconds: 0, exchanges: 0, parries: 0, perfect: 0, counters: 0, thrown: 0, evaded: 0, best: 0, heartsLost: 0, retries: 0 };
  private events: DuelEvent[] = [];
  // clocks
  private now = 0; private real = 0; private time = 0; private skew = 0; private started = false; private state: 'play' | 'lost' | 'won' = 'play'; private steps = 0; private readonly past = new Float64Array(256);
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null; private resumedAt = NEVER; private bad = NaN; private good = NaN; private lastT = -Infinity;
  private pace = 1; private stopUntil = 0; private slows = [{ pace: 1, until: 0 }, { pace: 1, until: 0 }, { pace: 1, until: 0 }];
  // course
  private act: Act; private stage: Stage = 'arrive'; private stageAt = 0; private stageLen = 0; private nextAt = Infinity; private index = 0; private slower = 0; private wounded = false; private got = 0; private way = 0; private streak = 0;
  private plan: Attack[] = []; private nth = 0; private things: Thing[] = []; private ids = 0; private side: Side; private sides = 0;
  private chance: { what: Blow; plate: number; side: Side; len: number; until: number } | null = null; private hurtAt = NEVER; private power = 0; private by: Blow | 'parry' = 'parry';
  private lift = 0; private ready = false; private auto = false;
  // what the player knows
  private known = new Map<Attack | 'counter', number>(); private met = new Set<Attack>(); private sore = new Set<Attack | 'counter'>(); private saidAt = NEVER; private said = new Set<string>();
  // the hero
  private x = 0; private y = 0; private z = 0; private lean = 0; private hearts: number = HERO.hearts; private safeUntil = 0; private mode: 'play' | 'down' | 'won' = 'play'; private modeT = 0; private hurtT = 99; private heat = 0; private lit = false;
  private move: Lane = 0; private lane: Lane = 0; private lanes: { t: number; lane: Lane }[] = [{ t: NEVER, lane: 0 }]; private dash = { dir: 1 as Side, began: NEVER, start: NEVER, t: 99 };
  private jump = { began: NEVER, t: 99, up: false }; private duck = { want: false, on: false, from: NEVER, to: NEVER, let: 0, t: 0 }; private shield = { want: false, on: false, from: NEVER, to: NEVER, let: 0, t: 0, lock: 0 };
  private raise = { up: false, t: 0 }; private want = { on: false, at: 0, when: 0, degrees: 0 }; private leap = { t: 99, what: 'plate' as Blow };
  private swing: { t: number; len: number; /** > 0: seconds until it meets the claw or the sun */ wait: number; blow: 'parry' | 'sun' | null } | null = null; private degrees = -90;

  constructor(o: { seed: number; act?: Act; /** the slower tempo for somebody who plays with his body */ body?: boolean }) {
    this.body = !!o.body; this.n = this.body ? BODY : KEYS; this.rnd = random(o.seed * 2654435 + 41); this.act = o.act ?? 0; this.side = this.rnd() < 0.5 ? -1 : 1;
    const hero: HeroView = { x: 0, y: 0, z: 0, act: 'stand', since: 0, k: 0, dir: 1, shield: false, shieldFor: 0, degrees: -90, blow: null, heat: 0, lit: false, hearts: HERO.hearts, maxHearts: HERO.hearts, safe: false, lean: 0 };
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, act: this.act, hero, dragon: { act: 'arrive', since: 0, k: 0, attack: null, chance: null, off: 0, hurt: { since: 1e9, power: 0, by: 'parry' } }, loose: [], got: 0, need: 0, streak: 0, way: 0, great: null, hint: null, sword: null, stats: this.stats };
    this.write();
  }
  start(now: number) { if (this.started) return; this.started = true; this.now = this.resumedAt = this.real = now; this.enter(); this.write(); }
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
    // Nothing that was on its way hits somebody who has just come back: the same attack is told again from the beginning.
    if (this.stage === 'series') { if (this.current) { this.nth--; this.things.length = 0; this.heat = 0; this.lit = false; } this.swing = null; this.nextAt = Math.max(this.nextAt === Infinity ? 0 : this.nextAt, this.time + 0.8); }
    else if (this.stage === 'open') this.chance!.until = Math.max(this.chance!.until, this.time + 1.2);
    this.emit({ type: 'resume' }); this.write();
  }
  /** This act again with full hearts; blows that landed stay, and it stays as slow as it has become. */
  retry(now: number) {
    if (this.state !== 'lost') return;
    this.advance(now); this.now = this.resumedAt = Math.max(this.now, now); this.state = 'play'; this.mode = 'play'; this.stats.retries++; this.hearts = HERO.hearts; this.index = Math.max(0, this.index - 1); this.wounded = false; this.hurtT = 99; this.safeUntil = 0; this.want.on = false; this.swing = null;
    this.emit({ type: 'retry' }); this.go('calm', STAGE.retry); this.write();
  }
  private apply(i: Intent, t: number) {
    const d = this.duck, s = this.shield, r = this.raise, keep = this.n.keepMs; this.lean = i.lean; this.move = i.move;
    if (this.mode !== 'play') return;
    // One lost picture is not a new move: it goes on from where it began.
    if (i.duck !== d.want) { d.want = i.duck; if (!i.duck) d.let = t; else if (!d.on) { if (t - d.to > keep) d.from = t - (this.body ? INPUT.duckAgoMs : 0); d.on = true; d.t = 0; d.to = Infinity; this.quit(); this.emit({ type: 'duck' }); } }
    if (i.shield !== s.want) { s.want = i.shield; if (!i.shield) s.let = t; else if (!s.on && s.lock <= 0) this.cover(t); }
    if (i.dash) { this.lane = clamp(this.lane + i.dash.dir, -1, 1) as Lane; this.note(t - i.dash.ago); this.dash = { dir: i.dash.dir, began: t - i.dash.ago, start: t, t: 0 }; this.quit(); this.emit({ type: 'dash', dir: i.dash.dir }); }
    if (i.jump && !this.jump.up && this.leap.t >= LEAPT) { this.jump = { began: t - i.jump.ago, t: 0, up: true }; this.quit(); this.emit({ type: 'jump' }); }
    if (i.raise !== r.up) { r.up = i.raise; r.t = 0; if (i.raise) this.emit({ type: 'raise' }); }
    if (i.slash) { this.want = { on: true, at: this.real, when: t - i.slash.ago, degrees: i.slash.degrees }; this.strike(); }
  }
  private cover(t: number) { const s = this.shield; if (t - s.to > this.n.keepMs) s.from = t - (this.body ? INPUT.shieldAgoMs : 0); s.on = true; s.to = Infinity; s.t = 0; this.quit(); this.emit({ type: 'shield', on: true }); }
  private lower(t: number) { const s = this.shield; if (!s.on) return; s.on = false; s.to = t; this.emit({ type: 'shield', on: false }); }
  /** A move ends a blow at the air, never one that is on its way to a claw. */
  private quit() { if (this.swing && !this.swing.blow) this.swing = null; }
  private note(t: number) { this.lanes.push({ t: Math.max(t, this.lanes.at(-1)!.t), lane: this.lane }); if (this.lanes.length > 12) this.lanes.shift(); }
  /** Game seconds at a real moment, bent by the slow motion in between. */
  private when(real: number) { const back = Math.round((this.real - real) / STEP_MS); return back <= 0 ? this.time - back * STEP_MS / 1000 : back < Math.min(256, this.steps) ? this.past[(this.steps - back) & 255] : this.time - back * STEP_MS / 1000; }

  // ───────────── striking
  private strike() {
    const q = this.want; if (!q.on || this.mode !== 'play') return;
    if (this.stage === 'great') { q.on = false; this.swat(q.degrees); if (this.ready || this.time - this.stageAt > HELP.at[1]) this.launch(); return; }
    // Off balance already: a blow that is a little too early waits for the plate.
    if (this.stage === 'thrown') { if (this.real - q.at > this.n.bufferMs) { q.on = false; this.swat(q.degrees); } return; }
    if (this.stage === 'open' && this.when(q.when) <= this.chance!.until) {
      const c = this.chance!; q.on = false; this.lower(this.real); this.duck.on = false; this.duck.to = this.real; this.jump.up = false; this.swing = null; this.degrees = q.degrees; this.leap = { t: 0, what: c.what }; this.go('counter', LEAP.out); this.emit({ type: 'slash', degrees: q.degrees }); return;
    }
    q.on = false; if (this.leap.t < LEAPT) return;
    const d = this.current, S = this.n.strike;
    if (d && (d.kind === 'claw' || d.kind === 'sun') && d.answered === null && d.meet === Infinity) {
      const w = this.when(q.when);
      if (w <= d.touch + S.late && (w >= d.touch - S.early || w >= d.told)) {
        d.meet = Math.max(w + SWING.least, d.touch, this.time); d.perfect = Math.abs(w - d.touch) <= S.perfect; this.lower(this.real); this.degrees = q.degrees;
        this.swing = { t: 0, len: SWING.len, wait: d.meet - this.time, blow: d.kind === 'claw' ? 'parry' : 'sun' }; this.emit({ type: 'slash', degrees: q.degrees }); return;
      }
    }
    if (!this.shield.on && !this.swing?.blow) this.swat(q.degrees);
  }
  private swat(degrees: number) { this.degrees = degrees; this.swing = { t: 0, len: SWING.plain, wait: 0, blow: null }; this.emit({ type: 'slash', degrees }); }
  /** The blade meets a claw or the sun. */
  private meets(d: Thing) {
    d.answered = 'strike'; this.right(d.kind); if (d.perfect) this.stats.perfect++; this.slow(d.perfect ? FEEL.perfect : FEEL.parry); this.stop(d.perfect ? FEEL.perfectStopMs : FEEL.parryStopMs);
    if (d.kind === 'claw') { this.stats.parries++; this.hurtAt = this.real; this.power = d.perfect ? 0.5 : 0.3; this.by = 'parry'; this.emit({ type: 'parry', from: d.from, perfect: d.perfect }); if (d.perfect) this.say('parry'); this.over(d, 0.35); this.passed(d); return; }
    this.emit({ type: 'evade', kind: 'sun', answer: 'strike', perfect: d.perfect }); d.home = { ...d.at }; this.over(d, STAGE.sunBack); this.go('sunBack', STAGE.sunBack);
  }
  /** The blow of the exchange lands: on a plate, the sun in the collector, the fire on him. */
  private lands(what: Blow, plate: number) {
    const last = this.got + 1 >= NEED[this.act]; this.got++; this.stats.counters++; if (what === 'throw') this.stats.thrown++;
    this.power = last ? 1 : 0.6 + 0.08 * this.got; this.hurtAt = this.real; this.by = what; this.right('counter'); this.slower = Math.max(0, this.slower - MERCY.less); this.chance = null; if (what === 'throw') this.lit = false;
    this.stop(last ? FEEL.coreStopMs : FEEL.counterStopMs); this.slow(last ? FEEL.core : FEEL.counter); this.emit({ type: 'counter', what, plate, power: this.power }); this.ended(); this.go('hurt', STAGE.hurt); if (!last) this.say('plate');
  }
  private launch() { if (this.stage !== 'great') return; this.lift = 1; this.ready = true; this.slow(FEEL.launch); if (!this.swing) this.swat(this.degrees); this.emit({ type: 'launch' }); this.go('launch', GREAT.launch); }

  // ───────────── the course
  private go(stage: Stage, len = Infinity) { this.stage = stage; this.stageAt = this.time; this.stageLen = len; this.nextAt = this.time + len; }
  private enter() { this.things.length = 0; this.way = 0; this.go('arrive', ARRIVE[this.act]); this.emit({ type: 'act', index: this.act }); this.say(this.act === 0 ? 'act0' : this.act === 1 ? 'act1' : 'act2', true); }
  /** Times are longer after wounds and missed chances. */
  private get m() { return 1 + this.slower; }
  private harder() { this.slower = Math.min(MERCY.most, this.slower + MERCY.more); }
  /** Number of the plate that comes off next, in the whole level. */
  private get off() { let n = this.got; for (let a = 0; a < this.act; a++) n += NEED[a]; return n; }
  private get current(): Thing | null { const d = this.things.at(-1); return d && this.stage === 'series' && d.stage !== 'over' ? d : null; }
  private next() {
    const s = this.stage;
    if (s === 'arrive' || s === 'advance' || s === 'laugh' || s === 'closed') this.go('calm', s === 'arrive' ? 0.5 : s === 'laugh' ? STAGE.peace : this.n.calm);
    else if (s === 'calm') this.exchange();
    else if (s === 'series') { this.nextAt = Infinity; this.attack(); }
    else if (s === 'thrown') this.opens();
    else if (s === 'counter') this.lands(this.chance!.what, this.chance!.plate);
    else if (s === 'sunBack') this.lands('sun', this.off);
    else if (s === 'hurt') {
      if (this.got >= NEED[this.act]) { this.go('fall', FALL); this.emit({ type: 'fall' }); }
      else if (this.act === 1) { this.go('advance', ADVANCE); this.emit({ type: 'advance' }); } else this.go('calm', this.n.calm);
    } else if (s === 'fall') {
      if (this.act === 2) { this.things.length = 0; this.go('great'); this.lift = 0; this.ready = this.auto = false; this.raise.t = 0; this.emit({ type: 'great' }); this.say('great', true); return; }
      this.act = (this.act + 1) as Act; this.got = this.index = 0; this.wounded = false; this.hearts = Math.min(HERO.hearts, this.hearts + 1); this.enter();
    } else if (s === 'launch') { this.state = 'won'; this.mode = 'won'; this.modeT = 0; this.nextAt = Infinity; this.say('friend', true); this.emit({ type: 'won' }); }
    else this.nextAt = Infinity;
  }
  private exchange() {
    this.stats.exchanges++; this.nth = 0; this.go('series', 0);
    if (this.act === 1 && this.got === NEED[1] - 1) { this.plan = ['sun']; this.say('sun', true); return; }
    const list = PLAN[this.act], i = this.index++, more = i - list.length, plan: Attack[] = [...list[more < 0 ? i : list.length - 2 + (more & 1)]];
    if (more >= 0) plan.forEach((k, n) => { if (k !== 'breath' && this.rnd() < VARY.chance) plan[n] = this.pick(plan[n - 1], plan[n + 1]); });
    // After a wound the next exchange asks for one thing only.
    if (this.wounded) plan.splice(0, plan.length - 1);
    // Never the same series twice running: something he knows comes before it.
    if (plan.join() === this.plan.join()) { const k = this.pick(undefined, plan[0]); if (k === plan[0]) plan.shift(); else plan.unshift(k); }
    this.wounded = false; this.plan = plan;
  }
  /** Something he has met already, never the same thing twice in a row. */
  private pick(before?: Attack, after?: Attack): Move { const all = VARY.pool[this.act].filter(k => this.met.has(k) && k !== before && k !== after); return all.length ? all[Math.floor(this.rnd() * all.length)] : 'coal'; }
  private attack() {
    const kind = this.plan[this.nth], W = this.n.warn, first = !this.met.has(kind) || this.sore.has(kind), warn = (first ? W[0] : lerp(W[1], W[2], clamp(((this.known.get(kind) ?? 0) - 1) / 3))) * this.m, way = this.n.way[kind] * this.m; this.met.add(kind);
    // The first two claws come from one side and the other; later the same side twice at most.
    if (kind === 'claw') { const same = this.known.size > 0 && this.sides === 1 && this.stats.exchanges > 2 && this.rnd() < 0.35; if (same) this.sides++; else { this.side = -this.side as Side; this.sides = 1; } }
    const from = kind === 'claw' ? this.side : this.rnd() < 0.5 ? -1 : 1, home: P = kind === 'coal' ? { x: 0, ...PLACE.coal } : kind === 'wave' ? { x: 0, y: 0, z: PLACE.wave.z } : kind === 'sun' ? { x: 0, ...PLACE.sun } : { x: this.x, y: kind === 'tail' ? 1.5 : kind === 'claw' ? PLACE.strike.y : 1.2, z: kind === 'claw' ? PLACE.strike.z : 0 };
    const d: Thing = { id: ++this.ids, kind, nth: ++this.nth, of: this.plan.length, stage: 'warn', t: 0, len: warn, start: this.time, come: this.time + warn, touch: this.time + warn + way, way, u: 0, from, lane: this.lane, at: { ...home }, home, answered: null, perfect: false, hit: Infinity, told: Infinity, meet: Infinity, block: false };
    this.things.push(d); this.emit({ type: 'warn', id: d.id, kind, seconds: warn + way, from, nth: d.nth, of: d.of });
  }
  /** One attack has been answered: the next of the series, or the end of it. */
  private passed(d: Thing) {
    if (d.nth < d.of) { this.nextAt = this.time + this.n.gap * RHYTHM.gap[this.act] + (this.plan[d.nth] === 'breath' ? RHYTHM.breath : 0); return; }
    if (d.answered === ANSWERS[d.kind][0]) { this.go('thrown', STAGE.thrown); return; }
    this.ended(); this.go('calm', this.n.calm);
  }
  /** An exchange without a wound. */
  private ended() { this.stats.best = Math.max(this.stats.best, ++this.streak); }
  private opens() {
    const plate = this.off, last = this.got + 1 >= NEED[this.act], what: Blow = this.act === 2 ? 'throw' : last ? 'core' : 'plate', d = this.things.at(-1), len = this.n.open * this.m, side = (PLATE_SIDE[plate] || (d ? -d.from : 1)) as Side;
    this.chance = { what, plate, side, len, until: this.time + len }; this.go('open'); this.emit({ type: 'open', what, plate, side, seconds: len });
  }
  private close() { this.chance = null; this.lit = false; this.sore.add('counter'); this.harder(); this.ended(); this.emit({ type: 'close' }); this.go('closed', STAGE.closed); this.say('closed'); }

  // ───────────── dangers: the fair judgement
  private judge(d: Thing): boolean {
    const at = d.hit, lo = at - this.n.keepMs, hi = at + this.n.lateMs;
    if (d.kind === 'coal' || d.kind === 'claw') return this.lanes.some((l, n) => (d.kind === 'coal' ? l.lane !== d.lane : l.lane === -d.from) && l.t <= hi && (this.lanes[n + 1]?.t ?? Infinity) >= lo);
    if (d.kind === 'wave') return this.jump.began <= hi && this.jump.began >= lo - HERO.airtime * 1000;
    const h = d.kind === 'tail' ? this.duck : this.shield; return h.from <= hi && h.to >= lo;
  }
  private began(d: Thing) { return d.kind === 'coal' || d.kind === 'claw' ? this.dash.began : d.kind === 'wave' ? this.jump.began : d.kind === 'tail' ? this.duck.from : this.shield.from; }
  private settle(d: Thing) {
    const since = this.real - d.hit, n = this.n, spared = this.safeUntil > d.hit;
    if (d.kind === 'sun') { if (this.time > d.touch + n.strike.late + n.graceMs / 1000) this.missed(d); return; }
    // A blow may still be on its way through the camera: only then is it decided whether he stood aside.
    if (d.kind === 'claw') { if (since < n.clawMs) return; if (spared || this.judge(d)) this.evaded(d, 'side'); else this.wound(d); return; }
    if (d.kind !== 'breath') { if (spared || this.judge(d)) this.evaded(d, ANSWERS[d.kind][0]); else if (since >= n.graceMs) this.wound(d); return; }
    const s = this.shield, need = BREATH.burn * CATCH * 1000;
    if (s.on && !d.block) { d.block = true; this.emit({ type: 'block' }); }
    if (!spared && !this.judge(d)) { if (since >= n.graceMs) this.wound(d); return; }
    if (!spared && !s.on && this.real - s.to > n.keepMs && s.to < d.hit + need - n.keepMs) { this.wound(d); return; }
    this.heat = clamp(Math.max(this.heat, since / need)); if (since < need) return;
    this.heat = 1; this.lit = true; this.evaded(d, 'shield'); this.emit({ type: 'lit' });
  }
  private evaded(d: Thing, answer: Answer) {
    d.answered = answer; d.perfect = this.began(d) >= d.hit - INPUT.perfectMs; this.stats.evaded++; if (d.kind !== 'claw') this.right(d.kind); this.emit({ type: 'evade', kind: d.kind, answer, perfect: d.perfect });
    if (d.kind === 'breath') return; // it burns on; see attacks()
    this.over(d, d.kind === 'coal' || d.kind === 'wave' ? 0.9 : 0.35); this.passed(d);
  }
  private wound(d: Thing) {
    d.answered = 'none'; this.over(d, d.kind === 'coal' || d.kind === 'wave' ? 0.9 : 0.35); this.wounded = true; this.streak = 0; this.hearts--; this.stats.heartsLost++; this.hurtT = 0; this.heat = 0; this.lit = false; this.sore.add(d.kind); this.harder(); this.swing = null; this.safeUntil = this.real + HERO.safe * 1000; this.stop(FEEL.hurtStopMs); this.slow(FEEL.hurt); this.emit({ type: 'hurt', kind: d.kind, hearts: this.hearts }); this.go('laugh', STAGE.laugh);
    if (this.hearts > 0) { this.say('hurt'); return; }
    this.state = 'lost'; this.mode = 'down'; this.modeT = 0; this.nextAt = Infinity; this.lower(this.real); this.duck.on = false; this.say('lost', true); this.emit({ type: 'lost' });
  }
  /** The loose sun flies past, round and back; it costs nothing but time. */
  private missed(d: Thing) { d.answered = 'none'; d.home = { ...d.at }; this.sore.add('sun'); this.harder(); this.over(d, STAGE.circle); this.nth = 0; this.nextAt = this.time + STAGE.circle; }
  private over(d: Thing, len: number) { d.stage = 'over'; d.t = 0; d.len = len; this.emit({ type: 'over', id: d.id, kind: d.kind }); }
  private right(k: Attack | 'counter') { this.known.set(k, (this.known.get(k) ?? 0) + 1); this.sore.delete(k); }
  private wants(k: Attack | 'counter') { return (this.known.get(k) ?? 0) < HINT_TIMES || this.sore.has(k); }
  /** Seconds before the touch at which the word appears: whoever obeys it at once, or half a second later, is right. */
  private lead(d: Thing) { const h = this.n.hint; return d.kind === 'claw' || d.kind === 'sun' ? Math.min(h, this.n.strike.early + SWING.wait) : d.kind === 'coal' ? Math.min(h, d.way - 0.05) : d.kind === 'wave' ? Math.min(h, HERO.airtime + this.n.keepMs / 1000 - 0.08) : h; }
  /** He did what the word said: the move lasts until the danger has passed, even if the key was only tapped. */
  private hang(kind: Attack, from: number) { const d = this.current; return !!d && d.kind === kind && d.answered === null && from >= d.told - 50 - (this.body ? INPUT.shieldAgoMs : 0) && (kind !== 'coal' || d.lane !== this.lane); }

  // ───────────── time
  tick(now: number) { if (!this.started) return; if (this.paused) this.now = Math.max(this.now, now); else this.advance(now); this.write(); }
  private advance(now: number) {
    if (now <= this.now) return; const gap = now - this.now; if (gap > INPUT.gapMs) this.skew += gap - INPUT.gapMs;
    this.now = now; const until = now - this.skew + 1e-6; while (this.real + STEP_MS <= until) this.step();
  }
  private step() {
    this.past[this.steps++ & 255] = this.time; this.real += STEP_MS; let pace = 1; for (const s of this.slows) if (this.real < s.until) pace = Math.min(pace, s.pace); if (this.real < this.stopUntil) pace = 0;
    this.pace = pace; const dt = pace * STEP_MS / 1000; this.time += dt; if (this.state === 'play') this.stats.seconds += STEP_MS / 1000;
    this.hero(dt); if (this.state === 'play') this.strike();
    this.attacks(dt); if (this.state === 'play') this.course(dt);
  }
  private course(dt: number) {
    if (this.stage === 'open' && this.time > this.chance!.until + this.n.graceMs / 1000) this.close();
    if (this.stage === 'advance') this.way = clamp((this.got - 1 + clamp((this.time - this.stageAt) / ADVANCE)) / (NEED[1] - 1));
    if (this.stage === 'great') {
      const t = this.time - this.stageAt, up = this.raise.up; if (up && t > HELP.at[0]) this.auto = true;
      if (!this.ready) { this.lift = clamp(this.lift + (up || this.auto ? dt / GREAT.lift : -dt * HELP.sink)); if (this.lift >= 1) this.ready = true; }
      if (t > HELP.at[2]) this.launch();
    }
    if (this.time >= this.nextAt) this.next();
  }
  private attacks(dt: number) {
    for (const d of [...this.things]) {
      d.t += dt;
      if (this.state === 'play' && d.stage !== 'over') {
        if (d.stage === 'warn') { d.lane = this.lane; if (this.time >= d.come) { d.stage = 'come'; d.t = 0; d.len = d.touch - this.time; this.emit({ type: 'come', id: d.id, kind: d.kind }); } }
        if (d.answered === null && d.told === Infinity && d.touch - this.time <= this.lead(d) && this.wants(d.kind)) d.told = d.kind === 'claw' || d.kind === 'sun' ? this.time : this.real;
        if (d.stage === 'come' && this.time >= d.touch) { d.stage = 'now'; d.t = 0; d.hit = this.real; d.len = d.kind === 'breath' ? BREATH.burn : d.kind === 'claw' ? this.n.clawMs / 1000 : this.n.graceMs / 1000; this.emit({ type: 'touch', id: d.id, kind: d.kind }); }
        if (d.stage === 'now') { if (d.meet < Infinity) { if (this.time >= d.meet) this.meets(d); } else if (d.answered === null) this.settle(d); }
        // The fire he has caught burns out before the dragon loses his balance.
        if (d.kind === 'breath' && d.answered === 'shield' && d.stage === 'now' && this.time >= d.touch + BREATH.burn) { this.over(d, 0.35); this.passed(d); }
      }
      this.put(d, dt);
    }
    this.things = this.things.filter(d => d.stage !== 'over' || d.t < d.len);
  }
  private put(d: Thing, dt: number) {
    const p = d.at, h = d.home; if (d.stage !== 'warn') d.u += dt / d.way; const u = d.u;
    if (d.kind === 'coal') { p.x = d.lane * LANE * clamp(u * 2.5); p.y = COAL_R; p.z = h.z * (1 - u); }
    else if (d.kind === 'wave') p.z = h.z * (1 - u);
    else if (d.kind === 'sun') {
      if (d.stage !== 'over') { const v = clamp(u), over = Math.max(0, u - 1) * d.way; if (d.meet === Infinity || this.time < d.meet) { p.x += (this.x - p.x) * (1 - Math.exp(-(2 + 18 * v) * dt)) * (d.stage === 'warn' ? 0 : 1); p.y = lerp(h.y, PLACE.strike.y, v) + 3.2 * v * (1 - v); p.z = lerp(h.z, PLACE.strike.z, v) + Math.min(0.8, over * 2); } return; }
      const k = clamp(d.t / d.len), q = 1 - k, to = PLACE.sun;
      if (d.answered === 'strike') { p.x = h.x * q; p.y = lerp(h.y, to.y, k) + 4 * k * q; p.z = lerp(h.z, to.z, k); return; }
      // Past him and in a wide circle home.
      const a = q * q * q, c = 3 * q * q * k, e = 3 * q * k * k, g = k * k * k; p.x = a * h.x + c * (h.x + d.from) + e * d.from * 9; p.y = a * h.y + c * 1.8 + e * 6 + g * to.y; p.z = a * h.z + c * 3.5 + e * -4 + g * to.z;
    } else if (d.stage === 'warn' || d.stage === 'come') p.x = this.x;
  }
  private hero(dt: number) {
    const s = this.shield, d = this.duck, j = this.jump, w = this.swing, g = this.dash, l = this.leap; this.modeT += dt; this.hurtT += dt; d.t += dt; g.t += dt; this.raise.t += dt; l.t += dt;
    if (d.on && !d.want && this.real >= d.from + HERO.duckMs && !this.hang('tail', d.from)) { d.on = false; d.to = Math.max(d.let, d.from + HERO.duckMs); }
    if (s.on) { s.t += dt; if (!s.want && !this.hang('breath', s.from)) this.lower(Math.max(s.let, s.from)); else if (s.t >= HERO.shieldHold && this.current?.kind !== 'breath') { this.lower(this.real); s.lock = 0.8; } }
    else if (s.lock > 0 && (s.lock -= dt) <= 0 && s.want && this.mode === 'play') this.cover(this.real);
    if (this.lane && this.move !== this.lane && this.real >= g.start + HERO.dash * 1000 && !this.hang('coal', g.began)) { this.lane = 0; this.note(this.real); }
    if (this.heat > 0 && !this.lit && this.current?.kind !== 'breath') this.heat = Math.max(0, this.heat - dt * 2.5);
    j.t += dt; if (j.up) { const k = j.t / HERO.airtime; if (k >= 1) { j.up = false; this.y = 0; this.emit({ type: 'land' }); } else this.y = 4 * HERO.jump * k * (1 - k); }
    if (w) { w.t += dt; if (w.t >= w.wait + w.len - (w.blow ? SWING.land : 0)) this.swing = null; }
    if (l.t < LEAPT) { const k = l.t < LEAP.out ? l.t / LEAP.out : l.t < BACK ? 1 : 1 - (l.t - BACK) / LEAP.back, e = k * k * (3 - 2 * k), thrown = l.what === 'throw'; this.z = (thrown ? REACH.throwZ : REACH.z) * e; this.y = thrown ? 0 : REACH.y * e; } else { this.z = 0; if (!j.up) this.y = 0; }
    this.x += (this.lane * LANE - this.x) * (1 - Math.exp(-14 * dt));
  }

  // ───────────── small things
  private emit(e: DuelEvent) { this.events.push(e); }
  private stop(ms: number) { this.stopUntil = Math.max(this.stopUntil, this.real + ms); }
  private slow(how: readonly [number, number]) { let s = this.slows[0]; for (const q of this.slows) if (q.until < s.until) s = q; s.pace = how[0]; s.until = this.real + how[1]; }
  private say(id: keyof typeof LINES, sure = false) {
    if (!sure && (this.real - this.saidAt < SAY.every * 1000 || this.said.has(id) || this.rnd() < 0.5)) return;
    this.saidAt = this.real; this.said.add(id); this.emit({ type: 'say', who: 'enemy', text: LINES[id], ms: SAY.ms });
  }
  private hint(): DuelView['hint'] {
    if (this.state !== 'play') return null;
    if (this.stage === 'great') return this.ready ? 'strike' : 'raise';
    if (this.stage === 'open') return this.wants('counter') || (this.act === 2 && this.got === 0) ? (this.chance!.what === 'throw' ? 'throw' : 'counter') : null;
    const d = this.current; return d && d.answered === null && d.meet === Infinity && d.told < Infinity ? ANSWERS[d.kind][0] : null;
  }
  private write() {
    const v = this.view, h = v.hero, w = this.swing, t = this.time, g = v.dragon, s = this.stage, stay = t - this.stageAt;
    v.now = this.now; v.time = t; v.pace = this.paused ? 0 : this.pace; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null; v.act = this.act; v.got = this.got; v.need = NEED[this.act]; v.streak = this.streak; v.way = this.way; v.hint = this.hint();
    if (s === 'great' || s === 'launch') { v.great ??= { lift: 0, ready: false }; v.great.lift = this.lift; v.great.ready = this.ready; } else v.great = null;
    // The youngest attack is the dragon's own, unless it is something that has already left him.
    const top = this.things.at(-1), own = top && (top.stage !== 'over' || top.kind === 'claw' || top.kind === 'tail' || top.kind === 'breath') ? top : null, loose = v.loose as AttackView[]; let n = 0;
    for (const d of this.things) if (d !== own) loose[n] = this.show(d, loose[n++]); loose.length = n; g.attack = own ? this.show(own, g.attack ?? undefined) : null;
    let act: DragonAct = 'idle', since = stay, len = this.stageLen;
    if (this.state === 'won' || s === 'launch') { act = 'friend'; len = GREAT.launch; } else if (s === 'great') act = 'tired'; else if (s === 'arrive' || s === 'thrown' || s === 'hurt' || s === 'fall') act = s; else if (s === 'laugh' || s === 'closed') { act = 'recover'; if (s === 'laugh') len = STAGE.laugh; }
    else if (s === 'sunBack') act = 'thrown';
    // The plate stays open until the blow is there.
    else if (this.chance) { act = 'open'; since = t - (this.chance.until - this.chance.len); len = this.chance.len; } else if (own && s === 'series') { act = 'attack'; since = own.t; len = own.len; }
    g.act = act; g.since = since; g.k = clamp(len > 0 && len < Infinity ? since / len : 0); g.off = this.off; g.hurt.since = this.real - this.hurtAt; g.hurt.power = this.power; g.hurt.by = this.by;
    const c = this.chance; if (c && (s === 'open' || s === 'counter')) { const o = g.chance ??= { what: c.what, plate: 0, side: 1, left: 0, k: 0 }; o.what = c.what; o.plate = c.plate; o.side = c.side; o.left = Math.max(0, c.until - t); o.k = clamp(o.left / c.len); } else g.chance = null;
    let a: HeroView['act'] = s === 'advance' ? 'run' : 'stand', at = s === 'advance' ? stay : this.modeT, k = s === 'advance' ? clamp(stay / ADVANCE) : 0, blow: HeroView['blow'] = null;
    if (this.mode !== 'play') { a = this.mode; k = clamp(at / 1.2); }
    else if (this.hurtT < HERO.hurt) { a = 'hurt'; at = this.hurtT; k = at / HERO.hurt; }
    else if (this.leap.t < LEAPT) { a = 'counter'; at = this.leap.t; k = at / LEAPT; blow = this.leap.what; }
    // A blow that waits for its claw is a longer wind-up: the blade lands exactly at the touch.
    else if (w) { a = 'slash'; at = !w.blow ? w.t : w.t < w.wait ? SWING.land * w.t / w.wait : SWING.land + w.t - w.wait; k = clamp(at / w.len); blow = w.blow; }
    else if (this.jump.up) { a = 'jump'; at = this.jump.t; k = at / HERO.airtime; }
    else if (this.dash.t < HERO.dash) { a = 'dash'; at = this.dash.t; k = at / HERO.dash; }
    else if (this.duck.on) { a = 'duck'; at = this.duck.t; k = clamp(at / 0.15); }
    else if (this.raise.up) { a = 'raise'; at = this.raise.t; k = clamp(at / 0.3); }
    h.x = this.x; h.y = this.y; h.z = this.z; h.act = a; h.since = at; h.k = clamp(k); h.dir = this.dash.dir; h.shield = this.shield.on; h.shieldFor = this.shield.on ? this.shield.t : 0; h.degrees = this.degrees; h.blow = blow; h.heat = this.heat; h.lit = this.lit; h.hearts = Math.max(0, this.hearts); h.safe = this.mode === 'play' && this.real < this.safeUntil; h.lean = this.lean;
  }
  private show(d: Thing, o = {} as AttackView): AttackView {
    o.id = d.id; o.kind = d.kind; o.stage = d.stage; o.since = d.t; o.k = clamp(d.t / Math.max(1e-6, d.len)); o.left = d.touch - this.time; o.total = d.touch - d.start; o.from = d.from; o.lane = d.lane; o.nth = d.nth; o.of = d.of; o.x = d.at.x; o.y = d.at.y; o.z = d.at.z; o.answered = d.answered; o.perfect = d.perfect; return o;
  }
}
