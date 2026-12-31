/** Every number of level 1. Seconds of the fight unless a name ends in Ms (real time); units of the world. */
import type { Ask, Junk, Part, Piece, Text } from './types.ts';

export const STEP_MS = 1000 / 120;
/** Middle of the turntable; radius of the turning fist = distance to the hero. */
export const ROBOT_Z = -5.5, REACH = 5.5;
export const HEARTS = 5, CRACKS = 6;

/** Two tempi: `keys`, and `body` for somebody who moves all of himself in front of a camera. */
const KEYS = {
  /** A touch is judged this long after it: the late picture of a camera / a keyboard. */ graceMs: 40,
  /** A move that began this much after the touch still counts; one let go this much before it, too. */ lateMs: 60, keepMs: 160, jumpKeepMs: 200,
  /** A camera says nothing about the beginning of a squat: about this much earlier. */ heldAgoMs: 0,
  /** A blow asked for a little too early waits this long. */ earlyMs: 700, bufferMs: 260, perfectMs: 280,
  /** From the first sign to the touch: a move never seen / seen once / the first after he was hurt / usual, by part. */ first: 2.0, second: 1.6, calm: 1.7, warn: [1.4, 1.25, 1.2],
  /** From touch to touch inside a link, by part (first = when the second move is quite new). */ space: [1.6, 1.35, 1.25],
  /** The next arm begins to show itself this long after the touch of the one before. */ after: 0.12,
  /** From the touch to the jam; how long it stays stuck, the first times. */ jam: 0.3, stuck: 1.6, stuckFirst: 2.6,
  /** From a blow, or from an arm that came free, to the next sign; after he was hurt. */ next: [0.75, 0.6, 0.45], free: 0.4, afterHurt: 0.9,
  /** For every retry: longer by so much, up to. */ mercy: 0.18, mercyMax: 0.54,
  /** The last part: how long he takes blows. */ bare: 4.4,
  hint: { times: 2, lead: 1.25, jump: 1.0 },
};
export type Numbers = typeof KEYS;
const BODY: Numbers = {
  graceMs: 240, lateMs: 130, keepMs: 350, jumpKeepMs: 420, heldAgoMs: 140, earlyMs: 1400, bufferMs: 260, perfectMs: 480,
  first: 2.6, second: 2.2, calm: 2.2, warn: [2.0, 1.75, 1.6], space: [2.0, 1.75, 1.6], after: 0.1, jam: 0.3, stuck: 2.3, stuckFirst: 3.4,
  next: [0.9, 0.75, 0.6], free: 0.6, afterHurt: 1.1, mercy: 0.2, mercyMax: 0.6, bare: 5.6, hint: { times: 2, lead: 1.7, jump: 1.4 },
};
export const numbers = (body: boolean): Numbers => (body ? BODY : KEYS);

export const HERO = {
  safeMs: 1200, hurt: 0.5, jump: 1.3, airtime: 0.72, /** a jump begun early hangs in the air a little, so that the arm still passes under it */ hang: 1.3,
  dash: 2.1, dashTime: 0.28, redash: 0.3, /** stays aside at least so long */ aside: 0.55, back: 8, backMax: 11, duckMs: 450,
} as const;
export const CAMERA_LOST = { badMs: 800, goodMs: 1200, peace: 1.4 } as const;

/** Timing of the blows; land and len are those of the rig (BURST, RIPOSTES of src/garzi/tuning.ts). */
export const SWING = { plain: { land: 0.09, len: 0.27, stopMs: 70 }, flank: { land: 0.17, len: 0.42, stopMs: 90 }, smash: { land: 0.24, len: 0.5, stopMs: 120 } } as const;
export const PISTON = { /** off the middle, so that one side is nearer to safety; both are safe */ x: 0.42, radius: 1.12, down: 0.42, rise: 0.5 } as const;
export const FEEL = { hurt: [0.5, 260], hurtStopMs: 110, arm: [0.35, 420], end: [0.25, 1100], lost: [0.3, 900] } as const;
/**
 * What makes a jump and a squat feel bigger. It comes often, so it is small. The slow moment begins only when the move has been judged and the next touch is more than a second away: it can neither spoil a judgement nor bring two moves nearer to each other.
 * jump: pace and ms round the top; share of his height by which the eye rises; shake of the landing. duck: how far the eye sinks; push forward and wider view (degrees) when the arm has passed; streaks of air over his head.
 */
export const MOVES = { jump: { slow: [0.84, 200], rise: 0.3, follow: 11, land: 0.2, dip: 0.07 }, duck: { sink: 0.42, follow: 10, push: 0.24, wider: 1.6, air: 26 } } as const;
export const TIME = { /** he wakes, stamps, spreads his arms */ intro: [2.3, 1.7, 3.1], /** rolls up to the hero */ roll: 0.9, stop: 1.9, /** misses in a row until a piece falls off by itself */ patience: 3 } as const;

/**
 * The course, written by hand: what comes before he jams, which arm it is, what flies off. The last move of a link is made by that arm.
 * Arms: 0 right low, 1 left low, 2 left high, 3 right high.
 */
export interface Link { asks: Ask[]; arm: number; off: Piece[] }
export const COURSE: Record<Part, Link[]> = {
  0: [{ asks: ['low'], arm: 0, off: ['glove'] }, { asks: ['high'], arm: 2, off: ['glove'] }, { asks: ['low'], arm: 0, off: ['fore'] }, { asks: ['low', 'high'], arm: 0, off: ['upper'] }],
  1: [{ asks: ['piston', 'low'], arm: 2, off: ['fore'] }, { asks: ['high', 'piston', 'high'], arm: 1, off: ['glove'] }, { asks: ['piston', 'low'], arm: 2, off: ['upper'] },
    { asks: ['low', 'piston', 'high'], arm: 1, off: ['fore'] }, { asks: ['piston', 'high', 'low'], arm: 3, off: ['glove'] }],
  2: [{ asks: ['high', 'low', 'high'], arm: 0, off: ['broom'] }, { asks: ['low', 'high', 'low'], arm: 2, off: ['umbrella'] }, { asks: ['high', 'low', 'high'], arm: 1, off: ['pan', 'upper'] }, { asks: ['low', 'high', 'low'], arm: 3, off: ['fore', 'upper'] }],
};
/** What he sticks where at the beginning of the last part: [arm, what, seconds into the intro]. */
export const JUNK: readonly [number, Junk, number][] = [[0, 'broom', 0.9], [2, 'umbrella', 1.4], [1, 'pan', 1.9]];

export type Line = 'hello' | 'stuck' | 'arm' | 'piston' | 'junk' | 'bare' | 'friend' | 'hurt' | 'free' | 'again';
export const SAY = { everySec: 7, ms: 2000 } as const;
export const LINES: Record<Line, Text> = {
  hello: { ro: 'ANTRENAMENT! NIVEL: MAXIM!', en: 'TRAINING! LEVEL: MAXIMUM!' }, stuck: { ro: 'Ăă… s-a înțepenit.', en: 'Uh… it’s stuck.' }, arm: { ro: 'Ăla era brațul meu preferat!', en: 'That was my favourite arm!' },
  piston: { ro: 'Și acum, tavanul!', en: 'And now, the ceiling!' }, junk: { ro: 'Am piese de schimb!', en: 'I have spare parts!' }, bare: { ro: 'Stai… cu ce mă mai bat?', en: 'Wait… what do I fight with?' },
  friend: { ro: 'Bună! Am pierdut ceva?', en: 'Hi! Did I miss anything?' }, hurt: { ro: 'BINE! ÎNCĂ O DATĂ!', en: 'GOOD! ONCE MORE!' }, free: { ro: 'Ha! Merge iar!', en: 'Ha! It works again!' }, again: { ro: 'Mai încet? Bine…', en: 'Slower? All right…' },
};
