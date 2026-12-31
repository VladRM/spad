/**
 * Level 5, second version: the DUEL with the Sun Dragon. The design is in docs/DUEL.md, the numbers in tuning.ts. Contracts; nobody changes them alone.
 *
 * ONE EXCHANGE: the dragon's body tells what comes -> the player answers -> one plate of his stands open -> ONE blow, with a consequence that can be seen.
 * AT A GLANCE: a golden edge (his claws, the loose sun, the open plate) = strike it. Everything else = get out of its way.
 * WORLD: hero 1.65 tall, y up; he stands around (0, 0, 0) and looks along -z. x to the right on the screen. A step carries him one lane (LANE) to the side and he stays there while it is held.
 *   The rules know nothing about where the dragon's body is: the picture (view/dragon.ts) places him so that his claw, tail or mouth arrives when `left` is 0.
 * TIME: `now` and capture times are epoch ms (absNow()); `time` is the clock of the game in seconds, bent by slow motion and hit-stop.
 */
import type { SwordSample } from '../joc/types.ts';
import type { Intent } from '../comun/input/types.ts';
export type { Intent, SwordSample };
export interface Text { ro: string; en: string }

/** 0 the furnace terrace: he has landed, close, claws. 1 the bridge: he flies beside it and passes over. 2 the crown: he has dug himself in and breathes fire. */
export type Act = 0 | 1 | 2;
export type Attack =
  | 'claw'    // a big swipe from one side (`from`) at chest height, golden edge. act 0: on his feet; act 1: in a low pass
  | 'coal'    // a jagged boulder with one hot crack, rolls down the lane the hero stood in
  | 'wave'    // low crest of fire along the floor, over the whole width
  | 'tail'    // his tail, from one side, at head height
  | 'breath'  // a jet from his mouth at the hero's chest; all lanes; lasts BREATH.burn seconds
  | 'sun';    // once, end of act 1: a loose sun flies at the hero
export type Answer = 'strike' | 'side' | 'jump' | 'duck' | 'shield';
/** What saves him; the first is hinted, and is the only one that leads to an opening when the attack is the last of its series. (claw: a step to the side away from it is safe, but opens nothing.) */
export const ANSWERS: Record<Attack, readonly Answer[]> = { claw: ['strike', 'side'], coal: ['side'], wave: ['jump'], tail: ['duck'], breath: ['shield'], sun: ['strike'] };

/** What one blow does. */
export type Blow =
  | 'plate'   // act 0, 1: a plate of armour bursts off
  | 'sun'     // the loose sun is struck back into the collector: end of act 1
  | 'throw'   // act 2: the fire caught by the shield burns on the sword; the blow throws it back at him
  | 'core';   // the last one of an act: he is thrown off this place, everything goes on to the next
export interface Chance { what: Blow; /** which plate, 0.. in the order they come off (PLATES in tuning.ts) */ plate: number; /** side on the screen where it stands open */ side: -1 | 1; /** seconds left, 1..0 */ left: number; k: number }

export interface AttackView {
  id: number; kind: Attack; /** warn: his body tells it; come: on its way; now: it touches (breath: as long as it burns); over */ stage: 'warn' | 'come' | 'now' | 'over';
  since: number; /** share of this stage 0..1 */ k: number; /** seconds until the touch, < 0 after it */ left: number; /** seconds from the beginning of the warning to the touch */ total: number;
  /** claw, tail: side it comes from. */ from: -1 | 1; /** coal: -1, 0, 1 */ lane: -1 | 0 | 1;
  /** Which one of how many in this series. */ nth: number; of: number;
  /** coal: its middle; wave: its front; sun: its middle. Others: where it touches. */ x: number; y: number; z: number;
  /** null = not decided yet. */ answered: Answer | 'none' | null; perfect: boolean;
}
export type DragonAct =
  | 'arrive'   // comes to the place of this act (a big moment, no danger, ARRIVE seconds)
  | 'idle'     // between two exchanges, looks at the hero, breathes
  | 'attack'   // see `attack`
  | 'thrown'   // his claw was parried / he overreached: off balance; leads to 'open'
  | 'open'     // `chance`: the plate stands open
  | 'hurt'     // the blow has landed
  | 'recover'  // the chance has passed, he closes again; or he laughs because he has hit
  | 'fall'     // end of an act: thrown off this place
  | 'tired'    // the great sun: he sits and helps
  | 'friend';  // won
export interface DragonView { act: DragonAct; since: number; k: number; attack: AttackView | null; chance: Chance | null; /** plates already off, of the whole level */ off: number; hurt: { /** ms */ since: number; power: number; by: Blow | 'parry' } }
export type HeroAct = 'stand' | 'run' | 'dash' | 'jump' | 'duck' | 'slash' | 'counter' | 'raise' | 'hurt' | 'down' | 'won';
export interface HeroView {
  x: number; y: number; /** forward of his place (< 0) while he leaps at a plate */ z: number; act: HeroAct; since: number; k: number; dir: -1 | 1;
  shield: boolean; /** seconds since it went up */ shieldFor: number; degrees: number; /** the blow under way */ blow: Blow | 'parry' | null;
  /** 0..1 fire caught on the shield; `lit`: it burns on the sword and can be thrown. */ heat: number; lit: boolean;
  hearts: number; maxHearts: number; safe: boolean; lean: number;
}
export interface DuelStats { seconds: number; exchanges: number; parries: number; perfect: number; counters: number; thrown: number; evaded: number; best: number; heartsLost: number; retries: number }
export interface DuelView {
  now: number; time: number; /** 1 normal, less = slow motion, 0 = hit-stop */ pace: number;
  state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  act: Act; hero: HeroView; dragon: DragonView;
  /** What is still under way of earlier attacks (coal rolling on, wave running out) beside dragon.attack. */ loose: readonly AttackView[];
  /** Blows landed in this act / needed. */ got: number; need: number; /** exchanges in a row without a wound */ streak: number;
  /** act 1: 0..1, how far he has come on the bridge; it moves on (he runs, ADVANCE seconds, no danger) after every blow that landed. */ way: number;
  /** The end: the raised sword lifts the great sun (0..1), then one blow sends it into the sky. */ great: { lift: number; ready: boolean } | null;
  /** A small word beside the hero; null when he has shown that he knows. */ hint: Answer | 'counter' | 'throw' | 'raise' | null;
  sword: SwordSample | null; stats: DuelStats;
}
export type DuelEvent =
  | { type: 'act'; index: Act } | { type: 'warn'; id: number; kind: Attack; seconds: number; from: -1 | 1; nth: number; of: number } | { type: 'come'; id: number; kind: Attack } | { type: 'touch'; id: number; kind: Attack } | { type: 'over'; id: number; kind: Attack }
  | { type: 'dash'; dir: -1 | 1 } | { type: 'jump' } | { type: 'land' } | { type: 'duck' } | { type: 'shield'; on: boolean } | { type: 'slash'; degrees: number }
  | { type: 'parry'; from: -1 | 1; perfect: boolean } | { type: 'evade'; kind: Attack; answer: Answer; perfect: boolean }
  | { type: 'block' } /* the fire meets the shield */ | { type: 'lit' } /* the caught fire jumps to the sword */
  | { type: 'open'; what: Blow; plate: number; side: -1 | 1; seconds: number } | { type: 'counter'; what: Blow; plate: number; power: number } /* the blow lands */ | { type: 'close' }
  | { type: 'hurt'; kind: Attack; hearts: number } | { type: 'fall' } | { type: 'advance' }
  | { type: 'great' } | { type: 'raise' } | { type: 'launch' } | { type: 'say'; who?: 'helper' | 'enemy'; text: Text; ms: number }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };
/** sim.ts: `export class Duel implements DuelGame`, constructor({ seed, act?, body? }). `body`: the slower tempo for somebody who plays with his whole body. */
export interface DuelGame { readonly view: DuelView; start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): DuelEvent[]; pause(now: number, why: 'user'): void; resume(now: number): void; /** this act again, full hearts, blows that landed stay */ retry(now: number): void }
