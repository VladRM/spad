/**
 * The golden signs of what is coming. Each attack has its own shape, readable from three metres without a word:
 *   stab    a clock on the floor that closes; its line thickens when it no longer follows -> get off it
 *   sweep   a band hanging in the air with a hard lower edge, chevrons run the way of the tail -> go under
 *   wave    rings that pulse around the boss (then the travelling ring, hazards.ts)      -> go over
 *   charge  a broad lane with striped edges, filled by chevrons                          -> aside
 *   claw    a short cone in front of the boss                                            -> away
 *   breath  a narrow lane whose edges close in on the hero, with the aim on his chest    -> shield
 *   scythe  a fan lying on the floor, chevrons run the way of the jet, a low edge at the height of the fire -> over
 *   rain    a clock like that of the stab for every sun                                  -> get off it, again and again
 *   bolt    lines to the chest (index.ts, with arcs and marks)                           -> shield
 * The fill always grows with the time that has passed, so "how long still" can be seen, not counted.
 * How loud they are is decided in guides.ts; for the last fifth of the warning and during the blow only a trace is left. Nothing blinks.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry, type IUniform } from 'three';
import { DIVE, JET, LOW_FIRE } from '../../frame.ts';
import { ATTACK } from '../../sim/tuning.ts';
import type { SolarView, AttackId } from '../../types.ts';
import { clamp, damp, ease, light, u, type U } from '../../../comun/fx/glsl.ts';
import { fading, GUIDE } from '../../../comun/fx/guides.ts';

/** Sizes of the signs = sizes of the rules, so that what is drawn is what hurts. */
const REACH = { stab: ATTACK.stabRadius, near: 2.3, far: ATTACK.sweepReach, arc: ATTACK.sweepArc, charge: DIVE, rain: ATTACK.rainRadius, claw: ATTACK.clawReach, clawArc: ATTACK.clawArc, wave: 3.3 } as const;

/** For the shaders: thickness of lines, glow around them. */
/** This floor is dark and its rings are bronze, not blue as those of level 4: with the same gold the signs would drown in them. So the gold is creamier here, the ground under it darker, and less of the light goes at the end of the warning. */
const HERE = { strength: 1.22, trace: 0.72 } as const;
const SHARED = `
#define GOLD vec3(1., .85, .40)
#define SHADE vec3(.07, .02, .05)
const float LINE = ${GUIDE.line.toFixed(3)}, GLOW = ${GUIDE.glow.toFixed(3)};`;
/** The curtain of the sweep: its place as a share of the hero's distance (just behind him, so that nothing is drawn over him), its height. */
const CURTAIN = { at: 0.97, high: 0.75 } as const;

const FLOOR = 'varying vec2 p; uniform float size; void main() { p = position.xy * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .03, -p.y, 1.); }';
/** p in radii of the circle, +y away from the camera. */
const STAB = `
  varying vec2 p; uniform float k, locked, fade;
  void main() {
    float r = length(p), a = fract(atan(p.x, p.y) / TAU + 1.), aa = fwidth(r) * 1.2; vec4 o = vec4(0.); if (r > 1.9) discard;
    float R = 1., w = (.10 + .05 * locked) * LINE, fill = step(a, k) * step(r, R - w);
    over(o, SHADE, .72 * smoothstep(R + .22, R + .02, r)); over(o, mix(GOLD, DEEP, .35 + .5 * locked), fill * mix(.50, .62, locked)); over(o, GOLD, .16 * step(r, R - w));
    float hand = abs(fract(a - k + .5) - .5) * TAU * r; over(o, CREAM, (1. - locked) * smoothstep(.05 * LINE, .03 * LINE, hand) * step(r, R - w) * step(.001, k));
    float far = mix(1.85, 1., k), ring = band(r, far - .05 * LINE, far, aa); over(o, GOLD, ring * (1. - locked) * smoothstep(0., .2, k) * .9);
    over(o, mix(GOLD, CREAM, .25 + .35 * locked), band(r, R - w, R, aa));
    // locked: four small wedges point at it from outside, the place is fixed
    vec2 q = abs(p); if (q.y > q.x) q = q.yx; float from = 1.16 - .08 * locked, tooth = max(q.x - from - .26, max(from - q.x, q.y - (q.x - from) * .5)); over(o, SHADE, locked * .5 * smoothstep(.05, .0, tooth)); over(o, mix(GOLD, CREAM, .5), locked * .85 * smoothstep(aa, -aa, tooth));
    gl_FragColor = o * fade;
  }`;
/** Lane from the boss (y = 0) to its end (y = len); x across, in units. broad 1: chevrons over the whole width and striped edges; 0: only two edges (that of the breath). */
const LANE_V = 'varying vec2 p; uniform float len, half1; void main() { p = vec2(position.x * (half1 + .5), (position.y * .5 + .5) * (len + .8) - .2); gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .03, p.y, 1.); }';
const LANE = `
  varying vec2 p; uniform float k, len, half1, fade, time, locked; uniform int broad;
  void main() {
    float x = abs(p.x), aa = fwidth(p.x) * 1.2, ab = fwidth(p.y) * 1.2, ends = smoothstep(.0, .5, p.y) * smoothstep(len + .3, len - .1, p.y), front = k * (len + .4), on = smoothstep(front + ab, front - ab, p.y); vec4 o = vec4(0.);
    if (broad == 1) {
      over(o, SHADE, .5 * smoothstep(half1 + .3, half1 - .05, x) * ends); over(o, DEEP, (.14 + .34 * on) * step(x, half1) * ends);
      float c = fract((p.y + x * .62) / 1.55 - time * 1.1), v = band(c, .0, .42 * LINE, ab / 1.55); over(o, mix(GOLD, CREAM, .2 * on), v * (.30 + .5 * on) * step(x, half1 - .42) * ends);
      float stripe = step(.5, fract((p.y + p.x) * 1.1)), edge = .14 * LINE * (1. + .4 * locked); over(o, mix(SHADE, mix(GOLD, CREAM, .3 * locked), stripe), smoothstep(aa, -aa, abs(x - half1 + edge) - edge) * ends);
      float wall = band(p.y, len - .35 * LINE, len - .02, ab); over(o, CREAM, wall * step(x, half1) * (.4 + .6 * k)); over(o, CREAM, .75 * band(p.y, front - .16 * LINE, front, ab) * step(x, half1 - .3) * ends);
    } else {
      ends *= smoothstep(1.6, 2.6, p.y); over(o, SHADE, .62 * smoothstep(half1 + .3, half1 - .05, x) * ends); over(o, DEEP, (.10 + .24 * on + .10 * locked) * step(x, half1) * ends);
      float dash = mix(.6, 1., max(locked, smoothstep(.62, .55, fract(p.y * .8 - time * .85)))), w = (.11 + .09 * locked) * LINE; over(o, mix(GOLD, CREAM, .3 * locked), (.8 + .2 * locked) * dash * smoothstep(aa, -aa, abs(x - half1 + w) - w) * ends);
      over(o, CREAM, .75 * band(p.y, front - .16 * LINE, front, ab) * step(x, half1 - .12) * ends);
    }
    gl_FragColor = o * fade;
  }`;
/** Cone in front of the boss; polar, 0 = straight ahead (+z of the group). */
const CONE_V = 'varying vec2 p; uniform float size; void main() { p = vec2(position.x, -position.y) * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .035, p.y, 1.); }';
const CONE = `
  varying vec2 p; uniform float k, far, half1, fade, time, way;
  void main() {
    float r = length(p), a = atan(p.x, p.y), aa = fwidth(r) * 1.2, side = (half1 - abs(a)) * r, inside = smoothstep(-aa, aa, min(side, far - r)) * smoothstep(1.9, 2.5, r); vec4 o = vec4(0.); if (p.y < 0. || r > far + .4) discard;
    float near = 1.9, R = mix(near, far, k); over(o, SHADE, .66 * smoothstep(-.35, .1, min(side, far - r)) * smoothstep(1.9, 2.5, r)); over(o, DEEP, inside * (.18 + .32 * step(r, R)));
    float s = a * way / half1; for (int i = 0; i < 3; i++) { float c = near + 1. + float(i) * .85 + .25 * s, run = fract(time * .95) * 2.6 - 1.3, on = smoothstep(run - 1.1, run, s) * step(s, run); over(o, CREAM, .7 * inside * on * smoothstep(.13 * LINE, .08 * LINE, abs(r - c))); }
    over(o, mix(GOLD, CREAM, k * .3), inside * max(band(r, far - .24 * LINE, far, aa), smoothstep(.22 * LINE, .16 * LINE, side))); over(o, CREAM, .8 * inside * band(r, R - .13 * LINE, R, aa));
    gl_FragColor = o * fade;
  }`;
/** Rings that breathe around the boss: first drawn in, then ever faster outwards. */
const PULSE = `
  varying vec2 p; uniform float k, rad, fade, time, beat;
  void main() {
    float r = length(p), aa = fwidth(r) * 1.2; vec4 o = vec4(0.); if (r > rad * 2.) discard;
    float b = .5 + .5 * sin(beat), R = rad * (1. + .06 * b), w = (.28 + .16 * k + .06 * b) * LINE; over(o, SHADE, .5 * band(r, R - w - .15, R + .3, .12)); over(o, DEEP, (.18 + .3 * k) * smoothstep(rad * .4, R, r) * step(r, R));
    over(o, mix(GOLD, CREAM, .15 + .3 * b * k), band(r, R - w, R, aa));
    float out1 = fract(beat / TAU); for (int i = 0; i < 2; i++) { float f = fract(out1 + float(i) * .5), q = rad + f * rad * .95; over(o, SHADE, .4 * (1. - f) * band(r, q - .16, q + .1, .05)); over(o, GOLD, (1. - f) * (.60 + .35 * k) * band(r, q - .14 * LINE, q, aa)); }
    for (int i = 0; i < 1; i++) { float q = atan(p.y, p.x) / TAU * 16., m = abs(fract(q) - .5), y = r - R - .30 - .25 * b; float d = max(m * TAU * r / 16. - .22 + y * .42, max(-y, y - .5)); over(o, SHADE, .7 * smoothstep(.09, .0, d)); over(o, CREAM, smoothstep(aa, -aa, d) * (.35 + .4 * k)); }
    gl_FragColor = o * fade;
  }`;
/** part 0: the fan at the height of the tail, from the boss to the curtain; part 1: the curtain behind the hero, its lower edge is where the tail passes. */
const SWEEP_V = `
  attribute float part; varying vec2 q; varying float what; uniform float near, far, half1, high;
  void main() { q = vec2(position.x, position.y * .5 + .5); what = part; float a = q.x * half1, r = part < .5 ? mix(near, far, q.y) : far, y = part < .5 ? 0. : q.y * high; gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, y, cos(a) * r, 1.); }`;
const SWEEP = `
  varying vec2 q; varying float what; uniform float k, fade, time, half1, near, far, way, pass, high;
  void main() {
    float s = q.x * way, ends = smoothstep(1., .93, abs(q.x)), grow = smoothstep(k * 2.9 - 1. + .1, k * 2.9 - 1., s), len = s * half1 * 6.4; vec4 o = vec4(0.);
    float hot = 0., left = 1.; if (pass > -1.5) { float d = pass - s; hot = exp(-pow(max(d, 0.) * 5., 1.)) * step(0., d); left = d > 0. ? hot : 1.; grow = 1.; }
    if (what < .5) {
      float y = q.y * (far - near), w = far - near, e = min(y, w - y), aa = fwidth(y) * 1.2, c = fract((len - abs(q.y - .5) * w * .55) / 1.9 - time * 1.2), v = band(c, .0, .36 * LINE, fwidth(len) / 1.9 + .01);
      over(o, SHADE, .42); over(o, DEEP, .16 + .16 * k); over(o, GOLD, .7 * v * smoothstep(.2, .4, e)); over(o, GOLD, .7 * smoothstep(.16 * LINE + aa, .16 * LINE - aa, y)); over(o, CREAM, hot * .5);
      o *= mix(.55, .8, k);
    } else {
      float y = q.y * high, aa = fwidth(y) * 1.2, up = 1. - q.y, c = fract((len - y * .8) / 1.3 - time * 1.7), v = band(c, .0, .4 * LINE, .03);
      over(o, SHADE, .35 * up); over(o, DEEP, (.22 + .18 * k) * up * up); over(o, GOLD, .50 * v * up * smoothstep(.1, .2, y)); over(o, SHADE, .9 * smoothstep(.20, .12, y)); over(o, CREAM, smoothstep(.13 * LINE + aa, .13 * LINE - aa, y)); add(o, GOLD, .5 * GLOW * exp(-y * 4.)); over(o, CREAM, .5 * hot * up);
    }
    gl_FragColor = o * ends * fade * left * grow;
  }`;

/** The sister of the sweep that lies on the floor: the same fan and chevrons, and a curtain that stands on the floor and ends, hard, at the height of the fire: be above this line. */
const SCYTHE = `
  varying vec2 q; varying float what; uniform float k, fade, time, half1, near, far, way, pass, high;
  void main() {
    float s = q.x * way, ends = smoothstep(1., .93, abs(q.x)), grow = smoothstep(k * 2.9 - 1. + .1, k * 2.9 - 1., s), len = s * half1 * 6.4; vec4 o = vec4(0.);
    float hot = 0., left = 1.; if (pass > -1.5) { float d = pass - s; hot = exp(-max(d, 0.) * 5.) * step(0., d); left = d > 0. ? 0. : 1.; grow = 1.; }
    if (what < .5) {
      float w = far - near, y = q.y * w, e = min(y, w - y), aa = fwidth(y) * 1.2, c = fract((len - abs(q.y - .5) * w * .55) / 1.9 - time * 1.2), v = band(c, .0, .36 * LINE, fwidth(len) / 1.9 + .01);
      over(o, SHADE, .58); over(o, DEEP, .20 + .20 * k); over(o, GOLD, .9 * v * smoothstep(.2, .4, e)); over(o, GOLD, .7 * smoothstep(.16 * LINE + aa, .16 * LINE - aa, y));
    } else {
      float y = q.y * high, d = high - y, aa = fwidth(y) * 1.2, c = fract((len + y * .8) / 1.3 - time * 1.7), v = band(c, .0, .4 * LINE, .03);
      over(o, SHADE, .40); over(o, DEEP, .30 + .20 * k); over(o, GOLD, .60 * v * smoothstep(.1, .2, d)); over(o, SHADE, .9 * smoothstep(.17, .11, d)); over(o, CREAM, smoothstep(.12 * LINE + aa, .12 * LINE - aa, d));
    }
    gl_FragColor = o * ends * fade * left * grow;
  }`;

/** One sign: comes and goes softly, can fade while the next one is already there. */
class Sign {
  readonly root = new Group(); readonly u: U; private on = false; private fade = 0; private left = 1;
  constructor(time: IUniform<number>, own: U, vertex: string, fragment: string, g: BufferGeometry, pull = 6, private readonly loud = 1) {
    this.u = { ...own, k: u(0), fade: u(0), time }; const m = new Mesh(g, light(this.u, vertex, SHARED + fragment, { pull })); m.frustumCulled = false; m.renderOrder = 2; this.root.add(m); this.root.visible = false;
  }
  get seen() { return this.fade > 0; }
  /** k: share of the warning that has passed. */
  show(x: number, z: number, turn: number, k: number) { this.on = true; this.root.position.set(x, 0, z); this.root.rotation.y = turn; this.u.k.value = k; this.left = 1 - (1 - HERE.trace) * (1 - fading(k)) / (1 - GUIDE.trace); }
  update(dt: number) {
    this.fade = this.on ? Math.min(1, this.fade + dt / GUIDE.in) : Math.max(0, this.fade - dt / GUIDE.out); this.on = false; this.root.visible = this.fade > 0; this.u.fade.value = ease(this.fade) * this.left * GUIDE.strength * HERE.strength * this.loud;
  }
  clear() { this.fade = 0; this.on = false; this.root.visible = false; }
}

const PASS_OFF = -9;
export class Signs {
  readonly root = new Group();
  private readonly all: Record<Exclude<AttackId, 'bolt' | 'rain'>, Sign>; private readonly suns: Sign[] = []; private readonly list: Sign[]; private locked = 0; private beat = 0; private sx = 0; private sz = 0; private readonly time: IUniform<number>;
  constructor(time: IUniform<number>) {
    this.time = time; const q = new PlaneGeometry(2, 2), sweep = sweepGeometry();
    this.all = {
      stab: new Sign(time, { size: u(1.9), locked: u(0) }, FLOOR, STAB, q),
      sweep: new Sign(time, { near: u(2), far: u(6), half1: u(1.5), high: u(CURTAIN.high), way: u(1), pass: u(PASS_OFF) }, SWEEP_V, SWEEP, sweep, 0, GUIDE.air),
      wave: new Sign(time, { size: u(6.8), rad: u(3.3), beat: u(0) }, FLOOR, PULSE, q, 6, GUIDE.air),
      charge: new Sign(time, { len: u(10), half1: u(2.5), broad: u(1), locked: u(0) }, LANE_V, LANE, q),
      claw: new Sign(time, { size: u(6), far: u(5), half1: u(0.8), way: u(1) }, CONE_V, CONE, q),
      breath: new Sign(time, { len: u(10), half1: u(JET), broad: u(0), locked: u(0) }, LANE_V, LANE, q),
      scythe: new Sign(time, { near: u(2.9), far: u(7), half1: u(1.5), high: u(LOW_FIRE), way: u(1), pass: u(PASS_OFF) }, SWEEP_V, SCYTHE, sweep, 4, GUIDE.air),
    };
    for (let i = 0; i < 3; i++) this.suns.push(new Sign(time, { size: u(1.9), locked: u(0) }, FLOOR, STAB, q));
    this.list = [...Object.values(this.all), ...this.suns]; for (const s of this.list) this.root.add(s.root); this.all.scythe.root.children[0].position.y = 0.03; for (const s of this.suns) s.root.scale.setScalar(REACH.rain);
    this.all.sweep.root.children[0].position.y = GUIDE.duck.tail; this.all.sweep.root.children[0].renderOrder = 6;
  }
  clear() { for (const s of this.list) s.clear(); this.locked = 0; }
  update(v: SolarView, dt: number) {
    const a = v.boss.attack, b = v.boss, h = v.hero, all = this.all, R = REACH;
    if (a?.id === 'rain') this.rain(v, dt);
    else if (a && a.id !== 'bolt') {
      const k = a.stage === 'warn' ? a.k : 1, on = a.stage === 'warn' || a.stage === 'hit' && a.id !== 'wave', s = all[a.id].u;
      this.locked = !a.locked ? 0 : all[a.id].seen ? damp(this.locked, 1, 9, dt) : 1;                // the place is fixed: the line thickens, calmly
      const dx = a.x - b.x, dz = a.z - b.z, far = Math.hypot(dx, dz), dir = far > 0.05 ? Math.atan2(dx, dz) : b.yaw;
      if (on) switch (a.id) {
        case 'stab': all.stab.show(a.x, a.z, h.theta, k); s.locked.value = this.locked; all.stab.root.scale.setScalar(R.stab); break;
        case 'sweep': { const w = a.side === 'R' ? -1 : 1; all.sweep.show(b.x, b.z, b.yaw, k); s.near.value = R.near; s.far.value = clamp(h.r * CURTAIN.at, R.near + 0.4, R.far); s.half1.value = R.arc; s.way.value = w; s.pass.value = a.stage === 'hit' ? a.k * 2 - 1 : PASS_OFF; break; }
        case 'wave': this.beat += dt * (4 + 6 * k); s.beat.value = this.beat; s.rad.value = R.wave; s.size.value = R.wave * 2; all.wave.show(b.x, b.z, h.theta, k); break;
        // During the run the lane stays where it was: it is drawn from the place he started from.
        case 'charge': if (a.stage === 'warn') { this.sx = b.x; this.sz = b.z; s.len.value = far + 2; } s.half1.value = R.charge; s.locked.value = this.locked; all.charge.show(this.sx, this.sz, a.stage === 'warn' ? dir : Math.atan2(a.x - this.sx, a.z - this.sz), k); break;
        // Its edges come in from both sides until they stand where the fire will be.
        case 'breath': s.len.value = Math.max(far, h.r + 2); s.half1.value = JET * (1 + 0.9 * (1 - ease(k * 1.5))); s.locked.value = this.locked; if (a.stage === 'warn') all.breath.show(b.x, b.z, a.dir, k); break;
        case 'scythe': { const w = a.side === 'R' ? -1 : 1; all.scythe.show(b.x, b.z, b.yaw, k); s.far.value = Math.max(4, h.r * CURTAIN.at); s.half1.value = ATTACK.scytheArc; s.way.value = w; s.pass.value = a.stage === 'hit' ? a.k * 2 - 1 : PASS_OFF; break; }
        case 'claw': s.far.value = R.claw; s.half1.value = R.clawArc; s.way.value = a.side === 'R' ? -1 : 1; all.claw.show(b.x, b.z, b.yaw, k); break;
      }
    } else this.locked = 0;
    for (const s of this.list) s.update(dt);
  }
  /** One clock for every sun that falls, and one that follows the hero while the next is aimed. */
  private rain(v: SolarView, dt: number) {
    const a = v.boss.attack!, h = v.hero; let i = 0, aimed = a.stage !== 'warn'; this.locked = a.locked ? damp(this.locked, 1, 9, dt) : 0;
    for (const m of v.hazards) if (m.kind === 'meteor' && i < 3) { const own = a.stage === 'warn' && Math.hypot(m.x - a.x, m.z - a.z) < 0.4, s = this.suns[this.slot(m.id)]; if (own) aimed = true; s.u.locked.value = own ? this.locked : 1; s.show(m.x, m.z, h.theta, own ? clamp(1 - (1 - m.k) * ATTACK.fall / Math.max(ATTACK.fall, a.len)) : 1); i++; }
    if (!aimed) { const s = this.suns[this.next]; s.u.locked.value = this.locked; s.show(a.x, a.z, h.theta, a.k); }
  }
  private next = 0; private readonly ids = [-1, -1, -1];
  private slot(id: number) { let i = this.ids.indexOf(id); if (i < 0) { i = this.next; this.ids[i] = id; this.next = (i + 1) % 3; } return i; }
  /** Everything visible once, so that all shaders exist before the fight. */
  warm(on: boolean) { for (const s of this.list) s.root.visible = on; }
}
function sweepGeometry() {
  const N = 56, P: number[] = [], part: number[] = [], idx: number[] = [];
  for (let w = 0; w < 2; w++) for (let i = 0; i <= N; i++) { const n = P.length / 3; P.push(i / N * 2 - 1, -1, 0, i / N * 2 - 1, 1, 0); part.push(w, w); if (i) idx.push(n - 2, n - 1, n, n - 1, n + 1, n); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); return g;
}
