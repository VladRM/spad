/** The hero (hero-rig.ts) and where he is: on the bridge, up at the crest, under the belly, running on the back. In a ride the rules only say how long it is; the way of the figure is made here, and it is one single line from the floor to the plate and back. */
import { Vector3 } from 'three';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import type { GuardView, Kind } from '../../garzi/types.ts';
import { RIDE, TIME } from '../tuning.ts';
import type { DawnView, Side } from '../types.ts';
import makeRig, { type FlyHero, type GuardsView, type HeroRig } from './hero-rig.ts';

/** Where he hangs when he strikes at the dragon: always the same place, the dragon is brought to a halt before it (dragon.ts, `dock`). */
export const HANG_AT = new Vector3(0, 2.5, 0.8);

type Loose<T> = { -readonly [K in keyof T]: T[K] };
export class Hero {
  /** Where he is; where the blade went in. */ readonly at = new Vector3(); readonly cut = new Vector3(); private readonly guard: Loose<GuardView>; private readonly h: Loose<FlyHero>; private readonly view: Loose<GuardsView>; private struck = false; private rideFor = 0;
  private constructor(readonly rig: HeroRig) {
    this.guard = { id: 1, kind: 'hammer' as Kind, x: 0, z: 3, yaw: Math.PI, act: 'idle', since: 0, k: 0, blow: null, nth: 0, of: 1, left: 0, from: 1, hp: 1, plates: 3, hurt: { since: 9999, power: 0, by: 'burst' } };
    this.h = { x: 0, y: 0, z: 0, yaw: 0, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: 0, hearts: 5, maxHearts: 5, safe: false, lean: 0, cut: -1, speed: 0 };
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, round: 0, guards: [this.guard], focus: 1, hero: this.h, shots: [], chance: null, chain: 0, charge: 0, hint: null, sword: null, stats: { seconds: 0, links: 0, best: 0, perfect: 0, heartsLost: 0, specials: 0, friends: 0, retries: 0 } };
  }
  static async make() { return new Hero(await makeRig()); }
  wear(r: string[]) { this.rig.wear(r); }
  hand(h: 'left' | 'right') { this.rig.hand(h); }
  reset() { this.at.set(0, 0, 0); this.struck = false; this.rideFor = 0; }
  /** target: the plate, the chain, or the thief that he is after; side: where it is. */
  update(v: DawnView, target: Vector3, side: Side, t: number, dt: number) {
    const h = this.h, s = v.hero, w = this.view, r = v.ride, a = this.at, back = v.part === 2; h.shield = s.shield; h.degrees = s.degrees; h.hearts = s.hearts; h.safe = s.safe; h.lean = s.lean; h.k = s.k; h.speed = back && v.state === 'play' && v.scene !== 'intro' ? TIME.speed : 0;
    if (r) {
      const high = r.ask === 'skim' || r.ask === 'up', c = r.struck; this.rideFor = r.since; h.act = high ? 'fly' : 'slip'; h.since = r.since; h.cut = c; h.k = r.k; if (c < 0) this.struck = false; else if (!this.struck) { this.struck = true; this.cut.copy(target); }
      const T = this.struck ? this.cut : target, up = ease(r.since / 0.34);
      if (high) {
        // up, hanging before it; one push into the blow; there he stays while it breaks; then one arc down to where he stood
        const hx = back ? T.x * 0.2 : 0, hy = back ? T.y - 3.4 : HANG_AT.y, hz = back ? T.z - 2.7 : HANG_AT.z, sway = 0.07 * Math.sin(r.since * 5); if (c < 0) a.set(hx * up, lerp(s.y, hy + sway, up), hz * up);
        else { const push = ease(c / 0.09), x = clamp((c - 0.48) / (RIDE.len.jump - 0.52)), home = ease(x), top = hy + 0.22 * push; a.set(hx * (1 - home), Math.max(0, lerp(top, 0, x * x) + 0.8 * Math.sin(Math.PI * x)), (hz + 0.4 * push) * (1 - home)); }
      } else { const x = c < 0 ? 0 : clamp((c - 0.45) / (RIDE.len.duck - 0.45)), on = (1 - Math.exp(-2.6 * r.since)) * (back ? 1.1 : 2.6); a.set(back ? side * -0.0 : 0, 0, on * (1 - ease(x))); }
    } else {
      this.struck = false; h.act = s.act === 'shield' ? 'move' : s.act; h.since = s.since; h.cut = -1; if (v.part === 0 && v.scene === 'intro' && v.sceneSince < 1.5) { h.act = 'kneel'; h.since = v.sceneSince; } const boarding = back && v.scene === 'intro' && v.sceneSince < 1.15; if (boarding) { const k = v.sceneSince / 1.15; a.set(0, 9 * (1 - k * k), 0); h.act = 'jump'; h.k = 0.2 + 0.75 * k; h.since = k; } else { a.x = damp(a.x, 0, 11, dt); a.z = damp(a.z, 0, 11, dt); a.y = Math.max(s.y, damp(a.y, s.y, 12, dt)); if (a.y - s.y < 0.02) a.y = s.y; }
    }
    h.x = a.x; h.y = a.y; h.z = a.z; this.guard.x = 0; this.guard.z = a.z + 2.2; this.guard.act = s.act === 'slash' ? 'open' : 'idle';
    w.now = v.now; w.time = v.time; w.pace = v.pace; w.state = v.state; w.sword = v.sword; this.rig.update(w as GuardsView, t, dt);
  }
}
