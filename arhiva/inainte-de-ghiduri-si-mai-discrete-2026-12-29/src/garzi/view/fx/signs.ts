/**
 * Where a blow will pass and when it lands, all in one language of gold light that belongs to the place:
 *   low            a burning arc on the floor, through the place where the hero stands      -> over it
 *   high, spin     a band of light hanging in the air, with a hard lower edge               -> under it
 *   thrust, slam,
 *   heavy          a lane on the floor (slam: with a ring that closes round the place)      -> out of it
 *   quake          a disc that fills from the hammer outwards, then the wave that runs out  -> over it
 *   arrow          a line to the chest and an aim that closes on it (index.ts)              -> shield
 * What is lit grows with the time and is full exactly at the touch; for the last fifth only a trace of the sign is left, after the blow it is gone at once. How loud, how long, how high: src/act/view/fx/guides.ts. With two guards the blow that comes later stays quiet.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry, type IUniform } from 'three';
import { clamp, ease, light, u as val, type U } from '../../../act/view/fx/glsl.ts';
import { fading, GUIDE } from '../../../act/view/fx/guides.ts';
import { BLOW } from '../../tuning.ts';
import type { Blow, GuardsView, GuardView } from '../../types.ts';

/** Thickness of a line and strength of a glow, as the shaders read them. */
const w = (x: number) => (x * GUIDE.line).toFixed(3), glow = (x: number) => (x * GUIDE.glow).toFixed(3);
/** Along s = 0..1 (the way of the blow), across y = 0..1; part 0 lies flat, part 1 stands upright at radius rc. mode: 0 low, 1 in the air, 2 the wave. */
const ARC_V = `
  attribute float part; varying vec2 q; varying float what, len; uniform float half1, way, y0, r0, r1, rc, high;
  void main() { q = position.xy; what = part; float a = half1 * (1. - 2. * q.x) * way, r = part < .5 ? mix(r0, r1, q.y) : rc; len = q.x * 2. * half1 * rc; gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, y0 + part * q.y * high, cos(a) * r, 1.); }`;
const ARC = `
  varying vec2 q; varying float what, len; uniform float k, fade, soft, time, half1, r0, r1, rc, high; uniform int mode;
  void main() {
    vec4 o = vec4(0.); float s = q.x, as = fwidth(s) * 1.3;
    if (mode == 2) {
      if (what < .5) { float y = q.y; over(o, SHADE, .35 * band(y, .55, .97, .05)); over(o, DEEP, .55 * pow(y, 3.)); over(o, GOLD, .8 * band(y, .80, .96, .04)); over(o, CREAM, band(y, .90, .97, .015)); }
      else { float n = n2(vec2(len * 2.2, time * 7.)), y = q.y / (.62 + .38 * n), up = clamp(1. - y, 0., 1.); over(o, DEEP, .75 * pow(up, .7)); over(o, GOLD, .95 * smoothstep(.15, .75, up)); over(o, vec3(1., .98, .88), smoothstep(.62, .86, up)); }
      gl_FragColor = o * fade; return;
    }
    float ends = smoothstep(0., .07, s) * smoothstep(1., .93, s), on = 1. - smoothstep(k - as, k + as, s), head = on * smoothstep(k - .13, k, s), calm = 1. - soft;
    if (what < .5) {
      float wide = r1 - r0, y = q.y * wide, e = min(y, wide - y), ay = fwidth(y) * 1.2, c = fract((len - abs(q.y - .5) * wide * .95) / .95 - time * 1.5), v = band(c, .04, .42, fwidth(len) / .95 + .01);
      if (mode == 0) {
        over(o, SHADE, .50); over(o, DEEP, mix(.16, .62, on)); over(o, mix(GOLD, CREAM, .3 * on), v * mix(.34, .95, on) * smoothstep(.10, .10 + ay * 2., e) * mix(1., .4, soft));
        over(o, mix(GOLD, CREAM, .25 + .5 * on), smoothstep(${w(.075)} + ay, ${w(.075)} - ay, e)); over(o, vec3(1., .98, .9), head * .4);
      } else { over(o, DEEP, mix(.05, .22, on) * calm); over(o, GOLD, .5 * v * on * calm * smoothstep(.05, .2, e)); over(o, CREAM, head * .25); o *= .7; }
    } else {
      float y = q.y * high, ay = fwidth(y) * 1.2, up = 1. - q.y;
      if (mode == 0) { float n = n2(vec2(len * 3.4, y * 4. - time * 4.)), f = up * (.55 + .75 * n); add(o, GOLD, on * calm * ${glow(1.2)} * f * f); add(o, CREAM, head * calm * ${glow(1.1)} * up * up); }
      else {
        float c = fract((len - y * .9) / 1.15 - time * 2.), v = band(c, .02, .40, .03); over(o, SHADE, .42 * up); over(o, DEEP, mix(.10, mix(.60, .32, smoothstep(k - .3, k, s)), on) * up); over(o, mix(GOLD, CREAM, .25 * on), v * mix(.30, .80, on) * up * smoothstep(.09, .16, y) * mix(1., .4, soft));
        over(o, vec3(1., .98, .9), head * .25 * up * up); over(o, SHADE, .7 * smoothstep(${w(.17)}, ${w(.11)}, y)); over(o, mix(GOLD, CREAM, .3 + .5 * on), smoothstep(${w(.10)} + ay, ${w(.10)} - ay, y)); add(o, GOLD, on * ${glow(.35)} * exp(-y * 5.));
      }
    }
    if (mode == 1 && what < .5) o *= smoothstep(0., .25, s) * smoothstep(1., .75, s) * .75; gl_FragColor = o * ends * fade * (mode == 1 ? ${GUIDE.air.toFixed(2)} : 1.) * mix(1., .62, soft);
  }`;
/** A lane from the guard (y = 0) to its end, x across; at > 0: a round place at that distance (slam). */
const LANE_V = 'varying vec2 p; uniform float len, half1, at, ring; void main() { float w = max(half1, ring * 2.1) + .5; p = vec2(position.x * w, (position.y * .5 + .5) * (max(len, at + ring * 2.1) + 1.) - .5); gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .035, p.y, 1.); }';
const LANE = `
  varying vec2 p; uniform float k, fade, soft, time, len, half1, at, ring, core;
  void main() {
    vec4 o = vec4(0.); vec2 b = vec2(half1, len * .5), q = abs(p - vec2(0., len * .5)) - b + .22; float x = abs(p.x), d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .22, r = length(p - vec2(0., at)); if (ring > 0.) d = min(d, r - ring);
    float aa = fwidth(p.x) + fwidth(p.y) * .5, in1 = smoothstep(aa, -aa, d), front = k * (len + (ring > 0. ? ring - .3 : 0.)), on = smoothstep(front + aa, front - aa, p.y), head = on * smoothstep(front - .55, front, p.y);
    over(o, SHADE, .55 * smoothstep(.26, -.02, d)); over(o, DEEP, in1 * mix(.16, .62, on));
    float c = fract((p.y + x * .8) / 1.05 - time * 1.9), v = band(c, .04, .42, aa); over(o, mix(GOLD, CREAM, .35 * on), v * in1 * mix(.32, .95, on) * smoothstep(-.10, -.16, d) * smoothstep(.2, 1.2, p.y) * mix(1., .4, soft));
    over(o, vec3(1., .98, .9), core * .6 * on * smoothstep(${w(.10)}, ${w(.05)}, x) * in1); over(o, mix(GOLD, CREAM, .25 + .6 * on), band(-d, 0., ${w(.085)}, aa)); over(o, vec3(1., .98, .9), head * in1 * .4);
    if (ring > 0.) { float R = mix(ring * 2.05, ring, k); over(o, SHADE, .5 * band(r, R - .16, R + .08, .04)); over(o, mix(GOLD, CREAM, k), band(r, R - ${w(.11)}, R, aa) * mix(1., .5, soft)); over(o, SHADE, .35 * k * smoothstep(ring * .75, ring * .3, r)); }
    gl_FragColor = o * fade * mix(1., .62, soft);
  }`;
const DISC_V = 'varying vec2 p; uniform float rad; void main() { p = position.xy * (rad + .6); gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .03, -p.y, 1.); }';
const DISC = `
  varying vec2 p; uniform float k, fade, soft, time, rad;
  void main() {
    float r = length(p), aa = fwidth(r) * 1.3, front = k * rad, on = smoothstep(front + aa, front - aa, r), in1 = smoothstep(rad + aa, rad - aa, r), head = on * smoothstep(front - .5, front, r); vec4 o = vec4(0.); if (r > rad + .6) discard;
    over(o, SHADE, .45 * smoothstep(rad + .25, rad, r)); over(o, DEEP, in1 * mix(.14, .52, on)); float c = fract(r / 1.05 - time * 1.4); over(o, mix(GOLD, CREAM, .3 * on), in1 * band(c, .05, .30, .02) * mix(.30, .85, on) * smoothstep(rad - .12, rad - .2, r) * mix(1., .4, soft));
    over(o, mix(GOLD, CREAM, .3 + .5 * on), band(r, rad - ${w(.11)}, rad, aa)); float a = atan(p.y, p.x) / TAU * 20., m = abs(fract(a) - .5) * TAU * rad / 20.; over(o, GOLD, smoothstep(aa, -aa, max(m - .16 + (r - rad - .06) * .55, rad + .06 - r)));
    over(o, vec3(1., .98, .9), head * in1 * .4); gl_FragColor = o * fade * mix(1., .62, soft);
  }`;

type Shape = 'arc' | 'lane' | 'disc';
const SHAPE: Record<Blow, Shape | null> = { low: 'arc', high: 'arc', spin: 'arc', thrust: 'lane', slam: 'lane', heavy: 'lane', quake: 'disc', arrow: null };
class Sign {
  readonly root = new Group(); readonly mesh: Mesh; readonly u: U; age = 9; alpha = 0;
  constructor(time: IUniform<number>, own: U, vertex: string, fragment: string, g: BufferGeometry, order = 2) {
    Object.assign(own, { k: val(0), fade: val(0), soft: val(0), time }); this.mesh = new Mesh(g, light(this.u = own, vertex, fragment, { pull: 6 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.root.add(this.mesh); this.root.visible = false;
  }
  put(g: GuardView) { this.root.position.set(g.x, 0, g.z); this.root.rotation.y = g.yaw; }
  show(alpha: number, k: number) { this.alpha = alpha; this.root.visible = alpha > 0.01; this.u.fade.value = alpha * GUIDE.strength; this.u.k.value = k; }
}
function arcGeometry(n = 56) {
  const P: number[] = [], part: number[] = [], idx: number[] = []; for (let w = 0; w < 2; w++) for (let i = 0; i <= n; i++) { const m = P.length / 3; P.push(i / n, 0, 0, i / n, 1, 0); part.push(w, w); if (i) idx.push(m - 2, m - 1, m, m - 1, m + 1, m); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); return g;
}
/** The signs of one guard: at most one of them is seen, and the wave of his hammer. */
export class GuardSigns {
  readonly root = new Group(); readonly all: Record<Shape, Sign>; private readonly wave: Sign; private total = 1; private quiet = 0; private waveAt = 9; private waveR = 0;
  constructor(time: IUniform<number>, arc: BufferGeometry, quad: BufferGeometry) {
    const a = () => ({ half1: val(1.25), way: val(1), y0: val(0.03), r0: val(2), r1: val(4), rc: val(3), high: val(0.4), mode: { value: 0 } }) as U;
    this.all = { arc: new Sign(time, a(), ARC_V, ARC, arc), lane: new Sign(time, { len: val(4), half1: val(0.5), at: val(0), ring: val(0), core: val(0) }, LANE_V, LANE, quad), disc: new Sign(time, { rad: val(3) }, DISC_V, DISC, quad) }; this.wave = new Sign(time, a(), ARC_V, ARC, arc, 3); this.wave.u.mode.value = 2; this.wave.u.half1.value = Math.PI;
    for (const s of [this.all.arc, this.all.lane, this.all.disc, this.wave]) this.root.add(s.root);
  }
  /** Share of the warning that has passed, 0..1; 0 when nothing comes. */
  k = 0;
  update(v: GuardsView, g: GuardView | null, dt: number) {
    const B = g?.blow ?? null, shape = B && SHAPE[B], coming = !!g && !!B && (g.act === 'warn' || g.act === 'strike' && g.left > 0); this.k = 0;
    if (g && g.act === 'warn') this.total = Math.max(0.1, g.since + g.left);
    // The one that comes first is loud.
    let first = true; if (coming) for (const o of v.guards) if (o !== g && (o.act === 'warn' || o.act === 'strike') && o.left > 0 && o.left < g!.left) first = false; this.quiet += ((first ? 0 : 1) - this.quiet) * (1 - Math.exp(-dt * 14));
    if (coming && g) this.k = clamp(1 - g.left / this.total);
    for (const n in this.all) {
      const s = this.all[n as Shape]; s.u.soft.value = this.quiet;
      if (coming && g && n === shape) {
        const d = Math.hypot(v.hero.x - g.x, v.hero.z - g.z), u = s.u; s.put(g); s.age = 0; s.show((g.act === 'warn' ? ease(g.since / GUIDE.in) : 1) * fading(this.k), this.k);
        if (shape === 'arc') { const low = B === 'low', spin = B === 'spin'; u.mode.value = low ? 0 : 1; u.way.value = g.from; u.half1.value = spin ? 1.75 : 1.25; u.rc.value = low ? d : d * 0.93; u.r0.value = low ? d - 0.72 : d * 0.72; u.r1.value = low ? d + 0.62 : d + 0.35; u.y0.value = low ? 0.035 : spin ? GUIDE.duck.spin : GUIDE.duck.high; u.high.value = 0.5; s.mesh.renderOrder = low ? 2 : 6; }
        else if (shape === 'lane') { const slam = B === 'slam'; u.half1.value = slam ? 0.62 : B === 'heavy' ? 0.62 : 0.42; u.ring.value = slam ? 0.98 : 0; u.at.value = slam ? d : 0; u.len.value = slam ? d : d + (B === 'heavy' ? 1.6 : 0.8); u.core.value = slam ? 0 : 1; }
        else u.rad.value = d + 0.55;
      } else if (s.root.visible) { s.age += dt; s.show(s.age > GUIDE.out ? 0 : s.alpha * Math.exp(-dt * 22), s.u.k.value as number); }
    }
    // the wave: with the hero exactly at the touch, then on and out
    const w = this.wave, fly = BLOW.quake.fly; if (g && B === 'quake' && g.act === 'strike' && g.left > 0) { const d = Math.hypot(v.hero.x - g.x, v.hero.z - g.z), k = clamp(1 - g.left / fly); this.waveAt = 0; this.waveR = Math.max(0.4, k * d); w.put(g); } else if (this.waveAt < 0.4) { this.waveAt += dt; this.waveR += dt * 9; }
    if (this.waveAt < 0.4 && this.waveR > 0) { const f = 1 - this.waveAt / 0.4; w.u.rc.value = this.waveR; w.u.r0.value = Math.max(0, this.waveR - 1.3); w.u.r1.value = this.waveR + 0.03; w.u.high.value = 0.5 * (0.4 + 0.6 * f); w.show(f, 1); } else w.show(0, 1);
  }
  clear() { for (const s of [this.all.arc, this.all.lane, this.all.disc, this.wave]) { s.show(0, 0); s.age = 9; } this.waveAt = 9; this.waveR = 0; this.quiet = 0; }
  warm() { for (const s of [this.all.arc, this.all.lane, this.all.disc, this.wave]) s.show(1, 0.5); }
}
export const signShapes = () => [arcGeometry(), new PlaneGeometry(2, 2)] as const;
