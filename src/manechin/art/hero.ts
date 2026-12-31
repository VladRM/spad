/** The hero is the one of the guards (src/garzi/art/hero.ts). That rig reads the view of the guards, so one is written for it here: what he has to hit stands in for "the guard". */
import type { Vector3 } from 'three';
import makeRig from '../../garzi/art/hero.ts';
import type { GuardsHeroRig } from '../../garzi/look.ts';
import type { Blow as GuardBlow, GuardsView, GuardView, HeroView as GuardsHero, Kind } from '../../garzi/types.ts';
import { ROBOT_Z } from '../tuning.ts';
import type { Ask, DummyView } from '../types.ts';

type Loose<T> = { -readonly [K in keyof T]: T[K] };
const BLOW: Record<Ask, GuardBlow> = { low: 'low', high: 'high', piston: 'slam' };
export const guard = (): Loose<GuardView> => ({ id: 1, kind: 'hammer' as Kind, x: 0, z: ROBOT_Z, yaw: 0, act: 'idle', since: 0, k: 0, blow: null, nth: 0, of: 1, left: 0, from: 1, hp: 1, plates: 3, hurt: { since: 9999, power: 0, by: 'burst' } });
/** What is coming, as the guards would say it: read by the hero (he braces himself) and by the signs on the floor. */
export function coming(v: DummyView, g: Loose<GuardView>) {
  const a = v.arms.filter((x) => (x.act === 'warn' || x.act === 'sweep') && x.left > -0.15).sort((p, q) => p.left - q.left)[0], p = v.piston.act === 'warn' && (!a || v.piston.left < a.left) ? v.piston : null;
  if (!a && !p) { g.act = 'idle'; g.blow = null; g.left = 0; return g; }
  g.left = p ? p.left : a!.left; g.act = g.left > 0 ? 'warn' : 'after'; g.blow = BLOW[p ? 'piston' : a!.ask]; g.from = p ? 1 : a!.from; g.since = p ? p.since : a!.act === 'warn' ? a!.since : a!.since + 1; g.k = Math.min(1, g.since / Math.max(0.1, g.since + g.left)); return g;
}
export class Hero {
  readonly guard = guard(); private readonly h: Loose<GuardsHero>; private readonly view: Loose<GuardsView>; private hitAt = -1e9; private beside = 0; private right = true;
  private constructor(readonly rig: GuardsHeroRig) {
    this.h = { x: 0, y: 0, z: 0, yaw: Math.PI, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: 0, hearts: 5, maxHearts: 5, safe: false, lean: 0 };
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, round: 0, guards: [this.guard], focus: 1, hero: this.h, shots: [], chance: null, chain: 0, charge: 0, hint: null, sword: null, stats: { seconds: 0, links: 0, best: 0, perfect: 0, heartsLost: 0, specials: 0, friends: 0, retries: 0 } };
  }
  static async make() { return new Hero(await makeRig()); }
  wear(r: string[]) { this.rig.wear(r); }
  hand(h: 'left' | 'right') { this.right = h === 'right'; this.rig.hand(h); }
  hit(time: number) { this.hitAt = time; }
  reset() { this.hitAt = -1e9; this.beside = 0; }
  /** aim: what the blade should reach. */
  update(v: DummyView, aim: Vector3, t: number, dt: number) {
    const h = this.h, s = v.hero, g = coming(v, this.guard), w = this.view; this.beside += ((v.state === 'won' && v.scene === 'friend' && this.right ? 1 : 0) - this.beside) * (1 - Math.exp(-dt * 4)); h.x = s.x - 1.9 * this.beside; /* he cheers beside the robot, not before him */ h.y = s.y; h.act = s.act; h.since = s.since; h.k = s.k; h.dir = s.dir; h.riposte = s.blow; h.degrees = s.degrees; h.hearts = s.hearts; h.safe = s.safe; h.lean = s.lean;
    // he strikes at it, and runs a step towards it while he does
    if (s.act === 'slash' || v.chance) { g.x = aim.x; g.z = aim.z; g.act = 'open'; } else { g.x = 0; g.z = ROBOT_Z; } g.hurt.since = (v.time - this.hitAt) * 1000; g.hurt.power = 1;
    w.now = v.now; w.time = v.time; w.pace = v.pace; w.state = v.state; w.sword = v.sword; w.chance = v.chance ? { what: 'burst', left: v.chance.left, k: v.chance.k } : null; this.rig.update(w as GuardsView, t, dt);
  }
}
