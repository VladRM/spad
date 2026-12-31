/**
 * The trunk he heaves over the bank, made in code: ridged bark with moss on its back, a sawn end with rings, limbs broken to splinters, two boughs that still have their leaves, torn roots at the thick end.
 * Along x, 6.4 long, about 1.6 thick; -x = the sawn end, which lies towards the free side of the canal. The leaves stay low and lean away from the eye, so that they never hide what comes next.
 */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRADE } from '../../drum-nou/view/grade.ts';
import { material, srgb } from '../../comun/load.ts';
import { random } from '../../comun/util.ts';
import { NOISE } from './water.ts';

const C = { crack: srgb('#3b2018'), bark: srgb('#74452f'), ridge: srgb('#b58460'), wet: srgb('#54342a'), moss: srgb('#7db03c'), wood: srgb('#f0c98c'), ring: srgb('#b97b42'), heart: srgb('#a8622f'), leaf: [srgb('#2f7a34'), srgb('#4fa03a'), srgb('#8ccb45')], stem: srgb('#6a7a2c') };
const h2 = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const vn = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - w) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * w; };
const ss = (a: number, b: number, x: number) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** A sheet of n x m points, closed round n when asked. */
function sheet(n: number, m: number, f: (i: number, j: number, p: Vector3, c: Color) => void): BufferGeometry {
  const p = new Float32Array(n * m * 3), col = new Float32Array(n * m * 3), idx: number[] = [], P = new Vector3(), K = new Color(); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { f(i / (n - 1), j / (m - 1), P, K); P.toArray(p, (j * n + i) * 3); K.toArray(col, (j * n + i) * 3); if (i < n - 1 && j < m - 1) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('color', new BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // the seam round the bark must not show
  const N = g.attributes.normal; for (let j = 0; j < m; j++) { const a = j * n, b = a + n - 1; if (Math.abs(p[a * 3] - p[b * 3]) + Math.abs(p[a * 3 + 1] - p[b * 3 + 1]) + Math.abs(p[a * 3 + 2] - p[b * 3 + 2]) < 1e-3) { const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } } return g;
}
/** A limb along a bent line, ridged, thinner towards its end; `torn`: ends in pale splinters. */
function limb(pts: [number, number, number][], r0: number, r1: number, torn: boolean, seed: number): BufferGeometry[] {
  const line = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), { tangents: T, normals: N, binormals: B } = line.computeFrenetFrames(14), at = new Vector3(), out = [sheet(13, 15, (u, v, p, c) => { const j = Math.round(v * 14), a = u * Math.PI * 2, w = 0.5 + 0.5 * Math.sin(a * 5 + Math.sin(v * 7 + seed) * 1.4), r = (r0 + (r1 - r0) * v) * (0.9 + 0.2 * w); line.getPoint(v, at); p.copy(at).addScaledVector(N[j], Math.cos(a) * r).addScaledVector(B[j], Math.sin(a) * r); c.copy(C.crack).lerp(C.bark, ss(0, 0.5, w)).lerp(C.ridge, 0.7 * ss(0.6, 1, w)); })];
  if (torn) { const end = line.getPoint(1), t = T[14], rnd = random(seed + 5); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, q = r1 * 0.62, l = r1 * (1.2 + 1.9 * rnd()), foot = end.clone().addScaledVector(N[14], Math.cos(a) * q).addScaledVector(B[14], Math.sin(a) * q).addScaledVector(t, -0.03); out.push(sheet(5, 2, (u, v, p, c) => { const b = u * 6.283, w = r1 * 0.55 * (1 - v); p.copy(foot).addScaledVector(N[14], Math.cos(b) * w).addScaledVector(B[14], Math.sin(b) * w).addScaledVector(t, l * v); c.copy(C.wood).lerp(C.ring, 0.55 * (1 - v)); })); } }
  return out;
}
/** Real leaves, folded along the middle, thick outside, dark inside. */
function leaves(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, n: number, seed: number): BufferGeometry {
  const rnd = random(seed), pos: number[] = [], col: number[] = [], idx: number[] = [], D = new Vector3(), U = new Vector3(), S = new Vector3(), P = new Vector3(), up = new Vector3(0, 1, 0), k = new Color();
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283, h = -0.35 + 1.35 * rnd(), q = Math.sqrt(Math.max(0, 1 - h * h * 0.9)), deep = 0.55 + 0.45 * Math.sqrt(rnd()); D.set(Math.cos(a) * q, h, Math.sin(a) * q); P.set(cx + D.x * rx * deep, cy + D.y * ry * deep, cz + D.z * rz * deep); U.copy(D).multiplyScalar(0.8).add(S.set(rnd() - 0.5, 0.25 - 0.5 * rnd(), rnd() - 0.5)).normalize(); S.crossVectors(U, up).normalize(); const N = new Vector3().crossVectors(S, U).normalize(), L = 0.30 + 0.14 * rnd(), W = L * 0.36, base = pos.length / 3;
    k.copy(C.leaf[0]).lerp(C.leaf[1], ss(0.6, 0.95, deep)).lerp(C.leaf[2], (0.2 + 0.6 * rnd()) * ss(-0.1, 0.9, h)); const put = (l: number, w: number, f: number, s: number) => { pos.push(P.x + U.x * l + S.x * w + N.x * f, P.y + U.y * l + S.y * w + N.y * f, P.z + U.z * l + S.z * w + N.z * f); col.push(k.r * s, k.g * s, k.b * s); };
    put(0, 0, 0, 0.62); put(L * 0.32, -W, 0.05, 0.95); put(L * 0.36, 0, -0.03, 0.72); put(L * 0.32, W, 0.05, 0.95); put(L * 0.72, -W * 0.78, 0.01, 1.05); put(L * 0.72, W * 0.78, 0.01, 1.05); put(L, 0, -0.08, 1.1); for (const [a, b, c] of [[0, 2, 1], [0, 3, 2], [1, 2, 4], [2, 3, 5], [2, 6, 4], [2, 5, 6]]) idx.push(base + a, base + b, base + c);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function trunk(): BufferGeometry {
  const parts: BufferGeometry[] = [], R = (x: number, a: number) => 0.70 + 0.10 * ss(-1, 3.2, x) + 0.035 * Math.sin(a * 3 + x) + 0.05 * Math.sin(x * 1.9 + 1) + 0.10 * ss(-2.75, -3.15, x) * 0.5 + 0.12 * ss(2.3, 3.2, x) * (0.5 + 0.5 * Math.sin(a * 5));
  const bark = (u: number, x: number) => { const a = u * 6.283185, w = u * 15 + 0.42 * Math.sin(x * 1.3 + 1) * Math.sin(a) + 0.20 * Math.sin(x * 2.9 + Math.cos(a) * 3), f = Math.abs(((w % 1) + 1) % 1 - 0.5) * 2, n = Math.floor(w + 1e-4), q = ((w % 1) + 1) % 1, cut = Math.abs(((x * 0.42 + 0.16 * q + h2(((n % 15) + 15) % 15, 3) * 5) % 1 + 1) % 1 - 0.5) * 2; return Math.min(ss(0.97, 0.45, f), 0.25 + 0.75 * ss(0.99, 0.90, cut)); };
  // bark: long plates with deep cracks between them
  parts.push(sheet(181, 84, (u, v, p, c) => { const x = -3.15 + 6.3 * v, a = -u * 6.283185, k = bark(u, x), n = vn(Math.cos(a) * 2 + x * 1.3 + 9, Math.sin(a) * 2 + x * 0.4), r = R(x, a) + 0.095 * k + 0.05 * n; p.set(x, Math.sin(a) * r, Math.cos(a) * r); const top = Math.sin(a); c.copy(C.crack).lerp(C.bark, ss(0.05, 0.6, k)).lerp(C.ridge, ss(0.7, 1, k) * (0.25 + 0.75 * n) * (0.6 + 0.4 * top)); c.lerp(C.wet, 0.75 * ss(-0.15, -0.6, top)); c.lerp(C.moss, 0.9 * ss(0.45, 0.8, top + 0.5 * (vn(x * 1.6 + 4, a * 1.5) - 0.5)) * ss(0.42, 0.62, vn(x * 0.9 + 1, 2)) * (0.5 + 0.5 * k)); }));
  // the sawn end: a lip of bark, rings, a crack to the heart
  parts.push(sheet(73, 22, (u, v, p, c) => { const a = u * 6.283185, r = (1 - v) * (R(-3.15, -a) + 0.05), q = 1 - v, w = q * 7.5 + 0.35 * Math.sin(a * 2 + 1) + 0.15 * Math.sin(a * 5), ring = Math.abs((w % 1) - 0.5) * 2, split = ss(0.10, 0.02, Math.abs(((a - 1.1 + 0.15 * Math.sin(q * 9)) + 9.42) % 6.283 - 3.1416)) * ss(0.95, 0.3, q); p.set(-3.17 + (q > 0.9 ? 0 : 0.07) + 0.03 * vn(a * 3, q * 5) + 0.05 * split, Math.sin(a) * r + 0.02, Math.cos(a) * r); c.copy(C.wood).lerp(C.ring, 0.75 * ss(0.45, 0.95, ring)).lerp(C.heart, 0.7 * ss(0.22, 0.05, q)).lerp(C.crack, 0.8 * split); if (q > 0.9) c.copy(C.bark); }));
  parts.push(sheet(25, 3, (u, v, p, c) => { const a = -u * 6.283185, r = (1 - v) * R(3.15, a); p.set(3.15 + 0.12 * v, Math.sin(a) * r, Math.cos(a) * r); c.copy(C.wet).lerp(C.crack, v); }));
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.2, y = Math.sin(a), z = Math.cos(a), l = 0.75 + 0.5 * h2(i, 7); parts.push(...limb([[2.8, y * 0.5, z * 0.5], [3.3, y * 0.75, z * 0.75], [3.3 + l * 0.6, y * (0.95 + 0.25 * l), z * 1.05], [3.35 + l, y * 1.15 + 0.2 * Math.sin(i * 3), z * (1.25 + 0.2 * l)]], 0.27, 0.05, false, i)); }
  // limbs: broken short ones, and two that kept their leaves
  parts.push(...limb([[-1.95, 0.45, 0.25], [-2.05, 0.95, 0.42], [-2.3, 1.28, 0.5]], 0.23, 0.13, true, 1), ...limb([[0.15, 0.2, 0.55], [0.1, 0.4, 0.98], [-0.1, 0.62, 1.25]], 0.2, 0.11, true, 2), ...limb([[2.1, 0.5, 0.2], [2.25, 1.0, 0.35], [2.55, 1.3, 0.35]], 0.22, 0.12, true, 3));
  parts.push(...limb([[-0.75, 0.45, -0.15], [-0.85, 0.95, -0.4], [-0.6, 1.2, -0.75]], 0.19, 0.06, false, 4), ...limb([[1.25, 0.45, -0.1], [1.3, 0.95, -0.35], [1.6, 1.25, -0.7]], 0.2, 0.06, false, 5), leaves(-0.62, 1.22, -0.72, 0.78, 0.46, 0.55, 150, 6), leaves(1.55, 1.25, -0.7, 0.85, 0.5, 0.6, 170, 8), leaves(-2.35, 1.3, 0.5, 0.25, 0.2, 0.22, 9, 9), leaves(0.6, 0.72, 0.45, 0.35, 0.16, 0.25, 12, 11));
  return mergeGeometries(parts)!;
}
/** Light on the outline, so that a thing stands off from the water behind it. */
function rim(m: MeshStandardMaterial, c: string, k: number) {
  const x = m.clone(), old = m.onBeforeCompile, q = srgb(c); x.side = DoubleSide; x.roughness = 0.78; x.onBeforeCompile = (s, r) => { old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight += vec3(${q.r.toFixed(3)}, ${q.g.toFixed(3)}, ${q.b.toFixed(3)}) * ${k.toFixed(2)} * pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6) * (.45 + .55 * smoothstep(-.4, .6, normal.y)) * (vColor.g > vColor.r * 1.15 ? .18 : 1.);\n#include <opaque_fragment>`); }; x.customProgramCacheKey = () => `tobogan-rim-${c}`; return x;
}
/** The trunk and the water that breaks on it. */
export function makeLogs(n: number, time: { value: number }) {
  const g = trunk(), m = rim(material('paint') as MeshStandardMaterial, '#ffd08a', 0.75), sea = new PlaneGeometry(9.6, 5.2); sea.rotateX(-Math.PI / 2);
  return Array.from({ length: n }, () => {
    const log = new Mesh(g, m); log.castShadow = log.receiveShadow = true; log.scale.setScalar(1.02); const k = { value: 0 };
    const foam = new Mesh(sea, new ShaderMaterial({ uniforms: { t: time, k }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // a white roll in front, where it ploughs; torn strips behind
      fragmentShader: `${GRADE}\n${NOISE} uniform float t, k; varying vec2 q; void main() { float x = clamp(q.x, -3.1, 3.3), d = length(vec2((q.x - x) * .8, q.y)), front = step(0., q.y), n = vn(vec2(q.x * 2.2, q.y * 2. - t * 5.)) * .6 + vn(vec2(q.x * 5., q.y * 4. - t * 9.)) * .4, wide = mix(1.9, 1.35, front), a = smoothstep(wide, .75, d + (n - .5) * .9) * smoothstep(.25, .6, n + .55 * smoothstep(1.15, .8, d)); a = max(a, .85 * smoothstep(1.12, .92, d + .16 * (n - .5))) * smoothstep(4.8, 3.9, abs(q.x)) * k; float dark = .45 * k * smoothstep(2.2, .8, d); vec3 c = mix(vec3(.45, .85, .92), vec3(.96, 1., 1.), smoothstep(.3, .75, n + .2)); gl_FragColor = vec4(roadGrade(c), 1.);\n#include <colorspace_fragment>\n gl_FragColor.rgb = gl_FragColor.rgb * a + vec3(.0, .07, .10) * dark * (1. - a); gl_FragColor.a = a + dark * (1. - a); }` })); foam.renderOrder = 2; return { log, foam, k };
  });
}
