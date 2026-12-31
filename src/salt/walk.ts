/** The way of the trial: one road, a log to jump, a timber to duck, three gaps for the epic leap (leap.ts). No hearts, nothing can be lost. Pure. */
import type { Intent } from '../comun/input/types.ts';
import type { SwordSample } from '../joc/types.ts';
import { Leap, type LeapEvent, type LeapPlace, type LeapReport } from './leap.ts';

export const SPEED = 6.6, WIDE = 6.4;
export const JUMP = { high: 1.3, time: 0.74, /** ends so long after the log when he jumped too soon, at most so long */ after: 0.24, most: 1.12 } as const, DUCK = { least: 0.45, /** he stays down for a timber that is so near */ hold: 0.95 } as const;
/** Slower for a moment at the top and under the timber. */
const FINE = 0.83;
const LOST = { badMs: 800, goodMs: 1200 };
export type GapKind = 'bridge' | 'canal' | 'moat';
export interface Gap extends LeapPlace { kind: GapKind }
export interface Bar { kind: 'log' | 'beam'; z: number; state: 'coming' | 'passed' | 'hit' }
/** Seconds at full speed since the last thing. Before a ring 3 s, after a landing 2 s, between two others at least 1.5 s of nothing. */
const COURSE: readonly (readonly [number, 'log' | 'beam' | GapKind | 'end'])[] = [
  [3.6, 'log'], [2.6, 'beam'], [2.3, 'log'], [3.7, 'bridge'], [3.1, 'beam'], [2.2, 'log'], [2, 'log'], [2.2, 'beam'], [2.1, 'log'], [3.6, 'canal'], [3, 'log'], [2, 'beam'], [1.9, 'beam'], [2.1, 'log'], [2, 'beam'], [2.1, 'log'], [3.6, 'moat'], [2.9, 'end'],
];
/** Between the edges. */
export const GAP: Record<GapKind, number> = { bridge: 15, canal: 17, moat: 18 };
export function course() {
  const bars: Bar[] = [], gaps: Gap[] = []; let z = 0, end = 0;
  for (const [wait, what] of COURSE) {
    z += wait * SPEED;
    if (what === 'log' || what === 'beam') bars.push({ kind: what, z, state: 'coming' });
    else if (what === 'end') end = z; else { const edge = z + 1.5, far = edge + GAP[what]; gaps.push({ kind: what, ring: z, edge, far, land: far + 2.6 }); z = far + 2.6; }
  }
  return { bars, gaps, end };
}

export type WalkEvent = LeapEvent | { type: 'jump' } | { type: 'land' } | { type: 'duck' } | { type: 'evade'; what: 'log' | 'beam' } | { type: 'stumble'; what: 'log' | 'beam' } | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };
export type Word = 'jump' | 'duck' | 'charge' | 'up';
export interface WalkView {
  now: number; time: number; pace: number; state: 'play' | 'paused' | 'won' | 'lost'; why: 'missing' | 'close' | 'user' | null;
  hero: { y: number; z: number; act: 'move' | 'jump' | 'duck'; /** game seconds; share of a jump */ since: number; u: number; speed: number; stumble: number; lean: number };
  /** The one in sight, or the last one while its report is not told. */ leap: Leap; gap: number; gaps: readonly Gap[]; bars: readonly Bar[]; end: number;
  hint: Word | null; hintLeft: number; sword: SwordSample | null; log: LeapReport[]; stumbles: number; evaded: number;
}

export class Walk {
  readonly view: WalkView; private readonly out: WalkEvent[] = []; private now = 0; private started = false; private leap: Leap; private gap = 0;
  private duck = false; private airFor = 0; private speed = 0; private stumble = 0; private paused = false; private bad = NaN; private good = NaN; private from = -Infinity;
  private readonly learnt = { log: 0, beam: 0 };
  constructor(o: { /** start before this gap, 0..2 */ gap?: number } = {}) {
    const c = course(), first = Math.min(c.gaps.length - 1, Math.max(0, o.gap ?? 0)), z = o.gap === undefined ? 0 : c.gaps[first].ring - 3.2 * SPEED; for (const b of c.bars) if (b.z < z) b.state = 'passed';
    this.gap = first; this.leap = this.next(c.gaps[first], first);
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, hero: { y: 0, z, act: 'move', since: 0, u: 0, speed: 0, stumble: 0, lean: 0 }, leap: this.leap, gap: first, gaps: c.gaps, bars: c.bars, end: c.end, hint: null, hintLeft: 0, sword: null, log: [], stumbles: 0, evaded: 0 };
  }
  private next(g: Gap, n: number) { return new Leap(g, { speed: SPEED, remind: n ? undefined : 0.9 }); }
  start(now: number) { this.now = this.from = now; this.started = true; }
  drain() { return this.out.splice(0); }

  push(i: Intent) {
    if (!this.started) return; const v = this.view, lost = i.trouble === 'missing' || i.trouble === 'close' ? i.trouble : null;
    if (lost) { this.good = NaN; if (Number.isNaN(this.bad)) this.bad = i.t; else if (i.t - this.bad > LOST.badMs && !this.paused && v.state === 'play') this.halt(lost); }
    else { this.bad = NaN; if (Number.isNaN(this.good)) this.good = i.t; if (this.paused && v.why !== 'user' && i.t - this.good >= LOST.goodMs) this.resume(Math.max(this.now, i.t)); }
    if (this.paused || v.state !== 'play' || i.t < this.from) return;
    v.sword = i.sword; v.hero.lean = i.lean; if (i.trouble === 'missing') return;
    const mine = this.leap.push(i); this.duck = i.duck && !mine;
    if (i.jump && !mine && v.hero.act === 'move') this.hop();
  }
  private near(kind: Bar['kind']) { const v = this.view; for (const b of v.bars) if (b.kind === kind && b.state === 'coming') { const left = (b.z - v.hero.z) / SPEED; if (left > -0.2) return left; } return 99; }
  private hop() { const h = this.view.hero, left = this.near('log'); h.act = 'jump'; h.since = h.u = 0; this.airFor = left < JUMP.most ? Math.min(JUMP.most, Math.max(JUMP.time, left + JUMP.after)) : JUMP.time; this.out.push({ type: 'jump' }); }

  tick(now: number) {
    const v = this.view; let left = Math.min(0.25, (now - this.now) / 1000); this.now = Math.max(this.now, now); v.now = now; if (!this.started || this.paused || !(left > 0)) return;
    for (; left > 1e-6; left -= 1 / 120) this.step(Math.min(left, 1 / 120));
  }
  private step(dt: number) {
    const v = this.view, h = v.hero, l = this.leap; if (v.state === 'won') { v.time += dt; h.speed = this.speed = 0; return; }
    const wasZ = h.z, held = l.holds; l.tick(dt, h.z, h.y); for (const e of l.drain()) { this.out.push(e); if (e.type === 'report') v.log.push(e.report); }
    let pace = l.pace; const over = h.act === 'jump' && this.near('log') < 0.35 ? Math.sin(Math.PI * h.u) : 0, under = h.act === 'duck' && Math.abs(this.near('beam')) < 0.3 ? 1 : 0; if (!l.holds) pace *= 1 - (1 - FINE) * Math.max(over, under);
    const game = dt * pace; v.time += game; this.stumble = Math.max(0, this.stumble - game / 0.7);
    // the hop and the slide go on by themselves, also into the slow time before a ring
    h.since += game;
    if (h.act === 'jump') { h.u = Math.min(1, h.u + (l.holds ? dt : game) / this.airFor); h.y = 4 * JUMP.high * h.u * (1 - h.u); if (h.u >= 1) { h.act = 'move'; h.since = 0; h.y = 0; this.out.push({ type: 'land' }); } }
    else if (h.act === 'duck') { const b = this.near('beam'); if (!this.duck && h.since > DUCK.least && !(b < DUCK.hold)) { h.act = 'move'; h.since = 0; } }
    else if (this.duck && !l.holds) { h.act = 'duck'; h.since = 0; this.out.push({ type: 'duck' }); }
    if (l.holds) {
      if (l.phase !== 'near') { h.y = l.y; if (h.act !== 'move') { h.act = 'move'; h.since = 0; } }
      h.z = l.z; h.speed = l.phase === 'near' || l.phase === 'gather' ? Math.min(SPEED, (h.z - wasZ) / Math.max(1e-5, game)) : l.flying ? SPEED : 0; this.speed = l.phase === 'near' ? SPEED : 0;
    } else {
      if (held) { h.y = 0; this.speed = 1.5; }
      this.speed += (SPEED * (1 - 0.45 * this.stumble) - this.speed) * (1 - Math.exp(-(held ? 0 : 5) * game)); h.speed = this.speed; h.z += this.speed * game;
      if (l.phase === 'done' && l.since > 1.2 && this.gap < v.gaps.length - 1) { this.gap++; this.leap = this.next(v.gaps[this.gap], this.gap); }
    }
    h.stumble = this.stumble; v.pace = pace; v.leap = this.leap; v.gap = this.gap;
    for (const b of v.bars) { if (b.state !== 'coming') continue; const d = b.z - h.z; if (d > 0.45) break; if (b.kind === 'log' ? h.y > 0.3 : h.act === 'duck') { if (d < 0.1) { b.state = 'passed'; v.evaded++; this.learnt[b.kind]++; this.out.push({ type: 'evade', what: b.kind }); } } else if (d < -0.5) { b.state = 'hit'; v.stumbles++; this.stumble = 1; this.out.push({ type: 'stumble', what: b.kind }); } break; }
    this.word(); if (h.z >= v.end && l.phase === 'done' && l.since > 1.1) { v.state = 'won'; v.hint = null; h.act = 'move'; h.since = 0; h.y = 0; this.out.push({ type: 'won' }); }
  }
  /** Small words: for the first two of each kind, and for whoever waits at a ring. */
  private word() {
    const v = this.view, l = this.leap; v.hint = null; v.hintLeft = Infinity;
    if (l.holds) { const a = l.ask; v.hint = a === 'duck' ? 'charge' : a; return; }
    for (const b of v.bars) if (b.state === 'coming') { const left = (b.z - v.hero.z) / SPEED; if (left < 1.5 && left > -0.1 && v.hero.act === 'move' && this.learnt[b.kind] < 2) { v.hint = b.kind === 'log' ? 'jump' : 'duck'; v.hintLeft = left; } break; }
  }

  private halt(why: 'missing' | 'close' | 'user') { this.paused = true; this.view.state = 'paused'; this.view.why = why; this.out.push({ type: 'pause' }); }
  pause(_now: number, why: 'user') { if (this.view.state === 'play') this.halt(why); else if (this.paused) this.view.why = why; }
  resume(now: number) { if (!this.paused) return; this.paused = false; this.view.state = 'play'; this.view.why = null; this.now = Math.max(this.now, now); this.from = now; this.bad = this.good = NaN; this.out.push({ type: 'resume' }); }
  retry(now: number) { this.now = this.from = now; this.out.push({ type: 'retry' }); }
}
