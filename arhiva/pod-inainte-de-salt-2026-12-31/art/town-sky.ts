/** What the sky of the bridge is made of, in one place for town.ts: the dome (sky-dome.ts), the clouds (sky-clouds.ts), what falls (water.ts); here the light round lamps and the embers in the wind. */
import { AdditiveBlending, BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import { dice } from '../../solar/art/arena-sky.ts';
import type { TownUniforms } from './town-look.ts';
export { makeDome } from './sky-dome.ts';
export { farClouds, NearClouds } from './sky-clouds.ts';
export { fallHerd } from './water.ts';

/** Soft light round a lamp, a sun, a golden fall: the only bloom there is. */
export class Halos {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; private n = 0;
  constructor(s: TownUniforms, private readonly most: number) {
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); this.at = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage); this.how = new InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('how', this.how);
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...s.u }, transparent: true, depthWrite: false, toneMapped: false, blending: AdditiveBlending,
      vertexShader: 'attribute vec4 at; attribute vec2 how; varying vec2 vP, vH; void main() { vP = position.xy; vH = how; vec4 m = viewMatrix * vec4(at.xyz, 1.); vH.x *= smoothstep(1.5, 5., -m.z) * mix(1., .35, smoothstep(30., 110., -m.z)); m.xy += position.xy * at.w; m.xyz *= 1. + mix(.5, -min(.3 * max(1., -m.z), at.w * .5), how.y) / max(1., -m.z); /* blue: behind the lamp */ gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 vP, vH; void main() { float r = length(vP); if (r > 1.) discard; float k = 1. - r, ray = max(0., 1. - abs(vP.x) * 16. * (.3 + r)) * k + max(0., 1. - abs(vP.y) * 16. * (.3 + r)) * k; vec3 c = mix(vec3(.10, .62, 1.), vec3(1., .56, .18), vH.y); /* clear round the holder: the light begins outside of it and never lies as haze over the bronze */ float out_ = mix(smoothstep(.36, .60, r) * k * k * .62, k * k * k * .7, vH.y); gl_FragColor = vec4(c * vH.x * (out_ + ray * ray * .10 * smoothstep(.3, .6, r) * (1. - vH.y)), 1.);\n#include <colorspace_fragment>\n}' }));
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
