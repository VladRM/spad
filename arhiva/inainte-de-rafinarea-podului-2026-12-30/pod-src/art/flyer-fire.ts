/**
 * What burns on the great dragon of the road, besides his own body: the breath out of his mouth (src/solar/view/fx/breath.ts, the same fire as in the fight), the light of the stolen sun in his chest and later the ball of it that flies free,
 * and embers that his wings whirl up. No light of its own is added to the scene (their number is part of every shader).
 */
import { Group, Mesh, PlaneGeometry, Vector3 } from 'three';
import { clamp, HUE, light, rnd, u } from '../../comun/fx/glsl.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import { FLOW, Jet } from '../../solar/view/fx/breath.ts';

/** Light of the sun: a quiet core, rays that turn. cold 0 gold (stolen) .. 1 ice blue (free). near: so far towards the eye, so that his plates do not cut it. */
const SUN_V = 'uniform vec3 at; uniform float size, near; varying vec2 p; void main() { p = position.xy; vec4 m = viewMatrix * vec4(at, 1.); m.xy += p * size; m.xyz *= 1. - near / max(1., -m.z); gl_Position = projectionMatrix * m; }';
const SUN_F = `uniform float time, power, cold, core; varying vec2 p; void main() { float r = length(p); if (r > 1.) discard; vec4 o = vec4(0.); float a = atan(p.y, p.x), n = .5 + .5 * sin(a * 8. + time * 1.3), m = .5 + .5 * sin(a * 5. - time * 2.1), edge = smoothstep(1., .55, r);
  vec3 warm = mix(GOLD, CREAM, smoothstep(.45, .1, r)), ice = mix(ICE, vec3(1.), smoothstep(.4, .1, r)), c = mix(warm, ice, cold); add(o, c, power * edge * (.95 * exp(-r * 4.2) + .30 * exp(-r * 2.6) * pow(n * .6 + m * .4, 3.) * 2.2)); float b = .21 + .014 * sin(time * 17.);
  if (core > .0) { over(o, mix(DEEP, BLUE, cold), core * smoothstep(b + .05, b + .02, r)); over(o, c, core * smoothstep(b + .02, b - .01, r)); over(o, vec3(1.), core * smoothstep(b * .75, b * .45, r)); } gl_FragColor = o; }`;

export class Fire {
  readonly root = new Group(); readonly sparks: Sparks; private readonly now = u(0); private readonly jet = new Jet();
  private readonly s = { time: this.now, at: u(new Vector3()), size: u(2), near: u(1.2), power: u(0), cold: u(0), core: u(0) }; readonly sun = new Mesh(new PlaneGeometry(2, 2), light(this.s, SUN_V, SUN_F));
  private front = 0; private tail = -1; private on = false; private readonly mid = new Vector3(); private readonly aim = new Vector3(); private readonly lips = new Vector3(); private owe = 0;
  constructor() { this.sparks = new Sparks(this.now, 260); this.sun.frustumCulled = false; this.sun.renderOrder = 7; this.sun.visible = false; this.root.add(this.jet.volume.mesh, this.jet.embers, this.sun, this.sparks.mesh); }
  reset() { this.on = false; this.front = 0; this.tail = -1; this.jet.off(); this.sun.visible = false; this.sparks.clear(); }
  begin(dt: number) { this.now.value += dt; }
  end() { this.sparks.flush(); }
  get burning() { return this.on || this.front > 0; }
  /** The breath: while `blow` it runs out of `mouth` to `aim` (on the road, or in the sky when that lies higher), then its end leaves the mouth and follows. `past`: how far it runs on over the floor. */
  breathe(blow: boolean, from1: Vector3, aim: Vector3, past: number, t: number, dt: number) {
    if (blow && !this.on) { this.on = true; this.front = 0; this.tail = -1; } if (!blow && this.on) { this.on = false; this.tail = 0; } if (blow) { this.aim.copy(aim); this.lips.copy(from1); } const mouth = this.lips; /* what has left his mouth stays where it was blown */ if (!this.on && this.front <= 0) return;
    const a = this.aim, dx = a.x - mouth.x, dz = a.z - mouth.z, len = Math.max(2.5, Math.hypot(dx, dz)), X = dx / len, Z = dz / len, slope = Math.hypot(1, (mouth.y - a.y) / len), all = len + past; this.front = Math.min(this.front + FLOW * dt / slope, all + 1); if (!this.on) this.tail += FLOW * 0.9 * dt / slope;
    if (this.tail > all) { this.front = 0; this.jet.off(); return; }
    this.jet.set(mouth, X, Z, len, past, a.y, this.front, this.tail, a, false, false, t, dt);
    // the box of the fight begins at the floor and ends at his mouth: here he may blow from high above, or upwards
    const from = Math.max(-0.3, this.tail - 0.2), to = Math.min(this.front, all) + 0.4, y0 = mouth.y - (mouth.y - a.y) / len * Math.min(len, Math.max(0, from)), y1 = mouth.y - (mouth.y - a.y) / len * Math.min(len, to), low = Math.max(0, Math.min(y0, y1) - 1.7), high = Math.max(y0, y1) + 1.7;
    if (to > from) { this.mid.set(mouth.x + X * (from + to) / 2, (low + high) / 2, mouth.z + Z * (from + to) / 2); this.jet.volume.box(this.mid, X, Z, to - from, high - low, 5); }
  }
  /** power 0 = nothing; core 0..1: a ball of its own (free), else only the shine round the jewel in his chest. */
  shine(at: Vector3, size: number, power: number, cold: number, core: number, near: number) { this.sun.visible = power > 0.01; const s = this.s; s.at.value.copy(at); s.size.value = size; s.power.value = power; s.cold.value = clamp(cold); s.core.value = core; s.near.value = near; }
  /** Embers in the wind of a wing: they whirl away from under it, towards us. */
  whirl(at: Vector3, side: number, speed: number, k: number, dt: number) {
    this.owe += k * dt * 34; while (this.owe > 1) { this.owe--; const s = side * rnd(1); this.sparks.one(at.x + rnd(-2.2, 2.2), at.y + rnd(-1.6, 1), at.z + rnd(-1.2, 1.2), s * 3 + rnd(-1.5, 1.5), rnd(-4.5, -0.5), speed * rnd(0.1, 0.5), rnd(0.7, 1.4), Math.random() < 0.6 ? HUE.deep : HUE.gold, rnd(0.04, 0.09), 0.02, Math.random() < 0.5 ? 0 : 3, -1.6); }
  }
  /** A burst of light and splinters where something is torn off or thrown. */
  puff(at: Vector3, n: number, vz: number) { for (let i = 0; i < n; i++) this.sparks.one(at.x + rnd(-0.6, 0.6), at.y + rnd(-0.6, 0.6), at.z + rnd(-0.6, 0.6), rnd(-6, 6), rnd(-3, 5), vz + rnd(-5, 3), rnd(0.35, 0.8), i % 3 ? HUE.gold : HUE.cream, rnd(0.04, 0.08), 0.03, 0, 9); }
}
