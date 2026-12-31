/**
 * What the creatures of the road share (docs/DRUM.md). things.ts makes one Kit and one Actor for every file of this folder; an Actor draws all things of its kinds.
 * RULES FOR EVERY ACTOR
 *   - Place, state and time come from the Thing (types.ts): never decide where the danger is, only how it looks. Bodies move on `f.t` / `f.g` (bent by slow motion), light on `f.dt`.
 *   - The body is the warning: pose, approach, shadow. No signs on the ground, no columns or rings of light, no arrows. Gold (GOLD) only as a small accent (eyes, a tooth, a hot edge). Stolen light is pale violet (VIOLET/PALE), freed light is LIGHT.
 *   - The silhouette tells the move from 20 m away: low and wide = jump; at the height of the head and wide = duck; a round or solid thing in a lane = step aside.
 *   - Nothing is allocated while the game runs (use A..D of your own file, Memory for what a thing remembers). Everything stands on the ground with shade().
 *   - World: road along +z, he comes from -z and runs to +z, screen right is -x, he is 1.65 tall, road |x| < 3.2, lamp posts just outside. A model that faces him looks to -z.
 */
import type { Camera, Group, Quaternion } from 'three';
import type { RoadEvent, RoadView, Thing, ThingKind } from '../../types.ts';
import { loadModel } from '../../../joc/art/load.ts';
import { Bits, Brush, clamp, Ink, mix, NIGHT, V, type P3, type Tone } from '../things-ink.ts';
import { Chips, makeBody, Many, melt, Orbs } from '../things-solid.ts';

export interface Frame { v: RoadView; /** seconds of light: runs on through a hit-stop */ clock: number; /** v.time; its step; real step */ t: number; g: number; dt: number; hero: P3; speed: number; camera: Camera }
export interface Actor {
  kinds: readonly ThingKind[];
  /** Once a picture for every thing of its kinds, far ones first. */
  draw(o: Thing, f: Frame): void;
  /** Once a picture after all draw(): what is left over and lives by itself. */
  after?(f: Frame): void;
  /** `o` = the thing it is about, if there is one. */
  onEvent?(e: RoadEvent, o: Thing | null, f: Frame): void;
  /** A new road: forget everything. */
  reset(): void;
}
export type MakeActor = (kit: Kit) => Promise<Actor>;

const BACK = V(), WIDE = V(), HIGH = V();
export class Kit {
  /** Below everything (shadows) / light, smoke, lines. Emptied before every picture. */
  readonly under = new Brush(260, 1); readonly over = new Brush(2200, 6); readonly orbs = new Orbs(24, 5); readonly bits = new Bits(260);
  readonly body = makeBody(); readonly many: Many[] = []; chips!: Chips;
  constructor(readonly root: Group) { root.add(this.under.mesh, this.over.mesh, this.orbs.mesh); }
  /** public/models/joc/<name>.glb, e.g. 'drum/cast-scarab', once. Then `shape` for each node: one draw call for all of them together (two with `shadow`), so keep the number of nodes small and draw legs many times. */
  load(name: string) { return loadModel(name); }
  shape(model: Awaited<ReturnType<typeof loadModel>>, node: string, max: number, shadow = false) { const m = new Many(melt(model, node), this.body.material, max, shadow); this.many.push(m); this.root.add(m.mesh); return m; }
  /** Soft contact shadow; `high` = how far above the ground the thing is. */
  shade(x: number, z: number, wide: number, long = wide, high = 0, dark = 0.6) { const k = clamp(1 - high / 6, 0.2, 1), s = 2.6 * mix(1.35, 1, k); this.under.floor(Ink.glow, x, z, wide * s, long * s, NIGHT, dark * k, 0, 0, 1, 0.05); }
  /** Calms the street behind a creature that is still far: a soft dusk at its back (p = its middle, half its width and height), so that it stands out by itself. `far` 1 .. 0: gone before he must act. */
  hush(p: P3, wide: number, high: number, far: number, dark = 0.72) { if (far > 0.01) this.under.quad(Ink.glow, BACK.copy(p).setZ(p.z + 1.6), WIDE.copy(this.under.right).multiplyScalar(wide * 1.7), HIGH.copy(this.under.up).multiplyScalar(high * 1.7), NIGHT, dark * far, 0, 0, 1); }
  /** Small glow round a stolen lamp, a hot edge, an eye. size in units; keep it below 0.5. */
  shine(p: P3, size: number, tone: Tone, power = 0.5) { this.over.spot(Ink.glow, p, size, tone, power); }
  begin(f: Frame) { this.under.begin(f.camera); this.over.begin(f.camera); this.orbs.begin(f.clock); for (const m of this.many) m.begin(); this.body.uniforms.uTime.value = f.clock % 600; }
  end() { this.under.end(); this.over.end(); this.orbs.end(); for (const m of this.many) m.end(); }
}

/** What an actor remembers of each thing; forgotten by itself when the thing has gone. */
export class Memory<T extends object> {
  private readonly all = new Map<number, T & { seen: number }>(); private readonly spare: (T & { seen: number })[] = [];
  /** `make` a blank one; `begin` fills it for a new thing. */
  constructor(private readonly make: () => T, private readonly begin: (m: T, o: Thing, f: Frame) => void) {}
  of(o: Thing, f: Frame): T { let m = this.all.get(o.id); if (!m) { m = this.spare.pop() ?? Object.assign(this.make(), { seen: 0 }); this.begin(m, o, f); this.all.set(o.id, m); } m.seen = f.clock; return m; }
  /** In after(): drops what was not drawn in this picture. */
  sweep(f: Frame) { for (const [id, m] of this.all) if (m.seen !== f.clock) { this.all.delete(id); this.spare.push(m); } }
  clear() { for (const m of this.all.values()) this.spare.push(m); this.all.clear(); }
}
/** Stands in until a creature is there. */
export const nobody = (kinds: readonly ThingKind[]): Actor => ({ kinds, draw() {}, reset() {} });
export { V, type Quaternion, type Thing };
