/**
 * Scuipici: a small round young dragon with a neck as long as the rest of him and cheeks like balloons (blender/pod_recruits.py). His bow is his mouth: he breathes in, the cheeks fill and glow, the neck goes back
 * like a slingshot, then he spits a ball of fire. Kind, blow, times and points are those of the cricket of level 4 (src/drum-nou/art/recruit-bow.ts); `weapon` = his lips; the ball in the air is drawn by view/fx, as the arrow was.
 * His jokes: the first time only a small cloud comes out; his own fire comes back from the shield, he swallows it, one sees it go down the neck, then he smokes; he lands in himself like a concertina;
 * beaten he goes off like a rocket on his own hiccups; over the wall first comes only a periscope.
 */
import { Quaternion, Vector3 } from 'three';
import { srgb } from '../../comun/load.ts';
import { AT, bump, clamp, clamp01, damp, danger, ease, flash, Hat, makeFigure, pose, SIDES, Sway, type Measures } from '../../drum-nou/art/recruit-kit.ts';
import type { MakeRecruit, RecruitRig } from '../look.ts';
import type { Recruit, RoadView } from '../types.ts';
import { FireBall } from './recruit-fire.ts';
import { old, PARTS, Young, type Look } from './recruit-young.ts';

const RINGS = ['nk0', 'nk1', 'nk2', 'nk3', 'nk4', 'nk5'] as const, STEP = 0.1;
const M: Measures = { model: 'pod/recruit-bow', weapon: 'mouth', one: ['hips', 'chest', 'flap', 'hat', 'mouth', ...RINGS, ...PARTS.one], pairs: ['cheek', ...PARTS.pairs], thin: PARTS.thin, waist: 0.07, neck: 0.25, shoulder: [0.185, 0.175], joint: [0.12, -0.06], upper: 0.19, fore: 0.2, thigh: 0.17, shin: 0.17, shaft: 'y', middle: 0.9, broad: 1.28, high: 1.12 };
/** Seconds of the fire in the air; radius of the ball; length of the neck; how long before the end of the winding up the neck lets go. */
const FLY = 0.4, SIZE = 0.15, LONG = 0.58, QUICK = 0.1;
/** `a` = the neck: 1 long, 0.35 a concertina; `b` = head ahead (+) or pulled back (-), units; `c` = cheeks 0..1. */
const STAND = pose(null, { hip: [0, 0.42, 0], free: [1, 1], handL: [0.36, 0.52, 0.2], handR: [-0.36, 0.52, 0.2], footL: [0.22, 0, 0.05], footR: [-0.22, 0, -0.02], out: 0.8, a: 1, b: 0.04 });
/** Hands on the belly, proud of what is in it. */
const PROUD = pose(STAND, { bend: -0.12, handL: [0.2, 0.5, 0.36], handR: [-0.2, 0.5, 0.36], open: [1, 1], a: 1.08, b: -0.02, nod: -0.1 });
/** Breathing in: legs wide, arms back, the whole of him one bow drawn backwards, two enormous cheeks. */
const DRAWN = pose(STAND, { hip: [0, 0.38, -0.06], bend: -0.2, handL: [0.52, 0.62, -0.18], handR: [-0.52, 0.62, -0.18], open: [1, 1], footL: [0.34, 0, 0.2], footR: [-0.34, 0, -0.2], a: 1.0, b: -0.36, c: 1, nod: 0.02 });
const SPIT = pose(STAND, { hip: [0, 0.38, 0.1], bend: 0.5, handL: [0.56, 0.86, -0.3], handR: [-0.56, 0.86, -0.3], open: [1, 1], footL: [0.34, 0, 0.26], footR: [-0.34, 0.05, -0.26], toe: [0, 0.6], a: 0.98, b: 0.36, c: 0, nod: 0.02, squash: 1.04 });
const LEAP = pose(STAND, { hip: [0, 0.48, 0], bend: 0.15, handL: [0.52, 0.98, 0.05], handR: [-0.52, 0.98, 0.05], open: [1, 1], footL: [0.34, 0.24, 0.12], footR: [-0.34, 0.14, -0.2], toe: [0.5, 0.5], a: 1.25, b: 0.1, out: 1 });
/** Sitting where he landed, the neck folded up. */
const SAT = pose(STAND, { hip: [0, 0.2, -0.05], bend: 0.05, handL: [0.42, 0.16, 0.05], handR: [-0.42, 0.16, 0.05], open: [1, 1], footL: [0.32, 0.04, 0.42], footR: [-0.32, 0.04, 0.42], toe: [-0.7, -0.7], a: 0.36, b: 0.02, squash: 0.86, out: 0.4 });
const OUCH = pose(STAND, { hip: [0, 0.4, -0.2], bend: -0.3, handL: [0.54, 0.84, 0.1], handR: [-0.54, 0.84, 0.1], open: [1, 1], footL: [0.3, 0.18, 0.3], footR: [-0.22, 0, -0.1], toe: [-0.7, 0], a: 0.8, b: -0.34, nod: -0.1 });
const DIZZY = pose(STAND, { hip: [0, 0.4, 0], handL: [0.5, 0.6, 0.2], handR: [-0.5, 0.6, 0.2], open: [1, 1], a: 1.0, b: 0 });
const SPENT = pose(STAND, { hip: [0, 0.34, -0.05], bend: 0.3, handL: [0.24, 0.3, 0.3], handR: [-0.24, 0.3, 0.3], footL: [0.26, 0, 0.1], a: 0.78, b: 0.26, nod: 0.0, roll: 0.16 });
const SCARED = pose(STAND, { hip: [0, 0.32, -0.12], bend: 0.1, handL: [0.12, 0.72, 0.32], handR: [-0.12, 0.72, 0.32], footL: [0.12, 0, 0.02], footR: [-0.12, 0, 0], a: 0.42, b: -0.03, out: -0.1 });
const SORRY = pose(STAND, { hip: [0, 0.4, -0.05], bend: 0.12, handL: [0.12, 0.56, 0.36], handR: [-0.12, 0.56, 0.36], footL: [0.12, 0, 0.05], footR: [-0.13, 0, 0], a: 0.8, b: 0.14, roll: 0.24, nod: 0.12, out: 0 });
const ROCKET = pose(STAND, { hip: [0, 0.46, 0], bend: 0.05, handL: [0.48, 0.42, -0.14], handR: [-0.48, 0.42, -0.14], open: [1, 1], footL: [0.18, 0.06, -0.14], footR: [-0.18, 0.02, -0.14], toe: [0.9, 0.9], a: 1.2, b: 0.05 });
const PEEP = pose(STAND, { hip: [0, 0.4, 0], handL: [0.3, 0.6, 0.1], handR: [-0.3, 0.6, 0.1], a: 1.1, b: 0.02 });

const make: MakeRecruit = async (): Promise<RecruitRig> => {
  const f = await makeFigure(M), b = f.bones, hat = new Hat(), flap = new Sway(), whip = new Sway(), ball = new FireBall(); f.root.add(ball.mesh); f.look.uCalm.value = srgb('#E8743A'); f.facing = 0.8;
  const face = new Young(f, { wide: 0.98, eye: 1.12, skin: '#E8743A', iris: '#4C7A34', tail: [-0.05, -0.17], link: 0.17, wings: [0.08, 0.17, -0.17], top: 0.90, stars: 0.42 });
  const T = new Vector3(), D = new Vector3(), A = new Vector3(), B = new Vector3(), P = new Vector3(), side = new Vector3(), lips = new Vector3(), head = new Vector3(), q = new Quaternion(), from = new Vector3(), way = new Vector3(), away = new Vector3();
  /** Where the fire is: in him, in the air, thrown back by the shield, swallowed, gone. */
  let /** his own fire has struck him: it counts as a blow, but not as one of the sword */ turned = false, at: 'in' | 'fly' | 'back' | 'down' | 'none' = 'in', age = 0, warned = 0, sorry = 0, gulp = 9, puffs = 0, belly = 0, hot = 0, size = 0;
  const cloud = (big: number, up = 0.6) => { face.mouth(P, 0.12); D.set(0, 0, 1).applyQuaternion(b.head.quaternion); face.smoke(P, D.x * 0.8, up, D.z * 0.8, big); };

  const act = (v: RoadView, g: Recruit, t: number, dt: number) => {
    const s = g.since, e = f.exact; let mood: Look = 'eager', x = 0, y = 0, talk = 0; f.speed = 15; face.jaw = null; face.flap = 0; face.wag = 0.35; face.lift = 0.3; face.sweat = false;
    switch (g.act) {
      case 'enter': {
        const w = f.enter(g); if (w < 1) { f.be(LEAP, 20); const k = Math.sin(t * 26); f.add('footL', 0.1 * k, 1); f.add('footR', -0.1 * k, 1); f.add('handR', 0.14 * k, 1); f.add('handL', -0.14 * k, 1); e.tumble = -0.3 * bump(w); mood = 'shock'; talk = 1; y = -0.6; face.flap = 1; face.lift = 0.8; }
        else { const p = w - 1; f.be(SAT, 34); f.add('squash', -0.2 * bump(p / 0.16)); mood = p < 0.14 ? 'ouch' : 'dizzy'; if (p < 0.02) hat.toss(2.6); } break;
      }
      case 'warn': {
        const left = Math.max(0, g.left - FLY), full = s + left, first = warned === 1 && full > 1.1, joke = first ? Math.min(0.5, full * 0.32) : 0, k = clamp01((s - joke) / Math.max(0.2, (full - joke) * 0.7)), hold = ease((s - joke - 0.2) / Math.max(0.2, full - joke - 0.25)), shake = Math.sin(t * 61) * hold;
        mood = 'cross'; face.jaw = 0; face.lift = 0.7;
        if (s < joke) { // breathes in, spits … a small cloud
          const p = s / joke; if (p < 0.45) { f.be(DRAWN, 24); f.set('c', 0.45); } else { f.be(SPIT, 34); f.set('b', 0.2); if (at === 'in' && puffs < 1) { puffs = 1; cloud(0.9); cloud(0.6, 1.1); } mood = 'shock'; face.jaw = 0.25; x = p > 0.7 ? 0.4 : 0; y = -0.7; }
        } else {
          // three gulps of air, each makes the cheeks larger; then he trembles, everything in him wants out
          f.be(DRAWN, 17); const gulps = Math.min(1, (Math.floor(k * 3) + ease((k * 3 % 1) * 1.8)) / 3); f.set('c', 0.18 + 0.82 * gulps); f.set('b', -0.12 - 0.26 * gulps); f.add('b', -0.05 * hold); f.add('a', 0.06 * Math.sin(k * Math.PI * 6)); f.add('hip', 0.007 * shake, 0); f.add('roll', 0.03 * shake); f.add('hip', -0.03 * hold, 1); f.set('squash', 1 + 0.05 * gulps); if (k < 0.95) face.jaw = 0.32 * bump(k * 3 % 1); else mood = 'strain'; if (hold > 0.75 && left > QUICK) mood = 'cross'; face.flap = 0.25 * hold;
          if (left < QUICK) { f.go(SPIT, ease(1 - left / QUICK)); f.set('c', 1 - 0.4 * (1 - left / QUICK)); f.speed = 44; mood = 'strain'; }
        } break;
      }
      case 'strike': { f.be(SPIT, 40); mood = s < 0.22 ? 'cross' : 'eager'; face.jaw = s < 0.24 ? 1.15 : 0.2; face.lift = 0.9; break; }
      case 'open': case 'after': case 'hurt': case 'stunned': {
        if (f.struck && g.hurt.by === 'return') { turned = true; at = 'down'; gulp = -0.1; }
        const cuts = f.hits - (turned ? 1 : 0), p = s + (cuts ? 1.5 : 0), pant = Math.sin(t * 9.5); mood = 'dizzy'; face.lift = -0.2;
        if (p < 0.44) { f.be(STAND, 20); f.set('a', 1.15); f.set('b', 0.08); f.set('nod', -0.35); mood = 'shock'; face.jaw = 1.2; y = 1; } // there it comes back
        else if (p < 0.95) { f.be(OUCH, 24); f.set('b', -0.08); f.set('a', 1.1); mood = p < 0.62 ? 'strain' : 'shock'; f.set('c', p < 0.62 ? 1 : 0.1); face.jaw = 0; f.set('handL', 0.12, 0); f.set('handL', 0.86, 1); f.set('handL', 0.2, 2); }
        else if (p < 2.1) { // smoke from his nose, the neck goes round and round
          const w = t * 7; f.be(DIZZY, 13); f.add('hip', 0.07 * Math.sin(w), 0); f.set('tilt', -0.2 * Math.sin(w)); f.add('bend', 0.1 * Math.cos(w)); f.set('roll', 0.3 * Math.sin(w - 0.9)); f.add('b', 0.16 * Math.cos(w - 0.6)); f.add('footL', 0.08 * Math.max(0, Math.sin(w)), 1); f.add('footR', 0.08 * Math.max(0, -Math.sin(w)), 1);
        } else { f.be(SPENT, 14); f.add('hip', 0.025 * pant, 1); f.add('b', 0.04 * pant); f.add('squash', 0.035 * pant); mood = 'tired'; }
        if (p > 0.95 && (puffs -= dt) < 0) { puffs = 0.42; cloud(0.75, 1.2); f.jolt.squash.kick(-0.9); } break;
      }
      case 'beaten': {
        const w = f.leave(old(v), g, { wait: 0.06, fly: 1.0, high: 2.6, eyes: 1.36, last: false }); if (w.at === 'wait') { f.be(OUCH, 40); mood = 'ouch'; }
        else if (w.at === 'fly') { f.be(ROCKET, 22); face.flap = 0.8; e.turn = Math.PI * 6 * ease(w.k); e.wheel = 0.45 * Math.sin(w.k * 13); e.tumble = -0.4 * bump(w.k * 1.4); mood = w.k < 0.3 ? 'ouch' : 'dizzy'; f.set('c', 0.5 + 0.5 * Math.sin(s * 30)); if ((puffs -= dt) < 0) { puffs = 0.13; P.copy(f.hips).y -= 0.2; face.smoke(P, 0, -2.4, 0, 1.3, 0.45); } }
        else { f.be(PEEP, 16); const c = f.clock; x = Math.sin(c * 1.9); f.set('look', 0.7 * Math.sin(c * 1.9)); f.set('a', 0.75 + 0.45 * w.k); mood = v.hero.act === 'slash' || v.hero.act === 'raise' ? 'scared' : 'eager'; f.show(w.at === 'peep'); } break;
      }
      default: {
        if (v.state === 'lost') { f.be(PROUD, 14); const k = Math.sin(t * 8.5); e.lift = 0.14 * Math.abs(k); f.add('roll', 0.25 * k); f.add('a', 0.1 * k); mood = 'happy'; face.wag = 1; face.flap = 0.4; break; }
        if (v.hero.act === 'hurt' || sorry > 0) { f.be(SORRY, 18); mood = 'sorry'; face.lift = -0.5; break; }
        if (v.hero.act === 'raise' || v.hero.act === 'special') { f.be(SCARED, 20); f.add('hip', 0.014 * Math.sin(t * 47), 0); mood = 'scared'; face.lift = -0.6; break; }
        // drums on his belly, the neck dances to it, a giggle
        f.be(PROUD, 15); const beat = t * 9; f.add('handL', 0.09 * Math.max(0, Math.sin(beat)), 2); f.add('handR', 0.09 * Math.max(0, -Math.sin(beat)), 2); f.add('b', 0.09 * Math.sin(beat * 0.5)); f.add('roll', 0.18 * Math.sin(beat * 0.5)); f.add('hip', -0.025 * Math.abs(Math.sin(beat)), 1); mood = 'happy'; face.wag = 0.9;
      }
    }
    if (sorry > 0) sorry -= dt; if (f.struck) { hat.toss(3.2, f.hits % 2 ? 6 : -6); f.bounce(v.hero.degrees, 0.6 + g.hurt.power * 0.5); face.knock(1); cloud(1.1); } if (g.hurt.since < 300 && g.act !== 'beaten') { f.go(OUCH, 0.85); f.speed = 34; mood = 'ouch'; face.jaw = null; }
    face.mood = mood; face.lookX = x; face.lookY = y; face.talk = talk;
  };

  /** The neck: a bow of six rings from the collar to the head, a lump runs down it when he swallows. Space of `figure`. */
  const neck = (dt: number, newcomer: boolean) => {
    const x = f.x, L = LONG * clamp(x[AT.a], 0.3, 1.5), fold = clamp01(1 - x[AT.a]); T.set(0, -1, 0).addScaledVector(f.push, 0.32); whip.to(T, 170, 9, dt, newcomer); D.set(0, 1, 0).applyQuaternion(f.qChest).lerp(T.set(0, 1, 0), 0.55).normalize(); side.set(0, 0, 1).applyQuaternion(f.qHips); side.y = 0; side.normalize(); B.set(1, 0, 0).applyQuaternion(f.qHips);
    const far = clamp(x[AT.b], -0.5, 0.5), rise = Math.sqrt(Math.max(0.05, L * L - far * far)); head.copy(f.neck).addScaledVector(D, rise).addScaledVector(side, far).addScaledVector(B, -x[AT.tilt] * 0.5 - x[AT.roll] * 0.12); head.x += whip.d.x * L * 0.5; head.z += whip.d.z * L * 0.5; A.copy(f.neck).addScaledVector(D, rise * 0.62).addScaledVector(side, -far * 0.75 - 0.03);
    gulp += dt; const lump = 1 - gulp / 0.42; for (let i = 0; i < 6; i++) {
      const u = i / 6, w = 1 - u, r = b[RINGS[i]]; r.position.copy(f.neck).multiplyScalar(w * w).addScaledVector(A, 2 * u * w).addScaledVector(head, u * u); T.subVectors(A, f.neck).multiplyScalar(w).addScaledVector(P.subVectors(head, A), u); const long = T.length() * 2 / 6; f.basis(r.quaternion, T, side); const d = (u - lump) * 5.5, fat = 1 + 0.22 * fold + (lump > -0.2 && lump < 1.1 ? 0.95 * Math.exp(-d * d) : 0); r.scale.set(fat, clamp(long / STEP, 0.35, 1.8), fat);
    }
  };
  /** The fire in all its places but the way to the hero. */
  const fire = (v: RoadView, g: Recruit, dt: number) => {
    age += dt * Math.max(0.05, Math.min(1, v.pace)); const p = ball.mesh.position; let want = 0, heat = 1; way.set(0, 0, 0);
    if (g.act === 'strike' && at !== 'fly') { at = 'fly'; age = 0; }
    if (at === 'fly' && g.act !== 'strike') { at = g.act === 'after' && v.hero.act !== 'hurt' ? 'back' : 'none'; age = 0; from.set(v.hero.x, 1.15, v.hero.z).lerp(f.root.position, 0.14).setY(1.15); }
    if ((g.act === 'idle' || g.act === 'warn') && at !== 'in') at = 'in'; if (g.act === 'beaten') at = 'none'; f.figure.updateMatrix(); f.root.updateMatrix(); face.mouth(lips, 0.06);
    if (at === 'back') { // off the shield, high up, straight into his open mouth
      const k = clamp01(age / 0.42); P.copy(lips).applyMatrix4(f.figure.matrix); A.copy(from).applyMatrix4(f.loose.matrix); p.lerpVectors(A, P, k); p.y += 1.0 * bump(k); want = SIZE * (1 - 0.35 * k); away.subVectors(P, A).setY(2.2 * (0.5 - k) * 2).multiplyScalar(0.35).transformDirection(f.root.matrixWorld); way.copy(away);
      if (turned) at = 'down'; else if (k >= 1) { at = 'down'; gulp = -0.1; f.jolt.squash.kick(-3); hat.toss(1.6, 3); }
    } else if (at === 'in' && g.act === 'warn') { const left = g.left - FLY, k = ease(1 - left / 0.09); p.copy(lips).applyMatrix4(f.figure.matrix); want = SIZE * 0.95 * k; }
    if (at === 'back') size = want; size = want ? damp(size, want, 40, dt) : at === 'fly' ? 0 : damp(size, 0, 30, dt); ball.set(size, heat, way, dt, at === 'back' || at === 'down' ? 1 : 0);
  };

  const rig: RecruitRig = {
    root: f.root, tall: 1.9,
    point(what, out) { return what === 'head' ? f.world(out.set(0, 0.34, 0.05), b.head) : what === 'chest' ? f.world(out.set(0, 0.14, 0), b.chest) : what === 'grip' ? f.world(out.set(0, 0.1, 0.1), b.head) : f.world(face.mouth(out, 0.16)); },
    reset() { f.reset(); hat.reset(); face.reset(); warned = 0; at = 'in'; sorry = belly = size = 0; gulp = 9; },
    update(v, g, t, dt) {
      const newcomer = f.fresh; f.begin(g, dt); if (f.fresh) { warned = 0; at = 'in'; sorry = belly = size = 0; gulp = 9; face.reset(); hat.reset(); } if (newcomer || f.changed && g.act === 'warn') turned = false; if (f.changed) { puffs = 0; if (g.act === 'warn') warned++; if (g.act === 'idle' && v.hero.act === 'hurt') sorry = 1; if (g.act === 'enter') hat.reset(); }
      act(v, g, t, dt); f.move(dt); f.lay(old(v), g, dt); const x = f.x; neck(dt, newcomer);
      // the belly swells when the fire arrives in it, and with every breath he takes
      belly = damp(belly, at === 'down' && gulp > 0.36 ? 1 : 0, at === 'down' ? 16 : 5, dt); const fat = 1 + 0.16 * belly * (1 + 0.25 * Math.sin(f.clock * 20)) + 0.08 * clamp01(x[AT.c]); f.put(b.hips, f.hips, f.qHips); b.hips.scale.set(fat, 1, fat); f.put(b.chest, f.waist, f.qChest); b.chest.scale.set(fat, 1, fat);
      hot = danger(g); const u = f.look, full = clamp(x[AT.c], 0, 1.15), glow = g.act === 'warn' ? hot * ease((full - 0.1) * 1.1) : g.act === 'strike' ? hot : at === 'down' && gulp < 0 ? 0.7 : 0; face.update(g, head, f.qHead, glow, dt);
      for (let i = 0; i < 2; i++) { const s = SIDES[i], c = b['cheek' + i], r = 0.72 + 1.45 * full + 0.03 * full * Math.sin(f.clock * 47 + i); f.put(c, head, f.qHead, s * (0.165 + 0.075 * full), 0.135 - 0.03 * full, 0.24 + 0.02 * full); c.scale.setScalar(r); }
      hat.update(f, dt, 0.5); const nod = hat.nod.x - 0.1 - f.push.z * 0.06, tip = hat.tip.x - 0.16 + f.push.x * 0.08; f.put(b.hat, head, f.qHead, 0.05, 0.575 + hat.y, 0.03); b.hat.quaternion.multiply(q.setFromAxisAngle(T.set(1, 0, 0), nod)).multiply(q.setFromAxisAngle(T.set(0, 0, 1), tip));
      const low = clamp01((0.36 - f.hips.y) / 0.2); T.set(0, -1, 0.15 + 0.9 * low).applyQuaternion(f.qHips).addScaledVector(f.push, 0.5); flap.to(T, 150, 8, dt, newcomer); b.flap.position.set(0, -0.03, 0.24 * fat).applyQuaternion(f.qHips).add(f.hips); f.basis(b.flap.quaternion, T.copy(flap.d).negate(), D.set(0, 0, 1).applyQuaternion(f.qHips));
      u.uFlash.value = flash(g.hurt.since); u.uHot.value = glow * (0.9 + 0.1 * Math.sin(f.clock * 26)); fire(v, g, dt);
    },
  };
  return rig;
};
export default make;
