/** Every number of the flight (docs/ZBOR.md). Seconds of the game unless a name ends in Ms (real time); units as in the world. */
import type { Text } from './types.ts';

export const STEP_MS = 1000 / 120;

/** Two tempos: keys, and a whole body in front of a camera. */
export interface Tempo {
  /** Forward, per chapter. */ speed: readonly [number, number, number];
  /** Things are there so many seconds before he reaches them. */ sight: number;
  /** Share of the narrow ways with a cage, after the first three. */ cages: number;
  /** Pauses between things in a chapter's course are stretched by this. */ room: number;
  /** Most units/s to the side and up or down that a course may ask for (he can do more). */ ask: { x: number; y: number };
  /** Seconds of chapter 0; so far the rubble of chapter 2 is laid. */ long: readonly [number, number];
  BEAM: { warn: number; /** of the second one */ again: number; live: number; half: number; after: number };
  BALLS: { warn: number; fly: number; every: number; most: number };
  TOPPLE: { warn: number; fall: number; /** later a second one falls the other way, so long behind the first */ second: number };
  BITE: { warn: number; snap: number; /** from bite to bite */ every: number };
  /** Chapter 2: a dive falls faster for so long, then he needs so long to catch his breath. */ RUSH: { len: number; back: number };
  /** With so many chains cut a second tower falls and the jet comes twice, for somebody not hit for BOLD.twice seconds; later more often, too, after more such seconds. */ twice: number; more: readonly number[]; /** The upright jet sweeps so fast. */ sweep: number; /** Degrees either way from straight across that still break a chain at once. */ across: number;
  /** A chain is hot so long; more for every one missed, at most; the pause after it. */ HOT: { len: number; more: number; most: number; after: number };
  /** A touch waits so long for the late picture of the camera. */ graceMs: number; duckAgoMs: number; raiseMs: number;
  /** Pull towards a trail or an opening: how strong (share), from how far. */ pull: number; reach: number;
  badMs: number; goodMs: number; gapMs: number; peaceMs: number;
}
const KEYS: Tempo = {
  speed: [24, 26, 28], sight: 3.3, cages: 0.6, room: 1, ask: { x: 9, y: 5 }, long: [35, 44],
  BEAM: { warn: 1.3, again: 1.1, live: 0.95, half: 1.5, after: 0.5 }, BALLS: { warn: 0.6, fly: 1.7, every: 0.65, most: 5 }, TOPPLE: { warn: 3, fall: 1.5, second: 0.85 }, BITE: { warn: 1.5, snap: 0.45, every: 6.2 }, RUSH: { len: 1.25, back: 2.3 }, twice: 1, more: [9, 18], sweep: 3.4, across: 40,
  HOT: { len: 2.8, more: 0.7, most: 6, after: 0.9 }, graceMs: 25, duckAgoMs: 0, raiseMs: 60, pull: 3.2, reach: 2.1, badMs: 800, goodMs: 1200, gapMs: 400, peaceMs: 1400,
};
const BODY: Tempo = {
  speed: [17, 19, 21], sight: 4.2, cages: 0.6, room: 1.4, ask: { x: 5.5, y: 3.5 }, long: [40, 46],
  BEAM: { warn: 1.95, again: 1.75, live: 0.95, half: 1.2, after: 0.8 }, BALLS: { warn: 0.8, fly: 2.4, every: 1.4, most: 3 }, TOPPLE: { warn: 4, fall: 1.7, second: 1.6 }, BITE: { warn: 2, snap: 0.45, every: 8.5 }, RUSH: { len: 1.7, back: 2.5 }, twice: 2, more: [22], sweep: 2.4, across: 36,
  HOT: { len: 3.8, more: 0.9, most: 8, after: 1.2 }, graceMs: 170, duckAgoMs: 140, raiseMs: 130, pull: 0.5, reach: 2.8, badMs: 800, goodMs: 1200, gapMs: 400, peaceMs: 2000,
};
export const tempo = (body: boolean): Tempo => (body ? BODY : KEYS);

/** How he flies. Keys: speed to the side and how soon it is there; body: spring towards the place. */
export const FLY = {
  side: 13, start: 0.13, stop: 0.1, tapMs: 90, /** body: units for lean 1, spring, most speed */ span: 9.4, spring: 7.5, most: 15,
  edge: 0.6, dive: -4.1, diveSpring: 7, rise: 3.6, /** a beat of the wings: height, how long it carries, springs up / floating back */ flap: 4.3, carry: 0.62, up: 8.5, float: 3, flapS: 0.7,
} as const;
/** What can be hit of him (he looks larger); shallower than `graze` a wall only pushes. */
export const BODYBOX = { x: 0.55, y: 0.45, graze: 0.55, push: 9 } as const;
export const HURT = { safe: 1.5, slow: 0.62, slowS: 0.6, pace: 0.45, paceMs: 260 } as const;
export const SPARK = { x: 1.5, y: 1.4, gain: 1 / 34, /** seconds after which a row is broken */ row: 0.7 } as const;
export const CAGE = { gain: 0.05, open: 0.35, /** units to the side within which a slash finds it */ cone: 3.9, range: 46 } as const;
export const MATE = { join: 0.9, lost: 1.3, spring: 5, shotEvery: 0.05, /** a hit scatters this share of them, rounded up */ scatter: 0.5, /** with fewer than these a cage hangs in the chase, too */ again: 2, /** at least so many fall with him: the lost ones come back when the net breaks */ fall: 3 } as const;
export const SLASH = { /** faster than this the sword only whirls: no new crescent */ every: 0.35, len: 0.3, fast: 62, life: 0.85, agoMs: 220 } as const;
export const RAY = { len: 3, wide: 2.4, melt: 1.3, range: 60 } as const;
/** How the chains hang: of any two neighbours among the three cuts of the key J (-150, -30, -90) one goes straight across. */
export const CHAIN = { degrees: [150, 30, 90, 146] } as const;
export const DRAGON = { ahead: 34, y: 3.4, sunY: -0.6, far: 130, /** what it takes to startle him, at most once between two chains */ sore: 26, mate: 1, slash: 1.5, ball: 5, ray: 9, daze: 0.9 } as const;
export const BALL = { hit: 1.15, back: 75, homing: 2.4, blind: 0.75 } as const;
export const SCENE = { takeoff: 1.8, netbreak: 2.6, caught: 3.4 } as const;
/** Chapter 1 watches how he fares. Seconds of this chapter without a hit until the jet comes twice, a second tower falls and more balls fly; until it is wider by `wide` and the balls come closer together, keys only; until it is the great flame (`wider`), which costs a heart. Right after a hit all is easy again. */
export const BOLD = { twice: 5, after: 6, wide: 0.8, long: 16, wider: 1.3, balls: 0.68 } as const;
/** Chapter 2: distance to the sun at first / at the end; the sun waits for the sword so long. A dive falls faster by the share `rush`; without one the sun gets away by `drift` units/s, at most `lose`. After `tires` seconds it slows down so that he has it at `long`. Nearer than `clear` nothing new stands in the way. */
export const FALL = { far: 136, near: 9, wait: 4, rush: 0.55, drift: 1.6, lose: 14, tires: 20, long: 33, clear: 30 } as const;
/** Chapter 1: from here on the attacks come one at a time / none is left / the chains melt by themselves, each after `melt`. A retry begins with `retry` seconds on this clock. */
export const PATIENCE = { less: 58, last: 75, alone: 80, melt: 2.6, retry: 25 } as const;

export type Line = 'takeoff' | 'cage' | 'flock' | 'chase' | 'hot' | 'chain' | 'ouch' | 'last' | 'fall' | 'dive' | 'bite' | 'raise' | 'caught';
export const SAY_MS = 2600;
export const LINES: Record<Line, Text> = {
  takeoff: { ro: 'Ține-te bine! Am carnet de ieri!', en: 'Hold tight! I got my licence yesterday!' },
  cage: { ro: 'Liber! … Unde e toaleta?', en: 'Free! … Where’s the loo?' },
  flock: { ro: 'Suntem mulți! Suntem fioroși! … Cam atât.', en: 'We are many! We are fierce! … That’s about it.' },
  chase: { ro: 'Soarele e bagaj de mână! Nu-l dau!', en: 'The sun is hand luggage! It stays with me!' },
  hot: { ro: 'Au, frige! Cine a făcut lanțul din fier?', en: 'Ow, hot! Who makes chains out of iron?' },
  chain: { ro: 'Hei! Lanțul ăla era în garanție!', en: 'Hey! That chain was under warranty!' },
  ouch: { ro: 'Mi-ai întors mingea? Ce nepoliticos!', en: 'You sent my ball back? How rude!' },
  last: { ro: 'Un lanț e destul! … Nu-i așa?', en: 'One chain is plenty! … Isn’t it?' },
  fall: { ro: 'Desertul meu! Prinde-l! … Adică nu tu!', en: 'My dessert! Catch it! … I mean, not you!' },
  dive: { ro: 'Strânge aripile! Cădem ca o cărămidă!', en: 'Wings in! We drop like a brick!' },
  bite: { ro: 'Ham! … Pardon, am strănutat.', en: 'Chomp! … Sorry, I sneezed.' },
  raise: { ro: 'Sabia sus! Prinde-l!', en: 'Sword up! Catch it!' },
  caught: { ro: 'Bine. Ne vedem pe terasă. Aduc și furculița.', en: 'Fine. See you on the terrace. I’m bringing a fork.' },
};
