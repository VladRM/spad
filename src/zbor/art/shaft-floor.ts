/**
 * The floors that the sun melts through: a round floor of stone with the sun of the tower laid into it, one geometry for all of them. Every corner knows its place between the edge of the hole (0) and the wall (1); the hole itself (middle, radius) is a number of the copy.
 *   who  middle of the hole x, y (from the axis), radius, chance       how  glow before 0..1, melted 0..1, broken 0..1, freed 0..1 (rise: a ring of light)
 *   whole     the plug lies in the hole; how.x lets its middle glow     melted    it is eaten away from the middle; a rim of liquid gold stays, drips hang from it, the joints round it glow
 *   broken    every slab for itself flies on and turns
 */
import { BufferAttribute, BufferGeometry, type IUniform } from 'three';
import { INK, K, Many, R } from './shaft-kit.ts';
import { solid, type Lights } from './shaft-paint.ts';

const CUTS = 24, THICK = 1.3, DROP = 3.4;
/** Liquid light, k = how hot 0..1. */
export const HEAT = 'vec3 heat(float k) { vec3 c = mix(vec3(.62, .10, .010), vec3(1., .34, .03), smoothstep(.0, .34, k)); c = mix(c, vec3(1.1, .62, .10), smoothstep(.30, .62, k)); return mix(c, vec3(1.3, 1.08, .56), smoothstep(.62, 1., k)); }';
function geometry() {
  const pos: number[] = [], nor: number[] = [], slab: number[] = [], quad: number[] = [], aux: number[] = [], tint: number[] = [], idx: number[] = []; let chance = 0;
  // place: [t, out] = share of the way to the wall, units beyond the edge of the hole; plug: t -1 .. 0
  const put = (t: number, o: number, q: number, z: number, n: readonly [number, number, number], s: readonly [number, number, number], u: number, v: number, w: number, h: number, kind: number, ao: number, c = INK.mauve) => { pos.push(t, q, z); nor.push(...n); slab.push(s[0], s[1], s[2], chance); quad.push(u, v, w, h); aux.push(ao, 0, chance, 0); tint.push(c.r, c.g, c.b, kind * 10 / 255); outs.push(o); return pos.length / 3 - 1; }, outs: number[] = [];
  const RIM = 1.0, rows: [number, number, number, number, number][] = [[-1, 0, -0.5, 0, 0], [-0.5, 0, 0, 0, 0], [0, 0, 0, RIM, 0.32], [0, RIM, 0.3, RIM * 0.7, 0], [0.3, RIM * 0.7, 0.64, RIM * 0.36, 0], [0.64, RIM * 0.36, 1, 0, 0]];
  rows.forEach(([t0, o0, t1, o1, high], r) => {
    const parts = r === 0 ? 8 : r === 1 ? 12 : CUTS; for (let i = 0; i < parts; i++) {
      chance = ((r * 31 + i * 17) * 0.61803) % 1; const off = r % 2 ? 0.5 : 0, q0 = (i + off) / parts * 2 * Math.PI, q1 = (i + 1 + off) / parts * 2 * Math.PI, m = (q0 + q1) / 2, s = [(t0 + t1) / 2, m, (o0 + o1) / 2] as const, wide = (q1 - q0) * (t1 <= 0 && r < 2 ? 2 : 4 + 12 * t1), long = r < 2 ? 1.5 : r === 2 ? RIM : 3.6, z = -high, cuts = r === 0 ? 3 : 2;
      for (let j = 0; j < cuts; j++) {
        const a = q0 + (q1 - q0) * j / cuts, b = q0 + (q1 - q0) * (j + 1) / cuts, u0 = wide * j / cuts, u1 = wide * (j + 1) / cuts; let k = put(t0, o0, a, z, [0, 0, -1], s, u0, 0, wide, long, K.MOSAIC, 1); put(t0, o0, b, z, [0, 0, -1], s, u1, 0, wide, long, K.MOSAIC, 1); put(t1, o1, b, z, [0, 0, -1], s, u1, long, wide, long, K.MOSAIC, 1); put(t1, o1, a, z, [0, 0, -1], s, u0, long, wide, long, K.MOSAIC, 1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        if (r === 2) { k = put(t1, o1, a, z, [1, 0, 0], s, u0, 0, wide, high, K.MOSAIC, 1); put(t1, o1, b, z, [1, 0, 0], s, u1, 0, wide, high, K.MOSAIC, 1); put(t1, o1, b, 0, [1, 0, 0], s, u1, high, wide, high, K.MOSAIC, 0.6); put(t1, o1, a, 0, [1, 0, 0], s, u0, high, wide, high, K.MOSAIC, 0.6); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
        // edges of the slab: seen when it flies
        if (r > 2) for (const [t, o, n] of [[t0, o0, -1], [t1, o1, 1]] as const) { k = put(t, o, a, 0, [n, 0, 0], s, u0, 0, wide, THICK, K.SLAB, 0.9); put(t, o, b, 0, [n, 0, 0], s, u1, 0, wide, THICK, K.SLAB, 0.9); put(t, o, b, THICK, [n, 0, 0], s, u1, THICK, wide, THICK, K.SLAB, 0.6); put(t, o, a, THICK, [n, 0, 0], s, u0, THICK, wide, THICK, K.SLAB, 0.6); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
      }
      if (r > 2) for (const [q, n] of [[q0, -1], [q1, 1]] as const) { const k = put(t0, o0, q, 0, [0, n, 0], s, 0, 0, long, THICK, K.SLAB, 0.9); put(t1, o1, q, 0, [0, n, 0], s, long, 0, long, THICK, K.SLAB, 0.9); put(t1, o1, q, THICK, [0, n, 0], s, long, THICK, long, THICK, K.SLAB, 0.6); put(t0, o0, q, THICK, [0, n, 0], s, 0, THICK, long, THICK, K.SLAB, 0.6); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    }
  });
  // the inner wall of the hole and the curtain of drips below it
  chance = 0; { const n = 48; let was = -1; for (let i = 0; i <= n; i++) { const q = i / n * 2 * Math.PI, k = put(0, 0, q, -0.32, [-1, 0, 0], [0, q, 0], q, 0, 9, THICK + DROP, K.MOSAIC, 0); put(0, 0, q, THICK + DROP, [-1, 0, 0], [0, q, 0], q, THICK + DROP, 9, THICK + DROP, K.MOSAIC, 0); if (was >= 0) idx.push(was, k, k + 1, was, k + 1, was + 1); was = k; } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(nor, (x) => x * 127), 3, true)); g.setAttribute('slab', new BufferAttribute(new Float32Array(slab), 4)); g.setAttribute('quad', new BufferAttribute(new Float32Array(quad), 4)); g.setAttribute('aux', new BufferAttribute(Uint8Array.from(aux, (x) => Math.round(x * 255)), 4, true)); g.setAttribute('tint', new BufferAttribute(Uint8Array.from(tint, (x) => Math.round(x * 255)), 4, true)); g.setAttribute('out1', new BufferAttribute(new Float32Array(outs), 1)); g.setIndex(idx); return g;
}
export const makeFloors = (l: Lights, most: number, more: Record<string, IUniform> = {}) => new Many(geometry(), solid(l, { more,
  varyings: `varying vec4 vF, vS; varying vec2 vM; ${HEAT}`,
  head: `attribute vec4 slab; attribute float out1; vec2 at(float t, float o, float q) { vec2 d = vec2(cos(q), sin(q)); return t < 0. ? who.xy + d * who.z * (1. + t) : mix(who.xy + d * (who.z + o), d * ${R.toFixed(1)}, t); }`,
  move: `{ vec2 g = at(position.x, out1, position.y), mid = at(slab.x, slab.z, slab.y), d = vec2(cos(position.y), sin(position.y)); vM = g; float br = how.z; p = vec3(g, position.z); n = vec3(d * normal.x + vec2(-d.y, d.x) * normal.y, normal.z);
    if (br > 0.) { float r1 = fract(slab.w * 7.7 + who.w), r2 = fract(slab.w * 13.1 + who.w * 3.), an = br * (3. + 7. * r1); vec3 ax = normalize(vec3(r1 - .5, r2 - .5, r1 * r2 - .3)), c = vec3(mid, .6), v = p - c; float s = sin(an), co = cos(an); v = v * co + cross(ax, v) * s + ax * dot(ax, v) * (1. - co); n = n * co + cross(ax, n) * s + ax * dot(ax, n) * (1. - co); vec2 away = normalize(mid - who.xy * .5 + .01); /* never through the lower middle: there he is */ away = normalize(vec2(away.x + (away.y < 0. ? sign(away.x + .001) * 1.2 : 0.), away.y)); p = c + v * (1. - .75 * br * br) * (aux.x < .01 ? 0. : 1.); p.xy += away * br * (2. + 9. * r2); p.z += br * (14. + 30. * r1); }
    vS = vec4(position.x, length(g - who.xy), position.z, aux.x); vF = how; if (slab.x < 0. && how.y > .995) p = vec3(0., 0., -1e5); }`,
  cut: `{ /* it dissolves just before the eye: it may never cover the hero, the sun and the dragon */ float at = vW.z - cameraPosition.z - 6.5 * uHush; /* sooner in a grab: nothing between the eye and the jaws */ if (at < 8. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > smoothstep(3.4, 8., at)) discard; }
        float gone = 0., edge = vS.y - vWho.z; bool drip = vK == 15. && vA.x < .01;
        if (vK == 15.) { if (drip) { if (vF.y < .8) discard; float q = vQ.x * 3.3422, i = floor(q), f = fract(q) - .5, a = h2(vec2(i, vWho.w * 99.)), b = h2(vec2(i + 9., vWho.w * 99.)), w = .20 + .16 * b, x = min(1., abs(f + .3 * (a - .5) * .5) / w), len = .75 + .25 * sin(vQ.x * 7. + vWho.w * 40.) + (a > .25 ? smoothstep(3., 20., vW.z - cameraPosition.z) * (.4 + 1.5 * b * (.8 + .2 * sin(uTime * 2. + a * 20.))) * sqrt(1. - x * x) : 0.); if (vQ.y > len * mix(1., .35, vF.w)) discard; gone = vQ.y / len; }
          else if (vS.x < -.0005 && vF.y > 0. && vS.y < vWho.z - .001) { float w = (texture2D(uGrain, vM * .11).r - .5) * .5; if (vS.y / vWho.z + w * (1. - vF.y) < vF.y * 1.12) discard; } }`,
  paint: `if (k == 15.) { 
          float px2 = fwidth(vM.x) + fwidth(vM.y) + .002, melted = smoothstep(.1, .8, vF.y), freed = vF.w; vec3 li = lightAt(vW, n); 
          if (drip) { float s = texture2D(uGrain, vec2(vQ.x * 1.3, vQ.y * .09 - uTime * .22)).r; c = heat(clamp(1.05 - .75 * gone + .5 * (s - .5), .12, 1.)); }
          else {
            /* the floor: the sun of the tower in gold, round it rings of violet and blue tiles */
            float r = length(vM), an = atan(vM.y, vM.x) / 6.2831853, ray = abs(fract(an * 16.) - .5) * 2.; vec3 a = mix(vec3(.135, .085, .235), vec3(.20, .13, .31), h2(floor(vec2(an * 48., r * .8)) + 3.)); float gold = 0.;
            float in_ = step(r, 3.4), star = step(3.7, r) * (1. - smoothstep(0., px2 * .5 + .03, r - 3.7 - 5.6 * pow(1. - ray, 1.25) * (.72 + .28 * step(.5, fract(an * 8.)))));
            gold = 0.; { /* its rays are laid of small golden tiles, darker towards the edge, with a line of gold round them */ float s0 = 3.7 + 5.6 * pow(1. - ray, 1.25) * (.72 + .28 * step(.5, fract(an * 8.))), in2 = s0 - r, tile = h2(floor(vec2(r * 2.2, an * 16. * 9.))); vec3 g0 = mix(vec3(.38, .115, .05), vec3(.80, .36, .05), tile * .7 + .3 * smoothstep(9., 4., r)); a = mix(a, g0, star); float ln = star * (1. - smoothstep(.10, .16 + px2, in2)); vec2 c2 = vec2(r * 1.55, an * 40.); vec3 g1 = mix(vec3(.62, .24, .04), vec3(.98, .55, .10), h2(floor(vec2(c2.x, c2.y + .5 * floor(c2.x))))); a = mix(a, g1 * (.55 + .45 * step(.12, fract(c2.x))), in_); a = mix(a, vec3(.95, .62, .18), ln); } float band = step(10.1, r) * step(r, 12.9); a = mix(a, mix(vec3(.10, .07, .42), vec3(.03, .25, .36), step(.5, fract(an * 24.))), band * .85); float dia = abs(fract(an * 24.) - .5) * 24. * .25 + abs(r - 11.5) * .8; gold = max(gold, band * (1. - smoothstep(.55, .55 + px2, dia))); float lines = (1. - smoothstep(.12, .12 + px2, abs(r - 10.))) + (1. - smoothstep(.12, .12 + px2, abs(r - 13.))) + (1. - smoothstep(.10, .10 + px2, abs(r - 3.55)));
            a = mix(a, vec3(.52, .27, .055), gold); a = mix(a, vec3(.80, .50, .13), min(1., lines)); a = mix(a, a * vec3(.44, .46, .80), max(max(star, in_), min(1., gold + lines) * .6)); /* old gold: only the hole may shine */ a *= .82 + .4 * texture2D(uGrain, vM * .09).r; a *= .85 + .3 * vA.z;
            float w = 1. + vS.x * 2., joint = min(min(vQ.x, vQ.z - vQ.x), min(vQ.y, vQ.w - vQ.y)), jp = fwidth(joint) + .002; c = a * li * 1.05; float dark = 1. - smoothstep(.04, .07 + jp, joint); c *= 1. - .75 * dark / (1. + jp * 4.); c += a * li * .6 * (1. - smoothstep(.12, .16 + jp, joint)) * (1. - dark) / (1. + jp * 5.);
            float near2 = exp(-max(0., edge) * .55), hot = max(vF.x * .8, melted) * (1. - freed); float crack = (1. - smoothstep(.02, .10 + jp, joint)); c += heat(.25 + .6 * near2) * crack * near2 * hot * 2.; c += heat(.35) * hot * near2 * .30;

            float lip = .55 + .30 * (texture2D(uGrain, vM * .21 + uTime * .01).r - .5) * 2.; float rim = 1. - smoothstep(lip - .08, lip + .08 + px2, edge); vec3 melt_ = heat(clamp(.98 - .75 * max(0., edge) + .25 * (texture2D(uGrain, vM * .3 - uTime * .03).r - .5), 0., 1.)); c = mix(c, melt_, rim * melted * step(0., vS.x) * (1. - freed));
            float raised = step(abs(vS.x), .001) * step(0., edge) * step(edge, 1.02); c += vec3(.42, .24, .06) * li * raised * (1. - rim * melted) * .8;
            /* the plug grows hot from the middle; then a bright line runs outwards and eats it */
            if (vS.x < -.0005 && edge < 0.) { float q = -edge / vWho.z, burn = clamp(vF.x * 1.5 - (1. - q) * .7, 0., 1.) + smoothstep(.22, 0., abs(1. - q - vF.y * 1.12)) * step(.01, vF.y); c = mix(c, heat(clamp(burn, 0., 1.)), smoothstep(.02, .35, burn)); }
            c = mix(c, mix(vec3(1., .70, .22), vec3(.45, 1.02, 1.15), step(.5, fract(vWho.w * 7.))) * (1. - smoothstep(.1, .75, edge)) + a * li, freed); c += freed * wake * mix(vec3(1., .62, .2), vec3(.3, .85, 1.), step(.5, fract(vWho.w * 7.))) * exp(-max(0., edge) * 1.2) * .7;
          }
          hold = .75; }`,
}), most);
