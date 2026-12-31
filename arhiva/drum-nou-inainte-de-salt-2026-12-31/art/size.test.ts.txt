/**
 * Nothing on the road is drawn larger far away, nothing grows in when it is born: the real actors with the real models, without a browser, from first sight to the touch. In the real page, with the real camera: scripts/drum/size.mjs.
 * Sizes are read from the matrices that would go to the graphics card. Dead things: every axis stays the same. Living ones breathe: bug: across him (never breathes); spider: across, breath of 2 % allowed;
 * the big thief: the cube root of z*z*y of his core, in which his squash cancels out.
 */
import { Group, Matrix4, PerspectiveCamera, Vector3, type InstancedMesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { fakeRoad } from '../fake.ts';
import { ARC, HIGH, ROLL, WING } from '../tuning.ts';
import { LANDS, LANE, type Place, type RoadView, type Thing, type ThingKind } from '../types.ts';
import { Kit, type Frame, type MakeActor } from './cast/kit.ts';
import { V } from './things-ink.ts';

/** The real files, read from the disk; three asks for `self` when it reads one. */
vi.mock('../../comun/load.ts', async (original) => {
  const node = 'node:fs' /* the project has no types for node */, { readFileSync } = await import(/* @vite-ignore */ node), files = new Map<string, Promise<Group>>(), read = (name: string) => { vi.stubGlobal('self', globalThis); const b = readFileSync(new URL(`../../../public/models/joc/${name}.glb`, import.meta.url)); return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '').then((g) => g.scene); };
  return { ...(await original<object>()), async loadModel(name: string) { let f = files.get(name); if (!f) files.set(name, f = read(name)); const root = (await f).clone(true), part = (n: string) => { const o = root.getObjectByName(n); if (!o) throw new Error(`${name} has no ${n}`); return o; }; return { root, part, names: [], has: (n: string) => !!root.getObjectByName(n), rest: (n: string) => part(n).position.clone() }; } };
});
const SPEED = 7, SEEN = 3.3, STEP = 1 / 60, TOUCH = SEEN + 0.2, ACTORS = import.meta.glob<{ default: MakeActor }>('./cast/{bug,spider,barrel,cart,log,beam}.ts');
interface Case { kind: ThingKind; places: readonly Place[]; thrown?: boolean; skin?: 0 | 1; id?: number; /** bursts out of the big thief */ born?: boolean }
/** What the rules would show at second `t` of a road with this one thing (sim.ts moves them the same way). */
function road(c: Case, t: number, one: Thing): RoadView {
  const v = fakeRoad(t), left = TOUCH - t, k = 1 - left / SEEN, h = v.hero, lane = c.kind === 'barrel' || c.kind === 'cart', own = lane ? ROLL : c.kind === 'bug' ? WING : 0, x = -c.places.reduce<number>((s, p) => s + p, 0) / c.places.length * LANE;
  h.x = h.y = 0; h.z = 60 + t * SPEED; h.speed = SPEED; h.act = 'move'; Object.assign(one, { x, y: HIGH[c.kind], z: 60 + TOUCH * SPEED + left * own, left, k, state: c.kind === 'bug' || c.kind === 'spider' ? (left < 0.6 ? 'near' : 'coming') : 'coming', since: SEEN - left });
  if (c.thrown && k < LANDS) { const u = k / LANDS, from = h.z + 15; one.x = x * u; one.y = 2.2 + (HIGH[c.kind] - 2.2) * u + 4 * ARC * u * (1 - u); one.z = from + (one.z - from) * u; }
  v.things = left <= SEEN && left > 0 ? [one] : []; return v;
}
const thing = (c: Case): Thing => ({ id: c.id ?? 4, kind: c.kind, x: 0, y: 0, z: 0, places: c.places, group: 1, left: 0, k: 0, state: 'coming', since: 0, degrees: 0, skin: c.skin, thrown: c.thrown });
const axes = (m: Matrix4) => { const x = new Vector3(), y = new Vector3(), z = new Vector3(); m.extractBasis(x, y, z); return [x.length(), y.length(), z.length()]; };
/** The bodies of each kind: meshes that carry them, by the number of points of their node; everything else (dust, threads, legs) is not looked at. */
const BODY: Record<string, readonly string[]> = { barrel: ['boulder', 'giant'], cart: ['cart', 'wagon', 'wheel'], log: ['log'], beam: ['trunk'], bug: ['ladybird', 'moth', 'cricket', 'bumble', 'lamp'], spider: ['spider', 'lamp'] };
const points = (o: Object3D) => { let n = 0; o.traverse((x) => { n += (x as InstancedMesh).geometry?.getAttribute('position').count ?? 0; }); return n; };

/** Sizes of everything of its body in every picture from first sight to the touch: [instance][picture][axis]. */
async function life(c: Case) {
  const { loadModel } = await import('../../comun/load.ts'), kit = new Kit(new Group()), { Chips, melt } = await import('./things-solid.ts'); kit.chips = new Chips(melt(await loadModel('drum/things'), 'chip'), kit.body.material, 120);
  const actor = await (await ACTORS[`./cast/${c.kind}.ts`]()).default(kit), model = await loadModel(c.kind === 'bug' || c.kind === 'spider' ? 'drum/cast-hoti' : 'drum/cast-obiecte'), sizes = new Set(BODY[c.kind].filter((n) => !c.born || n !== 'lamp' /* its light he has only when he is out */).map((n) => points(model.part(n)))), meshes = kit.many.map((m) => m.mesh).filter((m) => sizes.has(m.geometry.getAttribute('position').count));
  expect(meshes.length, 'bodies found').toBeGreaterThanOrEqual(sizes.size); const camera = new PerspectiveCamera(62, 16 / 9, 0.1, 260), one = thing(c), boss = { ...thing({ kind: 'thief', places: [0] }), id: 99, y: 2, mood: 'throw', hp: 3 } as Thing, out: number[][][] = [], M = new Matrix4(); let pictures = 0;
  for (let n = 0, t = 0; t < TOUCH; t = ++n * STEP) {
    const v = road(c, t, one), h = v.hero; camera.position.set(0, 2.72, h.z - 3.75); camera.lookAt(0, 1.2, h.z + 8); camera.updateMatrixWorld();
    if (c.born && v.things.length) { if (!pictures) boss.z = one.z; v.things = [boss, one]; }
    const f: Frame = { v, clock: t + 1, t, g: n ? STEP : 0, dt: STEP, hero: V(h.x, h.y, h.z), speed: SPEED, camera }; kit.begin(f); for (const o of v.things) if (o.kind === c.kind) actor.draw(o, f); actor.after?.(f); kit.end(); if (!v.things.length) continue; pictures++;
    let i = 0; for (const m of meshes) for (let j = 0; j < m.count; j++) { m.getMatrixAt(j, M); (out[i++] ??= []).push(axes(M)); }
  }
  expect(out.length, 'it is drawn').toBeGreaterThan(0); for (const o of out) expect(o.length, 'it is there from first sight to the touch').toBe(pictures); return out;
}
/** Largest difference within a row, as a share. */
const varies = (a: number[]) => Math.max(...a) / Math.max(1e-6, Math.min(...a)) - 1;

const DEAD: [string, Case][] = [['barrel', { kind: 'barrel', places: [0] }], ['barrel over two lanes', { kind: 'barrel', places: [0, 1] }], ['cart', { kind: 'cart', places: [1] }], ['cart over two lanes', { kind: 'cart', places: [0, -1] }], ['log', { kind: 'log', places: [-1, 0, 1] }], ['beam', { kind: 'beam', places: [-1, 0, 1] }]];
describe('the size of things on the road', () => {
  for (const [name, c] of DEAD) for (const thrown of [false, true]) it(`${name}${thrown ? ', thrown' : ''}: the same from first sight to the touch`, async () => {
    for (const body of await life({ ...c, thrown })) for (const axis of [0, 1, 2]) expect(varies(body.map((s) => s[axis])), `axis ${'xyz'[axis]}: ${body[0][axis].toFixed(2)} at first sight, ${body.at(-1)![axis].toFixed(2)} at the touch`).toBeLessThan(0.02);
  });
  for (const [name, skin, id] of [['ladybird', 0, 4], ['bumble', 0, 6], ['moth', 1, 4], ['cricket', 1, 6]] as const) for (const place of [0, 1] as const) it(`bug, ${name}, place ${place}: the same from first sight to the touch`, async () => {
    for (const body of await life({ kind: 'bug', places: [place], skin, id })) expect(varies(body.map((s) => s[0])), `${body[0][0].toFixed(2)} at first sight, ${body.at(-1)![0].toFixed(2)} at the touch`).toBeLessThan(0.02);
  });
  it('bug that bursts out of the big thief: does not grow', async () => {
    for (const body of await life({ kind: 'bug', places: [1], skin: 0, born: true })) expect(varies(body.map((s) => s[0])), `${body[0][0].toFixed(2)} when born, ${body.at(-1)![0].toFixed(2)} at the touch`).toBeLessThan(0.02);
  });
  it('spider: the same from first sight to the touch, but for its breath', async () => {
    for (const body of await life({ kind: 'spider', places: [-1, 0, 1] })) { const wide = body.map((s) => s[0]), breath = Math.round(2 * Math.PI / 4.2 / STEP), calm = wide.slice(breath).map((_, i) => wide.slice(i, i + breath).reduce((a, b) => a + b) / breath);
    expect(varies(wide), 'with its breath').toBeLessThan(0.06); expect(varies(calm), 'averaged over one breath').toBeLessThan(0.02); }
  });
  it('the big thief: the same whether he flees far ahead, throws or comes near', async () => {
    const { default: make } = await import('./thief.ts'), rig = await make(), c: Case = { kind: 'thief', places: [0] }, one = thing(c), sizes: number[] = []; rig.root.updateMatrixWorld(); const core = rig.root.getObjectByName('thief_body')!.parent!;
    // near at first, away to the end of the street, throws, comes near, spent
    for (let n = 0, t = 0; t < 9; t = ++n * STEP) { const v = road({ kind: 'barrel', places: [0] }, 0, thing(c)), far = t < 1 ? 5 : t < 2.5 ? 5 + 13 * (t - 1) / 1.5 : t < 6 ? 18 : Math.max(3, 18 - 15 * (t - 6)); v.time = t; v.part = 2; v.hero.z = 60 + t * SPEED; Object.assign(one, { x: 0, y: 2, z: v.hero.z + far, left: 9 - t, k: t / 9, mood: t < 4 ? 'flee' : t < 5 ? 'throw' : t < 6.5 ? 'flee' : 'tired', state: t > 8 ? 'near' : 'coming', since: 1, hp: 3 }); v.things = [one]; rig.update(v, one, t, STEP); const [, y, z] = axes(core.matrixWorld); sizes.push(Math.cbrt(z * z * y)); }
    expect(varies(sizes), `${Math.min(...sizes).toFixed(2)}..${Math.max(...sizes).toFixed(2)}`).toBeLessThan(0.02);
  });
});
