/**
 * Level 1, "the dummy that ran wild" (docs/MANECHIN.md). Contracts between rules, picture, words and sound.
 *
 * WORLD: hero 1.65 tall at (0, 0, 0), y up, facing -z; the camera is straight behind him, so x is right on the screen. The robot stands on his turntable at ROBOT_Z.
 * An angle of an arm is measured round the robot: 0 = towards the hero, + = the side of the screen with x > 0.
 * TIME: `now` and capture times are epoch ms (absNow()); `time` is the clock of the fight in seconds, bent by slow motion and hit-stops.
 */
import type { Intent, SwordSample, Text } from '../act/types.ts';
export type { Intent, SwordSample, Text } from '../act/types.ts';

export type Part = 0 | 1 | 2;
export type Side = -1 | 1;
/** What comes: an arm along the floor, an arm at the head, a piston from the ceiling. */
export type Ask = 'low' | 'high' | 'piston';
export type Answer = 'jump' | 'duck' | 'side';
export const ANSWER: Record<Ask, Answer> = { low: 'jump', high: 'duck', piston: 'side' };
/** What he sticks into an empty joint. */
export type Junk = 'broom' | 'umbrella' | 'pan';
/** What can fly off an arm. */
export type Piece = 'glove' | 'fore' | 'upper' | Junk;

export type ArmAct =
  | 'idle' | 'warn'   // drawn back at its side, at the height at which it will come
  | 'sweep'           // on its way through, and past him
  | 'stuck'           // jammed beside the hero: strike
  | 'back'            // on its way home, after a blow or free again
  | 'gone';
export interface ArmView {
  id: number; /** where it lives */ side: Side; /** 0 lower rail, 1 upper rail */ row: 0 | 1;
  act: ArmAct; /** seconds in it */ since: number;
  /** warn, sweep, stuck: how it comes, from which side; seconds until it passes the hero (< 0: since then). */
  ask: 'low' | 'high'; from: Side; left: number; /** the last of its link: it will jam beside the hero */ jams: boolean;
  has: Record<'glove' | 'fore' | 'upper', boolean>; junk: Junk | null;
}
export interface PistonView { act: 'up' | 'warn' | 'down'; since: number; /** seconds until it lands */ left: number; /** its middle */ x: number }
/** play: he has arms. bare: none left, he whirls close to the hero and takes blow after blow. stop: his motor dies. friend: awake again. */
export type Scene = 'intro' | 'play' | 'bare' | 'stop' | 'friend';
export type HeroAct = 'move' | 'dash' | 'jump' | 'duck' | 'slash' | 'hurt' | 'down' | 'won';
/** The kind of blow, as the rig of the hero knows it (src/garzi/art/hero.ts); null = a plain cut. */
export type Blow = 'smash' | 'flank' | null;
export interface HeroView {
  x: number; y: number; act: HeroAct; since: number; k: number; dir: Side; blow: Blow; degrees: number;
  hearts: number; safe: boolean; lean: number;
}
export interface DummyStats { seconds: number; /** moves that got him out of the way */ dodges: number; perfect: number; /** pieces struck off */ pieces: number; /** blows in the last part */ cracks: number; heartsLost: number; retries: number; stars: 1 | 2 | 3 }
export interface DummyView {
  now: number; time: number; /** 1 normal, less = slow motion, 0 = hit-stop */ pace: number;
  state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  part: Part; scene: Scene; sceneSince: number; /** share of the part, 0..1 */ progress: number;
  hero: HeroView; arms: readonly ArmView[]; piston: PistonView;
  robot: { z: number; /** 0 still .. 1 the carousel at full speed */ whirl: number; /** blows taken in the last part, 0..CRACKS */ cracks: number };
  /** Strike now. `arm`: which one is stuck; null = the robot himself. */
  chance: { arm: number | null; left: number; /** 1..0 */ k: number } | null;
  /** Time stands nearly still until he makes the move of `hint`. */ waiting: boolean;
  /** Shown small; null when he has shown that he knows. */
  hint: Answer | 'strike' | null; /** seconds until the moment the hint is about; Infinity: it waits for him */ hintLeft: number;
  sword: SwordSample | null; stats: DummyStats;
}
export type DummyEvent =
  | { type: 'part'; index: Part } | { type: 'warn'; ask: Ask; seconds: number; arm: number | null; from: Side } | { type: 'pass'; ask: Ask; arm: number | null }
  | { type: 'dash'; dir: Side } | { type: 'jump' } | { type: 'land' } | { type: 'duck' }
  | { type: 'evade'; ask: Ask; answer: Answer; perfect: boolean; nth: number }
  | { type: 'stuck'; arm: number } | { type: 'free'; arm: number } | { type: 'slash'; degrees: number; hits: boolean }
  | { type: 'tear'; arm: number; pieces: Piece[]; /** the whole arm is gone */ last: boolean; /** struck off by the player, or lost by himself */ by: 'you' | 'self'; degrees: number; nth: number }
  | { type: 'junk'; arm: number; what: Junk } | { type: 'bare' } | { type: 'crack'; nth: number; last: boolean; degrees: number } | { type: 'stop' } | { type: 'friend' }
  | { type: 'hurt'; ask: Ask; hearts: number; /** false in the first part: only a push */ cost: boolean } | { type: 'say'; text: Text; ms: number }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

/** src/manechin/sim.ts: `export class Dummy implements DummyRules`. */
export interface DummyRules {
  readonly view: DummyView; start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): DummyEvent[];
  pause(now: number, why: 'user'): void; resume(now: number): void; /** this part again, full hearts; what is off stays off */ retry(now: number): void;
}
