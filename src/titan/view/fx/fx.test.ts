import type { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { noHero } from '../../../act/view/stage.ts';
import { fakeTitan } from '../../fake.ts';
import { PLATE } from '../../frame.ts';
import { GOOD, TitanBot } from '../../sim/bot.ts';
import { Titan } from '../../sim/sim.ts';
import type { ThreatId } from '../../types.ts';
import { LIMIT, TitanCamera } from '../camera.ts';
import { airOf, TitanHeroRig, type Air } from '../hero.ts';
import { noProps } from '../stage.ts';
import { Fx } from './index.ts';

const DT = 1 / 60, shown = (fx: Fx) => { let n = 0; fx.root.traverseVisible((o) => { if ((o as Mesh).isMesh) n++; }); return n; };
const world = () => ({ fx: new Fx(), rigs: { hero: new TitanHeroRig(noHero()), props: noProps() } });

describe('effects of Spinarea', () => {
  it('every threat shows something while it warns, and nothing stays behind', () => {
    for (const id of ['zap', 'wave', 'crate', 'tail', 'flea', 'fall'] as ThreatId[]) {
      const quiet = world(); for (let i = 0; i < 30; i++) quiet.fx.update(fakeTitan(), [], quiet.rigs, DT, DT); const rest = shown(quiet.fx);
      const { fx, rigs } = world(), rules = new Titan({ seed: 1, hand: 'right', part: 0 }); let now = 1e6; rules.start(now); for (let i = 0; i < 400 && rules.view.state !== 'play'; i++) rules.tick(now += 1000 / 60);
      rules.drain(); rules.threats.begin(id, { mast: 'A', side: 'R' } as never); let most = 0; for (let i = 0; i < 30; i++) { rules.tick(now += 1000 / 60); const v = rules.view; if (!v.threats.some((t) => t.kind === id)) continue; rigs.hero.update(v, v.time, DT); fx.update(v, [], rigs, DT, DT); most = Math.max(most, shown(fx)); }
      expect(most, id).toBeGreaterThan(rest); for (let i = 0; i < 300; i++) fx.update(fakeTitan(), [], rigs, DT, DT); expect(shown(fx), id).toBeLessThanOrEqual(rest);
    }
  });
  it('stands still during a hit-stop', () => { const { fx, rigs } = world(), v = fakeTitan(); fx.update(v, [], rigs, DT, DT); const t = fx.time.value; for (let i = 0; i < 9; i++) fx.update(v, [], rigs, 0, DT); expect(fx.time.value).toBe(t); });
  it('he hangs beside the plate, is set down again, and lands where the flight began', () => {
    const o: Air = { x: 0, y: 0, z: 0, flip: 0, roll: 0, yaw: 0 }, over = (k: number) => airOf(fakeTitan({ hero: { act: 'over', k, x: PLATE.half } }), 0, o);
    over(0.4); expect(PLATE.half + o.x).toBeGreaterThan(PLATE.half); expect(o.y).toBeLessThan(-0.8); over(1); expect(Math.hypot(o.x, o.y, o.z)).toBeLessThan(1e-6);
    airOf(fakeTitan({ lurch: 0.5, hero: { act: 'fly' } }), 0, o); expect(o.y).toBeGreaterThan(4); airOf(fakeTitan({ lurch: 1, hero: { act: 'fly' } }), 0, o); expect(Math.hypot(o.x, o.y, o.z)).toBeLessThan(1e-6); expect(Math.abs(Math.sin(o.flip))).toBeLessThan(1e-6);
  });
  it('the whole way with a bot: no error, few draw calls, a calm camera', () => {
    const { fx, rigs } = world(), rules = new Titan({ seed: 5, hand: 'right' }), bot = new TitanBot({ seed: 5, skill: GOOD }), cam = new TitanCamera(), seen = new Set<string>(); let now = 1e6, clock = 0, most = 0, ended = 0; rules.start(now); cam.resize(16 / 9); cam.snap();
    for (let i = 0; i < 60 * 420 && ended < 200; i++) {
      now += 1000 / 60; for (const s of bot.poll(now, rules.view as never)) rules.push(s); rules.tick(now); const v = rules.view, e = rules.drain(), dt = v.time - clock; clock = v.time; for (const x of e) { seen.add(x.type); rigs.hero.react(x); } if (v.state === 'won' || v.state === 'lost') ended++;
      rigs.hero.update(v, v.time, dt); cam.update(v, e, DT); fx.update(v, e, rigs, dt, DT); most = Math.max(most, shown(fx));
      if (!Number.isFinite(cam.camera.position.lengthSq() + rigs.hero.tip.lengthSq()) || cam.turning > LIMIT.turn + 1e-6) throw new Error(`picture at ${v.time}`);
    }
    expect(ended).toBeGreaterThan(0); expect(most).toBeLessThan(20); for (const t of ['strike', 'evade', 'catch', 'throw', 'mastHit', 'cut', 'lurch']) expect(seen.has(t), t).toBe(true);
  }, 30000);
});
