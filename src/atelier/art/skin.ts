/**
 * One skin for everything that can be cut (docs/ATELIER.md): the parts of the robot, what he throws, the pot. A solid is ONE mesh with ONE material; the 4th number of the vertex colour says what a face is made of (as in src/titan/art/props.ts),
 * 2 = a fresh cut face (src/titan/art/slice.ts). `gold` turns the whole thing into the glowing gold that is seen in the crystal; `heat` = how fresh the cuts are.
 */
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, FrontSide, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, Vector3, type IUniform, type Material } from 'three';
import { material, srgb } from '../../comun/load.ts';

export const WHAT: Record<string, number> = { paint: 1, metal: 0.8, joint: 0.6, gloss: 0.4, glow: 0.2 };
export interface Skin extends MeshStandardMaterial { u: { gold: IUniform<number>; heat: IUniform<number>; flash: IUniform<number> } }
export function makeSkin(): Skin {
  const base = material('paint') as MeshStandardMaterial, m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.52 }) as Skin; m.u = { gold: { value: 0 }, heat: { value: 0 }, flash: { value: 0 } };
  m.name = 'atelier-skin'; m.customProgramCacheKey = () => 'atelier-skin';
  m.onBeforeCompile = (s, r) => {
    base.onBeforeCompile(s, r); s.uniforms.uGold = m.u.gold; s.uniforms.uHeat = m.u.heat; s.uniforms.uFlash = m.u.flash;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGold, uHeat, uFlash;')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      float code = vColor.a, cutOn = step(1.5, code), lampOn = step(code, .3); vec3 lamp = vec3(0.); diffuseColor.a = 1.;
      float lum = dot(vColor.rgb, vec3(.3, .55, .15));
      if (cutOn > .5) { float g = noise3(vObj * 7.), band = smoothstep(.2, .12, abs(fract(dot(vObj, vec3(1.7, 1.5, 1.6)) + .2) - .5)); lamp = mix(vec3(.06, .42, .62), vec3(.16, .8, 1.), uHeat) * (.55 + .5 * g + .5 * band) * (.75 + .9 * uHeat); diffuseColor.rgb = vec3(.3, .62, .72); }
      else if (lampOn > .5) { lamp = vColor.rgb * .9; }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .30, .02) * (.35 + .75 * lum), uGold * (1. - cutOn));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (code < .5) roughnessFactor = .1; else if (code < .7) roughnessFactor = .62; else if (code < .9) roughnessFactor = .38; roughnessFactor = mix(roughnessFactor, .3, uGold);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (code > .5 && code < .7) metalnessFactor = .2; else if (code > .7 && code < .9) metalnessFactor = .5;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rim = pow(1. - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0., 1.), 1.7);
      totalEmissiveRadiance += lamp + uGold * (1. - cutOn) * (vec3(.42, .13, .0) * (.3 + .6 * lum) + vec3(2.1, .95, .06) * rim) + vec3(.5, .9, 1.) * uFlash;`);
  };
  return m;
}

/** A dashed golden outline: here something is still missing. Two shells round the piece: the inner one only hides what is behind it, of the outer one its rim is left. */
export const ghostTime = { value: 0 };
export const ghostCore = new MeshBasicMaterial({ colorWrite: false });
export const ghost = new ShaderMaterial({ transparent: true, depthWrite: false, side: BackSide, uniforms: { t: ghostTime },
  vertexShader: 'varying vec2 s; uniform float t; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); s = p.xy - c.xy; gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform float t; varying vec2 s;
    void main() { float a = atan(s.y, s.x), n = floor(length(s) * 13. + 3.), d = abs(fract(a * n / 6.2832 + t * .12) - .5) * 2.; if (d < .3) discard; gl_FragColor = vec4(vec3(1.9, .86, .08) * (.85 + .15 * sin(t * 3.)), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });

// ───────────────────────── geometry
/** All meshes under one node (without its named children) as one geometry; what they are made of goes into the 4th number of the colour. */
export function join(list: { g: BufferGeometry; code: number; m?: Matrix4; tint?: Color }[]): BufferGeometry {
  let n = 0, k = 0; for (const { g } of list) { n += g.attributes.position.count; k += g.index?.count ?? g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4), idx = new Uint32Array(k), p = new Vector3(); let v = 0, i = 0;
  for (const { g, code, m, tint } of list) {
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, count = P.count; for (let a = 0; a < count; a++) {
      p.fromBufferAttribute(P, a); if (m) p.applyMatrix4(m); p.toArray(pos, (v + a) * 3); p.fromBufferAttribute(N, a); if (m) p.transformDirection(m); p.toArray(nor, (v + a) * 3);
      const o = (v + a) * 4; if (tint) { col[o] = tint.r; col[o + 1] = tint.g; col[o + 2] = tint.b; } else { col[o] = C.getX(a); col[o + 1] = C.getY(a); col[o + 2] = C.getZ(a); } col[o + 3] = code;
    }
    if (g.index) for (let a = 0; a < g.index.count; a++) idx[i++] = g.index.getX(a) + v; else for (let a = 0; a < count; a++) idx[i++] = a + v; v += count;
  }
  const out = new BufferGeometry(); out.setAttribute('position', new BufferAttribute(pos, 3)); out.setAttribute('normal', new BufferAttribute(nor, 3)); out.setAttribute('color', new BufferAttribute(col, 4)); out.setIndex(new BufferAttribute(idx, 1)); return out;
}
export const codeOf = (m: Mesh) => WHAT[(m.material as Material).name] ?? 1;
export const tint = (hex: string) => srgb(hex);

// ───────────────────────── crystal
export interface CrystalLook { heat: IUniform<number>; fade: IUniform<number>; t: IUniform<number>; dim: IUniform<number> }
/** Milky, faceted, seen through; the faces the player has cut shine in his light blue. Drawn back faces first. */
export function makeCrystal(u: CrystalLook, back: boolean) {
  return new ShaderMaterial({ transparent: true, depthWrite: false, side: back ? BackSide : FrontSide, uniforms: u as unknown as Record<string, IUniform>,
    vertexShader: 'attribute vec4 color; varying vec3 n, v, o; varying float cut; void main() { o = position; cut = color.a; n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); v = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float heat, fade, t, dim; varying vec3 n, v, o; varying float cut;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() {
        vec3 N = normalize(n), V = normalize(v); float d = abs(dot(N, V)), rim = pow(1. - d, 2.2), up = N.y * .5 + .5, facet = h(floor(N.xy * 9.) + floor(N.z * 7.));
        // the milk inside runs in soft veins, so that a turning block is seen to turn
        float vein = vn(vec2(o.x * 2.3 + o.y * 1.1, o.y * 7. - o.x * 5.) + facet * 9.);
        vec3 body = mix(vec3(.36, .27, .50), vec3(1., .88, .86), clamp(up * .7 + (facet - .3) * .75, 0., 1.)); body += vec3(1., .72, .5) * rim * .55;
        float glint = pow(max(0., dot(reflect(-V, N), normalize(vec3(.45, .75, .5)))), 26.);
        float a = ${back ? '.16 + .14 * facet' : '.05 + .20 * facet * facet + .09 * smoothstep(.5, .85, vein)'} + .62 * rim + glint * .8; vec3 c = body + glint;
        if (cut > 1.5) { float g = vn(o.xy * 4. + o.z * 3.); c = mix(vec3(.12, .66, .9), vec3(.5, 1., 1.), .35 + .4 * g) * (.95 + .8 * heat); a = ${back ? '.45' : '.62'} + .25 * heat; }
        gl_FragColor = vec4(c * dim, clamp(a, 0., .95) * fade);
        #include <colorspace_fragment>
      }` });
}
