/** The press from the ceiling: its head shows over the hero with steam, its shadow grows on the floor, then it is down. */
import { Group, Mesh, PlaneGeometry, ShaderMaterial, type Object3D } from 'three';
import { clamp01, damp, ease, loadModel } from '../../comun/load.ts';
import { PISTON } from '../tuning.ts';
import type { DummyView } from '../types.ts';

export class Piston {
  readonly root = new Group(); /** height of the head's lower face */ y = 9; private readonly parts: Object3D[]; private readonly sign: Mesh; private readonly u = { k: { value: 0 }, on: { value: 0 }, time: { value: 0 } }; private total = 2; private x = 0;
  private constructor(m: Awaited<ReturnType<typeof loadModel>>) {
    this.parts = ['piston', 'rod', 'case'].map((n) => { const o = m.part(n); o.removeFromParent(); o.position.set(0, 0, 0); this.root.add(o); return o; });
    this.sign = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 p; void main() { p = position.xy * 1.25; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * 1.25, 0., 1.); }',
      fragmentShader: `varying vec2 p; uniform float k, on, time; void main() { float r = length(p), aa = fwidth(r) * 1.4, dark = smoothstep(.55 + .45 * k + .22 * (1. - k), .25 + .62 * k, r) * (.50 + .40 * k), a = atan(p.y, p.x), beat = .75 + .25 * sin(time * mix(9., 22., k));
        float ring = smoothstep(aa, -aa, abs(r - 1.03) - .035), run = smoothstep(aa, -aa, abs(r - mix(1.03, .12, k)) - .02), teeth = smoothstep(aa, -aa, abs(r - 1.12) - .05) * step(.5, fract(a * 16. / 6.2832 + time * .6)); vec4 o = vec4(vec3(.03, .015, .05), dark); float g = clamp(ring + run * .7 + teeth * .8, 0., 1.) * beat; o = mix(o, vec4(1.4, .82, .16, 1.), g); gl_FragColor = vec4(o.rgb, o.a * on);
        #include <colorspace_fragment>
      }` })); this.sign.rotation.x = -Math.PI / 2; this.sign.position.y = 0.03; this.sign.renderOrder = 2; this.root.add(this.sign);
  }
  static async make() { return new Piston(await loadModel('manechin/robot')); }
  reset() { this.y = 9; this.u.on.value = 0; }
  update(v: DummyView, t: number, dt: number) {
    const p = v.piston, [head, rod, box] = this.parts as [Object3D, Object3D, Object3D]; this.u.time.value = t; if (p.act !== 'up') this.x = p.x; this.root.position.set(this.x, 0, -0.05);
    if (p.act === 'warn') { if (p.since < 0.05) this.total = p.since + p.left; const k = clamp01(1 - p.left / Math.max(0.1, this.total)); this.u.k.value = k; this.u.on.value = ease(p.since / 0.2); if (p.left > 0.16) this.y = damp(this.y, 3.75 - 0.35 * k + 0.03 * Math.sin(t * 50) * k + 0.25 * ease((0.34 - p.left) / 0.15), 7, dt); else this.y = 3.6 * (clamp01(p.left / 0.16) ** 0.6); }
    else if (p.act === 'down') { this.y = 0.02 + 0.10 * Math.exp(-p.since * 14) * Math.abs(Math.sin(p.since * 40)); this.u.on.value = damp(this.u.on.value, 0, 14, dt); } else { this.y = Math.min(9, this.y + dt * (this.y < 1 ? 7 : 14) * Math.min(1, 0.2 + p.since / PISTON.rise)); this.u.on.value = damp(this.u.on.value, 0, 14, dt); }
    head.position.y = this.y; rod.position.y = this.y + 0.9; box.position.y = Math.max(3.3, this.y + 1.6); this.sign.visible = this.u.on.value > 0.01; for (const o of this.parts) o.visible = this.y < 8.5;
  }
}
