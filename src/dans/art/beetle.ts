/**
 * The stubborn beetle as a dancer (model beetle.glb; the springs and the planted feet come from src/joc/art/beetle.ts). He stands up on his four hind legs, the front ones are arms, and on his chest he wears his drum.
 *   every move is one big pose, HIT exactly on its beat: half a beat before he winds up the other way, a fifth before he goes, half a beat after he lets go
 *   between the moves he rocks to the drum; in STAI he lies low and glares; when he gets tangled every slip is a small scene of its own (`flub`), and the last one a great fall on his back, six legs in the air
 * All numbers of a pose hang on springs, so nothing ever jumps. The whole model is welded to a few skinned meshes: five draw calls.
 */
import { Bone, BufferAttribute, BufferGeometry, Color, Euler, Group, Matrix4, Mesh, Quaternion, Skeleton, SkinnedMesh, Vector3, type Material, type Object3D } from 'three';
import { bump, clamp01, damp, ease, loadModel, material, srgb, type Model } from '../../comun/load.ts';
import type { Act, DanceEvent, DanceView, Flub, Move } from '../types.ts';
import { Mason, rimmed } from './look.ts';

const SCALE = 0.74, SOLE = 0.09;
/** arms: aR/aL from the middle of his body, the world's axes; up = share in which the arms leave the floor; flip 1 = on his back; twirl = a turn about himself. */
const REST = {
  px: 0, py: 1.05, pz: -0.2, pitch: -1.12, yaw: 0, roll: 0, nod: 0.98, turn: 0, tilt: 0, hornR: 0, hornL: 0, hornX: 0, wing: 0.06, lid: 0.34, angry: 0.3, low: 0, brow: 0, browUp: 0, lookX: 0.12, lookY: 0, cross: 0, eye: 1, jaw: 0.05,
  aRx: 3.7, aRy: 0.9, aRz: 1.9, aLx: -3.7, aLy: 0.9, aLz: 1.9, up: 1, flip: 0, twirl: 0, feet: 1, drag: 0,
};
type Key = keyof typeof REST; type Pose = Partial<typeof REST>; const KEYS = Object.keys(REST) as Key[];
/** The seven poses, as they stand on their beat. Left and right are sides of the screen. */
const SIDE = (s: 1 | -1): Pose => ({ px: 2.3 * s, py: 0.75, roll: -0.66 * s, yaw: 0.22 * s, tilt: 0.12 * s, turn: 0.4 * s, aRx: s > 0 ? 7 : 3.1, aRy: s > 0 ? 1.9 : 5, aRz: s > 0 ? 2.4 : 1.0, aLx: s > 0 ? -3.1 : -7, aLy: s > 0 ? 5 : 1.9, aLz: s > 0 ? 1.0 : 2.4, hornR: 0.15, hornL: 0.15, jaw: 0.35, lookY: 0.3 * s });
const HIT: Record<Move, Pose> = {
  left: SIDE(-1), right: SIDE(1),
  jump: { py: 3.7, pitch: -0.95, nod: 0.7, aRx: 6.4, aRy: 1.9, aRz: 0.8, aLx: -6.4, aLy: 1.9, aLz: 0.8, wing: 1, hornR: 0.5, hornL: 0.5, lid: 0.05, angry: 0, browUp: 0.25, jaw: 0.9, feet: 1.2 },
  duck: { py: -1.12, pz: 0.5, pitch: 0.06, nod: 0.12, aRx: 6.2, aRy: -0.75, aRz: 1.8, aLx: -6.2, aLy: -0.75, aLz: 1.8, hornR: 0.6, hornL: 0.6, wing: 0, lid: 0.5, brow: 0.12, lookX: -0.2, feet: 1.2 },
  shield: { py: 1.35, pz: 0.3, pitch: -0.95, nod: 0.95, aRx: -2.7, aRy: 2.4, aRz: 2.9, aLx: 2.7, aLy: 2.4, aLz: 3.3, hornR: -0.62, hornL: -0.62, hornX: 0.25, lid: 0.5, angry: 0.5, brow: 0.2, wing: 0, feet: 0.85 },
  raise: { py: 2.35, pitch: -1.5, nod: 1.0, aRx: 1.3, aRy: 7, aRz: 0.6, aLx: -1.3, aLy: 7, aLz: 0.6, hornR: -0.36, hornL: -0.36, hornX: -0.3, wing: 0, browUp: 0.25, lid: 0.1, angry: 0, jaw: 0.6, feet: 0.5, lookX: -0.35 },
  slash: { py: 0.7, pitch: -1.2, nod: 1.05, aRx: 0.6, aRy: 0.1, aRz: 2.7, aLx: -5.2, aLy: 4.4, aLz: 0.9, roll: 0.3, tilt: -0.12, jaw: 0.75, lookX: 0.35, hornR: 0.16, hornL: 0.16, wing: 0.2 },
};
/** Before it: the other way. */
const WIND: Record<Move, Pose> = {
  left: { px: 0.8, py: 0.8, roll: 0.26, tilt: -0.12, aRx: 4.6, aRy: 1.6, aLx: -2.4, aLy: 2.6 }, right: { px: -0.8, py: 0.8, roll: -0.26, tilt: 0.12, aLx: -4.6, aLy: 1.6, aRx: 2.4, aRy: 2.6 },
  jump: { py: -0.7, pitch: -0.6, nod: 0.6, aRx: 4.6, aRy: -0.8, aLx: -4.6, aLy: -0.8, wing: 0.3, lid: 0.55 }, duck: { py: 1.6, pitch: -1.25, aRx: 4, aRy: 3.8, aLx: -4, aLy: 3.8, browUp: 0.15 },
  shield: { aRx: 6, aRy: 2.2, aRz: 1.6, aLx: -6, aLy: 2.2, aLz: 1.6, hornR: 0.5, hornL: 0.5 }, raise: { py: 0.1, aRx: 3, aRy: -1, aRz: 2.4, aLx: -3, aLy: -1, aLz: 2.4, hornX: 0.25, nod: 1.2 },
  slash: { pitch: -1.1, aRx: 4.6, aRy: 5.4, aRz: 0.9, aLx: -4.6, aLy: 1.6, aLz: 1.3, roll: -0.2, tilt: 0.12, lookX: -0.1 },
};
const STILL: Pose = { px: 0, py: 0.05, pz: 2.6, pitch: 0.1, nod: 0.06, turn: 0, aRx: 4.0, aRy: -2.0, aRz: 2.2, aLx: -4.0, aLy: -2.0, aLz: 2.2, up: 0, hornR: 0.2, hornL: 0.2, hornX: 0.1, lid: 0.42, angry: 0.52, brow: 0.32, browUp: -0.08, eye: 1.16, lookX: 0.12, jaw: 0, wing: 0 };
const UP = new Vector3(0, 1, 0);
interface Leg { thigh: Object3D; shin: Object3D; hip: Vector3; toe: Vector3; a: number; b: number; pole: Vector3; frameA: Quaternion; frameB: Quaternion; side: number; row: 'A' | 'B' | 'C'; group: number; at: Vector3; from: Vector3; step: number }

/** One skinned mesh per material: every vertex stays with the node it came from. */
function weld(m: Model, skip: ReadonlySet<string>, extra: [Object3D, BufferGeometry, Material][]) {
  const lots = new Map<string, { mat: Material; list: [BufferGeometry, number][] }>(), bones: Object3D[] = []; m.root.traverse((o) => { const mesh = o as Mesh; if (!mesh.isMesh) return; const owner = o.userData.piece ? o.parent! : o; mesh.visible = false; if (skip.has(owner.name)) return; let i = bones.indexOf(o); if (i < 0) i = bones.push(o) - 1; const mat = mesh.material as Material, l = lots.get(mat.name) ?? { mat, list: [] }; l.list.push([mesh.geometry, i]); lots.set(mat.name, l); });
  for (const [o, g, mat] of extra) { const l = lots.get(mat.name) ?? { mat, list: [] }; l.list.push([g, bones.push(o) - 1]); lots.set(mat.name, l); }
  const out = new Group(), all = bones as Bone[], skeleton = new Skeleton(all, all.map(() => new Matrix4())), one = new Matrix4(); let paint: Material | null = null;
  for (const [name, { mat, list }] of lots) {
    const P: number[] = [], Q: number[] = [], C: number[] = [], J: number[] = [], W: number[] = [], X: number[] = []; for (const [g, b] of list) { const { position: p, normal: h, color: c } = g.attributes, o = P.length / 3; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); Q.push(h.getX(i), h.getY(i), h.getZ(i)); C.push(c.getX(i), c.getY(i), c.getZ(i)); J.push(b, 0, 0, 0); W.push(1, 0, 0, 0); } if (g.index) for (let i = 0; i < g.index.count; i++) X.push(g.index.getX(i) + o); else for (let i = 0; i < p.count; i++) X.push(i + o); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(Q), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(J), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(W), 4)); g.setIndex(X);
    const own = name === 'glow' || name === 'gloss' ? mat.clone() : rimmed(mat); if (name === 'paint') paint = own; const s = new SkinnedMesh(g, own); s.frustumCulled = false; s.castShadow = name === 'paint'; s.receiveShadow = name !== 'glow'; s.bind(skeleton, one); out.add(s);
  }
  return { mesh: out, paint: paint! };
}
/** The drum: a round skin of violet plates in a golden ring with four studs, on his chest. */
function drumSkin() {
  const M = new Mason(), hide = srgb('#a767e0'), hide2 = srgb('#8a4cc6'), gold = srgb('#e0a63a'), dark = srgb('#3a2748'), N = 20, ring = (r: number, z: number) => Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2; return new Vector3(Math.cos(a) * r, Math.sin(a) * r, z); }), R = [ring(1.2, -0.35), ring(1.2, 0.02), ring(1.12, 0.12), ring(1.0, 0.1), ring(0.98, 0.04)];
  for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) { const j = (i + 1) % N; M.face(k ? gold : dark, R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]); } const mid = new Vector3(0, 0, 0.17), in1 = ring(0.52, 0.14); for (let i = 0; i < N; i++) { const j = (i + 1) % N; M.face(i % 5 ? hide2 : dark, R[4][i], R[4][j], in1[j], in1[i]); M.face(hide, in1[i], in1[j], mid); }
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; M.bar(Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0.05, Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0.24, 0.13, gold, 7, 0.08); } return M.build();
}

/** His arms are his own, longer and lighter than the legs, so that a pose is read from afar: broad plates along +x, golden joints, a fist. */
const ARM = { a: 2.35, b: 2.75 };
function armParts() {
  const skin = srgb('#9350dc'), pale = srgb('#ab6cec'), dark = srgb('#3a2748'), gold = srgb('#e0a63a'), U = new Mason(), F = new Mason();
  U.bar(-0.1, 0, 0, ARM.a, 0, 0, 0.24, dark, 8); U.block(ARM.a * 0.46, 0, 0, 1.45, 0.86, 0.86, 0.16, skin); U.block(ARM.a * 0.46, 0, 0, 0.3, 0.95, 0.95, 0.12, pale); U.bar(ARM.a, 0, -0.46, ARM.a, 0, 0.46, 0.33, gold, 10);
  F.bar(0, 0, 0, 0.6, 0, 0, 0.24, dark, 8); F.block(1.2, 0, 0, 1.5, 1.0, 1.0, 0.18, skin); F.block(1.78, 0, 0, 0.36, 1.18, 1.18, 0.14, pale); F.block(2.42, 0, 0, 0.95, 0.98, 0.98, 0.26, pale); return [U.build(), F.build()] as const;
}

/** Out cold: a white eye with a cross on it, laid over his own. */
function crossEye(m: Model) {
  const M = new Mason(), white = srgb('#fff6e6'), dark = srgb('#2a1c33'); let r = 0; m.part('eye_R').traverse((o) => { const g = (o as Mesh).geometry; if (g) { g.computeBoundingBox(); r = Math.max(r, g.boundingBox!.max.z); } }); const N = 12, dome = (k: number) => (j: number) => { const a = j / N * Math.PI * 2, q = k * 0.62; return new Vector3(Math.cos(a) * Math.sin(q) * r * 1.05, Math.sin(a) * Math.sin(q) * r * 1.05, Math.cos(q) * r * 1.05); };
  for (let k = 0; k < 2; k++) for (let j = 0; j < N; j++) { const a = dome(k), b = dome(k + 1); if (k) M.face(white, a(j), b(j), b(j + 1), a(j + 1)); else M.face(white, a(0), b(j), b(j + 1)); } const c = r * 0.42; for (const s of [-1, 1]) M.bar(-c, -c * s, r * 1.0, c, c * s, r * 1.0, r * 0.15, dark, 6); return M.build();
}

export class DancerBeetle {
  readonly root = new Group(); readonly drum = new Vector3(); readonly drumDir = new Vector3(0, 0, 1); readonly head = new Vector3(); readonly eyeR = new Vector3(); readonly eyeL = new Vector3(); readonly look = new Vector3(0, 0, 1); readonly hands = [new Vector3(), new Vector3()] as const;
  /** 0..1 his headlights; 0..1 he sees stars. */ glare = 0; stars = 0; /** height of the hop */ hop = 0; /** 0..1: his feet are dragged over the stone */ scrape = 0; readonly feet = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const; private speed = 0; private wasZ = 0;
  private readonly m: Model; private readonly n: Record<string, Object3D>; private readonly x = { ...REST }; private readonly vel = Object.fromEntries(KEYS.map((k) => [k, 0])) as Record<Key, number>; private readonly legs: Leg[]; private readonly pivot: Vector3; private readonly plate: Object3D; private readonly paint: Material & { emissive?: Color; emissiveIntensity?: number };
  private readonly cross = [new Group(), new Group()]; private fresh = true; private stance = 0; private flub: Flub | null = null; private flubAt = -99; private flubSide = 1; private drumK = 0; private laugh = 0; private gone = 0; private sneezeAt = -99; private smug = -99;
  constructor(m: Model) {
    this.m = m; this.n = Object.fromEntries(m.names.map((k) => [k, m.part(k)])); const n = this.n; this.pivot = m.rest('body'); m.root.scale.setScalar(SCALE); this.plate = new Group(); this.plate.position.set(0, -1.12, 0.42); this.plate.rotation.x = 1.16; this.plate.scale.setScalar(1.12); n.body.add(this.plate);
    const mat = new Matrix4(), v4 = new Vector3(), basis = (along: Vector3, normal: Vector3) => new Quaternion().setFromRotationMatrix(mat.makeBasis(along, v4.crossVectors(normal, along), normal));
    this.legs = (['A', 'B', 'C'] as const).flatMap((row, r) => (['R', 'L'] as const).map((s, i): Leg => { const hip = m.rest(`thigh${row}_${s}`), knee = m.rest(`shin${row}_${s}`), toe = m.rest(`toe${row}_${s}`).clone().add(knee), u = knee.clone().sub(hip), l = toe.clone().sub(knee), d = toe.clone().sub(hip).normalize(), pole = u.clone().addScaledVector(d, -u.dot(d)).normalize(), nor = d.clone().cross(pole).normalize(); return { thigh: n[`thigh${row}_${s}`], shin: n[`shin${row}_${s}`], hip: hip.clone().sub(this.pivot), toe, a: u.length(), b: l.length(), pole, frameA: basis(u.clone().normalize(), nor).invert(), frameB: basis(l.clone().normalize(), nor).invert(), side: i ? -1 : 1, row, group: (r + i) % 2, at: toe.clone(), from: toe.clone(), step: 1 }; }));
    for (const l of this.legs) if (l.row === 'A') { l.a = ARM.a; l.b = ARM.b; l.frameA.identity(); l.frameB.identity(); } const [upper, fore] = armParts();
    const x = crossEye(m); for (const [i, k] of (['eye_R', 'eye_L'] as const).entries()) n[k].add(this.cross[i]);
    const w = weld(m, new Set(['vein_R', 'vein_L', 'thighA_R', 'thighA_L', 'shinA_R', 'shinA_L', 'guard_R', 'guard_L']), [[this.plate, drumSkin(), material('paint')], ...(['R', 'L'] as const).flatMap((q): [Object3D, BufferGeometry, Material][] => [[n[`thighA_${q}`], upper, material('paint')], [n[`shinA_${q}`], fore, material('paint')]]), ...this.cross.map((c): [Object3D, BufferGeometry, Material] => [c, x, material('paint')])]); this.paint = w.paint; this.root.add(m.root, w.mesh);
  }
  reset() { this.fresh = true; this.flub = null; this.laugh = this.scrape = this.speed = this.gone = this.drumK = this.glare = this.stars = 0; this.sneezeAt = this.smug = -99; }
  onEvent(e: DanceEvent, v: DanceView) {
    switch (e.type) {
      case 'act': if (e.flub) { this.flub = e.flub; this.flubAt = v.beat; this.flubSide = e.move === 'left' ? -1 : 1; } if (e.did === 'slash' && !e.flub) this.drumK = 1; break;
      case 'poc': this.drumK = e.big ? 1.6 : 1.1; this.vel.pz -= e.big ? 9 : 3; if (!v.beetle.down) this.vel.pitch -= 1.6; this.vel.nod -= 2; break;
      case 'push': if (e.by === 'hero') { this.vel.pz -= 5; } else this.vel.pz += 2.5; break;
      case 'copied': this.smug = v.beat; break; case 'sneeze': this.sneezeAt = v.beat; break; case 'lost': this.laugh = 1; break; case 'seg': this.flub = e.kind === 'copy' || e.kind === 'belly' ? this.flub : null; break;
    }
  }
  /** z of the picture; t = its clock. */
  update(v: DanceView, z: number, t: number, dt: number, resting: boolean) {
    const first0 = this.fresh, { n, x, vel, m } = this, S = Math.sin, b = v.beat, s = v.seg, want: Pose = {}, lay = (p: Pose, k = 1) => { for (const q in p) { const y = q as Key; want[y] = (want[y] ?? REST[y]) + (p[y]! - (want[y] ?? REST[y])) * k; } }; let w = 13, zz = 0.62, loose = 0, kick = 0, shake = 0, glare = 0, stars = 0;
    // ── he rocks: down on the beat, a hip to each side, the arms go round
    const ph = b % 2, on = Math.exp(-(b % 1) * 5), sw = S(b * Math.PI + 0.35);
    lay({ py: 1.05 - 0.26 * on + 0.1 * S(b * 2 * Math.PI), roll: 0.085 * sw, px: -0.22 * sw, tilt: -0.1 * sw, nod: 0.98 + 0.1 * on, aRx: 4.1 + 0.2 * sw, aLx: -4.1 + 0.2 * sw, aRy: 0.9 + 1.5 * Math.max(0, sw), aLy: 0.9 + 1.5 * Math.max(0, -sw), aRz: 1.9 - 0.3 * sw, aLz: 1.9 + 0.3 * sw, hornR: 0.06 * on, hornL: 0.06 * on, wing: 0.06 + 0.07 * on, lookY: 0.1 * S(b * 0.8) });
    if (t % 4.3 < 0.12) want.lid = 1.2;
    const listening = s.kind === 'answer' || s.kind === 'lead' || s.kind === 'hold'; if (listening) lay({ aRx: 2.7, aRy: -0.5, aRz: 1.3, aLx: -2.7, aLy: -0.5, aLz: 1.3, brow: 0.08 * sw, lookX: 0.3, tilt: 0.16 * S(b * 0.5) }); // hands on his hips
    if (resting) lay({ lid: 0.36, jaw: 0.1 });
    // ── shoved along the bridge: heels in the stone, arms rowing; or he comes on, stamping
    { const go = first0 || dt <= 0 ? 0 : (z - this.wasZ) / dt; this.wasZ = z; this.speed = damp(this.speed, Math.abs(go) > 30 ? 0 : go, 12, dt); const k = clamp01((-this.speed - 0.5) / 2.2), on2 = clamp01((this.speed - 0.5) / 2.2); this.scrape = v.beetle.down ? 0 : k; if (k > 0.02) { lay({ pitch: -1.5, nod: 1.15, py: 0.75, pz: -0.9, roll: 0.16 * S(t * 15), aRx: 5 + S(t * 17), aRy: 2.4 + 1.8 * S(t * 17), aRz: 1.6, aLx: -5 + S(t * 17), aLy: 2.4 - 1.8 * S(t * 17), aLz: 1.6, lid: 0.02, angry: -0.05, browUp: 0.34, brow: -0.3, jaw: 0.8, drag: 1 }, k); w = 17; } else if (on2 > 0.02) { lay({ pitch: -0.75, nod: 0.62, pz: 0.6, py: 0.8 + 0.3 * Math.abs(S(t * 13)), roll: 0.12 * S(t * 13), aRx: 3.4, aRy: 0.6, aRz: 3.2, aLx: -3.4, aLy: 0.6, aLz: 3.2, low: 0.8 }, on2); } }
    // ── the move whose moment it is
    if (v.state === 'play' && !resting) for (const q of [s, v.next]) if (q) for (const a of q.acts) this.stage(a, b, want, lay, (r) => { w = Math.max(w, r); }, (k) => { loose = Math.max(loose, k); });
    // ── slips
    const f = this.flub, u = b - this.flubAt; if (f && u >= 0 && (u < 1 || f === 'flop')) {
      const c = this.flubSide, late = clamp01(u / 0.7); stars = 0.35; lay({ browUp: 0.3, brow: -0.5, angry: -0.1, lid: 0.02, jaw: 0.8, cross: 0.5 }); w = 17; zz = 0.42;
      if (f === 'wrongway') { lay({ px: -1.5 * c, roll: 0.5 * c, turn: 0.9 * c * S(late * 6), aRx: c > 0 ? 2 : 5, aRy: 3.2, aLx: c > 0 ? -5 : -2, aLy: 3.2 }); kick = 0.5; }
      else if (f === 'late') lay(u < 0.45 ? { py: 0.5, aRy: 3, aLy: 3, turn: 0.5 * S(u * 20) } : { py: 0.4, roll: 0.35 * c, aRx: 5.5, aLx: -2.6, aRy: 0.4, aLy: 4 });
      else if (f === 'knot') { lay({ py: 0.2, roll: 0.42 * S(u * 9), px: 0.5 * S(u * 7), aRx: -1.8, aRy: -0.5, aRz: 2.9, aLx: 1.8, aLy: -0.9, aLz: 3.2, nod: 1.3, lookX: 0.5 }); kick = 1; }
      else if (f === 'horns') lay({ hornR: -0.42, hornL: -0.42, hornX: 0.75, nod: 1.2, lid: 0.7, cross: 1, aRx: 2.6, aRy: 3.8, aRz: 1.9, aLx: -2.6, aLy: 3.8, aLz: 1.9, tilt: 0.3 * S(u * 11), eye: 1.15 });
      else if (f === 'spin') { x.twirl += dt * 15 * (1 - late * 0.6) * c; lay({ roll: 0.3 * S(u * 8), py: 1.3, aRx: 5.2, aRy: 2.0, aLx: -5.2, aLy: 2.0, wing: 0.7 }); loose = 0.4; }
      else if (f === 'bounce') { const q = u / 0.5 % 1; lay({ py: -0.6 + 2 * bump(q), pitch: -1.35, nod: 1.05, aRx: 4.6, aRy: 3.2, aLx: -4.6, aLy: 3.2, wing: 0.8 }); loose = 1; w = 24; }
      else { lay({ flip: ease(u / 0.42), py: u < 0.42 ? 1.7 : -0.35 + 0.3 * Math.abs(S(u * 5)) * Math.exp(-u * 1.2), pz: -0.3, pitch: 0, nod: 0, aRx: 2.5, aRy: 2.6, aRz: 1, aLx: -2.5, aLy: 2.6, aLz: 1, wing: 0.5, cross: 1, lid: 0.05, tilt: 0.2 * S(t * 3), roll: 0.09 * S(t * 4), jaw: 0.7 }); stars = 1; w = 15; zz = 0.6; }
    }
    if (v.beetle.down && f !== 'flop') { this.flub = 'flop'; this.flubAt = b - 2; }
    const sm = b - this.smug; if (sm >= 0 && sm < 2 && !v.beetle.down) lay({ aRx: -1.4, aRy: 0.5, aRz: 3.0, aLx: 1.4, aLy: 0.5, aLz: 3.1, low: 1, lid: 0.7, brow: -0.2, nod: 0.78, tilt: 0.22, hornR: 0.2, hornL: 0.2 }); // arms folded: easy
    // ── STAI, his and the player's
    if (s.kind === 'freeze') {
      if (v.mood === 'warn') { const k = ease((b - s.cut + 0.7) / 0.6); lay({ aRx: 3.4, aRy: 3.6, aRz: 1.6, aLx: -3.4, aLy: 3.6, aLz: 1.6, lid: 0.2, browUp: 0.1, tilt: 0 }, 0.6 * (1 - k)); lay(STILL, k * 0.7); }
      else if (v.mood === 'still') { lay(STILL); w = 24; zz = 0.7; glare = 1; const near = clamp01((b - s.cut - 1.4) / (s.sneeze - s.cut - 1.4)); shake = near * near; want.turn = 0.3 * S((b - s.cut) * 1.7) * (1 - near); want.lookY = want.turn; want.browUp = -0.08 + 0.3 * near; want.nod = 0.06 - 0.45 * near; want.jaw = 0.7 * near; }
      else if (v.mood === 'caught') lay({ ...STILL, pitch: -0.35, nod: 0.4, up: 1, aRx: 0.9, aRy: 1.0, aRz: 4.2, aLx: -3.4, aLy: -0.6, pz: 1.6, jaw: 0.9, low: 0.6, lid: 0.12, angry: 0.35, hornR: 0.4, hornL: 0.4, py: 0.5 });
      else if (v.mood === 'sneeze') { const k = (b - this.sneezeAt); if (k < 0.28) lay({ pitch: -1.35, nod: 0.45, py: 1.4, lid: 1.2, jaw: 1, aRy: 2.8, aLy: 2.8 }); else if (k < 0.8) { lay({ pitch: -0.5, nod: 0.95, py: 0.3, pz: 0.7, lid: 1.2, jaw: 1, hornR: 0.5, hornL: 0.5, wing: 1, aRx: 4.6, aRy: 0.4, aLx: -4.6, aLy: 0.4 }); w = 26; } else lay({ pitch: -1.3, nod: 1.0, aRx: 5, aRy: 2.4, aLx: -5, aLy: 2.4, lid: 0.1, browUp: 0.3, cross: 0.4, jaw: 0.5 }); } // his drum is wide open
    }
    if (s.kind === 'hold' && b >= s.cut) { // now HE must not move. One leg taps by itself
      if (v.mood === 'still') { const k = clamp01((b - s.cut) / Math.max(0.5, s.sneeze - s.cut)); lay({ px: 0, py: 1.4, pitch: -1.2, aRx: 5, aRy: 2.4 + 0.3 * k * S(t * 30), aRz: 1, aLx: -2.6, aLy: 4.4, aLz: 1.2, lid: 0, angry: 0, browUp: 0.34, brow: -0.4 * k, eye: 1.18, roll: 0.05 + 0.12 * k * S(t * 9), jaw: 0.1 + 0.3 * k, lookY: 0.4 * S(t * 3), nod: 1.02, tilt: 0.25 * k * S(t * 7) }); shake = k; kick = k * 0.8; } else if (v.mood === 'sneeze') { lay({ py: -0.4, pitch: -1.35, nod: 1.2, cross: 1, lid: 0.05, aRx: 5, aRy: 1.8, aLx: -5, aLy: 1.8, hornR: 0.5, hornL: 0.5, wing: 1, jaw: 1, roll: 0.25 * S(t * 8) }); stars = 1; w = 20; zz = 0.4; }
    }
    if (s.kind === 'finale' || s.kind === 'belly') lay({ lookX: 0.4 }, 0.5);
    this.laugh = v.state === 'lost' ? 1 : 0; if (this.laugh) { lay({ py: 0.95 + 0.25 * Math.abs(S(t * 9)), aRx: 1.3, aRy: -0.1, aRz: 2.7, aLx: -4.6, aLy: 1.2 + 0.5 * S(t * 9), aLz: 1.8, jaw: 0.75 + 0.25 * S(t * 18), nod: 0.75 + 0.1 * S(t * 18), low: 1, angry: 0, brow: -0.7, browUp: 0.25, roll: 0.08 * S(t * 4.5) }); w = 20; }
    let turnAway = 0; if (s.kind === 'outro' && s.part === 2 && s.len > 4 && !resting) { const k = (b - s.at); this.gone = ease((k - 7) / 6); turnAway = this.gone; lay({ low: 1, brow: -0.6, browUp: 0.2, angry: -0.05, lid: 0.2, jaw: 0.4 + 0.3 * on }); if (k > 1 && k < 6) lay({ aRx: 1.6, aRy: 0.8, aRz: 2.9, aLx: -3, aLy: -0.4, tilt: 0.25, nod: 1.25, lookX: 0.3 }); else lay({ aRy: 3.6 + 0.8 * sw, aLy: 3.6 - 0.8 * sw, aRx: 4, aLx: -4 }); } else this.gone = 0;

    // ── springs
    const first = this.fresh, steps = Math.max(1, Math.ceil(dt / 0.008)), h = dt / steps; if (this.flub !== 'spin' || u > 1) { x.twirl -= Math.round(x.twirl / (Math.PI * 2)) * Math.PI * 2; } else want.twirl = x.twirl;
    for (const k of KEYS) { const to = want[k] ?? REST[k]; if (first) { x[k] = to; vel[k] = 0; continue; } const W = k === 'lid' ? 38 : w; for (let i = 0; i < steps; i++) { vel[k] += ((to - x[k]) * W * W - 2 * zz * W * vel[k]) * h; x[k] += vel[k] * h; } }
    this.drumK = Math.max(0, this.drumK - dt * 4.5); this.glare = damp(this.glare, glare, glare ? 18 : 9, dt); this.stars = damp(this.stars, stars, stars > this.stars ? 12 : 3, dt); shake *= 0.05;

    // ── body and head
    this.root.position.set(0, 0, z - this.gone * 9); const face = this.root; face.rotation.y = turnAway * 0; const flip = clamp01(x.flip), jx = shake * S(t * 53), up = Math.max(0, x.py - 2.4) + (flip > 0.02 && flip < 0.98 ? 0.8 * bump(flip) : 0); this.hop = up;
    n.body.position.set(this.pivot.x + x.px + jx - 2.7 * flip, Math.max(0.95, this.pivot.y + x.py), this.pivot.z + x.pz); n.body.rotation.order = 'YXZ'; n.body.rotation.set(x.pitch, x.yaw + x.twirl + 1.12 * flip, x.roll - 2.5 * flip);
    n.head.rotation.set(x.nod + jx, x.turn, x.tilt, 'YXZ'); if (flip > 0.01) { _q2.copy(n.body.quaternion).invert().multiply(_q3.setFromEuler(_e.set(-0.12, 0.12, -0.62 + x.tilt, 'YXZ'))); n.head.quaternion.slerp(_q2, flip); } n.horn_R.rotation.set(x.hornX, 0, -x.hornR); n.horn_L.rotation.set(x.hornX, 0, x.hornL); const open = Math.max(-0.02, x.wing) + (x.wing > 0.6 ? 0.1 * S(t * 70) : 0); n.wing_R.rotation.set(0.25 * open, 0.55 * open, 0.62 * open); n.wing_L.rotation.set(0.25 * open, -0.55 * open, -0.62 * open);
    n.jaw.rotation.x = 0.3 * Math.max(0, x.jaw); n.jaw.position.copy(m.rest('jaw')).y += 0.3 - 0.44 * clamp01(x.jaw); const dizzy = this.stars > 0.6 ? this.stars : 0;
    for (const [side, q] of [[1, 'R'], [-1, 'L']] as const) { const a = t * 7 * side + (side > 0 ? 0 : 1.2); n[`eye_${q}`].rotation.set(x.lookX * (1 - dizzy) + 0.4 * S(a) * dizzy, x.lookY - side * 0.55 * x.cross * (1 - dizzy) + 0.4 * Math.cos(a) * dizzy, 0); n[`eye_${q}`].scale.setScalar(x.eye); n[`lid_${q}`].rotation.set(Math.max(0, x.lid), 0, side * x.angry); n[`lid_${q}`].scale.setScalar(x.eye); n[`low_${q}`].rotation.set(-0.4 * clamp01(x.low), 0, 0); n[`low_${q}`].scale.setScalar(x.eye); n[`brow_${q}`].rotation.z = side * x.brow; n[`brow_${q}`].position.copy(m.rest(`brow_${q}`)).y += x.browUp; }
    for (const c of this.cross) c.scale.setScalar(Math.max(0.001, flip > 0.4 || this.stars > 0.8 ? 1 : 0)); this.plate.scale.set(1.12 + 0.05 * this.drumK, 1.12 + 0.05 * this.drumK, 1.12 - 0.8 * Math.min(1, this.drumK) * Math.abs(S(this.drumK * 16)));

    // ── legs: four stand, two are arms; on his back all six wave
    this.stance = first ? x.yaw : damp(this.stance, x.yaw * 0.6, 4, dt); let moving = -1; for (const l of this.legs) if (l.step < 1) moving = l.group; const base = this.pivot, air = up > 0.12 || loose > 0.5;
    for (const l of this.legs) {
      const to = _1; let quick = 1;
      if (flip > 0.35) { const a = t * (5 + (l.group ? 1.3 : 0)) + l.side + (l.row === 'A' ? 0 : l.row === 'B' ? 2 : 4); to.copy(l.hip).applyQuaternion(n.body.quaternion).add(n.body.position).add(_2.set(0.9 * S(a) + (l.row === 'A' ? 0.4 : l.row === 'C' ? -1.2 : -0.4), 2.7 + 0.6 * Math.cos(a * 1.3), -l.side * 1.1 + 0.6 * Math.cos(a))); quick = 14; }
      else if (l.row === 'A' && x.up > 0.05) { const R = l.side > 0; to.set(R ? x.aRx : x.aLx, R ? x.aRy : x.aLy, R ? x.aRz : x.aLz).add(n.body.position); if (x.twirl) to.sub(n.body.position).applyAxisAngle(UP, x.twirl).add(n.body.position); if (x.up < 1) to.y += (SOLE - to.y) * (1 - x.up); to.y = Math.max(SOLE, to.y); quick = 40; }
      else {
        to.set(l.toe.x * (l.row === 'A' ? 1.25 : 0.95) * x.feet + x.px * 0.8, SOLE, l.toe.z + (l.row === 'B' ? 0.75 : l.row === 'C' ? 0.35 : 0.9) + x.pz * 0.7).sub(base).applyAxisAngle(UP, this.stance).add(base); if (x.twirl) { to.sub(n.body.position).applyAxisAngle(UP, x.twirl).add(n.body.position); to.y = SOLE; }
        if (kick && l.group) { to.x *= 1 - 0.75 * kick * (this.flub === 'knot' ? 1 : 0.1); to.y += 0.5 * kick * Math.max(0, S(t * 22 + l.side)); quick = 26; } else if (air) { to.set(to.x * 0.82 + x.px * 0.2, SOLE + up * 0.95 + 0.25 * S(t * 15 + l.group * 3), to.z); quick = 26; } else if (x.drag > 0.15) { to.z += 1.7 * x.drag; to.y += 0.12 * x.drag * Math.abs(S(t * 41 + l.group * 2 + l.side)); quick = 24; }
        else quick = 0;
      }
      if (first) l.at.copy(to); else if (quick) { l.at.lerp(to, 1 - Math.exp(-quick * dt)); l.step = 1; l.from.copy(l.at); }
      else { if (l.step >= 1 && (moving < 0 || moving === l.group) && (l.at.distanceTo(to) > 0.2 || l.at.y > SOLE + 0.02)) { l.step = 0; l.from.copy(l.at); moving = l.group; } if (l.step < 1) { l.step = Math.min(1, l.step + dt / 0.13); l.at.lerpVectors(l.from, to, ease(l.step)); l.at.y = l.from.y * (1 - l.step) + SOLE * l.step + 0.4 * bump(l.step); } }
      this.solve(l, flip > 0.35 ? 1 : 0, l.row === 'A' && x.up > 0.3);
    }
    this.root.updateMatrixWorld(true); this.fresh = false; for (let i = 2; i < 6; i++) this.root.localToWorld(this.feet[i - 2].copy(this.legs[i].at).multiplyScalar(SCALE));
    this.plate.getWorldPosition(this.drum); this.drumDir.set(0, 0, 1).transformDirection(this.plate.matrixWorld); n.eye_R.getWorldPosition(this.eyeR); n.eye_L.getWorldPosition(this.eyeL); this.head.copy(this.eyeR).add(this.eyeL).multiplyScalar(0.5); this.look.set(0, -0.12, 1).transformDirection(n.head.matrixWorld); this.legs[0].shin.localToWorld(this.hands[0].set(ARM.b, 0, 0)); this.legs[1].shin.localToWorld(this.hands[1].set(ARM.b, 0, 0));
    const p = this.paint; if (p.emissive) { p.emissive.set('#FFC02C'); p.emissiveIntensity = 0.03 * Math.min(1, this.drumK); }
  }
  /** One act: winding up, the pose, letting go. */
  private stage(a: Act, b: number, want: Pose, lay: (p: Pose, k?: number) => void, quick: (w: number) => void, loose: (k: number) => void) {
    const u = b - a.at; if (u < -0.55 || u > 0.62 || a.flub) { if (a.flub && u > -0.55 && u < 0) lay(WIND[a.move], 1); return; } void want;
    if (u < -0.24) { lay(WIND[a.did], ease((u + 0.55) / 0.2)); quick(16); } else { lay(HIT[a.did], u > 0.42 ? 1 - ease((u - 0.42) / 0.2) : 1); quick(u < 0.3 ? 23 : 15); if (a.did === 'jump' && u < 0.42) loose(1); }
  }
  /** Two-bone leg from the moving hip to the toe, the knee kept on its own side. */
  private solve(l: Leg, wave: number, arm: boolean) {
    const body = this.n.body, hip = _2.copy(l.hip).applyQuaternion(body.quaternion).add(body.position), d = _3.copy(l.at).sub(hip), len = Math.min(d.length(), (l.a + l.b) * 0.995); if (d.length() > len) l.at.copy(hip).addScaledVector(d, len / d.length()); d.normalize();
    const pole = _4.copy(l.pole); if (wave) pole.set(-0.8, 0.2, -l.side * 0.9); else if (arm) pole.set(l.side * 1.2, -0.35, -0.5); else pole.applyAxisAngle(UP, this.stance); pole.addScaledVector(d, -pole.dot(d)).normalize(); if (!Number.isFinite(pole.x)) pole.set(l.side, 0, 0);
    const along = Math.max(-l.a, Math.min(l.a, (l.a * l.a + len * len - l.b * l.b) / (2 * len))), side = Math.sqrt(Math.max(0, l.a * l.a - along * along)), knee = l.shin.position.copy(hip).addScaledVector(d, along).addScaledVector(pole, side), nor = _5.crossVectors(d, pole).normalize();
    l.thigh.position.copy(hip); l.thigh.quaternion.copy(basis(_6.copy(knee).sub(hip).normalize(), nor)).multiply(l.frameA); l.shin.quaternion.copy(basis(_6.copy(l.at).sub(knee).normalize(), nor)).multiply(l.frameB);
  }
}
const _1 = new Vector3(), _2 = new Vector3(), _3 = new Vector3(), _4 = new Vector3(), _5 = new Vector3(), _6 = new Vector3(), _7 = new Vector3(), _m = new Matrix4(), _q = new Quaternion(), _q2 = new Quaternion(), _q3 = new Quaternion(), _e = new Euler();
const basis = (along: Vector3, normal: Vector3) => _q.setFromRotationMatrix(_m.makeBasis(along, _7.crossVectors(normal, along), normal));
export const makeBeetle = async () => new DancerBeetle(await loadModel('beetle'));
