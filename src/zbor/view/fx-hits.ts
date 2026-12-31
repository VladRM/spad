/**
 * Where light meets something, in clear layers, over within a third of a second. After Impacts of src/pod/view/fx/impact.ts; here everything flies, so every one of them may be carried along (`along`, units/s down the way).
 *   hit     a white flash, the cut as a sharp lens of light, uneven splinters along it, a hair-thin broken ring
 *   bloom   the gentle one: a star opens, petals and two fine rings go out
 *   guard   the shield has caught something: a curved pane of light with a honeycomb that lights up from the middle and breaks at its rim
 *   star    a blow on the great jaws, before the burning sun: a solid star with a dark blue edge, so that light blue is read on gold; it opens from the middle and is gone
 * One draw call.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, type Color, type IUniform, type Vector3 } from 'three';
import { light } from '../../comun/fx/glsl.ts';

export class Hits {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute[]; private i = 0; private until = -1; private dirty = false;
  constructor(private readonly time: IUniform<number>, private readonly n = 26) {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
    this.at = ['at', 'how', 'tint', 'dark'].map((name) => { const a = new InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    // at: place, size. how: born, life, angle, seed. tint.w: kind. dark.w: speed down the way
    this.mesh = new Mesh(g, light({ time }, `
      attribute vec4 at, how, tint, dark; uniform float time; varying vec2 q; varying float k, seed; varying vec3 c, d; flat varying int kind;
      void main() { k = (time - how.x) / how.y; if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } q = position.xy; float a = cos(how.z), b = sin(how.z); c = tint.rgb; d = dark.rgb; kind = int(tint.w + .5); seed = how.w;
        vec4 m = viewMatrix * vec4(at.xyz + vec3(0., 0., dark.w * (time - how.x)), 1.); m.xy += vec2(q.x * a - q.y * b, q.x * b + q.y * a) * at.w; m.xyz *= 1. - .6 / max(1.2, -m.z); gl_Position = projectionMatrix * m; }`, `
      varying vec2 q; varying float k, seed; varying vec3 c, d; flat varying int kind;
      float lens(vec2 p, float l, float w) { float e = max(0., 1. - abs(p.x) / l); return w * e * sqrt(e) - abs(p.y); }
      void main() {
        vec4 o = vec4(0.); float r = length(q), an = atan(q.y, q.x), f = 1. - k, aa = fwidth(r) * 1.3; if (r > 1.) discard;
        if (kind == 0) {
          float go = 1. - pow(f, 4.), fr = max(0., 1. - k * 1.7), R = .20 + .62 * go, tear = n2(vec2(an * 1.6 + seed * 9., seed * 40.)), ring = .024 * fr * smoothstep(.36, .60, tear) - abs(r - R); over(o, d, .5 * fr * smoothstep(-.03, 0., ring)); over(o, c, .9 * smoothstep(-aa, aa, ring) * min(1., fr * 2.) * step(.001, fr));
          float n = 15., x = an / TAU * n + seed * n, i = floor(x), h = hash(mod(i, n) + seed * 31.), h2 = hash(mod(i, n) + seed * 57. + 3.), mid = (i + .5 + .6 * (h2 - .5) - seed * n) * TAU / n, along = pow(abs(cos(mid)), 2.), r0 = .12 + (.34 + .36 * along) * go * (.55 + .45 * h2), len1 = (.14 + .46 * along) * (.35 + .65 * h) * f, y = (r - r0) / max(len1, .001), side = abs(an - mid - TAU * floor((an - mid) / TAU + .5)) * r, w = .040 * (.55 + .45 * along) * f * smoothstep(0., .3, y) * (1. - y), sp = (y > 0. && y < 1. && h > .22) ? w - side : -1.; over(o, d, .6 * smoothstep(-.018, 0., sp)); over(o, mix(c, vec3(1.), .5), smoothstep(-aa, aa, sp));
          float g = pow(f, 2.2), ft = max(0., 1. - k * 3.), fl = .23 * sqrt(ft) - length(q * vec2(.62, 1.15)); add(o, c, .55 * ft * exp(-r * 4.5) * smoothstep(1., .5, r)); over(o, c, smoothstep(-.05, .01, fl) * step(.001, ft)); over(o, vec3(1.), smoothstep(-.01, .04, fl - .02) * step(.001, ft));
          float l = lens(q - vec2(.30 * (go - .5), 0.), .35 + .60 * go, .090 * g + .006); over(o, d, .6 * smoothstep(-.035, .0, l) * smoothstep(.9, .5, k)); over(o, c, smoothstep(-.012, .008, l) * smoothstep(1., .6, k)); over(o, vec3(1.), smoothstep(.0, .02, l - .02 * g) * smoothstep(.8, .4, k));
        } else if (kind == 1) {
          float up = smoothstep(0., .12, k), go = 1. - f * f * f; add(o, c, .45 * up * f * f * exp(-r * 3.6) * smoothstep(1., .5, r));
          for (int i = 0; i < 2; i++) { float g = clamp(k * 1.25 - .22 * float(i), 0., 1.), R = .12 + .74 * (1. - (1. - g) * (1. - g)), w = .024 * (1. - g); if (g > 0.) { over(o, d, .6 * (1. - g) * smoothstep(w + .03, w, abs(r - R))); over(o, c, (1. - g) * smoothstep(w + aa, w - aa, abs(r - R))); } }
          float n = 8., x = an / TAU * n + .5, y = r / (.30 + .42 * go), side = abs(fract(x) - .5) * r * TAU / n, w = .070 * f * sin(3.1416 * clamp(y - .15, 0., 1.)) * step(.15, y) * step(y, 1.15); over(o, c, .9 * smoothstep(w + aa, w - aa, side) * step(.002, w));
          float arm = max(lens(q, .85 * up * f + .02, .060 * f), lens(q.yx, (.85 * up * f + .02), .060 * f)); over(o, d, .55 * f * smoothstep(-.03, 0., arm)); over(o, vec3(1.), smoothstep(-aa, aa, arm));
        } else if (kind == 3) {
          float n = 11., x = an / TAU * n + seed * n, i = mod(floor(x), n), t = abs(fract(x) - .5) * 2., len1 = .50 + .46 * hash(i + seed * 17.), go = 1. - f * f * f * f, R = mix(.24, len1, pow(1. - t, 1.5)) * (.35 + .65 * go), hole = (R + .1) * smoothstep(.28, 1., k) * (.75 + .5 * n2(q * 5. + seed * 9.)), e = min(R - r, hole > .001 ? r - hole : 1.), g = 1.6 * aa;
          over(o, d, .85 * smoothstep(-g, 0., e)); over(o, vec3(.12, .62, 1.), smoothstep(.022 - g, .022, e)); over(o, c, smoothstep(.06 - g, .06, e)); over(o, vec3(1.), smoothstep(.11 - g, .11, e));
        } else {
          vec2 p = q * 6.5; vec2 s = vec2(1., 1.732), a = mod(p, s) - s * .5, b = mod(p + s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b; g = abs(g); float cell = .5 - max(g.x, dot(g, vec2(.5, .866))), run = 1. - f * f, on = smoothstep(run * 1.3 + .05, run * 1.3 - .35, r), rim = smoothstep(.05, .0, abs(r - .84) - .02 * f), hole = smoothstep(.25, .75, n2(p * .8 + seed * 20.) + k * .6 - .35 * (1. - r));
          over(o, d, .45 * f * on * smoothstep(.95, .8, r)); over(o, c, .38 * f * on * smoothstep(.9, .3, r)); over(o, c, f * on * smoothstep(.10, .02, cell) * smoothstep(.92, .8, r)); over(o, vec3(1.), .9 * f * f * exp(-r * r * 14.)); over(o, mix(c, vec3(1.), .5), rim * f); o *= 1. - hole * smoothstep(.35, .7, k);
        }
        gl_FragColor = o;
      }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.clear();
  }
  private put(kind: number, p: Vector3, angle: number, size: number, c: Color, dark: Color, life: number, along: number) { const i = this.i = (this.i + 1) % this.n, [at, how, tint, dk] = this.at, t = this.time.value; at.setXYZW(i, p.x, p.y, p.z, size); how.setXYZW(i, t, life, angle, Math.random()); tint.setXYZW(i, c.r, c.g, c.b, kind); dk.setXYZW(i, dark.r, dark.g, dark.b, along); this.until = Math.max(this.until, t + life); this.dirty = true; }
  hit(p: Vector3, degrees: number, size: number, c: Color, dark: Color, life = 0.3, along = 0) { this.put(0, p, degrees * Math.PI / 180, size, c, dark, life, along); }
  bloom(p: Vector3, size: number, c: Color, dark: Color, life = 0.44, along = 0) { this.put(1, p, 0, size, c, dark, life, along); }
  star(p: Vector3, size: number, c: Color, dark: Color, life = 0.32, along = 0) { this.put(3, p, 0, size, c, dark, life, along); }
  guard(p: Vector3, size: number, c: Color, dark: Color, along = 0) { this.put(2, p, 0, size, c, dark, 0.38, along); }
  flush() { this.mesh.visible = this.time.value < this.until; if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; } }
  clear() { for (let i = 0; i < this.n; i++) this.at[1].setXYZW(i, -99, 1, 0, 0); this.dirty = true; this.until = -1; this.mesh.visible = false; }
}
