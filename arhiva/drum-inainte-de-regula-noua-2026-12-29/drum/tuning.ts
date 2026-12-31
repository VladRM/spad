/** Every number of the road to the guards (docs/DRUM.md). Seconds of the game unless a name ends in Ms (real time); units as in the world. */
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
  ROAD: { speed: number; reach: number; seen: number; first: number; /** least time between two touches; after a jump or a squat */ gap: number; legs: number; /** from the last touch to the mini-arena */ breath: number };
  THIEF: { throw: number; near: number; chance: number; hurt: number; /** after a strike his loot hangs over the road so far ahead, at least the usual gap */ lost: number; /** one thing at a time: an empty road so long before he throws the next one; room for a small joke (art/thief-acts.ts); longer when he has got away */ pause: number; jeer: number; /** the joke before the first throw */ hello: number; /** from here on he trips by himself */ most: number; waits: number };
  FIGHT: { enter: number; ready: number; warn: number; /** longer after a hurt / for every retry, at most */ calm: number; mercy: number; mercyMax: number; open: number; /** at least this much for the second blow */ more: number; afterOpen: number; afterHurt: number; next: number };
  /** The big word comes so long before the touch: the first time (a jump cannot be held) / later, when nothing has been done yet; the chance unused for so long. */
  HINT: { lead: number; jump: number; late: number; lateJump: number; strike: number };
}
const KEYS: Numbers = {
  INPUT: { graceMs: 30, lateMs: 60, roadLateMs: 60, keepMs: 200, jumpKeepMs: 200, leadMs: 1200, heldAgoMs: 0, shieldAgoMs: 0, raiseAgoMs: 0, keptMs: 500, earlyMs: 650, early: 0.6, perfectMs: 280, flickerMs: 0, badMs: 800, goodMs: 1200, gapMs: 400, peaceMs: 1400 },
  ROAD: { speed: 7, reach: 4.2, seen: 3.3, first: 3.5, gap: 1.55, legs: 1.55, breath: 1.1 },
  THIEF: { throw: 3.05, near: 0.8, chance: 2.4, hurt: 0.5, lost: 2, pause: 0.85, jeer: 0.9, hello: 1.7, most: 30, waits: 4.5 },
  FIGHT: { enter: 1, ready: 0.25, warn: 1.6, calm: 0.3, mercy: 0.2, mercyMax: 0.6, open: 3, more: 1.2, afterOpen: 0.35, afterHurt: 0.8, next: 0.55 },
  HINT: { lead: 1.25, jump: 0.9, late: 0.37, lateJump: 0.33, strike: 0.9 },
};
const BODY: Numbers = {
  INPUT: { graceMs: 240, lateMs: 130, roadLateMs: 200, keepMs: 450, jumpKeepMs: 480, leadMs: 2000, heldAgoMs: 140, shieldAgoMs: 250, raiseAgoMs: 250, keptMs: 700, earlyMs: 1500, early: 1.4, perfectMs: 480, flickerMs: 130, badMs: 800, goodMs: 1200, gapMs: 400, peaceMs: 2000 },
  ROAD: { speed: 5.6, reach: 4.5, seen: 3.9, first: 4, gap: 2.25, legs: 2.65, breath: 1.3 },
  THIEF: { throw: 3.1, near: 0.9, chance: 3, hurt: 0.55, lost: 2.25, pause: 0.85, jeer: 0.9, hello: 1.7, most: 30, waits: 4.5 },
  FIGHT: { enter: 1.2, ready: 0.35, warn: 2.2, calm: 0.4, mercy: 0.25, mercyMax: 0.8, open: 3, more: 1.7, afterOpen: 0.4, afterHurt: 1, next: 0.7 },
  HINT: { lead: 1.9, jump: 1.65, late: 0.95, lateJump: 0.85, strike: 1.2 },
};
export const numbers = (body: boolean): Numbers => (body ? BODY : KEYS);

export const HERO = { hearts: 3, jump: 1.3, airtime: 0.72, /** real time a dash alone stays aside; the way there */ stayMs: 800, aside: 0.2, redashMs: 200, /** a jump pressed so long before he lands follows at once (keys) */ rejumpMs: 200, duckMs: 450, shieldHold: 4.5, shieldLock: 0.6, hurt: 0.45, safeMs: 1200 } as const;
/** Speed that is left / how long, for an obstacle and for a net that was not cut. */
export const TRIP = { stumble: 0.6, slow: 0.35, webSeconds: 0.5, webSlow: 0.5, start: 0.6 } as const;
export const SWING = { len: 0.32, land: 0.1, lunge: 0.15, back: 0.3, /** distance at which he strikes */ close: 1.45 } as const;
export const SPECIAL = { holdMs: 300, showMs: 140, pace: 0.55, slowMs: 1500, land: 0.24, len: 0.6, stopMs: 130, /** real seconds of waiting after which a raise is enough / any slash / nothing at all */ raise: 6, slash: 10, alone: 18 } as const;
export const FEEL = { webStopMs: 55, thiefStopMs: 90, hitStopMs: 60, lastStopMs: 90, hurtStopMs: 100, perfect: [0.5, 220], hurt: [0.5, 260], down: [0.3, 900], beaten: [0.35, 420], thief: [0.4, 500], doubt: 0.45 } as const;
export const CHEER = 1.5, /** pause in the lightning's way from globe to globe, from lamp to lamp */ CHAIN = 0.09;
export const GATE = { far: 11, stop: 3, most: 4 } as const;
export const LAMPS = { every: 5.5, rise: 0.35, /** lamps of the thief's road are there so far ahead; for a light that came again */ ahead: 32, back: 14 } as const;
/** The thief's road has no fixed length: its arena stands at the end of the longest one (seconds) until he is down, then it is `after` units ahead and the hero runs there lightly. */
export const LAST = { longest: 46, /** begun in the arena */ usual: 26, /** seconds from the last strike to the arena */ after: 3, sprint: 1.35, /** the last strike: the lantern flies up at once, he is gone over the wall; so many seconds later its light is free and runs down the street, lamp by lamp */ free: 1.3, sweep: 0.15 } as const;
/** Places in the mini-arena, from its centre: the hero; a recruit by his weapon. */
export const SPOT = { hero: -2, lance: 1.5, hammer: 1.4, bow: 3.2 } as const;
/** Light in the sword after the first and the second stretch. */
export const LIGHT = [0.3, 0.6] as const;

/** The scarab's ball comes towards him, so much faster than the road; the pot, too. */
export const ROLL = 2.2, FLING = 1.2;

/** One demand on the road; `n` = lanterns; `side`: ball and cart also over the place on this side of the middle (mirrored by chance); `rest`: extra breath before it; `twist`: see Thing. */
export interface Beat { kind: Exclude<ThingKind, 'thief'>; n?: number; side?: Place; rest?: number; twist?: boolean; /** lights he has missed, once more */ back?: boolean }
const B: Beat = { kind: 'ball', side: 0 }, BL: Beat = { kind: 'ball', side: -1 }, BR: Beat = { kind: 'ball', side: 1 }, H: Beat = { kind: 'cart', side: 0 }, HL: Beat = { kind: 'cart', side: -1 }, HR: Beat = { kind: 'cart', side: 1 };
const C: Beat = { kind: 'centipede' }, M: Beat = { kind: 'moth' }, L: Beat = { kind: 'ladder' }, S: Beat = { kind: 'loot' }, W: Beat = { kind: 'web' };
const G = (n: number): Beat => ({ kind: 'lantern', n }), late = (b: Beat, rest = 0.35): Beat => ({ ...b, rest }), odd = (b: Beat): Beat => ({ ...b, twist: true });
/** Seconds before its touch at which the next one may first be seen, at most, [keys, body]: never more than two things alive, the second only far away. */
export const PEEK = [1, 0.7] as const;
/** What hangs over the whole street hides what comes behind it: the next one is first seen only when the hero has got past the ladder; when a net that was cut has long been open (0.6 s before its touch), lanterns that were lit have risen. */
export const COVER: Partial<Record<ThingKind, readonly [number, number]>> = { ladder: [0, 0], web: [0.5, 0.25], lantern: [0.5, 0.3] };
export const peek = (before: ThingKind, body: boolean) => (COVER[before] ?? PEEK)[body ? 1 : 0];
/** Never one behind the other: two of a kind, two carts, a creature to jump or duck and a net, a net and a moth (one blob), lanterns and a ladder, a ladder and a centipede (it would be hidden: the ladder comes last). Written by hand: a creature alone, again, with the sword, a small crescendo, its surprise last. Chance picks one of each and the mirror. [keys, body] */
export const STRETCH: readonly [readonly (readonly (readonly Beat[])[])[], readonly (readonly (readonly Beat[])[])[]] = [
  [ // keys
    [[B, late(G(2)), H, BL, G(3), odd(H), G(4)], [B, late(G(2)), H, BR, G(3), B, odd(H), G(4)], [B, late(G(2)), H, G(3), BR, odd(H), G(4)]],
    [[HL, W, C, G(3), M, odd(C), BR, W], [BR, W, C, G(3), M, HL, L], [BL, W, C, G(3), M, HR, W]],
  ],
  [ // body
    [[B, late(G(2)), H, G(3), BL, G(4)], [B, late(G(2)), H, BR, G(4)], [B, late(G(2)), H, G(3), HL, G(4)]],
    [[BR, W, C, M, HL, W], [HL, W, C, G(2), M, G(3)], [BL, W, C, G(3), M, G(2)]],
  ],
];
/** What the thief throws or calls: one list for each of his three hits, never two things at once, so few: a pot; (his lanterns, then) a creature; (lanterns, then) a pot and a creature with its surprise. `EXTRA` when he has got away. At most two jumps and two squats in all. */
export const THROWS: readonly (readonly (readonly Beat[])[])[] = [[[S], [HR], [S, odd(M)]], [[S], [odd(M)], [S, odd(C)]], [[S], [BL], [S, odd(C)]], [[S], [L], [S, odd(H)]]];
/** Before a camera: so many obstacles after a stumble are made easier. */
export const EASE = 3;
export const EXTRA: readonly Beat[] = [B, S, HL, S, BR, S];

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

export type Line = 'recruit' | 'two' | 'thief' | 'armour';
export const SAY_MS = 2200;
/** Each at most once in the whole road. */
export const LINES: Record<Line, Text> = {
  recruit: { ro: 'Stai! … Ăă, care capăt al lăncii e ascuțit?', en: 'Halt! … Er, which end of this is the sharp one?' },
  two: { ro: 'Eu jos, tu sus! … Sau invers?', en: 'I go low, you go high! … Or was it…?' },
  thief: { ro: 'Lumina e a mea! Nu mă prinzi, nu mă prinzi!', en: 'The light is mine! Can’t catch me!' },
  armour: { ro: 'Prin platoșa asta nu trece nimic! … Nu?', en: 'Nothing gets through this armour! … Right?' },
};
