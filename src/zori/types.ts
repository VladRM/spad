/**
 * The fight of level 5, "the dragon of the sun" (docs/ZORI.md). Contracts between rules, picture, words and sound.
 *
 * WORLD: hero 1.65 tall round (0, 0, 0), y up, facing +z; the camera is straight behind him, so -x is right on the screen. The dragon comes out of +z, passes and is gone behind the camera.
 * TIME: `now` and capture times are epoch ms (absNow()); `time` is the clock of the fight in seconds, bent by slow motion and hit-stops.
 */
import type { Intent, SwordSample, Text } from '../act/types.ts';
export type { Intent, SwordSample, Text } from '../act/types.ts';

export type Part = 0 | 1 | 2;
export type Side = -1 | 1;
/**
 * What comes. skim: he glides over the ground behind a wave of fire. over: he flies low over the hero's head. ball, jet: his fire.
 * up, down: on his back, a thief with a chain, above a crest / under a wing.
 */
export type Ask = 'skim' | 'over' | 'ball' | 'jet' | 'up' | 'down';
export type Answer = 'jump' | 'duck' | 'shield';
export const ANSWER: Record<Ask, Answer> = { skim: 'jump', over: 'duck', ball: 'shield', jet: 'shield', up: 'jump', down: 'duck' };
/** Dodge and blow in one: the target is there only while it passes. */
export const combo = (a: Ask) => a !== 'ball' && a !== 'jet';
/** What a good pass strikes off him, for good. */
export type Plate = 'horn' | 'greaves' | 'left' | 'cuffs' | 'right' | 'breast' | 'crest' | 'belt' | 'spine';
/** play: passes, or thieves. last: the last chain, he waits for the blow. sun: it is free. friend: morning. */
export type Scene = 'intro' | 'play' | 'last' | 'sun' | 'friend';
export type HeroAct = 'move' | 'jump' | 'duck' | 'slash' | 'shield' | 'hurt' | 'down' | 'won';

/** The moment of a pass: he got out of the way and time hangs until he strikes, or until it is too late. */
export interface RideView { ask: Ask; /** real seconds since the touch */ since: number; /** 1..0: what is left of the moment */ k: number; /** real seconds since the blow landed; -1: not yet */ struck: number; degrees: number; perfect: boolean }
export interface HeroView { y: number; act: HeroAct; since: number; k: number; degrees: number; hearts: number; safe: boolean; lean: number; shield: boolean }
export interface DragonView {
  /** What he is about to do; null: he turns, far away. */ ask: Ask | null; /** seconds until it touches; length of its warning */ left: number; warn: number;
  /** What he did last, and seconds since then. */ was: Ask | null; gone: number; /** the side on which he turns away */ side: Side; /** back at once, from close by */ back: boolean;
  /** Seconds since his own ball hit him; he is slower until his next pass is over. */ dizzy: number; slow: boolean;
  /** Seconds since the last plate flew. */ hit: number; off: Record<Plate, boolean>; plates: number;
}
export interface BallView { act: 'none' | 'fly' | 'back' | 'stopped'; since: number; /** seconds until it is at the hero (fly) */ left: number }
export interface ThiefView { id: number; ask: 'up' | 'down'; side: Side; /** seconds until he is reached; < 0: behind */ left: number; act: 'hold' | 'hit' | 'free' | 'laugh'; since: number; degrees: number }
export interface DawnStats { seconds: number; dodges: number; perfect: number; /** combos that landed, of those that came */ strikes: number; passes: number; /** balls sent back */ returned: number; heartsLost: number; retries: number; stars: 1 | 2 | 3 }
export interface DawnView {
  now: number; time: number; /** 1 normal, less = slow motion, 0 = hit-stop */ pace: number;
  state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  part: Part; scene: Scene; sceneSince: number; /** share of the part, 0..1 */ progress: number;
  hero: HeroView; dragon: DragonView; ball: BallView; /** seconds since the jet reached the hero; -1: none */ jet: number;
  ride: RideView | null;
  /** On his back: units run, chains broken of all, the thieves in sight. */ run: number; chains: number; thieves: readonly ThiefView[];
  /** Shown small; null when he has shown that he knows. */
  hint: Answer | 'strike' | null; /** seconds until the moment the hint is about; Infinity: it waits */ hintLeft: number;
  sword: SwordSample | null; stats: DawnStats;
}
export type DawnEvent =
  | { type: 'part'; index: Part } | { type: 'warn'; ask: Ask; seconds: number; back: boolean } | { type: 'pass'; ask: Ask }
  | { type: 'jump' } | { type: 'land' } | { type: 'duck' } | { type: 'shield'; on: boolean } | { type: 'slash'; degrees: number }
  | { type: 'evade'; ask: Ask; perfect: boolean } | { type: 'spit' } | { type: 'blow' }
  /** The blow of a pass landed. */ | { type: 'hit'; ask: Ask; plate: Plate | null; degrees: number; perfect: boolean; nth: number }
  /** Out of the way, but no blow. */ | { type: 'miss'; ask: Ask }
  /** It came off by itself. */ | { type: 'loose'; ask: Ask; plate: Plate | null }
  | { type: 'return' } | { type: 'dizzy' } | { type: 'stop'; ask: Ask }
  | { type: 'board' } | { type: 'last' } | { type: 'free'; by: 'you' | 'self' } | { type: 'dawn' }
  /** No dodge was read, but he struck in time: the blade parts the fire, he staggers, no heart lost. */ | { type: 'spared'; ask: Ask }
  | { type: 'hurt'; ask: Ask; hearts: number } | { type: 'say'; text: Text; ms: number }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

/** src/zori/sim.ts: `export class Dawn implements DawnRules`. */
export interface DawnRules {
  readonly view: DawnView; start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): DawnEvent[];
  pause(now: number, why: 'user'): void; resume(now: number): void; /** this part again, full hearts; what is off stays off */ retry(now: number): void;
}
