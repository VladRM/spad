/**
 * The flight (docs/ZBOR.md). Contracts between rules and picture; nobody changes them alone.
 *
 * WORLD of the rules: he flies along +z; right ON THE SCREEN is -x (as in src/pod), y up. The free air is a tube round x = 0, y = 0: |x| <= WIDE, LOW <= y <= HIGH.
 * Chapter 2 (the fall) uses the same axes, +z is then the way DOWN: the picture tips the camera, the rules do not know.
 * The picture may bend the world to the sides; the rules are straight. Units: hero 1.65 tall. `now` = epoch ms; `time` = clock of the game in s, bent by slow motion.
 */
import type { Intent, SwordSample, Text } from '../act/types.ts';
export type { Intent, SwordSample, Text } from '../act/types.ts';

export const WIDE = 9, LOW = -5, HIGH = 6, HEARTS = 3, FLOCK = 6, CHAINS = 4;
export type Chapter = 0 | 1 | 2;

/** Dead things in the way: boxes and rings that stay where they are, except `falling`. Bounds are what hurts; the picture may be a little larger. */
export type BlockKind =
  | 'tower'    // stands at the side or in the middle, from below up to its top
  | 'arch'     // a wall over the whole tube with one opening (hx, hy = half size of the OPENING round x, y)
  | 'bridge'   // a beam across, over the whole width: above or below it is free
  | 'falling'  // a tower knocked over by the dragon: tips across, comes to rest with a gap; `tip` 0..1
  | 'rubble'   // stones that fly out of a broken wall
  // chapter 2, the shaft of the tower (docs/ZBOR.md, "Turnul Soarelui")
  | 'floor'    // closes the whole shaft but for a round hole melted by the sun: x, y = middle of the HOLE, hx = hy = its radius. Hit beside it: it breaks (`broken`), he goes on
  | 'arm'      // a beam of the clock turning round x, y: hx = half length, hy = half thickness, `turn` = its direction now
  | 'gear'     // a cog wheel at the side: a disc round x, y of radius hx, `turn` for the picture
  | 'tail';    // the dragon's tail sweeping across like an arm, once
export interface Block { id: number; kind: BlockKind; x: number; y: number; z: number; /** half sizes */ hx: number; hy: number; hz: number; tip: number; seed: number; /** 0..1 since it was broken by a crescent or the ray (rubble only): harmless */ broken?: number; /** degrees on the screen now / per second */ turn?: number; spin?: number }

/** A light to collect; `got` 0..1 after he took it. */
export interface Spark { id: number; x: number; y: number; z: number; got: number }
/** A caged pup. Struck: open; then he joins the flock. */
export interface Cage { id: number; x: number; y: number; z: number; state: 'shut' | 'open' | 'missed'; since: number; skin: 0 | 1 }
/** A freed pup; place in the formation 0..5. */
export interface Mate { id: number; slot: number; x: number; y: number; z: number; skin: 0 | 1; state: 'joining' | 'flying' | 'lost'; since: number }
/** Thrown light: his crescent or the shot of a mate. `to` = what it flies at, null = straight on. */
export interface Shot { id: number; mine: boolean; x: number; y: number; z: number; /** as in Intent.slash */ degrees: number; to: { kind: 'cage' | 'ball' | 'chain' | 'dragon' | 'block'; id: number } | null; since: number }
/** Ball of fire; `back` = struck and on its way to the dragon. */
export interface Ball { id: number; x: number; y: number; z: number; back: boolean; since: number }
/** The sweeping jet: a straight flame from his mouth over the tube. It burns where |(p - at) . across| < half; `k` 0..1 first shown (warning) .. burning at `live`. */
export interface Beam { /** the line in the plane of the hero: a point on it and its direction in degrees, 0 = level, 90 = upright */ x: number; y: number; degrees: number; half: number; k: number; live: boolean; /** the great flame, only for somebody who fares well: wider, and it costs a heart, not pups */ fierce?: boolean }
/** One chain of the net. `degrees` = how it hangs on the screen; `hot` = can be cut now, seconds left 1..0. */
export interface Chain { id: number; x: number; y: number; z: number; degrees: number; hot: number; hp: 2 | 1 | 0 }

export interface Dragon {
  /** far = only seen; flee = ahead with the sun; act = attacks; bite = chapter 2, beside him; gone */
  mood: 'far' | 'flee' | 'act' | 'hurt' | 'rage' | 'gone'; act: 'beam' | 'balls' | 'topple' | 'bite' | 'gulp' /* his jaws close round the sun: `gulp` of the view */ | 'swallowed' /* has it in his belly, swells */ | 'spit' /* spits it out with a wave of fire (`beam`) */ | 'stuck' /* tail between the wheels */ | null; /** 0..1 through the act */ k: number;
  x: number; y: number; z: number; since: number; /** bite: from which side of the screen */ side: -1 | 1;
}
export interface Sun { x: number; y: number; z: number; /** held in the net / falling / caught */ state: 'held' | 'falling' | 'bitten' /* in his jaws or belly */ | 'caught'; /** the net still whole 1..0 */ net: number }

export interface Flyer {
  x: number; y: number; z: number; vx: number; vy: number; /** units/s forward */ speed: number;
  /** -1..1 to the right of the screen */ bank: number; /** 0..1 */ dive: number; /** 1..0 after a beat of the wings */ flap: number;
  /** 1..0 after a hit; cannot be hit again meanwhile */ hurt: number; hearts: number;
  shield: boolean; raise: boolean; /** 1..0 after a slash */ slash: number; degrees: number;
  /** the ray of light: 1..0, 0 = none */ ray: number;
  /** chapter 2: how much faster he falls just now, 0..1; how long he still can (1 = rested, comes back while he does not dive) */ rush?: number; breath?: number;
}
export interface FlightStats { seconds: number; sparks: number; sparksOf: number; freed: number; cages: number; chains: number; returned: number; bumps: number; heartsLost: number; retries: number }
export interface FlightView {
  now: number; time: number; pace: number; state: 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  chapter: Chapter; /** 0..1 of this chapter */ progress: number; /** a short scene without danger between chapters and at the end, 0..1; the last one ends in `won` */ scene: number;
  flyer: Flyer; dragon: Dragon; sun: Sun; chains: readonly Chain[];
  blocks: readonly Block[]; sparks: readonly Spark[]; cages: readonly Cage[]; mates: readonly Mate[]; shots: readonly Shot[]; balls: readonly Ball[]; beam: Beam | null;
  /** what a slash would fly at now */ aim: { x: number; y: number; z: number; kind: 'cage' | 'ball' | 'chain' | 'dragon' } | null;
  /** Chapter 2: the jaws round the sun. `k` 0 open .. 1 shut, `needs` hits still, of `of`; `from` = where he comes from on the screen. */
  gulp?: { k: number; left: number; needs: number; of: number; from: 'left' | 'right' | 'below' } | null;
  /** Chapter 2: which piece of the way: through the floors, the fight for the sun, the clockwork, the last dive, up again. */ stretch?: 'floors' | 'fight' | 'clock' | 'dive' | 'rise';
  /** Chapter 2: z of the lake at the bottom of the shaft. */ bottom?: number;
  /** 0..1 in the sword; 1 = ray ready */ light: number;
  hint: 'left' | 'right' | 'up' | 'down' | 'slash' | 'raise' | null; sword: SwordSample | null; stats: FlightStats;
}
export type FlightEvent =
  | { type: 'chapter'; index: Chapter } | { type: 'scene'; what: 'takeoff' | 'netbreak' | 'caught' }
  | { type: 'flap' } | { type: 'dive'; on: boolean } | { type: 'slash'; degrees: number; id: number } | { type: 'shield'; on: boolean }
  | { type: 'spark'; id: number; row: number /* nth without a gap */ } | { type: 'cage'; id: number } | { type: 'join'; id: number; count: number } | { type: 'mate'; id: number; lost: true }
  | { type: 'near'; id: number } /* close past a block: the joy of it */ | { type: 'pass'; id: number } /* through an arch */ | { type: 'bump'; id: number } | { type: 'hurt'; hearts: number; by: 'block' | 'beam' | 'ball' | 'bite' }
  | { type: 'warn'; act: 'beam' | 'balls' | 'topple' | 'bite'; seconds: number } | { type: 'act'; act: 'beam' | 'balls' | 'topple' | 'bite' } | { type: 'evade'; act: 'beam' | 'topple' | 'bite' }
  | { type: 'return'; id: number } | { type: 'struck'; by: 'ball' | 'shot' | 'ray'; x: number; y: number; z: number }
  | { type: 'hot'; id: number; seconds: number } | { type: 'chain'; id: number; hp: 1 | 0; clean: boolean }
  // chapter 2
  | { type: 'melt'; id: number } /* the sun goes through this floor */ | { type: 'clean'; id: number; row: number } /* flew through its hole */ | { type: 'crash'; id: number } /* through the stone beside it */
  | { type: 'burst'; from: 'left' | 'right' | 'below' } /* he breaks through the wall */ | { type: 'gulp'; seconds: number } | { type: 'jaw'; needs: number } /* a hit on them */ | { type: 'freed'; x: number; y: number } | { type: 'swallow' } | { type: 'spit' } | { type: 'stuck' }
  | { type: 'stretch'; name: 'floors' | 'fight' | 'clock' | 'dive' | 'rise' } | { type: 'splash' } | { type: 'firework'; x: number; y: number; z: number }
  | { type: 'ready' } | { type: 'ray'; on: boolean } | { type: 'say'; text: Text; ms: number }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

export interface FlightOptions { seed: number; chapter?: Chapter; /** ends after this chapter */ only?: boolean; /** a body before the camera: `lean` is the place, slower warnings */ body?: boolean }
/** src/zbor/sim.ts: `export class Flight implements FlightGame`, constructor(FlightOptions). No DOM, no three, no clock; chance only from the seed; `view` is one object, written anew on every tick. */
export interface FlightGame {
  readonly view: FlightView; start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): FlightEvent[];
  pause(now: number, why: 'user'): void; resume(now: number): void; /** this chapter again, all hearts */ retry(now: number): void;
}
/** src/zbor/bot.ts: `export class FlightBot implements ActInput`, constructor({ seed, skill, body }) with GOOD, KID, SLOW; kind 'bot'. */
/** src/zbor/view/stage.ts: `export class FlightShow implements FlightPicture`, constructor(HTMLCanvasElement | WebGLRenderer), same outside as RoadShow of src/pod (load, render, wake, sleep, reset, spots, screen, aside, bright). */
export interface FlightPicture { render(v: FlightView, events: readonly FlightEvent[], dt: number): void; resize(): void; reset(): void }
