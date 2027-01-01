/**
 * A breath that breaks on the hero, in the look of fire-look.ts: the stream from a mouth, and the two wings into which it parts on the ball of the shield (or, small, on the hero alone). Flat sheets, no walk through a volume.
 * Used by the fight with the dragon (src/zori/art/fire.ts) and by the wave of the road where it meets the shield (src/pod/view/fx/blaze.ts).
 */
import { Vector3, type IUniform } from 'three';
import { damp } from '../../comun/fx/glsl.ts';
import { OUT, paint, sheets } from './things-fire.ts';

const v = <T,>(value: T): IUniform<T> => ({ value });
/** Radius of the pocket behind the shield / round the hero alone; how long the wings are. */
const POCKET = 1.3, BARE = 0.62, WING = 5.4;
export class Breath {
  private readonly u = { time: v(0), mouth: v(new Vector3()), goal: v(new Vector3()), stone: v(new Vector3()), len: v(6), front: v(0), tail: v(-1), held: v(0), size: v(1) };
  /** S 0..2: the stream, a ribbon that always shows its flat side. */
  readonly stream = paint(sheets(3, 8, 28), this.u, `uniform vec3 mouth, goal; uniform float len, front, tail; varying vec2 q; varying float S, W;
    void main() { S = position.z; float x = mix(max(tail - .4, 0.), max(.05, min(front + .5, len)), position.y), k = x / len; vec3 way = (goal - mouth) / len; W = (.26 + 1.0 * pow(k, .8)) * (S < .5 ? .62 : S < 1.5 ? 1. : 1.28);
      vec4 m = viewMatrix * vec4(mouth + way * x + vec3(0., .12 * sin(x * .9 - S), 0.), 1.); vec3 d = (viewMatrix * vec4(way, 0.)).xyz; vec2 s = normalize(d.xy * -m.z + m.xy * d.z + vec2(0., -1e-4)); q = vec2(position.x * 1.25, x); m.z += 1.1 * smoothstep(3.5, .8, x) - .12 * S; m.xy += vec2(-s.y, s.x) * q.x * W; gl_Position = projectionMatrix * m; }`, `
    uniform float time, len, front, tail; varying vec2 q; varying float S, W;
    void main() { float x = q.y, n = S * .37 + .21, ahead = front - x, back = x - tail, e = abs(q.x); e = length(vec2(e, max(0., 1. - ahead / 1.3) * step(front, len))); e = max(e, 1.25 * smoothstep(1.8, 0., back)); e = mix(e, e * .8, smoothstep(2.5, .3, x));
      float f = tongues(e * .92, vec2(q.x * W * 1.1, x * .34), time * (3.1 - .4 * S), n), a = (1. - smoothstep(.98, 1.2, e)) * smoothstep(0., .5, x) * smoothstep(.6, 1.6, 20.), h = warmth(e, f) - .13 * S + .16 * smoothstep(4., .5, x) + .04, air = .7;${OUT}`);
  /** The wings; x < 0: the left one. */
  readonly wings = paint(sheets(3, 44, 6), this.u, `uniform vec3 stone, goal, mouth; uniform float size; varying vec3 P; varying float S, run, hand;
    void main() { S = position.z; hand = position.x < 0. ? -1. : 1.; run = abs(position.x) * ${WING.toFixed(1)}; const float B = 1.22; float C = size + .16 + .26 * S, t = max(0., run - C * B), g = min(run / C, B); vec2 A = normalize(goal.xz - mouth.xz), N = vec2(sin(g), -cos(g)), T = vec2(cos(g), sin(g)), o = N * C + T * t + vec2(1., -.3) * (.15 * t * t - .012 * t * t * t);
      P = vec3(stone.x + A.x * o.y + A.y * o.x * hand, position.y * 2.9, stone.z + A.y * o.y - A.x * o.x * hand); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`, `
    uniform vec3 stone; uniform float time, len, front, tail, held, size; varying vec3 P; varying float S, run, hand;
    void main() { float s = run, y = P.y, n = S * .371 + (hand < 0. ? .53 : .07), swell = texture2D(licks, vec2(s * .10 - time * .34 + n, n)).a, end = ${WING.toFixed(1)} - .5 + .4 * sin(y * 3. - time * 8. + S * 2.);
      float up = (mix(1.05, 1.75, held) + .55 * swell - .10 * S * held) * mix(1., .62 + .55 * swell, smoothstep(1., 4., s)) + .18 * S, mid = mix(.95, .42, smoothstep(.2, 2.6, s)) * mix(.7, 1., held), e = y > mid ? (y - mid) / (up - mid) : .55 * (mid - y) / mid;
      e = max(e, 1.2 * smoothstep(end - 1.8, end, s)); e = max(e, 1.2 * smoothstep(1.5, -.2, front - len + 1.1 - s - .35 * sin(y * 4. + S * 2.))); e = max(e, 1.2 * smoothstep(1.8, -.2, len - 1. + s - tail));
      float f = crest((s - y * .6) * .85 - time * (7. - .8 * S), e, time * 1.2, n) - .05 * smoothstep(.45, .9, e) - .12 * smoothstep(end - 2.4, end - .4, s), foot = .30 * texture2D(licks, vec2(s * .24 - time * .4 + n, time * .2)).r, a = smoothstep(0., .22, y - foot + .04) * (1. - smoothstep(.97, 1.2, e)) * smoothstep(.8, 2.2, distance(cameraPosition, P)) * smoothstep(-5.2, -3.4, P.z - stone.z);
      float h = warmth(e, f * 1.5) - .09 * S - .02 * s + .22 * exp(-s * .9), air = .75;${OUT}`);
  private solid = 0;
  /** From the mouth to the hero, `len` units; front, tail: how far its head and its end have come. */
  set(mouth: Vector3, hero: Vector3, len: number, front: number, tail: number, shield: boolean, t: number, dt: number) {
    const u = this.u, k = this.solid = damp(this.solid, shield ? 1 : 0, 30, dt); u.time.value = t % 600; u.mouth.value.copy(mouth); u.goal.value.set(hero.x, 1.15, hero.z); u.stone.value.set(hero.x, 0, hero.z + 0.15 * k); u.held.value = k; u.size.value = BARE + (POCKET - BARE) * k; u.len.value = Math.max(1, len - u.size.value * 0.7); u.front.value = front; u.tail.value = tail;
    this.stream.visible = tail < len; this.wings.visible = front > len - 1;
  }
  off() { this.solid = 0; this.stream.visible = this.wings.visible = false; }
}
