/** Every number of the water slide that one may want to turn. Seconds of the game, unless the name says Ms. */
import type { Blow, Part, Text } from './types.ts';

export const STEP_MS = 1000 / 120;
export interface Tempo {
  /** First sign to the touch; the share of it he winds up; between two touches of a pair; between the end of one thing and the first sign of the next. */
  lead: Record<Blow, number>; wind: number; pair: number; rest: number;
  /** ms a shield may be older than the touch and still throw the pearl back; for the first `first` pearls. */ reflectMs: number; easyMs: number; first: number;
  /** ms after the touch until which a move still counts; ms the rules wait for a late sample; ms by which a held move is known too late. */ lateMs: number; graceMs: number; heldAgoMs: number; shieldAgoMs: number;
  /** s before the touch at which the word appears. */ word: Record<Blow, number>; /** words per blow until it is known; the claw, the hardest one to read, always has its word */ words: number;
  /** He lies before the hero so long at most. */ chance: number; /** least time between two shields */ shields: number;
}
export const KEYS: Tempo = { lead: { wave: 1.9, claw: 1.75, log: 1.85, pearl: 2.0 }, wind: 0.46, pair: 1.15, rest: 0.45, reflectMs: 560, easyMs: 850, first: 2, lateMs: 80, graceMs: 90, heldAgoMs: 0, shieldAgoMs: 0, word: { wave: 0.8, claw: 0.85, log: 0.9, pearl: 0.8 }, words: 2, chance: 3.2, shields: 1.9 };
export const BODY: Tempo = { lead: { wave: 2.35, claw: 2.2, log: 2.3, pearl: 2.45 }, wind: 0.46, pair: 1.8, rest: 0.5, reflectMs: 900, easyMs: 1250, first: 3, lateMs: 150, graceMs: 260, heldAgoMs: 140, shieldAgoMs: 250, word: { wave: 1.2, claw: 1.35, log: 1.35, pearl: 1.2 }, words: 2, chance: 4.4, shields: 2.4 };
/** After a lost game: everything a little slower, the window a little wider. */
export const MERCY = 1.14;

export const HERO = { jump: 1.35, airtime: 0.72, /** covers a wave from this long before it */ clears: 0.66, step: 1.75, stepIn: 0.16, stepHold: 0.62, stepOut: 0.3, slashLand: 0.09, slashLen: 0.27, every: 0.24, hurt: 0.55, safe: 1.3, /** a shield counts anew only after it was down so long, ms */ rest: 180 };
/** Where he is: away, reaching with the claw, stunned before the hero (his feet; the shell comes much nearer), in the basin. */
export const CRAB = { far: 8.4, reach: 5.6, near: 4.1, pool: 8.2, laugh: 1.0, back: 0.7, come: 0.45, dizzy: 0.35 };
export const PEARL = { back: 0.42, chest: 1.05, /** height of the arc */ arc: 1.5, size: 0.46 };
export const SPEED: Record<Part, number> = { 0: 14, 1: 17, 2: 0 };
export const STOP = { hit: 70, last: 160, reflect: 85, hurt: 90, bonk: 60 };
/** What a jump and a crouch feel like. Small, because they come every few seconds. Everything in game time: when time runs slower, the next demand comes later, never earlier. */
export const FEEL = {
  /** At the top of a jump time runs this much slower, softly in and out between these shares of the flight. */ slow: 0.16, from: 0.3, to: 0.72,
  /** Share of his height the camera rises with him; how hard an ordinary landing shakes it (0..1). */ rise: 0.34, thud: 0.3,
  /** m the camera sinks with a crouch; degrees the view opens when something has just missed his head. */ sink: 0.42, open: 2.2,
  /** After a dodged claw: so much faster, for so many s. Only the canal, not the blows. */ boost: 0.22, boostFor: 0.55,
};
export const SCENE = { arrive: 4.0, /** s until the water ends */ fall: 2.2, end: 7.6, start: 1.9 };
export const EDGE = { deep: 2.6, ahead: 26, /** s in the air */ fall: 0.62, /** length of the slope, m */ long: 1.7, last: 4.2 };
/** Blows that end an opening; and the great one. */
export const HITS = { usual: 3, last: 6, /** nobody strikes: after so many seconds his armour gives way by itself, every so often */ alone: 10, every: 2.2 };
/** Armour that may be gone after each part, so that something is left to break. */
export const ROOM: Record<Part, number> = { 0: 4, 1: 8, 2: 11 };

/** `with`: the second one of a pair; its touch comes `pair` after the first. */
export type Item = { do: Blow; side?: -1 | 1; with?: boolean } | { do: 'edge' };
export const COURSE: Record<Part, readonly Item[]> = {
  0: [{ do: 'wave' }, { do: 'log', side: -1 }, { do: 'claw', side: 1 }, { do: 'pearl' }, { do: 'log', side: 1 }, { do: 'wave' }, { do: 'claw', side: -1 }, { do: 'log', side: -1 }, { do: 'pearl' }],
  1: [{ do: 'edge' }, { do: 'wave' }, { do: 'log', side: 1, with: true }, { do: 'pearl' }, { do: 'edge' }, { do: 'log', side: -1 }, { do: 'claw', side: -1, with: true }, { do: 'pearl' }, { do: 'edge' }, { do: 'wave' }, { do: 'claw', side: 1, with: true }, { do: 'log', side: 1 }, { do: 'wave', with: true }, { do: 'pearl' }],
  2: [{ do: 'pearl' }],
};
/** Between two shields of the rally. */
export const BETWEEN: readonly Item[] = [{ do: 'wave' }, { do: 'claw', side: 1 }];

export const LINES = {
  hello: { ro: 'Pârtia e a mea!', en: 'This slide is mine!' }, pearl: { ro: 'Prinde perla!', en: 'Catch the pearl!' }, ouch: { ro: 'Au! Perla mea!', en: 'Ow! My own pearl!' }, plate: { ro: 'Hei! Era lustruită!', en: 'Hey! I just polished that!' },
  steps: { ro: 'Atenție la trepteee!', en: 'Mind the steeeps!' }, pool: { ro: 'Aici sunt campion la tenis!', en: 'I am the tennis champion here!' }, again: { ro: 'Ce? Încă o dată!', en: 'What? Once more!' }, nose: { ro: 'Nasul meu!', en: 'My nose!' },
  gift: { ro: 'Ha, ha! Ia un clește. L-am lustruit!', en: 'Ha ha! Take a claw. I polished it!' }, alone: { ro: 'E amețit. Lovește-l!', en: 'He is dizzy. Strike!' }, early: { ro: 'Ridică scutul când perla e aproape!', en: 'Raise the shield when the pearl is close!' },
} satisfies Record<string, Text>;
export type Line = keyof typeof LINES;
