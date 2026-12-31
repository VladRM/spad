/**
 * The sun in the tower (chapter 2), free of its net: the brightest thing in the picture and the guide down the way. It is alive: it pulses, is squashed where it meets a floor or a wall and springs back, draws itself together with fear between the jaws, and swells with relief when it is free.
 *   way      where the rules have it; while he goes for it (`gulp`) it lets itself be caught up, so that everything happens close and large (never farther than NEAR before him)
 *   drips    liquid light it loses on its way hangs behind it and streams past him: the line to follow through the holes
 *   belly    swallowed it is not seen: the dragon glows (a.sun.at is then his chest)
 *   catch    on the point of the raised sword; at the end home into the sky, the only sun there is
 * In chapters 0 and 1 the great dragon carries it (dragon.ts).
 */
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3, type Vector4 } from 'three';
import { clamp, damp, HUE, lerp, light, rnd, u } from '../../comun/fx/glsl.ts';
import { srgb } from '../../comun/load.ts';
import { ease } from '../../pod/art/flyer-poses.ts';
import type { FlightEvent, FlightView } from '../types.ts';
import { LIFT, type Air, type Part } from '../view/part.ts';
import { Orb } from './dragon-sun.ts';

/** Radius: free / in fear between the jaws / on the sword. */
const FREE = 3.4, SCARED = 1.2, SMALL = 0.95, NEAR = 6.3, HOME = { at: 3.2, len: 2.6, r: 8 }, N = 72, EVERY = 1.5;
const V = new Vector3(), W = new Vector3(), GOLDEN = srgb('#FFC050');
const DRIP_V = `attribute vec4 at, how; uniform float time; varying vec2 p; varying float k, seed; void main() { p = position.xy; seed = how.w; k = clamp((time - how.x) / how.y, 0., 1.); if (how.y <= 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  /* a drop drawn long by the fall: head where it is, tail towards where the sun went */ vec3 a = at.xyz, b = a + vec3(0., 0., how.z); a.xy += .25 * vec2(sin(time * 3. + seed * 40.), cos(time * 2.6 + seed * 23.)) * k; vec4 A = viewMatrix * vec4(a, 1.), B = viewMatrix * vec4(b, 1.); if (A.z > -1.2) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float r = at.w * (1. - k * k) * smoothstep(1.2, 5., -A.z); vec2 d = B.xy / -B.z - A.xy / -A.z; d = length(d) > 1e-4 ? normalize(d) : vec2(0., 1.); vec4 m = mix(A, B, p.y * .5 + .5); m.xy += vec2(-d.y, d.x) * p.x * r + d * p.y * r; gl_Position = projectionMatrix * m; }`;
const DRIP_F = `varying vec2 p; varying float k, seed; void main() { float x = abs(p.x), y = p.y, w = mix(.62, .2, smoothstep(-1., 1., y)) * smoothstep(-1., -.55, y), d = x / max(.05, w); vec4 o = vec4(0.); if (d > 2.6) discard; float glow = exp(-d * d * 1.1) * smoothstep(1., .1, y), core = smoothstep(1., .45, d) * smoothstep(1., .3, y); add(o, DEEP, glow * .8 * (1. - k)); add(o, GOLD, core * .8); add(o, CREAM, smoothstep(.55, .1, d) * smoothstep(.6, -.3, y) * .8); gl_FragColor = o * (1. - k * .6); }`;

export class Sunny implements Part {
  readonly root = new Group(); private readonly orb = new Orb(); private readonly time = u(0); private readonly drips: Mesh; private readonly at: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; private n = 0; private laid = NaN;
  private readonly p = new Vector3(); private readonly push = new Vector3(); private readonly pushV = new Vector3(); private readonly was = new Vector3(); private r = 5.2; private pop = 0; private popV = 0; private near = 0; private fear = 0; private hung = 0; private held = 0; private belly = 0; private first = true; private under = false; private aside = 0;
  constructor() {
    this.root.name = 'sun'; const q = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.at = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage); this.how = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('how', this.how); g.instanceCount = N;
    this.drips = new Mesh(g, light({ time: this.time }, DRIP_V, DRIP_F)); this.drips.frustumCulled = false; this.drips.renderOrder = 4; this.root.add(this.drips, this.orb.mesh); this.root.visible = false;
  }
  reset() { this.first = true; this.laid = NaN; this.pop = this.popV = this.near = this.fear = this.hung = this.held = this.belly = 0; this.push.set(0, 0, 0); this.pushV.set(0, 0, 0); (this.how.array as Float32Array).fill(0); this.how.needsUpdate = true; }
  onEvent(e: FlightEvent, v: FlightView, a: Air) {
    const on = v.flyer.speed; if (e.type === 'burst') { this.under = e.from === 'below'; this.aside = Math.sign(v.sun.x - v.flyer.x) || 1; }
    if (e.type === 'melt') { this.popV -= 9; a.sparks.burst(this.p, 34, 13, HUE.gold, 0.16, 0.9, 0.3, 0, on / 13); a.sparks.burst(this.p, 14, 8, HUE.cream, 0.12, 0.7, 0.2, 0, on / 8); }
    else if (e.type === 'freed') { const s = Math.sign(e.x) || (this.n % 2 ? 1 : -1); this.pushV.set(s * 34, 10, 14); this.popV += 16; a.flash = Math.max(a.flash, 0.55); a.sparks.burst(this.p, 40, 16, HUE.cream, 0.13, 0.8, 0.25, 0, on / 16); }
    else if (e.type === 'jaw') this.popV += 5;
    else if (e.type === 'spit') { this.popV += 20; a.flash = Math.max(a.flash, 0.6); a.sparks.burst(this.p, 44, 18, HUE.gold, 0.15, 0.9, 0.3, 0, on / 18); }
    else if (e.type === 'scene' && e.what === 'caught') { a.flash = 1; a.sparks.burst(this.p, 60, 16, HUE.cream, 0.1, 1, 0.2, 0, on / 16); a.sparks.burst(this.p, 30, 11, HUE.ice, 0.1, 1.1, 0.3, 0, on / 11); }
  }
  private drip(x: number, y: number, z: number, r: number, long: number, life: number) { const i = this.n++ % N; this.at.setXYZW(i, x, y, z, r); this.how.setXYZW(i, this.time.value, life, long, rnd(1)); this.at.needsUpdate = this.how.needsUpdate = true; }
  update(v: FlightView, a: Air, dt: number) {
    this.root.visible = v.chapter === 2; if (!this.root.visible) return; const f = v.flyer, s = v.sun, t = a.t, q = this.first, caught = s.state === 'caught', g = v.gulp, bitten = s.state === 'bitten' && !g; this.time.value = t; if (q) this.r = v.stretch === 'floors' ? 5.2 : FREE;
    // a soft body: squashed and swollen by what happens to it
    for (let n = Math.ceil(dt / 0.008), h = dt / Math.max(1, n); n-- > 0;) { this.popV += (-this.pop * 130 - this.popV * 8) * h; this.pop += this.popV * h; for (const k of ['x', 'y', 'z'] as const) { this.pushV[k] += (-this.push[k] * 26 - this.pushV[k] * 6) * h; this.push[k] += this.pushV[k] * h; } }
    this.near = damp(this.near, g || v.dragon.act === 'gulp' ? 1 : bitten || v.dragon.act === 'spit' ? 0.8 : 0, q ? 1e3 : 3.2, dt); this.fear = damp(this.fear, g ? 0.65 + 0.35 * g.k : v.dragon.act === 'gulp' ? 0.65 : 0, 6, dt); this.belly = damp(this.belly, bitten ? 1 : 0, bitten ? 14 : 9, dt);
    const d = s.z - f.z, z = f.z + lerp(d, Math.min(d, NEAR), this.near); this.p.set(s.x, s.y + LIFT, z).add(this.push); /* never behind the hero while the jaws are round it */ this.p.y += Math.max(0, f.y + LIFT + (this.under ? 4.3 : 2.0) - this.p.y) * this.near; if (this.under) this.p.x += Math.max(0, 3.5 - (this.p.x - f.x) * this.aside) * this.aside * this.near; /* he comes from below: beside the hero, so that his head is free above the wings */ if (g) { this.p.x += 0.12 * this.fear * Math.sin(t * 43); this.p.y += 0.12 * this.fear * Math.sin(t * 37); }
    let r = lerp(FREE, SCARED, this.fear) * (1 + 0.035 * Math.sin(t * 5.1)) + this.pop; if (bitten) { a.sun.at.copy(a.dragon.chest); this.p.lerp(a.dragon.mouth, ease(this.belly * 2)); r *= 1 - this.belly; }
    // caught: on the point of the sword, and home
    this.hung = caught ? damp(this.hung, 1, 6, dt) : 0; this.held = caught ? this.held + dt : 0; if (caught) { V.copy(a.hero.tip); V.y += SMALL * 0.9; { const c = a.camera, far = V.z - c.position.z, top = W.set(V.x, V.y + SMALL * 1.3, V.z).project(c).y; V.y -= Math.max(0, top - 0.92) * far / c.projectionMatrix.elements[5]; } this.p.lerp(V, ease(this.hung)); r = lerp(this.r, SMALL * (1 + 0.06 * Math.sin(t * 6)), 1 - Math.exp(-dt * 8)); const up = ease(Math.max((this.held - HOME.at) / HOME.len, a.way.out * 1.2 - 0.2)) * (this.held > HOME.at ? 1 : 0); if (up > 0) { const c = a.camera.position; W.set(c.x + 34 * up, c.y + 30 * up, c.z + 92); this.p.lerp(W, up * up); r = lerp(r, HOME.r, up ** 4); } }
    this.r = q ? r : damp(this.r, r, caught ? 30 : 16, dt); const seen = Math.max(0.01, this.r), eye = a.camera.position; this.orb.mesh.visible = seen > 0.05; this.orb.set(this.p, seen, eye.distanceTo(this.p), 1.05 + 0.12 * Math.sin(t * 5.3) + 0.9 * a.flash + 0.3 * (f.rush ?? 0), caught ? this.hung * 0.75 : 0, t, caught ? 0 : 1);
    if (!bitten) a.sun.at.copy(this.p); a.sun.r = this.r; a.sun.on = damp(a.sun.on, caught || bitten ? 0 : 1, 6, dt);
    // the line it leaves: drops that hang in the air until he is through them
    if (!caught && !bitten && dt > 0) { if (Number.isNaN(this.laid) || this.p.z - this.laid > 30 || this.p.z < this.laid - 8) this.laid = this.p.z; while (this.laid + EVERY < this.p.z) { this.laid += EVERY; const w = rnd(Math.PI * 2), k = this.r * rnd(0.1, 0.75); this.drip(this.p.x + Math.cos(w) * k, this.p.y + Math.sin(w) * k, this.laid - this.r * 0.4, rnd(0.1, 0.3), rnd(1.2, 3), rnd(0.9, 1.6)); } }
    { const at = a.s.u.uFire.value as Vector4[], c = a.s.u.uFireC.value as Color[]; at[0].set(this.p.x, this.p.y, this.p.z, caught ? 26 : 24); c[0].copy(GOLDEN).multiplyScalar(bitten ? 0.4 : caught ? 2.6 : 2.2 + 2 * clamp(a.flash)); }
    this.was.copy(this.p); this.first = false;
  }
  warm(on: boolean) { if (on) { this.root.visible = true; this.drip(0, LIFT, 20, 0.2, 2, 9); } }
}
export const makeSun = () => new Sunny();
