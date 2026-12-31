/** Materials of the Mosquito: one armour shader for the whole skinned body (what a face is made of comes with the vertex) and his eye, which is drawn, not modelled. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshStandardMaterial, ShaderMaterial, Vector2, Vector4 } from 'three';
import { material, srgb } from '../../joc/art/load.ts';

/** Kinds of surface, in the order of the attribute `aKind`. */
export const KINDS = ['paint', 'joint', 'metal', 'glow', 'hot', 'cloth'] as const;

export function makeArmour() {
  const shared = material('paint') as MeshStandardMaterial, uniforms = { uFlash: { value: 0 }, uHot: { value: 0 }, uLamp: { value: 1 }, uGold: { value: srgb('#FFC02C') } }, m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
  m.onBeforeCompile = (s, gl) => {
    shared.onBeforeCompile.call(m, s, gl); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; varying float vKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind; uniform float uFlash, uHot, uLamp; uniform vec3 uGold;\n#define IS(k) (step(k - .5, vKind) * step(vKind, k + .5))')
      .replace('#include <color_fragment>', `vec3 plain = vColor.rgb;
#include <color_fragment>
float hot = IS(4.), glow = IS(3.); diffuseColor.rgb = mix(diffuseColor.rgb, plain * vec3(1.02, 1., .98), IS(5.)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.62, .64, .60), uGold, uHot), hot); diffuseColor.rgb *= 1. - .6 * glow;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .92, IS(5.)); roughnessFactor = mix(roughnessFactor, .36, IS(2.) + hot * .8);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .5 * IS(2.) + .15 * IS(1.) + .35 * hot * (1. - uHot);')
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
// what shines keeps its exact colour
float own = max(glow, hot * uHot); float lit = .86 + .3 * clamp(normal.y * .5 + normal.z * .5, 0., 1.); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(plain * uLamp, mix(uGold * vec3(1., .82, .35), uGold + vec3(.12, .16, .1), clamp(normal.z, 0., 1.)), hot) * lit + uFlash * .4, own);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
      totalEmissiveRadiance += vec3(.42, .62, .56) * edge * .28 * (.5 + .5 * normal.y) * (1. - glow);
      totalEmissiveRadiance += vec3(1., 1., .96) * uFlash * (.75 + .5 * edge);`);
  };
  m.customProgramCacheKey = () => 'garzi-lance-armour'; return { material: m, uniforms };
}

export const makeWings = () => new MeshStandardMaterial({ color: '#DDE9DA', transparent: true, opacity: 0.34, roughness: 0.25, metalness: 0, side: DoubleSide, depthWrite: false, emissive: '#BFE6D2', emissiveIntensity: 0.16 });

/** The wide eye behind the goggles. shape: 0 open, 1 laughing ^ ^, 2 squeezed > <, 3 circling, 4 closed. */
export function makeEye() {
  const uniforms = {
    uShape: { value: 0 }, /** 0..1.2, flattens everything: a blink */ uOpen: { value: 1 }, /** top edge, V of anger, one-sided slant, lower edge */ uLid: { value: new Vector4(1, 0, 0, -1) }, /** pupil: place, size */ uLook: { value: new Vector2() }, uPupil: { value: 1 }, uSpin: { value: 0 }, uLight: { value: 1 },
    uLime: { value: srgb('#E2FB62') }, uDeep: { value: srgb('#7FC93A') }, uInk: { value: srgb('#10231B') }, uBack: { value: srgb('#0A1A15') }, uSky: { value: srgb('#6FA58E') },
  };
  const m = new ShaderMaterial({
    uniforms, vertexShader: 'varying vec2 vP; varying vec3 vN; void main() { vP = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; varying vec3 vN; uniform float uShape, uOpen, uPupil, uSpin, uLight; uniform vec4 uLid; uniform vec2 uLook; uniform vec3 uLime, uDeep, uInk, uBack, uSky;
      float line(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
      void main() {
        vec2 p = vP; float w = fwidth(p.y) * 1.2, ax = abs(p.x); if (p.x * p.x / 4.6 + p.y * p.y > 1.04) discard;
        vec3 c = mix(uBack, uSky, .18 * smoothstep(.1, 1., p.y) + .10 * smoothstep(.0, .06, .07 - abs(p.y - .55 + p.x * .12)) * step(p.x, .2)); float on = 0.; vec3 lit = uLime; vec2 q = vec2(p.x, p.y / max(uOpen, .04)); float wq = w / max(uOpen, .04);
        if (uShape < .5) {
          float e = 1. - length(q / vec2(1.86, .88)); float top = uLid.x + uLid.y * (ax - .75) + uLid.z * p.x, low = uLid.w - .16 * p.x * p.x * step(-.95, uLid.w);
          on = smoothstep(-wq, wq, e * .88) * smoothstep(-wq, wq, top - q.y) * smoothstep(-wq, wq, q.y - low);
          lit = mix(uDeep, uLime, smoothstep(.0, .42, e)); vec2 r = (q - uLook) * vec2(.94, 1.); float d = length(r) / uPupil; lit = mix(mix(uDeep, uInk, .45), lit, smoothstep(.60 - w, .60 + w, d)); lit = mix(uInk, lit, smoothstep(.43 - w, .43 + w, d)); lit = mix(vec3(1.), lit, smoothstep(.13 - w, .13 + w, length(r - vec2(-.17, .19) * uPupil)));
        } else if (uShape < 1.5) { vec2 r = vec2(ax - .86, q.y + .38); float a = max(abs(length(r * vec2(1., .92)) - .60) - .15, -r.y - .02); on = smoothstep(wq, -wq, a); }
        else if (uShape < 2.5) { vec2 r = vec2(ax - .85, q.y); on = smoothstep(wq, -wq, min(line(r, vec2(-.42, 0.), vec2(.42, .52)), line(r, vec2(-.42, 0.), vec2(.42, -.52))) - .14); }
        else if (uShape < 3.5) { vec2 r = q * vec2(.62, 1.); float l = length(r), a = atan(r.y, r.x) / 6.2831853; float s = abs(fract(l * 1.75 - a - uSpin) - .5) * 2.; on = smoothstep(.36, .52, s) * smoothstep(1., .94, l) ; }
        else { vec2 r = vec2(ax - .86, q.y - .34); float a = max(abs(length(r * vec2(1., .92)) - .60) - .12, r.y); on = smoothstep(wq, -wq, a); }
        c = mix(c, lit * uLight, clamp(on, 0., 1.)); c += uLime * .05 * (1. - on); c += vec3(.5) * smoothstep(.05, .0, abs(length(p - vec2(-.2, -1.6)) - 2.32)) * .16 * step(p.x, 1.2);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  return { material: m, uniforms };
}
/** The glass: a piece of a ball around (0, 0, 0), looking along +z; uv = place on the eye, x -2.15..2.15, y -1..1. */
export function eyeGlass(r = 0.402, wide = 1.1, high = 0.53, down = -0.06, nx = 22, ny = 10) {
  const g = new BufferGeometry(), p: number[] = [], n: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / ny * 2 - 1, a = u * wide, b = v * high + down, x = Math.sin(a) * Math.cos(b), y = Math.sin(b), z = Math.cos(a) * Math.cos(b); p.push(x * r, y * r, z * r); n.push(x, y, z); uv.push(u * 2.15, v); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; index.push(a, b, d, a, d, c); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index); return g;
}
export const GOLD: Color = srgb('#FFC02C');
