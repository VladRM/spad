/**
 * Poses of the Beetle: lists of numbers in his own space (+z ahead, +x = right on the screen while he faces the hero). The hammer is laid first, arms and legs follow it.
 * Every pose is written for a blow that comes from the right of the screen; `m` is its mirror image.
 */
const FIELDS = {
  hip: 3, /** forward, to +x, sideways towards +x */ bend: 1, twist: 1, tilt: 1,
  /** Hammer: the point held, where its head is, where the striking face looks; place of each hand on the handle (hand 0 is the one at +x). */
  grip: 3, dir: 3, face: 3, u: 2, /** weight of a hand that has let go, and where it is */ free: 2, hand0: 3, hand1: 3,
  foot0: 3, foot1: 3, /** toes up */ toe: 2,
  nod: 1, look: 1, cock: 1, /** the whole figure: turn, backwards somersault, metres ahead and up, 1 = not squashed; share of a longer way to the hero */ turn: 1, pitch: 1, ahead: 1, lift: 1, squash: 1, lunge: 1,
  /** wing cases 0..1, wings 0..1, lids (0 open .. 1.2 shut), where he looks, brow up, mouth 0..1, spiral instead of a pupil, small legs busy */ shell: 1, wing: 1, lid: 1, low: 1, eyeX: 1, eyeY: 1, brow: 1, jaw: 1, dizzy: 1, mini: 1,
} as const;
type Field = keyof typeof FIELDS;
export const AT = {} as Record<Field, number>;
let count = 0; for (const f in FIELDS) { AT[f as Field] = count; count += FIELDS[f as Field]; }
export const SIZE = count;
export type Pose = Float64Array;
export interface Both { p: Pose; m: Pose }
type Words = Partial<Record<Field, number | readonly number[]>>;

const PAIRS: [Field, Field][] = [['hand0', 'hand1'], ['foot0', 'foot1']], FLIP: Field[] = ['twist', 'tilt', 'look', 'cock', 'turn', 'eyeX'];
function mirror(p: Pose): Pose {
  const m = p.slice(); for (const f of ['hip', 'grip', 'dir', 'face'] as const) m[AT[f]] = -p[AT[f]]; for (const f of FLIP) m[AT[f]] = -p[AT[f]];
  for (const [a, b] of PAIRS) for (let i = 0; i < 3; i++) { const s = i ? 1 : -1; m[AT[a] + i] = s * p[AT[b] + i]; m[AT[b] + i] = s * p[AT[a] + i]; }
  for (const f of ['u', 'free', 'toe'] as const) { m[AT[f]] = p[AT[f] + 1]; m[AT[f] + 1] = p[AT[f]]; } return m;
}
function make(base: Both | null, w: Words): Both { const p = base ? base.p.slice() : new Float64Array(SIZE); for (const f in w) { const v = w[f as Field]!, o = AT[f as Field]; if (typeof v === 'number') p[o] = v; else p.set(v, o); } return { p, m: mirror(p) }; }
/** out may be a or b. A hammer that has to point the other way swings round outside him, not through its own middle. */
export function mixInto(out: Pose, a: Pose, b: Pose, k: number) {
  const o = AT.dir, turned = -(a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2]), out_ = turned > 0 ? 4 * k * (1 - k) * Math.min(1, turned * 1.4) * (a[AT.grip] + b[AT.grip] < 0 ? -1 : 1) : 0;
  for (let i = 0; i < SIZE; i++) out[i] = a[i] + (b[i] - a[i]) * k; out[o] += out_; return out;
}

// ───────────────────────── standing
/** Hammer upright beside him like a good dog, the other fist on his hip. */
export const IDLE = make(null, {
  hip: [0, 0.74, 0], bend: 0.04, twist: -0.12, tilt: 0.03, grip: [-0.98, 1.22, 0.82], dir: [-0.2, 0.97, -0.02], face: [0.25, 0, 1], u: [0.4, 0], free: [1, 0], hand0: [0.98, 1.2, 0.95], hand1: [-1, 1, 0.6],
  foot0: [0.46, 0, 0.12], foot1: [-0.46, 0, 0.02], squash: 1, shell: 0.06, lid: 0.68, low: 0.2, look: 0,
});
/** Pats it on the head. */
export const PAT = make(IDLE, { twist: -0.4, tilt: -0.05, grip: [-1.36, 0.92, 0.9], dir: [-0.06, 1, 0.02], hand0: [-0.62, 1.86, 1.32], look: -0.3, cock: -0.2, eyeX: -0.8, eyeY: 0, lid: 0.72, low: 0.55, nod: -0.1 });
export const PROUD = make(IDLE, { hip: [0, 0.8, 0.05], bend: -0.24, hand0: [1.1, 1.12, 0.55], shell: 0.55, lid: 0.35, brow: 0.4, nod: 0.2, jaw: 0.5 });

// ───────────────────────── blows: `pre` = the way there leads through it, `wind` = held, `hit` = the moment it touches, `end` = where the force carries him
export interface Blow3 { pre: Both; wind: Both; hit: Both; end: Both; /** seconds before the touch at which it comes down */ quick: number }
const slamHit = make(IDLE, {
  hip: [0, 0.62, 0.35], bend: 0.72, twist: 0, tilt: 0, grip: [0, 1.17, 1.5], dir: [0, -0.27, 1], face: [0, -1, -0.3], u: [0.12, -0.36], free: [0, 0], foot0: [0.6, 0, 0.62], foot1: [-0.6, 0, -0.1], nod: -0.5, lunge: 1, shell: 0.5, lid: 0.55, low: 0.2, jaw: 0.9, squash: 0.94,
});
export const SLAM: Blow3 = {
  quick: 0.14,
  pre: make(IDLE, { hip: [0.12, 0.56, 0.05], bend: 0.42, twist: 0.35, tilt: 0.12, grip: [0.55, 0.95, 0.95], dir: [0.85, 0.12, 0.45], face: [-0.4, 0.1, 1], u: [0.12, -0.36], free: [0, 0], lid: 0.8, foot0: [0.6, 0, 0.1], foot1: [-0.55, 0, 0.05] }),
  wind: make(IDLE, {
    hip: [-0.06, 0.84, -0.22], bend: -0.26, twist: 0.08, tilt: 0.07, grip: [-0.16, 2.84, 0.5], dir: [0.95, 0.27, -0.1], face: [0.02, 0.1, 1], u: [0.62, -0.44], free: [0, 0], foot0: [0.5, 0.1, 0.12], foot1: [-0.5, 0.1, -0.1], toe: [-0.5, -0.5],
    nod: 0.3, shell: 0.75, wing: 0.7, lid: 0.32, low: 0.35, brow: -0.2, jaw: 0.35,
  }),
  hit: slamHit, end: make(slamHit, { grip: [0, 1.06, 1.54], hip: [0, 0.6, 0.4], bend: 0.8, squash: 0.9, shell: 0.75, jaw: 0.4 }),
};
const quakeHit = make(IDLE, {
  hip: [0, 0.52, -0.1], bend: 0.36, twist: 0, tilt: 0, grip: [-0.42, 1.78, 1.15], dir: [0.26, -0.96, 0.08], face: [0, 0, 1], u: [0.66, 0.3], free: [0, 0], foot0: [0.78, 0, 0.12], foot1: [-0.78, 0, 0.12], nod: -0.2, squash: 0.8, shell: 0.95, lid: 0.9, low: 0.6, jaw: 0.6,
});
/** He takes off with wings that were made for somebody much smaller. */
export const QUAKE: Blow3 = {
  quick: 0.15,
  pre: make(IDLE, { hip: [0, 0.42, -0.1], bend: 0.42, twist: 0, grip: [-0.42, 1.78, 1.1], dir: [0.26, -0.96, 0.08], face: [0, 0, 1], u: [0.66, 0.3], free: [0, 0], foot0: [0.72, 0, 0.1], foot1: [-0.72, 0, 0.1], squash: 0.84, shell: 0.5, lid: 0.7, nod: -0.1 }),
  wind: make(IDLE, {
    hip: [0, 0.76, -0.12], bend: 0.22, twist: 0, tilt: 0, grip: [-0.24, 1.32, 1.16], dir: [0.16, -0.98, 0.04], face: [0, 0, 1], u: [0.5, 0.16], free: [0, 0], foot0: [0.86, 0.42, 0.5], foot1: [-0.86, 0.42, 0.5], toe: [0.5, 0.5], lift: 0.7, squash: 1.0, shell: 1, wing: 1, lid: 0.1, low: 0.45, brow: 0.3, jaw: 0.25, nod: -0.05,
  }),
  hit: quakeHit, end: make(quakeHit, { squash: 0.88, hip: [0, 0.58, -0.05], bend: 0.25, shell: 0.6 }),
};
const spinHit = make(IDLE, {
  hip: [-0.22, 0.7, 0], bend: 0.02, twist: 0.35, tilt: -0.26, grip: [1.42, 1.32, 0.12], dir: [1, 0.02, 0], face: [0, 0, 1], u: [0.06, -0.38], free: [0, 0], foot0: [0.62, 0, 0], foot1: [-0.5, 0, 0], turn: -Math.PI / 2, lunge: 1, shell: 0.6, lid: 0.6, low: 0.5, jaw: 0.8, squash: 1.03,
});
export const SPIN: Blow3 = {
  quick: 0.22,
  pre: make(IDLE, { hip: [0.15, 0.62, 0.05], bend: 0.25, twist: -0.35, tilt: 0.12, grip: [-0.1, 1.05, 1.2], dir: [0.75, 0.3, 0.6], face: [-0.5, 0, 1], u: [0.1, -0.35], free: [0, 0], lid: 0.8 }),
  wind: make(IDLE, {
    hip: [-0.32, 0.62, 0], bend: 0.16, twist: 0.62, tilt: -0.34, grip: [1.28, 1.42, 0.3], dir: [1, 0.06, -0.12], face: [0.1, 0, 1], u: [0.06, -0.38], free: [0, 0], foot0: [0.86, 0.02, 0.05], foot1: [-0.66, 0, 0.1], toe: [0.35, 0], look: -0.55, cock: 0.12, shell: 0.35, lid: 0.62, low: 0.45, eyeX: -0.2, jaw: 0.15,
  }),
  hit: spinHit, end: make(spinHit, { turn: -Math.PI * 2, lunge: 0.4 }),
};

// ───────────────────────── after a miss
/** Pulls at the hammer with his whole weight; the hammer itself stays where `SLAM.end` left it. */
export const TUG = make(SLAM.end, { hip: [0, 0.6, -0.12], bend: -0.34, foot0: [0.5, 0, 0.75], foot1: [-0.5, 0, 0.7], toe: [0.35, 0.35], u: [-0.18, -0.5], nod: 0.25, squash: 1.05, shell: 1, wing: 1, lid: 1.15, low: 0.9, jaw: 0.3, brow: -0.2 });
/** One foot on the head of the hammer. */
export const TUG2 = make(TUG, { foot0: [0.18, 0.72, 1.55], toe: [0.9, 0.3], tilt: -0.2, hip: [-0.12, 0.72, -0.05] });
export const POP = make(IDLE, { hip: [0, 0.62, -0.4], bend: -0.5, grip: [-0.3, 1.9, 0.9], dir: [-0.2, 0.95, 0.4], face: [0, -0.3, 1], u: [0.1, -0.3], free: [0, 0], foot0: [0.55, 0.25, 0.4], foot1: [-0.5, 0, -0.35], toe: [0.6, 0], lid: 0, brow: 0.8, jaw: 0.8, shell: 0.4 });
/** Everything still goes round, except him. */
export const REEL = make(IDLE, { hip: [0.05, 0.62, -0.05], bend: 0.22, twist: 0.2, grip: [0.95, 1.05, 0.55], dir: [0.75, -0.55, 0.3], face: [0, 0, 1], u: [0, 0], free: [0, 1], hand0: [1, 1, 0.5], hand1: [-1.35, 1.75, 0.6], foot0: [0.55, 0, -0.1], foot1: [-0.62, 0, 0.25], dizzy: 1, lid: 0.25, low: 0, jaw: 0.5, brow: 0.4, shell: 0.3 });
export const SORRY = make(IDLE, { hip: [0, 0.58, -0.15], bend: 0.2, twist: 0, grip: [-0.95, 1.0, 0.7], dir: [-0.5, -0.4, 0.7], face: [0, -1, -0.3], free: [1, 0], hand0: [0.12, 2.02, 1.0], look: 0, nod: -0.2, squash: 0.92, lid: 0, low: 0, brow: 1, jaw: 0.55, shell: 0.0 });

// ───────────────────────── tired, dizzy, offended
/** On his bottom, legs out, leaning on the hammer, fanning himself. */
export const SIT = make(IDLE, {
  hip: [0.02, 0.36, -0.2], bend: 0.12, twist: 0, tilt: -0.1, grip: [-1.05, 1.84, 0.7], dir: [0.02, -1, 0.02], face: [0.3, 0, 1], u: [0, 0.1], free: [1, 0], hand0: [0.85, 1.75, 1.05], foot0: [0.55, 0.05, 0.82], foot1: [-0.55, 0.05, 0.82], toe: [1.15, 1.15],
  nod: 0.05, cock: -0.12, squash: 0.95, shell: 0.35, lid: 0.72, low: 0.1, jaw: 0.9, brow: 0.5, eyeY: 0.3,
});
export const DAZE = make(IDLE, { hip: [0, 0.66, 0], bend: 0.06, grip: [-1.1, 1.55, 0.6], dir: [-0.42, -0.85, 0.25], face: [0.2, 0, 1], u: [0, 0], free: [1, 0], hand0: [1.4, 1.35, 0.45], foot0: [0.55, 0, 0.1], foot1: [-0.55, 0, -0.05], dizzy: 1, lid: 0.12, low: 0, jaw: 0.7, brow: 0.6, shell: 0.45 });
/** Arms akimbo, nose in the air, one eye for the friend who did it. */
export const HUFF = make(IDLE, { hip: [0, 0.76, 0], bend: -0.16, tilt: 0, grip: [-1.12, 1.84, 0.62], dir: [0.0, -1, 0.0], face: [0.2, 0, 1], u: [0, 0.1], free: [1, 0], hand0: [1.02, 1.05, 0.7], nod: 0.35, lid: 0.62, low: 0.2, brow: -0.1, jaw: 0.2, shell: 0.35 });

// ───────────────────────── struck
/** From above: an accordion; the helmet sits on the eye. */
export const FLAT = make(IDLE, { hip: [0, 0.4, 0], bend: 0.3, twist: 0, squash: 0.55, grip: [-1.35, 0.95, 0.5], dir: [-0.95, 0.12, 0.3], face: [0, -1, 0.2], u: [0, 0], free: [1, 0], hand0: [1.6, 0.7, 0.6], foot0: [0.85, 0, 0.25], foot1: [-0.85, 0, 0.25], nod: -0.3, lid: 1.2, low: 0.9, jaw: 1, brow: -0.6, shell: 1, mini: 1 });
/** Legs cut away: he sits in the air for a moment. */
export const TRIP = make(IDLE, { hip: [0, 0.72, -0.25], bend: 0.05, pitch: -0.55, lift: 0.35, grip: [-1.3, 1.75, 0.6], dir: [-0.6, 0.8, 0.1], u: [0, 0], free: [1, 0], hand0: [1.5, 2.0, 0.5], foot0: [0.42, 0.72, 1.05], foot1: [-0.42, 0.95, 0.95], toe: [1.0, 1.2], nod: 0.35, lid: 0, low: 0, brow: 1, jaw: 1, shell: 0.8, wing: 0.6, mini: 1 });
export const BUMP = make(SIT, { hip: [0, 0.32, -0.3], squash: 0.78, bend: 0.28, grip: [-1.2, 1.05, 0.5], dir: [-0.8, 0.5, 0.2], hand0: [1.2, 0.75, 0.5], free: [1, 0], lid: 1.1, low: 0.8, jaw: 0.7 });
/** From the side: one leg up, arms like a windmill. */
export const WHIRL = make(IDLE, { hip: [0.22, 0.7, -0.1], bend: 0.05, twist: 0.5, tilt: 0.42, grip: [1.15, 1.95, 0.4], dir: [0.8, 0.55, 0], face: [0, 0, 1], u: [0, 0], free: [0, 1], hand1: [-1.0, 2.35, 0.5], foot0: [0.42, 0, 0], foot1: [-0.85, 0.42, 0.15], toe: [0, 0.7], cock: -0.3, lid: 0, low: 0.1, brow: 0.9, jaw: 1, shell: 0.7, wing: 0.4, mini: 1 });
/** Thrown back on his heels, arms up, rings like a bell. */
export const REAR = make(IDLE, { hip: [0, 0.7, -0.4], bend: -0.62, twist: 0, grip: [-1.15, 2.2, -0.05], dir: [-0.6, 0.75, -0.35], u: [0, 0], free: [1, 0], hand0: [1.25, 2.3, 0.05], foot0: [0.5, 0.35, 0.45], foot1: [-0.45, 0, -0.1], toe: [1, 0.3], nod: 0.4, lid: 0, low: 0, brow: 1, jaw: 1, shell: 0.9, wing: 0.5, mini: 1 });
/** On his back like a beetle; everything that can paddle, paddles. */
export const BACK = make(IDLE, { hip: [0, 0.78, 0], bend: 0.1, pitch: -Math.PI / 2 - 0.12, lift: 0.02, grip: [-1.5, 1.5, 0.2], dir: [-0.9, 0.35, -0.3], u: [0, 0], free: [1, 1], hand0: [1.15, 2.1, 1.05], hand1: [-1.15, 2.1, 1.05], foot0: [0.5, 0.42, 0.75], foot1: [-0.5, 0.42, 0.75], toe: [0.4, 0.4], nod: -0.7, lid: 0, low: 0.3, brow: 1, jaw: 0.8, shell: 0.45, mini: 1 });
/** The hero is down: he shows him his hammer. */
export const CHEER = make(PROUD, { hip: [0, 0.82, 0], bend: -0.22, grip: [-0.85, 2.35, 0.45], dir: [-0.3, 0.95, 0], hand0: [1.15, 2.3, 0.5], lid: 0.7, low: 0.85, jaw: 0.8, shell: 0.8, wing: 0.5 });
