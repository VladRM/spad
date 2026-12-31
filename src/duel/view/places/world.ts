/** The solid things and clouds of the three places: where every piece stands. Numbers that Blender knows too: blender/duel_terrace.py, duel_bridge.py, duel_crown.py, duel_far.py. */
import { Euler, Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { clamp01, damp, ease, lerp, loadModel, srgb, type Model } from '../../../comun/load.ts';
import type { Act } from '../../types.ts';
import { floorMaterial, floorMesh, Mirror, sheet } from './floor.ts';
import type { Uniforms } from './look.ts';
import { dice, Halos, makeFalls, makePuffs, type Fall, type Puff } from './sky.ts';
import { many, melt, solid, stoneMaterial } from './stone.ts';

export const FIRE = srgb('#FF9A34'), GOLDEN = srgb('#FFC66A');
/** What a place can do besides standing there. t: seconds; dt; hot: how the furnaces breathe. */
export interface Place { act: Act; root: Group; /** fire of its own, positions and radii, for floor and walls */ own: { at: Vector3; r: number; k: number }[]; update(o: Now): void; reset(): void }
export interface Now { t: number; dt: number; way: number; got: number; day: number; halos: Halos; lamp: number }
type Far = 'hall' | 'dishes' | 'towers' | 'arches' | 'great';

export const at = (x: number, y: number, z: number, yaw = 0, k = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, yaw, 0)), new Vector3(k, k, k));
const hiddenIn = (mirror: Mirror, ...o: Object3D[]) => { mirror.hide.push(...o); return o; };

export async function makeWorld(s: Uniforms, mirror: Mirror) {
  const [terrace, bridge, crown, far] = await Promise.all(['duel_terrace', 'duel_bridge', 'duel_crown', 'duel_far'].map(loadModel)) as [Model, Model, Model, Model], stone = stoneMaterial(s);
  const farG = Object.fromEntries((['hall', 'dishes', 'towers', 'arches', 'great'] as Far[]).map((n) => [n, melt(far, n)])) as Record<Far, ReturnType<typeof melt>>;
  /** Pieces of the city, and the golden and blue falls that leave them. */
  const city = (list: [Far, number, number, number, number?, number?][], falls: Fall[] = []) => {
    const g = new Group(); for (const [n, x, y, z, yaw = 0, k = 1] of list) { const m = solid(farG[n], stone); m.applyMatrix4(at(x, y, z, yaw, k)); g.add(m); const w = (a: Matrix4) => at(x, y, z, yaw, k).multiply(a);
      if (n === 'hall') falls.push({ at: w(at(0, 2.35, 4.5)), w: 4.2, back: 2.6, out: 0.9, deep: 15, gold: true }, { at: w(at(-11, -1.1, 7.2)), w: 1.5, back: 1, out: 0.5, deep: 11, gold: false }, { at: w(at(13.6, 0.4, 2.1)), w: 1.7, back: 1, out: 0.6, deep: 12, gold: false });
      if (n === 'dishes') falls.push({ at: w(at(4, 0.2, 5.4)), w: 1.6, back: 1, out: 0.6, deep: 12, gold: false }); if (n === 'towers') falls.push({ at: w(at(1.4, 0.1, 4.1)), w: 1.3, back: 1, out: 0.6, deep: 12, gold: false }); }
    if (falls.length) g.add(makeFalls(s, falls)); hiddenIn(mirror, g); return g;
  };
  const banks = (seed: number, rows: [z: number, n: number, y: number, w: number, span: number, lift?: number][]) => { const r = dice(seed), out: Puff[] = []; for (const [z, n, y, w, span, lift = 0] of rows) for (let i = 0; i < n; i++) { const x = ((i + 0.2 + 0.6 * r()) / n * 2 - 1) * span; out.push({ x, y: y + (r() - 0.5) * 0.12 * w + lift * (x / span) ** 2, z: z * (1 + 0.12 * (r() - 0.5)), w: w * (0.75 + 0.6 * r()), h: w * (0.34 + 0.16 * r()), span: span * 1.1, v: 0.1 + 0.25 * r() }); } const m = makePuffs(s, out); hiddenIn(mirror, m); return m; };
  const places = [makeTerrace(), makeBridge(), makeCrown()] as const; return { places, stone };

  // ───────────── 0: the furnace terrace
  function makeTerrace(): Place {
    const root = new Group(), R = 10.6, floor = floorMesh(sheet(48, 24, (u, v) => { const k = u * 2 - 1, z = 9 - v * 20.6, w = z > -1 ? R : Math.sqrt(Math.max(0, R * R - (z + 1) ** 2)); return [k * w, z, k * w, z]; }), floorMaterial(s, 0, mirror), mirror); root.add(floor, solid(melt(terrace, 'rail'), stone), solid(melt(terrace, 'wall'), stone), solid(melt(terrace, 'forge'), stone));
    const F = [at(-13.4, 0, -11.2, 0.628), at(13.4, 0, -11.2, -0.628)], falls: Fall[] = []; for (const f of F) falls.push({ at: f.clone().multiply(at(0, 1.92, 1.45)), w: 2.9, back: 1.6, out: 0.7, deep: 2.0, gold: true }, { at: f.clone().multiply(at(0, -0.02, 3.8)), w: 4.4, back: 1.2, out: 0.8, deep: 14, gold: true });
    root.add(makeFalls(s, falls)); root.add(city([['hall', -24, -2.5, -62, 0.3, 1], ['towers', 1, -5, -84, 0, 1.1], ['arches', -52, -5, -78, 0.15, 1.1], ['dishes', 33, -3, -58, -0.3, 1], ['towers', 58, -4, -80, 0.4, 1.4], ['great', 15, -4, -150, 0, 0.9]]));
    root.add(banks(3, [[-150, 10, 2, 64, 140, 15], [-110, 9, -3, 42, 100, 8], [-76, 8, -6, 30, 68, 5], [-46, 8, -6.5, 19, 46, 3], [-26, 7, -6, 12, 32, 2]]));
    // the part of the rail that he takes with him
    const bits = Array.from({ length: 8 }, (_, i) => { const m = solid(melt(terrace, `break_${i}`), stone), home = terrace.rest(`break_${i}`).clone(), r = dice(31 + i * 7); m.position.copy(home); root.add(m); return { m, home, v: new Vector3((home.x) * (0.4 + 0.3 * r()) + (r() - 0.5) * 2, i > 5 ? 1 : 2.5 + 3 * r(), -4 - 4 * r()), w: new Vector3((r() - 0.7) * 6, (r() - 0.5) * 5, (r() - 0.5) * 5), wait: 0.25 * Math.abs(home.x) / 5 }; }); let broken = -1;
    const mouths = F.map((f) => new Vector3(0, 3.0, 1.2).applyMatrix4(f)), pools = F.map((f) => new Vector3(0, 0.4, 3.4).applyMatrix4(f)), own = mouths.map((p) => ({ at: p.clone().lerp(new Vector3(0, 0.8, -3), 0.16), r: 7, k: 1.7 }));
    return { act: 0, root, own, reset() { broken = -1; for (const b of bits) { b.m.visible = true; b.m.position.copy(b.home); b.m.rotation.set(0, 0, 0); } },
      update({ t, dt, halos }) {
        mouths.forEach((p, i) => { const k = 0.9 + 0.1 * Math.sin(t * 2.3 + i * 2) + 0.05 * Math.sin(t * 7.1 + i); own[i].k = 1.7 * k; halos.put(p, 5.5, FIRE, 0.34 * k); halos.put(pools[i], 4, FIRE, 0.3 * k); });
        if (broken >= 0) { broken += dt; for (const b of bits) { const a = broken - b.wait; if (a < 0) continue; b.m.position.copy(b.home).addScaledVector(b.v, a); b.m.position.y -= 5.5 * a * a; b.m.rotation.set(b.w.x * a, b.w.y * a, b.w.z * a); b.m.visible = b.m.position.y > -16; } }
      }, ...{ smash(now = false) { if (broken < 0) broken = now ? 9 : 0; } } } as Place & { smash(now?: boolean): void };
  }

  // ───────────── 1: the bridge of the collectors: everything stands on a circle of radius 80 round (80, 0, 0) and turns about it
  function makeBridge(): Place {
    const root = new Group(), wheel = new Group(), BEND = 80, L = 11, SHOW = 6, MORE = 8, FULL = 44; root.rotation.y = 5 / BEND; wheel.position.x = BEND; root.add(wheel);
    const on = (a: number, m = new Matrix4()) => new Matrix4().makeRotationY(-a).multiply(new Matrix4().makeTranslation(-BEND, 0, 0)).multiply(m);
    const span = many(melt(bridge, 'span'), stone, Array.from({ length: SHOW }, (_, i) => on((i - 2) * L / BEND))); wheel.add(span.mesh); let first = -2; const rest = many(melt(bridge, 'span_lo'), stone, Array.from({ length: MORE }, (_, i) => on((i - 2 + SHOW) * L / BEND))); wheel.add(rest.mesh); hiddenIn(mirror, rest.mesh);
    const slab = floorMesh(sheet(8, 150, (u, v) => { const x = (u - 0.5) * 8.9, a = -0.42 + v * 2.42; return [-(BEND - x) * Math.cos(a), -(BEND - x) * Math.sin(a), x, a * BEND]; }), floorMaterial(s, 1, mirror), mirror); wheel.add(slab);
    // collectors: the ones he lights (0..3) stand beside the road, by turns left and right; the others wait for the morning
    const spots = [14, 25, 36, 47, 58, 69, 80, 91, 102].map((d, i) => ({ d, side: i % 2 ? -1 : 1 })), place = ({ d, side }: { d: number; side: number }) => on(d / BEND, side < 0 ? new Matrix4().makeRotationY(Math.PI) : new Matrix4()), arm = many(melt(bridge, 'arm'), stone, spots.map(place)), dish = many(melt(bridge, 'dish'), stone, spots.map(place)); wheel.add(arm.mesh, dish.mesh);
    const back = city([['dishes', 30, -3, -66, -0.4, 1.1], ['hall', -34, -3.5, -78, 0.35, 1.15], ['towers', -9, -6, -112, 0, 1.4], ['great', 62, -10, -128, -0.2, 1.7], ['arches', -72, -6, -100, 0.4, 1.2], ['towers', -60, -5, -52, 0.7, 1.1]]); back.position.x = -BEND; wheel.add(back);
    const clouds = banks(8, [[-150, 11, 1, 62, 160, 12], [-112, 10, -8, 40, 120, 4], [-78, 11, -9, 28, 96, 2], [-50, 11, -9, 20, 72], [-28, 9, -9, 14, 46], [-10, 6, -9.5, 11, 34], [12, 4, -10, 11, 30]]); clouds.position.x = -BEND; wheel.add(clouds);
    const lit = new Float32Array(spots.length), p = new Vector3(), q = new Vector3(), M = new Matrix4(), D = new Vector3(), Q = new Quaternion(), UP = new Vector3(0, 1, 0), ONE = new Vector3(1, 1, 1), own = [{ at: new Vector3(), r: 7, k: 0 }, { at: new Vector3(), r: 7, k: 0 }]; let fresh = true;
    return { act: 1, root, own, reset() { lit.fill(0); fresh = true; },
      update({ t, dt, way, got, day, halos }) {
        const a = way * FULL / BEND; wheel.rotation.y = a; s.u.uTurn.value = a * 0.35; const k0 = Math.floor(way * FULL / L) - 2; if (k0 !== first) { first = k0; for (let i = 0; i < SHOW; i++) span.mesh.setMatrixAt(i, on((k0 + i) * L / BEND)); for (let i = 0; i < MORE; i++) rest.mesh.setMatrixAt(i, on((k0 + SHOW + i) * L / BEND)); span.mesh.instanceMatrix.needsUpdate = rest.mesh.instanceMatrix.needsUpdate = true; } root.updateMatrixWorld(true); own[0].k = own[1].k = 0;
        spots.forEach((c, i) => {
          const goal = i < got || day > 0 ? 1 : 0; lit[i] = fresh ? goal : damp(lit[i], goal, 2.4, dt); const w = lit[i], place1 = place(c); q.set(8.4, 1.8, 0).applyMatrix4(place1); // sleeping: folded towards the clouds; awake: up and to the sun
          D.set(c.side * lerp(0.75, -0.42, ease(w)) + Math.sin(t * 0.3 + i) * 0.05, lerp(0.32, 0.85, ease(w)), lerp(0.35, 0.5, ease(w))).applyAxisAngle(UP, -c.d / BEND).normalize(); Q.setFromUnitVectors(UP, D); M.compose(q, Q, ONE); dish.mesh.setMatrixAt(i, M);
          dish.lit.setX(i, w * 0.55); arm.lit.setX(i, w * 0.12); if (w > 0.01) { p.copy(q).addScaledVector(D, 1.5).applyMatrix4(wheel.matrixWorld); const pop = 1 + 1.2 * Math.max(0, Math.sin(Math.PI * clamp01((w - 0.1) / 0.8))) * (goal && w < 0.92 ? 1 : 0); halos.put(p, 4.2 * pop, GOLDEN, 0.42 * w * pop); const o = own[i % 2]; if (p.z > -26 && p.z < 8 && w > o.k) { o.k = w * 0.7; o.at.copy(p); o.at.x *= 0.55; o.at.y = 2.4; } }
        }); fresh = false; dish.mesh.instanceMatrix.needsUpdate = true; dish.lit.needsUpdate = arm.lit.needsUpdate = true;
      } } as Place;
  }

  // ───────────── 2: the crown
  function makeCrown(): Place {
    const root = new Group(), D = 8.6, Bx = -7, Bz = -32, RR = 23 + 0.7, floor = floorMesh(sheet(20, 24, (u, v) => { const x = (u * 2 - 1) * D, z1 = Bz + Math.sqrt(RR * RR - (x - Bx) ** 2), z = 9 + (z1 - 9) * v; return [x, z, x, z]; }), floorMaterial(s, 2, mirror), mirror);
    const bowl = solid(melt(crown, 'bowl'), stone); hiddenIn(mirror, bowl); root.add(floor, bowl, ...['deck', 'rim', 'cradle'].map((n) => solid(melt(crown, n), stone)));
    root.add(city([['hall', 60, -8, -84, -0.6, 1.35], ['dishes', 92, -9, -66, -0.8, 1.2], ['towers', 30, -10, -112, -0.2, 1.4], ['towers', -52, -12, -84, 0.5, 1.4], ['arches', -40, -14, -120, 0.2, 1.3], ['dishes', -78, -13, -100, 0.4, 1.3]]));
    // the bridge by which he came: from the deck to the right, down to the city
    const M = at(8.9, 0, 0.4, Math.PI / 2), way = many(melt(bridge, 'span_lo'), stone, Array.from({ length: 11 }, (_, i) => M.clone().multiply(new Matrix4().makeTranslation(80, -0.04 * i * i, 0)).multiply(new Matrix4().makeRotationY((i + 1) * 11 / 80)).multiply(new Matrix4().makeTranslation(-80, 0, 0)))); hiddenIn(mirror, way.mesh); root.add(way.mesh); const K = 0.7; way.mesh.applyMatrix4(new Matrix4().makeTranslation(8.9, 0, 0.4).multiply(new Matrix4().makeScale(K, K, K)).multiply(new Matrix4().makeTranslation(-8.9, 0, -0.4)));
    root.add(banks(12, [[-165, 11, -2, 70, 160, 16], [-125, 10, -7, 50, 130, 8], [-88, 10, -9, 34, 100, 4], [-62, 9, -9, 24, 74, 3], [-36, 8, -9, 17, 56, 2], [-14, 7, -8, 13, 42, 1], [6, 4, -8, 11, 34, 0]]));
    const own = [{ at: new Vector3(-6, 5, -20), r: 17, k: 1.0 }, { at: new Vector3(-14.4, 3, -27.8), r: 14, k: 2.2 }]; return { act: 2, root, own, reset() {}, update() {} } as Place;
  }
}
export type Smash = Place & { smash(now?: boolean): void };
