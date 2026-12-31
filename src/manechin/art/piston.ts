/** The press from the ceiling: its head shows over the hero with steam, its shadow grows on the floor, then it is down. */
import { Group, Mesh, PlaneGeometry, ShaderMaterial, type Object3D } from 'three';
import { clamp01, damp, ease, loadModel } from '../../comun/load.ts';
import { PISTON } from '../tuning.ts';
import type { DummyView } from '../types.ts';

/** The press is slim, so that the robot stays in sight behind it. */
const SIZE = 0.86;
export class Piston {
  readonly root = new Group(); /** height of the head's lower face */ y = 9; private readonly parts: Object3D[]; private readonly sign = new Group(); private readonly u = { k: { value: 0 }, on: { value: 0 }, time: { value: 0 } }; private total = 2; private x = 0;
  private constructor(m: Awaited<ReturnType<typeof loadModel>>) {
    this.parts = ['piston', 'rod', 'case'].map((n) => { const o = m.part(n); o.removeFromParent(); o.position.set(0, 0, 0); this.root.add(o); return o; });
    const [head, rod, box] = this.parts as [Object3D, Object3D, Object3D]; head.scale.setScalar(SIZE); rod.scale.set(0.62, 1.3, 0.62); box.scale.setScalar(0.8);
    const flat = (w: number, d: number, fragmentShader: string, order: number) => { const m = new Mesh(new PlaneGeometry(w, d), new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = order; this.sign.add(m); };
    // the place it will hit: dark, with a hot edge, filling up from the edge to the middle until it is there
    flat(3.4, 3.4, `varying vec2 p; uniform float k, on, time; void main() { float r = length(p) / ${PISTON.radius}, aa = fwidth(r) * 1.4, a = atan(p.y, p.x), beat = .8 + .2 * sin(time * mix(8., 20., k)), in1 = smoothstep(1. + aa, 1. - aa, r); vec4 o = vec4(.03, .01, .05, in1 * (.55 + .25 * k)); float front = 1. - k;
      float fill = in1 * smoothstep(front - aa, front + aa, r); o.rgb = mix(o.rgb, vec3(.95, .20, .05), fill * .72); o.a = max(o.a, fill * .8); o = mix(o, vec4(1., .95, .7, 1.), in1 * smoothstep(.05, 0., abs(r - front)) * .8);
      float ring = smoothstep(aa, -aa, abs(r - 1.02) - .045), teeth = smoothstep(aa, -aa, abs(r - 1.19) - .07) * smoothstep(.02, -.02, abs(fract(a * 14. / 6.2832 + time * .4) - .5) - .28); o = mix(o, vec4(1., .74, .12, 1.), clamp(ring + teeth, 0., 1.) * beat); gl_FragColor = vec4(o.rgb, o.a * on); }`, 2);
    // the way out, on either side, in the blue of the hero
    flat(6, 1.3, `varying vec2 p; uniform float on, time; void main() { float x = abs(p.x), y = abs(p.y), aa = fwidth(x) * 1.4, c = fract((x + y * .75) / .52 - time * 1.5), v = smoothstep(.0, .05, c) * smoothstep(.48, .43, c) * smoothstep(.42 + aa, .42 - aa, y) * smoothstep(1.5, 1.62, x) * smoothstep(2.95, 2.4, x); gl_FragColor = vec4(.45, .95, 1., v * on * .8); }`, 3);
    this.sign.visible = false; this.root.add(this.sign);
  }
  static async make() { return new Piston(await loadModel('manechin/robot')); }
  reset() { this.y = 9; this.u.on.value = 0; }
  update(v: DummyView, t: number, dt: number) {
    const p = v.piston, [head, rod, box] = this.parts as [Object3D, Object3D, Object3D]; this.u.time.value = t; if (p.act !== 'up') this.x = p.x; this.root.position.set(this.x, 0, -0.05);
    if (p.act === 'warn') { if (p.since < 0.05) this.total = p.since + p.left; const k = clamp01(1 - p.left / Math.max(0.1, this.total)); this.u.k.value = k; this.u.on.value = ease(p.since / 0.2); if (p.left > 0.16) this.y = damp(this.y, 4.5 - 0.3 * k + 0.03 * Math.sin(t * 50) * k + 0.25 * ease((0.34 - p.left) / 0.15), 7, dt); else this.y = 4.3 * (clamp01(p.left / 0.16) ** 0.6); }
    else if (p.act === 'down') { this.y = 0.02 + 0.10 * Math.exp(-p.since * 14) * Math.abs(Math.sin(p.since * 40)); this.u.on.value = damp(this.u.on.value, 0, 14, dt); } else { this.y = Math.min(9, this.y + dt * (this.y < 1 ? 7 : 14) * Math.min(1, 0.2 + p.since / PISTON.rise)); this.u.on.value = damp(this.u.on.value, 0, 14, dt); }
    head.position.y = this.y; rod.position.y = this.y + 0.9 * SIZE; box.position.y = Math.max(5.6, this.y + 1.6); this.sign.visible = this.u.on.value > 0.01; for (const o of this.parts) o.visible = this.y < 8.5;
  }
}
