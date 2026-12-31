/**
 * Plays level 1 like a person: sees late, moves one thing at a time, errs, forgets to strike. With `body` it is a whole body in front of a camera: slower to move, read late,
 * has to find his balance, walks back to the middle after a step. Seeded. Sibling of src/garzi/bot.ts and body-bot.ts.
 */
import { clamp, random } from '../comun/util.ts';
import { ANSWER, type Answer, type DummyView, type Intent, type SwordSample } from './types.ts';

export interface DummySkill {
  /** ms from the first sign to knowing what to do; error of the moment of a move, ms. */ reaction: number; jitter: number;
  /** Shares of things not answered / answered with another move; share of the chances not used. */ forget: number; wrong: number; miss: number;
  /** ms between two blows; with a body: ms until a move has happened. */ every: number; move: number;
}
export const GOOD: DummySkill = { reaction: 280, jitter: 50, forget: 0.02, wrong: 0.02, miss: 0.03, every: 480, move: 270 };
export const KID: DummySkill = { reaction: 430, jitter: 110, forget: 0.08, wrong: 0.05, miss: 0.18, every: 640, move: 370 };
export const SLOW: DummySkill = { reaction: 620, jitter: 180, forget: 0.15, wrong: 0.1, miss: 0.32, every: 880, move: 460 };
/** The weakest who should still get through: late, dreamy, hits every other time. */
export const WEAK: DummySkill = { reaction: 900, jitter: 240, forget: 0.25, wrong: 0.1, miss: 0.4, every: 1100, move: 520 };

const FRAME = 1000 / 30, LEAD: Record<Answer, number> = { jump: 330, duck: 300, side: 420 };
/** With a body: what the camera needs to read a move, and how much of it it knows about. */
const READ = { jump: 280, duck: 170, side: 125, slash: 280 }, AGO = { jump: 210, duck: 0, side: 70, slash: 140 };
interface Plan { key: string; answer: Answer | null; at: number; off: number; done: boolean; left: number }

export class DummyBot {
  readonly kind = 'bot';
  private readonly k: DummySkill; private readonly body: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private edges: { at: number; put: (i: Intent) => void }[] = []; private duckFrom = 0; private duckTo = 0; private moveFrom = 0; private moveTo = 0; private dir: -1 | 1 = 1;
  private stood = 0; private free = 0; private plan: Plan | null = null; private had = ''; private strikeAt = Infinity; private blows = 0; private swingAt = -1e9; private lean = 0; private readonly pose = { x: 0.72, y: -0.35, a: 82 };
  constructor(o: { seed: number; skill?: DummySkill; body?: boolean }) { this.k = o.skill ?? GOOD; this.body = !!o.body; this.rnd = random(o.seed * 7919 + 37); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = this.edges.length = 0; this.plan = null; this.free = this.duckTo = this.moveTo = 0; }
  poll(now: number, view: unknown): Intent[] {
    const v = view as DummyView; if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; if (v.state === 'play') this.think(this.t, v); this.out.push(this.sample(this.t)); }
    return this.out.splice(0);
  }
  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private go(t: number, what: Answer | 'slash', left = 0) {
    const move = this.body ? this.k.move * (0.85 + 0.3 * this.rnd()) : 0, seen = t + move + (this.body ? READ[what] : 0), ago = this.body ? AGO[what] : 0;
    this.free = t + move + (this.body ? (what === 'slash' ? 160 : 300) : what === 'slash' ? this.k.every * 0.6 : 160);
    if (what === 'jump') this.edges.push({ at: seen, put: (i) => { i.jump = { ago }; } });
    else if (what === 'side') { const dir = this.dir; this.edges.push({ at: seen, put: (i) => { i.dash = { dir, ago }; } }); this.moveFrom = seen; this.moveTo = seen + 380; if (this.body) this.free += 350; }
    else if (what === 'duck') { this.duckFrom = seen; this.duckTo = Math.max(seen + 450, t + left * 1000 + 140); this.free = Math.max(this.free, this.duckTo); }
    else { const degrees = [-40, -140, -90, 20, 160][this.blows++ % 5]!; this.swingAt = seen; this.edges.push({ at: seen, put: (i) => { i.slash = { degrees, power: 0.6, ago }; } }); }
  }
  private think(t: number, v: DummyView) {
    const k = this.k, a = v.arms.filter((x) => x.act === 'warn' || (x.act === 'sweep' && x.left > 0)).sort((p, q) => p.left - q.left)[0], p = v.piston.act === 'warn' && (!a || v.piston.left < a.left) ? v.piston : null, ask = p ? 'piston' : a?.ask, left = p ? p.left : a?.left ?? 9;
    if (ask) {
      const key = `${ask}${a?.id ?? ''}`; let q = this.plan;
      if (!q || q.key !== key || left > q.left + 0.2) { const r = this.rnd(); q = this.plan = { key, answer: r < k.forget ? null : r < k.forget + k.wrong ? (['jump', 'duck', 'side'] as const)[Math.floor(this.rnd() * 3)]! : ANSWER[ask], at: t + k.reaction * (0.8 + 0.4 * this.rnd()), off: this.gauss() * k.jitter, done: false, left }; }
      // time stands still and the sign stays: sooner or later everybody looks up and thinks again
      this.stood = v.waiting ? this.stood + FRAME : 0; if (this.stood > 1200 && t >= this.free) { this.stood = 0; this.plan = null; return; }
      q.left = left; const lead = q.answer ? (this.body ? k.move + READ[q.answer] + 170 : LEAD[q.answer]) : 0;
      if (q.answer && !q.done && t >= q.at && t >= this.free && (v.waiting || left * 1000 + q.off <= lead)) { q.done = true; if (q.answer === 'side') this.dir = v.piston.x > 0 ? -1 : 1; this.go(t, q.answer, left); return; }
      if (!q.done && left < 0.9) return;
    }
    const c = v.chance, key = c ? String(c.arm) : ''; if (key !== this.had) { this.had = key; this.strikeAt = !c || (c.arm !== null && this.rnd() < k.miss) ? Infinity : t + k.reaction * (0.6 + 0.4 * this.rnd()); }
    if (c && t >= this.strikeAt && t >= this.free) { this.go(t, 'slash'); this.strikeAt = t + (c.arm === null ? k.every * (0.85 + 0.3 * this.rnd()) : 1100); }
  }
  private sample(t: number): Intent {
    const i: Intent = { t, lean: this.lean, move: t >= this.moveFrom && t < this.moveTo ? this.dir : 0, duck: t >= this.duckFrom && t < this.duckTo, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null };
    for (let n = 0; n < this.edges.length; n++) if (this.edges[n]!.at <= t) this.edges.splice(n--, 1)[0]!.put(i);
    this.lean += (i.move * 0.8 - this.lean) * 0.35; i.sword = this.sword(t, i); return i;
  }
  private sword(t: number, i: Intent): SwordSample {
    const p = this.pose, swing = clamp(1 - (this.swingAt - t) / 220) * (t <= this.swingAt + 40 ? 1 : 0), back = this.blows % 2 ? 1 : -1, g = swing > 0 ? { x: 0.35 - 0.5 * back * (swing - 0.5), y: 0.15, a: 90 - 75 * back * (2 * swing - 1) } : { x: 0.72, y: -0.35, a: 82 }, f = swing > 0 ? 0.7 : 0.3;
    p.x += (g.x - p.x) * f; p.y += (g.y - p.y) * f; p.a += (g.a - p.a) * f; const x = p.x + this.lean * 0.6, y = p.y - (i.duck ? 0.5 : 0), r = p.a * Math.PI / 180;
    return { t, angle: p.a, hilt: { x, y }, tip: { x: x + 1.6 * Math.cos(r), y: y + 1.6 * Math.sin(r) }, ok: true, cut: null, trouble: null };
  }
}
