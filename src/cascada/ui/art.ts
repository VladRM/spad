/** Small drawings of the waterfall for hud and cards: signs of the lines, the crab's face, a wheel. */
import { art } from '../../ui/kit.ts';
export const INK = '#12262b';
const o = (d: string, fill: string, w = 3) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`, line = (d: string, c: string, w: number) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
const both = (f: string) => f + `<g transform="matrix(-1 0 0 1 64 0)">${f}</g>`, at = (x: number, y: number, k: number, what: string, deg = 0) => `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${k})">${what}</g>`;
const EYES = both(line('M22 26L19 13', INK, 7) + line('M22 26L19 14', '#1f9b7c', 3.4) + `<circle cx="18" cy="11" r="8" fill="#fff" stroke="${INK}" stroke-width="2.600"/><circle cx="20" cy="12" r="3.600" fill="${INK}"/>`);
const CLAW = o('M10 44C2 40 0 30 5 24C8 28 11 29 13 28C12 24 13 20 17 18C22 24 21 36 16 44Z', '#17a37c', 2.6);
const BODY = o('M32 23C48 23 58 33 57 44C55 54 45 58 32 58S9 54 7 44C6 33 16 23 32 23Z', '#17a37c', 3.2) + o('M15 46C20 43 44 43 49 46C47 53 40 55 32 55S17 53 15 46Z', '#f3e4bd', 2.2) + o('M32 27L38 31V37L32 41L26 37V31Z', '#ffc02c', 2.2);
export const crab = (cls = '') => art(`cs-crab${cls && ` ${cls}`}`, '0 0 64 64', both(at(-2, 4, 0.9, CLAW)) + EYES + BODY + line('M25 48Q32 53 39 48', INK, 2.6));
export const wheel = (lit = true, cls = '') => { const c = lit ? '#ffc02c' : '#77808a', d = lit ? '#fff0b8' : '#4a545c'; return art(`cs-wheel${lit ? ' lit' : ''}${cls && ` ${cls}`}`, '0 0 64 64', Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45} 32 32)">${o('M28 2H36V13H28Z', c, 2.4)}</g>`).join('') + `<circle cx="32" cy="32" r="21" stroke="${INK}" stroke-width="10"/><circle cx="32" cy="32" r="21" stroke="${c}" stroke-width="5.500"/>` + line('M32 14V50M14 32H50', c, 4) + `<circle cx="32" cy="32" r="7" fill="${d}" stroke="${INK}" stroke-width="2.600"/>`); };
/** The hero from behind, feet at 0,0, about 40 high. */
const MAN = o('M-7 0L-5 -13H5L7 0H2L0 -8L-2 0Z', '#34405c', 2) + o('M-7 -12L-6 -27H6L7 -12Z', '#f6ecd9', 2) + o('M-6 -26H6L9 -6L-9 -6Z', '#e0283a', 2) + `<circle cx="0" cy="-33" r="7" fill="#f6ecd9" stroke="${INK}" stroke-width="2.200"/><path d="M0 -40V-30" stroke="#F27530" stroke-width="3.400"/>`;
const ice = (x0: number, y0: number, x1: number, y1: number) => line(`M${x0} ${y0}L${x1} ${y1}`, INK, 17) + line(`M${x0} ${y0}L${x1} ${y1}`, '#5fdcf2', 11) + line(`M${x0} ${y0 - 2}L${x1} ${y1 - 2}`, '#e6fdff', 3.4);
const DRAW = {
  ramp: ice(20, 92, 98, 40) + at(66, 55, 0.98, MAN), back: ice(100, 92, 22, 40) + at(54, 55, 0.98, MAN), draw: `<g class="cs-m-ramp">${ice(20, 92, 98, 40)}</g>` + at(38, 74, 0.98, MAN),
  jet: ice(60, 104, 60, 62) + at(60, 58, 1, MAN) + line('M34 30L34 14M27 21L34 13L41 21M86 30V14M79 21L86 13L93 21', '#8ff4ff', 4),
  roof: `<g class="cs-m-roof">${ice(26, 46, 94, 46)}</g>` + at(60, 96, 1, MAN) + o('M42 12H78L82 19L78 26H42L38 19Z', '#8a5a36', 3) + line('M46 19H72', '#c08a58', 2.6),
  aside: at(104, 62, 1.7, `<g transform="translate(-34 -32)">${o('M60 20C44 6 22 8 8 24L22 26L16 32L24 34L14 42C30 54 48 52 60 42Z', '#17a37c', 2.4)}${o('M30 18L40 14L46 24L38 28Z', '#ffc02c', 1.8)}</g>`) + at(28, 84, 0.95, MAN),
  under: ice(22, 44, 100, 92) + `<g transform="translate(26 0) rotate(26 30 40) scale(.98)">${both(at(-2, 4, 0.9, CLAW))}${EYES}${BODY}<circle cx="32" cy="49" r="4" fill="${INK}"/></g>`,
  again: ice(16, 30, 78, 62) + `<g class="cs-m-ramp">${ice(100, 66, 44, 98)}</g>` + line('M92 20V44M80 32H104', '#8ff4ff', 6),
};
export type Sign = keyof typeof DRAW; export const SIGNS = Object.keys(DRAW) as Sign[];
/** A small medallion of dark glass with a thin bronze rim. */
export const sign = (what: Sign) => art('cs-sign', '0 0 120 120', `<circle cx="60" cy="60" r="56" fill="#0c2a33" fill-opacity=".95"/><circle cx="60" cy="60" r="56" stroke="${INK}" stroke-width="7"/><circle cx="60" cy="60" r="56" stroke="#c98a35" stroke-width="3.600"/><path d="M15 38A50 50 0 0 1 76 13" stroke="#ffe2a8" stroke-width="2.200"/>${DRAW[what]}`);
