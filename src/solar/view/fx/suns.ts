/** Suns that fly (the meteors of the rain, the three small ones) and the cloak of fire he wears when he dives. */
import { Vector3, type IUniform } from 'three';
import { Volume } from './fire.ts';

const v = <T,>(value: T): IUniform<T> => ({ value });
export class Sun {
  private readonly u = { at: v(new Vector3()), way: v(new Vector3(0, -1, 0)), rad: v(0.5), reach: v(5), time: v(0), cool: v(0) }; private readonly mid = new Vector3();
  readonly volume = new Volume(this.u, { steps: 44, thick: 6.5, smoke: 1.2, rim: 0.1, tint: 'both', near: 0.05, far: 0.6, order: 6, field: `uniform vec3 at, way; uniform float rad, reach, time;
    void field(vec3 p, out float f, out float h) {
      vec3 e = (p - at) / rad; float x = -dot(e, way), all = reach / rad; vec3 o = e + way * x; float r = length(o), d = length(e); h = 0.; if (d > 2.2 && (x < 0. || r > 2.4 * (1. - x / all) + .7 || x > all + .4)) { f = -max(.3, min(d - 2., x < 0. ? d : max(r - 2.4 * max(0., 1. - x / all) - .5, x - all))) * rad; return; }
      // the ball boils; behind it the tail, torn and turning
      float turn = x * .5 - time * 6., cs = cos(turn), sn = sin(turn); vec3 a1 = normalize(cross(way, vec3(.3, .9, .2))), b1 = cross(way, a1); vec2 z = vec2(dot(o, a1), dot(o, b1)); z = vec2(z.x * cs - z.y * sn, z.x * sn + z.y * cs);
      float m = texture(lumps, vec3(z * .22, x * .10 + time * 2.6)).r, n = texture(lumps, vec3(z * .42, x * .16 + time * 3.6)).g, ball = 1. + .16 * (n - .5) - d, k = clamp(x / all, 0., 1.), w = 1.25 * pow(1. - k, .85) * smoothstep(-1.2, .4, x), tail = w * (.62 + 1.25 * (m - .28) + .6 * (n - .5)) - r - .12 * k;
      f = max(ball, tail) * rad; h = max(clamp(.98 - .80 * k - .42 * r / max(w, .1) + .9 * (n - .5), 0., .92), smoothstep(-.05, .35, ball + .5 * (n - .5)));
    }` });
  /** way: unit length, where it flies; rad: of the ball; long: of the tail; cool: the hero has sent it back. */
  set(at: Vector3, way: Vector3, rad: number, long: number, cool: boolean, t: number) {
    const u = this.u, m = this.volume.mesh; m.visible = true; u.at.value.copy(at); u.way.value.copy(way); u.rad.value = rad; u.reach.value = long; u.cool.value = cool ? 1 : 0; u.time.value = t;
    const h = Math.hypot(way.x, way.z), ax = h > 1e-3 ? way.x / h : 1, az = h > 1e-3 ? way.z / h : 0, R = rad * 1.9, L = h * long + R * 2, H = Math.abs(way.y) * long + R * 2; this.mid.copy(at).addScaledVector(way, -long / 2); this.volume.box(this.mid, ax, az, L, H, R * 2);
  }
  off() { this.volume.mesh.visible = false; }
}
/** A shell of fire round his body: from his nose on single tongues run back over him, closer and closer, behind him they are one long torn tail. His face stays free. */
export class Cloak {
  private readonly u = { at: v(new Vector3()), way: v(new Vector3(0, 0, 1)), power: v(0), time: v(0), reach: v(8), nose: v(4) }; private readonly mid = new Vector3();
  readonly volume = new Volume(this.u, { steps: 56, thick: 3.2, smoke: 0.9, rim: 0.16, near: 0.11, far: 0.6, order: 6, field: `uniform vec3 at, way; uniform float power, time, reach, nose;
    void field(vec3 p, out float f, out float h) {
      vec3 e = p - at; float x = -dot(e, way); vec3 o = e + way * x; float r = length(o); h = 0.; if (x < -nose - .4 || x > reach + .5 || r > 4.6) { f = -max(.4, max(r - 4.2, max(-nose - x, x - reach))); return; }
      float k = clamp(x / reach, 0., 1.), in01 = clamp((x + nose) / nose, 0., 1.), R = mix(.9, 3.05, pow(in01, .6)) * pow(1. - k, .6), core = smoothstep(2.5, 4.5, x), run = x - time * 24.;
      vec3 d = o / max(r, .1); vec3 q = d * .62 + way * run * .055; float m = texture(lumps, q).r, n = texture(lumps, d * 1.05 + o * .12 + way * (run * .10 + .4)).g, l = m + .35 * (n - .5);
      float shell = mix(.36 + .5 * k - abs(r - R - .5 * (n - .5)), R * (.75 + .8 * (m - .3)) - r, core), torn = (l - mix(.66, .30, smoothstep(.15, 1.2, in01 + k * 3.))) * 2.4;
      f = min(shell, torn) * .75 - .6 * (1. - power) - .4 * smoothstep(.75, 1., k); h = clamp(.16 + .24 * clamp(torn, 0., 1.) + .24 * smoothstep(1., -2.5, x) + 1.2 * (n - .5) - .16 * k + .45 * core * smoothstep(1.4, .2, r) * (1. - k), 0., 1.);
    }` });
  /** at: middle of his body; nose: how far before it his face is; long: behind it. */
  set(on: boolean, at: Vector3, way: Vector3, nose: number, power: number, long: number, t: number) {
    const u = this.u, m = this.volume.mesh; m.visible = on && power > 0.03; if (!m.visible) return; u.at.value.copy(at); u.way.value.copy(way); u.nose.value = nose; u.power.value = power; u.time.value = t; u.reach.value = long;
    const h = Math.hypot(way.x, way.z), ax = h > 1e-3 ? way.x / h : 0, az = h > 1e-3 ? way.z / h : 1, all = long + nose + 0.6; this.mid.copy(at).addScaledVector(way, nose + 0.4 - all / 2); const H = Math.abs(way.y) * all + h * 7.6, y0 = Math.max(0, this.mid.y - H / 2), y1 = this.mid.y + H / 2; this.mid.y = (y0 + y1) / 2; this.volume.box(this.mid, ax, az, h * all + Math.abs(way.y) * 7.6, Math.max(0.1, y1 - y0), 7.6);
  }
}
