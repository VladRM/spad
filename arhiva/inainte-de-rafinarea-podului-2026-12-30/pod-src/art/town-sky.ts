/** Dome, clouds, falling gold and water of the platform (src/solar/art/arena-sky.ts) for someone who runs hundreds of units: the far clouds go with him, the near ones pass by. Also light round lamps, and embers in the wind. */
import { AdditiveBlending, BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, ShaderMaterial, type BufferGeometry } from 'three';
import { Herd } from '../../drum-nou/art/town-paint.ts';
import { dice, makeFalls, makePuffs, type Puff } from '../../solar/art/arena-sky.ts';
import type { TownUniforms } from './town-look.ts';
export { makeDome } from '../../solar/art/arena-sky.ts';

/** The place of a cloud in the shader of the platform: on a ring round its middle. */
const PLACE = 'vec3(sin(a) * at.z, at.y + .3 * sin(uT * .2 + size.w), cos(a) * at.z)';
const moved = (m: Mesh, place: string) => { const s = m.material as ShaderMaterial; if (!s.vertexShader.includes(PLACE)) throw new Error('pod town: the clouds of the platform have changed'); s.vertexShader = s.vertexShader.replace('uniform float uT;', 'uniform float uT; uniform vec3 uHero;').replace(PLACE, place); return m; };
/** Banks at the horizon, all round. */
export function farClouds(s: TownUniforms) {
  const r = dice(23), puffs: Puff[] = []; for (const [far, n, y, w] of [[200, 26, 0, 74], [150, 22, -7, 54]]) for (let i = 0; i < n; i++) { const a = (i + 0.15 + 0.7 * r()) / n * 2 * Math.PI, ahead = Math.max(0, Math.cos(a)) ** 5; puffs.push({ a, r: far * (0.94 + 0.12 * r()), y: y + (r() - 0.5) * 0.12 * w - 0.05 * far * ahead, w: w * (0.75 + 0.6 * r()), h: w * (0.34 + 0.16 * r()) * (1 - 0.45 * ahead), v: 0.1 + 0.15 * r() }); }
  for (const [a, far, y, w, h] of [[52, 180, 14, 90, 52], [66, 186, 8, 70, 40], [306, 182, 10, 84, 44], [214, 186, 8, 90, 44], [150, 186, 12, 84, 46]]) puffs.push({ a: a * Math.PI / 180, r: far, y, w, h, v: 0.04 });
  return moved(makePuffs(s as never, puffs), 'vec3(sin(a) * at.z, at.y + .3 * sin(uT * .2 + size.w), cos(a) * at.z + uHero.z)');
}
/** Clouds he runs past, under and beside the bridge: `N` of them on LEN units, laid anew when one is behind. */
const LEN = 190, BEHIND = 34;
export class NearClouds {
  readonly mesh: Mesh; private readonly list: { x: number; y: number; z: number; v: number }[] = []; private readonly at: InstancedBufferAttribute; private was = NaN;
  constructor(s: TownUniforms) {
    const r = dice(91), N = 46, puffs: Puff[] = []; for (let i = 0; i < N; i++) { const side = i % 2 ? 1 : -1, near = i % 3 === 0, w = near ? 15 + 8 * r() : 24 + 18 * r(); this.list.push({ x: side * (near ? 11 + 7 * r() : 24 + 44 * r()), y: near ? -7.4 - 1.6 * r() : -8.5 + 2.5 * r(), z: (i + 0.8 * r()) / N * LEN, v: 0 }); puffs.push({ a: 0, r: 1000 - i, y: 0, w, h: w * (0.32 + 0.14 * r()), v: 0 }); }
    this.mesh = moved(makePuffs(s as never, puffs), 'vec3(at.x, at.y + .3 * sin(uT * .2 + size.w), at.z)'); const m = this.mesh.material as ShaderMaterial; m.vertexShader = m.vertexShader.replace('position.y * size.y', `(position.y + .5 * smoothstep(120., ${LEN - BEHIND}., at.z - uHero.z)) * size.y * smoothstep(${LEN - BEHIND}., 120., at.z - uHero.z)`);
    this.at = this.mesh.geometry.attributes.at as InstancedBufferAttribute; this.at.setUsage(DynamicDrawUsage);
  }
  /** From far to near: a ring that turns, so the order is the same but for its beginning. The size belongs to the slot, which wanders with it. */
  update(z: number) {
    const N = this.list.length, from = z - BEHIND, turn = Math.floor(from / LEN * N); if (turn === this.was) return; this.was = turn; const size = this.mesh.geometry.attributes.size as InstancedBufferAttribute;
    if (!this.sizes) this.sizes = Float32Array.from(size.array); for (let i = 0; i < N; i++) { const n = turn + N - 1 - i, k = ((n % N) + N) % N, p = this.list[k]; this.at.setXYZW(i, p.x, p.y, p.z + Math.floor(n / N) * LEN, 0); size.setXYZW(i, this.sizes[k * 4], this.sizes[k * 4 + 1], this.sizes[k * 4 + 2], this.sizes[k * 4 + 3]); } this.at.needsUpdate = size.needsUpdate = true;
  }
  private sizes: Float32Array | null = null;
}

/** One fall for all: who = width, depth, 1 for gold. Local axes as on the platform: x across, z out, y down from the lip. */
export function fallHerd(s: TownUniforms, most: number) {
  const one = makeFalls(s as never, [{ at: new Matrix4(), w: 1, back: 1.6, out: 0.8, deep: 10, gold: false }]), m = one.material as ShaderMaterial, g = one.geometry.toNonIndexed() as BufferGeometry; g.computeBoundingSphere();
  m.vertexShader = 'attribute vec4 edge, who; varying vec4 vE; varying vec3 vW; void main() { float low = max(0., -.9 - position.y), k = (who.y - .9) / 9.1; vE = vec4(edge.x, edge.y + low * (k - 1.), who.z, who.x); vec4 w = modelMatrix * instanceMatrix * vec4(position.x * who.x, position.y - low * (k - 1.), position.z, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const h = new Herd(g, m, most); h.mesh.renderOrder = 1; return h;
}

/** Soft light round a lamp, a sun, a golden fall: the only bloom there is. */
export class Halos {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; private n = 0;
  constructor(s: TownUniforms, private readonly most: number) {
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); this.at = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage); this.how = new InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('how', this.how);
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...s.u }, transparent: true, depthWrite: false, toneMapped: false, blending: AdditiveBlending,
      vertexShader: 'attribute vec4 at; attribute vec2 how; varying vec2 vP, vH; void main() { vP = position.xy; vH = how; vec4 m = viewMatrix * vec4(at.xyz, 1.); vH.x *= smoothstep(1.5, 5., -m.z) * mix(1., .35, smoothstep(30., 110., -m.z)); m.xy += position.xy * at.w; m.xyz *= 1. - min(.3, at.w * .5 / max(1., -m.z)); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 vP, vH; void main() { float r = length(vP); if (r > 1.) discard; float k = 1. - r, ray = max(0., 1. - abs(vP.x) * 16. * (.3 + r)) * k + max(0., 1. - abs(vP.y) * 16. * (.3 + r)) * k; vec3 c = mix(vec3(.24, .78, 1.), vec3(1., .56, .18), vH.y); gl_FragColor = vec4(c * vH.x * (k * k * k * .7 * mix(.35, 1., smoothstep(.06, .4, r)) + ray * ray * .16 * (1. - vH.y)), 1.);\n#include <colorspace_fragment>\n}' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  begin() { this.n = 0; }
  /** warm: 0 light blue, 1 amber */
  add(x: number, y: number, z: number, size: number, k: number, warm: number) { if (this.n >= this.most || k < 0.01) return; this.at.setXYZW(this.n, x, y, z, size); this.how.setXY(this.n++, k, warm); }
  end() { if (!this.n) this.how.setXY(0, 0, 0); (this.mesh.geometry as InstancedBufferGeometry).instanceCount = Math.max(1, this.n); this.at.needsUpdate = this.how.needsUpdate = true; }
}

/** Embers in a box that goes with him while they stay in the world, so they fly past. */
export function makeEmbers(s: TownUniforms) {
  const g = new InstancedBufferGeometry(), N = 190; g.instanceCount = N; g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, dice(41)), 4));
  const m = new Mesh(g, new ShaderMaterial({ uniforms: { ...s.u }, transparent: true, depthWrite: false, toneMapped: false, blending: AdditiveBlending,
    vertexShader: `attribute vec4 seed; uniform float uT, uEmbers; uniform vec3 uHero; varying vec2 vP; varying float vA;
      void main() { vP = position.xy; if (seed.x > uEmbers) { gl_Position = vec4(0., 0., 9., 1.); return; } float k = fract(uT / (5. + 5. * seed.x) + seed.y), z = mod(seed.z * 46. - uT * (1.5 + 2. * seed.w) - uHero.z, 46.) - 4.; float side = fract(seed.w * 17.3) < .5 ? -1. : 1.;
        vec3 c = vec3(side * (2.6 + 13. * seed.w * seed.w) + .5 * sin(uT * .9 + seed.x * 40.), -1.5 + 10. * k + .3 * sin(uT * 1.7 + seed.y * 30.), uHero.z + z); vec4 m = viewMatrix * vec4(c, 1.); vA = smoothstep(0., .1, k) * smoothstep(1., .6, k) * smoothstep(1.5, 4., -m.z) * smoothstep(42., 30., z) * (.6 + .4 * sin(uT * 7. * seed.w + seed.x * 30.)); m.xy += position.xy * (.020 + .028 * fract(seed.x * 7.)) ; gl_Position = projectionMatrix * m; }`,
    fragmentShader: 'varying vec2 vP; varying float vA; void main() { float k = 1. - length(vP); if (k <= 0.) discard; gl_FragColor = vec4(vec3(1.3, .52, .14) * vA * min(1., k * 2.), 1.);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 7; return m;
}
