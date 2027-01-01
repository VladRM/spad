/**
 * What stone, bark, sawn timber, iron and rope look like: one material for the heavy things (blender/cast_obiecte.py -> drum/cast-obiecte.glb), painted in the shader from what every point knows:
 * color = occlusion, wear of the edge / height of the bark, chance of the piece, kind / 10; uv = along and across the grain. Matte, no light of its own: grey-brown and brown against the violet wet street.
 * Of an instance (Many): aTint its colour; aFx = how deep in the haze (1 when it appears), light of the lamps at screen left (+x) and right (-x), jolt of the stones; aCut.xyz = where those lamps are along the road, height of the ground.
 */
import { BufferGeometry, MeshStandardMaterial, type Mesh } from 'three';
import { loadModel } from '../../../comun/load.ts';
import { clamp, V, type P3 } from '../things-ink.ts';
import { Many } from '../things-solid.ts';
import type { Frame, Kit } from './kit.ts';

const uTime = { value: 0 };
let shared: MeshStandardMaterial | null = null;
const NOISE = `
  float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
function heavyMaterial() {
  if (shared) return shared; const m = shared = new MeshStandardMaterial({ roughness: 0.9 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 color, aCut, aFx; attribute vec3 aTint; uniform float uTime; varying vec4 vD, vCut, vFx; varying vec3 vO, vN0, vTint, vW; varying vec2 vG;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vD = color; vCut = aCut; vFx = aFx; vTint = aTint; vO = position; vN0 = normal; vG = uv;
        // the stones on the cart jump, each for itself
        if (color.a > .55 && color.a < .65) { float k = floor(color.b * 5.) + 1.; transformed += aFx.w * vec3(.25 * sin(uTime * 23. + k * 4.), abs(sin(uTime * (15. + k) + k * 2.4)), .2 * sin(uTime * 19. + k * 7.)); }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vW = (modelMatrix * wp).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vD, vCut, vFx; varying vec3 vO, vN0, vTint, vW; varying vec2 vG; ${NOISE}`)
      .replace('#include <color_fragment>', `
        float far = length(vViewPosition);
        int kind = int(vD.a * 10. + .5); float ao = vD.r, wear = vD.g, own = vD.b, px = length(fwidth(vO)), near = 1. - smoothstep(.012, .05, px), h = 0., soft = 1., rough = .92, metal = 0.; vec3 c;
        float lip = 0., mossy = 0., stone = kind == 0 || kind == 6 ? 1. : 0.;
        if (stone > .5) {                      // stone, painted: one tone for each plane, chisel strokes laid along it, grain, edges broken off and rubbed light
          float t = own * 6.28, b = n3(vO * 5.5), g = n3(vO * 24.); vec3 q = vec3(cos(t) * vO.x + sin(t) * vO.y, cos(t) * vO.y - sin(t) * vO.x, vO.z);
          float stroke = n3(q * vec3(2.4, 13., 4.) + own * 9.), fine = 1. - smoothstep(.010, .030, px);
          c = mix(vec3(.046, .037, .054), vec3(.094, .076, .100), own); c *= 1. - .22 * smoothstep(.56, .60 + px * 6., stroke) + .16 * (1. - smoothstep(.36 - px * 6., .40, stroke)); c *= 1. + (g - .5) * .34 * fine; c = mix(c, c * vec3(1.16, 1., .86), smoothstep(.45, .7, b) * .6);
          lip = smoothstep(.40, .55, wear + (b - .5) * .5 + (g - .5) * .3) * smoothstep(.12, .35, wear) * smoothstep(.3, .6, ao); c = mix(c, mix(vec3(.240, .200, .215), vec3(.380, .310, .290), b), lip * .9);
          h = (g - .5) * .003 * fine + lip * .004;
          if (kind == 0) { float d = n3(vO * 15.), p = n3(vO * 1.9 + 21.) + .16 * (b - .5) + .14 * (d - .5), w = .004 + px * .8, m = smoothstep(.74 - w, .74 + w, p); c = mix(c * (1. - .45 * smoothstep(.66, .74, p)), mix(vec3(.042, .068, .026), vec3(.110, .155, .046), smoothstep(.46, .54, d + .5 * (p - .85))), m); h = mix(h, d * .008, m); lip *= 1. - m; mossy = m; }
        } else if (kind == 1) {                // bark: thick plates, each of its own brown, black only between them, their lips rubbed light, long strokes of the brush, moss here and there
          float f = n3(vec3(vG.x * 2.2, vG.y * 17., own * 9.)), g = n3(vO * 21.), b = n3(vO * 5.); c = mix(vec3(.115, .033, .022), vec3(.215, .074, .040), own * .7 + b * .3); c *= .72 + .50 * smoothstep(.25, .75, f); c *= 1. - .40 * smoothstep(.60, .70, n3(vec3(vG.x * 3.1, vG.y * 26., 5. + own * 7.))) * near;
          c = mix(vec3(.030, .011, .016), c, smoothstep(.06, .62, wear)); float lit = smoothstep(.40, .62, wear) * (1. - smoothstep(.78, .98, wear)); c = mix(c, vec3(.50, .205, .095), lit * (.30 + .35 * g)); c = mix(c, vec3(.27, .110, .060), smoothstep(.95, 1., wear) * smoothstep(.5, .8, g) * .5);
          float moss = smoothstep(.68, .74, n3(vO * vec3(1.5, 2.6, 2.6) + 4.) + .14 * (g - .5)) * smoothstep(.15, .5, wear); c = mix(c, mix(vec3(.050, .085, .016), vec3(.130, .165, .034), g), moss * .85); h = f * .006 * near + moss * g * .01;
        } else if (kind == 7) {                // peeled wood: honey and warm, long flowing fibres, dark in its splits, amber round its knots
          float w = n3(vec3(vG.x * 1.3, vG.y * 4., 3.)), f = n3(vec3(vG.x * 1.2, vG.y * 15. + w * 2.4, 4.)), line = n3(vec3(vG.x * 1.0, vG.y * 42. + w * 6., 9.)), g = n3(vO * vec3(1.1, 2.4, 2.4)); c = mix(vec3(.40, .145, .038), vec3(.68, .290, .080), clamp(g * .7 + own * .3, 0., 1.)); c *= 1. - .30 * smoothstep(.52, .68, f) - .30 * smoothstep(.58, .68, line) * near; c = mix(c, vec3(.86, .46, .165), smoothstep(.42, .30, f) * .38);
          c = mix(vec3(.080, .030, .022), c, smoothstep(.0, .60, wear)); c = mix(c, c * vec3(.62, .50, .95) + vec3(.012, .006, .045), smoothstep(-.05, -.75, vN0.y) * .75); h = (f * .006 + line * .003) * near;
        } else if (kind == 2) {                // sawn end: year rings, cracks from the heart
          float r = length(vG), w = r + .012 * n3(vec3(vG * 9., 2.)) + .006 * n3(vec3(vG * 40., 5.)), a = atan(vG.y, vG.x), q = fwidth(w) * 62., ring = mix(.5 + .5 * sin(w * 62. * 6.2832 * .5), .5, smoothstep(.5, 1.6, q)), split = (1. - smoothstep(.0, .10, abs(fract(a * .955 + .25 * n3(vec3(r * 9., 1., 7.))) - .5) * r * 6.)) * smoothstep(.02, .10, r) * near;
          c = mix(vec3(.70, .40, .19), vec3(.38, .165, .065), ring * .75); c = mix(c, vec3(.33, .18, .09), smoothstep(.035, .0, r)); c *= 1. - .45 * split; c *= .85 + .3 * n3(vO * 21.); soft = 1. - smoothstep(.15, .5, q); h = ring * -.003 - split * .01;
        } else if (kind == 3) {                // timber: grain that flows round its knots
          float w = n3(vec3(vG.x * .9, vG.y * 3., own * 9.)); vec2 k = vec2(fract(vG.x * .8 + own * 7.) - .5, fract(vG.y * 3.1 + own * 3.) - .5); float knot = exp(-dot(k * vec2(3.2, 2.2), k * vec2(3.2, 2.2)) * 14.) * step(.45, fract(own * 13.7));
          soft = 1. - smoothstep(.18, .5, fwidth(vG.y) * 46.); float g = mix(.5, n3(vec3(vG.x * 1.7, (vG.y + w * .07 + knot * .05) * 46., own * 5.)), 1. - smoothstep(.4, .9, fwidth(vG.y) * 46.)), fine = 1. - smoothstep(.15, .45, max(fwidth(vG.y) * 120., fwidth(vG.x) * 5.)), t = mix(.5, n3(vec3(vG.x * 5., vG.y * 120., 2.)), fine), split = smoothstep(.70, .78, n3(vec3(vG.x * 1.1, vG.y * 24., own * 31.)));
          c = mix(vec3(.060, .024, .013), vec3(.198, .084, .034), clamp(g * .8 + (own - .5) * .55 + .12, 0., 1.)); c *= .80 + .38 * t; c = mix(c, vec3(.055, .028, .018), max(split * .75, knot * .8)); c = mix(c, vec3(.320, .170, .080), smoothstep(.35, 1., wear + (g - .5) * .8) * .55); h = g * .008 + t * .003 - split * .014;
        } else if (kind == 4) {                // hammered iron, a breath of rust
          float a = n3(vO * 5. + 2.), b = n3(vO * 24.); float dent = n3(vO * 11.); c = mix(vec3(.050, .048, .075), vec3(.125, .118, .155), b * .4 + dent * .6); c = mix(c, vec3(.165, .070, .036), smoothstep(.52, .78, a) * .55); c = mix(c, vec3(.46, .44, .52), smoothstep(.45, 1., wear + (dent - .5) * .6) * .62); rough = .46 + .3 * a; metal = .45; h = b * .003 + dent * .014;
        } else {                               // rope: fibres that run along each strand
          float f = n3(vec3(vG.x * .35 + vG.y * 2., (vG.y * 6. + vG.x * .9), 3.)) * near + .5 * (1. - near), d = n3(vec3(vG.x * .12, 1., 8.)); c = mix(vec3(.075, .026, .013), vec3(.42, .185, .068), smoothstep(.1, .9, wear)); c *= .76 + .34 * f + .10 * d; c = mix(c, vec3(.66, .36, .15), smoothstep(.80, 1., wear) * .35 * smoothstep(.4, .7, f)); h = f * .002;
        }
        // a damp foot
        float foot = 1. - smoothstep(.0, .55, vW.y); c *= mix(1., .62, foot * step(vCut.z, .5)); ao *= mix(1., .55, foot * foot * step(vCut.z, .5));
        c *= mix(.30, 1., smoothstep(.0, .85, ao)); diffuseColor.rgb = c * vTint;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <normal_fragment_maps>', `
        { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1), k = 1.9 * near * soft; vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * k; float most = abs(det) * .9, l = length(g); normal = normalize(abs(det) * normal - g * min(1., most / max(l, 1e-9))); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float under;
        { vec3 wn = inverseTransformDirection(normal, viewMatrix), eye = normalize(vViewPosition); float side = pow(1. - clamp(dot(normal, eye), 0., 1.), 3.), open = smoothstep(.15, .8, ao);
          // the lamps it passes, one on each side, cool; the windows behind them, warm; a rim of evening sky
          for (int i = 0; i < 2; i++) { float s = i == 0 ? 1. : -1., on = i == 0 ? vFx.y : vFx.z; vec3 l = vec3(s * 3.9, 3.3, i == 0 ? vCut.x : vCut.y) - vec3(vW.x, vW.y, 0.); float d = dot(l, l); l /= sqrt(d); totalEmissiveRadiance += diffuseColor.rgb * open * (vec3(.62, .90, 1.) * on * 15. * max(0., dot(wn, l) * .8 + .2) / (4. + d) + vec3(1., .62, .36) * .20 * max(0., wn.x * s * .9 + .1)); }
          under = smoothstep(.35, -.75, wn.y);
          totalEmissiveRadiance += (vec3(.40, .36, .62) * (.5 + .5 * wn.y) * .22 + diffuseColor.rgb * .35) * side * open;
          // far away it is lifted a little out of the dusk, its edge warm, so that its shape is read early
          float away = smoothstep(stone > .5 ? 4. : 7., stone > .5 ? 25. : 19., far), crown = smoothstep(.35, .95, wn.y) * open; totalEmissiveRadiance += crown * (diffuseColor.rgb * (kind == 7 || kind == 5 ? .30 : kind == 0 || kind == 6 ? .35 : kind == 1 ? 1.25 : .75) + vec3(.030, .026, .045)) + crown * lip * vec3(.10, .085, .10);
          // stone catches the lamps on its rim: cool from the lamp, warm from the windows
          if (stone > .5) { float rim = pow(1. - clamp(dot(normal, eye), 0., 1.), 2.2) * open; for (int i = 0; i < 2; i++) { float s = i == 0 ? 1. : -1., w = smoothstep(.1, .9, wn.x * s); totalEmissiveRadiance += rim * w * (1. - .8 * mossy) * (vec3(.10, .34, .42) * (i == 0 ? vFx.y : vFx.z) + vec3(.42, .20, .08) * (i == 0 ? 1. : .15)); } }
          // from afar the upper side stands light against the violet distance; the nearer, the more its own colour
          if (stone > .5 || kind == 1) totalEmissiveRadiance += away * smoothstep(-.25, .85, wn.y) * open * (kind == 1 ? vec3(.190, .088, .050) : vec3(.165, .148, .185)) * (.75 + .5 * own);
          totalEmissiveRadiance += away * (stone > .5 ? .6 : 1.) * (diffuseColor.rgb * .55 + vec3(.85, .56, .42) * pow(1. - clamp(dot(normal, eye), 0., 1.), 2.) * .22) * mix(.4, 1., ao); }`)
      .replace('#include <aomap_fragment>', 'float gain = stone > .5 ? mix(kind == 0 ? .70 : .85, 1., smoothstep(7.5, 15., far)) : 1.; totalEmissiveRadiance *= mix(gain, 1., .3); reflectedLight.indirectDiffuse *= gain * ao * (1. - .45 * under); reflectedLight.directDiffuse *= gain * (1. - .35 * under); reflectedLight.indirectSpecular *= gain * ao * ao; reflectedLight.directSpecular *= gain * smoothstep(.1, .8, ao);')
      .replace('#include <fog_fragment>', 'if (kind == 0) gl_FragColor.rgb *= mix(.60, .98, smoothstep(.08, .85, own)) * mix(.66, 1., smoothstep(.1, 1.9, vW.y));   // rough rock: every plane its own grey, the lower half dark\nelse if (kind == 6) gl_FragColor.rgb *= mix(.66, .97, smoothstep(.15, .85, own));\nvec3 clear = gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, clear, .8 * smoothstep(7., 20., far));\n#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, vFx.x);\n#endif');
  };
  m.customProgramCacheKey = () => 'drum-heavy'; return m;
}

/** One shape of the file for the kit: one draw call (two with its shadow). */
export async function heavyShape(kit: Kit, node: string, max: number, shadow = false) {
  const from = ((await loadModel('drum/cast-obiecte')).part(node) as Mesh).geometry, g = new BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) g.setAttribute(k, from.getAttribute(k)); g.setIndex(from.index);
  const m = new Many(g, heavyMaterial(), max, shadow); kit.many.push(m); kit.root.add(m.mesh); return m;
}
/** Lowest point of a thing that has turned by an angle round its x axis: it rolls on its own corners. */
export function footing(m: Many) {
  const N = 96, out = new Float32Array(N), p = m.mesh.geometry.getAttribute('position');
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let low = 0; for (let j = 0; j < p.count; j++) low = Math.min(low, p.getY(j) * c - p.getZ(j) * s); out[i] = -low; }
  return (a: number) => { const x = ((a / (Math.PI * 2)) % 1 + 1) % 1 * N, i = Math.floor(x), k = x - i; return out[i % N] * (1 - k) + out[(i + 1) % N] * k; };
}
const AT = V();
/** Light of the lamps it passes; `jolt` of its stones; `foot` false = it hangs; `haze` 1 = still hidden in the distance. */
export function dress(m: Many, i: number, at: P3, f: Frame, jolt = 0, foot = true, haze = 0) {
  uTime.value = f.t % 600; let l = 0, r = 0, zl = 0, zr = 0;
  for (const q of f.v.lamps) { const d = q.z - at.z; if (q.lit <= 0 || d > 9 || d < -9) continue; const k = q.lit * (1 - Math.abs(d) / 9); /* lamp.side as Place: +1 = right on the screen = -x */ if (q.side < 0) { l += k; zl += k * d; } else { r += k; zr += k * d; } }
  AT.set(l ? zl / l : 0, r ? zr / r : 0, foot ? 0 : 1); m.sever(i, AT, 0); m.light(i, haze, clamp(l, 0, 1.2), clamp(r, 0, 1.2), jolt);
}
