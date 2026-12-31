/** The numbers that rules and picture share. Seconds unless a name ends in Ms; world units. The rules keep their own further down. */
export const LANE = 1.8, COAL_R = 0.95, SUN_R = 0.42;
/** Where the blade meets things, from the hero's feet; where the coal and the wave start. */
export const PLACE = { strike: { y: 1.3, z: -1 }, coal: { y: 0.95, z: -11 }, wave: { z: -8 }, sun: { y: 3.4, z: -14 } } as const;
/** Plates in the order they come off: act 0 four, act 1 four (the last blow there is the sun), act 2 three thrown fires. */
export const PLATES = ['shoulderR', 'shoulderL', 'brow', 'chestLow', 'wingR', 'wingL', 'back', 'sun', 'fire1', 'fire2', 'fire3'] as const;
export const NEED = [4, 4, 3] as const;
export const ARRIVE = [3.2, 3.6, 3.4] as const, FALL = 2.6, ADVANCE = 1.6;
export const BREATH = { burn: 1.1 } as const;
/** From the blow to the touch on the plate: the hero leaps there, and back. */
export const LEAP = { out: 0.2, stay: 0.22, back: 0.4 } as const;
export const GREAT = { lift: 1.4, launch: 1.2 } as const;
export const WON_MS = 6000, LOST_MS = 1700;

// ───────────────────────── below: only for the rules (sim.ts)
export const STEP_MS = 1000 / 120;
export const HERO = { hearts: 5, safe: 1.4, hurt: 0.5, jump: 1.35, airtime: 0.72, dash: 0.3, duckMs: 450, shieldHold: 5 } as const;
/** What a player gets, for the keys and for a whole body before the camera. */
export const KEYS = {
  /** A blow counts for a claw or the sun if it begins so much before the touch .. so much after it; perfect: this near to it. */
  strike: { early: 0.45, late: 0.14, perfect: 0.09 },
  /** What is still missing so long after the touch is decided (late pictures); a move begun so late, or let go so early, still counts. */
  graceMs: 60, clawMs: 180, lateMs: 60, keepMs: 160,
  /** His body tells it: the first time (and after a wound by it), usually, once it is well known. The way itself (`way`) comes on top. */
  warn: [1.9, 1.45, 1.1],
  way: { claw: 0.34, coal: 1.0, wave: 0.85, tail: 0.34, breath: 0.26, sun: 1.5 },
  /** From one attack that is over to the next warning; a rest before every exchange. */
  gap: 0.45, calm: 1.9,
  /** The plate stands open; a blow that comes a little too early for it waits so long. */
  open: 1.4, bufferMs: 300,
  /** How long before the touch the small word appears, at most. */
  hint: 1.0,
};
export const BODY: typeof KEYS = {
  strike: { early: 0.7, late: 0.18, perfect: 0.12 }, graceMs: 230, clawMs: 330, lateMs: 130, keepMs: 380,
  warn: [2.2, 1.75, 1.3], way: { claw: 0.36, coal: 1.3, wave: 1.1, tail: 0.36, breath: 0.3, sun: 1.8 },
  gap: 0.6, calm: 1.8, open: 2.2, bufferMs: 450, hint: 1.5,
};
/** Stays that are the same for everybody. `thrown`: parried or overreached, until the plate is open; `hurt`: from the blow on the plate; `laugh`: he has hit, `peace`: and the rest after it; `closed`: the chance has passed; `launch` see GREAT. `sunBack`: the struck sun flies home; `circle`: a missed one flies round and back; `retry`: before the first exchange of a new try. */
export const STAGE = { thrown: 0.55, hurt: 1.5, laugh: 2.5, peace: 2.5, closed: 1.0, sunBack: 0.6, circle: 1.7, retry: 1.6 } as const;
/** Share of the burn after which the shield has caught enough. */
export const CATCH = 0.7;
/** The hero's leap: how far forward and how high he is when he meets the plate; a fire is thrown from where he stands. */
export const REACH = { z: -4.2, y: 0.9, throwZ: -0.6 } as const;
/** Side on the screen of every plate of PLATES (R = right on the screen); 0 = in the middle: the side he was thrown to. */
export const PLATE_SIDE: readonly (-1 | 0 | 1)[] = [1, -1, 0, 0, 1, -1, 0, 0, 0, 0, 0];
/**
 * The exchanges of each act in turn; afterwards the last two again and again, with other attacks (VARY) in them, never the same series twice running. What is new comes alone the first time.
 * The loose sun is not in the list: it comes when only the last blow of act 1 is missing. In act 2 the breath is always the last.
 * RHYTHM. Act 0: heavy and clear, he alternates. Act 1: on the way, coal and wave quick after each other, the claw as a surprise. Act 2: tail or wave, he draws his breath, then the big fire.
 */
export type Move = 'claw' | 'coal' | 'wave' | 'tail' | 'breath';
export const PLAN: readonly (readonly (readonly Move[])[])[] = [
  [['claw'], ['coal'], ['tail'], ['claw', 'coal', 'claw', 'tail'], ['coal', 'claw', 'tail'], ['claw', 'tail', 'coal']],
  [['wave'], ['coal', 'wave', 'coal', 'wave'], ['wave', 'coal', 'claw', 'coal'], ['coal', 'wave', 'claw'], ['claw', 'wave', 'coal']],
  [['breath'], ['tail', 'wave', 'breath'], ['wave', 'tail', 'wave', 'breath'], ['wave', 'breath'], ['tail', 'wave', 'breath']],
];
/** The gap inside a series, per act, times `gap`; seconds more before a breath that follows something. */
export const RHYTHM = { gap: [1, 0.6, 1], breath: 0.8 } as const;
export const VARY = { chance: 0.4, pool: [['claw', 'coal', 'tail'], ['coal', 'wave', 'claw'], ['tail', 'wave']] as readonly (readonly Move[])[] } as const;
/** Helps whoever finds it hard: after every wound or missed chance times are longer by `more`, up to `most`; every blow that lands takes `less` back. */
export const MERCY = { more: 0.09, most: 0.36, less: 0.05 } as const;
export const HELP = { /** the raised sword sinks so slowly that nothing is lost */ sink: 0.12, /** then help comes: a short raise is enough / any blow / by itself */ at: [7, 11, 18] } as const;
/** [pace, ms] of slow motion; ms of hit-stop. */
export const FEEL = { parry: [0.5, 200], parryStopMs: 55, perfect: [0.35, 380], perfectStopMs: 90, counter: [0.4, 320], counterStopMs: 100, core: [0.25, 700], coreStopMs: 150, hurt: [0.5, 260], hurtStopMs: 100, launch: [0.25, 900] } as const;
/** A word is shown until he has done it right so often, and again after a mistake. */
export const HINT_TIMES = 2;
/** ms: held moves of a body began so long before they are seen; sword out of sight / back again; time jumps longer than `gap` do not count; s without wounds after a pause; an evasion begun so near to the touch is perfect. */
export const INPUT = { duckAgoMs: 140, shieldAgoMs: 250, badMs: 800, goodMs: 1200, gapMs: 400, peace: 1.4, perfectMs: 280 } as const;
/** He talks seldom: at most every so many seconds. */
export const SAY = { every: 14, ms: 2200 } as const;
export const LINES = {
  act0: { ro: 'Un musafir? În sfârșit!', en: 'A visitor? At last!' },
  act1: { ro: 'Aici, sus, eu sunt regele!', en: 'Up here, I am king!' },
  act2: { ro: 'Acum îți arăt focul meu!', en: 'Now see my fire!' },
  parry: { ro: 'Hei! Gheara mea!', en: 'Hey! My claw!' },
  plate: { ro: 'Au! Era placa mea preferată!', en: 'Ow! My favourite plate!' },
  hurt: { ro: 'Ha! Nu te da bătut!', en: "Ha! Don't give up!" },
  closed: { ro: 'Prea târziu! Mai încearcă!', en: 'Too late! Try again!' },
  sun: { ro: 'Vai, mi-a scăpat un soare!', en: 'Oops, a sun got loose!' },
  lost: { ro: 'Pleci deja? Mai stai!', en: 'Leaving already? Stay!' },
  great: { ro: 'Sunt obosit. Mă ajuți?', en: 'I am tired. Help me?' },
  friend: { ro: 'Mai vii și mâine?', en: 'Will you come tomorrow?' },
} as const;
