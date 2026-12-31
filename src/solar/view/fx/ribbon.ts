/** Burning air behind something quick (end of the tail, wing tips, the fire that climbs onto the sword): a strip through the last places of a point, turned to the camera. It forgets by itself. */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, type IUniform, type Vector3 } from 'three';
import { HEAT, noise, over } from './fire.ts';

const N = 26, v = <T,>(value: T): IUniform<T> => ({ value });
export class Ribbon {
  readonly mesh: Mesh; private readonly at = new Float32Array(N * 3); private readonly born = new Float32Array(N); private count = 0; private readonly u = { lumps: noise(), time: v(0), life: v(0.4), wide: v(0.4), power: v(1) };
  private readonly pos: BufferAttribute; private readonly way: BufferAttribute; private readonly age: BufferAttribute; private last = -9;
  constructor(order = 7) {
    const g = new BufferGeometry(), idx: number[] = []; for (let i = 1; i < N; i++) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const make = (n: number) => { const a = new BufferAttribute(new Float32Array(N * 2 * n), n); a.setUsage(DynamicDrawUsage); return a; };
    this.pos = make(3); this.way = make(3); this.age = make(2); g.setAttribute('position', this.pos); g.setAttribute('way', this.way); g.setAttribute('age', this.age); g.setIndex(idx);
    this.mesh = new Mesh(g, over(this.u, `attribute vec3 way; attribute vec2 age; uniform float time, life, wide; varying float k, y; varying vec3 w; void main() { k = clamp((time - age.x) / life, 0., 1.); y = age.y; vec4 m = viewMatrix * vec4(position, 1.); vec3 d = mat3(viewMatrix) * way; vec2 s = vec2(-d.y, d.x); float L = length(s); s = L > 1e-4 ? s / L : vec2(0.); m.xy += s * y * wide * (1. - .35 * k); w = position + vec3(0., y * .3, 0.); gl_Position = projectionMatrix * m; }`,
      `precision highp sampler3D; uniform sampler3D lumps; ${HEAT} uniform float time, power; varying float k, y; varying vec3 w; void main() { float n = texture(lumps, vec3(w.xz * .30 + y * .12, w.y * .3 + y * .22 - time * .6)).r, m = texture(lumps, vec3(w.xz * .7, y * .5 + time)).g, e = 1. - abs(y) * (1. + .6 * k), f = e - .75 * k - .9 * (n - .42) * (.3 + k), a = smoothstep(.0, .22, f) * power * smoothstep(1., .8, k); if (a < .01) discard; gl_FragColor = show(fire(clamp(.95 * f + .35 * (1. - k) + .4 * (m - .5), 0., 1.)), a); }`)); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = order;
  }
  add(p: Vector3, t: number, wide: number, life: number, power = 1) {
    if (t - this.last < 0.008) return; if (t - this.last > 0.12) this.count = 0; this.last = t; const a = this.at; a.copyWithin(3, 0, (N - 1) * 3); this.born.copyWithin(1, 0, N - 1); a[0] = p.x; a[1] = p.y; a[2] = p.z; this.born[0] = t; this.count = Math.min(N, this.count + 1); this.u.wide.value = wide; this.u.life.value = life; this.u.power.value = power;
  }
  update(t: number) {
    this.u.time.value = t; const on = this.mesh.visible = this.count > 2 && t - this.last < this.u.life.value; if (!on) return; const a = this.at, n = this.count;
    for (let i = 0; i < N; i++) { const j = Math.min(i, n - 1) * 3, f = Math.max(0, Math.min(i, n - 1) - 1) * 3, b = Math.min(n - 1, i + 1) * 3, dead = i >= n; for (let s = 0; s < 2; s++) { const q = i * 2 + s; this.pos.setXYZ(q, a[j], a[j + 1], a[j + 2]); this.way.setXYZ(q, a[f] - a[b], a[f + 1] - a[b + 1], a[f + 2] - a[b + 2]); this.age.setXY(q, dead ? -99 : this.born[i], s ? 1 : -1); } }
    this.pos.needsUpdate = this.way.needsUpdate = this.age.needsUpdate = true;
  }
  clear() { this.count = 0; this.last = -9; this.mesh.visible = false; }
}
