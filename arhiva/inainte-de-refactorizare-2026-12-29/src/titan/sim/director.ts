/** Chooses what the giant's back does next: figures of threats timed by the moment they LAND, breaths between them, the leaning of the floor; and when a word or a joke is due. */
import { PLATE } from '../frame.ts';
import type { MastId, Side, ThreatId, TitanView } from '../types.ts';
import { DIRECTOR as D, HINT, SAY, THREAT, TILT } from './tuning.ts';
import { LINES, type LineId } from './lines.ts';
import { clamp } from '../../act/sim/util.ts';
import type { World } from './world.ts';

/** `twin` = two spots at once: only one side is free. */
type Kind = ThreatId | 'twin';
/** `at`: seconds at which each lands, reckoned from the first. Neighbours whose answers differ are at least 0.8 s apart, a squat after a jump 1.1 s.
 *  floor: `lean` = it needs a tilt (crates slide on it); `level` = only on a level floor (tail). Crates bring their tilt, the tail its level floor by themselves. */
interface Figure { ids: readonly Kind[]; at: readonly number[]; weight: readonly [number, number, number]; floor?: 'lean' }
export const FIGURES: readonly Figure[] = [
  { ids: ['zap'], at: [0], weight: [2.4, 1, 0.4] }, { ids: ['zap'], at: [0], weight: [1.6, 1, 0.5], floor: 'lean' }, { ids: ['flea'], at: [0], weight: [2, 0.8, 0.3] },
  { ids: ['zap', 'zap'], at: [0, 1.35], weight: [1, 1.6, 0.6] }, { ids: ['flea', 'flea'], at: [0, 1.1], weight: [1.2, 0.8, 0.8] }, { ids: ['zap', 'flea'], at: [0, 1.2], weight: [1, 1.4, 1] },
  { ids: ['crate'], at: [0], weight: [0, 1.4, 0.4] }, { ids: ['crate', 'crate'], at: [0, 1.15], weight: [0, 1.5, 0.8] }, { ids: ['wave'], at: [0], weight: [0, 1.5, 0.6] },
  { ids: ['zap', 'crate'], at: [0, 1.1], weight: [0, 1.5, 1.1] }, { ids: ['wave', 'zap'], at: [0, 1.1], weight: [0, 1.4, 1] }, { ids: ['zap', 'wave'], at: [0, 1.1], weight: [0, 1.2, 1] }, { ids: ['crate', 'zap', 'flea'], at: [0, 1.1, 2.2], weight: [0, 1, 1.2] },
  { ids: ['tail'], at: [0], weight: [0, 0, 0.9] }, { ids: ['twin'], at: [0], weight: [0, 0, 1.2] }, { ids: ['twin'], at: [0], weight: [0, 0, 1.1], floor: 'lean' },
  { ids: ['wave', 'tail'], at: [0, 1.25], weight: [0, 0, 1.4] }, { ids: ['tail', 'zap'], at: [0, 1.05], weight: [0, 0, 1.4] }, { ids: ['tail', 'wave', 'flea'], at: [0, 1.1, 2.2], weight: [0, 0, 1.4] },
  { ids: ['twin', 'crate'], at: [0, 1.15], weight: [0, 0, 1.3] }, { ids: ['flea', 'tail', 'twin'], at: [0, 1.1, 2.2], weight: [0, 0, 1.2] }, { ids: ['zap', 'flea', 'zap'], at: [0, 1.05, 2.15], weight: [0, 0.8, 1.1] },
];
const find = (ids: string, floor?: 'lean') => FIGURES.findIndex(f => f.ids.join() === ids && f.floor === floor);
/** How each part opens: what is new, one thing at a time. */
const FIRST: readonly (readonly number[])[] = [[find('zap'), find('flea'), find('zap', 'lean')], [find('crate'), find('wave'), find('zap,zap')], [find('tail'), find('twin')]];
const jumps = (k: Kind) => k === 'wave' || k === 'crate', kindOf = (k: Kind): ThreatId => (k === 'twin' ? 'zap' : k);
type Planned = { kind: Kind; at: number; side: Side };

export class Director {
  /** -1 the player is on fire .. 1 he needs air. */
  ease = 0;
  private queue: Planned[] = []; private figure = -1; private next = Infinity; private busy = false;
  /** Figures since the part began. */
  private since = 0; private count = 0; private used = new Map<number, number>(); private shorts = 0; private wasLong = true;
  /** Real ms at which the player had (or will have) to jump / squat. */
  private asked: Record<'jump' | 'duck', number[]> = { jump: [], duck: [] };
  private lastMast: MastId | null = null; private lastSide: Side = 'L';
  private leanUntil = 0; private restUntil = 0; private lastLean = -1;
  private seen = new Set<ThreatId>(); private need = new Set<ThreatId>(); private showing = new Set<ThreatId>(); private hurtBy: ThreatId | null = null;
  private said = new Set<LineId>(); private saidAt = -99; private full = 0; private quiet = 0; private streak = 0;
  heat = 0;
  private readonly w: World;
  constructor(w: World) { this.w = w; }

  /** A part begins (again). */
  enter() { const w = this.w; this.queue.length = 0; this.busy = false; this.since = 0; this.wasLong = true; this.shorts = 0; this.next = w.time + D.first[w.part]; this.leanUntil = 0; this.restUntil = w.time + D.first[w.part] + 1; this.full = 0; }
  /** Nothing of the present plan comes any more; go on after `peace`. */
  drop(peace = 1) { this.queue.length = 0; this.busy = false; this.next = this.w.time + peace; if (this.w.tilt.to !== 0) this.level(); }
  warning(id: ThreatId) { return id === 'fall' ? THREAT.warn.fall[this.w.part] : Math.max(THREAT.least, THREAT.warn[id][this.w.part] * (1 + D.warn * this.ease)); }
  get wild() { return this.w.part === 2 && this.w.masts.share < D.wild; }
  private breath() {
    const w = this.w, p = w.part, long = !this.wasLong && (this.shorts >= D.shorts || w.rnd() < D.longShare[p]); this.wasLong = long; this.shorts = long ? 0 : this.shorts + 1;
    return (long ? D.long : D.short)[p] * (this.wild ? D.wildBreath : 1) * (1 + D.breath * this.ease) + (this.since < 3 ? 0.5 : 0);
  }

  // ───────────── the plan
  step(dt: number) {
    const w = this.w; this.warm(dt); this.full = w.storm.sky >= 1 && !w.storm.held && !w.hero.raise.up && w.open ? this.full + dt : 0;
    if (!w.open) return;
    for (let i = 0; i < this.queue.length; i++) if (w.time >= this.queue[i].at) {
      const q = this.queue[i], late = this.crowded(q); if (late > 0) { for (const o of this.queue) o.at = Math.max(o.at, w.time) + late; break; }
      this.queue.splice(i--, 1); this.launch(q);
    }
    if (this.busy && !this.queue.length && !w.threats.items.some(q => !q.done)) { this.busy = false; this.next = w.time + this.breath(); }
    const s = w.storm; this.quiet = w.threats.items.some(q => !q.done) || s.sky >= 1 || s.held || w.hero.raise.up || w.tilt.to !== 0 || !w.tilt.level ? 0 : this.quiet + dt;
    if (!this.busy && (w.time >= this.next || this.quiet > D.quiet)) this.plan();
    this.floor();
  }
  private plan() {
    const w = this.w, n = this.choose(), f = FIGURES[n], t = w.time; this.figure = n; this.count++; this.since++; this.used.set(n, this.count); this.busy = true;
    const crate = f.ids.includes('crate'), tail = f.ids.includes('tail'); let ready = 0;
    if (tail) ready = w.tilt.to !== 0 || !w.tilt.level ? this.level() : 0;
    else if (crate || f.floor === 'lean') { if (w.tilt.to === 0) this.lean(); this.leanUntil = Math.max(this.leanUntil, t + 9); }
    // The crates come down from the high side, the floor leans while they still rock.
    const high: Side = w.tilt.to > 0 ? 'L' : 'R'; let side = this.lastSide, start = t; const plan: { kind: Kind; land: number; lead: number; side: Side }[] = [];
    f.ids.forEach((kind, i) => {
      side = side === 'L' ? 'R' : 'L'; const s = kind === 'crate' ? high : kind === 'wave' ? w.tilt.nextFoot(1.5) : side, lead = w.threats.lead(kindOf(kind), s); plan.push({ kind, land: f.at[i], lead, side: s });
      start = Math.max(start, t + lead - f.at[i], kind === 'crate' ? t + 0.6 + lead - f.at[i] : 0, kind === 'tail' ? t + ready + 0.1 - f.at[i] : 0, f.floor === 'lean' ? t + 0.5 + lead : 0);
      if (jumps(kind)) this.asked.jump.push(w.real); else if (kind === 'tail') this.asked.duck.push(w.real);
    });
    this.lastSide = side; for (const q of plan) this.queue.push({ kind: q.kind, side: q.side, at: start + q.land - q.lead });
  }
  /** He runs about, so crates arrive earlier or later than planned: seconds to wait so that this one does not land together with another. */
  private crowded(q: Planned) {
    const T = this.w.threats, land = T.lead(kindOf(q.kind), q.side); let late = 0;
    for (const o of T.items) if (!o.done) { const d = land - T.due(o), need = q.kind === 'tail' && (o.v.kind === 'crate' || o.v.kind === 'wave') ? D.apart[1] : D.apart[0]; if (Math.abs(d) < need) late = Math.max(late, need - d); }
    return late;
  }
  private launch(q: Planned) {
    const w = this.w; let kind = kindOf(q.kind), mast: MastId | null = null;
    if (kind === 'zap') { mast = this.turn(); if (!mast) { if (this.queue.length || w.threats.items.some(o => !o.done)) return; kind = 'flea'; } }
    const first = !this.seen.has(kind); if (first || this.need.has(kind)) this.showing.add(kind); else this.showing.delete(kind);
    this.seen.add(kind); this.need.delete(kind);
    if (first && kind === 'flea') this.say('flea'); if (first && kind === 'tail') this.say('tail');
    if (kind !== 'zap') { w.threats.begin(kind, { side: q.side }); return; }
    w.threats.begin('zap', { mast: mast! });
    // The second spot lies on the outer side, so that the step to the middle is free; in the middle, uphill: downhill is the easy way.
    if (q.kind === 'twin') { const x = w.hero.x, out = Math.abs(x) > 1.6 ? Math.sign(x) : w.tilt.to ? -Math.sign(w.tilt.to) : w.rnd() < 0.5 ? 1 : -1; w.threats.begin('zap', { mast: mast!, dx: out * THREAT.twin }); }
  }
  /** The masts strike in turn; a dizzy one cannot (a flea comes instead, if nothing else is on its way). */
  private turn(): MastId | null {
    const awake = this.w.masts.all.filter(m => m.view.state === 'awake'); const m = awake.find(m => m.id !== this.lastMast) ?? awake[0]; if (!m) return null; this.lastMast = m.id; return m.id;
  }
  private choose(): number {
    const w = this.w, p = w.part, first = FIRST[p][this.since]; if (first !== undefined && this.fits(FIGURES[first].ids)) return first;
    const long = this.ease < 0.6 || w.rnd() < 0.5;
    const w8 = FIGURES.map((f, i) => {
      let k = f.weight[p]; if (!k || i === this.figure || !this.fits(f.ids)) return 0;
      if (f.ids[0] === FIGURES[this.figure]?.ids[0]) k *= 0.35;
      if (f.ids.length > 2 && !long) k *= 0.3; if (f.ids.length === 1 && this.ease < -0.4) k *= 0.6;
      const ago = this.count - (this.used.get(i) ?? -99); return k * (ago > 90 ? 1.8 : Math.min(1, 0.15 * ago));
    });
    let r = w.rnd() * w8.reduce((a, b) => a + b, 0); for (let i = 0; i < w8.length; i++) if (w8[i] && (r -= w8[i]) < 0) return i;
    return find(this.figure === find('zap') ? 'flea' : 'zap');
  }
  /** Not too many jumps and squats in a minute. */
  private fits(ids: readonly Kind[]) {
    const minute = this.w.real - 60000; for (const k of ['jump', 'duck'] as const) while (this.asked[k][0] <= minute) this.asked[k].shift();
    return this.asked.jump.length + ids.filter(jumps).length <= D.effort && this.asked.duck.length + ids.filter(k => k === 'tail').length <= D.effort;
  }

  // ───────────── the floor
  private lean() {
    const w = this.w, [a, b] = TILT.size[w.part], [c, d] = TILT.hold[w.part], x = w.hero.x, dir = Math.abs(x) > TILT.mercy ? -Math.sign(x) : w.rnd() < 0.75 ? -this.lastLean : this.lastLean;
    this.lastLean = dir; const size = Math.min(PLATE.tilt, a + (b - a) * w.rnd()) * (1 - 0.2 * Math.max(0, this.ease)); this.leanUntil = w.time + w.tilt.lean(dir * size) + c + (d - c) * w.rnd(); this.say('tilt');
  }
  private level() { const w = this.w, [a, b] = TILT.rest[w.part], s = w.tilt.lean(0); this.leanUntil = 0; this.restUntil = w.time + s + a + (b - a) * w.rnd(); return s; }
  private floor() {
    const w = this.w, pending = (k: Kind) => this.queue.some(q => q.kind === k) || w.threats.has(kindOf(k));
    if (w.tilt.to !== 0) { if (pending('crate')) return; const leaning = this.busy && FIGURES[this.figure].floor === 'lean'; if (!leaning && (w.time > this.leanUntil || !this.busy && this.leanUntil > w.time + 4)) this.level(); }
    else if (w.time > this.restUntil && w.tilt.level && !pending('tail')) this.lean();
  }

  // ───────────── how it goes
  hurt(id: ThreatId | 'edge') {
    this.streak = 0; this.ease = Math.min(1, Math.max(0, this.ease) + D.hurt); if (id !== 'edge') { this.need.add(id); this.hurtBy = id; } if (!this.busy) this.next += D.afterHurt;
    if (id === 'edge') this.say('edge'); else if (this.w.hero.hearts <= 3) this.say('low');
  }
  evaded(perfect: boolean) {
    if (++this.streak >= D.streak) { this.streak = 0; if (this.w.hero.hearts <= D.poor) this.w.hero.heal(); }
    this.ease = Math.max(-1 + 0.35 * Math.min(2, this.w.retries), this.ease + (perfect ? D.perfect : D.clean));
  }
  retry() { this.enter(); this.ease = Math.min(1, Math.max(0, this.ease) + D.retry); this.say('retry', true); }
  say(id: LineId, again = false) {
    const l = LINES[id], w = this.w; if ((this.said.has(id) && !again) || (!l.now && w.time - this.saidAt < SAY.gap)) return;
    this.said.add(id); this.saidAt = w.time; w.emit({ type: 'say', who: l.who, text: l.text, ms: l.ms });
  }
  private warm(dt: number) {
    const w = this.w, hot = w.finalFor >= 0 ? 1 : clamp(0.2 + 0.2 * w.part + (this.busy ? 0.15 : 0) + 0.07 * w.storm.held + (w.masts.left === 1 && w.part === 1 ? 0.08 : 0) + (this.wild ? 0.2 : 0) + (w.hero.hearts <= 1 ? 0.1 : 0));
    this.heat += ((w.live ? hot : 0.15) - this.heat) * (1 - Math.exp(-1.2 * dt)); if (this.wild && w.open) this.say('wild');
  }

  // ───────────── the small word beside the hero
  /** The word belongs to this threat: the first time, and again after it has hurt. */
  tells(id: ThreatId) { return id === 'fall' || this.showing.has(id); }
  hint(): TitanView['hint'] {
    const w = this.w, h = w.hero, s = w.storm; if (!w.live || h.mode !== 'play') return null;
    const falling = w.threats.items.find(q => q.v.kind === 'fall'); if (falling) return w.threats.calls(falling) ? 'cut' : null;
    if (h.tottering) return h.x > 0 ? 'left' : 'right';
    if (!w.open) return null;
    let due = Infinity, word: TitanView['hint'] = null;
    for (const q of w.threats.items) if (q.told && !q.dx && w.threats.calls(q) && w.threats.due(q) < due) {
      due = w.threats.due(q); const k = q.v.kind;
      if (k === 'zap') { const twin = w.threats.items.find(o => o.dx && !o.done), free = twin ? -Math.sign(twin.dx) : 0; word = free > 0 ? 'right' : free < 0 ? 'left' : 'side'; }
      // The crate: cut it; who was hurt by it is shown the other way.
      else word = k === 'wave' ? 'jump' : k === 'tail' ? 'duck' : k === 'crate' ? (this.hurtBy === 'crate' ? 'jump' : 'cut') : 'cut';
    }
    if (word) return word;
    if (s.held && w.masts.aim) return s.heldFor > HINT.throw[s.thrown ? 1 : 0] ? 'throw' : null;
    return this.full > HINT.raise[s.caught ? 1 : 0] && w.threats.soonest > HINT.quiet ? 'raise' : null;
  }
}
