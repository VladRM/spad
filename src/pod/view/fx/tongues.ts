/**
 * Sculpted fire: a pool of single tongues, each a smooth drop with a pointed, swaying tip that leaves along its way and shrinks. They are drawn layer by layer, first every wine-red skin, then all orange bodies, gold, near-white hearts:
 * tongues that touch melt into one clean shape, as if cut out of coloured paper. No noise, no ray walk; one draw call for the sword, the crescent and all bursts.
 * Written once when born, moved by the graphics card. They live in the frame of the runner (`ride`): given are world places and world speeds.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, type IUniform, Vector3, type ShaderMaterial } from 'three';
import { HEAT, over } from '../../../solar/view/fx/fire.ts';
import { FLAME } from './flame-look.ts';

const LAYERS = 4;
export class Tongues {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute; private readonly way: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; private i = 0; private until = -1; private dirty = false; private ride = 0; private speed = 0;
  /** The blade in the frame of the runner; what sits on it goes with it, and bends away from its way. */
  private readonly hilt = { value: new Vector3() }; private readonly tip = { value: new Vector3() }; private readonly drag = { value: new Vector3() }; private readonly was = new Vector3();
  constructor(private readonly time: IUniform<number>, private readonly n = 130) {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2), make = () => { const a = new InstancedBufferAttribute(new Float32Array(n * LAYERS * 4), 4); a.setUsage(DynamicDrawUsage); return a; }; g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n * LAYERS;
    g.setAttribute('at', this.at = make()); g.setAttribute('way', this.way = make()); g.setAttribute('how', this.how = make());
    this.mesh = new Mesh(g, over({ time, hilt: this.hilt, tip: this.tip, drag: this.drag }, `
      attribute vec4 at, way, how; uniform float time; uniform vec3 hilt, tip, drag; varying vec2 q; varying float layer, sway, see;
      void main() {
        float k = (time - how.x) / way.w; layer = floor(how.y); float seed = fract(how.y); q = position.xy; if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        bool held = how.w > .5; float y1 = how.w - 1.; vec4 m = modelViewMatrix * vec4((held ? mix(hilt, tip, y1) : at.xyz) + way.xyz * way.w * k * (1. - .35 * k), 1.); vec3 d3 = mat3(modelViewMatrix) * (way.xyz + (held ? drag * y1 : vec3(0.))); vec2 d = d3.xy + vec2(0., .25); float L = length(d); d = L > .01 ? d / L : vec2(0., 1.);
        float grow = (.45 + .55 * smoothstep(0., .16, k)) * pow(1. - k, .75), inner = layer < .5 ? 1. : layer < 1.5 ? .80 - .10 * k : layer < 2.5 ? .57 - .30 * k : .33 - .42 * k, s = at.w * grow * max(inner, 0.);
        float full = at.w * grow, slim = how.z; sway = seed * 40. + time * (7. + 4. * seed); vec2 p = vec2(-d.y, d.x) * q.x * s * .98 + d * (q.y * s * slim - (full - s) * slim * .30 + full * .45); m.xy += p; m.z += .12 + .02 * layer; see = smoothstep(.9, 2.2, -m.z); gl_Position = projectionMatrix * m;
      }`, `
      ${HEAT} ${FLAME} varying vec2 q; varying float layer, sway, see;
      void main() {
        float t = .5 + .5 * q.y, x = q.x + .30 * t * t * sin(q.y * 2.4 - sway), w = 1.50 * sqrt(t) * pow(1. - t, .9), f = w - abs(x), a = smoothstep(0., max(fwidth(f) * 1.4, .02), f); if (a < .01) discard;
        gl_FragColor = show(flame(layer < .5 ? .04 : layer < 1.5 ? .30 : layer < 2.5 ? .56 : .9), a * see * (layer < .5 ? .92 : 1.));
      }`)); (this.mesh.material as ShaderMaterial).name = 'tongues'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.clear();
  }
  /** Before anything is added in this picture. */
  frame(ride: number, speed: number) { this.ride = ride; this.speed = speed; this.mesh.position.z = ride; }
  blade(hilt: Vector3, tip: Vector3, dt: number) {
    const h = this.hilt.value.copy(hilt), t = this.tip.value.copy(tip), d = this.drag.value; h.z -= this.ride; t.z -= this.ride; if (dt > 0) { this.was.sub(t).multiplyScalar(0.22 / Math.max(dt, 0.008)); if (this.was.length() > 6) this.was.setLength(6); d.lerp(this.was, 1 - Math.exp(-22 * dt)); } this.was.copy(t);
  }
  /** One that grows out of the blade at y (0 hilt .. 1 tip) and stays on it. */
  onBlade(y: number, vx: number, vy: number, vz: number, size: number, life: number, slim: number) { this.add(0, 0, 0, vx, vy, vz + this.speed, size, life, slim, 0, 1 + y); }
  /** size: half its length at `long` 1; long: how slender. */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, long = 1.35, wait = 0, on = 0) {
    const n = this.n, i = this.i = (this.i + 1) % n, seed = Math.random() * 0.98 + 0.01, born = this.time.value + wait; for (let l = 0; l < LAYERS; l++) { const j = l * n + i; this.at.setXYZW(j, x, y, z - this.ride, size); this.way.setXYZW(j, vx, vy, vz - this.speed, life); this.how.setXYZW(j, born, l + seed, long, on); } this.until = Math.max(this.until, born + life); this.dirty = true;
  }
  /** A ball of fire that opens: long tongues all round, short full ones in its middle. */
  burst(p: Vector3, size: number, along: number) {
    const turn = Math.random() * 6.28, n = 6; for (let i = 0; i < n; i++) { const a = turn + (i + 0.4 * Math.random()) / n * Math.PI * 2, v = (1.0 + 0.8 * Math.random()) * size, c = Math.cos(a), s = Math.sin(a); this.add(p.x, p.y, p.z - 0.1, c * v, s * v + 0.15, along, size * (0.44 + 0.16 * Math.random()), 0.2 + 0.08 * Math.random(), 1.15); }
  }
  flush() { this.mesh.visible = this.time.value < this.until; if (this.dirty) { this.at.needsUpdate = this.way.needsUpdate = this.how.needsUpdate = true; this.dirty = false; } }
  clear() { for (let i = 0; i < this.n * LAYERS; i++) this.how.setXYZW(i, -99, 0, 1, 0); this.how.needsUpdate = true; this.until = -1; this.mesh.visible = false; }
}
