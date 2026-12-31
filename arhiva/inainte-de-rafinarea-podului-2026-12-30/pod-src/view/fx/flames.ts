/**
 * Pictures of the caught fire (used by blaze.ts), in the colours and with the noise of the Sun Dragon's fire (src/solar/view/fx/fire.ts), so that it is the same fire that he meets on the terrace:
 *   SwordFire  flames round the blade of light, a real volume; the blade itself stays light blue in the middle
 *   Fan        the crescent of a burning swing: a curved blade of fire that flies down the road through a whole streak, echoes behind it, and the burning line it leaves on the tiles
 *   Pops       a ball of fire that opens, tears and is gone: one for each of them who is struck. One draw call for all
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3, type IUniform } from 'three';
import { clamp, damp } from '../../../comun/fx/glsl.ts';
import { HEAT, noise, over, Volume } from '../../../solar/view/fx/fire.ts';

const v = <T,>(value: T): IUniform<T> => ({ value }), LUMPS = 'precision highp sampler3D; uniform sampler3D lumps;';

export class SwordFire {
  private readonly u = { time: v(0), hilt: v(new Vector3()), tip: v(new Vector3()), hilt2: v(new Vector3()), tip2: v(new Vector3()), run: v(0), power: v(0) }; /** 0..1 how far up the blade it burns */ private run = 0; power = 0; private fresh = true;
  readonly volume = new Volume(this.u, { steps: 34, thick: 9, smoke: 0, tint: 'gold', near: 0.04, far: 0.7, order: 7, pull: true, field: `uniform vec3 hilt, tip, hilt2, tip2; uniform float time, run, power; float pull(vec3 p) { return .3; }
    void field(vec3 p, out float f, out float h) {
      vec3 ba = tip - hilt; float y = clamp(dot(p - hilt, ba) / dot(ba, ba), 0., 1.); vec3 e = p - hilt - ba * y; float r0 = length(e), at = min(1., run); h = 0.; if (r0 > 1.2) { f = -r0 + .8; return; }
      vec3 lag = mix(hilt2 - hilt, tip2 - tip, y); float L = length(lag); vec3 ld = lag / max(L, .001); float back = max(0., dot(e, ld)); e -= ld * back * (1. - 1. / (1. + 9. * L)); e.y *= e.y > 0. ? .42 : 1.25;
      float r = length(e), go = smoothstep(at + .02, at - .12, y) * power, n = texture(lumps, vec3(p.x * .60, p.y * .36 - time * 1.4, (p.z - hilt.z) * .60) + lag * .2).g, m = texture(lumps, vec3(p.x * 1.3 + .4, p.y * .6 - time * 2.2, (p.z - hilt.z) * 1.3)).r;
      f = (.05 + 1.05 * max(n - .43, 0.) + .20 * (m - .5)) * smoothstep(-.02, .10, y) * (1.1 - .45 * y) * go - r - .12 * (1. - go); h = clamp(.74 - 2.6 * r + .45 * (m - .5), .0, .8); }` });
  private readonly mid = new Vector3(); private readonly size = new Vector3();
  /** ahead: how far the whole figure has run since the last picture; the flames lag behind the swing, not behind the road. */
  update(lit: boolean, strong: number, hilt: Vector3, tip: Vector3, ahead: number, t: number, dt: number) {
    const u = this.u; this.run = lit ? Math.min(1.1, this.run + dt / 0.22) : this.power < 0.02 ? 0 : this.run; this.power = damp(this.power, lit ? strong : 0, lit ? 20 : 12, dt); if (this.power < 0.02 && !lit) this.power = 0;
    u.hilt.value.copy(hilt); u.tip.value.copy(tip).addScaledVector(this.mid.copy(tip).sub(hilt).normalize(), 0.06); if (this.fresh) { u.hilt2.value.copy(hilt); u.tip2.value.copy(tip); this.fresh = false; } u.hilt2.value.z += ahead * 0.72; u.tip2.value.z += ahead * 0.72; const k = 1 - Math.exp(-16 * dt); u.hilt2.value.lerp(hilt, k); u.tip2.value.lerp(u.tip.value, k);
    u.time.value = t; u.run.value = this.run; u.power.value = this.power; const m = this.volume.mesh; m.visible = this.power > 0; if (!m.visible) return; const a = this.mid.copy(hilt).min(tip).min(u.hilt2.value).min(u.tip2.value).addScalar(-0.4), b = this.size.copy(hilt).max(tip).max(u.hilt2.value).max(u.tip2.value).addScalar(0.4); b.y += 0.45; b.sub(a); a.addScaledVector(b, 0.5); this.volume.box(a, 1, 0, b.x, b.y, b.z);
  }
  reset() { this.run = this.power = 0; this.fresh = true; this.volume.mesh.visible = false; }
}

/** Half the width of the crescent (the whole road), its height at the middle, how much its ends trail. */
const WIDE = 2.75, HIGH = 0.95, BOW = 2.3, ECHOES = 5;
export class Fan {
  private readonly u = { lumps: noise(), time: v(0), turn: v(0), k: v(1) };
  private readonly at = new InstancedBufferAttribute(new Float32Array(ECHOES * 4), 4); private readonly past = Array.from({ length: ECHOES }, () => new Vector3());
  /** A curved wall, hollow towards the eye; low ends far behind its middle. `at.w`: 1 the blade itself, less for its echoes. */
  readonly mesh: Mesh;
  private readonly fu = { lumps: this.u.lumps, time: this.u.time, a: v(new Vector3()), b: v(new Vector3()), power: v(0) };
  /** The line it burns on the tiles. */
  readonly line = new Mesh(new PlaneGeometry(1, 1, 1, 24), over(this.fu, `uniform vec3 a, b; varying vec2 q; varying float far; void main() { q = vec2(position.x * 2., position.y + .5); vec3 p = mix(a, b, q.y); far = length(b - a); p.x += position.x * 2.3; p.y = .07; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    `${LUMPS} ${HEAT} uniform float time, power; varying vec2 q; varying float far; void main() { float n = texture(lumps, vec3(q.x * .5, q.y * far * .16 + time * .9, time * .7)).r, m = texture(lumps, vec3(q.x * 1.1, q.y * far * .5 + time * 2., .3)).g, y = abs(q.x), w = (.30 + .9 * (n - .3)) * power * smoothstep(0., .08, q.y), f = w - y + .25 * (m - .5); float a = smoothstep(0., .10, f), g = .5 * exp(-y * 3.2) * smoothstep(1., .5, y) * power * smoothstep(0., .1, q.y) * smoothstep(1., .96, q.y); if (a + g < .01) discard; vec4 c = show(gold(clamp(.2 + 1.6 * f + .3 * q.y, 0., 1.)), a), s = show(gold(.18), g); gl_FragColor = c + s * (1. - a) * vec4(1., 1., 1., .5); }`, { pull: 5 }));
  constructor() {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2, 28, 4); g.index = q.index; g.setAttribute('position', q.attributes.position); this.at.setUsage(DynamicDrawUsage); g.setAttribute('at', this.at); g.instanceCount = ECHOES;
    this.mesh = new Mesh(g, over(this.u, `attribute vec4 at; uniform float turn; varying vec2 q; varying float s1; void main() { q = position.xy; s1 = at.w; float a = q.x * 1.15, c = cos(turn), s = sin(turn), e = sin(a) / sin(1.15); vec2 side = vec2(-c, s), up = vec2(s, c); if (up.y < 0.) up = -up; float y = q.y * ${HIGH.toFixed(2)} + .32 * (1. - q.x * q.x);
      vec3 p = at.xyz + vec3(side * e * ${WIDE.toFixed(2)} + up * y, (cos(a) - 1.) * ${BOW.toFixed(2)} - .35 * q.y); vec4 m = viewMatrix * vec4(p, 1.); if (at.w <= 0.) m = vec4(2., 2., 2., 1.); gl_Position = projectionMatrix * m; }`,
      `${LUMPS} ${HEAT} uniform float time, k; varying vec2 q; varying float s1; void main() {
        float e = 1. - q.x * q.x, w = .60 * pow(e, .7); vec2 z = vec2(q.x, q.y + .12); float n = texture(lumps, vec3(z.x * .75, z.y * .34 - time * 2.6, time * .8 + s1 * 3.)).r, m = texture(lumps, vec3(z.x * 1.7, z.y * .8 - time * 4., s1 * 2.)).g;
        float up = w + .85 * max(n - .36, 0.) * e + .22 * (m - .5) * e - max(z.y, 0.), low = w * .55 - max(-z.y, 0.) + .10 * (m - .5) * e, f = min(up, low), a = smoothstep(0., .05, f) * s1; if (a < .01) discard;
        float core = 1. - clamp(abs(z.y + .04) / max(w * .62, .01), 0., 1.), h = clamp(.36 + .95 * core + .35 * (m - .5) + .25 * (n - .5) - .30 * (1. - s1), 0., 1.); vec3 c = mix(lin(.62, .10, .03), mix(fire(h), gold(h), .6), smoothstep(.02, .13, f));
        gl_FragColor = show(c, a * (s1 > .95 ? 1. : .55)); }`)); this.mesh.frustumCulled = this.line.frustumCulled = false; this.mesh.renderOrder = 9; this.line.renderOrder = 3; this.clear();
  }
  /** On its way now. power: 1..0 as it burns out; from: where the burning line begins. */
  set(at: Vector3, from: Vector3, turn: number, power: number, first: boolean, t: number) {
    const P = this.past; if (first) for (const p of P) p.copy(at); for (let i = ECHOES - 1; i > 0; i--) P[i].lerp(P[i - 1], 0.55); P[0].copy(at); this.u.time.value = t; this.u.turn.value = turn;
    for (let i = 0; i < ECHOES; i++) { const p = P[i], far = P[0].z - p.z; this.at.setXYZW(i, p.x, p.y, p.z, i && far < 0.25 ? 0 : power * (i ? 0.62 - 0.12 * i : 1)); } this.at.needsUpdate = true; this.mesh.visible = power > 0.01;
    this.fu.a.value.copy(from); this.fu.b.value.copy(at);
  }
  burn(power: number, t: number) { this.fu.power.value = power; this.u.time.value = t; this.line.visible = power > 0.02; }
  hide() { this.mesh.visible = false; }
  clear() { this.mesh.visible = this.line.visible = false; }
}

export class Pops {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; private i = 0; private until = -1;
  constructor(private readonly time: IUniform<number>, private readonly n = 10) {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n; this.at = new InstancedBufferAttribute(new Float32Array(n * 4), 4); this.how = new InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('at', this.at); g.setAttribute('how', this.how);
    // how: born, life, seed, speed along the road
    this.mesh = new Mesh(g, over({ time, lumps: noise() }, `attribute vec4 at, how; uniform float time; varying vec2 q; varying float k, seed; void main() { q = position.xy * 1.15; k = (time - how.x) / how.y; seed = how.z; if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec4 m = viewMatrix * vec4(at.xyz + vec3(0., .5 * k * k * at.w, how.w * how.y * k), 1.); m.z += .5; m.xy += q * at.w; gl_Position = projectionMatrix * m; }`,
      `${LUMPS} ${HEAT} varying vec2 q; varying float k, seed; void main() { float r = length(q), R = .82 * (1. - pow(1. - min(1., k * 1.7), 4.)) + .10, an = atan(q.y, q.x); vec2 d = q / max(r, .001); float n = texture(lumps, vec3(d * .42 + seed, r * .42 - k * .9)).r, m = texture(lumps, vec3(q * .85 + seed, k * 1.2)).g;
        float ray = pow(.5 + .5 * cos(an * 9. + seed * 40. + 2. * m), 5.), out1 = R * (.62 + .95 * (n - .28) + .32 * ray * (1. - k)), hole = 1.25 * smoothstep(.22, 1., k) * (R + .1) * (.55 + 1.1 * (m - .2)), f = min(out1 - r, (r - hole) + .1 * (1. - k)); float a = smoothstep(0., .05, f) * smoothstep(1.12, 1., r); if (a < .01) discard;
        float h = clamp(1.25 - 1.15 * k - .75 * r / max(R, .1) + .7 * (m - .5), 0., 1.); gl_FragColor = show(mix(fire(h), gold(h), .6), a); }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.clear();
  }
  add(p: Vector3, size: number, life: number, along = 0) { const i = this.i = (this.i + 1) % this.n, t = this.time.value; this.at.setXYZW(i, p.x, p.y, p.z, size); this.how.setXYZW(i, t, life, Math.random(), along); this.until = Math.max(this.until, t + life); this.at.needsUpdate = this.how.needsUpdate = true; }
  flush() { this.mesh.visible = this.time.value < this.until; }
  clear() { for (let i = 0; i < this.n; i++) this.how.setXYZW(i, -99, 1, 0, 0); this.how.needsUpdate = true; this.until = -1; this.mesh.visible = false; }
}
