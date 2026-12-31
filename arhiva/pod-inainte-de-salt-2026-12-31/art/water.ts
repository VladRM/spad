/** What falls and what glows liquid: water and molten light over the lips of the city and the islands, and the fill of the golden arches.
 *  A fall is one mesh for all of them, in three layers: the sheet, a thinner veil of strands before it that falls at its own speed, and mist at its foot. The drawing of the strands: water.webp (scripts/pod/sky-art.mjs). */
import { BufferAttribute, BufferGeometry, DoubleSide, ShaderMaterial, Vector3, Sphere } from 'three';
import { Herd } from '../../drum-nou/art/town-paint.ts';
import { SKY } from '../../solar/art/arena-look.ts';
import { art } from './sky-dome.ts';
import type { TownUniforms } from './town-look.ts';

/** Liquid light, k = how hot 0..1: deep orange, amber, gold, nearly white. Linear. */
const HEAT = 'vec3 heat(float k) { vec3 c = mix(vec3(.62, .10, .010), vec3(1., .30, .025), smoothstep(.0, .34, k)); c = mix(c, vec3(1.12, .60, .10), smoothstep(.30, .62, k)); return mix(c, vec3(1.35, 1.10, .58), smoothstep(.62, 1., k)); }';
/** For the paint of the stones: moltenAt(place on the wall in units, x = 0 the middle of the arch, seconds, uGrain): a curtain of liquid light, white hot in the heart, amber at the frame. */
export const MOLTEN = `${HEAT}
  vec3 moltenAt(vec2 f, float t, sampler2D grain) {
    float bend = (texture2D(grain, f * .05 + vec2(0., t * .01)).r - .5) * .5, x = f.x + bend, a = texture2D(grain, vec2(x * .16, f.y * .030 + t * .085)).r, b = texture2D(grain, vec2(x * .37 + .4, f.y * .050 + t * .15)).r, thread = texture2D(grain, vec2(x * .80 + .1, f.y * .035 + t * .21)).g;
    vec2 q = vec2(f.x / 2.5, (f.y - 2.3) / 3.4); float core = exp(-dot(q, q) * 1.5), run = smoothstep(.30, .72, a * .6 + b * .4), k = -.02 + .46 * core + .40 * (run - .4) + .20 * smoothstep(.55, .8, thread) * core;
    return heat(clamp(k, 0., 1.)) * mix(.55, .95, core); }`;

/** who = width, depth, 1 for gold, chance. Local axes: x across, z out, y down from the lip. */
export function fallHerd(s: TownUniforms, most: number) {
  const pos: number[] = [], edge: number[] = [], idx: number[] = [], cols = 6, BACK = 1.6, OUT = 0.8;
  for (const layer of [0, 1]) {
    const o = layer * 0.13, way: [number, number][] = [[-BACK, 0.05], [-0.1, 0.05 + o * 0.5], [OUT * 0.35, -0.04 + o * 0.6], [OUT * 0.7 + o * 0.6, -0.32 + o * 0.4], [OUT * 0.92 + o, -0.9]]; for (let i = 1; i <= 6; i++) way.push([OUT + o + 0.05 * i, -0.9 - 9.1 * i / 6]);
    let run = 0; way.forEach(([z, y], r) => { if (r) run += Math.hypot(z - way[r - 1][0], y - way[r - 1][1]); for (let c = 0; c <= cols; c++) { const u = c / cols * 2 - 1; pos.push(u / 2, y, z + 0.16 * (1 - u * u)); edge.push(u, run, layer, 0); if (r && c) { const k = pos.length / 3 - 1; idx.push(k - cols - 2, k - 1, k - cols - 1, k - cols - 1, k - 1, k); } } });
  }
  for (let i = 0; i < 4; i++) { const n = pos.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pos.push(x, y, 0); edge.push(i / 3 * 2 - 1, i, 2, 0); } idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); }
  const ix = new BufferGeometry(); ix.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); ix.setAttribute('edge', new BufferAttribute(new Float32Array(edge), 4)); ix.setIndex(idx); const g = ix.toNonIndexed(); g.boundingSphere = new Sphere(new Vector3(), 20);
  const m = new ShaderMaterial({ uniforms: { ...s.u, uRun: { value: art('water') } }, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false,
    vertexShader: `attribute vec4 edge, who; varying vec4 vE; varying vec3 vW; varying vec2 vP; varying float vDeep, vSeed, vDown;
      void main() { mat4 im = modelMatrix * instanceMatrix; vSeed = who.w; vDeep = who.y; vP = position.xy; vec4 w;
        if (edge.z > 1.5) { float wide = who.x * .30 + .5; vec4 c = im * vec4(edge.x * who.x * .42, -who.y + wide * .30 + .1 * mod(edge.y, 2.), ${OUT.toFixed(1)} + .45, 1.); w = c; vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); w.xyz += right * position.x * wide * 1.25 + vec3(0., position.y * wide * .8, 0.); vE = vec4(edge.x, edge.y, who.z, who.x); vDown = 2.; }
        else { float low = max(0., -.9 - position.y), k = (who.y - .9) / 9.1, flare = 1. + .010 * low * k; w = im * vec4(position.x * who.x * flare, position.y - low * (k - 1.), position.z, 1.); vE = vec4(edge.x, edge.y + low * (k - 1.), who.z, who.x); vDown = edge.z; }
        vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${SKY} ${HEAT} uniform sampler2D uRun, uGrain; uniform vec3 uSunC, uUp, uFront; uniform float uT, uLamp; varying vec4 vE; varying vec3 vW; varying vec2 vP; varying float vDeep, vSeed, vDown;
      void main() { float gold = vE.z, a; vec3 c;
        if (vDown > 1.5) { float r = length(vP); if (r > 1.) discard; vec2 q = vP * .16 + vec2(vSeed * 3. + vE.y * .31, -uT * .09); float n = texture2D(uGrain, q).r * .6 + texture2D(uGrain, q * 2.3 - vec2(0., uT * .05)).r * .4; a = smoothstep(.0, .42, (1. - r * r) * 1.05 + (n - .5) * 1.5 - .42);
          float top = smoothstep(-.6, .7, vP.y + (n - .5)); c = mix(mix(uUp * .55 + .12, uFront * .55 + uSunC * .35 + .22, top), heat(.45 + .5 * n) * .9, gold); a *= mix(.62, .42, gold) * 1.; }
        else {
          float x = vE.x * vE.w * .125 + vSeed * 7., drop = vE.y - 1.6, bottom = vDeep + .9 - max(0., drop), layer = step(.5, vDown), sway = (texture2D(uGrain, vec2(x * .6, vE.y * .03 - uT * .06)).r - .5) * .05;
          float p = texture2D(uRun, vec2(x + sway, vE.y * .075 + uT * .62)).r, q = texture2D(uRun, vec2(x * .57 + .31 - sway, vE.y * .046 + uT * .40)).r, broad = texture2D(uGrain, vec2(x * .55 + .2, vE.y * .010 + uT * .05)).r;
          float lip = smoothstep(.0, .5, drop + 1.) * smoothstep(1.7, .5, drop), foam = .55 * lip + .75 * smoothstep(1.5, .1, bottom), k = p * .55 + q * .45, soft = smoothstep(1., .80, abs(vE.x) + (q - .45) * .22);
          if (layer < .5) { float body = .30 + .42 * smoothstep(.25, .75, broad) + .38 * (k - .35); float white = smoothstep(.62, .88, k + .30 * foam);
            vec3 lit = uUp * .55 + uFront * .30 + uSunC * .16, water = mix(vec3(.050, .20, .36), vec3(.30, .62, .82), clamp(body, 0., 1.)) * (.45 + lit); water = mix(water, vec3(.80, .92, 1.) * (.42 + .62 * lit), white * .9); 
             
            // liquid light: deep orange, a few bright streams along the way it runs, dark crust that drifts at the edges
            float wx = vE.x * vE.w * .5 + vSeed * 9., wob = (texture2D(uGrain, vec2(wx * .05, vE.y * .035 + uT * .05)).r - .5) * 1.1, stream = texture2D(uGrain, vec2((wx + wob) * .19, vE.y * .012 + uT * .045)).r, vein = smoothstep(.50, .66, stream) * (.65 + .35 * smoothstep(.3, .7, q));
            float crust = smoothstep(.49, .55, texture2D(uGrain, vec2(wx * .16 + .3, vE.y * .10 + uT * .10)).r + .26 * smoothstep(.45, 1., abs(vE.x)) - .10) * (1. - vein) * smoothstep(1.2, -.2, drop);
            float glow_ = .07 + .22 * (k - .4) + .60 * vein + .10 * lip; vec3 melt_ = heat(clamp(glow_, 0., 1.)) * .82; melt_ = mix(melt_, vec3(.105, .030, .022), crust * .85); c = mix(water, melt_, gold); a = soft * mix(.90, .97, gold); }
          else { float veil = smoothstep(.52, .80, p + .22 * foam); if (veil < .02) discard; c = mix(vec3(.86, .95, 1.) * (.45 + uUp * .35 + uFront * .30 + uSunC * .18), heat(.40 + .34 * p) * .9, gold); a = veil * soft * mix(.72, .30 * smoothstep(.2, 1.4, drop), gold) * smoothstep(-.9, .2, drop); }
          a *= smoothstep(.0, 1.3, bottom) * smoothstep(-.4, .5, drop + 1.6);
        }
        c = mix(c, inAir(c, vW), mix(1., .35, gold)); a *= smoothstep(-17., -9., vW.y); if (a < .004) discard; gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }` });
  const h = new Herd(g, m, most); h.mesh.renderOrder = 1; return h;
}
