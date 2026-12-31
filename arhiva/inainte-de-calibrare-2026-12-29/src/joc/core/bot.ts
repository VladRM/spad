/** Plays like a person: looks at the BattleView, reacts late, moves smoothly, aims a little off. Seeded, so repeatable. */
import type { Cut, Hand } from '../../track/types.ts';
import { dirOf } from '../../track/cuts.ts';
import type { BattleView, BeatView, SwordInput, SwordSample } from '../types.ts';
import { DIR_DEG, directed, mod, undirected } from './battle.ts';

export interface BotSkill {
  /** Mean reaction time, ms. */
  reaction: number;
  /** Typical aim error, degrees. */
  aim: number;
  /** Share of blocks it forgets / of swings it makes in the wrong direction. */
  forget: number; wrongWay: number;
}
export const GOOD: BotSkill = { reaction: 260, aim: 4, forget: 0, wrongWay: 0 };
export const KID: BotSkill = { reaction: 420, aim: 8, forget: 0.1, wrongWay: 0.1 };
export const CLUMSY: BotSkill = { reaction: 600, aim: 13, forget: 0.3, wrongWay: 0.3 };
export interface BotOptions { hand: Hand; seed: number; skill: BotSkill; /** beatNo values it fails on purpose, once each */ mistakes?: number[] }

/** Camera frame, ms. */
const FRAME = 1000 / 30;
/** Sword, shoulder widths. */
const LEN = 1.6;
/** Middle of the guard and of the swings. */
const MID = { x: 0, y: 0.15 };
/** How quickly the arm follows its target, 1/s: to a guard / raising the sword for a swing, clearly slower than the swing. */
const STIFF = 13, RAISE = 6.5;
/** ms: a guard is kept this long after a block, for a second blow may follow; the longest raising of the sword. */
const KEEP = 1300, RAISING = 750;
/** Half of the turn of the blade and of the way of the hand during a swing. */
const TURN = 32, SHIFT = 0.45, SWING = 330;
const rad = Math.PI / 180;

export function random(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Hand and direction of the blade. `a` is not wrapped, so moves never go the long way round. */
interface Pose { x: number; y: number; a: number }
const tipOf = (p: Pose) => ({ x: p.x + LEN * Math.cos(p.a * rad), y: p.y + LEN * Math.sin(p.a * rad) });
/** Blade at `a` with its middle in front of the chest. */
const across = (a: number): Pose => ({ x: MID.x - 0.55 * LEN * Math.cos(a * rad), y: MID.y - 0.55 * LEN * Math.sin(a * rad), a });

export class Bot implements SwordInput {
  readonly kind = 'bot';
  private readonly o: BotOptions;
  private readonly rnd: () => number;
  private readonly wob: number[];
  private readonly mistakes: Set<number>;
  private readonly rest: Pose;
  private p: Pose; private v: Pose = { x: 0, y: 0, a: 0 }; private goal: Pose;
  private t = NaN;
  private key = '';
  private no = -1;
  private actAt = 0;
  private err = 0;
  private lapse = false;
  private calm = 0; private keep = 0; private stiff = STIFF;
  /** Swung the wrong way on purpose: misses counted before it, until the game has said so. */
  private oops = NaN; private wrong = false;
  private raisedAt = NaN;
  private move: { t0: number; from: Pose; to: Pose; path: number; peak: number; start: { x: number; y: number } } | null = null;
  private last: { x: number; y: number } | null = null;

  constructor(o: BotOptions) {
    this.o = o; this.rnd = random(o.seed); this.wob = [0, 1, 2, 3].map(() => this.rnd() * 6.28);
    this.mistakes = new Set(o.mistakes);
    this.rest = o.hand === 'right' ? { x: 0.72, y: -0.35, a: 82 } : { x: -0.72, y: -0.35, a: 98 };
    this.p = { ...this.rest }; this.goal = this.rest;
  }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.move = null; }

  poll(now: number, view: BattleView): SwordSample[] {
    const out: SwordSample[] = [];
    if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    // The small allowance keeps a caller running at exactly 30 fps from losing frames to rounding.
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; this.think(this.t, view); out.push(this.step(this.t)); }
    return out;
  }

  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private react(k = 1) { return this.o.skill.reaction * k * (0.8 + 0.5 * this.rnd()); }
  private slip(no: number, share: number) { const r = this.rnd() < share; return this.mistakes.delete(no) || r; }

  private think(t: number, view: BattleView) {
    if (this.move) return;
    const b = view.state === 'fight' ? view.beat : null;
    if (b?.kind === 'block' || b?.kind === 'hold') { this.calm = t; this.keep = KEEP; this.stiff = STIFF; this.defend(t, b, view.beatNo); }
    else if (b?.kind === 'cut') { this.calm = t; this.keep = 350; this.attack(t, b, view); }
    // Between two blows, and until the plate shows, the sword stays up.
    else { this.key = ''; this.raisedAt = NaN; if (t - this.calm > (b ? 350 : this.keep) && view.enemy.mood !== 'dizzy') { this.goal = this.rest; this.stiff = STIFF; } }
  }

  private defend(t: number, b: Extract<BeatView, { kind: 'block' | 'hold' }>, no: number) {
    const key = `${no}${b.turned}`, fresh = key !== this.key;
    if (fresh) {
      this.key = key; this.actAt = t + this.react(); this.err = this.gauss() * this.o.skill.aim;
      if (no !== this.no) { this.no = no; this.lapse = this.slip(no, this.o.skill.forget); }
    }
    if (t < this.actAt) return;
    let a = mod(b.guard + (this.lapse ? 60 : this.err), 180);
    // Lying flat the tip points away from the sword hand; afterwards it follows the turning line without a jump.
    if (this.raisedAt !== this.actAt) { if (this.o.hand === 'right' ? a < 22 : a > 158) a += this.o.hand === 'right' ? 180 : -180; this.raisedAt = this.actAt; }
    else a += 180 * Math.round((this.goal.a - a) / 180);
    this.goal = across(a);
  }

  private attack(t: number, b: Extract<BeatView, { kind: 'cut' }>, view: BattleView) {
    const no = view.beatNo, missed = view.stats.cutsMissed, key = `${no}/${b.step}`;
    if (key !== this.key) { this.key = key; this.raisedAt = this.oops = NaN; this.actAt = t + this.react(); this.lapse = this.slip(no, this.o.skill.wrongWay); }
    // Looks at what became of the mistake before trying again.
    if (missed === this.oops) { this.actAt = t + 350; return; }
    if (t < this.actAt) return;
    if (Number.isNaN(this.raisedAt)) {
      this.raisedAt = t; this.oops = NaN; this.stiff = RAISE;
      this.err = this.gauss() * this.o.skill.aim;
      if (this.lapse) {
        // A mistake is a swing across the arrow, and even raising the sword for it must not look like the right one.
        const p = tipOf(this.p), way = (e: number) => { const g = tipOf(this.swing(DIR_DEG[b.dir] + e)[0]); return directed(Math.atan2(g.y - p.y, g.x - p.x) / rad, DIR_DEG[b.dir]); };
        this.err += way(90) > way(-90) ? 90 : -90;
      }
      this.wrong = this.lapse; this.lapse = false;
      this.goal = this.swing(DIR_DEG[b.dir] + this.err)[0];
      return;
    }
    const g = tipOf(this.goal), p = tipOf(this.p);
    if (Math.hypot(g.x - p.x, g.y - p.y) > 0.2 && t - this.raisedAt < RAISING) return;
    const to = this.swing(DIR_DEG[b.dir] + this.err)[1];
    if (this.wrong) this.oops = missed;
    // The swing starts from the last frame shown.
    this.move = { t0: t - FRAME, from: { ...this.p }, to, path: 0, peak: 0, start: this.last ?? p };
  }

  /** First and last pose of a swing whose tip travels in direction `d`: the blade stands across the way, pointing up or to the free side. */
  private swing(d: number): [Pose, Pose] {
    const free = this.o.hand === 'right' ? -0.3 : 0.3, score = (m: number) => Math.sin(m * rad) + free * Math.cos(m * rad);
    const side = score(d + 90) >= score(d - 90) ? 1 : -1, m = mod(d + 90 * side + 90, 360) - 90, mid = across(m);
    const at = (k: number): Pose => ({ x: mid.x + k * SHIFT * Math.cos(d * rad), y: mid.y + k * SHIFT * Math.sin(d * rad), a: m - k * side * TURN });
    return [at(-1), at(1)];
  }

  private step(t: number): SwordSample {
    const m = this.move;
    let done = false;
    if (m) {
      const k = Math.min(1, (t - m.t0) / SWING), e = k * k * k * (10 - 15 * k + 6 * k * k);
      this.p = { x: m.from.x + (m.to.x - m.from.x) * e, y: m.from.y + (m.to.y - m.from.y) * e, a: m.from.a + (m.to.a - m.from.a) * e };
      done = k === 1;
    } else for (let i = 0, h = FRAME / 8000, k = this.stiff; i < 8; i++) for (const q of ['x', 'y', 'a'] as const) {
      this.v[q] += (k * k * (this.goal[q] - this.p[q]) - 2 * k * this.v[q]) * h;
      this.p[q] += this.v[q] * h;
    }
    // A hand is never quite still.
    const s = t / 1000, w = this.wob;
    const shown: Pose = {
      x: this.p.x + 0.012 * Math.sin(5.1 * s + w[0]), y: this.p.y + 0.012 * Math.sin(4.3 * s + w[1]),
      a: this.p.a + 0.9 * Math.sin(6.7 * s + w[2]) + 0.6 * Math.sin(11 * s + w[3]),
    };
    const tip = tipOf(shown);
    let cut: Cut | null = null;
    if (m) {
      const d = this.last ? Math.hypot(tip.x - this.last.x, tip.y - this.last.y) : 0;
      m.path += d; m.peak = Math.max(m.peak, d / FRAME * 1000);
      if (done) {
        const degrees = Math.atan2(tip.y - m.start.y, tip.x - m.start.x) / rad;
        cut = { dir: dirOf(degrees), degrees, length: m.path, peak: m.peak, onset: m.t0, end: t, t, confidence: 0.9 };
        this.move = null; this.v = { x: 0, y: 0, a: 0 }; this.goal = m.to;
        // Look at what happened before trying again.
        this.raisedAt = NaN; this.actAt = t + 500 + this.react(0.5); this.calm = t;
      }
    }
    this.last = tip;
    const angle = mod(shown.a + 180, 360) - 180;
    return { t, angle: angle === -180 ? 180 : angle, hilt: { x: shown.x, y: shown.y }, tip, ok: true, cut, trouble: null };
  }
}
/** For tests and tools: is this sword across that line? */
export const isAcross = (s: SwordSample, line: number, tol: number) => undirected(s.angle, line + 90) <= tol;
