/** The new moves as small endless films, in the manner of src/act/ui/picto.ts: raise the sword and lightning comes; throw it to a side; cut what comes at you. Also plays the known ones. */
import { burst, clamp, crescent, CYAN, dot, Figure, GOLD, INK, lerp, PALE, rest, ss, type Hand, type Move, type Pose } from '../../comun/ui/figure.ts';
import { Picto } from '../../act/ui/picto.ts';

type G = CanvasRenderingContext2D;
type New = 'raise' | 'throw' | 'cut';
export type TitanMove = Move | New;
const LOOP: Record<New, number> = { raise: 2.4, throw: 3.2, cut: 1.6 }, WIDE: Record<New, number> = { raise: 2.95, throw: 3.1, cut: 2.6 }, STILL: Record<New, number> = { raise: 0.5, throw: 0.21, cut: 0.52 };
const FLOOR = 0.17, REST = rest(), isNew = (m: TitanMove): m is New => m in LOOP;

/** Jagged light from a to b; `n` changes its shape. */
function bolt(g: G, x1: number, y1: number, x2: number, y2: number, n: number, wide: number, alpha: number, edge = 0.09) {
  if (alpha <= 0.01) return;
  const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1;
  g.lineCap = g.lineJoin = 'round'; g.globalAlpha = alpha;
  for (const [c, w] of [[INK, edge && wide + edge], [CYAN, wide], ['#fff', wide * 0.45]] as const) {
    if (!w) continue;
    g.beginPath(); g.moveTo(x1, y1);
    for (let i = 1; i < 5; i++) { const o = (i % 2 ? 1 : -1) * (0.09 + 0.05 * Math.sin(n * 7 + i * 2.1)), k = i / 5; g.lineTo(x1 + dx * k - dy / d * o, y1 + dy * k + dx / d * o); }
    g.lineTo(x2, y2); g.strokeStyle = c; g.lineWidth = w; g.stroke();
  }
  g.globalAlpha = 1;
}
function cloud(g: G, y: number, on: number) {
  for (const [c, e] of [[INK, 0.045], [on > 0.5 ? '#dffbff' : '#8f9fd8', 0]] as const) for (const [x, q, r] of [[-0.5, 0, 0.2], [-0.2, 0.08, 0.28], [0.2, 0.1, 0.3], [0.55, 0, 0.2], [0, -0.03, 0.24]] as const) dot(g, c, 0.1 + x, y + q, r + e, 0, r * 0.72 + e);
}
function mast(g: G, x: number, lit: number, hurt: number, t: number) {
  g.lineCap = g.lineJoin = 'round'; const lean = Math.sin(t * 40) * 0.05 * hurt;
  for (const [c, w] of [[INK, 0.13], [hurt > 0.3 ? '#fff6d8' : GOLD, 0.06]] as const) { g.beginPath(); g.moveTo(x - 0.17, 0.05); g.lineTo(x - 0.04 + lean, 1.15); g.lineTo(x + 0.04 + lean, 1.15); g.lineTo(x + 0.17, 0.05); g.moveTo(x - 0.13, 0.36); g.lineTo(x + 0.09, 0.66); g.moveTo(x + 0.13, 0.36); g.lineTo(x - 0.09, 0.66); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  for (const y of [1.06, 1.24]) { g.beginPath(); g.ellipse(x + lean, y, 0.2, 0.06, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = 0.09; g.stroke(); g.strokeStyle = lit > 0.5 ? '#ffe08a' : GOLD; g.lineWidth = 0.045; g.stroke(); }
}
/** Two halves of a crate, apart by `gap` across the line of the cut. */
function crate(g: G, x: number, y: number, turn: number, gap: number, alpha: number) {
  const r = 0.3, a = 32 * Math.PI / 180, nx = -Math.sin(a), ny = Math.cos(a);
  g.lineJoin = 'round'; g.globalAlpha = alpha;
  for (const s of gap > 0 ? [-1, 1] : [0]) {
    g.save(); g.translate(x + nx * gap * s, y + ny * gap * s - gap * gap * 0.5);
    if (s) { g.rotate(s * gap * 0.5); g.beginPath(); g.rotate(a); g.rect(-1, s > 0 ? 0 : -1, 2, 1); g.rotate(-a); g.clip(); }
    g.rotate(turn); g.beginPath(); g.rect(-r, -r, r * 2, r * 2); g.fillStyle = GOLD; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.05; g.stroke();
    g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(-r, r); g.lineTo(r, -r); g.strokeStyle = '#8a5200'; g.lineWidth = 0.07; g.stroke(); g.strokeRect(-r + 0.05, -r + 0.05, r * 2 - 0.1, r * 2 - 0.1);
    g.rotate(-turn); if (s) { g.beginPath(); g.moveTo(-Math.cos(a) * 0.36, -Math.sin(a) * 0.36); g.lineTo(Math.cos(a) * 0.36, Math.sin(a) * 0.36); g.strokeStyle = PALE; g.lineWidth = 0.12; g.stroke(); }
    g.restore();
  }
  g.globalAlpha = 1;
}

export class TitanPicto extends Picto {
  private readonly pen: G; private readonly man: Figure; private readonly pos = rest();
  /** For `throw`: -1 only to the left, 1 only to the right, 0 both in turn. */
  dir: -1 | 0 | 1 = 0;
  constructor(public act: TitanMove, o: { hand?: Hand; size?: number } = {}) { super('jump', o); this.pen = this.el.getContext('2d')!; this.man = new Figure(this.pen, 'robot', o.hand); }
  override set hand(x: Hand) { super.hand = x; this.man.hand = x; }
  override draw(t: number, still = false) {
    const move = this.act;
    if (!isNew(move)) { this.move = move; super.draw(t, still); return; }
    const { pen: g, el, pos: p } = this, s = el.width / WIDE[move], k = still ? STILL[move] : t / LOOP[move] % 1, m = this.man.hand === 'left' ? -1 : 1;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, el.width, el.height); g.setTransform(s, 0, 0, -s, el.width / 2, el.height - FLOOR * s);
    Object.assign(p, REST);
    if (move === 'raise') this.raise(p, k, t, m); else if (move === 'throw') this.toss(p, k, t, m); else this.cut(p, k, t, m);
  }
  private body(p: Pose, t: number) { const g = this.pen; g.globalAlpha = 0.35; dot(g, '#000', p.x, 0, 0.42, 0, 0.075); g.globalAlpha = 1; this.man.draw(p, t); }
  private raise(p: Pose, k: number, t: number, m: number) {
    const g = this.pen, up = ss(0.04, 0.2, k) * (1 - ss(0.9, 1, k)), hit = ss(0.33, 0.36, k) * (1 - ss(0.5, 0.62, k)), full = ss(0.34, 0.4, k) * (1 - ss(0.88, 0.98, k));
    p.sx = lerp(0.4, 0.1, up); p.sy = lerp(-0.2, 0.52, up); p.fx = lerp(-0.42, -0.02, up); p.fy = lerp(-0.3, 0.46, up); p.blade = lerp(62, 90, up); p.glow = full; p.spread = 0.2 + up * 0.35; p.sq = hit * 0.25; p.happy = k > 0.36;
    if (m < 0) flip(p);
    const tip = 2.2 - p.sq * 0.3;
    if (hit > 0) { const a = g.createRadialGradient(0.1 * m, 1.7, 0, 0.1 * m, 1.7, 1.2); a.addColorStop(0, '#8FF4FFc0'); a.addColorStop(1, '#8FF4FF00'); g.globalAlpha = hit; g.fillStyle = a; g.fillRect(-1.5, 0, 3, 2.8); g.globalAlpha = 1; }
    cloud(g, 2.52, Math.max(hit, ss(0.2, 0.32, k) * (1 - ss(0.4, 0.5, k)))); this.body(p, t);
    if (hit > 0) { bolt(g, 0.3, 2.5, 0.1 * m, tip, Math.floor(t * 14), 0.13, hit); burst(g, 0.1 * m, tip, 0.26, hit, '#fff'); }
    if (full > 0 && up > 0.9) bolt(g, 0.1 * m, 1.6, 0.1 * m + 0.02, tip - 0.06, Math.floor(t * 12), 0.08, full * 0.9, 0);
  }
  private toss(p: Pose, k: number, t: number, m: number) {
    const g = this.pen, both = !this.dir, way = this.dir || (k < 0.5 ? 1 : -1), q = k * 2 % 1, cut = ss(0.3, 0.42, q), home = ss(0.82, 1, q), fly = ss(0.36, 0.46, q) * (1 - ss(0.6, 0.74, q)), hurt = ss(0.44, 0.48, q) * (1 - ss(0.66, 0.84, q)), reach = way === m ? 1 : 0.75;
    p.sx = lerp(lerp(-0.12 * way, 0.42 * way * reach, cut), 0.08 * m, home); p.sy = lerp(lerp(0.5, 0.02, cut), 0.5, home); p.fx = -0.42 * m; p.fy = -0.25;
    p.blade = lerp(lerp(90 + 28 * way, 90 - 82 * way, cut), 90, home); p.glow = 1 - cut * 0.7 + home * 0.7; p.lean = way * lerp(-0.1, 0.2, cut) * (1 - home); p.spread = 0.3 + cut * 0.5 * (1 - home); p.wind = -way * cut * (1 - home); p.happy = q > 0.42;
    for (const x of both ? [-1, 1] : [way]) mast(g, x * 1.25, x === way ? 1 : 0, x === way ? hurt : 0, t);
    crescent(g, p.x, 0.95, 1.0, 90 + 30 * way, lerp(90 + 30 * way, 90 - 88 * way, cut), (1 - ss(0.5, 0.66, q)) * (cut > 0 ? 0.85 : 0), CYAN, 0.3);
    this.body(p, t);
    if (fly > 0) { bolt(g, 0.62 * way, 1.02, lerp(0.62, 1.25, ss(0.36, 0.44, q)) * way, 1.15, Math.floor(t * 16), 0.14, fly); burst(g, 1.25 * way, 1.15, 0.34, hurt, '#dffbff'); }
  }
  private cut(p: Pose, k: number, t: number, m: number) {
    const g = this.pen, up = ss(0, 0.24, k), cut = ss(0.34, 0.46, k), home = ss(0.8, 1, k), come = clamp(k / 0.4), gap = ss(0.42, 0.85, k);
    p.sx = lerp(lerp(lerp(0.4, 0.36, up), -0.3, cut), 0.4, home); p.sy = lerp(lerp(lerp(-0.2, 0.38, up), -0.16, cut), -0.2, home); p.blade = lerp(lerp(lerp(62, 48, up), 205, cut), 62, home);
    p.lean = lerp(lerp(0.1 * up, -0.18, cut), 0, home); p.spread = 0.25 + cut * 0.55 * (1 - home); p.x = 0.42; p.wind = cut * (1 - home); p.happy = k > 0.44;
    if (m < 0) flip(p);
    g.save(); g.scale(m, 1); if (k < 0.42) crate(g, lerp(-1.5, -0.62, come), lerp(1.9, 1.12, come * come), come * 2.2, 0, 1); g.restore();
    this.body(p, t);
    g.save(); g.scale(m, 1); if (k >= 0.42) crate(g, -0.62, 1.12, 2.2, 0.04 + gap * 0.42, 1 - ss(0.78, 0.92, k));
    // The way of the blade, straight through.
    const a = 32 * Math.PI / 180, l = ss(0.36, 0.46, k), f = 1 - ss(0.54, 0.76, k); g.lineCap = 'round'; g.globalAlpha = f;
    if (l > 0 && f > 0) for (const [c, w] of [[CYAN, 0.13], ['#fff', 0.05]] as const) { g.beginPath(); g.moveTo(-0.62 + Math.cos(a) * 0.72, 1.12 + Math.sin(a) * 0.72); g.lineTo(-0.62 + Math.cos(a) * lerp(0.72, -0.62, l), 1.12 + Math.sin(a) * lerp(0.72, -0.62, l)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
    g.globalAlpha = 1; g.restore();
  }
}
const flip = (p: Pose) => { p.sx = -p.sx; p.fx = -p.fx; p.x = -p.x; p.lean = -p.lean; p.wind = -p.wind; p.blade = 180 - p.blade; };
