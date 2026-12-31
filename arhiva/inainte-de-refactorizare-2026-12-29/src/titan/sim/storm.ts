/** Lightning from the sky into the sword, and from the sword into a mast. */
import { MASTS } from '../frame.ts';
import type { Bolt, MastId, TitanView } from '../types.ts';
import { FEEL, SLASH, STORM } from './tuning.ts';
import { clamp } from '../../act/sim/util.ts';
import type { World } from './world.ts';

type Shot = { v: Bolt; t: number; loading: boolean };
export class Storm {
  sky = 1; held: 0 | 1 | 2 | 3 = 0; private life = 0;
  /** Seconds of pulling since the last catch; whether this raise still takes from the sky. */
  private pull = 0; private open = false;
  /** Counted for the hints: raises that brought something, throws. */
  caught = 0; thrown = 0; heldFor = 0;
  readonly bolts: Bolt[] = []; private shots: Shot[] = []; private id = 0;
  private readonly w: World;
  constructor(w: World) { this.w = w; }

  /** The sword goes up. */
  up() { this.pull = 0; this.open = this.sky >= 1; }
  /** ... and comes down: what was taken is gone from the sky. */
  down() { if (this.open && this.took) this.sky = 0; this.open = this.took = false; this.pull = 0; }
  private took = false;
  private wait(n: number) { return n ? STORM.at[n] - STORM.at[n - 1] : STORM.at[0]; }
  get next() { return this.open && this.held < 3 ? clamp(this.pull / this.wait(this.held)) : 0; }
  gain(share: number) { if (!this.took) this.sky = clamp(this.sky + share); }
  private add(n: number) { this.held = Math.min(3, this.held + n) as 1 | 2 | 3; this.life = STORM.life; this.caught++; if (this.held === 3) { this.w.stats.triples++; this.w.director.say('three'); } }
  steal(mast: MastId) {
    const w = this.w; this.add(STORM.steal); this.pull = 0; w.stats.stolen++; w.slow(FEEL.steal); w.emit({ type: 'steal', held: this.held as 1 | 2 | 3, mast }); w.director.say('steal');
  }
  spill() { if (!this.held) return; this.held = 0; this.w.emit({ type: 'spill' }); }
  clear() { this.held = 0; this.sky = 1; this.pull = 0; this.open = this.took = false; this.shots.length = this.bolts.length = 0; }

  /** Where a blow in this direction sends it. Only a blow clearly to one side is taken at its word, and only if a mast lives there. */
  target(degrees: number): MastId | null {
    const w = this.w, side = Math.cos(degrees * Math.PI / 180), aim = w.masts.aim; if (Math.abs(side) < SLASH.steep) return aim;
    let best = aim; const s = Math.sign(side); if (aim && Math.sign(MASTS[aim].x) === s) return aim;
    for (const m of w.masts.all) if (w.masts.alive(m) && Math.sign(m.view.x) === s) best = m.id;
    return best;
  }
  /** The next blow lets it go. */
  release(degrees: number) {
    const w = this.w, power = this.held; if (!power) return;
    const to = this.target(degrees), v: Bolt = { id: ++this.id, from: { x: w.hero.x, y: w.hero.y + STORM.from }, to, power, k: 0 };
    this.held = 0; this.thrown++; this.shots.push({ v, t: 0, loading: to !== null && w.threats.load(to) > 0 }); this.bolts.push(v);
    w.emit({ type: 'throw', to, power, degrees });
  }
  step(dt: number) {
    const w = this.w, up = w.hero.raise.up && w.live;
    if (up && this.open && this.held < 3) {
      this.pull += dt;
      if (this.pull >= this.wait(this.held)) { this.pull = 0; this.took = true; this.add(1); w.stats.caught++; w.emit({ type: 'catch', held: this.held as 1 | 2 | 3 }); }
    }
    if (!up) { this.sky = Math.min(1, this.sky + dt / STORM.refill); }
    // (A raise that began under an empty sky goes on when it has filled.)
    else if (!this.open && this.held < 3) { this.sky = Math.min(1, this.sky + dt / STORM.refill); if (this.sky >= 1) { this.open = true; this.pull = 0; } }
    if (this.held) { this.heldFor += dt; if (w.open && (this.life -= dt) <= 0) this.spill(); } else this.heldFor = 0;
    for (let i = 0; i < this.shots.length; i++) {
      const s = this.shots[i]; s.t += dt; s.v.k = clamp(s.t / STORM.flight);
      if (s.t < STORM.flight) continue;
      this.shots.splice(i, 1); this.bolts.splice(i--, 1);
      if (s.v.to) w.masts.hit(s.v.to, STORM.damage[s.v.power - 1], s.v.power, s.loading);
    }
  }
  write(v: TitanView['storm']) { v.sky = this.took ? 1 - this.held / 3 : this.sky; v.held = this.held; v.next = this.next; v.aim = this.w.masts.aim; }
}
