/**
 * The last word on light and colour. No second pass: one curve is part of every material, one quad darkens the corners.
 *   GRADE   deep, slightly blue darks, clear lights, a little more colour; for the materials of three.js as its CustomToneMapping (after ACES), for the painted town through stage.ts
 *   Grade   the lights of the town after it has set them (moon, rim, sky), two side lights that swell when he runs past a lit lamp or window, the mood of each part, and what the wet road must know
 */
import { Color, CustomBlending, DirectionalLight, DstColorFactor, HemisphereLight, Matrix4, Mesh, PlaneGeometry, ShaderChunk, ShaderMaterial, Vector3, ZeroFactor, type BufferGeometry, type InstancedMesh, type IUniform, type Material, type MeshStandardMaterial, type Object3D, type Scene, type Vector2 } from 'three';
import { clamp, damp } from '../../act/view/fx/glsl.ts';
import type { RoadHeroRig, ThiefRig } from '../look.ts';
import { kerbBlocks, kerbMaterial } from '../art/town-road.ts';
import { LONG, SHARP } from '../art/town-paint.ts';
import { wet } from '../art/town-wet.ts';
import type { RoadView } from '../types.ts';

/** Linear in, linear out, 0 stays 0. */
export const GRADE = `
#ifndef ROAD_GRADE
#define ROAD_GRADE
  vec3 roadGrade(vec3 c) { c = max(c, vec3(0.)); vec3 p = sqrt(min(c, vec3(1.))); p = mix(p, p * p * (3. - 2. * p), .25); vec3 g = p * p; float l = dot(g, vec3(.30, .55, .15));
    g = mix(vec3(l), g, 1.02 + .08 * smoothstep(.0, .25, l)); g *= mix(vec3(1., .94, 1.06), vec3(1.03, 1., .97), smoothstep(.01, .30, l)); return max(g, vec3(0.)) + max(c - 1., vec3(0.)); }
#endif
`;
/** Only a renderer that asks for CustomToneMapping gets it: none of the other games does. */
const PLAIN = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
if (ShaderChunk.tonemapping_pars_fragment.includes(PLAIN)) ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(PLAIN, `${GRADE}\nvec3 CustomToneMapping( vec3 color ) { return roadGrade( ACESFilmicToneMapping( color ) ); }`);
else if (!ShaderChunk.tonemapping_pars_fragment.includes('roadGrade')) console.warn('drum grade: three has another CustomToneMapping');

/** Air of the three parts: what the colours of the town are multiplied with. Deep violet night; blue mist; the storm that breaks up. */
const MOODS = {
  haze: ['#E6D6FF', '#C6DCFF', '#FFCFB8'], up: ['#F0E4FF', '#E4F2FF', '#A8D2FF'], down: ['#FFFFFF', '#FFFFFF', '#B0CCFF'], key: ['#E8E6FF', '#D4EAFF', '#FFD0A0'], moon: ['#D3DAFF', '#C2E2FF', '#F0E6F2'], stone: ['#FFFFFF', '#F2FAFF', '#F4F8FF'],
} as const;
const LAMP = new Color('#8FE6FF'), HOME = new Color('#FFB877'), P = new Vector3();
type U = Record<string, IUniform>;

/** A model of a house, drawn many times, and its lower windows: middle x, y, z and half the width. */
interface Front { mesh: InstancedMesh; panes: Float32Array }
const M = new Matrix4(), Q = new Vector3();
const lowPanes = (g: BufferGeometry) => {
  const p = g.attributes.position, k = g.attributes.kind, c = g.attributes.color, box = new Map<number, number[]>(), out: number[] = []; for (let i = 0; i < p.count; i++) { if (Math.round(k.getX(i)) !== 3) continue; const n = Math.round(c.getZ(i)), b = box.get(n) ?? [9e9, -9e9, 9e9, -9e9, 9e9, -9e9]; for (let a = 0; a < 3; a++) { const v = p.getComponent(i, a); b[a * 2] = Math.min(b[a * 2], v); b[a * 2 + 1] = Math.max(b[a * 2 + 1], v); } box.set(n, b); }
  for (const b of box.values()) if ((b[2] + b[3]) / 2 < 4.4 && b[1] - b[0] > b[5] - b[4] && b[3] - b[2] > 0.5) out.push((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2, (b[1] - b[0]) / 2); return new Float32Array(out);
};

export class Grade {
  /** Lights that stand beside the road, screen left and right; level, so that they do not brighten the ground. */
  private readonly beside = [new DirectionalLight('#fff', 0), new DirectionalLight('#fff', 0)] as const; private readonly tint = Object.fromEntries(Object.keys(MOODS).map((k) => [k, new Color('#fff')])) as Record<keyof typeof MOODS, Color>; private readonly goal = new Color();
  private readonly mood = MOODS; private town: U | null = null; private key: DirectionalLight | null = null; private rim: DirectionalLight | null = null; private hemi: HemisphereLight | null = null; private fresh = true; private clear = 0; private readonly fronts: Front[] = []; private laid = -1; private readonly row = new Float32Array(SHARP * 2); private readonly glow = [0, 0]; private readonly warm = [0, 0];
  readonly corners = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: ZeroFactor, toneMapped: false, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec2 q; void main() { vec2 p = q * vec2(.86, .80) + vec2(0., .06); float r = dot(p, p), k = smoothstep(.45, 1.55, r); gl_FragColor = vec4(mix(vec3(1.), vec3(.50, .46, .60), k), 1.); }',
  }));
  constructor(scene: Scene) { this.corners.frustumCulled = false; this.corners.renderOrder = 1000; scene.add(this.corners); for (const l of this.beside) scene.add(l, l.target); }
  /** Finds the lights and the common colours of the town, and gives the kerbs their stone. */
  take(town: Object3D) {
    this.fronts.length = 0; this.laid = -1; town.traverse((o) => { const h = o as InstancedMesh; if (h.isInstancedMesh && (h.material as ShaderMaterial).defines?.HOUSE && h.geometry.attributes.kind) { const panes = lowPanes(h.geometry); if (panes.length) this.fronts.push({ mesh: h, panes }); } const m = (o as Mesh).material as ShaderMaterial | undefined; if (m?.isShaderMaterial && m.defines && 'KERB' in m.defines) { this.town = m.uniforms; (o as Mesh).material = kerbMaterial(m.uniforms); m.dispose(); (o as Mesh).geometry.dispose(); (o as Mesh).geometry = kerbBlocks(); } const l = o as DirectionalLight; if (l.isDirectionalLight) { if (l.castShadow) this.key = l; else this.rim ??= l; } if ((o as HemisphereLight).isHemisphereLight) this.hemi = o as HemisphereLight; }); this.fresh = true;
  }
  /** The hero's own coat (the other games share his materials, so he gets copies): warm ivory that keeps its shading instead of burning white, and a cyan edge on the side of the blade. */
  coat(hero: Object3D) {
    const copies = new Map<Material, MeshStandardMaterial>(), own = (m: Material) => {
      const old = m as MeshStandardMaterial; if (!old.isMeshStandardMaterial || (old.name !== 'paint' && old.name !== 'gloss')) return m; let c = copies.get(m); if (c) return c; c = old.clone(); copies.set(m, c); const first = old.onBeforeCompile;
      c.onBeforeCompile = (s, gl) => { first.call(old, s, gl); s.uniforms.uTip = wet.uTip; s.uniforms.uHilt = wet.uHilt; s.uniforms.uBladeK = wet.uBladeK;
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTip, uHilt; uniform float uBladeK;')
          .replace('#include <opaque_fragment>', `{ float l = dot(outgoingLight, vec3(.3, .55, .15)), hi = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), pale = 1. - smoothstep(.25, .6, (hi - min(outgoingLight.r, min(outgoingLight.g, outgoingLight.b))) / max(hi, .001)); outgoingLight *= mix(vec3(1.), vec3(1., .91, .77) / (1. + .62 * l), pale);
            vec3 L = (viewMatrix * vec4(mix(uHilt, uTip, .5), 1.)).xyz + vViewPosition; float far_ = length(L), edge = 1. - max(0., dot(normal, normalize(vViewPosition))); outgoingLight += vec3(.10, .72, 1.) * uBladeK * edge * edge * smoothstep(-.1, .7, dot(normal, L / far_)) * 1.5 / (1. + far_ * far_ * .7); }\n#include <opaque_fragment>`); };
      c.customProgramCacheKey = () => `drum-hero-${old.name}`; return c; };
    hero.traverse((o) => { const x = o as Mesh; if (x.isMesh) x.material = Array.isArray(x.material) ? x.material.map(own) : own(x.material); });
  }
  /** The strip of the windows, written anew when the street has been laid anew. */
  private windows(z: number) {
    let n = 0; for (const f of this.fronts) n += f.mesh.instanceMatrix.version; if (n === this.laid) return; this.laid = n; const row = this.row.fill(0), step = LONG / SHARP;
    for (const { mesh, panes } of this.fronts) { if (!mesh.visible) continue; const who = mesh.geometry.attributes.who; for (let i = 0; i < mesh.count; i++) { if (who && who.getW(i) > 0.5) continue; mesh.getMatrixAt(i, M); for (let j = 0; j < panes.length; j += 4) {
      Q.set(panes[j], panes[j + 1], panes[j + 2]).applyMatrix4(M); if (Q.z < z - 20 || Q.z > z + 90 || Math.abs(Q.x) > 9.5) continue; const side = Q.x < 0 ? 0 : 1, half = panes[j + 3] * 0.8, low = Q.y < 2.6 ? 1 : 0.55, a = Math.floor((Q.z - half - 0.6) / step), b = Math.ceil((Q.z + half + 0.6) / step);
      for (let s = a; s <= b; s++) { const e = Math.max(0, Math.abs((s + 0.5) * step - Q.z) - half), at = (((s % SHARP) + SHARP) % SHARP) * 2 + side; row[at] = Math.max(row[at], low * Math.exp(-e * e * 9)); } } } }
    const t = wet.uPanes.value, d = t.image.data as Uint8Array; for (let i = 0; i < SHARP; i++) { d[i * 4] = row[i * 2] * 255; d[i * 4 + 1] = row[i * 2 + 1] * 255; } t.needsUpdate = true;
  }
  reset() { this.fresh = true; for (const o of wet.uOrb.value) o.w = 0; for (const f of wet.uFeet.value) f.w = 0; }
  /** After the town, before the picture. sword: strength of the blade's light (fx). */
  update(v: RoadView, hero: RoadHeroRig, thief: ThiefRig, sword: number, dt: number) {
    const u = this.town, h = v.hero, part = v.part, quick = this.fresh || dt <= 0 && this.fresh; this.fresh = false; if (!u) return; const run = v.at === 'run' ? 1 : 0;
    for (const k in this.tint) { const c = this.tint[k as 'haze'], to = this.goal.set(this.mood[k as 'haze'][part]); if (quick) c.copy(to); else { c.r = damp(c.r, to.r, 0.8, dt); c.g = damp(c.g, to.g, 0.8, dt); c.b = damp(c.b, to.b, 0.8, dt); } }
    (u.uHaze.value as Color).multiply(this.tint.haze); (u.uUp.value as Color).multiply(this.tint.up); (u.uKey.value as Color).multiply(this.tint.key); (u.uDown.value as Color).multiply(this.tint.down);
    // the last road lies in clear air: the thief must stand out from it
    const last = part === 2 ? 1 : 0; this.clear = quick ? last : damp(this.clear, last, 0.8, dt); (u.uFog.value as Vector2).set(16 + 14 * this.clear, 90 + 40 * this.clear); wet.uAmber.value = 0.52 * this.clear; wet.uStone.value.set(this.tint.stone.r, this.tint.stone.g, this.tint.stone.b);
    const day = u.uDawn.value as number, share = u.uShare.value as number; if (this.key) { this.key.color.multiply(this.tint.moon); this.key.intensity *= 1.12; } if (this.rim) { this.rim.color.multiply(this.tint.moon); this.rim.intensity *= 1.35; } if (this.hemi) this.hemi.intensity *= 0.80;
    this.windows(h.z); wet.uFront.value = 5.1 + 2.4 * this.clear;
    // lamps and windows beside him
    const at = u.uGlow.value.image.data as Uint8Array, n = at.length / 4;
    for (let s = 0; s < 2; s++) {
      let lamp = 0, home = 0; for (let j = -1; j <= 3; j++) { const i = (((Math.floor(h.z) + j) % n) + n) % n * 4; lamp += at[i + s] / 127 / 5; home += at[i + 2 + s] / 255 / 5; } lamp *= run; home = Math.max(home * run, 0.3 * share);
      this.glow[s] = quick ? lamp : damp(this.glow[s], lamp, 12, dt); this.warm[s] = quick ? home : damp(this.warm[s], home, 6, dt); const l = this.beside[s], x = s ? 1 : -1, a = this.glow[s] * 1.5, b = this.warm[s] * 1.0; l.target.position.set(h.x, 1, h.z); l.position.set(h.x + x * 6, 1.9, h.z - 1.2); l.intensity = (a + b) * (1 - 0.35 * day); l.color.copy(HOME).lerp(LAMP, a / Math.max(0.001, a + b));
    }
    // what the wet stones see
    // bugs that tumble out of the big thief are drawn small and inside him at first (cast/bug.ts), though the rules already have them on the road: light and shadow wait for them (the rules set `thrown` only for heavy things, so: while he is there)
    let boss = false; for (const o of v.things) if (o.kind === 'thief') boss = true; const born = (o: { kind: string; k: number }) => boss && o.kind === 'bug' ? clamp((o.k - 0.25) / 0.35) : 1;
    let k = 0; for (const o of v.things) { if (k >= wet.uOrb.value.length || o.kind === 'thief' || o.state === 'cut' || o.state === 'hit' || o.z - h.z > 34 || o.z < h.z - 3) continue; if (o.kind === 'bug') wet.uOrb.value[k++].set(o.x, o.y - 0.25, o.z - 0.35, 0.8 * born(o)); else if (o.kind === 'spider') wet.uOrb.value[k++].set(o.x, o.y, o.z - 0.5, 1); }
    if (thief.root.visible && run && k < wet.uOrb.value.length) { thief.point('lantern', P); if (Math.abs(P.z - h.z) < 34 && Math.abs(P.x) < 4) wet.uOrb.value[k++].set(P.x, P.y, P.z, 0.9); } for (; k < wet.uOrb.value.length; k++) wet.uOrb.value[k].w = 0;
    wet.uHilt.value.copy(hero.hilt); wet.uTip.value.copy(hero.tip); wet.uBladeK.value = clamp(0.55 + 0.45 * sword, 0, 1.6);
    const feet = wet.uFeet.value; let f = 0; const air = 1 / (1 + 1.6 * h.y), foot = hero.root.position.x; /* where he is drawn: the rules have him back in the middle at once */ feet[f++].set(foot, h.z, 0.72 + 0.25 * h.y, 0.55 * air); feet[f++].set(foot, h.z, 0.36 + 0.2 * h.y, 0.75 * air);
    for (const o of v.things) if (f < feet.length && o.z > h.z - 3 && o.z < h.z + 30 && o.state !== 'cut' && (o.kind === 'bug' || o.kind === 'spider')) feet[f++].set(o.x, o.z, o.kind === 'bug' ? 0.42 : 0.85, 0.62 * born(o)); if (thief.root.visible && run && f < feet.length) { thief.point('body', P); if (Math.abs(P.x) < 3) feet[f++].set(P.x, P.z, 0.5, 0.6 / (1 + 0.5 * Math.max(0, P.y - 1))); }
    for (const g of v.recruits) if (f < feet.length && g.act !== 'enter' && g.act !== 'beaten') feet[f++].set(g.x, g.z, 0.8, 0.55); for (; f < feet.length; f++) feet[f].w = 0;
  }
}
