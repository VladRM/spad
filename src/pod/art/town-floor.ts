/**
 * The floor of the bridge and of the round places: large polished slabs, dull bronze lines, on both sides a channel in which light runs. After src/solar/art/arena-floor.ts, but the mirror is not a second picture: balustrade, lamps,
 * towers, the blade and the lights of the living are found by following the mirrored ray (as in src/drum-nou/art/town-wet.ts). The joints lie between the three lanes, so that one sees which lane a thing comes down.
 * Forty units ahead it is dark, cool and quiet: there one must see what comes.
 */
import { MeshLambertMaterial } from 'three';
import { WET, WET_UNIFORMS } from '../../drum-nou/art/town-wet.ts';
import { GRADE } from '../../drum-nou/view/grade.ts';
import { SHARP } from '../../drum-nou/art/town-paint.ts';
import { FIRES, SKY } from '../../solar/art/arena-look.ts';
import { feel, GLOW, ICE, type TownUniforms } from './town-look.ts';

/** d = way to the next joint, id = of the slab, line = metal, vein = light, trench = where it lies, edge = darker border. */
const PATTERN = `
  if (place > .5) {
    float a = atan(q.x, q.y) / TAU + .5, r0 = 0., r1 = 1.5, n = 1.; if (rho > 6.42) { r0 = 6.42; r1 = 7.6; n = 36.; } else if (rho > 6.16) { r0 = 6.16; r1 = 6.42; n = 36.; } else if (rho > 4.8) { r0 = 4.8; r1 = 6.16; n = 24.; } else if (rho > 3.1) { r0 = 3.1; r1 = 4.8; n = 16.; } else if (rho > 1.5) { r0 = 1.5; r1 = 3.1; n = 8.; }
    float t = a * n + .5 * step(4., n) * step(r0, 5.), wide = .5 / n * TAU * rho; d = min(min(rho - r0, r1 - rho), n > 1.5 ? wide - abs(fract(t) - .5) / n * TAU * rho : 9.); if (r0 < .1) d = r1 - rho; id = vec2(mod(floor(t), n), r0 + 31.);
    line = seg(abs(rho - 1.5), .04) + .8 * seg(abs(rho - 3.1), .02) + seg(abs(rho - 4.8), .03) + seg(abs(rho - 6.10), .025) + seg(abs(rho - 6.48), .025); float q24 = abs(fract(a * 24.) - .5) * TAU / 24. * rho; if (rho > 4.95 && rho < 5.95) line += .8 * seg(q24, .10 * smoothstep(5.95, 4.95, rho));
    if (rho < 1.5) { float b = abs(fract(a * 16.) - .5) * 2., pt = rho - mix(.62, mix(1.36, .98, step(.5, fract(a * 8.))), 1. - b); line += .8 * (1. - smoothstep(-gPx, gPx, pt)) * step(.5, rho) + seg(abs(rho - .42), .03); d = min(d, min(abs(pt), abs(rho - .5))); id.x = step(pt, 0.); }
    trench = step(6.16, rho) * step(rho, 6.42); vein = trench * smoothstep(.02, .05, d) * step(.22, fract(a * 18.)); { float in_ = seg(abs(rho - 3.24), .028) * step(.16, fract(a * 16. + .08)) + seg(.5 / 8. * TAU * rho - abs(fract(a * 8.) - .5) / 8. * TAU * rho, .022) * step(1.75, rho) * step(rho, 2.85); vein = max(vein, .75 * min(1., in_)); line *= 1. - min(1., in_); } edge = .25 * smoothstep(6.4, 7.3, rho);
  } else {
    if (ax < 2.70) { float mid = step(ax, .85), y = P.y / 2.2 + .5 * mid, dy = (.5 - abs(fract(y) - .5)) * 2.2; d = min(dy, mid > .5 ? .85 - ax : min(ax - .85, 2.70 - ax)); id = vec2(mid > .5 ? 0. : sign(P.x), floor(y)); }
    else if (ax < 3.02) { trench = step(2.76, ax) * step(ax, 2.96); d = min(ax - 2.76, 2.96 - ax); vein = trench * smoothstep(.02, .05, d) * step(.09, fract(P.y / 2.2)); if (trench < .5) d = .05; id = vec2(7., 0.); line += 1. - trench; }
    else if (court > .5) { vec2 k = vec2(ax - 3.02, P.y - uGaps.w) / vec2(1.87, 1.4); k.y += .5 * step(1., mod(floor(k.x), 2.)); vec2 f_ = (.5 - abs(fract(k) - .5)) * vec2(1.87, 1.4); d = min(f_.x, f_.y); id = vec2((3. + floor(k.x)) * sign(P.x), floor(k.y)); line += seg(abs(ax - 8.63), .03) + seg(abs(P.y - uGaps.w - .42), .03); }
    else { float y = P.y / 1.1; d = (.5 - abs(fract(y) - .5)) * 1.1; id = vec2(9. * sign(P.x), floor(y)); edge = .4; }
    float band_ = abs(mod(P.y, 22.) - 11.); if (ax < 2.7) { line += .8 * seg(abs(band_ - .30), .025) + .8 * seg(band_ * .6 + abs(fract(P.x / .9 + .5) - .5) * .9 * .5, .09); if (band_ < .3) { d = .3 - band_; id = vec2(3., 1.); edge = .3; } }
  }`;
export function floorMaterial(s: TownUniforms) {
  const m = new MeshLambertMaterial({ color: '#ffffff', toneMapped: false, fog: false });
  m.onBeforeCompile = (o) => {
    Object.assign(o.uniforms, s.u, feel);
    o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    o.fragmentShader = o.fragmentShader.replace('#include <common>', `#include <common>
        #define TAU 6.2831853
        varying vec3 vAt; uniform vec3 uFront, uSunC, uUp, uDown, uSlab, uLine, uSunDir; uniform vec4 uArena, uGaps; uniform vec2 uGate; uniform float uWet, uT, uLamp, uSunK, uVeinK, uCity, uDim, uStorm; ${SKY} ${FIRES} ${GLOW} ${WET_UNIFORMS.replace('uFront', 'uUnused')} ${WET} ${GRADE}
        const vec3 ICE = ${ICE};
        float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float gPx; float seg(float x, float w) { return 1. - smoothstep(w, w + gPx, x); }`)
      .replace(/#include <lights_(lambert_fragment|fragment_begin|fragment_maps|fragment_end)>/g, '').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace('#include <opaque_fragment>', `
        vec2 P = vAt.xz, q = vec2(P.x, P.y - uArena.x); if (P.y > uGate.x + 14. || P.y > uGaps.x && P.y < uGaps.y || P.y > uGaps.z && P.y < uGaps.w) discard; float court = step(uGaps.w, P.y); /* the terrace before the gate */ gPx = max(length(dFdx(P)), length(dFdy(P))) * 1.1 + .002; float d = 9., line = 0., vein = 0., trench = 0., edge = 0., rho = length(q), ax = abs(P.x), place = step(rho, 7.3) * step(.5, uArena.y); if (place < .5 && ax > 3.35 && court < .5) discard; vec2 id = vec2(0.); { ${PATTERN} }
        vec3 v = vAt - cameraPosition; float far = length(v); v /= far; float thin = 1. / (1. + gPx * 9.), thinS = 1. / (1. + gPx * 3.5), seam = (1. - smoothstep(.016, .024 + gPx, d)) * thinS, worn = (1. - smoothstep(.02, .07 + gPx, d)) * thin * (1. - seam); line = clamp(line, 0., 1.);
        // hair-fine scratches, every plate brushed in a direction of its own
        float turnBy = (h2(id + 21.) - .5) * 1.1 + 1.2 * step(.8, h2(id + 4.)), cs = cos(turnBy), sn = sin(turnBy); vec2 S = vec2(P.x * cs + P.y * sn, P.y * cs - P.x * sn) + id * 1.7; float near1 = 1. - smoothstep(5., 17., far), scratch = near1 * smoothstep(.66, .86, texture2D(uGrain, S * vec2(1.9, .055)).g) * smoothstep(.45, .7, texture2D(uGrain, S * .21).r);
        vec4 A = texture2D(uGrain, P * .045 + id * .37), B = texture2D(uGrain, P.yx * .19 + .3), F = texture2D(uGrain, P * vec2(.93, .71)); float tone = h2(id + 3.1), big = A.r, mid2 = B.r, fine = F.g * thin;
        float shadow = getShadowMask(), foot = under(P), quiet = smoothstep(10., 34., far);
        vec3 a = uSlab * (.30 + .34 * tone) * (.74 + .30 * big + .24 * mid2 + .12 * fine); a = mix(a, a * vec3(1.12, 1., .92), step(.62, h2(id + 9.7)) * .7); a *= 1. + .55 * scratch; a *= 1. - edge; a = mix(a, uLine * (.36 + .4 * mid2) * mix(1., .6, quiet) * mix(vec3(1.), vec3(.55, .56, .74), place * .7), line); a *= 1. - .78 * seam; a = mix(a, a * 2.1 + .024, worn * .75); a = mix(a, vec3(.010, .018, .032), trench);
        vec4 g = glowAt(P.y); float woken = place > .5 ? max(.75 * max(g.b, g.a), uArena.z) : P.x < 0. ? g.b : g.a, wave = waveAt(P.y) * (1. - place);
        vec3 light = uUp * .40 + uFront * .12 + uSunC * (.62 - .16 * place) * uSunK * uSunDir.y * shadow; light *= foot; light += fires(vAt, vec3(0., 1., 0.));
        for (int k = 0; k < 2; k++) { float s = k == 0 ? -1. : 1., on = k == 0 ? g.r : g.g, o = P.x - s * 3.7; light += ICE * on * (1.9 * exp(-o * o * .42) + .25 * exp(-o * o * .07)) * foot; }
        light += vec3(1., .74, .42) * uGate.y * .9 * smoothstep(24., 0., uGate.x - P.y); vec3 c = a * light;
        // every slab leans a little; small waves on top
        vec2 tilt = (vec2(h2(id + 1.7), h2(id + 5.3)) - .5) * .034 + (vec2(B.r, A.g) - .5) * .030 + (F.rg - .5) * .018 * thin; vec3 n = normalize(vec3(tilt.x, 1., tilt.y)), r = reflect(v, n); r.y = abs(r.y) + .004;
        float f = 1. - max(0., -dot(v, n)); f *= f; float rough = clamp(.30 + .6 * mid2 + .3 * big - .35 * tone, 0., 1.), k = (.16 + .62 * f) * uWet * (1. - .55 * rough) * (1. - .95 * seam) * (1. - .6 * trench); k = mix(k, k * 1.25 + .06, line); k *= (1. + .5 * scratch) * mix(1., .80 + .40 * texture2D(uGrain, vec2(P.x * .30, P.y * 3.1)).g, near1); /* brushed across, so that long light lies in fine rungs */
        // the sky; the sun lies long on the slabs
        vec3 mir = skyCol(normalize(vec3(r.x, r.y * .42 + .03, r.z))) * mix(.62, .22, quiet); { float grey = dot(mir, vec3(.35, .45, .2)); mir = mix(mir, mix(vec3(grey), mir, .72) * .60 + uGlowC * .10 * (.4 + 1.2 * big), max(place, .5 * quiet)); } /* calm where golden signs lie */ vec2 toS = normalize(uSunAt.xz), toV = normalize(r.xz); float off = toV.x * toS.y - toV.y * toS.x, on = step(0., dot(toS, toV)); mir += uSunC * vec3(1., .80, .62) * uSunK * on * (2.6 * exp(-off * off * 420.) + .30 * exp(-off * off * 22.)) * smoothstep(.8, .05, r.y) * (.35 + .65 * shadow) * mix(1., .30, quiet) * (1. - .5 * uCity) * (1. - .55 * place);
        // what stands beside the road, standing on its head: balustrade with its little lights, above it the lamps; in the city the towers
        { vec3 full = r, c1 = reflect(v, normalize(vec3(tilt.x * .3, 1., tilt.y * .3))); c1.y = abs(c1.y) + .004; r = c1; float s = r.x < 0. ? -1. : 1., wall = place > .5 ? sqrt(max(0., 53. - q.y * q.y)) : 3.62, t = (wall - s * P.x) / max(abs(r.x), .0004), hz = P.y + r.z * t, y = r.y * t; if (t > 0. && t < 90.) { vec4 h = glowAt(hz); float w = s < 0. ? h.b : h.a, rail = .82 * smoothstep(1.45, .80, y) * (1. - .6 * smoothstep(.72, .66, y) * smoothstep(.34, .40, y));
            mir = mix(mir, uDown * .16 + uSlab * .14 + ICE * w * .05, rail); float post = smoothstep(.16, .08, abs(fract(hz / 5.5 + .5) - .5) * 5.5); mir += ICE * post * w * .7 * smoothstep(.95, .8, y) * smoothstep(.2, .3, y);
            float lod = log2(max(1., t * ${SHARP}. / 128. * .055)); mir += ICE * 1.9 * (s < 0. ? textureLod(uLamps, vec2(hz / 128., .5), lod).r : textureLod(uLamps, vec2(hz / 128., .5), lod).g) * smoothstep(4.6, 2.9, y) * smoothstep(.9, 2.2, y) * (1. - .5 * quiet);
            float tower = uCity * (1. - rail) * smoothstep(.30, .42, texture2D(uGrain, vec2(hz * .013, .37)).r + .25) * smoothstep(14., 8., y); vec3 dusk = uDown * .30 + uUp * .05; float pane = smoothstep(.62, .80, texture2D(uGrain, vec2(hz * .045, .71)).r) * smoothstep(7., 3., y); mir = mix(mir, dusk + vec3(1., .50, .13) * uLamp * .8 * pane, tower * .85); } r = full; }
        // the glowing panels of the posts: upright lights, one behind the other on both sides
        vec3 posts_ = vec3(0.); if (place < .5) { float first = (floor(P.y / 5.5) + 1.) * 5.5; for (int i = 0; i < 3; i++) for (int j = 0; j < 2; j++) { float s = j == 0 ? -1. : 1., pz = first + 5.5 * float(i); vec3 L = vec3(s * 3.45, .62, pz); vec4 h = glowAt(pz); vec3 l = L - vAt; posts_ += mix(vec3(1., .42, .085) * mix(.85, 1.15, j == 0 ? h.b : h.a), ICE, (j == 0 ? h.b : h.a) * uStorm) * streak(vAt, r, L, .042, .36) / (1. + .022 * dot(l, l)); } }
        vec3 own = posts_ * 3.4 * uLamp, near_ = vec3(0.); for (int i = 0; i < 6; i++) { vec4 o = uOrb[i]; if (o.w > 0.) { vec3 l = o.xyz - vAt; float d2 = dot(l, l); own += vec3(1., .66, .26) * o.w * streak(vAt, r, o.xyz, .05 + .10 / (1. + d2), .34) * 1.5; near_ += vec3(1., .62, .26) * o.w * .8 / (1. + d2 * .8); } }
        if (uBladeK > 0.) { vec3 b = onBlade(vAt, r), l = b - vAt; float d2 = dot(l, l); own += vec3(.30, .84, 1.) * uBladeK * streak(vAt, r, b, .075, .22) * 1.3; near_ += vec3(.20, .70, 1.) * uBladeK * .7 / (1. + d2 * 1.1); }
        c += a * near_ * 1.6; c += (mir * k + own * (.12 + .6 * k)) * foot;
        // light in the channels: dead glass, until it wakes; a wave runs through it when he strikes
        float beat = .5 + .5 * sin((place > .5 ? atan(q.x, q.y) * 6. : P.y * .8) - uT * 1.6); c += vein * mix(vec3(.012, .040, .052), ICE * (.62 + .16 * beat) * uVeinK, woken) * (1. + 1.4 * wave) * (1. - .45 * quiet); c += ICE * vein * wave * .5; float by = place > .5 ? abs(rho - 6.29) : abs(ax - 2.86); c += a * ICE * (woken * (.9 + .3 * beat) + 2.2 * wave) * 1.5 * exp(-by * 3.2) * (1. - .4 * quiet) + ICE * woken * .022 * exp(-by * 2.);
        c = inAir(c, vAt); gl_FragColor = vec4(roadGrade(c) * uDim, 1.);`);
  };
  m.customProgramCacheKey = () => 'pod-floor'; return m;
}
