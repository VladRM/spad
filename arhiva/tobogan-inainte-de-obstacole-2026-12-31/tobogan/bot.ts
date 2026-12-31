/**
 * Plays like a person: sees a blow, understands it (the first times only with the word), moves when it is time, one thing at a time, errs. Knows only the view and answers only with Intents. Seeded.
 * Keys: a move is known at once. Body: the move takes its time, the camera knows it later (`ago` where it can tell), a step is walked back.
 */
import { random } from '../comun/util.ts';
import type { ActInput } from '../comun/input/types.ts';
import { ANSWER, type Answer, type Intent, type SlideView } from './types.ts';

type Range = readonly [number, number];
export interface SlideSkill {
  /** ms until a known blow is understood / after the word of a new one; ms from the wish to the move. */ see: Range; word: Range; move: Range;
  /** ms error of the moment; shares: overlooked, wrong move, shield at once instead of at the right moment. */ jitter: number; forget: number; wrong: number; eager: number;
  /** ms between two strokes; share of the openings not used. */ every: number; miss: number;
  only?: 'nothing' | 'shield' | 'slash';
}
export const GOOD: SlideSkill = { see: [180, 320], word: [220, 340], move: [30, 80], jitter: 35, forget: 0.02, wrong: 0.01, eager: 0.03, every: 330, miss: 0 };
export const KID: SlideSkill = { see: [300, 550], word: [330, 560], move: [60, 160], jitter: 85, forget: 0.07, wrong: 0.05, eager: 0.25, every: 480, miss: 0.12 };
export const SLOW: SlideSkill = { see: [450, 800], word: [450, 750], move: [120, 260], jitter: 130, forget: 0.13, wrong: 0.08, eager: 0.4, every: 700, miss: 0.25 };
/** s before the touch at which the move should happen; ms a body needs more, ms after which the camera knows it, ms it can say it was earlier. */
const LEAD: Record<Answer, number> = { jump: 0.34, duck: 0.4, side: 0.42, shield: 0.34 }, SEEN: Record<Answer | 'slash', number> = { jump: 280, duck: 170, side: 125, shield: 320, slash: 280 }, AGO = { jump: 210, side: 70, slash: 140 };
const FRAME = 1000 / 30;
interface Plan { answer: Answer | null; at: number; off: number; eager: boolean; done: boolean }

export class SlideBot implements ActInput {
  readonly kind = 'bot'; private readonly k: SlideSkill; private readonly body: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private plans = new Map<number, Plan>(); private known: Record<string, number> = {}; private free = 0; private edges: { at: number; put: (i: Intent) => void }[] = []; private held = { duck: [0, 0], shield: [0, 0], move: [0, 0] }; private dir: -1 | 1 = 1; private blowAt = 0; private strokes = 0; private chanceAt = Infinity; private had = false;
  /** What it did, for the reports. */ readonly count = { jump: 0, duck: 0, side: 0, shield: 0, slash: 0 };
  constructor(o: { seed: number; skill?: SlideSkill; body?: boolean }) { this.k = o.skill ?? KID; this.body = !!o.body; this.rnd = random(o.seed * 7919 + 71); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = this.edges.length = 0; this.plans.clear(); this.known = {}; this.held = { duck: [0, 0], shield: [0, 0], move: [0, 0] }; this.free = this.blowAt = 0; }
  poll(now: number, view: unknown): Intent[] {
    const v = view as SlideView; if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; if (v.state === 'play') this.think(this.t, v); this.out.push(this.sample(this.t)); } const o = this.out; this.out = []; return o;
  }
  private in([a, b]: Range) { return a + (b - a) * this.rnd(); }
  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private think(t: number, v: SlideView) {
    const k = this.k; if (k.only === 'nothing') return; if (k.only === 'shield') { this.held.shield = [0, t + 200]; return; } if (k.only === 'slash') { if (t >= this.blowAt) { this.blowAt = t + 300; this.go(t, 'slash', 0, 0); } return; }
    for (const o of v.things) {
      if (o.state !== 'warn' && o.state !== 'come') continue; let p = this.plans.get(o.id);
      if (!p) { const n = this.known[o.what] = (this.known[o.what] ?? 0) + 1, r = this.rnd(), a = ANSWER[o.what]; p = { answer: r < k.forget ? null : r < k.forget + k.wrong ? (['jump', 'duck', 'side', 'shield'] as const)[Math.floor(this.rnd() * 4)] : a, at: n <= 1 ? Infinity : t + this.in(k.see), off: this.gauss() * k.jitter, eager: a === 'shield' && this.rnd() < k.eager, done: false }; this.plans.set(o.id, p); }
      if (p.done || !p.answer) continue; if (p.at === Infinity && v.hint === ANSWER[o.what]) p.at = t + this.in(k.word); if (t < p.at || t < this.free) continue;
      const need = LEAD[p.answer] * 1000 + (this.body ? 330 : 40) + p.off; if (!(p.eager && o.state === 'come') && o.left * 1000 > need) continue;
      if (this.busy(o.id, o.left, v)) continue; p.done = true; this.dir = (-o.side) as -1 | 1; this.go(t, p.answer, o.left * 1000, this.in(k.move));
    }
    const c = v.chance; if (!c) { this.had = false; this.chanceAt = Infinity; return; } if (!this.had) { this.had = true; this.chanceAt = !c.last && this.rnd() < k.miss ? Infinity : t + this.in(k.see); } if (t >= this.chanceAt && t >= this.blowAt && t >= this.free) { this.blowAt = t + k.every * (0.85 + 0.3 * this.rnd()) * (this.body ? 1.35 : 1); this.go(t, 'slash', 0, 0); }
  }
  /** Something else touches earlier: first that. */
  private busy(id: number, left: number, v: SlideView) { return v.things.some((q) => q.id !== id && (q.state === 'warn' || q.state === 'come') && q.left > 0 && q.left < left && !this.plans.get(q.id)?.done && this.plans.get(q.id)?.answer); }
  private go(t: number, what: Answer | 'slash', left: number, move: number) {
    this.count[what]++; const B = this.body, done = t + move + (B ? 230 : 0), seen = B ? done + SEEN[what] : done; if (what !== 'slash') this.free = done + (B ? 260 : 90);
    if (what === 'jump') this.edges.push({ at: seen, put: (i) => { i.jump = { ago: B ? AGO.jump : 0 }; } });
    else if (what === 'slash') { const degrees = this.strokes++ % 2 ? -140 : -40; this.edges.push({ at: seen, put: (i) => { i.slash = { degrees, power: 0.7, ago: B ? AGO.slash : 0 }; } }); }
    else if (what === 'side') { const dir = this.dir; this.edges.push({ at: seen, put: (i) => { i.dash = { dir, ago: B ? AGO.side : 0 }; } }); this.held.move = [seen, B ? Math.max(done + 400, t + left + 150) + 120 : seen + 120]; }
    else { const to = Math.max(seen + 350, t + left + 160); this.held[what] = [seen, to]; }
  }
  private sample(t: number): Intent {
    const h = this.held, on = (a: number[]) => t >= a[0] && t < a[1], i: Intent = { t, lean: 0, move: on(h.move) ? this.dir : 0, duck: on(h.duck), shield: on(h.shield), raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null }; i.lean = i.move * 0.8;
    for (let n = 0; n < this.edges.length; n++) if (this.edges[n].at <= t) this.edges.splice(n--, 1)[0].put(i); return i;
  }
}
