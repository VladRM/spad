/**
 * Plays the fight of level 5 like a person: sees late, errs, dodges without striking. With `body` it is a whole body in front of a camera: slower to move, read late (numbers measured with src/comun/input/player.synth.ts, see docs/ZORI.md).
 * Seeded. Sibling of src/manechin/bot.ts.
 */
import { clamp, random } from '../comun/util.ts';
import { ANSWER, combo, type Answer, type DawnView, type Intent, type SwordSample } from './types.ts';

export interface DawnSkill {
  /** ms from the first sign to knowing what to do; error of the moment of a move, ms. */ reaction: number; jitter: number;
  /** Shares of things not answered / answered with another move / dodged without a blow. */ forget: number; wrong: number; miss: number;
  /** ms from the move to the blow; with a body: ms until a move has happened. */ cut: number; move: number;
}
export const GOOD: DawnSkill = { reaction: 300, jitter: 50, forget: 0.015, wrong: 0.015, miss: 0.04, cut: 210, move: 270 };
export const KID: DawnSkill = { reaction: 450, jitter: 110, forget: 0.07, wrong: 0.05, miss: 0.18, cut: 380, move: 370 };
export const SLOW: DawnSkill = { reaction: 640, jitter: 170, forget: 0.13, wrong: 0.09, miss: 0.3, cut: 560, move: 460 };

const FRAME = 1000 / 30, LEAD: Record<Answer, number> = { jump: 330, duck: 380, shield: 280 };
/** With a body: what the camera needs to read a move, and how much of it it knows about. */
const READ = { jump: 60, duck: 0, shield: 170, slash: 215 }, AGO = { jump: 210, duck: 0, shield: 0, slash: 140 };
interface Plan { key: string; answer: Answer | null; cut: number; at: number; off: number; done: boolean; left: number }

export class DawnBot {
  readonly kind = 'bot';
  private readonly k: DawnSkill; private readonly body: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private edges: { at: number; put: (i: Intent) => void }[] = []; private duckFrom = 0; private duckTo = 0; private guardFrom = 0; private guardTo = 0;
  private free = 0; private plan: Plan | null = null; private strikeAt = Infinity; private blows = 0; private swingAt = -1e9; private swingUp = false; private lean = 0; private readonly pose = { x: 0.72, y: -0.35, a: 82 };
  constructor(o: { seed: number; skill?: DawnSkill; body?: boolean }) { this.k = o.skill ?? GOOD; this.body = !!o.body; this.rnd = random(o.seed * 7919 + 37); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = this.edges.length = 0; this.plan = null; this.free = this.duckTo = this.guardTo = 0; this.strikeAt = Infinity; }
  poll(now: number, view: unknown): Intent[] {
    const v = view as DawnView; if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; if (v.state === 'play') this.think(this.t, v); this.out.push(this.sample(this.t)); }
    return this.out.splice(0);
  }
  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private go(t: number, what: Answer, left: number, cut: number) {
    const move = this.body ? this.k.move * (0.85 + 0.3 * this.rnd()) : 0, seen = t + move + (this.body ? READ[what] : 0), ago = this.body ? AGO[what] : 0; this.free = t + move + 420;
    if (what === 'jump') this.edges.push({ at: seen, put: (i) => { i.jump = { ago }; } });
    else if (what === 'duck') { this.duckFrom = seen; this.duckTo = Math.max(seen + 500, t + left * 1000 + 260); this.free = Math.max(this.free, this.duckTo); }
    else { this.guardFrom = seen; this.guardTo = Math.max(seen + 500, t + left * 1000 + 800); this.free = Math.max(this.free, this.guardTo); }
    if (cut >= 0) this.slash(t + move + cut, what === 'duck');
  }
  private slash(begins: number, low: boolean) { const seen = begins + (this.body ? READ.slash : 0), ago = this.body ? AGO.slash : 0, degrees = low ? [10, 170, -20][this.blows++ % 3]! : [-90, -60, -120][this.blows++ % 3]!; this.swingAt = seen; this.swingUp = !low; this.edges.push({ at: seen, put: (i) => { i.slash = { degrees, power: 0.7, ago }; } }); }
  private think(t: number, v: DawnView) {
    const k = this.k, g = v.dragon, ask = g.ask && g.left > 0 && g.left <= g.warn ? g.ask : null;
    if (ask) {
      let q = this.plan; const key = ask; if (!q || q.key !== key || g.left > q.left + 0.2) {
        const r = this.rnd(), right = ANSWER[ask]; q = this.plan = { key, answer: r < k.forget ? null : r < k.forget + k.wrong ? (['jump', 'duck', 'shield'] as const)[Math.floor(this.rnd() * 3)]! : right, cut: !combo(ask) || this.rnd() < k.miss ? -1 : k.cut * (0.4 + 1.2 * this.rnd()), at: t + k.reaction * (0.8 + 0.4 * this.rnd()), off: this.gauss() * k.jitter, done: false, left: g.left };
      }
      q.left = g.left; const lead = q.answer ? (this.body ? k.move + READ[q.answer] + (q.answer === 'jump' ? 230 : 330) : LEAD[q.answer]) : 0;
      if (q.answer && !q.done && t >= q.at && t >= this.free && g.left * 1000 + q.off <= lead) { q.done = true; this.go(t, q.answer, g.left, q.cut); }
    } else if (g.ask === null) this.plan = null;
    if (v.scene === 'last' && v.hint === 'strike') { if (this.strikeAt === Infinity) this.strikeAt = t + k.reaction; else if (t >= this.strikeAt) { this.strikeAt = t + 1400; this.slash(t + (this.body ? k.move : 0), false); } }
  }
  private sample(t: number): Intent {
    const i: Intent = { t, lean: this.lean, move: 0, duck: t >= this.duckFrom && t < this.duckTo, shield: t >= this.guardFrom && t < this.guardTo, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null };
    for (let n = 0; n < this.edges.length; n++) if (this.edges[n]!.at <= t) this.edges.splice(n--, 1)[0]!.put(i);
    this.lean *= 0.65; i.sword = this.sword(t, i); return i;
  }
  private sword(t: number, i: Intent): SwordSample {
    const p = this.pose, near = t > this.swingAt - 260 && t <= this.swingAt + 60, s = near ? clamp(1 - (this.swingAt - t) / 240) : 0, g = near ? (this.swingUp ? { x: 0.3, y: 0.55 - 0.7 * s, a: 118 - 170 * s } : { x: 0.6 - 1.1 * s, y: -0.05, a: 20 + 140 * s }) : i.shield ? { x: 0.1, y: 0, a: 90 } : { x: 0.72, y: -0.35, a: 82 }, f = near ? 0.7 : 0.3;
    p.x += (g.x - p.x) * f; p.y += (g.y - p.y) * f; p.a += (g.a - p.a) * f; const x = p.x + this.lean * 0.6, y = p.y - (i.duck ? 0.5 : 0), r = p.a * Math.PI / 180;
    return { t, angle: p.a, hilt: { x, y }, tip: { x: x + 1.6 * Math.cos(r), y: y + 1.6 * Math.sin(r) }, ok: true, cut: null, trouble: null };
  }
}
