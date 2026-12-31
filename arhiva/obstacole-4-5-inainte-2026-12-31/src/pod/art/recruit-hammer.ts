/**
 * Burtosul: a stout young dragon who found no armour in his size and wears a bronze bell (blender/pod_recruits.py); only head, arms and feet look out, the crown of the bell is his hat; a beater for gongs over his shoulder.
 * Kind, blow, times and points are those of the little beetle of level 4 (src/drum-nou/art/recruit-hammer.ts). His jokes: he drops into the bell up to the hat, and it is a whole bell again until he pops out;
 * he knocks on it, proud, and it rings a little too long; a slash makes it swing and he pulls in his head; his own blow shakes him from the feet to the frills, then the beater is stuck. The special bursts the bell in
 * large pieces: there he stands in striped underwear, looks down, covers himself, runs, and flutters over the wall on wings much too small.
 */
import { Quaternion, Vector3 } from 'three';
import { srgb } from '../../comun/load.ts';
import { AT, bump, clamp, clamp01, damp, danger, ease, flash, Hat, makeFigure, pose, SIDES, type Measures } from '../../drum-nou/art/recruit-kit.ts';
import type { MakeRecruit, RecruitRig } from '../look.ts';
import type { Recruit, RoadView } from '../types.ts';
import { old, PARTS, Young, type Look } from './recruit-young.ts';

const M: Measures = { model: 'pod/recruit-hammer', weapon: 'hammer', one: ['body', 'hoop', 'hoop2', 'badge', 'hat', 'hammer', ...PARTS.one], pairs: ['bella', 'bellb', 'sleeve', ...PARTS.pairs], thin: ['hoop', 'hoop2', 'badge', 'sleeve', ...PARTS.thin], waist: 0, neck: 0.72, shoulder: [0.55, 0.47], joint: [0.27, -0.24], upper: 0.36, fore: 0.37, thigh: 0.18, shin: 0.18, shaft: 'y', middle: 0.9, broad: 1.02, high: 1 };
/** Middle of the beater along the handle; how early it comes down; the point round which the bell swings, over the hips; how far the head goes in. */
const HEAD = 0.92, QUICK = 0.17, CROWN = 0.6, DEEP = 0.5;
/** `a` = head drawn into the bell 0..1. */
const STAND = pose(null, { hip: [0, 0.62, 0], bend: -0.05, grip: [-0.86, 0.94, 0.34], up: [-0.42, 0.9, -0.1], dir: [0, 0, 1], u: [0, 0], free: [1, 0], handL: [0.98, 0.9, 0.3], footL: [0.32, 0, 0.06], footR: [-0.32, 0, -0.04], out: 0.7 });
const BOTH = pose(STAND, { free: [0, 0], u: [0, -0.28] });
/** On his toes, the beater right up over him and to the side: the largest shape of the three. */
const WIND = pose(BOTH, { hip: [0.06, 0.68, -0.1], bend: -0.16, twist: 0.16, tilt: 0.06, grip: [-0.72, 1.74, 0.04], up: [-0.3, 0.9, -0.26], dir: [0, 0.3, 1], u: [0, 0], free: [1, 0], handL: [1.16, 1.26, 0.4], open: [1, 0], footL: [0.42, 0, 0.16], footR: [-0.42, 0, -0.14], nod: -0.06, roll: -0.08, out: 0.9 });
/** So heavy that it pulls him back on his heels. */
const PULL = pose(WIND, { hip: [0.02, 0.62, -0.24], bend: -0.3, twist: 0.26, grip: [-0.72, 1.76, -0.14], up: [-0.28, 0.78, -0.52], handL: [1.12, 1.44, 0.3], footL: [0.42, 0.1, 0.22], toe: [-0.45, 0], squash: 0.96, roll: -0.14 });
const HIT = pose(BOTH, { hip: [-0.02, 0.54, 0.2], bend: 0.5, twist: -0.3, grip: [-0.24, 0.6, 0.94], up: [-0.2, -0.18, 0.95], dir: [0, -1, -0.18], u: [-0.3, 0], footL: [0.44, 0, 0.36], footR: [-0.44, 0, -0.1], nod: 0.1, squash: 0.92, out: 0.9 });
/** It sticks: gathering strength / pulling with a foot against the drum. */
const STUCK = pose(HIT, { hip: [0, 0.56, -0.02], bend: 0.3, grip: [-0.24, 0.62, 0.86], up: [-0.2, -0.24, 0.93], footL: [0.42, 0, 0.1], footR: [-0.4, 0, -0.2], squash: 1, nod: 0.04 });
const HEAVE = pose(STUCK, { hip: [0.02, 0.5, -0.42], bend: -0.34, twist: -0.12, grip: [-0.24, 0.68, 0.78], up: [-0.2, -0.3, 0.92], footL: [0.34, 0.12, 0.62], toe: [-1.0, 0], footR: [-0.4, 0, -0.42], nod: -0.14, squash: 1.05 });
const LEAP = pose(STAND, { hip: [0, 0.68, 0], bend: 0.1, grip: [-0.9, 1.4, 0.15], up: [-0.6, 0.8, 0], handL: [1.05, 1.5, 0.1], open: [1, 0], footL: [0.42, 0.2, 0.2], footR: [-0.42, 0.08, -0.2], toe: [0.5, 0.5] });
const LAND = pose(STAND, { hip: [0, 0.46, 0], bend: 0.06, grip: [-0.96, 0.72, 0.32], up: [-0.8, 0.45, 0.1], handL: [1.05, 0.62, 0.25], open: [1, 0], footL: [0.5, 0, 0.12], footR: [-0.5, 0, -0.04], squash: 0.84, a: 1 });
const PROUD = pose(STAND, { hip: [0, 0.66, 0], bend: -0.16, handL: [0.46, 1.02, 0.72], nod: -0.1, look: 0.1 });
const SCARED = pose(BOTH, { hip: [0, 0.54, -0.16], grip: [-0.24, 0.92, 0.84], up: [-0.16, 1, 0], footL: [0.22, 0, 0.02], footR: [-0.22, 0, 0], a: 0.45, out: 0.1 });
const SORRY = pose(STAND, { hip: [0, 0.58, -0.08], bend: 0.12, handL: [0.42, 1.3, 0.62], open: [1, 0], footL: [0.2, 0, 0.06], footR: [-0.22, 0, 0], nod: 0.08, roll: 0.16, a: 0.1 });
// ── without the bell
const BARE = pose(STAND, { hip: [0, 0.6, 0], bend: -0.12, free: [1, 1], handL: [1.0, 1.42, 0.12], handR: [-1.0, 1.42, 0.12], open: [1, 1], footL: [0.32, 0, 0.06], footR: [-0.32, 0, 0], nod: -0.05 });
/** Knees together, both hands before the stripes. */
const COVER = pose(BARE, { hip: [0, 0.52, -0.12], bend: 0.22, handL: [0.03, 0.58, 0.56], handR: [-0.03, 0.46, 0.56], elbow: [-0.2, -0.2], footL: [0.15, 0, 0.0], footR: [-0.15, 0, 0.0], out: -0.5, nod: 0.04, roll: 0.12 });
const RUN = pose(BARE, { hip: [0, 0.58, 0], bend: 0.32, handL: [0.62, 0.62, -0.45], handR: [-0.62, 0.62, -0.45], footL: [0.22, 0, 0], footR: [-0.22, 0, 0] });
const PEEP = pose(BARE, { hip: [0, 0.6, 0], bend: 0, handL: [0.5, 1.26, 0.34], handR: [-0.5, 1.26, 0.34], open: [0, 0] });

const make: MakeRecruit = async (): Promise<RecruitRig> => {
  const f = await makeFigure(M), b = f.bones, hat = new Hat(), T = new Vector3(), O = new Vector3(), q = new Quaternion(), qBell = new Quaternion(); f.look.uCalm.value = srgb('#E6CFA6'); f.facing = 0.7;
  const face = new Young(f, { wide: 1.12, eye: 1.06, skin: '#8E2846', iris: '#6A4AA8', tail: [-0.16, -0.36], link: 0.2, wings: [0.12, 0.34, -0.36], top: 1.0, stars: 0.5 });
  /** The bell on its crown: two angles that swing, and how loud it still is. */
  let sx = 0, sz = 0, vx = 0, vz = 0, bell = 0, warned = 0, before = 9, swung = 0, sorry = 0, naked = false, tug = 0, knocks = 0;
  /** An ordinary slash on the bronze. */
  const clang = (v: RoadView) => { bell = 1; swung++; const w = v.hero.degrees * Math.PI / 180; vz += (Math.cos(w) < 0 ? 1 : -1) * 3.4; vx += 3.2; hat.toss(2.0, swung % 2 ? 4 : -4); f.bounce(v.hero.degrees, 0.4); face.knock(0.8); };

  const act = (v: RoadView, g: Recruit, t: number, dt: number) => {
    const s = g.since, e = f.exact; let mood: Look = 'eager', x = 0, y = 0, talk = 0; f.speed = 14; face.flap = 0; face.wag = 0.35; face.lift = 0.3; face.sweat = false; face.jaw = null;
    switch (g.act) {
      case 'enter': {
        const w = f.enter(g); if (w < 1) { f.be(LEAP, 18); const k = Math.sin(t * 24); f.add('handL', 0.2 * k, 1); f.add('footL', 0.1 * k, 1); f.add('footR', -0.1 * k, 1); e.tumble = 0.2 * bump(w); mood = 'shock'; talk = 1; y = -0.6; face.flap = 1; face.lift = 0.6; }
        else { f.be(LAND, 30); mood = 'dizzy'; if (w - 1 > 0.24) { f.set('a', 0); f.set('squash', 1.07); f.set('hip', 0.64, 1); mood = 'shock'; f.speed = 20; } } break;
      }
      case 'warn': {
        const left = g.left, full = s + left, hold = ease((s - 0.25) / Math.max(0.2, full - 0.5)), sway = Math.sin(t * 5.2) * (1 - 0.6 * hold), shake = Math.sin(t * 53) * hold;
        f.be(WIND, s < 0.3 ? 15 : 17); f.go(PULL, hold); f.add('up', 0.1 * sway, 0); f.add('hip', 0.04 * sway, 0); f.add('grip', 0.012 * shake, 0); f.add('grip', 0.01 * Math.sin(t * 41) * hold, 1); mood = 'cross'; if (s < 0.22 && warned === 1) mood = 'shock'; face.lift = 0.7; face.flap = 0.3 * hold;
        if (left < QUICK) { const k = clamp01(1 - left / QUICK); f.go(HIT, ease(k * 1.05)); f.speed = 40; e.lift = 0.34 * bump(k); e.ahead = 0.45 * k; talk = 1; } break;
      }
      case 'strike': f.be(HIT, 52); e.ahead = 0.45; mood = 'cross'; talk = 1; break;
      case 'after': case 'open': case 'hurt': case 'stunned': {
        // the blow goes through him from the hands to the frills: he hums like his bell
        e.ahead = 0.3; if (s < 0.62) { const k = 1 - s / 0.62; f.be(HIT, 30); f.add('squash', 0.1 * Math.sin(s * 34) * k); e.aside = 0.035 * k * Math.sin(s * 105); f.add('roll', 0.09 * k * Math.sin(s * 88)); mood = s < 0.1 ? 'ouch' : 'dizzy'; break; }
        // gather, pull, pull, let go, puff
        const p = (s - 0.62) % 2.1, up = p < 0.3 ? 0 : p < 1.3 ? 1 : 0, k = up ? 0.72 + 0.28 * Math.sin((p - 0.3) * 19) : 0; f.be(STUCK, 13); tug = damp(tug, k, 16, dt); f.go(HEAVE, tug); if (up) { f.add('hip', 0.014 * Math.sin(t * 46), 0); mood = 'strain'; face.sweat = true; } else { mood = p >= 1.3 ? 'tired' : 'shock'; const pant = Math.sin(t * 10); f.add('bend', 0.06 * pant); f.add('squash', 0.03 * pant); y = p >= 1.3 ? 0 : -1; }
        if (v.hero.act === 'raise' || v.hero.act === 'special') { mood = 'scared'; f.add('hip', 0.014 * Math.sin(t * 47), 0); f.set('a', 0.45); } break;
      }
      case 'beaten': {
        const w = f.leave(old(v), g, { wait: 0.7, fly: 0.44, high: 1.5, eyes: 1.72, run: 0.42, last: true }); mood = 'shock';
        if (w.at === 'wait') { f.be(BARE, 34); f.add('squash', 0.16 * Math.sin(s * 40) * Math.exp(-s * 9)); y = s > 0.14 ? -1 : 0; if (s > 0.14) f.set('nod', 0.32); if (s > 0.3) { f.be(COVER, 26); mood = 'sorry'; y = 0; face.sweat = true; face.lift = -0.7; f.add('hip', 0.012 * Math.sin(t * 44), 0); } }
        else if (w.at === 'run') { f.be(RUN, 30); const k = f.clock * 27, c = Math.sin(k); f.set('footL', 0.2 * Math.max(0, c), 1); f.set('footR', 0.2 * Math.max(0, -c), 1); f.set('footL', 0.26 * Math.cos(k), 2); f.set('footR', -0.26 * Math.cos(k), 2); f.add('hip', 0.05 * Math.abs(c), 1); f.set('tilt', 0.12 * c); face.flap = ease((w.k - 0.4) / 0.4); mood = 'scared'; face.lift = 0.6; }
        else if (w.at === 'fly') { f.be(RUN, 24); face.flap = 1; const c = Math.sin(s * 46); f.add('footL', 0.24 + 0.12 * c, 1); f.add('footR', 0.24 - 0.12 * c, 1); f.set('footL', -0.3, 2); f.set('footR', -0.3, 2); e.wheel = 0.22 * Math.sin(w.k * 14); mood = 'scared'; }
        else { f.be(PEEP, 16); const c = f.clock; x = Math.sin(c * 2); f.set('look', 0.36 * Math.sin(c * 2)); mood = v.hero.act === 'slash' ? 'scared' : 'sorry'; f.show(w.at === 'peep'); } break;
      }
      default: {
        if (v.state === 'lost') { f.be(PROUD, 14); const k = Math.abs(Math.sin(t * 7)); e.lift = 0.16 * k; f.set('handL', 0.6 + 0.12 * k, 2); mood = 'happy'; face.wag = 1; break; }
        if (v.hero.act === 'hurt' || sorry > 0) { f.be(SORRY, 17); mood = 'sorry'; face.lift = -0.4; break; }
        if (v.hero.act === 'raise' || v.hero.act === 'special') { f.be(SCARED, 20); f.add('hip', 0.014 * Math.sin(t * 47), 0); mood = 'scared'; break; }
        // knocks on his fine bell: nothing gets through here
        f.be(PROUD, 15); const k = Math.sin(t * 12); f.add('handL', 0.12 * k, 2); if (k < -0.96 && knocks <= 0) { knocks = 0.3; bell = Math.max(bell, 0.16); vz += 0.5; } mood = 'happy'; face.wag = 0.8;
      }
    }
    if (sorry > 0) sorry -= dt; if (knocks > 0) knocks -= dt;
    if (bell > 0.17 && !naked) { f.set('a', Math.max(f.to[AT.a], ease((bell - 0.3) / 0.25))); if (g.act !== 'warn') mood = 'dizzy'; }
    face.mood = mood; face.lookX = x; face.lookY = y; face.talk = talk;
  };

  const rig: RecruitRig = {
    root: f.root, tall: 2.1,
    point(what, out) { return what === 'head' ? f.world(out.set(0, 0.34, 0.05), b.head) : what === 'chest' ? f.world(out.set(0, 0.2, 0), b.body) : f.world(out.set(0, what === 'grip' ? 0 : HEAD, 0), b.hammer); },
    reset() { f.reset(); hat.reset(); face.reset(); warned = 0; bell = sorry = sx = sz = vx = vz = 0; naked = false; },
    update(v, g, t, dt) {
      f.begin(g, dt); if (f.fresh) { warned = 0; bell = sorry = sx = sz = vx = vz = 0; naked = false; before = 9; hat.reset(); face.reset(); }
      // the sword touches the bronze in the picture in which the slash is a tenth of a second old
      const h = v.hero, on = h.act === 'slash' ? h.since : 9; if (g.armour && g.act !== 'beaten' && g.act !== 'enter' && on >= 0.1 && on < 0.25 && !(before >= 0.1 && before < 0.25) && Math.hypot(h.x - g.x, h.z - g.z) < 2.5) clang(v); before = on;
      if (f.changed) {
        if (g.act === 'warn') warned++; if (g.act === 'idle' && h.act === 'hurt') sorry = 1; if (g.act === 'enter') hat.reset(); if (g.act === 'after') { tug = 0; bell = Math.max(bell, 0.17); vx -= 3; face.knock(1); hat.toss(1.6); }
        if (g.act === 'beaten' && !naked) {
          f.lay(old(v), g, 0); naked = true; f.shed('bella0', 5.6, 5.0, 0.5, 6, 0.3); f.shed('bella1', -5.4, 5.6, 0.3, 7, 0.3); f.shed('bellb0', 3.4, 5.2, -2.6, 7, 0.3); f.shed('bellb1', -3.2, 4.6, -3.0, 6, 0.3);
          f.shed('hoop', 0.7, 6.6, -2.2, 6, 0.08); f.shed('hoop2', -1.3, 7.6, -1.4, 8, 0.08); f.shed('badge', 0.4, 5.4, 2.6, 9, 0.06); f.shed('sleeve0', 3, 6, 0.6, 9, 0.08); f.shed('sleeve1', -3, 5.6, 0.8, 9, 0.08); f.shed('hammer', -2.2, 5.6, -1.6, 9, 0.2); hat.toss(4.2, 5); face.knock(1.4);
        }
      }
      act(v, g, t, dt); f.move(dt); f.lay(old(v), g, dt); const x = f.x, hot = danger(g), c = f.clock, white = flash(g.hurt.since);
      // the bell hangs on its crown and swings; what moves him swings it too
      bell = Math.max(0, bell - dt * 1.4); for (let n = Math.max(1, Math.ceil(Math.min(dt, 0.1) / 0.01)), k = Math.min(dt, 0.1) / n; n-- > 0;) { vx += (-sx * 95 - 3.2 * vx - f.push.z * 3) * k; vz += (-sz * 95 - 3.2 * vz + f.push.x * 3) * k; sx = clamp(sx + vx * k, -0.3, 0.3); sz = clamp(sz + vz * k, -0.3, 0.3); }
      const ring = 0.05 * bell * Math.sin(c * 88); qBell.copy(f.qChest).multiply(q.setFromAxisAngle(T.set(1, 0, 0), sx)).multiply(q.setFromAxisAngle(T.set(0, 0, 1), sz)); O.set(0, CROWN, 0).applyQuaternion(f.qChest).add(f.hips).sub(T.set(0, CROWN, 0).applyQuaternion(qBell));
      if (!naked) { for (const n of BELL) { const p = b[n]; f.put(p, O, qBell); p.scale.set(1 + ring, 1, 1 - ring); } f.put(b.badge, O, qBell, 0, 0.15, 0.665 * (1 - ring)); b.badge.quaternion.multiply(q.setFromAxisAngle(T.set(1, 0, 0), -0.18)); for (let i = 0; i < 2; i++) f.put(b['sleeve' + i], O, qBell, SIDES[i] * 0.575, M.shoulder[1], 0); }
      f.put(b.body, f.hips, f.qChest);
      // the head goes into the bell until the hat closes it
      const sink = naked ? 0 : clamp01(x[AT.a]) * DEEP; T.set(0, -sink, 0).applyQuaternion(f.qChest).add(f.neck); face.update(g, T, f.qHead, hot, dt); hat.update(f, dt, naked ? 0.7 : 0.35); T.copy(b.head.position); f.put(b.hat, T, f.qHead, 0, 0.545 + hat.y, 0.0); b.hat.quaternion.multiply(q.setFromAxisAngle(O.set(1, 0, 0), hat.nod.x * 0.8 - 0.06 - f.push.z * 0.05)).multiply(q.setFromAxisAngle(O.set(0, 0, 1), hat.tip.x * 0.8 + f.push.x * 0.06));
      const u = f.look; u.uFlash.value = Math.max(white, bell > 0.9 ? 0.25 * (bell - 0.9) * 10 : 0); u.uHot.value = hot * (0.88 + 0.12 * Math.sin(c * 26));
    },
  };
  return rig;
};
const BELL = ['bella0', 'bella1', 'bellb0', 'bellb1', 'hoop', 'hoop2'] as const;
export default make;
