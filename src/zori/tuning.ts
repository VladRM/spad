/** Every number of the fight of level 5. Seconds of the fight unless a name ends in Ms (real time); units of the world. */
import type { Ask, Part, Plate, Text } from './types.ts';

export const STEP_MS = 1000 / 120;
export const HEARTS = 5;

/** Two tempi: `keys`, and `body` for somebody who moves all of himself in front of a camera. */
const KEYS = {
  /** A touch is judged this long after it: the late picture of a camera / a keyboard. */ graceMs: 40,
  /** A move that began this much after the touch still counts; one let go this much before it, too. */ lateMs: 80, keepMs: 200, jumpKeepMs: 220,
  /** A camera says nothing about the beginning of a squat or of a shield: about this much earlier. */ heldAgoMs: 0,
  /** The blow may begin so much before the move ... and be seen so much after it: airtime (or getting up) and half a second. */ beforeMs: 350, jumpMs: 1250, riseMs: 550, longestMs: 1300,
  /** A shield raised at most this long before the ball sends it back. */ parryMs: 620, perfectMs: 420, bufferMs: 260,
  /** From the first sign to the touch: a pass never seen / seen once / the first after he was hurt / usual, by part. */ first: 2.9, second: 2.4, calm: 2.3, warn: [2.2, 1.9, 1.8],
  /** From touch to touch, by part; into and out of a shield; there and back again. */ space: [4.2, 3.9, 4.2], shield: 3.4, back: 3.0,
  /** After he was hurt; dizzy he comes so much later. */ afterHurt: 1.0, dizzy: 0.7,
  /** For every retry: longer by so much, up to. */ mercy: 0.2, mercyMax: 0.6,
  hint: { times: 2, lead: 1.35 },
};
export type Numbers = typeof KEYS;
const BODY: Numbers = {
  graceMs: 260, lateMs: 150, keepMs: 380, jumpKeepMs: 440, heldAgoMs: 140, beforeMs: 600, jumpMs: 1450, riseMs: 800, longestMs: 1700, parryMs: 950, perfectMs: 620, bufferMs: 260,
  first: 3.4, second: 2.9, calm: 2.8, warn: [2.6, 2.3, 2.2], space: [5.1, 4.7, 5.0], shield: 3.9, back: 3.5, afterHurt: 1.2, dizzy: 0.8, mercy: 0.2, mercyMax: 0.6, hint: { times: 2, lead: 1.8 },
};
export const numbers = (body: boolean): Numbers => (body ? BODY : KEYS);

export const HERO = { safeMs: 1300, hurt: 0.55, jump: 1.5, airtime: 0.74, /** a jump begun early hangs in the air a little, so that he still passes under it */ hang: 1.35, duckMs: 450, slash: 0.3 } as const;
export const CAMERA_LOST = { badMs: 800, goodMs: 1200, peace: 1.6 } as const;
/**
 * The moment of a pass. pace: how slow everything is while he has not struck yet, and right after; land: from the blow to the crack, real ms; stop: hit-stop; then a slow breath; len: the whole figure in the picture, until he is on his feet again.
 */
export const RIDE = { pace: 0.2, landMs: 90, stopMs: 120, after: [0.4, 330], len: { jump: 1.2, duck: 1.0 } } as const;
export const FEEL = { hurt: [0.5, 260], hurtStopMs: 110, lost: [0.3, 900], free: [0.22, 1500], returned: [0.45, 260] } as const;
/** What makes a jump and a squat feel bigger; a combo more (`ride`). Eye: share of his height; sink; push forward; degrees wider. */
export const MOVES = { jump: { rise: 0.3, follow: 11, land: 0.2, dip: 0.07 }, duck: { sink: 0.42, follow: 10, push: 0.24, wider: 1.6, air: 26 }, /* near, eye, look: how far behind him, how high from his feet, and where it looks while he hangs in the air */ ride: { near: 3.75, eye: 0, look: 3.6, wider: 9, roll: 0.05 } } as const;
export const TIME = { /** he roars and spreads his wings / dives into the clouds and comes up angry / the hero lands on him */ intro: [3.0, 2.2, 3.4], /** share of the ball's warning in which it flies */ fly: 1.15, jet: 1.1, /** the last chain, until it breaks by itself */ last: 7, sun: 3.4, /** passes in a row without a blow until the plate falls by itself */ patience: 2, speed: 5, /** the same combo at most so often in a minute, whatever comes back */ often: 6 } as const;

/** The course, written by hand. `back`: he turns on the spot and is there again. The last pass of part 1 carries the hero onto his back. */
export interface Step { ask: Ask; off?: Plate; back?: boolean }
export const COURSE: Record<Part, readonly Step[]> = {
  0: [{ ask: 'skim', off: 'horn' }, { ask: 'over', off: 'greaves' }, { ask: 'skim', off: 'left' }, { ask: 'over', off: 'cuffs', back: true }],
  1: [{ ask: 'ball' }, { ask: 'skim', off: 'right' }, { ask: 'over', off: 'breast', back: true }, { ask: 'jet' }, { ask: 'skim', off: 'crest' }, { ask: 'ball' }, { ask: 'over', off: 'belt' }, { ask: 'skim', off: 'spine', back: true }],
  2: [{ ask: 'up' }, { ask: 'down' }, { ask: 'up' }, { ask: 'ball' }, { ask: 'down' }, { ask: 'up' }, { ask: 'down' }],
};
export const PLATES: readonly Plate[] = ['horn', 'greaves', 'left', 'cuffs', 'right', 'breast', 'crest', 'belt', 'spine'];
export const CHAINS = 6;

export type Line = 'hello' | 'horn' | 'hunt' | 'miss' | 'dizzy' | 'board' | 'thief' | 'last' | 'friend' | 'hurt' | 'again';
export const SAY = { everySec: 7, ms: 2100 } as const;
export const LINES: Record<Line, Text> = {
  hello: { ro: 'Soarele e AL MEU! Ține și de cald!', en: 'The sun is MINE! It keeps me warm!' }, horn: { ro: 'Hei! Era lustruit!', en: 'Hey! I just polished that!' }, hunt: { ro: 'Bine. Acum cu FOC!', en: 'Fine. Now with FIRE!' },
  miss: { ro: 'Ha! Nici nu m-ai atins!', en: 'Ha! You never touched me!' }, dizzy: { ro: 'Au! E… fierbinte!', en: 'Ow! That is… hot!' }, board: { ro: 'Cine e pe spatele meu?!', en: 'Who is on my back?!' }, thief: { ro: 'Mă gâdilă lanțurile…', en: 'Those chains tickle…' },
  last: { ro: 'Trage tu! Eu nu ajung!', en: 'You pull it! I cannot reach!' }, friend: { ro: 'Ce bine e! Te duc acasă?', en: 'That feels good! Shall I fly you home?' }, hurt: { ro: 'Prăjit pe o parte!', en: 'Toasted on one side!' }, again: { ro: 'Încă o tură? Mai încet…', en: 'Another round? Slower…' },
};
