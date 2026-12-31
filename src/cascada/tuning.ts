/** Every number of the waterfall (docs/CASCADA.md). Units of types.ts, seconds, degrees. */
import type { Text } from './types.ts';

export const LINE = {
  /** A ramp; how long he runs on it when it lies at 45; steeper = slower, by this share. */ len: 3.2, secs: 0.45, heavy: 0.4,
  /** Flatter than that it is a roof, steeper a jet. */ flat: 20, steep: 72, ice: 2.5, melt: 0.7,
  /** What the keys draw. */ keys: 43,
  /** Jet: how high, in what time; right after another one only so much of it: the water has to gather. */ jet: 2.3, jetSecs: 0.42, again: 0.55,
  /** Roof over his feet, half its width, how long he can hang. */ roof: 2.3, half: 1.35, hang: 2.4,
  /** The next ramp begins so far above the end of this one; time of the hop. */ gap: 0.5, link: 0.13,
  /** Shorter than that a ramp is not built; he keeps so far from rocks. */ least: 0.7, skin: 0.45,
};
export const AIR = { /** leap at the end of a ramp */ up: 3.7, on: 2.6, fall: 9.5, /** floating */ sink: 0.45, drag: 3.2, /** sliding with the water: how it grows, most */ slip: 3.4, most: 4.4, /** thrown back by the cliff */ off: 4.4, offUp: 3.9 };
export const FLOW = { step: 0.17, fast: 0.35, /** share of the floating within which a stroke still is in rhythm */ within: 0.75 };
export const TOSS = { secs: 0.85, high: 7.5, safe: 2.2, float: 1.5 }, HIT = { secs: 0.45, down: 4.5, safe: 1.2 };
export const CHASE = { far: 4.5, reach: 1.35, back: 3.6, laugh: 1.2, bonk: 5.5, bonkSecs: 1.5, /** nobody moves on the first ledge: he comes anyway */ late: 11 };
export const DROP = { log: 1.25, pot: 0.6, high: 0.45, speed: 7.5, roll: 5.5, above: 8.5 };
export const CLAW = { /** reaches from the cliff to here, on its side */ to: -0.3, half: 1.35, /** before it snaps it stays at its height */ lock: 0.5, strike: 0.28, hold: 0.3, back: 0.5 };
export const WHIRL = { r: 2.5, pull: 5 };
export const TAKE = { spark: 1.25, wheel: 1.95 };

/** The last fall. y from the terrace. */
export const SLIDE = {
  /** the middle of the crab stays within */ wide: 3.2, wheel: 9.8, /** where he comes out in each round, from which side, how many ramps in one go it takes, how far he runs from side to side while he climbs */ from: [4.4, 5.7, 5.5, 7.1], side: [1, -1, 1, -1] as const, needs: [1, 2, 2, 3], sway: [0, 0, 2.3, 1.6], x: 1.9,
  enter: 0.9, climb: 0.62, /** faster every time he has to begin again */ again: 0.12, /** ramp under him */ len: 9, speed: 5.5, more: 9, most: 12,
  clang: 0.32, stun: 1.7, /** off the cliff */ off: 2.2, offUp: 2.6, sink: 1.3, jet: 2, jetSecs: 0.5, dance: 1.7, hold: 1.5, splash: 1.5, pool: 0.4,
};
/** Lamps of this level: at least so much for each star beyond the first. */
export const STAR = { two: 0.42, three: 0.68 };
export const SCENE = { over: 1.7, end: 7.4 };
/** The last picture: how high above the lip the golden light has come, so long after the great wheel began to turn. */
export const goldAt = (since: number) => { const s = Math.max(0, since - 0.5); return SLIDE.wheel + 3 - 3.5 * s - 1.5 * s * s; };
export const STOP = { clang: 0.07, toss: 0.06, last: 0.09 };

/** What differs for a body before the camera. */
export interface Tempo { float: number; warn: number; claw: number; rise: readonly [number, number]; high: readonly [number, number]; air: number; every: number; /** the second of a pair begins after this share of the first one's warning */ heel: number }
const KEYS: Tempo = { float: 0.9, warn: 1.3, claw: 1.4, rise: [1.15, 1.6], high: [138, 174], air: 1.1, every: 1, heel: 0.75 }, BODY: Tempo = { float: 1.6, warn: 1.9, claw: 2.1, rise: [0.6, 0.85], high: [74, 98], air: 1.8, every: 1.7, heel: 1.45 };
export const tempo = (body: boolean) => (body ? BODY : KEYS);

const L = (ro: string, en: string): Text => ({ ro, en });
export const SAY = {
  comes: L('Hei! Cine se plimbă pe cascada mea?', 'Hey! Who is strolling up my waterfall?'),
  toss: [L('Hop! Gratis, prima oară.', 'Up you go! First one is free.'), L('Ce ușor ești!', 'You are so light!'), L('Încă o tură?', 'Another ride?')],
  bonk: [L('Au! Cine a aruncat asta?', 'Ow! Who threw that?'), L('Bușteanul meu preferat…', 'My favourite log…')],
  claw: L('Ghici din ce parte vin!', 'Guess which side I come from!'),
  top: L('Gata cu joaca. Roata cea mare e a mea!', 'Playtime is over. The great wheel is mine!'),
  round: [L('Cine desenează acum pe jos?', 'Who is drawing on the floor now?'), L('Una nu-mi ajunge. Am șase picioare!', 'One is not enough. I have six legs!'), L('Prinde-mă dacă poți!', 'Catch me if you can!'), L('De data asta mă țin bine!', 'This time I am holding on tight!')],
  jet: L('Mulțumesc pentru lift!', 'Thanks for the lift!'), dance: L('Ooo, un ring de dans!', 'Ooh, a dance floor!'), stopped: L('A mea! Să fie liniște!', 'Mine! Silence, please!'),
  last: L('Iuhuuu! Adică… ajutooor!', 'Wheeee! I mean… heeelp!'),
  end: L('Bine, recunosc: cel mai bun tobogan din viața mea. Ține un clește. Lustruit!', 'Fine, I admit it: best slide of my life. Here, have a claw. Polished!'),
};
