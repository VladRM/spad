/**
 * The drawings of the road: heads of the three recruits and of the thief, a globe, a net, a street lamp; the six small films of the first card
 * (the thing comes, the robot does the move, nothing happens to him); the town that lights up on the last card. The big moves of the hints are those of the guards.
 */
import { burst, clamp, crescent, CYAN, dot, Figure, INK, lerp, PALE, rest, ss, type Hand } from '../../act/ui/figure.ts';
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
  + inked('M32 17C48 17 56 26 56 37S47 57 32 57S8 48 8 37S16 17 32 17Z', '#8a4bc0') + inked('M12 36C13 25 51 25 52 36C53 48 44 52 32 52S11 48 12 36Z', DARK, 6.5) + '<path d="M12 36C13 25 51 25 52 36C53 48 44 52 32 52S11 48 12 36Z" stroke="' + BRONZE + '" stroke-width="2.500"/>'
  + [22.5, 41.5].map((x) => `<ellipse cx="${x}" cy="38" rx="7" ry="7.500" fill="#fff"/><circle cx="${x + 1.5}" cy="38.500" r="4.200" fill="#7a3fc0"/><circle cx="${x + 1.5}" cy="38.500" r="2.200" fill="${INK}"/><circle cx="${x}" cy="36.500" r="1.400" fill="#fff"/>`).join('') + line('M15.500 30.500 26 28M38 28 48.500 30.500', '#ff8ad0', 3.4) + line('M27 48Q33 52 39 47', '#fff', 2.4)
  + inked('M6 23C10 12 20 9 32 9S54 12 58 23C48 19 16 19 6 23Z', '#9a5cd0', 3.5) + line('M14 17C18 13 23 12 28 11.700', '#cfa2f2', 2.5) + inked('M13 51C24 58 40 58 51 51L54 57C43 64 21 64 10 57Z', '#C65AAE', 3);
const bolt = (d: string, w = 2.6) => `<path d="${d}" stroke="${VIOLET}" stroke-width="${w + 2.6}" stroke-opacity=".55"/><path d="${d}" stroke="#fff" stroke-width="${w}"/>`;
const CORD = `<path d="M32 1V14" stroke="${INK}" stroke-width="6.500"/><path d="M32 1V14" stroke="${BRONZE}" stroke-width="2.600"/>`;
const GLOBE = CORD + `<g transform="translate(4.500 9) scale(.86)"><circle cx="32" cy="35" r="21" fill="#7a66e6" stroke="${INK}" stroke-width="4"/><circle cx="32" cy="35" r="16" fill="#b7a8ff" fill-opacity=".75"/>` + `<g class="dr-zap">${bolt('M22 27 30 32 27 38 37 41 34 49')}${bolt('M44 26 37 31 43 37', 2)}</g>` + `<path d="M32 14C22 20 22 50 32 56M32 14C42 20 42 50 32 56M11 35H53" stroke="${INK}" stroke-width="5"/><path d="M32 14C22 20 22 50 32 56M32 14C42 20 42 50 32 56M11 35H53" stroke="${BRONZE}" stroke-width="2.400"/><path d="M17 27C19 22 22 20 25 19" stroke="#fff" stroke-width="3" stroke-opacity=".8"/>`
  + inked('M22 10H42L39 17H25Z', BRONZE, 3) + inked('M26 54H38L36 60H28Z', BRONZE, 3) + '</g>';
const WIRES = 'M12 16Q32 24 52 16M12 29Q32 37 52 29M12 42Q32 50 52 42M22 19V47M32 21V49M42 19V47';
const WEB = `<path d="${WIRES}" stroke="${INK}" stroke-width="6.500"/><path d="${WIRES}" stroke="${VIOLET}" stroke-width="3.600"/><path class="dr-zap" d="${WIRES}" stroke="#fff" stroke-width="1.500"/>` + [7, 57].map((x) => inked(`M${x - 4.5} 9H${x + 4.5}V60H${x - 4.5}Z`, METAL.lance.mid, 3) + knob(x, 7) + line(`M${x - 4} 20H${x + 4}M${x - 4} 45H${x + 4}`, BRONZE, 4)).join('');
export type Pic = keyof typeof SMALL | 'thief' | 'lantern' | 'web';
export const pic = (p: Pic) => art('gz-face dr-pic', '0 0 64 64', p === 'thief' ? THIEF : p === 'lantern' ? GLOBE : p === 'web' ? WEB : SMALL[p]);

/** A lamp that fills with light, `k` 0..1. */
export function lamp(k: number) {
  const body = (on: boolean) => `${inked('M9 16H31L27.500 36H12.500Z', on ? '#8FF4FF' : '#2c3568', 3)}${on ? '<path d="M13.500 19H26.500L24.500 33H15.500Z" fill="#fff" fill-opacity=".75"/>' : ''}${inked('M5 16C13 14 17 10 20 4C23 10 27 14 35 16Z', on ? BRONZE : '#6b6a80', 3)}${inked('M12 36H28L25 41H15Z', on ? BRONZE : '#6b6a80', 3)}${inked('M17.500 41H22.500V60H17.500Z', on ? '#4a4d60' : '#3a3f63', 3)}`;
  const e = h('span', 'dr-lamp', art('', '0 0 40 62', body(false)), art('dr-lit', '0 0 40 62', body(true))); e.style.setProperty('--k', String(clamp(k))); return e;
}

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
const TEAL = '#2f9c86', PLUM = '#8a3a6a', ROSE = '#c0628f', CREAM = '#e8dcc8', COPPER = '#d9793f';
function shape(g: G, c: string, edge: number, path: () => void) { g.beginPath(); path(); g.closePath(); if (edge) { g.strokeStyle = INK; g.lineWidth = edge; g.stroke(); } g.fillStyle = c; g.fill(); }
/** A scarab behind a huge ball of junk and stolen lamps; `turn` rolls the ball. */
function scarab(g: G, turn: number, t: number) {
  // The beetle peeks over the ball and holds it with its legs.
  for (const d of [-1, 1]) { rod(g, PLUM, 0.09, 0.07, d * 0.2, 0.52, d * 0.56, 0.34 + Math.sin(t * 11 + d) * 0.05, d * 0.45, 0.04); rod(g, PLUM, 0.08, 0.07, d * 0.27, 0.36, d * 0.6, -0.06, d * 0.52 + Math.sin(t * 11 + d * 2) * 0.05, -0.44); rod(g, PLUM, 0.04, 0.06, d * 0.08, 0.74, d * 0.2, 0.92, d * 0.34, 0.94); dot(g, CREAM, d * 0.34, 0.94, 0.04, 0.03); }
  dot(g, TEAL, 0, 0.43, 0.48, 0.07, 0.34); rod(g, INK, 0.03, 0, 0, 0.75, 0, 0.45); rod(g, '#a6ecd4', 0.045, 0, -0.37, 0.53, -0.27, 0.66, -0.13, 0.71);
  dot(g, TEAL, 0, 0.71, 0.17, 0.06, 0.13); for (const d of [-1, 1]) { dot(g, '#fff', d * 0.07, 0.72, 0.05, 0.02); dot(g, INK, d * 0.065, 0.71, 0.024, 0); }
  dot(g, '#6d5a86', 0, 0, 0.45, 0.08);
  g.save(); g.rotate(turn);
  for (const [a, r, c] of [[0.3, 0.3, CREAM], [2.5, 0.27, TEAL], [4.4, 0.31, BRONZE]] as const) { const x = Math.cos(a) * r, y = Math.sin(a) * r; shape(g, c, 0.035, () => { g.lineTo(x - 0.11, y - 0.03); g.lineTo(x + 0.01, y + 0.1); g.lineTo(x + 0.1, y - 0.07); }); }
  rod(g, BRONZE, 0.045, 0.04, -0.3, -0.2, -0.08, -0.02, 0.02, -0.28); rod(g, '#4d5064', 0.05, 0.04, 0.06, 0.34, 0.3, 0.12);
  for (const [a, r] of [[1.5, 0.19], [3.5, 0.26], [5.4, 0.2]] as const) { const x = Math.cos(a) * r, y = Math.sin(a) * r; dot(g, '#b9a6ff', x, y, 0.095, 0.045); dot(g, '#efe9ff', x - 0.02, y + 0.02, 0.04, 0); }
  g.restore(); g.beginPath(); g.arc(0, 0, 0.36, 1.75, 2.7); g.strokeStyle = '#fff'; g.globalAlpha *= 0.5; g.lineWidth = 0.045; g.stroke(); g.globalAlpha *= 2;
}
/** Long and low, head first to the left, a small lamp on every segment. */
function centipede(g: G, x: number, t: number) {
  for (let i = 7; i >= 0; i--) {
    const q = x + i * 0.155, y = 0.14 + Math.sin(t * 10 - i * 1.15) * 0.045, r = i ? 0.115 - (i > 5 ? (i - 5) * 0.012 : 0) : 0.14;
    for (const d of [-1, 1]) rod(g, ROSE, 0.035, 0.05, q + d * 0.04, y - 0.04, q + d * 0.09 + Math.sin(t * 16 - i * 1.6 + d) * 0.04, 0.005);
    dot(g, i % 2 ? PLUM : ROSE, q, y, r, 0.055);
    if (i) { rod(g, BRONZE, 0.03, 0.02, q, y + r - 0.02, q, y + r + 0.04); dot(g, '#efe9ff', q, y + r + 0.06, 0.042, 0.028); }
  }
  const y = 0.14 + Math.sin(t * 10) * 0.045;
  for (const d of [0, 0.09]) rod(g, ROSE, 0.035, 0.05, x - 0.04 + d, y + 0.1, x - 0.12 + d, y + 0.26, x - 0.21 + d, y + 0.27);
  dot(g, '#fff', x - 0.05, y + 0.03, 0.055, 0.025); dot(g, INK, x - 0.065, y + 0.025, 0.027, 0); rod(g, CREAM, 0.035, 0.05, x - 0.12, y - 0.06, x - 0.19, y - 0.03);
}
/** Wide wings, seen from the front; `flap` -1..1. */
function moth(g: G, flap: number) {
  for (const d of [-1, 1]) {
    g.save(); g.scale(d, 1); g.rotate(flap * 0.16);
    shape(g, PLUM, 0.08, () => { g.moveTo(0.05, -0.02); g.bezierCurveTo(0.34, 0.06, 0.66, -0.08, 0.52, -0.22); g.bezierCurveTo(0.4, -0.33, 0.14, -0.24, 0.04, -0.12); });
    shape(g, CREAM, 0.08, () => { g.moveTo(0.04, 0.04); g.bezierCurveTo(0.2, 0.34, 0.6, 0.46, 0.86, 0.32); g.bezierCurveTo(0.9, 0.14, 0.76, -0.06, 0.6, -0.04); g.bezierCurveTo(0.4, -0.1, 0.16, -0.08, 0.04, -0.04); });
    rod(g, ROSE, 0.05, 0, 0.62, 0.34, 0.76, 0.27, 0.78, 0.12); dot(g, TEAL, 0.47, 0.13, 0.12, 0.04); dot(g, '#efe9ff', 0.47, 0.13, 0.05, 0); dot(g, BRONZE, 0.42, -0.19, 0.04, 0);
    g.restore();
    rod(g, CREAM, 0.035, 0.06, d * 0.05, 0.18, d * 0.13, 0.38, d * 0.24, 0.42); dot(g, CREAM, d * 0.24, 0.42, 0.038, 0.025);
  }
  dot(g, ROSE, 0, -0.06, 0.12, 0.06, 0.24); for (const y of [-0.13, -0.21]) rod(g, PLUM, 0.035, 0, -0.08, y, 0.08, y);
  dot(g, ROSE, 0, 0.13, 0.13, 0.06, 0.11); for (const d of [-1, 1]) { dot(g, '#fff', d * 0.058, 0.14, 0.048, 0.022); dot(g, INK, d * 0.052, 0.13, 0.024, 0); }
}
/** The stolen copper pot the thief throws. */
function copper(g: G) {
  g.beginPath(); g.arc(0, 0.17, 0.2, 0.15, Math.PI - 0.15); g.strokeStyle = INK; g.lineWidth = 0.1; g.stroke(); g.strokeStyle = BRONZE; g.lineWidth = 0.045; g.stroke();
  shape(g, COPPER, 0.08, () => { g.moveTo(-0.22, 0.17); g.bezierCurveTo(-0.32, -0.02, -0.26, -0.22, 0, -0.22); g.bezierCurveTo(0.26, -0.22, 0.32, -0.02, 0.22, 0.17); });
  rod(g, '#ffc093', 0.045, 0, -0.19, 0.07, -0.2, -0.07, -0.13, -0.14); dot(g, BRONZE, 0, 0.18, 0.27, 0.05, 0.085); dot(g, '#5a2c26', 0, 0.185, 0.19, 0, 0.045); for (const x of [-0.09, 0.09]) dot(g, CREAM, x, -0.02, 0.024, 0.015);
}
/** A glass lantern at the end of its cord (the pivot is `len` above it); asleep pale violet, awake bright blue. */
function lantern(g: G, len: number, awake: boolean, t: number) {
  rod(g, BRONZE, 0.04, 0.06, 0, len, 0, 0.28);
  dot(g, awake ? '#8FF4FF' : '#8d7fd0', 0, 0, 0.26, 0.08); dot(g, awake ? '#fff' : '#b9a6ff', 0, -0.01, awake ? 0.17 : 0.12 + Math.sin(t * 3) * 0.012, 0);
  g.beginPath(); g.ellipse(0, 0, 0.12, 0.26, 0, 0, 7); g.moveTo(-0.26, 0); g.lineTo(0.26, 0); g.strokeStyle = INK; g.lineWidth = 0.065; g.stroke(); g.strokeStyle = BRONZE; g.lineWidth = 0.03; g.stroke();
  // Closed eyes while it sleeps.
  if (!awake) for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 0.055, -0.06, 0.035, Math.PI, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 0.022; g.stroke(); }
  rod(g, '#fff', 0.035, 0, -0.18, 0.08, -0.13, 0.15);
  shape(g, BRONZE, 0.06, () => { g.lineTo(-0.15, 0.22); g.lineTo(0.15, 0.22); g.lineTo(0.07, 0.33); g.lineTo(-0.07, 0.33); });
  shape(g, BRONZE, 0.06, () => { g.lineTo(-0.09, -0.24); g.lineTo(0.09, -0.24); g.lineTo(0, -0.36); });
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
        const roll = () => { g.save(); g.globalAlpha = ss(0.02, 0.1, k) * (1 - ss(0.45, 1, a)); g.translate(bx, by + Math.abs(Math.sin(t * 9)) * 0.03); g.scale(size, size); scarab(g, -t * 5, t); g.restore(); };
        const near = k > T - 0.08; if (!near) roll(); cast(0.42); this.fig.draw(p, t); if (near) roll();
        break;
      }
      case 'jump': {
        const u = (k - T) / 0.17; p.y += 0.66 * clamp(1 - u * u); p.tuck = clamp(1.2 - u * u); p.spread = 0.25 + p.tuck * 0.5; cast(0.42);
        this.fig.draw(p, t); g.save(); g.globalAlpha = ss(0, 0.06, k); g.translate(past(u, 1.05) - 0.5, 0); g.scale(1.22, 1.22); centipede(g, 0, t); g.restore();
        break;
      }
      case 'duck': {
        const u = (k - T) / 0.17; p.sq = go; p.spread = 0.25 + go * 0.4; p.blade = lerp(p.blade, 8, go); p.sy = lerp(p.sy, -0.3, go); cast(0.45);
        this.fig.draw(p, t); g.save(); g.globalAlpha = ss(0, 0.06, k); g.translate(past(u, 1.15), 1.6 + Math.sin(t * 11) * 0.035); moth(g, Math.sin(t * 11)); g.restore();
        break;
      }
      case 'shield': {
        const u = clamp((k - 0.14) / (T - 0.14)), a = clamp((k - T) / 0.3), bx = k < T ? lerp(1.5, 0.66, u) : 0.66 + a * 1.1, by = k < T ? lerp(1.95, 1.05, u * u) : 1.05 + a * 1.2 - a * a * 2.2;
        p.cross = go; p.spread = 0.25 + go * 0.35; p.sq = go * 0.12; cast(0.44); hex(g, 0, 0.88, 0.86, go, false); this.fig.draw(p, t); hex(g, 0, 0.88, 0.86, go, true);
        g.save(); g.globalAlpha = ss(0.02, 0.14, k) * (1 - ss(0.7, 1, a)); g.translate(bx, by); g.scale(1.15, 1.15); g.rotate(k < T ? (T - k) * 11 : -(k - T) * 22); copper(g); g.restore();
        const q = clamp((k - T) / 0.13); if (k >= T && q < 1) { burst(g, 0.55, 1.05, 0.2 + q * 0.1, 1 - ss(0.3, 1, q)); g.globalAlpha = 1 - q; for (let i = 0; i < 6; i++) { const d = i * 0.62 - 1.5, r = 0.2 + q * 0.34; rod(g, '#fff1c0', 0.035, 0.05, 0.6 + Math.cos(d) * r, 1.05 + Math.sin(d) * r, 0.6 + Math.cos(d) * (r + 0.13), 1.05 + Math.sin(d) * (r + 0.13)); } g.globalAlpha = 1; }
        break;
      }
      case 'slash': {
        const bx = lerp(1.5, 0.76, ss(0, T, k)), up = ss(T - 0.2, T - 0.08, k) * (1 - ss(T - 0.04, T, k)), cut = ss(T - 0.05, T + 0.02, k), home = ss(T + 0.18, T + 0.3, k), on = cut * (1 - home);
        p.x = -0.2; p.sy = lerp(lerp(p.sy, 0.34, up), -0.16, on); p.blade = lerp(lerp(p.blade, 118, up), -30, on); p.lean = on * 0.14; p.spread = 0.25 + on * 0.5;
        // It does not break: it swings from the top of the picture and stays lit.
        const lit = k >= T, q = Math.max(0, k - T) * LONG, swing = lit ? Math.sin(q * 6.5) * Math.exp(-q * 1.3) * 0.42 : Math.sin(t * 2) * 0.025, len = 1.45, fade = ss(0, 0.08, k) * (1 - ss(0.93, 1, k));
        const lx = bx + Math.sin(swing) * len, ly = 2.57 - Math.cos(swing) * len; if (lit) halo(g, lx, ly, 0.85 + Math.sin(t * 7) * 0.04, ss(T, T + 0.04, k) * fade, '#8ff4ff');
        cast(0.42); if (cut > 0) crescent(g, p.x + 0.06, 0.9, 1.18, 122, lerp(122, -40, cut), 1 - ss(T + 0.06, T + 0.18, k), CYAN, 0.4); this.fig.draw(p, t);
        g.save(); g.globalAlpha = fade; g.translate(lx, ly); g.rotate(swing); lantern(g, len, lit, t); g.restore();
        burst(g, bx - 0.24, ly, 0.3, ss(T - 0.005, T + 0.01, k) * (1 - ss(T + 0.04, T + 0.12, k)), '#e9feff');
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
