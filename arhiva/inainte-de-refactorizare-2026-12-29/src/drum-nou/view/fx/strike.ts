/**
 * Light that touches something, one draw call for all of it: the small sharp crescent of a hit, and the lamp that catches its light: the glow swells, a soft pulse (cool, its edge warm) runs over post, wall and stones. Never a ring: every pulse is filled and has no edge.
 * Written once when it is born, moved by the graphics card alone.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, type Color, type IUniform, type Vector3 } from 'three';
import { ROAD } from '../../types.ts';
import { light } from '../../../act/view/fx/glsl.ts';

const CUT = 0, SWELL = 1, SPILL = 2, POST = 3, SHARDS = 4, /** where the front of the houses stands */ WALL = ROAD / 2 + 1.98, SIZES = [3, 3, 3, 3, 4];
/** Turned to the camera (CUT, SWELL, SHARDS): ax = size, angle, nearer to the camera; ay.x = -1: the crescent bulges to the other side. Lying on something (SPILL, POST): ax, ay = its half sides in the world. way: born, life, kind, strength. */
const V = `
  attribute vec3 at, ax, ay, tint; attribute vec4 way; uniform float time; varying vec2 q; varying vec3 c; varying float k, s; flat varying int kind;
  void main() {
    k = (time - way.x) / way.y; q = position.xy; c = tint; s = way.w; kind = int(way.z + .5); if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    if (kind < 2 || kind == 4) { vec4 m = viewMatrix * vec4(at, 1.); vec2 q = vec2(q.x, q.y * ay.x); float a = cos(ax.y), b = sin(ax.y); m.xy += vec2(q.x * a - q.y * b, q.x * b + q.y * a) * ax.x; m.xyz *= 1. - ax.z / max(1., -m.z); gl_Position = projectionMatrix * m; }
    else gl_Position = projectionMatrix * viewMatrix * vec4(at + ax * q.x + ay * q.y, 1.);
  }`;
const F = `
  varying vec2 q; varying vec3 c; varying float k, s; flat varying int kind; const vec3 WARM = vec3(1., .80, .56);
  void main() {
    vec4 o = vec4(0.); float f = 1. - k, r = length(q);
    if (kind == 0) {                                                             // runs along the cut within a blink, then thins out from its beginning
      float run = 1. - pow(1. - min(1., k * 3.2), 3.), x = q.x, on = smoothstep(run * 2.1 - 1.02, run * 2.1 - 1.16, x) * smoothstep(-1.2 + 1.5 * k * k, -.75 + 1.7 * k * k, x), e = max(0., 1. - x * x), y = q.y - .20 * e + .10, w = .115 * pow(e, 1.3) * (1. - .75 * k), d = abs(y) / max(w, .0005), below = max(0., -y);
      over(o, BLUE, .62 * on * f * exp(-below * 6.5) * step(y, w) * e * smoothstep(0., .04, w)); over(o, c, on * smoothstep(1.35, .8, d) * min(1., f * 2.)); over(o, vec3(1.), on * smoothstep(.75, .35, d) * min(1., f * 2.4));
      vec2 z = q - vec2(.10, .10); float g = pow(1. - k, 1.3) * smoothstep(0., .14, k), l1 = max(0., 1. - abs(z.x) / (.60 * g + .02)), l2 = max(0., 1. - abs(z.y) / (.42 * g + .02)), st = max(smoothstep(.055 * l1 * l1 + .004, .0, abs(z.y)) * step(.001, l1), smoothstep(.055 * l2 * l2 + .004, .0, abs(z.x)) * step(.001, l2)); add(o, c, .22 * g * exp(-length(z) * 7.5) * smoothstep(1., .6, r)); over(o, vec3(1.), st * min(1., f * 2.)); over(o, vec3(1.), smoothstep(.075 * g + .01, .04 * g, length(z)));
    } else if (kind == 1) { if (r > 1.) discard; float up = smoothstep(0., .16, k), g = up * f * f; add(o, mix(c, WARM, smoothstep(.05, .7, r) * .6), s * g * .75 * exp(-r * 3.4) * smoothstep(1., .45, r)); add(o, vec3(1.), s * g * .5 * exp(-r * 13.));
    } else if (kind == 2) { if (r > 1.) discard; float run = 1. - f * f, in1 = smoothstep(run * 1.35 + .05, run * 1.35 - .60, r), g = smoothstep(0., .08, k) * pow(f, 1.4); add(o, mix(c, WARM, smoothstep(.0, .85, r / max(.2, run))), s * .50 * g * in1 * exp(-r * 1.7) * smoothstep(1., .35, r));
    } else if (kind == 4) {                                                      // a few small warm wedges fly off, most of them along the blow
      float a = atan(q.y, q.x) / TAU * 9. + s * 9., i = floor(a), h = hash(mod(i, 9.) + s * 31.), on = step(.45, h), out1 = 1. - f * f, r0 = .30 + (.34 + .16 * h) * out1, len1 = .24 * (.6 + .6 * h) * f, u1 = (r - r0) / max(len1, .001), side = abs(fract(a) - .5) * r * TAU / 9.; float w = .050 * f * u1 * step(0., u1) * step(u1, 1.);
      over(o, vec3(1., .80, .30), on * smoothstep(w + .010, w, side) * step(.0001, w)); over(o, vec3(1., .96, .74), on * smoothstep(w * .5 + .008, w * .5, side) * step(.0001, w) * .8);
    } else { float y = .5 - .5 * q.y, d = y - k * 1.25 + .1, g = exp(-d * d * 26.) * exp(-q.x * q.x * 5.) * smoothstep(1., .6, abs(q.x)) * smoothstep(1., .85, abs(q.y)); add(o, mix(c, WARM, y), s * .8 * g * min(1., f * 2.)); }
    gl_FragColor = o;
  }`;
export class Strikes {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute[]; private i = 0; private until = -1; private dirty = false; private crescent = -1;
  constructor(private readonly time: IUniform<number>, private readonly n = 96) {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
    this.at = (['at', 'ax', 'ay', 'tint', 'way'] as const).map((name, i) => { const a = new InstancedBufferAttribute(new Float32Array(n * SIZES[i]), SIZES[i]); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.mesh = new Mesh(g, light({ time }, V, F, { pull: 2 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.clear();
  }
  private put(kind: number, x: number, y: number, z: number, a0: number, a1: number, a2: number, b0: number, b1: number, b2: number, c: Color, life: number, wait: number, s: number) {
    const i = this.i = (this.i + 1) % this.n, [at, ax, ay, tint, way] = this.at, born = this.time.value + wait; at.setXYZ(i, x, y, z); ax.setXYZ(i, a0, a1, a2); ay.setXYZ(i, b0, b1, b2); tint.setXYZ(i, c.r, c.g, c.b); way.setXYZW(i, born, life, kind, s); this.until = Math.max(this.until, born + life); this.dirty = true;
  }
  /** `angle` on the screen: the way the blade goes; `flip` -1: its arc bulges to the right of that way. */
  cut(p: Vector3, angle: number, size: number, c: Color, life = 0.17, flip = 1) { this.put(CUT, p.x, p.y, p.z, size, angle, 0.5, flip, 0, 0, c, life, 0, 1); this.crescent = this.i; }
  /** The newest crescent is over, at once. */
  snuff() { if (this.crescent >= 0) { this.at[4].setX(this.crescent, -99); this.crescent = -1; this.dirty = true; } }
  shards(p: Vector3, angle: number, size: number, c: Color, seed: number) { this.put(SHARDS, p.x, p.y, p.z, size, angle, 0.5, 1, 0, 0, c, 0.13, 0, seed); }
  /** A lamp has caught its light, or its neighbour answers. */
  lamp(x: number, y: number, z: number, c: Color, s: number, wait = 0) {
    const side = Math.sign(x) || 1; this.put(SWELL, x, y, z, 1.5 + 0.5 * s, 0, 0.35, 1, 0, 0, c, 0.5, wait, s); this.put(POST, x + side * 0.45, y * 0.5, z, 0, 0, 0.42, 0, y * 0.5, 0, c, 0.42, wait + 0.03, s);
    this.put(SPILL, x - side * 0.6, 0.06, z, 2.9 + 0.7 * s, 0, 0, 0, 0, 3.6 + 1.2 * s, c, 0.62, wait + 0.09, s * 0.9); this.put(SPILL, side * WALL, y * 0.8, z, 0, 0, 3 + 1.2 * s, 0, 2.7 + 0.5 * s, 0, c, 0.62, wait + 0.05, s * 0.9);
  }
  flush() { this.mesh.visible = this.time.value <= this.until; if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; } }
  clear() { for (let i = 0; i < this.n; i++) this.at[4].setXYZW(i, -99, 1, 0, 0); this.dirty = true; this.until = -1; this.mesh.visible = false; }
}
