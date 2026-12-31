/**
 * Contracts of level 5, third version: the fight with the Sun Dragon (docs/SOLAR.md). It is the fight of level 4 (src/act, docs/LUPTA.md) with another boss: the player moves freely round him, strikes whenever he likes, the camera is behind him.
 * Same world, directions and clocks as src/act/types.ts: dir(a) = (sin a, 0, cos a); hero at boss + r * dir(theta), camera behind him; the boss looks along dir(yaw); rel = wrap(theta - yaw), +PI/2 = the hero is at its side "R" (+x of a model that faces +z). `time` is bent by slow motion.
 * Nobody changes this file alone. likeAct()/eventLikeAct() (like.ts) turn view and events into those of level 4, so that its hud, hero and input can be used as they are.
 */
import type { ActEvent, ActStats, ActView, BossAct, BossView, HeroActRig, HeroView as ActHero, Part, Side } from '../act/types.ts';
import type { Object3D, Vector3 } from 'three';
export type { ActInput, ActStats, BossAct, HeroAct, HeroActRig, Intent, Part, Side, SwordSample, Text } from '../act/types.ts';

export type AttackId =
  | 'stab'     // CLAW SLAM: lifts one front claw high (`side`), slams it into the circle on the floor; missed: it is stuck there. -> step aside
  | 'sweep'    // TAIL: whips round at head height. -> duck
  | 'wave'     // rears up on his hind legs, crashes down: a ring of fire runs over the floor. -> jump
  | 'bolt'     // three little suns out of his mouth at the chest. -> shield (perfect: sent back)
  | 'charge'   // DIVE: takes off, turns, comes down along the broad lane on fire, crashes into the bumpers. -> step aside; he is dizzy
  | 'claw'     // quick swipe at somebody who stays close before him. -> away, duck, shield; or STRIKE it in time = parry, he is dizzy for a moment
  | 'breath'   // THE GREAT FIRE: a jet from his mouth along a lane at the hero, burns attack.len seconds. -> hold the shield (it splits; what is caught lights the sword: `hero.fire`), or step out of the lane
  | 'scythe'   // a jet along the floor that sweeps from one side to the other like a hand of a clock. -> jump over it when it comes
  | 'rain';    // flies up over the middle, spits suns into the sky that fall one after another into circles where the hero stands. -> step, step, step
export interface BossAttack {
  id: AttackId; /** warn: still time; hit: dangerous now; after: follow-through */ stage: 'warn' | 'hit' | 'after';
  /** share of this stage 0..1, seconds left in it, its length */ k: number; left: number; len: number;
  /** side from which claw, tail, scythe come */ side: Side; nth: number; of: number;
  /** point aimed at (stab, rain, bolt, breath: end of the lane; charge: end of the run); `locked`: follows the hero no more */ x: number; z: number; locked: boolean;
  /** world angle of the lane or jet now: charge, breath; scythe: turns during `hit` from one side to the other */ dir: number;
  /** breath: it breaks on the shield now */ blocked: boolean;
}
export interface DragonBoss extends Omit<BossView, 'attack'> { /** height of his feet above the floor: > 0 while he flies */ y: number; attack: BossAttack | null }
export interface SolarHero extends ActHero { /** 0..1: caught fire burns on the sword: every blow is a blow of fire until it is used up */ fire: number }
/** ring: fire on the floor; bolt: little sun; blade: the hero's epic blow; meteor: falls to (x, z), `k` 0..1 = share of its fall, lands at 1. */
export type Hazard = Extract<ActView['hazards'][number], { kind: 'ring' | 'bolt' | 'blade' }> | { kind: 'meteor'; id: number; x: number; z: number; k: number };
export interface SolarStats extends ActStats { parries: number; fires: number }
/** Parts: batteryL / batteryR = the golden solar collectors at the root of his wings (left, right of the model); core = the sun in his chest. Phase 0 both wings whole, 1 one broken, 2 both broken, the sun in his chest burns openly. */
export interface SolarView extends Omit<ActView, 'boss' | 'hero' | 'hazards' | 'stats'> { boss: DragonBoss; hero: SolarHero; hazards: readonly Hazard[]; stats: SolarStats }

type Own = 'warn' | 'lock' | 'strike' | 'evade' | 'absorb' | 'hurt' | 'hit' | 'stun';
/** Those of level 4 with these attacks; and what is new. */
export type SolarEvent =
  | Exclude<ActEvent, { type: Own }>
  | { type: 'warn'; attack: AttackId; seconds: number; side: Side; nth: number } | { type: 'lock'; attack: AttackId }
  | { type: 'strike'; attack: AttackId; nth: number; x: number; z: number }
  | { type: 'evade'; attack: AttackId; perfect: boolean } | { type: 'absorb'; attack: AttackId; energy: number } | { type: 'hurt'; attack: AttackId; hearts: number }
  /** a blow lands on him at (x, y, z); `fire`: with the burning sword; `degrees`: direction of the cut on the screen (as slash) */
  | { type: 'hit'; part: Part | 'tail' | 'armour'; power: number; n: 0 | 1 | 2 | 3; combo: number; x: number; y: number; z: number; fire: boolean; degrees: number; /** he is helpless: it goes deep */ deep: boolean }
  | { type: 'stun'; why: 'wall' | 'reflect' | 'epic' | 'parry' }
  | { type: 'parry'; side: Side } | { type: 'ignite' } /* caught fire jumps to the sword */ | { type: 'fireOut' }
  | { type: 'takeoff' } | { type: 'touchdown'; x: number; z: number };

// ───────────────────────── the picture
export type Spot = Part | 'tail' | 'mouth' | 'stinger' /* end of the tail */ | 'clawL' | 'clawR' | 'head' | 'wingL' | 'wingR' /* middle of the wing */;
export interface DragonRig {
  /** update() places it at boss.x/y/z and turns it by yaw. The figure faces +z at yaw 0. */
  root: Object3D;
  /** World positions after update(). */
  point(what: Spot, out: Vector3): Vector3;
  /** Direction in which the mouth points, world, unit length. */
  aim(out: Vector3): Vector3;
  update(v: SolarView, t: number, dt: number): void;
  onEvent(e: SolarEvent, v: SolarView): void; reset(): void;
}
export type MakeDragon = () => Promise<DragonRig>;
export interface SolarArena {
  root: Object3D; haze: import('three').Color; fog: { near: number; far: number };
  update(v: SolarView, t: number, dt: number): void; onEvent(e: SolarEvent, v: SolarView): void; reset(): void;
  /** Light of fire at a place for this picture; the strongest wins. */
  glow(at: Vector3, power: number, reach?: number): void;
}
export type MakeArena = (gl: import('three').WebGLRenderer, scene: import('three').Scene) => Promise<SolarArena>;
export interface SolarRigs { hero: HeroActRig; boss: DragonRig; arena: SolarArena; camera: import('three').PerspectiveCamera }
/** What bursts and burns: one class for the attacks (view/fx/attacks.ts), one for what happens to the dragon when he is struck (view/fx/wounds.ts). `dt` fight seconds, `real` seconds of the player. */
export interface SolarFx { root: Object3D; update(v: SolarView, events: readonly SolarEvent[], r: SolarRigs, dt: number, real: number): void; reset(): void; /** everything visible once, for compiling */ warm(on: boolean): void }
