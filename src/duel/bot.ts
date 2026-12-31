/** Fights the duel with the dragon like a person: sees late, errs, moves a real body (a step is held, then taken back), and the camera tells it later. Seeded. */
import { clamp, random } from '../comun/util.ts';
import { BREATH } from './tuning.ts';
import { ANSWERS, type Answer, type DuelView, type Intent, type SwordSample } from './types.ts';

export interface DuelSkill {
  /** Mean reaction, ms; error of the moment of a move / of a blow at a claw or the sun, ms. */
  reaction: number; jitter: number; aim: number;
  /** Shares of dangers not answered / answered with another move; of claws, suns and open plates let go. */
  forget: number; wrong: number; miss: number;
  /** Steps away from claws instead of striking them. */
  away?: boolean;
  /** ms between two blows. */
  every: number;
  /** For the tests. `slash`: swings without end and without a look. */
  only?: 'nothing' | 'slash';
}
export const GOOD: DuelSkill = { reaction: 280, jitter: 50, aim: 75, forget: 0.03, wrong: 0.02, miss: 0.03, every: 400 };
export const KID: DuelSkill = { reaction: 410, jitter: 100, aim: 130, forget: 0.09, wrong: 0.05, miss: 0.1, every: 580 };
export const CLUMSY: DuelSkill = { reaction: 540, jitter: 150, aim: 200, forget: 0.17, wrong: 0.09, miss: 0.2, every: 780 };
/** Never strikes a claw, always steps aside. */
export const CAREFUL: DuelSkill = { ...GOOD, away: true };
export const NOTHING: DuelSkill = { ...GOOD, only: 'nothing' };
export const SLASH: DuelSkill = { ...GOOD, only: 'slash', every: 400 };

const FRAME = 1000 / 30;
/** The camera sees a move this much after it began; the sample arrives this much after the frame. */
const AGO = { dash: 90, jump: 110, slash: 120 }, LAG = 70;
/** A step lasts, the feet are back, at least so long before the next one. */
const STEP = 420, BACK = 230;
/** ms before the touch at which a person moves. */
const LEAD: Record<Answer, number> = { strike: 60, side: 380, jump: 330, duck: 330, shield: 360 };
const MOVES = ['side', 'jump', 'duck', 'shield'] as const;
interface Plan { answer: Answer | null; seenAt: number; off: number; done: boolean; /** when it expects the touch: people go on counting when the view stops */ due: number }

export class DuelBot {
  readonly kind = 'bot';
  private readonly k: DuelSkill; private readonly cam: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private edges: { kind: 'dash' | 'jump' | 'slash'; at: number; dir: -1 | 1; ago: number }[] = [];
  private side: -1 | 0 | 1 = 0; private sideAt = -1e9; private duckTo = 0; private shieldTo = 0; private raiseFrom = Infinity; private jumpedAt = -1e9; private blowAt = 0; private blows = 0; private openAt = Infinity; private opened = 0; private greatAt = Infinity;
  private plans = new Map<string, Plan>(); private lean = 0; private pose = { x: 0.72, y: -0.35, a: 82 };
  constructor(o: { seed: number; skill?: DuelSkill; /** false = keys: no delay */ camera?: boolean }) { this.k = o.skill ?? KID; this.cam = o.camera ?? false; this.rnd = random(o.seed * 7919 + 13); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = 0; }
  poll(now: number, view: unknown): Intent[] {
    const v = view as DuelView; if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; if (this.k.only !== 'nothing' && v.state === 'play') this.think(this.t, v); this.out.push(this.sample(this.t)); }
    const ready = now - (this.cam ? LAG : 0) + 0.01; let n = 0; while (n < this.out.length && this.out[n].t <= ready) n++;
    return this.out.splice(0, n);
  }
  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private react() { return this.k.reaction * (0.8 + 0.4 * this.rnd()); }
  private edge(kind: 'dash' | 'jump' | 'slash', t: number, dir: -1 | 1 = 1) { const ago = this.cam ? AGO[kind] : 0; this.edges.push({ kind, at: t + ago, dir, ago }); }
  private step(t: number, to?: -1 | 1) { if (this.side || t - this.sideAt < BACK) return false; this.side = to ?? (this.rnd() < 0.5 ? -1 : 1); this.sideAt = t; this.edge('dash', t, this.side); return true; }
  private strike(t: number) { if (t < this.blowAt) return; this.shieldTo = Math.min(this.shieldTo, t); this.blowAt = t + this.k.every * (0.85 + 0.3 * this.rnd()); this.blows++; this.edge('slash', t); }

  private think(t: number, v: DuelView) {
    if (this.side && t - this.sideAt > STEP) { this.side = 0; this.sideAt = t; }
    if (this.k.only === 'slash') { this.strike(t); return; }
    const d = v.dragon.attack, c = v.dragon.chance;
    if (d && (d.stage === 'warn' || d.stage === 'come' || d.stage === 'now') && d.answered === null) this.answer(t, this.look(`${d.id}`, t, d.kind === 'claw' && this.k.away ? 'side' : ANSWERS[d.kind][0]), d.left, d.kind === 'claw' ? -d.from as -1 | 1 : undefined);
    // An open plate: seen a little late, sometimes not at all.
    if (!c || v.dragon.act !== 'open') this.openAt = Infinity; else if (this.openAt === Infinity && this.opened !== v.stats.exchanges) { this.opened = v.stats.exchanges; this.openAt = this.rnd() < this.k.miss ? Infinity : t + this.react() * 1.1; }
    if (t >= this.openAt && v.hero.act !== 'counter') this.strike(t);
    if (!v.great) { this.greatAt = this.raiseFrom = Infinity; return; }
    if (this.greatAt === Infinity) this.greatAt = t + 700 + this.react() * 2;
    if (v.great.ready) { if (t > this.raiseFrom) { this.raiseFrom = Infinity; this.greatAt = t + this.react(); } if (t >= this.greatAt) { this.strike(t); this.greatAt = t + 900; } } else if (t >= this.greatAt) this.raiseFrom = Math.min(this.raiseFrom, t);
  }
  /** Seen for the first time: what it will do about it, and how badly. */
  private look(key: string, t: number, right: Answer): Plan {
    let p = this.plans.get(key); if (p) return p; const r = this.rnd(), k = this.k, sun = right === 'strike';
    p = { seenAt: t + this.react(), off: this.gauss() * (sun ? k.aim : k.jitter), done: false, due: Infinity, answer: sun ? (r < k.miss ? null : right) : r < k.forget ? null : r < k.forget + k.wrong ? MOVES[Math.floor(this.rnd() * 4)] : right };
    this.plans.set(key, p); return p;
  }
  private answer(t: number, p: Plan, left: number, to?: -1 | 1) {
    const a = p.answer; if (left > 0) p.due = t + left * 1000; if (!a || p.done || t < p.seenAt || p.due - t + p.off > LEAD[a]) return;
    if (a === 'side') p.done = this.step(t, to); else if (a === 'jump') { if (t - this.jumpedAt < 760) return; this.jumpedAt = t; this.duckTo = 0; this.edge('jump', t); p.done = true; }
    else { p.done = true; if (a === 'duck') this.duckTo = t + 560; else if (a === 'shield') this.shieldTo = t + LEAD.shield + BREATH.burn * 1000 + 150; else { this.blowAt = 0; this.strike(t); } }
  }

  // ───────────── what the camera would say
  private sample(t: number): Intent {
    const i: Intent = { t, lean: this.lean, move: 0, duck: t < this.duckTo, shield: t < this.shieldTo, raise: t >= this.raiseFrom, dash: null, jump: null, slash: null, sword: null, trouble: null }; let swing = 0;
    for (let n = 0; n < this.edges.length; n++) {
      const e = this.edges[n]; if (e.kind === 'slash') swing = clamp(1 - (e.at - t) / 200); if (e.at > t) continue; this.edges.splice(n--, 1);
      if (e.kind === 'dash') i.dash = { dir: e.dir, ago: e.ago }; else if (e.kind === 'jump') i.jump = { ago: e.ago }; else i.slash = { degrees: this.blows % 2 ? -140 : -40, power: 0.5 + 0.4 * this.rnd(), ago: e.ago };
    }
    if (!this.edges.some(e => e.kind === 'dash')) i.move = this.side;
    this.lean += (this.side * 0.8 - this.lean) * 0.35; i.sword = this.sword(t, i, swing); return i;
  }
  private sword(t: number, i: Intent, swing: number): SwordSample {
    const p = this.pose, back = this.blows % 2 ? 1 : -1, g = i.shield ? { x: 0.15, y: -0.05, a: 130 } : i.raise ? { x: 0.25, y: 1.15, a: 96 } : swing > 0 ? { x: 0.35 - 0.5 * back * (swing - 0.5), y: 0.15, a: 90 - 75 * back * (2 * swing - 1) } : { x: 0.72, y: -0.35, a: 82 }, f = swing > 0 ? 0.7 : 0.3;
    p.x += (g.x - p.x) * f; p.y += (g.y - p.y) * f; p.a += (g.a - p.a) * f;
    const x = p.x + this.lean * 0.6, y = p.y - (i.duck ? 0.5 : 0), a = p.a, r = a * Math.PI / 180; return { t, angle: a, hilt: { x, y }, tip: { x: x + 1.6 * Math.cos(r), y: y + 1.6 * Math.sin(r) }, ok: true, cut: null, trouble: null };
  }
}
