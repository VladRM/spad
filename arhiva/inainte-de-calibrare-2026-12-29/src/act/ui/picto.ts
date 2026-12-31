/** The moves as small endless films: the golden thing comes, the little robot answers it. One canvas each; draw(seconds) paints one picture. */
import { h } from '../../comun/ui/dom.ts';
import { burst, clamp, crescent, CYAN, dot, Figure, GOLD, INK, lerp, PALE, rest, ss, tuckIn, type Hand, type Move, type Pose } from '../../comun/ui/figure.ts';

type G = CanvasRenderingContext2D;
/** Seconds of one round. */
const LOOP: Record<Move, number> = { left: 1.5, right: 1.5, side: 3, jump: 1.5, duck: 1.6, shield: 1.7, slash: 1.4, epic: 2.1, finish: 2.1 };
/** Units across the picture, height of the floor in it. */
const FLOOR = 0.2, WIDE: Record<Move, number> = { left: 2.45, right: 2.45, side: 2.45, jump: 2.5, duck: 2.2, shield: 2.1, slash: 2.35, epic: 2.7, finish: 2.7 };
const STEP = 0.55;

/** Sideways place and hop for a step at moment k of its round, dir = +1 to the right. */
function step(p: Pose, k: number, dir: number) {
  const go = ss(0.34, 0.5, k), back = ss(0.86, 1, k);
  p.x = dir * lerp(-STEP * 0.7, STEP, go) * (1 - back) - dir * STEP * 0.7 * back;
  const hop = k < 0.34 || k > 0.52 ? 0 : Math.sin((k - 0.34) / 0.18 * Math.PI);
  p.y = hop * 0.13; p.spread = 0.25 + hop * 0.9 + ss(0.5, 0.54, k) * (1 - ss(0.6, 0.75, k)) * 0.8; p.sq = ss(0.22, 0.32, k) * (1 - ss(0.34, 0.4, k)) * 0.3 + ss(0.48, 0.54, k) * (1 - ss(0.56, 0.7, k)) * 0.35;
  p.lean = dir * (hop * 0.3 + (p.sq > 0.1 && k > 0.45 ? -0.08 : 0)); p.wind = -dir * hop; p.happy = k > 0.56;
}
function posed(move: Move, k: number, p: Pose) {
  Object.assign(p, REST);
  switch (move) {
    case 'left': step(p, k, -1); break;
    case 'right': step(p, k, 1); break;
    case 'side': step(p, k * 2 % 1, k < 0.5 ? 1 : -1); break;
    case 'jump': {
      const u = clamp((k - 0.24) / 0.42), air = 4 * u * (1 - u);
      p.y = air * 0.62; p.sq = ss(0.1, 0.22, k) * (1 - ss(0.24, 0.32, k)) * 0.75 + ss(0.63, 0.68, k) * (1 - ss(0.7, 0.85, k)) * 0.6;
      p.tuck = air; p.spread = air * 0.5; p.fx = -0.42 - air * 0.12; p.fy = -0.3 + air * 0.55; p.sy = -0.2 + air * 0.4; p.blade = 62 - air * 20; p.happy = k > 0.4;
      break;
    }
    case 'duck': p.sq = ss(0.18, 0.32, k) * (1 - ss(0.68, 0.84, k)); p.spread = p.sq * 0.5; p.blade = 62 - p.sq * 50; p.sx = 0.4 + p.sq * 0.08; p.sy = -0.2 + p.sq * 0.04; p.fy = -0.3 + p.sq * 0.12; p.happy = k > 0.52; break;
    case 'shield': p.cross = ss(0.12, 0.26, k) * (1 - ss(0.82, 0.95, k)); p.spread = p.cross * 0.6; p.sq = p.cross * 0.15 + 0.12 * Math.max(0, 1 - Math.abs(k - 0.47) / 0.06); p.happy = k > 0.5; break;
    case 'slash': {
      const up = ss(0, 0.26, k), cut = ss(0.3, 0.44, k), home = ss(0.72, 0.98, k);
      p.sx = lerp(lerp(lerp(0.4, 0.36, up), -0.3, cut), 0.4, home); p.sy = lerp(lerp(lerp(-0.2, 0.38, up), -0.22, cut), -0.2, home);
      p.blade = lerp(lerp(lerp(62, 48, up), 212, cut), 62, home); p.lean = lerp(lerp(0.1 * up, -0.2, cut), 0, home); p.spread = 0.2 + cut * 0.6 * (1 - home); p.x = lerp(0.12, -0.05, cut) * (1 - home); p.wind = cut * (1 - ss(0.5, 0.7, k)); p.happy = k > 0.4;
      break;
    }
    default: { // epic, finish
      const up = ss(0.02, 0.16, k), cut = ss(0.6, 0.7, k), home = ss(0.88, 1, k);
      p.sx = lerp(lerp(lerp(0.4, 0.1, up), 0.3, cut), 0.4, home); p.sy = lerp(lerp(lerp(-0.2, 0.56, up), -0.2, cut), -0.2, home); p.fx = lerp(lerp(-0.42, -0.02, up), -0.42, cut); p.fy = lerp(lerp(-0.3, 0.5, up), -0.3, cut);
      p.blade = lerp(lerp(lerp(62, 91, up), -30, cut), 62, home); p.glow = ss(0.12, 0.55, k) * (1 - ss(0.74, 0.9, k)); p.sq = cut * 0.35 * (1 - home); p.spread = 0.15 + cut * 0.6 * (1 - home); p.happy = k > 0.66;
    }
  }
}
const REST = rest();

/** A golden ball with its tail of light, coming from (dx, dy). */
function ball(g: G, x: number, y: number, dx: number, dy: number, color: string) {
  g.globalAlpha = 0.45; g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x, y); g.strokeStyle = color; g.lineWidth = 0.13; g.stroke(); g.globalAlpha = 1;
  dot(g, color, x, y, 0.11); dot(g, '#fff', x, y, 0.045, 0);
}
/** The foot of the tail coming down on the place where the robot stood. */
function stab(g: G, x: number, k: number, front: boolean) {
  const hit = ss(0.44, 0.52, k), gone = 1 - ss(0.78, 0.9, k);
  if (!front) { g.globalAlpha = (0.35 + 0.65 * ss(0, 0.4, k)) * gone; g.beginPath(); g.ellipse(x, 0.02, 0.36, 0.09, 0, 0, 7); g.strokeStyle = GOLD; g.lineWidth = 0.055; g.stroke(); g.globalAlpha = 1; return; }
  if (hit <= 0 || gone <= 0) return;
  const y = lerp(1.6, 0, hit);
  g.globalAlpha = gone; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 0.17, y + 0.52); g.lineTo(x - 0.1, y + 2.4); g.lineTo(x + 0.1, y + 2.4); g.lineTo(x + 0.17, y + 0.52); g.closePath(); g.fillStyle = GOLD; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.04; g.stroke();
  g.beginPath(); g.moveTo(x - 0.17, y + 0.52); g.lineTo(x + 0.17, y + 0.52); g.stroke();
  if (hit >= 1) burst(g, x, 0.05, 0.2 + ss(0.52, 0.6, k) * 0.16, (1 - ss(0.56, 0.72, k)) * gone);
  g.globalAlpha = 1;
}
function wave(g: G, k: number) {
  const x = lerp(-1.75, 1.9, clamp((k - 0.08) / 0.78));
  for (const [c, w] of [[INK, 0.19], [GOLD, 0.12], ['#fff6cf', 0.04]] as const) { g.beginPath(); g.moveTo(x - 0.2, 0.03); g.quadraticCurveTo(x, 0.62, x + 0.2, 0.03); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
}
function sweep(g: G, k: number) {
  const x = lerp(1.9, -1.9, clamp((k - 0.16) / 0.62)), y = 1.24;
  g.globalAlpha = 0.4; g.beginPath(); g.moveTo(x + 1, y + 0.16); g.quadraticCurveTo(x + 0.5, y - 0.02, x, y); g.strokeStyle = GOLD; g.lineWidth = 0.14; g.stroke(); g.globalAlpha = 1;
  g.beginPath(); g.moveTo(x - 0.34, y); g.lineTo(x + 0.06, y + 0.16); g.lineTo(x + 0.2, y); g.lineTo(x + 0.06, y - 0.15); g.closePath(); g.fillStyle = GOLD; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.04; g.stroke();
}
/** The shield of light: its inside is behind the robot, so that the crossed arms stay readable, its rim in front. */
function shield(g: G, k: number, front: boolean) {
  const on = ss(0.16, 0.28, k) * (1 - ss(0.82, 0.92, k)), kick = Math.max(0, 1 - Math.abs(k - 0.47) / 0.07), r = 0.8 + kick * 0.06;
  if (on <= 0) return;
  g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * Math.PI / 3) * r, 0.86 + Math.sin(i * Math.PI / 3) * r); g.closePath();
  if (front) { g.globalAlpha = on; g.strokeStyle = CYAN; g.lineWidth = 0.1; g.stroke(); g.strokeStyle = PALE; g.lineWidth = 0.045; g.stroke(); g.globalAlpha = on * kick * 0.25; } else g.globalAlpha = on * 0.4;
  g.fillStyle = CYAN; g.fill(); g.globalAlpha = 1;
}

function behind(g: G, move: Move, k: number, p: Pose, m: number) {
  g.globalAlpha = 0.35; dot(g, '#000', p.x, 0, 0.42 - p.y * 0.25, 0, 0.075); g.globalAlpha = 1;
  if (move === 'left' || move === 'right') stab(g, (move === 'left' ? 1 : -1) * STEP * 0.7, k, false);
  if (move === 'side') stab(g, (k < 0.5 ? -1 : 1) * STEP * 0.7, k * 2 % 1, false);
  if (move === 'duck') sweep(g, k);
  if (move === 'shield') shield(g, k, false);
  // The cut goes over the head and hangs behind the robot, who stays seen whole.
  if (move === 'slash') { const u = ss(0.32, 0.43, k); const a = (d: number) => (m > 0 ? d : 180 - d); crescent(g, 0, 0.84, 1.08, a(28), a(lerp(28, 212, u)), 1 - ss(0.52, 0.76, k), CYAN, 0.36); }
}
function before(g: G, move: Move, k: number) {
  switch (move) {
    case 'left': case 'right': stab(g, (move === 'left' ? 1 : -1) * STEP * 0.7, k, true); break;
    case 'side': stab(g, (k < 0.5 ? -1 : 1) * STEP * 0.7, k * 2 % 1, true); break;
    case 'jump': wave(g, k); break;
    case 'shield': {
      shield(g, k, true);
      if (k > 0.24 && k < 0.45) { const u = (k - 0.24) / 0.21; ball(g, lerp(1.5, 0.6, u), lerp(1.9, 1.2, u), 0.4, 0.32, GOLD); }
      if (k >= 0.45 && k < 0.72) { const u = (k - 0.45) / 0.27; burst(g, 0.6, 1.22, 0.26, 1 - u * 2); ball(g, lerp(0.6, 1.6, u), lerp(1.2, 2.1, u), -0.36, -0.3, CYAN); }
      break;
    }
    case 'slash': { if (k >= 0.43) burst(g, -0.8, 0.4, 0.28, 1 - ss(0.5, 0.74, k)); break; }
    case 'epic': case 'finish': {
      const u = ss(0.6, 0.7, k), a = 1 - ss(0.74, 0.92, k), c = ss(0.14, 0.55, k) * (1 - ss(0.6, 0.64, k));
      // Light gathers on the raised sword...
      if (c > 0) for (let i = 0; i < 5; i++) { const q = (k * 7 + i * 0.2) % 1, z = i * 2.4 + 0.6; g.globalAlpha = c * q; dot(g, PALE, 0.1 + Math.cos(z) * (1 - q) * 0.8, 1.72 + Math.sin(z) * (1 - q) * 0.55, 0.035, 0); g.globalAlpha = 1; }
      // ...and leaves as one huge blade.
      crescent(g, 0.05, 0.8, 1.28, 105, lerp(105, -42, u), u > 0 ? a : 0, CYAN, 0.55); if (u >= 1) burst(g, 0.98, 0.16, 0.3, a);
    }
  }
}

export class Picto {
  readonly el: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D; private readonly fig: Figure; private readonly pose = rest();
  move: Move;
  constructor(move: Move, o: { hand?: Hand; size?: number } = {}) {
    this.move = move; this.el = h('canvas', 'a-picto'); this.el.width = this.el.height = o.size ?? 300; this.el.setAttribute('aria-hidden', 'true');
    this.g = this.el.getContext('2d')!; this.fig = new Figure(this.g, 'robot', o.hand);
  }
  set hand(x: Hand) { this.fig.hand = x; }
  /** `still`: the most telling moment of the move, for a picture that does not run. */
  draw(t: number, still = false) {
    const { g, el, move, pose: p } = this, s = el.width / WIDE[move], k = still ? STILL[move] : t / LOOP[move] % 1;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, el.width, el.height);
    g.setTransform(s, 0, 0, -s, el.width / 2, el.height - FLOOR * s);
    posed(move, k, p);
    if (this.fig.hand === 'left') { p.sx = -p.sx; p.fx = -p.fx; p.blade = 180 - p.blade; if (move === 'slash') { p.x = -p.x; p.lean = -p.lean; p.wind = -p.wind; } }
    if (move === 'left' || move === 'right' || move === 'side') tuckIn(p);
    behind(g, move, k, p, this.fig.hand === 'left' ? -1 : 1); this.fig.draw(p, still ? 1 : t);
    if (this.fig.hand === 'left' && (move === 'slash' || move === 'epic' || move === 'finish')) g.scale(-1, 1);
    before(g, move, k);
  }
}
const STILL: Record<Move, number> = { left: 0.6, right: 0.6, side: 0.3, jump: 0.45, duck: 0.45, shield: 0.4, slash: 0.45, epic: 0.5, finish: 0.5 };
