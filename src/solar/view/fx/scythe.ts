/** The jet along the floor that turns like a hand of a clock: it falls out of his mouth, strikes the floor in front of him and runs out to the rail as a low crest, bent back by its own speed, with a bright lip in front. Its solid height is that of the rules (LOW_FIRE); only thin tongues reach a little above. */
import { Vector2, Vector3, type IUniform } from 'three';
import { LOW_FIRE } from '../../frame.ts';
import { Volume } from './fire.ts';

const v = <T,>(value: T): IUniform<T> => ({ value }); export const FROM = 2.9;
export class Scythe {
  private readonly u = { mouth: v(new Vector3()), foot: v(new Vector3()), dir: v(new Vector2()), way: v(1), from: v(3), far: v(10), time: v(0), power: v(0), front: v(0) }; private readonly mid = new Vector3();
  readonly volume = new Volume(this.u, { steps: 54, thick: 6, smoke: 1.4, rim: 0.1, near: 0.06, far: 0.55, order: 6, field: `uniform vec3 mouth, foot; uniform vec2 dir; uniform float way, from, far, time, power, front;
    void field(vec3 p, out float f, out float h) {
      vec3 e = p - foot; float x = dot(e.xz, dir), l = (e.x * dir.y - e.z * dir.x) * way; h = 0.; f = -.6;                       // x: outwards; l > 0: the side it runs to
      // the crest on the floor
      float s = x - from, end = smoothstep(-.4, .5, s) * smoothstep(0., 1.4, min(far, front) - x) * power;
      float bend = -.016 * max(s, 0.) * max(s, 0.), z = l - bend;
      if (end > .02 && z < .9 && z > -2.8) {
        float run = x - time * 19., big = texture(lumps, vec3(run * .075, z * .12, time * .2)).r, lick = texture(lumps, vec3(run * .16, p.y * .34 - time * .9, z * .30 + time * .8)).r, fine = texture(lumps, vec3(run * .27, p.y * .6 - time * 1.3, z * .55 + time)).g;
        float H = ${LOW_FIRE.toFixed(2)} * (.72 + .55 * big) * end, tip = H + 1.35 * max(lick - .44, 0.) * end + .08 * (fine - .5), k = clamp(p.y / max(H, .05), 0., 1.8), face = .30 * k * k * smoothstep(1.7, .9, k) + .06 * (fine - .5) + .22 * (lick - .5) - .06, rear = mix(1.9, .3, smoothstep(0., .9, k)) * (.35 + 1.3 * lick);
        f = min(min(face - z, z + rear), tip - p.y) * .72 - .12 * (1. - end); float ahead = face - z; h = clamp(.74 * smoothstep(.20, .0, ahead) * smoothstep(1.25, .5, k) + .40 - .26 * ahead + .85 * (fine - .5) + .4 * (lick - .5) - .26 * smoothstep(.9, 1.7, k), 0., 1.);
      } else f = -max(.12, min(.6, max(max(z - .7, -2.6 - z) * step(.02, end), .12)));
      f = max(f, -max(.10, p.y - .95));
      // from the mouth to the floor
      vec3 to = foot + vec3(dir.x, 0., dir.y) * (from + .5) + vec3(0., .15, 0.), ba = to - mouth; float L = length(ba), y = clamp(dot(p - mouth, ba) / (L * L), 0., 1.), reach = clamp(front / 3., 0., 1.); vec3 o = p - mouth - ba * y - vec3(0., .55 * sin(y * 3.1416), 0.); float r = length(o), w = (.24 + .50 * y) * smoothstep(reach + .05, reach - .15, y) * min(1., power * 1.5);
      if (r < w * 2. + .4) { float run = y * L - time * 19.; vec2 n = texture(lumps, vec3(o.xz * .55, (run + r) * .14)).rg; float m = texture(lumps, vec3(o.zy * .8, (run + r) * .24)).g, f2 = w * (.62 + 1.1 * (n.r - .2) + .5 * (m - .5)) - r - .1 * smoothstep(.15, .0, w); if (f2 > f) { f = f2; h = clamp(.90 - .75 * r / max(w, .02) + .6 * (n.g - .5) + .25 * (1. - y), 0., 1.); } } else f = max(f, w * 1.8 - r);
    }` });
  /** (x, z): his place; from: where it meets the floor; dir: of the jet; way +1/-1: it turns towards greater angles; far: end of it; front: how far it has shot out. */
  set(on: boolean, mouth: Vector3, x: number, z: number, dir: number, way: number, from: number, far: number, front: number, power: number, t: number) {
    const m = this.volume.mesh, u = this.u; m.visible = on && power > 0.02 && front > 0.05; if (!m.visible) return; const s = Math.sin(dir), c = Math.cos(dir); u.mouth.value.copy(mouth); u.foot.value.set(x, 0, z); u.dir.value.set(s, c); u.way.value = way; u.from.value = from; u.far.value = far; u.time.value = t; u.power.value = power; u.front.value = front;
    const mx = (mouth.x - x) * s + (mouth.z - z) * c, ml = Math.abs((mouth.x - x) * c - (mouth.z - z) * s), a = Math.min(mx, from) - 0.6, half = Math.max(2.9, ml + 0.7), top = mouth.y + 0.7; this.volume.box(this.mid.set(x + s * (a + far) / 2, top / 2, z + c * (a + far) / 2), s, c, far - a, top, half * 2);
  }
}
