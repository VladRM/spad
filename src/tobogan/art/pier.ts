/**
 * What he heaves over the bank: a piece of the aqueduct itself, torn out and sent down the water on its feet. A tower with a golden capital on the free side, a broken column and the stump of an arch behind it, up to the bank.
 * It is the opposite of a wave: upright, stone, three times as high as the hero, so that nobody thinks of jumping. x = -3.1 (towards the free side) .. 2.4 (the bank), y = 0 the water, z + = the front. Mirrored with scale.x = -1 for the other side.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CustomBlending, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Shape, ExtrudeGeometry, type Material, type MeshStandardMaterial } from 'three';
import { GRADE } from '../../drum-nou/view/grade.ts';
import { material, srgb } from '../../comun/load.ts';
import { random } from '../../comun/util.ts';
import { Kit, leaves, TONE, vine } from './stone.ts';
import { NOISE } from './water.ts';

const T = { pale: srgb('#e3d3b6'), stone: srgb('#cdb893'), warm: srgb('#b89c74'), wet: srgb('#6f7f7c'), core: srgb('#6d6a70'), gold: srgb('#e2a63a'), torn: srgb('#a59a8e') };
/** The front edge of the stone, by which the water is parted. */
export const PIER = { in: -3.1, out: 2.4, front: 1.1, high: 5.5 };

/** Courses of cut blocks round a dark core; `top(x)` = how high the wall still stands there. */
function courses(k: Kit, x0: number, x1: number, deep: number, from: number, to: number, seed: number, top: (x: number) => number = () => 99, taper = 0) {
  const r = random(seed), H = 0.56, rows = Math.round((to - from) / H), mid = (x0 + x1) / 2;
  for (let j = 0; j < rows; j++) {
    const y = from + H * (j + 0.5), q = 1 - taper * j / rows, w = (x1 - x0) * q, d = deep * q, n = Math.max(1, Math.round(w / 0.8)) + (j % 2), a = mid - w / 2;
    if (top(mid) > y) k.box(w - 0.16, H, d - 0.16, T.core, mid, y, 0, 0.02);
    for (let i = 0; i < n; i++) { // every second course begins with half a block
      const L = j % 2 ? w / (n - 1) : w / n, s = j % 2 ? (i === 0 || i === n - 1 ? L / 2 : L) : L, x = j % 2 ? (i === 0 ? a + L / 4 : i === n - 1 ? a + w - L / 4 : a + L * i) : a + L * (i + 0.5); if (top(x) < y) continue;
      const tone = (y < 0.35 ? T.wet : [T.pale, T.stone, T.pale, T.warm][Math.floor(r() * 4)]).clone().multiplyScalar(0.94 + 0.1 * r()), out = 0.05 * r(); k.box(s - 0.045, H - 0.045, d + out, tone, x, y, 0, 0.07);
    }
  }
}
function build() {
  const s = new Kit(), b = new Kit(), g = new Kit(), r = random(12), ax = -2.05, chunk = (x: number, y: number, z: number, w: number, h: number, d: number, c: Color, seed = r() * 6) => s.add(new IcosahedronGeometry(1, 0), c, { x, y, z, s: [w, h, d], ry: seed, rz: seed * 0.3, flat: true, shade: 0.35 });
  // the tower
  courses(s, -3.02, -1.08, 1.9, -0.55, 4.0, 3, undefined, 0.08);
  for (const [y, w, h] of [[0.42, 2.22, 0.24], [2.86, 2.04, 0.16], [4.12, 2.12, 0.26], [4.40, 2.4, 0.32], [4.70, 2.0, 0.28], [4.95, 1.4, 0.24]]) b.box(w, h, w * 0.95, T.gold, ax, y, 0, 0.07);
  b.add(new CylinderGeometry(0.05, 0.42, 0.62, 4), T.gold, { x: ax, y: 5.36, ry: Math.PI / 4, flat: true });
  // its window: a slit with a round head, light inside, a frame of gold; on the front and on the side of the free water
  const slit = (w: number, h: number) => { const q = new Shape(); q.moveTo(-w, 0); q.lineTo(w, 0); q.lineTo(w, h); q.absarc(0, h, w, 0, Math.PI, false); q.closePath(); return q; };
  for (const [x, z, ry] of [[ax, 0.93, 0], [ax - 0.96, 0, -Math.PI / 2]] as const) { b.add(new ExtrudeGeometry(slit(0.34, 1.02), { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 8 }), T.gold, { x, y: 1.16, z, ry }); g.add(new ExtrudeGeometry(slit(0.2, 0.92), { depth: 0.16, bevelEnabled: false, curveSegments: 8 }), TONE.light, { x, y: 1.28, z, ry, shade: 0.35 }); }
  // the column: fluted, broken off
  const col = new CylinderGeometry(0.44, 0.52, 4.0, 60, 6), p = col.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), q = 1 - 0.17 * Math.abs(Math.cos(a * 5)) ** 3; p.setXYZ(i, x * q, y > 1.9 ? y + 0.42 * Math.cos(a - 2.6) + 0.12 * Math.sin(a * 3) : y, z * q); }
  s.add(col, T.pale, { x: -0.36, y: 1.7, z: 0.42, ry: 0.16, flat: true, shade: 0.34 }); for (const [y, w] of [[0.38, 0.66], [2.95, 0.58]]) b.add(new CylinderGeometry(w, w, 0.2, 20), T.gold, { x: -0.36, y, z: 0.42 });
  // the wall behind it, and the stump of the arch that went over the next bay
  courses(s, -1.1, 1.0, 1.15, -0.55, 3.4, 7, (x) => 3.3 - 0.35 * Math.abs(x)); courses(s, 0.75, 2.36, 1.7, -0.55, 3.9, 9, (x) => (x < 1.5 ? 3.85 : 3.1));
  b.box(1.86, 0.2, 1.8, T.gold, 1.55, 2.55, 0, 0.06);
  for (let i = 0; i < 3; i++) s.add(new BoxGeometry(0.52, 0.62, 1.2), [T.pale, T.warm, T.stone][i], { x: 0.62 - 0.36 * i + 0.02 * i * i, y: 3.42 + 0.34 * i - 0.05 * i * i, z: 0, rz: 0.55 + 0.24 * i, shade: 0.2 });
  // where it was torn out: raw stone below, rubble and rocks round the foot
  for (let i = 0; i < 14; i++) chunk(-2.8 + 5 * (i / 13), -0.75 - 0.5 * r(), (r() - 0.5) * 1.2, 0.42 + 0.3 * r(), 0.7 + 0.5 * r(), 0.5 + 0.3 * r(), i % 2 ? T.torn : T.core);
  for (const [x, z, w, h] of [[-2.9, 0.85, 0.42, 0.5], [-1.15, 1.05, 0.5, 0.55], [0.45, 0.95, 0.55, 0.72], [1.5, 0.98, 0.45, 0.5], [2.2, 0.7, 0.4, 0.75]]) chunk(x, 0.1, z, w, h, w * 0.9, TONE.rock);
  // moss on every ledge, and what hangs from it
  const moss = (x: number, y: number, z: number, w: number, h: number, d = w) => s.add(new IcosahedronGeometry(1, 1), r() < 0.5 ? TONE.moss : TONE.leaf, { x, y, z, s: [w, h, d], ry: r() * 6, flat: true, shade: 0.45 });
  for (const [x, y, z, w, h] of [[-0.55, 3.62, 0.40, 0.36, 0.22], [1.15, 3.95, 0.2, 0.5, 0.26], [1.9, 3.45, 0.3, 0.55, 0.3], [2.1, 2.72, 0.85, 0.34, 0.2], [0.35, 3.25, 0.35, 0.4, 0.2], [0.5, 0.75, 1.0, 0.42, 0.22], [-1.2, 0.58, 1.12, 0.36, 0.18], [2.2, 0.8, 0.75, 0.32, 0.2], [-2.95, 4.62, 0.7, 0.28, 0.14]]) { moss(x, y, z, w, h); leaves(s, r, r() < 0.5 ? TONE.moss : TONE.leaf, x, y, z, w * 0.9, 12, w * 0.55); }
  for (const [x, y, z, n] of [[1.85, 3.25, 0.88, 6], [1.45, 3.35, 0.88, 4], [0.2, 3.1, 0.62, 5], [2.2, 3.1, 0.88, 4], [-2.85, 4.3, 1.1, 4], [-2.6, 4.25, 1.14, 3]]) vine(s, r, x, y, z + 0.03, n * 0.24, 0.3);
  return { stone: s.done(), gold: b.done(), glow: g.done() };
}
/** Light on the outline, so that it stands off from the crab and the banks behind it, which are of the same stone. */
function rim(name: 'paint' | 'metal', c: string, k: number) {
  const m = material(name) as MeshStandardMaterial, x = m.clone(), old = m.onBeforeCompile, q = srgb(c); if (name === 'paint') x.roughness = 0.72; x.onBeforeCompile = (s, r) => { old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight += vec3(${q.r.toFixed(3)}, ${q.g.toFixed(3)}, ${q.b.toFixed(3)}) * ${k.toFixed(2)} * pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.4) * (.5 + .5 * smoothstep(-.4, .6, normal.y));\n#include <opaque_fragment>`); }; x.customProgramCacheKey = () => `tobogan-pier-${name}`; return x;
}
/** The water it ploughs up: a sheet that climbs the stone, highest at the edge of the free side, and curls off it. */
function prow() {
  const line: [number, number, number][] = [[-3.7, -2.6, 0.1], [-3.42, -1.2, 0.3], [-3.22, 0.1, 0.6], [-2.95, 1.0, 0.95], [-2.1, 1.3, 0.62], [-0.6, 1.32, 0.34], [1.0, 1.28, 0.28], [2.5, 1.12, 0.32]], N = 72, M = 9, pos: number[] = [], way: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) { const f = i / N * (line.length - 1), a = Math.min(line.length - 2, Math.floor(f)), t = f - a, s = t * t * (3 - 2 * t), A = line[a], B = line[a + 1], x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t, h = A[2] + (B[2] - A[2]) * s, l = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = -(B[1] - A[1]) / l, nz = (B[0] - A[0]) / l;
    for (let j = 0; j <= M; j++) { const v = j / M, o = 0.62 * (1 - v) ** 2 + 0.34 * v ** 4; pos.push(x + nx * o, 0.02 + 0.95 * h * Math.sin(v * 1.5), z + nz * o); way.push(i / N, v, h); if (i < N && j < M) { const q = i * (M + 1) + j; idx.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); } } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('way', new BufferAttribute(new Float32Array(way), 3)); g.setIndex(idx); return g;
}
export interface Pier { body: Group; /** lies on the water, not mirrored by hand: scale.x like the body */ foam: Group; /** 0..1 how much water breaks on it */ k: { value: number }; /** which one it is now, and how far it hangs back because he stands in its way */ id: number; held: number }
export function makePiers(n: number, time: { value: number }): Pier[] {
  const { stone, gold, glow } = build(), paint = rim('paint', '#ffe0a6', 0.62), metal = rim('metal', '#fff0b8', 0.7), sea = new PlaneGeometry(10.4, 7.2), bow = prow(); sea.rotateX(-Math.PI / 2); sea.translate(-0.6, 0, -1.2);
  const water = (k: { value: number }, vertexShader: string, fragmentShader: string) => new ShaderMaterial({ uniforms: { t: time, k }, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader, fragmentShader: `${GRADE}\n${NOISE} uniform float t, k; ${fragmentShader}` });
  return Array.from({ length: n }, () => {
    const body = new Group(), foam = new Group(), k = { value: 0 }; for (const [g, m] of [[stone, paint], [gold, metal], [glow, material('glow')]] as [BufferGeometry, Material][]) { const x = new Mesh(g, m); x.castShadow = x.receiveShadow = m !== material('glow'); body.add(x); }
    // white all round the foot, a dark hollow before it, and one long white arm that opens from the edge into the free water and is left behind
    const flat = new Mesh(sea, water(k, 'varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `varying vec2 q; void main() { float n = vn(vec2(q.x * 2.2, q.y * 2. - t * 5.)) * .6 + vn(vec2(q.x * 5., q.y * 4. - t * 9.)) * .4; vec2 e = max(abs(q - vec2(-.35, 0.)) - vec2(2.6, .75), 0.); float d = length(e), a = smoothstep(1.25, .3, d + (n - .5) * .9) * smoothstep(.2, .55, n + .5 * smoothstep(.8, .3, d));
      float s = 1.2 - q.y, arm = abs(q.x + 3.1 + .30 * s) - .05 * s; a = max(a, step(0., s) * smoothstep(.34, .02, arm + (n - .5) * .35) * smoothstep(5., 1.2, s) * .95); a *= smoothstep(4.6, 3.4, abs(q.x + 1.) - .6) * k; float dark = .5 * k * smoothstep(1.5, .3, d);
      vec3 c = mix(vec3(.45, .85, .92), vec3(.96, 1., 1.), smoothstep(.3, .75, n + .2)); gl_FragColor = vec4(roadGrade(c), 1.);\n#include <colorspace_fragment>\n gl_FragColor.rgb = gl_FragColor.rgb * a + vec3(.0, .07, .10) * dark * (1. - a); gl_FragColor.a = a + dark * (1. - a); }`)); flat.renderOrder = 2;
    const sheet = new Mesh(bow, water(k, 'attribute vec3 way; varying vec3 q; uniform float t; void main() { q = way; vec3 p = position; p.y *= 1. + .22 * sin(way.x * 40. + t * 11.) * way.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', `varying vec3 q; void main() { float n = vn(vec2(q.x * 46., q.y * 2.2 - t * 6.)) * .55 + vn(vec2(q.x * 110., q.y * 5. - t * 12.)) * .45, up = q.y + (n - .5) * .75, a = smoothstep(1.02, .72, up) * smoothstep(0., .1, q.y) * smoothstep(0., .08, q.x) * k * (.55 + .45 * smoothstep(.3, .6, n + .3 * q.y));
      vec3 c = mix(vec3(.10, .56, .66), vec3(.55, .90, .95), smoothstep(.25, .6, n)); c = mix(c, vec3(.97, 1., 1.), max(smoothstep(.45, .8, up), smoothstep(.62, .8, n))); gl_FragColor = vec4(roadGrade(c), 1.);\n#include <colorspace_fragment>\n gl_FragColor *= a; }`)); sheet.renderOrder = 3;
    foam.add(flat, sheet); return { body, foam, k, id: -1, held: 0 };
  });
}
