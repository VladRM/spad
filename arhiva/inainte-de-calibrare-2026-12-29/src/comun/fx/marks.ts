/** Flat pictures of light, on the floor or turned to the camera: shock rings, cracks, stars, ripples, slashes, ghosts, orbs. One draw call for all.
 *  The first LIVE places are written again in every picture (their age is given), the others run by themselves from birth to end. */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, type Color, type IUniform, type Vector3 } from 'three';
import { light } from './glsl.ts';
import { GUIDE } from './guides.ts';

export const MARK = { shock: 0, crack: 1, star: 2, shield: 3, time: 4, slash: 5, ghost: 6, glow: 7, orb: 8, stun: 9, under: 10, aim: 11, ray: 12, claw: 13 } as const;
/** How it lies: flat on the floor, turned to the camera, or standing upright and turned to the camera. */
export const LIE = { floor: 0, face: 1, stand: 2 } as const;
const V = `
  attribute vec4 place, size; attribute vec3 tint; attribute vec4 look; attribute vec2 span; uniform float time; varying vec2 p; varying vec3 c; varying float k, seed, par; flat varying int kind;
  void main() {
    float t = time - span.x; k = span.y > 0. ? t / span.y : -span.y; p = position.xy; c = tint; kind = int(look.x + .5); seed = look.y; par = size.w;
    if (t < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float s = mix(size.x, size.y, 1. - pow(1. - k, 3.)), ca = cos(place.w), sa = sin(place.w); vec2 q = p * s; vec4 m;
    if (look.z < .5) { q = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca); m = viewMatrix * vec4(place.xyz + vec3(q.x, 0., -q.y), 1.); }
    else if (look.z < 1.5) { q = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca); m = viewMatrix * vec4(place.xyz, 1.); m.xy += q; }
    else { vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); m = viewMatrix * vec4(place.xyz + r * q.x + vec3(0., q.y, 0.), 1.); }
    m.xyz *= 1. - size.z / max(1., -m.z);                                        // nearer to the camera, same place in the picture
    gl_Position = projectionMatrix * m;
  }`;
const F = `
  uniform float time; varying vec2 p; varying vec3 c; varying float k, seed, par; flat varying int kind;
  float box(vec2 q, vec2 b, float r) { q = abs(q) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main() {
    float r = length(p), aa = fwidth(p.x) * 1.2, f = 1. - k; vec4 o = vec4(0.); if (r > 1. && kind != 6 && kind != 12) discard;
    if (kind == 0) {                                                             // shock ring: hard front, soft wake, torn by the floor
      float n = .025 * (n2(vec2(atan(p.y, p.x) * 5., seed)) - .5), d = .9 - r + n, w = (.07 * f + .012) * par;
      over(o, SHADE, .5 * f * band(d, -.05, w + .06, .03)); over(o, c, .5 * par * par * f * smoothstep(0., .02, d) * exp(-d * 5.)); over(o, c, f * band(d, 0., w * 1.5, aa)); over(o, vec3(1.), f * band(d, .0, w * .6, aa));
    } else if (kind == 1) {                                                      // cracks of light; they open at once and cool down slowly
      float a = atan(p.y, p.x) / TAU, best = 1., g = 0.;
      for (int i = 0; i < 3; i++) {
        float m = i == 0 ? 7. : i == 1 ? 11. : 17., len = i == 0 ? 1. : i == 1 ? .7 : .42, id = floor(a * m + .5), h = hash(mod(id, m) + seed + float(i) * 13.);
        float bend = (vn(r * 6. + h * 40.) - .5) * .55 / m * m * .16, off = abs(fract(a * m + .5) - .5 + (h - .5) * .5 + bend) / m * TAU * r, reach = len * (.55 + .45 * h) * min(1., k * 14.);
        g = max(g, smoothstep(.035 * (1. - r / reach) + aa, .035 * (1. - r / reach) - aa, off) * step(r, reach)); best = min(best, off + max(0., r - reach) * 2.);
      }
      float hot = pow(f, 1.4); over(o, vec3(.05, .04, .07), .6 * smoothstep(.09, .0, best) * min(1., f * 3.)); over(o, c, hot * .55 * exp(-best * 16.) * smoothstep(1., .6, r)); over(o, mix(c, vec3(1., .97, .85), hot), g * min(1., hot * 1.6));
      over(o, vec3(.04, .03, .06), .8 * smoothstep(.16, .1, r) * min(1., f * 4.)); over(o, c, hot * band(r, .1, .15, .02));
    } else if (kind == 2) {                                                      // star of an impact; par = number of rays
      float a = atan(p.y, p.x) / TAU * par, i = floor(a + .5), h = hash(mod(i, par) + seed), open = 1. - pow(f, 3.), e = 1. - k * k;
      float len = (.35 + .65 * h) * (.4 + .6 * open), w = (.095 + .07 * hash(mod(i, par) + seed + 5.)) * (1. - r / len) * e, s = abs(a - i) / par * TAU * r;
      over(o, c * .8, .5 * exp(-r * 5.) * e * smoothstep(1., .6, r));
      if (r < len) { over(o, c * .2, .4 * smoothstep(w + .03, w, s) * e * smoothstep(.2, .45, r)); over(o, c, smoothstep(w + .008, w - .004, s)); over(o, vec3(1.), smoothstep(w * .55 + .006, w * .55 - .006, s)); }
      float q = .27 * e; over(o, vec3(1.), smoothstep(q + .07, q - .02, r) * min(1., f * 5.));
    } else if (kind == 3) {                                                      // shield ripple: a net of hexagons behind a running ring
      vec2 h = p * 5.2 + seed, s = vec2(1., 1.732), a1 = mod(h, s) - s * .5, b1 = mod(h - s * .5, s) - s * .5, g = dot(a1, a1) < dot(b1, b1) ? a1 : b1; g = abs(g); float edge = .5 - max(dot(g, s * .5), g.x), run = k * 1.05, wake = smoothstep(run - .5, run, r) * step(r, run);
      over(o, c, wake * f * .28); over(o, mix(c, vec3(1.), .5), wake * f * smoothstep(.09, .04, edge)); over(o, NIGHT, .4 * f * band(r, run - .02, run + .05, .02)); over(o, vec3(1.), f * band(r, run - .07 * f, run, aa)); over(o, c, f * .8 * band(r, run - .16 * f, run - .06 * f, .02));
    } else if (kind == 4) {                                                      // time ripple of a perfect evade: thin rings and the marks of a clock
      float a = atan(p.y, p.x) / TAU, e = 1. - pow(f, 2.);
      for (int i = 0; i < 3; i++) { float R = e * (.96 - .2 * float(i)) , w = (.022 - .005 * float(i)) * (.4 + f); over(o, NIGHT, .35 * f * band(r, R - w - .03, R + .03, .02)); over(o, mix(vec3(1.), c, .3 + .3 * float(i)), min(1., f * 2.) * band(r, R - w, R, aa)); }
      float tick = abs(fract(a * 12.) - .5), T = e * .86; over(o, vec3(1.), min(1., f * 2.) * smoothstep(.10, .07, .5 - tick) * band(r, T - .07, T, aa)); over(o, c, .22 * f * f * step(r, e * .96));
    } else if (kind == 5) {                                                      // slash, +x = way of the tip; par = 1..3
      float body = 0., head = 1. - pow(1. - clamp(k / .42, 0., 1.), 2.2), tail = pow(clamp((k - .22) / .78, 0., 1.), 1.5);
      for (int i = 0; i < 3; i++) {
        if (float(i) > par - .5) break;
        float fi = float(i); vec2 q = p - vec2(0., par > 2.5 ? -.42 : -.62) + vec2(0., .17 * fi * (par > 2.5 ? 1. : 1.2)); float R = par > 2.5 ? .98 : 1.12, half1 = par > 2.5 ? 1.18 : .86; q.x += .08 * fi;
        float an = atan(q.x, q.y), s = (an + half1) / (2. * half1), e = R - length(q), lag = fi * .1, h = clamp(head - lag, 0., 1.) , on = smoothstep(tail - .02, tail + .18, s) * step(s, h) * step(0., s);
        float w = (par > 2.5 ? .30 : .22) * (1. - .45 * fi) * pow(max(0., sin(3.1416 * pow(clamp(s / max(h, .01), 0., 1.), 1.7))), .7);
        if (on > 0. && w > .001) {
          float v = e / w; over(o, NIGHT, .5 * on * band(e, -.035, w + .03, .02)); over(o, BLUE, on * .85 * smoothstep(aa, -aa, -e) * smoothstep(1.05, .5, v)); float streak = n2(vec2(e * 46., an * 2.5 + seed));
          over(o, c, on * smoothstep(aa, -aa, -e) * smoothstep(.78, .6, v + .35 * (streak - .5))); over(o, vec3(1.), on * smoothstep(aa, -aa, -e) * smoothstep(.40, .30, v + .15 * (streak - .5)));
          body = max(body, on);
        }
      }
      o *= min(1., f * 3.5);
    } else if (kind == 6) {                                                      // what a dash leaves behind: the outline of the hero
      vec2 q = vec2(p.x, (p.y + .95) * 1.3 - .95); q.x += .5 * (q.y + .8) * seed; float d = box(q - vec2(0., .42), vec2(.30, .24), .16); d = min(d, box(q - vec2(0., .74), vec2(.08, .14), .05)); d = min(d, box(q - vec2(0., -.10), vec2(.27, .30), .12)); d = min(d, box(vec2(abs(q.x) - .17, q.y + .62), vec2(.12, .30), .08)); d = min(d, box(vec2(abs(q.x) - .36, q.y + .06), vec2(.08, .22), .07));
      float line = smoothstep(.5, 1., fract(q.y * 7. + time * 2.)); add(o, BLUE, f * f * .5 * smoothstep(.16, -.05, d)); over(o, c, f * f * (.30 + .3 * line) * smoothstep(.05, -.12, d));
    } else if (kind == 7) { add(o, c, f * f * 1.1 * exp(-r * 3.6) * smoothstep(1., .6, r)); over(o, vec3(1.), f * f * smoothstep(.3, .05, r) * par);
    } else if (kind == 8) {                                                      // ball of lightning
      float a = atan(p.y, p.x), n = n2(vec2(a * 2.2 + seed, floor(time * 16.) * 3.7)) , R = .36 + .09 * n; add(o, c, .75 * exp(-r * 3.4) * smoothstep(1., .55, r)); over(o, c * .22, .55 * band(r, R - .02, R + .09, .04));
      over(o, c, smoothstep(R + aa, R - aa, r)); over(o, vec3(1.), smoothstep(R * .72 + .03, R * .72 - .05, r));
      for (int i = 0; i < 2; i++) { float b = a + time * (i == 0 ? 7. : -5.) + float(i) * 2., l = abs(r - .52 - .13 * float(i) - .12 * (vn(b * 3. + floor(time * 20.)) - .5)); over(o, mix(c, vec3(1.), .6), smoothstep(.028, .012, l) * smoothstep(.1, .5, sin(b))); }
    } else if (kind == 9) {                                                      // star of a dizzy head
      float w = sin(time * 3. + seed) * .35; vec2 q = mat2(cos(w), sin(w), -sin(w), cos(w)) * p; const vec2 k1 = vec2(.809017, -.587785), k2 = vec2(-.809017, -.587785); q.x = abs(q.x); q -= 2. * max(dot(k1, q), 0.) * k1; q -= 2. * max(dot(k2, q), 0.) * k2; q.x = abs(q.x); q.y -= .66;
      vec2 ba = .52 * vec2(-k1.y, k1.x) - vec2(0., 1.); float h = clamp(dot(q, ba) / dot(ba, ba), 0., .66), s = length(q - ba * h) * sign(q.y * ba.x - q.x * ba.y) - .10;
      over(o, SHADE, .8 * smoothstep(.17, .10, s)); over(o, c, smoothstep(aa * 2., -aa * 2., s)); over(o, vec3(1., .98, .84), smoothstep(-.05, -.22, s));
    } else if (kind == 10) {                                                     // glow under something that rolls or flies towards the hero
      over(o, SHADE, .35 * band(r, .7, .95, .06)); over(o, c, .75 * band(r, .74, .88, .02)); over(o, c, .28 * smoothstep(.9, .2, r));
    } else if (kind == 11) {                                                     // aim on the chest, closes with k; par = its light
      float R = mix(.92, .40, k), a = atan(p.y, p.x) / TAU * 4. + time * .25, gap = smoothstep(.10, .14, abs(fract(a) - .5)), cross1 = min(abs(p.x), abs(p.y)); over(o, SHADE, .7 * gap * band(r, R - .11, R + .05, .03)); over(o, mix(c, vec3(1., .97, .8), k * .7), gap * band(r, R - .075, R + .012, aa));
      over(o, SHADE, .6 * smoothstep(.17, .10, r)); over(o, vec3(1., .95, .75), smoothstep(.10, .07, r)); over(o, c, step(.2, r) * step(r, R - .12) * smoothstep(.03, .015, cross1)); o *= par * ${GUIDE.mark.strength.toFixed(3)};
    } else if (kind == 12) {                                                     // tall ray, for silhouettes and the ready sword
      float w = abs(p.x), y = p.y * .5 + .5; add(o, c, f * .8 * exp(-w * 6.) * smoothstep(1., .5, w) * pow(1. - y, 1.5) * smoothstep(0., .04, y));
    } else {                                                                     // three scratches of a claw; +x = its way
      float s = p.x * .55 + .5, head = min(1., k * 3.); for (int i = 0; i < 3; i++) { float y = p.y - (float(i) - 1.) * .36 - .22 * cos(p.x * 1.5) + .1, w = .085 * sin(3.1416 * clamp(s, 0., 1.)) * f; float on = step(s, head) * smoothstep(k * 1.4 - .5, k * 1.4 - .2, s); over(o, SHADE, .6 * on * smoothstep(w + .05, w, abs(y)) * step(.01, w)); over(o, c, on * smoothstep(w + aa, w - aa, abs(y))); over(o, vec3(1., .98, .86), on * smoothstep(w * .5 + aa, w * .5 - aa, abs(y))); }
    }
    gl_FragColor = o;
  }`;
const NAMES = ['place', 'size', 'tint', 'look', 'span'] as const, SIZES = [4, 4, 3, 4, 2];
export const LIVE_MARKS = 24;
/** from, to: half width at the beginning and at the end; near: how far it is drawn in front of its place; turn: radians; par: see the kinds. */
export interface MarkLook { lie: 0 | 1 | 2; from: number; to?: number; near?: number; turn?: number; par?: number; seed?: number }
export class Marks {
  readonly mesh: Mesh; private readonly n: number; private readonly at: InstancedBufferAttribute[]; private readonly fresh = new Uint8Array(LIVE_MARKS); private i = 0; private dirty = false; private until = -1; private readonly time: IUniform<number>;
  constructor(time: IUniform<number>, n = 64) {
    this.time = time; this.n = n; const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
    this.at = NAMES.map((name, i) => { const a = new InstancedBufferAttribute(new Float32Array(n * SIZES[i]), SIZES[i]); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.clear(); this.mesh = new Mesh(g, light({ time }, V, F, { pull: 3 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
  }
  clear() { for (let i = 0; i < this.n; i++) this.at[4].setXY(i, -99, 1); this.dirty = true; this.until = -1; }
  private put(i: number, kind: number, x: number, y: number, z: number, c: Color, lie: number, from: number, to: number, near: number, turn: number, par: number, seed: number, born: number, life: number) {
    const [place, size, tint, look, span] = this.at; place.setXYZW(i, x, y, z, turn); size.setXYZW(i, from, to, near, par); tint.setXYZ(i, c.r, c.g, c.b); look.setXYZW(i, kind, seed, lie, 0); span.setXY(i, born, life); this.dirty = true;
  }
  /** Runs once, `life` seconds, after `wait`. */
  add(kind: number, x: number, y: number, z: number, c: Color, life: number, o: MarkLook, wait = 0) {
    this.i = (this.i + 1) % (this.n - LIVE_MARKS); const born = this.time.value + wait; this.until = Math.max(this.until, born + life);
    this.put(LIVE_MARKS + this.i, kind, x, y, z, c, o.lie, o.from, o.to ?? o.from, o.near ?? 0, o.turn ?? 0, o.par ?? 1, o.seed ?? Math.random() * 50, born, life);
  }
  /** Stays only as long as it is called in every picture. k 0..1 is its age. */
  live(slot: number, kind: number, x: number, y: number, z: number, c: Color, k: number, lie: number, size: number, near = 0, turn = 0, par = 1) {
    if (slot >= LIVE_MARKS) return; this.fresh[slot] = 2; this.until = Math.max(this.until, this.time.value + 0.1);
    this.put(slot, kind, x, y, z, c, lie, size, size, near, turn, par, slot * 7.3, this.time.value, -Math.min(0.999, Math.max(0.001, k)));
  }
  flush() {
    for (let i = 0; i < LIVE_MARKS; i++) if (this.fresh[i] && --this.fresh[i] === 0) { this.at[4].setXY(i, -99, 1); this.dirty = true; }
    this.mesh.visible = this.time.value <= this.until; if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; }
  }
}
