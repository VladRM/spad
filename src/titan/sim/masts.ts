/** The masts on the giant's back: life, dizziness, what they are loading. */
import { MASTS } from '../frame.ts';
import type { MastId, MastView } from '../types.ts';
import { FEEL, MAST } from './tuning.ts';
import type { World } from './world.ts';

export const IDS = Object.keys(MASTS) as MastId[];
export class Mast {
  readonly view: MastView; hp: number; stun = 0; hurtAt = -1e9;
  readonly id: MastId; readonly part: number;
  constructor(id: MastId) { const m = MASTS[id]; this.id = id; this.part = m.part; this.hp = MAST.hp[id]; this.view = { id, x: m.x, z: m.z, height: m.height, state: 'asleep', hp: 1, load: 0, hurt: { since: 9999, power: 0 } }; }
}
export class Masts {
  readonly all = IDS.map(id => new Mast(id)); readonly views: readonly MastView[] = this.all.map(m => m.view);
  private readonly w: World;
  constructor(w: World) { this.w = w; }
  get(id: MastId) { return this.all[IDS.indexOf(id)]; }
  /** Every mast as it is at the beginning of a part. */
  ready(part: number) { for (const m of this.all) { m.hp = MAST.hp[m.id]; m.stun = 0; m.hurtAt = -1e9; m.view.state = m.part === part ? 'awake' : m.part < part ? 'gone' : 'asleep'; } }
  /** Can be hit. */
  alive(m: Mast) { return m.view.state === 'awake' || m.view.state === 'stunned'; }
  get left() { let n = 0; for (const m of this.all) if (this.alive(m)) n++; return n; }
  get dead() { return this.all.find(m => m.view.state === 'dead') ?? null; }
  /** Share of life of the present part. */
  get share() { let hp = 0, max = 0; for (const m of this.all) if (m.part === this.w.part) { hp += Math.max(0, m.hp); max += MAST.hp[m.id]; } return max ? hp / max : 0; }
  /** The one that is loading, else the nearest to the hero. */
  get aim(): MastId | null {
    let best: Mast | null = null, far = Infinity;
    for (const m of this.all) if (this.alive(m)) { const d = Math.abs(m.view.x - this.w.hero.x) - (this.w.threats.load(m.id) > 0 ? 1000 * this.w.threats.load(m.id) : 0); if (d < far) { far = d; best = m; } }
    return best?.id ?? null;
  }
  /** Lightning arrives. `loading`: it was loading when the blow was struck. */
  hit(id: MastId, points: number, power: number, loading: boolean) {
    const w = this.w, m = this.get(id); if (!this.alive(m)) return;
    const cancelled = w.threats.cancel(id); loading ||= cancelled;
    const soft = 1 / (1 - Math.min(MAST.weakMax, MAST.weaker * w.retries));
    m.hp -= points * (loading || m.stun > 0 ? MAST.loading : 1) * soft; m.hurtAt = w.real; m.view.hurt.power = power;
    w.stop(FEEL.stopMast[Math.min(3, Math.max(1, Math.round(power))) - 1]); w.emit({ type: 'mastHit', mast: id, power, loading });
    if (m.hp <= 0.01) { m.hp = 0; m.stun = 0; m.view.state = 'dead'; w.slow(FEEL.dead); w.emit({ type: 'mastDead', mast: id }); }
    else if (loading) { m.stun = MAST.stun; m.view.state = 'stunned'; }
  }
  step(dt: number) { for (const m of this.all) if (m.stun > 0 && (m.stun -= dt) <= 0) { m.stun = 0; if (m.view.state === 'stunned') m.view.state = 'awake'; } }
  write() { for (const m of this.all) { m.view.hp = m.hp / MAST.hp[m.id]; m.view.load = this.w.threats.load(m.id); m.view.hurt.since = Math.min(9999, this.w.real - m.hurtAt); } }
}
