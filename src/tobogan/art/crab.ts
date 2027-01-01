/**
 * The emerald crab on the slide. Model: blender/crab_smarald.py, painted by emerald.ts; the way he moves (every number on its own spring, two-bone legs, a claw told where its middle is) is the one of src/cascada/art/crab.ts, copied because there it belongs to the rules of the waterfall. His moods here:
 *   slide (paddles backwards before the hero), laugh; slam, reach, shove, throw (each one a big shape of its own before anything comes); swat; dizzy, nose; fly (over a step, legs in the air); beaten, gift
 * Armour that is struck off flies away as itself and stays off.
 */
import { Group, Matrix4, Object3D, Quaternion, Vector3, type Mesh, type MeshStandardMaterial } from 'three';
import { bump, clamp01, damp, ease, lerp, loadModel, springy, type Model } from '../../comun/load.ts';
import type { CrabAct, SlideEvent, SlideView } from '../types.ts';
import type { Air } from '../view/part.ts';
import { blow, emerald, halos } from './emerald.ts';

/** Against the model, which is about 10 wide. */
export const SIZE = 0.95;
/** Claw: middle x (outwards), y, z; roll (+ = the opening turns downwards); jaw (+ = open); yaw (+ = turned inwards); size. */
const CLAW = { x: 3.35, y: 4.3, z: 0.95, roll: 0, jaw: 0.2, yaw: 0.12, size: 1 };
const BODY = { x: 0, drop: 0, z: 0, pitch: 0, yaw: 0, bank: 0, lid: 0.42, angry: 0, lookX: 0.16, lookY: 0, wide: 0, stalkX: 0, stalkZ: 0, splay: 0, hop: 0, light: 0, /** legs up in the air */ kick: 0 };
type Claw = typeof CLAW; type Body = typeof BODY;
/** In this order his armour goes: small ones, legs, shoulders, claws, the belly last. */
const ORDER = ['extra_2', 'extra_3', 'extra_0', 'extra_1', 'plate_5', 'plate_6', 'plate_3', 'plate_4', 'plate_1', 'plate_2', 'plate_0'];

/** Named numbers on springs. rate as in damp(); ring: 1 = no overshoot, 0.4 = bouncy. */
function flex<K extends string>(start: Record<K, number>) {
  const now = { ...start }, speed = {} as Record<K, number>; for (const k in start) speed[k] = 0;
  return { now, to(target: Partial<Record<K, number>>, rate: number, ring: number, dt: number) {
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (const k in now) { const goal = target[k] ?? start[k]; for (let i = 0; i < n; i++) { speed[k] += ((goal - now[k]) * rate - 2 * ring * speed[k]) * rate * h; now[k] += speed[k] * h; } }
  } };
}

/** One leg: hip on the body, foot on the ground, knee in between, always in the plane it was modelled in. */
function makeLeg(leg: Object3D, shin: Object3D, foot: Object3D, body: Vector3) {
  const hip0 = leg.position.clone(), knee0 = hip0.clone().add(shin.position), foot0 = knee0.clone().add(foot.position);
  const l1 = shin.position.length(), l2 = foot.position.length(), hipLocal = hip0.clone().sub(body), pole0 = knee0.clone().sub(hip0);
  const e = new Vector3(), n = new Vector3(), knee = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3(), m = new Matrix4(), hip = new Vector3(), side = new Vector3();
  const frame = (dir: Vector3, out: Quaternion) => { x.copy(dir).normalize(); z.copy(side).addScaledVector(x, -side.dot(x)).normalize(); y.crossVectors(z, x); return out.setFromRotationMatrix(m.makeBasis(x, y, z)); };
  const legInv = new Quaternion(), shinInv = new Quaternion(), q = new Quaternion(), q2 = new Quaternion(), t = new Vector3();
  const solve = (f: Vector3) => {                          // fills knee and side
    e.copy(f).sub(hip); const d = Math.min(e.length(), (l1 + l2) * 0.998); e.normalize();
    n.copy(pole0).addScaledVector(e, -pole0.dot(e)).normalize(); side.crossVectors(e, n);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d); knee.copy(hip).addScaledVector(e, a).addScaledVector(n, Math.sqrt(Math.max(0, l1 * l1 - a * a)));
  };
  hip.copy(hip0); solve(foot0);
  frame(t.copy(knee0).sub(hip0), legInv).invert(); frame(t.copy(foot0).sub(knee0), shinInv).invert();
  return { foot0, move(bodyM: Matrix4, target: Vector3) {
    hip.copy(hipLocal).applyMatrix4(bodyM); solve(target);
    leg.position.copy(hip); leg.quaternion.copy(frame(t.copy(knee).sub(hip), q)).multiply(legInv);
    frame(t.copy(target).sub(knee), q2).multiply(shinInv); shin.quaternion.copy(leg.quaternion).invert().multiply(q2);
  } };
}

interface Bit { o: Object3D; v: Vector3; w: Vector3; age: number }
export class CrabRig {
  readonly root = new Group(); readonly bits = new Group(); private readonly m: Model; private readonly n: Record<string, Object3D>; private readonly body = flex(BODY); private readonly right = flex(CLAW); private readonly left = flex(CLAW); private readonly sway = springy(0, 70, 4); private readonly nod = springy(0, 70, 4); private readonly legs; private readonly rest; private act: CrabAct | null = null; private gait = 0; /** When he was struck, by the real clock: the picture almost stands still then, and a flash must not. */ private struck = -1e9; private off = 0; private readonly lamps; private readonly flying: Bit[] = []; private turn = 0;
  constructor(m: Model) {
    this.m = m; const n = this.n = Object.fromEntries(m.names.map((k) => [k, m.part(k)])), body = m.rest('body'), arm = m.rest('arm_R').clone(); this.root.add(m.root); this.root.name = 'crab'; this.root.scale.setScalar(SIZE);
    this.rest = { body, arm, reach: m.rest('claw_R').x - arm.x, middle: m.rest('spark_R') };
    this.legs = [0, 1, 2].flatMap((i) => [1, -1].map((s) => ({ i, s, ...makeLeg(n[`leg${i}_${s > 0 ? 'R' : 'L'}`], n[`shin${i}_${s > 0 ? 'R' : 'L'}`], n[`foot${i}_${s > 0 ? 'R' : 'L'}`], body) })));
    const own = new Map<unknown, MeshStandardMaterial>(); m.root.traverse((o) => { const x = o as Mesh, old = x.material as MeshStandardMaterial; if (!x.isMesh || !old?.isMeshStandardMaterial) return; let c = own.get(old); if (!c) own.set(old, c = emerald(old.name)); x.material = c; });
    this.lamps = halos([0, 1, 2].map((i) => m.rest(`light_${i}`)), [0.5, 0.3, 0.3]); n.body.add(this.lamps.mesh);
  }
  reset() { this.act = null; this.struck = -1e9; this.off = -1; for (const b of this.flying) b.o.removeFromParent(); this.flying.length = 0; }
  onEvent(e: SlideEvent) {
    if (e.type === 'hit') { this.nod.kick(e.last ? -15 : -9); this.sway.kick(e.n % 2 ? 9 : -9); this.strike(this.piece(e.piece, tmp)); } else if (e.type === 'bonk') { this.nod.kick(-14); this.strike(this.n.smile.getWorldPosition(tmp)); } else if (e.type === 'swat') this.nod.kick(6); else if (e.type === 'splash') this.nod.kick(9); else if (e.type === 'go' && e.what === 'wave') this.nod.kick(8);
  }
  private strike(at: Vector3) { this.struck = performance.now(); blow.value.set(at.x, at.y, at.z + 0.3, 1); }
  /** One piece flies off as itself. */
  private pop(i: number, great: boolean) {
    const from = this.n[ORDER[i]]; from.visible = true; from.updateWorldMatrix(true, false); const o = from.clone(true); from.matrixWorld.decompose(o.position, o.quaternion, o.scale); o.visible = true; from.visible = false; this.bits.add(o); const s = Math.sign(o.position.x - this.root.position.x) || 1;
    this.flying.push({ o, v: new Vector3(s * (3 + Math.random() * 4), 6 + Math.random() * 4, great ? 1 : 2.5 + Math.random() * 2), w: new Vector3(Math.random() * 14 - 7, Math.random() * 10 - 5, s * -9), age: 0 });
  }
  update(v: SlideView, a: Air, dt: number) {
    const c = v.crab, t = a.t, { n, body, right, left, sway, nod } = this, bodyRest = this.rest.body, armRest = this.rest.arm, { reach, middle } = this.rest, b: Partial<Body> = {}, r: Partial<Claw> = {}, l: Partial<Claw> = {}, s = c.since, k = c.k, fresh = this.act === null, pool = v.end < Infinity; let rate = 9, ring = 0.6, mouth: 'smile' | 'oh' | 'frown' = 'smile', walk = pool ? 0.35 : 0.8, roll = 0, turn = 0;
    const both = (o: Partial<Claw>) => { Object.assign(r, o); Object.assign(l, o); }, wave = Math.sin(t * 6.5), hx = (v.hero.x - c.x) * -0.06, mine = c.side > 0 ? r : l, other = c.side > 0 ? l : r; this.act = c.act; b.lookY = -hx * 3; b.lookX = 0.22;
    switch (c.act) {
      case 'slide': case 'back': { // backwards down the water, claws out for balance, now and then a quick look behind him
        const w = t * (c.act === 'back' ? 13 : 6), look = c.act === 'slide' && Math.sin(t * 0.8) > 0.93 ? 1 : 0; b.drop = 0.12 * Math.sin(w); b.bank = 0.07 * Math.sin(w * 0.5) - 0.5 * a.way.lean * 0.1; b.lid = 0.35; b.angry = 0.4; b.lookY = look ? 1.1 : b.lookY; b.pitch = c.act === 'back' ? -0.22 : -0.05; walk = c.act === 'back' ? 1.4 : walk;
        Object.assign(r, { x: 3.6, y: 4.9 + 0.4 * Math.sin(w * 0.5), roll: 0.12 * Math.sin(w * 0.5), jaw: 0.25 + 0.22 * Math.sin(w * 0.7) }); Object.assign(l, { x: 3.6, y: 4.9 - 0.4 * Math.sin(w * 0.5), roll: 0.12 * Math.sin(w * 0.5), jaw: 0.25 - 0.22 * Math.sin(w * 0.7) }); if (c.act === 'back') { b.wide = 1; b.lid = 0; mouth = 'oh'; rate = 14; } break;
      }
      case 'laugh': { const beat = Math.abs(Math.sin(t * 9.5)); b.drop = 0.25 * beat - 0.1; b.pitch = -0.2; b.bank = 0.1 * Math.sin(t * 9.5); b.lid = 0.78; b.angry = -0.6; b.lookX = -0.2; b.stalkZ = 0.16 * Math.sin(t * 9.5 + 1); Object.assign(r, { x: 3.2, y: 4.4 + 0.45 * beat, roll: 0.2, jaw: 0.4 * beat - 0.15, yaw: 0.3 }); Object.assign(l, { x: 3.2, y: 4.4 + 0.45 * (1 - beat), roll: 0.2, jaw: 0.4 * (1 - beat) - 0.15, yaw: 0.3 }); rate = 18; ring = 0.7; break; }
      case 'slam': { // both claws high over his head, he rears up; then down into the water
        const up = k < 0.86, tremble = 0.12 * Math.sin(t * 40) * ease(k * 1.4); b.angry = 0.75; b.lid = 0.3; b.wide = up ? 0.6 : 0; if (up) { b.pitch = -0.34; b.drop = 0.75; b.lookX = 0.5; both({ x: 2.7, y: 7.7 + tremble, z: 0.6, roll: -0.25, jaw: 0.55, size: 1.08 }); mouth = 'oh'; rate = 9; } else { b.pitch = 0.42; b.drop = -0.65; b.z = 0.7; both({ x: 3.0, y: 0.9, z: 3.3, roll: 0.55, jaw: -0.2, size: 1.12 }); rate = 27; ring = 0.75; } b.light = up ? k : 0; break;
      }
      case 'reach': { // one claw far out at the height of the head, open; it sweeps through when the rules say so
        const o = v.things.find((q) => q.what === 'claw' && (q.state === 'warn' || q.state === 'come')), left_ = o ? o.left : -1, by = 1 / SIZE, sweep = left_ < 0.17 ? clamp01((0.17 - left_) / 0.34) : 0, near = ease(1 - (left_ - 0.17) / 0.8), X = lerp(4.5, -5.2, sweep), arm = ease(k); b.angry = 0.8; b.lid = 0.25; b.yaw = -c.side * (0.32 * arm - 0.7 * sweep); b.bank = c.side * 0.12 * arm; b.pitch = 0.16 * near; b.drop = -0.2 * near; b.light = arm;
        Object.assign(mine, { x: lerp(4.4, X, near) , y: lerp(4.4, 3.05, Math.max(near, 0.5 * arm)), z: lerp(0.8, (-0.4 - c.z) * by, near * (sweep > 0 ? 1 : 0.62)), roll: 0.5, jaw: 0.5 - 0.7 * sweep, yaw: lerp(0.1, 0.9, near), size: 1.02 }); Object.assign(other, { x: 3.2, y: 2.7, z: 1.4, jaw: 0 }); mouth = 'oh'; rate = sweep > 0 ? 34 : 12; ring = sweep > 0 ? 0.9 : 0.65; walk = 1; break;
      }
      case 'shove': { // reaches over the bank, closes his claw round the tower from inside, lifts it with his whole body, heaves it into the water
        const go = k > 0.98, lift = ease((k * 0.46 - 0.16) / 0.26); b.lookY = c.side * 0.8; b.drop = go ? -0.35 : -0.5 + 0.9 * lift; b.pitch = go ? 0.2 : -0.12 * lift; b.angry = 0.5; b.yaw = c.side * (go ? -0.3 : 0.25); b.bank = -c.side * (go ? -0.1 : 0.2); b.x = c.side * (go ? -0.2 : 0.7); Object.assign(mine, go ? { x: 2.9, y: 3.3, z: 2.9, roll: 1.9, jaw: 0.55 } : { x: 4.7, y: 2.9 + 2.4 * lift + 0.05 * Math.sin(t * 34) * (1 - lift), z: 2.2, roll: 2.5, jaw: 0.6 - 0.75 * ease(k * 3 - 0.6), yaw: 0 }); Object.assign(other, { x: 3.5, y: 5.2, jaw: 0.2 }); rate = go ? 22 : 10; mouth = go ? 'oh' : 'frown'; break;
      }
      case 'throw': { // shows the pearl between his claws, draws it to his chest, throws
        const go = k > 0.9; b.angry = 0.3; b.lid = 0.45; b.wide = 0.4; if (go) { b.pitch = 0.34; b.z = 0.6; both({ x: 2.4, y: 3.2, z: 3.4, roll: -0.2, jaw: 0.6, yaw: 0.5 }); rate = 26; mouth = 'oh'; } else { b.pitch = -0.2 * k; b.drop = -0.2 * k; both({ x: 2.05, y: 3.05, z: 2.0 - 0.3 * k, roll: 0.35, jaw: 0.12, yaw: 0.75 }); rate = 11; } break;
      }
      case 'swat': { const up = ease(s / 0.12); b.pitch = -0.4; b.drop = 0.7; b.wide = 1; b.lid = 0; Object.assign(mine, { x: 1.6, y: lerp(3, 8, up), z: 1.6, roll: -0.7, jaw: 0.3, size: 1.12 }); Object.assign(other, { x: 3.6, y: 3.2 }); b.lookX = -0.6; mouth = 'oh'; rate = 22; break; }
      case 'nose': case 'dizzy': case 'beaten': { // stars before his eyes; the face lies low and open before the hero, the claws hang out to the sides
        const w = t * 3.4; roll = c.act === 'nose' && s < 0.5 ? 0 : 1; b.drop = -0.85 + 0.35 * bump(s / 0.4); b.pitch = 0.2 + 0.06 * Math.sin(w * 0.7); b.bank = 0.1 * Math.cos(w); b.lid = 0.25; b.angry = -0.7; b.stalkZ = 0.3 * Math.sin(w + 0.9); b.stalkX = 0.18 * Math.cos(w); b.hop = bump(s / 0.45); b.splay = 0.7; b.kick = 0.55 * bump(s / 0.5); both({ x: 4.1, y: 1.9 + 0.15 * Math.sin(w), z: 0.6, roll: 0.3, jaw: 0.45, yaw: -0.2 }); mouth = c.act === 'beaten' ? 'frown' : 'oh'; rate = 12; walk = 0; break;
      }
      case 'fly': b.drop = 0.2; b.kick = 1; b.wide = 1; b.lid = -0.05; b.lookX = 0.7; b.pitch = -0.2; b.stalkZ = 0.2 * Math.sin(t * 17); both({ x: 3.5, y: 6.4 + 0.5 * Math.sin(t * 19), roll: -0.4, jaw: 0.65 }); mouth = 'oh'; rate = 17; walk = 0; break;
      case 'gift': { const give = ease((s - 0.2) / 0.6); b.drop = -0.3 + 0.05 * Math.sin(t * 2); b.pitch = 0.08; b.lid = lerp(0.2, 0.55, give); b.angry = -0.8; b.lookX = 0.4; b.bank = 0.06 * Math.sin(t * 1.6); b.stalkZ = 0.14 * Math.sin(t * 1.6); Object.assign(l, { x: 3.2, y: 2.7, z: 1.2, roll: 0.3, jaw: 0 }); Object.assign(r, { x: lerp(3, 1.5, give), y: lerp(2.6, 2.7 + 0.12 * wave, give), z: lerp(1, 3.0, give), roll: 0.1 * wave, jaw: 0.15 }); rate = 7; walk = 0; break; }
    }
    if (fresh) for (let i = 0; i < 30; i++) { body.to(b, 20, 1, 0.03); right.to(r, 20, 1, 0.03); left.to(l, 20, 1, 0.03); }
    this.gait += dt * (c.act === 'back' ? 26 : 13); body.to(b, rate, ring, dt); right.to(r, rate * 1.05, ring, dt); left.to(l, rate * 0.95, ring, dt); sway.to(0, dt); nod.to(0, dt); this.turn = fresh ? turn : damp(this.turn, turn, 8, dt);
    const deep = pool ? (c.z < -6 ? -0.5 : -0.12) : -0.25; this.root.position.set(c.x + a.way.x(c.z), a.way.y(c.z) + c.y + deep + 0.07 * Math.sin(t * 2.3), c.z); this.root.rotation.set(0, this.turn + a.way.u.bend.value.x * -c.z * 0.8, 0); blow.value.w = clamp01(1 - (performance.now() - this.struck) / 120); this.lamps.k.value = 0.3 + 0.08 * Math.sin(t * 3.1) + 0.2 * clamp01(b.angry ?? 0);

    // body
    const q = body.now;
    n.body.position.set(bodyRest.x + q.x, bodyRest.y + Math.max(-1.3, q.drop), bodyRest.z + q.z);
    n.body.rotation.set(q.pitch + nod.x * 0.3, q.yaw, q.bank + sway.x * 0.18); n.body.updateMatrix();
    // face
    for (const k of ['smile', 'oh', 'frown'] as const) n[k].visible = mouth === k;
    const wink = (t % 3.7) / 0.17; lids.x = lerp(q.lid, 1.15, roll ? 0 : bump(wink)); lids.z = q.angry * (1 - 0.8 * (roll ? 0 : bump(wink)));
    for (const d of [1, -1]) {
      const S = d > 0 ? 'R' : 'L', stalk = n[`stalk_${S}`], eye = n[`eye_${S}`], lid = n[`lid_${S}`], c = d > 0 ? right.now : left.now;
      stalk.rotation.set(q.stalkX - q.pitch * 0.5 - nod.x * 0.5, 0, q.stalkZ - q.bank * 0.6 - sway.x * 0.4); stalk.scale.y = 1 + 0.16 * q.wide; eye.scale.setScalar(1 + 0.08 * q.wide);
      eye.rotation.set(lerp(q.lookX, 0.42 * Math.sin(t * 6.5 * d), roll), lerp(q.lookY - q.yaw * 0.6, 0.42 * Math.cos(t * 6.5 * d), roll), 0);
      lid.rotation.set(lids.x, 0, d * lids.z); lid.scale.setScalar(1 + 0.08 * q.wide);
      // claw: middle -> wrist -> arm. The middle is given for a body at rest height; it takes over most of the body's drop.
      const cos = Math.cos(c.roll), sin = Math.sin(c.roll);
      wrist.set(c.x - (middle.x * cos - middle.y * sin) * c.size, c.y - q.drop * 0.85 - (middle.x * sin + middle.y * cos) * c.size, c.z).sub(bodyRest); wrist.x *= d;
      const claw = n[`claw_${S}`]; claw.position.copy(wrist); claw.rotation.set(0, -d * c.yaw, d * c.roll); claw.scale.setScalar(c.size);
      n[`jaw_${S}`].rotation.z = -d * Math.max(-0.42, c.jaw);
      const arm = n[`arm_${S}`]; from.set(armRest.x * d, armRest.y, armRest.z); axis.copy(wrist).sub(from); const len = axis.length();
      arm.quaternion.setFromUnitVectors(tmp.copy(X).multiplyScalar(d), axis.divideScalar(len)); arm.scale.set(len / reach, 1, 1);
      const spark = n[`spark_${S}`], glow = clamp01(q.light) * 1; spark.visible = glow > 0.04;
      spark.scale.setScalar(glow * (1.15 + 0.08 * Math.sin(t * 31)));
    }
    // legs
    for (const g of this.legs) {
      const step = this.gait + g.i * 2.1 + (g.s > 0 ? 0 : 1.6);
      foot.copy(g.foot0); foot.x += g.s * 0.28 * q.splay + 0.45 * walk * Math.cos(step); foot.z += 0.2 * q.splay * (1 - g.i);
      foot.y += Math.max(0, 0.42 * q.hop * (g.i === 1 ? 0.8 : 1)) + 0.45 * walk * Math.max(0, Math.sin(step));
      foot.y += q.kick * (0.75 + 0.35 * Math.sin(t * 13 + g.i * 1.9 + (g.s > 0 ? 0 : 1.1))) * 1.5; foot.z += q.kick * 1.3;     // legs up in the air, kicking
      g.move(n.body.matrix, foot);
    }
    // armour: what the rules have taken off flies away; after a new beginning it is simply gone
    if (this.off < 0) this.off = c.off; const many = c.off - this.off; while (this.off < c.off) this.pop(this.off++, many > 1); this.off = c.off; ORDER.forEach((name, i) => { n[name].visible = i >= c.off; });
    for (let i = this.flying.length; i--;) { const f = this.flying[i]; f.age += dt; f.v.y -= 17 * dt; f.o.position.addScaledVector(f.v, dt); f.o.position.z += v.speed * 0.35 * dt; f.o.rotation.x += f.w.x * dt; f.o.rotation.y += f.w.y * dt; f.o.rotation.z += f.w.z * dt; if (f.age > 2.4) { f.o.removeFromParent(); this.flying.splice(i, 1); } }
    this.root.updateWorldMatrix(true, true); const A = a.crab; A.root.copy(this.root.position); A.head.set(0, 5.6, 0.4).applyMatrix4(this.root.matrixWorld); n.smile.getWorldPosition(A.nose); n.spark_L.getWorldPosition(A.claws[0]); n.spark_R.getWorldPosition(A.claws[1]);
  }
  /** Where piece i sits now, or sat. */
  piece(i: number, o: Vector3) { return this.n[ORDER[Math.max(0, i) % ORDER.length]].getWorldPosition(o); }
}
const wrist = new Vector3(), foot = new Vector3(), from = new Vector3(), axis = new Vector3(), X = new Vector3(1, 0, 0), tmp = new Vector3(), lids = { x: 0, z: 0 };
export const makeCrabRig = async () => new CrabRig(await loadModel('tobogan/crab'));
