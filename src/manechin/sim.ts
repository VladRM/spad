/**
 * The rules of level 1 (docs/MANECHIN.md). Pure and deterministic: no DOM, no clock; chance comes from the seed.
 * push() every sample, tick(now) once per picture, read `view` (ONE object, written again and again), drain() the events. Same three clocks as src/garzi/sim.ts:
 * `now` (epoch), `real` = now without the pauses (moves are judged by it), `time` = fight seconds, bent by `pace`.
 *
 * A part is a row of links (tuning.ts, COURSE). A link: one thing to get out of the way of (two in the very last), then that arm jams beside the hero and one blow tears a piece off it; a piston shakes a piece off by itself.
 * Two kindnesses: time waits for a move that is new or was just missed (WAIT), and whoever answers early is not kept waiting (`answer`).
 */
import { clamp, random, towards } from '../comun/util.ts';
import { CAMERA_LOST, COURSE, CRACKS, FEEL, HEARTS, HERO, JUNK, LINES, MOVES, PISTON, SAY, SHED, STEP_MS, SWING, TIME, WAIT, numbers, type Line, type Link, type Numbers } from './tuning.ts';
import { ANSWER, type Answer, type ArmAct, type ArmView, type Ask, type Blow, type DummyEvent, type DummyRules, type DummyStats, type DummyView, type HeroAct, type Intent, type Part, type Piece, type PistonView, type Scene, type Side } from './types.ts';

const NEVER = -1e9;
interface Due { ask: Ask; arm: ArmView | null; from: Side; start: number; touch: number; shown: boolean; /** real ms at which the sign began / at which the answer was shown */ shownAt: number; hint: number; wants: boolean; /** time stands still for it */ waits: boolean; /** when the right move began, once he has made it */ answered: number; last: boolean; nth: number }
interface Contact { due: Due; at: number }
interface Chance { arm: ArmView | null; until: number; len: number; wants: boolean }
interface Swing { t: number; land: number; len: number; blow: Blow; degrees: number; landed: boolean; chance: Chance | null }

export class Dummy implements DummyRules {
  readonly view: DummyView;
  private readonly n: Numbers; private readonly body: boolean; private readonly only: boolean; private readonly rnd: () => number;
  private readonly stats: DummyStats = { seconds: 0, dodges: 0, perfect: 0, pieces: 0, cracks: 0, heartsLost: 0, retries: 0, stars: 3 };
  private events: DummyEvent[] = [];
  private now = 0; private real = 0; private time = 0; private skew = 0; private started = false; private state: 'play' | 'lost' | 'won' = 'play';
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null; private resumedAt = NEVER; private bad = NaN; private good = NaN; private lastT = -Infinity;
  private pace = 1; private stopUntil = 0; private slowPace = 1; private slowUntil = 0;
  // the course
  private part: Part; private scene: Scene = 'intro'; private sceneT = 0; private tries = 0;
  private readonly arms: ArmView[]; private readonly piston: PistonView = { act: 'up', since: 0, left: 0, x: 0 };
  private links: Link[] = []; private at = 0; /** asks of the link already done */ private done = 0; private nextAt = Infinity; private calm = false; private misses = 0; private readonly fails = new Map<Ask, number>(); private shed: { arm: ArmView; at: number } | null = null; private lastTouch = NEVER; private waiting = false;
  private queue: Due[] = []; private contacts: Contact[] = []; private jam: { arm: ArmView; at: number } | null = null; private chance: Chance | null = null; private lastSide: Side = 1; private junk = 0; private pistonSide: Side = 1;
  private cracks = 0; private openUntil = Infinity; private whirl = 0; private z = 0;
  // what the player knows
  private readonly seen = new Map<Ask, number>(); private readonly sore = new Set<Ask>(); private struck = 0; private saidAt = NEVER; private readonly said = new Set<Line>();
  // the hero
  private x = 0; private y = 0; private lean = 0; private hearts: number = HEARTS; private safeUntil = 0; private mode: 'play' | 'down' | 'won' = 'play'; private modeT = 0; private hurtT = 99; private held: -1 | 0 | 1 = 0;
  private readonly dash = { dir: 1 as Side, began: NEVER, t: 99 }; private readonly jump = { began: NEVER, t: 99, len: HERO.airtime as number, up: false }; private readonly duck = { on: false, from: NEVER, to: NEVER, t: 0 };
  private readonly want = { dash: null as Side | null, dashBegan: 0, dashAt: 0, jump: false, jumpBegan: 0, jumpAt: 0, slash: false, slashAt: 0, degrees: 0 };
  private swing: Swing | null = null; private lastAnswer: Answer = 'jump';

  constructor(o: { seed: number; part?: Part; /** ends after this part */ only?: boolean; body?: boolean }) {
    this.body = !!o.body; this.n = numbers(this.body); this.only = !!o.only; this.part = o.part ?? 0; this.rnd = random(o.seed * 2654435 + 71);
    this.arms = [[1, 0], [-1, 0], [-1, 1], [1, 1]].map(([side, row], id) => ({ id, side: side as Side, row: row as 0 | 1, act: 'idle', since: 9, ask: 'low', from: side as Side, left: 9, jams: false, has: { glove: true, fore: true, upper: true }, junk: null }));
    // what the parts before have taken off him
    for (let p = 0; p < this.part; p++) for (const l of COURSE[p as Part]) this.strip(this.arms[l.arm]!, l.off);
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, part: this.part, scene: 'intro', sceneSince: 0, progress: 0,
      hero: { x: 0, y: 0, act: 'move', since: 0, k: 0, dir: 1, blow: null, degrees: 0, hearts: HEARTS, safe: false, lean: 0 }, arms: this.arms, piston: this.piston,
      robot: { z: 0, whirl: 0, cracks: 0 }, chance: null, waiting: false, hint: null, hintLeft: 0, sword: null, stats: this.stats };
    this.write();
  }
  start(now: number) { if (this.started) return; this.started = true; this.now = this.real = this.resumedAt = now; this.enter(this.part); this.write(); }
  drain() { const e = this.events; this.events = []; return e; }

  // ───────────── input
  push(i: Intent) {
    if (!this.started || i.t <= this.lastT) return;
    this.lastT = i.t; this.view.sword = i.sword; this.watch(i);
    if (this.paused || i.t < this.resumedAt) return;
    this.apply(i.trouble ? { ...i, dash: null, jump: null, slash: null } : i, i.t - this.skew); this.resolve();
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
    now = Math.max(now, this.paused.at); this.skew += now - this.paused.at; this.now = this.resumedAt = now; this.paused = null; this.bad = this.good = NaN;
    this.want.dash = null; this.want.jump = this.want.slash = false; this.safeUntil = Math.max(this.safeUntil, this.real + CAMERA_LOST.peace * 1000);
    // nothing that was on its way hits somebody who has just come back: it comes again, slowly
    if (this.scene === 'play' && (this.queue.length || this.contacts.length)) { this.clear(); this.go(0.5, true); }
    else if (this.chance) this.chance.until = Math.max(this.chance.until, this.time + this.chance.len * 0.8);
    this.emit({ type: 'resume' }); this.write();
  }
  retry(now: number) {
    if (this.state !== 'lost') return;
    this.advance(now); this.now = this.resumedAt = Math.max(this.now, now); this.state = 'play'; this.tries++; this.stats.retries++; this.emit({ type: 'retry' });
    this.clear(); this.hearts = HEARTS; this.mode = 'play'; this.hurtT = 99; this.swing = null; this.duck.on = false; this.jump.up = false; this.y = this.x = 0; this.want.dash = null; this.want.jump = this.want.slash = false;
    // what is off stays off: he goes on with the very move at which he fell
    this.scene = 'play'; this.sceneT = 0; this.safeUntil = this.real + 800; this.go(0.9, true); this.say('again', true); this.write();
  }
  private apply(i: Intent, t: number) {
    this.lean = i.lean; this.held = i.move; if (this.mode !== 'play') return; const d = this.duck, q = this.want;
    if (i.duck !== d.on) { d.on = i.duck; if (i.duck) { d.t = 0; d.from = t - this.n.heldAgoMs; d.to = Infinity; if (!this.jump.up) this.interrupt(); this.answer('duck', d.from); this.emit({ type: 'duck' }); } else d.to = Math.max(t, d.from + HERO.duckMs); }
    if (i.dash) { q.dash = i.dash.dir; q.dashBegan = t - i.dash.ago; q.dashAt = this.real; }
    if (i.jump) { q.jump = true; q.jumpBegan = t - i.jump.ago; q.jumpAt = this.real; }
    this.move();
    if (i.slash) { q.slash = true; q.slashAt = this.real; q.degrees = i.slash.degrees; this.strike(); }
  }
  /** The right move, once the sign is there: from now on it counts, and what comes does not let him wait. The least time between two touches stays. */
  private answer(a: Answer, began: number) {
    const d = this.queue[0]; if (!d?.shown || d.answered !== NEVER || ANSWER[d.ask] !== a || began < d.shownAt - 80) return;
    d.answered = began; const sooner = d.touch - Math.max(this.time + WAIT.left - 0.02, this.lastTouch + this.n.apart); if (sooner > 0) this.shift(-sooner);
  }
  private shift(by: number) { this.queue.forEach((x, i) => { x.touch += by; if (i) x.start += by; }); }
  private move() {
    const q = this.want;
    if (q.dash !== null) {
      if (this.dash.t >= HERO.redash) { this.interrupt(); this.dash.dir = q.dash; this.dash.began = q.dashBegan; this.dash.t = 0; this.answer('side', q.dashBegan); this.emit({ type: 'dash', dir: q.dash }); q.dash = null; } else if (this.real - q.dashAt > this.n.bufferMs) q.dash = null;
    }
    if (q.jump) {
      if (!this.jump.up) {
        this.interrupt(); this.answer('jump', q.jumpBegan); const j = this.jump, d = this.queue.find((x) => x.shown && x.ask === 'low'), need = d ? d.touch - this.time + 0.22 : 0; j.began = q.jumpBegan; j.t = 0; j.up = true; j.len = need > HERO.airtime && need < HERO.hang + 0.2 ? Math.min(HERO.hang, need) : HERO.airtime; this.emit({ type: 'jump' }); q.jump = false;
      } else if (this.real - q.jumpAt > this.n.bufferMs) q.jump = false;
    }
  }
  /** Getting out of the way comes before striking. The chance is not lost by it. */
  private interrupt() { const s = this.swing; if (!s) return; if (!s.landed && s.chance && s.chance.until > this.time) this.chance ??= s.chance; this.swing = null; }

  // ───────────── striking
  private strike() {
    const q = this.want, s = this.swing; if (!q.slash || this.mode !== 'play') return; const waited = this.real - q.slashAt;
    if (s && s.t < s.len * 0.8) { if (waited > this.n.bufferMs) q.slash = false; return; }
    if (this.chance && this.jump.up && this.y > 0.12) { if (waited > this.n.earlyMs) q.slash = false; return; }      // first his feet, then the blow
    if (this.chance) { q.slash = false; this.begin(this.chance, q.degrees); return; }
    // Out of the way already and striking a little early: it waits for the jam.
    if (this.jam || this.contacts.length || (this.queue[0]?.last && this.queue[0].shown && this.queue[0].touch - this.time < 0.4 && this.judge(this.queue[0], this.real + (this.queue[0].touch - this.time) * 1000))) { if (waited > this.n.earlyMs) q.slash = false; return; }
    if (waited > 60 || this.jump.up || this.duck.on) { q.slash = false; if (this.jump.up || this.duck.on) return; }
    q.slash = false; this.begin(null, q.degrees);
  }
  private begin(c: Chance | null, degrees: number) {
    // the bigger the piece, the bigger the blow
    const arm = c?.arm, off = arm ? this.links[this.at]?.off.at(-1) : null, blow: Blow = !off || off === 'glove' ? null : off === 'fore' ? 'flank' : 'smash', S = SWING[blow ?? 'plain'];
    this.swing = { t: 0, land: S.land, len: S.len, blow, degrees, landed: false, chance: c }; if (arm) this.chance = null; if (this.jump.up) { this.jump.up = false; this.y = 0; this.emit({ type: 'land' }); } this.emit({ type: 'slash', degrees, hits: !!c });
  }
  private land(s: Swing) {
    const c = s.chance; if (!c) return; this.struck++;
    if (c.arm) { this.stop(SWING[s.blow ?? 'plain'].stopMs); this.misses = 0; this.tear(c.arm, 'you', s.degrees); return; }
    if (this.scene !== 'bare' || this.cracks >= CRACKS) return; const last = ++this.cracks >= CRACKS; this.stats.cracks++; this.stop(last ? 130 : 55); this.emit({ type: 'crack', nth: this.cracks, last, degrees: s.degrees }); if (last) this.halted();
  }
  private strip(a: ArmView, off: readonly Piece[]) { for (const p of off) { if (p === 'glove' || p === 'fore' || p === 'upper') a.has[p] = false; else a.junk = null; } }
  private tear(a: ArmView, by: 'you' | 'self', degrees: number) {
    const l = this.links[this.at]!; this.strip(a, l.off); const last = !a.has.upper && !a.junk; this.stats.pieces++; this.set(a, last ? 'gone' : 'back');
    this.emit({ type: 'tear', arm: a.id, pieces: l.off, last, by, degrees, nth: this.stats.pieces }); if (last) { this.slow(FEEL.arm); this.say('arm'); }
    this.at++; this.done = 0; this.chance = null; this.go(this.n.next[this.part]!);
  }

  // ───────────── the course
  private enter(part: Part) {
    this.part = part; this.links = COURSE[part]; this.at = this.done = 0; this.misses = 0; this.junk = 0; this.clear(); this.scene = 'intro'; this.sceneT = 0; this.nextAt = Infinity;
    if (part && !this.only) this.hearts = HEARTS;
    this.emit({ type: 'part', index: part }); this.say(part === 0 ? 'hello' : part === 1 ? 'piston' : 'junk', true);
  }
  private go(after: number, calm = false) { this.nextAt = this.time + after; this.calm = calm; }
  private clear() { this.queue.length = this.contacts.length = 0; this.jam = this.shed = null; this.chance = null; this.nextAt = Infinity; for (const a of this.arms) if (a.act !== 'gone' && a.act !== 'idle') this.set(a, 'back'); if (this.piston.act === 'warn') this.set2('up'); }
  private get mercy() { return Math.min(this.n.mercyMax, this.tries * this.n.mercy); }
  /** Plans what is left of this link. */
  private launch() {
    this.nextAt = Infinity; const l = this.links[this.at]; if (!l) { this.over(); return; }
    const p = this.part, n = this.n, calm = this.calm, target = this.arms[l.arm]!; let touch = 0; this.calm = false;
    for (let k = this.done; k < l.asks.length; k++) {
      const ask = l.asks[k]!, last = k === l.asks.length - 1, seen = this.seen.get(ask) ?? 0, fails = this.fails.get(ask) ?? 0, own = Math.max(seen === 0 ? n.first : seen === 1 ? n.second : n.warn[p]!, fails || k === this.done && calm ? n.calm + n.more * Math.max(0, Math.min(3, fails) - 1) : 0), warn = own + this.mercy;
      const start = k === this.done ? this.time : touch + n.after; touch = k === this.done ? start + warn : Math.max(touch + n.space + this.mercy, start + (seen < 2 ? warn : 0)); this.seen.set(ask, seen + 1);
      let arm: ArmView | null = null, from: Side = 1;
      if (ask === 'piston') { this.pistonSide = -this.pistonSide as Side; from = this.pistonSide; } else { arm = last ? target : this.other(target); from = arm.side; this.lastSide = arm.side; }
      this.queue.push({ ask, arm, from, start, touch, shown: false, shownAt: Infinity, hint: Infinity, wants: p < 2 || seen < n.hint.times || this.sore.has(ask), waits: seen < WAIT.times || fails > 0, answered: NEVER, last, nth: k });
    }
  }
  /** Another arm that can still sweep, in turns from both sides; the same one when it is the last. */
  private other(target: ArmView): ArmView {
    const busy = this.queue.at(-1)?.arm, free = this.arms.filter((a) => a !== target && a !== busy && a.act !== 'gone' && (a.has.upper || a.junk)); if (!free.length) return this.arms.find((a) => a !== target && a.act !== 'gone' && a !== busy) ?? target;
    const turn = free.filter((a) => a.side !== this.lastSide), from = turn.length ? turn : free; return from[Math.floor(this.rnd() * from.length)]!;
  }
  /** Signs, touches, jams, the end of a chance. */
  private course() {
    if (this.scene === 'intro') {
      const s = this.sceneT; if (this.part === 2) for (; this.junk < JUNK.length && s >= JUNK[this.junk]![2]; this.junk++) { const [id, what] = JUNK[this.junk]!, a = this.arms[id]!; a.junk = what; this.set(a, 'back'); this.emit({ type: 'junk', arm: id, what }); }
      if (s >= TIME.intro[this.part]!) { this.to('play'); this.go(0); }
    }
    if (this.scene === 'bare') { if (this.sceneT >= TIME.roll && this.openUntil === Infinity) { this.openUntil = this.time + this.n.bare + this.mercy; this.chance = { arm: null, until: this.openUntil, len: this.n.bare + this.mercy, wants: this.struck < 14 }; } if (this.time >= this.openUntil) this.halted(); }
    if (this.scene === 'stop' && this.sceneT >= TIME.stop) { this.to('friend'); this.emit({ type: 'friend' }); this.say('friend', true); this.win(); }
    if (this.scene !== 'play') return;
    if (this.time >= this.nextAt) this.launch();
    for (const d of this.queue) {
      const left = d.touch - this.time;
      if (!d.shown && this.time >= d.start) {
        d.shown = true; d.shownAt = this.real; this.emit({ type: 'warn', ask: d.ask, seconds: left, arm: d.arm?.id ?? null, from: d.from });
        if (d.arm) { d.arm.ask = d.ask as 'low' | 'high'; d.arm.from = d.from; d.arm.left = left; d.arm.jams = d.last; this.set(d.arm, 'warn'); } else { this.piston.x = d.from * PISTON.x; this.set2('warn'); }
      }
      if (d.shown && d.wants && d.hint === Infinity && left <= (d.ask === 'low' ? this.n.hint.jump : this.n.hint.lead)) d.hint = this.real;
      if (d.shown && d.arm && d.arm.act === 'warn' && left < 0.4) this.set(d.arm, 'sweep');
    }
    while (this.queue.length && this.time >= this.queue[0]!.touch) {
      const d = this.queue.shift()!; this.lastTouch = this.time; this.emit({ type: 'pass', ask: d.ask, arm: d.arm?.id ?? null }); if (!d.arm) this.set2('down'); this.contacts.push({ due: d, at: this.real }); this.resolve();
    }
    if (this.jam && this.time >= this.jam.at && !this.contacts.length) {
      const a = this.jam.arm, len = (this.struck < 2 ? this.n.stuckFirst : this.n.stuck) + this.mercy + this.misses * 0.5; this.jam = null; this.set(a, 'stuck'); this.chance = { arm: a, until: this.time + len, len, wants: this.struck < 3 || this.misses > 0 }; this.emit({ type: 'stuck', arm: a.id }); if (this.struck === 0) this.say('stuck');
    }
    if (this.shed && this.time >= this.shed.at) { const a = this.shed.arm; this.shed = null; this.tear(a, 'self', a.side > 0 ? 20 : 160); this.say('shed'); }
    const c = this.chance; if (c?.arm && this.time >= c.until) {
      this.chance = null; if (++this.misses >= TIME.patience) { this.misses = 0; this.tear(c.arm, 'self', -90); }        // he tugs so hard that it comes off by itself: nobody gets stuck here
      else { this.set(c.arm, 'back'); this.emit({ type: 'free', arm: c.arm.id }); this.say('free'); this.done = this.links[this.at]!.asks.length - 1; this.go(this.n.free); }
    }
  }
  private over() {
    if (this.part === 2) { this.to('bare'); this.openUntil = Infinity; this.emit({ type: 'bare' }); this.say('bare', true); return; }
    if (this.only) { this.win(); return; }
    this.enter((this.part + 1) as Part);
  }
  private halted() { this.chance = null; this.openUntil = Infinity; this.to('stop'); this.slow(FEEL.end); this.emit({ type: 'stop' }); }
  private win() { this.state = 'won'; this.mode = 'won'; this.modeT = 0; this.swing = null; const h = this.stats.heartsLost; this.stats.stars = h <= 1 ? 3 : h <= 4 ? 2 : 1; this.emit({ type: 'won' }); }

  // ───────────── the fair judgement
  private judge(d: Due, at: number): { began: number } | null {
    if (d.answered !== NEVER) return { began: d.answered }; const n = this.n, late = at + n.lateMs, told = d.hint - 50, a = ANSWER[d.ask]; let began: number, ok: boolean;
    if (a === 'jump') { began = this.jump.began; ok = at - began <= this.jump.len * 1000 + n.jumpKeepMs; }
    else if (a === 'duck') { began = this.duck.from; ok = at <= this.duck.to + n.keepMs; }
    else { began = this.dash.began; ok = began >= d.shownAt - 80; }                                             // whoever steps aside once the shadow is there waits there until it is over
    return began <= late && (ok || began >= told) ? { began } : null;
  }
  /** Settles the touches: at once when he has answered, else when no late sample can come any more. */
  private resolve() {
    while (this.contacts.length) {
      const { due: d, at } = this.contacts[0]!, got = this.judge(d, at); if (!got && this.real < at + this.n.graceMs) return; this.contacts.shift();
      if (got || this.real < this.safeUntil) {
        const perfect = !!got && at - got.began <= this.n.perfectMs; if (got) { this.stats.dodges++; if (perfect) this.stats.perfect++; if (this.sore.has(d.ask) && !d.wants) this.sore.delete(d.ask); else if (d.wants) this.sore.delete(d.ask); this.lastAnswer = ANSWER[d.ask]; }
        if (got && d.ask === 'low' && this.real >= this.slowUntil) this.slow(MOVES.jump.slow);
        this.done = d.nth + 1; this.emit({ type: 'evade', ask: d.ask, answer: this.lastAnswer, perfect, nth: this.stats.dodges }); if (got) this.fails.delete(d.ask); if (d.last) { if (d.arm) this.jam = { arm: d.arm, at: Math.max(this.time, d.touch + this.n.jam) }; else this.shed = { arm: this.arms[this.links[this.at]!.arm]!, at: Math.max(this.time, d.touch + SHED) }; } continue;
      }
      const cost = this.part > 0; this.sore.add(d.ask); this.fails.set(d.ask, (this.fails.get(d.ask) ?? 0) + 1); if (cost) { this.stats.heartsLost++; this.hearts--; } this.hurtT = 0; this.safeUntil = this.real + HERO.safeMs; this.swing = null; this.jump.up = false; this.y = 0; this.stop(FEEL.hurtStopMs); this.slow(FEEL.hurt); this.clear(); this.done = d.nth;
      this.emit({ type: 'hurt', ask: d.ask, hearts: this.hearts, cost });
      if (this.hearts <= 0) { this.state = 'lost'; this.mode = 'down'; this.modeT = 0; this.slow(FEEL.lost); this.emit({ type: 'lost' }); return; }
      this.say(cost ? 'hurt' : 'oops', !cost); this.go(this.n.afterHurt, true);
    }
  }

  // ───────────── time
  tick(now: number) { if (!this.started || this.paused) { this.view.now = now; return; } this.advance(now); this.write(); }
  private advance(now: number) {
    let left = Math.min(250, now - this.now); if (left <= 0) return; this.real += now - this.now - left; this.now = now;
    while (left > 0) { const ms = Math.min(STEP_MS, left); left -= ms; this.real += ms; this.step(ms / 1000); }
  }
  private step(dt: number) {
    this.pace = (this.real < this.stopUntil ? 0 : this.real < this.slowUntil ? this.slowPace : 1) * this.patience(); const s = dt * this.pace; this.time += s; if (this.waiting) { const q = this.queue[0]!, over = this.time + WAIT.left - q.touch; if (over > 0) this.shift(over); } this.sceneT += s; if (this.state === 'play') this.stats.seconds += dt;
    for (const a of this.arms) { a.since += s; a.left -= s; if (a.act === 'back' && a.since > 0.5) this.set(a, 'idle'); if (a.act === 'sweep' && a.left < -0.45 && this.jam?.arm !== a) this.set(a, 'back'); } for (const d of this.queue) if (d.shown && d.arm) d.arm.left = d.touch - this.time; else if (d.shown) this.piston.left = d.touch - this.time;
    const p = this.piston; p.since += s; if (p.act === 'down' && p.since > PISTON.down) this.set2('up');
    this.whirl = towards(this.whirl, this.scene === 'bare' ? 1 : this.part === 2 && this.scene === 'play' ? (this.queue[0]?.shown || this.jam || this.chance || this.contacts.length ? 0 : 0.6) : this.part === 2 && this.scene === 'intro' ? 0.25 : 0, s * (this.scene === 'stop' ? 0.8 : this.scene === 'play' ? 1.3 : 0.5));
    this.z = towards(this.z, this.scene === 'bare' ? 1 : this.scene === 'stop' ? 0.5 : this.scene === 'friend' ? 0.25 : 0, s / TIME.roll);
    this.hero(s); if (this.state === 'play') { this.course(); this.resolve(); if (this.want.slash) this.strike(); if (this.want.dash !== null || this.want.jump) this.move(); }
  }
  /** 1, or nearly 0 while everything waits for him. */
  private patience() {
    const d = this.queue[0]; this.waiting = false; if (this.state !== 'play' || !d?.shown || !d.waits || d.answered !== NEVER) return 1; const left = d.touch - this.time; if (left > WAIT.left + WAIT.slope || this.judge(d, this.real + left * 1000)) return 1;
    this.waiting = left < WAIT.left + 0.06; return Math.max(WAIT.pace, (left - WAIT.left) / WAIT.slope);
  }
  private hero(s: number) {
    this.dash.t += s; this.duck.t += s; this.hurtT += s; this.modeT += s; const j = this.jump;
    if (j.up) { j.t += s; const k = j.t / j.len; if (k >= 1) { j.up = false; this.y = 0; this.emit({ type: 'land' }); } else this.y = HERO.jump * (1 - Math.abs(2 * k - 1) ** (j.len > HERO.airtime ? 2.8 : 2)); }
    const w = this.swing; if (w) { w.t += s; if (!w.landed && w.t >= w.land) { w.landed = true; this.land(w); } if (w.t >= w.len) this.swing = null; }
    // aside, and back to the middle once the piston is up again
    const d = this.dash, p = this.piston, danger = p.act === 'down' || p.act === 'warn' || this.contacts.some((c) => c.due.ask === 'piston'), out = d.t < HERO.aside || (this.x !== 0 && Math.abs(this.x) > 0.6 && danger) || (this.held !== 0 && d.t < 1.2 && this.held === d.dir);
    if (out && d.t < 90) this.x = d.dir * HERO.dash * (d.t < HERO.dashTime ? 1 - (1 - d.t / HERO.dashTime) ** 2.4 : 1); else this.x = towards(this.x, 0, Math.min(HERO.backMax, Math.max(1.2, Math.abs(this.x) * HERO.back)) * s);
  }
  private set(a: ArmView, act: ArmAct) { if (a.act !== act) { a.act = act; a.since = 0; } }
  private set2(act: PistonView['act']) { this.piston.act = act; this.piston.since = 0; if (act === 'up') this.piston.left = 9; }
  private to(s: Scene) { this.scene = s; this.sceneT = 0; }
  private stop(ms: number) { this.stopUntil = Math.max(this.stopUntil, this.real + ms); }
  private slow([pace, ms]: readonly [number, number]) { this.slowPace = pace; this.slowUntil = Math.max(this.stopUntil, this.real) + ms; }
  private emit(e: DummyEvent) { this.events.push(e); }
  private say(l: Line, now = false) { if (!now && (this.said.has(l) || this.real - this.saidAt < SAY.everySec * 1000)) return; this.said.add(l); this.saidAt = this.real; this.emit({ type: 'say', text: LINES[l], ms: SAY.ms }); }

  // ───────────── what the others see
  private act(): [HeroAct, number, number] {
    if (this.mode === 'won') return ['won', this.modeT, clamp(this.modeT / 4)]; if (this.mode === 'down') return ['down', this.modeT, clamp(this.modeT / 1.2)];
    if (this.hurtT < HERO.hurt) return ['hurt', this.hurtT, this.hurtT / HERO.hurt]; const w = this.swing; if (w) return ['slash', w.t, w.t / w.len];
    if (this.jump.up) return ['jump', this.jump.t, this.jump.t / this.jump.len]; if (this.dash.t < HERO.dashTime) return ['dash', this.dash.t, this.dash.t / HERO.dashTime];
    if (this.duck.on || this.real < this.duck.to && this.duck.from > NEVER && this.duck.to !== Infinity) return ['duck', this.duck.t, clamp(this.duck.t / 0.2)]; return ['move', this.time, 0];
  }
  private write() {
    const v = this.view, h = v.hero, [act, since, k] = this.act(), c = this.chance, d = this.queue[0], w = this.swing;
    v.now = this.now; v.time = this.time; v.pace = this.paused ? 0 : this.pace; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null; v.part = this.part; v.scene = this.scene; v.sceneSince = this.sceneT;
    v.progress = this.scene === 'intro' ? 0 : this.scene === 'play' ? this.at / (this.links.length + (this.part === 2 ? 1 : 0)) : 1;
    h.x = this.x; h.y = this.y; h.act = act; h.since = since; h.k = clamp(k); h.dir = this.dash.dir; h.blow = w?.blow ?? null; h.degrees = w?.degrees ?? h.degrees; h.hearts = this.hearts; h.safe = this.real < this.safeUntil; h.lean = this.lean;
    v.robot.z = this.z; v.robot.whirl = this.whirl; v.robot.cracks = this.cracks;
    v.chance = c ? { arm: c.arm?.id ?? null, left: Math.max(0, c.until - this.time), k: clamp((c.until - this.time) / c.len) } : null;
    v.hint = null; v.hintLeft = 0; v.waiting = this.waiting && this.state === 'play' && !this.paused;
    if (this.state === 'play' && !this.paused) { if (c && (c.wants || c.until - this.time < c.len * 0.45)) { v.hint = 'strike'; v.hintLeft = Infinity; } else if (d && d.hint !== Infinity) { v.hint = ANSWER[d.ask]; v.hintLeft = d.waits && d.answered === NEVER ? Infinity : d.touch - this.time; } }
  }
}
