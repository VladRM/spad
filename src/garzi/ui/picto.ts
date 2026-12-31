/**
 * The drawings of the duels: the faces of the three guards, the big picture of ONE move (readable in a blink, so it begins in its most telling pose
 * and only nudges on), and the small films of the first card: he strikes, the robot gets out of the way and strikes back.
 */
import { art, h } from '../../ui/kit.ts';
import { burst, clamp, crescent, CYAN, dot, Figure, GOLD, INK, lerp, PALE, rest, ss, type Hand, type Pose } from '../../comun/ui/figure.ts';
import type { Answer, Kind } from '../types.ts';

type G = CanvasRenderingContext2D;
export type Mood = 'mad' | 'ouch' | 'out';
export const METAL: Record<Kind, { hi: string; mid: string; lo: string }> = {
  lance: { hi: '#6fe0b0', mid: '#1f9a6c', lo: '#0b4f3a' }, hammer: { hi: '#dd7d86', mid: '#9c3145', lo: '#4d1322' }, bow: { hi: '#bba4f5', mid: '#7450c4', lo: '#3a2375' },
};
const CREAM = '#EFE3D0', BRONZE = '#C98A35', DARK = '#1d1a28';

// ───────────────────────── faces, 64 x 64
const eyes = (l: number, r: number, y: number, s = 1) => {
  const at = (x: number, body: string) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`, two = (a: string, b = a) => at(l, a) + at(r, b);
  const ball = (side: number) => `<circle r="6" fill="#FFD23E"/><circle cx="${side * 1.2}" cy="1.200" r="2.500" fill="${INK}"/><path d="M${-side * 8} -9 L${side * 8} -1.500 V-10 H${-side * 8}Z" fill="${DARK}"/>`;
  return `<g class="gz-mad">${two(ball(1), ball(-1))}</g><g class="gz-ouch" stroke="#FFD23E" stroke-width="3.400">${two('<path d="M-4.500 -4.500 3.500 0-4.500 4.500"/>', '<path d="M4.500 -4.500-3.500 0 4.500 4.500"/>')}</g><g class="gz-out" stroke="#FFD23E" stroke-width="3.400">${two('<path d="M-5 2.500Q0-5.500 5 2.500"/>')}</g>`;
};
const inked = (d: string, fill: string, w = 4) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const wire = (d: string, c: string) => `<path d="${d}" stroke="${INK}" stroke-width="6"/><path d="${d}" stroke="${c}" stroke-width="2.800"/>`;
// The Lantern: his face is the flame, so it changes size with the mood. Orange: gold is only for danger.
const FIRE = '#FF7A1A', HOT = '#FFAE4A';
const knob = (x: number, y: number, r = 3.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${BRONZE}" stroke="${INK}" stroke-width="2"/>`;
const eye = (x: number) => `<circle cx="${x}" cy="36" r="5" fill="#fff"/><circle cx="${x < 32 ? x + 1.4 : x - 1.4}" cy="36.800" r="2.300" fill="${INK}"/>`;
const lines = (d: string, w = 2.6) => `<path d="${d}" stroke="${INK}" stroke-width="${w}"/>`;
const flame = {
  mad: inked('M33 22C32 27 38 29 42 25.500C42 31 46.500 34 45 41C43.500 47 38 50 32 50S20.500 47 19 41C17.500 34 22 31 22 25.500C26 29 31.500 27 33 22Z', FIRE, 1.6) + `<ellipse cx="32" cy="41" rx="11" ry="8" fill="${HOT}"/>`
    + eye(26.2) + eye(37.8) + lines('M20.500 29.500 30 33.500M43.500 29.500 34 33.500', 2.8) + inked('M25.500 43.500Q32 45 38.500 43.500Q37 49 32 49T25.500 43.500Z', '#7a1f12', 1.2),
  ouch: inked('M34 31C33 35 38 36 40 39C43 46 38 50 32 50S21 47 23 41C25 36 31 37 34 31Z', FIRE, 1) + `<ellipse cx="32" cy="43" rx="7" ry="6" fill="${HOT}"/>`
    + lines('M23.500 37 29 40.500 23.500 44M40.500 37 35 40.500 40.500 44') + lines('M27.500 47Q30 44.500 32 46.500T36.500 46', 2.2),
  out: inked('M32 23.500C33 28 39 30 43 26C43 32 48 34 46 40C45 47 39 50 32 50S19 47 18 40C16 33 21 32 20 26C25 30 31 29 32 23.500Z', FIRE, 2.2) + `<ellipse cx="32" cy="39" rx="11.500" ry="10" fill="${HOT}"/>`
    + lines('M21.500 37Q26 30.500 30.500 37M33.500 37Q38 30.500 42.500 37') + inked('M23.500 41H40.500Q39 49.500 32 49.500T23.500 41Z', '#7a1f12', 2),
};
const LANTERN = inked('M11 22H53L46 51H18Z', '#a8420f', 3.5) + '<path d="M17 25H47L42.500 49H21.500Z" fill="#ff8a26" fill-opacity=".55"/>' + `<g transform="translate(-8.960 -11.500) scale(1.280)">${(['mad', 'ouch', 'out'] as const).map((m) => `<g class="gz-${m}">${flame[m]}</g>`).join('')}</g>`
  + `<path d="M11 22H53L46 51H18Z" stroke="${BRONZE}" stroke-width="3"/><path d="M15.500 26 20 45" stroke="#fff" stroke-opacity=".45" stroke-width="2"/>`
  + inked('M15 51H49L46 57H18Z', BRONZE, 3) + inked('M24 57H40V62H24Z', METAL.lance.mid, 3)
  + inked('M32 6C35 13 44 17 57 19V24H7V19C20 17 29 13 32 6Z', METAL.lance.mid) + `<path d="M29 12C25 16 19 18 13 19.500" stroke="${METAL.lance.hi}" stroke-width="2.500"/>`
  + knob(32, 5.5) + knob(8, 22) + knob(32, 22) + knob(56, 22);
const FACE: Record<Kind, string> = {
  lance: LANTERN,
  hammer: inked('M32 15C48 15 58 26 58 40L52 52H12L6 40C6 26 16 15 32 15Z', METAL.hammer.mid) + `<path d="M11 36C13 27 18 22 24 20" stroke="${METAL.hammer.hi}" stroke-width="3"/>`
    + `<rect x="12" y="28" width="40" height="17" rx="7" fill="${DARK}" stroke="${INK}" stroke-width="3"/>` + eyes(22, 42, 37) + inked('M15 46H49L43 59H21Z', BRONZE, 3.5) + `<path d="M26 50v5M32 50v5M38 50v5" stroke="${INK}" stroke-width="2.500"/>`
    + inked('M24 28C22 14 27 4 43 1C38 9 38 18 41 28L32.500 32Z', BRONZE, 3.5) + '<path d="M28.500 24C27.500 15 30 9 35 6" stroke="#f3cf8b" stroke-width="2.500"/>',
  bow: wire('M27 16C25 4 14 0 5 9M37 16C39 4 50 0 59 9', METAL.bow.hi) + inked('M32 12C46 12 55 18 55 28C54 42 44 53 32 61C20 53 10 42 9 28C9 18 18 12 32 12Z', METAL.bow.mid) + `<path d="M14 25C16 18 22 15.500 28 15" stroke="${METAL.bow.hi}" stroke-width="3"/>`
    + inked('M12 27C24 25 40 25 52 27C51 37 44 43 32 45C20 43 13 37 12 27Z', DARK, 3) + eyes(22.5, 41.5, 34.5) + inked('M23 48C28 50 36 50 41 48L32 58Z', CREAM, 3),
};
/** The face with all its moods; `data-mood` on it or around it says which one is seen. */
export const face = (kind: Kind) => { const e = art('gz-face', '0 0 64 64', FACE[kind]); e.dataset.mood = 'mad'; return e; };
const pictures = new Map<string, HTMLImageElement>();
function picture(kind: Kind, mood: Mood) {
  let i = pictures.get(kind + mood);
  if (!i) {
    i = new Image(); pictures.set(kind + mood, i);
    const other = (['mad', 'ouch', 'out'] as const).filter((m) => m !== mood).map((m) => `.gz-${m}`).join();
    i.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round"><style>${other}{display:none}</style>${FACE[kind]}</svg>`)}`;
  }
  return i;
}

// ───────────────────────── strokes
/** Lines with an edge of ink. */
function rod(g: G, c: string, w: number, ...p: number[]) {
  g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
  g.strokeStyle = INK; g.lineWidth = w + 0.07; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke();
}
function shape(g: G, c: string, edge: number, ...p: number[]) {
  g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.closePath();
  g.strokeStyle = INK; g.lineWidth = edge; g.stroke(); g.fillStyle = c; g.fill();
}
/** A fat arrow around (x, y) towards `deg`. */
function arrow(g: G, x: number, y: number, deg: number, size: number, c: string) {
  g.save(); g.translate(x, y); g.rotate(deg * Math.PI / 180); g.scale(size, size);
  shape(g, c, 0.24, 0.62, 0, 0.02, 0.56, 0.02, 0.22, -0.6, 0.22, -0.6, -0.22, 0.02, -0.22, 0.02, -0.56); g.restore();
}
/** The way of a blow: a golden streak with a white core, thin where it began. */
function streak(g: G, x1: number, y1: number, x2: number, y2: number, w: number, bow = 0) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + bow, draw = (c: string, k: number) => { g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(mx, my + k, x2, y2 + k * 0.6); g.lineTo(x2, y2 - k * 0.6); g.quadraticCurveTo(mx, my - k, x1, y1); g.closePath(); g.fillStyle = c; g.fill(); };
  draw(INK, w + 0.07); draw(GOLD, w); draw('#fff6cf', w * 0.35);
}
function hex(g: G, x: number, y: number, r: number, alpha: number, front: boolean) {
  g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * Math.PI / 3) * r, y + Math.sin(i * Math.PI / 3) * r); g.closePath();
  if (!front) { g.globalAlpha = alpha * 0.42; g.fillStyle = CYAN; g.fill(); } else { g.globalAlpha = alpha; g.strokeStyle = INK; g.lineWidth = 0.15; g.stroke(); g.strokeStyle = CYAN; g.lineWidth = 0.09; g.stroke(); g.strokeStyle = PALE; g.lineWidth = 0.035; g.stroke(); }
  g.globalAlpha = 1;
}
function rays(g: G, x: number, y: number, r: number, turn: number, alpha: number) {
  g.globalAlpha = alpha; g.fillStyle = PALE;
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + turn, q = i % 2 ? r * 0.78 : r; g.beginPath(); g.moveTo(x + Math.cos(a - 0.09) * r * 0.42, y + Math.sin(a - 0.09) * r * 0.42); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.lineTo(x + Math.cos(a + 0.09) * r * 0.42, y + Math.sin(a + 0.09) * r * 0.42); g.fill(); }
  g.globalAlpha = 1;
}
const REST = rest();

// ───────────────────────── one move, big
/** 'down': the sword is up long enough, now it comes down. */
export type Big = Answer | 'strike' | 'special' | 'down';
const FLOOR = 0.22, WIDE: Record<Big, number> = { jump: 2.42, duck: 2.1, side: 2.35, shield: 2.05, strike: 2.25, special: 2.5, down: 2.5 };
export class Move {
  readonly el: HTMLCanvasElement; move: Big;
  /** Which way a step goes; 0 = either. */
  dir: -1 | 0 | 1 = 0;
  private readonly g: G; private readonly fig: Figure; private readonly p = rest();
  constructor(move: Big, o: { hand?: Hand; size?: number } = {}) {
    this.move = move; this.el = h('canvas', 'gz-move'); this.el.width = this.el.height = o.size ?? 360; this.el.setAttribute('aria-hidden', 'true');
    this.g = this.el.getContext('2d')!; this.fig = new Figure(this.g, 'robot', o.hand);
  }
  set hand(x: Hand) { this.fig.hand = x; }
  /** t = seconds since it came. */
  draw(t: number) {
    const { g, el, move, p } = this, s = el.width / WIDE[move], m = this.fig.hand === 'left' ? -1 : 1;
    // Two nudges a second, out quickly and back slowly; the first picture is already the whole pose.
    const u = t * 2 % 1, n = ss(0, 0.25, u) * (1 - ss(0.35, 1, u));
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, el.width, el.height); g.setTransform(s, 0, 0, -s, el.width / 2, el.height - FLOOR * s); g.lineCap = g.lineJoin = 'round';
    Object.assign(p, REST); p.happy = true;
    const shadow = (x: number, w: number) => { g.globalAlpha = 0.4; dot(g, '#050818', x, 0, w, 0, 0.08); g.globalAlpha = 1; };
    switch (move) {
      case 'jump':
        p.y = 0.5 + n * 0.1; p.tuck = 0.75; p.spread = 0.9; p.fx = -0.52; p.fy = 0.16; p.sx = 0.5; p.sy = 0.12; p.blade = 48;
        shadow(0, 0.3); for (const x of [-0.84, 0.84]) arrow(g, x, 1 + n * 0.16, 90, 0.46, GOLD); streak(g, 1.1, 0.12, -1.1, 0.16, 0.17, -0.1); break;
      case 'duck':
        p.sq = 1 - n * 0.08; p.spread = 0.6; p.blade = 100; p.sx = 0.4; p.sy = -0.3; p.fy = -0.18;
        shadow(0, 0.5); for (const x of [-0.78, 0.78]) arrow(g, x, 0.78 - n * 0.16, -90, 0.46, GOLD); streak(g, 1.02, 1.54, -1.02, 1.5, 0.18, 0.12); break;
      case 'side': {
        const d = this.dir || (Math.floor(t / 1) % 2 ? -1 : 1);
        p.x = d * (0.1 + n * 0.06); p.y = 0.06; p.spread = 1; p.lean = d * 0.3; p.wind = -d; p.blade = 80; if (d * m > 0) { p.sx = 0.3; p.sy = -0.1; }
        g.save(); g.translate(-d * 0.8, 0); g.rotate(-Math.PI / 2); streak(g, -2, 0, -0.1, 0, 0.2); g.restore(); burst(g, -d * 0.8, 0.12, 0.32, 1); shadow(p.x, 0.42); arrow(g, d * (0.84 + n * 0.07), 0.72, d > 0 ? 0 : 180, 0.46, GOLD);
        break;
      }
      case 'shield':
        p.cross = 1; p.spread = 0.6; p.sq = 0.12 + n * 0.08; shadow(0, 0.45); hex(g, 0, 0.88, 0.92, 1, false); break;
      case 'strike': case 'down': {
        p.sx = -0.2; p.sy = -0.12; p.blade = 205; p.lean = -0.18; p.spread = 0.8; p.wind = 0.8; p.x = 0.12; shadow(p.x, 0.45);
        if (move === 'down') { p.sx = 0.32; p.sy = -0.2; p.blade = -24; p.lean = 0.1; p.x = -0.05; p.sq = 0.3; }
        if (m < 0) p.x = -p.x;
        break;
      }
      case 'special': p.sx = 0.1; p.sy = 0.56; p.fx = -0.04; p.fy = 0.5; p.blade = 90; p.spread = 0.35; p.glow = 1; p.y = n * 0.05; shadow(0, 0.4); rays(g, 0.1 * m, 1.85, 0.95, t * 0.8, 0.55 + n * 0.3); for (const x of [-0.98, 0.98]) arrow(g, x, 0.8 + n * 0.16, 90, 0.4, CYAN); break;
    }
    if (m < 0) { p.sx = -p.sx; p.fx = -p.fx; p.blade = 180 - p.blade; if (move === 'strike' || move === 'down') { p.lean = -p.lean; p.wind = -p.wind; } }
    // The light of a cut hangs behind the robot, who stays seen whole.
    if (move === 'strike') { const a = (d: number) => (m > 0 ? d : 180 - d); crescent(g, 0, 0.86, 1.1, a(20), a(210), 1, CYAN, 0.42 + n * 0.1); }
    if (move === 'down') { const a = (d: number) => (m > 0 ? d : 180 - d); crescent(g, 0, 0.86, 1.24, a(125), a(-34), 1, CYAN, 0.6 + n * 0.1); }
    this.fig.draw(p, 1 + t);
    if (move === 'shield') { hex(g, 0, 0.88, 0.92, 1, true); streak(g, 1.05, 2, 0.6 + n * 0.06, 1.36 + n * 0.08, 0.12); burst(g, 0.58, 1.32, 0.28 + n * 0.08, 1); }
    if (move === 'strike') burst(g, -0.86 * m, 0.42, 0.3 + n * 0.08, 1);
    if (move === 'down') burst(g, 0.96 * m, 0.2, 0.34 + n * 0.08, 1);
  }
}

// ───────────────────────── the films of the first card
export type Link = Answer | 'special';
/** Seconds of one round; when the blow passes; when his own lands. */
const LONG = 2.7, PASS = 0.36, HIT = 0.62, W = 3.5, /** the arrow leaves the shield */ BACK = 0.42;
const OF: Record<Link, Kind> = { jump: 'lance', duck: 'lance', side: 'hammer', shield: 'bow', special: 'hammer' };
export class LinkFilm {
  readonly el: HTMLCanvasElement; /** he is striking back now */ second = false;
  private readonly g: G; private readonly fig: Figure; private readonly p = rest(); private readonly kind: Kind; private readonly mad: HTMLImageElement; private readonly ouch: HTMLImageElement;
  constructor(private readonly what: Link, private readonly hand: Hand = 'right') {
    this.el = h('canvas', 'gz-film'); this.el.width = 440; this.el.height = 330; this.el.setAttribute('aria-hidden', 'true'); this.g = this.el.getContext('2d')!; this.fig = new Figure(this.g, 'robot', hand);
    this.kind = OF[what]; this.mad = picture(this.kind, 'mad'); this.ouch = picture(this.kind, 'ouch');
  }
  draw(t: number) {
    const { g, el, what, p } = this, k = t / LONG % 1, s = el.width / W; this.second = k >= 0.48;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, el.width, el.height); g.setTransform(s, 0, 0, -s, el.width / 2, el.height - 0.2 * s); g.lineCap = g.lineJoin = 'round';
    // The robot: out of the way, then at him, then home.
    const away = ss(0.22, 0.32, k) * (1 - ss(0.48, 0.56, k)), go = what === 'shield' ? 0 : ss(0.5, HIT, k), home = ss(0.85, 0.97, k), fly = go * (1 - go) * 4, on = go * (1 - home), near = what === 'special' ? -0.45 : -0.1, from = what === 'side' ? -0.5 : -0.95;
    Object.assign(p, REST); p.happy = k > PASS + 0.04; p.x = lerp(from, near, on); p.wind = what === 'shield' ? 0 : -(ss(0.5, 0.56, k) - ss(0.62, 0.8, k)); p.spread = 0.2 + on * 0.5;
    const m = this.hand === 'left' ? -1 : 1, up = ss(0.46, 0.53, k) * (1 - ss(0.55, HIT, k)); p.sx *= m; p.fx *= m; if (m < 0) p.blade = 180 - p.blade;
    switch (what) {
      case 'jump': p.y = away * 0.72 + fly * 0.5; p.tuck = Math.max(away, fly * 0.6); break;
      case 'duck': p.sq = Math.max(away, on * 0.75); break;
      case 'side': p.x = lerp(lerp(from, -1.3, ss(0.22, 0.33, k)), near, go); p.x = lerp(p.x, from, home); p.y = Math.sin(ss(0.22, 0.33, k) * Math.PI) * 0.16; p.lean = -away * 0.25; break;
      case 'shield': p.cross = ss(0.18, 0.27, k) * (1 - ss(HIT, HIT + 0.1, k)); break;
      case 'special': { const r = ss(0.2, 0.3, k) * (1 - ss(0.52, 0.6, k)); p.sx = lerp(p.sx, 0.08 * m, r); p.sy = lerp(p.sy, 0.56, r); p.fx = lerp(p.fx, 0, r); p.fy = lerp(p.fy, 0.5, r); p.blade = lerp(p.blade, 90, r); p.glow = ss(0.28, 0.46, k) * (1 - ss(0.7, 0.8, k)); p.happy = k > 0.2; }
    }
    if (what !== 'special' && what !== 'shield') { p.sy = lerp(p.sy, 0.34, up); p.blade = lerp(p.blade, 112, up); }
    p.sx = lerp(p.sx, 0.42, on); p.sy = lerp(p.sy, what === 'duck' ? -0.34 : -0.12, on); p.blade = lerp(p.blade, what === 'duck' ? -8 : -20, on); p.lean += on * 0.16;
    const back = ss(HIT, HIT + 0.05, k) * (1 - ss(0.84, 0.96, k)), gx0 = 0.92 + back * 0.12;
    g.globalAlpha = 0.35; dot(g, '#050818', p.x, 0, 0.42 - p.y * 0.2, 0, 0.075); dot(g, '#050818', gx0, 0, 0.5, 0, 0.08); g.globalAlpha = 1;
    if (what === 'shield') hex(g, p.x, 0.88, 0.82, p.cross, false);
    if (what === 'special') { rays(g, p.x + 0.08 * m, 1.75, 0.8, t, p.glow * 0.7); this.lights(k, p.x); }
    this.guard(k, gx0, back);
    if (what === 'jump' || what === 'duck') { const u = ss(PASS - 0.1, PASS + 0.05, k), a = 1 - ss(PASS + 0.05, PASS + 0.16, k), y = what === 'jump' ? 0.16 : 1.52; if (u > 0 && a > 0) { g.globalAlpha = a; streak(g, 0.7, y, lerp(0.7, -1.75, u), y, 0.14, what === 'jump' ? -0.06 : 0.08); g.globalAlpha = 1; } }
    const cut = ss(0.54, HIT + 0.01, k), fade = 1 - ss(HIT + 0.05, HIT + 0.2, k), big = what === 'special';
    if (cut > 0 && what !== 'shield') crescent(g, p.x + 0.06, 0.84 + p.y, big ? 1.3 : 1, 118, lerp(118, -38, cut), fade, CYAN, big ? 0.6 : 0.36);
    this.fig.draw(p, t);
    if (what === 'shield') { hex(g, p.x, 0.88, 0.82, p.cross, true); this.shot(k, p.x); }
    if (k > HIT) burst(g, what === 'duck' ? 0.6 : 0.5, what === 'duck' ? 0.34 : what === 'jump' ? 1.36 : 0.86, (big ? 0.46 : 0.32) + ss(HIT, HIT + 0.08, k) * 0.12, 1 - ss(HIT + 0.08, HIT + 0.2, k));
  }
  /** Three lights go into the raised sword. */
  private lights(k: number, x: number) { const g = this.g; for (let i = 0; i < 3; i++) { const u = ss(0.12 + i * 0.07, 0.3 + i * 0.07, k); if (u >= 1 || k < 0.02) continue; const a = 2.5 - i * 0.75, r = (1 - u) * 1.05; dot(g, CYAN, x + 0.05 + Math.cos(a) * r, 1.35 + Math.sin(a) * r * 0.75 + u * 0.4, 0.13); dot(g, '#fff', x + 0.05 + Math.cos(a) * r, 1.35 + Math.sin(a) * r * 0.75 + u * 0.4, 0.06, 0); } }
  /** His arrow: to the shield, and home again by itself. */
  private shot(k: number, x: number) {
    const g = this.g, there = clamp((k - 0.26) / (PASS - 0.26)), home = clamp((k - BACK) / (HIT - BACK)), hold = 0.55 + x;
    if (k < 0.26 || k > HIT || (k > PASS + 0.02 && k < BACK)) { if (k > PASS && k < PASS + 0.14) burst(g, hold, 0.98, 0.26, 1 - (k - PASS) / 0.14); return; }
    const at = k < BACK ? lerp(0.75, hold + 0.25, there) : lerp(hold, 0.8, home), dir = k < BACK ? -1 : 1, c = dir < 0 ? GOLD : CYAN;
    rod(g, c, 0.07, at, 0.98, at - dir * 0.5, 0.98); shape(g, c, 0.09, at + dir * 0.22, 0.98, at - dir * 0.04, 1.12, at - dir * 0.04, 0.84);
  }
  private guard(k: number, x: number, back: number) {
    const { g, kind } = this, c = METAL[kind], fat = kind === 'hammer', wind = ss(0.04, 0.2, k) * (1 - ss(PASS - 0.1, PASS, k)), hit = ss(PASS - 0.1, PASS, k) * (1 - ss(0.74, 0.9, k));
    g.save(); g.translate(x, 0); g.rotate(-back * 0.26);
    for (const q of [-1, 1]) { rod(g, CREAM, fat ? 0.16 : 0.09, q * 0.12, 0.5, q * (fat ? 0.26 : 0.34), 0.3, q * (fat ? 0.24 : 0.26), 0.06); dot(g, c.mid, q * 0.27 - 0.04, 0.05, 0.13, 0.035, 0.07); }
    dot(g, c.mid, 0, fat ? 0.72 : 0.72, fat ? 0.46 : 0.2, 0.045, fat ? 0.4 : 0.32); if (fat) dot(g, CREAM, -0.12, 0.66, 0.24, 0.03, 0.27); else dot(g, CREAM, -0.05, 0.62, 0.1, 0.025, 0.16);
    if (kind === 'lance') { rod(g, BRONZE, 0.07, -0.16, 0.6, 0.16, 0.6); for (const q of [-0.04, 0.07]) { rod(g, BRONZE, 0.03, q, 0.58, q * 1.6, 0.42); dot(g, BRONZE, q * 1.6, 0.4, 0.04, 0.025, 0.04); } }
    // His weapon: up while he winds up, then through.
    const hx = fat ? -0.36 : -0.26, hy = 0.82;
    if (kind === 'lance') {
      const low = this.what === 'jump', a = lerp(lerp(118, low ? 60 : 30, wind), low ? 206 : 158, hit) * Math.PI / 180, ox = Math.cos(a), oy = Math.sin(a); rod(g, '#6b5a50', 0.06, hx - ox * 0.45, hy - oy * 0.45, hx + ox * 0.62, hy + oy * 0.62);
      shape(g, wind > 0.3 || (hit > 0 && k < 0.45) ? GOLD : CREAM, 0.08, hx + ox * 1.02, hy + oy * 1.02, hx + ox * 0.56 - oy * 0.1, hy + oy * 0.56 + ox * 0.1, hx + ox * 0.56 + oy * 0.1, hy + oy * 0.56 - ox * 0.1);
    } else if (fat) {
      const still = this.what === 'special', a = lerp(lerp(70, 96, wind), still ? 70 : 212, hit) * Math.PI / 180, ox = Math.cos(a), oy = Math.sin(a), len = still ? 0.8 : lerp(0.85, 1.15, hit); rod(g, '#4a4d60', 0.08, hx, hy, hx + ox * len, hy + oy * len);
      g.save(); g.translate(hx + ox * len, hy + oy * len); g.rotate(a); shape(g, wind > 0.3 && !still || (hit > 0 && k < 0.5 && !still) ? GOLD : '#6e6a80', 0.09, -0.17, -0.27, 0.17, -0.27, 0.17, 0.27, -0.17, 0.27); g.restore();
      if (!still && k > PASS && k < PASS + 0.16) burst(g, hx + ox * len - 0.1, 0.12, 0.3, 1 - (k - PASS) / 0.16);
    } else {
      g.beginPath(); g.arc(-0.2, hy, 0.5, Math.PI * 0.62, Math.PI * 1.38); g.strokeStyle = INK; g.lineWidth = 0.15; g.stroke(); g.strokeStyle = BRONZE; g.lineWidth = 0.08; g.stroke();
      const pull = wind * 0.3; g.beginPath(); g.moveTo(-0.38, hy + 0.46); g.lineTo(-0.34 + pull, hy + 0.1); g.lineTo(-0.38, hy - 0.46); g.strokeStyle = '#fff'; g.lineWidth = 0.025; g.stroke();
    }
    rod(g, c.mid, 0.1, -0.05, 0.92, hx, hy); if (!fat) rod(g, c.mid, 0.09, 0.14, 0.92, 0.02 + wind * 0.12, 0.7);
    const img = back > 0.1 ? this.ouch : this.mad, size = fat ? 0.95 : 0.88;
    if (img.complete && img.naturalWidth) { g.save(); g.translate(-0.04, fat ? 1.28 : 1.4); g.scale(1, -1); g.drawImage(img, -size / 2, -size / 2, size, size); g.restore(); }
    g.restore();
    // A plate flies off him.
    if (back > 0 && k < 0.86) { const u = (k - HIT) / 0.24; g.save(); g.globalAlpha = 1 - ss(0.7, 1, u); g.translate(x + 0.1 + u * 0.5, 1 + u * 1.5 - u * u * 2); g.rotate(-u * 6); shape(g, c.hi, 0.06, -0.12, -0.08, 0.08, -0.12, 0.14, 0.06, -0.06, 0.12); g.restore(); }
  }
}

/** Plays a set of films, 30 pictures a second, until stopped. */
export class Reel {
  private raf = 0; private no = -1;
  start(draw: (t: number) => void) {
    const t0 = performance.now(); this.stop(); this.no = -1;
    const go = () => { this.raf = requestAnimationFrame(go); const s = (performance.now() - t0) / 1000, no = Math.floor(s * 30); if (no !== this.no) { this.no = no; draw(s); } };
    go();
  }
  stop() { cancelAnimationFrame(this.raf); }
}
