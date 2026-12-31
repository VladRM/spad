/** Materials of the Lantern: one shader for the whole skinned body (what a face is made of comes with the vertex; the flame in his head lights collar, shoulders and chest) and the clear panes. */
import { Color, MeshStandardMaterial, ShaderMaterial, Vector3 } from 'three';
import { material, srgb } from '../../joc/art/load.ts';

/** Kinds of surface, in the order of the attribute `aKind`. */
export const KINDS = ['paint', 'joint', 'metal', 'glow', 'hot', 'cloth', 'pane'] as const;
export const GOLD: Color = srgb('#FFC02C');

export function makeBody() {
  const shared = material('paint') as MeshStandardMaterial, uniforms = { uFlash: { value: 0 }, uHot: { value: 0 }, /** the flame: place in view space, colour, brightness */ uLamp: { value: new Vector3() }, uLampC: { value: srgb('#FF9A2E') }, uLampP: { value: 1 }, uGold: { value: GOLD }, uCalm: { value: srgb('#A8661A') } }, m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
  m.onBeforeCompile = (s, gl) => {
    shared.onBeforeCompile.call(m, s, gl); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; varying float vKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind; uniform float uFlash, uHot, uLampP; uniform vec3 uGold, uLamp, uLampC, uCalm;\n#define IS(k) (step(k - .5, vKind) * step(vKind, k + .5))')
      .replace('#include <color_fragment>', `vec3 plain = vColor.rgb;
#include <color_fragment>
float hot = IS(4.), glow = IS(3.), pane = IS(6.); diffuseColor.rgb = mix(diffuseColor.rgb, plain * vec3(1.02, 1., .98), IS(5.)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(uCalm, uGold, uHot), hot); diffuseColor.rgb *= 1. - .6 * glow;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .92, IS(5.)); roughnessFactor = mix(roughnessFactor, .33, IS(2.) + hot * .8);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .45 * IS(2.) + .12 * IS(1.) + .2 * hot * (1. - uHot);')
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
// what shines keeps its exact colour
float own = max(glow, hot * uHot), facet = .82 + .34 * clamp(normal.y * .5 + normal.z * .5, 0., 1.);
gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(plain, mix(uGold * vec3(1., .80, .32), uGold + vec3(.14, .18, .14), clamp(normal.z, 0., 1.)), hot) * facet, own);
// the inside of the lantern: dark smoked amber, bright round the flame
if (pane > .5) { float lining = step(plain.r, .1), d = length((vObj - vec3(0., .44, 0.)) * vec3(1., .8, 1.)); float g = mix(exp(-d * d * 5.5) * smoothstep(.98, .35, vObj.y), .3, lining) * uLampP; gl_FragColor.rgb = mix(vec3(.050, .018, .012), uLampC * vec3(.92, .62, .36), clamp(g * (1.15 - .4 * uHot), 0., 1.)); }
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .98, .93), uFlash);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
      totalEmissiveRadiance += vec3(.62, .58, .50) * edge * .22 * (.5 + .5 * normal.y) * (1. - glow);
      vec3 toLamp = uLamp + vViewPosition; float far = length(toLamp), lam = max(0., dot(normal, toLamp / far) * .8 + .2);
      totalEmissiveRadiance += (diffuseColor.rgb * .9 + .035) * uLampC * lam * uLampP * 3. / (1. + far * far * 5.5);`);
  };
  m.customProgramCacheKey = () => 'garzi-lantern-body'; return { material: m, uniforms };
}

/** Panes: the front one is almost nothing but a slim streak of light, the side ones are thin amber. Position is that of the head. */
export function makeGlass() {
  const uniforms = { uLampC: { value: srgb('#FF9A2E') }, uLampP: { value: 1 }, uSway: { value: 0 } };
  const m = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vP; varying float vF; void main() { vP = position; vF = step(.93, normal.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; varying float vF; uniform vec3 uLampC; uniform float uLampP, uSway;
      void main() {
        float y = (vP.y - .17) / .66, x = vP.x / (.37 + .14 * y); // -.67 .. .67 on the front pane
        float w = fwidth(x), l = x + .52 - (y - .5) * .05 + uSway * .06, line = smoothstep(.030 + w, .030, abs(l)) * .5 + smoothstep(.010 + w, .010, abs(l - .065)) * .35; line *= smoothstep(.10, .3, y) * smoothstep(.95, .75, y);
        vec3 c = vec3(1., .96, .88); float a = line * .55;
        if (vF < .5) { float s = smoothstep(.22, .08, abs(fract(vP.z * 2.6 + .32) - .5)); a = .22 + .22 * s; c = mix(uLampC * .85 * (.35 + .65 * uLampP), vec3(1., .93, .82), .25 + .5 * s); }
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  });
  return { material: m, uniforms };
}
