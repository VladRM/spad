/** The small drawings of what comes at the hero, 64 x 64. A golden edge (claw, sun, open plate) = strike it; a dark edge = get out of its way. The moves themselves are drawn by the pictures of the guards (src/garzi/ui/picto.ts). */
import { art } from '../../ui/kit.ts';
import type { Attack } from '../types.ts';

export type Thing = Attack | 'plate';
const INK = '#2b2433', GOLD = '#FFD23E';
const inked = (d: string, fill: string, w = 4) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const lines = (d: string, c = INK, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
/** Dark outside, broad gold inside it: the sign for "strike". */
const golden = (d: string, fill: string) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="11"/><path d="${d}" fill="${fill}" stroke="${GOLD}" stroke-width="6"/>`;
const DRAW: Record<Thing, string> = {
  claw: golden('M8 10C24 8 40 14 46 26C54 28 58 38 56 56C50 46 48 44 44 44C45 50 43 56 38 60C37 50 34 46 30 44C28 48 24 52 18 52C22 44 20 38 16 34C10 30 8 22 8 10Z', '#8a2b45'),
  sun: golden('M32 6 38 17 50 12 48 25 60 32 48 39 50 52 38 47 32 58 26 47 14 52 16 39 4 32 16 25 14 12 26 17Z', '#FF9A2E') + `<circle cx="32" cy="32" r="9" fill="#FFF3B0"/>`,
  plate: golden('M32 6 54 16 50 44 32 58 14 44 10 16Z', '#8a2b45') + lines('M32 16 27 30 36 34 30 48', '#FFF3B0', 4),
  coal: inked('M14 20 28 8 46 11 57 27 53 48 38 58 19 54 8 38Z', '#3a3345') + lines('M22 20 34 32 30 42 38 50', '#FF7A1A', 4),
  wave: inked('M4 56C4 44 12 44 12 32C18 36 19 42 22 42C22 28 30 26 32 14C38 24 41 30 41 42C45 40 46 36 51 30C52 42 60 45 60 56Z', '#FF7A1A') + inked('M18 56C19 48 26 48 31 38C35 48 45 48 46 56Z', '#FFD23E', 2),
  tail: inked('M4 16C26 14 44 22 48 34L40 32 52 56 62 30 56 33C52 14 30 4 4 4Z', '#c2374a') + lines('M10 10q20 1 34 14', '#f08a8f'),
  breath: inked('M2 32C18 26 24 12 46 14C40 18 40 22 44 22C52 20 58 22 62 30C54 30 52 34 56 38C50 36 48 40 50 46C32 52 20 38 2 32Z', '#FF7A1A') + inked('M14 32C24 28 32 22 44 28C40 30 40 34 44 36C32 42 24 36 14 32Z', '#FFD23E', 2),
};
export const thing = (k: Thing) => art('du-thing', '0 0 64 64', `<g stroke-linecap="round" stroke-linejoin="round">${DRAW[k]}</g>`);
