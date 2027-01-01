/** What the epic leap does to the air and the stones: light that gathers, the bang, the dart across the gap (trails behind feet and sword, streaks of air that stand in the world and fly past, wind over the picture), the landing. One object for a whole road; add `root` to the scene. */
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight, Quaternion, ShaderMaterial, Vector3, type Object3D } from 'three';
import { clamp01, damp } from '../../comun/load.ts';
import { HUE, rnd, TAU } from '../../comun/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../comun/fx/marks.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import type { LeapEvent, LeapShow } from '../leap.ts';

const ICE = HUE.ice, BLUE = HUE.blue, DUST = new Color(0.72, 0.62, 0.70), P = new Vector3(), Q = new Quaternion(), S = new Vector3(), M = new Matrix4(), X = new Vector3(1, 0.4, 0.2).normalize();
/** Bands of light behind his feet and the tip of his sword. */
class Trail {
  readonly mesh: Mesh; private readonly p: BufferAttribute; private readonly a: BufferAttribute; private readonly way: Vector3[] = []; private left = 0; private static N = 30;
  constructor(private readonly thick = 1) { const N = Trail.N, g = new BufferGeometry(), idx: number[] = []; this.p = new BufferAttribute(new Float32Array(N * 6), 3); this.a = new BufferAttribute(new Float32Array(N * 4), 2); g.setAttribute('position', this.p); g.setAttribute('q', this.a); for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(idx); this.mesh = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, blending: AdditiveBlending, vertexShader: 'attribute vec2 q; varying vec2 k; void main() { k = q; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 k; void main() { float e = 1. - abs(k.x); gl_FragColor = vec4(mix(vec3(.05, .55, 1.), vec3(.6, 1., 1.), e * e * k.y) * e * k.y * k.y * .9, 1.);\n#include <colorspace_fragment>\n}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; }
  update(at: Vector3 | null, dt: number) {
    const w = this.way; if (at) { this.left = 1; if (!w.length || w[0].distanceToSquared(at) > 0.12) { w.unshift(at.clone()); if (w.length > Trail.N) w.pop(); } else w[0].copy(at); } else { this.left = Math.max(0, this.left - dt * 9); if (!this.left) w.length = 0; }
    this.mesh.visible = w.length > 1; if (!this.mesh.visible) return; for (let i = 0; i < Trail.N; i++) { const o = w[Math.min(i, w.length - 1)], k = Math.max(0, 1 - i / (w.length - 1)), wide = (0.03 + 0.07 * k) * this.thick; for (const s of [0, 1]) { this.p.setXYZ(i * 2 + s, o.x + (s ? wide : -wide), o.y, o.z); this.a.setXY(i * 2 + s, s ? 1 : -1, k * this.left); } } this.p.needsUpdate = this.a.needsUpdate = true;
  }
  clear() { this.way.length = 0; this.left = 0; this.mesh.visible = false; }
}
/** Stones that tremble, fly up and fall. */
class Rubble {
  readonly mesh: InstancedMesh; private readonly all: { p: Vector3; v: Vector3; s: number; a: number; w: number; t: number; deep: boolean }[] = []; private i = 0;
  constructor() { this.mesh = new InstancedMesh(new BoxGeometry(1, 0.8, 1.2), new MeshStandardMaterial({ color: '#7a6c80', roughness: 0.9 }), 60); this.mesh.frustumCulled = false; this.mesh.castShadow = true; for (let n = 0; n < 60; n++) this.all.push({ p: new Vector3(), v: new Vector3(), s: 0, a: 0, w: 0, t: 0, deep: false }); this.update(0); }
  throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number, life: number, deep = false) { const o = this.all[this.i = (this.i + 1) % 60]; o.p.set(x, y, z); o.v.set(vx, vy, vz); o.s = s; o.a = rnd(TAU); o.w = rnd(-9, 9); o.t = life; o.deep = deep; }
  update(dt: number) { this.all.forEach((o, i) => { if (o.t > 0) { o.t -= dt; o.v.y -= 11 * dt; o.p.addScaledVector(o.v, dt); o.a += o.w * dt; if (!o.deep && o.p.y < 0.06) { o.p.y = 0.06; o.v.y *= -0.35; o.v.x *= 0.6; o.v.z *= 0.6; o.w *= 0.5; } } this.mesh.setMatrixAt(i, M.compose(o.p, Q.setFromAxisAngle(X, o.a), S.setScalar(o.s * clamp01(o.t * 3)))); }); this.mesh.instanceMatrix.needsUpdate = true; }
  clear() { for (const o of this.all) o.t = 0; this.update(0); }
}
/** Streaks of air along the way. They stand still in the world, so their speed on the screen is his; never within `2.5` of his path, and gone far ahead: he and the place where he lands stay free. */
const makeStreaks = () => {
  const N = 80, g = new InstancedBufferGeometry(), seed = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seed[i] = Math.random(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('seed', new InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
  const u = { k: { value: 0 }, y: { value: 0 } }, mesh = new Mesh(g, new ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: `attribute vec4 seed; uniform float k, y; varying vec2 q; varying float a; void main() { q = position.xy; float r = 2.5 + 4.5 * seed.y, w = seed.x * 6.2832, far = mod(seed.z * 34. - cameraPosition.z, 34.), len = (1.2 + 3.6 * seed.w) * k;
      vec3 p = vec3(cos(w) * r, y + sin(w) * r, cameraPosition.z + far + position.y * len), side = normalize(cross(vec3(0., 0., 1.), p - cameraPosition)); p += side * position.x * (.016 + .022 * seed.w); a = k * smoothstep(1., 4., far) * smoothstep(26., 12., far) * (.35 + .65 * seed.w); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: 'varying vec2 q; varying float a; void main() { float e = (1. - q.x * q.x) * q.y * (1. - q.y) * 4.; gl_FragColor = vec4(mix(vec3(.25, .8, 1.), vec3(1.), .5 * e) * e * a * 1.3, 1.);\n#include <colorspace_fragment>\n}' })); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false; return { mesh, u };
};
/** Lines of wind and a dark border over the whole picture. */
const makeAir = () => { const u = { wind: { value: 0 }, dark: { value: 0 }, white: { value: 0 }, t: { value: 0 }, wide: { value: 1.78 } }, mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `varying vec2 q; uniform float wind, dark, white, t, wide; float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    void main() { vec2 p = vec2(q.x * wide, q.y + .1); float r = length(p), a = atan(p.y, p.x) * 24., i = floor(a), f = abs(fract(a) - .5), s = h(i), k = fract(s * 7. + t * (2.2 + 2. * s)), at = .55 + 1.9 * k; float line = step(.55, h(i + 3.)) * smoothstep(.16 + .1 * s, .0, f) * smoothstep(at - .5, at, r) * smoothstep(at + .10, at, r) * smoothstep(.55, 1.1, r); float d = dark * smoothstep(.45, 1.9, length(vec2(q.x * 1.25, q.y))), l = min(.75, line * wind * .7); vec3 c = mix(vec3(.05, .02, .12), vec3(.86, .97, 1.), l / max(.001, l + d * .8)); float o = max(l, d * .8); gl_FragColor = vec4(mix(c, vec3(.92, 1., 1.), white), max(o, white)); }` })); mesh.frustumCulled = false; mesh.renderOrder = 1000; return { mesh, u }; };

export class LeapFx {
  readonly root = new Group(); private readonly time = { value: 0 }; private readonly sparks = new Sparks(this.time, 700); private readonly marks = new Marks(this.time); private readonly trails = [new Trail(), new Trail(), new Trail(0.55)]; private readonly streaks = makeStreaks(); private hilt: Object3D | null = null; private readonly rubble = new Rubble(); private readonly air = makeAir(); private readonly glow: PointLight | null; private feet: Object3D[] = []; private drip = 0; private white = 0;
  /** `lamp`: with a light of its own (a road that counts its lights says false). */
  constructor(o: { lamp?: boolean } = {}) { this.glow = o.lamp === false ? null : new PointLight('#6FE6FF', 0, 9, 1.6); this.root.add(this.sparks.mesh, this.marks.mesh, this.rubble.mesh, this.air.mesh, this.streaks.mesh, ...this.trails.map((t) => t.mesh)); if (this.glow) this.root.add(this.glow); }
  /** The figure of the hero (src/drum-nou/art/hero.ts, or one with bones foot_R and foot_L). */
  follow(hero: Object3D) { this.feet = ['foot_R', 'foot_L'].map((n) => hero.getObjectByName(n)!).filter(Boolean); this.hilt = hero.getObjectByName('hilt') ?? null; }
  reset() { this.sparks.clear(); this.marks.clear(); this.rubble.clear(); for (const t of this.trails) t.clear(); this.white = 0; if (this.glow) this.glow.intensity = 0; }
  /** Before update(). */
  onEvent(e: LeapEvent, l: LeapShow) {
    const s = this.sparks, z = l.z;
    if (e.type === 'full') { this.marks.add(MARK.shock, 0, 0.04, z, ICE, 0.45, { lie: LIE.floor, from: 2.6, to: 0.7 }); this.white = 0.1; }
    else if (e.type === 'launch') {
      const big = e.kind === 'epic', k = big ? 1 : 0.4; this.white = big ? 0.42 : 0; s.dust(0, z, big ? 26 : 8, 7 * k + 1, DUST, big ? 1.0 : 0.5, 1); if (!big) return; this.marks.add(MARK.shock, 0, 0.05, z, ICE, 0.7, { lie: LIE.floor, from: 0.6, to: 6 }); this.marks.add(MARK.crack, 0, 0.03, z, ICE, 1.6, { lie: LIE.floor, from: 1.7, to: 1.9 }); s.burst(P.set(0, 0.3, z), 60, 11, ICE, 0.07, 0.8, 0.9);
      for (let i = 0; i < 20; i++) { const a = rnd(TAU); this.rubble.throw(Math.cos(a) * 1.1, 0.1, z + Math.sin(a) * 1.1, Math.cos(a) * rnd(1, 4), rnd(4, 8.5), Math.sin(a) * 2 + rnd(3, 9), rnd(0.1, 0.32), 2.4, true); }
    }
    else if (e.type === 'dart') {                                                                    // the air breaks behind him
      this.white = 0.16; this.marks.add(MARK.shock, 0, l.y + 0.8, z - 0.3, ICE, 0.45, { lie: LIE.face, from: 0.5, to: 4.2 }); this.marks.add(MARK.shock, 0, l.y + 0.8, z - 0.1, HUE.white, 0.3, { lie: LIE.face, from: 0.3, to: 2.4 });
      for (let i = 0; i < 34; i++) { const a = rnd(TAU), f = rnd(1.5, 5); s.one(Math.cos(a) * 0.3, l.y + 0.8 + Math.sin(a) * 0.4, z, Math.cos(a) * f, Math.sin(a) * f, -rnd(1, 5), rnd(0.25, 0.6), ICE, rnd(0.04, 0.08), 0.05, 1, 2); }
    }
    else if (e.type === 'top' && l.kind === 'short') { for (let i = 0; i < 16; i++) s.one(rnd(-3, 3), l.y + rnd(-1, 2.4), z + rnd(0, 7), rnd(-0.4, 0.4), rnd(-0.2, 0.5), -1, rnd(0.7, 1.4), ICE, rnd(0.05, 0.1), 0, 3, 0); }
    else if (e.type === 'touch') {
      const big = e.kind === 'epic'; s.dust(0, z, big ? 38 : 8, big ? 10 : 3, DUST, big ? 1.35 : 0.5, big ? 1.3 : 0.8, 0.6); if (!big) return; this.white = 0.3; this.marks.add(MARK.shock, 0, 0.05, z, ICE, 0.75, { lie: LIE.floor, from: 0.8, to: 7.5 }); this.marks.add(MARK.shock, 0, 0.05, z, HUE.white, 0.5, { lie: LIE.floor, from: 0.4, to: 4 }, 0.08); this.marks.add(MARK.crack, 0, 0.03, z, ICE, 2.6, { lie: LIE.floor, from: 2.7, to: 2.9 }); s.burst(P.set(0, 0.2, z), 60, 12, ICE, 0.07, 0.7, 0.7);
      for (let i = 0; i < 26; i++) { const a = rnd(TAU), r = rnd(0.7, 1.8), f = rnd(1.5, 5); this.rubble.throw(Math.cos(a) * r, 0.1, z + Math.sin(a) * r, Math.cos(a) * f, rnd(3, 7), Math.sin(a) * f, rnd(0.07, 0.2), 1.5); }
    }
    else if (e.type === 'grab') { const y = -0.1, at = l.at.far; for (let i = 0; i < 9; i++) this.rubble.throw(rnd(-0.8, 0.8), y, at - 0.1, rnd(-1, 1), rnd(0, 2), -rnd(0.5, 2), rnd(0.08, 0.2), 2, true); s.burst(P.set(0, 0.1, at), 16, 5, HUE.cream, 0.05, 0.5, 0.2); }
  }
  /** After the hero. dt: real seconds, 0 in a pause. `eye`: src/salt/show/eye.ts. */
  update(l: LeapShow | null, dt: number, eye: { wind: number; dark: number }, aspect: number) {
    const pace = l?.pace ?? 1, game = dt * Math.max(0.2, pace), epic = l?.kind === 'epic' && l.phase === 'air'; this.time.value += game;
    if (l?.phase === 'gather') {                                                                    // the light comes to him from all sides, small stones begin to rise
      this.drip += dt * (50 + 90 * l.light); for (; this.drip > 1; this.drip--) { const a = rnd(TAU), r = rnd(1.8, 3.4), y = rnd(0.05, 1.5), f = 6; this.sparks.one(Math.cos(a) * r, y, l.z + Math.sin(a) * r, -Math.cos(a) * r * f, (0.6 - y) * f * 0.5, -Math.sin(a) * r * f, 0.11 + rnd(0.06), ICE, rnd(0.05, 0.09), 0.03, 0, 0); }
      if (Math.random() < dt * 14 * l.light) { const a = rnd(TAU); this.rubble.throw(Math.cos(a) * 1.4, 0.08, l.z + Math.sin(a) * 1.4, 0, rnd(1.5, 3), 0, rnd(0.05, 0.12), 0.6); }
      this.marks.live(0, MARK.glow, 0, 0.6, l.z - 0.1, BLUE, 0.3, LIE.face, 0.9 + 0.5 * l.light, -0.8);
    }
    this.feet.forEach((f, i) => this.trails[i].update(epic && l!.u > 0.02 ? f.getWorldPosition(P) : null, dt)); this.trails[2].update(epic && l!.u > 0.02 && this.hilt ? this.hilt.localToWorld(P.set(0, 0.95, 0)) : null, dt); this.streaks.u.k.value = damp(this.streaks.u.k.value, l?.rush ?? 0, 16, dt); this.streaks.u.y.value = 1 + Math.max(0, l?.y ?? 0) * 0.8; this.streaks.mesh.visible = this.streaks.u.k.value > 0.02; this.rubble.update(game * 1.0);
    if (this.glow) { this.glow.position.set(0, 0.9 + Math.max(0, l?.y ?? 0), (l?.z ?? 0) + 0.4); this.glow.intensity = damp(this.glow.intensity, l?.phase === 'gather' ? 5 + 22 * l.light : epic ? 9 : 0, 9, dt); }
    this.white *= Math.exp(-dt * 11); const a = this.air.u; a.wind.value = eye.wind; a.dark.value = eye.dark; a.white.value = this.white < 0.01 ? 0 : this.white; a.t.value += dt * Math.max(0.25, pace); a.wide.value = aspect; this.air.mesh.visible = eye.wind > 0.01 || eye.dark > 0.01 || a.white.value > 0;
    this.sparks.flush(); this.marks.flush();
  }
}
