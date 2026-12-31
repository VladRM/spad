/** The models come from other levels and know other rules. Here the view of the ball game is told to them in their own words: a GuardsView for the hero (src/garzi), an EnemyView for the dragon (src/joc). */
import type { EnemyView } from '../../joc/types.ts';
import type { GuardsView, GuardView } from '../../garzi/types.ts';
import { RIPOSTES, SPECIAL } from '../../garzi/tuning.ts';
import { damp } from '../../comun/fx/glsl.ts';
import { PLACE } from '../tuning.ts';
import type { SunEvent, SunGameView, SunView } from '../types.ts';

const LAND = RIPOSTES.return.land;
const guard = (id: number): GuardView => ({ id, kind: 'bow', x: 0, z: PLACE.dragon.z, yaw: 0, act: 'idle', since: 9, k: 0, blow: null, nth: 1, of: 1, left: 0, from: 1, hp: 1, plates: 3, hurt: { since: 9999, power: 0, by: 'burst' } });

/** The hero. In a rally he is a batter: he stands beside the ball, and a blow that began early waits, drawn back, for the sun. */
export class HeroWords {
  hand: 1 | -1 = 1; private special = -1; private aside = 0; private clock = NaN; private readonly far = guard(1); private readonly near = guard(2);
  readonly view: GuardsView = { now: 0, time: 0, pace: 1, state: 'play', why: null, round: 2, guards: [this.far], focus: 1, hero: { x: 0, y: 0, z: 0, yaw: Math.PI, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: 30, hearts: 5, maxHearts: 5, safe: false, lean: 0 }, shots: [], chance: null, chain: 0, charge: 0, hint: null, sword: null, stats: { seconds: 0, links: 0, best: 0, perfect: 0, heartsLost: 0, specials: 0, friends: 0, retries: 0 } };
  reset() { this.special = -1; this.aside = 0; this.clock = NaN; }
  update(v: SunGameView, events: readonly SunEvent[]): GuardsView {
    const o = this.view, h = o.hero, dt = Number.isNaN(this.clock) || v.time < this.clock ? 0 : Math.min(0.1, v.time - this.clock), first = Number.isNaN(this.clock); this.clock = v.time; Object.assign(h, v.hero); o.now = v.now; o.time = v.time; o.pace = v.pace; o.state = v.state; o.why = v.why; o.sword = v.sword;
    const open = v.open !== null, g = open ? this.near : this.far; o.guards = OPEN[open ? 1 : 0] ??= [g]; (o.guards as GuardView[])[0] = g; o.focus = g.id;
    let next: SunView | null = null; for (const s of v.suns) if (s.state === 'in' && (!next || s.left < next.left)) next = s;
    // The rules stretch the way of the blade so that it meets the sun (since = LAND then). He draws back at once and strikes in the last fifth of that time.
    if (!open && h.act === 'slash') { if (h.riposte && h.since < LAND) { const f = h.since / LAND; h.since = LAND * (f < 0.8 ? 0.5 * f / 0.8 : 0.5 + 0.5 * (f - 0.8) / 0.2); } h.riposte = 'return'; }
    for (const e of events) if (e.type === 'launch') this.special = 0.1;
    if (this.special >= 0) { h.act = 'special'; h.since = this.special; h.k = this.special / SPECIAL.len; this.special += dt; if (this.special > SPECIAL.len) this.special = -1; }
    // beside the ball, sword side towards it
    let rolls = false; for (const d of v.dangers) if (d.kind === 'coal' && d.state !== 'over') rolls = true;
    const beside = next && !rolls && !open && (h.act === 'move' || h.act === 'slash') || h.act === 'slash' && !open && !v.great ? -0.5 * this.hand : 0; this.aside = first ? beside : damp(this.aside, beside, 7, dt); h.x += this.aside;
    g.act = open ? 'open' : next && next.left < 0.9 && next.left > 0 ? 'warn' : 'idle'; g.left = next?.left ?? 9; g.hurt.since = open ? v.dragon.hurt.since : 9999; if (open) { g.x = v.hero.x * 0.3; g.z = Math.min(-6.9, h.z - 1.9); } else { const dx = v.hero.x - h.x; g.x = h.x + dx * 5; g.z = h.z - 5; }
    let held = false; for (const d of v.dangers) if (d.kind === 'fire' && d.left < 0.05 && d.state !== 'over' && h.shield) held = true; o.chance = held ? HELD : null;
    o.charge = v.great?.ready ? 3 : 0; return o;
  }
}
const OPEN: GuardView[][] = [], HELD = { what: 'return', left: 0.5, k: 1 } as const;

/** The dragon: which mood of the rig, and what the whole figure adds: leaning, turning, moving. */
export interface Lean { x: number; y: number; z: number; pitch: number; yaw: number; roll: number; /** of the chest, a deep breath */ swell: number }
export class DragonWords {
  /** At the end he sits on the side of the sword, the great sun on the other. */
  hand: 1 | -1 = 1;
  readonly view: EnemyView = { mood: 'idle', since: 0, k: 0, attack: null, cut: 0, plates: 0 }; readonly lean: Lean = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, swell: 0 }; private readonly want: Lean = { ...this.lean }; private dir = 1; private wasHurt = 9999; private at = 0; private mood = ''; private readonly attack = { id: 'fire' as 'fire' | 'wing', line: 0 };
  reset() { this.mood = ''; for (const k in this.lean) this.lean[k as keyof Lean] = 0; this.view.cut = 0; }
  update(v: SunGameView, dt: number) {
    const d = v.dragon, o = this.view, w = this.want, a = this.attack; let mood: EnemyView['mood'] = 'idle', k = d.k, since = d.since * 1000; w.x = w.y = w.z = w.pitch = w.yaw = w.roll = w.swell = 0; let rate = 6;
    const wing = (dir: number) => { a.id = 'wing'; a.line = dir > 0 ? 24 : 156; }, fire = (line: number) => { a.id = 'fire'; a.line = line; };
    // a sun on its way back: the wing is already drawn when it arrives
    let back: SunView | null = null; for (const s of v.suns) if (s.state === 'out' && s.k > 0.25 && (!back || s.k > back.k)) back = s;
    if (d.hurt.since < this.wasHurt && d.hurt.since < 200) o.cut++; this.wasHurt = d.hurt.since;
    switch (d.act) {
      case 'enter': mood = 'intro'; break;
      case 'idle': if (back) { mood = 'windup'; wing(this.dir = d.dir); k = 0.2 + 0.64 * back.k; } break;
      case 'serve': { mood = 'windup'; fire(0); k = 0.3 + 0.25 * Math.min(1, d.k); w.pitch = 0.05; w.z = 0.25; break; }
      case 'bat': { const strike = d.k > 0.32 || !back; mood = strike ? 'strike' : 'windup'; if (strike && d.since > 0.42) mood = 'idle'; wing(this.dir = d.dir); k = strike ? 1 : 0.7 + d.k; w.z = 0.5; rate = 14; break; }
      case 'warn': case 'strike': {
        const go = d.act === 'strike', from = v.dangers.find((x) => x.kind === d.doing && x.state !== 'over')?.from ?? d.dir;
        if (d.doing === 'tail') { mood = 'idle'; w.yaw = go ? 0.5 * from : -0.42 * from; w.roll = go ? 0.1 * from : -0.12 * from; w.x = go ? -0.4 * from : 0.5 * from; w.y = -0.15; rate = go ? 9 : 4; break; }
        mood = go ? 'strike' : 'windup'; fire(d.doing === 'coal' ? 90 : 0); if (!go) k = Math.min(0.97, d.k);
        if (d.doing === 'wave') { w.pitch = go ? 0.66 : 0.74; w.y = -0.35; w.z = go ? -1.2 : -1.9; rate = 9; } else if (d.doing === 'coal') { w.pitch = go ? 0.12 : -0.05; w.z = go ? 0.4 : -0.3; if (go && d.since > 0.35) mood = 'idle'; } else { w.pitch = go ? 0.1 : -0.3; w.y = go ? 0 : 0.45; w.z = go ? 0.5 : -0.2; w.swell = go ? 0 : 0.13; rate = go ? 14 : 8; } break;
      }
      case 'laugh': mood = 'laugh'; break;
      case 'struck': mood = 'blocked'; w.z = -0.7; w.pitch = -0.12; rate = 12; break;
      case 'dizzy': mood = d.hurt.since < 170 ? 'cut' : 'dizzy'; w.pitch = 0.2; w.y = -0.75; w.z = d.hurt.since < 170 ? 0.7 : 1.1; if (mood === 'cut') { w.roll = 0.09 * (o.cut % 2 ? 1 : -1); rate = 18; } break;
      case 'tired': mood = 'defeated'; w.x = 4.7 * this.hand; w.z = 0.4; w.yaw = -0.42 * this.hand; rate = 2.2; break;
      case 'friend': mood = 'defeated'; w.x = 4.4 * this.hand; w.z = 0.9; w.yaw = -0.3 * this.hand; w.y = 0.22 * Math.abs(Math.sin(v.time * 3.2)); rate = 5; break;
    }
    if (mood !== this.mood) { this.at = v.time; this.mood = mood; } if (mood !== 'intro') since = (v.time - this.at) * 1000;
    o.mood = mood; o.since = since; o.k = k; o.attack = mood === 'windup' || mood === 'strike' ? a : null; for (const n in w) { const i = n as keyof Lean; this.lean[i] = damp(this.lean[i], w[i], rate, dt); }
  }
}
