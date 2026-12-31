/**
 * The fight with the Sun Dragon. Pure and deterministic: no DOM, no three, no clock; chance comes from the seed.
 * push() every sample of the player, tick(now) once per picture, read `view`, drain() the events.
 * `view` is ONE object that is written again on every tick (no garbage): copy what must be remembered.
 *
 * Three clocks: `now` (epoch), `real` = now without the pauses (input, hit-stop, holding damage back), `time` = fight seconds, bent by `pace`.
 */
import type { Hand } from '../../track/types.ts';
import { fakeView } from '../fake.ts';
import type { BossAttack, Intent, SolarEvent, SolarStats, SolarView } from '../types.ts';
import { Attacks } from './attacks.ts';
import { Boss } from './boss.ts';
import { Director } from './director.ts';
import { Hero } from './hero.ts';
import { BOSSES, EPIC, FEEL, FINAL, INPUT, PLAYER, STEP_MS } from './tuning.ts';
import { random } from '../../comun/util.ts';
import type { World } from './world.ts';

export interface FightOptions { seed: number; hand: Hand; /** start at this phase (tests, continue) */ phase?: 0 | 1 | 2 }
type State = 'intro' | 'fight' | 'lost' | 'won';

export class Fight implements World {
  real = 0; time = 0; phase: 0 | 1 | 2; combo = 0; retries = 0; finalFor = -1;
  readonly rnd: () => number;
  readonly hero: Hero; readonly boss: Boss; readonly attacks: Attacks; readonly director: Director;
  readonly stats: SolarStats = { seconds: 0, hits: 0, best: 0, heartsLost: 0, perfect: 0, reflected: 0, epics: 0, jumps: 0, ducks: 0, dashes: 0, retries: 0, parries: 0, fires: 0 };
  readonly view: SolarView;
  private readonly spare: BossAttack = { id: 'stab', stage: 'warn', k: 0, left: 0, len: 0, side: 'R', nth: 1, of: 1, x: 0, z: 0, locked: false, dir: 0, blocked: false };
  private state: State = 'intro'; private started = false;
  private now = 0; private skew = 0;
  private events: SolarEvent[] = [];
  private stopUntil = 0; private slows = [{ pace: 1, until: 0 }, { pace: 1, until: 0 }, { pace: 1, until: 0 }]; private pace = 1;
  /** Late samples or moves that began earlier: a camera. Until proven, believe the player. */
  private lag = 60; private early = false;
  private paused: { at: number; why: 'missing' | 'close' | 'user' } | null = null;
  private resumedAt = -Infinity; private bad = NaN; private good = NaN; private lastT = -Infinity;
  /** Fight seconds since the last blow was struck; -1 before. */
  private endFor = -1; private cheered = false; private softAt = 0;

  constructor(o: FightOptions) {
    this.rnd = random(o.seed); this.phase = o.phase ?? 0;
    this.hero = new Hero(this, o.hand); this.boss = new Boss(this); this.attacks = new Attacks(this); this.director = new Director(this);
    this.boss.ready(this.phase); this.boss.set('intro', 0);
    this.view = { ...fakeView(), state: 'intro', hazards: this.attacks.hazards, stats: this.stats, phase: this.phase };
    this.write();
  }
  get camera() { return this.early || this.lag > 25; }
  get me() { return this.camera ? PLAYER.camera : PLAYER.keys; }
  get live() { return this.state === 'fight' && this.endFor < 0; }

  start(now: number) { if (this.started) return; this.started = true; this.now = this.resumedAt = now; this.skew = 0; this.real = now; this.director.say('hello'); this.write(); }
  drain(): SolarEvent[] { const e = this.events; this.events = []; return e; }

  // ───────────── input
  push(i: Intent) {
    if (!this.started || i.t <= this.lastT) return;
    this.lastT = i.t; this.view.sword = i.sword;
    this.lag += (Math.max(0, this.now - i.t) - this.lag) * 0.08;
    if ((i.dash?.ago ?? 0) > 0 || (i.jump?.ago ?? 0) > 0 || (i.slash?.ago ?? 0) > 0) this.early = true;
    this.watch(i);
    if (this.paused || i.t < this.resumedAt) return;
    this.hero.apply(i.trouble ? { ...i, dash: null, jump: null, slash: null } : i, i.t - this.skew);
    this.attacks.resolve();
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
    // Nobody is hit by something that was already on its way when he left.
    this.attacks.clear(); this.director.drop(); this.hero.calm(INPUT.peace); if (this.boss.act === 'attack') this.boss.set('idle'); this.boss.calm = Math.max(this.boss.calm, INPUT.peace);
    this.emit({ type: 'resume' }); this.write();
  }
  retry(now: number) {
    if (this.state !== 'lost') return;
    this.advance(now); this.now = this.resumedAt = Math.max(this.now, now); this.retries++; this.stats.retries++; this.combo = 0; this.state = 'fight'; this.finalFor = -1;
    this.attacks.clear(); this.boss.again(this.phase); this.hero.reset(0.5); this.hero.set('play');
    this.emit({ type: 'retry' }); this.emit({ type: 'phase', index: this.phase }); this.director.retry(); this.write();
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
    if (this.hero.bending) pace = Math.min(pace, EPIC.pace);
    // A blow that touched him waits for the late picture of the camera: it hangs in the air meanwhile, so that the hurt is seen where it happens.
    if (this.attacks.doubt) pace = Math.min(pace, FEEL.doubt);
    if (this.finalFor >= 0 && this.endFor < 0) { this.finalFor += STEP_MS / 1000; pace = Math.min(pace, FINAL.pace); if (this.finalFor > FINAL.alone) this.hero.fire(); }
    if (this.real < this.stopUntil) pace = 0;
    this.pace = pace; const dt = pace * STEP_MS / 1000; this.time += dt;
    this.attacks.resolve();
    if (this.state === 'fight') this.stats.seconds += STEP_MS / 1000;
    else if (this.state === 'intro' && this.time >= BOSSES.intro) { this.state = 'fight'; this.hero.set('play'); this.boss.set('idle'); this.emit({ type: 'phase', index: this.phase }); }
    if (this.combo !== this.lastCombo) { this.lastCombo = this.combo; this.softAt = this.time; } else if (this.combo && this.time - this.softAt > 6) this.combo = 0;
    this.boss.step(dt); this.attacks.travel(dt); this.hero.step(dt); this.director.step(dt);
    if (this.boss.act === 'final' && this.finalFor < 0) { this.finalFor = 0; this.hero.raise.up = false; }
    if (this.endFor >= 0 && this.state === 'fight') {
      this.endFor += dt;
      if (this.endFor > FINAL.cheer && !this.cheered) { this.cheered = true; this.hero.set('won'); this.director.say('bye'); }
      if (this.endFor > FINAL.won) { this.state = 'won'; this.emit({ type: 'won' }); }
    }
  }
  private lastCombo = 0;

  // ───────────── for the parts
  emit(e: SolarEvent) { this.events.push(e); }
  stop(ms: number) { this.stopUntil = Math.max(this.stopUntil, this.real + ms); }
  slow(how: readonly [number, number]) { let s = this.slows[0]; for (const q of this.slows) if (q.until < s.until) s = q; s.pace = how[0]; s.until = this.real + how[1]; }
  lose() { this.state = 'lost'; this.combo = 0; this.attacks.clear(); this.director.drop(); this.boss.set('idle'); this.slow(FEEL.down); this.emit({ type: 'lost' }); }
  finish() { this.endFor = 0; this.slow(FEEL.defeated); }

  // ───────────── picture
  private write() {
    const v = this.view; v.now = this.now; v.time = this.time; v.pace = this.paused ? 0 : this.pace; v.state = this.paused ? 'paused' : this.state; v.why = this.paused?.why ?? null; v.phase = this.phase;
    this.boss.write(v.boss); this.attacks.write(v.boss, this.spare); this.hero.write(v.hero);
    v.heat = this.director.heat; v.hint = this.director.hint(); v.combo = this.combo;
  }
}
