/**
 * The eclipse (docs/ECLIPSA.md): the end of level 5. Contracts between rules and picture; nobody changes them alone (a missing thing = an optional field with a comment).
 *
 * THE PLATE. Everything the beam can meet lives on one flat plate before the tower, as the player sees it: x to the RIGHT OF THE SCREEN, y up, 0,0 = middle of the picture, units of the world at the
 * tower's front (hero 1.65 tall). The plate is about 32 x 18. The hero's x, y are his place ON THE PICTURE in these units; the picture puts him nearer to the camera so that he appears there. So the angle of the
 * sword on the screen, the angle of the beam in the rules and the angle in the picture are one and the same.
 * THE TOWER is round, axis upright, radius TOWER. `orbit` (degrees) = from where one looks. A thing on the tower at angle `a` and height `h` is at x = sin(a - orbit) * r, y = h - height, in front if cos(a - orbit) > 0.
 * `height` = what height the middle of the picture looks at. `now` = epoch ms; `time` = seconds of the game, bent by slow motion. Degrees as in Intent.slash / SwordSample.angle: 0 right, 90 up.
 */
import type { Intent, SwordSample, Text } from '../act/types.ts';
export type { Intent, SwordSample, Text } from '../act/types.ts';

export const TOWER = 7, WIDE = 12, LOW = -7, HIGH = 5, HEARTS = 3, FLOCK = 6;
export type Act = 0 | 1 | 2 | 3;

/** One piece of his body. Order from the tip of the tail to the brow. `lit` 0 black .. 1 his own colours again; `covered` = behind the wing or the tower now. */
export const PATCHES = ['tailTip', 'tail', 'hip', 'legL', 'legR', 'belly', 'back', 'wingL', 'wingR', 'armL', 'armR', 'chest', 'neck', 'brow'] as const;
export type PatchName = typeof PATCHES[number];
export interface Patch { name: PatchName; /** on the tower */ a: number; h: number; r: number; /** on the plate */ x: number; y: number; /** size for the beam */ size: number; front: boolean; covered: boolean; lit: number; /** 0..1 the beam is on it now */ glow: number; /** optional: it is its turn, it takes all the light; the others only a share */ open?: boolean }

export type Mood =
  | 'arrive' | 'cling'    // holds on to the tower and looks at him
  | 'climb'               // moves round or up the tower, k 0..1
  | 'shield'              // a wing before the lit part
  | 'hide'                // behind the tower: only mirrors reach him
  | 'inhale' | 'breath'   // dark fire: the clash
  | 'swarm'               // calls shadows
  | 'dark'                // act 2: only his eyes
  | 'startled'            // light in his eyes, or a clash lost: stays still, all open
  | 'friend';             // the end
export interface Dragon { mood: Mood; /** 0..1 through the mood */ k: number; since: number; /** middle of his body on the tower */ a: number; h: number; /** head on the plate */ x: number; y: number; front: boolean; /** where he looks, plate */ look: { x: number; y: number }; /** all patches together 0..1 */ lit: number; /** optional: in the dark, 0 eyes shut .. 1 open */ eyes?: number; /** optional, mood shield: middle of what the wing hides; `way` = to this side one gets round its edge soonest */ cover?: { x: number; y: number; way: -1 | 1 } | null; /** 'coil' round the tower as until now; 'air' flies free round the hero; 'top' stands reared on the roof of the tower; 'sun' hovers high before the black sun, the camera looks up */ stance?: import('./pose.ts').Stance; /** away from the tower: middle of his body on the plate, size (1 = as far as the tower, 1.6 = near), turned -1 left .. 1 right; patches are laid out by pose.ts */ px?: number; py?: number; size?: number; turn?: number; /** 0..1 on the way from the stance before (`was`) to this one */ blend?: number; was?: import('./pose.ts').Stance }

/** A golden dish on an arm of the tower. `to` = what it points at now: another dish, the dragon, or nothing. */
export interface Mirror { id: number; a: number; h: number; r: number; x: number; y: number; size: number; front: boolean; /** direction in which it throws the light, degrees on the plate */ degrees: number; to: { kind: 'mirror' | 'dragon' | 'none'; id: number }; /** 0..1 light on it */ glow: number; /** 1..0 turning after a slash */ turning: number; /** optional: aim here first, it shines by itself */ first?: boolean }
/** A shadow with eyes. `left` = life 1..0 in the light. */
export interface Shade { id: number; x: number; y: number; /** how near: 0 far at the tower .. 1 at the hero */ near: number; size: number; left: number; goal: 'hero' | 'light'; state: 'flying' | 'gone'; since: number }
/** The beam: points on the plate, first = tip of his sword; ends where it meets something. More than two points = by way of mirrors. */
export interface Beam { on: boolean; degrees: number; path: readonly { x: number; y: number }[]; /** 0..1 */ power: number; /** half width on the plate */ half: number; hits: 'patch' | 'mirror' | 'shade' | 'breath' | 'tower' | 'sky' }
/** Beam against dark fire. `at` 0 = at the hero .. 1 = at his jaws; x, y the ball between them. `push` 1..0 after a slash. */
export interface Clash { at: number; x: number; y: number; push: number; left: number; big: boolean; /** optional: 0..1 his fire flickers weak now, a slash pushes about twice as far */ weak?: number; /** the last clash: 0, 1, 2 = how many of its three steps are won; each breaks a ring of the eclipse */ step?: number }
/** Shadow rain: dark splinters; the shield stops them. */
export interface Shard { id: number; x: number; y: number; near: number; since: number }

export interface Hero { x: number; y: number; vx: number; vy: number; bank: number; dive: number; flap: number; /** 1..0 after a hit */ hurt: number; hearts: number; shield: boolean; raise: boolean; slash: number; degrees: number; /** pups with him, each makes the beam wider */ mates: number; /** optional: 0..1 near to him: stronger beam, but shadows and fire come faster */ close?: number }
export interface Stats { seconds: number; painted: number; shades: number; clashes: number; mirrors: number; heartsLost: number; retries: number }
export interface EclipseView {
  now: number; time: number; pace: number; state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  act: Act; progress: number; /** short scenes without danger */ scene: { what: 'eclipse' | 'mirrors' | 'dark' | 'last' | 'ascend' /* he flies up before the black sun, the camera turns up after him */ | 'sunrise'; k: number } | null;
  orbit: number; height: number; /** 0 = the light of the corona .. 1 = nothing but eyes and beam */ gloom: number; /** the black disc over the sun 1..0 */ eclipse: number;
  hero: Hero; beam: Beam; dragon: Dragon; patches: readonly Patch[]; mirrors: readonly Mirror[]; shades: readonly Shade[]; shards: readonly Shard[]; clash: Clash | null;
  hint: 'aim' | 'mirror' | 'slash' | 'sweep' | 'eyes' | 'shield' | 'raise' | 'left' | 'right' | null; sword: SwordSample | null; stats: Stats;
  /** optional: a true rest for the arm, 0..1 through it, nothing dangerous; null = none */ rest?: number | null; /** optional: what the light is wanted for most now, for a discreet mark */ aim?: { x: number; y: number; kind: 'patch' | 'mirror' | 'shade' | 'eyes' | 'breath' } | null;
}
export type EclipseEvent =
  | { type: 'act'; index: Act } | { type: 'scene'; what: 'eclipse' | 'mirrors' | 'dark' | 'last' | 'ascend' | 'sunrise' } | { type: 'mood'; mood: Mood; seconds: number }
  | { type: 'lit'; patch: PatchName; x: number; y: number } /* a piece is his own colour again */ | { type: 'dimmed'; patch: PatchName }
  | { type: 'mirror'; id: number; on: boolean } | { type: 'turn'; id: number } | { type: 'behind' } /* light by way of mirrors has found him */
  | { type: 'swarm'; count: number; from: 'left' | 'right' | 'above' } | { type: 'shade'; id: number; x: number; y: number } /* gone in the light */ | { type: 'bitten' }
  | { type: 'clash'; big: boolean } | { type: 'push'; at: number; /** optional: in a weak moment */ strong?: boolean } | { type: 'clashWon'; x: number; y: number } | { type: 'step'; step: number } /* a ring of the eclipse breaks */ | { type: 'leap'; to: import('./pose.ts').Stance } | { type: 'pass'; side: 'left' | 'right' } /* flies by very near in the dark: wind and a "Boo!", no harm */ | { type: 'clashLost' }
  | { type: 'eyes' } /* found in the dark */ | { type: 'rain'; seconds: number } | { type: 'blocked' } | { type: 'hurt'; hearts: number } | { type: 'mate'; lost: number } | { type: 'slash'; degrees: number } | { type: 'flap' }
  | { type: 'warn'; what: 'breath' | 'swarm' | 'rain'; seconds: number; from?: 'left' | 'right' | 'above' } | { type: 'raise' } | { type: 'sunrise' } | { type: 'say'; who: 'dragon' | 'pup'; text: Text; ms: number }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };
export interface EclipseOptions { seed: number; act?: Act; only?: boolean; /** a body before the camera: `lean` is the place, wider beam, slower warnings */ body?: boolean }
/** src/eclipsa/sim.ts: `export class Eclipse implements EclipseGame`. No DOM, no three, no clock; chance only from the seed; `view` is one object, written anew on every tick. */
export interface EclipseGame { readonly view: EclipseView; start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): EclipseEvent[]; pause(now: number, why: 'user'): void; resume(now: number): void; retry(now: number): void }
/** src/eclipsa/bot.ts: `export class EclipseBot implements ActInput`, constructor({ seed, skill, body }), GOOD, KID, SLOW. */
