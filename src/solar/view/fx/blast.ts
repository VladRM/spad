/** What an impact leaves: a ball of fire that rolls up and tears, stones that fly and hop, a molten place in the floor (what stays burnt in it is the arena's); and the soft lights round everything hot. All pools, one draw call each. */
import { DynamicDrawUsage, DodecahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type BufferGeometry, type IUniform } from 'three';
import { clamp, rnd, TAU } from '../../../comun/fx/glsl.ts';
import { HEAT, noise, over, Volume } from './fire.ts';

const v = <T,>(value: T): IUniform<T> => ({ value }), LUMPS = 'precision highp sampler3D; uniform sampler3D lumps;';
/** Things born at a moment and moved by the graphics card. The first attribute ends with the time of birth. */
class Pool {
  readonly g = new InstancedBufferGeometry(); readonly at: InstancedBufferAttribute[]; private i = -1; until = -1; private dirty = true;
  constructor(shape: BufferGeometry, readonly n: number, names: readonly (readonly [string, number])[]) { this.g.index = shape.index; for (const k of ['position', 'normal']) if (shape.attributes[k]) this.g.setAttribute(k, shape.attributes[k]); this.g.instanceCount = n; this.at = names.map(([name, size]) => { const a = new InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(DynamicDrawUsage); this.g.setAttribute(name, a); return a; }); this.clear(); }
  next(until: number) { this.i = (this.i + 1) % this.n; this.until = Math.max(this.until, until); this.dirty = true; return this.i; }
  clear() { const a = this.at[0]; for (let i = 0; i < this.n; i++) a.setW(i, -99); this.until = -1; this.dirty = true; }
  flush() { if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; } }
}
/** Round soft lights that face the camera: written anew for every picture. */
export class Halos {
  readonly mesh: Mesh; private readonly a: InstancedBufferAttribute; private readonly b: InstancedBufferAttribute; private n = 0; private readonly g = new InstancedBufferGeometry();
  constructor(readonly most = 20) {
    const q = new PlaneGeometry(2, 2), g = this.g; g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = new InstancedBufferAttribute(new Float32Array(most * 4), 4); this.b = new InstancedBufferAttribute(new Float32Array(most * 3), 3); g.setAttribute('at', this.a); g.setAttribute('how', this.b); g.instanceCount = 0;
    this.mesh = new Mesh(g, over({}, 'attribute vec4 at; attribute vec3 how; varying vec2 q; varying vec3 w; void main() { q = position.xy; w = how; vec4 m = viewMatrix * vec4(at.xyz, 1.); m.z += .8; m.xy += q * at.w; gl_Position = projectionMatrix * m; }',
      `${HEAT} varying vec2 q; varying vec3 w; void main() { float r = length(q), k = max(0., 1. - r); k *= k; float h = clamp(w.y * (.25 + 1.3 * k), 0., 1.); vec4 c = show(w.z > .5 ? frost(h) : gold(h), min(1., w.x * k)); gl_FragColor = vec4(c.rgb, c.a * .35); }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
  }
  begin() { this.n = 0; }
  /** hot 0..1: orange to white. */
  add(p: Vector3, size: number, power: number, hot: number, cool = false) { if (power < 0.005 || this.n >= this.most) return; this.a.setXYZW(this.n, p.x, p.y, p.z, size); this.b.setXYZ(this.n++, power, hot, cool ? 1 : 0); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; this.a.needsUpdate = this.b.needsUpdate = true; }
}
const MID = new Vector3();
export class Blast {
  private readonly u = { time: v(0), at: v(new Vector3()), big: v(1), age: v(0), who: v(new Vector3()) }; private age = 9; private life = 0.7;
  readonly volume = new Volume(this.u, { steps: 46, thick: 4.6, smoke: 1.5, rim: 0.18, near: 0.09, far: 0.6, order: 8, field: `uniform vec3 at, who; uniform float time, big, age;
    void field(vec3 p, out float f, out float h) {
      vec3 e = p - at; e.y -= .9 * big * age * age; e.y *= mix(1., .8, age); float r = length(e), R = big * (1. - pow(1. - min(1., age * 1.25), 5.)); h = 0.; if (r > R * 1.75 + .3) { f = R * 1.62 + .1 - r; return; } vec3 d = e / max(r, .001), c = e / big;
      float n = texture(lumps, c * .42 - d * age * .30 + vec3(0., -time * .15, big)).r, m = texture(lumps, c * .72 - d * age * .5 + big).g, out1 = R * (.55 + 1.55 * max(n - .24, 0.) + .55 * (m - .5));
      f = (out1 - r - big * 1.5 * smoothstep(.30, .9, age) * (1.05 - n) - big * 1.1 * smoothstep(.45, .92, age) * m) * .75; h = clamp(1.20 - .85 * age - .50 * r / max(R, .1) + .9 * (m - .5), 0., 1.);
      // it never stands between the eye and the hero
      vec3 a = who - cameraPosition, b = p - cameraPosition; float L = length(a), s = dot(b, a) / L; if (s < L + .7) f = min(f, length(b - a / L * s) - 1.15 * s / L); }` });
  start(x: number, y: number, z: number, big: number, life = 0.7) { this.u.at.value.set(x, y, z); this.u.big.value = big; this.age = 0; this.life = life; }
  get left() { return clamp(1 - this.age / this.life); } get at() { return this.u.at.value; } get big() { return this.u.big.value; }
  update(t: number, dt: number, hero: Vector3) { const on = this.age < this.life, u = this.u; this.volume.mesh.visible = on; if (!on) return; u.time.value = t; u.who.value.set(hero.x, hero.y + 0.95, hero.z); u.age.value = this.age / this.life; const b = u.big.value * 3.5, y0 = Math.max(0, u.at.value.y - b / 2), y1 = u.at.value.y + b * 0.62; this.volume.box(MID.set(u.at.value.x, (y0 + y1) / 2, u.at.value.z), 1, 0, b, y1 - y0, b); this.age += dt; }
  reset() { this.age = 9; this.volume.mesh.visible = false; }
}
/** Pieces of the floor: thrown up, hop once, roll to rest and sink. Hot on one side as long as they are young. */
export class Stones {
  readonly mesh: Mesh; private readonly pool: Pool; private readonly time: IUniform<number>;
  constructor(time: IUniform<number>, n = 90) {
    this.time = time; this.pool = new Pool(new DodecahedronGeometry(1, 0), n, [['born', 4], ['speed', 4], ['look', 4]]);
    this.mesh = new Mesh(this.pool.g, new ShaderMaterial({ uniforms: { time }, toneMapped: false, vertexShader: `attribute vec4 born, speed, look; uniform float time; varying vec3 n; varying float hot;
      void main() {
        float t = time - born.w, life = speed.w, k = t / life; if (t < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } const float G = 17.; float s = look.x;
        float t1 = (speed.y + sqrt(speed.y * speed.y + 2. * G * max(born.y - s * .5, 0.))) / G, v2 = .36 * (G * t1 - speed.y), t2 = 2. * v2 / G; vec3 at = born.xyz; float go = min(t, t1) + .45 * clamp(t - t1, 0., t2); at.xz += speed.xz * go;
        at.y = t < t1 ? born.y + speed.y * t - .5 * G * t * t : s * .5 + max(0., v2 * (t - t1) - .5 * G * (t - t1) * (t - t1)); at.y -= s * 1.6 * smoothstep(.8, 1., k);
        float a = look.y + go * look.z, c = cos(a), q = sin(a); vec3 u = normalize(vec3(look.w, .4, 1. - look.w)), p = position * s * vec3(1., .72, .86); p = p * c + cross(u, p) * q + u * dot(u, p) * (1. - c); n = normal * c + cross(u, normal) * q + u * dot(u, normal) * (1. - c); hot = max(0., 1. - t * 1.5) * smoothstep(-.3, .8, dot(normal, normalize(vec3(.3, -.8, .4))));
        gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.); }`, fragmentShader: `${HEAT} varying vec3 n; varying float hot; void main() { float l = .30 + .70 * max(0., dot(normalize(n), normalize(vec3(.35, .8, .45)))); vec3 c = lin(.52, .40, .50) * l + lin(.75, .32, .16) * .35 * max(0., -n.y); gl_FragColor = show(mix(c, fire(.25 + .6 * hot), smoothstep(.08, .5, hot)), 1.); }` })); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** dir: main direction (world angle), null = all round. */
  burst(x: number, z: number, n: number, power: number, size = 0.16, dir: number | null = null, y = 0.1, from = 0.4) {
    const [born, speed, look] = this.pool.at, t = this.time.value; for (let j = 0; j < n; j++) { const a = dir === null ? (j + rnd()) / n * TAU : dir + rnd(-1, 1), p = power * rnd(0.35, 1.1), life = rnd(1.1, 1.8), i = this.pool.next(t + life); born.setXYZW(i, x + Math.sin(a) * from * rnd(0.4, 1), y, z + Math.cos(a) * from * rnd(0.4, 1), t); speed.setXYZW(i, Math.sin(a) * p * 0.62, p * rnd(0.6, 1.25), Math.cos(a) * p * 0.62, life); look.setXYZW(i, size * rnd(0.45, 1.5), rnd(TAU), rnd(4, 11), rnd()); }
  }
  flush() { this.mesh.visible = this.time.value <= this.pool.until; this.pool.flush(); }
  clear() { this.pool.clear(); }
}
/** Molten places in the floor: white-hot, then a net of glowing cracks that closes. */
export class Craters {
  readonly mesh: Mesh; private readonly pool: Pool; private readonly time: IUniform<number>;
  constructor(time: IUniform<number>, n = 10) {
    this.time = time; this.pool = new Pool(new PlaneGeometry(2, 2), n, [['born', 4], ['look', 2]]);
    this.mesh = new Mesh(this.pool.g, over({ time, lumps: noise() }, `attribute vec4 born; attribute vec2 look; uniform float time; varying vec2 q; varying vec3 w; varying float k; void main() { k = (time - born.w) / look.y; q = position.xy; if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 p = vec3(born.x + q.x * look.x, .025, born.z - q.y * look.x); w = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      `${LUMPS} ${HEAT} varying vec2 q; varying vec3 w; varying float k; void main() {
        float n = texture(lumps, vec3(w.xz * .42, .2)).g, m = texture(lumps, vec3(w.xz * .20, .7)).r, r = length(q) * (1. + .5 * (n - .5)) + .22 * (m - .5), cold = 1. - k; if (r > 1.) discard;
        float line = smoothstep(.085 * cold + .01, .0, abs(n - .5)) + smoothstep(.05 * cold + .001, .0, abs(m - .5)), pool1 = smoothstep(.62, .30, r + k * .9), soot = .62 * smoothstep(1., .35, r) * smoothstep(1., .55, k), hot = clamp(pool1 + line * smoothstep(1., .45, r) * smoothstep(1., .3, k), 0., 1.);
        vec3 c = mix(lin(.13, .06, .08), fire(clamp(1.05 - 1.1 * k - .5 * r, .05, 1.)), hot / max(.001, hot + soot * (1. - hot))); vec4 o = show(c, hot + soot * (1. - hot)); float g = smoothstep(1., .1, r) * cold * cold; o.rgb += show(lin(1., .42, .08), .55 * g).rgb; gl_FragColor = o; }`, { pull: 2 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.visible = false;
  }
  add(x: number, z: number, size: number, life: number) { const t = this.time.value, i = this.pool.next(t + life), [born, look] = this.pool.at; born.setXYZW(i, x, 0, z, t); look.setXY(i, size, life); }
  flush() { this.mesh.visible = this.time.value <= this.pool.until; this.pool.flush(); }
  clear() { this.pool.clear(); }
}
