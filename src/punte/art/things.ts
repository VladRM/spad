/**
 * What must be dodged on the way to the gate, all of it out of this world (docs/PUNTE.md): never with eyes, never with a lamp.
 *   log = the axle of a mill, an eight-sided timber with two cog wheels, across the whole road at the ground: jump.      beam = a torn sail of a windmill that hangs across it at the height of the head, open below: duck.
 *   barrel = a lump of bridge masonry that rolls down one lane or two: step.   cart = a runaway cart full of flour sacks, one lane or two: step.
 *   const heavy = await makeHeavy(); scene.add(heavy.root); heavy.onEvent(e, view); heavy.update(view, t, dt, camera); heavy.reset();
 * One size from the first sight to the last. When and where they touch him is decided by the rules; how they are braked before him, thrown off and leave comes from src/drum-nou/art/cast/heavy.ts, which his stumbling knows. Shapes: blender/punte_lucruri.py, paint: things-mat.ts.
 */
import { BufferGeometry, Group, Quaternion, type Camera, type Mesh } from 'three';
import { loadModel } from '../../comun/load.ts';
import { Kit, V, type Actor, type Frame, type Thing } from '../../drum-nou/art/cast/kit.ts';
import { appear, GONE, ground, guarded, inWay, knock, leaving, memory, onward, place, press, roll, strain, type Mind } from '../../drum-nou/art/cast/heavy.ts';
import { clamp, hash, Ink, rnd, smooth, WHITE, type P3, type Tone } from '../../drum-nou/art/things-ink.ts';
import { Chips, Many } from '../../drum-nou/art/things-solid.ts';
import type { RoadView } from '../../drum-nou/types.ts';
import type { BridgeEvent, BridgeView } from '../types.ts';
import { thingMaterial } from './things-mat.ts';

export const SHAPES = 'punte/lucruri';
/** Dust of the road, flour, splinters of bark, wood, stone, mortar. */
const DUST: Tone = [0.62, 0.46, 0.42], FLOUR: Tone = [2.6, 3.4, 5], CLOUD: Tone = [0.95, 0.83, 0.70], BARK: Tone = [0.18, 0.13, 0.11], CHIP: Tone = [0.9, 0.8, 0.7], STONE: Tone = [0.24, 0.30, 0.90], MORTAR: Tone = [0.8, 0.9, 1.2], CLOTH: Tone = [1.2, 1.5, 2.2];
const P = V(), A = V(), B = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), Q = new Quaternion(), QB = new Quaternion(), QS = new Quaternion(), QW = new Quaternion();

/** One node of the file as a geometry of its own. */
export async function shapeOf(node: string) { const from = ((await loadModel(SHAPES)).part(node) as Mesh).geometry, g = new BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) g.setAttribute(k, from.getAttribute(k)); g.setIndex(from.index); return g; }
/** Lowest point of a thing turned by an angle round x: it rolls on its own corners. */
function footing(m: Many) {
  const N = 96, out = new Float32Array(N), p = m.mesh.geometry.getAttribute('position'); for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let low = 0; for (let j = 0; j < p.count; j++) low = Math.min(low, p.getY(j) * c - p.getZ(j) * s); out[i] = -low; }
  return (a: number) => { const x = ((a / (Math.PI * 2)) % 1 + 1) % 1 * N, i = Math.floor(x), k = x - i; return out[i % N]! * (1 - k) + out[(i + 1) % N]! * k; };
}

export async function makeHeavy() {
  const root = new Group(), kit = new Kit(root), mat = thingMaterial(); root.name = 'heavy';
  const shape = async (node: string, max: number, shadow = true) => { const m = new Many(await shapeOf(node), mat, max, shadow); kit.many.push(m); root.add(m.mesh); return m; };
  const [log, boulder, giant, sail, cart, wagon, wheel, sliver] = await Promise.all([shape('log', 4), shape('boulder', 4), shape('giant', 3), shape('sail', 3), shape('cart', 3), shape('wagon', 3), shape('wheel', 14), shapeOf('sliver')]);
  kit.chips = new Chips(sliver, mat, 140); kit.many.push(kit.chips.many); root.add(kit.chips.many.mesh);
  const puff = (x: number, y: number, z: number, vx: number, vy: number, vz: number, tone: Tone, size: number, life: number) => kit.bits.puff(A.set(x, y, z), vx, vy, vz, tone, size, life);
  const put = (m: Many, p: P3, q: Quaternion, k: number, haze: number) => { const i = place(m, p, q, k); m.color(i, WHITE, 1); m.light(i, haze); return i; };
  const over = (o: Thing) => o.state === 'passed' || o.state === 'hit';

  // ───────────── the axle: rolls over the paving, the cogs press between the stones
  const lows = memory(), R = 0.355, axle: Actor = { kinds: ['log'], reset() { lows.clear(); }, after(f) { lows.sweep(f); }, draw(o, f) {
    const m = lows.of(o, f), s = o.since, gone = over(o); if (gone && s > GONE) return;
    let z = press(o, m, f, 3, 0.6, o.left < 1.2 && f.v.hero.act !== 'jump' ? 1 - smooth(f.hero.y, 0.1, 0.35) : 0), x = o.x, yaw = hash(o.id, 3) * 0.035, spin = roll(m, z, R) + Math.sin(f.t * 2.2 + m.seed) * 0.16, hop = 0.012 * Math.abs(Math.sin(f.t * 7 + m.seed)), tilt = 0.006 * Math.sin(f.t * 9 + m.seed); if (!gone) m.vyaw = yaw; const moved = Math.abs(z - m.foot); m.foot = z;
    if (o.state === 'passed') z -= s * s * 14; if (o.state === 'hit') { knock(kit, o, m, f, 0.4, CHIP); const go = 1 - Math.exp(-s * 4.5), off = smooth(s, 0.08, 0.6); z = m.hz + 5 * go; x = m.vx + m.side * 4.4 * off; yaw = m.vyaw + m.side * 1.35 * smooth(s, 0, 0.5); hop = Math.abs(Math.sin(s * 11)) * 0.32 * Math.exp(-s * 3.5) - 1.1 * smooth(s, 0.5, GONE - 0.05); spin = m.turn + (z - m.hz) / R; }
    P.set(x, R + hop, z); Q.setFromAxisAngle(Y, yaw).multiply(QB.setFromAxisAngle(Z, tilt)).multiply(QB.setFromAxisAngle(X, spin)); const here = appear(o); put(log, P, Q, 1, 1 - here);
    const dark = leaving(o, f, z) * here * (o.state === 'hit' ? 1 - smooth(s, 0.3, 0.6) : 1), cx = Math.cos(yaw), cz = -Math.sin(yaw); for (let e = -3; e <= 3; e++) { const u = x + e * 1.0 * cx, w = z + e * 1.0 * cz; kit.shade(u, w - 0.04, 0.72, 0.42, hop, 0.75 * dark); kit.shade(u, w, 0.72, 0.2, hop * 3, dark); }
    if (!gone && f.g > 0 && (m.puff += f.g) > 0.07) { m.puff = 0; const u = x + rnd(-3.1, 3.1); puff(u, 0.1, z - 0.3, rnd(-0.5, 0.5), rnd(0.2, 0.6), rnd(-0.6, 0), DUST, rnd(0.14, 0.26), 0.5); if (moved > 0.01 || Math.random() < 0.4) kit.chips.burst(B.set(u, 0.45, z - 0.2), 1, BARK, 0.9, 1.4, -0.4, 0.05, 0.55, 0, 0.1); }
  } };

  // ───────────── the lump of the bridge: rolls on its corners, thuds, mortar crumbles off it
  const stones = memory(), RAD = [1.08, 1.56] as const, HALF = [0.98, 1.55] as const, feet = [footing(boulder), footing(giant)], lump: Actor = { kinds: ['barrel'], reset() { stones.clear(); }, after(f) { stones.sweep(f); }, draw(o, f) {
    const m = stones.of(o, f), two = o.places.length > 1 ? 1 : 0, r = RAD[two], half = HALF[two], s = o.since, gone = over(o); if (gone && s > GONE) return;
    let x = o.x, z = press(o, m, f, r + 4.6, r + 0.4 + guarded(m, f, 0.65), inWay(o, f, half)), hop = 0, yaw = Math.sin(z * 0.5 + m.seed) * 0.12, lean = 0; const push = strain(o, m); if (!gone) m.vyaw = yaw; if (push > 0) { if (f.g > 0) m.turn -= push * f.dt * 2.2; x += Math.sin(f.t * 61) * 0.012 * push; }
    if (o.state === 'passed') { if (!m.hit) { m.hit = true; const d = o.x - f.hero.x; if (Math.abs(d) > 0.2) m.side = d > 0 ? 1 : -1; } const u = smooth(s, -0.05, 0.2); x += m.side * u * (two ? 3.4 : 2.3); yaw += m.side * 0.6 * u; lean = -m.side * 0.7 * u; hop -= u * (two ? 0.9 : 0.35); z -= s * s * 26; }
    if (o.state === 'hit') { if (!m.hit) { kit.chips.burst(B.set(f.hero.x, 1.1, m.vz - r), 14, MORTAR, 4, 2.5, 1, 0.13, 0.8, 0, 0.4); } knock(kit, o, m, f, 1.1, STONE); const go = 1 - Math.exp(-s * 6); z = m.hz + 0.9 * Math.sin(Math.min(1, s / 0.45) * Math.PI / 2) - smooth(s, 0.3, GONE) * 5; x = m.vx + m.side * go * (two ? 3.5 : 2.6); yaw = m.vyaw + m.side * go * 0.7; hop = Math.abs(Math.sin(s * 9)) * 0.3 * Math.exp(-s * 4) * Math.min(1, s * 20); }
    const turn = onward(o, m, z, r * (two ? 1.12 : 1.25)), stand = feet[two]!(turn), drop = (stand - m.foot) / Math.max(1e-3, f.g); m.foot = stand; const thud = !gone && f.g > 0 && m.falling && drop > 0; if (f.g > 0) m.falling = drop < -0.25;
    P.set(x, stand + hop, z); Q.setFromAxisAngle(Y, yaw).multiply(QB.setFromAxisAngle(Z, lean)).multiply(QB.setFromAxisAngle(X, turn)); const here = appear(o), dark = leaving(o, f, z) * here; put(two ? giant : boulder, P, Q, 1, 1 - here);
    kit.under.floor(Ink.glow, x, z + r * 0.6, half * 4.4, r * 4.4, DUST, gone ? 0.12 * Math.max(0, 1 - s * 4) : 0.12 * here, 0, 0, 0, 0.055); ground(kit, x, z - 0.05, half * 1.12, r * 0.92, Math.max(0, hop), dark); if (!gone) { kit.shade(x, z - r * 0.12, half * 1.15, r * 0.5, 0, dark); kit.shade(x, z - r * 0.1, half * 0.9, r * 0.32, 0, dark); }
    if (thud) { for (let i = -1; i <= 1; i++) puff(x + i * half * 0.7, 0.16, z - r * 0.35, i * 1.2, rnd(0.2, 0.5), -0.6, DUST, 0.3 * (two ? 1.3 : 1), 0.5); kit.chips.burst(B.set(x + rnd(-0.6, 0.6) * half, 0.25, z - r * 0.6), 3, Math.random() < 0.5 ? MORTAR : STONE, 1.6, 2, -0.8, 0.075, 0.6, 0, 0.25); }
    // the trail behind it, wider than itself: from afar one sees that it comes
    if (!gone && f.g > 0 && (m.puff += f.g) > 0.04) { m.puff = 0; const e = rnd(-1, 1), w = Math.random() < 0.5 ? -1 : 1; puff(x + w * half * rnd(0.8, 1.15), 0.18, z - r * rnd(-0.2, 0.4), w * rnd(0.6, 1.8), rnd(0.2, 0.6), rnd(0, 1), DUST, rnd(0.24, 0.44) * (two ? 1.3 : 1), rnd(0.45, 0.8)); puff(x + e * half, rnd(0.12, 0.5), z + r * rnd(0.3, 1), e * 0.9, rnd(0.3, 0.9), rnd(0.4, 1.4), DUST, rnd(0.3, 0.55) * (two ? 1.35 : 1), rnd(0.55, 0.9)); }
  } };

  // ───────────── the sail on its ropes: swings, its underside stays where the rules have it
  const UNDER = 1.29, HIGH = 11, hangs = memory(), lift = (left: number) => { const u = Math.max(0, left - 0.7); return Math.min(0.8, u * u / (u + 0.12) * 0.6 + 0.03 * smooth(u, 0, 0.3)); }, wing: Actor = { kinds: ['beam'], reset() { hangs.clear(); }, after(f) { hangs.sweep(f); }, draw(o, f) {
    const m = hangs.of(o, f), s = o.since, gone = over(o); if (gone && s > GONE) return; const at = press(o, m, f, 2.6, 0.55, o.left < 1.2 && f.v.hero.act !== 'duck' ? 1 : 0), calm = gone ? 0 : smooth(o.left, 0.4, 1.4), t = f.t * 2.1 + m.seed, a = Math.sin(t) * 0.024 * calm, here = appear(o);
    let up = gone ? 0 : lift(o.left) + 7 * (1 - here) ** 1.5, z = at - Math.sin(a) * HIGH, lean = a * 2.2, tilt = Math.sin(f.t * 1.5 + m.seed) * 0.012 * calm; if (o.state === 'passed') up = Math.max(m.hz, m.hz = f.v.hero.act === 'duck' ? 0.3 : 0.6) * smooth(s, -0.02, 0.09) + /* off over the lens */ 5 * smooth(s, 0.12, 0.7);
    if (o.state === 'hit') { if (!m.hit) kit.chips.burst(B.set(f.hero.x, 1.6, m.vz), 10, CLOTH, 3, 2, 1, 0.12, 0.9, 0, 0.5); knock(kit, o, m, f, 1.3, CHIP); const go = 1 - Math.exp(-s * 9); up = 5.5 * go * smooth(s, 0, 0.55); z += 1.8 * go; lean = -0.12 * go; tilt = Math.sin(s * 24) * 0.05 * Math.exp(-s * 5); }
    P.set(0, UNDER + up, z); Q.setFromAxisAngle(Z, tilt).multiply(QB.setFromAxisAngle(X, lean)); put(sail, P, Q, 1, 1 - smooth(here, 0, 0.6));
    if (!gone && f.g > 0 && (m.foot += f.g * (0.4 + 0.6 * Math.abs(Math.sin(t)))) > 0.10) { m.foot = 0; const e = Math.random() < 0.5 ? 1 : -1, x = e * (2.35 + rnd(-0.6, 0.6)); puff(x, P.y, z, 0, -0.6, 0, DUST, 0.13, 0.5); if (Math.random() < 0.5) kit.chips.burst(B.set(x, P.y, z), 1, CHIP, 0.3, -0.2, 0, 0.045, 0.6, 0, 0.12); }
    for (let e = -4; e <= 4; e++) kit.shade(e * 0.78, z, 1.2, 0.9, 0, 0.42 * (gone ? 1 - smooth(s, 0, 0.4) : here) * leaving(o, f, z));
  } };

  // ───────────── the cart: sways on its axle, every bump shakes flour out of the sacks
  const loads = memory(), WHEEL = 0.7, SIZE = [1.12, 1.04] as const, WIDE = [0.9, 1.72] as const, on = (out: P3, x: number, y: number, z: number, k: number) => out.set(x, y, z).multiplyScalar(k).applyQuaternion(Q).add(P);
  const burst = (x: number, y: number, z: number, n: number, wide: number) => { for (let i = 0; i < n; i++) puff(x + rnd(-wide, wide), y + rnd(-0.3, 0.4), z + rnd(-0.4, 0.4), rnd(-2.4, 2.4), rnd(0.4, 2.6), rnd(-5, -1), CLOUD, rnd(0.24, 0.6), rnd(0.45, 0.9)); kit.chips.burst(B.set(x, y, z), 7, FLOUR, 3, 2.4, 0.5, 0.06, 0.7, 0, wide); };
  const load: Actor = { kinds: ['cart'], reset() { loads.clear(); }, after(f) { loads.sweep(f); }, draw(o, f) {
    const m: Mind = loads.of(o, f), two = o.places.length > 1, i2 = two ? 1 : 0, half = WIDE[i2], k = SIZE[i2], s = o.since, gone = over(o); if (gone && s > GONE) return; const wild = gone ? 0 : 1, sway = Math.sin(f.t * 11 + m.seed), shake = Math.sin(f.t * 31 + m.seed * 2) * 0.6 + Math.sin(f.t * 43 + m.seed) * 0.4;
    let x = o.x, z = press(o, m, f, 5, 1.1 + guarded(m, f, 0.55), inWay(o, f, half)), tip = sway * (two ? 0.045 : 0.085) * wild, hop = Math.abs(Math.sin(tip)) * half, yaw = Math.sin(z * 0.4 + m.seed) * 0.07; if (!gone) m.vyaw = yaw;
    if (o.state === 'passed') { if (!m.hit) { m.hit = true; m.side = o.x >= f.hero.x ? 1 : -1; burst(o.x, 1.7 * k, m.vz, 12, half * 0.6); } const u = smooth(s, -0.05, 0.3); x += m.side * (two ? 2 : 1.3) * u; yaw += m.side * 0.4 * u; tip = -m.side * 0.3 * Math.sin(clamp(s / 0.6) * Math.PI); z -= s * s * 22; }
    if (o.state === 'hit') { if (!m.hit) burst(f.hero.x, 1.5, m.vz - 0.5, 26, half * 0.8); knock(kit, o, m, f, 1.1, CHIP); const go = 1 - Math.exp(-s * 5); z = m.hz + 0.8 * Math.sin(Math.min(1, s / 0.45) * Math.PI / 2) - smooth(s, 0.3, GONE) * 5; x = m.vx + m.side * go * (two ? 3.2 : 2.5); yaw = m.vyaw + m.side * go * 0.8; tip = -m.side * Math.sin(clamp(s / 0.5) * Math.PI) * 0.4; hop = Math.sin(clamp(s / 0.35) * Math.PI) * 0.28; }
    const turn = onward(o, m, z, WHEEL * k), here = appear(o), haze = 1 - here; P.set(x, hop, z); Q.setFromAxisAngle(Y, yaw).multiply(QB.setFromAxisAngle(Z, tip));
    const late = Math.sin(f.t * 11 + m.seed - 0.9) * wild; QS.copy(Q).multiply(QB.setFromAxisAngle(Z, late * (two ? 0.02 : 0.045))).multiply(QB.setFromAxisAngle(X, (Math.sin(f.t * 14 + m.seed) * 0.028 + shake * 0.006) * wild)); on(B, 0, (Math.abs(late) * 0.035 + shake * 0.008) * wild, 0, k); put(two ? wagon : cart, B, QS, k, haze);
    for (let e = -1; e <= 1; e += 2) { if (!two) { on(A, e * 0.8, WHEEL, 0, k); QW.copy(Q).multiply(QB.setFromAxisAngle(Z, Math.sin(f.t * 9 + e) * 0.012)).multiply(QB.setFromAxisAngle(X, turn)); put(wheel, A, QW, k, haze); } else for (let d = -1; d <= 1; d += 2) { on(A, e * 0.95, WHEEL, d * 0.82, k); QW.copy(Q).multiply(QB.setFromAxisAngle(Y, Math.PI / 2)).multiply(QB.setFromAxisAngle(X, m.seed + e + Math.sin(f.t * 5 + e) * 0.3 + shake * 0.03)); wheel.color(put(wheel, A, QW, k, haze), WHITE, 0.6); } }
    const dark = leaving(o, f, z) * here; kit.shade(x, z, half + 0.12, 0.95 * k, hop, dark * 0.85); if (two) kit.shade(x, z - 0.5 * k, half, 0.4 * k, hop * 2, dark); else for (let e = -1; e <= 1; e += 2) { kit.shade(x + e * 0.8 * k, z, 0.24 * k, 0.62 * k, hop * 2, dark); kit.shade(x + e * 0.8 * k, z, 0.2 * k, 0.34 * k, hop * 4, dark); }
    if (!gone && f.g > 0 && (m.puff += f.g) > 0.06) { m.puff = 0; const e = sway > 0 ? -1 : 1; puff(x + e * half * 0.85, 0.16, z + 0.4, e * 0.5, 0.4, 0.9, DUST, rnd(0.2, 0.34), 0.55); puff(x + rnd(-0.5, 0.5) * half, rnd(1.3, 1.9) * k, z + rnd(0, 0.5), rnd(-0.5, 0.5), rnd(0.3, 0.9), rnd(0.8, 1.8), CLOUD, rnd(0.18, 0.4), rnd(0.5, 0.8)); }
  } };

  const cast: readonly Actor[] = [axle, lump, wing, load], order: Thing[] = [], f: Frame = { v: null as unknown as RoadView, clock: 0, t: 0, g: 0, dt: 0, hero: V(), speed: 0, camera: null as unknown as Camera }, turnOf = new Quaternion(); let before = NaN;
  const reset = () => { for (const a of cast) a.reset(); kit.bits.clear(); kit.chips.clear(); before = NaN; for (const m of kit.many) { m.begin(); m.end(); } kit.under.mesh.visible = kit.over.mesh.visible = kit.orbs.mesh.visible = false; };
  return {
    root, reset, onEvent(e: BridgeEvent) { if (e.type === 'retry') reset(); },
    update(view: BridgeView, t: number, dt: number, camera: Camera) {
      dt = clamp(dt, 0, 0.1); const v = f.v = view as unknown as RoadView; f.g = Number.isNaN(before) ? 0 : clamp(t - before, 0, 0.1); before = f.t = t; f.dt = dt; f.clock += Math.max(dt, 1e-6); f.camera = camera; f.hero.set(v.hero.x, v.hero.y, v.hero.z); f.speed = v.hero.speed; camera.updateMatrixWorld(); kit.begin(f);
      order.length = 0; for (const o of v.things) if (isHeavy(o)) order.push(o); order.sort((a, b) => b.z - a.z); for (const o of order) for (const a of cast) if (a.kinds.includes(o.kind)) a.draw(o, f); for (const a of cast) a.after!(f); kit.chips.draw(turnOf, f.g); kit.bits.draw(kit.over, f.g); kit.end();
    },
  };
}
export const isHeavy = (o: Thing) => o.kind === 'log' || o.kind === 'barrel' || o.kind === 'beam' || o.kind === 'cart';
export type Heavy = Awaited<ReturnType<typeof makeHeavy>>;
