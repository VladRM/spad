/**
 * Greierele: a vain cricket whose violin is a bow (blender/garzi_bow.py). A pose is a list of numbers in his own space, +z ahead, +x the right of the screen
 * (his LEFT hand, the one that holds the bow). Bow first, arms and legs follow by themselves, so a silhouette is written directly.
 * Every number hangs on a spring of its own towards the pose of the moment: any act may follow any other, nothing jumps, and everything swings on a little.
 * What must be exact (height of a leap, a turn, a fall) is a curve plus an offset that melts away after each change of act.
 */
import { Matrix4, Quaternion, Vector3, type Bone } from 'three';
import { bump, clamp01, damp, ease, springy, srgb } from '../../joc/art/load.ts';
import type { GuardRig, MakeGuard } from '../look.ts';
import { BLOW } from '../tuning.ts';
import type { GuardView, GuardsView } from '../types.ts';
import { Arrow, ARROW, leaving } from './bow-arrow.ts';
import { BowString, makeBody } from './bow-body.ts';
export { makeArrow } from './bow-arrow.ts';

// ───────────────────────── poses
/** name: how many numbers */
const FIELDS = {
  hip: 3, bend: 1, twist: 1, tilt: 1, /** place of the arrow in the bow, where it aims, where the scroll points */ bow: 3, aim: 3, up: 3,
  /** string 0..1; right hand on the string / playing on it with the arrow / else at `hand`, open or a fist; its elbow */ pull: 1, on: 1, saw: 1, hand: 3, palm: 1, elbow: 1,
  footL: 3, footR: 3, toeL: 1, toeR: 1, /** knees outwards 0..1 */ out: 1, nod: 1, look: 1, roll: 1, squash: 1,
  /** antennae: apart, back, bent; the limbs of the bow folded back */ spread: 1, back: 1, curl: 1, fold: 1,
  lid: 1, angry: 1, eyeX: 1, eyeY: 1, wide: 1, tall: 1, pupil: 1,
} as const;
type Field = keyof typeof FIELDS; type Pose = Float32Array; type Spec = Partial<Record<Field, number | number[]>>;
const AT = {} as Record<Field, number>; let SIZE = 0; for (const f in FIELDS) { AT[f as Field] = SIZE; SIZE += FIELDS[f as Field]; }
const EYE = AT.lid;
const from = (base: Pose | null, s: Spec): Pose => { const p = base ? base.slice() : new Float32Array(SIZE); for (const f in s) { const v = s[f as Field]!, i = AT[f as Field]; if (typeof v === 'number') p[i] = v; else p.set(v, i); } return p; };
const mixTo = (p: Pose, q: Pose, k: number) => { if (k <= 0) return; k = Math.min(1, k); for (let i = 0; i < SIZE; i++) p[i] += (q[i] - p[i]) * k; };

const STAND = from(null, { hip: [0, 1.36, 0], bend: 0.02, bow: [0.95, 1.6, 0.5], aim: [0, 0, 1], up: [0.15, 1, 0], hand: [-0.6, 1.2, 0.3], elbow: -0.5, footL: [0.42, 0, 0.2], footR: [-0.4, 0, -0.1], out: 0.75, squash: 1, spread: 0.5, back: 0.05, curl: 0.24, wide: 0.2, tall: 0.082, pupil: 1 });
/** The violin under his chin, the arrow is the fiddlestick. */
const FIDDLE = from(STAND, { hip: [-0.08, 1.36, 0], twist: -0.1, tilt: 0.04, bow: [1.22, 2.11, 0.55], up: [0.93, 0.24, 0.27], aim: [0.12, -0.66, -0.74], saw: 1, elbow: -0.1, nod: 0.08, look: 0.25, roll: -0.2, spread: 0.55 });
/** Narrow and tall as a tower, side on, the bow upright. */
const TALL = from(STAND, { hip: [-0.1, 1.92, -0.05], bend: -0.05, twist: -1.12, bow: [0.44, 2.42, 1.08], aim: [-0.02, -0.07, 1], up: [0.09, 1, 0.07], pull: 1, on: 1, elbow: 0.7, footL: [0.13, 0, 0.42], footR: [-0.16, 0, -0.4], out: 0.2, look: 0.05, nod: 0.06, roll: 0.1, spread: 0.2, back: 0.75, curl: 0.1, angry: 1, tall: 0.074 });
/** Down like a frog, bent back as far as he can, the bow lying across. */
const WIDE = from(STAND, { hip: [0, 0.64, -0.3], bend: -0.6, twist: 0.1, bow: [0, 1.22, 0.58], aim: [0, 0.0, 1], up: [-1, 0.03, 0], pull: 1.1, on: 1, elbow: 0.55, footL: [1.22, 0, 0.2], footR: [-1.22, 0, 0.2], out: 1.1, nod: 0.34, spread: 1.0, back: 0.5, curl: 0.3, angry: 1.15, wide: 0.225, tall: 0.09 });
const SHOT = from(TALL, { hip: [-0.05, 1.82, -0.14], bend: -0.16, twist: -1.3, bow: [0.5, 2.3, 1.06], up: [0.3, 0.9, 0.5], aim: [0.05, -0.5, 0.86], pull: 0, on: 0, hand: [-0.8, 2.55, -0.45], palm: 1, elbow: 0.5, spread: 0.3, back: 0.6, angry: 0.3, tall: 0.09, toeL: 0.3 });
const KICK = from(WIDE, { hip: [0, 0.8, -0.55], bend: -0.85, bow: [0.35, 2.0, 0.55], up: [-0.85, 0.5, 0.15], aim: [0.1, 0.45, 0.9], pull: 0, on: 0, hand: [-1.0, 1.75, -0.3], palm: 1, footL: [0.95, 0.3, 0.55], footR: [-0.95, 0.12, 0.45], toeL: 0.7, toeR: 0.5, nod: 0.3, back: 0.95, angry: 0, tall: 0.105, wide: 0.19, pupil: 0.7, squash: 1.1 });
/** Sitting where the big arrow threw him. */
const SAT = from(STAND, { hip: [0, 0.3, -0.5], bend: -0.1, bow: [1.05, 0.95, 0.1], up: [0.75, 0.7, 0.1], hand: [-0.75, 0.32, -0.6], palm: 1, footL: [0.55, 0.12, 0.72], footR: [-0.5, 0.05, 0.75], toeL: 0.6, toeR: 0.4, out: 0.8, nod: -0.05, spread: 0.8, curl: 0.35, tall: 0.1, wide: 0.17, pupil: 0.6 });
/** For the public: one arm before the belly, the bow swept out behind, a deep bow. */
const REVERENCE = from(STAND, { hip: [0, 1.15, -0.22], bend: 1.12, twist: 0.12, bow: [1.2, 1.8, -0.35], up: [0.8, 0.62, -0.1], aim: [-0.2, 0.2, 1], hand: [-0.02, 1.22, 0.62], palm: 1, elbow: -0.2, footL: [0.26, 0, 0.42], footR: [-0.3, 0, -0.42], out: 0.35, nod: -0.1, spread: 0.45, back: -0.35, curl: 0.3, tall: 0.05, lid: 0.3 });
const PROUD = from(STAND, { hip: [0, 1.5, 0], bend: -0.2, bow: [1.25, 2.3, 0.15], up: [0.55, 0.85, 0.1], hand: [-1.1, 2.35, 0.25], palm: 1, elbow: 0.1, footL: [0.3, 0, 0.3], footR: [-0.34, 0, -0.25], out: 0.6, nod: -0.22, spread: 0.7, curl: 0.3 });
/** The bow is a walking stick now, the free hand a fan. */
const SPENT = from(STAND, { hip: [-0.1, 0.78, -0.12], bend: 0.72, tilt: -0.1, bow: [0.72, 1.4, 0.42], up: [0.14, 1, 0.04], aim: [-0.35, 0, 1], hand: [-0.42, 1.62, 0.62], palm: 1, elbow: -0.6, footL: [0.4, 0, 0.12], footR: [-0.46, 0, -0.05], out: 0.35, nod: 0.12, roll: 0.16, spread: 0.95, back: -0.45, curl: 0.34, lid: 0.42, angry: -0.5, tall: 0.075, wide: 0.18 });
const DIZZY = from(STAND, { hip: [0, 1.15, 0], bend: 0.12, bow: [0.95, 1.12, 0.3], up: [0.85, -0.4, 0.3], aim: [0.2, 0.5, 0.8], hand: [-0.85, 1.15, 0.25], palm: 1, footL: [0.3, 0, 0.1], footR: [-0.3, 0, 0], out: 0.2, spread: 0.9, curl: 0.35, tall: 0.11, wide: 0.2, pupil: 0.62 });
const SCARED = from(STAND, { hip: [0, 0.86, -0.25], bend: -0.1, bow: [0.1, 1.45, 0.62], up: [0.25, 1, 0], hand: [-0.42, 1.95, 0.42], palm: 1, footL: [0.26, 0, 0.1], footR: [-0.28, 0, 0], out: -0.2, nod: -0.1, spread: 0.95, back: 0.55, tall: 0.115, wide: 0.17, pupil: 0.55, eyeY: 0.035 });
const LEAP = from(STAND, { hip: [0, 1.25, 0], bend: 0.35, bow: [0.75, 2.6, 0.1], up: [0.9, 0.35, 0], hand: [-0.95, 2.3, 0.1], palm: 1, footL: [0.62, 0.72, -0.1], footR: [-0.62, 0.55, -0.35], toeL: -0.7, toeR: -0.7, out: 1, spread: 0.4, back: 0.9, curl: 0.35 });
const LAND = from(STAND, { hip: [0, 0.55, 0], bend: 0.55, bow: [1.0, 1.1, 0.4], up: [0.9, 0.3, 0.1], hand: [-0.95, 0.7, 0.4], palm: 1, footL: [0.85, 0, 0.15], footR: [-0.85, 0, 0.05], out: 1.1, squash: 0.74, spread: 0.9, back: -0.4, curl: 0.4 });
const HURT: Record<string, Pose> = {
  // pressed into the floor like an accordion
  smash: from(STAND, { hip: [0, 0.42, 0], bend: 0.45, bow: [1.15, 0.85, 0.35], up: [0.95, 0.3, 0], hand: [-1.1, 0.75, 0.35], palm: 1, footL: [0.98, 0, 0.1], footR: [-0.98, 0, 0.1], out: 1.2, squash: 0.58, nod: 0.35, spread: 1.4, back: 0.1, curl: 0.1, lid: 0.55, wide: 0.24, tall: 0.06, pupil: 0.6 }),
  // the floor is gone: he lies on the air, feet where his head should be
  legs: from(STAND, { hip: [0.25, 1.05, 0], bend: 0.15, tilt: 1.28, bow: [-0.25, 2.05, 0.35], up: [-0.95, 0.35, 0.1], hand: [-1.15, 0.35, 0.45], palm: 1, footL: [1.7, 1.75, 0.1], footR: [1.75, 0.75, 0.2], toeL: 0.8, toeR: 0.8, out: 0.3, nod: -0.1, roll: -0.7, spread: 0.9, back: 0.3, tall: 0.115, wide: 0.17, pupil: 0.6 }),
  // a pirouette he did not order
  flank: from(STAND, { hip: [0.1, 1.45, 0], bend: 0.05, tilt: 0.42, bow: [1.25, 2.1, 0], up: [0.95, 0.35, 0], hand: [-1.1, 2.2, 0], palm: 1, footL: [0.08, 0, 0], footR: [-0.75, 0.62, 0], toeL: -0.5, out: 0.5, nod: -0.15, spread: 1.3, curl: 0.05, tall: 0.11, wide: 0.17, pupil: 0.6 }),
  // his own arrow: carried off backwards, folded in two
  return: from(STAND, { hip: [0, 0.95, -0.4], bend: -0.35, bow: [1.15, 1.75, 0.45], up: [0.4, 0.9, 0], aim: [-0.15, 0.1, 1], hand: [-1.1, 1.85, 0.3], palm: 1, footL: [0.72, 0.85, 0.75], footR: [-0.8, 0.6, 0.8], toeL: 0.9, toeR: 0.9, out: 0.6, nod: 0.5, look: 0.3, spread: 1.0, back: 0.6, tall: 0.12, wide: 0.18, pupil: 0.5 }),
};
const AGHAST = from(STAND, { hip: [0, 1.45, -0.1], bend: -0.45, bow: [1.15, 2.0, 0.1], up: [0.7, 0.75, 0], hand: [-1.05, 2.2, 0.1], palm: 1, footL: [0.36, 0.25, 0.35], footR: [-0.4, 0, -0.1], out: 0.7, nod: -0.4, spread: 1.0, back: 0.8, tall: 0.12, wide: 0.17, pupil: 0.55 });
/** The bow has shut on him like a trap. */
const TRAPPED = from(STAND, { hip: [0, 1.6, 0], bend: 0, bow: [0, 2.0, 0.52], up: [0.12, 1, 0], aim: [0, 0, 1], hand: [-0.42, 1.4, 0.2], palm: 1, footL: [0.13, 0.05, 0.05], footR: [-0.13, 0.05, 0], out: 0.1, fold: 1, nod: -0.1, spread: 1.2, curl: 0.5, back: 0.2, toeL: -0.3, toeR: -0.3 });

// ───────────────────────── measures of the model
const THIGH = 1.02, SHIN = 1.16, ANKLE = 0.13, UPPER = 0.46, FORE = 0.46, WRIST = 0.13;
const CALM = srgb('#FFC4F0'), DANGER = srgb('#FFB91F'), WHITE = srgb('#FFFFFF'), CREAM = srgb('#E9C9A0'), BLUE = srgb('#6FEAFF'), STRING = srgb('#F2E2FF');
const UP = new Vector3(0, 1, 0);
interface Plate { bone: Bone; on: boolean; fly: number; spin: Vector3; speed: Vector3 }

const make: MakeGuard = async () => {
  const body = await makeBody(), { root, figure, loose, bone } = body, string = new BowString(), held = new Arrow(); root.userData.stars = true; figure.add(string.mesh, held.root); held.root.visible = true; held.size(0);
  const n = Object.fromEntries(['pelvis', 'plate1', 'chest', 'plate2', 'head', 'wig', 'plate0', 'bow', 'limbT', 'limbB', 'note0', 'note1', 'note2', 'note3'].map((q) => [q, bone(q)])) as Record<'pelvis' | 'plate1' | 'chest' | 'plate2' | 'head' | 'wig' | 'plate0' | 'bow' | 'limbT' | 'limbB' | 'note0' | 'note1' | 'note2' | 'note3', Bone>;
  const two = (s: '_R' | '_L') => ({ upper: bone('upper' + s), fore: bone('fore' + s), fist: bone('fist' + s), open: bone('open' + s), thigh: bone('thigh' + s), shin: bone('shin' + s), foot: bone('foot' + s), tailA: bone('tailA' + s), tailB: bone('tailB' + s), ant: [0, 1, 2, 3, 4].map((i) => bone(`ant${i}${s}`)) });
  /** e: +1 the right of the screen, his left */
  const sides = [{ e: 1, ...two('_R') }, { e: -1, ...two('_L') }], notes = [n.note0, n.note1, n.note2, n.note3];
  const plates: Plate[] = [n.plate0, n.plate1, n.plate2].map((b) => ({ bone: b, on: true, fly: -1, spin: new Vector3(), speed: new Vector3() }));
  const X = new Float32Array(SIZE), V = new Float32Array(SIZE), T = new Float32Array(SIZE);
  /** The exact things: lift, ahead, turn, fall (stiff, to the left of the screen, away from the hero, about the heels). now = curve + what is left of the difference at the last change. */
  const exact = { lift: 0, ahead: 0, turn: 0, fall: 0 }, rest = { lift: 0, ahead: 0, turn: 0, fall: 0 }, now = { lift: 0, ahead: 0, turn: 0, fall: 0 }, EX = ['lift', 'ahead', 'turn', 'fall'] as const;
  let fresh = true, key = '', id = -1, act = '', own = 0, prevHurt = 1e9, hits = 0, hot = 0, arrowSize = 0, stuck = 0, smile = 0, dizzy = 0, off = 0, walk = 0, lastX = 0, lastZ = 0, shownPlates = 3, frames = 0, gait = 0;
  const swayX = springy(0, 90, 6), swayZ = springy(0, 90, 6), coat = springy(0, 60, 6), tail = springy(0, 60, 6), before = new Vector3(), v0 = new Vector3();
  // scratch
  const q = new Quaternion(), q2 = new Quaternion(), qp = new Quaternion(), qc = new Quaternion(), qh = new Quaternion(), qb = new Quaternion(), m = new Matrix4(), ax = new Vector3(), ay = new Vector3(), az = new Vector3(), A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), H = new Vector3(), P = new Vector3();
  const chest = new Vector3(), neck = new Vector3(), aim = new Vector3(0, 0, 1), up = new Vector3(0, 1, 0), bowAt = new Vector3(), nockT = new Vector3(), nockB = new Vector3(), nock = new Vector3(), grip = new Vector3(), right = new Vector3(), stick = new Vector3(), tip = new Vector3(), arrowAt = new Vector3(), arrowQ = new Quaternion();
  const euler = (out: Quaternion, x: number, y: number, z: number) => out.setFromAxisAngle(UP, y).multiply(q2.setFromAxisAngle(ax.set(1, 0, 0), x)).multiply(q2.setFromAxisAngle(ax.set(0, 0, 1), z));
  /** y axis and roughly z axis -> turn */
  const basis = (out: Quaternion, y: Vector3, z: Vector3) => { ay.copy(y).normalize(); az.copy(z).addScaledVector(ay, -z.dot(ay)); if (az.lengthSq() < 1e-6) az.set(0.01, 0, 1).addScaledVector(ay, -ay.z); az.normalize(); ax.crossVectors(ay, az); return out.setFromRotationMatrix(m.makeBasis(ax, ay, az)); };
  /** Two bones hanging along -y from a to b; the joint goes towards `pole`. */
  const limb = (first: Bone, second: Bone, a: Vector3, b: Vector3, l1: number, l2: number, pole: Vector3) => {
    C.subVectors(b, a); let d = C.length() || 1e-3; C.divideScalar(d); const long = Math.max(1, d / (l1 + l2 - 0.004)); l1 *= long; l2 *= long; d = Math.max(d, Math.abs(l1 - l2) + 0.02);
    const u = (l1 * l1 - l2 * l2 + d * d) / (2 * d), w = Math.sqrt(Math.max(0, l1 * l1 - u * u)); D.copy(pole).addScaledVector(C, -pole.dot(C)); if (D.lengthSq() < 1e-6) D.set(0, 0, 1); D.normalize();
    P.copy(a).addScaledVector(C, u).addScaledVector(D, w); first.position.copy(a); second.position.copy(P); first.scale.set(1, long, 1); second.scale.set(1, long, 1);
    basis(first.quaternion, H.subVectors(a, P), D); basis(second.quaternion, H.subVectors(P, b), D);
  };
  const add = (f: Field, x: number, i = 0) => { T[AT[f] + i] += x; }, set = (f: Field, x: number, i = 0) => { T[AT[f] + i] = x; }, kick = (f: Field, x: number, i = 0) => { V[AT[f] + i] += x; };

  /** The pose of this moment -> T and exact; returns how quickly he takes it. */
  const target = (v: GuardsView, g: GuardView, t: number, dt: number): number => {
    const s = g.since, k = clamp01(g.k), beat = t * 2, breath = Math.sin(t * 3.1); exact.lift = exact.ahead = exact.turn = exact.fall = 0; smile = 0; dizzy = 0; off = 0; let speed = 13;
    switch (g.act) {
      case 'warn': {
        const heavy = g.blow === 'heavy', wait = Math.max(0, g.left - BLOW[g.blow ?? 'arrow'].fly), full = s + wait, sharp = clamp01(s / Math.max(0.12, full * 0.42)), hold = ease((s / Math.max(0.1, full) - 0.4) / 0.6), shake = Math.sin(t * 61) * hold;
        T.set(heavy ? WIDE : TALL); speed = 21; set('pull', (heavy ? 0.95 : 0.9) * ease(sharp * 1.05) + (heavy ? 0.25 : 0.1) * hold); set('on', ease(s / 0.09));
        if (heavy) { add('bend', -0.16 * hold); add('hip', -0.07 * hold, 1); add('hip', -0.1 * hold, 2); add('bow', 0.02 * shake, 1); add('bow', 0.014 * Math.sin(t * 47) * hold, 0); add('tilt', 0.03 * shake); add('tall', -0.02 * hold); }
        else { add('hip', 0.05 * hold, 1); add('bow', 0.008 * shake, 0); add('tall', -0.022 * hold); }
        break;
      }
      case 'strike': case 'after': {
        const heavy = g.blow === 'heavy', a = g.act === 'strike' ? s : s + BLOW[g.blow ?? 'arrow'].strike, len = g.act === 'after' ? s / clamp01(Math.max(0.05, g.k)) : 9, left = len - s;
        T.set(heavy ? KICK : SHOT); speed = 34;
        if (heavy) {
          // thrown over backwards by his own shot, sits, looks at his bow, scrambles up
          exact.ahead = -0.55 * ease(a / 0.28); exact.lift = 0.42 * bump(a / 0.36); if (a > 0.3) { mixTo(T, SAT, ease((a - 0.3) / 0.12)); speed = 20; } if (a > 0.42) { add('nod', 0.05 * Math.sin(t * 9)); add('look', 0.45 * ease((a - 0.5) / 0.2)); add('toeL', 0.25 * Math.sin(t * 12)); add('squash', -0.16 * bump((a - 0.36) / 0.22)); }
          if (g.act === 'after') { const up = ease(1 - left / 0.3); mixTo(T, STAND, up); exact.ahead *= 1 - up; }
        } else if (a > 0.2) {
          // "Did you see that?" - a bow to a public that is not there, first to one side, then he looks who claps
          const down = ease((a - 0.24) / 0.2) * (1 - ease((a - 0.95) / 0.22)); speed = 15; mixTo(T, PROUD, ease((a - 0.2) / 0.12)); mixTo(T, REVERENCE, down); exact.turn = 0.62 * ease((a - 0.2) / 0.25) * (1 - ease((a - 1.15) / 0.25)); smile = down > 0.3 || a < 1.25 ? 1 : 0;
          if (g.act === 'after' && left < 0.25) mixTo(T, STAND, ease(1 - left / 0.25)); if (a > 1.0) { smile = 0; set('tall', 0.105); set('pupil', 0.7); add('look', 0.35 * Math.sin(t * 7)); }
        }
        break;
      }
      case 'enter': {
        const f = clamp01(k / 0.46); exact.lift = 4.4 * (1 - f * f); exact.turn = Math.PI * 2 * (1 - ease(f * 1.02)); speed = 16;
        if (f < 1) T.set(LEAP); else { T.set(LAND); speed = 26; if (k > 0.58) { speed = 15; mixTo(T, PROUD, ease((k - 0.58) / 0.12)); if (k > 0.72) smile = 1; mixTo(T, FIDDLE, ease((k - 0.92) / 0.08)); } }
        break;
      }
      case 'open': {
        const pant = Math.sin(t * 9.5), fan = Math.sin(t * 17); T.set(SPENT); add('hip', 0.035 * pant, 1); add('bend', 0.07 * pant); add('squash', 0.035 * pant); add('hand', 0.14 * fan, 0); add('hand', 0.07 * fan, 1); add('roll', 0.1 * Math.sin(t * 2.2)); add('bow', 0.012 * pant, 0); speed = 15; break;
      }
      case 'stunned': {
        const w = t * 4.2, c = Math.cos(w), d = Math.sin(w); T.set(DIZZY); add('hip', 0.17 * d, 0); add('hip', 0.12 * c, 2); set('tilt', -0.3 * d); add('bend', 0.24 * c); set('look', 0.4 * c); set('roll', 0.34 * Math.sin(w - 0.8)); add('nod', 0.2 * Math.cos(w - 0.8));
        add('footL', 0.22 * Math.max(0, d), 1); add('footR', 0.22 * Math.max(0, -d), 1); add('footL', 0.16 * c, 0); add('footR', 0.16 * c, 0); add('hand', 0.22 * c, 1); add('bow', 0.16 * d, 1); set('eyeX', 0.1 * Math.cos(t * 11)); set('eyeY', 0.045 * Math.sin(t * 11)); dizzy = 1; speed = 12; break;
      }
      case 'hurt': {
        const by = g.hurt.by, H0 = HURT[by] ?? HURT[hits % 2 ? 'flank' : 'return']; T.set(H0); speed = 38; const e = clamp01(k), back = ease((e - 0.72) / 0.28);
        if (by === 'smash') { add('tilt', 0.05 * Math.sin(t * 50) * (1 - e)); } else if (by === 'legs') { exact.lift = 0.35 * bump(e * 0.9 + 0.1); add('footL', 0.25 * Math.sin(t * 26), 1); add('footR', -0.25 * Math.sin(t * 26), 1); }
        else if (by === 'return') { exact.lift = 0.45 * bump(e * 0.85 + 0.15); exact.ahead = -0.4 * ease(e * 1.6) * (1 - back); } else if (by === 'flank' || by === 'friend') exact.lift = 0.12 * bump(e); else { mixTo(T, AGHAST, 0.8); exact.lift = 0.25 * bump(e); }
        if (back > 0) mixTo(T, STAND, back * 0.8); break;
      }
      case 'beaten': {
        // the last performance: struck, a hand on the heart, the deepest bow of his career - and the violin snaps shut on him
        const b = own; off = b > 0.74 ? 1 : 0; speed = 28;
        if (b < 0.13) { T.set(AGHAST); exact.lift = 0.25 * bump(b / 0.13); }
        else if (b < 0.56) { T.set(PROUD); mixTo(T, REVERENCE, ease((b - 0.2) / 0.14)); smile = 1; speed = 22; }
        else { T.set(TRAPPED); speed = 32; add('squash', 0.14 * bump((b - 0.56) / 0.18)); exact.lift = 0.22 * bump((b - 0.57) / 0.18); set('tall', 0.115); set('pupil', 0.5);
          const f = clamp01((b - 0.72) / 0.32), over = b - 1.04; exact.fall = 1.5 * f * f * f - (over > 0 ? 0.17 * Math.abs(Math.sin(over * 13)) * Math.exp(-over * 5) : 0); exact.lift += 0.34 * f; if (over > 0) { const twitch = bump((over - 0.4) / 0.2); add('toeL', 0.5 * twitch); add('footL', 0.3 * twitch, 1); add('spread', 0.3); } }
        break;
      }
      default: {
        if (v.state === 'lost') { const c = (t * 0.45) % 1, side = Math.floor(t * 0.45) % 2 ? 1 : -1; T.set(PROUD); mixTo(T, REVERENCE, ease(c / 0.2) * (1 - ease((c - 0.6) / 0.2))); exact.turn = 0.7 * side * bump(c); smile = 1; speed = 10; break; }
        if (v.charge >= 3 && (v.hero.act === 'raise' || (s > 0.12 && s < 2))) { T.set(SCARED); const j = Math.sin(t * 44) * 0.018; add('hip', j, 0); add('hand', j, 0); add('footL', j, 0); add('footR', j, 0); add('eyeX', 0.03 * Math.sin(t * 3)); speed = 16; break; }
        // fiddling, and sometimes a look over the edge: is he still there?
        T.set(FIDDLE); const down = 1 - Math.abs(Math.sin(beat * Math.PI)), peek = (t % 3.4) < 0.7; smile = s > 0.15 && !peek ? 1 : 0; add('hip', -0.045 * down + 0.012 * breath, 1); add('tilt', 0.075 * Math.sin(beat * Math.PI / 2)); add('roll', 0.09 * Math.sin(beat * Math.PI / 2 + 0.6)); add('nod', 0.09 * down); add('twist', 0.1 * Math.sin(beat * Math.PI));
        add('bow', 0.05 * Math.sin(beat * Math.PI / 2), 1); set('toeL', 0.62 * Math.max(0, Math.sin(beat * Math.PI * 2))); add('spread', 0.08 * Math.sin(beat * Math.PI)); if (peek) { add('look', -0.25); add('tall', 0.012); } speed = 14;
      }
    }
    // on the way somewhere: he hops like a cricket
    const moved = dt > 0 ? Math.hypot(g.x - lastX, g.z - lastZ) / Math.max(dt, 1e-3) : 0; gait = damp(gait, (g.act === 'idle' || g.act === 'warn') && moved > 0.8 && moved < 9 ? 1 : 0, 9, dt); if (gait > 0.02) { walk += dt * 11; const h = Math.abs(Math.sin(walk)) * gait; exact.lift += 0.26 * h; add('footL', 0.12 * h, 1); add('footR', 0.2 * h, 1); add('footR', -0.18 * h, 2); } else walk = 0;
    return speed;
  };

  const flyOff = (i: number, g: GuardView) => {
    const p = plates[i]; p.on = false; p.fly = 0; root.updateMatrixWorld(true); p.bone.matrixWorld.decompose(p.bone.position, p.bone.quaternion, p.bone.scale); loose.add(p.bone);
    const f = Math.sin(g.yaw), c = Math.cos(g.yaw), side = i === 1 ? -1.7 : i === 0 ? 0.8 : 2.1; p.speed.set(-f * (i ? 0.4 : 1.6) + c * side, i === 0 ? 6.6 : 5, -c * (i ? 0.4 : 1.6) - f * side); p.spin.set(9 + i * 2, 5, side * 5);
  };
  const plateHome = (p: Plate, on: boolean) => { figure.add(p.bone); p.on = on; p.fly = -1; p.bone.scale.setScalar(on ? 1 : 0); };

  const place = (b: Bone, at: Vector3, turn: Quaternion, off: Vector3 | null = null) => { b.position.copy(at); if (off) b.position.add(H.copy(off).applyQuaternion(turn)); b.quaternion.copy(turn); };
  const TOP = new Vector3(0, 0.5, 0), BOTTOM = new Vector3(0, -0.5, 0), NT = new Vector3(0, 0.62, -0.44), NB = new Vector3(0, -0.68, -0.45), v3 = new Vector3();

  const rig: GuardRig = {
    root,
    point(what, out) {
      if (what === 'head') out.copy(n.head.position).addScaledVector(A.set(0, 1, 0).applyQuaternion(n.head.quaternion), 0.34); else if (what === 'chest') out.copy(n.chest.position).addScaledVector(A.set(0, 1, 0).applyQuaternion(n.chest.quaternion), 0.36); else out.copy(what === 'grip' ? grip : tip);
      return out.applyMatrix4(figure.matrixWorld);
    },
    reset() { fresh = true; key = ''; id = -1; string.ring = 0; stuck = 0; },
    update(v, g, t, dt) {
      if (g.id !== id) { fresh = true; id = g.id; }
      if (fresh) { shownPlates = g.plates; plates.forEach((p, i) => plateHome(p, i < g.plates)); prevHurt = 1e9; own = 0; lastX = g.x; lastZ = g.z; act = ''; arrowSize = 0; stuck = 0; hot = 0; string.ring = string.torn = 0; }
      const k0 = `${g.act}${g.blow}${g.nth}`, changed = k0 !== key || (g.act === act && g.act !== 'idle' && g.since < own - 0.2 && g.act !== 'beaten'); if (changed) { key = k0; act = g.act; own = g.act === 'beaten' ? 0 : g.since; } own += dt; if (g.act !== 'beaten') own = g.since;
      for (const e of EX) rest[e] = now[e]; const speed = target(v, g, t, dt);
      if (changed && !fresh) { for (const e of EX) off0[e] = rest[e] - exact[e]; if (g.act === 'hurt' && (g.hurt.by === 'flank' || g.hurt.by === 'friend')) off0.turn += Math.PI * 2 * (hits % 2 ? 1 : -1); else off0.turn = Math.atan2(Math.sin(off0.turn), Math.cos(off0.turn)); } else if (fresh) for (const e of EX) off0[e] = 0;
      for (const e of EX) { off0[e] *= Math.exp(-dt * (e === 'turn' ? 8 : 11)); now[e] = exact[e] + off0[e]; }

      // struck: a jolt on top of whatever he does
      const hit = g.hurt.since < prevHurt && g.hurt.since < 300; prevHurt = g.hurt.since;
      if (hit) {
        hits++; const w = 0.5 + g.hurt.power, e = hits % 2 ? 1 : -1; kick('squash', g.hurt.by === 'burst' ? -4.5 * w : -2.5 * w); if (g.hurt.by === 'burst' || g.hurt.by === 'special') { kick('bend', -6.5 * w); kick('tilt', 5 * e * w); kick('look', 7 * e); kick('nod', -5); kick('hip', -2.2 * w, 2); kick('hip', 1.0, 1); kick('hand', 4 * w, 1); kick('bow', 2.4 * w, 1); }
        swayX.kick(9 * w); swayZ.kick(6 * e); coat.kick(8); if (g.hurt.by === 'return') stuck = 1;
      }
      // springs
      if (fresh) { X.set(T); V.fill(0); } else for (let n = Math.ceil(Math.min(dt, 0.1) / 0.0085), h = Math.min(dt, 0.1) / Math.max(1, n); n-- > 0;) for (let i = 0; i < SIZE; i++) { const w = i === AT.pull && T[i] < X[i] ? 90 : i >= EYE ? speed * 1.5 : speed, z = i === AT.pull || i >= EYE ? 1 : 0.72; V[i] += ((T[i] - X[i]) * w * w - 2 * z * w * V[i]) * h; X[i] += V[i] * h; }
      const x = X, squash = Math.min(1.35, Math.max(0.4, x[AT.squash]));

      root.position.set(g.x, 0, g.z); root.rotation.y = g.yaw; figure.position.set(0, now.lift, now.ahead); figure.quaternion.setFromAxisAngle(UP, now.turn).multiply(q.setFromAxisAngle(ax.set(0, 0, 1), now.fall)); figure.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));

      // trunk
      A.fromArray(x, AT.hip); euler(qp, x[AT.bend] * 0.4, x[AT.twist] * 0.55, x[AT.tilt] * 0.6); euler(qc, x[AT.bend], x[AT.twist], x[AT.tilt]); euler(qh, x[AT.nod] + x[AT.bend] * 0.3, x[AT.look] + x[AT.twist] * 0.12, x[AT.roll] + x[AT.tilt] * 0.4);
      place(n.pelvis, A, qp); chest.set(0, 0.19, 0).applyQuaternion(qp).add(A); place(n.chest, chest, qc); neck.set(0, 0.73, 0).applyQuaternion(qc).add(chest); place(n.head, neck, qh); place(n.wig, neck, qh);
      if (plates[0].on) place(n.plate0, neck, qh); if (plates[1].on) place(n.plate1, A, qp); if (plates[2].on) place(n.plate2, chest, qc);

      // the bow; its limbs give, and at the very end shut
      bowAt.fromArray(x, AT.bow); aim.fromArray(x, AT.aim); up.fromArray(x, AT.up); if (B.crossVectors(aim, up).lengthSq() > 0.02) basis(qb, up, aim); up.set(0, 1, 0).applyQuaternion(qb); aim.set(0, 0, 1).applyQuaternion(qb);
      const pull = Math.max(0, x[AT.pull]), flex = 0.02 + 0.3 * pull + 1.5 * x[AT.fold]; place(n.bow, bowAt, qb); place(n.limbT, bowAt, qb, TOP); place(n.limbB, bowAt, qb, BOTTOM);
      n.limbT.quaternion.multiply(q.setFromAxisAngle(ax.set(1, 0, 0), -flex)); n.limbB.quaternion.multiply(q.setFromAxisAngle(ax, flex));
      nockT.copy(NT).applyQuaternion(n.limbT.quaternion).add(n.limbT.position); nockB.copy(NB).applyQuaternion(n.limbB.quaternion).add(n.limbB.position); nock.lerpVectors(nockT, nockB, 0.49).addScaledVector(aim, -0.7 * pull);
      const torn = g.act === 'open' || g.act === 'stunned' || g.act === 'beaten'; string.torn = damp(string.torn, torn ? 1 : 0, torn ? 16 : 22, dt); if (changed && g.act === 'strike') string.ring = g.blow === 'heavy' ? 0.3 : 0.19;
      string.set(nockT, nockB, nock, aim, dt);
      grip.copy(bowAt).addScaledVector(up, -0.17);

      // arms: what the hand holds, then where its wrist must be
      for (const s of sides) {
        A.set(0.35 * s.e, 0.5, 0).applyQuaternion(qc).add(chest); let palm = false;
        if (s.e > 0) { B.copy(grip); v3.copy(up); }
        else {
          const on = clamp01(x[AT.on]), saw = clamp01(x[AT.saw]); B.fromArray(x, AT.hand); v3.copy(UP); if (on > 0) { B.lerp(nock, on); v3.lerp(up, on); }
          // the stroke: a long one for each beat, a tremolo at the end of a line
          const bt = t * 2, line = bt % 16 > 13.5, stroke = line ? Math.sin(bt * Math.PI * 4) * 0.12 + 0.1 : Math.sin(bt * Math.PI) * 0.3; stick.set(-0.8, -0.42, 0.42).addScaledVector(up, -stick.dot(up) * 0.35).normalize();
          if (saw > 0) { C.copy(bowAt).addScaledVector(up, -0.42).addScaledVector(aim, -0.47); B.lerp(C.addScaledVector(stick, 0.62 + stroke), saw); v3.lerp(stick, saw); }
          palm = x[AT.palm] > 0.5 && on < 0.3 && saw < 0.4; right.copy(B);
        }
        D.subVectors(B, A); if (s.e > 0 || !palm) { D.addScaledVector(v3.normalize(), -D.dot(v3)); if (D.lengthSq() < 1e-4) D.copy(aim); D.normalize(); basis(q, v3, D); } else { D.normalize(); basis(q, v3.set(-0.25 * s.e, 1, 0.1), D); D.set(0, 0, 1).applyQuaternion(q); }
        s.fist.position.copy(B); s.fist.quaternion.copy(q); s.open.position.copy(B); s.open.quaternion.copy(q); s.fist.scale.setScalar(palm ? 0 : 1.12); s.open.scale.setScalar(palm ? 1.25 : 0); B.addScaledVector(D, -WRIST);
        A.addScaledVector(C.subVectors(B, A).normalize(), 0.06); if (s.e > 0) v0.set(0.9, -0.75, -0.25); else v0.set(-1, x[AT.elbow], -0.5); limb(s.upper, s.fore, A, B, UPPER, FORE, v0);
      }
      // legs
      for (const s of sides) {
        const f = s.e > 0 ? AT.footL : AT.footR, out = x[AT.out], toe = x[s.e > 0 ? AT.toeL : AT.toeR]; A.set(0.22 * s.e, -0.05, 0).applyQuaternion(qp).add(n.pelvis.position); B.fromArray(x, f); B.y += ANKLE; v0.set(s.e * out * 1.15, 0.95, 0.55); limb(s.thigh, s.shin, A, B, THIGH, SHIN, v0);
        s.foot.position.copy(B); s.foot.scale.setScalar(1.12); s.foot.quaternion.setFromAxisAngle(UP, s.e * (0.18 + 0.45 * Math.max(0, out))).multiply(q.setFromAxisAngle(ax.set(1, 0, 0), -toe));
      }
      // antennae and coat tails lag behind the head and the hips
      A.copy(neck).applyMatrix4(m.compose(figure.position, figure.quaternion, figure.scale)); if (fresh) before.copy(A); const h = Math.max(dt, 1 / 240); C.subVectors(A, before).divideScalar(h).clampLength(0, 9); before.copy(A); lastX = g.x; lastZ = g.z;
      const sx = swayX.to(-C.z * 0.09 + C.y * 0.05, Math.min(dt, 0.05)), sz = swayZ.to(C.x * 0.1, Math.min(dt, 0.05)), ct = coat.to(Math.min(0.9, Math.max(-0.4, -C.y * 0.16 + C.z * 0.1)), Math.min(dt, 0.05)), tl = tail.to(C.x * 0.1, Math.min(dt, 0.05));
      for (const s of sides) {
        A.set(0.15 * s.e, 0.76, 0.06).applyQuaternion(qh).add(neck); q.copy(qh);
        for (let i = 0; i < 5; i++) { const a = s.ant[i], wave = 0.05 * Math.sin(t * 2.3 + i * 0.9 + s.e); q.multiply(q2.setFromAxisAngle(ax.set(1, 0, 0), i ? -x[AT.back] * 0.3 + x[AT.curl] * (0.35 + 0.35 * i) * 0.9 + sx * 0.4 + wave : -x[AT.back] - 0.3 + sx * 0.4)); q.multiply(q2.setFromAxisAngle(ax.set(0, 0, 1), i ? -s.e * x[AT.curl] * 0.75 + sz * 0.35 : -s.e * x[AT.spread] + sz * 0.4)); a.position.copy(A); a.quaternion.copy(q); a.scale.set(1.15, 1.05, 1.15); A.add(H.set(0, 0.315, 0).applyQuaternion(q)); }
        A.set(0.1 * s.e, 0.06, -0.2).applyQuaternion(qp).add(n.pelvis.position); const hang = 0.3 + ct - x[AT.bend] * 0.1; q.setFromAxisAngle(UP, x[AT.twist] * 0.55).multiply(q2.setFromAxisAngle(ax.set(1, 0, 0), hang)).multiply(q2.setFromAxisAngle(ax.set(0, 0, 1), s.e * 0.16 + tl)); place(s.tailA, A, q); A.add(H.set(0, -0.41, 0).applyQuaternion(q)); q.multiply(q2.setFromAxisAngle(ax.set(1, 0, 0), ct * 0.9 - 0.1 + 0.05 * Math.sin(t * 2 + s.e))); place(s.tailB, A, q);
      }

      // the arrow: fiddlestick, on the string, or stuck in his violin
      if (stuck > 0 && (g.act === 'warn' || g.act === 'stunned' || g.act === 'open' || (g.act === 'idle' && g.since > 0.35))) stuck = 0;
      const warn = g.act === 'warn', heavy = g.blow === 'heavy', until = warn ? Math.max(0, g.left - BLOW[g.blow ?? 'arrow'].fly) : 9, want = stuck ? 1.1 : warn ? (heavy ? 0.3 + 0.95 * ease(clamp01(g.k * 1.15)) : 1.12) : g.act === 'idle' && v.state !== 'lost' && x[AT.saw] > 0.5 && string.torn < 0.5 ? 0.95 : 0, gone = (changed && g.act === 'strike') || g.act === 'strike' || fresh;
      if (changed && warn && heavy) arrowSize = Math.min(arrowSize, 0.25); arrowSize = gone && !stuck ? 0 : damp(arrowSize, want, warn ? 26 : 16, dt); const shown = arrowSize > 0.03; hot = damp(hot, until < 0.11 ? 1 : 0, 40, dt);
      if (shown || frames < 3) {
        held.big = stuck ? false : warn && heavy; const back = -(warn && heavy ? ARROW.nockBig : ARROW.nock) * Math.max(0.02, arrowSize);
        if (stuck) { arrowAt.copy(bowAt).addScaledVector(up, 0.32).addScaledVector(aim, 0.16); arrowQ.copy(qb).multiply(q.setFromAxisAngle(ax.set(1, 0, 0), Math.PI - 0.35 + 0.1 * Math.sin(t * 60) * Math.max(0, 1 - g.hurt.since / 500))); }
        else { const saw = clamp01(x[AT.saw]) * (1 - clamp01(x[AT.on])); arrowQ.copy(qb); arrowAt.copy(nock).addScaledVector(aim, back); if (saw > 0.02) { H.copy(stick).negate(); basis(q, UP, H); ay.copy(H); az.set(0, 1, 0).addScaledVector(ay, -ay.y).normalize(); ax.crossVectors(az, ay); q.setFromRotationMatrix(m.makeBasis(ax, az, ay)); arrowQ.slerp(q, saw); C.copy(right).addScaledVector(stick, -back + 0.12); arrowAt.lerp(C, saw); } }
        held.root.position.copy(arrowAt); held.root.quaternion.copy(arrowQ); held.size(frames < 3 ? 1e-4 : arrowSize); held.light.visible = warn || frames < 3; held.u.uColor.value.copy(stuck ? BLUE : warn ? DANGER : CREAM); held.u.uHot.value = hot; held.u.uTurn.value = stuck ? 0.4 : held.u.uTurn.value + dt * (warn ? (heavy ? 1.5 + 7 * g.k : 1) : 0); held.u.uPulse.value = 0.7 + 0.45 * clamp01(g.k) + (heavy ? 0.12 : 0.05) * Math.sin(t * 38) + hot * 0.2;
        tip.copy(arrowAt).addScaledVector(aim, (heavy ? ARROW.tipBig : ARROW.tip) * 0.5 * arrowSize);
      } else tip.copy(bowAt).addScaledVector(aim, 0.12);
      held.root.visible = shown || frames < 3;

      // light: what he is about to do is seen in his eye, his lamps and his string
      const danger = warn ? ease(g.since / 0.1) : g.act === 'strike' ? 1 - clamp01(g.since / 0.12) : 0, glow = body.glow; glow.copy(CALM).lerp(DANGER, danger).lerp(WHITE, hot); if (off) glow.multiplyScalar(0.35);
      string.mesh.material.color.copy(STRING).lerp(DANGER, danger).lerp(WHITE, Math.max(hot, clamp01(string.ring * 8))); string.width = 0.013 + 0.006 * danger + 0.01 * hot;
      const e = body.visor.material.uniforms; e.uColor.value.copy(glow); if (off) e.uColor.value.copy(CALM); e.uSize.value.set(x[AT.wide], Math.max(0.02, x[AT.tall])); e.uLid.value = Math.max(0, x[AT.lid]); e.uAngry.value = x[AT.angry]; e.uSmile.value = smile; e.uPupil.value = x[AT.pupil]; e.uOff.value = off;
      const blink = g.act !== 'warn' && (t % 2.9) < 0.1 ? 0.2 : 1; e.uSize.value.y *= blink; e.uLook.value.set(x[AT.eyeX] + (dizzy ? 0 : Math.max(-0.1, Math.min(0.1, -(x[AT.look] + now.turn * 0.6) * 0.16))), x[AT.eyeY] + (dizzy ? 0 : Math.max(-0.03, Math.min(0.03, (x[AT.nod] + x[AT.bend] * 0.3) * 0.06 - 0.008))));
      const small = g.hurt.by === 'burst' && g.hurt.power < 0.6, white = 1 - g.hurt.since / (small ? 85 : 130); body.flash.value = white > 0 ? Math.min(1, 1.6 * white) * (small ? 0.35 : 0.4 + 0.12 * Math.min(1, g.hurt.power)) : 0;
      // notes instead of stars
      for (let i = 0; i < 4; i++) { const a = t * 3.4 + i * Math.PI / 2, o = notes[i], k = damp(o.scale.x, dizzy ? 1.25 : 0, 14, fresh ? 1 : dt); o.scale.setScalar(k < 0.01 ? 0 : k); if (k > 0.01) { o.position.copy(neck).add(H.set(Math.cos(a) * 0.72, 0.98 + 0.09 * Math.sin(a * 2 + i), Math.sin(a) * 0.5)); o.quaternion.setFromAxisAngle(ax.set(0, 0, 1), 0.3 * Math.sin(t * 5 + i)); } }

      // armour that is off flies, falls, bounces and is gone
      while (shownPlates > g.plates && shownPlates > 0) flyOff(--shownPlates, g); if (shownPlates < g.plates) { shownPlates = g.plates; plates.forEach((p, i) => plateHome(p, i < g.plates)); }
      root.updateMatrix(); loose.matrix.copy(root.matrix).invert(); loose.matrixWorldNeedsUpdate = true;
      for (const p of plates) if (p.fly >= 0) {
        p.fly += dt; const b = p.bone; p.speed.y -= 15 * dt; b.position.addScaledVector(p.speed, dt); if (b.position.y < 0.14 && p.speed.y < 0) { b.position.y = 0.14; p.speed.y *= -0.45; p.speed.x *= 0.6; p.speed.z *= 0.6; p.spin.multiplyScalar(0.55); }
        b.quaternion.premultiply(q.setFromAxisAngle(H.copy(p.spin).normalize(), p.spin.length() * dt)); b.scale.setScalar((1.06 + 0.5 * ease(p.fly / 0.15)) * (1 - ease((p.fly - 1.3) / 0.35))); if (p.fly > 1.7) plateHome(p, false);
      }
      fresh = false; frames++; root.updateMatrixWorld(true);
      if (warn) { rig.point('weapon', leaving.at); leaving.on = true; } else if (g.act !== 'strike') leaving.on = false;
    },
  };
  const off0 = { lift: 0, ahead: 0, turn: 0, fall: 0 };
  return rig;
};
export default make;
