/** The light a sun leaves behind: a soft band that narrows and cools. Gold when it comes, light blue when he has sent it back. */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, Vector3, type IUniform } from 'three';
import { clamp, HUE, light, u } from '../../comun/fx/glsl.ts';

const N = 26;
export class Trail {
  readonly mesh: Mesh; private readonly p: Vector3[] = []; private readonly born: number[] = []; private readonly pos = new BufferAttribute(new Float32Array(N * 6), 3); private readonly data = new BufferAttribute(new Float32Array(N * 4), 2); private readonly un = { tint: u(new Color()), deep: u(new Color()), power: u(1) }; private readonly side = new Vector3(); private readonly way = new Vector3();
  constructor(private readonly time: IUniform<number>) {
    const g = new BufferGeometry(); g.setAttribute('position', this.pos.setUsage(DynamicDrawUsage)); g.setAttribute('data', this.data.setUsage(DynamicDrawUsage)); const idx: number[] = []; for (let i = 1; i < N; i++) { const b = i * 2; idx.push(b - 2, b - 1, b, b, b - 1, b + 1); } g.setIndex(idx);
    this.mesh = new Mesh(g, light(this.un, 'attribute vec2 data; varying vec2 d; void main() { d = data; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `uniform vec3 tint, deep; uniform float power; varying vec2 d;
      void main() { float y = abs(d.x), f = 1. - d.y; vec4 o = vec4(0.); over(o, SHADE, .28 * f * smoothstep(1., .5, y)); over(o, mix(deep, tint, f), .85 * f * smoothstep(.85, .25, y)); over(o, mix(tint, vec3(1.), .7), f * f * smoothstep(.45, .1, y)); gl_FragColor = o * power; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  clear() { this.p.length = this.born.length = 0; this.mesh.visible = false; }
  /** at: the sun now, null = gone. life: how long a point of the band is seen. */
  update(at: Vector3 | null, eye: Vector3, mine: boolean, size: number, life = 0.26) {
    const t = this.time.value, { p, born } = this; if (at) { if (p.length && at.distanceToSquared(p[0]) > 9) p.length = born.length = 0; if (!p.length || t - born[0] > 0.011) { p.unshift(at.clone()); born.unshift(t); if (p.length > N) { p.pop(); born.pop(); } } else p[0].copy(at); }
    while (born.length && t - born[born.length - 1] > life) { born.pop(); p.pop(); } const n = p.length; this.mesh.visible = n > 2; if (n < 3) return; this.un.tint.value.copy(mine ? HUE.ice : HUE.gold); this.un.deep.value.copy(mine ? HUE.blue : HUE.deep);
    for (let i = 0; i < n; i++) { const a = clamp((t - born[i]) / life), w = size * 0.8 * (1 - a * 0.75), q = p[i]; this.way.subVectors(p[Math.max(0, i - 1)], p[Math.min(n - 1, i + 1)]); this.side.copy(eye).sub(q).cross(this.way).normalize().multiplyScalar(w); this.pos.setXYZ(i * 2, q.x + this.side.x, q.y + this.side.y, q.z + this.side.z); this.pos.setXYZ(i * 2 + 1, q.x - this.side.x, q.y - this.side.y, q.z - this.side.z); this.data.setXY(i * 2, -1, a); this.data.setXY(i * 2 + 1, 1, a); }
    this.mesh.geometry.setDrawRange(0, (n - 1) * 6); this.pos.needsUpdate = this.data.needsUpdate = true;
  }
  warm() { this.mesh.visible = true; }
}
