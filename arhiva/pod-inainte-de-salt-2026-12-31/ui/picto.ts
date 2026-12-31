/**
 * The drawings of the road to the dragon: heads of the three young dragon guards, of the great dragon, the pup and the puff, the sun lamp of the bridge; the six small films
 * of the first card (the thing comes, the robot does the move, nothing happens to him); the bridge over the clouds that lights up on the last card. The big moves of the hints are those of the guards.
 */
import { BLADE, burst, clamp, crescent, CYAN, dot, Figure, INK, lerp, PALE, rest, ss, type Hand } from '../../comun/ui/figure.ts';
import { art, h } from '../../ui/kit.ts';

type G = CanvasRenderingContext2D;
const BRONZE = '#C98A35', CRIMSON = '#A3243B', CORAL = '#d8435a', CREAM = '#f6e3c4', GOLD = '#E0A040', SHINE = '#ffe2a0', FIRE = '#FF8A2A', FLAME = '#FFC02C', STONE = '#8a80a0', BRASS = '#B97C2C';

// ───────────────────────── heads and things, 64 x 64
const inked = (d: string, fill: string, w = 4) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const line = (d: string, c = INK, w = 2.6) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
const knob = (x: number, y: number, r = 3.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${BRONZE}" stroke="${INK}" stroke-width="2"/>`;
/** A living eye; (dx, dy) = where it looks. */
const eye = (x: number, y: number, r: number, dx = 0.8, dy = 0.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="2.200"/><circle cx="${x + dx}" cy="${y + dy}" r="${r * 0.52}" fill="${INK}"/><circle cx="${x + dx - r * 0.2}" cy="${y + dy - r * 0.24}" r="${r * 0.18}" fill="#fff"/>`;
/** A small flame standing on (0,0), about 12 wide and 17 high; turned by `a` degrees. */
const tongue = (x: number, y: number, k: number, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${inked('M0 1C-7 0-8-7-3-11C-3-7-1-7 0-8C-2-12 1-15 3-17C3-12 8-9 7-4C7-1 4 1 0 1Z', FIRE, 2)}<path d="M0-1C-4-1-4-5 0-8C1-5 4-4 3-2C3-1 1-1 0-1Z" fill="${FLAME}"/></g>`;
const pearl = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r * 1.75}" fill="#8FF4FF" fill-opacity=".35"/><circle cx="${x}" cy="${y}" r="${r}" fill="#eafdff" stroke="${INK}" stroke-width="3"/>`;
const both = (f: (d: number) => string) => f(-1) + f(1);
/** A horn from the side of the head, `d` = which side. */
const horn = (d: number, x: number, y: number, k = 1) => `<g transform="translate(${32 + d * x} ${y}) scale(${d * k} ${k})">${inked('M-3 6C1-2 6-7 13-9C11-3 10 4 5 9Z', GOLD, 2.6 / k)}</g>`;
/** What the guards of the dragon look like: young dragons. */
const SMALL = {
  // Eager and thin, the golden helmet with the sun on it is far too big for him.
  lance: inked('M26 46L24 63H40L38 46Z', CRIMSON, 3) + line('M32 54V62', CREAM, 6) + both((d) => inked(`M${32 + d * 10} 33L${32 + d * 25} 34L${32 + d * 18} 39L${32 + d * 23} 46L${32 + d * 9} 45Z`, GOLD, 2.6))
    + inked('M18 27C18 18 46 18 46 27C46 38 45 43 43 47C43 56 38 60 32 60S21 56 21 47C19 43 18 38 18 27Z', CORAL, 3.5) + '<ellipse cx="32" cy="49.500" rx="9" ry="7.500" fill="' + CREAM + '"/>'
    + both((d) => eye(32 + d * 7.5, 37, 6.500, -d * 0.4, -0.4)) + [29, 35].map((x) => `<circle cx="${x}" cy="47" r="1.300" fill="${INK}"/>`).join('') + inked('M26 51Q32 58.500 38 51Z', CRIMSON, 2) + '<path d="M28.500 51.500L30.500 54L32 51.500Z" fill="#fff"/>'
    + '<g transform="rotate(-10 32 24)">' + both((d) => line(`M${32 + d * 1} 6L${32 + d * 12} 3M${32 + d * 2} 8L${32 + d * 11} 11`, INK, 5) + line(`M${32 + d * 1} 6L${32 + d * 12} 3M${32 + d * 2} 8L${32 + d * 11} 11`, FLAME, 2)) + line('M32 7V-1', INK, 5) + line('M32 7V-1', FLAME, 2)
    + inked('M9 26C9 2 55 2 55 26Z', GOLD, 3.5) + '<circle cx="32" cy="9" r="6" fill="' + SHINE + '" stroke="' + INK + '" stroke-width="2.600"/>' + line('M15 20C17 14 21 11 24 10', SHINE, 3) + inked('M3 23H61L59 30H5Z', GOLD, 3) + knob(11, 26.5, 2.4) + knob(32, 26.5, 2.4) + knob(53, 26.5, 2.4) + '</g>',
  // Small and round, cheeks full of the next flame.
  bow: both((d) => horn(d, 12, 13, 0.9)) + inked('M32 10C47 10 53 20 53 31C62 35 62 52 49 54C45 59 39 60 32 60S19 59 15 54C2 52 2 35 11 31C11 20 17 10 32 10Z', CORAL)
    + line('M17 24C19 18 23 16 27 15', '#ff8d9a', 3) + inked('M25 13L28 6L32 12L36 6L39 13Z', GOLD, 2.4) + both((d) => eye(32 + d * 9.5, 27, 6.800, -d * 1.6, 1.4) + line(`M${32 + d * 15} 17L${32 + d * 6} 19`, INK, 2.6))
    + both((d) => `<ellipse cx="${32 + d * 17}" cy="43" rx="9.500" ry="8.500" fill="#ee6a76"/>` + line(`M${32 + d * 11} 37Q${32 + d * 25} 36 ${32 + d * 25} 47`, '#ff9aa5', 2.4))
    + [29, 35].map((x) => `<circle cx="${x}" cy="38" r="1.300" fill="${INK}"/>`).join('') + tongue(32, 61, 0.95) + `<ellipse cx="32" cy="46" rx="5.500" ry="4.200" fill="${CRIMSON}" stroke="${INK}" stroke-width="2.600"/>`,
  // Stout, only his eyes and horns over the rim of the bell he wears.
  hammer: both((d) => horn(d, 16, 10)) + inked('M32 7C48 7 54 17 53 36H11C10 17 16 7 32 7Z', CRIMSON) + line('M17 18C19 14 23 12 27 11', CORAL, 3) + inked('M28 8L32 1L36 8Z', GOLD, 2.4)
    + both((d) => eye(32 + d * 9.5, 22, 6.500, -d * 0.6, 0.6) + line(`M${32 + d * 17} 13L${32 + d * 4} 16`, INK, 3.4))
    + inked('M13 33H51C53 44 55 52 61 56H3C9 52 11 44 13 33Z', BRONZE, 3.5) + inked('M2 55H62V62H2Z', '#9a6526', 3.5) + line('M17 38C16 45 14 49 11 52', SHINE, 3) + line('M13 45H51', '#8a561f', 2.6) + knob(22, 45, 2.6) + knob(32, 45, 2.6) + knob(42, 45, 2.6)
    + inked('M8 31H56V37H8Z', GOLD, 3) + both((d) => inked(`M${32 + d * 12} 29C${32 + d * 22} 29 ${32 + d * 22} 40 ${32 + d * 17} 39C${32 + d * 12} 40 ${32 + d * 11} 35 ${32 + d * 12} 29Z`, CORAL, 2.6)),
};
/** The great dragon from the front: golden horns and gem, crimson plates, a cross but funny look, fire in the throat. */
const FLYER = both((d) => `<g transform="translate(32 0) scale(${d} 1)">${inked('M10 20C14 8 21 4 31 1C28 7 29 13 23 22Z', GOLD, 3)}${line('M16 14C19 9 23 7 26 5', SHINE, 2)}${inked('M18 29C24 24 28 24 31 24C28 29 28 34 21 37Z', GOLD, 2.8)}${inked('M17 39L29 41L19 48Z', CRIMSON, 2.8)}</g>`)
  + inked('M19 46C20 60 26 62 32 62S44 60 45 46Z', CREAM, 3) + `<path d="M21 46H43C41 55 36 56 32 56S23 55 21 46Z" fill="#5a1222" stroke="${INK}" stroke-width="2.600"/><path d="M25 52Q32 46 39 52Q36 55 32 55T25 52Z" fill="${FLAME}"/>`
  + inked('M32 11C43 11 52 19 52 30C52 37 47 39 44 44C42 49 38 50 32 50S22 49 20 44C17 39 12 37 12 30C12 19 21 11 32 11Z', CRIMSON, 3.5) + '<path d="M23 38C23 33 41 33 41 38C43 46 38 47 32 47S21 46 23 38Z" fill="' + CORAL + '"/>'
  + '<path d="M22 47L25.500 53L28 48Z M42 47L38.500 53L36 48Z" fill="#fff" stroke="' + INK + '" stroke-width="1.400"/>' + both((d) => `<ellipse cx="${32 + d * 4}" cy="42" rx="1.700" ry="2.200" fill="${INK}"/>`)
  + both((d) => eye(32 + d * 10, 29, 7, -d * 2, 1.2)) + both((d) => inked(`M${32 + d * 2} 27L${32 + d * 20} 17L${32 + d * 19} 23L${32 + d * 4} 31Z`, CRIMSON, 2.8) + line(`M${32 + d * 8} 22L${32 + d * 17} 17.500`, CORAL, 2))
  + inked('M32 7L39 16L32 27L25 16Z', GOLD, 2.8) + '<path d="M32 11L35 16L32 21L29 16Z" fill="' + SHINE + '"/>';
/** The pup: a round baby dragon with little wings, big eyes, a piece of the sun's light in his arms. */
const BUG = both((d) => `<g transform="translate(32 0) scale(${d} 1)">${inked('M13 30C18 14 27 12 31 16C28 20 32 24 29 27C25 26 27 33 22 32C19 31 19 37 14 37Z', GOLD, 2.8)}${line('M16 29C20 22 24 19 28 18', CRIMSON, 2)}${inked('M7 14C8 8 11 4 15 2C16 7 16 12 14 16Z', GOLD, 2.4)}</g>`)
  + inked('M32 9C45 9 52 19 51 31C55 46 46 59 32 59S9 46 13 31C12 19 19 9 32 9Z', CORAL) + line('M19 20C21 16 24 14 28 13', '#ff8d9a', 3) + inked('M20 45C24 38 40 38 44 45C44 54 38 57 32 57S20 54 20 45Z', CREAM, 2.4)
  + both((d) => eye(32 + d * 8.5, 24, 7.800, -d * 0.6, 1)) + [29.5, 34.5].map((x) => `<circle cx="${x}" cy="34" r="1.200" fill="${INK}"/>`).join('') + line('M28 37Q32 40.500 36 37', INK, 2)
  + pearl(32, 49, 8) + both((d) => line(`M${32 + d * 18} 40Q${32 + d * 16} 53 ${32 + d * 8} 52`, INK, 7) + line(`M${32 + d * 18} 40Q${32 + d * 16} 53 ${32 + d * 8} 52`, CORAL, 3.4));
/** The puff: blown up like a ball, cheeks full, flames out to both sides. */
const SPIDER = both((d) => tongue(32 + d * 18, 45, 1, d * 84) + tongue(32 + d * 17, 52, 0.75, d * 112) + tongue(32 + d * 17, 37, 0.75, d * 62)) + both((d) => horn(d, 9, 9, 0.8))
  + inked('M32 8C47 8 55 20 55 33C55 49 45 59 32 59S9 49 9 33C9 20 17 8 32 8Z', CORAL) + inked('M19 47C22 43 42 43 45 47C42 54 37 56.500 32 56.500S22 54 19 47Z', CREAM, 2.4)
  + both((d) => eye(32 + d * 8, 21, 5.500, -d * 0.8, 0.6) + line(`M${32 + d * 14} 12L${32 + d * 4} 15`, INK, 2.8)) + both((d) => `<ellipse cx="${32 + d * 13}" cy="36" rx="9.500" ry="8.500" fill="#ee6a76" stroke="${INK}" stroke-width="2.400"/>` + line(`M${32 + d * 9} 31Q${32 + d * 17} 29 ${32 + d * 19} 36`, '#ff9aa5', 2.4))
  + `<circle cx="32" cy="38.500" r="4.600" fill="${FLAME}" stroke="${INK}" stroke-width="2.800"/>` + inked('M26 56L28 62L32 59L36 62L38 56Z', GOLD, 2);
export type Pic = keyof typeof SMALL | 'dragon' | 'pup' | 'puff';
export const pic = (p: Pic) => art('gz-face dr-pic', '0 0 64 64', p === 'dragon' ? FLYER : p === 'pup' ? BUG : p === 'puff' ? SPIDER : SMALL[p]);

/** A sun lamp of the bridge (a bronze ring with a round glass) that fills with light, `k` 0..1. */
export function lamp(k: number) {
  const body = (on: boolean) => { const metal = on ? BRONZE : '#6b6a80';
    return `${inked('M17 40H23L24 56H16Z', on ? '#4a4d60' : '#3a3f63', 3)}${inked('M10 55H30L33 61H7Z', metal, 3)}${[0, 1, 2, 3, 4].map((i) => `<path d="M16 10L20 3L24 10Z" transform="rotate(${(i - 2) * 45} 20 27)" fill="${metal}" stroke="${INK}" stroke-width="2.500"/>`).join('')}<circle cx="20" cy="27" r="17" fill="${metal}" stroke="${INK}" stroke-width="3"/><circle cx="20" cy="27" r="11" fill="${on ? '#8FF4FF' : '#2c3568'}" stroke="${INK}" stroke-width="3"/>${on ? '<ellipse cx="18" cy="24" rx="6" ry="5" fill="#fff" fill-opacity=".8"/>' : '<path d="M13.500 25C14 22 16 20 19 19.500" stroke="#5560a0" stroke-width="2"/>'}`; };
  const e = h('span', 'dr-lamp', art('', '0 0 40 62', body(false)), art('dr-lit', '0 0 40 62', body(true))); e.style.setProperty('--k', String(clamp(k))); return e;
}

// ───────────────────────── the picture beside the big word, on the road: a bronze medallion with the hero and the very thing that comes
const o = (d: string, fill: string, w = 2.6) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const disc = (x: number, y: number, r: number, fill: string, w = 2.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${w ? ` stroke="${INK}" stroke-width="${w}"` : ''}/>`;
/** The hero from behind, as on the road; his feet at 0,0, about 50 high. */
function hero(tuck: boolean) {
  const leg = (d: number) => tuck ? o(`M${d * 3} -13Q${d * 15} -14 ${d * 14} -6L${d * 8} -3Q${d * 7} -8 ${d * 2} -8Z`, '#f1e6d2') + disc(d * 12, -5, 4.2, '#2a2740') : o(`M${d * 2} -14H${d * 9}L${d * 10} -3H${d * 3}Z`, '#f1e6d2') + o(`M${d * 2} -4H${d * 11}V1H${d * 2}Z`, '#2a2740', 2);
  return leg(-1) + leg(1) + o('M-10 -27Q0 -31 10 -27L8 -12Q0 -8 -8 -12Z', '#f1e6d2') + disc(0, -14, 2.6, '#8FF4FF', 1.4)
    + o('M-9 -28C-18 -28 -27 -23 -33 -15C-25 -18 -21 -14 -15 -17C-10 -16 -5 -19 1 -22C6 -24 9 -26 8 -28Z', '#e0283a') + '<path d="M-10 -25C-17 -24 -22 -21 -26 -18" stroke="#ff6d72" stroke-width="2"/>'
    + disc(0, -40, 13.5, '#f6ecd9', 2.8) + '<path d="M-10 -36Q0 -29 10 -36" stroke="#c9b99c" stroke-width="2"/>' + o('M-4 -54H4L3.500 -38H-3.500Z', '#F27530', 2.2) + [-1, 1].map((d) => disc(d * 13.5, -39, 5, '#F27530', 2.2) + disc(d * 13.5, -39, 2, '#8FF4FF', 0)).join('');
}
const at = (x: number, y: number, k: number, what: string, cls = '') => `<g transform="translate(${x} ${y}) scale(${k})"><g${cls ? ` class="${cls}"` : ''}>${what}</g></g>`;
/** The pup: a round baby dragon, big eyes, the light in his arms. */
const FOE = both((d) => `<g transform="scale(${d} 1)">${o('M12 -6C18 -30 32 -32 38 -24C33 -20 37 -14 32 -11C28 -13 30 -4 24 -5C22 -5 23 1 15 2Z', GOLD)}<path d="M16 -8C21 -18 27 -22 34 -23" stroke="${CRIMSON}" stroke-width="2"/>${o('M7 -17C8 -24 11 -28 16 -30C17 -25 16 -19 13 -14Z', GOLD, 2.2)}</g>`)
  + o('M0 -21C13 -21 20 -12 19 0C23 14 14 26 0 26S-23 14 -19 0C-20 -12 -13 -21 0 -21Z', CORAL, 2.8) + o('M-12 12C-8 4 8 4 12 12C11 21 6 24 0 24S-11 21 -12 12Z', CREAM, 1.8)
  + both((d) => disc(d * 7.8, -8, 7.2, '#fff', 2) + disc(d * 6.6, -7, 3.6, INK, 0) + disc(d * 6.6 - 1.2, -8.6, 1.2, '#fff', 0) + disc(d * 2.4, 1.5, 1, INK, 0))
  + '<circle cx="0" cy="15" r="15" fill="#8FF4FF" opacity=".35"/>' + disc(0, 15, 8.5, '#f2feff', 2.4) + both((d) => `<path d="M${d * 17} 5Q${d * 14} 20 ${d * 8} 18" stroke="${INK}" stroke-width="7"/><path d="M${d * 17} 5Q${d * 14} 20 ${d * 8} 18" stroke="${CORAL}" stroke-width="3.400"/>`);
/** His sword, hilt at 0,0, pointing up and to the right. */
const BLADE_D = 'M7 -10L58 -56L71 -71L56 -59L3 -14Z';
const SABRE = `<path d="${BLADE_D}" stroke="#58dcf5" stroke-width="11" opacity=".45"/>` + o(BLADE_D, '#dffcff', 2) + `<path d="M7 -13L60 -61" stroke="#fff" stroke-width="2.200"/>` + `<path d="M-9 9L2 -3" stroke="${INK}" stroke-width="10"/><path d="M-9 9L2 -3" stroke="#6b3f2a" stroke-width="5.500"/><path d="M-4 -17Q3 -12 6 -8T16 2" stroke="${INK}" stroke-width="9"/><path d="M-4 -17Q3 -12 6 -8T16 2" stroke="#e0a24a" stroke-width="4.500"/>` + disc(-10, 10, 4.4, '#e0a24a', 2.2) + disc(6, -8, 2.6, '#8FF4FF', 1.2);
/** The sun wheel: a bronze rim with triangular rays for teeth, spokes, a golden hub; nothing on it looks back. */
const rays = (cx: number, r: number, tip: number, c: string) => Array.from({ length: 8 }, (_, i) => `<path d="M${r} -8L${tip} 0L${r} 8Z" transform="translate(${cx} 0) rotate(${i * 45 + 12})" fill="${c}" stroke="${INK}" stroke-width="2.600"/>`).join('');
const spokes = [0, 1, 2, 3].map((i) => `<path d="M-19 0H19" transform="translate(-1 0) rotate(${i * 45 + 12})" stroke="${INK}" stroke-width="7.500"/>`).join('') + [0, 1, 2, 3].map((i) => `<path d="M-20 0H20" transform="translate(-1 0) rotate(${i * 45 + 12})" stroke="${BRASS}" stroke-width="3.800"/>`).join('');
const SUNWHEEL = rays(3, 22, 32, '#8a561f') + rays(-1, 22, 33, FLAME) + `<circle cx="-1" cy="0" r="21.500" stroke="${INK}" stroke-width="10.500"/><circle cx="-1" cy="0" r="21.500" stroke="${BRASS}" stroke-width="6"/>` + spokes
  + disc(-1, 0, 8, GOLD, 2.6) + disc(-1, 0, 3.4, SHINE, 1.4) + '<path d="M-21 -9A22 22 0 0 1 -7 -21" stroke="#ffe2a8" stroke-width="2.400"/>';
/** The spire fallen across the road: the broken foot, the dark shaft, bronze bands, the golden tip. */
const SPIRE = o('M17 88L28 86L84 91V103L28 108L16 105L22 101L14 97L21 94Z', STONE, 3) + '<path d="M31 90L81 93.500" stroke="#b9b0cc" stroke-width="3"/><path d="M31 101L81 99.500" stroke="#575070" stroke-width="2.500"/>'
  + [[28, 85, 109], [54, 87.5, 106.5], [78, 89, 105]].map(([x, a, b]) => o(`M${x} ${a}H${x! + 8}V${b}H${x}Z`, BRONZE, 2.6)).join('') + o('M86 89L112 97L86 105Z', FLAME, 2.8) + '<path d="M89 93.500L104 97" stroke="#fff1c0" stroke-width="2"/>';
/** A planet of the orrery with its ring, sitting on the beam. */
const planet = (x: number, y: number, r: number, c: string) => disc(x, y, r, c, 2.6) + `<path d="M${x - r * 0.6} ${y - r * 0.35}Q${x - r * 0.35} ${y - r * 0.7} ${x + r * 0.1} ${y - r * 0.68}" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>`
  + `<g transform="rotate(-10 ${x} ${y})"><path d="M${x - r * 1.5} ${y}Q${x} ${y + r * 0.9} ${x + r * 1.5} ${y}" stroke="${INK}" stroke-width="6"/><path d="M${x - r * 1.5} ${y}Q${x} ${y + r * 0.9} ${x + r * 1.5} ${y}" stroke="${FLAME}" stroke-width="2.800"/></g>`;
/** A gear at the end of the beam. */
const cog = (x: number, y: number, r: number) => Array.from({ length: 8 }, (_, i) => `<path d="M-2.500 ${-r - 3.5}H2.500V${-r + 1}H-2.500Z" transform="translate(${x} ${y}) rotate(${i * 45})" fill="${BRONZE}" stroke="${INK}" stroke-width="2"/>`).join('') + disc(x, y, r, BRONZE, 2.4) + disc(x, y, r * 0.35, SHINE, 1.6);
/** The arm of the orrery: a level beam with three ringed planets between two geared posts, empty below. */
const ORRERY = [15, 105].map((x) => o(`M${x - 4} 46H${x + 4}L${x + 5.500} 90H${x - 5.500}Z`, '#6f6884', 2.6)).join('') + o('M15 45H105V53H15Z', BRONZE, 3) + '<path d="M20 47.500H100" stroke="#ffe2a8" stroke-width="2"/>'
  + [34, 60, 86].map((x) => o(`M${x - 2.5} 34H${x + 2.500}V46H${x - 2.5}Z`, BRASS, 2) + o(`M${x - 5} 43H${x + 5}V55H${x - 5}Z`, BRASS, 2.4)).join('') + planet(34, 32, 8, '#a9abc0') + planet(60, 27, 12, GOLD) + planet(86, 32, 8, '#b8603f') + cog(15, 49, 8) + cog(105, 49, 8);
/** The golden fire of the great dragon, parted by the shield. */
const PARTED = both((d) => `<g transform="translate(60 0) scale(${d} 1)">${o('M0 26C12 16 30 17 40 30C47 39 49 47 57 49C51 55 54 62 49 64C50 72 45 77 49 87C38 84 35 76 37 68C40 54 33 36 0 33Z', FIRE, 2.6)}<path d="M4 27C18 21 32 27 40 40C44 49 43 58 44 70C39 62 40 52 35 43C28 32 16 29 4 30Z" fill="${FLAME}"/></g>`)
  + o('M60 7C65 14 69 17 66 25L60 29L54 25C51 17 55 14 60 7Z', FLAME, 2.4);
/** The light-blue round shield before him. */
const SHIELD = '<circle cx="60" cy="61" r="33" fill="#58dcf5" fill-opacity=".45"/>' + `<circle cx="60" cy="61" r="33" stroke="${INK}" stroke-width="8"/><circle cx="60" cy="61" r="33" stroke="#8FF4FF" stroke-width="4.500"/><circle cx="60" cy="61" r="25" stroke="#e9feff" stroke-width="2" opacity=".8"/><path d="M36 50Q42 37 54 34" stroke="#fff" stroke-width="3.500"/>`;
const PICTURE = {
  strike: at(70, 53, 1.02, FOE, 'dr-p-foe') + at(27, 98, 1, SABRE, 'dr-p-swing'),
  side: at(39, 52, 0.96, SUNWHEEL, 'dr-p-rock') + '<path d="M13 99Q20 89 30 95Q38 88 48 96Q58 90 68 99Z" fill="#c9bfd8" opacity=".55"/>' + at(87, 109, 1.04, hero(false), 'dr-p-step'),
  jump: '<ellipse cx="62" cy="107" rx="40" ry="4" fill="#050818" opacity=".6"/>' + SPIRE + at(61, 76, 1.18, hero(true), 'dr-p-jump'),
  duck: ORRERY + at(60, 103, 1, `<g transform="scale(1.22 .86)">${hero(true)}</g>`, 'dr-p-duck'),
  shield: PARTED + SHIELD + at(60, 109, 1.02, hero(false), 'dr-p-shield'),
};
export type Shown = keyof typeof PICTURE;
export const SHOWN = Object.keys(PICTURE) as Shown[];
export const picture = (what: Shown) => art('dr-medal', '0 0 120 120', `<circle cx="60" cy="60" r="57" fill="#0d1236" fill-opacity=".9"/><circle cx="60" cy="60" r="56" stroke="${INK}" stroke-width="7"/><circle cx="60" cy="60" r="56" stroke="#c98a35" stroke-width="4"/><path d="M14 40A50 50 0 0 1 78 13" stroke="#ffe2a8" stroke-width="2.400"/><circle cx="60" cy="60" r="50" stroke="${what === 'strike' ? '#58dcf5' : '#e0a24a'}" stroke-opacity=".35" stroke-width="2"/>${PICTURE[what]}`);

// ───────────────────────── the films of the first card
export type Lesson = 'side' | 'jump' | 'duck' | 'shield' | 'slash' | 'special';
/** Seconds of one round; when it touches (or is touched). Units as in Figure; the picture is WIDE x WIDE. */
const LONG = 2.6, T = 0.5, WIDE = 2.62, FLOOR = 0.26, REST = rest(), RAD = Math.PI / 180;
const noise = (n: number) => { const s = Math.sin(n * 127.1) * 43758.55; return s - Math.floor(s) - 0.5; };
function rod(g: G, c: string, w: number, edge: number, ...p: number[]) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); if (edge) { g.strokeStyle = INK; g.lineWidth = w + edge; g.stroke(); } g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
function hex(g: G, x: number, y: number, r: number, a: number, front: boolean) {
  g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * Math.PI / 3) * r, y + Math.sin(i * Math.PI / 3) * r); g.closePath();
  g.globalAlpha = a * (front ? 1 : 0.4); if (front) { for (const [c, w] of [[INK, 0.15], [CYAN, 0.09], [PALE, 0.035]] as const) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); } } else { g.fillStyle = CYAN; g.fill(); } g.globalAlpha = 1;
}
function halo(g: G, x: number, y: number, r: number, a: number, c: string) { if (a <= 0) return; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c + '00'); g.globalAlpha = a; g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1; }
function shape(g: G, c: string, edge: number, path: () => void) { g.beginPath(); path(); g.closePath(); if (edge) { g.strokeStyle = INK; g.lineWidth = edge; g.stroke(); } g.fillStyle = c; g.fill(); }
function poly(g: G, c: string, edge: number, ...p: number[]) { shape(g, c, edge, () => { for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); }); }
/** The sun wheel, matte and faceless; `turn` rolls it. */
function wheel(g: G, turn: number) {
  const teeth = (c: string) => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; poly(g, c, 0.07, Math.cos(a - 0.25) * 0.33, Math.sin(a - 0.25) * 0.33, Math.cos(a) * 0.5, Math.sin(a) * 0.5, Math.cos(a + 0.25) * 0.33, Math.sin(a + 0.25) * 0.33); } };
  g.save(); g.translate(0.07, 0); g.rotate(turn); teeth('#8a561f'); g.restore();
  g.save(); g.rotate(turn); teeth(FLAME);
  const rim = () => { g.beginPath(); g.arc(0, 0, 0.32, 0, 7); g.strokeStyle = INK; g.lineWidth = 0.17; g.stroke(); g.strokeStyle = BRASS; g.lineWidth = 0.1; g.stroke(); };
  rim(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4, x = Math.cos(a) * 0.28, y = Math.sin(a) * 0.28; rod(g, BRASS, 0.055, 0.05, -x, -y, x, y); }
  dot(g, GOLD, 0, 0, 0.125, 0.04); dot(g, SHINE, 0, 0, 0.05, 0.02);
  g.restore(); g.beginPath(); g.arc(0, 0, 0.34, 1.7, 2.9); g.strokeStyle = '#ffe2a8'; g.lineWidth = 0.03; g.stroke();
}
/** The fallen spire: the broken foot at 0, the golden tip past `long`. */
function spire(g: G, long: number, r: number) {
  poly(g, STONE, 0.08, -0.04, r, long, r * 0.75, long, -r * 0.75, -0.04, -r, 0.07, -r * 0.5, -0.08, -r * 0.1, 0.06, r * 0.35);
  rod(g, '#b9b0cc', 0.04, 0, r * 0.9, r * 0.5, long * 0.92, r * 0.38); rod(g, '#575070', 0.035, 0, r * 0.9, -r * 0.5, long * 0.92, -r * 0.4);
  for (const k of [0.26, 0.68]) { const h = r * (1.18 - k * 0.25); poly(g, BRONZE, 0.055, long * k - 0.045, -h, long * k + 0.045, -h, long * k + 0.045, h, long * k - 0.045, h); }
  poly(g, FLAME, 0.065, long, r, long * 1.45, 0, long, -r); rod(g, '#fff1c0', 0.03, 0, long * 1.07, r * 0.35, long * 1.27, r * 0.08);
}
/** The arm of the orrery, from 0 to 1 along x, the beam at 0: three ringed planets, a gear at each end. */
function orrery(g: G) {
  rod(g, BRONZE, 0.11, 0.07, -0.16, 0, 1.16, 0); rod(g, SHINE, 0.025, 0, -0.14, 0.025, 1.14, 0.025);
  for (const [x, r, c] of [[0.15, 0.13, '#a9abc0'], [0.5, 0.18, GOLD], [0.85, 0.13, '#b8603f']] as const) {
    const y = 0.15 + r; rod(g, BRASS, 0.05, 0.05, x, 0, x, y - r); dot(g, c, x, y, r, 0.05); rod(g, '#ffffff90', 0.025, 0, x - r * 0.55, y + r * 0.35, x - r * 0.1, y + r * 0.65);
    g.beginPath(); g.moveTo(x - r * 1.5, y + 0.02); g.quadraticCurveTo(x, y - r * 0.9, x + r * 1.5, y + 0.02); g.strokeStyle = INK; g.lineWidth = 0.07; g.stroke(); g.strokeStyle = FLAME; g.lineWidth = 0.032; g.stroke();
    poly(g, BRASS, 0.045, x - 0.06, -0.08, x + 0.06, -0.08, x + 0.06, 0.08, x - 0.06, 0.08);
  }
  for (const x of [-0.16, 1.16]) { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rod(g, BRONZE, 0.055, 0.04, x + Math.cos(a) * 0.09, Math.sin(a) * 0.09, x + Math.cos(a) * 0.17, Math.sin(a) * 0.17); } dot(g, BRONZE, x, 0, 0.12, 0.045); dot(g, SHINE, x, 0, 0.045, 0.025); }
}
/** A ball of the dragon's fire at 0,0, its tail towards +x. */
function fire(g: G, r: number, t: number) {
  const w = Math.sin(t * 23) * r * 0.18, blob = (c: string, k: number, edge: number) => shape(g, c, edge, () => { g.moveTo(0, r * k); g.quadraticCurveTo(r * 1.1 * k, r * 1.2 * k, r * 2.6 * k, r * 0.7 * k + w); g.quadraticCurveTo(r * 1.6 * k, r * 0.25 * k, r * 3.1 * k, -w); g.quadraticCurveTo(r * 1.6 * k, -r * 0.3 * k, r * 2.4 * k, -r * 0.8 * k - w); g.quadraticCurveTo(r * 1.1 * k, -r * 1.2 * k, 0, -r * k); g.bezierCurveTo(-r * 1.33 * k, -r * k, -r * 1.33 * k, r * k, 0, r * k); });
  halo(g, 0, 0, r * 2.4, 0.5 * g.globalAlpha, '#ffb02c'); blob(FIRE, 1, 0.07); blob(FLAME, 0.68, 0); blob('#fff1c0', 0.36, 0);
}
/** The round light-blue shield: its glow behind him, its rim before him. */
function disc2(g: G, x: number, y: number, r: number, a: number, front: boolean) {
  g.beginPath(); g.arc(x, y, r, 0, 7); g.globalAlpha = a * (front ? 1 : 0.4);
  if (front) { for (const [c, w] of [[INK, 0.14], [CYAN, 0.085], [PALE, 0.03]] as const) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); } g.beginPath(); g.arc(x, y, r * 0.78, 0, 7); g.strokeStyle = PALE; g.lineWidth = 0.02; g.stroke(); } else { g.fillStyle = CYAN; g.fill(); }
  g.globalAlpha = 1;
}
/** A young dragon's head (the guard in the bell) at 0,0; `dizzy`: the bell is gone and he does not like it. */
function imp(g: G, dizzy: boolean) {
  for (const d of [-1, 1]) poly(g, GOLD, 0.06, d * 0.17, 0.13, d * 0.4, 0.3, d * 0.26, 0.02);
  dot(g, CRIMSON, 0, 0, 0.26, 0.07, 0.24);
  for (const d of [-1, 1]) { dot(g, '#fff', d * 0.11, 0.05, 0.085, 0.03); dot(g, INK, d * 0.1, 0.045, dizzy ? 0.022 : 0.043, 0); rod(g, INK, 0.035, 0, d * 0.03, dizzy ? 0.19 : 0.12, d * 0.21, dizzy ? 0.14 : 0.18); }
  if (dizzy) dot(g, INK, 0, -0.12, 0.045, 0); else for (const d of [-1, 1]) dot(g, INK, d * 0.04, -0.09, 0.016, 0);
}
/** The bronze bell the last guard wears as armour. */
function bell(g: G) {
  shape(g, BRONZE, 0.07, () => { g.moveTo(-0.44, -0.3); g.quadraticCurveTo(-0.3, -0.2, -0.3, 0.08); g.quadraticCurveTo(-0.29, 0.3, 0, 0.3); g.quadraticCurveTo(0.29, 0.3, 0.3, 0.08); g.quadraticCurveTo(0.3, -0.2, 0.44, -0.3); });
  rod(g, '#9a6526', 0.11, 0.06, -0.46, -0.32, 0.46, -0.32); rod(g, GOLD, 0.08, 0.05, -0.29, 0.22, 0.29, 0.22); g.beginPath(); g.arc(0.02, 0.02, 0.22, 2.1, 3.6); g.strokeStyle = SHINE; g.lineWidth = 0.045; g.stroke(); rod(g, '#8a561f', 0.03, 0, -0.31, -0.11, 0.31, -0.11); for (const x of [-0.18, 0, 0.18]) dot(g, SHINE, x, -0.11, 0.032, 0.022);
}
/** A pup from the front: little wings, big eyes, a piece of the light in his arms (`light`: he still has it). */
function flyer(g: G, t: number, light: boolean) {
  for (const d of [-1, 1]) { g.save(); g.scale(d, 1); g.translate(0.2, 0.08); g.rotate(Math.sin(t * 24) * 0.25); poly(g, GOLD, 0.06, 0, 0.02, 0.16, 0.26, 0.36, 0.22, 0.3, 0.12, 0.34, 0.03, 0.2, 0.03, 0.16, -0.08, 0.02, -0.08); g.restore(); poly(g, GOLD, 0.05, d * 0.08, 0.25, d * 0.2, 0.42, d * 0.2, 0.2); dot(g, CORAL, d * 0.12, -0.27, 0.09, 0.05, 0.06); }
  dot(g, CORAL, 0, 0.02, 0.29, 0.07); dot(g, CREAM, 0, -0.13, 0.17, 0, 0.11);
  for (const d of [-1, 1]) { dot(g, '#fff', d * 0.11, 0.09, 0.1, 0.03); dot(g, INK, d * 0.1, light ? 0.08 : 0.1, light ? 0.048 : 0.025, 0); }
  if (light) { const a = g.globalAlpha; halo(g, 0, -0.18, 0.4, 0.7 * a, '#8ff4ff'); g.globalAlpha = a; dot(g, '#eafdff', 0, -0.18, 0.12, 0.04); } for (const d of [-1, 1]) rod(g, CORAL, 0.06, 0.05, d * 0.27, 0, d * (light ? 0.13 : 0.42), light ? -0.18 : 0.2);
}
export class RoadFilm {
  readonly el: HTMLCanvasElement; private readonly g: G; private readonly fig: Figure; private readonly p = rest();
  constructor(private readonly what: Lesson, private readonly hand: Hand = 'right') { this.el = h('canvas', 'dr-film'); this.el.width = this.el.height = 320; this.el.setAttribute('aria-hidden', 'true'); this.g = this.el.getContext('2d')!; this.fig = new Figure(this.g, 'robot', 'right'); }
  draw(t: number) {
    const { g, el, what, p } = this, k = t / LONG % 1, s = el.width / WIDE, m = this.hand === 'left' ? -1 : 1;
    // A left-hander sees the whole film the other way round.
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, el.width, el.height); g.setTransform(s * m, 0, 0, -s, el.width / 2, el.height - FLOOR * s); g.lineCap = g.lineJoin = 'round';
    const go = ss(T - 0.2, T - 0.08, k) * (1 - ss(T + 0.14, T + 0.26, k)), run = 1 - go;
    Object.assign(p, REST); p.happy = k > T + 0.03; p.wind = -0.35 - 0.25 * Math.sin(t * 9); p.spread = 0.25; p.y = Math.abs(Math.sin(t * 8)) * 0.045 * run;
    const cast = (w: number) => { g.globalAlpha = 0.4; dot(g, '#050818', p.x, 0, w * (1 - p.y * 0.35), 0, 0.075); g.globalAlpha = 1; };
    // What flies or crawls in comes slowly into the picture, then rushes past him.
    const past = (u: number, v: number) => u < -1 ? v * (1 + (-1 - u) * 0.25) : -u * v;
    switch (what) {
      case 'side': {
        const x = 0.42; p.x = lerp(x, -0.62, go); p.lean = -Math.sin(go * Math.PI) * 0.3; p.spread = 0.25 + Math.sin(go * Math.PI) * 0.7; p.y += Math.sin(go * Math.PI) * 0.1;
        // Down his lane: small and far at first, big when it gets where he stood, then out of the picture.
        const u = clamp(k / T), a = clamp((k - T) / 0.22), size = lerp(0.5, 1, u * u) + a * 0.45, bx = lerp(1.04, x + 0.08, u) + a * 0.2, by = lerp(1.5, 0.43, u * u) - a * 0.75;
        const roll = () => { g.save(); g.globalAlpha = ss(0.02, 0.1, k) * (1 - ss(0.45, 1, a)); g.translate(bx, by + Math.abs(Math.sin(t * 9)) * 0.03); g.scale(size, size); wheel(g, -t * 5); g.restore(); };
        const near = k > T - 0.08; if (!near) roll(); cast(0.42); this.fig.draw(p, t); if (near) roll();
        break;
      }
      case 'jump': {
        const u = (k - T) / 0.17; p.y += 0.66 * clamp(1 - u * u); p.tuck = clamp(1.2 - u * u); p.spread = 0.25 + p.tuck * 0.5; cast(0.42);
        this.fig.draw(p, t); g.save(); g.globalAlpha = ss(0, 0.06, k); g.translate(past(u, 1.05) - 0.3, 0.19); spire(g, 0.7, 0.2); g.restore();
        break;
      }
      case 'duck': {
        const u = (k - T) / 0.17; p.sq = go; p.spread = 0.25 + go * 0.4; p.blade = lerp(p.blade, 8, go); p.sy = lerp(p.sy, -0.3, go); cast(0.45);
        this.fig.draw(p, t); g.save(); g.globalAlpha = ss(0, 0.06, k); g.translate(past(u, 1.15) - 0.4, 1.62); orrery(g); g.restore();
        break;
      }
      case 'shield': {
        // The wave of fire comes down at him, meets the round shield and parts around it; then his blade burns.
        const u = clamp((k - 0.1) / (T - 0.1)), cx = 0, cy = 0.88, R = 0.82, A = 0.45, hx = cx + Math.cos(A) * R, hy = cy + Math.sin(A) * R;
        p.cross = go; p.spread = 0.25 + go * 0.35; p.sq = go * 0.12; cast(0.44); disc2(g, cx, cy, R, go, false); this.fig.draw(p, t); disc2(g, cx, cy, R, go, true);
        if (k < T + 0.04) { g.save(); g.globalAlpha = ss(0.08, 0.2, k) * (1 - ss(T, T + 0.04, k)); g.translate(lerp(1.45, hx + 0.12, u), lerp(1.95, hy + 0.06, u)); g.rotate(A); fire(g, 0.2, t); g.restore(); }
        const q = clamp((k - T) / 0.24);
        if (k >= T && q < 1) {
          burst(g, hx, hy, 0.3, 1 - ss(0, 0.45, q), '#fff1c0');
          // Two streams run round the rim, one over the top and one below.
          for (const d of [1, -1]) for (let i = 2; i >= 0; i--) { const a = A + d * Math.max(0, q * 2.7 - i * 0.34), rr = R + 0.12 + q * 0.12; g.save(); g.globalAlpha = (1 - ss(0.55, 1, q)) * (1 - i * 0.15); g.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); g.rotate(a - d * Math.PI / 2); fire(g, 0.14 - i * 0.025, t + i); g.restore(); }
        }
        const lit = ss(T + 0.22, T + 0.32, k) * (1 - ss(0.9, 0.98, k));
        if (lit > 0) { const a = p.blade * RAD, x0 = p.x + p.sx, y0 = 0.86 + p.y + p.sy; g.globalAlpha = lit * 0.55; rod(g, FIRE, 0.26, 0, x0 + Math.cos(a) * 0.2, y0 + Math.sin(a) * 0.2, x0 + Math.cos(a) * BLADE, y0 + Math.sin(a) * BLADE); g.globalAlpha = 1; for (let i = 0; i < 3; i++) { const d = 0.34 + i * 0.24; g.save(); g.globalAlpha = lit; g.translate(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d + 0.05); g.rotate(1.75 + Math.sin(t * 11 + i * 2) * 0.25); fire(g, 0.1 - i * 0.008, t + i * 2); g.restore(); } g.globalAlpha = lit; rod(g, '#fff1c0', 0.05, 0, x0 + Math.cos(a) * 0.18, y0 + Math.sin(a) * 0.18, x0 + Math.cos(a) * BLADE, y0 + Math.sin(a) * BLADE); g.globalAlpha = 1; }
        break;
      }
      case 'slash': {
        const bx = lerp(1.5, 0.76, ss(0, T, k)), up = ss(T - 0.2, T - 0.08, k) * (1 - ss(T - 0.04, T, k)), cut = ss(T - 0.05, T + 0.02, k), home = ss(T + 0.18, T + 0.3, k), on = cut * (1 - home);
        p.x = -0.2; p.sy = lerp(lerp(p.sy, 0.34, up), -0.16, on); p.blade = lerp(lerp(p.blade, 118, up), -30, on); p.lean = on * 0.14; p.spread = 0.25 + on * 0.5;
        // Struck, he tumbles away and his light flies up.
        const q = Math.max(0, k - T) * LONG, hit = k >= T, fade = ss(0, 0.08, k) * (1 - ss(T + 0.2, T + 0.34, k)), lx = bx + q * 1.3, ly = 1.12 + (hit ? q * 2.4 - q * q * 3 : Math.sin(t * 6) * 0.05), up1 = clamp(q / 0.7);
        if (hit && up1 < 1) { halo(g, bx - up1 * 0.25, 1 + up1 * 1.3, 0.5, 1 - ss(0.7, 1, up1), '#8ff4ff'); dot(g, '#eafdff', bx - up1 * 0.25, 1 + up1 * 1.3, 0.1, 0.03); }
        cast(0.42); if (cut > 0) crescent(g, p.x + 0.06, 0.9, 1.18, 122, lerp(122, -40, cut), 1 - ss(T + 0.06, T + 0.18, k), CYAN, 0.4); this.fig.draw(p, t);
        g.save(); g.globalAlpha = fade; g.translate(lx, ly); g.rotate(-q * 9); flyer(g, t, !hit); g.restore();
        break;
      }
      case 'special': {
        const r = ss(0.1, 0.22, k) * (1 - ss(T - 0.02, T + 0.05, k)), cut = ss(T, T + 0.07, k), on = cut * (1 - ss(T + 0.24, T + 0.36, k)), glow = ss(0.16, 0.4, k) * (1 - ss(T + 0.2, T + 0.3, k)), ax = 0.86;
        p.x = -0.28; p.sx = lerp(p.sx, 0.08, r); p.sy = lerp(lerp(p.sy, 0.56, r), -0.16, on); p.fx = lerp(p.fx, 0, r); p.fy = lerp(p.fy, 0.5, r); p.blade = lerp(lerp(p.blade, 90, r), -28, on); p.glow = glow; p.lean = on * 0.14; p.spread = 0.25 + on * 0.5; p.happy = true;
        if (r > 0) { halo(g, p.x + 0.08, 1.8, 0.85, r * 0.75, '#8ff4ff'); for (let i = 0; i < 4; i++) { const f = (k * 5 + i / 4) % 1, a = i * 1.7 + 0.4, d = (1 - f) * 0.95; dot(g, '#e9feff', p.x + 0.08 + Math.cos(a) * d, 1.75 + Math.sin(a) * d * 0.6, 0.06 * r, 0); } }
        cast(0.42);
        // The bell that nothing else breaks: in two halves along the cut, and the little one inside stands there bare.
        const q = clamp((k - T - 0.05) / 0.28), seen = ss(0.02, 0.1, k);
        g.save(); g.globalAlpha = seen * (1 - ss(T + 0.32, T + 0.44, k)); g.translate(ax, 0.88 - ss(0, 0.6, q) * 0.5); g.rotate(Math.sin(t * 14) * 0.12 * q); if (q > 0) dot(g, CORAL, 0, -0.26, 0.2, 0.06, 0.17); imp(g, q > 0); g.restore();
        g.globalAlpha = (1 - ss(0.65, 1, q)) * seen;
        for (const d of q > 0 ? [1, -1] : [0]) { g.save(); g.translate(ax + d * (q * 0.34 + ss(0, 0.3, q) * 0.1), 0.48 + (d > 0 ? q * 0.6 - q * q * 0.9 : -q * q * 0.3)); g.rotate(-d * q * 1.3); if (d) { g.beginPath(); g.moveTo(-0.8, 0.62); g.lineTo(0.8, -0.62); g.lineTo(0.8 * d, 0.9 * d); g.closePath(); g.clip(); } bell(g); g.restore(); }
        g.globalAlpha = 1;
        if (cut > 0) crescent(g, p.x + 0.06, 0.9, 1.42, 128, lerp(128, -44, cut), 1 - ss(T + 0.12, T + 0.26, k), CYAN, 0.62); this.fig.draw(p, t); burst(g, ax - 0.08, 0.72, 0.5, ss(T + 0.04, T + 0.06, k) * (1 - ss(T + 0.1, T + 0.22, k)), '#e9feff');
      }
    }
  }
}

// ───────────────────────── the bridge at the end
/** Seconds the hero needs along the bridge. */
const WAY = 3.2, W = 1200, H = 290, LAMPS = 8, DECK = H - 46, TOWER = ['#5a4a7e', '#6a4c78', '#4d4f85', '#70557f'];
export class TownFilm {
  readonly el: HTMLCanvasElement; private readonly g: G; private readonly fig: Figure; private readonly p = rest(); private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly towers = Array.from({ length: LAMPS }, (_, i) => ({ x: W * (i + 0.5) / LAMPS, w: 62 + noise(i + 1) * 20, h: 104 + noise(i * 7 + 3) * 74, c: TOWER[i * 3 % TOWER.length]! }));
  constructor(private readonly hand: Hand = 'right') { this.el = h('canvas', 'dr-town'); this.el.width = W; this.el.height = H; this.el.setAttribute('aria-hidden', 'true'); this.g = this.el.getContext('2d')!; this.fig = new Figure(this.g, 'robot', hand); }
  /** A bank of cloud along y, drifting. */
  private clouds(y: number, r: number, c: string, shift: number, seed: number) {
    const { g } = this; g.fillStyle = c; g.beginPath();
    for (let i = 0; i < 18; i++) { const x = ((i * 76 + shift) % (W + 200) + W + 200) % (W + 200) - 100, q = r * (1 + noise(i + seed) * 0.8); g.moveTo(x + q, y); g.arc(x, y, q, 0, 7); }
    g.fill(); g.fillRect(0, y, W, H - y);
  }
  draw(time: number) {
    const { g, p } = this, t = this.still ? 99 : Math.max(0, time - 0.35), k = clamp(t / WAY), x = lerp(-60, W * 0.5 - 16, 1 - (1 - k) ** 1.6), dawn = ss(0, WAY, t), lit = (at: number) => ss(at, at + 60, lerp(-120, W + 120, k)), end = ss(WAY - 0.35, WAY + 0.05, t);
    g.setTransform(1, 0, 0, 1, 0, 0); g.lineCap = g.lineJoin = 'round'; g.globalAlpha = 1;
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#232266'); sky.addColorStop(0.55, '#70498c'); sky.addColorStop(1, '#c4738c'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const gold = g.createLinearGradient(0, 0, 0, H); gold.addColorStop(0, '#5a4a9c'); gold.addColorStop(0.5, '#d9789a'); gold.addColorStop(1, '#ffc87a'); g.globalAlpha = dawn * 0.85; g.fillStyle = gold; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    halo(g, W * 0.5, H * 0.66, 300, 0.25 + dawn * 0.6, '#ffd9a0'); dot(g, '#fff0c4', W * 0.5, H * 0.66 - dawn * 22, 40, 0);
    this.clouds(H - 92, 34, '#b581a8', t * 5, 3);
    for (let i = 0; i < LAMPS; i++) {
      const o = this.towers[i]!, on = lit(o.x), w = o.w, top = DECK - o.h;
      g.fillStyle = o.c; g.strokeStyle = '#1f1a3c'; g.lineWidth = 5; g.beginPath(); g.moveTo(o.x - w / 2, H); g.lineTo(o.x - w * 0.4, top + 22); g.lineTo(o.x + w * 0.4, top + 22); g.lineTo(o.x + w / 2, H); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = BRONZE; g.beginPath(); g.rect(o.x - w * 0.5, top + 20, w, 10); g.fill(); g.stroke(); g.fillStyle = '#d9a24c'; g.beginPath(); g.ellipse(o.x, top + 20, w * 0.36, 17, 0, Math.PI, 2 * Math.PI); g.closePath(); g.fill(); g.stroke();
      for (let row = 0; row < 2; row++) for (const d of [-1, 1]) { const cx = o.x + d * w * 0.17, cy = top + 50 + row * 30; if (on > 0) halo(g, cx, cy, 24, on * 0.55, '#ffc46b'); g.beginPath(); g.roundRect(cx - 6, cy - 10, 12, 20, [6, 6, 2, 2]); g.fillStyle = '#2a2450'; g.fill(); g.globalAlpha = on; g.fillStyle = '#ffd98a'; g.fill(); g.globalAlpha = 1; g.lineWidth = 3; g.stroke(); }
      // The sun lamp on the dome.
      const ly = top - 14; if (on > 0) halo(g, o.x, ly, 78, on * 0.9, '#8ff4ff');
      for (let r = 0; r < 8; r++) { const a = r * Math.PI / 4; rod(g, BRONZE, 4, 4, o.x + Math.cos(a) * 17, ly + Math.sin(a) * 17, o.x + Math.cos(a) * 24, ly + Math.sin(a) * 24); }
      dot(g, BRONZE, o.x, ly, 17, 5); dot(g, '#39407a', o.x, ly, 11, 4); if (on > 0) { g.globalAlpha = on; dot(g, '#b8f8ff', o.x, ly, 10, 0); dot(g, '#fff', o.x - 2, ly - 2, 5, 0); g.globalAlpha = 1; }
    }
    // The bridge: arches down into the clouds, the deck, the light running along it behind him.
    g.fillStyle = '#6d6488'; g.strokeStyle = '#1f1a3c'; g.lineWidth = 5; g.beginPath(); g.moveTo(-10, DECK); g.lineTo(W + 10, DECK); g.lineTo(W + 10, H + 10); for (let i = 8; i >= 0; i--) { const cx = i * 150; g.lineTo(cx + 58, H + 10); g.ellipse(cx, H + 10, 58, 34, 0, 0, Math.PI, true); } g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#a89cba'; g.fillRect(0, DECK, W, 13); g.fillStyle = BRONZE; g.fillRect(0, DECK + 13, W, 6); rod(g, '#544a72', 6, 0, -10, DECK + 7, W + 10, DECK + 7); rod(g, '#8ff4ff', 5, 0, -10, DECK + 7, lerp(-120, W + 120, k), DECK + 7);
    this.clouds(H + 10, 24, '#f2d5d2', -t * 14, 11);
    // The hero runs along and raises his sword at the end.
    const m = this.hand === 'left' ? -1 : 1, run = 1 - end; Object.assign(p, REST); p.happy = true; p.y = Math.abs(Math.sin(t * 9)) * 0.1 * run + Math.abs(Math.sin(Math.max(0, t - WAY) * 4)) * 0.12 * Math.exp(-Math.max(0, t - WAY) * 0.7); p.tuck = p.y * 2; p.lean = 0.16 * run; p.wind = -0.9 * run - 0.12 * Math.sin(t * 3); p.spread = 0.35 + run * Math.abs(Math.cos(t * 9)) * 0.4;
    p.sx = lerp(0.42, 0.44, end) * m; p.sy = lerp(-0.14, 0.42, end); p.fx = -0.42 * m; p.fy = lerp(-0.2, -0.1, end); p.blade = lerp(20, 74, end); if (m < 0) p.blade = 180 - p.blade; p.glow = 0.5 + end * 0.5;
    g.setTransform(100, 0, 0, -100, x, DECK + 6); g.globalAlpha = 0.4; dot(g, '#050818', 0, 0, 0.42, 0, 0.07); g.globalAlpha = 1; if (end > 0) halo(g, 0.55 * m, 1.75, 0.7, end * 0.6, '#8ff4ff'); this.fig.draw(p, 1 + t);
  }
}
