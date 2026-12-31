/** The hero is the one of the guards (src/garzi/art/hero.ts). That rig reads the view of the guards, so one is written for it here: the beetle stands in for "the guard". */
import { Group, Mesh, PlaneGeometry, type PerspectiveCamera, type Vector3 } from 'three';
import { damp, light, u } from '../../comun/fx/glsl.ts';
import makeRig from '../../garzi/art/hero.ts';
import type { GuardsHeroRig } from '../../garzi/look.ts';
import type { Blow as GuardBlow, GuardsView, GuardView, HeroView as GuardsHero, Kind } from '../../garzi/types.ts';
import type { Ask, BeetleEvent, BeetleView } from '../types.ts';

type Loose<T> = { -readonly [K in keyof T]: T[K] };
const BLOW: Record<Ask, GuardBlow> = { low: 'low', high: 'high', charge: 'thrust', stone: 'thrust' };
export const guard = (): Loose<GuardView> => ({ id: 1, kind: 'lance' as Kind, x: 0, z: -4, yaw: 0, act: 'idle', since: 0, k: 0, blow: null, nth: 0, of: 1, left: 0, from: 1, hp: 1, plates: 3, hurt: { since: 9999, power: 0, by: 'burst' } });
/** What is coming, as the guards would say it: read by the hero (he braces himself) and by the signs on the floor. */
export function coming(v: BeetleView, g: Loose<GuardView>) {
  const b = v.beetle, on = (b.act === 'warn' || b.act === 'strike' || b.act === 'charge') && b.left > -0.15 && b.left < 8; g.x = b.x; g.z = b.z;
  if (!on) { g.act = 'idle'; g.blow = null; g.left = 0; return g; }
  g.left = b.left; g.act = b.left > 0 ? 'warn' : 'after'; g.blow = BLOW[b.ask]; g.from = b.from; g.since = b.act === 'warn' ? b.since : b.since + 1; g.k = Math.min(1, g.since / Math.max(0.1, g.since + g.left)); return g;
}
export class Hero {
  readonly root = new Group(); /** light of the shield, for whoever lights the scene */ glow = 0; private readonly bubble: Mesh; private readonly u = { t: u(0), on: u(0), hit: u(9), stop: u(9) }; private on = 0; private hit = 9; private stopped = 9;
  readonly guard = guard(); private readonly h: Loose<GuardsHero>; private readonly view: Loose<GuardsView>; private hitAt = -1e9; private held = 0; private worn: string[] = [];
  private constructor(readonly rig: GuardsHeroRig) {
    // the bubble of src/tobogan/art/hero.ts: the same shield, the same light
    this.bubble = new Mesh(new PlaneGeometry(4.4, 4.4), light(this.u, 'varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `uniform float t, on, hit, stop; varying vec2 q;
      void main() { float R = 1.22 * (1. + .10 * exp(-hit * 9.) * sin(hit * 40.)), r = length(q), a = atan(q.y, q.x), k = r / R, h = exp(-hit * 5.5); if (r > 2.2) discard; vec4 o = vec4(0.);
        float in_ = smoothstep(1.02, .97, k), rim = smoothstep(.045, .0, abs(k - 1.)), soft = exp(-abs(k - 1.) * 9.), shine = smoothstep(.55, 1., k) * in_;
        over(o, vec3(.10, .62, .86), in_ * (.10 + .32 * shine * shine + .16 * h)); add(o, vec3(.45, .95, 1.), .55 * soft * (.6 + h)); over(o, mix(vec3(.62, .97, 1.), vec3(1.), .6), rim); add(o, vec3(.75, 1., 1.), in_ * .22 * smoothstep(.5, 1., sin(a * 1. + 2.2 + .3 * sin(t))) * smoothstep(.62, .86, k) * smoothstep(.95, .88, k));
        float w = hit * 5.; add(o, vec3(.6, .97, 1.), h * 1.2 * smoothstep(.16, 0., abs(k - w)) * step(w, 1.8)); float ray = pow(.5 + .5 * sin(a * 11. + sin(a * 5.) * 2.), 7.); add(o, vec3(.7, 1., 1.), h * 1.1 * ray * smoothstep(1.75, .3, k) * smoothstep(.1, .4, k)); add(o, vec3(1.), h * exp(-k * k * 7.) * .9);
        add(o, vec3(1., .75, .3), exp(-stop * 7.) * .7 * soft); gl_FragColor = o * on * step(.001, on); }`, { depth: true })); this.bubble.renderOrder = 8; this.bubble.frustumCulled = false; this.root.add(rig.root, this.bubble);
    this.h = { x: 0, y: 0, z: 0, yaw: Math.PI, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: 0, hearts: 5, maxHearts: 5, safe: false, lean: 0 };
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, round: 0, guards: [this.guard], focus: 1, hero: this.h, shots: [], chance: null, chain: 0, charge: 0, hint: null, sword: null, stats: { seconds: 0, links: 0, best: 0, perfect: 0, heartsLost: 0, specials: 0, friends: 0, retries: 0 } };
  }
  static async make() { return new Hero(await makeRig()); }
  /** The horns he wins here are never on his head before he has won them. */
  wear(r: string[]) { this.worn = r.filter((x) => x !== 'beetleHorns'); this.rig.wear(this.worn); }
  crown() { this.rig.wear([...this.worn, 'beetleHorns']); }
  hand(h: 'left' | 'right') { this.rig.hand(h); }
  onEvent(e: BeetleEvent, v: BeetleView) { if (e.type === 'hit' || e.type === 'crack') this.hitAt = v.time; else if (e.type === 'reflect') { this.held = 0.26; this.hit = 0; } else if (e.type === 'stop') { this.held = 0.12; this.stopped = 0; } }
  reset() { this.hitAt = -1e9; this.held = this.on = 0; this.hit = this.stopped = 9; this.rig.wear(this.worn); }
  /** aim: what the blade should reach. */
  update(v: BeetleView, aim: Vector3, camera: PerspectiveCamera, t: number, dt: number) {
    const h = this.h, s = v.hero, g = coming(v, this.guard), w = this.view; this.held -= dt; const back = this.held > 0 && s.act !== 'slash';
    h.x = s.x; h.y = s.y; h.z = s.z; h.act = s.act === 'land' ? 'duck' : s.act; h.since = s.since; h.k = s.k; h.dir = s.dir; h.shield = s.shield || back; h.riposte = s.blow; h.degrees = s.degrees; h.hearts = s.hearts; h.safe = s.safe; h.lean = s.lean;
    if (s.act === 'slash' || v.chance) { g.x = aim.x; g.z = aim.z; g.act = 'open'; } g.hurt.since = (v.time - this.hitAt) * 1000; g.hurt.power = 1;
    w.now = v.now; w.time = v.time; w.pace = v.pace; w.state = v.state; w.sword = v.sword; w.chance = back ? { what: 'return', left: 9, k: 1 } : v.chance ? { what: 'burst', left: v.chance.left, k: v.chance.k } : null; this.rig.update(w as GuardsView, t, dt);
    const want = s.shield || back ? 1 : 0, q = this.u, o = this.bubble; this.hit += dt; this.stopped += dt; this.on = damp(this.on, want, want > this.on ? 40 : 14, dt); q.t.value = t; q.hit.value = this.hit; q.stop.value = this.stopped; q.on.value = this.on < 0.02 && this.hit > 0.7 ? 0 : Math.max(this.on, Math.exp(-this.hit * 5) * 0.9); this.glow = Math.max(Math.exp(-this.hit * 4) * 1.5, this.on * 0.45);
    o.visible = q.on.value > 0; o.position.copy(this.rig.guard).lerp(this.rig.chest, 0.35); o.quaternion.copy(camera.quaternion); o.scale.setScalar(0.55 + 0.45 * Math.min(1, this.on * 1.02));
  }
}
