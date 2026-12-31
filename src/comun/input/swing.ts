/**
 * Which stroke is the blow? Before a cut the arm goes the other way (the wind-up) and after it comes back; all three look alike
 * to a detector. Here a stroke is weighed against the path of the tip just before it and against how this player usually strikes:
 * a blow comes out of a turn, or is as fast as the others. What is neither waits a moment: a wind-up turns round, a blow does not.
 * Units: u (shoulder widths) relative to the shoulders, ms. Pure.
 */
import { CutDetector, dirOf } from '../../track/cuts.ts';
import type { Cut, SaberState } from '../../track/types.ts';

export const SWING = {
  /** How long ago the way back before the stroke may have been. */
  primedMs: 380,
  /** Share of the usual speed that makes a stroke out of a turn a blow. */
  easy: 0.68,
  /** From a wind-up to its blow, at most. */
  pairMs: 450,
  /** Waiting for the turn: share of the time the stroke has taken, and its limits, ms. */
  wait: 1.8, waitMin: 120, waitMax: 320,
  /** It seems to be turning just now: that much longer. */
  late: 60,
  /** The turn: this far back from the farthest point, u. */
  turn: 0.45,
  /** A stroke that did not turn: slower than this share it is only the arm finding its place. */
  least: 0.75, fade: 0.95,
  /** After the turn: this way back, within that time, at this share of the usual speed, is the blow, before (or without) a recognised stroke. */
  cut: 2.4, cutMs: 420, brisk: 0.45, lazy: 1.5,
  /** Peak speed of a gentle blow, u/s: what is expected before one was seen, and the least expected ever. */
  usual: 15,
};
const N = 48;

export type Why = 'turn' | 'lift' | 'cross';

export class SwingReader {
  private cuts = new CutDetector();
  private ts = new Float64Array(N); private xs = new Float64Array(N); private ys = new Float64Array(N); private n = 0;
  private wait: { cut: Cut; why: Why; until: number; x: number; y: number; far: number; /** sample of the farthest point */ at: number } | null = null;
  /** Peak speed of this player's blows: a faster stroke counts at once, and is forgotten little by little with every slower one. */
  usual = SWING.usual;
  /** The least expected ever; lower for a player whose blows were measured to be gentle. */
  floor = SWING.usual;
  /** `share` of the usual speed. What was learned from faster blows stays. */
  expect(share: number) {
    const f = SWING.usual * share; if (f === this.floor) return;
    this.usual = this.usual <= this.floor ? f : Math.max(this.usual, f); this.floor = f;
  }
  /** Strokes seen so far: with the first ones nothing is known about this player's speed. */
  known = 0;
  /** `primed`: the way back before a stroke that makes it a blow, u. */
  constructor(private readonly primed: number) {}

  /** Was the tip really seen at `t` and just before? */
  sees(t: number) { return this.n > 1 && t - this.ts[(this.n - 2) % N] < 110; }
  /** Did the tip go along with this stroke of the other witness? Then it was too quick or too blurred to be recognised, not idle. */
  follows(c: Cut) {
    if (!this.n) return false;
    const a = c.degrees * Math.PI / 180, e = (this.n - 1) % N; let k = this.n - 1; while (k > Math.max(0, this.n - N) && this.ts[k % N] > c.onset) k--;
    return (this.xs[e] - this.xs[k % N]) * Math.cos(a) + (this.ys[e] - this.ys[k % N]) * Math.sin(a) > 2.2;
  }
  /** What it waits for: the turn, or the arms to show whether they lift the sword or cross. */
  get waiting(): Why | null { return this.wait?.why ?? null; }

  /** The last stroke that had to wait: the next one the other way, not much slower, is the blow it prepared. */
  private windup: { t: number; cut: Cut } | null = null;
  /** Where and when a wind-up turned round. */
  private turned: { t: number; x: number; y: number; cut: Cut; why: Why } | null = null;

  reset() { this.cuts.reset(); this.n = 0; this.wait = this.turned = this.windup = null; this.seen.t = -1e9; }
  drop() { this.wait = null; }
  /** The blow was struck. */
  done() { this.wait = this.turned = this.windup = null; }
  /** The last stroke, blow or not. */
  readonly seen = { t: -1e9, peak: 0, deg: 0 };
  /** Has it just seen a stroke that way? */
  knows(deg: number, t: number) { return t - this.seen.t < 130 && Math.cos((deg - this.seen.deg) * Math.PI / 180) > 0.5; }

  /** One look at the tip (relative to the shoulders). Returns a stroke when one is recognised. */
  push(s: SaberState, least: number): Cut | null {
    if ((s.source === 'bands' || s.source === 'tip' || s.source === 'forearm') && s.u > 0) {
      if (this.n && s.t - this.ts[(this.n - 1) % N] > 350) { this.n = 0; this.wait = this.turned = null; }
      const i = this.n++ % N; this.ts[i] = s.t; this.xs[i] = s.tip.x / s.u; this.ys[i] = s.tip.y / s.u;
    }
    const c = this.cuts.push(s);
    if (!c || c.confidence < least) return null;
    this.seen.t = s.t; this.seen.peak = c.peak; this.seen.deg = c.degrees;
    this.known++;
    this.usual = Math.max(c.confidence >= 0.35 ? c.peak : 0, this.usual * SWING.fade, this.floor);
    return c;
  }
  /** How far the tip had gone against this direction before the stroke began. */
  private before(c: Cut, dx: number, dy: number) {
    let from = NaN, most = 0;
    for (let k = this.n - 1; k >= Math.max(0, this.n - N); k--) {
      const i = k % N; if (this.ts[i] > c.onset + 1) continue;
      if (this.ts[i] < c.onset - SWING.primedMs) break;
      const p = this.xs[i] * dx + this.ys[i] * dy;
      if (Number.isNaN(from)) from = p; else most = Math.max(most, p - from);
    }
    return most;
  }

  /** A stroke has been recognised. The blow, or null: it waits `ms`. `sure`: fast enough to believe it although nothing came before it. */
  offer(c: Cut, t: number, sure: number, ms = Math.min(SWING.waitMax, Math.max(SWING.waitMin, SWING.wait * (t - c.onset)))): Cut | null {
    const a = c.degrees * Math.PI / 180, q = c.peak / this.usual, w = this.windup;
    this.wait = null;
    if (w && t - w.t < SWING.pairMs && c.peak > 0.75 * w.cut.peak && q > 0.4 && Math.cos(a - w.cut.degrees * Math.PI / 180) < -0.3) return c;
    if (q >= sure || (q >= SWING.easy && this.before(c, Math.cos(a), Math.sin(a)) >= this.primed)) return c;
    this.hold(c, t, 'turn', ms);
    return null;
  }
  hold(cut: Cut, t: number, why: Why, ms: number) {
    const a = cut.degrees * Math.PI / 180, x = Math.cos(a), y = Math.sin(a), i = (this.n - 1) % N;
    this.wait = { cut, why, until: t + ms, x, y, far: this.xs[i] * x + this.ys[i] * y, at: i };
    this.turned = null; if (why !== 'cross') this.windup = { t, cut };
  }
  /** Every frame: a stroke that did not turn round was the blow after all. `more`: ms, the arms have not decided yet. */
  tick(t: number, more = 0): Cut | null {
    const w = this.wait; if (!w) return null;
    const i = (this.n - 1) % N, p = this.xs[i] * w.x + this.ys[i] * w.y, back = w.far - p;
    if (back < 0) { w.far = p; w.at = i; }
    if (back > SWING.turn) { this.turned = { t: this.ts[w.at], x: this.xs[w.at], y: this.ys[w.at], cut: w.cut, why: w.why }; this.wait = null; return null; }
    if (t < w.until + (back > 0.12 ? SWING.late : 0) + more) return null;
    this.wait = null;
    return w.cut.peak >= SWING.least * this.usual ? w.cut : null;
  }
  /** The way from the turn, once it is long and quick enough to be the blow. When it is lazier than the stroke before it, that one was the blow. */
  strike(t: number, least = SWING.cut): Cut | null {
    const q = this.turned; if (!q) return null;
    if (t - q.t > SWING.cutMs) { this.turned = null; return null; }
    const i = (this.n - 1) % N, dx = this.xs[i] - q.x, dy = this.ys[i] - q.y, d = Math.hypot(dx, dy), v = d / Math.max(20, this.ts[i] - q.t) * 1500, deg = Math.atan2(dy, dx) * 180 / Math.PI;
    if (this.ts[i] !== t) return null;
    if (q.why === 'turn' && d > SWING.lazy && v < 0.5 * q.cut.peak && q.cut.peak > SWING.easy * this.usual) { this.turned = null; return q.cut; }
    if (d < least || v < SWING.brisk * this.usual || v < 0.7 * q.cut.peak) return null;
    this.turned = null;
    return { dir: dirOf(deg), degrees: deg, length: d, peak: Math.max(v, 0.7 * this.usual), onset: q.t, end: t, t, confidence: 0.5 };
  }
}
