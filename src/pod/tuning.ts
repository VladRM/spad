/** Every number of the road to the dragon (docs/POD.md). Seconds of the game unless a name ends in Ms (real time); units as in the world. */
import type { Blow, Kind } from '../garzi/types.ts';
import type { Part, Place, Text, ThingKind } from './types.ts';

export const STEP_MS = 1000 / 120;

/** Two tempos: keys, and a whole body in front of a camera. */
export interface Numbers {
  INPUT: {
    /** A touch is judged this long after it: the late picture of a camera. */ graceMs: number;
    /** A move that began this much after the touch still counts, in the mini-arena / on the road; one let go this much before it, too; a jump begun this much earlier than one flight. */ lateMs: number; roadLateMs: number; keepMs: number; jumpKeepMs: number;
    /** Step, squat, shield begun so long before the touch count even if they were taken back. */ leadMs: number;
    /** A camera does not say when a squat, a shield, a raised sword began: about this much earlier. */ heldAgoMs: number; shieldAgoMs: number; raiseAgoMs: number;
    /** A slash made too early is kept so long: on the road / against a blow already evaded, from so many seconds before the touch. */ keptMs: number; earlyMs: number; early: number;
    perfectMs: number; flickerMs: number;
    badMs: number; goodMs: number; gapMs: number; /** nothing hits somebody who has just come back */ peaceMs: number;
  };
  /** Units per second; how far ahead the sword reaches; how long before the touch things are first seen; how far ahead the flyer flies = one throw. */
  ROAD: { speed: number; reach: number; seen: number; first: number; /** least time between two touches; after a jump or a squat */ gap: number; legs: number; /** from flyer to flyer in a streak */ beat: number; /** from the last touch to the mini-arena */ breath: number };
  FLYER: { throw: number; near: number; chance: number; hurt: number; /** after a strike the first of the thieves who carry his light away is so far ahead, at least the usual gap */ lost: number; /** one thing at a time: an empty road so long before he throws the next one; room for a small joke (art/flyer-acts.ts); longer when he has got away */ pause: number; jeer: number; /** after his fire: the pups that follow it come at once */ gasp: number; /** the joke before the first throw */ hello: number; /** from here on he trips by himself */ most: number; waits: number };
  FIGHT: { enter: number; ready: number; warn: number; /** longer after a hurt / for every retry, at most */ calm: number; mercy: number; mercyMax: number; open: number; /** at least this much for the second blow */ more: number; afterOpen: number; afterHurt: number; next: number; /** between the two blows of one guard */ other: number };
  /** The big word comes so long before the touch: the first time (a jump cannot be held) / later, when nothing has been done yet; the chance unused for so long. */
  HINT: { lead: number; jump: number; late: number; lateJump: number; strike: number };
}
const KEYS: Numbers = {
  INPUT: { graceMs: 30, lateMs: 60, roadLateMs: 60, keepMs: 200, jumpKeepMs: 200, leadMs: 1200, heldAgoMs: 0, shieldAgoMs: 0, raiseAgoMs: 0, keptMs: 500, earlyMs: 650, early: 0.6, perfectMs: 280, flickerMs: 0, badMs: 800, goodMs: 1200, gapMs: 400, peaceMs: 1400 },
  ROAD: { speed: 8, reach: 4.4, seen: 2.9, first: 3, gap: 1.3, legs: 1.4, beat: 0.43, breath: 0.9 },
  FLYER: { throw: 2.75, near: 0.8, chance: 2.4, hurt: 0.5, lost: 1.9, pause: 0.4, gasp: 0.15, jeer: 0.8, hello: 1.9, most: 41, waits: 4.5 },
  FIGHT: { enter: 1, ready: 0.25, warn: 1.5, calm: 0.3, mercy: 0.2, mercyMax: 0.6, open: 3, more: 1.2, afterOpen: 0.35, afterHurt: 0.8, next: 0.5, other: 0.6 },
  HINT: { lead: 1.25, jump: 0.9, late: 0.37, lateJump: 0.33, strike: 0.9 },
};
const BODY: Numbers = {
  INPUT: { graceMs: 240, lateMs: 130, roadLateMs: 200, keepMs: 450, jumpKeepMs: 480, leadMs: 2000, heldAgoMs: 140, shieldAgoMs: 250, raiseAgoMs: 250, keptMs: 700, earlyMs: 1500, early: 1.4, perfectMs: 480, flickerMs: 130, badMs: 800, goodMs: 1200, gapMs: 400, peaceMs: 2000 },
  ROAD: { speed: 5.6, reach: 4.5, seen: 3.9, first: 4, gap: 2.25, legs: 2.65, beat: 0.88, breath: 1.3 },
  FLYER: { throw: 3.1, near: 0.9, chance: 3, hurt: 0.55, lost: 2.25, pause: 0.85, gasp: 0.3, jeer: 0.9, hello: 1.9, most: 44, waits: 4.5 },
  FIGHT: { enter: 1.2, ready: 0.35, warn: 2.2, calm: 0.4, mercy: 0.25, mercyMax: 0.8, open: 3, more: 1.7, afterOpen: 0.4, afterHurt: 1, next: 0.7, other: 0.8 },
  HINT: { lead: 1.9, jump: 1.65, late: 0.95, lateJump: 0.85, strike: 1.2 },
};
export const numbers = (body: boolean): Numbers => (body ? BODY : KEYS);

export const HERO = { hearts: 3, jump: 1.3, airtime: 0.72, /** real time a dash alone stays aside; the way there */ stayMs: 800, aside: 0.2, redashMs: 200, /** a jump pressed so long before he lands follows at once (keys) */ rejumpMs: 200, duckMs: 450, shieldHold: 4.5, shieldLock: 0.6, hurt: 0.45, safeMs: 1200 } as const;
/** Speed that is left / how long, for an obstacle and for a net that was not cut. */
export const TRIP = { stumble: 0.6, slow: 0.35, webSeconds: 0.5, webSlow: 0.5, start: 0.6 } as const;
export const SWING = { len: 0.32, land: 0.1, lunge: 0.15, back: 0.3, /** distance at which he strikes */ close: 1.45 } as const;
export const SPECIAL = { holdMs: 300, showMs: 140, pace: 0.55, slowMs: 1500, land: 0.24, len: 0.6, stopMs: 130, /** real seconds of waiting after which a raise is enough / any slash / nothing at all */ raise: 6, slash: 10, alone: 18 } as const;
export const FEEL = { bugStopMs: 45, webStopMs: 65, flyerStopMs: 90, hitStopMs: 60, lastStopMs: 90, hurtStopMs: 100, perfect: [0.5, 220], /** an ordinary jump or squat that was right: a breath of slowness */ fine: [0.85, 280], hurt: [0.5, 260], down: [0.3, 900], beaten: [0.35, 420], dragon: [0.4, 500], doubt: 0.45 } as const;
export const CHEER = 1.5, /** pause from lamp to lamp */ CHAIN = 0.09;
/** Behind the last arena: seconds of running up to the ring of the last leap; from where he lands to the gate. */
export const GATE = { run: 1.9, stop: 3 } as const;
export const LAMPS = { every: 5.5, rise: 0.35, /** lamps of the flyer's road are there so far ahead; for a light that came again */ ahead: 32, back: 14 } as const;
/** The flyer's road has no fixed length: its arena stands at the end of the longest one (seconds) until he is down, then it is `after` units ahead and the hero runs there lightly. */
export const LAST = { longest: 64, /** begun in the arena */ usual: 32, /** seconds from the last strike to the arena */ after: 3, sprint: 1.35, /** the last strike: the lantern flies up at once, he is gone over the wall; so many seconds later its light is free and runs down the street, lamp by lamp */ free: 1.3, sweep: 0.15 } as const;
/** Places in the mini-arena, from its centre: the hero; a recruit by his weapon. */
export const SPOT = { hero: -2, lance: 1.5, hammer: 1.4, bow: 3.2 } as const;
/** Light in the sword after the first and the second stretch. */
export const LIGHT = [0.3, 0.6] as const;

/** Barrel and cart come towards him, so much faster than the road; the small thieves, too. */
export const ROLL = 2.2, WING = 1.6, /** the wave of fire */ WAVE = 3;
/** Game seconds a sword burns that has caught the fire on the shield; once it has taken a streak it goes out so fast; real ms from pup to pup, the first and the last stop the picture; with the streak gone he runs so much faster until the next thing comes into sight. */
export const FIRE = { burns: 6, spent: 0.55, eachMs: 90, stopMs: 70, lastStopMs: 95, rush: 1.4, /** at most so many after the fire of the great dragon before a camera */ fewer: 5 } as const;
/** The great dragon; x, y, z of the thing are his HEAD. Ahead of the hero (units): flying, swooped down (in reach of the sword), reeling; heights: when he comes in over the hero, flying, swooped, reeling, when he drops by himself; `drift` nearer and further, `sway` to the side [flying, low, rate]. */
export const DRAGON = { far: 14.5, near: 3, hurt: 7, over: 8, high: 4.5, low: 1.75, reel: 3.4, fell: 1.4, drift: 1.2, sway: [2, 0.5, 1.4] } as const;
/** Height at which each of them meets him; how far a small flyer bobs up and down, and to the side while he is far. */
export const HIGH: Record<ThingKind, number> = { pup: 1.35, puff: 1.45, dragon: 2, wheel: 0.85, trolley: 1.1, column: 0.35, girder: 1.6, blaze: 1 };
export const BOB = { up: 0.12, side: 0.3, rate: 4.6 } as const;
/** What he throws flies so high above the straight line; two thieves closer than this (seconds) are struck together. */
export const ARC = 1.6, TOGETHER = 0.12;

/** One demand on the road; `n` = thieves of a streak; `side`: barrel and cart also over the place on this side of the middle (mirrored by chance); `rest`: extra breath before it. */
export interface Beat { kind: Exclude<ThingKind, 'dragon'>; n?: number; side?: Place; rest?: number; /** lights he has missed, once more */ back?: boolean }
/** Here the road is broken: the epic leap (src/salt/leap.ts). */
export interface Gap { kind: 'gap'; n?: undefined; side?: undefined; rest?: number }
export type Step = Beat | Gap;
/** Units from the ring to the edge, over the gap [part 0, 1, 2], from the far edge to the ring where he lands; seconds in which nothing else is asked, before the ring and after the landing [keys, body]; the first time the sign comes sooner. */
export const LEAPS = { edge: 1.5, wide: [16, 16, 16], land: 2.6, before: 3, after: [2, 2.3], remind: 1.1 } as const;
const B: Beat = { kind: 'wheel', side: 0 }, BL: Beat = { kind: 'wheel', side: -1 }, BR: Beat = { kind: 'wheel', side: 1 }, H: Beat = { kind: 'trolley', side: 0 };
const C: Beat = { kind: 'column' }, M: Beat = { kind: 'girder' }, W: Beat = { kind: 'puff' }, Z: Beat = { kind: 'blaze' };
const G = (n: number): Beat => ({ kind: 'pup', n }), late = (b: Beat, rest = 0.2): Beat => ({ ...b, rest });
const X: Gap = { kind: 'gap' };
/** What follows a dead thing or the fire comes into sight only when that is at most so long before its touch, [keys, body]: a flyer seen above a cart would look like a part of it. What comes behind a net is seen when the net can be open. */
export const PEEK = [0.6, 0.8] as const, COVER = [0.5, 0.25] as const, /** at least so long is the first flyer after it seen */ SIGHT = [1.5, 2.1] as const;
/** Least seconds from the touch of `a` (the last of a streak) to the touch of `b`. */
export function spacing(a: Step, b: Step, body: boolean): number {
  if (b.kind === 'gap') return LEAPS.before; if (a.kind === 'gap') return LEAPS.after[body ? 1 : 0]; const R = numbers(body).ROAD, i = body ? 1 : 0, gap = a.kind === 'column' || a.kind === 'girder' ? R.legs : R.gap;
  return Math.max(gap, a.kind === 'puff' ? R.seen - COVER[i] : a.kind === 'pup' ? 0 : (b.kind === 'pup' ? SIGHT[i] : R.seen) - PEEK[i]);
}
/**
 * Written by hand: striking is the joy, getting out of the way the punctuation (about three quarters pups). Never: a column or a girder behind a curtain of flame, nor fire, a puff behind a wheel or a trolley (it would cover him),
 * more than one pup before or two behind a wheel over two lanes (they would be in its lanes), more than two jumps and two squats. A blaze is always followed by the big streak that rewards it: 6 to 8 with keys, 4 or 5 before a camera; what comes before it is short, so that the shield is free.
 * Chance picks one of each and the mirror. [keys, body]
 */
export const STRETCH: readonly [readonly (readonly (readonly Step[])[])[], readonly (readonly (readonly Step[])[])[]] = [
  [ // keys
    [
      [G(1), G(2), late(B), late(Z), late(G(6)), H, X, G(4)],
      [G(1), G(2), late(H), late(Z), late(G(6)), B, X, G(4)],
      [G(1), BR, G(1), late(Z), late(G(6)), B, X, G(4)],
    ],
    [
      [BL, G(2), late(C), G(3), late(Z), late(G(6)), M, G(2), W, H, G(4)],
      [H, G(3), late(M), G(2), W, BR, G(2), late(Z), late(G(7)), C, G(3)],
      [G(3), late(C), Z, late(G(6)), H, G(2), late(M), W, G(1), late(Z), late(G(6))],
    ],
  ],
  [ // body
    [
      [G(2), late(B), late(Z), late(G(4)), X, G(3)],
      [G(2), late(H), late(Z), late(G(4)), X, G(3)],
      [G(1), BL, late(Z), late(G(4)), X, G(3)],
    ],
    [
      [H, G(2), late(C), W, G(2), M, late(Z), late(G(5))],
      [BR, G(2), late(M), G(2), late(Z), late(G(4)), W, G(2), C, G(2)],
      [G(2), late(C), G(2), W, G(2), M, late(Z), late(G(5))],
    ],
  ],
];
/**
 * What the great dragon throws, breathes or sends: one list for each of his three hits, one thing at a time; the last is always a heavy thing to get away from, then he swoops down (before a camera the third time after that one alone). Once he breathes fire, and the pups that come with it are the reward (before a camera at most FIRE.fewer).
 * At most two jumps and two squats. `EXTRA` when he has got away.
 */
export const THROWS: readonly (readonly (readonly Beat[])[])[] = [
  [[G(3), B], [Z, G(6), C], [BR, M]],
  [[G(3), H], [Z, G(7), M], [BL, C]],
  [[G(2), BL], [Z, G(6), H], [C, M]],
  [[G(3), C], [Z, G(8), B], [H, M]],
];
/** Before a camera: so many obstacles after a stumble are made easier. */
export const EASE = 3;
export const EXTRA: readonly Beat[] = [BL, H, BR, B];

/** The recruits of the three mini-arenas, one after the other. */
export interface Cast { kind: Kind; blow: Blow; armour: boolean; /** after two strikes he does this one, and takes two more */ then?: Blow; /** with keys his warning is so much shorter */ quick?: number }
export const CAST: Record<Part, readonly Cast[]> = {
  0: [{ kind: 'lance', blow: 'thrust', then: 'low', armour: false }],
  1: [{ kind: 'lance', blow: 'low', armour: false, quick: 0.86 }, { kind: 'lance', blow: 'high', armour: false, quick: 0.86 }],
  2: [{ kind: 'bow', blow: 'arrow', armour: false }, { kind: 'hammer', blow: 'slam', armour: true }],
};
export const NEEDS = 2;
/** From the end of the winding up to the touch. */
export const FLY: Partial<Record<Blow, number>> & { usual: number } = { usual: 0.06, arrow: 0.4 };
/** Seconds an arrow needs from the shield back to him. */
export const BACK = 0.45;

export type Line = 'recruit' | 'other' | 'two' | 'bow' | 'armour' | 'dragon' | 'ouch' | 'fled';
export const SAY_MS = 2200;
/** Each at most once in the whole road. */
export const LINES: Record<Line, Text> = {
  recruit: { ro: 'Stai! Pe podul ăsta trec doar dragoni!', en: 'Halt! This bridge is for dragons only!' },
  other: { ro: 'Au! Bine, trec la planul B!', en: 'Ouch! Fine, time for plan B!' },
  two: { ro: 'Eu jos, tu sus! … Sau invers?', en: 'I go low, you go high! … Or was it…?' },
  bow: { ro: 'Scuip foc! … Hâc! Pardon, sughiț.', en: 'I spit fire! … Hic! Sorry, hiccups.' },
  armour: { ro: 'Am un clopot pe burtă! Nu mă atinge nimeni! … Nu?', en: 'I’m wearing a bell! Nobody can touch me! … Right?' },
  dragon: { ro: 'Soarele a fost delicios! Mai ai unul?', en: 'The sun was delicious! Got another one?' },
  ouch: { ro: 'Au! Nu-n nas! Sunt sensibil!', en: 'Ow! Not the nose! It’s sensitive!' },
  fled: { ro: 'Hei, gustarea mea! Te aștept pe terasă!', en: 'Hey, my snack! See you on my terrace!' },
};
