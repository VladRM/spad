/**
 * The hero over the clouds: copied from src/garzi/art/hero.ts, where he is explained; new here are the two figures in which dodge and blow are one (`fly`, `slip`: LEAP_UP .. , LIE ..) and a run on the spot (`speed`), because on the dragon's back the back moves under him.
 * The hero of the duels: the little robot knight of the boss fight (same model, act/hero.glb), with a motion of his own. Seen from behind at 3 m, so every move is one big silhouette.
 *
 * One pose is a list of numbers (KEYS), written whole by every act from its own clock (h.since), so a move answers on the very next picture and stands still in a hit-stop;
 * what is left of the pose before fades out within 50-170 ms of the fight's time (`off`; hands and blade apart, the blade turning on a sphere), so any order of moves blends. The moment of every blow comes from tuning.ts.
 * At that moment the blade is turned into the guard where he really stands (`aim`), and wherever the figure tumbles its tip stays above the floor (`skim`).
 * While he does nothing special the sword copies the player's angle in a plane parallel to the picture; `live` says how much.
 * All is computed for a right-handed hero looking along -z; for the left hand the figure is mirrored. Bones, blade, shield, cape, dust: hero-parts.ts.
 */
import { Euler, Group, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { bump, clamp01, damp, ease, lerp, loadModel, springy, srgb } from '../../comun/load.ts';
import { BLADE } from '../../comun/frame.ts';
import type { GuardsHeroRig } from '../../garzi/look.ts';
import { BURST, HERO, NICK, RIPOSTES, SPECIAL } from '../../garzi/tuning.ts';
import type { Blow, GuardsView as View, GuardView, HeroAct as Act, HeroView, Kind } from '../../garzi/types.ts';
import { face, fuse, grab, lim, makeBlade, makeBones, makeCape, makeDust, makeShield } from '../../garzi/art/hero-parts.ts';

/** fly: up to his crest, sword over the head, then one wheel of light through it and down again. slip: flat under his belly, the blade up in it. `wait`: he hangs there until the blow comes. */
export type HeroAct = Act | 'fly' | 'slip' | 'kneel';
export interface FlyHero extends Omit<HeroView, 'act'> { act: HeroAct; /** the blow: seconds since it landed (< 0: it has not) */ cut: number; /** units/s under his feet */ speed: number }
export type GuardsView = Omit<View, 'hero'> & { hero: FlyHero };
export interface HeroRig extends Omit<GuardsHeroRig, 'update'> { update(v: GuardsView, t: number, dt: number): void }

/** Seconds after the impact: the blade begins to go down; is down. */
export const CLEAVE_AT = [0.15, 0.34] as const;
const RAD = Math.PI / 180, TAU = Math.PI * 2, GRIP = 0.19;
const wrapDeg = (a: number) => ((a + 180) % 360 + 360) % 360 - 180;

// ───────────────────────── poses
/**
 * h: hips (offset, then pitch yaw roll; pitch < 0 leans towards the guard, yaw > 0 turns left). c: chest on the hips. n: head, as seen by the world.
 * r: sword hand, l: free hand, both from the foot of the chest (y 0.76), axes of the hero. d: direction of the blade. p, q: where the right, left elbow points.
 * two: the free hand holds the handle too. a, b: right, left foot (x, height, z, pitch, yaw). live: share of the player's own sword.
 * flip, spin, side: the whole figure turns about its middle (pitch, yaw, roll); tilt: rolls all of that once more, as the picture sees it. up: it leaves the floor. glad: happy eyes. tall: stretch (1) or squash (-1).
 */
const KEYS = ['hx', 'hy', 'hz', 'hp', 'hw', 'hr', 'cp', 'cw', 'cr', 'np', 'nw', 'nr', 'rx', 'ry', 'rz', 'dx', 'dy', 'dz', 'px', 'py', 'pz', 'lx', 'ly', 'lz', 'qx', 'qy', 'qz', 'two',
  'ax', 'ay', 'az', 'ap', 'aw', 'bx', 'by', 'bz', 'bp', 'bw', 'live', 'flip', 'spin', 'side', 'tilt', 'up', 'glad', 'tall'] as const;
type Key = typeof KEYS[number];
type Pose = Float64Array;
const I = Object.fromEntries(KEYS.map((k, i) => [k, i])) as Record<Key, number>, N = KEYS.length, TURNS = [I.flip, I.spin, I.side];
const def = (base: Pose | null, c: Partial<Record<Key, number>>): Pose => { const p = base ? base.slice() : new Float64Array(N); for (const k in c) p[I[k as Key]] = c[k as Key]!; return p; };

/** En garde: left foot in front, wide, knees bent. */
const READY = def(null, {
  hy: -0.1, hp: -0.1, hw: -0.34, cp: -0.1, cw: 0.2, np: 0.08, rx: 0.4, ry: 0.4, rz: -0.44, dx: 0.6, dy: 0.8, dz: -0.15, px: 0.8, py: -0.7, pz: 0.35,
  lx: -0.44, ly: 0, lz: -0.26, qx: -0.8, qy: -0.6, qz: 0.4, ax: 0.31, az: 0.16, aw: -0.7, bx: -0.28, bz: -0.17, bw: 0.18, live: 1,
});
/** Something is about to land / his moment has come: lower, weight on the toes, free hand in front. */
const TENSE = def(READY, { hy: -0.2, hp: -0.24, cp: -0.16, np: 0.12, lx: -0.5, ly: 0.14, lz: -0.3, ax: 0.36, ay: 0.03, ap: -0.3, bx: -0.33 });
/** Dash to the right; for the left the body and the legs are mirrored, the arms have their own numbers. */
const DASH = def(READY, { hx: 0.08, hy: -0.29, hp: -0.55, hw: -1.05, cp: -0.3, cw: 0.62, np: 0.02, nr: -0.18, ax: 0.6, ay: 0.06, az: -0.1, ap: 0.25, aw: -1.35, bx: -0.6, by: 0.15, bz: 0.08, bp: -1.1, bw: -1.2, live: 0.3, up: 0.1, tall: -0.3 });
const DASH_PUSH = def(DASH, { hx: -0.06, hy: -0.24, hp: -0.42, ax: 0.38, ay: 0.2, bx: -0.42, by: 0.05, bp: -0.7, up: 0, tall: 0.5 });
const DASH_END = def(DASH, { hx: -0.1, hy: -0.27, hp: -0.08, hw: -0.75, hr: 0.16, cp: -0.3, cw: 0.5, nr: 0.02, ax: 0.5, ay: 0, ap: 0, az: -0.06, aw: -1.1, bx: -0.34, by: 0.02, bp: -0.2, bw: -0.7, live: 0.8, up: 0, tall: -0.4 });
const SPRING = def(READY, { hy: 0.03, hp: -0.05, hw: -0.12, cp: 0.06, cw: 0.05, np: 0.25, ax: 0.15, ay: 0.03, az: 0.1, ap: -1, aw: -0.2, bx: -0.15, by: 0.02, bz: 0.14, bp: -1.05, bw: 0.1, lx: -0.5, ly: 0.62, lz: -0.12, qx: -1, qy: -0.2, qz: 0.1, live: 0.75, tall: 1 });
/** Knees up, one higher, arms wide. */
const TUCK = def(SPRING, { hy: -0.04, hp: -0.36, hw: -0.25, cp: -0.16, cw: 0.15, np: -0.05, ax: 0.34, ay: 0.5, az: -0.16, ap: -0.45, aw: -0.6, bx: -0.26, by: 0.42, bz: 0.28, bp: -1.35, bw: 0.3, lx: -0.68, ly: 0.42, lz: 0.02, tall: 0 });
const REACH = def(TUCK, { hy: -0.05, hp: -0.25, ax: 0.27, ay: 0.02, az: -0.06, ap: 0.2, bx: -0.25, by: 0.05, bz: 0.08, bp: -0.35, lx: -0.6, ly: 0.2, live: 0.9, tall: 0.5 });
const DUCK = def(READY, { hx: 0.03, hy: -0.42, hz: 0.1, hp: -0.8, hw: 0.12, cp: -0.42, cw: -0.12, np: -0.18, rx: 0.54, ry: 0.04, rz: -0.1, dx: 0.94, dy: 0.16, dz: 0.1, px: 0.5, py: 0.5, pz: 0.7,
  lx: -0.36, ly: -0.27, lz: -0.3, qx: -1, qy: 0.5, qz: 0.5, ax: 0.5, az: 0.06, aw: -0.95, bx: -0.26, by: 0.12, bz: 0.16, bp: -0.6, bw: 0.45, live: 0.1 });
/** Behind the shield: braced, back leg straight. */
const BRACE = def(READY, { hy: -0.15, hz: 0.02, hp: -0.2, hw: -0.1, cp: -0.14, cw: 0.06, np: 0.05, ax: 0.32, az: 0.27, ap: -0.15, ay: 0.02, aw: -0.5, bx: -0.3, bz: -0.2, bw: 0.2 });
const LUNGE_FLY = def(READY, { hy: -0.13, hz: -0.1, hp: -0.4, cp: -0.15, np: 0.15, lx: -0.55, ly: 0.12, lz: 0.22, qx: -0.6, qy: -0.3, qz: 1, ax: 0.2, ay: 0.12, az: -0.5, ap: 0.4, aw: -0.12, bx: -0.2, by: 0.12, bz: 0.46, bp: -1.1, bw: 0.3, live: 0, up: 0.06, tall: 0.5 });
const LUNGE = def(LUNGE_FLY, { hy: -0.27, hz: -0.14, hp: -0.42, ax: 0.26, ay: 0, az: -0.5, ap: 0, bx: -0.26, by: 0.09, bz: 0.4, bp: -0.75, up: 0, tall: -0.5 });
/** The other foot in front, tall, free hand high: the answer to LUNGE in a chain. */
const CROSS_FLY = def(LUNGE_FLY, { hy: -0.06, hp: -0.28, lx: -0.6, ly: 0.5, lz: 0.05, qx: -1, qy: -0.2, qz: 0.3, ax: 0.3, ay: 0.16, az: 0.4, ap: -1.1, aw: -0.6, bx: -0.16, by: 0.1, bz: -0.44, bp: 0.3, bw: 0.1 });
const CROSS = def(CROSS_FLY, { hy: -0.17, hz: -0.1, hp: -0.3, ax: 0.34, ay: 0.1, az: 0.36, ap: -0.8, bx: -0.24, by: 0, bz: -0.42, bp: 0, up: 0, tall: -0.2 });
const SPIN_IN = def(LUNGE_FLY, { hy: -0.05, hz: 0, hp: -0.12, cp: -0.05, np: 0, ax: 0.1, ay: 0.05, az: 0.06, ap: -0.7, bx: -0.12, by: 0.24, bz: 0.2, bp: -1, lx: -0.3, ly: 0.1, lz: -0.3, up: 0.12, tall: 0.6 });
const SPIN_OUT = def(LUNGE, { hy: -0.27, hz: -0.05, hp: -0.3, ax: 0.47, az: -0.16, aw: -0.55, bx: -0.45, by: 0.04, bz: 0.12, bp: -0.35, bw: 0.45, lx: -0.62, ly: 0.2, lz: 0.12 });
const LEAP = def(LUNGE_FLY, { hy: 0, hz: 0, hp: 0.12, cp: 0.22, np: 0.05, ax: 0.2, ay: 0.24, az: 0.22, ap: -1.1, bx: -0.18, by: 0.34, bz: 0.16, bp: -1.2, two: 1, up: 0.55, tall: 0.8 });
const CRASH = def(LUNGE, { hy: -0.36, hz: -0.1, hp: -0.55, cp: -0.3, ax: 0.36, az: -0.4, aw: -0.35, bx: -0.34, bz: 0.34, two: 1, tall: -1 });
/** Riposte `smash`: rolled up behind a wheel of light, then flat out over the blade. */
const WHEEL = def(BALL_(), { hp: -0.35, cp: -0.35, np: -0.5, two: 1, up: 0 });
const DIVE = def(CRASH, { hy: -0.22, hz: -0.16, hp: -0.42, cp: -0.2, ax: 0.38, ay: 0.03, az: -0.42, bx: -0.38, by: 0.16, bz: 0.42, bp: -1, tall: 0.4 });
/** `legs`: on his hip, one leg far in front, the free hand on the floor behind him. */
const SLIDE = def(READY, { hx: -0.1, hy: -0.45, hz: 0.02, hp: 0.5, hw: -0.85, hr: 0.1, cp: 0.04, cw: 0.3, np: 0.04, nr: 0.16, lx: -0.62, ly: -0.2, lz: 0.2, qx: -0.7, qy: 0.7, qz: 0.6, ax: 0.52, ay: 0.03, az: -0.46, ap: 0.6, aw: -0.85, bx: -0.3, by: 0, bz: -0.26, bp: -0.2, bw: 0.5, live: 0, tall: 0.2 });
/** `return`: arms burst apart and throw the shield; the sword drawn back; all of him behind the point. */
const SHOVE = def(READY, { hy: -0.12, hz: -0.16, hp: -0.34, hw: 0, cp: 0.05, cw: 0, np: 0.1, rx: 0.62, ry: 0.5, rz: -0.28, dx: 0.72, dy: 0.7, dz: 0.1, px: 1, py: -0.4, pz: 0.3, lx: -0.6, ly: 0.52, lz: -0.3, qx: -1, qy: -0.4, qz: 0.3, ax: 0.3, az: -0.34, bx: -0.32, by: 0.06, bz: 0.34, bp: -0.6, live: 0, tall: 0.8 });
const COCK = def(SHOVE, { hz: 0, hw: -0.7, cw: -0.35, cp: 0, rx: 0.42, ry: 0.36, rz: 0.24, dx: 0.12, dy: 0.24, dz: -1, px: 0.5, py: 0.2, pz: 1, lx: -0.22, ly: 0.42, lz: -0.55, ax: 0.3, az: 0.24, by: 0.14, bz: -0.3, bp: 0.35, tall: -0.3 });
const THRUST = def(LUNGE, { hy: -0.26, hz: -0.32, hp: -0.36, hw: 0.75, cp: -0.12, cw: 0.35, np: 0.1, rx: 0.3, ry: 0.42, rz: -0.72, dx: 0.12, dy: 0.24, dz: -0.96, px: 0.8, py: -0.5, pz: 0.2, lx: -0.55, ly: 0.52, lz: 0.42, qx: -0.6, qy: 0, qz: 1, ax: 0.22, az: -0.66, aw: 0, bx: -0.32, by: 0.05, bz: 0.62, bp: -0.6, bw: 0.7, tall: 0.6 });
/** Sending an arrow back: a batter, both hands, feet far apart. */
const BAT_IN = def(READY, { hy: -0.12, hp: -0.1, two: 1, ax: 0.34, az: 0.2, bx: -0.26, by: 0.2, bz: -0.3, bp: -0.2, live: 0, tall: 0.4 });
const BAT = def(BAT_IN, { hy: -0.26, hz: -0.14, hp: -0.2, ax: 0.42, ay: 0.08, az: 0.3, ap: -0.8, bx: -0.34, by: 0, bz: -0.4, bp: 0, tall: -0.4 });
/** The quick cut in a rush: a fencer on one toe, one hand behind his back. */
const NICK_IN = def(READY, { hy: -0.04, hp: -0.12, hw: -0.15, cw: 0.05, cp: -0.02, np: 0.08, lx: -0.16, ly: 0.02, lz: 0.3, qx: -1, qy: 0, qz: 0.4, ax: 0.14, ay: 0.03, az: -0.16, ap: -0.4, aw: -0.2, bx: -0.16, by: 0.1, bz: 0.26, bp: -0.9, live: 0, tall: 0.3 });
const NICK_OUT = def(NICK_IN, { hy: -0.12, hz: -0.06, ax: 0.18, ay: 0, az: -0.24, ap: 0, by: 0.2, bz: 0.34, tall: -0.2 });
const RAISE = def(READY, { hy: -0.02, hp: 0.06, hw: 0, cp: 0.14, cw: 0, np: 0.3, rx: 0.09, ry: 0.84, rz: -0.17, dx: 0.04, dy: 1, dz: 0.1, px: 1, py: -0.1, pz: 0.1, qx: -1, qy: -0.1, qz: 0.1, two: 1, ax: 0.36, az: 0.05, aw: -0.6, bx: -0.36, bz: -0.05, bw: 0.6, live: 0 });
const HEAVE = def(RAISE, { hy: 0.02, hp: 0.24, cp: 0.38, np: 0.1, ry: 0.78, rz: 0.02, dx: 0.12, dy: 0.62, dz: 0.8, ax: 0.26, ay: 0.2, az: 0.28, ap: -0.9, bx: -0.26, by: 0.32, bz: 0.22, bp: -1, up: 0.6, tall: 1 });
const SLAM = def(CRASH, { hy: -0.38, hp: -0.62, cp: -0.38, np: 0.25, rx: 0.17, ry: -0.02, rz: -0.5, dx: 0.12, dy: -0.1, dz: -1, px: 1, py: -0.2, pz: 0.3, qx: -1, qy: -0.2, qz: 0.3, ax: 0.42, bx: -0.4, bz: 0.4 });
/** Springing back out of reach after a blow. */
const HOP = def(READY, { hy: -0.1, hp: -0.38, cp: -0.12, np: 0.12, ax: 0.28, ay: 0.18, az: -0.06, ap: -0.3, bx: -0.26, by: 0.12, bz: -0.38, bp: 0.35, lx: -0.6, ly: 0.24, lz: -0.3, up: 0.16, tall: 0.3 });
function BALL_() { return def(READY, { hy: -0.06, hp: -0.7, hw: 0, cp: -0.5, cw: 0, np: -0.9, rx: 0.5, ry: -0.05, rz: -0.25, dx: 0.8, dy: 0.5, dz: -0.3, lx: -0.3, ly: -0.12, lz: -0.42, ax: 0.18, ay: 0.38, az: -0.26, bx: -0.18, by: 0.34, bz: -0.22, live: 0, up: 0.12 }); }
/** Hit: arms and legs in all directions / thrown backwards. */
const STAR = def(READY, { hy: 0, hp: 0, hw: 0, cp: 0.15, cw: 0, np: 0.2, rx: 0.62, ry: 0.55, rz: -0.05, dx: 0.8, dy: 0.6, dz: 0.1, lx: -0.68, ly: 0.55, lz: 0, qx: -1, qy: 0, qz: 0.2, ax: 0.45, ay: 0.02, az: 0, ap: -0.4, aw: -0.5, bx: -0.45, by: 0.06, bz: 0, bp: -0.4, bw: 0.5, live: 0, up: 0.3, tall: 0.6 });
const FLUNG = def(STAR, { hy: -0.1, hz: 0.3, hp: 0.5, cp: -0.35, np: -0.3, rx: 0.5, ry: 0.42, rz: -0.55, dx: 0.5, dy: 0.5, dz: -0.6, lx: -0.5, ly: 0.36, lz: -0.55, ax: 0.26, ay: 0.3, az: -0.4, ap: 0.7, bx: -0.24, by: 0.2, bz: -0.45, bp: 0.7, up: 0.2 });
const KNEEL = def(DUCK, { hy: -0.36, hz: 0.12, hp: -0.5, cp: -0.3, np: -0.45, dx: 0.8, dy: 0.05, dz: -0.55, ry: -0.05, live: 0 });
const SIT = def(READY, { hy: -0.42, hz: 0.12, hp: 0.12, hw: 0, cp: -0.42, cw: 0, np: -0.5, rx: 0.42, ry: -0.18, rz: -0.22, dx: 0.8, dy: -0.06, dz: -0.55, px: 0.8, py: -0.2, pz: 0.6, lx: -0.2, ly: 0.5, lz: -0.2, qx: -1, qy: 0, qz: 0.1,
  ax: 0.26, az: -0.36, ap: 0.75, aw: -0.35, bx: -0.24, bz: -0.4, bp: 0.75, bw: 0.35, live: 0 });
/** The dance: sword up, hip out, one heel; the other way round; the last picture. */
const CHEER = def(READY, { hy: -0.03, hp: 0.02, hw: 0, cp: 0.1, cw: 0, np: 0.18, rx: 0.5, ry: 0.72, rz: -0.1, dx: 0.35, dy: 0.95, dz: -0.05, lx: -0.5, ly: 0.62, lz: -0.1, qx: -1, qy: -0.2, qz: 0.1, ax: 0.24, az: 0, aw: -0.4, bx: -0.24, bz: 0, bw: 0.4, live: 0, glad: 1 });
const GROOVE_A = def(CHEER, { hx: -0.12, hy: -0.12, hr: -0.24, cr: 0.34, nr: 0.24, rx: 0.56, ry: 0.78, dx: 0.62, dy: 0.8, lx: -0.36, ly: 0.04, lz: -0.1, qx: -1, qy: 0.1, qz: 0.5, ax: 0.48, ap: 0.5, ay: 0.02, az: -0.14, bx: -0.2, tall: -0.3 });
const GROOVE_B = def(CHEER, { hx: 0.12, hy: -0.12, hr: 0.24, cr: -0.34, nr: -0.24, rx: 0.4, ry: 0.86, dx: -0.75, dy: 0.66, dz: -0.25, lx: -0.62, ly: 0.74, bx: -0.48, bp: 0.5, by: 0.02, bz: -0.14, ax: 0.2, tall: -0.3 });
const PROUD = def(CHEER, { hy: -0.05, hw: 0.2, hr: 0.06, np: 0.22, rx: 0.42, ry: 0.92, dx: 0.12, dy: 1, dz: 0, lx: -0.36, ly: 0.02, lz: -0.06, qy: 0.1, qz: 0.5, ax: 0.32, az: 0.1, bx: -0.3, bz: -0.16, bw: 0.3 });

/** Hands and blade fade by themselves, after the player's sword and the shield have had their say. */
const ARMS = [I.rx, I.ry, I.rz, I.lx, I.ly, I.lz, I.dx, I.dy, I.dz, I.live];

/** Key frames: [time, pose, way to get there]. Ways: 'o' quick then soft, 'i' slow then quick, 's' soft both ends, 'b' goes a little too far and comes back. */
type Way = 'o' | 'i' | 's' | 'b';
type Track = [number, Pose, Way?][];
const WAY: Record<Way, (k: number) => number> = { o: (k) => 1 - (1 - k) ** 3, i: (k) => k * k, s: ease, b: (k) => 1 + 2.6 * (k - 1) ** 3 + 1.6 * (k - 1) ** 2 };
function play(track: Track, t: number, out: Pose) {
  let i = 0; while (i < track.length - 1 && t >= track[i + 1][0]) i++;
  const a = track[i], b = track[i + 1]; if (!b || t <= a[0]) { out.set(a[1]); return; }
  const k = WAY[b[2] ?? 's']((t - a[0]) / (b[0] - a[0])); for (let j = 0; j < N; j++) out[j] = a[1][j] + (b[1][j] - a[1][j]) * k;
}
/** The picture stops for a moment when a blow lands: until then the blade stays in the enemy. */
const STAY = 0.012;
/** How far a guard's chest is before (after: < 0) his feet when he is struck: the hammer drags him down, the archer leans back from his big arrow. */
const BENT: Record<'usual' | 'flank', Record<Kind, number>> = { usual: { lance: 0, hammer: 0.55, bow: 0 }, flank: { lance: 0.5, hammer: 0.85, bow: -0.65 } };
/** Lowest place of the tip above the floor. */
const LOW = 0.07;
type Cut = 'smash' | 'legs' | 'flank' | 'return' | 'bat' | 'one' | 'two' | 'three' | 'four' | 'last' | 'nick' | 'clang';
/** land: from the rules; stay: he holds the end of the blow until then; long: share added to the blade; how: times of the poses. All in seconds of the fight. */
const blow = (land: number, stay: number, len: number, long: number, how: (l: number, s: number, e: number) => Track) => ({ land, stay, len, long, how: how(land, stay, len) });
const S = RIPOSTES, B = BURST, CUT: Record<Cut, ReturnType<typeof blow>> = {
  smash: blow(S.smash.land, S.smash.land + 0.11, S.smash.len, 0.14, (l, s, e) => [[0, WHEEL], [l * 0.7, WHEEL], [l, DIVE, 'o'], [l + 0.05, CRASH, 'o'], [s, CRASH], [s + 0.07, HOP, 'o'], [e, READY]]),
  legs: blow(S.legs.land, S.legs.land + 0.11, S.legs.len, 0.16, (l, s, e) => [[0, SLIDE], [s, SLIDE], [s + 0.07, HOP, 'o'], [e, READY]]),
  flank: blow(S.flank.land, S.flank.land + 0.12, S.flank.len, 0.14, (l, s, e) => [[0, SPIN_IN], [l * 0.72, SPIN_IN], [l, SPIN_OUT, 'o'], [s, SPIN_OUT], [s + 0.06, HOP, 'o'], [e, READY]]),
  return: blow(S.return.land, S.return.land + 0.11, S.return.len, 0.24, (l, s, e) => [[0, SHOVE], [l * 0.05, SHOVE], [l * 0.6, COCK, 's'], [l, THRUST, 's'], [s, THRUST], [e, READY]]),
  bat: blow(S.return.land, S.return.land + 0.12, S.return.len, 0.14, (l, s, e) => [[0, SHOVE], [l * 0.25, SHOVE], [l * 0.55, BAT_IN], [l, BAT, 'o'], [s, BAT], [e, READY]]),
  one: blow(B.land, 0.19, B.len, 0, (l, s, e) => [[0, LUNGE_FLY], [l * 0.75, LUNGE_FLY], [l + 0.02, LUNGE, 'o'], [s, LUNGE], [e, READY]]),
  two: blow(B.land, 0.19, B.len, 0, (l, s, e) => [[0, CROSS_FLY], [l * 0.75, CROSS_FLY], [l + 0.02, CROSS, 'o'], [s, CROSS], [e, READY]]),
  three: blow(B.land, 0.2, B.len, 0.06, (l, s, e) => [[0, SPIN_IN], [l, SPIN_IN], [l + 0.05, SPIN_OUT, 'o'], [s, SPIN_OUT], [e, READY]]),
  four: blow(B.land, 0.2, B.len, 0.06, (l, s, e) => [[0, LEAP], [l * 0.7, LEAP], [l + 0.03, CRASH, 'i'], [s, CRASH], [e, READY]]),
  last: blow(B.land, 0.22, B.len, 0.2, (l, s, e) => [[0, SPIN_IN], [l, DIVE, 'o'], [l + 0.05, CRASH, 'o'], [s, CRASH], [e, READY]]),
  nick: blow(NICK.land, 0.16, NICK.len, 0, (l, s, e) => [[0, NICK_IN], [l * 0.8, NICK_IN], [l + 0.02, NICK_OUT, 'o'], [s, NICK_OUT], [e, READY]]),
  clang: blow(B.land, 0.2, 0.3, 0, (l, s, e) => [[0, NICK_IN], [l * 0.8, NICK_IN], [l + 0.01, NICK_OUT, 'o'], [l + 0.07, BRACE, 'o'], [s, BRACE], [e, READY]]),
};
// ───────────────────────── the two figures of this level
/** Up: one knee high, chest open, the sword far behind him over his head; hanging; the wheel; falling out of it. */
const LEAP_UP = def(LEAP, { hy: 0.02, hp: -0.12, hw: -0.3, cp: 0.2, cw: -0.3, np: 0.22, rx: 0.34, ry: 0.84, rz: 0.08, dx: 0.5, dy: 0.72, dz: 0.5, px: 1, py: 0.1, pz: 0.4, lx: -0.62, ly: 0.3, lz: -0.3, ax: 0.3, ay: 0.44, az: -0.22, ap: -0.5, aw: -0.3, bx: -0.2, by: 0.1, bz: 0.5, bp: -1.3, two: 0, live: 0.12, up: 0, tall: 0.8 });
const HANG = def(LEAP_UP, { hp: -0.2, cp: 0.3, ry: 0.88, rz: 0.12, dx: 0.42, dy: 0.62, dz: 0.68, ax: 0.32, ay: 0.36, az: -0.02, ap: -0.7, bx: -0.24, by: 0.22, bz: 0.38, bp: -1.2, tall: 0.3 });
const CLEAVE = def(DIVE, { hy: -0.05, hz: -0.1, hp: -0.62, cp: -0.3, hw: 0.35, cw: 0.35, ax: 0.32, ay: 0.3, az: -0.1, ap: -0.5, bx: -0.3, by: 0.3, bz: 0.46, bp: -1.2, two: 0, lx: -0.66, ly: 0.36, lz: 0.2, qx: -1, qy: 0, qz: 0.5, live: 0, tall: 0.5 });
const DROP = def(HANG, { hp: 0.05, cp: -0.05, np: -0.2, rx: 0.6, ry: 0.16, rz: -0.1, dx: 0.8, dy: -0.3, dz: 0.5, lx: -0.62, ly: 0.66, lz: 0, ax: 0.24, ay: 0.12, az: -0.1, ap: 0.1, bx: -0.22, by: 0.18, bz: 0.2, bp: -0.6, live: 0 });
/** Along the floor on one hip, the hand on the ground, the blade straight up; then drawn through all of him, and up on his feet. */
const LIE = def(SLIDE, { hy: -0.43, hp: 0.62, hw: -0.5, hr: 0.06, cp: 0.1, cw: 0.2, np: 0.2, nr: 0.05, rx: 0.42, ry: 0.72, rz: -0.12, dx: 0.12, dy: 0.95, dz: 0.24, px: 1, py: -0.2, pz: 0.4, lx: -0.62, ly: -0.24, lz: 0.24, live: 0, ax: 0.4, ay: 0.05, az: -0.56, ap: 0.7, aw: -0.5, bx: -0.34, bz: -0.18 });
const RIP = def(LIE, { hp: 0.5, cw: -0.1, cp: 0.2, rx: 0.36, ry: 0.86, rz: -0.02, dx: 0.06, dy: 0.86, dz: 0.5, tall: 0.6 });
const CHAIN: Cut[] = ['one', 'two', 'three', 'two', 'four'];
const T = {
  dash: [[0, DASH_PUSH], [0.2, DASH, 'o'], [0.66, DASH], [0.86, DASH_END, 'o'], [1, READY, 's']] as Track,
  jump: [[0, SPRING], [0.1, SPRING], [0.3, TUCK, 'o'], [0.68, TUCK], [0.92, REACH, 's'], [1, REACH]] as Track,
  special: [[0, HEAVE], [SPECIAL.land * 0.42, HEAVE], [SPECIAL.land, SLAM, 'i'], [SPECIAL.len * 0.76, SLAM], [SPECIAL.len, READY, 's']] as Track,
  fling: [[0, FLUNG], [0.38, FLUNG], [0.66, KNEEL, 's'], [1, KNEEL]] as Track,
  star: [[0, STAR], [0.44, STAR], [0.7, KNEEL, 's'], [1, KNEEL]] as Track,
  leap: [[0, SPRING], [0.05, SPRING], [0.17, LEAP_UP, 'o'], [0.5, HANG, 's'], [9, HANG]] as Track,
  cleave: [[0, HANG], [0.48, HANG], [0.58, BALL_(), 's'], [0.74, BALL_()], [0.88, DROP, 's'], [1.04, DROP], [1.18, READY, 's']] as Track,
  kneel: [[0, KNEEL], [0.95, KNEEL], [1.5, READY, 's']] as Track,
  slip: [[0, DUCK], [0.1, LIE, 'o'], [9, LIE]] as Track,
  rip: [[0, LIE], [0.12, RIP, 'o'], [0.42, RIP], [0.6, HOP, 'o'], [0.86, READY, 's']] as Track,
  down: [[0, FLUNG], [0.1, FLUNG], [0.26, SIT, 'b'], [1, SIT]] as Track,
};
/** Where the hand holds the sword when the tip points to 0, 45, .. 315 degrees (from the foot of the chest): beside or above the head, never behind it. */
const HOLD = [[0.52, 0.4], [0.47, 0.52], [0.58, 0.46], [0.64, 0.62], [0.45, 0.88], [-0.08, 0.9], [0.66, 0.62], [0.56, 0.36]];
/** Smooth closed curve through HOLD. */
function hold(deg: number, c: 0 | 1) {
  const f = ((deg % 360) + 360) % 360 / 45, i = Math.floor(f), k = f - i, a = HOLD[(i + 7) % 8][c], b = HOLD[i % 8][c], d = HOLD[(i + 1) % 8][c], e = HOLD[(i + 2) % 8][c];
  return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a)));
}
/** Through him and out: as fast as it went in, then slower. */
const SLOW = (k: number) => 1 - (1 - k) ** 2;
/** Round once, evenly but for soft ends. */
const whirl = (k: number) => lerp(k, ease(k), 0.4);
const between = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));
const BLUE = srgb('#6FE6FF'), GOLD = srgb('#FFC02C');
/** How long the pose before an act stays visible, seconds. Moves that answer the player: at most 60 ms. */
const FADE: Record<HeroAct, number> = { move: 0.16, dash: 0.055, jump: 0.05, duck: 0.08, slash: 0.045, fly: 0.09, slip: 0.08, raise: 0.11, special: 0.05, hurt: 0.05, down: 0.12, won: 0.15, kneel: 0.05 };
const DASH_ARMS_R: [number, number][] = [[I.rx, 0.56], [I.ry, 0.26], [I.rz, -0.3], [I.dx, -0.34], [I.dy, 0.92], [I.dz, 0.05], [I.lx, -0.62], [I.ly, 0.2], [I.lz, 0.18]];
const DASH_ARMS_L: [number, number][] = [[I.rx, 0.52], [I.ry, 0.2], [I.rz, -0.2], [I.dx, 0.9], [I.dy, 0.36], [I.dz, 0.05], [I.lx, -0.5], [I.ly, 0.05], [I.lz, -0.35]];
function mirrorBody(p: Pose) {
  for (const i of [I.hx, I.hw, I.hr, I.cw, I.cr, I.nw, I.nr]) p[i] = -p[i];
  for (let i = 0; i < 5; i++) { const s = i === 0 || i === 4 ? -1 : 1, x = p[I.ax + i]; p[I.ax + i] = p[I.bx + i] * s; p[I.bx + i] = x * s; }
}
const toward = (p: Pose, q: Pose, k: number, skip = -1) => { if (k > 0.004) for (let i = 0; i < N; i++) if (i !== skip) p[i] += (q[i] - p[i]) * k; };
const REWARDS: Record<string, string[]> = { crabShield: ['shield'], beetleHorns: ['horns'], scorpionTail: ['tail', 'tailtip'], dragonWing: ['wing_L', 'wing_R'] };

// ───────────────────────── the rig
const make = async (): Promise<HeroRig> => {
  const m = await loadModel('act/hero'), body = new Group(), root = new Group(); root.add(body);
  const { bone: n, paint, only } = fuse(m, body), blade = makeBlade(), sword = new Group(); body.add(sword); sword.add(n.hilt, blade.root); n.hilt.position.set(0, 0, 0);
  const cape = makeCape(), energy = makeShield(), dust = makeDust(); root.add(cape.mesh, energy.mesh, dust.mesh);
  const hipsRest = m.rest('hips'), chestRest = hipsRest.clone().add(m.rest('chest')), chestOn = m.rest('chest'), shoulder = m.rest('arm_R').clone().sub(chestRest), hip = m.rest('thigh_R').clone().sub(hipsRest), ankle = m.rest('foot_R').y;
  const LU = m.rest('arm_R').y - m.rest('fore_R').y, LF = m.rest('fore_R').y - m.rest('hand_R').y, LT = m.rest('thigh_R').y - m.rest('shin_R').y, LS = m.rest('shin_R').y - ankle, twoBones = makeBones();

  let left = 1; const now = READY.slice() as Pose, last = READY.slice() as Pose, off = new Float64Array(N);                    // `off` = what is left of the pose before
  let act = '', prevSince = 0, fade = 0, fadeTime = 0.1, clock = NaN, wasUp = false, wasX = 0, wasZ = 0, slip = 0, vx = 0, vz = 0, warm = 3;
  let ang = 60, seen = false, handX = 0, handY = 0, phase = 0, runW = 0, runYaw = 0, hopW = 0, tense = 0, guard = 0, shieldAge = -1, thrown = 0, eyes = 1, dir = 1, grow = 0, long = 0, hot = 0, struck = true;
  let ended = false, cutWas: Cut = 'one', prey = -1, cut: Cut = 'one', cutDeg = -135, sg = -1, chain = 0, chainAt = -9, had: string | null = null, hadLeft = 0, lastSent = 0, fall: 'fling' | 'roll' | 'whirl' = 'fling', fallTo = 1, trail = 0;
  const land = springy(0, 260, 15), lean = springy(0, 150, 13), push = springy(0, 170, 13), nodS = springy(0, 210, 12), hitS = springy(0, 60, 14), plumeX = springy(0, 170, 7), plumeZ = springy(0, 170, 7), worn = { spark: false };
  const e = new Euler(0, 0, 0, 'YXZ'), q = new Quaternion(), q2 = new Quaternion(), hipsQ = new Quaternion(), chestQ = new Quaternion(), A = new Vector3(), G = new Vector3(), D = new Vector3(), L = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), M = new Matrix4(), chestAt = new Vector3(), world = new Vector3(), headWas = new Vector3();
  /** Hands from the foot of the chest and blade as they were shown last; what is left of them. */
  const handR = new Vector3(), handL = new Vector3(), edge = new Vector3(0, 1, 0), offR = new Vector3(), offL = new Vector3(), offD = new Quaternion(), NONE = new Quaternion(), T3 = new Vector3(), T0 = new Vector3(), U = new Vector3(), inv = new Matrix4();
  /** Direction over the floor in which the blade lay last; it is on its way round, this way. */
  let turnWas = 0, round = false, way = 0, danger = -1, dangerAt = -9;
  const rig: HeroRig = { root, hilt: new Vector3(), tip: new Vector3(), guard: new Vector3(), chest: new Vector3(), update, wear, hand(h) { left = h === 'left' ? -1 : 1; seen = false; } };

  const show = (o: Object3D, on: boolean) => o.scale.setScalar(on ? 1 : 0);
  function wear(ids: string[]) {
    const hidden = new Set<string>(); for (const id in REWARDS) for (const part of REWARDS[id]) { const on = ids.includes(id); show(n[part], on); if (!on) hidden.add(part); }
    only(hidden); worn.spark = ids.includes('spark');
  }
  const turn = (x: number, y: number, z: number, out: Quaternion) => out.setFromEuler(e.set(x, y, z));
  /** Dust at a place on the floor beside him (his own axes), flying off in the direction (dx, dz); `ring`: all around. */
  function puffs(x: number, z: number, dx: number, dz: number, count: number, big: number, ring = false) {
    const y = root.rotation.y, o = Math.cos(y), s = Math.sin(y); x *= left; dx *= left;
    for (let i = 0; i < count; i++) {
      const w = (i + 0.5) / count, r = Math.abs(Math.sin(i * 91.7 + clock * 57)), g = ring ? w * TAU + r : 0, fx = ring ? Math.cos(g) * dx : dx * (0.45 + 0.75 * w) + (r - 0.5), fz = ring ? Math.sin(g) * dx : dz * (0.45 + 0.75 * w) + (r - 0.5);
      const px = x + (ring ? Math.cos(g) * 0.25 : (r - 0.5) * 0.2), pz = z + (ring ? Math.sin(g) * 0.25 : (r - 0.5) * 0.2); dust.puff(root.position.x + px * o + pz * s, 0.08, root.position.z - px * s + pz * o, fx * o + fz * s, 0.5 + 0.9 * r, -fx * s + fz * o, big * (0.7 + 0.6 * r), 0.3 + 0.2 * r);
    }
  }

  /** The blade in a cut that travels on the screen along (ux, uy): from behind the body, forwards through the enemy, out on the other side. f in degrees, 0 = straight at him. */
  function swing(p: Pose, ux: number, uy: number, f: number, big: number) {
    const s = Math.sin(f * RAD), k = Math.cos(f * RAD); let ox = -uy, oy = ux; if (ox * 0.6 + oy * 0.8 < 0) { ox = -ox; oy = -oy; }       // the arc bulges up or to the sword side, so that it is seen beside the body
    p[I.dx] = ux * s + ox * 0.52 * k; p[I.dy] = uy * s + oy * 0.52 * k; p[I.dz] = -0.85 * k;
    const h = Math.sin(lim(f * 0.72, 90) * RAD);
    p[I.rx] = 0.14 + ux * h * 0.44 + ox * 0.14; p[I.ry] = 0.3 + uy * h * 0.42 + oy * 0.12; p[I.rz] = -0.3 - 0.3 * Math.max(0, Math.cos(f * 0.8 * RAD)) + (f < -60 ? 0.12 : 0);
    p[I.hw] += -ux * h * 0.55 * big; p[I.cw] += -ux * h * 0.6 * big; p[I.cp] += uy * h * 0.4 * big; p[I.hp] += uy * h * 0.18 * big; p[I.cr] += -ux * h * 0.14; p[I.nw] = -ux * h * 0.2;
    p[I.px] = 0.9; p[I.py] = -0.35 - uy * h * 0.5; p[I.pz] = 0.4;
  }
  /** Around the moment `at` the blade is drawn into the guard, who stands at (x, z) from the hero: sideways as far as needed, up and down only to stay inside his body. G, D: hand and blade on the figure. */
  function aim(x: number, z: number, high: number, since: number, at: number, legs: boolean) {
    const ramp = Math.min(0.07, at * 0.6), w = since < at ? ease((since - at + ramp) / ramp) : 1 - ease((since - at - STAY) / 0.07); if (w <= 0) return;
    a.copy(G).applyMatrix4(body.matrix); U.copy(G).add(D).applyMatrix4(body.matrix).sub(a); const flat = Math.hypot(x - a.x, z - a.z), front = (U.x * (x - a.x) + U.z * (z - a.z)) / Math.max(1e-3, flat), y = a.y + high + U.y / Math.max(0.35, front) * flat;
    T3.set(x, Math.max(legs ? 0.35 : 0.8, Math.min(legs ? 0.8 : 1.9, y)) - high, z).applyMatrix4(inv.copy(body.matrix).invert()).sub(G).normalize(); D.applyQuaternion(q.slerpQuaternions(NONE, q2.setFromUnitVectors(D, T3), w * ease((D.dot(T3) + 1) / 1.3))).normalize();      // not while it is still coming round from behind
  }
  /** The tip never sinks into the floor, however he tumbles: a blade that would do so lies down on it and goes round, no faster than an eye can follow, until it is again where the pose wants it. */
  function skim(high: number, reach: number, dt: number) {
    const m = body.matrix.elements; U.set(m[1], m[5], m[9]); const k = U.length(); U.divideScalar(k); const y0 = U.dot(G) * k + m[13] + high; if (y0 < 0.12) G.addScaledVector(U, (0.12 - y0) / k);
    a.copy(G).applyMatrix4(body.matrix); b.copy(G).addScaledVector(D, reach).applyMatrix4(body.matrix).sub(a); const long = b.length(); b.divideScalar(long);      // as the world sees it (but for his own turning)
    const least = Math.min(0.97, (LOW - a.y - high) / long), want = Math.atan2(b.x, b.z), under = b.y < least; let to = want;
    if (under || round) { const d = Math.atan2(Math.sin(want - turnWas), Math.cos(want - turnWas)), most = 50 * dt; if (Math.abs(d) < 0.3) way = 0; const s = way || Math.sign(d) || 1; if (Math.abs(d) > 2.4 && !way) way = Math.sign(d) || 1; round = Math.abs(d) > most; to = round ? turnWas + s * most : want; }
    turnWas = to; if (!under && to === want) return;
    const e1 = Math.max(b.y, least), flat = Math.sqrt(1 - e1 * e1); b.set(Math.sin(to) * flat, e1, Math.cos(to) * flat).multiplyScalar(long).add(a).applyMatrix4(inv.copy(body.matrix).invert()).sub(G); D.copy(b).normalize();
  }
  /** Of two guards the one just struck at may stand a little too far away for the blade as it is. */
  const longer = (far: number) => { const more = (far - 0.55 - GRIP) / BLADE - 1; return more > 1.1 ? 0 : Math.min(0.75, more); };
  /** How much longer the blade of the special has to be for a guard so far away; one who stands beyond all measure gets the wave of light alone. */
  const reachOut = (far: number) => { const more = (far - 0.4 + 0.35 - GRIP) / BLADE - 1.62; return more > 1.1 ? 0 : Math.max(0, more); };
  /** Steps in the direction he really moves; w = share of the pose that runs. */
  function run(p: Pose, w: number, low: number, dt: number) {
    const s = Math.hypot(vx, vz), k = clamp01(s / 4.2), touch = lerp(0.2, 0.58, k), duty = lerp(0.5, 0.36, k); phase = (phase + s * duty / touch * dt) % 1;
    if (w < 0.01) return;
    let want = s > 0.15 ? Math.atan2(-vx, -vz) : 0; if (Math.cos(want) < -0.35) want -= Math.sign(want || 1) * Math.PI;                    // backwards: he keeps facing the guard
    runYaw = damp(runYaw, want, 20, dt);
    const mx = s > 0.01 ? vx / s : 0, mz = s > 0.01 ? vz / s : 0, hw = runYaw * 0.7, fw = runYaw * 0.9, set = (key: Key, x: number) => { p[I[key]] += (x - p[I[key]]) * w; };
    const air = Math.cos(2 * TAU * (phase - (duty + 0.5) / 2)), tilt = lean.x;
    set('hy', -0.13 - low + 0.05 * k * air); set('hx', mx * 0.05 * k); set('hz', mz * 0.05); set('hw', hw + 0.12 * Math.sin(TAU * phase)); set('hp', -0.1 - 0.3 * k * Math.cos(runYaw - Math.atan2(-mx, -mz)) - low); set('hr', 0);
    set('cw', -hw * 0.62 - 0.22 * k * Math.sin(TAU * phase)); set('cp', -0.1 - 0.08 * k); set('cr', 0.05 * Math.sin(TAU * phase)); set('nr', -tilt * 0.35); set('nw', runYaw * 0.18);
    const swingL = Math.sin(TAU * (phase + 0.02)); set('lx', -0.44 + mx * swingL * 0.24); set('ly', 0 + 0.1 * Math.abs(swingL)); set('lz', -0.12 + mz * swingL * 0.24 - 0.1 * swingL);
    for (let i = 0; i < 2; i++) {
      const g = (phase + i * 0.5) % 1, on = g < duty, u = on ? g / duty : (g - duty) / (1 - duty), along = touch * (on ? 0.5 - u : -0.5 + ease(u * 1.06)), kk = i ? -1 : 1, high = on ? 0 : Math.sin(Math.PI * Math.min(1, u * 1.05)), o = i ? I.bx : I.ax;
      const put = (j: number, x: number) => { p[o + j] += (x - p[o + j]) * w; }, side = kk * lerp(0.24, 0.115, k); put(0, mx * along + Math.cos(hw) * side); put(2, mz * along - Math.sin(hw) * side + 0.02);
      put(1, Math.max(0, high) * (0.1 + 0.2 * k) + (on ? 0.05 * ease((u - 0.6) / 0.4) * k : 0.05 * k * (1 - u))); put(4, fw - kk * 0.12);
      put(3, (on ? 0.25 * (1 - u * 4) * (u < 0.25 ? 1 : 0) - 0.6 * ease((u - 0.5) / 0.5) : -0.6 - 0.6 * bump(u * 1.4) + 0.85 * ease((u - 0.35) / 0.6)) * (0.35 + 0.65 * k));
    }
  }

  /** What a blow with no riposte is: a cut into an open guard, the quick one in a rush, or one that only clangs. */
  function plain(v: GuardsView, f: GuardView | undefined): Cut {
    if (f && (f.act === 'open' || f.act === 'stunned') || had === 'burst') {
      chain = v.time - chainAt < 0.75 ? chain + 1 : 0; chainAt = v.time; return chain >= BURST.most - 1 || had === 'burst' && hadLeft < BURST.late + BURST.land ? 'last' : CHAIN[chain % CHAIN.length];
    }
    return 'nick';
  }
  function begin(v: GuardsView, name: string, f: GuardView | undefined) {
    const H = v.hero, before = act; act = name; fadeTime = FADE[H.act];
    if (H.act === 'slash') {
      cut = H.riposte === 'return' && f?.kind === 'bow' && Math.hypot(f.x - H.x, f.z - H.z) > 3.6 ? 'bat' : H.riposte ?? plain(v, f); cutDeg = H.degrees; struck = false; trail = 0;
      const ux = Math.cos(cutDeg * RAD) * left; fadeTime = Math.min(0.09, CUT[cut].land * 0.72); prey = cut === 'nick' && v.time - dangerAt < 1.3 && v.guards.some((g) => g.id === danger && g.act !== 'beaten' && g.act !== 'warn') ? danger : f?.id ?? -1; sg = Math.abs(ux) > 0.3 ? Math.sign(ux) : -H.dir * left; if (cut === 'return' || cut === 'bat') thrown = 0.001; if (cut === 'legs') { dir = Math.abs(slip) > 0.5 ? Math.sign(slip) : 1; puffs(0, 0, 0, 2, 3, 0.2); }
    }
    if (H.act === 'special') { struck = false; prey = f?.id ?? -1; }
    if (H.act === 'move') fadeTime = before === 'hurt' ? 0.26 : before === 'special' ? 0.24 : before.startsWith('slash') ? 0.13 : fadeTime;
    if (H.act === 'dash') { dir = H.dir * left; puffs(-dir * 0.4, 0.1, -dir * 2.4, 0.4, 4, 0.2); }
    if (H.act === 'jump') puffs(0, 0.05, 1.3, 0, 5, 0.17, true);
    if (before === 'jump' && H.y < 0.1 && H.act !== 'slash') { land.kick(-2.8); puffs(0, 0, 1.7, 0, 6, 0.2, true); } if (H.act === 'duck') land.kick(-1.5);
    if (H.act === 'hurt' || H.act === 'down') { push.kick(2.5); const by: Blow | null | undefined = f?.blow; fall = by === 'low' || by === 'quake' ? 'roll' : by === 'high' || by === 'spin' ? 'whirl' : 'fling'; fallTo = (f?.from ?? 1) * left; }
  }

  function update(v: GuardsView, _t: number, dt: number) {
    const H = v.hero, t = v.time, step = Number.isNaN(clock) || t < clock ? 0 : Math.min(0.06, t - clock), since = H.since, yaw = H.yaw + Math.PI, co = Math.cos(yaw), si = Math.sin(yaw); clock = t;      // the fight's own time: slow motion and hit-stop bend it
    if (step > 0) { let x = (H.x - wasX) / step, z = (H.z - wasZ) / step; if (Math.hypot(x, z) > 30) x = z = 0; const k = 1 - Math.exp(-26 * step); slip = (x * co - z * si) * left; vx += (slip - vx) * k; vz += (x * si + z * co - H.speed - vz) * k; } wasX = H.x; wasZ = H.z;
    let foe: GuardView | undefined; for (const g of v.guards) if (g.id === v.focus) foe = g;
    for (const g of v.guards) if (g.act === 'strike') { danger = g.id; dangerAt = t; }
    root.position.set(H.x, H.y, H.z); root.rotation.y = yaw;
    // ── the player's own sword, or an invented one
    const s = v.sword; let want: number;
    if (s && !s.trouble) {
      want = left < 0 ? 180 - s.angle : s.angle; const kx = lim((s.hilt.x * left - 0.35) * 0.42, 0.24), ky = Math.max(-0.12, Math.min(0.2, (s.hilt.y + 0.4) * 0.42));
      handX = seen ? damp(handX, kx, 40, dt) : kx; handY = seen ? damp(handY, ky, 40, dt) : ky; ang = seen ? ang + wrapDeg(want - ang) * (1 - Math.exp(-55 * dt)) : want; seen = true;
    } else { want = 58 + 5 * Math.sin(t * 1.7) + (vx > 0 ? 62 : 48) * clamp01(Math.abs(vx) / 3) * Math.sign(vx); ang += wrapDeg(want - ang) * (1 - Math.exp(-12 * dt)); handX = damp(handX, 0, 6, dt); handY = damp(handY, 0, 6, dt); }

    // ── a new act: keep what is left of the pose before and let it fade
    const name = H.act === 'slash' ? H.riposte ?? 'slash' : H.act, key = H.act === 'slash' ? `slash ${name}` : name, first = act === '', fresh = key !== act || since < prevSince - 0.05; prevSince = since;
    if (fresh) begin(v, key, foe);
    // The end of a blow is let go of like an act of its own; so is a cut that turns out to hit nothing.
    const over = H.act === 'slash' && since >= CUT[cut].stay, turned = fresh || H.act === 'slash' && (over !== ended || cut !== cutWas); if (turned && !fresh) fadeTime = cut !== cutWas ? 0.05 : 0.1; ended = over; cutWas = cut;
    const p = now; pose(v, p, t, step, foe);
    let mark: GuardView | undefined; if (H.act === 'slash' || H.act === 'special') for (const x of v.guards) if (x.id === prey) mark = x;
    if (mark) {                                                                                                                             // all of him turns to the one he strikes: with two of them it is not always the one he looks at
      const bent = H.act === 'slash' && cut === 'flank' ? BENT.flank[mark.kind] : cut === 'smash' || cut === 'legs' ? 0 : BENT.usual[mark.kind]; T0.set(mark.x + Math.sin(mark.yaw) * bent, 0, mark.z + Math.cos(mark.yaw) * bent); const x = T0.x - H.x, z = T0.z - H.z; T0.set(x * co - z * si, 0, x * si + z * co);
      const at = H.act === 'special' ? SPECIAL.land : CUT[cut].land, end = H.act === 'special' ? at + 0.1 : CUT[cut].stay; if (since < end && T0.z < 1) p[I.spin] += lim(Math.atan2(-T0.x * left, -T0.z), 1.5) * ease(since / (at * 0.8)) * (H.act === 'special' ? 1 - ease((since - at - 0.04) / 0.06) : 1);
    }
    if (turned) { for (let i = 0; i < N; i++) off[i] = last[i] - p[i]; for (const i of ARMS) off[i] = 0; for (const i of TURNS) off[i] = first ? 0 : Math.atan2(Math.sin(off[i]), Math.cos(off[i])); fade = first ? 0 : 1; }
    fade = Math.max(0, fade - step / fadeTime); const left0 = fade * fade * (3 - 2 * fade); if (left0 > 0) for (let i = 0; i < N; i++) p[i] += off[i] * left0;
    last.set(p);

    // ── the instant of a blow
    if (!struck && (H.act === 'slash' && since >= CUT[cut].land || H.act === 'special' && since >= SPECIAL.land)) {
      struck = true; const hit = !!foe && foe.hurt.since < 60; if (H.act === 'special') { hot = 1; puffs(0, -0.5, 3.4, 0, 9, 0.3, true); land.kick(-1); }
      else if (cut === 'nick' && !hit) { cut = 'clang'; push.kick(1.6); } else { hot = Math.max(hot, H.riposte ? 1 : cut === 'last' ? 0.9 : 0.5); if (cut === 'smash') puffs(0, -0.1, 3, 0, 8, 0.27, true); else if (cut === 'flank' || cut === 'last') puffs(sg * 0.4, 0, sg * 1.8, 0, 4, 0.2); }
    }
    hot *= Math.exp(-9 * dt);
    if (H.act === 'slash' && cut === 'legs' && since < CUT.legs.stay && (trail -= step) < 0) { trail = 0.022; puffs(0.12, -0.35, (Math.sin(since * 400) > 0 ? 1 : -1) * 1.6, 1.4, 1, 0.24); }

    // ── weight: things that swing after the move
    land.to(0, step); push.to(0, step); hitS.to(0, step); lean.to(H.act === 'move' ? lim(vx / 4, 1.3) : 0, step); nodS.to(-lean.x * 0.2, step);
    if (wasUp && H.y <= 0.02 && H.act === 'move') { land.kick(-1.6); puffs(0, 0, 1.6, 0, 5, 0.18, true); } wasUp = H.y > 0.02;
    const g = (k: Key) => p[I[k]], own = lim(H.lean * left, 1), dip = Math.max(-0.16, land.x);

    // ── hips, chest, head
    const feet = H.act === 'move' || H.act === 'raise' ? 1 : 0, breath = Math.sin(t * 2.4), hop = feet * (1 - runW) * (1 - guard * 0.7) * (H.act === 'move' ? 1 : 0.3), bounce = 0.024 * Math.abs(Math.sin(t * 4.6)) * hop;      // light on his toes
    n.hips.position.copy(hipsRest).add(a.set(g('hx') + own * 0.09 * feet, g('hy') + dip + bounce + 0.008 * breath * feet, g('hz') + push.x * 0.3)); turn(g('hp') + dip * 0.7, g('hw') + 0.03 * Math.sin(t * 1.2) * feet, g('hr') - own * 0.07 * feet - lean.x * 0.12 * (1 - runW * 0.4), hipsQ); n.hips.quaternion.copy(hipsQ);
    turn(g('cp') + dip * 0.9 + push.x * 0.3 + 0.03 * breath * (0.4 + 0.6 * feet), g('cw'), g('cr') - own * 0.08 * feet, n.chest.quaternion); chestQ.copy(hipsQ).multiply(n.chest.quaternion);
    chestAt.copy(chestOn).applyQuaternion(hipsQ).add(n.hips.position); n.chest.position.copy(chestOn);
    turn(g('np') + nodS.x * 0.3 - dip * 0.8 + 0.02 * breath, g('nw'), g('nr') + nodS.x * 0.5 - own * 0.05, q); n.head.quaternion.copy(q2.copy(chestQ).invert().multiply(q));
    n.plume.rotation.set(plumeX.x, 0, plumeZ.x);
    const happy = g('glad') > 0.5, shut = H.act === 'hurt' && H.k < 0.7 || H.act === 'down' || (t % 3.9 < 0.12 && H.act === 'move');
    show(n.eye_R, !happy); show(n.eye_L, !happy); show(n.glad_R, happy); show(n.glad_L, happy); eyes = damp(eyes, shut ? 0.12 : H.act === 'slash' || H.act === 'special' || H.act === 'raise' ? 0.7 : 1, 40, dt); if (!happy) n.eye_R.scale.y = n.eye_L.scale.y = eyes;
    if (n.tail.scale.x) { n.tail.rotation.set(dip, 0.12 * Math.sin(t * 1.6) + lean.x * 0.5 - g('cw') * 0.4, 0.06 * Math.sin(t * 2.1) + lean.x * 0.2); n.tailtip.rotation.set(0, 0, 0.18 * Math.sin(t * 2.1 - 0.8) + lean.x * 0.3); }
    if (n.wing_R.scale.x) { const flap = 0.1 * Math.sin(t * 2.6) + (H.y > 0.02 || g('up') > 0.1 ? 0.5 * Math.sin(t * 34) : 0); n.wing_R.rotation.set(0, -0.15 - flap, flap * 0.5); n.wing_L.rotation.set(0, 0.15 + flap, -flap * 0.5); }

    // ── the sword: the pose, or the player's own angle in a plane parallel to the picture
    const live = clamp01(g('live')) * (1 - guard), r = ang * RAD, ux = Math.cos(r), uy = Math.sin(r);
    const power = H.act === 'raise' ? clamp01(0.25 + H.k) : H.act === 'special' ? 1 - ease((since - SPECIAL.len * 0.62) / (SPECIAL.len * 0.36)) : v.charge >= SPECIAL.links && H.act !== 'down' ? 0.13 + 0.05 * Math.sin(t * 7) : 0;
    grow = damp(grow, power, power > grow ? 18 : 10, step); long = damp(long, H.act === 'slash' && since < CUT[cut].stay ? Math.max(CUT[cut].long, mark && cut !== 'bat' && since < CUT[cut].land + 0.05 ? longer(Math.hypot(T0.x, T0.z)) : 0) : H.act === 'special' && mark && since < SPECIAL.land + 0.1 ? reachOut(Math.hypot(T0.x, T0.z)) : 0, 32, step); blade.update(t, grow, worn.spark, hot, long, warm > 0);
    D.set(g('dx'), g('dy'), g('dz')).normalize(); G.set(g('rx'), g('ry'), g('rz'));
    if (live > 0.001) {
      const away = 0.26 * Math.max(0, uy);                                                                                                   // it leans towards the guard, so all of it stays in the picture; sideways just as much as the eye needs to see the player's own angle
      let x = hold(ang, 0) + handX, y = hold(ang, 1) + handY; const free = ease((Math.abs(wrapDeg(ang + 113)) - 14) / 16), k = Math.max(0, Math.min(BLADE, -x * ux + (0.57 - y) * uy)), ex = x + ux * k, ey = y + uy * k - 0.57, far = Math.hypot(ex, ey) || 1e-3;
      if (far < 0.42) { x += ex / far * (0.42 - far) * free; y += ey / far * (0.42 - far) * free; }                                         // the blade stays clear of the head
      G.lerp(a.set(x, y, -0.44), live); D.lerp(a.set(ux + (left > 0 ? 0.45 : -0.25) * away, uy, -0.16 - away).normalize(), live); if (D.lengthSq() < 0.01) D.copy(a); D.normalize();
    }
    L.set(g('lx'), g('ly'), g('lz'));
    if (guard > 0.001) {                                                                                                                   // forearms crossed in front of the chest, right over left; the sword is one arm of a big X
      const j = push.x * 0.5; a.set(-0.17, 0.44 + j * 0.1, -0.44 + j); G.lerp(a, guard); D.lerp(a.set(-0.66, 0.74, -0.12).normalize(), guard).normalize(); L.lerp(a.set(0.19, 0.43 + j * 0.1, -0.35 + j), guard);
    }
    if (turned) { offR.copy(handR).sub(G); offL.copy(handL).sub(L); offD.setFromUnitVectors(D, edge); }
    if (left0 > 0) { G.addScaledVector(offR, left0); L.addScaledVector(offL, left0); D.applyQuaternion(q.slerpQuaternions(NONE, offD, left0)); }
    handR.copy(G); handL.copy(L); G.add(chestAt); L.add(chestAt);
    if (live > 0.5 && H.act !== 'raise') G.y += 0.014 * breath;
    // ── the whole figure: somersault, squash. Here, because the blade has to know where it really is
    const st = 1 + 0.07 * g('tall') + dip * 0.35, mid = 0.6; turn(g('flip'), g('spin'), g('side'), body.quaternion); if (g('tilt')) body.quaternion.premultiply(q.setFromAxisAngle(c.set(0, 0, 1), g('tilt'))); a.set(0, mid, 0).applyQuaternion(body.quaternion);
    body.scale.set(left / Math.sqrt(st), st, 1 / Math.sqrt(st)); body.position.set(-a.x * left, mid - a.y + g('up'), -a.z); if (left < 0) { body.quaternion.y *= -1; body.quaternion.z *= -1; } body.updateMatrix();
    if (mark) aim(T0.x, T0.z, H.y, since, H.act === 'special' ? SPECIAL.land : CUT[cut].land, H.act === 'slash' && cut === 'legs');
    skim(H.y, GRIP + blade.length, step); edge.copy(D);
    const two = clamp01(g('two')) * (1 - guard); if (two > 0) L.lerp(a.copy(G).addScaledVector(D, -0.135), two);

    // ── arms: the shoulder gives a little when the hand is far
    A.copy(shoulder).applyQuaternion(chestQ).add(chestAt); a.copy(G).sub(A); A.addScaledVector(a, Math.min(0.15, Math.max(0, a.length() - 0.5) * 0.4) / Math.max(1e-3, a.length()));
    twoBones(A, G, LU, LF, b.set(g('px'), g('py'), g('pz')).lerp(c.set(1, -1, 0.1), guard), n.arm_R, n.fore_R); grab(n.hand_R, G, D, n.fore_R.position);
    A.set(-shoulder.x, shoulder.y, shoulder.z).applyQuaternion(chestQ).add(chestAt); a.copy(L).sub(A); A.addScaledVector(a, Math.min(0.15, Math.max(0, a.length() - 0.5) * 0.4) / Math.max(1e-3, a.length()));
    twoBones(A, L, LU, LF, b.set(g('qx'), g('qy'), g('qz')).lerp(c.set(-1, -1, 0.1), guard), n.arm_L, n.fore_L);
    n.hand_L.position.copy(L); n.hand_L.quaternion.copy(n.fore_L.quaternion); if (two > 0.01) { q.copy(n.hand_L.quaternion); grab(n.hand_L, L, D, n.fore_L.position); n.hand_L.quaternion.slerpQuaternions(q, q2.copy(n.hand_L.quaternion), two); }
    if (n.shield.scale.x) {                                                                                                                // claw shield: on the outside of the free forearm
      a.copy(n.fore_L.position).sub(L).normalize(); b.set(1, 0.1, -0.55); b.addScaledVector(a, -b.dot(a)).normalize(); c.crossVectors(b, a); n.shield.quaternion.setFromRotationMatrix(M.makeBasis(b, a, c)); n.shield.position.copy(n.fore_L.position).lerp(L, 0.5).addScaledVector(b, -0.11);
    }

    // ── legs
    for (let i = 0; i < 2; i++) {
      const k = i ? -1 : 1, foot = i ? n.foot_L : n.foot_R, o = i ? I.bx : I.ax, w = p[o + 4];
      foot.position.set(p[o], ankle + Math.max(0, p[o + 1]) + bounce * 0.4, p[o + 2]); turn(p[o + 3], w, 0, foot.quaternion);
      a.set(k * hip.x, hip.y, hip.z).applyQuaternion(hipsQ).add(n.hips.position); twoBones(a, foot.position, LT, LS, b.set(-Math.sin(w) + k * 0.25, 0.25, -Math.cos(w)), i ? n.thigh_L : n.thigh_R, i ? n.shin_L : n.shin_R);
      q.setFromAxisAngle(c.set(0, 1, 0), w); face(i ? n.shin_L : n.shin_R, q); face(i ? n.thigh_L : n.thigh_R, q);
    }

    sword.position.copy(G).addScaledVector(D, GRIP); a.set(0, 0.35, 1); if (Math.abs(D.z) > 0.8) a.set(0.2, 1, 0.3); c.crossVectors(D, a).normalize(); a.crossVectors(c, D); sword.quaternion.setFromRotationMatrix(M.makeBasis(c, D, a));

    // ── shield: thrown away by the riposte it belongs to
    shieldAge = H.shield ? shieldAge < 0 ? 0 : shieldAge + step : -1; if (thrown > 0) { thrown += step / 0.24; if (thrown >= 1 || H.act !== 'slash') thrown = 0; }
    world.set(0, 1.12 + g('hy') * 0.5, -0.78 + push.x * 0.4 - 1.5 * thrown * (2 - thrown)); energy.mesh.position.copy(world); energy.update(t, H.act === 'slash' || H.act === 'special' ? -1 : shieldAge, clamp01(hitS.x), thrown, step, warm > 0);
    let sentBack = 0; if (v.shots) for (const o of v.shots) if (o.mine) sentBack = Math.max(sentBack, o.id);
    if (shieldAge >= 0 && (had !== 'return' && v.chance?.what === 'return' || sentBack > lastSent)) { push.kick(3.4); hitS.kick(16); }                                  // it has just held
    root.updateWorldMatrix(true, true);
    rig.guard.copy(world).applyMatrix4(root.matrixWorld); rig.hilt.set(0, 0, 0).applyMatrix4(sword.matrixWorld); rig.tip.set(0, blade.length, 0).applyMatrix4(sword.matrixWorld); rig.chest.set(0, 0.18, 0).applyMatrix4(n.chest.matrixWorld);

    // ── cape, plume, dust, light on the armour
    cape.update(n.chest, n.hips, n.head, n.fore_L, n.hand_L, root, left, Math.hypot(vx, vz), t, step); dust.update(step, warm > 0); if (warm > 0) warm--;
    a.setFromMatrixPosition(n.head.matrixWorld); if (step > 0) { b.copy(headWas).applyMatrix4(M.copy(n.head.matrixWorld).invert()); if (b.lengthSq() > 4) b.set(0, 0, 0); plumeX.to(lim(b.z / step * 0.085, 0.6), step); plumeZ.to(lim(-b.x / step * 0.085, 0.6), step); } headWas.copy(a);      // where the head was, as the head sees it now
    const zap = H.act === 'hurt' ? Math.exp(-since * 9) : 0, blink = H.safe && H.act !== 'hurt' && H.act !== 'raise' && H.act !== 'special' ? 0.16 + 0.16 * Math.sin(t * 21) : 0;
    paint.emissive.copy(zap > 0.05 ? GOLD : BLUE); paint.emissiveIntensity = zap > 0.05 ? zap * 0.9 : Math.max(blink, 0.16 * grow, 0.1 * hot);
    lastSent = sentBack; had = v.chance?.what ?? null; hadLeft = v.chance?.left ?? 0;
  }

  /** The pose of this instant, before the fading of the last one. */
  function pose(v: GuardsView, p: Pose, t: number, dt: number, foe: GuardView | undefined) {
    const H = v.hero, k = clamp01(H.k), since = H.since, speed = Math.hypot(vx, vz), moving = clamp01((speed - 0.25) / 0.6);
    guard = damp(guard, H.shield && H.act !== 'special' && H.act !== 'slash' ? 1 : 0, H.shield && H.act !== 'slash' ? 34 : H.act === 'slash' ? 60 : 18, dt); if (guard < 0.005) guard = 0;
    hopW = damp(hopW, clamp01((vz - 3) / 3), 24, dt); runW = damp(runW, H.act === 'move' ? moving * (1 - hopW) : H.act === 'duck' ? moving * 0.8 : 0, 20, dt);
    const danger = foe && (foe.act === 'warn' || foe.act === 'strike') ? ease(1 - (foe.left - 0.25) / 0.6) : 0; tense = damp(tense, Math.max(danger, v.chance ? 0.8 : 0), 12, dt);
    switch (H.act) {
      case 'move': case 'duck': {
        const down = H.act === 'duck'; p.set(down ? DUCK : READY);
        if (!down) toward(p, TENSE, tense * (1 - guard), I.live); toward(p, down ? DUCK : BRACE, guard);
        if (down) { const el = lim(wrapDeg(ang - 20), 70) * 0.004; p[I.dy] += el; p[I.ly] += guard * 0.3; p[I.hr] += 0.02 * Math.sin(t * 6); } else toward(p, HOP, hopW, I.live);
        run(p, runW, down ? 0.2 : 0, dt); break;
      }
      case 'dash': {
        play(T.dash, k, p); if (dir < 0) mirrorBody(p);
        const w = 1 - ease((k - 0.7) / 0.3); for (const [i, x] of dir > 0 ? DASH_ARMS_R : DASH_ARMS_L) p[i] += (x - p[i]) * w; break;
      }
      case 'jump': play(T.jump, k, p); if (Math.abs(vx) > 0.3) { p[I.hr] -= lim(vx / 4, 1) * 0.16; p[I.hw] -= lim(vx / 4, 1) * 0.3; } break;
      case 'slash': slash(p, since); break;
      case 'raise': {
        const w = k; p.set(RAISE); const j = 0.008 + 0.012 * w; p[I.rx] += j * Math.sin(t * 47); p[I.ry] += j * Math.sin(t * 53) + 0.02 * w; p[I.dx] += Math.cos(ang * RAD) * 0.22; p[I.cp] += 0.08 * w; p[I.hy] -= 0.05 * w; p[I.tall] = 0.5 * w; break;
      }
      case 'special': {
        const l = SPECIAL.land, h = l * 0.42; play(T.special, since, p); p[I.up] = HEAVE[I.up] * Math.sin(Math.PI * between(since, -0.04, l)) * (since < l ? 1 : 0); p[I.live] = ease((since - SPECIAL.len * 0.8) / (SPECIAL.len * 0.2));
        if (since > h && since < l) { const u = between(since, h, l), f = WAY.i(u) * 2.25 + 0.95; p[I.dy] = Math.sin(f); p[I.dz] = Math.cos(f); p[I.dx] = 0.12 + 0.3 * bump(u); p[I.ry] = 0.78 - 0.8 * u * u; p[I.rz] = 0.02 - 0.55 * Math.sin(Math.PI / 2 * u); }      // over the top, not through him
        p[I.tilt] = -0.16 * bump(since / l); break;
      }
      case 'fly': {
        const c = H.cut; if (c < 0) { play(T.leap, since, p); p[I.hy] += 0.02 * Math.sin(t * 9); break; }
        // through the crest over his head and down past his feet, and all of him goes round after it
        // the edge stands in the crest while all holds its breath, then goes down past his feet, and all of him goes round after it
        play(T.cleave, c, p); const down = clamp01((c - CLEAVE_AT[0]) / (CLEAVE_AT[1] - CLEAVE_AT[0])), f = (66 - 118 * ease(down)) * RAD, s = Math.sin(f), o = Math.cos(f); if (c < 0.52) { p[I.dx] = -0.12 + 0.5 * bump(down); p[I.dy] = s; p[I.dz] = -o; p[I.rx] = 0.24 + 0.16 * bump(down); p[I.ry] = 0.36 + 0.5 * s; p[I.rz] = -0.22 - 0.24 * o; p[I.live] = 0; }
        if (c > 0.52) p[I.flip] = -TAU * ease((c - 0.52) / 0.42); break;
      }
      case 'kneel': play(T.kneel, since, p); break;
      case 'slip': {
        const c = H.cut; play(T.slip, since, p); if (c >= 0) { play(T.rip, c, p); if (c < 0.42) { p[I.dx] += 0.16 * Math.sin(c * 46) * (1 - c / 0.42); p[I.rx] += 0.03 * Math.sin(c * 52); } else p[I.spin] = -TAU * ease((c - 0.42) / 0.36); }
        break;
      }
      case 'hurt': {
        const u = clamp01(k / 0.56), air = Math.sin(Math.PI * u) * (u < 1 ? 1 : 0); play(fall === 'fling' ? T.fling : T.star, k, p);
        if (fall === 'fling') { p[I.up] = 0.12 * (1 - u) + 0.3 * air; p[I.nr] += 0.3 * fallTo; p[I.hz] += 0.25 * air; } else if (fall === 'roll') { p[I.side] = -fallTo * TAU * (1 - (1 - u) ** 1.6); p[I.up] = 0.1 * (1 - u) + 0.5 * air; } else { p[I.spin] = fallTo * 2 * TAU * (1 - (1 - u) ** 1.7); p[I.tilt] = 0.3 * Math.sin(u * 9) * (1 - u); p[I.up] = 0.05 * (1 - u) + 0.22 * air; }
        const dizzy = ease((k - 0.6) / 0.1); p[I.nr] += 0.28 * dizzy * Math.sin(since * 19); p[I.nw] += 0.2 * dizzy * Math.cos(since * 19); break;
      }
      case 'down': play(T.down, k, p); if (k < 0.26) p[I.up] = 0.35 * Math.sin(Math.PI * k / 0.26); else p[I.up] = 0; p[I.nr] = 0.1 * Math.sin(t * 1.5); p[I.np] += 0.05 * Math.sin(t * 2); p[I.lx] += 0.035 * Math.sin(t * 9) * (Math.sin(t * 1.3) > 0 ? 1 : 0); break;
      case 'won': dance(p, since, t); break;
    }
  }
  /** A leap with a turn and a half towards the player; six beats from hip to hip, the sword to the other side each time; a last turn, sword up. */
  function dance(p: Pose, x: number, t: number) {
    const JUMP = 0.6, BEAT = 0.36, BEATS = 6, over = JUMP + BEAT * BEATS;
    if (x < JUMP) { const u = x / JUMP, air = Math.sin(Math.PI * u); p.set(CHEER); p[I.up] = 0.8 * air; p[I.spin] = 3 * Math.PI * ease(u); p[I.ay] = 0.3 * air; p[I.by] = 0.36 * air; p[I.ap] = p[I.bp] = -0.8 * air; p[I.hy] -= 0.12 * (1 - air); p[I.tall] = 0.8 * air - 0.4; return; }
    if (x < over) {
      const f = (x - JUMP) / BEAT, i = Math.floor(f), u = f - i, A = i % 2 ? GROOVE_B : GROOVE_A, Z = i % 2 ? GROOVE_A : GROOVE_B, w = i ? WAY.b(clamp01(u / 0.55)) : ease(u / 0.5); p.set(i ? Z : CHEER); toward(p, A, w);
      const h = Math.sin(Math.PI * clamp01(u / 0.5)); p[I.up] = 0.13 * h; p[I.tall] = 0.7 * h - 0.35; p[I.spin] = 3 * Math.PI; p[I.dy] += 0.25 * h; return;
    }
    const y = x - over, u = clamp01(y / 0.5), air = Math.sin(Math.PI * u); p.set(PROUD); p[I.spin] = 3 * Math.PI + TAU * WAY.o(u); p[I.up] = 0.35 * air; p[I.ay] = 0.2 * air; p[I.by] = 0.26 * air;
    p[I.hr] += 0.05 * Math.sin(t * 3); p[I.nr] = 0.1 * Math.sin(t * 3); p[I.hy] += 0.015 * Math.sin(t * 6); p[I.dx] += 0.1 * Math.sin(t * 3);
  }
  /** All the blows. x = seconds since it began. f = angle of the blade in its plane: wound up at once, through the enemy at `land`, a little too far, back. */
  function slash(p: Pose, x: number) {
    const C = CUT[cut], l = C.land, stay = l + STAY, deg = cutDeg * RAD, ux = Math.cos(deg) * left, uy = Math.sin(deg), held = x < C.stay, arc = (from: number, wait: number, to: number, end: number) => x < l ? from * (1 - WAY.i(between(x, wait * l, l))) : (to + 12) * SLOW(between(x, stay, end)) - 12 * WAY.s(between(x, end, end + 0.07));
    play(C.how, x, p); if (cut === 'legs' && dir < 0) { mirrorBody(p); if (x < C.stay) { p[I.ly] = 0.42; p[I.lz] = 0.05; } }
    if (!held) { p[I.live] = 1; if (cut === 'three') p[I.spin] = -sg * TAU * whirl(between(x, stay, 0.27)); return; }                              // free again: the player's own sword; the fading does the rest
    const far = 122 - 58 * Math.max(0, -uy) ** 2;                                                                                          // a cut downwards stops in front of him
    switch (cut) {
      case 'smash': {                                                                                                                       // one whole somersault, leaning so that the wheel of light is seen from behind
        p[I.flip] = -TAU * Math.min(1, between(x, 0, l * 0.9) ** 1.15); p[I.tilt] = sg * (0.6 - 0.35 * between(x, l * 0.5, l) + 0.55 * bump(between(x, l * 0.3, l))) * (1 - ease((x - l) / 0.1));
        const f = (x < l ? 165 - 127 * WAY.s(between(x, l * 0.05, l)) : 38 - 46 * SLOW(between(x, stay, l + 0.07))) * RAD, s = Math.sin(f), o = Math.cos(f), w = x < l ? -0.3 * (1 - between(x, l * 0.5, l)) : (sg * left > 0 ? 0.8 : 0.5) * SLOW(between(x, stay, l + 0.1));
        p[I.dx] = sg * w; p[I.dy] = s; p[I.dz] = -o; p[I.rx] = 0.1 + sg * w * 0.5; p[I.ry] = 0.32 + 0.3 * s; p[I.rz] = -0.24 - 0.32 * Math.max(0, o); p[I.px] = 1; p[I.py] = -0.2; p[I.pz] = 0.3; p[I.cw] -= sg * w * 0.8; break;
      }
      case 'legs': {
        const f = arc(-150, 0.12, 96, l + 0.1) * RAD, s = Math.sin(f), o = Math.cos(f); p[I.dx] = sg * s; p[I.dy] = 0.02; p[I.dz] = -o; p[I.rx] = 0.1 + sg * s * 0.46; p[I.ry] = 0.06; p[I.rz] = -0.22 - 0.36 * Math.max(-0.4, o); p[I.px] = 0.8; p[I.py] = 0.7; p[I.pz] = 0.3;
        p[I.hw] -= sg * s * 0.4; p[I.cw] -= sg * s * 0.5; p[I.cr] -= sg * s * 0.12; break;
      }
      case 'flank': p[I.spin] = -sg * TAU * (1 - (1 - between(x, 0, l)) ** 1.5) - sg * 0.35 * SLOW(between(x, stay, l + 0.11)); p[I.tilt] = -sg * 0.2 * bump(x / (l + 0.12)); swing(p, sg * 0.97, lim(uy, 0.6) * 0.35, arc(-116, 0.2, 98, l + 0.11), 0.9); break;
      case 'return': break;                                                                                                                 // the key frames say it all
      case 'bat': swing(p, ux, uy, arc(-130, 0.3, far, l + 0.1), 1.3); break;
      case 'one': swing(p, ux, uy, arc(-115, 0.08, far, 0.18), 1); break;
      case 'two': swing(p, ux, uy, arc(-115, 0.08, far, 0.18), 1.15); break;
      case 'three': swing(p, ux, uy, arc(-112, 0.08, 112, 0.18), 0.7); p[I.spin] = -sg * TAU * whirl(between(x, stay, 0.27)); break;
      case 'four': swing(p, ux, uy, arc(-128, 0.1, far, 0.19), 1.1); p[I.up] = 0.5 * Math.sin(Math.PI * between(x, -0.03, 0.14)); break;
      case 'last': swing(p, ux, uy, arc(-132, 0.1, far + 8, 0.2), 1.35); p[I.up] = 0.55 * Math.sin(Math.PI * between(x, -0.03, 0.13)); p[I.tilt] = -sg * 0.3 * bump(x / 0.2); break;
      case 'nick': swing(p, ux, uy, arc(-72, 0.2, 62, 0.15), 0.4); break;
      case 'clang': swing(p, ux, uy, x < l ? -72 * (1 - WAY.i(x / l)) : -80 * WAY.o(between(x, l, l + 0.08)) + 14 * Math.sin((x - l) * 90) * Math.exp(-(x - l) * 22), 0.5); p[I.hz] += 0.1 * between(x, l, l + 0.06); break;
    }
  }
  wear([]); return rig;
};
export default make;
