/** One-Euro filter (Casiez et al.) that also exposes its derivative: steady when still, immediate when fast. */
export class OneEuro {
  x = 0;
  /** Filtered derivative, units per second. */
  v = 0;
  private t = NaN;
  private raw = 0;
  constructor(private minCutoff = 2.5, private beta = 6, private dCutoff = 7) {}

  push(x: number, tMs: number): number {
    if (!(tMs > this.t)) {
      if (Number.isNaN(this.t)) { this.x = this.raw = x; this.v = 0; this.t = tMs; }
      return this.x;
    }
    const dt = (tMs - this.t) / 1000;
    this.t = tMs;
    this.v += alpha(this.dCutoff, dt) * ((x - this.raw) / dt - this.v);
    this.raw = x;
    this.x += alpha(this.minCutoff + this.beta * Math.abs(this.v), dt) * (x - this.x);
    return this.x;
  }
  reset() { this.t = NaN; this.v = 0; }
}
const alpha = (fc: number, dt: number) => { const r = 2 * Math.PI * fc * dt; return r / (r + 1); };
