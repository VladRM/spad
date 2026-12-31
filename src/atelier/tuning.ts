/** Every number of level 1 (docs/ATELIER.md). Seconds of the game unless a name ends in Ms (real time); degrees; units as in the world. */
import type { Piece, Text, Thing } from './types.ts';

export const STEP_MS = 1000 / 120;
/** Two tempos: keys, and a whole body before a camera. */
export interface Numbers {
  /** Up to here a cut is clean / it still cuts, but crooked. */ clean: number; most: number;
  /** Least time between two slashes; a slash is judged as if it had begun so long ago, at most. */ gapMs: number; agoMs: number;
  /** All lines of a block within this. */ breath: number;
  /** A block flies in; waits after the last cut before the next one comes; sinks in so many seconds; rolls so many degrees/s. */ come: number; next: number; sink: number; spin: number;
  /** Who hangs on the hook takes so long to drift by. */ pass: number;
  /** Things: on their way; the sword reaches so many seconds ahead; hits so long after it arrived (late picture of a camera); from throw to throw in a group; between two groups. */
  fly: number; reach: number; grace: number; beat: number; rest: number;
}
const KEYS: Numbers = { clean: 14, most: 40, gapMs: 130, agoMs: 200, breath: 1.6, come: 0.8, next: 0.3, sink: 6, spin: 14, pass: 2.6, fly: 1.7, reach: 0.8, grace: 0.04, beat: 0.72, rest: 0.8 };
const BODY: Numbers = { clean: 18, most: 45, gapMs: 320, agoMs: 450, breath: 2.6, come: 0.9, next: 0.4, sink: 8, spin: 9, pass: 3.2, fly: 2.4, reach: 1.25, grace: 0.26, beat: 1.3, rest: 1.15 };
export const numbers = (body: boolean) => (body ? BODY : KEYS);

/** A slash without a direction takes the best line, but this far beside it: dragging is worth it. */
export const PLAIN = { from: 24, to: 33 } as const;
/** What is seen of an error for ever: this share of it, at most so many degrees, and so much shorter. */
export const KEEP = { share: 0.8, turn: 28, short: 0.15 } as const;
export const SWING = 0.3;
/** Real ms the game stands still. */
export const STOP = { cut: 60, last: 90, snip: 45, hurt: 90, spark: 120 } as const;
export const SAFE = 1.2;

/** Middle of the place where blocks float; two at once stand so far apart; how deep they sink. */
export const FLOAT = { y: 2.62, z: -2.4, apart: 1.5, sink: 0.62 } as const;
/** x is towards the robot (he stands on the side away from the sword). */
export const PLACE = { robot: { x: 3.35, z: -5.3 }, machine: { x: 4.1, y: 1.5, z: -6.2 }, /** where he plays and kneels */ stage: { x: 0, z: -5.2 }, kneel: -4.4, /** he kneels beside the line of sight: the raised sword must not hide his heart */ beside: 1.25, /** half the way of who drifts by */ pass: 5.5 } as const;
/** Seconds: the piece flies to him; the helper lifts a block that fell; he hops off the stand and wakes; kneels; the spark flies; until the end. */
export const TIMES = { fit: 0.75, lift: 0.45, wake: 2.4, kneel: 1.1, raise: 6, hold: 0.25, spark: 1.1, light: 4.6, dizzy: 1.1, back: 0.45 } as const;

export interface LineSpec { out: number; d: number }
export interface BlockSpec { piece: Piece; lines: LineSpec[]; /** share of Numbers.spin, with its sign */ spin?: number; turn?: number; x?: -1 | 0 | 1; /** comes together with the one before */ with?: boolean; /** somebody drifts by before it */ pass?: 'helper' | 'pot' }
/** How big the robot is: dummy.glb times this, on the stand, in a block and in the air alike. */
export const SCALE = 0.85;
/** Size of the crystal (half width, half height, half depth). The line distances below are where the piece ends: art/pieces.ts puts every piece in the middle of its block. */
export const BOX: Record<Piece, [number, number, number]> = {
  base: [1.28, 0.74, 1.1], ear_R: [0.7, 0.68, 0.34], ear_L: [0.7, 0.68, 0.34], lamp: [0.76, 0.8, 0.5],
  foot_R: [0.86, 0.78, 0.55], foot_L: [0.86, 0.78, 0.55], body: [1.3, 1.16, 1.02], arm_R: [1.05, 0.76, 0.46], arm_L: [1.05, 0.76, 0.46], spring: [0.95, 0.82, 0.62], hand_R: [0.92, 0.88, 0.6], hand_L: [0.92, 0.88, 0.6], head: [1.6, 1.36, 0.78], heart: [0.84, 0.84, 0.36],
};
/** First straight across and straight down, then slanting: each block asks for one thing more than the last. */
export const WORK: Record<0 | 1, BlockSpec[]> = {
  0: [
    { piece: 'base', lines: [{ out: 90, d: 0.24 }] },
    { piece: 'foot_R', lines: [{ out: 90, d: 0.27 }] },
    { piece: 'foot_L', lines: [{ out: 180, d: 0.34 }] },
    { piece: 'body', lines: [{ out: 90, d: 0.82 }, { out: -90, d: 0.82 }] },
    { piece: 'arm_R', lines: [{ out: 180, d: 0.58 }, { out: 60, d: 0.42 }] },
    { piece: 'arm_L', lines: [{ out: 0, d: 0.58 }, { out: 120, d: 0.42 }, { out: -90, d: 0.27 }] },
  ],
  1: [
    { piece: 'spring', lines: [{ out: 90, d: 0.33 }, { out: 0, d: 0.52 }], spin: 1, turn: 20, pass: 'helper' },
    { piece: 'hand_R', lines: [{ out: 90, d: 0.5 }, { out: 210, d: 0.55 }], spin: 1, x: 1 },
    { piece: 'hand_L', lines: [{ out: 45, d: 0.55 }], spin: -1, x: -1, with: true },
    { piece: 'head', lines: [{ out: -90, d: 1.06 }, { out: 38, d: 1.12 }, { out: 142, d: 1.12 }], spin: 0.7, turn: -12, pass: 'pot' },
    { piece: 'ear_R', lines: [{ out: 60, d: 0.3 }], spin: 1.3, x: 1 },
    { piece: 'ear_L', lines: [{ out: 0, d: 0.3 }], spin: -1.3, x: -1, with: true },
    { piece: 'lamp', lines: [{ out: 125, d: 0.38 }, { out: 55, d: 0.38 }], spin: -1 },
  ],
};
export const HEART: BlockSpec = { piece: 'heart', lines: [{ out: 145, d: 0.46 }, { out: 35, d: 0.46 }, { out: -90, d: 0.48 }] };

/** One throw: place across (-1..1), `mark` = degrees of its line. A group comes in quick succession. */
export interface Throw { kind: Thing['kind']; x: number; mark?: number; /** together with the one before */ with?: boolean }
const c = (x: number): Throw => ({ kind: 'crate', x }), w = (x: number): Throw => ({ kind: 'wheel', x }), s = (x: number): Throw => ({ kind: 'coil', x }), m = (kind: Thing['kind'], mark: number): Throw => ({ kind, x: 0, mark });
export const GAME: Throw[][] = [[c(0)], [w(-0.7)], [m('crate', 0)], [s(0.7), c(-0.7)], [m('wheel', 90)], [c(0.7), w(-0.7), s(0)], [m('crate', 45)], [w(0.8), { ...w(-0.8), with: true }], [s(-0.6), c(0.6), w(0)], [m('coil', 135)], [c(-0.8), c(0.8), s(-0.4), s(0.4)], [m('crate', 90)], [w(0.7), w(-0.7), w(0.7), { ...w(-0.7), with: true }], [m('wheel', 20)]];
export const LANE = 1.3, /** he throws from here, above the floor; where it arrives */ HAND = 2.4, MEET = { y: 1.8, z: -1.5 } as const, ARC = 0.75, /** how far out they swing past his head, so that his face stays free */ WIDE = 2;
/** Every new try gives more time, at most so many times over, and goes on a little before the place where the last heart was lost: everybody sees the end. */
export const MERCY = { each: 0.25, most: 4, back: 2 } as const;

const t = (ro: string, en: string): Text => ({ ro, en });
export const LINES = {
  hello: t('Taie pe linia albă!', 'Cut along the white line!'), first: t('Merge! Îi facem un prieten robot!', 'It works! Let’s build a robot friend!'), crooked: t('Strâmb, dar al nostru!', 'Crooked, but ours!'), breath: t('Dintr-o suflare!', 'In one breath!'), slip: t('Sabia alunecă! Urmează linia.', 'It slips! Follow the line.'),
  push: t('Hopa sus!', 'Up you go!'), help: t('Tai eu una! Gata, cam așa…', 'I’ll cut one! There, sort of…'), belt: t('Banda o ia razna!', 'The machine’s gone wild!'), pass: t('Aaa! Pe mine nu mă tăia!', 'Aaah! Don’t cut me!'), pot: t('Floarea mea! Ai grijă!', 'My flower! Careful!'), oops: t('Hei! Antena mea!', 'Hey! My antenna!'), oopsPot: t('Floricica mea…', 'My little flower…'), spared: t('Uf! Mulțumesc!', 'Phew! Thank you!'),
  wake: t('S-a trezit!', 'He’s awake!'), play: t('Prinde! Prinde! Prinde!', 'Catch! Catch! Catch!'), bonk: t('Hi-hi! Amețesc!', 'Tee-hee! I’m dizzy!'), kneel: t('Aoleu… mi-a sărit inima!', 'Uh-oh… my heart popped out!'), raise: t('Dă-i scânteia! Sabia sus!', 'Give him the spark! Sword up!'), light: t('Mulțumesc, prietene!', 'Thank you, friend!'), retry: t('Mai încet acum, da?', 'A bit slower now, all right?'),
} as const;
