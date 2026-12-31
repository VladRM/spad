/**
 * What is seen ON THE DRAGON when he is struck. Three layers:
 *   wounds-skin.ts  written into his materials: flash, light running over the scales, a cut that glows and cools, cracks and soot that stay, holes in the wings
 *   wounds-bits.ts  chips of plate, fire, fans of sunlight, the glint of the cut
 *   here            which blow does what, where exactly (the place on his skin that the eye sees), and what goes on burning
 * The first instant is white and the hero's ice blue, because all his own colours are red, gold and orange; then it turns to gold and fire.
 * `dt` (fight) moves what flies, `real` (player) moves flashes: when the fight stops for a blow, the flash is still seen.
 */
import { Color, Group, InstancedMesh, Matrix4, Raycaster, Vector3, type Mesh, type Object3D, type Vector4 } from 'three';
import { clamp, damp, ease, HUE, lerp, RAD, rnd, TAU } from '../../../comun/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../../comun/fx/marks.ts';
import { Sparks } from '../../../comun/fx/sparks.ts';
import type { DragonRig, SolarEvent, SolarFx, SolarRigs, SolarView, Spot } from '../../types.ts';
import { Blaze, BLAZE, Chips } from './wounds-bits.ts';
import { BLOWS, Skin } from './wounds-skin.ts';

type Hit = Extract<SolarEvent, { type: 'hit' }>;
/** What a blow is tied to: a piece of him (one instance of it), and the place in its own coordinates. */
interface Tie { on: Object3D | null; n: number; at: Vector3; dir: Vector3; eye: Vector3 }
interface Blow extends Tie { age: number; seen: number; life: number; half: number; wide: number; heat: number; flash: number; run: number; fire: number; seed: number; p: Vector3; d: Vector3; e: Vector3 }
const { face, floor } = LIE, DULL = new Color(0.86, 0.72, 0.58), SOOT = new Color(0.2, 0.15, 0.18), M = new Matrix4(), M2 = new Matrix4(), WING = ['batteryL', 'batteryR'] as const, CLAW = ['clawL', 'clawR'] as const;
const tie = (): Tie => ({ on: null, n: -1, at: new Vector3(), dir: new Vector3(), eye: new Vector3() });
/** Seconds: the collector draws light in, then bursts; pieces go on raining. */
const SUCK = 0.13, RAIN = 1.15;
/** How far in front of the cut its light is drawn: before his plates and spikes, always behind the hero (he stands 2 away). */
const NEAR = 1.4;

export class Wounds implements SolarFx {
  readonly root = new Group();
  private readonly now = { value: 0 }; private readonly real = { value: 0 };
  private readonly skin: Skin; private readonly chips = new Chips(); private readonly blaze = new Blaze(this.now); private readonly sparks = new Sparks(this.now, 640); private readonly marks = new Marks(this.real, 56);
  private readonly blows: Blow[] = Array.from({ length: BLOWS }, () => ({ ...tie(), age: 99, seen: 99, life: 0, half: 1, wide: 0.1, heat: 1, flash: 1, run: 1, fire: 0, seed: 0, p: new Vector3(), d: new Vector3(), e: new Vector3() })); private next = 0;
  private rim = 0; private glowing = 0; private healed = 0; private fresh = true; private bang = 9; private bangAt: 'batteryL' | 'batteryR' | 'core' = 'core'; private rained = 0; private boomed = true; private smoke = 0; private lick = 0; private stream = 0; private knocked = 0;
  private readonly clawHot = [0, 0]; private readonly soot = [0, 0]; private readonly hot = [0, 0]; private light = 0; private readonly lightAt = new Vector3();
  private readonly ray = new Raycaster(); private readonly right = new Vector3(); private readonly up = new Vector3(); private readonly back = new Vector3(); private readonly a = new Vector3(); private readonly b = new Vector3(); private readonly c = new Vector3(); private readonly cut = new Vector3(); private readonly spare = new Vector3();

  constructor(private readonly boss: DragonRig) { this.skin = new Skin(boss.root); this.root.name = 'wounds'; this.root.add(this.chips.mesh, this.blaze.mesh, this.marks.mesh, this.sparks.mesh); }

  reset() {
    this.skin.clear(); this.chips.clear(); this.blaze.clear(); this.sparks.clear(); this.marks.clear(); for (const b of this.blows) { b.age = b.seen = 99; b.life = 0; b.fire = 0; b.on = null; }
    this.rim = this.glowing = this.healed = this.light = this.smoke = this.lick = this.stream = 0; this.bang = 9; this.boomed = true; this.fresh = true; this.clawHot.fill(0); this.soot.fill(0); this.hot.fill(0);
  }
  warm(on: boolean) {
    if (!on) { this.reset(); this.chips.mesh.visible = this.blaze.mesh.visible = this.marks.mesh.visible = this.sparks.mesh.visible = false; return; }
    this.a.set(0, 1, 0); this.chips.one(this.a, 0, 0, 0, 0.2); this.blaze.begin(0, 0); this.blaze.put(BLAZE.ball, 0, 1, 0, 0.5, 0.3, 1, 0, 0, 1); this.blaze.end(); this.marks.mesh.visible = this.sparks.mesh.visible = true;
  }

  update(v: SolarView, events: readonly SolarEvent[], r: SolarRigs, dt: number, real: number) {
    this.now.value += dt; this.real.value += real; this.skin.catchWings(real); r.camera.matrixWorld.extractBasis(this.right, this.up, this.back); this.blaze.begin(dt, real);
    for (const e of events) switch (e.type) {
      case 'hit': this.hit(e, v, r); break;
      case 'break': this.bang = 0; this.boomed = false; this.rained = 0; this.bangAt = e.part; this.draw(this.boss.point(e.part, this.a)); break;
      case 'parry': this.parry(e.side === 'R' ? 1 : 0, r); break;
      default: break;
    }
    this.breaking(dt, r); this.harm(v, dt, real); this.bleed(dt, real, r);
    this.light = damp(this.light, 0, 10, real); if (this.light > 0.03) r.arena.glow(this.lightAt, this.light, 6);
    this.chips.update(dt, this.knock); this.blaze.end(); this.marks.flush(); this.sparks.flush(); this.fresh = false;
  }

  // ───────────────────────── where
  /** The place on his skin that the eye sees behind `aim`; what is cut away before the hero does not count. Falls back to `aim` itself, tied to the nearest piece. */
  private find(aim: Vector3, spare: Vector3, r: SolarRigs, t: Tie, out: Vector3) {
    const eye = r.camera.position, ray = this.ray; t.on = null; t.n = -1;
    for (let i = 0; i < 3 && !t.on; i++) {
      this.b.copy(aim); if (i) this.b.lerp(spare, i * 0.5); this.b.sub(eye); const far = this.b.length(); ray.set(eye, this.b.divideScalar(far)); ray.near = far * 0.8; ray.far = far * 1.4; let best = 1e9;
      for (const m of this.skin.solid) { if (!shown(m)) continue; const many = m as InstancedMesh; if (many.isInstancedMesh) many.boundingSphere = null; for (const x of ray.intersectObject(m, false)) if (x.distance < best) { best = x.distance; t.on = m; t.n = x.instanceId ?? -1; out.copy(x.point); } }
    }
    if (!t.on) { let best = 1e9; out.copy(aim).addScaledVector(this.back, 0.5); for (const m of this.skin.solid) { if (!shown(m)) continue; const many = m as InstancedMesh; for (let i = 0, n = many.isInstancedMesh ? many.count : 1; i < n; i++) { this.b.setFromMatrixPosition(world(m, many.isInstancedMesh ? i : -1)); const d = this.b.distanceToSquared(aim); if (d < best) { best = d; t.on = m; t.n = many.isInstancedMesh ? i : -1; } } } }
  }
  private wound(p: Vector3, dir: Vector3, t: Tie, o: { half: number; wide: number; heat: number; flash: number; run: number; life: number; fire: number }) {
    const b = this.blows[this.next = (this.next + 1) % BLOWS]; b.on = t.on; b.n = t.n; b.age = b.seen = 0; Object.assign(b, o); b.seed = rnd(50); b.p.copy(p); b.d.copy(dir); b.e.copy(this.back);
    if (b.on) { M2.copy(world(b.on, b.n)).invert(); b.at.copy(p).applyMatrix4(M2); b.dir.copy(dir).transformDirection(M2); b.eye.copy(this.back).transformDirection(M2); } return b;
  }
  private readonly tied = tie();

  // ───────────────────────── one blow
  private hit(e: Hit, v: SolarView, r: SolarRigs) {
    const p = this.c, cut = this.cut, epic = e.n === 0, big = e.n === 3 || epic, armour = e.part === 'armour', s = this.sparks, m = this.marks, turn = epic ? -90 * RAD : e.degrees * RAD, pw = clamp(e.power, 0.3, 1.4);
    this.a.set(e.x, e.y, e.z); if (armour) this.b.set(v.boss.x, 2, v.boss.z); else { this.boss.point(e.part as 'core', this.b); this.a.lerp(this.b, 0.55); } this.spare.copy(this.b); this.find(this.a, this.spare, r, this.tied, p); cut.copy(this.right).multiplyScalar(Math.cos(turn)).addScaledVector(this.up, Math.sin(turn)).normalize();
    if (armour) {
      this.wound(p, cut, this.tied, { half: 0.42, wide: 0.022, heat: 0.5, flash: 0.35, run: 0, life: 0.9, fire: 0 });
      for (let i = 0; i < 9; i++) this.fly(p, cut, rnd(2, 5), 0.9, 0.3, DULL, 0.03); s.one(p.x, p.y, p.z, 0, 0.5, 0, 0.35, DULL, 0.22, 0, 1, -0.3); this.blaze.add(BLAZE.glint, p, 0.55, 0.12, { turn, near: NEAR, ice: 0, real: true }); return;
    }
    const deep = e.deep || epic, k = (deep ? 1 : 0.62) * (0.75 + 0.35 * pw), half = epic ? 2.7 : (big ? 1.5 : 1.12) * k;
    this.wound(p, cut, this.tied, { half, wide: (big ? 0.17 : 0.12) * k, heat: 1, flash: deep ? 1 : 0.7, run: deep ? 1 : 0.55, life: epic ? 5 : 3.2 + 0.6 * pw, fire: e.fire ? 1.25 : 0 });
    this.rim = Math.max(this.rim, (deep ? 0.75 : 0.35) * pw + (epic ? 0.4 : 0)); this.light = Math.max(this.light, 0.7 * k + (big ? 0.5 : 0)); this.lightAt.copy(p);
    // The cut itself, a needle of cold light for an instant (the star of the blow is drawn by index.ts); then what comes out of it.
    this.blaze.add(BLAZE.glint, p, half * 1.75, big ? 0.22 : 0.17, { turn, near: NEAR + 0.1, ice: 1, real: true });
    const n = Math.round((big ? 26 : 16) * k); for (let i = 0; i < n; i++) this.fly(p, cut, rnd(4, big ? 13 : 10), 0.45, rnd(0.3, 0.65), i % 4 === 0 ? HUE.white : i % 4 === 1 ? HUE.gold : i % 4 === 2 ? HUE.deep : HUE.cream, rnd(0.035, 0.075));
    for (let i = 0; i < 6; i++) this.fly(p, cut, rnd(6, 11), 0.25, 0.22, HUE.ice, 0.05);
    this.shed(p, cut, Math.round((big ? 9 : 4) * k), big ? 0.34 : 0.24, big ? 6.5 : 5);
    if (big) { m.add(MARK.shock, p.x, p.y, p.z, HUE.cream, 0.32, { lie: face, from: 0.4, to: epic ? 3.4 : 2.4, near: NEAR, par: 0.4 }); this.blaze.add(BLAZE.rays, p, epic ? 3.8 : 2.9, 0.42, { near: NEAR, power: 1.3, ice: 0.5 }); }
    if (epic) for (let i = -2; i <= 2; i++) { this.a.copy(p).addScaledVector(cut, i * 0.85); this.shed(this.a, cut, 2, 0.3, 5); for (let j = 0; j < 5; j++) this.fly(this.a, this.right, rnd(-9, 9), 0.4, 0.5, j % 2 ? HUE.gold : HUE.ice, 0.06); }
    if (e.fire) { this.blaze.add(BLAZE.ball, p, big ? 2.5 : 1.95, 0.46, { near: NEAR, wait: 0.04 }); this.light = 1.5; for (let i = 0; i < 12; i++) s.one(p.x + rnd(-0.4, 0.4), p.y + rnd(-0.3, 0.3), p.z + rnd(-0.4, 0.4), rnd(-2, 2), rnd(1.5, 4.5), rnd(-2, 2), rnd(0.6, 1.2), i % 3 ? HUE.deep : HUE.gold, 0.1, 0, 3, -1, rnd(0.12)); }
  }
  /** A splinter of light: along the cut, a little towards the eye, spread by `wide`. */
  private fly(p: Vector3, way: Vector3, speed: number, wide: number, life: number, c: Color, size: number) { const x = rnd(-wide, wide), y = rnd(-wide, wide), z = rnd(0.05, 0.55), { right: R, up: U, back: B } = this; this.sparks.one(p.x + B.x * 0.15, p.y + B.y * 0.15, p.z + B.z * 0.15, (way.x + R.x * x + U.x * y + B.x * z) * speed, (way.y + R.y * x + U.y * y + B.y * z) * speed + 1, (way.z + R.z * x + U.z * y + B.z * z) * speed, life, c, size, 0.034, 0, 9); }
  /** Chips go sideways and up, past the hero, not into the lens. */
  private shed(p: Vector3, way: Vector3, n: number, size: number, speed: number, glass = false) { const { right: R, back: B } = this; for (let i = 0; i < n; i++) { const x = rnd(-0.75, 0.75), z = rnd(0.05, 0.45), k = speed * rnd(0.55, 1.1); this.b.copy(p).addScaledVector(B, 0.2).addScaledVector(way, rnd(-0.4, 0.4)); this.chips.one(this.b, (way.x * 0.6 + R.x * x + B.x * z) * k, Math.abs(way.y) * 0.35 * k + rnd(2, 5.2), (way.z * 0.6 + R.z * x + B.z * z) * k, size * rnd(0.6, 1.2), rnd(1.1, 1.7), glass); } }
  private readonly knock = (x: number, z: number, k: number) => { if (++this.knocked % 2) return; for (let i = 0; i < 2; i++) this.sparks.one(x, 0.1, z, rnd(-2.5, 2.5), rnd(1, 3) * k + 0.5, rnd(-2.5, 2.5), 0.3, HUE.gold, 0.03, 0.03, 0, 9); };
  /** Rings and star of a parry are drawn by index.ts; here only the claw itself: it glows, is scratched and loses chips. */
  private parry(i: 0 | 1, r: SolarRigs) {
    this.clawHot[i] = 1; const p = this.c; this.boss.point(CLAW[i], this.a); this.find(this.a, this.a, r, this.tied, p); this.cut.copy(this.right).multiplyScalar(i ? -0.75 : 0.75).addScaledVector(this.up, 0.66);
    this.wound(p, this.cut, this.tied, { half: 0.7, wide: 0.08, heat: 1, flash: 1, run: 0.8, life: 1.8, fire: 0 }); this.rim = Math.max(this.rim, 0.4); this.light = 1.1; this.lightAt.copy(p);
    this.shed(p, this.cut, 7, 0.26, 6); for (let k = 0; k < 20; k++) this.fly(p, this.cut, rnd(4, 11), 0.7, 0.45, k % 3 ? HUE.gold : HUE.ice, 0.055);
  }

  // ───────────────────────── the collector bursts
  /** Light runs into it from all sides. */
  private draw(p: Vector3) { this.marks.add(MARK.shock, p.x, p.y, p.z, HUE.white, SUCK, { lie: face, from: 2.6, to: 0.3, near: 0.7, par: 0.5 }); for (let i = 0; i < 26; i++) { const a = rnd(TAU), d = rnd(1.4, 2.8), x = Math.cos(a) * d, y = Math.sin(a) * d, { right: R, up: U } = this, k = -8.5; this.sparks.one(p.x + R.x * x + U.x * y, p.y + U.y * y, p.z + R.z * x + U.z * y, (R.x * x + U.x * y) * k, U.y * y * k, (R.z * x + U.z * y) * k, SUCK * 1.05, i % 3 ? HUE.cream : HUE.ice, 0.05, 0.03, 0, 0); } }
  private breaking(dt: number, r: SolarRigs) {
    if (this.bang > RAIN + 0.2) return; this.bang += dt; const p = this.boss.point(this.bangAt, this.c), t = this.bang, s = this.sparks, m = this.marks; this.lightAt.copy(p); if (t < SUCK) { this.rim = Math.max(this.rim, 0.5 * t / SUCK); return; }
    if (!this.boomed) {
      this.boomed = true; this.rim = 1.1; this.light = 2.2; const B = this.back, q = this.a.copy(p).addScaledVector(B, 0.5);
      this.blaze.add(BLAZE.rays, q, 5.2, 0.6, { near: 1.4, ice: 0.5, power: 1 }); this.blaze.add(BLAZE.ball, q, 2.5, 0.6, { near: 1.2 }); for (let i = 0; i < 4; i++) { this.b.copy(q).addScaledVector(this.right, rnd(-1.3, 1.3)).addScaledVector(this.up, rnd(-0.7, 1.2)); this.blaze.add(BLAZE.ball, this.b, rnd(0.8, 1.3), 0.45, { near: 1.3, wait: 0.07 + i * 0.09 }); }
      m.add(MARK.star, q.x, q.y, q.z, HUE.ice, 0.16, { lie: face, from: 2, to: 3, near: 1.4, par: 11 }); m.add(MARK.shock, q.x, q.y, q.z, HUE.cream, 0.5, { lie: face, from: 0.6, to: 5, near: 1.2, par: 0.4 });
      for (let i = 0; i < 60; i++) { this.cut.copy(this.right).multiplyScalar(rnd(-1, 1)).addScaledVector(this.up, rnd(-0.5, 1)).normalize(); this.fly(q, this.cut, rnd(5, 16), 0.3, rnd(0.4, 0.9), i % 5 === 0 ? HUE.ice : i % 5 < 3 ? HUE.gold : i % 5 === 3 ? HUE.cream : HUE.deep, rnd(0.05, 0.1)); }
      s.flakes(q, 34, 7, HUE.glass, 0.12, 1.3, 8); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; this.cut.copy(this.right).multiplyScalar(Math.cos(a)).addScaledVector(this.up, Math.sin(a)); this.shed(q, this.cut, 3, 0.42, 8, i % 2 === 0); } for (let i = 0; i < 8; i++) s.one(q.x + rnd(-0.8, 0.8), q.y + rnd(-0.5, 0.8), q.z + rnd(-0.8, 0.8), rnd(-1.5, 1.5), rnd(0.8, 2), rnd(-1.5, 1.5), rnd(0.9, 1.5), SOOT, rnd(0.5, 0.85), 0, 1, -0.5, 0.18);
      const i = this.bangAt === 'batteryR' ? 1 : 0; if (this.bangAt !== 'core') { this.soot[i] = 1; this.hot[i] = 1; }
    }
    while (this.rained < t - SUCK && this.rained < RAIN) { this.rained += 0.055; this.b.copy(p).addScaledVector(this.right, rnd(-1.8, 1.8)).addScaledVector(this.up, rnd(0.6, 2.4)).addScaledVector(this.back, rnd(0, 0.8)); this.chips.one(this.b, rnd(-1.5, 1.5), rnd(-1, 2.5), rnd(-1.5, 1.5), rnd(0.12, 0.3), rnd(1, 1.6), Math.random() < 0.5); }
  }

  // ───────────────────────── what stays
  private harm(v: SolarView, dt: number, real: number) {
    const B = v.boss, S = this.skin, t = this.now.value, bursting = this.bang < SUCK, over = B.act === 'defeated' || v.state === 'won', end = B.act === 'final' || over;
    this.rim = damp(this.rim, 0, 9, real); this.glowing = end ? damp(this.glowing, over ? 0.16 + 0.84 * Math.exp(-B.since * 1.3) : 1, over ? 6 : 2.2, real) : damp(this.glowing, 0, 6, real); this.healed = over ? damp(this.healed, 1, 0.95, real) : 0; const ill = 1 - this.healed;
    S.all.set(Math.min(1.1, this.rim), this.glowing, this.healed, t); S.root.setFromMatrixPosition(this.boss.root.matrixWorld); S.side.set(1, 0, 0).transformDirection(this.boss.root.matrixWorld);
    for (let i = 0; i < 2; i++) {
      const left = clamp(B.parts[WING[i]]), broken = left <= 0, waiting = this.bangAt === WING[i] && bursting; if (broken && !waiting) this.soot[i] = this.fresh || !this.boomed ? 1 : damp(this.soot[i], 1, 5, dt); else if (!broken) this.soot[i] = 0;
      this.hot[i] = damp(this.hot[i], 0, 0.9, dt); const k = this.soot[i], q = S.sore[i], h = S.how[i]; this.put(WING[i], q); q.w = waiting ? 2.3 : broken ? lerp(1.6, 2.15, k) : left < 0.999 ? 0.55 + 1.35 * (1 - left) : 0;
      h.set(k * ill, waiting ? 1 : broken ? (0.62 + 0.38 * this.hot[i]) * ill : (0.5 + 0.35 * (1 - left)) * ill, waiting ? 1.6 * this.bang / SUCK : 0, waiting ? 1 : broken ? 0.45 : 0.55 * (1 - left)); if (i) { S.torn.y = k * ill; S.torn.w = this.hot[i]; } else { S.torn.x = k * ill; S.torn.z = this.hot[i]; }
    }
    // The heart: two knocks, a pause; faster when little is left of it.
    { const left = clamp(B.parts.core), bare = v.phase === 2 || left < 0.999, q = S.sore[2], h = S.how[2], w = (t * (1.05 + 0.75 * (1 - left))) % 1, beat = Math.exp(-w * 9) + 0.65 * Math.exp(-((w - 0.24 + 1) % 1) * 9); this.put('core', q); const waiting = this.bangAt === 'core' && bursting; q.w = waiting ? 3 : bare ? 1.35 + 1.1 * (1 - left) + 0.3 * beat : 0; h.set(0, bare ? (0.42 + 0.58 * beat) * ill : 0, waiting ? this.bang / SUCK * 0.8 : bare ? 0.14 * beat * ill : 0, 0.35 + 0.35 * (1 - left) + 0.25 * beat); }
    for (let i = 0; i < 2; i++) { const g = this.clawHot[i] = damp(this.clawHot[i], 0, 3.2, dt), q = S.sore[3 + i]; this.put(CLAW[i], q); q.w = g > 0.03 ? 1.15 : 0; S.how[3 + i].set(0, g, 0.5 * g * g, 0.5); }
    if (dt <= 0) return;
    // Smoke and little flames at a burnt shoulder; light streaming out of him at the end.
    const burnt = this.soot[0] > 0.3 || this.soot[1] > 0.3; if (burnt && ill > 0.4) {
      this.smoke += dt; if (this.smoke > 0.11) { this.smoke = 0; const i = this.soot[1] > 0.3 && (this.soot[0] <= 0.3 || Math.random() < 0.5) ? 1 : 0, p = this.boss.point(WING[i], this.a); this.sparks.one(p.x + rnd(-0.5, 0.5), p.y + rnd(0.2, 0.7), p.z + rnd(-0.5, 0.5), rnd(-0.4, 0.4), rnd(1, 1.7), rnd(-0.4, 0.4), rnd(1, 1.5), SOOT, rnd(0.3, 0.55), 0, 1, -0.35); if (Math.random() < 0.55) this.sparks.one(p.x + rnd(-0.8, 0.8), p.y + rnd(-0.4, 0.6), p.z + rnd(-0.8, 0.8), rnd(-0.6, 0.6), rnd(0.8, 2), rnd(-0.6, 0.6), rnd(0.7, 1.3), HUE.deep, 0.075, 0, 3, -0.6); }
      for (let i = 0; i < 2; i++) if (this.soot[i] > 0.3) { const p = this.boss.point(WING[i], this.a); for (let j = 0; j < 2; j++) { const w = Math.sin(t * (0.9 + 0.23 * j) + i * 2 + j * 2.6) * 0.9 + 0.1 + this.hot[i] * 1.2; if (w > 0.05) this.blaze.put(BLAZE.tongue, p.x + this.right.x * (j - 0.5) * 0.8 + this.back.x * 0.5, p.y + 0.25 + 0.2 * j, p.z + this.right.z * (j - 0.5) * 0.8 + this.back.z * 0.5, (0.34 + 0.32 * clamp(w)) * ill, 0.4, 7 * i + 3.1 * j, 0, 0.5, clamp(0.5 + w * 0.6)); } }
    }
    if (B.act === 'final' || over && B.since < 0.9) { this.stream += dt * 9; while (this.stream > 1) { this.stream--; const m = S.solid[Math.floor(rnd(S.solid.length))]; if (!m || !shown(m)) continue; const many = m as InstancedMesh; this.b.setFromMatrixPosition(world(m, many.isInstancedMesh ? Math.floor(rnd(many.count)) : -1)); if (this.b.y < 0.2) continue; this.blaze.add(BLAZE.rays, this.b, rnd(1.1, 2), 0.5, { near: 1, power: 0.7 }); this.sparks.one(this.b.x, this.b.y, this.b.z, rnd(-2, 2), rnd(1, 4), rnd(-2, 2), 0.9, HUE.cream, 0.13, 0, 3, -1); } }
  }
  /** The cuts: they go with the piece they were made in, and cool down. Fire keeps licking out of them. */
  private bleed(dt: number, real: number, r: SolarRigs) {
    const S = this.skin; let n = 0; this.lick += dt; const spit = this.lick > 0.06; if (spit) this.lick = 0; void r;
    for (const b of this.blows) {
      if (b.age >= b.life) continue; b.age += dt; b.seen += real; if (b.on) { const w = world(b.on, b.n); b.p.copy(b.at).applyMatrix4(w); b.d.copy(b.dir).transformDirection(w); b.e.copy(b.eye).transformDirection(w); }
      const k = clamp(b.age / b.life), cool = b.seen < 0.09 ? 1 : 1 - Math.pow(k, 0.55), open = 0.55 + 0.45 * ease(b.seen / 0.05), run = b.seen / 0.35;
      S.at[n].set(b.p.x, b.p.y, b.p.z, b.heat * cool * this.unhealed); S.cut[n].set(b.d.x, b.d.y, b.d.z, b.half * open); S.eye[n].set(b.e.x, b.e.y, b.e.z, b.flash * (b.seen < 0.05 ? 1 : Math.exp(-(b.seen - 0.05) * 17)));
      S.more[n].set(b.run > 0 && run < 1 ? 0.25 + 2.7 * (1 - (1 - run) ** 1.7) : 0, b.run * (1 - run), b.wide * (1 + 0.35 * Math.exp(-b.seen * 9)), ease((1 - k) / 0.2)); n++;
      if (b.fire > 0) { b.fire -= dt; const f = ease(b.fire / 0.35) * ease((b.age - 0.12) / 0.15); for (let i = 0; i < 3; i++) { const s = (i - 1) * 0.42 * b.half; this.blaze.put(BLAZE.tongue, b.p.x + b.d.x * s + b.e.x * 0.25, b.p.y + b.d.y * s, b.p.z + b.d.z * s + b.e.z * 0.25, (0.72 + 0.2 * Math.sin(b.seed + i * 2.2)) * f, 0.4, b.seed + i * 5.7, 0, 1, 0.6 + 0.6 * f); } this.lightAt.copy(b.p); this.light = Math.max(this.light, 0.45 * f); }
      if (spit && b.age < 0.55 && b.wide > 0.05) { const s = rnd(-0.7, 0.7) * b.half; this.sparks.one(b.p.x + b.d.x * s + b.e.x * 0.2, b.p.y + b.d.y * s, b.p.z + b.d.z * s + b.e.z * 0.2, rnd(-0.8, 0.8), rnd(0.2, 1.4), rnd(-0.8, 0.8), rnd(0.4, 0.7), HUE.deep, 0.045, 0.03, 0, 8); }
    }
    S.live.value = n;
  }
  private put(what: Spot, q: Vector4) { const p = this.boss.point(what, this.a); q.set(p.x, p.y, p.z, q.w); }
  private get unhealed() { return 1 - this.healed; }
}
/** World matrix of a piece, or of one of its instances. */
function world(o: Object3D, n: number) { M.copy(o.matrixWorld); if (n >= 0) { (o as InstancedMesh).getMatrixAt(n, IN); M.multiply(IN); } return M; }
const IN = new Matrix4();
function shown(o: Mesh) { for (let x: Object3D | null = o; x; x = x.parent) if (!x.visible) return false; return true; }
