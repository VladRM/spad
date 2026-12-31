/**
 * The body the three recruits have in common (blender/drum_recruits.py): all rigid nodes of a model melted into ONE skinned mesh with a bone each, plus a plain one that throws the shadow.
 * A pose is a list of numbers in his own space: +z ahead, +x = RIGHT of the screen (his left hand). Written as a silhouette: hips, weapon, hands, feet; arms and legs follow by themselves.
 * Every number hangs on a spring towards the pose of the moment, so any act may follow any other and everything swings on a little; what must be exact (a leap, a turn, a somersault) is a curve
 * plus an offset that melts away after a change of act. Also here: the way over the wall and back, pieces that fly off, hats that are too large.
 */
import { Bone, BufferAttribute, BufferGeometry, Matrix4, Mesh, MeshBasicMaterial, Object3D, Quaternion, Skeleton, SkinnedMesh, SphereGeometry, Vector3, type Material } from 'three';
import { bump, clamp01, damp, ease, loadModel, springy, type Model } from '../../joc/art/load.ts';
import { ARENA, type Recruit, type RoadView } from '../types.ts';
import { KINDS, makeBody, type BodyLook } from './recruit-look.ts';

// ───────────────────────── poses
export const FIELDS = {
  hip: 3, /** forward, to +x, sideways towards -x */ bend: 1, twist: 1, tilt: 1,
  /** weapon: the point held, where its z looks, where its y looks; where along the shaft the two hands are */ grip: 3, dir: 3, up: 3, u: 2,
  /** hands that are not on it: weight, place, open */ free: 2, handL: 3, handR: 3, open: 2, elbow: 2,
  /** soles; toes down */ footL: 3, footR: 3, toe: 2, /** knees outwards */ out: 1,
  /** head: down, to +x, sideways towards -x; measured from the camera */ nod: 1, look: 1, roll: 1, squash: 1,
  /** the hat: lifted, forward, sideways */ hatY: 1, hatNod: 1, hatTip: 1, /** whatever this recruit needs */ a: 1, b: 1, c: 1,
} as const;
export type Field = keyof typeof FIELDS; export type Pose = Float32Array; export type Spec = Partial<Record<Field, number | readonly number[]>>;
export const AT = {} as Record<Field, number>; let SIZE = 0; for (const f in FIELDS) { AT[f as Field] = SIZE; SIZE += FIELDS[f as Field]; }
const write = (o: Pose, s: Spec) => { for (const f in s) { const v = s[f as Field]!; if (typeof v === 'number') o[AT[f as Field]] = v; else for (let i = 0; i < v.length; i++) o[AT[f as Field] + i] = v[i]; } return o; };
const ZERO = write(new Float32Array(SIZE), { dir: [0, 0, 1], up: [0, 1, 0], squash: 1, out: 0.5 });
export const pose = (base: Pose | null, s: Spec): Pose => write((base ?? ZERO).slice(), s);
export const mix = (o: Pose, to: Pose, k: number) => { if (k <= 0) return; if (k > 1) k = 1; for (let i = 0; i < SIZE; i++) o[i] += (to[i] - o[i]) * k; };
/** The same thing from the other side. */
export function mirror(p: Pose): Pose {
  const o = p.slice(), swap = (a: number, b: number, w: number) => { for (let i = 0; i < w; i++) { o[a + i] = p[b + i]; o[b + i] = p[a + i]; } };
  for (const f of ['hip', 'grip', 'dir', 'up', 'twist', 'tilt', 'look', 'roll', 'hatTip'] as const) o[AT[f]] = -p[AT[f]];
  swap(AT.handL, AT.handR, 3); swap(AT.footL, AT.footR, 3); for (const f of ['handL', 'handR', 'footL', 'footR'] as const) o[AT[f]] *= -1; for (const f of ['u', 'free', 'open', 'elbow', 'toe'] as const) swap(AT[f], AT[f] + 1, 1); return o;
}

/** Measures of a model: from the hips to the waist, from there to the neck, shoulder (in the chest), hip joint (in the hips), lengths of the limbs. `shaft`: which axis of the weapon runs through his hands. */
export interface Measures { model: string; weapon: string; one: readonly string[]; pairs: readonly string[]; thin: readonly string[]; waist: number; neck: number; shoulder: [number, number]; joint: [number, number]; upper: number; fore: number; thigh: number; shin: number; shaft: 'y' | 'z'; middle: number; /** the whole of him wider and deeper than the numbers of the poses */ broad: number; high: number }
export const ANKLE = 0.12, LIMBS = ['pad', 'upper', 'fore', 'fist', 'open', 'thigh', 'shin', 'foot'] as const, SMALL = ['pad', 'fist', 'open', 'patch', 'drop', 'flap'] as const, SIDES = [1, -1] as const;
type Half = Record<(typeof LIMBS)[number], Bone>;
const UP = new Vector3(0, 1, 0), X1 = new Vector3(1, 0, 0), Z1 = new Vector3(0, 0, 1);
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
interface Bag { at: number[]; nor: number[]; col: number[]; kind: number[]; skin: number[]; index: number[] }

function melt(b: Bag): BufferGeometry {
  const g = new BufferGeometry(), n = b.skin.length, skin = new Uint8Array(n * 4), weight = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { skin[i * 4] = b.skin[i]; weight[i * 4] = 255; }
  g.setAttribute('position', new BufferAttribute(new Float32Array(b.at), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(b.nor), 3)); if (b.col.length) { g.setAttribute('color', new BufferAttribute(new Float32Array(b.col), 3)); g.setAttribute('aKind', new BufferAttribute(new Float32Array(b.kind), 1)); }
  g.setAttribute('skinIndex', new BufferAttribute(skin, 4)); g.setAttribute('skinWeight', new BufferAttribute(weight, 4, true)); g.setIndex(b.index); return g;
}

/** The wall round a mini-arena (blender/drum_town.py): its top, its middle line, the end of it beside the road where they stand before they jump. */
export const WALL = { high: 1.22, out: ARENA + 0.5, x: 4.05, z: 6.3 } as const;
/** Where a beaten one looks over it, angle from +z, between two lamps: seen while the next one fights / when the hero cheers and the camera goes round him. */
const PEEP = [0.89, 1.95] as const;

export class Figure {
  readonly root = new Object3D(); /** squashed, turned, thrown as one piece */ readonly figure = new Object3D(); /** what flew off: here the axes are those of the world */ readonly loose = new Object3D();
  readonly bones: Record<string, Bone> = {}; readonly half: readonly [Half, Half]; readonly look: BodyLook; readonly meshes: Mesh[] = []; triangles = 0;
  /** Pose now, its speed, where it goes; how quickly. */ readonly x = ZERO.slice(); readonly v = new Float32Array(SIZE); readonly to = ZERO.slice(); speed = 14;
  /** Curves of this moment; `tumble` head over heels forward, `wheel` sideways; the root elsewhere than the rules have him (null = there). */
  readonly exact = { lift: 0, ahead: 0, aside: 0, turn: 0, tumble: 0, wheel: 0 }; private readonly rest = { ...this.exact }; private readonly off = { ...this.exact }; readonly now = { ...this.exact };
  readonly place = { on: false, x: 0, z: 0, yaw: 0 };
  /** Set by begin(): first picture of an act; struck just now; blows so far; seconds of his own in this act. */
  changed = false; fresh = true; struck = false; hits = 0; own = 0; clock = 0; private key = ''; private id = -1; private lastHurt = 1e9; private lastSince = 0; private lastX = 0; private lastZ = 0; private gait = 0; private walk = 0;
  /** Which side he came from; beaten he flies to the side where the camera sees him go. */ from: 1 | -1 = 1; private readonly start = { x: 0, z: 0, yaw: 0 };
  /** After lay(): neck, waist, hips and their turns, in the space of `figure`; how the head is moved (pushes whatever is soft), how fast it falls. */
  readonly hips = new Vector3(); readonly waist = new Vector3(); readonly neck = new Vector3(); readonly qHips = new Quaternion(); readonly qChest = new Quaternion(); readonly qHead = new Quaternion(); readonly push = new Vector3(); fall = 0;
  /** His face follows the camera, this much of the way. */ facing = 0.6; private toEye = 0; private readonly eye = new Vector3(); private seen = false;
  /** Lets a hand hold something else, e.g. the string: weight 0..1 and the place. */ grab: ((side: 0 | 1, at: Vector3) => number) | null = null;
  readonly jolt = { bend: springy(0, 170, 9), twist: springy(0, 170, 9), squash: springy(1, 280, 11) };
  private readonly was = new Vector3(); private readonly wasV = new Vector3(); private readonly q = new Quaternion(); private readonly q2 = new Quaternion(); private readonly m = new Matrix4(); private readonly ax = new Vector3(); private readonly ay = new Vector3(); private readonly az = new Vector3();
  private readonly A = new Vector3(); private readonly B = new Vector3(); private readonly C = new Vector3(); private readonly D = new Vector3(); private readonly E = new Vector3(); private readonly P = new Vector3(); private readonly H = new Vector3();
  private readonly flying: { b: Bone; v: Vector3; w: Vector3; age: number; r: number; hops: number }[] = [];

  constructor(readonly model: Model, readonly M: Measures) {
    this.root.name = M.model; this.root.add(this.figure, this.loose); this.loose.matrixAutoUpdate = false; const list: Bone[] = [], solid: Bag = { at: [], nor: [], col: [], kind: [], skin: [], index: [] }, plain: Bag = { at: [], nor: [], col: [], kind: [], skin: [], index: [] }, lo = new Vector3(), hi = new Vector3(), T = new Vector3();
    const pour = (node: string, name: string, flip: boolean) => {
      node = node.split(':')[0]; name = name.replace(':', ''); const b = this.bones[name] = new Bone(); b.name = name; const id = list.push(b) - 1; this.figure.add(b); lo.setScalar(9); hi.setScalar(-9);
      model.part(node).traverse((o) => {
        const mesh = o as Mesh; if (!mesh.isMesh) return; const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, base = solid.skin.length, s = flip ? -1 : 1, kind = Math.max(0, KINDS.indexOf((mesh.material as Material).name as 'paint'));
        for (let i = 0; i < p.count; i++) { solid.at.push(p.getX(i) * s, p.getY(i), p.getZ(i)); solid.nor.push(n.getX(i) * s, n.getY(i), n.getZ(i)); solid.col.push(c.getX(i), c.getY(i), c.getZ(i)); solid.kind.push(kind); solid.skin.push(id); T.fromBufferAttribute(p, i); lo.min(T); hi.max(T); }
        const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const u = ix.getX(i), v = ix.getX(i + 1), w = ix.getX(i + 2); solid.index.push(base + u, base + (flip ? w : v), base + (flip ? v : w)); }
      });
      if (M.thin.includes(node) || (SMALL as readonly string[]).includes(node)) return; const e = new SphereGeometry(1, 7, 5), h = hi.clone().sub(lo).multiplyScalar(0.46), k = hi.clone().add(lo).multiplyScalar(0.5); if (flip) k.x *= -1; e.scale(h.x, h.y, h.z).translate(k.x, k.y, k.z);
      const base = plain.skin.length; plain.at.push(...e.attributes.position.array); plain.nor.push(...e.attributes.normal.array); for (let i = 0; i < e.attributes.position.count; i++) plain.skin.push(id); for (const i of e.index!.array) plain.index.push(base + i); e.dispose();
    };
    for (const n of M.one) pour(n, n, false); for (const s of [0, 1]) for (const n of [...LIMBS, ...M.pairs]) pour(n, n + s, s === 1);
    this.half = [0, 1].map((i) => Object.fromEntries(LIMBS.map((n) => [n, this.bones[n + i]])) as Half) as [Half, Half];
    const paint = makeBody(), skeleton = new Skeleton(list, list.map(() => new Matrix4())), one = new Matrix4(); this.look = paint.uniforms;
    for (const [bag, mat, name] of [[solid, paint.material, 'recruit_body'], [plain, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 'recruit_shadow']] as const) {
      const k = new SkinnedMesh(melt(bag), mat); k.name = name; k.bind(skeleton, one); k.frustumCulled = false; this.root.add(k); this.meshes.push(k); if (bag === solid) { k.receiveShadow = true; k.onBeforeRender = (_r, _s, camera) => { this.eye.setFromMatrixPosition(camera.matrixWorld); this.seen = true; }; } else k.castShadow = true;
    }
    this.triangles = solid.index.length / 3;
  }
  reset() { this.fresh = true; this.id = -1; this.key = ''; }
  /** Everything of him, or nothing. */
  show(on: boolean) { if (on === this.figure.visible) return; this.figure.visible = on; for (const m of this.meshes) m.visible = on || this.flying.length > 0; }

  // ───────────── what is new since the last picture
  begin(g: Recruit, dt: number) {
    this.clock += dt; if (g.id !== this.id) this.fresh = true; const key = `${g.act}${g.blow}`; this.changed = this.fresh || key !== this.key || g.since < this.lastSince - 0.25; this.struck = !this.fresh && g.hurt.since < this.lastHurt - 1 && g.hurt.since < 300;
    if (this.fresh) { this.id = g.id; this.hits = 0; this.gait = 0; this.place.on = false; this.lastX = g.x; this.lastZ = g.z; this.home(); this.show(true); if (g.act === 'enter') this.from = g.x < 0 ? -1 : 1; } if (this.struck) this.hits++; if (g.hurt.since > 5000) this.hits = 0;
    this.key = key; this.lastSince = g.since; this.lastHurt = g.hurt.since; this.own = g.since; if (g.act !== 'enter' && g.act !== 'beaten') this.place.on = false; const e = this.exact; e.lift = e.ahead = e.aside = e.turn = e.tumble = e.wheel = 0;
    // on the way to his place: small quick steps
    const ran = dt > 1e-4 ? Math.hypot(g.x - this.lastX, g.z - this.lastZ) / dt : 0; this.lastX = g.x; this.lastZ = g.z; this.gait = damp(this.gait, (g.act === 'idle' || g.act === 'warn') && ran > 0.7 && ran < 9 ? 1 : 0, 10, dt); this.walk += dt * 15;
  }
  set(f: Field, x: number, i = 0) { this.to[AT[f] + i] = x; } add(f: Field, x: number, i = 0) { this.to[AT[f] + i] += x; } kick(f: Field, x: number, i = 0) { this.v[AT[f] + i] += x; } get(f: Field, i = 0) { return this.x[AT[f] + i]; }
  /** The wanted pose is this one / mixed with this one. */
  be(p: Pose, speed?: number) { this.to.set(p); if (speed) this.speed = speed; } go(p: Pose, k: number) { mix(this.to, p, k); }
  /** Struck: thrown back from the cut. */
  bounce(degrees: number, power: number) { const w = degrees * Math.PI / 180, way = Math.cos(w), j = this.jolt; j.twist.kick(-Math.sign(way || 1) * 11 * power); j.bend.kick(-9 * power); j.squash.kick(-4.2 * power); }

  // ───────────── the wall
  /** Jumps down from it while the rules carry him to his place. Returns 0..1 in the air, then seconds since he landed + 1. */
  enter(g: Recruit): number { const f = clamp01(g.k / 0.75), len = g.k > 0.02 ? g.since / g.k : 1; const p = this.place, off = 1 - ease(f); p.on = off > 0; p.x = g.x + this.from * (WALL.x - 3) * off; p.z = g.z + (WALL.z - ARENA) * off; p.yaw = g.yaw; if (f < 1) { this.exact.lift = WALL.high * (1 - f * f) + 3.4 * f * (1 - f); return f; } return 1 + (g.k - 0.75) * len; }
  /** Beaten: flies back over it in a high arc (from second `wait` on, or runs there: `lifted` false), and looks over it afterwards. */
  leave(v: RoadView, g: Recruit, o: { wait: number; fly: number; high: number; eyes: number; run?: number; last: boolean }): { at: 'wait' | 'run' | 'fly' | 'gone' | 'peep'; k: number } {
    if (this.changed) { this.start.x = g.x; this.start.z = g.z; this.start.yaw = g.yaw; if (this.seen && Math.abs(this.eye.x - g.x) > 0.3) this.from = this.eye.x < g.x ? 1 : -1; } const s = g.since, c = v.arenas[v.part], p = this.place, run = o.run ?? 0, S = this.start; p.on = true;
    const spot = PEEP[o.last ? 1 : 0], wx = this.from * Math.sin(spot) * WALL.out, wz = c + Math.cos(spot) * WALL.out; if (s < o.wait) { p.x = S.x; p.z = S.z; p.yaw = S.yaw; return { at: 'wait', k: s / o.wait }; }
    const bx = run ? S.x + (wx - S.x) * 0.78 : S.x, bz = run ? S.z + (wz - S.z) * 0.78 : S.z, away = Math.atan2(wx - S.x, wz - S.z);
    if (s < o.wait + run) { const k = (s - o.wait) / run, e = k * k * (1.6 - 0.6 * k); p.x = S.x + (bx - S.x) * e; p.z = S.z + (bz - S.z) * e; p.yaw = S.yaw + Math.atan2(Math.sin(away - S.yaw), Math.cos(away - S.yaw)) * ease(k * 4); return { at: 'run', k }; }
    const f = s - o.wait - run; if (f < o.fly) { const k = f / o.fly; p.x = bx + (wx * 1.14 - bx) * k; p.z = bz + (wz + (wz - c) * 0.14 - bz) * k; p.yaw = run ? away : S.yaw; this.exact.lift = 4 * o.high * k * (1 - k) - 0.9 * k * k * k; return { at: 'fly', k }; }
    // hidden behind the wall; soon a hat, then two eyes; every now and then he ducks again
    const w = f - o.fly - 0.16; p.x = wx * 1.085; p.z = wz + (wz - c) * 0.085; p.yaw = Math.atan2(v.hero.x - p.x, v.hero.z - p.z); const q = w % 3.1, up = w < 0 ? 0 : ease(q / 0.24) * (1 - ease((q - 2.3) / 0.16)); this.exact.lift = WALL.high + 0.16 - o.eyes - 0.85 * (1 - up); return { at: up > 0.01 ? 'peep' : 'gone', k: up };
  }

  /** The side (in his space) on which a weapon held out is not hidden behind the hero; the side of the rules when that is all the same. */
  clear(v: RoadView, g: Recruit): 1 | -1 { if (!this.seen) return g.from; const x = g.x - this.eye.x, z = g.z - this.eye.z, k = ((v.hero.x - g.x) * -z + (v.hero.z - g.z) * x) / (Math.hypot(x, z) || 1); return Math.abs(k) < 0.35 ? g.from : k > 0 ? -1 : 1; }

  // ───────────── the springs, then bones where they belong
  move(dt: number) {
    const e = this.exact, n = this.now, r = this.rest, o = this.off; for (const k in e) { const f = k as keyof typeof e; if (this.fresh) o[f] = 0; else if (this.changed) { o[f] = r[f] - e[f]; if (f === 'turn' || f === 'tumble' || f === 'wheel') o[f] = Math.atan2(Math.sin(o[f]), Math.cos(o[f])); } o[f] *= Math.exp(-dt * 12); n[f] = e[f] + o[f]; r[f] = n[f]; }
    const { x, v, to } = this; if (this.fresh) { x.set(to); v.fill(0); } else for (let c = Math.ceil(Math.min(dt, 0.1) / 0.0085), h = Math.min(dt, 0.1) / Math.max(1, c); c-- > 0;) for (let i = 0; i < SIZE; i++) { const w = this.speed; v[i] += ((to[i] - x[i]) * w * w - 1.44 * w * v[i]) * h; x[i] += v[i] * h; }
    const j = this.jolt; j.bend.to(0, dt); j.twist.to(0, dt); j.squash.to(1, dt);
  }
  private euler(out: Quaternion, x: number, y: number, z: number) { return out.setFromAxisAngle(UP, y).multiply(this.q2.setFromAxisAngle(X1, x)).multiply(this.q2.setFromAxisAngle(Z1, z)); }
  /** y axis exactly, z axis roughly -> turn */
  basis(out: Quaternion, y: Vector3, z: Vector3) { const { ax, ay, az } = this; ay.copy(y).normalize(); az.copy(z).addScaledVector(ay, -z.dot(ay)); if (az.lengthSq() < 1e-6) az.set(0.01, 0, 1).addScaledVector(ay, -ay.z); az.normalize(); ax.crossVectors(ay, az); return out.setFromRotationMatrix(this.m.makeBasis(ax, ay, az)); }
  /** Two bones hanging along -y from a to b, the joint towards `pole`; too far = both get longer, that looks like force. */
  private limb(first: Bone, second: Bone, a: Vector3, b: Vector3, l1: number, l2: number, pole: Vector3) {
    const { C, D, P, H } = this; C.subVectors(b, a); let d = C.length() || 1e-3; C.divideScalar(d); const long = Math.max(1, d / (l1 + l2 - 0.004)); l1 *= long; l2 *= long; d = Math.max(d, Math.abs(l1 - l2) + 0.02);
    const u = (l1 * l1 - l2 * l2 + d * d) / (2 * d), w = Math.sqrt(Math.max(0, l1 * l1 - u * u)); D.copy(pole).addScaledVector(C, -pole.dot(C)); if (D.lengthSq() < 1e-6) D.set(0, 0, 1); D.normalize(); P.copy(a).addScaledVector(C, u).addScaledVector(D, w);
    first.position.copy(a); second.position.copy(P); first.scale.set(1, long, 1); second.scale.set(1, long, 1); this.basis(first.quaternion, H.subVectors(a, P), D); this.basis(second.quaternion, H.subVectors(P, b), D);
  }
  /** Puts a bone somewhere on hips, chest or head; not while it flies. */
  put(b: Bone, at: Vector3, q: Quaternion, x = 0, y = 0, z = 0) { if (b.parent !== this.figure) return; b.position.set(x, y, z).applyQuaternion(q).add(at); b.quaternion.copy(q); }
  lay(v: RoadView, g: Recruit, dt: number) {
    const { x, M, A, B, C, E, now: n, figure, root, q } = this, gait = this.gait, step = Math.sin(this.walk) * gait, pl = this.place; root.position.set(pl.on ? pl.x : g.x, 0, pl.on ? pl.z : g.z); root.rotation.y = pl.on ? pl.yaw : g.yaw; root.updateMatrix(); this.loose.matrix.copy(root.matrix).invert(); this.loose.matrixWorldNeedsUpdate = true;
    let at = this.seen ? Math.atan2(this.eye.x - root.position.x, this.eye.z - root.position.z) - root.rotation.y : 0; at -= Math.PI * 2 * Math.round(at / (Math.PI * 2)); if (Math.abs(at) > 1.3 || Math.abs(n.turn) > 0.6) at = 0; this.toEye = this.fresh ? at : damp(this.toEye, at, 9, dt);
    const sq = clamp(x[AT.squash] * this.jolt.squash.x, 0.45, 1.4), fat = 1 / Math.sqrt(sq), hit = g.hurt.since < 130 && g.act !== 'idle' ? (1 - g.hurt.since / 130) * 0.04 * Math.sin(this.clock * 190) : 0; figure.scale.set(fat * M.broad, sq * M.high, fat * M.broad);
    this.euler(figure.quaternion, n.tumble, n.turn, n.wheel); A.set(0, M.middle * M.high, 0); B.copy(A).applyQuaternion(figure.quaternion); const k = clamp01((Math.abs(n.tumble) + Math.abs(n.wheel)) * 2); figure.position.set(n.aside + hit, n.lift, n.ahead).addScaledVector(A, k).addScaledVector(B, -k);
    // ── trunk
    const bd = x[AT.bend] + this.jolt.bend.x, tw = x[AT.twist] + this.jolt.twist.x + step * 0.15, ti = x[AT.tilt] + step * 0.09; this.hips.set(x[AT.hip], x[AT.hip + 1] + Math.abs(step) * 0.05, x[AT.hip + 2]); this.euler(this.qHips, bd * 0.4, tw * 0.45, ti * 0.6); this.euler(this.qChest, bd, tw, ti);
    this.waist.set(0, M.waist, 0).applyQuaternion(this.qHips).add(this.hips); this.neck.set(0, M.neck, 0).applyQuaternion(this.qChest).add(this.waist); this.euler(this.qHead, x[AT.nod] + this.jolt.bend.x * 0.4, x[AT.look] + this.toEye * this.facing + this.jolt.twist.x * 0.5, -x[AT.roll] - ti * 0.2 + this.jolt.twist.x * 0.3);
    // ── the weapon
    const w = this.bones[M.weapon], grip = this.E.set(x[AT.grip], x[AT.grip + 1], x[AT.grip + 2]), dir = this.dir.set(x[AT.dir], x[AT.dir + 1], x[AT.dir + 2]), up = this.up.set(x[AT.up], x[AT.up + 1], x[AT.up + 2]); if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); if (up.lengthSq() < 1e-4) up.set(0, 1, 0);
    if (M.shaft === 'z') { this.C.copy(dir).normalize(); up.addScaledVector(this.C, -up.dot(this.C)); if (up.lengthSq() < 1e-4) up.set(0, 0.1, -1); this.basis(q, up, dir); } else this.basis(q, up, dir); this.grip.copy(grip); this.qWeapon.copy(q); if (w.parent === figure) { w.position.copy(grip); w.quaternion.copy(q); } const held = w.parent === figure, shaft = this.shaft.set(0, M.shaft === 'y' ? 1 : 0, M.shaft === 'z' ? 1 : 0).applyQuaternion(q);
    // ── arms and legs
    for (let i = 0; i < 2; i++) {
      const s = SIDES[i], h = this.half[i], hi = i ? AT.handR : AT.handL, fo = i ? AT.footR : AT.footL, free = held ? clamp01(x[AT.free + i]) : 1, to = this.to_; A.set(s * M.shoulder[0], M.shoulder[1], 0).applyQuaternion(this.qChest).add(this.waist);
      to.set(x[hi], x[hi + 1], x[hi + 2]); B.copy(shaft).multiplyScalar(x[AT.u + i]).add(this.grip); to.lerp(B, 1 - free); const other = this.grab ? this.grab(i as 0 | 1, B) : 0; if (other > 0) to.lerp(B, other); to.z += step * s * 0.12 * free;
      this.pole.set(s * 0.9, -0.55 + x[AT.elbow + i], -0.45); this.limb(h.upper, h.fore, A, to, M.upper, M.fore, this.pole); h.pad.position.copy(A); this.ay.set(0, 1, 0).applyQuaternion(h.upper.quaternion); this.D.set(0, 1, 0).applyQuaternion(this.qChest).lerp(this.ay, 0.42); this.C.set(0, 0, 1).applyQuaternion(this.qChest); this.basis(h.pad.quaternion, this.D, this.C);
      // the hand closed round the shaft, or open in the air
      const open = clamp01(x[AT.open + i] * Math.max(free, other)) > 0.5; this.D.set(0, -1, 0).applyQuaternion(h.fore.quaternion); if (free < 0.5 && other < 0.5) { this.C.copy(this.D).addScaledVector(shaft, -this.D.dot(shaft)); if (this.C.lengthSq() < 1e-3) this.C.set(0, 1, 0).addScaledVector(shaft, -shaft.y); this.H.copy(shaft); this.basis(q, this.C, this.H); } else { this.H.set(-s * 0.35, 0.3, 1).applyQuaternion(this.qChest); this.basis(q, this.D, this.H); }
      const a = open ? h.open : h.fist, b = open ? h.fist : h.open; a.scale.setScalar(1); b.scale.setScalar(0.0001); a.position.copy(to); b.position.copy(to); if (this.fresh || this.changed) a.quaternion.copy(q); else a.quaternion.slerp(q, 1 - Math.exp(-dt * 40)); b.quaternion.copy(a.quaternion);
      // legs: knees out and forward
      A.set(s * M.joint[0], M.joint[1], 0).applyQuaternion(this.qHips).add(this.hips); to.set(x[fo], x[fo + 1] + ANKLE, x[fo + 2]); let toe = x[AT.toe + i]; if (gait > 0.01) { to.y += Math.max(0, step * s) * 0.17; to.z += Math.cos(this.walk) * s * 0.18 * gait; toe -= Math.max(0, step * s) * 0.4; }
      this.pole.set((to.x - A.x) * 1.2 + s * x[AT.out], 0.3, 0.95); this.limb(h.thigh, h.shin, A, to, M.thigh, M.shin, this.pole); h.foot.position.copy(to); this.euler(h.foot.quaternion, toe, (to.x - this.hips.x) * 0.55 + s * 0.16, 0);
    }
    // ── what soft things feel
    figure.updateMatrix(); this.m.multiplyMatrices(root.matrix, figure.matrix); C.copy(this.neck).applyMatrix4(this.m); this.q.copy(root.quaternion).multiply(figure.quaternion).invert(); if (this.fresh) { this.was.copy(C); this.wasV.set(0, 0, 0); this.push.set(0, 0, 0); this.fall = 0; }
    if (dt > 1e-4) { E.subVectors(C, this.was).divideScalar(dt); if (E.lengthSq() > 900) E.set(0, 0, 0); this.fall = E.y; this.push.subVectors(E, this.wasV).multiplyScalar(-0.12).clampLength(0, 1.4).addScaledVector(E, -0.09).clampLength(0, 1.6).applyQuaternion(this.q); this.wasV.copy(E); this.was.copy(C); }
    this.fly(dt * Math.max(0.3, Math.min(1, v.pace || 0.3))); this.fresh = false;
  }
  readonly dir = new Vector3(); readonly up = new Vector3(); readonly shaft = new Vector3(); readonly grip = new Vector3(); readonly qWeapon = new Quaternion(); private readonly to_ = new Vector3(); private readonly pole = new Vector3();

  // ───────────── pieces that fly off and what brings them home
  shed(name: string, x: number, y: number, z: number, spin: number, r = 0.12) {
    const b = this.bones[name]; if (!b || b.parent !== this.figure) return; b.updateWorldMatrix(true, false); this.root.updateMatrix(); this.m.copy(this.root.matrix).multiply(this.figure.matrix).multiply(b.matrix); this.loose.add(b); this.m.decompose(b.position, b.quaternion, b.scale);
    const yaw = this.root.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), n = this.flying.length; this.flying.push({ b, v: new Vector3(c * x + s * z, y, -s * x + c * z), w: new Vector3(spin * (0.7 + 0.2 * (n % 3)), spin * 0.4 * (n % 2 ? 1 : -1), spin * 0.7 * (x > 0 ? -1 : 1)), age: 0, r, hops: 0 });
  }
  /** Stays where it is, without him. */
  leaveBehind(name: string) { this.shed(name, 0, 0, 0, 0); const l = this.flying[this.flying.length - 1]; if (l?.b === this.bones[name]) l.hops = 9; }
  home() { for (const l of this.flying) { this.figure.add(l.b); l.b.scale.setScalar(1); } this.flying.length = 0; }
  private fly(dt: number) {
    for (const l of this.flying) {
      l.age += dt; const p = l.b.position; if (l.hops > 3) continue; l.v.y -= 13 * dt; p.addScaledVector(l.v, dt); const w = l.w.length(); if (w > 0.01) l.b.quaternion.premultiply(this.q2.setFromAxisAngle(this.H.copy(l.w).divideScalar(w), w * dt)); if (p.y < l.r && l.v.y < 0) { p.y = l.r; l.v.y *= -0.42; l.v.x *= 0.6; l.v.z *= 0.6; l.w.multiplyScalar(0.55); if (l.v.y < 1) { l.hops = 9; } l.hops++; }
      if (l.age > 1.5) l.b.scale.multiplyScalar(Math.exp(-dt * 7));
    }
  }
  /** A place on a bone -> the world. */
  world(out: Vector3, b?: Object3D) { if (b && b.parent !== this.figure) { b.updateWorldMatrix(true, false); return out.applyMatrix4(b.matrixWorld); } if (b) { b.updateMatrix(); out.applyMatrix4(b.matrix); } this.figure.updateWorldMatrix(true, false); return out.applyMatrix4(this.figure.matrixWorld); }
}
export const makeFigure = async (M: Measures) => new Figure(await loadModel(M.model), M);

/** A hat that belongs to somebody larger: it stays behind in every jump of the head, falls back and hops once. */
export class Hat {
  y = 0; private v = 0; readonly nod = springy(0, 130, 6); readonly tip = springy(0, 130, 6); readonly turn = springy(0, 60, 6);
  reset() { this.y = this.v = 0; }
  toss(up: number, side = 0) { this.v = Math.max(this.v, up); this.tip.kick(side); this.nod.kick(-up * 0.8); }
  update(f: Figure, dt: number, high = 0.6) {
    this.nod.to(0, dt); this.tip.to(0, dt); this.turn.to(0, dt); const h = Math.min(dt, 0.05); if (this.y > 0.0005 || this.v > 0 || f.fall < -1.4) { this.v -= 16 * h; this.y += (this.v - clamp(f.fall, -5, 3) * 0.8) * h; if (this.y <= 0) { this.y = 0; if (this.v < -1.3) { this.v *= -0.3; this.nod.kick(this.v * 2); f.jolt.squash.kick(-0.5); } else this.v = 0; } if (this.y > high) { this.y = high; this.v = Math.min(this.v, 0); } }
  }
}
/** Something that hangs or stands and lags behind: a direction on a spring. */
export class Sway {
  readonly d = new Vector3(0, -1, 0); private readonly s = new Vector3();
  to(goal: Vector3, stiff: number, loosen: number, dt: number, fresh: boolean) { const { d, s } = this; if (fresh) { d.copy(goal).normalize(); s.set(0, 0, 0); return d; } dt = Math.min(dt, 0.05); for (let n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n; n-- > 0;) { s.x += ((goal.x - d.x) * stiff - s.x * loosen) * h; s.y += ((goal.y - d.y) * stiff - s.y * loosen) * h; s.z += ((goal.z - d.z) * stiff - s.z * loosen) * h; d.addScaledVector(s, h); } return d.normalize(); }
}
/** White of a blow that has landed, 0..1. */
export const flash = (ms: number) => (ms < 45 ? 0.62 : ms < 400 ? 0.62 * Math.exp(-(ms - 45) / 34) : 0);
/** 0..1 gold: danger, seconds before and just after the touch. */
export const danger = (g: Recruit) => (g.act === 'warn' ? ease(g.since / 0.18) : g.act === 'strike' ? clamp01(1 - (g.since - 0.12) / 0.15) : 0);
/** Seconds until the blow lands, below 0 after it; the whole warning. */
export const until = (g: Recruit, fly: number) => (g.act === 'warn' ? g.left : g.left > 0 ? g.left : fly - g.since);
/** Has the hero just been hit by him: then he is sorry. */
export const oops = (v: RoadView, g: Recruit) => g.act === 'idle' && v.hero.act === 'hurt';
export { bump, clamp, clamp01, damp, ease };
