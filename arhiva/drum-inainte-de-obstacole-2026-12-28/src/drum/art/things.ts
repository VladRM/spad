/**
 * The things on the road (docs/DRUM.md, docs/concept/drum): what one gets out of the way of (all in gold: strip and lightning, torn cable, wing of a mill, ball of lightning) and the captive light one cuts free
 * (pale violet: globes, net; light blue as soon as the sword has been there). Places and states come from RoadView.things; what is left of a thing (halves, empty cages, wires, scars) lives on here by itself.
 *   const things = await makeRoadThings(); scene.add(things.root); things.onEvent(e, v); things.update(v, t, dt, camera); things.reset();
 *   things.warm(true) shows a grain of everything, for compiling; warm(false) hides it again.
 * Moves of bodies run on the clock of the game (`t`): in the short stop of a hit one sees the line of the cut before the glass parts. Light runs on `dt`.
 * Cost at the worst moment: see things-lab.ts. Nothing is allocated while the game runs. No lamps of its own; comets to the lamps: view/fx; the thief: thief.ts.
 */
import { Group, Quaternion, type Camera } from 'three';
import type { MakeRoadThings, RoadThings } from '../look.ts';
import { LANE, ROAD, type RoadEvent, type RoadView, type Thing } from '../types.ts';
import { AMBER, Bits, Brush, clamp, CLOUD, DUST, GOLD, hash, HOT, Ink, LIGHT, mix, NIGHT, PALE, rnd, SKY, smooth, STEAM, V, VIOLET, WHITE, type P3, type Tone } from './things-ink.ts';
import { Net, POST } from './things-net.ts';
import { loadBodies, Orb, Orbs, type Many } from './things-solid.ts';

export interface WarmThings extends RoadThings { /** A grain of everything in the picture, for compiling. */ warm(on: boolean): void; readonly cost: { quads: number } }

/** Radius of a globe, height of the hub of the mill, wait between "cut" and the burst. */
const GLOBE = 0.56, HUB = 1.76, WAIT = 0.05, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), BACK = new Quaternion().setFromAxisAngle(Y, Math.PI), NONE = new Quaternion();
const BLUE: readonly Tone[] = [WHITE, LIGHT, SKY], GOLDEN: readonly Tone[] = [WHITE, HOT, GOLD], GLASS: Tone = [0.62, 0.78, 1], STONE: Tone = [0.20, 0.17, 0.21], WOOD: Tone = [0.42, 0.17, 0.09];
interface Own { id: number; thing: Thing; t: number; struck: boolean; done: boolean; spin: number; side: 1 | -1; net: Net | null; /** cut: seconds until it bursts, below 0 = not cut */ wait: number; degrees: number; nth: number; mute: number; seen: number; zl: number; zr: number; /** hit: how long ago */ jolt: number; arc: boolean }
interface Half { live: boolean; p: P3; v: P3; q: Quaternion; w: P3; n: P3; age: number; glass: boolean; seed: number }
interface Huff { live: boolean; p: P3; v: P3; q: Quaternion; w: P3; age: number; hops: number; squash: number; dash: number; out: number; seed: number }
interface Flash { live: boolean; p: P3; age: number; life: number; size: number; color: Tone; drift: number }
interface Ring { live: boolean; p: P3; age: number; life: number; from: number; to: number; color: Tone; flat: boolean; width: number; drift: number }
interface Slit { live: boolean; p: P3; dir: number; long: number; age: number; drift: number }
interface Strike { live: boolean; x: number; z: number; age: number; seed: number }
interface Scar { live: boolean; x: number; z: number; size: number; age: number; seed: number }
interface Arc { live: boolean; a: P3; b: P3; age: number; seed: number }
interface Ball { live: boolean; p: P3; v: P3; age: number }
/** A handful of the same, used again and again; the oldest gives way. */
class Pool<T extends { live: boolean }> { readonly all: T[] = []; private at = 0; constructor(n: number, make: () => T) { for (let i = 0; i < n; i++) this.all.push(make()); } take() { const x = this.all[this.at]; this.at = (this.at + 1) % this.all.length; x.live = true; return x; } clear() { for (const x of this.all) x.live = false; } }

const A = V(), B = V(), C = V(), D = V(), E = V(), P = V(), QA = new Quaternion(), QB = new Quaternion(), QC = new Quaternion(), LINE = new Float32Array(3 * 48);

const makeRoadThings: MakeRoadThings = async (): Promise<WarmThings> => {
  const root = new Group(); root.name = 'things'; const bodies = await loadBodies(), { body, globe: cages, post: posts, pole: poles, plug: plugs, mill: mills, wing: wings, ring: hoops, chips, cables } = bodies, many: readonly Many[] = [cages, posts, poles, plugs, mills, wings, hoops, chips.many];
  const under = new Brush(140, 1), over = new Brush(2600, 6), orbs = new Orbs(20, 5), bits = new Bits(300);
  for (const m of many) root.add(m.mesh); root.add(cables.mesh, orbs.mesh, under.mesh, over.mesh);

  const own = new Map<number, Own>(), spare: Own[] = [], order: Thing[] = [], nets = [new Net(), new Net(), new Net()], last = { group: -1, p: V() };
  const halves = new Pool<Half>(12, () => ({ live: false, p: V(), v: V(), q: new Quaternion(), w: V(), n: V(), age: 0, glass: true, seed: 0 })), huffs = new Pool<Huff>(5, () => ({ live: false, p: V(), v: V(), q: new Quaternion(), w: V(), age: 0, hops: 0, squash: 0, dash: 0, out: 1, seed: 0 }));
  const flashes = new Pool<Flash>(10, () => ({ live: false, p: V(), age: 0, life: 1, size: 1, color: WHITE, drift: 0 })), rings = new Pool<Ring>(12, () => ({ live: false, p: V(), age: 0, life: 1, from: 0, to: 1, color: WHITE, flat: false, width: 0.05, drift: 0 })), slits = new Pool<Slit>(6, () => ({ live: false, p: V(), dir: 0, long: 1, age: 0, drift: 0 }));
  const strikes = new Pool<Strike>(4, () => ({ live: false, x: 0, z: 0, age: 0, seed: 0 })), scars = new Pool<Scar>(9, () => ({ live: false, x: 0, z: 0, size: 1, age: 0, seed: 0 })), arcs = new Pool<Arc>(6, () => ({ live: false, a: V(), b: V(), age: 0, seed: 0 })), balls = new Pool<Ball>(3, () => ({ live: false, p: V(), v: V(), age: 0 })), pools = [halves, huffs, flashes, rings, slits, strikes, scars, arcs, balls];
  let clock = 0, before = NaN, speed = 0, shielded = 9, warming = false; const hero = V();

  const flash = (p: P3, color: Tone, size: number, life: number, drift = 0) => { const f = flashes.take(); f.p.copy(p); f.age = 0; f.life = life; f.size = size; f.color = color; f.drift = drift; };
  const wave = (p: P3, color: Tone, from: number, to: number, life: number, flat = false, width = 0.05, drift = 0) => { const r = rings.take(); r.p.copy(p); r.age = 0; r.life = life; r.from = from; r.to = to; r.color = color; r.flat = flat; r.width = width; r.drift = drift; };
  const slit = (p: P3, degrees: number, long: number, drift: number) => { const s = slits.take(); s.p.copy(p); s.dir = degrees * Math.PI / 180; s.long = long; s.age = 0; s.drift = drift; };
  /** Soft shadow and light on the ground below something that floats: tells where it is. */
  const ground = (x: number, y: number, z: number, size: number, color: Tone, light: number) => { const k = clamp(1 - y / 5, 0.15, 1); under.floor(Ink.glow, x, z, size * 3.4, size * 3.4, NIGHT, 0.62 * k, 0, 0, 1, 0.05); if (light > 0.01) under.floor(Ink.glow, x, z, size * 7, size * 7, color, light * k, 0.1, 0, 0, 0.06); };

  const start = (t: Thing, v: RoadView): Own => {
    const o = spare.pop() ?? {} as Own; o.id = t.id; o.thing = t; o.t = 0; o.struck = t.left < -0.3; o.done = false; o.spin = rnd(0, 6); o.net = null; o.wait = -1; o.degrees = t.degrees; o.nth = 1; o.mute = 0; o.seen = clock; o.jolt = -1; o.arc = false; o.zl = o.zr = t.z;
    // where is a street lamp in the way? The pole and the mill take the other side, the posts of the net step aside
    let l = 99, r = 99; for (const q of v.lamps) { const d = q.z - t.z; if (q.side < 0) { if (Math.abs(d) < Math.abs(l)) l = d; } else if (Math.abs(d) < Math.abs(r)) r = d; }
    const need = t.kind === 'web' ? 0.95 : 1.5; o.side = Math.abs(l) < need && Math.abs(r) > Math.abs(l) ? -1 : Math.abs(r) < need && Math.abs(l) > Math.abs(r) ? 1 : t.id * 7 % 3 === 1 ? -1 : 1; if (Math.abs(l) < need) o.zl = t.z + l - Math.sign(l || 1) * need; if (Math.abs(r) < need) o.zr = t.z + r - Math.sign(r || 1) * need;
    if (t.kind === 'web') { let n = nets[0]; for (const x of nets) if (!x.live || (n.live && x.z < n.z)) { n = x; if (!x.live) break; } n.begin(t.z, o.zl, o.zr, t.id % 50); o.net = n; }
    own.set(t.id, o); return o;
  };

  // ───────────────────────── lightning on a strip of the road
  const bolt = (t: Thing, o: Own) => {
    const k = clamp(t.k), long = 8, z = t.z + 0.6, show = smooth(o.t / 0.25) * (t.left < 0 ? clamp(1 + t.left / 0.3) : 1); if (t.left <= 0 && !o.struck) strike(o); if (show < 0.01) return;
    const hot = k > 0.78 ? 0.5 + 0.5 * Math.sin(clock * 34) : 0, up = clamp(t.left / 2.5), burn = Math.floor(clock * (9 + 9 * k)), far = smooth(t.z - hero.z, 8, 17);   // far away everything of it is larger: which lane, at one glance
    for (const place of t.places) {
      const x = -place * LANE, wide = LANE * 0.95; under.floor(Ink.strip, x, z, wide, long, GOLD, show * (0.9 + 0.1 * hot), k, long / wide, 0.8);
      // low walls of light: from far the ground is only a line
      for (let s = -1; s < 2; s += 2) { const high = 0.24 + 0.1 * hot + up * 0.4 + far * 0.3; over.quad(Ink.curtain, A.set(x + s * wide / 2, high, z), B.set(0, 0, -long / 2), C.set(0, high, 0), GOLD, show * (0.34 + 0.2 * k + 0.2 * hot + 0.3 * far), Math.max(k, far)); }
      const tall = 0.3 + up * 0.75 * (1 - 0.5 * far); over.quad(Ink.curtain, A.set(x, tall, z + long / 2), B.set(wide / 2, 0, 0), C.set(0, tall, 0), GOLD, show * (0.6 - 0.15 * far), 1);
      if (o.struck) continue;
      if (Math.random() < (0.2 + k) * 0.4) bits.one(A.set(x + rnd(-wide, wide) / 2, 0.1, z + rnd(-long, long) / 2), 0, rnd(1.5, 3 + 3 * k), 0, GOLD, 0.05, 0.6, -2, 0.5);
      // above it a little cloud of its own gathers, sinks, glows from inside
      const y = mix(8.6, 5.4, k * k), grow = smooth(o.t / 0.7) * mix(0.75, 1.1, k) * (1 + 0.5 * far), lit = hash(burn, place) > 0.4 - k * 0.9 ? 1 : 0; over.spot(Ink.glow, A.set(x, y - 0.3, z + 1), 3.1 * grow, AMBER, show * (0.16 + 0.26 * k + 0.2 * lit + 0.25 * far), 0);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + clock * (0.5 + 1.4 * k) + place, w = i === 5 ? 0 : 1.05 * grow; C.set(x + Math.cos(a) * w * 1.25, y + (i % 2 ? 0.2 : -0.08) + (i === 5 ? 0.3 : 0), z + 1 + Math.sin(a) * w * 0.7); over.spot(Ink.puff, C, (0.95 + 0.2 * hash(i, 3)) * grow, CLOUD, show * 0.94, i * 7 + place, 0, 1); }
      over.spot(Ink.glow, A.set(x, y - 0.5, z + 0.6), (0.6 + 0.5 * k + 0.35 * lit) * grow, GOLD, show * (0.25 + 0.4 * k + 0.35 * far) * (0.6 + 0.4 * lit), 0.6);
      // it is already looking for its way down; the charge rises to meet it
      if (lit) { const deep = mix(y - 1.6, 2.9, k ** 2) + hash(burn, 2) * 0.5; over.bolt(A.set(x + hash(burn, 5) * 0.5, y - 0.4, z + 0.8), B.set(x + hash(burn, 6) * 0.5, deep, z), 12, 0.06, 0.035 + 0.015 * k, burn, HOT, AMBER, show * (0.4 + 0.35 * k)); }
      if (k > 0.55) for (let i = 0; i < 3; i++) { const s = burn + i * 9; C.set(x + hash(s, 1) * wide * 0.4, 0.08, z + hash(s, 2) * long * 0.4); D.set(C.x + hash(s, 3) * 0.6, 0.35 + 0.7 * k, C.z + hash(s, 4) * 0.6); over.bolt(C, D, 4, 0.25, 0.035, s, HOT, AMBER, show * (k - 0.5) * 1.6); }
    }
  };
  const strike = (o: Own) => {
    if (o.struck) return; o.struck = true; const t = o.thing; if (t.kind !== 'bolt') return;
    for (const place of t.places) {
      const x = -place * LANE, s = strikes.take(); s.x = x; s.z = t.z + 1.4; s.age = 0; s.seed = rnd(0, 99);
      P.set(x, 0.25, t.z + 1.4); bits.burst(P, 20, GOLDEN, 7.5, 4, speed * 0.7, 0.085, 0.6); chips.burst(P, 9, STONE, 3.6, 3.6, speed * 0.55, 0.1, 1.1, 0, 0.25); flash(A.set(x, 1, t.z + 1.8), HOT, 1, 0.15, speed * 0.6); wave(A.set(x, 0.09, t.z + 1.4), GOLD, 0.4, 2.3, 0.34, true, 0.05, 0);
      for (let i = 0; i < 4; i++) bits.puff(A.set(x + hash(i, 5) * 0.4, 0.2, t.z + 1.4), Math.cos(i * 1.6) * 2.4, 0.8, Math.sin(i * 1.6) * 2 + speed * 0.5, DUST, 0.42, 0.6);
      for (let i = 0; i < 3; i++) { const c = scars.take(); c.x = x + rnd(-0.12, 0.12); c.z = t.z - 1 + i * 2.3; c.size = i === 1 ? 1.15 : 0.8; c.age = 0; c.seed = rnd(0, 40); }
    }
  };

  // ───────────────────────── a live cable, torn from its pole, that lashes over the road
  const cable = (t: Thing, o: Own, g: number, nth: number) => {
    const s = o.side, k = clamp(t.k), show = smooth(o.t / 0.25), sign = show * smooth(t.left, -0.1, 0.02), late = clamp(-t.left / 0.5), wide = ROAD + 0.4, px = s * (ROAD / 2 + 0.55), burn = Math.floor(clock * 16), jolt = o.jolt >= 0 ? Math.exp(-o.jolt * 4) : 0;
    if (t.left <= 0 && !o.struck) { o.struck = true; bits.burst(A.set(hero.x, 0.2, t.z), 12, GOLDEN, 4, 1, speed * 0.6, 0.06, 0.45); } if (t.state === 'hit') o.jolt = o.jolt < 0 ? 0 : o.jolt + g;
    under.floor(Ink.glow, px, t.z, 1.9, 1.9, NIGHT, 0.6 * show, 0, 0, 1, 0.05); poles.put(A.set(px, 0, t.z), s > 0 ? NONE : BACK, show); poles.light(0 + nth, 0.25);
    // where it will be: a golden band on the ground with arrows that say "up"
    A.set(0, 0.075, t.z); under.quad(Ink.band, A, B.set(-s * wide / 2, 0, 0), C.set(0, 0, 0.36), GOLD, sign * 0.9, k, wide / 0.72, 0.8); over.quad(Ink.arrows, A.set(0, 0.98, t.z + 0.15), B.set(wide / 2 - 0.2, 0, 0), C.set(0, 0.3, 0), GOLD, sign * mix(0.6, 1, k), clock * 1.6, 6, 0.85);
    if (nth > 1) return; const m = cables.mid[nth], N = cables.count, reach = ROAD + 0.95, calm = smooth(t.left, 0.05, 0.9), a = clamp(t.left * 0.55, -0.9, 0.9) + Math.sin(clock * 5.2 + o.spin) * 0.13 * calm, beat = clock * 12;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), d = u * reach, w = beat - u * 10.5, bend = a * (0.7 + 0.5 * u) + Math.sin(w * 0.6) * 0.05 * u, off = smooth(u, 0.02, 0.2), hop = Math.max(0, Math.sin(w * 0.75 + 1)) ** 1.5;
      m[i * 3] = px - s * (0.40 + Math.cos(bend) * d); m[i * 3 + 2] = t.z + Math.sin(bend) * d + Math.sin(w) * (0.1 + 0.3 * u) * off;
      m[i * 3 + 1] = mix(1.60 + 0.12 * Math.sin(u * 30), 0.19, smooth(u, 0, 0.17)) + hop * mix(0.14, 0.46, calm) * off + smooth(u, 0.86, 1) * (0.3 + 0.32 * Math.sin(clock * 15)) + jolt * 0.5 * Math.exp(-((m[i * 3] - hero.x) ** 2) * 1.5) * Math.abs(Math.sin(o.jolt * 20));
    }
    cables.put(0.155 * show, (1 - 0.75 * late) * (0.82 + 0.18 * Math.sin(clock * 19)), jolt * 0.5); const e = (N - 1) * 3; A.set(m[e], m[e + 1], m[e + 2]); B.set(m[e] - m[e - 6], m[e + 1] - m[e - 5], m[e + 2] - m[e - 4]).normalize(); plugs.put(A, QA.setFromUnitVectors(Z, B), show); A.addScaledVector(B, 0.3);
    // its shadow; current that crawls over it; an end that spits
    for (let i = 0; i < N; i += 1) { LINE[i * 3] = m[i * 3]; LINE[i * 3 + 1] = 0.06; LINE[i * 3 + 2] = m[i * 3 + 2]; } under.line(LINE, N, 0.3, 0.34, NIGHT, 0.5 * show, 0, 1, 1);
    for (let i = 0; i < 3; i++) { const at = Math.floor((hash(burn, i) * 0.5 + 0.5) * (N - 9)) + 2, to = at + 6; C.set(m[at * 3], m[at * 3 + 1] + 0.16, m[at * 3 + 2]); D.set(m[to * 3], m[to * 3 + 1] + 0.16, m[to * 3 + 2]); over.bolt(C, D, 6, 0.22, 0.035, burn + i * 3, HOT, AMBER, 0.9 * (1 - late)); }
    over.spot(Ink.glow, A, 1.0, AMBER, 0.6 * show); over.spot(Ink.glow, A, 0.42, HOT, show, 1); over.spot(Ink.glint, A, 0.85, HOT, show, 0, 0, 0, clock * 5); under.floor(Ink.glow, A.x, A.z, 3.4, 3.4, AMBER, 0.32 * show, 0, 0, 0, 0.065);
    for (let i = 0; i < 3; i++) { C.set(A.x + hash(burn, i + 7) * 0.6, A.y + hash(burn, i + 11) * 0.5, A.z + hash(burn, i + 17) * 0.5); over.bolt(A, C, 4, 0.25, 0.035, burn + i * 5, HOT, AMBER, show); } if (g > 0 && Math.random() < g * 45) bits.one(A, rnd(-3, 3), rnd(0, 4.5), rnd(-2, 3), Math.random() < 0.5 ? WHITE : GOLD, 0.065, 0.55);
  };

  // ───────────────────────── the wing of a fallen mill, at the height of the head
  const blade = (t: Thing, o: Own, g: number) => {
    const s = o.side, k = clamp(t.k), show = smooth(o.t / 0.25), sign = show * smooth(t.left, -0.1, 0.02), x = s * (ROAD / 2 + 0.95), wide = ROAD + 0.3, far = Math.max(0, t.left); if (t.left <= 0 && !o.struck) o.struck = true;
    if (t.state === 'hit') { if (o.jolt < 0) { P.set(hero.x, 1.65, hero.z + 0.3); chips.burst(P, 9, WOOD, 3, 2.4, speed * 0.7, 0.09, 0.9, 0, 0.2); bits.puff(P, 0, 1, speed * 0.7, DUST, 0.5, 0.5); bits.puff(P, 1.4, 0.4, speed * 0.7, DUST, 0.38, 0.5); } o.jolt = Math.max(0, o.jolt) + g; }
    // it creaks to and fro, then comes round; past him it is flung up, over the camera
    const jolt = o.jolt >= 0 ? Math.exp(-o.jolt * 3) * Math.sin(o.jolt * 38) * 0.1 : 0, a = 1.05 * smooth(far / 1.25) + 0.16 * Math.sin(clock * 2.3 + o.spin) * smooth(far, 0.5, 1.3) + Math.min(0, t.left) * 1.1, lift = smooth(-t.left, -0.03, 0.27) * 1.05 + 0.025 * Math.sin(clock * 5.1) * smooth(far, 0.2, 0.8), tilt = -s * (0.28 + 0.1 * Math.sin(clock * 3.1) * smooth(far, 0.3, 1)) + jolt;
    under.floor(Ink.glow, x, t.z, 2.4, 2.4, NIGHT, 0.6 * show, 0, 0, 1, 0.05); mills.put(A.set(x, 0, t.z), QA.setFromAxisAngle(Y, t.id * 1.3), show);
    QA.setFromAxisAngle(Y, s > 0 ? Math.PI + a : -a).multiply(QB.setFromAxisAngle(Z, lift)).multiply(QB.setFromAxisAngle(X, tilt)); const i = wings.put(A.set(x, HUB + 0.03, t.z), QA, show); wings.light(i, 0, 0, (0.8 + 0.2 * Math.sin(clock * 12)) * (1 - 0.7 * smooth(-t.left, 0, 0.4)));
    // the way of the wing over the ground, and below it, where one is safe, arrows that say "down"
    A.set(0, 0.075, t.z); under.quad(Ink.band, A, B.set(-s * wide / 2, 0, 0), C.set(0, 0, 0.3), GOLD, sign * 0.7, k, wide / 0.6, 0.8); over.quad(Ink.arrows, A.set(0, 0.92, t.z), B.set(wide / 2 - 0.2, 0, 0), C.set(0, -0.3, 0), GOLD, sign * mix(0.6, 0.95, k), clock * 1.6, 6, 0.85);
    // glow along the golden band, air that whistles behind the tip
    D.set(1, 0, 0).applyQuaternion(QA); for (let j = 0; j < 8; j++) { const r = 0.4 + j / 7 * 6.4; LINE[j * 3] = x + D.x * r; LINE[j * 3 + 1] = HUB + D.y * r; LINE[j * 3 + 2] = t.z + D.z * r; } over.line(LINE, 8, 0.34, 0.46, GOLD, 0.34 * sign, 0, 1);
    const run = smooth(1 - Math.abs(t.left - 0.45) / 0.8); if (run > 0.02 && lift < 0.4) for (let q = 0; q < 3; q++) { const r = 6.9 - q * 0.9; for (let j = 0; j < 9; j++) { const u = a + j / 8 * (0.5 - q * 0.1); LINE[j * 3] = x - s * Math.cos(u) * r; LINE[j * 3 + 1] = HUB + 0.25 - q * 0.2; LINE[j * 3 + 2] = t.z + Math.sin(u) * r; } over.line(LINE, 9, 0.1, 0.01, HOT, 0.42 * run, 0.4, 0.5, 0, 0); }
    if (g > 0 && Math.random() < g * 5) bits.one(A.set(x, HUB, t.z), rnd(-2, 2), rnd(0, 2), rnd(-2, 1), GOLD, 0.05, 0.45);
  };

  // ───────────────────────── a ball of lightning in two golden rings
  const crackle = (p: P3, size: number, power: number, seed: number) => {
    const z = Math.floor(clock * 19) + seed; over.spot(Ink.glow, p, size * 4.2, AMBER, 0.55 * power); over.spot(Ink.glow, p, size * 2.2, GOLD, 0.6 * power, 0.3); orbs.put(Orb.ball, p, size, power, 0, seed);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + hash(z, i) * 0.8, r = size * (2 + 0.9 * hash(z, i + 9)); C.copy(p).addScaledVector(over.right, Math.cos(a) * size * 0.8).addScaledVector(over.up, Math.sin(a) * size * 0.8); D.copy(p).addScaledVector(over.right, Math.cos(a) * r).addScaledVector(over.up, Math.sin(a) * r); over.bolt(C, D, 4, 0.24, 0.04, z + i * 5, HOT, AMBER, power); }
  };
  const spark = (t: Thing, o: Own, g: number) => {
    if (o.done) return; P.set(t.x, t.y, t.z);
    if ((t.state === 'passed' && shielded < 0.25) || t.state === 'hit') {
      o.done = true; P.z = Math.max(P.z, hero.z + 0.75);
      if (t.state === 'hit') { bits.burst(P, 24, GOLDEN, 6, 1, speed * 0.8, 0.08, 0.5); flash(P, HOT, 1.5, 0.2, speed); for (let i = 0; i < 3; i++) bits.puff(P, hash(i, 1) * 1.6, 1 + hash(i, 2) * 0.6, speed * 0.8, DUST, 0.45, 0.6); return; }
      const b = balls.take(); b.p.copy(P); b.v.set((Math.random() < 0.5 ? -1 : 1) * rnd(3.5, 5), rnd(6, 7.5), speed + rnd(6, 9)); b.age = 0; bits.burst(P, 20, GOLDEN, 6, 2, speed, 0.08, 0.5); flash(P, GOLD, 1.1, 0.16, speed); wave(P, GOLD, 0.35, 1.3, 0.24, false, 0.05, speed); return;
    }
    const k = clamp(t.k), fade = t.left < 0 ? clamp(1 + t.left / 0.35) : 1, z = Math.floor(clock * 22); if (fade < 0.02) return; ground(t.x, t.y, t.z, 0.42, GOLD, 0.24 * fade);
    for (let i = 0; i < 8; i++) { LINE[i * 3] = P.x + hash(z, i) * 0.05 * i; LINE[i * 3 + 1] = P.y + hash(z, i + 20) * 0.05 * i; LINE[i * 3 + 2] = P.z + i * 0.42; } over.line(LINE, 8, 0.36, 0.03, AMBER, 0.8 * fade, 0.3, 1, 0, 0); over.line(LINE, 8, 0.16, 0.01, HOT, 0.9 * fade, 1, 0.5, 0, 0);
    crackle(P, 0.4, fade * smooth(o.t / 0.2), t.id % 7);
    // the rings close round it as it comes: they show when
    const r = mix(1.7, 0.62, smooth(k)) * smooth(o.t / 0.25) * fade; for (let i = 0; i < 2; i++) { const turn = clock * (i ? -2.4 : 3.1) * (1 - 0.6 * smooth(k, 0.8, 1)), tip = (i ? 0.95 : -0.75) * (1 - 0.75 * smooth(k, 0.6, 1)); QA.setFromAxisAngle(Z, turn).multiply(QB.setFromAxisAngle(X, tip)).multiply(QC.setFromAxisAngle(Y, tip * 0.6)); const j = hoops.put(P, QA, r * (i ? 1.22 : 1)); hoops.light(j, 0, 0.1, 1); }
    if (g > 0 && Math.random() < g * 28) bits.one(P, rnd(-2, 2), rnd(-1, 3), 3, GOLD, 0.055, 0.4);
  };

  // ───────────────────────── a globe with lightning in it
  /** Light blue ring round what the sword reaches now. */
  const now = (p: P3, size: number, since: number, pull = 0.75) => { const come = 1 - Math.exp(-since * 9); over.spot(Ink.now, p, size * (1 + 0.45 * Math.exp(-since * 13)) * (1 + 0.03 * Math.sin(clock * 15)) / 0.74, LIGHT, 0.95, come, clock * 0.7, 0.9, 0, pull); };
  const globe = (t: Thing, o: Own, dt: number) => {
    if (o.done) return; if (t.state === 'cut' && o.wait < 0 && (o.mute += dt) > 0.4) sever(o, t.degrees, 1);
    if (o.wait >= 0) { o.wait -= dt; if (o.wait <= 0) { shatter(o); return; } } else if (t.state === 'passed' || t.state === 'hit') { offend(o); return; }
    const near = t.state === 'near' ? 1 : 0, cut = o.wait >= 0 ? 1 : 0, size = smooth(o.t / 0.3) * (1 + near * 0.03 * Math.sin(clock * 42) + cut * 0.09); if (size < 0.02) return; P.set(t.x, t.y + Math.sin(clock * 2.3 + o.spin) * 0.06, t.z);
    QA.setFromAxisAngle(Y, o.spin + clock * 0.6).premultiply(QB.setFromAxisAngle(Z, 0.2 * Math.sin(clock * 1.7 + o.spin))).premultiply(QB.setFromAxisAngle(X, 0.12 * Math.sin(clock * 1.3 + o.spin * 2)));
    const z = Math.floor(clock * 13 + o.spin * 10), live = 0.82 + 0.18 * hash(z, 7) + near * 0.25; ground(P.x, P.y, P.z, 0.62, VIOLET, 0.2 * live); over.spot(Ink.glow, P, GLOBE * (3 + near * 0.4), cut ? SKY : VIOLET, 0.26 * live * size);
    const i = cages.put(P, QA, size); cages.light(i, 0.55 * live + near * 0.25 + cut * 0.4, cut * 0.2, 0, cut); orbs.put(Orb.globe, P, GLOBE * size, Math.min(1, live), near + cut, o.spin); if (near) now(P, GLOBE * 1.62, t.since);
  };
  /** The sword has met it, or the lightning that jumps over from the one before. */
  const sever = (o: Own, degrees: number, nth: number) => {
    const t = o.thing; o.nth = nth; o.wait = WAIT; o.degrees = nth > 1 ? degrees + 34 * hash(o.id, 3) : degrees; P.set(t.x, t.y, t.z);
    if (nth > 1 && last.group === t.group) { const a = arcs.take(); a.a.copy(last.p); a.b.copy(P); a.age = 0; a.seed = rnd(0, 90); } last.group = t.group; last.p.copy(P); slit(P, o.degrees, nth > 1 ? 1.15 : 1.6, speed * 0.3);
  };
  const shatter = (o: Own) => {
    if (o.done) return; o.done = true; const t = o.thing; if (t.kind !== 'globe') return; P.set(t.x, t.y, t.z); const a = o.degrees * Math.PI / 180, drift = speed * 0.72, first = o.nth <= 1 ? 1 : 0.8; E.set(Math.sin(a), Math.cos(a), 0); if (Math.abs(E.y) > 0.999) E.set(0.04, Math.sign(E.y), 0).normalize();
    QA.setFromAxisAngle(Y, o.spin + clock * 0.6); QC.copy(QA).invert(); const way = Math.abs(E.x) > 0.35 ? Math.sign(E.x) : o.id % 2 ? 1 : -1;
    for (let s = -1; s < 2; s += 2) {
      const h = halves.take(), out = Math.abs(E.x) > 0.35 ? E.x * s : way * s; A.copy(E).multiplyScalar(s); h.p.copy(P).addScaledVector(A, 0.06); h.q.copy(QA); h.n.copy(A).applyQuaternion(QC); h.v.set(A.x * 1.8 + Math.sign(out) * 2.6 + (P.x > 1 ? 0.5 : P.x < -1 ? -0.5 : 0), A.y * 1.9 + 2.5, drift + rnd(-0.5, 0.7)); h.w.set(-A.y * 2.2 + rnd(-1.5, 1.5), rnd(-2.5, 2.5), -Math.sign(out) * rnd(3, 5.5)); h.age = 0; h.glass = true; h.seed = rnd(0, 9);
    }
    chips.burst(P, 9, GLASS, 4.4, 1.8, drift, 0.085, 0.95, 0.9, 0.4); bits.burst(P, 14, BLUE, 6.5, 0.5, drift, 0.065, 0.42); flash(P, LIGHT, 1.05 * first, 0.17, drift); wave(P, LIGHT, 0.45, 1.35, 0.26, false, 0.045, drift); 
  };
  /** Not cut: it bumps into him, hops off to the side in a huff and will not be spoken to. */
  const offend = (o: Own) => {
    if (o.done) return; o.done = true; const t = o.thing, h = huffs.take(), close = Math.abs(t.x - hero.x) < 0.95; h.out = t.x > 0.2 ? 1 : t.x < -0.2 ? -1 : o.id % 2 ? 1 : -1; h.p.set(t.x, t.y, Math.max(t.z, hero.z + (close ? 0.6 : -0.4))); h.v.set(h.out * (close ? 2.8 : 1.6), close ? 4.6 : 3.4, speed * (close ? 1.1 : 0.85) + 0.8); h.w.set(rnd(-2, 2), rnd(-3, 3), -h.out * 5); h.q.setFromAxisAngle(Y, o.spin + clock * 0.6); h.age = 0; h.hops = 0; h.squash = 0; h.dash = close ? -7 : -3; h.seed = o.spin;
    if (close) { flash(h.p, PALE, 0.8, 0.14, speed); bits.burst(h.p, 8, [WHITE, PALE], 4, 1, speed, 0.06, 0.4); }
  };

  // ───────────────────────── the net
  const web = (t: Thing, o: Own) => {
    const n = o.net; if (!n || o.done) return; const x = clamp(hero.x, -1.7, 1.7);
    if (t.state === 'cut' || o.wait >= 0) { o.done = true; const d = t.state === 'cut' && o.wait < 0 ? t.degrees : o.degrees; P.set(x, 1.4, t.z); n.cut(d, x, 1.4, bits, speed); slit(P, d, 3.7, 0); flash(P, LIGHT, 0.9, 0.14); wave(P, LIGHT, 0.6, 2.4, 0.28, false, 0.035); o.struck = true; }
    else if (t.state === 'hit') { o.done = true; n.tear(hero, bits, speed); flash(A.set(hero.x, 1.5, t.z + 0.3), PALE, 0.6, 0.14, speed); }
    else if (t.state === 'near') now(P.set(x, 1.4, t.z), 1.05, t.since, 0.2);
  };
  const pair = (zl: number, zr: number, show: number, current: number, blue: number) => { for (let s = 1; s > -2; s -= 2) { const z = s > 0 ? zl : zr; under.floor(Ink.glow, s * POST, z, 2, 2, NIGHT, 0.6 * show, 0, 0, 1, 0.05); const i = posts.put(A.set(s * POST, 0, z), s > 0 ? NONE : BACK, show); posts.light(i, current, 0, 0, blue); over.spot(Ink.glow, B.set(s * POST, 2.29, z), 0.95, blue > 0.5 ? SKY : VIOLET, 0.6 * current * show); } };
  const netAt = new Map<Net, Own>();

  // ───────────────────────── what goes on by itself
  const remains = (dt: number, g: number) => {
    const eye = over.eye.z;
    for (const s of scars.all) { if (!s.live) continue; s.age += g; if (s.z < eye - 2 || s.age > 1.5) { s.live = false; continue; } under.floor(Ink.scar, s.x, s.z, 2.3 * s.size, 2.5 * s.size, AMBER, clamp((1.5 - s.age) / 0.7) * 0.95, s.seed, clamp(1.1 - s.age * 0.8), 1, 0.07); }
    for (const s of strikes.all) {
      if (!s.live) continue; s.age += dt; const q = s.age / 0.4; if (q >= 1) { s.live = false; continue; } const beat = s.age < 0.1 ? 0 : s.age < 0.2 ? 1 : 2, seed = s.seed + beat * 5, a = beat ? 0.8 * (1 - q) + 0.1 : 1;
      under.floor(Ink.glow, s.x, s.z, 8, 9, AMBER, 0.42 * (1 - q) ** 1.5, 0.25, 0, 0, 0.065); A.set(s.x + hash(s.seed) * 0.6, 9, s.z + 1); B.set(s.x, 0.05, s.z); const L = over.bolt(A, B, 20, 0.035, 0.17 * (1 - 0.75 * q), seed, WHITE, AMBER, a, 1, 1); for (let i = 0; i < 63; i++) LINE[i] = L[i];
      for (let i = 0; i < 4; i++) { const j = 6 + i * 4; C.set(LINE[j * 3], LINE[j * 3 + 1], LINE[j * 3 + 2]); D.set(C.x + hash(seed, j) * 1.9, C.y - 1.4, C.z + hash(seed, j + 1)); over.bolt(C, D, 6, 0.16, 0.06, seed + j, HOT, AMBER, a * 0.8); }
      for (let i = 0; i < 4; i++) { const an = hash(seed, i + 30) * 3.14; D.set(B.x = s.x + Math.cos(an) * 1.5, 0.12, s.z + Math.sin(an) * 1.9); over.bolt(C.set(s.x, 0.12, s.z), D, 6, 0.14, 0.05, seed + i * 3, HOT, AMBER, a * 0.8); }
    }
    for (const c of arcs.all) { if (!c.live) continue; c.age += dt; if (c.age > 0.3) { c.live = false; continue; } const a = c.age < 0.1 ? 1 : 1 - (c.age - 0.1) / 0.2, z = c.seed + Math.floor(clock * 26), go = clamp(c.age / 0.045); over.bolt(c.a, c.b, 9, 0.13, 0.11 * (0.5 + 0.5 * a), z, WHITE, SKY, a, go, 1); over.bolt(c.a, c.b, 8, 0.2, 0.045, z + 7, LIGHT, SKY, a * 0.8, go); }

    for (const h of halves.all) {
      if (!h.live) continue; h.age += g; if (h.p.z < eye - 1 || h.age > 9) { h.live = false; continue; }
      h.v.y -= 12 * g; h.p.addScaledVector(h.v, g); const w = h.w.length(); if (w > 1e-3) h.q.premultiply(QA.setFromAxisAngle(A.copy(h.w).divideScalar(w), w * g)); A.copy(h.n).applyQuaternion(h.q);
      const low = 0.14 + 0.46 * (A.y < 0 ? 1 : Math.sqrt(Math.max(0, 1 - A.y * A.y)));
      if (h.p.y < low) {
        h.p.y = low; if (h.v.y < -1.2) { if (h.glass) pop(h, A); h.v.y *= -0.44; h.v.x *= 0.85; h.v.z *= 0.42; h.w.multiplyScalar(0.7); } else h.v.y = Math.max(0, h.v.y);
        // rolls, then rocks like a bowl until it lies still
        const slow = 1 - Math.exp(-4 * g), drag = Math.exp(-1.7 * g); h.w.x = mix(h.w.x, h.v.z / 0.56, slow) + A.z * 22 * g; h.w.z = mix(h.w.z, -h.v.x / 0.56, slow) - A.x * 22 * g; h.w.y *= drag; h.w.multiplyScalar(Math.exp(-1.1 * g)); h.v.x *= drag; h.v.z *= drag; } if (Math.abs(h.p.x) > 4.4 && h.p.x * h.v.x > 0) h.v.x *= -0.5;
      if (h.glass && h.age > 0.95) pop(h, A); ground(h.p.x, h.p.y, h.p.z, 0.5, SKY, 0.25 * Math.exp(-h.age * 4)); const glow = Math.exp(-h.age * 3.2), i = cages.put(h.p, h.q, 1); cages.sever(i, h.n, Math.exp(-h.age * 1.1)); cages.light(i, 0.7 * glow, 0.35 * Math.exp(-h.age * 16), 0, 1);
      if (h.glass) orbs.put(Orb.half, h.p, GLOBE, 0, 0, h.seed, A, Math.exp(-h.age * 2.4)); if (h.age < 0.4) over.spot(Ink.glow, h.p, 0.9, LIGHT, 0.35 * (1 - h.age / 0.4));
    }
    for (const h of huffs.all) {
      if (!h.live) continue; h.age += g; if (h.p.z < eye - 1 || h.age > 9) { h.live = false; continue; } h.v.y -= 13 * g; h.p.addScaledVector(h.v, g); const w = h.w.length(); if (w > 1e-3) h.q.premultiply(QA.setFromAxisAngle(A.copy(h.w).divideScalar(w), w * g));
      h.dash += (-h.squash * 260 - h.dash * 9) * g; h.squash = clamp(h.squash + h.dash * g, -0.35, 0.35);
      if (h.p.y < 0.72 && h.v.y < 0) { h.p.y = 0.72; h.hops++; h.dash = -Math.min(7, -h.v.y * 1.3); h.v.y = h.hops > 4 ? 0.8 : 4.3 - h.hops * 0.75; h.v.z *= 0.64; h.v.x = Math.abs(h.p.x) > 3.4 ? h.v.x * 0.2 : h.out * 1.7; h.w.set(h.v.z, h.w.y * 0.4, -h.v.x * 1.4).multiplyScalar(h.hops > 3 ? 0.3 : 0.9); for (let s = -1; s < 2; s += 2) bits.puff(A.set(h.p.x + s * 0.3, 0.2, h.p.z), s * 1.6, 0.5, h.v.z * 0.6, DUST, 0.3, 0.45); }
      // steam from under the lid
      if (g > 0 && h.age < 1.6 && Math.floor(h.age * 7) !== Math.floor((h.age - g) * 7)) { A.set(0, 0.7, 0).applyQuaternion(h.q).add(h.p); const s = Math.floor(h.age * 7) % 2 ? 1 : -1; bits.puff(A, s * 1.8, 1.5, h.v.z, STEAM, 0.28, 0.5); }
      ground(h.p.x, h.p.y, h.p.z, 0.62, VIOLET, 0.16); const i = cages.put(h.p, h.q, 1 - h.squash * 0.45, 1 + h.squash); cages.light(i, 0.7); orbs.put(Orb.globe, h.p, GLOBE * (1 - Math.abs(h.squash) * 0.3), 1, 1.2 * Math.exp(-h.age), h.seed); over.spot(Ink.glow, h.p, GLOBE * 2.2, VIOLET, 0.35);
    }
    for (const b of balls.all) { if (!b.live) continue; b.age += g; b.v.y -= 13 * g; b.p.addScaledVector(b.v, g); crackle(P.copy(b.p), 0.3, clamp((1.5 - b.age) * 3), 3); if (g > 0) bits.one(b.p, rnd(-1, 1), rnd(-1, 1), 3, GOLD, 0.075, 0.35); if (b.p.y < 0.2 || b.age > 1.4) { b.live = false; flash(b.p, HOT, 1.4, 0.2); bits.burst(b.p, 18, GOLDEN, 5, 3, 2, 0.07, 0.5); wave(b.p, GOLD, 0.2, 1.4, 0.3); } }
    for (const n of nets) {
      if (!n.live) continue; if (n.z < eye - 3) { n.live = false; netAt.delete(n); continue; } const o = netAt.get(n), show = n.state === 'whole' && o ? smooth(o.t / 0.3) : 1, near = o && !o.done && o.thing.state === 'near' ? 1 : 0, rest = n.state === 'whole' ? 1 : Math.exp(-n.age * 2.2);
      pair(o?.zl ?? n.z, o?.zr ?? n.z, show, rest * (0.62 + 0.12 * Math.sin(clock * 17) + near * 0.25), n.state === 'cut' ? 1 : 0); n.draw(over, bits, clock, near, show, g, hero);
    }
    for (const r of rings.all) { if (!r.live) continue; r.age += dt; const k = r.age / r.life; if (k >= 1) { r.live = false; continue; } r.p.z += r.drift * g; const s = mix(r.from, r.to, 1 - (1 - k) ** 3), a = 1 - k * k; if (r.flat) under.floor(Ink.ring, r.p.x, r.p.z, s * 2, s * 2, r.color, a, r.width * (1 - k * 0.5)); else over.spot(Ink.ring, r.p, s, r.color, a * 0.8, r.width * (1 - k * 0.6), 0, 0.7, 0, 0.6); }
    for (const f of flashes.all) { if (!f.live) continue; f.age += dt; const k = f.age / f.life; if (k >= 1) { f.live = false; continue; } f.p.z += f.drift * g; over.spot(Ink.glow, f.p, f.size * (0.8 + 0.5 * k), f.color, 0.62 * (1 - k) ** 1.4, 0.7, 0, 0, 0, 0.5); if (k < 0.5) over.spot(Ink.glint, f.p, f.size * 1.15, WHITE, 0.6 * (1 - k * 2), 0, 0, 0, 0.3, 0.6); }
    // the line of the cut: there at once, thin at its ends
    for (const s of slits.all) {
      if (!s.live) continue; s.age += dt; const k = s.age / 0.24; if (k >= 1) { s.live = false; continue; } s.p.z += s.drift * g; const go = clamp(s.age / 0.035 + 0.35), wide = 0.23 * (1 - k * k), x = -Math.cos(s.dir) * s.long, y = Math.sin(s.dir) * s.long, a = 1 - k ** 3; A.copy(over.eye).sub(s.p).normalize().multiplyScalar(0.7); B.copy(s.p).add(A);
      for (let i = 0; i < 9; i++) { const u = clamp(i / 4 - 1, -1, -1 + 2 * go) + 0.12 * k * Math.sign(i / 4 - 1); LINE[i * 3] = B.x + x * u; LINE[i * 3 + 1] = B.y + y * u; LINE[i * 3 + 2] = B.z; } over.line(LINE, 5, 0.01, wide, SKY, a, 0, 0.9, 0.2); over.line(LINE, 5, wide, 0.01, SKY, a, 0, 0.9, 0.2, a, 4); over.line(LINE, 5, 0.005, wide * 0.5, WHITE, a, 1, 0.4, 0.6); over.line(LINE, 5, wide * 0.5, 0.005, WHITE, a, 1, 0.4, 0.6, a, 4);
    }
    chips.draw(QA, g); bits.draw(over, g);
  };
  /** The glass of a half gives up: splinters, a short glint; the empty cage goes on alone. */
  const pop = (h: Half, n: P3) => { h.glass = false; B.copy(h.p).addScaledVector(n, 0.25); chips.burst(B, 5, GLASS, 2.6, 1.6, h.v.z * 0.8, 0.07, 0.7, 0.8, 0.3); bits.burst(B, 4, BLUE, 3, 0.6, h.v.z * 0.8, 0.05, 0.3); };

  const begin = (camera: Camera) => { under.begin(camera); over.begin(camera); for (const m of many) m.begin(); orbs.begin(clock); cables.begin(); };
  const end = () => { if (warming) grains(); under.end(); over.end(); for (const m of many) m.end(); orbs.end(); cables.end(); };
  /** Too small to be seen, but drawn. */
  const grains = () => { A.copy(hero); A.y += 1; A.z += 4; for (const m of many) m.put(A, NONE, 1e-3); orbs.put(Orb.globe, A, 1e-3, 1); under.spot(Ink.glow, A, 1e-3, WHITE, 0.01); over.spot(Ink.glow, A, 1e-3, WHITE, 0.01); for (let i = 0; i < cables.count; i++) cables.mid[1].set([A.x + i * 1e-4, A.y, A.z], i * 3); cables.mid[0].set(cables.mid[1]); if (!cables.mesh.visible) cables.put(1e-3, 0, 0); };
  const reset = () => { for (const o of own.values()) spare.push(o); own.clear(); netAt.clear(); for (const p of pools) p.clear(); for (const n of nets) n.live = false; bits.clear(); chips.clear(); last.group = -1; before = NaN; shielded = 9; for (const m of many) { m.begin(); m.end(); } orbs.begin(clock); orbs.end(); cables.begin(); cables.end(); under.mesh.visible = over.mesh.visible = false; };

  return {
    root, reset, get cost() { return { quads: under.count + over.count }; },
    warm(on) { warming = on; cables.begin(); for (const m of many) m.begin(); orbs.begin(clock); if (on) { under.end(); over.end(); grains(); } for (const m of many) m.end(); orbs.end(); cables.end(); under.end(); over.end(); if (!on) under.mesh.visible = over.mesh.visible = false; },
    onEvent(e, v) {
      if (e.type === 'retry') { reset(); return; } if (e.type !== 'cut' && e.type !== 'strike') return; let o = own.get(e.id); if (!o) { const t = v.things.find((x) => x.id === e.id); if (!t || t.kind === 'thief') return; o = start(t, v); if (o.net) netAt.set(o.net, o); }
      if (e.type === 'strike') strike(o); else if (o.wait < 0 && !o.done) { if (e.kind === 'web') { o.degrees = e.degrees; o.wait = 0; } else if (e.kind === 'globe') sever(o, e.degrees, e.nth); }
    },
    update(v, t, dt, camera) {
      dt = clamp(dt, 0, 0.1); const g = Number.isNaN(before) ? 0 : clamp(t - before, 0, 0.1); before = t; clock += dt; camera.updateMatrixWorld(); begin(camera); body.uniforms.uTime.value = clock % 600; const h = v.hero; hero.set(h.x, h.y, h.z); speed = h.speed; shielded = h.shield ? 0 : shielded + dt;
      order.length = 0; for (const x of v.things) { if (x.kind === 'thief') continue; let o = own.get(x.id); if (!o || o.thing.kind !== x.kind) { o = start(x, v); if (o.net) netAt.set(o.net, o); } o.thing = x; o.t += dt; o.seen = clock; let i = order.length; while (i > 0 && order[i - 1].z < x.z) i--; order.splice(i, 0, x); }
      let nth = 0, wind = 0.6;
      for (const x of order) { const o = own.get(x.id)!; switch (x.kind) { case 'bolt': bolt(x, o); break; case 'cable': cable(x, o, g, nth++); break; case 'blade': blade(x, o, g); wind = 1.1; break; case 'spark': spark(x, o, g); break; case 'globe': globe(x, o, dt); break; case 'web': web(x, o); break; } }
      body.uniforms.uWind.value = wind; for (const o of own.values()) if (o.seen !== clock) { if (o.wait >= 0 && !o.done) shatter(o); own.delete(o.id); if (!o.net) spare.push(o); }
      remains(dt, g); end();
    },
  };
};
export default makeRoadThings;
export type { RoadEvent };
