/**
 * What the crab of the slide is made of: one painter for all his materials (paint, joint, metal, gloss), which goes by the colours in the vertices of blender/crab_smarald.py.
 *   green  -> cut stone: a deep body colour that wanders inside, light that comes through from behind, worn bright edges, gold dust, a sky in every facet
 *   cream  -> warm old enamel with chipped edges;   metal -> gold that mirrors sky and water;   joint -> black rubber;   gloss -> wet eyes
 * A blow does not bleach him: `blow` is a short flash round the place that was hit (world position, strength 0..1) and a thin line along his outline.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial, ShaderMaterial, Vector3, Vector4 } from 'three';

export const blow = { value: new Vector4(0, 0, 0, 0) };
const TUNE: Record<string, { roughness: number; metalness: number }> = { paint: { roughness: 0.4, metalness: 0 }, joint: { roughness: 0.5, metalness: 0 }, metal: { roughness: 0.3, metalness: 0.6 }, gloss: { roughness: 0.12, metalness: 0 } };
const HEAD = `#include <common>
  varying vec3 vObj; varying vec3 vAt; uniform vec4 blow; float stone_ = 0., wear_ = 0., dust_ = 0., depth_ = 0., cream_ = 0., hole_ = 0., gold_ = 0.;
  float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  /** The day round him as a mirror sees it: deep blue above, a pale band low, a few clouds, green water below. */
  vec3 day(vec3 r) { vec3 c = mix(vec3(.62, .86, 1.), vec3(.10, .36, .86), smoothstep(.02, .75, r.y)); c = mix(c, vec3(1.05, 1.02, .98), smoothstep(.52, .66, noise3(r * vec3(3.2, 5.5, 3.2) + 4.)) * smoothstep(-.02, .2, r.y)); return mix(vec3(.02, .24, .27), c, smoothstep(-.10, .04, r.y)); }`;
const COLOUR: Record<string, string> = {
  paint: `float top_ = max(diffuseColor.g, 1e-4); stone_ = smoothstep(.4, .6, (diffuseColor.g - diffuseColor.r) / top_) * step(diffuseColor.b, diffuseColor.g); cream_ = smoothstep(.22, .4, diffuseColor.r) * smoothstep(.3, .5, diffuseColor.b / max(diffuseColor.r, 1e-4)) * (1. - stone_);
    float blot = noise3(vObj * 2.6), grain = noise3(vObj * 11.);
    if (stone_ > .01) {
      vec3 into = normalize((vec4(-vViewPosition, 0.) * viewMatrix).xyz); wear_ = smoothstep(.05, .15, diffuseColor.r / top_);
      depth_ = noise3((vObj + into * .28) * 2.1) * .6 + noise3((vObj + into * .14) * 5.3) * .4; float vein = 1. - smoothstep(.0, .07, abs(noise3((vObj + into * .1) * 3.1 + 7.) - .5));
      float lit = clamp(top_ / .16, .2, 1.5); vec3 deep = mix(vec3(.0008, .046, .036), vec3(.001, .140, .088), smoothstep(.25, .75, depth_)) + vec3(.001, .028, .018) * vein;
      vec3 edge = mix(vec3(.03, .30, .19), vec3(.20, .56, .36), smoothstep(.4, .9, grain)) * (.65 + .4 * blot);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(deep * lit, edge, wear_ * .8), stone_);
      vec3 g = vObj * 6.5, c = floor(g); vec3 o = .2 + .6 * vec3(hash3(c), hash3(c + 17.), hash3(c + 41.)); float d = length(g - c - o), w = fwidth(g.x) + fwidth(g.y) + fwidth(g.z);
      dust_ = step(.45, hash3(c + 71.)) * (1. - smoothstep(.06, .06 + w * .5, d)) * min(1., .2 / max(w, .01)) * (.4 + .6 * hash3(c + 5.)) * (1. - wear_);
    } else if (diffuseColor.r > .12 && diffuseColor.b < diffuseColor.r * .3 && diffuseColor.g > diffuseColor.r * .33) { gold_ = 1.; diffuseColor.rgb *= vec3(.92, .70, .42) * (.82 + .36 * blot);
    } else if (cream_ > .01) {
      float l = diffuseColor.g; vec3 warm = diffuseColor.rgb * mix(vec3(.94, .84, .68), vec3(1., .93, .82), blot); warm = mix(warm, warm * vec3(.72, .58, .42), smoothstep(.62, .25, l) * .7);
      float chip = smoothstep(.70, .78, noise3(vObj * vec3(9., 7., 8.) + 3.)) * smoothstep(.4, .65, noise3(vObj * 1.9 + 8.)); warm = mix(warm, vec3(.30, .21, .13), chip * .55); diffuseColor.rgb = mix(diffuseColor.rgb, warm, cream_);
    }`,
  joint: 'diffuseColor.rgb *= vec3(.55, .58, .66) * (.85 + .3 * noise3(vObj * 9.));',
  metal: 'float blot = noise3(vObj * 4.); diffuseColor.rgb *= vec3(.92, .70, .42) * (.82 + .36 * blot); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35, .17, .05), smoothstep(.68, .8, noise3(vObj * 13. + 2.)) * .35);',
  gloss: '',
};
const SHINE: Record<string, string> = {
  paint: `vec3 m = day(r) * ao_;
    outgoingLight += stone_ * (m * (.035 + .42 * f) * (1. - .5 * wear_) + vec3(.0, .30, .13) * pow(smoothstep(.45, .95, depth_), 2.) * (.22 + .5 * max(0., -n.y) + .35 * (1. - nv)) * ao_ + vec3(1., .72, .25) * dust_ * (.35 + .9 * pow(max(0., r.y), 2.)));
    outgoingLight += cream_ * m * .22 * f + (1. - stone_) * (1. - cream_) * (1. - hole_) * (1. - gold_) * m * (.03 + .4 * f); if (gold_ > 0.) outgoingLight += diffuseColor.rgb * mix(vec3(.16, .07, .02), vec3(1.7, 1.45, 1.05), smoothstep(-.2, .65, r.y)) * .5; outgoingLight += stone_ * vec3(.20, .95, .65) * pow(1. - nv, 3.) * smoothstep(-.3, .6, n.y) * .22 * ao_;`,
  joint: 'outgoingLight += day(r) * (.015 + .30 * f) * ao_;',
  metal: 'outgoingLight += diffuseColor.rgb * mix(vec3(.16, .07, .02), vec3(1.7, 1.45, 1.05), smoothstep(-.2, .65, r.y + .25 * (noise3(r * 3.) - .5))) * .55 + vec3(1., .85, .5) * f * .35;',
  gloss: 'outgoingLight *= mix(vec3(.60, .70, .80), vec3(1.), smoothstep(-.7, .35, n.y)); outgoingLight += day(r) * (.03 + .55 * f); outgoingLight += vec3(1.) * smoothstep(.93, .955, dot(r, normalize(vec3(-.45, .62, .64)))) * .8;',
};
/** A copy of one of the common materials, painted for him. */
export function emerald(name: string, side = 0): MeshStandardMaterial {
  const k = name in TUNE ? name : 'paint', m = new MeshStandardMaterial({ vertexColors: true, ...TUNE[k], side: side as 0 }); m.name = name;
  m.onBeforeCompile = (s) => {
    s.uniforms.blow = blow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvObj = position; vAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD).replace('#include <color_fragment>', `float ao_ = 1.;\n#include <color_fragment>\n ao_ = ${k === 'paint' ? 'clamp(max(diffuseColor.g / .15, diffuseColor.r / .6), .15, 1.)' : '1.'};\n${COLOUR[k]}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${k === 'paint' ? 'roughnessFactor = mix(roughnessFactor, .24 + .2 * wear_ + .1 * blot, stone_);' : ''}`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${k === 'paint' ? 'radiance *= mix(1., .25, stone_);' : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${k === 'paint' ? 'reflectedLight.directSpecular = mix(reflectedLight.directSpecular, min(reflectedLight.directSpecular, vec3(.16, .34, .27)), stone_); hole_ = (1. - stone_) * smoothstep(.12, .03, max(diffuseColor.r, diffuseColor.g)); reflectedLight.directSpecular *= 1. - hole_; reflectedLight.indirectSpecular *= 1. - hole_;' : ''}`)
      .replace('#include <opaque_fragment>', `{ vec3 eye_ = normalize(vViewPosition); float nv = clamp(dot(normal, eye_), 0., 1.), f = pow(1. - nv, 4.); vec3 n = (vec4(normal, 0.) * viewMatrix).xyz, r = (vec4(reflect(-eye_, normal), 0.) * viewMatrix).xyz; ${SHINE[k]}
        if (blow.w > 0.) { float d = distance(vAt, blow.xyz); outgoingLight += blow.w * (vec3(1.5, 1.25, .75) * exp(-d * d * 2.2) + vec3(.5, 1., .85) * pow(1. - nv, 3.) * .5); } }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `tobogan-emerald-${k}`; return m;
}
/** Soft cyan light in the air round his lamps; one drawing for all. `at`: places in the space of the node it is put on. */
export function halos(at: readonly Vector3[], size: readonly number[]) {
  const P: number[] = [], Q: number[] = [], I: number[] = []; at.forEach((p, i) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p.x + x * size[i] * 1.35, p.y + y * size[i], p.z); Q.push(x, y); } const o = i * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new BufferGeometry(), k = { value: 1 }; g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('q', new BufferAttribute(new Float32Array(Q), 2)); g.setIndex(I);
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { k, hue: { value: new Color('#2fd9f2') } }, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, vertexShader: 'attribute vec2 q; varying vec2 v; void main() { v = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform float k; uniform vec3 hue; void main() { float d = max(0., 1. - length(v)); gl_FragColor = vec4(hue * d * d * k, 1.); \n#include <colorspace_fragment>\n }' }));
  mesh.renderOrder = 2; return { mesh, k };
}
