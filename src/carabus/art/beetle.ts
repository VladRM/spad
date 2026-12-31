/**
 * The stubborn beetle as a ball of iron (model beetle.glb; springs, arms and the welding of the parts come from src/dans/art/beetle.ts). On four hind legs, two broad arms, the horns do the work.
 *   every act of the rules is one pose; all numbers of a pose hang on springs, so nothing jumps. The whole figure is turned about its middle by `spin` and `face`: the sweep, the ball, the way home head over heels
 *   his armour is sixteen real pieces: what is struck off flies in an arc and stays on the pavement to the end. Under the wing cases he wears polka-dot shorts; without armour he is a fifth smaller
 */
import { Bone, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, RepeatWrapping, Skeleton, SkinnedMesh, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, type Material } from 'three';
import { bump, clamp01, damp, ease, loadModel, material, srgb, type Model } from '../../comun/load.ts';
import { Mason, rimmed } from '../../dans/art/look.ts';
import { PLACE, RUN } from '../tuning.ts';
import { PIECES, type BeetleAct, type BeetleEvent, type BeetleView, type Piece } from '../types.ts';

/** Size with all of his armour and without; toes; middle of the figure in the model. */
const BIG = 0.66, SMALL = 0.545, SOLE = 0.09, MID = 2.1;
/** arms: aR/aL from the middle of his body; up = share in which they leave the floor; trot = how much he runs; tuck = legs drawn in; kick = legs beat the air. */
const REST = {
  px: 0, py: 0.75, pz: -0.2, pitch: -0.85, yaw: 0, roll: 0, nod: 0.78, turn: 0, tilt: 0, hornR: 0, hornL: 0, hornX: 0, wing: 0.05, lid: 0.36, angry: 0.36, low: 0, brow: 0.1, browUp: 0, lookX: 0.12, lookY: 0, eye: 1, jaw: 0.05,
  aRx: 3.3, aRy: 0.5, aRz: 1.9, aLx: -3.3, aLy: 0.5, aLz: 1.9, up: 1, feet: 1, tuck: 0, kick: 0, trot: 0, gap: 0,
};
type Key = keyof typeof REST; type Pose = Partial<typeof REST>; const KEYS = Object.keys(REST) as Key[];
const P: Record<string, Pose> = {
  low: { py: -0.62, pz: 0.1, pitch: 0.5, nod: 1.12, hornR: 0.05, hornL: 0.05, up: 0, aRx: 3.9, aRz: 1.4, aLx: -3.9, aLz: 1.4, lid: 0.5, angry: 0.5, brow: 0.25, feet: 1.15, jaw: 0.1 },
  high: { py: 1.05, pz: -0.1, pitch: -0.12, nod: 1.45, hornR: 0.1, hornL: 0.1, up: 1, aRx: 3.6, aRy: 2.4, aRz: 0.2, aLx: -3.6, aLy: 2.4, aLz: 0.2, lid: 0.45, angry: 0.45, brow: 0.2, feet: 0.72, wing: 0.35, lookX: -0.5 },
  bull: { py: -0.35, pz: -0.5, pitch: 0.1, nod: 0.02, hornX: 0.55, hornR: 0.12, hornL: 0.12, up: 0, aRx: 3.2, aRz: 1.9, aLx: -3.2, aLz: 1.9, lid: 0.5, angry: 0.55, brow: 0.32, lookX: -0.35 },
  run: { py: -0.15, pz: 0.3, pitch: 0.14, nod: 0.08, hornX: 0.6, hornR: -0.05, hornL: -0.05, up: 0, aRx: 2.6, aRz: 1.9, aLx: -2.6, aLz: 1.9, lid: 0.42, angry: 0.55, brow: 0.3, jaw: 0.8, trot: 1, feet: 0.8, wing: 0.25, lookX: -0.5 },
  ball: { py: 0, pz: 0.4, pitch: 0.9, nod: 1.1, hornR: -0.3, hornL: -0.3, up: 1, tuck: 1, aRx: 1.2, aRy: -0.9, aRz: 1.8, aLx: -1.2, aLy: -0.9, aLz: 1.8, wing: -0.02, lid: 1.1, jaw: 0.6 },
  heave: { py: 0.55, pitch: -1.15, nod: 0.95, hornR: 0.42, hornL: 0.42, up: 1, aRx: 1.35, aRy: 4.1, aRz: 1.1, aLx: -1.35, aLy: 4.1, aLz: 1.1, lid: 0.3, brow: 0.2, jaw: 0.5, lookX: 0.1 },
  dig: { py: -0.55, pz: 0.5, pitch: 0.1, nod: 0.35, up: 1, aRx: 1.9, aRy: -1.1, aRz: 3.4, aLx: 0.4, aLy: -1.1, aLz: 3.5, lid: 0.6, brow: 0.25, lookX: 0.4 },
  hurl: { py: -0.1, pz: 0.6, pitch: -0.35, nod: 0.5, hornR: 0.2, hornL: 0.2, up: 1, aRx: 1.3, aRy: 0.6, aRz: 4.7, aLx: -1.3, aLy: 0.6, aLz: 4.7, jaw: 1, angry: 0.5, brow: 0.25 },
  sit: { py: -0.85, pz: -0.1, pitch: -0.72, nod: 0.62, hornR: 0.3, hornL: 0.3, up: 1, aRx: 3.5, aRy: -0.9, aRz: 1.5, aLx: -3.5, aLy: -0.9, aLz: 1.5, lid: 0.12, angry: -0.2, brow: -0.45, browUp: 0.2, jaw: 0.55, wing: 0.25, feet: 1.2 },
  shock: { py: 1.5, pitch: -1.0, nod: 0.75, hornR: 0.45, hornL: 0.45, up: 1, aRx: 4.4, aRy: 2.9, aRz: 1.2, aLx: -4.4, aLy: 2.9, aLz: 1.2, lid: 0, angry: -0.1, brow: -0.5, browUp: 0.34, eye: 1.2, jaw: 0.95, wing: 0.9, kick: 1 },
  laugh: { py: 0.7, pitch: -0.95, nod: 0.72, up: 1, aRx: 1.4, aRy: -0.2, aRz: 2.7, aLx: -4.4, aLy: 1.4, aLz: 1.8, low: 1, angry: 0, brow: -0.7, browUp: 0.25, lid: 0.2, jaw: 0.9 },
  flat: { py: -1.12, pz: 0.6, pitch: 0.05, nod: 0.06, hornR: 0.5, hornL: 0.5, hornX: 0.25, up: 0, aRx: 4.5, aRz: 2.4, aLx: -4.5, aLz: 2.4, lid: 0.1, angry: -0.2, brow: -0.5, browUp: 0.2, jaw: 0.7, wing: 0.2, feet: 1.3 },
  proud: { py: 0.95, pitch: -0.95, nod: 0.85, aRx: 2.5, aRy: -0.3, aRz: 1.4, aLx: -2.5, aLy: -0.3, aLz: 1.4, low: 0.8, angry: 0.05, brow: -0.4, browUp: 0.15, lid: 0.25, jaw: 0.35 },
};
interface Leg { thigh: Object3D; shin: Object3D; hip: Vector3; toe: Vector3; a: number; b: number; pole: Vector3; frameA: Quaternion; frameB: Quaternion; side: number; row: 'A' | 'B' | 'C'; group: number; at: Vector3; from: Vector3; step: number }

/** One skinned mesh per material, every vertex stays with the node it came from; `keep`: nodes that stay meshes of their own. */
function weld(m: Model, skip: ReadonlySet<string>, keep: ReadonlySet<string>, extra: [Object3D, BufferGeometry, Material][]) {
  const lots = new Map<string, { mat: Material; list: [BufferGeometry, number][] }>(), bones: Object3D[] = []; m.root.traverse((o) => { const mesh = o as Mesh; if (!mesh.isMesh) return; const owner = o.userData.piece ? o.parent! : o; if (keep.has(owner.name)) return; mesh.layers.disableAll(); if (skip.has(owner.name)) return; let i = bones.indexOf(o); if (i < 0) i = bones.push(o) - 1; const mat = mesh.material as Material, l = lots.get(mat.name) ?? { mat, list: [] }; l.list.push([mesh.geometry, i]); lots.set(mat.name, l); });
  for (const [o, g, mat] of extra) { const l = lots.get(mat.name) ?? { mat, list: [] }; l.list.push([g, bones.push(o) - 1]); lots.set(mat.name, l); }
  const out = new Group(), all = bones as Bone[], skeleton = new Skeleton(all, all.map(() => new Matrix4())), one = new Matrix4(), mats: Material[] = [];
  for (const [name, { mat, list }] of lots) {
    const p0: number[] = [], Q: number[] = [], C: number[] = [], J: number[] = [], W: number[] = [], X: number[] = []; for (const [g, b] of list) { const { position: p, normal: h, color: c } = g.attributes, o = p0.length / 3; for (let i = 0; i < p!.count; i++) { p0.push(p!.getX(i), p!.getY(i), p!.getZ(i)); Q.push(h!.getX(i), h!.getY(i), h!.getZ(i)); C.push(c!.getX(i), c!.getY(i), c!.getZ(i)); J.push(b, 0, 0, 0); W.push(1, 0, 0, 0); } if (g.index) for (let i = 0; i < g.index.count; i++) X.push(g.index.getX(i) + o); else for (let i = 0; i < p!.count; i++) X.push(i + o); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p0), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(Q), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(J), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(W), 4)); g.setIndex(X);
    const own = name === 'glow' || name === 'gloss' ? mat.clone() : rimmed(mat); mats.push(own); const s = new SkinnedMesh(g, own); s.frustumCulled = false; s.castShadow = name === 'paint'; s.receiveShadow = name !== 'glow'; s.bind(skeleton, one); out.add(s);
  }
  return { mesh: out, mats };
}
/** A round plate of violet in a golden ring with four studs, on his belly. */
function belly() {
  const M = new Mason(), hide = srgb('#8d4fce'), hide2 = srgb('#74399f'), gold = srgb('#e0a63a'), dark = srgb('#3a2748'), N = 20, ring = (r: number, z: number) => Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2; return new Vector3(Math.cos(a) * r, Math.sin(a) * r, z); }), R = [ring(1.2, -0.35), ring(1.2, 0.02), ring(1.12, 0.12), ring(1.0, 0.1), ring(0.98, 0.04)];
  for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) { const j = (i + 1) % N; M.face(k ? gold : dark, R[k]![i]!, R[k]![j]!, R[k + 1]![j]!, R[k + 1]![i]!); } const mid = new Vector3(0, 0, 0.3), in1 = ring(0.56, 0.24); for (let i = 0; i < N; i++) { const j = (i + 1) % N; M.face(i % 5 ? hide : dark, R[4]![i]!, R[4]![j]!, in1[j]!, in1[i]!); M.face(hide2, in1[i]!, in1[j]!, mid); }
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; M.bar(Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0.05, Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0.24, 0.13, gold, 7, 0.08); } return M.build();
}
/** His arms: longer than the legs, a dark arm with a fist, and over it the case that can be struck off. */
const ARM = { a: 2.2, b: 2.5 };
function armParts() {
  const skin = srgb('#7a42ad'), pale = srgb('#9a62d2'), dark = srgb('#3a3346'), grey = srgb('#5b5464'), gold = srgb('#e0a63a'), U = new Mason(), F = new Mason(), C = new Mason();
  U.bar(-0.1, 0, 0, ARM.a, 0, 0, 0.26, dark, 8); U.block(ARM.a * 0.46, 0, 0, 1.3, 0.72, 0.72, 0.16, grey); U.bar(ARM.a, 0, -0.42, ARM.a, 0, 0.42, 0.32, gold, 10);
  F.bar(0, 0, 0, 1.7, 0, 0, 0.27, dark, 8); F.block(1.0, 0, 0, 0.7, 0.62, 0.62, 0.1, grey); F.block(2.2, 0, 0, 0.92, 0.96, 0.96, 0.26, dark); for (const y of [-0.26, 0, 0.26]) F.block(2.62, y, 0, 0.3, 0.22, 0.78, 0.07, grey);
  C.block(1.0, 0, 0, 1.35, 1.06, 1.06, 0.18, skin); C.block(1.62, 0, 0, 0.34, 1.26, 1.26, 0.14, pale); C.block(0.42, 0, 0, 0.2, 1.16, 1.16, 0.1, gold); return [U.build(), F.build(), C.build()] as const;
}
/** Cream with violet dots, and a patch. */
function shorts() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = '#f6e7cf'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#a45bd6'; for (let y = 0; y < 5; y++) for (let x = 0; x < 11; x++) { c.beginPath(); c.arc((x + (y % 2 ? 0.5 : 0)) * 46.5 + 12, y * 52 + 26, 13, 0, 7); c.fill(); }
  const map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace; map.wrapS = RepeatWrapping; map.anisotropy = 4;
  const g = new Group(), body = new Mesh(new SphereGeometry(1, 30, 18, 0, Math.PI * 2, 0, 2.05), new MeshStandardMaterial({ map, roughness: 0.85 })); body.rotation.x = -Math.PI / 2; body.scale.set(2.2, 1.95, 1.92); const band = new Mesh(new TorusGeometry(1, 0.07, 6, 30), new MeshStandardMaterial({ color: '#e58fb0', roughness: 0.8 })); band.position.z = 0.9; band.scale.set(1.97, 1.72, 1.6);
  for (const m of [body, band]) { m.castShadow = m === body; m.receiveShadow = true; g.add(m); } g.position.set(0, -0.12, -0.5); g.name = 'shorts'; return g;
}

interface Loose { o: Object3D; v: Vector3; w: Vector3; low: number; rest: number; size: number }
export class BeetleRig {
  readonly root = new Group(); /** what lies on the pavement */ readonly floor = new Group(); readonly head = new Vector3(); readonly hornR = new Vector3(); readonly hornL = new Vector3(); readonly back = new Vector3(); readonly mid = new Vector3(); readonly feet = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const;
  /** 0..1 he sees stars */ stars = 0; /** the ball: how fast it turns */ whirl = 0;
  private readonly m: Model; private readonly n: Record<string, Object3D>; private readonly figure = new Group(); private readonly x = { ...REST }; private readonly vel = Object.fromEntries(KEYS.map((k) => [k, 0])) as Record<Key, number>; private readonly legs: Leg[]; private readonly pivot: Vector3; private readonly mats: (Material & { emissive?: Color; emissiveIntensity?: number })[];
  private readonly piece = new Map<Piece, Object3D>(); private readonly pants = shorts(); private readonly loose: Loose[] = []; private fresh = true; private act: BeetleAct = 'idle'; private face = 0; private faceAt = 0; private spin = 0; private size = BIG; private phase = 0; private flash = 0; private wasHit = 9; private horns = 1; private off = 0; private vz = 0; private wz = 0;
  constructor(m: Model) {
    this.m = m; this.n = Object.fromEntries(m.names.map((k) => [k, m.part(k)])); const n = this.n; this.pivot = m.rest('body'); this.figure.add(m.root); this.root.add(this.figure);
    const plate = new Group(); plate.position.set(0, -1.12, 0.42); plate.rotation.x = 1.16; plate.scale.setScalar(1.12); n.body!.add(plate, this.pants);
    const mat = new Matrix4(), v4 = new Vector3(), basis0 = (along: Vector3, normal: Vector3) => new Quaternion().setFromRotationMatrix(mat.makeBasis(along, v4.crossVectors(normal, along), normal));
    this.legs = (['A', 'B', 'C'] as const).flatMap((row, r) => (['R', 'L'] as const).map((s, i): Leg => { const hip = m.rest(`thigh${row}_${s}`), knee = m.rest(`shin${row}_${s}`), toe = m.rest(`toe${row}_${s}`).clone().add(knee), u = knee.clone().sub(hip), l = toe.clone().sub(knee), d = toe.clone().sub(hip).normalize(), pole = u.clone().addScaledVector(d, -u.dot(d)).normalize(), nor = d.clone().cross(pole).normalize(); return { thigh: n[`thigh${row}_${s}`]!, shin: n[`shin${row}_${s}`]!, hip: hip.clone().sub(this.pivot), toe, a: u.length(), b: l.length(), pole, frameA: basis0(u.clone().normalize(), nor).invert(), frameB: basis0(l.clone().normalize(), nor).invert(), side: i ? -1 : 1, row, group: (r + i) % 2, at: toe.clone(), from: toe.clone(), step: 1 }; }));
    for (const l of this.legs) if (l.row === 'A') { l.a = ARM.a; l.b = ARM.b; l.frameA.identity(); l.frameB.identity(); }
    const [upper, fore, cover] = armParts(), paint = rimmed(material('paint'));
    for (const q of ['R', 'L'] as const) { const c = new Mesh(cover, paint); c.castShadow = c.receiveShadow = true; n[`shinA_${q}`]!.add(c); this.piece.set(`arm_${q}`, c); }
    { const c = new Mesh(belly(), paint); c.castShadow = c.receiveShadow = true; plate.add(c); this.piece.set('belly', c); }
    for (const p of PIECES) if (n[p]) { this.piece.set(p, n[p]!); }
    const keep = new Set<string>(PIECES), w = weld(m, new Set(['vein_R', 'vein_L', 'thighA_R', 'thighA_L', 'shinA_R', 'shinA_L', 'guard_R', 'guard_L']), new Set([...keep, '', 'shorts']), (['R', 'L'] as const).flatMap((q): [Object3D, BufferGeometry, Material][] => [[n[`thighA_${q}`]!, upper, material('paint')], [n[`shinA_${q}`]!, fore, material('paint')]]));
    m.root.traverse((o) => { const x = o as Mesh; if (x.isMesh && keep.has((o.userData.piece ? o.parent! : o).name) && (x.material as Material).name === 'paint') x.material = paint; }); this.mats = [paint, ...w.mats.filter((x) => 'emissive' in x)]; this.root.add(w.mesh);
  }
  static async make() { return new BeetleRig(await loadModel('beetle')); }
  reset() { this.fresh = true; this.stars = this.whirl = this.spin = this.face = this.faceAt = 0; this.horns = 1; this.flash = 0; this.wasHit = 9; this.off = -1; for (const l of this.loose) l.o.removeFromParent(); this.loose.length = 0; }
  onEvent(e: BeetleEvent, _v: BeetleView) {
    if (e.type === 'hit' || e.type === 'crack') { this.wasHit = 0; this.flash = 1; const s = Math.cos(e.degrees * Math.PI / 180) > 0 ? -1 : 1; this.vel.roll += 3.4 * s; this.vel.nod -= 5; this.vel.py -= 4; this.vel.pz -= e.type === 'crack' ? 3 : 6; if (e.type === 'hit') this.drop(e.pieces, true); }
    else if (e.type === 'shed') this.drop(e.pieces, false); else if (e.type === 'bonk') { this.wasHit = 0; this.flash = 1; this.vel.nod -= 9; this.vel.pitch -= 5; this.vel.pz -= 9; } else if (e.type === 'jam') { this.vel.pitch += 5; this.vel.py += 6; } else if (e.type === 'crash') { this.flash = 0.7; this.vel.py += 5; this.vel.roll += 3; }
    else if (e.type === 'gift') this.horns = 0;
  }
  /** Off they come: each flies in an arc to a place beside the arena where it lies in nobody's way. */
  private drop(list: readonly Piece[], hard: boolean) {
    this.root.updateMatrixWorld(true);
    for (const p of list) {
      const src = this.piece.get(p); if (!src || !src.visible) continue; const o = new Group(), mid = new Vector3(), side = p.endsWith('_L') ? -1 : p.endsWith('_R') ? 1 : Math.random() < 0.5 ? -1 : 1; let r = 0.2, count = 0;
      const add = (x: Mesh) => { x.geometry.computeBoundingBox(); const c = x.geometry.boundingBox!.getCenter(new Vector3()), h = x.geometry.boundingBox!.getSize(new Vector3()); r = Math.max(r, Math.min(h.x, h.y, h.z) * 0.5); mid.add(c); count++; const y = new Mesh(x.geometry, x.material); y.castShadow = y.receiveShadow = true; o.add(y); };
      if ((src as Mesh).isMesh) add(src as Mesh); for (const c of src.children) if (c.userData.piece && (c as Mesh).isMesh) add(c as Mesh); if (!count) continue; mid.divideScalar(count); for (const c of o.children) c.position.sub(mid);
      const at = src.localToWorld(mid.clone()), k = this.size; o.position.copy(at); src.getWorldQuaternion(o.quaternion); o.scale.setScalar(k); this.floor.add(o); this.hide(p, true);
      const tx = side * (2.7 + 2.6 * Math.random()), tz = Math.max(-11.2, Math.min(-1.2, at.z + (at.z < -8 ? 3 + 3 * Math.random() : (Math.random() - 0.62) * 4.5))), T = hard ? 0.8 : 0.6; this.loose.push({ o, v: new Vector3((tx - at.x) / T, (r * k - at.y + 0.5 * 15 * T * T) / T, (tz - at.z) / T), w: new Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, -side * (hard ? 11 : 5)), low: r * k * 0.9, rest: 0, size: k });
    }
  }
  private hide(p: Piece, on: boolean) { if (p === 'belly') this.pants.scale.setScalar(on ? 1 : 0.8); const o = this.piece.get(p); if (!o) return; if (o.children.some((c) => !c.userData.piece)) { if ((o as Mesh).isMesh) (o as Mesh).layers[on ? 'disableAll' : 'enable'](0); for (const c of o.children) if (c.userData.piece) c.visible = !on; o.userData.gone = on; } else o.visible = !on; }
  private fall(dt: number) {
    for (const l of this.loose) {
      if (l.rest > 2) continue; const { o, v, w } = l; v.y -= 15 * dt; o.position.addScaledVector(v, dt); _q.setFromAxisAngle(_1.copy(w).normalize(), w.length() * dt); o.quaternion.premultiply(_q);
      if (o.position.y < l.low) { o.position.y = l.low; if (v.y < -1.5) { v.y *= -0.36; v.x *= 0.5; v.z *= 0.5; w.multiplyScalar(0.5); } else { v.set(v.x * Math.exp(-9 * dt), 0, v.z * Math.exp(-9 * dt)); w.multiplyScalar(Math.exp(-14 * dt)); l.rest += dt; } }
      if (Math.abs(o.position.x) > 6.2) { o.position.x = Math.sign(o.position.x) * 6.2; v.x *= -0.4; }
    }
  }
  update(v: BeetleView, t: number, dt: number) {
    const b = v.beetle, first = this.fresh, { n, x, vel, m } = this, S = Math.sin, s = b.since, want: Pose = {}, lay = (p: Pose, k = 1) => { for (const q in p) { const y = q as Key; want[y] = (want[y] ?? REST[y]) + (p[y]! - (want[y] ?? REST[y])) * k; } }; let w = 13, z = 0.62, stars = 0, tremble = 0, spin = 0, face = 0, quickFace = 9, blink = true;
    if (first || b.off !== this.off && b.off < this.off || this.off < 0) { PIECES.forEach((p, i) => this.hide(p, i < b.off)); } this.off = b.off;
    if (b.act !== this.act) { this.act = b.act; this.faceAt = this.face; } this.wasHit += dt; this.flash *= Math.exp(-Math.max(dt, 0.006) * 14); const bare = b.off / PIECES.length, wild = v.round === 2;
    switch (b.act) {
      case 'startle': { const k = s / 0.75; lay(P.shock!); if (k > 1) lay(P.sit!, 0.7 * (1 - ease((s - 0.75) / 0.4))); if (k > 1.1) lay(P.proud!, ease((s - 0.85) / 0.4)); w = 20; z = 0.5; break; }
      case 'idle': {
        const hop = wild ? Math.abs(S(t * 11)) : v.round === 1 ? Math.abs(S(t * 8)) : 0.3 * Math.abs(S(t * 4)), p = S(t * (wild ? 11 : v.round ? 8 : 4));
        lay({ py: 0.55 + 0.35 * hop, roll: 0.07 * p, tilt: -0.08 * p, aRx: 3.0, aRy: 0.8 + 1.1 * p, aRz: 2.4 + 0.5 * p, aLx: -3.0, aLy: 0.8 - 1.1 * p, aLz: 2.4 - 0.5 * p, brow: 0.2, jaw: 0.2 + 0.2 * hop, lookY: 0.08 * S(t * 1.3), wing: 0.06 + 0.1 * hop, trot: wild ? 0.6 : 0 });
        if (v.scene === 'intro' && v.round === 0) lay({ aRx: 0.9 + 0.5 * Math.max(0, S(t * 13)), aRy: 0.1, aRz: 2.7, aLx: -0.9 - 0.5 * Math.max(0, -S(t * 13)), aLy: 0.1, aLz: 2.7, pitch: -1.05, nod: 0.72, jaw: 0.8, low: 0.3 }); // beats his chest
        if (v.scene === 'intro' && v.round === 1) { lay({ py: 0.1 + 0.9 * Math.abs(S(t * 12)), aRy: 3.2 * S(t * 12), aLy: -3.2 * S(t * 12), jaw: 0.9, lid: 0.6, angry: 0.6, brow: 0.4, nod: 0.7 + 0.2 * S(t * 24) }); w = 24; }
        break;
      }
      case 'warn': case 'strike':
        if (b.ask === 'low' || b.ask === 'high') {
          lay(b.ask === 'low' ? P.low! : P.high!); const L = b.left < 8 ? b.left : -s, wind = ease(s / 0.35), swing = L < 0.2 ? clamp01((0.2 - L) / 0.4) : 0; tremble = b.act === 'warn' ? 0.6 * clamp01(1 - L / 0.7) : 0;
          face = b.from * (1.12 + 0.2 * clamp01(1 - (L - 0.2) / 0.35) * (L > 0.2 ? 1 : 0)) * wind; quickFace = 14; if (swing > 0) { face = b.from * (1.3 - 2.5 * swing); quickFace = 60; if (b.ask === 'high' && b.last && swing >= 1) face = b.from * (-1.2 - 9 * Math.max(0, -L - 0.2)); w = 20; lay({ roll: -0.25 * b.from * bump(swing), jaw: 0.9, wing: 0.5 }); } else if (b.act === 'warn') lay({ roll: 0.12 * b.from * wind });
          if (b.act === 'warn' && s < 0.4) lay({ trot: 0.8 });
        } else if (b.ask === 'stone') {
          if (b.act === 'strike') { lay(P.hurl!); w = 24; if (s > 0.4) lay({ ...P.proud, lookX: -0.1 }, ease((s - 0.4) / 0.3)); } else if (v.stone.act !== 'held') { lay(P.dig!); tremble = 1; w = 18; } else { const k = v.stone.k; lay(P.dig!); lay(P.heave!, ease(k)); lay({ pitch: -1.3, aRz: 0.1, aLz: 0.1, py: 0.3 }, clamp01(1 - (b.left - 0.75) / 0.35)); tremble = 0.5; w = 17; }
        } else { lay(P.bull!); const d = S(t * 17); lay({ aRz: 1.9 + 1.3 * d, aRy: -1.2 + 0.7 * Math.max(0, d), up: 0.75, nod: 0.02 + 0.05 * S(t * 34), roll: 0.05 * d }); lay({ pz: -1.5, py: -0.95, trot: 0 }, clamp01(1 - (b.left - RUN.go) / 0.35)); tremble = 0.35 + (b.final ? 0.7 : 0); }
        break;
      case 'charge': case 'away': lay(P.run!); w = 20; lay({ roll: -0.2 * b.past * clamp01(Math.abs(b.x) * 2) }); face = b.past * 0.35 * clamp01(Math.abs(b.x)); if (b.act === 'away') lay({ ...P.shock, trot: 1, kick: 0, py: -0.1, pitch: -0.1 }, clamp01(s / 0.2)); break;
      case 'fly': lay(P.ball!); w = 26; spin = s * 15 + 1; face = 0; blink = false; break;
      case 'gate': { const j = Math.abs(S(t * 9)), q = S(t * 9); lay({ ...P.run, trot: 0, kick: 1, py: 0.05 + 0.16 * j, pz: 0.25 - 0.35 * j, pitch: 0.12 + 0.12 * q, nod: 1.2, roll: 0.13 * S(t * 11), yaw: 0.12 * S(t * 7), wing: 0.12 + 0.12 * j, up: 1, aRx: 2.6, aRy: 0.8 + 0.4 * q, aRz: 2.7, aLx: -2.6, aLy: 0.8 - 0.4 * q, aLz: 2.7 }); face = Math.PI; quickFace = 60; w = 19; z = 0.5; stars = 0.4; break; }
      case 'jam': { const j = S(t * 12), up = Math.max(0, j); lay(P.low!); lay({ nod: -0.2, hornX: 1.15, py: -0.25 + 0.55 * up, pz: -0.35 * up, pitch: 0.42 + 0.14 * up, roll: 0.1 * S(t * 8), lid: 0.05, angry: -0.05, brow: -0.4, browUp: 0.25, jaw: 0.8, wing: 0.35 + 0.3 * up, aRz: 2.4, aLz: 2.4, lookX: -0.4, lookY: 0.4 * S(t * 5) }); face = -b.from * 0.28; quickFace = 14; w = 19; z = 0.5; break; }
      case 'dizzy': { const c = t * 4; lay(P.sit!); lay({ roll: 0.2 * S(c), px: 0.3 * S(c), tilt: 0.3 * S(c - 0.8), nod: 0.62 + 0.12 * Math.cos(c), aRy: -0.9 + 0.3 * S(c), aLy: -0.9 - 0.3 * S(c) }); face = 0; quickFace = 7; stars = 1; w = 15; z = 0.5; blink = false; break; }
      case 'reel': lay(P.shock!); lay({ kick: 0.4, py: 0.3, pitch: -1.35, roll: 0.2 * S(t * 14) }); stars = 0.6; w = 18; break;
      case 'ouch': { const k = clamp01(s / 0.55); lay(P.shock!); if (k < 1) spin = -Math.PI * 2 * ease(k); else lay({ ...P.sit, kick: 0 }, 1 - ease((s - 0.6) / 0.3)); face = this.faceAt * (1 - ease(k * 1.6)); quickFace = 99; w = 18; break; }
      case 'free': { const k = clamp01(s / 0.42); lay(P.shock!); lay({ kick: 0.3, browUp: 0.1 }); if (k >= 1) lay({ ...P.idle, kick: 0, tilt: 0.3 * S(t * 26), lid: 0.7 }); face = this.faceAt * (1 - ease(k * 1.4)); quickFace = 99; w = 18; break; }
      case 'laugh': lay(P.laugh!); lay({ py: 0.6 + 0.3 * Math.abs(S(t * 9)), jaw: 0.65 + 0.35 * S(t * 18), nod: 0.72 + 0.1 * S(t * 18), roll: 0.08 * S(t * 4.5) }); face = this.faceAt * (1 - ease(s * 3)); quickFace = 99; w = 20; break;
      case 'lie': { lay(P.flat!); lay({ lookY: 0.2 * S(t * 3), roll: 0.03 * S(t * 5) }); if (this.wasHit < 0.4) { const k = bump(this.wasHit / 0.4); lay({ py: -1.12 + 1.5 * k, kick: k, lid: 0, eye: 1 + 0.25 * k, jaw: 1, wing: 0.2 + 0.7 * k, hornR: 0.5 + 0.3 * k, hornL: 0.5 + 0.3 * k }); w = 26; } stars = 1; blink = false; break; }
      case 'friend': { lay(P.proud!); const g = v.state === 'won' ? v.hero.since : 0; lay({ aRy: 3.8 + 0.8 * S(t * 7), aRx: 3.6, aRz: 1.4, roll: 0.08 * S(t * 4), nod: 0.8 + 0.06 * S(t * 7), turn: 0.35, jaw: 0.5, py: 0.8 + 0.2 * Math.abs(S(t * 5)) }); if (this.horns === 0 && g < 0.9) lay({ aRx: 1.3, aRy: 2.4, aRz: 2.2, aLx: -1.3, aLy: 2.4, aLz: 2.2, browUp: 0.34, lid: 0, jaw: 0.9 }); face = 0.25; w = 15; break; }
    }
    if (blink && t % 3.7 < 0.11) want.lid = 1.2; if (bare > 0.6 && b.act !== 'dizzy' && b.act !== 'lie') lay({ browUp: (want.browUp ?? 0) + 0.06 });
    // ── springs
    const steps = Math.max(1, Math.ceil(dt / 0.008)), h = dt / steps, own = w * (1 + 0.22 * bare);
    for (const k of KEYS) { const to = want[k] ?? REST[k]; if (first) { x[k] = to; vel[k] = 0; continue; } const W = k === 'lid' ? 38 : k === 'up' || k === 'tuck' ? 22 : own; for (let i = 0; i < steps; i++) { vel[k] += ((to - x[k]) * W * W - 2 * (k === 'up' || k === 'tuck' || k === 'trot' ? 1 : z) * W * vel[k]) * h; x[k] += vel[k] * h; } }
    this.stars = damp(this.stars, stars, stars > this.stars ? 12 : 4, dt); this.size = first ? BIG + (SMALL - BIG) * bare : damp(this.size, BIG + (SMALL - BIG) * bare, 5, dt); this.face = first ? face : damp(this.face, face, quickFace, dt); this.spin = spin; tremble *= 0.045;
    // ── the whole figure
    const k0 = this.size, jx = tremble * S(t * 53), go = first || dt <= 0 ? 0 : (b.z - this.wz) / dt; this.wz = b.z; this.vz = damp(this.vz, Math.abs(go) > 60 ? 0 : go, 14, dt); this.root.position.set(b.x, b.y, b.z); this.figure.position.set(0, MID * k0, 0); this.figure.rotation.set(spin, this.face, 0, 'YXZ'); m.root.scale.setScalar(k0); m.root.position.set(0, -MID * k0, 0);
    const base = this.pivot; n.body!.position.set(base.x + x.px + jx, Math.max(0.75, base.y + x.py), base.z + x.pz); n.body!.rotation.set(x.pitch, x.yaw, x.roll, 'YXZ'); n.head!.rotation.set(x.nod + jx, x.turn, x.tilt, 'YXZ'); n.horn_R!.rotation.set(x.hornX, 0, -x.hornR); n.horn_L!.rotation.set(x.hornX, 0, x.hornL);
    const hs = this.horns ? 1 : 0.42; for (const o of [n.horn_R!, n.horn_L!]) o.scale.setScalar(damp(o.scale.x, v.state === 'won' && !this.horns && v.hero.since < 0.55 ? 0.02 : hs, 14, dt || 1)); const open = Math.max(-0.02, x.wing) + (x.wing > 0.6 ? 0.1 * S(t * 70) : 0); n.wing_R!.rotation.set(0.25 * open, 0.55 * open, 0.62 * open); n.wing_L!.rotation.set(0.25 * open, -0.55 * open, -0.62 * open);
    n.jaw!.rotation.x = 0.3 * Math.max(0, x.jaw); n.jaw!.position.copy(m.rest('jaw')).y += 0.3 - 0.44 * clamp01(x.jaw); const dizzy = this.stars > 0.6 ? this.stars : 0;
    for (const [side, q] of [[1, 'R'], [-1, 'L']] as const) { const a = t * 7 * side + (side > 0 ? 0 : 1.2); n[`eye_${q}`]!.rotation.set(x.lookX * (1 - dizzy) + 0.4 * S(a) * dizzy, x.lookY * (1 - dizzy) + 0.4 * Math.cos(a) * dizzy, 0); n[`eye_${q}`]!.scale.setScalar(x.eye); n[`lid_${q}`]!.rotation.set(Math.max(0, x.lid), 0, side * x.angry); n[`lid_${q}`]!.scale.setScalar(x.eye); n[`low_${q}`]!.rotation.set(-0.4 * clamp01(x.low), 0, 0); n[`low_${q}`]!.scale.setScalar(x.eye); n[`brow_${q}`]!.rotation.z = side * x.brow; n[`brow_${q}`]!.position.copy(m.rest(`brow_${q}`)).y += x.browUp; }
    // ── legs: four stand or run, two are arms
    this.phase += dt * (9 + Math.min(14, Math.abs(this.vz) * 1.4)); let moving = -1; for (const l of this.legs) if (l.step < 1) moving = l.group; const trot = clamp01(x.trot + clamp01(Math.abs(this.vz) / 5 - 0.2) * (b.y < 0.1 ? 1 : 0)), air = b.y > 0.15 || x.kick > 0.3 || x.tuck > 0.3;
    for (const l of this.legs) {
      const to = _1; let quick = 0; const arm = l.row === 'A', R = l.side > 0;
      if (arm && x.up > 0.05) { to.set(R ? x.aRx : x.aLx, R ? x.aRy : x.aLy, R ? x.aRz : x.aLz).add(n.body!.position); if (x.up < 1) to.y += (SOLE - to.y) * (1 - x.up); to.y = air ? to.y : Math.max(SOLE, to.y); quick = 40; }
      else if (air) { const a = this.phase * 1.1 + l.group * 3 + l.side; to.copy(l.hip).add(n.body!.position); if (x.tuck > 0.3) to.add(_2.set(l.side * 1.3, -0.9, l.row === 'B' ? 0.9 : -0.6)); else to.add(_2.set(l.side * (2.1 + 0.3 * S(a)), -1.5 + 0.7 * S(a), (l.row === 'C' ? -1 : 0.3) + 0.8 * Math.cos(a))); quick = 26; }
      else {
        to.set((arm ? (R ? x.aRx : x.aLx) : l.toe.x * 0.95 * x.feet) + x.px * 0.8, SOLE, arm ? (R ? x.aRz : x.aLz) + 0.4 : l.toe.z + (l.row === 'B' ? 0.6 : 0.25) + x.pz * 0.5);
        if (trot > 0.05) { const a = this.phase + (l.group ? Math.PI : 0) + (arm ? 0.8 : 0); to.z += 0.95 * trot * Math.cos(a) * (this.vz < -0.5 ? -1 : 1); to.y += 0.85 * trot * Math.max(0, S(a)); quick = 40; }
      }
      if (first) l.at.copy(to); else if (quick) { l.at.lerp(to, 1 - Math.exp(-quick * dt)); l.step = 1; l.from.copy(l.at); }
      else { if (l.step >= 1 && (moving < 0 || moving === l.group) && (l.at.distanceTo(to) > 0.2 || l.at.y > SOLE + 0.02)) { l.step = 0; l.from.copy(l.at); moving = l.group; } if (l.step < 1) { l.step = Math.min(1, l.step + dt / 0.12); l.at.lerpVectors(l.from, to, ease(l.step)); l.at.y = l.from.y * (1 - l.step) + SOLE * l.step + 0.4 * bump(l.step); } }
      this.solve(l, arm && x.up > 0.3);
    }
    this.root.updateMatrixWorld(true); this.fresh = false; this.legs.slice(2).forEach((l, i) => m.root.localToWorld(this.feet[i]!.copy(l.at)));
    n.eye_R!.getWorldPosition(this.head).add(n.eye_L!.getWorldPosition(_1)).multiplyScalar(0.5); n.horntip_R!.getWorldPosition(this.hornR); n.horntip_L!.getWorldPosition(this.hornL); n.body!.localToWorld(this.back.set(0, 1.2, -2.2)); n.body!.localToWorld(this.mid.set(0, 0.4, 0)); this.whirl = b.act === 'fly' ? 1 : 0; this.fall(dt);
    for (const p of this.mats) if (p.emissive) { p.emissive.set('#ffd9b0'); p.emissiveIntensity = 0.035 * this.flash; }
  }
  /** Two-bone leg from the moving hip to the toe, the knee kept on its own side. */
  private solve(l: Leg, arm: boolean) {
    const body = this.n.body!, hip = _2.copy(l.hip).applyQuaternion(body.quaternion).add(body.position), d = _3.copy(l.at).sub(hip), len = Math.min(d.length(), (l.a + l.b) * 0.995); if (d.length() > len) l.at.copy(hip).addScaledVector(d, len / d.length()); d.normalize();
    const pole = _4.copy(l.pole); if (l.row === 'A') pole.set(l.side * 1.2, arm ? -0.35 : 0.9, -0.5); pole.addScaledVector(d, -pole.dot(d)).normalize(); if (!Number.isFinite(pole.x)) pole.set(l.side, 0, 0);
    const along = Math.max(-l.a, Math.min(l.a, (l.a * l.a + len * len - l.b * l.b) / (2 * len))), side = Math.sqrt(Math.max(0, l.a * l.a - along * along)), knee = l.shin.position.copy(hip).addScaledVector(d, along).addScaledVector(pole, side), nor = _5.crossVectors(d, pole).normalize();
    l.thigh.position.copy(hip); l.thigh.quaternion.copy(basis(_6.copy(knee).sub(hip).normalize(), nor)).multiply(l.frameA); l.shin.quaternion.copy(basis(_6.copy(l.at).sub(knee).normalize(), nor)).multiply(l.frameB);
  }
  /** What the blade should reach. */
  target(v: BeetleView, out: Vector3) { const a = v.beetle.act; if (a === 'gate') return out.set(0, 1.45, PLACE.stuck + 1.05); if (a === 'lie') return out.copy(this.head).setY(1.0); return out.copy(this.head).lerp(this.mid, 0.35).setX(v.beetle.x + (this.head.x - v.beetle.x) * 0.5); }
  /** Where he holds the stone. */
  hands(out: Vector3) { this.legs[0]!.shin.localToWorld(out.set(ARM.b, 0, 0)); this.legs[1]!.shin.localToWorld(_1.set(ARM.b, 0, 0)); return out.add(_1).multiplyScalar(0.5); }
}
const _1 = new Vector3(), _2 = new Vector3(), _3 = new Vector3(), _4 = new Vector3(), _5 = new Vector3(), _6 = new Vector3(), _7 = new Vector3(), _m = new Matrix4(), _q = new Quaternion(), _q0 = new Quaternion();
const basis = (along: Vector3, normal: Vector3) => _q0.setFromRotationMatrix(_m.makeBasis(along, _7.crossVectors(normal, along), normal));
