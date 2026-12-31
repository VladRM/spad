/**
 * Everything of the things on the road that is made of light (or of smoke, or lies on the ground) goes through one brush: glows, rings, lightning, live wires, golden signs, scars, puffs.
 * Written anew on every picture into one buffer: any number of them is one draw call. World coordinates. Nothing is allocated while the game runs.
 */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DynamicDrawUsage, InterleavedBuffer, InterleavedBufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type Camera } from 'three';

export type Tone = readonly [number, number, number];
const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
/** Light blue: the player's, freed. Gold, amber: danger. Pale, violet: captive light. */
export const LIGHT = tone('#8FF4FF'), SKY = tone('#3FC8FF'), GOLD = tone('#FFC02C'), AMBER = tone('#FF8A1E'), HOT = tone('#FFF0B8'), PALE = tone('#E4DAFF'), VIOLET = tone('#9A76FF'), WHITE = tone('#FFFFFF'), /** a lamp that burns again: cream, far from the gold of danger */ WARM = tone('#FFF0D2'), NIGHT = tone('#0B0A1E'), CLOUD = tone('#3A3566'), DUST = tone('#C9BBD6'), STEAM = tone('#F4ECFF'), COPPER = tone('#FFB46A');
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Chance that stays the same for the same numbers: -1..1. */
export const hash = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
export type P3 = Vector3;
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

export enum Ink { glow, ring, line, strip, scar, flat, glint, puff, curtain, arrows, now, band }
const STRIDE = 13, A = V(), B = V(), T = V(), N = V(), S0 = V(), S1 = V(), T0 = V(), X = V(), Y = V(), Z = V(), LINE = new Float32Array(3 * 64);
export class Brush {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly data: Float32Array; private readonly buffer: InterleavedBuffer; private n = 0;
  readonly eye = V(); readonly right = V(); readonly up = V();
  constructor(private readonly max: number, order: number) {
    this.data = new Float32Array(max * 4 * STRIDE); const b = this.buffer = new InterleavedBuffer(this.data, STRIDE); b.setUsage(DynamicDrawUsage);
    const g = new BufferGeometry(), index = new Uint32Array(max * 6); for (let i = 0; i < max; i++) index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    g.setIndex(new BufferAttribute(index, 1)); g.setAttribute('position', new InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('uv', new InterleavedBufferAttribute(b, 2, 3)); g.setAttribute('tint', new InterleavedBufferAttribute(b, 4, 5)); g.setAttribute('how', new InterleavedBufferAttribute(b, 4, 9)); g.setDrawRange(0, 0);
    this.mesh = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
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
          else if (k == 3) {   // golden strip on the paving: a frame with strong corners, chevrons that fill it; x runs from far to near, h.z = length / width
            float px = fwidth(q.x) * h.z, py = fwidth(q.y), aa = max(px, py) * 1.2, ex = min(q.x, 1. - q.x) * h.z, ey = min(q.y, 1. - q.y), e = min(ex, ey), far = max(ex, ey);
            float fw = .040 + min(.05, py * .8), frame = 1. - smoothstep(fw, fw + aa, e), inner = smoothstep(.085 - aa, .085, e) * (1. - smoothstep(.105, .105 + aa, e)), corner = (1. - smoothstep(.085, .085 + aa, e)) * (1. - smoothstep(.62, .62 + aa, far));
            float x = q.x * h.z, on = 1. - smoothstep(h.y - .02, h.y + .02, q.x + abs(p.y) * .06), front = on * smoothstep(h.y - .16, h.y, q.x + abs(p.y) * .06);
            float s = fract(x * 1.05 + abs(p.y) * .42), soft = px * 1.6, bar = smoothstep(.30 - soft, .30 + soft, s) * (1. - smoothstep(.72 - soft, .72 + soft, s)) * step(.15, e) * smoothstep(1.2, .25, px);
            float grain = .78 + .22 * noise(q * vec2(h.z, 1.) * 9.);
            col = mix(col, vec3(1., .90, .55), max(front * .55, corner * .2)); a *= grain * max(max(mix(.10, .30, on) + mix(.22, .38, on) * smoothstep(.12, .7, px), bar * mix(.20, .92, on)), max(frame, max(corner, inner * .45))); }
          else if (k == 4) {   // scar of a strike: burnt stone, cracks that glow and cool; h.y seed, h.z heat 1..0
            float an = atan(p.y, p.x), n1 = noise(p * 4. + h.y), n2 = noise(p * 11. + h.y), body = 1. - smoothstep(.30, .82, r + (n1 - .5) * .5), arm = an / 6.2832 * 7. + (noise(vec2(r * 5., h.y + floor(an * 1.1))) - .5) * 1.1 + h.y;
            float d = abs(fract(arm) - .5) * r * .9, reach = .55 + .4 * rand(vec2(floor(arm), h.y)), crack = (1. - smoothstep(.012, .03 + fwidth(r), d)) * smoothstep(reach, reach * .45, r), halo = exp(-d * 16.) * smoothstep(reach, 0., r), core = exp(-r * r * 26.);
            float heat = clamp(h.z, 0., 1.); vec3 hot = mix(vec3(.20, .06, .55), col, smoothstep(.15, .75, heat)); float lit = min(1., crack * smoothstep(0., .25, heat) + (halo * .4 + core * .7) * heat); float dark = body * (.55 + .25 * n2) * a;
            vec4 o = linearToOutputTexel(vec4(hot, 1.)); lit *= a; gl_FragColor = vec4(o.rgb * lit, max(dark, lit * .9)); return; }
          else if (k == 5) { col = mix(col, vec3(1.), h.y); }
          else if (k == 6) { p = abs(p); float g = max(0., 1. - r); a *= clamp(.035 / (p.x * p.y + .012) * g * g, 0., 1.); col = mix(col, vec3(1.), .6); }
          else if (k == 7) {   // a round puff of smoke, lit from above; h.y seed, h.z how far it is torn
            float n = noise(p * 2.1 + h.y) * .75 + noise(p * 4.5 - h.y) * .25, e = r + (n - .5) * .55; a *= (1. - smoothstep(.55, .82, e)) * smoothstep(h.z * 1.1 - .75, h.z * 1.1 + .1, n + .2); col *= .62 + .5 * smoothstep(-.7, .7, p.y + (n - .5) * .9); }
          else if (k == 8) { float y = q.y; a *= (1. - y) * (1. - y) * (.55 + .45 * smoothstep(h.y + .02, h.y - .02, q.x)) + (1. - smoothstep(.02, .06, y)) * .5; }
          else if (k == 9) {   // a row of arrows that point to +v; h.y clock, h.z how many
            vec2 g = vec2(fract(q.x * h.z) * 2. - 1., q.y); float run = fract(h.y), w = fwidth(q.y) * 1.5 + fwidth(q.x) * h.z; float y = g.y - (1. - abs(g.x) * .9) * .5 - .02, v = 0.;
            for (int i = 0; i < 2; i++) { float s = y - .42 * float(i) + .02; v = max(v, smoothstep(-.02 - w, 0., s + .13) * (1. - smoothstep(.0, .02 + w, s - .04)) * (.55 + .45 * smoothstep(.35, 0., abs(run * 1.6 - .3 - float(i) * .5)))); }
            a *= v * (1. - smoothstep(.66, .74, abs(g.x))) * smoothstep(0., .08, q.x) * smoothstep(1., .92, q.x); }
          else if (k == 10) {  // strike now: a thin ring and four marks that close in; h.y 0..1 how far they have come, h.z turn
            float w = max(.028, fwidth(r) * 1.2), R = .74, ring = 1. - smoothstep(w * .6, w * 1.3, abs(r - R)); float an = atan(p.y, p.x) + h.z, m = abs(fract(an / 1.5708) - .5) * 1.5708, at = mix(.97, .80, h.y), tri = (r - at) / .11, mark = step(0., tri) * (1. - smoothstep(.0, w, abs(m) * r - tri * .055)) * (1. - smoothstep(1., 1. + w * 8., tri));
            a *= max(ring, mark); a = max(a, c.a * .12 * exp(-abs(r - R) * 16.)); col = mix(col, vec3(1.), .12 * ring); }
          else if (k == 11) {  // band across the road: a thin frame, slanted bars that light up along it
            float px = fwidth(q.x) * h.z, py = fwidth(q.y), e = min(min(q.x, 1. - q.x) * h.z, min(q.y, 1. - q.y)), aa = max(px, py) * 1.2, s = fract(q.x * h.z * 1.1 + q.y * .8), soft = px * 1.6 + .02, on = 1. - smoothstep(h.y - .02, h.y + .02, q.x);
            float frame = 1. - smoothstep(.05, .05 + aa, e), bar = smoothstep(.5 - soft, .5 + soft, s) * smoothstep(1., 1. - soft, s) * step(.14, e) * smoothstep(1., .2, px); a *= max(max(frame, bar * mix(.12, .75, on)), .10 + .10 * on); }
          if (a < .003) discard;
          vec4 o = linearToOutputTexel(vec4(col, 1.)); a = min(a, 1.); gl_FragColor = vec4(o.rgb * a, a * h.w); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false;
  }
  begin(cam: Camera) { this.n = 0; const e = cam.matrixWorld.elements; this.right.set(e[0], e[1], e[2]).normalize(); this.up.set(e[4], e[5], e[6]).normalize(); this.eye.set(e[12], e[13], e[14]); }
  end() { const b = this.buffer; b.clearUpdateRanges(); if (this.n) { b.addUpdateRange(0, this.n * 4 * STRIDE); b.needsUpdate = true; } this.mesh.geometry.setDrawRange(0, this.n * 6); this.mesh.visible = this.n > 0; }
  get count() { return this.n; }
  private corner(p: P3, u: number, v: number, c: Tone, a: number, kind: number, x: number, y: number, solid: number, o: number) {
    const d = this.data; d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = u; d[o + 4] = v; d[o + 5] = c[0]; d[o + 6] = c[1]; d[o + 7] = c[2]; d[o + 8] = a; d[o + 9] = kind; d[o + 10] = x; d[o + 11] = y; d[o + 12] = solid;
  }
  /** Middle, half of its width, half of its height (vectors). */
  quad(kind: Ink, m: P3, u: P3, v: P3, color: Tone, alpha: number, x = 0, y = 0, solid = 0) {
    if (this.n >= this.max || alpha < 0.004) return; const o = this.n++ * 4 * STRIDE;
    this.corner(A.copy(m).sub(u).sub(v), 0, 0, color, alpha, kind, x, y, solid, o); this.corner(A.copy(m).add(u).sub(v), 1, 0, color, alpha, kind, x, y, solid, o + STRIDE);
    this.corner(A.copy(m).add(u).add(v), 1, 1, color, alpha, kind, x, y, solid, o + STRIDE * 2); this.corner(A.copy(m).sub(u).add(v), 0, 1, color, alpha, kind, x, y, solid, o + STRIDE * 3);
  }
  /** Turned to the eye. `pull`: drawn so much nearer to it at the same size on the screen, so that the thing itself does not cover it. */
  spot(kind: Ink, m: P3, size: number, color: Tone, alpha: number, x = 0, y = 0, solid = 0, turn = 0, pull = 0) {
    T.copy(m); if (pull) { N.copy(this.eye).sub(m); const d = N.length(), k = Math.min(0.5, pull / d); T.addScaledVector(N, k); size *= 1 - k; }
    const c = Math.cos(turn) * size, s = Math.sin(turn) * size; this.quad(kind, T, S0.copy(this.right).multiplyScalar(c).addScaledVector(this.up, s), S1.copy(this.up).multiplyScalar(c).addScaledVector(this.right, -s), color, alpha, x, y, solid);
  }
  /** Flat on the ground; `long` along z. x of the sign (its fill) runs from far to near. */
  floor(kind: Ink, x: number, z: number, wide: number, long: number, color: Tone, alpha: number, a = 0, b = 0, solid = 0, y = 0.075) { this.quad(kind, N.set(x, y, z), S0.set(0, 0, -long / 2), S1.set(wide / 2, 0, 0), color, alpha, a, b, solid); }
  /** Along points (x, y, z, x, y, z ...) from number `from`. Width and alpha at the first and at the last. */
  line(pts: ArrayLike<number>, count: number, w0: number, w1: number, color: Tone, alpha: number, white = 1, halo = 0.4, solid = 0, a1 = alpha, from = 0) {
    if (alpha < 0.004 && a1 < 0.004) return;
    for (let i = 0; i < count; i++) {
      const j = (from + i) * 3, a = (from + Math.max(0, i - 1)) * 3, b = (from + Math.min(count - 1, i + 1)) * 3; B.set(pts[j], pts[j + 1], pts[j + 2]); T.set(pts[b] - pts[a], pts[b + 1] - pts[a + 1], pts[b + 2] - pts[a + 2]); N.copy(this.eye).sub(B);
      const far = N.length(); S1.crossVectors(T, N).normalize().multiplyScalar(Math.max(mix(w0, w1, i / (count - 1)), far * 0.0032));
      if (i && this.n < this.max) {
        const o = this.n++ * 4 * STRIDE, k0 = mix(alpha, a1, (i - 1) / (count - 1)), k1 = mix(alpha, a1, i / (count - 1));
        this.corner(A.copy(T0).sub(S0), 0, 0, color, k0, Ink.line, white, halo, solid, o); this.corner(A.copy(B).sub(S1), 1, 0, color, k1, Ink.line, white, halo, solid, o + STRIDE);
        this.corner(A.copy(B).add(S1), 1, 1, color, k1, Ink.line, white, halo, solid, o + STRIDE * 2); this.corner(A.copy(T0).add(S0), 0, 1, color, k0, Ink.line, white, halo, solid, o + STRIDE * 3);
      }
      S0.copy(S1); T0.copy(B);
    }
  }
  /** Jagged lightning from a to b that jumps to a new shape with every new seed; only its first `share` is there. Returns its points. */
  bolt(a: P3, b: P3, parts: number, wild: number, width: number, seed: number, color = PALE, glow = VIOLET, alpha = 1, share = 1, end = 0.35) {
    const L = LINE, sway = parts > 15 ? 0.05 : 0, s0 = hash(seed, 91) * 3; X.copy(b).sub(a); const long = X.length() || 1; Y.set(-X.y, X.x + 0.01, X.x * 0.2).normalize(); Z.crossVectors(X, Y).normalize();
    for (let i = 0; i <= parts; i++) { const k = i / parts, w = Math.sin(k * Math.PI) ** 0.5 * wild * long, big = Math.sin(k * 7 + s0) * sway * long * Math.sin(k * Math.PI), u = hash(seed, i) * w + big, v = hash(seed + 7.3, i) * w; L[i * 3] = a.x + X.x * k + Y.x * u + Z.x * v; L[i * 3 + 1] = a.y + X.y * k + Y.y * u + Z.y * v; L[i * 3 + 2] = a.z + X.z * k + Y.z * u + Z.z * v; }
    const n = Math.max(2, Math.ceil(parts * share) + 1); this.line(L, n, width * 3.4, width * 3.4 * end, glow, alpha * 0.55, 0, 1, 0, alpha * 0.55 * end); this.line(L, n, width, width * end, color, alpha, 1, 0.6);
    return L;
  }
}

// ───────────────────────── sparks and puffs
interface Bit { p: P3; v: P3; age: number; life: number; size: number; fall: number; drag: number; color: Tone; puff: boolean; seed: number }
const U = V(), SEG = new Float32Array(6);
export class Bits {
  private readonly list: Bit[] = []; private next = 0;
  constructor(private readonly count = 300) { for (let i = 0; i < count; i++) this.list.push({ p: V(), v: V(), age: 0, life: 0, size: 0, fall: 0, drag: 0, color: WHITE, puff: false, seed: 0 }); }
  one(p: P3, vx: number, vy: number, vz: number, color: Tone, size: number, life: number, fall = 9, drag = 1.6) { const b = this.list[this.next]; this.next = (this.next + 1) % this.count; b.p.copy(p); b.v.set(vx, vy, vz); b.color = color; b.size = size; b.life = life; b.age = 0; b.fall = fall; b.drag = drag; b.puff = false; b.seed = rnd(0, 40); return b; }
  /** n sparks all round, carried along by (0, up, on). */
  burst(p: P3, n: number, colors: readonly Tone[], speed: number, up: number, on: number, size: number, life: number, fall = 9, drag = 1.6) {
    for (let i = 0; i < n; i++) { U.set(rnd(-1, 1), rnd(-0.7, 1), rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(0.3, 1.1)); this.one(p, U.x, U.y + up, U.z + on, colors[i % colors.length], size * rnd(0.6, 1.4), life * rnd(0.6, 1.2), fall, drag); }
  }
  puff(p: P3, vx: number, vy: number, vz: number, color: Tone, size: number, life: number) { this.one(p, vx, vy, vz, color, size, life, -0.6, 2.6).puff = true; }
  draw(ink: Brush, dt: number) {
    for (const b of this.list) {
      if (b.life <= 0) continue; b.age += dt; if (b.age >= b.life) { b.life = 0; continue; }
      b.v.y -= b.fall * dt; b.v.multiplyScalar(Math.exp(-dt * b.drag)); b.p.addScaledVector(b.v, dt); const k = b.age / b.life;
      if (b.puff) { ink.spot(Ink.puff, b.p, b.size * (0.45 + 0.75 * Math.sqrt(k)), b.color, 0.75 * (1 - k * k), b.seed, k * 0.9, 1); continue; }
      if (b.p.y < 0.04 && b.v.y < 0) { b.p.y = 0.04; b.v.y *= -0.4; b.v.x *= 0.7; b.v.z *= 0.7; }
      const a = 1 - k * k * k; SEG[0] = b.p.x; SEG[1] = b.p.y; SEG[2] = b.p.z; SEG[3] = b.p.x - b.v.x * 0.045; SEG[4] = b.p.y - b.v.y * 0.045; SEG[5] = b.p.z - b.v.z * 0.045; ink.line(SEG, 2, b.size * (1 - k), 0, b.color, a, 0.8, 0.6, 0, a * 0.2);
    }
  }
  clear() { for (const b of this.list) b.life = 0; }
}
