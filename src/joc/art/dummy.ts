/**
 * Level 1: the training dummy. This is the pattern for every enemy rig:
 *   1. load the model and look up its parts (blender/dummy.py names them);
 *   2. each frame turn the mood into TARGET numbers, small and readable (`want`);
 *   3. let the numbers follow with damp (gestures) or a spring (recoil, wobble), so no mood change ever jumps;
 *   4. write them into the nodes: rotation = value, position = rest + value.
 * Nothing here reads a clock or keeps a state machine of its own: everything comes from the EnemyView.
 */
import { Vector3 } from 'three';
import type { EnemyRig, EnemyView, MakeEnemy } from '../types.ts';
import { bump, clamp01, ease, loadModel, pose, springy } from '../../comun/load.ts';

const REST = {
  drop: 0,                 // body height on the spring; -0.45 = squashed flat
  nod: 0, turn: 0, tilt: 0,        // head
  armR: -0.85, armL: 0.85,         // rotation.z; 0 = straight out to the side
  reach: 0,                // both arms swing forward (rotation.y)
  lid: 0.42, angry: 0,     // eyelids: 0 wide open .. 1.2 shut; angry tilts them
  lookX: 0.22, lookY: 0,   // eyes; the hero is lower than we are
  lamp: 0, feet: 0,        // lamp glow; toes up when sitting
};

const makeDummy: MakeEnemy = async () => {
  const m = await loadModel('dummy'), n = Object.fromEntries(m.names.map((k) => [k, m.part(k)]));
  m.root.scale.setScalar(1.12);                                 // a little bigger than modelled: it must be read from 3 m away
  const p = pose(REST), leanX = springy(0, 90, 5), leanZ = springy(0, 90, 5);
  const body = m.rest('body'), shift = new Vector3();
  let mood: EnemyView['mood'] | null = null;

  function update(v: EnemyView, t: number, dt: number) {
    const s = v.since / 1000, want: Partial<typeof REST> = {};
    let rate = 9, lx = 0, lz = 0, open = false;                  // open: mouth "oh" instead of the smile
    if (v.mood !== mood) {                                      // one push at the start of a mood; the springs do the rest
      if (v.mood === 'blocked') leanX.kick(-4.5);
      if (v.mood === 'cut') { leanX.kick(-2.5); leanZ.kick(v.cut % 2 ? 4 : -4); }
      mood = v.mood;
    }
    switch (v.mood) {
      case 'intro':                                             // jack-in-the-box
        want.drop = s < 0.5 ? -0.45 : 0.35 * bump((s - 0.5) / 0.5); rate = 14;
        if (s > 0.5) { want.armR = 0.5; want.armL = -0.5; want.lid = 0; }
        break;
      case 'idle':
        want.drop = 0.035 * Math.sin(t * 2.4); lz = 0.03 * Math.sin(t * 1.2); want.tilt = 0.06 * Math.sin(t * 0.9);
        want.armR = -0.85 + 0.06 * Math.sin(t * 2.4); want.armL = -want.armR;
        if (t % 3.7 < 0.13) { want.lid = 1.2; rate = 40; }
        break;
      case 'windup': case 'strike': {                           // the arms draw the line that will come, the lamp fills with light
        const line = v.attack?.line ?? 0, a = (line > 90 ? line - 180 : line) * Math.PI / 180, k = v.mood === 'strike' ? 1 : v.k, go = ease((k - 0.86) / 0.14);
        want.armR = want.armL = Math.max(-1.2, Math.min(1.2, a)); want.drop = -0.22 * ease(k / 0.8) + 0.25 * go;
        want.nod = 0.12 - 0.1 * k + 0.25 * go; want.reach = 0.35 * go; lx = -0.16 * ease(k / 0.7) + 0.42 * go;
        want.lid = 0.5; want.angry = 0.3; want.lamp = k; rate = 12;
        if (v.mood === 'strike') { lz = 0.03 * Math.sin(t * 38); want.reach = 0.5; }
        break;
      }
      case 'blocked':
        want.lid = 0; want.lookX = 0; want.armR = 0.35; want.armL = -0.35; want.nod = -0.18; rate = 20; open = s < 0.6; lx = -0.12;
        break;
      case 'laugh':
        want.drop = 0.1 * Math.abs(Math.sin(t * 11)) - 0.05; want.lid = 0.85; want.nod = -0.16; want.tilt = 0.12 * Math.sin(t * 5.5); want.armR = -1.1; want.armL = 1.1; want.reach = 0.7; rate = 16;
        break;
      case 'dizzy':                                             // slow circles: funny, but the plates stay easy to follow
        lx = 0.07 * Math.sin(t * 3.1); lz = 0.1 * Math.cos(t * 3.1); want.tilt = 0.2 * Math.sin(t * 3.1 + 0.8); want.nod = 0.06;
        want.armR = 0.05 + 0.12 * Math.sin(t * 3.1); want.armL = -0.05 + 0.12 * Math.sin(t * 3.1 + 1); want.lid = 0.3; want.angry = -0.25;
        want.lookX = 0.5 * Math.sin(t * 7); want.lookY = 0.5 * Math.cos(t * 7); rate = 14; open = true;
        break;
      case 'cut':
        want.drop = 0.3 * bump(s / 0.4); want.lid = 0; want.armR = 0.8; want.armL = -0.8; want.turn = (v.cut % 2 ? 0.35 : -0.35) * bump(s / 0.6); rate = 22; open = true;
        break;
      case 'defeated':                                          // sits down on its spring, toes up, waves
        want.drop = -0.5 + 0.02 * Math.sin(t * 2); want.feet = 1; want.lid = 0.8; want.nod = 0.08; want.tilt = 0.14 + 0.05 * Math.sin(t * 1.6); want.armL = 1.0;
        want.armR = s < 0.9 ? -0.9 : 0.95 + 0.25 * Math.sin(t * 6); rate = 6;
        break;
    }
    p.to(want, rate, dt); leanX.to(lx, dt); leanZ.to(lz, dt);

    const q = p.now, drop = Math.max(-0.5, q.drop);
    n.spring.scale.y = 1 + drop / 0.55; n.spring.rotation.set(leanX.x * 0.6, 0, -leanZ.x * 0.6);
    n.body.position.copy(body).add(shift.set(leanZ.x * 0.3, drop, leanX.x * 0.3)); n.body.rotation.set(leanX.x, q.turn * 0.4, -leanZ.x);
    n.head.rotation.set(q.nod + leanX.x * 0.3, q.turn, -q.tilt);
    n.arm_R.rotation.set(0, -q.reach, q.armR); n.arm_L.rotation.set(0, q.reach, q.armL);
    n.hand_R.rotation.z = q.armR * 0.25; n.hand_L.rotation.z = q.armL * 0.25;
    for (const e of [n.eye_R, n.eye_L]) e.rotation.set(q.lookX, q.lookY, 0);
    n.lid_R.rotation.set(q.lid, 0, q.angry); n.lid_L.rotation.set(q.lid, 0, -q.angry);
    n.foot_R.rotation.x = n.foot_L.rotation.x = -0.75 * q.feet;
    n.smile.visible = !open; n.oh.visible = open;
    n.lens.scale.setScalar(0.7 + 0.75 * clamp01(q.lamp) + 0.05 * Math.sin(t * 30) * q.lamp);
    // A golden ornament is gone once the last plate that sits on it has been cut.
    for (let i = 0; i < 5; i++) { let left = false; for (let j = v.cut; j < v.plates; j++) left ||= j % 5 === i; n[`plate_${i}`].visible = left && v.mood !== 'defeated'; }
    m.root.updateWorldMatrix(true, true);                       // muzzle() and plate() are read right after update()
  }
  const rig: EnemyRig = {
    root: m.root, update,
    muzzle: (_attack, out) => n.lens.getWorldPosition(out),
    plate: (i, out) => n[`plate_${((i % 5) + 5) % 5}`].getWorldPosition(out),
  };
  return rig;
};
export default makeDummy;
