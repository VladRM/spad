/**
 * Draws like a person: looks for a moment, chooses a line, draws it with an error, not always in rhythm. Knows only the view and answers only with Intents. Seeded.
 * Keys and mouse: any angle at once. Body: a stroke takes its time and is read late (`ago`), its angle shakes.
 */
import { clamp, random } from '../comun/util.ts';
import { cast } from './sim/course.ts';
import { DROP, LINE } from './tuning.ts';
import { type CascadeView, type Intent } from './types.ts';
import type { ActInput } from '../comun/input/types.ts';

type Range = readonly [number, number];
export interface CascadeSkill {
  /** ms from the moment a line is wanted to the hand; least time between two strokes; until a danger is understood. */ react: Range; every: number; see: Range;
  /** degrees he misses by; share of the dangers he overlooks; how much he wants lights 0..1; share of strokes drawn already while he runs. */ aim: number; forget: number; greed: number; ahead: number;
  only?: 'nothing' | 'random';
}
export const GOOD: CascadeSkill = { react: [110, 220], every: 330, see: [200, 400], aim: 4, forget: 0.04, greed: 1, ahead: 0.75 };
export const KID: CascadeSkill = { react: [260, 560], every: 520, see: [400, 900], aim: 11, forget: 0.18, greed: 0.75, ahead: 0.3 };
export const SLOW: CascadeSkill = { react: [450, 950], every: 800, see: [600, 1200], aim: 14, forget: 0.28, greed: 0.5, ahead: 0.08 };
const ANGLES = [43, -43, 60, -60, 28, -28, 70, -70, 90, 0];

export class CascadeBot implements ActInput {
  readonly kind = 'bot'; strokes = 0; private readonly k: CascadeSkill; private readonly body: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private at = NaN; private lastAt = -1e9; private top = -1e9; private since = 0; private key = ''; private known = new Map<number, number>(); private late: { t: number; d: number }[] = [];
  constructor(o: { seed: number; skill?: CascadeSkill; body?: boolean }) { this.k = o.skill ?? KID; this.body = !!o.body; this.rnd = random(o.seed * 7919 + 43); }
  start() { return Promise.resolve(); }
  stop() { this.t = this.at = NaN; this.lastAt = -1e9; this.key = ''; this.out.length = this.late.length = 0; this.known.clear(); this.top = -1e9; }
  poll(now: number, view: unknown): Intent[] {
    const v = view as CascadeView, frame = this.body ? 1000 / 30 : 1000 / 60; if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - frame;
    while (this.t + frame <= now + 0.01) { this.t += frame; this.out.push(this.sample(this.t, v)); } const o = this.out; this.out = []; return o;
  }
  private in([a, b]: Range) { return a + (b - a) * this.rnd(); }
  private knows(id: number, t: number) { let at = this.known.get(id); if (at === undefined) { at = this.rnd() < this.k.forget ? Infinity : t + this.in(this.k.see); this.known.set(id, at); } return t >= at; }

  private sample(t: number, v: CascadeView): Intent {
    const i: Intent = { t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null }, k = this.k; if (v.state !== 'play') { this.at = NaN; this.key = ''; return i; }
    if (this.late.length && this.late[0].t <= t) { const s = this.late.shift()!; i.slash = { degrees: s.d, power: 0.7, ago: 230 }; return i; }
    if (k.only === 'nothing') return i;
    if (k.only === 'random') { if (t - this.lastAt > 420) { this.lastAt = t; this.strokes++; i.slash = { degrees: this.rnd() * 360 - 180, power: 0.7, ago: 0 }; } return i; }
    const want = this.wants(v); if (want !== this.key) { this.key = want; this.at = want ? t + this.in(k.react) : NaN; }
    if (Number.isNaN(this.at) || t < this.at || t - this.lastAt < (this.body ? Math.max(900, k.every * 1.6) : k.every)) return i;
    const d = v.part === 2 ? this.under(v) : this.climb(v, t); if (d === null) { this.at = t + 90; return i; }
    this.lastAt = t; this.at = t + 700; this.strokes++; const shown = d + (this.rnd() + this.rnd() - 1) * (k.aim + (this.body ? 6 : 0)); if (this.body) this.late.push({ t: t + 240, d: shown }); else i.slash = { degrees: this.rnd() < 0.5 ? shown : shown + 180, power: 0.7, ago: 0 }; return i;
  }
  /** What this moment asks for; a new word = a new decision. */
  private wants(v: CascadeView) {
    const h = v.hero, c = v.crab; if (v.scene > 0) return ''; if (v.part === 2) return c.act === 'climb' ? `c${c.round}` : c.act === 'air' && c.linked ? `a${c.linked}${c.round}` : c.act === 'slide' && c.linked < c.needs && c.k > 0.2 && !v.lines.some((l) => l.next) && this.k.ahead > 0.2 ? `s${c.linked}` : '';
    if (h.act === 'run') return h.line * 0.6180339 % 1 < this.k.ahead && !v.lines.some((l) => l.next) ? `r${h.line}` : ''; if (h.act === 'hang') return v.drops.some((d) => d.y > h.y + 1.5 && Math.abs(d.x - h.x) < 1.6) ? '' : `h${h.line}`; if (h.act === 'stand') return 'stand'; return h.act === 'air' || h.act === 'slip' ? 'air' : '';
  }
  private climb(v: CascadeView, t: number): number | null {
    const h = v.hero, on = h.act === 'run' ? v.lines.find((l) => l.id === h.line) : undefined, x = on ? on.x1 : h.x, y = on ? on.y1 + LINE.gap : h.y; let best = -1e9, pick: number | null = null;
    const drops = v.drops.filter((d) => d.y > y && d.state !== 'roll' && this.knows(d.id, t)), claw = v.claw && v.claw.state !== 'back' && this.knows(v.claw.id, t) ? v.claw : null;
    if (y > this.top + 0.5 || y < this.top - 25) { this.top = y; this.since = t; } const stuck = t - this.since > 5000; // nobody tries the same thing for ever
    for (const a of ANGLES) {
      const flat = a === 0, up = Math.abs(a) > 72, c = flat ? { len: 0, hit: null } : cast(x, y, a > 0 ? a : 180 + a, up ? LINE.jet : LINE.len, v.rocks), r = (a > 0 ? a : 180 + a) * Math.PI / 180, ex = x + Math.cos(r) * c.len, ey = y + Math.sin(r) * c.len; let s = (ey - y) * 0.7 - (c.hit === 'x' ? 0.8 : c.hit ? 3 : 0) - (up ? 0.9 : 0) - (flat ? 2 : 0) - Math.max(0, Math.abs(ex) - 3.2) * 0.35;
      if (!flat) { for (const q of v.sparks) if (!q.got && q.y > y - 0.5 && q.y < ey + 2.4 && near(q.x, q.y - 0.8, x, y, ex, ey) < 1.1) s += 0.75 * this.k.greed; for (const w of v.wheels) if (!w.lit && w.y > y && w.y < ey + 7) { const d = Math.hypot(w.x - ex, w.y - 0.8 - ey); s += (near(w.x, w.y - 0.8, x, y, ex, ey) < 1.7 ? 4 : Math.max(0, 2.4 - d * 0.35)) * this.k.greed; } }
      for (const d of drops) { const wide = (d.kind === 'log' ? DROP.log : DROP.pot) + 0.5, there = Math.abs(d.x - ex) < wide, passes = d.x > Math.min(x, ex) - wide && d.x < Math.max(x, ex) + wide; s -= flat ? (there ? -3.4 : 1) : there ? 3.5 : passes ? 0.6 : 0; }
      if (claw) s -= ex * claw.side > -0.4 && Math.abs(ey + 0.8 - claw.y) < 2.4 ? 3 : 0; if (v.crab.act === 'chase' && y - v.crab.y < 3) s += (ey - y) * 0.6;
      if (stuck) s += 6 * this.rnd();
      if (s > best) { best = s; pick = a; }
    }
    return pick;
  }
  private under(v: CascadeView): number {
    const c = v.crab, x = c.act === 'slide' ? v.lines.find((l) => l.id === c.line)?.x1 ?? c.x : c.x, near = x > 0 ? 1 : -1;
    // one ramp: straight to the nearer cliff; then always away from the one he has just met
    return c.linked || c.act === 'slide' ? near * 32 : -near * 32;
  }
}
function near(px: number, py: number, ax: number, ay: number, bx: number, by: number) { const dx = bx - ax, dy = by - ay, q = clamp(((px - ax) * dx + (py - ay) * dy) / Math.max(1e-6, dx * dx + dy * dy)); return Math.hypot(px - ax - dx * q, py - ay - dy * q); }
