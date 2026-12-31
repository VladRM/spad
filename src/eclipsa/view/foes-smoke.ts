/** The living smoke of the shadow, one draw call; where each puff is follows from the clock alone. IN: sucked into his jaws, with embers. CALL: flies from him to all sides. CROWN: turns above his head, before the rain. FUSE: the front of the darkness, a rolling wheel of smoke with embers torn off it. LEAVE: rises from his chest at the end and burns away in golden light. */
import { Mesh, Vector3 } from 'three';
import { light, u } from '../../comun/fx/glsl.ts';
import { many, quad, SHADOW } from './foes-lib.ts';

export const SMOKE = { in: 0, call: 1, crown: 2, leave: 3, fuse: 4 } as const;
const MOST = 72;
export class Smoke {
  readonly mesh: Mesh; readonly un = { time: u(0), at: u(new Vector3()), k: u(0), mode: u(0), go: u(0) };
  constructor() {
    const pool = many(quad(), MOST, { r: 4 }), a = pool.of.r; let h = 7; const next = () => (h = (h * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 20; i++) next(); for (let i = 0; i < MOST; i++) a.setXYZW(i, next(), next(), next(), i % 3 === 0 ? 1 : 0); pool.send(MOST);
    // r: chances; w = 1 an ember
    this.mesh = new Mesh(pool.g, light(this.un, `${SHADOW}
      attribute vec4 r; uniform vec3 at; uniform float time, k, mode, go; varying vec2 q; varying float a1, ember, seed, burn;
      void main() {
        float a = r.x * TAU, far = 2.6 + 3.4 * r.y, x, size; vec3 p, v; ember = r.w; seed = r.z * 40.; burn = 0.; q = position.xy;
        if (mode < .5) { x = fract(r.z * 7. + time * (.75 + .5 * r.y)); float w = (1. - x) * (1. - x * .3), t = a + 2.4 * x * x; p = vec3(cos(t) * far * 1.15, sin(t) * far * .8, 1. + 2.5 * r.y) * w; v = vec3(-cos(t + .5), -sin(t + .5), 0.); a1 = smoothstep(0., .25, x) * smoothstep(1., .9, x); size = mix(.95, .22, x) * (.6 + .6 * r.y); }
        else if (mode < 1.5) { x = fract(r.z * 7. + time * .9); float w = 1. - (1. - x) * (1. - x); p = vec3(cos(a) * 9. * w, sin(a) * 5. * w + 1.5 * x, 2. * r.y); v = vec3(cos(a), sin(a), 0.); a1 = smoothstep(0., .15, x) * (1. - x); size = (.3 + 1.1 * x) * (.6 + .6 * r.y); }
        else if (mode < 2.5) { x = fract(r.z * 7. + time * .5); float t = a + time * 3.2; p = vec3(cos(t) * (1.2 + 2.2 * r.y), 1.9 + .8 * r.z + sin(t) * .55, sin(t) * 1.2); v = vec3(-sin(t), .2 * cos(t), 0.); a1 = smoothstep(0., .3, x) * smoothstep(1., .7, x); size = .75 * (.6 + .7 * r.y); }
        else if (mode > 3.5) { x = fract(r.z * 7. + time * 1.5); float t = a - time * 5. * (.6 + .8 * r.y), w = .5 + 2.3 * r.y; p = vec3(cos(t) * w * 1.1, sin(t) * w, .8 + 2.4 * r.x); v = vec3(sin(t), -cos(t), 0.); if (ember > .5) p *= 1. + .9 * x; a1 = smoothstep(0., .2, x) * smoothstep(1., .55, x); size = (.8 + .9 * x) * (.7 + .6 * r.y); }
        else { x = clamp((go - r.z * .35) / .65, 0., 1.); float w = 1. - (1. - x) * (1. - x), t = a + x * 1.6; p = vec3(sign(cos(t)) * pow(abs(cos(t)), .45) * (.5 + w * (2.6 + 5.5 * r.y)), .2 + 2.4 * w * r.x + sin(t) * 1.5 * w, 1.2 + 1.6 * r.y); v = vec3(cos(t), 1., 0.); a1 = smoothstep(0., .08, x) * step(x, .999); burn = smoothstep(.30, 1., x + .15 * r.y); size = (.55 + 1.5 * w) * (.6 + .6 * r.y); }
        vec4 m = viewMatrix * vec4(at + p, 1.); if (ember > .5) { v = normalize(v); float l = mode > 2.5 && mode < 3.5 ? .16 : .42; size = .07; m.xy += v.xy * q.x * l + vec2(-v.y, v.x) * q.y * size; } else m.xy += q * size; a1 *= k; gl_Position = projectionMatrix * lifted(m, 2.); }`, `${SHADOW}
      varying vec2 q; varying float a1, ember, seed, burn; uniform float time, mode;
      void main() { vec4 o = vec4(0.); float r = length(q); if (r > 1. || a1 < .004) discard;
        if (ember > .5) { vec3 c = mode > 2.5 && mode < 3.5 ? GOLD : EMBER; over(o, c, smoothstep(1., .5, abs(q.y)) * smoothstep(1., .3, abs(q.x))); over(o, mix(HOT, CREAM, burn), smoothstep(.5, .2, abs(q.y)) * smoothstep(.8, .2, abs(q.x))); }
        else { float n = ns(q * 1.7 + seed + time * .6), m = ns(q * 4. - seed + time), R = .80 + .42 * (n - .5) + .16 * (m - .5), d = R - r, lit = smoothstep(-.7, .7, q.y * .9 + .5 * q.x + (n - .5) * 1.2);
          over(o, mix(PLUM * .55, VIOLET * .62, lit * lit), .78 * smoothstep(.0, .30, d)); over(o, INK, .55 * smoothstep(.10, .55, d) * (1. - .7 * lit)); if (mode > 3.5) over(o, EMBER, .85 * smoothstep(.09, .02, abs(d - .05)) * smoothstep(.45, .7, m)); add(o, VIOLET, .10 * smoothstep(1., .3, r));
          if (burn > 0.) { float b = burn * 1.25 - n - .25 * d; over(o, EMBER, smoothstep(-.16, -.04, b) * smoothstep(-.02, .06, d)); over(o, GOLD, smoothstep(-.08, .0, b) * smoothstep(-.02, .06, d)); o *= 1. - smoothstep(.02, .12, b); } }
        gl_FragColor = o * min(a1, 1.); }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
  }
}
