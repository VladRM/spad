/**
 * Small solid and drawn things of the great dragon in the tower (chapter 2): three calls, one paint.
 *   Whip     his tail as a beam through the shaft (block 'tail'): a chain of scaled rings, gold spikes towards us, the arrow at its end. The rules hurt within `hy` of a straight line through (x, y); the rings lie on that line when he is there, before that they lag like a whip
 *   Wheels   two cog wheels at the wall in which this very tail is caught
 *   Chips    teeth and golden scales that a hit knocks off him: they tumble towards us and past
 *   Toons    stars round a beaten head, smoke out of ears and nostrils (one quad each)
 * Normals come from the picture itself: all of it is cut flat, like the rest of him.
 */
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, Euler, ExtrudeGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Path, PlaneGeometry, Quaternion, ShaderMaterial, Shape, Vector2, Vector3, type IUniform } from 'three';
import { clamp, damp, ease, light, rnd, u } from '../../comun/fx/glsl.ts';
import { srgb } from '../../comun/load.ts';
import type { Block, FlightView } from '../types.ts';
import { LIFT, rise, side } from '../view/part.ts';

const TOON_F = `uniform vec3 sun; uniform float glow; varying vec3 P, tint; void main() {
  vec3 e = normalize(cameraPosition - P), n = normalize(cross(dFdx(P), dFdy(P))); if (dot(n, e) < 0.) n = -n; vec3 l = normalize(sun - P); float gold = smoothstep(.10, .25, tint.g), d = dot(n, l) * .5 + .5, up = dot(n, normalize(vec3(.3, .6, -.7))) * .5 + .5, edge = pow(1. - max(0., dot(n, e)), 2.2);
  vec3 c = tint * (.30 + .85 * smoothstep(.15, .95, up)) * mix(vec3(.86, .80, 1.1), vec3(1.), up); c += tint * vec3(1., .62, .25) * 1.1 * d * d; c += vec3(1., .33, .05) * edge * (.35 + glow); c += gold * vec3(1., .72, .28) * .55 * pow(max(0., dot(reflect(-e, n), normalize(vec3(.3, .8, -.5)))), 8.);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
const toon = (vertex: string, more: Record<string, IUniform> = {}) => new ShaderMaterial({ uniforms: { sun: u(new Vector3()), glow: u(0), ...more }, vertexShader: vertex, fragmentShader: TOON_F, side: DoubleSide, toneMapped: false });
const SOLID_V = 'attribute vec3 color; varying vec3 P, tint; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); P = w.xyz; tint = color; gl_Position = projectionMatrix * viewMatrix * w; }';
const RED = srgb('#C4123A'), DARK = srgb('#7C0C2C'), PALE = srgb('#E8B878'), GOLD = srgb('#FFB62E'), CREAM = srgb('#FFF0CF'), BRONZE = srgb('#A8621C');

/** x along 0 root .. 1 tip, y across in the plane of the picture, z towards +z; y and z in half thicknesses. */
function whip() {
  const pos: number[] = [], col: number[] = [], tri = (a: number[], b: number[], c: number[], k: Color) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b); }, quad = (a: number[], b: number[], c: number[], d: number[], k: Color) => { tri(a, b, c, k); tri(a, c, d, k); };
  const RINGS = 30, SIDES = 8, END = 0.93, at = (x: number, i: number, r: number) => { const a = (i + 0.5) / SIDES * Math.PI * 2; return [x, Math.cos(a) * r, Math.sin(a) * r]; };
  // every ring is a collar, wide at the end towards the tip: plates that lie over one another
  for (let n = 0; n < RINGS; n++) { const x0 = n / RINGS * END, x1 = (n + 1) / RINGS * END, xm = x0 + (x1 - x0) * 0.72, k = n % 2 ? RED : DARK.clone().lerp(RED, 0.45); for (let i = 0; i < SIDES; i++) { const belly = i === 1 || i === 2 ? PALE : k; quad(at(x0, i, 0.80), at(x0, i + 1, 0.80), at(xm, i + 1, 1.04), at(xm, i, 1.04), belly); quad(at(xm, i, 1.04), at(xm, i + 1, 1.04), at(x1, i + 1, 0.78), at(x1, i, 0.78), DARK); }
    // spikes on his back, towards us: they never reach over the edge of what hurts
    const h = n % 2 ? 1.3 : 1.62, y = n % 2 ? 0.3 : -0.12, w = (x1 - x0) * 0.62; const top = [xm + w * 0.9, y * 1.3, -h], a = [x0 - w * 0.1, y, -0.85], b = [xm, y + 0.34, -0.8], c = [xm, y - 0.34, -0.8], e = [x1 + w * 0.2, y, -0.8]; tri(a, b, top, GOLD); tri(b, e, top, GOLD); tri(e, c, top, GOLD); tri(c, a, top, GOLD); }
  // the arrow
  { const a = [END - 0.004, 0, -0.55], b = [END - 0.004, 0, 0.55], l = [END - 0.022, 1.75, 0], r = [END - 0.022, -1.75, 0], tip = [1, 0, 0]; tri(a, l, tip, GOLD); tri(a, tip, r, GOLD); tri(b, tip, l, GOLD); tri(b, r, tip, GOLD); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); return g;
}
const WHIP_V = `attribute vec3 color; uniform vec3 mid; uniform vec2 way, half1; uniform vec4 bend; varying vec3 P, tint; void main() { float k = position.x, s = -1. + 2. * k * bend.w; vec2 n = vec2(-way.y, way.x);
  float r = half1.y * mix(1.14, .76, k); P = mid + vec3(way * s * half1.x + n * (bend.x * k * k + bend.z * k * sin(k * 7. - bend.y) + position.y * r), position.z * r + abs(bend.x) * .5 * k * k); tint = color; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
export class Whip {
  private readonly s = { mid: u(new Vector3()), way: u(new Vector2(1, 0)), half1: u(new Vector2(11, 0.9)), bend: { value: { x: 0, y: 0, z: 0, w: 1 } } }; private readonly mat = toon(WHIP_V, this.s); readonly mesh = new Mesh(whip(), this.mat); private id = -1; private end = 1; private near = 0; /** where it leaves the wall, and how far ahead; NaN = none */ readonly root = new Vector3(); ahead = NaN; /** which end is the tip */
  constructor() { this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'whip'; }
  reset() { this.mesh.visible = false; this.id = -1; this.near = 0; this.ahead = NaN; }
  update(v: FlightView, sun: Vector3, t: number) {
    let b: Block | null = null; const f = v.flyer; for (const c of v.blocks) if (c.kind === 'tail' && c.z > f.z - 7 && (!b || c.z < b.z)) b = c; this.mesh.visible = false; this.ahead = NaN; if (!b) return; const far = b.z - f.z, turn = b.turn ?? 0, spin = b.spin ?? 0, seen = clamp((78 - far) / 26); if (seen <= 0) return;
    // the tip is the end that is in the free air when he is there
    if (b.id !== this.id) { this.id = b.id; const w = turn + spin * Math.max(0, far) / Math.max(1, f.speed), k = b.hx * 0.9, x = side(w) * k, y = rise(w) * k; this.end = Math.hypot(b.x + x, b.y - 0.5 + y) <= Math.hypot(b.x - x, b.y - 0.5 - y) ? 1 : -1; }
    const s = this.s, e = this.end, x = side(turn) * e, y = rise(turn) * e, loose = ease((far - 8) / 34), wild = Math.sign(spin || 1); s.mid.value.set(b.x, b.y + LIFT, b.z); s.way.value.set(x, y); s.half1.value.set(b.hx, b.hy);
    // on the screen a growing angle turns against the clock of (x, y) here: +x is left
    const q = s.bend.value; q.x = wild * (0.15 + 4.2 * loose); q.y = t * 5; q.z = 0.12 + 1.1 * loose; q.w = ease(seen); this.mat.uniforms.sun.value.copy(sun); this.mat.uniforms.glow.value = 0.35 + 0.35 * (1 - loose) + 0.12 * Math.sin(t * 9); this.mesh.visible = true; this.ahead = far; const wall = Math.min(b.hx, 12); this.root.set(b.x - x * (Math.abs(b.x) > 5 ? 0 : wall), b.y + LIFT - y * (Math.abs(b.x) > 5 ? 0 : wall), b.z);
  }
}

function cog(r: number, teeth: number) {
  const s = new Shape(), n = teeth * 4; for (let i = 0; i <= n; i++) { const a = (i + 0.5) / n * Math.PI * 2, k = i % 4 < 2 ? r : r * 0.82, x = Math.cos(a) * k, y = Math.sin(a) * k; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
  for (let i = 0; i < 5; i++) { const a0 = i / 5 * Math.PI * 2 + 0.14, a1 = (i + 1) / 5 * Math.PI * 2 - 0.14, h = new Path(); h.absarc(0, 0, r * 0.62, a0, a1, false); h.absarc(0, 0, r * 0.26, a1, a0, true); s.holes.push(h); }
  const g = new ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 5 }); g.translate(0, 0, -0.45); const P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i), P.getY(i)) / r; (d > 0.7 || d < 0.28 ? GOLD : BRONZE).toArray(c, i * 3); } g.setAttribute('color', new BufferAttribute(c, 3)); return g;
}
const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), S = new Vector3(), A = new Vector3();
export class Wheels {
  static readonly R = 2.7; private readonly mat = toon(SOLID_V); readonly mesh = new InstancedMesh(cog(Wheels.R, 12), this.mat, 2); /** between the two */ readonly nip = new Vector3();
  constructor() { this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'wheels'; }
  /** x y z: where they bite into one another, side by side. */
  set(x: number, y: number, z: number, turn: number, sun: Vector3) { const r = Wheels.R; this.nip.set(x, y, z); for (let i = 0; i < 2; i++) { const k = i ? 1 : -1; Q.setFromEuler(E.set(0, 0, turn * k + (i ? Math.PI / 12 : 0))); M.compose(A.set(x + k * r * 0.94, y, z), Q, S.setScalar(1)); this.mesh.setMatrixAt(i, M); } this.mesh.instanceMatrix.needsUpdate = true; this.mat.uniforms.sun.value.copy(sun); this.mesh.visible = true; }
}

const CHIPS = 12;
export class Chips {
  private readonly mat = toon('attribute vec3 kind; varying vec3 P, tint; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); P = w.xyz; tint = kind; gl_Position = projectionMatrix * viewMatrix * w; }'); readonly mesh: InstancedMesh; private readonly tint = new InstancedBufferAttribute(new Float32Array(CHIPS * 3), 3); private readonly p = Array.from({ length: CHIPS }, () => ({ at: new Vector3(), v: new Vector3(), spin: new Vector3(), a: new Vector3(), size: new Vector3(), age: 9 })); private n = 0;
  constructor() { const g = new ConeGeometry(0.5, 1, 5, 1); g.setAttribute('kind', this.tint); this.mesh = new InstancedMesh(g, this.mat, CHIPS); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'chips'; }
  reset() { for (const c of this.p) c.age = 9; this.mesh.visible = false; }
  /** vx vy: which way over the screen. */
  fly(at: Vector3, tooth: boolean, vx: number, vy: number, speed: number) { const i = this.n++ % CHIPS, c = this.p[i]; c.at.copy(at); c.v.set(vx + rnd(-2, 2), vy + rnd(-1, 2), speed - rnd(3, 6)); c.spin.set(rnd(6, 13), rnd(-6, 6), rnd(-10, 10)); c.a.set(rnd(6), rnd(6), rnd(6)); if (tooth) c.size.set(0.52, 0.95, 0.52); else c.size.set(0.85, 0.75, 0.26); c.age = 0; (tooth ? CREAM : GOLD).toArray(this.tint.array as Float32Array, i * 3); this.tint.needsUpdate = true; }
  update(sun: Vector3, floor: number, dt: number) { let any = false; for (let i = 0; i < CHIPS; i++) { const c = this.p[i]; if (c.age < 2.2 && c.at.z > floor) { any = true; c.age += dt; c.v.y -= 9 * dt; c.at.addScaledVector(c.v, dt); c.a.addScaledVector(c.spin, dt); M.compose(c.at, Q.setFromEuler(E.set(c.a.x, c.a.y, c.a.z)), S.copy(c.size).multiplyScalar(ease((2.2 - c.age) / 0.4))); } else M.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, M); } this.mesh.visible = any; if (any) { this.mesh.instanceMatrix.needsUpdate = true; this.mat.uniforms.sun.value.copy(sun); } }
}

const STARS = 5, PUFFS = 16, TOONS = STARS + PUFFS;
const TOON2_V = 'attribute vec4 at; attribute vec3 how; varying vec2 p; varying vec3 h; void main() { p = position.xy; h = how; if (at.w < .01) { gl_Position = vec4(2., 2., 2., 1.); return; } float c = cos(how.z), s = sin(how.z); vec4 m = viewMatrix * vec4(at.xyz, 1.); m.xy += mat2(c, -s, s, c) * p * at.w; m.xyz *= 1. - .5 / max(1., -m.z); gl_Position = projectionMatrix * m; }';
const TOON2_F = `varying vec2 p; varying vec3 h; void main() { vec4 o = vec4(0.); float r = length(p), a = atan(p.x, p.y); if (r > 1.) discard;
  if (h.x < .5) { float w = abs(fract(a / TAU * 5. + .5) - .5) * TAU / 5., d = r * (cos(w) + sin(w) * 1.05); /* a star of five points */ add(o, GOLD, .35 * smoothstep(1., .2, r)); over(o, vec3(.36, .10, .04), smoothstep(.62, .56, d)); over(o, GOLD, smoothstep(.47, .42, d)); over(o, CREAM, smoothstep(.30, .24, d)); }
  else { float n = .80 + .07 * sin(a * 5. + h.z * 9.) + .05 * sin(a * 8. - h.z * 5.), d = r / n; vec2 q = p - vec2(-.18, .22); over(o, vec3(.20, .12, .26), .75 * smoothstep(1., .93, d)); over(o, mix(vec3(.47, .40, .55), vec3(.98, .62, .34), h.y > .75 ? (h.y - .75) * 3. : 0.), smoothstep(.90, .84, d)); over(o, vec3(.72, .66, .78), .8 * smoothstep(.52, .46, length(q))); o *= smoothstep(0., .45, h.y); }
  gl_FragColor = o; }`;
export class Toons {
  private readonly at = new InstancedBufferAttribute(new Float32Array(TOONS * 4), 4); private readonly how = new InstancedBufferAttribute(new Float32Array(TOONS * 3), 3); readonly mesh: Mesh; private stars = 0; private n = 0; private readonly puffs = Array.from({ length: PUFFS }, () => ({ at: new Vector3(), v: new Vector3(), age: 9, life: 1, size: 1, a: 0 }));
  constructor() { const q = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('at', this.at); g.setAttribute('how', this.how); g.instanceCount = TOONS; this.mesh = new Mesh(g, light({}, TOON2_V, TOON2_F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; this.mesh.name = 'toons'; }
  reset() { this.stars = 0; for (const p of this.puffs) p.age = 9; this.mesh.visible = false; }
  puff(at: Vector3, vx: number, vy: number, vz: number, size: number, life: number) { const p = this.puffs[this.n++ % PUFFS]; p.at.copy(at); p.v.set(vx, vy, vz); p.size = size; p.life = life; p.age = 0; p.a = rnd(6); }
  /** head: middle of the ring of stars; dizzy 0..1: how many. */
  update(head: Vector3, dizzy: number, size: number, t: number, dt: number) {
    this.stars = damp(this.stars, dizzy, 9, dt); let any = false; const n = Math.ceil(this.stars * STARS - 0.05); for (let i = 0; i < STARS; i++) { const a = t * 4.2 + i / Math.max(1, n) * Math.PI * 2, on = i < n ? Math.min(1, this.stars * STARS - i) : 0; any ||= on > 0.02; this.at.setXYZW(i, head.x + Math.cos(a) * 1.75 * size, head.y + Math.sin(a) * 0.5 * size, head.z + Math.sin(a) * 1.4 * size, 0.46 * on * size); this.how.setXYZ(i, 0, 1, 0.35 * Math.sin(t * 5 + i)); }
    for (let i = 0; i < PUFFS; i++) { const p = this.puffs[i], j = STARS + i; if (p.age >= p.life) { this.at.setW(j, 0); continue; } any = true; p.age += dt; const k = Math.min(1, p.age / p.life); p.v.x *= 1 - 1.6 * dt; p.v.y *= 1 - 1.2 * dt; p.at.addScaledVector(p.v, dt); this.at.setXYZW(j, p.at.x, p.at.y, p.at.z, p.size * (0.35 + 0.9 * Math.sqrt(k))); this.how.setXYZ(j, 1, 1 - k, p.a + k); }
    this.mesh.visible = any; if (any) this.at.needsUpdate = this.how.needsUpdate = true;
  }
}
