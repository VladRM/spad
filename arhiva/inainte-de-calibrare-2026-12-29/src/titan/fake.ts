/** A TitanView out of nothing, for previews and tests: say only what differs from a quiet moment in part 0. */
import type { TitanHero, TitanView } from './types.ts';
import { MASTS } from './frame.ts';
import type { MastId } from './types.ts';

export function fakeTitan(c: Partial<Omit<TitanView, 'hero' | 'storm'>> & { hero?: Partial<TitanHero>; storm?: Partial<TitanView['storm']> } = {}): TitanView {
  const part = c.part ?? 0;
  return {
    now: 0, time: 1, pace: 1, state: 'play', why: null, lurch: null, tilt: 0, coming: 0, stride: 0, threats: [], bolts: [], heat: 0.3, combo: 0, hint: null, sword: null,
    masts: (Object.keys(MASTS) as MastId[]).map((id) => ({ id, x: MASTS[id].x, z: MASTS[id].z, height: MASTS[id].height, state: MASTS[id].part === part ? 'awake' : MASTS[id].part < part ? 'gone' : 'asleep', hp: 1, load: 0, hurt: { since: 9999, power: 0 } })),
    stats: { seconds: 0, heartsLost: 0, perfect: 0, caught: 0, stolen: 0, triples: 0, cuts: 0, reflected: 0, jumps: 0, ducks: 0, dashes: 0, retries: 0, best: 0 }, ...c, part,
    hero: { x: 0, y: 0, v: 0, act: 'move', since: 1, k: 0, lean: 0, slip: 0, shield: { on: false, since: 0, energy: 1, broken: false }, slash: null, hearts: 5, maxHearts: 5, safe: false, ...c.hero },
    storm: { sky: 1, held: 0, next: 0, aim: null, ...c.storm },
  };
}
