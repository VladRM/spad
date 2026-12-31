/**
 * The last word on light and colour (after src/drum-nou/view/grade.ts, whose curve GRADE it shares). The mood of each stretch lies in art/town-look.ts; here is what depends on who is in the picture:
 *   coat     the hero's own ivory, that keeps its shading in the low sun instead of burning, with a cyan edge on the side of the blade
 *   update   what the polished floor and the stones know: contact shadows under hero, living things, stones and guards; the lights in the arms of the pups; the blade; everything that burns (blaze, curtain of a puff, dragon, burning sword)
 *   corners  one quad that darkens the corners; warmer in the storm
 */
import { Color, CustomBlending, DstColorFactor, Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4, ZeroFactor, type Material, type MeshStandardMaterial, type Object3D, type Scene } from 'three';
import { srgb } from '../../comun/load.ts';
import { clamp, damp } from '../../comun/fx/glsl.ts';
import { feel } from '../art/town-look.ts';
import type { FlyerRig, RoadHeroRig } from '../look.ts';
import type { RoadView } from '../types.ts';
export { GRADE } from '../../drum-nou/view/grade.ts';

const FIRE = srgb('#FF8A2A'), P = new Vector3();
const live = (o: { state: string }) => o.state !== 'cut' && o.state !== 'hit';

export class Grade {
  private readonly edge = { value: new Vector3(0.62, 0.52, 0.62) }; private fire: Vector4[] | null = null; private fireC: Color[] | null = null; private burn = 0; private t = 0;
  readonly corners = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { edge: this.edge },
    transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: ZeroFactor, toneMapped: false, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform vec3 edge; varying vec2 q; void main() { vec2 p = q * vec2(.86, .80) + vec2(0., .06); float r = dot(p, p), k = smoothstep(.5, 1.6, r); gl_FragColor = vec4(mix(vec3(1.), edge, k), 1.); }',
  }));
  constructor(scene: Scene) { this.corners.frustumCulled = false; this.corners.renderOrder = 1000; scene.add(this.corners); }
  /** Finds the burning lights of the town. */
  take(town: Object3D) { this.fire = this.fireC = null; town.traverse((o) => { const m = (o as Mesh).material as ShaderMaterial | undefined; if (!this.fire && m?.isShaderMaterial && m.uniforms.uFire && m.uniforms.uFireC) { this.fire = m.uniforms.uFire.value; this.fireC = m.uniforms.uFireC.value; } }); }
  /** The other games share his materials, so he gets copies. */
  coat(hero: Object3D) {
    const copies = new Map<Material, MeshStandardMaterial>(), own = (m: Material) => {
      const old = m as MeshStandardMaterial; if (!old.isMeshStandardMaterial || (old.name !== 'paint' && old.name !== 'gloss')) return m; let c = copies.get(m); if (c) return c; c = old.clone(); copies.set(m, c); const first = old.onBeforeCompile;
      c.onBeforeCompile = (s, gl) => { first.call(old, s, gl); s.uniforms.uTip = feel.uTip; s.uniforms.uHilt = feel.uHilt; s.uniforms.uBladeK = feel.uBladeK;
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTip, uHilt; uniform float uBladeK;')
          .replace('#include <opaque_fragment>', `{ float l = dot(outgoingLight, vec3(.3, .55, .15)), hi = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), pale = 1. - smoothstep(.25, .6, (hi - min(outgoingLight.r, min(outgoingLight.g, outgoingLight.b))) / max(hi, .001)); outgoingLight *= mix(vec3(1.), vec3(1., .93, .81) / (1. + .42 * l), pale);
            vec3 L = (viewMatrix * vec4(mix(uHilt, uTip, .5), 1.)).xyz + vViewPosition; float far_ = length(L), edge = 1. - max(0., dot(normal, normalize(vViewPosition))); outgoingLight += vec3(.10, .72, 1.) * uBladeK * edge * edge * smoothstep(-.1, .7, dot(normal, L / far_)) * 1.5 / (1. + far_ * far_ * .7); }\n#include <opaque_fragment>`); };
      c.customProgramCacheKey = () => `pod-hero-${old.name}`; return c; };
    hero.traverse((o) => { const x = o as Mesh; if (x.isMesh) x.material = Array.isArray(x.material) ? x.material.map(own) : own(x.material); });
  }
  reset() { for (const o of feel.uOrb.value) o.w = 0; for (const f of feel.uFeet.value) f.w = 0; for (const c of this.fireC ?? []) c.setRGB(0, 0, 0); this.burn = 0; }
  /** After the town, before the picture. sword: strength of the blade's light (fx). */
  update(v: RoadView, hero: RoadHeroRig, flyer: FlyerRig, sword: number, dt: number) {
    const h = v.hero, orbs = feel.uOrb.value, feet = feel.uFeet.value, run = v.at === 'run'; this.t += dt; const flick = 0.9 + 0.1 * Math.sin(this.t * 23) * Math.sin(this.t * 17 + 1), storm = v.part === 2 ? 1 : 0, e = this.edge.value; e.x = damp(e.x, 0.62 + 0.04 * storm, 1, dt); e.y = damp(e.y, 0.52 - 0.08 * storm, 1, dt); e.z = damp(e.z, 0.62 - 0.08 * storm, 1, dt);
    let k = 0; for (const o of v.things) { if (k >= orbs.length || !live(o) || o.z - h.z > 34 || o.z < h.z - 3) continue; if (o.kind === 'pup') orbs[k++].set(o.x, o.y - 0.25, o.z - 0.35, 0.8 * clamp(o.k * 5)); else if (o.kind === 'puff') orbs[k++].set(o.x, o.y, o.z - 0.5, 1); }
    const dragon = flyer.root.visible && run; if (dragon && k < orbs.length) { flyer.point('lantern', P); if (Math.abs(P.z - h.z) < 34 && Math.abs(P.x) < 5) orbs[k++].set(P.x, P.y, P.z, 0.9); } for (; k < orbs.length; k++) orbs[k].w = 0;
    feel.uHilt.value.copy(hero.hilt); feel.uTip.value.copy(hero.tip); feel.uBladeK.value = clamp(0.55 + 0.45 * sword, 0, 1.6);
    // contact shadows: he, then what comes, the nearest first as the rules list them
    let f = 0; const air = 1 / (1 + 1.6 * h.y), x = hero.root.position.x; feet[f++].set(x, h.z, 0.78 + 0.25 * h.y, 0.55 * air); feet[f++].set(x, h.z, 0.38 + 0.2 * h.y, 0.75 * air);
    for (const g of v.recruits) if (f < feet.length && g.act !== 'enter' && g.act !== 'beaten') feet[f++].set(g.x, g.z, 0.85, 0.6);
    if (dragon && f < feet.length) { flyer.point('body', P); if (Math.abs(P.x) < 4) feet[f++].set(P.x, P.z, 1.5 + 0.25 * P.y, 0.6 / (1 + 0.35 * Math.max(0, P.y - 1))); }
    for (const o of v.things) { if (f >= feet.length || !live(o) || o.z < h.z - 3 || o.z > h.z + 38) continue; const low = 1 / (1 + 0.8 * Math.max(0, o.y - 1.6)); if (o.kind === 'pup') feet[f++].set(o.x, o.z, 0.48, 0.62); else if (o.kind === 'puff') feet[f++].set(o.x, o.z, 0.95, 0.62); else if (o.kind === 'wheel') feet[f++].set(o.x, o.z, o.places.length > 1 ? 1.7 : 1, 0.6 * low); else if (o.kind === 'trolley') feet[f++].set(o.x, o.z, 1.05, 0.62 * low); }
    for (; f < feet.length; f++) feet[f].w = 0;
    // fire
    const at = this.fire, c = this.fireC; if (!at || !c) return; let n = 0; const flame = (px: number, py: number, pz: number, reach: number, power: number) => { if (n < at.length && power > 0.01) { at[n].set(px, py, pz, reach); c[n++].copy(FIRE).multiplyScalar(power * flick); } };
    for (const o of v.things) if (live(o) && o.z > h.z - 6 && o.z < h.z + 45) { if (o.kind === 'blaze') flame(0, 1.1, o.z, 4.6, 2.4 * clamp(o.k * 6)); else if (o.kind === 'puff') flame(o.x, 1.2, o.z - 0.8, 3, 1.1 * clamp(o.k * 4)); }
    if (dragon) { flyer.point('head', P); if (P.z > h.z - 4 && P.z < h.z + 40) flame(P.x, P.y, P.z, 4.5, 0.7); }
    this.burn = damp(this.burn, h.fire > 0 ? 0.5 + 0.5 * h.fire : 0, 10, dt); flame(hero.tip.x, Math.max(0.3, hero.tip.y), hero.tip.z, 2.6, 1.6 * this.burn); for (; n < at.length; n++) c[n].setRGB(0, 0, 0);
  }
}
