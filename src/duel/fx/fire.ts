/**
 * All fire of the duel behind one door (contract Fire of view/parts.ts):  const fire = new DuelFire(); scene.add(fire.root); await compile with fire.warm(), then fire.reset();
 *   every picture, after hero and dragon have written the Spots:  fire.update(view, spots, camera, view.time, dt of the game, places.glow);  every event:  fire.onEvent(e, view, spots)
 * t and dt are the clock of the GAME: in slow motion the fire runs slowly, in a hit-stop it stands.
 * What burns: the breath (jet.ts), the shield it breaks on (shield.ts), sword, thrown fire and its landing (blade.ts), the wave (wave.ts). All are volumes (march.ts).
 */
import { Group, PointLight, Vector3, type PerspectiveCamera } from 'three';
import { clamp, damp, ease, HUE, lerp, rnd } from '../../comun/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../comun/fx/marks.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import type { AttackView, DuelEvent, DuelView } from '../types.ts';
import type { Fire, Places, Spots } from '../view/parts.ts';
import { Burning, Burst, Crescent } from './blade.ts';
import { Jet, JET } from './jet.ts';
import { Halos, Stream } from './parts.ts';
import { Shield } from './shield.ts';
import { Wave } from './wave.ts';

/** RUN: speed of the front behind the hero; OUT: of the end of the fire once the mouth is shut; DARK: seconds without any light before it breaks out; SHUT: from this share of the burning on the mouth closes; LEAST: seconds it burns at the hero even if the rules are done with it at once (he was hit); THROW: from the blow to the start of the crescent, its way (together LEAP.out). */
const RUN = 24, OUT = 24, DARK = 0.13, SHUT = 0.88, LEAST = 0.72, THROW = { wait: 0.04, fly: 0.16 } as const;
export class DuelFire implements Fire {
  readonly root = new Group();
  /** Two lights that are always there (never switched on or off, so no shader is built anew): his jaw and chest; the hero, or whatever burns nearest to him, or the place where the thrown fire lands. */
  readonly lights = [new PointLight('#FF8A2E', 0, 7, 1.7), new PointLight('#FF9A3A', 0, 9, 1.6)] as const;
  /** For the stage, 0..1: how much fire lights the dragon (rim, emissive) and the hero just now; mouth: how wide the jaws should be open. */
  readonly tint = { dragon: 0, hero: 0, mouth: 0 };
  private readonly time = { value: 0 }; private readonly jet = new Jet(); private readonly shield = new Shield(); private readonly embers = new Stream(this.jet); private readonly halos = new Halos(16); private readonly blade = new Burning(); private readonly crescent = new Crescent(); private readonly burst = new Burst(); private readonly waves = [new Wave(), new Wave()] as const; private readonly sparks = new Sparks(this.time, 420); private readonly marks = new Marks(this.time, 40);
  private id = -1; private front = 0; private tail = -1; private burn = false; private lit0 = 0; private due = 0; private flash = 0; private wisp = 0; private burned = 0; private fly = -1; private blowing = false; private left = 0; private landed = 0; private degrees = 0; private readonly from = new Vector3(); private readonly goal = new Vector3(); private readonly at = new Vector3();
  constructor() { this.root.add(...this.waves.flatMap((w) => [w.wake, w.volume.mesh]), this.jet.volume.mesh, this.embers.mesh, this.shield.mesh, this.halos.mesh, this.burst.volume.mesh, this.crescent.volume.mesh, this.blade.volume.mesh, this.marks.mesh, this.sparks.mesh, ...this.lights); }

  update(v: DuelView, s: Spots, _camera: PerspectiveCamera, t: number, dt: number, glow: Places['glow']) {
    this.time.value = t; this.halos.begin(); this.flash = damp(this.flash, 0, 11, dt); this.landed = damp(this.landed, 0, 5, dt); const [jaw, near] = this.lights, h = v.hero, j = this.jet.u; let jawTo = 0, nearTo = 0;
    const a = find(v, 'breath'), w0 = find(v, 'wave'), held = h.shield || this.burn && a?.answered === 'shield'; let burning = false;      // the fire he has caught spares him to its end, also when he already lets the shield go
     TO.copy(s.hero).setY(Math.max(1.05, s.hero.y + 0.5));
    // ── the breath
    let leak = 0; const len = Math.max(1.5, Math.hypot(TO.x - s.mouth.x, TO.z - s.mouth.z)); if (a) { this.follow(a, len, dt); if (a.stage === 'warn') leak = this.inhale(a, s, t, dt); } else if (this.burn) this.out(dt);
    // ── before the wave he spits down on the floor
    let spit = false; if (!this.burn && w0 && (w0.stage === 'warn' && w0.k > 0.35 || w0.stage === 'come' && w0.since < 0.3)) {
      const warn = w0.stage === 'warn', rest = warn ? w0.since * (1 / Math.max(0.05, w0.k) - 1) : 0; if (warn) leak = this.inhale(w0, s, t, dt) * 0.7; if (!warn || rest < 0.16) { spit = true; TO.set(s.mouth.x, 0.1, Math.max(w0.z + 0.2, s.mouth.z + 1.5)); const k = warn ? 1 - rest / 0.16 : 1; this.jet.set(s.mouth, TO, s.guard, 2.4 * k, warn ? -1 : w0.since * 9 - 0.6, false, 0, t, dt, true); jaw.position.copy(s.mouth).addScaledVector(s.aim, 0.5); jawTo = 16; glow(TO.setY(0.02), k * (warn ? 1 : 1 - w0.since / 0.3), 2.2); } }
    if (!spit) this.jet.set(s.mouth, TO, s.guard, this.burn ? this.front : leak, this.burn ? this.tail : -1, held, h.heat, t, dt, false); this.embers.mesh.visible = this.burn;
    burning = this.burn && this.front >= len - 1.3 && this.tail < len - 1.2; const d = j.dir.value; if (this.burn && this.tail > len + JET.past) this.burn = false;
    if (held || this.shield.mesh.visible) { GUARD.set(s.guard.x, 1.05 + s.hero.y, s.guard.z + JET.pocket); TM.copy(s.mouth).sub(GUARD).normalize(); } this.shield.update(held, GUARD, spit ? 0 : d.x, spit ? 1 : d.y, TM, burning && held, h.lit ? 1 : h.heat, h.lit && !burning, s.hilt, t, dt);
    let warm = 0; if (this.burn) {
      const lit = this.tail < 0.3 ? 1 : clamp(1 - this.tail / 2), flick = 0.9 + 0.07 * Math.sin(t * 47) + 0.05 * Math.sin(t * 71); warm = lit; jaw.position.copy(s.mouth).addScaledVector(s.aim, 0.5); jawTo = (26 + 40 * this.flash) * lit * flick; P.copy(s.mouth).addScaledVector(s.aim, 0.45); this.halos.add(P, 0.8 + 0.6 * this.flash, (0.5 + 0.45 * this.flash) * lit, 0.85);
      const x = clamp(Math.min(this.front, len - (held ? 0.9 : 0)), 0, len), body = clamp(1 - (this.tail - 1) / len); P.set(s.mouth.x + d.x * x, Math.max(0.5, s.mouth.y - j.drop.value * x), s.mouth.z + d.y * x);
      glow(Q.copy(P).setY(0.02), body * flick, 2.6); if (this.front > len * 0.5) glow(Q.set(s.mouth.x + d.x * len * 0.55, 0.02, s.mouth.z + d.y * len * 0.55), 0.6 * body, 2.4); if (burning) for (const e of SIDES) glow(Q.set(j.stone.value.x + d.y * e * 1.7, 0.02, j.stone.value.z - d.x * e * 1.7), 0.7 * flick, 1.8);
      near.position.copy(P).addScaledVector(DIR.set(d.x, 0, d.y), held ? -0.5 : -0.3).setY(P.y + 0.25); nearTo = 20 * body * flick; if (burning && held) this.halos.add(P, 0.8, 0.22, 0.85);
      if (burning && held) { this.due += dt * 70; while (this.due > 1) { this.due--; const e = Math.random() < 0.5 ? -1 : 1; Q.copy(P).addScaledVector(DIR, 0.25); this.sparks.one(Q.x + rnd(-0.3, 0.3), Q.y + rnd(-0.5, 0.4), Q.z, d.y * e * rnd(3, 8), rnd(-1, 4), -d.x * e * rnd(3, 8) + rnd(-1, 3), rnd(0.25, 0.5), Math.random() < 0.2 ? HUE.ice : HUE.gold, 0.035, 0.03, 0, 7); } }
    }
    if (this.wisp > 0) { const was = this.wisp; this.wisp = Math.max(0, this.wisp - dt); if (Math.floor(was / 0.07) !== Math.floor(this.wisp / 0.07)) this.sparks.one(s.mouth.x + s.aim.x * 0.5 + rnd(-0.1, 0.1), s.mouth.y - 0.1, s.mouth.z + 0.6, rnd(-0.2, 0.2), rnd(0.5, 1), 0.9, rnd(0.7, 1), HUE.smoke, 0.34, 0, 1, -0.6); }
    // ── the wave
    let n = 0; for (let i = -1; i < v.loose.length; i++) { const w = i < 0 ? v.dragon.attack : v.loose[i]; if (w?.kind === 'wave' && w.stage !== 'warn' && n < 2) { const run = w.z + 8, over = w.stage === 'over' ? clamp(1 - w.since / 0.45) : 1; this.waves[n++].set(over > 0, 0, w.z, 0.22 + 0.78 * ease(w.stage === 'come' ? w.since / 0.42 : 1), ease(w.stage === 'come' ? w.since / 0.2 : 1) * over, Math.min(3.4, 0.4 + run * 0.7), t); for (let x = -1; x <= 1; x++) glow(Q.set(x * 2.6, 0.02, w.z + 0.35), 0.75 * over, 2.0); if (w.z > -4 && nearTo < 9) { near.position.set(s.hero.x * 0.6, 0.6, w.z); nearTo = 13 * over; } if (over > 0.5) { this.left += dt * 34; while (this.left > 1) { this.left--; const x = rnd(-5, 5); this.sparks.one(x, rnd(0.2, 0.7), w.z - 0.02 * x * x, rnd(-0.5, 0.5), rnd(1, 3.4), rnd(3, 7), rnd(0.3, 0.6), HUE.gold, 0.035, 0.03, 0, 5); } } } } for (; n < 2; n++) this.waves[n].set(false, 0, 0, 0, 0, 0, t);
    // ── the sword burns; the blow throws it
    const act = h.act === 'slash' || h.act === 'counter', blow = act && (h.blow === 'throw' || h.blow === 'core' && v.act === 2); if (blow && !this.blowing) { this.fly = 0; this.degrees = h.degrees; this.from.set(0, 0, 0); } this.blowing = blow; const gone = this.fly >= THROW.wait || blow && this.fly < 0; if (h.lit && !gone) this.lit0 += dt; else this.lit0 = 0; this.blade.update(h.lit && !gone && this.lit0 > 0.1, s.hilt, s.tip, t, dt);
    if (this.blade.power > 0.1) { this.due += dt * 16; while (this.due > 1) { this.due--; const k = rnd(0.25, 1) * Math.min(1, this.blade.run); P.lerpVectors(s.hilt, s.tip, k); this.sparks.one(P.x, P.y, P.z, rnd(-0.5, 0.5), rnd(0.8, 2.2), rnd(-0.3, 0.5), rnd(0.35, 0.7), HUE.gold, 0.028, 0.025, 0, -1.5); } P.lerpVectors(s.hilt, s.tip, 0.6); this.halos.add(P, 0.95, 0.35 * this.blade.power, 0.7); if (nearTo < 8) { near.position.copy(P); nearTo = 8 * this.blade.power; } glow(Q.copy(P).setY(0.02), 0.35 * this.blade.power, 1.5); }
    if (this.fly >= 0) {
      this.fly += dt; const k = clamp((this.fly - THROW.wait) / THROW.fly); this.aim(v, s); if (k > 0 && this.from.lengthSq() === 0) this.from.set(s.hero.x, 1.35 + s.hero.y * 0.6, s.hero.z - 1.1);
      if (k > 0) { P.lerpVectors(this.from, this.goal, k); DIR.copy(this.goal).sub(this.from).normalize(); this.at.copy(P); this.crescent.set(true, P, DIR, this.degrees, lerp(0.85, 1.3, ease(k * 2)), t); near.position.copy(P); nearTo = 30; glow(Q.copy(P).setY(0.02), 0.9, 2.4); this.left += dt * 130; while (this.left > 1) { this.left--; const e = rnd(-1, 1); this.sparks.one(P.x + e * 1.1, P.y + rnd(-0.4, 0.5), P.z + 0.4 + Math.abs(e) * 0.5, rnd(-2, 2) + e * 2, rnd(-1, 2.5), rnd(-2, 3), rnd(0.25, 0.55), HUE.gold, 0.045, 0.035, 0, 4); } } if (k >= 1) this.land();
    } else this.crescent.volume.mesh.visible = false;
    this.burst.update(t, dt); if (this.landed > 0.02) { near.position.copy(this.at).add(Q.set(0, 0.4, 1.6)); nearTo = Math.max(nearTo, 75 * this.landed); glow(Q.copy(this.at).setY(0.02), 1.2 * this.landed, 4); this.halos.add(this.at, 3.2, 0.5 * this.landed, 0.7); }
    jaw.intensity = damp(jaw.intensity, jawTo, 40, dt); near.intensity = damp(near.intensity, nearTo, 34, dt); this.tint.dragon = clamp(warm * 0.6 + this.landed); this.tint.hero = damp(this.tint.hero, burning ? held ? 0.45 : 1 : 0.35 * this.blade.power, 20, dt); this.tint.mouth = damp(this.tint.mouth, a?.stage === 'warn' ? ease((a.k - 0.55) / 0.4) * 0.8 : warm, 18, dt); this.halos.end(); this.sparks.flush(); this.marks.flush();
  }
  /** Front and end of the jet from the clock of the attack. */
  private follow(a: AttackView, len: number, dt: number) {
    if (a.id !== this.id) { this.id = a.id; this.burn = false; this.front = 0; this.tail = -1; this.burned = 0; }
    if (a.stage === 'come') { if (!this.burn) { this.flash = 1; this.burn = true; } this.front = Math.max(this.front, len * (0.12 + 0.88 * a.k)); this.tail = -1; }
    else if (a.stage === 'now') { this.burn = true; this.front = Math.max(this.front, len) + RUN * dt; this.burned += dt; if (a.k > SHUT) this.shut(dt); } else if (a.stage === 'over' && this.burn) this.out(dt);
  }
  private shut(dt: number) { if (this.tail < 0) this.wisp = 0.65; this.tail = Math.max(0, this.tail) + OUT * dt; }
  private out(dt: number) { this.front += RUN * dt; this.burned += dt; if (this.burned > LEAST) this.shut(dt); }
  /** Air is drawn in, light climbs from the chest to the teeth, then half a beat of dark. Gives the length of the tongue that already licks out between his teeth. */
  private inhale(a: AttackView, s: Spots, t: number, dt: number) {
    const rest = a.k > 0.03 ? a.since * (1 / a.k - 1) : 9, dark = clamp((rest - DARK) / 0.05), k = a.k;
    for (let i = 0; i < 5; i++) { const c = i / 4, on = ease((k - 0.08 - 0.42 * c) / 0.2) * dark; P.lerpVectors(s.chest, s.mouth, c); P.y += 0.35 * Math.sin(c * Math.PI); this.halos.add(P, lerp(0.95, 0.62, c) * (0.85 + 0.12 * Math.sin(t * 17 - c * 5)), (0.30 + 0.45 * k) * on, 0.45 + 0.4 * k); }
    if (dark > 0.5 && k > 0.12) { this.due += dt * (26 + 50 * k); while (this.due > 1) { this.due--; const b = rnd(6.28), r = rnd(0.9, 2.1), dx = Math.cos(b) * r, dy = Math.sin(b) * r * 0.8, dz = rnd(0.4, 2); this.sparks.one(s.mouth.x + dx, s.mouth.y + dy, s.mouth.z + dz, -dx * 3.4, -dy * 3.4, -dz * 3.4, 0.4, Math.random() < 0.4 ? HUE.cream : HUE.gold, 0.03, 0.03, 0, 0); } }
    return k > 0.5 ? dark * ease((k - 0.5) / 0.4) * (0.75 + 0.16 * Math.sin(t * 23) + 0.1 * Math.sin(t * 41)) : 0;
  }
  private aim(v: DuelView, s: Spots) { this.goal.copy(v.dragon.chance && s.plate.lengthSq() > 0.01 ? s.plate : s.chest); this.goal.z += 0.5; }
  private land() {
    if (this.fly < 0) return; this.fly = -1; this.crescent.volume.mesh.visible = false; const p = this.at.copy(this.goal), m = this.marks, k = this.sparks; this.landed = 1; this.burst.start(p, 2.1); m.add(MARK.star, p.x, p.y, p.z, HUE.gold, 0.13, { lie: LIE.face, from: 2.2, to: 2.9, near: 2, par: 8 }); m.add(MARK.shock, p.x, p.y, p.z, HUE.cream, 0.3, { lie: LIE.face, from: 0.8, to: 3.2, near: 2, par: 0.45 }); m.add(MARK.shock, p.x, 0.06, p.z + 0.6, HUE.gold, 0.6, { lie: LIE.floor, from: 1, to: 5.5, par: 0.5 });
    k.burst(p, 52, 12, HUE.gold, 0.075, 0.85, 0.35, 0, 0.45); k.burst(p, 20, 8, HUE.deep, 0.09, 1, 0.5, 0, 0.6); for (let i = 0; i < 7; i++) k.one(p.x + rnd(-0.8, 0.8), p.y + rnd(-0.4, 0.6), p.z + 0.2, rnd(-1.6, 1.6), rnd(0.6, 2), rnd(0, 1), rnd(0.8, 1.2), HUE.smoke, rnd(0.6, 0.9), 0, 1, -0.5, 0.16);
  }
  onEvent(e: DuelEvent, v: DuelView, s: Spots) {
    if (e.type === 'counter' && (e.what === 'throw' || e.what === 'core' && v.act === 2)) { this.aim(v, s); if (this.fly < 0 && this.landed < 0.3) this.fly = 0; if (this.fly >= 0) this.land(); }      // the rules say it is there: then it is there
    else if (e.type === 'lit') { for (let i = 0; i < 34; i++) { const a = rnd(6.28), r = Math.sqrt(Math.random()) * 0.95; P.set(s.guard.x + Math.cos(a) * r, 1.05 + Math.sin(a) * r, s.guard.z + 0.3 * r); Q.copy(s.hilt).sub(P).multiplyScalar(3.6); this.sparks.one(P.x, P.y, P.z, Q.x, Q.y, Q.z, 0.36, i % 3 ? HUE.gold : HUE.cream, 0.05, 0.035, 0, 0, rnd(0.12)); } }
    else if (e.type === 'hurt' && e.kind === 'breath') { P.set(s.hero.x, 1.1, s.hero.z - 0.4); this.sparks.burst(P, 26, 7, HUE.gold, 0.05, 0.5, 0.4, 0, 0.5); }
    else if (e.type === 'hurt' && e.kind === 'wave') { P.set(s.hero.x, 0.4, s.hero.z - 0.2); this.sparks.burst(P, 22, 5, HUE.gold, 0.05, 0.5, 0.7); }
    else if (e.type === 'evade' && e.kind === 'wave') { P.set(s.hero.x, 0.4, s.hero.z); this.sparks.burst(P, 8, 4, HUE.gold, 0.035, 0.4, 0.4); }
  }
  reset() {
    this.id = -1; this.burn = this.blowing = false; this.front = this.due = this.left = this.flash = this.wisp = this.landed = this.lit0 = 0; this.tail = this.fly = -1; this.jet.snap(); this.embers.mesh.visible = false; this.shield.reset(); this.blade.reset(); this.burst.reset(); this.crescent.volume.mesh.visible = false; for (const w of this.waves) w.volume.mesh.visible = w.wake.visible = false; this.sparks.clear(); this.marks.clear(); this.halos.begin(); this.halos.end(); for (const l of this.lights) l.intensity = 0; this.tint.dragon = this.tint.hero = this.tint.mouth = 0;
  }
  warm() { for (const c of this.root.children) if (!(c as PointLight).isLight) c.visible = true; }
}
function find(v: DuelView, kind: 'breath' | 'wave') { if (v.dragon.attack?.kind === kind) return v.dragon.attack; for (const a of v.loose) if (a.kind === kind) return a; return null; }
const P = new Vector3(), Q = new Vector3(), TO = new Vector3(), GUARD = new Vector3(), TM = new Vector3(0, 0, -1), DIR = new Vector3(), SIDES = [-1, 1] as const;
