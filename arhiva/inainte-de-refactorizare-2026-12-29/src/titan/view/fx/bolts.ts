/** Lightning of Spinarea: thick, branching, bent along a curve; and the clean line of a cut that hangs in the air. All of it is one draw call, the shapes are made on the graphics card.
 *  Coordinates of the plate. The first LIVE places are written again in every picture (lightning on its way), the others run by themselves from birth to end. */
import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector3, type Color, type IUniform } from 'three';
import { light, rnd } from '../../../act/view/fx/glsl.ts';

const SEG = 36;
/** a: from, half width; b: to, jaggedness; c: point the curve bends towards, seed; one, two: colours at the beginning and at the end + kind, new shapes per second;
 *  twig: where on the trunk it leaves (< 0: this is the trunk), length, angle to it, roll about it; span: born, life (< 0: live), head, tail (live only). Kinds: 0 lightning, 1 line of a cut. */
const V = `
  attribute vec4 a, b, c, one, two, twig, span; uniform float time; varying float s, d, glow, old; varying vec3 tint; flat varying int kind;
  vec3 curve(float k) { return mix(mix(a.xyz, c.xyz, k), mix(c.xyz, b.xyz, k), k); }
  float zig(float x, float n) { return (vn(x * 4. + n) - .5) * 1.0 + (vn(x * 11. + n * 1.7) - .5) * .62 + (vn(x * 27. + n * 2.3) - .5) * .30; }
  vec3 S, Y;
  vec3 trunk(float k, float n) { float e = smoothstep(0., .08, k) * smoothstep(1., .82, k) * b.w; return curve(k) + (S * zig(k, n) + Y * zig(k, n + 40.)) * e; }
  vec3 path(float k, float n) {
    if (twig.x < 0.) return trunk(k, n);
    vec3 t = normalize(curve(twig.x + .02) - curve(twig.x - .02)), o = S * cos(twig.w) + Y * sin(twig.w);
    return trunk(twig.x, n) + (t * cos(twig.z) + o * sin(twig.z)) * twig.y * k + (S * zig(k * .7, n + 13.) + Y * zig(k * .7, n + 71.)) * b.w * .55 * smoothstep(0., .3, k);
  }
  void main() {
    float t = time - span.x, live = step(span.y, 0.), k = live > .5 ? 0. : t / span.y; kind = int(one.w + .5); s = position.x; d = position.y; glow = 0.; old = smoothstep(.35, .95, k);
    if (t < 0. || k >= 1. || (live > .5 && t > .05)) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vec3 axis = b.xyz - a.xyz; S = normalize(vec3(-axis.z, .001, axis.x)); Y = normalize(cross(axis, S)); float n = c.w + floor(t * two.w) * 7.31, x = s, head = 1., w = a.w;
    if (live > .5) { x = mix(span.w, span.z, s); w *= .25 + .75 * s; n = c.w + floor(time * two.w) * 7.31; }
    // The way at a joint is the mean of the two pieces that meet there, or the ribbon would break open.
    float e = live > .5 ? (span.z - span.w) * .03 + 1e-4 : .03; vec3 p, q, r; if (kind == 1) { p = curve(x); q = curve(x + .01); r = p; } else { p = path(x, n); q = path(min(x + e, 1.), n); r = path(max(x - e, 0.), n); }
    vec4 m = modelViewMatrix * vec4(p, 1.); vec3 way = (modelViewMatrix * vec4(q - r, 0.)).xyz, across = normalize(cross(way, m.xyz)); tint = mix(one.rgb, two.rgb, smoothstep(.45, .92, twig.x < 0. ? x : twig.x));
    if (kind == 1) { float open = 1. - pow(1. - min(1., t / .05), 3.); w *= sin(3.1416 * s) * (k < .55 ? 1. : 1. - (k - .55) / .45); glow = (1. - k * k) * step(abs(s - .5) * 2., open); }
    else if (live > .5) glow = twig.x < 0. ? 1. : .8 * step(.4, hash(n + twig.x * 9.));
    else {                                                                       // runs down in a twentieth of a second, strikes again a few times, thins out
      float run = t / .05; head = twig.x < 0. ? run : (run - twig.x) * 2.; float again = floor(t * two.w); glow = step(x, head) * (1. - smoothstep(.7, 1., k)); w *= (again < .5 ? 1. : .4 + .6 * step(.35, hash(again + c.w))) * (1. - .9 * smoothstep(.1, .9, k));          // grows thin instead of grey
    }
    if (twig.x >= 0.) w *= .52 * (1. - .85 * s);
    w = max(w, -m.z * .0011); m.xyz += across * d * w * 5.; gl_Position = projectionMatrix * m;
  }`;
const F = `
  varying float s, d, glow, old; varying vec3 tint; flat varying int kind;
  void main() {
    float x = abs(d) * 5.; vec4 o = vec4(0.);
    if (kind == 0) { over(o, tint * .16, .34 * smoothstep(4., 1.6, x)); add(o, tint, .55 * exp(-x * .75) * smoothstep(5., 3., x)); over(o, tint, smoothstep(1.6, 1.05, x)); over(o, mix(vec3(1.), tint, old), smoothstep(1.05, .7, x)); }
    else { over(o, NIGHT, .5 * smoothstep(3.4, 1.2, x)); add(o, tint, .7 * exp(-x * .9) * smoothstep(5., 3., x)); over(o, tint, smoothstep(1.4, 1., x)); over(o, vec3(1.), smoothstep(.95, .6, x)); }
    gl_FragColor = o * glow;
  }`;
const NAMES = ['a', 'b', 'c', 'one', 'two', 'twig', 'span'] as const;
export const LIVE_BOLTS = 15;
/** How many twigs a flying bolt carries besides itself. */
const TAIL = 2;
export interface Strike { width?: number; jag?: number; life?: number; wait?: number; /** the curve bends towards this point */ bend?: Vector3 | null; twigs?: number; /** length of the longest twig */ reach?: number; /** colour at the end */ to?: Color }
export class Bolts {
  readonly mesh: Mesh; private readonly n: number; private readonly at: InstancedBufferAttribute[]; private readonly fresh = new Uint8Array(LIVE_BOLTS); private readonly mid = new Vector3(); private i = 0; private dirty = false; private until = -1; private readonly time: IUniform<number>;
  constructor(time: IUniform<number>, n = 64) {
    this.time = time; this.n = n; const g = new InstancedBufferGeometry(), p = new Float32Array((SEG + 1) * 6), idx: number[] = [];
    for (let i = 0; i <= SEG; i++) { p.set([i / SEG, -1, 0, i / SEG, 1, 0], i * 6); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(idx); g.instanceCount = n;
    this.at = NAMES.map((name) => { const a = new InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.clear(); this.mesh = new Mesh(g, light({ time }, V, F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  clear() { for (let i = 0; i < this.n; i++) this.at[6].setXYZW(i, -99, 1, 0, 0); this.fresh.fill(0); this.dirty = true; this.until = -1; }
  private put(i: number, from: Vector3, to: Vector3, mid: Vector3, one: Color, two: Color, width: number, jag: number, seed: number, kind: number, rate: number, s0: number, len: number, angle: number, roll: number, born: number, life: number, head = 0, tail = 0) {
    const [a, b, c, p, q, w, s] = this.at; a.setXYZW(i, from.x, from.y, from.z, width); b.setXYZW(i, to.x, to.y, to.z, jag); c.setXYZW(i, mid.x, mid.y, mid.z, seed); p.setXYZW(i, one.r, one.g, one.b, kind); q.setXYZW(i, two.r, two.g, two.b, rate);
    w.setXYZW(i, s0, len, angle, roll); s.setXYZW(i, born, life, head, tail); this.dirty = true; this.until = Math.max(this.until, born + Math.max(life, 0.05));
  }
  private next() { this.i = (this.i + 1) % (this.n - LIVE_BOLTS); return LIVE_BOLTS + this.i; }
  /** One stroke with its twigs, which fades by itself. */
  strike(from: Vector3, to: Vector3, c: Color, o: Strike = {}) {
    const { width = 0.12, jag = 1.6, life = 0.45, wait = 0, twigs = 5, reach = 4, to: two = c } = o, mid = o.bend ?? this.mid.lerpVectors(from, to, 0.5), seed = Math.random() * 90, born = this.time.value + wait, rate = 11;
    this.put(this.next(), from, to, mid, c, two, width, jag, seed, 0, rate, -1, 0, 0, 0, born, life);
    for (let i = 0; i < twigs; i++) { const s = 0.1 + 0.74 * (i + rnd()) / twigs; this.put(this.next(), from, to, mid, c, two, width, jag, seed, 0, rate, s, reach * rnd(0.45, 1) * (1.1 - 0.95 * s), rnd(0.45, 1.05), rnd(Math.PI * 2), born, life * rnd(0.55, 0.9)); }          // short ones near the end: nothing may cover who stands there
  }
  /** What still stands in the sky goes out at once: the next moment needs the picture. */
  hush(within = 0.09) { const s = this.at[6], now = this.time.value; for (let i = LIVE_BOLTS; i < this.n; i++) if (this.at[3].getW(i) < 0.5 && s.getY(i) > 0 && now < s.getX(i) + s.getY(i) - within) { const life = Math.max(0.01, now - s.getX(i) + within); s.setY(i, life); this.dirty = true; } }
  /** Lightning on its way along a curve; slot 0..4, call it in every picture. head, tail 0..1: the lit part of the way. */
  fly(slot: number, from: Vector3, to: Vector3, mid: Vector3, one: Color, two: Color, width: number, head: number, tail: number) {
    const first = slot * (TAIL + 1); if (first + TAIL >= LIVE_BOLTS) return; const now = this.time.value, seed = slot * 17 + 3;
    this.put(first, from, to, mid, one, two, width, 0.9, seed, 0, 22, -1, 0, 0, 0, now, -1, head, tail); this.fresh[first] = 2;
    for (let i = 1; i <= TAIL; i++) { this.put(first + i, from, to, mid, one, two, width * 0.8, 0.9, seed, 0, 22, tail + (head - tail) * (0.3 + 0.35 * i), 1.6 + width * 7, 0.8 + 0.3 * i, now * 9 + i * 2.4, now, -1, 1, 0); this.fresh[first + i] = 2; }
  }
  /** The line of a blow through a point, `half` to both sides; opens at once and hangs for a moment. */
  line(at: Vector3, way: Vector3, half: number, c: Color, width = 0.07, life = 0.8, wait = 0) {
    this.put(this.next(), _a.copy(at).addScaledVector(way, -half), _b.copy(at).addScaledVector(way, half), at, c, c, width, 0, 0, 1, 1, -1, 0, 0, 0, this.time.value + wait, life);
  }
  flush() {
    for (let i = 0; i < LIVE_BOLTS; i++) if (this.fresh[i] && --this.fresh[i] === 0) { this.at[6].setXYZW(i, -99, 1, 0, 0); this.dirty = true; }
    this.mesh.visible = this.time.value <= this.until; if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; }
  }
}
const _a = new Vector3(), _b = new Vector3();
