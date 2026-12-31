/**
 * The little beetle, apprentice of the great one with the hammer (blender/drum_recruits.py): no armour in his size, so he sits in an iron cooking pot, a wooden mallet over his shoulder.
 * His jokes: he drops into the pot up to the horn and pops out again; the pot goes on turning after he has stopped; a slash rings it like a bell and he pulls in his head like a tortoise;
 * the mallet sticks in the ground and he pulls at it with everything he has. The special bursts the pot: there he stands in spotted underwear, covers himself, runs, and buzzes over the wall.
 */
import { Mesh, Quaternion, Vector3 } from 'three';
import type { MakeRecruit, RecruitRig } from '../look.ts';
import type { Recruit, RoadView } from '../types.ts';
import { AT, bump, clamp01, damp, danger, ease, flash, Hat, makeFigure, pose, SIDES, Sway, type Measures } from './recruit-kit.ts';
import { Face, type Look } from './recruit-look.ts';

const M: Measures = { model: 'drum/recruit-hammer', weapon: 'hammer', one: ['body', 'hoop', 'hoop2', 'flap', 'head', 'horn', 'hammer', 'drop'], pairs: ['pot', 'shell', 'wing'], thin: ['wing', 'shell', 'hoop', 'hoop2', 'body'], waist: 0, neck: 0.71, shoulder: [0.57, 0.7], joint: [0.3, -0.22], upper: 0.32, fore: 0.34, thigh: 0.18, shin: 0.18, shaft: 'y', middle: 0.9, broad: 1.04, high: 1 };
/** Middle of the barrel along the handle; how early the mallet comes down. */
const HEAD = 0.92, QUICK = 0.17;
/** `a` = head drawn into the pot 0..1. */
const STAND = pose(null, { hip: [0, 0.62, 0], bend: -0.05, grip: [-0.72, 0.98, 0.3], up: [-0.42, 0.9, -0.1], dir: [0, 0, 1], u: [0, 0], free: [1, 0], handL: [0.88, 0.95, 0.3], footL: [0.32, 0, 0.06], footR: [-0.32, 0, -0.04], out: 0.7 });
const BOTH = pose(STAND, { free: [0, 0], u: [0, -0.28] });
/** On his toes, the mallet right up over him and to the side: the largest shape of the three. */
const WIND = pose(BOTH, { hip: [0.06, 0.68, -0.1], bend: -0.16, twist: 0.16, tilt: 0.06, grip: [-0.6, 1.86, 0.04], up: [-0.3, 0.9, -0.26], dir: [0, 0.3, 1], u: [0, 0], free: [1, 0], handL: [1.08, 1.34, 0.4], open: [1, 0], footL: [0.42, 0, 0.16], footR: [-0.42, 0, -0.14], nod: -0.06, roll: -0.08, out: 0.9 });
/** So heavy that it pulls him back on his heels. */
const PULL = pose(WIND, { hip: [0.02, 0.62, -0.24], bend: -0.3, twist: 0.26, grip: [-0.6, 1.88, -0.14], up: [-0.28, 0.78, -0.52], handL: [1.05, 1.52, 0.3], footL: [0.42, 0.1, 0.22], toe: [-0.45, 0], squash: 0.96, roll: -0.14 });
const HIT = pose(BOTH, { hip: [-0.02, 0.54, 0.2], bend: 0.62, twist: -0.35, grip: [-0.24, 0.6, 0.86], up: [-0.2, -0.18, 0.95], dir: [0, -1, -0.18], u: [-0.3, 0], footL: [0.44, 0, 0.36], footR: [-0.44, 0, -0.1], nod: 0.1, squash: 0.92, out: 0.9 });
/** It sticks: gathering strength / pulling with a foot against the barrel. */
const STUCK = pose(HIT, { hip: [0, 0.56, -0.02], bend: 0.36, grip: [-0.24, 0.62, 0.78], up: [-0.2, -0.24, 0.93], footL: [0.42, 0, 0.1], footR: [-0.4, 0, -0.2], squash: 1, nod: 0.06 });
const HEAVE = pose(STUCK, { hip: [0.02, 0.5, -0.42], bend: -0.36, twist: -0.12, grip: [-0.24, 0.68, 0.72], up: [-0.2, -0.3, 0.92], footL: [0.34, 0.12, 0.62], toe: [-1.0, 0], footR: [-0.4, 0, -0.42], nod: -0.14, squash: 1.05 });
const LEAP = pose(STAND, { hip: [0, 0.68, 0], bend: 0.1, grip: [-0.78, 1.5, 0.15], up: [-0.6, 0.8, 0], handL: [0.95, 1.6, 0.1], open: [1, 0], footL: [0.42, 0.2, 0.2], footR: [-0.42, 0.08, -0.2], toe: [0.5, 0.5] });
const LAND = pose(STAND, { hip: [0, 0.46, 0], bend: 0.12, grip: [-0.86, 0.72, 0.32], up: [-0.8, 0.45, 0.1], handL: [0.95, 0.62, 0.25], open: [1, 0], footL: [0.5, 0, 0.12], footR: [-0.5, 0, -0.04], squash: 0.82, a: 1 });
const PROUD = pose(STAND, { hip: [0, 0.66, 0], bend: -0.16, handL: [0.42, 1.12, 0.66], nod: -0.1, look: 0.1 });
const SCARED = pose(BOTH, { hip: [0, 0.52, -0.16], grip: [-0.2, 0.96, 0.72], up: [-0.16, 1, 0], footL: [0.22, 0, 0.02], footR: [-0.22, 0, 0], a: 0.55, out: 0.1 });
const SORRY = pose(STAND, { hip: [0, 0.56, -0.08], bend: 0.12, handL: [0.3, 1.36, 0.62], open: [1, 0], footL: [0.2, 0, 0.06], footR: [-0.22, 0, 0], nod: 0.08, roll: 0.16, a: 0.15 });
// ── without the pot
const BARE = pose(STAND, { hip: [0, 0.6, 0], bend: -0.12, free: [1, 1], handL: [0.98, 1.5, 0.12], handR: [-0.98, 1.5, 0.12], open: [1, 1], footL: [0.34, 0, 0.06], footR: [-0.34, 0, 0], nod: -0.05 });
/** Knees together, both hands before the spots. */
const COVER = pose(BARE, { hip: [0, 0.5, -0.12], bend: 0.28, handL: [-0.02, 0.6, 0.5], handR: [0.02, 0.5, 0.54], elbow: [-0.2, -0.2], footL: [0.15, 0, 0.0], footR: [-0.15, 0, 0.0], toe: [0, 0], out: -0.5, nod: 0.04, roll: 0.1 });
const RUN = pose(BARE, { hip: [0, 0.58, 0], bend: 0.32, handL: [0.3, 0.62, -0.45], handR: [-0.3, 0.62, -0.45], footL: [0.22, 0, 0], footR: [-0.22, 0, 0] });
const PEEP = pose(BARE, { hip: [0, 0.6, 0], bend: 0, handL: [0.46, 1.3, 0.34], handR: [-0.46, 1.3, 0.34], open: [0, 0] });

const make: MakeRecruit = async (): Promise<RecruitRig> => {
  const f = await makeFigure(M), b = f.bones, horn = new Hat(), flap = new Sway();
  const face = new Face((f.model.part('face') as Mesh).geometry, { one: true, size: [0.19, 0.155], apart: 0, eyeY: 0.035, mouthY: -0.15, mouth: 0.13, at: new Vector3(0, 0.27, 0.04), r: 0.39 }, '#FFF1E0', '#B02A50'); b.head.add(face.mesh);
  const T = new Vector3(), D = new Vector3(), q = new Quaternion();
  let warned = 0, bell = 0, before = 9, swung = 0, spin = 0, turning = 0, wings = 0, open = 0, sorry = 0, sweat = 0, naked = false, tug = 0;
  /** An ordinary slash on the iron. */
  const clang = (v: RoadView) => { bell = 1; swung++; turning += swung % 2 ? 9 : -9; horn.toss(1.6, swung % 2 ? 4 : -4); f.bounce(v.hero.degrees, 0.4); };

  const act = (v: RoadView, g: Recruit, t: number, dt: number) => {
    const s = g.since, e = f.exact; let mood: Look = 'eager', x = 0, y = 0, talk = 0, fan = 0; f.speed = 14;
    switch (g.act) {
      case 'enter': {
        const w = f.enter(g); if (w < 1) { f.be(LEAP, 18); const k = Math.sin(t * 24); f.add('handL', 0.2 * k, 1); f.add('footL', 0.1 * k, 1); f.add('footR', -0.1 * k, 1); e.tumble = 0.2 * bump(w); mood = 'shock'; talk = 1; y = -0.6; fan = 0.6; }
        else { f.be(LAND, 30); mood = 'dizzy'; if (w - 1 > 0.2) { f.set('a', 0); f.set('squash', 1.06); f.set('hip', 0.64, 1); mood = 'shock'; } } break;
      }
      case 'warn': {
        const left = g.left, full = s + left, hold = ease((s - 0.25) / Math.max(0.2, full - 0.5)), sway = Math.sin(t * 5.2) * (1 - 0.6 * hold), shake = Math.sin(t * 53) * hold;
        f.be(WIND, s < 0.3 ? 15 : 17); f.go(PULL, hold); f.add('up', 0.1 * sway, 0); f.add('hip', 0.04 * sway, 0); f.add('grip', 0.012 * shake, 0); f.add('grip', 0.01 * Math.sin(t * 41) * hold, 1); mood = 'cross'; if (s < 0.22 && warned === 1) mood = 'shock';
        if (left < QUICK) { const k = clamp01(1 - left / QUICK); f.go(HIT, ease(k * 1.05)); f.speed = 40; e.lift = 0.34 * bump(k); e.ahead = 0.45 * k; } break;
      }
      case 'strike': f.be(HIT, 52); e.ahead = 0.45; mood = 'cross'; talk = 1; break;
      case 'after': case 'open': case 'hurt': case 'stunned': {
        e.ahead = 0.3; if (s < 0.3) { f.be(HIT, 30); f.add('squash', 0.1 * Math.sin(s * 34) * (1 - s / 0.3)); mood = 'shock'; break; }
        // gather, pull, pull, let go, puff
        const p = (s - 0.3) % 2.1, up = p < 0.35 ? 0 : p < 1.35 ? 1 : 0, k = up ? 0.72 + 0.28 * Math.sin((p - 0.35) * 19) : 0; f.be(STUCK, 13); tug = damp(tug, k, 16, dt); f.go(HEAVE, tug); if (up) { f.add('hip', 0.014 * Math.sin(t * 46), 0); mood = 'cross'; } else { mood = p >= 1.35 ? 'tired' : 'shock'; const pant = Math.sin(t * 10); f.add('bend', 0.06 * pant); f.add('squash', 0.03 * pant); y = p >= 1.35 ? 0 : -1; }
        if (v.hero.act === 'raise' || v.hero.act === 'special' || v.chance) { f.set('a', 0.35 + 0.25 * Math.sin(t * 6)); if (!v.chance || v.hero.act === 'raise' || v.hero.act === 'special') { mood = 'scared'; f.add('hip', 0.014 * Math.sin(t * 47), 0); f.set('a', 0.6); } } break;
      }
      case 'beaten': {
        const w = f.leave(v, g, { wait: 0.52, fly: 0.44, high: 1.5, eyes: 1.56, run: 0.42, last: true }); mood = 'shock';
        if (w.at === 'wait') { f.be(BARE, 34); f.add('squash', 0.16 * Math.sin(s * 40) * Math.exp(-s * 9)); y = s > 0.16 ? -1 : 0; if (s > 0.26) { f.be(COVER, 26); mood = 'scared'; y = 0; f.add('hip', 0.012 * Math.sin(t * 44), 0); } }
        else if (w.at === 'run') { f.be(RUN, 30); const k = f.clock * 27, c = Math.sin(k); f.set('footL', 0.2 * Math.max(0, c), 1); f.set('footR', 0.2 * Math.max(0, -c), 1); f.set('footL', 0.26 * Math.cos(k), 2); f.set('footR', -0.26 * Math.cos(k), 2); f.add('hip', 0.05 * Math.abs(c), 1); f.set('tilt', 0.12 * c); fan = ease((w.k - 0.4) / 0.4); mood = 'scared'; }
        else if (w.at === 'fly') { f.be(RUN, 24); fan = 1; const c = Math.sin(s * 46); f.add('footL', 0.24 + 0.12 * c, 1); f.add('footR', 0.24 - 0.12 * c, 1); f.set('footL', -0.3, 2); f.set('footR', -0.3, 2); e.wheel = 0.22 * Math.sin(w.k * 14); }
        else { f.be(PEEP, 16); const c = f.clock; x = Math.sin(c * 2); f.set('look', 0.36 * Math.sin(c * 2)); mood = v.hero.act === 'slash' ? 'scared' : 'sorry'; f.show(w.at === 'peep'); } break;
      }
      default: {
        if (v.state === 'lost') { f.be(PROUD, 14); const k = Math.abs(Math.sin(t * 7)); e.lift = 0.16 * k; f.set('handL', 0.6 + 0.12 * k, 2); mood = 'happy'; break; }
        if (v.hero.act === 'hurt' || sorry > 0) { f.be(SORRY, 17); mood = 'sorry'; break; }
        if (v.hero.act === 'raise' || v.hero.act === 'special') { f.be(SCARED, 20); f.add('hip', 0.014 * Math.sin(t * 47), 0); mood = 'scared'; break; }
        // knocks on his fine pot: nothing gets through here
        f.be(PROUD, 15); const k = Math.sin(t * 15); f.add('handL', 0.1 * k, 2); if (bell < 0.15 && k > 0.96) bell = 0.16; mood = 'happy';
      }
    }
    if (sorry > 0) sorry -= dt;
    if (bell > 0.17) { f.set('a', Math.max(f.to[AT.a], ease((bell - 0.2) / 0.25))); if (g.act !== 'warn') mood = 'dizzy'; }
    face.mood = mood; face.lookX = x; face.lookY = y; face.talk = talk; open = damp(open, fan, 12, dt); wings += dt;
  };

  const rig: RecruitRig = {
    root: f.root, tall: 2.1,
    point(what, out) { return what === 'head' ? f.world(out.set(0, 0.32, 0), b.head) : what === 'chest' ? f.world(out.set(0, 0.3, 0), b.body) : f.world(out.set(0, what === 'grip' ? 0 : HEAD, 0), b.hammer); },
    reset() { f.reset(); horn.reset(); face.reset(); warned = 0; bell = spin = turning = sorry = open = 0; naked = false; },
    update(v, g, t, dt) {
      const newcomer = f.fresh; f.begin(g, dt); if (f.fresh) { warned = 0; bell = spin = turning = sorry = open = 0; naked = false; before = 9; }
      // the sword touches the iron in the picture in which the slash is a tenth of a second old
      const h = v.hero, on = h.act === 'slash' ? h.since : 9; if (g.armour && g.act !== 'beaten' && g.act !== 'enter' && on >= 0.1 && on < 0.25 && !(before >= 0.1 && before < 0.25) && Math.hypot(h.x - g.x, h.z - g.z) < 2.5) clang(v); before = on;
      if (f.changed) {
        if (g.act === 'warn') warned++; if (g.act === 'idle' && h.act === 'hurt') sorry = 1; if (g.act === 'enter') { horn.reset(); turning = 15; } if (g.act === 'after') tug = 0; if (g.act === 'strike') horn.toss(1.8);
        if (g.act === 'beaten') { f.lay(v, g, 0); naked = true; f.shed('pot0', 4.4, 4.2, -0.6, 7, 0.3); f.shed('pot1', -4.4, 3.8, -0.9, 7, 0.3); f.shed('hoop', 0.7, 6.6, -2.2, 6, 0.08); f.shed('hoop2', -1.3, 7.6, -1.4, 8, 0.08); f.shed('flap', 0.4, 4.4, 2.2, 9, 0.05); f.shed('hammer', -2.2, 5.6, -1.6, 9, 0.2); horn.toss(3, 5); }
      }
      act(v, g, t, dt); f.move(dt); f.lay(v, g, dt); const x = f.x, hot = danger(g), white = flash(g.hurt.since), c = f.clock;
      // the pot turns on by itself, slower and slower, and at the end comes back to its handles
      bell = Math.max(0, bell - dt * 1.5); turning *= Math.exp(-dt * 2.1); spin += turning * dt; if (Math.abs(turning) < 1.2) spin = damp(spin, Math.round(spin / Math.PI) * Math.PI, 5, dt);
      const ring = 0.055 * bell * Math.sin(c * 88); q.setFromAxisAngle(T.set(0, 1, 0), spin);
      if (!naked) { for (const n of POT) { const p = b[n]; f.put(p, f.hips, f.qChest); p.quaternion.multiply(q); p.scale.set(1 + ring, 1, 1 - ring); } T.set(0, -1, 0.1).applyQuaternion(f.qHips).addScaledVector(f.push, 0.5); flap.to(T, 150, 8, dt, newcomer); b.flap.position.set(0, -0.04, 0.755).applyQuaternion(f.qChest).add(f.hips); f.basis(b.flap.quaternion, T.copy(flap.d).negate(), D.set(0, 0, 1).applyQuaternion(f.qHips)); }
      f.put(b.body, f.hips, f.qChest);
      // his head goes into the pot; the horn stays outside and nods
      const sink = clamp01(x[AT.a]) * 0.36, duck = naked ? 0.06 : sink; T.set(0, -duck, 0).applyQuaternion(f.qChest).add(f.neck); f.put(b.head, T, f.qHead); horn.update(f, dt, 0.1); f.put(b.horn, b.head.position, f.qHead, 0, 0.56 + horn.y * 0.3, 0.08); b.horn.rotation.setFromQuaternion(b.horn.quaternion, 'YXZ'); b.horn.rotation.x += horn.nod.x - f.push.z * 0.08; b.horn.rotation.z += horn.tip.x + f.push.x * 0.08; b.horn.quaternion.setFromEuler(b.horn.rotation);
      // under the pot: two round wing cases, thin wings that carry him just so far
      const beat = Math.sin(wings * 82) * open; for (let i = 0; i < 2; i++) {
        const e = SIDES[i], s = b['shell' + i], w = b['wing' + i]; f.put(s, f.hips, f.qChest, e * 0.03, 0.44, -0.2); s.quaternion.multiply(q.setFromAxisAngle(T.set(0, 0, 1), e * 1.25 * open)).multiply(q.setFromAxisAngle(T.set(0, 1, 0), e * 0.5 * open));
        f.put(w, f.hips, f.qChest, e * 0.08, 0.42, -0.27); w.quaternion.multiply(q.setFromAxisAngle(T.set(0, 1, 0), e * (0.5 * open + beat * 0.55))).multiply(q.setFromAxisAngle(T.set(0, 0, 1), e * (-1.35 + 1.75 * open)));
      }
      const fear = face.mood === 'scared' || face.mood === 'shock' || face.mood === 'tired' || face.mood === 'sorry'; sweat = fear ? (sweat + dt * 1.25) % 1 : 0; f.put(b.drop, b.head.position, f.qHead, 0.42 + 0.18 * sweat, 0.5 + 0.5 * sweat - sweat * sweat, 0.24); b.drop.scale.setScalar(fear ? Math.max(0.0001, bump(sweat)) : 0.0001);
      const u = f.look; u.uFlash.value = Math.max(white, bell > 0.9 ? 0.25 * (bell - 0.9) * 10 : 0); u.uHot.value = hot * (0.88 + 0.12 * Math.sin(c * 26)); face.flash = white; face.danger = hot; face.update(dt);
    },
  };
  return rig;
};
const POT = ['pot0', 'pot1', 'hoop', 'hoop2'] as const;
export default make;
