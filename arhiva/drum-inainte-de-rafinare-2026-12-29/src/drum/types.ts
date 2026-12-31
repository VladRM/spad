/**
 * Drumul spre garzi (docs/DRUM.md). Contracts; nobody changes them alone.
 *
 * WORLD: units as in src/garzi (hero 1.65 tall, y up). The road runs along +z from z = 0; yaw 0 looks along +z. Right on the screen is -x.
 * Three places on the road: `place` -1 left, 0 middle, 1 right ON THE SCREEN; x = -place * LANE. The road is ROAD wide, a mini-arena is a round place of radius ARENA.
 * TIME: `now` and capture times are epoch ms (absNow()); `time` is the clock of the game in seconds, bent by slow motion.
 */
import type { Intent, SwordSample, Text } from '../act/types.ts';
import type { GuardView, HeroView } from '../garzi/types.ts';
export type { Intent, SwordSample, Text } from '../act/types.ts';

export const LANE = 1.7, ROAD = 6.4, ARENA = 7;
export type Place = -1 | 0 | 1;
export type Part = 0 | 1 | 2;
/** What the player is asked for. */
export type Ask = 'left' | 'right' | 'side' | 'jump' | 'duck' | 'shield' | 'slash' | 'special';
/** One creature = one silhouette = one move, always (docs/DRUM.md): the robot insects of the scorpion loot the light of the town, and he runs through the middle of it. */
export type ThingKind =
  // in the way
  | 'ball'       // a scarab rolls a huge ball of stolen lamps and scrap towards him: step out of its lane. `places` two = two scarabs side by side
  | 'chimney'    // lightning hits something on a roof: it leans, falls, lands on the road at k = LAND and lies there: step round it. `places` two = it lies across both
  | 'centipede'  // comes out of the gutter, turns, lies across the whole road at k = SPAN, a stolen lamp on every segment: jump
  | 'moth'       // huge wings, swoops down to head height, drawn by the light of the sword: duck
  | 'ladder'     // two small beetles carry a long ladder across the road on their shoulders: duck
  | 'loot'       // the thief throws a stolen copper pot; it bounces (BOUNCE) and comes at the chest: shield (or a step aside)
  // light to set free with the sword
  | 'lantern'    // glass lantern on a cord over the street, its light asleep; the sword wakes it, it stays lit; the spark jumps to the others of its `group`
  | 'web'        // net of stolen cable over the whole road, its spider on a thread above it
  | 'thief';     // the little flying robot with the stolen lantern
/** Moments of a thing, in its `k`: the chimney lies on the road; the centipede lies across all lanes; the pot touches the ground twice. */
export const LAND = 0.45, SPAN = 0.5, BOUNCE = [0.45, 0.75] as const;
export interface Thing {
  id: number; kind: ThingKind;
  /** Where it is now; `z` minus hero.z = how far. The thief moves with the hero. */
  x: number; y: number; z: number;
  /** Places it covers. */ places: readonly Place[];
  group: number;
  /** Game seconds until it touches the hero; below 0 = past. `k`: 0 when first seen .. 1 at the touch. */
  left: number; k: number;
  state: 'coming' | 'near' /* in reach of the sword */ | 'cut' | 'passed' /* evaded */ | 'hit' /* the hero ran into it */;
  /** Seconds in this state; direction of the cut in degrees as in Intent.slash. */
  since: number; degrees: number;
  /** The surprise of this kind, once it is known: chimney: a scarab's ball ploughs into it; centipede: two meet head-on; moth: three in a V. Always the same answer. */ twist?: boolean;
  /** thief only: 'flee' far ahead, 'throw' just threw something, 'tired' comes near and can be struck, 'hurt', 'down'; hits still needed. */
  mood?: 'flee' | 'throw' | 'tired' | 'hurt' | 'down'; hp?: number;
}
/** A lamp or a window beside the road; lit by the light set free. side as Place. */
export interface Lamp { z: number; side: -1 | 1; lit: number /* 0..1 */ }
/** A recruit: like a guard of src/garzi, smaller. `armour`: only the special breaks it. */
export interface Recruit extends GuardView { armour: boolean; /** blows he still takes */ needs: number }

export interface RoadHero extends HeroView {
  /** Where the player stands; `lateral` -1..1 = how far he is on the way there. */ place: Place; lateral: number;
  /** units/s; stumbling after an obstacle: 1..0. */ speed: number; stumble: number;
}
export interface RoadStats { seconds: number; light: number; lightOf: number; stumbles: number; clean: number; perfect: number; heartsLost: number; retries: number }
export interface RoadView {
  now: number; time: number; pace: number;
  state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  /** On the road, or in the mini-arena at its end; `cheer`: the short joy after it; `gate`: the end. */
  part: Part; at: 'run' | 'fight' | 'cheer' | 'gate'; /** share of this stretch of road, 0..1 */ progress: number;
  hero: RoadHero; things: readonly Thing[]; lamps: readonly Lamp[];
  recruits: readonly Recruit[]; focus: number; /** centres of the mini-arenas, z */ arenas: readonly [number, number, number]; end: number;
  /** Time to strike a recruit now: 1..0. */
  chance: { left: number; k: number; needs: number } | null;
  /** Light in the sword 0..1; 1 = the special is ready. */
  light: number;
  /** The big word, null = none. */
  hint: Ask | null; sword: SwordSample | null; stats: RoadStats;
}
export type RoadEvent =
  | { type: 'part'; index: Part } | { type: 'arena'; index: Part } | { type: 'seen'; id: number; kind: ThingKind; ask: Ask | null; seconds: number }
  | { type: 'dash'; dir: -1 | 1 } | { type: 'jump' } | { type: 'land' } | { type: 'duck' } | { type: 'shield'; on: boolean } | { type: 'slash'; degrees: number }
  | { type: 'strike'; id: number; kind: ThingKind }                       // it is level with him, whether or not it met him; chimney: it hits the road (k = LAND), and only then
  | { type: 'evade'; ask: Ask; perfect: boolean } | { type: 'stumble'; id: number; kind: ThingKind }
  | { type: 'cut'; id: number; kind: ThingKind; degrees: number; /** nth of the group that bursts, from 1; the lightning jumps every 0.09 s */ nth: number; of: number }
  | { type: 'missed'; id: number; kind: ThingKind } | { type: 'lamp'; index: number }
  | { type: 'enter'; id: number } | { type: 'warn'; id: number; ask: Ask; seconds: number } | { type: 'swing'; id: number }
  | { type: 'open'; id: number } | { type: 'hit'; id: number; nth: number; special: boolean } | { type: 'clang'; id: number } | { type: 'beaten'; id: number }
  | { type: 'ready' } | { type: 'raise' } | { type: 'special' } | { type: 'hurt'; hearts: number } | { type: 'say'; text: Text; ms: number }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

export interface RoadOptions { seed: number; /** begins with this stretch */ part?: Part; /** begins in its mini-arena */ arena?: boolean; /** ends after this part instead of going on */ only?: boolean; /** tempo for a body before the camera */ body?: boolean }
/** src/drum/sim.ts: `export class Road implements RoadGame`, constructor(RoadOptions). No DOM, no three, no clock; chance from the seed. `view` is one object, written anew on every tick. */
export interface RoadGame {
  readonly view: RoadView; start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): RoadEvent[];
  pause(now: number, why: 'user'): void; resume(now: number): void; /** this mini-arena again, all hearts */ retry(now: number): void;
}
/** src/drum/bot.ts: `export class RoadBot`, constructor({ seed, skill }) with GOOD, KID, SLOW, and poll(now, view): Intent[], start(), stop(), kind 'bot'. */
/** src/drum/stage.ts: `export class RoadStage implements RoadPicture`, constructor(canvas, root). */
export interface RoadPicture { render(v: RoadView, events: readonly RoadEvent[], dt: number): void; resize(): void; unlock(): void; reset(): void }
