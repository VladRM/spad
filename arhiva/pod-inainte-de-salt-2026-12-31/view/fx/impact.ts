/**
 *   Impacts  what is seen where light strikes, in clear layers: a short white flash, the cut as a sharp lens of light along the blade, a few uneven splinters that shoot out along it, a hair-thin broken ring. It is over at once, so that the one who was struck is seen flying off. One draw call.
 *            `bloom` is the gentle one: a lamp catches its light, a star opens in it, petals of light and two fine rings go out.
 *   Swirl    two broad ribbons of light that wind up round the blade when it gains light, close to it, one turn each, tapering and fading at both ends, dimmer behind the blade (light blue, or golden with the fire).
 */
import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3, type Color, type IUniform } from 'three';
import { damp, light, u } from '../../../comun/fx/glsl.ts';

const HIT = 0, BLOOM = 1;
export class Impacts {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute[]; private i = 0; private until = -1; private dirty = false;
  constructor(private readonly time: IUniform<number>, private readonly n = 26) {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
    this.at = ['at', 'how', 'tint', 'dark'].map((name) => { const a = new InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    // at: place, size. how: born, life, angle, seed. tint.w: kind. dark.w: speed along the road
    this.mesh = new Mesh(g, light({ time }, `
      attribute vec4 at, how, tint, dark; uniform float time; varying vec2 q; varying float k, seed; varying vec3 c, d; flat varying int kind;
      void main() { k = (time - how.x) / how.y; if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } q = position.xy; float a = cos(how.z), b = sin(how.z); c = tint.rgb; d = dark.rgb; kind = int(tint.w + .5); seed = how.w;
        vec4 m = viewMatrix * vec4(at.xyz + vec3(0., 0., dark.w * (time - how.x)), 1.); m.xy += vec2(q.x * a - q.y * b, q.x * b + q.y * a) * at.w; m.xyz *= 1. - .5 / max(1., -m.z); gl_Position = projectionMatrix * m; }`, `
      varying vec2 q; varying float k, seed; varying vec3 c, d; flat varying int kind;
      float lens(vec2 p, float l, float w) { float e = max(0., 1. - abs(p.x) / l); return w * e * sqrt(e) - abs(p.y); }
      void main() {
        vec4 o = vec4(0.); float r = length(q), an = atan(q.y, q.x), f = 1. - k, aa = fwidth(r) * 1.3; if (r > 1.) discard;
        if (kind == 0) {
          // a hair-thin broken ring, gone before half the time is over: who was struck is seen flying off
          float go = 1. - pow(f, 4.), fr = max(0., 1. - k * 2.2), R = .20 + .62 * go, tear = n2(vec2(an * 1.6 + seed * 9., seed * 40.)), ring = .020 * fr * smoothstep(.38, .62, tear) - abs(r - R); over(o, c, .85 * smoothstep(-aa, aa, ring) * min(1., fr * 2.) * step(.001, fr));
          // few splinters, each its own length and place, long ones only along the cut (x)
          float n = 13., x = an / TAU * n + seed * n, i = floor(x), h = hash(mod(i, n) + seed * 31.), h2 = hash(mod(i, n) + seed * 57. + 3.), mid = (i + .5 + .6 * (h2 - .5) - seed * n) * TAU / n, along = pow(abs(cos(mid)), 3.), r0 = .12 + (.30 + .40 * along) * go * (.55 + .45 * h2), len1 = (.08 + .52 * along) * (.35 + .65 * h) * f, y = (r - r0) / max(len1, .001), side = abs(an - mid - TAU * floor((an - mid) / TAU + .5)) * r, w = .034 * (.5 + .5 * along) * f * smoothstep(0., .3, y) * (1. - y), sp = (y > 0. && y < 1. && h > .30) ? w - side : -1.; over(o, mix(c, vec3(1.), .5), smoothstep(-aa, aa, sp));
          float g = pow(f, 2.2), ft = max(0., 1. - k * 3.4), fl = .21 * sqrt(ft) - length(q * vec2(.62, 1.15)); add(o, c, .55 * ft * exp(-r * 4.5) * smoothstep(1., .5, r)); over(o, c, smoothstep(-.05, .01, fl) * step(.001, ft)); over(o, vec3(1.), smoothstep(-.01, .04, fl - .02) * step(.001, ft));
          float l = lens(q - vec2(.30 * (go - .5), 0.), .35 + .60 * go, .085 * g + .006); over(o, d, .55 * smoothstep(-.03, .0, l) * smoothstep(.9, .5, k)); over(o, c, smoothstep(-.012, .008, l) * smoothstep(1., .6, k)); over(o, vec3(1.), smoothstep(.0, .02, l - .02 * g) * smoothstep(.8, .4, k));
        } else {
          float up = smoothstep(0., .12, k), go = 1. - f * f * f; add(o, c, .55 * up * f * f * exp(-r * 3.6) * smoothstep(1., .5, r));
          for (int i = 0; i < 2; i++) { float g = clamp(k * 1.25 - .22 * float(i), 0., 1.), R = .12 + .74 * (1. - (1. - g) * (1. - g)), w = .020 * (1. - g); if (g > 0.) { over(o, d, .5 * (1. - g) * smoothstep(w + .03, w, abs(r - R))); over(o, c, (1. - g) * smoothstep(w + aa, w - aa, abs(r - R))); } }
          float n = 8., x = an / TAU * n + .5, y = r / (.30 + .42 * go), side = abs(fract(x) - .5) * r * TAU / n, w = .070 * f * sin(3.1416 * clamp(y - .15, 0., 1.)) * step(.15, y) * step(y, 1.15); over(o, c, .9 * smoothstep(w + aa, w - aa, side) * step(.002, w));
          float arm = max(lens(q, .85 * up * f + .02, .060 * f), lens(q.yx, (.85 * up * f + .02), .060 * f)), s2 = max(lens(vec2(q.x + q.y, q.y - q.x) * .7071, .4 * up * f + .02, .045 * f), lens(vec2(q.y - q.x, q.x + q.y) * .7071, .4 * up * f + .02, .045 * f)); arm = max(arm, s2); over(o, d, .55 * f * smoothstep(-.03, 0., arm)); over(o, vec3(1.), smoothstep(-aa, aa, arm));
        }
        gl_FragColor = o;
      }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.clear();
  }
  private put(kind: number, p: Vector3, angle: number, size: number, c: Color, dark: Color, life: number, along: number) { const i = this.i = (this.i + 1) % this.n, [at, how, tint, dk] = this.at, t = this.time.value; at.setXYZW(i, p.x, p.y, p.z, size); how.setXYZW(i, t, life, angle, Math.random()); tint.setXYZW(i, c.r, c.g, c.b, kind); dk.setXYZW(i, dark.r, dark.g, dark.b, along); this.until = Math.max(this.until, t + life); this.dirty = true; }
  hit(p: Vector3, angle: number, size: number, c: Color, dark: Color, life = 0.3, along = 0) { this.put(HIT, p, angle, size, c, dark, life, along); }
  bloom(p: Vector3, size: number, c: Color, dark: Color, life = 0.44) { this.put(BLOOM, p, 0, size, c, dark, life, 0); }
  flush() { this.mesh.visible = this.time.value < this.until; if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; } }
  clear() { for (let i = 0; i < this.n; i++) this.at[1].setXYZW(i, -99, 1, 0, 0); this.dirty = true; this.until = -1; this.mesh.visible = false; }
}

const SEG = 56, THREADS = 2, S = new Vector3();
export class Swirl {
  readonly mesh: Mesh; private readonly un = { hilt: u(new Vector3()), tip: u(new Vector3()), c: u(new Vector3()), d: u(new Vector3()), turn: u(0), power: u(0), wide: u(1), gold: u(0) }; private power = 0; private left = 0; private spin = 0;
  constructor() {
    const g = new InstancedBufferGeometry(), p: number[] = [], idx: number[] = []; for (let i = 0; i <= SEG; i++) { p.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('id', new InstancedBufferAttribute(new Float32Array([0, 1]), 1)); g.setIndex(idx); g.instanceCount = THREADS;
    this.mesh = new Mesh(g, light(this.un, `
      attribute float id; uniform vec3 hilt, tip, c, d; uniform float turn, power, wide; varying vec2 q; varying float a1, front;
      vec3 at(float s, out vec3 o) { float y = -.12 + .16 * id + .98 * s, a = TAU * (.95 * s + id * .5) - turn; o = c * cos(a) + d * sin(a); return mix(hilt, tip, y) + o * wide * (.21 + .12 * sin(3.1416 * s)); }
      void main() { float s = position.x; q = vec2(s, position.y); a1 = power; vec3 o, o2; vec4 m = viewMatrix * vec4(at(s, o), 1.), n = viewMatrix * vec4(at(s + .012, o2), 1.); front = .5 + .5 * normalize(mat3(viewMatrix) * o).z; vec2 e = n.xy / -n.z - m.xy / -m.z; float l = length(e); e = l > 1e-5 ? vec2(-e.y, e.x) / l : vec2(0., 1.); m.xy += e * q.y * .17 * (.55 + .45 * front) * pow(sin(3.1416 * clamp(s, 0., 1.)), .8); gl_Position = projectionMatrix * m; }`, `
      varying vec2 q; varying float a1, front; uniform float gold; void main() { vec4 o = vec4(0.); float y = abs(q.y), e = smoothstep(0., .32, q.x) * smoothstep(1., .70, q.x), k = e * (.45 + .55 * front); add(o, mix(BLUE, GOLD, gold), .95 * k * pow(max(0., 1. - y), 1.8)); over(o, mix(mix(BLUE, ICE, .65), GOLD, gold), .95 * k * smoothstep(.52, .20, y)); over(o, mix(vec3(.93, 1., 1.), CREAM, gold), .95 * k * smoothstep(.24, .06, y)); gl_FragColor = o * a1; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false;
  }
  /** For so many seconds. */
  gain(seconds: number) { this.left = Math.max(this.left, seconds); }
  /** steady: 0..1, as long as he holds it so; gold: 0..1 the light burns. */
  update(hilt: Vector3, tip: Vector3, steady: number, gold: number, wide: number, dt: number) {
    this.left = Math.max(0, this.left - dt); const want = Math.max(steady, this.left > 0 ? 1 : 0), n = this.un; this.power = damp(this.power, want, want > this.power ? 16 : 6, dt); this.mesh.visible = this.power > 0.02; if (!this.mesh.visible) return;
    this.spin += dt * 11; S.subVectors(tip, hilt).normalize(); n.c.value.set(S.y, -S.x, 0.3).cross(S).normalize(); n.d.value.crossVectors(S, n.c.value); n.hilt.value.copy(hilt); n.tip.value.copy(tip); n.turn.value = this.spin; n.power.value = this.power; n.gold.value = gold; n.wide.value = wide;
  }
  clear() { this.power = this.left = 0; this.mesh.visible = false; }
}
