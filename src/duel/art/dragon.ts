/**
 * The acting of the Sun Dragon. Every act of the rules writes one whole pose from its own clock (attacks: from `left`, the seconds to the touch, so claw, tail and mouth arrive exactly then), ./dragon-rig.ts turns it into a body.
 * When the act changes, what is left of the pose AND of the speed before runs out like a damped spring (`off`, `vel`): blows carry on, nothing jumps, nothing is linear. Springs of the rig (neck, head, wings, tail) come after that.
 * Poses are for his right hand (right on the screen); for the other side they are mirrored. Then the place of the act is added (HOME): he never stands straight before the hero.
 */
import { Vector3 } from 'three';
import { bump, clamp01, damp, ease, lerp } from '../../comun/load.ts';
import { FALL, PLATES } from '../tuning.ts';
import type { Act, AttackView, DragonAct, DuelEvent, DuelView } from '../types.ts';
import type { Spots } from '../view/parts.ts';
import { def, I, makeRig, mirror, N, SPOTS, type Pose, type Rig, type Side, type Spot, type Want } from './dragon-rig.ts';

// ───────────────────────── key poses
/** Terrace: a big cat. Weight on both front claws, chest low, neck in an S over the hero, one wing folded so that the sky behind the sword stays free. */
const PROWL = def(null, { by: -0.05, bp: 0.6, cp: 0.12, cw: -0.12, hx: -0.9, hy: 1.0, hz: 2.3, look: 1, hr: 0.1, nx: 1.4, ny: 0.5, nz: -0.6, jaw: 0.14, lid: 0.36, low: 0.14, brow: 0.24, rx: 2.4, ry: 1.02, rz: 2.3, rk: 0.05, rw: 0.15, lx: -0.8, ly: 1.02, lz: 2.2, lk: 0.05, lw: -0.1,
  uR: 1.0, fR: 0.72, oR: 0.95, pR: -0.12, uL: 0.95, fL: 0.1, oL: 0.12, sL: -0.2, pL: -0.35, tR: 0.2, tL: -0.2, Ax: 1.4, Ay: 1.0, Az: -3.2, Bx: 6.2, By: -0.4, Bz: -4.0, Cx: 6.4, Cy: 3.6, Cz: -0.8, wag: 1, sun: 0.4, mouth: 0.3 });
/** The claw goes up and out, he leans on the other one; shoulder drawn back, head low behind it. */
const COCK = def(PROWL, { X: 0.5, Z: -0.5, by: 0.15, bp: 0.28, cp: -0.05, cw: 0.62, cr: -0.28, br: -0.1, hx: -1.1, hy: 1.0, hz: 2.0, hr: -0.24, nx: -1.2, jaw: 0.3, brow: 0.4, browY: -0.03, lid: 0.44, low: 0.24, rx: 2.9, ry: 3.2, rz: 1.5, rp: -0.55, rw: 0.35, rr: -0.75, rk: -0.35, lx: -1.7, lz: 2.9,
  uR: 1.2, fR: 1.0, sR: -0.35, uL: 1.05, fL: 0.35, oL: 0.35, sL: 0.1, Bx: -3.4, By: 0.4, Bz: -4.2, Cx: -5.4, Cy: 3.0, Cz: -2.4, Ax: 0, mouth: 0.6, sun: 0.7 });
/** The last bit further back, just before it goes. */
const CREAK = def(COCK, { X: 0.75, Z: -0.75, cw: 0.78, cr: -0.36, rx: 3.1, ry: 3.45, rz: 0.9, rk: -0.5, hy: 0.8, hz: 1.7, jaw: 0.42, uR: 1.3, fR: 1.15 });
const STRIKE = def(PROWL, { X: -1.5, Z: 3.0, by: -0.3, bp: 0.78, cp: 0.22, cw: -0.62, cr: 0.22, hx: 0.6, hy: 1.3, hz: 2.2, hr: 0.3, nx: 1.8, jaw: 0.8, brow: 0.42, lid: 0.3, rx: 0, ry: 1.6, rz: 5, rp: 0.1, rw: -0.7, rr: -1.35, rk: 0.3, lx: -2.5, lz: 2.2, uR: 0.7, fR: 0.1, sR: 0.6, uL: 0.8, fL: 0.5, oL: 0.5, sL: -0.5, mouth: 1, sun: 0.8 });
/** Nobody stopped it: it goes on past the hero, he almost falls over it. */
const THROUGH = def(STRIKE, { X: -2.0, Z: 2.9, by: -0.45, cw: -0.95, cr: 0.36, br: 0.14, hx: 1.2, hy: 1.0, rx: -3.4, ry: 1.7, rz: 3.4, rw: -1.3, jaw: 0.5 });
/** Parried: the arm flies up and back and takes the shoulder with it. */
const REEL = def(PROWL, { X: 0.7, Z: -1.5, by: 0.35, bp: -0.08, cp: -0.3, cw: 0.75, cr: -0.42, br: -0.16, look: 0.75, hx: -0.4, hy: 1.7, hz: 0.9, hp: -0.3, hr: -0.42, nx: -1.8, jaw: 0.75, lid: 0, low: 0, brow: -0.3, browY: 0.12, rx: 4.6, ry: 5.6, rz: -0.6, rp: -1.1, rr: -0.5, rk: -0.6, lx: -3.4, ly: 3.0, lz: 1.8, lp: -0.5, lk: -0.4, uR: 1.35, fR: 1.2, uL: 1.3, fL: 0.9, oL: 0.85, sL: -0.4, tR: -0.35, tL: 0.3, kR: 0.3, sun: 0.2, mouth: 0.2 });
const STAGGER = def(REEL, { X: 1.7, Z: -2.3, by: -0.3, bp: 0.34, cp: 0.05, bw: 0.2, br: 0.24, cw: 0.2, cr: 0.24, hx: -1.4, hy: 1.0, hz: 1.4, hp: 0.05, hr: 0.4, nx: 1.2, jaw: 0.45, rx: 4.0, ry: 4.4, rz: -0.2, rk: 0.2, lx: -4.0, ly: 1.15, lz: 2.9, lp: 0.1, lk: -0.6, uL: 1.0, fL: 0.4, uR: 1.0, fR: 0.5, tR: 0.5, kL: 0.4 });
/** Fallen on one elbow, that shoulder before the hero. */
const DOWN_SHOULDER = def(PROWL, { by: -0.62, bp: 0.86, cp: 0.3, cw: -0.75, cr: 0.2, look: 0.25, hx: -0.6, hy: 1.9, hz: 0.6, hp: -0.1, hr: -0.55, nx: 1.2, jaw: 0.42, lid: 0.15, low: 0.12, brow: -0.26, browY: 0.1, rx: 2.9, ry: 1.0, rz: 2.0, rw: 0.7, lx: -2.6, ly: 1.0, lz: 2.4, uR: 0.45, fR: 0.1, oR: 0.8, sR: -0.5, uL: 0.8, fL: 0.2, oL: 0.35, tR: 0.5, tL: -0.7, sun: 0.15, mouth: 0.1 });
/** Chin on the floor, stunned: the brow before the hero. */
const DOWN_BROW = def(PROWL, { by: -0.7, bp: 0.98, cp: 0.42, cw: 0.1, look: 0.2, hx: -0.4, hy: -1.55, hz: 2.9, hp: 0.42, hr: 0.16, nx: 1.3, ny: 1.2, nz: 0.3, jaw: 0.3, lid: 0.2, low: 0.2, brow: -0.28, browY: 0.1, rx: 3.1, rz: 2.9, rw: 0.7, lx: -2.9, lz: 2.6, lw: -0.7, uR: 0.5, fR: 0.2, oR: 0.8, uL: 0.6, fL: 0, oL: 0.3, sun: 0.15, mouth: 0.1 });
/** Sits down hard, arms up, belly free. */
const DOWN_BELLY = def(PROWL, { by: -0.62, bp: -0.3, cp: -0.22, cw: 0.12, look: 0.45, hx: -0.8, hy: 2.1, hz: 0.6, hp: -0.1, hr: 0.4, nx: 1.6, jaw: 0.5, lid: 0.05, brow: -0.3, browY: 0.12, rx: 4.2, ry: 3.6, rz: 0.6, rp: -0.9, lx: -4.1, ly: 3.1, lz: 0.4, lp: -0.9, uR: 0.75, fR: 0.35, uL: 0.8, fL: 0.3, oL: 0.6, tR: 0.95, tL: 0.95, kR: -0.3, kL: -0.3, sun: 0.15, mouth: 0.1 });
/** Struck: everything flies away from the blow. */
const STRUCK = def(PROWL, { X: 0.4, Z: -2.8, by: 0.05, bp: -0.2, cp: -0.35, cw: 0.4, cr: -0.4, look: 0.5, hx: 0.3, hy: 1.0, hz: 0.9, hp: -0.25, hr: 0.5, nx: -1.4, jaw: 1.0, lid: -0.05, low: 0, brow: -0.36, browY: 0.16, rx: 4.4, ry: 5.0, rz: 0.2, rp: -1, rk: -0.6, lx: -4.0, ly: 4.6, lz: 0.6, lp: -1, lk: -0.6, uR: 1.4, fR: 1.3, uL: 1.35, fL: 1.2, oL: 0.9, tR: -0.4, tL: 0.4, Cy: 6, sun: 0.05, mouth: 0.1 });
/** One claw in the floor, pulling. */
const GRAB = def(PROWL, { X: 0.3, Z: -0.7, by: -0.55, bp: 0.82, cp: 0.3, cw: 0.5, cr: -0.3, look: 0.55, hx: -0.6, hy: 0.9, hz: 2.5, hp: 0.2, hr: -0.3, jaw: 0.3, brow: 0.4, lid: 0.42, rx: 3.5, ry: 0.9, rz: 1.8, rk: 0.9, uR: 1.15, fR: 0.9, uL: 1.0, fL: 0.3, oL: 0.3 });
const HEAVE = def(GRAB, { X: 0.5, Z: -1.0, by: 0.2, bp: 0.2, cp: -0.1, cw: 0.7, cr: -0.25, look: 1, hx: -1.2, hy: 1.4, hz: 1.9, hp: 0, rx: 3.0, ry: 4.1, rz: 1.3, rp: -0.9, rk: 0.35, jaw: 0.35, uR: 1.25, fR: 1.05 });
const HURL = def(STRIKE, { X: -0.2, Z: 1.2, cw: -0.35, rx: 4.3, ry: 2.5, rz: 1.5, rr: -0.5, rp: -0.1, rw: 0.3, rk: -0.5, look: 1, hx: -0.6 });
/** The tail comes round at one side: he looks over the other shoulder. */
const COIL = def(PROWL, { X: -0.6, Z: 0.1, by: -0.25, bp: 0.66, bw: 0.35, cw: -0.75, cr: 0.16, hx: -1.5, hy: 0.9, hz: 1.9, hr: 0.26, nx: 1.4, jaw: 0.2, brow: 0.4, lid: 0.42, low: 0.24, uR: 1.15, fR: 0.95, uL: 1.0, fL: 0.3, oL: 0.25 });
const LASH = def(PROWL, { X: 0.8, Z: 0.3, by: 0.1, bp: 0.5, bw: -0.75, cw: 0.55, cr: -0.3, hx: -0.4, hy: 1.7, hz: 1.6, hr: -0.3, nx: -1.6, jaw: 0.65, brow: 0.36, rx: 3.2, ry: 1.02, rz: 1.6, lx: -1.4, lz: 3.3, uR: 1.05, fR: 0.5, sR: -0.4, uL: 1.2, fL: 0.7, oL: 0.45 });
/** Wide open: roar. */
const ROAR = def(PROWL, { Z: -0.3, by: 0.35, bp: 0.02, cp: -0.28, look: 0.8, hx: -0.8, hy: 2.7, hz: 1.6, hp: -0.28, hr: 0.12, nx: 1.2, jaw: 1.05, lid: 0.25, brow: 0.42, rx: 4.2, ry: 4.3, rz: 1.4, rp: -0.7, rk: -0.5, lx: -4.0, ly: 4.0, lz: 1.6, lp: -0.7, lk: -0.5, uR: 1.05, fR: 0.85, oR: 1, uL: 1.05, fL: 0.85, oL: 1, sL: 0, pL: -0.1, sun: 1.2, mouth: 1.3, swell: 0.06 });
/** Both feet and claws in the floor after the fall out of the sky. */
const THUD = def(PROWL, { by: -0.72, bp: 0.72, cp: 0.35, cw: 0, hx: -0.4, hy: 0.7, hz: 2.6, hp: 0.25, rx: 2.9, rz: 2.7, lx: -2.9, lz: 2.9, rk: -0.3, lk: -0.3, uR: 1.45, fR: 1.35, uL: 1.45, fL: 1.35, oL: 1, sL: 0, pL: -0.1, tR: 0.7, tL: 0.7, jaw: 0.3, brow: 0.4 });
const LAUGH = def(PROWL, { by: 0.2, bp: 0.2, cp: -0.12, hx: -1.2, hy: 2.3, hz: 1.6, hp: -0.25, jaw: 0.5, lid: 0.1, low: 0.8, brow: -0.1, browY: 0.1, rx: 2.8, ry: 2.6, rz: 2.0, rk: 0.4, lx: -2.1, lz: 2.8, uR: 1.1, fR: 0.9, uL: 1, fL: 0.3, oL: 0.3 });
/** In the air: body level, legs behind, claws forward, neck in an S, all as in the picture of the level. */
const FLY = def(null, { bp: 1.12, cp: 0.05, cw: 0.1, hx: -0.5, hy: 1.7, hz: 1.7, look: 1, hr: 0.06, nx: 0.6, ny: 1.6, nz: -0.4, jaw: 0.18, lid: 0.34, low: 0.12, brow: 0.26, rx: 2.4, ry: 0.4, rz: 3.0, rp: 0.5, rk: 0.3, lx: -2.3, ly: 0.9, lz: 3.6, lp: 0.4, lk: 0.2, uR: 0.85, fR: 0.55, oR: 1, pR: 0.1, uL: 0.85, fL: 0.55, oL: 1, pL: 0.1, tR: -1.15, tL: -1.0, kR: 0.7, kL: 0.7, Ax: 0.4, Ay: 1.2, Az: -4, Bx: -1.8, By: 3.4, Bz: -7, Cx: 1.6, Cy: 1.4, Cz: -9.6, wag: 1.6, sun: 0.5, mouth: 0.4 });
// the bridge: places in the world, not from HOME; mirrored as a whole when he comes from the left
const SOAR = def(FLY, { X: 4.3, Y: 1.4, Z: -11.0, yaw: -1.1, roll: 0.08, hx: 0.5, hy: 1.4, hz: 1.7, Ax: 0.2, Ay: 3.6, Az: -3.4, Bx: -0.6, By: 5.6, Bz: -6.0, Cx: 1.2, Cy: 4.6, Cz: -8.6 });
const SWOOP = def(SOAR, { X: 4.6, Y: 1.8, Z: -10.4, yaw: -0.85, roll: -0.3, cw: 0.35, hx: -1.2, hy: 1.1, hz: 1.9, hr: -0.2, jaw: 0.35, brow: 0.42, lid: 0.42, rx: 3.5, ry: 3.0, rz: 1.0, rp: -0.55, rr: -0.75, rk: -0.4, uR: 1.35, fR: 1.15, uL: 1.35, fL: 1.15, mouth: 0.8, sun: 0.8 });
const RAKE = def(SOAR, { X: 3.4, Y: 0.9, Z: -8.2, yaw: -0.95, roll: 0.35, cw: -0.4, hx: 0.3, hy: 0.6, hz: 1.8, jaw: 0.85, brow: 0.42, rx: 0.6, ry: 0.6, rz: 4.4, rr: -1.3, rk: 0.3, uR: 0.35, fR: -0.05, uL: 0.45, fL: 0.05, mouth: 1, sun: 0.8 });
const PAST = def(RAKE, { X: -5.5, Y: 4.6, Z: -9.5, yaw: -1.5, roll: 0.75, jaw: 0.4, uR: 0.9, fR: 0.6, uL: 0.9, fL: 0.6 });
const ROUND = def(SOAR, { X: -1, Y: 6.5, Z: -17, yaw: 0.4, roll: -0.6 });
const RECOIL = def(SOAR, { X: 4.1, Y: 2.0, Z: -12.4, yaw: -0.5, roll: -0.4, bp: 0.5, cp: -0.2, look: 0.7, hx: 0.2, hy: 1.0, hz: 0.9, hp: -0.3, hr: -0.4, nx: -1.4, jaw: 0.8, lid: 0, low: 0, brow: -0.3, browY: 0.12, rx: 4.4, ry: 4.6, rz: -0.2, rp: -1.1, rk: -0.6, lx: -3.4, ly: 2.6, lz: 1.8, uR: 1.45, fR: 1.3, uL: 1.2, fL: 0.9, sun: 0.2, mouth: 0.2 });
const FETCH = def(SOAR, { X: 6.2, Y: -0.6, Z: -8.4, yaw: -0.8, roll: -0.3, hy: 1.9, rx: 2.4, ry: -0.8, rz: 2.4, rk: 0.6 });
const CARRY = def(SOAR, { X: 3.4, Y: 3.0, Z: -13.4, yaw: -0.85, roll: 0.25, hx: -0.9, hy: 1.2, rx: 3.0, ry: 2.7, rz: 2.0, rp: -0.9, rk: 0.35, jaw: 0.3, brow: 0.42, lid: 0.42 });
const DROPPED = def(CARRY, { X: 1.8, Y: 3.7, Z: -14, yaw: -1.05, roll: 0.5, rk: -0.5, rx: 3.0, ry: -1.4, rz: 3.3, rp: 0, jaw: 0.75 });
const DRAW = def(SOAR, { X: 3.3, Y: 1.2, Z: -13.2, yaw: -0.45, roll: 0, bp: 0.8, hx: -0.6, hy: 2.3, hz: 0.9, hp: -0.15, nx: 1.0, jaw: 0.3, brow: 0.42, sun: 1.4, mouth: 1.4, swell: 0.08 });
const POUR = def(DRAW, { X: 3.2, Y: 1.1, Z: -12.2, bp: 1.05, hx: -1.0, hy: 0.1, hz: 2.8, hp: 0.05, jaw: 1.0, mouth: 1.8, sun: 0.9, swell: 0 });
const FAR = def(SOAR, { rx: 4.2, ry: 2.6, rz: 0.8, rp: -0.6, lx: -4.4, ly: 2.8, lz: 0.6, lp: -0.6, X: 2.6, Y: 2.2, Z: -16.8, yaw: -0.25, roll: 0, bp: 0.75, hx: -1.0, hy: 1.8, hz: 2.0, jaw: 0.95, mouth: 1.6, sun: 1.4 });
/** Down on the rail with this wing hanging before the hero. */
const PERCH = def(SOAR, { X: 4.6, Y: -1.4, Z: -8.2, yaw: -0.95, roll: 0.1, bp: 0.8, cw: -0.2, look: 0.3, hx: -0.8, hy: 1.6, hz: 1.6, hr: -0.5, jaw: 0.45, lid: 0.15, low: 0.12, brow: -0.28, browY: 0.1, rx: 2.4, ry: -0.2, rz: 1.6, lx: -2.2, ly: -0.2, lz: 2.4, uR: -0.1, fR: -0.35, oR: 0.75, sR: 0.35, uL: 0.9, fL: 0.5, oL: 0.7, sun: 0.15, mouth: 0.1 });
/** Turned round, his back to the hero, looking over the shoulder. */
const TURNED = def(PERCH, { X: 3.4, Y: 0.5, Z: -8.4, yaw: -2.5, roll: 0, bp: 0.35, cw: -0.3, Ax: 0.4, Ay: 3.4, Az: -2.8, Bx: 0.2, By: 6.2, Bz: -4.0, Cx: 1.4, Cy: 6.6, Cz: -6.0, look: 0.55, hx: 0.8, hy: 1.9, hz: 0.4, uR: 0.5, fR: 0.2, sR: 0, oR: 0.8, uL: 0.6, fL: 0.2, oL: 0.8 });
const SMACK = def(RECOIL, { X: 2.7, Y: 2.5, Z: -14.6, yaw: -0.5, roll: -0.5, hy: 1.2, jaw: 1.0, brow: -0.36, browY: 0.16, rx: 2.6, ry: 5.4, rz: 1.4, lx: -4, ly: 4, lk: -0.6 });
// the crown: hanging on the rim, body below it, all wings against the sky
const CLING = def(PROWL, { by: -0.4, bp: 0.66, cp: 0.05, cw: -0.1, hx: -0.8, hy: 1.5, hz: 2.4, nx: 1.2, rx: 2.7, ry: 1.75, rz: 2.55, rk: 0.35, lx: -2.3, ly: 1.75, lz: 2.4, lk: 0.35, uR: 1.05, fR: 0.85, oR: 1, pR: -0.05, uL: 1.05, fL: 0.85, oL: 1, sL: 0, pL: -0.05, tR: 0.3, tL: -0.3, Ax: 1, Ay: 0, Az: -3, Bx: 4.6, By: -1, Bz: -4.4, Cx: 6.2, Cy: 3.4, Cz: -2.4, sun: 0.6, mouth: 0.6 });
/** All the air there is: chest wide, head back and high. */
const INHALE = def(CLING, { Z: -0.7, by: 0.05, bp: 0.12, cp: -0.3, hx: 0.3, hy: 2.7, hz: 0.7, hp: -0.12, hr: 0.1, nx: 1.6, nz: -1.2, jaw: 0.8, brow: 0.42, lid: 0.4, low: 0.2, uR: 1.4, fR: 1.3, uL: 1.4, fL: 1.3, sun: 1.8, mouth: 1.6, swell: 0.16 });
const HOLD = def(INHALE, { Z: -1.0, hy: 2.8, hz: 0.2, jaw: 0.9, sun: 2.2, mouth: 0.8, swell: 0.2 });
const BLAST = def(CLING, { Z: 0.5, by: -0.25, bp: 0.55, cp: 0.12, hx: 0.6, hy: 2.15, hz: 1.7, hp: -0.06, nx: 1.0, ny: 0.9, nz: -0.3, jaw: 0.85, brow: 0.42, lid: 0.32, uR: 0.85, fR: 0.4, uL: 0.85, fL: 0.4, sun: 1.2, mouth: 2.2, swell: -0.03 });
/** Out of breath, chest open and glowing. */
const SPENT = def(CLING, { by: 0.2, bp: 0.02, cp: -0.24, cw: -0.1, look: 0.6, hx: 0.5, hy: 2.3, hz: 0.7, hr: 0.35, nx: 1.4, jaw: 0.55, lid: 0.12, low: 0.1, brow: -0.24, browY: 0.1, uR: 0.6, fR: 0.2, uL: 0.6, fL: 0.2, sun: 2.4, mouth: 0.1 });
const SEARED = def(STRUCK, { X: 0.8, Z: -2.0, by: 0.6, rx: 3.6, ry: 5.0, lx: -3.2, ly: 4.6 });
const TIRED = def(CLING, { X: 1.6, Z: 1.4, by: -0.75, bp: 0.95, cp: 0.35, look: 1, hx: -0.2, hy: 0.45, hz: 3.0, hp: 0.12, hr: 0.3, nx: 1.2, ny: 1.0, jaw: 0.2, lid: 0.5, low: 0.1, brow: -0.24, browY: 0.02, uR: 0.35, fR: 0.05, oR: 0.6, uL: 0.35, fL: 0, oL: 0.45, sun: 0.1, mouth: 0.05 });
const FRIEND = def(CLING, { X: 2.4, Z: 0.8, by: -0.2, bp: 0.42, cp: 0, look: 0.85, hx: 0.5, hy: 1.7, hz: 2.0, hr: 0.28, nx: 1.3, jaw: 0.4, lid: 0.12, low: 0.5, brow: -0.16, browY: 0.1, uR: 0.85, fR: 0.5, oR: 0.95, uL: 0.6, fL: 0.2, oL: 0.6, sun: 0.9, mouth: 0.3, wag: 2.2 });
const HANG = def(CLING, { Y: -5, by: -0.6, bp: 0.4, hy: 1.4, hz: 1.4, uR: 1.3, fR: 1.2, uL: 1.3, fL: 1.2 });
const DRAWN = def(INHALE, { hy: 2.2, swell: 0.08 }), POURED = def(BLAST, { Z: 0.9, hx: -0.8, hy: 0.3, hz: 3.0, hp: 0.05 }), SHOUT = def(INHALE, { jaw: 1.05, hp: -0.3, mouth: 1.4, swell: 0.04 });
/** What he does with body and head on the terrace, with the claws of the rim. */
const rimmed = (q: Pose) => { const o = q.slice(); for (const k of ['rx', 'ry', 'rz', 'lx', 'ly', 'lz', 'rk', 'lk'] as const) o[I[k]] = CLING[I[k]]; o[I.Z] += 1.6; o[I.by] -= 0.1; return o; };
const COILED = rimmed(COIL), LASHED = rimmed(LASH);
const SHRIEK = def(SOAR, { bp: 0.5, cp: -0.2, hx: -0.9, hy: 2.4, hz: 1.4, hp: -0.25, jaw: 1.05, brow: 0.42, rx: 4.4, ry: 0.9, rk: -0.5, lx: -3.8, ly: 2.8, lk: -0.5, sun: 1.2, mouth: 1.3 }), SMIRK = def(SOAR, { hy: 2.3, hp: -0.2, jaw: 0.5, lid: 0.1, low: 0.8, brow: -0.1, browY: 0.1 }), GLOAT = def(CLING, { hy: 2.2, hp: -0.2, jaw: 0.5, lid: 0.1, low: 0.8, brow: -0.1, browY: 0.1 });

type Way = 'o' | 'i' | 's' | 'b' | 'x';
type Track = [number, Pose, Way?][];
const WAY: Record<Way, (k: number) => number> = { o: (k) => 1 - (1 - k) ** 3, i: (k) => k * k * k, s: ease, b: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, x: (k) => k < 1 ? 1 - 2 ** (-9 * k) : 1 };
/** Key poses on a clock. */
function play(track: Track, t: number, out: Pose) {
  let i = 0; while (i < track.length - 1 && t >= track[i + 1][0]) i++; const a = track[i], b = track[i + 1]; if (!b || t <= a[0]) { out.set(a[1]); return; }
  const k = WAY[b[2] ?? 's']((t - a[0]) / (b[0] - a[0])); for (let j = 0; j < N; j++) out[j] = a[1][j] + (b[1][j] - a[1][j]) * k;
}
const toward = (p: Pose, q: Pose, k: number) => { if (k > 0) for (let i = 0; i < N; i++) p[i] += (q[i] - p[i]) * k; };

/** Where he is at home in each act: world place of his middle and which way he faces. */
export const HOME = [{ x: 5.5, y: 0, z: -9.0, yaw: -0.46 }, { x: 6.0, y: 3.0, z: -9.8, yaw: -0.95 }, { x: 3.6, y: -1.5, z: -12.2, yaw: -0.24 }] as const;
const T = {
  claw: [[-1.5, PROWL], [-0.78, COCK, 's'], [-0.4, CREAK, 's'], [0, STRIKE, 'i'], [0.16, THROUGH, 'o'], [0.5, THROUGH], [1, PROWL, 's']] as Track,
  coal: [[-1.25, PROWL], [-0.95, GRAB, 's'], [-0.82, GRAB], [-0.5, HEAVE, 'o'], [-0.13, HEAVE], [0.05, HURL, 'i'], [0.35, HURL], [1, PROWL, 's']] as Track,
  tail: [[-1.5, PROWL], [-0.95, COIL, 's'], [-0.3, COIL], [0.06, LASH, 'i'], [0.3, LASH], [0.8, PROWL, 's']] as Track,
  rake: [[-1.8, SOAR], [-0.8, SWOOP, 's'], [-0.4, SWOOP], [0, RAKE, 'i'], [0.42, PAST, 'o'], [1.1, ROUND, 's'], [2, SOAR, 's']] as Track,
  drop: [[-1.5, SOAR], [-1.1, FETCH, 's'], [-1.0, FETCH], [-0.55, CARRY, 'o'], [0.03, CARRY], [0.3, DROPPED, 'o'], [1.2, SOAR, 's']] as Track,
  pour: [[-1.5, SOAR], [-0.7, DRAW, 's'], [-0.42, DRAW], [-0.12, POUR, 'i'], [0.4, POUR], [1.2, SOAR, 's']] as Track,
  spit: [[-1.6, SOAR], [-0.4, FAR, 's'], [1.2, FAR], [2.2, SOAR, 's']] as Track,
  rim: [[-1.9, CLING], [-1.05, INHALE, 's'], [-0.45, HOLD, 's'], [-0.2, HOLD], [0, BLAST, 'i'], [9, BLAST]] as Track,
  low: [[-1.5, CLING], [-0.7, DRAWN, 's'], [-0.4, DRAWN], [-0.1, POURED, 'i'], [0.4, POURED], [1.1, CLING, 's']] as Track,
  swing: [[-1.5, CLING], [-0.95, COILED, 's'], [-0.3, COILED], [0.06, LASHED, 'i'], [0.3, LASHED], [0.8, CLING, 's']] as Track,
  climb: [[0, HANG], [1.0, HANG], [1.35, CLING, 'b'], [1.7, CLING], [2.1, INHALE, 's'], [2.35, INHALE], [2.55, SHOUT, 'b'], [2.95, SHOUT], [3.4, CLING, 's']] as Track,
  arrive: [[0.95, THUD], [1.3, THUD], [1.75, ROAR, 'b'], [2.45, ROAR], [3.1, PROWL, 's']] as Track,
};
const OPENED: Partial<Record<Spot, Pose>> = { shoulderR: DOWN_SHOULDER, shoulderL: (() => { const p = DOWN_SHOULDER.slice(); mirror(p); return p; })(), brow: DOWN_BROW, chestLow: DOWN_BELLY };

const ACTS: readonly DragonAct[] = ['arrive', 'idle', 'attack', 'thrown', 'open', 'hurt', 'recover', 'fall', 'tired', 'friend'];
export class Dragon {
  readonly want: Want = { tip: { R: new Vector3(), L: new Vector3() }, tipOn: { R: 0, L: 0 }, look: new Vector3(), tail: { on: 0, turn: () => 0, far: 9, y: 2, lift: 0, arch: 0 }, gem: 0, intake: 0, edge: { R: 0, L: 0 }, open: null, openK: 0, stiff: 1, floor: 0 };
  /** The claw that strikes, or the one that holds something. */
  hand: Side = 'R';
  /** The boulder is in his hand. */ holds = false;
  /** How much fire is in his mouth (fx/fire.ts, tint.mouth). */ fire = 0;
  private readonly p = new Float64Array(N); private readonly last = new Float64Array(N); private readonly off = new Float64Array(N); private readonly vel = new Float64Array(N); private readonly run = new Float64Array(N); private key = -1; private keyAt = 0; private soft = 0.3; private first = true; private t = 0;
  private readonly fly = { R: new Vector3(), L: new Vector3() }; private readonly fix = new Vector3(); private wasHurt = 1e9; private turn0 = 0; private turn1 = 0; private tailU = 0; private readonly shake = new Vector3();
  constructor(readonly rig: Rig) { this.want.tail.turn = (u) => { const w = this.tailU - 0.5 * (u - 0.75); return lerp(this.turn0, this.turn1, w); }; }
  reset(off = 0) { this.mood = this.puff = 0; this.first = true; this.key = -1; this.rig.reset(); this.rig.strip(off); this.want.tipOn.R = this.want.tipOn.L = this.want.tail.on = 0; this.fix.set(0, 0, 0); this.wasHurt = 1e9; }

  update(v: DuelView, dt: number, s: Spots) {
    const d = v.dragon, p = this.p, w = this.want, a = d.attack; this.t = v.time; const key = v.act + 4 * ACTS.indexOf(d.act) + (d.act === 'attack' && a ? 100 * (a.id * 2 + (a.answered === 'strike' ? 1 : 0)) : 0);
    w.edge.R = damp(w.edge.R, 0, 14, dt); w.edge.L = damp(w.edge.L, 0, 14, dt); w.open = null; w.openK = 0; w.gem = d.chance && (d.chance.what === 'core' || d.chance.what === 'throw') ? 1 : d.act === 'friend' ? 0.5 : 0; w.intake = damp(w.intake, a?.kind === 'breath' && a.stage === 'warn' ? ease((a.k - 0.12) / 0.75) : 0, a?.stage === 'warn' ? 14 : 22, dt); w.stiff = damp(w.stiff, 1, 5, dt); this.holds = false; let tailOn = 0, tipR = 0, tipL = 0; this.soft = 0.3;
    w.look.set(v.hero.x, 1.2, v.hero.z);
    const act = v.act === 0 ? this.terrace(v, p) : v.act === 1 ? this.bridge(v, p) : this.crown(v, p); tailOn = act.tail; if (act.tip) { if (this.hand === 'R') tipR = 1; else tipL = 1; }
    // what is told of the claws ends softly: the hand keeps its flight for a moment
    this.reach('R', tipR * act.tip, dt); this.reach('L', tipL * act.tip, dt);
    w.tail.on = this.first ? tailOn : damp(w.tail.on, tailOn, tailOn > w.tail.on ? 7 : 4, dt);
    // ── what is left of the act before
    if (key !== this.key) { this.last1 = 0; this.keyAt = this.t; for (let i = 0; i < N; i++) { this.off[i] = this.first ? 0 : this.last[i] - p[i]; this.vel[i] = this.first ? 0 : this.run[i]; } const y = I.yaw; this.off[y] = Math.atan2(Math.sin(this.off[y]), Math.cos(this.off[y])); this.key = key; }
    const k = 5.2 / this.soft, e = Math.exp(-k * dt); for (let i = 0; i < N; i++) { const x = this.off[i], u = this.vel[i], c = (u + k * x) * dt; this.off[i] = (x + c) * e; this.vel[i] = (u - k * c) * e; p[i] += this.off[i]; if (dt > 1e-5) this.run[i] = this.first ? 0 : (p[i] - this.last[i]) / dt; } this.last.set(p);
    if (d.hurt.since < this.wasHurt && d.hurt.since < 200) { const by = d.hurt.by, k2 = 0.6 + 0.6 * d.hurt.power; if (by !== 'parry') { this.rig.jolt.z.kick(-9 * k2); this.rig.jolt.head.kick(9 * k2); this.rig.jolt.roll.kick(d.chance?.side === 1 ? 8 : -8); } else this.rig.jolt.head.kick(5); } this.wasHurt = d.hurt.since;
    // the open plate is brought to where the sword can reach it
    this.last1 = d.since; const goal = w.open ? 1 : 0; p[I.jaw] = Math.max(p[I.jaw], 0.8 * Math.min(1, this.fire * 2)); p[I.X] += this.fix.x; p[I.Y] += this.fix.y; p[I.Z] += this.fix.z; this.rig.update(p, w, this.t, dt);
    if (w.open && goal) { this.rig.plate(w.open, A); const side = d.chance?.side ?? 1; if (d.since < 0.06) this.blade = s.tip.x >= s.hero.x ? 1 : -1; const wait = v.hero.act !== 'counter', far = wait && this.blade === side; /* clear of the blade while he waits, within its reach when he leaps */ B.set(v.hero.x * 0.3 + side * (far ? 2.95 : wait ? 2.0 : 1.3), far ? 3.05 : wait ? 2.8 : 2.2, -5.7).sub(A); const r = 1 - Math.exp(-9 * dt); this.fix.x += B.x * r; this.fix.z += B.z * r; this.fix.y = Math.max(v.act ? -3 : -0.7, Math.min(v.act ? 2.4 : 1.3, this.fix.y + B.y * r)); } else this.fix.multiplyScalar(Math.exp(-4 * dt));
    this.first = false; this.write(s, w.open); void a;
  }
  private reach(o: Side, on: number, dt: number) { const w = this.want; if (on > 0) { w.tipOn[o] = Math.max(on, damp(w.tipOn[o], on, 12, dt)); return; } w.tip[o].addScaledVector(this.fly[o], dt); this.fly[o].multiplyScalar(Math.exp(-5 * dt)); w.tipOn[o] = damp(w.tipOn[o], 0, 8, dt); if (w.tipOn[o] < 0.01) w.tipOn[o] = 0; }
  private write(s: Spots, open: Spot | null) { const r = this.rig; r.mouth(s.mouth); r.aim(s.aim); r.head(s.head); r.chest(s.chest); r.claw(this.hand, s.claw); s.tail.copy(r.tail[r.tail.length - 1]); if (open) r.plate(open, s.plate); else s.plate.copy(s.chest); }
  private home(p: Pose, act: Act) { const h = HOME[act]; p[I.X] += h.x; p[I.Y] += h.y; p[I.Z] += h.z; p[I.yaw] += h.yaw; }
  /** He breathes, shifts his weight, his head hangs in the air like a cobra's. */
  private live(p: Pose, k: number) {
    const t = this.t, a = Math.sin(t * 1.7), b = Math.sin(t * 0.83 + 1), c = Math.sin(t * 1.27 + 2.2); p[I.by] += 0.06 * a * k; p[I.bx] += 0.14 * b * k; p[I.cr] += 0.05 * b * k; p[I.cw] += 0.07 * c * k; p[I.cp] += 0.03 * a * k; p[I.swell] += 0.02 * a * k;
    p[I.hx] += (0.45 * c + 0.2 * b) * k; p[I.hy] += (0.22 * Math.sin(t * 1.7 - 0.9) + 0.14 * c) * k; p[I.hz] += 0.3 * Math.sin(t * 0.97) * k; p[I.hr] += 0.12 * b * k; p[I.jaw] += 0.05 * a * k; p[I.uR] += 0.05 * Math.sin(t * 1.7 - 0.5) * k; p[I.fR] += 0.07 * Math.sin(t * 1.7 - 1.3) * k; p[I.uL] += 0.03 * a * k; p[I.rk] += 0.12 * Math.max(0, Math.sin(t * 2.3)) * k; p[I.Cx] += 0.8 * b * k; p[I.Cy] += 0.5 * c * k; p[I.sun] += 0.12 * a * k;
  }
  /** What the last exchange left in his face: 1 pleased with himself, -1 a plate is gone. */ private mood = 0;
  /**
   * Waiting. Three small things for each act, in turn by the number of the exchange, so neighbours differ. They fill the rest between two exchanges and are gone 0.35 s before it ends:
   * a warning always starts from the plain pose. No claw is lifted higher than a step needs. `k` is 0 when the rest has no length (a gap inside a series): then he only breathes.
   */
  private wait(v: DuelView, p: Pose): number {
    const d = v.dragon, x = d.since, len = d.k > 0.002 && d.k < 1 ? x / d.k : 0; if (len < 1.3 || v.hero.act === 'run') return 0;
    const e = ease((x - 0.05) / 0.3) * ease((len - 0.35 - x) / 0.35), q = clamp01((x - 0.1) / (len - 0.5)), n = v.stats.exchanges % 3, up = (a: number, b: number) => bump((q - a) / (b - a)) * e, at = (a: number) => this.once(x, 0.1 + a * (len - 0.5)), t = this.t, tr = Math.sin(x * 9);
    // the face
    if (this.mood < 0) { p[I.brow] += 0.22 * e; p[I.browY] -= 0.05 * e; p[I.lid] += 0.12 * e; p[I.jaw] += (0.1 + 0.06 * Math.sin(t * 23)) * e; p[I.hw] += 0.2 * Math.sin(x * 13) * up(0, 0.4); if (at(0.3)) this.snort(1); } else if (this.mood > 0) { p[I.low] += 0.5 * e; p[I.brow] -= 0.25 * e; p[I.browY] += 0.06 * e; p[I.jaw] += 0.24 * e; p[I.hr] += 0.16 * e; p[I.hp] -= 0.08 * e; }
    p[I.Cx] += 1.6 * tr * up(0.35, 0.8); p[I.Cy] += 0.9 * Math.cos(x * 9) * up(0.35, 0.8);                                      // the tip of the tail flicks
    if (v.act === 0) {
      if (n === 0) { const s = (ease(q / 0.3) - ease((q - 0.55) / 0.35)) * e; p[I.X] -= 1.7 * s; p[I.yaw] += 0.2 * s; p[I.ry] += 0.5 * (up(0.02, 0.3) + up(0.55, 0.85)); p[I.ly] += 0.5 * (up(0.12, 0.38) + up(0.65, 0.95)); p[I.br] += 0.22 * (up(0, 0.35) - up(0.55, 0.9)); p[I.by] -= 0.16 * (up(0.24, 0.42) + up(0.8, 0.98)); if (at(0.3)) { this.land(HOME[0].x + 1.2, -6.6, 0.42); this.rig.jolt.y.kick(-1.8); } if (at(0.38)) this.land(HOME[0].x - 2, -6.8, 0.36); if (at(0.85)) { this.land(HOME[0].x + 2.2, -6.6, 0.42); this.rig.jolt.y.kick(-1.8); } }   // a heavy step aside and back
      else if (n === 1) { const s = up(0, 1) ** 0.6; p[I.hy] -= 1.15 * s; p[I.hz] += 1.0 * s; p[I.hx] -= 0.5 * s; p[I.hp] -= 0.14 * s; p[I.bp] += 0.12 * s; p[I.jaw] -= 0.1 * s; p[I.hy] += 0.14 * Math.sin(x * 19) * up(0.2, 0.62); p[I.hp] += 0.05 * Math.sin(x * 19) * up(0.2, 0.62); p[I.hz] -= 0.8 * up(0.66, 0.9); if (at(0.7)) this.snort(1); }                                                     // sniffs at the hero, then a snort
      else { const s = up(0.08, 0.5) + up(0.5, 0.92), o = Math.sin(clamp01((q - 0.08) / 0.42) * Math.PI * 2) + Math.sin(clamp01((q - 0.5) / 0.42) * Math.PI * 2); p[I.rz] += 0.95 * o * e; p[I.rk] -= 0.35 * s; p[I.br] -= 0.13 * s; p[I.hr] += 0.2 * s; p[I.hy] -= 0.45 * s; for (const c of [0.24, 0.3, 0.36, 0.66, 0.72, 0.78]) if (at(c)) this.land(HOME[0].x + 0.6, -5.9 - 2 * (c > 0.5 ? c - 0.66 : c - 0.24), 0.12); }   // the claws scrape the stone
    } else if (v.act === 1) {
      if (n === 0) { const s = up(0, 0.55) - up(0.5, 1); p[I.roll] += 0.34 * s; p[I.X] -= 0.7 * Math.abs(s); p[I.yaw] += 0.16 * s; p[I.hr] -= 0.22 * s; p[I.hy] -= 0.2 * Math.abs(s); return e * 0.15; }                     // banks to one side and the other
      if (n === 1) { const s = ease(q / 0.25) * ease((0.75 - q) / 0.25) * e; this.want.look.lerp(B.set(-9, 1.5, -3.5), 0.8 * s); p[I.gy] += 0.2 * s; p[I.hy] -= 0.15 * s; p[I.browY] += 0.06 * s; return 0; }             // looks where the bridge goes, and back
      const s = up(0, 1); p[I.Y] += 0.55 * s; p[I.hy] -= 0.75 * s; p[I.pitch] += 0.06 * s; if (at(0.6)) this.snort(0.7); return 0.4 * s;                                                    // beats harder, rises a little
    } else {
      if (n === 0) { p[I.ly] += 0.5 * up(0.04, 0.34); p[I.lx] -= 0.35 * up(0.04, 0.6); p[I.ry] += 0.5 * up(0.46, 0.76); p[I.rx] += 0.35 * up(0.46, 1); p[I.br] += 0.12 * (up(0, 0.4) - up(0.42, 0.85)); p[I.bx] += 0.3 * (up(0, 0.45) - up(0.42, 0.9)); if (at(0.34)) { this.land(HOME[2].x - 2.6, -9, 0.4); this.rig.jolt.y.kick(-1.6); } if (at(0.76)) { this.land(HOME[2].x + 3, -9, 0.4); this.rig.jolt.y.kick(-1.6); } }   // takes a new hold of the rim
      else if (n === 1) { const s = up(0, 0.5) + up(0.46, 1); p[I.sun] += 0.75 * s; p[I.swell] += 0.045 * s; p[I.by] += 0.12 * s; p[I.hy] -= 0.3 * up(0, 1); p[I.hp] += 0.12 * up(0, 1); p[I.lid] += 0.16 * s; p[I.jaw] -= 0.08 * s; if (at(0.5)) this.snort(0.8); }   // the sun in his chest breathes; the head stays low and the mouth shut: it is not the great breath
      else { const s = ease(q / 0.25) * ease((1 - q) / 0.25) * e; p[I.jaw] += 0.26 * s; p[I.low] += 0.4 * s; p[I.hr] += 0.26 * Math.sin(q * 6.3) * s; p[I.hw] += 0.12 * s; p[I.hy] -= 0.4 * s; p[I.hz] += 0.4 * s; p[I.brow] -= 0.14 * s; }                   // grins with all his teeth
    } return 0;
  }
  /** > 0: smoke leaves his nose in this picture (view/fx.ts). */ puff = 0;
  private snort(k: number) { this.puff = k; this.rig.jolt.head.kick(-2.2 * k); }
  private readonly told = { tip: 0, tail: 0 };

  // ───────────────────────── 1: the terrace
  private terrace(v: DuelView, p: Pose) {
    this.want.floor = 0;
    const d = v.dragon, w = this.want, a = d.attack, r = this.told, x = d.since; r.tip = r.tail = 0;
    switch (d.act) {
      case 'arrive': {
        play(T.arrive, x, p); this.soft = 0.25; if (this.once(x, 0.95)) { const h = HOME[0]; this.land(h.x, h.z + 1, 1); this.land(h.x - 2.6, h.z + 3.4, 0.7); this.land(h.x + 3, h.z + 3, 0.7); this.rig.jolt.y.kick(-7); this.rig.flap(-4); } const f = clamp01(x / 0.95), y = 1 - f; if (x < 0.95) { p.set(FLY); toward(p, THUD, ease((f - 0.62) / 0.38)); p[I.Y] = 15 * y * y * (1.1 - 0.1 * f) ; p[I.Z] = -13 * y ** 1.4; p[I.X] = 5 * y; p[I.uR] = p[I.uL] = 1.4 - 1.1 * bump(f * 1.2); p[I.fR] = p[I.fL] = 1.3 - 0.9 * bump(f * 1.2); p[I.look] = 0.6; }
        if (x > 1.75 && x < 2.5) { const j = 0.03 * Math.sin(this.t * 58); p[I.hx] += j; p[I.hr] += j * 1.6; p[I.jaw] += 0.05 * Math.sin(this.t * 43); p[I.uR] += 0.05 * Math.sin(this.t * 21); p[I.uL] += 0.05 * Math.sin(this.t * 21); } break;
      }
      case 'attack': if (a) this.strike0(v, a, p); break;
      case 'thrown': { const from = this.hand === 'R' ? 1 : -1; p.set(REEL); toward(p, STAGGER, WAY.b(clamp01((x - 0.14) / 0.3))); { const g = bump((x - 0.12) / 0.5); p[I.lx] -= 0.7 * Math.sin(x * 21) * g; p[I.lz] += 0.5 * Math.cos(x * 17) * g; p[I.lk] += 0.5 * Math.sin(x * 25) * g; p[I.hr] += 0.16 * Math.sin(x * 14) * g; } if (this.once(x, 0.4)) { this.land(HOME[0].x - 2.6 * from, -7, 0.5); this.rig.jolt.y.kick(-2.5); } if (from < 0) mirror(p); this.soft = 0.2; break; }
      case 'open': { const spot = this.spot(v); if (this.once(x, 0.16)) { this.rig.chest(A); this.land(A.x, A.z + 1, 0.55); this.rig.jolt.y.kick(-3); } p.set(OPENED[spot] ?? DOWN_SHOULDER); this.dizzy(p, x); w.open = spot; w.openK = ease(x / 0.14); this.soft = 0.3; break; }
      case 'hurt': { p.set(STRUCK); if (d.hurt.power > 0 && this.lastSide < 0) mirror(p); toward(p, PROWL, ease((x - 0.42) / 0.5)); this.soft = 0.13; break; }
      case 'fall': this.tumble(v, p, x); break;
      case 'recover': p.set(PROWL); if (a?.answered === 'none' || this.laughs) { toward(p, LAUGH, bump(x / 1.3)); p[I.hy] += 0.16 * Math.abs(Math.sin(x * 11)) * bump(x / 1.3); } this.live(p, 1); this.soft = 0.4; break;
      default: p.set(PROWL); this.live(p, 1); this.wait(v, p); this.soft = 0.45;
    }
    this.home(p, 0); if (d.act === 'fall') p[I.yaw] -= HOME[0].yaw * ease(x / 0.8); return r;
  }
  private lastSide: -1 | 1 = 1; private blade: -1 | 1 = 1; private laughs = false;
  private spot(v: DuelView): Spot { const c = v.dragon.chance; if (c) this.lastSide = c.side; const name = PLATES[c?.plate ?? 0]; return (SPOTS as readonly string[]).includes(name) ? name as Spot : 'brow'; }
  private dizzy(p: Pose, x: number) { const c = x * 6.2, k = Math.min(1, x * 3); p[I.hx] += 0.22 * Math.sin(c) * k; p[I.hr] += 0.16 * Math.sin(c + 0.8) * k; p[I.gx] += 0.35 * Math.sin(this.t * 8) * k; p[I.gy] += 0.35 * Math.cos(this.t * 8) * k; p[I.by] += 0.05 * Math.sin(c * 0.6) * k; }

  /** Claw, boulder, tail on his feet. */
  private strike0(v: DuelView, a: AttackView, p: Pose) {
    const w = this.want, r = this.told, left = a.left, s = -left, from = a.kind === 'coal' ? (a.lane < 0 ? -1 : 1) : a.from, o: Side = from > 0 ? 'R' : 'L';
    if (a.kind === 'claw') {
      play(T.claw, s, p); if (a.answered === 'strike') { p.set(REEL); toward(p, PROWL, ease((this.t - this.keyAt - 0.5) / 0.5)); } const load = ease((s + 1.2) / 0.5); this.hand = o; w.edge[o] = left > -0.1 ? load : 0; const j = 0.05 * bump((s + 0.8) / 0.45); p[I.rx] += j * Math.sin(this.t * 47); p[I.ry] += j * Math.sin(this.t * 53); if (from < 0) mirror(p); this.soft = a.answered === 'strike' ? 0.2 : 0.45; if (a.answered !== 'strike') this.sweep(v, a, o, from); if (left < 0.42 && left > -0.35 && a.answered !== 'strike') r.tip = ease((0.42 - left) / 0.16);
    } else if (a.kind === 'coal') { const g = -togo(a); play(T.coal, g, p); this.hand = o; this.holds = a.stage === 'warn' && g > -0.88; if (this.once2(g, -0.88)) this.land(B.copy(this.rig.palm(o, A)).x, B.z, 0.75); if (from < 0) mirror(p); this.soft = 0.4; }
    else if (a.kind === 'tail') { play(T.tail, s, p); if (from < 0) mirror(p); this.lash(v, a, from); r.tail = left > -0.42 ? ease((s + 1.35) / 0.4) : 0; this.soft = 0.45; } else { p.set(PROWL); this.live(p, 1); }
  }
  /** The way of the points of the claws: out of the air at one side, faster and faster, through the place of the touch exactly at left = 0, and on. */
  private sweep(v: DuelView, a: AttackView, o: Side, from: number) {
    const w = this.want.tip[o], l = a.left; if (l >= 0) { const q = clamp01(l / 0.42), g = 1 - (1 - q) ** 2; w.set(a.x + from * (0.35 + 5.6 * g), a.y + 3.2 * g ** 1.6, a.z - 0.3 - 2.6 * g); } else { const g = 1 - Math.exp(l * 8); w.set(a.x + from * (0.35 - 4.4 * g), a.y - 0.35 * bump(g) + 0.9 * g * g, a.z - 0.3 - 1.2 * g); } this.fly[o].set(-from * 8, 4, -3); void v;
  }
  /** The tail as a rod swung over the floor: he winds it back at one side, level at the height of a head, then it comes across; the tip lags behind. */
  private lash(v: DuelView, a: AttackView, from: number) {
    const w = this.want, h = this.rig.tail[0], dx = a.x - h.x, dz = Math.max(1, a.z + 0.2 - h.z), at = Math.atan2(dx, dz), l = a.left, far = Math.hypot(dx, dz); w.tail.far = far + 1.5; w.tail.y = 1.95; w.tail.arch = 1.25; w.tail.lift = 0.15 + 2.6 * (1 - ease((0.95 - l) / 0.6)) + 0.05 * Math.sin(this.t * 34) * ease((0.9 - l) / 0.3) * (l > 0 ? 1 : 0); this.turn0 = at + from * 0.46; this.turn1 = at - from * 1.5; w.stiff = 1 + 5 * clamp01((1.0 - l) / 0.6);
    const hit = (at - this.turn0) / (this.turn1 - this.turn0); this.tailU = l > 0.3 ? -0.09 * ease((0.62 - l) / 0.3) : hit + (1.25 - hit) * (1 - Math.exp(l * 9)); if (l > 0 && l <= 0.3) { const q = 1 - l / 0.3; this.tailU = lerp(-0.09, hit, q * q); } void v;
  }
  /** The last blow of the terrace: he stumbles back, over the rail, falls, and comes up again on his wings. */
  private tumble(_v: DuelView, p: Pose, x: number) {
    const L = FALL; if (x < 0.62) { p.set(STRUCK); const k = x / 0.62; p[I.X] = -4.4 * ease(k); if (this.once(x, 0.3)) for (let i = -2; i <= 2; i++) this.land(1 + i * 1.3, -10.3, 0.58); p[I.Z] = -7.5 * ease(k * 0.9); p[I.Y] = 0.5 * Math.abs(Math.sin(k * Math.PI * 2)); p[I.pitch] = -0.35 * k; p[I.by] = -0.2; }
    else if (x < 1.5) { const k = (x - 0.62) / 0.88; p.set(STRUCK); p[I.X] = -4.4 + 3.4 * k; p[I.Z] = -7.1 - 3.2 * k; p[I.Y] = 2.2 * k * (1 - k) * 2 - 9 * k * k; p[I.pitch] = -0.35 - 1.9 * k; p[I.roll] = -1.3 * k; }
    else { const k = clamp01((x - 1.5) / (L - 1.5)), u = ease(k); p.set(FLY); p[I.X] = -1 + 4.5 * u; p[I.Z] = -10.3 - 3 * u; p[I.Y] = -9 + 17 * k ** 1.3; p[I.pitch] = -0.9 * (1 - k); p[I.yaw] = -0.7; const beat = Math.sin(x * 12); p[I.uR] = p[I.uL] = 0.7 + 0.7 * beat; p[I.fR] = p[I.fL] = 0.4 + 0.8 * Math.sin(x * 12 - 0.8); }
    this.soft = 0.25;
  }

  // ───────────────────────── 2: the bridge, 3: the crown  (filled in below)
  /** Wing beats: down fast, up folded; the body rides on them. */
  private beat(p: Pose, k: number, rate = 6.6) { const a = this.t * rate, s = Math.sin(a + 0.35 * Math.sin(a)); p[I.uR] += (0.12 + 0.56 * s) * k; p[I.uL] += (0.12 + 0.56 * s) * k; const f = 0.62 * Math.sin(a - 0.95) * k; p[I.fR] += f; p[I.fL] += f; p[I.Y] -= 0.26 * Math.sin(a - 0.5) * k; p[I.pitch] += 0.03 * Math.sin(a - 1.4) * k; }
  private bridge(v: DuelView, p: Pose) {
    const d = v.dragon, w = this.want, a = d.attack, r = this.told, x = d.since; r.tip = r.tail = 0; w.floor = -30; let beat = 1;
    switch (d.act) {
      case 'arrive': {                                                           // up out of the clouds beside the bridge, over it, a turn, a roar
        const k = clamp01(x / 2.1), u = 1 - (1 - k) ** 1.6, q = u * Math.PI * 1.15; p.set(SOAR); const out = 1 - ease((k - 0.55) / 0.45); p[I.X] += (3.5 * Math.cos(q) - 6.5 * Math.sin(q)) * out; p[I.Y] = lerp(-10 + 17.5 * Math.sin(Math.min(1.5, u * 2.1)), p[I.Y], 1 - out); p[I.Z] -= (5 + 9 * Math.sin(q * 0.8)) * out; p[I.yaw] += (-0.5 + 1.6 * Math.sin(q)) * out; p[I.roll] += 0.8 * Math.sin(q * 1.4 + 0.4) * out; p[I.pitch] -= 0.7 * bump(k * 2) * out;
        const c = bump((x - 2.15) / 1.0); if (c > 0) { toward(p, SHRIEK, Math.min(1, c * 1.6)); p[I.jaw] += 0.05 * Math.sin(this.t * 43) * c; } beat = 1.1; this.soft = 0.3; break;
      }
      case 'attack': if (a) beat = this.strike1(v, a, p); break;
      case 'thrown': if (this.lately === 'sun') { p.set(FAR); p[I.jaw] = 0.5; p[I.brow] = -0.3; p[I.browY] = 0.14; p[I.lid] = 0; beat = 1; } else { p.set(RECOIL); p[I.roll] += 0.55 * Math.sin(x * 10) * Math.exp(-x * 1.6); p[I.Y] -= 1.0 * bump((x - 0.08) / 0.5); p[I.X] += 0.5 * Math.sin(x * 6); p[I.lx] -= 0.7 * Math.sin(x * 21); p[I.ly] += 0.6 * Math.cos(x * 17); p[I.kR] += 0.5 * Math.sin(x * 16); p[I.kL] -= 0.5 * Math.sin(x * 16); if (this.hand === 'L') mirror(p); beat = 0.7; } this.soft = 0.24; break;
      case 'open': { const spot = this.spot(v), side = d.chance?.side ?? 1; if (this.once(x, 0.18)) { this.land(side * 3.6, -7.5, 0.5); this.rig.jolt.y.kick(-3); } p.set(spot === 'back' ? TURNED : PERCH); if (side < 0) mirror(p); this.dizzy(p, x); w.open = spot; w.openK = ease(x / 0.14); beat = 0; this.soft = 0.34; break; }
      case 'hurt': p.set(SMACK); if (this.lastSide < 0) { mirror(p); p[I.X] += 0.4; } toward(p, SOAR, ease((x - 0.4) / 0.9)); p[I.X] -= 0.8 * bump((x - 0.3) / 1.0); p[I.Y] += 0.5 * bump((x - 0.3) / 1.0); p[I.roll] += 0.3 * Math.sin(x * 8) * Math.exp(-x * 2.5); beat = ease(x / 0.5); this.soft = 0.16; break;
      case 'fall': { const k = clamp01(x / FALL); p.set(SMACK); p[I.X] = 3.6 - 14 * ease(k / 0.55); p[I.Y] = 1.8 + 2.6 * bump(k * 1.8) - 40 * Math.max(0, k - 0.4) ** 1.7; p[I.Z] = -13 - 4 * k; p[I.yaw] = -0.5 + 7.5 * k * k; p[I.roll] = 0.6 + 0.9 * k; p[I.pitch] = 0.5 * k; const c = Math.sin(x * 15); p[I.uR] += 0.35 * c; p[I.uL] -= 0.35 * c; beat = 0; this.soft = 0.2; break; }
      case 'recover': p.set(SOAR); if (a?.answered === 'none' || this.laughs) { toward(p, SMIRK, bump(x / 1.4)); p[I.hy] += 0.16 * Math.abs(Math.sin(x * 11)) * bump(x / 1.4); } this.live(p, 0.8); this.soft = 0.5; break;
      default: p.set(SOAR); this.live(p, 0.9); beat += this.wait(v, p); if (v.hero.act === 'run') { p[I.Z] -= 1.8; p[I.Y] += 1.3; p[I.X] -= 0.6; p[I.roll] += 0.22; p[I.yaw] -= 0.3; beat = 1.25; } this.soft = 0.6;
    }
    if (d.act !== 'open' && d.act !== 'fall') { p[I.X] += 0.35 * Math.sin(this.t * 0.9); p[I.Z] += 0.5 * Math.sin(this.t * 0.63 + 1); p[I.roll] += 0.06 * Math.sin(this.t * 0.9 + 1.4); } this.beat(p, beat); return r;
  }
  private lately = '';
  private strike1(v: DuelView, a: AttackView, p: Pose) {
    const w = this.want, r = this.told, left = a.left, s = -left, g = -togo(a); this.lately = a.kind; this.soft = 0.55;
    if (a.kind === 'claw') {
      const o: Side = a.from > 0 ? 'R' : 'L', hit = a.answered === 'strike'; play(T.rake, s, p); if (hit) { p.set(RECOIL); toward(p, SOAR, ease((this.t - this.keyAt - 0.5) / 0.7)); } this.hand = o; w.edge[o] = left > -0.1 ? ease((s + 1.2) / 0.5) : 0; if (a.from < 0) mirror(p); if (hit) this.soft = 0.22; else { this.sweep(v, a, o, a.from); if (left < 0.42 && left > -0.35) r.tip = ease((0.42 - left) / 0.16); } return 1 - 0.8 * bump((s + 0.75) / 1.1);
    }
    if (a.kind === 'coal') { play(T.drop, g, p); const k = ease((g + 0.7) / 0.5) * (1 - ease((g - 0.35) / 0.8)); p[I.X] += (a.lane * 1.8 - 0.6) * k; this.hand = 'R'; this.holds = a.stage === 'warn' && g > -1.05; return 1 - 0.4 * bump((g + 0.3) / 0.6); }
    if (a.kind === 'wave') { play(T.pour, g, p); this.pour(p, g, 1.2); return 0.8; }
    if (a.kind === 'sun') { play(T.spit, g, p); return 1; }
    p.set(SOAR); return 1;
  }
  /** The mouth goes over the floor from one side to the other. */
  private pour(p: Pose, g: number, far: number) { const k = ease((g + 0.45) / 0.2) * (1 - ease((g - 0.3) / 0.6)), c = Math.cos(clamp01((g + 0.35) / 0.7) * Math.PI); if (k > 0) { this.want.look.lerp(B.set(0.5 - 2.6 * c, 0.3, -1.5), k); p[I.hx] += far * (0.4 - 0.8 * c) * k; } }

  // ───────────────────────── 3: the crown
  private crown(v: DuelView, p: Pose) {
    const d = v.dragon, w = this.want, a = d.attack, r = this.told, x = d.since; r.tip = r.tail = 0; w.floor = -30;
    switch (d.act) {
      case 'arrive': { play(T.climb, x, p); if (this.once(x, 1.0)) { this.land(HOME[2].x + 3.2, -8.8, 0.8); this.rig.jolt.y.kick(-5); } if (this.once(x, 1.22)) { this.land(HOME[2].x - 3.2, -8.6, 0.8); this.rig.jolt.y.kick(-4); } p[I.br] += 0.16 * bump((x - 0.95) / 0.4) - 0.12 * bump((x - 1.2) / 0.4); if (x < 1.0) { const k = x; p[I.Y] = lerp(-12, -4, 1 - (1 - k) ** 2); p[I.lx] -= 1; p[I.ly] += 2.6 * k; p[I.ry] += 3.4 * k; this.beat(p, 1, 10); } if (x > 2.5 && x < 3) { p[I.jaw] += 0.05 * Math.sin(this.t * 43); p[I.hr] += 0.05 * Math.sin(this.t * 51); } this.soft = 0.2; break; }
      case 'attack': if (a) this.strike2(v, a, p); break;
      case 'open': p.set(SPENT); this.dizzy(p, x); p[I.sun] += 0.6 * Math.sin(x * 11); p[I.swell] += 0.06 * Math.sin(x * 11); this.soft = 0.3; break;
      case 'thrown': p.set(SPENT); this.soft = 0.3; break;
      case 'hurt': p.set(SEARED); toward(p, CLING, ease((x - 0.5) / 0.8)); this.soft = 0.14; break;
      case 'fall': { p.set(SEARED); const k = ease((x - 0.5) / 1.1); toward(p, TIRED, k); p[I.by] -= 0.3 * bump((x - 1.45) / 0.35); if (this.once(x, 1.5)) { this.land(HOME[2].x - 1, -8.2, 1); this.rig.jolt.y.kick(-6); } const c = bump((x - 0.2) / 1.2); p[I.hx] += 1.2 * Math.sin(x * 7) * c; p[I.br] += 0.2 * Math.sin(x * 6) * c; this.soft = 0.2; break; }
      case 'tired': { p.set(TIRED); const b = Math.sin(this.t * 1.5); p[I.by] += 0.08 * b; p[I.swell] += 0.05 * b; p[I.hy] += 0.08 * Math.sin(this.t * 1.5 - 0.8); p[I.lid] += 0.25 * Math.max(0, Math.sin(this.t * 0.9)) ** 6; w.look.set(1.6, 1.3, 6); const l = ease(v.great?.lift ?? 0), away = ease(0.5 + 1.6 * Math.sin(this.t * 0.8)) * (1 - l); p[I.gy] += 0.34 * away; p[I.gx] += 0.22 * away; p[I.hw] += 0.12 * away; p[I.hp] += 0.1 * away; p[I.hy] += 0.55 * l; p[I.hp] -= 0.16 * l; p[I.lid] -= 0.3 * l; p[I.browY] += 0.1 * l; p[I.gx] -= 0.2 * l; p[I.gy] -= 0.3 * l; this.soft = 0.6; break; }
      case 'friend': { p.set(FRIEND); this.live(p, 0.8); const k = ease((x - 2.9) / 1.0), n = bump((x - 1.4) / 1.0); p[I.hp] += 0.26 * n * Math.abs(Math.sin((x - 1.4) * 7)); w.look.lerp(B.set(-15, 9.5, -14), 0.9 * k); p[I.hy] += 0.4 * k; p[I.jaw] += 0.15 * k; this.soft = 0.7; break; }
      case 'recover': p.set(CLING); if (a?.answered === 'none' || this.laughs) { toward(p, GLOAT, bump(x / 1.3)); p[I.hy] += 0.16 * Math.abs(Math.sin(x * 11)) * bump(x / 1.3); } this.live(p, 1); this.soft = 0.4; break;
      default: p.set(CLING); this.live(p, 1); this.wait(v, p); this.soft = 0.5;
    }
    this.home(p, 2); return r;
  }
  private strike2(v: DuelView, a: AttackView, p: Pose) {
    const r = this.told, s = -a.left, g = -togo(a); this.soft = 0.45;
    if (a.kind === 'breath') {
      play(T.rim, s, p); const burn = a.stage === 'now', pull = bump((s + 1.5) / 1.3); p[I.swell] += 0.02 * Math.sin(this.t * 31) * pull; p[I.hr] += 0.03 * Math.sin(this.t * 37) * pull;
      if (burn) { p[I.hx] += 0.05 * Math.sin(this.t * 61); p[I.hy] += 0.05 * Math.sin(this.t * 53); p[I.by] += 0.03 * Math.sin(this.t * 47); p[I.uR] += 0.06 * Math.sin(this.t * 29); p[I.uL] += 0.06 * Math.sin(this.t * 29 + 1); p[I.Z] += 0.2 * ease(a.k); } if (a.stage === 'over') toward(p, SPENT, ease(a.since / 0.5));
    } else if (a.kind === 'wave') { play(T.low, g, p); this.pour(p, g, 1.3); }
    else if (a.kind === 'tail') { play(T.swing, s, p); if (a.from < 0) mirror(p); this.lash(v, a, a.from); r.tail = a.left > -0.42 ? ease((s + 1.35) / 0.4) : 0; } else { p.set(CLING); this.live(p, 1); }
  }

  private readonly down: { x: number; z: number; k: number }[] = Array.from({ length: 6 }, () => ({ x: 0, z: 0, k: 0 })); private downs = 0;
  /** Something heavy came down on the floor in this picture. */
  private land(x: number, z: number, k: number) { if (this.downs < this.down.length) { const o = this.down[this.downs++]; o.x = x; o.z = z; o.k = k; } }
  /** Tells what came down since the last picture. */
  thuds(f: (x: number, z: number, k: number) => void) { for (let i = 0; i < this.downs; i++) f(this.down[i].x, this.down[i].z, this.down[i].k); this.downs = 0; }
  private last1 = 0; private last2 = 0;
  private once2(x: number, at: number) { const y = this.last2; this.last2 = x; return y < at && x >= at && x - y < 0.3; }
  /** True once, when the clock of this act passes `at`. */
  private once(x: number, at: number) { return this.last1 < at && x >= at && x - this.last1 < 0.5; }

  onEvent(e: DuelEvent, v: DuelView) {
    switch (e.type) {
      case 'parry': { const o: Side = e.from > 0 ? 'R' : 'L', k = e.perfect ? 1.25 : 1; this.fly[o].set(e.from * 24 * k, 17 * k, -9); this.rig.flap(3); this.rig.jolt.roll.kick(-e.from * 7); this.rig.jolt.z.kick(-5); break; }
      case 'counter': this.rig.flap(6); this.laughs = false; this.mood = -1; if (e.plate < SPOTS.length && e.what !== 'throw') this.off1(e.plate); break;
      case 'hurt': this.laughs = true; this.mood = 1; break; case 'warn': this.laughs = false; this.mood = 0; break;
    } void v;
  }
  /** This plate is gone from now on; its pieces are somebody else's business (view/fx.ts). */
  private off1(i: number) { this.rig.plates[SPOTS[i]].gone = true; }
}
const A = new Vector3(), B = new Vector3();
/** Seconds until the warning is over (afterwards < 0), whatever the tempo. */
const togo = (a: AttackView) => a.stage === 'warn' ? (a.k > 0.002 ? a.since / a.k - a.since : Math.max(0.5, a.left - 1)) : a.stage === 'come' ? -a.since : Math.min(-0.2, a.left - 1);
export async function makeDragon() { return new Dragon(await makeRig()); }
