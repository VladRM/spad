/**
 * The arrows of the Cricket: the light one, the big golden one, the one sent back in light blue; also the one on his string.
 * Made in code. Seen head on they must be more than a dot: a star of four blades, feathers wider than the shaft, a halo, rays that turn the other way.
 * Two draw calls: solid parts and light (additive). `shade`: 0 deep, 0.5 the colour, 1 white. `turn`: how fast a corner turns about the shaft. `quad`: corner of a halo that faces the camera.
 */
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial, Vector3 } from 'three';
import { clamp01, srgb } from '../../comun/load.ts';
import { KIND } from '../tuning.ts';
import type { Shot } from '../types.ts';

export const ARROW = { /** tip and nock on the z axis, for a light and a heavy one; the root is where the blades are widest */ tip: 0.3, nock: -1.22, tipBig: 0.62, nockBig: -1.3 } as const;
const GOLD = srgb('#FFB81E'), LIGHT = srgb('#6FEAFF');

/** Collects triangles with their numbers. */
class Pile {
  p: number[] = []; shade: number[] = []; turn: number[] = []; quad: number[] = [];
  tri(a: number[], b: number[], c: number[], s: number | [number, number, number], turn = 1) { this.p.push(...a, ...b, ...c); const q = typeof s === 'number' ? [s, s, s] : s; this.shade.push(...q); this.turn.push(turn, turn, turn); this.quad.push(0, 0, 0, 0, 0, 0); }
  four(a: number[], b: number[], c: number[], d: number[], s: [number, number, number, number] | number, turn = 1) { const q = typeof s === 'number' ? [s, s, s, s] : s; this.tri(a, b, c, [q[0], q[1], q[2]], turn); this.tri(a, c, d, [q[0], q[2], q[3]], turn); }
  halo(z: number, r: number, s: number) { const c = [[-r, -r], [r, -r], [r, r], [-r, r]]; for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(0, 0, z); this.shade.push(s); this.turn.push(0); this.quad.push(...c[i]); } }
  get geometry() { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('shade', new Float32BufferAttribute(this.shade, 1)); g.setAttribute('turn', new Float32BufferAttribute(this.turn, 1)); g.setAttribute('quad', new Float32BufferAttribute(this.quad, 2)); return g; }
}
const at = (a: number, r: number, z: number) => [Math.cos(a) * r, Math.sin(a) * r, z];

function build(big: boolean) {
  const solid = new Pile(), light = new Pile(), R = big ? 0.6 : 0.27, tip = big ? ARROW.tipBig : ARROW.tip, nock = big ? ARROW.nockBig : ARROW.nock, back = big ? -0.34 : -0.17, w = big ? 0.055 : 0.028;
  // shaft: six sides, lighter above
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, b = (i + 1) / 6 * Math.PI * 2, s = 0.38 + 0.22 * Math.sin((a + b) / 2); solid.four(at(a, w, nock), at(b, w, nock), at(b, w, 0), at(a, w, 0), s, 0); }
  // head: four blades, each a ridge with two slopes, swept back into barbs
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + Math.PI / 4, h = 0.42, T = [0, 0, tip], O = at(a, R, back * 0.55), B = at(a, R * 0.3, back * 0.3), l = at(a - h, R * 0.3, 0), r = at(a + h, R * 0.3, 0);
    solid.tri(T, l, O, [1, 0.55, 0.75]); solid.tri(T, O, r, [0.85, 0.5, 0.28]); solid.tri(l, B, O, 0.25); solid.tri(B, r, O, 0.16);
    const n = at(a + Math.PI / 4, R * 0.13, 0); solid.tri(T, r, n, [0.7, 0.2, 0.25]); solid.tri(T, n, at(a + Math.PI / 2 - h, R * 0.3, 0), [0.7, 0.25, 0.2]);
  }
  // feathers
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + Math.PI / 2, f = big ? 0.24 : 0.13, z = nock; for (const s of [1, -1]) { const q = [at(a, w * 0.8, z + 0.34 * (big ? 1.3 : 1)), at(a, f, z + 0.12), at(a, f, z - 0.1), at(a, w * 0.8, z)]; if (s < 0) q.reverse(); solid.four(q[0], q[1], q[2], q[3], s > 0 ? [0.4, 0.8, 0.9, 0.35] : [0.3, 0.7, 0.6, 0.3], 0); } }
  if (big) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2; for (const [r0, r1, z0, z1, s] of [[0.13, 0.17, -0.42, -0.36, 0.9], [0.17, 0.13, -0.5, -0.42, 0.35], [0.1, 0.13, -0.6, -0.56, 0.8], [0.13, 0.1, -0.66, -0.6, 0.3]]) solid.four(at(a, r1, z0), at(b, r1, z0), at(b, r0, z1), at(a, r0, z1), s, 0); }
  // light: a halo, rays that turn against the blades, a tail of two crossed sheets
  light.halo(tip * 0.3, big ? 0.95 : 0.5, big ? 0.2 : 0.3); light.halo(tip * 0.5, big ? 0.34 : 0.17, 0.3);
  const rays = big ? 8 : 4; for (let i = 0; i < rays; i++) { const a = i / rays * Math.PI * 2, l = (i % 2 ? 0.72 : 1) * (big ? 1.25 : 0.55), d = 0.09; light.tri([0, 0, tip * 0.6], at(a - d, l * 0.4, tip * 0.3), at(a, l, 0), [0.3, 0.2, 0], -0.35); light.tri([0, 0, tip * 0.6], at(a, l, 0), at(a + d, l * 0.4, tip * 0.3), [0.3, 0, 0.2], -0.35); }
  for (const a of [0, Math.PI / 2]) { const r = big ? 0.3 : 0.12, m = big ? -0.2 : -0.1, e = nock - (big ? 1.5 : 1.1); light.tri(at(a, r, m), [0, 0, e], [0, 0, m], [0, 0, 0.6], 0); light.tri([0, 0, m], [0, 0, e], at(a, -r, m), [0.6, 0, 0], 0); }
  return { solid: solid.geometry, light: light.geometry };
}
let shapes: { small: ReturnType<typeof build>; big: ReturnType<typeof build> } | null = null;

const VERTEX = /* glsl */ `
  attribute float shade, turn; attribute vec2 quad; uniform float uTurn, uSize, uPulse; varying float vShade; varying vec2 vQuad; varying float vHalo;
  void main() {
    float a = uTurn * turn, c = cos(a), s = sin(a); vec3 p = vec3(position.x * c - position.y * s, position.x * s + position.y * c, position.z);
    vHalo = step(.001, dot(quad, quad)); vQuad = vHalo > .5 ? normalize(quad) * 1.41421356 : vec2(0.); vShade = shade;
    vec4 m = modelViewMatrix * vec4(p, 1.); m.xy += quad * uSize * uPulse; gl_Position = projectionMatrix * m;
  }`;
const SOLID = /* glsl */ `
  uniform vec3 uColor; uniform float uHot, uDim; varying float vShade; varying vec2 vQuad; varying float vHalo;
  void main() { float s = clamp(vShade + uHot * .5, 0., 1.); vec3 deep = uColor * uColor * .32, c = s < .5 ? mix(deep, uColor, s * 2.) : mix(uColor, vec3(1.), (s - .5) * 1.7); gl_FragColor = vec4(c * uDim, 1.);
    #include <colorspace_fragment>
  }`;
const GLOW = /* glsl */ `
  uniform vec3 uColor; uniform float uHot, uDim; varying float vShade; varying vec2 vQuad; varying float vHalo;
  void main() { float k = vShade; if (vHalo > .5) { float d = max(0., 1. - length(vQuad)); k *= d * d * (3. - 2. * d); } vec3 c = mix(uColor, vec3(1.), clamp(k * k * .6 + uHot * .4, 0., 1.)); gl_FragColor = vec4(c * k * uDim * (1. + uHot * .6), 1.);
    #include <colorspace_fragment>
  }`;

/** One arrow. root: at the widest place of the head, flying along +z. */
export class Arrow {
  readonly root = new Group(); readonly solid: Mesh<BufferGeometry, ShaderMaterial>; readonly light: Mesh<BufferGeometry, ShaderMaterial>;
  /** One set of numbers for both meshes. */
  readonly u = { uTurn: { value: 0 }, uSize: { value: 1 }, uPulse: { value: 1 }, uColor: { value: new Color().copy(GOLD) }, uHot: { value: 0 }, uDim: { value: 1 } };
  constructor() {
    shapes ??= { small: build(false), big: build(true) };
    const own = (fragmentShader: string, more: object) => { const m = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader, toneMapped: false, ...more }); m.uniforms = this.u; return m; };
    this.solid = new Mesh(shapes.small.solid, own(SOLID, {})); this.light = new Mesh(shapes.small.light, own(GLOW, { transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
    this.solid.frustumCulled = this.light.frustumCulled = false; this.light.renderOrder = 6; this.root.add(this.solid, this.light);
  }
  set big(b: boolean) { const s = b ? shapes!.big : shapes!.small; if (this.solid.geometry !== s.solid) { this.solid.geometry = s.solid; this.light.geometry = s.light; } }
  size(k: number) { k = Math.max(1e-4, k); this.root.scale.setScalar(k); this.u.uSize.value = k; }
}

/** Where the arrow on his string is just now (world), written by the Cricket while he draws. The rules let every arrow start at his feet at chest height; the picture lets it start here and brings it to the same end. */
export const leaving = { at: new Vector3(), on: false };

/** For a pool: root hidden or shown by who holds it; update() places and turns it for a shot (trails: use root.position and the +z axis of root). A new shot.id grows out of the string. */
export function makeArrow(): { root: Group; update(s: Shot, time: number, dt: number): void } {
  const a = new Arrow(), u = a.u, start = new Vector3(), off = new Vector3(), way = new Vector3(), last = new Vector3(), Z = new Vector3(0, 0, 1), aim = new Vector3(0, 0, 1), far = KIND.bow.ring; let id = -1, age = 0;
  return { root: a.root, update(s, time, dt) {
    if (s.id !== id) { id = s.id; last.set(s.x - Math.sin(s.yaw), s.y - 0.7, s.z - Math.cos(s.yaw)); age = 0; u.uTurn.value = 0; start.set(s.x, s.y, s.z); if (leaving.on && !s.mine && Math.hypot(leaving.at.x - s.x, leaving.at.z - s.z) < 3) off.copy(leaving.at).sub(start); else off.set(0, 0, 0); }
    age += dt; a.big = s.heavy; u.uColor.value.copy(s.mine ? LIGHT : GOLD); const born = clamp01(age / 0.09), left = 1 - clamp01(Math.hypot(s.x - start.x, s.z - start.z) / (far - 0.3));
    a.root.position.set(s.x, s.y, s.z).addScaledVector(off, left); way.set(Math.sin(s.yaw), 0, Math.cos(s.yaw)); if (left > 0) way.addScaledVector(off, -1 / far); a.root.quaternion.setFromUnitVectors(Z, way.normalize()); if (s.mine) { way.set(s.x, s.y, s.z).sub(last); if (way.lengthSq() > 1e-5) aim.copy(way.normalize()); a.root.quaternion.setFromUnitVectors(Z, aim); last.set(s.x, s.y, s.z); }
    a.size((s.heavy ? 1.15 : s.mine ? 1.9 : 1.45) * (0.6 + 0.4 * born));
    if (s.mine) a.root.scale.z *= 0.2 + 0.8 * clamp01(Math.hypot(s.x - start.x, s.z - start.z) / 4);      // its tail comes out of the shield, not out of his back
    u.uTurn.value += dt * (s.heavy ? 9 : 16); u.uHot.value = 0.8 * (1 - born) + (s.mine ? 0.12 : 0); u.uPulse.value = 1 + (s.heavy ? 0.12 : 0.08) * Math.sin(time * 34 + s.id);
  } };
}
