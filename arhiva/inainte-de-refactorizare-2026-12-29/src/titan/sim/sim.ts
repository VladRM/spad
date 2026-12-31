/**
 * Spinarea: the way to the scorpion on the back of a walking giant. Pure and deterministic: no DOM, no three, no clock; chance comes from the seed.
 * push() every sample of the player, tick(now) once per picture, read `view`, drain() the events.
 * `view` is ONE object that is written again on every tick (no garbage): copy what must be remembered.
 *
 * Three clocks: `now` (epoch), `real` = now without the pauses (input, hit-stop, holding damage back), `time` = game seconds, bent by `pace`.
 */
import type { Hand } from '../../track/types.ts';
import { random } from '../../act/sim/util.ts';
import { fakeTitan } from '../fake.ts';
import type { Intent, Part, TitanEvent, TitanRules, TitanStats, TitanView } from '../types.ts';
import { Director } from './director.ts';
import { Hero } from './hero.ts';
import { Masts } from './masts.ts';
import { Storm } from './storm.ts';
import { Threats } from './threats.ts';
import { Tilt } from './tilt.ts';
import { FALL, FEEL, FINAL, INPUT, INTRO, LURCH, STEP_MS } from './tuning.ts';
import type { World } from './world.ts';

export interface TitanOptions { seed: number; hand: Hand; /** start at this part (tests, continue) */ part?: Part }

export class Titan implements World, TitanRules {
  real = 0; time = 0; part: Part; combo = 0; retries = 0; finalFor = -1;
  readonly rnd: () => number;
  readonly tilt: Tilt; readonly masts: Masts; readonly threats: Threats; readonly storm: Storm; readonly hero: Hero; readonly director: Director;
  readonly stats: TitanStats = { seconds: 0, heartsLost: 0, perfect: 0, caught: 0, stolen: 0, triples: 0, cuts: 0, reflected: 0, jumps: 0, ducks: 0, dashes: 0, retries: 0, best: 0 };
  readonly view: TitanView;
  private state: 'intro' | 'play' | 'lost' | 'won' = 'intro'; private started = false;
  private now = 0; private skew = 0;
  private events: TitanEvent[] = [];
  private stopUntil = 0; private slows = [{ pace: 1, until: 0 }, { pace: 1, until: 0 }, { pace: 1, until: 0 }]; private pace = 1;
  /** Late samples or moves that began earlier: a camera. Until proven, believe the player. */
  private lag = 60; private early = false;
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null;
  private resumedAt = -Infinity; private bad = NaN; private good = NaN; private lastT = -Infinity;
  /** Game seconds since: a mast died; it lay in two halves; the flight began; the last blow. -1 = not. */
  private deadFor = -1; private fallenFor = -1; private flight = -1; private endFor = -1; private cheered = false;
  private lastCombo = 0; private softAt = 0;

  constructor(o: TitanOptions) {
    this.rnd = random(o.seed); this.part = o.part ?? 0;
    this.tilt = new Tilt(this); this.masts = new Masts(this); this.threats = new Threats(this); this.storm = new Storm(this); this.hero = new Hero(this, o.hand); this.director = new Director(this);
    this.masts.ready(this.part);
    this.view = { ...fakeTitan(), state: 'intro', masts: this.masts.views, threats: this.threats.list, bolts: this.storm.bolts, stats: this.stats, part: this.part };
    this.write();
  }
  get camera() { return this.early || this.lag > 25; }
  get live() { return this.state === 'play' && this.flight < 0 && this.endFor < 0; }
  get open() { return this.live && this.deadFor < 0 && this.fallenFor < 0 && this.masts.left > 0; }

  start(now: number) { if (this.started) return; this.started = true; this.now = this.resumedAt = now; this.skew = 0; this.real = now; this.director.say('hello'); this.write(); }
  drain(): TitanEvent[] { const e = this.events; this.events = []; return e; }

  // ───────────── input
  push(i: Intent) {
    if (!this.started || i.t <= this.lastT) return;
    this.lastT = i.t; this.view.sword = i.sword;
    this.lag += (Math.max(0, this.now - i.t) - this.lag) * 0.08;
    if ((i.dash?.ago ?? 0) > 0 || (i.jump?.ago ?? 0) > 0 || (i.slash?.ago ?? 0) > 0) this.early = true;
    this.watch(i);
    if (this.paused || i.t < this.resumedAt) return;
    // The last mast has waited long: whatever he does cuts it.
    if (this.finalFor > FINAL.any && this.live && (i.dash || i.jump || i.raise || i.duck || i.shield)) this.threats.finish(-60);
    this.hero.apply(i.trouble ? { ...i, dash: null, jump: null, slash: null } : i, i.t - this.skew);
    this.threats.resolve();
  }
  /** Nobody there, or too close: wait. */
  private watch(i: Intent) {
    if (i.trouble) { this.good = NaN; if (Number.isNaN(this.bad)) this.bad = i.t; else if (i.t - this.bad > INPUT.badMs && !this.paused) this.pause(Math.max(this.now, i.t), i.trouble); }
    else {
      this.bad = NaN; if (Number.isNaN(this.good)) this.good = i.t;
      if (this.paused && this.paused.why !== 'user' && i.t - this.good >= INPUT.goodMs) this.resume(Math.max(this.now, i.t));
    }
  }
  pause(now: number, why: 'missing' | 'close' | 'user') {
    if (this.paused) { if (why === 'user') this.paused.why = why; this.write(); return; }
    if (!this.started || this.state === 'won' || this.state === 'lost') return;
    this.advance(now); this.paused = { at: this.now, why }; this.emit({ type: 'pause' }); this.write();
  }
  resume(now: number) {
    if (!this.paused) return;
    now = Math.max(now, this.paused.at); this.skew += now - this.paused.at; this.now = this.resumedAt = now; this.paused = null; this.bad = this.good = NaN;
    // Nobody is hit by something that was already on its way when he left; a falling mast starts again.
    this.threats.clear(); this.finalFor = -1; if (this.deadFor >= 0) this.deadFor = 0; this.director.drop(INPUT.peace); this.hero.calm(INPUT.peace);
    this.emit({ type: 'resume' }); this.write();
  }
  retry(now: number) {
    if (this.state !== 'lost') return;
    this.advance(now); this.now = this.resumedAt = Math.max(this.now, now); this.retries++; this.stats.retries++; this.combo = 0; this.state = 'play'; this.finalFor = this.deadFor = this.fallenFor = -1;
    this.threats.clear(); this.storm.clear(); this.masts.ready(this.part); this.tilt.flat(); this.hero.reset(); this.hero.set('play');
    this.emit({ type: 'retry' }); this.emit({ type: 'part', index: this.part }); this.director.retry(); this.write();
  }

  // ───────────── time
  tick(now: number) { if (!this.started) return; if (!this.paused) this.advance(now); else this.now = Math.max(this.now, now); this.write(); }
  private advance(now: number) {
    if (now <= this.now) return;
    const gap = now - this.now; if (gap > INPUT.gapMs) this.skew += gap - INPUT.gapMs;
    this.now = now; const until = now - this.skew + 1e-6;
    while (this.real + STEP_MS <= until) this.step();
  }
  private step() {
    this.real += STEP_MS;
    let pace = 1; for (const s of this.slows) if (this.real < s.until) pace = Math.min(pace, s.pace);
    // A blow that touched him waits for the late picture of the camera: it hangs in the air meanwhile, so that the hurt is seen where it happens.
    if (this.threats.doubt) pace = Math.min(pace, FEEL.doubt);
    if (this.live) pace = Math.min(pace, this.falling());
    if (this.real < this.stopUntil) pace = 0;
    this.pace = pace; const dt = pace * STEP_MS / 1000; this.time += dt;
    this.threats.resolve();
    if (this.state === 'play') this.stats.seconds += STEP_MS / 1000;
    else if (this.state === 'intro' && this.time >= INTRO) { this.state = 'play'; this.hero.set('play'); this.emit({ type: 'part', index: this.part }); this.director.enter(); }
    if (this.combo !== this.lastCombo) { this.lastCombo = this.combo; this.softAt = this.time; } else if (this.combo && this.time - this.softAt > 6) this.combo = 0;
    this.tilt.step(dt); this.masts.step(dt); this.threats.step(dt); this.storm.step(dt); this.hero.step(dt); this.director.step(dt);
    if (this.state === 'play') this.course(dt);
  }
  /** Pace while a mast comes down; counts how long the last one has been waiting. */
  private falling() {
    const f = this.threats.items.find(q => q.v.kind === 'fall' && !q.done)?.v; if (f?.kind !== 'fall') return 1;
    if (f.mast === 'D' && f.angle >= FINAL.angle) { this.finalFor = Math.max(0, this.finalFor) + STEP_MS / 1000; if (this.finalFor > FINAL.alone) this.threats.finish(-60); return FINAL.pace; }
    return f.angle > 0.02 ? FALL.pace : 1;
  }
  /** From a dead mast to the next plate, or to the end. */
  private course(dt: number) {
    const dead = this.masts.dead, T = this.threats;
    if (this.live && dead) {
      if (this.deadFor < 0) { this.deadFor = 0; T.clear(); T.fallen = null; this.director.drop(); }
      const was = this.deadFor; this.deadFor += dt; if (was < FALL.wait && this.deadFor >= FALL.wait) T.begin('fall', { mast: dead.id });
      if (T.fallen) {
        dead.view.state = 'gone'; T.fallen = null; this.deadFor = this.finalFor = -1;
        if (dead.id === 'D') this.endFor = 0; else { this.fallenFor = 0; this.director.say('half'); }
      }
    } else if (this.fallenFor >= 0) {
      this.fallenFor += dt; if (this.fallenFor < FALL.after || this.hero.mode !== 'play') return;
      this.fallenFor = -1; if (this.masts.left) this.director.drop(0.6); else this.lurch();
    } else if (this.flight >= 0) {
      this.flight += dt; if (this.flight < LURCH.time) return;
      this.flight = -1; this.hero.set('play'); this.hero.y = 0; this.hero.safe = 1; this.emit({ type: 'land' }); this.hero.heal(); this.emit({ type: 'part', index: this.part }); this.director.enter();
    } else if (this.endFor >= 0) {
      this.endFor += dt;
      if (this.endFor > FINAL.cheer && !this.cheered) { this.cheered = true; this.hero.set('won'); this.director.say('bye'); }
      if (this.endFor > FINAL.won) { this.state = 'won'; this.emit({ type: 'won' }); }
    }
  }
  private lurch() {
    this.part = (this.part + 1) as Part; this.flight = 0; this.threats.clear(); this.storm.clear(); this.masts.ready(this.part); this.tilt.flat(); this.hero.set('fly');
    this.emit({ type: 'lurch', part: this.part }); this.director.say('lurch');
  }

  // ───────────── for the parts
  emit(e: TitanEvent) { this.events.push(e); }
  stop(ms: number) { this.stopUntil = Math.max(this.stopUntil, this.real + ms); }
  slow(how: readonly [number, number]) { let s = this.slows[0]; for (const q of this.slows) if (q.until < s.until) s = q; s.pace = how[0]; s.until = this.real + how[1]; }
  lose() { this.state = 'lost'; this.combo = 0; this.threats.clear(); this.director.drop(); this.slow(FEEL.down); this.emit({ type: 'lost' }); }

  // ───────────── picture
  private write() {
    const v = this.view; v.now = this.now; v.time = this.time; v.pace = this.paused ? 0 : this.pace; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null;
    v.part = this.part; v.lurch = this.flight < 0 ? null : Math.min(1, this.flight / LURCH.time); v.tilt = this.tilt.now; v.coming = this.tilt.coming; v.stride = this.tilt.stride;
    this.masts.write(); this.threats.write(); this.storm.write(v.storm); this.hero.write(v.hero);
    v.heat = this.director.heat; v.hint = this.director.hint(); v.combo = this.combo;
  }
}
