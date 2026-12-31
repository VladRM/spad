/**
 * The body of the Sun Dragon for the fight one walks round (model blender/dragon.py; made after src/duel/art/dragon-rig.ts, which stays as it is). It knows nothing about the rules: ./dragon.ts writes a pose, this file turns it into nodes.
 * Everything below `root` is computed in WORLD space (an inner group undoes the place of root), so neck, tail and wings stay behind by themselves when he turns or flies, and claws and feet stand on the floor where they were put down until he has to take a step.
 * A pose is a list of numbers in units of the model (SCALE of them = one world unit; X Y Z are world units), in the axes of the figure: x to his side R, y up from his soles, z ahead.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Group, InstancedMesh, Matrix4, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLORS } from '../../comun/frame.ts';
import { clamp01, damp, ease, lerp, loadModel, springy, srgb } from '../../comun/load.ts';
import { collectorCrack, collectorLens, collectorPane, collectorRim, elbow, mouthful, PANES, shutter } from './dragon-parts.ts';

/** World units per unit of the model: always the same, wherever he is. */
export const SCALE = 1.16;
/** Claws are a little bigger than in the model: they are what the player reads. */
const HAND = 1.16;

// ───────────────────────── poses
/**
 * X Y Z yaw pitch roll: the whole figure, added to the place and look of the boss (turning about its middle). b: hips (offset, pitch forward > 0, yaw, roll). c: chest on the hips. h: head: place from the root of the neck, then angles added to where it looks;
 * look: 0 = straight ahead of him, 1 = at the target. n: how the middle of the neck swings out. r, l: hands (place, pitch, yaw, roll, k: closed). u f o s p: wing: arm up, fingers up, open, swung forward, plane pitched.
 * t: hind foot forward (on the floor: how far; in the air: angle). k: foot. A B C: the three points that draw the tail.
 */
export const KEYS = ['X', 'Y', 'Z', 'yaw', 'pitch', 'roll', 'bx', 'by', 'bz', 'bp', 'bw', 'br', 'cp', 'cw', 'cr', 'hx', 'hy', 'hz', 'hp', 'hw', 'hr', 'look', 'nx', 'ny', 'nz', 'jaw', 'lid', 'low', 'brow', 'browY', 'gx', 'gy',
  'rx', 'ry', 'rz', 'rp', 'rw', 'rr', 'rk', 'lx', 'ly', 'lz', 'lp', 'lw', 'lr', 'lk', 'uR', 'fR', 'oR', 'sR', 'pR', 'uL', 'fL', 'oL', 'sL', 'pL', 'tR', 'tL', 'kR', 'kL', 'Ax', 'Ay', 'Az', 'Bx', 'By', 'Bz', 'Cx', 'Cy', 'Cz', 'wag', 'sun', 'mouth', 'swell'] as const;
export type Key = typeof KEYS[number];
export type Pose = Float64Array;
export const I = Object.fromEntries(KEYS.map((k, i) => [k, i])) as Record<Key, number>, N = KEYS.length;
export const def = (base: Pose | null, c: Partial<Record<Key, number>>): Pose => { const p = base ? base.slice() : new Float64Array(N); for (const k in c) p[I[k as Key]] = c[k as Key]!; return p; };
const FLIP: Key[] = ['X', 'yaw', 'roll', 'bx', 'bw', 'br', 'cw', 'cr', 'hx', 'hw', 'hr', 'nx', 'gy', 'rx', 'rw', 'rr', 'lx', 'lw', 'lr', 'Ax', 'Bx', 'Cx'], SWAP: [Key, Key][] = [['rx', 'lx'], ['ry', 'ly'], ['rz', 'lz'], ['rp', 'lp'], ['rw', 'lw'], ['rr', 'lr'], ['rk', 'lk'], ['uR', 'uL'], ['fR', 'fL'], ['oR', 'oL'], ['sR', 'sL'], ['pR', 'pL'], ['tR', 'tL'], ['kR', 'kL']];
const flipAt = FLIP.map((k) => I[k]), swapAt = SWAP.map(([a, b]) => [I[a], I[b]]);
/** Right becomes left, in place. */
export function mirror(p: Pose) { for (const i of flipAt) p[i] = -p[i]; for (const [a, b] of swapAt) { const x = p[a]; p[a] = p[b]; p[b] = x; } }

export type Side = 'R' | 'L';
export const SIDES = ['R', 'L'] as const, SIGN = { R: 1, L: -1 } as const;
const NECK = 12, TAIL = 20, BARS = 6, FINGERS = 4, U = 6, W = 5, PIVOT = 1.9;
/** Radius of the tail near its end, world units. */
const TAIL_R = 0.3;

const bez = (o: Vector3, a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number) => { const i = 1 - t; return o.set(0, 0, 0).addScaledVector(a, i * i * i).addScaledVector(b, 3 * i * i * t).addScaledVector(c, 3 * i * t * t).addScaledVector(d, t * t * t); };
const bez2 = (o: Vector3, a: Vector3, b: Vector3, c: Vector3, t: number) => { const i = 1 - t; return o.set(0, 0, 0).addScaledVector(a, i * i).addScaledVector(b, 2 * i * t).addScaledVector(c, t * t); };
/** A spring that can also be moved at once: a blow must be seen in the very picture in which time stands still. */
class Spring { x = 0; v = 0; constructor(private readonly stiff: number, private readonly loose: number) {} hit(dx: number, dv: number) { this.x += dx; this.v += dv; } run(dt: number) { for (let n = Math.ceil(dt / 0.008), h = dt / Math.max(1, n); n-- > 0;) { this.v += (-this.x * this.stiff - this.v * this.loose) * h; this.x += this.v * h; } } zero() { this.x = this.v = 0; } }

/** A shove within a tiny step of time must not send a foot flying. */
const clampTo = (x: number, m: number) => Math.max(-m, Math.min(m, x));
/** One of his four feet: it stands where it was put down until it is too far from where the body wants it. */
class Foot {
  readonly p = new Vector3(); private readonly from = new Vector3(); private t = 1; private len = 0.2; w = 1; lift = 0; /** it came down in this picture, how hard */ down = 0; private was = false;
  constructor(private readonly far: number, private readonly high: number) {}
  get busy() { return this.t < 1; }
  update(want: Vector3, on: boolean, free: boolean, fresh: boolean, vx: number, vz: number, dt: number) {
    this.down = 0; if (fresh || on && !this.was && this.w < 0.3) { this.p.copy(want); this.t = 1; } this.was = on; this.w = fresh ? +on : damp(this.w, +on, on ? 26 : 16, dt); if (!on && this.w < 0.02) this.p.copy(want);
    const dx = want.x - this.p.x, dz = want.z - this.p.z, d = Math.hypot(dx, dz);
    if (this.t >= 1 && (free && d > this.far || d > this.far * 2.2)) { this.t = 0; this.from.copy(this.p); this.len = d > this.far * 1.6 ? 0.13 : 0.2; }
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.len); const k = ease(this.t), g = 0.1 * this.t; this.p.set(lerp(this.from.x, want.x + vx * g, k), want.y, lerp(this.from.z, want.z + vz * g, k)); this.lift = Math.sin(Math.PI * this.t); if (this.t >= 1) { this.lift = 0; this.down = this.w; } } else { this.lift = 0; this.p.y = want.y; }
  }
  /** Where it is now, given where the pose would have it. */
  place(out: Vector3) { if (this.w > 0.001) { const y = this.p.y + this.high * this.lift; out.x += (this.p.x - out.x) * this.w; out.y += (y - out.y) * this.w; out.z += (this.p.z - out.z) * this.w; } return out; }
}

export interface Want {
  /** Place and look of the boss. */ x: number; y: number; z: number; yaw: number;
  /** Where the points of the claws of this hand are to be, in the world, and how much of that (0 = as the pose says). */
  tip: Record<Side, Vector3>; tipOn: Record<Side, number>;
  /** These stand on the floor. */ stand: { hands: Record<Side, boolean>; feet: boolean };
  /** What he looks at. */ look: Vector3;
  /** Where the opening of his mouth is to be, in the world, and how much of that: jets need way between it and the hero. */ mouth: Vector3; mouthOn: number;
  /** The tail as a weapon: a rod from his hips over the floor. on 0..1; turn(u): direction in the world of the piece u (0 hips, 1 tip); far: length; y: height of its middle at the tip; lift, arch: how much higher at the tip / in the middle. */
  tail: { on: number; turn: (u: number) => number; far: number; y: number; lift: number; arch: number };
  /** He draws in fire, 0..1: a flame grows between his jaws, his throat swells and glows. */ intake: number;
  /** Claws glow, 0..1. */ hot: Record<Side, number>;
  /** Health of the collectors 0..1, and how loudly each asks to be struck 0..1. */ cell: Record<Side, number>; call: Record<Side, number>;
  /** The wing of this side is broken for good. */ torn: Record<Side, boolean>;
  /** Shutters before the sun in his chest 0..1, how it burns. */ open: number; core: number;
  /** How stiffly the tail follows: 1 lazy .. 4 exact. */ stiff: number;
}

export async function makeRig() {
  const m = await loadModel('dragon'), n = Object.fromEntries(m.names.map((k) => [k, m.part(k)])) as Record<string, Object3D>, root = new Group(), world = new Group();
  const rest = Object.fromEntries(m.names.map((k) => [k, m.rest(k)])) as Record<string, Vector3>; root.name = 'dragon'; world.matrixAutoUpdate = false; root.add(world);
  // His own copies of the materials of the game, one for each kind, named, so that others may write into their shaders.
  const mine = new Map<Material, Material>(), own = (x: Material) => { let c = mine.get(x); if (!c) { c = x.clone(); c.onBeforeCompile = x.onBeforeCompile; c.name = `dragon_${x.name || 'skin'}`; mine.set(x, c); } return c; };
  m.root.traverse((o) => { const q = o as Mesh; if (q.isMesh) q.material = own(q.material as Material); });
  // Dark joints that never move against their own armour are drawn together with it (nearly the same material, colours are in the corners): eight calls less.
  for (const k of ['body', 'chest', 'hand_R', 'hand_L', 'thigh_R', 'thigh_L', 'foot_R', 'foot_L']) { const kids = n[k].children.filter((o) => (o as Mesh).isMesh) as Mesh[], of = (x: string) => kids.find((o) => (o.material as Material).name === x), a = of('dragon_paint'), b = of('dragon_joint'); if (!a || !b) continue; const g = mergeGeometries([a.geometry, b.geometry]); if (g) { a.geometry = g; b.removeFromParent(); } }
  world.add(...m.root.children); const legs = ['thigh_R', 'thigh_L', 'foot_R', 'foot_L']; for (const k of legs) { n[k].removeFromParent(); world.add(n[k]); }
  // ── building blocks -> instances, all in world space
  const chain = (geo: BufferGeometry, mat: Material, count: number, shadow = true) => { const i = new InstancedMesh(geo, mat, count); i.frustumCulled = false; i.castShadow = i.receiveShadow = shadow; world.add(i); return i; };
  const block = (name: string, count: number) => {
    const src = n[name], out: InstancedMesh[] = []; src.traverse((o) => { const q = o as Mesh; if (!q.isMesh) return; const from = q.material as Material, mat = from.clone(); mat.onBeforeCompile = from.onBeforeCompile; mat.name = `${from.name}_${name}`; out.push(chain(q.geometry, mat, count, q.castShadow)); }); src.removeFromParent();
    return { all: out, set(i: number, mx: Matrix4) { for (const q of out) q.setMatrixAt(i, mx); }, tint(i: number, c: Color) { for (const q of out) q.setColorAt(i, c); }, done() { for (const q of out) q.instanceMatrix.needsUpdate = true; } };
  };
  type Block = ReturnType<typeof block>;
  const seg = block('i_seg', NECK + TAIL), sleeve = block('i_sleeve', 12), bar = block('i_bar', 2 * (FINGERS * BARS + 1)), tipB = block('i_tip', 2 * FINGERS), hub = block('i_hub', 2);
  { const gold = new Color(COLORS.dragonGold), bronze = new Color('#A5713C'), white = new Color(1, 1, 1); SIDES.forEach((_, s) => { for (let f = 0; f < FINGERS; f++) { for (let b = 0; b < BARS; b++) bar.tint((s * FINGERS + f) * BARS + b, f ? bronze : gold); tipB.tint(s * FINGERS + f, f ? bronze : gold); } bar.tint(2 * FINGERS * BARS + s, gold); hub.tint(s, white); }); for (let i = 0; i < NECK + TAIL; i++) seg.tint(i, white); }
  // ── lights of its own
  const lamp = (name: string, names: string[]) => { const c = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }); c.name = name; for (const k of names) n[k].traverse((o) => { if (((o as Mesh).material as Material)?.name === 'dragon_glow') (o as Mesh).material = c; }); return c.color; };
  const sunLight = lamp('dragon_sun', ['diamond']), mouthLight = lamp('dragon_mouth', ['head', 'jaw']), hubGlow = hub.all.find((q) => q.material instanceof MeshBasicMaterial)!;
  // claws that can glow
  const claws = Object.fromEntries(SIDES.map((o) => { let c!: MeshStandardMaterial; n[`fingers_${o}`].traverse((x) => { const q = x as Mesh; if ((q.material as Material)?.name === 'dragon_metal') { const from = q.material as MeshStandardMaterial; c = from.clone(); c.onBeforeCompile = from.onBeforeCompile; c.name = `dragon_claw_${o}`; c.emissive = new Color('#FF6A10'); c.emissiveIntensity = 0; q.material = c; } }); return [o, c]; })) as unknown as Record<Side, MeshStandardMaterial>;
  // ── membranes: stained glass, dark at the arm, burning towards the edge
  const cells = 2 * FINGERS * U * W, half = cells * 9, geo = new BufferGeometry(), pos = new BufferAttribute(new Float32Array(cells * 18), 3), col = new BufferAttribute(new Float32Array(cells * 18), 3), fine = new Float32Array(cells * 18), xyz = pos.array as Float32Array, hole = new Uint8Array(cells); geo.setAttribute('position', pos); geo.setAttribute('color', col);
  { const root1 = srgb('#A83408'), deep = srgb('#D9560C'), mid1 = srgb('#F5861A'), high = srgb('#FFB93A'), rim = srgb('#FFD763'), c = new Color(); let i = 0, seed = 5, q = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let g = 0; g < 2 * FINGERS; g++) for (let u = 0; u < U; u++) for (let w = 0; w < W; w++) { const out = (u + 0.5) / U, side = Math.abs((w + 0.5) / W * 2 - 1), r = rnd(); hole[q++] = +(u > 0 && rnd() < 0.12 + 0.5 * out * (1 - 0.6 * side)); c.copy(root1).lerp(deep, clamp01(out * 2.4)).lerp(mid1, clamp01((out - 0.25) * 1.5 + (r - 0.5) * 0.5)).lerp(high, clamp01((out - 0.5) * 1.3 + (rnd() - 0.55) * 0.6)); c.multiplyScalar(1 - 0.14 * side * (1 - out)); if (u === U - 1) c.copy(rim).multiplyScalar(0.94 + 0.12 * r); for (let k = 0; k < 6; k++) c.toArray(fine, i++ * 3); } (col.array as Float32Array).set(fine); }
  const skin = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }), web = new Mesh(geo, skin); skin.name = 'dragon_web'; web.name = 'web'; web.frustumCulled = false; web.castShadow = true; world.add(web);
  const wasTorn: Record<Side, boolean> = { R: false, L: false };
  /** Colours of a wing: whole, or burnt out. */
  const paintWing = (o: Side, torn: boolean) => { const a = col.array as Float32Array, j = o === 'R' ? 0 : 1; for (let i = j * half; i < (j + 1) * half; i += 3) { const l = fine[i] * 0.4 + fine[i + 1] * 0.5; if (torn) { a[i] = 0.16 + 0.3 * l; a[i + 1] = 0.06 + 0.11 * l; a[i + 2] = 0.06 + 0.05 * l; } else { a[i] = fine[i]; a[i + 1] = fine[i + 1]; a[i + 2] = fine[i + 2]; } } col.needsUpdate = true; wasTorn[o] = torn; };

  // ── golden collectors, shutters, the flame in his mouth
  const gold = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.45, emissive: new Color('#7A4400'), emissiveIntensity: 0.4, side: DoubleSide }); gold.name = 'dragon_gold';
  const glass = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: DoubleSide }); glass.name = 'dragon_cells'; const soot = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }); soot.name = 'dragon_cracks';
  const rimM = chain(collectorRim(), gold, 2), paneM = chain(collectorPane(), glass, 2 * PANES, false), lensM = chain(collectorLens(), glass, 2, false), crackM = chain(collectorCrack(), soot, 6, false), doorM = chain(shutter(), gold, 2), elbowM = chain(elbow(), [...mine.values()].find((x) => x.name === 'dragon_paint')!.clone(), 2); (elbowM.material as Material).name = 'dragon_elbow'; (elbowM.material as Material).side = DoubleSide;
  { const c = new Color(1, 1, 1); for (let i = 0; i < 2 * PANES; i++) paneM.setColorAt(i, c); lensM.setColorAt(0, c); lensM.setColorAt(1, c); }
  const flameMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }); flameMat.name = 'dragon_flame'; const flame = new Mesh(mouthful(), flameMat); flame.visible = false; world.add(flame); n.flame.removeFromParent(); n.piece_0.removeFromParent();
  for (const k of ['head', 'hand_R', 'hand_L', 'i_fan', 'piece_3_R', 'piece_3_L']) n[k].rotation.order = 'YXZ';
  n.body.matrixAutoUpdate = false; n.head.scale.setScalar(SCALE * 1.04); for (const o of SIDES) { n[`hand_${o}`].scale.setScalar(SCALE * HAND); n[`piece_3_${o}`].scale.setScalar(SCALE * 1.22); n[`foot_${o}`].scale.setScalar(SCALE * 1.12); n[`thigh_${o}`].scale.setScalar(SCALE * 1.05); }

  const S = SCALE, F = new Matrix4(), FQ = new Quaternion(), bodyM = new Matrix4(), chestM = new Matrix4(), M = new Matrix4(), M2 = new Matrix4(), WM = { R: new Matrix4(), L: new Matrix4() }, CM = { R: new Matrix4(), L: new Matrix4() }, e = new Euler(0, 0, 0, 'YXZ'), q = new Quaternion(), q2 = new Quaternion(), HQ = new Quaternion(), LQ = new Quaternion(), ZERO = new Matrix4().makeScale(0, 0, 0);
  const V = () => new Vector3(), lip = V(), ax = V(), ay = V(), az = V(), sc = V(), mid = V(), back = V(), v0 = V(), v1 = V(), v2 = V(), up = new Vector3(0, 1, 0), A = Array.from({ length: 8 }, V), pts = Array.from({ length: Math.max(NECK, TAIL, BARS) + 1 }, V), tail = Array.from({ length: TAIL + 1 }, V), tailTo = Array.from({ length: TAIL + 1 }, V), tmp = new Color();
  const ribs = Array.from({ length: 2 * (FINGERS + 1) }, () => [V(), V(), V()]), hubs = { R: V(), L: V() }, hands = { R: V(), L: V() }, feet = { R: V(), L: V() }, legDir = { R: new Vector3(0.3, -0.9, 0.55).normalize(), L: new Vector3(-0.3, -0.9, 0.55).normalize() }, grid = Array.from({ length: (U + 1) * (W + 1) }, V), ORDER4 = [0, 1, 2, 0, 2, 3], quad4 = [0, 0, 0, 0];
  const head = V(), headV = V(), neckV = V(), neckAt = V(), sock = V(), fanS = { R: springy(0.3, 70, 9), L: springy(0.3, 70, 9) }, upS = { R: springy(0.6, 120, 13), L: springy(0.6, 120, 13) }; let fresh = true, neckHot = false, px = 0, py = 0, pz = 0, pw = 0;
  /** Speed of the body as the feet foresee it: smoothed, a blow is no walk. */ let vx = 0, vz = 0, vw = 0;
  const step = { hR: new Foot(0.85, 0.75), hL: new Foot(0.85, 0.75), fR: new Foot(0.7, 0.5), fL: new Foot(0.7, 0.5) }, broken = { R: 0, L: 0 };
  /** What a blow does to him, on top of every pose. push: whole body; tilt: it leans; head: it is thrown; y: weight coming down. */
  const jolt = { px: new Spring(150, 13), pz: new Spring(150, 13), y: new Spring(150, 10), pitch: new Spring(120, 8), roll: new Spring(120, 8), twist: new Spring(110, 9), hx: new Spring(150, 8.5), hy: new Spring(150, 9), hz: new Spring(150, 8.5), hroll: new Spring(130, 8), nod: new Spring(140, 8), tail: new Spring(60, 5), tailZ: new Spring(60, 5) }, springs = Object.values(jolt);
  /** One block from a to b, its back towards `back`. */
  const lay = (to: Block, i: number, a: Vector3, b: Vector3, w: number, h: number, over = 1.12) => {
    az.subVectors(b, a); const len = az.length() || 1e-3; az.divideScalar(len); ax.crossVectors(back, az); if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0); ax.normalize(); ay.crossVectors(az, ax);
    M.makeBasis(ax, ay, az).scale(sc.set(w, h, len * over)).setPosition(mid.addVectors(a, b).multiplyScalar(0.5)); to.set(i, M);
  };
  /** Model points into the world, carried by the figure / hips / chest. */
  const inFigure = (o: Vector3, x: number, y: number, z: number) => o.set(x, y, z).applyMatrix4(F), inBody = (o: Vector3, x: number, y: number, z: number) => o.set(x - rest.body.x, y - rest.body.y, z - rest.body.z).applyMatrix4(bodyM), inChest = (o: Vector3, x: number, y: number, z: number) => o.set(x - rest.body.x - rest.chest.x, y - rest.body.y - rest.chest.y, z - rest.body.z - rest.chest.z).applyMatrix4(chestM);

  function update(p: Pose, w: Want, t: number, dt: number) {
    const g = (k: Key) => p[I[k]], sn = Math.sin(w.yaw), cs = Math.cos(w.yaw); for (const s of springs) s.run(dt);
    root.position.set(w.x, w.y, w.z); root.rotation.set(0, w.yaw, 0); root.updateMatrix(); world.matrix.copy(root.matrix).invert();
    // ── the figure, hips, chest
    const yaw = w.yaw + g('yaw') + jolt.twist.x, tp = jolt.pitch.x, tr = jolt.roll.x;
    FQ.setFromEuler(e.set(g('pitch'), yaw, g('roll'), 'YXZ')); v0.set(0, PIVOT * S, 0).applyQuaternion(FQ); F.compose(v1.set(w.x + g('X') * cs + g('Z') * sn + jolt.px.x, w.y + g('Y') + PIVOT * S, w.z - g('X') * sn + g('Z') * cs + jolt.pz.x).sub(v0), FQ, sc.set(S, S, S));
    // chains are carried along when he moves fast: they lag, but do not tear
    if (!fresh) { const dx = v1.x - px, dy = v1.y - py, dz = v1.z - pz; head.x += dx * 0.8; head.y += dy * 0.8; head.z += dz * 0.8; neckAt.x += dx * 0.75; neckAt.y += dy * 0.75; neckAt.z += dz * 0.75; for (let i = 0; i <= TAIL; i++) { const k = 0.62 - 0.3 * i / TAIL; tail[i].x += dx * k; tail[i].y += dy * k; tail[i].z += dz * k; } }
    const nvx = fresh || dt < 1e-5 ? 0 : clampTo((v1.x - px) / dt, 14), nvz = fresh || dt < 1e-5 ? 0 : clampTo((v1.z - pz) / dt, 14), nvw = fresh || dt < 1e-5 ? 0 : clampTo(Math.atan2(Math.sin(yaw - pw), Math.cos(yaw - pw)) / dt, 5); vx = fresh ? 0 : damp(vx, nvx, 14, dt); vz = fresh ? 0 : damp(vz, nvz, 14, dt); vw = fresh ? 0 : damp(vw, nvw, 14, dt); px = v1.x; py = v1.y; pz = v1.z; pw = yaw;
    n.body.position.set(rest.body.x + g('bx'), rest.body.y + g('by') + Math.max(-0.55, jolt.y.x), rest.body.z + g('bz')); n.body.rotation.set(g('bp') + tp * 0.45, g('bw'), g('br') + tr * 0.45 + 0.05 * (step.hR.lift - step.hL.lift), 'YXZ'); n.chest.rotation.set(g('cp') + tp * 0.6 - jolt.y.x * 0.3, g('cw') + jolt.twist.x * 0.5, g('cr') + tr * 0.55, 'YXZ'); n.chest.scale.set(1 + g('swell'), 1 + 0.4 * g('swell'), 1 + g('swell'));
    n.body.updateMatrix(); n.chest.updateMatrix(); bodyM.multiplyMatrices(F, n.body.matrix); chestM.multiplyMatrices(bodyM, n.chest.matrix); n.body.matrix.copy(bodyM);

    // ── where the four feet stand
    const st = w.stand, hr = st.hands.R && w.tipOn.R < 0.02, hl = st.hands.L && w.tipOn.L < 0.02; inFigure(hands.R, g('rx'), g('ry'), g('rz')); inFigure(hands.L, g('lx'), g('ly'), g('lz')); inFigure(feet.R, 1.3, 0.72, 0.35 + g('tR')); inFigure(feet.L, -1.3, 0.72, 0.35 + g('tL'));
    if (st.feet) feet.R.y = feet.L.y = 0.71 * S * 1.12;
    const go = (f: Foot, at: Vector3, on: boolean, free: boolean) => f.update(at, on, free, fresh, vx + vw * (at.z - pz), vz - vw * (at.x - px), dt); const a1 = step.hR.busy || step.fL.busy, a2 = step.hL.busy || step.fR.busy; go(step.hR, hands.R, hr, !a2); go(step.fL, feet.L, st.feet, !a2); go(step.hL, hands.L, hl, !(a1 || step.hR.busy || step.fL.busy)); go(step.fR, feet.R, st.feet, !(a1 || step.hR.busy || step.fL.busy));
    step.hR.place(hands.R); step.hL.place(hands.L);

    // ── head: a place in the world on a spring, turned to what he looks at
    inChest(sock, 0, 3.75, -0.1); v0.set(g('hx'), g('hy'), g('hz')).multiplyScalar(S).applyQuaternion(FQ).add(sock); v0.x += jolt.hx.x; v0.y += jolt.hy.x; v0.z += jolt.hz.x; v0.y = Math.max(v0.y, w.y + g('Y') + 0.95 * S);
    if (w.mouthOn > 0) { v1.subVectors(w.look, w.mouth).normalize(); v2.copy(w.mouth).addScaledVector(v1, -1.75 * S); v2.y += 0.42 * S; v2.x += jolt.hx.x; v2.y += jolt.hy.x; v2.z += jolt.hz.x; v0.lerp(v2, w.mouthOn); }
    if (fresh) { head.copy(v0); headV.set(0, 0, 0); }
    for (let i = dt > 0 ? Math.max(1, Math.ceil(dt / 0.008)) : 0, h = dt / Math.max(1, i); i-- > 0;) { v1.subVectors(v0, head).multiplyScalar(420).addScaledVector(headV, -27); headV.addScaledVector(v1, h); head.addScaledVector(headV, h); }
    if (dt === 0) head.lerp(v0, 0.35);
    v2.subVectors(head, v0); if (v2.length() > 1.6) head.copy(v0).addScaledVector(v2.setLength(1), 1.6);
    const H = n.head; H.position.copy(head); v1.subVectors(w.look, head); const flat = Math.hypot(v1.x, v1.z); q.setFromEuler(e.set(Math.atan2(-v1.y - 0.25 * S, flat), Math.atan2(v1.x, v1.z), 0, 'YXZ')); HQ.copy(FQ).slerp(q, clamp01(g('look'))); H.quaternion.copy(HQ).multiply(q2.setFromEuler(e.set(g('hp') + jolt.nod.x, g('hw'), g('hr') + jolt.hroll.x, 'YXZ'))); H.updateMatrix();
    n.jaw.rotation.x = Math.max(0, g('jaw'));
    const blink = t % 4.3 < 0.13 ? 1 : 0; for (const o of SIDES) { const s = SIGN[o]; n[`eye_${o}`].rotation.set(0.12 + g('gx'), 0.1 * -s + g('gy'), 0); n[`lid_${o}`].rotation.set(Math.max(g('lid'), blink * 1.2), 0, s * Math.max(-0.08, g('brow') * 1.5)); n[`low_${o}`].rotation.set(-g('low'), 0, 0); n[`brow_${o}`].rotation.z = s * g('brow'); n[`brow_${o}`].position.copy(rest[`brow_${o}`]).y += g('browY'); }
    // ── neck: out of the chest along its own direction, swinging out, into the back of the head
    A[0].copy(sock); inChest(A[1], 0, 6.1, -0.2); v0.set(g('nx'), g('ny'), g('nz')).multiplyScalar(S).applyQuaternion(FQ); A[1].add(v0); A[3].set(0, 0.12, -0.62).applyMatrix4(H.matrix); A[2].set(0, 1.15, -2.7).applyMatrix4(H.matrix).addScaledVector(v0, 0.75);
    if (fresh) { neckAt.copy(A[1]); neckV.set(0, 0, 0); } for (let i = dt > 0 ? Math.max(1, Math.ceil(dt / 0.008)) : 0, h = dt / Math.max(1, i); i-- > 0;) { v1.subVectors(A[1], neckAt).multiplyScalar(170).addScaledVector(neckV, -13); neckV.addScaledVector(v1, h); neckAt.addScaledVector(neckV, h); } v1.subVectors(neckAt, A[1]).clampLength(0, 1.4); A[1].add(v1); A[2].addScaledVector(v1, 0.6);
    for (let i = 0; i <= NECK; i++) bez(pts[i], A[0], A[1], A[2], A[3], i / NECK);
    A[4].addVectors(A[0], A[3]).multiplyScalar(0.5); v0.set(0, -1.2, 1.8).multiplyScalar(S).applyQuaternion(FQ); A[4].add(v0);
    for (let i = 0; i < NECK; i++) { const near = i / (NECK - 1), r = S * lerp(0.8, 0.52, near ** 0.8) * (1 + w.intake * (0.14 + 0.24 * near + 0.14 * Math.sin(t * 13 - i * 0.9))); back.addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5).sub(A[4]); lay(seg, i, pts[i], pts[i + 1], r, r, 1.16); }

    // ── tail: drawn by three points, every piece follows the later the nearer it is to the tip; or a rod that is swung over the floor
    inBody(A[0], 0.05, 1.35, -0.85); inFigure(A[1], g('Ax'), g('Ay'), g('Az')); inFigure(A[2], g('Bx'), g('By'), g('Bz')); inFigure(A[3], g('Cx'), g('Cy'), g('Cz')); const wag = g('wag'), T = w.tail;
    for (let i = 0; i <= TAIL; i++) {
      const u = i / TAIL, o = bez(tailTo[i], A[0], A[1], A[2], A[3], u); o.y += wag * 0.5 * u * Math.sin(t * 2.1 - u * 6); o.x += wag * 0.35 * u * Math.sin(t * 1.5 - u * 5) * cs + jolt.tail.x * u * u; o.z -= wag * 0.35 * u * Math.sin(t * 1.5 - u * 5) * sn - jolt.tailZ.x * u * u;
      if (T.on > 0) { const a = T.turn(u), r = T.far * u, c = u * u * (3 - 2 * u); v1.set(A[0].x + Math.sin(a) * r, lerp(A[0].y, T.y, Math.min(1, 1.6 * c)) + T.lift * u + T.arch * Math.sin(Math.PI * Math.min(1, u * 1.08)), A[0].z + Math.cos(a) * r); o.lerp(v1, T.on); }
      o.y = Math.max(o.y, 0.3 + 0.1 * (1 - u)); const rate = lerp(26, 7, u) * w.stiff; if (fresh) tail[i].copy(o); else tail[i].lerp(o, 1 - Math.exp(-rate * dt)); if (i === 0) tail[0].copy(A[0]);
    }
    back.copy(up); for (let i = 0; i < TAIL; i++) { const r = lerp(0.68 * S, TAIL_R * 0.85, Math.min(1, (i / (TAIL - 1)) * 1.12) ** 0.75); lay(seg, NECK + i, tail[i], tail[i + 1], r, r, 1.16); }
    az.subVectors(tail[TAIL], tail[TAIL - 1]).normalize(); ax.crossVectors(up, az).normalize(); ay.crossVectors(az, ax); n.i_fan.quaternion.setFromRotationMatrix(M.makeBasis(ax, ay, az)); n.i_fan.position.copy(tail[TAIL]).addScaledVector(az, 0.55); n.i_fan.scale.setScalar(0.95);

    // ── arms: the points of the claws or the hand go where they are told, the elbow finds its place; the arm gives a little when it is too short
    LQ.setFromAxisAngle(up, yaw);
    SIDES.forEach((o, j) => {
      const s = SIGN[o], l = o === 'R' ? 'r' : 'l', sh = inChest(A[0], 1.5 * s, 3.4, 0.05), hand = hands[o], node = n[`hand_${o}`], on = w.tipOn[o], own1 = step[o === 'R' ? 'hR' : 'hL'];
      node.quaternion.copy(FQ).slerp(LQ, own1.w).multiply(q.setFromEuler(e.set(g(`${l}p`) + 0.5 * own1.lift, g(`${l}w`), g(`${l}r`), 'YXZ'))); if (on > 0) { v1.set(0, -0.35, 1.35).multiplyScalar(S * HAND).applyQuaternion(node.quaternion); v2.copy(w.tip[o]).sub(v1); hand.lerp(v2, on); }
      v0.subVectors(hand, sh); let d = v0.length(), L1 = 1.5 * S, L2 = 1.65 * S; const most = (L1 + L2) * 0.985; if (d > most) { const k = Math.min(1.5, d / most); L1 *= k; L2 *= k; if (d > (L1 + L2) * 0.985) { d = (L1 + L2) * 0.985; hand.copy(sh).addScaledVector(v0.normalize(), d); v0.multiplyScalar(d); } } v0.normalize();
      const along = (d * d + L1 * L1 - L2 * L2) / (2 * d), off = Math.sqrt(Math.max(0, L1 * L1 - along * along)); v1.set(0.7 * s, 0.15, 0.35).applyQuaternion(FQ); v1.addScaledVector(v0, -v1.dot(v0)).normalize(); const elbow = A[1].copy(sh).addScaledVector(v0, along).addScaledVector(v1, off);
      back.set(0, 1, 0.3).applyQuaternion(FQ); lay(sleeve, j * 6, A[2].copy(sh).lerp(elbow, 0.1), A[3].copy(sh).lerp(elbow, 0.85), 0.52 * S, 0.56 * S, 0.95); lay(sleeve, j * 6 + 1, A[2].copy(elbow).lerp(hand, 0.02), A[3].copy(elbow).lerp(hand, 0.72), 0.58 * S, 0.62 * S, 0.95);
      az.copy(v1); ax.crossVectors(v0, az).normalize(); ay.crossVectors(az, ax); elbowM.setMatrixAt(j, M.makeBasis(ax, ay, az).scale(sc.setScalar(0.82 * S)).setPosition(mid.copy(elbow).addScaledVector(v1, 0.02 * S).addScaledVector(v0, 0.05 * S)));
      node.position.copy(hand); n[`fingers_${o}`].rotation.x = g(`${l}k`) * 0.8; const cuff = n[`piece_3_${o}`]; az.subVectors(hand, elbow).normalize(); ax.crossVectors(back, az).normalize(); ay.crossVectors(az, ax); cuff.quaternion.setFromRotationMatrix(M.makeBasis(ax, ay, az)); cuff.position.copy(hand).addScaledVector(az, -0.62 * S); claws[o].emissiveIntensity = 1.5 * w.hot[o];
      // ── hind leg: hip on the body, foot on the floor
      const f = step[o === 'R' ? 'fR' : 'fL'], hip = inBody(A[4], 1.0 * s, 1.65, -0.1), foot = feet[o]; if (f.w < 1) { v0.copy(legDir[o]).applyQuaternion(q.setFromEuler(e.set(-g(`t${o}`), 0, 0, 'XYZ'))).applyQuaternion(FQ); foot.copy(hip).addScaledVector(v0, 1.2 * S); } f.place(foot);
      v0.subVectors(foot, hip); d = v0.length(); v0.normalize(); q.setFromUnitVectors(v1.copy(legDir[o]).applyQuaternion(LQ), v0); const thigh = n[`thigh_${o}`]; thigh.quaternion.copy(q).multiply(LQ); thigh.position.copy(hip); const toe = n[`foot_${o}`]; toe.position.copy(foot); toe.quaternion.copy(thigh.quaternion).slerp(LQ, f.w).multiply(q2.setFromEuler(e.set(g(`k${o}`) + 0.5 * f.lift, 0.22 * s * f.w, 0, 'YXZ')));
      if (d > 1.3 * S) { back.set(0, 0, 1).applyQuaternion(LQ); lay(sleeve, j * 6 + 5, A[2].copy(hip).addScaledVector(v0, 0.55 * S), A[3].copy(foot).addScaledVector(v0, -0.1 * S), 0.5 * S, 0.55 * S, 1); } else sleeve.set(j * 6 + 5, ZERO);
    });

    // ── wings: the shoulder rides on the chest, the plane is that of the figure
    SIDES.forEach((o, j) => {
      const s = SIGN[o], torn = w.torn[o]; if (torn !== wasTorn[o]) paintWing(o, torn); const shake = jolt.roll.x * s * 0.5 - jolt.pitch.x * 0.35;
      const upA = upS[o].to(g(`u${o}`) + shake, dt || 1e-6), fan = fanS[o].to(g(`f${o}`) + (g(`u${o}`) - upA) * 0.8, dt || 1e-6) + (upA - g(`u${o}`)) * 0.35, open = g(`o${o}`), sweep = g(`s${o}`) + tr * 0.1, cw = Math.cos(sweep), sw = Math.sin(sweep), lag = Math.max(-0.6, Math.min(0.6, g(`u${o}`) - upA));
      inChest(A[0], 1.05 * s, 3.8, -0.8); q.copy(FQ).multiply(q2.setFromEuler(e.set(g(`p${o}`), 0, 0))); WM[o].compose(A[0], q, sc.set(S, S, S)); const at = (out: Vector3, x: number, y: number, z: number) => out.set(s * (x * cw - z * sw), y, x * sw + z * cw).applyMatrix4(WM[o]);
      const hx = 3.1 * Math.cos(upA), hy = 3.1 * Math.sin(upA); at(hubs[o], hx, hy, 0); back.set(-0.25 * s, 0.3, 1).applyQuaternion(q);
      for (let i = 0; i < 3; i++) lay(sleeve, j * 6 + 2 + i, A[2].lerpVectors(A[0], hubs[o], 0.04 + i * 0.28), A[3].lerpVectors(A[0], hubs[o], 0.04 + (i + 1) * 0.28), (0.46 - i * 0.05) * S, (0.5 - i * 0.05) * S, 0.96);
      lay(bar, 2 * FINGERS * BARS + j, A[2].lerpVectors(A[0], hubs[o], 0.8), A[3].copy(hubs[o]), 0.32 * S, 0.32 * S, 1.3);
      M.compose(v0.copy(back).normalize().multiplyScalar(0.12 * S).add(hubs[o]), q, sc.set(0.56 * S, 0.56 * S, 0.52 * S)); hub.set(j, M); hubGlow.setColorAt(j, tmp.setScalar(torn ? 0.12 : 0.85 + 0.5 * g('sun')));
      for (let f = 0; f < FINGERS; f++) {
        const snap = torn ? (f === 1 ? -0.55 : f === 2 ? 0.3 : 0) : 0, ang = lerp(SHUT[f], fan - OPEN[f], open) + snap, len = LEN[f] * lerp(0.62, 1, open) * (torn && f === 1 ? 0.72 : 1), dx = Math.cos(ang), dy = Math.sin(ang), r = ribs[j * 5 + f], tipLag = -lag * (1.4 - 0.2 * f);
        r[0].copy(hubs[o]); at(r[1], hx + dx * len * 0.5 - dy * BOW[f] * 1.5, hy + dy * len * 0.5 + dx * BOW[f] * 1.5, -0.1 + 0.2 * f + tipLag * 0.3); at(r[2], hx + dx * len, hy + dy * len, 0.1 - 0.12 * f + tipLag); r[1].y = Math.max(r[1].y, 0.25); r[2].y = Math.max(r[2].y, 0.15);
        for (let i = 0; i <= BARS; i++) bez2(pts[i], r[0], r[1], r[2], i / BARS); const th = (f ? 0.12 : 0.21) * S; back.set(-dy * s, dx, 0).applyQuaternion(q);
        for (let i = 0; i < BARS; i++) { const k = th * (1 - 0.45 * i / BARS); lay(bar, (j * FINGERS + f) * BARS + i, pts[i], pts[i + 1], k, k, 1.05); } az.subVectors(pts[BARS], pts[BARS - 1]).normalize(); lay(tipB, j * FINGERS + f, A[2].copy(pts[BARS]).addScaledVector(az, -0.08), A[3].copy(pts[BARS]).addScaledVector(az, (f ? 0.42 : 0.66) * S), th * 0.62, th * 0.8, 1);
      }
      const last = ribs[j * 5 + 4]; last[0].copy(hubs[o]); at(last[1], 0.2, 0.55, -0.1); inChest(last[2], 1.0 * s, 2.3, -1.1); v1.set(0, 0, 1).applyQuaternion(q);
      for (let f = 0; f < FINGERS; f++) {
        const a = ribs[j * 5 + f], b = ribs[j * 5 + f + 1];
        for (let u = 0; u <= U; u++) { const u1 = u === U ? 1 : u / (U - 1) * 0.955; for (let x = 0; x <= W; x++) { const k = x / W, belly = Math.sin(Math.PI * k), uu = u1 * (1 - 0.27 * belly * (u / U)), o2 = grid[u * (W + 1) + x]; bez2(o2, a[0], a[1], a[2], uu); bez2(v0, b[0], b[1], b[2], uu); o2.lerp(v0, k).addScaledVector(v1, (-0.36 * belly * uu * (1 - lag) - 0.04) * S); } }
        let c = (j * FINGERS + f) * U * W, i = c * 18; for (let u = 0; u < U; u++) for (let x = 0; x < W; x++, c++) { quad4[0] = u * (W + 1) + x; quad4[1] = quad4[0] + W + 1; quad4[2] = quad4[1] + 1; quad4[3] = quad4[0] + 1; const gone = torn && hole[c]; for (let k = 0; k < 6; k++) { const y = grid[quad4[gone ? 0 : ORDER4[k]]]; xyz[i++] = y.x; xyz[i++] = y.y; xyz[i++] = y.z; } }
      }
    });
    pos.needsUpdate = true; hubGlow.instanceColor!.needsUpdate = true; for (const b of [seg, sleeve, bar, tipB, hub]) b.done();

    // ── collectors: on the flank, under the root of the wing, turned to whoever stands there
    SIDES.forEach((o, j) => {
      const s = SIGN[o], hp = w.cell[o], dead = hp <= 0, b = broken[o] = fresh ? +dead : damp(broken[o], +dead, 9, dt), call = w.call[o]; inChest(v0, COLLECT.x * s, COLLECT.y, COLLECT.z);
      // it keeps upright however he bends, so that it always looks the same from the side
      q.copy(LQ).multiply(q2.setFromEuler(e.set(-0.16 + 0.4 * b, s * (1.36 - 0.1 * b), s * (0.1 + 0.42 * b), 'YXZ'))); v0.y = Math.max(v0.y, w.y + 1.15) - 0.28 * b; const k = COLLECT.size * (1 + 0.035 * call * (1 + Math.sin(t * 8))); CM[o].compose(v0, q, sc.set(k, k, k * 1.1)); rimM.setMatrixAt(j, CM[o]);
      const left = Math.ceil(hp * PANES - 0.001), wild = hp < 0.35 ? 0.5 + 0.5 * Math.sin(t * 31) * Math.sin(t * 17) : 1;
      for (let i = 0; i < PANES; i++) { const x = j * PANES + i, lit = ORDER[i] < left; M.makeRotationZ(-i / PANES * Math.PI * 2); if (dead && ORDER[i] % 3 === 0) M.scale(sc.set(0, 0, 0)); paneM.setMatrixAt(x, M.premultiply(CM[o])); const run = 0.5 + 0.5 * Math.sin(t * 3.2 - i * Math.PI / 4), l = lit ? (0.95 + 0.25 * run + 0.55 * call * (0.6 + 0.4 * Math.sin(t * 8))) * (0.7 + 0.3 * wild) : 0; if (lit) tmp.setRGB(1.35 * l, 0.62 * l, 0.06 * l); else tmp.setRGB(0.10 + 0.05 * Math.max(0, Math.sin(t * 5 + i * 2)), 0.035, 0.03); paneM.setColorAt(x, tmp); }
      const l = dead ? 0.16 + 0.12 * Math.max(0, Math.sin(t * 9) * Math.sin(t * 4.3)) : (1.15 + 0.5 * call * (0.6 + 0.4 * Math.sin(t * 8))) * (0.6 + 0.4 * wild); lensM.setMatrixAt(j, CM[o]); lensM.setColorAt(j, dead ? tmp.setRGB(l * 1.6, l * 0.35, l * 0.12) : tmp.setRGB(l, l * 0.9, l * 0.55));
      for (let i = 0; i < 3; i++) crackM.setMatrixAt(j * 3 + i, hp < CRACK[i] ? M.makeRotationZ(i * 2.2 + 0.4).premultiply(CM[o]) : ZERO);
    });
    // ── the sun in his chest, its shutters
    n.diamond.scale.setScalar(1 + 0.16 * w.open); M2.multiplyMatrices(chestM, M.makeTranslation(rest.diamond.x, rest.diamond.y, rest.diamond.z + 0.24)); const beat = 0.5 + 0.5 * Math.sin(t * 6.5); sunLight.setScalar(lerp(0.75, 1.25 + 0.45 * beat, w.core));
    for (let i = 0; i < 2; i++) { M.makeRotationZ(i * Math.PI); q.setFromEuler(e.set(0, w.open * 2.15, 0, 'YXZ')); M.multiply(WM.R.compose(v0.set(0.86, 0, 0), q, sc.set(1, 1, 1))).multiply(WM.L.makeTranslation(-0.86, 0, 0)); doorM.setMatrixAt(i, M.premultiply(M2)); }
    elbowM.instanceMatrix.needsUpdate = rimM.instanceMatrix.needsUpdate = paneM.instanceMatrix.needsUpdate = lensM.instanceMatrix.needsUpdate = crackM.instanceMatrix.needsUpdate = doorM.instanceMatrix.needsUpdate = true; paneM.instanceColor!.needsUpdate = lensM.instanceColor!.needsUpdate = true;
    // ── fire in his throat
    const hot = w.intake; if (hot > 0.01 || neckHot) { neckHot = hot > 0.01; for (let i = 0; i < NECK; i++) { const x = hot * (0.35 + 0.65 * i / NECK) * (0.8 + 0.2 * Math.sin(t * 13 - i * 0.9)); seg.tint(i, tmp.setRGB(1 + 3.4 * x, 1 + 1.0 * x, 1 - 0.35 * x)); } for (const x of seg.all) x.instanceColor!.needsUpdate = true; }
    mouthLight.setScalar(0.35 + 0.8 * g('mouth')); skin.color.setScalar(0.9 + 0.12 * g('sun')); root.updateMatrixWorld(true);
    flame.visible = hot > 0.03; if (flame.visible) { n.jaw.localToWorld(lip.set(0, 0.0, 1.3)); n.head.localToWorld(flame.position.set(0, -0.35, 2.0)).lerp(lip, 0.5); flame.quaternion.copy(n.head.quaternion).multiply(q.setFromEuler(e.set(0, 0, t * 7))); flame.scale.setScalar((0.2 + 0.62 * hot) * (1 + 0.12 * Math.sin(t * 37))); flame.updateMatrix(); flame.updateMatrixWorld(true); }
    fresh = false;
  }
  const LEN = [6.4, 5.5, 4.0, 3.0], OPEN = [0, 0.72, 1.42, 2.02], SHUT = [-1.02, -1.2, -1.38, -1.56], BOW = [0.5, 0.55, 0.4, 0.22], ORDER = [3, 6, 1, 4, 7, 2, 5, 0], CRACK = [0.8, 0.52, 0.27];
  /** Collectors: place on the chest (model units), radius in the world. */
  const COLLECT = { x: 2.2, y: 2.0, z: -0.8, size: 0.92 };
  return {
    root, update, jolt, tail, step,
    /** A push on the wings, radians per second. */
    flap(k: number, side?: Side) { if (side !== 'L') upS.R.kick(k); if (side !== 'R') upS.L.kick(k); },
    /** Nothing is left of the picture before. */
    reset() { fresh = true; headV.set(0, 0, 0); neckV.set(0, 0, 0); for (const s of springs) s.zero(); },
    /** World places after update(): between the jaws, just inside the teeth, and so on. */
    mouth: (o: Vector3) => { n.jaw.localToWorld(lip.set(0, 0.0, 1.3)); return n.head.localToWorld(o.set(0, -0.35, 1.65)).lerp(lip, 0.42); }, aim: (o: Vector3) => o.set(0, -0.18, 1).applyQuaternion(n.head.quaternion).normalize(), head: (o: Vector3) => n.head.localToWorld(o.set(0, 0.3, 0.6)), chest: (o: Vector3) => n.diamond.localToWorld(o.set(0, 0, 0.3)), claw: (s: Side, o: Vector3) => n[`hand_${s}`].localToWorld(o.set(0, -0.35, 1.35)),
    battery: (s: Side, o: Vector3) => o.set(0, 0, 0.3).applyMatrix4(CM[s]), tailRoot: (o: Vector3) => o.copy(tail[3]), stinger: (o: Vector3) => o.copy(tail[TAIL]),
    /** Middle of the skin of a wing. */
    wing: (s: Side, o: Vector3) => { const j = s === 'R' ? 0 : 5; return o.copy(ribs[j + 1][1]).add(ribs[j + 2][1]).multiplyScalar(0.5); },
  };
}
export type Rig = Awaited<ReturnType<typeof makeRig>>;
