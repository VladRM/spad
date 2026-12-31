/** The ground: stones, joints and wear are drawn, nothing is modelled. Lambert, so that shadow and the light of the sword fall on it; lamps are reflected by looking along the mirrored ray into the strip of lamps (town-paint.ts). */
import { MeshLambertMaterial } from 'three';
import { ROAD } from '../types.ts';
import { AIR, LAMPS, type Uniforms } from './town-paint.ts';

export function groundMaterial(u: Uniforms) {
  const m = new MeshLambertMaterial({ color: '#ffffff' });
  m.onBeforeCompile = (s) => {
    for (const k of ['uHaze', 'uSun', 'uFog', 'uDawn', 'uCalm', 'uLamps', 'uGlow', 'uNoise', 'uArena', 'uWon', 'uOpen', 'uGateZ', 'uShare', 'uT', 'uUp', 'uHero']) s.uniforms[k] = u[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt; ${AIR} ${LAMPS} uniform vec4 uArena; uniform float uWon, uOpen, uGateZ, uShare, uT; uniform vec3 uUp, uHero;
        float wet_, joint_, ring_, tone_; vec4 n1, n2;`)
      .replace('#include <color_fragment>', `
        vec2 P = vAt.xz; float px = max(length(dFdx(P)), length(dFdy(P))), thin = 1. / (1. + px * 9.); n1 = texture2D(uNoise, P * .06); n2 = texture2D(uNoise, P.yx * .27);
        vec2 q = vec2(P.x, P.y - uArena.x); float rho = length(q), place = step(rho, 7.25 * uArena.y) * step(.02, uArena.y), ax = abs(P.x), road = step(ax, ${(ROAD / 2).toFixed(2)}); ring_ = 0.; vec3 c; float d_, gap = .014 + .012 * n2.g; vec2 edge;
        if (place > .5) {
          float r0 = 0., r1 = 2.1, many = 1.; if (rho > 6.72) { r0 = 6.72; r1 = 7.6; many = 28.; } else if (rho > 6.06) { r0 = 6.06; r1 = 6.72; many = 12.; ring_ = 1.; } else if (rho > 4.5) { r0 = 4.5; r1 = 6.06; many = 20.; } else if (rho > 3.2) { r0 = 3.2; r1 = 4.5; many = 14.; } else if (rho > 2.1) { r0 = 2.1; r1 = 3.2; many = 9.; }
          float an = atan(q.x, q.y), tn = an / 6.28318 * many + fract(r0 * 3.7), cell = floor(tn), ac = (fract(tn) - .5) * 6.28318 / many * rho, wd = 3.14159 / many * rho, dr = min(rho - r0, r1 - rho), da = many > 1.5 ? wd - abs(ac) : 9.; if (r0 < .1) dr = r1 - rho; d_ = min(dr, da); tone_ = h2(vec2(cell + (cell < 0. ? many : 0.), r0)); edge = dr < da ? q / max(rho, .01) * (rho - r0 < r1 - rho ? -1. : 1.) : vec2(q.y, -q.x) / max(rho, .01) * sign(ac);
        } else if (road > .5) {
          // rows of long stones, shifted against each other; every third row is made of small ones
          float row = floor(P.y / 1.24), fy = fract(P.y / 1.24) * 1.24, n = mod(row, 3.) < .5 ? 5. : 3., w = 6.4 / n, x = P.x + 3.2 + (h1(row) - .5) * w * .9, i = floor(x / w); x -= i * w; float dx = min(x, w - x), dy = min(fy, 1.24 - fy); d_ = min(dx, dy); tone_ = h2(vec2(i, row)); edge = dx < dy ? vec2(x < w * .5 ? -1. : 1., 0.) : vec2(0., fy < .62 ? -1. : 1.); d_ = min(d_, ${(ROAD / 2).toFixed(2)} - ax);
        } else { vec2 b = vec2(P.x / .82, P.y / .82); b.y += .5 * mod(floor(b.x), 2.); vec2 f = (.5 - abs(fract(b) - .5)) * .82; d_ = min(f.x, f.y); tone_ = h2(floor(b)); edge = vec2(0.); }
        joint_ = (1. - smoothstep(gap, gap + .022 + px * 1.3, d_)) * thin; float slope = dot(edge, vec2(-.5, .86)) * (1. - smoothstep(gap + .02, gap + .10, d_)) * (1. - joint_) * thin;
        vec3 stone = vec3(.066, .060, .100) * (.80 + .36 * tone_) * (.84 + .34 * n1.r) * (.90 + .20 * n2.g); stone = mix(stone, stone * vec3(1.13, 1.0, .94), step(.7, tone_)); if (place > .5) stone *= 1.12 + .30 * smoothstep(3.4, 1.2, rho); if (road < .5 && place < .5) stone *= .55 * mix(1., .62, smoothstep(4.5, 5.6, ax));
        c = stone; if (ring_ > .5) { c = vec3(.125, .072, .045) * (.72 + .5 * n1.g) * (.8 + .3 * n2.r); float ba = (fract(atan(q.x, q.y) / .523599 + .5) - .5) * .523599; vec2 bp = vec2(sin(ba) * rho, cos(ba) * rho - 6.39); float bo = length(bp); c *= 1. - .5 * (1. - smoothstep(.17, .26, bo)) * smoothstep(.13, .16, bo); float head = 1. - smoothstep(.15, .15 + px * 1.5, bo); c = mix(c, vec3(.19, .115, .07) * (1. + clamp(dot(bp, vec2(-.6, .9)) * 3., -.4, .6)), head); }
        c *= 1. + slope * .55; c *= 1. - .55 * joint_;
        // the way most feet took is worn smooth; puddles where the stones have sunk
        float worn = exp(-P.x * P.x * .16) * road; c *= 1. + .10 * worn * (n1.g - .3); wet_ = smoothstep(.52, .66, n1.b * .7 + n2.r * .3) * (1. - joint_); c *= 1. - .22 * wet_;
        c *= mix(1., .80, smoothstep(5.2, 7.3, rho) * place); c = mix(c, c * vec3(.25, .6, 1.2), ring_ * uArena.z); diffuseColor.rgb *= c;`)
      .replace('#include <emissivemap_fragment>', `
        { vec3 v = vAt - cameraPosition; float dist = length(v); v /= dist; vec3 r = vec3(v.x, -v.y, v.z); float graze = 1. + v.y; graze *= graze * graze; float rough = (.55 + .75 * tone_) * (.55 + .9 * n2.g) * (1. - .85 * joint_) * (1. + 1.3 * wet_); vec4 g = glowAt(P.y); vec3 lit = vec3(0.), shine = vec3(0.);
          for (int k = 0; k < 2; k++) { float s = k == 0 ? -1. : 1., t = (s * 3.45 - P.x) / (abs(r.x) < .0004 ? .0004 : r.x), pool = k == 0 ? g.r : g.g, wake = max(k == 0 ? g.b : g.a, .28 * uShare), o = abs(P.x - s * 3.35); if (place > .5) o *= .8;
            lit += BLUE * pool * exp(-o * o * .17) * 1.7 + WARM * wake * exp(-max(0., 4.9 - s * P.x) * .55) * (.55 + .7 * texture2D(uNoise, vec2(P.y * .11, s)).g) * 1.0;
            if (t > 0. && t < 90. && place < .5) { float hz = P.y + r.z * t, y = r.y * t, up_ = (y - 3.4) / (.7 + .20 * t), l = textureLod(uLamps, vec2(hz / ${'128.'}, .5), log2(max(1., t * .34)))[k] * 2.; shine += mix(BLUE, vec3(1.), .25) * l * exp(-up_ * up_) * 2.2 / (1. + t * .035);
              float w = glowAt(hz)[k == 0 ? 2 : 3], b = texture2D(uNoise, vec2(hz * .16, s * .3)).g; shine += WARM * w * smoothstep(.42, .75, b) * smoothstep(.4, 2., y) * smoothstep(8., 4., y) * .17; } }
          if (place > .5) { float away = (7. - rho); lit += BLUE * uWon * (exp(-away * away * .10) * 1.5 + .16); shine += BLUE * uWon * (.10 + ring_ * .5); }
          totalEmissiveRadiance += diffuseColor.rgb * lit * 2.3 + shine * graze * rough * .62 + air(r) * graze * rough * (.10 + .30 * wet_ + .22 * uDawn);
          // the ring wakes up in light blue when he has won
          totalEmissiveRadiance += ring_ * uArena.z * vec3(.08, .52, .86) * (.55 + .35 * n1.g) * (1. - joint_);
          float gz = uGateZ - P.y; if (gz > -9. && gz < 40.) { float spread = 3.4 + max(0., gz) * .22, k = uOpen * (1. - smoothstep(spread * .55, spread, ax)) * exp(-max(0., gz) * .085); totalEmissiveRadiance += (diffuseColor.rgb * 5. + .02 * rough) * k * vec3(1., .72, .62); } }`)
      .replace('#include <colorspace_fragment>', `{ vec3 v = vAt - cameraPosition; float d = length(v); float mist = smoothstep(10., 19., abs(vAt.x) + 5. * (n1.r - .5)); gl_FragColor.rgb = mix(gl_FragColor.rgb, air(v / d) * (.86 + .5 * (texture2D(uNoise, vAt.xz * .02 + vec2(uT * .006, 0.)).r - .4)), max(fog(d), mist * .96)); gl_FragColor.rgb = calm(gl_FragColor.rgb, v); }\n#include <colorspace_fragment>`).replace('#include <fog_fragment>', '');
  };
  m.customProgramCacheKey = () => 'drum-ground'; m.fog = false; return m;
}
