/** Plays Spinarea like a child in front of a camera: sees late, moves a real body (a step must be taken back before the next one), forgets, gets greedy for the third lightning. Seeded. */
import type { ActView } from '../../act/types.ts';
import { clamp, random } from '../../act/sim/util.ts';
import { MASTS, PLATE } from '../frame.ts';
import type { ActInput, Intent, SwordSample, Threat, TitanView } from '../types.ts';
import { EDGE, THREAT } from './tuning.ts';

export interface TitanSkill {
  /** Mean reaction, ms; typical error of the moment of a move, ms. */
  reaction: number; jitter: number;
  /** Shares of threats not answered / answered with another move. */
  forget: number; wrong: number;
  /** Shares: steals golden lightning when the sword is empty; crosses the arms instead of stepping aside; cuts what it could jump over. */
  steal: number; shield: number; cut: number;
  /** Chances of staying for the second and the third lightning; of letting go in time when something comes. */
  greed: readonly [number, number]; heed: number;
  /** ms it waits with a full sword for a mast that loads; share of throws in a wrong direction; ms until it thinks of the sky. */
  patience: number; stray: number; idle: number;
  /** Slides so far from the middle before it does something about it. */
  drift: number;
  /** One way of defending and nothing else (measuring tools); it attacks as usual. `nothing`: does nothing at all; `raise`: always three, whatever comes. */
  only?: 'nothing' | 'raise' | 'shield' | 'run' | 'slash';
}
export const GOOD: TitanSkill = { reaction: 290, jitter: 50, forget: 0.03, wrong: 0.02, steal: 0.45, shield: 0.25, cut: 0.75, greed: [0.85, 0.5], heed: 0.97, patience: 1500, stray: 0.04, idle: 250, drift: 2.2 };
export const KID: TitanSkill = { reaction: 400, jitter: 95, forget: 0.1, wrong: 0.05, steal: 0.2, shield: 0.3, cut: 0.65, greed: [0.75, 0.45], heed: 0.85, patience: 700, stray: 0.15, idle: 700, drift: 3 };
export const CLUMSY: TitanSkill = { reaction: 560, jitter: 160, forget: 0.24, wrong: 0.12, steal: 0.05, shield: 0.3, cut: 0.5, greed: [0.6, 0.4], heed: 0.6, patience: 300, stray: 0.3, idle: 1500, drift: 3.8 };
export const PASSIVE: TitanSkill = { ...KID, only: 'nothing' };
export interface TitanBotOptions { seed: number; skill?: TitanSkill; /** false = keys: no delay at all */ camera?: boolean }

const FRAME = 1000 / 30;
/** The camera sees a move this much after it began, and the sample arrives this much after the frame. */
const AGO = { dash: 90, jump: 110, slash: 120 }, LAG = 70;
/** A step must last / the feet must be back this long before the next one. */
const STEP = 330, BACK = 260;
type Answer = 'step' | 'jump' | 'duck' | 'shield' | 'steal' | 'cut' | 'none';
const ANY = ['step', 'jump', 'duck', 'shield', 'cut'] as const;
/** ms before the touch at which the body begins. */
const AHEAD: Record<Answer, number> = { step: 440, jump: 280, duck: 330, shield: 400, steal: 650, cut: 330, none: 0 };
interface Thought { seenAt: number; off: number; answer: Answer; done: boolean }

export class TitanBot implements ActInput {
  readonly kind = 'bot';
  private readonly k: TitanSkill; private readonly cam: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = [];
  /** Body: feet, and since when; until when it squats / holds the shield; the sword up since (0 = down). */
  private side: -1 | 0 | 1 = 0; private sideAt = -1e9; private duckTo = 0; private shieldTo = 0; private up = 0; private downAt = 0;
  private edges: { kind: 'dash' | 'jump' | 'slash'; at: number; dir: -1 | 1; ago: number; degrees: number }[] = [];
  private jumpedAt = -1e9; private blowAt = 0; private blows = 0; private swung = -90;
  private thoughts = new Map<number, Thought>();
  private want = 1; private idleAt = 0; private heldAt = 0; private slipAt = 0; private holding = false; private raceAt = 0;
  private lean = 0; private pose = { x: 0.72, y: -0.35, a: 82 };
  constructor(o: TitanBotOptions) { this.k = o.skill ?? KID; this.cam = o.camera ?? true; this.rnd = random(o.seed * 7919 + 29); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = 0; }

  /** Takes a TitanView; the union only keeps it an ActInput. Any other view: it stands still. */
  poll(now: number, view: TitanView | ActView): Intent[] {
    if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; if (this.k.only !== 'nothing' && 'storm' in view && view.state === 'play') this.think(this.t, view); this.out.push(this.sample(this.t)); }
    const ready = now - (this.cam ? LAG : 0) + 0.01; let n = 0; while (n < this.out.length && this.out[n].t <= ready) n++;
    return this.out.splice(0, n);
  }
  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private react() { return this.k.reaction * (0.8 + 0.4 * this.rnd()); }
  private edge(kind: 'dash' | 'jump' | 'slash', t: number, dir: -1 | 1 = 1, degrees = -90) { const ago = this.cam ? AGO[kind] : 0; this.edges.push({ kind, at: t + ago, dir, ago, degrees }); }

  // ───────────── moves of the body
  private step(t: number, dir: -1 | 1) {
    if (this.side === dir) return true;
    if (this.side !== 0) { if (t - this.sideAt > STEP) { this.side = 0; this.sideAt = t; } return false; }
    if (t - this.sideAt < BACK) return false;
    this.side = dir; this.sideAt = t; this.edge('dash', t, dir); return true;
  }
  private stand(t: number) { if (this.side !== 0 && t - this.sideAt > STEP) { this.side = 0; this.sideAt = t; } }
  private leap(t: number) { if (t - this.jumpedAt < 700) return; this.jumpedAt = t; this.duckTo = 0; this.edge('jump', t); }
  private strike(t: number, degrees: number) { if (t < this.blowAt || t < this.shieldTo) return false; this.lower(t); this.blowAt = t + 420; this.blows++; this.swung = degrees; this.edge('slash', t, 1, degrees); return true; }
  private lower(t: number) { if (this.up) { this.up = 0; this.downAt = t; } }
  /** Somewhere near a direction, never twice the same. */
  private angle(side: number) { const steep = this.rnd() < 0.15, a = steep ? 80 : 15 + 50 * this.rnd(); return side < 0 ? a - 180 : -a; }

  // ───────────── the head
  private think(t: number, v: TitanView) {
    const only = this.k.only, h = v.hero; if (h.act === 'fly' || h.act === 'over') { this.lower(t); this.stand(t); this.holding = false; return; }
    if (only === 'slash' && !v.storm.held && v.storm.sky < 1) this.strike(t, this.angle(this.blows % 2 ? 1 : -1));
    if (only === 'run') this.race(t, v); else this.balance(t, v);
    let soon = Infinity;
    for (const q of v.threats) { const s = this.answer(t, q, v); if (s < soon) soon = s; }
    if (this.thoughts.size > 60) for (const id of this.thoughts.keys()) { this.thoughts.delete(id); if (this.thoughts.size < 30) break; }
    if (only === 'shield' && !this.up && !(v.storm.held || v.storm.sky >= 1 && soon > 1500)) { this.shieldTo = t + 100; return; }
    this.fight(t, v, soon);
  }
  /** ms until it touches him. */
  private until(q: Threat, v: TitanView) {
    const x = v.hero.x; if (q.stage === 'after') return Infinity; const left = q.stage === 'warn' ? q.left : 0;
    return 1000 * (q.kind === 'crate' ? (Math.max(0, Math.abs(x - q.x) - 0.8) / (q.stage === 'warn' ? THREAT.crate.speed : Math.max(3, Math.abs(q.v)))) + left + (q.stage === 'warn' ? 0.4 : 0)
      : q.kind === 'wave' ? left - q.z / THREAT.wave.speed : q.kind === 'tail' ? left + Math.abs(x - q.x) * THREAT.tail.time / 2 / THREAT.tail.from : q.kind === 'flea' ? (q.stage === 'warn' ? left + THREAT.flea.flight : q.left) : left);
  }
  /** Decides once what to do about a thing, and does it in time. Returns the ms that are left. */
  private answer(t: number, q: Threat, v: TitanView): number {
    const k = this.k, h = v.hero; let m = this.thoughts.get(q.id);
    if (!m) {
      const r = this.rnd(), s = this.rnd(); let a: Answer = q.kind === 'wave' ? 'jump' : q.kind === 'tail' ? 'duck' : q.kind === 'crate' ? (s < k.cut ? 'cut' : 'jump') : q.kind === 'flea' ? (s < k.cut ? 'cut' : s < k.cut + 0.12 ? 'shield' : 'step') : q.kind === 'fall' ? (s < 0.92 ? 'cut' : 'step') : s < k.steal ? 'steal' : s < k.steal + k.shield ? 'shield' : 'step';
      if (r < k.forget) a = 'none'; else if (r < k.forget + k.wrong) a = ANY[Math.floor(this.rnd() * ANY.length)];
      if (k.only && q.kind !== 'fall') a = 'none';
      m = { seenAt: t + this.react(), off: this.gauss() * k.jitter, answer: a, done: false }; this.thoughts.set(q.id, m);
    }
    const ms = this.until(q, v); if (q.kind === 'fall') { if (q.angle > 0.25 + 0.0006 * this.k.reaction * (q.id % 3) && t > m.seenAt && (m.answer !== 'step' || q.mast === 'D')) this.strike(t, this.angle(this.blows % 2 ? 1 : -1)); else if (m.answer === 'step' && !m.done && q.angle > 0.4) m.done = this.step(t, h.x > 0 ? -1 : 1); return ms; }
    if (m.done || t < m.seenAt || m.answer === 'none' || !Number.isFinite(ms)) return m.answer === 'none' ? Infinity : ms;
    let a = m.answer;
    // Not on him: nothing to do. No empty sword, or the shield is broken: the usual way.
    if (q.kind === 'zap' && q.locked && Math.abs(q.x - h.x) > q.r + 0.5) return ms;
    if (a === 'steal' && (v.storm.held || this.up && t - this.up > 500)) a = 'step'; if (a === 'shield' && h.shield.energy < 0.35) a = 'step';
    if (ms + m.off > AHEAD[a] || ms < -60) return ms;
    if (a === 'step') { this.lower(t); m.done = this.step(t, this.way(v)); this.holding = false; }
    else if (a === 'jump') { m.done = true; this.leap(t); }
    else if (a === 'duck') { m.done = true; this.duckTo = t + 330 + 450; }
    else if (a === 'shield') { m.done = true; this.lower(t); this.shieldTo = t + 750; }
    else if (a === 'steal') { m.done = true; if (!this.up) { this.up = t; this.want = 3; } }
    else { const x = 'x' in q ? q.x : 0; m.done = this.strike(t, this.angle(this.rnd() < 0.75 ? x - h.x : h.x - x)); }
    return ms;
  }
  /** Free side of a pair; from the edge to the middle; up the slope. */
  private way(v: TitanView): -1 | 1 {
    const x = v.hero.x, zaps = v.threats.filter(q => q.kind === 'zap' && q.stage === 'warn'), other = zaps.find(q => 'x' in q && Math.abs(q.x - x) > 1.7 && Math.abs(q.x - x) < 4);
    if (other && 'x' in other) return other.x > x ? -1 : 1;
    if (Math.abs(x) > 2) return x > 0 ? -1 : 1; if (Math.abs(v.tilt) > 0.04) return v.tilt > 0 ? -1 : 1; return this.rnd() < 0.5 ? 1 : -1;
  }
  /** Against the slope, and away from the edge. */
  private balance(t: number, v: TitanView) {
    const h = v.hero, s = Math.sign(h.slip), sliding = Math.abs(h.slip) > 0.35, near = Math.abs(h.x) > PLATE.edge - EDGE.strip - 0.1;
    if (!sliding && !near) { this.slipAt = 0; this.holding = false; this.stand(t); return; }
    if (!this.slipAt) this.slipAt = t + this.react() * 1.3; if (t < this.slipAt) { if (!this.holding) this.stand(t); return; }
    const out = near ? Math.sign(h.x) : s, far = h.x * out;
    if (near || far > this.k.drift) this.holding = true; else if (far < this.k.drift - 2.4) this.holding = false;
    if (this.holding) this.step(t, -out as -1 | 1); else this.stand(t);
  }
  /** Runs from one side to the other without end. */
  private race(t: number, v: TitanView) { const x = v.hero.x; if (this.side && x * this.side > 3) this.raceAt = t; if (this.side && x * this.side > 3) this.stand(t); else if (!this.side && t > this.raceAt) this.step(t, x > 0 ? -1 : 1); }
  /** Lightning: takes it when nothing is near, as much as it dares, and sends it off. */
  private fight(t: number, v: TitanView, soon: number) {
    const k = this.k, s = v.storm, always = k.only === 'raise'; if (!v.masts.some(m => m.state === 'awake' || m.state === 'stunned')) { this.lower(t); return; }
    if (this.up) {
      if (s.held >= this.want && t - this.up > 300 || !always && soon < 620 && this.want < 3.5 && t - this.up > 250 && !this.stealing(v) && this.rnd() < k.heed * 0.4 || t - this.up > 3500) { this.lower(t); this.heldAt = t; }
      return;
    }
    if (s.held) {
      if (!this.heldAt) this.heldAt = t; if (t < this.shieldTo || t < this.duckTo || t - this.downAt < 200) return;
      const loading = v.masts.find(m => m.load > 0.12 && m.load < 0.8);
      if (loading && t - this.heldAt > this.k.reaction * 0.6 || t - this.heldAt > k.patience) {
        const to = loading ?? v.masts.find(m => m.id === s.aim)!, side = Math.abs(MASTS[to.id].x) < 1 ? (this.rnd() < 0.5 ? 1 : -1) : MASTS[to.id].x; this.strike(t, this.angle(this.rnd() < k.stray ? -side : side));
      }
      return;
    }
    this.heldAt = 0;
    if (s.sky < 1) { this.idleAt = 0; return; }
    if (!this.idleAt) { this.idleAt = t + k.idle * (0.5 + this.rnd()); this.want = always ? 3 : this.rnd() > k.greed[0] ? 1 : this.rnd() > k.greed[1] ? 2 : 3; }
    if (t < this.idleAt || !always && (soon < 750 || t < this.shieldTo || t < this.duckTo)) return;
    this.up = t; this.idleAt = 0;
  }
  private stealing(v: TitanView) { return v.threats.some(q => q.kind === 'zap' && q.stage === 'warn' && this.thoughts.get(q.id)?.answer === 'steal' && this.thoughts.get(q.id)!.done); }

  // ───────────── what the camera would say
  private sample(t: number): Intent {
    const i: Intent = { t, lean: this.lean, move: 0, duck: t < this.duckTo, shield: t < this.shieldTo && !this.up, raise: this.up > 0 && t - this.up > (this.cam ? 60 : 0), dash: null, jump: null, slash: null, sword: null, trouble: null };
    let swing = 0;
    for (let n = 0; n < this.edges.length; n++) {
      const e = this.edges[n]; if (e.kind === 'slash') swing = clamp(1 - (e.at - t) / 200); if (e.at > t) continue;
      this.edges.splice(n--, 1);
      if (e.kind === 'dash') i.dash = { dir: e.dir, ago: e.ago }; else if (e.kind === 'jump') i.jump = { ago: e.ago }; else i.slash = { degrees: e.degrees, power: 0.5 + 0.4 * this.rnd(), ago: e.ago };
    }
    if (!this.edges.some(e => e.kind === 'dash')) i.move = this.side;
    this.lean += (this.side * 0.8 - this.lean) * 0.35;
    i.sword = this.sword(t, i, swing); return i;
  }
  /** The blade passes from the side where the blow begins to the side where it ends. */
  private sword(t: number, i: Intent, swing: number): SwordSample {
    const p = this.pose, to = Math.cos(this.swung * Math.PI / 180), g = i.shield ? { x: 0.15, y: -0.05, a: 130 } : i.raise ? { x: 0.25, y: 1.15, a: 96 } : swing > 0 ? { x: 0.35 + 0.5 * to * (swing - 0.5), y: 0.35 - 0.4 * swing, a: 90 - (to >= 0 ? 1 : -1) * 75 * (2 * swing - 1) } : { x: 0.72, y: -0.35, a: 82 }, f = swing > 0 ? 0.75 : 0.4;
    p.x += (g.x - p.x) * f; p.y += (g.y - p.y) * f; p.a += (g.a - p.a) * f;
    const x = p.x + this.lean * 0.6, y = p.y - (i.duck ? 0.5 : 0) + 0.012 * Math.sin(t / 230), a = p.a + 1.2 * Math.sin(t / 170), r = a * Math.PI / 180;
    return { t, angle: a, hilt: { x, y }, tip: { x: x + 1.6 * Math.cos(r), y: y + 1.6 * Math.sin(r) }, ok: true, cut: null, trouble: null };
  }
}
