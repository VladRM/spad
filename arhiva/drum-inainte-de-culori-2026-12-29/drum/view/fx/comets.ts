/** Freed light on its way: from what was cut in a high arc (from high above: in a flat one) to a lamp, or into the sword. Written once when it is born, moved by the graphics card alone; one draw call for all. */
import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector3, type Color, type IUniform } from 'three';
import { clamp, light, rnd, TAU, u } from '../../../act/view/fx/glsl.ts';

const SEG = 18;
/** place: x along (0 head .. 1 end), y across, z 1 = the glow round the head. way: born, life, width, 1 = into the sword. */
const V = `
  attribute vec3 position1, from, c1, c2, to, tint; attribute vec4 way; uniform float time; uniform vec3 sword; varying vec2 q; varying vec3 c; varying float k, head;
  float go(float x) { return mix(x, x * x * (3. - 2. * x), .75); }
  vec3 at(float x) { float a = go(clamp(x, 0., 1.)), b = 1. - a; vec3 e = way.w > .5 ? sword : to, m = way.w > .5 ? sword + (c2 - to) : c2, p = from * b * b * b + c1 * 3. * b * b * a + m * 3. * b * a * a + e * a * a * a; float s = a * 11. + way.x * 7., r = .16 * sin(3.1416 * a); return p + vec3(cos(s), sin(s), 0.) * r; }
  void main() {
    float t = (time - way.x) / way.y, tail = .30; k = t; head = position1.z; c = tint; q = position1.xy; if (t < 0. || t > 1. + tail) { gl_Position = vec4(2., 2., 2., 1.); return; }
    if (head > .5) { vec4 m = viewMatrix * vec4(at(t), 1.); float s = way.z * 5.5 * min(1., t * 9.) * (1. - smoothstep(1., 1.12, t)); s *= clamp((-m.z - .8) / 2.6, 0., 1.); m.xy += q * s; gl_Position = projectionMatrix * m; return; }
    float x = t - q.x * tail; vec3 p = at(x), p1 = at(x - .012); vec4 m = viewMatrix * vec4(p, 1.); vec3 d = (viewMatrix * vec4(p - p1, 0.)).xyz; vec2 n = length(d.xy) > 1e-5 ? normalize(vec2(-d.y, d.x)) : vec2(0., 1.);
    m.xy += n * q.y * way.z * pow(1. - q.x, .7) * clamp((-m.z - .8) / 2.6, 0., 1.); gl_Position = projectionMatrix * m;
  }`;
const F = `
  varying vec2 q; varying vec3 c; varying float k, head;
  void main() {
    vec4 o = vec4(0.); if (head > .5) { float r = length(q); if (r > 1.) discard; float ray = max(exp(-abs(q.x) * 26.) * (1. - abs(q.y)), exp(-abs(q.y) * 26.) * (1. - abs(q.x))); add(o, c, .75 * exp(-r * 4.6) * smoothstep(1., .5, r) + .5 * ray); over(o, vec3(1.), smoothstep(.20, .12, r)); }
    else { float y = abs(q.y), f = 1. - q.x; over(o, BLUE, .55 * f * smoothstep(1., .5, y)); over(o, c, f * smoothstep(.75, .45, y)); over(o, vec3(1.), min(1., f * 1.4) * smoothstep(.42, .2, y)); }
    gl_FragColor = o * smoothstep(0., .04, k);
  }`;
export interface Landing { at: number; lamp: number; x: number; y: number; z: number; big: number }
const A = new Vector3();
export class Comets {
  readonly mesh: Mesh; readonly sword = new Vector3(); private readonly at: InstancedBufferAttribute[]; private i = 0; private until = -1; private readonly land: Landing[];
  constructor(private readonly time: IUniform<number>, private readonly n = 44) {
    const g = new InstancedBufferGeometry(), p: number[] = [], idx: number[] = []; for (let s = 0; s <= SEG; s++) { p.push(s / SEG, -1, 0, s / SEG, 1, 0); if (s) idx.push(s * 2 - 2, s * 2 - 1, s * 2, s * 2 - 1, s * 2 + 1, s * 2); } const b = p.length / 3; p.push(-1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    const a = new BufferAttribute(new Float32Array(p), 3); g.setAttribute('position', a); g.setAttribute('position1', a); g.setIndex(idx); g.instanceCount = n;
    this.at = (['from', 'c1', 'c2', 'to', 'tint', 'way'] as const).map((name) => { const size = name === 'way' ? 4 : 3, x = new InstancedBufferAttribute(new Float32Array(n * size), size); x.setUsage(DynamicDrawUsage); g.setAttribute(name, x); return x; });
    this.land = Array.from({ length: n }, () => ({ at: Infinity, lamp: -1, x: 0, y: 0, z: 0, big: 1 })); this.mesh = new Mesh(g, light({ time, sword: u(this.sword) }, V, F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.clear();
  }
  /** lamp -1 = into the sword. burst: way it is thrown at first. */
  send(from: Vector3, to: Vector3, burst: Vector3, lamp: number, c: Color, size: number, wait = 0, life = 0): number {
    const i = this.i = (this.i + 1) % this.n, [f, c1, c2, t, tint, way] = this.at, d = from.distanceTo(to), a = rnd(TAU), long = life || clamp(0.3 + d * 0.022, 0.34, 0.75), born = this.time.value + wait, low = clamp((4.4 - from.y) / 2, 0.12, 1), up = (0.9 + d * 0.13) * low;
    f.setXYZ(i, from.x, from.y, from.z); c1.setXYZ(i, from.x + burst.x + 0.5 * Math.cos(a), from.y + burst.y + up * 0.7, from.z + burst.z + 0.5 * Math.sin(a)); A.lerpVectors(from, to, 0.72); c2.setXYZ(i, A.x + (to.x - A.x) * 0.2, Math.max(from.y, to.y) + (lamp < 0 ? 0.9 * low : up), A.z); t.setXYZ(i, to.x, to.y, to.z); tint.setXYZ(i, c.r, c.g, c.b); way.setXYZW(i, born, long, size, lamp < 0 ? 1 : 0);
    for (const x of this.at) x.needsUpdate = true; this.until = Math.max(this.until, born + long * 1.32); const l = this.land[i]; l.at = born + long; l.lamp = lamp; l.x = to.x; l.y = to.y; l.z = to.z; l.big = size; return long + wait;
  }
  /** Calls `there` for every one that arrives now. */
  update(there: (l: Landing) => void) { const t = this.time.value; for (const l of this.land) if (l.at <= t) { l.at = Infinity; there(l); } this.mesh.visible = t <= this.until; }
  clear() { for (let i = 0; i < this.n; i++) { this.at[5].setXYZW(i, -99, 1, 0, 0); this.land[i].at = Infinity; } this.at[5].needsUpdate = true; this.until = -1; this.mesh.visible = false; }
}
