/** The sea of clouds: painted heaps and banks (clouds.webp) that stand upright, look at the camera, are lit from the sun, thin and glowing where their edge turns to it. The far ones go with him, the near ones pass by. */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { SKY } from '../../solar/art/arena-look.ts';
import { dice } from '../../solar/art/arena-sky.ts';
import { art } from './sky-dome.ts';
import type { TownUniforms } from './town-look.ts';

/** a: way round (far) or x; y: its foot; r: how far off (far) or z; w: width; kind: 0..2 low banks, 3..6 heaps. The height follows from the picture. */
interface Cloud { a: number; y: number; r: number; w: number; kind: number }
const TALL = (kind: number) => kind < 3 ? 280 / 1512 : 430 / 744;
/** far: on a ring round the hero; otherwise at x, y, z. */
function clouds(s: TownUniforms, list: Cloud[], far: boolean, long = 0) {
  const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1).translate(0, 0.5, 0), at = new Float32Array(list.length * 4), size = new Float32Array(list.length * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const r = dice(5);
  list.forEach((p, i) => { at.set([p.a, p.y, p.r, r()], i * 4); size.set([p.w, p.w * TALL(p.kind), p.kind, r()], i * 4); });
  for (const [n, v] of [['at', at], ['size', size]] as const) g.setAttribute(n, new InstancedBufferAttribute(v, 4).setUsage(far ? 35044 : DynamicDrawUsage)); g.instanceCount = list.length;
  const m = new ShaderMaterial({ uniforms: { ...s.u, uShape: { value: art('clouds') } }, defines: far ? { FAR: 1 } : { LONG: long.toFixed(1) }, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `${SKY} uniform vec3 uCloud, uShade, uCloudB, uShadeB, uHero; attribute vec4 at, size; uniform float uT; varying vec2 vUv, vP; varying vec3 vW, vLit, vDim, vAir, vSea; varying float vSide, vFar, vThin;
      void main() {
        #ifdef FAR
          float a = at.x + uT * (.0006 + .0008 * at.w); vec3 c = vec3(sin(a) * at.z, at.y, cos(a) * at.z + uHero.z);
        #else
          vec3 c = at.xyz; c.x += 1.6 * sin(uT * .05 + at.w * 40.);
        #endif
        c.y += .35 * sin(uT * .16 + at.w * 6.3); vec3 f = c - cameraPosition; f.y = 0.; float dist = length(f); f /= dist; vec3 right = vec3(-f.z, 0., f.x);
        // painted with the light at the right: it is turned to the sun
        vec2 to = normalize(uSunAt.xz); float turn = right.x * to.x + right.z * to.y; vSide = turn > 0. ? 1. : -1.; float k = 1.; vThin = 1.;
        #ifndef FAR
          float ahead = at.z - uHero.z; k = smoothstep(LONG, LONG - 60., ahead); vThin = smoothstep(9., 24., dist);
        #endif
        vW = c + right * position.x * size.x + vec3(0., position.y * size.y * k, 0.); vP = position.xy; vec2 u = vec2(position.x * vSide + .5, position.y);
        vec4 box = size.z < 2.5 ? vec4(12., size.z * 300. + 10., 1512., 280.) : vec4(mod(size.z - 3., 2.) * 768. + 12., 910. + floor((size.z - 3.) / 2.) * 450., 744., 430.); vUv = vec2(box.x + u.x * box.z, 1800. - box.y - box.w + u.y * box.w) / vec2(1536., 1800.);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); float w = sunny(f); vLit = mix(uCloudB, uCloud, w); vDim = mix(uShadeB, uShade, w); vAir = airCol(f); vSea = mix(vDim * .86, vAir, .35);
        #ifdef FAR
          vFar = .30 + .30 * smoothstep(120., 210., at.z);
        #else
          vFar = .55 * smoothstep(40., 200., dist);
        #endif
        if (dist < 9. || k < .01) gl_Position = vec4(0., 0., 9., 1.); }`,
    fragmentShader: `uniform sampler2D uShape; uniform vec3 uSunC, uSunAt, uGlowC; varying vec2 vUv, vP; varying vec3 vW, vLit, vDim, vAir, vSea; varying float vSide, vFar, vThin;
      void main() { vec4 t = texture2D(uShape, vUv); if (t.a < .02) discard; float v = t.r / t.a, thick = texture2D(uShape, vUv, 5.).a; vec3 e = normalize(vW - cameraPosition); float to = max(0., dot(e, uSunAt)), near = pow(to, 5.);
        float l = smoothstep(.68, .98, v), edge = smoothstep(.95, .45, thick) * step(.02, vP.y), high = smoothstep(.0, .75, vP.y);
        vec3 c = mix(vDim * mix(.80, 1., high), mix(vDim, vLit, .50), smoothstep(.58, .84, v)); c = mix(c, vLit * .96, l * (.45 + .55 * high)); c = mix(c, vSea, .55 * smoothstep(.34, .0, vP.y));
        c += (uGlowC * .50 + .06) * edge * high * (.20 + .60 * near) + uGlowC * near * .06;
        c = mix(c, vAir, vFar); float foot = smoothstep(.0, .16, vP.y + .05 * v); gl_FragColor = vec4(c, t.a * foot * vThin);
        #include <colorspace_fragment>
      }` });
  const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; return o;
}

/** Banks all round at the horizon, great heaps behind them; low before the sun, so that it stays free. */
export function farClouds(s: TownUniforms) {
  const r = dice(23), list: Cloud[] = [], D = Math.PI / 180;
  for (const [a, w, y] of [[36, 84, -9], [55, 112, -12], [80, 90, -11], [118, 90, -16], [152, 84, -14], [192, 92, -16], [232, 84, -14], [268, 96, -16], [299, 112, -12], [320, 96, -10], [335, 50, -13], [22, 44, -13]]) list.push({ a: a * D, y, r: 208, w, kind: 3 + Math.floor(r() * 4) });
  for (const [far, n, y, w] of [[185, 13, -13, 112], [150, 12, -14.5, 92]]) for (let i = 0; i < n; i++) { const a = (i + 0.2 + 0.6 * r()) / n * 2 * Math.PI, ahead = Math.max(0, Math.cos(a)) ** 6; list.push({ a, r: far * (0.96 + 0.08 * r()), y: y - 0.015 * far * ahead, w: w * (0.85 + 0.4 * r()) * (1 - 0.25 * ahead), kind: i % 3 }); }
  return clouds(s, list.sort((a, b) => b.r - a.r), true);
}
/** Clouds he runs past: `N` of them on LEN units, laid anew when one is behind. */
const LEN = 190, BEHIND = 34;
export class NearClouds {
  readonly mesh: Mesh; private readonly list: Cloud[] = []; private readonly at: InstancedBufferAttribute; private readonly size: InstancedBufferAttribute; private was = NaN; private readonly seeds: Float32Array;
  constructor(s: TownUniforms) {
    const r = dice(91), N = 44; for (let i = 0; i < N; i++) { const side = i % 2 ? 1 : -1, row = (i >> 1) % 3, heap = row === 1 && r() > 0.35, w = row === 0 ? 30 + 10 * r() : heap ? 22 + 12 * r() : 52 + 22 * r(), x = row === 0 ? 24 + 6 * r() : row === 1 ? 38 + 16 * r() : 62 + 26 * r(); this.list.push({ a: side * x, y: (row === 0 ? -9.6 : row === 1 ? -11 : -12) + 1.4 * r(), r: (i + 0.8 * r()) / N * LEN, w, kind: heap ? 3 + Math.floor(r() * 4) : Math.floor(r() * 3) }); }
    this.mesh = clouds(s, this.list, false, LEN - BEHIND); this.at = this.mesh.geometry.attributes.at as InstancedBufferAttribute; this.size = this.mesh.geometry.attributes.size as InstancedBufferAttribute; this.seeds = Float32Array.from(this.at.array);
  }
  /** From far to near: a ring that turns, so the order is the same but for its beginning. */
  update(z: number) {
    const N = this.list.length, turn = Math.floor((z - BEHIND) / LEN * N); if (turn === this.was) return; this.was = turn;
    for (let i = 0; i < N; i++) { const n = turn + N - 1 - i, k = ((n % N) + N) % N, p = this.list[k]; this.at.setXYZW(i, p.a, p.y, p.r + Math.floor(n / N) * LEN, this.seeds[k * 4 + 3]); this.size.setXYZW(i, p.w, p.w * TALL(p.kind), p.kind, 0); } this.at.needsUpdate = this.size.needsUpdate = true;
  }
}
