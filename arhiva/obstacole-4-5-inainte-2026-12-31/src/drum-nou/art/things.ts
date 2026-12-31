/**
 * The creatures and things on the road (docs/DRUM.md): the robot insects that loot the town, what they carry, what falls, and the sleeping lanterns. One file for each in cast/, this one only calls them.
 *   const things = await makeRoadThings(); scene.add(things.root); things.onEvent(e, v); things.update(v, t, dt, camera); things.reset();
 * All bodies share one material, all light and shadows two brushes. No lamps of its own; comets to the lamps: view/fx; the thief: thief.ts.
 */
import { Group, Quaternion, type Camera } from 'three';
import type { MakeRoadThings, RoadThings } from '../look.ts';
import type { RoadEvent, RoadView, Thing, ThingKind } from '../types.ts';
import { Kit, nobody, type Actor, type Frame, type MakeActor } from './cast/kit.ts';
import { clamp, V } from './things-ink.ts';
import { Chips, melt } from './things-solid.ts';

/** One file for each kind; a glob, so that a file that is not there yet leaves the others alone. */
const FILES = import.meta.glob<{ default: MakeActor }>('./cast/{bug,spider,barrel,cart,log,beam}.ts');
const CAST = Object.fromEntries((['bug', 'spider', 'barrel', 'cart', 'log', 'beam'] as const).map((k) => [k, { make: () => FILES[`./cast/${k}.ts`]?.() ?? Promise.reject(new Error('no file yet')), kinds: [k] as readonly ThingKind[] }]));
const said = new Set<string>();
const makeRoadThings: MakeRoadThings = async (): Promise<RoadThings & { readonly cost: { quads: number } }> => {
  const root = new Group(); root.name = 'things'; const kit = new Kit(root); kit.chips = new Chips(melt(await kit.load('drum/things'), 'chip'), kit.body.material, 120); kit.many.push(kit.chips.many); root.add(kit.chips.many.mesh);
  const safely = (name: string, f: () => void) => { try { f(); } catch (e) { if (!said.has(name)) { said.add(name); console.error(`drum cast: ${name}`, e); } } };
  const actors = await Promise.all(Object.entries(CAST).map(async ([name, c]): Promise<[string, Actor]> => { try { return [name, await (await c.make()).default(kit)]; } catch (e) { console.error(`drum cast: ${name} is missing`, e); return [name, nobody(c.kinds)]; } }));
  const who = new Map<ThingKind, [string, Actor]>(); for (const a of actors) for (const k of a[1].kinds) who.set(k, a);
  const order: Thing[] = [], f: Frame = { v: null as unknown as RoadView, clock: 0, t: 0, g: 0, dt: 0, hero: V(), speed: 0, camera: null as unknown as Camera }; let before = NaN;
  const reset = () => { for (const [n, a] of actors) safely(n, () => a.reset()); kit.bits.clear(); kit.chips.clear(); before = NaN; for (const m of kit.many) { m.begin(); m.end(); } kit.under.mesh.visible = kit.over.mesh.visible = kit.orbs.mesh.visible = false; };
  return {
    root, reset, get cost() { return { quads: kit.under.count + kit.over.count }; },
    onEvent(e: RoadEvent, v: RoadView) {
      if (e.type === 'retry') { reset(); return; } f.v = v; let o: Thing | null = null; if ('id' in e) for (const x of v.things) if (x.id === e.id) o = x;
      for (const [n, a] of actors) if (a.onEvent && (!('kind' in e) || a.kinds.includes(e.kind as ThingKind))) safely(n, () => a.onEvent!(e, o, f));
    },
    update(v, t, dt, camera) {
      dt = clamp(dt, 0, 0.1); f.v = v; f.g = Number.isNaN(before) ? 0 : clamp(t - before, 0, 0.1); before = f.t = t; f.dt = dt; f.clock += Math.max(dt, 1e-6); f.camera = camera; const h = v.hero; f.hero.set(h.x, h.y, h.z); f.speed = h.speed; camera.updateMatrixWorld(); kit.begin(f);
      order.length = 0; for (const x of v.things) { if (x.kind === 'thief') continue; let i = order.length; while (i > 0 && order[i - 1].z < x.z) i--; order.splice(i, 0, x); }
      for (const x of order) { const a = who.get(x.kind); if (a) safely(a[0], () => a[1].draw(x, f)); } for (const [n, a] of actors) if (a.after) safely(n, () => a.after!(f));
      kit.chips.draw(Q, f.g); kit.bits.draw(kit.over, f.g); kit.end();
    },
  };
};
const Q = new Quaternion();
export default makeRoadThings;
