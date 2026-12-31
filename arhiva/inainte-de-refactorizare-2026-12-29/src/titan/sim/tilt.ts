/** The living floor: how the back leans, what it will do in a second, the steps of the giant. */
import type { Side } from '../types.ts';
import { TILT } from './tuning.ts';
import { TAU, clamp } from '../../act/sim/util.ts';
import type { World } from './world.ts';

const smooth = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
export class Tilt {
  private from = 0; to = 0; private start = 0; private len = 1;
  stride = 0; private foot = 0;
  private readonly w: World;
  constructor(w: World) { this.w = w; }
  /** Leans to `to`; it creaks first. Returns the seconds until it is there. */
  lean(to: number, len: number = TILT.move) {
    if (to === this.to) return Math.max(0, this.start + this.len - this.w.time);
    this.from = this.at(this.w.time); this.to = to; this.start = this.w.time + TILT.creak; this.len = len;
    this.w.emit({ type: 'tilt', to, seconds: TILT.creak + len }); return TILT.creak + len;
  }
  private at(t: number) { return this.from + (this.to - this.from) * smooth((t - this.start) / this.len); }
  private sway(s: number) { return TILT.sway * Math.sin(TAU * s); }
  get now() { return this.at(this.w.time) + this.sway(this.stride); }
  get coming() { return this.at(this.w.time + TILT.ahead) + this.sway(this.stride + TILT.ahead / TILT.stride); }
  get level() { return this.to === 0 && this.w.time >= this.start + this.len; }
  /** Straight at once, for a new plate. */
  flat() { this.from = this.to = 0; this.start = this.w.time - 9; this.len = 1; }
  /** The foot that will come down after about `s` seconds. */
  nextFoot(s: number): Side { return ((this.stride + s / TILT.stride) % 1) < 0.5 ? 'R' : 'L'; }
  step(dt: number) {
    this.stride = (this.stride + dt / TILT.stride) % 1; const foot = this.stride < 0.5 ? 0 : 1;
    // While a leg is raised for the great step the small ones are silent.
    if (foot !== this.foot) { this.foot = foot; if (!this.w.threats.stamping) this.w.emit({ type: 'footfall', side: foot ? 'R' : 'L', power: TILT.step }); }
  }
}
