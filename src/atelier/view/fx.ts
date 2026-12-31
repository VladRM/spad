/** Light that lives for a moment: the streak along a cut, sparks, chips, fireworks. One pool of flying things (src/comun/fx/sparks.ts), one of streaks: two draw calls. */
import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3, type IUniform } from 'three';
import { HUE, light, RAD } from '../../comun/fx/glsl.ts';
import { Marks, MARK, LIE } from '../../comun/fx/marks.ts';
import { Sparks } from '../../comun/fx/sparks.ts';

const N = 14;
export class Fx {
  readonly root = new Group(); readonly time: IUniform<number> = { value: 0 }; readonly sparks = new Sparks(this.time, 700); readonly marks = new Marks(this.time, 40);
  private readonly place: InstancedBufferAttribute; private readonly look: InstancedBufferAttribute; private i = 0; private readonly at = new Vector3();
  constructor() {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = N;
    this.place = new InstancedBufferAttribute(new Float32Array(N * 4), 4); this.look = new InstancedBufferAttribute(new Float32Array(N * 4), 4); for (const a of [this.place, this.look]) a.setUsage(DynamicDrawUsage); g.setAttribute('place', this.place); g.setAttribute('look', this.look); this.clear();
    // thin, white hot, tapering; it runs from where the tip came in to where it went out, and is gone in a quarter of a second
    const m = light({ time: this.time }, `attribute vec4 place, look; uniform float time; varying vec2 p; varying float k, gold;
      void main() { k = (time - look.x) / look.y; p = position.xy; gold = look.w; if (k < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } float a = place.w, len = look.z; vec4 c = viewMatrix * vec4(place.xyz, 1.); vec2 u = vec2(cos(a), sin(a)); c.xy += u * p.x * len + vec2(-u.y, u.x) * p.y * .3; gl_Position = projectionMatrix * c; }`,
    `varying vec2 p; varying float k, gold; void main() { vec4 o = vec4(0.); float x = p.x * .5 + .5, head = min(1., k * 5.), tail = max(0., k * 1.5 - .5), on = smoothstep(tail - .02, tail + .25, x) * smoothstep(head + .01, head - .08, x), w = (1. - p.x * p.x) * (1. - k * .7), y = abs(p.y);
      vec3 c = mix(ICE, GOLD, gold); add(o, c, on * w * exp(-y * 7.) * .9); over(o, c, on * smoothstep(.16 * w + .03, .16 * w - .02, y)); over(o, vec3(1.), on * smoothstep(.08 * w + .02, .08 * w - .02, y)); gl_FragColor = o; }`, { depth: false });
    const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 10; this.root.add(mesh, this.sparks.mesh, this.marks.mesh);
  }
  clear() { for (let i = 0; i < N; i++) this.look.setXYZW(i, -99, 1, 0, 0); this.look.needsUpdate = true; this.sparks.clear(); this.marks.clear(); }
  streak(at: Vector3, degrees: number, len: number, life = 0.26, gold = 0) { const i = this.i = (this.i + 1) % N; this.place.setXYZW(i, at.x, at.y, at.z, degrees * RAD); this.look.setXYZW(i, this.time.value, life, len, gold); this.place.needsUpdate = this.look.needsUpdate = true; }
  /** Chips and sparks that spring out along a cut. */
  along(at: Vector3, degrees: number, len: number, n: number, hot = true) {
    const c = Math.cos(degrees * RAD), s = Math.sin(degrees * RAD);
    for (let i = 0; i < n; i++) { const u = (Math.random() * 2 - 1) * len, side = Math.random() < 0.5 ? -1 : 1, v = 1 + 3 * Math.random(), run = 1.5 * Math.random(); this.sparks.one(at.x + c * u, at.y + s * u, at.z + 0.3, -s * side * v + c * run, c * side * v + s * run + 1, 1.5 * Math.random(), 0.35 + 0.45 * Math.random(), i % 3 ? HUE.ice : HUE.white, i % 2 ? 0.045 : 0.06 + 0.06 * Math.random(), 0.03, i % 2 && hot ? 0 : 2, 7); }
  }
  ring(at: Vector3, size: number, gold = false, life = 0.45) { this.marks.add(MARK.shock, at.x, at.y, at.z, gold ? HUE.gold : HUE.ice, life, { lie: LIE.face, from: size * 0.2, to: size }); }
  star(at: Vector3, size: number, gold = false) { this.marks.add(MARK.star, at.x, at.y, at.z, gold ? HUE.gold : HUE.ice, 0.3, { lie: LIE.face, from: size * 0.5, to: size, par: 9 }); }
  floor(x: number, z: number, size: number) { this.sparks.dust(x, z, 9, 2.4, HUE.dust, 0.4, 0.6, 0.6); this.marks.add(MARK.shock, x, 0.07, z, HUE.cream, 0.4, { lie: LIE.floor, from: 0.4, to: size }); }
  fireworks(at: Vector3, n = 3) { for (let j = 0; j < n; j++) { this.at.set(at.x + (Math.random() - 0.5) * 2.4, at.y + 0.4 + Math.random() * 1.1, at.z - 0.5); for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, v = 2.6 + 1.2 * Math.random(); this.sparks.one(this.at.x, this.at.y, this.at.z, Math.cos(a) * v, Math.sin(a) * v, (Math.random() - 0.5) * 2, 0.7 + 0.3 * Math.random(), [HUE.gold, HUE.ice, HUE.cream][(i + j) % 3]!, 0.05, 0.03, 0, 4, j * 0.13); } } }
  confetti(at: Vector3, n: number) { this.sparks.flakes(at, n, 3.6, HUE.gold, 0.08, 1.7, 5); this.sparks.flakes(at, n, 3.2, HUE.ice, 0.07, 1.6, 5); }
  flush(t: number) { this.time.value = t; this.sparks.flush(); this.marks.flush(); }
}
