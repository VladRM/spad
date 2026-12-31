/**
 * The little cricket, apprentice of the vain violinist (blender/drum_recruits.py): round head, two enormous eyes, a violin as tall as he is for a bow.
 * His jokes: the arrow falls off the string and he snatches it back, looking as if nothing had happened; his own arrow comes back from the shield and stays in his helmet, where he squints at it;
 * between two shots he fiddles with all his heart; beaten he hums off like a fly with the violin in his arms, and over the wall first come two feelers.
 */
import { Mesh, Quaternion, Vector3 } from 'three';
import { srgb } from '../../comun/load.ts';
import { Arrow, ARROW } from '../../garzi/art/bow-arrow.ts';
import { BowString } from '../../garzi/art/bow-body.ts';
import type { MakeRecruit, RecruitRig } from '../look.ts';
import type { Recruit, RoadView } from '../types.ts';
import { AT, bump, clamp01, damp, danger, ease, flash, Hat, makeFigure, pose, SIDES, Sway, type Measures } from './recruit-kit.ts';
import { Face, type Look } from './recruit-look.ts';

const M: Measures = { model: 'drum/recruit-bow', weapon: 'bow', one: ['hips', 'coat', 'flap', 'chest', 'head', 'bow', 'limbs'], pairs: ['ant0', 'ant1', 'ant2', 'tail', 'wing', 'wing:low'], thin: ['ant0', 'ant1', 'ant2', 'wing', 'wing:low', 'tail', 'limbs'], waist: 0.08, neck: 0.34, shoulder: [0.2, 0.225], joint: [0.11, -0.05], upper: 0.23, fore: 0.25, thigh: 0.34, shin: 0.36, shaft: 'y', middle: 0.95, broad: 1.25, high: 1.09 };
/** Seconds of the arrow in the air; its size; ends of the string in the violin, its middle at rest; hand on the neck of the violin. */
const FLY = 0.4, SIZE = 0.82, NT = new Vector3(0, 0.784, -0.31), NB = new Vector3(0, -0.826, -0.315), REST = -0.31, HOLD = -0.13;
const STRING = srgb('#F6EAFF'), GOLD = srgb('#FFC02C'), /** turned round by the shield */ MINE = srgb('#6FEAFF');
/** `a` = right hand on the string, `b` = how far it is drawn, `c` = playing. */
const STAND = pose(null, { hip: [0, 0.68, 0], bend: 0.0, grip: [0.6, 0.95, 0.35], dir: [0, 0, 1], up: [0.2, 1, 0], u: [HOLD, 0], free: [0, 1], handR: [-0.42, 0.75, 0.2], footL: [0.24, 0, 0.08], footR: [-0.24, 0, -0.04], out: 0.7 });
/** The violin under his chin, the arrow is the fiddlestick. */
const FIDDLE = pose(STAND, { hip: [-0.05, 0.68, 0], twist: -0.12, tilt: 0.05, grip: [0.62, 1.2, 0.42], up: [0.92, 0.18, 0.34], dir: [0.12, -0.7, -0.7], c: 1, nod: 0.06, look: 0.2, roll: -0.2 });
/** One long line from the hand at his cheek over the arrow to you: legs wide, the violin high before him. */
const AIM = pose(STAND, { hip: [-0.1, 0.58, -0.16], bend: -0.06, twist: -0.85, tilt: 0.04, grip: [0.4, 1.16, 0.64], dir: [-0.07, 0.0, 1], up: [0.34, 1, 0.02], a: 1, b: 0.9, elbow: [0, 0.75], footL: [0.42, 0, 0.32], footR: [-0.5, 0, -0.42], nod: 0.0, roll: 0.12, out: 0.8 });
const SHOT = pose(AIM, { hip: [-0.08, 0.66, -0.26], bend: -0.24, twist: -1.05, grip: [0.42, 1.38, 0.64], dir: [0.05, 0.4, 0.9], a: 0, b: 0, handR: [-0.7, 1.45, -0.2], open: [0, 1], footL: [0.36, 0.14, 0.36], toe: [-0.5, 0], roll: 0 });
const LEAP = pose(STAND, { hip: [0, 0.72, 0], bend: 0.2, grip: [0.55, 1.55, 0.1], up: [0.8, 0.5, 0], handR: [-0.62, 1.45, 0.1], open: [0, 1], footL: [0.42, 0.35, 0.05], footR: [-0.42, 0.22, -0.3], toe: [0.6, 0.6], out: 1 });
/** Sitting where he landed, legs apart, everything a little crooked. */
const SAT = pose(STAND, { hip: [0, 0.2, -0.05], bend: 0.18, grip: [0.68, 0.72, 0.25], up: [0.7, 0.7, 0.1], handR: [-0.52, 0.16, -0.12], open: [0, 1], footL: [0.4, 0.05, 0.62], footR: [-0.38, 0.05, 0.6], toe: [-0.7, -0.6], roll: 0.14, out: 0.3 });
const HAIL = pose(STAND, { hip: [0, 0.76, 0], bend: -0.16, grip: [0.55, 1.35, 0.25], up: [0.3, 1, 0], handR: [-0.5, 1.6, 0.15], open: [0, 1], footL: [0.12, 0, 0.02], footR: [-0.12, 0, 0], out: 0.2, nod: -0.12 });
const DIZZY = pose(STAND, { hip: [0, 0.6, 0], bend: 0.1, grip: [0.62, 0.78, 0.3], up: [0.75, 0.6, 0.2], handR: [-0.55, 0.85, 0.25], open: [0, 1], footL: [0.22, 0, 0.1], footR: [-0.22, 0, -0.04] });
/** The violin is a walking stick, the free hand a fan. */
const SPENT = pose(STAND, { hip: [-0.04, 0.48, -0.1], bend: 0.42, tilt: -0.08, grip: [0.5, 0.86, 0.36], up: [0.1, 1, 0.1], handR: [-0.3, 1.0, 0.48], open: [0, 1], footL: [0.26, 0, 0.08], footR: [-0.3, 0, -0.04], nod: 0.02, roll: 0.14 });
const SCARED = pose(STAND, { hip: [0, 0.5, -0.16], bend: 0.05, grip: [0.08, 0.98, 0.42], up: [0.15, 1, 0], free: [0, 1], handR: [-0.16, 0.92, 0.46], footL: [0.14, 0, 0.02], footR: [-0.14, 0, 0], out: -0.15 });
const SORRY = pose(STAND, { hip: [0, 0.62, -0.08], bend: 0.12, grip: [0.5, 0.9, -0.12], up: [0.2, 1, 0], handR: [-0.14, 1.12, 0.36], open: [0, 1], footL: [0.12, 0, 0.06], footR: [-0.13, 0, 0], roll: 0.18, nod: 0.05, out: 0 });
const OUCH = pose(STAND, { hip: [0, 0.62, -0.26], bend: -0.42, grip: [0.7, 1.35, 0.1], up: [0.6, 0.8, 0], handR: [-0.68, 1.3, 0.12], open: [0, 1], footL: [0.36, 0.26, 0.4], footR: [-0.24, 0, -0.14], toe: [-0.8, 0], nod: -0.14 });
/** Carried off by his own wings, the violin in his arms like a baby. */
const HUG = pose(STAND, { hip: [0, 0.72, 0], bend: -0.1, grip: [0.06, 1.02, 0.36], up: [0.5, 0.85, 0], dir: [0.1, 0, 1], u: [HOLD, 0], free: [0, 1], handR: [-0.1, 1.05, 0.5], footL: [0.36, 0.36, 0.2], footR: [-0.36, 0.28, 0.1], toe: [0.5, 0.5], out: 0.9 });
const PEEP = pose(STAND, { hip: [0, 0.68, 0], grip: [0.9, 0.4, -0.2], free: [1, 1], handL: [0.36, 1.05, 0.22], handR: [-0.36, 1.05, 0.22] });

const make: MakeRecruit = async (): Promise<RecruitRig> => {
  const f = await makeFigure(M), b = f.bones, hat = new Hat(), flap = new Sway(), tails = [new Sway(), new Sway()], feelers = [new Sway(), new Sway()];
  const face = new Face((f.model.part('face') as Mesh).geometry, { one: false, size: [0.104, 0.112], apart: 0.128, eyeY: -0.005, mouthY: -0.143, mouth: 0.07, at: new Vector3(0, 0.27, 0), r: 0.345 }, '#FFF1E0', '#A04BC8'); b.head.add(face.mesh);
  f.look.uLift.value = 0.2; const string = new BowString(), arrow = new Arrow(); f.figure.add(string.mesh, arrow.root); string.mesh.renderOrder = 0; arrow.root.visible = true;
  const T = new Vector3(), D = new Vector3(), A = new Vector3(), B = new Vector3(), mid = new Vector3(), way = new Vector3(), Z = new Vector3(0, 0, 1), q = new Quaternion(), end = new Vector3(), away = new Vector3();
  /** Where the arrow is: on the string, dropped, in the air, thrown back by the shield, in his helmet, gone. */
  let /** his own arrow has struck him: it counts as a blow, but not as one of the sword */ turned = false, at: 'hand' | 'drop' | 'fly' | 'back' | 'hat' | 'none' = 'hand', age = 0, warned = 0, size = 0, playing = 0, buzz = 0, sorry = 0, hot = 0, wings = 0;
  const from = new Vector3(), to = new Vector3();
  f.grab = (side, out) => { if (side === 0) return 0; const c = f.get('c'), a = f.get('a'); if (a < 0.02 && c < 0.02) return 0; if (c > a) out.copy(A.set(0, 0, 0)).copy(mid).addScaledVector(D.set(-0.62, 0.62, 0.35).normalize(), 0.3 + 0.17 * playing); else out.copy(mid).addScaledVector(f.dir, -0.05); return clamp01(Math.max(a, c)); };

  const act = (v: RoadView, g: Recruit, t: number, dt: number) => {
    const s = g.since, e = f.exact; let mood: Look = 'eager', x = 0, y = 0, talk = 0; f.speed = 15; buzz = 0; playing = 0;
    switch (g.act) {
      case 'enter': {
        const w = f.enter(g); buzz = 1; if (w < 1) { f.be(LEAP, 20); const k = Math.sin(t * 26); f.add('footL', 0.12 * k, 1); f.add('footR', -0.12 * k, 1); f.add('handR', 0.16 * k, 1); e.tumble = -0.35 * bump(w); mood = 'shock'; y = -0.6; }
        else { const p = w - 1; f.be(SAT, 34); f.add('squash', -0.25 * bump(p / 0.16)); mood = 'dizzy'; buzz = 0; if (p < 0.02) hat.toss(2.4); } break;
      }
      case 'warn': {
        const left = Math.max(0, g.left - FLY), full = s + left, first = warned === 1, joke = first ? Math.min(0.5, full * 0.32) : 0, k = clamp01((s - joke) / Math.max(0.2, (full - joke) * 0.55)), hold = ease((s - joke - 0.15) / Math.max(0.2, full - joke - 0.2)), shake = Math.sin(t * 61) * hold;
        f.be(AIM, 20); f.set('b', 0.15 + 0.85 * ease(k)); mood = 'cross'; f.add('grip', 0.007 * shake, 1); f.add('hip', -0.04 * hold, 1); f.add('hip', -0.05 * hold, 2); f.add('bend', -0.05 * hold);
        if (s < joke) { // the pose is there, only the arrow is not
          const p = s / joke; f.set('b', 0.1); if (p > 0.16 && p < 0.8) { if (at === 'hand') { at = 'drop'; age = 0; } f.set('a', 0); f.set('handR', p < 0.45 ? 0.8 : 0.45, 1); f.set('handR', -0.12, 0); f.set('handR', 0.5, 2); f.speed = 34; } mood = p < 0.8 ? 'shock' : 'eager'; y = p < 0.7 ? -1 : 0; x = p > 0.75 ? 0.5 : 0; if (p > 0.72) at = 'hand';
        } else if (at !== 'hand') at = 'hand';
        break;
      }
      case 'strike': { f.be(SHOT, 34); mood = s < 0.14 ? 'cross' : 'eager'; talk = 0.5; if (g.left < 0.08) mood = 'eager'; break; }
      case 'open': case 'after': case 'hurt': case 'stunned': {
        if (f.struck && g.hurt.by === 'return') { turned = true; at = 'hat'; age = 0.42; } if (g.act === 'after' && at === 'back') { f.be(SHOT, 26); f.add('bend', -0.1); mood = 'shock'; y = 0.6; break; }   // it is on its way home, and he sees it
        const cuts = f.hits - (turned ? 1 : 0), p = s + (cuts ? 1.2 : 0), pant = Math.sin(t * 9.5); mood = 'dizzy';
        if (p < 0.5 && !cuts) { f.be(OUCH, 24); mood = 'shock'; if (p > 0.22) f.go(SAT, ease((p - 0.22) / 0.16)); }
        else if (p < 1.6) { // the arrow stands in his helmet: he looks at it with both eyes
          const w = t * 7; f.be(DIZZY, 13); f.add('hip', 0.09 * Math.sin(w), 0); f.set('tilt', -0.22 * Math.sin(w)); f.add('bend', 0.1 * Math.cos(w)); f.set('roll', 0.26 * Math.sin(w - 0.7)); f.add('footL', 0.1 * Math.max(0, Math.sin(w)), 1); f.add('footR', 0.1 * Math.max(0, -Math.sin(w)), 1); if (at === 'hat' && p < 1.0) { mood = 'shock'; y = 1; }
        } else { f.be(SPENT, 14); f.add('hip', 0.03 * pant, 1); f.add('bend', 0.06 * pant); f.add('squash', 0.035 * pant); f.add('handR', 0.13 * Math.sin(t * 17), 0); f.add('handR', 0.06 * Math.sin(t * 17), 1); mood = 'tired'; }
        break;
      }
      case 'beaten': {
        const w = f.leave(v, g, { wait: 0.06, fly: 1.0, high: 2.5, eyes: 1.43, last: false }); if (w.at === 'wait') { f.be(OUCH, 40); mood = 'shock'; }
        else if (w.at === 'fly') { f.be(HUG, 22); buzz = 1; const k = Math.sin(s * 44); f.add('footL', 0.14 * k, 2); f.add('footR', -0.14 * k, 2); e.turn = Math.PI * 4 * ease(w.k); e.wheel = 0.5 * Math.sin(w.k * 11); e.tumble = -0.5 * bump(w.k * 1.4); mood = 'dizzy'; }
        else { f.be(PEEP, 16); const c = f.clock; x = Math.sin(c * 1.9); f.set('look', 0.4 * Math.sin(c * 1.9)); mood = v.hero.act === 'slash' || v.hero.act === 'raise' ? 'scared' : 'eager'; e.lift -= 0.16 * (1 - ease(w.k * 1.4 - 0.4)); f.show(w.at === 'peep'); } break;
      }
      default: {
        if (v.state === 'lost') { f.be(FIDDLE, 14); playing = Math.sin(t * 17); e.lift = 0.12 * Math.abs(Math.sin(t * 8.5)); mood = 'happy'; break; }
        if (v.hero.act === 'hurt' || sorry > 0) { f.be(SORRY, 18); mood = 'sorry'; break; }
        if (v.hero.act === 'raise' || v.hero.act === 'special') { f.be(SCARED, 20); f.add('hip', 0.014 * Math.sin(t * 47), 0); mood = 'scared'; break; }
        if (s < 0.4 && !warned) { f.be(HAIL, 22); mood = 'happy'; buzz = 0.6; break; }
        f.be(FIDDLE, 15); const beat = t * 8.5; playing = Math.sin(beat * 2); f.add('hip', -0.03 * Math.abs(Math.sin(beat)), 1); f.add('tilt', 0.09 * Math.sin(beat)); f.add('roll', 0.1 * Math.sin(beat + 0.5)); f.set('toe', -0.5 * Math.max(0, Math.sin(beat)), 0); mood = 'happy';
      }
    }
    if (sorry > 0) sorry -= dt; if (f.struck) { hat.toss(2.6, f.hits % 2 ? 5 : -5); f.bounce(v.hero.degrees, 0.6 + g.hurt.power * 0.5); if (at === 'hat' && g.hurt.by !== 'return') { at = 'back'; age = 0; from.copy(arrow.root.position); away.set(0.8, 3.4, -1.2); } } if (g.hurt.since < 260 && g.act !== 'beaten') { f.go(OUCH, 0.85); f.speed = 34; mood = 'shock'; }
    face.mood = mood; face.lookX = x; face.lookY = y; face.talk = talk;
  };

  /** The arrow in all its places (while it flies at the hero the effects of the scene draw it, here it is only followed); everything in the space of `figure`, the way of the shot between him and the hero. */
  const dart = (v: RoadView, g: Recruit, dt: number) => {
    const r = arrow.root, u = arrow.u; age += dt * Math.max(0.05, Math.min(1, v.pace)); let show = 1; u.uTurn.value = 0; u.uPulse.value = 1;
    if (g.act === 'strike' && (at === 'hand' || at === 'drop')) { at = 'fly'; age = 0; from.copy(r.position); string.ring = 0.17; }
    if (at === 'fly' && g.act !== 'strike') { at = g.act === 'after' && v.hero.act !== 'hurt' ? 'back' : 'none'; age = 0; from.copy(r.position); to.set(0, 0, 0); } u.uColor.value.copy(at === 'back' || at === 'hat' ? MINE : GOLD);
    if ((g.act === 'idle' || g.act === 'warn') && (at === 'none' || at === 'back' || at === 'hat')) { at = 'hand'; size = 0; } if (at === 'hand' && g.act === 'beaten') at = 'none';
    if (at === 'hand') {
      const c = f.get('c'), a = f.get('a'); way.copy(f.dir).normalize(); if (c > a) { way.set(0.62, -0.62, -0.35).normalize(); r.position.copy(mid).addScaledVector(way, -0.32 - 0.17 * playing).addScaledVector(way, -ARROW.nock * SIZE); } else r.position.copy(mid).addScaledVector(way, -ARROW.nock * SIZE);
      if (a < 0.5 && c < 0.5) { const h = f.half[1].fist; way.set(0.3, -0.8, 0.5).normalize(); r.position.copy(h.position).addScaledVector(way, 0.35); } r.quaternion.setFromUnitVectors(Z, way); if (g.act === 'open') show = 0;
    } else if (at === 'drop') { const k = age; r.position.set(0.16, Math.max(0.12, 1.15 - 9 * k * k + (k > 0.33 ? 2.2 * (k - 0.33) : 0)), 0.72); way.set(Math.cos(k * 9), -0.3, Math.sin(k * 9)).normalize(); r.quaternion.setFromUnitVectors(Z, way); }
    else if (at === 'fly') {
      // from the string to the middle of his breast, exactly in time
      const h = v.hero, k = 1 - clamp01(g.left / FLY); to.set(h.x, 1.05 + h.y, h.z); if (!h.shield && Math.abs(h.x) > 0.6) to.x = 0; f.figure.updateWorldMatrix(true, false); f.figure.worldToLocal(to); if (g.left <= 0) to.addScaledVector(way.subVectors(to, from).normalize(), age > FLY ? (age - FLY) * 9 : 0); r.position.lerpVectors(from, to, k); way.subVectors(to, from).normalize(); r.quaternion.setFromUnitVectors(Z, way); u.uTurn.value = f.clock * 16; u.uPulse.value = 1.25;
    } else if (at === 'back') {
      // off the shield, high up, and down on his own head
      const k = clamp01(age / 0.42); if (g.act === 'after' && !turned) { end.set(0.05, 0.66, 0.1).applyQuaternion(f.qHead).add(f.neck); r.position.lerpVectors(from, end, k); r.position.y += 1.0 * bump(k); way.subVectors(end, from).normalize(); way.y += 1.1 * Math.cos(k * Math.PI); way.normalize(); u.uTurn.value = f.clock * 16; u.uPulse.value = 1.3; r.quaternion.setFromUnitVectors(Z, way); if (k >= 1) { at = 'hat'; hat.toss(1.4, 3); f.jolt.squash.kick(-3.4); hat.nod.kick(4); } }
      else { r.position.copy(from).addScaledVector(away, age); r.position.y -= 6.5 * age * age; way.set(0, Math.cos(age * 14), Math.sin(age * 14)); r.quaternion.setFromUnitVectors(Z, way); show = clamp01(2 - age * 2.2); if (age > 0.95) { at = 'none'; } }
    } else if (at === 'hat') { const w = Math.sin(f.clock * 38) * Math.exp(-(age - 0.42) * 3.2) * 0.35; way.set(0.22 + w, -0.92, -0.2).normalize().applyQuaternion(f.qHead); end.set(0.09, 0.57, 0.12).applyQuaternion(f.qHead).add(f.neck); r.position.copy(end).addScaledVector(way, -0.1); r.quaternion.setFromUnitVectors(Z, way); }
    else show = 0;
    size = damp(size, show, show ? 26 : 40, dt); r.visible = size > 0.02 && at !== 'fly'; if (at === 'back' && g.act === 'after') size = 1; arrow.size(SIZE * Math.max(0.01, size)); arrow.light.visible = false; u.uHot.value = at === 'back' ? 0.45 : at === 'fly' ? 0.25 : g.act === 'warn' ? 0.3 * ease(1 - (g.left - FLY) / 0.2) : 0; u.uDim.value = damp(u.uDim.value, at === 'fly' || at === 'back' || g.act === 'warn' ? 1 : 0.62, 16, dt);
  };

  const rig: RecruitRig = {
    root: f.root, tall: 1.9,
    point(what, out) { return what === 'head' ? f.world(out.set(0, 0.3, 0), b.head) : what === 'chest' ? f.world(out.set(0, 0.16, 0), b.chest) : what === 'grip' ? f.world(out.copy(f.grip)) : f.world(out.set(0, 0, ARROW.tip), arrow.root); },
    reset() { f.reset(); hat.reset(); face.reset(); warned = 0; at = 'hand'; sorry = 0; string.ring = string.torn = 0; },
    update(v, g, t, dt) {
      const newcomer = f.fresh; f.begin(g, dt); if (f.fresh) { warned = 0; at = 'hand'; sorry = 0; } if (f.fresh || f.changed && g.act === 'warn') turned = false; if (f.changed) { if (g.act === 'warn') warned++; if (g.act === 'idle' && v.hero.act === 'hurt') sorry = 1; if (g.act === 'enter') hat.reset(); }
      act(v, g, t, dt); f.move(dt); const x = f.x;
      // the string before the arms: his hand holds on to it
      const pull = x[AT.b] * clamp01(x[AT.a] * 1.2); mid.set(0, 0, REST - 0.34 * pull).applyQuaternion(f.qWeapon).add(f.grip); f.lay(v, g, dt); mid.set(0, 0, REST - 0.34 * pull).applyQuaternion(f.qWeapon).add(f.grip); f.put(b.limbs, f.grip, f.qWeapon); T.copy(NT).applyQuaternion(f.qWeapon).add(f.grip); D.copy(NB).applyQuaternion(f.qWeapon).add(f.grip); string.set(T, D, mid, way.copy(f.dir).normalize(), dt); hot = danger(g); string.mesh.material.color.copy(STRING);
      f.put(b.hips, f.hips, f.qHips); f.put(b.coat, f.hips, f.qHips); f.put(b.chest, f.waist, f.qChest); hat.update(f, dt, 0.2); f.put(b.head, f.neck, f.qHead, 0, hat.y * 0.35, 0);
      const low = clamp01((0.55 - f.hips.y) / 0.3); T.set(0, -1, 0.12 + 0.9 * low).applyQuaternion(f.qHips).addScaledVector(f.push, 0.5); flap.to(T, 150, 8, dt, newcomer); b.flap.position.set(0, 0, 0.155).applyQuaternion(f.qHips).add(f.hips); f.basis(b.flap.quaternion, T.copy(flap.d).negate(), D.set(0, 0, 1).applyQuaternion(f.qHips));
      wings = damp(wings, buzz, 14, dt); const beat = Math.sin(f.clock * 74) * wings;
      for (let i = 0; i < 2; i++) {
        const e = SIDES[i]; T.set(e * 0.3, -1 + 0.5 * low, -0.45 - 0.5 * low).applyQuaternion(f.qHips).addScaledVector(f.push, 0.6); tails[i].to(T, 120, 7, dt, newcomer); const tail = b['tail' + i]; tail.position.set(e * 0.075, 0.02, -0.12).applyQuaternion(f.qHips).add(f.hips); f.basis(tail.quaternion, T.copy(tails[i].d).negate(), D.set(e * 0.3, 0, 1).applyQuaternion(f.qHips));
        for (const [n, up, back, k] of WINGS) { const w = b[n + i]; w.position.set(e * 0.06, 0.24, -0.13).applyQuaternion(f.qChest).add(f.waist); q.setFromAxisAngle(A.set(0, 1, 0), e * (back - 0.15 * wings + beat * 0.55 * k)); w.quaternion.copy(f.qChest).multiply(q).multiply(q.setFromAxisAngle(A.set(0, 0, 1), e * (up + 0.25 * wings + 0.04 * Math.sin(f.clock * 3 + i)))); }
        // feelers: three links that stay behind and swing on
        const mood = face.mood, wide = mood === 'dizzy' || mood === 'tired' ? 1.1 : mood === 'shock' || mood === 'scared' ? 0.15 : mood === 'cross' ? 0.35 : 0.5, back = mood === 'cross' ? -0.75 : mood === 'tired' ? 0.5 : mood === 'shock' ? -0.1 : -0.15; T.set(e * wide, 1, back).normalize().applyQuaternion(f.qHead).addScaledVector(f.push, 0.55); T.y -= f.fall * 0.05; feelers[i].to(T, 130, 6, dt, newcomer); A.set(e * 0.11, 0.565, 0.1).applyQuaternion(f.qHead); A.add(f.neck); A.y += hat.y * 0.35;
        D.set(e * 0.28, 1, 0.05).applyQuaternion(f.qHead); B.set(0, 0, 1).applyQuaternion(f.qHead); for (let j = 0; j < 3; j++) { const l = b[`ant${j}${i}`]; T.copy(D).normalize().lerp(feelers[i].d, 0.25 + j * 0.55).normalize(); if (j === 2) T.addScaledVector(B, 0.55).normalize(); l.position.copy(A); f.basis(l.quaternion, T, B); A.addScaledVector(T, 0.185); }
      }
      dart(v, g, dt); const white = flash(g.hurt.since), u = f.look; u.uFlash.value = white; u.uHot.value = hot; face.flash = white; face.danger = hot; face.update(dt); u.uGlow.value.set('#FFE9F6').lerp(u.uGold.value, hot);
    },
  };
  return rig;
};
const WINGS = [['wing', 0.5, 0.45, 1], ['winglow', -0.12, 0.7, -0.8]] as const;
export default make;
