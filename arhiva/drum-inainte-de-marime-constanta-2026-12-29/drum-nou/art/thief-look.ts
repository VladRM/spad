/** What the little thief is made of: the shader of the Lantern (garzi/art/lantern-look.ts) with three more surfaces: enamel (a hard clear coat over hot red and cream), brass that mirrors an evening sky, the dark roof of his lantern. */
import { KINDS as BASE, makeBody } from '../../garzi/art/lantern-look.ts';

/** Kinds of surface in the order of `aKind`; the names are the materials of blender/drum_hot2.py. */
export const KINDS: readonly string[] = [...BASE, 'enamel', 'roof', 'brass'];
export function makeThiefLook() {
  const b = makeBody(), base = b.material.onBeforeCompile; b.material.customProgramCacheKey = () => 'drum-thief-body'; b.material.roughness = 0.5; const uniforms = { ...b.uniforms, /** how much of the haze of the road is taken off him: he is the star */ uClear: { value: 0.35 } };
  b.material.onBeforeCompile = (s, gl) => {
    base.call(b.material, s, gl); s.uniforms.uClear = uniforms.uClear;
    s.fragmentShader = s.fragmentShader.replace('uniform float uFlash,', 'uniform float uClear, uFlash,')
      .replace('#include <metalnessmap_fragment>', 'roughnessFactor = mix(roughnessFactor, .30, IS(7.) + IS(8.)); roughnessFactor = mix(roughnessFactor, .24, IS(9.));\n#include <metalnessmap_fragment>')
      // the lantern lights his chest, hands and chin, not its own roof
      .replace('float metalnessFactor = .45 * IS(2.)', 'float metalnessFactor = .45 * IS(2.) + .62 * IS(9.)')
      .replace('* uLampP * 3. /', '* uLampP * (IS(8.) > .5 ? .25 : IS(9.) > .5 ? .7 : 2.) /')
      .replace('// what shines keeps its exact colour', `{ vec3 n = normalize(normal), eye = normalize(vViewPosition), r = reflect(-eye, n); float en = IS(7.), roof = IS(8.), br = IS(9.) + IS(2.), fr = pow(1. - clamp(dot(n, eye), 0., 1.), 3.), coat = en + roof;
        // hot colour stays hot in the violet evening
        gl_FragColor.rgb = mix(gl_FragColor.rgb, plain * (.42 + .56 * clamp(n.y * .5 + .5 + n.z * .15, 0., 1.)), .6 * en);
        // clear coat: one soft window of sky high on every bulge, a thin second one below
        float win = smoothstep(.885, .925, dot(r, normalize(vec3(-.42, .72, .55)))) * smoothstep(.022, .05, abs(r.x + .42 - (r.y - .72) * .3)), low = smoothstep(.93, .97, dot(r, normalize(vec3(.62, -.25, .74))));
        gl_FragColor.rgb += (vec3(1., .90, .84) * win * .42 + vec3(1., .62, .55) * low * .10) * coat;
        // brass: a dark horizon, a bright sky, one spark
        float h = r.y + .10 * r.x; gl_FragColor.rgb = mix(gl_FragColor.rgb, plain * mix(.42, 1.45, smoothstep(-.35, .75, h)) * mix(1., .55, smoothstep(.16, .0, abs(h - .02))), .62 * br); gl_FragColor.rgb += vec3(1., .86, .58) * smoothstep(.90, .97, dot(r, normalize(vec3(-.42, .72, .55)))) * .75 * br;
        // the light of the sky behind him draws his outline
        gl_FragColor.rgb += mix(vec3(1., .50, .56), vec3(.88, .74, 1.), clamp(n.y * .8 + .3, 0., 1.)) * fr * (.22 + .5 * clamp(n.y * .6 + .5, 0., 1.)) * (.55 + .45 * coat); }
      // what shines keeps its exact colour`)
      .replace('#include <fog_fragment>', 'vec3 near_ = gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, near_, uClear);');
  };
  return { material: b.material, uniforms };
}
