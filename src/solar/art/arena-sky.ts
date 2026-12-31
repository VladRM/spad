/** Sky, clouds, stars, falling gold and water, and what floats in the air, for a camera that looks in every direction. After src/duel/view/places/sky.ts. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, type IUniform, type Texture } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKY, type Uniforms } from './arena-look.ts';

export const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const data = (px: Uint8Array, w: number, h: number) => { const t = new DataTexture(px, w, h, RGBAFormat); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };

/** Direction of the moon, opposite the sun. */
const MOON = 'normalize(vec3(-.30, .27, -.95))';
/** The dome: colours come from the Look, the drawing of the clouds from the panorama (its colour divided by its own blur; scripts/solar/arena-sky.mjs). */
export async function makeDome(s: Uniforms) {
  const t = await new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/solar_sky.webp`); t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.wrapT = ClampToEdgeWrapping;
  const m = new ShaderMaterial({ uniforms: { ...s.u, uSky: { value: t } }, depthWrite: false, depthTest: false, toneMapped: false, side: DoubleSide, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = 0.; }',
    fragmentShader: `${SKY} uniform sampler2D uSky; uniform float uT, uDisc, uStars, uSunK; uniform vec3 uSunC, uCloud, uShade, uCloudB, uShadeB; varying vec3 vD;
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 d = normalize(vD); float az = atan(d.x, d.z), el = asin(d.y), up = step(0., el), calm = smoothstep(.02, .2, abs(el)), w = sunny(d); vec2 q = vec2(.5 - az / 6.2831853 + uT * .00012 + calm * .0014 * sin(uT * .04 + el * 5.), clamp((el + .5236) / 1.5708, .004, .985));
        float hole = smoothstep(.13, .03, length(vec2((q.x - .5) * 4., q.y - .36))); vec3 pic = textureLod(uSky, q, 6. * hole).rgb, soft = textureLod(uSky, q, 7.).rgb; const vec3 L = vec3(.35, .5, .15); float far = smoothstep(.16, .06, q.y) * .5;
        float r = clamp(dot(pic, L) / max(.02, dot(soft, L)), .35, 2.4), warm = clamp((pic.r - pic.b) - (soft.r - soft.b), -.3, .6), k = smoothstep(.98, .72, d.y) * smoothstep(.0, .05, abs(el));
        vec3 c = skyCol(d), lit = mix(uCloudB, uCloud, w), dim = mix(uShadeB, uShade, w); float body = smoothstep(1.02, 1.6, r + .8 * warm) * k, deep = smoothstep(.98, .62, r - .4 * warm) * k;
        c = mix(c, lit, body * mix(.55, .85, up)); c = mix(c, dim, deep * mix(.35, .60, up));
        // first stars, and the moon opposite the sun
        float dark = uStars * (1. - .85 * w) * (1. - body) * (1. - .7 * deep) * smoothstep(.10, .45, d.y); if (dark > .01) { vec2 g = vec2(az * .92, el) * 26., i = floor(g), f = fract(g) - .5, o = vec2(h2(i), h2(i + 7.7)) - .5; float n = h2(i + 3.3); c += vec3(.85, .9, 1.) * dark * step(.72, n) * smoothstep(.10 * n, .015, length(f - o * .7)) * (.6 + .4 * sin(uT * (1. + 2. * n) + n * 40.)) * 1.2; }
        vec3 M = ${MOON}; float m = acos(clamp(dot(d, M), -1., 1.)); if (m < .5) { vec3 x = normalize(cross(vec3(0., 1., 0.), M)), y = cross(M, x); vec2 p = vec2(dot(d, x), dot(d, y)) / .058; float disc = smoothstep(1.03, .97, length(p)), cut = smoothstep(.90, 1.02, length(p - vec2(-.42, .22))), sea = .5 + .5 * sin(p.x * 5. + 2. * sin(p.y * 4.)) * sin(p.y * 6. + 1.); float show = (.40 + .6 * uStars) * (1. - uDay);
          c = mix(c, mix(c * 1.12, vec3(1., .96, .90) * (.90 + .1 * sea), cut), disc * show * (1. - .6 * body)); c += vec3(.62, .66, 1.) * show * (.12 * exp(-m * 14.) + .05 * exp(-m * 5.)); }
        float s = max(0., dot(d, uSunAt)), a = acos(min(1., s)); c = mix(c, vec3(1., .94, .74), min(1., uDisc) * smoothstep(.050 + .03 * uDay, .044 + .03 * uDay, a) * smoothstep(-.012, .004, d.y)); c += uSunC * min(1.4, uDisc) * (.42 * exp(-a * 14.) + .07 * exp(-a * 4.));
        if (uDay > .01) { vec3 x = normalize(cross(uSunAt, vec3(0., 1., 0.))), y = cross(x, uSunAt); float b = atan(dot(d, y), dot(d, x)), ray = .5 + .5 * sin(b * 9. + 1.2 * sin(b * 4. - uT * .05)); c += uSunC * uDay * (.34 * ray * ray * exp(-a * 3.2) + .20 * exp(-a * 6.)); }
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` });
  const o = new Mesh(new SphereGeometry(200, 32, 20), m); o.renderOrder = -10; o.frustumCulled = false; return o;
}

/** Four heaps of cloud: rg = which way its skin looks, b = how deep in it, a = shape. */
function heaps() {
  const W = 1024, H = 512, w = 512, h = 256, px = new Uint8Array(W * H * 4), r = dice(77), G = 64, g = Float32Array.from({ length: G * G }, r);
  const noise = (x: number, y: number) => { x = ((x % G) + G) % G; y = ((y % G) + G) % G; const i = x | 0, j = y | 0, a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), i1 = (i + 1) % G, j1 = (j + 1) % G; return (g[j * G + i] * (1 - u) + g[j * G + i1] * u) * (1 - v) + (g[j1 * G + i] * (1 - u) + g[j1 * G + i1] * u) * v; };
  for (let n = 0; n < 4; n++) {
    const balls: number[][] = []; for (let i = 0; i < 44; i++) { const f = i / 44, x = (r() * 2 - 1) * 0.8, top = (1 - x * x) * (0.62 + 0.3 * Math.sin(x * 4 + n * 2)), y = -0.72 + top * 1.25 * Math.sqrt(r()) * (0.4 + 0.6 * f), q = (0.26 - 0.15 * f) * (1.1 - 0.5 * Math.abs(x)) * (0.8 + 0.5 * r()); balls.push([x, y, q, r() * 0.18 - 0.4 * f * 0]); }
    const deep = new Float32Array(w * h).fill(-9), nx = new Float32Array(w * h), ny = new Float32Array(w * h), al = new Float32Array(w * h);
    for (const [bx, by, br, bz] of balls) {
      const R = br * 1.25, x0 = Math.max(0, ((bx - R + 1) / 2 * w) | 0), x1 = Math.min(w - 1, ((bx + R + 1) / 2 * w) | 0), y0 = Math.max(0, ((by - R * 1.5 + 1) / 2 * h) | 0), y1 = Math.min(h - 1, ((by + R * 1.5 + 1) / 2 * h) | 0);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const X = x / w * 2 - 1, Y = y / h * 2 - 1, wob = (noise(X * 14 + 9, Y * 9 + n * 7) - 0.5) * 0.36 + (noise(X * 34, Y * 22 + n * 3) - 0.5) * 0.2, dx = (X - bx) / br, dy = (Y - by) / (br * 1.55), d = Math.sqrt(dx * dx + dy * dy) + wob; if (d >= 1) continue;
        const z = Math.sqrt(1 - Math.max(0, d) ** 2), i = y * w + x, q = bz + z * br * 1.2, a = Math.min(1, z * 1.9); al[i] = 1 - (1 - al[i]) * (1 - a); const k = Math.min(1, Math.max(0, (q - deep[i]) * 9 + 0.5)); if (deep[i] < -5) { deep[i] = q; nx[i] = dx; ny[i] = dy; } else { nx[i] += (dx - nx[i]) * k; ny[i] += (dy - ny[i]) * k; deep[i] = Math.max(deep[i], q); }
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, o = ((y + (n >> 1) * h) * W + x + (n & 1) * w) * 4, X = x / w * 2 - 1, Y = y / h * 2 - 1, edge = Math.min(1, (1 - Math.abs(X)) * 6) * Math.min(1, (1 - Y) * 6) * Math.min(1, Math.max(0, (Y + 0.98) * 1.5)); px[o] = (nx[i] * 0.5 + 0.5) * 255; px[o + 1] = (ny[i] * 0.5 + 0.5) * 255; px[o + 2] = Math.min(1, Math.max(0, deep[i] * 1.6 + 0.2)) * 255; px[o + 3] = al[i] * edge * 255; }
  }
  return data(px, W, H);
}
/** a: azimuth, r: distance from the middle of the platform, y: height of its middle; w, h: size; v: how quickly it wanders round (units per second). */
export interface Puff { a: number; r: number; y: number; w: number; h: number; v?: number }
/** Heaps of cloud that look at the camera and wander round the platform; from far to near, which is right from everywhere on it. */
let shape: Texture | null = null;
export function makePuffs(s: Uniforms, list: Puff[]) {
  list = [...list].sort((a, b) => b.r - a.r); const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), at = new Float32Array(list.length * 4), size = new Float32Array(list.length * 4), r = dice(5); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  list.forEach((p, i) => { at.set([p.a, p.y, p.r, (p.v ?? 0.1 + 0.2 * r()) / p.r], i * 4); size.set([p.w, p.h, Math.floor(r() * 8), r() * 6], i * 4); }); g.setAttribute('at', new InstancedBufferAttribute(at, 4)); g.setAttribute('size', new InstancedBufferAttribute(size, 4)); g.instanceCount = list.length;
  const m = new ShaderMaterial({ uniforms: { ...s.u, uShape: { value: shape ??= heaps() } }, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `${SKY} uniform vec3 uCloud, uShade, uCloudB, uShadeB; attribute vec4 at, size; uniform float uT; varying vec2 vUv, vP; varying vec3 vW, vLit, vDim, vAir; varying float vSide, vFar;
      void main() { float a = at.x + uT * at.w; vec3 c = vec3(sin(a) * at.z, at.y + .3 * sin(uT * .2 + size.w), cos(a) * at.z), f = c - cameraPosition; f.y = 0.; float dist = length(f); f /= dist; vec3 right = vec3(-f.z, 0., f.x); vSide = mod(size.z, 2.) < .5 ? 1. : -1.; float cell = floor(size.z / 2.);
        vW = c + right * position.x * size.x + vec3(0., position.y * size.y, 0.); vP = position.xy; vUv = (vec2((position.x * vSide + .5), position.y + .5) * .992 + .004 + vec2(mod(cell, 2.), floor(cell / 2.))) * .5; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
        float w = sunny(f); vLit = mix(uCloudB, uCloud, w); vDim = mix(uShadeB, uShade, w); vAir = airCol(f); vFar = (1. - exp(-max(0., dist - 25.) * uHaze * 1.1)) * .8; if (dist < 6.) gl_Position = vec4(0., 0., 9., 1.); }`,
    fragmentShader: `uniform sampler2D uShape; uniform vec3 uSunC, uSunAt; varying vec2 vUv, vP; varying vec3 vW, vLit, vDim, vAir; varying float vSide, vFar;
      void main() { vec4 t = texture2D(uShape, vUv); if (t.a < .01) discard; vec3 v = normalize(vW - cameraPosition); vec2 n = t.rg * 2. - 1.; n.x *= vSide;
        vec2 s = normalize(uSunAt.xz), w = normalize(v.xz); float side = clamp((w.x * s.y - w.y * s.x) * -1.6, -1., 1.); float lit = dot(n, normalize(vec2(side * 1.1, .65))) * .5 + .5; lit = smoothstep(.32, .92, lit) * (.45 + .55 * t.b) + .22 * (vP.y + .3);
        vec3 c = mix(vDim, vLit, clamp(lit, 0., 1.)); float to = max(0., dot(v, uSunAt)); c += uSunC * pow(to, 10.) * (.10 + .45 * (1. - t.a) + .22 * lit);
        c = mix(c, vAir, vFar); gl_FragColor = vec4(c, t.a * .97);
        #include <colorspace_fragment>
      }` });
  const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; return o;
}

/** What falls: a strip that comes over a lip (local x across, z out, y down) and drops into the clouds. */
export interface Fall { at: Matrix4; w: number; back: number; out: number; deep: number; gold: boolean }
export function makeFalls(s: Uniforms, list: Fall[]) {
  const parts = list.map(({ at, w, back, out, deep, gold }) => {
    const cols = 6, way: [number, number][] = [[-back, 0.05], [-0.1, 0.05], [out * 0.35, -0.04], [out * 0.7, -0.32], [out * 0.92, -0.9]]; for (let i = 1; i <= 6; i++) way.push([out + 0.05 * i, -0.9 - (deep - 0.9) * i / 6]);
    const pos: number[] = [], edge: number[] = [], idx: number[] = []; let run = 0; way.forEach(([z, y], r) => { if (r) run += Math.hypot(z - way[r - 1][0], y - way[r - 1][1]); for (let c = 0; c <= cols; c++) { const u = c / cols * 2 - 1; pos.push(u * w / 2 * (1 + 0.012 * run), y, z + 0.16 * w * 0.3 * (1 - u * u)); edge.push(u, run, gold ? 1 : 0, w); if (r && c) { const k = r * (cols + 1) + c; idx.push(k - cols - 2, k - 1, k - cols - 1, k - cols - 1, k - 1, k); } } });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('edge', new BufferAttribute(new Float32Array(edge), 4)); g.setIndex(idx); g.applyMatrix4(at); return g;
  });
  const N = 128, px = new Uint8Array(N * N * 4), r = dice(9), acc = new Float32Array(N * N); for (let i = 0; i < 90; i++) { const x = r() * N, y = r() * N, l = 18 + r() * 50, w = 1 + r() * 3, k = 0.3 + r() * 0.5; for (let j = -l | 0; j < l; j++) for (let q = -7; q <= 7; q++) acc[((y + j + 4 * N | 0) % N) * N + (x + q + N | 0) % N] += k * Math.exp(-q * q / (w * w)) * (1 - (j / l) ** 2) ** 2; }
  acc.forEach((v, i) => { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255 * Math.min(1, v * 0.62); px[i * 4 + 3] = 255; }); const t = data(px, N, N); t.wrapS = t.wrapT = RepeatWrapping;
  const m = new ShaderMaterial({ uniforms: { ...s.u, uRun: { value: t } }, transparent: true, side: DoubleSide, toneMapped: false, vertexShader: 'attribute vec4 edge; varying vec4 vE; varying vec3 vW; void main() { vE = edge; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${SKY} uniform sampler2D uRun; uniform float uT, uLamp; varying vec4 vE; varying vec3 vW;
      void main() { float x = vE.x * vE.w * .13, a = texture2D(uRun, vec2(x, vE.y * .07 - uT * .42)).r, b = texture2D(uRun, vec2(x * 1.9 + .3, vE.y * .045 - uT * .27)).r, k = clamp(a * .7 + b * .5, 0., 1.);
        vec3 gold = mix(vec3(1., .30, .03), vec3(1., .80, .32), k) * (.95 + .5 * k) * uLamp, water = mix(vec3(.18, .46, .72), vec3(.85, .93, 1.), k) * (.35 + .75 * skyCol(normalize(vec3(vW.x, 45., vW.z)))); vec3 c = mix(water, gold, vE.z);
        gl_FragColor = vec4(mix(c, inAir(c, vW), mix(1., .3, vE.z)), smoothstep(1., .82, abs(vE.x) + (a - .5) * .2) * smoothstep(-15., -8., vW.y));
        #include <colorspace_fragment>
      }` });
  const o = new Mesh(mergeGeometries(parts), m); o.renderOrder = 1; return o;
}

/** Many small quads in one draw call, moved by the graphics card alone: `seed` = 4 numbers each. */
function swarm(seeds: Float32Array, uniforms: Record<string, IUniform>, vertexShader: string, fragmentShader: string, order: number) {
  const g = new InstancedBufferGeometry(); g.instanceCount = seeds.length / 4; g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const seed = new InstancedBufferAttribute(seeds, 4); g.setAttribute('seed', seed);
  const o = new Mesh(g, new ShaderMaterial({ uniforms, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, blending: AdditiveBlending, vertexShader: `attribute vec4 seed; varying vec2 vP; varying float vA; const vec4 AWAY = vec4(0., 0., 9., 1.); ${vertexShader}`, fragmentShader: `varying vec2 vP; varying float vA; ${fragmentShader}` })); o.frustumCulled = false; o.renderOrder = order; return o;
}
const END = '\n#include <colorspace_fragment>\n}';
/** Soft light round lamps and golden falls, the only bloom there is. list: x, y, z, size. */
export const makeHalos = (s: Uniforms, list: number[]) => swarm(new Float32Array(list), s.u, `uniform float uLamp; void main() { vP = position.xy; vec4 m = viewMatrix * vec4(seed.xyz, 1.); vA = min(.34, .26 * uLamp) * smoothstep(2., 7., -m.z); m.xy += position.xy * seed.w; m.xyz *= 1. - min(.3, seed.w * .5 / max(1., -m.z)); gl_Position = projectionMatrix * m; }`,
  `void main() { float r = length(vP); if (r > 1.) discard; float k = 1. - r; gl_FragColor = vec4(vec3(1., .56, .18) * vA * (k * k * k * .6 + .5 * exp(-r * 9.) * k), 1.);${END}`, 4);
/** Embers that rise from below the rail; after the victory golden dust. */
export const makeEmbers = (s: Uniforms) => { const r = dice(41); return swarm(Float32Array.from({ length: 130 * 4 }, r), s.u, `uniform float uT, uEmbers;
  void main() { float life = 6. + 5. * seed.x, k = fract(uT / life + seed.y), a = seed.z * 6.2832 + .5 * sin(uT * .3 + seed.w * 6.), r = 6. + 15. * sqrt(seed.w); vP = position.xy; if (seed.x > uEmbers) { gl_Position = AWAY; return; }
    vec3 c = vec3(sin(a) * r - 2. * k, -1.2 + 9. * k, cos(a) * r) + .35 * sin(uT * vec3(1.3, 0., 1.7) + seed.xyz * 40.); vA = smoothstep(0., .1, k) * smoothstep(1., .55, k) * (.6 + .4 * sin(uT * 7. * seed.w + seed.x * 30.)); vec4 m = viewMatrix * vec4(c, 1.); vA *= smoothstep(2., 5., -m.z); m.xy += position.xy * (.022 + .030 * seed.w); gl_Position = projectionMatrix * m; }`,
  `void main() { float k = 1. - length(vP); if (k <= 0.) discard; gl_FragColor = vec4(vec3(1.3, .52, .14) * vA * min(1., k * 2.), 1.);${END}`, 7); };
/** Sparks from the bumpers: thrown at uFrom (x, y, z, seconds since) towards the middle. */
export const makeSparks = (from: IUniform) => swarm(Float32Array.from({ length: 90 * 4 }, dice(67)), { uFrom: from }, `uniform vec4 uFrom;
  void main() { float t = uFrom.w, life = .45 + .65 * seed.x; vP = position.xy; if (t > life) { gl_Position = AWAY; return; } vec3 o = normalize(vec3(uFrom.x, 0., uFrom.z)), s = vec3(o.z, 0., -o.x), v = s * (seed.y - .5) * 13. - o * (seed.z - .25) * 5. + vec3(0., 2.5 + 7. * seed.w, 0.), c = uFrom.xyz + s * (seed.w - .5) * 2.2 + v * t - vec3(0., 9. * t * t, 0.); v.y -= 18. * t; if (c.y < .04) { c.y = .04; }
    vec4 m = viewMatrix * vec4(c, 1.), w = viewMatrix * vec4(v, 0.); vec2 d = normalize(w.xy + 1e-4), n = vec2(-d.y, d.x); vA = 1. - t / life; m.xy += d * position.y * (.03 + .020 * length(v)) + n * position.x * .022; gl_Position = projectionMatrix * m; }`,
  `void main() { float x = 1. - abs(vP.x), y = 1. - vP.y * vP.y; gl_FragColor = vec4(mix(vec3(1., .34, .04), vec3(1., .80, .40), vA * x) * vA * x * y * 1.7, 1.);${END}`, 6);
