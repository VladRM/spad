/** Every number of the dance duel (docs/DANSUL.md). `At` and `len` in beats, names with Ms or S in real time. */
import type { Flub, Move, Part, Text } from './types.ts';

/** What a part is made of, in order. n = moves in the phrase. */
export type Item = { k: 'intro' | 'charge' | 'freeze' | 'hold' | 'finale' | 'lead' } | { k: 'phrase' | 'mid' | 'together'; n: number };
const p = (n: number): Item => ({ k: 'phrase', n });
export interface Tempo {
  bpm: readonly [number, number, number];
  /** Beats between two moves; a body needs over a second for one. */ gap: number;
  /** Seconds beside the beat. */ perfect: number; good: number; poc: number;
  /** A held move (duck, shield, sword up) began so long before it was recognised. */ heldMs: number;
  /** Share of a note that a move nobody asked for costs. */ extra: number;
  /** STAI: beats of silence; seconds after the cut in which he may still come to rest. */ still: number; grace: number;
  /** Beats in which he invents his own phrase (4 lamps). */ lead: number;
  program: readonly [readonly Item[], readonly Item[], readonly Item[]];
}
const KEYS: Tempo = {
  bpm: [100, 108, 116], gap: 1, perfect: 0.17, good: 0.31, poc: 0.45, heldMs: 0, extra: 0.3, still: 3.5, grace: 0.38, lead: 4,
  program: [
    [{ k: 'intro' }, p(2), p(2), p(2), { k: 'freeze' }, p(3), p(3), p(3)],
    [{ k: 'charge' }, p(3), p(3), { k: 'mid', n: 3 }, p(3), { k: 'together', n: 6 }, p(3), p(3)],
    [{ k: 'charge' }, { k: 'lead' }, p(4), { k: 'lead' }, { k: 'hold' }, p(4), { k: 'lead' }, { k: 'finale' }],
  ],
};
const BODY: Tempo = {
  bpm: [84, 88, 92], gap: 2, perfect: 0.34, good: 0.55, poc: 0.7, heldMs: 170, extra: 0.12, still: 3, grace: 0.7, lead: 8,
  program: [
    [{ k: 'intro' }, p(2), p(2), p(2), { k: 'freeze' }, p(2), p(3)],
    [{ k: 'charge' }, p(2), p(3), { k: 'mid', n: 3 }, { k: 'together', n: 4 }, p(3)],
    [{ k: 'charge' }, { k: 'lead' }, p(3), { k: 'lead' }, { k: 'hold' }, { k: 'lead' }, { k: 'finale' }],
  ],
};
export const tempo = (body: boolean) => (body ? BODY : KEYS);

/** The bridge. A part begins at `start` (after a fall a little better); he never gets past `edge` before the end. */
export const PUSH = { start: 0.4, again: 0.45, edge: 0.95, perfect: 0.12, good: 0.08, half: 0, weak: -0.07, weakHelp: -0.05, /** a phrase without a single right move */ none: -0.1, caught: -0.06, poc: 0.1, along: 0.008, tangled: 0.08, muddled: 0.03, copied: -0.08, belly: 0.025, hold: 0.1, /** seconds in which a shove is carried out */ slide: 0.75 } as const;
/** A phrase is judged by the mean of its notes: perfect 1, good 0.75. */
export const GRADE = { good: 0.75, perfectAt: 0.9, goodAt: 0.62, halfAt: 0.34 } as const;
/** Help: after so many weak phrases in a row, or a fall. `wide` = seconds more to each side. */
export const HELP = { weak: 2, wide: 0.05, most: 2 } as const;
/** The last part goes on until the beetle is this far back, but only so many more rounds. */
export const ENOUGH = { pos: 0.62, more: 1 } as const;
/** The next stretch is known so many beats before it begins: anticipation of his first move, and notes for the band. */
export const PLAN = 0.7;
/** At the latest so many: what the band schedules ahead has to know it (0.2 s at the fastest tempo). */
export const LATE = 0.4;
/** STAI with the body: what counts as moving. The place is an average over `settle` s, so slow swaying is forgiven; the sword must turn this much for `turnS`. */
export const STILL = { lean: 0.42, settle: 0.9, turn: 60, turnS: 0.14, smooth: 0.12 } as const;
/** Letting go of the raised sword is no blow, ms. */
export const LOWER = 380;
/** The body: a change of place this large also counts as the step that was asked for (the way back to the middle is a step, too). */
export const SWAY = { by: 0.3, within: 0.7 } as const;
/** How the beetle is confused: worth of a different move, of one that is new since the last phrases, of one on the beat; from where he stumbles, from where he falls. */
export const MUDDLE = { kind: 0.14, fresh: 0.09, onBeat: 0.06, /** the same as the move before; the same move at the same lamp as in the last phrase; a move too many for one lamp */ again: -0.13, same: -0.12, extra: -0.09, trips: 0.42, falls: 0.66 } as const;
/** The camera lost him: ms until the dance waits, ms until it goes on. */
export const TROUBLE = { off: 900, on: 700 } as const;
export const OUTRO = 16;

/** Which moves a part may ask for, and how often. No jumps and squats in heaps: legs get tired. */
export const POOL: Record<Part, readonly (readonly [Move, number])[]> = {
  0: [['left', 3], ['right', 3], ['slash', 3], ['raise', 2]],
  1: [['left', 2], ['right', 2], ['slash', 2], ['raise', 1.5], ['jump', 2.2], ['duck', 2.2], ['shield', 2.4]],
  2: [['left', 2], ['right', 2], ['slash', 2], ['raise', 1.6], ['jump', 1.6], ['duck', 1.6], ['shield', 2]],
};
/** The first phrases of a part are always these: each new move is met once in a clear place. */
export const FIRST: Record<Part, readonly (readonly Move[])[]> = { 0: [['left', 'right'], ['slash', 'slash'], ['right', 'raise']], 1: [['jump', 'left', 'slash'], ['duck', 'right', 'shield']], 2: [] };
/** Same for the shorter phrases of the body. */
export const FIRST_BODY: Record<Part, readonly (readonly Move[])[]> = { 0: [['left', 'right'], ['slash', 'slash'], ['right', 'raise']], 1: [['jump', 'slash'], ['duck', 'shield', 'left']], 2: [] };
/** Rhythms with keys, beats of the bar; body: one move every `gap`. */
export const RHYTHM: Record<number, readonly (readonly number[])[]> = { 2: [[0, 2]], 3: [[0, 1, 2], [0, 1.5, 2.5]], 4: [[0, 1, 2, 3]], 6: [[0, 1, 2, 4, 5, 6]] };
/** What goes wrong with which move when he copies; the last one of a phrase that beats him is always a fall. */
export const FLUBS: Record<Move, readonly Flub[]> = { left: ['wrongway', 'knot'], right: ['wrongway', 'knot'], jump: ['bounce', 'late'], duck: ['bounce', 'knot'], shield: ['horns', 'late'], raise: ['spin', 'horns'], slash: ['spin', 'horns'] };

const L = (ro: string, en: string): Text => ({ ro, en });
/** What he says. Short: nobody reads while dancing. */
export const LINES = {
  hello: L('Podul e al meu! Eu întâi împing. Pe urmă mă gândesc.', 'The bridge is mine! First I push. Then I think.'),
  belly: L('Burta asta? E o tobă. Bate și tu!', 'This belly? It’s a drum. Hit it with me!'),
  still: L('STAI!', 'FREEZE!'), seen: L('Te-am văzut!', 'I saw that!'), sneeze: L('Hap… hap… ciu!', 'Ah… ah… choo!'),
  weak: [L('Ha! Picioare de lemn!', 'Ha! Wooden legs!'), L('Asta a fost dans?', 'Was that dancing?'), L('Mai încet, sau mai repede?', 'Slower? Or faster?')],
  good: [L('Hm. Nu-i rău.', 'Hm. Not bad.'), L('Noroc!', 'Luck!'), L('De unde știi asta?', 'Where did you learn that?')],
  whole: L('Acum cu tot corpul!', 'Now with your whole body!'), together: L('Împreună!', 'Together!'),
  lead: L('Atunci arată-mi TU! Eu pot orice.', 'Then YOU show me! I can do anything.'), idle: L('Hai, arată-mi ceva!', 'Come on, show me something!'),
  copied: L('Pfff. Ușor!', 'Pfff. Easy!'), muddle: [L('Stai… care picior?', 'Wait… which leg?'), L('Am ȘASE picioare!', 'I have SIX legs!'), L('Mai arată o dată?', 'Show me again?')],
  hold: L('Eu? Eu pot sta oricât!', 'Me? I can stand still forever!'), last: L('Bine, bine! Toba! Împreună!', 'All right! The drum! Together!'),
  think: L('M-am gândit. Treci.', 'I thought about it. You may pass.'), morrow: L('Dar mâine repetăm!', 'But tomorrow we practise!'),
};
