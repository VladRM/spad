/**
 * Level 3, the fight at the gate: the stubborn beetle (docs/CARABUS.md). Contracts between rules, picture, words and sound.
 *
 * WORLD: hero 1.65 tall, y up, facing -z; the camera is always straight behind him, so x is right on the screen. He fights at (0, 0, 0); after a crash into the gate he runs there, and hops back.
 * The beetle's home is HOME_Z, the doors of the gate stand at GATE_Z, behind the camera is the moat with its wall (nobody ever sees it: one hears him bounce off it).
 * TIME: `now` and capture times are epoch ms (absNow()); `time` is the clock of the fight in seconds, bent by slow motion and hit-stops.
 */
import type { Intent, SwordSample, Text } from '../act/types.ts';
export type { Intent, SwordSample, Text } from '../act/types.ts';

export type Round = 0 | 1 | 2;
export type Side = -1 | 1;
/** Horns along the pavement, horns at the head, himself at full speed, a stone out of the pavement. */
export type Ask = 'low' | 'high' | 'charge' | 'stone';
export type Answer = 'jump' | 'duck' | 'side' | 'shield';
export const ANSWER: Record<Ask, Answer> = { low: 'jump', high: 'duck', charge: 'side', stone: 'shield' };
/** His armour, in the order in which it goes. `arm_*` and `wing_*` are whole cases; what is under them is all there is of him. */
export const PIECES = ['crown', 'shield1_R', 'shield1_L', 'wingplate_L', 'wingplate_R', 'cuff_R', 'cuff_L', 'arm_R', 'arm_L', 'wing_L', 'wing_R', 'belly', 'shield0_L', 'shield0_R', 'shield2_R', 'shield2_L'] as const;
export type Piece = typeof PIECES[number];

export type BeetleAct =
  | 'startle'  // the very first moment: the hero has just landed before his nose
  | 'idle'     // at home: boasts, stamps, trots about
  | 'warn'     // winding up what `ask` says
  | 'strike'   // the horns go through; the stone leaves him
  | 'charge'   // on his way, he cannot stop
  | 'away'     // past the hero, past the camera
  | 'fly'      // a ball, thrown back by the wall of the moat, into the gate
  | 'gate'     // horns in the gate, back open: strike
  | 'jam'      // horns in the pavement: strike
  | 'dizzy'    // sits and sees stars: strike
  | 'reel'     // his own stone has hit him, but he goes on
  | 'ouch'     // the last blow of an opening throws him home
  | 'free'     // pulls himself out by himself
  | 'laugh'    // has just hit the hero
  | 'lie'      // flat in the broken gate
  | 'friend';
export interface BeetleBody {
  act: BeetleAct; /** seconds in it */ since: number; ask: Ask; /** a sweep comes from this side of the screen */ from: Side; /** seconds until it reaches the hero */ left: number; /** the last of its link */ last: boolean; /** the charge that breaks the gate */ final: boolean;
  x: number; y: number; z: number; /** pieces gone, in the order of PIECES */ off: number; /** the side on which he runs past the hero */ past: Side;
}
export interface StoneView { act: 'none' | 'held' | 'come' | 'back' | 'fall'; since: number; k: number; x: number; y: number; z: number; /** where it was torn out */ hole: { x: number; z: number } }
/** play: he attacks. finale: he lies in the broken gate and takes blow after blow. friend: up again. */
export type Scene = 'intro' | 'play' | 'finale' | 'friend';
export type HeroAct = 'land' | 'move' | 'dash' | 'jump' | 'duck' | 'slash' | 'hurt' | 'down' | 'won';
/** The kind of blow, as the rig of the hero knows it (src/garzi/art/hero.ts); null = a plain cut. */
export type Blow = 'smash' | 'flank' | null;
export interface HeroView {
  x: number; y: number; z: number; act: HeroAct; since: number; k: number; dir: Side; blow: Blow; degrees: number;
  shield: boolean; hearts: number; safe: boolean; lean: number;
}
export interface BeetleStats { seconds: number; /** moves that got him out of the way */ dodges: number; perfect: number; /** stones sent back */ returned: number; /** pieces struck off by the player */ plates: number; /** blows in the finale */ cracks: number; /** times he ran into the gate */ crashes: number; heartsLost: number; retries: number; stars: 1 | 2 | 3 }
export interface BeetleView {
  now: number; time: number; /** 1 normal, less = slow motion, 0 = hit-stop */ pace: number;
  state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  round: Round; scene: Scene; sceneSince: number; /** share of the round, 0..1 */ progress: number;
  hero: HeroView; beetle: BeetleBody; stone: StoneView; gate: { /** crashes so far */ cracks: number; open: boolean };
  /** Strike now. `last`: the finale. */
  chance: { hits: number; needs: number; left: number; /** 1..0 */ k: number; last: boolean } | null;
  /** Shown small; null when he has shown that he knows. */
  hint: Answer | 'strike' | null; /** seconds until the moment the hint is about; Infinity: it waits for him */ hintLeft: number;
  sword: SwordSample | null; stats: BeetleStats;
}
export type BeetleEvent =
  | { type: 'round'; index: Round } | { type: 'landing' } | { type: 'warn'; ask: Ask; seconds: number; from: Side } | { type: 'pluck' } | { type: 'throw' } | { type: 'run'; final: boolean } | { type: 'pass'; ask: Ask }
  | { type: 'dash'; dir: Side } | { type: 'jump' } | { type: 'land' } | { type: 'duck' } | { type: 'shield'; on: boolean }
  | { type: 'evade'; ask: Ask; answer: Answer; perfect: boolean; nth: number }
  | { type: 'reflect'; perfect: boolean } | { type: 'stop' } /* too early: the stone only breaks */ | { type: 'bonk'; last: boolean }
  | { type: 'bounce'; final: boolean } /* off the wall behind the camera */ | { type: 'crash'; nth: number; final: boolean } | { type: 'jam' } | { type: 'dizzy' } | { type: 'open' } | { type: 'free' }
  | { type: 'slash'; degrees: number; hits: boolean } | { type: 'hit'; pieces: Piece[]; nth: number; /** the last of this opening */ last: boolean; degrees: number } | { type: 'shed'; pieces: Piece[] } /* fell off by itself */
  | { type: 'crack'; nth: number; last: boolean; degrees: number } | { type: 'beaten' } | { type: 'friend' } | { type: 'gift' }
  | { type: 'hurt'; ask: Ask; hearts: number } | { type: 'say'; text: Text; ms: number }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

/** src/carabus/sim.ts: `export class Beetle implements BeetleRules`. */
export interface BeetleRules {
  readonly view: BeetleView; start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): BeetleEvent[];
  pause(now: number, why: 'user'): void; resume(now: number): void; /** goes on with the link at which he fell, full hearts; what is off stays off */ retry(now: number): void;
}
