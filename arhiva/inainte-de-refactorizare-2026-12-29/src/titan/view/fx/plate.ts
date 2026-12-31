/** What the tilt does to small things: rain drops, sand and sparks run downhill over the plate (one draw call, moved by one number), and the warning at the edge when the hero slides:
 *  the lower edge glows gold, light blue arrows beside his feet point uphill. */
import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, type IUniform } from 'three';
import { clamp, damp, light, u, type U } from '../../../act/view/fx/glsl.ts';
import { PLATE } from '../../frame.ts';

const COUNT = 130;
/** seed: x at the beginning (0..1), z, speed, kind (0 drop, 1 sand, 2 spark). */
const V = `
  attribute vec4 seed; uniform float run, speed, time, half1, hop; varying vec2 q; varying float kind, a, twinkle;
  void main() {
    q = position.xy; kind = floor(seed.w); float own = .55 + .9 * seed.z, f = fract(seed.x + run * own / (2. * half1)), x = (f * 2. - 1.) * half1, v = speed * own, size = (kind < .5 ? .045 : kind < 1.5 ? .032 : .028) * (.7 + .6 * fract(seed.w * 7.));
    float show = kind < .5 ? 1. : smoothstep(.25, .9, abs(v)); a = smoothstep(1., .96, abs(f * 2. - 1.)) * show; twinkle = .6 + .4 * sin(time * (2. + 5. * seed.z) + seed.x * 40.);
    float y = .05 + hop * (.25 + .5 * seed.z) + (kind > .5 ? abs(sin(run * 2.3 + seed.x * 50.)) * min(.16, abs(v) * .03) : 0.);
    vec4 m = modelViewMatrix * vec4(x, y, seed.y, 1.); vec3 e = normalize((modelViewMatrix * vec4(1., 0., 0., 0.)).xyz); float l = size + min(.42, abs(v) * (kind > 1.5 ? .075 : .05));
    m.xyz += e * q.x * l + vec3(0., q.y * size * (kind < .5 ? .62 : 1.), 0.); gl_Position = projectionMatrix * m; q.x *= sign(v + .0001);
  }`;
const F = `
  varying vec2 q; varying float kind, a, twinkle;
  void main() {
    float r = length(q); if (r > 1.) discard; vec4 o = vec4(0.); float tail = smoothstep(-1., .8, q.x);
    if (kind < .5) { over(o, vec3(.62, .74, .95), .55 * smoothstep(1., .5, r) * tail); over(o, vec3(1.), .8 * twinkle * smoothstep(.5, .1, length(q - vec2(.35, .3)))); }
    else if (kind < 1.5) over(o, vec3(.74, .70, .72), .75 * smoothstep(1., .3, r) * tail);
    else { add(o, GOLD, .7 * smoothstep(1., .2, r) * tail); over(o, CREAM, smoothstep(.5, .2, abs(q.y)) * tail * smoothstep(1., .7, r)); }
    gl_FragColor = o * a;
  }`;
const EDGE_V = 'varying vec2 p; uniform float half1; void main() { p = vec2(position.x * (half1 + .15), position.y * 1.7 + .1); gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .055, p.y, 1.); }';
/** way: +1 = he slides to the right. */
const EDGE_F = `
  varying vec2 p; uniform float slip, way, hero, half1, time, near;
  void main() {
    vec4 o = vec4(0.); float s = p.x * way, e = half1 - s, z = abs(p.y - .1) / 1.7, soft = smoothstep(1., .55, z), beat = .75 + .25 * sin(time * 11.);
    over(o, SHADE, .5 * near * soft * smoothstep(1.1, .2, e)); over(o, GOLD, near * soft * (.65 * beat * smoothstep(.95, .0, e))); over(o, CREAM, near * soft * band(e, .1, .24, .02));
    float up = hero * way - s, i = floor(up / .62), y = fract(up / .62), d = abs(y - .30 - abs(p.y - .1) * .9), on = step(1., i) * step(i, 3.), run = .35 + .65 * smoothstep(.0, .5, .5 + .5 * sin(time * 9. - i * 1.5)); on *= step(abs(p.y - .1), .40);
    over(o, NIGHT, slip * on * .55 * smoothstep(.26, .12, d)); over(o, ICE, slip * on * run * smoothstep(.15, .11, d));
    gl_FragColor = o;
  }`;
export class PlateFx {
  readonly root = new Group(); private readonly loose: Mesh; private readonly lu: U; private readonly edge: Mesh; private readonly eu: U; private speed = 0; private hopV = 0; private slip = 0; private near = 0;
  constructor(time: IUniform<number>) {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2), seed = new Float32Array(COUNT * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = COUNT;
    const dice = (n: number) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); }; for (let i = 0; i < COUNT; i++) seed.set([dice(i), PLATE.front + 0.3 + dice(i + 500) * (PLATE.back - PLATE.front - 0.6), dice(i + 900), (i % 5 < 3 ? 0 : i % 5 === 3 ? 1 : 2) + dice(i + 1300) * 0.98], i * 4);
    g.setAttribute('seed', new InstancedBufferAttribute(seed, 4).setUsage(DynamicDrawUsage)); this.lu = { run: u(0), speed: u(0), hop: u(0), half1: u(PLATE.half), time }; this.loose = new Mesh(g, light(this.lu, V, F)); this.loose.renderOrder = 3;
    this.eu = { slip: u(0), near: u(0), way: u(1), hero: u(0), half1: u(PLATE.half), time }; this.edge = new Mesh(new PlaneGeometry(2, 2), light(this.eu, EDGE_V, EDGE_F, { pull: 5 })); this.edge.renderOrder = 2; this.loose.frustumCulled = this.edge.frustumCulled = false; this.root.add(this.loose, this.edge);
  }
  /** A step of the giant: everything loose jumps. */
  shake(power: number) { this.hopV = Math.max(this.hopV, 1.6 * power); }
  /** quiet: a crate comes along the same way, its golden arrows alone shall speak. */
  update(tilt: number, slip: number, heroX: number, quiet: boolean, dt: number) {
    this.speed = damp(this.speed, tilt * 34, 1.8, dt); this.lu.run.value = (this.lu.run.value as number) + this.speed * dt; this.lu.speed.value = this.speed;
    const hop = Math.max(0, (this.lu.hop.value as number) + this.hopV * dt); this.hopV = hop > 0 ? this.hopV - 9 * dt : 0; this.lu.hop.value = hop;
    const pull = clamp((Math.abs(slip) - 0.05) / 0.5), way = Math.sign(slip) || Math.sign(tilt) || 1; this.slip = damp(this.slip, quiet ? 0 : pull, 7, dt); this.near = damp(this.near, pull * clamp((heroX * way - 0.5) / 3.5), 7, dt); this.edge.visible = this.slip + this.near > 0.02; if (pull > 0) this.eu.way.value = way; this.eu.slip.value = this.slip; this.eu.near.value = this.near; this.eu.hero.value = heroX;
  }
  clear() { this.speed = this.slip = this.near = this.hopV = 0; this.lu.hop.value = 0; this.edge.visible = false; }
  warm(on: boolean) { this.edge.visible = on; }
}
