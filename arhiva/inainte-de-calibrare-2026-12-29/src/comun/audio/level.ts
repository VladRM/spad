/** What every desk agrees on. */
/** Output never goes above this: the last node of the chain is a soft clipper. */
export const CEILING = 0.85;
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
