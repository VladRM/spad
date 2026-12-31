/** The ground: slabs, joints, gutters and wear are drawn, nothing is modelled (town-wet.ts). Lambert, so that shadow and the light of the sword fall on it; lamps and windows are reflected by looking along the mirrored ray into the strips of light (town-paint.ts). */
import { BufferGeometry, Float32BufferAttribute, MeshLambertMaterial, ShaderMaterial } from 'three';
import { ROAD } from '../types.ts';
import { AIR, LAMPS, OUT, type Uniforms } from './town-paint.ts';
import { RIFT } from './town-gap.ts';
import { STONES, WET, wet, WET_UNIFORMS } from './town-wet.ts';

const HALF = (ROAD / 2).toFixed(2);
export function groundMaterial(u: Uniforms) {
  const m = new MeshLambertMaterial({ color: '#ffffff' });
  m.onBeforeCompile = (s) => {
    for (const k of ['uHaze', 'uSun', 'uFog', 'uDawn', 'uCalm', 'uLamps', 'uGlow', 'uNoise', 'uArena', 'uWon', 'uOpen', 'uGateZ', 'uShare', 'uT', 'uUp', 'uHero', 'uGaps']) s.uniforms[k] = u[k];
    Object.assign(s.uniforms, wet);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt; ${AIR} ${LAMPS} ${WET_UNIFORMS} ${STONES} ${WET} ${RIFT} uniform vec4 uArena; uniform float uWon, uOpen, uGateZ, uShare, uT; uniform vec3 uUp, uHero;
        float wet_, joint_, ring_, tone_, dark_, edge_; vec4 n1, n2, n3; vec3 up_, flat3;`)
      .replace('#include <color_fragment>', `
        vec2 P = vAt.xz, fw = max(abs(dFdx(P)), abs(dFdy(P))); float px = max(fw.x, fw.y); if (rift(P)) discard; n1 = texture2D(uNoise, P * .06); n2 = texture2D(uNoise, P.yx * .27); n3 = texture2D(uNoise, P * vec2(1.13, .97));
        vec2 q = vec2(P.x, P.y - uArena.x); float rho = length(q), place = step(rho, 7.25 * uArena.y) * step(.02, uArena.y), ax = abs(P.x), road = step(ax, ${HALF}), gutter = 0.; ring_ = 0.; vec3 c; float d_, gap = .007 + .007 * n1.g, bev = .085; vec2 edge;
        if (place > .5) {
          float r0 = 0., r1 = 2.1, many = 1.; if (rho > 6.72) { r0 = 6.72; r1 = 7.6; many = 28.; } else if (rho > 6.06) { r0 = 6.06; r1 = 6.72; many = 12.; ring_ = 1.; } else if (rho > 4.5) { r0 = 4.5; r1 = 6.06; many = 20.; } else if (rho > 3.2) { r0 = 3.2; r1 = 4.5; many = 14.; } else if (rho > 2.1) { r0 = 2.1; r1 = 3.2; many = 9.; }
          float an = atan(q.x, q.y), tn = an / 6.28318 * many + fract(r0 * 3.7), cell = floor(tn), ac = (fract(tn) - .5) * 6.28318 / many * rho, wd = 3.14159 / many * rho, dr = min(rho - r0, r1 - rho), da = many > 1.5 ? wd - abs(ac) : 9.; if (r0 < .1) dr = r1 - rho; tone_ = h2(vec2(cell + (cell < 0. ? many : 0.), r0));
          vec2 er = q / max(rho, .01) * (rho - r0 < r1 - rho && r0 > .1 ? -1. : 1.), ea = vec2(q.y, -q.x) / max(rho, .01) * sign(ac), o = max(.09 - vec2(dr, da), 0.); float l = length(o); d_ = l > .0001 ? .09 - l : min(dr, da); edge = l > .0001 ? (er * o.x + ea * o.y) / l : dr < da ? er : ea;
        } else {
          vec2 w = P + (texture2D(uNoise, P * .19).rg - .5) * .07; Slab a;                       // no edge is quite straight
          if (ax < 2.80) { a = slab(w, .98, 1.42, 0., .46); float to = 2.80 - ax; if (to < a.d) { a.d = to; a.n = vec2(sign(P.x), 0.); } }
          else if (road > .5) { gutter = 1.; a = slab(vec2(P.y, P.x), 40., 1.05, sign(P.x) * 5. + 40., 0.); float i = ax - 2.80, o = 3.17 - ax; a.d = min(a.d, min(i, o)); if (a.d >= min(i, o)) a.n = vec2(sign(P.x) * (i < o ? -1. : 1.), 0.); else a.n = a.n.yx; bev = .06; }
          else { a = slab(w.yx, .74, .92, 23., .3); a.n = a.n.yx; bev = .06; }
          d_ = a.d; edge = a.n; tone_ = a.id; }
        // small chips along the edges
        d_ -= .012 * smoothstep(.50, .80, n2.g * .6 + n1.g * .4) * (1. - ring_); float fe = dot(abs(edge), fw), near_ = 1. / (1. + px * 14.);
        joint_ = seam(d_, gap, fe);
        float slope = (1. - smoothstep(gap * .6, gap + bev, d_)) / (1. + fe * 11.), rim = smoothstep(gap + .010, gap + .026, d_) * (1. - smoothstep(gap + .026, gap + .052, d_)) / (1. + fe * 26.);
        // every stone lies a little askew, hollowed by feet, rough
        vec2 lean = (vec2(fract(tone_ * 31.7), fract(tone_ * 71.3)) - .5) * .085, rough2 = (n3.rg - .5) * .045 + (vec2(n2.r, n1.g) - .5) * .03; wet_ = smoothstep(.56, .68, n1.b * .66 + n2.b * .34) * (1. - ring_); edge_ = place > .5 ? .35 : road > .5 ? smoothstep(1.7, 2.75, ax) : 1.; wet_ *= .25 + .75 * edge_; wet_ = max(wet_, gutter * smoothstep(.42, .60, n1.b * .5 + n2.r * .5)); float flat_ = 1. - .8 * wet_;
        up_ = normalize(vec3(0., 1., 0.) + vec3(1., 0., 0.) * (lean.x + rough2.x + edge.x * slope * .55) * flat_ + vec3(0., 0., 1.) * (lean.y + rough2.y + edge.y * slope * .55) * flat_);
        flat3 = normalize(vec3(lean.x + rough2.x, 1., lean.y + rough2.y)); vec3 stone = mix(vec3(.118, .088, .117), vec3(.105, .085, .118), fract(tone_ * 5.1)) * uStone * (.84 + .24 * tone_) * (.84 + .26 * n1.r) * (.92 + .14 * n3.g); stone *= mix(vec3(1.), vec3(1.10, 1., .93), step(.72, fract(tone_ * 3.3))); if (place > .5) stone *= (1.36 + .26 * smoothstep(3.4, 1.2, rho)) * mix(vec3(1.), vec3(.68, .83, .88), uAmber * 1.92); else if (road < .5) stone *= .58 * mix(1., .62, smoothstep(4.5, 5.6, ax)); stone *= 1. - .30 * gutter;
        c = stone; if (ring_ > .5) { c = vec3(.125, .072, .045) * (.72 + .5 * n1.g) * (.8 + .3 * n2.r); float ba = (fract(atan(q.x, q.y) / .523599 + .5) - .5) * .523599; vec2 bp = vec2(sin(ba) * rho, cos(ba) * rho - 6.39); float bo = length(bp); c *= 1. - .5 * (1. - smoothstep(.17, .26, bo)) * smoothstep(.13, .16, bo); float head = 1. - smoothstep(.15, .15 + px * 1.5, bo); c = mix(c, vec3(.19, .115, .07) * (1. + clamp(dot(bp, vec2(-.6, .9)) * 3., -.4, .6)), head); }
        // moss sits in the damp joints near the edges of the road
        float moss = smoothstep(.56, .70, n1.g * .5 + n2.b * .5 + .05 * smoothstep(1.2, 3., ax)) * (1. - smoothstep(gap + .01, gap + .10, d_ + (n3.g - .5) * .09)) * (1. - ring_) * near_;
        c *= 1. + rim * .42; c *= 1. - .22 * slope * (1. - joint_); c = mix(c, vec3(.030, .023, .044), joint_ * .72); c = mix(c, vec3(.024, .034, .024) * (.6 + .9 * n3.g), moss * .45); c *= 1. - .34 * wet_;
        float worn = exp(-P.x * P.x * .16) * road; c *= 1. + .10 * worn * (n1.g - .3); if (place < .5) c *= mix(1., .40, smoothstep(.26, .0, max(0., abs(ax - 3.41) - .19)));
        c *= mix(1., .80, smoothstep(5.2, 7.3, rho) * place); c = mix(c, c * vec3(.25, .6, 1.2), ring_ * uArena.z); dark_ = under(P); diffuseColor.rgb *= c * dark_;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mat3(viewMatrix) * mix(vec3(0., 1., 0.), up_, .85));')
      .replace('#include <emissivemap_fragment>', `
        { vec3 v = vAt - cameraPosition; float dist = length(v); v /= dist; vec3 r = reflect(v, flat3); r.y = abs(r.y) + .01; float graze = 1. + v.y; graze *= graze; graze = .20 + .80 * graze * graze; vec4 g = glowAt(P.y); vec3 lit = vec3(0.), shine = vec3(0.), pools = vec3(0.);
          // how much a spot shines: broken by the grain, more on the bevels, most in a puddle, none in a joint
          float grain = mix(.22 + .62 * smoothstep(.20, .85, n3.g * .5 + n2.g * .3 + texture2D(uNoise, P * 2.3).g * .2), .55, smoothstep(.02, .10, px)), gloss = (.30 + 1.10 * grain) * (.62 + .60 * fract(tone_ * 19.1)) * (1. - .92 * joint_) * (1. - .7 * moss) * (1. - .35 * smoothstep(9., 22., dist)); gloss = mix(gloss, 1.25 * (1. - joint_), wet_ * .8);
          for (int k = 0; k < 2; k++) { float s = k == 0 ? -1. : 1., pool = k == 0 ? g.r : g.g, wake = max(k == 0 ? g.b : g.a, .28 * uShare), o = abs(P.x - s * 3.35); if (place > .5) o *= .8;
            lit += BLUE * pool * exp(-o * o * .30) * 1.7 + WARM * wake * exp(-max(0., 4.9 - s * P.x) * .75) * (.55 + .7 * texture2D(uNoise, vec2(P.y * .11, s)).g) * 1.25; }
          // a light stands on its head in the wet street: straight below it on the screen, brightest at the foot of the kerb, fading towards us. Every stone, lying a little askew, shifts its piece of the streak
          if (place < .5) { vec3 f = reflect(v, normalize(mix(vec3(0., 1., 0.), flat3, .30))); f.y = abs(f.y) + .01; float s = f.x < 0. ? -1. : 1.; float ix = 1. / max(abs(f.x), .0004), t = (3.45 - s * P.x) * ix, broken = (.42 + .75 * smoothstep(.22, .78, n3.g * .6 + n2.g * .4)) * (.72 + .56 * fract(tone_ * 19.1)) * (1. - .92 * joint_) * (road > .5 ? mix(.16, 1.15, smoothstep(1.35, 2.7, ax)) : .40) * (1. - .6 * smoothstep(24., 50., dist));
            if (t > 0. && t < 60.) { float hz = P.y + f.z * t, y = f.y * t; pools += vec3(.13, .74, 1.) * (s < 0. ? textureLod(uLamps, vec2(hz / 128., .5), log2(max(1., t * .22))).r : textureLod(uLamps, vec2(hz / 128., .5), log2(max(1., t * .22))).g) * 2. * smoothstep(5.4, 1.2, y) * .62; }
            t = (uFront - s * P.x) * ix; if (t > 0. && t < 60.) { float hz = P.y + f.z * t, y = f.y * t; vec4 w = textureLod(uPanes, vec2(hz / 128., .5), log2(max(1., t * .22))), h = glowAt(hz); pools += vec3(1., .43, .09) * (s < 0. ? w.r * max(h.b, uAmber) : w.g * max(h.a, uAmber)) * smoothstep(6.2, 1.6, y) * .85; }
            pools *= broken; diffuseColor.rgb *= 1. - .60 * clamp(max(pools.r, pools.b) * 2.2, 0., 1.); /* the colour of the light, not chalk */ }
          shine *= mix(.10, .62, edge_);
          vec3 own = vec3(0.); for (int i = 0; i < ${'6'}; i++) { vec4 o = uOrb[i]; if (o.w > 0.) { vec3 l = o.xyz - vAt; float d2 = dot(l, l); own += vec3(.55, .86, 1.) * o.w * streak(vAt, r, o.xyz, .05 + .10 / (1. + d2), .34) * 1.5; lit += vec3(.42, .72, 1.) * o.w * .85 / (1. + d2 * .8); } }
          if (uBladeK > 0.) { vec3 b = onBlade(vAt, r), l = b - vAt; float d2 = dot(l, l); own += vec3(.30, .84, 1.) * uBladeK * streak(vAt, r, b, .075, .22) * 1.15; lit += vec3(.20, .70, 1.) * uBladeK * .55 / (1. + d2 * 1.1); }
          if (place > .5) { float away = (7. - rho); lit += BLUE * uWon * (exp(-away * away * .10) * 1.5 + .16); shine += BLUE * uWon * (.10 + ring_ * .5); }
          totalEmissiveRadiance += diffuseColor.rgb * lit * 1.5 + (shine * graze * 1.6 + own * (.25 + graze) * .34) * gloss * dark_ + pools * dark_ + air(r) * graze * (.35 + .65 * grain) * (1. - .8 * joint_) * (.13 + .30 * wet_ + .12 * uDawn) * (.60 + .40 * edge_) * dark_;
          // the ring wakes up in light blue when he has won
          totalEmissiveRadiance += ring_ * uArena.z * vec3(.08, .52, .86) * (.55 + .35 * n1.g) * (1. - joint_);
          float gz = uGateZ - P.y; if (gz > -9. && gz < 40.) { float spread = 3.4 + max(0., gz) * .22, k = uOpen * (1. - smoothstep(spread * .55, spread, ax)) * exp(-max(0., gz) * .085); totalEmissiveRadiance += (diffuseColor.rgb * 5. + .02 * gloss) * k * vec3(1., .72, .62); } }`)
      .replace('#include <colorspace_fragment>', `{ vec3 v = vAt - cameraPosition; float d = length(v); float mist = smoothstep(10., 19., abs(vAt.x) + 5. * (n1.r - .5)); gl_FragColor.rgb = mix(gl_FragColor.rgb, air(v / d) * (.86 + .5 * (texture2D(uNoise, vAt.xz * .02 + vec2(uT * .006, 0.)).r - .4)), max(fog(d), mist * .96)); gl_FragColor.rgb = calm(gl_FragColor.rgb, v); }\n#include <colorspace_fragment>`).replace('#include <fog_fragment>', '');
  };
  m.customProgramCacheKey = () => 'drum-ground-wet'; m.fog = false; return m;
}

/** Kerb stones, each a block of its own with worn edges; now and then a corner has come off. The row repeats every 13 units: town.ts moves it in such steps. color = number of the stone, 1 on a bevel. */
export function kerbBlocks() {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], rnd = (n: number) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); }, X0 = ROAD / 2, WIDE = 0.42, N = 13;
  type P = readonly [number, number, number]; const face = (p: P[], id: number, edge: number, mid: P) => {
    const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], w = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, out = n[0] * (p[0][0] - mid[0]) + n[1] * (p[0][1] - mid[1]) + n[2] * (p[0][2] - mid[2]) < 0, k = (out ? -1 : 1) / l;
    for (let i = 1; i < p.length - 1; i++) for (const v of out ? [p[0], p[i + 1], p[i]] : [p[0], p[i], p[i + 1]]) { pos.push(...v); nor.push(n[0] * k, n[1] * k, n[2] * k); col.push(id, edge, 0); }
  };
  for (const s of [-1, 1]) for (let j = -110 / 13 | 0; j < 11; j++) for (let i = 0; i < N; i++) {
    const q = i + (s > 0 ? 50 : 0), cut = (n: number) => n + (n % N ? 0.30 * (rnd((n % N) + (s > 0 ? 50 : 0) + 0.3) - 0.5) : 0), z0 = j * 13 + cut(i) + 0.026, z1 = j * 13 + cut(i + 1) - 0.026, h = 0.165 + 0.020 * (rnd(q + 7.1) - 0.5), off = 0.022 * (rnd(q + 3.3) - 0.5), a = X0 + off, b = X0 + WIDE + off, id = rnd(q + 0.77), mid: P = [s * (a + b) / 2, h * 0.4, (z0 + z1) / 2], broken = rnd(q + 5.9) < 0.34 ? Math.floor(rnd(q + 9.1) * 4) : -1;
    // corners in turn: top (drawn in), shoulder, foot
    const c = [[a, z0, 1, 1], [b, z0, -1, 1], [b, z1, -1, -1], [a, z1, 1, -1]], top: P[] = [], low: P[] = [], foot: P[] = []; c.forEach(([x, z, dx, dz], n) => { const e = n === broken ? 0.105 : 0.036; top.push([s * (x + dx * e), h, z + dz * e]); low.push([s * x, h - (n === broken ? 0.085 : 0.036), z]); foot.push([s * x, 0, z]); });
    face(top, id, 0, mid); for (let n = 0; n < 4; n++) { const m = (n + 1) % 4; face([top[n], top[m], low[m], low[n]], id, 1, mid); face([low[n], low[m], foot[m], foot[n]], id, 0, mid); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); return g;
}
/** Their paint. `u`: the uniforms of the paint it replaces. */
export function kerbMaterial(u: Uniforms) {
  return new ShaderMaterial({
    uniforms: { ...u, ...wet },
    vertexShader: 'attribute vec3 color; varying vec3 vW, vN; varying vec2 vS; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; vS = color.xy; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${AIR} ${LAMPS} ${WET_UNIFORMS} ${WET} ${RIFT} uniform vec4 uArena; uniform vec3 uUp, uDown, uKey; varying vec3 vW, vN; varying vec2 vS;
      void main() {
        if (uArena.y > .5 && abs(vW.z - uArena.x) < 6.42 || rift(vW.xz)) discard;
        vec3 v = vW - cameraPosition; float d = length(v), s = sign(vW.x), id = vS.x, edge = vS.y; vec3 e = v / d; vec4 t = texture2D(uNoise, vW.xz * .23 + id), t2 = texture2D(uNoise, vW.xz * 1.1 + vW.y); vec3 n = normalize(normalize(vN) + vec3((t2.r - .5) * .07 + (id - .5) * .06, 0., (t2.g - .5) * .07 + (fract(id * 7.) - .5) * .09));
        vec3 c = mix(vec3(.225, .190, .245), vec3(.190, .185, .255), fract(id * 5.3)) * mix(vec3(1.), uStone, .8) * (.68 + .56 * id) * (.90 + .20 * t.r); c *= 1. + .42 * edge / (1. + d * .05); c *= mix(.36, 1., smoothstep(.0, .12, vW.y));
        vec4 g = glowAt(vW.z); float lamp = s < 0. ? g.r : g.g, home = s < 0. ? g.b : g.a; vec3 light = mix(uDown, uUp, n.y * .5 + .5) * .92 + uKey * max(0., dot(n, vec3(.42, .66, -.62))) + BLUE * lamp * (.24 + .4 * max(0., n.y)) + WARM * home * (.10 + .36 * max(0., n.y + .4 * s * n.x));
        for (int k = 0; k < 6; k++) { vec4 o = uOrb[k]; if (o.w > 0.) { vec3 l = o.xyz - vW; light += vec3(.42, .72, 1.) * o.w * max(0., dot(n, normalize(l))) * 1.2 / (1. + dot(l, l) * .5); } }
        if (uBladeK > 0.) { vec3 l = mix(uHilt, uTip, .6) - vW; light += vec3(.24, .72, 1.) * uBladeK * max(0., dot(n, normalize(l))) * 1.1 / (1. + dot(l, l) * .5); }
        c *= light; vec3 r = reflect(e, n); r.y = abs(r.y); float graze = 1. + e.y * max(0., n.y); graze *= graze * graze; float gloss = (.45 + .5 * t2.g) * (.1 + .9 * graze);
        c += (BLUE * lamp * smoothstep(-.2, .8, s * r.x + .5 * r.y) * .15 + vec3(1., .56, .24) * max(home, uAmber) * smoothstep(-.2, .7, s * r.x) * .17 + uHaze * (.10 + .25 * uDawn)) * gloss * max(0., n.y);
        gl_FragColor = vec4(mix(c, air(e), fog(d)), 1.); gl_FragColor.rgb = calm(gl_FragColor.rgb, v); ${OUT} }`,
  });
}
