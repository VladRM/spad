import { PerspectiveCamera, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { fakeView } from '../../fake.ts';
import { ActBot, GOOD } from '../../sim/bot.ts';
import { Fight } from '../../sim/sim.ts';
import type { ActView, AttackId } from '../../types.ts';
import { noBoss, noHero } from '../stage.ts';
import { ActCamera, LIMIT } from '../camera.ts';
import { Fx } from './index.ts';

const DT = 1 / 60, shown = (fx: Fx) => { let n = 0; fx.root.traverseVisible((o) => { if ((o as Mesh).isMesh) n++; }); return n; };
const world = () => ({ fx: new Fx(), rigs: { boss: noBoss(), hero: noHero(), camera: new PerspectiveCamera() } });
const attack = (id: AttackId, stage: 'warn' | 'hit' = 'warn', k = 0.5): ActView => fakeView({ boss: { act: 'attack', attack: { id, stage, k, left: 1 - k, side: 'R', nth: 1, of: 1, x: 0, z: 6.4, locked: false } } });

describe('effects', () => {
  it('every attack shows something while it warns, and nothing stays behind', () => {
    for (const id of ['stab', 'sweep', 'wave', 'roll', 'bolt', 'charge', 'claw'] as const) {
      const { fx, rigs } = world(); for (let i = 0; i < 20; i++) fx.update(attack(id), [], rigs, DT, DT); expect(shown(fx), id).toBeGreaterThan(0);
      for (let i = 0; i < 240; i++) fx.update(fakeView(), [], rigs, DT, DT); expect(shown(fx), id).toBe(0);
    }
  });
  it('stands still during a hit-stop', () => { const { fx, rigs } = world(); fx.update(attack('stab'), [{ type: 'strike', attack: 'stab', nth: 1, x: 0, z: 6 }], rigs, DT, DT); const t = fx.time.value; for (let i = 0; i < 9; i++) fx.update(attack('stab'), [], rigs, 0, DT); expect(fx.time.value).toBe(t); expect(shown(fx)).toBeGreaterThan(2); });
  it('a whole fight: no error, few draw calls, a calm camera', () => {
    const { fx, rigs } = world(), f = new Fight({ seed: 5, hand: 'right' }), bot = new ActBot({ seed: 5, skill: GOOD }), cam = new ActCamera(); let now = 1e6, most = 0, clock = 0, ended = 0; const seen = new Set<string>(); f.start(now); cam.snap();
    for (let i = 0; i < 60 * 420 && ended < 200; i++) {
      now += 1000 / 60; for (const s of bot.poll(now, f.view)) f.push(s); f.tick(now); const v = f.view, e = f.drain(), dt = v.time - clock; clock = v.time; for (const x of e) seen.add(x.type); if (v.state === 'lost') f.retry(now); if (v.state === 'won') ended++;
      rigs.boss.update(v, v.time, dt); rigs.hero.update(v, v.time, dt); cam.update(v, e, DT); fx.update(v, e, { ...rigs, camera: cam.camera }, dt, DT); most = Math.max(most, shown(fx));
      if (!Number.isFinite(cam.camera.position.lengthSq()) || Math.abs(cam.yawV) > LIMIT.yaw + 1e-6) throw new Error(`camera at ${v.time}`);
    }
    expect(ended).toBeGreaterThan(0); expect(most).toBeLessThan(20); for (const t of ['strike', 'evade', 'hit', 'break', 'epic', 'won']) expect(seen.has(t), t).toBe(true);
  });
});
