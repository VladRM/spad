/** What stands round the platform and where. a = azimuth in degrees as seen from the middle: 0 the sun over a golden sea of clouds, 45 the great dishes, 90 the city, 135 the bridge leads away, 180-200 the cool side with the moon, 235 the waterfalls, 285 the other crown, 320 more collectors.
 *  Models: blender/solar_arena.py, solar_far.py and the pieces of blender/duel_far.py, duel_bridge.py. */
import { Euler, Group, Matrix4, Quaternion, Vector3, type InstancedMesh, type Mesh } from 'three';
import { loadModel } from '../../comun/load.ts';
import type { Uniforms } from './arena-look.ts';
import { dice, makeFalls, makePuffs, type Fall, type Puff } from './arena-sky.ts';
import { many, melt, solid, stoneMaterial } from './arena-stone.ts';

const RAD = Math.PI / 180, BRIDGE = 135;
const mat = (x: number, y: number, z: number, yaw = 0, k = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, yaw, 0)), new Vector3(k, k, k));
/** Stands at azimuth a, r away, looks at the middle (turned by `turn` degrees). */
const round = (a: number, r: number, y: number, turn = 0, k = 1) => mat(Math.sin(a * RAD) * r, y, Math.cos(a * RAD) * r, (a + 180 + turn) * RAD, k);
type Far = 'hall' | 'dishes' | 'towers' | 'arches' | 'great' | 'citadel' | 'falls';
const PLACES: readonly [Far, number, number, number, number?, number?][] = [
  ['arches', 24, 118, -5, 10, 1.1], ['towers', 340, 120, -6, 0, 1.2],
  ['dishes', 47, 56, -4.5, -8, 1.15], ['towers', 66, 88, -5, 0, 1.3],
  ['citadel', 92, 66, -6, 0, 1], ['arches', 118, 92, -5, -14, 1.1],
  ['dishes', 158, 84, -6, 20, 1.1], ['towers', 176, 104, -5, 0, 1.5],
  ['falls', 226, 58, -6.5, 4, 1], ['arches', 203, 96, -6, 16, 1.1], ['hall', 256, 88, -5, 0, 1.1],
  ['great', 284, 92, -9, 0, 1.25], ['towers', 302, 74, -5, 0, 1], ['dishes', 324, 66, -5.5, 14, 1.1],
];
/** Lips from which something falls, in the axes of each piece: x, y, z, width, depth of the fall, gold? */
const LIPS: Partial<Record<Far, readonly [number, number, number, number, number, boolean][]>> = {
  citadel: [[0, 6.18, 9.9, 6.2, 18, true], [-17, 1.9, 8.6, 2.2, 14, false], [18.4, 2.4, 8.2, 2.4, 14, false], [-3.6, .5, 13.2, 1.5, 12, false]],
  falls: [[0, 12.2, 4.3, 4.8, 22, false], [-12.2, 9.7, 5.3, 2.9, 19, false], [12.4, 10.6, 4.7, 3.3, 20, false], [21.8, 7.2, 7.3, 1.7, 16, false], [-5.4, .9, 8.5, 2, 9, false]],
  hall: [[0, 2.35, 4.5, 4.2, 15, true], [-11, -1.1, 7.2, 1.5, 11, false]], dishes: [[4, .2, 5.4, 1.6, 12, false]], towers: [[1.4, .1, 4.1, 1.3, 12, false]],
};
const LAMPS = 23, OPEN = 13;

export async function makeWorld(s: Uniforms) {
  const [near, far, old, bridge] = await Promise.all(['solar_arena', 'solar_far', 'duel_far', 'duel_bridge'].map(loadModel)), stone = stoneMaterial(s), root = new Group(), /** never in the mirror */ distant = new Group(), shapes = new Map<Far, ReturnType<typeof melt>>(), falls: Fall[] = [], halos: number[] = [], p = new Vector3(); root.add(distant);
  for (const [n, a, r, y, turn, k] of PLACES) {
    let g = shapes.get(n); if (!g) shapes.set(n, g = melt(far.has(n) ? far : old, n)); const m = round(a, r, y, turn, k), o = solid(g, stone); o.applyMatrix4(m); distant.add(o);
    for (const [x, h, z, w, deep, gold] of LIPS[n] ?? []) { falls.push({ at: m.clone().multiply(mat(x, h, z)), w, back: 1.6, out: 0.8, deep, gold }); if (gold) { p.set(x, h + 1.5 * w / 4, z).applyMatrix4(m); halos.push(p.x, p.y, p.z, w * 1.9); } }
  }
  // the bridge by which the hero came
  const K = 0.7, way = round(BRIDGE, 15.7, 0, 0, K), L = 11 / 80, piece = (i: number) => way.clone().multiply(new Matrix4().makeTranslation(80, -0.012 * i * i, 0)).multiply(new Matrix4().makeRotationY(-i * L)).multiply(new Matrix4().makeTranslation(-80, 0, 0));
  distant.add(many(melt(bridge, 'span_lo'), stone, Array.from({ length: 11 }, (_, i) => piece(i)))); const end = solid(shapes.get('towers')!, stone); end.applyMatrix4(piece(11).multiply(mat(0, -3, -12, 0, 1.6))); distant.add(end);

  const rail = solid(melt(near, 'rail'), stone), petals = solid(melt(near, 'petals'), stone); root.add(rail); distant.add(petals);
  for (let i = 0; i < LAMPS; i++) { const a = (BRIDGE + OPEN + (360 - 2 * OPEN) * i / (LAMPS - 1)) * RAD; halos.push(Math.sin(a) * 14.7, 0.3, Math.cos(a) * 14.7, 1.05); } for (let i = 0; i < 12; i++) if (Math.abs(i * 30 - BRIDGE) > 16) halos.push(Math.sin(i * 30 * RAD) * 24.5, 0.65, Math.cos(i * 30 * RAD) * 24.5, 1.5);
  const at = Array.from({ length: 12 }, (_, i) => new Matrix4().makeRotationY((i * 30 + 15) * RAD)), pads: InstancedMesh = many(melt(near, 'bumper'), stone, at), edges: InstancedMesh = many(melt(near, 'bumper_light'), stone, at); root.add(pads, edges);

  // clouds: banks in rings, lower before the sun; three great towers of cloud for the eye to hold on to
  const r = dice(23), puffs: Puff[] = []; for (const [far1, n, y, w] of [[165, 26, 3, 62], [124, 26, -4, 44], [92, 24, -8, 32], [64, 22, -9.5, 22], [46, 18, -9, 16], [36, 16, -8, 11]]) for (let i = 0; i < n; i++) { const a = (i + 0.15 + 0.7 * r()) / n * 2 * Math.PI, sun = Math.max(0, Math.cos(a)) ** 6; puffs.push({ a, r: far1 * (0.94 + 0.12 * r()), y: y + (r() - 0.5) * 0.12 * w - 0.03 * far1 * sun, w: w * (0.75 + 0.6 * r()), h: w * (0.34 + 0.16 * r()) * (1 - 0.4 * sun), v: 0.12 + 0.2 * r() }); }
  for (const [a, far1, y, w, h] of [[256, 150, 12, 84, 50], [270, 158, 8, 66, 36], [146, 156, 8, 74, 38], [72, 160, 9, 70, 36], [212, 160, 5, 74, 28]]) puffs.push({ a: a * RAD, r: far1, y, w, h, v: 0.04 });
  distant.add(makePuffs(s, puffs)); const water: Mesh = makeFalls(s, falls); distant.add(water);
  return { root, distant, rail, pads, edges, halos };
}
