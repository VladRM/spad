/** Every number of the road to the guards (docs/DRUM.md, docs/DRUM-NOU.md). Seconds of the game unless a name ends in Ms (real time); units as in the world. */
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
  /** Units per second; how far ahead the sword reaches; how long before the touch things are first seen; how far ahead the thief flies = one throw. */
  ROAD: { speed: number; reach: number; seen: number; first: number; /** least time between two touches; after a jump or a squat */ gap: number; legs: number; /** from thief to thief in a streak */ beat: number; /** from the last touch to the mini-arena */ breath: number };
  THIEF: { throw: number; near: number; chance: number; hurt: number; /** after a strike the first of the thieves who carry his light away is so far ahead, at least the usual gap */ lost: number; /** one thing at a time: an empty road so long before he throws the next one; room for a small joke (art/thief-acts.ts); longer when he has got away */ pause: number; jeer: number; /** the joke before the first throw */ hello: number; /** from here on he trips by himself */ most: number; waits: number };
  FIGHT: { enter: number; ready: number; warn: number; /** longer after a hurt / for every retry, at most */ calm: number; mercy: number; mercyMax: number; open: number; /** at least this much for the second blow */ more: number; afterOpen: number; afterHurt: number; next: number };
  /** The big word comes so long before the touch: the first time (a jump cannot be held) / later, when nothing has been done yet; the chance unused for so long. */
  HINT: { lead: number; jump: number; late: number; lateJump: number; strike: number };
}
const KEYS: Numbers = {
  INPUT: { graceMs: 30, lateMs: 60, roadLateMs: 60, keepMs: 200, jumpKeepMs: 200, leadMs: 1200, heldAgoMs: 0, shieldAgoMs: 0, raiseAgoMs: 0, keptMs: 500, earlyMs: 650, early: 0.6, perfectMs: 280, flickerMs: 0, badMs: 800, goodMs: 1200, gapMs: 400, peaceMs: 1400 },
  ROAD: { speed: 7, reach: 4.2, seen: 3.3, first: 3.5, gap: 1.55, legs: 1.55, beat: 0.5, breath: 1.1 },
  THIEF: { throw: 3.05, near: 0.8, chance: 2.4, hurt: 0.5, lost: 2, pause: 0.85, jeer: 0.9, hello: 1.7, most: 37, waits: 4.5 },
  FIGHT: { enter: 1, ready: 0.25, warn: 1.6, calm: 0.3, mercy: 0.2, mercyMax: 0.6, open: 3, more: 1.2, afterOpen: 0.35, afterHurt: 0.8, next: 0.55 },
  HINT: { lead: 1.25, jump: 0.9, late: 0.37, lateJump: 0.33, strike: 0.9 },
};
const BODY: Numbers = {
  INPUT: { graceMs: 240, lateMs: 130, roadLateMs: 200, keepMs: 450, jumpKeepMs: 480, leadMs: 2000, heldAgoMs: 140, shieldAgoMs: 250, raiseAgoMs: 250, keptMs: 700, earlyMs: 1500, early: 1.4, perfectMs: 480, flickerMs: 130, badMs: 800, goodMs: 1200, gapMs: 400, peaceMs: 2000 },
  ROAD: { speed: 5.6, reach: 4.5, seen: 3.9, first: 4, gap: 2.25, legs: 2.65, beat: 0.88, breath: 1.3 },
  THIEF: { throw: 3.1, near: 0.9, chance: 3, hurt: 0.55, lost: 2.25, pause: 0.85, jeer: 0.9, hello: 1.7, most: 37, waits: 4.5 },
  FIGHT: { enter: 1.2, ready: 0.35, warn: 2.2, calm: 0.4, mercy: 0.25, mercyMax: 0.8, open: 3, more: 1.7, afterOpen: 0.4, afterHurt: 1, next: 0.7 },
  HINT: { lead: 1.9, jump: 1.65, late: 0.95, lateJump: 0.85, strike: 1.2 },
};
export const numbers = (body: boolean): Numbers => (body ? BODY : KEYS);

export const HERO = { hearts: 3, jump: 1.3, airtime: 0.72, /** real time a dash alone stays aside; the way there */ stayMs: 800, aside: 0.2, redashMs: 200, /** a jump pressed so long before he lands follows at once (keys) */ rejumpMs: 200, duckMs: 450, shieldHold: 4.5, shieldLock: 0.6, hurt: 0.45, safeMs: 1200 } as const;
/** Speed that is left / how long, for an obstacle and for a net that was not cut. */
export const TRIP = { stumble: 0.6, slow: 0.35, webSeconds: 0.5, webSlow: 0.5, start: 0.6 } as const;
export const SWING = { len: 0.32, land: 0.1, lunge: 0.15, back: 0.3, /** distance at which he strikes */ close: 1.45 } as const;
export const SPECIAL = { holdMs: 300, showMs: 140, pace: 0.55, slowMs: 1500, land: 0.24, len: 0.6, stopMs: 130, /** real seconds of waiting after which a raise is enough / any slash / nothing at all */ raise: 6, slash: 10, alone: 18 } as const;
export const FEEL = { bugStopMs: 45, webStopMs: 65, thiefStopMs: 90, hitStopMs: 60, lastStopMs: 90, hurtStopMs: 100, perfect: [0.5, 220], /** an ordinary jump or squat that was right: a breath of slowness */ fine: [0.85, 280], hurt: [0.5, 260], down: [0.3, 900], beaten: [0.35, 420], thief: [0.4, 500], doubt: 0.45 } as const;
export const CHEER = 1.5, /** pause from lamp to lamp */ CHAIN = 0.09;
export const GATE = { far: 11, stop: 3, most: 4 } as const;
export const LAMPS = { every: 5.5, rise: 0.35, /** lamps of the thief's road are there so far ahead; for a light that came again */ ahead: 32, back: 14 } as const;
/** The thief's road has no fixed length: its arena stands at the end of the longest one (seconds) until he is down, then it is `after` units ahead and the hero runs there lightly. */
export const LAST = { longest: 54, /** begun in the arena */ usual: 32, /** seconds from the last strike to the arena */ after: 3, sprint: 1.35, /** the last strike: the lantern flies up at once, he is gone over the wall; so many seconds later its light is free and runs down the street, lamp by lamp */ free: 1.3, sweep: 0.15 } as const;
/** Places in the mini-arena, from its centre: the hero; a recruit by his weapon. */
export const SPOT = { hero: -2, lance: 1.5, hammer: 1.4, bow: 3.2 } as const;
/** Light in the sword after the first and the second stretch. */
export const LIGHT = [0.3, 0.6] as const;

/** Barrel and cart come towards him, so much faster than the road; the small thieves, too. */
export const ROLL = 2.2, WING = 1.6;
/** Height at which each of them meets him; how far a small thief bobs up and down, and to the side while he is far. */
export const HIGH: Record<ThingKind, number> = { bug: 1.35, spider: 1.45, thief: 2, barrel: 0.85, cart: 1.1, log: 0.35, beam: 1.6 };
export const BOB = { up: 0.12, side: 0.3, rate: 4.6 } as const;
/** What he throws flies so high above the straight line; two thieves closer than this (seconds) are struck together. */
export const ARC = 1.6, TOGETHER = 0.12;

/** One demand on the road; `n` = thieves of a streak; `side`: barrel and cart also over the place on this side of the middle (mirrored by chance); `rest`: extra breath before it. */
export interface Beat { kind: Exclude<ThingKind, 'thief'>; n?: number; side?: Place; rest?: number; /** lights he has missed, once more */ back?: boolean }
/** Here the road is broken: the epic leap (src/salt/leap.ts). */
export interface Gap { kind: 'gap'; n?: undefined; side?: undefined; rest?: number }
export type Step = Beat | Gap;
/** Units from the ring to the edge, over the gap [part 0, 1, 2], from the far edge to the ring where he lands; seconds in which nothing else is asked, before the ring and after the landing [keys, body]; the first time the sign comes sooner. */
export const LEAPS = { edge: 1.5, wide: [16, 16, 16], land: 2.6, before: 3, after: [2, 2.3], remind: 1.1 } as const;
const B: Beat = { kind: 'barrel', side: 0 }, BL: Beat = { kind: 'barrel', side: -1 }, BR: Beat = { kind: 'barrel', side: 1 }, H: Beat = { kind: 'cart', side: 0 };
const C: Beat = { kind: 'log' }, M: Beat = { kind: 'beam' }, W: Beat = { kind: 'spider' };
const G = (n: number): Beat => ({ kind: 'bug', n }), late = (b: Beat, rest = 0.2): Beat => ({ ...b, rest });
const X: Gap = { kind: 'gap' };
/** What follows a dead thing comes into sight only when that is at most so long before its touch, [keys, body]: a thief seen above a cart would look like a part of it. What comes behind a net is seen when the net can be open. */
export const PEEK = [0.6, 0.8] as const, COVER = [0.5, 0.25] as const, /** at least so long is the first thief after it seen */ SIGHT = [1.5, 2.1] as const;
/** Least seconds from the touch of `a` (the last of a streak) to the touch of `b`. */
export function spacing(a: Step, b: Step, body: boolean): number {
  if (b.kind === 'gap') return LEAPS.before; if (a.kind === 'gap') return LEAPS.after[body ? 1 : 0]; const R = numbers(body).ROAD, i = body ? 1 : 0, gap = a.kind === 'log' || a.kind === 'beam' ? R.legs : R.gap;
  return Math.max(gap, a.kind === 'spider' ? R.seen - COVER[i] : a.kind === 'bug' ? 0 : (b.kind === 'bug' ? SIGHT[i] : R.seen) - PEEK[i]);
}
/** Written by hand: striking is the joy, getting out of the way the punctuation (about two thirds thieves). Never: a log or a beam behind a net, a spider behind a barrel or a cart (it would cover him), more than one thief before or two behind a barrel over two lanes (they would be in its lanes), more than two jumps and two squats. Chance picks one of each and the mirror. [keys, body] */
export const STRETCH: readonly [readonly (readonly (readonly Step[])[])[], readonly (readonly (readonly Step[])[])[]] = [
  [ // keys
    [[G(1), G(2), late(B), G(3), late(H), X, G(4)], [G(1), G(3), late(H), G(2), late(B), X, G(5)], [G(2), late(H), G(1), BR, G(1), X, G(5)]],
    [[BL, G(2), late(C), G(2), W, G(2), X, G(4)], [H, G(2), late(M), G(1), W, G(2), X, G(4)], [G(2), late(C), G(3), W, BL, X, G(4)]],
  ],
  [ // body
    [[G(1), G(2), late(B), G(2), late(H), X, G(3)], [G(2), late(H), G(3), late(B), X, G(3)], [G(2), late(H), G(1), BL, X, G(4)]],
    [[H, G(2), late(C), W, G(2), X, G(3)], [G(2), late(M), W, G(2), C, X, G(3)], [BL, G(2), late(C), G(2), M, X, G(3)]],
  ],
];
/** What the big thief throws or sends: one list for each of his three hits, one thing at a time; the last is always something to get away from, then he comes near. At most two jumps and two squats. `EXTRA` when he has got away. */
export const THROWS: readonly (readonly (readonly Beat[])[])[] = [[[G(2), B], [C], [BR, M]], [[G(2), H], [M], [BL, C]], [[G(2), BL], [C], [H, M]], [[G(2), C], [H], [BR, M]]];
/** Before a camera: so many obstacles after a stumble are made easier. */
export const EASE = 3;
export const EXTRA: readonly Beat[] = [BL, H, BR, B];

/** The recruits of the three mini-arenas, one after the other. */
export interface Cast { kind: Kind; blow: Blow; armour: boolean }
export const CAST: Record<Part, readonly Cast[]> = {
  0: [{ kind: 'lance', blow: 'thrust', armour: false }],
  1: [{ kind: 'lance', blow: 'low', armour: false }, { kind: 'lance', blow: 'high', armour: false }],
  2: [{ kind: 'bow', blow: 'arrow', armour: false }, { kind: 'hammer', blow: 'slam', armour: true }],
};
export const NEEDS = 2;
/** From the end of the winding up to the touch. */
export const FLY: Partial<Record<Blow, number>> & { usual: number } = { usual: 0.06, arrow: 0.4 };
/** Seconds an arrow needs from the shield back to him. */
export const BACK = 0.45;

export type Line = 'recruit' | 'two' | 'thief' | 'armour';
export const SAY_MS = 2200;
/** Each at most once in the whole road. */
export const LINES: Record<Line, Text> = {
  recruit: { ro: 'Stai! … Ăă, care capăt al lăncii e ascuțit?', en: 'Halt! … Er, which end of this is the sharp one?' },
  two: { ro: 'Eu jos, tu sus! … Sau invers?', en: 'I go low, you go high! … Or was it…?' },
  thief: { ro: 'Lumina e a mea! Nu mă prinzi, nu mă prinzi!', en: 'The light is mine! Can’t catch me!' },
  armour: { ro: 'Prin platoșa asta nu trece nimic! … Nu?', en: 'Nothing gets through this armour! … Right?' },
};
