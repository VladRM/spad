/**
 * The attacks as real shapes in the arena: where they are, whom they touch, and the fair judgement of a player seen by a camera.
 * A shape that touches the hero makes a Contact. It is judged by where the BODY was at that moment, and damage waits a little for late samples.
 */
import { ARENA, DIVE, FLY, HERO, JET, LOW_FIRE } from '../frame.ts';
import type { AttackId, BossAttack, DragonBoss, Hazard, Side } from '../types.ts';
import { times } from './director.ts';
import { ATTACK, BOSSES, EPIC, FEEL, HINT, SHIELD } from './tuning.ts';
import { clamp, easeOut, wrap } from '../../comun/util.ts';
import type { World } from './world.ts';

type Shape = 'spot' | 'tail' | 'ring' | 'bolt' | 'line' | 'claw' | 'jet' | 'scythe';
export type Outcome = 'evaded' | 'shield' | 'reflect' | 'parry' | 'hurt';
interface Contact {
  attack: AttackId; shape: Shape; at: number;
  /** Boss, hero and the state of his last dash at that moment. */
  bx: number; bz: number; theta: number; r: number; y: number; dash: number; dashed: number; yaw: number;
  /** Place and direction of the shape; for bolts whether it flies high. */
  x: number; z: number; dir: number; high: boolean;
  /** A single lunge, begun before he could see the ring, has carried him into it: it passes, without praise. */
  lunge: boolean;
  /** The word beside the hero asked for this jump: it may come as early as the word. */
  told: boolean;
  /** Of the present attack: tells it how it ended. */
  own: Attack | null;
}
interface Attack {
  id: AttackId; stage: 'warn' | 'hit' | 'after'; t: number; len: number; side: Side; nth: number; of: number;
  x: number; z: number; dir: number; locked: boolean;
  /** Worst thing that happened so far; null = nothing judged yet. */
  outcome: Outcome | null; touched: boolean; speed: number; gone: number;
  /** Another attack of the string follows. */
  more: boolean;
  /** Bolts that ended in the shield; seconds of the breath that burned on it. / Its fire is on the sword already. / It burns on the shield now. */
  caught: number; lit: boolean; blocked: boolean;
  /** Length of the dive. / The present sun is on its way down. */
  run: number; falls: boolean;
}
type Mover = { h: Hazard; t: number; done: boolean; dead: boolean; own: Attack | null; nth: number; /** bolt: from, to */ fx: number; fy: number; fz: number; tx: number; ty: number; tz: number; high: boolean; /** sent back by the full shield, not by a perfect one */ weak: boolean; /** the word was shown for it */ told: boolean };
const BAD: Record<Outcome, number> = { evaded: 0, parry: 1, reflect: 1, shield: 2, hurt: 3 };
/** Attacks that come along a lane; who steps out of it in time is not followed. */
const LANE: ReadonlySet<AttackId> = new Set(['charge', 'breath']), STEPPED: ReadonlySet<AttackId> = new Set(['stab', 'charge', 'breath', 'rain']);

export class Attacks {
  now: Attack | null = null;
  readonly hazards: Hazard[] = [];
  private movers: Mover[] = [];
  private waiting: Contact[] = [];
  private id = 0;
  private readonly w: World;
  constructor(w: World) { this.w = w; }

  // ───────────── one attack
  begin(id: AttackId, side: Side, more: boolean, chained = false) {
    const w = this.w, warn = w.director.warning(id, chained), of = times(id, w.phase, !more && !chained);
    this.now = { id, stage: 'warn', t: 0, len: warn, side, nth: 1, of, x: w.hero.x, z: w.hero.z, dir: w.boss.yaw, locked: false, outcome: null, touched: false, speed: 0, gone: 0, more, caught: 0, lit: false, blocked: false, run: 1, falls: false };
    w.emit({ type: 'warn', attack: id, seconds: warn, side, nth: 1 });
    if (id === 'rain') w.director.say('rain');
  }
  /** Returns true when the attack is over. */
  step(dt: number): boolean {
    const a = this.now, w = this.w, b = w.boss, h = w.hero; if (!a) return true;
    a.t += dt;
    if (a.id === 'rain' && a.stage !== 'after') b.glide(0, 0, dt);
    const lock = ATTACK.lock[a.id];
    if (a.stage === 'warn') {
      if (!a.locked) {
        // Room for a long run: he backs off over the middle to the far side.
        if (a.id === 'charge') { const far = Math.hypot(h.x, h.z) || 1; b.glide(-h.x / far * BOSSES.back, -h.z / far * BOSSES.back, dt); }
        if (LANE.has(a.id)) { a.dir = b.yaw; const d = rimFrom(b.x, b.z, a.dir, a.id === 'charge' ? ARENA.boss : ARENA.floor); a.x = b.x + d * Math.sin(a.dir); a.z = b.z + d * Math.cos(a.dir); }
        else if (a.id === 'bolt' || a.id === 'stab' || a.id === 'rain') {
          // Seen from far enough before the lock, the aim runs ahead of a hero who only circles.
          const soon = clamp(1.6 - (a.len - a.t - (lock ?? 0)) * 2), t = h.theta + (a.id === 'bolt' ? 0 : h.ahead(lock ?? 0) * soon); a.x = b.x + h.r * Math.sin(t); a.z = b.z + h.r * Math.cos(t);
        }
        // Who steps when it is time for it is not followed any more, with or without a word; who only runs round and round is.
        const early = STEPPED.has(a.id) && h.dash.t < 0.05 && this.calls && (w.director.tells(a.id) || !h.circling);
        if (lock && (early || a.len - a.t <= lock)) { a.locked = true; w.emit({ type: 'lock', attack: a.id }); }
      }
      if (a.id === 'scythe') a.dir = b.yaw + (a.side === 'R' ? 1 : -1) * ATTACK.scytheArc;
      if (a.id === 'rain' && !a.falls && a.len - a.t <= ATTACK.fall) { a.falls = true; this.add({ kind: 'meteor', id: ++this.id, x: a.x, z: a.z, k: 0 }, a); }
      if (a.t < a.len) return false;
      a.stage = 'hit'; a.t = 0; a.len = ATTACK.hit[a.id]; a.locked = true; a.touched = false; this.strike(a);
      return false;
    }
    if (a.stage === 'hit') {
      const fan = a.id === 'sweep' || a.id === 'scythe'; if (fan) this.sweep(a); else if (a.id === 'breath') this.burn(a, dt);
      if (a.id === 'charge' ? !this.charge(a, dt) : a.t < a.len) return false;
      if ((fan || a.id === 'breath') && !a.touched) { a.touched = true; this.settle(a, 'evaded', a.id, false); }
      if (a.nth < a.of) { a.nth++; a.stage = 'warn'; a.t = 0; a.falls = false; a.len = ATTACK.again[a.id as keyof typeof ATTACK.again] * (a.id === 'bolt' ? 1 : w.me.again); a.locked = false; w.emit({ type: 'warn', attack: a.id, seconds: a.len, side: a.side, nth: a.nth }); return false; }
      a.stage = 'after'; a.blocked = false; a.t = 0; a.len = (a.more ? ATTACK.chain : ATTACK.after)[a.id];
      return false;
    }
    // A string goes on at once, except that rings and bolts still in the air are waited for.
    if (a.t < a.len || this.waiting.some(c => c.own === a)) return false;
    if (a.id === 'bolt' && this.movers.some(m => m.own === a && !m.done && m.h.kind === 'bolt' && !m.h.mine)) return false;
    return true;
  }
  private strike(a: Attack) {
    const w = this.w, b = w.boss, h = w.hero;
    if (a.id === 'stab' || a.id === 'rain') { for (const m of this.movers) if (m.own === a) m.dead = true; this.touch('spot', a.id, a.x, a.z, 0, false, a); w.emit({ type: 'strike', attack: a.id, nth: a.nth, x: a.x, z: a.z }); }
    else if (a.id === 'claw') { w.emit({ type: 'strike', attack: a.id, nth: 1, x: h.x, z: h.z }); this.touch('claw', a.id, b.x, b.z, b.yaw, false, a); }
    else if (a.id === 'charge') a.run = Math.max(1, Math.hypot(a.x - b.x, a.z - b.z));
    else if (a.id === 'sweep' || a.id === 'scythe' || a.id === 'breath') w.emit({ type: 'strike', attack: a.id, nth: 1, x: b.x, z: b.z });
    else if (a.id === 'wave') {
      this.add({ kind: 'ring', id: ++this.id, x: b.x, z: b.z, r: ATTACK.ringStart, max: ATTACK.ringMax, h: LOW_FIRE }, a);
      w.emit({ type: 'strike', attack: a.id, nth: a.nth, x: b.x, z: b.z });
    } else if (a.id === 'bolt') {
      // Aims ahead of a steady runner; a sudden step, or a squat after it left, is not foreseen.
      const theta = h.theta + h.run * ATTACK.boltFlight, high = !h.duck.on, dir = Math.atan2(h.x - b.x, h.z - b.z), m = this.add({ kind: 'bolt', id: ++this.id, x: 0, y: 0, z: 0, mine: false }, a);
      m.fx = b.x + ATTACK.boltStart * Math.sin(dir); m.fz = b.z + ATTACK.boltStart * Math.cos(dir); m.fy = ATTACK.boltFrom;
      m.tx = b.x + h.r * Math.sin(theta); m.tz = b.z + h.r * Math.cos(theta); m.ty = high ? ATTACK.boltHigh : ATTACK.boltLow; m.high = high; this.move(m, 0);
    }
  }
  /** Tail in the air or jet along the floor: where it is now, relative to his look. */
  private sweep(a: Attack) {
    const b = this.w.boss, h = this.w.hero, s = a.side === 'R' ? 1 : -1, jet = a.id === 'scythe', arc = jet ? ATTACK.scytheArc : ATTACK.sweepArc, at = s * arc * (1 - 2 * clamp(a.t / a.len)), rel = wrap(h.theta - b.yaw);
    a.dir = b.yaw + at;
    if (a.touched || Math.abs(rel) > arc || (!jet && h.r > ATTACK.sweepReach) || s * (at - rel) > 0) return;
    a.touched = true; this.touch(jet ? 'scythe' : 'tail', a.id, b.x, b.z, b.yaw, false, a);
  }
  /** The great fire burns along its lane: into the shield, at who has none, past who has left. */
  private burn(a: Attack, dt: number) {
    const w = this.w, b = w.boss, h = w.hero, s = Math.sin(a.dir), c = Math.cos(a.dir), dx = h.x - b.x, dz = h.z - b.z;
    const before = dx * s + dz * c > 0, inside = before && Math.abs(dx * c - dz * s) < JET + ATTACK.body; a.blocked = inside && h.shield.on;
    // Judged once at the beginning, wherever he is; again only when he lets go of the shield or walks into it.
    const bare = !h.shield.on && w.real > h.shield.to + w.me.shieldKeepMs && h.dash.t >= HERO.dashTime;
    if ((a.touched ? inside && bare && a.outcome !== 'hurt' : before) && !this.waiting.some(k => k.own === a)) { a.touched = true; this.touch('jet', a.id, b.x, b.z, a.dir, false, a); }
    if (!a.blocked) return;
    a.caught += dt; h.spend(SHIELD.burn * dt);
    if (!a.lit && a.caught >= ATTACK.catch * a.len) { a.lit = true; h.ignite(); }
  }
  /** Runs along its line; true at the bumpers. */
  private charge(a: Attack, dt: number) {
    const w = this.w, b = w.boss, h = w.hero, s = Math.sin(a.dir), c = Math.cos(a.dir);
    a.speed = Math.min(ATTACK.chargeSpeed, a.speed + ATTACK.chargeGrip * dt);
    const left = (a.x - b.x) * s + (a.z - b.z) * c, go = Math.min(left, a.speed * dt); b.x += s * go; b.z += c * go;
    if (!a.touched && (h.x - b.x) * s + (h.z - b.z) * c < ATTACK.chargeNose) { a.touched = true; this.touch('line', a.id, b.x, b.z, a.dir, false, a); }
    if (left - go > 0.01) return false;
    if (!a.touched) { a.touched = true; this.settle(a, 'evaded', a.id, false); }
    if (this.waiting.some(k => k.own === a)) return false;
    w.emit({ type: 'strike', attack: a.id, nth: 1, x: b.x + s * 2.4, z: b.z + c * 2.4 });
    return true;
  }
  /** Seconds until the move that answers begins to work (a little less than 0: it does); Infinity = nothing to do. What still flies counts, too. */
  private get due() {
    const a = this.now, h = this.w.hero, b = this.w.boss; if (!a) return Infinity;
    const left = a.stage === 'warn' ? a.len - a.t : a.stage === 'hit' ? 0 : Infinity;
    if (a.id === 'scythe') {
      const k = (1 - (a.side === 'R' ? 1 : -1) * b.rel / ATTACK.scytheArc) / 2, s = (a.stage === 'warn' ? left : -a.t) + k * ATTACK.hit.scythe;
      return a.stage === 'after' || k < 0 || k > 1 || s < 0 ? Infinity : s - HERO.airtime;
    }
    // Out of the circle: this one is done, the word comes again with the next.
    if (a.id === 'rain' && (a.stage !== 'warn' || (a.locked && Math.hypot(h.x - a.x, h.z - a.z) > ATTACK.rainRadius + ATTACK.body))) return Infinity;
    if (a.id === 'wave') {
      let s = a.stage === 'warn' ? left + (h.r - ATTACK.ringStart) / ATTACK.ringSpeed : Infinity;
      for (const { h: q, done } of this.movers) if (!done && q.kind === 'ring') s = Math.min(s, (Math.hypot(h.x - q.x, h.z - q.z) - q.r) / ATTACK.ringSpeed);
      return s - HERO.airtime;
    }
    // The arms stay crossed until the last bolt has landed.
    if (a.id === 'bolt' && (a.nth > 1 && a.stage !== 'after' || this.movers.some(m => m.own === a && !m.done))) return 0;
    return left - (HINT.works[a.id] ?? 0);
  }
  /** It is time for the word: whoever does what it says, as soon as he has read it, is safe. */
  get calls() { return this.due <= this.w.me.lead; }
  /** From the take-off to the bumpers. */
  get diving() { return this.now?.id === 'charge'; }
  /** So high he wants to be now. */
  get height() { const a = this.now; return a?.id === 'charge' && a.stage === 'warn' ? FLY.dive : a?.id === 'rain' && a.stage !== 'after' ? FLY.rain : 0; }
  cancel() { this.now = null; for (const c of this.waiting) c.own = null; }
  /** Takes away everything that could hurt; what is the hero's flies on. */
  clear() { this.cancel(); this.waiting.length = 0; for (const m of this.movers) if (m.h.kind !== 'blade' && !(m.h.kind === 'bolt' && m.h.mine)) m.dead = true; this.sweepOut(); }

  // ───────────── things that travel
  private add(h: Hazard, own: Attack | null): Mover {
    const m: Mover = { h, t: 0, done: false, dead: false, own, nth: own?.nth ?? 0, fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0, high: true, weak: false, told: own !== null && this.w.director.tells(own.id) };
    this.movers.push(m); this.hazards.push(h); return m;
  }
  blade(size: number) { const h = this.w.hero, b = this.w.boss; this.add({ kind: 'blade', id: ++this.id, x: h.x, z: h.z, dir: Math.atan2(b.x - h.x, b.z - h.z), size }, null); }
  private move(m: Mover, k: number) { const h = m.h; if (h.kind !== 'bolt') return; h.x = m.fx + (m.tx - m.fx) * k; h.y = m.fy + (m.ty - m.fy) * k; h.z = m.fz + (m.tz - m.fz) * k; }
  travel(dt: number) {
    const w = this.w, hero = w.hero, b = w.boss;
    if (dt) for (let i = 0; i < this.movers.length; i++) {
      const m = this.movers[i], h = m.h; m.t += dt;
      if (h.kind === 'ring') {
        const far = Math.hypot(hero.x - h.x, hero.z - h.z); h.r += ATTACK.ringSpeed * dt;
        // (Not "was inside a step ago": he may have lunged across it.)
        if (!m.done && h.r > far) { m.done = true; this.touch('ring', 'wave', h.x, h.z, 0, false, m.own, m); }
        if (h.r >= h.max) m.dead = true;
      } else if (h.kind === 'meteor') {
        // It lands with its attack (strike).
        h.k = clamp(m.t / ATTACK.fall); if (m.own) { h.x = m.own.x; h.z = m.own.z; }
      } else if (h.kind === 'bolt') {
        if (h.mine) {
          m.tx = b.x; m.tz = b.z; this.move(m, clamp(m.t / 0.3));
          if (m.t >= 0.3) { m.dead = true; b.zapped(m.weak); }
        } else {
          const k = m.t / ATTACK.boltFlight; this.move(m, k);
          if (!m.done && k >= 1) { m.done = true; this.touch('bolt', 'bolt', m.tx, m.tz, 0, m.high, m.own, m); }
          if (k >= 1.3 || h.y < 0.1) { m.dead = true; w.emit({ type: 'strike', attack: 'bolt', nth: m.nth, x: h.x, z: h.z }); }
        }
      } else {
        h.dir = Math.atan2(b.x - h.x, b.z - h.z); const d = EPIC.speed * dt; h.x += Math.sin(h.dir) * d; h.z += Math.cos(h.dir) * d;
        if (Math.hypot(b.x - h.x, b.z - h.z) < 1.9) { m.dead = true; b.cleft(); }
      }
    }
    this.sweepOut();
  }
  private sweepOut() {
    let gone = false; for (const m of this.movers) gone ||= m.dead; if (!gone) return;
    let n = 0; for (const m of this.movers) if (!m.dead) this.movers[n++] = m; this.movers.length = this.hazards.length = n;
    for (let i = 0; i < n; i++) this.hazards[i] = this.movers[i].h;
  }

  // ───────────── the fair judgement
  private flying = new Map<Contact, Mover>();
  private touch(shape: Shape, attack: AttackId, x: number, z: number, dir: number, high: boolean, own: Attack | null, by?: Mover) {
    const w = this.w, h = w.hero, b = w.boss;
    if (h.safe > 0 || !w.live) { if (own && this.now === own) own.outcome ??= 'evaded'; return; }
    const c: Contact = { attack, shape, at: w.real, bx: b.x, bz: b.z, theta: h.theta, r: h.r, y: h.y, dash: h.dash.no, dashed: h.dashed, yaw: b.yaw, x, z, dir, high, own,
      lunge: shape === 'ring' && h.blow.n > 0 && h.blow.fresh && h.blow.t < ATTACK.lunge && h.blow.t > by!.t - ATTACK.unseen && h.blow.from - h.r > 0.8, told: by?.told ?? (shape === 'scythe' && w.director.tells(attack)) };
    if (by && shape === 'bolt') this.flying.set(c, by);
    this.waiting.push(c); this.resolve();
  }
  /** A touch waits for its judgement. */
  get doubt() { return this.waiting.length > 0; }
  /** Called for every sample and every step: settles what is clear, gives the rest a little time. */
  resolve() {
    if (!this.waiting.length) return;
    const w = this.w, wait = w.me.graceMs;
    for (let i = 0; i < this.waiting.length; i++) {
      const c = this.waiting[i], r = this.judge(c);
      if (r === 'hurt' && w.real - c.at < wait) continue;
      this.waiting.splice(i--, 1); const bolt = this.flying.get(c); this.flying.delete(c);
      if (w.hero.safe > 0) { if (c.own) c.own.outcome ??= 'evaded'; continue; }
      if (r === 'evaded' && this.lucky) { if (c.own) c.own.outcome ??= 'evaded'; continue; }
      this.settle(c.own, r, c.attack, this.last >= c.at - w.me.perfectMs, bolt);
      if (!w.live) return;
    }
  }
  /** Real ms at which the saving move began. */
  private last = 0;
  /** Only his lunge saved him. */
  private lucky = false;
  private judge(c: Contact): Outcome {
    const h = this.w.hero, me = this.w.me, late = c.at + me.lateMs, d = h.dash; this.last = -Infinity; this.lucky = false;
    // Where the body was: the game shows a dash later than it happened.
    const did = d.no === c.dash ? c.dashed : 0, could = d.began <= late ? easeOut((late - d.began) / 1000 / HERO.dashTime) : 0;
    // (With the charging boss close, a step is still a whole step.)
    const theta = c.theta + d.dir * HERO.dashArc * Math.max(0, could - did) * (c.shape === 'line' ? HERO.ring / c.r : 1), hx = c.bx + c.r * Math.sin(theta), hz = c.bz + c.r * Math.cos(theta);
    const dx = hx - c.x, dz = hz - c.z, aside = Math.abs(dx * Math.cos(c.dir) - dz * Math.sin(c.dir)), B = ATTACK.body;
    const moved = c.shape === 'spot' ? Math.hypot(dx, dz) > (c.attack === 'rain' ? ATTACK.rainRadius : ATTACK.stabRadius) + B : c.shape === 'line' ? aside > DIVE + B : c.shape === 'jet' ? aside > JET + B
      : c.shape === 'bolt' ? Math.hypot(dx, dz) > ATTACK.boltRadius : c.shape === 'claw' ? c.r > ATTACK.clawReach || Math.abs(wrap(theta - c.yaw)) > ATTACK.clawArc : c.shape === 'tail' ? Math.abs(wrap(theta - c.yaw)) > ATTACK.sweepArc : c.shape === 'scythe' ? Math.abs(wrap(theta - c.yaw)) > ATTACK.scytheArc : false;
    // A blow into his raised claw.
    const cut = h.blow; if (c.shape === 'claw' && cut.n && cut.aimed && cut.began >= c.at - me.parryMs && cut.began <= late) return 'parry';
    if (moved) { this.last = d.began; return 'evaded'; }
    if (c.shape === 'ring' || c.shape === 'scythe') {
      const j = h.jump; if ((j.began <= late && c.at - j.began <= HERO.airtime * 1000 + me.jumpKeepMs + (c.told ? me.lead * 1000 : 0)) || c.y > LOW_FIRE) { this.last = j.began; return 'evaded'; }
      this.lucky = c.lunge; return c.lunge ? 'evaded' : 'hurt';
    }
    if (c.shape === 'tail' || c.shape === 'claw' || (c.shape === 'bolt' && c.high)) {
      const u = h.duck; if (u.from <= late && c.at <= u.to + me.duckKeepMs) { this.last = u.from; return 'evaded'; }
    }
    const s = h.shield;
    if (s.from <= late && c.at <= s.to + me.shieldKeepMs) return c.shape === 'bolt' && c.at - s.edge <= me.reflectMs && s.edge <= late ? 'reflect' : 'shield';
    return 'hurt';
  }
  private settle(own: Attack | null, r: Outcome, attack: AttackId, perfect: boolean, bolt?: Mover) {
    const w = this.w, h = w.hero;
    if (own && (own.outcome === null || BAD[r] > BAD[own.outcome])) own.outcome = r;
    if (r === 'evaded') {
      w.emit({ type: 'evade', attack, perfect }); w.director.evaded(attack, perfect);
      if (perfect) { w.stats.perfect++; h.gain(EPIC.perfect); w.slow(FEEL.perfect); }
    } else if (r === 'shield') {
      h.spend(SHIELD.cost[attack] ?? 0.4); w.emit({ type: 'absorb', attack, energy: h.shield.energy }); w.director.evaded(attack, false);
      // The whole volley in the shield: it is full and lets go, the last bolt flies back.
      if (bolt && own && ++own.caught === own.of) { h.gain(EPIC.volley); this.back(own, bolt); bolt.weak = true; } else if (bolt) bolt.dead = true;
    } else if (r === 'reflect') {
      w.stats.reflected++; h.gain(EPIC.reflect); w.emit({ type: 'reflect' }); w.slow(FEEL.reflect); w.director.evaded(attack, true);
      if (bolt) this.back(own, bolt);
    } else if (r === 'parry') {
      w.stats.parries++; h.gain(EPIC.parry); w.emit({ type: 'parry', side: own?.side ?? 'R' }); w.slow(FEEL.parry); w.director.evaded(attack, true); w.boss.parried();
    } else {
      if (bolt) bolt.dead = true;
      w.stats.heartsLost++; w.combo = 0; w.stop(FEEL.stopHurt); w.slow(FEEL.hurt); w.emit({ type: 'hurt', attack, hearts: h.hearts - 1 }); w.director.hurt(attack); h.hurt();
    }
  }

  /** It is about to be hit by its own bolt: no more shots. */
  private back(own: Attack | null, m: Mover) {
    if (own) { own.of = own.nth; own.stage = 'after'; own.t = 0; own.len = ATTACK.after.bolt; }
    const q = m.h; if (q.kind === 'bolt') { q.mine = true; m.t = 0; m.fx = q.x; m.fy = q.y; m.fz = q.z; m.ty = 1.7; }
  }

  // ───────────── picture
  write(v: DragonBoss, spare: BossAttack) {
    const a = this.now; if (!a) { v.attack = null; return; }
    v.attack = spare; spare.id = a.id; spare.stage = a.stage; spare.side = a.side; spare.nth = a.nth; spare.of = a.of; spare.x = a.x; spare.z = a.z; spare.locked = a.locked; spare.len = a.len; spare.blocked = a.blocked; spare.dir = LANE.has(a.id) || a.id === 'scythe' ? a.dir : this.w.boss.yaw;
    if (a.id === 'charge' && a.stage === 'hit') { const b = this.w.boss, left = Math.hypot(a.x - b.x, a.z - b.z); spare.len = a.run / ATTACK.chargeSpeed; spare.left = left / ATTACK.chargeSpeed; spare.k = clamp(1 - left / a.run); }
    else { spare.k = clamp(a.t / a.len); spare.left = Math.max(0, a.len - a.t); }
  }
}
/** Way from a place to the rim of a circle round the middle (the boss's own) in a direction. */
export function rimFrom(x: number, z: number, dir: number, rim: number = ARENA.boss) {
  const s = Math.sin(dir), c = Math.cos(dir), p = x * s + z * c; return -p + Math.sqrt(Math.max(0, p * p + rim ** 2 - x * x - z * z));
}
