/** Ribbons of light between two points, always turned to the camera: lightning (jagged) and aiming lines (straight, running dashes). One draw call.
 *  The first LIVE places are written again in every picture and vanish by themselves when they are not. */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Mesh, type Color, type IUniform, type Vector3 } from 'three';
import { light } from '../../../comun/fx/glsl.ts';
import { GUIDE } from '../../../comun/fx/guides.ts';

const SEG = 26;
/** look: half width, jaggedness, seed (of an aim: its light), kind (0 lightning, 1 aim). span: born, life; life < 0: does not fade by itself. */
const V = `
  attribute vec3 from, to, tint; attribute vec4 look; attribute vec2 span; uniform float time; varying vec2 q; varying vec3 c; varying float a, kind, len, seed;
  vec3 path(float s) {
    vec3 d = to - from, side = normalize(vec3(-d.z, .001, d.x)), up = normalize(cross(d, side)); float step1 = floor(time * 19.) * 7.3 + look.z, e = smoothstep(0., .12, s) * smoothstep(1., .88, s) * look.y;
    float x = (vn(s * 5. + step1) - .5) * 1.1 + (vn(s * 13. + step1 * 1.7) - .5) * .7, y = (vn(s * 6. + step1 + 40.) - .5) * 1.1 + (vn(s * 14. + step1 * 1.3 + 90.) - .5) * .7;
    return from + d * s + (side * x + up * y) * e;
  }
  void main() {
    float t = time - span.x, k = span.y > 0. ? t / span.y : 0.; q = position.xy; c = tint; kind = look.w; len = distance(from, to); seed = look.z; a = 0.;
    if (t < 0. || k >= 1. || (span.y < 0. && t > -span.y)) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vec4 m = viewMatrix * vec4(path(position.x), 1.), n = viewMatrix * vec4(path(position.x + .015), 1.); vec3 along = n.xyz - m.xyz, across = normalize(cross(along, m.xyz));
    float flick = kind == 0. ? .55 + .45 * step(.3, hash(floor(time * 23.) + look.z)) : 1.; a = span.y > 0. ? (1. - k * k) * flick : 1.;
    float w = look.x * (kind == 0. ? (span.y > 0. ? 1. - .6 * k : 1.) * (1. - .45 * position.x) : 1.);
    m.xyz += across * position.y * w * 3.4; gl_Position = projectionMatrix * m;
  }`;
const F = `
  uniform float time; varying vec2 q; varying vec3 c; varying float a, kind, len, seed;
  void main() {
    float d = abs(q.y) * 3.4; vec4 o = vec4(0.);
    if (kind == 0.) { over(o, c * .18, .45 * smoothstep(3.4, 1.4, d)); over(o, c, .75 * exp(-d * .9) * smoothstep(3.4, 2.2, d)); over(o, c, smoothstep(1.35, 1., d)); over(o, vec3(1.), smoothstep(.75, .5, d)); }
    else {
      float run = fract(q.x * len * .9 - time * 1.9), dash = smoothstep(.0, .08, run) * smoothstep(.62, .5, run), ends = smoothstep(0., .06, q.x);
      over(o, SHADE, .55 * smoothstep(2.6, 1., d) * ends); over(o, c, (.35 + .65 * dash) * smoothstep(1.25, .9, d) * ends); over(o, vec3(1., .98, .86), dash * .7 * smoothstep(.7, .4, d) * ends);
      add(o, c, .35 * ${GUIDE.glow.toFixed(3)} * exp(-d * 1.4) * smoothstep(3.4, 2., d) * ends); o *= seed * ${GUIDE.strength.toFixed(3)};
    }
    gl_FragColor = o * a;
  }`;
const NAMES = ['from', 'to', 'tint', 'look', 'span'] as const, SIZES = [3, 3, 3, 4, 2];
export const LIVE_ARCS = 12;
export class Arcs {
  readonly mesh: Mesh; private readonly n: number; private readonly at: InstancedBufferAttribute[]; private i = 0; private dirty = false; private until = -1; private readonly time: IUniform<number>;
  constructor(time: IUniform<number>, n = 40) {
    this.time = time; this.n = n; const g = new InstancedBufferGeometry(), p = new Float32Array((SEG + 1) * 6), idx: number[] = [];
    for (let i = 0; i <= SEG; i++) { p.set([i / SEG, -1, 0, i / SEG, 1, 0], i * 6); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(idx); g.instanceCount = n;
    this.at = NAMES.map((name, i) => { const a = new InstancedBufferAttribute(new Float32Array(n * SIZES[i]), SIZES[i]); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.clear(); this.mesh = new Mesh(g, light({ time }, V, F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  clear() { for (let i = 0; i < this.n; i++) this.at[4].setXY(i, -99, 1); this.dirty = true; this.until = -1; }
  private put(i: number, a: Vector3, b: Vector3, c: Color, width: number, jag: number, seed: number, kind: number, born: number, life: number) {
    const [from, to, tint, look, span] = this.at; from.setXYZ(i, a.x, a.y, a.z); to.setXYZ(i, b.x, b.y, b.z); tint.setXYZ(i, c.r, c.g, c.b); look.setXYZW(i, width, jag, seed, kind); span.setXY(i, born, life);
    this.dirty = true; this.until = Math.max(this.until, born + Math.abs(life));
  }
  /** One discharge that fades. */
  bolt(a: Vector3, b: Vector3, c: Color, width = 0.09, jag = 1, life = 0.3, wait = 0) {
    this.i = (this.i + 1) % (this.n - LIVE_ARCS); this.put(LIVE_ARCS + this.i, a, b, c, width, jag, Math.random() * 90, 0, this.time.value + wait, life);
  }
  private readonly fresh = new Uint8Array(LIVE_ARCS);
  /** aim: true or its light 0..1 = a calm line that aims; false = lightning. */
  live(slot: number, a: Vector3, b: Vector3, c: Color, width: number, jag: number, aim: boolean | number = false) { if (slot < LIVE_ARCS) { this.put(slot, a, b, c, width, jag, aim === false ? slot * 11 + 3 : +aim, aim === false ? 0 : 1, this.time.value, -0.05); this.fresh[slot] = 2; } }
  flush() {
    for (let i = 0; i < LIVE_ARCS; i++) if (this.fresh[i] && --this.fresh[i] === 0) { this.at[4].setXY(i, -99, 1); this.dirty = true; }
    this.mesh.visible = this.time.value <= this.until; if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; }
  }
}
