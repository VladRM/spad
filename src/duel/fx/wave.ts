/** The wave on the floor: a low crest from rail to rail, a little bowed, with a bright lip that curls over in front and broken tongues that lean with the run; behind it lines in the floor that cool from orange to dark. */
import { Mesh, PlaneGeometry, Vector3, type IUniform } from 'three';
import { HEAT, noise, Volume } from './march.ts';
import { over } from './parts.ts';

const v = <T,>(value: T): IUniform<T> => ({ value });
/** Half its width; how much its ends lag behind; height of the solid crest and of the tips. */
export const CREST = { half: 6.6, bow: 0.028, low: 0.44, high: 0.86 } as const;
export class Wave {
  id = -1; private readonly u = { time: v(0), z0: v(0), x0: v(0), wide: v(0), power: v(0) }; private readonly mid = new Vector3();
  readonly volume = new Volume(this.u, { steps: 56, thick: 6.5, smoke: 1.5, rim: 0.1, near: 0.05, far: 0.6, order: 6, field: `uniform float time, z0, x0, wide, power;
    void field(vec3 p, out float f, out float h) {
      float x = p.x - x0, z = p.z - z0 + ${CREST.bow} * x * x, y = p.y, end = smoothstep(wide * ${CREST.half}, wide * ${CREST.half} - 1.1, abs(x)) * power; h = 0.; if (z > .75 || z < -1.9 || end < .02) { f = -max(.2, max(z - .6, -1.8 - z)); return; }
      float big = texture(lumps, vec3(x * .16, time * .35, .3)).r, lick = texture(lumps, vec3(x * .42 + time * .15, y * .30 - time * 1.05, z * .30 - time * .5)).r, fine = texture(lumps, vec3(x * .62, y * .6 - time * 1.7, z * .6 + time * .6)).g;
      float H = (${CREST.low} * (.62 + .8 * big) + .10) * end, tip = H + 1.35 * max(lick - .42, 0.) * end + .10 * (fine - .5), k = clamp(y / max(H, .05), 0., 1.8);
      float lip = .34 * k * k * smoothstep(1.7, .9, k) + .05 * (fine - .5) + .24 * (lick - .5) * smoothstep(.9, .0, k), under = .34 * smoothstep(.55, .0, abs(k - .40)), face = lip - under + .10, rear = mix(1.55, .22, smoothstep(0., .85, k)) * (.55 + .9 * lick);      // the hollow under the lip, the long low back
      f = min(min(face - z, z + rear), tip - y) * .72 - .15 * (1. - end); float ahead = face - z;
      h = clamp(.66 * smoothstep(.20, .0, ahead) * smoothstep(.45, .95, k) + .46 - .40 * ahead + .42 * (fine - .5) - .28 * smoothstep(1., 1.6, k) - .34 * smoothstep(.75, .1, k) * smoothstep(.45, .0, ahead), 0., 1.); }` });
  private readonly w = { time: v(0), z0: v(0), x0: v(0), wide: v(0), power: v(0), back: v(3), lumps: noise() };
  readonly wake: Mesh;
  constructor() {
    this.wake = new Mesh(new PlaneGeometry(1, 1), over(this.w, 'varying vec3 w; void main() { vec4 m = modelMatrix * vec4(position, 1.); w = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }', `precision highp sampler3D; ${HEAT} uniform sampler3D lumps; uniform float time, z0, x0, wide, power, back; varying vec3 w;
      void main() {
        float x = w.x - x0, d = z0 - ${CREST.bow} * x * x - w.z; if (d < -.9 || d > back) discard; float end = smoothstep(wide * ${CREST.half}, wide * ${CREST.half} - 1.4, abs(x)) * power, k = clamp(d / back, 0., 1.), n = texture(lumps, vec3(w.x * .22, w.z * .10, .15)).g, m = texture(lumps, vec3(w.x * .5, w.z * .22, .6)).r;
        float line = smoothstep(.10 * (1. - k) + .015, .0, abs(n - .5)) + .7 * smoothstep(.07 * (1. - k), .0, abs(m - .5)), soot = .42 * (1. - k) * smoothstep(-.1, .5, d), hot = line * smoothstep(1., .1, k) * smoothstep(-.1, .3, d); vec3 c = mix(lin(.16, .07, .08), fire(.62 * (1. - k) + .1), clamp(hot / max(.001, hot + soot * (1. - hot)), 0., 1.)); float a = (hot + soot * (1. - clamp(hot, 0., 1.))) * end;
        vec4 o = show(c, clamp(a, 0., 1.)); float gl = smoothstep(-.9, .0, d) * smoothstep(1.2, 0., d) * end; o.rgb += show(lin(1., .42, .08), .42 * gl * gl).rgb; gl_FragColor = o; }`)); this.wake.rotation.x = -Math.PI / 2; this.wake.renderOrder = 4; this.wake.frustumCulled = false; this.wake.visible = false;
  }
  /** z: its front; wide 0..1 how far it has spread; power: height and strength; back: length of the wake. */
  set(on: boolean, x: number, z: number, wide: number, power: number, back: number, t: number) {
    this.volume.mesh.visible = on && power > 0.03; this.wake.visible = on; if (!on) return; for (const u of [this.u, this.w]) { u.time.value = t; u.z0.value = z; u.x0.value = x; u.wide.value = wide; } this.u.power.value = power; this.w.power.value = Math.min(1, power * 1.6); this.w.back.value = Math.max(0.3, back);
    const half = CREST.half * wide + 0.2, lag = CREST.bow * half * half; this.volume.box(this.mid.set(x, 0.62, z - 0.55 - lag / 2), 1, 0, half * 2, 1.24, 2.7 + lag); this.wake.position.set(x, 0.035, z + 0.9 - (back + 0.9 + lag) / 2); this.wake.scale.set(half * 2, back + 0.9 + lag, 1);
  }
}
