/**
 * The body of the Sun Dragon for the duel (model blender/dragon.py, as in src/joc/art/dragon.ts, which stays as it is). It knows nothing about the fight: ./dragon.ts writes a pose, this file turns it into nodes.
 * What is different from the old one: he may stand, fly and bank anywhere (X Y Z yaw pitch roll); neck, tail, arms and wings are chains in WORLD space, so claws, tail and head can be given real places in the world;
 * the head looks at a point; wings have their own plane; every golden plate of PLATES can stand open on its hinge or be gone for good; a golden edge can be lit on either claw and on the open plate.
 * A pose is a list of numbers in units of the model (SCALE of them = one world unit; X Y Z are world units). Axes of the figure: x to the right on the screen, z towards the camera, y up from his soles.
 * Right and left are those of the screen. mirror() turns a pose round.
 */
import { BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Group, IcosahedronGeometry, InstancedMesh, Matrix4, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLORS } from '../../comun/frame.ts';
import { clamp01, damp, ease, lerp, loadModel, springy, srgb } from '../../comun/load.ts';

/** World units per unit of the model: always the same, wherever he is. */
export const SCALE = 1.42;
/** Claws are a little bigger than in the old levels: they are what the player reads. */
const HAND = 1.22;

// ───────────────────────── poses
/**
 * X Y Z yaw pitch roll: the whole figure (turning about its middle). b: hips (offset, pitch forward > 0, yaw, roll). c: chest on the hips. h: head: place from the root of the neck in the axes of the figure, then angles added to where it looks;
 * look: 0 = straight ahead of him, 1 = at the target. n: how the middle of the neck swings out. r, l: hands (place in the axes of the figure, pitch, yaw, roll, k: closed). u f o s p: wing: arm up, fingers up, open, swung forward, plane pitched.
 * t: legs swung forward, foot. A B C: the three points that draw the tail, in the axes of the figure. gx gy: eyes away from what they look at.
 */
export const KEYS = ['X', 'Y', 'Z', 'yaw', 'pitch', 'roll', 'bx', 'by', 'bz', 'bp', 'bw', 'br', 'cp', 'cw', 'cr', 'hx', 'hy', 'hz', 'hp', 'hw', 'hr', 'look', 'nx', 'ny', 'nz', 'jaw', 'lid', 'low', 'brow', 'browY', 'gx', 'gy',
  'rx', 'ry', 'rz', 'rp', 'rw', 'rr', 'rk', 'lx', 'ly', 'lz', 'lp', 'lw', 'lr', 'lk', 'uR', 'fR', 'oR', 'sR', 'pR', 'uL', 'fL', 'oL', 'sL', 'pL', 'tR', 'tL', 'kR', 'kL', 'Ax', 'Ay', 'Az', 'Bx', 'By', 'Bz', 'Cx', 'Cy', 'Cz', 'wag', 'sun', 'mouth', 'swell'] as const;
export type Key = typeof KEYS[number];
export type Pose = Float64Array;
export const I = Object.fromEntries(KEYS.map((k, i) => [k, i])) as Record<Key, number>, N = KEYS.length;
export const def = (base: Pose | null, c: Partial<Record<Key, number>>): Pose => { const p = base ? base.slice() : new Float64Array(N); for (const k in c) p[I[k as Key]] = c[k as Key]!; return p; };
const FLIP: Key[] = ['X', 'yaw', 'roll', 'bx', 'bw', 'br', 'cw', 'cr', 'hx', 'hw', 'hr', 'nx', 'gy', 'rx', 'rw', 'rr', 'lx', 'lw', 'lr', 'Ax', 'Bx', 'Cx'], SWAP: [Key, Key][] = [['rx', 'lx'], ['ry', 'ly'], ['rz', 'lz'], ['rp', 'lp'], ['rw', 'lw'], ['rr', 'lr'], ['rk', 'lk'], ['uR', 'uL'], ['fR', 'fL'], ['oR', 'oL'], ['sR', 'sL'], ['pR', 'pL'], ['tR', 'tL'], ['kR', 'kL']];
const flipAt = FLIP.map((k) => I[k]), swapAt = SWAP.map(([a, b]) => [I[a], I[b]]);
/** Left becomes right, in place. */
export function mirror(p: Pose) { for (const i of flipAt) p[i] = -p[i]; for (const [a, b] of swapAt) { const x = p[a]; p[a] = p[b]; p[b] = x; } }

export type Side = 'R' | 'L';
const SIDES = ['R', 'L'] as const, SIGN = { R: 1, L: -1 } as const;
export const SPOTS = ['shoulderR', 'shoulderL', 'brow', 'chestLow', 'wingR', 'wingL', 'back'] as const;
export type Spot = typeof SPOTS[number];
const NECK = 12, TAIL = 20, BARS = 6, FINGERS = 4, U = 6, W = 5, PIVOT = 2.2;
/** Radius of the tail near its end, world units. */
export const TAIL_R = 0.3;

const bez = (o: Vector3, a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number) => { const i = 1 - t; return o.set(0, 0, 0).addScaledVector(a, i * i * i).addScaledVector(b, 3 * i * i * t).addScaledVector(c, 3 * i * t * t).addScaledVector(d, t * t * t); };
const bez2 = (o: Vector3, a: Vector3, b: Vector3, c: Vector3, t: number) => { const i = 1 - t; return o.set(0, 0, 0).addScaledVector(a, i * i).addScaledVector(b, 2 * i * t).addScaledVector(c, t * t); };

/** A thin shell around a shape, seen only at its rim: the golden edge of what is to be struck. */
export function edgeMaterial(width: number) {
  return new ShaderMaterial({ side: BackSide, toneMapped: false, uniforms: { width: { value: width }, on: { value: 0 }, tint: { value: srgb('#FFC52E') } },
    vertexShader: 'attribute vec3 out3; uniform float width, on; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); m.xyz += normalize(normalMatrix * out3) * width * on; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform vec3 tint; uniform float on; void main() { gl_FragColor = vec4(tint * (1. + .7 * on), 1.);\n#include <colorspace_fragment>\n}' });
}
/** One closed shape out of all meshes below `from` (axes of `from`), with normals that are smooth across its hard edges. */
export function shell(from: Object3D) {
  const list: BufferGeometry[] = [], inv = new Matrix4(), v = new Vector3(), n = new Vector3(); from.updateWorldMatrix(true, true); inv.copy(from.matrixWorld).invert();
  from.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.applyMatrix4(new Matrix4().multiplyMatrices(inv, m.matrixWorld)); list.push(g); });
  const g = mergeGeometries(list), pos = g.attributes.position, nor = g.attributes.normal, sum = new Map<string, Vector3>(), key = (i: number) => `${Math.round(pos.getX(i) * 200)},${Math.round(pos.getY(i) * 200)},${Math.round(pos.getZ(i) * 200)}`, out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const k = key(i); let s = sum.get(k); if (!s) sum.set(k, s = new Vector3()); s.add(n.fromBufferAttribute(nor, i)); }
  for (let i = 0; i < pos.count; i++) v.copy(sum.get(key(i))!).normalize().toArray(out, i * 3);
  g.setAttribute('out3', new BufferAttribute(out, 3)); g.deleteAttribute('normal'); return g;
}

/** A golden plate, 1 unit half high: a kite in bevelled planes with a rim, bent a little round what it covers. */
export function plateShape() {
  const pos: number[] = [], col: number[] = [], ring: [number, number][] = [[0, 1], [-0.62, 0.5], [-0.72, -0.1], [-0.34, -0.72], [0, -1], [0.34, -0.72], [0.72, -0.1], [0.62, 0.5]], c = new Color();
  const at = (k: number, i: number, z: number): [number, number, number] => { const [x, y] = ring[(i + 8) % 8]; return [x * k, y * k, z - 0.34 * (x * k) ** 2 - 0.1 * (y * k) ** 2]; };
  const face = (hex: string, ...p: [number, number, number][]) => { c.set(hex); for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) { pos.push(...q); col.push(c.r, c.g, c.b); } };
  for (let i = 0; i < 8; i++) {
    face(i % 2 ? '#E9A93A' : '#F6C252', at(1, i, 0.1), at(1, i + 1, 0.1), at(0.8, i + 1, 0.24), at(0.8, i, 0.24)); face('#B87420', at(0.8, i, 0.24), at(0.8, i + 1, 0.24), at(0.72, i + 1, 0.16), at(0.72, i, 0.16));
    face(['#FFD877', '#F3B740', '#DE9A30', '#C98326', '#C98326', '#E9A93A', '#F3B740', '#FFE08C'][i], at(0.72, i, 0.16), at(0.72, i + 1, 0.16), [0, 0.08, 0.36]); face('#7A4A1E', at(1, i + 1, 0.1), at(1, i, 0.1), at(0.96, i, -0.06), at(0.96, i + 1, -0.06)); face('#5E3520', at(0.96, i + 1, -0.06), at(0.96, i, -0.06), [0, 0, 0.02]);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals(); return g;
}
export const plateMetal = () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.45, emissive: new Color('#7A4400'), emissiveIntensity: 0.35 });

export interface Want {
  /** Where the points of the claws of this hand are to be, in the world, and how much of that (0 = as the pose says). */
  tip: Record<Side, Vector3>; tipOn: Record<Side, number>;
  /** What he looks at. */
  look: Vector3;
  /** The tail as a weapon: a rod from his hips over the floor. on 0..1; at(u): direction of the piece u (0 hips, 1 tip), radians from +z to +x; far: length; y: height of its middle at the tip. */
  tail: { on: number; turn: (u: number) => number; far: number; y: number; lift: number; /** how high it bows up between hips and tip */ arch: number };
  /** The sun in his chest can be struck now, 0..1: only then it shines and has a golden edge. */
  gem: number;
  /** He draws in fire, 0..1: a flame grows between his jaws, his throat swells and glows. */
  intake: number;
  /** Golden edge on the claws 0..1. */
  edge: Record<Side, number>;
  /** Which plate stands open, how far 0..1. */
  open: Spot | null; openK: number;
  /** How stiffly the tail follows: 1 lazy .. 4 exact. */
  stiff: number;
  /** The tail does not go lower than this. */
  floor: number;
}

export async function makeRig() {
  const m = await loadModel('dragon'), n = Object.fromEntries(m.names.map((k) => [k, m.part(k)])) as Record<string, Object3D>, root = new Group(), figure = new Group();
  const rest = Object.fromEntries(m.names.map((k) => [k, m.rest(k)])) as Record<string, Vector3>;
  root.add(figure, ...m.root.children); figure.matrixAutoUpdate = false; figure.add(n.body);
  // ── building blocks -> instances, all in world space
  const block = (name: string, count: number) => {
    const src = n[name], out: InstancedMesh[] = []; src.updateMatrixWorld(true);
    src.traverse((o) => { const q = o as Mesh; if (!q.isMesh) return; const from = q.material as Material, mat = from.clone(); mat.onBeforeCompile = from.onBeforeCompile; const i = new InstancedMesh(q.geometry, mat, count); i.frustumCulled = false; i.castShadow = i.receiveShadow = q.castShadow; out.push(i); });
    src.removeFromParent(); root.add(...out);
    return { all: out, set(i: number, mx: Matrix4) { for (const q of out) q.setMatrixAt(i, mx); }, tint(i: number, c: Color) { for (const q of out) q.setColorAt(i, c); }, done() { for (const q of out) q.instanceMatrix.needsUpdate = true; } };
  };
  type Block = ReturnType<typeof block>;
  const seg = block('i_seg', NECK + TAIL), sleeve = block('i_sleeve', 12), bar = block('i_bar', 2 * (FINGERS * BARS + 1)), tipB = block('i_tip', 2 * FINGERS), hub = block('i_hub', 2);
  { const gold = new Color(COLORS.dragonGold), bronze = new Color('#A5713C'); SIDES.forEach((_, s) => { for (let f = 0; f < FINGERS; f++) { for (let b = 0; b < BARS; b++) bar.tint((s * FINGERS + f) * BARS + b, f ? bronze : gold); tipB.tint(s * FINGERS + f, f ? bronze : gold); } bar.tint(2 * FINGERS * BARS + s, gold); }); }
  // ── lights of its own
  const own = (names: string[]) => { const c = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }); for (const k of names) n[k].traverse((o) => { if (((o as Mesh).material as Material)?.name === 'glow') (o as Mesh).material = c; }); return c.color; };
  const sunLight = own(['diamond']), mouthLight = own(['head', 'jaw']), hubGlow = hub.all.find((q) => q.material instanceof MeshBasicMaterial)!;
  // ── membranes: stained glass, dark at the arm, burning towards the edge
  const cells = 2 * FINGERS * U * W, pos = new BufferAttribute(new Float32Array(cells * 18), 3), col = new BufferAttribute(new Float32Array(cells * 18), 3), geo = new BufferGeometry(); geo.setAttribute('position', pos); geo.setAttribute('color', col);
  { const root1 = srgb('#A83408'), deep = srgb('#D9560C'), mid1 = srgb('#F5861A'), high = srgb('#FFB93A'), rim = srgb('#FFD763'), c = new Color(); let i = 0, seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let g = 0; g < 2 * FINGERS; g++) for (let u = 0; u < U; u++) for (let w = 0; w < W; w++) { const out = (u + 0.5) / U, side = Math.abs((w + 0.5) / W * 2 - 1), r = rnd(); c.copy(root1).lerp(deep, clamp01(out * 2.4)).lerp(mid1, clamp01((out - 0.25) * 1.5 + (r - 0.5) * 0.5)).lerp(high, clamp01((out - 0.5) * 1.3 + (rnd() - 0.55) * 0.6)); c.multiplyScalar(1 - 0.14 * side * (1 - out)); if (u === U - 1) c.copy(rim).multiplyScalar(0.94 + 0.12 * r); for (let k = 0; k < 6; k++) c.toArray(col.array, i++ * 3); } }
  const skin = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }), web = new Mesh(geo, skin); web.frustumCulled = false; root.add(web);

  // ── golden plates on their hinges, and the light that shows under an open one
  const shape = plateShape(), metal = plateMetal(), plateEdge = edgeMaterial(0.085), hot = new MeshBasicMaterial({ color: srgb('#FFE9A0'), toneMapped: false }), shellGeo = (() => { const q = new Group(); q.add(new Mesh(shape, metal)); return shell(q); })();
  interface PlateDef { on: Object3D | null; at: [number, number, number]; turn: [number, number, number]; size: number; /** sideways to which it opens */ way: number }
  const PLACE: Record<Spot, PlateDef> = {
    shoulderR: { on: n.chest, at: [1.72, 1.72, 1.0], turn: [-0.3, 0.55, -0.35], size: 0.8, way: 1 }, shoulderL: { on: n.chest, at: [-1.72, 1.72, 1.0], turn: [-0.3, -0.55, 0.35], size: 0.8, way: -1 },
    brow: { on: n.head, at: [0, 0.98, 0.86], turn: [-0.85, 0, 0], size: 0.62, way: 1 }, chestLow: { on: n.body, at: [0, 0.12, 1.12], turn: [0.12, 0, 0], size: 0.8, way: 1 },
    wingR: { on: null, at: [0, 0, 0.5], turn: [0, 0, -0.3], size: 0.8, way: 1 }, wingL: { on: null, at: [0, 0, 0.5], turn: [0, 0, 0.3], size: 0.8, way: -1 }, back: { on: n.chest, at: [0, 1.6, -1.5], turn: [2.8, 0, 0], size: 0.95, way: 1 },
  };
  const plates = Object.fromEntries(SPOTS.map((k) => {
    const d = PLACE[k], base = new Group(), hinge = new Group(), body = new Group(), mesh = new Mesh(shape, metal), rim = new Mesh(shellGeo, plateEdge), core = new Mesh(shape, hot); mesh.castShadow = true; base.position.set(...d.at); base.rotation.set(...d.turn); base.scale.setScalar(d.size); hinge.position.set(-0.6 * d.way, 0, 0); body.position.set(0.6 * d.way, 0, 0); core.scale.set(0.8, 0.8, 0.4); core.position.z = -0.05; rim.visible = core.visible = false;
    body.add(mesh, rim); hinge.add(body); base.add(hinge, core); (d.on ?? root).add(base); if (!d.on) base.userData.free = true; return [k, { d, base, hinge, body, mesh, rim, core, gone: false, k: 0 }];
  })) as unknown as Record<Spot, { d: PlateDef; base: Group; hinge: Group; body: Group; mesh: Mesh; rim: Mesh; core: Mesh; gone: boolean; k: number }>;
  n.piece_0.visible = false;
  // ── the flame between his jaws, the hot throat, the edge of the sun in his chest, the shadow under the striking tail
  const fireball = new Group(), flames = [['#FF5A0A', 1], ['#FFA51E', 0.72], ['#FFF0B0', 0.42]].map(([c, k]) => { const m = new Mesh(new IcosahedronGeometry(k as number, 1), new MeshBasicMaterial({ color: srgb(c as string), toneMapped: false, depthWrite: true })); m.position.z = 0.32 * (1 - (k as number)) * 2.2; fireball.add(m); return m; }); root.add(fireball); fireball.visible = false;
  const gemEdge = edgeMaterial(0.08), gemRim = new Mesh(shell(n.diamond), gemEdge); gemRim.visible = false; n.diamond.add(gemRim); let gem = 0, neckHot = false;
  const under = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { on: { value: 0 } }, vertexShader: 'varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform float on; void main() { gl_FragColor = vec4(.03, .02, .06, on * .30 * smoothstep(1., .1, length(q))); }' }), TAIL); under.frustumCulled = false; under.visible = false; under.renderOrder = 1; root.add(under);
  // ── golden edges of the claws
  const clawEdge = { R: edgeMaterial(0.075), L: edgeMaterial(0.075) }, clawRim = Object.fromEntries(SIDES.map((o) => { const f = n[`fingers_${o}`], e = new Mesh(shell(f), clawEdge[o]); e.visible = false; e.frustumCulled = false; f.add(e); return [o, e]; })) as unknown as Record<Side, Mesh>;
  for (const k of ['head', 'hand_R', 'hand_L', 'i_fan', 'piece_3_R', 'piece_3_L']) n[k].rotation.order = 'YXZ';
  n.head.scale.setScalar(SCALE); for (const o of SIDES) { n[`hand_${o}`].scale.setScalar(SCALE * HAND); n[`piece_3_${o}`].scale.setScalar(SCALE * 1.16); } n.flame.visible = false;

  const F = new Matrix4(), FQ = new Quaternion(), bodyM = new Matrix4(), chestM = new Matrix4(), M = new Matrix4(), WM = { R: new Matrix4(), L: new Matrix4() }, e = new Euler(0, 0, 0, 'YXZ'), q = new Quaternion(), q2 = new Quaternion(), HQ = new Quaternion();
  const V = () => new Vector3(), lip = V(), ax = V(), ay = V(), az = V(), sc = V(), mid = V(), back = V(), v0 = V(), v1 = V(), v2 = V(), up = new Vector3(0, 1, 0), A = Array.from({ length: 8 }, V), pts = Array.from({ length: Math.max(NECK, TAIL, BARS) + 1 }, V), tail = Array.from({ length: TAIL + 1 }, V), tailTo = Array.from({ length: TAIL + 1 }, V), tmp = new Color();
  const ribs = Array.from({ length: 2 * (FINGERS + 1) }, () => [V(), V(), V()]), hubs = { R: V(), L: V() }, hands = { R: V(), L: V() }, grid = Array.from({ length: (U + 1) * (W + 1) }, V), ORDER4 = [0, 1, 2, 0, 2, 3], quad4 = [0, 0, 0, 0];
  const head = V(), headV = V(), neckV = V(), neckAt = V(), sock = V(), fanS = { R: springy(0.3, 70, 9), L: springy(0.3, 70, 9) }, upS = { R: springy(0.6, 120, 15), L: springy(0.6, 120, 15) }; let fresh = true, glow = 0;
  /** One block from a to b, its back towards `back`. */
  const lay = (to: Block, i: number, a: Vector3, b: Vector3, w: number, h: number, over = 1.12) => {
    az.subVectors(b, a); const len = az.length() || 1e-3; az.divideScalar(len); ax.crossVectors(back, az); if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0); ax.normalize(); ay.crossVectors(az, ax);
    M.makeBasis(ax, ay, az).scale(sc.set(w, h, len * over)).setPosition(mid.addVectors(a, b).multiplyScalar(0.5)); to.set(i, M);
  };
  const S = SCALE;
  /** Model points into the world, carried by the figure / hips / chest. */
  const inFigure = (o: Vector3, x: number, y: number, z: number) => o.set(x, y, z).applyMatrix4(F), inBody = (o: Vector3, x: number, y: number, z: number) => o.set(x - rest.body.x, y - rest.body.y, z - rest.body.z).applyMatrix4(bodyM), inChest = (o: Vector3, x: number, y: number, z: number) => o.set(x - rest.body.x - rest.chest.x, y - rest.body.y - rest.chest.y, z - rest.body.z - rest.chest.z).applyMatrix4(chestM);
  /** What he does by himself after a push: springs. */
  const jolt = { x: springy(0, 95, 7), y: springy(0, 120, 8), z: springy(0, 90, 7), head: springy(0, 130, 7), roll: springy(0, 110, 6) };

  function update(p: Pose, w: Want, t: number, dt: number) {
    const g = (k: Key) => p[I[k]], sway = 0.5 + 0.5 * clamp01(g('oR'));
    jolt.x.to(0, dt); jolt.y.to(0, dt); jolt.z.to(0, dt); jolt.head.to(0, dt); jolt.roll.to(0, dt); void sway;
    // ── the figure, hips, chest, legs
    FQ.setFromEuler(e.set(g('pitch'), g('yaw'), g('roll'), 'YXZ')); v0.set(0, PIVOT * S, 0).applyQuaternion(FQ); F.compose(v1.set(g('X') + jolt.x.x, g('Y') + PIVOT * S, g('Z') + jolt.z.x).sub(v0), FQ, sc.set(S, S, S)); figure.matrix.copy(F);
    n.body.position.set(rest.body.x + g('bx'), rest.body.y + g('by') + Math.max(-0.5, jolt.y.x), rest.body.z + g('bz')); n.body.rotation.set(g('bp') - jolt.z.x * 0.12, g('bw'), g('br') + jolt.roll.x * 0.12, 'YXZ'); n.chest.rotation.set(g('cp') - jolt.y.x * 0.25, g('cw'), g('cr') + jolt.roll.x * 0.1, 'YXZ'); n.chest.scale.set(1 + g('swell'), 1 + 0.4 * g('swell'), 1 + g('swell'));
    n.body.updateMatrix(); n.chest.updateMatrix(); bodyM.multiplyMatrices(F, n.body.matrix); chestM.multiplyMatrices(bodyM, n.chest.matrix);
    for (const o of SIDES) { const s = SIGN[o]; n[`thigh_${o}`].rotation.set(-g('bp') - g(`t${o}`), -g('bw') + 0.22 * s, s * 0.1 - g('br')); n[`foot_${o}`].rotation.x = g(`t${o}`) + g(`k${o}`); }

    // ── head: a place in the world on a spring, turned to what he looks at
    inChest(sock, 0, 3.75, -0.1); v0.set(g('hx'), g('hy'), g('hz')).multiplyScalar(S).applyQuaternion(FQ).add(sock); v0.y += jolt.head.x * 0.5;
    if (fresh) { head.copy(v0); headV.set(0, 0, 0); }
    for (let i = Math.max(1, Math.ceil(dt / 0.008)), h = dt / i; i-- > 0;) { v1.subVectors(v0, head).multiplyScalar(420).addScaledVector(headV, -30); headV.addScaledVector(v1, h); head.addScaledVector(headV, h); }
    v2.subVectors(head, v0); if (v2.length() > 1.6) head.copy(v0).addScaledVector(v2.setLength(1), 1.6);
    const H = n.head; H.position.copy(head); v1.subVectors(w.look, head); const flat = Math.hypot(v1.x, v1.z); q.setFromEuler(e.set(Math.atan2(-v1.y - 0.25 * S, flat), Math.atan2(v1.x, v1.z), 0, 'YXZ')); HQ.copy(FQ).slerp(q, clamp01(g('look'))); H.quaternion.copy(HQ).multiply(q2.setFromEuler(e.set(g('hp') + jolt.head.x * 0.25, g('hw'), g('hr') + jolt.roll.x * 0.2, 'YXZ'))); H.updateMatrix();
    n.jaw.rotation.x = Math.max(0, g('jaw'));
    const blink = t % 4.3 < 0.13 ? 1 : 0; for (const o of SIDES) { const s = SIGN[o]; n[`eye_${o}`].rotation.set(0.12 + g('gx'), 0.1 * -s + g('gy'), 0); n[`lid_${o}`].rotation.set(Math.max(g('lid'), blink * 1.2), 0, s * Math.max(-0.08, g('brow') * 1.5)); n[`low_${o}`].rotation.set(-g('low'), 0, 0); n[`brow_${o}`].rotation.z = s * g('brow'); n[`brow_${o}`].position.copy(rest[`brow_${o}`]).y += g('browY'); }
    // ── neck: out of the chest along its own direction, swinging out, into the back of the head
    A[0].copy(sock); inChest(A[1], 0, 6.1, -0.2); v0.set(g('nx'), g('ny'), g('nz')).multiplyScalar(S).applyQuaternion(FQ); A[1].add(v0); A[3].set(0, 0.12, -0.62).applyMatrix4(H.matrix); A[2].set(0, 1.15, -2.7).applyMatrix4(H.matrix).addScaledVector(v0, 0.75);
    if (fresh) { neckAt.copy(A[1]); neckV.set(0, 0, 0); } for (let i = Math.max(1, Math.ceil(dt / 0.008)), h = dt / i; i-- > 0;) { v1.subVectors(A[1], neckAt).multiplyScalar(170).addScaledVector(neckV, -15); neckV.addScaledVector(v1, h); neckAt.addScaledVector(neckV, h); } v1.subVectors(neckAt, A[1]).clampLength(0, 1.4); A[1].add(v1); A[2].addScaledVector(v1, 0.6);
    for (let i = 0; i <= NECK; i++) bez(pts[i], A[0], A[1], A[2], A[3], i / NECK);
    A[4].addVectors(A[0], A[3]).multiplyScalar(0.5); v0.set(0, -1.2, 1.8).multiplyScalar(S).applyQuaternion(FQ); A[4].add(v0);
    for (let i = 0; i < NECK; i++) { const near = i / (NECK - 1), r = S * lerp(0.78, 0.5, near ** 0.8) * (1 + w.intake * (0.12 + 0.2 * near + 0.12 * Math.sin(t * 13 - i * 0.9))); back.addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5).sub(A[4]); lay(seg, i, pts[i], pts[i + 1], r, r, 1.16); }

    // ── tail: drawn by three points, every piece follows the later the nearer it is to the tip; or a rod that is swung over the floor
    inBody(A[0], 0.05, 1.35, -0.85); inFigure(A[1], g('Ax'), g('Ay'), g('Az')); inFigure(A[2], g('Bx'), g('By'), g('Bz')); inFigure(A[3], g('Cx'), g('Cy'), g('Cz')); const wag = g('wag'), T = w.tail;
    for (let i = 0; i <= TAIL; i++) {
      const u = i / TAIL, o = bez(tailTo[i], A[0], A[1], A[2], A[3], u); o.y += wag * 0.5 * u * Math.sin(t * 2.1 - u * 6); o.x += wag * 0.35 * u * Math.sin(t * 1.5 - u * 5);
      if (T.on > 0) { const a = T.turn(u), r = T.far * u, c = u * u * (3 - 2 * u); v1.set(A[0].x + Math.sin(a) * r, lerp(A[0].y, T.y, Math.min(1, 1.6 * c)) + T.lift * u + T.arch * Math.sin(Math.PI * Math.min(1, u * 1.08)), A[0].z + Math.cos(a) * r); o.lerp(v1, T.on); }
      o.y = Math.max(o.y, w.floor + 0.3 + 0.1 * (1 - u)); const rate = lerp(24, 5.5, u) * w.stiff; if (fresh) tail[i].copy(o); else tail[i].lerp(o, 1 - Math.exp(-rate * dt)); if (i === 0) tail[0].copy(A[0]);
    }
    back.copy(up); for (let i = 0; i < TAIL; i++) { const r = lerp(0.66 * S, TAIL_R * 0.82, Math.min(1, (i / (TAIL - 1)) * 1.12) ** 0.75); lay(seg, NECK + i, tail[i], tail[i + 1], r, r, 1.16); }
    az.subVectors(tail[TAIL], tail[TAIL - 1]).normalize(); ax.crossVectors(up, az).normalize(); ay.crossVectors(az, ax); n.i_fan.quaternion.setFromRotationMatrix(M.makeBasis(ax, ay, az)); n.i_fan.position.copy(tail[TAIL]).addScaledVector(az, 0.55); n.i_fan.scale.setScalar(0.85);

    // ── arms: the points of the claws or the hand go where they are told, the elbow finds its place; the arm gives a little when it is too short
    SIDES.forEach((o, j) => {
      const s = SIGN[o], l = o === 'R' ? 'r' : 'l', sh = inChest(A[0], 1.5 * s, 3.4, 0.05), hand = inFigure(hands[o], g(`${l}x`), g(`${l}y`), g(`${l}z`)), node = n[`hand_${o}`], on = w.tipOn[o];
      node.quaternion.copy(FQ).multiply(q.setFromEuler(e.set(g(`${l}p`), g(`${l}w`), g(`${l}r`), 'YXZ'))); if (on > 0) { v1.set(0, -0.35, 1.35).multiplyScalar(S * HAND).applyQuaternion(node.quaternion); v2.copy(w.tip[o]).sub(v1); hand.lerp(v2, on); }
      v0.subVectors(hand, sh); let d = v0.length(), L1 = 1.5 * S, L2 = 1.65 * S; const most = (L1 + L2) * 0.985; if (d > most) { const k = Math.min(1.45, d / most); L1 *= k; L2 *= k; if (d > (L1 + L2) * 0.985) { d = (L1 + L2) * 0.985; hand.copy(sh).addScaledVector(v0.normalize(), d); v0.multiplyScalar(d); } } v0.normalize();
      const along = (d * d + L1 * L1 - L2 * L2) / (2 * d), off = Math.sqrt(Math.max(0, L1 * L1 - along * along)); v1.set(0.95 * s, -0.35, -0.7).applyQuaternion(FQ); v1.addScaledVector(v0, -v1.dot(v0)).normalize(); const elbow = A[1].copy(sh).addScaledVector(v0, along).addScaledVector(v1, off);
      back.set(0, 1, 0.3).applyQuaternion(FQ); lay(sleeve, j * 6, A[2].copy(sh).lerp(elbow, 0.1), A[3].copy(sh).lerp(elbow, 0.85), 0.5 * S, 0.54 * S, 0.95); lay(sleeve, j * 6 + 1, A[2].copy(elbow).lerp(hand, 0.02), A[3].copy(elbow).lerp(hand, 0.72), 0.56 * S, 0.6 * S, 0.95);
      node.position.copy(hand); n[`fingers_${o}`].rotation.x = g(`${l}k`) * 0.8; const cuff = n[`piece_3_${o}`]; az.subVectors(hand, elbow).normalize(); ax.crossVectors(back, az).normalize(); ay.crossVectors(az, ax); cuff.quaternion.setFromRotationMatrix(M.makeBasis(ax, ay, az)); cuff.position.copy(hand).addScaledVector(az, -0.6 * S);
      const ed = clamp01(w.edge[o]); clawRim[o].visible = ed > 0.02; clawEdge[o].uniforms.on.value = ed;
    });

    // ── wings: the shoulder rides on the chest, the plane is that of the figure
    SIDES.forEach((o, j) => {
      const s = SIGN[o], upA = upS[o].to(g(`u${o}`), dt), fan = fanS[o].to(g(`f${o}`) + (g(`u${o}`) - upA) * 0.8, dt) + (upA - g(`u${o}`)) * 0.35, open = g(`o${o}`), sweep = g(`s${o}`), cs = Math.cos(sweep), sn = Math.sin(sweep), lag = Math.max(-0.6, Math.min(0.6, g(`u${o}`) - upA));
      inChest(A[0], 1.05 * s, 3.8, -0.8); q.copy(FQ).multiply(q2.setFromEuler(e.set(g(`p${o}`), 0, 0))); WM[o].compose(A[0], q, sc.set(S, S, S)); const at = (out: Vector3, x: number, y: number, z: number) => out.set(s * (x * cs - z * sn), y, x * sn + z * cs).applyMatrix4(WM[o]);
      const hx = 3.1 * Math.cos(upA), hy = 3.1 * Math.sin(upA); at(hubs[o], hx, hy, 0); back.set(-0.25 * s, 0.3, 1).applyQuaternion(q);
      for (let i = 0; i < 3; i++) lay(sleeve, j * 6 + 2 + i, A[2].lerpVectors(A[0], hubs[o], 0.04 + i * 0.28), A[3].lerpVectors(A[0], hubs[o], 0.04 + (i + 1) * 0.28), (0.44 - i * 0.05) * S, (0.48 - i * 0.05) * S, 0.96); sleeve.set(j * 6 + 5, ZERO);
      lay(bar, 2 * FINGERS * BARS + j, A[2].lerpVectors(A[0], hubs[o], 0.8), A[3].copy(hubs[o]), 0.32 * S, 0.32 * S, 1.3);
      M.compose(v0.copy(back).normalize().multiplyScalar(0.12 * S).add(hubs[o]), q, sc.set(0.56 * S, 0.56 * S, 0.52 * S)); hub.set(j, M); hubGlow.setColorAt(j, tmp.setScalar(0.85 + 0.5 * g('sun')));
      const plate = plates[o === 'R' ? 'wingR' : 'wingL']; plate.base.position.copy(hubs[o]).addScaledVector(v0.set(0, 0, 1).applyQuaternion(q), 0.5 * S); plate.base.quaternion.copy(q).multiply(q2.setFromEuler(e.set(0, 0, -0.3 * s))); plate.base.scale.setScalar(plate.d.size * S);
      for (let f = 0; f < FINGERS; f++) {
        const ang = lerp(SHUT[f], fan - OPEN[f], open), len = LEN[f] * lerp(0.62, 1, open), dx = Math.cos(ang), dy = Math.sin(ang), r = ribs[j * 5 + f], tipLag = -lag * (1.4 - 0.2 * f);
        r[0].copy(hubs[o]); at(r[1], hx + dx * len * 0.5 - dy * BOW[f] * 1.5, hy + dy * len * 0.5 + dx * BOW[f] * 1.5, -0.1 + 0.2 * f + tipLag * 0.3); at(r[2], hx + dx * len, hy + dy * len, 0.1 - 0.12 * f + tipLag);
        for (let i = 0; i <= BARS; i++) bez2(pts[i], r[0], r[1], r[2], i / BARS); const th = (f ? 0.12 : 0.21) * S; back.set(-dy * s, dx, 0).applyQuaternion(q);
        for (let i = 0; i < BARS; i++) { const k = th * (1 - 0.45 * i / BARS); lay(bar, (j * FINGERS + f) * BARS + i, pts[i], pts[i + 1], k, k, 1.05); } az.subVectors(pts[BARS], pts[BARS - 1]).normalize(); lay(tipB, j * FINGERS + f, A[2].copy(pts[BARS]).addScaledVector(az, -0.08), A[3].copy(pts[BARS]).addScaledVector(az, (f ? 0.42 : 0.66) * S), th * 0.62, th * 0.8, 1);
      }
      const last = ribs[j * 5 + 4]; last[0].copy(hubs[o]); at(last[1], 0.2, 0.55, -0.1); inChest(last[2], 1.0 * s, 2.3, -1.1); v1.set(0, 0, 1).applyQuaternion(q);
      for (let f = 0; f < FINGERS; f++) {
        const a = ribs[j * 5 + f], b = ribs[j * 5 + f + 1];
        for (let u = 0; u <= U; u++) for (let x = 0; x <= W; x++) { const k = x / W, belly = Math.sin(Math.PI * k), uu = (u === U ? 1 : u / (U - 1) * 0.955) * (1 - 0.27 * belly * (u / U)), o2 = grid[u * (W + 1) + x]; bez2(o2, a[0], a[1], a[2], uu); bez2(v0, b[0], b[1], b[2], uu); o2.lerp(v0, k).addScaledVector(v1, (-0.36 * belly * uu * (1 - lag) - 0.04) * S); }
        let i = (j * FINGERS + f) * U * W * 6; for (let u = 0; u < U; u++) for (let x = 0; x < W; x++) { quad4[0] = u * (W + 1) + x; quad4[1] = quad4[0] + W + 1; quad4[2] = quad4[1] + 1; quad4[3] = quad4[0] + 1; for (let k = 0; k < 6; k++) { const y = grid[quad4[ORDER4[k]]]; pos.setXYZ(i++, y.x, y.y, y.z); } }
      }
    });
    pos.needsUpdate = true; hubGlow.instanceColor!.needsUpdate = true; for (const b of [seg, sleeve, bar, tipB, hub]) b.done();

    // ── plates
    glow += dt; for (const k of SPOTS) {
      const o = plates[k], want = w.open === k ? w.openK : 0; o.k = fresh ? want : damp(o.k, want, want > o.k ? 16 : 9, dt); o.base.visible = !o.gone; if (o.gone) continue; const x = o.k, wob = x * 0.06 * Math.sin(glow * 13); o.hinge.rotation.set(0, -o.d.way * (0.4 * x + wob), 0); o.body.position.z = 0.55 * x;
      if (x > 0.01) {                                                            // it stands off his body and turns its face to the player: nobody has to look for it
        const parent = o.base.parent!; parent.updateWorldMatrix(true, false); q.setFromRotationMatrix(M.extractRotation(parent.matrixWorld)).invert(); q2.setFromEuler(e.set(-0.1, 0.12 * o.d.way, -0.16 * o.d.way)); q2.premultiply(q); if (o.d.on) q.setFromEuler(e.set(...o.d.turn, 'XYZ')); else q.copy(o.base.quaternion); o.base.quaternion.copy(q).slerp(q2, x);
      } else if (o.d.on) o.base.rotation.set(...o.d.turn);
      e.order = 'YXZ'; o.rim.visible = o.core.visible = x > 0.05; if (w.open === k) { plateEdge.uniforms.on.value = x * (0.95 + 0.4 * Math.sin(glow * 6.5)); hot.color.setRGB(1.5 * x, 1.05 * x, 0.42 * x); }
    }
    const beat = 1 + 0.3 * Math.sin(t * 24) * clamp01(g('sun') - 0.7); gem = fresh ? w.gem : damp(gem, w.gem, 9, dt); n.diamond.scale.setScalar(1 + 0.1 * gem * beat); sunLight.setScalar(lerp(0.2, 1.5 * beat, gem)); gemRim.visible = gem > 0.05; gemEdge.uniforms.on.value = gem * (0.8 + 0.2 * Math.sin(glow * 7));
    const hot2 = w.intake; if (hot2 > 0.01 || neckHot) { neckHot = hot2 > 0.01; for (let i = 0; i < NECK; i++) { const x = hot2 * (0.35 + 0.65 * i / NECK) * (0.8 + 0.2 * Math.sin(t * 13 - i * 0.9)); seg.tint(i, tmp.setRGB(1 + 2.6 * x, 1 + 0.75 * x, 1 - 0.3 * x)); } for (const q3 of seg.all) if (q3.instanceColor) q3.instanceColor.needsUpdate = true; }
    fireball.visible = hot2 > 0.03; if (fireball.visible) { n.jaw.updateWorldMatrix(true, false); n.jaw.localToWorld(lip.set(0, 0.0, 1.3)); n.head.localToWorld(fireball.position.set(0, -0.35, 2.15)).lerp(lip, 0.5); fireball.quaternion.copy(n.head.quaternion); fireball.scale.setScalar(0.25 + 0.85 * hot2); for (let i = 0; i < 3; i++) { flames[i].rotation.set(t * (3 + i), t * (5 - i), 0); flames[i].scale.setScalar(1 + 0.14 * Math.sin(t * (31 + 9 * i) + i)); } }
    under.visible = w.tail.on > 0.05 && w.floor > -1; if (under.visible) { (under.material as ShaderMaterial).uniforms.on.value = w.tail.on; for (let i = 0; i < TAIL; i++) { const q3 = tail[i + 1], r = 0.75 + 0.06 * Math.max(0, q3.y); under.setMatrixAt(i, M.makeScale(r, 1, r).setPosition(q3.x, w.floor + 0.035, q3.z)); } under.instanceMatrix.needsUpdate = true; } mouthLight.setScalar(0.35 + 0.8 * g('mouth')); skin.color.setScalar(0.9 + 0.12 * g('sun'));
    root.updateMatrixWorld(true); fresh = false;
  }
  const ZERO = new Matrix4().makeScale(0, 0, 0), LEN = [6.6, 5.6, 4.0, 3.0], OPEN = [0, 0.72, 1.42, 2.02], SHUT = [-1.02, -1.2, -1.38, -1.56], BOW = [0.5, 0.55, 0.4, 0.22];
  return {
    root, update, jolt, tail, plates,
    /** A push on the wings, radians per second. */
    flap(k: number) { upS.R.kick(k); upS.L.kick(k); },
    /** Nothing is left of the picture before. */
    reset() { fresh = true; headV.set(0, 0, 0); neckV.set(0, 0, 0); },
    /** World places after update(). */
    /** between the jaws, just inside the teeth */ mouth: (o: Vector3) => { n.jaw.localToWorld(lip.set(0, 0.0, 1.3)); return n.head.localToWorld(o.set(0, -0.35, 1.65)).lerp(lip, 0.42); }, aim: (o: Vector3) => o.set(0, -0.18, 1).applyQuaternion(n.head.quaternion).normalize(), head: (o: Vector3) => n.head.localToWorld(o.set(0, 0.3, 0.6)), chest: (o: Vector3) => n.diamond.getWorldPosition(o), claw: (s: Side, o: Vector3) => n[`hand_${s}`].localToWorld(o.set(0, -0.35, 1.35)), palm: (s: Side, o: Vector3) => n[`hand_${s}`].localToWorld(o.set(0, -0.9, 0.5)), foot: (s: Side, o: Vector3) => n[`foot_${s}`].getWorldPosition(o),
    plate(k: Spot, o: Vector3) { const q3 = plates[k]; return q3.body.getWorldPosition(o); },
    /** Plates that are off from the beginning. */
    strip(off: number) { SPOTS.forEach((k, i) => { plates[k].gone = i < off; plates[k].base.visible = i >= off; }); },
    shape, metal,
  };
}
export type Rig = Awaited<ReturnType<typeof makeRig>>;
void ease;
