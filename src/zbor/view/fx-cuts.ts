/**
 * What the sword throws and leaves.
 *   Crescents   every flying cut (his and the little ones of the pups): an arc across the flight, along the cut as seen on the screen, that bulges ahead and to its outer side; a hair-thin white front, light blue behind it, a skirt of torn light that trails back. Thin and curved, never a blob. One draw call for all.
 *   Swoosh      the blade itself: the last fifth of a second of its edge, kept as seen from the hero (he flies on meanwhile), a bright line where the tip went and a soft body that falls off.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector3, type IUniform } from 'three';
import { clamp, light } from '../../comun/fx/glsl.ts';
import type { FlightView } from '../types.ts';
import type { Slings } from './fx-ribbon.ts';
import { LIFT, rise, side, type Air } from './part.ts';

const SEG = 26, ROWS = 4;
export class Crescents {
  readonly mesh: Mesh; private readonly g = new InstancedBufferGeometry(); private readonly at: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute;
  constructor(time: IUniform<number>, private readonly most = 28) {
    const g = this.g, p: number[] = [], idx: number[] = []; for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= SEG; i++) { p.push(i / SEG * 2 - 1, (j / ROWS) ** 1.5, 0); if (i && j) { const a = j * (SEG + 1) + i; idx.push(a - 1, a, a - SEG - 2, a, a - SEG - 1, a - SEG - 2); } } g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx);
    this.at = new InstancedBufferAttribute(new Float32Array(most * 4), 4); this.how = new InstancedBufferAttribute(new Float32Array(most * 4), 4); for (const a of [this.at, this.how]) a.setUsage(DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('how', this.how); g.instanceCount = 0;
    // at: place, half its length; how: the way of the cut (world x, y), seconds, strength
    this.mesh = new Mesh(g, light({ time }, `
      attribute vec4 at, how; varying vec2 q; varying float a1, seed;
      void main() {
        q = position.xy; float e = 1. - q.x * q.x, grow = 1. - pow(1. - min(1., how.z * 9.), 3.), h = at.w * (.35 + .65 * grow), w = h * pow(e, .7) * 1.15; vec2 d = how.xy, n = vec2(-d.y, d.x); n *= n.y < -.05 || (abs(n.y) <= .05 && n.x < 0.) ? -1. : 1.; a1 = how.w; seed = at.w * 7. + d.x * 3.;
        vec3 p = at.xyz; p.xy += d * q.x * h + n * (e * h * .46 - q.y * w * .62); p.z += e * h * .55 - q.y * w * (.7 + 1.5 * grow * smoothstep(.6, 1.4, at.w)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, `
      varying vec2 q; varying float a1, seed; uniform float time;
      void main() {
        vec4 o = vec4(0.); float e = max(0., 1. - q.x * q.x), y = q.y, tip = smoothstep(0., .22, e), aa = fwidth(y), back = 1. - y, torn = n2(vec2(q.x * 9. + seed, y * 1.6 - time * 7.)), body = back * back * tip;
        over(o, vec3(.02, .16, .55), .60 * tip * smoothstep(.62, .10, y)); over(o, BLUE, .80 * body * (.55 + .45 * torn)); over(o, ICE, tip * smoothstep(.42, .14, y)); add(o, ICE, .45 * body * smoothstep(.45, .85, torn)); over(o, vec3(1.), tip * smoothstep(.19 + aa, .09, y)); gl_FragColor = o * a1 * smoothstep(1., .9, y); }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  /** Those that fly to the jaws in the tower are drawn by `slings`. */
  update(v: FlightView, slings: Slings) {
    let n = 0; for (const s of v.shots) { if (n >= this.most) break; if (slings.has(s.id)) continue; const age = Math.max(0, v.time - s.since), d = s.degrees, /* those of the pups begin behind him, right before the lens: seen only once they have passed him */ gone = s.mine ? 1 : clamp((s.z - v.flyer.z - 1) / 3); this.at.setXYZW(n, s.x, s.y + LIFT, s.z, s.mine ? 1.5 : 0.58); this.how.setXYZW(n++, side(d), rise(d), age, gone * clamp((0.95 - age) * 6) * clamp(age * 30, 0.3, 1)); } this.g.instanceCount = n; this.mesh.visible = n > 0; this.at.needsUpdate = this.how.needsUpdate = true;
  }
  clear() { this.g.instanceCount = 0; this.mesh.visible = false; }
}

const N = 12, SUB = 10, LINES = (N - 1) * SUB + 1, LIFE = 0.22, D0 = new Vector3(), D1 = new Vector3(), H = new Vector3();
export class Swoosh {
  /** one picture: hand 3 and way of the blade 3 (its length in it), seen from his chest; age, strength */
  readonly mesh: Mesh; private readonly raw = new Float32Array(N * 8); private n = 0; private readonly pos: BufferAttribute; private readonly data: BufferAttribute;
  constructor() {
    const g = new BufferGeometry(), idx: number[] = []; g.setAttribute('position', this.pos = new BufferAttribute(new Float32Array(LINES * 6), 3)); g.setAttribute('data', this.data = new BufferAttribute(new Float32Array(LINES * 6), 3)); this.pos.setUsage(DynamicDrawUsage); this.data.setUsage(DynamicDrawUsage); for (let i = 1; i < LINES; i++) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); g.setIndex(idx);
    // data: across 0 inner .. 1 tip, age 0..1, strength
    this.mesh = new Mesh(g, light({}, 'attribute vec3 data; varying vec3 d; void main() { d = data; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', `
      varying vec3 d; void main() { vec4 o = vec4(0.); float f = clamp(1. - d.y, 0., 1.), y = 1. - d.x, k = clamp(d.z, 0., 1.) * smoothstep(0., .3, f), line = .03 + .10 * f, body = .10 + .8 * f;
        over(o, vec3(.02, .16, .55), .40 * f * k * smoothstep(body, 0., y)); over(o, ICE, .55 * f * f * k * smoothstep(body * .7, 0., y)); over(o, ICE, k * smoothstep(line * 1.7, line, y)); over(o, vec3(1.), k * smoothstep(line, line * .4, y)); gl_FragColor = o; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  /** `on` 0..1: a cut is under way. The blade crosses in two or three pictures; between them it turns about the hand, over the outer side, as the crescent bulges. */
  update(a: Air, on: number, dt: number) {
    const r = this.raw, c = a.hero.chest, { tip, hilt } = a.hero; if (dt > 0) {
      for (let i = 0; i < this.n; i++) r[i * 8 + 6] += dt / LIFE; D0.subVectors(tip, hilt); const fast = this.n ? D1.set(r[3], r[4], r[5]).distanceTo(D0) / dt : 99; if (on || (this.n && r[6] < 1)) { r.copyWithin(8, 0, (N - 1) * 8); this.n = Math.min(N, this.n + 1); r[0] = hilt.x - c.x; r[1] = hilt.y - c.y; r[2] = hilt.z - c.z; r[3] = D0.x; r[4] = D0.y; r[5] = D0.z; r[6] = 0; r[7] = on * clamp((fast - 4) / 10); }
    }
    let live = 0; for (let i = 0; i < this.n; i++) if (r[i * 8 + 6] < 1) live = Math.max(live, r[i * 8 + 7]); this.mesh.visible = live > 0.02 && this.n > 1; if (!this.mesh.visible) { if (!on) this.n = 0; return; }
    for (let k = 0; k < LINES; k++) {
      const i = Math.min(this.n - 1, Math.floor(k / SUB)), j = Math.min(this.n - 1, i + 1), t = k / SUB - Math.floor(k / SUB), p = i * 8, q = j * 8, mix = (x: number) => r[p + x] + (r[q + x] - r[p + x]) * t; D0.set(r[p + 3], r[p + 4], r[p + 5]); D1.set(r[q + 3], r[q + 4], r[q + 5]); const long = D0.length() * (1 - t) + D1.length() * t, wide = 0.5 - 0.5 * D0.dot(D1) / Math.max(1e-4, D0.length() * D1.length());
      // half a turn in one picture has no middle of its own: up and ahead
      let nx = -(D1.y - D0.y), ny = D1.x - D0.x; const nl = Math.hypot(nx, ny) || 1, s = ny < 0 ? -1 : 1; nx *= s / nl; ny *= s / nl; D0.lerp(D1, t); const lift = Math.sin(Math.PI * t) * wide * long; D0.x += nx * lift * 0.9; D0.y += ny * lift * 0.9; D0.z += lift * 0.5; D0.setLength(long);
      H.set(c.x + mix(0), c.y + mix(1), c.z + mix(2)); const age = clamp(mix(6)), e = Math.max(r[p + 7], t > 0 ? r[q + 7] : 0); this.pos.setXYZ(k * 2, H.x + D0.x * 0.3, H.y + D0.y * 0.3, H.z + D0.z * 0.3); this.pos.setXYZ(k * 2 + 1, H.x + D0.x, H.y + D0.y, H.z + D0.z); this.data.setXYZ(k * 2, 0, age, e); this.data.setXYZ(k * 2 + 1, 1, age, e);
    }
    this.pos.needsUpdate = this.data.needsUpdate = true;
  }
  clear() { this.n = 0; this.mesh.visible = false; }
}
