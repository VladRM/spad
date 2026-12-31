/**
 * Long bands of light (chapter 2). One draw call each.
 *   Slings    what leaves the sword and must be seen to arrive: a curved band from the blade over the outer side to the jaws round the sun; one great sickle that is drawn out along its way and follows its own point. Nothing else is drawn for such a cut (fx-cuts asks `has`)
 *   Ribbons   the way up: two bands, gold and light blue, wind round the shaft far ahead of him and past him. They stand still in the air, he flies through them
 *   Tips      two threads from the ends of the wings, for a moment after a clean hole
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector3, type IUniform } from 'three';
import { clamp, damp, light, u } from '../../comun/fx/glsl.ts';
import { shooter } from '../art/flock-fall.ts';
import type { FlightView } from '../types.ts';
import { LIFT, rise, side, type Air } from './part.ts';

/** u 0..1 along, v -1..1 across. */
function band(seg: number) { const p: number[] = [], idx: number[] = []; for (let i = 0; i <= seg; i++) { p.push(i / seg, -1, 0, i / seg, 1, 0); if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); } } const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); return g; }

const MOST = 14;
/** a: where it began, as seen from him (z before him); c: its bow; b: where it goes. */
interface Sling { id: number; on: boolean; seen: number; mine: boolean; p: number; end: number; a: Vector3; c: Vector3; b: Vector3; wide: number; /** goes by itself: seconds it needs, else 0 */ own: number; age: number; near: number; /** which edge is the outer one */ turn: number }
/** Its way is even on the screen, not in the air: else it would be at its end at once, so deep does it fly. */
const near = (s: { a: Vector3; b: Vector3 }, eye: number) => clamp((s.a.z - eye) / Math.max(1, s.b.z - eye), 0.05, 1);
export class Slings {
  readonly mesh: Mesh; private readonly list: Sling[] = Array.from({ length: MOST }, () => ({ id: -1, on: false, seen: 0, mine: false, p: 0, end: 0, a: new Vector3(), c: new Vector3(), b: new Vector3(), wide: 1, own: 0, age: 0, near: 1, turn: 1 })); private readonly at: InstancedBufferAttribute[]; private n = 0;
  constructor() {
    const g = band(26); this.at = ['pa', 'pc', 'pb', 'how'].map((name) => { const a = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; }); g.instanceCount = 0;
    // pa.w head 0..1, pc.w tail 0..1 as they run on the screen, pb.w strength, how.x half its width, how.y how much nearer to the eye it begins than it ends
    this.mesh = new Mesh(g, light({}, `
      attribute vec4 pa, pc, pb, how; varying vec2 q; varying float k; vec3 on(float s) { s = s * how.y / (1. - s * (1. - how.y)); return mix(mix(pa.xyz, pc.xyz, s), mix(pc.xyz, pb.xyz, s), s); }
      void main() { q = position.xy; k = pb.w; float s = mix(pc.w, pa.w, q.x); vec4 A = viewMatrix * vec4(on(s), 1.), B = viewMatrix * vec4(on(s + .02), 1.); vec2 d = B.xy / max(.3, -B.z) - A.xy / max(.3, -A.z); float l = length(d); d = l > 1e-5 ? d / l : vec2(0., 1.); A.xy += vec2(-d.y, d.x) * q.y * how.z * how.x * (.45 + .075 * -A.z) * pow(sin(3.1416 * pow(q.x, 1.5)), .75) * smoothstep(.5, 3., -A.z); gl_Position = projectionMatrix * A; }`, `
      /* one great sickle: its outer edge white and sharp, light blue behind it, torn threads on the inner side */
      varying vec2 q; varying float k; void main() { vec4 o = vec4(0.); float x = q.x, y = (1. - q.y) * .5, aa = fwidth(y), f = smoothstep(0., .5, x) * k, in1 = smoothstep(0., .04 + aa, y), th = n2(vec2(x * 3., y * 13.)); over(o, vec3(.02, .16, .60), .60 * f * in1 * smoothstep(1., .5, y)); over(o, BLUE, .95 * f * in1 * smoothstep(.80, .35, y + .3 * th)); over(o, ICE, f * in1 * smoothstep(.62, .22, y + .25 * th)); over(o, vec3(1.), f * in1 * smoothstep(.24, .15, y)); over(o, vec3(1.), .8 * f * smoothstep(.72, .8, th) * smoothstep(.8, .5, y)); gl_FragColor = o; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  private free() { for (const s of this.list) if (!s.on) { s.age = 0; return s; } return null; }
  /** It leaves the hand on the side to which the blade went, swings wide out to that side and comes in from there: only so its way is seen at all, else it would lie between him and the sun. */
  private bend(s: Sling, degrees: number, k: number) { const x = side(degrees), y = rise(degrees), w = Math.abs(x) < 0.2 ? 0.7 : Math.sign(x) * Math.max(0.7, Math.abs(x)); s.c.copy(s.a).lerp(s.b, 0.45); s.turn = w > 0 ? 1 : -1; s.c.x += w * k; s.c.y += (0.25 + 0.35 * y) * k; }
  /** By itself, from the blade to b (as seen from him), in `own` seconds. */
  send(from: Vector3, z: number, b: Vector3, degrees: number, own: number) { const s = this.free(); if (!s) return; s.on = true; s.id = -2; s.mine = true; s.p = 0; s.end = 0; s.own = own; s.wide = 0.42; s.a.copy(from); s.a.z -= z; s.b.copy(b); s.b.z -= z; s.near = near(s, -6); this.bend(s, degrees, 3); }
  has(id: number) { for (const s of this.list) if (s.on && s.id === id) return true; return false; }
  /** `jaws`: they fly at the jaws round the sun, else at the dragon himself. */
  update(v: FlightView, a: Air, jaws: boolean, dt: number) {
    const to = jaws || !a.dragon.shown ? a.sun.at : a.dragon.chest, off = jaws ? a.sun.r * 0.8 : 1.2, end = jaws ? v.sun.z : v.dragon.z; this.n++; const z = v.flyer.z; for (const q of v.shots) {
      if (v.chapter !== 2 || q.to?.kind !== 'dragon') continue; let s: Sling | null = null; for (const x of this.list) if (x.on && x.id === q.id) s = x; const far = Math.max(1, end - z), p = clamp((q.z - z) / far); if (!s) { if (!q.mine && q.z <= z + 0.2) continue; s = this.free(); if (!s) continue; s.on = true; s.id = q.id; s.mine = q.mine; s.p = 0; s.end = 0; s.own = 0; s.wide = q.mine ? 0.8 : 0.24; if (q.mine) { s.a.copy(a.hero.chest); s.a.x += side(q.degrees) * 1.1; s.a.y += 0.5 + 0.5 * rise(q.degrees); s.a.z += 0.6; } else if (!shooter(v, q, s.a)) s.a.set(q.x, q.y + LIFT, z + 2); s.a.z -= z; s.b.copy(to); s.b.z -= z + off; this.bend(s, q.degrees, q.mine ? 7 : 2); }
      s.seen = this.n; s.age += dt; s.near = near(s, a.camera.position.z - z); /* never faster than the eye can follow */ s.p = Math.max(s.p, Math.min(1, p / (s.near + p * (1 - s.near)), s.age / 0.22)); s.b.copy(to); s.b.z -= z + off;
    }
    let n = 0; for (const s of this.list) { if (!s.on) continue; if (s.own) { s.p = Math.min(1, s.p + dt / s.own); if (s.p >= 1) s.end += dt / 0.16; } else if (s.seen !== this.n) { s.p = 1; s.end += dt / 0.16; } if (s.end >= 1) { s.on = false; continue; }
      const [A, C, B, H] = this.at, long = s.mine ? 0.9 : 0.3, from = Math.max(0, s.p - long), tail = from + (1 - from) * s.end; A.setXYZW(n, s.a.x, s.a.y, s.a.z + z, s.p); C.setXYZW(n, s.c.x, s.c.y, s.c.z + z, tail); B.setXYZW(n, s.b.x, s.b.y, s.b.z + z, 1 - s.end * s.end); H.setXYZW(n++, s.wide, s.near, s.turn, 0); }
    (this.mesh.geometry as InstancedBufferGeometry).instanceCount = n; this.mesh.visible = n > 0; if (n) for (const x of this.at) x.needsUpdate = true;
  }
  clear() { for (const s of this.list) s.on = false; this.mesh.visible = false; }
}

export class Ribbons {
  readonly mesh: Mesh; private readonly un; private k = 0; private from = NaN; private phase = 0;
  constructor(time: IUniform<number>) {
    const g = band(200); g.setAttribute('which', new InstancedBufferAttribute(new Float32Array([0, 1]), 1)); g.instanceCount = 2; this.un = { time, z: u(0), mid: u([0, 0]), k: u(0), far: u(0), out1: u(0), phase: u(0), from: u(0) };
    this.mesh = new Mesh(g, light(this.un, `
      attribute float which; uniform float z, k, far, out1, phase, from; uniform vec2 mid; varying vec2 q; varying float f, w1, s1;
      /* z runs from behind the eye to far up the way, close steps near him */ vec3 on(float s) { float d = -9. + s * s * far + s * 14., Z = z + d, a = phase + which * 3.1416 + (Z - from) * .092, r = 6.6 + 1.5 * sin((Z - from) * .05 + which * 2.) + out1 * 7. * smoothstep(0., 60., d); return vec3(mid + vec2(cos(a) * 1.12, sin(a) * .92) * r, Z); }
      void main() { q = position.xy; float s = q.x; vec3 p = on(s); vec4 A = viewMatrix * vec4(p, 1.), B = viewMatrix * vec4(on(s + .004), 1.); vec2 d = B.xy / max(.3, -B.z) - A.xy / max(.3, -A.z); d = length(d) > 1e-5 ? normalize(d) : vec2(1., 0.); float beat = .75 + .25 * sin(p.z * .21 + which * 2.); A.xy += vec2(-d.y, d.x) * q.y * (.34 * beat + .10) * k;
        w1 = which; s1 = (p.z - from) * .13; f = k * smoothstep(1.2, 4., -A.z) * smoothstep(1., .72, s) * smoothstep(from - 2., from + 6., p.z); if (A.z > -.3) A.z = -.3; gl_Position = projectionMatrix * A; }`, `
      varying vec2 q; varying float f, w1, s1; uniform float time; void main() { vec4 o = vec4(0.); float y = abs(q.y), run = n2(vec2(s1 * 2.4 - time * 5., w1 * 7.)); vec3 c = mix(GOLD, ICE, w1), dk = mix(DEEP, BLUE, w1); over(o, dk, .55 * smoothstep(1., .25, y)); over(o, c, .95 * smoothstep(.62, .34, y)); over(o, mix(CREAM, vec3(1.), w1), smoothstep(.36, .10, y) * (.55 + .45 * smoothstep(.35, .7, run))); gl_FragColor = o * f; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
  }
  update(v: FlightView, a: Air, dt: number) {
    const on = v.chapter === 2 && v.stretch === 'rise' && a.way.turn > 0.35; if (on && Number.isNaN(this.from)) { this.from = v.flyer.z - 4; this.phase = Math.random() * 6; } this.k = damp(this.k, on ? 1 - 0.75 * a.way.out : 0, on ? 3 : 5, dt); this.mesh.visible = this.k > 0.02; if (!this.mesh.visible) { if (!on) this.from = NaN; return; }
    const n = this.un; n.z.value = v.flyer.z; n.mid.value[0] += (v.flyer.x * 0.35 - n.mid.value[0]) * (1 - Math.exp(-dt * 3)); n.mid.value[1] = LIFT + 0.9; n.k.value = this.k; n.far.value = 26 + 80 * a.way.turn; n.out1.value = a.way.out; n.phase.value = this.phase; n.from.value = this.from;
  }
  clear() { this.k = 0; this.from = NaN; this.mesh.visible = false; }
}

const LONG = 26;
export class Tips {
  readonly mesh: Mesh; private readonly pos: BufferAttribute; private readonly far: BufferAttribute; private readonly line = new Float32Array(LONG * 6); private n = 0; private k = 0;
  constructor() {
    // for each side a strip; `way`: to the next point, `far`: 0..1 along, -1..1 across, strength
    const g = new BufferGeometry(), idx: number[] = []; g.setAttribute('position', this.pos = new BufferAttribute(new Float32Array(LONG * 12), 3)); g.setAttribute('far', this.far = new BufferAttribute(new Float32Array(LONG * 12), 3)); this.pos.setUsage(DynamicDrawUsage); this.far.setUsage(DynamicDrawUsage); for (let s = 0; s < 2; s++) for (let i = 1; i < LONG; i++) { const a = s * LONG * 2 + i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); } g.setIndex(idx);
    this.mesh = new Mesh(g, light({}, 'attribute vec3 far; varying vec3 d; void main() { d = far; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', 'varying vec3 d; void main() { vec4 o = vec4(0.); float y = abs(d.y), f = (1. - d.x) * d.z; over(o, BLUE, .6 * f * smoothstep(1., .3, y)); over(o, ICE, f * smoothstep(.6, .25, y)); over(o, vec3(1.), f * smoothstep(.3, .1, y)); gl_FragColor = o; }')); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  glow(k: number) { this.k = Math.max(this.k, k); }
  /** The ends of the wings: beside his feet, turned as he leans. They fall back slowly, so that the thread is seen before it is gone. */
  update(v: FlightView, a: Air, dt: number) {
    this.k = damp(this.k, 0, 2.8, dt); this.mesh.visible = this.k > 0.03; if (!this.mesh.visible) { this.n = 0; return; } const l = this.line, z = v.flyer.z, f = a.hero.feet, b = v.flyer.bank * 0.6, wide = 2.85 - 0.9 * Math.max(v.flyer.dive, v.flyer.rush ?? 0); if (dt > 0) { for (let i = 0; i < this.n; i++) { l[i * 6 + 2] -= 9 * dt; l[i * 6 + 5] -= 9 * dt; } l.copyWithin(6, 0, (LONG - 1) * 6); this.n = Math.min(LONG, this.n + 1); for (let s = 0; s < 2; s++) { const x = s ? -wide : wide; l[s * 3] = f.x + x * Math.cos(b); l[s * 3 + 1] = f.y - 0.05 + x * Math.sin(b); l[s * 3 + 2] = f.z - z - 0.5; } }
    for (let s = 0; s < 2; s++) for (let i = 0; i < LONG; i++) { const j = Math.min(i, this.n - 1) * 6 + s * 3, o = (s * LONG + i) * 2, k = i / (LONG - 1), w = 0.10 * (1 - 0.6 * k); for (const q of [0, 1]) { this.pos.setXYZ(o + q, l[j], l[j + 1] + (q ? w : -w), l[j + 2] + z); this.far.setXYZ(o + q, i < this.n ? k : 1, q ? 1 : -1, Math.min(1, this.k)); } } this.pos.needsUpdate = this.far.needsUpdate = true;
  }
  clear() { this.n = 0; this.k = 0; this.mesh.visible = false; }
}
