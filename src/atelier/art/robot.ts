/**
 * The robot, built of what the player cuts. Joints as in blender/dummy.py; every piece hangs in its joint by its own middle and keeps for ever what went wrong: the corner that was cut off (the very plane of the blow), a turn and a shortening (sim.ts, shape()).
 * What sits on a crooked piece leans with it, by a share, so that he stays standing. What is still missing is drawn as a dashed golden outline.
 *   robot.update(view, t, dt);   robot.place(piece, out)  = where the piece will sit, for its way there;   robot.dress(piece, errs)  = cuts its geometry once
 */
import { BoxGeometry, BufferGeometry, CircleGeometry, Color, Shape, ShapeGeometry, CylinderGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Quaternion, TorusGeometry, Vector3, type Object3D } from 'three';
import { bump, clamp01, damp, ease, pose, springy, srgb } from '../../comun/load.ts';
import { slice } from '../../titan/art/slice.ts';
import { shape } from '../sim.ts';
import { HEART, SCALE, WORK } from '../tuning.ts';
import { PIECES, type AtelierEvent, type AtelierView, type Piece } from '../types.ts';
import type { Pieces } from './pieces.ts';
import { ghost, ghostCore, join, makeSkin, tint, type Skin } from './skin.ts';

const RAD = Math.PI / 180, SPEC = Object.fromEntries([...WORK[0], ...WORK[1], HEART].map((b) => [b.piece, b.lines])) as unknown as Record<Piece, { out: number; d: number }[]>;
/** Parent joint and place in it (units of the model). */
const ON: Record<Piece, [Piece | null, string | null]> = { base: [null, 'base'], foot_R: ['base', 'foot_R'], foot_L: ['base', 'foot_L'], spring: ['base', 'spring'], body: ['base', 'body'], arm_R: ['body', 'arm_R'], arm_L: ['body', 'arm_L'], hand_R: ['arm_R', 'hand_R'], hand_L: ['arm_L', 'hand_L'], head: ['body', 'head'], ear_R: ['head', 'plate_3'], ear_L: ['head', 'plate_4'], lamp: ['head', 'lamp'], heart: ['body', null] };
const ORDER: Piece[] = ['base', 'foot_R', 'foot_L', 'spring', 'body', 'arm_R', 'arm_L', 'hand_R', 'hand_L', 'head', 'ear_R', 'ear_L', 'lamp', 'heart'];
/** The plane of a cut on a piece, seen from the front: normal and distance. The blow turned about the middle of the line. */
export function plane(l: { out: number; d: number }, err: number, n: Vector3) { const a = (l.out + err) * RAD; n.set(Math.cos(a), Math.sin(a), 0); return l.d * Math.cos(err * RAD); }

/** The same on the piece itself: a crooked blow bites deeper, or nobody would see it from afar. */
export const bite = (l: { out: number; d: number }, err: number, n: Vector3) => plane(l, err, n) - 0.004 * Math.abs(err);

const REST = { drop: 0, nod: 0, turn: 0, tilt: 0, armR: -0.85, armL: 0.85, reach: 0, lid: 0.42, angry: 0, lookX: 0.2, lookY: 0, lamp: 0.2, feet: 0, door: 0, bend: 0 };
/** What carries him leans less, so that he does not fall apart. */
const STEADY: Partial<Record<Piece, number>> = { base: 0.25, foot_R: 0.6, foot_L: 0.6, spring: 0.5, body: 0.65, arm_R: 0.7, arm_L: 0.7 };
interface Part { joint: Group; /** crooked by the cuts */ lean: Group; mesh: Mesh; skin: Skin; ghost: Mesh; own: BufferGeometry | null; key: string; turn: number; pop: number }

export interface Robot { root: Group; update(v: AtelierView, t: number, dt: number): void; onEvent(e: AtelierEvent, v: AtelierView): void; place(p: Piece, at: Vector3, q: Quaternion): void; dress(p: Piece, errs: readonly number[]): void; geometry(p: Piece): BufferGeometry; skin(p: Piece): Skin; point(what: 'head' | 'heart' | 'hand' | 'lamp', out: Vector3): Vector3; reset(): void; warm(on: boolean): void }
export function makeRobot(k: Pieces): Robot {
  const { model, cast } = k, root = new Group(), parts = {} as Record<Piece, Part>, rest = (n: string) => model.rest(n).clone().multiplyScalar(SCALE); root.name = 'robot';
  for (const p of ORDER) {
    const [parent, node] = ON[p], joint = new Group(), lean = new Group(), skin = makeSkin(), mesh = new Mesh(cast[p].geometry, skin), hint = new Mesh(k.hull[p], ghostCore), ring = new Mesh(k.hull[p], ghost), size = new Vector3(); joint.name = p; k.hull[p].computeBoundingBox(); k.hull[p].boundingBox!.getSize(size); ring.scale.set(1 + 0.15 / size.x, 1 + 0.15 / size.y, 1); hint.add(ring); ring.renderOrder = 2; mesh.castShadow = mesh.receiveShadow = true; hint.renderOrder = 1.9;
    joint.position.copy(node ? rest(node) : new Vector3(0, 0.86 * SCALE, 0.9 * SCALE)); lean.position.copy(cast[p].at); joint.add(lean); lean.add(mesh, hint); mesh.visible = false; (parent ? parts[parent].joint : root).add(joint); parts[p] = { joint, lean, mesh, skin, ghost: hint, own: null, key: '', turn: 0, pop: 0 };
  }
  // ── the face, on the head: it is alive, so it is not part of what is cut
  const face = new Group(), F = Object.fromEntries(['eye_R', 'eye_L', 'lid_R', 'lid_L', 'smile', 'oh'].map((n) => { const src = model.part(n).clone(true) as Object3D; src.position.copy(rest(n)); src.scale.setScalar(SCALE); face.add(src); return [n, src]; })) as Record<string, Object3D>;
  const turnFace = new Group(); turnFace.add(face);
  // laughing: eyes shut in two arches, the mouth wide open
  const joy = new Group(), ink = tint('#3a2030'), arch = (x: number) => ({ g: new TorusGeometry(0.17, 0.04, 6, 12, Math.PI), code: 0.6, m: new Matrix4().makeScale(1.05, 0.85, 1).setPosition(x, 0.7, 0.62), tint: ink }), lip = new Shape(); lip.moveTo(-0.36, 0.08); lip.quadraticCurveTo(0, -0.03, 0.36, 0.08); lip.bezierCurveTo(0.36, -0.42, -0.36, -0.42, -0.36, 0.08); const tongue = new CircleGeometry(0.17, 14, 0, Math.PI);
  const laugh = new Mesh(join([arch(0.32), arch(-0.32), { g: new ShapeGeometry(lip, 10), code: 0.6, m: new Matrix4().setPosition(0, 0.2, 0.56), tint: ink }, { g: new ShapeGeometry(lip, 10), code: 1, m: new Matrix4().makeScale(0.86, 0.84, 1).setPosition(0, 0.19, 0.567), tint: tint('#8c2330') }, { g: tongue, code: 1, m: new Matrix4().makeScale(1, 0.6, 1).setPosition(0, -0.1, 0.574), tint: tint('#ff7d78') }]), makeSkin()); laugh.scale.setScalar(SCALE); joy.add(laugh); face.add(joy); face.position.copy(cast.head.at).negate(); parts.head.lean.add(turnFace);
  // ── the door in his chest: a golden frame, the dark room behind it, a wooden leaf on hinges
  const chest = new Group(), leaf = new Group(), gold = tint('#e8ae3a'), box = (w: number, h: number, d: number, x: number, y: number, z: number, c: Color, code: number, rz = 0) => ({ g: new BoxGeometry(w, h, d), code, m: new Matrix4().makeRotationZ(rz).setPosition(x, y, z), tint: c }), ring = (r: number, w: number, z: number, x = 0) => ({ g: new TorusGeometry(r, w, 6, 8), code: 0.8, m: new Matrix4().makeRotationZ(Math.PI / 8).setPosition(x, 0, z), tint: gold }), disc = (r: number, d: number, z: number, c: Color, code: number, x = 0) => ({ g: new CylinderGeometry(r, r, d, 8), code, m: new Matrix4().makeRotationX(Math.PI / 2).multiply(new Matrix4().makeRotationY(Math.PI / 8)).setPosition(x, 0, z), tint: c });
  const frameSkin = makeSkin(), hole = new Mesh(new CylinderGeometry(0.47, 0.47, 0.02, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: srgb('#2a1206') })), glow = new Mesh(new CylinderGeometry(0.44, 0.44, 0.02, 24).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: srgb('#ff9a2a'), transparent: true, opacity: 0, depthWrite: false }));
  const frame = new Mesh(join([ring(0.52, 0.06, 0)]), frameSkin), R = 0.5, door = new Mesh(join([disc(R, 0.07, 0.03, tint('#8a5230'), 1, -R), box(0.05, R * 1.7, 0.02, -R * 1.35, 0, 0.075, tint('#6e3f24'), 1), box(0.05, R * 1.7, 0.02, -R * 0.65, 0, 0.075, tint('#6e3f24'), 1), ring(R, 0.05, 0.05, -R), disc(0.19, 0.1, 0.08, gold, 0.8, -R), box(0.1, 0.14, 0.12, 0.02, 0.18, 0.02, gold, 0.8), box(0.1, 0.14, 0.12, 0.02, -0.18, 0.02, gold, 0.8)]), frameSkin);
  door.castShadow = true; chest.position.set(0, 0.86 * SCALE - cast.body.at.y, 1.04 * SCALE); leaf.position.set(0.5, 0, 0.07); leaf.add(door); hole.position.z = 0.045; glow.position.z = 0.06; chest.add(hole, glow, frame, leaf); parts.body.lean.add(chest); parts.heart.joint.position.z = 1.23 * SCALE;
  const p = pose(REST), leanX = springy(0, 90, 5), leanZ = springy(0, 90, 5), hop = springy(0, 210, 9), a = new Vector3(), n = new Vector3(); let warm = false, side = 1, low = -0.5;

  function dress(id: Piece, errs: readonly number[]) {
    const x = parts[id], key = errs.join(); if (x.key === key) return; x.key = key; x.own?.dispose(); x.own = null; let g = cast[id].geometry;
    errs.forEach((err, i) => { if (!err) return; const d = bite(SPEC[id][i]!, err, n), s = slice(g, n, d); if (!s) return; s.front.dispose(); s.face.dispose(); if (g !== cast[id].geometry) g.dispose(); g = s.back; });
    if (g !== cast[id].geometry) { x.own = g; g.computeBoundingSphere(); } x.mesh.geometry = g; const f = shape(errs); x.turn = f.turn * RAD * (STEADY[id] ?? 1); x.lean.scale.set(1, 1 - f.short, 1);
  }
  function reset() { for (const id of PIECES) { dress(id, []); parts[id].mesh.visible = false; } low = -0.5; for (const s of [leanX, leanZ, hop]) while (Math.abs(s.x) > 1e-3) s.to(0, 0.1); }

  function update(v: AtelierView, t: number, dt: number) {
    const r = v.robot, s = r.since, want: Partial<typeof REST> = {}, on = (id: Piece) => r.pieces[id].on || warm, all = on('lamp'); let rate = 9, lx = 0, lz = 0, open = false, y = 0;
    for (const id of ORDER) { const x = parts[id], f = r.pieces[id]; if (f.errs.length || f.on) dress(id, f.errs); else if (x.key) dress(id, []); x.mesh.visible = on(id); x.ghost.visible = !on(id) && id !== 'heart' && v.part < 2; x.skin.u.heat.value = f.on ? 0.3 + 0.7 * Math.exp(-f.since * 1.2) : 1; x.skin.u.gold.value = f.on ? Math.exp(-f.since * 5) : 0; x.skin.u.flash.value = f.on ? 0.28 * Math.exp(-f.since * 8) : 0;
      x.pop = f.on ? 1 + 0.3 * bump(f.since / 0.28) : 1; x.lean.rotation.set(0, 0, on(id) ? x.turn : 0); const short = 1 - shape(f.errs).short; x.lean.scale.set(x.pop, x.pop * short, x.pop); }
    // a child stands on what is under it: a share of its crookedness goes on
    const share = (id: Piece) => (on(id) ? parts[id].turn * 0.35 : 0);
    turnFace.visible = on('head'); chest.visible = on('body');
    switch (r.mood) {
      case 'asleep': {                                                            // what is there already plays a little: a foot taps, a hand waves
        want.lid = 1.2; want.lamp = 0; want.nod = 0.22; want.drop = 0.015 * Math.sin(t * 2); want.armR = -1.05; want.armL = 1.05; const fresh = PIECES.find((id) => r.pieces[id].on && r.pieces[id].since < 1.6 && r.pieces[id].since > 0), u = fresh ? r.pieces[fresh].since : 0;
        if (fresh === 'hand_R' || fresh === 'arm_R') want.armR = 0.6 + 0.4 * Math.sin(u * 16); if (fresh === 'hand_L' || fresh === 'arm_L') want.armL = -0.6 - 0.4 * Math.sin(u * 16); if (fresh === 'spring' || fresh === 'body') want.drop = 0.12 * Math.sin(u * 14) * Math.exp(-u * 1.5); if (fresh === 'head') { want.turn = 0.4 * Math.sin(u * 7); want.lid = 0.7; } rate = 14; break; }
      case 'wake': want.lid = s < 0.5 ? 1.2 : s < 0.62 ? 0.3 : s < 0.75 ? 1.2 : 0; want.lamp = 1; want.nod = s < 0.5 ? 0.2 : -0.12; want.turn = 0.35 * Math.sin(s * 7) * bump((s - 0.4) / 0.8); want.armR = s > 0.7 ? 0.7 : -1; want.armL = -want.armR; open = s > 0.7 && s < 1.3; rate = 18; break;
      case 'laugh': y = 0.3 * Math.abs(Math.sin(t * 5)); want.drop = 0.07 * Math.abs(Math.sin(t * 9)) - 0.03; want.lid = 0.85; want.nod = -0.14; want.tilt = 0.12 * Math.sin(t * 4.5); want.armR = 0.35 + 0.45 * Math.sin(t * 7); want.armL = -0.35 + 0.45 * Math.sin(t * 7); want.reach = 0.35; want.lamp = 0.6; rate = 16; break;
      case 'throw': { const go = clamp01(s / 0.16), back = ease((s - 0.18) / 0.25); want.lid = 0.1; const arm = 1.05 - 1.5 * ease(go) * (1 - back); if (side > 0) { want.armR = arm; want.armL = 0.2; } else { want.armL = -arm; want.armR = -0.2; } want.reach = 1.1 * bump(s / 0.4); want.turn = side * 0.35 * bump(s / 0.4); want.drop = 0.14 * bump(s / 0.35); y = 0.5 * bump(s / 0.42); want.lamp = 1; lx = 0.18 * bump(s / 0.35); rate = 28; break; }
      case 'dizzy': lx = 0.08 * Math.sin(t * 5); lz = 0.2 * Math.cos(t * 5); want.tilt = 0.3 * Math.sin(t * 5 + 0.8); want.armR = 0.2 + 0.25 * Math.sin(t * 5); want.armL = -0.2 + 0.25 * Math.sin(t * 5 + 1); want.lid = 0.2; want.lookX = 0.5 * Math.sin(t * 10); want.lookY = 0.5 * Math.cos(t * 10); rate = 14; open = true; break;
      case 'kneel': { const k_ = ease(s / 0.7), lit = v.scene === 'spark' && v.hero.raise >= 1; want.drop = -0.36 * k_; want.bend = 0.1 * k_; want.nod = lit ? -0.1 : 0.12; want.lid = v.scene === 'heart' ? 0.55 : 0.15; want.angry = -0.35; want.armR = -0.35 + 0.05 * Math.sin(t * 3); want.armL = 0.35 - 0.05 * Math.sin(t * 3); want.reach = 0.55; want.door = s > 0.45 ? 1 : 0; want.lamp = 0.25 + 0.2 * Math.sin(t * 6); want.feet = 0.5; open = s < 0.9; rate = 9; break; }
      case 'alive': y = 0.55 * Math.abs(Math.sin(s * 4.2)) * (s < 3.4 ? 1 : 0.4); want.drop = 0.1; want.lid = 0.85; want.nod = -0.2; want.tilt = 0.2 * Math.sin(s * 4.2); want.armR = 0.75 + 0.3 * Math.sin(s * 8.4); want.armL = -want.armR; want.lamp = 1.4; want.door = s < 0.7 ? 1 : 0; rate = 14; break;
    }
    if (r.mood === 'wake' && s > 1) { const h = clamp01((s - 1) / 1.4) * 3; y = 0.62 * Math.abs(Math.sin(h * Math.PI)); want.drop = -0.2 * Math.abs(Math.cos(h * Math.PI)); }
    p.to(want, rate, dt); leanX.to(lx, dt); leanZ.to(lz, dt); hop.to(0, dt); const c = p.now, stand = 0.36 * (1 - ease(v.part === 2 ? (r.mood === 'wake' ? (s - 1) / 0.5 : 1) : 0));
    low = damp(low, on('spring') ? 0 : -0.42, 7, dt); const drop = Math.max(-0.5, c.drop + hop.x) + low, J = (id: Piece) => parts[id].joint;
    root.position.set(r.x, stand + y, r.z); root.rotation.set(0, Math.atan2(-r.x, 5 - r.z) * 0.8, 0);
    const spring = parts.spring; spring.joint.scale.y = Math.max(0.2, 1 + drop / 0.55); spring.joint.rotation.set(leanX.x * 0.6, 0, -leanZ.x * 0.6 + share('base'));
    J('foot_R').rotation.set(-0.75 * c.feet, 0, share('base')); J('foot_L').rotation.copy(J('foot_R').rotation); { const f = PIECES.find((id) => (id === 'foot_R' || id === 'foot_L') && r.pieces[id].on && r.pieces[id].since < 1.5); if (f) J(f).rotation.x -= 0.5 * Math.abs(Math.sin(r.pieces[f].since * 11)) * (1.5 - r.pieces[f].since) / 1.5; }
    const lost = (id: Piece) => r.pieces[id].errs.reduce((m, e) => Math.max(m, Math.abs(e)), 0) / 35, sag = on('spring') ? 0.2 * lost('spring') + 0.12 * lost('body') : 0, b = J('body'); b.position.copy(a.copy(model.rest('body'))).multiplyScalar(SCALE); b.position.x += leanZ.x * 0.3; b.position.y += drop * SCALE - sag; b.position.x -= Math.sin(parts.spring.turn) * 0.32 * SCALE; b.position.z += leanX.x * 0.3; b.rotation.set(leanX.x + c.bend, c.turn * 0.4, -leanZ.x + share('spring') + share('base'));
    J('head').rotation.set(c.nod + leanX.x * 0.3, c.turn, -c.tilt + share('body')); J('arm_R').rotation.set(0, -c.reach, c.armR + share('body')); J('arm_L').rotation.set(0, c.reach, c.armL + share('body')); J('hand_R').rotation.z = c.armR * 0.25 + share('arm_R'); J('hand_L').rotation.z = c.armL * 0.25 + share('arm_L');
    for (const e of [F.eye_R!, F.eye_L!]) e.rotation.set(c.lookX, c.lookY, 0); F.lid_R!.rotation.set(c.lid, 0, c.angry); F.lid_L!.rotation.set(c.lid, 0, -c.angry); const glee = !open && (r.mood === 'laugh' || r.mood === 'alive' || (r.mood === 'throw' && s > 0.3)); joy.visible = glee; for (const n_ of ['eye_R', 'eye_L', 'lid_R', 'lid_L']) F[n_]!.visible = !glee; F.smile!.visible = !open && !glee; F.oh!.visible = open;
    parts.lamp.skin.emissive.set('#ff9a2a'); parts.lamp.skin.emissiveIntensity = all ? 0.5 * clamp01(c.lamp) : 0; leaf.rotation.y = 1.95 * c.door; const heart = on('heart') ? (v.scene === 'light' ? 1 : 0.35 + 0.15 * Math.sin(t * 6)) : 0.12; (glow.material as MeshBasicMaterial).opacity = heart * c.door; if (r.pieces.heart.on) { parts.heart.joint.scale.setScalar(1 + (v.scene === 'light' ? 0.14 * Math.max(0, Math.sin(t * 9)) : 0)); parts.heart.skin.u.gold.value = v.scene === 'light' ? 1 : 0.25; }
    root.updateWorldMatrix(true, true);
  }
  return {
    root, update, dress, reset, warm(o) { warm = o; }, geometry: (id) => parts[id].mesh.geometry, skin: (id) => parts[id].skin,
    onEvent(e, v) {
      if (e.type === 'fit') { hop.kick(e.piece === 'base' ? 0 : -1.6); leanZ.kick((v.robot.pieces[e.piece].errs[0] ?? 0) / 14 || 0.6); }
      if (e.type === 'throw') { const x = v.things.find((q_) => q_.id === e.id); side = x && x.x < 0 ? -1 : 1; } if (e.type === 'bonk') { leanX.kick(-5); leanZ.kick(3); } if (e.type === 'kneel') leanX.kick(-2); if (e.type === 'light') hop.kick(4);
    },
    place(id, at, quat) { const l = parts[id].lean; l.getWorldPosition(at); l.getWorldQuaternion(quat); },
    point(what, out) { return (what === 'head' ? parts.head.lean : what === 'heart' ? parts.heart.joint : what === 'lamp' ? parts.lamp.lean : (side > 0 ? parts.hand_R : parts.hand_L).lean).getWorldPosition(out); },
  };
}
