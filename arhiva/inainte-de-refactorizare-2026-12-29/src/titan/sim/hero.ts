/** The hero: runs, dashes, slides, jumps, ducks, shields, strikes, raises the sword, hangs from the edge. Moves only in x. */
import type { Hand } from '../../track/types.ts';
import { HERO, PLATE } from '../frame.ts';
import type { HeroAct, Intent, TitanHero } from '../types.ts';
import { EDGE, INPUT, LURCH, MOVE, SHIELD, SLASH, STORM } from './tuning.ts';
import { clamp, easeOut } from '../../act/sim/util.ts';
import type { World } from './world.ts';

const NEVER = -1e9, IN = PLATE.edge - EDGE.strip;
type Mode = 'intro' | 'play' | 'over' | 'fly' | 'down' | 'won';

export class Hero {
  x = 0; y = 0; v = 0; lean = 0; slip = 0;
  hearts: number = MOVE.hearts; safe = 0;
  mode: Mode = 'intro'; private modeT = 0; private fromX = 0;
  move: -1 | 0 | 1 = 0; private run = 0;
  /** `began`: real ms at which the body started; `no` counts. */
  dash = { dir: 1 as -1 | 1, began: NEVER, t: 9, no: 0 };
  jump = { began: NEVER, t: 9, up: false };
  /** from / to: real ms between which the body was (is) down. */
  duck = { on: false, from: NEVER, to: NEVER, t: 0 };
  /** `edge`: when the arms were crossed, for sending lightning back; not renewed when the shield returns by itself. */
  shield = { want: false, on: false, from: NEVER, to: NEVER, edge: NEVER, since: 0, energy: 1, lock: 0 };
  /** `began`: real ms at which the arm started; `bolt`: it let lightning go. */
  blow = { n: 0 as 0 | 1 | 2 | 3, t: 99, degrees: -90, began: NEVER, bolt: false };
  /** `empty`: no lightning in the sword when it went up. */
  raise = { up: false, from: NEVER, to: NEVER, seen: NEVER, t: 0, told: false, empty: true };
  private hurtT = 99;
  private want = { dash: null as -1 | 1 | null, dashAt: 0, dashBegan: 0, jump: false, jumpAt: 0, jumpBegan: 0, slash: false, slashAt: 0, slashBegan: 0, degrees: 0 };
  private readonly w: World;
  /** For the poses of the picture only. */
  readonly hand: Hand;
  constructor(w: World, hand: Hand) { this.w = w; this.hand = hand; }

  // ───────────── input
  /** `t`: capture time without the pauses. */
  apply(i: Intent, t: number) {
    const w = this.w, ago = w.camera ? INPUT.heldAgoMs : 0;
    this.lean = i.lean; this.move = i.move;
    if (this.mode !== 'play') { this.move = 0; return; }
    if (i.duck !== this.duck.on) {
      this.duck.on = i.duck; this.duck.t = 0;
      if (i.duck) { this.duck.from = t - ago; this.duck.to = Infinity; w.stats.ducks++; w.emit({ type: 'duck' }); } else this.duck.to = t;
    }
    const s = this.shield, r = this.raise;
    if (i.shield && !s.want) s.edge = t - ago;
    s.want = i.shield;
    if (i.dash) { this.want.dash = i.dash.dir; this.want.dashAt = w.real; this.want.dashBegan = t - i.dash.ago; }
    if (i.jump) { this.want.jump = true; this.want.jumpAt = w.real; this.want.jumpBegan = t - i.jump.ago; }
    if (i.raise && !i.shield) { if (!r.up) { r.up = true; r.from = t - ago; r.to = Infinity; r.t = 0; r.told = false; r.empty = w.storm.held === 0; w.storm.up(); } r.seen = t; }
    else if (r.up && (i.slash || i.shield || t - r.seen > (w.camera ? INPUT.flickerMs : 0))) this.lower(t);
    if (s.want && !s.on && !r.up) this.lift(t - ago); else if (!s.want && s.on) this.drop(t);
    if (i.slash && !i.shield) { this.want.slash = true; this.want.slashAt = w.real; this.want.slashBegan = t - i.slash.ago; this.want.degrees = i.slash.degrees; }
    this.begin();
  }
  private lower(t: number) { const r = this.raise; if (!r.up) return; r.up = false; r.to = t; this.w.storm.down(); }
  /** Starts what was asked for as soon as the body is free. */
  private begin() {
    const w = this.w, q = this.want;
    if (q.dash !== null) {
      if (this.dash.t >= HERO.dashTime * MOVE.redash) { this.dash = { dir: q.dash, began: q.dashBegan, t: 0, no: this.dash.no + 1 }; w.stats.dashes++; w.emit({ type: 'dash', dir: q.dash }); q.dash = null; }
      else if (w.real - q.dashAt > INPUT.bufferMs) q.dash = null;
    }
    if (q.jump) {
      if (!this.jump.up) { this.jump = { began: q.jumpBegan, t: 0, up: true }; w.stats.jumps++; w.emit({ type: 'jump' }); q.jump = false; }
      else if (w.real - q.jumpAt > INPUT.bufferMs) q.jump = false;
    }
    if (q.slash) {
      const b = this.blow;
      if (!this.shield.on && (b.n === 0 || b.t >= SLASH.every[b.n - 1])) {
        const n = (b.n && b.n < 3 && b.t <= SLASH.chain ? b.n + 1 : 1) as 1 | 2 | 3;
        this.blow = { n, t: 0, degrees: q.degrees, began: q.slashBegan, bolt: w.storm.held > 0 }; q.slash = false;
        w.emit({ type: 'slash', n, degrees: q.degrees }); w.storm.release(q.degrees); w.threats.blade();
      } else if (w.real - q.slashAt > INPUT.bufferMs) q.slash = false;
    }
  }

  // ───────────── shield
  private lift(from: number) {
    const s = this.shield; if (s.lock > 0 || s.energy < SHIELD.least) return;
    s.on = true; s.from = from; s.to = Infinity; s.since = 0; this.w.emit({ type: 'shield', on: true });
  }
  private drop(t: number) { const s = this.shield; if (!s.on) return; s.on = false; s.to = t; this.w.emit({ type: 'shield', on: false }); }
  /** Takes energy for a blow; an empty shield breaks (it still saves the hero this time). */
  spend(share: number) {
    const s = this.shield; s.energy = Math.max(0, s.energy - share);
    if (s.energy <= 0.001) { s.energy = 0; if (s.on) this.drop(this.w.real); s.lock = SHIELD.lock; this.w.emit({ type: 'shieldBreak' }); }
  }

  // ───────────── damage
  /** Loses a heart (`spare`: never the last one). */
  hurt(spare = false) {
    if (!spare || this.hearts > 1) this.hearts--;
    this.safe = MOVE.safe; this.hurtT = 0; this.want.slash = false; this.w.storm.spill(); this.lower(this.w.real);
    if (this.hearts <= 0) { this.set('down'); this.w.lose(); }
  }
  heal() { if (this.hearts < MOVE.hearts) { this.hearts++; this.w.emit({ type: 'heal', hearts: this.hearts }); } }
  set(m: Mode) {
    this.mode = m; this.modeT = 0; this.fromX = this.x; if (m === 'play') return;
    const t = this.w.real; if (this.shield.on) this.drop(t); this.lower(t); this.shield.want = false; this.move = 0; this.run = this.slip = 0; this.duck.on = false; this.duck.to = Math.min(this.duck.to, t); this.forget();
  }
  private forget() { const q = this.want; q.dash = null; q.jump = q.slash = false; }
  /** Full strength again, in the middle of the plate. */
  reset() {
    this.hearts = MOVE.hearts; this.safe = MOVE.safe; this.hurtT = 99; this.blow.n = 0; this.shield.energy = 1; this.shield.lock = 0; this.x = this.y = this.run = this.slip = 0; this.jump.up = false; this.dash.t = 9; this.forget();
  }
  /** After a pause: the body may stand anywhere, nothing goes on from before. */
  calm(seconds: number) { const t = this.w.real; this.safe = Math.max(this.safe, seconds); this.forget(); this.lower(t); this.move = 0; if (this.shield.on) this.drop(t); this.shield.want = false; }

  // ───────────── time
  step(dt: number) {
    const w = this.w, b = this.blow, s = this.shield, d = this.dash, r = this.raise;
    this.modeT += dt; this.hurtT += dt; this.duck.t += dt; this.safe = Math.max(0, this.safe - dt); b.t += dt; if (b.n && b.t > SLASH.chain) b.n = 0;
    if (this.mode === 'play') this.begin();
    if (r.up) { r.t += dt; if (!r.told && r.t > STORM.show) { r.told = true; w.emit({ type: 'raise' }); } }
    // Energy.
    if (s.on) { s.since += dt; s.energy -= dt / SHIELD.hold; if (s.energy <= 0) this.spend(1); }
    else {
      s.energy = Math.min(1, s.energy + dt / SHIELD.refill);
      if (s.lock > 0) { s.lock -= dt; if (s.lock <= 0) s.energy = Math.max(s.energy, SHIELD.after); }
      if (s.want && this.mode === 'play' && !r.up && s.energy > SHIELD.after * 0.9) this.lift(w.real);
    }
    const from = this.x;
    if (this.mode === 'play') this.walk(dt);
    else if (this.mode === 'over') {
      const side = Math.sign(this.fromX) || 1, k = (this.modeT - EDGE.hang) / EDGE.pull; this.x = this.fromX + (side * EDGE.to - this.fromX) * easeOut(k);
      if (k >= 1) { this.set('play'); this.safe = EDGE.safe; }
    } else if (this.mode === 'fly') { const k = clamp(this.modeT / LURCH.time); this.x = this.fromX * (1 - k * k * (3 - 2 * k)); this.y = LURCH.top * 4 * k * (1 - k); }
    this.v = dt ? (this.x - from) / dt : 0;
    const j = this.jump; j.t += dt;
    if (j.up && this.mode !== 'fly') { const k = j.t / HERO.airtime; if (k >= 1) { j.up = false; this.y = 0; w.emit({ type: 'land' }); } else this.y = 4 * HERO.jump * k * (1 - k); }
  }
  private walk(dt: number) {
    const w = this.w, d = this.dash, tilt = w.tilt.now, out = Math.sign(this.x) || 1;
    if (d.t < HERO.dashTime) {
      const k = easeOut(d.t / HERO.dashTime); d.t += dt; const go = d.dir * HERO.dash * (easeOut(d.t / HERO.dashTime) - k), to = this.x + go;
      // A dash never carries him into the last bit before the edge.
      this.x = d.dir === out && Math.abs(to) > IN && to * out > 0 ? out * Math.max(IN, Math.min(Math.abs(this.x), PLATE.edge)) : to;
    } else d.t += dt;
    const slow = (this.duck.on ? MOVE.duck : 1) * (this.shield.on ? MOVE.shield : 1) * (this.raise.up && this.raise.told ? MOVE.raise : 1) * (this.blow.n && this.blow.t < SLASH.act ? MOVE.strike : 1);
    const goal = d.t >= HERO.dashTime * 0.8 ? this.move * HERO.run * slow : 0; this.run += (goal - this.run) * (1 - Math.exp(-MOVE.grip * dt));
    const pull = Math.abs(tilt) > MOVE.flat && !(d.t < MOVE.brace && d.dir * tilt < 0) ? tilt / PLATE.tilt * MOVE.slide : 0; this.slip += (pull - this.slip) * (1 - Math.exp(-(pull ? 1 : 3) * MOVE.slideGrip * dt)); if (!pull && Math.abs(this.slip) < 0.02) this.slip = 0;
    let v = this.run + this.slip;
    if (this.tottering && v * out > 0) v = out * Math.min(v * out, this.slip * out > 0.05 ? EDGE.slide : EDGE.walk);
    this.x += v * dt;
    if (Math.abs(this.x) > PLATE.edge) this.over();
  }
  /** On the last bit before the edge. */
  get tottering() { return this.mode === 'play' && Math.abs(this.x) > IN - 0.01; }
  private over() {
    const w = this.w; if (!w.open) { this.x = clamp(this.x, -PLATE.edge, PLATE.edge); return; }
    w.stats.heartsLost++; w.combo = 0; w.emit({ type: 'hurt', threat: 'edge', hearts: this.hearts - 1 }); w.director.hurt('edge');
    this.hurt(); if (this.hearts > 0) { this.set('over'); this.safe = EDGE.hang + EDGE.pull + EDGE.safe; }
  }
  /** How far the present dash has come, 0..1. */
  get dashed() { return easeOut(this.dash.t / HERO.dashTime); }

  // ───────────── picture
  write(v: TitanHero) {
    const b = this.blow, s = this.shield;
    let act: HeroAct = 'move', since = this.modeT, k = 0;
    if (this.mode !== 'play') { act = this.mode; k = clamp(since / (act === 'fly' ? LURCH.time : act === 'over' ? EDGE.hang + EDGE.pull : 1.2)); }
    else if (this.hurtT < MOVE.hurt) { act = 'hurt'; since = this.hurtT; k = since / MOVE.hurt; }
    else if (b.n && b.t < SLASH.act) { act = b.bolt ? 'throw' : 'slash'; since = b.t; k = since / SLASH.act; }
    else if (this.raise.up && this.raise.told) { act = 'raise'; since = this.raise.t; k = clamp(since / STORM.at[2]); }
    else if (this.jump.up) { act = 'jump'; since = this.jump.t; k = since / HERO.airtime; }
    else if (this.duck.on) { act = 'duck'; since = this.duck.t; k = clamp(since / 0.18); }
    else if (this.dash.t < HERO.dashTime) { act = 'dash'; since = this.dash.t; k = since / HERO.dashTime; }
    v.x = this.x; v.y = this.y; v.v = this.v; v.act = act; v.since = since; v.k = k; v.lean = this.lean; v.slip = this.slip;
    v.shield.on = s.on; v.shield.since = s.since; v.shield.energy = s.energy; v.shield.broken = s.lock > 0;
    if (b.n && b.t < SLASH.act) { v.slash ??= { n: 1, degrees: 0 }; v.slash.n = b.n; v.slash.degrees = b.degrees; } else v.slash = null;
    v.hearts = Math.max(0, this.hearts); v.maxHearts = MOVE.hearts; v.safe = this.safe > 0 && this.mode === 'play';
  }
}
