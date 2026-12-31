/** Lights that stay for a while, one draw call: the glow in his throat, his eyes in the dark, little stars round a dizzy head, the discreet mark of what the light is wanted for. They are written anew for every picture. */
import { Mesh, type IUniform, type Vector3 } from 'three';
import { light } from '../../comun/fx/glsl.ts';
import { many, quad, SHADOW } from './foes-lib.ts';

export const GLOW = { maw: 0, eye: 1, stars: 2, mark: 3 } as const;
const MOST = 8;
export class Glows {
  readonly mesh: Mesh; private readonly pool = many(quad(), MOST, { at: 4, how: 4 }); private n = 0;
  constructor(time: IUniform<number>) {
    // at: place, size. how: kind, strength, angle, lift
    this.mesh = new Mesh(this.pool.g, light({ time }, `${SHADOW} attribute vec4 at, how; varying vec2 q; varying float s, turn; flat varying int kind; void main() { q = position.xy; kind = int(how.x + .5); s = how.y; turn = how.z; vec4 m = viewMatrix * vec4(at.xyz, 1.); m.xy += q * at.w; gl_Position = projectionMatrix * lifted(m, how.w); }`, `${SHADOW}
      uniform float time; varying vec2 q; varying float s, turn; flat varying int kind;
      float star(vec2 p, float R) { float a = atan(p.x, p.y), m = abs(fract(a / TAU * 5. + .5) - .5) * TAU / 5.; return R * .247 / (.247 * cos(m) + .660 * sin(m)) - length(p); }
      void main() {
        float r = length(q); if (r > 1.) discard; vec4 o = vec4(0.); float an = atan(q.y, q.x), aa = fwidth(r) * 1.3, soft = smoothstep(1., .5, r);
        if (kind == 0) { vec2 dir = q / max(r, .001); float f = ns(dir * 2. + vec2(9., time * 6.)), g = ns(dir * 4. + vec2(time * 7., r * 5.)); add(o, VIOLET, .85 * s * exp(-r * 3.) * soft); add(o, EMBER, .95 * s * exp(-r * (5.5 - 1.5 * f)) * soft);
          float H = (.13 + .10 * s) * (.75 + .5 * f); over(o, EMBER, s * smoothstep(H + .09, H, r)); over(o, HOT, s * smoothstep(H * .72 + .05, H * .72 - .02, r)); over(o, INK, .85 * s * smoothstep(H * .42 + .05, H * .42 - .03, r + .05 * g));
          float ring = fract(-time * 1.7), d = abs(r - ring * .85); add(o, EMBER, .5 * s * smoothstep(.05, .0, d) * smoothstep(0., .3, ring) * soft); }
        else if (kind == 1) { float w = .9 + .1 * sin(time * 17.); add(o, EMBER, .75 * s * exp(-r * 4.2) * soft * w); float l = max(0., 1. - abs(q.x) / .95), y = .035 * l * l - abs(q.y); over(o, EMBER, .9 * s * smoothstep(-.03, .01, y) * l); over(o, HOT, s * smoothstep(-.004, .012, y) * l * l); float H = .10; over(o, HOT, s * smoothstep(H + .05, H - .03, length(q * vec2(.8, 1.3)))); }
        else if (kind == 2) { for (int i = 0; i < 5; i++) { float a = time * 3.4 + float(i) * TAU / 5., b = sin(a), z = .8 + .25 * -b; vec2 p = q - vec2(cos(a) * .78, b * .24); float c = cos(time * 5. + float(i)), e = sin(time * 5. + float(i)), d = star(mat2(c, e, -e, c) * p, .13 * z); vec3 h = i % 2 == 0 ? HOT : ICE; add(o, h, .35 * s * exp(-length(p) * 11.)); over(o, vec3(.12, .05, .25), .8 * s * smoothstep(-.045, -.02, d)); over(o, h, s * smoothstep(-aa, aa, d)); over(o, vec3(1.), s * smoothstep(.03, .05, d)); } }
        else { float p = .5 + .5 * sin(time * 4.6), R = .74 + .08 * p, d = abs(r - R), cut = abs(fract((an + time * .7) / TAU * 3.) - .5), seg = smoothstep(.34, .30, cut); over(o, NIGHT, .4 * s * seg * smoothstep(.10, .03, d)); over(o, ICE, (.65 + .3 * p) * s * seg * smoothstep(.030 + aa, .018, d)); }
        gl_FragColor = o;
      }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  put(kind: number, p: Vector3, size: number, k: number, lift = 1, angle = 0) { if (k < 0.01 || this.n >= MOST) return; const { at, how } = this.pool.of, i = this.n++; at.setXYZW(i, p.x, p.y, p.z, size); how.setXYZW(i, kind, k, angle, lift); }
  end() { this.pool.send(this.n); this.mesh.visible = this.n > 0; }
  clear() { this.n = 0; this.end(); }
}
