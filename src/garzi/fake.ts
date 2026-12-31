/** Views without the rules: one blow after another, answered (or not) by a hero who knows them all. Only for looking (garzi-lab.html). */
import { BLOW, RIPOSTES } from './tuning.ts';
import { ANSWERS, RIPOSTE, type Answer, type Blow, type GuardAct, type GuardView, type GuardsEvent, type GuardsView, type HeroAct, type Kind, type Riposte } from './types.ts';

export const BLOWS: readonly Blow[] = ['low', 'high', 'thrust', 'slam', 'quake', 'spin', 'arrow', 'heavy'];
export const OWNER: Record<Blow, Kind> = { low: 'lance', high: 'lance', thrust: 'lance', slam: 'hammer', quake: 'hammer', spin: 'hammer', arrow: 'bow', heavy: 'bow' };
export const FAR: Record<Kind, number> = { lance: 3.5, hammer: 3.3, bow: 7.2 };
export interface FakeOptions {
  /** Blows in turn; seconds of winding up; the hero stays put; what follows the answer. */
  blows: readonly Blow[]; wind: number; still: boolean; then: Riposte | 'special' | 'none' | null; from: -1 | 1; two: boolean; deg: number; hint: boolean; charge: number;
}
const REST = 0.5, AFTER = 1.1;
export class FakeFight {
  view: GuardsView; private i = 0; private t = 0; private told = new Set<string>(); private theta = 0; private goal = 0; private shot = 0;
  constructor(private readonly o: FakeOptions) { this.view = this.make(); this.tick(0); }
  private guard(id: number, kind: Kind): GuardView { return { id, kind, x: 0, z: 0, yaw: 0, act: 'idle', since: 0, k: 0, blow: null, nth: 1, of: 1, left: 0, from: this.o.from, hp: 1, plates: 3, hurt: { since: 9999, power: 0, by: 'burst' } }; }
  private make(): GuardsView {
    const kind = OWNER[this.o.blows[0]], guards = this.o.two ? [this.guard(0, 'lance'), this.guard(1, 'hammer')] : [this.guard(0, kind)];
    return { now: 0, time: 0, pace: 1, state: 'play', why: null, round: this.o.two ? 3 : kind === 'lance' ? 0 : kind === 'hammer' ? 1 : 2, guards, focus: 0,
      hero: { x: 0, y: 0, z: 0, yaw: Math.PI, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: this.o.deg, hearts: 5, maxHearts: 5, safe: false, lean: 0 },
      shots: [], chance: null, chain: 0, charge: this.o.charge, hint: null, sword: null, stats: { seconds: 0, links: 0, best: 0, perfect: 0, heartsLost: 0, specials: 0, friends: 0, retries: 0 } };
  }
  /** One step; returns what happened. */
  tick(dt: number): GuardsEvent[] {
    const v = this.view, o = this.o, out: GuardsEvent[] = [], once = (n: string, e: GuardsEvent[]) => { if (this.told.has(n)) return false; this.told.add(n); out.push(...e); return true; };
    v.time += dt; v.now += dt * 1000; this.t += dt; const { fly, strike: STRIKE } = BLOW[o.blows[this.i % o.blows.length]], total = REST + o.wind + STRIKE + AFTER;
    if (this.t >= total) { this.t = 0; this.i++; this.told.clear(); if (this.goal) this.theta = this.goal; }
    const t = this.t, blow = o.blows[this.i % o.blows.length], kind = OWNER[blow];
    if (o.two) v.focus = kind === 'hammer' ? 1 : 0; else if (v.guards[0].kind !== kind) { v.guards = [this.guard(v.guards[0].id + 1, kind)]; v.focus = v.guards[0].id; }
    const g = v.guards.find((x) => x.id === v.focus)!, h = v.hero, answer: Answer = ANSWERS[blow][0], then = o.then ?? RIPOSTE[answer], land = REST + o.wind, s = t - land, act = (a: GuardAct, since: number, long: number) => { g.act = a; g.since = since; g.k = Math.min(1, since / long); };
    g.blow = null; g.left = 0; g.hurt.since += dt * 1000; h.riposte = null; v.chance = null; v.hint = null; const be = (a: HeroAct, since: number, long: number) => { h.act = a; h.since = since; h.k = Math.min(1, Math.max(0, since / long)); };
    be('move', t, 1); h.y = 0; h.shield = false; g.from = o.from;
    const R = then === 'special' || then === 'none' ? { land: 0.24, len: 0.6, reach: 2.6 } : RIPOSTES[then], alone = blow === 'arrow' && then === 'return' && !o.still, /** the arrow flies home by itself, nobody strikes */ HOME = 0.28, cut = s - 0.3, hit = alone ? s - HOME : cut - R.land, struck = hit >= 0 && then !== 'none' && !o.still;
    if (t < REST) act('idle', t, REST);
    else if (s < -fly) { act('warn', t - REST, o.wind - fly); g.blow = blow; g.left = -s; once('warn', [{ type: 'warn', id: g.id, blow, seconds: o.wind, nth: 1, of: 1 }]); if (o.hint) v.hint = answer; }
    else if (struck) { act(then === 'special' ? 'stunned' : 'hurt', hit, 0.8); if (once('hit', [{ type: 'hit', id: g.id, by: then as Riposte, power: 0.8, chain: this.i + 1 }])) { g.hurt = { since: 0, power: 0.8, by: then as Riposte }; v.chain = this.i + 1; g.hp = Math.max(0.05, g.hp - 0.17); const p = Math.ceil(g.hp * 3); if (p < g.plates) { g.plates = p; out.push({ type: 'plate', id: g.id, left: p }); } } }
    else if (s + fly < STRIKE) { act('strike', s + fly, STRIKE); g.blow = blow; g.left = Math.max(0, -s); once('strike', [{ type: 'strike', id: g.id, blow }]); }
    else { act('after', s + fly - STRIKE, AFTER); g.blow = blow; }
    // arrows leave the bow a little earlier than they land
    v.shots = []; if (g.kind === 'bow' && s > -fly && s < 0.02) { const k = 1 + s / fly; this.shot = this.i; v.shots = [{ id: this.shot, x: g.x + (h.x - g.x) * k, y: 1.2, z: g.z + (h.z - g.z) * k, yaw: g.yaw, heavy: blow === 'heavy', mine: false }]; }
    if (alone && s >= 0.02 && s < HOME) { const k = s / HOME; v.shots = [{ id: -1 - this.i, x: h.x + (g.x - h.x) * k, y: 1.1, z: h.z + (g.z - h.z) * k, yaw: g.yaw + Math.PI, heavy: false, mine: true }]; }
    if (!o.still) {
      const a = s + 0.16;
      if (a >= 0 && a < 0.55) {
        if (answer === 'jump') { const k = Math.min(1, a / 0.55); h.y = 1.0 * 4 * k * (1 - k); be('jump', a, 0.55); once('go', [{ type: 'jump' }]); }
        if (answer === 'duck') { be('duck', a, 0.55); once('go', [{ type: 'duck' }]); }
        if (answer === 'shield') { h.shield = true; once('go', [{ type: 'shield', on: true }]); }
        if (answer === 'side') { h.dir = o.from; be('dash', a, 0.3); if (once('go', [{ type: 'dash', dir: h.dir }])) this.goal = this.theta + 0.62 * h.dir; const k = Math.min(1, a / 0.3); h.x = 0; this.place(this.theta + (this.goal - this.theta) * (1 - (1 - k) ** 2)); }
      }
      if (s > 0 && s < 0.3) once('evade', [{ type: 'evade', answer, perfect: true }]);
      if (s > 0 && cut < 0 && then !== 'none' && !alone) v.chance = { what: RIPOSTE[answer], left: -cut, k: -cut / 0.3 };
      if (cut >= 0 && cut < R.len && then !== 'none' && !alone) { if (then === 'special') { be('special', cut, 0.6); once('cut', [{ type: 'special' }]); } else { { const k = Math.min(1, cut / R.land); h.y = then === 'smash' ? 0.6 * (1 - k) + 5 * k * (1 - k) : 0; } h.degrees = o.deg; be('slash', cut, R.len); h.riposte = then; once('cut', [{ type: 'slash', degrees: o.deg }]); } }
    }
    const theta = h.act === 'dash' ? this.place.now : s > 0.1 && this.goal ? this.goal : this.theta;
    if (o.two) { const a = v.guards[0], b = v.guards[1]; a.x = -1.5; a.z = 0; b.x = 1.6; b.z = -0.5; h.x = 0.1; h.z = 3; for (const q of v.guards) { q.yaw = Math.atan2(h.x - q.x, h.z - q.z); if (q !== g) { q.act = 'idle'; q.since = t; } } h.yaw = Math.atan2(g.x - h.x, g.z - h.z); }
    else { const away = FAR[g.kind], in_ = cut >= 0 && then !== 'none' && then !== 'special' && !o.still && !(g.kind === 'bow' && then === 'return') ? Math.min(1, cut / R.land) * (cut > R.land + 0.1 ? Math.max(0, 1 - (cut - R.land - 0.1) / 0.3) : 1) : 0, d = away + (R.reach - away) * (1 - (1 - in_) ** 2); h.x = Math.sin(theta) * d; h.z = Math.cos(theta) * d; g.x = g.z = 0; g.yaw = theta; h.yaw = theta + Math.PI; }
    return out;
  }
  private place = Object.assign((theta: number) => { this.place.now = theta; }, { now: 0 });
}
