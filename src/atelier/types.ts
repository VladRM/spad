/**
 * Level 1, "cut and build" (docs/ATELIER.md). Contracts between rules and picture; nobody changes them alone.
 *
 * WORLD: the hero stands at 0,0,0 and looks along -z; right on the screen is +x, y up, the camera is behind him (+z). Units: hero 1.65 tall.
 * ANGLES: degrees as in Intent.slash: 0 = to the right on the screen, 90 = up. A line has two ends, so 20 and 200 are the same line.
 * A block is seen flat from the front: its lines lie in its own x, y, turned by `turn`. TIME: `now` = epoch ms; `time` = clock of the game in s, bent by hit-stop and slow motion.
 */
import type { Intent, SwordSample, Text } from '../act/types.ts';
export type { Intent, SwordSample, Text } from '../act/types.ts';

export type Part = 0 | 1 | 2;
export const HEARTS = 5;
/** What the robot is made of, in the order of the level. `heart` = the golden star of his chest, the last block. */
export const PIECES = ['base', 'foot_R', 'foot_L', 'body', 'arm_R', 'arm_L', 'spring', 'hand_R', 'hand_L', 'head', 'ear_R', 'ear_L', 'lamp', 'heart'] as const;
export type Piece = typeof PIECES[number];

/** A white line on a block. `out`: direction (in the block) in which the waste lies; the line runs across it, `d` from the middle of the block. */
export interface Line {
  out: number; d: number;
  cut: boolean; /** signed degrees between the cut and the line; 0 = clean, it was drawn straight */ err: number; by: 'you' | 'helper' | null;
  /** Game seconds since it was cut. */ since: number;
}
export interface Block {
  id: number; piece: Piece; lines: readonly Line[];
  /** Middle in the world; `turn` = how far it has rolled, degrees; `spin` = degrees/s. */
  x: number; y: number; z: number; turn: number; spin: number;
  /** 'come' flies in (k 0..1), 'float' can be cut, 'done' everything is cut, the piece is on its way to the robot (k 0..1). */
  state: 'come' | 'float' | 'done'; since: number; k: number;
  /** 0 fresh .. 1 has sunk to the floor: then the helper pushes it up. */ sunk: number; falls: number;
  /** Somebody hangs before it: do not cut now. */ covered: boolean;
}
/** What the robot throws. `mark`: degrees of its white line, null = any direction will do. */
export interface Thing {
  id: number; kind: 'crate' | 'wheel' | 'coil'; x: number; y: number; z: number; mark: number | null;
  /** Seconds until it arrives, 0..1 on its way. */ left: number; k: number;
  state: 'fly' | 'cut' | 'back' /* cut clean on its line: it flies home */ | 'hit'; since: number; degrees: number;
}
export interface Fitted { /** the piece sits on the robot */ on: boolean; since: number; /** what remains of every cut, degrees, as in Line.err */ errs: readonly number[]; /** all in one breath */ breath: boolean }
export type Mood = 'asleep' | 'wake' | 'throw' | 'laugh' | 'dizzy' | 'kneel' | 'alive';
export interface AtelierStats { seconds: number; lines: number; clean: number; /** by the helper */ helped: number; breaths: number; breathsOf: number; oops: number; snips: number; returned: number; heartsLost: number; retries: number; /** 0..1, how straight the robot is */ straight: number; stars: 1 | 2 | 3 }
export type Ask = 'line' | 'any' | 'wait' | 'raise';
export interface AtelierView {
  now: number; time: number; pace: number; state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  part: Part; /** 0..1 of this part */ progress: number;
  /** 'work' = blocks; 'wake' = he opens his eyes; 'game' = he throws; 'heart' = he kneels, the last block; 'spark' = sword up; 'light' = the end. */ scene: 'work' | 'wake' | 'game' | 'heart' | 'spark' | 'light'; sceneSince: number;
  hero: { act: 'idle' | 'slash' | 'raise' | 'hurt' | 'won'; since: number; degrees: number; hearts: number; safe: boolean; raise: number; lean: number };
  blocks: readonly Block[]; things: readonly Thing[];
  robot: { pieces: Record<Piece, Fitted>; mood: Mood; since: number; x: number; z: number };
  /** Who drifts by on a hook: 'helper' or his 'pot'. k 0..1 across; `hit` = seconds since he was struck, -1 = not. */ passer: { what: 'helper' | 'pot'; x: number; y: number; z: number; k: number; hit: number } | null;
  /** The helper pushes this block (id), -1 = none. */ push: number;
  hint: Ask | null; sword: SwordSample | null; stats: AtelierStats;
}
export type AtelierEvent =
  | { type: 'part'; index: Part } | { type: 'block'; id: number; piece: Piece } | { type: 'slash'; degrees: number } | { type: 'whiff' }
  /** `nth` of the block, from 1; `degrees` = where the cut really went, on the screen. */
  | { type: 'cut'; id: number; line: number; degrees: number; err: number; clean: boolean; nth: number; of: number; by: 'you' | 'helper' }
  | { type: 'slip'; id: number; degrees: number } | { type: 'done'; id: number; piece: Piece; breath: boolean } | { type: 'fit'; piece: Piece }
  | { type: 'push'; id: number } | { type: 'pass'; what: 'helper' | 'pot' } | { type: 'oops'; what: 'helper' | 'pot'; degrees: number }
  | { type: 'wake' } | { type: 'throw'; id: number } | { type: 'snip'; id: number; degrees: number; marked: boolean; clean: boolean } | { type: 'bonk'; id: number }
  | { type: 'hurt'; hearts: number } | { type: 'kneel' } | { type: 'raise' } | { type: 'spark' } | { type: 'light' }
  | { type: 'say'; who: 'helper' | 'enemy'; text: Text; ms: number } | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

/** What the game hands to the rules: `plain` = a click or key without a direction of its own. */
export type Move = Intent & { plain?: boolean };
export interface AtelierOptions { seed: number; part?: Part; /** ends after this part */ only?: boolean; /** tempo for a body before the camera */ body?: boolean; hand?: 'left' | 'right' }
