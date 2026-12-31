/**
 * How loud everything is that tells the player which move to make: the words with their little pictures, the signs of light on the floor and in the air, the aims, the marks that say "now".
 * One place for the road, its mini-arenas, the guards and the scorpion. Only the picture: when a blow lands and how long there is to answer is decided by the rules, never here.
 * A guide appears when it always did; what is shorter is taken from its end.
 */
export const GUIDE = {
  /** Light of the signs, 1 = as painted; thickness of their lines; what glows around the lines. */
  strength: 0.58, line: 0.58, glow: 0.3, /** so much more light for a sign that hangs in the air, with the whole scene behind it, and for the wave that begins under the boss, far from the hero */ air: 1.34,
  /** Marks that sit on somebody (an aim, "now!"): size and light. */
  mark: { size: 0.74, strength: 0.69 },
  /** The word and its picture: size, light, seconds to come and to go. */
  word: { size: 0.7, alpha: 0.75, in: 0.18, out: 0.12 },
  /** Share of its former time that a guide is seen. A sign that also shows when the blow lands leaves a trace of its light until then. */
  lasts: 0.6, trace: 0.47,
  /** Seconds in which a sign comes, and in which it is gone after the blow. */
  in: 0.2, out: 0.09,
  /** Lower edge of what passes over a ducking hero (units above the floor): above his helmet when he is down, at his face when he stands. */
  duck: { high: 1.37, spin: 1.37, tail: 1.43 },
} as const;

const clamp = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x, soft = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** Light of a sign when the share k (0..1) of its warning has passed: full, then round `lasts` it sinks to a trace. */
export const fading = (k: number) => 1 - (1 - GUIDE.trace) * soft((k - GUIDE.lasts + 0.06) / 0.12);

/** Lets a word go when it has been seen for `lasts` of the time it was given. A word without an end (left = Infinity: it waits for the player) stays. */
export class Brief<T> {
  private what: T | null = null; private end = 0; private was = 0;
  /** left: seconds until the moment the word is about. The same word starts anew when there is more time again than before. */
  pass(want: T | null, left: number): T | null {
    if (want === null) { this.what = null; return null; }
    if (want !== this.what || left > this.was + 0.2) { this.what = want; this.end = left === Infinity ? -1 : left * (1 - GUIDE.lasts); }
    this.was = left; return left <= this.end ? null : want;
  }
  clear() { this.what = null; }
}
/** Gives the size and the light of the words to the style sheets. */
export const dress = (hint: HTMLElement) => { hint.style.setProperty('--g-size', String(GUIDE.word.size)); hint.style.setProperty('--g-alpha', String(GUIDE.word.alpha)); };
/** Coming and going of a word: no jump, no overshoot. */
export const COME = [{ scale: 0.94, opacity: 0 }, { scale: 1, opacity: GUIDE.word.alpha }] as Keyframe[], GO = [{ opacity: GUIDE.word.alpha, visibility: 'visible' }, { opacity: 0, visibility: 'visible' }] as Keyframe[];
