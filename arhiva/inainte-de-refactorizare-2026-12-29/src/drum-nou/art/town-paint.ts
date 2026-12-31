/**
 * How the town is painted. Everything but the road uses one shader with light of its own; the light of lamps and windows comes from two strips of texture along the road:
 *   uLamps  512 points on 128 units, r / g = lamps at x < 0 / x > 0, sharp: what a wet road reflects
 *   uGlow   128 points on 128 units, r / g = light a lamp throws round itself, b / a = how far the windows of a side have woken up (0..1, over time)
 * so a thousand windows and stones cost nothing but a look into them. Kinds of surface (blender/drum_town.py): see KIND.
 */
import { BufferAttribute, BufferGeometry, CanvasTexture, DataTexture, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, RepeatWrapping, RGBAFormat, type IUniform, type Material, type Mesh, type Object3D } from 'three';
import { clamp01, type Model } from '../../joc/art/load.ts';

export const LONG = 128, SHARP = 512;
export type Uniforms = Record<string, IUniform>;
export const OUT = '\n#include <colorspace_fragment>\n';
export const hash = (n: number) => { const x = Math.sin(n * 91.345 + 47.853) * 47453.5453; return x - Math.floor(x); };
const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;

/** Tileable: r broad, g fine, b patches. */
export function noiseTexture() {
  const N = 256, out = new Uint8Array(N * N * 4).fill(255);
  for (const [seed, w0, oct, at] of [[11, 4, 5, 0], [23, 20, 3, 1], [37, 4, 3, 2]]) {
    const r = new Float32Array(N * N); let amp = 1, sum = 0;
    for (let o = 0; o < oct; o++, amp *= 0.5) {
      const w = w0 << o, g = Float32Array.from({ length: w * w }, dice(seed + o * 17)); sum += amp;
      for (let y = 0; y < N; y++) { const fy = y / N * w, y0 = fy | 0, b = fy - y0, v = b * b * (3 - 2 * b), a0 = y0 * w, a1 = (y0 + 1) % w * w; for (let x = 0; x < N; x++) { const fx = x / N * w, x0 = fx | 0, a = fx - x0, u = a * a * (3 - 2 * a), x1 = (x0 + 1) % w; r[y * N + x] += amp * ((g[a0 + x0] * (1 - u) + g[a0 + x1] * u) * (1 - v) + (g[a1 + x0] * (1 - u) + g[a1 + x1] * u) * v); } }
    }
    for (let i = 0; i < N * N; i++) out[i * 4 + at] = clamp01((r[i] / sum - 0.5) * 1.7 + 0.5) * 255;
  }
  const t = new DataTexture(out, N, N, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** One strip of light along the road; the code writes into `data`. */
export function strip(n: number, mips: boolean) {
  const t = new DataTexture(new Uint8Array(n * 4), n, 1, RGBAFormat); t.wrapS = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = mips; t.needsUpdate = true; return t;
}
export const blank = () => { const e = document.createElement('canvas'); e.width = e.height = 4; return new CanvasTexture(e); };

const KIND: Record<string, number> = { paint: 0, metal: 1, gloss: 2, glow: 3, joint: 4, wall: 5, cloth: 6, glass: 7, wood: 8, brick: 9, leaf: 10 };
/** Everything of a node in one geometry. Windows and lamps get, instead of a colour, their place on the pane (r, g = 0..1) and their number (b). `plain`: glow keeps its colour (models of the guards' arena).
 *  Baked for the paint (town-coat.ts): uvw = place on the face in metres; spill = nearness of a window. */
export function melt(m: Model, name: string, plain = false) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], kind: number[] = [], uvw: number[] = [], panes: number[][] = [];
  m.part(name).traverse((o: Object3D) => {
    const e = o as Mesh; if (!e.isMesh) return; const g = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry, k = KIND[(e.material as Material).name] ?? 0, a = g.attributes, first = pos.length / 3, n = a.position.count;
    for (let i = 0; i < n; i++) { pos.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); nor.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); col.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)); kind.push(k); uvw.push(0, 0); }
    if (!plain && (k === 3 || k === 7)) {
      // one pane = one number: its box, and from it the place of every point
      const box = new Map<number, number[]>(), num = (i: number) => Math.round(a.color.getX(i) * 32);
      for (let i = 0; i < n; i++) { const b = box.get(num(i)) ?? [9e9, -9e9, 9e9, -9e9, 9e9, -9e9]; for (let c = 0; c < 3; c++) { const q = pos[(first + i) * 3 + c]; b[c * 2] = Math.min(b[c * 2], q); b[c * 2 + 1] = Math.max(b[c * 2 + 1], q); } box.set(num(i), b); }
      for (let i = 0; i < n; i++) { const b = box.get(num(i))!, j = (first + i) * 3, c = b[1] - b[0] >= b[5] - b[4] ? 0 : 2; col[j] = (pos[j + c] - b[c * 2]) / Math.max(0.01, b[c * 2 + 1] - b[c * 2]); col[j + 1] = (pos[j + 1] - b[2]) / Math.max(0.01, b[3] - b[2]); col[j + 2] = num(i); uvw[(first + i) * 2] = Math.hypot(b[1] - b[0], b[5] - b[4]); uvw[(first + i) * 2 + 1] = b[3] - b[2]; }
      if (k === 3) for (const b of box.values()) panes.push([(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2, Math.max(Math.hypot(b[1] - b[0], b[5] - b[4]), b[3] - b[2]) / 2]);
      return;
    }
    // wood: which way a beam runs; pieces that hang together have one grain
    const run = k === 8 ? grain(pos, first, n) : null;
    for (let i = 0; i < n; i += 3) {
      const j = (first + i) * 3, ax = pos[j + 3] - pos[j], ay = pos[j + 4] - pos[j + 1], az = pos[j + 5] - pos[j + 2], bx = pos[j + 6] - pos[j], by = pos[j + 7] - pos[j + 1], bz = pos[j + 8] - pos[j + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      // walls have settled: near angles count as the same, or the courses would jump from triangle to triangle
      const turn = Math.round(Math.atan2(nx, nz) / 0.10472) * 0.10472, tx = Math.cos(turn), tz = -Math.sin(turn), flat = Math.abs(ny) > 0.93, steep = k === 2 ? 1 / Math.max(0.35, Math.sqrt(1 - ny * ny)) : 1;
      for (let c = 0; c < 3; c++) {
        const at = j + c * 3, x = pos[at], y = pos[at + 1], z = pos[at + 2], o = (first + i + c) * 2;
        if (run) { const L = run[i + c]; uvw[o] = pos[at + L]; uvw[o + 1] = L === 0 ? (Math.abs(ny) > 0.7 ? z : y) : L === 1 ? (Math.abs(nx) > 0.7 ? z : x) : Math.abs(ny) > 0.7 ? x : y; } else if (flat) { uvw[o] = x; uvw[o + 1] = z; } else { uvw[o] = x * tx + z * tz; uvw[o + 1] = y * steep; }
      }
    }
  });
  const spill = new Float32Array(kind.length); if (panes.length) for (let i = 0; i < spill.length; i++) { if (kind[i] === 3) continue; let s = 0; for (const p of panes) { const d = Math.max(0, Math.hypot(pos[i * 3] - p[0], pos[i * 3 + 1] - p[1], pos[i * 3 + 2] - p[2]) - p[3] * 0.8); s += Math.exp(-d * d * 3.2) * Math.min(1, p[3] / 0.45); } spill[i] = Math.min(1, s); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('kind', new BufferAttribute(new Float32Array(kind), 1)); g.setAttribute('uvw', new BufferAttribute(new Float32Array(uvw), 2)); g.setAttribute('spill', new BufferAttribute(spill, 1)); g.computeBoundingSphere(); return g;
}
/** For every point the longest axis (0 x, 1 y, 2 z) of the piece it belongs to. */
function grain(pos: number[], first: number, n: number) {
  const up = Int32Array.from({ length: n }, (_, i) => i), root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map<string, number>(), box = new Map<number, number[]>();
  for (let i = 0; i < n; i++) { const j = (first + i) * 3, key = `${pos[j].toFixed(3)} ${pos[j + 1].toFixed(3)} ${pos[j + 2].toFixed(3)}`, o = seen.get(key); if (o === undefined) seen.set(key, i); else up[root(i)] = root(o); if (i % 3) up[root(i)] = root(i - (i % 3)); }
  for (let i = 0; i < n; i++) { const r = root(i), b = box.get(r) ?? [9e9, -9e9, 9e9, -9e9, 9e9, -9e9]; for (let c = 0; c < 3; c++) { const v = pos[(first + i) * 3 + c]; b[c * 2] = Math.min(b[c * 2], v); b[c * 2 + 1] = Math.max(b[c * 2 + 1], v); } box.set(r, b); }
  return Uint8Array.from({ length: n }, (_, i) => { const b = box.get(root(i))!, x = b[1] - b[0], y = b[3] - b[2], z = b[5] - b[4]; return x >= y && x >= z ? 0 : y >= z ? 1 : 2; });
}

/** Many of one model. `who`: x = its number 0..1, y = roof, z = wall, w = lamp: its light; house: 1 in the second row. */
export class Herd {
  readonly mesh: InstancedMesh; private readonly who: InstancedBufferAttribute; n = 0;
  constructor(g: BufferGeometry, m: Material, most: number) {
    const own = new BufferGeometry(); for (const k in g.attributes) own.setAttribute(k, g.attributes[k]); this.who = new InstancedBufferAttribute(new Float32Array(most * 4), 4); own.setAttribute('who', this.who);
    this.mesh = new InstancedMesh(own, m, most); this.mesh.frustumCulled = this.mesh.castShadow = this.mesh.receiveShadow = false; this.mesh.setMatrixAt(0, new Matrix4().makeScale(0, 0, 0)); this.mesh.count = 1;
  }
  begin() { this.n = 0; }
  add(m: Matrix4, x = 0, y = 0, z = 0, w = 0) { if (this.n >= this.who.count) return; this.mesh.setMatrixAt(this.n, m); this.who.setXYZW(this.n++, x, y, z, w); }
  /** `keep`: show it even when empty (once, so that nothing has to be made ready later). */
  end(keep = false) { if (keep && !this.n) this.add(NOTHING); this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.who.needsUpdate = true; }
}
const NOTHING = new Matrix4().makeScale(0, 0, 0);

/** Air and light, for every shader of the town. uFog: near, far. calm(): low evening mist at the far end of the street, round the point where the road vanishes: lamps, washing and windows sink into one quiet dusk there, a stage for whoever comes. v = from the eye to the place; the houses at the sides and everything near stay as they are. */
export const AIR = `
  uniform vec3 uHaze, uSun; uniform vec2 uFog; uniform float uDawn, uCalm;
  vec3 air(vec3 e) { float f = max(0., e.z); f *= f; f *= f; return uHaze * (.94 + .12 * f) + uSun * f * f * (.02 + .16 * uDawn); }
  /* planes: what stands forty metres away already lies in the evening, at the end everything is air; mist(): thicker near the ground */
  float fog(float d) { return max(smoothstep(46., uFog.y, d), .74 * (1. - exp(-max(0., d - uFog.x) / 36.))); }
  float mist(float d, float y) { float f = fog(d); return f + (1. - f) * .34 * (16. / uFog.x) * exp(-max(0., y) * .42) * smoothstep(14., 52., d); }
  vec3 calm(vec3 c, vec3 v) { float d = length(v), z = max(v.z, .01), a = v.x / z, h = v.y / z + .012 * sin(a * 31.) + .007 * sin(a * 67. + 2.); float k = uCalm * smoothstep(19., 33., d) * step(.01, v.z) * (1. - smoothstep(.13, .30, abs(a))) * (1. - smoothstep(.03, .17, h)); return mix(c, uHaze * mix(.50, .82, smoothstep(-.03, .12, h)), k * .94); }`;
export const LAMPS = `
  uniform sampler2D uLamps, uGlow, uNoise;
  const vec3 BLUE = vec3(.46, .90, 1.), WARM = vec3(1., .70, .46);
  vec4 glowAt(float z) { vec4 g = texture2D(uGlow, vec2(z / ${LONG}., .5)); return vec4(g.rg * 2., g.ba); }
  float h1(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }`;

export { paint, type Coat } from './town-coat.ts';
