/**
 * The hero of the duels (src/garzi/art/hero.ts), untouched, told about the slide in his own language: a view of the guards in which the crab is one guard who stands open when it is time to strike.
 * He does not run, the water carries him: his place moves only sideways and up. What is new is the light of the shield, a clear bubble with a bright rim, and what he looks like when the pearl hits it.
 */
import { Group, Mesh, PlaneGeometry, type Vector3 } from 'three';
import { clamp, damp, light, u } from '../../comun/fx/glsl.ts';
import makeHero from '../../garzi/art/hero.ts';
import type { GuardsHeroRig } from '../../garzi/look.ts';
import type { GuardsView, GuardView, HeroAct as Act } from '../../garzi/types.ts';
import type { HeroAct, SlideEvent, SlideView } from '../types.ts';
import type { Air } from '../view/part.ts';

const ACTS: Record<HeroAct, Act> = { slide: 'move', dash: 'dash', jump: 'jump', fly: 'jump', duck: 'duck', slash: 'slash', hurt: 'hurt', down: 'down', won: 'won' };
/** Radius of the bubble. */
export const BUBBLE = 1.22;
export class HeroRig {
  readonly root = new Group(); readonly rig: GuardsHeroRig; readonly bubble: Mesh; private readonly u = { t: u(0), on: u(0), hit: u(0), age: u(9), stop: u(0) }; private readonly g: GuardView = { id: 1, kind: 'hammer', x: 0, z: -3, yaw: 0, act: 'idle', since: 0, k: 0, blow: null, nth: 0, of: 0, left: 9, from: 1, hp: 1, plates: 3, hurt: { since: 1e9, power: 0, by: 'burst' } };
  private readonly v = { now: 0, time: 0, pace: 1, state: 'play', why: null, round: 1, guards: [this.g], focus: 1, shots: [], chance: null, chain: 0, charge: 0, hint: null, sword: null, stats: {}, hero: { x: 0, y: 0, z: 0, yaw: Math.PI, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: -40, hearts: 5, maxHearts: 5, safe: false, lean: 0 } } as unknown as { -readonly [K in keyof GuardsView]: GuardsView[K] };
  private on = 0; private hit = 9; private held = 0; private stopped = 9; private readonly chance = { what: 'burst' as 'burst' | 'return', left: 9, k: 1 };
  constructor(rig: GuardsHeroRig) {
    this.rig = rig; this.root.add(rig.root); this.root.name = 'hero';
    this.bubble = new Mesh(new PlaneGeometry(4.4, 4.4), light(this.u, 'varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `uniform float t, on, hit, age, stop; varying vec2 q;
      void main() { float R = ${BUBBLE.toFixed(2)} * (1. + .10 * exp(-hit * 9.) * sin(hit * 40.)), r = length(q), a = atan(q.y, q.x), k = r / R, h = exp(-hit * 5.5); if (r > 2.2) discard; vec4 o = vec4(0.);
        float in_ = smoothstep(1.02, .97, k), rim = smoothstep(.045, .0, abs(k - 1.)), soft = exp(-abs(k - 1.) * 9.), shine = smoothstep(.55, 1., k) * in_;
        over(o, vec3(.10, .62, .86), in_ * (.10 + .32 * shine * shine + .16 * h)); add(o, vec3(.45, .95, 1.), .55 * soft * (.6 + h)); over(o, mix(vec3(.62, .97, 1.), vec3(1.), .6), rim); add(o, vec3(.75, 1., 1.), in_ * .22 * smoothstep(.5, 1., sin(a * 1. + 2.2 + .3 * sin(t))) * smoothstep(.62, .86, k) * smoothstep(.95, .88, k));
        float w = hit * 5.; add(o, vec3(.6, .97, 1.), h * 1.2 * smoothstep(.16, 0., abs(k - w)) * step(w, 1.8)); float ray = pow(.5 + .5 * sin(a * 11. + sin(a * 5.) * 2.), 7.); add(o, vec3(.7, 1., 1.), h * .9 * ray * smoothstep(1.75, .3, k) * smoothstep(.1, .4, k)); add(o, vec3(.45, .9, 1.), h * exp(-k * k * 7.) * .35);
        add(o, vec3(1., .75, .3), exp(-stop * 7.) * .7 * soft); gl_FragColor = o * on * step(.001, on); }`, { depth: true })); this.bubble.renderOrder = 8; this.bubble.frustumCulled = false; this.root.add(this.bubble);
  }
  reset() { this.on = 0; this.hit = this.stopped = 9; this.held = 0; }
  wear(ids: string[]) { this.rig.wear(ids); }
  hand(h: 'left' | 'right') { this.rig.hand(h); }
  onEvent(e: SlideEvent) { if (e.type === 'reflect') { this.hit = 0; this.held = 0.3; } else if (e.type === 'stop') { this.stopped = 0; this.held = 0.12; } }
  update(v: SlideView, a: Air, dt: number) {
    const h = v.hero, w = this.v, H = w.hero, g = this.g, c = v.chance, open = !!c || v.crab.act === 'dizzy' || v.crab.act === 'nose' || v.crab.act === 'beaten'; this.hit += dt; this.stopped += dt; this.held -= dt; const back = this.held > 0 && h.act !== 'slash';
    w.time = a.t; w.now = v.now; w.sword = v.sword; w.chance = back ? Object.assign(this.chance, { what: 'return', left: 9 }) : open ? Object.assign(this.chance, { what: 'burst', left: c?.last && c.hits >= c.needs - 1 || c && !c.last && c.hits >= c.needs - 1 ? 0.1 : 9 }) : null;
    g.act = open ? 'open' : 'idle'; g.x = v.crab.x * 0.3; g.z = Math.min(-1.7, v.crab.z + (open ? 2.5 : 1)); g.hurt.since = v.crab.hit; let near = 9; for (const o of v.things) if (o.state === 'come' && o.left < near) near = o.left; g.left = near; if (near < 9 && !open) g.act = 'warn';
    H.x = h.x; H.y = a.way.y(0) + h.y; H.z = 0; H.act = ACTS[h.act]; H.since = h.since; H.k = h.act === 'fly' ? 0.12 + 0.8 * h.k : h.k; H.dir = h.dir; (H as { shield: boolean }).shield = h.shield || back; H.degrees = h.degrees; H.safe = h.safe; H.lean = clamp(h.lean + a.way.lean * 0.35, -1, 1); H.hearts = h.hearts;
    // the figure thinks its floor is at 0; the steps lift the whole of him
    const y = H.y; if (h.act !== 'fly' && h.act !== 'jump') H.y = Math.abs(a.way.y(0)) < 1e-3 ? h.y : y; this.rig.update(w as GuardsView, a.t, dt);
    const want = h.shield || back ? 1 : 0; this.on = want > this.on ? damp(this.on, 1, 40, dt) : damp(this.on, 0, 14, dt); const q = this.u; q.t.value = a.t; q.on.value = this.on < 0.02 && this.hit > 0.7 ? 0 : Math.max(this.on, Math.exp(-this.hit * 5) * 0.9); q.hit.value = this.hit; q.stop.value = this.stopped; q.age.value = h.up; const b = this.bubble; b.visible = q.on.value > 0; b.position.copy(this.rig.guard).lerp(this.rig.chest, 0.35); b.position.y += 0.02; b.quaternion.copy(a.camera.quaternion); b.scale.setScalar(0.55 + 0.45 * Math.min(1, this.on * 1.02));
    a.flash = Math.max(Math.exp(-this.hit * 4) * 1.5, this.on * 0.45);
  }
  get blaze() { return 0.6 + 0.4 * Math.max(0, 1 - this.hit * 2); }
  chest(o: Vector3) { return o.copy(this.rig.chest); }
}
export const makeRider = async () => new HeroRig(await makeHero());
