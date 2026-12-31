/** Views without the rules: one moment of the game again and again, answered well. Only for looking (dragon-look.html). */
import { ARC, COAL_R, FIRE, KEYS, LANE, PLACE } from '../tuning.ts';
import type { Danger, DangerView, DragonAct, SunEvent, SunGameView, SunView } from '../types.ts';

export const MOMENTS = ['idle', 'serve', 'in', 'out', 'lob', 'coal', 'wave', 'tail', 'fire', 'twin', 'past', 'struck', 'dizzy', 'great', 'won'] as const;
export type Moment = typeof MOMENTS[number];
export interface FakeOptions { /** he does nothing */ still: boolean; from: -1 | 1; lane: number; freed: number; deg: number }
const ease = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const WARN = 1.0, WAY: Record<Danger, number> = { coal: 0.95, wave: 0.75, tail: 0.42, fire: 0.32 };
export class FakeGame {
  readonly view: SunGameView; private told = new Set<string>(); private readonly m = PLACE.mouth;
  constructor(readonly at: Moment, readonly o: FakeOptions) {
    const gone = at === 'great' || at === 'won' ? 50 : o.freed;
    this.view = { now: 0, time: 0, pace: 1, state: at === 'won' ? 'won' : 'play', why: null, phase: gone > 32 ? 2 : gone > 14 ? 1 : 0, hero: { x: 0, y: 0, z: 0, yaw: Math.PI, act: 'move', since: 9, k: 0, dir: 1, shield: false, riposte: null, degrees: o.deg, hearts: 5, maxHearts: 5, safe: false, lean: 0 },
      dragon: { ...PLACE.dragon, act: 'idle', since: 0, k: 0, doing: null, dir: 1, hurt: { since: 9999, power: 0 } }, suns: [], dangers: [], rally: null, got: gone, need: 14, freed: gone, all: 50, open: null, great: null, hint: null, sword: null, stats: { seconds: 0, returns: 0, perfect: 0, best: 0, evaded: 0, missed: 0, heartsLost: 0, retries: 0 } };
  }
  private act(a: DragonAct, since: number, long: number) { const d = this.view.dragon; d.act = a; d.since = since; d.k = Math.max(0, Math.min(1, since / long)); }
  private sun(id: number, state: SunView['state'], k: number, long: number, lob = false, hits = 0, x = 0): SunView {
    const { m } = this, s = PLACE.strike, c = PLACE.chest; let p = { ...m } as { x: number; y: number; z: number }; const arc = (a: typeof p, b: typeof p, up: number) => { p = { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) + up * 4 * k * (1 - k), z: mix(a.z, b.z, k) }; }, hit = { x, y: s.y, z: s.z };
    if (state === 'in') arc(m, hit, lob ? ARC.lob : 0.8); else if (state === 'out') arc(hit, m, 0.5); else if (state === 'final') arc(hit, c, 0.2); else if (state === 'past') arc(hit, { x: 1.6, y: 2.8, z: 2.4 }, 0);
    return { id, ...p, state, since: k * long, k, left: state === 'in' ? (1 - k) * long : state === 'serve' ? (1 - k) * long + 1.45 : 0, lob, hits };
  }
  tick(dt: number): SunEvent[] {
    const v = this.view, h = v.hero, o = this.o, out: SunEvent[] = [], once = (n: string, ...e: SunEvent[]) => { if (!this.told.has(n)) { this.told.add(n); out.push(...e); return true; } return false; };
    v.time += dt; v.now += dt * 1000; v.dragon.hurt.since += dt * 1000; const t = v.time, fly = KEYS.fly[0]; v.suns = []; v.dangers = []; v.open = null; h.act = 'move'; h.since = t; h.shield = false; h.y = 0; this.act('idle', t, 1); v.dragon.doing = null;
    switch (this.at) {
      case 'idle': break;
      case 'serve': this.act('serve', t, 0.9); v.suns = [this.sun(1, 'serve', Math.min(1, t / 0.9), 0.9)]; break;
      case 'in': case 'out': case 'lob': case 'twin': case 'past': case 'struck': {
        const lob = this.at === 'lob', long = lob ? 2.4 : fly, last = this.at === 'struck', miss = this.at === 'past' || o.still, hits = lob ? 2 : last ? 4 : 1; this.act('bat', t, 0.5);
        const one = (id: number, u: number, x: number) => { if (u < 0) return; if (u < long) { v.suns = [...v.suns, this.sun(id, 'in', u / long, long, lob, hits, x)]; if (u > long - 0.3 && !miss) { h.act = 'slash'; h.riposte = 'return'; h.degrees = id % 2 ? o.deg : 180 - o.deg; h.since = 0.14 * (u - long + 0.3) / 0.3; once(`s${id}`, { type: 'slash', degrees: id % 2 ? o.deg : 180 - o.deg }); } } else if (u < long + 0.75) { const s = u - long; if (s < 0.22 && !miss) { h.act = 'slash'; h.riposte = 'return'; h.since = 0.14 + s; } if (once(`r${id}`, miss ? { type: 'miss', id } : { type: 'return', id, perfect: id === 1, n: 2, last })) this.act('idle', 0, 1); v.suns = [...v.suns, this.sun(id, miss ? 'past' : last ? 'final' : 'out', s / 0.75, 0.75, false, hits + 1)]; if (miss) this.act('laugh', s, 1); }
          else if (last) { once('hit', { type: 'struck', id }); this.act('struck', u - long - 0.75, 0.7); } };
        one(1, t, this.at === 'twin' ? -0.3 : 0); if (this.at === 'twin') one(2, t - KEYS.twin, 0.3); break;
      }
      case 'coal': case 'wave': case 'tail': case 'fire': {
        const kind = this.at, way = WAY[kind], land = WARN + way, s = t - land, d: DangerView = { id: 3, kind, state: t < WARN ? 'warn' : s < (kind === 'fire' ? FIRE.burn : 0.1) ? 'come' : 'over', since: 0, k: 0, left: land - t, x: 0, y: 0, z: 0, lane: o.lane, from: o.from, evaded: s > 0 ? !o.still : null };
        const k = Math.max(0, (t - WARN) / way), begin = d.state === 'warn' ? 0 : d.state === 'come' ? WARN : land; d.since = t - begin; d.k = d.state === 'warn' ? t / WARN : Math.min(1, k); once('w', { type: 'warn', id: 3, kind, seconds: land }); if (t >= WARN) once('c', { type: 'come', id: 3, kind }); if (s >= 0) once('t', { type: 'touch', id: 3, kind });
        if (kind === 'coal') { d.x = o.lane * LANE; d.y = COAL_R + (d.state === 'warn' ? 1.6 * (1 - ease((d.k - 0.6) / 0.4)) : 0); d.z = d.state === 'warn' ? -6.6 : mix(-6.6, 0, k); } if (kind === 'wave') d.z = d.state === 'warn' ? -6.2 : mix(-6.2, 0, k); if (kind === 'tail') { d.x = o.from * mix(6.5, 0, k); d.y = 1.75; } if (kind === 'fire') { d.z = mix(-6, -0.8, Math.min(1, k)); d.y = 1.2; }
        v.dangers = d.state === 'over' && s > 0.6 ? [] : [d]; v.dragon.doing = kind; if (d.state === 'warn') this.act('warn', t, WARN); else if (s < (kind === 'fire' ? FIRE.burn : 0.25)) this.act('strike', t - WARN, way); else { this.act('idle', s, 1); }
        if (!o.still) {
          if (kind === 'coal') { h.x = o.lane === 1 ? 0 : LANE; if (o.lane < 0) h.x = 0; const u = (s + 0.42) / 0.3; if (u < 1) { const to = h.x, fr = o.lane * LANE; h.x = u < 0 ? fr : mix(fr, to, ease(u)); h.dir = to > fr ? 1 : -1; if (u >= 0) { h.act = 'dash'; h.since = u * 0.3; h.k = u; once('d', { type: 'dash', dir: h.dir }); } } }
          if (kind === 'wave') { const u = (s + 0.36) / 0.72; if (u >= 0 && u < 1) { h.act = 'jump'; h.since = u * 0.72; h.k = u; h.y = 1.35 * 4 * u * (1 - u); once('j', { type: 'jump' }); } }
          if (kind === 'tail' && s > -0.3 && s < 0.35) { h.act = 'duck'; h.since = s + 0.3; h.k = 1; once('k', { type: 'duck' }); } if (kind === 'fire' && s > -0.5 && s < FIRE.burn + 0.1) { h.shield = true; once('h', { type: 'shield', on: true }); }
          if (s > 0) once('e', { type: 'evade', kind, perfect: false });
        } else { h.x = o.lane * LANE * (kind === 'coal' ? 1 : 0); if (s > 0 && s < 0.5) { h.act = 'hurt'; h.since = s; h.k = s / 0.5; once('u', { type: 'hurt', kind, hearts: 4 }); } } break;
      }
      case 'dizzy': {
        const run = ease(t / 0.35); h.z = PLACE.near * run; v.open = Math.max(0, 2.6 - t); this.act('dizzy', t, 2.6); once('o', { type: 'open', seconds: 2.6 }); const n = Math.floor((t - 0.45) / 0.3), u = (t - 0.45) % 0.3;
        if (t > 0.45 && n < 6) { h.act = 'slash'; h.since = u; h.k = u / 0.27; h.degrees = n % 2 ? 180 - o.deg : o.deg; once(`s${n}`, { type: 'slash', degrees: h.degrees }); if (u >= 0.09 && once(`h${n}`, { type: 'hit', power: 0.5, n: n + 1 }, { type: 'free', n: n + 1 })) { v.dragon.hurt = { since: 0, power: 0.5 }; v.freed++; v.got++; } } break;
      }
      case 'great': { const lift = ease((t - 0.7) / 1.4); this.act('tired', t, 1); v.great = { lift, ready: lift >= 1 }; once('g', { type: 'great' }); if (t > 0.6) { h.act = 'raise'; h.since = t - 0.6; h.k = Math.min(1, h.since / 1.2); once('r', { type: 'raise' }); } break; }
      case 'won': { const start = 0.8; if (t < start) { v.state = 'play'; this.act('tired', t + 3, 1); v.great = { lift: 1, ready: true }; h.act = 'raise'; h.k = 1; h.since = t + 2; } else { v.state = 'won'; v.great = null; this.act('friend', t - start, 1); if (t < start + 0.6) { h.act = 'special'; h.since = t - start; h.k = h.since / 0.6; } else { h.act = 'won'; h.since = t - start - 0.6; h.k = 0; } if (t > start + 0.24) once('l', { type: 'launch' }, { type: 'won' }); } break; }
    }
    return out;
  }
}
