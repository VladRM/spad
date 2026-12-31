/** Every number of the way to the gate that one may want to turn. Seconds of the game, unless the name says Ms (real time). */
import type { Place } from '../drum-nou/types.ts';
import type { GapKind, Part, Text } from './types.ts';

export const STEP = 1 / 120;
export interface Tempo {
  speed: number; /** a thing is in sight so long before its touch */ seen: number;
  /** the waits of COURSE are stretched so much; least time between two demands; between two thieves of a streak */ wide: number; least: number; streak: number;
  /** the sword reaches so many seconds ahead; a slash waits so many ms for its thief */ reach: number; keptMs: number;
  /** ms after the touch until which a move still counts; ms the rules wait for a late sample; a duck or a step let go so long before still counts; a jump may be so old */ lateMs: number; graceMs: number; keepMs: number; jumpMs: number;
  /** a camera knows these so much too late */ heldAgoMs: number; shieldAgoMs: number;
  /** a shield so fresh sends the torch back; the first one */ reflectMs: number; easyMs: number; /** the torch flies so long */ throw: number;
  /** the word comes so long before the touch */ word: number; wordJump: number;
}
export const KEYS: Tempo = { speed: 8.4, seen: 3.4, wide: 1, least: 1.15, streak: 0.8, reach: 0.55, keptMs: 420, lateMs: 80, graceMs: 40, keepMs: 200, jumpMs: 640, heldAgoMs: 0, shieldAgoMs: 0, reflectMs: 620, easyMs: 950, throw: 1.7, word: 1.0, wordJump: 0.85 };
export const BODY: Tempo = { speed: 7.4, seen: 3.8, wide: 1.2, least: 1.75, streak: 1.5, reach: 0.75, keptMs: 700, lateMs: 160, graceMs: 260, keepMs: 450, jumpMs: 900, heldAgoMs: 140, shieldAgoMs: 250, reflectMs: 950, easyMs: 1400, throw: 2.3, word: 1.6, wordJump: 1.5 };
/** After a lost part he runs a little slower, and the windows are wider. */
export const MERCY = { speed: 0.93, window: 1.2, most: 2 };
/** The hill is steepest in the middle: so much faster there; seconds it lasts. */
export const SLOPE = 0.2, HILL = 20;
export const HERO = { jump: 1.3, airtime: 0.74, after: 0.26, most: 1.15, duck: 0.45, /** he stays down for a timber that is so near */ duckHold: 0.95, /** real ms a step alone stays aside */ stayMs: 820, aside: 0.17, slash: 0.32, every: 0.22, hurt: 0.7, slow: 0.4, safe: 1.5 } as const;
/** Barrel and cart come towards him, the small thieves, too: units/s. Height at which they meet him. */
export const ROLL = 2.4, WING = 1.6, HIGH = { bug: 1.35, barrel: 0.85, cart: 1.1, log: 0.35, beam: 1.6 } as const;
/** The thief who throws: he flies so far ahead, comes so long before the throw, and is gone so long after it. */
export const THIEF = { far: 11.5, high: 2.1, before: 1.4, after: 1.6 } as const;
export const STOP = { cut: 45, back: 70, bonk: 90, hurt: 90 } as const;
/** Seconds nothing else is asked before a ring and after a landing. */
export const CLEAR = { before: 3.2, after: 2.1 } as const;
/** Lengths of stone; every gap begins and ends with one. */
export const SLAB = 4.4;
export const GAP: Record<GapKind, { slabs: number; /** from the far edge to the ring where he lands */ land: number; /** seconds before the ring at which it breaks */ breaks: number }> = { bridge: { slabs: 3, land: 2.6, breaks: 2.35 }, canal: { slabs: 4, land: 3, breaks: 3.1 }, moat: { slabs: 4, land: 7.9, breaks: 2.6 } };
export const KIND: Record<Part, GapKind> = { 0: 'bridge', 1: 'canal', 2: 'moat' };
/** The beetle stands so far beyond the ring where he lands: the home of the fight (src/carabus). */
export const HOME = 7.4;

export type Item = { do: 'bug'; n: number } | { do: 'log' | 'beam' | 'torch' } | { do: 'barrel' | 'cart'; at: Place; /** the place on this side of the middle, too */ with?: -1 | 1 };
/** Seconds from the last touch; `keys`: left out when somebody plays with the whole body. */
export const COURSE: Record<Part, readonly (Item & { wait: number; keys?: boolean })[]> = {
  0: [{ wait: 2.9, do: 'bug', n: 3 }, { wait: 1.8, do: 'log' }, { wait: 1.8, do: 'bug', n: 2 }, { wait: 1.8, do: 'barrel', at: 0 }, { wait: 1.8, do: 'beam' }, { wait: 3.1, do: 'torch' }],
  1: [{ wait: 0.6, do: 'barrel', at: 0 }, { wait: 1.5, do: 'log' }, { wait: 1.6, do: 'barrel', at: 0, with: 1 }, { wait: 1.6, do: 'bug', n: 3 }, { wait: 1.6, do: 'beam' }, { wait: 1.5, do: 'log' }, { wait: 1.5, do: 'cart', at: 0, with: -1 }, { wait: 1.6, do: 'bug', n: 2 }, { wait: 1.5, do: 'log', keys: true }],
  2: [{ wait: 0.6, do: 'bug', n: 3 }, { wait: 1.6, do: 'beam' }, { wait: 1.6, do: 'log' }, { wait: 3.3, do: 'torch' }, { wait: 1.7, do: 'cart', at: 0, keys: true }, { wait: 1.6, do: 'bug', n: 3 }],
};
export const LINES = {
  catch: { ro: 'Nu mă prinzi!', en: 'You can’t catch me!' }, bridge: { ro: 'Hop! Nu mai e pod!', en: 'Oops! No more bridge!' }, mill: { ro: 'Moara! N-am vrut… ba da!', en: 'The mill! I did not mean… yes I did!' }, moat: { ro: 'Pe aici nu trece nimeni!', en: 'Nobody gets past here!' },
  torch: { ro: 'Prinde făclia!', en: 'Catch this torch!' }, ouch: { ro: 'Au! Asta era a mea!', en: 'Ow! That was mine!' }, early: { ro: 'Ridică scutul când făclia e aproape!', en: 'Raise the shield when the torch is close!' }, what: { ro: 'Ce?! Ai sărit?!', en: 'What?! You jumped?!' },
} satisfies Record<string, Text>;
export type Line = keyof typeof LINES;
