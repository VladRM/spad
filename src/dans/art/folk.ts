/** The townsfolk: little robots who creep out along the walls as the beetle gives way, and dance when the bridge is free. One mesh, one draw call; arms, legs and heads move on the graphics card, to the beat. */
import { BufferAttribute, Color, InstancedBufferAttribute, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';
import { srgb } from '../../comun/load.ts';
import { air, Mason, PLACE } from './look.ts';
const COATS = ['#5f9be0', '#e58bb0', '#e8c14a', '#74b86a', '#e08a52', '#9a7be0'].map(srgb);
export class Folk {
  readonly mesh: InstancedMesh; private readonly u = { uBeat: { value: 0 }, uJoy: { value: 0 } }; private readonly o = new Object3D(); private readonly at: { x: number; z: number; s: number; k: number }[] = []; private joy = 0;
  constructor() {
    const M = new Mason(), cream = srgb('#efe2cc'), dark = srgb('#2a2634'), coat = new Color(0, 1, 0), limb: number[] = []; let was = 0; const mark = (id: number) => { const n = (M as unknown as { p: number[] }).p.length / 3; while (was < n) { limb.push(id); was++; } }; // 0 body, 1 head, 2/3 arms, 4/5 legs
    M.block(0, 0.62, 0, 0.5, 0.46, 0.38, 0.09, coat, 0.82); M.block(0, 0.42, 0, 0.36, 0.12, 0.3, 0.03, dark); mark(0);
    M.block(0, 1.14, 0, 0.66, 0.54, 0.54, 0.12, cream); M.block(0, 1.13, 0.25, 0.5, 0.36, 0.09, 0.05, dark); M.block(0, 1.42, -0.02, 0.6, 0.16, 0.52, 0.07, coat, 0.75); mark(1); const eye = srgb('#8FF4FF').multiplyScalar(4); for (const e of [-1, 1]) for (const s of [-1, 1]) M.bar(e * 0.12 + s * 0.055, 1.1, 0.305, e * 0.12, 1.165, 0.305, 0.018, eye, 4); mark(1);
    for (const e of [-1, 1]) { M.block(e * 0.36, 0.62, 0, 0.13, 0.3, 0.13, 0.03, dark); M.block(e * 0.36, 0.44, 0, 0.19, 0.2, 0.19, 0.05, cream); mark(e < 0 ? 2 : 3); } for (const e of [-1, 1]) { M.block(e * 0.13, 0.22, 0, 0.15, 0.3, 0.16, 0.03, cream); M.block(e * 0.13, 0.06, 0.04, 0.19, 0.12, 0.28, 0.04, dark); mark(e < 0 ? 4 : 5); }
    const g = M.build(); g.setAttribute('limb', new BufferAttribute(new Float32Array(limb), 1)); const n = 12, coats = new Float32Array(n * 3), own = new Float32Array(n); for (let i = 0; i < n; i++) { COATS[i % 6].toArray(coats, i * 3); own[i] = i; const e = i % 2 ? 1 : -1; this.at.push({ x: e * (PLACE.wide - 0.55 - 0.25 * (i % 3)), z: 1.6 - Math.floor(i / 2) * 2.35 - (i % 2) * 0.7, s: 0.92 + 0.07 * (i % 4), k: 0 }); }
    g.setAttribute('coat', new InstancedBufferAttribute(coats, 3)); g.setAttribute('own', new InstancedBufferAttribute(own, 1));
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u, { uHush: air.hush }); s.vertexShader = `attribute float limb, own; attribute vec3 coat; uniform float uBeat, uJoy;
      vec3 turnX(vec3 p, vec3 c, float a) { p -= c; float s = sin(a), k = cos(a); return c + vec3(p.x, p.y * k - p.z * s, p.y * s + p.z * k); } vec3 turnZ(vec3 p, vec3 c, float a) { p -= c; float s = sin(a), k = cos(a); return c + vec3(p.x * k - p.y * s, p.x * s + p.y * k, p.z); }
      vec3 dance(vec3 p, bool at) { vec3 o = at ? vec3(1.) : vec3(0.); float b = uBeat * 3.14159, e = mod(own, 2.) < .5 ? 1. : -1., q = sin(b + own * .2) * e, f = abs(sin(b + own * .15)); if (limb > 1.5 && limb < 3.5) { float s = limb < 2.5 ? -1. : 1.; p = turnZ(p, vec3(s * .34, .78, 0.) * o, s * (.3 + uJoy * (2.2 + .4 * q * s))); } else if (limb > 3.5) { float s = limb < 4.5 ? -1. : 1.; p = turnX(p, vec3(0., .38, 0.) * o, uJoy * .7 * max(0., q * s) * -1.); } else if (limb > .5) p = turnZ(p, vec3(0., .85, 0.) * o, .14 * q); return p; }\n` + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nif (color.g > .9 && color.r < .1) vColor.rgb = coat;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = dance(vec3(normal), false);').replace('#include <begin_vertex>', 'vec3 transformed = dance(vec3(position), true); transformed.y += uJoy * .16 * abs(sin(uBeat * 3.14159 + own * .15));');
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vColor.b > 2.) totalEmissiveRadiance += vec3(.3, .9, 1.);'); }; m.customProgramCacheKey = () => 'dans-folk';
    this.mesh = new InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true;
  }
  /** `out` 0..1: how many dare to come; `joy`: they dance; z of the hero. */
  update(beat: number, out: number, joy: number, z: number, dt: number) {
    this.joy += (joy - this.joy) * (1 - Math.exp(-4 * dt)); this.u.uJoy.value = this.joy; this.u.uBeat.value = beat; let any = false;
    this.at.forEach((p, i) => { const on = out * this.at.length > i ? 1 : 0; p.k += (on - p.k) * (1 - Math.exp(-3.5 * dt)); any ||= p.k > 0.02; const hop = Math.abs(Math.sin(p.k * Math.PI * 2)) * 0.35 * (1 - p.k); this.o.position.set(p.x + Math.sign(p.x) * (1 - p.k) * 1.5, p.k < 0.02 ? -9 : hop - (1 - p.k) * 0.8, z + p.z); this.o.rotation.y = Math.atan2(-p.x, 4.2); this.o.scale.setScalar(p.s); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); }); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = any;
  }
  reset() { for (const p of this.at) p.k = 0; this.joy = 0; }
}
