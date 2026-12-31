/**
 * Level 3: the stag beetle, a stubborn little bull. Parts from blender/beetle.py.
 * As in dummy.ts the mood gives TARGET numbers; here every number hangs on its own spring (stiffness w, damping z), so gestures
 * overshoot and settle and no change of mood ever jumps. The body moves freely, the six feet stay planted and take small steps
 * when they must; the knees follow from that. Lost armour flies off once and stays away.
 */
import { Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import type { EnemyRig, EnemyView, MakeEnemy } from '../types.ts';
import { bump, clamp01, damp, ease, loadModel } from '../../comun/load.ts';

const REST = {
  px: 0, py: 0, pz: 0, pitch: 0, yaw: 0, roll: 0,       // body; pitch > 0 bows, roll > 0 leans to the left of the screen
  nod: 0, turn: 0, tilt: 0,                             // head on the body, same signs
  hornR: 0, hornL: 0, hornX: 0,                         // > 0 opens a horn outwards; hornX > 0 tips both forward
  wing: 0,                                              // wing cases: 0 shut .. 1 wide open
  lidR: 0.36, lidL: 0.36, low: 0, angry: 0.3,           // upper lids 0 open .. 1.2 shut; low 0 .. 1 = smiling from below
  brow: 0, browUp: 0,                                   // brow > 0 angrier, < 0 worried
  lookX: 0.2, lookY: 0, eye: 1, jaw: 0,
};
type Key = keyof typeof REST;
const KEYS = Object.keys(REST) as Key[];
/** The armour that goes with cut number i, and where that golden plate is shown: SPOTS[i % 7]. */
const LOOSE = ['shield1_R', 'cuff_L', 'guard_R', 'crown', 'shield1_L', 'cuff_R', 'guard_L', 'shield0_R', 'wingplate_L', 'shield2_R', 'shield0_L', 'shield2_L', 'wingplate_R'];
const SPOTS: [string, number, number, number][] = [     // parent, position in the rest pose
  ['body', 2.6, 3.1, 1.9], ['horn_L', -2.55, 5.25, 1.95], ['shinA_R', 2.8, 1.75, 2.45], ['head', 0, 4.0, 1.95],
  ['body', -2.6, 3.1, 1.9], ['horn_R', 2.55, 5.25, 1.95], ['shinA_L', -2.8, 1.75, 2.45]];
const UP = new Vector3(0, 1, 0), SOLE = 0.09;            // the toes are thick: their middle stays this high

interface Leg {
  thigh: Object3D; shin: Object3D; hip: Vector3; toe: Vector3; a: number; b: number; pole: Vector3; frameA: Quaternion; frameB: Quaternion;
  side: number; row: 'A' | 'B' | 'C'; group: number;
  at: Vector3; from: Vector3; step: number;             // where the toe is; step 0..1 while it moves, 1 = planted
}

const makeBeetle: MakeEnemy = async () => {
  const m = await loadModel('beetle'), n = Object.fromEntries(m.names.map((k) => [k, m.part(k)]));
  m.root.scale.setScalar(0.96);
  const pivot = m.rest('body'), x = { ...REST }, vel = Object.fromEntries(KEYS.map((k) => [k, 0])) as Record<Key, number>;
  const v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), v4 = new Vector3(), mat = new Matrix4(), q1 = new Quaternion(), q2 = new Quaternion();
  /** Rotation of a frame whose first axis is `along` and whose third is `normal`. */
  const basis = (along: Vector3, normal: Vector3, out: Quaternion) => out.setFromRotationMatrix(mat.makeBasis(along, v4.crossVectors(normal, along), normal));

  const legs: Leg[] = (['A', 'B', 'C'] as const).flatMap((row, r) => (['R', 'L'] as const).map((s, i): Leg => {
    const hip = m.rest(`thigh${row}_${s}`), knee = m.rest(`shin${row}_${s}`), toe = m.rest(`toe${row}_${s}`).clone().add(knee);
    const u = knee.clone().sub(hip), l = toe.clone().sub(knee), d = toe.clone().sub(hip).normalize(), pole = u.clone().addScaledVector(d, -u.dot(d)).normalize(), nor = d.clone().cross(pole).normalize();
    return { thigh: n[`thigh${row}_${s}`], shin: n[`shin${row}_${s}`], hip: hip.clone().sub(pivot), toe, a: u.length(), b: l.length(), pole,
      frameA: basis(u.clone().normalize(), nor, new Quaternion()).invert(), frameB: basis(l.clone().normalize(), nor, new Quaternion()).invert(),
      side: i ? -1 : 1, row, group: (r + i) % 2, at: toe.clone(), from: toe.clone(), step: 1 };
  }));
  const spots = SPOTS.map(([parent, sx, sy, sz]) => {
    const o = new Object3D(); o.position.set(sx, sy, sz);
    for (let p: Object3D | null = n[parent]; p && p !== m.root; p = p.parent) if (p.name && m.has(p.name)) o.position.sub(m.rest(p.name));
    n[parent].add(o); return o;
  });
  const veins = [n.vein_R, n.vein_L].map((o) => climbing(o as Mesh));
  const gone = LOOSE.map(() => -1);                     // seconds since that piece came off, -1 = still on
  let mood: EnemyView['mood'] | null = null, stance = 0, line = 90, charge = 0;

  function update(v: EnemyView, t: number, dt: number) {
    dt = Math.min(dt, 0.1);
    const s = v.since / 1000, want: Partial<typeof REST> = {}, first = mood === null, S = Math.sin;
    let w = 11, z = 0.62, hop = 0, loose = 0, sit = 0, wave = 0, paw = 0, glow = 0, eyeRoll = 0;
    if (v.mood !== mood) {                              // one push at the start; the springs do the rest
      if (v.mood === 'blocked') { vel.pz -= 6; vel.pitch -= 2.4; vel.nod -= 3.5; vel.roll += line > 90 ? -2.5 : 2.5; vel.py += 1.5; }
      if (v.mood === 'cut') { vel.roll += v.cut % 2 ? 2.6 : -2.6; vel.nod -= 4; }
      mood = v.mood;
    }
    if (v.attack) line = v.attack.line;
    switch (v.mood) {
      case 'intro': {                                   // flies in with a buzz, lands with a thump, claps its horns
        const fall = 1 - clamp01(s / 0.85); hop = 5.5 * fall * fall; loose = fall > 0 ? 1 : 0;
        want.pz = -2.2 * fall; w = 15; z = 0.5;
        if (fall > 0) { want.wing = 1 + 0.12 * S(t * 60); want.pitch = -0.25; want.roll = 0.1 * S(t * 9); want.hornR = want.hornL = 0.25; want.lidR = want.lidL = 0.1; }
        else if (s < 1.05) { want.py = -0.75; want.pitch = 0.2; want.nod = 0.3; want.wing = 0.25; w = 22; }
        else if (s < 1.45) { want.py = 0.2; want.pitch = -0.2; want.nod = -0.3; want.hornR = want.hornL = 0.42; want.jaw = 0.5; want.wing = 0.4; want.brow = -0.2; }
        else { want.hornR = want.hornL = s < 1.62 || (s > 1.76 && s < 1.9) ? -0.2 : 0.12; want.nod = 0.12; want.yaw = 0.2; want.turn = -0.15; want.brow = 0.15; w = 24; }
        break;
      }
      case 'idle': {
        const b = S(t * 2.1); want.yaw = 0.27 + 0.07 * S(t * 0.55); want.turn = -0.7 * want.yaw + 0.05 * S(t * 0.8); want.px = -0.25;
        want.py = 0.055 * b; want.pitch = 0.015 * S(t * 2.1 - 0.7); want.nod = 0.05 + 0.03 * S(t * 2.1 - 1.1); want.tilt = 0.05 * S(t * 0.9); want.roll = 0.015 * S(t * 1.05);
        want.hornR = 0.03 * S(t * 2.1 - 1.5) + 0.1 * bump((t % 5.3) / 0.5); want.hornL = 0.03 * S(t * 2.1 - 1.8) + 0.1 * bump((t % 5.3 - 0.12) / 0.5);
        want.lookY = -0.05; want.brow = 0.06 * b; want.wing = 0.05 + 0.03 * b;
        if (t % 4.1 < 0.13) { want.lidR = want.lidL = 1.2; w = 45; z = 1; }
        break;
      }
      case 'windup': case 'strike': {
        // c: which side the line comes from (1 right, 0 straight from above, -1 left); a: winding back; go: the ram.
        const hold = v.mood === 'strike', k = hold ? 1 : v.k, c = Math.cos(line * Math.PI / 180), over = 1 - Math.abs(c);
        const g = ease(k / 0.32), h = ease((k - 0.25) / 0.55), go = ease((k - 0.86) / 0.13), a = g * (1 - go) * (0.65 + 0.35 * h);
        want.px = c * (0.62 * a - 0.3 * go); want.py = (-0.42 * (1 - over) + 0.32 * over) * a - 0.3 * go; want.pz = -0.42 * a + 0.65 * go;
        want.yaw = c * (0.4 * a - 0.3 * go); want.turn = -0.6 * want.yaw; want.roll = -c * (0.3 * a + 0.16 * go); want.pitch = -0.3 * over * a + 0.12 * go;
        want.tilt = -c * (0.52 - 0.12 * go) * g; want.nod = (0.24 * (1 - over) - 0.3 * over) * a + 0.32 * go; want.hornX = 0.12 * go - 0.12 * a;
        const lead = 0.16 * a + 0.05, trail = -0.12 * g;
        want.hornR = c > 0.2 ? lead : c < -0.2 ? trail : -0.17 * g; want.hornL = c < -0.2 ? lead : c > 0.2 ? trail : -0.17 * g;
        want.wing = 0.1 + 0.3 * h * (1 - go); want.lidR = want.lidL = 0.46; want.angry = 0.42; want.brow = 0.16 * g; want.browUp = -0.05 * g; want.jaw = 0.35 * go;
        const shake = hold ? 0.022 : 0.016 * h; want.tilt += shake * S(t * 41); want.px += shake * 1.4 * S(t * 37);
        paw = c === 0 ? 0 : Math.sign(c) * ease((k - 0.22) / 0.12) * (1 - ease((k - 0.74) / 0.08)); glow = clamp01(k / 0.86);
        w = go > 0 ? 24 : 13; z = 0.6;
        if (hold) { want.pz = 0.6 + 0.12 * S(t * 5); want.py = -0.3 + 0.05 * S(t * 10); want.wing = 0.3 + 0.05 * S(t * 47); }
        break;
      }
      case 'blocked':
        want.pz = -0.65; want.pitch = -0.17; want.nod = -0.18; want.hornR = want.hornL = 0.3; want.wing = 0.55; want.lidR = want.lidL = 0; want.angry = 0; want.brow = -0.45; want.browUp = 0.2; want.eye = 1.12; want.jaw = 0.55; want.lookX = 0.08;
        w = 14; z = 0.42;
        break;
      case 'laugh':
        want.py = 0.16 * Math.abs(S(t * 10)) - 0.05; want.nod = -0.16 + 0.08 * S(t * 20); want.tilt = 0.16 * S(t * 5); want.roll = -0.07 * S(t * 5); want.yaw = 0.12 * S(t * 2.5);
        want.hornR = want.hornL = 0.1 + 0.15 * S(t * 10); want.jaw = 0.7 + 0.25 * S(t * 20); want.lidR = want.lidL = 0.12; want.angry = 0; want.low = 1; want.brow = -0.75; want.browUp = 0.26; want.wing = 0.2 + 0.1 * S(t * 20); w = 20; z = 0.55;
        break;
      case 'dizzy': {                                   // slow circles, so the plates stay easy to follow; the horns hang wide open
        const c = t * 2.7;
        want.px = 0.16 * S(c); want.py = -0.18 + 0.05 * S(c * 2); want.pz = -0.1; want.roll = 0.12 * S(c + 0.4); want.pitch = 0.06 * Math.cos(c); want.nod = -0.04 + 0.07 * Math.cos(c - 0.6); want.tilt = 0.24 * S(c - 0.8); want.turn = 0.08 * S(c - 0.4);
        want.hornR = 0.34 + 0.07 * S(c - 1.4); want.hornL = 0.34 + 0.07 * S(c - 0.2); want.hornX = -0.08;
        want.lidR = 0.32; want.lidL = 0.08; want.angry = -0.25; want.brow = -0.5; want.browUp = 0.16; want.jaw = 0.42 + 0.06 * S(c); want.wing = 0.32 + 0.06 * S(c * 2); eyeRoll = 1; w = 12; z = 0.6;
        break;
      }
      case 'cut': {                                     // a startled jump, all six feet off the ground
        const j = clamp01(s / 0.42); hop = 0.48 * bump(j); loose = j > 0 && j < 1 ? 1 : 0;
        want.py = j < 1 ? 0.12 : -0.3 * bump((s - 0.42) / 0.25); want.pitch = -0.14; want.nod = -0.12; want.wing = j < 1 ? 0.9 : 0.35; want.hornR = want.hornL = 0.36; want.yaw = (v.cut % 2 ? 0.22 : -0.22) * bump(s / 0.6);
        want.lidR = want.lidL = 0; want.angry = 0; want.brow = -0.5; want.browUp = 0.3; want.eye = 1.18; want.lookX = 0.1; want.jaw = 0.75; w = 20; z = 0.5;
        break;
      }
      case 'defeated': {                                // sits down on its bottom, puffs, and waves
        sit = ease((s - 0.25) / 0.6); const b = S(t * 1.9);
        want.py = -0.72 * sit + 0.035 * b; want.pz = -0.25 * sit; want.pitch = -0.34 * sit; want.nod = 0.24 * sit + 0.03 * S(t * 1.9 - 0.8); want.tilt = 0.1 * sit + 0.07 * S(t * 1.5); want.turn = 0.05 * S(t * 0.7);
        want.hornR = 0.2 + 0.04 * b; want.hornL = 0.26 + 0.04 * b; want.wing = 0.12; want.low = 0.9; want.lidR = want.lidL = 0.12; want.angry = -0.1; want.brow = -0.75; want.browUp = 0.24; want.jaw = 0.6 + 0.05 * b; want.lookX = 0.16;
        if (t % 3.6 < 0.14) want.lidR = want.lidL = 1;
        wave = ease((s - 0.95) / 0.55); w = 9; z = 0.5;
        break;
      }
    }
    // ── springs
    const steps = Math.max(1, Math.ceil(dt / 0.008)), hh = dt / steps;
    for (const k of KEYS) {
      const to = want[k] ?? REST[k];
      if (first) { x[k] = to; continue; }
      for (let i = 0; i < steps; i++) { vel[k] += ((to - x[k]) * w * w - 2 * z * w * vel[k]) * hh; x[k] += vel[k] * hh; }
    }
    stance = first ? x.yaw : damp(stance, want.yaw ?? 0, 3.5, dt); charge = glow > charge ? glow : damp(charge, glow, 14, dt); if (glow > 0) charge = glow;

    // ── body and head
    n.body.position.set(pivot.x + x.px, pivot.y + x.py + hop, pivot.z + x.pz); n.body.rotation.set(x.pitch, x.yaw, x.roll, 'YXZ');
    n.head.rotation.set(x.nod, x.turn, x.tilt, 'YXZ');
    n.horn_R.rotation.set(x.hornX, 0, -x.hornR); n.horn_L.rotation.set(x.hornX, 0, x.hornL);
    const open = Math.max(-0.02, x.wing);
    n.wing_R.rotation.set(0.25 * open, 0.55 * open, 0.62 * open); n.wing_L.rotation.set(0.25 * open, -0.55 * open, -0.62 * open);
    n.jaw.rotation.x = 0.3 * Math.max(0, x.jaw); n.jaw.position.copy(m.rest('jaw')).y += 0.3 - 0.44 * clamp01(x.jaw);
    const roll = damp(eyes.roll, eyeRoll, 9, dt); eyes.roll = roll;
    for (const [side, sfx, lid] of [[1, 'R', x.lidR], [-1, 'L', x.lidL]] as const) {
      const a = t * 6.2 * side + (side > 0 ? 0 : 1.2);  // dizzy: the pupils roll against each other
      n[`eye_${sfx}`].rotation.set(x.lookX * (1 - roll) + 0.5 * S(a) * roll, x.lookY * (1 - roll) + 0.5 * Math.cos(a) * roll, 0); n[`eye_${sfx}`].scale.setScalar(x.eye);
      n[`lid_${sfx}`].rotation.set(Math.max(0, lid), 0, side * x.angry); n[`lid_${sfx}`].scale.setScalar(x.eye);
      n[`low_${sfx}`].rotation.set(-0.4 * clamp01(x.low), 0, 0); n[`low_${sfx}`].scale.setScalar(x.eye);
      n[`brow_${sfx}`].rotation.z = side * x.brow; n[`brow_${sfx}`].position.copy(m.rest(`brow_${sfx}`)); n[`brow_${sfx}`].position.y += x.browUp;
    }
    const c = Math.cos(line * Math.PI / 180);
    veins[0](c > -0.2 ? charge : 0); veins[1](c < 0.2 ? charge : 0);

    // ── legs
    const cs = Math.cos(stance), sn = S(stance);
    let moving = -1; for (const l of legs) if (l.step < 1) moving = l.group;
    for (const l of legs) {
      const to = v1.set(l.toe.x * cs + l.toe.z * sn, SOLE, l.toe.z * cs - l.toe.x * sn);
      if (sit > 0) { to.x += l.side * 0.3 * sit; if (l.row === 'A') { to.z += 0.3 * sit; to.x += l.side * 0.25 * sit; } }
      if (loose || first) {                             // in the air the legs dangle under the body
        to.set(to.x * 0.86 + x.px, SOLE + hop * 0.94, to.z * 0.9 + x.pz); if (hop > 1) to.y += 0.25 * S(t * 16 + l.group * 3); l.at.lerp(to, first ? 1 : 1 - Math.exp(-30 * dt)); l.step = 1; l.from.copy(l.at);
      } else if (wave > 0 && l.row === 'A' && l.side > 0) {
        to.lerp(v2.set(3.3 + 0.45 * S(t * 7), 3.55, 1.7), wave); l.at.lerp(to, 1 - Math.exp(-14 * dt)); l.step = 1; l.from.copy(l.at);
      } else {
        const digs = paw * l.side > 0 && l.row === 'A' ? Math.abs(paw) : 0;
        if (l.step >= 1 && (moving < 0 || moving === l.group) && (l.at.distanceTo(to) > 0.16 || l.at.y > SOLE + 0.02) && !digs) { l.step = 0; l.from.copy(l.at); moving = l.group; }
        if (l.step < 1) { l.step = Math.min(1, l.step + dt / 0.17); l.at.lerpVectors(l.from, to, ease(l.step)); l.at.y = l.from.y * (1 - l.step) + SOLE * l.step + 0.32 * bump(l.step); }
        if (digs) { const p = t * 11; to.z += (0.05 - 0.38 * Math.cos(p)) * digs; to.y = SOLE + 0.38 * Math.max(0, S(p)) * digs; l.at.lerp(to, 1 - Math.exp(-24 * dt)); l.from.copy(l.at); }
      }
      solve(l, l.at, l.row === 'A' && l.side > 0 ? wave : 0);
    }

    // ── armour lost so far
    const lost = v.plates > 0 ? Math.round(v.cut * LOOSE.length / Math.max(v.plates, v.cut)) : 0;
    for (let i = 0; i < LOOSE.length; i++) {
      const p = n[LOOSE[i]], rest = m.rest(LOOSE[i]);
      if (i >= lost) { if (gone[i] >= 0) { gone[i] = -1; p.position.copy(rest); p.rotation.set(0, 0, 0); p.scale.setScalar(1); } p.visible = true; continue; }
      gone[i] = first ? 9 : gone[i] < 0 ? 0 : gone[i] + dt;
      const a = gone[i], side = LOOSE[i].endsWith('_L') ? -1 : LOOSE[i].endsWith('_R') ? 1 : i % 2 ? 1 : -1;
      p.visible = a < 0.85; if (!p.visible) continue;
      p.position.set(rest.x + side * 4.2 * a, rest.y + 5.5 * a - 9 * a * a, rest.z + 2.4 * a); p.rotation.set(5 * a, side * 4 * a, -side * 7 * a); p.scale.setScalar(1 - ease((a - 0.55) / 0.3) * 0.95);
    }
    m.root.updateWorldMatrix(true, true);               // muzzle() and plate() are read right after update()
  }
  const eyes = { roll: 0 };

  /** Two-bone leg from the moving hip to the toe, the knee kept on its own side. */
  function solve(l: Leg, toe: Vector3, down: number) {
    const hip = v2.copy(l.hip).applyQuaternion(n.body.quaternion).add(n.body.position), d = v3.copy(toe).sub(hip), len = Math.min(d.length(), (l.a + l.b) * 0.995); d.normalize();
    const pole = v1.copy(l.pole).applyQuaternion(q1.setFromAxisAngle(UP, stance)); if (down > 0) pole.lerp(v4.set(0.3, 0, 1), Math.min(1, down * 2)).lerp(v4.set(0.9, -0.7, 0.5), Math.max(0, down * 2 - 1));   // by way of the front pole.addScaledVector(d, -pole.dot(d)).normalize();
    const along = Math.max(-l.a, Math.min(l.a, (l.a * l.a + len * len - l.b * l.b) / (2 * len))), side = Math.sqrt(Math.max(0, l.a * l.a - along * along));
    const knee = l.shin.position.copy(hip).addScaledVector(d, along).addScaledVector(pole, side), nor = d.cross(pole).normalize();
    l.thigh.position.copy(hip);
    l.thigh.quaternion.copy(basis(hip.sub(knee).negate().normalize(), nor, q2)).multiply(l.frameA);
    l.shin.quaternion.copy(basis(v1.copy(toe).sub(knee).normalize(), nor, q2)).multiply(l.frameB);
  }

  const rig: EnemyRig = {
    root: m.root, update,
    muzzle(_attack, out) {                              // tip of the horn on the side of the line; between both for a line from above
      const c = Math.cos(line * Math.PI / 180), k = clamp01(0.5 + c * 1.5);
      return n.horntip_L.getWorldPosition(out).lerp(n.horntip_R.getWorldPosition(v1), k);
    },
    plate(i, out) {
      spots[((i % 7) + 7) % 7].getWorldPosition(out); const r = m.root.position;
      out.x = r.x + Math.max(-3, Math.min(3, out.x - r.x)); out.y = r.y + Math.max(1.6, Math.min(5, out.y - r.y)); return out;
    },
  };
  return rig;
};
export default makeBeetle;

/** The golden light on a horn: its triangles sorted from root to tip, so that a part of it can be drawn. Returns set(0..1). */
function climbing(mesh: Mesh): (k: number) => void {
  const g = mesh.geometry = mesh.geometry.clone(), p = g.attributes.position, idx = Array.from(g.index!.array), tris: { a: number; i: number[] }[] = [];
  for (let i = 0; i < idx.length; i += 3) {
    let mx = 0, my = 0; for (let j = 0; j < 3; j++) { mx += Math.abs(p.getX(idx[i + j])) / 3; my += p.getY(idx[i + j]) / 3; }
    tris.push({ a: (Math.atan2(my - 1.7, mx - 0.6) + 2.4) % (Math.PI * 2), i: idx.slice(i, i + 3) });    // angle around the middle of the crescent
  }
  tris.sort((q, r) => q.a - r.a); g.setIndex(tris.flatMap((q) => q.i));
  return (k) => { mesh.visible = k > 0.03; g.setDrawRange(0, Math.round(tris.length * clamp01(k)) * 3); };
}
