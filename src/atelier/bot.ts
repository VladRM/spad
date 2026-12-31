/** Cuts like a person: sees a thing after a while, strikes along the line with an error, now and then does not wait when he should. Knows only the view and answers only with Intents. Seeded. */
import type { ActInput } from '../act/types.ts';
import { random } from '../comun/util.ts';
import { lineAngle } from './sim.ts';
import type { AtelierView, Intent } from './types.ts';

type Range = readonly [number, number];
export interface AtelierSkill {
  /** ms: until he knows what a new thing asks for; between two slashes. */ see: Range; every: Range;
  /** Degrees he misses a line by (about two thirds are nearer); share of the times he does not wait / overlooks a thing. */ aim: number; hasty: number; forget: number;
  /** Always the same, without a look. */ only?: 'nothing' | 'random';
}
export const GOOD: AtelierSkill = { see: [330, 520], every: [420, 620], aim: 6, hasty: 0, forget: 0.01 };
export const KID: AtelierSkill = { see: [600, 1100], every: [750, 1300], aim: 15, hasty: 0.25, forget: 0.08 };
export const SLOW: AtelierSkill = { see: [900, 1600], every: [1150, 1900], aim: 19, hasty: 0.4, forget: 0.14 };
export interface BotOptions { seed: number; skill?: AtelierSkill; body?: boolean }

export class AtelierBot implements ActInput {
  readonly kind = 'bot'; private readonly rnd: () => number; private readonly s: AtelierSkill; private readonly body: boolean;
  private next = 0; private readonly seen = new Map<number, number>(); private readonly skip = new Set<number>(); private hasty = false; private passing = false; private upAt = 0;
  constructor(o: BotOptions) { this.rnd = random(o.seed * 7 + 5); this.s = o.skill ?? GOOD; this.body = !!o.body; }
  async start() {}
  stop() {}
  private in([a, b]: Range) { return a + (b - a) * this.rnd(); }
  /** Bell shaped, scaled by the error of the skill. */
  private off() { return (this.rnd() + this.rnd() + this.rnd() - 1.5) * 2 * this.s.aim; }
  private knows(id: number, now: number) { let t = this.seen.get(id); if (t === undefined) { this.seen.set(id, t = now + this.in(this.s.see)); if (this.rnd() < this.s.forget) this.skip.add(id); } return now >= t; }
  poll(now: number, view: unknown): Intent[] {
    const v = view as AtelierView, out: Intent = { t: now, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null }; if (v.state !== 'play') { this.next = now + 400; return [out]; }
    if (this.s.only === 'nothing') return [out];
    const strike = (degrees: number) => { out.slash = { degrees, power: 0.7, ago: this.body ? 160 + 120 * this.rnd() : 40 }; this.next = now + this.in(this.s.every); };
    if (this.s.only === 'random') { if (now >= this.next) strike(this.rnd() * 360 - 180); out.raise = v.scene === 'spark'; return [out]; }
    if (v.scene === 'spark') { this.upAt ||= now + this.in(this.s.see) + 300; out.raise = now > this.upAt; }
    const p = v.passer; if (p && !this.passing) { this.passing = true; this.hasty = this.rnd() < this.s.hasty; } if (!p) this.passing = false;
    const wait = !!p && p.hit < 0 && !this.hasty && Math.abs(p.k - 0.5) < 0.24; let aim: number | null = null, thing: AtelierView['things'][number] | null = null;
    for (const x of v.things) if (x.state === 'fly' && this.knows(x.id, now) && !this.skip.has(x.id) && (!thing || x.left < thing.left)) thing = x;
    if (thing && thing.left < (this.body ? 0.8 : 0.5)) aim = thing.mark ?? -30 - 120 * this.rnd();
    else if (!wait) for (const b of v.blocks) { if (b.state !== 'float' || !this.knows(b.id, now)) continue; const l = b.lines.find((x) => !x.cut); if (l) { aim = lineAngle(b, l); break; } }
    if (aim !== null && now >= this.next) { let d = aim + this.off(); if (Math.sin(d * Math.PI / 180) > 0.2) d -= 180; strike(d); }       // people strike downwards
    return [out];
  }
}
