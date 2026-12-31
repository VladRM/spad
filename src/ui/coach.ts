/** The child who shows what to do in front of the camera, as in a mirror: a small endless film for every step of getting ready. */
import { h } from './kit.ts';
import { clamp, Figure, INK, lerp, rest, ss, type Hand } from '../comun/ui/figure.ts';

/** stand: sword at the side; hide: behind the back; outline: into the outline; show: both bands to the camera; learned: joy; left..down: one long cut. */
export type CoachMove = 'stand' | 'hide' | 'outline' | 'show' | 'learned' | 'level' | 'up' | 'slant' | 'cut';
const LOOP: Record<CoachMove, number> = { stand: 4, hide: 3.6, outline: 3.6, show: 3.2, learned: 2.4, level: 4, up: 4, slant: 4, cut: 1.8 };
/** Where the blade points before and after a cut to the right, up right, up ... down right: it follows the arrow. */
const BLADES: [number, number][] = [[160, 15], [215, 45], [-60, 90], [-35, 135], [20, 165], [60, 215], [100, -60], [130, -25]];
const WIDE: Record<CoachMove, number> = { stand: 2.2, hide: 1.95, outline: 2.2, show: 2.2, learned: 2.45, level: 2.4, up: 2.2, slant: 2.3, cut: 2.65 }, FLOOR = 0.16, LIGHT = '#8FF4FF';

export class Coach {
  readonly el: HTMLCanvasElement;
  hand: Hand = 'right'; move: CoachMove;
  /** Direction of a cut, degrees, 0 = right, 90 = up. */
  cut = -90;
  private readonly g: CanvasRenderingContext2D; private readonly fig: Figure; private readonly p = rest(); private raf = 0; private t0 = performance.now(); private no = -1;
  constructor(move: CoachMove, o: { hand?: Hand; size?: number; bands?: [string, string] } = {}) {
    this.move = move; this.hand = o.hand ?? 'right'; this.el = h('canvas', 'k-coach'); this.el.width = this.el.height = o.size ?? 360; this.el.setAttribute('aria-hidden', 'true');
    this.g = this.el.getContext('2d')!; this.fig = new Figure(this.g, 'child', this.hand); if (o.bands) this.fig.bands = o.bands;
    const go = () => { this.raf = requestAnimationFrame(go); const s = (performance.now() - this.t0) / 1000, no = Math.floor(s * 30); if (no !== this.no && this.el.isConnected) { this.no = no; this.draw(s); } };
    this.draw(0); go();
  }
  set bands(x: [string, string]) { this.fig.bands = x; }
  /** From the beginning. */
  play(move: CoachMove) { if (move !== this.move) { this.move = move; this.t0 = performance.now(); this.no = -1; } }
  stop() { cancelAnimationFrame(this.raf); }
  draw(t: number) {
    const { g, el, p } = this, s = el.width / WIDE[this.move], k = t / LOOP[this.move] % 1, m = this.hand === 'left' ? -1 : 1;
    Object.assign(p, REST);
    let rim = 0, spark = 0;
    switch (this.move) {
      case 'hide': { const u = ss(0.12, 0.34, k) * (1 - ss(0.9, 1, k)); p.sx = lerp(0.42, 0.2, u); p.sy = lerp(-0.16, -0.34, u); p.blade = lerp(66, 118, u); p.back = u; p.happy = k > 0.4; break; }
      case 'outline': { const u = ss(0.1, 0.42, k) * (1 - ss(0.94, 1, k)); p.sx = lerp(0.42, 0.5, u); p.sy = lerp(-0.3, 0.02, u); p.blade = lerp(20, 80, u); rim = 1; spark = ss(0.42, 0.5, k) * (1 - ss(0.92, 1, k)); p.happy = k > 0.5; break; }
      case 'show': { const u = ss(0.05, 0.25, k), sway = Math.sin(k * Math.PI * 4) * 6; p.sx = 0.46; p.sy = lerp(-0.2, 0.06, u); p.blade = 58 + sway * u; p.happy = true; break; }
      case 'learned': { const u = Math.abs(Math.sin(k * Math.PI * 2)); p.y = u * 0.12; p.sx = 0.34; p.sy = 0.42; p.blade = 78; p.fx = -0.4; p.fy = 0.36 + u * 0.06; p.happy = true; p.spread = 0.3; break; }
      case 'level': p.sx = 0.1; p.sy = -0.05; p.blade = 180; break;
      case 'up': p.sx = 0.4; p.sy = -0.02; p.blade = 90; break;
      case 'slant': p.sx = 0.42; p.sy = -0.05; p.blade = 45; break;
      case 'cut': {
        const u = ss(0.28, 0.46, k), home = ss(0.8, 1, k), a = this.cut * Math.PI / 180, q = lerp(lerp(-1, 1, u), -1, home), x = Math.cos(a) * m;
        p.sx = 0.12 + x * q * 0.36; p.sy = 0.06 + Math.sin(a) * q * 0.34; const [b0, b1] = BLADES[Math.round(Math.atan2(Math.sin(a), x) / (Math.PI / 4)) + 8 & 7]!; p.blade = lerp(b0, b1, (q + 1) / 2); p.spread = 0.35; p.lean = x * q * 0.12; break;
      }
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, el.width, el.height); g.setTransform(s, 0, 0, -s, el.width / 2 - 0.14 * m * s, el.height - FLOOR * s);
    g.globalAlpha = 0.35; g.beginPath(); g.ellipse(0, 0, 0.44 - p.y * 0.4, 0.08, 0, 0, 7); g.fillStyle = '#000'; g.fill(); g.globalAlpha = 1;
    if (rim) this.rim(m, false, spark);
    if (m < 0) { p.sx = -p.sx; p.fx = -p.fx; p.blade = 180 - p.blade; }
    this.fig.hand = this.hand; this.fig.draw(p, t);
    if (rim) this.rim(m, true, spark);
    if (this.move === 'cut') this.trail(k, m);
  }
  /** The dashed outline into which the sword goes, and its two circles. */
  private rim(m: number, front: boolean, on: number) {
    const g = this.g, a = 80 * Math.PI / 180, x0 = 0.5 * m, y0 = 0.46 + 0.4 + 0.02, at = (d: number): [number, number] => [x0 + Math.cos(a) * d * m, y0 + Math.sin(a) * d];
    g.lineCap = 'round';
    if (!front) { g.beginPath(); g.moveTo(...at(0.02)); g.lineTo(...at(0.86)); g.strokeStyle = LIGHT; g.lineWidth = 0.3; g.globalAlpha = 0.16 + on * 0.3; g.stroke(); g.globalAlpha = 1; return; }
    for (const d of [0.22, 0.75]) { const [x, y] = at(d); g.beginPath(); g.arc(x, y, 0.15, 0, 7); g.strokeStyle = INK; g.lineWidth = 0.075; g.stroke(); g.strokeStyle = on > 0.5 ? LIGHT : '#fff'; g.lineWidth = 0.04; if (on <= 0.5) g.setLineDash([0.07, 0.07]); g.stroke(); g.setLineDash([]); }
  }
  private trail(k: number, m: number) {
    const u = ss(0.28, 0.46, k), fade = 1 - ss(0.55, 0.78, k), g = this.g; if (u <= 0 || fade <= 0) return;
    const a = this.cut * Math.PI / 180, x = Math.cos(a), y = Math.sin(a), cx = 0.3 * m, cy = 1.08, L = 0.62, at = (q: number): [number, number] => [cx + x * L * q, cy + y * L * q];
    g.globalAlpha = fade; g.lineCap = 'round'; for (const [c, w] of [[INK, 0.17], [LIGHT, 0.11], ['#fff', 0.04]] as const) { g.beginPath(); g.moveTo(...at(-1)); g.lineTo(...at(lerp(-1, 1, clamp(u)))); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
    if (u > 0.9) { const [tx, ty] = at(1.18); g.beginPath(); for (const d of [0, 2.4, -2.4]) g.lineTo(tx + Math.cos(a + d) * 0.17, ty + Math.sin(a + d) * 0.17); g.closePath(); g.fillStyle = LIGHT; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.035; g.stroke(); }
    g.globalAlpha = 1;
  }
}
const REST = { ...rest(), back: 0 };
