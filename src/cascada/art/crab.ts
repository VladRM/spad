/**
 * The emerald crab on the waterfall. Model: blender/crab.py; the way he moves (every number on its own spring, two-bone legs, a claw told where its middle is) comes from src/joc/art/crab.ts, his moods are of this level:
 *   chase (paddles in the foam, looks up), laugh, bonk; climb (paw over paw), slide (on his behind, legs up, claws up, mouth open), air (runs on nothing, looks down, sees it), jet, dance, wheel (hugs it), splash, beaten (one eye out of the water, a claw held out)
 */
import { Color, Group, Matrix4, Object3D, Quaternion, Vector3, type Mesh, type MeshStandardMaterial } from 'three';
import { bump, clamp01, damp, ease, lerp, loadModel, springy, type Model } from '../../comun/load.ts';
import type { CascadeEvent, CascadeView, CrabAct } from '../types.ts';
import type { Air } from '../view/part.ts';

/** Claw: middle x (outwards), y, z; roll (+ = the opening turns downwards); jaw (+ = open); yaw (+ = turned inwards); size. */
const CLAW = { x: 3.25, y: 4.1, z: 0.95, roll: 0, jaw: 0, yaw: 0.12, size: 1 };
const BODY = { x: 0, drop: 0, z: 0, pitch: 0, yaw: 0, bank: 0, lid: 0.42, angry: 0, lookX: 0.16, lookY: 0, wide: 0, stalkX: 0, stalkZ: 0, splay: 0, hop: 0, light: 0, /** legs up in the air */ kick: 0 };
type Claw = typeof CLAW; type Body = typeof BODY;
/** His size in the climb and in the last part, against the model (which is about 10 wide). */
const SIZE = { chase: 0.62, top: 0.76 };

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

export class CrabRig {
  readonly root = new Group(); private readonly m: Model; private readonly n: Record<string, Object3D>; private readonly body = flex(BODY); private readonly right = flex(CLAW); private readonly left = flex(CLAW); private readonly sway = springy(0, 70, 4); private readonly nod = springy(0, 70, 4); private readonly legs; private readonly rest; private act: CrabAct | null = null; private gait = 0; private tilt = 0; private turn = 0; private size = SIZE.chase; private lost = 0; private away = 0; private flash = 0; private readonly paint: MeshStandardMaterial[] = [];
  constructor(m: Model) {
    this.m = m; const n = this.n = Object.fromEntries(m.names.map((k) => [k, m.part(k)])), body = m.rest('body'), arm = m.rest('arm_R').clone(); this.root.add(m.root); this.root.name = 'crab';
    this.rest = { body, arm, reach: m.rest('claw_R').x - arm.x, middle: m.rest('spark_R') };
    this.legs = [0, 1, 2].flatMap((i) => [1, -1].map((s) => ({ i, s, ...makeLeg(n[`leg${i}_${s > 0 ? 'R' : 'L'}`], n[`shin${i}_${s > 0 ? 'R' : 'L'}`], n[`foot${i}_${s > 0 ? 'R' : 'L'}`], body) })));
    const own = new Map<unknown, MeshStandardMaterial>(); m.root.traverse((o) => { const x = o as Mesh, old = x.material as MeshStandardMaterial; if (!x.isMesh || !old?.isMeshStandardMaterial) return; let c = own.get(old); if (!c) { c = old.clone(); c.onBeforeCompile = old.onBeforeCompile; c.customProgramCacheKey = old.customProgramCacheKey; own.set(old, c); if (old.name === 'paint') this.paint.push(c); } x.material = c; });
  }
  reset() { this.act = null; this.tilt = this.turn = this.flash = 0; this.root.visible = false; }
  onEvent(e: CascadeEvent) { if (e.type === 'clang') { this.nod.kick(-9); this.sway.kick(e.side * 9); this.flash = 1; } else if (e.type === 'crab' && e.what === 'bonk') { this.nod.kick(8); this.flash = 0.6; } else if (e.type === 'slide') this.nod.kick(-4); }
  update(v: CascadeView, a: Air, dt: number) {
    const c = v.crab, t = a.t, shown = c.act !== 'hidden'; this.root.visible = shown; a.crab.shown = shown; if (!shown) { this.act = null; return; }
    const { n, body, right, left, sway, nod } = this, bodyRest = this.rest.body, armRest = this.rest.arm, { reach, middle } = this.rest, b: Partial<Body> = {}, r: Partial<Claw> = {}, l: Partial<Claw> = {}, s = c.since, climb = v.part < 2, fresh = this.act === null; let rate = 9, ring = 0.6, mouth: 'smile' | 'oh' | 'frown' = 'smile', walk = 0, roll = 0, tilt = 0, face = 0;
    const both = (o: Partial<Claw>) => { Object.assign(r, o); Object.assign(l, o); }, wave = Math.sin(t * 6.5), hx = (v.hero.x - c.x) * 0.09; this.act = c.act; this.flash = Math.max(0, this.flash - dt * 4);
    switch (c.act) {
      case 'chase': { // paddles after him, one claw after the other, eyes on him
        const w = t * 5.4, near = clamp01(1 - (v.hero.y - c.y - 1.6) / 3.5); b.drop = 0.16 * Math.sin(t * 2.7); b.bank = 0.09 * Math.sin(w); b.x = 0.15 * Math.sin(w); b.lid = lerp(0.35, 0.1, near); b.angry = 0.45; b.lookX = -0.5; b.lookY = hx; b.pitch = -0.22; b.stalkX = -0.12; walk = 0.7;
        Object.assign(r, { x: 3.1 - 0.5 * near, y: 4.5 + 0.7 * Math.sin(w) + 0.7 * near, roll: -0.15 + 0.2 * Math.sin(w), jaw: 0.35 + 0.3 * Math.sin(w * 1.5) }); Object.assign(l, { x: 3.1 - 0.5 * near, y: 4.5 - 0.7 * Math.sin(w) + 0.7 * near, roll: -0.15 - 0.2 * Math.sin(w), jaw: 0.35 - 0.3 * Math.sin(w * 1.5) }); mouth = near > 0.5 ? 'oh' : 'smile'; break;
      }
      case 'laugh': { const beat = Math.abs(Math.sin(t * 9.5)); b.drop = 0.2 * beat - 0.1; b.pitch = -0.2; b.bank = 0.09 * Math.sin(t * 9.5); b.lid = 0.78; b.angry = -0.6; b.lookX = -0.4; b.stalkZ = 0.14 * Math.sin(t * 9.5 + 1); Object.assign(r, { x: 3, y: 4.2 + 0.35 * beat, roll: 0.2, jaw: 0.4 * beat - 0.15, yaw: 0.3 }); Object.assign(l, { x: 3, y: 4.2 + 0.35 * (1 - beat), roll: 0.2, jaw: 0.4 * (1 - beat) - 0.15, yaw: 0.3 }); rate = 18; ring = 0.7; break; }
      case 'bonk': { // stars; one claw at his head, the eyes go round
        const w = t * 3.4; roll = 1; b.drop = -0.35 + 0.3 * bump(s / 0.35); b.bank = 0.14 * Math.cos(w); b.pitch = 0.1; b.lid = 0.3; b.angry = -0.7; b.stalkZ = 0.26 * Math.sin(w + 0.9); b.stalkX = 0.15 * Math.cos(w); b.hop = climb ? 0 : bump(s / 0.4); Object.assign(r, { x: 1.7, y: 5.0, roll: 0.9, jaw: 0.1, z: 0.5 }); Object.assign(l, { x: 3.1, y: 3.4, roll: -0.35, jaw: 0.5 }); mouth = 'oh'; rate = 13; if (!climb) tilt = -c.dir * 0.3 * (1 - ease(s / 0.6)); break;
      }
      case 'enter': case 'climb': { // paw over paw, his nose to the wheel
        const w = t * (c.act === 'enter' ? 11 : 7.5); b.bank = 0.12 * Math.sin(w); b.drop = 0.12 * Math.abs(Math.cos(w)); b.lookX = -0.45; b.lookY = 0.12 * Math.sin(t); b.pitch = -0.15; b.lid = 0.3; b.angry = 0.35; b.splay = 0.4; walk = 1; Object.assign(r, { x: 2.7, y: 4.9 + 1.0 * Math.sin(w), z: 0.4, roll: -0.1, jaw: 0.3 - 0.35 * Math.sin(w) }); Object.assign(l, { x: 2.7, y: 4.9 - 1.0 * Math.sin(w), z: 0.4, roll: -0.1, jaw: 0.3 + 0.35 * Math.sin(w) }); rate = 14; face = c.dir * 0.12;
        const look = c.act === 'climb' ? clamp01(1 - s / 0.35) : 0; b.wide = look; break;
      }
      case 'slide': { // on his behind, legs in the air, both claws up: a child on a slide, against his will
        b.drop = -0.75; b.pitch = -0.32; b.kick = 1; b.wide = 1; b.lid = -0.05; b.lookY = c.dir * 0.35; b.lookX = 0.2; b.stalkZ = c.dir * 0.42; b.stalkX = 0.1; b.bank = 0.08 * Math.sin(t * 17); const w = 0.35 * Math.sin(t * 15); Object.assign(r, { x: 3.1, y: 5.5 + w, z: 0.3, roll: -0.35, jaw: 0.65, yaw: 0 }); Object.assign(l, { x: 3.1, y: 5.5 - w, z: 0.3, roll: -0.35, jaw: 0.65, yaw: 0 }); mouth = 'oh'; rate = 17; tilt = -c.dir * Math.min(c.slope, 55) * Math.PI / 180 * 0.92; break;
      }
      case 'air': { // runs on nothing; looks down; sees it
        const seen = ease((c.k - 0.45) / 0.15); walk = 1.5; this.gait += dt * 14; b.drop = 0.1 * Math.sin(t * 20); b.lookX = lerp(0, 0.75, seen); b.wide = seen; b.lid = seen ? -0.05 : 0.4; b.stalkX = 0.25 * seen; Object.assign(r, { x: 3.3, y: 4.1 + 0.75 * Math.sin(t * 19), roll: -0.4, jaw: 0.5 }); Object.assign(l, { x: 3.3, y: 4.1 + 0.75 * Math.sin(t * 19 + 1.2), roll: -0.4, jaw: 0.5 }); mouth = 'oh'; rate = 18; break;
      }
      case 'jet': b.drop = -0.5; b.pitch = 0.05; b.lid = 0.75; b.angry = -0.6; b.splay = 0.6; both({ x: 2.9, y: 3.2, z: 1.2, roll: 0.2, jaw: -0.2 }); rate = 12; break; // sits in the lift, pleased
      case 'dance': { const w = s * 7.5, d = Math.sin(w), up = clamp01(0.5 + d), snap = 0.35 * Math.abs(Math.sin(w * 2)); b.x = 0.8 * d; b.bank = -0.16 * d; b.drop = 0.22 * Math.abs(Math.cos(w)); b.lid = 0.7; b.angry = -0.6; b.stalkZ = 0.25 * d; walk = 0.6; Object.assign(r, { y: 3.6 + 1.4 * up, roll: 0.25 * d, jaw: snap }); Object.assign(l, { y: 5.0 - 1.4 * up, roll: -0.25 * d, jaw: 0.35 - snap }); rate = 16; break; }
      case 'wheel': b.drop = 0.5; b.pitch = -0.25; b.lid = 0.85; b.angry = -0.8; b.lookX = -0.3; b.bank = 0.05 * Math.sin(t * 4); both({ x: 1.9, y: 7.4, z: 0.2, roll: 0.35, jaw: -0.3, yaw: 0.3 }); rate = 13; break;
      case 'splash': b.drop = -1; b.kick = 1; b.wide = 1; b.lid = -0.05; both({ x: 3, y: 5.9, roll: -0.4, jaw: 0.6 }); mouth = 'oh'; rate = 16; break;
      case 'beaten': { // comes up slowly: first the eyes; then he holds out a claw, a little sheepish
        const give = ease((s - 1.1) / 0.6); b.drop = -0.55 + 0.05 * Math.sin(t * 2); b.pitch = 0.05; b.lid = lerp(0.1, 0.5, give); b.angry = -0.8; b.lookX = 0.35; b.bank = 0.06 * Math.sin(t * 1.6); b.stalkZ = 0.14 * Math.sin(t * 1.6); Object.assign(l, { x: 2.6, y: 2.4, z: 1.4, roll: 0.3, jaw: -0.1 }); Object.assign(r, { x: lerp(3, 2.0, give), y: lerp(2.6, 5.0 + 0.12 * wave, give), z: lerp(1, 2.6, give), roll: 0.1 * wave, jaw: 0.1, size: 1 + 0.15 * give }); mouth = 'smile'; rate = 7; break;
      }
    }
    // the claw that strikes from the side is his: that arm goes down into the foam and is gone until it is back
    const out = climb && v.claw ? v.claw.side : 0; this.away = out ? Math.min(1, this.away + dt / 0.4) : 0; if (out) { Object.assign(out > 0 ? r : l, { x: 3.7, y: 0.6, z: -0.8, roll: -0.5, jaw: 0 }); b.bank = (b.bank ?? 0) - 0.1 * out; b.x = (b.x ?? 0) + 0.25 * out; }
    if (fresh) for (let i = 0; i < 30; i++) { body.to(b, 20, 1, 0.03); right.to(r, 20, 1, 0.03); left.to(l, 20, 1, 0.03); }
    this.gait += dt * (c.act === 'enter' ? 26 : 15); body.to(b, rate, ring, dt); right.to(r, rate * 1.05, ring, dt); left.to(l, rate * 0.95, ring, dt); sway.to(0, dt); nod.to(0, dt);
    // where: in the climb deep in the foam; on a ramp he leans as it leans; in the pool only the upper half
    const size = climb ? SIZE.chase : SIZE.top; this.size = fresh ? size : damp(this.size, size, 6, dt); this.tilt = fresh ? tilt : damp(this.tilt, tilt, c.act === 'slide' ? 22 : 9, dt); this.turn = fresh ? face : damp(this.turn, face, 8, dt);
    let y = c.y, z = 0; if (climb) { y -= 1.5; z = -0.15; } else if (c.act === 'splash') { y = v.lip - 7.4 * ease(s / 0.45); z = 0.3; } else if (c.act === 'beaten') { y = v.lip - 7.4 + (7.4 - 1.5) * ease((s - 0.1) / 1.0); z = 1.1; } else if (c.act === 'climb' || c.act === 'enter' || c.act === 'wheel') z = -0.35;
    const x = c.act === 'beaten' ? damp(this.root.position.x, 0, 2.5, dt) : c.x; this.root.position.set(x, y, z); this.root.rotation.set(0, this.turn, this.tilt); this.root.scale.setScalar(this.size);
    for (const p of this.paint) { p.emissive.copy(WHITE); p.emissiveIntensity = this.flash * 0.28; }

    // body
    const q = body.now; 
    n.body.position.set(bodyRest.x + q.x, bodyRest.y + Math.max(-1.25, q.drop), bodyRest.z + q.z);
    n.body.rotation.set(q.pitch + nod.x * 0.3, q.yaw, q.bank + sway.x * 0.18); n.body.updateMatrix();
    // face
    for (const k of ['smile', 'oh', 'frown'] as const) n[k].visible = mouth === k;
    lids.x = q.lid; lids.z = q.angry;
    for (const d of [1, -1]) {
      const S = d > 0 ? 'R' : 'L', stalk = n[`stalk_${S}`], eye = n[`eye_${S}`], lid = n[`lid_${S}`], c = d > 0 ? right.now : left.now;
      stalk.rotation.set(q.stalkX - q.pitch * 0.5 - nod.x * 0.5, 0, q.stalkZ - q.bank * 0.6 - sway.x * 0.4); stalk.scale.y = 1 + 0.16 * q.wide; eye.scale.setScalar(1 + 0.08 * q.wide);
      eye.rotation.set(lerp(q.lookX, 0.42 * Math.sin(t * 6.5 * d), roll), lerp(q.lookY - q.yaw * 0.6, 0.42 * Math.cos(t * 6.5 * d), roll), 0);
      lid.rotation.set(lids.x, 0, d * lids.z); lid.scale.setScalar(1 + 0.08 * q.wide);
      // claw: middle -> wrist -> arm. The middle is given for a body at rest height; it takes over most of the body's drop.
      const cos = Math.cos(c.roll), sin = Math.sin(c.roll);
      wrist.set(c.x - (middle.x * cos - middle.y * sin) * c.size, c.y - q.drop * 0.85 - (middle.x * sin + middle.y * cos) * c.size, c.z).sub(bodyRest); wrist.x *= d;
      const claw = n[`claw_${S}`]; claw.visible = n[`arm_${S}`].visible = !(climb && v.claw?.side === d && this.away >= 1); claw.position.copy(wrist); claw.rotation.set(0, -d * c.yaw, d * c.roll); claw.scale.setScalar(c.size);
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
    // golden plates that came off in the last part, the big ones first
    if (this.lost !== c.plates) this.lost = c.plates; for (let i = 0; i < 7; i++) n[`plate_${i}`].visible = i >= c.plates * 2; for (let i = 0; i < 4; i++) n[`extra_${i}`].visible = c.plates < 4;
    this.root.updateWorldMatrix(true, true); a.crab.head.set(0, 5.6, 0.4).applyMatrix4(this.root.matrixWorld);
  }
  /** Where a golden plate sits now. */
  plate(i: number, o: Vector3) { return this.n[`plate_${i % 7}`].getWorldPosition(o); }
}
const WHITE = new Color('#FFFFFF'), wrist = new Vector3(), foot = new Vector3(), from = new Vector3(), axis = new Vector3(), X = new Vector3(1, 0, 0), tmp = new Vector3(), lids = { x: 0, z: 0 };
export const makeCrabRig = async () => new CrabRig(await loadModel('crab'));
