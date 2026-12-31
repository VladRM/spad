/**
 * The dark fire and the ball of light where it meets the light of the sword.
 *   Torrent   a ribbon from his jaws to the ball: a core of night, a violet body with burning veins, tongues of ember along its edges. It opens towards the one it is meant for. `weak`: it thins, tears, and pale light shines through; `knock`: a blow runs up it; `win`: the light eats it, from the ball to the jaws.
 *   Ball      white heart, one half his light blue, the other ember; torn rays, sweeping crescents, forked arcs. Measures in radii of the ball.
 *   Wave      over the whole picture, for a moment: a clash lost, a ring of shadow rolls over the edges; a ring of the eclipse breaks, light runs up to the sun and round it; wind, when he has flown by.
 */
import { BufferAttribute, BufferGeometry, Mesh, PlaneGeometry, Vector2, Vector3 } from 'three';
import { light, u } from '../../comun/fx/glsl.ts';
import { quad, SHADOW } from './foes-lib.ts';

const LONG = 40;
export class Torrent {
  readonly mesh: Mesh; readonly un = { time: u(0), from: u(new Vector3()), to: u(new Vector3()), wide: u(new Vector2(0.4, 1.2)), k: u(0), reach: u(0), weak: u(0), knock: u(-1), win: u(-1), rage: u(0) };
  constructor() {
    const g = new PlaneGeometry(1, 2, LONG, 2);
    this.mesh = new Mesh(g, light(this.un, `${SHADOW}
      uniform vec3 from, to; uniform vec2 wide; uniform float time, reach, knock; varying vec2 q; varying float s, W;
      void main() { float x = (position.x + .5) * 1.04, y = position.y; vec4 m = viewMatrix * vec4(from, 1.), n = viewMatrix * vec4(to, 1.); vec2 e = n.xy / -n.z - m.xy / -m.z; float l = length(e); e = l > 1e-4 ? e / l : vec2(0., -1.); vec2 side = vec2(-e.y, e.x); float L = distance(from, to), z = x * reach;
        vec4 c = mix(m, n, z); W = mix(wide.x, wide.y, pow(z, .85)); W *= 1. + .55 * exp(-pow((z - knock) * 5., 2.)) * step(0., knock); s = z * L; q = vec2(x, y * 2.1);
        c.xy += side * (y * 2.1 * W + sin(s * 1.5 - time * 11.) * .16 * z * (1. - z) * 2.); gl_Position = projectionMatrix * lifted(c, mix(.8, 4.4, smoothstep(0., .5, z))); }`, `${SHADOW}
      uniform float time, k, weak, knock, win, rage, reach; varying vec2 q; varying float s, W;
      void main() {
        float x = q.x * reach, run = s * .62 - time * 6.5, a = abs(q.y), sd = q.y < 0. ? 0. : 31.; vec4 o = vec4(0.);
        // the edge: long tongues, swept back, that split off at their ends
        float lag = run + a * 1.5, t1 = ns(vec2(lag * .95, sd + time * .7)), t2 = ns(vec2(lag * 2.6 + 9., sd + 5.)), thin = 1. - .50 * weak, open = smoothstep(0., 1.4, s);
        float R = (1.10 + 1.05 * (t1 - .42) + .42 * (t2 - .5)) * thin; R = max(R, .82 * thin) * mix(.75, 1., open);
        float wy = q.y + .50 * (ns(vec2(run * .8 + 3., q.y * 1.2)) - .5), d = R - a, aa = fwidth(a) * 1.4;
        // tongues that have come loose
        float cell = ns(vec2(lag * 1.5 + 20., q.y * 2.4 + sd)), loose = (cell - .66) * 2.6 - max(0., a - 1.15) * 1.6 - max(0., .6 - a);
        d = max(d, min(loose, .3) * step(R, a));
        float veins = ridge(vec2(run * 1.05, wy * 2.6 + 7.)), v2 = ridge(vec2(run * 2.3 + 5., wy * 5.2)), web = max(smoothstep(.84, .95, veins), .8 * smoothstep(.86, .97, v2));
        add(o, VIOLET, .62 * exp(-max(0., a - R * .7) * 2.) * smoothstep(2.1, 1.3, a) * (1. - .5 * weak)); add(o, EMBER, .20 * exp(-max(0., a - R) * 5.) * smoothstep(2.1, 1.4, a));
        over(o, EMBER, smoothstep(-aa, aa, d)); over(o, HOT, .95 * smoothstep(.05, .11, d) * smoothstep(.30, .19, d) * (.6 + .4 * t2));
        float dark = ns(vec2(run * 1.2, wy * 2.6)) - .5; over(o, vec3(.42, .10, .74), smoothstep(.22, .30, d)); over(o, vec3(.25, .06, .58), smoothstep(.32, .50, d + .35 * dark)); over(o, mix(INK, PLUM, .30 + .5 * t2), .95 * smoothstep(.46, .70, d + .8 * dark));
        over(o, EMBER, web * smoothstep(.10, .25, d) * (.40 + .20 * rage)); over(o, HOT, .45 * max(smoothstep(.945, .985, veins), .8 * smoothstep(.95, .99, v2)) * smoothstep(.10, .25, d));
        // straight from the throat it glows
        over(o, HOT, smoothstep(1.7, .0, s) * smoothstep(.55, .15, a) * .9);
        // now! it tears, pale light in the gaps
        float gap = smoothstep(.98 - .52 * weak, 1.06 - .52 * weak, ns(vec2(run * .75 + 40., wy * 1.7 + 3.))); over(o, ICE, gap * smoothstep(.12, .20, d) * .75); over(o, vec3(1.), gap * smoothstep(.40, .70, d) * .45);
        float hit = knock < 0. ? 0. : exp(-pow((x - knock) * 6., 2.)); over(o, ICE, hit * smoothstep(-.02, .12, d) * .55); over(o, vec3(1.), hit * hit * smoothstep(.35, .8, d) * .5);
        if (win >= 0.) { float e = x - 1. + win * 1.3 + .10 * (t2 - .5), done = smoothstep(-.02, .10, e); over(o, ICE, done * smoothstep(-.06, .05, d)); over(o, vec3(1.), done * smoothstep(.05, .22, d)); o *= 1. - smoothstep(.45, .85, e); }
        gl_FragColor = o * k * smoothstep(1.04, .84, q.x + .11 * a) * smoothstep(1.0, .90, x / max(.02, reach) * (reach < .99 ? 1. : 0.)); }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
  }
}

export class Ball {
  readonly mesh: Mesh; readonly un = { time: u(0), at: u(new Vector3()), size: u(1), k: u(0), way: u(new Vector2(0, 1)), push: u(0), weak: u(0), mine: u(1), big: u(0) };
  constructor() {
    this.mesh = new Mesh(quad(), light(this.un, `${SHADOW} uniform vec3 at; uniform float size; varying vec2 q; void main() { q = position.xy * 4.6; vec4 m = viewMatrix * vec4(at, 1.); m.xy += q * size; gl_Position = projectionMatrix * lifted(m, 4.); }`, `${SHADOW}
      uniform float time, k, push, weak, mine, big; uniform vec2 way; varying vec2 q;
      float rays(float an, float r, float n, float seed, float len, float w) { float tick = floor(time * 11. + seed), x = (an / TAU + seed + tick * .377) * n, i = mod(floor(x), n), h = hash(i + tick * 7.3 + seed * 19.), l = len * (.25 + .75 * h * h), y = r / l; return y > 1. ? -1. : w * (1. - y) * (.4 + h) - abs(fract(x) - .5) * TAU / n * r; }
      /** A crescent that sweeps round on a tilted circle. */
      float sweep(vec2 p, float turn, float flat_, float R, float speed, float seed, out float fade) { float c = cos(turn), s = sin(turn); p = mat2(c, s, -s, c) * p; p.y /= flat_; float r = length(p), a = fract((atan(p.y, p.x) - time * speed) / TAU + seed); fade = smoothstep(.0, .40, a) * smoothstep(.46, .42, a); return .075 * fade - abs(r - R) * mix(flat_, 1., abs(p.x) / max(r, .01)); }
      void main() {
        float r = length(q); if (r > 4.6) discard; vec4 o = vec4(0.); float an = atan(q.y, q.x), aa = fwidth(r) * 1.2, along = dot(q, way) / max(r, .001), his = smoothstep(-.35, .35, along + .25 * (ns(q / max(r, .001) * 2. + vec2(0., time * 3.)) - .5)), soft = smoothstep(4.6, 3., r); vec3 c = mix(ICE, HOT, his), glow = mix(BLUE, EMBER, his);
        vec2 dir = q / max(r, .001); float f = ns(dir * 2.2 + vec2(9., time * 7.)), g = ns(dir * 5. + vec2(time * 9., 3.));
        add(o, glow, .95 * exp(-r * 1.05) * soft); add(o, VIOLET, .28 * exp(-abs(r - 1.7) * 1.6) * soft);
        float d = rays(an, r, 30., .13, 4.2 + push, .085); over(o, c, .85 * smoothstep(-aa, aa, d)); d = rays(an, r, 17., .57, 3.2 + push, .16); over(o, mix(c, vec3(1.), .5), smoothstep(-aa, aa, d));
        float e; d = sweep(q, .5, .42, 2.7, 5.2, .1, e); over(o, ICE, smoothstep(-aa, aa, d)); d = sweep(q, -.9, .5, 2.2, -6.1, .6, e); over(o, mix(VIOLET, vec3(1.), .25), smoothstep(-aa, aa, d)); d = sweep(q, 2.2, .36, 3.2, 4.3, .4, e); over(o, mix(EMBER, HOT, .4), smoothstep(-aa, aa, d)); d = sweep(q, 1.4, .6, 1.8, 7.3, .8, e); over(o, vec3(1.), smoothstep(-aa, aa, d));
        // flat rings of light round the line of the two, when it is the last one
        if (big > .01) { vec2 up = normalize(way * .35 + vec2(0., 1.)), p = vec2(dot(q, vec2(up.y, -up.x)), dot(q, up) / .24); float l = length(p), side = p.y > 0. ? .45 : 1., slope = mix(.24, 1., abs(p.x) / max(l, .01)); for (int i = 0; i < 2; i++) { float R1 = i == 0 ? 3.05 + .12 * sin(time * 9.) : 4.25 + .10 * sin(time * 7. + 2.), w1 = abs(l - R1) * slope, run = .55 + .45 * sin(atan(p.y, p.x) * 3. - time * (i == 0 ? 9. : -7.)); vec3 rc = i == 0 ? ICE : mix(EMBER, HOT, .5); add(o, i == 0 ? BLUE : EMBER, .75 * big * side * exp(-w1 * 7.)); over(o, mix(rc, vec3(1.), .35 * run), big * side * (.45 + .55 * run) * smoothstep(.075 + aa, .03, w1)); } }
        // forked arcs, each lives a twelfth of a second
        float tick = floor(time * 13.); for (int i = 0; i < 4; i++) { float h = hash(float(i) * 3.7 + tick), a0 = h * TAU, l = 1.6 + 1.7 * hash(h * 91.), jag = (ns(vec2(r * 3.2 + h * 40., tick)) - .5) * 1.1 + (ns(vec2(r * 9. + h * 70., tick)) - .5) * .35, w = an - a0 - jag; w -= TAU * floor(w / TAU + .5); float y = abs(w) * r, b = .045 * smoothstep(l, l * .4, r); w += .55 * max(0., r - l * .5); float y2 = r > l * .5 ? abs(w) * r : 9.; y = min(y, y2); if (r < l) { add(o, BLUE, .5 * exp(-y * 9.)); over(o, vec3(.9, .97, 1.), smoothstep(b + aa, b - aa, y)); } }
        float ring = fract(time * 1.6), rr = abs(r - 1. - 2.6 * ring); over(o, c, .7 * (1. - ring) * smoothstep(.05 + aa, .0, rr));
        float M = 1.0 + .26 * (f - .5) + .16 * (g - .5) + .18 * push; over(o, mix(BLUE, EMBER, his), .92 * smoothstep(M + .14, M - .06, r)); over(o, c, smoothstep(M * .86 + .08, M * .86 - .10, r)); float H = (.60 + .14 * (g - .5) + .22 * push + .16 * weak) * mix(.7, 1., mine); over(o, vec3(1.), smoothstep(H + .16, H - .10, r));
        gl_FragColor = o * k; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false;
  }
}

export class Wave {
  readonly mesh: Mesh; private readonly un = { time: u(0), at: u(new Vector2()), k: u(0), mode: u(0), sun: u(new Vector2(0, 5)), power: u(1) }; private left = 0; private long = 0.7;
  constructor() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new Mesh(g, light(this.un, `varying vec2 q; void main() { q = position.xy * vec2(16., 9.); gl_Position = vec4(position.xy, 0., 1.); }`, `${SHADOW} uniform vec2 at, sun; uniform float k, time, mode, power; varying vec2 q;
      void main() {
        if (mode > 1.5) { float x = q.x * power, front = -22. + 62. * k, into = smoothstep(front + 2., front - 7., x) * smoothstep(front - 34., front - 12., x), f = (1. - k * k) * into, bow = q.y + .010 * q.x * q.x * sign(q.y + .01), run = x * .11 - k * 17.;
          float l1 = ns(vec2(run + 60., bow * 2.6 + 40.)), l2 = ns(vec2(run * 1.7 + 90., bow * 6.5 + 90.)), body = ns(vec2(run * .8 + 60., bow * .55 + 29.)), rim = .35 + .65 * smoothstep(1.5, 8., abs(q.y + 1.)); vec4 o = vec4(0.);
          over(o, PLUM * .8, .7 * smoothstep(.46, .80, body) * f * rim); over(o, vec3(.55, .48, .85), .55 * smoothstep(.70, .92, l1) * f * rim); over(o, vec3(.86, .90, 1.), .8 * smoothstep(.82, .96, l2) * f * rim); gl_FragColor = o; return; }
        if (mode > .5) { vec2 p = q - at, w = sun - at; float r = length(p), f = 1. - k, L = max(length(w), .1), R = 27. * (1. - pow(f, 2.4)); vec2 dir = p / max(r, .01); float n = ns(dir * 3.2 + vec2(11., time * .8)), d = abs(r - R - .5 * (n - .5)), t = clamp(dot(p, w) / (L * L), 0., 1.), off = length(p - w * t), up = k * 3.4, go = smoothstep(up, up - .35, t) * smoothstep(1., .45, k); vec4 o = vec4(0.);
          add(o, mix(BLUE, GOLD, smoothstep(2., 15., r)), power * f * (.60 * exp(-d * .9) + .16 * exp(-max(0., R - r) * .22) * step(r, R))); over(o, mix(ICE, CREAM, smoothstep(2., 12., r)), min(1., power) * f * smoothstep(.34 * (.35 + n) * f + .04, .0, d));
          add(o, ICE, power * go * .75 * exp(-off * (1.7 - .4 * power))); over(o, vec3(1.), go * smoothstep(.34 * power, .10 * power, off + .25 * (ns(vec2(t * L * .8 - time * 9. + 90., 4.)) - .5)));
          float e = length(q - sun), ra = ns(normalize(q - sun + .001) * 5. + vec2(9., time * .5)), hit = smoothstep(.22, .34, k); add(o, GOLD, power * hit * f * f * (1.5 * exp(-e * .42) + 1.1 * smoothstep(.55, .85, ra) * exp(-e * .16))); gl_FragColor = o; return; }
        vec2 p = q - at; float r = length(p); vec2 dir = p / max(r, .01); float n = ns(dir * 2.6 + vec2(11., time * 1.5)), m = ns(dir * 7. + vec2(5., r * .5 - time * 6.)), R = 23. * (1. - (1. - k) * (1. - k)) + 3.4 * k * (n - .5), d = r - R, f = 1. - k * k; vec4 o = vec4(0.);
        float body = smoothstep(.0, -.5, d) * smoothstep(-5., -.6, d + 2. * (m - .5)); over(o, PLUM, .60 * body * f); over(o, INK, .72 * body * smoothstep(-4., -.8, d + 2.5 * (m - .5)) * f); float e = abs(d + .15); add(o, VIOLET, .5 * exp(-e * 1.3) * f); over(o, EMBER, .85 * smoothstep(.16 * (.3 + m), .0, e) * f); gl_FragColor = o; }`, { depth: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; this.mesh.visible = false;
  }
  private go(mode: number, long: number, power: number) { this.un.mode.value = mode; this.un.power.value = power; this.left = this.long = long; }
  roll(x: number, y: number) { this.un.at.value.set(x, y); this.go(0, 0.7, 1); }
  /** A ring of the eclipse breaks: from the ball to the sun. */ shine(x: number, y: number, sx: number, sy: number, power: number, long: number) { this.un.at.value.set(x, y); this.un.sun.value.set(sx, sy); this.go(1, long, power); }
  /** Wind across the picture. side: 1 from the left, -1 from the right. */ wind(side: 1 | -1, long = 0.95) { if (this.left > 0 && this.un.mode.value === 1) return; this.go(2, long, side); }
  update(t: number, dt: number) { this.left = Math.max(0, this.left - dt); this.mesh.visible = this.left > 0; this.un.time.value = t % 600; this.un.k.value = 1 - this.left / this.long; }
  clear() { this.left = 0; this.mesh.visible = false; }
}
