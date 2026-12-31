/**
 * The rules of the fight. Pure and deterministic: no DOM, no three, no clock, no randomness.
 * Drive it with push(sample) for every frame and tick(now) once per picture; read `view`, drain() the events.
 *
 * Inside, all times are VIRTUAL: real time minus everything spent paused. So a pause needs no deadline to be moved.
 */
import type { Cut, CutDir, Hand } from '../../track/types.ts';
import type { AttackId, Beat, BattleEvent, BattleView, BeatView, EnemyView, Level, Mood, Stats, SwordSample } from '../types.ts';

export const TIMES = {
  intro: 2400, phase: 1200,
  /** Reactions of the enemy. */
  blocked: 600, laugh: 1100, cut: 650,
  /** Calm after a reaction / after someone spoke. */
  breath: 450, afterSay: 300,
  /** Dizzy before the first plate opens / before a plate that timed out opens again. */
  stagger: 700, reopen: 500,
  /** A block is judged on frames captured this near the impact; late ones may still arrive for `late` ms. */
  window: 160, early: 60, late: 140,
  /** Off the line for longer than this in a row ends a hold. */
  holdOff: 450,
  /** A swing may begin this much before the plate shows; one begun in time may be reported this much after the window. */
  cutEarly: 80, cutLate: 350,
  /** Two blows in a row: from the first knock to the next windup. */
  pair: 280,
  /** One wrong swing and its return stroke count once. */
  sameMiss: 450,
  /** A swing the wrong way may be the sword being raised: it is a mistake only if no good one begins for this long after it. */
  raise: 700,
  /** Time left at least after a wrong swing was told. */
  retell: 2000,
  badAfter: 700, goodAfter: 1200,
};
export const PERFECT = 10;
/** Misses on one plate after which any swing will do. */
export const ANY_AFTER = 3;
/** A swing at least this far from the wanted way, degrees, leads to where the wanted one starts. */
const BACK = 110;
/** Level 1: a guard that failed comes again, at most this many times. */
const AGAIN = 2;
export const DIR_DEG: Record<CutDir, number> = { right: 0, 'up-right': 45, up: 90, 'up-left': 135, left: 180, 'down-left': 225, down: 270, 'down-right': 315 };

export const mod = (x: number, m: number) => ((x % m) + m) % m;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Difference of two undirected angles, 0..90. */
export const undirected = (a: number, b: number) => { const d = mod(a - b, 180); return Math.min(d, 180 - d); };
/** Difference of two directions, 0..180. */
export const directed = (a: number, b: number) => { const d = mod(a - b, 360); return Math.min(d, 360 - d); };

export const flipDir = (d: CutDir) => (d.includes('left') ? d.replace('left', 'right') : d.replace('right', 'left')) as CutDir;
const flipLine = (l: number) => mod(180 - l, 180);
function flipBeat(b: Beat): Beat {
  if (b.kind === 'block') return { ...b, line: flipLine(b.line), ...(b.turn && { turn: { ...b.turn, line: flipLine(b.turn.line) } }) };
  if (b.kind === 'hold') return { ...b, line: flipLine(b.line), sweep: -b.sweep };
  if (b.kind === 'cut') return { ...b, dirs: b.dirs.map(flipDir) };
  return b;
}
export const mirrorLevel = (l: Level): Level => ({ ...l, phases: l.phases.map(p => ({ ...p, beats: p.beats.map(flipBeat) })) });
const platesOf = (l: Level, until = Infinity) => l.phases.slice(0, until).reduce((n, p) => p.beats.reduce((m, b) => m + (b.kind === 'cut' ? b.dirs.length : 0), n), 0);

type Attack = Extract<Beat, { kind: 'block' | 'hold' }>;
interface AttackLive {
  kind: 'attack'; b: Attack; at: number; impact: number; turnAt: number; turned: boolean;
  /** Best guard seen in the window; `seen`: any reliable frame there. */
  best: number; angle: number; seen: boolean;
  /** Impact was blocked and the hold goes on. */
  holding: boolean; off: number; last: number;
}
interface CutLive { kind: 'cut'; b: Extract<Beat, { kind: 'cut' }>; step: number; open: boolean; at: number; window: number; misses: number;
  /** The last swing the wrong way: its end, and when it becomes a mistake (it may still turn out to be the raising of the sword); Infinity: not by itself, or it already did. */
  wrong: { end: number; until: number; counted: boolean } | null }
interface PlainLive { kind: 'plain'; b: Extract<Beat, { kind: 'say' | 'rest' }> }
type Live = AttackLive | CutLive | PlainLive;

export class Battle {
  /** As played: mirrored for the left hand. */
  readonly level: Level;
  private now = 0;
  private skew = 0;
  private state: 'intro' | 'fight' | 'won' | 'lost' = 'intro';
  private started = false;
  private stopped: { at: number; why: 'missing' | 'close' | 'user'; fresh: boolean } | null = null;
  /** Real time of the last resume: frames captured before it are not judged. */
  private resumedAt = -Infinity;
  private phase: number;
  private i = -1;
  private beatNo = 0;
  private live: Live | null = null;
  private timer: { until: number; then: () => void } | null = null;
  private hearts: number;
  private cut = 0;
  private readonly plates: number;
  private mood: { m: Mood; at: number; len: number } = { m: 'intro', at: 0, len: TIMES.intro };
  private hero: { m: BattleView['hero']['mood']; at: number; len: number } = { m: 'ready', at: 0, len: 0 };
  private needGhost = false;
  /** Times the current beat was given again. */
  private again = 0;
  private sword: SwordSample | null = null;
  private badSince = NaN;
  private goodSince = NaN;
  private begun = 0;
  private endedAt = NaN;
  private stats: Stats = { blocks: 0, blocksOf: 0, cuts: 0, cutsMissed: 0, heartsLost: 0, retries: 0, ms: 0 };
  private events: BattleEvent[] = [];
  private cached: BattleView | null = null;

  constructor(level: Level, opts: { hand: Hand; startPhase?: number }) {
    this.level = opts.hand === 'left' ? mirrorLevel(level) : level;
    this.phase = Math.max(0, Math.min(level.phases.length - 1, opts.startPhase ?? 0));
    this.hearts = level.hearts;
    this.plates = platesOf(level);
    this.cut = platesOf(level, this.phase);
  }

  start(now: number) {
    if (this.started) return;
    this.started = true; this.now = now; this.cached = null;
    this.begun = this.v;
    this.setMood('intro', TIMES.intro); this.setHero('ready');
    this.wait(TIMES.intro, () => { this.state = 'fight'; this.enterPhase(this.phase); });
  }

  tick(now: number) {
    this.cached = null;
    this.now = Math.max(this.now, now);
    if (!this.started || this.stopped) return;
    const v = this.v;
    if (this.mood.len && v - this.mood.at >= this.mood.len) this.setMood('idle', 0, this.mood.at + this.mood.len);
    if (this.hero.len && v - this.hero.at >= this.hero.len) this.setHero('ready', 0, this.hero.at + this.hero.len);
    if (this.timer && v >= this.timer.until) { const f = this.timer.then; this.timer = null; f(); }
    const l = this.live;
    if (l?.kind === 'attack') this.tickAttack(l, v);
    else if (l?.kind === 'cut' && l.open) {
      if (v >= l.at + l.window + TIMES.cutLate) this.miss(l, 'time');
      else if (l.wrong && v >= l.wrong.until) this.miss(l, 'direction');
    }
  }

  push(s: SwordSample) {
    if (this.sword && s.t <= this.sword.t) return;
    this.sword = s; this.cached = null;
    if (!this.started || this.state === 'won' || this.state === 'lost') return;
    this.watch(s);
    if (this.stopped || this.state !== 'fight' || s.t < this.resumedAt) return;
    const l = this.live;
    if (l?.kind === 'attack') this.guard(l, s, s.t - this.skew);
    else if (l?.kind === 'cut' && l.open && s.cut) this.swing(l, s.cut);
  }

  drain(): BattleEvent[] { const e = this.events; this.events = []; return e; }

  pause(now: number, why: 'missing' | 'close' | 'user') {
    if (!this.started || this.state === 'won' || this.state === 'lost') return;
    this.cached = null;
    if (this.stopped) { this.stopped.why = why; this.stopped.fresh ||= why !== 'user'; this.goodSince = NaN; return; }
    this.now = Math.max(this.now, now);
    this.stopped = { at: this.now, why, fresh: why !== 'user' };
    this.goodSince = NaN;
    this.emit({ type: 'pause' });
  }

  resume(now: number) {
    const p = this.stopped;
    if (!p) return;
    this.cached = null;
    this.now = Math.max(this.now, now);
    this.skew += this.now - p.at;
    this.stopped = null; this.badSince = NaN; this.resumedAt = this.now;
    this.emit({ type: 'resume' });
    // The hand was elsewhere, on the button or out of the picture: give the whole move again (plates already cut stay cut).
    // Speech goes on where it stopped, unless the player was away.
    const l = this.live;
    if (!l || (!p.fresh && l.kind === 'plain')) return;
    if (l.kind === 'cut') { this.beatNo++; l.open = false; this.setMood('dizzy'); this.wait(TIMES.stagger, () => this.open(l)); }
    else this.startBeat(l.b);
  }

  retry(now: number) {
    if (this.state !== 'lost') return;
    this.cached = null;
    this.now = Math.max(this.now, now);
    this.begun += this.v - this.endedAt; this.endedAt = NaN;
    this.stats.retries++;
    this.state = 'fight'; this.hearts = this.level.hearts;
    this.badSince = NaN; this.resumedAt = this.now;
    this.cut = platesOf(this.level, this.phase);
    this.emit({ type: 'retry' });
    this.setHero('ready');
    this.enterPhase(this.phase);
    // What was said before the first attack has just been heard.
    const { beats } = this.level.phases[this.phase], first = beats.findIndex(b => b.kind !== 'say');
    if (first > 0) this.i = first - 1;
  }

  /** Ends the line being spoken. */
  skipSay(now: number) {
    if (this.stopped || this.live?.kind !== 'plain' || this.live.b.kind !== 'say') return;
    this.cached = null;
    this.now = Math.max(this.now, now);
    this.endBeat(0, TIMES.afterSay);
  }

  get view(): BattleView { return this.cached ??= this.look(); }

  // ───────────────────────── flow
  /** Virtual now; stands still while paused. */
  private get v() { return (this.stopped ? this.stopped.at : this.now) - this.skew; }
  private emit(e: BattleEvent) { this.events.push(e); }
  private wait(ms: number, then: () => void) { this.timer = { until: this.v + ms, then }; }
  private setMood(m: Mood, len = 0, at = this.v) { if (this.mood.m !== m || len) this.mood = { m, at, len }; }
  private setHero(m: BattleView['hero']['mood'], len = 0, at = this.v) { this.hero = { m, at, len }; }

  private enterPhase(p: number) {
    this.phase = p; this.i = -1; this.again = 0; this.live = null;
    this.setMood('idle');
    this.emit({ type: 'phase', index: p });
    this.wait(TIMES.phase, () => this.next());
  }

  private next() {
    const b = this.level.phases[this.phase]?.beats[++this.i];
    if (b) return this.startBeat(b);
    if (this.phase + 1 < this.level.phases.length) return this.enterPhase(this.phase + 1);
    this.live = null; this.state = 'won'; this.endedAt = this.v;
    this.setMood('defeated'); this.setHero('won');
    this.emit({ type: 'won' });
  }

  /** `react`: length of the enemy's reaction, `calm`: idle time after it. The victory does not wait for the calm. */
  private endBeat(react: number, calm: number) {
    this.live = null;
    const last = this.phase === this.level.phases.length - 1 && this.i >= this.level.phases[this.phase].beats.length - 1;
    this.wait(react + (last ? 0 : calm), () => this.next());
  }

  private startBeat(b: Beat) {
    this.beatNo++;
    const v = this.v;
    this.timer = null;
    if (b.kind === 'say' || b.kind === 'rest') {
      this.live = { kind: 'plain', b }; this.setMood('idle');
      if (b.kind === 'say') this.emit({ type: 'say', who: b.who, text: b.text });
      this.wait(b.ms, () => this.endBeat(0, b.kind === 'say' ? TIMES.afterSay : 0));
    } else if (b.kind === 'cut') {
      const l: CutLive = { kind: 'cut', b, step: 0, open: false, at: 0, window: b.window, misses: 0, wrong: null };
      if (!b.dirs.length) return this.endBeat(0, 0);
      this.live = l; this.setMood('dizzy');
      this.wait(TIMES.stagger, () => this.open(l));
    } else {
      this.live = {
        kind: 'attack', b, at: v, impact: v + b.windup, turnAt: b.kind === 'block' && b.turn ? v + b.windup * b.turn.at : Infinity, turned: false,
        best: Infinity, angle: 0, seen: false, holding: false, off: 0, last: NaN,
      };
      this.mood = { m: 'windup', at: v, len: 0 };
      this.emit({ type: 'windup', attack: b.attack, line: mod(b.line, 180), ms: b.windup });
    }
  }

  // ───────────────────────── block and hold
  private lineAt(l: AttackLive, t: number) {
    const b = l.b;
    if (b.kind === 'hold') return mod(b.line + b.sweep * clamp01((t - l.impact) / b.hold), 180);
    return mod(b.turn && t >= l.turnAt ? b.turn.line : b.line, 180);
  }

  private guard(l: AttackLive, s: SwordSample, t: number) {
    const ok = s.ok && !s.trouble, err = undirected(s.angle, this.lineAt(l, t) + 90), good = ok && err <= this.level.blockTol;
    if (l.holding) {
      const dt = t - l.last; l.last = t;
      // Unreliable frames neither help nor harm; a long hole in the data starts the count again.
      if (good || dt > 300) l.off = 0;
      else if (ok) { l.off += dt; if (l.off > TIMES.holdOff) this.hit(); }
      return;
    }
    if (!ok || Math.abs(t - l.impact) > TIMES.window) return;
    l.seen = true;
    if (err < l.best) { l.best = err; l.angle = mod(s.angle, 180); }
    if (good && t >= l.impact - TIMES.early) this.blocked(l, t);
  }

  private tickAttack(l: AttackLive, v: number) {
    if (!l.turned && v >= l.turnAt) { l.turned = true; this.emit({ type: 'turn', line: this.lineAt(l, v) }); }
    if (l.holding) {
      if (v < l.impact + (l.b as { hold: number }).hold) return;
      this.stats.blocks++; this.stats.blocksOf++;
      this.emit({ type: 'holdEnd' });
      this.setMood('blocked', TIMES.blocked); this.setHero('blocked', TIMES.blocked);
      this.endBeat(TIMES.blocked, TIMES.breath);
    } else if (v >= l.impact && l.best <= this.level.blockTol) this.blocked(l, l.impact);
    else if (v >= l.impact + TIMES.window + TIMES.late) {
      // The camera saw nothing: that is not the child's fault.
      if (l.seen) this.hit(); else this.blocked(l, l.impact);
    }
  }

  private blocked(l: AttackLive, t: number) {
    this.again = 0;
    const line = this.lineAt(l, l.impact);
    this.emit({ type: 'blocked', line, guard: l.seen ? l.angle : mod(line + 90, 180), perfect: l.seen && l.best <= PERFECT });
    this.needGhost = false;
    if (l.b.kind === 'hold') { l.holding = true; l.last = t; l.off = 0; this.setMood('strike'); this.setHero('blocked'); return; }
    this.stats.blocks++; this.stats.blocksOf++;
    this.setMood('blocked', TIMES.blocked); this.setHero('blocked', TIMES.blocked);
    // Two blows in a row come as one move: the recoil goes straight into the next. Level 1 takes its time.
    const next = this.level.phases[this.phase].beats[this.i + 1]?.kind;
    if (this.level.n > 1 && (next === 'block' || next === 'hold')) this.endBeat(TIMES.pair, 0); else this.endBeat(TIMES.blocked, TIMES.breath);
  }

  private hit() {
    this.stats.blocksOf++; this.stats.heartsLost++;
    this.hearts = Math.max(0, this.hearts - 1); this.needGhost = true;
    this.emit({ type: 'hit', hearts: this.hearts });
    this.setMood('laugh', TIMES.laugh); this.setHero('hurt', TIMES.laugh);
    if (this.hearts) {
      // The first level teaches: the same guard once more, not the next idea.
      if (this.level.n === 1 && this.again < AGAIN) { this.again++; this.i--; } else this.again = 0;
      return this.endBeat(TIMES.laugh, TIMES.breath);
    }
    this.live = null;
    this.wait(TIMES.laugh, () => { this.state = 'lost'; this.endedAt = this.v; this.emit({ type: 'lost' }); });
  }

  // ───────────────────────── cut
  private open(l: CutLive) {
    l.open = true; l.at = this.v; l.wrong = null;
    this.setMood('dizzy');
    this.emit({ type: 'open', dir: l.b.dirs[l.step], step: l.step, of: l.b.dirs.length });
  }

  private swing(l: CutLive, c: Cut) {
    const onset = c.onset - this.skew, dir = l.b.dirs[l.step];
    if (onset < l.at - TIMES.cutEarly || c.onset < this.resumedAt) return;
    if (l.misses < ANY_AFTER && directed(c.degrees, DIR_DEG[dir]) > this.level.cutTol) {
      if (c.confidence < 0.35) return; // the tracker itself doubts it
      const end = c.end - this.skew, w = l.wrong;
      if (w && onset - w.end <= TIMES.sameMiss) { w.end = end; if (!w.counted) w.until = end + TIMES.raise; } // the same move, or its return stroke
      else {
        // Straight back to the start may take its time: only another wrong swing makes that a mistake.
        l.wrong = { end, until: directed(c.degrees, DIR_DEG[dir]) >= BACK ? Infinity : end + TIMES.raise, counted: false };
        if (w && !w.counted) this.miss(l, 'direction');
      }
      return;
    }
    this.cut++; this.stats.cuts++;
    this.emit({ type: 'cut', dir, degrees: c.degrees, left: this.left(l) });
    this.setMood('cut', TIMES.cut); this.setHero('cut', TIMES.cut);
    l.open = false;
    if (++l.step >= l.b.dirs.length) return this.endBeat(TIMES.cut, TIMES.breath);
    l.misses = 0; l.window = l.b.window;
    this.wait(TIMES.cut, () => this.open(l));
  }

  private miss(l: CutLive, why: 'direction' | 'time') {
    if (l.wrong) { l.wrong.counted = true; l.wrong.until = Infinity; }
    l.misses++; this.stats.cutsMissed++;
    this.emit({ type: 'missed', why });
    if (why === 'direction') { l.window = Math.max(l.window, this.v - l.at + TIMES.retell); return; }
    l.open = false; l.window = Math.min(l.window * 1.5, l.b.window * 3);
    this.wait(TIMES.reopen, () => this.open(l));
  }
  private left(l: CutLive) { return clamp01(1 - (this.v - l.at) / l.window); }

  // ───────────────────────── somebody out of the picture
  private watch(s: SwordSample) {
    if (s.trouble) {
      this.goodSince = NaN;
      if (Number.isNaN(this.badSince)) this.badSince = s.t;
      if (this.stopped) { if (this.stopped.why !== 'user') this.stopped.why = s.trouble; }
      else if (s.t - this.badSince > TIMES.badAfter) this.pause(this.now, s.trouble);
      return;
    }
    this.badSince = NaN;
    if (!this.stopped || this.stopped.why === 'user') return;
    if (Number.isNaN(this.goodSince)) this.goodSince = s.t;
    if (s.t - this.goodSince >= TIMES.goodAfter) this.resume(this.now);
  }

  // ───────────────────────── what is seen
  private look(): BattleView {
    const v = this.v, l = this.live, s = this.sword;
    let beat: BeatView | null = null, attack: { id: AttackId; line: number } | null = null, k = this.mood.len ? clamp01((v - this.mood.at) / this.mood.len) : 0;
    if (l?.kind === 'plain') beat = l.b.kind === 'say' ? { kind: 'say', who: l.b.who, text: l.b.text } : { kind: 'rest' };
    else if (l?.kind === 'cut' && l.open) {
      const left = this.left(l);
      beat = { kind: 'cut', dir: l.b.dirs[l.step], left, step: l.step, of: l.b.dirs.length, any: l.misses >= ANY_AFTER };
      k = 1 - left;
    } else if (l?.kind === 'attack') {
      const line = this.lineAt(l, v), guard = mod(line + 90, 180), held = l.holding ? clamp01((v - l.impact) / (l.b as { hold: number }).hold) : 0;
      const wind = clamp01((v - l.at) / l.b.windup);
      attack = { id: l.b.attack, line };
      k = l.holding ? held : wind;
      beat = {
        kind: l.b.kind, attack: l.b.attack, line, guard, k: wind, held, turned: v >= l.turnAt,
        // In real time; while paused it moves on together with the clock.
        impactAt: l.impact + this.skew + (this.stopped ? this.now - this.stopped.at : 0),
        aligned: !!s && s.ok && !s.trouble && undirected(s.angle, guard) <= this.level.blockTol,
        ghost: this.level.ghost === 'always' || (this.level.ghost === 'afterMiss' && this.needGhost),
      };
    }
    const enemy: EnemyView = { mood: this.mood.m, since: this.started ? v - this.mood.at : 0, k, attack, cut: this.cut, plates: this.plates };
    return {
      now: this.now, level: this.level, state: this.stopped ? 'paused' : this.state, why: this.stopped?.why ?? null,
      phase: this.phase, beatNo: this.beatNo, beat, hearts: this.hearts, enemy,
      hero: { mood: this.hero.m, since: this.started ? v - this.hero.at : 0 }, sword: s,
      stats: { ...this.stats, ms: this.started ? (Number.isNaN(this.endedAt) ? v : this.endedAt) - this.begun : 0 },
    };
  }
}
