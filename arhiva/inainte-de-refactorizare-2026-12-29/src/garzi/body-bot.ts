/**
 * A whole person in front of the camera, to prove the body tempo: sees, understands (slowly the first times), then moves one thing at a time,
 * is read late, has to find his balance, walks back to the middle after a step, gets tired by jumps and squats. Seeded.
 */
import { clamp, random } from '../act/sim/util.ts';
import { ANSWERS, type Answer, type Blow, type GuardsView, type Intent } from './types.ts';

type Range = readonly [number, number];
export interface BodySkill {
  /** ms from the first sign to knowing what to do: a blow that is new / known. New ones are only understood by the word on the screen. */
  understand: Range;
  /** ms until the move has happened / until he stands well again. */
  move: Range; balance: Range;
  /** Shares: blows overlooked, answered with another move, chances not used; moves the camera does not read. */
  forget: number; wrong: number; miss: number; unread: number;
  /** Share of the blows answered at once instead of at the right moment; error of that moment, ms. */
  eager: number; jitter: number;
  /** ms between two slashes; until he thinks of the special; what a jump costs (1 = exhausted; a squat 2/3 of it). */
  every: number; special: number; legs: number;
}
export const BODY_ADULT: BodySkill = { understand: [450, 260], move: [240, 330], balance: [220, 340], forget: 0.03, wrong: 0.03, miss: 0.05, unread: 0.03, eager: 0.3, jitter: 70, every: 560, special: 900, legs: 0.08 };
/** 6-8 years. */
export const BODY_KID: BodySkill = { understand: [580, 350], move: [300, 450], balance: [300, 500], forget: 0.07, wrong: 0.05, miss: 0.2, unread: 0.05, eager: 0.5, jitter: 130, every: 700, special: 2500, legs: 0.13 };
export const BODY_SLOW: BodySkill = { understand: [800, 560], move: [380, 520], balance: [420, 640], forget: 0.13, wrong: 0.1, miss: 0.35, unread: 0.1, eager: 0.5, jitter: 190, every: 900, special: 5000, legs: 0.18 };

const FRAME = 1000 / 30, LAG = 14;
/** What the camera needs after the move, and how much of it it knows about (measured, `ago`). */
const READ: Record<Answer | 'slash' | 'raise', number> = { side: 125, duck: 170, jump: 280, shield: 320, slash: 280, raise: 400 }, AGO = { side: 70, jump: 210, slash: 140 };
/** Recovers so much per second. */
const REST = 0.035;
interface Plan { blow: Blow; answer: Answer | null; /** understood at */ at: number; eager: boolean; off: number; done: boolean; left: number; lead: number }
interface Edge { at: number; put: (i: Intent) => void }

export class BodyBot {
  private readonly k: BodySkill; private readonly cam: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private edges: Edge[] = []; private held = { duck: [0, 0], shield: [0, 0], raise: [0, 0], move: [0, 0] }; private dir: -1 | 1 = 1;
  private free = 0; private side = 0; private tired = 0; private blowAt = 0; private known = new Map<Blow, number>(); private plans = new Map<number, Plan>(); private swings = 0;
  private had = ''; private hadLeft = 0; private chanceAt = Infinity; private readyAt = 0;
  /** What it did, for the reports. */ readonly count = { jump: 0, duck: 0, side: 0, shield: 0, slash: 0, raise: 0, unread: 0 };
  /** `camera: false`: the intents are the moments at which a drawn body begins to move; the camera reads the rest. */
  constructor(o: { seed: number; skill: BodySkill; camera?: boolean }) { this.k = o.skill; this.cam = o.camera ?? true; this.rnd = random(o.seed * 7919 + 29); }
  stop() { this.t = NaN; this.out.length = 0; this.edges.length = 0; }
  poll(now: number, v: GuardsView): Intent[] {
    if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; this.tired = Math.max(0, this.tired - REST * FRAME / 1000); if (v.state === 'play') this.think(this.t, v); this.out.push(this.sample(this.t)); }
    const ready = now - (this.cam ? LAG : 0) + 0.01; let n = 0; while (n < this.out.length && this.out[n].t <= ready) n++; return this.out.splice(0, n);
  }
  private in([a, b]: Range) { return a + (b - a) * this.rnd(); }
  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private get slow() { return 1 + 0.35 * clamp(this.tired); }

  /** The body begins to move at `t`; when the camera says so. */
  private go(t: number, what: Answer | 'slash' | 'raise', till = 0) {
    const move = this.in(this.k.move) * this.slow * (what === 'slash' ? 0.9 : 1), done = t + move, seen = this.cam ? done + READ[what] : t, lost = this.cam && this.rnd() < this.k.unread;
    this.free = done + this.in(this.k.balance) * (what === 'slash' ? 0.4 : what === 'shield' ? 0.6 : 1) * this.slow; this.count[what]++; if (lost) this.count.unread++;
    if (what === 'jump') this.tired += this.k.legs; else if (what === 'duck') this.tired += this.k.legs * 0.66;
    if (what === 'side') { const back = done + 250; this.side = back + this.in(this.k.move) + 150; if (!lost) { const dir = this.dir, ago = this.cam ? AGO.side : 0; this.edges.push({ at: seen, put: i => { i.dash = { dir, ago }; } }); this.held.move = [seen, this.cam ? back + 150 : back]; } }
    else if (what === 'jump') { if (!lost) this.edges.push({ at: seen, put: i => { i.jump = { ago: this.cam ? AGO.jump : 0 }; } }); }
    else if (what === 'slash') { const degrees = this.swings++ % 2 ? -140 : -40; if (!lost) this.edges.push({ at: seen, put: i => { i.slash = { degrees, power: 0.6, ago: this.cam ? AGO.slash : 0 }; } }); }
    else { const to = Math.max(seen + 450, till + (this.cam ? 150 : 0)); if (!lost) this.held[what] = [seen, to]; this.free = Math.max(this.free, to); if (what === 'raise') { this.free = to + 400; this.edges.push({ at: to - FRAME * 0.6, put: i => { i.slash = { degrees: -90, power: 0.9, ago: 0 }; } }); } }
  }
  private think(t: number, v: GuardsView) {
    const k = this.k, soon = this.defend(t, v), c = v.chance, key = c ? c.what : '';
    if (key !== this.had || (c && c.left > this.hadLeft + 0.2)) { this.had = key; this.chanceAt = !c || (c.what !== 'burst' && this.rnd() < k.miss) ? Infinity : t + k.understand[1] * (0.8 + 0.4 * this.rnd()); }
    this.hadLeft = c?.left ?? 0; if (t < this.free) return;
    if (c && t >= this.chanceAt && t >= this.blowAt && soon > 350) { this.go(t, 'slash'); this.blowAt = t + k.every * (0.85 + 0.3 * this.rnd()); return; }
    if (v.charge < 3) { this.readyAt = 0; return; } if (!this.readyAt) this.readyAt = t + k.special * (0.6 + 0.8 * this.rnd());
    if (t > this.readyAt && !c && soon > 500 && t >= this.free) { this.go(t, 'raise'); this.readyAt = t + 2500; }
  }
  /** ms until he has to begin the next evading move. */
  private defend(t: number, v: GuardsView) {
    let soon = Infinity; const k = this.k;
    for (const g of v.guards) {
      if (!g.blow || (g.act !== 'warn' && g.act !== 'strike')) { this.plans.delete(g.id); continue; } let p = this.plans.get(g.id);
      if (g.act === 'warn' && (!p || g.left > p.left + 0.1)) {
        const n = this.known.get(g.blow) ?? 0, r = this.rnd(), tiring = ANSWERS[g.blow][0] === 'jump' || ANSWERS[g.blow][0] === 'duck' ? 0.4 * Math.max(0, this.tired - 0.5) : 0, all = ANSWERS[g.blow]; this.known.set(g.blow, n + 1);
        const answer = r < k.forget + tiring ? null : r < k.forget + tiring + k.wrong ? (['jump', 'duck', 'side', 'shield'] as const)[Math.floor(this.rnd() * 4)] : all[this.rnd() < 0.1 ? all.length - 1 : 0];
        p = { blow: g.blow, answer, at: n < 2 ? Infinity : t + k.understand[1] * (0.8 + 0.5 * this.rnd()), eager: this.rnd() < k.eager, off: this.gauss() * k.jitter, done: false, left: g.left, lead: answer ? (k.move[0] + k.move[1]) / 2 * this.slow + READ[answer] + 120 : 0 }; this.plans.set(g.id, p);
      }
      if (!p) continue; p.left = g.left; if (p.done || !p.answer) continue;
      // A new blow is only understood with the word.
      if (p.at === Infinity && v.hint && v.hint !== 'strike' && v.hint !== 'special' && v.focus === g.id) p.at = t + this.in([k.understand[0] * 0.8, k.understand[0] * 1.2]);
      const start = p.eager && (p.answer !== 'jump' || v.hint === 'jump') ? 0 : g.left * 1000 - p.lead + p.off; soon = Math.min(soon, Math.max(start, p.at - t));
      if (t < p.at || start > 0 || t < this.free || (p.answer === 'side' && t < this.side)) continue;
      p.done = true; if (p.answer === 'side') this.dir = (this.rnd() < 0.7 ? -g.from : g.from) as -1 | 1;
      // Most stay down until it is over, some only bob.
      this.go(t, p.answer, this.rnd() < 0.7 ? t + g.left * 1000 + 100 : 0);
    }
    return soon;
  }
  private sample(t: number): Intent {
    const h = this.held, on = (a: number[]) => t >= a[0] && t < a[1], i: Intent = { t, lean: 0, move: on(h.move) ? this.dir : 0, duck: on(h.duck), shield: on(h.shield), raise: on(h.raise), dash: null, jump: null, slash: null, sword: null, trouble: null };
    for (let n = 0; n < this.edges.length; n++) if (this.edges[n].at <= t) this.edges.splice(n--, 1)[0].put(i); return i;
  }
}
