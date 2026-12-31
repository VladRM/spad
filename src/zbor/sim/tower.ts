/**
 * Chapter 2, the Tower of the Sun (docs/ZBOR.md): down a round shaft behind the sun. Five stretches: floors, the fight for the sun, the clockwork, the last dive; `rise` is the scene after it.
 * The game (flight.ts) flies the hero, the shots and the flame; this one lays what stands in the shaft, moves the sun and the dragon, and says how far it is. All that stands has its place on z, laid at least 2.6 s ahead.
 * Taught step by step: the first hole is huge and straight ahead, then they wander, then they come while he fights. Lights on the molten rim and a stronger surge for whoever dares; the middle is always safe.
 * What turns, turns with his way (`turn` = where it will be at his arrival - spin * seconds to go), so the gap is there however fast he comes.
 * +x is the LEFT of the screen; `turn` is as seen on the screen, 0 = level, 90 = upright.
 */
import { clamp } from '../../comun/util.ts';
import { BODYBOX, DRAGON, FALL, SHAFT, type Line, type Tempo } from '../tuning.ts';
import type { Block, Dragon, FlightEvent, FlightView, Flyer, Sun } from '../types.ts';
import { block, deck } from './course.ts';

type Side = -1 | 1;
type From = 'left' | 'right' | 'below';
type Stretch = NonNullable<FlightView['stretch']>;
export type Told = { key: string; kind: string; most: number; hint: FlightView['hint'] } | null;
/** What the game does for the tower. */
export interface Host {
  readonly T: Tempo; readonly body: boolean; /** retries of this chapter */ readonly again: number; readonly rnd: () => number; readonly f: Flyer; readonly d: Dragon; readonly sun: Sun;
  emit(e: FlightEvent): void; say(l: Line): void; mood(m: Dragon['mood']): void;
  /** Shown as soon as he is near enough. */ add(b: Block): void; light(x: number, y: number, z: number): void; cage(x: number, y: number, z: number): void;
  /** A hit that counts. */ touch(id: number, under: boolean): void; bump(id: number): void; /** a lost pup finds him again, if fewer than `most` are left */ friend(most: number): void; /** faster for a moment, and some light; 1.5 = close past the edge */ surge(k: number): void; jet(degrees: number, warn: number): void; burning(): boolean; slow(pace: number, ms: number): void;
}
const RAD = Math.PI / 180, lerp = (a: number, b: number, k: number) => a + (b - a) * k, smooth = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
/** Low he flies faster: so many seconds more behind a hole that asks for it, half as many before it. */
const DIVED = 0.25;
export const ofTower = (b: Block) => b.kind === 'floor' || b.kind === 'arm' || b.kind === 'gear' || b.kind === 'tail';

/** How far he is from touching something that turns (below 0: he does), when it stands at `turn`. */
export function clear(b: Block, x: number, y: number, turn: number): number {
  const rx = x - b.x, ry = y - b.y; if (b.kind === 'gear') return Math.hypot(rx, ry) - b.hx - BODYBOX.y;
  const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD); return Math.max(Math.abs(-rx * c + ry * s) - b.hx - BODYBOX.y, Math.abs(rx * s + ry * c) - b.hy - BODYBOX.y);
}
/** Does he fly clean through the hole? */
export const through = (b: Block, x: number, y: number, kind: number) => Math.hypot(x - b.x, y - b.y) <= b.hx - 0.35 + kind;

/** One piece of the clock: what turns, and the place where one gets through. `turn` = at his arrival. */
export interface Wheel { name: Clock; blocks: Block[]; x: number; y: number }
export type Clock = 'bar' | 'cross' | 'hand' | 'gear';
const CLOCK: readonly Clock[] = ['bar', 'cross', 'hand', 'gear'];
/** Draws until there is a wide gap that he can reach, that opens towards him, and that is not where he flies already. `reach` = units to the side he can make until then, `more` = so much thicker, and it turns faster and its gap is farther away, for somebody who has not touched anything yet. */
export function wheel(name: Clock | 'tail', rnd: () => number, z: number, from: number, reach: number, room: number, more = 0): Wheel {
  let best: Wheel | null = null, most = -Infinity; const s: Side = rnd() < 0.5 ? -1 : 1;
  for (let n = 0; n < 40; n++) {
    const a = rnd() * 180, way: Side = rnd() < 0.5 ? -1 : 1, q = rnd(), fast = way * (more ? 52 + 8 * q : 36 + 22 * q), slow = more ? 1 : 0.7, out: Block[] = [];
    const put = (kind: 'arm' | 'gear' | 'tail', x: number, y: number, hx: number, hy: number, turn: number, spin: number) => { const g = kind === 'gear' ? more : 0, b = block(kind, x, y, z, hx + g, hy + (g || more), kind === 'gear' ? 0.7 : 0.8, rnd()); b.turn = turn; b.spin = spin; out.push(b); };
    if (name === 'bar') put('arm', 0, 0.3, 10, 0.95, a, fast);
    else if (name === 'cross') { put('arm', 0, 0.3, 10, 0.7, a, fast * slow); put('arm', 0, 0.3, 10, 0.7, a + 90, fast * slow); }
    else if (name === 'hand') { put('gear', s * 5.6, 0.8, 2.6, 2.6, a, -fast); put('arm', s * 5.6, 0.8, 9.5, 0.9, a, fast); }
    else if (name === 'gear') { put('gear', s * 5.4, 0.2, 5.2, 5.2, a, fast * slow); put('arm', -s * 8.6, 0.6, 5.6, 0.8, a, -fast); }
    else put('tail', s * 9, 0.4, 15, 1, a, way * 50);
    const free = (x: number, dt: number) => Math.min(...out.map(b => clear(b, x, 0, b.turn! + b.spin! * dt)));
    if (n < 30 && free(from, 0) > 0.1) continue;
    for (let x = -6.5; x <= 6.5; x += 0.5) {
      const far = Math.abs(x - from), c = Math.min(free(x, -0.1), free(x, 0), free(x, 0.1)); if (far > reach) continue;
      const score = Math.min(c, room + (more ? 0.2 : 0.8)) * 2 + (free(x, 0.2) > free(x, -0.2) ? 1.2 : 0) + far * (more ? 0.2 : -0.08) + (c < room ? -8 : 0); if (score > most) { most = score; best = { name: name === 'tail' ? 'bar' : name, blocks: out, x, y: 0 }; }
    }
    if (n > 5 && most > 2 * room) break;
  }
  return best!;
}

interface Turner { b: Block; at: number }
interface Hall extends Block { melted?: boolean; met?: boolean; bumped?: boolean; close?: boolean; row?: boolean }
export class Tower {
  stretch: Stretch = 'floors'; gulp: NonNullable<FlightView['gulp']> | null = null; bottom: number | undefined; progress = 0; /** the sun waits over the water for the sword */ final = false;
  private readonly h: Host; private readonly v: number; private phase: 'floors' | 'burst' | 'gulp' | 'belly' | 'spit' | 'wait' | 'clock' | 'calm' | 'dive' | 'final' = 'floors'; private t = 0; /** which grab at the sun is next, 0..3 */ private nth = 0; private fails = 0; /** touches so far */ private slips = 0; private row = 0;
  private floors: Hall[] = []; private turners: Turner[] = []; private pieces: Hall[] = []; private line: { x: number; y: number; z: number }[] = []; /** where he ought to be at the last thing laid, and where that is */ private at = { x: 0, z: 0 }; private ducks = 0; private kinds: () => 'swing' | 'hug' | 'shift';
  private gap: number; private need = 0; private len = 1; private until = 0; private z0: number; private zEnd = 0; private spot = { x: 0, y: 0 }; private hurtAt = -9; private time = 0; private stuckZ = NaN; private tail: Block | null = null; /** a clean floor (not the first one) since the last grab */ private flown = false; private clock: () => Clock; private side: Side;
  /** `late` = he lost in the clock or after it: a breath, then the clock again. */
  constructor(h: Host, z: number, late = false) {
    this.h = h; this.v = h.T.speed[2]; this.z0 = z; this.gap = h.T.TOWER.lead * this.v; this.kinds = deck(['swing', 'hug', 'shift', 'swing'] as const, h.rnd); this.clock = deck(CLOCK, h.rnd); this.side = h.rnd() < 0.5 ? -1 : 1; this.at = { x: 0, z };
    this.line.push({ x: 0, y: 0, z }); const W = h.T.TOWER; if (late) { this.stretch = 'clock'; this.nth = 3; this.progress = 0.62; this.at.x = clamp(h.f.x, -5.5, 5.5); this.works(z + W.breath * this.v); return; } let when = 2.75; this.gate(z + when * this.v); when += W.every[0]; for (let i = 1; i < W.floors; i++) { this.floor(z + when * this.v, i / (W.floors - 1), i === W.floors - 3); when += lerp(W.every[0], W.every[1], i / (W.floors - 2)) + (i === W.floors - 3 ? DIVED : i === W.floors - 4 ? DIVED / 2 : 0); }
    const c = this.floors[2]; h.cage(c.x * 0.8, c.y + 2.2, c.z + this.v * 0.45); this.zEnd = this.at.z;
  }
  /** The way in: nothing to do but fly on. */
  private gate(z: number) { const r = this.h.T.TOWER.hole[0] + 1.3, b: Hall = block('floor', 0, 0, z, r, r, 0.6, this.h.rnd()); this.floors.push(b); this.h.add(b); this.line.push({ x: 0, y: 0, z }); this.at = { x: 0, z }; for (const q of [-0.18, -0.08, 0.02, 0.12]) this.h.light(0, 0, z + q * this.v); }
  /** One more floor; `k` 0..1 how narrow; `low` = this one asks for a dive. */
  private floor(z: number, k: number, low = false) {
    const { rnd, T } = this.h, W = T.TOWER, r = lerp(W.hole[0], W.hole[1], k) + 0.25 * Math.min(2, this.h.again), was = this.at, dt = (z - was.z) / this.v, most = T.ask.x * 0.85 * dt + 1.2, least = Math.min(5, r + 0.25), wide = Math.max(least + 0.3, 5.7 - 0.3 * k); let x: number, y = (rnd() - 0.5) * 1.5;
    if (low && this.ducks < 2) { this.ducks++; x = clamp(was.x * 0.4, -1.8, 1.8); y = -Math.min(3.75, r + 0.45); }
    else {
      const kind = this.kinds(), s: Side = was.x ? Math.sign(was.x) as Side : this.side, over = -s * (kind === 'shift' ? least : wide); if (kind === 'shift') y = was.x && this.line[this.line.length - 1].y > 0 ? -1 : 1.1;
      if (kind === 'hug' && Math.abs(was.x) >= least) { const far = Math.abs(was.x) > (least + wide) / 2; x = s * (far ? least : wide); y = was.x ? (rnd() < 0.5 ? -0.9 : 0.9) : y; } else x = Math.abs(over - was.x) <= most ? over : Math.abs(-s * least - was.x) <= most ? -s * least : s * (least + (wide - least) * rnd());
    }
    const b: Hall = block('floor', x, y, z, r, r, 0.6, rnd()); this.floors.push(b); this.h.add(b); this.line.push({ x, y, z }); this.at = { x, z };
    // The sun's own drops lead into the middle; at every other floor more of them sit on the molten rim.
    const n = this.floors.length, rim = n % 2 === 0 && !low, a = (rnd() - 0.5) * 1.2 + (rnd() < 0.5 ? Math.PI : 0), e = r - 0.95; for (const q of [-0.16, -0.05, 0.12]) { const on = rim && q > -0.1; this.h.light(x + (on ? e * Math.cos(a) : 0), y + (on ? e * Math.sin(a) : 0), z + q * this.v); if (on) this.h.light(x + e * Math.cos(a), y + e * Math.sin(a), z + (q + 0.08) * this.v); }
  }
  private piece(name: Clock | 'tail', z: number, more = 0) {
    const { rnd, T } = this.h, was = this.at, dt = (z - was.z) / this.v, w = wheel(name, rnd, z, was.x, T.ask.x * 0.8 * dt, T.TOWER.room - more, more);
    for (const b of w.blocks) { this.turners.push({ b, at: b.turn! }); this.pieces.push(b); this.h.add(b); } this.line.push({ x: w.x, y: w.y, z });
    // The lights go the good way.
    for (let i = 1; i <= 5; i++) { const k = 0.45 + 0.13 * i; this.h.light(lerp(was.x, w.x, smooth((k - 0.2) / 0.65)), 0, lerp(was.z, z, k)); } this.h.light(w.x, 0, z + 0.12 * this.v); this.at = { x: w.x, z };
  }

  // ───────────── the way down
  step(dt: number) {
    const { h, v } = this, f = h.f, W = h.T.TOWER; this.t += dt; this.time += dt;
    for (const q of this.turners) q.b.turn = f.z < q.b.z ? q.at - q.b.spin! * (q.b.z - f.z) / v : q.b.turn! + q.b.spin! * dt; if (this.turners.length && this.turners[0].b.z < f.z - 12) this.turners.shift();
    for (const b of this.floors) if (!b.melted && h.sun.z >= b.z) { b.melted = true; h.emit({ type: 'melt', id: b.id }); }
    while (this.floors.length && this.floors[0].z < f.z - 12) this.floors.shift(); while (this.pieces.length && this.pieces[0].z < f.z - 12) this.pieces.shift(); while (this.line.length > 2 && this.line[1].z < f.z - 4) this.line.shift();
    if (this.phase === 'floors') { this.grow(0, 0.24, (f.z - this.z0) / (this.zEnd - this.z0)); if (f.z > this.at.z + 0.25 * v) { this.go('fight'); this.burst(); } }
    else if (this.phase === 'burst') { h.d.k = clamp(this.t / W.warn); if (this.t >= W.warn) this.grab(); }
    else if (this.phase === 'gulp') this.jaws(dt);
    else if (this.phase === 'belly') { h.d.k = clamp(this.t / this.len); if (this.until && this.t >= this.len - W.spit) { this.until = 0; h.jet([90, 50, 130][Math.floor(h.rnd() * 3)], W.spit); } if (this.t >= this.len) { this.phase = 'spit'; this.t = 0; h.d.act = 'spit'; h.d.since = this.time; h.emit({ type: 'spit' }); h.say('spit'); h.sun.state = 'falling'; } }
    else if (this.phase === 'spit') { h.d.k = clamp(this.t / h.T.BEAM.live); if (!h.burning()) this.after(); }
    else if (this.phase === 'wait') { if (f.z >= this.until) this.burst(); }
    else if (this.phase === 'clock') { this.grow(0.62, 0.8, (f.z - this.z0) / (this.at.z - this.z0)); if (f.z > this.at.z + 0.2 * v) this.jam(); }
    else if (this.phase === 'calm') { if (this.t >= W.calm) this.plunge(); }
    else if (this.phase === 'dive') { const k = (f.z - this.z0) / (this.zEnd - this.z0); this.grow(0.82, 0.99, k); if (k >= 1) { this.phase = 'final'; this.final = true; this.progress = 1; } }
  }
  private grow(a: number, b: number, k: number) { this.progress = Math.max(this.progress, lerp(a, b, clamp(k))); }
  private go(s: Stretch) { this.stretch = s; this.h.emit({ type: 'stretch', name: s }); }
  begin() { this.h.emit({ type: 'stretch', name: this.stretch }); }

  // ───────────── the fight for the sun
  private get from(): From { return this.nth === 2 ? 'below' : (this.nth === 0) === (this.side > 0) ? 'left' : 'right'; }
  /** He comes through the wall. */
  private burst() {
    const { h } = this, from = this.from, s = from === 'left' ? 1 : -1; this.phase = 'burst'; this.t = 0; this.spot = from === 'below' ? { x: this.at.x > 0 ? -2 : 2, y: 1.6 } : { x: s * 2.4, y: 1 }; h.d.act = 'gulp'; h.d.k = 0; h.d.side = -s as Side; h.mood('act'); h.emit({ type: 'burst', from }); if (!this.nth) h.say('burst');
    // Stones out of the wall: close by the wall, never in his way.
    if (from !== 'below') for (let i = 0; i < 4; i++) { const r = 0.5 + 0.5 * h.rnd(); h.add(block('rubble', s * (9.6 + 0.6 * h.rnd()), -3 + 2.2 * i, h.f.z + this.v * (2.6 + 0.22 * i), r, r, r, h.rnd())); }
  }
  private grab() {
    const { h } = this, W = h.T.TOWER, n = this.nth; this.phase = 'gulp'; this.t = 0; this.need = Math.max(2, W.needs[n] - (n === 2 ? this.fails : 0)); this.len = W.jaws[n] * (1 + 0.3 * this.fails); this.gulp = { k: 0, left: this.len, needs: this.need, of: this.need, from: this.from }; h.sun.state = 'bitten'; h.emit({ type: 'gulp', seconds: this.len });
  }
  private jaws(dt: number) {
    const g = this.gulp!, { h } = this; g.k = Math.min(1, g.k + dt / this.len); // With floors still to come he only chews: one thing after the other.
    if (g.k > 0.97 && this.floors.some(b => b.z > h.f.z - 1)) g.k = 0.97; g.left = (1 - g.k) * this.len; h.d.k = g.k; if (g.k < 1) return;
    this.gulp = null; this.fails++; this.phase = 'belly'; this.t = 0; this.until = 1; this.len = Math.max(1.5, h.T.TOWER.spit); h.d.act = 'swallowed'; h.d.k = 0; h.d.since = this.time; h.emit({ type: 'swallow' }); h.say('swallow');
  }
  get open() { return this.phase === 'gulp'; }
  /** Light on the jaws: his own counts 1, one of the flock a part. */
  hit(k: number) {
    const g = this.gulp; if (!g || this.phase !== 'gulp') return; const was = Math.ceil(this.need - 1e-6); this.need -= k; g.k = Math.max(0, g.k - 0.045 * k); g.needs = Math.max(0, Math.ceil(this.need - 1e-6)); if (g.needs < was) this.h.emit({ type: 'jaw', needs: g.needs }); if (this.need > 1e-6) return;
    const { h } = this, s = h.sun; this.gulp = null; s.state = 'falling'; h.emit({ type: 'freed', x: s.x, y: s.y }); h.slow(0.4, 260); h.mood('hurt'); h.d.act = null; h.d.k = 0; this.hurtAt = this.time; h.surge(1); if (this.flown) h.friend(4); this.flown = false; h.say(this.nth === 0 ? 'tongue' : 'freed'); this.after();
  }
  /** The sun is free again, one way or the other: it leaps to another wall and melts a new way. */
  private after() {
    const { h, v } = this, f = h.f, W = h.T.TOWER, s = h.sun; h.d.act = null; if (h.d.mood !== 'hurt') h.mood('rage'); this.nth++; this.t = 0; this.progress = Math.max(this.progress, 0.24 + 0.127 * this.nth);
    const ahead = this.floors.filter(b => b.z > f.z).length ? this.at : null, first = Math.max(f.z + 2.7 * v, ahead ? ahead.z + (this.nth === 2 ? W.look : W.every[0]) * v : 0); if (!ahead) { this.at = { x: clamp(f.x, -5.5, 5.5), z: f.z + 0.3 * v }; this.line = [{ x: s.x, y: s.y, z: s.z }]; this.line.push({ x: s.x > 0 ? -4.5 : 4.5, y: 2, z: s.z + 0.4 * v }); }
    if (this.nth === 1) { for (let i = 0; i < W.more; i++) this.floor(first + (i * W.meanwhile + (i > 1 ? DIVED * 1.5 : i * DIVED / 2)) * v, 0.3 + 0.2 * i, i === 1); this.phase = 'wait'; this.until = f.z + 0.8 * v; }
    else if (this.nth === 2) { this.piece('tail', first); this.tail = this.pieces[this.pieces.length - 1]; this.phase = 'wait'; this.until = first - 0.35 * v; if (this.slips < 4) /* not for somebody who has his hands full */ this.floor(this.until + (W.warn + W.third) * v, -0.6); }
    else { this.works(first); this.go('clock'); }
  }
  /** The clock and all that comes after it. */
  private works(first: number) {
    const { h, v } = this, W = h.T.TOWER, more = this.slips || this.fails || h.again ? 0 : W.bold; this.phase = 'clock'; this.z0 = h.f.z; this.floor(first, 0.5); let z = first; for (let i = 0; i < W.arms; i++) { z += (i ? lerp(W.turn[0], W.turn[1], i / (W.arms - 1)) : W.look) * v; this.piece(this.clock(), z, more); if (i === 1) h.cage(this.at.x * 0.7, 2.2, z + 0.5 * v); }
    this.bottom = z + (0.2 + W.calm + W.dive) * v + FALL.near + FALL.water;
    // The wheels his tail will be caught in: at the wall, out of the way.
    for (let i = 1; i <= 4; i++) h.light(this.at.x * (1 - i / 4), 0, z + (0.5 + 0.35 * i) * v);
    this.stuckZ = z + 1.5 * v; for (const s of [-1, 1]) { const b = block('gear', s * 11.8, 3.5, this.stuckZ + 2, 2.5, 2.5, 0.7, h.rnd()); b.turn = 0; b.spin = s * 40; this.turners.push({ b, at: 0 }); h.add(b); }
  }

  // ───────────── the end of the shaft
  /** His tail is caught between the wheels: he stays behind. A breath without any danger before the last dive. */
  private jam() { const { h } = this; h.d.act = 'stuck'; h.d.k = 0; h.d.since = this.time; h.emit({ type: 'stuck' }); h.say('stuck'); this.phase = 'calm'; this.t = 0; this.line.push({ x: 0, y: 0, z: h.f.z + 2.2 * this.v });
    // A slow spiral of lights, down to the water.
    const z0 = h.f.z + (h.T.TOWER.calm + 0.7) * this.v, z1 = this.bottom! - FALL.near - FALL.water, a = this.at.x < 0 ? Math.PI : 0, n = 22; for (let i = 0; i < n; i++) { const k = i / (n - 1), q = a + k * 5, r = 4 * (1 - 0.5 * k); h.light(r * Math.cos(q), -2.9 + 0.9 * Math.sin(q), lerp(z0, z1, k)); }
  }
  private plunge() {
    const { h } = this; this.phase = 'dive'; this.go('dive'); h.say('dive'); this.t = 0; this.z0 = h.f.z; this.zEnd = this.bottom! - FALL.near - FALL.water;
  }

  // ───────────── he meets it
  meet(b0: Block) {
    const b = b0 as Hall, { h } = this, f = h.f;
    if (b.kind === 'floor') {
      if (b.met || f.z < b.z) return; b.met = true;
      if (through(b, f.x, f.y, h.T.TOWER.kind)) { this.row++; if (b.x || b.y) { this.flown = true; if (this.slips && this.row === 1) h.friend(2); /* found the way again */ } h.emit({ type: 'clean', id: b.id, row: this.row }); const dare = Math.hypot(f.x - b.x, f.y - b.y) > b.hx - 1.35; if (dare) h.emit({ type: 'near', id: b.id }); h.surge(dare ? 1.5 : 1); } else { this.row = 0; this.slips++; b.broken = 0.01; this.ease(); h.bump(b.id); h.emit({ type: 'crash', id: b.id }); h.touch(b.id, b.y < -2); }
      return;
    }
    if (Math.abs(f.z - b.z) > b.hz) return; const c = clear(b, f.x, f.y, b.turn!);
    if (c > 0) { if (!b.bumped && !b.close && c < 1.1 && f.z >= b.z) { b.close = true; h.emit({ type: 'near', id: b.id }); } return; }
    if (!b.bumped) { b.bumped = true; this.slips++; h.bump(b.id); h.emit({ type: 'bump', id: b.id }); if (-c > BODYBOX.graze * 0.5) h.touch(b.id, false); }
  }
  /** After stone the holes he does not see yet get wider. */
  private ease() { const { h } = this, far = h.f.z + (h.T.sight * 1.25 + 0.2) * this.v; for (const b of this.floors) if (b.z > far && b.hx < h.T.TOWER.hole[0] + 0.7) { b.hx = b.hy += 0.45; if (b.y < -2) b.y = Math.max(-4, b.y - 0.45); else b.x += 0.45 * Math.sign(b.x); } }
  told(): Told {
    const f = this.h.f, look = this.h.body ? 1.9 : 1.15;
    if (this.phase === 'gulp' && this.t > 0.35) return { key: 'gulp' + this.nth, kind: 'gulp', most: 1e9, hint: 'slash' };
    if (this.phase === 'calm') return null;
    if (this.phase === 'dive') return f.dive > 0.2 ? null : { key: 'dive', kind: 'dive', most: 1e9, hint: 'down' };
    const side = (x: number) => (x > f.x ? 'left' : 'right') as 'left' | 'right', b = this.floors.find(q => q.z > f.z);
    if (b && b.z - f.z < look * this.v && !through(b, f.x, f.y, -0.3)) return { key: 'f' + b.id, kind: b.y < -2 ? 'low' : 'floor', most: 3, hint: b.y < -2 && Math.abs(f.x - b.x) < b.hx ? 'down' : side(b.x) };
    const p = this.pieces.find(q => q.z > f.z), to = p && this.line.find(q => q.z === p.z); if (p && to && p.z - f.z < look * this.v && Math.abs(to.x - f.x) > 1.5) return { key: 'p' + to.z, kind: 'wheel', most: 3, hint: side(to.x) };
    return null;
  }

  // ───────────── the sun and the dragon
  private path(z: number) { const l = this.line; let i = 0; while (i < l.length - 1 && l[i + 1].z <= z) i++; const a = l[i], b = l[i + 1]; if (!b) return a; const k = smooth((z - a.z) / (b.z - a.z)); return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }; }
  place(dt: number) {
    const { h, v } = this, f = h.f, s = h.sun, d = h.d, W = h.T.TOWER, near = (r: number) => 1 - Math.exp(-dt * r), held = this.phase === 'gulp' || this.phase === 'burst' || this.phase === 'belly';
    if (this.phase === 'final') s.z = this.zEnd + FALL.near; else if (this.phase === 'dive') s.z = Math.max(s.z, Math.min(this.zEnd + FALL.near, f.z + lerp(this.gap, FALL.near, smooth((f.z - this.z0) / (this.zEnd - this.z0))))); else { this.gap += ((held ? W.held : W.lead) * v - this.gap) * near(2.5); s.z = f.z + this.gap; }
    const more = this.floors.some(b => b.z > s.z - 2), p = this.phase === 'dive' || this.phase === 'final' ? { x: 0, y: 0 } : held && !more ? this.spot : this.path(s.z + 0.1 * v); if (this.phase !== 'belly') { const k = near(held && !more ? 5 : 11); s.x += (p.x - s.x) * k; s.y += (p.y - s.y) * k; }
    // The dragon: x, y, z = his mouth.
    const from = this.from, side = from === 'left' ? 1 : from === 'right' ? -1 : 0; let x = 0, y = 9, z = f.z - 18, r = 3;
    if (this.phase === 'burst') { const k = smooth(this.t / W.warn); x = side ? s.x + side * lerp(13, 4.6, k) : s.x; y = side ? s.y + 1.5 * (1 - k) : s.y - lerp(12, 4.6, k); z = s.z; r = 14; }
    else if (this.phase === 'gulp') { const c = lerp(4.6, 1.6, this.gulp!.k); x = s.x + side * c; y = s.y - (side ? 0 : c); z = s.z; r = 16; }
    else if (this.phase === 'belly' || this.phase === 'spit') { x = 0; y = 1.5; z = f.z + W.held * v; r = 5; if (this.phase === 'belly') { s.x = d.x; s.y = d.y - 0.6; s.z = d.z + 2; } }
    else if (this.phase === 'calm') { x = this.side * 6; y = 4; z = this.stuckZ; r = 6; d.k = clamp(this.t / 1.6); }
    else if (this.phase === 'dive' || this.phase === 'final') { if (d.act === 'stuck') { d.act = null; h.mood('gone'); } return; }
    else if (this.time - this.hurtAt < DRAGON.daze) { x = d.x + side * 7; y = d.y + 1.5; z = d.z + f.speed * dt - 6 * dt; r = 3; }
    else if (this.phase === 'clock') { const k = smooth((f.z - this.at.z) / v + 1); x = lerp(5 * Math.sin(this.time * 0.9), this.side * 6, k); y = 4; z = Math.min(this.stuckZ, f.z + this.gap + 9); }
    else if (this.phase === 'wait' && this.nth === 2) { const b = this.tail; x = b ? Math.sign(b.x) * 9 : 0; y = 3; z = b ? b.z + 5 : f.z + 1.4 * v; }
    const still = this.phase === 'calm' || (this.phase === 'wait' && !!this.tail); if (!still) d.z += f.speed * dt; const k = near(r), k2 = near(Math.max(r, 4)); d.x += (x - d.x) * k; d.y += (y - d.y) * k; d.z += (z - d.z) * k2;
    if (d.mood === 'hurt' && this.time - this.hurtAt > DRAGON.daze) h.mood('rage'); if (this.phase !== 'burst' && this.phase !== 'gulp' && this.phase !== 'belly' && this.phase !== 'spit' && this.phase !== 'calm') { d.act = null; d.k = 0; }
  }
  /** Soft round walls: he slides along them. */
  wall(dt: number) { const f = this.h.f, e = Math.hypot(f.x / SHAFT.x, (f.y - SHAFT.y) / SHAFT.up); if (e <= 1) return; const k = (1 - 1 / e) * (1 - Math.exp(-dt * SHAFT.push)); f.x -= f.x * k; f.y -= (f.y - SHAFT.y) * k; }
}
