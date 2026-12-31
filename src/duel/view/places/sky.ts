/** Sky, clouds, halos and falling gold and water. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ClampToEdgeWrapping, DataTexture, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MirroredRepeatWrapping, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector3, type Texture } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKY, type Uniforms } from './look.ts';

export const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const data = (px: Uint8Array, w: number, h: number) => { const t = new DataTexture(px, w, h, RGBAFormat); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };

/** The dome: colours come from the Look, the drawing of the clouds from the painting (its colour divided by its own blur). */
export async function makeDome(s: Uniforms) {
  const t = await new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/sky_bridge.webp`); t.colorSpace = SRGBColorSpace; t.wrapS = MirroredRepeatWrapping; t.wrapT = ClampToEdgeWrapping;
  const m = new ShaderMaterial({ uniforms: { ...s.u, uSky: { value: t } }, depthWrite: false, depthTest: false, toneMapped: false, side: DoubleSide, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = 0.; }',
    fragmentShader: `${SKY} uniform sampler2D uSky; uniform float uT, uDisc, uPaint, uTurn; uniform vec3 uSunC, uCloud, uShade; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD); float az = atan(d.x, -d.z) + uTurn, el = asin(d.y), calm = smoothstep(.02, .2, abs(el)); vec2 w = vec2(az / 1.75 + .43 + calm * .006 * sin(uT * .04 + el * 5.), el / 1.167 + .462);
        vec2 q = (w - vec2(.638, .495)) * vec2(1.5, 1.); float hole = smoothstep(.075, .02, length(q)); w = clamp(w, vec2(-2., .004), vec2(3., .996));
        vec3 pic = textureLod(uSky, w, 5. * hole).rgb, soft = textureLod(uSky, w, 6.).rgb; float r = clamp(dot(pic, vec3(.35, .5, .15)) / max(.02, dot(soft, vec3(.35, .5, .15))), .3, 2.5), warm = clamp((pic.r - pic.b) - (soft.r - soft.b), -.3, .6);
        vec3 c = skyCol(d); float body = smoothstep(.92, 1.75, r + warm); vec3 lit = mix(uCloud, c * 1.2, .35); c = mix(c * mix(1., r, .55 - .4 * uDay), lit, uPaint * body * .85); c = mix(c, uShade, uPaint * (.55 - .4 * uDay) * smoothstep(1., .55, r) * step(0., el));
        float k = max(0., dot(d, uSunAt)), a = acos(min(1., k)); c = mix(c, vec3(1., .93, .70), uDisc * smoothstep(.040, .034, a) * step(.5, uDisc)); c += uSunC * uDisc * (.50 * exp(-a * 15.) + .10 * exp(-a * 5.));
        if (uDay > .01) { vec3 q = normalize(cross(uSunAt, vec3(0., 1., 0.))), up = cross(q, uSunAt); float b = atan(dot(d, up), dot(d, q)), ray = .5 + .5 * sin(b * 7. + 1.2 * sin(b * 3. - uT * .05)); c += uSunC * uDay * (.34 * ray * ray * exp(-a * 3.4) + .22 * exp(-a * 6.)); }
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
export interface Puff { x: number; y: number; z: number; w: number; h: number; v?: number; /** drifts to and fro inside +- span */ span?: number }
/** Heaps of cloud that look at the camera and drift; sorted from far to near once. */
let shape: Texture | null = null;
export function makePuffs(s: Uniforms, list: Puff[]) {
  list = [...list].sort((a, b) => a.z - b.z); const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), at = new Float32Array(list.length * 4), size = new Float32Array(list.length * 4), r = dice(5); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  list.forEach((p, i) => { at.set([p.x, p.y, p.z, p.v ?? 0.15 + 0.2 * r()], i * 4); size.set([p.w, p.h, Math.floor(r() * 8), p.span ?? 0], i * 4); }); g.setAttribute('at', new InstancedBufferAttribute(at, 4)); g.setAttribute('size', new InstancedBufferAttribute(size, 4)); g.instanceCount = list.length;
  const m = new ShaderMaterial({ uniforms: { ...s.u, uShape: { value: shape ??= heaps() } }, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `attribute vec4 at, size; uniform float uT; varying vec2 vUv, vP; varying vec3 vW; varying float vSide, vKeep;
      void main() { vec3 p = at.xyz; if (size.w > 0.) { float x = fract((p.x + uT * at.w) / (2. * size.w) + .5) * 2. - 1.; p.x = x * size.w; vKeep = smoothstep(1., .85, abs(x)); } else { p.x += 1.2 * sin(uT * .07 * at.w * 5. + at.z); vKeep = 1.; } p.y += .25 * sin(uT * .2 + at.x);
        vec3 c = (modelMatrix * vec4(p, 1.)).xyz, f = c - cameraPosition; f.y = 0.; vec3 right = normalize(vec3(-f.z, 0., f.x)); vSide = mod(size.z, 2.) < .5 ? 1. : -1.; float cell = floor(size.z / 2.);
        vW = c + right * position.x * size.x + vec3(0., position.y * size.y, 0.); vP = position.xy; vUv = (vec2((position.x * vSide + .5), position.y + .5) * .992 + .004 + vec2(mod(cell, 2.), floor(cell / 2.))) * .5; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `${SKY} uniform sampler2D uShape; uniform vec3 uCloud, uShade, uSunC; varying vec2 vUv, vP; varying vec3 vW; varying float vSide, vKeep;
      void main() { vec4 t = texture2D(uShape, vUv); if (t.a < .01) discard; vec3 v = vW - cameraPosition; float d = length(v); v /= d; vec2 n = t.rg * 2. - 1.; n.x *= vSide;
        vec2 s = uSunAt.xz, w = normalize(v.xz); float side = clamp((w.x * s.y - w.y * s.x) * -3., -1., 1.); float lit = dot(n, normalize(vec2(side * .9, .75))) * .5 + .5; lit = smoothstep(.34, .92, lit) * (.45 + .55 * t.b) + .22 * (vP.y + .3);
        vec3 c = mix(uShade, uCloud, clamp(lit, 0., 1.)); float to = max(0., dot(v, uSunAt)); c += uSunC * pow(to, 10.) * (.12 + .5 * (1. - t.a) + .25 * lit);
        float k = 1. - exp(-max(0., d - 12.) * uHaze * .9); c = mix(c, airCol(v), k * .8); gl_FragColor = vec4(c, t.a * .97 * vKeep * smoothstep(3., 9., d));
        #include <colorspace_fragment>
      }` });
  const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; return o;
}

/** Soft light round bright things: this is all the bloom there is. */
export class Halos {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute; private readonly tint: InstancedBufferAttribute; private n = 0; private readonly g = new InstancedBufferGeometry();
  constructor(readonly most: number) {
    const q = new PlaneGeometry(2, 2), g = this.g; g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('at', this.at = new InstancedBufferAttribute(new Float32Array(most * 4), 4)); g.setAttribute('tint', this.tint = new InstancedBufferAttribute(new Float32Array(most * 3), 3));
    this.mesh = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, vertexShader: 'attribute vec4 at; attribute vec3 tint; varying vec2 vP; varying vec3 vC; void main() { vP = position.xy; vC = tint; vec4 m = viewMatrix * modelMatrix * vec4(at.xyz, 1.); m.xy += position.xy * at.w; m.xyz *= 1. - min(.5, at.w * .35 / max(1., -m.z)); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 vP; varying vec3 vC; void main() { float r = length(vP); if (r > 1.) discard; float k = 1. - r; gl_FragColor = vec4(vC * (k * k * k * .55 + .6 * exp(-r * 9.) * k), 1.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  begin() { this.n = 0; }
  put(p: Vector3, size: number, c: Color, k: number) { if (this.n >= this.most || k < 0.004) return; this.at.setXYZW(this.n, p.x, p.y, p.z, size); this.tint.setXYZ(this.n++, c.r * k, c.g * k, c.b * k); }
  end() { this.g.instanceCount = this.n; this.at.needsUpdate = this.tint.needsUpdate = true; }
}

/** What falls: a strip that comes over a lip (local x across, z out, y down) and drops into the clouds. */
export interface Fall { at: Matrix4; w: number; back: number; out: number; deep: number; gold: boolean }
export function makeFalls(s: Uniforms, list: Fall[]) {
  const parts = list.map(({ at, w, back, out, deep, gold }, n) => {
    const cols = 6, way: [number, number][] = [[-back, 0.05], [-0.1, 0.05], [out * 0.35, -0.04], [out * 0.7, -0.32], [out * 0.92, -0.9]]; for (let i = 1; i <= 6; i++) way.push([out + 0.05 * i, -0.9 - (deep - 0.9) * i / 6]);
    const pos: number[] = [], edge: number[] = [], idx: number[] = []; let run = 0; way.forEach(([z, y], r) => { if (r) run += Math.hypot(z - way[r - 1][0], y - way[r - 1][1]); for (let c = 0; c <= cols; c++) { const u = c / cols * 2 - 1; pos.push(u * w / 2 * (1 + 0.012 * run), y, z + 0.16 * w * 0.3 * (1 - u * u)); edge.push(u, run, gold ? 1 : 0, w); if (r && c) { const k = r * (cols + 1) + c; idx.push(k - cols - 2, k - 1, k - cols - 1, k - cols - 1, k - 1, k); } } });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('edge', new BufferAttribute(new Float32Array(edge), 4)); g.setIndex(idx); g.applyMatrix4(at); void n; return g;
  });
  const N = 128, px = new Uint8Array(N * N * 4), r = dice(9), acc = new Float32Array(N * N); for (let i = 0; i < 90; i++) { const x = r() * N, y = r() * N, l = 18 + r() * 50, w = 1 + r() * 3, k = 0.3 + r() * 0.5; for (let j = -l | 0; j < l; j++) for (let q = -7; q <= 7; q++) acc[((y + j + 4 * N | 0) % N) * N + (x + q + N | 0) % N] += k * Math.exp(-q * q / (w * w)) * (1 - (j / l) ** 2) ** 2; }
  acc.forEach((v, i) => { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255 * Math.min(1, v * 0.62); px[i * 4 + 3] = 255; }); const t = data(px, N, N); t.wrapS = t.wrapT = RepeatWrapping;
  const m = new ShaderMaterial({ uniforms: { ...s.u, uRun: { value: t } }, transparent: true, side: DoubleSide, toneMapped: false, vertexShader: 'attribute vec4 edge; varying vec4 vE; varying vec3 vW; void main() { vE = edge; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${SKY} uniform sampler2D uRun; uniform float uT, uLamp; varying vec4 vE; varying vec3 vW;
      void main() { float x = vE.x * vE.w * .13, a = texture2D(uRun, vec2(x, vE.y * .07 - uT * .42)).r, b = texture2D(uRun, vec2(x * 1.9 + .3, vE.y * .045 - uT * .27)).r, k = clamp(a * .7 + b * .5, 0., 1.);
        vec3 gold = mix(vec3(1., .30, .03), vec3(1., .80, .32), k) * (.95 + .5 * k) * uLamp, water = mix(vec3(.18, .46, .72), vec3(.85, .93, 1.), k) * (.35 + .75 * skyCol(vec3(0., .3, -.95))); vec3 c = mix(water, gold, vE.z);
        gl_FragColor = vec4(mix(c, inAir(c, vW), mix(1., .45, vE.z)), smoothstep(1., .82, abs(vE.x) + (a - .5) * .2) * smoothstep(-13., -7., vW.y));
        #include <colorspace_fragment>
      }` });
  const o = new Mesh(mergeGeometries(parts), m); o.renderOrder = 1; return o;
}
