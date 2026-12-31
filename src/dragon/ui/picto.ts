/** The small drawings of the five things that come at the hero, 64 x 64. The moves themselves are drawn by the pictures of the guards (src/garzi/ui/picto.ts). */
import { art } from '../../ui/kit.ts';
import type { Kind } from '../types.ts';

const INK = '#2b2433';
const inked = (d: string, fill: string, w = 4) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const lines = (d: string, c = INK, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const rays = Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36} 32 32)" d="M27 14 32 1 37 14Z" fill="#FFC02C" stroke="${INK}" stroke-width="3"/>`).join('');
const DRAW: Record<Kind, string> = {
  sun: rays + `<circle cx="32" cy="32" r="18" fill="#FFD93E" stroke="${INK}" stroke-width="4"/>` + lines('M22.500 29q3.500-5 7 0M34.500 29q3.500-5 7 0') + inked('M23 36H41Q39 45 32 45T23 36Z', '#a8420f', 2.5),
  coal: inked('M14 20 28 8 46 11 57 27 53 48 38 58 19 54 8 38Z', '#3a3345') + lines('M20 26 30 18M40 20 47 32M18 40 27 46M36 34 42 48', '#6d6480'),
  wave: inked('M4 56C4 44 12 44 12 32C18 36 19 42 22 42C22 28 30 26 32 14C38 24 41 30 41 42C45 40 46 36 51 30C52 42 60 45 60 56Z', '#FF7A1A') + inked('M18 56C19 48 26 48 31 38C35 48 45 48 46 56Z', '#FFD23E', 2),
  tail: inked('M4 16C26 14 44 22 48 34L40 32 52 56 62 30 56 33C52 14 30 4 4 4Z', '#c2374a') + lines('M10 10q20 1 34 14', '#f08a8f'),
  fire: inked('M2 32C18 26 24 12 46 14C40 18 40 22 44 22C52 20 58 22 62 30C54 30 52 34 56 38C50 36 48 40 50 46C32 52 20 38 2 32Z', '#FF7A1A') + inked('M14 32C24 28 32 22 44 28C40 30 40 34 44 36C32 42 24 36 14 32Z', '#FFD23E', 2),
};
export const thing = (k: Kind) => art('dg-thing', '0 0 64 64', `<g stroke-linecap="round" stroke-linejoin="round">${DRAW[k]}</g>`);
