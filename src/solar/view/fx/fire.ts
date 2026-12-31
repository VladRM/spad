/**
 * The fire of the Sun Dragon (made after src/duel/fx/march.ts) is a real volume: a box on the scene, and inside it the shader walks along the ray through a field of heat. So the jet has depth and direction from every side, goes round the shield, and hides behind the hero where it is behind him.
 * What the walk collects is ONE number, how hot it is along this ray; only then it becomes a colour, in clear bands (vermilion, amber, gold, cream). That keeps the shapes strong and the colours clean.
 * Colours are linear; they leave through three's own way out, so it is right on the screen and in a render target. Premultiplied: fire covers what is behind it, it is never washed into the sky.
 */
import { BackSide, BoxGeometry, DoubleSide, FrontSide, CustomBlending, Data3DTexture, LinearFilter, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, RepeatWrapping, RGFormat, ShaderMaterial, UnsignedByteType, type BufferGeometry, type IUniform, type Vector3 } from 'three';

const N = 64;
/** r: large soft lumps, g: small ones. Both tile. */
function lumps(): Data3DTexture {
  const data = new Uint8Array(N * N * N * 2);
  const layer = (cells: number, seed: number) => {
    const g = new Float32Array(cells ** 3 * 3); let s = seed; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < cells ** 3; i++) { const z = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - z * z); g[i * 3] = q * Math.cos(a); g[i * 3 + 1] = q * Math.sin(a); g[i * 3 + 2] = z; }
    return (x: number, y: number, z: number) => {
      x = x * cells / N; y = y * cells / N; z = z * cells / N; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), u = f(fx), v = f(fy), w = f(fz); let sum = 0;
      for (let c = 0; c < 8; c++) { const a = c & 1, b = c >> 1 & 1, d = c >> 2, i = ((X + a) % cells + (Y + b) % cells * cells + (Z + d) % cells * cells * cells) * 3; sum += (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w) * (g[i] * (fx - a) + g[i + 1] * (fy - b) + g[i + 2] * (fz - d)); }
      return sum;
    };
  };
  const a = layer(4, 7), b = layer(8, 91), c = layer(9, 5), d = layer(18, 33); let i = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = a(x, y, z) + 0.4 * b(x, y, z), q = c(x, y, z) + 0.45 * d(x, y, z); data[i++] = Math.max(0, Math.min(255, 127.5 + 185 * p)); data[i++] = Math.max(0, Math.min(255, 127.5 + 185 * q)); }
  const t = new Data3DTexture(data, N, N, N); t.format = RGFormat; t.type = UnsignedByteType; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
let shared: IUniform<Data3DTexture> | null = null;
export const noise = () => shared ??= { value: lumps() };

/** Colours of the fire, linear. `heat` 0..1. */
export const HEAT = `
  vec3 lin(float r, float g, float b) { return pow(vec3(r, g, b), vec3(2.2)); }
  vec3 fire(float h) {
    vec3 c = mix(lin(.70, .10, .05), lin(.92, .19, .03), smoothstep(.02, .16, h));
    c = mix(c, lin(1., .37, .04), smoothstep(.22, .32, h)); c = mix(c, lin(1., .62, .10), smoothstep(.42, .52, h)); c = mix(c, lin(1., .83, .30), smoothstep(.60, .70, h)); return mix(c, lin(1., .97, .80), smoothstep(.78, .90, h)); }
  vec3 gold(float h) { vec3 c = mix(lin(.86, .30, .03), lin(1., .60, .07), smoothstep(.05, .3, h)); c = mix(c, lin(1., .82, .26), smoothstep(.36, .5, h)); return mix(c, lin(1., .98, .84), smoothstep(.62, .8, h)); }
  vec3 frost(float h) { vec3 c = mix(lin(.05, .22, .75), lin(.12, .62, 1.), smoothstep(.05, .35, h)); c = mix(c, lin(.56, .95, 1.), smoothstep(.40, .55, h)); return mix(c, lin(1., 1., .92), smoothstep(.62, .85, h)); }
  vec4 show(vec3 c, float a) { return vec4(linearToOutputTexel(vec4(c, 1.)).rgb * a, a); }`;

export interface March { /** GLSL: `void field(vec3 p, out float f, out float h)`: f > 0 inside the fire (world units to its edge), h its heat 0..1. */ field: string; steps: number; /** how much of what is behind is covered by one unit of fire */ thick: number; /** the soot around it, 0 = none; its width in units */ smoke: number; rim?: number; tint?: 'fire' | 'gold' | /** uniform float cool: 0 fire .. 1 the hero's own light */ 'both'; /** GLSL `float pull(vec3 p)`: how far towards the eye it is drawn over what stands there (the jet over his lower jaw). */ pull?: boolean; /** longest step through empty air: how much the field may be trusted */ far?: number; near?: number; order: number;
  /** Longest step through empty air (0.6). */ leap?: number;
  /** Instead of a box: any closed skin, walked inwards from its front; with its own vertex code `vec4 place()` (world). `deep`: how far at most; the field returns f < -9. outside of it. */ skin?: { g: BufferGeometry; vertex: string; deep: number } }
const BOX = new BoxGeometry(1, 1, 1);
export class Volume {
  readonly mesh: Mesh; private readonly inv = { value: new Matrix4() };
  constructor(uniforms: Record<string, IUniform>, o: March) {
    const m = new ShaderMaterial({
      uniforms: { ...uniforms, lumps: noise(), inv: this.inv }, side: o.skin ? FrontSide : BackSide, transparent: true, depthWrite: false, depthTest: true, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      vertexShader: o.skin ? `varying vec3 wall; ${o.skin.vertex} void main() { vec4 w = place(); wall = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }` : 'varying vec3 wall; void main() { vec4 w = modelMatrix * vec4(position, 1.); wall = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float; precision highp sampler3D; uniform sampler3D lumps; uniform mat4 inv, projectionMatrix; varying vec3 wall; ${HEAT}
        ${o.field}
        ${o.tint === 'both' ? 'uniform float cool; vec3 warm(float h) { return cool > .5 ? frost(h) : fire(h); }' : ''}
        void main() {
          vec3 eye = cameraPosition, ray = normalize(wall - eye); ${o.skin ? `float from = distance(wall, eye), to = from + ${o.skin.deep.toFixed(2)};` : `vec3 O = (inv * vec4(eye, 1.)).xyz, D = (inv * vec4(ray, 0.)).xyz, a1 = (-.5 - O) / D, a2 = (.5 - O) / D, lo = min(a1, a2), hi = max(a1, a2);
          float from = max(max(lo.x, max(lo.y, lo.z)), .25), to = min(hi.x, min(hi.y, hi.z));`} if (ray.y < 0.) to = min(to, (.012 - eye.y) / ray.y); if (to <= from) discard;
          float t = from + ${((o.near ?? 0.07) * 0.35).toFixed(3)} * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), seen = 1., heat = 0., sum = 0., soot = 0., hit = -1.;
          for (int i = 0; i < ${o.steps}; i++) {
            if (t > to || seen < .03) break; vec3 p = eye + ray * t; float f, h; field(p, f, h);${o.skin ? ' if (f < -9.) break;' : ''}
            float go = f < 0. ? clamp(-f * ${(o.far ?? 0.7).toFixed(2)}, ${(o.near ?? 0.07).toFixed(3)}, ${(o.leap ?? 0.6).toFixed(2)}) : ${(o.near ?? 0.07).toFixed(3)} * (1. + .7 * smoothstep(1., .3, seen));
            float in1 = smoothstep(0., .07, f), a = 1. - exp(-in1 * go * ${o.thick.toFixed(1)} * (.30 + 2.1 * h)), b = seen * a * (.25 + 1.6 * h); heat += b * h; sum += b; seen *= 1. - a;
            ${o.smoke > 0 ? `soot += seen * go * smoothstep(-${(o.rim ?? 0.16).toFixed(2)}, -.02, f) * (1. - in1);` : ''}
            if (hit < 0. && 1. - seen > .22) hit = t; t += go;
          }
          float a = 1. - seen, k = smoothstep(.10, .46, a); soot = ${o.smoke > 0 ? `(1. - exp(-soot * ${o.smoke.toFixed(2)}))` : '0.'};
          vec3 c = ${o.tint === 'both' ? 'warm' : o.tint === 'gold' ? 'gold' : 'fire'}(sum > 0. ? heat / sum : 0.); float A = k + soot * (1. - k); if (A < .004) discard;
          c = mix(lin(.20, .09, .12), c, k / A); gl_FragColor = show(c, A);
          vec3 q = eye + ray * (hit > 0. ? hit : t < to ? t : to); ${o.pull ? 'q -= ray * pull(q);' : ''} vec4 z = projectionMatrix * viewMatrix * vec4(q, 1.); gl_FragDepth = clamp(.5 + .5 * z.z / z.w, 0., 1.);
        }`,
    });
    this.mesh = new Mesh(o.skin?.g ?? BOX, m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = o.order; this.mesh.visible = false;
  }
  /** The box: its middle, its three edges as (x axis in the floor's plane, size). */
  box(mid: Vector3, ax: number, az: number, long: number, high: number, wide: number) {
    this.mesh.matrix.set(ax * long, 0, -az * wide, mid.x, 0, high, 0, mid.y, az * long, 0, ax * wide, mid.z, 0, 0, 0, 1); this.mesh.matrixWorldNeedsUpdate = true; this.inv.value.copy(this.mesh.matrix).invert();
  }
}
/** Flat light in the same colours: premultiplied, linear, out through show() of HEAT. */
export const over = (uniforms: Record<string, IUniform>, vertexShader: string, fragmentShader: string, o: { depth?: boolean; pull?: number } = {}) => {
  const m = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: o.depth !== false, side: DoubleSide, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  m.forceSinglePass = true; if (o.pull) { m.polygonOffset = true; m.polygonOffsetFactor = -o.pull; m.polygonOffsetUnits = -o.pull * 4; } return m;
};
