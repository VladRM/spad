/**
 * Everything on the road that is made of light goes through one brush: glows, rings, lightning, wires, gold signs, splinters, scorch marks.
 * They are written anew on every picture into one buffer, so any number of them costs one draw call. World coordinates.
 */
import * as THREE from 'three';

export const LIGHT = '#8FF4FF', GOLD = '#FFC02C', PALE = '#DCCFFF', VIOLET = '#A684FF', WHITE = '#FFFFFF';
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Chance that stays the same for the same numbers: -1..1. */
export const hash = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
export type P3 = THREE.Vector3;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export enum Ink { glow, ring, line, mark, scorch, flat, glint, drop, curtain, star }
const STRIDE = 13, tones = new Map<string, readonly [number, number, number]>(), C = new THREE.Color();
/** Linear parts of a colour, remembered. */
export function tone(c: string) { let t = tones.get(c); if (!t) { C.set(c); tones.set(c, t = [C.r, C.g, C.b]); } return t; }

const A = V(), B = V(), T = V(), N = V(), S0 = V(), S1 = V();
export class Brush {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly data: Float32Array; private readonly buffer: THREE.InterleavedBuffer; private n = 0;
  readonly eye = V(); readonly right = V(); readonly up = V();
  constructor(private readonly max: number, order: number, front = false) {
    this.data = new Float32Array(max * 4 * STRIDE); const b = this.buffer = new THREE.InterleavedBuffer(this.data, STRIDE); b.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.BufferGeometry(), index = new Uint32Array(max * 6); for (let i = 0; i < max; i++) index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    g.setIndex(new THREE.BufferAttribute(index, 1)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(b, 2, 3)); g.setAttribute('tint', new THREE.InterleavedBufferAttribute(b, 4, 5)); g.setAttribute('how', new THREE.InterleavedBufferAttribute(b, 4, 9)); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: !front, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2,
      vertexShader: 'attribute vec4 tint, how; varying vec2 q; varying vec4 c, h; void main() { q = uv; c = tint; h = how; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      // how: kind, two numbers of its own, 1 = covers what is behind it, 0 = adds light
      fragmentShader: `varying vec2 q; varying vec4 c, h;
        float rand(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rand(i), rand(i + vec2(1, 0)), f.x), mix(rand(i + vec2(0, 1)), rand(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          int k = int(h.x + .5); vec2 p = q * 2. - 1.; float r = length(p), a = c.a; vec3 col = c.rgb;
          if (k == 0) { float g = max(0., 1. - r); a *= g * g * (1. + g); col = mix(col, vec3(1.), h.y * g * g); }
          else if (k == 1) { float w = max(h.y, fwidth(r) * 1.1), e = abs(r - (1. - w * 1.6)); a *= 1. - smoothstep(w * .55, w * 1.3, e); if (h.z > .5) a *= smoothstep(.28, .36, abs(fract(atan(p.y, p.x) / 6.2832 * h.z) - .5) * 2.); }
          else if (k == 2) { float y = abs(p.y), m = 1. - smoothstep(.2, .45, y); col = mix(col, vec3(1.), m * h.y); a *= m + (1. - y) * (1. - y) * h.z * (1. - m); }
          else if (k == 3) {   // gold on the ground: fills along x; h.z = length / width
            float w = fwidth(q.x) * 1.5, on = 1. - smoothstep(h.y - w, h.y + w, q.x), ex = min(q.x, 1. - q.x) * h.z, ey = min(q.y, 1. - q.y), e = min(ex, ey), rim = 1. - smoothstep(.045, .09, e), edge = on * smoothstep(h.y - .1, h.y, q.x);
            float bars = smoothstep(.42, .5, abs(fract(q.x * h.z * 1.2 + abs(p.y) * .5) - .5) + .2);
            col = mix(col, vec3(1.), edge * .75); a *= max(mix(.16, .62, on) + bars * mix(.05, .22, on), max(rim, edge)); }
          else if (k == 4) { float g = noise(p * 5. + h.y) * .5 + noise(p * 11. + h.y) * .3; float body = 1. - smoothstep(.45, .8, r + g * .5 - .15); float crack = smoothstep(.46, .5, noise(p * 6. + h.y * 3.)) * (1. - smoothstep(.5, .56, noise(p * 6. + h.y * 3.))); col = mix(vec3(.004, .003, .012), col, crack * h.z); a *= body; }
          else if (k == 5) { col = mix(col, vec3(1.), h.y); }
          else if (k == 6) { p = abs(p); float g = max(0., 1. - r); a *= clamp(.035 / (p.x * p.y + .012) * g * g, 0., 1.) ; col = mix(col, vec3(1.), .6); }
          else if (k == 7) { vec2 d = vec2(p.x, p.y + .3); float t = clamp((p.y + .3) / 1.25, 0., 1.), w = .55 * (1. - t); float in_ = d.y < 0. ? length(d) - .55 : abs(d.x) - .55 * pow(1. - t, .8); a *= 1. - smoothstep(-.04, .06, in_); col = mix(col, vec3(1.), 1. - smoothstep(.1, .22, length(d - vec2(-.18, .05)))); }
          else if (k == 8) { float on = 1. - smoothstep(h.y - .02, h.y + .02, q.x), y = q.y; a *= (1. - y) * (1. - y) * mix(.3, 1., on) + (1. - smoothstep(.02, .06, y)) * .5; }
          else if (k == 9) { float an = atan(p.y, p.x) + h.y, s = cos(an * 5.) * .5 + .5; a *= 1. - smoothstep(-.03, .05, r - mix(.42, .95, s * s)); }
          if (a < .003) discard;
          vec4 o = linearToOutputTexel(vec4(col, 1.)); a = min(a, 1.); gl_FragColor = vec4(o.rgb * a, a * h.w); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  begin(cam: THREE.Camera) { this.n = 0; const e = cam.matrixWorld.elements; this.right.set(e[0], e[1], e[2]).normalize(); this.up.set(e[4], e[5], e[6]).normalize(); this.eye.set(e[12], e[13], e[14]); }
  end() { const b = this.buffer; b.clearUpdateRanges(); if (this.n) { b.addUpdateRange(0, this.n * 4 * STRIDE); b.needsUpdate = true; } this.mesh.geometry.setDrawRange(0, this.n * 6); this.mesh.visible = this.n > 0; }
  private corner(p: P3, u: number, v: number, c: readonly number[], a: number, kind: number, x: number, y: number, solid: number, o: number) {
    const d = this.data; d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = u; d[o + 4] = v; d[o + 5] = c[0]; d[o + 6] = c[1]; d[o + 7] = c[2]; d[o + 8] = a; d[o + 9] = kind; d[o + 10] = x; d[o + 11] = y; d[o + 12] = solid;
  }
  /** Middle, half of its width, half of its height (vectors). */
  quad(kind: Ink, m: P3, u: P3, v: P3, color: string, alpha: number, x = 0, y = 0, solid = 0) {
    if (this.n >= this.max || alpha < 0.004) return; const c = tone(color), o = this.n++ * 4 * STRIDE;
    this.corner(A.copy(m).sub(u).sub(v), 0, 0, c, alpha, kind, x, y, solid, o); this.corner(A.copy(m).add(u).sub(v), 1, 0, c, alpha, kind, x, y, solid, o + STRIDE);
    this.corner(A.copy(m).add(u).add(v), 1, 1, c, alpha, kind, x, y, solid, o + STRIDE * 2); this.corner(A.copy(m).sub(u).add(v), 0, 1, c, alpha, kind, x, y, solid, o + STRIDE * 3);
  }
  /** Turned to the eye. */
  spot(kind: Ink, m: P3, size: number, color: string, alpha: number, x = 0, y = 0, solid = 0, turn = 0) {
    const c = Math.cos(turn) * size, s = Math.sin(turn) * size; this.quad(kind, m, S0.copy(this.right).multiplyScalar(c).addScaledVector(this.up, s), S1.copy(this.up).multiplyScalar(c).addScaledVector(this.right, -s), color, alpha, x, y, solid);
  }
  /** Flat on the ground; `long` along z. x of the sign (its fill) runs from far to near. */
  floor(kind: Ink, x: number, z: number, wide: number, long: number, color: string, alpha: number, a = 0, b = 0, solid = 0, y = 0.075) { this.quad(kind, N.set(x, y, z), S0.set(0, 0, -long / 2), S1.set(wide / 2, 0, 0), color, alpha, a, b, solid); }
  /** Along points (x, y, z, x, y, z ...). `width` at the first and at the last. */
  line(pts: ArrayLike<number>, count: number, w0: number, w1: number, color: string, alpha: number, white = 1, halo = 0.4, solid = 0, a1 = alpha) {
    if (alpha < 0.004 && a1 < 0.004) return; const c = tone(color);
    for (let i = 0; i < count; i++) {
      const j = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(count - 1, i + 1) * 3; B.set(pts[j], pts[j + 1], pts[j + 2]); T.set(pts[b] - pts[a], pts[b + 1] - pts[a + 1], pts[b + 2] - pts[a + 2]); N.copy(this.eye).sub(B);
      const far = N.length(); S1.crossVectors(T, N).normalize().multiplyScalar(Math.max(mix(w0, w1, i / (count - 1)), far * 0.0032));
      if (i && this.n < this.max) {
        const o = this.n++ * 4 * STRIDE, k0 = mix(alpha, a1, (i - 1) / (count - 1)), k1 = mix(alpha, a1, i / (count - 1));
        this.corner(A.copy(T0).sub(S0), 0, 0, c, k0, Ink.line, white, halo, solid, o); this.corner(A.copy(B).sub(S1), 1, 0, c, k1, Ink.line, white, halo, solid, o + STRIDE);
        this.corner(A.copy(B).add(S1), 1, 1, c, k1, Ink.line, white, halo, solid, o + STRIDE * 2); this.corner(A.copy(T0).add(S0), 0, 1, c, k0, Ink.line, white, halo, solid, o + STRIDE * 3);
      }
      S0.copy(S1); T0.copy(B);
    }
  }
  /** Jagged lightning from a to b that jumps to a new shape with every new seed. */
  bolt(a: P3, b: P3, parts: number, wild: number, width: number, seed: number, color = PALE, glow = VIOLET, alpha = 1) {
    const L = LINE, sway = parts > 15 ? 0.05 : 0, s0 = hash(seed, 91) * 3; X.copy(b).sub(a); const long = X.length(); Y.set(-X.y, X.x + 0.01, X.x * 0.2).normalize(); Z.crossVectors(X, Y).normalize();
    for (let i = 0; i <= parts; i++) { const k = i / parts, w = Math.sin(k * Math.PI) ** 0.5 * wild * long, big = Math.sin(k * 7 + s0) * sway * long * Math.sin(k * Math.PI), u = hash(seed, i) * w + big, v = hash(seed + 7.3, i) * w; L[i * 3] = a.x + X.x * k + Y.x * u + Z.x * v; L[i * 3 + 1] = a.y + X.y * k + Y.y * u + Z.y * v; L[i * 3 + 2] = a.z + X.z * k + Y.z * u + Z.z * v; }
    this.line(L, parts + 1, width * 3.4, width * 3.4, glow, alpha * 0.55, 0, 1); this.line(L, parts + 1, width, width, color, alpha, 1, 0.6);
    return L;
  }
}
const T0 = V(), LINE = new Float32Array(3 * 64), X = V(), Y = V(), Z = V();

// ───────────────────────── splinters, sparks, drops
type Sort = 'spark' | 'shard' | 'mote' | 'drop' | 'star';
interface Bit { p: P3; v: P3; age: number; life: number; size: number; fall: number; drag: number; color: string; sort: Sort; turn: number; spin: number }
const U = V(), W = V(), Q = V(), SEG = new Float32Array(6);
export class Bits {
  private readonly list: Bit[] = []; private next = 0;
  constructor(private readonly count = 520) { for (let i = 0; i < count; i++) this.list.push({ p: V(), v: V(), age: 0, life: 0, size: 0, fall: 0, drag: 0, color: WHITE, sort: 'spark', turn: 0, spin: 0 }); }
  one(sort: Sort, p: P3, v: P3, color: string, size: number, life: number, fall = 9, drag = 1.6) { const b = this.list[this.next]; this.next = (this.next + 1) % this.count; b.sort = sort; b.p.copy(p); b.v.copy(v); b.color = color; b.size = size; b.life = life; b.age = 0; b.fall = fall; b.drag = drag; b.turn = rnd(0, 6); b.spin = rnd(-14, 14); }
  /** n of them all round, carried along by `way`. */
  burst(sort: Sort, p: P3, n: number, colors: readonly string[], speed: number, way: P3 | null, size: number, life: number, fall = 9, drag = 1.6) {
    for (let i = 0; i < n; i++) { U.set(rnd(-1, 1), rnd(-0.7, 1), rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(0.3, 1.1)); if (way) U.add(way); this.one(sort, p, U, colors[i % colors.length], size * rnd(0.6, 1.4), life * rnd(0.6, 1.2), fall, drag); }
  }
  draw(ink: Brush, dt: number) {
    for (const b of this.list) {
      if (b.life <= 0) continue; b.age += dt; if (b.age >= b.life) { b.life = 0; continue; }
      b.v.y -= b.fall * dt; b.v.multiplyScalar(Math.exp(-dt * b.drag)); b.p.addScaledVector(b.v, dt); b.turn += b.spin * dt; if (b.p.y < 0.04 && b.v.y < 0) { b.p.y = 0.04; b.v.y *= -0.4; b.v.x *= 0.7; b.v.z *= 0.7; }
      const k = b.age / b.life, a = 1 - k * k * k;
      if (b.sort === 'spark') { SEG[0] = b.p.x; SEG[1] = b.p.y; SEG[2] = b.p.z; SEG[3] = b.p.x - b.v.x * 0.045; SEG[4] = b.p.y - b.v.y * 0.045; SEG[5] = b.p.z - b.v.z * 0.045; ink.line(SEG, 2, b.size * (1 - k), 0, b.color, a, 0.8, 0.6, 0, a * 0.2); }
      else if (b.sort === 'mote') ink.spot(Ink.glow, b.p, b.size * (1 - k * 0.6), b.color, a, 1);
      else if (b.sort === 'drop') ink.spot(Ink.drop, b.p, b.size, b.color, a, 0, 0, 1);
      else if (b.sort === 'star') ink.spot(Ink.star, b.p, b.size * (1 - k * 0.5), b.color, a, b.turn, 0, 1);
      else { const c = Math.cos(b.turn), s = Math.sin(b.turn), t = Math.cos(b.turn * 1.7 + 1), g = Math.abs(t) ** 8; U.set(c, s * 0.8, s * 0.6).multiplyScalar(b.size); W.set(-s * t, c * t, c * 0.7).multiplyScalar(b.size * 0.55); ink.quad(Ink.flat, b.p, U, W, b.color, a * (0.35 + g * 0.65), g, 0, 0.5); if (g > 0.7) ink.spot(Ink.glint, Q.copy(b.p), b.size * 1.9, WHITE, a * g * 0.8); }
    }
  }
  clear() { for (const b of this.list) b.life = 0; }
}

// ───────────────────────── light set free: a little comet that finds its way home
interface Comet { from: P3; bend: P3; to: () => P3; age: number; life: number; size: number; tail: Float32Array; n: number; done: ((at: P3) => void) | null; at: P3 }
export class Comets {
  private list: Comet[] = [];
  send(from: P3, bend: P3, to: () => P3, life: number, size: number, done: ((at: P3) => void) | null = null, wait = 0) { if (this.list.length < 28) this.list.push({ from: from.clone(), bend: bend.clone(), to, age: -wait, life, size, tail: new Float32Array(3 * 14), n: 0, done, at: from.clone() }); }
  draw(ink: Brush, bits: Bits, dt: number, clock: number) {
    this.list = this.list.filter((c) => {
      c.age += dt; if (c.age < 0) return true; const k = clamp(c.age / c.life), e = k * k * (1.6 - 0.6 * k), t = c.to(), a = (1 - e) ** 2, b = 2 * e * (1 - e), d = e * e;
      c.at.set(c.from.x * a + c.bend.x * b + t.x * d, c.from.y * a + c.bend.y * b + t.y * d + Math.sin(c.age * 17) * 0.09 * (1 - k), c.from.z * a + c.bend.z * b + t.z * d);
      c.tail.copyWithin(3, 0, 39); c.tail[0] = c.at.x; c.tail[1] = c.at.y; c.tail[2] = c.at.z; c.n = Math.min(14, c.n + 1);
      if (c.n > 1) { ink.line(c.tail, c.n, c.size * 0.8, 0.01, LIGHT, 0.9, 0.35, 0.8, 0.3, 0); }
      const s = c.size * (1 + 0.15 * Math.sin(clock * 31 + c.life * 50)); ink.spot(Ink.glow, c.at, s * 2.8, LIGHT, 0.7); ink.spot(Ink.glow, c.at, s * 1.15, WHITE, 0.95, 0.6); ink.spot(Ink.glint, c.at, s * 2.4, LIGHT, 0.55, 0, 0, 0, clock * 2);
      if (Math.random() < dt * 40) bits.one('mote', c.at, U.set(rnd(-0.5, 0.5), rnd(-0.2, 0.6), rnd(-0.5, 0.5)), LIGHT, c.size * 0.5, 0.5, 0);
      if (k < 1) return true; c.done?.(c.at); return false;
    });
  }
  clear() { this.list = []; }
}
