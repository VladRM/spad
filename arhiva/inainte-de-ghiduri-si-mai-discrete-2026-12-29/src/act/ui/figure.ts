/**
 * One small jointed figure for every drawing of a move: the robot of the pictograms and the child of the demo. Canvas 2D, seen as in a mirror
 * (its sword hand is on the right of the picture for a right-hander). Units: standing height about 1.5, y up, floor at 0; the caller sets the scale.
 */
export type Move = 'left' | 'right' | 'side' | 'jump' | 'duck' | 'shield' | 'slash' | 'epic' | 'finish';
export type Hand = 'left' | 'right';
type G = CanvasRenderingContext2D;
export interface Pose {
  /** Place on the floor, height of the jump. */
  x: number; y: number;
  /** 0..1: squatting; feet apart; knees pulled up. */
  sq: number; spread: number; tuck: number;
  /** Radians, + = to the right of the picture. */
  lean: number;
  /** Sword hand and free hand, from the middle of the shoulders; direction of the blade in degrees, 0 = right, 90 = up. */
  sx: number; sy: number; fx: number; fy: number; blade: number;
  /** 0..1: forearms crossed in a big X in front of the chest, the free arm in front, the sword up and away. */
  cross: number;
  /** 0..1: extra light on the blade; 0..1: how far the cape blows to the right (-1..1). */
  glow: number; wind: number;
  happy: boolean;
  /** 0..1: the sword arm behind the back. */
  back?: number;
}
export const rest = (): Pose => ({ x: 0, y: 0, sq: 0, spread: 0, tuck: 0, lean: 0, sx: 0.4, sy: -0.2, fx: -0.42, fy: -0.3, blade: 62, cross: 0, glow: 0, wind: 0, happy: false });
export const BLADE = 0.82, SHOULDER = 0.86;
/** The X, from the middle of the shoulders: elbows low and wide, wrists past each other beside the chin. Direction of the blade in it, for a right hand. */
const X = { ex: 0.32, ey: -0.38, hx: 0.31, hy: 0.15, blade: 124 };

export const INK = '#2b2433', GOLD = '#FFC02C', CYAN = '#58dcf5', PALE = '#e9feff';
const CREAM = '#EFE3D0', ORANGE = '#F27530', RED = '#CA282E', JOINT = '#4a4d60', SKIN = '#f2b98f';
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Smooth step from 0 at a to 1 at b. */
export const ss = (a: number, b: number, k: number) => { const x = clamp((k - a) / (b - a)); return x * x * (3 - 2 * x); };

function line(g: G, c: string, w: number, x1: number, y1: number, x2: number, y2: number, x3?: number, y3?: number) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); if (x3 !== undefined) g.lineTo(x3, y3!);
  g.strokeStyle = c; g.lineWidth = w; g.stroke();
}
export function dot(g: G, c: string, x: number, y: number, rx: number, edge = 0.035, ry = rx) {
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = c; g.fill();
  if (edge) { g.strokeStyle = INK; g.lineWidth = edge; g.stroke(); }
}
const joint = { x: 0, y: 0 };
/** Two bones from a to b; of the two places of the joint the one further out to `side` (and `down`). Long reaches stretch. */
function bend(ax: number, ay: number, bx: number, by: number, l: number, side: number, down: number) {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1e-3, up = Math.sqrt(Math.max(0, l * l - d * d / 4)), mx = (ax + bx) / 2, my = (ay + by) / 2, nx = -dy / d * up, ny = dx / d * up;
  const s = nx * side - ny * down >= 0 ? 1 : -1;
  joint.x = mx + nx * s; joint.y = my + ny * s;
}
function box(g: G, c: string, x: number, y: number, w: number, h: number, r: number, edge = 0.035) {
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill();
  if (edge) { g.strokeStyle = INK; g.lineWidth = edge; g.stroke(); }
}

/** Far to the side of its sword hand the blade stands up, or it would leave the picture. */
export function tuckIn(p: Pose) { const out = clamp(p.x * Math.sign(p.sx) / 0.5); p.blade += (90 - p.blade) * 0.75 * out; }
export class Figure {
  constructor(private readonly g: G, private readonly kind: 'robot' | 'child', public hand: Hand = 'right') {}
  /** The child's sword: colour of the band near the hand and of the one at the tip. */
  bands: [string, string] = ['#2fd74a', '#ff4fae'];
  /** `t` seconds, for breathing and blinking. */
  draw(p: Pose, t: number) {
    const g = this.g, robot = this.kind === 'robot', m = this.hand === 'left' ? -1 : 1, hip = 0.46 - p.sq * 0.25, sh = 0.4 - p.sq * 0.05 + Math.sin(t * 2.6) * 0.008;
    g.save(); g.translate(p.x, p.y); g.lineCap = g.lineJoin = 'round';
    if (robot) this.cape(p, hip + sh);
    const hidden = (p.back ?? 0) > 0.5;
    if (hidden) { g.save(); g.translate(0, hip); g.rotate(-p.lean); this.sword(p.sx, sh + p.sy, p.blade, 0); this.arm(m, sh, p.sx, p.sy, 0); g.restore(); }
    for (const s of [-1, 1]) this.leg(s, hip, p);
    g.translate(0, hip); g.rotate(-p.lean);
    this.torso(sh);
    const c = p.cross;
    if (c < 0.5) this.arm(-m, sh, p.fx, p.fy, c);
    if (c > 0.05) this.light(sh, c, t);
    this.head(sh + 0.31 - p.sq * 0.05 + c * 0.08, p, t);
    if (!hidden) this.sword(lerp(p.sx, -X.hx * m, c), sh + lerp(p.sy, X.hy, c), lerp(p.blade, m > 0 ? X.blade : 180 - X.blade, c), p.glow);
    if (!hidden) this.arm(m, sh, p.sx, p.sy, c);
    if (c >= 0.5) this.arm(-m, sh, p.fx, p.fy, c, true);
    g.restore();
  }
  /** Where the forearms cross the shield is born: a glow and four rays between the arms. */
  private light(sh: number, c: number, t: number) {
    const g = this.g, y = sh + (X.ey + X.hy) / 2, on = ss(0.35, 1, c), r = 0.62 + Math.sin(t * 9) * 0.03, a = g.createRadialGradient(0, y, 0, 0, y, r);
    a.addColorStop(0, '#effdff'); a.addColorStop(0.3, '#8fecff'); a.addColorStop(0.62, '#3fc4f0b0'); a.addColorStop(1, '#3fc4f000');
    g.globalAlpha = on; g.beginPath(); g.arc(0, y, r, 0, 7); g.fillStyle = a; g.fill();
    for (let i = 0; i < 4; i++) { const q = (i + 0.5) * Math.PI / 2 - Math.PI / 4, x = Math.cos(q), z = Math.sin(q); line(g, '#ffffffc0', 0.045, x * 0.2, y + z * 0.2, x * r * 0.72, y + z * r * 0.72); }
    g.globalAlpha = 1;
  }
  private leg(s: number, hip: number, p: Pose) {
    const g = this.g, robot = this.kind === 'robot', ax = s * 0.12, bx = s * (0.17 + p.spread * 0.2 + p.sq * 0.1), by = 0.07 + p.tuck * 0.17;
    bend(ax, hip, bx, by, 0.205 + p.sq * 0.03, s, 0);
    const { x, y } = joint;
    line(g, INK, 0.2, ax, hip, x, y, bx, by); line(g, robot ? JOINT : '#53607c', 0.13, ax, hip, x, y, bx, by);
    if (robot) { line(g, CREAM, 0.135, lerp(x, bx, 0.2), lerp(y, by, 0.2), bx, by); }
    dot(g, robot ? ORANGE : '#fff6e6', bx + s * 0.03, by - 0.005, 0.135, 0.035, 0.075);
  }
  private cape(p: Pose, top: number) {
    const g = this.g, w = p.wind * 0.34, low = 0.2 + p.tuck * 0.1 + Math.abs(p.wind) * 0.12;
    g.beginPath(); g.moveTo(-0.2, top); g.quadraticCurveTo(-0.34 + w * 0.3, top * 0.55, -0.36 + w, low);
    g.quadraticCurveTo(w, low - 0.07, 0.36 + w, low); g.quadraticCurveTo(0.34 + w * 0.3, top * 0.55, 0.2, top); g.closePath();
    g.fillStyle = RED; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.035; g.stroke();
  }
  private torso(sh: number) {
    const g = this.g;
    if (this.kind === 'robot') {
      box(g, JOINT, -0.13, -0.08, 0.26, 0.16, 0.05);
      g.beginPath(); g.moveTo(-0.17, 0.02); g.lineTo(0.17, 0.02); g.lineTo(0.26, sh - 0.02); g.quadraticCurveTo(0, sh + 0.1, -0.26, sh - 0.02); g.closePath();
      g.fillStyle = CREAM; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.035; g.stroke();
      box(g, ORANGE, -0.08, 0.02, 0.16, 0.12, 0.03, 0.025); dot(g, CYAN, 0, sh * 0.6, 0.065, 0.03);
    } else {
      g.beginPath(); g.moveTo(-0.17, -0.09); g.lineTo(0.17, -0.09); g.lineTo(0.24, sh); g.quadraticCurveTo(0, sh + 0.08, -0.24, sh); g.closePath();
      g.fillStyle = '#3f8fd9'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.035; g.stroke();
      dot(g, '#ffd257', 0, sh * 0.5, 0.08, 0);
    }
  }
  private head(y: number, p: Pose, t: number) {
    const g = this.g, robot = this.kind === 'robot', shut = t % 3.7 < 0.12, look = clamp(p.sx, -0.5, 0.5) * 0.05;
    if (robot) {
      g.beginPath(); g.moveTo(-0.07, y + 0.2); g.quadraticCurveTo(-0.1, y + 0.4, 0.02, y + 0.4); g.quadraticCurveTo(0.12, y + 0.38, 0.08, y + 0.2); g.closePath();
      g.fillStyle = ORANGE; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.035; g.stroke();
      dot(g, ORANGE, -0.3, y, 0.075); dot(g, ORANGE, 0.3, y, 0.075);
      box(g, CREAM, -0.3, y - 0.22, 0.6, 0.46, 0.2); box(g, '#232838', -0.22 + look, y - 0.13, 0.44, 0.24, 0.11, 0);
      g.strokeStyle = '#8FF4FF'; g.lineWidth = 0.05;
      for (const s of [-1, 1]) {
        const x = s * 0.105 + look;
        if (shut) line(g, '#8FF4FF', 0.035, x - 0.04, y, x + 0.04, y);
        else if (p.happy) { g.beginPath(); g.arc(x, y - 0.03, 0.05, 0.3, Math.PI - 0.3); g.strokeStyle = '#8FF4FF'; g.lineWidth = 0.045; g.stroke(); }
        else dot(g, '#8FF4FF', x, y - 0.005, 0.042, 0, 0.06);
      }
      return;
    }
    line(g, INK, 0.16, 0, y - 0.32, 0, y - 0.2); line(g, SKIN, 0.1, 0, y - 0.32, 0, y - 0.2);
    dot(g, SKIN, -0.23, y - 0.01, 0.05); dot(g, SKIN, 0.23, y - 0.01, 0.05); dot(g, SKIN, 0, y, 0.235);
    g.beginPath(); g.arc(0, y + 0.02, 0.245, 0, Math.PI); g.quadraticCurveTo(-0.08, y + 0.17, 0.04, y + 0.1); g.quadraticCurveTo(0.14, y + 0.17, 0.245, y + 0.02); g.closePath();
    g.fillStyle = '#7a4a2a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.035; g.stroke();
    for (const s of [-1, 1]) { dot(g, '#ee9079', s * 0.15, y - 0.08, 0.036, 0); if (shut) line(g, INK, 0.025, s * 0.085 + look - 0.03, y - 0.01, s * 0.085 + look + 0.03, y - 0.01); else dot(g, INK, s * 0.085 + look, y - 0.01, 0.03, 0); }
    g.beginPath(); g.arc(look, y - 0.06, p.happy ? 0.08 : 0.06, Math.PI + 0.3, -0.3); g.strokeStyle = INK; g.lineWidth = 0.03; g.stroke();
  }
  private arm(s: number, sh: number, x: number, y: number, cross: number, front = false) {
    // Hands above the head: the elbows go out, the face stays free.
    const g = this.g, robot = this.kind === 'robot', ax = s * 0.25, ay = sh - 0.05, hx = lerp(x, -s * X.hx, cross), hy = sh + lerp(y, X.hy, cross), up = ss(0.3, 0.55, y) * (1 - ss(0.25, 0.4, Math.abs(x)));
    bend(ax, ay, hx, hy, 0.27, s * 0.8, 1);
    const ex = lerp(lerp(joint.x, s * 0.4, up), s * X.ex, cross), ey = lerp(lerp(joint.y, sh + 0.24, up), sh + X.ey, cross);
    line(g, INK, robot ? 0.17 : 0.16, ax, ay, ex, ey, hx, hy); line(g, robot ? JOINT : SKIN, 0.1, ax, ay, ex, ey, hx, hy);
    if (robot || cross > 0.5) {                               // the X must be seen: strong forearms, the front one lighter
      const k = robot ? 0.2 : 0.12, w = cross > 0.5 ? 0.015 : 0;
      line(g, INK, 0.19 + w, lerp(ex, hx, k), lerp(ey, hy, k), hx, hy); line(g, robot ? (cross <= 0.5 ? CREAM : front ? '#ff9a4d' : '#e0601c') : front ? '#ffd0a8' : SKIN, 0.125 + w, lerp(ex, hx, k), lerp(ey, hy, k), hx, hy);
    }
    if (robot) { dot(g, CREAM, ax, ay, 0.1); dot(g, ORANGE, hx, hy, 0.078); }
    else { line(g, INK, 0.19, ax, ay, lerp(ax, ex, 0.7), lerp(ay, ey, 0.7)); line(g, s > 0 ? '#3f8fd9' : '#2f74b8', 0.13, ax, ay, lerp(ax, ex, 0.7), lerp(ay, ey, 0.7)); dot(g, SKIN, hx, hy, 0.072); }
  }
  private sword(x: number, y: number, deg: number, glow: number) {
    const g = this.g, r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), at = (d: number, w: string, l: number, from: number) => line(g, w, l, x + c * from, y + s * from, x + c * d, y + s * d);
    if (this.kind === 'robot') {
      if (glow > 0.01) { g.globalAlpha = 0.28 * glow; at(BLADE + 0.02, CYAN, 0.42, 0.18); g.globalAlpha = 0.5 * glow; at(BLADE, CYAN, 0.26, 0.18); g.globalAlpha = 1; }
      at(BLADE, INK, 0.15, 0.14); at(BLADE, CYAN, 0.1, 0.14); at(BLADE - 0.02, PALE, 0.04 + glow * 0.04, 0.16);
      at(0.1, INK, 0.12, -0.12); at(0.1, '#6c6f80', 0.07, -0.12);
      line(g, INK, 0.12, x + c * 0.13 - s * 0.12, y + s * 0.13 + c * 0.12, x + c * 0.13 + s * 0.12, y + s * 0.13 - c * 0.12); line(g, ORANGE, 0.07, x + c * 0.13 - s * 0.12, y + s * 0.13 + c * 0.12, x + c * 0.13 + s * 0.12, y + s * 0.13 - c * 0.12);
    } else {
      at(BLADE, INK, 0.13, -0.12); at(BLADE, '#eef6fb', 0.085, 0.1); at(0.06, '#7b8194', 0.085, -0.12); at(0.3, this.bands[0], 0.09, 0.16); at(BLADE - 0.02, this.bands[1], 0.09, BLADE - 0.16);
      line(g, INK, 0.1, x + c * 0.1 - s * 0.1, y + s * 0.1 + c * 0.1, x + c * 0.1 + s * 0.1, y + s * 0.1 - c * 0.1); line(g, ORANGE, 0.055, x + c * 0.1 - s * 0.1, y + s * 0.1 + c * 0.1, x + c * 0.1 + s * 0.1, y + s * 0.1 - c * 0.1);
    }
  }
}
/** The light a blade leaves behind: a crescent around (x, y) from one direction to another, thin where it began. */
export function crescent(g: G, x: number, y: number, r: number, from: number, to: number, alpha: number, color = CYAN, thick = 0.3) {
  if (alpha <= 0.01 || Math.abs(to - from) < 1) return;
  const N = 14, a = (i: number) => lerp(from, to, i / N) * Math.PI / 180;
  g.beginPath();
  for (let i = 0; i <= N; i++) g.lineTo(x + Math.cos(a(i)) * r, y + Math.sin(a(i)) * r);
  for (let i = N; i >= 0; i--) { const q = r - thick * i / N; g.lineTo(x + Math.cos(a(i)) * q, y + Math.sin(a(i)) * q); }
  g.closePath(); g.globalAlpha = alpha; g.fillStyle = color; g.fill(); g.strokeStyle = PALE; g.lineWidth = 0.025; g.stroke(); g.globalAlpha = 1;
}
/** Star of a hit. */
export function burst(g: G, x: number, y: number, r: number, alpha: number, color = '#fff3b8') {
  if (alpha <= 0.01) return;
  g.beginPath(); for (let i = 0; i < 16; i++) { const q = i % 2 ? r * 0.42 : r, a = i * Math.PI / 8 + 0.2; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath(); g.globalAlpha = alpha; g.fillStyle = color; g.fill(); g.strokeStyle = '#d98a00'; g.lineWidth = 0.03; g.stroke(); g.globalAlpha = 1;
}
