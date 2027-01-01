/**
 * The shapes of his fire, in the look of the road (src/pod/art/fire-look.ts): flat sheets one behind another, on them big curled tongues; no walk through a volume, so they cost next to nothing.
 *   Skim    the wave he pushes before him over the bridge: low, as wide as the road, hot at the foot, dark at the tips.
 *   Ball    one round heart with tongues that stream away from where it flies; sent home it burns blue.
 * His breath is Breath in src/pod/art/fire-breath.ts: the road uses it too.
 *   Shine   the warm light all of them throw on the floor.
 */
import { BufferAttribute, BufferGeometry, Mesh, PlaneGeometry, Vector3, type IUniform } from 'three';
import { clamp } from '../../comun/fx/glsl.ts';
import { OUT, paint, sheets } from '../../pod/art/things-fire.ts';

const v = <T,>(value: T): IUniform<T> => ({ value });
export class Skim {
  private readonly u = { time: v(0), at: v(0), k: v(0) };
  readonly mesh = paint(sheets(4, 24, 4), this.u, `uniform float at; varying vec3 P; varying float S;
    void main() { S = position.z; float y = position.y * 1.62; P = vec3(position.x * 4.15, y, at - .25 + .30 * S + .16 * sin(position.x * 5. + S * 2.1) + .22 * y * y); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`, `
    uniform float time, k; varying vec3 P; varying float S;
    void main() {
      float x = P.x, y = P.y, q = S * .371 + .13, side = smoothstep(4.05, 3.35, abs(x)), swell = texture2D(licks, vec2(x * .09 + time * .10 + q, q)).a;
      float H = (S < .5 ? .56 : S < 1.5 ? .98 : S < 2.5 ? 1.34 : 1.56) * (.74 + .52 * swell) * side * k, e = y / max(H, .02), f = crest(x * .98 + S * .37, e, time * (1.1 - .1 * S), q);
      float foot = .16 * texture2D(licks, vec2(x * .30 + S * .3, time * .3 + q)).r, a = smoothstep(.0, .16, y - foot + .05) * (1. - smoothstep(.97, 1.25, e)) * smoothstep(.6, 1.5, distance(cameraPosition, P)), h = max(warmth(e, f * 1.5) - .085 * S + .05, .34 - .11 * S), air = .8 * k;${OUT}`);
  /** z of its foot, and how much of it there is, 0..1. */
  set(z: number, k: number, t: number) { const u = this.u; u.time.value = t % 600; u.at.value = z; u.k.value = k; this.mesh.visible = k > 0.01; }
  off() { this.mesh.visible = false; }
}

/** From fire to the blue of the shield. */
const ICE = `vec3 iced(vec3 c, float ice) { return mix(c, mix(vec3(.01, .13, .72), vec3(.72, 1., 1.), smoothstep(.06, .72, dot(c, vec3(.35, .5, .15)))), ice); }`;
export class Ball {
  private readonly u = { time: v(0), at: v(new Vector3()), tail: v(new Vector3()), rad: v(0.5), ice: v(0) };
  readonly mesh = paint(new PlaneGeometry(2, 2), this.u, `uniform vec3 at, tail; uniform float rad; varying vec2 q; varying float L;
    void main() { vec4 m = viewMatrix * vec4(at, 1.); vec3 d = (viewMatrix * vec4(tail, 0.)).xyz; L = length(d.xy) / rad; vec2 w = d.xy / max(length(d.xy), .001); L = max(L, .6);
      q = vec2(position.x * 2.1, mix(-2., L + 1.6, position.y * .5 + .5)); m.xy += (w * q.y + vec2(w.y, -w.x) * q.x) * rad; m.z += rad; gl_Position = projectionMatrix * m; }`, `
    uniform float time, ice; varying vec2 q; varying float L; ${ICE}
    vec4 coat(float size, float t, float seed, float warm) { float up = q.y > 0. ? q.y / ((L + 1.1) * size) : -q.y / (1.14 * size), wide = q.y > 0. ? mix(1.18, .34, clamp(up, 0., 1.)) : 1.18, e = length(vec2(q.x / (wide * size), up)) * .94;
      float f = tongues(e, vec2(q.x * 1.05, q.y * .8), t * 2.1, seed); return vec4(burn(clamp(warmth(e, f) + warm, 0., 1.)), smoothstep(0., fwidth(f) * 1.3 + .02, f) * (1. - smoothstep(.97, 1.15, e))); }
    void main() {
      vec4 b = coat(1.22, time * .8, .37, -.12), c = coat(.92, time, .11, .10); vec3 col = mix(b.rgb, c.rgb, c.a); float a = max(b.a, c.a), r = length(vec2(q.x, max(0., abs(q.y) - .2))), glow = exp(-r * 1.5) * smoothstep(2.1, 1.1, r) * (1. - a); if (a + glow < .004) discard;
      // its heart: round, nearly white
      col = mix(col, burn(1.), smoothstep(.74, .46, length(q) + .10 * sin(atan(q.y, q.x) * 3. + time * 11.))); gl_FragColor = vec4(linearToOutputTexel(vec4(iced(col, ice), 1.)).rgb * a + mix(vec3(1., .40, .08), vec3(.10, .55, 1.), ice) * glow * .7, a + glow * .1); }`);
  constructor() { this.mesh.renderOrder = 6; }
  /** way: unit length, where it flies; long: of the tail. */
  set(at: Vector3, way: Vector3, rad: number, long: number, cool: boolean, t: number) { const u = this.u; u.time.value = t % 600; u.at.value.copy(at); u.tail.value.copy(way).multiplyScalar(-long); u.tail.value.y += rad * 0.5; u.rad.value = rad; u.ice.value = cool ? 1 : 0; this.mesh.visible = true; }
  off() { this.mesh.visible = false; }
}

export class Shine {
  private readonly u = { at: v(new Vector3()), size: v(new Vector3(1, 1, 1)) };
  readonly mesh = (() => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = paint(g, this.u, `uniform vec3 at, size; varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(at.x + q.x * size.x, .05, at.z + q.y * size.y, 1.); }`, `uniform vec3 size; varying vec2 q; void main() { float k = max(0., 1. - abs(q.y)), a = k * k * smoothstep(1., .72, abs(q.x)) * size.z; if (a < .004) discard; gl_FragColor = vec4(mix(vec3(1., .34, .05), vec3(1., .66, .24), k * k) * a, a * .25); }`); m.renderOrder = 3; return m; })();
  /** Half width, half depth, strength 0..1. */
  set(x: number, z: number, wide: number, deep: number, power: number) { this.u.at.value.set(x, 0, z); this.u.size.value.set(wide, deep, clamp(power)); this.mesh.visible = power > 0.01; }
  off() { this.mesh.visible = false; }
}
