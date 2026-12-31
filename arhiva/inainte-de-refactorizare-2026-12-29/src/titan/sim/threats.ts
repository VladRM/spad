/**
 * Everything that can hurt, as real shapes on the plate, and the fair judgement of a player seen by a camera.
 * A shape that touches the hero makes a Contact. It is judged by where the BODY was at that moment, and damage waits a little for late samples.
 */
import { HERO, MASTS, PLATE, TAIL_Y } from '../frame.ts';
import type { MastId, Side, Threat, ThreatId } from '../types.ts';
import { FEEL, FINAL, HINT, INPUT, MAST, SHIELD, SLASH, STORM, THREAT as T } from './tuning.ts';
import { clamp, easeOut, towards } from '../../act/sim/util.ts';
import type { World } from './world.ts';

export type Outcome = 'evaded' | 'cut' | 'steal' | 'reflect' | 'shield' | 'hurt';
export interface Item {
  v: Threat; /** seconds and length of the present stage */ t: number; len: number;
  /** It has touched, passed or been answered: harmless. */
  done: boolean; dead: boolean; /** the word was shown for it */ told: boolean;
  /** Direction of travel; second spot of a pair: offset from the hero, no praise of its own. */
  dir: -1 | 1; dx: number;
  /** Flea: from, to. */
  fx: number; tx: number;
}
interface Contact { item: Item; at: number; /** the hero and his last dash at that moment */ x: number; y: number; dash: number; dashed: number; /** game seconds since his last jump and blow began */ jump: number; blow: number }
export interface Options { mast?: MastId; side?: Side; dx?: number }
const hitTime = { crate: 9, wave: (T.wave.to - T.wave.from) / T.wave.speed, tail: T.tail.time, flea: T.flea.flight };
/** Seconds a crate needs for a way of `d` when it already has the speed `u` and he slides `away` before it. */
const slide = (d: number, u = 0, away = 0) => { const v = T.crate.speed - away, g = T.crate.grip; u -= away; const s = (v * v - u * u) / 2 / g; return d <= 0 ? 0 : d < s ? (Math.sqrt(u * u + 2 * g * d) - u) / g : (v - u) / g + (d - s) / v; };
const touchCrate = T.crate.size / 2 + T.body;

export class Threats {
  readonly list: Threat[] = []; readonly items: Item[] = [];
  private waiting: Contact[] = []; private id = 0;
  /** How the last falling mast ended; the course of the game takes it away. */
  fallen: Outcome | null = null;
  private readonly w: World;
  constructor(w: World) { this.w = w; }

  // ───────────── beginning
  /** Seconds from begin() to the touch, for a hero who stays where he is. */
  lead(kind: ThreatId, side: Side) {
    const warn = this.w.director.warning(kind), x = this.w.hero.x, s = side === 'R' ? 1 : -1;
    return warn + (kind === 'crate' ? slide(T.crate.from - s * x - touchCrate, 0, 0.5) : kind === 'wave' ? -T.wave.from / T.wave.speed : kind === 'tail' ? T.tail.time * (T.tail.from - s * x) / T.tail.from / 2 : kind === 'flea' ? T.flea.flight : 0);
  }
  begin(kind: ThreatId, o: Options = {}) {
    const w = this.w, h = w.hero, len = w.director.warning(kind), side = o.side ?? 'R', s = side === 'R' ? 1 : -1, id = ++this.id, base = { id, stage: 'warn' as const, k: 0, left: len };
    let v: Threat, dir: -1 | 1 = s === 1 ? -1 : 1, fx = 0;
    if (kind === 'zap') v = { ...base, kind, mast: o.mast ?? 'A', x: h.x + (o.dx ?? 0), r: T.zapR, locked: false };
    else if (kind === 'crate') v = { ...base, kind, x: s * T.crate.from, v: 0, size: T.crate.size, spin: 0 };
    else if (kind === 'wave') v = { ...base, kind, z: T.wave.from, h: T.wave.h, side };
    else if (kind === 'tail') v = { ...base, kind, side, x: s * T.tail.from, y: TAIL_Y };
    else if (kind === 'flea') {
      // No room beyond him: it climbs up on the other side.
      const at = Math.abs(h.x + s * T.flea.dx) > T.flea.max ? -s : s; fx = h.x + at * T.flea.dx; dir = at === 1 ? -1 : 1; v = { ...base, kind, x: at * PLATE.half, y: 0, z: T.flea.z, from: at === 1 ? 'R' : 'L' };
    } else v = { ...base, kind: 'fall', mast: o.mast ?? 'A', x: h.x, angle: 0, half: T.fall.half };
    const item: Item = { v, t: 0, len, done: false, dead: false, told: w.director.tells(kind), dir, dx: o.dx ?? 0, fx, tx: 0 };
    this.items.push(item); this.list.push(v); if (kind === 'fall') this.fallen = null;
    w.emit({ type: 'warn', threat: kind, id, seconds: this.due(item), side: v.kind === 'flea' ? v.from : kind === 'zap' ? (MASTS[o.mast ?? 'A'].x < 0 ? 'L' : 'R') : side, x: 'x' in v ? v.x : 0 });
    return item;
  }

  // ───────────── time
  step(dt: number) {
    if (!dt) return; const w = this.w, h = w.hero;
    for (let i = 0; i < this.items.length; i++) {
      const q = this.items[i], v = q.v; q.t += dt;
      if (v.stage === 'after') {
        if (v.kind === 'crate') { this.roll(q, dt); if (Math.abs(v.x) > PLATE.half + 1.5) q.dead = true; }
        else if (v.kind === 'wave') { v.z += T.wave.speed * dt; if (v.z > T.wave.to) q.dead = true; }
        else if (v.kind === 'tail') { v.x += q.dir * 2 * T.tail.from / T.tail.time * dt; if (q.t > q.len) q.dead = true; }
        else if (v.kind === 'flea') { v.x += q.dir * 6 * dt; v.y += (1.5 - 7 * q.t) * dt; v.z += 4 * dt; if (q.t > q.len) q.dead = true; }
        else if (q.t > q.len) { q.dead = true; if (v.kind === 'fall') this.fallen ??= 'evaded'; }
        continue;
      }
      if (v.stage === 'warn') this.warn(q); else this.hit(q, dt);
    }
    if (h.blow.n && h.blow.t < SLASH.active) this.blade();
    this.sweep();
  }
  private go(q: Item, stage: 'hit' | 'after', len: number) { q.v.stage = stage; q.t = 0; q.len = len; }
  private warn(q: Item) {
    const w = this.w, h = w.hero, v = q.v, left = q.len - q.t;
    if (v.kind === 'zap') {
      if (!v.locked) {
        v.x = h.x + q.dx;
        // Who answers the word at once is not followed any more.
        if (left <= T.lock || (q.told && this.calls(q) && h.dash.t < 0.05)) { v.locked = true; w.emit({ type: 'lock', id: v.id }); }
      }
      if (left <= 0) { v.locked = true; this.go(q, 'hit', T.zapHit); w.emit({ type: 'strike', threat: 'zap', id: v.id, x: v.x, z: 0 }); this.touch(q); }
    } else if (v.kind === 'flea') {
      // Over the edge, then it sits and wags; never where he has run to meanwhile.
      const k = clamp(q.t / 0.55); v.x = -q.dir * PLATE.half + (q.fx + q.dir * PLATE.half) * easeOut(k); v.y = 1.6 * k * (1 - k) * 2;
      if (left <= 0) { q.fx = v.x; q.tx = h.x; q.dir = q.tx >= v.x ? 1 : -1; this.go(q, 'hit', T.flea.flight); }
    } else if (v.kind === 'fall') {
      const k = clamp((q.t - T.fall.crack) / (q.len - T.fall.crack)), last = v.mast === 'D', was = v.angle;
      v.angle = k * k; if (last) v.angle = Math.min(v.angle, FINAL.angle);
      if (v.angle < T.fall.lock || last) v.x = h.x; else if (was < T.fall.lock) w.emit({ type: 'lock', id: v.id });
      if (left <= 0 && !last) { v.angle = 1; this.go(q, 'hit', 0.2); w.emit({ type: 'strike', threat: 'fall', id: v.id, x: v.x, z: 0 }); this.touch(q); }
    } else if (left <= 0) {
      this.go(q, 'hit', hitTime[v.kind]);
      if (v.kind === 'wave') { w.emit({ type: 'footfall', side: v.side, power: 1 }); w.emit({ type: 'strike', threat: 'wave', id: v.id, x: 0, z: v.z }); }
    }
  }
  private hit(q: Item, dt: number) {
    const h = this.w.hero, v = q.v; let met = false;
    if (v.kind === 'crate') { this.roll(q, dt); met = (h.x - v.x) * q.dir <= touchCrate; }
    else if (v.kind === 'wave') { v.z += T.wave.speed * dt; met = v.z >= 0; }
    else if (v.kind === 'tail') { v.x += q.dir * 2 * T.tail.from / T.tail.time * dt; met = (h.x - v.x) * q.dir <= 0; }
    else if (v.kind === 'flea') { const k = clamp(q.t / q.len); v.x = q.fx + (q.tx - q.fx) * k; v.z = T.flea.z * (1 - k); v.y = T.flea.y * k + 4 * T.flea.top * k * (1 - k); met = k >= 1; }
    else met = q.t >= q.len; // lightning and a fallen mast have touched already
    if (!met || this.waiting.some(c => c.item === q)) return;
    if (!q.done) this.touch(q);
    if (!q.dead && !this.waiting.some(c => c.item === q)) this.go(q, 'after', T.after[v.kind]);
  }
  /** A crate drags its feet when it would arrive together with something else (he ran towards it). */
  private roll(q: Item, dt: number) {
    const v = q.v; if (v.kind !== 'crate') return; let top: number = T.crate.speed;
    if (!q.done) { const due = this.due(q); for (const o of this.items) if (o !== q && !o.done && due > this.due(o) - 0.1 && due - this.due(o) < T.crate.apart) top = T.crate.slow; }
    v.v = q.dir * towards(Math.abs(v.v), top, T.crate.grip * (top < T.crate.speed ? 2 : 1) * dt); v.x += v.v * dt; v.spin += v.v * dt * 0.35;
  }
  private sweep() {
    let n = 0; for (const q of this.items) if (!q.dead) this.items[n++] = q; if (n === this.items.length) return;
    this.items.length = this.list.length = n; for (let i = 0; i < n; i++) this.list[i] = this.items[i].v;
  }
  clear() { this.items.length = this.list.length = this.waiting.length = 0; }
  /** Its mast was hit: the lightning never comes. */
  cancel(mast: MastId) {
    let any = false; for (const q of this.items) if (q.v.kind === 'zap' && q.v.mast === mast && q.v.stage === 'warn') any = q.dead = true;
    if (any) { this.waiting = this.waiting.filter(c => !c.item.dead); this.sweep(); } return any;
  }
  load(mast: MastId) { let k = 0; for (const q of this.items) if (q.v.kind === 'zap' && q.v.mast === mast && q.v.stage === 'warn') k = Math.max(k, clamp(q.t / q.len)); return k; }
  get stamping() { return this.items.some(q => q.v.kind === 'wave' && q.v.stage === 'warn'); }
  has(kind: ThreatId) { return this.items.some(q => q.v.kind === kind && !q.done); }

  // ───────────── the blade
  /** Cuts what is in reach. A blow has a side; there it reaches farther. */
  blade() {
    const h = this.w.hero, b = h.blow, side = Math.cos(b.degrees * Math.PI / 180); if (h.mode !== 'play') return;
    for (let i = 0; i < this.items.length; i++) {
      const q = this.items[i], v = q.v; if (q.done || q.dead) continue;
      if (v.kind === 'fall') { if (v.stage === 'warn' && v.angle >= T.fall.cut) { this.cut(q, b.degrees); i--; } continue; }
      if (v.kind !== 'crate' && v.kind !== 'flea') continue;
      const dx = v.x - h.x, far = v.kind === 'flea' ? Math.hypot(dx, v.z) : Math.abs(dx) - v.size / 2, reach = Math.abs(side) < SLASH.steep || side * dx > 0 ? SLASH.reach : SLASH.back;
      if (far <= reach) { this.cut(q, b.degrees); i--; }
    }
  }
  private cut(q: Item, degrees: number) {
    const w = this.w, v = q.v; if (v.kind !== 'crate' && v.kind !== 'flea' && v.kind !== 'fall') return;
    q.done = q.dead = true; this.waiting = this.waiting.filter(c => c.item !== q); w.combo++; w.stats.cuts++; w.stats.best = Math.max(w.stats.best, w.combo);
    const at = v.kind === 'fall' ? { x: v.x, y: 2.2, z: -1 } : v.kind === 'flea' ? { x: v.x, y: v.y + 0.35, z: v.z } : { x: v.x, y: v.size * 0.55, z: 0 };
    w.emit({ type: 'cut', what: v.kind === 'fall' ? 'mast' : v.kind, id: v.id, ...(v.kind === 'fall' ? { mast: v.mast } : {}), degrees, ...at, combo: w.combo });
    if (v.kind === 'fall') { this.fallen = 'cut'; w.stop(FEEL.stopFall); w.slow(v.mast === 'D' ? FEEL.last : FEEL.felled); }
    else { w.stop(FEEL.stopCut); w.storm.gain(STORM.cut); w.director.evaded(false); }
    this.sweep();
  }
  /** The last mast, when the player does something else, or nothing, for too long. */
  finish(degrees: number) { const q = this.items.find(q => q.v.kind === 'fall'); if (q) this.cut(q, degrees); }

  // ───────────── the fair judgement
  private touch(q: Item) {
    const w = this.w, h = w.hero; q.done = true;
    if (h.safe > 0 || !w.live) return;
    this.waiting.push({ item: q, at: w.real, x: h.x, y: h.y, dash: h.dash.no, dashed: h.dashed, jump: h.jump.t, blow: h.blow.t }); this.resolve();
  }
  /** A touch waits for its judgement. */
  get doubt() { return this.waiting.length > 0; }
  /** Called for every sample and every step: settles what is clear, gives the rest a little time. */
  resolve() {
    if (!this.waiting.length) return;
    const w = this.w, wait = w.camera ? INPUT.graceMs : INPUT.graceKeysMs;
    for (let i = 0; i < this.waiting.length; i++) {
      const c = this.waiting[i], r = this.judge(c);
      if (r === 'hurt' && w.real - c.at < wait) continue;
      this.waiting.splice(i--, 1);
      if (w.hero.safe > 0) continue;
      this.settle(c.item, r, this.last >= c.at - 280);
      if (!w.live) return;
    }
  }
  /** Real ms at which the saving move began. */
  private last = 0;
  private judge(c: Contact): Outcome {
    const h = this.w.hero, v = c.item.v, late = c.at + INPUT.lateMs, d = h.dash; this.last = -Infinity;
    // Who does what the word says may be as early as the word. (Ages are taken in real or in game time: slow motion stretches a move, too.)
    const soon = c.item.told ? HINT.lead : 0;
    // Where the body was: the game shows a dash later than it happened.
    const did = d.no === c.dash ? c.dashed : 0, could = d.began <= late ? easeOut((late - d.began) / 1000 / HERO.dashTime) : 0, x = c.x + d.dir * HERO.dash * Math.max(0, could - did);
    const aside = v.kind === 'zap' ? Math.abs(x - v.x) > v.r + T.body : v.kind === 'fall' ? Math.abs(x - v.x) > v.half + T.body : v.kind === 'flea' ? Math.abs(x - c.item.tx) > T.flea.r + T.body : false;
    if (aside) { this.last = d.began; return 'evaded'; }
    if (v.kind === 'crate' || v.kind === 'wave') {
      const j = h.jump, long = HERO.airtime + 0.06 + soon; if ((j.began <= late && (c.at - j.began <= long * 1000 || c.jump <= long)) || c.y > (v.kind === 'wave' ? v.h : v.size * T.crate.clear)) { this.last = j.began; return 'evaded'; }
    }
    if (v.kind === 'tail') { const u = h.duck; if (u.from <= late && c.at <= u.to + INPUT.duckKeepMs) { this.last = u.from; return 'evaded'; } return 'hurt'; }
    if (v.kind === 'crate' || v.kind === 'flea' || v.kind === 'fall') { const b = h.blow, long = SLASH.earlyMs / 1000 + soon; if (b.began <= late && (c.at - b.began <= long * 1000 || c.blow <= long)) return 'cut'; }
    const s = h.shield, r = h.raise;
    // A tired shield that is only held on to does not save him; one crossed just now does.
    const firm = s.energy > SHIELD.firm || c.at - s.edge < SHIELD.reflectMs;
    if (v.kind === 'zap' && r.empty && r.from <= late && c.at <= r.to + INPUT.raiseKeepMs && c.at - r.from <= STORM.stealMs) return 'steal';
    if ((v.kind === 'zap' || v.kind === 'flea') && firm && s.from <= late && c.at <= s.to + INPUT.shieldKeepMs) return v.kind === 'zap' && c.at - s.edge <= SHIELD.reflectMs && s.edge <= late ? 'reflect' : 'shield';
    return 'hurt';
  }
  private settle(q: Item, r: Outcome, perfect: boolean) {
    const w = this.w, h = w.hero, v = q.v, threat = v.kind;
    if (r === 'cut') { this.cut(q, h.blow.degrees); return; }
    if (threat === 'fall') this.fallen = r;
    if (r === 'evaded') {
      if (q.dx) return;
      w.emit({ type: 'evade', threat, perfect }); w.director.evaded(perfect);
      if (perfect) { w.stats.perfect++; w.storm.gain(STORM.perfect); w.slow(FEEL.perfect); }
    } else if (r === 'steal') { if (v.kind === 'zap') w.storm.steal(v.mast); w.director.evaded(true); }
    else if (r === 'reflect') {
      h.spend(SHIELD.back); w.stats.reflected++; w.slow(FEEL.reflect); w.director.evaded(true);
      if (v.kind === 'zap') { w.emit({ type: 'reflect', mast: v.mast }); w.masts.hit(v.mast, MAST.reflect, 1, false); }
    } else if (r === 'shield') { h.spend(SHIELD.cost[threat] ?? 0.4); w.emit({ type: 'absorb', threat, energy: h.shield.energy }); w.director.evaded(false); if (v.kind === 'flea') q.dir = -q.dir as -1 | 1; }
    else {
      const spare = threat === 'fall' && h.hearts <= 1;
      if (!spare) w.stats.heartsLost++; w.combo = 0; w.stop(FEEL.stopHurt); w.slow(FEEL.hurt); w.emit({ type: 'hurt', threat, hearts: h.hearts - (spare ? 0 : 1) }); w.director.hurt(threat); h.hurt(spare);
    }
  }

  // ───────────── what is to be done
  /** Seconds until it touches him where he stands; a little less than 0 when it is there. */
  due(q: Item): number {
    const h = this.w.hero, v = q.v; if (q.done) return Infinity;
    const left = v.stage === 'warn' ? q.len - q.t : 0;
    if (v.kind === 'crate') { const d = (h.x - v.x) * q.dir - touchCrate; return v.stage === 'warn' ? left + slide(d) : slide(d, Math.abs(v.v), h.slip * q.dir); }
    if (v.kind === 'wave') return left - v.z / T.wave.speed;
    if (v.kind === 'tail') return left + (h.x - v.x) * q.dir / (2 * T.tail.from / T.tail.time);
    if (v.kind === 'flea') return v.stage === 'warn' ? left + T.flea.flight : q.len - q.t;
    return left;
  }
  /** Seconds until the next touch of anything. */
  get soonest() { let s = Infinity; for (const q of this.items) s = Math.min(s, this.due(q)); return s; }
  /** It is time for the word: whoever does what it says, as soon as he has read it, is safe. */
  calls(q: Item) {
    const v = q.v; if (q.done) return false;
    if (v.kind === 'fall') return v.angle >= T.fall.cut;
    return this.due(q) - (v.kind === 'wave' ? HERO.airtime : HINT.works[v.kind] ?? 0) <= HINT.lead;
  }
  write() { for (const q of this.items) { q.v.k = clamp(q.t / q.len); q.v.left = Math.max(0, q.len - q.t); } }
}
