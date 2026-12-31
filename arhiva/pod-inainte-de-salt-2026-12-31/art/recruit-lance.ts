/**
 * Sulita: a thin, eager young dragon of the sun guard (blender/pod_recruits.py). Helmet, horns and spear belong to somebody larger.
 * Kinds of blow, poses and times are those of the little lantern of level 4 (src/drum-nou/art/recruit-lance.ts). His jokes: he salutes and hits his own helmet; the first time he points the wrong end at you, looks,
 * and turns it round; the helmet drops over his eyes down to the snout and he looks for the world under it; the swing of the spear carries him on, tongue out, round and round. When he has really hit you he is sorry.
 */
import { AdditiveBlending, CanvasTexture, Sprite, SpriteMaterial, Vector3 } from 'three';
import { AT, clamp01, danger, ease, flash, Hat, makeFigure, mirror, pose, Sway, type Measures, type Pose, type Spec } from '../../drum-nou/art/recruit-kit.ts';
import { GOLD } from '../../drum-nou/art/recruit-look.ts';
import { srgb } from '../../comun/load.ts';
import type { MakeRecruit, RecruitRig } from '../look.ts';
import type { Recruit, RoadView } from '../types.ts';
import { old, PARTS, Young, type Look } from './recruit-young.ts';

const M: Measures = { model: 'pod/recruit-lance', weapon: 'lance', one: ['hips', 'chest', 'flap', 'hat', 'lance', 'patch', ...PARTS.one], pairs: PARTS.pairs, thin: PARTS.thin, waist: 0.09, neck: 0.36, shoulder: [0.225, 0.235], joint: [0.12, -0.05], upper: 0.25, fore: 0.27, thigh: 0.2, shin: 0.2, shaft: 'z', middle: 0.85, broad: 1.12, high: 1.04 };
/** Point of the spear; brim of the helmet over the neck; seconds from the end of the winding up to the touch. */
const TIP = 1.7, BRIM = 0.515, FLY = 0.06;
const STAND = pose(null, { hip: [0, 0.52, 0], bend: -0.04, twist: 0.1, grip: [-0.62, 0.92, 0.2], dir: [-0.05, 1, 0.03], up: [0, 0, -1], u: [-0.35, 0], free: [1, 0], handL: [0.4, 0.62, 0.2], open: [0, 0], footL: [0.25, 0, 0.06], footR: [-0.25, 0, -0.03], nod: -0.04, roll: 0.05, hatNod: -0.12, hatTip: -0.07 });
const BOTH = pose(STAND, { free: [0, 0], twist: 0, bend: 0 });
/** One hand at the hat: attention! */
const SALUTE = pose(STAND, { hip: [0, 0.55, 0], bend: -0.16, twist: 0, handL: [0.42, 1.36, 0.3], open: [1, 0], footL: [0.12, 0, 0], footR: [-0.12, 0, 0], roll: 0, nod: -0.1 });
/** The hat has slipped over his face; one hand feels for the brim, the other for the world. */
const BLIND = pose(STAND, { hip: [0, 0.48, -0.02], bend: 0.12, handL: [0.42, 1.12, 0.42], open: [1, 0], hatY: -0.27, hatNod: 0.16, nod: 0.06 });
const LAND = pose(STAND, { hip: [0, 0.32, 0], bend: 0.5, handL: [0.72, 0.45, 0.35], open: [1, 0], footL: [0.42, 0, 0.12], footR: [-0.42, 0, -0.05], squash: 0.78, nod: 0.12, hatY: -0.2, hatNod: 0.2 });
const LEAP = pose(STAND, { hip: [0, 0.62, 0], bend: 0.15, grip: [-0.55, 1.3, 0.2], dir: [-0.5, 0.8, 0.3], handL: [0.75, 1.35, 0.05], open: [1, 0], footL: [0.38, 0.3, 0.2], footR: [-0.38, 0.18, -0.25], toe: [0.5, 0.6], nod: 0.05, hatNod: 0 });
const SCARED = pose(BOTH, { hip: [0, 0.44, -0.18], bend: 0.1, grip: [0, 0.78, 0.36], dir: [0.12, 1, 0.05], u: [0.12, -0.14], footL: [0.13, 0, 0.02], footR: [-0.13, 0, 0], out: -0.1, nod: 0.02, hatNod: 0.02, hatY: -0.05 });
const SORRY = pose(STAND, { hip: [0, 0.46, -0.1], bend: 0.16, handL: [0.2, 1.02, 0.46], open: [1, 0], footL: [0.12, 0, 0.08], footR: [-0.14, 0, 0], nod: 0.04, roll: 0.16, hatTip: -0.12 });

interface Blow3 { wind: Pose; pull: Pose; hit: Pose; end: Pose; quick: number }
const blow = (quick: number, wind: Spec, pull: Spec, hit: Spec, end: Spec): readonly [Blow3, Blow3] => { const w = pose(BOTH, wind), h = pose(BOTH, hit), a = { quick, wind: w, pull: pose(w, pull), hit: h, end: pose(h, end) }; return [a, { quick, wind: mirror(a.wind), pull: mirror(a.pull), hit: mirror(a.hit), end: mirror(a.end) }]; };
/** Written for a blow that comes from +x, the right of the screen. */
const BLOWS = {
  // far back over one leg, the lance level, its burning point straight at you
  thrust: blow(0.11, { hip: [-0.14, 0.42, -0.42], bend: 0.12, twist: -0.6, tilt: 0.05, grip: [-0.44, 0.86, -0.12], dir: [0.17, 0.02, 1], u: [0.42, -0.22], footL: [0.36, 0, 0.26], footR: [-0.46, 0, -0.62], toe: [-0.2, 0], nod: 0.02, roll: 0.12, hatNod: -0.18 },
    { hip: [-0.22, 0.37, -0.62], twist: -0.85, tilt: 0.12, grip: [-0.5, 0.84, -0.42], footL: [0.36, 0.09, 0.28], toe: [-0.5, 0], roll: 0.2, squash: 0.95 },
    { hip: [0, 0.42, 0.55], bend: 0.5, twist: 0.55, grip: [-0.04, 0.9, 1.05], dir: [0, 0.0, 1], u: [-0.5, -0.05], free: [1, 0], handL: [0.8, 1.15, 0.0], open: [1, 0], footL: [0.26, 0, 0.98], footR: [-0.3, 0, -0.35], toe: [0, 0.7], hatNod: 0.3, squash: 1.06 }, { hip: [0, 0.4, 0.62], bend: 0.66, grip: [-0.03, 0.72, 1.15], dir: [0, -0.3, 1], hatNod: 0.45 }),
  // squatting like a frog, the lance out to the side, its point along the ground
  low: blow(0.14, { hip: [-0.26, 0.29, -0.16], bend: 0.36, twist: 0.3, tilt: 0.1, grip: [0.62, 0.42, 0.24], dir: [1, -0.16, 0.05], u: [0, -0.62], footL: [0.44, 0, 0.12], footR: [-0.78, 0, -0.05], nod: 0.0, roll: 0.14, hatNod: -0.2 },
    { hip: [-0.36, 0.26, -0.2], grip: [0.74, 0.42, 0.12], twist: 0.5, tilt: 0.18, roll: 0.24, footL: [0.46, 0.05, 0.12] },
    { hip: [0, 0.36, 0.3], bend: 0.55, twist: -0.2, grip: [0.1, 0.3, 0.82], dir: [0, -0.06, 1], u: [-0.08, -0.6], footL: [0.56, 0, 0.35], footR: [-0.6, 0, -0.2], hatNod: 0.1, hatTip: 0.3 }, { hip: [0.14, 0.42, 0.22], twist: -1.1, tilt: -0.22, grip: [-0.62, 0.42, 0.34], dir: [-1, 0.05, -0.14], u: [-0.05, -0.55], footL: [0.5, 0.16, 0.34], toe: [0.3, 0] }),
  // a weight lifter: on his toes, arms straight up, the lance a long bar over his hat
  high: blow(0.14, { hip: [0, 0.6, -0.06], bend: -0.08, twist: 0.08, grip: [0.55, 1.86, 0.34], dir: [1, 0.02, 0], u: [0, -1.1], footL: [0.32, 0, 0.04], footR: [-0.32, 0, 0], nod: -0.1, hatNod: -0.3, hatY: -0.02, out: 0.7 },
    { hip: [-0.06, 0.64, -0.12], bend: -0.2, twist: 0.26, tilt: 0.1, grip: [0.6, 1.9, 0.26], footL: [0.32, 0.12, 0.04], toe: [0.5, 0], roll: 0.12 },
    { hip: [0, 0.54, 0.34], bend: 0.3, twist: -0.2, grip: [0.08, 1.3, 0.8], dir: [0, 0.02, 1], u: [-0.08, -0.6], footL: [0.26, 0, 0.5], footR: [-0.3, 0, -0.25], hatNod: 0.1, hatTip: 0.3 }, { twist: -1.15, tilt: 0.14, grip: [-0.62, 1.22, 0.3], dir: [-1, 0.08, -0.2], u: [-0.05, -0.55], footR: [-0.4, 0.2, -0.3], toe: [0, 0.6] }),
} as const;
/** Out of breath on the shaft of the lance / hanging over it / sitting down, dizzy. */
const SPENT = pose(BOTH, { hip: [0.04, 0.42, -0.12], bend: 0.38, tilt: 0.1, grip: [-0.34, 0.86, 0.36], dir: [-0.1, 1, 0.12], u: [0.2, -0.06], footL: [0.28, 0, 0.02], footR: [-0.26, 0, -0.06], nod: 0.06, roll: 0.16, hatTip: 0.14, hatNod: 0.0 });
const DIZZY = pose(STAND, { hip: [0, 0.48, 0], grip: [-0.62, 0.7, 0.25], dir: [-0.7, 0.62, 0.3], handL: [0.62, 0.82, 0.25], open: [1, 0], footL: [0.26, 0, 0.1], footR: [-0.24, 0, -0.05], hatTip: 0.2 });
const OUCH = pose(STAND, { hip: [0, 0.46, -0.22], bend: -0.35, grip: [-0.7, 0.95, 0.1], dir: [-0.6, 0.8, 0.2], handL: [0.72, 1.2, 0.2], open: [1, 0], footL: [0.36, 0.2, 0.36], footR: [-0.24, 0, -0.12], toe: [-0.7, 0], nod: -0.1 });
/** In the air: a star with a hat. */
const FLYING = pose(STAND, { hip: [0, 0.56, 0], bend: -0.2, free: [1, 1], handL: [0.3, 1.52, 0.15], handR: [-0.78, 1.0, 0.1], open: [0, 1], footL: [0.5, 0.35, 0.2], footR: [-0.5, 0.3, 0.15], toe: [-0.6, -0.6], nod: -0.05, hatY: 0.1 });
const PEEP = pose(STAND, { hip: [0, 0.55, 0], free: [1, 1], handL: [0.4, 1.1, 0.24], handR: [-0.4, 1.1, 0.24], open: [0, 0], hatNod: 0.0, hatY: 0.03 });


let glare: CanvasTexture | null = null;
/** Four long rays: the light on the point just before it comes. */
const star = () => glare ??= (() => { const e = document.createElement('canvas'); e.width = e.height = 128; const c = e.getContext('2d')!; c.translate(64, 64); c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, -62); c.quadraticCurveTo(4, -6, 20, 0); c.lineTo(-20, 0); c.quadraticCurveTo(-4, -6, 0, -62); c.fill(); } const g = c.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-30, -30, 60, 60); return new CanvasTexture(e); })();

const make: MakeRecruit = async (): Promise<RecruitRig> => {
  const f = await makeFigure(M), b = f.bones, hat = new Hat(), flap = new Sway(), T = new Vector3(), D = new Vector3();
  const face = new Young(f, { wide: 1, eye: 1.04, skin: '#A8223C', iris: '#8A4A1E', tail: [-0.03, -0.12], link: 0.2, wings: [0.07, 0.24, -0.15], top: 0.98, stars: 0.46 }); f.look.uCalm.value = srgb('#E89A2E'); f.facing = 0.75;
  const glint = new Sprite(new SpriteMaterial({ map: star(), blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 })); glint.material.color.copy(GOLD); glint.position.z = TIP - 0.06; glint.renderOrder = 6; b.lance.add(glint);
  /** The wrong end first: only the very first time. */
  let warned = 0, bonk = 0, saluted = false, second = false, opened = '', sorry = 0, side: 1 | -1 = 1;
  const wound = (g: Recruit) => BLOWS[g.blow === 'low' || g.blow === 'high' ? g.blow : 'thrust'][g.blow !== 'thrust' && side < 0 ? 1 : 0];

  const act = (v: RoadView, g: Recruit, t: number, dt: number) => {
    const s = g.since, d = Math.hypot(v.hero.x - g.x, v.hero.z - g.z) || 3.5, e = f.exact; let mood: Look = 'eager', x = 0, y = 0, talk = 0; f.speed = 15; face.flap = 0; face.wag = 0.35; face.lift = 0.25;
    switch (g.act) {
      case 'enter': {
        const w = f.enter(g); if (w < 1) { f.be(LEAP, 20); const k = Math.sin(t * 24); f.add('handL', 0.22 * k, 1); f.add('footL', 0.12 * k, 1); f.add('footR', -0.12 * k, 1); e.wheel = 0.22 * Math.sin(w * 9); mood = 'shock'; talk = 1; y = -0.6; face.flap = 1; face.lift = 0.7; }
        else { f.be(LAND, 30); const q = w - 1; if (q > 0.1) f.go(BLIND, ease((q - 0.1) / 0.1)); mood = 'shock'; } break;
      }
      case 'warn': {
        const B = wound(g), left = g.left, full = s + left, first = warned === 1 && full > 1.3, joke = first ? 0.42 : 0, hold = ease((s - joke - 0.2) / Math.max(0.2, full - joke - 0.35)), shake = Math.sin(t * 57);
        f.be(B.wind, 19); f.go(B.pull, hold); f.add('grip', 0.008 * shake * hold, 0); f.add('grip', 0.007 * Math.sin(t * 43) * hold, 1); mood = 'cross'; face.lift = 0.6 + 0.4 * hold; face.wag = 0.2; face.flap = 0.12 * hold;
        if (s < joke) {
          // the sharp end is over there, behind him: he looks at the knob, then at you
          for (let i = 0; i < 3; i++) f.to[AT.dir + i] *= -1; if (g.blow === 'thrust') { f.set('grip', -0.42, 0); f.set('grip', 0.25, 2); f.set('u', 0.1, 0); f.set('u', 0.5, 1); } else f.set('grip', 0.1, 0); mood = s < 0.16 ? 'eager' : 'shock'; f.speed = 24; f.set('hatNod', -0.2); x = 0.6; y = -0.5;
        } else if (first && s < joke + 0.2) { f.speed = 26; f.add('up', 0.6, 1); mood = 'shock'; }
        if (left < B.quick) { f.go(B.hit, ease(1 - left / B.quick)); f.speed = 46; } break;
      }
      case 'strike': { const B = wound(g), q = clamp01((s - FLY) / 0.13); f.be(B.hit, 48); f.go(B.end, ease(q)); mood = 'cross'; talk = 1; face.lift = 0.9; e.ahead = Math.max(0, d - (TIP + 1.0) * M.broad) * ease(s / FLY); break; }
      case 'open': case 'after': case 'hurt': case 'stunned': opened = opened || 'x'; [mood, x, y] = open(g, t); break;
      case 'beaten': {
        const w = f.leave(old(v), g, { wait: 0.05, fly: 0.95, high: 2.7, eyes: 1.27, last: g.id !== 201 }); if (w.at === 'wait') { f.be(OUCH, 40); mood = 'ouch'; }
        else if (w.at === 'fly') { f.be(FLYING, 26); const k = Math.sin(g.since * 40); f.add('footL', 0.16 * k, 1); f.add('footR', -0.16 * k, 1); f.add('handR', 0.2 * k, 1); e.tumble = -Math.PI * 2 * ease(w.k * 1.05); e.turn = Math.PI * 2 * w.k; mood = w.k < 0.35 ? 'ouch' : 'shock'; talk = 1; face.flap = 1; }
        else { f.be(PEEP, 16); const c = f.clock; x = Math.sin(c * 2.1) * 0.8; mood = second || v.hero.act === 'slash' ? 'scared' : 'eager'; f.set('look', 0.35 * Math.sin(c * 2.1)); f.set('hatNod', 0.16 - 0.3 * w.k); f.show(w.at === 'peep'); } break;
      }
      default: {
        if (v.state === 'lost') { f.be(SALUTE, 14); const k = Math.abs(Math.sin(t * 7)); e.lift = 0.22 * k; f.set('handL', 1.5 + 0.1 * k, 1); mood = 'happy'; face.wag = 1; face.flap = 0.5; break; }
        if (v.hero.act === 'hurt' || sorry > 0) { f.be(SORRY, 18); f.add('hip', 0.012 * Math.sin(t * 40), 0); mood = 'sorry'; face.lift = -0.5; break; }
        if (v.hero.act === 'raise' || v.hero.act === 'special') { f.be(SCARED, 20); f.add('hip', 0.014 * Math.sin(t * 47), 0); mood = 'scared'; face.lift = -0.6; break; }
        // up with the helmet, attention, and a salute that lands on it
        if (!saluted && s < 0.14) { f.be(BLIND, 22); f.set('hatY', -0.05); mood = 'shock'; } else if (s < 0.42) { f.be(SALUTE, 24); mood = 'eager'; if (!saluted) { saluted = true; bonk = 0.13; } }
        else { f.be(STAND, 14); f.add('hip', 0.012 * Math.sin(t * 4), 1); f.add('footL', 0.04 * Math.max(0, Math.sin(t * 9)), 1); f.set('look', 0.3 * Math.sin(t * 2.3)); x = Math.sin(t * 2.3); mood = 'eager'; face.wag = 0.9; }
      }
    }
    if (bonk > 0) { bonk -= dt; if (bonk <= 0) { hat.toss(1.5, 4.5); f.jolt.squash.kick(-1.8); } } if (sorry > 0) sorry -= dt;
    if (f.struck) { hat.toss(3.4, f.hits % 2 ? 6 : -6); hat.turn.kick(9); f.bounce(v.hero.degrees, 0.6 + g.hurt.power * 0.5); face.knock(1); } if (g.hurt.since < 300 && g.act !== 'beaten') { f.go(OUCH, 0.85); f.speed = 34; mood = 'ouch'; }
    face.mood = mood; face.lookX = x; face.lookY = y; face.talk = talk;
  };
  /** He missed: three seconds in which he has other worries. */
  const open = (g: Recruit, t: number): [Look, number, number] => {
    const s = g.since + (f.hits ? 1.1 : 0), pant = Math.sin(t * 9), how = opened, e = f.exact; face.lift = -0.2;
    if (how === 'thrust' && s < 1.15) { // carried on by his own spear, one leg in the air, then the helmet comes down
      const w = Math.sin(t * 15); f.be(BLOWS.thrust[0].end, 18); f.set('footR', 0.36 + 0.06 * w, 1); f.set('footR', -0.55, 2); f.set('handL', 1.2 + 0.25 * w, 1); f.add('tilt', 0.16 * w); f.add('hip', -0.62, 2); f.add('grip', -0.62, 2); f.set('footL', 0.3, 2); f.set('hatNod', 0.4); face.flap = 0.8; if (s > 0.55) f.set('hatY', -0.26); return ['shock', 0.4 * w, -0.6];
    }
    if (how !== 'thrust' && s < 0.95) { // the spear flies on and takes him with it, twice round
      const k = clamp01(s / 0.95), E = 1 - (1 - k) * (1 - k); f.be(BLOWS[how === 'high' ? 'high' : 'low'][side < 0 ? 1 : 0].end, 20); f.set('twist', 0); f.set('dir', -side, 0); f.set('dir', 0.12, 1); f.set('dir', 0.1, 2); f.set('grip', -side * 0.5, 0); f.set('grip', 0.85, 1); f.set('grip', 0.2, 2); f.set('footR', 0.14, 1); f.set('hip', 0.5, 1); e.turn = -side * Math.PI * 4 * E; f.set('tilt', side * 0.22 * (1 - k)); face.lift = 0.5; return ['dizzy', 0, 0];
    }
    if (s < 2.0) { f.be(DIZZY, 13); const w = t * 7; f.add('hip', 0.09 * Math.sin(w), 0); f.set('tilt', -0.22 * Math.sin(w)); f.add('bend', 0.12 * Math.cos(w)); f.set('roll', 0.26 * Math.sin(w - 0.7)); f.add('footL', 0.09 * Math.max(0, Math.sin(w)), 1); f.add('footR', 0.09 * Math.max(0, -Math.sin(w)), 1); f.set('hatTip', 0.24 * Math.sin(w - 1)); if (how === 'thrust') f.set('hatY', -0.26 * (1 - ease((s - 1.3) / 0.15))); return ['dizzy', 0, 0]; }
    f.be(SPENT, 14); f.add('hip', 0.03 * pant, 1); f.add('bend', 0.07 * pant); f.add('squash', 0.035 * pant); f.set('hatNod', -0.05 + 0.05 * pant); f.set('nod', -0.02); return ['tired', 0.2, -0.1];
  };

  const rig: RecruitRig = {
    root: f.root, tall: 1.95,
    point(what, out) { return what === 'head' ? f.world(out.set(0, 0.34, 0.05), b.head) : what === 'chest' ? f.world(out.set(0, 0.17, 0), b.chest) : f.world(out.set(0, 0, what === 'grip' ? 0 : TIP), b.lance); },
    reset() { f.reset(); hat.reset(); face.reset(); warned = 0; saluted = false; bonk = 0; sorry = 0; opened = ''; },
    update(v, g, t, dt) {
      const newcomer = f.fresh; f.begin(g, dt); if (f.fresh) { hat.reset(); face.reset(); warned = g.id % 100 === 1 ? 0 : 1; saluted = false; sorry = 0; second = g.id % 100 === 2; }
      if (f.changed) { if (g.act === 'warn') { warned++; side = f.clear(old(v), g); } if (g.act === 'strike' || g.act === 'warn') opened = g.blow ?? 'thrust'; if (g.act === 'idle' && v.hero.act === 'hurt') sorry = 1; if (g.act === 'beaten') { const c = f.from; f.lay(old(v), g, 0); f.shed('lance', c * 1.5, 6.4, -2.4, 9, 0.1); } if (g.act === 'enter') hat.reset(); }
      act(v, g, t, dt); f.move(dt); f.lay(old(v), g, dt); const x = f.x, hot = danger(g), u = f.look;
      f.put(b.hips, f.hips, f.qHips); f.put(b.chest, f.waist, f.qChest); face.bare = clamp01(1 + (x[AT.hatY] + 0.04) * 14); face.update(g, f.neck, f.qHead, hot, dt);
      // the helmet: slipped down it lies on his snout and hides his eyes
      hat.update(f, dt); const nod = x[AT.hatNod] * 0.8 + hat.nod.x - f.push.z * 0.07, tip = -x[AT.hatTip] + hat.tip.x + f.push.x * 0.08; f.put(b.hat, f.neck, f.qHead, 0, BRIM + x[AT.hatY] + hat.y + (Math.abs(nod) + Math.abs(tip)) * 0.12, 0.01 - x[AT.hatY] * 0.2); b.hat.rotation.setFromQuaternion(b.hat.quaternion, 'YXZ'); b.hat.rotation.x += nod; b.hat.rotation.z += tip; b.hat.rotation.y += hat.turn.x; b.hat.quaternion.setFromEuler(b.hat.rotation);
      f.put(b.patch, b.hat.position, b.hat.quaternion, 0.2, 0.2, 0.30); b.patch.scale.setScalar(second ? 1 : 0.0001);
      const low = clamp01((0.5 - f.hips.y) / 0.25); T.set(0, -1, 0.12 + 0.9 * low).applyQuaternion(f.qHips).addScaledVector(f.push, 0.5); flap.to(T, 150, 8, dt, newcomer); b.flap.position.set(0, 0.0, 0.185).applyQuaternion(f.qHips).add(f.hips); f.basis(b.flap.quaternion, T.copy(flap.d).negate(), D.set(0, 0, 1).applyQuaternion(f.qHips));
      u.uFlash.value = flash(g.hurt.since); u.uHot.value = hot * (0.88 + 0.12 * Math.sin(f.clock * 26));
      glint.visible = hot > 0.02 && g.blow !== 'thrust' && b.lance.parent === f.figure; const last = clamp01(1 - g.left / 0.25); glint.material.opacity = hot * 0.9; glint.material.rotation = f.clock * 0.8; glint.scale.setScalar(hot * (0.62 + 0.1 * Math.sin(f.clock * 26) + (g.act === 'warn' ? 0.5 * last : 0.5)));
    },
  };
  return rig;
};
export default make;
