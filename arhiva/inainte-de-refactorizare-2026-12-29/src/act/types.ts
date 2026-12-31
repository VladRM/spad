/**
 * Contracts of the action level (docs/LUPTA.md). Everything in src/act is written against this file; nobody changes it alone.
 *
 * WORLD: units as in src/joc (hero 1.65 tall), y up, arena centre = (0,0,0), round floor. Directions are angles in RADIANS:
 *   dir(a) = (sin a, 0, cos a). The hero stands at  boss + r * dir(theta); the camera is behind him, looking at the boss, so
 *   the player's right = growing theta. The boss faces dir(yaw). rel = wrap(theta - yaw): 0 = the hero is in front of it,
 *   +PI/2 = the hero is at its side "R" (the +x side of the model when it faces +z, nodes *_R), -PI/2 = side "L", PI = behind.
 * TIME: `now` and capture times are epoch ms (absNow()). The simulation has its own clock `time` (seconds) that slow motion bends.
 */
import type { SwordSample, Text } from '../joc/types.ts';
export type { SwordSample, Text } from '../joc/types.ts';

// ───────────────────────── input
/** What the player is doing at one instant (one per camera frame or per key change / display frame). `t` = capture time. */
export interface Intent {
  t: number;
  /** Where the body stands, -1..1, for the look of the hero only (0 = middle). */
  lean: number;
  /** Direction held: a step to the side that has not been taken back. */
  move: -1 | 0 | 1;
  duck: boolean; shield: boolean;
  /** Sword held up above the head. */
  raise: boolean;
  /** Edges, on this very sample. `ago` = ms since the movement began (the player acted that much earlier). */
  dash: { dir: -1 | 1; ago: number } | null;
  jump: { ago: number } | null;
  /** degrees as in src/track: direction in which the tip travelled on the screen; power 0..1. */
  slash: { degrees: number; power: number; ago: number } | null;
  /** The sword for the picture; null = invent a pose. */
  sword: SwordSample | null;
  trouble: 'missing' | 'close' | null;
}
export interface ActInput {
  readonly kind: 'keys' | 'camera' | 'bot';
  start(): Promise<void>; stop(): void;
  /** Oldest first. The bot looks at the view. */
  poll(now: number, view: ActView): Intent[];
}

// ───────────────────────── the fight as the picture, the sound and the words see it
export type AttackId = 'stab' | 'sweep' | 'wave' | 'roll' | 'bolt' | 'charge' | 'claw';
export type Side = 'L' | 'R';
export type Part = 'batteryL' | 'batteryR' | 'core';
export type BossAct =
  | 'intro' | 'idle' | 'attack'
  | 'stuck'      // tail in the floor after a missed stab
  | 'open'       // short recovery after an attack, guard down
  | 'stunned'    // dizzy: hit the wall, its own lightning, the epic blow; the core shows in phase 3
  | 'break'      // a battery has just burst: big reaction, phase change
  | 'final'      // zero energy: on its knees, waiting for the last blow
  | 'defeated';
export interface BossView {
  x: number; z: number; yaw: number;
  act: BossAct;
  /** Seconds in this act / its share 0..1 (0 when it has no fixed length). */
  since: number; k: number;
  attack: {
    id: AttackId;
    /** warn: the player still has time; hit: dangerous now; after: follow-through. */
    stage: 'warn' | 'hit' | 'after';
    /** Share of this stage 0..1, seconds left in it. */
    k: number; left: number;
    /** Side from which a sweep / claw comes; for repeated attacks which one of how many. */
    side: Side; nth: number; of: number;
    /** World point aimed at (stab, bolt, charge end); `locked`: it no longer follows the hero. */
    x: number; z: number; locked: boolean;
  } | null;
  /** Energy 0..1 of the whole and of every part; broken batteries are 0. */
  hp: number; parts: Record<Part, number>;
  /** The part an attack from the hero's present place would hit; null = armour. */
  exposed: Part | 'tail' | null;
  /** ms since the last hit it took, and how hard (0..1); for flashes and recoil. */
  hurt: { since: number; power: number; part: Part | 'tail' | 'armour' };
}
export type HeroAct = 'intro' | 'move' | 'dash' | 'jump' | 'duck' | 'slash' | 'raise' | 'epic' | 'hurt' | 'down' | 'won';
export interface HeroView {
  x: number; z: number; /** height of the feet above the floor */ y: number;
  theta: number; r: number;
  /** Speed around the boss, units/s, signed (+ = to the player's right). */
  v: number;
  act: HeroAct; since: number; k: number;
  shield: { on: boolean; /** seconds since raised */ since: number; energy: number; broken: boolean };
  /** Number of the blow in the combo 1..3, direction on the screen in degrees. */
  slash: { n: 1 | 2 | 3; degrees: number } | null;
  epic: { /** 0..1, 1 = ready */ charge: number; ready: boolean; /** 0..1 while the sword is held up */ raised: number };
  hearts: number; maxHearts: number; safe: boolean /* invulnerable, blinking */;
  lean: number;
}
/** Things that travel by themselves. */
export type Hazard =
  /** Ring on the floor around (x,z); harmful near `r` below height `h`. */
  | { kind: 'ring'; id: number; x: number; z: number; r: number; max: number; h: number }
  /** Barrel lying across its way, rolling along dir(dir). `spin` radians. */
  | { kind: 'barrel'; id: number; x: number; z: number; dir: number; r: number; len: number; spin: number }
  /** Ball of lightning; `mine`: sent back by the shield. */
  | { kind: 'bolt'; id: number; x: number; y: number; z: number; mine: boolean }
  /** Blade of light of the epic blow, flying along dir(dir). */
  | { kind: 'blade'; id: number; x: number; z: number; dir: number; size: number };
export interface ActStats { seconds: number; hits: number; best: number; heartsLost: number; perfect: number; reflected: number; epics: number; jumps: number; ducks: number; dashes: number; retries: number }
export interface ActView {
  now: number; /** fight clock, s */ time: number; /** 1 = normal, less = slow motion, 0 = hit-stop */ pace: number;
  state: 'intro' | 'fight' | 'paused' | 'lost' | 'won';
  why: 'missing' | 'close' | 'user' | null;
  phase: 0 | 1 | 2;
  boss: BossView; hero: HeroView; hazards: readonly Hazard[];
  /** 0..1: how hot the fight is, for music and light. */
  heat: number;
  /** Small word beside the hero: the move that answers what is coming; null most of the time (see the rules). */
  hint: 'left' | 'right' | 'side' | 'jump' | 'duck' | 'shield' | 'epic' | 'finish' | null;
  combo: number;
  sword: SwordSample | null;
  stats: ActStats;
}
export type ActEvent =
  | { type: 'phase'; index: 0 | 1 | 2 }
  | { type: 'say'; who: 'helper' | 'enemy'; text: Text; ms: number }            // never stops the fight
  | { type: 'warn'; attack: AttackId; seconds: number; side: Side; nth: number }
  | { type: 'lock'; attack: AttackId }                                          // the aim no longer follows
  | { type: 'strike'; attack: AttackId; nth: number; x: number; z: number }     // it lands (floor, air, wall)
  | { type: 'dash'; dir: -1 | 1 } | { type: 'jump' } | { type: 'land' } | { type: 'duck' }
  | { type: 'evade'; attack: AttackId; perfect: boolean }
  | { type: 'shield'; on: boolean } | { type: 'absorb'; attack: AttackId; energy: number } | { type: 'reflect' } | { type: 'shieldBreak' }
  | { type: 'slash'; n: 1 | 2 | 3; degrees: number }                             // the blow starts
  | { type: 'hit'; part: Part | 'tail' | 'armour'; power: number; n: 1 | 2 | 3 | 0; combo: number; x: number; y: number; z: number } // it lands; n = 0: epic or reflected
  | { type: 'miss' }                                                             // nothing in reach
  | { type: 'epicReady' } | { type: 'raise' } | { type: 'epic' }
  | { type: 'stun'; why: 'wall' | 'reflect' | 'epic' } | { type: 'stuck' }
  | { type: 'break'; part: Part }
  | { type: 'hurt'; attack: AttackId; hearts: number } | { type: 'heal'; hearts: number }
  | { type: 'final' } | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

// ───────────────────────── the picture
import type { Object3D, Vector3 } from 'three';
export interface BossRig {
  /** update() places it at boss.x/z and turns it by yaw. Model faces +z at yaw 0. */
  root: Object3D;
  /** World positions after update(). 'cannon' = where bolts leave, 'stinger' = the end of the tail. */
  point(what: Part | 'tail' | 'cannon' | 'stinger' | 'clawL' | 'clawR' | 'head', out: Vector3): Vector3;
  update(v: ActView, t: number, dt: number): void;
}
export interface HeroActRig {
  /** update() places it (x, y, z) and turns it towards the boss. */
  root: Object3D;
  hilt: Vector3; tip: Vector3; /** middle of the shield */ guard: Vector3; chest: Vector3;
  wear(rewards: string[]): void; hand(h: 'left' | 'right'): void;
  update(v: ActView, t: number, dt: number): void;
}
export type MakeBoss = () => Promise<BossRig>;
export type MakeActHero = () => Promise<HeroActRig>;
