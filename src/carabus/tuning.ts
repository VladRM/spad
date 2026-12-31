/** Every number of the fight with the beetle. Seconds of the fight unless a name ends in Ms (real time); units of the world. */
import type { Ask, Round, Text } from './types.ts';

export const STEP_MS = 1000 / 120;
export const HEARTS = 5, CRACKS = 6;
/** Where he stands: at home; when his horns reach the hero; backed up for a run; with a stone. The doors; he stuck in them; he flat in them; he as a friend. */
export const PLACE = { home: -7.4, sweep: -3.75, open: -3.8, back: -9.4, stone: -7.9, touch: -2.1, gate: -13.2, stuck: -11.15, lie: -12.6, friend: -12.1 } as const;

/** Two tempi: `keys`, and `body` for somebody who moves all of himself in front of a camera. */
const KEYS = {
  /** A touch is judged this long after it: the late picture of a camera / a keyboard. */ graceMs: 40,
  /** A move that began this much after the touch still counts; one let go this much before it, too. */ lateMs: 60, keepMs: 160, jumpKeepMs: 200,
  /** A camera says nothing about the beginning of a squat, of a shield: about this much earlier. */ heldAgoMs: 0, shieldAgoMs: 0,
  /** A shield raised at most so long before the stone throws it back; the first `easy` times. */ reflectMs: 560, easyMs: 850, easy: 1,
  /** A blow asked for a little too early waits this long. */ earlyMs: 700, bufferMs: 260, perfectMs: 280,
  /** From the first sign to the touch: a move never seen / the first after he was hurt / usual, by round. */ first: 1.75, calm: 1.6, warn: [1.5, 1.35, 1.2],
  /** From touch to touch inside a link, by round; more before a run. */ space: [1.6, 1.4, 1.25], run: 0.45,
  /** How long he stays open, the first times. */ open: 2.0, openFirst: 2.7, /** more for every further blow it takes */ more: 0.35,
  /** From the last blow, or from the moment he frees himself, to the next sign; after he was hurt. */ next: [0.75, 0.6, 0.45], free: 0.5, afterHurt: 1.0,
  /** For every retry: longer by so much, up to. */ mercy: 0.18, mercyMax: 0.54,
  /** How long he lies there and takes blows. */ finale: 4.2, /** flight of the stone */ fly: 0.62,
  hint: { times: 1, lead: 1.1, jump: 0.95 },
};
export type Numbers = typeof KEYS;
const BODY: Numbers = {
  graceMs: 240, lateMs: 130, keepMs: 350, jumpKeepMs: 420, heldAgoMs: 140, shieldAgoMs: 250, reflectMs: 900, easyMs: 1250, easy: 2, earlyMs: 1400, bufferMs: 260, perfectMs: 480,
  first: 2.3, calm: 2.1, warn: [2.0, 1.8, 1.65], space: [2.0, 1.8, 1.65], run: 0.3, open: 2.7, openFirst: 3.4, more: 0.6, next: [0.8, 0.65, 0.5], free: 0.6, afterHurt: 1.2, mercy: 0.2, mercyMax: 0.6, finale: 5.4, fly: 0.8, hint: { times: 1, lead: 1.6, jump: 1.35 },
};
export const numbers = (body: boolean): Numbers => (body ? BODY : KEYS);

export const HERO = {
  safeMs: 1200, hurt: 0.5, jump: 1.3, airtime: 0.72, /** a jump begun early hangs in the air a little, so that the horns still pass under it */ hang: 1.3,
  dash: 2.3, dashTime: 0.28, redash: 0.3, /** stays aside at least so long */ aside: 0.55, back: 8, backMax: 11, duckMs: 450, /** a shield counts anew only after it was down so long */ shieldRestMs: 180,
  /** To the gate and back, metres a second. */ run: 15, home: 17, /** distance to his middle from which he strikes */ reach: 2.5, reachGate: 2.75,
} as const;
export const CAMERA_LOST = { badMs: 800, goodMs: 1200, peace: 1.4 } as const;
/** The run and what comes of it: seconds before the touch at which he starts; past the camera; the flight back into the gate; until one may strike; the last flight is longer. */
export const RUN = { go: 0.55, away: 0.4, fly: 0.52, open: 0.22, flyLast: 0.62 } as const;
export const STONE = { /** share of the warning after which it is out of the ground */ pluck: 0.34, back: 0.34, chest: 1.05, size: 0.66 } as const;

/** Timing of the blows; land and len are those of the rig (BURST, RIPOSTES of src/garzi/tuning.ts). */
export const SWING = { plain: { land: 0.09, len: 0.27, stopMs: 65 }, flank: { land: 0.17, len: 0.42, stopMs: 85 }, smash: { land: 0.24, len: 0.5, stopMs: 115 } } as const;
export const FEEL = { hurt: [0.5, 260], hurtStopMs: 110, crash: [0.4, 240], crashStopMs: 70, reflectStopMs: 85, bonkStopMs: 60, last: [0.32, 620], burst: [0.3, 900], end: [0.3, 900], lost: [0.3, 900] } as const;
/**
 * What makes a jump and a squat feel bigger, as in src/manechin/tuning.ts. The slow moment begins only when the move has been judged and the next touch is more than a second away: it can neither spoil a judgement nor bring two moves nearer to each other.
 * jump: pace and ms round the top; share of his height by which the eye rises; shake of the landing. duck: how far the eye sinks; push forward and wider view (degrees) when the horns have passed; streaks of air over his head.
 */
export const MOVES = { jump: { slow: [0.84, 200], rise: 0.3, follow: 11, land: 0.2, dip: 0.07 }, duck: { sink: 0.42, follow: 10, push: 0.24, wider: 1.6, air: 26 } } as const;
export const TIME = { /** he lands on one knee, the beetle jumps out of his skin; a tantrum; what is left of him rattles */ intro: [2.7, 1.25, 1.35], kneel: 0.95, /** misses in a row until the piece falls off by itself */ patience: 2, fall: 0.75, beaten: 1.5, gift: 2.1 } as const;

/** The course, written by hand: what he does, then so many blows; the pieces of PIECES that each of them takes. `final`: the run that ends it. */
export interface Link { asks: Ask[]; off: readonly number[]; final?: boolean }
export const COURSE: Record<Round, readonly Link[]> = {
  0: [{ asks: ['low'], off: [1] }, { asks: ['high'], off: [1, 1] }, { asks: ['charge'], off: [1, 1] }, { asks: ['stone'], off: [1, 1] }],
  1: [{ asks: ['low', 'high'], off: [1, 1] }, { asks: ['stone', 'charge'], off: [1, 1, 3] }],
  2: [{ asks: ['high', 'low'], off: [2] }, { asks: ['charge'], off: [], final: true }],
};

export type Line = 'boo' | 'floor' | 'gate' | 'stone' | 'nose' | 'angry' | 'shorts' | 'last' | 'beaten' | 'friend' | 'hurt' | 'free' | 'again' | 'early';
export const SAY = { everySec: 6, ms: 1900 } as const;
export const LINES: Record<Line, Text> = {
  boo: { ro: 'AAA! Bate și tu la poartă!', en: 'AAAH! Try knocking!' }, floor: { ro: 'Cine a pus podeaua aici?', en: 'Who put a floor here?' }, gate: { ro: 'Poarta a început!', en: 'The gate started it!' }, stone: { ro: 'Prinde pavajul!', en: 'Catch the pavement!' }, nose: { ro: 'Au! Pietroiul meu!', en: 'Ow! My own rock!' },
  angry: { ro: 'Gata! Acum m-am supărat!', en: 'That’s it! Now I’m angry!' }, shorts: { ro: 'Nu te uita! Sunt în chiloți!', en: 'Don’t look! I’m in my shorts!' }, last: { ro: 'Eu NU mă dau bătut! Eu dau cu capul!', en: 'I NEVER give up! I use my head!' }, beaten: { ro: 'Cred… că am deschis poarta.', en: 'I think… I opened the gate.' },
  friend: { ro: 'Ești încăpățânat. Îmi placi!', en: 'You are stubborn. I like you!' }, hurt: { ro: 'Ha! Cap de fier!', en: 'Ha! Iron head!' }, free: { ro: 'Ha! Am scăpat!', en: 'Ha! I’m out!' }, again: { ro: 'Mai vrei? Bine!', en: 'Want more? Fine!' }, early: { ro: 'Ridică scutul când piatra e aproape!', en: 'Raise the shield when the stone is close!' },
};
