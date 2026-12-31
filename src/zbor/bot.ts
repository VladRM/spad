/**
 * Flies like a person: sees a thing after a while, decides now and then, steers with an error, overlooks some. Knows only the view and answers only with Intents. Seeded.
 * Keys: a direction held or not. Body: a place he has to walk to, read late by the camera; squats and jumps take their time.
 */
import { clamp, random, towards } from '../comun/util.ts';
import { tempo } from './tuning.ts';
import { clear } from './sim/tower.ts';
import type { ActInput } from '../act/types.ts';
import type { FlightView, Intent } from './types.ts';

type Range = readonly [number, number];
export interface FlightSkill {
  /** ms: until he knows what a new thing asks for; from a decision to the hand; between two decisions; between two slashes. */ see: Range; react: Range; think: number; every: Range;
  /** Units he misses the place by; share of the things overlooked; of the cuts turned across the chain; how much he wants the lights (0..1). */ aim: number; forget: number; angle: number; greed: number;
  /** Body: units/s he walks across the tube; ms a squat or a jump takes to begin. */ walk: number; legs: number;
  /** Always the same, without a look. */ only?: 'nothing' | 'slash' | 'weave' | 'dodge';
}
export const GOOD: FlightSkill = { see: [220, 420], react: [120, 200], think: 90, every: [370, 500], aim: 0.35, forget: 0.03, angle: 0.75, greed: 1, walk: 11, legs: 180 };
export const KID: FlightSkill = { see: [400, 800], react: [190, 340], think: 150, every: [430, 800], aim: 0.8, forget: 0.08, angle: 0.35, greed: 0.8, walk: 8.5, legs: 260 };
export const SLOW: FlightSkill = { see: [600, 1150], react: [280, 480], think: 220, every: [650, 1200], aim: 1.1, forget: 0.13, angle: 0.25, greed: 0.45, walk: 7, legs: 340 };

const HALF = 9.4, LAG = 125, RAD = Math.PI / 180;
type Height = 0 | -1 | 1;
interface Plan { at: number; x: number; h: Height }
/** Something that hurts at x, y after `left` seconds; `to` = until when. */
interface Danger { left: number; to: number; hit: (x: number, y: number) => boolean; low: boolean }

export class FlightBot implements ActInput {
  readonly kind = 'bot';
  readonly count = { jump: 0, duck: 0, slash: 0 };
  private readonly k: FlightSkill; private readonly body: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private plans: Plan[] = []; private plan: Plan = { at: 0, x: 0, h: 0 }; private thinkAt = 0; private known = new Map<string, number>();
  private slashAt = 0; private seen = { key: '', at: 0 }; private raiseTo = 0; private raiseAt = NaN; private place = 0; private lag: number[] = []; private duckTo = 0; private duckFrom = 0; private jumpAt = NaN; private lastJump = 0; private turn = 0; private legs = 0; private off = 0;
  constructor(o: { seed: number; skill?: FlightSkill; body?: boolean }) { this.k = o.skill ?? KID; this.body = !!o.body; this.rnd = random(o.seed * 7919 + 43); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = this.plans.length = this.lag.length = 0; this.known.clear(); this.plan = { at: 0, x: 0, h: 0 }; this.thinkAt = this.slashAt = this.raiseTo = this.duckTo = this.duckFrom = this.place = 0; this.raiseAt = this.jumpAt = NaN; }
  poll(now: number, view: unknown): Intent[] {
    const v = view as FlightView, frame = this.body ? 1000 / 30 : 1000 / 60;
    if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - frame;
    while (this.t + frame <= now + 0.01) { this.t += frame; this.out.push(this.sample(this.t, v, frame / 1000)); }
    const o = this.out; this.out = []; return o;
  }
  private in([a, b]: Range) { return a + (b - a) * this.rnd(); }

  /** Has he understood it by now? Some things he never sees. */
  private knows(key: string, t: number) { let at = this.known.get(key); if (at === undefined) { at = this.rnd() < this.k.forget ? Infinity : t + this.in(this.k.see); if (this.known.size > 300) this.known.clear(); this.known.set(key, at); } return t >= at; }
  private dangers(t: number, v: FlightView): Danger[] {
    const f = v.flyer, far = this.body ? 2.9 : 2, out: Danger[] = [], T = tempo(this.body), m = 0.45 + (this.body ? 0.25 : 0.1);
    for (const b of v.blocks) {
      const left = (b.z - b.hz - f.z) / f.speed, to = (b.z + b.hz - f.z) / f.speed; if (to < 0 || left > far || b.broken) continue;
      if (b.kind === 'floor') { if (left < T.TOWER.lead + 0.35 && this.knows('b' + b.id, t)) out.push({ left, to, low: false, hit: (x, y) => Math.hypot(x - b.x, y - b.y) > b.hx - 0.8 }); continue; }
      if (b.kind === 'arm' || b.kind === 'gear' || b.kind === 'tail') { if (this.knows('b' + b.id, t)) { const mid = (left + to) / 2, turn = b.turn! + b.spin! * mid; out.push({ left, to, low: false, hit: (x, y) => clear(b, x, y, turn) < 0.45 }); } continue; }
      if (!this.knows('b' + b.id, t)) continue;
      out.push(b.kind === 'arch' ? { left, to, low: false, hit: (x, y) => Math.abs(x - b.x) > b.hx - 0.55 - m || Math.abs(y - b.y) > b.hy - 0.6 } : { left, to, low: b.y + b.hy < 3 && b.kind !== 'rubble', hit: (x, y) => Math.abs(x - b.x) < b.hx + 0.55 + m && Math.abs(y - b.y) < b.hy + 0.6 });
    }
    const j = v.beam; if (j && this.knows('beam' + Math.round(j.degrees) + v.stats.chains + (j.live ? '' : ''), t)) { const r = j.degrees * RAD, left = (1 - j.k) * T.BEAM.warn; out.push({ left, to: left + T.BEAM.live, low: j.degrees === 0 && j.y < 0.4, hit: (x, y) => Math.abs((x - j.x) * Math.sin(r) + (y - j.y) * Math.cos(r)) < j.half + 0.9 }); }
    for (const b of v.balls) { const left = (b.z - f.z) / 19; if (!b.back && left > 0 && left < 0.8 && this.knows('dodge' + b.id, t)) out.push({ left, to: left + 0.1, low: false, hit: (x, y) => Math.hypot(x - b.x, y - b.y) < 1.6 }); }
    return out.sort((a, b) => a.left - b.left);
  }
  private decide(t: number, v: FlightView): Plan {
    const f = v.flyer, k = this.k, all = this.dangers(t, v), fast = this.body ? k.walk : 11.5, late = this.body ? 0.25 : 0.08; let best = Infinity, plan: Plan = { at: 0, x: f.x, h: 0 };
    const wants = this.knows('want' + Math.floor(t / 4000), t) ? k.greed : k.greed * 0.4, over = all.find(d => d.low && d.left < (this.body ? 0.85 : 0.5) && d.to > 0);
    for (let x = -8; x <= 8; x += 1) for (const h of [0, -1, 1] as const) {
      if (h === 1 && (!over || t - this.lastJump < 1500)) continue; const y = h === 1 ? 3.7 : h ? -3.7 : 0; let c = Math.abs(x - f.x) * 0.16 + (h === 1 ? 2 + this.legs : h ? 1.2 + this.legs * 0.6 : 0) + Math.abs(x) * 0.03; if (h === -1 && v.stretch === 'dive') c -= 4;
      const at = (s: number) => towards(f.x, x, fast * Math.max(0, s - late));
      // A height takes a moment to be reached, and to be left again.
      const high = (s: number, d: Danger) => (h === 1 ? (d === over ? y : 0) : s < 0.3 ? f.y : y);
      for (const d of all) for (const s of [Math.max(0, d.left), (Math.max(0, d.left) + d.to) / 2, d.to]) if (d.hit(at(s), high(s, d))) { c += 60 / (0.4 + Math.max(0, d.left)); break; }
      for (const s of v.sparks) { const l = (s.z - f.z) / f.speed; if (!s.got && l > 0.1 && l < 1.5 && Math.abs(at(l) - s.x) < 1.4 && Math.abs(y - s.y) < 1.7) c -= 0.9 * wants; }
      for (const g of v.cages) { const l = (g.z - f.z) / f.speed; if (g.state === 'shut' && l > 0.3 && l < 1.8 && Math.abs(at(l) - g.x) < 3.5) c -= 2.5 * wants; }
      if (c < best) { best = c; plan = { at: 0, x, h }; }
    }
    return plan;
  }
  private sample(t: number, v: FlightView, dt: number): Intent {
    const k = this.k, f = v.flyer, i: Intent = { t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null }; if (v.state !== 'play') { this.plans.length = 0; return i; }
    this.legs = Math.max(0, this.legs - dt * 0.12);
    if (k.only) { if (k.only === 'slash') this.swing(t, i, v); if (k.only === 'weave') i.move = Math.sin(t / 700) > 0 ? 1 : -1; if (k.only !== 'dodge') { i.lean = i.move; return i; } }
    if (t >= this.thinkAt) { this.thinkAt = t + k.think * (0.7 + 0.6 * this.rnd()); const p = this.decide(t, v), last = this.plans[this.plans.length - 1] ?? this.plan; if (p.x !== last.x || p.h !== last.h) { if (Math.abs(p.x - last.x) > 1.5) this.off = (this.rnd() + this.rnd() - 1) * 1.6 * k.aim; p.at = t + this.in(k.react); this.plans.push(p); } }
    while (this.plans.length && this.plans[0].at <= t) { this.plan = this.plans.shift()!; if (this.plan.h === 1 && t - this.lastJump > 1200) { this.lastJump = t; this.jumpAt = t + (this.body ? k.legs + 280 : 20); this.count.jump++; this.legs += 0.5; } if (this.plan.h === -1 && t > this.duckTo) { this.duckFrom = t + (this.body ? k.legs + 170 : 0); this.count.duck++; this.legs += 0.35; } }
    if (this.plan.h === -1) this.duckTo = Math.max(this.duckTo, t + (this.body ? 300 : 80), this.duckFrom + (this.body ? 350 : 120)); i.duck = t >= this.duckFrom && t < this.duckTo;
    if (t >= this.jumpAt) { this.jumpAt = NaN; i.jump = { ago: this.body ? 210 : 0 }; }
    const to = clamp(this.plan.x + this.off, -8.4, 8.4);
    if (this.body) { this.place = towards(this.place, to, k.walk * dt); this.lag.push(this.place); const n = Math.round(LAG / 1000 / dt); if (this.lag.length > n) this.lag.shift(); i.lean = clamp(-this.lag[0] / HALF, -1, 1); }
    else { const d = to - f.x - f.vx * 0.12; i.move = Math.abs(d) < 0.55 ? 0 : d > 0 ? -1 : 1; i.lean = i.move * 0.8; }
    if (k.only) return i;
    // The sword up: with a full sword when the dragon is there, or at the end.
    const end = v.chapter === 2 && v.progress >= 1 && !v.scene, full = v.light >= 1 && f.ray <= 0 && !v.scene && (v.chapter > 0 || v.progress > 0.5) && !v.beam;
    if (!end && !full) this.raiseAt = NaN; else if (Number.isNaN(this.raiseAt)) this.raiseAt = t + this.in(k.see) + 300;
    if (t >= this.raiseAt && t > this.raiseTo + 900) this.raiseTo = t + 600; i.raise = t < this.raiseTo; if (!i.raise) this.swing(t, i, v);
    return i;
  }
  private swing(t: number, i: Intent, v: FlightView) {
    const a = v.aim, k = this.k; if (k.only) { if (t > this.slashAt) { this.slashAt = t + 300; i.slash = { degrees: -90, power: 0.6, ago: 0 }; } return; }
    const key = a ? a.kind + (a.kind === 'cage' ? Math.round(a.z) : a.kind === 'chain' ? v.stats.chains : '') : ''; if (key !== this.seen.key) this.seen = { key, at: !a ? Infinity : this.knows('s' + key + Math.floor(t / 2500), t) ? t + this.in(k.react) : t + this.in(k.see) + (this.body ? 250 : 0) };
    if (!a || t < this.seen.at || t < this.slashAt || (a.kind === 'dragon' && v.chapter === 1 && this.rnd() > 0.012) || (a.kind === 'ball' && a.z - v.flyer.z > 27)) return;
    const chain = a.kind === 'chain' ? v.chains.find(c => c.hot > 0) : null, across = chain && this.rnd() < k.angle && this.body; this.count.slash++;
    this.slashAt = t + this.in(k.every) * (this.body ? 1.25 : 1); i.slash = { degrees: across ? -((((chain.degrees + 90) % 180) + 180) % 180) + 180 * Math.round(this.rnd()) + (this.rnd() - 0.5) * 30 : [-150, -30, -90][this.turn++ % 3], power: 0.7, ago: this.body ? 140 : 0 };
    if (across) i.slash.degrees = chain.degrees + 90 + (this.rnd() - 0.5) * 30;
  }
}
