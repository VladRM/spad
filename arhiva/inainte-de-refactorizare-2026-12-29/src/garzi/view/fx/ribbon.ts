/** What a blade leaves in the air: a band along the way it has really gone, white where it has just been, thinner and torn as it cools. One mesh for each blade. */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, type Color, type IUniform, type Vector3 } from 'three';
import { clamp, light, u } from '../../../act/view/fx/glsl.ts';

const N = 30, SUB = 8, ROWS = (N - 1) * SUB + 1;
/** data: across 0 (inner) .. 1 (tip), age 0..1, strength, metres along. */
const V = 'attribute vec4 data; varying vec4 d; varying float deep1; void main() { d = data; vec4 m = viewMatrix * vec4(position, 1.); deep1 = -m.z; gl_Position = projectionMatrix * m; }';
const F = `
  varying vec4 d; varying float deep1; uniform vec3 tint, deep, dark; uniform float seed;
  void main() {
    vec4 o = vec4(0.); float a = d.y, f = 1. - a, y = 1. - d.x, wide = mix(1., .22, pow(a, .7)) * clamp(d.z * 1.4, 0., 1.), in1 = smoothstep(wide, wide * .72, y), n = n2(vec2(y * 34., d.w * 1.1 + seed)), n1 = n2(vec2(y * 13. + 7., d.w * .7));
    float torn = smoothstep(a * 1.15 - .28, a * 1.15, n * .6 + n1 * .5), s = in1 * f * d.z;
    over(o, dark, .40 * s); over(o, deep, .80 * s * smoothstep(wide, 0., y)); over(o, tint, s * torn * smoothstep(wide * .85, wide * .15, y)); over(o, vec3(1.), min(1., s * 1.5) * torn * smoothstep(.40 * f + .03, .10 * f, y)); add(o, tint, .35 * s * f);
    gl_FragColor = o * smoothstep(1.7, 3.2, deep1);                                // never a wall of light before the lens
  }`;
export class Ribbon {
  readonly mesh: Mesh; private readonly p = new Float32Array(N * 6); private readonly born = new Float32Array(N); private readonly power = new Float32Array(N); private n = 0; private head = 0; private readonly pos: BufferAttribute; private readonly data: BufferAttribute; private last = -1;
  constructor(private readonly time: IUniform<number>, tint: Color, deep: Color, dark: Color, private readonly life = 0.24) {
    const g = new BufferGeometry(), idx: number[] = []; g.setAttribute('position', this.pos = new BufferAttribute(new Float32Array(ROWS * 6), 3)); g.setAttribute('data', this.data = new BufferAttribute(new Float32Array(ROWS * 8), 4)); this.pos.setUsage(DynamicDrawUsage); this.data.setUsage(DynamicDrawUsage);
    for (let i = 1; i < ROWS; i++) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); g.setIndex(idx);
    this.mesh = new Mesh(g, light({ tint: u(tint), deep: u(deep), dark: u(dark), seed: u(Math.random() * 40) }, V, F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  private at(back: number) { return (this.head - back + N * 2) % N; }
  /** The blade is now between a (inner end of the band) and b (tip). power 0..1; 0 = lifted off. */
  push(a: Vector3, b: Vector3, power: number) {
    const t = this.time.value, h = this.head; if (this.n && t - this.born[h] < 0.0075 && this.n > 1) { this.write(h, a, b, Math.max(power, this.power[h]), this.born[h]); return; }
    if (this.n) { const dx = b.x - this.p[h * 6 + 3], dy = b.y - this.p[h * 6 + 4], dz = b.z - this.p[h * 6 + 5]; if (dx * dx + dy * dy + dz * dz > 49) this.n = 0; }
    this.head = (h + 1) % N; this.n = Math.min(N, this.n + 1); this.write(this.head, a, b, power, t);
  }
  private write(i: number, a: Vector3, b: Vector3, power: number, t: number) { this.p[i * 6] = a.x; this.p[i * 6 + 1] = a.y; this.p[i * 6 + 2] = a.z; this.p[i * 6 + 3] = b.x; this.p[i * 6 + 4] = b.y; this.p[i * 6 + 5] = b.z; this.power[i] = power; this.born[i] = t; }
  clear() { this.n = 0; this.mesh.visible = false; }
  flush() {
    const t = this.time.value, P = this.p, pos = this.pos.array as Float32Array, dat = this.data.array as Float32Array; let n = this.n, any = false; while (n > 1 && t - this.born[this.at(n - 1)] > this.life * 1.6) n--; this.n = n;
    for (let i = 0; i < n; i++) if (this.power[this.at(i)] > 0.02 && t - this.born[this.at(i)] < this.life) { any = true; break; }
    this.mesh.visible = any && n > 1; if (!this.mesh.visible) return; let row = 0, along = 0;
    for (let i = 0; i < n - 1; i++) {
      const i0 = this.at(Math.max(0, i - 1)), i1 = this.at(i), i2 = this.at(i + 1), i3 = this.at(Math.min(n - 1, i + 2));
      // The inner end glides, the blade turns about it: a true arc, also when it sweeps half a circle between two pictures.
      const ax = P[i1 * 6 + 3] - P[i1 * 6], ay = P[i1 * 6 + 4] - P[i1 * 6 + 1], az = P[i1 * 6 + 5] - P[i1 * 6 + 2], bx = P[i2 * 6 + 3] - P[i2 * 6], by = P[i2 * 6 + 4] - P[i2 * 6 + 1], bz = P[i2 * 6 + 5] - P[i2 * 6 + 2], l1 = Math.hypot(ax, ay, az) || 1e-3, l2 = Math.hypot(bx, by, bz) || 1e-3, wide = Math.acos(clamp((ax * bx + ay * by + az * bz) / l1 / l2, -0.985, 1)), sine = Math.sin(wide);
      for (let s = 0; s < (i === n - 2 ? SUB + 1 : SUB); s++) {
        const k = s / SUB, k2 = k * k, k3 = k2 * k, w0 = -0.5 * k3 + k2 - 0.5 * k, w1 = 1.5 * k3 - 2.5 * k2 + 1, w2 = -1.5 * k3 + 2 * k2 + 0.5 * k, w3 = 0.5 * k3 - 0.5 * k2;
        for (let c = 0; c < 3; c++) pos[row * 6 + c] = P[i0 * 6 + c] * w0 + P[i1 * 6 + c] * w1 + P[i2 * 6 + c] * w2 + P[i3 * 6 + c] * w3;
        const s1 = wide > 0.02 ? Math.sin((1 - k) * wide) / sine : 1 - k, s2 = wide > 0.02 ? Math.sin(k * wide) / sine : k, l = l1 + (l2 - l1) * k; for (let c = 0; c < 3; c++) pos[row * 6 + 3 + c] = pos[row * 6 + c] + ((P[i1 * 6 + 3 + c] - P[i1 * 6 + c]) / l1 * s1 + (P[i2 * 6 + 3 + c] - P[i2 * 6 + c]) / l2 * s2) * l;
        if (row) along += Math.hypot(pos[row * 6 + 3] - pos[row * 6 - 3], pos[row * 6 + 4] - pos[row * 6 - 2], pos[row * 6 + 5] - pos[row * 6 - 1]);
        const age = clamp((t - (this.born[i1] + (this.born[i2] - this.born[i1]) * k)) / this.life), pw = this.power[i1] + (this.power[i2] - this.power[i1]) * k, o = row * 8; dat[o] = 0; dat[o + 1] = age; dat[o + 2] = pw; dat[o + 3] = along; dat[o + 4] = 1; dat[o + 5] = age; dat[o + 6] = pw; dat[o + 7] = along; row++;
      }
    }
    this.mesh.geometry.setDrawRange(0, (row - 1) * 6); this.pos.needsUpdate = this.data.needsUpdate = true;
  }
  warm() { this.mesh.visible = true; this.mesh.geometry.setDrawRange(0, 6); }
}
