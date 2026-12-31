/**
 * The drawings of the road: heads of the three recruits and of the thieves, a street lamp; the six small films of the first card
 * (the thing comes, the robot does the move, nothing happens to him); the town that lights up on the last card. The big moves of the hints are those of the guards.
 */
import { burst, clamp, crescent, CYAN, dot, Figure, INK, lerp, PALE, rest, ss, type Hand } from '../../comun/ui/figure.ts';
import { METAL } from '../../garzi/ui/picto.ts';
import { art, h } from '../../ui/kit.ts';

type G = CanvasRenderingContext2D;
const BRONZE = '#C98A35', DARK = '#1d1a28', VIOLET = '#b9a6ff', FIRE = '#FF8A2A', HOT = '#FFC06A';

// ───────────────────────── heads and things, 64 x 64
const inked = (d: string, fill: string, w = 4) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const line = (d: string, c = INK, w = 2.6) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
const knob = (x: number, y: number, r = 3.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${BRONZE}" stroke="${INK}" stroke-width="2"/>`;
const smile = (x: number, y: number, c = '#FFD23E') => line(`M${x - 5} ${y + 2}Q${x} ${y - 5.5} ${x + 5} ${y + 2}`, c, 3.4);
/** What the guards look like when they are young. */
const SMALL = {
  // The hat is too big for him, the flame is worried.
  lance: inked('M16 27H49L44 52H21Z', '#a8420f', 3.5) + '<path d="M21 29H45L41 50H24Z" fill="#ff9a3a" fill-opacity=".6"/>' + inked('M34 25C34 30 40 32 42 36C45 43 40 50 32.500 50S20 44 23 37C25 32 31 31 34 25Z', FIRE, 1.6) + `<ellipse cx="32.500" cy="43" rx="8.500" ry="6.500" fill="${HOT}"/>`
    + [27.4, 38].map((x) => `<circle cx="${x}" cy="38" r="4.600" fill="#fff"/><circle cx="${x + 0.8}" cy="39" r="2.100" fill="${INK}"/>`).join('') + line('M22.500 33.500 28.500 31M43 33.500 37 31') + line('M28.500 47.500Q30.500 45 32.500 46.700T37 46', INK, 2.2)
    + inked('M20 52H46L43 58H23Z', BRONZE, 3) + '<g transform="rotate(-9 32 20)">' + inked('M33 3C36 11 45 16 61 19V26H4V19C20 16 30 11 33 3Z', METAL.lance.mid) + line('M29 11C25 15 18 18 11 19.500', METAL.lance.hi, 2.5) + knob(33, 4) + knob(6, 23.5) + knob(33, 23.5) + knob(59, 23.5) + '</g>',
  bow: `<path d="M27 18C24 6 15 1 7 5M37 18C40 6 49 1 57 5" stroke="${INK}" stroke-width="6"/><path d="M27 18C24 6 15 1 7 5M37 18C40 6 49 1 57 5" stroke="${METAL.bow.hi}" stroke-width="2.800"/>` + knob(7, 5, 3) + knob(57, 5, 3) + inked('M32 14C48 14 57 23 56 34C55 48 45 58 32 58S9 48 8 34C7 23 16 14 32 14Z', METAL.bow.mid)
    + line('M14 28C16 21 22 18.500 28 18', METAL.bow.hi, 3) + inked('M13 34C16 26 48 26 51 34C52 43 44 50 32 50S12 43 13 34Z', DARK, 3) + smile(23, 38) + smile(41, 38) + line('M27.500 43.500Q32 48 36.500 43.500', '#FFD23E', 2.6),
  hammer: inked('M27 30C24 16 28 6 44 2C39 10 40 19 43 29Z', METAL.hammer.mid, 3.5) + line('M31 25C30 16 32 10 37 7', METAL.hammer.hi, 2.5) + inked('M12 40C11 26 21 21 32 21S53 26 52 40Z', METAL.hammer.mid) + `<rect x="15" y="29" width="34" height="14" rx="6.500" fill="${DARK}" stroke="${INK}" stroke-width="3"/>` + smile(24, 37) + smile(40, 37)
    + inked('M7 41H57V47H7Z', '#777b91', 3.5) + inked('M10 47H54C54 56 47 62 32 62S10 56 10 47Z', '#4d5064', 3.5) + line('M16 51C17 54 19 56 22 57', '#9aa0bb', 3) + knob(32, 53) + `<path d="M7 50C1 50 1 58 9 57M57 50C63 50 63 58 55 57" stroke="${INK}" stroke-width="5.500"/><path d="M7 50C1 50 1 58 9 57M57 50C63 50 63 58 55 57" stroke="${BRONZE}" stroke-width="2.400"/>`,
};
const THIEF = `<path d="M32 13V7" stroke="${INK}" stroke-width="7"/><path d="M32 13V7" stroke="${BRONZE}" stroke-width="3"/><g class="dr-prop">${inked('M32 7C22 1 8 1 3 5C8 9 22 10 32 7C42 13 56 12 61 8C56 4 42 4 32 7Z', '#e8dcc8', 2.5)}</g>` + knob(32, 7, 3)
  + inked('M32 17C48 17 56 26 56 37S47 57 32 57S8 48 8 37S16 17 32 17Z', '#e8404f') + inked('M12 36C13 25 51 25 52 36C53 48 44 52 32 52S11 48 12 36Z', DARK, 6.5) + '<path d="M12 36C13 25 51 25 52 36C53 48 44 52 32 52S11 48 12 36Z" stroke="' + BRONZE + '" stroke-width="2.500"/>'
  + [22.5, 41.5].map((x) => `<ellipse cx="${x}" cy="38" rx="7" ry="7.500" fill="#fff"/><circle cx="${x + 1.5}" cy="38.500" r="4.200" fill="#b02038"/><circle cx="${x + 1.5}" cy="38.500" r="2.200" fill="${INK}"/><circle cx="${x}" cy="36.500" r="1.400" fill="#fff"/>`).join('') + line('M15.500 30.500 26 28M38 28 48.500 30.500', '#8d1530', 3.4) + line('M27 48Q33 52 39 47', '#fff', 2.4)
  + inked('M6 23C10 12 20 9 32 9S54 12 58 23C48 19 16 19 6 23Z', '#d02f45', 3.5) + line('M14 17C18 13 23 12 28 11.700', '#ff9aa5', 2.5) + inked('M13 51C24 58 40 58 51 51L54 57C43 64 21 64 10 57Z', '#a81f3a', 3);
/** The small thief with a stolen light in his arms. */
const BUG = [-1, 1].map((d) => `<ellipse cx="${32 + d * 18}" cy="18" rx="13" ry="7.500" transform="rotate(${d * -24} ${32 + d * 18} 18)" fill="#ff8fa8" stroke="${INK}" stroke-width="3"/>` + line(`M${32 + d * 6} 14Q${32 + d * 9} 6 ${32 + d * 15} 5`, INK, 3)).join('') + inked('M32 11C46 11 53 21 52 33C51 47 43 55 32 55S13 47 12 33C11 21 18 11 32 11Z', '#e8404f')
  + [23, 41].map((x) => `<circle cx="${x}" cy="27" r="8" fill="#fff" stroke="${INK}" stroke-width="2.500"/><circle cx="${x + 1}" cy="28" r="3.600" fill="${INK}"/>`).join('') + `<circle cx="32" cy="49" r="17" fill="#8FF4FF" fill-opacity=".35"/><circle cx="32" cy="49" r="10" fill="#eafdff" stroke="${INK}" stroke-width="3"/>` + line('M14 38Q17 50 24 50M50 38Q47 50 40 50', INK, 6) + line('M14 38Q17 50 24 50M50 38Q47 50 40 50', '#ff7884', 2.6);
const NET = 'M32 2V62M2 32H62M10 10 54 54M54 10 10 54M32 12 46 18 52 32 46 46 32 52 18 46 12 32 18 18Z';
const SPIDER = `<path d="${NET}" stroke="${INK}" stroke-width="5"/><path d="${NET}" stroke="#d8d0f5" stroke-width="2.400"/>` + [-1, 1].map((d) => [[22, 14], [27, 27], [26, 41], [18, 54]].map(([x, y]) => line(`M32 34Q${32 + d * (x! - 4)} ${y! - 6} ${32 + d * x!} ${y}`, INK, 5)).join('')).join('') + inked('M32 17C44 17 49 25 49 34S43 51 32 51S15 43 15 34S20 17 32 17Z', '#e8404f')
  + [25, 39].map((x) => `<circle cx="${x}" cy="28" r="6.500" fill="#fff" stroke="${INK}" stroke-width="2.200"/><circle cx="${x + 0.8}" cy="29" r="3" fill="${INK}"/>`).join('') + `<circle cx="32" cy="46" r="8" fill="#eafdff" stroke="${INK}" stroke-width="3"/>`;
export type Pic = keyof typeof SMALL | 'thief' | 'bug' | 'spider';
export const pic = (p: Pic) => art('gz-face dr-pic', '0 0 64 64', p === 'thief' ? THIEF : p === 'bug' ? BUG : p === 'spider' ? SPIDER : SMALL[p]);

/** A lamp that fills with light, `k` 0..1. */
export function lamp(k: number) {
  const body = (on: boolean) => `${inked('M9 16H31L27.500 36H12.500Z', on ? '#8FF4FF' : '#2c3568', 3)}${on ? '<path d="M13.500 19H26.500L24.500 33H15.500Z" fill="#fff" fill-opacity=".75"/>' : ''}${inked('M5 16C13 14 17 10 20 4C23 10 27 14 35 16Z', on ? BRONZE : '#6b6a80', 3)}${inked('M12 36H28L25 41H15Z', on ? BRONZE : '#6b6a80', 3)}${inked('M17.500 41H22.500V60H17.500Z', on ? '#4a4d60' : '#3a3f63', 3)}`;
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
/** The light thief: coral red, big eyes, the stolen light in his arms. */
const FOE = [-1, 1].map((d) => `<path d="M0 -6C${d * 12} -30 ${d * 36} -30 ${d * 31} -10C${d * 34} 6 ${d * 18} 8 0 2Z" fill="#ff8fa8" stroke="${INK}" stroke-width="2.600"/>` + disc(d * 23, -13, 3.6, '#ffd9a0', 0) + `<path d="M${d * 6} -16Q${d * 8} -28 ${d * 15} -29" stroke="${INK}" stroke-width="2.600"/>` + disc(d * 15, -29, 3, '#e8404f', 1.8)).join('')
  + disc(0, 0, 19, '#e8404f', 2.8) + [-1, 1].map((d) => disc(d * 7.5, -4, 7, '#fff', 2) + disc(d * 6.5, -3.5, 3.2, INK, 0) + disc(d * 6.5 - 1, -5, 1.1, '#fff', 0)).join('') + `<path d="M-15 -15L-4 -11M15 -15L4 -11" stroke="${INK}" stroke-width="3"/>`
  + '<circle cx="0" cy="16" r="15" fill="#8FF4FF" opacity=".35"/>' + disc(0, 16, 8.5, '#f2feff', 2.4) + `<path d="M-15 6Q-13 20 -7 18M15 6Q13 20 7 18" stroke="${INK}" stroke-width="6"/><path d="M-15 6Q-13 20 -7 18M15 6Q13 20 7 18" stroke="#ff7884" stroke-width="2.600"/>`;
/** His sword, hilt at 0,0, pointing up and to the right. */
const BLADE_D = 'M7 -10L58 -56L71 -71L56 -59L3 -14Z';
const SABRE = `<path d="${BLADE_D}" stroke="#58dcf5" stroke-width="11" opacity=".45"/>` + o(BLADE_D, '#dffcff', 2) + `<path d="M7 -13L60 -61" stroke="#fff" stroke-width="2.200"/>` + `<path d="M-9 9L2 -3" stroke="${INK}" stroke-width="10"/><path d="M-9 9L2 -3" stroke="#6b3f2a" stroke-width="5.500"/><path d="M-4 -17Q3 -12 6 -8T16 2" stroke="${INK}" stroke-width="9"/><path d="M-4 -17Q3 -12 6 -8T16 2" stroke="#e0a24a" stroke-width="4.500"/>` + disc(-10, 10, 4.4, '#e0a24a', 2.2) + disc(6, -8, 2.6, '#8FF4FF', 1.2);
const ROCK = o('M-31 6L-25 -18L-6 -31L19 -27L32 -8L28 17L10 29L-19 24Z', '#75718a', 3) + '<path d="M-25 -18L-6 -31L19 -27L6 -8L-15 -6Z" fill="#9e99ae"/><path d="M6 -8L32 -8L28 17L10 29Z" fill="#57536c"/>' + `<path d="M-15 -6L6 -8L2 10L11 20M6 -8L19 -27" stroke="${INK}" stroke-width="2.200"/>` + '<path d="M-14 -25L-2 -30L10 -27L4 -21L-4 -23L-9 -18Z" fill="#6c9a55"/>';
const beam = (y: number) => o(`M17 ${y}H101Q107 ${y + 8} 101 ${y + 16}H17Z`, '#8a5636', 3) + `<path d="M28 ${y + 5}H62M50 ${y + 11}H90M70 ${y + 4}H92" stroke="#5a331f" stroke-width="2"/><ellipse cx="17" cy="${y + 8}" rx="7" ry="8" fill="#e3b77c" stroke="${INK}" stroke-width="2.600"/><ellipse cx="17" cy="${y + 8}" rx="3.400" ry="4" stroke="#8a5636" stroke-width="1.600"/>`;
const PICTURE = {
  strike: at(70, 53, 1.04, FOE, 'dr-p-foe') + at(27, 98, 1, SABRE, 'dr-p-swing'),
  side: at(39, 52, 0.96, ROCK, 'dr-p-rock') + '<path d="M13 99Q20 89 30 95Q38 88 48 96Q58 90 68 99Z" fill="#c9bfd8" opacity=".55"/>' + at(87, 109, 1.04, hero(false), 'dr-p-step'),
  jump: '<ellipse cx="60" cy="106" rx="34" ry="4" fill="#050818" opacity=".6"/>' + beam(88) + at(61, 76, 1.18, hero(true), 'dr-p-jump'),
  duck: [33, 87].map((x) => `<path d="M${x} -2V40" stroke="${INK}" stroke-width="7"/><path d="M${x} -2V40" stroke="#e2bd83" stroke-width="3.600"/>`).join('') + beam(24) + [33, 87].map((x) => o(`M${x - 4} 22H${x + 4}V42H${x - 4}Z`, '#d9b47c', 2)).join('') + at(60, 103, 1, `<g transform="scale(1.22 .86)">${hero(true)}</g>`, 'dr-p-duck'),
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
/** The iron pot of the last recruit. */
function pot(g: G) {
  dot(g, '#5a5e78', 0, 0, 0.36, 0.06, 0.34); g.beginPath(); g.arc(-0.02, 0, 0.26, 2.5, 3.9); g.strokeStyle = '#a9aec8'; g.lineWidth = 0.045; g.stroke();
  rod(g, '#7d819b', 0.11, 0.07, -0.33, 0.3, 0.33, 0.3); for (const x of [-0.26, 0, 0.26]) dot(g, BRONZE, x, 0.3, 0.035, 0.02); g.beginPath(); g.moveTo(-0.15, 0.06); g.lineTo(0.15, 0.06); g.lineTo(0, -0.18); g.closePath(); g.fillStyle = BRONZE; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.035; g.stroke();
}
const WOOD = '#8a5a3a', PALEWOOD = '#c08a58', IRON = '#5a5e78';
function shape(g: G, c: string, edge: number, path: () => void) { g.beginPath(); path(); g.closePath(); if (edge) { g.strokeStyle = INK; g.lineWidth = edge; g.stroke(); } g.fillStyle = c; g.fill(); }
/** A boulder, matte and faceless; `turn` rolls it. */
function boulder(g: G, turn: number) {
  g.save(); g.rotate(turn);
  const poly = (c: string, edge: number, p: number[]) => shape(g, c, edge, () => { for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); });
  poly('#6f6b80', 0.09, [-0.46, -0.12, -0.36, 0.3, -0.06, 0.48, 0.3, 0.4, 0.48, 0.08, 0.38, -0.32, 0.04, -0.48, -0.3, -0.38]);
  poly('#9590a4', 0, [-0.36, 0.3, -0.06, 0.48, 0.3, 0.4, 0.1, 0.12, -0.2, 0.08]); poly('#55516a', 0, [0.1, 0.12, 0.48, 0.08, 0.38, -0.32, 0.04, -0.48]);
  rod(g, INK, 0.03, 0, -0.2, 0.08, 0.1, 0.12, 0.04, -0.14, 0.16, -0.32); poly('#5f8f52', 0, [-0.12, 0.45, 0.12, 0.46, 0.2, 0.34, 0.04, 0.3, -0.04, 0.37]); g.restore();
}
/** A thick trunk, seen from the end and along: low on the ground or high up. */
function trunk(g: G, long: number, r: number) { rod(g, WOOD, r * 2, 0.09, 0, 0, long, 0); for (const y of [-0.4, 0.15, 0.55]) rod(g, INK, 0.025, 0, long * 0.15, y * r, long * 0.8, y * r); for (const x of [0.25, 0.8]) rod(g, IRON, 0.07, 0.04, long * x, -r, long * x, r); dot(g, PALEWOOD, 0, 0, r, 0.06); for (const k of [0.62, 0.28]) { g.beginPath(); g.arc(0, 0, r * k, 0, 7); g.strokeStyle = WOOD; g.lineWidth = 0.025; g.stroke(); } }
/** The arrow of the archer. */
function dart(g: G) { rod(g, PALEWOOD, 0.05, 0.05, 0, 0, 0.62, 0); shape(g, BRONZE, 0.06, () => { g.lineTo(-0.16, 0); g.lineTo(0.04, 0.1); g.lineTo(0.04, -0.1); }); for (const d of [-1, 1]) shape(g, '#c65aae', 0.05, () => { g.lineTo(0.46, 0); g.lineTo(0.56, d * 0.12); g.lineTo(0.7, d * 0.12); g.lineTo(0.62, 0); }); }
/** A small thief from the front: wings, big eyes, a stolen light in his arms (`light`: he still has it). */
function thief(g: G, t: number, light: boolean) {
  for (const d of [-1, 1]) { g.save(); g.scale(d, 1); g.rotate(0.35 + Math.sin(t * 34) * 0.22); g.globalAlpha *= 0.85; shape(g, '#ff8fa8', 0.05, () => g.ellipse(0.38, 0.12, 0.25, 0.1, 0, 0, 7)); g.globalAlpha /= 0.85; g.restore(); rod(g, INK, 0.035, 0, d * 0.07, 0.24, d * 0.17, 0.4); }
  dot(g, '#e8404f', 0, 0.02, 0.28, 0.07); for (const d of [-1, 1]) { dot(g, '#fff', d * 0.11, 0.1, 0.095, 0.03); dot(g, INK, d * 0.1, 0.09, 0.042, 0); }
  if (light) { const a = g.globalAlpha; halo(g, 0, -0.16, 0.4, 0.7 * a, '#8ff4ff'); g.globalAlpha = a; dot(g, '#eafdff', 0, -0.16, 0.12, 0.04); } for (const d of [-1, 1]) rod(g, '#ff7884', 0.05, 0.05, d * 0.25, 0, d * (light ? 0.2 : 0.4), light ? -0.17 : 0.2);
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
        const roll = () => { g.save(); g.globalAlpha = ss(0.02, 0.1, k) * (1 - ss(0.45, 1, a)); g.translate(bx, by + Math.abs(Math.sin(t * 9)) * 0.03); g.scale(size, size); boulder(g, -t * 5); g.restore(); };
        const near = k > T - 0.08; if (!near) roll(); cast(0.42); this.fig.draw(p, t); if (near) roll();
        break;
      }
      case 'jump': {
        const u = (k - T) / 0.17; p.y += 0.66 * clamp(1 - u * u); p.tuck = clamp(1.2 - u * u); p.spread = 0.25 + p.tuck * 0.5; cast(0.42);
        this.fig.draw(p, t); g.save(); g.globalAlpha = ss(0, 0.06, k); g.translate(past(u, 1.05) - 0.3, 0.19); trunk(g, 0.75, 0.19); g.restore();
        break;
      }
      case 'duck': {
        const u = (k - T) / 0.17; p.sq = go; p.spread = 0.25 + go * 0.4; p.blade = lerp(p.blade, 8, go); p.sy = lerp(p.sy, -0.3, go); cast(0.45);
        this.fig.draw(p, t); g.save(); g.globalAlpha = ss(0, 0.06, k); g.translate(past(u, 1.15) - 0.4, 1.62); for (const x of [0.16, 0.84]) rod(g, '#d9b47c', 0.045, 0.04, x, 0, x, 1.2); trunk(g, 1, 0.17); g.restore();
        break;
      }
      case 'shield': {
        const u = clamp((k - 0.14) / (T - 0.14)), a = clamp((k - T) / 0.3), bx = k < T ? lerp(1.5, 0.66, u) : 0.66 + a * 1.1, by = k < T ? lerp(1.95, 1.05, u * u) : 1.05 + a * 1.2 - a * a * 2.2;
        p.cross = go; p.spread = 0.25 + go * 0.35; p.sq = go * 0.12; cast(0.44); hex(g, 0, 0.88, 0.86, go, false); this.fig.draw(p, t); hex(g, 0, 0.88, 0.86, go, true);
        g.save(); g.globalAlpha = ss(0.02, 0.14, k) * (1 - ss(0.7, 1, a)); g.translate(bx, by); g.scale(1.15, 1.15); g.rotate(k < T ? 0.5 : -(k - T) * 22); dart(g); g.restore();
        const q = clamp((k - T) / 0.13); if (k >= T && q < 1) { burst(g, 0.55, 1.05, 0.2 + q * 0.1, 1 - ss(0.3, 1, q)); g.globalAlpha = 1 - q; for (let i = 0; i < 6; i++) { const d = i * 0.62 - 1.5, r = 0.2 + q * 0.34; rod(g, '#fff1c0', 0.035, 0.05, 0.6 + Math.cos(d) * r, 1.05 + Math.sin(d) * r, 0.6 + Math.cos(d) * (r + 0.13), 1.05 + Math.sin(d) * (r + 0.13)); } g.globalAlpha = 1; }
        break;
      }
      case 'slash': {
        const bx = lerp(1.5, 0.76, ss(0, T, k)), up = ss(T - 0.2, T - 0.08, k) * (1 - ss(T - 0.04, T, k)), cut = ss(T - 0.05, T + 0.02, k), home = ss(T + 0.18, T + 0.3, k), on = cut * (1 - home);
        p.x = -0.2; p.sy = lerp(lerp(p.sy, 0.34, up), -0.16, on); p.blade = lerp(lerp(p.blade, 118, up), -30, on); p.lean = on * 0.14; p.spread = 0.25 + on * 0.5;
        // Struck, he tumbles away and his light flies up.
        const q = Math.max(0, k - T) * LONG, hit = k >= T, fade = ss(0, 0.08, k) * (1 - ss(T + 0.2, T + 0.34, k)), lx = bx + q * 1.3, ly = 1.12 + (hit ? q * 2.4 - q * q * 3 : Math.sin(t * 6) * 0.05), up1 = clamp(q / 0.7);
        if (hit && up1 < 1) { halo(g, bx - up1 * 0.25, 1 + up1 * 1.3, 0.5, 1 - ss(0.7, 1, up1), '#8ff4ff'); dot(g, '#eafdff', bx - up1 * 0.25, 1 + up1 * 1.3, 0.1, 0.03); }
        cast(0.42); if (cut > 0) crescent(g, p.x + 0.06, 0.9, 1.18, 122, lerp(122, -40, cut), 1 - ss(T + 0.06, T + 0.18, k), CYAN, 0.4); this.fig.draw(p, t);
        g.save(); g.globalAlpha = fade; g.translate(lx, ly); g.rotate(-q * 9); thief(g, t, !hit); g.restore();
        break;
      }
      case 'special': {
        const r = ss(0.1, 0.22, k) * (1 - ss(T - 0.02, T + 0.05, k)), cut = ss(T, T + 0.07, k), on = cut * (1 - ss(T + 0.24, T + 0.36, k)), glow = ss(0.16, 0.4, k) * (1 - ss(T + 0.2, T + 0.3, k)), ax = 0.86;
        p.x = -0.28; p.sx = lerp(p.sx, 0.08, r); p.sy = lerp(lerp(p.sy, 0.56, r), -0.16, on); p.fx = lerp(p.fx, 0, r); p.fy = lerp(p.fy, 0.5, r); p.blade = lerp(lerp(p.blade, 90, r), -28, on); p.glow = glow; p.lean = on * 0.14; p.spread = 0.25 + on * 0.5; p.happy = true;
        if (r > 0) { halo(g, p.x + 0.08, 1.8, 0.85, r * 0.75, '#8ff4ff'); for (let i = 0; i < 4; i++) { const f = (k * 5 + i / 4) % 1, a = i * 1.7 + 0.4, d = (1 - f) * 0.95; dot(g, '#e9feff', p.x + 0.08 + Math.cos(a) * d, 1.75 + Math.sin(a) * d * 0.6, 0.06 * r, 0); } }
        cast(0.42);
        // The pot of iron that nothing else breaks: in two halves along the cut.
        const q = clamp((k - T - 0.05) / 0.28); g.globalAlpha = (1 - ss(0.65, 1, q)) * ss(0.02, 0.1, k);
        for (const d of q > 0 ? [1, -1] : [0]) { g.save(); g.translate(ax + d * q * 0.2, 0.52 + (d > 0 ? q * 0.5 - q * q * 0.9 : -q * q * 0.4)); g.rotate(-d * q * 1.3); if (d) { g.beginPath(); g.moveTo(-0.8, 0.62); g.lineTo(0.8, -0.62); g.lineTo(0.8 * d, 0.9 * d); g.closePath(); g.clip(); } pot(g); g.restore(); }
        g.globalAlpha = 1;
        if (cut > 0) crescent(g, p.x + 0.06, 0.9, 1.42, 128, lerp(128, -44, cut), 1 - ss(T + 0.12, T + 0.26, k), CYAN, 0.62); this.fig.draw(p, t); burst(g, ax - 0.08, 0.72, 0.5, ss(T + 0.04, T + 0.06, k) * (1 - ss(T + 0.1, T + 0.22, k)), '#e9feff');
      }
    }
  }
}

// ───────────────────────── the town at the end
/** Seconds the hero needs through the town. */
const WAY = 3.2, W = 1200, H = 290, LAMPS = 8, FACADE = ['#3a2f63', '#46305c', '#33386d', '#4b3565', '#2f3d6b'], ROOF = ['#1f6a58', '#7a3148', '#4a3a86', '#2d5f86'];
export class TownFilm {
  readonly el: HTMLCanvasElement; private readonly g: G; private readonly fig: Figure; private readonly p = rest(); private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly houses = Array.from({ length: 13 }, (_, i) => ({ x: i * 98 - 30, w: 92 + noise(i + 1) * 26, h: 118 + noise(i * 7 + 3) * 70, lean: noise(i * 5 + 2) * 0.06, c: FACADE[i * 3 % FACADE.length]!, r: ROOF[(i * 7 + 1) % ROOF.length]! }));
  constructor(private readonly hand: Hand = 'right') { this.el = h('canvas', 'dr-town'); this.el.width = W; this.el.height = H; this.el.setAttribute('aria-hidden', 'true'); this.g = this.el.getContext('2d')!; this.fig = new Figure(this.g, 'robot', hand); }
  draw(time: number) {
    const { g, p } = this, t = this.still ? 99 : Math.max(0, time - 0.35), k = clamp(t / WAY), x = lerp(-60, W * 0.5 - 16, 1 - (1 - k) ** 1.6), dawn = ss(0, WAY, t), lit = (at: number) => ss(at, at + 60, lerp(-120, W + 120, k)), end = ss(WAY - 0.35, WAY + 0.05, t);
    g.setTransform(1, 0, 0, 1, 0, 0); g.lineCap = g.lineJoin = 'round'; const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#141a47'); sky.addColorStop(0.55, '#33306e'); sky.addColorStop(1, '#4a3a78'); g.globalAlpha = 1; g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const day = g.createLinearGradient(0, 0, 0, H); day.addColorStop(0, '#3a3a8c'); day.addColorStop(0.5, '#a4609c'); day.addColorStop(1, '#ffb27a'); g.globalAlpha = dawn * 0.85; g.fillStyle = day; g.fillRect(0, 0, W, H); g.globalAlpha = 1; halo(g, W * 0.5, H * 0.72, 300, dawn * 0.8, '#ffd9a0');
    for (const o of this.houses) {
      const y = H - 34, on = lit(o.x + o.w / 2); g.save(); g.translate(o.x + o.w / 2, y); g.transform(1, 0, o.lean, 1, 0, 0);
      g.fillStyle = o.c; g.strokeStyle = '#1a1636'; g.lineWidth = 5; g.beginPath(); g.rect(-o.w / 2, -o.h * 0.68, o.w, o.h * 0.68); g.fill(); g.stroke();
      g.fillStyle = o.r; g.beginPath(); g.moveTo(-o.w * 0.6, -o.h * 0.66); g.lineTo(-o.w * 0.08, -o.h * 1.08); g.lineTo(o.w * 0.1, -o.h * 1.08); g.lineTo(o.w * 0.6, -o.h * 0.66); g.closePath(); g.fill(); g.stroke();
      for (const [wx, wy] of [[-0.24, 0.5], [0.24, 0.5], [-0.24, 0.24], [0.24, 0.24]] as const) { const cx = wx * o.w, cy = -wy * o.h; if (on > 0) halo(g, cx, cy, 34, on * 0.5, '#ffc46b'); g.beginPath(); g.moveTo(cx - 10, cy + 13); g.lineTo(cx - 10, cy - 5); g.quadraticCurveTo(cx, cy - 20, cx + 10, cy - 5); g.lineTo(cx + 10, cy + 13); g.closePath(); g.fillStyle = '#1c1b40'; g.fill(); g.globalAlpha = on; g.fillStyle = '#ffd98a'; g.fill(); g.globalAlpha = 1; g.strokeStyle = '#1a1636'; g.lineWidth = 3.5; g.stroke(); g.beginPath(); g.moveTo(cx, cy - 13); g.lineTo(cx, cy + 13); g.lineWidth = 2.5; g.stroke(); }
      g.restore();
    }
    g.fillStyle = '#272450'; g.fillRect(0, H - 38, W, 38); g.fillStyle = '#4b4680'; g.fillRect(0, H - 38, W, 5);
    for (let i = 0; i < LAMPS; i++) {
      const lx = W * (i + 0.5) / LAMPS, ly = H - 158, on = lit(lx); if (on > 0) { halo(g, lx, ly, 96, on * 0.75, '#8ff4ff'); g.globalAlpha = on * 0.35; g.fillStyle = '#8ff4ff'; g.beginPath(); g.ellipse(lx, H - 18, 70, 11, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
      rod(g, '#565a7c', 9, 7, lx, H - 24, lx, ly + 22); rod(g, BRONZE, 7, 6, lx - 12, H - 24, lx + 12, H - 24);
      g.beginPath(); g.moveTo(lx - 17, ly - 18); g.lineTo(lx + 17, ly - 18); g.lineTo(lx + 11, ly + 20); g.lineTo(lx - 11, ly + 20); g.closePath(); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(); g.fillStyle = '#39407a'; g.fill(); g.globalAlpha = on; g.fillStyle = '#d9fbff'; g.fill(); g.globalAlpha = 1; rod(g, BRONZE, 8, 6, lx - 22, ly - 20, lx, ly - 36, lx + 22, ly - 20);
    }
    // The hero runs along and raises his sword at the end.
    const m = this.hand === 'left' ? -1 : 1, run = 1 - end; Object.assign(p, REST); p.happy = true; p.y = Math.abs(Math.sin(t * 9)) * 0.1 * run + Math.abs(Math.sin(Math.max(0, t - WAY) * 4)) * 0.12 * Math.exp(-Math.max(0, t - WAY) * 0.7); p.tuck = p.y * 2; p.lean = 0.16 * run; p.wind = -0.9 * run - 0.12 * Math.sin(t * 3); p.spread = 0.35 + run * Math.abs(Math.cos(t * 9)) * 0.4;
    p.sx = lerp(0.42, 0.44, end) * m; p.sy = lerp(-0.14, 0.42, end); p.fx = -0.42 * m; p.fy = lerp(-0.2, -0.1, end); p.blade = lerp(20, 74, end); if (m < 0) p.blade = 180 - p.blade; p.glow = 0.5 + end * 0.5;
    g.setTransform(100, 0, 0, -100, x, H - 20); g.globalAlpha = 0.4; dot(g, '#050818', 0, 0, 0.42, 0, 0.07); g.globalAlpha = 1; if (end > 0) halo(g, 0.55 * m, 1.75, 0.7, end * 0.6, '#8ff4ff'); this.fig.draw(p, 1 + t);
  }
}
