/**
 * Plays like a person: sees a thing after a while, turns the sword at the speed of an arm, misses a little and corrects it, forgets the shield now and then. Knows only the view and answers only with Intents. Seeded.
 * Keys: a mouse for the sword, or (`mouse: false`) nothing but keys. Body: a sword seen late by a camera, with jitter; a slash carries the sword away and is told late.
 */
import { clamp, random, towards } from '../comun/util.ts';
import { FLY } from './tuning.ts';
import { angleTo, turn } from './sim/light.ts';
import type { ActInput } from '../act/types.ts';
import type { EclipseView, Intent } from './types.ts';

type Range = readonly [number, number];
export interface EclipseSkill {
  /** ms: until he understands something new; between two slashes. */ see: Range; every: Range;
  /** Degrees per second the sword turns; degrees he is off at first (he corrects half of it in `mend` ms). */ speed: number; aim: number; mend: number;
  /** Share of the things overlooked for a second and a half. */ forget: number;
  /** Always the same, without a look. */ only?: 'nothing' | 'wave';
}
export const GOOD: EclipseSkill = { see: [200, 380], every: [360, 500], speed: 330, aim: 5, mend: 260, forget: 0.03 };
export const KID: EclipseSkill = { see: [380, 760], every: [520, 820], speed: 200, aim: 11, mend: 420, forget: 0.1 };
export const SLOW: EclipseSkill = { see: [600, 1100], every: [800, 1250], speed: 130, aim: 16, mend: 600, forget: 0.16 };

const LAG = 95;
interface Goal { key: string; x: number; y: number }

export class EclipseBot implements ActInput {
  readonly kind = 'bot';
  readonly count = { slash: 0, shield: 0, steer: 0 };
  private readonly k: EclipseSkill; private readonly body: boolean; private readonly mouse: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private known = new Map<string, number>(); private goal: Goal | null = null; private near = ''; private hand = 90; private err = 0; private late: number[] = []; private slashAt = 0; private swing = { at: -1e9, dir: 1, told: true }; private place = 0; private to = 0; private strollAt = 0; private was = '';
  constructor(o: { seed: number; skill?: EclipseSkill; body?: boolean; mouse?: boolean }) { this.k = o.skill ?? KID; this.body = !!o.body; this.mouse = o.mouse ?? true; this.rnd = random(o.seed * 7919 + 61); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = this.late.length = 0; this.known.clear(); this.goal = null; this.near = this.was = ''; this.hand = 90; this.err = this.slashAt = this.place = this.to = this.strollAt = 0; this.swing = { at: -1e9, dir: 1, told: true }; }
  poll(now: number, view: unknown): Intent[] {
    const v = view as EclipseView, frame = this.body ? 1000 / 30 : 1000 / 60; if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - frame;
    while (this.t + frame <= now + 0.01) { this.t += frame; this.out.push(this.sample(this.t, v, frame / 1000)); }
    const o = this.out; this.out = []; return o;
  }
  private in([a, b]: Range) { return a + (b - a) * this.rnd(); }
  /** Has he understood it by now? */
  private knows(key: string, t: number) { let at = this.known.get(key); if (at === undefined) { at = t + this.in(this.k.see) + (this.rnd() < this.k.forget ? 1500 : 0); if (this.known.size > 200) this.known.clear(); this.known.set(key, at); } return t >= at; }

  /** Where he wants the light: the same order a person would find by looking at the picture. */
  private want(v: EclipseView): Goal | null {
    const s = { x: v.hero.x, y: v.hero.y + FLY.hand }, near = <T extends { x: number; y: number }>(all: T[]) => { let best: T | null = null, least = Infinity; for (const p of all) { const d = Math.abs(turn(this.hand, angleTo(s.x, s.y, p.x, p.y))); if (d < least) { least = d; best = p; } } return best; };
    if (v.scene || v.rest != null) return null;
    const bat = near(v.shades.filter(q => q.state === 'flying' && q.near > 0.12)); if (bat) return { key: 'bats' + Math.round(bat.since), x: bat.x, y: bat.y };
    if (v.clash || v.dragon.mood === 'inhale') return { key: 'fire' + v.stats.clashes, x: v.dragon.x, y: v.dragon.y - 0.5 * (v.dragon.size ?? 1) };
    if (v.dragon.mood === 'hide') { const m = v.mirrors.find(q => q.first); return m ? { key: 'dish' + m.id + v.stats.mirrors, x: m.x, y: m.y } : null; }
    // In the dark he sees him only by his eyes or in his own light; otherwise he looks on where he was.
    const dark = v.dragon.mood === 'dark'; if (dark && (v.dragon.eyes ?? 0) < 0.3 && !v.patches.some(q => q.glow > 0.2)) return this.goal;
    const p = near(v.patches.filter(q => q.open && q.lit < 1 && !q.covered)); return p ? { key: dark ? 'eyes' + Math.round(v.dragon.since * 10) : p.name, x: p.x, y: p.y } : null;
  }
  private sample(t: number, v: EclipseView, dt: number): Intent {
    const k = this.k, h = v.hero, i: Intent = { t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null };
    if (v.state !== 'play' || k.only === 'nothing') { if (this.body) i.sword = this.shown(t, -75); return i; }
    if (k.only === 'wave') { if (t > this.slashAt) { this.slashAt = t + 320; i.slash = { degrees: this.rnd() * 360, power: 0.8, ago: this.body ? 140 : 0 }; } if (this.mouse || this.body) i.sword = this.shown(t, 90 + 85 * Math.sin(t / 190)); i.move = Math.sin(t / 900) > 0 ? 1 : -1; i.lean = Math.sin(t / 900) * 0.6; return i; }

    // ── the sword
    const g = this.want(v); if (g && this.knows(g.key, t)) { if (this.near !== g.key) { this.near = g.key; this.err = (this.rnd() + this.rnd() - 1) * 2 * k.aim; } this.goal = g; } else if (!g) this.goal = null;
    this.err *= 0.5 ** (dt * 1000 / k.mend); if (this.goal) { const d = turn(this.hand, angleTo(h.x, h.y + FLY.hand, this.goal.x, this.goal.y) + this.err), most = k.speed * dt; this.hand += clamp(d * dt * 11, -most, most); } else if (this.body && v.rest != null) this.hand += clamp(turn(this.hand, -60) * dt * 3, -k.speed * dt, k.speed * dt);
    this.late.push(this.hand); const n = this.body ? Math.max(1, Math.round(LAG / 1000 / dt)) : 1; if (this.late.length > n) this.late.shift(); let shown = this.late[0];

    // ── slashes: against the fire, on a dish that looks away
    const fire = !!v.clash && this.near.startsWith('fire') && !v.shades.some(q => q.state === 'flying'), dish = v.hint === 'slash' && v.dragon.mood === 'hide' && this.knows('turn' + v.mirrors.filter(m => m.glow > 0.5).map(m => m.id).join() + v.stats.mirrors, t);
    if ((fire || dish) && t > this.slashAt && this.swing.told) { this.slashAt = t + this.in(k.every); this.swing = { at: t, dir: this.rnd() < 0.5 ? -1 : 1, told: false }; this.count.slash++; }
    const s = (t - this.swing.at) / (this.body ? 260 : 110); if (s < 1 && this.body) shown += this.swing.dir * 85 * Math.sin(s * Math.PI);
    if (!this.swing.told && t - this.swing.at >= (this.body ? 170 : 0)) { this.swing.told = true; i.slash = { degrees: this.hand + this.swing.dir * 90, power: 0.7, ago: this.body ? t - this.swing.at : 0 }; }
    if (this.mouse || this.body) i.sword = this.shown(t, shown + (this.body ? (this.rnd() + this.rnd() - 1) * 5 : 0));

    // ── shield, sword up
    if (v.hint === 'shield' && this.knows('rain' + v.act + v.stats.retries, t)) { i.shield = true; if (this.was !== 'shield') this.count.shield++; } if (v.hint === 'raise' && this.knows('raise', t)) i.raise = true; this.was = v.hint ?? '';

    // ── the place: round the wing; otherwise a stroll now and then
    const wing = (v.hint === 'left' || v.hint === 'right') && this.knows('wing' + Math.round(v.dragon.since * 10), t); if (wing) { this.to = clamp(h.x + (v.hint === 'left' ? -5 : 5), -9.5, 9.5); this.strollAt = t + 2500; }
    else if (t > this.strollAt) { this.strollAt = t + 2200 + 2600 * this.rnd(); this.to = (this.rnd() * 2 - 1) * 4.5; this.count.steer++; }
    if (this.body) { this.place = towards(this.place, this.to, 7 * dt); i.lean = clamp(this.place / FLY.span, -1, 1); } else { const d = this.to - h.x - h.vx * 0.1; i.move = Math.abs(d) < 0.6 ? 0 : d > 0 ? 1 : -1; i.lean = i.move * 0.8; }
    return i;
  }
  private shown(t: number, angle: number) { const a = angle * Math.PI / 180, hilt = { x: 0.3, y: -0.3 }; return { t, angle: turn(0, angle), hilt, tip: { x: hilt.x + 1.6 * Math.cos(a), y: hilt.y + 1.6 * Math.sin(a) }, ok: true, cut: null, trouble: null }; }
}
