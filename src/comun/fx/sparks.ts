/** Pool of flying things, moved by the graphics card alone: written once when born. One draw call for all of them. */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, type Color, type IUniform, type Vector3 } from 'three';
import { light, rnd, TAU } from './glsl.ts';

/** shape: size, stretch, kind, gravity. Kinds: 0 streak, 1 puff, 2 flake (glass, confetti), 3 soft mote. Nothing falls through the floor. */
const V = `
  attribute vec3 born, speed, tint; attribute vec2 span; attribute vec4 shape; uniform float time; varying vec2 q; varying vec4 c; varying float kind;
  void main() {
    float t = time - span.x, k = t / span.y; q = position.xy; kind = shape.z; c = vec4(tint, 0.);
    if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float drag = kind == 1. ? 2.6 : kind == 0. ? 2.2 : 1.1, e = exp(-drag * t); vec3 at = born + speed * (1. - e) / drag + vec3(0., -.5 * shape.w * t * t, 0.), v = speed * e - vec3(0., shape.w * t, 0.);
    if (kind == 2.) at.x += .16 * sin(t * 5. + born.x * 9.);
    if (at.y < .04 && kind != 1.) { at.y = .04; v.y = 0.; }
    vec4 m = viewMatrix * vec4(at, 1.); vec2 d = (viewMatrix * vec4(v, 0.)).xy; float l = length(d); d = l > 1e-3 ? d / l : vec2(1., 0.);
    vec2 s = vec2(shape.x);
    if (kind == 0.) s = vec2(shape.x * .5 + l * shape.y, shape.x * (1. - k * .7));
    else if (kind == 1.) { s = vec2(shape.x * (.45 + 1.15 * sqrt(k))); d = vec2(1., 0.); }
    else if (kind == 2.) { float a = t * 4. + born.y * 20.; d = vec2(cos(a), sin(a)); s *= vec2(1., .25 + .75 * abs(sin(t * 7. + born.x * 30.))); }
    else { s *= .6 + .4 * sin(t * 9. + born.x * 31.); d = vec2(1., 0.); }
    c.a = kind == 1. ? (1. - k) * (1. - k) * min(1., k * 9.) : min(1., (1. - k) * 2.5) * min(1., k * 12. + .3);
    s *= min(1., max(.0, -m.z - .6) / 3.4);                                       // small before the lens: nothing may cover the fight
    m.xy += d * q.x * s.x + vec2(-d.y, d.x) * q.y * s.y; gl_Position = projectionMatrix * m;
  }`;
const F = `
  varying vec2 q; varying vec4 c; varying float kind;
  void main() {
    vec4 o = vec4(0.); float r = length(q); if (kind != 0. && kind != 2. && r > 1.) discard;
    if (kind == 0.) { float a = abs(q.y), x = smoothstep(1., .5, abs(q.x)); over(o, c.rgb, .9 * smoothstep(1., .25, a) * x); over(o, mix(c.rgb, vec3(1.), .85), smoothstep(.5, .2, a) * x); }
    else if (kind == 1.) over(o, c.rgb, .5 * smoothstep(1., .15, r));
    else if (kind == 2.) { float d = max(abs(q.x) + q.y * .35, abs(q.y) * 1.1); over(o, mix(c.rgb, vec3(1.), .45 * smoothstep(-.1, .1, q.x + q.y * .5)), smoothstep(1., .86, d)); }
    else { add(o, c.rgb, .8 * exp(-r * 3.5) * smoothstep(1., .7, r)); over(o, vec3(1.), smoothstep(.3, .1, r)); }
    gl_FragColor = o * c.a;
  }`;
export type SparkKind = 0 | 1 | 2 | 3;
const SIZES = [3, 3, 3, 2, 4];
export class Sparks {
  readonly mesh: Mesh; private readonly n: number; private readonly at: InstancedBufferAttribute[]; private i = 0; private dirty = false; private until = -1; private readonly time: IUniform<number>;
  constructor(time: IUniform<number>, n = 720) {
    this.time = time; this.n = n;
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
    this.at = (['born', 'speed', 'tint', 'span', 'shape'] as const).map((name, i) => { const a = new InstancedBufferAttribute(new Float32Array(n * SIZES[i]), SIZES[i]); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.clear(); this.mesh = new Mesh(g, light({ time }, V, F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
  }
  clear() { for (let i = 0; i < this.n; i++) this.at[3].setXY(i, -99, 1); this.dirty = true; this.until = -1; }
  one(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, c: Color, size: number, stretch: number, kind: SparkKind, fall: number, wait = 0) {
    const i = this.i = (this.i + 1) % this.n, [born, speed, tint, span, shape] = this.at, t = this.time.value + wait;
    born.setXYZ(i, x, y, z); speed.setXYZ(i, vx, vy, vz); tint.setXYZ(i, c.r, c.g, c.b); span.setXY(i, t, life); shape.setXYZW(i, size, stretch, kind, fall); this.dirty = true; if (t + life > this.until) this.until = t + life;
  }
  /** Streaks from a point into all directions; `up` lifts them, (dx, dz) pushes them. */
  burst(at: Vector3, n: number, speed: number, c: Color, size = 0.05, life = 0.6, up = 0.3, dx = 0, dz = 0, fall = 9) {
    for (let i = 0; i < n; i++) {
      const a = rnd(TAU), h = rnd(-1, 1), s = Math.sqrt(1 - h * h), v = speed * rnd(0.35, 1.15);
      this.one(at.x, at.y, at.z, (Math.cos(a) * s + dx) * v, (h * 0.8 + up) * v, (Math.sin(a) * s + dz) * v, life * rnd(0.5, 1.2), c, size * rnd(0.7, 1.3), 0.032, 0, fall);
    }
  }
  /** Puffs that run outwards along the floor. */
  dust(x: number, z: number, n: number, speed: number, c: Color, size = 0.5, life = 0.8, from = 0.3) {
    for (let i = 0; i < n; i++) { const a = (i + rnd()) / n * TAU, v = speed * rnd(0.6, 1.1), s = Math.sin(a), k = Math.cos(a); this.one(x + s * from, 0.2, z + k * from, s * v, rnd(0.3, 1), k * v, life * rnd(0.7, 1.2), c, size * rnd(0.7, 1.3), 0, 1, -0.2); }
  }
  flakes(at: Vector3, n: number, speed: number, c: Color, size = 0.08, life = 1.2, fall = 7) {
    for (let i = 0; i < n; i++) { const a = rnd(TAU), v = speed * rnd(0.3, 1.1); this.one(at.x, at.y, at.z, Math.cos(a) * v, rnd(0.1, 1) * speed, Math.sin(a) * v, life * rnd(0.6, 1.2), c, size * rnd(0.6, 1.4), 0, 2, fall); }
  }
  flush() { this.mesh.visible = this.time.value <= this.until; if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; } }
}
