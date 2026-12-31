import { describe, expect, it } from 'vitest';
import { ARENA, BOSS, FLY, HERO, JET, LOW_FIRE } from '../frame.ts';
import type { SolarEvent, AttackId, Intent } from '../types.ts';
import { rimFrom } from './attacks.ts';
import { PLANS } from './director.ts';
import { LINES } from './lines.ts';
import { Fight } from './sim.ts';
import { ATTACK, BOSSES, DIRECTOR, EPIC, FIRE, HINT, MOVE, PLAYER, SHIELD, SLASH } from './tuning.ts';
import { wrap } from '../../comun/util.ts';

/** A fight driven by hand at 60 pictures a second. */
class Rig {
  f: Fight; now = 1e6; events: SolarEvent[] = []; held: Partial<Intent> = {}; camera = 0;
  constructor(o: { phase?: 0 | 1 | 2; seed?: number; camera?: number; quiet?: boolean } = {}) {
    this.f = new Fight({ seed: o.seed ?? 1, hand: 'right', phase: o.phase }); this.camera = o.camera ?? 0; this.f.start(this.now);
    this.until(() => this.f.view.state === 'fight', 4); this.events.length = 0; if (o.quiet !== false) this.f.boss.calm = 1e9;
  }
  intent(i: Partial<Intent> = {}): Intent { return { t: this.now, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null, ...this.held, ...i }; }
  frame(once: Partial<Intent> = {}) { this.now += 1000 / 60; this.f.push(this.intent({ t: this.now - this.camera, ...once })); this.f.tick(this.now); this.events.push(...this.f.drain()); }
  run(seconds: number) { for (let i = 0; i < Math.round(seconds * 60); i++) this.frame(); }
  until(ok: () => boolean, seconds = 10) { for (let i = 0; i < seconds * 60; i++) { if (ok()) return true; this.frame(); } return ok(); }
  attack(id: AttackId, more = false, side: 'L' | 'R' = 'R') { this.f.boss.set('attack'); this.f.attacks.begin(id, side, more); }
  has(type: SolarEvent['type']) { return this.events.some(e => e.type === type); }
  all<T extends SolarEvent['type']>(type: T) { return this.events.filter((e): e is Extract<SolarEvent, { type: T }> => e.type === type); }
  /** Puts the hero beside the boss at this angle from its look. */
  put(rel: number, r: number = HERO.ring) { const h = this.f.hero, b = this.f.boss; h.x = b.x + r * Math.sin(b.yaw + rel); h.z = b.z + r * Math.cos(b.yaw + rel); h.look(); }
  get left() { return this.f.view.boss.attack?.stage === 'warn' ? this.f.view.boss.attack.left : 99; }
  get v() { return this.f.view; }
}
const slash = { degrees: -135, power: 0.5, ago: 0 };

describe('moving', () => {
  it('a dash goes a fixed way around the boss, and runs on while the step is held', () => {
    const r = new Rig(), t0 = r.v.hero.theta; r.frame({ dash: { dir: 1, ago: 0 } }); r.run(0.5);
    expect(r.v.hero.theta - t0).toBeCloseTo(HERO.dashArc, 2); r.run(0.5); expect(r.v.hero.theta - t0).toBeCloseTo(HERO.dashArc, 2); expect(Math.abs(r.v.hero.v)).toBeLessThan(0.1);
    const t1 = r.v.hero.theta; r.held = { move: -1 }; r.frame({ dash: { dir: -1, ago: 0 } }); r.run(1.34); expect(t1 - r.v.hero.theta).toBeGreaterThan(HERO.dashArc + HERO.run * 0.8); expect(r.v.hero.r).toBeCloseTo(HERO.ring, 1);
  });
  it('to the right of the player = growing theta', () => { const r = new Rig(), t = r.v.hero.theta; r.frame({ dash: { dir: 1, ago: 0 } }); r.run(0.3); expect(r.v.hero.theta).toBeGreaterThan(t); });
  it('keeps his place when the boss moves, then finds the ring again; never leaves the floor', () => {
    const r = new Rig(), x = r.v.hero.x, z = r.v.hero.z; r.f.boss.x = 6.9; r.f.boss.calm = 1e9; r.frame(); expect(Math.hypot(r.v.hero.x - x, r.v.hero.z - z)).toBeLessThan(0.4);
    r.held = { move: 1 };
    for (let i = 0; i < 1200; i++) { r.f.boss.x = 6.9; r.f.boss.z = 0; r.frame(); expect(Math.hypot(r.v.hero.x, r.v.hero.z)).toBeLessThan(ARENA.floor); expect(r.v.hero.r).toBeGreaterThan(3); }
    expect(r.v.hero.theta).toBeGreaterThan(6);
  });
  it('jumps for the agreed time and height; a jump while ducking or a second one just before landing work, too', () => {
    const r = new Rig(); r.frame({ jump: { ago: 0 } }); let top = 0, n = 0; while (!r.has('land')) { r.frame(); top = Math.max(top, r.v.hero.y); n++; }
    expect(top).toBeCloseTo(HERO.jump, 1); expect(n / 60).toBeCloseTo(HERO.airtime, 1);
    r.events.length = 0; r.frame({ jump: { ago: 0 } }); r.run(HERO.airtime - 0.1); r.frame({ jump: { ago: 0 } }); r.run(0.2); expect(r.all('jump').length).toBe(2);
  });
});

describe('evading', () => {
  const cases: [AttackId, string, Partial<Intent>, Partial<Intent>, number][] = [
    ['stab', 'a step', { dash: { dir: 1, ago: 0 } }, { move: 1 }, 0.35], ['charge', 'a step', { dash: { dir: -1, ago: 0 } }, { move: -1 }, 0.3],
    ['breath', 'a step', { dash: { dir: 1, ago: 0 } }, { move: 1 }, 0.35],
    ['sweep', 'a squat', {}, { duck: true }, 0.3], ['claw', 'a squat', {}, { duck: true }, 0.2],
  ];
  for (const [id, name, once, held, left] of cases) it(`${id}: hurts who stands there, not after ${name}`, () => {
    const a = new Rig(); if (id === 'claw') a.put(0, HERO.close); a.attack(id); a.f.hero.blow.n = 0; if (id === 'claw') a.until(() => a.left < 0.1); if (id === 'claw') a.put(0, HERO.close);
    a.run(3); expect(a.v.hero.hearts).toBe(4); expect(a.all('hurt')[0].attack).toBe(id);
    const b = new Rig(); b.attack(id); b.until(() => b.left < left); b.held = held; b.frame(once); if (id === 'claw') b.put(0, HERO.close); b.run(1.5); expect(b.v.hero.hearts).toBe(5); expect(b.all('evade')[0].attack).toBe(id);
  });
  it('ring of fire: jump; a squat or a shield does not help', () => {
    for (const id of ['wave'] as const) {
      const near = (r: Rig) => r.v.hazards.some(h => h.kind === 'ring' && HERO.ring - h.r < 1.4);
      const a = new Rig(); a.attack(id); a.until(() => near(a)); a.frame({ jump: { ago: 0 } }); a.run(1); expect(a.v.hero.hearts, id).toBe(5); expect(a.has('evade')).toBe(true);
      for (const held of [{ duck: true }, { shield: true }]) { const b = new Rig(); b.attack(id); b.held = held; b.run(3); expect(b.v.hero.hearts, id).toBe(4); }
    }
  });
  it('nobody is hurt by a ring only because he lunged into it', () => { const r = new Rig(); r.attack('wave'); r.until(() => r.v.hazards.some(h => h.kind === 'ring' && h.r > 3.6)); r.frame({ slash }); r.run(1.2); expect(r.v.hero.hearts).toBe(5); });
  it('who only swings does not get past the waves', () => {
    for (const every of [500, 640, 800]) {
      let rings = 0, hurt = 0;
      for (let seed = 1; seed <= 16; seed++) {
        const r = new Rig({ seed }); let n = Math.round(seed * every / 16 * 0.06); for (let i = 0; i < 60; i++) r.frame(n++ % Math.round(every * 0.06) ? {} : { slash });
        r.f.hero.safe = 0; r.f.boss.act = 'idle'; r.events.length = 0; r.attack('wave'); rings++; for (let i = 0; i < 200; i++) r.frame(n++ % Math.round(every * 0.06) ? {} : { slash });
        if (r.all('hurt').some(e => e.attack === 'wave')) hurt++; expect(r.all('evade').some(e => e.attack === 'wave')).toBe(false);
      }
      expect(hurt / rings, `${every}`).toBeGreaterThan(0.8);
    }
  });
  it('the fan of the tail misses who is well behind the boss', () => { const r = new Rig(); r.put(2.6); r.attack('sweep'); r.run(3); expect(r.v.hero.hearts).toBe(5); });
  it('running on takes him out of the locked circle; before the lock it follows', () => {
    const r = new Rig(); r.held = { move: 1 }; r.attack('stab'); r.run(0.6); expect(Math.hypot(r.v.boss.attack!.x - r.v.hero.x, r.v.boss.attack!.z - r.v.hero.z)).toBeLessThan(0.3); expect(r.v.boss.attack!.locked).toBe(false);
    r.until(() => r.has('stuck')); expect(r.v.hero.hearts).toBe(5); expect(r.has('lock')).toBe(true);
  });
  it('bolts: hit who stands or runs evenly, miss after a late step or a late squat', () => {
    const fly = (r: Rig) => r.v.hazards.some(h => h.kind === 'bolt');
    for (const move of [0, 1] as const) { const r = new Rig(); r.held = { move }; r.attack('bolt'); r.run(ATTACK.warn.bolt[0] + 0.9); expect(r.v.hero.hearts, `${move}`).toBe(4); }
    const a = new Rig(); a.attack('bolt'); a.until(() => fly(a)); a.run(0.1); a.frame({ dash: { dir: 1, ago: 0 } }); a.run(0.5); expect(a.v.hero.hearts).toBe(5);
    const b = new Rig(); b.attack('bolt'); b.until(() => fly(b)); b.run(0.1); b.held = { duck: true }; b.run(0.5); expect(b.v.hero.hearts).toBe(5);
    b.run(1.5); expect(b.v.hero.hearts).toBe(4); // staying down: the next one flies low
  });
  it('perfect only at the last moment; it slows time and feeds the epic blow', () => {
    const go = (left: number) => { const r = new Rig(); r.attack('sweep'); r.until(() => r.left < left); r.held = { duck: true }; const c = r.f.hero.charge; let slow = 1; for (let i = 0; i < 80; i++) { r.frame(); if (r.v.pace) slow = Math.min(slow, r.v.pace); } return { p: r.all('evade')[0].perfect, gain: r.f.hero.charge - c, slow }; };
    expect(go(0.9)).toMatchObject({ p: false, slow: 1 }); const k = go(0.02); expect(k.p).toBe(true); expect(k.gain).toBeGreaterThan(EPIC.perfect); expect(k.slow).toBeLessThan(0.5);
  });
  it('after being hurt he is safe for a while', () => { const r = new Rig(); r.attack('stab'); r.until(() => r.has('hurt')); r.run(0.1); expect(r.v.hero.safe).toBe(true); r.attack('sweep'); r.f.attacks.now!.t = 9; r.run(0.8); expect(r.v.hero.hearts).toBe(4); });
});

describe('the great fire', () => {
  const burning = (r: Rig) => r.v.boss.attack?.id === 'breath' && r.v.boss.attack.stage === 'hit';
  it('breaks on the shield, which outlasts it; enough of it lights the sword; blows of fire are worth double, and use it up', () => {
    const r = new Rig(); r.attack('breath'); r.until(() => r.left < 0.9); r.held = { shield: true }; r.until(() => burning(r)); r.run(0.1); expect(r.v.boss.attack!.blocked).toBe(true); expect(r.v.boss.attack!.len).toBe(ATTACK.hit.breath);
    r.until(() => r.has('ignite')); expect(r.v.hero.fire).toBeGreaterThan(0.95); r.until(() => r.v.boss.act === 'open'); expect(r.all('absorb').length).toBe(1); expect(r.has('shieldBreak')).toBe(false); expect(r.v.hero.hearts).toBe(5); expect(r.v.stats.fires).toBe(1);
    r.held = {}; const blow = (fire: number) => { const q = new Rig(); q.f.boss.set('stuck', 99); q.put(1.5); q.f.hero.flame = fire; q.frame({ slash }); q.run(0.4); return { hit: q.all('hit')[0], loss: 1 - q.v.boss.hp, left: q.v.hero.fire }; }, hot = blow(1), cold = blow(0);
    expect(hot.hit).toMatchObject({ fire: true, deep: true, degrees: slash.degrees }); expect(cold.hit.fire).toBe(false); expect(hot.loss / cold.loss).toBeCloseTo(FIRE.power, 5); expect(hot.left).toBeLessThan(1 - FIRE.blow);
    const t = r.now; r.until(() => r.has('fireOut')); expect((r.now - t) / 1000).toBeLessThan(FIRE.burn + 0.1); expect(r.v.hero.fire).toBe(0);
  });
  it('a shield too short lights nothing; who drops it in the fire is hurt, once', () => {
    const r = new Rig(); r.attack('breath'); r.until(() => r.left < 0.2); r.held = { shield: true }; r.until(() => burning(r)); r.run(0.3); r.held = {}; r.run(2); expect(r.has('ignite')).toBe(false); expect(r.all('hurt').length).toBe(1);
  });
  it('the lane follows, locks, and does not burn beside it', () => {
    const r = new Rig(); r.attack('breath'); r.until(() => r.has('lock')); const dir = r.v.boss.attack!.dir; expect(wrap(dir - r.v.hero.theta)).toBeCloseTo(0, 1); r.held = { move: 1 }; r.frame({ dash: { dir: 1, ago: 0 } }); r.until(() => burning(r)); r.run(0.2);
    expect(r.v.boss.attack!.dir).toBe(dir); expect(HERO.ring * Math.sin(Math.abs(wrap(r.v.hero.theta - dir)))).toBeGreaterThan(JET); r.run(1.2); expect(r.all('evade').length).toBe(1); expect(r.has('ignite')).toBe(false); expect(r.v.hero.hearts).toBe(5);
  });
});

describe('the scythe of fire', () => {
  const jet = (r: Rig, side: 'L' | 'R') => { const a = r.v.boss.attack; return a?.stage === 'hit' ? (side === 'R' ? 1 : -1) * wrap(a.dir - r.v.hero.theta) : 9; };
  for (const side of ['L', 'R'] as const) it(`from ${side}: a jump as it passes; neither a step nor squat nor shield`, () => {
    const a = new Rig(); a.attack('scythe', false, side); a.until(() => jet(a, side) < 0.6); a.frame({ jump: { ago: 0 } }); a.run(1.2); expect(a.v.hero.hearts).toBe(5); expect(a.all('evade').length).toBe(1);
    for (const held of [{}, { duck: true }, { shield: true }]) { const b = new Rig(); b.attack('scythe', false, side); b.held = held; b.run(3.2); expect(b.v.hero.hearts).toBe(4); }
    for (const dir of [-1, 1] as const) { const b = new Rig(); b.attack('scythe', false, side); b.until(() => jet(b, side) < 0.9); b.frame({ dash: { dir, ago: 0 } }); b.run(1.5); expect(b.v.hero.hearts).toBe(4); }
    const c = new Rig(); c.put(2.4); c.attack('scythe', false, side); c.f.boss.t = 0; c.until(() => c.left < 0.05); c.put(2.4); c.run(1.5); expect(c.v.hero.hearts).toBe(5);
  });
  it('turns from one side to the other in the time agreed', () => {
    const r = new Rig(); r.attack('scythe', false, 'L'); r.until(() => r.v.boss.attack?.stage === 'hit'); const from = wrap(r.v.boss.attack!.dir - r.v.boss.yaw), t = r.now; let to = from; r.f.hero.safe = 9; r.until(() => { if (r.v.boss.attack?.stage === 'hit') to = wrap(r.v.boss.attack.dir - r.v.boss.yaw); return r.v.boss.attack?.stage !== 'hit'; });
    expect(from).toBeCloseTo(-ATTACK.scytheArc, 1); expect(to).toBeCloseTo(ATTACK.scytheArc, 1); expect((r.now - t) / 1000).toBeCloseTo(ATTACK.hit.scythe, 1);
  });
});

describe('in the air', () => {
  it('the dive: up, back to the far edge, down along the lane before it reaches him; nobody is carried along', () => {
    const r = new Rig(), x = r.v.hero.x, z = r.v.hero.z; r.attack('charge'); r.run(0.1); expect(r.has('takeoff')).toBe(true); let top = 0, far = 0; r.until(() => { top = Math.max(top, r.v.boss.y); far = Math.max(far, r.v.hero.r); return r.v.boss.attack?.stage === 'hit'; });
    expect(top).toBeGreaterThan(FLY.dive * 0.9); expect(far).toBeGreaterThan(HERO.ring + 4); expect(Math.hypot(r.v.hero.x - x, r.v.hero.z - z)).toBeLessThan(0.2); expect(r.v.boss.exposed).toBe(null);
    r.until(() => r.has('touchdown')); expect(r.has('hurt')).toBe(false); expect(r.v.hero.r).toBeGreaterThan(ATTACK.chargeNose); r.until(() => r.has('hurt'), 2); expect(r.v.boss.y).toBe(0); expect(r.all('touchdown').length).toBe(1);
  });
  it('nobody reaches him up there', () => { const r = new Rig({ phase: 2 }); r.attack('rain'); r.until(() => r.v.boss.y > 5); r.put(1.5); r.frame({ slash }); r.run(0.3); expect(r.has('miss')).toBe(true); expect(r.has('hit')).toBe(false); });
  it('rain: three suns, each with its warning, its circle, its lock; a step from each; then he is down for long', () => {
    const r = new Rig({ phase: 2 }); r.attack('rain'); r.frame(); let dir: 1 | -1 = 1, n = 0;
    for (let i = 0; i < 60 * 8 && r.v.boss.act === 'attack'; i++) {
      const a = r.v.boss.attack!, sun = r.v.hazards.find(h => h.kind === 'meteor'); if (sun?.kind === 'meteor' && a.stage === 'warn') { expect([sun.x, sun.z]).toEqual([a.x, a.z]); expect(sun.k).toBeCloseTo(1 - a.left / ATTACK.fall, 1); }
      if (a.stage === 'warn' && a.left < 0.4 && a.nth > n) { n = a.nth; dir = dir === 1 ? -1 : 1; r.frame({ dash: { dir, ago: 0 } }); } else r.frame();
    }
    expect(r.all('warn').map(e => e.nth)).toEqual([1, 2, 3]); expect(r.all('strike').map(e => e.nth)).toEqual([1, 2, 3]); expect(r.all('lock').length).toBe(3); expect(r.all('evade').length).toBe(3); expect(r.v.hero.hearts).toBe(5); expect(r.v.boss).toMatchObject({ act: 'open', y: 0 }); expect(r.f.boss.left).toBeGreaterThan(2.5); expect([r.all('takeoff').length, r.all('touchdown').length]).toEqual([1, 1]);
    const s = new Rig({ phase: 2 }); s.attack('rain'); s.run(6); expect(s.all('hurt').map(e => e.attack)).toEqual(['rain']); const t = new Rig({ phase: 2 }); t.attack('rain', true); t.run(6); expect(t.all('strike').length).toBe(2);
  });
  it('a pause, a retry, an epic blow while he flies: he comes down, nothing falls any more', () => {
    for (const id of ['rain', 'charge'] as const) {
      const up = () => { const r = new Rig({ phase: 2 }); r.attack(id); r.until(() => r.left < 0.5); expect(r.v.boss.y).toBeGreaterThan(4); return r; };
      const p = up(); p.f.pause(p.now, 'user'); p.run(1); const y = p.v.boss.y; p.run(1); expect(p.v.boss.y).toBe(y); p.f.resume(p.now); p.run(1); expect(p.v.boss).toMatchObject({ y: 0, attack: null }); expect(p.v.hazards.length).toBe(0); expect(p.v.hero.hearts).toBe(5); expect(p.all('touchdown').length).toBe(1);
      const l = up(); l.f.hero.hearts = 1; l.f.hero.hurt(); l.frame(); expect(l.v.state).toBe('lost'); l.f.retry(l.now); l.frame(); expect(l.v.boss).toMatchObject({ y: 0, attack: null }); expect(l.v.hazards.length).toBe(0); l.run(1); expect(l.v.hero.r).toBeCloseTo(HERO.ring, 1); expect(l.all('touchdown').length).toBe(1);
      const e = up(); e.f.hero.charge = 1; e.f.hero.fire(); e.until(() => e.has('stun')); e.run(0.6); expect(e.v.boss).toMatchObject({ act: 'stunned', y: 0 }); expect(e.v.hero.hearts).toBe(5);
    }
  });
});

describe('the parry', () => {
  const claw = (left: number | null, before = false, camera = 0) => { const r = new Rig({ camera }); if (camera) r.run(1); r.put(0, HERO.close); r.attack('claw'); if (before) { r.until(() => r.left < 0.65); r.frame({ slash }); } if (left !== null) { r.until(() => r.left < left); r.frame({ slash: { ...slash, ago: camera } }); } r.until(() => r.f.attacks.now?.stage === 'hit' || r.has('parry')); r.run(0.4); return r; };
  it('a blow into the raised claw throws it back: dizzy for a moment, something for the epic blow', () => {
    const r = claw(0.2); expect(r.all('parry').length).toBe(1); expect(r.all('stun').map(e => e.why)).toEqual(['parry']); expect(r.v.boss.act).toBe('stunned'); expect(r.v.stats.parries).toBe(1); expect(r.v.hero.hearts).toBe(5); expect(r.f.hero.charge).toBeGreaterThan(EPIC.parry);
    expect(claw(0.2, false, 90).has('parry')).toBe(true);
  });
  it('not too early, and not out of a flurry', () => { expect(claw(0.6).has('parry')).toBe(false); expect(claw(0.2, true).has('parry')).toBe(false); });
  it('a late sample of a blow begun in time counts', () => { const r = new Rig({ camera: 90 }); r.run(1); r.put(0, HERO.close); r.attack('claw'); r.until(() => { r.put(0, HERO.close); return r.has('strike'); }); r.frame({ slash: { ...slash, ago: 150 } }); r.run(0.3); expect(r.has('parry')).toBe(true); expect(r.v.hero.hearts).toBe(5); });
});

describe('a camera sees late', () => {
  const lag = 90, sure = () => { const r = new Rig({ camera: lag }); r.run(1); return r; };
  it('is recognised by its samples; keys are not', () => { expect(sure().f.camera).toBe(true); const k = new Rig(); k.run(1); expect(k.f.camera).toBe(false); });
  for (const [id, once] of [['stab', { dash: { dir: 1 as const, ago: 170 } }], ['charge', { dash: { dir: 1 as const, ago: 170 } }]] as const) it(`${id}: a step that began in time and arrives after the blow counts`, () => {
    const r = sure(); r.attack(id); r.until(() => r.f.attacks.now?.touched === true || r.has('strike')); r.run(0.05); expect(r.has('hurt')).toBe(false); r.frame(once); r.run(1); expect(r.v.hero.hearts).toBe(5); expect(r.has('evade')).toBe(true);
  });
  it('a jump that began in time counts, one that began too late does not', () => {
    for (const [ago, hearts] of [[170, 5], [0, 4]]) { const r = sure(); r.attack('wave'); r.until(() => r.v.hazards.some(h => h.kind === 'ring' && h.r >= HERO.ring)); r.run(ago ? 0.05 : 0.2); r.frame({ t: r.now + 16, jump: { ago } }); r.run(1); expect(r.v.hero.hearts, `${ago}`).toBe(hearts); }
  });
  it('the same for the scythe; for the breath the shield', () => {
    for (const [ago, hearts] of [[170, 5], [0, 4]]) { const r = sure(); r.attack('scythe'); r.until(() => r.f.attacks.now?.touched === true); r.run(ago ? 0.05 : 0.2); r.frame({ t: r.now + 16, jump: { ago } }); r.run(1); expect(r.v.hero.hearts, `${ago}`).toBe(hearts); }
    const b = sure(); b.attack('breath'); b.until(() => b.f.attacks.now?.touched === true); b.run(0.03); b.held = { shield: true }; b.run(2); expect(b.v.hero.hearts).toBe(5); expect(b.has('ignite')).toBe(true);
  });
  it('damage waits for the camera, hardly at all for keys', () => {
    const wait = (r: Rig) => { r.attack('stab'); r.until(() => r.has('strike')); const t = r.now; r.until(() => r.has('hurt')); return r.now - t; };
    expect(wait(sure())).toBeGreaterThan(PLAYER.camera.graceMs - 20); const k = new Rig(); k.run(1); expect(wait(k)).toBeLessThan(PLAYER.keys.graceMs + 30);
  });
});

describe('shield', () => {
  it('lasts about 4 s, breaks, is locked for a moment, comes back, refills in 5 s', () => {
    const r = new Rig(); r.held = { shield: true }; const t = r.now; r.until(() => r.has('shieldBreak')); expect((r.now - t) / 1000).toBeCloseTo(SHIELD.hold, 0); expect(r.v.hero.shield).toMatchObject({ on: false, broken: true });
    r.run(1); expect(r.v.hero.shield.on).toBe(false); r.held = {}; r.run(SHIELD.refill); expect(r.v.hero.shield).toMatchObject({ energy: 1, broken: false });
  });
  it('raised early it swallows the bolts, raised late it sends one back and makes the boss dizzy', () => {
    const a = new Rig(); a.attack('bolt'); a.until(() => a.left < 0.2); a.held = { shield: true }; a.run(2.3); expect(a.v.hero.hearts).toBe(5); expect(a.all('absorb').length).toBe(3); expect(a.has('reflect')).toBe(false);
    const b = new Rig(), hp = b.v.boss.hp; b.attack('bolt'); b.until(() => b.v.hazards.length > 0); b.run(0.35); b.held = { shield: true }; b.run(1.2); expect(b.has('reflect')).toBe(true); expect(b.all('stun')[0].why).toBe('reflect'); expect(b.v.boss.hp).toBeLessThan(hp); expect(b.v.boss.act).toBe('stunned');
    b.held = {}; b.run(2); expect(b.v.hero.hearts).toBe(5);
  });
  it('a whole volley in the shield flies back too: a short opening and a little for the epic blow; two of three do not', () => {
    const go = (bolts: number) => { const r = new Rig(); r.attack('bolt'); r.until(() => r.left < 0.2); r.held = { shield: true }; let c = 0; r.until(() => { if (r.all('absorb').length < bolts) c = r.f.hero.charge; return r.all('absorb').length === bolts; }); r.held = {}; r.run(0.5); return { r, gain: r.f.hero.charge - c }; };
    const all = go(3); expect(all.r.has('reflect')).toBe(false); expect(all.r.all('stun').map(e => e.why)).toEqual(['reflect']); expect(all.r.f.boss.left).toBeGreaterThan(1.5); expect(all.r.f.boss.left).toBeLessThan(BOSSES.reflectStun - 0.8); expect(all.gain).toBeGreaterThan(EPIC.volley - 0.001);
    const two = go(2); two.r.run(1.5); expect(two.r.has('stun')).toBe(false);
  });
  it('a shield that comes back by itself does not send bolts back', () => { const r = new Rig(); r.held = { shield: true }; for (let i = 0; i < 6; i++) { r.attack('bolt'); r.run(4); } expect(r.has('reflect')).toBe(false); });
  it('stops the tail, but no opening is won; the charge breaks it', () => {
    const a = new Rig(); a.attack('stab'); a.until(() => a.left < 0.2); a.held = { shield: true }; a.run(1); expect(a.v.hero.hearts).toBe(5); expect(a.has('stuck')).toBe(false); expect(a.v.hero.shield.energy).toBeLessThan(0.5);
    const b = new Rig(); b.attack('charge'); b.until(() => b.left < 0.2); b.held = { shield: true }; b.run(1.2); expect(b.v.hero.hearts).toBe(5); expect(b.has('shieldBreak')).toBe(true); expect(b.has('stun')).toBe(false);
  });
});

describe('the sword', () => {
  const chop = (r: Rig, n: number, gap = 0.6) => { for (let i = 0; i < n; i++) { r.frame({ slash }); r.run(gap); } };
  it('lunges, lands after 0.12 s, springs back; three in a row are one chain', () => {
    const r = new Rig(); r.f.boss.set('stuck', 99); r.put(Math.PI / 2); r.frame({ slash }); const t = r.now; r.until(() => r.has('hit')); expect((r.now - t) / 1000).toBeLessThan(0.16); expect(r.v.hero.r).toBeLessThan(HERO.close + 0.5);
    r.run(0.35); chop(r, 3, 0.5); expect(r.all('hit').map(e => e.n)).toEqual([1, 2, 3, 1]); expect(r.all('hit')[2].power).toBeGreaterThan(r.all('hit')[0].power);
    r.run(1.2); expect(r.v.hero.r).toBeCloseTo(HERO.ring, 1); r.events.length = 0; chop(r, 1); expect(r.all('hit')[0].n).toBe(1);
  });
  it('a blow during a blow waits its turn', () => { const r = new Rig(); r.f.boss.set('stuck', 99); r.put(1.6); r.frame({ slash }); r.run(0.2); r.frame({ slash }); r.run(0.5); expect(r.all('hit').length).toBe(2); });
  it('what is hit depends on where he stands', () => {
    const at = (rel: number, phase: 0 | 1 | 2 = 0, act: 'stuck' | 'stunned' = 'stuck') => { const r = new Rig({ phase }); r.f.boss.set(act, 99); r.put(rel); r.frame(); const exposed = r.v.boss.exposed, hp = r.v.boss.hp; r.frame({ slash }); r.run(0.4); return { exposed, part: r.all('hit')[0].part, loss: hp - r.v.boss.hp }; };
    const front = at(0), side = at(1.5), left = at(-1.5), back = at(3), core = at(0, 2, 'stunned');
    expect([front.exposed, side.exposed, left.exposed, back.exposed, core.exposed]).toEqual([null, 'batteryR', 'batteryL', 'tail', 'core']); expect([front.part, side.part, back.part, core.part]).toEqual(['armour', 'batteryR', 'tail', 'core']);
    /* the front is worth something, so that nobody is stuck; the flank more than twice as much */ expect(side.loss / front.loss).toBeGreaterThan(2.2); expect(side.loss / front.loss).toBeLessThan(3); expect(core.loss).toBeGreaterThan(at(1.5, 2, 'stunned').loss * 1.5); expect(at(0, 2).part).toBe('armour');
  });
  it('a leaping cut hurts more', () => { const go = (jump: boolean) => { const r = new Rig(); r.f.boss.set('stuck', 99); r.put(1.6); if (jump) r.frame({ jump: { ago: 0 } }); r.run(0.2); r.frame({ slash }); r.run(0.4); return 1 - r.v.boss.hp; }; expect(go(true) / go(false)).toBeCloseTo(SLASH.leap, 1); });
  it('misses a boss that is far away', () => { const r = new Rig(); r.put(0, 12); r.frame({ slash }); r.run(0.3); expect(r.has('miss')).toBe(true); });
  it('hacking at the front calls the claw', () => { const r = new Rig(); chop(r, 6, 0.45); expect(r.all('warn')[0]?.attack).toBe('claw'); });
  it('the third blow pushes the boss', () => { const r = new Rig(); r.f.boss.set('stuck', 99); r.put(1.6); chop(r, 3, 0.45); expect(Math.hypot(r.v.boss.x, r.v.boss.z)).toBeCloseTo(SLASH.push, 1); });
});

describe('the epic blow', () => {
  const ready = () => { const r = new Rig(); r.f.hero.charge = 1; return r; };
  it('charges in the time agreed and says so once', () => { const r = new Rig(); const t = r.now; r.until(() => r.has('epicReady'), 40); expect((r.now - t) / 1000).toBeCloseTo(EPIC.charge, 0); r.run(3); expect(r.all('epicReady').length).toBe(1); });
  it('sword up for 0.3 s bends time; a swing lets the blade fly: through armour, stuns', () => {
    const r = ready(), hp = r.v.boss.hp; r.held = { raise: true }; r.run(0.25); expect(r.v.pace).toBe(EPIC.pace); expect(r.v.hero.act).toBe('raise'); r.run(0.15); expect(r.v.hero.epic.raised).toBe(1);
    r.held = {}; r.frame({ slash }); expect(r.has('epic')).toBe(true); expect(r.has('slash')).toBe(false); r.run(0.2); expect(r.v.hazards[0]?.kind).toBe('blade'); r.run(0.6); expect(r.v.boss.act).toBe('stunned'); expect(hp - r.v.boss.hp).toBeGreaterThan(0.03); expect(r.v.hero.epic.charge).toBeLessThan(0.1);
  });
  it('just lowering the sword is enough; a short raise is an ordinary blow; without charge nothing happens', () => {
    const a = ready(); a.held = { raise: true }; a.run(0.6); a.held = {}; a.run(0.2); expect(a.has('epic')).toBe(true);
    const b = ready(); b.held = { raise: true }; b.run(0.2); b.held = {}; b.frame({ slash }); b.run(0.3); expect(b.has('epic')).toBe(false); expect(b.has('hit')).toBe(true);
    const c = new Rig(); c.f.hero.charge = 0; c.held = { raise: true }; c.run(1); c.held = {}; c.run(0.2); expect(c.has('epic')).toBe(false); expect(c.has('raise')).toBe(false);
  });
  it('one frame without the sword does not let it go (camera)', () => { const r = new Rig({ camera: 90 }); r.run(1); r.f.hero.charge = 1; r.held = { raise: true }; r.run(0.7); r.frame({ raise: false }); r.run(0.1); expect(r.has('epic')).toBe(false); r.held = {}; r.run(0.2); expect(r.has('epic')).toBe(true); });
});

describe('the boss', () => {
  it('turns with limited speed when idle, not at all in an opening', () => {
    const r = new Rig(); r.put(1.5); r.frame(); const y = r.v.boss.yaw; r.run(1); expect(Math.abs(wrap(r.v.boss.yaw - y))).toBeCloseTo(BOSSES.turn[0], 1);
    for (const act of ['stuck', 'open', 'stunned'] as const) { r.f.boss.set(act, 99); r.put(1.5); const q = r.f.boss.yaw; r.run(1); expect(r.v.boss.yaw).toBe(q); }
  });
  it('a missed stab leaves the tail stuck long enough to reach the flank and strike', () => {
    const r = new Rig(); r.attack('stab'); r.until(() => r.left < 0.3); r.held = { move: 1 }; r.frame({ dash: { dir: 1, ago: 0 } }); r.until(() => r.has('stuck')); let n = 0;
    while (r.v.boss.act === 'stuck') { if (Math.abs(wrap(r.v.hero.theta - r.v.boss.yaw)) > BOSS.front + 0.1) { r.held = {}; if (n++ % 38 === 0) { r.frame({ slash }); continue; } } r.frame(); }
    expect(r.all('hit').filter(e => e.part === 'batteryR').length).toBeGreaterThanOrEqual(2);
  });
  it('a charge ends at the bumpers, dizzy, with a flank open; then it walks back', () => {
    const r = new Rig(); r.attack('charge'); r.until(() => r.left < 0.35); r.held = { move: 1 }; r.frame({ dash: { dir: 1, ago: 0 } }); r.until(() => r.has('stun')); r.held = {}; r.frame();
    expect(r.all('stun')[0].why).toBe('wall'); expect(Math.hypot(r.v.boss.x, r.v.boss.z)).toBeCloseTo(ARENA.boss, 1); expect(r.v.boss.exposed).not.toBe(null); expect(r.v.hero.hearts).toBe(5);
    r.run(ATTACK.wall + 1.2); expect(Math.hypot(r.v.boss.x, r.v.boss.z)).toBeLessThan(BOSSES.near);
  });
  it('the way to the rim', () => { for (const [x, z, d] of [[0, 0, 1], [3, 2, 2], [-5, 1, -2.5]]) { const l = rimFrom(x, z, d); expect(Math.hypot(x + l * Math.sin(d), z + l * Math.cos(d))).toBeCloseTo(ARENA.boss, 6); } });
  it('only phase 3 sends two rings, a jump apart, and never inside a string', () => {
    const go = (phase: 0 | 1 | 2, more = false) => { const r = new Rig({ phase }); r.attack('wave', more); r.run(4); return r.all('strike').map(e => e.nth); }; expect([go(0), go(1), go(2), go(2, true)]).toEqual([[1], [1], [1, 2], [1]]); expect(ATTACK.again.wave + ATTACK.hit.wave).toBeGreaterThan(HERO.airtime + 0.3); expect(ATTACK.again.wave * PLAYER.camera.again + ATTACK.hit.wave).toBeGreaterThan(1.5);
  });
});

describe('worth it', () => {
  const blow = (act: 'idle' | 'stuck' | 'open', rel = 1.5) => { const r = new Rig(); r.f.boss.set(act, 99); r.put(rel); r.frame({ slash }); r.run(0.3); return 1 - r.v.boss.hp; };
  it('a blow in an opening is worth several at a dragon that is awake, but that one is worth it, too; the tail root, far round, most of all', () => { expect(blow('stuck')).toBeGreaterThan(blow('idle') * 3); expect(blow('idle')).toBeGreaterThan(blow('stuck') / 6); expect(blow('open')).toBeLessThan(blow('stuck')); expect(blow('stuck', 3)).toBeGreaterThan(blow('stuck') * 1.3); });
  it('the flank can be reached and struck twice after every opening attack by who needs 0.67 s to start (child and camera)', () => {
    for (const [act, len] of [['stuck', ATTACK.stuck[2]], ['open', ATTACK.open.wave]] as const) {
      const r = new Rig(); r.f.boss.set(act, len); r.put(0.4); r.f.boss.calm = 1e9; r.run(0.67); r.held = { move: 1 }; r.frame({ dash: { dir: 1, ago: 0 } }); let n = 0;
      while (r.v.boss.act === act) { if (r.v.boss.exposed && n++ % 32 === 0) r.frame({ slash }); else r.frame(); }
      expect(r.all('hit').filter(e => e.part === 'batteryR').length, act).toBeGreaterThanOrEqual(2);
    }
  });
  it('three evaded in a row bring a heart back to who has lost any; the last heart gets company, once', () => {
    const l = new Rig(); l.f.hero.hearts = 2; const hit = () => { l.f.hero.safe = 0; l.attack('stab'); l.until(() => l.has('hurt')); l.run(1.5); l.events.length = 0; return l.v.hero.hearts; }; expect(hit()).toBe(2); expect(hit()).toBe(1);
    for (const [hearts, then] of [[2, 3], [4, 5], [5, 5]]) { const r = new Rig(); r.f.hero.hearts = hearts; for (let i = 0; i < DIRECTOR.streak; i++) r.f.director.evaded('stab', false); expect(r.f.hero.hearts).toBe(then); }
  });
  it('who never goes round is shown the way in the next openings, until he strikes something soft', () => {
    const r = new Rig(), open = () => { r.put(0); r.f.boss.set('stuck', 2.3); r.run(0.2); expect(r.v.hint).toBe(null); r.run(0.3); const h = r.v.hint; r.run(1.4); expect(r.v.hint).toBe(null); r.run(0.5); r.f.boss.calm = 1e9; return h; };
    expect([open(), open()]).toEqual(['right', 'right']); r.f.boss.set('stuck', 2); r.put(1.5); r.frame({ slash }); r.run(2.2); expect([open(), open()]).toEqual([null, null]); expect(open()).toBe('right');
  });
  const beside = (r: Rig) => wrap(r.v.hero.theta - r.v.boss.yaw);
  it('in an opening one step, however short, is the whole way to the battery on that side; there he stays', () => {
    for (const act of ['stuck', 'open', 'stunned'] as const) for (const dir of [-1, 1] as const) for (const from of [-0.5, 0, 0.5]) {
      const r = new Rig(); r.f.boss.set(act, 99); r.put(from); r.frame({ dash: { dir, ago: 0 } }); let top = 0; for (let i = 0; i < 54; i++) { const t = r.v.hero.theta; r.frame(); top = Math.max(top, Math.abs(r.v.hero.theta - t) * 60); }
      expect(beside(r)).toBeCloseTo(dir * MOVE.flank.at, 1); expect(r.v.boss.exposed).toBe(dir > 0 ? 'batteryR' : 'batteryL'); expect(top).toBeLessThan(5); r.run(1); expect(beside(r)).toBeCloseTo(dir * MOVE.flank.at, 1);
      // From there a step is a step again.
      r.frame({ dash: { dir, ago: 0 } }); r.run(0.6); expect(beside(r)).toBeCloseTo(dir * (MOVE.flank.at + HERO.dashArc), 1);
    }
  });
  it('a child who goes on standing aside after the step that saved him runs there, too, and not past it; when it wakes up he runs on', () => {
    const r = new Rig({ camera: 90 }); r.run(1); r.attack('stab'); r.until(() => r.left < 0.3); r.held = { move: 1 }; r.frame({ dash: { dir: 1, ago: 90 } }); r.until(() => r.has('stuck')); r.run(1); const at = beside(r); expect(Math.abs(at - MOVE.flank.at)).toBeLessThan(0.1); r.run(1); expect(beside(r)).toBeCloseTo(at, 2);
    r.f.boss.set('idle'); r.f.boss.calm = 1e9; const t = r.v.hero.theta; r.run(1); expect(r.v.hero.theta - t).toBeGreaterThan(HERO.run * 0.7);
  });
  it('a step just before the opening counts for it; the step that evaded the blow does not', () => {
    const e = new Rig(); e.put(0); e.frame({ dash: { dir: -1, ago: 0 } }); e.run(0.3); e.f.boss.set('open', 99); e.run(1); expect(beside(e)).toBeCloseTo(-MOVE.flank.at, 1);
    const go = (again: boolean) => { const r = new Rig(); r.attack('stab'); r.until(() => r.left < 0.2); r.frame({ dash: { dir: 1, ago: 0 } }); r.until(() => r.has('strike')); r.run(0.25); if (again) r.frame({ dash: { dir: 1, ago: 0 } }); r.until(() => r.has('stuck')); r.run(1); return beside(r); };
    expect(go(true)).toBeGreaterThan(BOSS.front); expect(go(false)).toBeLessThan(BOSS.front);
  });
  it('evade, step, slash slash slash: every blow lands on the battery', () => {
    const r = new Rig(); r.attack('stab'); r.until(() => r.left < 0.3); r.frame({ dash: { dir: 1, ago: 0 } }); r.until(() => r.has('stuck')); r.run(0.3); r.frame({ dash: { dir: 1, ago: 0 } }); r.run(0.1); for (let i = 0; i < 4; i++) { r.frame({ slash }); r.run(0.33); }
    expect(r.all('hit').length).toBeGreaterThanOrEqual(3); for (const e of r.all('hit')) expect(e.part).toBe('batteryR');
  });
  it('who changes his mind runs to the other side; awake a step is only a step', () => {
    const r = new Rig(); r.f.boss.set('stuck', 99); r.frame({ dash: { dir: 1, ago: 0 } }); r.run(0.26); r.frame({ dash: { dir: -1, ago: 0 } }); r.run(1.2); expect(beside(r)).toBeCloseTo(-MOVE.flank.at, 1);
    const a = new Rig(); a.put(0); a.frame({ dash: { dir: 1, ago: 0 } }); a.run(0.4); expect(beside(a)).toBeLessThan(HERO.dashArc + 0.05);
  });
  it('phase 1: the other battery than in the opening before loses more, and both lose it; the same one again does not', () => {
    const go = (...sides: number[]) => { const r = new Rig(); let p = { ...r.v.boss.parts }; for (const s of sides) { p = { ...r.v.boss.parts }; r.f.boss.set('stuck', 99); r.put(1.5 * s); r.run(1.3); r.put(1.5 * s); r.frame({ slash }); r.run(0.4); } const q = r.v.boss.parts; return { L: p.batteryL - q.batteryL, R: p.batteryR - q.batteryR }; };
    const first = go(1), same = go(1, 1), other = go(1, -1); expect(same.R).toBeCloseTo(first.R, 5); expect(same.L).toBe(0); expect(other.L).toBeCloseTo(first.R * SLASH.swap, 5); expect(other.R).toBeCloseTo(other.L, 5);
  });
  it('hopping about has no force', () => { const go = (hops: number) => { const r = new Rig(); r.f.boss.set('stuck', 99); r.put(1.5); for (let i = 0; i < hops; i++) { r.frame({ jump: { ago: 0 } }); r.run(0.85); } r.frame({ jump: { ago: 0 } }); r.run(0.2); r.frame({ slash }); r.run(0.4); return 1 - r.v.boss.hp; }; expect(go(0) / go(2)).toBeCloseTo(SLASH.leap / SLASH.tired, 1); });
  it('who only runs in circles is waited for by the stab; who runs a little is not', () => {
    const go = (before: number) => { const r = new Rig(); r.held = { move: 1 }; r.run(before); r.attack('stab'); r.run(ATTACK.warn.stab[0] + 0.5); return r.v.hero.hearts; };
    expect(go(4)).toBe(4); expect(go(0)).toBe(5);
    const r = new Rig(); r.held = { move: 1 }; r.run(4); r.attack('stab'); r.until(() => !!r.v.boss.attack?.locked); r.run(0.2); r.held = { move: -1 }; r.frame({ dash: { dir: -1, ago: 0 } }); r.run(1); expect(r.v.hero.hearts, 'a step back saves him').toBe(5);
  });
  it('the epic blow: awake it stops an attack and opens the armour, in an opening it does the big damage and keeps it open', () => {
    const go = (act: 'attack' | 'stuck') => { const r = new Rig(); if (act === 'attack') r.attack('charge'); else r.f.boss.set('stuck', 2); r.put(1.5); r.frame(); r.f.hero.charge = 1; r.f.hero.fire(); r.until(() => r.has('stun')); r.frame(); return { r, loss: 1 - r.v.boss.hp }; };
    const a = go('attack'), b = go('stuck'); expect(a.r.v.boss.attack).toBe(null); expect(b.loss).toBeGreaterThan(a.loss * 1.8); expect(b.r.f.boss.left).toBeGreaterThan(EPIC.stun - 0.1);
  });
  it('the last stand: at a third of the core one long string, then dizzy, spun round with the core to the hero', () => {
    const r = new Rig({ phase: 2 }); r.f.boss.parts.core = 0.33; r.f.boss.set('stunned', 9); r.put(0); r.frame(); for (let i = 0; i < 4 && !r.f.director.stand; i++) { r.frame({ slash }); r.run(0.5); }
    expect(r.f.director.stand).toBe(1); expect(r.v.boss.parts.core).toBeCloseTo(DIRECTOR.stand.from, 5); r.f.hero.safe = 1e9; r.events.length = 0;
    r.until(() => r.has('stun'), 25); expect(r.all('warn').filter(e => e.nth === 1).map(e => e.attack)).toEqual(DIRECTOR.stand.ids[0]); r.run(1); expect(r.v.boss.exposed).toBe('core'); expect(r.f.boss.left).toBeGreaterThan(2.5);
  });
  it('an epic blow kept for the last stand breaks it off', () => {
    const r = new Rig({ phase: 2 }); r.f.boss.parts.core = 0.32; r.f.director.lastStand(); r.f.boss.calm = 0; r.run(0.5); r.f.hero.charge = 1; r.f.hero.fire(); r.until(() => r.has('stun'), 2); r.frame(); expect(r.f.director.stand).toBe(2); expect(r.v.boss.parts.core).toBeLessThan(0.3); expect(r.f.boss.left).toBeGreaterThan(3.4);
  });
});

describe('course of the fight', () => {
  it('a battery bursts: applause, a heart back, the next phase; the other battery is the goal', () => {
    const r = new Rig(); r.f.hero.hearts = 3; r.f.boss.parts.batteryL = 0.01; r.f.boss.set('stuck', 99); r.put(-1.5); r.frame({ slash }); r.run(0.4); expect(r.all('break')[0].part).toBe('batteryL'); expect(r.v.hero.hearts).toBe(4); expect(r.v.boss.act).toBe('break');
    r.run(3.5); expect(r.v.phase).toBe(1); expect(r.all('phase')[0].index).toBe(1); expect(r.v.boss.parts.batteryL).toBe(0); expect(r.v.boss.parts.batteryR).toBe(1); expect(r.v.boss.hp).toBeCloseTo(0.7, 2);
  });
  it('at zero hearts: lost; again from the same phase with a part of the work done', () => {
    const r = new Rig({ phase: 1 }); r.f.hero.hearts = 1; r.f.boss.parts.batteryR = 0.4; r.attack('stab'); r.until(() => r.has('lost')); expect(r.v.state).toBe('lost'); expect(r.v.hero.act).toBe('down'); r.run(2);
    r.f.retry(r.now); r.frame(); expect(r.v).toMatchObject({ state: 'fight', phase: 1 }); expect(r.v.hero.hearts).toBe(5); expect(r.v.boss.parts.batteryR).toBeCloseTo(1 - 0.6 * BOSSES.keep, 5); expect(r.v.stats.retries).toBe(1);
  });
  const final = () => { const r = new Rig({ phase: 2 }); r.f.director.stand = 2; r.f.boss.parts.core = 0.001; r.f.boss.set('stunned', 9); r.frame({ slash }); r.until(() => r.has('final')); return r; };
  it('the finale waits for the raised sword and the blow, then: defeated, won', () => {
    const r = final(); expect(r.v.boss.hp).toBe(0); expect(r.v.hint).toBe('finish'); r.run(1); expect(r.v.pace).toBeLessThan(1); r.held = { raise: true }; r.run(0.6); r.held = {}; r.frame({ slash }); r.until(() => r.v.boss.act === 'defeated', 3); r.until(() => r.has('won')); expect(r.v.state).toBe('won'); expect(r.v.hero.act).toBe('won');
  });
  it('the finale cannot fail: after a while any blow will do, and at last none is needed', () => {
    const a = final(); a.run(9); a.frame({ slash }); expect(a.until(() => a.has('won'), 8)).toBe(true); const b = final(); expect(b.until(() => b.has('won'), 25)).toBe(true); expect(b.v.stats.heartsLost).toBe(0);
  });
  it('nobody in the picture for 0.8 s: pause; back for 1.2 s: goes on, nothing in the air, a moment of peace', () => {
    const r = new Rig({ quiet: false }); r.attack('wave'); r.until(() => r.v.hazards.length > 0); r.held = { trouble: 'missing' }; r.run(0.7); expect(r.v.state).toBe('fight'); r.run(0.3); expect(r.v).toMatchObject({ state: 'paused', why: 'missing' });
    const time = r.v.time, hearts = r.v.hero.hearts; r.run(5); expect(r.v.time).toBe(time); r.held = {}; r.run(1.1); expect(r.v.state).toBe('paused'); r.run(0.3); expect(r.v.state).toBe('fight'); expect(r.v.hazards.length).toBe(0); expect(r.v.boss.attack).toBe(null); r.events.length = 0; r.run(1.2); expect(r.has('warn')).toBe(false); expect(r.v.hero.hearts).toBe(hearts);
  });
  it('a pause asked for by the player ends only when he says so', () => { const r = new Rig(); r.f.pause(r.now, 'user'); r.run(3); expect(r.v).toMatchObject({ state: 'paused', why: 'user' }); r.f.resume(r.now); r.run(0.1); expect(r.v.state).toBe('fight'); });
  it('a hidden tab does not play the lost time', () => { const r = new Rig(); const t = r.v.time; r.now += 60000; r.frame(); expect(r.v.time - t).toBeLessThan(0.6); });
  it('hints: the first three times of an attack, not again, again after it hurt', () => {
    const r = new Rig(); const show = () => { r.f.boss.set('attack'); r.f.director.claw(); const id = r.f.director.next(); r.f.attacks.begin(id, 'R', false); let h: unknown = null; for (let i = 0; i < 100; i++) { r.frame(); h ??= r.v.hint; } return h; };
    const next = () => { r.f.boss.set('idle'); r.f.hero.safe = 9; r.run(1); return show(); }; r.f.hero.safe = 9; r.put(0); expect(show()).toBe('side'); for (let i = 1; i < HINT.times; i++) expect(next()).toBe('side'); expect(next()).toBe(null); r.f.director.hurt('claw'); expect(next()).toBe('side');
  });
  it('who does what the word says, once, 0.2 to 0.7 s after it appears, with a slow body before the camera up to 1.2 s, is safe', () => {
    for (const camera of [0, 90]) for (const react of camera ? [0.35, 0.7, 1.2] : [0.2, 0.35, 0.7]) for (const phase of [0, 1, 2] as const) for (const id of ['stab', 'sweep', 'wave', 'bolt', 'breath', 'scythe', ...(phase ? ['charge' as const] : []), ...(phase === 2 ? ['rain' as const] : [])] as AttackId[]) {
      const r = new Rig({ phase, camera, quiet: false }), d = r.f.director; d.next = () => { d.drop(); /* never the same twice running in a real fight: the shield has time to fill */ r.f.hero.shield.energy = 1; (d as unknown as { showing: AttackId }).showing = id; return id; };
      let word: string | null = null, at = 0, did = false; const name = `${id} phase ${phase + 1} after ${react} s, camera ${camera}`;
      for (let i = 0; i < 30 * 60; i++) {
        if (r.v.hint !== word) { word = r.v.hint; at = r.now; did = false; }
        const go = word !== null && r.now - at >= react * 1000; r.held = { duck: go && word === 'duck', shield: go && word === 'shield' };
        r.frame(go && !did ? word === 'jump' ? { jump: { ago: 0 } } : word === 'side' || word === 'left' || word === 'right' ? { dash: { dir: word === 'left' ? -1 : 1, ago: 0 } } : {} : {}); did ||= go;
      }
      expect(r.all('strike').length + r.all('absorb').length, name).toBeGreaterThan(2); expect(r.all('hurt').length, name).toBe(0);
    }
  });
  it('the hint for the epic blow comes when it has waited for 6 s', () => { const r = new Rig(); r.f.hero.charge = 1; r.run(5.5); expect(r.v.hint).toBe(null); r.run(1); expect(r.v.hint).toBe('epic'); });
  it('lines: 8 to 20, short, both languages, right diacritics', () => {
    const all = Object.values(LINES); expect(all.length).toBeGreaterThanOrEqual(8); expect(all.length).toBeLessThanOrEqual(20);
    for (const l of all) { expect(l.text.ro.length).toBeLessThan(48); expect(l.text.en.length).toBeLessThan(52); expect(l.text.ro).not.toMatch(/[şţ]/); expect(l.ms).toBeLessThanOrEqual(3000); }
  });
  it('time for a body before a camera: no warning under 1.5 s, two answers of a string at least 1.5 s apart', () => {
    expect(PLAYER.camera.least).toBeGreaterThanOrEqual(1.5); expect(ATTACK.again.rain * PLAYER.camera.again + ATTACK.hit.rain).toBeGreaterThan(1.5);
    for (const { ids, weight } of PLANS) { expect(ids.length).toBeLessThanOrEqual(3); for (const id of ids.slice(0, -1)) expect(['charge', 'rain']).not.toContain(id); expect(weight.length).toBe(3); } for (const q of DIRECTOR.stand.ids) expect(q.length).toBeLessThanOrEqual(3);
    for (const phase of [1, 2] as const) for (const { ids } of PLANS.filter(p => p.ids.length > 1).flatMap(p => p.ids.slice(1).map((id, i) => ({ ids: [p.ids[i], id] })))) for (const ease of [0, DIRECTOR.fire]) {
      const r = new Rig({ phase, camera: 90, quiet: false }), at: number[] = []; let more = true; r.run(0.5); r.f.director.next = () => { more = false; r.f.boss.calm = 1e9; return ids[1]; }; Object.defineProperty(r.f.director, 'more', { get: () => more }); r.f.hero.safe = 1e9; r.f.director.ease = ease;
      r.attack(ids[0], true); const seen = new Set<string>();
      for (let i = 0; i < 420; i++) { r.frame(); const a = r.v.boss.attack, ring = r.v.hazards.find(h => h.kind === 'ring'), key = ring ? 'wave' : a?.stage === 'hit' ? a.id : ''; if (key && !seen.has(key) && (ring?.kind !== 'ring' || ring.r >= HERO.ring - 0.2)) { seen.add(key); at.push(r.now); } }
      expect(at.length, ids.join()).toBe(2); expect(at[1] - at[0], `${ids.join()} phase ${phase + 1}`).toBeGreaterThan(1500);
    }
  });
});
