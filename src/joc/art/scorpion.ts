/**
 * Level 4: the electric scorpion (blender/scorpion.py). Same pattern as dummy.ts: mood -> target numbers -> damp / springs -> nodes.
 * Three things are solved here every frame, in the space of the model:
 *   tail  six segments and the cannon lie on a cubic curve from the back of the body to `tip`; its ends sit on springs, so it whips;
 *   legs  the feet stay planted, the body moves freely, hip-knee-foot is a two-bone IK;
 *   armour  every cut breaks something: a piece flies off, or hangs loose when another cut will come to the same place.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, Sprite, SpriteMaterial, Vector3 } from 'three';
import type { EnemyRig, EnemyView, MakeEnemy } from '../types.ts';
import { bump, clamp01, damp, ease, lerp, loadModel, pose, springy, srgb } from '../../comun/load.ts';

const REST = {
  z: 0, tiltHead: 0, nod: 0, turn: 0,                  // body forward; head
  angry: 1, browUp: 0,                                 // brows: 1 = the wedge of the model, 0 = level, -1 = worried
  lid: 0.3, cheek: 0, lookX: 0.12, lookY: 0, wide: 0,  // eyes: lids 0 open .. 1.2 shut, cheek 1 = smiling eyes, wide = bigger
  jaw: 0, smile: 0,
  armR: 0, armL: 0, reach: 0,                          // claws up (both positive = up), both forward
  clawR: 0, clawL: 0, openR: 0.15, openL: 0.15,        // wrist: positive swings the claw up and out; thumbs open
  aimX: 0, aimY: 2, aimZ: 7,                           // the cannon looks at this point
  bend: 2.2, knot: 0, sit: 0, spread: 0, lift: 0, glow: 0.12, spark: 0,
};
const SPOTS = ['crown', 'elbow_R', 'shoulder_L', 'chest', 'elbow_L', 'shoulder_R'] as const, SEG = 6, LONG = 1.02;
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const mod = (i: number, n: number) => ((i % n) + n) % n;

const makeScorpion: MakeEnemy = async () => {
  const m = await loadModel('scorpion'), n = Object.fromEntries(m.names.map((k) => [k, m.part(k)])), root = new Object3D();
  root.add(m.root); m.root.scale.setScalar(0.94);              // the tail must stay inside ENEMY_BOX
  const p = pose(REST);
  const y = springy(0, 130, 9), pitch = springy(0, 90, 7), roll = springy(0, 80, 7), x = springy(0, 70, 9), jolt = springy(0, 160, 9);
  const tip = [springy(-1.5, 75, 7.5), springy(5.3, 75, 8), springy(0.8, 75, 9)], swing = [springy(3.4, 45, 6), springy(6.6, 45, 7), springy(-2.4, 45, 8)], goal = [-1.5, 5.3, 0.8, 3.4, 6.6, -2.4];

  // legs: rest places and lengths
  const legs = [0, 1, 2].flatMap((i) => ['_R', '_L'].map((s, j) => {
    const hip = m.rest(`thigh${i}${s}`).clone(), knee = m.rest(`shin${i}${s}`).clone(), foot = m.rest(`foot${i}${s}`).clone();
    return { thigh: n[`thigh${i}${s}`], shin: n[`shin${i}${s}`], hip, foot, a: knee.distanceTo(hip), b: foot.distanceTo(knee), up: knee.clone().sub(hip).normalize(), down: foot.clone().sub(knee).normalize(), side: j ? -1 : 1, phase: (i + j) % 2, i };
  }));
  const bodyRest = m.rest('body'), base = new Vector3(0, 3.1, -2.1).sub(bodyRest);
  const flies = [...SPOTS, 'cap_R', 'cap_L'].map((k) => ({ o: n[k], rest: m.rest(k), side: k.endsWith('_L') ? -1 : k.endsWith('_R') ? 1 : 0 }));

  // light of the cannon: the lamp ring, the core, a soft halo and small sparks around the mouth
  const tint = (o: Object3D) => { const c = ((o as Mesh).material as MeshBasicMaterial).clone(); (o as Mesh).material = c; return c.color; };
  const lampColor = tint(n.lamp), coreColor = tint(n.core), COOL = srgb('#2FB9F2'), GOLD = srgb('#FFC02C'), DIM = srgb('#C9760E'), HOT = srgb('#FFF3C4');
  const halo = new Sprite(new SpriteMaterial({ map: glowMap(), color: GOLD, blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false }));
  halo.position.set(0, 0.35, 0); n.muzzle.add(halo);
  const sparks = makeSparks(); n.muzzle.add(sparks.mesh);

  const v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), aim = new Vector3(0, -0.4, 1), pts = Array.from({ length: 33 }, () => new Vector3()), P = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const side = new Vector3(), up = new Vector3(), fwd = new Vector3(), q = new Quaternion(), M = new Matrix4(), len = new Float64Array(33);
  // the tail of a scorpion that has given up: a loose knot beside its head
  const knot = new CatmullRomCurve3([[0, 2.1, -2.1], [-0.1, 3.3, -2.5], [1.2, 3.65, -2.3], [2.15, 4.5, -1.8], [1.25, 5.4, -1.3], [0.35, 4.6, -0.8], [1.3, 3.75, -0.4], [2.4, 4.2, 0.1], [2.85, 4.2, 0.5]].map((a) => new Vector3(...a))).getPoints(32);
  const hose = makeHose(33); m.root.add(hose.mesh);
  let mood: EnemyView['mood'] | null = null, line = 0;

  /** Point and direction at length s of the sampled curve. */
  const at = (s: number, pos: Vector3, dir: Vector3) => {
    let i = 1; while (i < 32 && len[i] < s) i++;
    pos.lerpVectors(pts[i - 1], pts[i], (s - len[i - 1]) / (len[i] - len[i - 1] || 1));
    // direction blended between neighbours, so segments do not click from one chord to the next
    dir.subVectors(pts[Math.min(32, i + 1)], pts[Math.max(0, i - 2)]).normalize();
  };

  function update(v: EnemyView, t: number, dt: number) {
    const s = v.since / 1000, want: Partial<typeof REST> = {};
    let rate = 9, Y = 0, PX = 0, RZ = 0, X = 0;
    let T: [number, number, number] = [-1.5 + 0.45 * Math.sin(t * 0.9), 5.3 + 0.12 * Math.sin(t * 1.7), 0.9], C: [number, number, number] = [3.7 + 0.3 * Math.sin(t * 0.9 - 0.8), 6.35, -2.2];
    let feet = 0, walk = 0;                                     // all feet off the ground; steps
    if (v.mood !== mood) {
      if (v.mood === 'blocked') { pitch.kick(-3.2); y.kick(2.2); tip[2].kick(-22); tip[1].kick(9); jolt.kick(5); }
      if (v.mood === 'cut') { pitch.kick(-1.8); roll.kick(v.cut % 2 ? 2.4 : -2.4); y.kick(3); jolt.kick(6); }
      if (v.mood === 'intro' && s < 0.2) p.now.z = -8;
      if (v.mood === 'windup') line = v.attack?.line ?? 0;
      if (v.mood === 'defeated') y.kick(1.5);
      mood = v.mood;
    }
    switch (v.mood) {
      case 'intro': {                                           // scuttles in low, rises, unrolls its tail, snaps its claws at the sky
        const run = clamp01(s / 0.95), rise = ease((s - 0.9) / 0.35);
        want.z = -8 * (1 - ease(run)); walk = run < 1 ? 1 : 0; rate = 14;
        Y = rise ? 0.28 : -0.55 + 0.1 * Math.abs(Math.sin(t * 16)); PX = rise ? -0.16 : 0.12; RZ = run < 1 ? 0.06 * Math.sin(t * 16) : 0;
        T = rise ? [0, 5.4, 0.6] : [2.4, 4.4, -1.6]; C = rise ? [3.4 * Math.sin(s * 3), 6.9, -2.2] : [-2.4, 5.2, -4];
        want.armR = want.armL = rise ? 0.55 : -0.05; want.clawR = want.clawL = rise ? 0.45 : 0; want.openR = want.openL = rise && Math.sin(s * 17) > 0 ? 0.7 : -0.12;
        want.glow = 0.7 * rise; want.spark = rise * 0.8; want.jaw = rise * 0.5; want.nod = -0.1 * rise; want.lid = rise ? 0.1 : 0.5;
        break;
      }
      case 'idle':
        Y = 0.055 * Math.sin(t * 2.3); PX = 0.015 * Math.sin(t * 2.3 + 1); RZ = 0.022 * Math.sin(t * 1.1); X = 0.08 * Math.sin(t * 1.1);
        want.turn = 0.07 * Math.sin(t * 0.8); want.tiltHead = 0.04 * Math.sin(t * 1.3); want.armR = 0.05 * Math.sin(t * 2.3 - 0.6); want.armL = 0.05 * Math.sin(t * 2.3 - 1.2);
        want.openR = 0.15 + 0.3 * Math.max(0, Math.sin(t * 1.9)) ** 4; want.openL = 0.15 + 0.3 * Math.max(0, Math.sin(t * 1.9 + 2)) ** 4;
        want.glow = 0.16 + 0.07 * Math.sin(t * 2.3); want.spark = t % 2.9 < 0.22 ? 0.45 : 0;
        if (v.cut > v.plates / 2) {                             // too many tricks: the tail is getting into a tangle beside its head, and it looks for it
          const seek = Math.sin(t * 1.7);
          want.knot = v.cut > v.plates * 0.6 ? 1 : 0.75; want.bend = 1.6; T = [2.85, 4.4 + 0.1 * Math.sin(t * 2), 0.5]; C = [2.5, 6.6, -2.4]; want.aimX = 5.2; want.aimY = 1.8; want.aimZ = 3.6;
          want.angry = -0.5; want.browUp = 0.16; want.wide = 0.6; want.lid = 0.05; want.jaw = 0.3; want.turn = 0.32 * seek; want.tiltHead = 0.12 * seek; want.lookY = 0.45 * seek; want.lookX = -0.22; want.spark = 0;
        }
        if (t % 3.9 < 0.13) { want.lid = 1.2; want.cheek = 0.5; rate = 40; }
        break;
      case 'windup': case 'strike': {                           // the cannon goes to the end of the line that will come and fills with light
        const now = v.attack?.line ?? 0, hold = v.mood === 'strike', k = hold ? 1 : v.k, load = ease(k / 0.75), go = hold ? 1 : ease((k - 0.88) / 0.12);
        if (Math.abs(now - line) > 20) { y.kick(1.6); jolt.kick(4); roll.kick(Math.cos(now * Math.PI / 180) > Math.cos(line * Math.PI / 180) ? -1.6 : 1.6); }
        line = now;
        const a = now * Math.PI / 180, c = Math.cos(a), h = Math.sin(a), shiver = 0.025 * k * Math.sin(t * 47) + (hold ? 0.03 * Math.sin(t * 61) : 0);
        const push = 0.55 * (1 - load) + 1.75 * go;             // pulled back while it charges, thrown forward at the end
        const aside = 2.7 * clamp01(1 - Math.abs(c) * 2);       // a line from above: beside it, not behind it, or gold would stand on gold
        T = [4.0 * Math.sign(c) * Math.abs(c) ** 0.75 + aside + shiver * 2, 4.0 + 1.6 * h + 0.1 * load + shiver, 0.75 + 0.55 * (1 - h) + push]; C = [-1.7 * c + 2.6 * h * (1 - Math.abs(c)) - aside * 0.8, 6.8 - 0.6 * Math.abs(c) * (1 - h), -2.5 + 0.6 * go];
        want.aimX = 0; want.aimY = 2.15; want.aimZ = 6.1; want.bend = 1.8;
        RZ = -0.2 * c * (0.4 + 0.6 * load) + shiver * 0.3; X = 0.5 * c * load - 0.25 * c * go; Y = -0.32 * load + 0.4 * go; PX = -0.1 * load * (0.5 + h) + 0.3 * go;
        want.tiltHead = -0.12 * c; want.turn = 0.16 * c * load; want.nod = 0.1 + 0.12 * go; want.z = -0.2 * load + 0.7 * go;
        // claws lie along the line too: up on the side of the cannon, down on the other; for a vertical line both open wide
        want.armR = 0.3 * c + 0.22 * h * load; want.armL = -0.3 * c + 0.22 * h * load; want.clawR = want.clawL = 0.5 * h * load; want.reach = 0.12 + 0.35 * go; want.openR = want.openL = 0.1 + 0.55 * load - 0.7 * go;
        want.lid = 0.5; want.angry = 1.25; want.jaw = 0.25 * load + 0.3 * go; want.glow = 0.2 + 0.8 * k + 0.4 * go; want.spark = 0.25 + 0.75 * k; want.spread = 0.15 * load; rate = 12;
        break;
      }
      case 'blocked':                                           // everything is thrown back, claws open, big eyes
        T = [0.9, 5.3, -1.5]; C = [-2.6, 6.6, -2.6]; PX = -0.2; Y = 0.08; want.z = -0.75; want.nod = -0.2; want.lid = 0; want.wide = 1; want.angry = -0.4; want.browUp = 0.16; want.jaw = 0.8; want.lookX = 0.05;
        want.armR = 0.45; want.armL = 0.4; want.clawR = want.clawL = 0.6; want.openR = want.openL = 0.7; want.glow = 0.05; want.spark = s < 0.3 ? 0.9 : 0; rate = 20;
        break;
      case 'laugh': {                                           // short and friendly: bounces, claps its claws, eyes smile
        const b = Math.abs(Math.sin(t * 10));
        Y = 0.24 * b - 0.05; RZ = 0.07 * Math.sin(t * 5); PX = -0.08; T = [1.4 * Math.sin(t * 5), 5.45, 0.4]; C = [-2.6 * Math.sin(t * 5 - 0.6), 6.5, -2.4];
        want.nod = -0.08 + 0.1 * b; want.tiltHead = 0.12 * Math.sin(t * 5); want.lid = 0.05; want.cheek = 1; want.angry = -0.7; want.browUp = 0.2; want.jaw = 0.2 + 0.5 * b; want.smile = 1;
        want.armR = want.armL = 0.12; want.clawR = want.clawL = -0.12 + 0.2 * b; want.reach = 0.35; want.openR = want.openL = b > 0.5 ? 0.6 : -0.1; rate = 18;
        break;
      }
      case 'dizzy': {                                           // slow circles, claws hang open, the tail nods over like a wilted flower
        const w = t * 2.9;
        PX = 0.05 * Math.sin(w); RZ = 0.075 * Math.cos(w); X = 0.2 * Math.sin(w + 0.5); Y = -0.18 + 0.05 * Math.sin(w * 2);
        T = [3.0 + 0.4 * Math.sin(w - 0.8), 5.0 + 0.2 * Math.cos(w), -0.3]; C = [-2.0 + 0.7 * Math.sin(w - 0.3), 6.7, -2.4]; want.aimX = 4.6; want.aimY = 0; want.aimZ = 1.6; want.bend = 1.6;
        want.tiltHead = 0.17 * Math.sin(w + 0.9); want.nod = 0.05 + 0.05 * Math.cos(w); want.turn = 0.08 * Math.cos(w); want.lid = 0.22; want.angry = -0.8; want.browUp = 0.14; want.jaw = 0.55 + 0.15 * Math.sin(w); want.wide = 0.6;
        want.lookX = 0.42 * Math.sin(t * 6.5); want.lookY = 0.42 * Math.cos(t * 6.5); rate = 14;
        want.armR = -0.16 + 0.06 * Math.sin(w); want.armL = -0.16 + 0.06 * Math.sin(w + 1.5); want.clawR = 0.42 + 0.08 * Math.sin(w + 0.7); want.clawL = 0.42 + 0.08 * Math.sin(w + 2.2); want.openR = want.openL = 0.55; want.spread = 0.3;
        want.glow = 0.08; want.spark = t % 0.9 < 0.12 ? 0.4 : 0;
        break;
      }
      case 'cut': {                                             // hop! all feet in the air, tail straight up like a frightened cat
        const j = bump(s / 0.45);
        Y = 0.55 * j; feet = j; RZ = (v.cut % 2 ? -0.12 : 0.12) * bump(s / 0.6); T = [0.2, 5.65, -1.2]; C = [0.9, 6.6, -2.6]; want.bend = 1.2;
        want.lid = 0; want.wide = 1.3; want.angry = -1; want.browUp = 0.26; want.jaw = 1; want.armR = want.armL = 0.5; want.clawR = want.clawL = 0.7; want.openR = want.openL = 0.75; want.turn = (v.cut % 2 ? 0.25 : -0.25) * bump(s / 0.6); want.glow = 0.05; want.spark = s < 0.25 ? 0.8 : 0; rate = 24;
        break;
      }
      case 'defeated': {                                        // sits down on its belly, tail in a loose knot, waves with one claw
        const wave = s > 1.1 ? ease((s - 1.1) / 0.4) : 0, w = Math.sin(t * 6);
        Y = -1.2 + 0.03 * Math.sin(t * 2); RZ = 0.03 * Math.sin(t * 1.5); PX = -0.2; T = [2.85, 4.2 + 0.08 * Math.sin(t * 2), 0.5]; C = [2.5, 6.6, -2.4]; want.knot = 1; want.bend = 1.6; want.aimX = 5.2; want.aimY = 1.6; want.aimZ = 3.6; rate = 6;
        want.spread = 0.7; want.nod = 0.06; want.tiltHead = 0.12 + 0.05 * Math.sin(t * 1.5); want.lid = 0.12; want.cheek = 0.8; want.angry = -0.8; want.browUp = 0.18; want.sit = 1; want.smile = 1; want.jaw = 0.35; want.lookX = 0;
        want.armR = 0.2; want.clawR = 0.25; want.reach = 0.25; want.openR = 0.3; want.armL = lerp(0.2, 0.75 + 0.1 * w, wave); want.clawL = lerp(0.25, 0.9 + 0.22 * w, wave); want.openL = 0.4 + 0.2 * w * wave; want.glow = 0.1;
        break;
      }
    }
    rate *= 0.25 + 0.75 * ease(s / 0.12);                        // a new gesture starts softly, then goes at its own speed
    p.to(want, rate, dt); y.to(Y, dt); pitch.to(PX, dt); roll.to(RZ, dt); x.to(X, dt); jolt.to(0, dt);
    const quick = v.mood === 'idle' || v.mood === 'dizzy' || v.mood === 'defeated' ? 4 : 18;
    for (let i = 0; i < 3; i++) { goal[i] = damp(goal[i], T[i], quick, dt); goal[i + 3] = damp(goal[i + 3], C[i], quick, dt); tip[i].to(goal[i], dt); swing[i].to(goal[i + 3], dt); }
    const o = p.now;

    // body and head
    n.body.position.set(bodyRest.x + x.x, bodyRest.y + Math.max(-1.28, y.x), bodyRest.z + o.z); n.body.rotation.set(pitch.x, -roll.x * 0.25 + o.turn * 0.25, roll.x);
    n.head.rotation.set(o.nod - pitch.x * 0.35 + jolt.x * 0.12, o.turn, -o.tiltHead - roll.x * 0.3);
    const wide = 1 + 0.1 * o.wide;
    for (const [sd, k] of [['_R', 1], ['_L', -1]] as const) {
      n['eye' + sd].rotation.set(o.lookX, o.lookY, 0); n['eye' + sd].scale.setScalar(wide); n['lid' + sd].scale.setScalar(wide); n['cheek' + sd].scale.setScalar(wide);
      n['lid' + sd].rotation.set(o.lid, 0, (o.angry > 0 ? 0.42 : 0.15) * o.angry * k); n['cheek' + sd].rotation.set(-lerp(-0.25, 0.85, o.cheek), 0, -0.12 * o.cheek * k);
      const brow = n['brow' + sd]; brow.rotation.z = (o.angry - 1) * 0.24 * k; brow.position.copy(m.rest('brow' + sd)); brow.position.y += o.browUp + jolt.x * 0.05;
      n['jaw' + sd].rotation.set(-0.25 * o.jaw, 0, (0.45 * o.jaw + 0.35 * o.smile) * k);
      const R = k > 0;
      n['arm' + sd].rotation.set(-o.reach * 0.3, -o.reach * 0.5 * k, (R ? o.armR : o.armL) * k - roll.x * 0.25); n['claw' + sd].rotation.set(-o.reach * 0.6, 0, (R ? o.clawR : o.clawL) * k); n['thumb' + sd].rotation.z = -(R ? o.openR : o.openL) * k;
    }
    n.smile.visible = o.smile > 0.3; n.smile.scale.setScalar(Math.max(0.01, o.smile));
    n.body.updateMatrix();

    // legs
    for (const l of legs) {
      v0.copy(l.hip).sub(bodyRest).applyMatrix4(n.body.matrix);                                                             // hip
      const step = walk ? t * 22 + l.phase * Math.PI + l.i * 0.6 : 0;
      v1.copy(l.foot); v1.x += l.side * 0.75 * o.spread + x.x * 0.15; v1.z += o.z * (walk ? 1 : clamp01((-o.z - 1) / 1.5)) + (l.i - 0.8) * -0.35 * o.spread;
      if (l.i === 0) { v1.x += l.side * 0.35 * o.sit; v1.y += 0.35 * o.sit; v1.z += 1.9 * o.sit; }                         // sitting: front feet out, like a teddy bear
      if (walk) { v1.z += 0.45 * Math.cos(step); v1.y += 0.45 * Math.max(0, Math.sin(step)); }
      if (feet) { v1.y += 0.45 * feet; v1.x += l.side * 0.25 * feet; }
      v2.subVectors(v1, v0); const d = Math.min(v2.length(), (l.a + l.b) * 0.995); v2.normalize();
      const along = (l.a * l.a - l.b * l.b + d * d) / (2 * d), high = Math.sqrt(Math.max(0, l.a * l.a - along * along));
      up.set(l.side * 0.75, 1, 0.1 - 0.35 * l.i); up.addScaledVector(v2, -up.dot(v2)).normalize();                           // the knee points up and out
      l.thigh.position.copy(v0); l.shin.position.copy(v0).addScaledVector(v2, along).addScaledVector(up, high);
      v1.copy(v0).addScaledVector(v2, d);
      l.thigh.quaternion.setFromUnitVectors(l.up, fwd.subVectors(l.shin.position, v0).normalize());
      l.shin.quaternion.setFromUnitVectors(l.down, fwd.subVectors(v1, l.shin.position).normalize());
    }

    // tail: curve from the back of the body through `swing` to `tip`, arriving in the direction the cannon looks
    P[0].copy(base).applyMatrix4(n.body.matrix); P[3].set(tip[0].x, tip[1].x, tip[2].x + o.z * 0.6); P[1].set(swing[0].x, swing[1].x, swing[2].x + o.z * 0.6);
    fwd.set(o.aimX, o.aimY, o.aimZ).sub(P[3]).normalize(); aim.lerp(fwd, 1 - Math.exp(-12 * dt)).normalize();
    P[2].copy(P[3]).addScaledVector(aim, -o.bend); P[2].y += 0.5;
    for (let i = 0; i < 33; i++) {
      const u = i / 32, w = 1 - u;
      pts[i].copy(P[0]).multiplyScalar(w * w * w).addScaledVector(P[1], 3 * w * w * u).addScaledVector(P[2], 3 * w * u * u).addScaledVector(P[3], u * u * u);
      if (o.knot > 0.01) { pts[i].lerp(knot[i], o.knot); pts[i].y += o.knot * (1 - o.sit) * Math.min(1, u * 3); }       // standing: above the back, to be seen
      len[i] = i ? len[i - 1] + pts[i].distanceTo(pts[i - 1]) : 0;
    }
    const gap = len[32] / (SEG + 0.55);
    side.set(1, 0, 0);
    for (let i = 0; i <= SEG; i++) {
      const g = i < SEG ? n[`seg_${i}`] : n.tip;
      at(i < SEG ? gap * (i + 0.4) : len[32], g.position, fwd);
      if (i === SEG) fwd.copy(aim);
      side.addScaledVector(fwd, -side.dot(fwd)).normalize(); up.crossVectors(side, fwd);                                    // up = the segment's z: lamps look outwards, no twist
      g.quaternion.setFromRotationMatrix(M.makeBasis(side, fwd, up));
      if (i < SEG) { const e = Math.min(1.3, Math.max(0.72, gap / LONG)); g.scale.set(1 - (e - 1) * 0.25, e, 1 - (e - 1) * 0.25); }
    }

    hose.update(pts);

    // light
    const g = o.glow, beat = 1 + 0.06 * Math.sin(t * 41) * clamp01(g);
    lampColor.lerpColors(COOL, GOLD, ease((g - 0.35) / 0.5)).multiplyScalar(0.75 + 0.35 * clamp01(g * 1.5)); coreColor.lerpColors(DIM, HOT, ease(g * 1.05));
    n.core.scale.set((0.85 + 0.35 * g) * beat, (0.7 + 1.1 * g) * beat, (0.85 + 0.35 * g) * beat);
    halo.scale.setScalar((1.0 + 2.9 * g) * beat); halo.material.opacity = clamp01(0.12 + 0.75 * g);
    sparks.update(o.spark, t);

    // armour: which pieces are still on
    const flying = v.mood === 'cut' ? s : 9;
    for (let i = 0; i < flies.length; i++) {
      const f = flies[i], spot = i < SPOTS.length; let left = false, hits = 0, last = -1;
      if (spot) { for (let j = 0; j < v.plates; j++) if (mod(j, SPOTS.length) === i) { if (j < v.cut) { hits++; last = j; } else left = true; } }
      else { const need = Math.ceil(v.plates * (i === SPOTS.length ? 0.4 : 0.75)); left = v.cut < need; last = need - 1; hits = left ? 0 : 1; }
      const gone = !left && hits > 0, now = last === v.cut - 1, u = flying;
      f.o.visible = !gone || (now && u < 0.8); f.o.position.copy(f.rest); f.o.rotation.set(0, 0, 0);
      if (gone && f.o.visible) {                                // flies off in an arc, towards us and to its side
        const sd = f.side || (v.cut % 2 ? 1 : -1);
        f.o.position.x += sd * 3.2 * u; f.o.position.y += 4.2 * u - 7.5 * u * u; f.o.position.z += 2.6 * u; f.o.rotation.set(7 * u, 3 * u, -6 * u * sd);
      } else if (hits) {                                        // hangs by one screw
        const wob = 0.12 * jolt.x + 0.04 * Math.sin(t * 4 + i);
        f.o.rotation.z = (f.side || 1) * (-0.3 + wob); f.o.position.y += i ? -0.12 : 0.08; f.o.position.z += i ? 0.14 : 0.3; f.o.position.x += 0.1 * (f.side || 1);
      }
    }
    root.updateWorldMatrix(true, true);                         // muzzle() and plate() are read right after update()
  }

  /** Offset of the golden plate from the origin of its piece, so that it stands in front of it and clear of the eyes. */
  const OFF = [[0, 0.22, 0.6], [0, 0, 0.45], [-0.12, 0.25, 1.25], [0, 0.12, 0.85], [0, 0, 0.45], [0.12, 0.25, 1.25]], parents = SPOTS.map((k) => n[k].parent!), rests = SPOTS.map((k) => m.rest(k));
  const rig: EnemyRig = {
    root, update,
    muzzle: (_attack, out) => n.muzzle.getWorldPosition(out),
    plate: (i, out) => { const j = mod(i, SPOTS.length); parents[j].localToWorld(out.copy(rests[j]).add(v0.fromArray(OFF[j]))); out.y = Math.max(out.y, 1.65); return out; },
  };
  return rig;
};
export default makeScorpion;

/** Soft round glow. */
function glowMap() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(0.6, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}
/** Little lightning around the mouth of the cannon: flat zigzags facing along +y, new ones 14 times a second. One draw call. */
function makeSparks() {
  const ARMS = 6, KNOTS = 6, pos = new Float32Array(ARMS * KNOTS * 2 * 3), idx: number[] = [];
  for (let a = 0; a < ARMS; a++) for (let k = 0; k < KNOTS - 1; k++) { const i = (a * KNOTS + k) * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  const geo = new BufferGeometry(), at = new BufferAttribute(pos, 3); geo.setAttribute('position', at); geo.setIndex(idx);
  const mesh = new Mesh(geo, new MeshBasicMaterial({ color: new Color('#FFE58A'), side: DoubleSide, toneMapped: false, fog: false })); mesh.frustumCulled = false;
  return {
    mesh,
    update(k: number, t: number) {
      mesh.visible = k > 0.08; if (!mesh.visible) return;
      const seed = Math.floor(t * 14);
      for (let a = 0; a < ARMS; a++) {
        const h = (j: number) => hash(seed * 31.7 + a * 7.3 + j * 3.1), on = h(0) < 0.35 + 0.65 * k, dir = (a + h(1)) / ARMS * 6.283, L = on ? (0.5 + 1.1 * h(2)) * (0.35 + 0.75 * k) : 0;
        for (let i = 0; i < KNOTS; i++) {
          const f = i / (KNOTS - 1), r = 0.42 + L * f, b = dir + (i % 2 ? 1 : -1) * (0.1 + 0.28 * h(5 + i)) * f, w = on ? 0.075 * (1 - f * 0.85) : 0, c = Math.cos(b), s = Math.sin(b), o = (a * KNOTS + i) * 6;
          pos[o] = c * r - s * w; pos[o + 2] = s * r + c * w; pos[o + 3] = c * r + s * w; pos[o + 5] = s * r - c * w; pos[o + 1] = pos[o + 4] = -0.12 + f * 0.25;
        }
      }
      at.needsUpdate = true;
    },
  };
}
/** The dark flexible core of the tail, seen between the segments. */
function makeHose(rings: number) {
  const N = 8, pos = new Float32Array(rings * N * 3), nor = new Float32Array(rings * N * 3), idx: number[] = [];
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); }
  const geo = new BufferGeometry(), P = new BufferAttribute(pos, 3), Q = new BufferAttribute(nor, 3); geo.setAttribute('position', P); geo.setAttribute('normal', Q); geo.setIndex(idx);
  const mesh = new Mesh(geo, new MeshStandardMaterial({ color: '#23242C', roughness: 0.62, metalness: 0.2 })); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  const x = new Vector3(), y = new Vector3(), d = new Vector3(), r = new Vector3();
  return {
    mesh,
    update(pts: Vector3[]) {
      x.set(1, 0, 0);
      for (let i = 0; i < rings; i++) {
        d.subVectors(pts[Math.min(rings - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); x.addScaledVector(d, -x.dot(d)).normalize(); y.crossVectors(d, x);
        const R = 0.47 - 0.1 * i / rings;
        for (let j = 0; j < N; j++) { const a = j / N * Math.PI * 2; r.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); r.toArray(nor, (i * N + j) * 3); r.multiplyScalar(R).add(pts[i]).toArray(pos, (i * N + j) * 3); }
      }
      P.needsUpdate = Q.needsUpdate = true;
    },
  };
}
