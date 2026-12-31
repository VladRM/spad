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
  /** A blow begun at most this long before the claw lands throws it back. */
  parryMs: number;
  /** Factors: warnings, the time between two waves or suns of one attack, breaths, openings. */
  warn: number; again: number; breath: number; open: number;
  /** No warning is ever shorter. / Jumps, and squats, asked for within a minute. */
  least: number; effort: number;
  /** The word shows this long before its move begins to work: time to read it and to begin. */
  lead: number;
}
export const PLAYER: Record<'keys' | 'camera', Tempo> = {
  keys: { graceMs: 40, lateMs: 70, heldAgoMs: 0, duckKeepMs: 220, shieldKeepMs: 260, jumpKeepMs: 120, bufferMs: 240, perfectMs: 280, reflectMs: 350, parryMs: 300, warn: 1, again: 1, breath: 1, open: 1, least: 0.95, effort: 14, lead: 0.7 },
  camera: { graceMs: 220, lateMs: 130, heldAgoMs: 120, duckKeepMs: 350, shieldKeepMs: 380, jumpKeepMs: 320, bufferMs: 280, perfectMs: 400, reflectMs: 480, parryMs: 420, warn: 1.4, again: 1.4, breath: 1.35, open: 1.25, least: 1.5, effort: 9, lead: 1.1 },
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
  least: 3.4, rail: 0.6,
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
  /** Energy taken by a blow. Fire on the floor passes under it. */
  cost: { stab: 0.55, sweep: 0.5, bolt: 0.04, charge: 1, claw: 0.35, breath: 0.03, rain: 0.45 } as Partial<Record<AttackId, number>>,
  /** The great fire takes so much more every second: a full shield always outlasts it. */
  burn: 0.1,
} as const;

export const SLASH = {
  /** From the start to the landing; least time from one blow to the next, by its number in the chain. */
  land: 0.12, every: [0.32, 0.32, 0.55] as By3,
  /** The next blow counts as the following one of the chain if it starts this soon after the last. */
  chain: 0.9,
  /** Without another blow the hero springs back after this long. */
  stay: 0.5,
  /** The lunge covers at most this much; a boss farther than `reach` from the hero is missed. */
  lunge: 3.6, reach: 5.8, /** he flies higher than this: nobody reaches him */ high: 1.2,
  /** Damage in points; a part has 100 of them. */
  damage: [1.4, 1.8, 3.2] as By3,
  /** Jumping cut; when he only hops about (the jump before was less than `rested` s ago) it has no force. */
  leap: 1.35, tired: 0.4, rested: 2, /** struck in the middle of a dash: no weight behind it */ rush: 0.45,
  /** Factors: front armour, a battery, side whose battery is gone, root of the tail, open core. */
  armour: 0.1, /** the same while it is helpless, as a share of a battery struck then: slow, but nobody is stuck */ dented: 0.36, /** more for every retry: who only swings gets there, too */ softer: 0.02, battery: 1, wreck: 0.85, tail: 1.5, core: 1.45,
  /** Awake it holds its plates close: a scratch. Helpless (tail stuck, dizzy, out of breath): this is what the whole dance is for. */
  awake: 0.5, helpless: 2.3, /** the same for the short openings after a sweep, a wave, a claw */ breath: 1.7,
  /** Phase 1, the other battery than in the opening before: stronger, and the current jumps across, so that BOTH lose it. */
  swap: 1.9,
  /** Seconds without a blow after which the next is a single lunge again. */
  fresh: 1.2,
  /** After a pause this long the next blow can throw a claw back: a flurry of blows is no parry. */
  aimed: 0.6,
  /** The third blow moves the boss. */
  push: 0.35,
  /** Everything counts this much in each phase (longer or shorter phases). */
  phase: [1.1, 0.62, 0.55] as By3,
} as const;

/** Caught fire on the sword. */
export const FIRE = { /** burns so many seconds; every blow takes this share */ burn: 6, blow: 0.09, /** a blow is worth */ power: 2 } as const;

export const EPIC = {
  /** Seconds from empty to ready. */
  charge: 28,
  perfect: 0.1, parry: 0.1, reflect: 0.15, /** three bolts in the shield */ volley: 0.08, combo: 0.05,
  /** Hold of the sword above the head; a swing passes there too, so time bends only after `show`. */
  hold: 0.3, show: 0.14, pace: 0.45, /** real s */ slowMax: 2.5,
  /** Gaps in the raised sword that a camera may show. */
  flickerMs: 110,
  act: 0.7, launch: 0.14, speed: 17, /** awake: it saves the hero and opens the armour; helpless: the big damage, and the opening lasts longer */ damage: 11, big: 24, stun: 2.2, longer: 0.8,
  /** A swing this soon after belongs to the epic blow. */
  afterMs: 450,
} as const;

export const BOSSES = {
  intro: 2.2, retry: 1.2,
  /** rad/s: watching the hero; turning quickly when he has been at its side for `flanked` seconds. */
  turn: [0.7, 0.85, 1] as By3, quick: 2.6, flanked: 2.6,
  /** rad/s while winding up. */
  aim: { stab: 0.12, sweep: 0.1, wave: 0.1, bolt: 0.35, charge: 1.7, claw: 2.6, breath: 1.7, scythe: 0.8, rain: 1.2 } as Record<AttackId, number>,
  /** Way home after a charge; near enough to attack again. */
  walk: 6, near: 3,
  /** Flying: how quickly he rises (share per second), sinks (units/s); how quickly he gets to where the flight begins (share per second). */
  rise: 5, sink: 17, glide: 6, /** before the dive he backs off so far from the middle */ back: 5.5,
  /** Dizzy from the wall in phase 3 it spins round to the hero, core first: rad/s, s. */
  spin: 4.4, spinFor: 0.9,
  break: 2,
  /** Damage of its own lightning. */
  reflect: 6, reflectStun: 2.7, /** the same after a whole volley in the shield, none of them perfect */ volley: 3, volleyStun: 2, /** its claw thrown back */ parryStun: 1.6,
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
  /** Warning, first of a series; for keys. Never under PLAYER.least. */
  warn: { stab: [1.7, 1.5, 1.35], sweep: [1.7, 1.5, 1.35], wave: [1.6, 1.45, 1.3], bolt: [1.6, 1.5, 1.35], charge: [1.7, 1.6, 1.45], claw: [1, 1, 1], breath: [1.7, 1.55, 1.4], scythe: [1.6, 1.5, 1.35], rain: [1.9, 1.8, 1.7] } as Record<AttackId, By3>,
  /** Pause before the next ring, bolt, sun from the sky. */
  again: { wave: 1.25, bolt: 0.55, rain: 1 } as Record<'wave' | 'bolt' | 'rain', number>,
  /** How many of a kind when it comes alone; inside a string there is one of each. Always 3 bolts: one shield takes them all. */
  of: { wave: [1, 1, 2], bolt: [3, 3, 3], rain: [3, 3, 3] } as Partial<Record<AttackId, By3>>,
  /** Several even inside a string. */
  inString: { bolt: 3, rain: 2 } as Partial<Record<AttackId, number>>,
  /** Dangerous stage; the dive lasts as long as its way. */
  hit: { stab: 0.16, sweep: 0.42, wave: 0.2, bolt: 0.12, charge: 9, claw: 0.18, breath: 1.2, scythe: 1, rain: 0.12 } as Record<AttackId, number>,
  after: { stab: 0.3, sweep: 0.25, wave: 0.5, bolt: 0.5, charge: 0.05, claw: 0.3, breath: 0.35, scythe: 0.3, rain: 0.6 } as Record<AttackId, number>,
  /** The same inside a string: the next move begins while the last thing is still in the air. Its warning is this much shorter. */
  chain: { stab: 0.2, sweep: 0.15, wave: 0.5, bolt: 0.35, charge: 0.05, claw: 0.3, breath: 0.2, scythe: 0.15, rain: 0.6 } as Record<AttackId, number>, chainWarn: 0.95,
  /** The aim stops this long before the strike. */
  lock: { stab: 0.7, charge: 0.7, breath: 0.5, rain: 0.5 } as Partial<Record<AttackId, number>>,
  /** Guard down afterwards, if the hero was not hurt. 0 = none. */
  open: { stab: 0, sweep: 2.2, wave: 2.2, bolt: 2.1, charge: 0, claw: 0.8, breath: 2.5, scythe: 2.2, rain: 3 } as Record<AttackId, number>,
  /** Guard down after a blow that landed / was taken by the shield. */
  openHurt: 1.8, /** and longer for who has a hard time (ease 1): it gloats, he may strike back */ gloat: 1.3, openShield: 1.6,
  /** Who has got through a whole string has more time: share for every attack before the last one. */
  bonus: 0.22,
  stuck: [3, 3, 3] as By3, wall: 3,

  stabRadius: 1.35, /** half width of the hero */ body: 0.3,
  /** The tail sweeps from +arc to -arc around where the boss looks; beyond that the hero is behind it. */
  sweepArc: 1.9, sweepReach: 9.2,
  /** The jet along the floor turns from +arc to -arc; it covers his whole range. */
  scytheArc: 1.5,
  /** Share of the breath that must burn on the shield until the fire jumps to the sword. */
  catch: 0.6,
  /** A sun falls so long; half width of its circle. */
  fall: 0.95, rainRadius: 1.4,
  ringStart: 1.8, ringSpeed: 7, ringMax: 15.5, /** s after the start of a lunge in which a ring passes under him */ lunge: 0.4, /** if it began at most this long after the ring had left: nobody sees faster */ unseen: 0.45,
  boltFlight: 0.52, boltRadius: 0.85, boltStart: 2.4, boltFrom: 2.8, boltHigh: 1.2, boltLow: 0.55,
  chargeSpeed: 19, chargeGrip: 60, /** more than MOVE.least, or he would be pushed away first */ chargeNose: 3.7,
  clawReach: 6, clawArc: 1,
} as const;

export const DIRECTOR = {
  /** Breath between attacks; shorter when an opening came just before. */
  gap: [1, 0.92, 0.85] as By3, afterOpening: 0.8, spread: 0.18, least: 0.5,
  /** Calm after an intro, a new phase, a retry. */
  first: 0.7,
  /** Close to him while he is awake: seconds, or blows, that call for the claw; and how rarely it comes. */
  clawNear: 5.8, clawAfter: 0.7, clawBlows: 2, clawEvery: 4,
  /** The same move in a row. */
  sameMove: 3,
  /** Adaptation: 1 = calmer; who plays very well comes down to `fire`, hardly denser than the base. Steps, and what 1 means for warnings and for breaths. */
  fire: -0.25,
  hurt: 0.4, clean: -0.05, perfect: -0.08, retry: 0.35, warn: 0.2, breath: 0.4, /** extra breath right after being hurt */ afterHurt: 1.7,
  /** So many evaded in a row bring a heart back to who has `poor` or fewer. */
  streak: 3, poor: 4,
  /** Chance of a short string instead of one attack, after the first attacks of the phase. */
  string: [0.2, 0.65, 0.85] as By3, single: [3, 2, 0] as By3, /** weight of what has not come yet; what each phase opens with */ fresh: 7, opens: ['stab', 'charge', 'rain'] as readonly AttackId[],
  /** The last stand: with this much of the core left it throws two or three things (the first list that is fair now), one after the other, then runs into the wall: dizzy for `wall` s. */
  stand: { from: 0.32, ids: [['breath', 'scythe', 'charge'], ['scythe', 'sweep', 'charge'], ['sweep', 'wave', 'charge'], ['stab', 'sweep', 'charge'], ['bolt', 'charge'], ['bolt', 'stab']] as readonly (readonly AttackId[])[], calm: 0.7, wall: 3.6 },
} as const;

export const HINT = { /** the word comes with so many attacks of a kind, and again after each that has hurt; how early: PLAYER.lead */ times: 3, /** s before the strike from which the move works; jumps are reckoned from the way of the ring */ works: { stab: ATTACK.lock.stab, charge: ATTACK.lock.charge, rain: ATTACK.lock.rain, sweep: 0.5, claw: 0.5, bolt: 0.4, breath: 0.4 } as Partial<Record<AttackId, number>>, /** epic unused this long; shown for / every */ epicAfter: 6, /** and in an opening, where it is worth most */ epicOpen: 1.2, /** the way round: in an opening after s, for s; to who has never gone it, and after so many openings in a row without a blow at something soft */ way: [0.3, 1.5], wasted: 2, epicShow: 3, epicEvery: 9 } as const;
export const SAY = { /** seconds between two lines */ gap: 3.5 } as const;

/** Time tricks: [pace, real ms]. */
export const FEEL = {
  stop: [55, 60, 90] as By3, stopArmour: 40, stopEpic: 110, stopHurt: 80, stopBreak: 120,
  perfect: [0.35, 260], hurt: [0.5, 220], break: [0.4, 650], reflect: [0.4, 300], parry: [0.3, 240], ignite: [0.5, 200], stand: [0.35, 700], down: [0.3, 1100], final: [0.25, 900], defeated: [0.25, 1300],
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
