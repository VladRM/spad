/** The sky as the suns come home: a veil of evening that lifts, warm light that grows with every sun, the freed suns as small lights on it, and the sunrise at the end. */
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, SphereGeometry, Vector3 } from 'three';
import { clamp, damp, light, u } from '../../comun/fx/glsl.ts';
import { random } from '../../comun/util.ts';
import { SUN_R } from '../tuning.ts';

const MOST = 72, FLY = 1.5;
export class Dawn {
  readonly root = new Group(); private readonly sky = { day: u(0), rise: u(0), time: u(0), at: u(new Vector3(0, 0.2, -1)) }; private readonly place: InstancedBufferAttribute; private readonly stars: Mesh; private readonly homes: Vector3[] = []; private readonly born = new Float32Array(MOST).fill(-99); private readonly start = Array.from({ length: MOST }, () => new Vector3()); private n = 0; private readonly p = new Vector3();
  constructor() {
    const dome = new Mesh(new SphereGeometry(165, 32, 16), light(this.sky, 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `
      uniform float day, rise, time; uniform vec3 at; varying vec3 d;
      void main() {
        vec3 n = normalize(d); float el = n.y, low = exp(-abs(el - .02) * 7.), near = max(0., dot(n, normalize(at))); vec4 o = vec4(0.);
        over(o, vec3(.13, .07, .24), (1. - day) * .46 * smoothstep(-.35, .25, el) + (1. - day) * .16);
        add(o, vec3(1., .55, .26), day * (.10 + .30 * low) * (1. - .5 * rise)); add(o, vec3(1., .74, .36), rise * (.30 * low + .16));
        vec3 s = normalize(at), side = normalize(cross(s, vec3(0., 1., 0.))), up = cross(side, s); float a = atan(dot(n, up), dot(n, side)), ray = .5 + .5 * sin(a * 13. + .5 * sin(time * .3) + 1.3 * sin(a * 5. - time * .12));
        add(o, vec3(1., .84, .52), rise * (.75 * pow(near, 60.) + .30 * pow(near, 9.) * (.5 + .7 * ray))); gl_FragColor = o;
      }`, { depth: true })); dome.renderOrder = -9; dome.frustumCulled = false; this.root.add(dome);
    // places of the lights: two loose clouds of stars, left and right of the dragon and above him
    const r = random(12); for (let i = 0; i < MOST; i++) { const f = r(), side = i % 2 ? 1 : -1, az = side * (0.2 + 0.5 * f + 0.05 * r()), el = 0.1 + 0.2 * r() + 0.05 * (1 - f), far = 46 + 8 * r(); this.homes.push(new Vector3(Math.sin(az) * Math.cos(el) * far, 3 + Math.sin(el) * far, -Math.cos(az) * Math.cos(el) * far)); }
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = MOST; this.place = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.place.setUsage(DynamicDrawUsage); g.setAttribute('place', this.place);
    this.stars = new Mesh(g, light({ time: this.sky.time }, `attribute vec4 place; uniform float time; varying vec2 p; varying float k, seed; void main() { p = position.xy * 4.; k = place.w; seed = float(gl_InstanceID); vec4 m = viewMatrix * vec4(place.xyz, 1.); m.xy += p * ${SUN_R.toFixed(2)}; gl_Position = k > 0. ? projectionMatrix * m : vec4(2., 2., 2., 1.); }`, `
      uniform float time; varying vec2 p; varying float k, seed; void main() { float r = length(p), tw = .88 + .12 * sin(time * 2.3 + seed * 1.9); vec4 o = vec4(0.); add(o, vec3(1., .66, .24), .55 * tw * exp(-max(0., r - .8) * 1.25) * smoothstep(4., 2.6, r)); over(o, vec3(.75, .28, .08), .55 * smoothstep(1.35, 1.1, r)); over(o, mix(vec3(1., .78, .25), vec3(1., .97, .78), smoothstep(1., .2, r)), smoothstep(1.12, .98, r)); gl_FragColor = o * min(1., k); }`)); this.stars.frustumCulled = false; this.stars.renderOrder = 1; this.root.add(this.stars);
  }
  reset() { this.n = 0; this.born.fill(-99); }
  /** freed: how many are up there. from: his chest, where a new one comes out. day: 0..1. rise: the sunrise 0..1, `sun`: direction of the great sun. */
  update(freed: number, from: Vector3, day: number, rise: number, sun: Vector3 | null, eye: Vector3, t: number, dt: number, quiet: boolean) {
    const s = this.sky; s.time.value = t; s.day.value = damp(s.day.value, day, quiet ? 1e3 : 1.2, dt); s.rise.value = rise; if (sun) s.at.value.copy(sun).sub(eye).normalize(); this.root.children[0].position.copy(eye);
    const most = Math.min(MOST, freed); while (this.n < most) { this.start[this.n].copy(from); this.born[this.n] = quiet ? t - 99 : t; this.n++; } if (most < this.n) this.n = most;
    for (let i = 0; i < MOST; i++) {
      if (i >= this.n) { this.place.setW(i, 0); continue; } const h = this.homes[i], age = t - this.born[i], k = clamp(age / FLY), e = k * k * (3 - 2 * k), a = this.start[i], side = i % 2 ? 1 : -1;
      this.p.lerpVectors(a, h, e * e).add(V.set(side * 2.4 * Math.sin(Math.PI * Math.min(1, k * 1.6)) * (1 - k), 5.5 * Math.sin(Math.PI * k) * (1 - k * 0.5), 1.2 * Math.sin(Math.PI * k))); this.place.setXYZW(i, this.p.x, this.p.y + (k >= 1 ? 0.25 * Math.sin(t * 0.6 + i) : 0), this.p.z, 1);
    }
    this.place.needsUpdate = true;
  }
  get day() { return this.sky.day.value; }
}
const V = new Vector3(); void Color;
