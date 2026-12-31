/**
 * The emerald crab (docs/CASCADA.md). Contracts between rules and picture.
 *
 * WORLD of the rules: one upright plane, the face of the waterfall: x to the right ON THE SCREEN (|x| <= WIDE between the cliffs), y up. Units: hero 1.65 tall; x, y of everybody = his feet, of things = their middle.
 * Parts 0 and 1 are one long climb; in part 2 he stands on the terrace at `lip` and the crab climbs the last fall before him, up to the great wheel.
 * `now` = epoch ms; `time` = clock of the game in s, stopped by a hit-stop.
 */
import type { SwordSample } from '../joc/types.ts';
export type { Intent } from '../comun/input/types.ts';
export type { SwordSample } from '../joc/types.ts';
export interface Text { ro: string; en: string }

export const WIDE = 5, HEARTS = 4, ROUNDS = 4, STARS = 3;
export type Part = 0 | 1 | 2;

/** What a stroke became. ramp: he runs up it; jet: throws him straight up; roof: a flat shelf over his head, he hangs from it and nothing falls on him. */
export type LineKind = 'ramp' | 'jet' | 'roof';
/** Frozen water. (x0, y0) = where one steps on it, (x1, y1) = where it ends; a crab slides from its high end 0 to its low end 1. */
export interface Line {
  id: number; kind: LineKind; whose: 'hero' | 'crab'; x0: number; y0: number; x1: number; y1: number; /** on the screen, -90..90 */ degrees: number;
  /** drawn ahead, nobody has stepped on it yet */ next: boolean; state: 'ice' | 'melt' | 'broken'; /** s in this state */ since: number; /** nth without a stop: a note higher */ row: number;
  /** ends at a cliff */ wall: boolean;
}
export type HeroAct = 'stand' | 'run' | 'link' /* the hop from one ramp to the next */ | 'air' | 'slip' | 'hang' | 'jet' | 'tossed' | 'hit' | 'over' /* leaps to the terrace */ | 'perch';
export interface Hero {
  x: number; y: number; vx: number; vy: number; act: HeroAct; /** s in it */ since: number; /** 0..1 through it, where it has an end */ k: number; dir: -1 | 1; /** degrees 0..90 of what he runs on */ slope: number;
  /** 0..1: drawn in rhythm, up to 35% faster */ flow: number; /** 1..0: how long he still floats */ float: number; hearts: number; /** 1..0 after a blow */ hurt: number; /** s without harm */ safe: number; line: number;
}
/** hidden; chase: climbs after him in the foam; then the last part: enter .. climb, slide on a ramp, air = runs on nothing, jet = thrown up, dance = on a flat shelf, bonk = against the cliff, wheel = holds the great wheel, splash = in the pool, beaten. */
export type CrabAct = 'hidden' | 'chase' | 'laugh' | 'bonk' | 'enter' | 'climb' | 'slide' | 'air' | 'jet' | 'dance' | 'wheel' | 'splash' | 'beaten';
export interface Crab { act: CrabAct; x: number; y: number; since: number; k: number; dir: -1 | 1; slope: number; /** golden plates that came off */ plates: number; /** ramps in one go now, and how many this round needs */ linked: number; needs: number; round: number; line: number }
export interface Drop { id: number; kind: 'log' | 'pot'; x: number; y: number; vx: number; vy: number; turn: number; state: 'warn' | 'fall' | 'roll'; /** 0..1 of the warning */ k: number }
export interface Claw { id: number; side: -1 | 1; x: number; y: number; state: 'warn' | 'strike' | 'back'; k: number; hit: boolean }
export interface Whirl { id: number; x: number; y: number; r: number }
export interface Wheel { id: number; x: number; y: number; r: number; lit: boolean; /** s since */ since: number; great: boolean }
export interface Spark { id: number; x: number; y: number; got: boolean; since: number }
/** A rock that stands out of the water and parts it. */
export interface Rock { id: number; x0: number; x1: number; y0: number; y1: number }

export interface CascadeStats { seconds: number; sparks: number; sparksOf: number; wheels: number; wheelsOf: number; lines: number; bestRow: number; bonks: number; bumps: number; heartsLost: number; retries: number; /** 1..3, at the end */ stars: number }
export type Hint = 'draw' | 'roof' | 'aside' | 'under' | 'again' | null;
export interface CascadeView {
  now: number; time: number; pace: number; state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  part: Part; /** 0..1 of this part */ progress: number; /** 0..1 through a short scene without danger: over the lip, and the end */ scene: number; what: 'over' | 'end' | null;
  /** y where part 1 begins, and of the terrace of part 2 */ mid: number; lip: number;
  hero: Hero; crab: Crab; lines: readonly Line[]; drops: readonly Drop[]; claw: Claw | null; whirls: readonly Whirl[]; wheels: readonly Wheel[]; sparks: readonly Spark[]; rocks: readonly Rock[];
  hint: Hint; sword: SwordSample | null; stats: CascadeStats;
}
export type CascadeEvent =
  | { type: 'part'; index: Part } | { type: 'scene'; what: 'over' | 'end' }
  | { type: 'line'; id: number; kind: LineKind; whose: 'hero' | 'crab'; x: number; y: number; degrees: number; row: number; ahead: boolean } | { type: 'melt'; id: number } | { type: 'break'; id: number; x: number; y: number }
  | { type: 'step'; row: number } /* steps on a ramp */ | { type: 'leap'; x: number; y: number } | { type: 'thud'; side: -1 | 1; x: number; y: number } | { type: 'slip' }
  | { type: 'spark'; id: number; row: number } | { type: 'wheel'; id: number; x: number; y: number; great: boolean }
  | { type: 'warn'; what: 'drop' | 'claw'; side: -1 | 0 | 1; seconds: number } | { type: 'bump'; id: number } | { type: 'block'; id: number; x: number; y: number } | { type: 'near'; what: 'drop' | 'claw' } | { type: 'snap'; side: -1 | 1; y: number; hit: boolean }
  | { type: 'crab'; what: 'comes' | 'toss' | 'bonk' } | { type: 'hurt'; hearts: number; by: 'toss' | 'claw' | 'wheel' }
  | { type: 'enter'; round: number; needs: number } | { type: 'slide'; linked: number } | { type: 'clang'; x: number; y: number; side: -1 | 1; linked: number; plate: boolean } | { type: 'stopped' } | { type: 'splash'; x: number; great: boolean } | { type: 'hop' }
  | { type: 'say'; who: 'enemy' | 'helper'; text: Text; ms: number } | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

export interface CascadeOptions { seed: number; part?: Part; /** ends after this part */ only?: boolean; /** somebody before the camera: longer floating and warnings, a shorter way */ body?: boolean }
