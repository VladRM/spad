/**
 * What turns and what flies in the shaft: the beams of the clock (`arm`), its cog wheels (`gear`, and the ones half sunk in the wall that hurt nobody), loose stones (`rubble`, and what bursts out of the wall).
 * They must be read in a glance against the light below: dark bodies, all their edges pale gold. One call for each kind.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { INK, K, Many, Solid } from './shaft-kit.ts';
import { solid, type Lights } from './shaft-paint.ts';

/** What must be read at a glance, before a wall that has stepped back: a body almost black, the sun behind it, and one broad pale rim. From afar, or in a small picture, the rim never gets thinner than a dot: a beam is then pale altogether, a wheel keeps its black body in a pale ring. */
const BODY = 'float dot_ = fwidth(vW.x) + fwidth(vW.y); vec3 dark_ = vec3(.020, .012, .026) + vC * .035 * max(0., -n.z) + vec3(1., .42, .10) * .10 * pow(1. - abs(dot(n, e)), 3.) * step(-.5, n.z), pale_ = vec3(1., .80, .46) * (n.z < -.5 ? .92 : .42); hold = .22;';
const SHOWN_ARM = `${BODY} c = mix(dark_, pale_, k == 2. ? 1. : .92 * smoothstep(.22, .50, dot_));`;
/** The wheel: the rim follows its teeth (the profile of gear()). */
const SHOWN_GEAR = `${BODY} float gr = length(vL.xy), gq = fract(atan(vL.y, vL.x) / 6.2831853 * 14.), gt = smoothstep(.04, .16, gq) * (1. - smoothstep(.44, .56, gq)), in_ = (.85 + .15 * gt - gr) * vWho.z; c = mix(dark_, pale_, max(step(.62, gr) * (1. - smoothstep(0., dot_, in_ - max(.34, .9 * dot_))), smoothstep(.24, .22, gr) * step(.15, gr)));`;
const GROW = 'attribute vec3 grow;', STRETCH = 'p.xy += grow.xy * who.xy; ';
function arm() {
  const s = new Solid(), L = true, body = INK.dark, z0 = -0.5, z1 = 0.5; // corners at +-1 of who.x, who.y
  const bar = (y0: number, g0: number, y1: number, g1: number, a: number, b: number, c = body, k: number = K.BRONZE) => s.box(0, 0, y0, y1, a, b, c, k, { x0: -1, x1: 1, y0: g0, y1: g1, long: L });
  bar(0.04, -1, -0.04, 1, z0 + 0.14, z1); bar(0, -1, 0.34, -1, z0, z1 + 0.06, INK.gold, K.GOLD); bar(-0.34, 1, 0, 1, z0, z1 + 0.06, INK.gold, K.GOLD);
  for (const x of [-0.62, -0.31, 0.31, 0.62]) { s.box(-0.16, 0.16, -0.05, 0.05, z0 + 0.02, z1, INK.bronze, K.BRONZE, { x0: x, x1: x, y0: -1, y1: 1 }); }
  for (const e of [-1, 1]) { s.disc(0, 1.0, z0 - 0.16, z1 + 0.2, 14, INK.dark, K.BRONZE, { gx: e, x: -e * 0.5, edge: INK.gold }); s.disc(0.68, 1.0, z0 - 0.28, z0, 14, INK.gold, K.GOLD, { gx: e, x: -e * 0.5 }); s.disc(0, 0.34, z0 - 0.34, z0, 8, INK.bronze, K.BRONZE, { gx: e, x: -e * 0.5 }); }
  s.disc(0, 1.7, z0 - 0.3, z1 + 0.3, 20, INK.dark, K.BRONZE, { edge: INK.gold }); s.disc(1.3, 1.72, z0 - 0.48, z0, 20, INK.gold, K.GOLD, { inner: true }); s.disc(0, 0.62, z0 - 0.66, z0, 12, INK.bronze, K.BRONZE); for (let i = 0; i < 6; i++) { const q = i / 6 * 6.283; s.box(Math.cos(q) - 0.13, Math.cos(q) + 0.13, Math.sin(q) - 0.13, Math.sin(q) + 0.13, z0 - 0.46, z0, INK.bronze, K.BRONZE); }
  return s.done();
}
/** Radius 1, half thickness 1; the teeth reach the edge. */
function gear() {
  const s = new Solid(), n = 14, root = 0.85, prof: [number, number][] = []; for (let i = 0; i < n; i++) for (const [q, r] of [[0.04, root], [0.16, 1], [0.44, 1], [0.56, root]] as const) prof.push([(i + q) / n * 2 * Math.PI, r]);
  const at = (q: number, r: number, z: number) => [Math.cos(q) * r, Math.sin(q) * r, z] as const;
  for (let i = 0; i < prof.length; i++) { const [q0, r0] = prof[i], [q1, r1] = prof[(i + 1) % prof.length], m = (q0 + (q1 < q0 ? q1 + 2 * Math.PI : q1)) / 2, tooth = r0 === 1 && r1 === 1; s.face([at(q0, r0, -1), at(q1, r1, -1), at(q1, 0.66, -1), at(q0, 0.66, -1)], [0, 0, -1], INK.gold, K.GOLD, 1, [9, r0 - 0.66]); s.face([at(q0, r0, -1), at(q1, r1, -1), at(q1, r1, 1), at(q0, r0, 1)], [Math.cos(m), Math.sin(m), 0], tooth ? INK.gold : INK.rich, K.GOLD, 0.7, [9, 9]); s.face([at(q0, 0.66, -1), at(q1, 0.66, -1), at(q1, 0.66, 0.1), at(q0, 0.66, 0.1)], [-Math.cos(m), -Math.sin(m), 0], INK.rich, K.GOLD, 0.6, [9, 9]); }
  s.disc(0, 0.67, 0.1, 1, 28, INK.dark, K.BRONZE); for (let i = 0; i < 6; i++) { const q = i / 6 * 2 * Math.PI, c = Math.cos(q), d = Math.sin(q), v = (r: number, w: number, z: number) => [c * r - d * w, d * r + c * w, z] as const; s.face([v(0.2, -0.085, -0.8), v(0.68, -0.06, -0.8), v(0.68, 0.06, -0.8), v(0.2, 0.085, -0.8)], [0, 0, -1], INK.gold, K.GOLD); for (const e of [-1, 1]) s.face([v(0.2, e * 0.085, -0.8), v(0.68, e * 0.06, -0.8), v(0.68, e * 0.06, 0.1), v(0.2, e * 0.085, 0.1)], [-d * e, c * e, 0], INK.bronze, K.BRONZE, 0.7); }
  s.disc(0, 0.26, -1.25, 0.1, 14, INK.gold, K.GOLD); s.disc(0, 0.12, -1.6, -1.2, 8, INK.bronze, K.BRONZE); return s.done();
}
/** A stone, half size 1: cut corners, one golden edge left of what it was. */
function rock() {
  const s = new Solid(), t = 0.72, c = INK.mauve; const f = (n: readonly [number, number, number], p: (readonly [number, number, number])[], col = c, k: number = K.SLAB) => s.face(p, n, col, k, 1); const u = 1;
  f([0, 0, -1], [[-t, -t, -u], [t, -t * 0.9, -u], [t * 0.85, t, -u], [-t, t * 0.8, -u]]); f([0, 0, 1], [[-t, -t, u], [t, -t, u], [t, t, u], [-t, t, u]]); f([1, 0, 0], [[u, -t, -t], [u, t, -t], [u, t, t], [u, -t, t]]); f([-1, 0, 0], [[-u, -t, -t], [-u, t, -t], [-u, t, t], [-u, -t, t]]); f([0, 1, 0], [[-t, u, -t], [t, u, -t], [t, u, t], [-t, u, t]], INK.gold, K.GOLD); f([0, -1, 0], [[-t, -u, -t], [t, -u, -t], [t, -u, t], [-t, -u, t]]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { f([a, b, 0], [[a * u, b * t, -t], [a * t, b * u, -t], [a * t, b * u, t], [a * u, b * t, t]], INK.pale); f([a, 0, b], [[a * u, -t, b * t], [a * t, -t, b * u], [a * t, t, b * u], [a * u, t, b * t]], INK.pale); f([0, a, b], [[-t, a * u, b * t], [-t, a * t, b * u], [t, a * t, b * u], [t, a * u, b * t]], INK.pale); for (const d of [-1, 1]) f([a, b, d], [[a * u, b * t, d * t], [a * t, b * u, d * t], [a * t, b * t, d * u]]); }
  return s.done();
}
/** The way a tip has just come: a bow of light behind it, thin and fading. Radius 1 = the circle of the tip; position: share of the bow behind the tip 0..1, inner 0 / outer 1. who: middle x, y, radius of the tip, z; how: angle of the tip, length of the bow (signed, radians), breadth, strength. */
function trail(l: Lights) {
  const n = 14, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) { pos.push(i / n, 0, 0, i / n, 1, 0); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
  return new Many(g, new ShaderMaterial({ uniforms: { ...l }, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: 'attribute vec4 who, how; varying vec2 vT; varying float vK; void main() { float a = how.x - how.y * position.x, thin = how.z * (1. - .8 * position.x), r = who.z - thin * (1. - position.y); vT = position.xy; vK = how.w; gl_Position = projectionMatrix * viewMatrix * vec4(who.xy + vec2(cos(a), sin(a)) * r, who.w, 1.); }',
    fragmentShader: 'varying vec2 vT; varying float vK; void main() { float a = 1. - vT.x; a *= a * (.35 + .65 * vT.y) * vK; gl_FragColor = vec4(mix(vec3(1., .42, .08), vec3(1., .86, .56), a) * a, 1.);\n#include <colorspace_fragment>\n}' }), 40, 2);
}
const STONES = 170, Z = new Vector3(0, 0, 1), ID = new Matrix4();
interface Stone { life: number; age: number; p: Vector3; v: Vector3; axis: Vector3; spin: number; turn: number; size: number }
export class Works {
  readonly arms: Many; readonly gears: Many; /** the ones in the wall, that hurt nobody */ readonly wheels: Many; readonly rocks: Many; readonly trails: Many; private readonly pool: Stone[] = Array.from({ length: STONES }, () => ({ life: 0, age: 1, p: new Vector3(), v: new Vector3(), axis: new Vector3(), spin: 0, turn: 0, size: 1 })); private next = 0; private readonly m = new Matrix4(); private readonly q = new Quaternion(); private readonly p = new Vector3(); private readonly s = new Vector3();
  constructor(l: Lights) { this.arms = new Many(arm(), solid(l, { head: GROW, move: STRETCH, paint: SHOWN_ARM }), 14, -2); this.trails = trail(l); this.gears = new Many(gear(), solid(l, { paint: `if (vWho.y > .5) { ${SHOWN_GEAR} }`, cut: '' }), 16, -2); this.wheels = new Many(gear(), solid(l, { calm: true }), 40, -1); this.rocks = new Many(rock(), solid(l, { paint: 'vec2 re = min(vQ.xy, vQ.zw - vQ.xy); float rp = fwidth(vQ.x) + fwidth(vQ.y) + .002; c = c * 1.15 + vC * vec3(.10, .08, .14) + vec3(1., .62, .24) * .30 * (1. - smoothstep(.05, .05 + rp, min(re.x, re.y))) * step(.5, vQ.w) * step(.5, vQ.z);' }), STONES + 60, -2); }
  get all() { return [this.arms, this.gears, this.wheels, this.rocks, this.trails]; }
  begin() { for (const x of this.all) x.begin(); }
  /** turn: degrees on the screen (+x is to the left there). */
  arm(x: number, y: number, z: number, hx: number, hy: number, hz: number, turn: number, seed: number) { this.arms.add(this.m.compose(this.p.set(x, y, z), this.q.setFromAxisAngle(Z, Math.PI - turn * Math.PI / 180), this.s.set(1, 1, hz * 2)), hx, hy, seed); }
  gear(x: number, y: number, z: number, r: number, hz: number, turn: number, seed: number, shown = true) { (shown ? this.gears : this.wheels).add(this.m.compose(this.p.set(x, y, z), this.q.setFromAxisAngle(Z, Math.PI - turn * Math.PI / 180), this.s.set(r, r, hz)), seed, shown ? 1 : 0, r); }
  /** Bow behind a tip: spin in degrees a second on the screen. */
  trail(x: number, y: number, z: number, r: number, turn: number, spin: number, wide: number, k: number) { const a = Math.PI - turn * Math.PI / 180, long = -Math.sign(spin) * Math.min(1.25, 0.35 + Math.abs(spin) * 0.011); this.trails.add(ID, x, y, r, z, a, long, wide, k); }
  rock(x: number, y: number, z: number, sx: number, sy: number, sz: number, turn: number, seed: number) { const o = seed * 40; this.rocks.add(this.m.compose(this.p.set(x, y, z), this.q.setFromAxisAngle(this.s.set(Math.sin(o), Math.cos(o * 1.7), Math.sin(o * 2.3) + 0.01).normalize(), turn + o), this.s.set(sx, sy, sz)), seed); }
  /** A stone that flies for a while. */
  throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number) { const c = this.pool[this.next = (this.next + 1) % STONES]; c.p.set(x, y, z); c.v.set(vx, vy, vz); c.age = 0; c.life = life; c.size = size; c.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); c.spin = 2 + 8 * Math.random(); c.turn = 6 * Math.random(); }
  end(dt: number) { for (const c of this.pool) { if (c.age >= c.life) continue; c.age += dt; c.p.addScaledVector(c.v, dt); c.v.x *= 1 - 0.5 * dt; c.v.y *= 1 - 0.5 * dt; c.turn += c.spin * dt; const k = Math.min(1, (c.life - c.age) * 3) * c.size; if (k > 0) this.rocks.add(this.m.compose(c.p, this.q.setFromAxisAngle(c.axis, c.turn), this.s.set(k, k * 0.8, k * 1.1)), c.spin); } for (const x of this.all) x.end(); }
  clear() { for (const c of this.pool) c.age = c.life = 0; }
}
