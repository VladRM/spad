/** The hero of the road (src/drum-nou/art/hero.ts), standing at the bench. That rig reads the view of the road, so one is written for it here: standing still, looking along +z; a turned group makes it our -z. */
import { Group, Vector3 } from 'three';
import makeRoadHero from '../../drum-nou/art/hero.ts';
import type { RoadHeroRig } from '../../drum-nou/look.ts';
import type { RoadHero, RoadView, Thing } from '../../drum-nou/types.ts';
import type { AtelierEvent, AtelierView } from '../types.ts';

export interface Hero { root: Group; hilt: Vector3; tip: Vector3; chest: Vector3; wear(r: string[]): void; hand(h: 'left' | 'right'): void; onEvent(e: AtelierEvent, v: AtelierView): void; update(v: AtelierView, t: number, dt: number): void; reset(): void }
type Loose = { -readonly [K in keyof RoadView]: RoadView[K] };
export async function makeHero(): Promise<Hero> {
  const rig: RoadHeroRig = await makeRoadHero(), root = new Group(); root.rotation.y = Math.PI; root.add(rig.root); let aim: { x: number; y: number; z: number; at: number; id: number } | null = null, n = 0;
  const hero: RoadHero = { x: 0, y: 0, z: 0, yaw: 0, act: 'move', since: 9, k: 0, dir: 1, shield: false, riposte: null, degrees: 0, hearts: 5, maxHearts: 5, safe: false, lean: 0, place: 0, lateral: 0, speed: 0, stumble: 0 } as RoadHero, things: Thing[] = [];
  const view = { now: 0, time: 0, pace: 1, state: 'play', why: null, part: 0, at: 'run', progress: 0, hero, things, lamps: [], recruits: [], focus: -1, arenas: [160, 330, 500], end: 540, chance: null, light: 0.4, hint: null, sword: null, stats: { seconds: 0, light: 0, lightOf: 40, stumbles: 0, clean: 0, perfect: 0, heartsLost: 0, retries: 0 } } as unknown as Loose;
  const at = (id: number, v: AtelierView) => { const b = v.blocks.find((x) => x.id === id) ?? v.things.find((x) => x.id === id); if (b) aim = { x: -b.x, y: b.y, z: -b.z, at: v.time, id: ++n }; };
  return {
    root, hilt: rig.hilt, tip: rig.tip, chest: rig.chest, wear: (r) => rig.wear(r), hand: (h) => rig.hand(h), reset() { aim = null; },
    onEvent(e, v) { if ((e.type === 'cut' && e.by === 'you') || e.type === 'snip' || e.type === 'slip') at(e.id, v); },
    update(v, t, dt) {
      const h = v.hero, w = hero as { -readonly [K in keyof RoadHero]: RoadHero[K] }; view.now = v.now; view.time = v.time; view.pace = v.pace; view.state = v.state; view.sword = v.sword; view.light = v.scene === 'spark' ? 0.4 + 0.6 * Math.min(1, h.raise) : 0.35;
      w.act = h.act === 'idle' ? 'move' : h.act; w.since = h.since; w.degrees = h.degrees; w.hearts = h.hearts; w.safe = h.safe; w.k = h.act === 'raise' ? Math.min(1, h.raise) : Math.min(1, h.since / 0.3); w.lean = h.lean;
      things.length = 0; if (aim && v.time - aim.at < 0.3) things.push({ id: aim.id, kind: 'bug', x: aim.x, y: aim.y, z: aim.z, places: [0], group: 1, left: 0, k: 1, state: 'cut', since: v.time - aim.at, degrees: h.degrees } as Thing);
      root.updateMatrixWorld(); rig.update(view as RoadView, t, dt);
    },
  };
}
