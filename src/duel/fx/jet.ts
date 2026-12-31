/**
 * The jet: from the mouth, pinched and white, down to the hero's chest. Two amber ribbons turn about each other in a torn vermilion sleeve; everything in it runs along the axis.
 * What stands in its way bends it, as water is bent by a stone: every point is first carried back to where it would be had nothing stood there. Before the shield the stone is large and only the two sides and the floor let it through; without a shield it is just the hero, and the fire goes over him and on along the floor.
 */
import { Vector2, Vector3, type IUniform } from 'three';
import { clamp, damp } from '../../comun/fx/glsl.ts';
import { Volume } from './march.ts';

/** Of the fire inside the jet, units a second; radius of the pocket behind the shield, how far its middle is behind the shield; how far the fire goes on behind the hero. */
export const JET = { flow: 15, pocket: 1.22, past: 3.2 } as const;
const v = <T,>(value: T): IUniform<T> => ({ value });
/** Where the axis is, and how anything in its way pushes the fire aside. Shared with the embers. */
export const WAY = `
  uniform vec3 mouth, stone; uniform vec2 dir; uniform float len, drop, time, front, tail, held, size, heatUp, leak;
  float axis(float x) { float y = mouth.y - drop * x, past = max(x - len + .5, 0.), e = y - .20 - .95 * exp(-past * 3.4); float low = .30 + .5 * (e + sqrt(e * e + .05)); return mix(mix(y, max(low - .25 * smoothstep(0., .8, past), .22), smoothstep(-.9, .2, x - len)), y, held); }
  float wide(float x) { float k = clamp(x / len, 0., 1.6); return .17 + .56 * pow(k, .8); }`;
export class Jet {
  readonly u = { mouth: v(new Vector3()), stone: v(new Vector3()), dir: v(new Vector2(0, 1)), len: v(6), drop: v(0.3), time: v(0), front: v(0), tail: v(-1), held: v(0), size: v(0.5), heatUp: v(0), leak: v(0) };
  readonly volume = new Volume(this.u, { steps: 64, thick: 5.2, smoke: 1.7, rim: 0.13, near: 0.06, far: 0.6, order: 6, pull: true, field: `${WAY}
    float pull(vec3 p) { return 1.2 * smoothstep(2.8, .8, distance(p, mouth)); }
    /** One of the two arms the shield splits the jet into: round the ball, then off along the tangent, backwards and out. */
    void arm(vec3 e, float al, float sd, out float f, out float h) {
      float S = size, C = S + .20, B = 1.42, right = sd < 0. ? -1. : 1.; sd = abs(sd); float ang = atan(sd, -al), s, off; vec2 T = vec2(sin(B), -cos(B)), N = vec2(-cos(B), sin(B)), rel = vec2(al, sd) - N * C; float t = dot(rel, T);      // (along, sideways)
      if (ang < B && t < .2) { s = ang * C; off = length(vec2(al, sd)) - C; } else { t = max(t, 0.); s = B * C + t; off = dot(rel, N) - .10 * t * t; }
      float full = 1. - .45 * heatUp, end = 3.3 * full + .25 * sin(time * 9. + right * 2.), k = clamp(s / end, 0., 1.2), body = smoothstep(0., .7, s) * sqrt(max(0., 1. - k * k)) * smoothstep(tail - .2, tail + 1.6, len - 1. + s) * smoothstep(0., 1., front - len + 1. - s); if (body < .02) { f = -.2; h = 0.; return; }
      float y = e.y - (.36 - .42 * smoothstep(.2, 2.6, s) + .06 * sin(s * 3.4 - time * 13. + right)); vec2 w = vec2(.27 + .13 * k, .40 + .10 * k) * body, o = vec2(off - .02, y) / w; float r = length(o), least = min(w.x, w.y); if (r > 2.6) { f = -max(.16, (r - 2.1) * least * .8); h = 0.; return; }
      float run = s - time * 10.5; vec2 n = texture(lumps, vec3(off * .7 + right * .21, y * .62, (run + r * .75) * .17)).rg; float m = texture(lumps, vec3(off * 1.1, y * 1.05 + right * .3, (run + r * .7) * .27)).g;
      f = (.50 + 1.7 * (n.r - .22) * smoothstep(0., 1., s) + 1.15 * (m - .5) * smoothstep(.2, 1.4, s) - r + .35) * least; float mid = smoothstep(1.05, .1, r);
      h = clamp(.12 + .56 * mid + 1.0 * (n.g - .5) + .5 * smoothstep(2., .1, s) - .16 * k, 0., mix(.95, .62, smoothstep(.6, 1.9, s))); }
    /** What pours down before the shield and runs out over the floor. */
    void pour(vec3 p, vec3 e, float al, float sd, out float f, out float h) {
      vec2 c = vec2(al + size * .92, sd); float rd = length(c * vec2(1., .72)), most = 1.75 * (1. - .4 * heatUp) * smoothstep(-.9, .9, front - len) * smoothstep(len + 2., len, tail); h = 0.; if (rd > most + .3 || p.y > 1.1) { f = -max(.18, max(rd - most, p.y - .9)); return; }
      vec2 o = c / max(rd, .25); float run = rd - time * 5.5, k = rd / most; float n = texture(lumps, vec3(o * .34, run * .19 + p.y * .28)).r, m = texture(lumps, vec3(c.y * .34, p.y * .42 - time * .9, c.x * .34 - run * .1)).g;
      float high = (.10 + 1.25 * max(n - .30, 0.) + .42 * (m - .4)) * smoothstep(1.02, .5, k) * smoothstep(-.1, .35, k); f = min((high - p.y) * .6 - .2 * smoothstep(.14, .02, high), length(e) - size); if (length(e) < size) f = -.2; h = clamp(.66 - .42 * k + .75 * (m - .5) + .30 * (1. - p.y / max(high, .05)) - .1, 0., .8); }
    void field(vec3 p, out float f, out float h) {
      vec3 A = vec3(dir.x, 0., dir.y), e = p - stone; float a = dot(e, A), S = size, sd = e.x * dir.y - e.z * dir.x; h = 0.; vec3 q = p - mouth; float open = 1. - held, gap = 9.;
      if (held < .5) {                                                                                      // nothing but the hero in the way: the fire goes round him as water round a stone
        vec3 s = e - a * A, s1 = s * vec3(1., .5, 1.); float rs = length(s1), rr = a < 0. ? sqrt(a * a + rs * rs) : rs, c = S / max(rr, .001), c3 = c * c * c; if (c3 >= 1.) { f = -max(.2, S - rr); return; } q = stone + A * (a < 0. ? a * (1. + .5 * c3) : a) + s * mix(1., sqrt(1. - c3), .8) - mouth;
      } else gap = length(e) - S; float close1 = held < .5 ? smoothstep(4. * S, 1.5 * S, length(e * vec3(1., .5, 1.))) : 0.;
      float x = dot(q.xz, dir), y = q.y + mouth.y - axis(x), l = q.x * dir.y - q.z * dir.x, w = wide(x); f = -1.; bool main1 = x > -.2 && (held < .5 || a < 0. && gap > 0.);
      if (x < -.2) f = min(x, -.05);
      if (main1) {
        float after = clamp((x - len) / ${JET.past.toFixed(1)}, 0., 1.), flat1 = smoothstep(-.4, .9, x - len) * open; w *= (1. - after * after * .75) * (1. + held * .30 * exp(-gap * 3.5));
        vec2 o = vec2(l / (1. + 1.3 * flat1), y * (1. + 1.0 * flat1)); float r = length(o);
        // the running front is a blunt, rolling head; the end of the fire a tail that thins out
        float ahead = front - x, back = x - tail; w *= sqrt(clamp(ahead / .9, 0., 1.)) * (1. + .30 * smoothstep(1.5, .5, ahead) * smoothstep(0., .5, ahead) * (1. - smoothstep(len * .9, len * 1.05, front))) * smoothstep(-.05, 1.7, back);
        if (r > w * 1.75 + .30) f = w * 1.45 + .1 - r;
        else {
          float run = x - time * ${JET.flow.toFixed(1)}, turn = x * 1.15 - time * 7., cs = cos(turn), sn = sin(turn); vec2 z = vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
          vec2 n = texture(lumps, vec3(o * .46, (run + r * 1.3) * .14)).rg; float m = texture(lumps, vec3(z * .66, (run + r * .8) * .20 + .37)).g;
          float edge = w * (.62 + 1.05 * (n.r - .18) * smoothstep(.0, .5, x)) + .42 * w * (m - .5) + flat1 * w * (1.0 * (n.g - .5) + 1.1 * (texture(lumps, vec3(o * .75, run * .26)).r - .5)); f = edge - r - .2 * smoothstep(.22, .02, w); float k = clamp(r / max(w, .02), 0., 2.);
          // ribbons on opposite sides of the axis, turning
          float rib = min(length(z - vec2(w * .50, 0.)), length(z + vec2(w * .50, 0.))) / max(w * .36, .02), band = smoothstep(1.1, .45, rib + .7 * (m - .5));
          float white = mix(.11, .22, smoothstep(0., .5, x / len)) * (1. + .7 * held * exp(-gap * 2.6)), reach = held > .5 ? 1. : smoothstep(1.05, .35, x / len + .6 * (n.g - .5)), core = smoothstep(1.25, .55, r / white + 1.3 * (m - .5) * smoothstep(0., 1.5, x)) * reach;
          core = max(core, .75 * smoothstep(.75, .1, ahead) * smoothstep(1., .3, k) * (1. - smoothstep(len, len * 1.2, front)));      // the front itself is hot
          float root = smoothstep(3.4, .3, x); h = clamp(-.04 + .26 * smoothstep(1., .2, k) + .66 * band + .6 * (n.g - .5) + .62 * root + .10 * held + .16 * flat1 - .12 * after, 0., mix(.80, .97, smoothstep(.55, 1., root) * smoothstep(1., .5, k))); h = max(h, core); f = min(f, gap); }
      }
      if (f < 0.) f *= 1. - .55 * close1;
      if (held >= .5) { if (gap < 0. && a < .2) { f = -max(.2, -gap); return; } float f2, h2; arm(e, a, sd, f2, h2); if (f2 > f) { f = f2; h = h2; } else if (f2 > 0.) h = max(h, h2); pour(p, e, a, sd, f2, h2); if (f2 > f) { f = f2; h = h2; } }
    }` });
  private readonly mid = new Vector3(); private solid = 0;
  /** from, to: mouth and the hero's chest; front, tail in units from the mouth; shield 0/1 wanted; guard: middle of the shield. */
  set(from: Vector3, to: Vector3, guard: Vector3, front: number, tail: number, shield: boolean, heat: number, t: number, dt: number, /** down on the floor before him: the hero is not in its way */ spit: boolean) {
    const n = this.u, dx = to.x - from.x, dz = to.z - from.z, len = Math.max(1.5, Math.hypot(dx, dz)), d = n.dir.value.set(dx / len, dz / len); this.solid = damp(this.solid, shield ? 1 : 0, 26, dt); if (this.solid < 0.003) this.solid = 0; if (this.solid > 0.997) this.solid = 1; const k = this.solid;
    n.mouth.value.copy(from); n.len.value = len; n.drop.value = (from.y - to.y) / len; n.time.value = t; n.front.value = front; n.tail.value = tail; n.held.value = k; n.heatUp.value = heat;
    // the stone: the hero himself, or the ball of which the shield is the front
    n.size.value = 0.36 + (JET.pocket - 0.36) * k; n.stone.value.set(to.x + (guard.x - to.x) * k, 0.75 + 0.3 * k, to.z + (guard.z + JET.pocket - to.z) * k); if (spit) { n.size.value = 0.05; n.stone.value.set(to.x, -5, to.z); n.held.value = 0; }
    const end = Math.min(front, len + JET.past) + 0.3, begin = clamp(tail - 0.2, -0.3, end), L = end - begin, half = front < len - 1.5 ? 1.3 : 2.5, top = Math.max(from.y + 0.6, 2.6); this.mid.set(from.x + d.x * (begin + L / 2), top / 2, from.z + d.y * (begin + L / 2)); this.volume.box(this.mid, d.x, d.y, L, top, half * 2);
    this.volume.mesh.visible = front > 0.02 && begin < end - 0.02;
  }
  snap() { this.solid = 0; this.volume.mesh.visible = false; }
}
