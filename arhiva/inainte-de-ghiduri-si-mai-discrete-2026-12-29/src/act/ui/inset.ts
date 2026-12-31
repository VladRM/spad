/** "You, in front of the camera": the cartoon child with its whole body, seen as in a mirror. It does what the last Intent says, so whoever watches the demo sees which real move makes which move of the hero. */
import '../../joc/ui/joc.css';
import './act.css';
import { h } from '../../joc/ui/dom.ts';
import { tt } from '../../joc/ui/text.ts';
import type { Intent } from '../types.ts';
import { BLADE, clamp, dot, Figure, lerp, rest, SHOULDER, ss, tuckIn, type Hand } from './figure.ts';

const SIZE = 320, WIDE = 2.55, FLOOR = 0.2;
/** Seconds: a jump, a swing. */
const AIR = 0.62, SWING = 0.42;
/** Seconds: intents come more rarely than pictures, only a longer silence means that he does nothing; the X stands at least this long, to be read. */
const SILENT = 0.25, HOLD = 0.6;
const REST = rest(), RAD = Math.PI / 180;

export class ActInset {
  private readonly cv = h('canvas'); private readonly label = h('span');
  private readonly el = h('figure', 'j-inset a-inset', this.cv, this.label);
  private readonly g = this.cv.getContext('2d')!; private readonly fig = new Figure(this.g, 'child');
  private readonly p = rest();
  private t = 0; private seen = NaN; private last: Intent | null = null;
  private x = 0; private v = 0; private duck = 0; private cross = 0; private raise = 0; private jump = 9; private swing = 9; private deg = -135;
  private readonly trail = new Float32Array(24).fill(NaN); private n = 0;
  private quiet = 0; private still = 0;

  constructor(root: HTMLElement, o: { hand?: Hand } = {}) {
    this.fig.hand = o.hand ?? 'right';
    const r = Math.min(2, devicePixelRatio || 1); this.cv.width = this.cv.height = SIZE * r;
    this.el.hidden = true; root.append(this.el);
  }
  set hand(x: Hand) { this.fig.hand = x; }
  show(on: boolean) { this.el.hidden = !on; this.last = null; this.x = this.v = this.duck = this.cross = this.raise = 0; this.jump = this.swing = 9; this.still = this.quiet = 0; this.shielded = false; this.trail.fill(NaN); }
  dispose() { this.el.remove(); }

  /** For every intent when several come between two pictures; draw() pushes the one it gets, once. */
  push(i: Intent) {
    if (i.t === this.seen) return;
    this.seen = i.t; this.last = i; this.quiet = 0;
    if (i.shield && !this.shielded) this.still = HOLD;
    this.shielded = i.shield;
    if (i.jump) this.jump = Math.min(0.12, i.jump.ago / 1000);
    if (i.slash) { this.swing = this.still = 0; this.deg = i.slash.degrees; }
    if (i.dash) this.v += i.dash.dir * 3;                       // a step is a push, not a slide
  }
  private shielded = false;
  /** Every picture; `dt` in seconds. null: nothing new. */
  draw(i: Intent | null, dt: number) {
    if (this.el.hidden) return;
    if (i) this.push(i); else if ((this.quiet += dt) > SILENT) this.last = null;
    this.still -= dt;
    const a = this.last, crossed = !!a?.shield || (this.still > 0 && !a?.raise), p = this.p, m = this.fig.hand === 'left' ? -1 : 1, ease = (k: number) => 1 - Math.exp(-dt * k);
    this.t += dt; this.jump += dt; this.swing += dt;
    const text = tt('inset'); if (this.label.textContent !== text) this.label.textContent = text;
    // A spring pulls the body to where the player stands.
    const to = a ? (a.move ? a.move * 0.5 : clamp(a.lean, -1, 1) * 0.25) : 0;
    this.v += ((to - this.x) * 190 - this.v * 22) * Math.min(dt, 0.03); this.x += this.v * Math.min(dt, 0.03);
    this.duck += ((a?.duck ? 1 : 0) - this.duck) * ease(16); this.cross += ((crossed ? 1 : 0) - this.cross) * ease(18); this.raise += ((a?.raise && !crossed ? 1 : 0) - this.raise) * ease(16);
    Object.assign(p, REST, { sx: REST.sx * m, fx: REST.fx * m, blade: m > 0 ? REST.blade : 180 - REST.blade });
    const u = clamp(this.jump / AIR), air = this.jump < AIR ? 4 * u * (1 - u) : 0, go = clamp(this.v / 3, -1, 1), land = this.jump > AIR ? 1 - ss(AIR, AIR + 0.16, this.jump) : 0;
    p.x = this.x; p.y = air * 0.42 + Math.abs(go) * 0.07; p.tuck = air; p.sq = Math.max(this.duck, land * 0.45); p.spread = 0.15 + Math.abs(go) * 0.8 + this.duck * 0.5 + this.cross * 0.3; p.lean = go * 0.22;
    p.cross = this.cross; p.fy += air * 0.5; p.happy = air > 0.2 || !!a?.raise;
    p.sx = lerp(p.sx, 0.08 * m, this.raise); p.sy = lerp(p.sy, 0.52, this.raise); p.blade = lerp(p.blade, 90, this.raise); p.fx = lerp(p.fx, -0.06 * m, this.raise); p.fy = lerp(p.fy, 0.46, this.raise);
    // Its own drawing of every blow, not the sword of the intent: from a small picture the way of the cut must be read.
    if (this.swing < SWING && !crossed) {
      // The hand travels along the cut, the blade turns with it over the upper side.
      const k = ss(0.04, 0.24, this.swing), home = ss(0.28, SWING, this.swing), c = Math.cos(this.deg * RAD), q = Math.sin(this.deg * RAD), turn = Math.sin((this.deg + 75) * RAD) > Math.sin((this.deg - 75) * RAD) ? 150 : -150;
      let from = this.deg + turn * (1 - k); from = ((from % 360) + 360) % 360; if (from > 270) from -= 360;
      p.sx = lerp(c * lerp(-0.38, 0.4, k) + 0.05 * m, p.sx, home); p.sy = lerp(0.08 + q * lerp(-0.4, 0.34, k), p.sy, home); p.blade = lerp(from, p.blade, home); p.lean += c * 0.12 * k * (1 - home);
    }
    else tuckIn(p);
    this.paint(clamp(Math.abs(this.v) / 2.4), Math.sign(this.v));
  }
  /** `rush`, `way`: how fast it goes, and where to. */
  private paint(rush: number, way: number) {
    const { g, p, trail: q } = this, s = this.cv.width / WIDE, W = WIDE / 2, H = WIDE - FLOOR;
    g.setTransform(s, 0, 0, -s, this.cv.width / 2, this.cv.height - FLOOR * s);
    g.fillStyle = '#d9e6ee'; g.fillRect(-W, 0, WIDE, H); g.fillStyle = '#c3d5e2'; for (let x = -W + 0.1; x < W; x += 0.36) g.fillRect(x, 0, 0.13, H);
    g.fillStyle = '#c99f74'; g.fillRect(-W, -FLOOR, WIDE, FLOOR + 0.1); g.fillStyle = '#f7f3ea'; g.fillRect(-W, 0.1, WIDE, 0.05);
    // His place on the floor: whoever stepped aside is seen to have left it.
    g.beginPath(); g.ellipse(0, -0.02, 0.4, 0.085, 0, 0, 7); g.fillStyle = '#ffffff66'; g.fill(); g.strokeStyle = '#ffffffd0'; g.lineWidth = 0.03; g.stroke();
    if (rush > 0.15) { g.globalAlpha = rush; g.strokeStyle = '#38b9e6'; g.lineWidth = 0.05; g.lineCap = 'round'; for (const [y, l] of [[0.3, 0.45], [0.62, 0.62], [0.95, 0.4]] as const) { g.beginPath(); g.moveTo(p.x - way * 0.42, y); g.lineTo(p.x - way * (0.42 + l * rush), y); g.stroke(); } }
    g.globalAlpha = 0.25; dot(g, '#000', p.x, 0, 0.36 - p.y * 0.2, 0, 0.06); g.globalAlpha = 1;
    // The way of the tip, twelve pictures long.
    const i = this.n++ % 12, b = p.blade * RAD, off = p.cross > 0.3;
    q[i * 2] = off ? NaN : p.x + p.sx + Math.cos(b) * BLADE; q[i * 2 + 1] = p.y + SHOULDER - p.sq * 0.3 + p.sy + Math.sin(b) * BLADE;
    this.fig.draw(p, this.t);
    g.lineCap = 'round'; g.strokeStyle = '#38b9e6';
    for (let k = 1; k < 12; k++) {
      const a = (i + k) % 12 * 2, c = (i + k + 1) % 12 * 2, d = Math.hypot(q[c]! - q[a]!, q[c + 1]! - q[a + 1]!);
      if (!(d > 0.05)) continue;
      g.globalAlpha = 0.6 * k / 12; g.lineWidth = 0.02 + 0.09 * k / 12; g.beginPath(); g.moveTo(q[a]!, q[a + 1]!); g.lineTo(q[c]!, q[c + 1]!); g.stroke();
    }
    g.globalAlpha = 1;
  }
}
