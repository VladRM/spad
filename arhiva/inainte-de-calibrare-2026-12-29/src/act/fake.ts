/** An ActView out of nothing, for the lab, previews and tests: say only what differs from a calm fight. */
import type { ActView, BossView, HeroView } from './types.ts';
import { HERO } from './frame.ts';

type Change = Partial<Omit<ActView, 'boss' | 'hero'>> & { boss?: Partial<BossView>; hero?: Partial<HeroView> };
/** The hero is placed from theta and r around the boss unless x and z are given. */
export function fakeView(c: Change = {}): ActView {
  const boss: BossView = { x: 0, z: 0, yaw: 0, act: 'idle', since: 1, k: 0, attack: null, hp: 1, parts: { batteryL: 1, batteryR: 1, core: 1 }, exposed: null, hurt: { since: 9999, power: 0, part: 'armour' }, ...c.boss };
  const theta = c.hero?.theta ?? 0, r = c.hero?.r ?? HERO.ring;
  const hero: HeroView = {
    x: boss.x + r * Math.sin(theta), z: boss.z + r * Math.cos(theta), y: 0, theta, r, v: 0, act: 'move', since: 1, k: 0, shield: { on: false, since: 0, energy: 1, broken: false },
    slash: null, epic: { charge: 0.4, ready: false, raised: 0 }, hearts: 5, maxHearts: 5, safe: false, lean: 0, ...c.hero,
  };
  return { now: 0, time: 1, pace: 1, state: 'fight', why: null, phase: 0, hazards: [], heat: 0.3, hint: null, combo: 0, sword: null,
    stats: { seconds: 0, hits: 0, best: 0, heartsLost: 0, perfect: 0, reflected: 0, epics: 0, jumps: 0, ducks: 0, dashes: 0, retries: 0 }, ...c, boss, hero };
}
