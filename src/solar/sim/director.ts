/** Chooses what the dragon does next, how hard it presses, when a hint or a joke is due. */
import type { SolarView, AttackId } from '../types.ts';
import { ATTACK, DIRECTOR as D, HINT, SAY } from './tuning.ts';
import { LINES, type LineId } from './lines.ts';
import { clamp } from '../../comun/util.ts';
import type { World } from './world.ts';

export type Move = 'side' | 'jump' | 'duck' | 'shield';
export const ANSWER: Record<AttackId, Move> = { stab: 'side', charge: 'side', sweep: 'duck', wave: 'jump', scythe: 'jump', bolt: 'shield', breath: 'shield', rain: 'side', claw: 'side' };
interface Plan { ids: readonly AttackId[]; weight: readonly [number, number, number] }
/** Everything it may do, with the weight in each phase. One line of the list = one string without a breath inside. */
export const PLANS: readonly Plan[] = [
  { ids: ['stab'], weight: [3, 1.8, 1.2] }, { ids: ['sweep'], weight: [2, 1.5, 1] }, { ids: ['wave'], weight: [2, 1.4, 0.8] },
  { ids: ['bolt'], weight: [1.8, 1.3, 1] }, { ids: ['breath'], weight: [2, 1.8, 1.4] }, { ids: ['charge'], weight: [0, 2.4, 1.6] },
  { ids: ['scythe'], weight: [0, 2.4, 1.4] }, { ids: ['rain'], weight: [0, 0, 2.4] },
  { ids: ['sweep', 'stab'], weight: [1, 1.6, 0.6] }, { ids: ['wave', 'stab'], weight: [1, 1.2, 0.5] }, { ids: ['stab', 'sweep'], weight: [1, 1.4, 0.6] }, { ids: ['bolt', 'sweep'], weight: [0, 1.4, 0.8] },
  { ids: ['breath', 'scythe'], weight: [0, 1.6, 1] }, { ids: ['scythe', 'charge'], weight: [0, 1.5, 0.8] }, { ids: ['sweep', 'charge'], weight: [0, 1.4, 0.8] },
  { ids: ['bolt', 'rain'], weight: [0, 0, 1.2] }, { ids: ['scythe', 'stab'], weight: [0, 0, 1] },
  { ids: ['sweep', 'wave', 'stab'], weight: [0, 0, 1.6] }, { ids: ['stab', 'scythe', 'sweep'], weight: [0, 0, 1.6] }, { ids: ['scythe', 'sweep', 'charge'], weight: [0, 0, 1.4] }, { ids: ['bolt', 'wave', 'charge'], weight: [0, 0, 1.2] },
];
const only = (id: AttackId) => PLANS.find(p => p.ids.length === 1 && p.ids[0] === id)!;
/** How each phase opens: with what is new in it. */
const FIRST = D.opens.map(only);
/** Several of a kind only when it comes alone. */
export const times = (id: AttackId, phase: number, alone: boolean) => (alone ? ATTACK.of[id]?.[phase] : ATTACK.inString[id]) ?? 1;

export class Director {
  /** `D.fire` the player is on fire .. 1 he needs air. */
  ease = 0;
  private queue: AttackId[] = [];
  /** Attacks of the present string so far. */
  chain = 0;
  /** The last stand: 0 not yet, 1 going on (nothing takes it off the list), 2 over. */
  stand: 0 | 1 | 2 = 0;
  last: AttackId | null = null;
  private run = { move: null as Move | null, n: 0 };
  /** Real ms at which the player had (or will have) to jump / squat. */
  private asked: Record<'jump' | 'duck', number[]> = { jump: [], duck: [] };
  /** Attacks begun so far, and the number at which each was last used. */
  private count = 0; private since = 0; private used = new Map<AttackId, number>();
  private seen = new Map<AttackId, number>(); private need = new Set<AttackId>();
  private showing: AttackId | null = null;
  private said = new Set<LineId>(); private saidAt = -99;
  private hacks = 0; private streak = 0; private readyFor = 0;
  heat = 0;
  private readonly w: World;
  constructor(w: World) { this.w = w; }

  enter() { this.queue.length = 0; this.run.n = 0; this.since = this.chain = this.stand = 0; this.helped = false; }
  get more() { return this.queue.length > 0; }
  drop() { this.chain = 0; if (this.stand !== 1) this.queue.length = 0; }
  lastStand() { this.stand = 1; this.chain = 0; this.queue = [...D.stand.ids.find(q => q[0] !== this.last && this.fits(q)) ?? ['bolt', 'stab']]; this.say('stand'); }
  end() { this.stand = 2; this.drop(); }
  claw() { if (this.stand !== 1) this.queue = ['claw']; }
  warning(id: AttackId, chained = false) { return Math.max(this.w.me.least, ATTACK.warn[id][this.w.phase] * (chained ? ATTACK.chainWarn : 1) * (1 + D.warn * this.ease) * this.w.me.warn); }
  breath(afterOpening: boolean) { return Math.max(D.least, D.gap[this.w.phase] * (afterOpening ? D.afterOpening : 1) * (1 + D.breath * this.ease) * this.w.me.breath * (1 + D.spread * (2 * this.w.rnd() - 1))); }

  next(): AttackId {
    if (!this.queue.length) this.queue = [...this.choose().ids];
    const id = this.queue.shift()!, w = this.w, move = ANSWER[id], n = times(id, w.phase, !this.chain && !this.queue.length);
    this.count++; this.since++; this.chain++; this.last = id; this.used.set(id, this.count);
    if (id !== 'claw') { const many = move === 'shield' ? 1 : n; this.run = this.run.move === move ? { move, n: this.run.n + many } : { move, n: many }; }
    if (move === 'jump' || move === 'duck') for (let i = 0; i < n; i++) this.asked[move].push(w.real + 1500 + i * 1200);
    const met = this.seen.get(id) ?? 0; this.showing = met < HINT.times || this.need.has(id) ? id : null; this.seen.set(id, met + 1); this.need.delete(id);
    return id;
  }
  private choose(): Plan {
    const w = this.w, p = w.phase, look = Math.abs(w.boss.rel), strings = this.since >= D.single[p];
    if (!this.since && this.last !== FIRST[p].ids[0] && this.fits(FIRST[p].ids)) return FIRST[p];
    const string = strings && w.rnd() < D.string[p] * (1 - 0.6 * Math.max(0, this.ease));
    const weigh = (q: Plan, strict: boolean): number => {
      let k = q.weight[p]; if (!k || q.ids[0] === this.last || (strict && (q.ids.length > 1) !== string)) return 0;
      if (!this.fits(q.ids)) return 0;
      const first = q.ids[0];
      // Where the hero stands matters: no fan of the tail at someone behind it, no run at someone beside it.
      if (first === 'sweep' && look > 1.5) return 0; if ((first === 'charge' || first === 'breath' || first === 'scythe') && look > 1.2) return 0;
      if (look > 1.2) k *= first === 'stab' || first === 'wave' ? 1.6 : 0.7;
      for (const id of q.ids) { const ago = this.count - (this.used.get(id) ?? -99); k *= (ago > 90 ? D.fresh : 0.6 + 0.2 * Math.min(ago, 7)) ** (1 / q.ids.length); }
      return k;
    };
    let w8 = PLANS.map(q => weigh(q, true)), sum = w8.reduce((a, b) => a + b, 0);
    if (!sum) { w8 = PLANS.map(q => weigh(q, false)); sum = w8.reduce((a, b) => a + b, 0); }
    // Everything forbidden: the two that cost no jump and no squat take turns.
    if (!sum) return only(this.last === 'bolt' ? 'stab' : 'bolt');
    let r = w.rnd() * sum; for (let i = 0; i < PLANS.length; i++) if ((r -= w8[i]) < 0) return PLANS[i];
    return PLANS[0];
  }
  /** Not too many jumps and squats in a minute, not the same move over and over. */
  private fits(ids: readonly AttackId[]) {
    const p = this.w.phase, minute = this.w.real - 60000; for (const k of ['jump', 'duck'] as const) while (this.asked[k][0] <= minute) this.asked[k].shift();
    const sum = { jump: this.asked.jump.length, duck: this.asked.duck.length }; let { move, n } = this.run;
    for (const id of ids) {
      const m = ANSWER[id], c = m === 'shield' ? 1 : times(id, p, ids.length === 1); n = m === move ? n + c : c; move = m; if (n > D.sameMove) return false;
      if (m === 'jump' || m === 'duck') { sum[m] += c; if (sum[m] > this.w.me.effort) return false; }
    }
    return true;
  }

  // ───────────── how it goes
  hurt(id: AttackId) { this.streak = 0; this.ease = Math.min(1, Math.max(0, this.ease) + D.hurt); this.need.add(id); this.say(Math.abs(this.w.hero.ahead(1)) > 0.2 ? 'guess' : this.w.hero.hearts <= 2 ? 'low' : 'hurt'); }
  evaded(_id: AttackId, perfect: boolean) {
    // Few hearts and a good run: one comes back.
    if (++this.streak >= D.streak) { this.streak = 0; if (this.w.hero.hearts <= D.poor) this.w.hero.heal(); }
    this.ease = Math.max(D.fire, this.ease + (perfect ? D.perfect : D.clean)); }
  private helped = false;
  /** Once in every phase: down to the last heart, his friend gives him another one. */
  rescue() { const h = this.w.hero; if (h.hearts === 1 && !this.helped) { this.helped = true; h.heal(); } }
  retry() { this.enter(); this.ease = Math.min(1, Math.max(0, this.ease) + D.retry); this.say(this.hacks > 7 ? 'armour' : 'retry', true); this.hacks = 0; }
  private wasted = 0;
  /** He has gone round once: no more need to show it. */
  knows = false;
  /** An opening is over. */
  opening(used: boolean) { this.wasted = used ? 0 : this.wasted + 1; if (this.wasted % 3 === 2) this.say('armour', true); }
  hacked() { if (++this.hacks === 4) this.say('armour'); }

  say(id: LineId, again = false) {
    const l = LINES[id], w = this.w; if ((this.said.has(id) && !again) || (!l.now && w.time - this.saidAt < SAY.gap)) return;
    this.said.add(id); this.saidAt = w.time; w.emit({ type: 'say', who: l.who, text: l.text, ms: l.ms });
  }
  step(dt: number) {
    const w = this.w, b = w.boss;
    this.readyFor = w.hero.ready && w.live && w.finalFor < 0 ? this.readyFor + dt : 0;
    if (this.readyFor > 1 && b.act !== 'attack') this.say('epicReady');
    const hot = b.act === 'final' || this.stand === 1 ? 1 : clamp(0.22 + 0.24 * w.phase + (b.act === 'attack' ? 0.14 : b.act === 'stunned' || b.act === 'stuck' ? 0.2 : 0) + (w.hero.hearts <= 1 ? 0.1 : 0) + 0.12 * Math.min(1, w.combo / 9));
    this.heat += ((w.live ? hot : 0.1) - this.heat) * (1 - Math.exp(-1.2 * dt));
  }
  /** The word belongs to this attack: the first times, and again after it has hurt. */
  tells(id: AttackId) { return this.showing === id; }
  /** Small word beside the hero. */
  hint(): SolarView['hint'] {
    const w = this.w, a = w.attacks.now; if (!w.live) return null;
    if (w.finalFor >= 0) return 'finish';
    if (a && this.tells(a.id) && w.attacks.calls) {
      const m = ANSWER[a.id]; if (m !== 'side') return m;
      // With one battery left, the way that leads to it.
      if (w.phase === 1 && a.id === 'stab') return w.boss.parts.batteryR > 0 ? 'right' : 'left';
      return 'side';
    }
    if ((!this.knows || this.wasted >= HINT.wasted) && w.boss.helpless && !w.boss.exposed && !w.hero.running && w.boss.t > HINT.way[0] && w.boss.t < HINT.way[0] + HINT.way[1]) return w.boss.way === 'R' ? 'right' : 'left';
    if (w.boss.helpless && this.readyFor >= HINT.epicOpen && w.boss.left > 0.9) return 'epic';
    const t = this.readyFor - HINT.epicAfter; return !a && t >= 0 && w.boss.touchable && t % HINT.epicEvery < HINT.epicShow ? 'epic' : null;
  }
}
