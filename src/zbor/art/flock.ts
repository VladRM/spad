/**
 * The pups: the baby dragons of the older road (src/pod/art/things-kin.ts, the same shapes and faces), but here they are friends: turquoise or violet, wings that let the light through, never red.
 *   caged     big sad eyes on us, both paws round the bars; the cage (flock-cage.ts) hangs in the air under its crystal, a cool light behind it, dusk behind that: read at sixty units before the evening sky
 *   joining   out of the bursting cage, one loop for joy with a thread of light, into his place
 *   flying    rows along beside the hero, leans as he leans; now and then one turns round and grins at us, or loops
 *   falling   chapter 2, down the tower and up again: flock-fall.ts
 *   lost      head over heels out of the picture, dizzy, a puff and a few stars. Never cruel.
 * The rules say where they are; the picture smooths it, gives the hero room (they are never before him nor over his way) and keeps them out of the walls. One brush for all light, one mesh for each shape, whatever their number.
 */
import { Euler, Group, Quaternion, Vector3, type Color } from 'three';
import { HUE } from '../../comun/fx/glsl.ts';
import { clamp, hash, Ink, LIGHT, mix, NIGHT, smooth, WHITE, type Tone } from '../../drum-nou/art/things-ink.ts';
import type { RoadView } from '../../pod/types.ts';
import { Kit, type Frame } from '../../pod/art/cast/kit.ts';
import { Kin, mood } from '../../pod/art/things-kin.ts';
import { CAGE, MATE } from '../tuning.ts';
import type { Block, Cage, FlightEvent, FlightView, Mate } from '../types.ts';
import { LIFT, type Air, type Part } from '../view/part.ts';
import { BURST, Cages, HIGH } from './flock-cage.ts';
import { circle, pose, saw, squeeze, station, trick, type Trick } from './flock-fall.ts';

const /** the older road has 1.12; here they are little ones that must not hide the way */ SIZE = 0.6, /** in the tower they are farther from him than in the open air */ FALLING = 0.74, INSIDE = 0.56, TRAIL = 22, FEW = ['pup0', 'pup1'] as const, BEAT = [16, 13] as const, AWAY = Math.PI;
/** One who lives: kept from the first picture to the last. rz: how far before the hero. */
interface Body { id: number; seen: number; slot: number; p: Vector3; v: Vector3; age: number; seed: number; roll: number; /** the next prank: when, which, how far */ next: number; prank: 0 | 1 | 2; k: number; line: Float32Array; n: number; glow: number; burst: boolean; /** 1..0 he darts ahead and spits; waits so long before */ dart: number; wait: number }
const P = new Vector3(), A = new Vector3(), B = new Vector3(), EYE = new Vector3(), Q = new Quaternion(), QT = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), XX = new Vector3(1, 0, 0), ZZ = new Vector3(0, 0, 1), MOOD = mood();

/** From crimson and amber to turquoise and mint: the hue is turned, light and dark stay as they were painted. */
function cool(kin: Kin) {
  const turn = (n: 'pup0' | 'wing0', f: (r: number, g: number, b: number) => Tone | null) => { const a = kin.many[n].mesh.geometry.getAttribute('aCol'); for (let i = 0; i < a.count; i++) { const c = f(a.getX(i), a.getY(i), a.getZ(i)); if (c) a.setXYZ(i, c[0], c[1], c[2]); } a.needsUpdate = true; };
  turn('pup0', (r, g, b) => (r > 2.2 * g && r > 1.6 * b ? [r * 0.05 + g * 0.3, r * 0.52, r * 0.6] : null)); turn('wing0', (r, g, b) => (r > 1.5 * b && r > g ? [g * 0.25, r * 0.72, r * 0.68] : null));
}

/** What Kin paints for each piece of the red one (tail, limbs, lids, muzzle): the same turn, on what was written for this picture. */
const LIMBS = ['tail', 'foot', 'arm', 'paw', 'brow', 'lid', 'grin', 'laugh', 'oh'] as const;
function limbs(kin: Kin) { for (const n of LIMBS) { const m = kin.many[n].mesh, a = m.geometry.getAttribute('aTint'); for (let i = 0; i < m.count; i++) { const r = a.getX(i), g = a.getY(i); if (r > 2.2 * g && r > 1.6 * a.getZ(i)) a.setXYZ(i, r * 0.05, r * 0.52, r * 0.6); } } }

export class Flock implements Part {
  readonly root = new Group(); private readonly kit: Kit; private readonly kin: Kin; private readonly cages: Cages; private n = 0; private clock = 0;
  private readonly bodies: Body[] = Array.from({ length: 12 }, () => ({ id: -1, seen: 0, slot: 0, p: new Vector3(), v: new Vector3(), age: 0, seed: 0, roll: 0, next: 0, prank: 0, k: 0, line: new Float32Array(TRAIL * 3), n: 0, glow: 0, burst: false, dart: 0, wait: 0 })); /** 0 he falls .. 1 he rises */ private up = 0; private readonly trick: Trick = { face: 0, flip: 0 };
  /** those for whom there was no room left: they fly home by themselves. id of the cage, seconds */ private readonly guests: { id: number; free: boolean }[] = Array.from({ length: 8 }, () => ({ id: -1, free: false })); private guest = 0; private eyes = 0; /** 0 wide sky .. 1 narrow: they fall in one behind the other, under the mount */ private tight = 0;
  private readonly f: Frame = { v: null as unknown as RoadView, clock: 0, t: 0, g: 0, dt: 0, hero: new Vector3(), speed: 0, camera: null as unknown as Frame['camera'] };
  constructor(model: ConstructorParameters<typeof Kin>[1]) { this.root.name = 'flock'; this.kit = new Kit(this.root); this.kin = new Kin(this.kit, model); cool(this.kin); this.cages = new Cages(this.root, this.kit.coat); for (const m of this.kit.many) m.mesh.castShadow = false; }

  /** Eyes, lids, mouth: MOOD, EYE. `big`: pupils as wide as they go (Kin draws small ones when somebody is afraid; a sad one looks at us with great dark eyes). */
  private face(big = 0) { const i = this.eyes; this.kin.face(this.f, MOOD, EYE); this.eyes += 2; if (big) for (let k = 0; k < 2; k++) this.kin.many.eye.light(i + k, big, 0, 0, k ? 1 : -1); }
  private calm() { MOOD.alarm = MOOD.laugh = MOOD.wow = MOOD.blow = 0; MOOD.dizzy = -1; MOOD.seen = 1; }

  private caged(c: Cage, v: FlightView, a: Air) {
    const t = a.t, seed = c.id * 1.7, far = c.z - v.flyer.z, s = v.time - c.since, who = FEW[c.skin], { kin, kit } = this; P.set(c.x, c.y + LIFT + 0.07 * Math.sin(t * 1.7 + seed), c.z); const come = smooth(far, 96, 78);
    if (c.state !== 'open') {
      const dim = c.state === 'missed' ? smooth(s, 0, 0.5) : 0, near = smooth(far, 10, 40), k = come * (1 - dim), beat = 0.5 + 0.5 * Math.sin(t * 3.2 + seed); if (come <= 0) return; Q.setFromEuler(E.set(0.05 * Math.sin(t * 1.3 + seed), 0.3 * Math.sin(t * 0.7 + seed), 0.07 * Math.sin(t * 1.9 + seed)));
      // dusk, then cool light behind it; both true to size, only stronger from afar
      A.copy(P); A.z += 1.2; A.y += 0.15; kit.under.spot(Ink.glow, A, 2.7, NIGHT, mix(0.55, 0.6, near) * k, 0, 0, 1); kit.under.spot(Ink.glow, A, 2.0 + 0.1 * beat, BLUE, mix(1.1, 1.9, near) * k, 0, 0, 1); kit.under.spot(Ink.glow, A, 1.6, LIGHT, mix(0.4, 1.1, near) * k, 0, 0, 0.7);
      this.cages.shut(P, Q, t, seed, dim); B.set(0, HIGH, 0).applyQuaternion(Q).add(P); kit.over.spot(Ink.glow, B, 0.62, LIGHT, 0.8 * k, 0.6); kit.over.spot(Ink.glint, B, 0.5 + 0.12 * beat, WHITE, mix(0.5, 0.9, near) * k, 0, 0, 0, 0, 0.3);
      this.calm(); MOOD.alarm = 0.62; EYE.copy(a.camera.position); QT.copy(Q); A.set(0, -0.1 + 0.02 * Math.sin(t * 5 + seed), -0.05).applyQuaternion(Q).add(P); Q.setFromEuler(E.set(0.05, 0.16 * Math.sin(t * 1.1 + seed), 0.1 * Math.sin(t * 1.4 + seed))).premultiply(QT);
      kin.begin(who, A, Q, INSIDE, INSIDE, 0, seed); kin.flash = -0.6 * dim; kin.trunk(); this.face(0.5); if (far < 45) { kin.wings(-0.55 + 0.06 * Math.sin(t * 6 + seed), 0.95, 0.72); kin.legs(t, 0.05, 0); for (const q of [-1, 1]) kin.reach(q, 0.5, -0.36 + 0.03 * Math.sin(t * 4 + q), -0.94, 0.5); } return;
    }
    this.cages.burst(P, s, seed, v.flyer.speed * 0.55); const g = this.guests.find((x) => x.id === c.id);
    if (s < CAGE.open) { const e = smooth(s, 0, CAGE.open); this.calm(); MOOD.laugh = 1; EYE.copy(a.camera.position); Q.setFromEuler(E.set(-0.1, 0.5 * Math.sin(s * 14), 0.2 * Math.sin(s * 19))); P.y -= 0.1 * (1 - e); const k = mix(INSIDE, SIZE, e) * (1 + 0.18 * Math.sin(e * Math.PI)); kin.begin(who, P, Q, k, k, 0, seed); kin.flash = 0.8 * (1 - e); this.whole(who, seed, 0.7, 0, true); }
    else if (!g) { const x = this.guests[this.guest = (this.guest + 1) % this.guests.length]; x.id = c.id; x.free = !v.mates.some((m) => m.state === 'joining' && Math.hypot(m.x - c.x, m.y - c.y) < 4 && v.time - m.since < 0.2); }
    if (g?.free && s < 2.2) { const q = s - CAGE.open, w = c.x > v.flyer.x ? 1 : -1; this.calm(); MOOD.laugh = 1; EYE.copy(a.camera.position); P.x += w * 5 * q * q; P.y += 3.2 * q + 2 * q * q; P.z += v.flyer.speed * q; Q.setFromEuler(E.set(-0.2, w * 0.8 * Math.min(1, q * 2), -w * 0.3)); kin.begin(who, P, Q, SIZE, SIZE, 0, seed); this.whole(who, seed, 0.4, 0, true); }
  }
  /** Everything of one who flies, after kin.begin(). `front`: his face is seen; from behind a third of the corners is saved. */
  private whole(who: (typeof FEW)[number], seed: number, kick: number, sway: number, front: boolean) {
    const t = this.f.t, { kin } = this, b = BEAT[who === 'pup0' ? 0 : 1], w = Math.sin(t * mix(b, 30, kick * 0.5) + seed); kin.trunk(); kin.wings(0.32 + 0.55 * w, 0.2 + 0.18 * Math.cos(t * b + seed), 1.12); kin.legs(t, kick, sway);
    if (front) { this.face(); for (const s of [-1, 1]) { const g = Math.sin(t * 13 + s * 1.3 + seed); kin.reach(s, 0.7, -0.1 + 0.34 * g, -0.2, 0.9 + 0.5 * g); } }
    else for (const s of [-1, 1]) kin.reach(s, 0.42, -0.72, -0.3, 0.2);
  }

  private body(m: Mate, v: FlightView) {
    let b: Body | null = null, old = this.bodies[0]; for (const x of this.bodies) { if (x.id === m.id) { b = x; break; } if (x.seen < old.seen) old = x; } if (b) { b.seen = this.n; return b; }
    b = old; b.id = m.id; b.seen = this.n; b.slot = m.slot; b.p.set(m.x, m.y, m.z - v.flyer.z); b.v.set(0, 0, 0); b.age = 0; b.seed = m.id * 1.7; b.roll = 0; b.next = 4 + 5 * Math.abs(hash(m.id, 3)); b.prank = 0; b.k = 0; b.n = 0; b.glow = 0; b.burst = false; b.dart = b.wait = 0; return b;
  }
  /** Where the rules have him, but with air between him and the hero, nearer to the hero's depth (behind him he would be before the lens), and not inside a wall. */
  private place(m: Mate, v: FlightView, o: Vector3) {
    const f = v.flyer, s = m.slot % 2 ? 1 : -1, r = m.slot >> 1; o.set(m.x + s * (1.6 - 0.3 * r), m.y - 0.35 - ZIG[r], (m.z - f.z) * 0.25); if (m.state === 'joining') return o.lerpVectors(A.set(m.x, m.y, m.z - f.z), B.copy(o), smooth(v.time - m.since, MATE.join * 0.35, MATE.join)); if (m.state === 'lost') return o.set(m.x, m.y, m.z - f.z);
    const least = 3.0 + 0.8 * r; o.x = f.x + s * Math.max(least, s * (o.x - f.x)); const z = f.z + o.z; for (const b of v.blocks) if (b.broken === undefined && Math.abs(b.z - z) < b.hz + 2.6) this.clear(b, f.x, f.y, o);
    // in a narrow place: first down, then in, so that nobody crosses the hero
    if (this.tight > 0.01) { const n = m.slot; o.y += (f.y - 1.5 - 0.22 * n - o.y) * smooth(this.tight, 0, 0.55); o.x += (f.x + 0.35 * Math.sin(this.f.t * 2.1 - n * 0.9) - o.x) * smooth(this.tight, 0.35, 1); o.z += (0.5 - 0.7 * n - o.z) * smooth(this.tight, 0.35, 1); } return o;
  }
  /** How much air there is to both sides of the hero, from just behind him to a second ahead. */
  private narrow(v: FlightView) { const f = v.flyer; let l = 20, r = 20; for (const b of v.blocks) { if (b.broken !== undefined || b.kind === 'rubble' || b.kind === 'falling' && b.tip < 0.7 || b.z + b.hz < f.z - 4 || b.z - b.hz > f.z + 26 || Math.abs(f.y - b.y) > b.hy + 0.5) continue; const d = b.x - f.x; if (b.kind === 'arch') { l = Math.min(l, d + b.hx); r = Math.min(r, b.hx - d); } else if (d > b.hx) l = Math.min(l, d - b.hx); else if (-d > b.hx) r = Math.min(r, -d - b.hx); } return l + r < 9.5 || Math.min(l, r) < 2.4 && l + r < 14; }
  private clear(b: Block, hx: number, hy: number, o: Vector3) {
    if (b.kind === 'arch') { o.x = clamp(o.x, b.x - b.hx + 0.7, b.x + b.hx - 0.7); o.y = clamp(o.y, b.y - b.hy + 0.8, b.y + b.hy - 0.7); return; } if (b.kind === 'falling' && b.tip < 0.7) return; const x = b.hx + 0.75, y = b.hy + 0.7; if (Math.abs(o.x - b.x) > x || Math.abs(o.y - b.y) > y) return;
    if (Math.abs(hx - b.x) > b.hx) o.x = b.x + Math.sign(hx - b.x) * x; else o.y = b.y + Math.sign(hy - b.y) * y;
  }
  /** One of them in the tower. i of n: his number among those who are still there. */
  private faller(m: Mate, i: number, n: number, v: FlightView, a: Air, dt: number) {
    const b = this.body(m, v), f = v.flyer, who = FEW[m.skin], { kin, kit } = this, t = a.t, up = this.up, s = m.slot % 2 ? 1 : -1; if (b.seen === this.n && b.age === 0) { station(m, i, n, v, a, up, b.seed, P); b.p.copy(P); b.p.z -= 7; } b.age += dt; this.calm(); EYE.copy(a.camera.position); b.burst = false;
    station(m, i, n, v, a, up, b.seed, P); if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) b.dart = 1; } b.dart = Math.max(0, b.dart - dt / 0.38); const dart = Math.sin(Math.PI * b.dart); P.z += 3 * dart; P.x -= s * 1.2 * dart;
    const w = mix(6.5, 9, up), e = Math.exp(-w * dt); for (const k of [0, 1, 2] as const) { const x = b.p.getComponent(k) - P.getComponent(k), y = (b.v.getComponent(k) + w * x) * dt; b.p.setComponent(k, P.getComponent(k) + (x + y) * e); b.v.setComponent(k, (b.v.getComponent(k) - w * y) * e); }
    A.copy(b.p); squeeze(v, A); P.set(A.x, A.y, f.z + A.z); const busy = Math.max(v.stretch === 'dive' ? 1 : 0, f.rush ?? 0), k = trick(t, b.seed, busy, this.trick); let glee = k.face, loop = 0;
    if (up > 0.5) { if (!b.prank && b.age > b.next) { b.prank = 1; b.k = 0; } if (b.prank) { b.k += dt / 0.8; loop = smooth(b.k); if (b.k >= 1) { b.prank = 0; b.next = b.age + 1.6 + 2.5 * Math.abs(hash(b.seed, b.age)); } } circle(i, n, t, loop, Q); const r = 0.9; P.y += r * (1 - Math.cos(loop * Math.PI * 2)); P.x += r * Math.sin(loop * Math.PI * 2); glee = 1; } else pose(k, s, busy, clamp((P.y - a.camera.position.y) / 4, -1, 1), b.v.x, t, b.seed, Q);
    saw(m, P); MOOD.laugh = glee > 0.5 || dart > 0.3 ? 1 : 0; const size = FALLING * (1 + 0.12 * dart + 0.14 * up); kin.begin(who, P, Q, size * (1 - 0.1 * dart), size, 0, b.seed, clamp(-b.v.x * 0.08, -1, 1), clamp(-b.v.y * 0.08, -1, 1)); kin.flash = 0.3 * dart; kin.trunk(); this.face();
    // laid close in profile, spread and fluttering when he lies on the wind, wide beats on the way up
    const beat = Math.sin(t * BEAT[m.skin] + b.seed), shake = Math.sin(t * 31 + b.seed); if (up > 0.5) kin.wings(0.3 + 0.6 * beat, 0.12 + 0.15 * Math.cos(t * BEAT[m.skin] + b.seed), 1.16); else kin.wings(mix(0.42, 0.62, k.face) + mix(0.05, 0.16, k.face) * shake + 0.5 * dart, mix(0.62 + 0.25 * busy, 0.12, k.face), 1.12); kin.legs(t, 0.25 + 0.5 * glee, clamp(b.v.x * 0.1, -1, 1));
    for (const q of [-1, 1]) { const g = Math.sin(t * 11 + q * 1.3 + b.seed); if (glee > 0.5) kin.reach(q, 0.72, 0.12 + 0.30 * g, -0.2, 0.9 + 0.5 * g); else kin.reach(q, 0.42, -0.6, -0.42, 0.2); }
    if (dart > 0.05) { A.set(0, -0.1, -0.7 * FALLING).applyQuaternion(Q).add(P); kit.over.spot(Ink.glow, A, 0.7 * dart, LIGHT, 0.9 * dart, 0.4); }
    b.glow = up > 0.5 ? Math.min(1, b.glow + dt * 2) : Math.max(0, b.glow - dt * 2); this.trail(b, dt, f.z, up > 0.5 ? 13 : 5, m.slot % 2 === 0);
  }
  /** Chapter 2: scattered by the stone. From where he is, out to the wall and away over our heads. */
  private tumbler(m: Mate, v: FlightView, a: Air, dt: number) {
    const b = this.body(m, v), f = v.flyer, who = FEW[m.skin], s = v.time - m.since, side = m.slot % 2 ? 1 : -1, { kin, kit } = this; b.p.x += side * 5 * dt; b.p.y += (4 - 5 * s) * dt; b.p.z -= 9 * dt; P.set(clamp(b.p.x, -11.4, 11.4), b.p.y, f.z + b.p.z); if (!b.burst) { b.burst = true; this.puff(P, m.skin, f.speed, a); } const k = FALLING * (1 - smooth(s, MATE.lost - 0.25, MATE.lost)); if (k < 0.02) return;
    this.calm(); EYE.copy(a.camera.position); MOOD.dizzy = s; MOOD.alarm = 1; Q.setFromAxisAngle(ZZ, -side * s * 8).multiply(QT.setFromAxisAngle(XX, 0.5 * Math.sin(s * 5))); kin.begin(who, P, Q, k, k, 0, b.seed, -side, -0.4); this.whole(who, b.seed, 1, side, true);
    for (let i = 0; i < 3; i++) { const q = s * 7 + i * 2.1; A.set(P.x + 0.55 * Math.cos(q), P.y + 0.55 * Math.sin(q), P.z - 0.4); kit.over.spot(Ink.glint, A, 0.3, HONEY, 0.9 * (1 - s / MATE.lost), 0, 0, 0, q); }
  }
  private mate(m: Mate, v: FlightView, a: Air, dt: number) {
    const b = this.body(m, v), f = v.flyer, who = FEW[m.skin], { kin, kit } = this, t = a.t, s = v.time - m.since; b.age += dt; this.place(m, v, P); this.calm(); EYE.copy(a.camera.position);
    // a spring that never swings over, the same for long and short pictures
    const w = m.state === 'joining' ? 26 : 13, e = Math.exp(-w * dt); for (const i of [0, 1, 2] as const) { const x = b.p.getComponent(i) - P.getComponent(i), y = (b.v.getComponent(i) + w * x) * dt; b.p.setComponent(i, P.getComponent(i) + (x + y) * e); b.v.setComponent(i, (b.v.getComponent(i) - w * y) * e); }
    if (m.state === 'lost') {
      P.set(b.p.x, b.p.y + LIFT, f.z + b.p.z); if (!b.burst) { b.burst = true; this.puff(P, m.skin, f.speed, a); } const side = m.slot % 2 ? 1 : -1, k = SIZE * (1 - smooth(s, MATE.lost - 0.25, MATE.lost)); MOOD.dizzy = s; MOOD.alarm = 1; Q.setFromAxisAngle(ZZ, -side * s * 9).multiply(QT.setFromAxisAngle(XX, s * 4)); if (k < 0.02) return; kin.begin(who, P, Q, k, k, 0, b.seed, -side, -0.4); this.whole(who, b.seed, 1, side, true);
      for (let i = 0; i < 3; i++) { const q = s * 7 + i * 2.1; A.set(P.x + 0.5 * Math.cos(q), P.y + 0.42 + 0.06 * Math.sin(q * 2), P.z + 0.5 * Math.sin(q)); kit.over.spot(Ink.glint, A, 0.26, HONEY, 0.9 * (1 - s / MATE.lost), 0, 0, 0, q); } return;
    }
    const join = m.state === 'joining', side = m.slot % 2 ? 1 : -1; let loop = 0, yaw = AWAY, tilt = -0.55 - 0.25 * f.dive, glee = 0; b.roll += (clamp(b.v.x * 0.055, -0.6, 0.6) - b.roll) * (1 - Math.exp(-dt * 8));
    if (join) { const k = s / MATE.join; loop = smooth(k, 0.12, 0.9); glee = 1 - smooth(k, 0.75, 1); b.glow = 1; yaw = AWAY * smooth(k, 0, 0.25); }
    else {
      // pranks, one at a time and never while there is something to do on his side
      b.glow = Math.max(0, b.glow - dt * 1.7); if (!b.prank && b.age > b.next) { b.prank = hash(b.seed, Math.floor(b.age)) > 0.1 && f.dive < 0.3 ? 2 : 1; b.k = 0; if (this.tight > 0.2) { b.prank = 0; b.next = b.age + 1; } }
      if (b.prank) { b.k += dt / (b.prank === 1 ? 1.7 : 0.85); if (b.k >= 1) { b.prank = 0; b.next = b.age + 5 + 4 * Math.abs(hash(b.seed, b.age)); } else if (b.prank === 1) { const q = smooth(b.k, 0, 0.2) * smooth(1 - b.k, 0, 0.2); yaw = mix(AWAY, -side * 0.35, q); tilt = mix(tilt, 0.05, q); glee = q; } else loop = smooth(b.k); }
    }
    const turn = loop * Math.PI * 2, r = join ? 0.95 : 0.6; P.set(b.p.x, b.p.y + LIFT + r * (1 - Math.cos(turn)) + 0.05 * Math.sin(t * BEAT[m.skin] + b.seed), f.z + b.p.z + r * Math.sin(turn)); MOOD.laugh = glee > 0.5 ? 1 : 0; const front = Math.cos(yaw) > -0.55 || Math.cos(turn) < 0.3 && loop > 0 && loop < 1;
    Q.setFromEuler(E.set(tilt + turn, yaw, b.roll + 0.08 * Math.sin(t * 2.3 + b.seed))); if (!front) EYE.set(P.x, P.y, P.z + 9); kin.begin(who, P, Q, SIZE, SIZE, 0, b.seed, clamp(-b.v.x * 0.12, -1, 1), clamp(-b.v.y * 0.12, -1, 1)); kin.flash = join ? 0.35 * (1 - smooth(s, 0, 0.5)) : 0; this.whole(who, b.seed, join ? 0.5 : 0, clamp(b.v.x * 0.1, -1, 1), front);
    if (join && s < dt * 1.5) b.n = 0; this.trail(b, dt, f.z);
  }
  /** A thread of light behind one who is glad: kept as seen from the hero, falling back slowly, so that the loop can be read as a loop. */
  private trail(b: Body, dt: number, z: number, back = 5, gold = false) {
    if (b.glow <= 0.01) { b.n = 0; return; } const l = b.line; for (let i = 0; i < b.n; i++) l[i * 3 + 2] -= back * dt; if (dt > 0) { l.copyWithin(3, 0, (TRAIL - 1) * 3); b.n = Math.min(TRAIL, b.n + 1); } l[0] = P.x; l[1] = P.y - 0.2; l[2] = P.z - z; if (b.n < 3) return; for (let i = 0; i < b.n; i++) { LINE[i * 3] = l[i * 3]; LINE[i * 3 + 1] = l[i * 3 + 1]; LINE[i * 3 + 2] = l[i * 3 + 2] + z; }
    this.kit.under.line(LINE, b.n, 0.2, 0.03, gold ? RUST : DEEPBLUE, 0.55 * b.glow, 0, 1, 1, 0); this.kit.under.line(LINE, b.n, 0.11, 0.015, gold ? HONEY : LIGHT, b.glow, 0.55, 0.5, 0.5, 0);
  }
  /** A cloud, a few scales and stars where he was. */
  private puff(p: Vector3, skin: 0 | 1, on: number, a: Air) {
    const c: Color = skin ? VIOLET : MINT, r = Math.random; for (let i = 0; i < 6; i++) a.sparks.one(p.x, p.y, p.z, (r() - 0.5) * 5, (r() - 0.3) * 4, on * 0.9 + (r() - 0.5) * 3, 0.5 + 0.3 * r(), HUE.white, 0.32 + 0.2 * r(), 0, 1, -0.5); for (let i = 0; i < 7; i++) a.sparks.one(p.x, p.y, p.z, (r() - 0.5) * 8, 1 + 4 * r(), on * 1.1 + (r() - 0.5) * 4, 0.7 + 0.5 * r(), c, 0.07 + 0.05 * r(), 0, 2, 5); for (let i = 0; i < 6; i++) a.sparks.one(p.x, p.y, p.z, (r() - 0.5) * 9, 3 * r(), on * 1.1, 0.5 + 0.3 * r(), HUE.ice, 0.1, 0, 3, 2);
  }

  onEvent(e: FlightEvent, v: FlightView) { if (e.type === 'retry') this.reset(); else if (e.type === 'slash' && v.chapter === 2 && (v.gulp || v.aim?.kind === 'dragon')) for (const m of v.mates) for (const b of this.bodies) if (b.id === m.id) b.wait = 0.01 + MATE.shotEvery * m.slot; }
  update(v: FlightView, a: Air, dt: number) {
    this.n++; this.clock += Math.max(dt, 1e-6); const f = this.f; f.clock = this.clock; f.t = a.t; f.g = f.dt = dt; f.camera = a.camera; f.speed = v.flyer.speed; f.hero.copy(a.hero.feet); this.eyes = 0; this.kit.begin(f); this.cages.begin();
    for (const c of v.cages) if (c.state !== 'open' || v.time - c.since < BURST + 1.2) this.caged(c, v, a); const slim = this.narrow(v); this.tight = Math.min(1, Math.max(0, this.tight + (slim ? 2.8 : -1.5) * dt)); if (v.chapter === 2) this.tower(v, a, dt); else for (const m of v.mates) this.mate(m, v, a, dt); this.kit.end(); limbs(this.kin); this.cages.end();
  }
  private tower(v: FlightView, a: Air, dt: number) { this.up = v.stretch === 'rise' ? a.way.turn : 0; let n = 0, i = 0; for (const m of v.mates) if (m.state !== 'lost') n++; for (const m of v.mates) if (m.state === 'lost') this.tumbler(m, v, a, dt); else this.faller(m, i++, n, v, a, dt); }
  reset() { this.up = 0; for (const b of this.bodies) { b.id = -1; b.seen = 0; b.n = 0; } for (const g of this.guests) { g.id = -1; g.free = false; } this.n = 0; this.tight = 0; for (const m of [...this.kit.many, ...this.cages.many]) { m.begin(); m.end(); } this.kit.under.mesh.visible = this.kit.over.mesh.visible = false; }
}
const /** up and down from row to row, so that they stand close without hiding each other */ ZIG = [0, 0.95, 0.35], LINE = new Float32Array(TRAIL * 3), DEEPBLUE: Tone = [0.004, 0.045, 0.3], RUST: Tone = [0.5, 0.12, 0.01], BLUE: Tone = [0.08, 0.55, 1], HONEY: Tone = [1, 0.93, 0.62], MINT = HUE.ice, VIOLET = HUE.dust;
export const makeFlock = async () => new Flock(await new Kit(new Group()).load('pod/cast'));
