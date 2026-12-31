/** Fights the guards like a person in front of a camera: sees late, moves a real body (a step is held, then taken back), errs, forgets to strike. Seeded. */
import { clamp, random } from '../act/sim/util.ts';
export { BODY_ADULT, BODY_KID, BODY_SLOW, BodyBot } from './body-bot.ts';
import { ANSWERS, type Answer, type GuardsView, type Intent, type SwordSample } from './types.ts';

export interface GuardsSkill {
  /** Mean reaction, ms; error of the moment of a move, ms. */
  reaction: number; jitter: number;
  /** Shares of blows not answered / answered with another move. */
  forget: number; wrong: number;
  /** Share of the chances not used; ms between two blows in an opening. */
  miss: number; every: number;
  /** ms until it thinks of the special. */
  special: number;
  /** Always the same, without a look; strikes when there is a chance (except 'nothing'). `slash`: strikes without end. */
  only?: 'nothing' | 'slash' | Answer;
}
export const GOOD: GuardsSkill = { reaction: 280, jitter: 50, forget: 0.03, wrong: 0.02, miss: 0.05, every: 430, special: 900 };
export const KID: GuardsSkill = { reaction: 410, jitter: 100, forget: 0.09, wrong: 0.05, miss: 0.25, every: 580, special: 2800 };
export const CLUMSY: GuardsSkill = { reaction: 540, jitter: 150, forget: 0.17, wrong: 0.09, miss: 0.4, every: 780, special: 6000 };

const FRAME = 1000 / 30;
/** The camera sees a move this much after it began; the sample arrives this much after the frame. */
const AGO = { dash: 90, jump: 110, slash: 120 }, LAG = 70;
/** A step lasts, the feet are back, at least so long before the next one. */
const STEP = 300, BACK = 230;
/** ms before the touch at which a person moves. */
const LEAD: Record<Answer, number> = { jump: 330, duck: 330, side: 330, shield: 360 };
interface Plan { answer: Answer | null; seenAt: number; off: number; done: boolean; left: number }

export class GuardsBot {
  readonly kind = 'bot';
  private readonly k: GuardsSkill; private readonly cam: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private edges: { kind: 'dash' | 'jump' | 'slash'; at: number; dir: -1 | 1; ago: number }[] = [];
  private side: -1 | 0 | 1 = 0; private sideAt = -1e9; private duckTo = 0; private shieldTo = 0; private raiseFrom = 0; private raiseTo = 0; private jumpedAt = -1e9; private blowAt = 0; private blows = 0; private flip: -1 | 1 = 1;
  private plans = new Map<number, Plan>(); private flying = new Map<number, Plan>(); private had = ''; private hadLeft = 0; private freeAt = Infinity; private readyAt = 0; private lean = 0; private pose = { x: 0.72, y: -0.35, a: 82 };
  constructor(o: { seed: number; skill?: GuardsSkill; /** false = keys: no delay */ camera?: boolean }) { this.k = o.skill ?? KID; this.cam = o.camera ?? true; this.rnd = random(o.seed * 7919 + 13); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = 0; }
  poll(now: number, view: GuardsView): Intent[] {
    if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; if (this.k.only !== 'nothing' && view.state === 'play') this.think(this.t, view); this.out.push(this.sample(this.t)); }
    const ready = now - (this.cam ? LAG : 0) + 0.01; let n = 0; while (n < this.out.length && this.out[n].t <= ready) n++;
    return this.out.splice(0, n);
  }
  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private react() { return this.k.reaction * (0.8 + 0.4 * this.rnd()); }
  private edge(kind: 'dash' | 'jump' | 'slash', t: number, dir: -1 | 1 = 1) { const ago = this.cam ? AGO[kind] : 0; this.edges.push({ kind, at: t + ago, dir, ago }); }

  // ───────────── the body
  private step(t: number, dir: -1 | 1) {
    if (this.side !== 0) { if (t - this.sideAt > STEP) { this.side = 0; this.sideAt = t; } return false; }
    if (t - this.sideAt < BACK) return false; this.side = dir; this.sideAt = t; this.edge('dash', t, dir); return true;
  }
  private stand(t: number) { if (this.side !== 0 && t - this.sideAt > STEP) { this.side = 0; this.sideAt = t; } }
  private leap(t: number) { if (t - this.jumpedAt < 720) return false; this.jumpedAt = t; this.duckTo = 0; this.edge('jump', t); return true; }
  private strike(t: number) { if (t < this.blowAt || t < this.raiseTo) return; this.shieldTo = Math.min(this.shieldTo, t); this.blowAt = t + this.k.every * (0.85 + 0.3 * this.rnd()); this.blows++; this.edge('slash', t); }

  // ───────────── the head
  private think(t: number, v: GuardsView) {
    const only = this.k.only; this.stand(t);
    if (only) {
      if (only === 'slash') this.strike(t); else if (only === 'jump') this.leap(t); else if (only === 'duck') this.duckTo = t + 200; else if (only === 'shield') this.shieldTo = t + 200; else if (this.step(t, this.flip)) this.flip = this.flip === 1 ? -1 : 1;
    } else { this.special(t, v); this.defend(t, v); }
    this.attack(t, v);
  }
  private special(t: number, v: GuardsView) {
    if (v.charge < 3) { this.readyAt = 0; return; }
    if (!this.readyAt) this.readyAt = t + this.k.special * (0.6 + 0.8 * this.rnd());
    const busy = v.guards.some(g => (g.act === 'warn' || g.act === 'strike') && g.left < 0.8);
    if (t > this.readyAt && !busy && !v.chance && t > this.raiseTo + 900) { this.raiseFrom = t; this.raiseTo = t + 480; }
    if (this.raiseFrom <= t && t < this.raiseTo && this.raiseTo - t <= FRAME * 1.01) this.edge('slash', t);
  }
  private defend(t: number, v: GuardsView) {
    for (const s of v.shots) if (!s.mine) { const p = this.flying.get(s.id); if (p) this.answer(t, p, Math.hypot(s.x - v.hero.x, s.z - v.hero.z) / 17.5, s.x < v.hero.x ? -1 : 1); }
    for (const g of v.guards) {
      if (!g.blow || (g.act !== 'warn' && g.act !== 'strike')) { this.plans.delete(g.id); continue; }
      // An arrow on its way is looked at by itself: he may be drawing the next one already.
      if (g.kind === 'bow' && g.act === 'strike') { const p = this.plans.get(g.id), s = v.shots.at(-1); if (p && s && !s.mine) { this.flying.clear(); this.flying.set(s.id, p); this.plans.delete(g.id); } continue; }
      let p = this.plans.get(g.id);
      if (!p || g.left > p.left + 0.1) {
        const r = this.rnd(), k = this.k, all = ANSWERS[g.blow];
        p = { seenAt: t + this.react(), off: this.gauss() * k.jitter, done: false, left: g.left, answer: r < k.forget ? null : r < k.forget + k.wrong ? (['jump', 'duck', 'side', 'shield'] as const)[Math.floor(this.rnd() * 4)] : all[this.rnd() < 0.12 ? all.length - 1 : 0] }; this.plans.set(g.id, p);
      }
      p.left = g.left; this.answer(t, p, g.left, g.from);
    }
  }
  private answer(t: number, p: Plan, left: number, from: -1 | 1) {
    const a = p.answer; if (!a || p.done || t < p.seenAt || t < this.raiseTo || left * 1000 + p.off > LEAD[a]) return;
    // Away from where it comes, most of the time.
    if (a === 'side') p.done = this.step(t, (this.rnd() < 0.7 ? -from : from) as -1 | 1); else if (a === 'jump') p.done = this.leap(t);
    else { p.done = true; if (a === 'duck') this.duckTo = t + 560; else this.shieldTo = t + 640; }
  }
  /** Uses the chances; how soon depends on how soon it understands. */
  private attack(t: number, v: GuardsView) {
    const c = v.chance, key = c ? c.what : '';
    if (key !== this.had || (c && c.left > this.hadLeft + 0.2)) { this.had = key; this.freeAt = !c || (c.what !== 'burst' && this.rnd() < this.k.miss) ? Infinity : t + this.react() * 0.75; }
    this.hadLeft = c?.left ?? 0;
    if (!c || t < this.freeAt) return; if (c.what !== 'burst') { if (t < this.blowAt - this.k.every * 0.5) return; this.blowAt = 0; } this.strike(t);
  }

  // ───────────── what the camera would say
  private sample(t: number): Intent {
    const i: Intent = { t, lean: this.lean, move: 0, duck: t < this.duckTo, shield: t < this.shieldTo, raise: t >= this.raiseFrom && t < this.raiseTo, dash: null, jump: null, slash: null, sword: null, trouble: null }; let swing = 0;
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
