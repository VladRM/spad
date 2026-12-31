/** Every number of the eclipse (docs/ECLIPSA.md, docs/PRINCIPII.md). Seconds of the game unless a name ends in Ms (real time); units of the plate; degrees as in Intent.slash. */
import type { Act, PatchName, Text } from './types.ts';

export const STEP_MS = 1000 / 120;

/** Two tempos: keys and mouse, and a whole body in front of a camera. */
export interface Tempo {
  /** Seconds between a sign and what it announces. */ warn: { breath: number; swarm: number; rain: number };
  /** Seconds of light a piece needs; half the width of the beam without pups. */ fill: number; half: number;
  /** Pull of the beam towards something useful: from how many degrees away, which share of the way. */ reach: number; pull: number;
  /** The beam follows the sword: seconds it lags at rest / while the sword moves fast. */ calm: number; quick: number;
  /** Shadows: how many in a string (one string, two, three), seconds between the strings, seconds of their flight, seconds of light that dissolve one, seconds from one to the next. */ count: readonly [number, number, number]; waves: number; fly: number; melt: number; string: number;
  /** Dark: so long the eyes are open, first and second hunt; shut in between. */ eyes: readonly [number, number]; blink: number; /** he is found after so many seconds in the light; one stretch of his flight; its speed while the light holds him; the pass takes */ track: number; leg: number; held: number; pass: number;
  /** Clash: degrees off that still count as aiming; seconds a weak flicker lasts. */ aim: number; weak: number;
  /** How long he stays open after he was startled, on the tower / in the air; at most behind a wing; a climb. */ stay: number; hover: number; wing: number; climb: number;
  /** Mirrors: after so many seconds a wrong dish turns by itself. */ help: number;
  /** From here on in an act everything goes easier. */ long: readonly [number, number, number, number];
  /** The light goes out after so long: body, no sword seen; mouse and keys, no input (but not while it does something, see `burn`). */ sleep: number; /** last clash: from one step to the next */ breath: number;
  raiseMs: number; badMs: number; goodMs: number; gapMs: number; peaceMs: number;
}
const KEYS: Tempo = {
  warn: { breath: 1.3, swarm: 1.2, rain: 1.35 }, fill: 1, half: 0.42, reach: 8, pull: 0.62, calm: 0.03, quick: 0.012,
  count: [5, 6, 7], waves: 0.7, fly: 2.05, melt: 0.2, string: 0.17, eyes: [1.5, 1.1], blink: 0.6, track: 2.5, leg: 2.2, held: 0.5, pass: 1.25, aim: 32, weak: 0.5, stay: 3.6, hover: 2.6, wing: 3.4, climb: 1.4, help: 7, long: [40, 48, 42, 40], sleep: 6, breath: 1.3,
  raiseMs: 60, badMs: 800, goodMs: 1200, gapMs: 400, peaceMs: 1400,
};
const BODY: Tempo = {
  warn: { breath: 1.9, swarm: 1.8, rain: 1.95 }, fill: 1.05, half: 0.7, reach: 15, pull: 0.82, calm: 0.075, quick: 0.02,
  count: [4, 5, 6], waves: 0.85, fly: 2.3, melt: 0.17, string: 0.24, eyes: [2, 1.6], blink: 0.6, track: 2.2, leg: 3, held: 0.45, pass: 1.5, aim: 48, weak: 0.75, stay: 4.4, hover: 3.2, wing: 4.2, climb: 1.7, help: 8.5, long: [46, 55, 48, 46], sleep: 4, breath: 1.9,
  raiseMs: 130, badMs: 800, goodMs: 1200, gapMs: 400, peaceMs: 2000,
};
export const tempo = (body: boolean): Tempo => (body ? BODY : KEYS);

/** How he flies: the same as in src/zbor/tuning.ts, only that he floats low before the tower. Keys: speed to the side and how soon it is there; body: spring towards the place. */
export const FLY = {
  rest: -4.2, side: 13, start: 0.13, stop: 0.1, tapMs: 90, span: 10, spring: 7.5, most: 15, edge: 1,
  dive: -2.3, diveSpring: 7, rise: 3.6, flap: 4.3, carry: 0.62, up: 8.5, float: 3, flapS: 0.7, /** the shoulder, from where the light goes, above his place; the tip of the sword is so far from it */ hand: 0.9, tip: 1.5,
} as const;
export const HURT = { safe: 1.5, /** after a bite */ bite: 0.8, pace: 0.45, paceMs: 260 } as const;
export const SLASH = { /** at most one blow in so many seconds counts */ every: 0.26, len: 0.3, /** the beam stays where it was so long, while a blow means something */ holdMs: 260 } as const;
/** Each pup widens the beam. He begins with `first`; a retry and a new act give at least `least`. */
export const MATE = { wide: 0.045, first: 3, least: 2 } as const;
/** Without mouse and camera the beam turns by itself, degrees/s; in the dark slower. Who sleeps on for `bored` seconds more where nothing threatens is bitten. A sword not seen keeps its direction for `lostMs`. */
export const AUTO = { turn: 150, dark: 105, bored: 5, lostMs: 600, /** seconds the light swings with a blow of the key */ swing: 0.3 } as const;
/** The light on him. `warm`: seconds until a piece takes all of it; `spill`: share for the neighbours nearer than `near`, never past `most`; `shut`: what a piece takes whose turn has not come. */
export const PAINT = { warm: 0.16, cool: 0.22, spill: 0.16, near: 3.6, most: 0.8, shut: 0.03, /** share of the light he takes while he flies in the dark */ dark: 0.6 } as const;
/** Risk and reward: 0 farther from him than `far`, 1 nearer than `near`. There the light is stronger by `light`, but shadows and fire come faster by `risk`. Seen, never needed. */
export const CLOSE = { near: 4.2, far: 9, light: 0.45, risk: 0.22 } as const;
/** Startled: the beam at its strongest. */
export const POWER = { light: 1.4, /** the same in the air, where he is nearer and all of him is open */ air: 0.95, wide: 1.35 } as const;
/** A true rest for the arm before the peak of each act. */
export const REST = 3.1;

/** His body on the tower: degrees from his middle, height above it, distance from the axis, size; the act in which it wakes up. */
export const BODY_PLAN: Record<PatchName, readonly [a: number, h: number, r: number, size: number, act: Act]> = {
  tailTip: [80, -0.9, 9.6, 1.05, 0], tail: [50, -2.3, 8.3, 1.2, 0], hip: [25, -1.5, 8, 1.2, 0], legL: [-24, -2.7, 8, 1, 0], legR: [6, -2.9, 8, 1, 1],
  belly: [-6, -0.9, 8.2, 1.15, 3], back: [-42, -0.6, 8.2, 1.25, 1], wingL: [-64, 2.6, 10.6, 1.5, 1], wingR: [64, 2.6, 10.6, 1.5, 1], armL: [-28, 1.3, 8.2, 1, 2],
  armR: [26, 1.2, 8.2, 1, 2], chest: [0, 1.1, 8.4, 1.15, 3], neck: [-3, 2.7, 8.5, 1, 3], brow: [0, 4.1, 8.7, 1.05, 3],
};
/** Height of his middle in each act; the picture looks `under` below it. */
export const PLACE = { h: [6, 13, 20, 28], under: 2 } as const;
/** Behind the tower he makes himself small: share of the angles, distance from the axis; the piece that can be found is so far round, at this y. */
export const HIDE = { fold: 0.2, r: 7.5, at: 120, y: 3.2, travel: 1.25, /** the light must pass him so near */ near: 1.3 } as const;
/** Two dishes before, two behind the tower: only light that comes from another dish gets to those. */
export const DISH = { r: 11, front: { a: 50, y: 1 }, back: { a: 107, y: 7 }, size: 1.5, turn: 0.35, jumps: 3 } as const;
export const SCENE = { eclipse: 2.4, mirrors: 1.9, dark: 2.2, last: 1.9, ascend: 3, sunrise: 4.2 } as const;
/** One beam against the other: act 0, act 2, then the three steps of the last one (steady, flickering, swaying). `drift`: his push per second; `sway`: how much it comes and goes; `push`: one blow; more against him the nearer it is to his jaws (`wall`). */
export const CLASH = {
  drift: [0.07, 0.085, 0.07, 0.1, 0.075], sway: [0.05, 0.08, 0.03, 0.13, 0.05], push: [0.09, 0.088, 0.088, 0.08, 0.088], wall: [0.06, 0.1, 0.08, 0.1, 0.08], len: 6, /** without aim */ off: 0.13, /** lost once: so much easier */ easier: 0.72, /** the last one never falls under this */ floor: 0.12,
  /** A blow while his fire flickers counts so much; the flickers come after so many seconds, never in a beat. */ twice: 2, gap: [0.8, 2], quick: [0.35, 0.95], /** the last step: how far and how fast he sways; how much of `aim` is left */ wide: 5.2, swing: 1.25, narrow: 0.55, /** the ball stops so far from his jaws until it is nearly won */ clear: 1.7,
} as const;
/** The wing: so many units to the side and he looks round its edge. */
export const WING = { round: 4.2, near: 5.5 } as const;
export const RAIN = { len: 1.5, every: 0.1, fly: 0.75, wide: 1.7 } as const;
/** The dark: every light falls to `left`, one piece after the other, `every` seconds apart; so many pieces have their colours when it is over. */
export const DARK = { left: 0.2, every: 0.15, end: 9 } as const;
/** Off the tower: places on the plate (middle of his body) and size. `far`: how he circles while something else goes on. */
export const AIR = { x: 10.5, low: -1, high: 4, small: 0.7, big: 1.6, top: { x: 0, y: 2 }, sun: { x: 0, y: 4 }, side: { x: 9, y: 2.8 }, blend: 1, round: 0.2 } as const;
/** The end waits for the sword so long. */
export const FINAL = { wait: 4 } as const;

export type Line = 'eclipse' | 'tickle' | 'wing' | 'bats' | 'breath' | 'blown' | 'tower' | 'behind' | 'dark' | 'shy' | 'boo' | 'found' | 'last' | 'sun' | 'hic' | 'raise' | 'friend';
export const SAY_MS = 2600;
export const LINES: Record<Line, { who: 'dragon' | 'pup'; text: Text }> = {
  eclipse: { who: 'dragon', text: { ro: 'Stingeți lumina! Unii dorm!', en: 'Lights out! Some of us sleep!' } },
  tickle: { who: 'dragon', text: { ro: 'Hei! Gâdilă! … Nu te opri. Ba da!', en: 'Hey! That tickles! … Don’t stop. I mean, stop!' } },
  wing: { who: 'dragon', text: { ro: 'Nu te uita! Mă schimb!', en: 'Don’t look! I’m changing!' } },
  bats: { who: 'pup', text: { ro: 'Lilieci! Dă cu mătura de lumină!', en: 'Bats! Use the light broom!' } },
  breath: { who: 'pup', text: { ro: 'Nu s-a spălat pe dinți! Lovește!', en: 'He didn’t brush his teeth! Strike!' } },
  blown: { who: 'dragon', text: { ro: 'La mulți ani! Am suflat în lumânare!', en: 'Happy birthday! I blew out the candle!' } },
  tower: { who: 'dragon', text: { ro: 'Nu sunt aici. Sunt un turn.', en: 'I’m not here. I’m a tower.' } },
  behind: { who: 'dragon', text: { ro: 'Au! Cine a pus oglinzi pe aici?', en: 'Ow! Who put mirrors up here?' } },
  dark: { who: 'dragon', text: { ro: 'Acum nu mă mai vezi! … Nici eu nu mă văd.', en: 'Now you can’t see me! … Neither can I.' } },
  shy: { who: 'dragon', text: { ro: 'Rece! Rece de tot!', en: 'Cold! Ice cold!' } },
  boo: { who: 'dragon', text: { ro: 'Bu! … Te-ai speriat? Eu da.', en: 'Boo! … Did I scare you? I scared me.' } },
  sun: { who: 'dragon', text: { ro: 'Sus la mine! Aici am și umbră, și semnal!', en: 'Up here! Good shade, good signal!' } },
  found: { who: 'dragon', text: { ro: 'Aaa! Sunt în pijama!', en: 'Aah! I’m in my pyjamas!' } },
  last: { who: 'dragon', text: { ro: 'Pe față nu! Abia m-am machiat!', en: 'Not the face! I just did my make-up!' } },
  hic: { who: 'dragon', text: { ro: 'Hâc! … Pardon. Am înghițit o stea.', en: 'Hic! … Pardon me. I swallowed a star.' } },
  raise: { who: 'pup', text: { ro: 'Sabia sus! Aprinde soarele!', en: 'Sword up! Switch on the sun!' } },
  friend: { who: 'dragon', text: { ro: 'Scuze. Sunt groaznic când nu dorm. Prieteni?', en: 'Sorry. I’m awful without my nap. Friends?' } },
};
