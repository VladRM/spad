/** The hero: runs, dashes, jumps, ducks, shields, strikes. Moves around the boss in polar form; the place in the world is what counts when the boss moves. */
import { ARENA, HERO } from '../frame.ts';
import type { Hand } from '../../track/types.ts';
import type { HeroAct, Intent, SolarHero } from '../types.ts';
import { EPIC, FEEL, FINAL, FIRE, MOVE, SHIELD, SLASH } from './tuning.ts';
import { clamp, easeOut, towards, wrap } from '../../comun/util.ts';
import type { World } from './world.ts';

const HEARTS = 5, NEVER = -1e9;
/** Course of the run to the battery: off at once, even, a soft end. */
const glide = (k: number) => { k = clamp(k); return 0.45 * k * k * (3 - 2 * k) + 0.55 * easeOut(k); };
type Mode = 'intro' | 'play' | 'down' | 'won';

export class Hero {
  x = 0; z = HERO.ring as number; y = 0; theta = 0; r = HERO.ring as number; v = 0; lean = 0;
  hearts = HEARTS; safe = 0;
  mode: Mode = 'intro'; private modeT = 0;
  /** Direction held; angular speed of running. */
  move: -1 | 0 | 1 = 0; run = 0;
  /** Radians run in one direction lately (signed), and the mean speed of it: a boss that has watched long enough aims ahead. */
  private round = 0; private pace = 0;
  /** `began`: real ms at which the body started; `no` counts. */
  dash = { dir: 1 as -1 | 1, began: NEVER, t: 9, no: 0 };
  /** The long run to a battery: radians, seconds, how much of it is done. */
  private flank = { turn: 0, len: 1, t: 9 };
  /** `hop`: too soon after the one before. */
  jump = { began: NEVER, t: 9, up: false, hop: false };
  /** from / to: real ms between which the body was (is) down. */
  duck = { on: false, from: NEVER, to: NEVER, t: 0 };
  /** `edge`: when the arms were crossed, for sending bolts back; not renewed when the shield returns by itself. */
  shield = { want: false, on: false, from: NEVER, to: NEVER, edge: NEVER, since: 0, energy: 1, lock: 0 };
  /** t: since the start of the blow. n = 0: none in the present chain. */
  blow = { n: 0 as 0 | 1 | 2 | 3, t: 99, degrees: -90, power: 0.7, from: HERO.ring as number, landed: true, leap: false, tired: false, rush: false, soft: 0, /** the first after a rest, not one of many */ fresh: true, /** real ms at which the body began; after enough of a pause to be a parry */ began: NEVER, aimed: false };
  /** 0..1: caught fire on the sword. */
  flame = 0;
  charge = 0; private announced = false;
  raise = { up: false, at: NEVER, seen: NEVER, told: false };
  epicT = 99; private launched = true; private epicAt = NEVER;
  private hurtT = 99;
  private want = { dash: null as -1 | 1 | null, dashAt: 0, dashBegan: 0, jump: false, jumpAt: 0, jumpBegan: 0, slash: false, slashAt: 0, slashBegan: 0, degrees: 0, power: 0 };
  private readonly w: World;
  /** The free hand is on this side: poses of the picture only. */
  readonly hand: Hand;
  constructor(w: World, hand: Hand) { this.w = w; this.hand = hand; }

  // ───────────── input
  /** `t`: capture time without the pauses. */
  apply(i: Intent, t: number) {
    const w = this.w, ago = w.me.heldAgoMs;
    this.lean = i.lean; this.move = i.move;
    if (this.mode !== 'play') { this.move = 0; return; }
    if (i.duck !== this.duck.on) {
      this.duck.on = i.duck; this.duck.t = 0;
      if (i.duck) { this.duck.from = t - ago; this.duck.to = Infinity; w.stats.ducks++; w.emit({ type: 'duck' }); } else this.duck.to = t;
    }
    const s = this.shield;
    if (i.shield && !s.want) s.edge = t - ago;
    s.want = i.shield;
    if (s.want && !s.on) this.lift(t - ago); else if (!s.want && s.on) this.drop(t);
    if (i.dash) { this.want.dash = i.dash.dir; this.want.dashAt = w.real; this.want.dashBegan = t - i.dash.ago; }
    if (i.jump) { this.want.jump = true; this.want.jumpAt = w.real; this.want.jumpBegan = t - i.jump.ago; }
    const armed = this.raised >= 1;
    if (i.raise) { if (!this.raise.up) { this.raise.up = true; this.raise.at = t; this.raise.told = false; } this.raise.seen = t; }
    else if (this.raise.up && (i.slash || t - this.raise.seen > (w.camera ? EPIC.flickerMs : 0))) { if (armed) this.fire(); this.raise.up = false; }
    if (i.slash && w.real - this.epicAt > EPIC.afterMs) {
      if (armed && this.raise.up) { this.fire(); this.raise.up = false; }
      else if (w.finalFor > FINAL.any) this.fire();
      else if (!i.shield) { this.want.slash = true; this.want.slashAt = w.real; this.want.slashBegan = t - i.slash.ago; this.want.degrees = i.slash.degrees; this.want.power = clamp(i.slash.power); }
    }
    this.begin();
  }
  /** Starts what was asked for as soon as the body is free. */
  private begin() {
    const w = this.w, q = this.want;
    if (q.dash !== null) {
      // One step is enough for the whole way: more of the same change nothing until he is there.
      if (this.running && Math.sign(this.flank.turn) === q.dash) q.dash = null;
      else if (this.dash.t >= HERO.dashTime * MOVE.redash) {
        this.dash = { dir: q.dash, began: q.dashBegan, t: 0, no: this.dash.no + 1 };
        w.stats.dashes++; w.emit({ type: 'dash', dir: q.dash }); this.flank.t = 9; this.around(q.dash); q.dash = null;
      } else if (w.real - q.dashAt > w.me.bufferMs) q.dash = null;
    }
    if (q.jump) {
      if (!this.jump.up) { this.jump = { began: q.jumpBegan, t: 0, up: true, hop: this.jump.t < SLASH.rested }; w.stats.jumps++; w.emit({ type: 'jump' }); q.jump = false; }
      else if (w.real - q.jumpAt > w.me.bufferMs) q.jump = false;
    }
    if (q.slash) {
      const b = this.blow;
      // Asked for on the way to the battery: it waits until there is something soft before him.
      if (this.running && !w.boss.exposed) q.slashAt = w.real;
      else if (this.epicT > EPIC.act && !this.shield.on && (b.n === 0 || b.t >= SLASH.every[b.n - 1])) {
        const n = (b.n && b.n < 3 && b.t <= SLASH.chain ? b.n + 1 : 1) as 1 | 2 | 3;
        this.blow = { n, t: 0, degrees: q.degrees, power: q.power, from: this.r, landed: false, leap: this.y > 0.15, tired: this.y > 0.15 && this.jump.hop, rush: !this.running && this.dash.t < HERO.dashTime * 0.8, soft: n === 1 ? 0 : b.soft, fresh: b.t > SLASH.fresh, began: q.slashBegan, aimed: b.t > SLASH.aimed };
        w.emit({ type: 'slash', n, degrees: q.degrees }); q.slash = false;
      } else if (w.real - q.slashAt > w.me.bufferMs) q.slash = false;
    }
  }

  get running() { return this.flank.t < this.flank.len; }
  /** The boss is helpless, only armour before the hero: his step becomes the run to the battery on that side. */
  private around(dir: -1 | 1) {
    const b = this.w.boss, M = MOVE.flank; if (!b.helpless || b.exposed || this.running) return false;
    const turn = dir * M.at - b.rel; this.flank = { turn, len: clamp(M.base + M.per * Math.abs(turn), M.least, M.most), t: 0 }; this.w.director.knows = true; return true;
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

  // ───────────── the epic blow
  get ready() { return this.charge >= 1 || this.w.finalFor >= 0; }
  /** 0..1 while the sword is held up and the blow is ready. */
  get raised() {
    if (!this.raise.up || !this.ready || !this.w.boss.touchable || this.mode !== 'play') return 0;
    return clamp((this.w.real - this.raise.at) / 1000 / (this.w.finalFor > FINAL.easy ? EPIC.show : EPIC.hold));
  }
  /** Real seconds the sword has been up, when that bends time; else 0. */
  get bending() { const held = (this.w.real - this.raise.at) / 1000; return this.raised > 0 && held > EPIC.show && held < EPIC.slowMax; }
  gain(share: number) { if (this.w.finalFor < 0) this.charge = clamp(this.charge + share); }
  fire() {
    if (this.epicT < EPIC.act) return;
    this.epicT = 0; this.launched = false; this.epicAt = this.w.real; this.charge = 0; this.announced = false; this.want.slash = false; this.blow.n = 0;
    this.w.stats.epics++; this.w.emit({ type: 'epic' });
  }

  // ───────────── caught fire
  ignite() { const w = this.w; this.flame = 1; w.stats.fires++; w.emit({ type: 'ignite' }); w.slow(FEEL.ignite); w.director.say('fire'); }
  /** Takes some of it; true = it burned. */
  burn(share: number) { if (this.flame <= 0) return false; this.flame -= share; if (this.flame <= 0.001) { this.flame = 0; this.w.emit({ type: 'fireOut' }); } return true; }

  // ───────────── damage
  hurt() {
    this.hearts--; this.safe = MOVE.safe; this.hurtT = 0; this.blow.n = 0; this.blow.landed = true; this.want.slash = false;
    this.raise.at = this.w.real;
    if (this.hearts <= 0) { this.set('down'); this.w.lose(); }
  }
  heal() { if (this.hearts < HEARTS) { this.hearts++; this.w.emit({ type: 'heal', hearts: this.hearts }); } }
  set(m: Mode) { this.mode = m; this.modeT = 0; if (m !== 'play') { if (this.shield.on) this.drop(this.w.real); this.move = 0; this.raise.up = false; this.duck.on = false; this.duck.to = this.w.real; } }
  /** Full strength again, at the place where he stands. */
  reset(charge: number) {
    this.hearts = HEARTS; this.safe = MOVE.safe; this.hurtT = 99; this.charge = Math.max(charge, this.charge); this.epicT = 99; this.launched = true; this.blow.n = 0; this.blow.landed = true; this.burn(1);
    this.shield.energy = 1; this.shield.lock = 0; this.y = 0; this.jump.up = false; this.dash.t = this.flank.t = 9; this.want.dash = null; this.want.jump = this.want.slash = false;
  }
  /** After a pause: the body may stand anywhere, nothing goes on from before. */
  calm(seconds: number) { this.safe = Math.max(this.safe, seconds); this.want.dash = null; this.want.jump = this.want.slash = false; this.raise.up = false; this.move = 0; if (this.shield.on) this.drop(this.w.real); this.shield.want = false; }

  // ───────────── time
  step(dt: number) {
    const w = this.w, b = this.blow, s = this.shield, d = this.dash;
    this.modeT += dt; this.hurtT += dt; this.duck.t += dt; this.epicT += dt; this.safe = Math.max(0, this.safe - dt);
    if (this.mode === 'play') this.begin();
    // Energy.
    if (s.on) { s.since += dt; s.energy -= dt / SHIELD.hold; if (s.energy <= 0) this.spend(1); }
    else {
      s.energy = Math.min(1, s.energy + dt / SHIELD.refill);
      if (s.lock > 0) { s.lock -= dt; if (s.lock <= 0) s.energy = Math.max(s.energy, SHIELD.after); }
      if (s.want && this.mode === 'play' && s.energy > SHIELD.after * 0.9) this.lift(w.real);
    }
    if (w.live && w.finalFor < 0) this.charge = clamp(this.charge + dt / EPIC.charge);
    if (this.charge >= 1 && !this.announced) { this.announced = true; w.emit({ type: 'epicReady' }); }
    if (this.raised > 0 && !this.raise.told && w.real - this.raise.at > EPIC.show * 1000) { this.raise.told = true; w.emit({ type: 'raise' }); }
    if (w.live) this.burn(dt / FIRE.burn);
    // Around the boss. When he has backed off to dive, a step is still a step and nobody is carried along.
    const far = w.attacks.diving ? HERO.ring / this.r : 1; let turn = 0; const f = this.flank;
    // Already on his way when the opening comes: a step held, or made after the blow had fallen.
    if (dt && this.mode === 'play' && !this.running && (this.move && d.t >= HERO.dashTime * 0.8 || w.boss.t <= dt * 1.5 && d.t < MOVE.flank.early)) { const dir = this.move || d.dir; if (this.around(dir) && d.t > HERO.dashTime) w.emit({ type: 'dash', dir }); }
    if (this.running) { const k = glide(f.t / f.len); f.t += dt; d.t += dt; turn += f.turn * (glide(f.t / f.len) - k); }
    else if (d.t < HERO.dashTime) { const k = easeOut(d.t / HERO.dashTime); d.t += dt; turn += d.dir * HERO.dashArc * (easeOut(d.t / HERO.dashTime) - k) * far; }
    else d.t += dt;
    const slow = (this.duck.on ? MOVE.duck : 1) * (s.on || this.raised > 0 ? MOVE.shield : 1) * (b.n && b.t < SLASH.stay ? MOVE.strike : 1);
    // While dashing one way the held step only takes over at the end.
    // Beside something soft in an opening he stays, also when the player goes on standing aside: from there every step is a step.
    const goal = this.mode === 'play' && !this.running && !w.boss.helpless && d.t >= HERO.dashTime * 0.8 ? this.move * HERO.run * slow * far : 0;
    this.run += (goal - this.run) * (1 - Math.exp(-MOVE.grip * dt));
    turn += this.run * dt;
    if (dt) {
      if (turn * this.round < 0) this.round = 0;
      if (!w.boss.helpless) this.round += turn;
      this.round = towards(this.round, 0, MOVE.rest * dt * (Math.abs(this.run) > 0.3 ? 0.2 : 1)); this.pace += (turn / dt - this.pace) * (1 - Math.exp(-0.9 * dt));
    }
    // The boss may have moved since the last step.
    this.look();
    this.theta += turn;
    // Lunge, stay close, spring back.
    b.t += dt;
    const near = !(this.running && !w.boss.exposed) && b.n > 0 && b.t < (b.n === 3 ? SLASH.land + 0.16 : SLASH.stay);
    if (b.n && b.t < SLASH.land) this.r += (Math.max(HERO.close, b.from - SLASH.lunge) - this.r) * clamp(dt / Math.max(dt, SLASH.land - b.t + dt));
    else if (!w.attacks.diving || (near && this.r < SLASH.reach)) { const to: number = near ? HERO.close : HERO.ring, pull = (to - this.r) * (1 - Math.exp(-MOVE.back * dt)), top = MOVE.backMax * dt; this.r += clamp(pull, -top, top); }
    this.r = Math.max(MOVE.least, this.r);
    this.place(dt ? turn * this.r / dt : 0);
    if (b.n && !b.landed && b.t >= SLASH.land) { b.landed = true; w.boss.struck(b); }
    if (b.n && b.t > SLASH.chain + 0.1) b.n = 0;
    if (!this.launched && this.epicT >= EPIC.launch) { this.launched = true; w.attacks.blade(w.finalFor >= 0 ? 1.8 : 1); }
    // Up and down.
    const j = this.jump; j.t += dt;
    if (j.up) { const k = j.t / HERO.airtime; if (k >= 1) { j.up = false; this.y = 0; w.emit({ type: 'land' }); } else this.y = 4 * HERO.jump * k * (1 - k); }
  }
  /** Polar place from the world place. The angle never jumps by a whole turn. */
  look() {
    const b = this.w.boss, dx = this.x - b.x, dz = this.z - b.z;
    this.r = Math.hypot(dx, dz); if (this.r > 0.01) this.theta += wrap(Math.atan2(dx, dz) - this.theta);
  }
  private place(v: number) {
    const b = this.w.boss; this.v = v;
    this.x = b.x + this.r * Math.sin(this.theta); this.z = b.z + this.r * Math.cos(this.theta);
    const far = Math.hypot(this.x, this.z), max = ARENA.floor - MOVE.rail;
    if (far > max) { this.x *= max / far; this.z *= max / far; this.look(); }
  }
  /** 0..1: he only runs round and round. */
  get circling() { return clamp((Math.abs(this.round) - MOVE.circle[0]) / (MOVE.circle[1] - MOVE.circle[0])); }
  /** Angle by which an aim must lead to meet a hero who runs round and round; 0 for everybody else. */
  ahead(seconds: number) { return this.pace * seconds * this.circling; }
  /** How far the present dash has come, 0..1. */
  get dashed() { return easeOut(this.dash.t / HERO.dashTime); }

  // ───────────── picture
  write(v: SolarHero) {
    const b = this.blow, s = this.shield, up = this.raised;
    let act: HeroAct = 'move', since = this.modeT, k = 0;
    if (this.mode === 'intro' || this.mode === 'won' || this.mode === 'down') { act = this.mode; k = clamp(since / 1.2); }
    else if (this.epicT < EPIC.act) { act = 'epic'; since = this.epicT; k = since / EPIC.act; }
    else if (this.hurtT < MOVE.hurt) { act = 'hurt'; since = this.hurtT; k = since / MOVE.hurt; }
    else if (b.n && b.t < SLASH.every[0] + 0.06) { act = 'slash'; since = b.t; k = clamp(since / SLASH.every[0]); }
    else if (up > 0 && this.w.real - this.raise.at > EPIC.show * 1000) { act = 'raise'; since = (this.w.real - this.raise.at) / 1000; k = up; }
    else if (this.jump.up) { act = 'jump'; since = this.jump.t; k = since / HERO.airtime; }
    else if (this.duck.on) { act = 'duck'; since = this.duck.t; k = clamp(since / 0.18); }
    else if (this.running) { act = 'dash'; since = this.flank.t; k = since / this.flank.len; }
    else if (this.dash.t < HERO.dashTime) { act = 'dash'; since = this.dash.t; k = since / HERO.dashTime; }
    v.x = this.x; v.z = this.z; v.y = this.y; v.theta = this.theta; v.r = this.r; v.v = this.v; v.act = act; v.since = since; v.k = k; v.lean = this.lean;
    v.shield.on = s.on; v.shield.since = s.since; v.shield.energy = s.energy; v.shield.broken = s.lock > 0;
    if (b.n && b.t < SLASH.stay) { v.slash ??= { n: 1, degrees: 0 }; v.slash.n = b.n; v.slash.degrees = b.degrees; } else v.slash = null;
    v.epic.charge = this.w.finalFor >= 0 ? 1 : this.charge; v.epic.ready = this.ready; v.epic.raised = up;
    v.hearts = Math.max(0, this.hearts); v.maxHearts = HEARTS; v.safe = this.safe > 0 && this.mode === 'play'; v.fire = this.flame;
  }
}
