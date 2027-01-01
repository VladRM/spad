/**
 * The emerald crab on the water slide (docs/TOBOGAN.md). Contracts between rules and picture.
 *
 * WORLD: hero 1.65 tall, y up. He slides towards -z, but it is the world that moves: he himself stays at z = 0 and x near 0, and `run` says how many metres of canal have gone by. x to the right on the screen, |x| <= WIDE between the banks. A thing with z = -9 is nine metres ahead.
 * y of hero, crab and things = above the water under them; where the water lies (bends, slopes, steps) is view/way.ts, from `run`, `edges` and `end`.
 * `now` = epoch ms; `time` = clock of the game in s, stopped by a hit-stop.
 */
import type { SwordSample } from '../joc/types.ts';
export type { Intent } from '../comun/input/types.ts';
export type { SwordSample } from '../joc/types.ts';
export interface Text { ro: string; en: string }

export const WIDE = 4.6, HEARTS = 5, STARS = 3, /** pieces of armour he can lose: 4 small ones, then the 7 plates */ PIECES = 11;
export type Part = 0 | 1 | 2;
/** wave: across the whole canal; claw: swept at the height of the head; log: a piece of the aqueduct on its feet (art/pier.ts), covers the middle and one side; pearl: at the chest, the only thing the shield is for. */
export type Blow = 'wave' | 'claw' | 'log' | 'pearl';
export type Answer = 'jump' | 'duck' | 'side' | 'shield';
export const ANSWER: Record<Blow, Answer> = { wave: 'jump', claw: 'duck', log: 'side', pearl: 'shield' };

/** fly: carried over a step by the fall of the water; the crab has no say in it. */
export type HeroAct = 'slide' | 'dash' | 'jump' | 'fly' | 'duck' | 'slash' | 'hurt' | 'down' | 'won';
export interface Hero {
  x: number; y: number; act: HeroAct; /** s in it */ since: number; /** 0..1 through it */ k: number; /** of the last step */ dir: -1 | 1; lean: number;
  shield: boolean; /** s since it went up */ up: number; degrees: number; /** blows in a row in this opening */ chain: number; hearts: number; safe: boolean;
}
/** slam/reach/shove/throw: winding up and doing wave, claw, log, pearl; swat: beats the pearl back with a claw; nose: it has hit him on the nose; dizzy: lies before the hero; back: rushes away again. */
export type CrabAct = 'slide' | 'laugh' | 'slam' | 'reach' | 'shove' | 'throw' | 'swat' | 'dizzy' | 'nose' | 'back' | 'fly' | 'beaten' | 'gift';
export interface Crab { act: CrabAct; x: number; y: number; z: number; since: number; /** 0..1 of the wind-up, then 1 */ k: number; /** which claw */ side: -1 | 1; /** armour that is gone, 0..PIECES */ off: number; /** ms since he was last hit */ hit: number }
export type ThingState = 'warn' /* he winds up */ | 'come' | 'past' | 'back' /* a pearl on its way back to him */ | 'sunk';
export interface Thing { id: number; what: Blow; state: ThingState; x: number; y: number; z: number; /** log: the side it leaves NO room on; claw: where it comes from */ side: -1 | 1; /** s until it is there */ left: number; /** 0..1 of the whole warning */ k: number; /** nth flight of the same pearl */ nth: number }
/** A step of the water: metres of canal where it is, and how deep. */
export interface Edge { at: number; deep: number }
export type Say = { type: 'say'; who: 'enemy' | 'helper'; text: Text; ms: number };
export interface SlideStats { seconds: number; dodged: number; dodgedOf: number; returned: number; pearls: number; stopped: number; hits: number; heartsLost: number; retries: number; /** 1..3, at the end */ stars: number }
export interface SlideView {
  now: number; time: number; pace: number; state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  part: Part; /** 0..1 of this part */ progress: number; /** a short stretch without danger: over the last fall into the basin, and the end */ scene: 'arrive' | 'end' | null; /** 0..1 through it */ sceneK: number; /** s in it */ sceneT: number;
  run: number; speed: number; edges: readonly Edge[]; /** metre of canal where the basin begins; Infinity until it is near */ end: number;
  hero: Hero; crab: Crab; things: readonly Thing[];
  /** He lies before the hero: strike. `last`: the end, no hurry. */
  chance: { left: number; k: number; hits: number; needs: number; last: boolean } | null;
  /** Times the pearl has gone back to him in the basin, 0..3. */ rally: number;
  /** Shown big; null when the player has shown that he knows. */ hint: Answer | 'strike' | null; hintLeft: number;
  sword: SwordSample | null; stats: SlideStats;
}
export type SlideEvent =
  | { type: 'part'; index: Part } | { type: 'scene'; what: 'arrive' | 'end' } | { type: 'warn'; id: number; what: Blow; side: -1 | 1; seconds: number } | { type: 'go'; id: number; what: Blow; side: -1 | 1 } /* it leaves him */
  | { type: 'jump' } | { type: 'land'; deep: number } | { type: 'dash'; dir: -1 | 1 } | { type: 'duck' } | { type: 'shield'; on: boolean } | { type: 'slash'; degrees: number }
  | { type: 'evade'; what: Blow; side: -1 | 1; near: boolean } | { type: 'reflect'; nth: number; perfect: boolean } | { type: 'stop' } /* too early: it only falls into the water */
  | { type: 'bonk'; nth: number } /* it has hit him */ | { type: 'swat'; nth: number } | { type: 'chance'; last: boolean } | { type: 'hit'; n: number; piece: number /* -1: none came off */; last: boolean } | { type: 'escape' }
  | { type: 'edge'; deep: number } | { type: 'splash'; deep: number } /* the crab lands */ | { type: 'hurt'; what: Blow; hearts: number } | { type: 'gift' }
  | Say | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

export interface SlideOptions { seed: number; part?: Part; /** ends after this part */ only?: boolean; /** somebody before the camera: longer warnings, kinder window */ body?: boolean }
