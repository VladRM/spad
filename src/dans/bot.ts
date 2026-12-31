/**
 * Dances like a person: watches the beetle and the lamps, forgets now and then, is early or late, fidgets when he should stand still. Knows only the view and answers only with Intents. Seeded.
 * Keys: a press. Body: he walks to the side and back, squats and jumps take their time, the camera tells it all late and with noise.
 */
import { clamp, random, towards } from '../comun/util.ts';
import { MOVES, type ActInput, type DanceView, type Intent, type Move, type Note } from './types.ts';

export interface DanceSkill {
  /** s: spread of his timing round the beat; always so much late */ spread: number; late: number;
  /** Share of moves he gets wrong or leaves out; of those whose lamp is dark; of extra moves. */ slip: number; dark: number; extra: number;
  /** How often he moves in STAI; how many different moves he invents (1..4) and how often he repeats an old idea. */ fidget: number; ideas: number; old: number;
  /** Dances along while the beetle shows. */ along: number;
  /** Always the same, without a look. */ only?: 'nothing' | 'slash' | 'random' | 'all';
}
export const GOOD: DanceSkill = { spread: 0.05, late: 0.01, slip: 0.02, dark: 0.04, extra: 0, fidget: 0.02, ideas: 4, old: 0.15, along: 0.15 };
export const KID: DanceSkill = { spread: 0.13, late: 0.05, slip: 0.13, dark: 0.3, extra: 0.06, fidget: 0.3, ideas: 3, old: 0.4, along: 0.4 };
export const SLOW: DanceSkill = { spread: 0.17, late: 0.11, slip: 0.2, dark: 0.45, extra: 0.1, fidget: 0.45, ideas: 2, old: 0.5, along: 0.1 };

interface Plan { at: number; move: Move }
export class DanceBot implements ActInput {
  readonly kind = 'bot';
  private readonly k: DanceSkill; private readonly body: boolean; private readonly rnd: () => number;
  private t = NaN; private out: Intent[] = []; private plans: Plan[] = []; private seen = new Set<number>(); private pocs = new Set<number>(); private last: Move[] = []; private holds: { move: Move; until: number }[] = [];
  private place = 0; private to = 0; private backAt = 0; private angle = 60; private aim = 60; private mashAt = 0;
  constructor(o: { seed: number; skill?: DanceSkill; body?: boolean }) { this.k = o.skill ?? GOOD; this.body = !!o.body; this.rnd = random(o.seed * 6151 + 29); }
  start() { return Promise.resolve(); }
  stop() { this.t = NaN; this.out.length = this.plans.length = this.holds.length = 0; this.seen.clear(); this.pocs.clear(); this.last = []; this.place = this.to = 0; }
  poll(now: number, view: unknown): Intent[] {
    const v = view as DanceView, frame = this.body ? 1000 / 30 : 1000 / 60; if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - frame;
    while (this.t + frame <= now + 0.01) { this.t += frame; this.sample(this.t, v, frame / 1000); } const o = this.out; this.out = []; return o;
  }
  private bell() { return (this.rnd() + this.rnd() + this.rnd() - 1.5) / 0.9; }
  private wobble(v: DanceView) { return (this.bell() * this.k.spread * (this.body ? 1.5 : 1) + this.k.late) * v.bpm / 60; }
  private other(m: Move): Move { let x = m; while (x === m) x = MOVES[Math.floor(this.rnd() * MOVES.length)]; return x; }
  private learn(notes: readonly Note[], v: DanceView, poc: number) {
    for (const q of notes) { if (q.at === poc) continue; const r = this.rnd(), miss = q.dark ? this.k.dark : this.k.slip; if (r < miss * 0.5) continue; this.plans.push({ at: q.at + this.wobble(v), move: r < miss ? this.other(q.move) : q.move }); if (this.rnd() < this.k.extra) this.plans.push({ at: q.at + 0.5, move: this.other(q.move) }); }
  }
  private invent(v: DanceView) {
    const s = v.seg, n = this.k.ideas, m: Move[] = []; if (this.last.length && this.rnd() < this.k.old) m.push(...this.last); else for (let i = 0; i < 4; i++) { const left = MOVES.filter((x) => !m.includes(x)); m.push(new Set(m).size < n ? left[Math.floor(this.rnd() * left.length)] : m[Math.floor(this.rnd() * m.length)]); }
    this.last = m; m.forEach((x, i) => { if (this.rnd() > this.k.slip) this.plans.push({ at: s.at + i * s.step + Math.max(i ? -9 : 0.05, this.wobble(v)), move: x }); });
  }
  private sample(t: number, v: DanceView, dt: number) {
    const k = this.k, i: Intent = { t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null }, s = v.seg, b = v.beat + (t - v.now) / 1000 * v.bpm / 60;
    if (v.state === 'play' && k.only) { if (k.only !== 'nothing' && t > this.mashAt) { this.mashAt = t + (k.only === 'all' ? 90 : 260 + 120 * this.rnd()); this.act(i, k.only === 'slash' ? 'slash' : MOVES[Math.floor(this.rnd() * MOVES.length)], t); } }
    else if (v.state === 'play') {
      for (const x of [s, v.next]) if (x && !this.seen.has(x.id) && x.kind !== 'lead' && x.kind !== 'hold' && x.notes.length && (x === s || x.at - b < 0.45)) { this.seen.add(x.id); this.learn(x.notes, v, x.kind === 'freeze' ? x.poc : NaN); }
      if (!this.seen.has(s.id)) { this.seen.add(s.id); if (s.kind === 'lead') this.invent(v); else if (s.kind === 'hold') this.plans.push({ at: s.at + 1.6 + this.rnd() * 1.5, move: 'raise' }); else if (s.kind === 'call') for (const a of s.acts) if (this.rnd() < k.along) this.plans.push({ at: a.at + 0.1 + this.wobble(v), move: a.move }); if (s.kind === 'freeze' && this.rnd() < k.fidget) this.plans.push({ at: s.cut + 1.3 + this.rnd() * 1.4, move: this.rnd() < 0.5 ? 'slash' : 'jump' }); }
      if (s.kind === 'freeze' && v.mood === 'sneeze' && !this.pocs.has(s.id)) { this.pocs.add(s.id); this.plans.push({ at: Math.max(b + 0.25 * v.bpm / 60, s.poc + this.wobble(v)), move: 'slash' }); }
      for (let j = 0; j < this.plans.length; j++) if (b >= this.plans[j].at) { const p = this.plans.splice(j--, 1)[0]; if (b - p.at < 1) this.act(i, p.move, t); }
    } else if (v.state !== 'paused') { this.plans.length = this.holds.length = 0; this.to = 0; }
    for (let j = 0; j < this.holds.length; j++) { const h = this.holds[j]; if (t > h.until) { this.holds.splice(j--, 1); if (h.move === 'raise') { this.aim = 60; if (!this.body && !i.slash) i.slash = { degrees: -90, power: 1, ago: 0 }; } continue; } if (h.move === 'duck') i.duck = true; else if (h.move === 'shield') i.shield = true; else i.raise = true; }
    if (t > this.backAt) this.to = 0; const quiet = v.mood === 'still' ? 0.3 : 1; this.place = towards(this.place, this.to, (this.body ? 3.2 : 8) * dt); i.lean = clamp(this.place + (this.body ? this.bell() * 0.04 * quiet : 0), -1, 1); i.move = this.to ? (Math.sign(this.to) as 1 | -1) : 0;
    this.angle = towards(this.angle, this.aim, 700 * dt); const a = this.angle + this.bell() * (this.body ? 7 : 1); i.sword = { t, angle: a, hilt: { x: 0.5, y: 0 }, tip: { x: 0.5 + Math.cos(a * Math.PI / 180) * 2, y: Math.sin(a * Math.PI / 180) * 2 }, ok: true, cut: null, trouble: null } as Intent['sword']; this.out.push(i);
  }
  /** The body's pose is recognised a little after it began. */
  private act(i: Intent, m: Move, t: number) {
    const late = this.body ? 190 : 0; if (m === 'left' || m === 'right') { const d = m === 'left' ? -1 : 1; i.dash = { dir: d, ago: late }; this.to = d * 0.7; this.backAt = t + (this.body ? 480 : 150); }
    else if (m === 'jump') i.jump = { ago: late }; else if (m === 'slash') { i.slash = { degrees: [-150, -30, -90][Math.floor(this.rnd() * 3)] + this.bell() * (this.body ? 12 : 0), power: 0.7, ago: late }; }
    else { if (m === 'raise') this.aim = 90; this.holds.push({ move: m, until: t + (this.body ? 420 : 170) }); }
  }
}
