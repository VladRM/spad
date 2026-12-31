/**
 * Golden signs of what is coming on the plate, readable from three metres without a word. Same language as in the fight with the scorpion (src/act/view/fx/signs.ts):
 *   zap    a clock on the plate that closes; four wedges bite in when it no longer follows       -> step out of it (or raise the sword)
 *   flea   a small ring that closes on the place where it will land                              -> aside, or cut it
 *   crate  a lane across the plate with fat arrows, as wide as the crate                         -> jump, or cut it
 *   fall   a broad lane with striped edges from the mast to the hero                             -> cut it, or aside
 *   wave   arrows run over the whole plate towards him, then a bright wall of its true height    -> jump
 *   tail   a band in the air with a hard lower edge, chevrons run its way, its shadow below      -> duck
 * The fill always grows with the time that has passed. Everything in plate coordinates.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry, type IUniform } from 'three';
import { clamp, damp, light, u, type U } from '../../../act/view/fx/glsl.ts';
import { MASTS, PLATE } from '../../frame.ts';
import type { Threat, TitanView } from '../../types.ts';

const FLAT = 'varying vec2 p; uniform float size; void main() { p = position.xy * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .05, -p.y, 1.); }';
/** p in radii, +y away from the camera. small: the ring of the flea, without fill and hand. */
const CLOCK = `
  varying vec2 p; uniform float k, snap, locked, fade, time, small;
  void main() {
    float r = length(p), a = fract(atan(p.x, p.y) / TAU + 1.), aa = fwidth(r) * 1.2; vec4 o = vec4(0.); if (r > 1.9) discard;
    float R = 1. + .18 * snap, w = .11 + .06 * locked + .10 * snap, fill = step(a, k) * step(r, R - w) * (1. - small), hot = max(snap, locked * (.5 + .5 * sin(time * 30.)));
    over(o, SHADE, .6 * smoothstep(R + .22, R + .02, r)); over(o, mix(GOLD, DEEP, .3 + .5 * locked), fill * mix(.6, .85, locked)); over(o, GOLD, .14 * step(r, R - w));
    float hand = abs(fract(a - k + .5) - .5) * TAU * r; over(o, CREAM, (1. - locked) * (1. - small) * smoothstep(.06, .035, hand) * step(r, R - w) * step(.001, k));
    float far = mix(1.85, 1., k), ring = band(r, far - .06, far, aa); over(o, SHADE, .4 * band(r, far - .1, far + .04, .03) * (1. - locked)); over(o, GOLD, ring * (1. - locked) * smoothstep(0., .15, k));
    over(o, mix(GOLD, CREAM, .25 + .75 * hot), band(r, R - w, R, aa)); if (small > .5) { over(o, mix(GOLD, DEEP, .3), .55 * step(r, R - w)); over(o, CREAM, smoothstep(.30, .26, r)); }
    vec2 q = abs(p); if (q.y > q.x) q = q.yx; float e = 1.02 - .3 * (1. - snap), tooth = max(q.x - 1.5, max(e - q.x, q.y - (q.x - e) * .6)); over(o, SHADE, locked * .8 * smoothstep(.07, .0, tooth)); over(o, vec3(1., .98, .86), locked * smoothstep(aa, -aa, tooth));
    add(o, CREAM, snap * .8 * exp(-abs(r - R) * 5.) * smoothstep(1.9, 1.5, r));
    gl_FragColor = o * fade;
  }`;
/** Lane from its start (y = 0) to its end (y = len); x across, in units. look 0: fat arrows, 1: broad with striped edges, 2: rows of chevrons over the whole plate. */
const LANE_V = 'varying vec2 p; uniform float len, half1; void main() { p = vec2(position.x * (half1 + .5), (position.y * .5 + .5) * (len + .8) - .2); gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .05, p.y, 1.); }';
const LANE = `
  varying vec2 p; uniform float k, len, half1, fade, time, look;
  void main() {
    float x = abs(p.x), aa = fwidth(p.x) * 1.2, ab = fwidth(p.y) * 1.2, ends = smoothstep(.0, .5, p.y) * smoothstep(len + .3, len - .1, p.y), front = k * (len + .4), on = smoothstep(front + ab, front - ab, p.y); vec4 o = vec4(0.);
    if (look > 1.5) {
      float m = abs(fract(p.x / 2.88 + .5) - .5) * 2.88, c = fract((p.y + m * .8) / 2.6 - time * 1.1), v = band(c, .0, .26, ab / 2.6) * smoothstep(1.25, 1.15, m) * ends; over(o, SHADE, .45 * band(c, -.05, .31, .04) * smoothstep(1.35, 1.2, m) * ends * (.4 + .6 * on)); over(o, mix(GOLD, CREAM, .4 * on), v * (.30 + .6 * on));
    } else if (look > .5) {
      over(o, SHADE, .5 * smoothstep(half1 + .3, half1 - .05, x) * ends); over(o, DEEP, (.14 + .34 * on) * step(x, half1) * ends);
      float c = fract((p.y + x * .62) / 1.55 - time * 1.5), v = band(c, .0, .42, ab / 1.55); over(o, mix(GOLD, CREAM, .35 * on), v * (.35 + .6 * on) * step(x, half1 - .42) * ends);
      float stripe = step(.5, fract((p.y + p.x) * 1.1)); over(o, mix(SHADE, GOLD, stripe), smoothstep(aa, -aa, abs(x - half1 + .14) - .14) * ends); over(o, vec3(1.), .9 * band(p.y, front - .16, front, ab) * step(x, half1 - .3) * ends);
    } else {
      over(o, SHADE, .42 * smoothstep(half1 + .15, half1 - .1, x) * ends); over(o, DEEP, .24 * on * step(x, half1) * ends);
      float dash = smoothstep(.62, .55, fract(p.y * .8 - time * 1.2)); over(o, GOLD, dash * smoothstep(aa, -aa, abs(x - half1 + .05) - .055) * ends);
      float cell = 2.1, y = mod(p.y - time * 2.6, cell), f = half1 / 1.1, X = x / f, head = max(.95 - y, X * 1.05 + (y - 1.85)), stem = max(X - .27, max(.12 - y, y - 1.05)), d = min(max(head, y - 1.9), stem);
      float s = smoothstep(.0, .8, p.y - .2) * ends * (.5 + .5 * on); over(o, SHADE, s * .9 * smoothstep(.13, .02, d)); over(o, mix(GOLD, CREAM, .5 * on), s * smoothstep(ab, -ab, d));
    }
    gl_FragColor = o * fade;
  }`;
/** part 0: the wall (y 0..1 = 0..h); part 1: light on the plate before (y > .72) and behind it. x runs over the width of the plate. */
const CREST_V = `
  attribute float part; uniform float half1, h, time; varying vec3 q; varying float what;
  void main() {
    float x = position.x * half1, y = position.y, z = part < .5 ? .16 * y : (y - .72) * 2.6, H = part < .5 ? y * h * (1. + .12 * (vn(position.x * 46. + floor(time * 16.) * 5.1) - .3) * step(.9, y)) : 0.;
    q = vec3(x, y, position.x); what = part; gl_Position = projectionMatrix * modelViewMatrix * vec4(x, H + .04, z, 1.);
  }`;
const CREST_F = `
  uniform float time, fade, h, rise; varying vec3 q; varying float what;
  void main() {
    vec4 o = vec4(0.); float y = q.y, ends = smoothstep(1., .97, abs(q.z));
    if (what < .5) {
      float aa = fwidth(y) * 1.2, st = floor(time * 14.), z = abs(fract(q.x * .55 + (vn(y * 4. + st * 3.1 + floor(q.x * .55) * 7.) - .5) * .7) - .5), z2 = abs(fract(q.x * 1.3 + .4 + (vn(y * 5. + st * 5.7 + floor(q.x * 1.3 + .4) * 3.) - .5) * .8) - .5);
      over(o, DEEP, .72); over(o, GOLD, .8 * smoothstep(.1, .95, y)); over(o, CREAM, smoothstep(.09, .04, z)); over(o, CREAM, .7 * smoothstep(.10, .04, z2) * smoothstep(.75, .4, y));
      over(o, SHADE, .6 * band(y, .66, .76, .03)); over(o, vec3(1., .99, .9), smoothstep(.76 - aa, .76 + aa, y)); over(o, CREAM, smoothstep(.10, .04, y)); o *= mix(.55, 1., rise);
    } else {
      float b = y > .72 ? smoothstep(1., .72, y) : smoothstep(0., .72, y); over(o, SHADE, .5 * smoothstep(1., .9, y) * step(.72, y)); over(o, GOLD, b * b * .8); add(o, DEEP, b * .35);
      float wave = band(fract(y * 3. - time * 3.), .0, .22, .05) * step(y, .7); over(o, GOLD, wave * b * .5);
    }
    gl_FragColor = o * fade * ends;
  }`;
/** part 0: a shelf at the height of the tail behind the hero; part 1: the curtain above its lower edge; part 2: the shadow on the plate. x -1..1 over the plate. */
const TAIL_V = `
  attribute float part; uniform float half1, y0; varying vec2 q; varying float what, X;
  void main() { q = vec2(position.x, position.y * .5 + .5); what = part; X = position.x * half1; vec3 p = part < .5 ? vec3(X, y0, mix(-1.7, -.25, q.y)) : part < 1.5 ? vec3(X, y0 + q.y * .9, -.25) : vec3(X, .05, mix(-1.5, 1.3, q.y)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
const TAIL = `
  varying vec2 q; varying float what, X; uniform float k, fade, time, half1, way, at, passing;
  void main() {
    float s = X * way, ends = smoothstep(1., .93, abs(q.x)), grow = passing > .5 ? 1. : smoothstep(k * 2.9 - 1. + .1, k * 2.9 - 1., s / half1), d = at * way - s, hot = passing > .5 ? exp(-max(d, 0.) * 1.3) * step(0., d) : 0., left = passing > .5 && d > 0. ? hot : 1.; vec4 o = vec4(0.);
    if (what < .5) { float c = fract((s + abs(q.y - .5) * 1.1) / 1.9 - time * 1.7), v = band(c, .0, .36, fwidth(s) / 1.9 + .01); over(o, SHADE, .3); over(o, DEEP, .16 + .2 * k); over(o, mix(GOLD, CREAM, .3 * k), .7 * v * smoothstep(0., .2, q.y)); over(o, vec3(1.), hot * .8); }
    else if (what < 1.5) {
      float y = q.y * .9, aa = fwidth(y) * 1.2, up = 1. - q.y, c = fract((s + abs(y - .5) * 1.1) / 1.5 - time * 2.2), v = band(c, .0, .38, .03);
      over(o, SHADE, .5 * up); over(o, DEEP, (.30 + .25 * k) * up); over(o, SHADE, .5 * band(c, -.06, .44, .04) * up); over(o, mix(GOLD, CREAM, .3 * k), .95 * v * smoothstep(1., .75, q.y) * smoothstep(.12, .2, y)); over(o, SHADE, .8 * smoothstep(.22, .15, y)); over(o, mix(CREAM, vec3(1.), k), smoothstep(.12 + aa, .12 - aa, y)); add(o, GOLD, .5 * exp(-y * 4.)); over(o, vec3(1.), hot * up);
    } else { float e = min(q.y, 1. - q.y), body = passing > .5 ? exp(-pow((X - at) / 2.2, 2.)) : 0.; over(o, vec3(.02, .01, .05), (.22 + .25 * k) * smoothstep(0., .35, e) + .5 * body * smoothstep(0., .4, e)); over(o, GOLD, .55 * smoothstep(.05, .02, abs(e - .06)) * step(.3, fract(s * .7 - time * 1.4))); }
    gl_FragColor = o * ends * fade * left * grow;
  }`;

/** One sign: appears quickly, leaves quickly, can fade while the next one is already there. */
class Sign {
  readonly root: Mesh; readonly u: U; private on = false; private fade = 0;
  constructor(time: IUniform<number>, own: U, vertex: string, fragment: string, g: BufferGeometry, pull = 6, order = 2) { this.u = { ...own, k: u(0), fade: u(0), time }; this.root = new Mesh(g, light(this.u, vertex, fragment, { pull })); this.root.frustumCulled = false; this.root.renderOrder = order; this.root.visible = false; }
  get busy() { return this.on; }
  show(x: number, z: number, turn: number, k: number) { this.on = true; this.root.position.set(x, 0, z); this.root.rotation.y = turn; this.u.k.value = k; return this.u; }
  update(dt: number) { this.fade = this.on ? Math.min(1, this.fade + dt * 9) : Math.max(0, this.fade - dt * 7); this.on = false; this.root.visible = this.fade > 0; this.u.fade.value = this.fade; }
  clear() { this.fade = 0; this.on = false; this.root.visible = false; }
}
type Of<K extends Threat['kind']> = Extract<Threat, { kind: K }>;

export class Signs {
  readonly root = new Group(); private readonly clocks: Sign[]; private readonly lanes: Sign[]; private readonly crests: Sign[]; private readonly rows: Sign; private readonly tail: Sign; private readonly all: Sign[]; private snap = 0; private wasLocked = false;
  /** Where the flea will come down: it is known once it jumps. */
  private readonly goal = { id: -1, x: 0 };
  constructor(time: IUniform<number>) {
    const quad = new PlaneGeometry(2, 2), crest = crestGeometry(), clock = () => new Sign(time, { size: u(1.9), snap: u(0), locked: u(0), small: u(0) }, FLAT, CLOCK, quad), lane = () => new Sign(time, { len: u(9), half1: u(1), look: u(0) }, LANE_V, LANE, quad), wall = () => new Sign(time, { half1: u(PLATE.half), h: u(0.5), rise: u(1) }, CREST_V, CREST_F, crest, 3, 5);
    this.clocks = [clock(), clock(), clock()]; this.lanes = [lane(), lane()]; this.crests = [wall(), wall()]; this.rows = lane(); this.tail = new Sign(time, { half1: u(PLATE.half + 1.4), y0: u(1.2), way: u(1), at: u(0), passing: u(0) }, TAIL_V, TAIL, tailGeometry(), 2, 3);
    this.all = [...this.clocks, ...this.lanes, ...this.crests, this.rows, this.tail]; for (const s of this.all) this.root.add(s.root);
  }
  lock() { this.snap = 1; }
  clear() { for (const s of this.all) s.clear(); this.snap = 0; this.wasLocked = false; this.goal.id = -1; }
  warm(on: boolean) { for (const s of this.all) s.root.visible = on; }
  private free(list: Sign[]) { for (const s of list) if (!s.busy) return s; return null; }
  /** Where the flea lands: under the hero until it leaps. */
  landing(t: Of<'flea'>, heroX: number) { if (t.stage === 'warn' || this.goal.id !== t.id) { this.goal.id = t.id; this.goal.x = heroX; } return this.goal.x; }
  update(v: TitanView, dt: number) {
    this.snap = damp(this.snap, 0, 7, dt); let locked = false;
    for (const t of v.threats) {
      if (t.stage === 'after') continue; const k = t.stage === 'warn' ? t.k : 1;
      if (t.kind === 'zap') {
        const s = this.free(this.clocks); if (!s) continue; if (t.locked && !this.wasLocked) this.snap = 1; locked ||= t.locked;
        const w = s.show(t.x, 0, 0, k); w.locked.value = +t.locked; w.snap.value = t.locked ? this.snap : 0; w.small.value = 0; s.root.scale.setScalar(t.r);
      } else if (t.kind === 'flea') {
        const s = this.free(this.clocks); if (!s) continue; const w = s.show(this.landing(t, v.hero.x), 0, 0, t.stage === 'warn' ? k * 0.6 : 0.6 + 0.4 * t.k); w.locked.value = w.snap.value = 0; w.small.value = 1; s.root.scale.setScalar(0.75);
      } else if (t.kind === 'crate') {
        const s = this.free(this.lanes); if (!s) continue; const way = Math.sign(t.v) || Math.sign(v.coming || v.tilt) || 1, end = way * PLATE.half, w = s.show(t.x + way * t.size * 0.4, 0, way * Math.PI / 2, k); w.half1.value = t.size / 2 + 0.12; w.look.value = 0; w.len.value = Math.max(0.6, Math.abs(end - t.x)); s.root.scale.setScalar(1);
      } else if (t.kind === 'fall') {
        // From the front edge of the plate under the hero and on to the back; it points away from the foot of the mast.
        const m = MASTS[t.mast], s = this.free(this.lanes); if (!s) continue; const dir = Math.atan2(t.x - m.x, -m.z), z = PLATE.front + 0.2, x = m.x + (t.x - m.x) * (z - m.z) / -m.z, w = s.show(x, z, dir, t.stage === 'warn' ? k : 1); w.half1.value = t.half; w.look.value = 1; w.len.value = (2.6 - z) / Math.cos(dir); s.root.scale.setScalar(1);
      } else if (t.kind === 'wave') {
        const s = this.free(this.crests); if (!s) continue;
        if (t.stage === 'warn') { const w = this.rows.show(0, t.z, 0, k); w.half1.value = PLATE.half - 0.2; w.look.value = 2; w.len.value = -t.z + 1; }
        const w = s.show(0, t.z, 0, k), up = t.stage === 'warn' ? clamp((k - 0.55) / 0.45) : 1; w.h.value = t.h * (0.25 + 0.75 * up); w.rise.value = up;
      } else { const w = this.tail.show(0, 0, 0, k); w.y0.value = t.y; w.way.value = t.side === 'L' ? 1 : -1; w.passing.value = +(t.stage === 'hit'); w.at.value = t.x; }
    }
    this.wasLocked = locked; for (const s of this.all) s.update(dt);
  }
}
function crestGeometry(N = 40) {
  const P: number[] = [], part: number[] = [], idx: number[] = [], rows = [[0, 0], [1, 0], [0, 1], [0.72, 1], [1, 1]];
  for (let i = 0; i <= N; i++) for (const [y, w] of rows) { P.push(i / N * 2 - 1, y, 0); part.push(w); }
  for (let i = 0; i < N; i++) for (const j of [2, 3, 0]) { const a = i * 5 + j, b = a + 5; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return geometry(P, part, idx);
}
function tailGeometry() {
  const P: number[] = [], part: number[] = [], idx: number[] = []; for (const w of [2, 0, 1]) { const n = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); part.push(w); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  return geometry(P, part, idx);
}
function geometry(P: number[], part: number[], idx: number[]) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); return g; }
