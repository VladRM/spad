/**
 * Garzile Scorpionului: a PROTOTYPE with plain shapes, to learn one thing only: is it fun? (docs/GARZI.md). Contracts; nobody changes them alone.
 *
 * WORLD: hero 1.65 tall, y up, flat round floor. yaw a looks along (sin a, 0, cos a). The hero always faces the guard who attacks (`focus`).
 * A step to the side carries him around that guard, so there is no edge and the player's body may go back to the middle freely.
 * TIME: `now` and capture times are epoch ms (absNow()); `time` is the clock of the fight in seconds, bent by slow motion.
 */
import type { Intent, SwordSample, Text } from '../act/types.ts';
export type { Intent, SwordSample, Text } from '../act/types.ts';

export type Kind = 'lance' | 'hammer' | 'bow';
export type Blow =
  | 'low'     // lance swept along the floor
  | 'high'    // lance swung at the head
  | 'thrust'  // lance straight ahead
  | 'slam'    // hammer from above; stays stuck in the floor when it misses
  | 'quake'   // hammer on the floor: a ring runs out
  | 'spin'    // hammer swung around at chest height
  | 'arrow'   // one light arrow at the chest
  | 'heavy';  // big golden arrow, goes through the shield
export type Answer = 'jump' | 'duck' | 'side' | 'shield';
/** What gets the hero out of it; the first one is the one that is hinted. */
export const ANSWERS: Record<Blow, readonly Answer[]> = {
  low: ['jump'], high: ['duck'], thrust: ['side', 'shield'], slam: ['side'], quake: ['jump'], spin: ['duck'], arrow: ['shield', 'side'], heavy: ['side'],
};
/** The heart of the game: how he got out of it decides the blow that follows. Only a light arrow needs none: the shield sends it back by itself. */
export type Riposte = 'smash' | 'legs' | 'flank' | 'return';
export const RIPOSTE: Record<Answer, Riposte> = { jump: 'smash', duck: 'legs', side: 'flank', shield: 'return' };

export type GuardAct =
  | 'enter' | 'idle'
  | 'warn' | 'strike' | 'after'   // one blow: winding up, dangerous now, follow-through
  | 'open'                        // after a whole series: out of breath, takes blow after blow
  | 'hurt'                        // thrown back by a riposte
  | 'stunned'                     // special, or hit by his comrade
  | 'beaten';
export interface GuardView {
  id: number; kind: Kind; x: number; z: number; yaw: number;
  act: GuardAct; /** seconds in it */ since: number; /** share of it, 0..1 */ k: number;
  /** The blow of warn / strike / after; which one of how many in this series; seconds until it lands (warn); side it comes from on the player's screen. */
  blow: Blow | null; nth: number; of: number; left: number; from: -1 | 1;
  /** Energy 0..1; plates of armour still on (3..0), one flies off at each third. */
  hp: number; plates: number;
  /** ms since he was last hit, and by what. */
  hurt: { since: number; power: number; by: Riposte | 'burst' | 'special' | 'friend' };
}
export type HeroAct = 'move' | 'dash' | 'jump' | 'duck' | 'slash' | 'raise' | 'special' | 'hurt' | 'down' | 'won';
export interface HeroView {
  x: number; y: number; z: number; yaw: number;
  act: HeroAct; since: number; k: number; /** of the last dash */ dir: -1 | 1;
  shield: boolean; /** the kind of blow under way; null = plain */ riposte: Riposte | null; degrees: number;
  hearts: number; maxHearts: number; safe: boolean; lean: number;
}
export interface Shot { id: number; x: number; y: number; z: number; yaw: number; heavy: boolean; /** on its way back to him, off the shield */ mine: boolean }
export interface GuardStats { seconds: number; links: number; best: number; perfect: number; heartsLost: number; specials: number; friends: number; retries: number }
export interface GuardsView {
  now: number; time: number; /** 1 normal, less = slow motion, 0 = hit-stop */ pace: number;
  state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  /** 0 lance, 1 hammer, 2 bow, 3 two at once. */
  round: 0 | 1 | 2 | 3; guards: readonly GuardView[]; /** id of the one who attacks */ focus: number;
  hero: HeroView; shots: readonly Shot[];
  /** Time to strike NOW: after an answer (which blow it will be) or into an open guard ('burst'). */
  chance: { what: Riposte | 'burst'; left: number; /** 1..0 */ k: number } | null;
  /** Links in a row (a link = answer + riposte); links towards the special 0..3, 3 = ready. */
  chain: number; charge: number;
  /** Shown big; null when he has shown that he knows. */
  hint: Answer | 'strike' | 'special' | null;
  sword: SwordSample | null; stats: GuardStats;
}
export type GuardsEvent =
  | { type: 'round'; index: 0 | 1 | 2 | 3 } | { type: 'warn'; id: number; blow: Blow; seconds: number; nth: number; of: number } | { type: 'strike'; id: number; blow: Blow }
  | { type: 'dash'; dir: -1 | 1 } | { type: 'jump' } | { type: 'land' } | { type: 'duck' } | { type: 'shield'; on: boolean }
  | { type: 'evade'; answer: Answer; perfect: boolean } | { type: 'slash'; degrees: number }
  | { type: 'hit'; id: number; by: Riposte | 'burst' | 'special' | 'friend'; power: number; chain: number }
  | { type: 'clang'; id: number }                                  // struck at a guard who was not open
  | { type: 'open'; id: number } | { type: 'plate'; id: number; left: number } | { type: 'beaten'; id: number }
  | { type: 'ready' } | { type: 'raise' } | { type: 'special' }
  | { type: 'hurt'; blow: Blow; hearts: number } | { type: 'say'; text: Text; ms: number }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

/** src/garzi/sim.ts: `export class Guards implements GuardsGame`, constructor({ seed, round? }). */
export interface GuardsGame {
  readonly view: GuardsView; start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): GuardsEvent[];
  pause(now: number, why: 'user'): void; resume(now: number): void; /** this round again, full hearts; armour that is off stays off */ retry(now: number): void;
}
/** src/garzi/stage.ts: `export class GuardsStage implements GuardsPicture`, constructor(canvas, root). Draws the world and the words, plays the noises. */
export interface GuardsPicture { render(v: GuardsView, events: readonly GuardsEvent[], dt: number): void; resize(): void; unlock(): void; reset(): void }
