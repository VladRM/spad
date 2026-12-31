/** Plays the fight with the dragon like a person in front of a camera: sees late, moves a real body (a step must be taken back before the next one), forgets, gets greedy. Seeded. */
import { HERO } from '../frame.ts';
import type { ActInput, AttackId, Hazard, Intent, SolarView, SwordSample } from '../types.ts';
import { ATTACK } from './tuning.ts';
import { clamp, random } from '../../comun/util.ts';

export interface ActSkill {
  /** Mean reaction, ms; typical error of the moment of a move, ms. */
  reaction: number; jitter: number;
  /** Shares of attacks not answered / answered with another move. */
  forget: number; wrong: number;
  /** ms between two blows. */
  every: number;
  /** Shares: runs to the flank in an opening instead of hitting the front; crosses the arms at the last moment. */
  flank: number; reflect: number;
  /** Share of claws met with the sword. */
  parry: number;
  /** ms until it remembers that the epic blow is ready; share of the times it keeps it for an opening (at most 12 s). */
  epic: number; save: number;
  /** Knows nothing about flanks for so many seconds of the fight: evades and strikes what is before him. */
  learns?: number;
  /** ms from the wish to move until the body has really begun (only before a camera; with keys the finger is there at once). It does not know that it is slow for the first times. */
  body?: number;
  /** Has never seen this fight: an attack that is new is only understood by its word on the screen, and answered as soon as the word is read, not at the best moment. */
  reads?: boolean;
  /** What it may do at all (measuring tools). `random`: any move at any time; `spam`: steps, jumps and strikes without a look. */
  only?: 'nothing' | 'shield' | 'front' | 'random' | 'spam';
}
export const GOOD: ActSkill = { reaction: 280, jitter: 45, forget: 0.03, wrong: 0.02, every: 500, flank: 0.95, reflect: 0.6, parry: 0.6, epic: 900, save: 0.9 };
export const KID: ActSkill = { reaction: 400, jitter: 100, forget: 0.13, wrong: 0.06, every: 640, flank: 0.75, reflect: 0.3, parry: 0.25, epic: 3000, save: 0.5 };
export const CLUMSY: ActSkill = { reaction: 560, jitter: 170, forget: 0.28, wrong: 0.13, every: 850, flank: 0.5, reflect: 0.1, parry: 0.1, epic: 8000, save: 0.2 };
/** A child before the camera for the very first time: reads the word, then moves a whole body, which takes a while; seldom goes round, seldom remembers the epic blow. */
export const BEGINNER: ActSkill = { reaction: 850, jitter: 180, forget: 0.2, wrong: 0.1, every: 850, flank: 0.3, reflect: 0.05, parry: 0.05, epic: 6000, save: 0.2, body: 350, reads: true };
export const PASSIVE: ActSkill = { ...KID, only: 'nothing' };
/** People who play for the first time: evades well but stays in front of it; the same until he understands; swings and never moves; tries everything; hops about. */
export const EVADER: ActSkill = { ...GOOD, reaction: 330, jitter: 70, forget: 0.07, every: 520, flank: 0, reflect: 0.3, epic: 5000, save: 0.3 };
export const LEARNER: ActSkill = { ...EVADER, flank: 0.85, learns: 20 };
export const HACKER: ActSkill = { ...KID, every: 520, only: 'front' };
export const RANDOM: ActSkill = { ...KID, every: 700, only: 'random' };
export const SPAMMER: ActSkill = { ...GOOD, every: 420, only: 'spam' };
export interface ActBotOptions { seed: number; skill?: ActSkill; /** false = keys: no delay at all */ camera?: boolean }

const FRAME = 1000 / 30;
/** The camera sees a move this much after it began, and the sample arrives this much after the frame. */
const AGO = { dash: 90, jump: 110, slash: 120 }, LAG = 70;
/** A step must last / the feet must be back this long before the next one. */
const STEP = 330, BACK = 260;
type Answer = 'step' | 'jump' | 'duck' | 'shield' | 'parry' | 'none';
const USUAL: Record<AttackId, Answer> = { stab: 'step', charge: 'step', sweep: 'duck', wave: 'jump', scythe: 'jump', bolt: 'shield', breath: 'shield', rain: 'step', claw: 'duck' };

export class ActBot implements ActInput {
  readonly kind = 'bot';
  private readonly k: ActSkill; private readonly cam: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = [];
  /** Body: feet, and since when; until when it squats / holds the shield / the sword up. */
  private side: -1 | 0 | 1 = 0; private sideAt = -1e9; private duckTo = 0; private duckFrom = 0; private shieldTo = 0; private shieldFrom = 0; private raiseFrom = 0; private raiseTo = 0;
  private edges: { kind: 'dash' | 'jump' | 'slash'; at: number; dir: -1 | 1; ago: number }[] = [];
  private jumpedAt = -1e9; private blowAt = 0; private blows = 0;
  /** The attack it is thinking about. */
  private key = ''; private count = 0; private stage = ''; private seenAt = 0; private answer: Answer = 'none'; private off = 0; private late = false; private done = false;
  private rings = new Map<number, number>();
  /** Attacks met so far; when the word was seen; the jump for the first ring of this attack is already made. */
  private known = new Set<AttackId>(); private word = false; private hopped = false;
  private readonly body: number;
  /** The present opening: when it was understood, whether it runs to the flank. */
  private act = ''; private freeAt = 0; private brave = true; private way: -1 | 1 = 1; private epicAt = 0; private saving = false;
  private lean = 0; private pose = { x: 0.72, y: -0.35, a: 82 };
  constructor(o: ActBotOptions) { this.k = o.skill ?? KID; this.cam = o.camera ?? true; this.rnd = random(o.seed * 7919 + 13); this.body = this.cam ? this.k.body ?? 0 : 0; }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = 0; }

  poll(now: number, view: SolarView): Intent[] {
    if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) { this.t += FRAME; if (this.k.only !== 'nothing' && (view.state === 'fight')) this.think(this.t, view); this.out.push(this.sample(this.t)); }
    const ready = now - (this.cam ? LAG : 0) + 0.01; let n = 0; while (n < this.out.length && this.out[n].t <= ready) n++;
    return this.out.splice(0, n);
  }
  private gauss() { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.73; }
  private react() { return this.k.reaction * (0.8 + 0.4 * this.rnd()); }
  private edge(kind: 'dash' | 'jump' | 'slash', t: number, dir: -1 | 1 = 1) { const ago = this.cam ? AGO[kind] : 0; this.edges.push({ kind, at: t + this.body + ago, dir, ago }); }

  // ───────────── moves of the body
  private step(t: number, dir: -1 | 1) {
    if (this.side === dir) return true;
    if (this.side !== 0) { if (t - this.sideAt > STEP) { this.side = 0; this.sideAt = t; } return false; }
    if (t - this.sideAt < BACK) return false;
    this.side = dir; this.sideAt = t; this.edge('dash', t, dir); return true;
  }
  private stand(t: number) { if (this.side !== 0 && t - this.sideAt > STEP) { this.side = 0; this.sideAt = t; } }
  private leap(t: number) { if (t - this.jumpedAt < 700) return; this.jumpedAt = t; this.duckTo = 0; this.edge('jump', t); }
  private squat(t: number, ms: number) { if (t >= this.duckTo) this.duckFrom = t + this.body; this.duckTo = t + this.body + ms; }
  private cross(t: number, ms: number) { if (t >= this.shieldTo) this.shieldFrom = t + this.body; this.shieldTo = t + this.body + ms; }
  private strike(t: number) { if (t < this.blowAt || t < this.shieldTo || t < this.raiseTo) return; this.blowAt = t + this.k.every * (0.85 + 0.3 * this.rnd()); this.blows++; this.edge('slash', t); }

  // ───────────── the head
  private think(t: number, v: SolarView) {
    const only = this.k.only;
    if (only === 'shield') { this.shieldTo = t + 200; return; }
    this.epic(t, v);
    if (only === 'random' || only === 'spam') { if (v.boss.act !== 'final') this.wild(t, only === 'spam'); return; }
    this.defend(t, v);
    this.fight(t, v);
  }
  private wildAt = 0;
  private wild(t: number, spam: boolean) {
    if (t < this.raiseTo && t > this.raiseFrom) return;
    if (spam) { this.leap(t); if (this.side) this.stand(t); else this.step(t, this.way); this.strike(t); return; }
    if (this.side && t - this.sideAt > 700) this.stand(t);
    if (t < this.wildAt) return;
    this.wildAt = t + 350 + 700 * this.rnd(); const r = this.rnd();
    if (r < 0.45) this.strike(t); else if (r < 0.7) this.step(t, this.rnd() < 0.5 ? -1 : 1); else if (r < 0.82) this.leap(t); else if (r < 0.92) this.duckTo = t + 600; else this.shieldTo = t + 900;
  }
  private epic(t: number, v: SolarView) {
    if (v.boss.act === 'final') { if (this.act !== 'final') { this.act = 'final'; this.raiseFrom = t + this.react() * 2; this.raiseTo = this.raiseFrom + 650; } else if (t > this.raiseTo + 900) { this.raiseFrom = t; this.raiseTo = t + 650; } }
    else if (!v.hero.epic.ready) { this.epicAt = 0; return; }
    else if (!this.epicAt) { this.epicAt = t + this.k.epic * (0.6 + 0.8 * this.rnd()); this.saving = this.rnd() < this.k.save; }
    else if (t > this.epicAt && (!this.saving || v.boss.act === 'stuck' || v.boss.act === 'stunned' || t > this.epicAt + 12000) && t > this.freeAt && t > this.raiseTo + 1200 && !v.boss.attack && v.boss.act !== 'break' && !v.hazards.length) { this.raiseFrom = t; this.raiseTo = t + 620; }
    if (this.raiseFrom <= t && t < this.raiseTo && this.raiseTo - t <= FRAME * 1.01) this.edge('slash', t);
  }
  /** Answers what is coming. */
  private defend(t: number, v: SolarView) {
    const a = v.boss.attack, k = this.k;
    if (!a) { this.key = ''; this.stage = ''; }
    else {
      const key = `${a.id}${a.nth}`;
      if (key !== this.key || (a.stage === 'warn' && this.stage !== 'warn')) {
        this.key = key;
        if (a.nth === 1 || a.id !== 'bolt') {
          this.count++; this.seenAt = t + this.react(); this.off = this.gauss() * k.jitter; this.done = this.word = this.hopped = false; this.late = this.rnd() < k.reflect; if (k.reads && !this.known.has(a.id)) this.seenAt = Infinity; this.known.add(a.id);
          const r = this.rnd(); this.answer = r < k.forget ? 'none' : r < k.forget + k.wrong ? (['step', 'jump', 'duck', 'shield'] as const)[Math.floor(this.rnd() * 4)] : a.id === 'claw' && this.rnd() < k.parry ? 'parry' : a.id === 'breath' && this.rnd() < 0.15 ? 'step' : a.id === 'stab' && this.rnd() < 0.08 ? 'shield' : USUAL[a.id];
        }
      }
      this.stage = a.stage;
      // Reads the word and does it at once.
      if (this.seenAt === Infinity && a.nth === 1 && v.hint && v.hint !== 'epic' && v.hint !== 'finish') { this.word = true; this.seenAt = t + this.react(); }
      const now = this.word && t >= this.seenAt, left = now ? 0 : a.stage === 'warn' ? a.left * 1000 + this.off - this.body : -1;
      if (now && !this.done && this.answer === 'jump' && (a.id === 'wave' || a.id === 'scythe')) { this.done = this.hopped = true; for (const h of v.hazards) this.rings.set(h.id, NaN); this.leap(t); }
      // The jet turns: jump when it is about to pass.
      if (t >= this.seenAt && !this.done && a.id === 'scythe' && a.stage !== 'after' && this.answer === 'jump' && k.only !== 'front') {
        const pass = (1 - (a.side === 'R' ? 1 : -1) * this.rel(v) / ATTACK.scytheArc) / 2 * ATTACK.hit.scythe * 1000, ms = pass + (a.stage === 'warn' ? a.left * 1000 : -a.k * a.len * 1000) + this.off - this.body;
        if (ms < 330) { this.done = true; if (ms > -150) this.leap(t); }
      }
      if (t >= this.seenAt && !this.done && a.stage === 'warn' && k.only !== 'front') {
        const ans = this.answer;
        if (ans === 'step' && left < (a.id === 'charge' ? 520 : 430)) { this.way = this.better(v); this.done = this.step(t, this.way); }
        else if (ans === 'duck' && left < 330) { this.done = true; this.squat(t, 330 + ATTACK.hit.sweep * 1000 + 160); }
        else if (ans === 'jump' && a.id !== 'wave' && a.id !== 'scythe' && left < 250) { this.done = true; this.leap(t); }
        else if (ans === 'parry' && left < 210) { this.done = true; this.blowAt = 0; this.strike(t); }
        else if (ans === 'shield' && a.id === 'breath' && left < 400) { this.done = true; this.cross(t, left + ATTACK.hit.breath * 1000 + 250); }
        else if (ans === 'shield' && a.id !== 'bolt' && left < 400) { this.done = true; this.cross(t, 800); }
        else if (ans === 'shield' && a.id === 'bolt' && !this.late && left < 300) { this.done = true; this.cross(t, 2600); }
      }
    }
    for (const h of v.hazards) this.dodge(t, h, v);
  }
  private dodge(t: number, h: Hazard, v: SolarView) {
    if (this.k.only === 'front' || h.kind === 'blade' || h.kind === 'meteor' || (h.kind === 'bolt' && (h.mine || !this.late || this.answer !== 'shield'))) return;
    let off = this.rings.get(h.id); if (off === undefined) { off = this.answer === 'none' || this.hopped && h.kind !== 'bolt' ? NaN : this.gauss() * this.k.jitter - this.body; if (h.kind !== 'bolt') this.hopped = false; this.rings.set(h.id, off); if (this.rings.size > 40) this.rings.delete(this.rings.keys().next().value!); }
    if (Number.isNaN(off)) return;
    const far = Math.hypot(v.hero.x - h.x, v.hero.z - h.z), ms = 1000 * (h.kind === 'ring' ? (far - h.r) / ATTACK.ringSpeed : (far - 0.2) / 8.5) + off;
    if (h.kind === 'bolt') { if (ms < 260 && ms > -80 && t > this.shieldTo) { this.shieldFrom = t; this.shieldTo = t + 420; this.rings.set(h.id, NaN); } return; }
    if (ms > 330 || ms < -150) return;
    this.rings.set(h.id, NaN);
    if (this.answer === 'duck') this.squat(t, 500); else if (this.answer === 'shield') this.cross(t, 600); else this.leap(t);
  }
  private rel(v: SolarView) { const a = v.hero.theta - v.boss.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); }
  /** The way round that leads to a battery that still works; on the way already = go on. */
  private better(v: SolarView): -1 | 1 {
    const p = v.boss.parts, rel = this.rel(v);
    if (!this.k.flank || v.time < (this.k.learns ?? 0)) return this.rnd() < 0.5 ? 1 : -1;
    if (v.phase === 1) return p.batteryR > 0 ? 1 : -1;
    if (Math.abs(rel) > 0.35) return rel > 0 ? 1 : -1;
    return this.rnd() < 0.2 ? (this.way === 1 ? -1 : 1) : this.way;
  }
  /** Uses the openings. */
  private fight(t: number, v: SolarView) {
    const b = v.boss, a = b.attack, rel = this.rel(v), k = this.k;
    if (b.act !== this.act && b.act !== 'final') { this.act = b.act; this.freeAt = t + this.react() * 0.8; this.brave = this.rnd() < k.flank && v.time > (k.learns ?? 0); if (b.act !== 'attack') this.way = this.better(v); }
    if (k.only === 'front') { this.stand(t); if (Math.abs(rel) < 0.8) this.strike(t); return; }
    if (t < this.duckTo || t < this.shieldTo || (t > this.raiseFrom && t < this.raiseTo + 200)) { if (t > this.duckTo) this.stand(t); return; }
    const open = b.act === 'stuck' || b.act === 'open' || b.act === 'stunned', soon = a?.stage === 'warn' && a.left < 0.75 || a?.stage === 'hit' && a.id !== 'bolt' || v.hazards.some(h => h.kind === 'ring' && h.r < HERO.ring && h.r > 3);
    if (b.act === 'break' || b.act === 'final' || b.act === 'intro') { this.stand(t); return; }
    if (t < this.freeAt || soon) { if (!open && this.done === false) this.stand(t); return; }
    if (b.exposed) { if (Math.abs(rel) > 1.05 || b.exposed === 'core' || t - this.sideAt > 900) this.stand(t); this.strike(t); return; }
    if (open) { if (this.brave) this.step(t, this.way); else { this.stand(t); this.strike(t); } }
    // Between attacks: circles a little, sometimes a cheeky blow at the front.
    else if (b.act === 'idle' && this.brave) this.step(t, this.way); else this.stand(t);
  }

  // ───────────── what the camera would say
  private sample(t: number): Intent {
    const i: Intent = { t, lean: this.lean, move: 0, duck: t < this.duckTo && t >= this.duckFrom, shield: t < this.shieldTo && t >= this.shieldFrom, raise: t >= this.raiseFrom && t < this.raiseTo, dash: null, jump: null, slash: null, sword: null, trouble: null };
    let swing = 0;
    for (let n = 0; n < this.edges.length; n++) {
      const e = this.edges[n]; if (e.kind === 'slash') swing = clamp(1 - (e.at - t) / 200); if (e.at > t) continue;
      this.edges.splice(n--, 1);
      if (e.kind === 'dash') i.dash = { dir: e.dir, ago: e.ago }; else if (e.kind === 'jump') i.jump = { ago: e.ago }; else i.slash = { degrees: this.blows % 2 ? -140 : -40, power: 0.5 + 0.4 * this.rnd(), ago: e.ago };
    }
    if (!this.edges.some(e => e.kind === 'dash')) i.move = this.side;
    this.lean += (this.side * 0.8 - this.lean) * 0.35;
    i.sword = this.sword(t, i, swing); return i;
  }
  private sword(t: number, i: Intent, swing: number): SwordSample {
    const p = this.pose, back = this.blows % 2 ? 1 : -1, g = i.shield ? { x: 0.15, y: -0.05, a: 130 } : i.raise ? { x: 0.25, y: 1.15, a: 96 } : swing > 0 ? { x: 0.35 - 0.5 * back * (swing - 0.5), y: 0.15, a: 90 - 75 * back * (2 * swing - 1) } : { x: 0.72, y: -0.35, a: 82 }, f = swing > 0 ? 0.75 : 0.4;
    p.x += (g.x - p.x) * f; p.y += (g.y - p.y) * f; p.a += (g.a - p.a) * f;
    const x = p.x + this.lean * 0.6, y = p.y - (i.duck ? 0.5 : 0) + 0.012 * Math.sin(t / 230), a = p.a + 1.2 * Math.sin(t / 170), r = a * Math.PI / 180;
    return { t, angle: a, hilt: { x, y }, tip: { x: x + 1.6 * Math.cos(r), y: y + 1.6 * Math.sin(r) }, ok: true, cut: null, trouble: null };
  }
}
