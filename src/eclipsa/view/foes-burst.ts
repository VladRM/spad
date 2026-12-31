/**
 * What is over in a blink, each a flat picture that turns to the eye, all in one draw call:
 *   ring    a hair-thin shock ring, torn      star    a flash with long uneven rays      crack   shadow that bursts, truly as deep as it lies, so behind a figure it does not hide it: black splinters with an ember rim
 *   dust    a bat gone in the light: petals and a fine ring      gulp    a dark ring that closes in, before something comes
 */
import { Mesh, type Color, type IUniform, type Vector3 } from 'three';
import { light } from '../../comun/fx/glsl.ts';
import { many, quad, SHADOW } from './foes-lib.ts';

export const KIND = { ring: 0, star: 1, crack: 2, dust: 3, gulp: 4 } as const;
const MOST = 48;
export class Bursts {
  readonly mesh: Mesh; private readonly pool = many(quad(), MOST, { at: 4, how: 4, tint: 4 }); private i = 0; private until = -1; private dirty = false;
  constructor(private readonly time: IUniform<number>) {
    // at: place, size. how: born, life, angle, seed. tint: colour, kind
    this.mesh = new Mesh(this.pool.g, light({ time }, `${SHADOW}
      attribute vec4 at, how, tint; uniform float time; varying vec2 q; varying float k, seed, fine; varying vec3 c; flat varying int kind;
      void main() { fine = min(1., 6.5 / at.w); /* what is great stays fine */ k = (time - how.x) / how.y; if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } q = position.xy; float a = cos(how.z), b = sin(how.z); c = tint.rgb; kind = int(tint.w + .5); seed = how.w;
        vec4 m = viewMatrix * vec4(at.xyz, 1.); m.xy += vec2(q.x * a - q.y * b, q.x * b + q.y * a) * at.w; gl_Position = projectionMatrix * lifted(m, kind == 2 ? 0. : 5.); }`, `${SHADOW}
      varying vec2 q; varying float k, seed, fine; varying vec3 c; flat varying int kind;
      void main() {
        float r = length(q); if (r > 1.) discard; vec4 o = vec4(0.); float an = atan(q.y, q.x), f = 1. - k, aa = fwidth(r) * 1.3;
        if (kind == 0) { float R = .12 + .82 * (1. - f * f * f), tear = ns(q / max(r, .001) * 1.6 + seed * 40.), w = .030 * fine * f * (.3 + tear), d = abs(r - R); add(o, c, .30 * f * exp(-d * 26.)); over(o, c, .95 * smoothstep(w + aa, w - aa, d) * min(1., f * 2.5)); over(o, vec3(1.), smoothstep(w * .4 + aa, w * .4 - aa, d) * f); }
        else if (kind == 1) { float n = fine > .8 ? 26. : 44., x = (an / TAU + seed) * n, i = floor(x), h = hash(mod(i, n) + seed * 31.), len = (.30 + .68 * h * h) * (.35 + .65 * (1. - f * f * f)), y = r / len, w = .055 * fine * f * (1. - y) * (.4 + h), side = abs(fract(x) - .5) * TAU / n * r; add(o, c, .7 * fine * f * f * f * exp(-r * 4.2) * smoothstep(1., .6, r)); over(o, mix(c, vec3(1.), .55), smoothstep(w + aa, w - aa, side) * step(y, 1.) * step(k * .55, y)); float H = .17 * sqrt(fine) * f * f; over(o, vec3(1.), smoothstep(H + .06, H - .04, r) * step(.02, f)); }
        else if (kind == 2) { float n = 11., x = (an / TAU + seed) * n, i = floor(x), h = hash(mod(i, n) + seed * 17.), go = 1. - f * f * f, len = (.32 + .62 * h) * (.4 + .6 * go), y = r / len, w = .30 * f * (1. - y) * smoothstep(.10, .35, r) * (.5 + h), side = abs(fract(x) - .5 + 0.15 * (abs(fract(r * 2.6 + h * 5.) * 2. - 1.) - .5)) * TAU / n * r, s = w - side - .04 * (1. - smoothstep(.12, .3, r)); if (y > 1.) s = -1.;
          over(o, VIOLET, .8 * smoothstep(-.045, -.01, s) * f); over(o, EMBER, smoothstep(-.014 - aa, -.004, s) * min(1., f * 3.)); over(o, INK, smoothstep(-.004, .008 + aa, s) * min(1., f * 3.)); }
        else if (kind == 3) { float n = 7., x = (an / TAU + seed) * n, y = r / (.25 + .55 * (1. - f * f)), side = abs(fract(x) - .5) * r * TAU / n, w = .11 * f * sin(3.1416 * clamp(y - .1, 0., 1.)) * step(y, 1.1); add(o, BLUE, .8 * f * f * exp(-r * 3.2) * smoothstep(1., .5, r)); over(o, ICE, smoothstep(w + aa, w - aa, side) * step(.003, w)); float H = .26 * f * f; over(o, vec3(1.), smoothstep(H + .04, H - .04, r) * step(.05, f)); float d = abs(r - .15 - .75 * (1. - f * f)); over(o, ICE, .8 * f * smoothstep(.02 * f + aa, .0, d)); }
        else { float R = .95 * f, d = abs(r - R), w = .16 * k; over(o, INK, .75 * smoothstep(w + .1, w, d) * smoothstep(0., .2, k)); over(o, c, .8 * smoothstep(.02 + aa, .0, d) * smoothstep(0., .3, k)); }
        gl_FragColor = o;
      }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.pool.g.instanceCount = MOST; this.clear();
  }
  put(kind: number, p: Vector3, size: number, c: Color, life: number, angle = 0, wait = 0) { const i = this.i = (this.i + 1) % MOST, { at, how, tint } = this.pool.of, t = this.time.value + wait; at.setXYZW(i, p.x, p.y, p.z, size); how.setXYZW(i, t, life, angle, Math.random()); tint.setXYZW(i, c.r, c.g, c.b, kind); this.until = Math.max(this.until, t + life); this.dirty = true; }
  flush() { this.mesh.visible = this.time.value < this.until; if (this.dirty) { this.pool.send(MOST); this.dirty = false; } }
  clear() { for (let i = 0; i < MOST; i++) this.pool.of.how.setXYZW(i, -99, 1, 0, 0); this.dirty = true; this.until = -1; this.mesh.visible = false; }
}
