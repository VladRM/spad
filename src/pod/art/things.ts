/**
 * Everybody and everything on the road to the dragon (docs/POD.md), without the great dragon: the baby dragons with their piece of the sun, the heavy dead things, and the golden wave of his breath. One file for each kind in cast/, this one only calls them.
 *   const things = await makeRoadThings(); scene.add(things.root); things.onEvent(e, v); things.update(v, t, dt, camera); things.reset();
 * The living share one paint (things-coat.ts), the dead another (cast/heavy-mat.ts), all light and shadows two brushes, fire is a volume (things-fire.ts). No lamps of its own; comets to the lamps: view/fx. Sibling of src/drum-nou/art/things.ts.
 */
import { Group, Quaternion, type Camera } from 'three';
import { clamp, V } from '../../drum-nou/art/things-ink.ts';
import { Chips } from '../../drum-nou/art/things-solid.ts';
import type { MakeRoadThings, RoadThings } from '../look.ts';
import type { RoadEvent, RoadView, Thing, ThingKind } from '../types.ts';
import { Kit, nobody, type Actor, type Frame, type MakeActor } from './cast/kit.ts';
import { piece } from './things-coat.ts';

/** One file for each kind; a glob, so that a file that is not there yet leaves the others alone. */
const FILES = import.meta.glob<{ default: MakeActor }>('./cast/{pup,puff,wheel,trolley,column,girder,blaze}.ts'), KINDS = ['pup', 'puff', 'wheel', 'trolley', 'column', 'girder', 'blaze'] as const;
const said = new Set<string>();
const makeRoadThings: MakeRoadThings = async (): Promise<RoadThings & { readonly cost: { quads: number } }> => {
  const root = new Group(); root.name = 'things'; const kit = new Kit(root); kit.chips = new Chips(piece(await kit.load('pod/cast'), 'chip'), kit.coat, 120); kit.many.push(kit.chips.many); root.add(kit.chips.many.mesh);
  const safely = (name: string, f: () => void) => { try { f(); } catch (e) { if (!said.has(name)) { said.add(name); console.error(`pod cast: ${name}`, e); } } };
  const actors = await Promise.all(KINDS.map(async (name): Promise<[string, Actor]> => { try { /* the list is fixed when the server first reads it; while developing, a file that came later is asked for by name */ const get = FILES[`./cast/${name}.ts`] ?? (import.meta.env.DEV ? () => import(/* @vite-ignore */ `/src/pod/art/cast/${name}.ts`) as Promise<{ default: MakeActor }> : null); if (!get) throw new Error('no file yet'); return [name, await (await get()).default(kit)]; } catch (e) { console.error(`pod cast: ${name} is missing`, e); return [name, nobody([name])]; } }));
  const who = new Map<ThingKind, [string, Actor]>(); for (const a of actors) for (const k of a[1].kinds) who.set(k, a);
  const order: Thing[] = [], f: Frame = { v: null as unknown as RoadView, clock: 0, t: 0, g: 0, dt: 0, hero: V(), speed: 0, camera: null as unknown as Camera }; let before = NaN;
  const reset = () => { for (const [n, a] of actors) safely(n, () => a.reset()); kit.bits.clear(); kit.chips.clear(); before = NaN; for (const m of kit.many) { m.begin(); m.end(); } kit.under.mesh.visible = kit.over.mesh.visible = false; };
  return {
    root, reset, get cost() { return { quads: kit.under.count + kit.over.count }; },
    onEvent(e: RoadEvent, v: RoadView) {
      if (e.type === 'retry') { reset(); return; } f.v = v; let o: Thing | null = null; if ('id' in e) for (const x of v.things) if (x.id === e.id) o = x;
      for (const [n, a] of actors) if (a.onEvent && (!('kind' in e) || a.kinds.includes(e.kind as ThingKind))) safely(n, () => a.onEvent!(e, o, f));
    },
    update(v, t, dt, camera) {
      dt = clamp(dt, 0, 0.1); f.v = v; f.g = Number.isNaN(before) ? 0 : clamp(t - before, 0, 0.1); before = f.t = t; f.dt = dt; f.clock += Math.max(dt, 1e-6); f.camera = camera; const h = v.hero; f.hero.set(h.x, h.y, h.z); f.speed = h.speed; camera.updateMatrixWorld(); kit.begin(f);
      order.length = 0; for (const x of v.things) { if (x.kind === 'dragon') continue; let i = order.length; while (i > 0 && order[i - 1].z < x.z) i--; order.splice(i, 0, x); }
      for (const x of order) { const a = who.get(x.kind); if (a) safely(a[0], () => a[1].draw(x, f)); } for (const [n, a] of actors) if (a.after) safely(n, () => a.after!(f));
      kit.chips.draw(Q, f.g); kit.bits.draw(kit.over, f.g); kit.end();
    },
  };
};
const Q = new Quaternion();
export default makeRoadThings;
