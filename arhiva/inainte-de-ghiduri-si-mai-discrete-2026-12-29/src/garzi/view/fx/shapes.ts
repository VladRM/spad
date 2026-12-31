/** Pieces of light used by index.ts: crescents that run out of a cut, straight beams (one draw call), the mark that says "now", the hero's echo in time. */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, FrontSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, PlaneGeometry, type Color, type IUniform, type Object3D, type Material, type PerspectiveCamera, type SkinnedMesh, Vector3 } from 'three';
import { clamp, damp, light, u, type U } from '../../../act/view/fx/glsl.ts';
import { GUIDE } from '../../../act/view/fx/guides.ts';

// ───────────────────────── crescents
const CRES_V = 'varying vec2 q; varying float deep1; uniform vec3 mid, f, w; uniform float r0, r1, half1, near; void main() { q = uv; float a = (uv.x * 2. - 1.) * half1, r = mix(r0, r1, uv.y); vec4 m = viewMatrix * vec4(mid + (f * cos(a) + w * sin(a)) * r, 1.); deep1 = -m.z; m.xyz *= 1. - near / max(1.5, deep1); gl_Position = projectionMatrix * m; }';
const CRES_F = `
  varying vec2 q; varying float deep1; uniform float k, seed, body; uniform vec3 tint, deep, dark;
  void main() {
    float head = 1. - pow(1. - clamp(k / .38, 0., 1.), 2.4), tail = pow(clamp((k - .2) / .8, 0., 1.), 1.4), s = q.x, f = 1. - k, wide = sin(3.1416 * pow(clamp(s / max(head, .01), 0., 1.), 1.5)) * body * (1. - .55 * k), y = 1. - q.y; vec4 o = vec4(0.);
    float on = step(s, head) * smoothstep(tail - .05, tail + .22, s); if (on <= 0. || wide < .01 || y > wide * 1.15) discard; float v = y / wide, n = n2(vec2(y * 30. + seed, s * 5.)), n1 = n2(vec2(y * 70., s * 9. + seed)), aa = fwidth(q.y) * 1.5;
    float tear = smoothstep(k * 1.3 - .45, k * 1.3 - .1, n), out1 = smoothstep(0., aa, y); over(o, dark, .45 * on * smoothstep(1.15, .7, v)); over(o, deep, .9 * on * out1 * smoothstep(1., .55, v) * tear); over(o, tint, on * out1 * smoothstep(.72, .5, v + .35 * (n - .5)) * tear); over(o, vec3(1.), on * out1 * smoothstep(.34, .22, v + .22 * (n1 - .5)));
    gl_FragColor = o * min(1., f * 3.2) * smoothstep(1.7, 3.2, deep1);
  }`;
interface Cres { mesh: Mesh; u: U; age: number; life: number; from: number; grow: number; wide: number; way: Vector3; move: number }
export class Crescents {
  readonly root = new Group(); private readonly all: Cres[] = []; private i = 0;
  constructor(n = 5) {
    const g = new PlaneGeometry(1, 1, 40, 1);
    for (let i = 0; i < n; i++) { const o: U = { mid: u(new Vector3()), f: u(new Vector3()), w: u(new Vector3()), r0: u(1), r1: u(2), half1: u(1), k: u(0), seed: u(0), body: u(1), near: u(0), tint: u(null), deep: u(null), dark: u(null) }, mesh = new Mesh(g, light(o, CRES_V, CRES_F)); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.visible = false; this.root.add(mesh); this.all.push({ mesh, u: o, age: 9, life: 1, from: 1, grow: 0, wide: 1, way: new Vector3(), move: 0 }); }
  }
  /** mid: centre of the arc; f: its middle direction; w: the way the blade goes; r: outer radius, grows by `grow`; move: metres it flies along f; near: drawn so far in front of its place, so that he does not hide it. */
  add(mid: Vector3, f: Vector3, w: Vector3, r: number, wide: number, half1: number, life: number, tint: Color, deep: Color, dark: Color, grow = 0.4, move = 0, near = 0.9) {
    const c = this.all[this.i = (this.i + 1) % this.all.length], o = c.u; (o.mid.value as Vector3).copy(mid); (o.f.value as Vector3).copy(f); (o.w.value as Vector3).copy(w); o.half1.value = half1; o.near.value = near; o.tint.value = tint; o.deep.value = deep; o.dark.value = dark; o.seed.value = Math.random() * 50; c.from = r; c.wide = wide; c.grow = grow; c.move = move; c.life = life; c.age = 0; c.way.copy(mid);
  }
  update(dt: number) { for (const c of this.all) { const k = c.age / c.life; c.mesh.visible = k < 1; if (k >= 1) continue; const e = 1 - (1 - k) ** 3, r = c.from + c.grow * e, o = c.u; (o.mid.value as Vector3).copy(c.way).addScaledVector(o.f.value as Vector3, c.move * e); o.r1.value = r; o.r0.value = Math.max(0.05, r - c.wide); o.k.value = k; c.age += dt; } }
  clear() { for (const c of this.all) { c.age = 9; c.life = 1; c.mesh.visible = false; } }
  warm(c: Color) { for (const x of this.all) { x.mesh.visible = true; x.u.tint.value ??= c; x.u.deep.value ??= c; x.u.dark.value ??= c; } }
}

// ───────────────────────── beams
export const BEAM = { trail: 0, aim: 1, blade: 2, slit: 3 } as const;
const BEAM_V = `
  attribute vec3 from, to, tint; attribute vec4 look; varying vec2 q; varying vec3 c; varying float k, len, alpha; flat varying int kind;
  void main() {
    alpha = 1. - ${(1 - GUIDE.trace).toFixed(3)} * smoothstep(${(GUIDE.lasts - 0.06).toFixed(3)}, ${(GUIDE.lasts + 0.06).toFixed(3)}, look.z); q = vec2(position.x + .5, position.y * 2.); c = tint; kind = int(look.y + .5); k = look.z; len = distance(from, to); if (look.x <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vec4 a = viewMatrix * vec4(from, 1.), b = viewMatrix * vec4(to, 1.); vec3 d = b.xyz - a.xyz; if (kind == 2) { b.xyz += normalize(d) * look.x * .6; } vec3 m = mix(a.xyz, b.xyz, q.x), x = cross(d, m); x = length(x) > 1e-4 ? normalize(x) : vec3(1., 0., 0.); m += x * q.y * look.x; m *= 1. - look.w / max(1., -m.z); gl_Position = projectionMatrix * vec4(m, 1.);
  }`;
const BEAM_F = `
  varying vec2 q; varying vec3 c; varying float k, len, alpha; flat varying int kind; uniform float time;
  void main() {
    vec4 o = vec4(0.); float x = q.x, y = abs(q.y);
    if (kind == 0) { float w = pow(x, 1.4), n = n2(vec2(q.y * 5., x * 5. - time * 14.)); over(o, c * .25, .35 * smoothstep(1., .5, y / max(w, .02)) * x); add(o, c, .55 * exp(-y / max(w, .02) * 3.) * x * smoothstep(1., .7, y)); over(o, c, smoothstep(.55, .3, y / max(w, .02) + .4 * (n - .5)) * x); over(o, vec3(1.), smoothstep(.26, .1, y / max(w, .02)) * x * x); }
    else if (kind == 1) { float on = step(x, k), dash = smoothstep(0., .1, fract(x * len * 1.1 - time * 3.)) * smoothstep(.62, .5, fract(x * len * 1.1 - time * 3.)), e = smoothstep(0., .05, x); over(o, SHADE, .5 * smoothstep(.75, .3, y) * e); over(o, c, mix(.5 * dash, 1., on) * smoothstep(.38, .28, y) * e); over(o, vec3(1., .98, .9), on * smoothstep(.2, .1, y) * e); add(o, c, on * ${(0.45 * GUIDE.glow).toFixed(3)} * exp(-y * 3.5) * smoothstep(1., .6, y) * e); o *= ${GUIDE.strength.toFixed(3)} * alpha; }
    else if (kind == 2) { float tip = smoothstep(1., 1. - .55 / max(len, 1.), x), w = .36 * tip * smoothstep(-.02, .03, x), aa = fwidth(q.y) * 1.2, n = n2(vec2(x * len * 1.6 - time * 9., q.y * 3.)); add(o, BLUE, k * .85 * exp(-max(0., y - w) * 4.6) * smoothstep(1., .55, y) * smoothstep(0., .06, x) * smoothstep(1.02, .9, x)); over(o, BLUE, k * .85 * smoothstep(w + .16, w - .02, y) * step(.01, w)); over(o, c, k * smoothstep(w + aa, w - aa, y)); over(o, vec3(1.), k * smoothstep(w * (.62 + .2 * n) + aa, w * (.5 + .2 * n) - aa, y)); }
    else { float w = pow(sin(3.1416 * x), .8) * .5; add(o, c, k * .7 * exp(-y * 4.) * w * 2. * smoothstep(1., .6, y)); over(o, BLUE, k * smoothstep(w * .5 + .06, w * .5, y)); over(o, vec3(1.), min(1., k * 1.6) * smoothstep(w * .34 + .02, w * .34 - .02, y)); }
    gl_FragColor = o;
  }`;
export class Beams {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute[]; private readonly used: Uint8Array; private any = 0;
  constructor(time: IUniform<number>, readonly n = 14) {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1, 10, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n; this.used = new Uint8Array(n);
    this.at = ([['from', 3], ['to', 3], ['tint', 3], ['look', 4]] as const).map(([name, size]) => { const a = new InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; }); this.mesh = new Mesh(g, light({ time }, BEAM_V, BEAM_F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  /** Seen in this picture only. width: half of it, glow included; near: drawn so far in front of its place. */
  put(slot: number, a: Vector3, b: Vector3, c: Color, width: number, kind: number, k = 1, near = 0) { const [from, to, tint, look] = this.at; from.setXYZ(slot, a.x, a.y, a.z); to.setXYZ(slot, b.x, b.y, b.z); tint.setXYZ(slot, c.r, c.g, c.b); look.setXYZW(slot, width, kind, k, near); this.used[slot] = 1; this.any = 2; }
  flush() { for (let i = 0; i < this.n; i++) { if (!this.used[i]) this.at[3].setX(i, 0); this.used[i] = 0; } this.mesh.visible = this.any > 0; if (this.any) { this.any--; for (const a of this.at) a.needsUpdate = true; } }
}

// ───────────────────────── now!
const NOW_F = `
  varying vec2 p; uniform float k, many, beat, time, fade;
  float star(vec2 q, float s) { q = abs(q) / s; return pow(q.x, .56) + pow(q.y, .56) - 1.; }
  void main() {
    float r = length(p), aa = fwidth(p.x) * 1.3, a = atan(p.x, p.y) / TAU + .5; vec4 o = vec4(0.); if (r > 1.) discard; float late = smoothstep(.3, .05, k);
    if (many < .5) {
      float R = mix(.33, .90, k), w = ${(0.085 * GUIDE.line).toFixed(3)}; over(o, NIGHT, .75 * band(r, R - w - .05, R + .05, .02)); over(o, mix(ICE, vec3(1.), late), band(r, R - w, R, aa));
      float t = abs(fract(a * 4. + .5) - .5) / 4. * TAU * r, d = max(t - (r - R + .30) * .55, r - R + w + .02); d = max(d, R - .30 - r); over(o, NIGHT, .7 * smoothstep(.05, .0, d)); over(o, vec3(1.), smoothstep(aa, -aa, d));
    } else {
      // a thin wheel round him, wedges that bite in from outside: he stays to be seen
      float b = 1. + .07 * beat, R = .80 * b, w = .055 + .03 * beat, on = step(fract(a + .5), k), sp = abs(fract(a * 8. + time * .4) - .5) / 8. * TAU * r, d = max(sp - (r - R + .20) * .5, r - R + w * .4); d = max(d, R - .20 - r);
      over(o, NIGHT, .55 * band(r, R - w - .035, R + .035, .015)); over(o, mix(ICE, vec3(1.), .25 + .75 * beat), on * band(r, R - w, R, aa)); over(o, NIGHT, .55 * smoothstep(.04, 0., d)); over(o, mix(ICE, vec3(1.), .5), smoothstep(aa, -aa, d));
    }
    float s = (many < .5 ? .42 : .21) * (1. + .05 * sin(time * 9.) + .35 * beat), g = star(p, s), t = many < .5 ? 1. : 1.6; over(o, NIGHT, .75 * smoothstep(.30 * t, .10, g)); over(o, ICE, smoothstep(.06, -.02, g)); over(o, vec3(1.), smoothstep(-.18, -.30, g)); add(o, ICE, (many < .5 ? .15 : .05) * exp(-r * 6.));
    gl_FragColor = o * fade * ${GUIDE.mark.strength.toFixed(3)};
  }`;
/** The player's own light on the place that is open now. It closes as the time runs out; a guard out of breath wears a wheel instead that runs empty and beats at every hit. */
export class NowMark {
  readonly mesh: Mesh; private readonly u: U; private age = 9; private seen = 0; private size = 1;
  constructor(time: IUniform<number>) { this.u = { k: u(1), many: u(0), beat: u(0), fade: u(1), time }; this.mesh = new Mesh(new PlaneGeometry(2, 2), light(this.u, 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', NOW_F, { depth: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.visible = false; }
  hit(power: number) { this.u.beat.value = Math.min(1, 0.6 + power * 0.4); }
  update(on: boolean, at: Vector3, k: number, many: boolean, camera: PerspectiveCamera, dt: number, size = 1) {
    on &&= k > 1 - GUIDE.lasts; k = (k - 1 + GUIDE.lasts) / GUIDE.lasts;   // it closes a little before the chance does
    if (on) this.size = size; if (on) { if (this.age > 1) this.mesh.position.copy(at); this.age = this.age > 1 ? 0 : this.age; this.seen = 1; this.u.k.value = clamp(k); this.u.many.value = many ? 1 : 0; this.mesh.position.lerp(at, 1 - Math.exp(-dt * 25)); } else { this.seen = Math.max(0, this.seen - dt / GUIDE.out); this.age = this.seen ? this.age : 9; }
    this.age = on ? Math.min(1, this.age + dt) : this.age; this.u.beat.value = damp(this.u.beat.value as number, 0, 9, dt); this.u.fade.value = this.seen; this.mesh.visible = this.seen > 0; if (!this.seen) return;
    const far = camera.position.distanceTo(this.mesh.position) / 7 * (camera.fov / 45); this.mesh.quaternion.copy(camera.quaternion); this.mesh.scale.setScalar(far * this.size * GUIDE.mark.size * (many ? 1.3 : 0.86) * (1 + 0.12 * Math.exp(-this.age * 14)));
  }
  clear() { this.seen = 0; this.age = 9; this.mesh.visible = false; }
}

// ───────────────────────── echo
const MAX = 44;
const ECHO_V = `attribute float part; uniform mat4 parts[${MAX}]; varying vec3 n; varying float y; void main() { mat4 m = parts[int(part + .5)]; vec4 w = m * vec4(position, 1.); n = mat3(viewMatrix) * normalize(mat3(m) * normal); y = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`;
const ECHO_F = 'varying vec3 n; varying float y; uniform float k, time; void main() { float f = 1. - k, e = pow(1. - abs(normalize(n).z), 1.6), l = .75 + .25 * sin(y * 70. - time * 22.); vec4 o = vec4(0.); add(o, BLUE, f * f * .30 * l); add(o, ICE, f * f * 1.05 * e * l); gl_FragColor = o; }';
/** The hero as he stood a moment ago, made of light: all his rigid parts in one mesh, moved by matrices that were kept. Works for loose meshes and for skins whose vertices hang on one bone each. */
export class Echo {
  readonly root = new Group(); private readonly parts: ((out: Matrix4) => void)[] = []; private readonly kept = Array.from({ length: MAX }, () => new Matrix4()); private ok = false; private readonly shown: { mesh: Mesh; u: U; m: Matrix4[]; age: number; life: number }[] = []; private i = 0; private readonly g = new BufferGeometry();
  constructor(hero: Object3D, time: IUniform<number>) {
    const P: number[] = [], N: number[] = [], part: number[] = [], idx: number[] = [], bones = new Map<object, number>();
    hero.traverseVisible((o) => {
      const m = o as SkinnedMesh, mat = m.material as { transparent?: boolean } | undefined, g = m.geometry; if (!m.isMesh || (o as { isInstancedMesh?: boolean }).isInstancedMesh || !g.attributes.normal || Array.isArray(mat) || mat?.transparent) return; const p = g.attributes.position as BufferAttribute, q = g.attributes.normal, j = g.attributes.skinIndex; if (p.usage === DynamicDrawUsage) return;       // cloth has no matrix
      const base = P.length / 3, own = this.parts.length; if (!m.isSkinnedMesh) { if (own >= MAX) return; this.parts.push((out) => { out.copy(m.matrixWorld); }); }
      for (let i = 0; i < p.count; i++) { let n = own; if (m.isSkinnedMesh) { const b = j.getX(i), bone = m.skeleton.bones[b]; n = bones.get(bone) ?? -1; if (n < 0) { n = Math.min(MAX - 1, this.parts.length); bones.set(bone, n); if (this.parts.length < MAX) this.parts.push((out) => { out.multiplyMatrices(bone.matrixWorld, m.skeleton.boneInverses[b]); }); } } P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); part.push(n); }
      const from = Math.max(0, g.drawRange.start), all = g.index ? g.index.count : p.count, to = Math.min(all, from + g.drawRange.count); for (let i = from; i < to; i++) idx.push(base + (g.index ? g.index.getX(i) : i));
    });
    const g = this.g; g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); if (!idx.length) return;
    for (let i = 0; i < 2; i++) { const m = Array.from({ length: MAX }, () => new Matrix4()), o: U = { parts: u(m), k: u(0), time }, mat = light(o, ECHO_V, ECHO_F); mat.side = FrontSide; const mesh = new Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5; this.root.add(mesh); this.shown.push({ mesh, u: o, m, age: 9, life: 1 }); }
  }
  /** Remembers how he stands now. */
  keep() { for (let i = 0; i < this.parts.length; i++) this.parts[i](this.kept[i]); this.ok = true; }
  /** Shows what was kept (or how he stands now). */
  show(now: boolean, life = 0.45) { const s = this.shown[this.i = (this.i + 1) % 2]; if (!s || !now && !this.ok) return; for (let i = 0; i < this.parts.length; i++) if (now) this.parts[i](s.m[i]); else s.m[i].copy(this.kept[i]); s.age = 0; s.life = life; }
  update(dt: number) { for (const s of this.shown) { const k = s.age / s.life; s.mesh.visible = k < 1; s.u.k.value = Math.min(1, k); s.age += dt; } }
  clear() { for (const s of this.shown) { s.age = 9; s.life = 1; s.mesh.visible = false; } this.ok = false; }
  warm() { for (const s of this.shown) s.mesh.visible = true; }
  dispose() { this.g.dispose(); for (const s of this.shown) (s.mesh.material as Material).dispose(); this.root.removeFromParent(); }
}
