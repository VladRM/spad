/**
 * All light of the fight with the guards. Gold comes at you, light blue is yours. What lasts (signs, trails, the mark, the growing sword) is drawn from the view; events add what bursts.
 * Everything is made once: signs (one or two seen), three ribbons, five crescents, beams, the mark, the echo, arrows, and the instanced marks and sparks of src/act.
 */
import { Color, ConeGeometry, Group, Mesh, MeshBasicMaterial, Object3D, Vector3, type PerspectiveCamera } from 'three';
import { clamp, damp, ease, HUE, RAD, rnd, TAU, u } from '../../../comun/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../../comun/fx/marks.ts';
import { Sparks } from '../../../comun/fx/sparks.ts';
import type { GuardRig, GuardsHeroRig } from '../../look.ts';
import { RIPOSTES, SPECIAL } from '../../tuning.ts';
import type { GuardsEvent, GuardsView, GuardView, Kind, Shot } from '../../types.ts';
import { LOOKS } from '../standin.ts';
import { Ribbon } from './ribbon.ts';
import { GUIDE } from '../../../comun/fx/guides.ts';
import { BEAM, Beams, Crescents, Echo, NowMark } from './shapes.ts';
import { GuardSigns, signShapes } from './signs.ts';

export interface FxRigs { hero: GuardsHeroRig; guard(id: number): GuardRig | null; camera: PerspectiveCamera }
/** makeArrow of art/bow.ts: it places itself for a shot. */
export interface ArrowRig { root: Object3D; update(s: Shot, time: number, dt: number): void }
export type MakeArrow = () => ArrowRig;
const c = (hex: string) => { const x = new Color(hex); return x.convertLinearToSRGB(); };
const ARMOUR = { lance: c(LOOKS.lance.armour), hammer: c(LOOKS.hammer.armour), bow: c(LOOKS.bow.armour) } as Record<Kind, Color>, TRIM = { lance: c(LOOKS.lance.light), hammer: c(LOOKS.hammer.light), bow: c(LOOKS.bow.light) } as Record<Kind, Color>, NIGHT = c('#0A1438'), BLUE = c('#1F9EFF'), EMBER = c('#7A2A06'), DUST = c('#B7ADB4');
const { floor, face, stand } = LIE, UP = new Vector3(0, 1, 0);
// places of the live marks and beams
const GLINT = 0, AIM = 2, HALO = 3, RAY = 4, POOL = 5, SHOT = 6, DIZZY = 8, STARS = 16, FLYING = 8, B_AIM = 0, B_SHOT = 2, B_BLADE = 6, B_BIG = 7, B_SLIT = 8, B_BACK = 9;
const P = new Vector3(), Q = new Vector3(), F = new Vector3(), R = new Vector3(), W = new Vector3(), A = new Vector3(), B = new Vector3();
interface Star { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number }

export class Fx {
  readonly root = new Group(); readonly time = u(0);
  /** For the lights and the picture: danger 0..1; how bright the picture is, 1 = usual; strength of the sword's light. */
  gold = 0; light = 1; sword = 1;
  private readonly signs: GuardSigns[]; private readonly marks = new Marks(this.time, 72); private readonly sparks = new Sparks(this.time, 760); private readonly beams = new Beams(this.time); private readonly cuts = new Crescents(6); private readonly now = new NowMark(this.time);
  private readonly blade = new Ribbon(this.time, HUE.ice, BLUE, NIGHT, 0.25); private readonly swish = [0, 1].map(() => new Ribbon(this.time, HUE.gold, HUE.deep, EMBER, 0.22)); private echo: Echo | null = null;
  private arrows: { rig: ArrowRig; id: number }[] = []; private readonly stars: Star[] = Array.from({ length: FLYING }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 9, life: 1, size: 0 }));
  private flash = 0; private dark = 0; private dip = 0; private hits = 0; private raised = 0; private special = 9; private landed = 9; private back = 9; private won = 0; private burst = 0; private motes = 0; private smoke = 0; private sidewards = 1; private speed = 0; private wait = 0;
  private readonly touched = [false, false]; private readonly dropped = [true, true]; private readonly seenAt = [new Vector3(), new Vector3()]; private readonly from = new Vector3(); private readonly to = new Vector3(); private readonly slit = new Vector3(); private readonly tipWas = new Vector3();

  constructor() {
    const [arc, quad] = signShapes(); this.signs = [0, 1].map(() => new GuardSigns(this.time, arc, quad)); this.root.add(...this.signs.map((s) => s.root), this.marks.mesh, this.sparks.mesh, this.beams.mesh, this.cuts.root, this.now.mesh, this.blade.mesh, ...this.swish.map((s) => s.mesh));
    this.setArrows(plainArrow);
  }
  setHero(hero: GuardsHeroRig) { this.echo?.dispose(); this.echo = new Echo(hero.root, this.time); this.root.add(this.echo.root); }
  setArrows(make: MakeArrow) { for (const a of this.arrows) this.root.remove(a.rig.root); this.arrows = [0, 1, 2, 3].map(() => { const rig = make(); rig.root.visible = false; this.root.add(rig.root); return { rig, id: -1 }; }); }
  reset() {
    this.marks.clear(); this.sparks.clear(); this.cuts.clear(); this.now.clear(); this.blade.clear(); this.echo?.clear(); for (const s of this.signs) s.clear(); for (const s of this.swish) s.clear(); for (const s of this.stars) s.age = 9; for (const a of this.arrows) { a.id = -1; a.rig.root.visible = false; }
    this.flash = this.dark = this.dip = this.hits = this.raised = this.won = this.burst = 0; this.wait = 0; this.special = this.landed = this.back = 9; this.light = 1;
  }
  /** Everything visible once, so that every shader exists before the fight. */
  warm(on: boolean) { if (!on) { this.reset(); return; } for (const s of this.signs) s.warm(); this.blade.warm(); for (const s of this.swish) s.warm(); this.echo?.warm(); this.cuts.warm(HUE.ice); this.now.mesh.visible = this.marks.mesh.visible = this.sparks.mesh.visible = this.beams.mesh.visible = true; for (const a of this.arrows) a.rig.root.visible = true; }

  /** dt: seconds of the effects (a little of slow motion is in them, a hit-stop does not stop them). */
  update(v: GuardsView, events: readonly GuardsEvent[], rigs: FxRigs, dt: number) {
    this.time.value += dt; const h = v.hero, { hero, camera } = rigs, t = this.time.value;
    this.flash = damp(this.flash, 0, 11, dt); this.dip = damp(this.dip, 0, 5, dt); this.special += dt; this.landed += dt; this.back += dt;
    for (const e of events) this.react(e, v, rigs);
    // ── danger
    let gold = 0;
    for (let i = 0; i < 2; i++) { const g = v.guards[i] ?? null, s = this.signs[i]; s.update(v, g, dt); gold = Math.max(gold, s.k); if (g) this.guard(i, g, v, rigs, s.k, dt); else this.swish[i].flush(); }
    this.gold = damp(this.gold, gold, 8, dt); this.shots(v, dt);
    // ── the blade
    const slash = h.act === 'slash' || h.act === 'special', land = h.act === 'special' ? SPECIAL.land : h.riposte ? RIPOSTES[h.riposte].land : 0.09, fast = dt > 0 ? this.tipWas.distanceTo(P.copy(hero.tip).sub(hero.root.position)) / dt : 0, speed = this.speed = damp(this.speed, fast, 16, dt); this.tipWas.copy(P);
    const power = slash ? (h.since > land * 0.45 && h.since < land + 0.13 ? 1 : 0) : v.sword?.ok && h.act !== 'raise' ? clamp((speed - 7) / 9) * 0.7 : 0; A.lerpVectors(hero.hilt, hero.tip, 0.22); B.lerpVectors(hero.hilt, hero.tip, slash ? 1.12 : 1.03); this.blade.push(A, B, power); this.blade.flush();
    this.raise(v, hero, dt); this.epic(v, dt);
    // ── now!
    this.wait = Math.max(0, this.wait - dt); const ch = v.state === 'play' && this.wait <= 0 ? v.chance : null; let target: GuardView | null = null; for (const g of v.guards) if (g.id === v.focus) target = g; const rig = target && rigs.guard(target.id);
    if (ch && target && rig) { if (ch.what === 'smash') { rig.point('head', P); P.y += target.kind === 'lance' ? 0.62 : 0.1; } else if (ch.what === 'legs') P.set(target.x + Math.sin(target.yaw) * 0.45, 0.62, target.z + Math.cos(target.yaw) * 0.45); else { rig.point('chest', P); if (target.kind === 'lance') P.y -= 0.12; } this.now.update(true, P, ch.k, ch.what === 'burst', camera, dt, target.kind === 'hammer' ? 1 : 0.72); } else this.now.update(false, P, 0, false, camera, dt);
    this.fly(dt); if (v.state === 'won') this.party(v, dt);
    // ── how bright the world is: it steps back behind the light that matters
    const want = this.special < SPECIAL.land + 0.02 ? 1 : h.act === 'raise' ? 0.85 * clamp(h.since / 0.25) : 0; this.dark = damp(this.dark, want, want > this.dark ? 12 : 4, dt); this.light = (1 - 0.55 * this.dark) * (1 - 0.32 * this.dip) * (1 + 0.36 * Math.min(1.2, this.flash));
    this.sword = 1 + 1.3 * this.raised + (this.special < 0.5 ? 1.2 : 0) + this.flash * 0.7 + (v.charge >= 3 ? 0.8 + 0.5 * Math.sin(t * 9) : 0);
    this.cuts.update(dt); this.echo?.update(dt); this.marks.flush(); this.beams.flush(); this.sparks.flush();
  }

  // ───────────────────────── one guard
  private guard(i: number, g: GuardView, v: GuardsView, rigs: FxRigs, k: number, dt: number) {
    const rig = rigs.guard(g.id); if (!rig) { this.swish[i].flush(); return; } const t = this.time.value, blow = g.blow, left = g.act === 'warn' ? g.left : 0; rig.point('weapon', P); rig.point('grip', Q); const old = this.seenAt[i];
    const swing = !!blow && g.kind !== 'bow' && blow !== 'quake', on = swing && (g.act === 'strike' || g.act === 'warn' && left < 0.14 || g.act === 'after' && g.since < 0.06); A.lerpVectors(Q, P, g.kind === 'lance' ? 0.45 : 0.55); B.lerpVectors(Q, P, 1.05); this.swish[i].push(A, B, on ? clamp((old.distanceTo(P) / Math.max(dt, 1e-3) - 5) / 9) : 0); this.swish[i].flush();
    if (g.act !== 'strike') this.touched[i] = false; else if (!this.touched[i] && g.left <= 0) { this.touched[i] = true; this.touch(g, v, P); }
    if (g.act === 'warn' && (blow === 'thrust' || g.kind === 'bow' || g.left < 0.22)) { const s = (blow === 'heavy' ? 0.95 : blow === 'arrow' ? 0.55 : 0.7) * (0.45 + 0.55 * g.k), snap = clamp(1 - g.left / 0.14); this.marks.live(GLINT + i, MARK.star, P.x, P.y, P.z, snap > 0.4 ? HUE.white : HUE.gold, 0.32 - 0.2 * snap, face, s * (1 + 0.7 * snap), 0.5, t * 1.3, 8); }
    // the arrow: a line to the chest that is full when he lets go, an aim that closes until it arrives
    if (blow === 'arrow' && k > 0) { const h = v.hero; B.set(h.x, clamp(1.1 + h.y, 0.5, 2.6), h.z); if (g.act === 'warn') this.beams.put(B_AIM + i, P, B, HUE.gold, 0.08 + 0.03 * g.k, BEAM.aim, g.k); this.marks.live(AIM, MARK.aim, B.x, B.y, B.z, HUE.gold, k, face, 0.95 * GUIDE.mark.size, 0.7); }
    if (g.act === 'enter') { if (g.k < 0.2) this.dropped[i] = false; if (!this.dropped[i] && old.y - P.y < 0.004 && g.k > 0.3) { this.dropped[i] = true; this.sparks.dust(g.x, g.z, 16, 4.5, DUST, 0.55, 0.7, 0.6); this.marks.add(MARK.shock, g.x, 0.05, g.z, DUST, 0.4, { lie: floor, from: 0.5, to: 2.6 }); } }
    if (g.act === 'open' && (this.smoke += 1) % 9 === 0) { rig.point('head', Q); this.sparks.one(Q.x + rnd(-0.3, 0.3), Q.y, Q.z, rnd(-0.6, 0.6), rnd(0.9, 1.6), rnd(-0.6, 0.6), 0.7, HUE.grey, 0.28, 0, 1, -0.4); }
    old.copy(P); if (g.act === 'beaten') rig.point('chest', old);
  }
  /** The blow is there: what it does to the floor. */
  private touch(g: GuardView, v: GuardsView, at: Vector3) {
    const h = v.hero, s = this.sparks, d = Math.hypot(h.x - g.x, h.z - g.z), fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
    if (g.blow === 'slam') { P.set(g.x + fx * (d - 0.1), 0.06, g.z + fz * (d - 0.1)); this.marks.add(MARK.crack, P.x, 0.04, P.z, HUE.gold, 1.5, { lie: floor, from: 1.5, to: 1.9 }); this.marks.add(MARK.shock, P.x, 0.05, P.z, HUE.cream, 0.38, { lie: floor, from: 0.5, to: 3.1, par: 1.5 }); s.dust(P.x, P.z, 18, 5, DUST, 0.5, 0.75, 0.5); s.burst(P, 26, 8, HUE.gold, 0.055, 0.55, 0.7); s.flakes(P, 12, 5, DUST, 0.09, 0.9, 13); this.flash = Math.max(this.flash, 0.5); }
    else if (g.blow === 'low') { P.set(g.x + fx * d, 0.08, g.z + fz * d); const w = -g.from; for (let i = 0; i < 16; i++) { const k = rnd(-0.6, 0.6), a = g.yaw - k * w; s.one(g.x + Math.sin(a) * d, 0.08, g.z + Math.cos(a) * d, fz * w * rnd(3, 7), rnd(0.5, 3), -fx * w * rnd(3, 7), rnd(0.2, 0.45), HUE.gold, 0.045, 0.03, 0, 9); } }
    else if (g.blow === 'thrust') { this.marks.add(MARK.star, at.x, at.y, at.z, HUE.gold, 0.16, { lie: face, from: 0.7, near: 0.4, par: 9 }); }
  }

  // ───────────────────────── arrows
  private shots(v: GuardsView, dt: number) {
    for (const a of this.arrows) if (a.id >= 0) { let on = false; for (const s of v.shots) if (s.id === a.id) on = true; if (!on) { a.id = -1; a.rig.root.visible = false; } }
    let n = 0;
    for (const s of v.shots) {
      let a = null as (typeof this.arrows)[0] | null; for (const x of this.arrows) if (x.id === s.id) a = x; if (!a) for (const x of this.arrows) if (x.id < 0) { a = x; a.id = s.id; a.rig.root.visible = true; break; } if (!a || n > 3) continue;
      a.rig.update(s, v.time, dt); /* the picture of the arrow starts at the bow, so its light follows the picture */ const q = a.rig.root.position, col = s.mine ? HUE.ice : HUE.gold; W.set(0, 0, 1).applyQuaternion(a.rig.root.quaternion); const x = W.x, z = W.z, long = s.heavy ? 2.6 : s.mine ? clamp(Math.hypot(q.x - v.hero.x, q.z - v.hero.z) - 0.8, 0.1, 1.9) : 1.9; A.copy(q).addScaledVector(W, -long); B.copy(q).addScaledVector(W, 0.25); this.beams.put(B_SHOT + n, A, B, col, s.heavy ? 0.42 : 0.22, BEAM.trail);
      if (n < 2) this.marks.live(SHOT + n, MARK.glow, q.x, 0.05, q.z, col, 0.35, floor, s.heavy ? 1.3 : 0.8); n++;
      this.motes += dt * (s.heavy ? 90 : 55); while (this.motes > 1) { this.motes--; this.sparks.one(q.x - x * rnd(0, 0.6), q.y, q.z - z * rnd(0, 0.6), rnd(-1.2, 1.2) + x * 3, rnd(-0.8, 1.4), rnd(-1.2, 1.2) + z * 3, rnd(0.2, 0.45), col, s.heavy ? 0.06 : 0.04, 0.03, 0, 4); }
    }
  }

  // ───────────────────────── the special
  /** He holds the sword up: it grows, light gathers from the floor. */
  private raise(v: GuardsView, hero: GuardsHeroRig, dt: number) {
    const h = v.hero, up = h.act === 'raise' && v.charge >= 3 ? ease(h.since / 0.32) : h.act === 'special' && h.since < 0.1 ? 1 : 0; this.raised = damp(this.raised, up, up ? 14 : 18, dt); const k = this.raised, t = this.time.value;
    if (v.charge >= 3 && v.state === 'play' && h.act !== 'special') this.marks.live(HALO, MARK.glow, hero.tip.x, hero.tip.y, hero.tip.z, HUE.ice, 0.42 + 0.1 * Math.sin(t * 9), face, 0.5 + 0.25 * k, 0.2); if (k < 0.03) return;
    W.subVectors(hero.tip, hero.hilt).normalize(); B.copy(hero.tip).addScaledVector(W, 1.5 * k * (1 + 0.03 * Math.sin(t * 40))); A.copy(hero.hilt).addScaledVector(W, 0.12); this.beams.put(B_BLADE, A, B, HUE.ice, 0.34 * k, BEAM.blade, Math.min(1, k * 1.3));
    this.marks.live(RAY, MARK.ray, h.x, 2.6, h.z, HUE.ice, 0.45, stand, 2.6 * k); this.marks.live(POOL, MARK.glow, h.x, 0.05, h.z, HUE.ice, 0.25, floor, 1.7 * k);
    this.motes += dt * 60 * k; while (this.motes > 1) { this.motes--; const a = rnd(TAU), r = rnd(0.6, 1.5); this.sparks.one(h.x + Math.sin(a) * r, 0.1, h.z + Math.cos(a) * r, -Math.sin(a) * r * 1.3 + Math.cos(a) * 1.2, rnd(2, 4.5), -Math.cos(a) * r * 1.3 - Math.sin(a) * 1.2, rnd(0.4, 0.75), HUE.ice, rnd(0.05, 0.09), 0, 3, -2); }
  }
  /** The enormous blade comes down and splits the picture. */
  private epic(v: GuardsView, dt: number) {
    const s = this.special, h = v.hero; void dt; if (s < 0.8) {
      const fall = clamp((s - 0.07) / (SPECIAL.land - 0.07)), a = -0.28 + 1.62 * fall * fall, long = 7.6, off = clamp(1 - (s - SPECIAL.land - 0.16) / 0.3); F.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)); R.set(-F.z, 0, F.x); A.set(h.x, 1.0 - 0.5 * fall, h.z).addScaledVector(F, 0.9); const lean = 0.34 * (1 - fall);
      B.copy(A).addScaledVector(F, Math.sin(a) * long).addScaledVector(UP, Math.cos(a) * long * Math.cos(lean)).addScaledVector(R, Math.sin(lean) * long * Math.cos(a)); if (off > 0) this.beams.put(B_BIG, A, B, HUE.ice, 0.95 * clamp(s / 0.07) * (0.25 + 0.75 * off), BEAM.blade, Math.min(1, off * 1.5));
    }
    const l = this.landed; if (l < 0.5) { const k = 1 - l / 0.5; A.copy(this.slit); A.y = -1.2; B.copy(this.slit); B.y = 13; this.beams.put(B_SLIT, A, B, HUE.ice, 1.5 * k * k + 0.12, BEAM.slit, Math.min(1, k * 1.6)); }
    if (this.back < 0.16) { const k = this.back / 0.16; B.lerpVectors(this.from, this.to, Math.min(1, k * 1.15)); A.lerpVectors(this.from, this.to, Math.max(0, k * 1.15 - 0.55)); this.beams.put(B_BACK, A, B, HUE.ice, 0.42, BEAM.trail); }
  }

  // ───────────────────────── stars of a comic
  private star(p: Vector3, n: number, speed: number, size = 0.3) { for (let i = 0; i < n; i++) { const s = this.stars[(this.burst = (this.burst + 1) % FLYING)], a = (i + rnd()) / n * TAU; s.x = p.x; s.y = p.y; s.z = p.z; s.vx = Math.sin(a) * speed * rnd(0.6, 1.1); s.vz = Math.cos(a) * speed * rnd(0.6, 1.1); s.vy = rnd(3.2, 6); s.age = 0; s.life = rnd(0.8, 1.2); s.size = size * rnd(0.75, 1.2); } }
  private fly(dt: number) { for (let i = 0; i < FLYING; i++) { const s = this.stars[i]; if (s.age >= s.life) continue; s.age += dt; s.vy -= 12 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < 0.2 && s.vy < 0) s.vy *= -0.6; const k = s.age / s.life; this.marks.live(STARS + i, MARK.stun, s.x, s.y, s.z, HUE.gold, 0.5, face, s.size * Math.min(1, k * 10) * Math.min(1, (1 - k) * 4), 0.3, s.age * 6 * (i % 2 ? 1 : -1)); } }
  private party(v: GuardsView, dt: number) {
    this.won -= dt; if (this.won > 0) return; this.won = 0.32; const h = v.hero, a = rnd(TAU), r = rnd(1.6, 3.4); P.set(h.x + Math.sin(a) * r, rnd(2.4, 4), h.z + Math.cos(a) * r); const col = [HUE.ice, HUE.white, HUE.gold, HUE.cream][Math.floor(rnd(4))]; this.sparks.flakes(P, 22, 3.4, col, 0.09, 2.4, 3.2); this.sparks.burst(P, 16, 6, col, 0.06, 0.8, 0.2, 0, 0, 4); this.marks.add(MARK.glow, P.x, P.y, P.z, col, 0.4, { lie: face, from: 0.9, to: 1.4 });
  }
  /** Stars round a dizzy head: called by the stage for a guard who does not wear his own. */
  dizzy(i: number, x: number, y: number, z: number) { for (let n = 0; n < 4; n++) { const a = this.time.value * 4 + n / 4 * TAU; this.marks.live(DIZZY + i * 4 + n, MARK.stun, x + Math.sin(a) * 0.62, y + 0.32 + 0.06 * Math.sin(a * 2), z + Math.cos(a) * 0.62, HUE.gold, 0.5, face, 0.17); } }

  // ───────────────────────── what happens
  private react(e: GuardsEvent, v: GuardsView, rigs: FxRigs) {
    const h = v.hero, m = this.marks, s = this.sparks, { hero } = rigs;
    switch (e.type) {
      case 'round': case 'retry': this.hits = 0; this.dropped[0] = this.dropped[1] = false; if (e.type === 'retry') this.reset(); break;
      case 'warn': break;
      case 'strike': { const g = find(v, e.id), rig = rigs.guard(e.id); if (!g || !rig) break; rig.point('weapon', P);
        if (e.blow === 'quake') { m.add(MARK.crack, g.x, 0.04, g.z, HUE.gold, 1.4, { lie: floor, from: 1.6, to: 2.1 }); s.dust(g.x, g.z, 20, 6.5, DUST, 0.55, 0.8, 0.7); Q.set(g.x, 0.1, g.z); s.burst(Q, 28, 8, HUE.gold, 0.055, 0.6, 0.9); s.flakes(Q, 12, 5.5, DUST, 0.1, 0.9, 13); this.flash = Math.max(this.flash, 0.5); }
        if (g.kind === 'bow') { const heavy = e.blow === 'heavy'; m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.18, { lie: face, from: heavy ? 1.2 : 0.7, near: 0.4, par: heavy ? 11 : 8 }); if (heavy) m.add(MARK.shock, P.x, P.y, P.z, HUE.gold, 0.3, { lie: face, from: 0.3, to: 1.5, near: 0.3 }); } break; }
      case 'dash': this.echo?.keep(); this.sidewards = e.dir; R.set(-Math.cos(h.yaw), 0, Math.sin(h.yaw)); for (let i = 0; i < 9; i++) s.one(h.x, 0.12, h.z, -R.x * e.dir * rnd(1, 4) + rnd(-0.8, 0.8), rnd(0.4, 1.4), -R.z * e.dir * rnd(1, 4) + rnd(-0.8, 0.8), rnd(0.35, 0.65), DUST, rnd(0.2, 0.4), 0, 1, -0.2); break;
      case 'jump': this.echo?.keep(); s.dust(h.x, h.z, 7, 2.6, DUST, 0.3, 0.45, 0.2); break;
      case 'duck': this.echo?.keep(); s.dust(h.x, h.z, 6, 2, DUST, 0.25, 0.4, 0.3); break;
      case 'land': s.dust(h.x, h.z, 10, 3.2, DUST, 0.36, 0.5, 0.25); m.add(MARK.shock, h.x, 0.05, h.z, HUE.grey, 0.26, { lie: floor, from: 0.3, to: 1.1 }); break;
      case 'shield': if (e.on) { this.echo?.keep(); P.copy(hero.guard); m.add(MARK.shock, P.x, P.y, P.z, HUE.ice, 0.22, { lie: face, from: 0.3, to: 0.95, near: 0.3 }); } break;
      case 'evade': this.evade(e.answer === 'shield', e.perfect, v, hero); break;
      case 'hit': this.hit(e, v, rigs); break;
      case 'clang': { const rig = rigs.guard(e.id); if (!rig) break; rig.point('chest', P); P.lerp(Q.set(h.x, 1.25, h.z), 0.28); m.add(MARK.star, P.x, P.y, P.z, HUE.grey, 0.17, { lie: face, from: 0.5, near: 0.5, par: 7 }); m.add(MARK.shield, P.x, P.y, P.z, HUE.grey, 0.32, { lie: face, from: 0.4, to: 0.8, near: 0.4 }); F.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)); s.burst(P, 14, 6, HUE.white, 0.035, 0.35, 0.4, -F.x * 0.7, -F.z * 0.7); break; }
      case 'open': { this.hits = 0; const rig = rigs.guard(e.id); if (rig) { rig.point('head', P); for (let i = 0; i < 8; i++) s.one(P.x, P.y, P.z, rnd(-2, 2), rnd(0.8, 2.4), rnd(-2, 2), rnd(0.5, 0.9), HUE.grey, 0.4, 0, 1, -0.4); } break; }
      case 'plate': { const g = find(v, e.id), rig = rigs.guard(e.id); if (!g || !rig) break; rig.point('chest', P); s.flakes(P, 14, 6.5, ARMOUR[g.kind], 0.1, 1.1, 14); s.flakes(P, 6, 6, TRIM[g.kind], 0.09, 1.1, 14); s.burst(P, 16, 8, HUE.cream, 0.05, 0.45, 0.4); m.add(MARK.shock, P.x, P.y, P.z, HUE.white, 0.3, { lie: face, from: 0.5, to: 1.9, near: 0.3 }); break; }
      case 'ready': this.ring(h.x, h.y + 1, h.z, 2.2, 0.55); this.burstUp(h.x, h.z, 26); m.add(MARK.ray, h.x, 2.6, h.z, HUE.ice, 0.7, { lie: stand, from: 2.6 }); this.flash = Math.max(this.flash, 0.4); break;
      case 'raise': m.add(MARK.shock, h.x, 0.05, h.z, HUE.ice, 0.4, { lie: floor, from: 0.4, to: 3, par: 1.4 }); this.burstUp(h.x, h.z, 16); break;
      case 'special': this.special = 0; this.hits = 0; break;
      case 'hurt': P.set(h.x, 1.05, h.z); m.add(MARK.star, P.x, P.y, P.z, HUE.deep, 0.22, { lie: face, from: 1.15, near: 0.6, par: 9 }); s.burst(P, 26, 7, HUE.deep, 0.055, 0.5, 0.4); s.dust(h.x, h.z, 9, 3, DUST, 0.4, 0.6, 0.3); this.dip = 1; break;
      case 'beaten': { const g = find(v, e.id), rig = rigs.guard(e.id); if (!g || !rig) break; rig.point('chest', P); m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.26, { lie: face, from: 2.1, near: 0.6, par: 13 }, 0.05); m.add(MARK.shock, g.x, 0.05, g.z, HUE.ice, 0.6, { lie: floor, from: 0.6, to: 5, par: 1.6 }); m.add(MARK.shock, P.x, P.y, P.z, HUE.white, 0.4, { lie: face, from: 0.5, to: 2.4, par: 0.6 }); s.flakes(P, 22, 7.5, ARMOUR[g.kind], 0.14, 1.5, 11); s.flakes(P, 14, 7, TRIM[g.kind], 0.11, 1.5, 11); s.burst(P, 34, 11, HUE.ice, 0.06, 0.8, 0.4); this.star(P, 5, 3.4); this.flash = 1; break; }
      case 'won': this.won = 0; this.ring(h.x, 1.1, h.z, 3, 0.7); this.flash = 0.7; break;
    }
  }
  private ring(x: number, y: number, z: number, size: number, life: number) { this.marks.add(MARK.time, x, y, z, HUE.ice, life, { lie: face, from: size * 0.6, to: size, near: 0.4 }); }
  private burstUp(x: number, z: number, n: number) { for (let i = 0; i < n; i++) { const a = i / n * TAU, r = rnd(0.5, 1); this.sparks.one(x + Math.sin(a) * r, rnd(0.1, 0.6), z + Math.cos(a) * r, Math.sin(a) * 0.8, rnd(2, 5), Math.cos(a) * 0.8, rnd(0.5, 0.9), i % 3 ? HUE.ice : HUE.white, rnd(0.05, 0.1), 0, 3, 1.5); } }
  /** He puts smoke where somebody goes away. */
  poof(x: number, z: number, kind: Kind) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; this.sparks.one(x + Math.sin(a) * 0.4, rnd(0.2, 0.9), z + Math.cos(a) * 0.4, Math.sin(a) * rnd(1, 2.4), rnd(0.5, 2), Math.cos(a) * rnd(1, 2.4), rnd(0.5, 0.9), HUE.grey, rnd(0.4, 0.7), 0, 1, -0.6); } P.set(x, 0.6, z); this.sparks.flakes(P, 8, 4, ARMOUR[kind], 0.1, 0.9, 9); }

  private evade(shield: boolean, perfect: boolean, v: GuardsView, hero: GuardsHeroRig) {
    const h = v.hero, m = this.marks, s = this.sparks, y = 1 + h.y;
    if (shield) {
      // An arrow turns round on it: the shield throws it back in light blue.
      if (v.shots.some((o) => o.mine)) { P.copy(hero.guard); F.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)); m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.16, { lie: face, from: 0.85, near: 0.7, par: 9 }); s.burst(P, 22, 9, HUE.ice, 0.055, 0.5, 0.3, F.x * 0.9, F.z * 0.9); }
      P.copy(hero.guard); m.add(MARK.shield, P.x, P.y, P.z, HUE.ice, 0.55, { lie: face, from: 0.9, to: perfect ? 1.8 : 1.35, near: 0.5 }); m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.16, { lie: face, from: 0.8, near: 0.6, par: 9 }); F.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)); s.burst(P, 22, 7, HUE.gold, 0.045, 0.4, 0.4, F.x * 0.6, F.z * 0.6); s.burst(P, 10, 5, HUE.ice, 0.045, 0.4, 0.3); this.flash = Math.max(this.flash, 0.45); if (perfect) m.add(MARK.time, h.x, 0.05, h.z, HUE.ice, 0.6, { lie: floor, from: 1.2, to: 2.3 }); return;
    }
    if (!perfect) { m.add(MARK.shock, h.x, 0.05, h.z, HUE.ice, 0.3, { lie: floor, from: 0.5, to: 1.4 }); return; }
    this.echo?.show(false, 0.6); m.add(MARK.time, h.x, 0.05, h.z, HUE.ice, 0.6, { lie: floor, from: 1.2, to: 2.3 }); this.dip = 1; P.set(h.x, y, h.z); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; s.one(P.x, P.y, P.z, Math.cos(a) * 4 * Math.cos(h.yaw), Math.sin(a) * 4, -Math.cos(a) * 4 * Math.sin(h.yaw), rnd(0.35, 0.6), i % 2 ? HUE.ice : HUE.white, 0.06, 0, 3, 0); }
  }

  private hit(e: Extract<GuardsEvent, { type: 'hit' }>, v: GuardsView, rigs: FxRigs) {
    const g = find(v, e.id), rig = rigs.guard(e.id); if (!g || !rig) return; const h = v.hero, m = this.marks, s = this.sparks, d = Math.hypot(g.x - h.x, g.z - h.z), arm = ARMOUR[g.kind], deg = h.degrees * RAD;
    F.set(g.x - h.x, 0, g.z - h.z).normalize(); R.set(-F.z, 0, F.x); rig.point(e.by === 'smash' ? 'head' : 'chest', P); if (e.by === 'legs') P.set(g.x, 0.6, g.z); P.addScaledVector(F, -0.4); const side = Math.cos(deg) < 0 ? -1 : 1; this.now.hit(e.power);
    switch (e.by) {
      case 'smash': // from above: the floor answers
        W.copy(UP).multiplyScalar(-1).addScaledVector(R, 0.62 * side).normalize(); Q.set(h.x, 1.5, h.z); this.cuts.add(Q, F, W, d + 0.35, 1.25, 1.3, 0.34, HUE.ice, BLUE, NIGHT, 0.5, 0.2);
        m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.22, { lie: face, from: 1.25, near: 0.7, par: 11 }); m.add(MARK.shock, g.x, 0.05, g.z, HUE.ice, 0.5, { lie: floor, from: 0.6, to: 4.2, par: 1.8 }); m.add(MARK.shock, g.x, 0.05, g.z, HUE.white, 0.4, { lie: floor, from: 0.4, to: 2.7 }, 0.07); m.add(MARK.crack, g.x, 0.04, g.z, HUE.ice, 0.9, { lie: floor, from: 1.5, to: 1.8 });
        s.dust(g.x, g.z, 18, 6, DUST, 0.55, 0.8, 0.6); s.burst(P, 34, 9, HUE.ice, 0.06, 0.55, -0.1); s.burst(P, 10, 7, HUE.white, 0.05, 0.4, 0.4); s.flakes(P, 8, 5, arm, 0.09, 0.8, 13); this.flash = 0.8; break;
      case 'legs': // flat over the floor, everything tumbles up
        W.copy(R).multiplyScalar(-this.sidewards); Q.set(h.x, 0.34, h.z); this.cuts.add(Q, F, W, d + 0.45, 1.05, 1.45, 0.36, HUE.ice, BLUE, NIGHT, 0.7, 0.15);
        m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.2, { lie: face, from: 1.15, near: 0.6, par: 8 }); m.add(MARK.shock, g.x, 0.05, g.z, HUE.ice, 0.32, { lie: floor, from: 0.4, to: 2.2 }); for (let i = 0; i < 26; i++) { const k = rnd(-1, 1); s.one(P.x + R.x * k * 0.7, 0.2, P.z + R.z * k * 0.7, W.x * rnd(2, 7) + F.x * rnd(0, 2), rnd(2.5, 7.5), W.z * rnd(2, 7) + F.z * rnd(0, 2), rnd(0.5, 0.95), i % 3 ? HUE.ice : HUE.white, 0.055, 0.03, 0, 13); } s.flakes(P, 10, 6, arm, 0.1, 1, 13); this.flash = 0.6; break;
      case 'flank': // a wide open cut across him
        W.copy(R).multiplyScalar(side).addScaledVector(UP, 0.28 * Math.sin(deg)).normalize(); Q.set(h.x, P.y - 0.75, h.z); A.copy(F).addScaledVector(UP, 0.42).normalize(); this.cuts.add(Q, A, W, d + 0.35, 1.4, 1.6, 0.4, HUE.ice, BLUE, NIGHT, 0.7, 0.3);
        m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.22, { lie: face, from: 1.35, near: 0.7, par: 9 }); for (let i = 0; i < 34; i++) { const q = rnd(4, 13); s.one(P.x, P.y + rnd(-0.2, 0.2), P.z, W.x * q + F.x * rnd(-1, 3), W.y * q + rnd(-1.6, 2.6), W.z * q + F.z * rnd(-1, 3), rnd(0.3, 0.65), i % 3 ? HUE.ice : HUE.white, 0.055, 0.032, 0, 7); } s.flakes(P, 8, 5, arm, 0.1, 0.9, 13); this.flash = 0.7; break;
      case 'return': // his own strength flies back
        this.from.copy(rigs.hero.guard); this.to.copy(P); if (g.kind !== 'bow') { this.back = 0; m.add(MARK.shield, this.from.x, this.from.y, this.from.z, HUE.ice, 0.5, { lie: face, from: 0.8, to: 1.7, near: 0.5 }); }
        if (e.power < 0.6) { m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.18, { lie: face, from: 0.85, near: 0.7, par: 9 }); m.add(MARK.shock, P.x, P.y, P.z, HUE.ice, 0.32, { lie: face, from: 0.3, to: 1.4, near: 0.4 }); s.burst(P, 16, 7, HUE.ice, 0.05, 0.45, 0.3, F.x * 0.8, F.z * 0.8); this.flash = Math.max(this.flash, 0.3); break; }
        m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.24, { lie: face, from: 1.35, near: 0.7, par: 10 }, 0.04); m.add(MARK.shock, P.x, P.y, P.z, HUE.ice, 0.42, { lie: face, from: 0.4, to: 2.5, near: 0.4, par: 1.6 }, 0.04); m.add(MARK.shock, P.x, P.y, P.z, HUE.gold, 0.34, { lie: face, from: 0.3, to: 1.6, near: 0.4 }, 0.08);
        s.burst(P, 26, 9, HUE.ice, 0.055, 0.55, 0.3, F.x * 0.8, F.z * 0.8); s.burst(P, 16, 8, HUE.gold, 0.05, 0.5, 0.4); this.flash = 0.7; break;
      case 'burst': { // quick cuts that grow; the last one throws him back
        const open = v.chance?.what === 'burst' || e.power > 0.8, last = e.power > 0.8; if (open) this.hits++; const n = Math.min(6, this.hits), size = !open ? 0.62 : last ? 1.6 : 0.72 + 0.1 * n; W.copy(R).multiplyScalar(Math.cos(deg)).addScaledVector(UP, Math.sin(deg)).normalize(); Q.set(h.x, P.y - 0.6, h.z); A.copy(F).addScaledVector(UP, 0.4).normalize(); this.cuts.add(Q, A, W, d + 0.1 + 0.2 * size, 0.55 + 0.4 * size, 0.75 + 0.35 * size, 0.2 + 0.08 * size, HUE.ice, BLUE, NIGHT, 0.35, 0.1);
        P.addScaledVector(R, rnd(-0.2, 0.2)); P.y += rnd(-0.2, 0.2); m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.13 + 0.04 * size, { lie: face, from: 0.8 * size, near: 0.7, par: 7 + n }); s.burst(P, Math.round(9 + 9 * size), 5 + 3 * size, HUE.ice, 0.045, 0.4, 0.2, W.x * 0.6, W.z * 0.6); s.flakes(P, last ? 14 : 3, 5, arm, 0.09, 0.8, 13); this.flash = Math.max(this.flash, last ? 0.9 : 0.12 + 0.05 * n);
        if (last) { m.add(MARK.shock, g.x, 0.05, g.z, HUE.ice, 0.5, { lie: floor, from: 0.5, to: 3.8, par: 1.6 }); m.add(MARK.shock, P.x, P.y, P.z, HUE.white, 0.35, { lie: face, from: 0.4, to: 2.4, near: 0.4 }); s.burst(P, 26, 11, HUE.white, 0.055, 0.6, 0.3, F.x * 0.6, F.z * 0.6); s.dust(g.x, g.z, 14, 5, DUST, 0.5, 0.7, 0.5); } break; }
      case 'special': // the blade is through
        this.landed = 0; this.wait = 0.42; this.slit.set(g.x - F.x * 0.5, 0, g.z - F.z * 0.5); m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.3, { lie: face, from: 2.8, near: 0.9, par: 14 }); m.add(MARK.crack, g.x, 0.04, g.z, HUE.ice, 1.8, { lie: floor, from: 2.8, to: 3.4 }); m.add(MARK.shock, g.x, 0.05, g.z, HUE.ice, 0.75, { lie: floor, from: 0.8, to: 8, par: 1.8 }); m.add(MARK.shock, g.x, 0.05, g.z, HUE.white, 0.55, { lie: floor, from: 0.5, to: 5 }, 0.09);
        for (const k of [1, -1]) { W.copy(UP).multiplyScalar(-1).addScaledVector(R, 0.5 * k).normalize(); Q.set(h.x, 1.4, h.z); this.cuts.add(Q, F, W, d + 1.1, 1.7, 1.35, 0.5, HUE.ice, BLUE, NIGHT, 1.6, 0.4); }
        s.burst(P, 70, 13, HUE.ice, 0.07, 0.9, 0.35); s.burst(P, 26, 9, HUE.white, 0.06, 0.6, 0.6); s.flakes(P, 16, 7.5, arm, 0.12, 1.4, 11); s.dust(g.x, g.z, 24, 8.5, DUST, 0.65, 0.9, 0.7); for (let i = 1; i < 9; i++) { const q = i * 0.9; s.one(h.x + F.x * q, 0.1, h.z + F.z * q, rnd(-1, 1), rnd(4, 9), rnd(-1, 1), 0.7, HUE.ice, 0.09, 0.03, 0, 8); } this.flash = 1.6; break;
      case 'friend': // his own comrade: a comic
        m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.4, { lie: face, from: 2.1, near: 0.8, par: 11 }); m.add(MARK.shock, P.x, P.y, P.z, HUE.cream, 0.45, { lie: face, from: 0.4, to: 1.7, near: 0.8, par: 1.5 }); this.star(P, 8, 3.8, 0.27); s.burst(P, 30, 10, HUE.gold, 0.06, 0.6, 0.4); s.burst(P, 12, 6, HUE.white, 0.05, 0.5, 0.4); s.flakes(P, 12, 6, arm, 0.11, 1.1, 12); s.dust(g.x, g.z, 14, 4.5, DUST, 0.5, 0.7, 0.5); this.hits = 0; this.wait = 0.4; this.flash = 0.9; break;
    }
  }
}
function find(v: GuardsView, id: number) { for (const g of v.guards) if (g.id === id) return g; return null; }
const plainArrow: MakeArrow = () => { const root = new Group(), m = new MeshBasicMaterial({ color: '#FFC02C', toneMapped: false }); root.add(new Mesh(new ConeGeometry(0.13, 0.5, 4).rotateX(Math.PI / 2), m)); return { root, update(s, t) { root.position.set(s.x, s.y, s.z); root.rotation.set(0, s.yaw, t * 11, 'YXZ'); root.scale.setScalar(s.heavy ? 2.2 : 1); m.color.set(s.mine ? '#8FF4FF' : '#FFC02C'); } }; };
