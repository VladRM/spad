/** Recognises swings of the sword from the path of its tip. Pure, driven by capture time. */
import type { Cut, CutDir, SaberState } from './types';

/** All in shoulder widths (and per second). */
const V_ON = 1.5, V_OFF = 1.0;
/** Slower than this at its fastest is repositioning, not a cut. */
const V_CUT = 2.6;
const MIN_PATH = 1.2;
/** Faster than any arm: a tracking jump. */
const V_MAX = 60;
/** Longest hole in the data a swing survives, ms. */
const MAX_GAP = 200;
/** Share of the peak speed that counts as the middle of the swing. */
const CORE = 0.6;
/** A turn sharper than this starts another swing. */
const TURN = Math.cos(80 * Math.PI / 180);
const DIRS: CutDir[] = ['right', 'up-right', 'up', 'up-left', 'left', 'down-left', 'down', 'down-right'];
export const dirOf = (deg: number): CutDir => DIRS[((Math.round(deg / 45) % 8) + 8) % 8];

interface Step { t0: number; t1: number; dx: number; dy: number; d: number; v: number; c: number }

export class CutDetector {
  private prev: { t: number; x: number; y: number; c: number } | null = null;
  private steps: Step[] = [];
  /** The current swing began with the very first sight of the tip. */
  private fresh = false;
  private newborn = NaN;
  private fired: { x: number; y: number } | null = null;

  reset() { this.prev = null; this.steps.length = 0; this.fired = null; }

  push(s: SaberState): Cut | null {
    const p = this.prev;
    if (p && s.t <= p.t) return null;
    // Guessed tips say nothing about where the sword really went.
    const seen = (s.source === 'bands' || s.source === 'tip' || s.source === 'forearm') && s.u > 0 && s.confidence > 0.1;
    if (!seen) { if (p && s.t - p.t > MAX_GAP) return this.finish(s.t); return null; }
    this.prev = { t: s.t, x: s.tip.x, y: s.tip.y, c: s.confidence };
    if (!p) { this.newborn = s.t; return null; }
    if (s.t - p.t > MAX_GAP) { const c = this.finish(p.t); this.prev = { t: s.t, x: s.tip.x, y: s.tip.y, c: s.confidence }; this.newborn = s.t; return c; }

    const dx = (s.tip.x - p.x) / s.u, dy = (s.tip.y - p.y) / s.u, d = Math.hypot(dx, dy), v = d / (s.t - p.t) * 1000;
    if (v > V_MAX) { this.steps.length = 0; this.fired = null; return null; }
    const step: Step = { t0: p.t, t1: s.t, dx, dy, d, v, c: Math.min(p.c, s.confidence) };
    let out: Cut | null = null;

    if (this.steps.length) {
      const peak = this.peak();
      // The return stroke: judged against the fastest part so far (or the cut already reported).
      const m = this.fired ?? this.core(peak);
      const turned = d > 0.08 && (dx * m.x + dy * m.y) < TURN * d * Math.hypot(m.x, m.y);
      if (turned || v < Math.max(V_OFF, 0.25 * peak)) out = this.finish(p.t, !turned && s.confidence >= 0.5);
    }
    if (!this.steps.length) this.fresh = p.t === this.newborn;
    if (this.steps.length || v > V_ON) this.steps.push(step);
    if (!out && this.steps.length && !this.fired) out = this.judge(s.t, false);
    return out;
  }

  private peak() { let m = 0; for (const s of this.steps) if (s.v > m) m = s.v; return m; }

  /** Peak over three steps (about 0.1 s) unless the swing is shorter: one noisy step does not make a slow move fast. */
  private steady() {
    const st = this.steps, k = Math.min(3, st.length); let m = 0;
    for (let i = 0; i + k <= st.length; i++) {
      let x = 0, y = 0; for (let j = i; j < i + k; j++) { x += st[j].dx; y += st[j].dy; }
      m = Math.max(m, Math.hypot(x, y) / (st[i + k - 1].t1 - st[i].t0) * 1000);
    }
    return m;
  }

  /** Sum of the steps in the fastest part, above `level`. */
  private core(peak: number, level = CORE * peak) {
    let x = 0, y = 0, n = 0, c = 0;
    for (const s of this.steps) if (s.v >= level) { x += s.dx; y += s.dy; n++; c += s.c; }
    return { x, y, n, c: n ? c / n : 0 };
  }

  /** `rests`: the tip is still seen where the last step took it. */
  private finish(t: number, rests = false): Cut | null {
    const c = this.fired || !this.steps.length ? null : this.judge(t, true, rests);
    this.steps.length = 0; this.fired = null;
    return c;
  }

  private judge(t: number, over: boolean, rests = false): Cut | null {
    const st = this.steps, peak = this.peak();
    if (this.steady() < V_CUT) return null;
    let path = 0, x = 0, y = 0;
    for (const s of st) { path += s.d; x += s.dx; y += s.dy; }
    if (path < MIN_PATH || Math.hypot(x, y) < 0.7 * path) return null;
    // One step alone may be a wrong blob: the fast part needs company going the same way.
    // Exception: a swing too fast for the camera, lost in the middle but seen well before and after.
    const pk = st.findIndex(s => s.v === peak), near = [st[pk - 1], st[pk + 1]];
    const bridged = rests && st[pk].t1 - st[pk].t0 > 60 && st[pk].c >= 0.5;
    if (!bridged && !near.some(n => n && n.v > 0.25 * peak && n.dx * st[pk].dx + n.dy * st[pk].dy > 0.35 * n.d * st[pk].d)) return null;

    const now = st[st.length - 1].v;
    // While it still speeds up, an arc's direction is not known yet; past the peak, the part above the
    // current speed is symmetric around it, so its chord is already the final direction.
    if (!over && now > 0.88 * peak) return null;
    const core = this.core(peak, over ? CORE * peak : Math.max(CORE * peak, Math.min(now, 0.85 * peak)));
    const degrees = Math.atan2(core.y, core.x) * 180 / Math.PI;
    this.fired = { x: core.x, y: core.y };
    // Near the border between two directions, or resting on very few frames: say so.
    const off = Math.abs(degrees - Math.round(degrees / 45) * 45), sure = 1 - 0.4 * Math.max(0, off - 12) / 10.5;
    // First seen already at speed (it came in over the edge of the picture): the direction is that of the visible part only.
    const partial = st[0].v > 0.5 * peak && this.fresh ? 0.6 : 1;
    const few = st.length < 3 ? 0.75 : st.length < 4 ? 0.9 : 1;
    return {
      dir: dirOf(degrees), degrees, length: path, peak, onset: st[0].t0, end: st[st.length - 1].t1, t,
      confidence: Math.max(0.05, Math.min(1, core.c * sure * few * partial)),
    };
  }
}
