/**
 * Level 5, "Dragonul Soarelui": a game of ball with a lonely dragon. The design is in docs/DRAGON.md, the numbers in tuning.ts. Contracts; nobody changes them alone.
 *
 * THE RULE: it has eyes and light -> strike it (the little suns); it is a thing -> get out of its way (coal, wave, tail, fire).
 * WORLD: hero 1.65 tall at (0, 0, 0), y up, looks along -z at the dragon (PLACE in tuning.ts). x to the right on the screen. A step carries him one lane (LANE) to the side; he stays there while it is held.
 * TIME: `now` and capture times are epoch ms (absNow()); `time` is the clock of the game in seconds, bent by slow motion.
 */
import type { SwordSample } from '../joc/types.ts';
import type { Intent } from '../comun/input/types.ts';
import type { HeroView } from '../garzi/types.ts';
export type { HeroView, Intent, SwordSample };
export interface Text { ro: string; en: string }

/** What comes at the hero. Only `sun` has a face; it is struck, all others are avoided. */
export type Kind = 'sun' | 'coal' | 'wave' | 'tail' | 'fire';
export type Danger = Exclude<Kind, 'sun'>;
export type Answer = 'strike' | 'side' | 'jump' | 'duck' | 'shield';
export const ANSWER: Record<Kind, Answer> = {
  sun: 'strike',
  coal: 'side',    // dark burnt-out lump, taller than he is, rolls along the lane he stood in
  wave: 'jump',    // low wall of flame along the floor, as wide as the bridge
  tail: 'duck',    // the dragon's own tail, swept across at head height
  fire: 'shield',  // broad stream of fire at his chest, lasts FIRE.burn seconds
};

export type SunState =
  | 'serve'   // the dragon shows it before his chest, it looks at the player
  | 'in'      // flies to the hero; `left` = seconds until it can be struck best
  | 'out'     // struck, flies back
  | 'final'   // struck for the last time in this rally: straight into the dragon's chest
  | 'past';   // missed: flies by, laughing, and round back to the dragon
export interface SunView { id: number; x: number; y: number; z: number; state: SunState; /** seconds in it, share of it 0..1 */ since: number; k: number; /** seconds until the touch ('serve', 'in') */ left: number; /** the flight goes high, to give time for something else */ lob: boolean; /** how many times it was struck: it glows more and more */ hits: number }
export interface DangerView {
  id: number; kind: Danger; /** warn: the dragon prepares it; come: on its way; over: it has passed, or he was hit */ state: 'warn' | 'come' | 'over';
  since: number; k: number; /** seconds until the touch (< 0 after it) */ left: number;
  /** Where it is (coal: middle; wave: its front; tail: its tip; fire: its front). */ x: number; y: number; z: number;
  /** coal: -1, 0, 1. */ lane: number; /** tail: side from which it comes */ from: -1 | 1; /** he got out of its way: null = not decided yet */ evaded: boolean | null;
}
export type DragonAct =
  | 'enter' | 'idle'
  | 'serve'    // shows and throws a sun
  | 'bat'      // sends it back with a wing (dir = which)
  | 'warn' | 'strike'  // one of the dangers (`doing`)
  | 'laugh'    // the hero missed, or was hit
  | 'struck'   // the sun has just hit his chest
  | 'dizzy'    // open: he hangs low, strike him, every blow lets a stolen sun go free
  | 'tired'    // before the end: he sits, the great sun is over the bridge
  | 'friend';  // won
export interface DragonView { x: number; y: number; z: number; act: DragonAct; since: number; k: number; doing: Kind | null; dir: -1 | 1; /** ms since a blow hit him, and its power 0..1 */ hurt: { since: number; power: number } }
export interface SunStats { seconds: number; returns: number; perfect: number; /** longest rally */ best: number; evaded: number; missed: number; heartsLost: number; retries: number }
export interface SunGameView {
  now: number; time: number; /** 1 normal, less = slow motion, 0 = hit-stop */ pace: number;
  state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  /** 0..2; the end ('great sun') belongs to 2, see `great`. */ phase: 0 | 1 | 2;
  hero: HeroView; dragon: DragonView; suns: readonly SunView[]; dangers: readonly DangerView[];
  /** Blows of this rally: made, needed. null outside a rally. */ rally: { n: number; of: number } | null;
  /** Suns set free in this phase / needed for it; `freed` counts since the beginning, `all` = of the whole level. */ got: number; need: number; freed: number; all: number;
  /** Seconds left to strike at the dizzy dragon; null = he is not open. */ open: number | null;
  /** The end: raise the sword and the great sun rises with it (lift 0..1), then one blow sends it into the sky. */ great: { lift: number; ready: boolean } | null;
  /** Shown as a word; null when he has shown that he knows. */ hint: Answer | 'raise' | null;
  sword: SwordSample | null; stats: SunStats;
}
export type SunEvent =
  | { type: 'phase'; index: 0 | 1 | 2 } | { type: 'serve'; id: number } | { type: 'throw'; id: number; lob: boolean } | { type: 'bat'; id: number; lob: boolean }
  | { type: 'warn'; id: number; kind: Danger; seconds: number } | { type: 'come'; id: number; kind: Danger } | { type: 'touch'; id: number; kind: Danger }
  | { type: 'slash'; degrees: number } | { type: 'return'; id: number; perfect: boolean; n: number; last: boolean } | { type: 'miss'; id: number }
  | { type: 'struck'; id: number } | { type: 'open'; seconds: number } | { type: 'hit'; power: number; n: number } | { type: 'free'; n: number } | { type: 'close' }
  | { type: 'dash'; dir: -1 | 1 } | { type: 'jump' } | { type: 'land' } | { type: 'duck' } | { type: 'shield'; on: boolean }
  | { type: 'evade'; kind: Danger; perfect: boolean } | { type: 'hurt'; kind: Danger; hearts: number }
  | { type: 'great' } | { type: 'raise' } | { type: 'launch' }
  | { type: 'say'; who?: 'helper' | 'enemy'; text: Text; ms: number }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };
