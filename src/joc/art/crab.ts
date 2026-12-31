/**
 * Level 2: the emerald crab, proud of its claws. Model: blender/crab.py. Same pattern as dummy.ts, with three additions:
 *   - every number sits on its own spring (`flex`), so gestures overshoot and settle by themselves;
 *   - the feet stand on the ground and the legs reach for them (two-bone), so the body can drop, lean and jump freely;
 *   - a claw is told where its MIDDLE is and how it is rolled; the wrist follows and the hose arm stretches to it.
 * All claw numbers are written for the right claw; the left one is the mirror image.
 */
import { Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { EnemyRig, EnemyView, MakeEnemy } from '../types.ts';
import { bump, clamp01, damp, ease, lerp, loadModel, springy } from '../../comun/load.ts';

/** Claw: middle x (outwards), y, z; roll (+ = the opening turns downwards); jaw (+ = open); yaw (+ = turned inwards); size. */
const CLAW = { x: 3.25, y: 4.1, z: 0.95, roll: 0, jaw: 0, yaw: 0.12, size: 1 };
const BODY = {
  x: 0, drop: 0, z: 0, pitch: 0, yaw: 0, bank: 0,          // body: place, nod (+ = forwards), turn, bank (+ = right side up)
  lid: 0.42, angry: 0, lookX: 0.16, lookY: 0, wide: 0,     // eyes; the hero is lower than we are; wide = stalks stretch in surprise
  stalkX: 0, stalkZ: 0, splay: 0, hop: 0, light: 0,        // stalks; feet outwards; feet off the ground; light in the claws
};
type Claw = typeof CLAW; type Body = typeof BODY;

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

const SPOTS = 7, EXTRA = 4;

const makeCrab: MakeEnemy = async () => {
  const m = await loadModel('crab'), n = Object.fromEntries(m.names.map((k) => [k, m.part(k)]));
  const root = new Group(); root.add(m.root); m.root.scale.setScalar(0.955);   // with every gesture it stays inside ENEMY_BOX
  const body = flex(BODY), right = flex(CLAW), left = flex(CLAW), sway = springy(0, 70, 4), nod = springy(0, 70, 4);
  const bodyRest = m.rest('body'), armRest = m.rest('arm_R').clone(), reach = m.rest('claw_R').x - armRest.x, middle = m.rest('spark_R'), lids = { x: 0, z: 0 };
  const legs = [0, 1, 2].flatMap((i) => [1, -1].map((s) => ({ i, s, ...makeLeg(n[`leg${i}_${s > 0 ? 'R' : 'L'}`], n[`shin${i}_${s > 0 ? 'R' : 'L'}`], n[`foot${i}_${s > 0 ? 'R' : 'L'}`], bodyRest) })));
  const wrist = new Vector3(), foot = new Vector3(), from = new Vector3(), axis = new Vector3(), X = new Vector3(1, 0, 0), tmp = new Vector3();
  let line: string | null = null, saidAt = -1, spin = 0;                // what it is saying, since when; turns round itself
  let mood: EnemyView['mood'] | null = null, side = 1, enter = 0;      // side: 1 = the right claw attacks, -1 = the left one, 0 = both

  function update(v: EnemyView, t: number, dt: number) {
    const s = v.since / 1000, b: Partial<Body> = {}, r: Partial<Claw> = {}, l: Partial<Claw> = {}, worn = clamp01(v.cut / Math.max(1, v.plates));
    let rate = 9, ring = 0.6, mouth: 'smile' | 'oh' | 'frown' = 'smile', walk = 0, roll = 0;
    const both = (o: Partial<Claw>) => { Object.assign(r, o); Object.assign(l, o); };
    if (v.mood !== mood) {                                   // one push at the start; the springs do the rest
      if (v.mood === 'blocked') { nod.kick(-5); sway.kick(side * -4); }
      if (v.mood === 'cut') { nod.kick(-3); sway.kick(v.cut % 2 ? 3 : -3); }
      if (v.mood === 'defeated') nod.kick(3);
      mood = v.mood;
    }
    let x = 0; const talk = v.mood === 'idle' && line ? /spin/i.test(line) ? 'spin' : /danc/i.test(line) ? 'dance' : 'talk' : null;
    if (!talk) saidAt = -1; else if (saidAt < 0) saidAt = t;
    const said = t - saidAt, half = Math.PI * 2;
    spin = talk === 'spin' ? 2 * half * ease(said / 1.7) : damp(spin, half * Math.round(spin / half), 6, dt); if (!talk && Math.abs(spin % half) < 0.01) spin = 0;
    switch (v.mood) {
      case 'intro': {                                        // scuttles in sideways, stops with a lurch, lifts both claws and snaps them twice
        x = 10.5 * (1 - ease(s / 1.15)); walk = 1 - ease((s - 0.9) / 0.3);
        const show = ease((s - 1.1) / 0.25);
        b.bank = 0.14 * walk - 0.05 * bump((s - 1) / 0.4); b.drop = lerp(-0.12, 0.3, show) + 0.08 * Math.abs(Math.sin(t * 15)) * walk; b.pitch = -0.1 * show; b.lookY = -0.3 * walk;
        const snap = Math.abs(Math.sin((s - 1.2) * 9)) * show * (s < 1.95 ? 1 : 0);
        both({ y: lerp(3.7, 4.35, show), jaw: 0.35 * snap - 0.1, roll: lerp(0.25, -0.15, show) }); b.lid = lerp(0.5, 0.2, show); rate = 13; ring = 0.5;
        break;
      }
      case 'idle': {                                         // breathes, shifts its weight, polishes its pride: a small snap now and then
        const w = Math.sin(t * 0.9), snap = t % 4.6 < 0.5 ? Math.abs(Math.sin((t % 4.6) * Math.PI * 4)) : 0;
        b.drop = 0.06 * Math.sin(t * 2.3) - 0.12 * worn; b.x = 0.12 * w; b.bank = 0.035 * w; b.yaw = 0.05 * Math.sin(t * 0.7); b.lookY = -0.1 * w; b.stalkZ = 0.06 * Math.sin(t * 2.3 - 1);
        Object.assign(r, { y: 4.1 + 0.1 * Math.sin(t * 2.3 - 0.7), roll: 0.06 * Math.sin(t * 1.3), jaw: 0.3 * snap });
        Object.assign(l, { y: 4.1 + 0.1 * Math.sin(t * 2.3 - 1.4), roll: 0.06 * Math.sin(t * 1.3 + 2), jaw: -0.05 });
        if (t % 3.9 < 0.13) { b.lid = 1.2; rate = 40; ring = 1; }
        if (talk === 'spin') {                               // two turns like a top, claws out, then a wobble
          const go = bump(said / 1.7), after = said > 1.7 ? 1 : 0;
          b.hop = 0.35 * go; b.drop = 0.15 * go; b.bank = 0.1 * Math.sin(t * 9) * (go + after); b.stalkZ = 0.2 * Math.sin(t * 7) * after; walk = 0.7 * go; roll = after; both({ x: 2.95, y: 3.9, roll: -0.3, jaw: 0.5 }); mouth = 'oh'; rate = 14;
        } else if (talk === 'dance') {                       // steps to one side and the other, the claw on that side up and snapping
          const step = said * 5.2, d = Math.sin(step), up = clamp01(0.5 + d);
          b.x = 0.7 * d; b.bank = -0.13 * d; b.drop = 0.2 * Math.abs(Math.cos(step)); b.lid = 0.7; b.angry = -0.6; b.stalkZ = 0.2 * d; walk = 0.6;
          const snap = 0.35 * Math.abs(Math.sin(step * 2)); Object.assign(r, { y: 3.5 + 0.85 * up, roll: 0.25 * d, jaw: snap }); Object.assign(l, { y: 4.35 - 0.85 * up, roll: -0.25 * d, jaw: 0.35 - snap }); rate = 16;
        } else if (talk) {                                   // speaks with its claws
          const beat = Math.sin(said * 6.5);
          b.drop = 0.1 * Math.abs(beat); b.bank = 0.06 * beat; b.lid = 0.55; b.angry = -0.4; b.stalkZ = 0.1 * beat; Object.assign(r, { y: 4.05 + 0.22 * beat, jaw: 0.25 + 0.2 * beat }); Object.assign(l, { y: 4.05 - 0.22 * beat, jaw: 0.25 - 0.2 * beat }); rate = 14;
        }
        break;
      }
      case 'windup': case 'strike': {
        const line = ((v.attack?.line ?? 0) % 180 + 180) % 180, k = v.mood === 'strike' ? 1 : v.k;
        // From which side: the upper end of the line; a line from straight above needs both claws.
        side = line <= 72 ? 1 : line < 80 ? (80 - line) / 8 : line <= 100 ? 0 : line < 108 ? (100 - line) / 8 : -1;
        const up = ease(k / 0.45), pull = ease((k - 0.4) / 0.42), go = ease((k - 0.86) / 0.12), tense = pull * (1 - go) * 0.05;
        const aim = (deg: number, w: number, out: Partial<Claw>) => {   // deg: the line as seen by this claw, 0 = from its side, 90 = from above
          const a = deg * Math.PI / 180, high = Math.sin(a), wide = Math.cos(a), top = clamp01((deg - 70) / 15);
          const px = lerp(Math.max(1.9, 3.3 * Math.pow(Math.max(0, wide), 0.6)) + 0.2 * pull * wide * wide, 0.15 + 0.7 * top, go), py = lerp(2.75 + 1.05 * high + 0.1 * pull, 2.7 - 0.35 * high, go);
          Object.assign(out, {
            x: lerp(lerp(CLAW.x, px, up), lerp(CLAW.x, 2.6, up), 1 - w), y: lerp(lerp(CLAW.y, py, up), lerp(CLAW.y, 3.0, up), 1 - w), z: lerp(lerp(CLAW.z, 0.8 + 0.8 * go, up), lerp(CLAW.z, 0.3, up), 1 - w),
            size: lerp(1 + 0.08 * up, 1 - 0.1 * up, 1 - w),
            roll: lerp(lerp(0, a * (1 - 0.35 * top) - 0.12 * pull + 0.25 * go, up), 0.3, 1 - w), jaw: lerp(0.12 + 0.55 * pull - 0.75 * go, -0.25, 1 - w) + tense * Math.sin(t * 40), yaw: lerp(0.15 + 0.3 * go, 0.35, 1 - w),
          });
        };
        aim(line < 90 ? line : 180 - line, clamp01(1 + side), r); aim(line > 90 ? 180 - line : line, clamp01(1 - side), l);
        const flat = Math.abs(Math.cos(line * Math.PI / 180));  // 1 = a line from the side, 0 = from above
        b.x = side * lerp(-0.55 * up * flat, 0.25, go); b.yaw = side * lerp(0.18 * pull + 0.06 * up, -0.3, go); b.bank = side * lerp(0.17 * up * (1.15 - flat) + 0.05 * pull, -0.13, go);
        b.drop = lerp(-0.18 * up - 0.3 * pull * (0.4 + 0.6 * flat), -0.1, go); b.pitch = lerp(-0.07 * up - 0.13 * pull * (1.3 - flat), 0.2, go); b.z = lerp(-0.45 * pull, 0.3, go);
        b.lid = 0.62; b.angry = 0.85; b.lookX = 0.14; b.lookY = side * 0.4 * up * (1 - pull); b.stalkZ = side * -0.16 * up * (1 - go); b.stalkX = 0.12 * pull; b.light = lerp(0.25 * up, 1, pull); b.hop = 0;
        mouth = 'frown'; rate = go > 0 ? 24 : 11; ring = go > 0 ? 0.7 : 0.62;
        if (v.mood === 'strike') { b.x += 0.05 * Math.sin(t * 34); b.bank += 0.02 * Math.sin(t * 41); b.pitch = 0.24; b.lid = 0.75; }
        break;
      }
      case 'blocked': {                                      // thrown back on its rear legs, the claw flies open and then gets shaken
        const back = 1 - ease((s - 0.3) / 0.5), ouch = Math.sin(t * 24) * bump((s - 0.2) / 0.7), hit = { x: 2.75, y: 4.1, z: 0.9, roll: -0.3 + 0.12 * ouch, jaw: 0.6 * back + 0.1, yaw: 0 }, other = { x: 2.9, y: 3.5, roll: -0.25, jaw: 0.25 };
        Object.assign(r, side >= 0 ? hit : other); Object.assign(l, side <= 0 ? hit : other);
        b.pitch = -0.2 * back; b.z = -0.75 * back - 0.1; b.drop = 0.22 * back; b.bank = side * 0.12 * back; b.yaw = side * 0.12 * back; b.x = side * -0.15 * back; b.hop = 0.3 * bump(s / 0.35);
        b.lid = 0; b.wide = back; b.lookX = 0.08; mouth = 'oh'; rate = 15; ring = 0.5;
        break;
      }
      case 'laugh': {                                        // bounces and claps its claws like castanets
        const beat = Math.abs(Math.sin(t * 9.5));
        b.drop = 0.2 * beat - 0.12; b.pitch = -0.1; b.bank = 0.09 * Math.sin(t * 9.5); b.lid = 0.78; b.angry = -0.6; b.stalkZ = 0.14 * Math.sin(t * 9.5 + 1);
        Object.assign(r, { x: 3.0, y: 3.75 + 0.35 * beat, roll: 0.2, jaw: 0.4 * beat - 0.15, yaw: 0.3 }); Object.assign(l, { x: 3.0, y: 3.75 + 0.35 * (1 - beat), roll: 0.2, jaw: 0.4 * (1 - beat) - 0.15, yaw: 0.3 }); rate = 18; ring = 0.7;
        break;
      }
      case 'dizzy': {                                        // slow circles, guard wide open; slow enough to follow the plates
        const w = t * 2.9; roll = 1;
        b.x = 0.16 * Math.cos(w); b.z = 0.12 * Math.sin(w); b.bank = 0.1 * Math.cos(w + 0.4); b.pitch = 0.07 * Math.sin(w) - 0.03; b.drop = -0.2 + 0.05 * Math.sin(w * 2);
        b.lid = 0.3; b.angry = -0.7; b.stalkZ = 0.24 * Math.sin(w + 0.9); b.stalkX = 0.15 * Math.cos(w + 0.9);
        Object.assign(r, { x: 2.95, y: 4.05 + 0.12 * Math.sin(w), roll: -0.34 + 0.08 * Math.cos(w), jaw: 0.4, yaw: -0.1 }); Object.assign(l, { x: 2.95, y: 4.05 + 0.12 * Math.sin(w + 1.6), roll: -0.34 + 0.08 * Math.cos(w + 2), jaw: 0.4, yaw: -0.1 });
        mouth = 'oh'; rate = 10; ring = 0.6;
        break;
      }
      case 'cut': {                                          // all six feet leave the ground
        const up = bump(s / 0.42), d = v.cut % 2 ? 1 : -1;
        b.drop = 0.6 * up - 0.25 * bump((s - 0.4) / 0.25); b.hop = up; b.yaw = 0.28 * d * bump(s / 0.55); b.bank = 0.14 * d * up; b.splay = up; b.wide = 1; b.lid = -0.05; b.lookX = 0.05;
        both({ x: 3.0, y: 4.0, roll: -0.25, jaw: 0.6, yaw: 0 }); mouth = 'oh'; rate = 22; ring = 0.55;
        break;
      }
      case 'defeated': {                                     // sits down with a bump, legs out, one claw in its lap, waves with the other
        const wave = s > 1 ? Math.sin(t * 5.5) : 0, sit = ease(s / 0.5);
        b.drop = -1.18 * sit + 0.03 * Math.sin(t * 2); b.pitch = -0.12; b.bank = 0.05 * Math.sin(t * 1.5); b.splay = 0.85; b.lid = 0.42; b.angry = -0.75; b.lookX = -0.02; b.stalkZ = 0.12 * Math.sin(t * 1.5 + 0.6);
        Object.assign(l, { x: 2.95, y: 2.25, z: 1.3, roll: 0.15, jaw: -0.1, yaw: 0.35 }); Object.assign(r, s < 0.8 ? { x: 3.2, y: 2.6, roll: -0.3, jaw: 0.3 } : { x: 3.05, y: 3.75, z: 1.1, roll: 0.02 + 0.24 * wave, jaw: 0.2 + 0.12 * wave });
        rate = 8; ring = 0.5;
        break;
      }
    }
    enter = v.mood === 'intro' ? x : damp(enter, 0, 6, dt);
    body.to(b, rate, ring, dt); right.to(r, rate * 1.05, ring, dt); left.to(l, rate * 0.95, ring, dt); sway.to(0, dt); nod.to(0, dt);

    // body
    const q = body.now; m.root.position.x = enter; m.root.rotation.y = spin;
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
      const claw = n[`claw_${S}`]; claw.position.copy(wrist); claw.rotation.set(0, -d * c.yaw, d * c.roll); claw.scale.setScalar(c.size);
      n[`jaw_${S}`].rotation.z = -d * Math.max(-0.42, c.jaw);
      const arm = n[`arm_${S}`]; from.set(armRest.x * d, armRest.y, armRest.z); axis.copy(wrist).sub(from); const len = axis.length();
      arm.quaternion.setFromUnitVectors(tmp.copy(X).multiplyScalar(d), axis.divideScalar(len)); arm.scale.set(len / reach, 1, 1);
      const spark = n[`spark_${S}`], glow = clamp01(q.light) * clamp01(1 + d * side); spark.visible = glow > 0.04 && (v.mood === 'windup' || v.mood === 'strike');
      spark.scale.setScalar(glow * (1.15 + 0.08 * Math.sin(t * 31)));
    }
    // legs
    for (const g of legs) {
      const step = t * 17 + g.i * 2.1 + (g.s > 0 ? 0 : 1.6);
      foot.copy(g.foot0); foot.x += g.s * 0.28 * q.splay + 0.45 * walk * Math.cos(step); foot.z += 0.2 * q.splay * (1 - g.i);
      foot.y += Math.max(0, 0.42 * q.hop * (g.i === 1 ? 0.8 : 1)) + 0.45 * walk * Math.max(0, Math.sin(step));
      if (v.mood === 'idle') foot.y += 0.16 * bump((t * 0.45 + g.i * 0.37 + (g.s > 0 ? 0 : 0.5)) % 3 / 0.18);     // now and then a foot taps
      g.move(n.body.matrix, foot);
    }
    // armour: cut plates are gone, the ones that go next hang loose
    for (let i = 0; i < SPOTS; i++) n[`plate_${i}`].visible = i >= v.cut;
    for (let i = 0; i < EXTRA; i++) { const e = n[`extra_${i}`], loose = clamp01(v.cut - 3 - i); e.visible = i + SPOTS >= v.cut; e.rotation.set(0.1 * loose, 0, (i % 2 ? 1 : -1) * loose * (0.14 + 0.03 * Math.sin(t * 9 + i))); }
    root.updateWorldMatrix(true, true);                      // muzzle() and plate() are read right after update()
  }
  const rig: EnemyRig & { says(l: string | null): void } = {
    root, update, says(l) { line = l; },
    muzzle: (_attack, out) => { n.spark_R.getWorldPosition(out); n.spark_L.getWorldPosition(tmp); return out.lerp(tmp, (1 - side) / 2); },
    plate: (i, out) => { n[`plate_${((i % SPOTS) + SPOTS) % SPOTS}`].getWorldPosition(out); out.z += 0.15; return out; },
  };
  return rig;
};
export default makeCrab;
