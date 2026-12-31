/**
 * How large are this player's own moves? Measured once, while each of the six moves is tried twice; afterwards the thresholds of the body reader follow.
 * Only ever easier: a move of the usual size, or one that was not measured, leaves everything as it is. Pure: no DOM, no clock.
 */
import type { Moves } from '../store.ts';
import type { Intent } from './types.ts';

/** The six moves, named as in src/comun/ui/figure.ts. */
export type MoveName = 'side' | 'jump' | 'duck' | 'shield' | 'slash' | 'epic';
export const SIZED = ['side', 'jump', 'duck', 'slash'] as const;
export type Sized = (typeof SIZED)[number];
/** Share of the usual thresholds, `LOWEST`..1. */
export type Scales = Record<Sized, number>;
/** What the reader saw in this frame, u and u/s. */
export interface Raw { /** from the middle, + = right */ side: number; sideV: number; /** below standing height */ drop: number; /** upwards, the slower of shoulders and hips */ rise: number; /** peak of a stroke that ended or was believed just now, blow or not; 0 = none */ cut: number }

/** The smallest typical size that the usual thresholds still read safely, as this meter measures it (films of player.synth.ts). */
export const REFERENCE: Scales = { side: 0.75, jump: 3.3, duck: 0.9, slash: 17 };
/** Below these a sway, a dip or an arm finding its place would count. */
export const LOWEST: Scales = { side: 0.72, jump: 0.75, duck: 0.72, slash: 0.63 };
export const USUAL: Scales = { side: 1, jump: 1, duck: 1, slash: 1 };

export function scalesOf(m: Moves | null | undefined): Scales {
  const r = { ...USUAL };
  if (m) for (const k of SIZED) { const x = m[k]; if (x && x > 0) r[k] = Math.min(1, Math.max(LOWEST[k], x / REFERENCE[k])); }
  return r;
}

/** Samples of a move before it is believed. */
export const ENOUGH = 2;
/** ms: a step is over at the latest / the fastest moment of a jump lies this long before or after it was recognised / two blows this close are one with its wind-up / a wind-up was taken for the blow: the real one follows within this time. */
const STEP = 900, BEFORE = 150, AFTER = 250, SAME = 600, REAL = 400;

export class MoveMeter {
  private readonly n: Record<MoveName, number> = { side: 0, jump: 0, duck: 0, shield: 0, slash: 0, epic: 0 };
  private readonly sizes: Record<Sized, number[]> = { side: [], jump: [], duck: [], slash: [] };
  private was = { duck: false, shield: false, raise: false };
  /** Where the player last stood quietly in the middle. */
  private stood = 0;
  private step: { t: number; dir: number; from: number; far: number } | null = null;
  private hop: { t: number; v: number } | null = null; private rises: { t: number; v: number }[] = [];
  private low = 0; private cutT = -1e9;

  count(m: MoveName) { return this.n[m]; }
  private take(k: Sized, size: number) { this.n[k]++; this.sizes[k].push(size); }

  push(i: Intent, r: Raw) {
    const t = i.t, was = this.was;
    // Whoever has left the picture has not finished the move.
    if (i.trouble === 'missing') { this.step = this.hop = null; this.rises.length = 0; was.duck = was.shield = was.raise = false; return; }

    if (this.step) {
      const s = this.step; s.far = Math.max(s.far, s.dir * (r.side - s.from));
      if (i.move !== s.dir || t - s.t > STEP) { this.take('side', s.far); this.step = null; }
    }
    if (i.dash) this.step = { t, dir: i.dash.dir, from: this.stood, far: i.dash.dir * (r.side - this.stood) };
    else if (!i.move && Math.abs(r.sideV) < 0.6) this.stood = r.side;

    this.rises.push({ t, v: r.rise }); while (t - this.rises[0].t > BEFORE) this.rises.shift();
    if (this.hop) { this.hop.v = Math.max(this.hop.v, r.rise); if (t - this.hop.t >= AFTER) { this.take('jump', this.hop.v); this.hop = null; } }
    if (i.jump) this.hop = { t, v: Math.max(...this.rises.map((q) => q.v)) };

    if (i.duck) this.low = was.duck ? Math.max(this.low, r.drop) : r.drop; else if (was.duck) this.take('duck', this.low);

    if (i.slash) {
      const all = this.sizes.slash;
      if (t - this.cutT < SAME && all.length) all[all.length - 1] = Math.max(all[all.length - 1], r.cut); else this.take('slash', r.cut);
      this.cutT = t;
    } else if (t - this.cutT < REAL) this.sizes.slash.push(Math.max(this.sizes.slash.pop()!, r.cut));
    if (i.shield && !was.shield) this.n.shield++;
    if (i.raise && !was.raise) this.n.epic++;
    was.duck = i.duck; was.shield = i.shield; was.raise = i.raise;
  }

  /** Typical sizes of what was seen often enough: of the two largest, because the small ones are half moves and wind-ups. */
  moves(): Moves {
    const m: Moves = { version: 1, done: false };
    for (const k of SIZED) { const v = [...this.sizes[k]].sort((a, b) => b - a); if (v.length >= ENOUGH) m[k] = (v[0] + v[1]) / 2; }
    m.done = SIZED.every((k) => m[k]);
    return m;
  }
}
