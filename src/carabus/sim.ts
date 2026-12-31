/**
 * The rules of the fight with the beetle (docs/CARABUS.md). Pure and deterministic: no DOM, no clock; chance comes from the seed.
 * push() every sample, tick(now) once per picture, read `view` (ONE object, written again and again), drain() the events. Same three clocks as src/manechin/sim.ts:
 * `now` (epoch), `real` = now without the pauses (moves are judged by it), `time` = fight seconds, bent by `pace`.
 *
 * A round is a row of links (tuning.ts, COURSE). A link: one or two attacks, and the last one always ends in a mistake of his own: horns in the pavement, dizzy, his own stone on the nose, head in the gate. Then he is open for one to three blows.
 */
import { clamp, random, towards } from '../comun/util.ts';
import { CAMERA_LOST, COURSE, CRACKS, FEEL, HEARTS, HERO, LINES, MOVES, PLACE, RUN, SAY, STEP_MS, STONE, SWING, TIME, numbers, type Line, type Link, type Numbers } from './tuning.ts';
import { ANSWER, PIECES, type Answer, type Ask, type BeetleAct, type BeetleBody, type BeetleEvent, type BeetleRules, type BeetleStats, type BeetleView, type Blow, type HeroAct, type Intent, type Piece, type Round, type Scene, type Side, type StoneView } from './types.ts';

const NEVER = -1e9;
interface Due { ask: Ask; from: Side; start: number; touch: number; shown: boolean; /** real ms at which the sign began / at which the answer was shown */ shownAt: number; hint: number; wants: boolean; last: boolean; nth: number; plucked: boolean }
interface Contact { due: Due; at: number }
interface Chance { until: number; len: number; hits: number; needs: number; last: boolean; wants: boolean }
interface Swing { t: number; land: number; len: number; blow: Blow; degrees: number; landed: boolean; chance: Chance | null }

export class Beetle implements BeetleRules {
  readonly view: BeetleView;
  private readonly n: Numbers; private readonly body: boolean; private readonly only: boolean; private readonly rnd: () => number;
  private readonly stats: BeetleStats = { seconds: 0, dodges: 0, perfect: 0, returned: 0, plates: 0, cracks: 0, crashes: 0, heartsLost: 0, retries: 0, stars: 3 };
  private events: BeetleEvent[] = [];
  private now = 0; private real = 0; private time = 0; private skew = 0; private started = false; private state: 'play' | 'lost' | 'won' = 'play';
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null; private resumedAt = NEVER; private bad = NaN; private good = NaN; private lastT = -Infinity;
  private pace = 1; private stopUntil = 0; private slowPace = 1; private slowUntil = 0;
  // the course
  private round: Round; private scene: Scene = 'intro'; private sceneT = 0; private tries = 0; private at = 0; /** asks of the link already done */ private done = 0; private nextAt = Infinity; private calm = false; private misses = 0;
  private queue: Due[] = []; private contacts: Contact[] = []; /** something that happens by itself after a while: his mistakes */ private then: { at: number; f: () => void }[] = []; private chance: Chance | null = null; private side: Side = 1; private cracks = 0; private gateCracks = 0; private broken = false; private gifted = false;
  private readonly b: BeetleBody = { act: 'idle', since: 0, ask: 'low', from: 1, left: 9, last: false, final: false, x: 0, y: 0, z: PLACE.home, off: 0, past: -1 };
  private readonly s: StoneView = { act: 'none', since: 0, k: 0, x: 0, y: 0, z: 0, hole: { x: 0, z: 0 } }; private readonly at0 = { x: 0, y: 0, z: 0 }; private stoneT = 0; private readonly s0 = { x: 0, y: 0, z: 0 };
  // what the player knows
  private readonly seen = new Map<Ask, number>(); private readonly sore = new Set<Ask>(); private struck = 0; private stones = 0; private early = 0; private saidAt = NEVER; private readonly said = new Set<Line>();
  // the hero
  private x = 0; private y = 0; private z = 0; private lean = 0; private hearts: number = HEARTS; private safeUntil = 0; private mode: 'play' | 'down' | 'won' = 'play'; private modeT = 0; private hurtT = 99; private held: -1 | 0 | 1 = 0;
  private readonly dash = { dir: 1 as Side, began: NEVER, t: 99 }; private readonly jump = { began: NEVER, t: 99, len: HERO.airtime as number, up: false }; private readonly duck = { on: false, from: NEVER, to: NEVER, t: 0 }; private readonly shield = { on: false, from: NEVER, to: NEVER };
  private readonly want = { dash: null as Side | null, dashBegan: 0, dashAt: 0, jump: false, jumpBegan: 0, jumpAt: 0, slash: false, slashAt: 0, degrees: 0 };
  private swing: Swing | null = null; private lastAnswer: Answer = 'jump';

  constructor(o: { seed: number; round?: Round; /** ends after this round */ only?: boolean; body?: boolean }) {
    this.body = !!o.body; this.n = numbers(this.body); this.only = !!o.only; this.round = o.round ?? 0; this.rnd = random(o.seed * 2654435 + 53);
    // what the rounds before have done to him and to the gate
    for (let r = 0; r < this.round; r++) for (const l of COURSE[r as Round]) { this.b.off += l.off.reduce((p, q) => p + q, 0); if (l.asks.includes('charge')) this.gateCracks++; for (const a of l.asks) this.seen.set(a, 1); }
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, round: this.round, scene: 'intro', sceneSince: 0, progress: 0,
      hero: { x: 0, y: 0, z: 0, act: 'move', since: 0, k: 0, dir: 1, blow: null, degrees: 0, shield: false, hearts: HEARTS, safe: false, lean: 0 }, beetle: this.b, stone: this.s, gate: { cracks: this.gateCracks, open: false }, chance: null, hint: null, hintLeft: 0, sword: null, stats: this.stats };
    this.write();
  }
  start(now: number) { if (this.started) return; this.started = true; this.now = this.real = this.resumedAt = now; this.enter(this.round); this.write(); }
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
    this.clear(); this.hearts = HEARTS; this.mode = 'play'; this.hurtT = 99; this.swing = null; this.duck.on = this.shield.on = false; this.jump.up = false; this.y = this.x = this.z = 0; this.want.dash = null; this.want.jump = this.want.slash = false;
    // what is off stays off: he goes on with the link at which he fell, from its first move
    this.done = 0; this.scene = 'play'; this.sceneT = 0; this.safeUntil = this.real + 800; this.go(0.9, true); this.say('again', true); this.write();
  }
  private apply(i: Intent, t: number) {
    this.lean = i.lean; this.held = i.move; if (this.mode !== 'play') return; const d = this.duck, q = this.want, h = this.shield;
    if (i.duck !== d.on) { d.on = i.duck; if (i.duck) { d.t = 0; d.from = t - this.n.heldAgoMs; d.to = Infinity; if (!this.jump.up) this.interrupt(); this.emit({ type: 'duck' }); } else d.to = Math.max(t, d.from + HERO.duckMs); }
    if (i.shield !== h.on) { h.on = i.shield; if (i.shield) { const a = t - this.n.shieldAgoMs; if (a - h.to >= HERO.shieldRestMs) h.from = a; this.interrupt(); } else h.to = t; this.emit({ type: 'shield', on: i.shield }); }
    if (i.dash) { q.dash = i.dash.dir; q.dashBegan = t - i.dash.ago; q.dashAt = this.real; }
    if (i.jump) { q.jump = true; q.jumpBegan = t - i.jump.ago; q.jumpAt = this.real; }
    this.move();
    if (i.slash) { q.slash = true; q.slashAt = this.real; q.degrees = i.slash.degrees; this.strike(); }
  }
  private move() {
    const q = this.want;
    if (q.dash !== null) {
      if (this.dash.t >= HERO.redash) { this.interrupt(); this.dash.dir = q.dash; this.dash.began = q.dashBegan; this.dash.t = 0; this.emit({ type: 'dash', dir: q.dash }); q.dash = null; } else if (this.real - q.dashAt > this.n.bufferMs) q.dash = null;
    }
    if (q.jump) {
      if (!this.jump.up) {
        this.interrupt(); const j = this.jump, d = this.queue.find((x) => x.shown && x.ask === 'low'), need = d ? d.touch - this.time + 0.22 : 0; j.began = q.jumpBegan; j.t = 0; j.up = true; j.len = need > HERO.airtime && need < HERO.hang + 0.2 ? Math.min(HERO.hang, need) : HERO.airtime; this.emit({ type: 'jump' }); q.jump = false;
      } else if (this.real - q.jumpAt > this.n.bufferMs) q.jump = false;
    }
  }
  /** Getting out of the way comes before striking. The chance is not lost by it. */
  private interrupt() { this.swing = null; }

  // ───────────── striking
  private strike() {
    const q = this.want, s = this.swing; if (!q.slash || this.mode !== 'play') return; const waited = this.real - q.slashAt;
    if (s && s.t < s.len * 0.8) { if (waited > this.n.bufferMs) q.slash = false; return; }
    if (this.chance && (this.jump.up && this.y > 0.12 || this.hero0 < this.z - 1.2)) { if (waited > this.n.earlyMs) q.slash = false; return; }      // first his feet and his way there, then the blow
    if (this.chance) { q.slash = false; this.begin(this.chance, q.degrees); return; }
    // Out of the way already and striking a little early: it waits for his mistake.
    if (this.then.length || this.contacts.length || (this.queue[0]?.last && this.queue[0].ask !== 'stone' && this.queue[0].shown && this.queue[0].touch - this.time < 0.4 && this.judge(this.queue[0], this.real + (this.queue[0].touch - this.time) * 1000))) { if (waited > this.n.earlyMs) q.slash = false; return; }
    if (waited > 60 || this.jump.up || this.duck.on || this.shield.on) { q.slash = false; if (this.jump.up || this.duck.on || this.shield.on) return; }
    q.slash = false; this.begin(null, q.degrees);
  }
  private begin(c: Chance | null, degrees: number) {
    // the last blow of an opening is the big one
    const n = c ? c.needs - c.hits : 0, blow: Blow = !c || c.last && n > 1 ? null : n <= 1 ? 'smash' : n === 2 && c.needs > 2 ? 'flank' : null, S = SWING[blow ?? 'plain'];
    this.swing = { t: 0, land: S.land, len: S.len, blow, degrees, landed: false, chance: c }; if (this.jump.up) { this.jump.up = false; this.y = 0; this.emit({ type: 'land' }); } this.emit({ type: 'slash', degrees, hits: !!c });
  }
  private hit(s: Swing) {
    const c = s.chance; if (!c || c !== this.chance) return; this.struck++; c.hits++; const last = c.hits >= c.needs;
    if (c.last) { this.cracks++; this.stats.cracks++; this.stop(last ? 130 : 55); this.emit({ type: 'crack', nth: this.cracks, last, degrees: s.degrees }); if (last) this.beaten(); return; }
    const l = this.link!, pieces = this.take(l.off[c.hits - 1] ?? 0); this.misses = 0; this.stats.plates += pieces.length; this.stop(SWING[s.blow ?? 'plain'].stopMs); this.emit({ type: 'hit', pieces, nth: this.stats.plates, last, degrees: s.degrees }); if (pieces.includes('belly')) this.say('shorts', true);
    if (last) { this.chance = null; this.home('ouch'); this.at++; this.done = 0; this.go(this.n.next[this.round]! + 0.35); } else c.until = Math.max(c.until, this.time + 0.9);
  }
  private take(n: number): Piece[] { const from = this.b.off; this.b.off = Math.min(PIECES.length, from + n); return PIECES.slice(from, this.b.off); }

  // ───────────── the course
  private get link(): Link | undefined { return COURSE[this.round][this.at]; }
  private enter(round: Round) {
    this.round = round; this.at = this.done = 0; this.misses = 0; this.clear(); this.scene = 'intro'; this.sceneT = 0; this.nextAt = Infinity; this.set(round === 0 ? 'startle' : 'idle');
    if (round && !this.only) this.hearts = Math.max(this.hearts, HEARTS - 2);
    this.emit({ type: 'round', index: round }); if (round === 0) this.emit({ type: 'landing' }); if (round < 2) this.say(round === 0 ? 'boo' : 'angry', true);
  }
  private go(after: number, calm = false) { this.nextAt = this.time + after; this.calm = calm; }
  private clear() { this.queue.length = this.contacts.length = this.then.length = 0; this.chance = null; this.nextAt = Infinity; this.s.act = this.s.act === 'none' ? 'none' : 'fall'; this.s.since = 0; if (this.b.act !== 'idle' && this.b.act !== 'laugh') this.home('free'); }
  private get mercy() { return Math.min(this.n.mercyMax, this.tries * this.n.mercy); }
  /** Plans what is left of this link. */
  private launch() {
    this.nextAt = Infinity; const l = this.link; if (!l) { this.over(); return; }
    const r = this.round, n = this.n, calm = this.calm; let touch = 0; this.calm = false; if (l.final) this.say('last', true);
    for (let k = this.done; k < l.asks.length; k++) {
      const ask = l.asks[k]!, seen = this.seen.get(ask) ?? 0, head = k === this.done, warn = (seen === 0 ? n.first : head && calm ? n.calm : n.warn[r]!) + this.mercy + (l.final ? 0.25 : 0);
      const before = l.asks[k - 1], start = head ? this.time : touch + (before === 'stone' ? 0.75 : 0.28); touch = head ? start + warn : touch + n.space[r]! + this.mercy + (ask === 'charge' ? n.run : 0); this.seen.set(ask, seen + 1); if (ask === 'low' || ask === 'high') this.side = -this.side as Side;
      this.queue.push({ ask, from: this.side, start, touch, shown: false, shownAt: Infinity, hint: Infinity, wants: seen < n.hint.times || this.sore.has(ask), last: k === l.asks.length - 1, nth: k, plucked: false });
    }
  }
  /** Signs, touches, the end of a chance. */
  private course() {
    if (this.scene === 'intro') { if (this.round === 0 && this.b.act === 'startle' && this.sceneT > 1.25) this.set('idle'); if (this.sceneT >= TIME.intro[this.round]!) { this.to('play'); this.go(0); } }
    for (const x of this.then.splice(0)) if (this.time >= x.at) x.f(); else this.then.push(x);
    const c = this.chance; if (c && this.time >= c.until) { if (c.last) this.beaten(); else this.shut(c); }
    if (this.scene !== 'play') return;
    if (this.time >= this.nextAt) this.launch();
    const d = this.queue[0]; if (d) {
      const left = d.touch - this.time, b = this.b;
      if (!d.shown && this.time >= d.start) { d.shown = true; d.shownAt = this.real; b.ask = d.ask; b.from = d.from; b.last = d.last; b.final = !!this.link?.final; this.set('warn'); this.emit({ type: 'warn', ask: d.ask, seconds: left, from: d.from }); }
      if (d.shown && d.wants && d.hint === Infinity && left <= (d.ask === 'low' ? this.n.hint.jump : d.ask === 'stone' ? this.window * 0.9 : this.n.hint.lead)) d.hint = this.real;
      if (d.shown && d.ask === 'stone') {
        const go = Math.max(0.1, d.touch - d.start - this.n.fly); if (!d.plucked && b.act === 'warn' && this.time - d.start >= go * STONE.pluck) { d.plucked = true; this.s.act = 'held'; this.s.since = 0; this.s.hole.x = b.x + 1.1; this.s.hole.z = b.z + 1.9; this.emit({ type: 'pluck' }); this.say('stone'); }
        if (b.act === 'warn' && left <= this.n.fly) { this.set('strike'); this.s.act = 'come'; this.s.since = 0; this.s0.x = b.x; this.s0.y = 3.6; this.s0.z = b.z + 0.6; this.stones++; this.emit({ type: 'throw' }); }
      } else if (d.ask === 'charge') { if (d.shown && b.act === 'warn' && left <= RUN.go) { this.set('charge'); this.emit({ type: 'run', final: b.final }); } }
      else if (d.shown && b.act === 'warn' && left <= 0.2) this.set('strike');
      if (this.time >= d.touch) { this.queue.shift(); this.emit({ type: 'pass', ask: d.ask }); this.contacts.push({ due: d, at: this.real }); this.resolve(); }
    }
  }
  private get window() { return ((this.stones <= this.n.easy ? this.n.easyMs : this.n.reflectMs) * (this.early > 1 ? 9 : 1) + this.mercy * 500) / 1000; }
  private after(s: number, f: () => void) { this.then.push({ at: this.time + s, f }); }
  /** He has done it to himself: open for so many blows. */
  private open(act: 'gate' | 'jam' | 'dizzy') {
    const l = this.link!, needs = l.off.length, len = (this.struck < 2 ? this.n.openFirst : this.n.open) + (needs - 1) * this.n.more + this.mercy + (this.misses ? 0.6 : 0); if (this.b.act !== act) this.set(act);
    this.chance = { until: this.time + len, len, hits: 0, needs, last: false, wants: this.struck < 2 || this.misses > 0 }; this.emit({ type: 'open' });
  }
  /** The chance is over and he is not beaten off: after a blow or two the rest of it falls by itself, without any he does the same thing again; the second time he tears it off himself. Nobody gets stuck here. */
  private shut(c: Chance) {
    this.chance = null; if (this.swing && !this.swing.landed) this.swing.chance = null; const l = this.link!; this.home('free'); this.emit({ type: 'free' });
    if (!c.hits && ++this.misses < TIME.patience) { this.say('free'); this.done = l.asks.length - 1; this.go(this.n.free); return; }
    this.misses = 0; const rest = l.off.slice(c.hits).reduce((p, q) => p + q, 0); if (rest) this.emit({ type: 'shed', pieces: this.take(rest) }); this.at++; this.done = 0; this.go(this.n.next[this.round]!);
  }
  private over() { if (this.only) { this.win(); return; } this.enter((this.round + 1) as Round); }
  private beaten() { this.chance = null; this.slow(FEEL.end); this.emit({ type: 'beaten' }); this.after(TIME.beaten, () => { this.to('friend'); this.set('friend'); this.emit({ type: 'friend' }); this.say('friend', true); }); }
  private win() { this.state = 'won'; this.mode = 'won'; this.modeT = 0; this.swing = null; const h = this.stats.heartsLost; this.stats.stars = h <= 1 ? 3 : h <= 4 ? 2 : 1; this.emit({ type: 'won' }); }

  // ───────────── the fair judgement
  private judge(d: Due, at: number): { began: number } | null {
    const n = this.n, late = at + n.lateMs, told = d.hint - 50, a = ANSWER[d.ask]; let began: number, ok: boolean;
    if (a === 'jump') { began = this.jump.began; ok = at - began <= this.jump.len * 1000 + n.jumpKeepMs; }
    else if (a === 'duck') { began = this.duck.from; ok = at <= this.duck.to + n.keepMs; }
    else if (a === 'shield') { began = this.shield.from; return began <= late && (this.shield.on || this.shield.to >= at - 60) ? { began } : null; }
    else { began = this.dash.began; ok = began >= d.shownAt - 80; }                                             // whoever steps aside once he winds up waits there until it is over
    return began <= late && (ok || began >= told) ? { began } : null;
  }
  /** Settles the touches: at once when he has answered, else when no late sample can come any more. */
  private resolve() {
    while (this.contacts.length) {
      const { due: d, at } = this.contacts[0]!, got = this.judge(d, at); if (!got && this.real < at + this.n.graceMs) return; this.contacts.shift();
      if (got || this.real < this.safeUntil) {
        const age = got ? at - got.began : 9e9, perfect = age <= this.n.perfectMs; if (got) { if (d.ask !== 'stone') this.stats.dodges++; if (perfect) this.stats.perfect++; this.sore.delete(d.ask); this.lastAnswer = ANSWER[d.ask]; }
        if (got && d.ask === 'low' && this.real >= this.slowUntil) this.slow(MOVES.jump.slow);
        this.done = d.nth + 1; if (d.ask !== 'stone') this.emit({ type: 'evade', ask: d.ask, answer: this.lastAnswer, perfect, nth: this.stats.dodges }); this.mistake(d, !!got && age <= this.window * 1000, perfect); continue;
      }
      this.sore.add(d.ask); this.stats.heartsLost++; this.hearts--; this.hurtT = 0; this.safeUntil = this.real + HERO.safeMs; this.swing = null; this.jump.up = false; this.y = 0; this.stop(FEEL.hurtStopMs); this.slow(FEEL.hurt); this.home('laugh'); this.clear(); this.done = d.nth;
      this.emit({ type: 'hurt', ask: d.ask, hearts: this.hearts });
      if (this.hearts <= 0) { this.state = 'lost'; this.mode = 'down'; this.modeT = 0; this.slow(FEEL.lost); this.emit({ type: 'lost' }); return; }
      this.say('hurt'); this.go(this.n.afterHurt, true);
    }
  }
  /** What becomes of an attack that has missed. */
  private mistake(d: Due, timely: boolean, perfect: boolean) {
    const b = this.b;
    if (d.ask === 'low') { if (d.last) this.after(0.14, () => { this.set('jam'); this.emit({ type: 'jam' }); this.say('floor'); this.after(0.2, () => this.open('jam')); }); }
    else if (d.ask === 'high') { if (d.last) this.after(0.2, () => { this.set('dizzy'); this.emit({ type: 'dizzy' }); this.after(0.3, () => this.open('dizzy')); }); }
    else if (d.ask === 'stone') {
      const s = this.s; this.s0.x = s.x = this.x; this.s0.y = s.y = STONE.chest; this.s0.z = s.z = -0.7; s.since = 0;
      if (!timely) { this.early++; s.act = 'fall'; this.emit({ type: 'stop' }); if (d.last) { this.home('laugh'); if (this.early > 1) this.say('early', true); this.done = d.nth; this.sore.add('stone'); this.go(0.9); } return; }
      this.early = 0; this.stats.returned++; s.act = 'back'; this.stop(FEEL.reflectStopMs); this.emit({ type: 'reflect', perfect });
      this.after(STONE.back, () => { s.act = 'fall'; s.since = 0; this.s0.x = b.x; this.s0.y = 2.4; this.s0.z = b.z + 1.9; this.stop(FEEL.bonkStopMs); this.emit({ type: 'bonk', last: d.last }); this.say('nose'); if (d.last) { this.set('dizzy'); this.after(0.32, () => this.open('dizzy')); } else if (b.act === 'strike' || b.act === 'idle') this.set('reel'); });
    } else {
      const final = !!this.link?.final, fly = final ? RUN.flyLast : RUN.fly; b.past = this.x > 0 || this.x === 0 && this.dash.dir > 0 ? -1 : 1; this.set('away');
      this.after(RUN.away, () => {
        this.emit({ type: 'bounce', final }); this.set('fly'); if (final) this.after(fly * 0.3, () => this.slow(FEEL.last));
        this.after(fly, () => {
          this.gateCracks++; this.stats.crashes++; this.emit({ type: 'crash', nth: this.gateCracks, final }); this.stop(FEEL.crashStopMs * (final ? 2 : 1));
          if (!final) { this.set('gate'); this.slow(FEEL.crash); this.say('gate'); this.after(RUN.open, () => this.open('gate')); return; }
          this.broken = true; this.slow(FEEL.burst); this.set('lie'); this.to('finale'); this.say('beaten', true); this.at++;
          this.after(TIME.fall, () => { const len = this.n.finale + this.mercy; this.chance = { until: this.time + len, len, hits: 0, needs: CRACKS, last: true, wants: true }; this.emit({ type: 'open' }); });
        });
      });
    }
  }

  // ───────────── time
  tick(now: number) { if (!this.started || this.paused) { this.view.now = now; return; } this.advance(now); this.write(); }
  private advance(now: number) {
    let left = Math.min(250, now - this.now); if (left <= 0) return; this.real += now - this.now - left; this.now = now;
    while (left > 0) { const ms = Math.min(STEP_MS, left); left -= ms; this.real += ms; this.step(ms / 1000); }
  }
  private step(dt: number) {
    this.pace = this.real < this.stopUntil ? 0 : this.real < this.slowUntil ? this.slowPace : 1; const s = dt * this.pace; this.time += s; this.sceneT += s; if (this.state === 'play') this.stats.seconds += dt;
    this.b.since += s; this.b.left = this.queue[0]?.shown ? this.queue[0].touch - this.time : this.contacts.length ? 0 : 9; this.beetle(s); this.stone(s);
    this.hero(s); if (this.state === 'play') { this.course(); this.resolve(); if (this.want.slash) this.strike(); if (this.want.dash !== null || this.want.jump) this.move(); }
    if (this.scene === 'friend' && !this.gifted && this.sceneT >= TIME.gift) { this.gifted = true; this.emit({ type: 'gift' }); if (this.state === 'play') this.win(); }
  }
  /** Where he is. `at0` is where he was when this act began. */
  private beetle(s: number) {
    const b = this.b, t = b.since, a = this.at0, P = PLACE, ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); }, glide = (x: number, z: number, rate: number) => { const k = 1 - Math.exp(-rate * s); b.x += (x - b.x) * k; b.z += (z - b.z) * k; b.y = Math.max(0, b.y - 9 * s); }, hop = (x: number, z: number, len: number, high: number) => { const k = clamp(t / len); b.x = a.x + (x - a.x) * k; b.z = a.z + (z - a.z) * k; b.y = a.y * (1 - k) + high * 4 * k * (1 - k); };
    switch (b.act) {
      case 'startle': b.y = t < 0.75 ? 1.9 * 4 * clamp(t / 0.75) * (1 - clamp(t / 0.75)) : 0; b.z = P.home + 1.6 - 1.6 * ease(t / 0.75); b.x = 0; break;
      case 'idle': { const wild = this.round === 2 ? 1 : this.round === 1 ? 0.45 : 0.15; glide(1.7 * wild * Math.sin(this.time * 3.1), P.home, 5); break; }
      case 'warn': case 'strike':
        if (b.ask === 'low' || b.ask === 'high') { if (b.act === 'warn') glide(b.from * 0.35, P.sweep - 0.75, t > 0.12 ? 6.5 : 2); else glide(0, P.sweep, 14); } else if (b.ask === 'stone') glide(0, P.stone, 5); else glide(0, P.back, 5); break;
      case 'charge': { const k = clamp(t / RUN.go), q = k * k * (1.6 - 0.6 * k), dodge = this.dash.t < 1 ? -Math.sign(this.x) * clamp(Math.abs(this.x) / 1.2) : 0; b.z = a.z + (P.touch - a.z) * q; b.x += (dodge * 1.25 - b.x) * (1 - Math.exp(-9 * s)); b.y = 0; if (dodge) b.past = dodge as Side; if (k >= 1) b.z = P.touch + (t - RUN.go) * 15; break; }
      case 'away': { const k = clamp(t / RUN.away); b.z = a.z + (10 - a.z) * k; b.x = a.x + (b.past * 5.2 - a.x) * ease(k * 1.15); b.y = 0; break; }
      case 'fly': { const k = clamp(t / (b.final ? RUN.flyLast : RUN.fly)), end = P.stuck; b.z = 9 + (end - 9) * k; b.x = b.past * 3.5 * (1 - k) ** 0.8; b.y = 0.5 + 2.6 * 4 * k * (1 - k) * 0.55 + (b.final ? 0.3 : 0.2) * k; break; }
      case 'gate': b.x = 0; b.z = P.stuck; b.y = 0.55; break;
      case 'jam': case 'dizzy': glide(0, P.open, 9); break;
      case 'reel': glide(0, P.home - 0.6, 7); break;
      case 'ouch': hop(0, P.home, 0.55, a.z < -9 ? 1.9 : 1.1); break;
      case 'free': hop(0, P.home, 0.42, 0.7); break;
      case 'laugh': hop(0, P.home, Math.abs(a.z - P.home) > 1.5 ? 0.6 : 0.2, Math.abs(a.z - P.home) > 1.5 ? 1.8 : 0); break;
      case 'lie': glide(0, P.lie, 6); break;
      case 'friend': { const k = clamp((t - 0.2) / 0.6); b.x = -1.75 * k; b.z = P.lie + (P.friend - P.lie) * k; b.y = 0.8 * 4 * k * (1 - k); break; }
    }
    if ((b.act === 'free' || b.act === 'ouch' || b.act === 'laugh') && t > 0.95 || b.act === 'reel' && t > 0.7 || b.act === 'strike' && t > 0.75 && !this.then.length && !this.contacts.length) this.set('idle');
  }
  private stone(s: number) {
    const o = this.s, b = this.b, f = this.s0; o.since += s; const t = o.since;
    if (o.act === 'held') { o.x = b.x; o.z = b.z + 0.6; const k = clamp(t / 0.28); o.y = 3.6 * k; o.k = k; }
    else if (o.act === 'come') { const k = o.k = clamp(1 - Math.max(0, this.queue[0]?.ask === 'stone' ? this.queue[0].touch - this.time : 0) / this.n.fly), q = this.shield.on ? Math.min(k, 0.95) : k; o.x = f.x + (this.x * 0.4 - f.x) * q; o.y = f.y + (STONE.chest - f.y) * q + 0.8 * 4 * q * (1 - q); o.z = f.z + (-0.55 - f.z) * q; }
    else if (o.act === 'back') { const k = o.k = clamp(t / STONE.back); o.x = f.x + (b.x - f.x) * k; o.y = f.y + (2.5 - f.y) * k + 0.5 * 4 * k * (1 - k); o.z = f.z + (b.z + 1.6 - f.z) * k; }
    else if (o.act === 'fall') { o.k = clamp(t / 0.5); if (t > 0.5) o.act = 'none'; }
  }
  /** Where the hero has to be in order to strike. */
  private get hero0() {
    const b = this.b; if (this.scene === 'friend') return PLACE.friend + 3.4; if (this.scene === 'finale') return PLACE.lie + 3.0;
    if (b.act === 'gate' || b.act === 'fly' && b.since > RUN.fly * 0.55 && !b.final) return PLACE.stuck + HERO.reachGate; return this.chance ? PLACE.open + HERO.reach : 0;
  }
  private hero(s: number) {
    this.dash.t += s; this.duck.t += s; this.hurtT += s; this.modeT += s; const j = this.jump;
    if (j.up) { j.t += s; const k = j.t / j.len; if (k >= 1) { j.up = false; this.y = 0; this.emit({ type: 'land' }); } else this.y = HERO.jump * (1 - Math.abs(2 * k - 1) ** (j.len > HERO.airtime ? 2.8 : 2)); }
    const w = this.swing; if (w) { w.t += s; if (!w.landed && w.t >= w.land) { w.landed = true; this.hit(w); } if (w.t >= w.len) this.swing = null; }
    const to = this.hero0; if (!(this.swing && !this.swing.landed)) this.z = towards(this.z, to, (to < this.z ? HERO.run : HERO.home) * s);
    // aside, and back to the middle once he has flown past
    const d = this.dash, b = this.b, danger = b.act === 'warn' && b.ask === 'charge' || b.act === 'charge' || b.act === 'away' || b.act === 'fly' && b.since < RUN.fly * 0.5, out = d.t < HERO.aside || (Math.abs(this.x) > 0.6 && danger) || (this.held !== 0 && d.t < 1.2 && this.held === d.dir);
    if (out && d.t < 90) this.x = d.dir * HERO.dash * (d.t < HERO.dashTime ? 1 - (1 - d.t / HERO.dashTime) ** 2.4 : 1); else this.x = towards(this.x, this.scene === 'friend' ? 1.1 : 0, Math.min(HERO.backMax, Math.max(1.2, Math.abs(this.x) * HERO.back)) * s);
  }
  private set(act: BeetleAct) { const b = this.b; b.act = act; b.since = 0; this.at0.x = b.x; this.at0.y = b.y; this.at0.z = b.z; }
  private home(act: 'ouch' | 'free' | 'laugh') { this.set(act); }
  private to(s: Scene) { this.scene = s; this.sceneT = 0; }
  private stop(ms: number) { this.stopUntil = Math.max(this.stopUntil, this.real + ms); }
  private slow([pace, ms]: readonly [number, number]) { this.slowPace = pace; this.slowUntil = Math.max(this.stopUntil, this.real) + ms; }
  private emit(e: BeetleEvent) { this.events.push(e); }
  private say(l: Line, now = false) { if (!now && (this.said.has(l) || this.real - this.saidAt < SAY.everySec * 1000)) return; this.said.add(l); this.saidAt = this.real; this.emit({ type: 'say', text: LINES[l], ms: SAY.ms }); }

  // ───────────── what the others see
  private act(): [HeroAct, number, number] {
    if (this.mode === 'won') return ['won', this.modeT, clamp(this.modeT / 4)]; if (this.mode === 'down') return ['down', this.modeT, clamp(this.modeT / 1.2)];
    if (this.hurtT < HERO.hurt) return ['hurt', this.hurtT, this.hurtT / HERO.hurt]; const w = this.swing; if (w) return ['slash', w.t, w.t / w.len];
    if (this.jump.up) return ['jump', this.jump.t, this.jump.t / this.jump.len]; if (this.dash.t < HERO.dashTime) return ['dash', this.dash.t, this.dash.t / HERO.dashTime];
    if (this.duck.on || this.real < this.duck.to && this.duck.from > NEVER && this.duck.to !== Infinity) return ['duck', this.duck.t, clamp(this.duck.t / 0.2)]; if (this.scene === 'intro' && this.round === 0 && this.sceneT < TIME.kneel) return ['land', this.sceneT, clamp(this.sceneT / TIME.kneel)]; return ['move', this.time, 0];
  }
  private write() {
    const v = this.view, h = v.hero, [act, since, k] = this.act(), c = this.chance, d = this.queue[0], w = this.swing;
    v.now = this.now; v.time = this.time; v.pace = this.paused ? 0 : this.pace; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null; v.round = this.round; v.scene = this.scene; v.sceneSince = this.sceneT;
    v.progress = this.scene === 'intro' ? 0 : this.scene === 'play' ? this.at / COURSE[this.round].length : 1; v.gate.cracks = this.gateCracks; v.gate.open = this.broken;
    h.x = this.x; h.y = this.y; h.z = this.z; h.act = act; h.since = since; h.k = clamp(k); h.dir = this.dash.dir; h.blow = w?.blow ?? null; h.degrees = w?.degrees ?? h.degrees; h.shield = this.shield.on && this.mode === 'play' && act !== 'slash'; h.hearts = this.hearts; h.safe = this.real < this.safeUntil; h.lean = this.lean;
    v.chance = c ? { hits: c.hits, needs: c.needs, last: c.last, left: Math.max(0, c.until - this.time), k: clamp((c.until - this.time) / c.len) } : null;
    v.hint = null; v.hintLeft = 0;
    if (this.state === 'play' && !this.paused) { if (c && (c.wants || c.until - this.time < c.len * 0.45)) { v.hint = 'strike'; v.hintLeft = Infinity; } else if (d && d.hint !== Infinity) { v.hint = ANSWER[d.ask]; v.hintLeft = d.touch - this.time; } }
  }
}
