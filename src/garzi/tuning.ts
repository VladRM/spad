/** Every number of the fight with the guards. Seconds of the fight unless a name ends in Ms (real time); units, radians. */
import type { Blow, Kind, Riposte, Text } from './types.ts';

export const STEP_MS = 1000 / 120;

export const INPUT = {
  /** A blow is judged this long after it touched: the late picture of a camera / a keyboard. */
  graceMs: 160, graceKeysMs: 30,
  /** A move that began this much after the touch still counts; one let go this much before it, too. */
  lateMs: 60, keepMs: 150, /** a jump begun earlier than one flight */ jumpKeepMs: 150,
  /** A camera says nothing about the beginning of a squat, a shield, a raised sword: about this much earlier. */
  heldAgoMs: 90, shieldAgoMs: 90, raiseAgoMs: 90,
  /** A blow asked for while another one runs waits this long; one asked for in the air, before the danger has passed, this long. */
  bufferMs: 260, earlyMs: 650, /** seconds before the touch from which a blow is kept like that */ early: 0.6,
  /** A blow this late still finds the chance that has just run out. */
  lateBlowMs: 90, goneMs: 450,
  /** A move begun so shortly before the touch is a perfect one. */
  perfectMs: 280,
  badMs: 800, goodMs: 1200, peace: 1.4, gapMs: 400, flickerMs: 130,
} as const;

export const HERO = {
  hearts: 5, safe: 1.2, hurt: 0.45,
  jump: 1.35, airtime: 0.72, dash: 1.8, dashTime: 0.3, /** least time between two steps */ redash: 0.3,
  /** Shortest squat that counts (a tap on a key). */
  duckMs: 450,
  shieldHold: 2.5, shieldLock: 0.8,
  /** Comes back to his place: share per second, top speed. */
  back: 9, backMax: 15, turn: 11, close: 1.75,
} as const;

/** How long before the touch a step may begin; the light arrow turns after him, so there he must be later. */
export const STEP_LEAD: Partial<Record<Blow, number>> & { usual: number } = { usual: 0.72, arrow: 0.42 };
/** Who only steps and steps does not fool a light arrow: the step before must be this long ago. */
export const STEP_FRESH_MS = 900;
export const PERFECT_MS = INPUT.perfectMs;

export const KIND: Record<Kind, { ring: number; speed: number }> = { lance: { ring: 3.5, speed: 4.5 }, hammer: { ring: 3.3, speed: 3.6 }, bow: { ring: 7.2, speed: 4 } };
/** warn: his own share of the usual warning (fast lance, heavy hammer); fly: from the end of the warning to the touch (ring on the floor, arrow in the air). */
export const BLOW: Record<Blow, { by: Kind; warn: number; fly: number; strike: number; weight: number }> = {
  low: { by: 'lance', warn: 1, fly: 0.06, strike: 0.14, weight: 1 }, high: { by: 'lance', warn: 1, fly: 0.06, strike: 0.14, weight: 1 }, thrust: { by: 'lance', warn: 0.92, fly: 0.05, strike: 0.12, weight: 0.9 },
  slam: { by: 'hammer', warn: 1.12, fly: 0.05, strike: 0.12, weight: 1 }, quake: { by: 'hammer', warn: 0.95, fly: 0.3, strike: 0.3, weight: 0.9 }, spin: { by: 'hammer', warn: 1.05, fly: 0.06, strike: 0.16, weight: 0.9 },
  arrow: { by: 'bow', warn: 0.75, fly: 0.4, strike: 0.4, weight: 1.2 }, heavy: { by: 'bow', warn: 0.85, fly: 0.45, strike: 0.45, weight: 1 },
};

export const TEMPO = {
  /** Warning of a blow never seen / seen once / after he was hurt. */
  first: 1.5, second: 1.3, calm: 1.8,
  /** Usual warning in a dialogue: at the beginning / late in a round. Never less than `least` from the first sign to the touch. */
  dialogue: [1.15, 0.92], least: 0.8,
  /** Rush: its first warning; spacing of the touches: first, less by `faster` each time, down to `tight` (`tightBow`: he draws while the last arrow flies). */
  rush: 1.15, space: [1.15, 1.05], faster: 0.09, tight: 0.92, tightBow: 0.82, /** two guards: warnings overlap up to this long, no two answers closer than */ overlap: 1.25, tightTwo: 0.95,
  /** Series until a round is at full speed. */
  warm: 3,
  /** For every retry of a round: longer warnings, up to `mercyMax`; and he is struck harder, by this share, up to three times. */
  mercy: 0.15, mercyMax: 0.45, softer: 0.2,
  chance: 1.15, /** until he has made three links */ chanceFirst: 1.5,
  /** From the landing of a riposte to the next warning: the same guard / the other one. */
  again: 0.28, other: 0.08, /** at least this much between two series */ series: 0,
  afterHurt: 0.8, open: 2.2, openHurt: 1.7, breath: 0.18, stun: 2.1, friend: 2.1, afterOpen: 0.4,
  /** The first time the special is ready the guard stares at the sword this long. */
  stare: 1.8,
  enter: 1.05, beaten: 0.7, next: 0.5, won: 1.4,
} as const;
/** Lengths of the series: dialogue min, max; rush min, max for each round. */
export const LENGTH = [[3, 3, 3, 4], [3, 4, 3, 4], [3, 4, 3, 5], [3, 4, 4, 5]] as const;

/** land: when it hits; len: free again; push: throws him back; power: for the picture. */
export const RIPOSTES: Record<Riposte, { land: number; len: number; reach: number; push: number; power: number; stopMs: number }> = {
  smash: { land: 0.24, len: 0.5, reach: 1.5, push: 1.3, power: 1, stopMs: 90 }, legs: { land: 0.2, len: 0.46, reach: 1.2, push: 0.6, power: 0.8, stopMs: 70 },
  flank: { land: 0.17, len: 0.42, reach: 1.6, push: 1, power: 0.85, stopMs: 75 }, return: { land: 0.14, len: 0.36, reach: 2.3, push: 1.5, power: 0.8, stopMs: 80 },
};
export const BURST = { land: 0.09, len: 0.27, stopMs: 35, push: 0.12, power: 0.35, /** the last one */ most: 6, late: 0.42, lastPush: 1.9, lastPower: 0.95, lastStopMs: 90 } as const;
/** One quick cut after an answer inside a rush. */
export const NICK = { reach: 2, time: 0.55, land: 0.09, len: 0.26, stopMs: 40, power: 0.45 } as const;
export const SPECIAL = { links: 3, holdMs: 300, safeMs: 2000, showMs: 140, pace: 0.55, slowMs: 1500, land: 0.24, len: 0.6, stopMs: 130, push: 1.2 } as const;
/** Points; what a guard has in each round. A chain makes ripostes stronger, by `chain` for each link up to `chainMax`. */
export const DAMAGE = { riposte: 7, nick: 3, burst: 2, last: 4, friend: 9, perfect: 1.15, chain: 0.03, chainMax: 0.3 } as const;
export const POINTS = [106, 128, 136, 98] as const;

export const FEEL = { perfect: [0.4, 320], hurt: [0.5, 260], hurtStopMs: 110, beaten: [0.25, 550], friend: [0.35, 420], friendStopMs: 120, down: [0.3, 900], /** while it is not yet clear whether he was hit */ doubt: 0.35 } as const;
export const HINT = { times: 2, lead: 0.95, /** a jump cannot be held, so its word may come later */ jump: 0.95, links: 3, /** the special only when nothing comes for so long */ special: 0.9 } as const;
/** Two at once: the comrade stands so far aside / nearer; share of the blows that need a step. */
export const TWO = { aside: 3, near: -0.3, step: 0.55 } as const;

/**
 * THE SECOND TEMPO: the player moves his whole body in front of a camera (Guards option `body`). Only what differs from the keys.
 * A child understands in 450-700 ms (later 350), moves for 300-450, the camera needs 110-350, and then he must find his balance again.
 */
export const BODY = {
  INPUT: { graceMs: 240, lateMs: 130, keepMs: 350, jumpKeepMs: 420, heldAgoMs: 140, shieldAgoMs: 250, raiseAgoMs: 250, earlyMs: 1500, early: 1.4, lateBlowMs: 250, goneMs: 700, perfectMs: 480 },
  HERO: { shieldHold: 4.5 },
  TEMPO: {
    first: 2.4, second: 2, calm: 2.1, dialogue: [1.8, 1.6], least: 1.4,
    rush: 1.9, space: [1.8, 1.65], faster: 0.1, tight: 1.5, tightBow: 1.5, overlap: 1.5, tightTwo: 1.55,
    chance: 1.8, chanceFirst: 2.4, again: 0.4, other: 0.3, series: 0.8, afterHurt: 1, open: 3.2, openHurt: 2.8, breath: 0.3, stun: 3, friend: 3, afterOpen: 0.8, stare: 2.8, enter: 1.3, mercy: 0.2, mercyMax: 0.8, softer: 0.5,
  },
  HINT: { times: 3, lead: 1.6, jump: 1.35, special: 1.5 },
  STEP_LEAD: { usual: 1.3, arrow: 0.9 },
  NICK: { time: 1 },
  LENGTH: [[3, 3, 3, 3], [3, 4, 3, 3], [3, 4, 3, 3], [3, 4, 3, 3]],
  POINTS: [86, 98, 108, 76],
} as const;
/** Legs get tired: no second jump (or squat) before so many other blows; share of the jumps and squats. */
export const LEGS = { apart: 2, share: 0.9 } as const;
/** The body tempo follows the player: `hurts` within so many seconds = everything longer for a while; a clean run = a little shorter, blow by blow. */
export const FLOW = { hurts: 2, within: 14, slower: 1.3, lasts: 20, /** the last seconds of it fade */ fade: 6, clean: 7, faster: 0.02, limit: 0.88 } as const;

type Wide<T> = T extends number ? number : { readonly [K in keyof T]: Wide<T[K]> };
const KEYS_ = { INPUT, HERO, TEMPO, HINT, STEP_LEAD: STEP_LEAD as { usual: number; arrow: number } & typeof STEP_LEAD, NICK, LENGTH, POINTS };
export type Numbers = Wide<typeof KEYS_>;
/** All the numbers of a tempo; Guards takes them from here and nowhere else. */
export function numbers(body: boolean): Numbers {
  if (!body) return KEYS_;
  const all: Record<string, unknown> = { ...KEYS_, LENGTH: BODY.LENGTH, POINTS: BODY.POINTS }; for (const k of ['INPUT', 'HERO', 'TEMPO', 'HINT', 'STEP_LEAD', 'NICK'] as const) all[k] = { ...KEYS_[k], ...BODY[k] };
  return all as Numbers;
}

export type Line = 'lance' | 'hammer' | 'bow' | 'two' | 'stuck' | 'smash' | 'legs' | 'return' | 'ready' | 'special' | 'friend' | 'friend2' | 'friend3' | 'open' | 'hurt' | 'beaten' | 'last';
export const SAY = { everySec: 8, ms: 2000 } as const;
export const LINES: Record<Line, Text> = {
  lance: { ro: 'Stai! Parola? … Nici eu n-o știu.', en: 'Halt! Password? … I forgot it, too.' }, hammer: { ro: 'Eu bat cuie. Tu ești cuiul!', en: 'I hammer nails. You are the nail!' },
  bow: { ro: 'De aici nu mă ajungi! Sper…', en: 'You can’t reach me here! I hope…' }, two: { ro: 'Doi contra unu! Am numărat eu!', en: 'Two against one! I counted!' },
  stuck: { ro: 'Of! Iar s-a înțepenit!', en: 'Oh no! Stuck again!' }, smash: { ro: 'Au! Plouă cu cavaleri!', en: 'Ow! It’s raining knights!' }, legs: { ro: 'Nu la genunchi! Sunt gâdilicios!', en: 'Not the knees! I’m ticklish!' },
  return: { ro: 'Hei! Aia era săgeata mea!', en: 'Hey! That was my arrow!' }, ready: { ro: 'De ce… strălucește sabia aia?', en: 'Why is that sword… glowing?' }, special: { ro: 'Mamă, ce lumină!', en: 'Mummy, what a light!' },
  friend: { ro: 'Au! Eu sunt cu tine, măi!', en: 'Ow! I’m on your side!' }, friend2: { ro: 'Scuze! Credeam că e el!', en: 'Sorry! I thought it was him!' }, friend3: { ro: 'Iar eu?! Te spun șefului!', en: 'Me again?! I’m telling the boss!' },
  open: { ro: 'Pfff… pauză… un minut!', en: 'Phew… break… one minute!' }, hurt: { ro: 'Ha! Ăsta a fost unul bun!', en: 'Ha! That was a good one!' }, beaten: { ro: 'Gata! Mă duc la mama!', en: 'That’s it! I’m going home!' }, last: { ro: 'Treci! Dar nu-i spune Scorpionului!', en: 'Pass! But don’t tell the Scorpion!' },
};
