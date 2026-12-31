/** The bodies of the things: plain shapes in one cheap shader that is readable at night without any lamp of the stage, and that can be cut through along any plane. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LIGHT, PALE, VIOLET } from './things-ink.ts';

/** One colour per part; parts are put together into one mesh. */
export function part(g: THREE.BufferGeometry, color: string, at: [number, number, number] = [0, 0, 0], turn: [number, number, number] = [0, 0, 0], size: [number, number, number] = [1, 1, 1]) {
  const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k);
  o.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)));
  const c = new THREE.Color(color), n = o.getAttribute('position').count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o;
}
export const join = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!;

const VERT = `varying vec3 vN, vP, vC, vE; varying vec4 vCut; varying float vGlow;
  #ifdef CUT
  attribute vec4 cut; attribute float glow;
  #endif
  #include <fog_pars_vertex>
  void main() {
    vec3 transformed = position, nn = normal; vP = position; vCut = vec4(0.); vGlow = 0.;
    #ifdef USE_COLOR
    vC = color;
    #else
    vC = vec3(1.);
    #endif
    #ifdef CUT
    vCut = cut; vGlow = glow;
    #endif
    #ifdef USE_INSTANCING
    transformed = (instanceMatrix * vec4(position, 1.)).xyz; nn = mat3(instanceMatrix) * normal;
    #endif
    vec4 w = modelMatrix * vec4(transformed, 1.); vN = normalize(mat3(modelMatrix) * nn); vE = cameraPosition - w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
/** `cut`: instances may be cut (attribute cut = normal of the plane + 1; what lies behind it is gone). */
export function solid(cut = false, fog = true) {
  return new THREE.ShaderMaterial({
    vertexColors: true, fog, side: cut ? THREE.DoubleSide : THREE.FrontSide, defines: cut ? { CUT: 1 } : {}, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), flash: { value: 0 }, low: { value: 0 }, inner: { value: new THREE.Color(PALE) }, edge: { value: new THREE.Color(LIGHT) } }, vertexShader: VERT,
    fragmentShader: `uniform float flash, low; uniform vec3 inner, edge; varying vec3 vN, vP, vC, vE; varying vec4 vCut; varying float vGlow;
      #include <fog_pars_fragment>
      void main() {
        float hot = 0.; if (vCut.w > .5) { float d = dot(vP, vCut.xyz); if (d < 0.) discard; hot = 1. - smoothstep(.0, .09, d); }
        vec3 n = normalize(vN), e = normalize(vE); if (!gl_FrontFacing) n = -n;
        float key = max(0., dot(n, normalize(vec3(.45, .8, -.5)))), rim = pow(1. - max(0., dot(n, e)), 3.), under = max(0., -n.y);
        vec3 c = vC * (.34 + .9 * key + .16 * n.y) + vec3(.32, .34, .62) * rim * .5 + inner * vC * under * low; c += inner * vC * vGlow; c = mix(c, vec3(1.), flash); c = mix(c, mix(edge, vec3(1.), .5), hot);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
/** Glass: clear in the middle, bright at the rim. */
export function glass() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, defines: { CUT: 1 }, uniforms: { rim: { value: new THREE.Color(PALE) }, deep: { value: new THREE.Color(VIOLET) }, edge: { value: new THREE.Color(LIGHT) } }, vertexShader: VERT,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    fragmentShader: `uniform vec3 rim, deep, edge; varying vec3 vN, vP, vC, vE; varying vec4 vCut; varying float vGlow;
      void main() {
        float hot = 0.; if (vCut.w > .5) { float d = dot(vP, vCut.xyz); if (d < 0.) discard; hot = 1. - smoothstep(.0, .11, d); }
        vec3 n = normalize(vN), e = normalize(vE); float back = gl_FrontFacing ? 1. : .45; if (!gl_FrontFacing) n = -n;
        float f = pow(1. - max(0., dot(n, e)), 2.2), shine = smoothstep(.93, .97, dot(n, normalize(vec3(.35, .75, -.75)))) + .4 * smoothstep(.975, .985, dot(n, normalize(vec3(-.5, -.1, -.8))));
        vec3 c = mix(deep * .5, mix(rim, edge, max(0., vGlow - 1.)), f); shine *= 1. - vCut.w * .85; float a = (.12 + f * .8 + shine) * back; c = mix(c, vec3(1.), clamp(shine + hot, 0., 1.)); c = mix(c, edge, hot * .4); a = clamp(max(a, hot), 0., 1.) * clamp(vGlow, 0., 1.);
        vec4 o = linearToOutputTexel(vec4(c, 1.)); gl_FragColor = vec4(o.rgb * a, a * .55);
      }`,
  });
}

const M = new THREE.Matrix4(), S = new THREE.Vector3();
/** Many of one shape, written anew on every picture. */
export class Many {
  readonly mesh: THREE.InstancedMesh; private readonly cut: THREE.InstancedBufferAttribute; private readonly glow: THREE.InstancedBufferAttribute; private n = 0;
  constructor(g: THREE.BufferGeometry, m: THREE.Material, private readonly max: number, order = 0) {
    this.cut = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.glow = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('cut', this.cut); g.setAttribute('glow', this.glow);
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.count = 0;
  }
  begin() { this.n = 0; }
  put(p: THREE.Vector3, q: THREE.Quaternion, size: number, glow = 0, normal: THREE.Vector3 | null = null) {
    if (this.n >= this.max) return; const i = this.n++; this.mesh.setMatrixAt(i, M.compose(p, q, S.setScalar(size))); this.glow.setX(i, glow); if (normal) this.cut.setXYZW(i, normal.x, normal.y, normal.z, 1); else this.cut.setXYZW(i, 0, 0, 0, 0);
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) this.mesh.instanceMatrix.needsUpdate = this.cut.needsUpdate = this.glow.needsUpdate = true; }
}
