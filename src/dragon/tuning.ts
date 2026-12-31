/** Every number of the ball game with the dragon. Seconds unless a name ends in Ms; world units. */
export const STEP_MS = 1000 / 120;
/** The dragon hovers at `dragon`; suns leave from and return to `mouth` / `chest`; `strike` = where the blade meets a sun, from the hero's feet. */
export const PLACE = { dragon: { x: 0, y: 0, z: -9 }, mouth: { x: 0, y: 4.1, z: -6.6 }, chest: { x: 0, y: 2.9, z: -7 }, strike: { y: 1.3, z: -1 }, /** hero's z while he strikes at the open dragon */ near: -4.9 } as const;
export const LANE = 1.8, SUN_R = 0.42, COAL_R = 0.95;
export const HERO = { hearts: 5, safe: 1.4, hurt: 0.5, jump: 1.35, airtime: 0.72, dash: 0.3, back: 9, backMax: 15, duckMs: 450, shieldHold: 5, run: 0.35 } as const;
/** What a player gets, for the keys and for a whole body before the camera. */
export const KEYS = {
  /** A blow counts for a sun if it begins so much before the touch .. so much after it; perfect: this near to it; it lets one stolen sun go free. */
  strike: { early: 0.42, late: 0.14, perfect: 0.06 },
  /** A danger is judged so long after the touch (late picture); a move begun so late, or let go so early, still counts. */
  graceMs: 40, lateMs: 60, keepMs: 160,
  /** The dragon shows a sun before its first flight; flight to the hero, slowest and quickest; flight back. */
  serve: 0.9, fly: [1.45, 1.0], out: 0.75,
  /** From a blow to the touch of a danger thrown during the rally; from there to the touch of the lobbed sun; between twins. */
  toDanger: 1.75, toSun: 1.0, twin: 0.62,
  /** Warning + way of a danger outside a rally: first time seen, usual, quickest. */
  warn: [2.2, 1.7, 1.4], between: 1.05, breath: 0.7, laugh: 1.0, open: 2.6, hint: 1.0,
  /** From a wound to the next touch of anything, at least. */
  afterHurt: 1.5,
};
export const BODY: typeof KEYS = {
  strike: { early: 0.62, late: 0.26, perfect: 0.06 }, graceMs: 230, lateMs: 130, keepMs: 380,
  serve: 1.0, fly: [1.8, 1.5], out: 0.85, toDanger: 2.4, toSun: 1.6, twin: 1.15,
  warn: [2.6, 2.3, 2.0], between: 1.65, breath: 0.6, laugh: 0.8, open: 3.8, hint: 1.5, afterHurt: 2.1,
};
/** Share of the warning + way that is the way itself (it moves). */
export const WAY: Record<'coal' | 'wave' | 'tail' | 'fire', number> = { coal: 0.55, wave: 0.42, tail: 0.24, fire: 0.18 };
export const FIRE = { burn: 0.85 } as const;
export const OPEN = { most: 6, landMs: 90, every: 0.24, stopMs: 40, lastStopMs: 90 } as const;
/** Suns set free by a won rally itself; needed in each phase; what a lost phase keeps of them. */
export const SUNS = { rally: 2, need: [22, 26, 30], keep: 0.75 } as const;
/**
 * The rallies of each phase in turn, the last one again and again. A beat = what he must do between two blows: '' only the ball, a danger with a high ball over it, 'twin' two suns close together.
 * `before`: dangers one after another before the serve.
 */
export type Beat = '' | 'coal' | 'wave' | 'tail' | 'fire' | 'twin';
export interface Rally { before: ('coal' | 'wave' | 'tail' | 'fire')[]; beats: Beat[] }
export const PLAN: readonly (readonly Rally[])[] = [
  [{ before: [], beats: [''] }, { before: ['coal'], beats: ['', ''] }, { before: ['wave'], beats: ['', '', 'coal'] }, { before: ['coal', 'wave'], beats: ['', 'coal', ''] }],
  [{ before: ['tail'], beats: ['', 'coal', ''] }, { before: ['fire'], beats: ['', 'wave', '', 'tail'] }, { before: ['wave', 'tail'], beats: ['', '', 'coal', 'tail'] }, { before: ['tail', 'coal'], beats: ['', 'tail', '', 'wave'] }],
  [{ before: ['coal'], beats: ['twin', ''] }, { before: ['fire'], beats: ['', 'coal', 'twin', 'wave', ''] }, { before: ['tail', 'wave'], beats: ['', '', 'tail', '', 'coal'] }, { before: ['coal', 'fire'], beats: ['', 'twin', 'coal', '', 'tail', ''] }],
];
/** Helps whoever finds it hard: after every miss or wound times are longer by `more`, up to `most`; every won rally takes `less` back. */
export const MERCY = { more: 0.07, most: 0.28, less: 0.05 } as const;
export const GREAT = { /** seconds of a raised sword until it is up */ lift: 1.4, /** it sinks so slowly that nothing is lost */ sink: 0.12, /** then help comes: a short raise is enough / any blow / by itself */ help: [7, 11, 18] } as const;
export const FEEL = { perfect: [0.45, 260], last: [0.3, 420], struckStopMs: 110, /** every return */ returnStopMs: 35, hurt: [0.5, 260], hurtStopMs: 100, launch: [0.25, 900] } as const;
export const HINT_TIMES = 2;
export const WON_MS = 5200, LOST_MS = 1700;
/** Flights and stays that are the same for everybody. `final`: last blow to the chest; `struck`: from there until he is open. */
export const STAGE = { enter: 1.4, final: 0.42, struck: 0.5, past: 1.5, launch: 1.2 } as const;
/** Height of the arcs above the straight way; the lobbed one peaks around y 7: it stays in the picture. */
export const ARC = { fly: 0.8, lob: 4.4, out: 1.1 } as const;
/** ms: held moves of a body began so long before they are seen; sword out of sight / back again; time jumps longer than `gap` do not count; s without wounds after a pause; a blow too early for the opening waits; an evasion begun so near to the touch is perfect. */
export const INPUT = { duckAgoMs: 140, shieldAgoMs: 250, badMs: 800, goodMs: 1200, gapMs: 400, peace: 1.4, bufferMs: 300, perfectMs: 280 } as const;
/** The dragon talks seldom: at most every so many seconds. */
export const SAY = { every: 13, ms: 2200 } as const;
export const LINES = {
  start: { ro: 'Vrei să te joci cu mine?', en: 'Will you play with me?' },
  tail: { ro: 'Acum și cu coada! Atenție!', en: 'Now with my tail! Careful!' },
  twin: { ro: 'Doi sori deodată! Poți?', en: 'Two suns at once! Ready?' },
  miss: { ro: 'Hi-hi! Mai încearcă o dată!', en: 'Hee hee! Try once more!' },
  struck: { ro: 'Uf! Bună lovitură!', en: 'Oof! Nice shot!' },
  dizzy: { ro: 'Văd stele! Și sori!', en: 'I see stars! And suns!' },
  perfect: { ro: 'Uau! Iar, te rog!', en: 'Wow! Again, please!' },
  hurt: { ro: 'Vai! Ești bine?', en: 'Oh dear! Are you okay?' },
  lost: { ro: 'Nu pleca! Mai jucăm?', en: "Don't go! Play again?" },
  great: { ro: 'E prea mare. Mă ajuți?', en: "It's too big. Help me?" },
  friend: { ro: 'Mai jucăm și mâine?', en: 'Can we play again tomorrow?' },
} as const;
