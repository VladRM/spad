/**
 * The trail of the blade on the road, drawn as light: a thin bright line where the tip went, under it a soft body that falls off; both end in a point.
 * One stroke = one arc. The pictures give the hand and the way the blade points, a few times in a stroke; between them the hand glides and the blade turns about it on a curve without corners (STEPS pieces for each picture), and small jerks of the pose are smoothed away. The newest end is always the blade itself.
 * A stroke begins when the blade is fast and ends for good when it slows down or turns back; from then on it burns away quicker, from the tail to the head, so nothing is left hanging.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, Vector3, type Color } from 'three';
import { clamp, ease, light, u } from '../../../act/view/fx/glsl.ts';

/** pictures kept, pieces between two of them; numbers of one picture: hand 3, direction 3, length, seconds */
const N = 32, STEPS = 10, ROWS = (N - 1) * STEPS + 1, W = 8;
/** data: across 0 (inner) .. 1 (tip), age 0..1, strength, unused. */
const V = 'attribute vec4 data; varying vec4 d; varying float deep1; void main() { d = data; vec4 m = viewMatrix * vec4(position, 1.); deep1 = -m.z; gl_Position = projectionMatrix * m; }';
const F = `
  varying vec4 d; varying float deep1; uniform vec3 tint, deep;
  void main() {
    vec4 o = vec4(0.); float a = d.y, f = 1. - a, y = 1. - d.x, p = clamp(d.z, 0., 1.), taper = pow(f, 1.15) * p, line = .085 * taper + .003, body = mix(.06, .80, taper), k = p * smoothstep(0., .25, f);
    over(o, deep, .28 * f * f * k * smoothstep(body, 0., y)); over(o, tint, .34 * f * f * k * smoothstep(body * .55, 0., y)); add(o, tint, .20 * f * f * f * k * smoothstep(body, 0., y));
    over(o, tint, k * smoothstep(line * 1.5, line * .8, y)); over(o, vec3(1.), k * smoothstep(line * .85, line * .35, y));
    gl_FragColor = o * smoothstep(1.7, 3.2, deep1);
  }`;
const LIFE = 0.15, /** units/s of the tip: below this a stroke is over */ SLOW = 3.5, /** where on the blade the body of light begins */ INNER = 0.34;
export class Edge {
  readonly mesh: Mesh; readonly tint: Color; private readonly raw = new Float32Array(N * W); private readonly s = new Float32Array(N * W); private readonly s0 = new Float32Array(N * W); private readonly m = new Float32Array(N * 6); private readonly pos: BufferAttribute; private readonly data: BufferAttribute;
  private readonly was = new Vector3(); private readonly way = new Vector3(); private readonly step = new Vector3(); private n = 0; private t = 0; private n1 = 0; private rest = true; private seen = false; private age = 0;
  constructor(tint: Color, deep: Color) {
    const g = new BufferGeometry(), idx: number[] = []; g.setAttribute('position', this.pos = new BufferAttribute(new Float32Array(ROWS * 6), 3)); g.setAttribute('data', this.data = new BufferAttribute(new Float32Array(ROWS * 8), 4)); this.pos.setUsage(DynamicDrawUsage); this.data.setUsage(DynamicDrawUsage);
    for (let i = 1; i < ROWS; i++) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); g.setIndex(idx); this.tint = tint.clone();
    this.mesh = new Mesh(g, light({ tint: u(this.tint), deep: u(deep) }, V, F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  /** A new stroke. */
  begin() { this.clear(); this.n1 = 0; this.rest = false; this.age = 0; this.way.set(0, 0, 0); }
  /** The blade is now between a (hand) and b (tip). */
  follow(a: Vector3, b: Vector3, dt: number) {
    if (dt <= 0) return; this.step.subVectors(b, this.was); this.was.copy(b); if (!this.seen) { this.seen = true; return; } this.age += dt; this.t += dt * (this.rest ? 2.2 : 1); if (this.rest) return;
    const far = this.step.length(), fast = far / dt; if (this.n1 > 3 && this.way.dot(this.step) < 0.35 * far || this.age > 0.07 && fast < SLOW || this.age > 0.5) { this.rest = true; return; }
    // the first pictures still come out of the pose before: the arc begins where the blade has found its way
    if (this.n1 > 1 && this.age < 0.045 && far > 0.02 && this.way.dot(this.step) < 0.8 * far) { this.n = 0; this.n1 = 0; }
    if (far > 0.01) this.way.copy(this.step).divideScalar(far); const R = this.raw; if (this.n && far < 0.03) { R[(this.n - 1) * W + 7] = this.t; return; }
    if (this.n === N) { R.copyWithin(0, W); this.n--; } const o = this.n++ * W, x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1e-3; R[o] = a.x; R[o + 1] = a.y; R[o + 2] = a.z; R[o + 3] = x / l; R[o + 4] = y / l; R[o + 5] = z / l; R[o + 6] = l; R[o + 7] = this.t; this.n1++;
  }
  /** Burning away, no stroke now. */ get idle() { return this.rest; }
  end() { this.rest = true; }
  clear() { this.n = 0; this.mesh.visible = false; }
  flush() {
    const n = this.n, t = this.t, S = this.s, T = this.s0, M = this.m, pos = this.pos.array as Float32Array, dat = this.data.array as Float32Array; this.mesh.visible = n > 1 && t - this.raw[(n - 1) * W + 7] < LIFE; if (!this.mesh.visible) return;
    // jerks out, twice; both ends stay where they are
    S.set(this.raw); for (let pass = 0; pass < 2; pass++) { T.set(S); for (let i = 1; i < n - 1; i++) { const o = i * W; for (let c = 0; c < 7; c++) S[o + c] = T[o + c] * 0.5 + (T[o + c - W] + T[o + c + W]) * 0.25; const l = Math.hypot(S[o + 3], S[o + 4], S[o + 5]) || 1; S[o + 3] /= l; S[o + 4] /= l; S[o + 5] /= l; } }
    // speeds of hand and direction at every picture; at the ends the curve runs out evenly
    for (let i = 1; i < n - 1; i++) for (let c = 0; c < 6; c++) { const o = i * W, h0 = Math.max(1e-3, S[o + 7] - S[o + 7 - W]), h1 = Math.max(1e-3, S[o + 7 + W] - S[o + 7]); M[i * 6 + c] = ((S[o + c] - S[o + c - W]) / h0 * h1 + (S[o + c + W] - S[o + c]) / h1 * h0) / (h0 + h1); }
    const z = n - 1; for (let c = 0; c < 6; c++) { const a = (S[W + c] - S[c]) / Math.max(1e-3, S[W + 7] - S[7]), b = (S[z * W + c] - S[(z - 1) * W + c]) / Math.max(1e-3, S[z * W + 7] - S[(z - 1) * W + 7]); M[c] = n > 2 ? 1.5 * a - 0.5 * M[6 + c] : a; M[z * 6 + c] = n > 2 ? 1.5 * b - 0.5 * M[(z - 1) * 6 + c] : b; }
    const rows = (n - 1) * STEPS + 1; for (let r = 0; r < rows; r++) {
      const i = Math.min(n - 2, Math.floor(r / STEPS)), k = r / STEPS - i, o = i * W, q = o + W, h = Math.max(1e-3, S[q + 7] - S[o + 7]), k2 = k * k, k3 = k2 * k, w0 = 2 * k3 - 3 * k2 + 1, w1 = (k3 - 2 * k2 + k) * h, w2 = 3 * k2 - 2 * k3, w3 = (k3 - k2) * h, l = S[o + 6] + (S[q + 6] - S[o + 6]) * (k2 * (3 - 2 * k));
      let dx = 0, dy = 0, dz = 0; for (let c = 0; c < 6; c++) { const p = S[o + c] * w0 + M[i * 6 + c] * w1 + S[q + c] * w2 + M[i * 6 + 6 + c] * w3; if (c < 3) pos[r * 6 + c] = p; else if (c === 3) dx = p; else if (c === 4) dy = p; else dz = p; }
      const f = l / (Math.hypot(dx, dy, dz) || 1), a = r * 6; dx *= f; dy *= f; dz *= f; pos[a + 3] = pos[a] + dx; pos[a + 4] = pos[a + 1] + dy; pos[a + 5] = pos[a + 2] + dz; pos[a] += dx * INNER; pos[a + 1] += dy * INNER; pos[a + 2] += dz * INNER;
      const e = r * 8, old = clamp((t - (S[o + 7] + h * k)) / LIFE), power = ease(r / Math.max(12, rows * 0.45)); dat[e] = 0; dat[e + 4] = 1; dat[e + 1] = dat[e + 5] = old; dat[e + 2] = dat[e + 6] = power;
    }
    this.mesh.geometry.setDrawRange(0, (rows - 1) * 6); this.pos.needsUpdate = this.data.needsUpdate = true;
  }
  warm() { this.mesh.visible = true; this.mesh.geometry.setDrawRange(0, 6); }
}
