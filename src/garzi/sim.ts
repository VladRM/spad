/**
 * The fight with the guards (docs/GARZI.md). Pure and deterministic: no DOM, no clock; chance comes from the seed.
 * push() every sample, tick(now) once per picture, read `view` (ONE object, written again and again), drain() the events.
 * Three clocks: `now` (epoch), `real` = now without the pauses (moves are judged by it), `time` = fight seconds, bent by `pace`.
 *
 * A series is a list of blows. A blow is planned (`Due`): start of the warning, its end, the touch. A touch waits a moment for late samples (`Contact`), then it is settled.
 */
import { clamp, easeOut, random, towards, wrap } from '../comun/util.ts';
import { BLOW, BURST, DAMAGE, FEEL, FLOW, KIND, LEGS, LINES, RIPOSTES, SAY, SPECIAL, STEP_FRESH_MS, STEP_MS, TWO, numbers, type Line, type Numbers } from './tuning.ts';
import { ANSWERS, RIPOSTE, type Answer, type Blow, type GuardAct, type GuardStats, type GuardView, type GuardsEvent, type GuardsGame, type GuardsView, type HeroAct, type Intent, type Kind, type Riposte, type Shot } from './types.ts';

const NEVER = -1e9;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
type By = GuardView['hurt']['by'];
type Side = -1 | 1;
type Round = 0 | 1 | 2 | 3;
const CAST: Record<Round, readonly Kind[]> = { 0: ['lance'], 1: ['hammer'], 2: ['bow'], 3: ['lance', 'hammer'] };
const POOL: Record<Kind, readonly Blow[]> = { lance: ['low', 'high', 'thrust'], hammer: ['slam', 'quake', 'spin'], bow: ['arrow', 'heavy'] };
type Style = 'dialogue' | 'rush';
/** The first series of every round are written by hand: each new blow comes alone and slowly. Then chance takes over. */
const OPENING: Record<Round, readonly (readonly [Style, ...Blow[]])[]> = {
  0: [['dialogue', 'low', 'high', 'low'], ['rush', 'high', 'low', 'high'], ['dialogue', 'thrust', 'low', 'thrust']],
  1: [['dialogue', 'slam', 'quake', 'slam'], ['dialogue', 'spin', 'slam', 'spin'], ['rush', 'quake', 'spin', 'slam']],
  2: [['dialogue', 'arrow', 'arrow', 'heavy'], ['rush', 'arrow', 'heavy', 'arrow', 'arrow'], ['dialogue', 'heavy', 'arrow', 'heavy']],
  3: [['dialogue', 'thrust', 'slam', 'low'], ['rush', 'spin', 'thrust', 'quake', 'thrust'], ['dialogue', 'slam', 'high', 'slam']],
};

/** The same for a body: rushes of three, never two jumps or two squats close together. */
const OPENING_BODY: typeof OPENING = {
  0: [['dialogue', 'low', 'high', 'low'], ['rush', 'thrust', 'high', 'thrust'], ['dialogue', 'low', 'thrust', 'high']],
  1: [['dialogue', 'slam', 'quake', 'slam'], ['dialogue', 'spin', 'slam', 'quake'], ['rush', 'slam', 'spin', 'slam']],
  2: [['dialogue', 'arrow', 'arrow', 'heavy'], ['rush', 'arrow', 'heavy', 'arrow'], ['dialogue', 'heavy', 'arrow', 'heavy']],
  3: [['dialogue', 'thrust', 'slam', 'low'], ['rush', 'spin', 'thrust', 'quake'], ['dialogue', 'thrust', 'slam', 'high']],
};
const effort = (b: Blow) => ANSWERS[b][0] === 'jump' || ANSWERS[b][0] === 'duck';

interface Guard {
  id: number; kind: Kind; x: number; z: number; yaw: number; act: GuardAct; t: number; len: number; hp: number; plates: number; locked: boolean;
  /** For the picture: the blow he is busy with. */ due: Due | null; hurtAt: number; power: number; by: By; /** thrown back: speed */ vx: number; vz: number; /** two at once: his side as the hero sees it */ side: Side;
}
interface Due { g: Guard; blow: Blow; nth: number; of: number; start: number; end: number; touch: number; stage: 'wait' | 'warn' | 'strike'; from: Side; /** real ms at which the answer was shown */ hint: number; /** and at which the warning began */ shown: number; wants: boolean; shot: Shot | null }
interface Contact { due: Due; at: number }
interface Chance { what: Riposte | 'burst'; g: Guard; until: number; len: number; dir: Side; perfect: boolean; hits: number }
interface Swing { what: Riposte | 'burst' | 'nick' | 'clang'; g: Guard; t: number; land: number; len: number; landed: boolean; degrees: number; chance: Chance | null; r: number; y: number; dir: Side }

export class Guards implements GuardsGame {
  readonly view: GuardsView;
  /** Every number that depends on who plays: keys or a body in front of a camera. */
  private readonly n: Numbers; private readonly tired: boolean;
  private readonly rnd: () => number;
  private readonly stats: GuardStats = { seconds: 0, links: 0, best: 0, perfect: 0, heartsLost: 0, specials: 0, friends: 0, retries: 0 };
  private events: GuardsEvent[] = [];
  // clocks
  private now = 0; private real = 0; private time = 0; private skew = 0; private started = false; private state: 'play' | 'lost' | 'won' = 'play';
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null; private resumedAt = NEVER; private bad = NaN; private good = NaN; private lastT = -Infinity;
  private lag = 60; private early = false; private pace = 1; private stopUntil = 0; private slows = [{ pace: 1, until: 0 }, { pace: 1, until: 0 }, { pace: 1, until: 0 }];
  // course of the round
  private round: Round; private tries = 0; private guards: Guard[] = []; private focus!: Guard;
  private queue: Due[] = []; private contacts: Contact[] = []; private shots: Shot[] = []; private shotId = 0;
  private style: Style = 'dialogue'; private plan: { g: Guard; blow: Blow }[] = []; private at = 0; private stumbled = false; private seriesNo = 0; private lastPlan = '';
  /** Fight time of the next thing: the next blow / the opening / the next round / the end. */
  private nextAt = Infinity; private openAt = Infinity; private roundAt = Infinity; private wonAt = Infinity; private playing = false; private calm = false;
  private chance: Chance | null = null; private gone: { chance: Chance; real: number } | null = null;
  // what the player knows
  private seen = new Map<Blow, number>(); private sore = new Set<Blow>(); private stared = false; private saidAt = NEVER; private said = new Set<Line>();
  /** The quick cut inside a rush: its short time; how many so far (every second one counts for the special). */
  private nick: Chance | null = null; private nicks = 0;
  private chain = 0; private charge = 0; /** blows evaded since the last hurt; how the body tempo follows him */ private clean = 0; private hurts: number[] = []; private slowUntil = NEVER; private legs: Answer[] = [];
  // the hero
  private x = 0; private y = 0; private z = 4; private yaw = Math.PI; private r = 4; private th = 0; private lean = 0; private hearts: number = 0; private safeUntil = 0; private mode: 'play' | 'down' | 'won' = 'play'; private modeT = 0; private hurtT = 99;
  private dash = { dir: 1 as Side, began: NEVER, before: NEVER, t: 99 }; private jump = { began: NEVER, t: 99, up: false }; private duck = { on: false, from: NEVER, to: NEVER, t: 0 };
  private shield = { want: false, on: false, from: NEVER, to: NEVER, t: 0, lock: 0 };
  private raise = { up: false, at: NEVER, seen: NEVER, told: false }; private special = { t: 99, landed: true, g: null as Guard | null, at: NEVER };
  private want = { dash: null as Side | null, dashBegan: 0, dashAt: 0, jump: false, jumpBegan: 0, jumpAt: 0, slash: false, slashAt: 0, when: 0, degrees: 0 };
  private swing: Swing | null = null;

  constructor(o: { seed: number; round?: 0 | 1 | 2 | 3; /** the slower tempo for somebody who plays with his body */ body?: boolean }) {
    this.tired = !!o.body; this.n = numbers(this.tired); this.hearts = this.n.HERO.hearts;
    this.rnd = random(o.seed * 2654435 + 17); this.round = o.round ?? 0;
    this.cast();
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, round: this.round, guards: [], focus: 0, hero: { x: 0, y: 0, z: 0, yaw: 0, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: 0, hearts: this.n.HERO.hearts, maxHearts: this.n.HERO.hearts, safe: false, lean: 0 },
      shots: this.shots, chance: null, chain: 0, charge: 0, hint: null, sword: null, stats: this.stats };
    this.write();
  }
  start(now: number) { if (this.started) return; this.started = true; this.now = this.resumedAt = this.real = now; this.begin(); this.write(); }
  drain() { const e = this.events; this.events = []; return e; }

  // ───────────── input
  push(i: Intent) {
    if (!this.started || i.t <= this.lastT) return;
    this.lastT = i.t; this.view.sword = i.sword; this.lag += (Math.max(0, this.now - i.t) - this.lag) * 0.08;
    if ((i.dash?.ago ?? 0) > 0 || (i.jump?.ago ?? 0) > 0 || (i.slash?.ago ?? 0) > 0) this.early = true;
    this.watch(i);
    if (this.paused || i.t < this.resumedAt) return;
    this.apply(i.trouble ? { ...i, dash: null, jump: null, slash: null } : i, i.t - this.skew); this.resolve();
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
    this.want.dash = null; this.want.jump = this.want.slash = false; this.raise.up = false; this.shield.want = false; this.lower(this.real); this.safeUntil = Math.max(this.safeUntil, this.real + this.n.INPUT.peace * 1000);
    // Nothing that was on its way hits somebody who has just come back; the blow comes again, slowly.
    if (this.playing) { const lost = this.queue.length + this.contacts.length; this.clear(); if (this.swing && !this.swing.landed) this.swing = null; if (lost || !this.chance) { this.at = Math.max(0, this.at - lost); this.chance = null; this.openAt = Infinity; if (this.special.landed) this.go(0.4, true); } }
    this.emit({ type: 'resume' }); this.write();
  }
  retry(now: number) {
    if (this.state !== 'lost') return;
    this.advance(now); this.now = this.resumedAt = Math.max(this.now, now); this.state = 'play'; this.tries++; this.stats.retries++; this.emit({ type: 'retry' }); const kept = this.guards.map(g => Math.max(1, g.plates)); this.begin(); /* armour that is off stays off: every try gets further */ this.guards.forEach((g, n) => { g.plates = kept[n] ?? 3; g.hp = g.plates / 3; }); this.write();
  }
  private get camera() { return this.tired || this.early || this.lag > 25; }
  private apply(i: Intent, t: number) {
    const I = this.n.INPUT, cam = this.camera, ago = cam ? I.heldAgoMs : 0, s = this.shield, d = this.duck, q = this.want, r = this.raise; this.lean = i.lean;
    if (this.mode !== 'play') return;
    if (i.duck !== d.on) { d.on = i.duck; d.t = 0; if (i.duck) { d.from = t - ago; d.to = Infinity; this.interrupt(); this.emit({ type: 'duck' }); } else d.to = Math.max(t, d.from + this.n.HERO.duckMs); }
    if (i.shield !== s.want) { s.want = i.shield; if (i.shield) this.lift(t - (cam ? I.shieldAgoMs : 0)); else this.lower(t); }
    if (i.dash) { q.dash = i.dash.dir; q.dashBegan = t - i.dash.ago; q.dashAt = this.real; }
    if (i.jump) { q.jump = true; q.jumpBegan = t - i.jump.ago; q.jumpAt = this.real; }
    this.move();
    const armed = this.armed;
    if (i.raise) { if (!r.up) { r.up = true; r.at = t - (cam ? I.raiseAgoMs : 0); r.told = false; } r.seen = t; }
    else if (r.up && (i.slash || t - r.seen > (this.camera ? this.n.INPUT.flickerMs : 0))) { r.up = false; if (armed) { this.fire(); return; } }
    if (i.slash) { if (armed && r.up) { r.up = false; this.fire(); } else if (this.real - this.special.at > 450) { q.slash = true; q.slashAt = this.real; q.when = t - i.slash.ago; q.degrees = i.slash.degrees; } this.strike(); }
  }
  /** Steps and jumps start as soon as the body is free. */
  private move() {
    const q = this.want;
    if (q.dash !== null) {
      if (this.dash.t >= this.n.HERO.redash) { this.interrupt(); this.dash = { dir: q.dash, began: q.dashBegan, before: this.dash.began, t: 0 }; this.emit({ type: 'dash', dir: q.dash }); q.dash = null; } else if (this.real - q.dashAt > this.n.INPUT.bufferMs) q.dash = null;
    }
    if (q.jump) {
      if (!this.jump.up) { this.interrupt(); this.jump = { began: q.jumpBegan, t: 0, up: true }; this.emit({ type: 'jump' }); q.jump = false; } else if (this.real - q.jumpAt > this.n.INPUT.bufferMs) q.jump = false;
    }
  }
  private lift(from: number) { const s = this.shield; if (s.on || s.lock > 0) return; this.interrupt(); s.on = true; s.from = from; s.to = Infinity; s.t = 0; this.emit({ type: 'shield', on: true }); }
  private lower(t: number) { const s = this.shield; if (!s.on) return; s.on = false; s.to = t; this.emit({ type: 'shield', on: false }); }
  /** Getting out of the way comes before striking, always. The chance is not lost by it. */
  private interrupt() {
    const s = this.swing; this.want.slash = false; if (!s) return; if (s.landed) { if (s.t > s.land) this.swing = null; return; }
    this.swing = null; if (s.what === 'clang' || s.what === 'nick' || s.what === 'burst') return;
    if (s.chance && s.chance.until > this.time) this.chance = s.chance; else this.go(0);
  }

  // ───────────── the special
  private get ready() { return this.charge >= SPECIAL.links; }
  private get up() { return this.raise.up && this.ready && this.playing && this.mode === 'play'; }
  private get armed() { return this.up && this.real - this.raise.at >= SPECIAL.holdMs; }
  private fire() {
    if (this.special.t < SPECIAL.len) return;
    this.interrupt(); this.swing = null; this.want.slash = false; this.charge = 0; this.stats.specials++; this.special = { t: 0, landed: false, g: this.focus, at: this.real }; this.emit({ type: 'special' });
  }

  // ───────────── striking
  private strike() {
    const q = this.want; if (!q.slash || this.mode !== 'play') return;
    const waited = this.real - q.slashAt, s = this.swing;
    if ((s && s.t < s.len * 0.8) || this.special.t < SPECIAL.len) { if (waited > this.n.INPUT.bufferMs) q.slash = false; return; }
    if (this.chance) { q.slash = false; this.hitWith(this.chance, q.degrees); return; }
    const quick = this.nick; if (quick && quick.until > this.time && quick.g.act !== 'beaten') { q.slash = false; this.nick = null; this.lower(this.real); this.swing = { what: 'nick', g: quick.g, t: 0, land: this.n.NICK.land, len: this.n.NICK.len, landed: false, degrees: q.degrees, chance: quick, r: this.r, y: this.y, dir: quick.dir }; this.emit({ type: 'slash', degrees: q.degrees }); return; }
    // A little late: the next warning has only just begun.
    const g = this.gone;
    if (g && q.when <= g.real + this.n.INPUT.lateBlowMs && this.playing && !this.contacts.length && g.chance.g.act !== 'beaten') { q.slash = false; this.gone = null; this.at = Math.max(0, this.at - this.queue.length); this.clear(); this.nextAt = Infinity; this.focus = g.chance.g; this.hitWith(g.chance, q.degrees); return; }
    // Already out of danger and already striking: it waits for the danger to pass.
    if (this.answered()) { if (waited > this.n.INPUT.earlyMs) q.slash = false; return; }
    q.slash = false; if (this.shield.on) return;
    const c = this.focus; this.swing = { what: 'clang', g: c, t: 0, land: BURST.land, len: 0.3, landed: false, degrees: q.degrees, chance: null, r: this.r, y: this.y, dir: 1 }; this.emit({ type: 'slash', degrees: q.degrees });
  }
  private answered() {
    if (this.contacts.length) return this.judge(this.contacts[0].due, this.contacts[0].at) !== null;
    const d = this.queue[0]; return !!d && d.stage !== 'wait' && d.touch - this.time < this.n.INPUT.early && this.judge(d, this.real + (d.touch - this.time) * 1000) !== null;
  }
  private hitWith(c: Chance, degrees: number) {
    const burst = c.what === 'burst', R = c.what === 'burst' ? BURST : RIPOSTES[c.what];
    this.swing = { what: c.what, g: c.g, t: 0, land: R.land, len: R.len, landed: false, degrees, chance: c, r: this.r, y: this.y, dir: c.dir };
    if (!burst) { this.chance = null; this.jump.up = false; } this.lower(this.real); this.emit({ type: 'slash', degrees });
  }
  private land(s: Swing) {
    const g = s.g, c = s.chance;
    if (s.what === 'clang') { if (this.playing && g.act !== 'beaten' && this.r < 4.8) { this.emit({ type: 'clang', id: g.id }); } return; }
    if (g.act === 'beaten' || !c) return;
    if (s.what === 'nick') { this.stop(this.n.NICK.stopMs); this.link(++this.nicks % 2 === 0); this.damage(g, DAMAGE.nick, 'burst', this.n.NICK.power); return; }
    if (s.what === 'burst') {
      if (this.chance !== c && c.until < this.time - 0.15) return;
      const last = ++c.hits >= BURST.most || c.until - this.time < BURST.late;
      this.stop(last ? BURST.lastStopMs : BURST.stopMs); this.push2(g, last ? BURST.lastPush : BURST.push);
      this.damage(g, last ? DAMAGE.last : DAMAGE.burst, 'burst', last ? BURST.lastPower : BURST.power);
      if (last && (g.act as GuardAct) !== 'beaten') { this.chance = null; this.set(g, 'hurt', 0.4); this.go(this.n.TEMPO.afterOpen); }
      return;
    }
    this.riposted(s.what, g, c.perfect);
  }
  /** Only the shield turns an arrow round, and it does so by itself: no slash is needed. In a rush it does not stop him. */
  private bounce(d: Due) {
    const g = d.g, yaw = Math.atan2(g.x - this.x, g.z - this.z); this.shots.push({ id: ++this.shotId, x: this.x + Math.sin(yaw) * 0.8, y: 1.1, z: this.z + Math.cos(yaw) * 0.8, yaw, heavy: false, mine: true });
    if (this.style === 'rush') { if (d.nth === d.of) this.openAt = this.time + this.n.TEMPO.breath; } else { this.set(g, 'after', 0.6); this.focus = g; }
  }
  /** His own arrow is home again. */
  private home(g: Guard) {
    if (this.style === 'dialogue' && this.special.t >= SPECIAL.len && this.chance?.what !== 'burst') { this.riposted('return', g, false); return; }
    this.stop(this.n.NICK.stopMs); this.link(++this.nicks % 2 === 0); this.damage(g, DAMAGE.nick, 'return', this.n.NICK.power);
  }
  private riposted(what: Riposte, g: Guard, perfect: boolean) {
    const R = RIPOSTES[what]; this.link();
    this.stop(R.stopMs); this.push2(g, R.push); this.set(g, 'hurt', this.n.TEMPO.again + 0.1);
    this.damage(g, DAMAGE.riposte * (perfect ? DAMAGE.perfect : 1) * (1 + Math.min(DAMAGE.chainMax, this.chain * DAMAGE.chain)), what, R.power);
    if (g.act === 'beaten') return;
    if (what === 'smash' || what === 'legs') this.say(what); else if (what === 'return' && g.kind === 'bow') this.say('return');
    const other = this.guards.length > 1 && this.plan[this.at]?.g !== g;
    if (this.ready && !this.stared && !(this.tired && this.stats.specials)) { this.stared = true; this.say('ready', true); this.go(this.n.TEMPO.stare); } else this.go(Math.max(other ? this.n.TEMPO.other : this.n.TEMPO.again, this.at >= this.plan.length ? this.n.TEMPO.series : 0));
  }
  private link(charge = true) {
    this.chain++; this.stats.links++; this.stats.best = Math.max(this.stats.best, this.chain);
    if (charge && !this.ready && ++this.charge >= SPECIAL.links) this.emit({ type: 'ready' });
  }
  private damage(g: Guard, points: number, by: By, power: number) {
    g.hp = Math.max(0, g.hp - points * (by === 'special' ? 1 : 1 + this.n.TEMPO.softer * Math.min(3, this.tries)) / this.n.POINTS[this.round]); if (g.hp < 0.004) g.hp = 0; g.hurtAt = this.real; g.power = power; g.by = by; this.emit({ type: 'hit', id: g.id, by, power, chain: this.chain });
    const left = Math.ceil(g.hp * 3 - 1e-6); while (g.plates > left) { g.plates--; this.emit({ type: 'plate', id: g.id, left: g.plates }); }
    if (g.hp > 0) return;
    this.set(g, 'beaten', 1); this.emit({ type: 'beaten', id: g.id }); this.slow(FEEL.beaten); this.clear(); this.chance = this.gone = null; this.nextAt = this.openAt = Infinity;
    const rest = this.guards.find(o => o.act !== 'beaten');
    if (rest) { this.focus = rest; this.set(rest, 'idle'); this.say('beaten'); this.at = this.plan.length; this.go(this.n.TEMPO.next); }
    else { this.playing = false; this.lower(this.real); this.say(this.round === 3 ? 'last' : 'beaten', this.round === 3); if (this.round === 3) this.wonAt = this.time + this.n.TEMPO.won; else this.roundAt = this.time + this.n.TEMPO.beaten; }
  }

  // ───────────── the course of a round
  private cast() {
    const kinds = CAST[this.round]; this.guards = kinds.map((kind, n) => {
      const far = KIND[kind].ring + (kind === 'bow' ? 2 : 4), side: Side = n ? 1 : -1, a = this.yaw, rx = -Math.cos(a), rz = Math.sin(a), off = kinds.length > 1 ? side * TWO.aside / 2 : 0;
      return { id: this.round * 10 + n + 1, kind, x: this.x + Math.sin(a) * far + rx * off, z: this.z + Math.cos(a) * far + rz * off, yaw: a + Math.PI, act: 'enter', t: 0, len: this.n.TEMPO.enter, hp: 1, plates: 3, locked: false, due: null, hurtAt: NEVER, power: 0, by: 'burst', vx: 0, vz: 0, side };
    });
    this.focus = this.guards[0];
  }
  private begin() {
    this.cast(); this.clear(); this.shots.length = 0; this.hearts = this.n.HERO.hearts; this.mode = 'play'; this.modeT = 0; this.hurtT = 99; this.safeUntil = 0; this.swing = null; this.chance = this.gone = null; this.special.t = 99; this.special.landed = true; this.want.slash = this.want.jump = false; this.want.dash = null;
    this.playing = false; this.seriesNo = 0; this.at = 0; this.plan = []; this.openAt = this.roundAt = this.wonAt = Infinity; this.calm = false; this.nextAt = this.time + this.n.TEMPO.enter; this.chain = 0;
    this.emit({ type: 'round', index: this.round }); this.say(this.round === 3 ? 'two' : this.guards[0].kind, true);
  }
  private go(after: number, calm = false) { this.nextAt = this.time + after; this.calm = calm; }
  private next() {
    this.nextAt = Infinity;
    if (!this.playing) { this.playing = true; for (const g of this.guards) this.set(g, 'idle'); }
    if (this.at >= this.plan.length) this.compose();
    const calm = this.calm; this.calm = false;
    if (this.style === 'dialogue') this.launch(1, calm); else this.launch(this.plan.length - this.at, calm);
  }
  /** 0..1: how fast the round has become. */
  private get heat() { return clamp((this.seriesNo - 1) / this.n.TEMPO.warm) * (this.tries ? 0.6 : 1); }
  /** 1 = the usual lengths; more after hurts in a short time, a little less in a long clean run. Only for the body. */
  private get flow() {
    if (!this.tired) return 1; const slow = clamp((this.slowUntil - this.real) / FLOW.fade / 1000);
    return slow > 0 ? 1 + (FLOW.slower - 1) * slow : Math.max(FLOW.limit, 1 - FLOW.faster * Math.max(0, this.clean - FLOW.clean));
  }
  private compose() {
    const n = this.seriesNo++, alive = this.guards.filter(g => g.act !== 'beaten'), two = alive.length > 1, opening = this.guards.length === alive.length && !this.tries ? (this.tired ? OPENING_BODY : OPENING)[this.round][n] : undefined; this.at = 0; this.stumbled = false;
    if (opening) { this.style = opening[0]; const blows = opening.slice(1) as Blow[]; this.plan = blows.map(blow => ({ blow, g: alive.find(g => g.kind === BLOW[blow].by)! })); }
    else {
      // Mostly in turns; now and then two dialogues in a row, never two rushes.
      this.style = this.style === 'rush' || this.rnd() < 0.2 ? 'dialogue' : 'rush'; const L = this.n.LENGTH[this.round], d = this.style === 'dialogue', len = d ? L[0] + Math.floor(this.rnd() * (L[1] - L[0] + 1)) : L[2] + Math.floor(this.rnd() * (L[3] - L[2] + 1));
      for (let go = 0; go < 6; go++) {
        this.plan = []; let turn = Math.floor(this.rnd() * alive.length);
        while (this.plan.length < len) { const g = alive[turn++ % alive.length]; this.plan.push({ g, blow: this.pick(g, two) }); }
        if (this.plan.slice(0, 3).map(p => p.blow).join() !== this.lastPlan) break;
      }
    }
    if (this.tired) for (const p of this.plan) this.legs.push(ANSWERS[p.blow][0]);
    this.lastPlan = this.plan.slice(0, 3).map(p => p.blow).join();
  }
  private pick(g: Guard, two: boolean): Blow {
    const p = this.plan, a = p.at(-1)?.blow, b = p.at(-2)?.blow, rush = this.style === 'rush';
    let ok = POOL[g.kind].filter(x => x === 'arrow' ? !(a === x && b === x) : rush ? !a || ANSWERS[a][0] !== ANSWERS[x][0] : a !== x);
    if (this.tired) { const last = [...this.legs, ...p.map(q => ANSWERS[q.blow][0])].slice(-LEGS.apart), fresh = ok.filter(x => !effort(x) || !last.includes(ANSWERS[x][0])); if (fresh.length) ok = fresh; }
    const w = ok.map(x => this.tired && effort(x) ? LEGS.share : two && ANSWERS[x][0] === 'side' ? TWO.step / (1 - TWO.step) * 2 : BLOW[x].weight);
    let r = this.rnd() * w.reduce((s, v) => s + v, 0); for (let i = 0; i < ok.length; i++) if ((r -= w[i]) <= 0) return ok[i]; return ok[ok.length - 1];
  }
  /** Plans the next `n` blows of the series, one after the other. */
  private launch(n: number, calm: boolean) {
    const of = this.plan.length, two = this.guards.filter(g => g.act !== 'beaten').length > 1, mercy = Math.min(this.n.TEMPO.mercyMax, this.tries * this.n.TEMPO.mercy), flow = this.flow; let touch = 0, free = this.time, space = lerp(this.n.TEMPO.space[0], this.n.TEMPO.space[1], this.heat) * flow + mercy;
    for (let k = 0; k < n; k++) {
      const { g, blow } = this.plan[this.at], B = BLOW[blow], seen = this.seen.get(blow) ?? 0, bow = g.kind === 'bow', /** for a body one arrow after the other */ draw = this.tired ? B.fly + 0.05 : 0.1; let start = this.time, warn: number;
      if (k === 0) {
        const usual = this.style === 'rush' ? this.n.TEMPO.rush : lerp(this.n.TEMPO.dialogue[0], this.n.TEMPO.dialogue[1], this.heat);
        warn = seen === 0 ? this.n.TEMPO.first : calm ? this.n.TEMPO.calm : seen === 1 ? this.n.TEMPO.second : usual * B.warn + mercy; warn = Math.max(this.n.TEMPO.least, warn * (seen < 2 ? Math.max(1, flow) : flow) + (bow && seen > 1 && !calm ? B.fly : 0)); touch = start + warn;
      } else {
        touch += Math.max(space, two ? this.n.TEMPO.tightTwo : bow ? this.n.TEMPO.tightBow : this.n.TEMPO.tight, seen === 0 ? this.n.TEMPO.first : 0); space -= this.n.TEMPO.faster;
        const own = this.queue.filter(d => d.g === g).at(-1), last = own ? own.end + (bow ? draw : BLOW[own.blow].strike * 0.7) : this.time; start = two && own !== this.queue.at(-1) ? Math.max(touch - this.n.TEMPO.overlap, last) : Math.max(last, free);
        touch = Math.max(touch, start + this.n.TEMPO.least);
      }
      const mate = two ? this.guards.find(o => o !== g) : undefined, from: Side = mate && ANSWERS[blow][0] === 'side' ? (-mate.side as Side) : this.rnd() < 0.5 ? -1 : 1;
      const end = touch - B.fly; free = end + (bow ? draw : B.strike * 0.7);
      this.queue.push({ g, blow, nth: this.at + 1, of, start, end, touch, stage: 'wait', from, hint: Infinity, shown: Infinity, wants: seen < this.n.HINT.times || this.sore.has(blow) || this.flow > 1.05, shot: null });
      this.seen.set(blow, seen + 1); this.at++;
    }
  }
  /** Nothing is on its way any more. */
  private clear() { this.nick = null; for (const d of this.queue) if (d.stage !== 'wait' && d.g.act !== 'beaten') this.set(d.g, 'idle'); this.queue.length = this.contacts.length = 0; for (let i = this.shots.length; i--;) if (!this.shots[i].mine) this.shots.splice(i, 1); this.nextAt = Infinity; }
  private blows() {
    for (const d of this.queue) {
      const g = d.g;
      if (d.stage === 'wait' && this.time >= d.start) { d.stage = 'warn'; d.shown = this.real; g.due = d; g.locked = false; this.set(g, 'warn', d.end - d.start); this.emit({ type: 'warn', id: g.id, blow: d.blow, seconds: d.touch - this.time, nth: d.nth, of: d.of }); }
      if (d.stage === 'warn') {
        const left = d.touch - this.time; if (d.wants && d.hint === Infinity && left <= (ANSWERS[d.blow][0] === 'jump' ? this.n.HINT.jump : this.n.HINT.lead)) d.hint = this.real;
        if ((left <= this.n.STEP_LEAD.usual && ANSWERS[d.blow][0] === 'side') || this.stepped(d)) g.locked = true;
        if (this.time >= d.end) {
          d.stage = 'strike'; g.locked = true; this.set(g, 'strike', BLOW[d.blow].strike); this.emit({ type: 'strike', id: g.id, blow: d.blow });
          if (g.kind === 'bow') { d.shot = { id: ++this.shotId, x: g.x, y: 1.2, z: g.z, yaw: g.yaw, heavy: d.blow === 'heavy', mine: false }; this.shots.push(d.shot); }
        }
      }
    }
    while (this.queue.length && this.queue[0].stage === 'strike' && this.time >= this.queue[0].touch) { this.contacts.push({ due: this.queue.shift()!, at: this.real }); this.resolve(); }
    if (this.queue.length && this.playing) this.focus = this.queue[0].stage === 'wait' && !this.contacts.length ? this.focus : this.contacts[0]?.due.g ?? this.queue[0].g;
  }

  // ───────────── the fair judgement
  private judge(d: Due, at: number): { answer: Answer; began: number } | null {
    const late = at + this.n.INPUT.lateMs, told = d.hint - 50, saw = this.tired ? d.shown - this.n.INPUT.shieldAgoMs - 50 : Infinity, lead = (this.n.STEP_LEAD[d.blow] ?? this.n.STEP_LEAD.usual) * 1000; let best: { answer: Answer; began: number } | null = null;
    for (const answer of ANSWERS[d.blow]) {
      const hinted = answer === ANSWERS[d.blow][0]; let began = NEVER, ok = false;
      if (answer === 'jump') { began = this.jump.began; ok = at - began <= this.n.HERO.airtime * 1000 + this.n.INPUT.jumpKeepMs; }
      else if (answer === 'side') { began = this.dash.began; ok = at - began <= lead && (d.blow !== 'arrow' || began - this.dash.before >= STEP_FRESH_MS); }
      else if (answer === 'duck') { began = this.duck.from; ok = at <= this.duck.to + this.n.INPUT.keepMs; }
      else { began = this.shield.from; ok = at <= this.shield.to + this.n.INPUT.keepMs; }
      // Who does at once what he is told is always right; a body may also step, crouch or lift the shield as soon as it sees what comes.
      if (began <= late && (ok || (hinted && began >= told) || (began >= saw && answer !== 'jump' && (d.blow !== 'arrow' || hinted || began - this.dash.before >= STEP_FRESH_MS))) && (!best || began > best.began)) best = { answer, began };
    }
    return best;
  }
  /** A body that has stepped aside early stays out of it: the blow goes where he stood. */
  private stepped(d: Due) { return this.tired && this.dash.began >= d.shown - 50 && ANSWERS[d.blow].includes('side'); }
  private resolve() {
    const wait = this.camera ? this.n.INPUT.graceMs : this.n.INPUT.graceKeysMs;
    while (this.contacts.length) {
      const c = this.contacts[0], r = this.judge(c.due, c.at), safe = this.safeUntil > c.at || (this.up && this.raise.at <= c.at + this.n.INPUT.lateMs && c.at - this.raise.at < SPECIAL.safeMs) || this.special.t < SPECIAL.len;
      if (!r && !safe && this.real - c.at < wait) return;
      this.contacts.shift(); if (r) this.evaded(c, r); else if (safe) this.passed(c.due); else this.hurt(c.due);
      if (this.state !== 'play') return;
    }
  }
  private passed(d: Due) { this.drop(d); if (this.special.t < SPECIAL.len) return; if (this.style === 'dialogue') this.go(0.25); else if (d.nth === d.of) this.openAt = this.time + this.n.TEMPO.breath; }
  private drop(d: Due) { const n = d.shot ? this.shots.indexOf(d.shot) : -1; if (n >= 0) this.shots.splice(n, 1); }
  private evaded(c: Contact, r: { answer: Answer; began: number }) {
    this.clean++;
    const d = c.due, g = d.g, perfect = r.began >= c.at - this.n.INPUT.perfectMs; if (r.answer === 'shield') this.drop(d); this.sore.delete(d.blow);
    this.emit({ type: 'evade', answer: r.answer, perfect }); if (perfect) { this.stats.perfect++; this.slow(FEEL.perfect); }
    if (this.special.t < SPECIAL.len) return;
    if (g.kind === 'bow' && r.answer === 'shield') { this.bounce(d); return; }
    // The comrade stood where the blow went.
    const mate = r.answer === 'side' ? this.guards.find(o => o !== g && o.act !== 'beaten') : undefined;
    if (mate && this.dash.dir === mate.side) { this.friend(g, mate); return; }
    // Between the blows of a rush there is time for one quick cut, no more.
    if (this.style === 'rush') { if (d.nth === d.of) this.openAt = this.time + this.n.TEMPO.breath; else if (g.kind !== 'bow') { this.nick = { what: RIPOSTE[r.answer], g, until: this.time + this.n.NICK.time, len: this.n.NICK.time, dir: this.dash.t < 1 ? this.dash.dir : d.from, perfect, hits: 0 }; this.strike(); } return; }
    const len = this.stats.links < this.n.HINT.links ? this.n.TEMPO.chanceFirst : this.n.TEMPO.chance * Math.max(1, this.flow);
    this.chance = { what: RIPOSTE[r.answer], g, until: this.time + len, len, dir: this.dash.t < 1 ? this.dash.dir : d.from, perfect, hits: 0 }; this.set(g, 'after', len); this.focus = g; if (d.blow === 'slam') this.say('stuck'); this.strike();
  }
  private friend(g: Guard, mate: Guard) {
    this.clear(); this.stats.friends++; this.link(); this.stop(FEEL.friendStopMs); this.slow(FEEL.friend);
    g.yaw = Math.atan2(mate.x - g.x, mate.z - g.z); g.locked = true; this.set(g, 'after', this.n.TEMPO.friend); this.stun(mate, this.n.TEMPO.friend); const a = g.yaw; mate.vx = Math.sin(a) * 4; mate.vz = Math.cos(a) * 4;
    this.damage(mate, DAMAGE.friend, 'friend', 0.95); this.say((['friend', 'friend2', 'friend3'] as const)[Math.min(2, this.stats.friends - 1)], true);
  }
  /** Helpless: every slash counts. The series is over. */
  private stun(g: Guard, len: number) { this.set(g, 'stunned', len); g.due = null; this.focus = g; this.at = this.plan.length; this.nextAt = this.openAt = Infinity; this.gone = null; this.chance = { what: 'burst', g, until: this.time + len, len, dir: 1, perfect: false, hits: 0 }; }
  private hurt(d: Due) {
    this.drop(d); this.hearts--; this.stats.heartsLost++; this.hurtT = 0; this.clean = 0; this.hurts = [...this.hurts.filter(t => this.real - t < FLOW.within * 1000), this.real]; if (this.hurts.length >= FLOW.hurts) this.slowUntil = this.real + FLOW.lasts * 1000; this.chain = 0; if (!this.ready) this.charge = Math.max(0, this.charge - 1); this.sore.add(d.blow); this.stumbled = true; this.swing = null; this.want.slash = false; this.chance = null; this.raise.up = false;
    this.safeUntil = this.real + this.n.HERO.safe * 1000; this.stop(FEEL.hurtStopMs); this.slow(FEEL.hurt); this.emit({ type: 'hurt', blow: d.blow, hearts: this.hearts });
    if (this.hearts <= 0) { this.clear(); this.state = 'lost'; this.playing = false; this.mode = 'down'; this.modeT = 0; this.openAt = Infinity; this.lower(this.real); this.slow(FEEL.down); for (const g of this.guards) if (g.act !== 'beaten') this.set(g, 'idle'); this.emit({ type: 'lost' }); return; }
    this.at -= this.queue.length; this.clear(); this.say('hurt');
    if (this.style === 'rush' && d.nth === d.of) this.openAt = this.time + this.n.TEMPO.afterHurt; else this.go(this.n.TEMPO.afterHurt, true);
  }
  private open() {
    this.openAt = Infinity; const alive = this.guards.filter(g => g.act !== 'beaten'), len = this.stumbled ? this.n.TEMPO.openHurt : this.n.TEMPO.open;
    for (const g of alive) { this.set(g, 'open', len); g.due = null; this.emit({ type: 'open', id: g.id }); }
    // Two: the stronger one first, so that they stay together until late.
    const g = alive.reduce((a, b) => (b.hp > a.hp ? b : a)); this.focus = g; this.at = this.plan.length; this.chance = { what: 'burst', g, until: this.time + len, len, dir: 1, perfect: false, hits: 0 }; this.say('open');
  }

  // ───────────── time
  tick(now: number) { if (!this.started) return; if (this.paused) this.now = Math.max(this.now, now); else this.advance(now); this.write(); }
  private advance(now: number) {
    if (now <= this.now) return; const gap = now - this.now; if (gap > this.n.INPUT.gapMs) this.skew += gap - this.n.INPUT.gapMs;
    this.now = now; const until = now - this.skew + 1e-6; while (this.real + STEP_MS <= until) this.step();
  }
  private step() {
    this.real += STEP_MS; let pace = 1; for (const s of this.slows) if (this.real < s.until) pace = Math.min(pace, s.pace);
    const held = this.up ? this.real - this.raise.at : 0; if (held > SPECIAL.showMs && held < SPECIAL.slowMs) pace = Math.min(pace, SPECIAL.pace);
    if (this.armed && !this.raise.told) { this.raise.told = true; this.emit({ type: 'raise' }); }
    this.resolve(); if (this.contacts.length) pace = Math.min(pace, FEEL.doubt); if (this.real < this.stopUntil) pace = 0;
    this.pace = pace; const dt = pace * STEP_MS / 1000; this.time += dt; if (this.playing) this.stats.seconds += STEP_MS / 1000;
    if (this.playing) this.blows();
    const c = this.chance;
    if (c && this.time > c.until) {
      this.chance = null;
      if (c.what === 'burst') { for (const g of this.guards) if (g.act === 'open' || g.act === 'stunned' || g.act === 'after') this.set(g, 'idle'); this.go(0.1); } else { this.gone = { chance: c, real: this.real }; this.go(0); }
    }
    if (this.gone && this.real - this.gone.real > this.n.INPUT.goneMs) this.gone = null;
    if (this.time >= this.openAt) this.open();
    if (this.time >= this.nextAt && this.state === 'play') this.next();
    if (this.time >= this.roundAt) { this.roundAt = Infinity; this.round = (this.round + 1) as Round; this.tries = 0; this.begin(); }
    if (this.time >= this.wonAt) { this.wonAt = Infinity; this.state = 'won'; this.mode = 'won'; this.modeT = 0; this.emit({ type: 'won' }); }
    this.body(dt); for (const g of this.guards) this.walk(g, dt); this.settle(dt); this.fly(dt);
  }
  private body(dt: number) {
    const s = this.shield, j = this.jump, w = this.swing, p = this.special; this.modeT += dt; this.hurtT += dt; this.duck.t += dt; p.t += dt;
    if (this.mode === 'play') { this.move(); this.strike(); }
    if (s.on) { s.t += dt; if (s.t >= this.n.HERO.shieldHold) { this.lower(this.real); s.lock = this.n.HERO.shieldLock; } } else if (s.lock > 0 && (s.lock -= dt) <= 0 && s.want && this.mode === 'play') this.lift(this.real);
    if (!p.landed && p.t >= SPECIAL.land && p.g) {
      p.landed = true; const g = p.g; if (g.act !== 'beaten' && this.playing) { this.clear(); this.stop(SPECIAL.stopMs); this.push2(g, SPECIAL.push); this.stun(g, this.n.TEMPO.stun); this.damage(g, this.n.POINTS[this.round] / 3, 'special', 1); this.say('special'); }
    }
    j.t += dt; if (j.up) { const k = j.t / this.n.HERO.airtime; if (k >= 1) { j.up = false; this.y = 0; this.emit({ type: 'land' }); } else this.y = 4 * this.n.HERO.jump * k * (1 - k); }
    this.look(); const d = this.dash, before = easeOut(d.t / this.n.HERO.dashTime); d.t += dt; const step = easeOut(d.t / this.n.HERO.dashTime) - before; if (step > 0) this.th += d.dir * this.n.HERO.dash / Math.max(2, this.r) * step;
    let to: number = KIND[this.focus.kind].ring + 0.9, hold = false;
    if (w) {
      const was = clamp(w.t / w.land); w.t += dt; const k = clamp(w.t / w.land);
      if (w.what === 'burst') { to = this.n.HERO.close; hold = true; if (w.t < w.land) this.r = lerp(w.r, this.n.HERO.close, easeOut(k)); }
      else if (w.what === 'nick') { hold = w.t < w.land + 0.05; if (k < 1) this.r = lerp(w.r, Math.min(w.r, this.n.NICK.reach), easeOut(k)); }
      else if (w.what !== 'clang') {
        if (k < 1) this.r = lerp(w.r, RIPOSTES[w.what].reach, easeOut(k)); hold = w.t < w.land + 0.1;
        this.th += (k - was) * (w.what === 'legs' ? 1 * w.dir : w.what === 'flank' ? 0.65 * w.dir : 0);
        if (w.what === 'smash') { this.y = k < 1 ? w.y * (1 - k) + 5 * k * (1 - k) : 0; if (k >= 1 && was < 1) this.emit({ type: 'land' }); } else if (!j.up) this.y = 0;
      } else { hold = w.t < w.land; if (hold && this.r > 2.6) this.r -= dt * 3; }
      if (!w.landed && w.t >= w.land) { w.landed = true; this.land(w); }
      if (w.t >= w.len + (w.what === 'burst' ? 0.2 : 0) && this.swing === w) this.swing = null;
    } else if (!j.up && this.y > 0) this.y = Math.max(0, this.y - 6 * dt);
    if (this.chance?.what === 'burst' && this.chance.hits) { to = this.n.HERO.close; }
    // He springs back; coming nearer is the business of the guard (except in an opening).
    if (!hold) { const pull = (to - this.r) * (1 - Math.exp(-this.n.HERO.back * dt)), top = this.n.HERO.backMax * dt; if (pull > 0 || this.chance?.what === 'burst' || this.r > to + 1.5) this.r += clamp(pull, -top, top); }
    this.x = this.focus.x + this.r * Math.sin(this.th); this.z = this.focus.z + this.r * Math.cos(this.th); const goal = this.th + Math.PI; this.yaw += clamp(wrap(goal - this.yaw), -this.n.HERO.turn * dt, this.n.HERO.turn * dt);
  }
  private look() { const dx = this.x - this.focus.x, dz = this.z - this.focus.z; this.r = Math.max(0.6, Math.hypot(dx, dz)); this.th = Math.atan2(dx, dz); }
  private walk(g: Guard, dt: number) {
    g.t += dt; const over = g.len > 0 && g.t >= g.len;
    if (over && g.act === 'strike') { const len = BLOW[g.due?.blow ?? 'low'].strike; this.set(g, 'after', this.style === 'dialogue' ? this.n.TEMPO.chance : 0.3 + len); } else if (over && (g.act === 'hurt' || g.act === 'after' && !this.contacts.length && this.chance?.g !== g || g.act === 'stunned' && this.chance?.g !== g)) this.set(g, 'idle');
    g.x += g.vx * dt; g.z += g.vz * dt; const f = Math.exp(-7 * dt); g.vx *= f; g.vz *= f;
    if (g.act === 'beaten') return;
    const dx = this.x - g.x, dz = this.z - g.z, far = Math.hypot(dx, dz) || 1, free = g.act === 'idle' || g.act === 'enter' || (g.act === 'warn' && !g.locked);
    if (free) g.yaw += clamp(wrap(Math.atan2(dx, dz) - g.yaw), -7 * dt, 7 * dt);
    if (this.guards.length > 1 && g !== this.focus && this.focus.act !== 'beaten') {
      if (!free) return; const f = this.focus, a = Math.atan2(this.x - f.x, this.z - f.z), s = Math.sin(a), c = Math.cos(a), tx = f.x + c * g.side * TWO.aside + s * TWO.near, tz = f.z - s * g.side * TWO.aside + c * TWO.near;
      const ex = tx - g.x, ez = tz - g.z, e = Math.hypot(ex, ez), m = Math.min(e, 5.5 * dt); if (e > 0.01) { g.x += ex / e * m; g.z += ez / e * m; } return;
    }
    if (free || (g.act === 'warn' && g.kind !== 'bow')) { const gap = far - KIND[g.kind].ring - (g.act === 'warn' ? 0 : 0.9), v = g.act === 'enter' ? 7 : KIND[g.kind].speed; if (gap > 0 || g.act !== 'warn') { const m = clamp(gap, -2 * dt, v * dt); g.x += dx / far * m; g.z += dz / far * m; } }
  }
  /** The whole fight drifts back to the middle of the floor, slowly. */
  private settle(dt: number) {
    const f = this.focus, mx = (f.x + this.x) / 2, mz = (f.z + this.z) / 2, far = Math.hypot(mx, mz); if (far < 0.8) return;
    const m = Math.min(far - 0.8, (0.6 + far * 0.7) * dt) / far, sx = mx * m, sz = mz * m; this.x -= sx; this.z -= sz; for (const g of this.guards) { g.x -= sx; g.z -= sz; } for (const s of this.shots) { s.x -= sx; s.z -= sz; }
  }
  private fly(dt: number) {
    for (let i = this.shots.length; i--;) {
      const s = this.shots[i];
      if (s.mine) {
        const g = this.focus, dx = g.x - s.x, dz = g.z - s.z, far = Math.hypot(dx, dz), m = 20 * dt; s.yaw = Math.atan2(dx, dz);
        if (far <= m + 0.3) { this.shots.splice(i, 1); if (g.act !== 'beaten' && this.playing) this.home(g); } else { s.x += dx / far * m; s.z += dz / far * m; /* in a bow over the shield, so that it is seen from behind him */ const k = clamp(1 - (far - m) / KIND.bow.ring); s.y = 1.1 + 4 * 1.3 * k * (1 - k); }
        continue;
      }
      const d = this.queue.find(q => q.shot === s);
      if (d) { const left = Math.max(d.touch - this.time, 0.001) + dt, dx = this.x - s.x, dz = this.z - s.z; if ((!s.heavy || this.dash.t > 0.9) && !this.stepped(d)) s.yaw = Math.atan2(dx, dz); const v = Math.hypot(dx, dz) / left; s.x += Math.sin(s.yaw) * v * dt; s.z += Math.cos(s.yaw) * v * dt; }
      else { s.x += Math.sin(s.yaw) * 17 * dt; s.z += Math.cos(s.yaw) * 17 * dt; if (Math.hypot(s.x - this.x, s.z - this.z) > 9) this.shots.splice(i, 1); }
    }
  }

  // ───────────── small things
  private set(g: Guard, act: GuardAct, len = 0) { g.act = act; g.t = 0; g.len = len; if (act === 'idle' || act === 'warn') g.locked = false; }
  private push2(g: Guard, by: number) { const a = Math.atan2(g.x - this.x, g.z - this.z); g.vx = Math.sin(a) * by * 7; g.vz = Math.cos(a) * by * 7; }
  private emit(e: GuardsEvent) { this.events.push(e); }
  private stop(ms: number) { this.stopUntil = Math.max(this.stopUntil, this.real + ms); }
  private slow(how: readonly [number, number]) { let s = this.slows[0]; for (const q of this.slows) if (q.until < s.until) s = q; s.pace = how[0]; s.until = this.real + how[1]; }
  private say(id: Line, sure = false) {
    if (this.real - this.saidAt < SAY.everySec * 1000 || (!sure && (this.said.has(id) || this.rnd() < 0.4))) return;
    this.saidAt = this.real; this.said.add(id); this.emit({ type: 'say', text: LINES[id], ms: SAY.ms });
  }
  private hint(): GuardsView['hint'] {
    if (!this.playing || this.mode !== 'play') return null;
    const d = this.contacts[0]?.due ?? this.queue[0], c = this.chance; if (d && d.stage !== 'wait' && d.hint < Infinity && !this.up) return ANSWERS[d.blow][0];
    if (this.ready && !this.stats.specials) return !d || d.touch - this.time > this.n.HINT.special || this.up ? 'special' : null;
    return c && this.stats.links < this.n.HINT.links ? 'strike' : null;
  }
  private write() {
    const v = this.view, h = v.hero, w = this.swing, c = this.chance ?? (this.nick && this.nick.until > this.time ? this.nick : null), held = this.up ? this.real - this.raise.at : 0;
    v.now = this.now; v.time = this.time; v.pace = this.paused ? 0 : this.pace; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null; v.round = this.round; v.focus = this.focus.id; v.chain = this.chain; v.charge = this.charge; v.hint = this.hint();
    if (c) { v.chance ??= { what: c.what, left: 0, k: 0 }; v.chance.what = c.what; v.chance.left = Math.max(0, c.until - this.time); v.chance.k = clamp(v.chance.left / c.len); } else v.chance = null;
    const list = v.guards as GuardView[]; list.length = Math.min(list.length, this.guards.length);
    this.guards.forEach((g, n) => {
      const o = list[n] ??= { hurt: {} } as GuardView, d = g.act === 'warn' || g.act === 'strike' || g.act === 'after' ? g.due : null;
      o.id = g.id; o.kind = g.kind; o.x = g.x; o.z = g.z; o.yaw = g.yaw; o.act = g.act; o.since = g.t; o.k = g.len ? clamp(g.t / g.len) : 0; o.blow = d?.blow ?? null; o.nth = d?.nth ?? 0; o.of = d?.of ?? 0; o.left = d && g.act !== 'after' ? Math.max(0, d.touch - this.time) : 0; o.from = d?.from ?? 1;
      o.hp = g.hp; o.plates = g.plates; o.hurt.since = this.real - g.hurtAt; o.hurt.power = g.power; o.hurt.by = g.by;
    });
    let act: HeroAct = 'move', since = this.modeT, k = 0;
    if (this.mode !== 'play') { act = this.mode; k = clamp(since / 1.2); }
    else if (this.special.t < SPECIAL.len) { act = 'special'; since = this.special.t; k = since / SPECIAL.len; }
    else if (this.hurtT < this.n.HERO.hurt) { act = 'hurt'; since = this.hurtT; k = since / this.n.HERO.hurt; }
    else if (w && w.t < w.len) { act = 'slash'; since = w.t; k = w.t / w.len; }
    else if (held > SPECIAL.showMs) { act = 'raise'; since = held / 1000; k = clamp(held / SPECIAL.holdMs); }
    else if (this.jump.up) { act = 'jump'; since = this.jump.t; k = since / this.n.HERO.airtime; }
    else if (this.dash.t < this.n.HERO.dashTime) { act = 'dash'; since = this.dash.t; k = since / this.n.HERO.dashTime; }
    else if (this.duck.on || this.real < this.duck.to) { act = 'duck'; since = this.duck.t; k = clamp(since / 0.15); }
    h.x = this.x; h.y = this.y; h.z = this.z; h.yaw = this.yaw; h.act = act; h.since = since; h.k = k; h.dir = this.dash.dir; h.shield = this.shield.on; h.riposte = act === 'slash' && w && w.what !== 'burst' && w.what !== 'nick' && w.what !== 'clang' ? w.what : null; h.degrees = w?.degrees ?? h.degrees;
    h.hearts = Math.max(0, this.hearts); h.safe = this.mode === 'play' && (this.real < this.safeUntil || (held > 0 && held < SPECIAL.safeMs) || this.special.t < SPECIAL.len); h.lean = this.lean;
  }
}
