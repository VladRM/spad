/**
 * What the things on the way to the gate are made of (blender/punte_lucruri.py): one material that paints stone, mortar, bark, sawn wood, timber, iron, bronze, rope, sackcloth and sailcloth from what every point knows.
 * color = occlusion, wear of the edge, chance of the piece, kind / 10; uv = along and across the grain. Of an instance (Many): aTint = its colour, aFx.x = how deep in the haze (1 when it appears).
 * Light: the sun of the evening stands ahead at the right, so every edge on that side and on top burns warm; the lanterns warm both flanks; below it is dark and damp.
 */
import { MeshStandardMaterial } from 'three';
import { light } from './look.ts';

const PAINT = `
  float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
let shared: MeshStandardMaterial | null = null;
export function thingMaterial() {
  if (shared) return shared; const m = shared = new MeshStandardMaterial({ roughness: 0.9 }); m.name = 'punte-things';
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = light.glow;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 color; varying vec4 vD; varying vec3 vO, vW, vTint; varying vec2 vG; varying float vHaze;
      #ifdef USE_INSTANCING
        attribute vec4 aFx; attribute vec3 aTint;
      #endif`).replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq = vec4(transformed, 1.); vD = color; vO = position; vG = uv; vTint = vec3(1.); vHaze = 0.;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; vTint = aTint; vHaze = aFx.x;
        #endif
        vW = (modelMatrix * wq).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vD; varying vec3 vO, vW, vTint; varying vec2 vG; varying float vHaze; uniform float uGlow; ${PAINT}`)
      .replace('#include <color_fragment>', `
        int kind = int(vD.a * 10. + .5); float ao = vD.r, wear = vD.g, own = vD.b, far = length(vViewPosition), px = length(fwidth(vO)), near = 1. - smoothstep(.012, .05, px), rough = .9, metal = 0., h = 0., thin = 0., b = n3(vO * 5.5 + own * 17.), g = n3(vO * 24.); vec3 c;
        if (kind == 0) {            // dressed stone of the bridge: every block its own grey, chisel strokes, light broken edges, moss
          c = mix(vec3(.010, .009, .026), vec3(.044, .036, .070), own); float stroke = n3(vec3(vO.x * 3. + vO.y * 9., vO.y * 3. - vO.x * 9., vO.z * 5.)); c *= .80 + .26 * b + .20 * g * near + .14 * stroke; c = mix(c, c * vec3(1.25, 1.02, .80), smoothstep(.5, .75, b) * .6);
          float pit = smoothstep(.66, .74, n3(vO * 13. + 5.)) * near; c *= 1. - .35 * pit; float lip = smoothstep(.35, .75, wear + (g - .5) * .5); c = mix(c, vec3(.120, .090, .120) * (.8 + .4 * b), lip * .8);
          float moss = smoothstep(.66, .73, n3(vO * 2.3 + 11.) + .16 * (g - .5)) * smoothstep(-.2, .5, b); c = mix(c, mix(vec3(.040, .062, .008), vec3(.125, .155, .020), g), moss * .92); h = g * .005 + stroke * .004 - pit * .012 + moss * g * .02;
        } else if (kind == 6) {     // mortar: pale, crumbly
          c = mix(vec3(.24, .150, .085), vec3(.46, .31, .185), b) * (.72 + .45 * g); h = g * .012 + b * .01;
        } else if (kind == 1) {     // bark: long plates, black grooves, a breath of moss on some
          float f = n3(vec3(vG.x * 2.4, vG.y * 15., 1.7)); c = mix(vec3(.022, .008, .006), mix(vec3(.105, .040, .019), vec3(.175, .070, .032), own), smoothstep(.10, .75, wear)); c *= .78 + .42 * f; c = mix(c, vec3(.215, .105, .055), smoothstep(.80, 1., wear) * .5); float moss = smoothstep(.62, .70, n3(vO * vec3(1.6, 3., 3.) + 4.) + .12 * (g - .5)); c = mix(c, mix(vec3(.040, .060, .008), vec3(.120, .150, .020), g), moss * .8); h = f * .008;
        } else if (kind == 2) {     // sawn or broken wood: year rings, a dark heart
          float r = length(vG), w = r + .012 * n3(vec3(vG * 9., 2.)), q = fwidth(w) * 62., ring = mix(.5 + .5 * sin(w * 195.), .5, smoothstep(.5, 1.6, q)); c = mix(vec3(.62, .37, .16), vec3(.33, .16, .06), ring * .8) * (.82 + .32 * b); c = mix(c, vec3(.36, .19, .09), smoothstep(.05, .0, r)); h = -ring * .004;
        } else if (kind == 3) {     // timber: grain, knots, rubbed edges
          float w = n3(vec3(vG.x * .9, vG.y * 3., own * 9.)); vec2 k = vec2(fract(vG.x * .8 + own * 7.) - .5, fract(vG.y * 3.1 + own * 3.) - .5); float knot = exp(-dot(k * vec2(3.2, 2.2), k * vec2(3.2, 2.2)) * 14.) * step(.45, fract(own * 13.7)), f = mix(.5, n3(vec3(vG.x * 1.7, (vG.y + w * .07 + knot * .05) * 46., own * 5.)), 1. - smoothstep(.4, .9, fwidth(vG.y) * 46.)), split = smoothstep(.70, .78, n3(vec3(vG.x * 1.1, vG.y * 24., own * 31.)));
          c = mix(vec3(.070, .021, .010), vec3(.235, .084, .030), clamp(f * .75 + (own - .5) * .6 + .15, 0., 1.)); c = mix(c, vec3(.018, .007, .005), max(split * .8, knot * .75)); c = mix(c, vec3(.44, .215, .090), smoothstep(.45, 1., wear + (f - .5) * .7) * .72); h = f * .009 - split * .016;
        } else if (kind == 4) {     // iron: hammered, a breath of rust
          c = mix(vec3(.040, .038, .055), vec3(.085, .080, .105), g); c = mix(c, vec3(.13, .045, .018), smoothstep(.52, .78, b) * .6); c = mix(c, vec3(.26, .24, .27), smoothstep(.4, 1., wear + (g - .5) * .6) * .6); rough = .45 + .3 * b; metal = .4; h = g * .006;
        } else if (kind == 8) {     // bronze: warm, dark in its corners, bright on its edges
          c = mix(vec3(.26, .092, .010), vec3(.52, .215, .026), smoothstep(.2, .8, b * .6 + g * .4)); c = mix(vec3(.075, .027, .010), c, smoothstep(.25, .9, ao)); c = mix(c, vec3(.12, .20, .15), smoothstep(.66, .82, n3(vO * 7. + 31.)) * .45); c = mix(c, vec3(.95, .56, .17), smoothstep(.55, 1., wear) * .38); rough = .36 + .25 * b; metal = .45; h = g * .004;
        } else if (kind == 7) {     // sackcloth: weave, a band of colour, flour where it is worn; own > .95: flour itself
          float weave = mix(.5, .5 + .25 * sin(vG.x * 230.) + .25 * sin(vG.y * 420.), near), dust = smoothstep(.48, .72, n3(vO * 3.2 + own * 40.)); c = mix(vec3(.46, .29, .155), vec3(.62, .43, .25), own) * (.86 + .16 * weave) * (.80 + .28 * b); float band = smoothstep(.02, .0, abs(vG.x + .28) - .085) * step(fract(own * 5.3), .62); c = mix(c, vec3(.30, .040, .028) * (.75 + .4 * weave), band * .85); c = mix(c, vec3(.78, .66, .52), dust * .45); c *= mix(.72, 1., 1. - .5 * wear);
          if (own > .95) c = vec3(.98, .93, .86) * (.88 + .16 * g); h = weave * .003 + b * .012; thin = .25;
        } else if (kind == 9) {     // sailcloth: long threads, stains, frayed dark edges; the low sun shines through
          float th = n3(vec3(vG.x * 60., vG.y * 6., 2.)) * .5 + n3(vec3(vG.x * 6., vG.y * 60., 5.)) * .5, stain = n3(vO * vec3(1.7, 2.6, 1.) + own * 20.); c = mix(vec3(.46, .26, .115), vec3(.70, .47, .245), stain) * (.80 + .30 * mix(.5, th, near)); c = mix(c, vec3(.25, .115, .055), smoothstep(.62, .80, n3(vO * 3.1 + own * 9.)) * .55); if (own > .30 && own < .62) c *= vec3(.62, .17, .13); h = th * .004; thin = 1.; if (own < .03) { c = mix(vec3(.05, .02, .015), vec3(1.6, .42, .06), smoothstep(.45, .75, n3(vO * 14.))); thin = 0.; }
        } else { float f = n3(vec3(vG.x * .35 + vG.y * 2., vG.y * 6. + vG.x * .9, 3.)); c = mix(vec3(.080, .027, .010), vec3(.50, .235, .080), smoothstep(.1, .9, wear)) * (.74 + .4 * f); h = f * .002; }
        float foot = 1. - smoothstep(.0, .5, vW.y); c *= 1. - .34 * foot; c *= mix(.24, 1., smoothstep(.05, .9, ao)); diffuseColor.rgb = c * vTint;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <normal_fragment_maps>', `{ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 q = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * 2.2 * near; float most = abs(det) * .9, l = length(q); normal = normalize(abs(det) * normal - q * min(1., most / max(l, 1e-9))); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 wn = inverseTransformDirection(normal, viewMatrix), eye = normalize(vViewPosition); float edge = pow(1. - clamp(dot(normal, eye), 0., 1.), 2.4), open = smoothstep(.15, .8, ao), sun = clamp(dot(wn, normalize(vec3(-.62, .52, .60))) * .7 + .3, 0., 1.);
          totalEmissiveRadiance += vec3(1., .50, .20) * edge * sun * open * .85 + vec3(.42, .24, .62) * edge * (1. - sun) * open * .16;                                          // contour
          totalEmissiveRadiance += diffuseColor.rgb * open * (vec3(1., .70, .46) * .34 * smoothstep(.2, .95, wn.y) + vec3(1., .58, .24) * .30 * uGlow * abs(wn.x) + vec3(.62, .50, .78) * .20); if (kind == 3 || kind == 1 || kind == 8) totalEmissiveRadiance += vec3(1., .56, .24) * smoothstep(.55, 1., wn.y) * open * (.10 + .22 * smoothstep(.5, 1., wear)) * smoothstep(3., 14., far);    // sky, lanterns, the air; from afar the upper edge of wood and bronze is drawn in light
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .62, .34) * thin * .30; }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(.55, 1., smoothstep(.1, .7, ao)); reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directSpecular *= smoothstep(.1, .8, ao);')
      .replace('#include <fog_fragment>', 'vec3 clear = gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, clear, .75);\n#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, vHaze);\n#endif');
  };
  m.customProgramCacheKey = () => 'punte-things'; return m;
}
