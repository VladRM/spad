/**
 * The acting of the Sun Dragon whom one fights walking round him. Every act of the rules writes one whole pose from its own clock, ./dragon-rig.ts turns it into a body.
 * When the act changes, what is left of the pose AND of its speed runs out like a damped spring (`off`, `vel`): blows carry on, nothing jumps. Blows of the hero come on top of every pose (struck()).
 * Attacks run on a clock `s`: -1 .. 0 the warning, whatever its length (the last SNAP seconds of it are always -0.2 .. 0, so the release is equally violent in a short one), from 0 on seconds since the strike.
 * Poses are for his right side (+x); for the other one they are mirrored.
 */
import { Vector3 } from 'three';
import { bump, clamp01, damp, ease, lerp } from '../../comun/load.ts';
import type { AttackId, BossAttack, DragonRig, SolarEvent, SolarView, Spot } from '../types.ts';
import { def, I, makeRig, mirror, N, SIDES, SIGN, type Key, type Pose, type Rig, type Side, type Want } from './dragon-rig.ts';

// ───────────────────────── key poses
/** A big cat ready to leap: chest low, weight on both claws, neck in an S, head over the claws, wings half open. */
const STAND = def(null, { by: -0.12, bp: 0.6, cp: 0.12, hy: 0.55, hz: 1.75, look: 1, nx: 0.5, ny: 0.8, nz: -0.6, jaw: 0.16, lid: 0.36, low: 0.14, brow: 0.26, rx: 2.15, ry: 1.1, rz: 1.9, rk: 0.05, rw: 0.18, lx: -2.15, ly: 1.1, lz: 1.9, lk: 0.05, lw: -0.18,
  uR: 0.85, fR: 0.5, oR: 0.86, sR: -0.25, pR: -0.12, uL: 0.85, fL: 0.5, oL: 0.86, sL: -0.25, pL: -0.12, Ax: 0.2, Ay: 1.0, Az: -3.0, Bx: 2.4, By: 0.3, Bz: -4.8, Cx: -0.6, Cy: 2.0, Cz: -6.4, wag: 1, sun: 0.4, mouth: 0.3 });
const ROAR = def(STAND, { Z: -0.3, by: 0.0, bp: 0.25, cp: -0.2, hy: 0.6, hz: 2.0, hp: -0.34, look: 0.8, jaw: 1.1, lid: 0.25, brow: 0.42, rx: 2.9, ry: 3.2, rz: 1.7, rp: -0.6, rk: -0.6, lx: -2.9, ly: 3.2, lz: 1.7, lp: -0.6, lk: -0.6, uR: 1.05, fR: 0.85, oR: 1, sR: 0, uL: 1.05, fL: 0.85, oL: 1, sL: 0, Cy: 4, sun: 1.2, mouth: 1.4, swell: 0.07 });
const THUD = def(STAND, { by: -0.75, bp: 0.75, cp: 0.35, hy: 0.45, hz: 1.9, hp: 0.1, rx: 2.8, rz: 2.4, lx: -2.8, lz: 2.4, rk: -0.4, lk: -0.4, uR: 1.4, fR: 1.3, oR: 1, sR: 0.1, uL: 1.4, fL: 1.3, oL: 1, sL: 0.1, jaw: 0.35, brow: 0.42, Cy: 4 });
// the claw comes down
const COCK = def(STAND, { X: -0.35, Z: -0.5, by: 0.15, bp: 0.25, cp: -0.05, cw: 0.55, cr: -0.3, br: -0.12, hx: -0.9, hy: 0.35, hz: 1.9, hr: -0.24, nx: -1.0, jaw: 0.4, brow: 0.42, lid: 0.44, low: 0.24, rx: 3.0, ry: 4.6, rz: 0.9, rp: -0.75, rr: -0.35, rk: -0.5, lx: -1.9, lz: 2.4, uR: 1.2, fR: 1.0, oR: 1, sR: -0.4, uL: 0.95, fL: 0.7, oL: 1, sL: 0, Bx: -3, Cx: -4.4, Cy: 3, mouth: 0.6, sun: 0.7 });
const CREAK = def(COCK, { X: -0.45, Z: -1.0, by: 0.25, bp: 0.1, cw: 0.72, cr: -0.4, rx: 2.8, ry: 5.2, rz: -0.1, rp: -1.0, rk: -0.65, hy: 0.1, hz: 1.6, jaw: 0.5, uR: 1.35, fR: 1.2 });
const SLAM = def(STAND, { Z: 2.2, by: -0.55, bp: 0.95, cp: 0.3, cw: -0.42, cr: 0.2, hx: -0.9, hy: 0.35, hz: 1.7, hr: 0.2, nx: 1.2, jaw: 0.95, brow: 0.42, rx: 0.4, ry: 1.0, rz: 4, rp: 0.25, rk: 0.3, lx: -2.5, lz: 1.4, uR: 0.35, fR: -0.1, oR: 1, sR: -0.2, uL: 0.45, fL: 0, oL: 1, sL: -0.2, mouth: 1, sun: 0.8, Cy: 5, By: 2.4 });
const GRAB = def(SLAM, { Z: 1.5, by: -0.4, bp: 0.8, cp: 0.2, cw: -0.3, cr: 0.1, hx: -0.9, hy: 0.0, hz: 1.9, hr: -0.2, jaw: 0.3, lid: 0.42, uR: 0.8, fR: 0.4, uL: 0.8, fL: 0.4, look: 0.55, hw: 0.3, By: 0.3, Cy: 1.6 });
const HEAVE = def(GRAB, { Z: 0.6, by: 0.0, bp: 0.35, cp: -0.1, cw: -0.4, cr: -0.2, hx: -1.2, hy: 0.7, hz: 1.3, hp: -0.2, hr: -0.4, jaw: 0.6, brow: 0.42, uR: 1.25, fR: 1.0, uL: 1.25, fL: 1.0 });
// the quick swipe
const HOOK = def(STAND, { X: -0.2, Z: -0.2, by: -0.05, bp: 0.42, cw: 0.7, cr: -0.2, hx: -0.8, hy: 0.0, hz: 1.7, hr: -0.25, jaw: 0.4, brow: 0.42, lid: 0.42, rx: 3.9, ry: 2.6, rz: 0.4, rp: -0.35, rw: 0.6, rr: -0.8, rk: -0.5, lx: -1.8, lz: 2.3, uR: 1.15, fR: 0.9, sR: -0.5 });
const HOOKED = def(HOOK, { X: -0.5, Z: -0.8, by: 0.05, bp: 0.3, cw: 0.9, cr: -0.3, hx: -1.0, hz: 1.4, rx: 4.0, ry: 3.5, rz: -0.5, rp: -0.6, rk: -0.7, jaw: 0.6, uR: 1.35, fR: 1.15 });
const SWIPE = def(STAND, { X: 0.3, Z: 0.5, by: -0.25, bp: 0.7, cw: -0.7, cr: 0.25, hx: 0.7, hy: 0.5, hz: 1.9, hr: 0.25, jaw: 0.9, brow: 0.42, rx: -1.4, ry: 1.7, rz: 3.4, rw: -0.9, rr: -1.2, rk: 0.3, lx: -2.6, lz: 1.6, uR: 0.6, fR: 0.1, sR: 0.3 });
const FLUNG = def(STAND, { X: -0.6, Z: -1.1, by: 0.2, bp: 0.0, cp: -0.25, cw: 0.8, cr: -0.45, br: -0.16, look: 0.6, hx: -0.8, hy: 0.7, hz: 1.0, hp: -0.3, hr: -0.5, nx: -1.6, jaw: 0.85, lid: 0, low: 0, brow: -0.3, browY: 0.12, rx: 4.2, ry: 5.0, rz: -1.0, rp: -1.2, rr: -0.5, rk: -0.7, lx: -3.0, lz: 1.6, uR: 1.4, fR: 1.3, sR: -0.5, uL: 1.1, fL: 0.9, mouth: 0.2 });
// the tail
const COIL = def(STAND, { by: -0.4, bp: 0.72, cp: 0.1, cw: 0.35, cr: 0.12, hx: 0.5, hy: 0.0, hz: 1.9, hr: 0.2, jaw: 0.3, brow: 0.42, lid: 0.44, low: 0.24, uR: 1.1, fR: 0.9, uL: 1.1, fL: 0.9 });
const COILED = def(COIL, { X: 0.5, by: -0.6, bp: 0.8, cw: 0.6, hx: 1.0, hy: 0.15, hz: 1.5, uR: 1.3, fR: 1.1, uL: 1.3, fL: 1.1, jaw: 0.5 });
const WHIRL = def(STAND, { Y: 0.15, by: -0.1, bp: 0.5, cp: 0.05, cr: 0.25, br: 0.2, look: 0.25, hx: -0.7, hy: 0.6, hz: 1.7, hr: 0.3, jaw: 0.8, brow: 0.42, rx: 2.4, ry: 2.6, rz: 1.9, rk: 0.3, lx: -2.4, ly: 2.6, lz: 1.9, lk: 0.3, uR: 0.5, fR: 0.2, oR: 0.9, sR: -0.5, uL: 0.5, fL: 0.2, oL: 0.9, sL: -0.5 });
// the wave
const REAR = def(STAND, { Z: -0.3, by: 0.3, bp: -0.02, cp: -0.22, hy: 0.35, hz: 1.9, hp: 0.1, look: 0.9, nz: -0.9, jaw: 0.75, brow: 0.42, rx: 3.0, ry: 4.3, rz: 1.8, rp: -0.35, rk: -0.5, lx: -3.0, ly: 4.3, lz: 1.8, lp: -0.35, lk: -0.5, tR: 0.2, tL: 0.2, uR: 0.6, fR: 0.45, oR: 1, sR: 0, uL: 0.6, fL: 0.45, oL: 1, sL: 0, By: -0.2, Bz: -4.4, Cy: 1, sun: 1.3, mouth: 1.1, swell: 0.06 });
const LOOM = def(REAR, { Z: -1.1, by: 0.7, bp: -0.38, hy: 0.15, rx: 3.3, lx: -3.3, ry: 5.6, ly: 5.6, rz: 1.0, lz: 1.0, rp: -0.6, lp: -0.6, uR: 0.95, fR: 0.85, uL: 0.95, fL: 0.85, jaw: 1.0 });
const CRASH = def(THUD, { Z: 0.9, by: -0.85, bp: 0.98, cp: 0.4, rz: 2.6, lz: 2.6, rx: 2.5, lx: -2.5, hy: 0.3, hz: 1.6, hp: -0.15, jaw: 0.95, uR: 0.2, fR: -0.2, uL: 0.2, fL: -0.2, By: 3, Cy: 6 });
// fire
const SIP = def(STAND, { Z: -0.3, by: 0.05, bp: 0.4, cp: -0.05, hy: 0.75, hz: 1.4, hp: -0.1, jaw: 0.5, brow: 0.42, lid: 0.42, sun: 1.2, mouth: 1.3, swell: 0.06, uR: 1.0, fR: 0.8, uL: 1.0, fL: 0.8 });
const SPIT = def(STAND, { Z: -0.3, by: -0.2, bp: 0.55, hy: 0.3, hz: 2.2, hp: -0.12, jaw: 1.0, brow: 0.42, mouth: 1.8, uR: 0.7, fR: 0.3, uL: 0.7, fL: 0.3 });
const INHALE = def(STAND, { Z: -0.8, by: 0.12, bp: 0.15, cp: -0.3, hy: 0.85, hz: 0.9, hp: -0.18, nz: -1.4, ny: 0.5, jaw: 0.75, brow: 0.42, lid: 0.4, low: 0.2, rx: 2.5, rz: 1.5, lx: -2.5, lz: 1.5, uR: 1.2, fR: 1.1, oR: 1, sR: 0, uL: 1.2, fL: 1.1, oL: 1, sL: 0, sun: 1.8, mouth: 1.6, swell: 0.16 });
const HOLD = def(INHALE, { Z: -1.2, by: 0.2, bp: 0.04, hy: 0.9, hz: 0.45, jaw: 0.3, uR: 1.35, fR: 1.25, uL: 1.35, fL: 1.25, sun: 2.2, swell: 0.24 });
const POUR = def(STAND, { Z: -0.9, by: -0.35, bp: 0.42, cp: 0.05, hy: -0.1, hz: 1.7, hp: -0.06, nx: 0, ny: 1.1, nz: 0, jaw: 1.05, brow: 0.42, lid: 0.3, rx: 2.9, rz: 2.5, lx: -2.9, lz: 2.5, rk: 0.5, lk: 0.5, tR: -0.3, tL: -0.3, uR: 0.75, fR: 0.35, oR: 1, sR: -0.35, uL: 0.75, fL: 0.35, oL: 1, sL: -0.35, sun: 1.2, mouth: 2.2, swell: -0.03, By: 1.4, Cy: 3.6 });
/** On his hind legs, leaning back, arms wide out of the way of his own fire, the neck hanging down before him. */
const LOW = def(POUR, { Z: -1.5, by: 0.05, bp: 0.12, cp: 0.1, hy: -1.35, hz: 1.6, hp: 0, jaw: 0.5, rx: 3.7, ry: 3.2, rz: 0.9, rp: -0.4, rk: -0.5, lx: -3.7, ly: 3.2, lz: 0.9, lp: -0.4, lk: -0.5, tR: 0.5, tL: 0.5, uR: 0.85, fR: 0.6, uL: 0.85, fL: 0.6 });
const REAP = def(LOW, { Z: -1.8, bp: 0.02, jaw: 1.05, rk: -0.7, lk: -0.7 });
// in the air
const FLY = def(STAND, { by: 0, bp: 0.8, cp: 0, hy: 0.4, hz: 2.0, look: 1, ny: 1.2, jaw: 0.25, brow: 0.32, rx: 2.2, ry: 0.9, rz: 2.4, rp: 0.5, rk: 0.2, lx: -2.2, ly: 0.9, lz: 2.4, lp: 0.5, lk: 0.2, uR: 0.7, fR: 0.45, oR: 1, sR: 0, pR: 0.05, uL: 0.7, fL: 0.45, oL: 1, sL: 0, pL: 0.05, tR: -0.7, tL: -0.6, kR: 0.6, kL: 0.6, Ay: 0.6, By: -0.6, Bz: -5, Bx: 1.4, Cy: 0.6, Cz: -7.4, wag: 1.8, sun: 0.7 });
const POISE = def(FLY, { Y: -0.8, Z: -0.5, pitch: -0.4, bp: 0.5, hy: 0.7, hz: 1.7, jaw: 0.6, rx: 2.9, ry: 3.6, rz: 1.0, rp: -0.6, rk: -0.5, lx: -2.9, ly: 3.6, lz: 1.0, lp: -0.6, lk: -0.5, uR: 1.35, fR: 1.2, oR: 0.9, uL: 1.35, fL: 1.2, oL: 0.9, tR: 0.3, tL: 0.3, sun: 1.2, mouth: 1.2 });
const DIVE = def(FLY, { Y: 0.2, pitch: 0.5, bp: 1.05, cp: 0.05, hy: 0.0, hz: 2.4, jaw: 0.95, brow: 0.42, rx: 1.5, ry: 1.7, rz: 5.0, rp: 0.0, rk: -0.3, lx: -1.5, ly: 1.7, lz: 5.0, lp: 0.0, lk: -0.3, uR: 0.35, fR: 0.1, oR: 0.8, sR: -0.95, uL: 0.35, fL: 0.1, oL: 0.8, sL: -0.95, tR: -1.0, tL: -0.9, Ay: 1.2, By: 1.4, Bx: 0.4, Cx: -0.3, Cy: 1.8, Cz: -8, sun: 1.4, mouth: 1.8 });
const SKID = def(DIVE, { Y: 0.35, pitch: 0.0, ry: 1.2, ly: 1.2, uR: 0.6, fR: 0.35, sR: -0.8, uL: 0.6, fL: 0.35, sL: -0.8, hy: 0.4 });
const SPLAT = def(STAND, { Z: 0.7, Y: 0.2, pitch: -0.2, by: 0.2, bp: -0.1, cp: -0.35, look: 0.3, hy: 0.9, hz: 0.5, hp: -0.5, hr: 0.4, jaw: 1.0, lid: 0, low: 0, brow: -0.36, browY: 0.16, rx: 3.6, ry: 4.4, rz: 2.0, rp: -1, rk: -0.7, lx: -3.6, ly: 4.0, lz: 2.0, lp: -1, lk: -0.7, uR: 1.2, fR: 1.1, oR: 1, sR: 0.8, uL: 1.2, fL: 1.1, oL: 1, sL: 0.8, By: 3, Cy: 6, Cz: -3, Bz: -4 });
const HOVER = def(FLY, { Y: -2.9, bp: 0.45, cp: -0.05, hy: -0.5, hz: 2.0, rx: 2.4, ry: 1.4, rz: 1.8, lx: -2.4, ly: 1.4, lz: 1.8, tR: 0.2, tL: 0.0, Az: -2.4, By: -1.6, Bz: -3.6, Cy: -1.6, Cz: -5.4 });
const SKYWARD = def(HOVER, { cp: -0.35, hy: 0.9, hz: 1.1, hp: -1.2, look: 0.7, jaw: 1.05, brow: 0.42, mouth: 2, rx: 3, ry: 2.4, rk: -0.6, lx: -3, ly: 2.4, lk: -0.6 });
const DROP = def(HOVER, { Y: 0, by: 0.1, uR: 1.35, fR: 1.2, uL: 1.35, fL: 1.2, ry: 0.4, ly: 0.4, tR: 0.4, tL: 0.4, jaw: 0.4 });
// helpless
const PANT = def(STAND, { by: -0.5, bp: 0.72, cp: 0.25, look: 0.55, hx: 0.8, hy: -0.4, hz: 1.3, hp: -0.02, hr: 0.18, nx: 0.8, ny: 1.0, nz: 0, jaw: 0.55, lid: 0.55, low: 0.1, brow: -0.2, browY: 0.03, rx: 2.7, lx: -2.7, rz: 2.1, lz: 2.1, uR: 0.45, fR: 0.1, oR: 0.7, uL: 0.45, fL: 0.1, oL: 0.7, By: 0.2, Cy: 0.4, sun: 0.15, mouth: 0.15 });
/** Sits on his tail, chest out, head goes round. */
const DIZZY = def(STAND, { by: -0.62, bp: 0.2, cp: 0.0, look: 0.25, hx: 0.3, hy: 0.45, hz: 1.5, hp: 0.05, nx: 1.0, jaw: 0.45, lid: 0.25, low: 0.1, brow: -0.32, browY: 0.12, rx: 2.7, rz: 1.9, lx: -2.7, lz: 1.9, rk: -0.3, lk: -0.3, tR: 0.7, tL: 0.7, uR: 0.35, fR: 0.1, oR: 0.75, uL: 0.35, fL: 0.1, oL: 0.75, Ay: 0.4, By: 0.1, Cy: 0.6, sun: 0.2, mouth: 0.15 });
const HOWL = def(STAND, { by: 0.3, bp: -0.05, cp: -0.35, look: 0.2, hx: -0.5, hy: 1.5, hz: 0.7, hp: -0.7, hr: -0.35, nx: -1.4, jaw: 1.15, lid: 0.7, low: 0.3, brow: -0.3, browY: 0.12, rx: 3.0, ry: 4.2, rz: 1.4, rp: -0.9, rk: -0.7, lx: -2.6, lz: 1.6, uR: 1.4, fR: 1.3, uL: 1.3, fL: 1.2, oL: 1, Cy: 6, sun: 1.2, mouth: 1.2 });
const REEL = def(PANT, { X: -0.9, by: -0.45, br: 0.22, cr: 0.22, hx: -1.0, hy: -0.3, hz: 1.7, hr: 0.45, jaw: 0.5, lid: 0.35, look: 0.35, hw: 0.4 });
const KNEEL = def(DIZZY, { by: -0.78, bp: 0.16, cp: -0.06, look: 0.7, hx: 0.9, hy: 0.0, hz: 1.7, hr: 0.35, hp: 0.1, nx: 1.4, jaw: 0.3, lid: 0.6, brow: -0.26, rx: 3.3, rz: 1.5, lx: -3.3, lz: 1.5, tR: 0.3, tL: 0.3, sun: 0.4 });
const FALLEN = def(PANT, { by: -0.95, bp: 0.95, cp: 0.4, look: 0.35, hx: 0.7, hy: -2.2, hz: 2.3, hp: 0.0, hr: 0.4, jaw: 0.15, lid: 1.15, low: 0.3, brow: -0.1, rx: 3.2, lx: -3.0, rz: 2.4, lz: 2.6, tR: -0.5, tL: -0.4, By: 0, Cy: 0 });
const FRIEND = def(STAND, { by: -0.55, bp: 0.5, cp: 0.02, look: 0.95, hx: 0.5, hy: -0.35, hz: 2.2, hr: 0.28, nx: 1.0, jaw: 0.36, lid: 0.05, low: 0.42, brow: -0.18, browY: 0.12, rx: 2.4, lx: -2.4, uR: 0.6, fR: 0.3, uL: 0.6, fL: 0.3, sun: 0.9, mouth: 0.3, wag: 2.4 });
const LAUGH = def(STAND, { by: 0.08, bp: 0.35, cp: -0.12, hx: -0.5, hy: 0.8, hz: 1.8, hp: -0.25, jaw: 0.5, lid: 0.1, low: 0.8, brow: -0.1, browY: 0.1, uR: 1.05, fR: 0.85, uL: 1.05, fL: 0.85 });

type Way = 'o' | 'i' | 's' | 'b';
type Track = [number, Pose, Way?][];
const WAY: Record<Way, (k: number) => number> = { o: (k) => 1 - (1 - k) ** 3, i: (k) => k * k * k, s: ease, b: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 };
/** Key poses on a clock. */
function play(track: Track, t: number, out: Pose) {
  let i = 0; while (i < track.length - 1 && t >= track[i + 1][0]) i++; const a = track[i], b = track[i + 1]; if (!b || t <= a[0]) { out.set(a[1]); return; }
  const k = WAY[b[2] ?? 's']((t - a[0]) / (b[0] - a[0])); for (let j = 0; j < N; j++) out[j] = a[1][j] + (b[1][j] - a[1][j]) * k;
}
const toward = (p: Pose, q: Pose, k: number) => { if (k > 0) for (let i = 0; i < N; i++) p[i] += (q[i] - p[i]) * k; };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

const T = {
  stab: [[-1, STAND], [-0.6, COCK, 'o'], [-0.2, CREAK, 's'], [0, SLAM, 'i'], [0.2, SLAM], [0.5, GRAB, 's']] as Track,
  claw: [[-1, STAND], [-0.55, HOOK, 'o'], [-0.2, HOOKED, 's'], [0, SWIPE, 'i'], [0.22, SWIPE], [0.6, STAND, 's']] as Track,
  sweep: [[-1, STAND], [-0.6, COIL, 'o'], [-0.12, COILED, 's'], [0.05, WHIRL, 'i'], [0.42, WHIRL], [0.75, STAND, 's']] as Track,
  wave: [[-1, STAND], [-0.8, THUD, 's'], [-0.55, REAR, 'o'], [-0.2, LOOM, 's'], [0, CRASH, 'i'], [0.18, CRASH], [0.7, STAND, 's']] as Track,
  bolt: [[-1, STAND], [-0.2, SIP, 'o'], [0, SPIT, 'i'], [0.12, SPIT], [0.6, STAND, 's']] as Track,
  breath: [[-1, STAND], [-0.55, INHALE, 's'], [-0.24, HOLD, 's'], [0, POUR, 'i'], [1.2, POUR], [1.7, STAND, 's']] as Track,
  scythe: [[-1, STAND], [-0.5, LOW, 'o'], [0, LOW], [0.1, REAP, 's']] as Track,
  intro: [[0.5, THUD], [0.85, THUD], [1.2, ROAR, 'b'], [2.0, ROAR], [2.4, STAND, 's']] as Track,
  broke: [[0, HOWL], [0.75, HOWL], [1.15, REEL, 's'], [1.55, REEL], [1.85, ROAR, 'b'], [2.2, ROAR], [2.6, STAND, 's']] as Track,
};
/** Seconds before the strike in which the release lies; seconds a strike lasts when nobody has seen it begin. */
const SNAP = 0.26, HIT: Record<AttackId, number> = { stab: 0.16, sweep: 0.42, wave: 0.2, bolt: 0.12, charge: 0.7, claw: 0.18, breath: 1.2, scythe: 1, rain: 0.12 };
/** The tail swings from this angle beside his look to the same on the other side (rules: sweepArc), at this height. */
const ARC = 1.9, TAIL = { y: 1.5, far: 8.1 };

class Dragon implements DragonRig {
  readonly root;
  private readonly want: Want = { x: 0, y: 0, z: 0, yaw: 0, tip: { R: new Vector3(), L: new Vector3() }, tipOn: { R: 0, L: 0 }, stand: { hands: { R: true, L: true }, feet: true }, look: new Vector3(), mouth: new Vector3(), mouthOn: 0, tail: { on: 0, turn: () => 0, far: TAIL.far, y: TAIL.y, lift: 0, arch: 0 }, intake: 0, hot: { R: 0, L: 0 }, cell: { R: 1, L: 1 }, call: { R: 0, L: 0 }, torn: { R: false, L: false }, open: 0, core: 0, stiff: 1 };
  private readonly p = new Float64Array(N); private readonly last = new Float64Array(N); private readonly off = new Float64Array(N); private readonly vel = new Float64Array(N); private readonly run = new Float64Array(N);
  private key = ''; private soft = 0.3; private first = true; private t = 0; private dt = 0; private yaw = 0; private bx = 0; private bz = 0;
  /** Angle beside his own look at which he looks; how much he turns after the hero with body and neck. */ private ang = 0; private follow = 1;
  private struckAt = -9; private stage = ''; private tailQ = Math.PI; private tailS = 1; private tailLag = 0; private readonly from = new Vector3(); private readonly aimed = new Vector3(); private held: Side | null = null; /** the claw that struck last */ private grip: Side = 'R'; private readonly fly = { R: new Vector3(), L: new Vector3() };
  private pain = 0; private roarAt = -9; private flungAt = -9; private flung: Side = 'R'; private stumbleAt = -9; private stumbleX = 0; private stumbleZ = 0; private why = ''; private laughs = false; private spitAt = -9; private meteor = -1; private cuts = 0; private part = ''; private lost: Side = 'R'; private calm = 0; private gesture = -1; private hang = { R: 0, L: 0 }; private landed = -9;
  constructor(private readonly rig: Rig) { this.root = rig.root; this.want.tail.turn = (u) => this.yaw + this.tailQ + this.tailLag * this.tailS * (1 - u); }

  reset() {
    this.first = true; this.key = this.stage = this.why = ''; this.rig.reset(); const w = this.want; w.tipOn.R = w.tipOn.L = w.tail.on = w.mouthOn = w.intake = w.hot.R = w.hot.L = w.open = w.core = 0; w.stiff = 1; this.tailQ = Math.PI; this.ang = this.pain = this.calm = this.hang.R = this.hang.L = 0; this.held = null; this.meteor = this.gesture = -1; this.laughs = false;
    this.roarAt = this.flungAt = this.stumbleAt = this.spitAt = this.struckAt = this.landed = -9;
  }
  point(what: Spot, o: Vector3) {
    const r = this.rig; switch (what) { case 'core': return r.chest(o); case 'batteryL': return r.battery('L', o); case 'batteryR': return r.battery('R', o); case 'tail': return r.tailRoot(o); case 'stinger': return r.stinger(o); case 'mouth': return r.mouth(o); case 'head': return r.head(o); case 'clawL': return r.claw('L', o); case 'clawR': return r.claw('R', o); case 'wingL': return r.wing('L', o); case 'wingR': return r.wing('R', o); }
  }
  aim(o: Vector3) { return this.rig.aim(o); }

  update(v: SolarView, t: number, dt: number) {
    const b = v.boss, a = b.attack, w = this.want, p = this.p, h = v.hero; this.t = t; this.dt = dt; this.yaw = b.yaw; if (this.first) { this.bx = b.x; this.bz = b.z; }
    // The third blow of a series moves him in one step of the rules: the picture takes a moment for it.
    const mx = b.x - this.bx, mz = b.z - this.bz; if (Math.hypot(mx, mz) > 0.1 && b.act !== 'attack') { this.rig.jolt.px.hit(-mx, 0); this.rig.jolt.pz.hit(-mz, 0); } this.bx = b.x; this.bz = b.z;
    const st = a ? `${a.id}${a.nth}${a.stage}` : ''; if (st !== this.stage) { if (a?.stage === 'after' && this.stage.endsWith('warn')) this.cuts++; this.stage = st; if (a?.stage === 'hit') this.struckAt = t - a.k * a.len; else if (a?.stage === 'after' && t - this.struckAt > 3) this.struckAt = t - HIT[a.id] - a.k * a.len; }
    const rel = wrap(h.theta - b.yaw), base = `${b.act}${a ? a.id + a.nth : ''}`; if (b.act !== 'idle') this.calm = 0; else this.calm += dt;
    const stand = w.stand; stand.hands.R = stand.hands.L = stand.feet = b.y < 0.35; w.stiff = damp(w.stiff, 1, 5, dt); this.follow = 1; this.soft = 0.3; let tail = 0, intake = 0, mouth = 0, mouthAt = 3.1, mouthY = 3.5, mouthDir = b.yaw, tipR = 0, tipL = 0, hotR = 0, hotL = 0, beat = 0, wild = 1; this.part = a?.id === 'charge' ? a.stage : ''; const tip = (o: Side, k: number) => { if (o === 'R') tipR = k; else tipL = k; }, hot = (o: Side, k: number) => { if (o === 'R') hotR = k; else hotL = k; };
    this.ang = this.first ? rel : damp(this.ang, Math.max(-2.1, Math.min(2.1, Math.abs(rel) > 2.6 ? 2.1 * Math.sign(this.ang || rel) : rel)), 10, dt); let la = b.yaw + this.ang, lr = Math.max(4, h.r), ly = 2.1;
    const x = b.since, stool = b.act === 'stuck' && this.held;
    if (!stool && b.act !== 'attack') this.held = null;

    switch (b.act) {
      case 'intro': { const z = b.k > 0.02 ? x * 2.4 / Math.max(1.6, x / b.k) : x; beat = this.arrive(z, p); this.part = z < 0.5 ? 'sky' : ''; this.follow = 0.4; this.soft = 0.2; stand.hands.R = stand.hands.L = stand.feet = z > 0.5; if (z > 1.0 && z < 2.2) stand.hands.R = stand.hands.L = false; break; }
      case 'attack': if (a) {
        const s = clock(a, t - this.struckAt), side = a.side, sg = SIGN[side], left = a.stage === 'warn' ? a.left : -(t - this.struckAt);
        switch (a.id) {
          case 'stab': {
            play(T.stab, s, p); const far = Math.hypot(a.x - b.x, a.z - b.z); p[I.Z] += (far - 7.2) * 0.5 * ease((s + 0.2) / 0.2); if (s > -0.6 && s < -0.2) { const j = 0.05 * ease((s + 0.6) / 0.3); p[I.rx] += j * Math.sin(t * 47); p[I.ry] += j * Math.sin(t * 53); } if (sg < 0) mirror(p); hot(side, ease((s + 0.95) / 0.5)); stand.hands[side] = false; this.follow = 0.3;
            if (left < 0.2) { if (this.held !== side) { this.held = this.grip = side; this.rig.claw(side, this.from); } const q = clamp01(1 - left / 0.2), g = q * q, o = w.tip[side]; this.aimed.set(a.x, 0.12, a.z); o.lerpVectors(this.from, this.aimed, g); o.y = lerp(this.from.y, 0.12, q ** 2.6) + 0.8 * bump(q); tip(side, ease(q * 3)); this.fly[side].set(0, 0, 0); } this.soft = 0.32; break;
          }
          case 'claw': {
            play(T.claw, s, p); if (sg < 0) mirror(p); hot(side, ease((s + 0.95) / 0.4)); stand.hands[side] = false; this.follow = 0.5; if (left > 0.09) this.aimed.set(h.x, 0, h.z); const near = Math.hypot(this.aimed.x - b.x, this.aimed.z - b.z); if (near > 5.2) { this.aimed.x = b.x + (this.aimed.x - b.x) * 5.2 / near; this.aimed.z = b.z + (this.aimed.z - b.z) * 5.2 / near; }
            if (left < 0.34 && left > -0.3 && t - this.flungAt > 1.2) { const o = w.tip[side], cx = Math.cos(b.yaw) * sg, cz = -Math.sin(b.yaw) * sg, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); if (left >= 0) { const q = left / 0.34, g = 1 - (1 - q) ** 2; o.set(this.aimed.x + cx * (0.3 + 3.9 * g) - fx * 2.2 * g, 1.15 + 2.0 * g ** 1.6, this.aimed.z + cz * (0.3 + 3.9 * g) - fz * 2.2 * g); } else { const g = 1 - Math.exp(left * 9); o.set(this.aimed.x + cx * (0.3 - 4.2 * g) - fx * 1.2 * g, 1.15 + 0.7 * g * g, this.aimed.z + cz * (0.3 - 4.2 * g) - fz * 1.2 * g); } tip(side, ease((0.34 - left) / 0.12)); this.fly[side].set(-cx * 9, 3, -cz * 9); } this.soft = 0.2; break;
          }
          case 'sweep': {
            play(T.sweep, s, p); if (sg > 0) mirror(p); const lead = 0.55, sec = t - this.struckAt;     // mirrored the other way: the body turns against the side from which the tail comes
            let q: number; if (s < 0) { q = lerp(Math.PI, 2.2, ease((s + 0.95) / 0.45)) + 0.22 * ease((s + 0.5) / 0.3); if (s > -0.2) q = lerp(2.42, ARC, ((s + 0.2) / 0.2) ** 2.5); this.tailLag = -lead * ease((s + 0.2) / 0.2); w.tail.lift = 2.9 * (1 - ease((s + 0.17) / 0.15)) + 0.3 * Math.sin(t * 9) + 0.08 * Math.sin(t * 41) * ease((s + 0.7) / 0.2); }
            else if (a.stage === 'hit') { q = ARC - 2 * ARC * a.k; this.tailLag = -lead; w.tail.lift = 0; } else { const e = 1 - Math.exp(-Math.max(0, sec - HIT.sweep) * 11); q = lerp(-ARC, -Math.PI, e); this.tailLag = -lead * (1 - e); w.tail.lift = 0.8 * e; }
            this.tailS = sg; this.tailQ = q * sg; p[I.yaw] += (q + this.tailLag - Math.PI) * sg; tail = 1; w.tail.arch = 0.15; w.stiff = 1 + 6 * ease((s + 0.5) / 0.3); if (s > -0.12) { stand.hands.R = stand.hands.L = false; this.follow = 0; if (s > 0.02) stand.feet = false; } if (a.stage === 'after') { stand.feet = true; w.stiff = 3; } this.soft = 0.3; break;
          }
          case 'wave': play(T.wave, s, p); this.follow = 0.5; stand.hands.R = stand.hands.L = s < -0.82 || s > -0.03; hotR = hotL = ease((s + 0.7) / 0.4); if (s > -0.5 && s < -0.15) { p[I.jaw] += 0.05 * Math.sin(t * 43); p[I.uR] += 0.06 * Math.sin(t * 27); p[I.uL] += 0.06 * Math.sin(t * 27); } this.soft = 0.28; break;
          case 'bolt': play(T.bolt, s, p); p[I.hx] += 0.5 * (a.nth === 2 ? 1 : -1) * bump(s + 1); p[I.hr] += 0.16 * (a.nth === 2 ? 1 : -1); intake = s < 0 ? ease((s + 0.9) / 0.6) * 0.75 : 0; mouth = (a.nth > 1 && s < 0 ? 1 : ease((s + 0.3) / 0.15)) * (a.nth < 3 ? 1 : 1 - ease((s - 0.15) / 0.25)); mouthAt = lerp(2.7, 3.9, s < 0 ? ease((s + 0.08) / 0.08) : 1 - 0.6 * ease((s - 0.1) / 0.25)); mouthY = 3.4; mouthDir = b.yaw + this.ang; ly = 1.5; this.soft = 0.16; break;
          case 'breath': {
            play(T.breath, s, p); intake = s < 0 ? ease((s + 0.9) / 0.65) : 0; const burn = a.stage === 'hit'; if (s < 0) { p[I.swell] += 0.02 * Math.sin(t * 31) * intake; p[I.hr] += 0.03 * Math.sin(t * 37) * intake; }
            if (burn) { const k = a.blocked ? 1.6 : 1; p[I.hx] += 0.05 * k * Math.sin(t * 61); p[I.hy] += 0.05 * k * Math.sin(t * 53); p[I.by] += 0.03 * Math.sin(t * 47); p[I.uR] += 0.09 * Math.sin(t * 33); p[I.uL] += 0.09 * Math.sin(t * 33 + 1); p[I.fR] += 0.12 * Math.sin(t * 29); p[I.fL] += 0.12 * Math.sin(t * 29 + 1); p[I.Z] -= 0.5 * ease(a.k * 1.4); p[I.cp] -= 0.1 * ease(a.k * 1.4); p[I.jaw] += 0.05 * Math.sin(t * 57); } else if (a.stage === 'after') { toward(p, PANT, ease(a.k)); }
            la = lerp(la, b.yaw + wrap(a.dir - b.yaw), ease((s + 0.4) / 0.2)); lr = 7.2; ly = lerp(2.1, 1.3, ease((s + 0.3) / 0.15)); mouth = s < 0 ? ease((s + 0.24) / 0.1) : a.stage === 'hit' ? 1 : 1 - ease(a.k * 1.6); mouthDir = a.dir; mouthAt = 4.05 - (burn ? 0.25 * ease(a.k * 1.5) : 0); mouthY = 3.45; this.follow = 0.3; this.soft = 0.3; break;
          }
          case 'scythe': {
            const d = wrap(a.dir - b.yaw); play(T.scythe, s, p); const k = ease((s + 0.95) / 0.45) * (a.stage === 'after' ? 1 - 0.6 * ease(a.k) : 1), sd = Math.sin(d), cd = Math.cos(d); p[I.hx] = lerp(p[I.hx], 2.7 * sd, k); p[I.hz] = lerp(p[I.hz], 0.9 + 1.8 * cd, k); p[I.hy] = lerp(p[I.hy], -1.3, k); p[I.cw] += 0.4 * d * k; p[I.bw] += 0.16 * d * k; p[I.br] -= 0.12 * sd * k; p[I.cr] -= 0.12 * sd * k; p[I.nx] = lerp(p[I.nx], 1.5 * sd, k); p[I.ny] = lerp(p[I.ny], -1.9, k); p[I.nz] = lerp(p[I.nz], 0.6, k); p[I.hr] -= 0.16 * sd * k; intake = s < 0 ? ease((s + 0.85) / 0.6) : 0;
            if (a.stage === 'hit') { p[I.hy] += 0.05 * Math.sin(t * 53); p[I.uR] += 0.08 * Math.sin(t * 33) - 0.2 * sd; p[I.uL] += 0.08 * Math.sin(t * 33) + 0.2 * sd; p[I.jaw] = 1.05; p[I.mouth] = 2.2; } else if (a.stage === 'after') p[I.jaw] = lerp(1.0, 0.3, ease(a.k * 2)); la = b.yaw + lerp(this.ang, d, a.stage === 'warn' ? k * ease((s + 0.42) / 0.32) : k); lr = 9; ly = a.stage === 'warn' ? lerp(2.1, 0.2, ease((s + 0.42) / 0.32)) : 0.2; mouth = k; mouthDir = a.dir; mouthAt = 4.2; mouthY = a.stage === 'warn' ? lerp(1.5, 1.1, ease((s + 0.5) / 0.4)) : 1.1 + 0.5 * (a.stage === 'after' ? a.k : 0); stand.hands.R = stand.hands.L = s < -0.9; this.follow = 0; this.soft = 0.22; break;
          }
          case 'charge': {
            this.follow = 0; const sec = t - this.struckAt;
            if (a.stage === 'warn') { const e = a.k * a.len; p.set(FLY); p[I.Y] = -1.5; toward(p, CROUCHED, 1 - ease((e - 0.05) / 0.2)); const fold = ease((0.5 - a.left) / 0.28); beat = (1 - fold) * 1.15; toward(p, POISE, fold); p[I.roll] += 0.35 * sg * bump((e - 0.25) / (a.len - 0.6)); p[I.pitch] -= 0.25 * bump(e / 0.7); hotR = hotL = fold; intake = 0.5 * fold; wild = 1.3; }
            else if (a.stage === 'hit') { p.set(DIVE); toward(p, SKID, 1 - ease((b.y - 0.1) / 2.2)); p[I.pitch] += 0.35 * ease(b.y / 3) * (1 - ease(sec / 0.5)); p[I.roll] += 0.1 * Math.sin(t * 19); p[I.uR] += 0.08 * Math.sin(t * 37); p[I.uL] += 0.08 * Math.sin(t * 37 + 1); p[I.hy] += 0.04 * Math.sin(t * 51); hotR = hotL = 1; } else { p.set(SPLAT); this.why = 'wall'; }
            la = b.yaw + wrap(a.dir - b.yaw); lr = 12; ly = lerp(0.5, 2.0, ease(1 - b.y / 2)); stand.hands.R = stand.hands.L = stand.feet = false; if (a.stage === 'warn' && a.k * a.len < 0.08) stand.feet = true; this.soft = 0.18; break;
          }
          case 'rain': {
            for (const z of v.hazards) if (z.kind === 'meteor' && z.id > this.meteor) { this.meteor = z.id; this.spitAt = t; this.rig.jolt.pitch.hit(0, -2.4); this.rig.jolt.y.hit(0, -4); this.rig.jolt.hy.hit(0, 6); }
            const e = a.k * a.len; p.set(HOVER); if (a.stage === 'warn' && a.nth === 1) toward(p, CROUCHED, 1 - ease((e - 0.05) / 0.2)); beat = 1; const y = t - this.spitAt, up = ease(y / 0.07) * (1 - ease((y - 0.3) / 0.3)); toward(p, SKYWARD, up); intake = b.y > 2 ? ease((y - 0.45) / 0.35) * 0.8 : 0; toward(p, LIFTED, intake); p[I.X] += 0.5 * Math.sin(t * 1.9); p[I.roll] += 0.1 * Math.cos(t * 1.9); this.follow = 0.7; this.soft = 0.3; break;
          }
        }
      } break;
      case 'stuck': {
        const o: Side = this.grip, len = b.k > 0.02 ? x / b.k : 3, left = len - x, free = left < 0.32, y = x % 0.82 / 0.82, pull = y < 0.5 ? ease(y / 0.4) : 1 - ease((y - 0.5) / 0.25); p.set(GRAB); toward(p, HEAVE, free ? 1 : pull * ease(x / 0.4)); p[I.hr] += 0.05 * Math.sin(t * 39) * pull; p[I.jaw] += 0.05 * Math.sin(t * 47) * pull; if (free) { this.part = 'free'; p[I.rx] = 3; p[I.ry] = 3.4; p[I.rz] = 1.6; p[I.rp] = -0.8; } if (o === 'L') mirror(p); stand.hands[o] = false; if (this.held && !free) { tip(o, 1); hot(o, 0.4); } if (free && this.held) { this.held = null; this.fly[o].set(-Math.sin(b.yaw) * 5, 9, -Math.cos(b.yaw) * 5); this.rig.jolt.pitch.hit(0, -2.4); this.rig.jolt.nod.hit(0, -3); } if (pull > 0.9 && this.gesture !== 77) { this.gesture = 77; this.rig.flap(2.4); } else if (pull < 0.5) this.gesture = -1; this.follow = 0.5; this.soft = 0.24; break;
      }
      case 'open': {
        p.set(PANT); if (this.laughs) { toward(p, LAUGH, 1 - ease((x - 1.2) / 0.4)); p[I.hy] += 0.18 * Math.abs(Math.sin(x * 11)) * (1 - ease((x - 1.1) / 0.3)); } const c = Math.sin(t * 7.5); p[I.swell] += 0.035 * c; p[I.by] += 0.05 * c; p[I.jaw] += 0.1 * c; p[I.hy] += 0.09 * Math.sin(t * 7.5 - 0.8); p[I.hr] += 0.08 * Math.sin(t * 1.7); this.rise(p, b.k, x); this.follow = 0.35; this.soft = 0.36; break;
      }
      case 'stunned': {
        p.set(DIZZY); const c = x * 5.6, k = Math.min(1, x * 3); p[I.hx] += 0.75 * Math.sin(c) * k; p[I.hz] += 0.35 * Math.cos(c) * k; p[I.hr] += 0.3 * Math.sin(c + 0.8) * k; p[I.hp] += 0.14 * Math.cos(c) * k; p[I.br] += 0.09 * Math.sin(c - 0.6) * k; p[I.cr] += 0.09 * Math.sin(c - 0.3) * k; p[I.gx] += 0.35 * Math.sin(t * 8); p[I.gy] += 0.35 * Math.cos(t * 8); if (v.phase === 2) { p[I.hy] += 0.35; p[I.cp] -= 0.06; } if (this.why === 'wall') toward(p, SPLAT, 1 - ease((x - 0.12) / 0.3));
        this.rise(p, b.k, x); this.follow = 0.2; this.soft = this.why === 'wall' ? 0.14 : 0.3; break;
      }
      case 'break': {
        const z = b.k > 0.02 ? x * 2.4 / Math.max(1.6, x / b.k) : x; play(T.broke, z, p); if (z < 0.8) { p[I.hx] += 0.4 * Math.sin(z * 21) * (1 - z); p[I.hr] += 0.05 * Math.sin(t * 47); p[I.jaw] += 0.06 * Math.sin(t * 43); } if (this.lost === 'L') mirror(p); const o: Side = this.lost; stand.hands[o] = z > 0.9; if (z > 1.65 && z < 2.45) stand.hands.R = stand.hands.L = false; this.follow = 0.2; this.soft = 0.16; break;
      }
      case 'final': { p.set(KNEEL); toward(p, HOWL, 1 - ease((x - 0.35) / 0.5)); const c = Math.sin(t * 3.1); p[I.swell] += 0.05 * c; p[I.by] += 0.06 * c; p[I.hy] += 0.12 * Math.sin(t * 3.1 - 0.9); p[I.hr] += 0.1 * Math.sin(t * 1.3); p[I.sun] += 0.6; this.follow = 0.3; this.soft = 0.3; if (x < 0.6) stand.hands.R = false; break; }
      case 'defeated': {
        const up = ease((x - 2.3) / 0.9); p.set(SPLAT); p[I.Z] = -0.9; toward(p, FALLEN, x < 0.35 ? 0 : WAY.i(clamp01((x - 0.35) / 0.65))); toward(p, FRIEND, up); if (x > 0.4 && x < 1.1) { p[I.br] += 0.25 * bump((x - 0.4) / 0.7); } p[I.hr] += 0.1 * Math.sin(t * 1.4) * up; p[I.hp] += 0.22 * Math.abs(Math.sin((x - 3.4) * 6)) * bump((x - 3.4) / 1.05); p[I.swell] += 0.03 * Math.sin(t * 2); if (this.crossed(x, 1.0)) { this.rig.jolt.y.hit(0, -6); this.rig.flap(-3); } if (x < 0.8) stand.hands.R = stand.hands.L = false; this.follow = 0.6; this.soft = 0.22; break;
      }
      default: { p.set(STAND); this.wait(p); this.soft = 0.3; const r = t - this.roarAt; if (r < 1.3) { const k = ease(r / 0.16) * (1 - ease((r - 0.95) / 0.35)); toward(p, ROAR, k); p[I.jaw] += 0.05 * Math.sin(t * 43) * k; p[I.hr] += 0.04 * Math.sin(t * 51) * k; if (k > 0.3) stand.hands.R = stand.hands.L = false; } }
    }
    if (v.state === 'won' && b.act !== 'defeated') p.set(FRIEND);
    { const f = t - this.flungAt; if (f < 0.85) { FL.set(FLUNG); if (this.flung === 'L') mirror(FL); toward(p, FL, ease(f / 0.09) * (1 - ease((f - 0.5) / 0.35))); if (this.flung === 'R') tipR = 0; else tipL = 0; stand.hands[this.flung] = f > 0.65; } }
    // ── still in the air although the act is another one: he comes down on open wings, and hard
    if (b.y > 0.02 && !(b.act === 'attack' && (a?.id === 'charge' || a?.id === 'rain'))) { const k = ease((b.y + 0.4) / 1.6); toward(p, DROP, k); this.soft = 0.2; }
    { const k = t - this.landed; if (k < 0.42 && !(b.act === 'attack' && a?.id === 'charge')) toward(p, THUD, 0.9 * (1 - ease((k - 0.12) / 0.3))); }
    // ── always: breath, and body and neck turn after the hero
    this.live(p, b.act === 'idle' ? 1 : b.act === 'attack' ? 0.35 : 0.5); { const f = this.follow, s = Math.sin(this.ang), c = Math.cos(this.ang); p[I.cw] += 0.26 * this.ang * f; p[I.hx] += 1.7 * s * f; p[I.hz] -= 1.35 * (1 - c) * f; p[I.nx] -= 0.8 * s * f; p[I.hr] -= 0.12 * s * f; p[I.br] += 0.05 * s * f; }
    if (beat > 0) this.beat(p, beat, wild);
    // the wing on the side of the hero goes up and back, so that he sees and reaches what is under it
    if (b.y < 1 && Math.abs(rel) > 0.45) { const o: Side = rel > 0 ? 'R' : 'L', k = ease((Math.abs(rel) - 0.45) / 0.5) * (b.act === 'attack' ? 0.6 : 1); this.add(p, `u${o}`, 1.18, k * 0.8); this.add(p, `s${o}`, -0.75, k * 0.85); this.add(p, `f${o}`, 0.75, k * 0.7); }
    for (const o of SIDES) { const dead = b.parts[o === 'R' ? 'batteryR' : 'batteryL'] <= 0; w.torn[o] = dead; w.cell[o] = b.parts[o === 'R' ? 'batteryR' : 'batteryL']; w.call[o] = damp(w.call[o], !dead && b.exposed === (o === 'R' ? 'batteryR' : 'batteryL') ? 1 : 0, 10, dt); const hangs = dead && !(b.act === 'break' && b.since < 0.45); this.hang[o] = this.first ? +hangs : damp(this.hang[o], +hangs, 14, dt); const k = this.hang[o] * (b.y > 0.5 ? 0.4 : 0.9); if (k > 0) { this.add(p, `u${o}`, 0.02 + 0.2 * (p[I[`u${o}`]] - 0.8), k); this.add(p, `f${o}`, 0.12, k); this.add(p, `o${o}`, 0.62, k); this.add(p, `s${o}`, -0.8, k); this.add(p, `p${o}`, -0.12, k); p[I[`f${o}`]] += 0.05 * Math.sin(t * 2.3 + SIGN[o]) * k; } }
    // ── blows
    { const k = this.pain; this.pain = damp(this.pain, 0, 6, dt); p[I.jaw] = Math.max(p[I.jaw], 0.95 * k); p[I.lid] += (0.75 - p[I.lid]) * Math.min(1, k) * 0.8; p[I.brow] += (-0.34 - p[I.brow]) * Math.min(1, k); p[I.browY] += 0.08 * k; const q = (t - this.stumbleAt) / 0.5; if (q < 1) { const c = Math.sin(Math.PI * Math.min(1, q) ** 0.6); p[I.X] += this.stumbleX * c; p[I.Z] += this.stumbleZ * c; p[I.br] -= 0.22 * this.stumbleX * c; p[I.by] -= 0.2 * c; } }

    // ── what is left of the act before
    const key = base + this.part + this.cuts; if (key !== this.key) { for (let i = 0; i < N; i++) { this.off[i] = this.first ? 0 : this.last[i] - p[i]; this.vel[i] = this.first ? 0 : this.run[i]; } this.off[I.yaw] = wrap(this.off[I.yaw]); this.key = key; }
    const kk = 5.2 / this.soft, e = Math.exp(-kk * dt); for (let i = 0; i < N; i++) { const o = this.off[i], u = this.vel[i], c = (u + kk * o) * dt; this.off[i] = (o + c) * e; this.vel[i] = (u - kk * c) * e; p[i] += this.off[i]; if (dt > 1e-5) this.run[i] = this.first ? 0 : (p[i] - this.last[i]) / dt; }
    this.run[I.yaw] = Math.max(-14, Math.min(14, this.run[I.yaw])); this.last.set(p);
    w.mouthOn = this.first ? mouth : damp(w.mouthOn, mouth, mouth > w.mouthOn ? 30 : 9, dt); if (w.mouthOn < 0.01) w.mouthOn = 0; if (mouth > 0) w.mouth.set(b.x + mouthAt * Math.sin(mouthDir), mouthY, b.z + mouthAt * Math.cos(mouthDir));
    this.reach('R', tipR, dt); this.reach('L', tipL, dt); w.tail.on = this.first ? tail : damp(w.tail.on, tail, tail > w.tail.on ? 9 : 5, dt); w.intake = damp(w.intake, intake, intake > w.intake ? 16 : 24, dt); w.hot.R = damp(w.hot.R, hotR, 12, dt); w.hot.L = damp(w.hot.L, hotL, 12, dt);
    const bare = v.phase === 2 || b.act === 'final' || b.act === 'defeated'; w.open = this.first ? +bare : damp(w.open, +bare, 7, dt); const glow = b.act === 'defeated' ? 0.35 : !bare ? 0 : b.exposed === 'core' ? 1.25 : 0.7; w.core = this.first ? glow : damp(w.core, glow, 8, dt);
    w.x = b.x; w.y = b.y; w.z = b.z; w.yaw = b.yaw; w.look.set(b.x + lr * Math.sin(la), ly, b.z + lr * Math.cos(la)); this.rig.update(p, w, t, dt); this.first = false; this.lastX = x;
    // steps of the big claws are heavy
    for (const f of [this.rig.step.hR, this.rig.step.hL]) if (f.down > 0.5) this.rig.jolt.y.hit(0, -0.9);
  }
  private lastX = 0;
  private crossed(x: number, at: number) { return this.lastX < at && x >= at && x - this.lastX < 0.3; }
  private add(p: Pose, k: string, to: number, w: number) { const i = I[k as Key]; p[i] += (to - p[i]) * w; }
  /** What is told of the claws ends softly: the hand keeps its flight for a moment. */
  private reach(o: Side, on: number, dt: number) { const w = this.want; if (on > 0) { w.tipOn[o] = Math.max(on, damp(w.tipOn[o], on, 12, dt)); return; } w.tip[o].addScaledVector(this.fly[o], dt); this.fly[o].multiplyScalar(Math.exp(-5 * dt)); w.tipOn[o] = damp(w.tipOn[o], 0, 11, dt); if (w.tipOn[o] < 0.02) w.tipOn[o] = 0; }
  /** Out of the sky, a landing that shakes the crown, a roar. */
  private arrive(x: number, p: Pose) {
    play(T.intro, x, p); if (x < 0.5) { const f = x / 0.5, y = 1 - f; p.set(DIVE); toward(p, DROP, ease((f - 0.4) / 0.4)); p[I.Y] = 15 * y ** 1.5; p[I.Z] = -11 * y ** 1.3; p[I.pitch] = 0.6 * y; } if (this.crossed(x, 0.5)) { this.rig.jolt.y.hit(-0.2, -7); this.rig.flap(-5); }
    if (x > 1.15 && x < 2.1) { const j = 0.03 * Math.sin(this.t * 58); p[I.hx] += j; p[I.hr] += j * 1.6; p[I.jaw] += 0.05 * Math.sin(this.t * 43); p[I.uR] += 0.06 * Math.sin(this.t * 25); p[I.uL] += 0.06 * Math.sin(this.t * 25); } return 0;
  }
  /** The end of an opening: he gathers himself, so that the player sees it closing. */
  private rise(p: Pose, k: number, x: number) { if (k > 0.05) { const left = x / k - x; toward(p, STAND, ease((0.45 - left) / 0.4) * 0.8); } }
  /** Wing beats: down fast, up slower; the body rides on them. */
  private beat(p: Pose, k: number, wild: number) { const a = this.t * 10.5 * wild, s = Math.sin(a + 0.4 * Math.sin(a)); p[I.uR] += (0.05 + 0.62 * s) * k; p[I.uL] += (0.05 + 0.62 * s) * k; const f = 0.66 * Math.sin(a - 0.95) * k; p[I.fR] += f; p[I.fL] += f; p[I.Y] -= 0.3 * Math.sin(a - 0.5) * k; p[I.pitch] += 0.04 * Math.sin(a - 1.4) * k; p[I.tR] += 0.14 * Math.sin(a - 1.8) * k; p[I.tL] += 0.14 * Math.sin(a - 2.1) * k; }
  /** He breathes, shifts his weight, his head hangs in the air like a cobra's. */
  private live(p: Pose, k: number) {
    const t = this.t, a = Math.sin(t * 2.3), b = Math.sin(t * 1.13 + 1), c = Math.sin(t * 1.71 + 2.2); p[I.by] += 0.05 * a * k; p[I.bx] += 0.16 * b * k; p[I.cr] += 0.05 * b * k; p[I.cw] += 0.06 * c * k; p[I.cp] += 0.03 * a * k; p[I.swell] += 0.022 * a * k;
    p[I.hx] += (0.36 * c + 0.18 * b) * k; p[I.hy] += (0.2 * Math.sin(t * 2.3 - 0.9) + 0.12 * c) * k; p[I.hz] += 0.24 * Math.sin(t * 1.37) * k; p[I.hr] += 0.1 * b * k; p[I.nx] += 0.8 * b * k; p[I.jaw] += 0.05 * a * k; p[I.uR] += 0.06 * Math.sin(t * 2.3 - 0.5) * k; p[I.fR] += 0.08 * Math.sin(t * 2.3 - 1.3) * k; p[I.uL] += 0.06 * Math.sin(t * 2.3 - 0.7) * k; p[I.fL] += 0.08 * Math.sin(t * 2.3 - 1.5) * k; p[I.Cx] += 1.6 * b * k; p[I.Cy] += 0.6 * c * k; p[I.sun] += 0.14 * a * k;
  }
  /** Waiting is never standing still: one small act after another, about one every 1.5 s, gone as soon as an attack begins. */
  private wait(p: Pose) {
    const per = 1.5, n = Math.floor(this.t / per), q = this.t / per - n, kind = ((n * 7 + 3) % 11 + n) % 5, e = ease((this.calm - 0.1) / 0.25), up = (a: number, b: number) => bump((q - a) / (b - a)) * e, o: Side = n % 2 ? 'R' : 'L', s = SIGN[o], l = o === 'R' ? 'r' : 'l'; if (e <= 0 || this.t - this.roarAt < 1.4) return;
    if (kind === 0) { const k = up(0, 0.9); const f = 0.35 * Math.sin(q * 25) * k; this.add(p, 'uR', 1.05 + f, k); this.add(p, 'uL', 1.05 + f, k); this.add(p, 'oR', 1, k); this.add(p, 'oL', 1, k); p[I.fR] += 0.45 * k + 0.5 * f; p[I.fL] += 0.45 * k + 0.5 * f; p[I.bp] -= 0.22 * k; p[I.hy] += 0.25 * k; p[I.jaw] += 0.6 * k; p[I.by] += 0.2 * k; }        // spreads his wings
    else if (kind === 1) { const k = up(0.1, 0.62); p[I[`${l}y` as Key]] += 2.3 * k; p[I.by] += 0.12 * k; p[I.jaw] += 0.35 * k; p[I[`${l}k` as Key]] -= 0.5 * k; p[I[`${l}p` as Key]] -= 0.4 * k; p[I.br] += 0.12 * s * k; p[I.hr] -= 0.2 * s * k; this.want.stand.hands[o] = !(q > 0.1 && q < 0.6); if (q > 0.6 && this.gesture !== n && e > 0.9) { this.gesture = n; this.rig.jolt.y.hit(0, -2.6); this.rig.jolt.roll.hit(0, -0.7 * s); } }   // stamps
    else if (kind === 2) { const k = up(0, 1); p[I.hy] -= 1.1 * k; p[I.hz] += 0.8 * k; p[I.bp] += 0.14 * k; p[I.by] -= 0.2 * k; p[I.hx] += 1.1 * Math.sin(q * 9) * k; p[I.hr] += 0.4 * Math.sin(q * 9) * k; p[I.uR] += 0.3 * k; p[I.uL] += 0.3 * k; p[I.lid] += 0.12 * k; p[I.jaw] += 0.12 * k; }                                                // creeps nearer with his head
    else if (kind === 3) { const k = up(0, 1); p[I.jaw] += 0.75 * (up(0.12, 0.4) + up(0.4, 0.68)); p[I.hz] += 0.9 * (up(0.12, 0.4) + up(0.4, 0.68)); p[I.hx] += 0.9 * (up(0.12, 0.4) - up(0.4, 0.68)); p[I.hr] += 0.3 * (up(0.12, 0.4) - up(0.4, 0.68)); p[I.cw] += 0.2 * Math.sin(q * 11) * k; p[I.Cx] += 5 * Math.sin(q * 11) * k; p[I.Cy] += 1.4 * k; p[I.Bx] += 2.5 * Math.sin(q * 11 + 0.8) * k; }                                // snaps, tail lashes
    else { const k = up(0, 1); p[I.X] += 1.7 * s * k; p[I.br] -= 0.2 * s * k; p[I.cr] -= 0.12 * s * k; p[I.hx] -= 1.0 * s * k; p[I.hr] += 0.2 * s * k; p[I.by] -= 0.22 * k; p[I[`u${o}`]] += 0.35 * k; p[I[`u${o === 'R' ? 'L' : 'R'}`]] -= 0.2 * k; }                                                                                            // a step aside and back
  }

  // ───────────────────────── what happens to him
  onEvent(e: SolarEvent, v: SolarView) {
    const r = this.rig, j = r.jolt, b = v.boss;
    switch (e.type) {
      case 'hit': this.struck(e.part, e.power, e.n, e.fire, e.deep, e.degrees, v); break;
      case 'warn': this.laughs = false; if (e.attack === 'rain' && e.nth === 1) { this.spitAt = -9; for (const z of v.hazards) if (z.kind === 'meteor') this.meteor = Math.max(this.meteor, z.id); } this.why = ''; break;
      case 'strike': switch (e.attack) {
        case 'stab': j.y.hit(0, -5); j.pitch.hit(0, 1.6); j.nod.hit(0, 3); break; case 'wave': j.y.hit(-0.1, -8); j.nod.hit(0, 4); r.flap(-5); break;
        case 'bolt': { const x = -Math.sin(b.yaw), z = -Math.cos(b.yaw); j.hx.hit(x * 0.15, x * 9); j.hz.hit(z * 0.15, z * 9); j.hy.hit(0, 5); j.nod.hit(-0.1, -7); j.pitch.hit(0, -1.8); r.flap(2.5); break; }
        case 'charge': { const x = -Math.sin(b.yaw), z = -Math.cos(b.yaw); this.why = 'wall'; j.px.hit(0, x * 7); j.pz.hit(0, z * 7); j.pitch.hit(0, -3.5); j.y.hit(0, 5); j.hx.hit(0, -x * 12); j.hz.hit(0, -z * 12); j.roll.hit(0, 2.5); r.flap(6); break; } default: break;
      } break;
      case 'parry': { const s = SIGN[e.side], x = Math.cos(b.yaw) * s, z = -Math.sin(b.yaw) * s; this.flungAt = this.t; this.flung = e.side; this.fly[e.side].set(x * 22 - Math.sin(b.yaw) * 9, 24, z * 22 - Math.cos(b.yaw) * 9); this.want.tipOn[e.side] = Math.min(this.want.tipOn[e.side], 0.7); j.roll.hit(0, -s * 3); j.pitch.hit(0, -2.4); j.twist.hit(0, s * 3.5); r.flap(4); this.pain = 1; break; }
      case 'stun': this.why = e.why; if (e.why === 'reflect' || e.why === 'epic') { j.pitch.hit(-0.1, -3); j.nod.hit(0, -5); this.pain = 1.2; } break;
      case 'break': this.lost = e.part === 'batteryL' ? 'L' : e.part === 'batteryR' ? 'R' : this.lost; this.pain = 1.4; j.roll.hit(0, SIGN[this.lost] * 4); j.pitch.hit(0, -3); j.nod.hit(0, -6); r.flap(8, this.lost); break;
      case 'phase': if (e.index > 0) this.roarAt = this.t; break;
      case 'hurt': this.laughs = true; break;
      case 'takeoff': r.flap(-9); j.y.hit(0, -2); break;
      case 'touchdown': this.landed = this.t; j.y.hit(-0.15, -7); j.nod.hit(0, 4); r.flap(-4); break;
      default: break;
    }
  }
  /** A blow lands: he is thrown away from the hero at once (seen even while time stands still), then springs back. Harder with force, the third of a series, fire. */
  private struck(part: string, power: number, n: number, fire: boolean, deep: boolean, degrees: number, v: SolarView) {
    const j = this.rig.jolt, b = v.boss, h = v.hero, k = (0.5 + 0.75 * power + (n === 3 ? 0.4 : 0) + (n === 0 ? 0.5 : 0)) * (fire ? 1.3 : 1) * (deep ? 1 : part === 'armour' ? 0.6 : 0.8), dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz) || 1, ax = dx / d, az = dz / d, sn = Math.sin(b.yaw), cs = Math.cos(b.yaw), side = ax * cs - az * sn, ahead = ax * sn + az * cs, a = degrees * Math.PI / 180, cut = Math.cos(a), fall = Math.sin(a);
    j.px.hit(ax * 0.2 * k, ax * 7.5 * k); j.pz.hit(az * 0.2 * k, az * 7.5 * k); j.roll.hit(-side * 0.1 * k, -side * 3.9 * k); j.pitch.hit(ahead * 0.09 * k, ahead * 3.4 * k); j.twist.hit(0, (cut > 0 ? 1 : -1) * 2 * k);
    // the blade goes to the player's right: his right is (cos, -sin) of theta
    const rx = az * -1, rz = ax; j.hx.hit(ax * 0.3 * k - rx * cut * 0.1 * k, ax * 17 * k - rx * cut * 7 * k); j.hz.hit(az * 0.3 * k - rz * cut * 0.1 * k, az * 17 * k - rz * cut * 7 * k); j.hy.hit(0.1 * k, (fall >= 0 ? 6 : -3) * k); j.nod.hit(-0.12 * k, -5 * k); j.hroll.hit(-side * 0.1 * k, (-side * 4 + (cut > 0 ? 2 : -2)) * k); j.y.hit(-0.05 * k, -1.8 * k); j.tail.hit(0, ax * 14 * k); j.tailZ.hit(0, az * 14 * k);
    this.rig.flap(5 * k, side > 0.3 ? 'L' : side < -0.3 ? 'R' : undefined); this.pain = Math.max(this.pain, Math.min(1.3, 0.45 + 0.6 * k)); if (n === 3 && deep || n === 0) { this.stumbleAt = this.t; this.stumbleX = side * 1.15 * Math.min(1.3, k); this.stumbleZ = ahead * 1.15 * Math.min(1.3, k); }
  }
}
const FL = new Float64Array(N);
const CROUCHED = def(THUD, { by: -0.8, bp: 0.7, uR: 1.35, fR: 1.2, uL: 1.35, fL: 1.2, ry: 0.9, ly: 0.9, hy: 0.1 }), LIFTED = def(HOVER, { hy: 0.2, hz: 1.4, hp: -0.3, jaw: 0.5, swell: 0.1, sun: 1.5, mouth: 1.4 });
/** -1 .. 0: the warning; then seconds since the strike. */
function clock(a: BossAttack, since: number) { if (a.stage !== 'warn') return Math.max(0, since); const snap = Math.min(SNAP, a.len * 0.35); return a.left < snap ? -0.2 * a.left / snap : -0.2 - 0.8 * (a.left - snap) / Math.max(0.01, a.len - snap); }

export default async function makeDragon(): Promise<DragonRig> { return new Dragon(await makeRig()); }
