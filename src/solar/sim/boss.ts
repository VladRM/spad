/** The dragon's body: where it stands and looks, its energy, its openings. */
import { BOSS } from '../frame.ts';
import type { BossAct, DragonBoss, Part, Side } from '../types.ts';
import type { Hero } from './hero.ts';
import { ATTACK, BOSSES, DIRECTOR, EPIC, FEEL, FIRE, SLASH } from './tuning.ts';
import { clamp, towards, wrap } from '../../comun/util.ts';
import type { World } from './world.ts';

/** Where blows land: this far from his middle. */
const SKIN = 2.6;
export type Target = Part | 'tail' | null;
export class Boss {
  x = 0; y = 0; z = 0; yaw = 0;
  act: BossAct = 'intro'; t = 0; private len = 0;
  /** Points left / at the start of the phase, 1 = full. */
  parts: Record<Part, number> = { batteryL: 1, batteryR: 1, core: 1 };
  private full = 1;
  /** Seconds until the next attack may begin. */
  calm = 0;
  /** How long the hero has been beside or behind it / close to it; blows on it while awake lately. */
  private flanked = 0; private front = 0; private hacks = 0; private clawed = 9;
  private flash = { at: -1e9, power: 0, part: 'armour' as DragonBoss['hurt']['part'] };
  private spins = false; /** something soft was struck in the present opening */ private used = false;
  /** Phase 1: the battery struck last, and whether the present opening is on the other side than the one before: then the blow jumps over to both. */
  private side: Part | null = null; private swap = false;
  private readonly w: World;
  constructor(w: World) { this.w = w; }

  /** From -PI to PI: 0 = the hero is in front, + = at its side R. */
  get rel() { return wrap(this.w.hero.theta - this.yaw); }
  /** Guard down: the time to strike. / Seconds of it left. */
  get helpless() { return this.act === 'stuck' || this.act === 'open' || this.act === 'stunned'; }
  get left() { return this.len - this.t; }
  /** Can be hurt at all. */
  get touchable() { return this.act !== 'intro' && this.act !== 'break' && this.act !== 'defeated'; }
  get exposed(): Target {
    if (!this.touchable) return null;
    if (this.act === 'final') return 'core';
    if (this.y > SLASH.high) return null;
    const a = Math.abs(this.rel);
    if (a > BOSS.back) return 'tail';
    if (a >= BOSS.front) return this.rel > 0 ? 'batteryR' : 'batteryL';
    return this.act === 'stunned' && this.w.phase === 2 ? 'core' : null;
  }
  set(act: BossAct, len = 0) { if (act === 'stuck' || act === 'open' || act === 'stunned') this.swap = false; this.act = act; this.t = 0; this.len = len; this.flanked = 0; this.spins = this.used = false; }
  /** Beginning of a phase. */
  ready(phase: 0 | 1 | 2) {
    const p = this.parts, d = BOSSES.recharge;
    if (phase === 0) p.batteryL = p.batteryR = 1;
    else if (phase === 1) { if (p.batteryL <= 0) p.batteryR = Math.max(d, p.batteryR); else if (p.batteryR <= 0) p.batteryL = Math.max(d, p.batteryL); else { p.batteryL = 0; p.batteryR = 1; } }
    else p.batteryL = p.batteryR = 0;
    p.core = 1; this.full = phase === 1 ? Math.max(p.batteryL, p.batteryR) : 1; this.calm = DIRECTOR.first; this.side = null; this.swap = false; this.hacks = this.front = 0;
  }
  /** After losing: the same phase again; half of what was done to it stays done. */
  again(phase: 0 | 1 | 2) {
    const p = this.parts, { batteryL, batteryR, core } = p, full = this.full, keep = Math.min(0.95, BOSSES.keep + BOSSES.keepMore * (this.w.retries - 1)), back = (x: number, top = 1) => x + (top - x) * (1 - keep);
    this.x = this.z = 0; this.land(); this.yaw = Math.atan2(this.w.hero.x, this.w.hero.z); this.ready(phase);
    if (phase === 0) { p.batteryL = back(batteryL); p.batteryR = back(batteryR); } else if (phase === 1) { this.full = full; p[batteryL > 0 ? 'batteryL' : 'batteryR'] = back(batteryL > 0 ? batteryL : batteryR, full); } else p.core = this.w.director.stand === 1 ? Math.min(BOSSES.again, back(core)) : back(core);
    this.set('idle'); this.calm = BOSSES.retry;
  }

  /** Up while an attack holds him there, else down again, however it ended. */
  private fly(dt: number) {
    const to = this.w.attacks.height; if (!dt) return;
    if (to) { if (!this.y) this.w.emit({ type: 'takeoff' }); this.y += (to - this.y) * (1 - Math.exp(-BOSSES.rise * dt)); }
    else if (this.y) { this.y -= BOSSES.sink * dt; if (this.y <= 0) this.land(); }
  }
  private land() { if (this.y) this.w.emit({ type: 'touchdown', x: this.x, z: this.z }); this.y = 0; }
  /** On the way to a place in the air. */
  glide(x: number, z: number, dt: number) { const k = 1 - Math.exp(-BOSSES.glide * dt); this.x += (x - this.x) * k; this.z += (z - this.z) * k; }

  step(dt: number) {
    const w = this.w, h = w.hero; this.t += dt; this.clawed += dt;
    h.look();
    const a = w.attacks.now; let look = this.rel;
    let speed = 0;
    if (this.act === 'idle' && w.live) {
      this.flanked = Math.abs(look) > BOSS.front ? this.flanked + dt : 0;
      const turn = BOSSES.turn[w.phase]; speed = this.flanked > BOSSES.flanked ? BOSSES.quick : turn + (BOSSES.quick - turn) * h.circling;
    } else if (this.act === 'attack' && a?.stage === 'warn' && !((a.id === 'charge' || a.id === 'breath') && a.locked)) {
      // A hero who only runs round and round is kept in front.
      const ahead = h.ahead(a.id === 'charge' || a.id === 'breath' ? 0.8 : 0.4); look = wrap(look + ahead); speed = Math.max(BOSSES.aim[a.id], ahead ? 1.7 : 0);
    } else if (this.spins && this.t < BOSSES.spinFor) speed = BOSSES.spin;
    else if (this.act === 'intro') speed = 2;
    if (speed) this.yaw = wrap(this.yaw + towards(0, look, speed * dt));
    this.front = this.helpless ? 0 : h.r < DIRECTOR.clawNear && Math.abs(look) < BOSS.back ? this.front + dt : Math.max(0, this.front - dt * 0.5);
    this.hacks = Math.max(0, this.hacks - dt * 0.3);
    this.fly(dt);
    if (this.act === 'idle') this.idle(dt);
    else if (this.act === 'attack') { if (w.attacks.step(dt)) this.over(); }
    else if (this.len && this.t >= this.len) {
      if (this.act === 'break') { w.phase = Math.min(2, w.phase + 1) as 0 | 1 | 2; this.ready(w.phase); w.director.enter(); w.emit({ type: 'phase', index: w.phase }); }
      else { this.calm = Math.max(this.calm, w.director.breath(true)); if (this.len > 1.5) w.director.opening(this.used); }
      this.set('idle');
    }
  }
  private idle(dt: number) {
    const w = this.w, far = Math.hypot(this.x, this.z); this.calm -= dt;
    if (far > 0.05) { const d = Math.min(far, BOSSES.walk * dt); this.x -= this.x / far * d; this.z -= this.z / far * d; }
    if (!w.live || this.y || w.phase === 2 && this.parts.core <= 0) return;
    if ((this.front > DIRECTOR.clawAfter || this.hacks >= DIRECTOR.clawBlows) && this.clawed > DIRECTOR.clawEvery && w.hero.r < DIRECTOR.clawNear && w.director.last !== 'claw' && w.director.stand !== 1) { this.clawed = 0; this.hacks = 0; this.front = 0; w.director.claw(); }
    else if (this.calm > 0 || far > BOSSES.near) return;
    this.start();
  }
  private start(chained = false) { const w = this.w, p = w.director.next(); this.set('attack'); w.attacks.begin(p, w.rnd() < 0.5 ? 'L' : 'R' as Side, w.director.more, chained); }
  /** An attack has ended: the next of the string, an opening, or breath. */
  private over() {
    const w = this.w, a = w.attacks.now!, r = a.outcome ?? 'evaded', last = w.director.stand === 1 && !w.director.more, more = w.me.open * (1 + ATTACK.bonus * Math.max(0, w.director.chain - 1)); w.attacks.cancel();
    // However it went: after the last stand it has nothing left.
    if (last) { w.director.end(); this.stun('wall', DIRECTOR.stand.wall); return; }
    if (r === 'hurt') { w.director.drop(); this.calm = w.director.breath(false) + DIRECTOR.afterHurt; this.set('open', (ATTACK.openHurt + ATTACK.gloat * Math.max(0, w.director.ease)) * w.me.open); w.director.rescue(); return; }
    if (w.director.more && (w.director.stand === 1 || !(a.id === 'charge' && r === 'evaded'))) { this.start(true); return; }
    w.director.drop(); this.calm = 0;
    if (r === 'shield' && (a.id === 'stab' || a.id === 'charge' || a.id === 'sweep')) this.set('open', ATTACK.openShield * w.me.open);
    else if (a.id === 'stab') { this.set('stuck', ATTACK.stuck[w.phase] * more); w.emit({ type: 'stuck' }); w.director.say('stuck'); }
    else if (a.id === 'charge') this.stun('wall', ATTACK.wall * more);
    else if (ATTACK.open[a.id]) this.set('open', ATTACK.open[a.id] * more);
    else { this.calm = w.director.breath(false); this.set('idle'); }
  }
  private stun(why: 'wall' | 'reflect' | 'epic' | 'parry', len: number) {
    const w = this.w, left = this.act === 'stunned' || this.act === 'stuck' ? this.len - this.t : 0;
    w.director.drop(); w.attacks.cancel(); this.calm = 0; this.set('stunned', Math.max(left, len)); this.spins = why === 'wall' && w.phase === 2; w.emit({ type: 'stun', why }); w.director.say(why);
  }

  /** His claw was thrown back. */
  parried() { this.stun('parry', BOSSES.parryStun * this.w.me.open); }

  // ───────────── damage
  /** The hero's blow lands. */
  struck(b: Hero['blow']) {
    const w = this.w, h = w.hero, n = b.n as 1 | 2 | 3;
    if (h.r > SLASH.reach || this.y > SLASH.high || this.act === 'defeated') { w.combo = 0; w.emit({ type: 'miss' }); return; }
    if (!this.helpless) this.hacks++;
    const fire = h.burn(FIRE.blow), at = this.exposed, soft = at !== null, power = SLASH.damage[n - 1] * (0.85 + 0.3 * b.power) * (b.tired ? SLASH.tired : b.leap ? SLASH.leap : 1) * (b.rush ? SLASH.rush : 1) * (fire ? FIRE.power : 1);
    const how = at === null ? (this.helpless ? SLASH.dented * (this.act === 'open' ? SLASH.breath : SLASH.helpless) : SLASH.armour + SLASH.softer * w.retries) : (this.act === 'open' ? SLASH.breath : this.helpless ? SLASH.helpless : SLASH.awake) * (at === 'tail' ? SLASH.tail : at === 'core' ? SLASH.core : this.parts[at] > 0 ? SLASH.battery : SLASH.wreck);
    if (w.phase === 0 && this.helpless && (at === 'batteryL' || at === 'batteryR')) { if (this.side && at !== this.side) this.swap = true; this.side = at; }
    if (soft) { this.used = true; if (at !== 'core') w.director.knows = true; b.soft++; w.combo++; w.stats.hits++; w.stats.best = Math.max(w.stats.best, w.combo); if (n === 3 && b.soft === 3) h.gain(EPIC.combo); }
    else if (this.touchable) { w.combo = 0; w.director.hacked(); }
    if (n === 3 && this.act !== 'attack' && this.act !== 'final') { const d = SLASH.push * (soft ? 1 : 0.4); this.x -= Math.sin(h.theta) * d; this.z -= Math.cos(h.theta) * d; }
    w.stop(soft ? FEEL.stop[n - 1] : FEEL.stopArmour);
    this.damage(power * how * SLASH.phase[w.phase] * (this.swap && this.helpless && at === this.side ? SLASH.swap : 1), at, n, soft ? clamp((this.helpless ? 0.45 : 0.15) + 0.2 * n + (b.leap ? 0.2 : 0)) : this.helpless ? 0.35 : 0.15, fire, b.degrees);
  }
  /** Its own bolt came back; `weak`: from a shield that was only full. */
  zapped(weak = false) { if (!this.touchable || this.act === 'final') return; this.damage(weak ? BOSSES.volley : BOSSES.reflect, this.exposed ?? this.aim, 0, 0.7); if (this.act !== 'break' && (this.act as BossAct) !== 'final' && this.w.director.stand !== 1) this.stun('reflect', (weak ? BOSSES.volleyStun : BOSSES.reflectStun) * this.w.me.open); }
  /** The blade of light arrives: breaks through armour. */
  cleft() {
    const w = this.w; w.stop(FEEL.stopEpic);
    if (this.act === 'final') { this.damage(0, 'core', 0, 1); this.set('defeated'); w.finish(); return; }
    if (!this.touchable) return;
    const d = w.director, open = this.helpless, left = open ? this.left : 0, stand = d.stand; w.attacks.clear();
    // Kept for the last stand, it breaks it off.
    if (stand === 1) { d.end(); this.damage(EPIC.damage, 'core', 0, 1); if ((this.act as BossAct) !== 'final') this.stun('epic', DIRECTOR.stand.wall); return; }
    this.damage(open ? EPIC.big : EPIC.damage, this.exposed ?? this.aim, 0, 1); if (this.act !== 'break' && (this.act as BossAct) !== 'final' && d.stand === stand) this.stun('epic', Math.max(EPIC.stun, left + EPIC.longer));
  }
  /** The short way round to something soft. */
  get way(): Side { const p = this.parts; return this.w.phase === 1 ? (p.batteryR > 0 ? 'R' : 'L') : this.rel < 0 ? 'L' : 'R'; }
  /** The part that the phase is about. */
  private get aim(): Part { const p = this.parts; return this.w.phase === 2 ? 'core' : p.batteryR <= 0 ? 'batteryL' : p.batteryL <= 0 ? 'batteryR' : p.batteryL < p.batteryR || (p.batteryL === p.batteryR && this.rel < 0) ? 'batteryL' : 'batteryR'; }
  private damage(points: number, at: Target, n: 0 | 1 | 2 | 3, power: number, fire = false, degrees = -90) {
    const w = this.w, h = w.hero, part = at ?? 'armour'; this.flash.at = w.real; this.flash.power = power; this.flash.part = part;
    const y = (part === 'tail' ? 1.9 : part === 'core' ? 1.5 : 1.7) + h.y * 0.4; w.emit({ type: 'hit', part, power, n, combo: w.combo, x: this.x + Math.sin(h.theta) * SKIN, y, z: this.z + Math.cos(h.theta) * SKIN, fire, degrees, deep: this.helpless || this.act === 'final' });
    if (!this.touchable || this.act === 'final') return;
    const to: Part = w.phase === 0 && (at === 'batteryL' || at === 'batteryR') ? at : this.aim, weak = Math.min(BOSSES.weakMax, 1 + BOSSES.weaker * w.retries + BOSSES.mercy * Math.max(0, w.director.ease));
    this.parts[to] = Math.max(0, this.parts[to] - points * weak / 100);
    if (n && this.swap && this.helpless && to === this.side) { const o = to === 'batteryL' ? 'batteryR' : 'batteryL'; this.parts[o] = Math.max(Math.min(this.parts[o], BOSSES.spark), this.parts[o] - points * weak / 100); }
    if (w.phase === 2 && w.director.stand < 2 && this.parts.core <= DIRECTOR.stand.from) {
      this.parts.core = Math.max(this.parts.core, DIRECTOR.stand.from); if (w.director.stand) return;
      w.attacks.clear(); w.director.lastStand(); w.slow(FEEL.stand); h.heal(); this.set('idle'); this.calm = DIRECTOR.stand.calm; return;
    }
    if (this.parts[to] > 0) return;
    w.attacks.clear(); w.director.drop(); w.emit({ type: 'break', part: to });
    if (w.phase < 2) { w.stop(FEEL.stopBreak); w.slow(FEEL.break); this.set('break', BOSSES.break); h.heal(); w.director.say(w.phase === 0 ? 'break1' : 'break2'); }
    else { w.slow(FEEL.final); this.set('final'); w.emit({ type: 'final' }); w.director.say('final'); }
  }

  /** 0..1 of everything. */
  get hp() {
    const p = this.parts, s = BOSSES.share; if (this.act === 'final' || this.act === 'defeated') return 0;
    if (this.w.phase === 0) return 1 - s[0] * (1 - Math.min(p.batteryL, p.batteryR));
    return this.w.phase === 1 ? (this.act === 'break' ? s[2] : s[2] + s[1] * Math.max(p.batteryL, p.batteryR) / this.full) : s[2] * p.core;
  }
  write(v: DragonBoss) {
    v.x = this.x; v.y = this.y; v.z = this.z; v.yaw = this.yaw; v.act = this.act; v.since = this.t; v.k = this.len ? clamp(this.t / this.len) : 0; v.hp = this.hp;
    v.parts.batteryL = this.parts.batteryL; v.parts.batteryR = this.parts.batteryR; v.parts.core = this.parts.core; v.exposed = this.exposed;
    v.hurt.since = Math.min(99999, this.w.real - this.flash.at); v.hurt.power = this.flash.power; v.hurt.part = this.flash.part;
  }
}
