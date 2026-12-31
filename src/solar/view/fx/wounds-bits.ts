/** What flies off the dragon: chips of his plates (real pieces that bounce on the floor), and fire: tongues, fireballs, fans of sunlight, the glint of a cut. Two draw calls, pools made once. */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3, type IUniform } from 'three';
import { clamp, ease, light, rnd, TAU } from '../../../comun/fx/glsl.ts';
import { ARENA } from '../../frame.ts';

const M = new Matrix4(), S = new Vector3(), E = new Euler(), Q = new Quaternion(), AXIS = new Vector3(), C = new Color(), NONE = new Matrix4().makeScale(0, 0, 0), FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const PAINT = ['#F0AE36', '#A3243B', '#FFD068', '#C22F44', '#E6D9BE', '#D9902C'].map((c) => new Color(c)), GLASS = ['#FFD24A', '#FFB02E', '#FFF0B0'].map((c) => new Color(c)), WHITE = new Color(5, 4.4, 3);
/** Bent wedges of plate, white-hot when they come off. */
export class Chips {
  readonly mesh: InstancedMesh; private readonly n = 72; private readonly at: Vector3[]; private readonly v: Vector3[]; private readonly w: Vector3[]; private readonly q: Quaternion[]; private readonly tint: Color[]; private readonly size: Float32Array; private readonly age: Float32Array; private readonly life: Float32Array; private i = 0; private live = 0;
  constructor() {
    const g = new BufferGeometry(), a = [[-0.5, -0.36], [0.42, -0.5], [0.6, 0.22], [-0.05, 0.56], [-0.58, 0.2]], pos: number[] = [], col: number[] = [], tri = (k: number, ...t: number[][]) => { for (const p of t) { pos.push(...p); col.push(k, k, k); } };
    for (let i = 0; i < 5; i++) { const p = a[i], q = a[(i + 1) % 5], P1 = [p[0], p[1], 0.1], Q1 = [q[0], q[1], 0.1], P0 = [p[0] * 0.9, p[1] * 0.9, -0.12], Q0 = [q[0] * 0.9, q[1] * 0.9, -0.12]; tri([1.15, 0.9, 0.78, 0.86, 1.05][i], P1, Q1, [0.05, 0.02, 0.24]); tri(0.5, P0, Q1, P1); tri(0.5, P0, Q0, Q1); tri(0.32, Q0, P0, [0, 0, -0.16]); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals();
    this.mesh = new InstancedMesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.25 }), this.n); this.mesh.castShadow = true; this.mesh.frustumCulled = false; const make = <T,>(f: () => T) => Array.from({ length: this.n }, f); for (let i = 0; i < this.n; i++) this.mesh.setColorAt(i, WHITE);
    this.at = make(() => new Vector3()); this.v = make(() => new Vector3()); this.w = make(() => new Vector3()); this.q = make(() => new Quaternion()); this.tint = make(() => new Color()); this.size = new Float32Array(this.n); this.age = new Float32Array(this.n); this.life = new Float32Array(this.n); this.clear();
  }
  clear() { this.age.fill(99); this.live = 0; this.mesh.visible = false; for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, NONE); this.mesh.instanceMatrix.needsUpdate = true; }
  one(p: Vector3, vx: number, vy: number, vz: number, size: number, life = 1.5, glass = false) {
    const i = this.i = (this.i + 1) % this.n; this.at[i].copy(p); this.v[i].set(vx, vy, vz); this.w[i].set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(7, 18)); this.q[i].setFromEuler(E.set(rnd(TAU), rnd(TAU), 0)); const list = glass ? GLASS : PAINT; this.tint[i].copy(list[Math.floor(rnd(list.length))]); this.size[i] = size; this.age[i] = 0; this.life[i] = life; this.live = Math.max(this.live, life + 0.1); this.mesh.visible = true;
  }
  update(dt: number, knock: (x: number, z: number, k: number) => void) {
    if (this.live <= 0) { this.mesh.visible = false; return; } this.live -= dt;
    for (let i = 0; i < this.n; i++) {
      const g = this.age[i], L = this.life[i]; if (g > 90) continue; if (g > L) { this.age[i] = 99; this.mesh.setMatrixAt(i, NONE); continue; } this.age[i] += dt; const p = this.at[i], v = this.v[i], w = this.w[i], s = this.size[i], spin = w.length(), low = s * 0.16;
      v.y -= 19 * dt; p.addScaledVector(v, dt); if (spin > 0.05) this.q[i].premultiply(Q.setFromAxisAngle(AXIS.copy(w).divideScalar(spin), spin * dt)).normalize();
      if (p.y < low && Math.hypot(p.x, p.z) < ARENA.floor + 0.6) { if (v.y < -3) knock(p.x, p.z, clamp(-v.y / 12)); p.y = low; const hard = v.y < -1.8; v.y = hard ? -v.y * 0.42 : 0; v.x *= 0.6; v.z *= 0.6; w.multiplyScalar(hard ? 0.6 : 0.05); if (!hard) this.q[i].slerp(FLAT, 1 - Math.exp(-14 * dt)); }
      this.mesh.setMatrixAt(i, M.compose(p, this.q[i], S.setScalar(s * ease((L - g) / 0.35)))); this.mesh.setColorAt(i, C.copy(this.tint[i]).lerp(WHITE, Math.exp(-g * 7)));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
}

export const BLAZE = { tongue: 0, ball: 1, rays: 2, glint: 3 } as const;
/** place: xyz, half size. look: kind, age 0..1, seed, turn. more: how far nearer to the eye, strength, blue 0..1. */
const V = `
  attribute vec4 place, look; attribute vec3 more; varying vec2 p; flat varying int kind; varying float k, seed, power, ice;
  void main() {
    p = position.xy; kind = int(look.x + .5); k = look.y; seed = look.z; power = more.y; ice = more.z; float s = place.w, a = look.w; if (s <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec2 q = p * s; vec4 m = viewMatrix * vec4(place.xyz, 1.);
    if (kind == 0) { q = vec2(p.x * .72, p.y + .82) * s; vec2 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xy + vec2(0., .001)); q = vec2(q.x * up.y + q.y * up.x, -q.x * up.x + q.y * up.y); }
    else { if (kind == 3) q.y *= .16; q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); }
    m.xy += q; m.xyz *= 1. - more.x / max(1., -m.z); gl_Position = projectionMatrix * m;
  }`;
const F = `
  uniform float time; varying vec2 p; flat varying int kind; varying float k, seed, power, ice;
  void main() {
    vec4 o = vec4(0.); float r = length(p), f = 1. - k;
    if (kind == 0) {                                                             // a tongue of fire: licks upwards, hollow and torn at the top
      float y = p.y * .5 + .5, t = time * 2.6 + seed, sway = (n2(vec2(y * 2.2 - t, seed)) - .5) * 1.1 * y, n = n2(vec2(p.x * 2.6 + seed, y * 2.6 - t * 1.5)), w = .85 * pow(max(0., 1. - y), .8) * smoothstep(-.06, .30, y), d = w - abs(p.x - sway) - (n - .30) * 1.0 * y; d *= power;
      over(o, vec3(.55, .07, .02), .55 * smoothstep(-.05, .06, d)); over(o, DEEP, smoothstep(.02, .07, d)); over(o, GOLD, smoothstep(.10, .17, d)); over(o, vec3(1., .98, .82), smoothstep(.22, .32, d)); o *= smoothstep(1., .85, abs(p.x)) * min(1., f * 4.) * min(1., k * 12. + .2);
    } else if (kind == 1) {                                                      // a ball of fire: white, gold, orange, then torn to smoke
      if (r > 1.) discard; float a = atan(p.y, p.x), open = 1. - pow(f, 4.), n = n2(p * 3.2 / (.35 + open) + seed) * .65 + n2(p * 7.5 / (.35 + open) + seed * 1.7 - time) * .35, R = (.30 + .62 * open) * (.80 + .20 * n2(vec2(a * 2.2 + seed, seed))), d = R - r + (n - .5) * .34, hole = k * 1.45 - .28 - n * .75, h = clamp(d * 1.9 + .52 - k * 1.25, 0., 1.), on = smoothstep(0., .05, d) * smoothstep(.06, -.04, hole);
      vec3 c = mix(vec3(.26, .10, .09), DEEP, smoothstep(.05, .30, h)); c = mix(c, GOLD, smoothstep(.28, .5, h)); c = mix(c, vec3(1., .99, .9), smoothstep(.5, .72, h)); over(o, c, on * min(1., f * 3.)); add(o, DEEP, .5 * f * f * exp(-r * 3.) * smoothstep(1., .6, r));
    } else if (kind == 2) {                                                      // sunlight breaks out: a fan of blades
      if (r > 1.) discard; float a = atan(p.y, p.x) / TAU * 13., i = floor(a + .5), h = hash(mod(i, 13.) + floor(seed)), len = (.45 + .55 * h) * (.35 + .65 * (1. - pow(f, 3.))), w = (.35 + .4 * hash(i + seed + 3.)) * (.3 + .7 * f), s = abs(a - i), on = smoothstep(w, w * .25, s) * smoothstep(len, len * .25, r) * smoothstep(k * .7 - .1, k * .7 + .12, r);
      vec3 c = mix(mix(GOLD, CREAM, f), mix(ICE, vec3(1.), .5), ice * f); add(o, c, on * f * 1.1 * power); add(o, vec3(1.), f * f * exp(-r * 9.) * power);
    } else {                                                                     // the glint of the cut itself: a needle of light, cold for an instant, then gold
      float x = abs(p.x), head = min(1., k * 5.), w = .55 * pow(max(0., 1. - x), 1.1) * f, d = w - abs(p.y); if (x > head) discard; vec3 c = mix(GOLD, ICE, ice * smoothstep(1., .35, k)); over(o, c * .5, .45 * smoothstep(-.35, .1, d) * f); over(o, c, smoothstep(-.06, .06, d)); over(o, vec3(1.), smoothstep(w * .15, w * .5, d));
    }
    gl_FragColor = o;
  }`;
interface Puff { kind: number; at: Vector3; size: number; life: number; age: number; seed: number; turn: number; near: number; power: number; ice: number; real: boolean }
export class Blaze {
  readonly mesh: Mesh; private readonly n = 44; private readonly own: number; private readonly puffs: Puff[]; private readonly buf: InstancedBufferAttribute[]; private readonly geo: InstancedBufferGeometry; private i = 0; private k = 0;
  constructor(time: IUniform<number>) {
    const g = this.geo = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = 0; this.buf = ['place', 'look', 'more'].map((name, i) => { const a = new InstancedBufferAttribute(new Float32Array(this.n * (i < 2 ? 4 : 3)), i < 2 ? 4 : 3); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.own = 24; this.puffs = Array.from({ length: this.own }, () => ({ kind: 0, at: new Vector3(), size: 1, life: 1, age: 9, seed: 0, turn: 0, near: 0, power: 1, ice: 0, real: false })); this.mesh = new Mesh(g, light({ time }, V, F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false;
  }
  clear() { for (const p of this.puffs) p.age = 9e9; this.geo.instanceCount = 0; this.mesh.visible = false; }
  /** Runs by itself; `real`: in the player's time, so that a stopped fight still shows it. */
  add(kind: number, at: Vector3, size: number, life: number, o: { turn?: number; near?: number; power?: number; ice?: number; real?: boolean; wait?: number } = {}) {
    const p = this.puffs[this.i = (this.i + 1) % this.own]; p.kind = kind; p.at.copy(at); p.size = size; p.life = life; p.age = -(o.wait ?? 0); p.seed = rnd(60); p.turn = o.turn ?? rnd(TAU); p.near = o.near ?? 0.6; p.power = o.power ?? 1; p.ice = o.ice ?? 0; p.real = o.real ?? false;
  }
  begin(dt: number, real: number) { this.k = 0; for (const p of this.puffs) { if (p.age > p.life) continue; p.age += p.real ? real : dt; if (p.age >= 0 && p.age < p.life) this.put(p.kind, p.at.x, p.at.y, p.at.z, p.size, p.age / p.life, p.seed, p.turn, p.near, p.power, p.ice); } }
  put(kind: number, x: number, y: number, z: number, size: number, k: number, seed: number, turn: number, near: number, power: number, ice = 0) { if (this.k >= this.n) return; const i = this.k++, [a, b, c] = this.buf; a.setXYZW(i, x, y, z, size); b.setXYZW(i, kind, k, seed, turn); c.setXYZ(i, near, power, ice); }
  end() { this.geo.instanceCount = this.k; this.mesh.visible = this.k > 0; if (this.k) for (const a of this.buf) a.needsUpdate = true; }
}
