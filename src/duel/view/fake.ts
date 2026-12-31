/** Views without the rules: one moment of the duel on a clock, answered well. Only for looking (duel-look.html). `rush` is how the names of the moments are written: act + what, "0claw", "1wave", "2breath". */
import { ARRIVE, BREATH, COAL_R, FALL, KEYS, LANE, LEAP, NEED, PLACE, PLATE_SIDE, PLATES, REACH, STAGE } from '../tuning.ts';
import type { Act, Answer, Attack, AttackView, Blow, DragonAct, DuelEvent, DuelView } from '../types.ts';

export interface FakeOptions { /** he does nothing */ still: boolean; from: -1 | 1; lane: -1 | 0 | 1; /** the plate that opens after a claw, breath ... */ plate: number; deg: number }
const mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, clamp = (x: number) => Math.max(0, Math.min(1, x));
const WHATS = ['idle', 'arrive', 'claw', 'coal', 'wave', 'tail', 'breath', 'sun', 'open', 'fall', 'great', 'won'];
export const LONG: Record<string, number> = { idle: 6, arrive: 4, claw: 5.6, coal: 3.6, wave: 3.2, tail: 3, breath: 5.8, sun: 5, open: 3.4, fall: 2.6, great: 4, won: 6 };
export class FakeGame {
  readonly view: DuelView; readonly what: string; private told = new Set<string>(); private readonly a: AttackView;
  constructor(at: string, readonly o: FakeOptions) {
    const act = Number(at[0]) as Act; this.what = at.slice(1); if (!WHATS.includes(this.what)) throw new Error(`moment ${at}?`);
    this.a = { id: 7, kind: this.what as Attack, stage: 'warn', since: 0, k: 0, left: 9, total: 1, from: o.from, lane: o.lane, nth: 1, of: 1, x: 0, y: 0, z: 0, answered: null, perfect: false };
    this.view = { now: 0, time: 0, pace: 1, state: 'play', why: null, act, hero: { x: 0, y: 0, z: 0, act: 'stand', since: 9, k: 0, dir: 1, shield: false, shieldFor: 0, degrees: o.deg, blow: null, heat: 0, lit: false, hearts: 5, maxHearts: 5, safe: false, lean: 0 },
      dragon: { act: 'idle', since: 0, k: 0, attack: null, chance: null, off: Math.min(7, o.plate), hurt: { since: 9999, power: 0, by: 'plate' } }, loose: [], got: 0, need: NEED[act], streak: 0, way: act === 1 ? 0.3 : 0, great: null, hint: null, sword: null, stats: { seconds: 0, exchanges: 0, parries: 0, perfect: 0, counters: 0, thrown: 0, evaded: 0, best: 0, heartsLost: 0, retries: 0 } };
  }
  private act(a: DragonAct, since: number, len: number) { const d = this.view.dragon; d.act = a; d.since = since; d.k = clamp(since / len); }
  tick(dt: number): DuelEvent[] {
    const v = this.view, h = v.hero, d = v.dragon, a = this.a, o = this.o, out: DuelEvent[] = [], once = (n: string, ...e: DuelEvent[]) => { if (!this.told.has(n)) { this.told.add(n); out.push(...e); return true; } return false; };
    v.time += dt; v.now += dt * 1000; d.hurt.since += dt * 1000; const t = v.time; d.attack = null; d.chance = null; v.great = null; h.act = 'stand'; h.since = t; h.shield = false; h.x = h.y = h.z = 0; h.blow = null; this.act('idle', t, 1);
    const w = this.what;
    if (w === 'arrive') this.act('arrive', t, ARRIVE[v.act]); else if (w === 'fall') { if (once('hit', { type: 'counter', what: 'core', plate: 3, power: 1 })) d.hurt = { since: 0, power: 1, by: 'core' }; this.act('fall', t, FALL); }
    else if (w === 'open') this.opening(t, once); else if (w === 'great') { const lift = ease((t - 0.8) / 1.4); this.act('tired', t, 1); v.great = { lift, ready: lift >= 1 }; if (t > 0.6) { h.act = 'raise'; h.since = t - 0.6; h.k = clamp(h.since / 1.2); once('r', { type: 'raise' }); } }
    else if (w === 'won') { v.state = 'won'; this.act('friend', t, 1); if (t < 0.6) { h.act = 'slash'; h.since = t; h.k = t / 0.6; } else { h.act = 'won'; h.since = t - 0.6; } if (t > 0.2) once('l', { type: 'launch' }, { type: 'won' }); }
    else if (w !== 'idle') {
      const kind = w as Attack, warn = KEYS.warn[0], way = KEYS.way[kind], land = warn + way, s = t - land, long = kind === 'breath' ? BREATH.burn : 0.06, u = clamp((t - warn) / way); a.total = land; a.left = land - t; a.stage = t < warn ? 'warn' : s < 0 ? 'come' : s < long ? 'now' : 'over'; a.since = a.stage === 'warn' ? t : a.stage === 'come' ? t - warn : a.stage === 'now' ? s : s - long; a.k = clamp(a.since / (a.stage === 'warn' ? warn : a.stage === 'come' ? way : a.stage === 'now' ? long : 0.5)); once('w', { type: 'warn', id: 7, kind, seconds: land, from: o.from, nth: 1, of: 1 }); if (t >= warn) once('c', { type: 'come', id: 7, kind }); if (s >= 0) once('t', { type: 'touch', id: 7, kind });
      a.x = 0; a.y = 1.3; a.z = -1; if (kind === 'coal') { a.x = o.lane * LANE * clamp(u * 2.5); a.y = COAL_R; a.z = s > 0 ? s * 11 : mix(PLACE.coal.z, 0, u); } if (kind === 'wave') { a.y = 0; a.z = s > 0 ? s * 9 : mix(PLACE.wave.z, 0, u); } if (kind === 'sun') { a.x = mix(1.5, 0, u); a.y = mix(PLACE.sun.y, 1.3, u); a.z = mix(PLACE.sun.z, -1, u); } if (kind === 'tail') { a.y = 1.75; a.z = 0; }
      if (s > -0.02) a.answered = o.still ? 'none' : ({ claw: 'strike', coal: 'side', wave: 'jump', tail: 'duck', breath: 'shield', sun: 'strike' } as const)[kind];
      const done = s > long + (kind === 'claw' || kind === 'sun' ? 0 : 0.35); d.attack = s < long + 0.6 ? a : null; if (!done) this.act('attack', t, land + long);
      if (o.still) { h.x = kind === 'coal' ? o.lane * LANE : 0; if (s > 0 && s < 0.5) { h.act = 'hurt'; h.since = s; h.k = s / 0.5; once('u', { type: 'hurt', kind, hearts: 4 }); } if (done) this.act('recover', s, STAGE.laugh); return out; }
      if (kind === 'claw' || kind === 'sun') { if (s > -0.1 && s < 0.2) { h.act = 'slash'; h.since = s + 0.1; h.k = h.since / 0.3; h.blow = kind === 'sun' ? 'sun' : 'parry'; h.degrees = o.from > 0 ? 20 : 160; once('s', { type: 'slash', degrees: h.degrees }); } if (s >= 0 && once('p', kind === 'claw' ? { type: 'parry', from: o.from, perfect: true } : { type: 'counter', what: 'sun', plate: 7, power: 1 })) d.hurt = { since: 0, power: 0.6, by: 'parry' }; }
      if (kind === 'coal') { const q = (s + 0.55) / 0.3; h.x = o.lane * LANE + (o.lane === 1 ? -1 : 1) * LANE * ease(q); h.dir = o.lane === 1 ? -1 : 1; if (q > 0 && q < 1) { h.act = 'dash'; h.since = q * 0.3; h.k = q; once('d', { type: 'dash', dir: h.dir }); } }
      if (kind === 'wave') { const q = (s + 0.36) / 0.72; if (q > 0 && q < 1) { h.act = 'jump'; h.since = q * 0.72; h.k = q; h.y = 1.35 * 4 * q * (1 - q); once('j', { type: 'jump' }); } } if (kind === 'tail' && s > -0.45 && s < 0.35) { h.act = 'duck'; h.since = s + 0.45; h.k = 1; once('k', { type: 'duck' }); }
      if (kind === 'breath') { if (s > -0.6 && s < long + 0.15) { h.shield = true; h.shieldFor = s + 0.6; once('h', { type: 'shield', on: true }); } h.heat = clamp(s / long); h.lit = s > long && s < long + 3; if (s > 0) once('b', { type: 'block' }); if (h.lit) once('l', { type: 'lit' }); }
      if (s > 0 && kind !== 'claw') once('e', { type: 'evade', kind, answer: a.answered as Answer, perfect: false }); if (done) { const x = s - long - (kind === 'claw' ? 0 : 0.35); if (kind === 'claw' || kind === 'breath') { if (x < STAGE.thrown) this.act('thrown', x, STAGE.thrown); else this.opening(x - STAGE.thrown, once); } else this.act('recover', x, 1); }
    }
    return out;
  }
  /** The plate stands open; after half a second he takes it. */
  private opening(x: number, once: (n: string, ...e: DuelEvent[]) => boolean) {
    const v = this.view, h = v.hero, d = v.dragon, plate = v.act === 2 ? 8 : this.o.plate, what: Blow = v.act === 2 ? 'throw' : 'plate', side = (PLATE_SIDE[plate] || this.o.from) as -1 | 1, len = KEYS.open, go = 0.62, land = go + LEAP.out; void PLATES;
    if (x < land) { this.act('open', x, len); d.chance = { what, plate, side, left: len - x, k: 1 - x / len }; once('o', { type: 'open', what, plate, side, seconds: len }); } else { if (once('blow', { type: 'counter', what, plate, power: 0.8 })) { d.hurt = { since: 0, power: 0.8, by: what }; d.off = Math.max(d.off, Math.min(7, plate + 1)); h.lit = false; } if (x < land + STAGE.hurt) this.act('hurt', x - land, STAGE.hurt); else this.act('idle', x - land - STAGE.hurt, 1); }
    const y = x - go, back = LEAP.out + LEAP.stay; if (y > 0 && y < back + LEAP.back) { const k = ease(y < LEAP.out ? y / LEAP.out : y < back ? 1 : 1 - (y - back) / LEAP.back); h.act = 'counter'; h.since = y; h.k = y / (back + LEAP.back); h.blow = what; h.z = (what === 'throw' ? REACH.throwZ : REACH.z) * k; h.y = what === 'throw' ? 0 : REACH.y * k; h.degrees = side > 0 ? 25 : 155; once('s', { type: 'slash', degrees: h.degrees }); }
  }
}
