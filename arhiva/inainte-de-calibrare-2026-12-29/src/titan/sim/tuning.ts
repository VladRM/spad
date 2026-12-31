/** Every number of Spinarea. Seconds, units, radians unless a name ends in Ms. Three values = one for each part. Sizes shared with the picture are in ../frame.ts. */
import type { MastId, ThreatId } from '../types.ts';
type By3 = readonly [number, number, number];

/** Inner step, real time. */
export const STEP_MS = 1000 / 120;

export const INPUT = {
  /** Damage waits this long for a camera sample that proves the player moved in time / the same for the keyboard. */
  graceMs: 140, graceKeysMs: 20,
  /** A move that began this much after the blow still counts. */
  lateMs: 40,
  /** Samples do not say when a squat, a shield, a raised sword began: a camera sees it about this much later. */
  heldAgoMs: 90,
  /** A squat / a shield / a raised sword still counts this long after it was let go. */
  duckKeepMs: 130, shieldKeepMs: 200, raiseKeepMs: 120,
  /** Gaps in the raised sword that a camera may show. */
  flickerMs: 110,
  /** Blows, dashes and jumps that come a little too early are remembered this long. */
  bufferMs: 180,
  /** Nobody in the picture for `bad` = pause; back for `good` = go on, after a moment of peace. */
  badMs: 800, goodMs: 1200, peace: 1.4,
  /** Longest gap between two ticks that is caught up with. */
  gapMs: 400,
} as const;

export const MOVE = {
  hearts: 5,
  /** How quickly running starts and stops, 1/s. */
  grip: 11,
  /** Running is slower while squatting / behind the shield / with the sword up / while striking. */
  duck: 0.55, shield: 0.65, raise: 0.5, strike: 0.7,
  /** A new dash may cut the old one after this share of it. */
  redash: 0.7,
  /** Sliding downhill at PLATE.tilt; below `flat` radians the feet hold; how quickly the slide starts, 1/s. */
  slide: 2.2, flat: 0.03, slideGrip: 5, /** a step uphill holds his feet for so long */ brace: 0.9,
  hurt: 0.5, safe: 1.6,
} as const;

export const EDGE = {
  /** The last bit before the edge: he totters. Dashes stop where it begins, and sliding / walking on his own carries him outwards at most this fast: about a second to turn back. */
  strip: 0.65, slide: 0.55, walk: 0.25,
  /** Hangs, then is pulled back to this |x|; safe for so long afterwards. */
  hang: 0.8, pull: 0.45, to: 3.4, safe: 1.8,
} as const;

export const SHIELD = {
  /** Full energy lasts / refills in this many seconds. */
  hold: 4.2, refill: 6,
  /** After breaking: no shield for this long, then it has this much. */
  lock: 1.6, after: 0.35,
  /** Least energy to raise it. */
  least: 0.08,
  /** With less energy than this a shield held for long breaks through. */
  firm: 0.32,
  /** Crossed at most this long before the lightning lands = sent back into the mast. */
  reflectMs: 650,
  /** Energy taken by a blow; a reflected one takes `back`. Crates, crests and the tail do not care about it. */
  cost: { zap: 0.5, flea: 0.3 } as Partial<Record<ThreatId, number>>, back: 0.3,
} as const;

export const SLASH = {
  /** Least time from one blow to the next, by its number; the next one counts as the following of the chain if it starts this soon. */
  every: [0.32, 0.32, 0.5] as By3, chain: 0.9, act: 0.36,
  /** The blade cuts from the start of the blow for this long. */
  active: 0.26,
  /** It reaches this far from the hero to the side of the blow (or when it is steep), and this far to the other. */
  reach: 2.5, back: 1.8, /** |cos| of the direction below which a blow is steep */ steep: 0.42,
  /** A blow that began this long before the touch (ms) still cuts. */
  earlyMs: 380,
  /** Height of the cut. */
  y: 0.9,
  /** Cuts in a row that follow within so many seconds are a combo. */
  combo: 6,
} as const;

export const STORM = {
  /** Seconds from empty to ready, once the sword is down. */
  refill: 3.5,
  /** Raised for so long in total = 1, 2, 3 lightnings. */
  at: [0.35, 1.1, 2.1] as By3,
  /** The lightning stays in the sword this long after the last catch. */
  life: 6,
  /** Shows as `raise` only after this: a swing passes above the head, too. */
  show: 0.14,
  /** Stealing: raised at most this long before the golden lightning lands, with an empty sword; what it gives. */
  stealMs: 1200, steal: 2,
  /** Flight of the player's lightning, s; from this height. */
  flight: 0.34, from: 2.1,
  /** Damage of 1, 2, 3 lightnings thrown together. */
  damage: [1, 2.3, 4.2] as By3,
  /** A cut crate or flea was full of storm: the sky fills by this much. The same for a perfect evade. */
  cut: 0.3, perfect: 0.2,
} as const;

export const MAST = {
  /** Points of life. */
  hp: { A: 10.5, B: 7.6, C: 7.6, D: 22.5 } as Record<MastId, number>,
  /** Hit while loading: factor, and dizzy for so long (more hits then count double, too). */
  loading: 2, stun: 2.4,
  /** Its own lightning, sent back by the shield. */
  reflect: 1.2,
  /** After every retry this much weaker, and at most. */
  weaker: 0.25, weakMax: 0.6,
} as const;

export const TILT = {
  /** Steepness, gentlest and steepest of each part. */
  size: [[0.085, 0.12], [0.11, 0.17], [0.13, 0.21]] as readonly (readonly [number, number])[],
  /** It creaks this long before it moves; seconds of moving; `ahead`: how far view.coming looks. */
  creak: 0.7, move: 1.1, ahead: 1,
  /** Stays tilted for so long; then level for so long, if nothing asks for a tilt. */
  hold: [[2.6, 3.6], [2.6, 4], [2.6, 4.4]] as readonly (readonly [number, number])[], rest: [[7, 10], [5, 8], [3.5, 6]] as readonly (readonly [number, number])[],
  /** Farther out than this he is not tilted over the edge: it goes the other way. */
  mercy: 2.6,
  /** Breathing of the back with every step of the giant: never enough to slide. */
  sway: 0.012,
  /** Seconds of a whole stride; strength of its ordinary steps. */
  stride: 5.2, step: 0.28,
} as const;

export const THREAT = {
  /** Warning. Never under `least`. The crate rocks, the giant's leg rises, the tail casts its shadow, the flea crouches. */
  warn: { zap: [1.75, 1.5, 1.35], crate: [1.3, 1.2, 1.1], wave: [1.35, 1.25, 1.15], tail: [1.6, 1.5, 1.4], flea: [1.6, 1.35, 1.2], fall: [2.6, 2.6, 3] } as Record<ThreatId, By3>,
  least: 1.1,
  after: { zap: 0.3, crate: 0.6, wave: 0.4, tail: 0.3, flea: 0.6, fall: 0.6 } as Record<ThreatId, number>,
  /** Half width of the hero. */
  body: 0.3,
  /** Lightning: radius of the spot, stops following this long before it lands, seconds it burns; distance of the second one of a pair. */
  zapR: 1.3, lock: 0.62, zapHit: 0.14, twin: 2.7,
  /** Crate: size, where it starts (uphill), top speed, how quickly it gets there; jump higher than this share of it. */
  crate: { size: 0.95, from: 6.9, speed: 5.2, grip: 6, clear: 0.6, /** it slows down to this while it would arrive less than `apart` s after something else */ slow: 2.8, apart: 0.8 },
  /** Crest: height, speed, where it starts and dies. */
  wave: { h: 0.5, speed: 7.6, from: -9, to: 3.5 },
  /** Tail: comes from |x|, crosses in so many seconds. */
  tail: { from: 9, time: 0.6 },
  /** Flea: sits beside the hero at this distance (never farther out than `max`) and depth; its leap; what the leap covers around its goal. */
  flea: { dx: 3.4, max: 6, z: -2.6, flight: 0.62, top: 1.5, y: 0.85, r: 0.85 },
  /** Falling mast: cracks for so long (part of the warning), aims until this angle, half width; from this angle it can be cut. */
  fall: { crack: 0.7, lock: 0.3, half: 1.2, cut: 0.16 },
} as const;

export const DIRECTOR = {
  /** Peace at the start of a part: time to raise the sword. */
  first: [2.4, 1.6, 1.4] as By3,
  /** Breath from one figure to the first warning of the next: short or long, by chance; the long one is long enough for three lightnings. */
  short: [1.2, 0.65, 0.4] as By3, long: [2.4, 1.8, 1.5] as By3, longShare: [0.6, 0.45, 0.4] as By3,
  /** Never two long / this many short ones in a row. */
  shorts: 2,
  /** Two things land at least so far apart / a tail after something to jump over. */
  apart: [0.85, 1.1],
  /** Jumps and squats asked for within a minute. */
  effort: 9,
  /** Adaptation -1 (denser) .. 1 (calmer): steps, and what the ends mean for warnings and for breaths. */
  hurt: 0.4, clean: -0.04, perfect: -0.07, retry: 0.35, warn: 0.16, breath: 0.4, /** extra breath right after being hurt */ afterHurt: 0.7,
  /** Nothing to do and nothing to choose (no threat, empty sky, level floor) for so long: the next figure comes at once. */
  quiet: 1.6,
  /** So many evaded in a row bring a heart back to who has `poor` or fewer. */
  streak: 5, poor: 2,
  /** With this much life left the great mast goes wild: shorter breaths. */
  wild: 0.3, wildBreath: 0.7,
} as const;

export const HINT = {
  /** The word shows this long before its move begins to work: time to read it and to begin. */
  lead: 0.3,
  /** Seconds before the touch from which the move works. */
  works: { zap: THREAT.lock, tail: 0.5, flea: 0.36, crate: 0.36 } as Partial<Record<ThreatId, number>>,
  /** Sword not raised although the sky has been full for: the first time / later; only if nothing touches him within `quiet`. */
  raise: [0.5, 6], quiet: 1.1, /** lightning kept in the sword: the first time / later */ throw: [0.25, 2.6],
} as const;
export const SAY = { /** seconds between two lines */ gap: 3.5 } as const;

/** Time tricks: [pace, real ms]. */
export const FEEL = {
  /** Hit-stop. */
  stopCut: 45, stopMast: [30, 55, 100] as By3, stopHurt: 80, stopFall: 130,
  perfect: [0.4, 220], hurt: [0.5, 220], steal: [0.3, 420], reflect: [0.45, 240], dead: [0.35, 700], down: [0.3, 1100], felled: [0.3, 600], last: [0.25, 1300],
  /** Pace while a touch waits for its judgement. */
  doubt: 0.15,
} as const;

export const FALL = {
  /** From the last hit to the first crack. */
  wait: 0.5,
  /** Pace while a mast comes down. */
  pace: 0.55,
  /** Quiet moment between the cut and the lurch / before the fight with the second mast goes on. */
  after: 0.9,
} as const;
/** The last mast waits for him. */
export const FINAL = {
  /** It hangs at this angle and time nearly stops. */
  angle: 0.7, pace: 0.3,
  /** Real seconds of waiting after which: any move at all cuts it; the hero does it alone. */
  any: 5, alone: 12,
  /** From the cut to the celebration, to the end. */
  cheer: 1.4, won: 3.2,
} as const;
export const LURCH = { /** seconds of flight, height */ time: 3, top: 5 } as const;
export const INTRO = 2.4;
