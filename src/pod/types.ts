/**
 * Drumul spre dragon (docs/POD.md). Contracts; nobody changes them alone.
 *
 * WORLD: units as in src/garzi (hero 1.65 tall, y up). The road runs along +z from z = 0; yaw 0 looks along +z. Right on the screen is -x.
 * Three places on the road: `place` -1 left, 0 middle, 1 right ON THE SCREEN; x = -place * LANE. The road is ROAD wide, a mini-arena is a round place of radius ARENA.
 * TIME: `now` and capture times are epoch ms (absNow()); `time` is the clock of the game in seconds, bent by slow motion.
 */
import type { Intent, SwordSample, Text } from '../act/types.ts';
import type { GuardView, HeroView } from '../garzi/types.ts';
import type { LeapEvent, LeapPlace, LeapShow } from '../salt/leap.ts';
export type { Intent, SwordSample, Text } from '../act/types.ts';

export const LANE = 1.7, ROAD = 6.4, ARENA = 7;
export type Place = -1 | 0 | 1;
export type Part = 0 | 1 | 2;
/** What the player is asked for. */
export type Ask = 'left' | 'right' | 'side' | 'jump' | 'duck' | 'shield' | 'slash' | 'special';
/**
 * THE RULE OF THE ROAD (docs/POD.md), without exceptions: has eyes and a light = HIT him. A dead, heavy thing = get out of its way; its shape says how. Fire of the great dragon = shield.
 */
export type ThingKind =
  // living, face to him, a piece of the stolen sun in their arms: slash
  | 'pup'        // little flying dragon at the height of the chest, in one lane; they come in streaks, one swing each. `skin` 1 = the second look
  | 'puff'       // fat little dragon in the middle, blown up like a ball, who spits a curtain of flame over the whole road; struck, the curtain goes out
  | 'dragon'     // the GREAT dragon of the level, flying ahead over the bridge: only when he swoops down close
  // things without eyes, without light of their own: heavy stone, bronze
  | 'wheel'      // a bronze sun wheel with ray teeth, torn from a gate, rolls down its lane towards him: step aside. `places` two = a huge one over two lanes
  | 'trolley'    // a golden solar dish torn off its mount spins down its lane like a top, sparks at its foot: step aside
  | 'column'     // a fallen spire rolls across the whole road, low: jump
  | 'girder'     // the arm of an orrery, level at the height of the head across the whole road, empty below: duck
  // the breath of the great dragon
  | 'blaze';     // a wave of golden fire runs down the whole road towards him: shield. Taken on the shield it sets the sword on fire (`hero.fire`)
/** Living = to be struck. */
export const ALIVE: readonly ThingKind[] = ['pup', 'puff', 'dragon'];
/** A thrown thing lies on the road from this share of its way on (`k`). */
export const LANDS = 0.42;
export interface Thing {
  id: number; kind: ThingKind;
  /** Where it is now; `z` minus hero.z = how far. The flyer moves with the hero. */
  x: number; y: number; z: number;
  /** Places it covers. */ places: readonly Place[];
  group: number;
  /** Game seconds until it touches the hero; below 0 = past. `k`: 0 when first seen .. 1 at the touch. */
  left: number; k: number;
  state: 'coming' | 'near' /* in reach of the sword */ | 'cut' | 'passed' /* evaded */ | 'hit' /* the hero ran into it */;
  /** Seconds in this state; direction of the cut in degrees as in Intent.slash. */
  since: number; degrees: number;
  /** bug: how he looks: 0 beetle, 1 moth. */ skin?: 0 | 1;
  /** The flyer on the last road threw or tipped it: the rules move x, y, z from him to its place, where it lands at k = LANDS. */ thrown?: boolean;
  // bug and spider: struck = 'cut' (tumbles away, his light flies to a lamp post); nobody struck him = 'passed' (flies on laughing, with the light)
  /** flyer only: 'flee' far ahead, 'throw' just threw something, 'tired' comes near and can be struck, 'hurt', 'down'; hits still needed. */
  mood?: 'flee' | 'throw' | 'tired' | 'hurt' | 'down'; hp?: number;
}
/** A lamp or a window beside the road; lit by the light set free. side as Place. */
export interface Lamp { z: number; side: -1 | 1; lit: number /* 0..1 */ }
/** A recruit: like a guard of src/garzi, smaller. `armour`: only the special breaks it. */
export interface Recruit extends GuardView { armour: boolean; /** blows he still takes */ needs: number }

export interface RoadHero extends HeroView {
  /** Where the player stands; `lateral` -1..1 = how far he is on the way there. */ place: Place; lateral: number;
  /** units/s; stumbling after an obstacle: 1..0. */ speed: number; stumble: number;
  /** The burning sword after a blaze taken on the shield: 1..0; while it burns one swing takes the whole streak. */ fire: number;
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
  /** The epic leap over a gap of this stretch (docs/SALT.md); none near: null. While it holds him, hero.y and hero.z are its own. */ leap?: LeapShow | null; /** Where the road is broken, one place for each part; null: nowhere. */ gaps?: readonly (LeapPlace | null)[];
  /** The big word, null = none. */
  hint: Ask | null; sword: SwordSample | null; stats: RoadStats;
}
export type RoadEvent =
  | { type: 'part'; index: Part } | { type: 'arena'; index: Part } | { type: 'seen'; id: number; kind: ThingKind; ask: Ask | null; seconds: number }
  | { type: 'dash'; dir: -1 | 1 } | { type: 'jump' } | { type: 'land' } | { type: 'duck' } | { type: 'shield'; on: boolean } | { type: 'slash'; degrees: number }
  | { type: 'strike'; id: number; kind: ThingKind }                       // it is level with him, whether or not it met him
  | { type: 'evade'; ask: Ask; perfect: boolean } | { type: 'stumble'; id: number; kind: ThingKind }
  | { type: 'cut'; id: number; kind: ThingKind; degrees: number; /** nth of the group that bursts, from 1; the lightning jumps every 0.09 s */ nth: number; of: number }
  | { type: 'missed'; id: number; kind: ThingKind } | { type: 'clank'; id: number } /* the sword met a dead thing: nothing happens */ | { type: 'lamp'; index: number }
  | { type: 'enter'; id: number } | { type: 'warn'; id: number; ask: Ask; seconds: number } | { type: 'swing'; id: number }
  | { type: 'open'; id: number } | { type: 'hit'; id: number; nth: number; special: boolean } | { type: 'clang'; id: number } | { type: 'beaten'; id: number }
  | { type: 'ignite' } /* the sword has caught the fire */ | { type: 'cool' }
  | { type: 'ready' } | { type: 'raise' } | { type: 'special' } | { type: 'hurt'; hearts: number } | { type: 'say'; text: Text; ms: number }
  | LeapEvent
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

export interface RoadOptions { seed: number; /** begins with this stretch */ part?: Part; /** begins in its mini-arena */ arena?: boolean; /** ends after this part instead of going on */ only?: boolean; /** tempo for a body before the camera */ body?: boolean }
/** src/pod/sim.ts: `export class Road implements RoadGame`, constructor(RoadOptions). No DOM, no three, no clock; chance from the seed. `view` is one object, written anew on every tick. */
export interface RoadGame {
  readonly view: RoadView; start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): RoadEvent[];
  pause(now: number, why: 'user'): void; resume(now: number): void; /** this mini-arena again, all hearts */ retry(now: number): void;
}
/** src/pod/bot.ts: `export class RoadBot`, constructor({ seed, skill }) with GOOD, KID, SLOW, and poll(now, view): Intent[], start(), stop(), kind 'bot'. */
/** src/pod/stage.ts: `export class RoadStage implements RoadPicture`, constructor(canvas, root). */
export interface RoadPicture { render(v: RoadView, events: readonly RoadEvent[], dt: number): void; resize(): void; unlock(): void; reset(): void }
