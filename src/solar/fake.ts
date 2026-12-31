/** A SolarView out of nothing, for the lab, previews and tests: say only what differs from a calm fight. */
import { HERO } from './frame.ts';
import type { DragonBoss, SolarHero, SolarView } from './types.ts';
type Change = Partial<Omit<SolarView, 'boss' | 'hero'>> & { boss?: Partial<DragonBoss>; hero?: Partial<SolarHero> };
export function fakeView(c: Change = {}): SolarView {
  const boss: DragonBoss = { x: 0, y: 0, z: 0, yaw: 0, act: 'idle', since: 1, k: 0, attack: null, hp: 1, parts: { batteryL: 1, batteryR: 1, core: 1 }, exposed: null, hurt: { since: 9999, power: 0, part: 'armour' }, ...c.boss }, theta = c.hero?.theta ?? 0, r = c.hero?.r ?? HERO.ring;
  const hero: SolarHero = { x: boss.x + r * Math.sin(theta), z: boss.z + r * Math.cos(theta), y: 0, theta, r, v: 0, act: 'move', since: 1, k: 0, shield: { on: false, since: 0, energy: 1, broken: false }, slash: null, epic: { charge: 0.4, ready: false, raised: 0 }, hearts: 5, maxHearts: 5, safe: false, lean: 0, fire: 0, ...c.hero };
  return { now: 0, time: 1, pace: 1, state: 'fight', why: null, phase: 0, hazards: [], heat: 0.3, hint: null, combo: 0, sword: null, stats: { seconds: 0, hits: 0, best: 0, heartsLost: 0, perfect: 0, reflected: 0, epics: 0, jumps: 0, ducks: 0, dashes: 0, retries: 0, parries: 0, fires: 0 }, ...c, boss, hero };
}
