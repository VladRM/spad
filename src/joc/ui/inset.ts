/** "You, in front of the camera": a cartoon child seen as in a mirror, moved by the sword samples. Shows which real move makes which move on screen. */
import './joc.css';
import type { CutDir, Hand, SwordSample } from '../types.ts';
import { DIR_DEG, h } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';

interface P { x: number; y: number }
const W = 320, H = 236, S = 54, CX = 160, CY = 138;           // canvas size, pixels per shoulder width, middle of the shoulders
const REST = { hilt: { x: 0.72, y: -0.95 }, tip: { x: 1.35, y: 0.75 } };
const INK = '#2b2433', SKIN = '#f2b98f', SHIRT = '#3f8fd9', SHIRT2 = '#2f74b8', UPPER = 0.78, FORE = 0.74;
const mix = (a: P, b: P, k: number): P => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

export class PlayerInset {
  private readonly cv = h('canvas');
  private readonly label = h('span');
  private readonly el = h('figure', 'j-inset', this.cv, this.label);
  private readonly g: CanvasRenderingContext2D;
  private hilt: P = REST.hilt; private tip: P = REST.tip;
  private trail: { p: P; t: number }[] = [];
  hand: Hand;

  constructor(root: HTMLElement, o: { hand?: Hand } = {}) {
    this.hand = o.hand ?? 'right';
    const r = Math.min(2, window.devicePixelRatio || 1);
    this.cv.width = W * r; this.cv.height = H * r;
    this.g = this.cv.getContext('2d')!;
    this.g.scale(r, r);
    this.el.hidden = true;
    root.append(this.el);
  }
  show(on: boolean) { this.el.hidden = !on; this.trail = []; }
  dispose() { this.el.remove(); }

  /** Call every frame. null: the child waits with the sword low. */
  draw(s: SwordSample | null, hint: { dir?: CutDir; guard?: number } = {}) {
    if (this.el.hidden) return;
    const m = this.hand === 'left' ? -1 : 1, now = performance.now();
    const text = tt('inset');
    if (this.label.textContent !== text) this.label.textContent = text;
    if (s && [s.hilt.x, s.hilt.y, s.tip.x, s.tip.y].every(Number.isFinite)) { this.hilt = s.hilt; this.tip = s.tip; }
    else { this.hilt = mix(this.hilt, { x: REST.hilt.x * m, y: REST.hilt.y }, 0.12); this.tip = mix(this.tip, { x: REST.tip.x * m, y: REST.tip.y }, 0.12); }
    this.trail.push({ p: this.tip, t: now });
    while (this.trail.length && now - this.trail[0]!.t > 260) this.trail.shift();

    const g = this.g;
    this.room();
    // Body follows the sword a little: it feels alive.
    const lean = Math.max(-0.16, Math.min(0.16, this.hilt.x * 0.07));
    g.save(); g.translate(CX, CY); g.lineCap = g.lineJoin = 'round';
    const free: P = { x: -m * 0.5, y: 0 }, busy: P = { x: m * 0.5, y: 0 };
    this.body(lean);
    this.arm(free, { x: -m * 0.86, y: -1.18 }, -m);
    this.head(lean);
    if (hint.guard !== undefined) this.guard(hint.guard);
    if (hint.dir) this.arrow(hint.dir);
    this.swish();
    this.arm(busy, this.hilt, m);
    this.sword();
    g.restore();
  }

  private path(ps: P[], color: string, w: number) {
    const g = this.g;
    g.beginPath(); ps.forEach((p, i) => (i ? g.lineTo(p.x * S, -p.y * S) : g.moveTo(p.x * S, -p.y * S)));
    g.strokeStyle = color; g.lineWidth = w; g.stroke();
  }
  private dot(p: P, r: number, fill: string, edge = 3) {
    const g = this.g;
    g.beginPath(); g.arc(p.x * S, -p.y * S, r * S, 0, 7); g.fillStyle = fill; g.fill();
    if (edge) { g.strokeStyle = INK; g.lineWidth = edge; g.stroke(); }
  }
  private room() {
    const g = this.g;
    g.fillStyle = '#d9e6ee'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#c3d5e2'; for (let x = 12; x < W; x += 44) g.fillRect(x, 0, 16, H);
    g.fillStyle = '#c99f74'; g.fillRect(0, H - 26, W, 26);
    g.fillStyle = '#f7f3ea'; g.fillRect(0, H - 32, W, 7);
  }
  private body(lean: number) {
    const g = this.g;
    // trousers, going out of the picture
    this.path([{ x: -0.24, y: -1.5 }, { x: -0.3, y: -2.6 }], INK, 27); this.path([{ x: 0.24, y: -1.5 }, { x: 0.3, y: -2.6 }], INK, 27);
    this.path([{ x: -0.24, y: -1.5 }, { x: -0.3, y: -2.6 }], '#53607c', 21); this.path([{ x: 0.24, y: -1.5 }, { x: 0.3, y: -2.6 }], '#53607c', 21);
    // T-shirt with a sun on it
    g.beginPath();
    g.moveTo((-0.5 + lean * 0.4) * S, -0.08 * S); g.quadraticCurveTo(0, -0.3 * S, (0.5 + lean * 0.4) * S, -0.08 * S);
    g.lineTo(0.47 * S, 1.62 * S); g.quadraticCurveTo(0, 1.76 * S, -0.47 * S, 1.62 * S); g.closePath();
    g.fillStyle = SHIRT; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    this.dot({ x: lean * 0.3, y: -0.62 }, 0.17, '#ffd257', 0);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); this.path([{ x: lean * 0.3 + c * 0.24, y: -0.62 + s * 0.24 }, { x: lean * 0.3 + c * 0.31, y: -0.62 + s * 0.31 }], '#ffd257', 3); }
  }
  private head(lean: number) {
    const g = this.g, x = lean * 1.3, y = 0.66, look = Math.max(-1, Math.min(1, this.tip.x / 2)) * 0.05;
    this.path([{ x: lean * 0.6, y: 0.05 }, { x, y: 0.4 }], INK, 18); this.path([{ x: lean * 0.6, y: 0.05 }, { x, y: 0.4 }], SKIN, 12);
    this.dot({ x: x - 0.44, y: y - 0.02 }, 0.1, SKIN); this.dot({ x: x + 0.44, y: y - 0.02 }, 0.1, SKIN);
    this.dot({ x, y }, 0.44, SKIN);
    // hair
    g.beginPath(); g.arc(x * S, -(y + 0.03) * S, 0.46 * S, Math.PI * 1.02, Math.PI * 1.98);
    g.quadraticCurveTo((x + 0.26) * S, -(y + 0.34) * S, (x + 0.08) * S, -(y + 0.2) * S); g.quadraticCurveTo((x - 0.16) * S, -(y + 0.32) * S, (x - 0.46) * S, -(y + 0.05) * S); g.closePath();
    g.fillStyle = '#7a4a2a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    // face
    this.dot({ x: x - 0.16 + look, y: y - 0.02 }, 0.052, INK, 0); this.dot({ x: x + 0.16 + look, y: y - 0.02 }, 0.052, INK, 0);
    this.dot({ x: x - 0.27, y: y - 0.14 }, 0.07, '#ee9079', 0); this.dot({ x: x + 0.27, y: y - 0.14 }, 0.07, '#ee9079', 0);
    g.beginPath(); g.arc((x + look) * S, -(y - 0.12) * S, 0.13 * S, 0.25, Math.PI - 0.25); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
  }
  /** Two bones; the elbow falls down and outwards. `side`: +1 on the right of the picture. */
  private arm(from: P, want: P, side: number) {
    const dx = want.x - from.x, dy = want.y - from.y, real = Math.hypot(dx, dy) || 1e-3;
    const d = Math.min(real, UPPER + FORE - 0.02), k = Math.max(1, real / d), a = UPPER * k, b = FORE * k; // a very long reach stretches the arm a little instead of losing the sword
    const along = (a * a - b * b + real * real) / (2 * real), up = Math.sqrt(Math.max(0, a * a - along * along));
    const ux = dx / real, uy = dy / real, e1 = { x: from.x + ux * along - uy * up, y: from.y + uy * along + ux * up }, e2 = { x: from.x + ux * along + uy * up, y: from.y + uy * along - ux * up };
    const score = (p: P) => p.x * side * 0.8 - p.y, elbow = score(e1) > score(e2) ? e1 : e2, cuff = mix(from, elbow, 0.62);
    this.path([from, elbow, want], INK, 20); this.path([from, elbow, want], SKIN, 14);
    this.path([from, cuff], INK, 25); this.path([from, cuff], side > 0 ? SHIRT : SHIRT2, 19);
    this.dot(want, 0.17, SKIN);
  }
  private sword() {
    const a = this.hilt, dx = this.tip.x - a.x, dy = this.tip.y - a.y, l = Math.hypot(dx, dy) || 1, at = (k: number): P => ({ x: a.x + dx * k, y: a.y + dy * k });
    const nx = -dy / l, ny = dx / l, g0 = at(0.13);
    this.path([at(-0.13), at(1.1)], INK, 17); this.path([at(0.13), at(1.1)], '#eef6fb', 11); this.path([at(-0.13), at(0.1)], '#7b8194', 11);
    this.path([at(0.17), at(0.32)], '#2fd74a', 13); this.path([at(0.87), at(1.03)], '#ff4fae', 13);
    this.path([{ x: g0.x - nx * 0.24, y: g0.y - ny * 0.24 }, { x: g0.x + nx * 0.24, y: g0.y + ny * 0.24 }], INK, 12);
    this.path([{ x: g0.x - nx * 0.24, y: g0.y - ny * 0.24 }, { x: g0.x + nx * 0.24, y: g0.y + ny * 0.24 }], '#F27530', 7);
    this.dot(a, 0.15, SKIN);
  }
  private swish() {
    const t = this.trail;
    for (let i = 1; i < t.length; i++) {
      if (Math.hypot(t[i]!.p.x - t[i - 1]!.p.x, t[i]!.p.y - t[i - 1]!.p.y) < 0.04) continue;
      this.g.globalAlpha = 0.65 * i / t.length; this.path([t[i - 1]!.p, t[i]!.p], '#38b9e6', 4 + 12 * i / t.length);
    }
    this.g.globalAlpha = 1;
  }
  private guard(deg: number) {
    const r = deg * Math.PI / 180, c = Math.cos(r) * 1.55, s = Math.sin(r) * 1.55, o = 0.35, g = this.g;
    g.setLineDash([2, 13]); this.path([{ x: -c, y: o - s }, { x: c, y: o + s }], '#fff', 12); this.path([{ x: -c, y: o - s }, { x: c, y: o + s }], '#0e9fd0', 8); g.setLineDash([]);
  }
  private arrow(dir: CutDir) {
    const r = DIR_DEG[dir] * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), o = 0.35, e = { x: c * 1.6, y: o + s * 1.6 };
    const wing = (d: number): P => ({ x: e.x - Math.cos(r + d) * 0.46, y: e.y - Math.sin(r + d) * 0.46 });
    for (const [color, w] of [[INK, 14], ['#ffc02c', 8]] as const) { this.path([{ x: -c * 1.6, y: o - s * 1.6 }, e], color, w); this.path([wing(0.6), e, wing(-0.6)], color, w); }
  }
}
