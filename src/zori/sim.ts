/**
 * The rules of the fight of level 5 (docs/ZORI.md). Pure and deterministic: no DOM, no clock; chance comes from the seed.
 * push() every sample, tick(now) once per picture, read `view` (ONE object, written again and again), drain() the events. Same three clocks as src/manechin/sim.ts:
 * `now` (epoch), `real` = now without the pauses (moves are judged by it), `time` = fight seconds, bent by `pace`.
 *
 * A part is a row of passes (tuning.ts, COURSE). Getting out of the way opens a `ride`: time hangs, and one blow, begun anywhere between the start of the move and half a second after its end, before or after the touch, strikes a plate off.
 * No blow: the same pass comes again; after TIME.patience of them the plate falls by itself. No dodge: a heart.
 */
import { clamp, random } from '../comun/util.ts';
import { CAMERA_LOST, CHAINS, COURSE, FEEL, HEARTS, HERO, LINES, PLATES, RIDE, SAY, STEP_MS, TIME, numbers, type Line, type Numbers, type Step } from './tuning.ts';
import { ANSWER, combo, type Ask, type BallView, type DawnEvent, type DawnRules, type DawnStats, type DawnView, type HeroAct, type Intent, type Part, type Plate, type RideView, type Scene, type Side, type ThiefView } from './types.ts';

const NEVER = -1e9;
interface Due { step: Step; ask: Ask; start: number; touch: number; warn: number; shown: boolean; hint: number; wants: boolean; spat: boolean; thief: Mut<ThiefView> | null }
type Mut<T> = { -readonly [K in keyof T]: T[K] };
interface Ride { due: Due; at: number; began: number; until: number; struckAt: number; landed: boolean; missed: boolean; view: RideView }

/** From here on `hurt` is only the swaying after it. */
const STAGGER = 0.5;
export class Dawn implements DawnRules {
  readonly view: DawnView;
  private readonly n: Numbers; private readonly body: boolean; private readonly only: boolean; private readonly rnd: () => number; private readonly own: readonly Step[] | null;
  private readonly stats: DawnStats = { seconds: 0, dodges: 0, perfect: 0, strikes: 0, passes: 0, returned: 0, heartsLost: 0, retries: 0, stars: 3 };
  private events: DawnEvent[] = [];
  private now = 0; private real = 0; private time = 0; private skew = 0; private started = false; private state: 'play' | 'lost' | 'won' = 'play';
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null; private resumedAt = NEVER; private bad = NaN; private good = NaN; private lastT = -Infinity;
  private pace = 1; private stopUntil = 0; private slowPace = 1; private slowUntil = 0;
  // the course
  private part: Part; private scene: Scene = 'intro'; private sceneT = 0; private tries = 0; private steps: readonly Step[] = []; private at = 0; private due: Due | null = null; private contact: { due: Due; at: number } | null = null;
  private lastTouch = NEVER; private lastAsk: Ask | null = null; private readonly done: Record<'jump' | 'duck', number[]> = { jump: [], duck: [] }; private wasShield = false; private calm = false; private misses = 0; /** the last blow of a part is seen to its end before the next begins; from the top of it he falls onto the back */ private closing = Infinity; private ride: Ride | null = null; private slow = false; private dizzyAt = NEVER; private hitAt = NEVER; private lastAt = Infinity;
  private readonly off = Object.fromEntries(PLATES.map((p) => [p, false])) as Record<Plate, boolean>; private readonly ball: BallView = { act: 'none', since: 0, left: 0 }; private jetAt = NEVER; private side: Side = 1;
  private run = 0; private chains = 0; private readonly thieves: Mut<ThiefView>[] = []; private ids = 0;
  // what the player knows
  private readonly seen = new Map<Ask, number>(); private readonly sore = new Set<Ask>(); private struck = 0; private saidAt = NEVER; private readonly said = new Set<Line>();
  // the hero
  private y = 0; private lean = 0; private hearts: number = HEARTS; private safeUntil = 0; private mode: 'play' | 'down' | 'won' = 'play'; private modeT = 0; private hurtT = 99;
  private readonly jump = { began: NEVER, t: 99, len: HERO.airtime as number, up: false }; private readonly duck = { on: false, from: NEVER, to: NEVER, t: 0 }; private readonly shield = { on: false, from: NEVER, to: NEVER, t: 0 };
  private wantJump = NEVER; private wantAt = 0; private readonly cut = { began: NEVER, degrees: -90, used: true, t: 99 };

  constructor(o: { seed: number; part?: Part; /** ends after this part */ only?: boolean; body?: boolean; /** another row of passes, for the measurements */ course?: readonly Step[] }) {
    this.body = !!o.body; this.n = numbers(this.body); this.only = !!o.only || !!o.course; this.own = o.course ?? null; this.part = o.part ?? 0; this.rnd = random(o.seed * 2654435 + 71);
    for (let p = 0; p < this.part; p++) for (const s of COURSE[p as Part]) if (s.off) this.off[s.off] = true;
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, part: this.part, scene: 'intro', sceneSince: 0, progress: 0,
      hero: { y: 0, act: 'move', since: 0, k: 0, degrees: -90, hearts: HEARTS, safe: false, lean: 0, shield: false },
      dragon: { ask: null, left: 9, warn: 1, was: null, gone: 9, side: 1, back: false, dizzy: 99, slow: false, hit: 99, off: this.off, plates: 0 },
      ball: this.ball, jet: -1, ride: null, run: 0, chains: 0, thieves: this.thieves, hint: null, hintLeft: 0, sword: null, stats: this.stats };
    this.write();
  }
  start(now: number) { if (this.started) return; this.started = true; this.now = this.real = this.resumedAt = now; this.enter(this.part); this.write(); }
  drain() { const e = this.events; this.events = []; return e; }

  // ───────────── input
  push(i: Intent) {
    if (!this.started || i.t <= this.lastT) return;
    this.lastT = i.t; this.view.sword = i.sword; this.watch(i);
    if (this.paused || i.t < this.resumedAt) return;
    this.apply(i.trouble ? { ...i, dash: null, jump: null, slash: null } : i, i.t - this.skew); this.resolve(); this.strike();
  }
  private watch(i: Intent) {
    if (i.trouble) { this.good = NaN; if (Number.isNaN(this.bad)) this.bad = i.t; else if (i.t - this.bad > CAMERA_LOST.badMs && !this.paused) this.halt(Math.max(this.now, i.t), i.trouble); }
    else { this.bad = NaN; if (Number.isNaN(this.good)) this.good = i.t; if (this.paused && this.paused.why !== 'user' && i.t - this.good >= CAMERA_LOST.goodMs) this.resume(Math.max(this.now, i.t)); }
  }
  pause(now: number, why: 'user') { this.halt(now, why); }
  private halt(now: number, why: 'missing' | 'close' | 'user') {
    if (this.paused) { if (why === 'user') this.paused.why = why; this.write(); return; }
    if (!this.started || this.state !== 'play') return;
    this.advance(now); if (this.state !== 'play') return; this.paused = { at: this.now, why }; this.emit({ type: 'pause' }); this.write();
  }
  resume(now: number) {
    if (!this.paused) return;
    now = Math.max(now, this.paused.at); this.skew += now - this.paused.at; this.now = this.resumedAt = now; this.paused = null; this.bad = this.good = NaN; this.wantJump = NEVER; this.cut.used = true;
    this.safeUntil = Math.max(this.safeUntil, this.real + CAMERA_LOST.peace * 1000);
    // nothing that was on its way hits somebody who has just come back: it comes again, slowly
    if (this.scene === 'play' && !this.ride) { this.clear(); this.plan(0.4, true); }
    this.emit({ type: 'resume' }); this.write();
  }
  retry(now: number) {
    if (this.state !== 'lost') return;
    this.advance(now); this.now = this.resumedAt = Math.max(this.now, now); this.state = 'play'; this.tries++; this.stats.retries++; this.emit({ type: 'retry' });
    this.clear(); this.hearts = HEARTS; this.mode = 'play'; this.hurtT = 99; this.duck.on = this.shield.on = this.jump.up = false; this.y = 0; this.wantJump = NEVER; this.cut.used = true; this.misses = 0;
    // what is off stays off: the pass at which he fell comes again
    this.scene = 'play'; this.sceneT = 0; this.safeUntil = this.real + 800; this.plan(0.7, true); this.say('again', true); this.write();
  }
  private apply(i: Intent, t: number) {
    this.lean = i.lean; if (this.mode !== 'play') return; const d = this.duck, g = this.shield;
    if (i.duck !== d.on) { d.on = i.duck; if (i.duck) { d.t = 0; d.from = t - this.n.heldAgoMs; d.to = Infinity; this.emit({ type: 'duck' }); } else d.to = Math.max(t, d.from + HERO.duckMs); }
    if (i.shield !== g.on) { g.on = i.shield; if (i.shield) { g.t = 0; g.from = t - this.n.heldAgoMs; g.to = Infinity; } else g.to = t; this.emit({ type: 'shield', on: i.shield }); }
    if (i.jump) { this.wantJump = t - i.jump.ago; this.wantAt = this.real; }
    this.hop();
    if (i.slash) { this.cut.began = t - i.slash.ago; this.cut.degrees = i.slash.degrees; this.cut.used = false; if (!this.ride || this.ride.struckAt > 0) { this.cut.t = 0; this.emit({ type: 'slash', degrees: i.slash.degrees }); } }
  }
  private hop() {
    if (this.wantJump === NEVER) return; if (this.real - this.wantAt > this.n.bufferMs) { this.wantJump = NEVER; return; } const j = this.jump; if (j.up) return;
    const d = this.due, need = d?.shown && ANSWER[d.ask] === 'jump' ? d.touch - this.time + 0.24 : 0; j.began = this.wantJump; j.t = 0; j.up = true; j.len = need > HERO.airtime && need < HERO.hang + 0.2 ? Math.min(HERO.hang, need) : HERO.airtime; this.wantJump = NEVER; this.emit({ type: 'jump' });
  }

  // ───────────── the course
  private enter(part: Part) {
    this.part = part; this.steps = this.own ?? COURSE[part]; this.at = 0; this.misses = 0; this.clear(); this.scene = 'intro'; this.sceneT = 0; this.lastTouch = NEVER; if (part === 2) this.run = this.chains = 0;
    if (part && !this.only) this.hearts = Math.max(this.hearts, HEARTS - 1);
    this.emit({ type: 'part', index: part }); if (part === 2) this.emit({ type: 'board' }); this.say(part === 0 ? 'hello' : part === 1 ? 'hunt' : 'board', true);
  }
  private get mercy() { return Math.min(this.n.mercyMax, this.tries * this.n.mercy); }
  private clear() { this.due = this.contact = this.ride = null; this.closing = Infinity; this.jetAt = NEVER; if (this.ball.act === 'fly') this.ball.act = 'none'; this.lastAt = Infinity; for (const t of this.thieves) if (t.act === 'hold') { t.act = 'laugh'; t.since = 0; } }
  /** The next pass; `after`: not before so many seconds from now. */
  private plan(after = 0, calm = false) {
    const s = this.steps[this.at]; if (!s) { this.over(); return; }
    const n = this.n, p = this.part, seen = this.seen.get(s.ask) ?? 0, slow = this.slow && combo(s.ask) ? n.dizzy : 0, warn = (seen === 0 ? n.first : seen === 1 ? n.second : calm ? n.calm : n.warn[p]!) + this.mercy + slow;
    const back = !!s.back && this.misses === 0 && !calm, shield = !combo(s.ask), space = (back ? n.back : shield || this.wasShield ? n.shield : n.space[p]!) + this.mercy + slow, tired = combo(s.ask) ? this.done[ANSWER[s.ask] as 'jump' | 'duck'].at(-TIME.often) ?? NEVER : NEVER, touch = Math.max(this.time + after + warn, this.lastTouch + space, this.time + (tired + 60500 - this.real) / 1000);
    if (!back) this.side = -this.side as Side; let thief: Mut<ThiefView> | null = null;
    if (s.ask === 'up' || s.ask === 'down') { thief = { id: ++this.ids, ask: s.ask, side: this.side, left: touch - this.time, act: 'hold', since: 0, degrees: 0 }; this.thieves.push(thief); if (this.thieves.length > 4) this.thieves.shift(); }
    this.due = { step: back ? s : { ...s, back: false }, ask: s.ask, start: touch - warn, touch, warn, shown: false, hint: NEVER, wants: seen < n.hint.times || this.sore.has(s.ask) || this.misses > 0, spat: false, thief };
  }
  private course() {
    if (this.scene === 'intro') { if (this.sceneT >= TIME.intro[this.part]!) { this.to('play'); this.plan(); } return; }
    if (this.scene === 'last') { if (this.time >= this.lastAt) this.freed('self'); return; }
    if (this.scene === 'sun') { if (this.sceneT >= TIME.sun) { this.to('friend'); this.emit({ type: 'dawn' }); this.say('friend', true); this.win(); } return; }
    if (this.scene !== 'play') return; if (this.real >= this.closing) { this.closing = Infinity; this.over(); return; }
    const d = this.due; if (d) {
      const left = d.touch - this.time;
      if (!d.shown && this.time >= d.start) { d.shown = true; this.seen.set(d.ask, (this.seen.get(d.ask) ?? 0) + 1); this.emit({ type: 'warn', ask: d.ask, seconds: left, back: !!d.step.back }); }
      if (d.shown && d.wants && d.hint === NEVER && left <= this.n.hint.lead) d.hint = this.real;
      if (d.ask === 'ball') { if (!d.spat && left <= TIME.fly) { d.spat = true; this.ball.act = 'fly'; this.ball.since = 0; this.emit({ type: 'spit' }); } this.ball.left = left; }
      if (d.ask === 'jet' && !d.spat && left <= 0.45) { d.spat = true; this.emit({ type: 'blow' }); }
      if (left <= 0) { this.due = null; this.lastTouch = this.time; this.lastAsk = d.ask; this.wasShield = !combo(d.ask); this.emit({ type: 'pass', ask: d.ask }); if (combo(d.ask)) { this.stats.passes++; this.done[ANSWER[d.ask] as 'jump' | 'duck'].push(this.real); } if (d.ask === 'jet') this.jetAt = this.time; this.contact = { due: d, at: this.real }; this.resolve(); }
    }
    const r = this.ride; if (r && !r.landed) {
      if (r.struckAt > 0) { if (this.real >= r.struckAt + RIDE.landMs) this.land(r); }
      else if (!r.missed && this.real > this.until(r)) { r.missed = true; this.ride = null; this.emit({ type: 'miss', ask: r.due.ask }); this.lost(r.due); }
    }
    if (r?.landed && this.real > r.struckAt + RIDE.len.jump * 1000) this.ride = null;
  }
  /** The pass is spoilt: it comes again, or the plate has had enough and falls. */
  private lost(d: Due) {
    if (d.thief) { d.thief.act = 'laugh'; d.thief.since = 0; } this.slow = false;
    if (++this.misses < TIME.patience) { this.say('miss'); this.plan(); return; }
    this.misses = 0; if (d.step.off) this.off[d.step.off] = true; if (d.thief) { this.chains++; d.thief.act = 'free'; } this.emit({ type: 'loose', ask: d.ask, plate: d.step.off ?? null }); this.at++; this.plan();
  }
  private over() {
    if (this.part === 2) { this.to('last'); this.lastAt = this.time + TIME.last; this.emit({ type: 'last' }); this.say('last', true); return; }
    if (this.only) { this.win(); return; }
    this.enter((this.part + 1) as Part);
  }
  private freed(by: 'you' | 'self') { this.lastAt = Infinity; this.chains = CHAINS + 1; this.to('sun'); this.bend(FEEL.free); this.emit({ type: 'free', by }); }
  private win() { this.state = 'won'; this.mode = 'won'; this.modeT = 0; const h = this.stats.heartsLost; this.stats.stars = h <= 1 ? 3 : h <= 4 ? 2 : 1; this.emit({ type: 'won' }); }

  // ───────────── the fair judgement
  private judge(d: Due, at: number): { began: number } | null {
    const n = this.n, late = at + n.lateMs, told = d.hint - 50, a = ANSWER[d.ask]; let began: number, ok: boolean;
    if (a === 'jump') { began = this.jump.began; ok = at - began <= this.jump.len * 1000 + n.jumpKeepMs; if (this.wantJump > began) { began = this.wantJump; ok = true; } }
    else if (a === 'duck') { began = this.duck.from; ok = at <= this.duck.to + n.keepMs; }
    else { began = this.shield.from; ok = at <= this.shield.to + n.keepMs * 0.5; }
    return began <= late && (ok || (a !== 'shield' && d.hint !== NEVER && began >= told)) ? { began } : null;
  }
  /** Settles the touch: at once when he has answered, else when no late sample can come any more. */
  private resolve() {
    const c = this.contact; if (!c) return; const { due: d, at } = c, got = this.judge(d, at); if (!got && this.real < at + this.n.graceMs + this.n.lateMs) return; this.contact = null;
    if (got) {
      const perfect = Math.abs(at - got.began) <= this.n.perfectMs; this.stats.dodges++; if (perfect) this.stats.perfect++; this.sore.delete(d.ask); this.emit({ type: 'evade', ask: d.ask, perfect });
      if (combo(d.ask)) { this.ride = { due: d, at, began: got.began, until: 0, struckAt: 0, landed: false, missed: false, view: { ask: d.ask, since: 0, k: 1, struck: -1, degrees: -90, perfect } }; this.strike(); return; }
      if (d.ask === 'ball') { const back = at - got.began <= this.n.parryMs; this.ball.act = back ? 'back' : 'stopped'; this.ball.since = 0; this.emit(back ? { type: 'return' } : { type: 'stop', ask: 'ball' }); if (back) { this.stats.returned++; this.slow = this.part < 2; if (this.part < 2) this.dizzyAt = this.time + 0.45; this.bend(FEEL.returned); this.stop(70); } }
      else this.emit({ type: 'stop', ask: 'jet' });
      this.at++; this.plan(); return;
    }
    // a camera may miss a small jump when the blow began a moment before it: who struck in time is not punished for that
    const cut = this.cut; if (this.body && combo(d.ask) && !cut.used && cut.began >= at - this.n.beforeMs && cut.began <= at + this.n.lateMs) { cut.used = true; this.sore.add(d.ask); this.hurtT = HERO.hurt * STAGGER; this.safeUntil = this.real + HERO.safeMs * 0.5; this.stop(60); this.emit({ type: 'spared', ask: d.ask }); this.lost(d); return; }
    if (this.real < this.safeUntil) { if (d.ask === 'ball') this.ball.act = 'none'; if (!combo(d.ask)) { this.at++; this.plan(); } else this.lost(d); return; }
    this.sore.add(d.ask); this.stats.heartsLost++; this.hearts--; this.hurtT = 0; this.safeUntil = this.real + HERO.safeMs; this.jump.up = false; this.y = 0; this.cut.used = true; this.stop(FEEL.hurtStopMs); this.bend(FEEL.hurt); if (d.ask === 'ball') this.ball.act = 'none'; if (d.thief) { d.thief.act = 'laugh'; d.thief.since = 0; }
    this.emit({ type: 'hurt', ask: d.ask, hearts: this.hearts }); this.slow = false;
    if (this.hearts <= 0) { this.state = 'lost'; this.mode = 'down'; this.modeT = 0; this.bend(FEEL.lost); this.emit({ type: 'lost' }); return; }
    this.say('hurt'); if (!combo(d.ask)) this.at++; this.plan(this.n.afterHurt, true);
  }
  /** Until when (real ms) the blow of this pass is waited for: the end of the move and about half a second. */
  private until(r: Ride) {
    const n = this.n, most = r.at + n.longestMs; if (ANSWER[r.due.ask] === 'jump') return Math.min(most, Math.max(r.began + n.jumpMs, r.at + 500));
    return Math.min(most, Math.max(this.duck.to + n.riseMs, r.at + 500));
  }
  /** One blow, whenever it came: with the move, at the top, or just after. */
  private strike() {
    const c = this.cut, r = this.ride; if (c.used) return;
    if (this.scene === 'last' && this.sceneT > 0.5) { c.used = true; this.freed('you'); return; }
    if (!r) { if (!this.contact && this.real - c.began > this.n.longestMs + 900) c.used = true; return; }
    if (r.struckAt > 0 || r.missed) return; if (c.began < r.began - this.n.beforeMs || c.began > this.until(r)) { if (c.began < r.began) c.used = true; return; }
    c.used = true; r.struckAt = Math.max(this.real, r.at + 60); r.view.degrees = c.degrees;
  }
  private land(r: Ride) {
    const d = r.due, s = d.step; r.landed = true; this.struck++; this.stats.strikes++; this.misses = 0; this.slow = false; this.hitAt = this.time; if (s.off) this.off[s.off] = true; if (d.thief) { d.thief.act = 'hit'; d.thief.since = 0; d.thief.degrees = r.view.degrees; this.chains++; }
    this.jump.up = false; this.y = 0; this.stop(RIDE.stopMs); this.bend(RIDE.after); this.emit({ type: 'hit', ask: d.ask, plate: s.off ?? null, degrees: r.view.degrees, perfect: r.view.perfect, nth: this.struck });
    if (s.off === 'horn') this.say('horn'); if (this.part === 2) this.say('thief'); this.at++; if (this.at >= this.steps.length && this.part < 2) this.closing = this.real + (this.part ? 520 : RIDE.len.jump * 1000 - 200); else this.plan(this.at >= this.steps.length ? 0 : 0.3);
  }

  // ───────────── time
  tick(now: number) { if (!this.started || this.paused) { this.view.now = now; return; } this.advance(now); this.write(); }
  private advance(now: number) {
    let left = Math.min(250, now - this.now); if (left <= 0) return; this.real += now - this.now - left; this.now = now;
    while (left > 0) { const ms = Math.min(STEP_MS, left); left -= ms; this.real += ms; this.step(ms / 1000); }
  }
  private step(dt: number) {
    const r = this.ride, hang = !!r && !r.landed && !r.missed; this.pace = this.real < this.stopUntil ? 0 : hang ? RIDE.pace : this.real < this.slowUntil ? this.slowPace : 1; const s = dt * this.pace; this.time += s; this.sceneT += s; if (this.state === 'play') this.stats.seconds += dt;
    this.ball.since += s; if ((this.ball.act === 'back' && this.ball.since > 0.45) || (this.ball.act === 'stopped' && this.ball.since > 0.6)) { if (this.ball.act === 'back') { this.emit({ type: 'dizzy' }); if (this.part < 2) this.say('dizzy'); } this.ball.act = 'none'; }
    if (this.part === 2 && (this.scene === 'play' || this.scene === 'intro' && this.sceneT > 1.9)) this.run += TIME.speed * s; for (const t of this.thieves) { t.left -= s; t.since += s; }
    this.duck.t += dt; this.shield.t += dt; this.hurtT += s; this.modeT += s; this.cut.t += dt; const j = this.jump;
    if (j.up) { j.t += hang ? s : dt * Math.min(1, this.pace * 2); const k = j.t / j.len; if (k >= 1) { j.up = false; this.y = 0; this.emit({ type: 'land' }); } else this.y = HERO.jump * (1 - Math.abs(2 * k - 1) ** (j.len > HERO.airtime ? 2.8 : 2)); }
    if (this.state === 'play') { this.course(); this.resolve(); this.strike(); this.hop(); }
  }
  private to(s: Scene) { this.scene = s; this.sceneT = 0; }
  private stop(ms: number) { this.stopUntil = Math.max(this.stopUntil, this.real + ms); }
  private bend([pace, ms]: readonly [number, number]) { this.slowPace = pace; this.slowUntil = Math.max(this.stopUntil, this.real) + ms; }
  private emit(e: DawnEvent) { this.events.push(e); }
  private say(l: Line, now = false) { if (!now && (this.said.has(l) || this.real - this.saidAt < SAY.everySec * 1000)) return; this.said.add(l); this.saidAt = this.real; this.emit({ type: 'say', text: LINES[l], ms: SAY.ms }); }

  // ───────────── what the others see
  private act(): [HeroAct, number, number] {
    if (this.mode === 'won') return ['won', this.modeT, clamp(this.modeT / 4)]; if (this.mode === 'down') return ['down', this.modeT, clamp(this.modeT / 1.2)];
    if (this.hurtT < HERO.hurt) return ['hurt', this.hurtT, this.hurtT / HERO.hurt]; if (this.jump.up) return ['jump', this.jump.t, this.jump.t / this.jump.len];
    if (this.duck.on || (this.real < this.duck.to && this.duck.to !== Infinity && this.duck.from > NEVER)) return ['duck', this.duck.t, clamp(this.duck.t / 0.2)];
    if (this.shield.on) return ['shield', this.shield.t, clamp(this.shield.t / 0.15)]; if (this.cut.t < HERO.slash) return ['slash', this.cut.t, this.cut.t / HERO.slash]; return ['move', this.time, 0];
  }
  private write() {
    const v = this.view, h = v.hero, g = v.dragon, [act, since, k] = this.act(), d = this.due, r = this.ride;
    v.now = this.now; v.time = this.time; v.pace = this.paused ? 0 : this.pace; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null; v.part = this.part; v.scene = this.scene; v.sceneSince = this.sceneT;
    v.progress = this.scene === 'intro' ? 0 : this.scene === 'play' ? this.at / (this.steps.length + (this.part === 2 ? 1 : 0)) : 1;
    h.y = this.y; h.act = act; h.since = since; h.k = clamp(k); h.degrees = this.cut.degrees; h.hearts = this.hearts; h.safe = this.real < this.safeUntil; h.lean = this.lean; h.shield = this.shield.on;
    if (d) { g.ask = d.ask; g.left = d.touch - this.time; g.warn = d.warn; g.back = !!d.step.back; } else { g.ask = this.contact?.due.ask ?? null; g.left = this.contact ? this.contact.due.touch - this.time : 9; g.back = false; }
    if (this.lastTouch > NEVER) g.gone = this.time - this.lastTouch; else g.gone = 99; g.was = this.lastTouch > NEVER ? this.lastAsk : null;
    g.side = this.side; g.dizzy = this.time - this.dizzyAt; g.slow = this.slow; g.hit = this.time - this.hitAt; g.plates = PLATES.reduce((n, p) => n + +this.off[p], 0);
    v.jet = this.time - this.jetAt < TIME.jet ? this.time - this.jetAt : -1; v.run = this.run; v.chains = this.chains;
    if (r) { const w = r.view; w.since = (this.real - r.at) / 1000; w.k = clamp((this.until(r) - this.real) / Math.max(1, this.until(r) - r.at)); w.struck = r.landed ? (this.real - r.struckAt - RIDE.landMs) / 1000 : -1; v.ride = w; } else v.ride = null;
    v.hint = null; v.hintLeft = 0;
    if (this.state === 'play' && !this.paused) {
      if (this.scene === 'last' && this.sceneT > 0.6) { v.hint = 'strike'; v.hintLeft = Infinity; } else if (r && !r.landed && r.struckAt === 0 && (this.struck < 3 || r.due.wants) && this.real - r.at > 150) { v.hint = 'strike'; v.hintLeft = Infinity; } else if (d && d.hint !== NEVER) { v.hint = ANSWER[d.ask]; v.hintLeft = d.touch - this.time; }
    }
  }
}
