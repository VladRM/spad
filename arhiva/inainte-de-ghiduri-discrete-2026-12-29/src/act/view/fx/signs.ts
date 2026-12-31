/**
 * The golden signs of what is coming. Each attack has its own shape, readable from three metres without a word:
 *   stab    a clock on the floor that closes; it snaps when it no longer follows       -> get off it
 *   sweep   a band hanging in the air with a hard lower edge, chevrons run the way of the tail -> go under
 *   wave    rings that pulse around the boss (then the travelling ring, hazards.ts)      -> go over
 *   roll    a narrow lane with single fat arrows                                         -> over or aside
 *   charge  a broad lane with striped edges, filled by chevrons                          -> aside
 *   claw    a short cone in front of the boss                                            -> away
 *   bolt    lines to the chest (index.ts, with arcs and marks)                           -> shield
 * The fill always grows with the time that has passed, so "how long still" can be seen, not counted.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry, type IUniform } from 'three';
import { SWEEP_Y } from '../../frame.ts';
import { ATTACK } from '../../sim/tuning.ts';
import type { ActView, AttackId } from '../../types.ts';
import { clamp, damp, light, u, type U } from './glsl.ts';

/** Sizes of the signs = sizes of the rules, so that what is drawn is what hurts. */
const REACH = { stab: ATTACK.stabRadius, near: 2.3, far: ATTACK.sweepReach, arc: ATTACK.sweepArc, roll: ATTACK.barrelLength / 2, charge: ATTACK.chargeHalf, claw: ATTACK.clawReach, clawArc: ATTACK.clawArc, wave: 3.3 } as const;

const FLOOR = 'varying vec2 p; uniform float size; void main() { p = position.xy * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .03, -p.y, 1.); }';
/** p in radii of the circle, +y away from the camera. */
const STAB = `
  varying vec2 p; uniform float k, snap, locked, fade, time;
  void main() {
    float r = length(p), a = fract(atan(p.x, p.y) / TAU + 1.), aa = fwidth(r) * 1.2; vec4 o = vec4(0.); if (r > 1.9) discard;
    float R = 1. + .16 * snap, w = .10 + .05 * locked + .10 * snap, fill = step(a, k) * step(r, R - w);
    over(o, SHADE, .55 * smoothstep(R + .2, R + .02, r)); over(o, mix(GOLD, DEEP, .35 + .5 * locked), fill * mix(.55, .80, locked)); over(o, GOLD, .16 * step(r, R - w));
    float hand = abs(fract(a - k + .5) - .5) * TAU * r; over(o, CREAM, (1. - locked) * smoothstep(.05, .03, hand) * step(r, R - w) * step(.001, k));
    float far = mix(1.85, 1., k), ring = band(r, far - .05, far, aa); over(o, GOLD, ring * (1. - locked) * smoothstep(0., .2, k) * .9);
    over(o, mix(GOLD, CREAM, .25 + .75 * max(snap, locked * (.5 + .5 * sin(time * 30.)))), band(r, R - w, R, aa));
    // locked: four wedges bite in from outside, the place is fixed
    vec2 q = abs(p); if (q.y > q.x) q = q.yx; float tooth = max(q.x - 1.42 , max(1.02 - .3 * (1. - snap) - q.x, q.y - (q.x - (1.02 - .3 * (1. - snap))) * .55)); over(o, SHADE, locked * .8 * smoothstep(.07, .0, tooth)); over(o, vec3(1., .98, .86), locked * smoothstep(aa, -aa, tooth));
    add(o, CREAM, snap * .8 * exp(-abs(r - R) * 5.) * smoothstep(1.9, 1.5, r));
    gl_FragColor = o * fade;
  }`;
/** Lane from the boss (y = 0) to its end (y = len); x across, in units. broad: chevrons over the whole width and striped edges. */
const LANE_V = 'varying vec2 p; uniform float len, half1; void main() { p = vec2(position.x * (half1 + .5), (position.y * .5 + .5) * (len + .8) - .2); gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .03, p.y, 1.); }';
const LANE = `
  varying vec2 p; uniform float k, len, half1, fade, time, locked; uniform int broad;
  void main() {
    float x = abs(p.x), aa = fwidth(p.x) * 1.2, ab = fwidth(p.y) * 1.2, ends = smoothstep(.0, .5, p.y) * smoothstep(len + .3, len - .1, p.y), front = k * (len + .4), on = smoothstep(front + ab, front - ab, p.y); vec4 o = vec4(0.);
    if (broad == 1) {
      over(o, SHADE, .5 * smoothstep(half1 + .3, half1 - .05, x) * ends); over(o, DEEP, (.14 + .34 * on) * step(x, half1) * ends);
      float c = fract((p.y + x * .62) / 1.55 - time * 1.5), v = band(c, .0, .42, ab / 1.55); over(o, mix(GOLD, CREAM, .35 * on), v * (.35 + .6 * on) * step(x, half1 - .42) * ends);
      float stripe = step(.5, fract((p.y + p.x) * 1.1 - time * .0)); over(o, mix(SHADE, mix(GOLD, CREAM, locked * (.5 + .5 * sin(time * 30.))), stripe), smoothstep(aa, -aa, abs(x - half1 + .14) - .14) * ends);
      float wall = band(p.y, len - .35, len - .02, ab); over(o, CREAM, wall * step(x, half1) * (.4 + .6 * k)); over(o, vec3(1.), .9 * band(p.y, front - .16, front, ab) * step(x, half1 - .3) * ends);
    } else {
      over(o, SHADE, .42 * smoothstep(half1 + .15, half1 - .1, x) * ends); over(o, DEEP, .22 * on * step(x, half1) * ends);
      float dash = smoothstep(.62, .55, fract(p.y * .8 - time * 1.2)); over(o, GOLD, dash * smoothstep(aa, -aa, abs(x - half1 + .05) - .055) * ends);
      float cell = 2.1, y = mod(p.y - time * 2.6, cell), head = max(.95 - y, (x * 1.05 + (y - 1.85))), stem = max(x - .27, max(.12 - y, y - 1.05)), d = min(max(head, y - 1.9), stem);
      float s = smoothstep(.0, .8, p.y - .2) * ends * (.45 + .55 * on); over(o, SHADE, s * .9 * smoothstep(.13, .02, d)); over(o, mix(GOLD, CREAM, .5 * on), s * smoothstep(ab, -ab, d));
    }
    gl_FragColor = o * fade;
  }`;
/** Cone in front of the boss; polar, 0 = straight ahead (+z of the group). */
const CONE_V = 'varying vec2 p; uniform float size; void main() { p = vec2(position.x, -position.y) * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .035, p.y, 1.); }';
const CONE = `
  varying vec2 p; uniform float k, far, half1, fade, time, way;
  void main() {
    float r = length(p), a = atan(p.x, p.y), aa = fwidth(r) * 1.2, side = (half1 - abs(a)) * r, inside = smoothstep(-aa, aa, min(side, far - r)) * smoothstep(1.9, 2.5, r); vec4 o = vec4(0.); if (p.y < 0. || r > far + .4) discard;
    float near = 1.9, R = mix(near, far, k); over(o, SHADE, .5 * smoothstep(-.3, .1, min(side, far - r)) * smoothstep(1.9, 2.5, r)); over(o, DEEP, inside * (.2 + .4 * step(r, R)));
    float s = a * way / half1; for (int i = 0; i < 3; i++) { float c = near + 1. + float(i) * .85 + .25 * s, run = fract(time * 1.3) * 2.6 - 1.3, on = smoothstep(run - 1.1, run, s) * step(s, run); over(o, CREAM, inside * on * smoothstep(.13, .08, abs(r - c))); }
    over(o, mix(GOLD, CREAM, k * .6), inside * max(band(r, far - .24, far, aa), smoothstep(.22, .16, side))); over(o, vec3(1., .98, .86), inside * band(r, R - .13, R, aa));
    gl_FragColor = o * fade;
  }`;
/** Rings that breathe around the boss: first drawn in, then ever faster outwards. */
const PULSE = `
  varying vec2 p; uniform float k, rad, fade, time, beat;
  void main() {
    float r = length(p), aa = fwidth(r) * 1.2; vec4 o = vec4(0.); if (r > rad * 2.) discard;
    float b = .5 + .5 * sin(beat), R = rad * (1. + .06 * b), w = .20 + .22 * k + .10 * b; over(o, SHADE, .5 * band(r, R - w - .15, R + .3, .12)); over(o, DEEP, (.18 + .3 * k) * smoothstep(rad * .4, R, r) * step(r, R));
    over(o, mix(GOLD, CREAM, .2 + .6 * b * k), band(r, R - w, R, aa));
    float out1 = fract(beat / TAU); for (int i = 0; i < 2; i++) { float f = fract(out1 + float(i) * .5), q = rad + f * rad * .95; over(o, SHADE, .4 * (1. - f) * band(r, q - .16, q + .1, .05)); over(o, GOLD, (1. - f) * (.35 + .6 * k) * band(r, q - .10, q, aa)); }
    for (int i = 0; i < 1; i++) { float q = atan(p.y, p.x) / TAU * 16., m = abs(fract(q) - .5), y = r - R - .30 - .25 * b; float d = max(m * TAU * r / 16. - .22 + y * .42, max(-y, y - .5)); over(o, SHADE, .7 * smoothstep(.09, .0, d)); over(o, CREAM, smoothstep(aa, -aa, d) * (.4 + .6 * k)); }
    gl_FragColor = o * fade;
  }`;
/** part 0: the fan at the height of the tail; part 1: the curtain that hangs over the hero, its lower edge is where the tail passes. */
const SWEEP_V = `
  attribute float part; varying vec2 q; varying float what, rr; uniform float near, far, half1, hero, high;
  void main() { q = vec2(position.x, position.y * .5 + .5); what = part; float a = q.x * half1, r = part < .5 ? mix(near, far, q.y) : hero, y = part < .5 ? 0. : q.y * high; rr = r; gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, y, cos(a) * r, 1.); }`;
const SWEEP = `
  varying vec2 q; varying float what, rr; uniform float k, fade, time, half1, near, far, way, pass, high, hero;
  void main() {
    float s = q.x * way, ends = smoothstep(1., .93, abs(q.x)), grow = smoothstep(k * 2.9 - 1. + .1, k * 2.9 - 1., s), len = s * half1 * 6.4; vec4 o = vec4(0.);
    float hot = 0., left = 1.; if (pass > -1.5) { float d = pass - s; hot = exp(-pow(max(d, 0.) * 5., 1.)) * step(0., d); left = d > 0. ? hot : 1.; grow = 1.; }
    if (what < .5) {
      float y = q.y * (far - near), w = far - near, e = min(y, w - y), aa = fwidth(y) * 1.2, c = fract((len - abs(q.y - .5) * w * .55) / 1.9 - time * 1.7), v = band(c, .0, .36, fwidth(len) / 1.9 + .01);
      over(o, SHADE, .34); over(o, DEEP, .20 + .20 * k); over(o, mix(GOLD, CREAM, .3 * k), .85 * v * smoothstep(.35, .5, e)); over(o, mix(GOLD, CREAM, .4), smoothstep(.24 + aa, .24 - aa, e)); over(o, vec3(1.), hot * .9);
      o *= mix(.55, .8, k) * mix(1., .30, smoothstep(hero - .1, hero + .7, rr) * smoothstep(.35, .5, e));            // thin where it lies over the hero himself
    } else {
      float y = q.y * high, aa = fwidth(y) * 1.2, up = 1. - q.y, c = fract((len - y * .8) / 1.3 - time * 2.4), v = band(c, .0, .4, .03);
      over(o, SHADE, .5 * up); over(o, DEEP, (.30 + .25 * k) * up * up); over(o, GOLD, .75 * v * up * smoothstep(.1, .2, y)); over(o, SHADE, .8 * smoothstep(.22, .15, y)); over(o, mix(CREAM, vec3(1.), k), smoothstep(.13 + aa, .13 - aa, y)); add(o, GOLD, .5 * exp(-y * 4.)); over(o, vec3(1.), hot * up);
    }
    gl_FragColor = o * ends * fade * left * grow;
  }`;

/** One sign: appears quickly, leaves quickly, can fade while the next one is already there. */
class Sign {
  readonly root = new Group(); readonly u: U; private on = false; private fade = 0;
  constructor(time: IUniform<number>, own: U, vertex: string, fragment: string, g: BufferGeometry, pull = 6) {
    this.u = { ...own, k: u(0), fade: u(0), time }; const m = new Mesh(g, light(this.u, vertex, fragment, { pull })); m.frustumCulled = false; m.renderOrder = 2; this.root.add(m); this.root.visible = false;
  }
  show(x: number, z: number, turn: number, k: number) { this.on = true; this.root.position.set(x, 0, z); this.root.rotation.y = turn; this.u.k.value = k; }
  update(dt: number) {
    this.fade = this.on ? Math.min(1, this.fade + dt * 9) : Math.max(0, this.fade - dt * 7); this.on = false; this.root.visible = this.fade > 0; this.u.fade.value = this.fade;
  }
  clear() { this.fade = 0; this.on = false; this.root.visible = false; }
}

const PASS_OFF = -9;
export class Signs {
  readonly root = new Group();
  private readonly all: Record<Exclude<AttackId, 'bolt'>, Sign>; private snap = 0; private wasLocked = false; private beat = 0; private sx = 0; private sz = 0; private readonly time: IUniform<number>;
  constructor(time: IUniform<number>) {
    this.time = time; const q = new PlaneGeometry(2, 2), sweep = sweepGeometry();
    this.all = {
      stab: new Sign(time, { size: u(1.9), snap: u(0), locked: u(0) }, FLOOR, STAB, q),
      sweep: new Sign(time, { near: u(2), far: u(8), half1: u(1.5), hero: u(6.4), high: u(0.95), way: u(1), pass: u(PASS_OFF) }, SWEEP_V, SWEEP, sweep, 0),
      wave: new Sign(time, { size: u(6.8), rad: u(3.3), beat: u(0) }, FLOOR, PULSE, q),
      roll: new Sign(time, { len: u(10), half1: u(1.2), broad: u(0), locked: u(0) }, LANE_V, LANE, q),
      charge: new Sign(time, { len: u(10), half1: u(2.5), broad: u(1), locked: u(0) }, LANE_V, LANE, q),
      claw: new Sign(time, { size: u(6), far: u(5), half1: u(0.8), way: u(1) }, CONE_V, CONE, q),
    };
    for (const s of Object.values(this.all)) this.root.add(s.root);
    this.all.sweep.root.children[0].position.y = SWEEP_Y; this.all.sweep.root.children[0].renderOrder = 6;
  }
  lock() { this.snap = 1; }
  clear() { for (const s of Object.values(this.all)) s.clear(); this.snap = 0; this.wasLocked = false; }
  update(v: ActView, dt: number) {
    const a = v.boss.attack, b = v.boss, h = v.hero, all = this.all, R = REACH; this.snap = damp(this.snap, 0, 7, dt);
    if (a && a.id !== 'bolt') {
      const k = a.stage === 'warn' ? a.k : 1, on = a.stage === 'warn' || a.stage === 'hit' && a.id !== 'wave' && a.id !== 'roll', s = all[a.id].u;
      if (a.locked && !this.wasLocked) this.snap = 1; this.wasLocked = a.locked;
      const dx = a.x - b.x, dz = a.z - b.z, far = Math.hypot(dx, dz), dir = far > 0.05 ? Math.atan2(dx, dz) : b.yaw;
      if (on) switch (a.id) {
        case 'stab': all.stab.show(a.x, a.z, h.theta, k); s.locked.value = +a.locked; s.snap.value = this.snap; all.stab.root.scale.setScalar(R.stab); break;
        case 'sweep': { const w = a.side === 'R' ? -1 : 1; all.sweep.show(b.x, b.z, b.yaw, k); s.near.value = R.near; s.far.value = R.far; s.half1.value = R.arc; s.hero.value = clamp(h.r, R.near + 0.4, R.far); s.way.value = w; s.pass.value = a.stage === 'hit' ? a.k * 2 - 1 : PASS_OFF; break; }
        case 'wave': this.beat += dt * (5 + 11 * k); s.beat.value = this.beat; s.rad.value = R.wave; s.size.value = R.wave * 2; all.wave.show(b.x, b.z, h.theta, k); break;
        case 'roll': s.len.value = Math.max(far, 11); s.half1.value = R.roll; all.roll.show(b.x, b.z, dir, k); break;
        // During the run the lane stays where it was: it is drawn from the place he started from.
        case 'charge': if (a.stage === 'warn') { this.sx = b.x; this.sz = b.z; s.len.value = far + 2; } s.half1.value = R.charge; s.locked.value = +a.locked; all.charge.show(this.sx, this.sz, a.stage === 'warn' ? dir : Math.atan2(a.x - this.sx, a.z - this.sz), k); break;
        case 'claw': s.far.value = R.claw; s.half1.value = R.clawArc; s.way.value = a.side === 'R' ? -1 : 1; all.claw.show(b.x, b.z, b.yaw, k); break;
      }
    } else this.wasLocked = false;
    for (const s in all) all[s as 'stab'].update(dt);
  }
  /** Everything visible once, so that all shaders exist before the fight. */
  warm(on: boolean) { for (const s of Object.values(this.all)) s.root.visible = on; }
}
function sweepGeometry() {
  const N = 56, P: number[] = [], part: number[] = [], idx: number[] = [];
  for (let w = 0; w < 2; w++) for (let i = 0; i <= N; i++) { const n = P.length / 3; P.push(i / N * 2 - 1, -1, 0, i / N * 2 - 1, 1, 0); part.push(w, w); if (i) idx.push(n - 2, n - 1, n, n - 1, n + 1, n); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); return g;
}
