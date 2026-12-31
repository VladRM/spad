/** Every number of the fight. Seconds, units, radians unless a name ends in Ms. Three values = one for each phase. Shapes and sizes shared with the picture are in ../frame.ts. */
import type { AttackId } from '../types.ts';
type By3 = readonly [number, number, number];

/** Inner step, real time. */
export const STEP_MS = 1000 / 120;

/**
 * What fingers and a whole body need. A child before the camera understands in 350-700 ms, moves for 300-450, and is read 110-350 ms later (see BODY in src/garzi/tuning.ts):
 * hence more time for him everywhere. The rules take these numbers from `World.me`.
 */
export interface Tempo {
  /** Damage waits this long for a sample that proves the player moved in time. */
  graceMs: number;
  /** A move that began this much after the blow still counts. */
  lateMs: number;
  /** Samples do not say when a squat or a shield began: a camera sees it about this much later. */
  heldAgoMs: number;
  /** A squat / a shield still counts this long after it was let go; a jump that has landed, too. */
  duckKeepMs: number; shieldKeepMs: number; jumpKeepMs: number;
  /** Blows, dashes and jumps that come a little too early are remembered this long. */
  bufferMs: number;
  /** A move begun this shortly before the touch is a perfect one; arms crossed at most this long before the bolt arrives send it back. */
  perfectMs: number; reflectMs: number;
  /** Factors: warnings, the time between two waves of one attack, breaths, openings. */
  warn: number; again: number; breath: number; open: number;
  /** The word shows this long before its move begins to work: time to read it and to begin. */
  lead: number;
}
export const PLAYER: Record<'keys' | 'camera', Tempo> = {
  keys: { graceMs: 40, lateMs: 70, heldAgoMs: 0, duckKeepMs: 220, shieldKeepMs: 260, jumpKeepMs: 120, bufferMs: 240, perfectMs: 280, reflectMs: 350, warn: 1, again: 1, breath: 1.2, open: 1.05, lead: 0.7 },
  camera: { graceMs: 220, lateMs: 130, heldAgoMs: 120, duckKeepMs: 350, shieldKeepMs: 380, jumpKeepMs: 320, bufferMs: 280, perfectMs: 400, reflectMs: 480, warn: 1.17, again: 1.4, breath: 1.4, open: 1.3, lead: 1.1 },
};

export const INPUT = {
  /** Nobody in the picture for `bad` = pause; back for `good` = go on, after a moment of peace. */
  badMs: 800, goodMs: 1200, peace: 1.4,
  /** Longest gap between two ticks that is caught up with; the rest of it (a hidden tab) never happened. */
  gapMs: 400,
} as const;

export const MOVE = {
  /** How quickly running starts and stops, 1/s. */
  grip: 11,
  /** Running is slower while squatting / behind the shield or with the sword up / while striking. */
  duck: 0.55, shield: 0.65, strike: 0.4,
  /** One step while the boss is helpless and only its armour is in reach = one long run to the battery on that side: where it ends (angle from the look of the boss);
   *  seconds = `base` + `per` radian, within least .. most; a step made this shortly before the opening means the same. */
  flank: { at: 1.4, base: 0.3, per: 0.28, least: 0.45, most: 0.85, early: 0.4 },
  /** Way back to the ring: share per second and top speed. */
  back: 8, backMax: 13,
  /** Never nearer to the middle of the boss than this; kept away from the rail. */
  least: 3.1, rail: 0.6,
  /** Circling without end does not fool him for long: radians run in one direction (the way fades at `rest` rad/s) from which he aims ahead / fully. */
  circle: [1.5, 2.1], rest: 0.9,
  /** A new dash may cut the old one after this share of it. */
  redash: 0.7,
  hurt: 0.5, safe: 2.4,
} as const;

export const SHIELD = {
  /** Full energy lasts / refills in this many seconds. */
  hold: 4.2, refill: 5,
  /** After breaking: no shield for this long, then it has this much. */
  lock: 1.6, after: 0.35,
  /** Least energy to raise it. */
  least: 0.08,
  /** Energy taken by a blow. Waves and barrels pass under it. */
  cost: { stab: 0.55, sweep: 0.5, bolt: 0.04, charge: 1, claw: 0.35 } as Partial<Record<AttackId, number>>,
} as const;

export const SLASH = {
  /** From the start to the landing; least time from one blow to the next, by its number in the chain. */
  land: 0.12, every: [0.32, 0.32, 0.55] as By3,
  /** The next blow counts as the following one of the chain if it starts this soon after the last. */
  chain: 0.9,
  /** Without another blow the hero springs back after this long. */
  stay: 0.5,
  /** The lunge covers at most this much; a boss farther than `reach` from the hero is missed. */
  lunge: 3.4, reach: 5.2,
  /** Damage in points; a part has 100 of them. */
  damage: [1.4, 1.8, 3.2] as By3,
  /** Jumping cut; when he only hops about (the jump before was less than `rested` s ago) it has no force. */
  leap: 1.35, tired: 0.6, rested: 2, /** struck in the middle of a dash: no weight behind it */ rush: 0.65,
  /** Factors: front armour, a battery, side whose battery is gone, root of the tail, open core. */
  armour: 0.1, /** the same while it is helpless, as a share of a battery struck then: slow, but nobody is stuck */ dented: 0.4, /** more for every retry: who only swings gets there, too */ softer: 0.02, battery: 1, wreck: 0.85, tail: 1.5, core: 1.45,
  /** Awake it holds its plates close: a scratch. Helpless (tail stuck, dizzy, out of breath): this is what the whole dance is for. */
  awake: 0.35, helpless: 2.3, /** the same for the short openings after a sweep, a wave, a claw */ breath: 1.7,
  /** Phase 1, the other battery than in the opening before: stronger, and the current jumps across, so that BOTH lose it. */
  swap: 1.9,
  /** Seconds without a blow after which the next is a single lunge again. */
  fresh: 1.2,
  /** The third blow moves the boss. */
  push: 0.35,
  /** Everything counts this much in each phase (longer or shorter phases). */
  phase: [1.1, 0.62, 0.55] as By3,
} as const;

export const EPIC = {
  /** Seconds from empty to ready. */
  charge: 28,
  perfect: 0.1, reflect: 0.15, /** three bolts in the shield */ volley: 0.08, combo: 0.05,
  /** Hold of the sword above the head; a swing passes there too, so time bends only after `show`. */
  hold: 0.3, show: 0.14, pace: 0.45, /** real s */ slowMax: 2.5,
  /** Gaps in the raised sword that a camera may show. */
  flickerMs: 110,
  act: 0.7, launch: 0.14, speed: 17, /** awake: it saves the hero and opens the armour; helpless: the big damage, and the opening lasts longer */ damage: 11, big: 24, stun: 3, longer: 1.4,
  /** A swing this soon after belongs to the epic blow. */
  afterMs: 450,
} as const;

export const BOSSES = {
  intro: 2.6, retry: 1.4,
  /** rad/s: watching the hero; turning quickly when he has been at its side for `flanked` seconds. */
  turn: [0.7, 0.85, 1] as By3, quick: 2.6, flanked: 2.6,
  /** rad/s while winding up. */
  aim: { stab: 0.12, sweep: 0.1, wave: 0.1, roll: 0.5, bolt: 0.35, charge: 1.7, claw: 0.3 } as Record<AttackId, number>,
  /** Way home after a charge; near enough to attack again. */
  walk: 4.5, near: 3,
  /** Dizzy from the wall in phase 3 it spins round to the hero, core first: rad/s, s. */
  spin: 4.4, spinFor: 0.9,
  break: 2.4,
  /** Damage of its own lightning. */
  reflect: 6, reflectStun: 3.4, /** the same after a whole volley in the shield, none of them perfect */ volley: 3, volleyStun: 2,
  /** What a jumping current leaves in the battery that was not struck. */
  spark: 0.05,
  /** Energy bar: share of each phase. */
  share: [0.3, 0.33, 0.37] as By3,
  /** The other battery takes over: it has at least this much when phase 2 begins. */
  recharge: 0.8,
  /** After every retry it is this much weaker, up to `weakMax`. */
  weaker: 0.3, weakMax: 2.4, /** share of the damage of this phase that stays after a retry */ keep: 0.7, /** and more with every retry */ keepMore: 0.05, /** core after losing in the last stand */ again: 0.45, /** and while the player is having a hard time (ease 1); a player on fire does not meet a tougher one */ mercy: 0.85,
} as const;

export const ATTACK = {
  /** Warning, first of a series. Never under `least`. */
  warn: { stab: [2.3, 2.1, 1.9], sweep: [2.3, 2.1, 1.9], wave: [2.1, 1.95, 1.8], roll: [2, 1.9, 1.8], bolt: [2, 1.9, 1.8], charge: [2.4, 2.25, 2.1], claw: [1.6, 1.6, 1.5] } as Record<AttackId, By3>,
  least: 1.5,
  /** Pause before the next ring, barrel, bolt; they travel for a while after that, too. */
  again: { wave: 1.25, bolt: 0.64 } as Partial<Record<AttackId, number>>,
  /** How many of a kind when it comes alone; inside a string there is one of each. Always 3 bolts: one shield takes them all. */
  of: { wave: [1, 1, 2], bolt: [3, 3, 3] } as Partial<Record<AttackId, By3>>,
  /** Dangerous stage; the charge lasts as long as its way. */
  hit: { stab: 0.16, sweep: 0.42, wave: 0.2, roll: 0.25, bolt: 0.12, charge: 9, claw: 0.18 } as Record<AttackId, number>,
  after: { stab: 0.3, sweep: 0.25, wave: 0.65, roll: 0.4, bolt: 0.6, charge: 0.05, claw: 0.3 } as Record<AttackId, number>,
  /** The same inside a string: the next move begins while the last thing is still in the air. Its warning is this much shorter. */
  chain: { stab: 0.2, sweep: 0.15, wave: 0.5, roll: 0.25, bolt: 0.35, charge: 0.05, claw: 0.3 } as Record<AttackId, number>, chainWarn: 0.95,
  /** The aim stops this long before the strike. */
  lock: { stab: 0.8, roll: 0.4, charge: 0.9 } as Partial<Record<AttackId, number>>,
  /** Guard down afterwards, if the hero was not hurt. 0 = none. */
  open: { stab: 0, sweep: 3.3, wave: 3.3, roll: 2.9, bolt: 2.3, charge: 0, claw: 1 } as Record<AttackId, number>,
  /** Guard down after a blow that landed / was taken by the shield. */
  openHurt: 1.8, /** and longer for who has a hard time (ease 1): it gloats, he may strike back */ gloat: 0.8, openShield: 1.6,
  /** Who has got through a whole string has more time: share for every attack before the last one. */
  bonus: 0.22,
  stuck: [3.9, 3.7, 3.7] as By3, wall: 4.5,

  stabRadius: 1.35, /** half width of the hero */ body: 0.3,
  /** The tail sweeps from +arc to -arc around where the boss looks; beyond that the hero is behind it. */
  sweepArc: 1.9, sweepReach: 8.4,
  ringStart: 1.6, ringSpeed: 6, ringMax: 14.5, ringHeight: 0.5, /** s after the start of a lunge in which a ring passes under him */ lunge: 0.4, /** if it began at most this long after the ring had left: nobody sees faster */ unseen: 0.45,
  barrelRadius: 0.42, barrelLength: 2.6, barrelStart: 2.8, barrelSpeed: 6.2,
  boltFlight: 0.56, boltRadius: 0.85, boltStart: 1.6, boltFrom: 2.6, boltHigh: 1.2, boltLow: 0.55,
  chargeSpeed: 15, chargeGrip: 45, chargeHalf: 2.1, /** more than MOVE.least, or he would be pushed away first */ chargeNose: 3.3,
  clawReach: 5.6, clawArc: 1,
} as const;

export const DIRECTOR = {
  /** Breath between attacks; shorter when an opening came just before. */
  gap: [2, 1.9, 1.8] as By3, afterOpening: 0.75, spread: 0.18, least: 0.7,
  /** Calm after an intro, a new phase, a retry. */
  first: 1,
  /** Standing at its claws: seconds, or blows on the armour, that call for the claw; and how rarely it comes. */
  clawAfter: 1, clawBlows: 3, clawEvery: 7,
  /** Moves of the body asked for within a minute, and the same one in a row. */
  effort: 9, sameMove: 3,
  /** Adaptation: 1 = calmer; who plays very well comes down to `fire`, hardly denser than the base. Steps, and what 1 means for warnings and for breaths. */
  fire: -0.25,
  hurt: 0.4, clean: -0.05, perfect: -0.08, retry: 0.35, warn: 0.2, breath: 0.4, /** extra breath right after being hurt */ afterHurt: 1.5,
  /** So many evaded in a row bring a heart back to who has `poor` or fewer. */
  streak: 3, poor: 4,
  /** Chance of a short string instead of one attack, after the first attacks of the phase. */
  string: [0.08, 0.2, 0.3] as By3, single: [6, 3, 1] as By3,
  /** The last stand: with this much of the core left it throws two or three things (the first list that is fair now), one after the other, then runs into the wall: dizzy for `wall` s. */
  stand: { from: 0.32, ids: [['wave', 'sweep', 'charge'], ['sweep', 'wave', 'charge'], ['stab', 'sweep', 'charge'], ['roll', 'sweep', 'charge'], ['bolt', 'charge'], ['bolt', 'stab']] as readonly (readonly AttackId[])[], calm: 0.8, wall: 5 },
} as const;

export const HINT = { /** the word comes with so many attacks of a kind, and again after each that has hurt; how early: PLAYER.lead */ times: 3, /** s before the strike from which the move works; jumps are reckoned from the way of the ring */ works: { stab: ATTACK.lock.stab, charge: ATTACK.lock.charge, sweep: 0.5, claw: 0.5, bolt: 0.4 } as Partial<Record<AttackId, number>>, /** epic unused this long; shown for / every */ epicAfter: 6, /** and in an opening, where it is worth most */ epicOpen: 1.2, /** the way round: in an opening after s, for s; to who has never gone it, and after so many openings in a row without a blow at something soft */ way: [0.3, 1.5], wasted: 2, epicShow: 3, epicEvery: 9 } as const;
export const SAY = { /** seconds between two lines */ gap: 3.5 } as const;

/** Time tricks: [pace, real ms]. */
export const FEEL = {
  stop: [55, 60, 90] as By3, stopArmour: 40, stopEpic: 110, stopHurt: 80, stopBreak: 120,
  perfect: [0.35, 260], hurt: [0.5, 220], break: [0.4, 650], reflect: [0.4, 300], stand: [0.35, 700], down: [0.3, 1100], final: [0.25, 900], defeated: [0.25, 1300],
  /** Pace while a touch waits for its judgement. */
  doubt: 0.15,
} as const;

export const FINAL = {
  /** Pace while the boss waits. */
  pace: 0.55,
  /** Real seconds after which: a short raise is enough; any blow will do; the hero does it alone. */
  easy: 5, any: 8, alone: 16,
  /** From the last hit to the celebration, to the end of the fight. */
  cheer: 1.4, won: 3.2,
} as const;
