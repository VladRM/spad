/**
 * All light of the road that does not belong to a thing. Gold comes at you, light blue is yours and is freed light. What lasts (signs, trail, ring, growing sword) is drawn from the view; events add what bursts.
 * Everything is made once; most of it are the systems of the guards (src/garzi/view/fx) and of the scorpion (src/act/view/fx). New here: comets, the chance ring, the rush of air.
 * On the run the trail and the crescents go with the hero (`ride`), else they would fly into the lens.
 */
import { Color, ConeGeometry, Group, Mesh, MeshBasicMaterial, Vector3, type Object3D, type PerspectiveCamera, type ShaderMaterial } from 'three';
import { clamp, damp, ease, HUE, RAD, rnd, TAU, u } from '../../../act/view/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../../act/view/fx/marks.ts';
import { Sparks } from '../../../act/view/fx/sparks.ts';
import type { GuardsView, Kind } from '../../../garzi/types.ts';
import { Ribbon } from '../../../garzi/view/fx/ribbon.ts';
import { BEAM, Beams, Crescents, Echo } from '../../../garzi/view/fx/shapes.ts';
import { GuardSigns, signShapes } from '../../../garzi/view/fx/signs.ts';
import type { RecruitRig, RoadHeroRig, RoadTown, ThiefRig } from '../../look.ts';
import { FLY, SPECIAL } from '../../tuning.ts';
import type { Recruit, RoadEvent, RoadView, Thing } from '../../types.ts';
import { Comets, type Landing } from './comets.ts';
import { ChanceRing } from './ring.ts';
import { Rush } from './rush.ts';

export interface FxRigs { hero: RoadHeroRig; town: RoadTown; thief: ThiefRig; recruit(id: number): RecruitRig | null; camera: PerspectiveCamera }
const c = (hex: string) => new Color(hex).convertLinearToSRGB(), { floor, face, stand } = LIE, UP = new Vector3(0, 1, 0);
const ARMOUR = { lance: c('#1F9468'), hammer: c('#9C2F45'), bow: c('#7A55C8') } as Record<Kind, Color>, STEEL = c('#8C93AE'), NIGHT = c('#0A1438'), BLUE = c('#1F9EFF'), EMBER = c('#7A2A06'), DUST = c('#D8CDC6'), PALE = c('#C9B8FF'), RED = c('#E2323A'), JOY = [HUE.ice, HUE.white, c('#FFE3D0'), PALE, HUE.blue];
// places of the live marks and beams
const GLINT = 0, AIM = 1, HALO = 2, RAY = 3, POOL = 4, SHOT = 5, RIPPLE = 6, RIPPLE2 = 7, STARS = 8, FLYING = 8, B_AIM = 0, B_SHOT = 1, B_BLADE = 2, B_BIG = 3, B_SLIT = 4, B_LINE = 5;
/** What the real thief says more than the contract. */
type Freed = ThiefRig & { readonly freed?: boolean };
const NOBODY: readonly Recruit[] = [];
const P = new Vector3(), Q = new Vector3(), F = new Vector3(), R = new Vector3(), W = new Vector3(), A = new Vector3(), B = new Vector3(), O = new Vector3();
interface Star { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number }

export class Fx {
  readonly root = new Group(); readonly time = u(0);
  /** For the lights and the picture: how bright the world is, 1 = usual; strength of the sword's light. */
  light = 1; sword = 1;
  private readonly signs: GuardSigns; private readonly marks = new Marks(this.time, 84); private readonly sparks = new Sparks(this.time, 820); private readonly beams = new Beams(this.time, 8); private readonly cuts = new Crescents(4); private readonly ring = new ChanceRing(this.time); private readonly comets = new Comets(this.time);
  private readonly blade = new Ribbon(this.time, HUE.ice, BLUE, NIGHT, 0.2); private readonly swish = new Ribbon(this.time, HUE.gold, HUE.deep, EMBER, 0.22); private readonly at = new Vector3(); private readonly rush = new Rush(this.at); private echo: Echo | null = null; private readonly dart: Mesh;
  private readonly stars: Star[] = Array.from({ length: FLYING }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 9, life: 1, size: 0 })); private readonly fight = { hero: null as unknown, guards: [] as readonly Recruit[] };
  private flash = 0; private flashed = 9; private dark = 0; private dip = 0; private raised = 0; private special = 9; private landed = 9; private lined = 9; private rippled = 9; private won = 0; private grand = false; private star1 = 0; private motes = 0; private steps = 0; private foot = 1; private speed = 0; private ride = 0; private clock = NaN; private wait = 0; private pulse = 0; private cutAge = 9; /** what the sword just touched was a lantern */ private gentle = false; private cutN = 0;
  private touched = false; private dropped = true; private readonly seenAt = new Vector3(); private readonly loose = new Vector3(); private readonly slit = new Vector3(); private readonly tipWas = new Vector3(); private readonly lineA = new Vector3(); private readonly lineB = new Vector3(); private readonly last = Array.from({ length: 5 }, () => new Vector3());
  private readonly there: (l: Landing) => void;

  constructor() {
    const [arc, quad] = signShapes(); this.signs = new GuardSigns(this.time, arc, quad); this.signs.root.position.y = 0.05; for (const m of [this.blade.mesh, ...this.cuts.root.children as Mesh[]]) { const s = m.material as ShaderMaterial; s.vertexShader = s.vertexShader.replace('viewMatrix * vec4(', 'modelViewMatrix * vec4('); }
    this.dart = new Mesh(new ConeGeometry(0.1, 0.62, 5).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#FFC02C', toneMapped: false })); this.dart.visible = false;
    this.root.add(this.signs.root, this.marks.mesh, this.sparks.mesh, this.beams.mesh, this.cuts.root, this.ring.mesh, this.comets.mesh, this.blade.mesh, this.swish.mesh, this.rush.mesh, this.dart);
    this.there = (l) => { const m = this.marks, s = this.sparks; if (l.lamp < 0) { this.pulse = 1; return; } P.set(l.x, l.y, l.z); m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.2, { lie: face, from: 0.75, near: 0.4, par: 8 }); m.add(MARK.shock, P.x, P.y, P.z, HUE.ice, 0.4, { lie: face, from: 0.1, to: 0.8, near: 0.3, par: 0.7 }); m.add(MARK.glow, P.x, P.y, P.z, HUE.ice, 0.35, { lie: face, from: 0.9, to: 1.3, near: 0.3 }); for (let i = 0; i < 9; i++) s.one(P.x, P.y, P.z, rnd(-2, 2), rnd(-0.5, 2), rnd(-2, 2), rnd(0.5, 1), i % 3 ? HUE.ice : HUE.white, rnd(0.04, 0.08), 0, 3, 5); };
  }
  setHero(hero: RoadHeroRig) { this.echo?.dispose(); this.echo = new Echo(hero.root, this.time); this.root.add(this.echo.root); for (const m of this.echo.root.children as Mesh[]) { const s = m.material as ShaderMaterial; s.vertexShader = s.vertexShader.replace('projectionMatrix * viewMatrix * w', 'projectionMatrix * modelViewMatrix * w'); } }
  reset() {
    this.marks.clear(); this.sparks.clear(); this.cuts.clear(); this.ring.clear(); this.comets.clear(); this.blade.clear(); this.swish.clear(); this.rush.clear(); this.echo?.clear(); this.signs.clear(); for (const s of this.stars) s.age = 9; this.dart.visible = false;
    this.flash = this.dark = this.dip = this.raised = this.won = this.wait = this.pulse = this.ride = 0; this.special = this.landed = this.lined = this.rippled = this.flashed = this.cutAge = 9; this.light = 1; this.clock = NaN; this.grand = this.holds = false; this.dropped = true; this.wayOf = -1; this.touched = false;
  }
  /** Everything visible once, so that every shader exists before the road begins. */
  warm(on: boolean) { if (!on) { this.reset(); return; } this.signs.warm(); this.blade.warm(); this.swish.warm(); this.echo?.warm(); this.cuts.warm(HUE.ice); for (const m of [this.ring, this.marks, this.sparks, this.beams, this.comets, this.rush]) m.mesh.visible = true; this.dart.visible = true; }
  private holds = false; private kept = 0; private keep() { this.echo?.keep(); this.kept = this.ride; }
  /** At most three great flashes a second; what comes too early is only a glimmer. */
  private lightning(k: number) { if (this.flashed < 0.34) k = Math.min(k, 0.18); else if (k > 0.3) this.flashed = 0; this.flash = Math.max(this.flash, k); }

  /** dt: seconds of the effects (a little of slow motion is in them, a hit-stop does not stop them). */
  update(v: RoadView, events: readonly RoadEvent[], rigs: FxRigs, dt: number) {
    this.time.value += dt; const h = v.hero, { hero, camera } = rigs, bent = Number.isNaN(this.clock) ? 0 : clamp(v.time - this.clock, 0, 0.1); this.clock = v.time; this.ride += h.speed * bent; this.cuts.root.position.z = this.blade.mesh.position.z = this.ride; this.at.set(h.x, h.y, h.z); if (this.echo) this.echo.root.position.z += h.speed * bent * 0.82;
    this.flash = damp(this.flash, 0, 11, dt); this.flashed += dt; this.dip = damp(this.dip, 0, 5, dt); this.pulse = damp(this.pulse, 0, 7, dt); this.special += dt; this.landed += dt; this.lined += dt; this.rippled += dt; this.cutAge += dt; this.wait = Math.max(0, this.wait - dt);
    F.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)); R.set(-F.z, 0, F.x); for (const e of events) this.react(e, v, rigs);
    // ── danger in the arena
    let foe = null as Recruit | null; for (const g of v.recruits) if (g.id === v.focus) foe = g; const rig = foe && rigs.recruit(foe.id); this.fight.hero = h; this.fight.guards = foe && rig ? this.shown : NOBODY; if (foe && rig) this.sided(foe, rig, v, camera.position); this.signs.update(this.fight as unknown as GuardsView, foe && foe.act !== 'beaten' ? this.shown[0] : null, dt); if (foe && rig) this.foe(foe, v, rig, dt); else { this.swish.flush(); this.dart.visible = false; }
    // ── the blade: its true way through the air
    const slash = h.act === 'slash' || h.act === 'special', land = h.act === 'special' ? SPECIAL.land : 0.09, fast = dt > 0 ? this.tipWas.distanceTo(P.copy(hero.tip).sub(hero.root.position)) / dt : 0; this.speed = damp(this.speed, fast, 16, dt); this.tipWas.copy(P);
    const power = slash ? (h.since > land * 0.35 && h.since < land + 0.15 ? 1 : 0) : v.sword?.ok && h.act !== 'raise' ? clamp((this.speed - 7) / 9) * 0.7 : 0; O.set(0, 0, this.ride); A.lerpVectors(hero.hilt, hero.tip, 0.5).sub(O); B.lerpVectors(hero.hilt, hero.tip, slash ? 1.12 : 1.03).sub(O); this.blade.push(A, B, power * (v.at === 'run' ? this.gentle && this.cutAge < 0.4 ? 0.12 : 0.42 : 0.8)); this.blade.flush();
    this.raise(v, hero, dt); this.epic(v); if (this.lined < 0.2) { const k = this.lined / 0.2; this.beams.put(B_LINE, this.lineA, this.lineB, HUE.ice, 0.24 * (1 - k) + 0.03, BEAM.slit, Math.min(1, (1 - k) * 1.8), 0.3); }
    if (this.rippled < 0.62) { const k = this.rippled / 0.62; this.marks.live(RIPPLE, MARK.time, h.x, 0.07, h.z, HUE.ice, k, floor, 1.8 * (0.6 + 0.4 * k)); this.marks.live(RIPPLE2, MARK.glow, h.x, 0.07, h.z, HUE.ice, k, floor, 2.2); }
    this.now(v, foe, rig, rigs, camera, dt); this.feet(v, dt); this.rush.update(this.ride, v.at === 'run' ? clamp((h.speed - 4) / 3) * (1 - h.stumble) : 0, dt);
    this.fly(dt); if (v.state === 'won' || v.at === 'cheer') this.party(v, dt); else this.won = 0;
    this.comets.sword.lerpVectors(hero.hilt, hero.tip, 0.6); this.comets.update(this.there); if (this.pulse > 0.05) this.marks.live(HALO, MARK.glow, hero.tip.x, hero.tip.y, hero.tip.z, HUE.ice, 1 - Math.sqrt(this.pulse) * 0.75, face, 0.9, 0.3);
    if (this.holds && (rigs.thief as Freed).freed) this.shower(v, rigs);
    // ── the world steps back behind the light that matters
    const want = this.special < SPECIAL.land + 0.02 ? 1 : h.act === 'raise' ? 0.85 * clamp(h.since / 0.25) : 0; this.dark = damp(this.dark, want, want > this.dark ? 12 : 4, dt); this.light = (1 - 0.5 * this.dark) * (1 - 0.28 * this.dip) * (1 + 0.34 * Math.min(1.1, this.flash));
    const calm = v.at === 'cheer' || v.state === 'won' ? 0.42 : 1; /* he is seen from the front there: the light must not eat his face */ this.sword = calm * (1 + 0.35 * v.light) + 0.6 * this.raised + (this.special < 0.5 ? 0.6 : 0) + this.flash * 0.5 + this.pulse * 0.8 + (v.light >= 0.995 ? calm * (0.25 + 0.25 * Math.sin(this.time.value * 9)) : 0);
    this.cuts.update(dt); this.echo?.update(dt); this.marks.flush(); this.beams.flush(); this.sparks.flush();
  }

  // ───────────────────────── running
  private feet(v: RoadView, dt: number) {
    const h = v.hero, s = this.sparks, on = h.y < 0.05 && h.speed > 2 && v.state === 'play', bent = dt * Math.min(1, v.pace); if (!on) return; const slide = h.act === 'duck' ? 1 : h.stumble > 0 ? 0.5 : 0; this.steps += bent * (slide ? 34 : 9.4);
    while (this.steps > 1) {
      this.steps--; this.foot = -this.foot; const x = h.x + this.foot * 0.14;
      if (slide) { s.one(x + rnd(-0.15, 0.15), 0.08, h.z - 0.25, rnd(-1.4, 1.4) + this.foot, rnd(0.8, 2.6), h.speed * 0.35, rnd(0.2, 0.4), rnd() < 0.5 ? HUE.white : HUE.ice, 0.035, 0.035, 0, 9); if (rnd() < 0.35) s.one(x, 0.12, h.z - 0.4, this.foot * rnd(0.3, 1.2), rnd(0.3, 0.8), h.speed * 0.45, rnd(0.35, 0.55), DUST, rnd(0.18, 0.32), 0, 1, -0.3); }
      else for (let i = 0; i < 5; i++) s.one(x + rnd(-0.1, 0.1), 0.12, h.z - 0.2 - i * 0.07, this.foot * rnd(0.2, 1.3), rnd(0.4, 1.4), h.speed * rnd(0.55, 0.85), rnd(0.35, 0.6), DUST, rnd(0.16, 0.34), 0, 1, -0.5);
    }
  }
  /** Splinters of freed light fly from what was cut into the sword and to the lamps. */
  private free(at: Vector3, big: number) { W.set(R.x * rnd(-1.6, 1.6), rnd(0.5, 1.6), 1.2); for (let i = 0; i < big; i++) { O.set(W.x + rnd(-1, 1), W.y + rnd(0, 1), W.z + rnd(-0.6, 0.8)); this.comets.send(at, this.comets.sword, O, -1, i % 2 ? PALE : HUE.ice, 0.1 + 0.006 * big, 0.05 + i * 0.05, 0.5); } }

  /** He has let go of the lantern: now everything he had stolen flies home. */
  private shower(v: RoadView, rigs: FxRigs) {
    this.holds = false; rigs.thief.point('lantern', P); const h = v.hero; let n = 0; for (let i = 0; i < v.lamps.length && n < 12; i++) { const z = v.lamps[i].z; if (z < h.z + 4 || z > h.z + 60 || !rigs.town.bulb(i, Q)) continue; O.set(clamp(Q.x - P.x, -1, 1) * rnd(1, 2.4), rnd(-0.6, 0.8), rnd(-0.5, 1.5)); this.comets.send(P, Q, O, i, n % 2 ? PALE : HUE.ice, 0.16, n++ * 0.05); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; O.set(Math.cos(a) * 2.6, Math.sin(a) * 1.2 - 0.4, 1); this.comets.send(P, this.comets.sword, O, -1, i % 2 ? PALE : HUE.ice, 0.13, 0.12 + i * 0.07, 0.65); }
    this.lightning(0.15); this.pulse = 1;
  }

  // ───────────────────────── one recruit
  /** The rig begins a sweep on the side which the hero does not hide; the signs believe the weapon, not the rules. Seen while he winds up, kept through the blow. */
  private readonly shown = [{} as Recruit]; private way: 1 | -1 = 1; private wayOf = -1; private sure = false; private warned = false;
  private sided(g: Recruit, rig: RecruitRig, v: RoadView, eye: Vector3) {
    if (g.id !== this.wayOf || g.act === 'idle' || g.act === 'enter') { this.wayOf = g.id; this.sure = false; this.way = g.from; }
    if (g.act === 'warn' && !this.warned) { const x = g.x - eye.x, z = g.z - eye.z, k = ((v.hero.x - g.x) * -z + (v.hero.z - g.z) * x) / (Math.hypot(x, z) || 1); if (Math.abs(k) >= 0.35) this.way = k > 0 ? -1 : 1; } this.warned = g.act === 'warn';     // his own choice, as in recruit-kit.ts
    if (g.act === 'warn' && !this.sure && g.k > 0.4) { this.sure = true; rig.point('weapon', P); const x = (P.x - g.x) * Math.cos(g.yaw) - (P.z - g.z) * Math.sin(g.yaw); if (Math.abs(x) > 0.5) this.way = x > 0 ? 1 : -1; }
    const o = this.shown[0]; Object.assign(o, g); o.from = this.way;
  }
  private foe(g: Recruit, v: RoadView, rig: RecruitRig, dt: number) {
    const t = this.time.value, blow = g.blow, left = g.act === 'warn' ? g.left : 0, h = v.hero, old = this.seenAt; rig.point('weapon', P); rig.point('grip', Q);
    const on = !!blow && g.kind !== 'bow' && (g.act === 'strike' || g.act === 'warn' && left < 0.14 || g.act === 'after' && g.since < 0.06); A.lerpVectors(Q, P, 0.5); B.lerpVectors(Q, P, 1.05); this.swish.push(A, B, on ? clamp((old.distanceTo(P) / Math.max(dt, 1e-3) - 4) / 8) : 0); this.swish.flush();
    if (g.act !== 'strike') this.touched = false; else if (!this.touched && g.left <= 0.02) { this.touched = true; this.touch(g, v, P); }
    if (g.act === 'warn' && (blow === 'thrust' || g.kind === 'bow' || g.left < 0.22)) { const s = 0.62 * (0.45 + 0.55 * g.k), snap = clamp(1 - g.left / 0.14); this.marks.live(GLINT, MARK.star, P.x, P.y, P.z, snap > 0.4 ? HUE.white : HUE.gold, 0.32 - 0.2 * snap, face, s * (1 + 0.7 * snap), 0.5, t * 1.3, 8); }
    // the arrow: a line to the chest that is full when he lets go, an aim that closes until it arrives, then the arrow on the same line
    const fly = FLY.arrow ?? 0.4, shot = blow === 'arrow' && g.act === 'strike' && g.left > 0; this.dart.visible = shot; if (blow === 'arrow' && (g.act === 'warn' || shot)) {
      B.set(h.x, clamp(1.1 + h.y, 0.5, 2.6), h.z).addScaledVector(F, h.shield ? 0.55 : 0.1); if (g.act === 'warn') { this.loose.copy(P); this.beams.put(B_AIM, P, B, HUE.gold, 0.12 + 0.06 * g.k, BEAM.aim, g.k); } this.marks.live(AIM, MARK.aim, B.x, B.y, B.z, HUE.gold, g.act === 'warn' ? g.k * 0.85 : 1 - 0.15 * g.left / fly, face, 0.8, 0.7);
      if (shot) { const k = 1 - clamp(g.left / fly); this.dart.position.lerpVectors(this.loose, B, k); this.dart.lookAt(B); this.dart.rotateZ(t * 14); A.lerpVectors(this.loose, B, Math.max(0, k - 0.4)); this.beams.put(B_SHOT, A, this.dart.position, HUE.gold, 0.26, BEAM.trail); this.marks.live(SHOT, MARK.glow, this.dart.position.x, 0.08, this.dart.position.z, HUE.gold, 0.35, floor, 0.8); this.motes += dt * 60; while (this.motes > 1) { this.motes--; const q = this.dart.position; this.sparks.one(q.x, q.y, q.z, rnd(-1.2, 1.2), rnd(-0.6, 1.4), rnd(-1.2, 1.2), rnd(0.2, 0.4), HUE.gold, 0.045, 0.03, 0, 4); } }
    }
    if (g.act === 'enter') { if (g.k < 0.4) this.dropped = false; if (!this.dropped && g.k > 0.74) { this.dropped = true; const big = g.armour ? 1.5 : 1; this.sparks.dust(g.x, g.z, Math.round(13 * big), 3.6 * big, DUST, 0.42 * big, 0.7, 0.4); this.marks.add(MARK.shock, g.x, 0.07, g.z, DUST, 0.4, { lie: floor, from: 0.4, to: 2 * big }); } }
    old.copy(P);
  }
  /** The blow is there: what it does to the floor. */
  private touch(g: Recruit, v: RoadView, at: Vector3) {
    const h = v.hero, s = this.sparks, d = Math.hypot(h.x - g.x, h.z - g.z), fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
    if (g.blow === 'slam') { P.set(g.x + fx * (d - 0.2), 0.08, g.z + fz * (d - 0.2)); this.marks.add(MARK.crack, P.x, 0.07, P.z, HUE.gold, 1.4, { lie: floor, from: 1.4, to: 1.8 }); this.marks.add(MARK.shock, P.x, 0.07, P.z, HUE.cream, 0.38, { lie: floor, from: 0.5, to: 3, par: 1.5 }); s.dust(P.x, P.z, 18, 5, DUST, 0.5, 0.75, 0.5); s.burst(P, 24, 8, HUE.gold, 0.05, 0.5, 0.7); s.flakes(P, 12, 5, DUST, 0.09, 0.9, 13); this.lightning(0.4); }
    else if (g.blow === 'low') { const w = -this.way; for (let i = 0; i < 16; i++) { const k = rnd(-0.6, 0.6), a = g.yaw - k * w; s.one(g.x + Math.sin(a) * d, 0.1, g.z + Math.cos(a) * d, fz * w * rnd(3, 7), rnd(0.5, 3), -fx * w * rnd(3, 7), rnd(0.2, 0.45), HUE.gold, 0.045, 0.03, 0, 9); } }
    else if (g.blow === 'thrust') this.marks.add(MARK.star, at.x, at.y, at.z, HUE.gold, 0.16, { lie: face, from: 0.7, near: 0.4, par: 9 });
  }
  private now(v: RoadView, g: Recruit | null, rig: RecruitRig | null, rigs: FxRigs, camera: PerspectiveCamera, dt: number) {
    const play = v.state === 'play' && this.wait <= 0;   // only round a recruit: nothing is drawn on the road
    const stuck = !!g && g.armour && g.act === 'after' && v.hero.act !== 'special'; if (play && g && rig && (v.chance || stuck)) { rig.point('chest', P); P.x = (P.x + g.x) / 2; P.z = (P.z + g.z) / 2; P.y = rig.tall * 0.5; this.ring.update(true, P, rig.tall * (g.armour ? 0.66 : 0.68), v.chance?.k ?? 1, stuck, camera, dt); } else this.ring.update(false, P, 0, 0, false, camera, dt);
  }

  // ───────────────────────── the special
  /** He holds the sword up: it grows, light gathers from the floor. */
  private raise(v: RoadView, hero: RoadHeroRig, dt: number) {
    const h = v.hero, up = h.act === 'raise' && v.light >= 0.99 ? ease(h.since / 0.32) : h.act === 'special' && h.since < 0.1 ? 1 : 0; this.raised = damp(this.raised, up, up ? 14 : 18, dt); const k = this.raised, t = this.time.value;
    if (v.light >= 0.995 && v.at === 'fight' && h.act !== 'special') this.marks.live(HALO, MARK.glow, hero.tip.x, hero.tip.y, hero.tip.z, HUE.ice, 0.42 + 0.1 * Math.sin(t * 9), face, 0.5 + 0.25 * k, 0.2); if (k < 0.03) return;
    W.subVectors(hero.tip, hero.hilt).normalize(); B.copy(hero.tip).addScaledVector(W, 1.5 * k * (1 + 0.03 * Math.sin(t * 40))); A.copy(hero.hilt).addScaledVector(W, 0.12); this.beams.put(B_BLADE, A, B, HUE.ice, 0.34 * k, BEAM.blade, Math.min(1, k * 1.3)); this.marks.live(RAY, MARK.ray, h.x, 2.6, h.z, HUE.ice, 0.45, stand, 2.6 * k); this.marks.live(POOL, MARK.glow, h.x, 0.07, h.z, HUE.ice, 0.25, floor, 1.7 * k);
    this.motes += dt * 60 * k; while (this.motes > 1) { this.motes--; const a = rnd(TAU), r = rnd(0.6, 1.5); this.sparks.one(h.x + Math.sin(a) * r, 0.1, h.z + Math.cos(a) * r, -Math.sin(a) * r * 1.3 + Math.cos(a) * 1.2, rnd(2, 4.5), -Math.cos(a) * r * 1.3 - Math.sin(a) * 1.2, rnd(0.4, 0.75), HUE.ice, rnd(0.05, 0.09), 0, 3, -2); }
  }
  /** The enormous blade comes down and splits the picture. */
  private epic(v: RoadView) {
    const s = this.special, h = v.hero; if (s < 0.8) {
      const fall = clamp((s - 0.07) / (SPECIAL.land - 0.07)), a = -0.28 + 1.62 * fall * fall, long = 5.6, off = clamp(1 - (s - SPECIAL.land - 0.16) / 0.3), lean = 0.34 * (1 - fall); A.set(h.x, 1.0 - 0.5 * fall, h.z).addScaledVector(F, 0.6);
      B.copy(A).addScaledVector(F, Math.sin(a) * long).addScaledVector(UP, Math.cos(a) * long * Math.cos(lean)).addScaledVector(R, Math.sin(lean) * long * Math.cos(a)); if (off > 0) this.beams.put(B_BIG, A, B, HUE.ice, 0.85 * clamp(s / 0.07) * (0.25 + 0.75 * off), BEAM.blade, Math.min(1, off * 1.5));
    }
    const l = this.landed; if (l < 0.5) { const k = 1 - l / 0.5; A.copy(this.slit); A.y = -1.2; B.copy(this.slit); B.y = 12; this.beams.put(B_SLIT, A, B, HUE.ice, 1.3 * k * k + 0.1, BEAM.slit, Math.min(1, k * 1.6)); }
  }

  // ───────────────────────── stars of a comic, joy
  private stars5(p: Vector3, n: number, speed: number, size = 0.26) { for (let i = 0; i < n; i++) { const s = this.stars[(this.star1 = (this.star1 + 1) % FLYING)], a = (i + rnd()) / n * TAU; s.x = p.x; s.y = p.y; s.z = p.z; s.vx = Math.sin(a) * speed * rnd(0.6, 1.1); s.vz = Math.cos(a) * speed * rnd(0.6, 1.1); s.vy = rnd(3, 5.5); s.age = 0; s.life = rnd(0.7, 1.1); s.size = size * rnd(0.75, 1.2); } }
  private fly(dt: number) { for (let i = 0; i < FLYING; i++) { const s = this.stars[i]; if (s.age >= s.life) continue; s.age += dt; s.vy -= 12 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < 0.2 && s.vy < 0) s.vy *= -0.6; const k = s.age / s.life; this.marks.live(STARS + i, MARK.stun, s.x, s.y, s.z, HUE.white, 0.5, face, s.size * Math.min(1, k * 10) * Math.min(1, (1 - k) * 4), 0.3, s.age * 6 * (i % 2 ? 1 : -1)); } }
  /** Confetti of light; at the gate over the whole road that is seen. */
  private party(v: RoadView, dt: number) {
    const grand = v.state === 'won' && v.part === 2, h = v.hero, s = this.sparks; if (grand && !this.grand) { this.grand = true; this.won = 0; } this.won -= dt; if (this.won > 0) return; this.won = grand ? 0.2 : 0.34;
    const a = rnd(TAU), r = grand ? rnd(2, 5) : rnd(1.8, 3.2); if (grand) P.set(h.x + rnd(-3, 3), rnd(3, 5.4), h.z - rnd(1, 12)); else P.set(h.x + Math.sin(a) * r, rnd(2.4, 3.8), h.z + Math.cos(a) * r); const col = JOY[Math.floor(rnd(JOY.length))]; s.flakes(P, grand ? 20 : 14, 3.2, col, grand ? 0.085 : 0.07, 2.4, 2.8); s.burst(P, 14, 6, col, 0.05, 0.8, 0.2, 0, 0, 4); this.marks.add(MARK.glow, P.x, P.y, P.z, col, 0.45, { lie: face, from: 0.9, to: 1.5 }); if (grand) this.marks.add(MARK.star, P.x, P.y, P.z, col, 0.24, { lie: face, from: 0.8, par: 9 });
  }

  // ───────────────────────── what happens
  private react(e: RoadEvent, v: RoadView, rigs: FxRigs) {
    const h = v.hero, m = this.marks, s = this.sparks, { hero } = rigs;
    switch (e.type) {
      case 'retry': this.reset(); this.clock = v.time; break;
      case 'dash': this.keep(); for (let i = 0; i < 9; i++) s.one(h.x, 0.12, h.z, -R.x * e.dir * rnd(1, 4) + rnd(-0.6, 0.6), rnd(0.4, 1.4), h.speed * 0.6 - R.z * e.dir * rnd(1, 4), rnd(0.3, 0.55), DUST, rnd(0.18, 0.34), 0, 1, -0.2); break;
      case 'jump': this.keep(); s.dust(h.x, h.z, 8, 2.6, DUST, 0.28, 0.45, 0.2); break;
      case 'duck': this.keep(); break;
      case 'land': for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; s.one(h.x + Math.sin(a) * 0.3, 0.12, h.z + Math.cos(a) * 0.3, Math.sin(a) * 3, rnd(0.3, 0.9), Math.cos(a) * 2.4 + h.speed * 0.6, rnd(0.35, 0.55), DUST, rnd(0.2, 0.36), 0, 1, -0.2); } m.add(MARK.shock, h.x, 0.07, h.z + h.speed * 0.05, HUE.grey, 0.24, { lie: floor, from: 0.3, to: 1.2 }); break;
      case 'shield': if (e.on) { this.keep(); P.copy(hero.guard); m.add(MARK.shock, P.x, P.y, P.z + h.speed * 0.08, HUE.ice, 0.2, { lie: face, from: 0.3, to: 0.95, near: 0.3 }); } break;
      case 'evade': this.lost(v); this.evade(e.ask === 'shield', e.perfect, v, hero); break;
      case 'stumble': P.set(h.x, 0.9 + h.y, h.z + 0.3); m.add(MARK.star, P.x, P.y, P.z + 0.5, HUE.white, 0.18, { lie: face, from: 0.8, near: 0.5, par: 8 }); s.dust(h.x, h.z + 0.6, 12, 3.4, DUST, 0.4, 0.7, 0.3); s.burst(P, 12, 5, HUE.grey, 0.045, 0.45, 0.6, 0, 0.8); this.stars5(P, 3, 1.6, 0.17); for (const q of this.stars) if (q.age === 0) q.vz += h.speed * 0.7; break;
      case 'clank': { let o = null as Thing | null; for (const x of v.things) if (x.id === e.id) o = x; if (!o) break; P.copy(hero.tip); m.add(MARK.star, P.x, P.y, P.z + 0.3, HUE.grey, 0.14, { lie: face, from: 0.45, near: 0.4, par: 7 }); s.burst(P, 10, 5, HUE.gold, 0.035, 0.35, 0.4, 0, 0.8); break; }
      case 'missed': if (e.kind === 'spider') { P.set(h.x, 1, h.z + 0.5); s.burst(P, 20, 6, PALE, 0.045, 0.45, 0.3, 0, 0.8); } break;
      case 'cut': this.cut(e, v, rigs); break;
      case 'lamp': { if (this.holds) break; if (!rigs.town.bulb(e.index, Q)) break; const from = v.time - this.lostAt < 0.4 ? B.copy(this.from) : this.cutAge < 1.2 ? this.last[(e.index * 3 + this.cutN) % Math.min(this.last.length, Math.max(1, this.cutN))] : B.copy(hero.tip); if (Q.z < h.z - 2.5 && v.at === 'run') { this.there({ at: 0, lamp: e.index, x: Q.x, y: Q.y, z: Q.z, big: 1 }); break; } O.set(clamp(Q.x - from.x, -1, 1) * rnd(0.4, 1.6), rnd(0.3, 1.2), 1.4); this.comets.send(from, Q, O, e.index, HUE.ice, 0.15); break; }
      case 'clang': { const rig = rigs.recruit(e.id); if (!rig) break; rig.point('chest', P); P.lerp(Q.set(h.x, 1.25, h.z), 0.3); m.add(MARK.star, P.x, P.y, P.z, HUE.grey, 0.17, { lie: face, from: 0.5, near: 0.5, par: 7 }); m.add(MARK.shield, P.x, P.y, P.z, HUE.grey, 0.32, { lie: face, from: 0.4, to: 0.8, near: 0.4 }); s.burst(P, 14, 6, HUE.white, 0.035, 0.35, 0.4, -F.x * 0.7, -F.z * 0.7); break; }
      case 'open': { const rig = rigs.recruit(e.id); if (!rig) break; rig.point('head', P); for (let i = 0; i < 6; i++) s.one(P.x, P.y, P.z, rnd(-2, 2), rnd(0.8, 2.2), rnd(-1, 1), rnd(0.4, 0.8), HUE.grey, 0.3, 0, 1, -0.4); break; }
      case 'hit': this.hit(e, v, rigs); break;
      case 'ready': this.rippled = 0; this.burstUp(h.x, h.z, 26); m.add(MARK.ray, h.x, 2.6, h.z, HUE.ice, 0.7, { lie: stand, from: 2.6 }); this.lightning(0.4); break;
      case 'raise': m.add(MARK.shock, h.x, 0.07, h.z, HUE.ice, 0.4, { lie: floor, from: 0.4, to: 3, par: 1.4 }); this.burstUp(h.x, h.z, 16); break;
      case 'special': this.special = 0; break;
      case 'hurt': P.set(h.x, 1.05, h.z); m.add(MARK.star, P.x, P.y, P.z, HUE.deep, 0.22, { lie: face, from: 1.05, near: 0.6, par: 9 }); s.burst(P, 18, 7, HUE.deep, 0.05, 0.5, 0.4); s.flakes(P, 9, 3.6, RED, 0.12, 1.1, 8); s.dust(h.x, h.z, 9, 3, DUST, 0.4, 0.6, 0.3); this.dip = 1; break;
      case 'beaten': { const rig = rigs.recruit(e.id), g = find(v, e.id); if (!g || !rig) break; rig.point('chest', P); m.add(MARK.shock, g.x, 0.07, g.z, HUE.ice, 0.45, { lie: floor, from: 0.5, to: 2.8 }); s.flakes(P, 14, 6.5, ARMOUR[g.kind], 0.1, 1.3, 11); s.burst(P, 26, 10, HUE.ice, 0.055, 0.7, 0.4); this.stars5(P, 4, 2.8); break; }
      case 'won': m.add(MARK.shock, h.x, 0.07, h.z, HUE.ice, 0.7, { lie: floor, from: 0.5, to: 4 }); this.burstUp(h.x, h.z, 24); this.won = 0.5; break;
    }
  }
  private burstUp(x: number, z: number, n: number) { for (let i = 0; i < n; i++) { const a = i / n * TAU, r = rnd(0.5, 1); this.sparks.one(x + Math.sin(a) * r, rnd(0.1, 0.6), z + Math.cos(a) * r, Math.sin(a) * 0.8, rnd(2, 5), Math.cos(a) * 0.8, rnd(0.5, 0.9), i % 3 ? HUE.ice : HUE.white, rnd(0.05, 0.1), 0, 3, 1.5); } }
  /** The light that comes free when somebody was dodged flies out of what he had stolen. */
  private readonly from = new Vector3(); private lostAt = -9;
  private lost(v: RoadView) { this.lostAt = -9; if (v.at !== 'run') return; let near = 4; for (const o of v.things) { const d = Math.abs(o.z - v.hero.z); if (o.kind !== 'thief' && o.state === 'passed' && d < near) { near = d; this.from.set(o.x, 0.8, o.z + 1.2); this.lostAt = v.time; } } }
  private evade(shield: boolean, perfect: boolean, v: RoadView, hero: RoadHeroRig) {
    const h = v.hero, m = this.marks, s = this.sparks, go = h.speed * 0.12;
    if (shield) { P.copy(hero.guard); P.z += go; m.add(MARK.shield, P.x, P.y, P.z, HUE.ice, 0.5, { lie: face, from: 0.9, to: perfect ? 1.7 : 1.3, near: 0.5 }); m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.15, { lie: face, from: 0.75, near: 0.6, par: 9 }); s.burst(P, 22, 7, HUE.gold, 0.045, 0.4, 0.4, F.x * 0.6, F.z * 0.9); s.burst(P, 12, 5, HUE.ice, 0.045, 0.4, 0.3, 0, 0.8); this.lightning(0.35); if (perfect) this.rippled = 0; return; }
    if (!perfect) { m.add(MARK.shock, h.x, 0.07, h.z + go, HUE.ice, 0.3, { lie: floor, from: 0.5, to: 1.4 }); return; }
    if (this.echo) { this.echo.root.position.z = (this.ride - this.kept) * 0.9; this.echo.show(false, 0.36); } this.rippled = 0; this.dip = 0.8; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; s.one(h.x, 1 + h.y, h.z, Math.cos(a) * 4, Math.sin(a) * 4, h.speed * 1.4, rnd(0.35, 0.6), i % 2 ? HUE.ice : HUE.white, 0.06, 0, 3, 0); }
  }
  /** Light is free: the line of the cut, splinters along it, comets. */
  private cut(e: Extract<RoadEvent, { type: 'cut' }>, v: RoadView, rigs: FxRigs) {
    const h = v.hero, m = this.marks, s = this.sparks, a = e.degrees * RAD, wx = -Math.cos(a), wy = Math.sin(a); let o = null as Thing | null; for (const x of v.things) if (x.id === e.id) o = x; if (!o) return; const thief = e.kind === 'thief', web = e.kind === 'spider';
    if (thief) rigs.thief.point('lantern', P); else P.set(web ? h.x * 0.5 : o.x, web ? 1.35 : o.y, o.z); if (this.cutAge > 0.5) this.cutN = 0; this.cutAge = 0; this.last[this.cutN % this.last.length].copy(P); this.cutN++; if (web) for (const k of [-1, 1]) { this.last[this.cutN % this.last.length].set(P.x + wx * k * 1.5, P.y + wy * k * 0.8, P.z); this.cutN++; }
    if (e.kind === 'bug') { // a small clean star, a few splinters along the cut; the comet to the lamp comes with `lamp`
      this.gentle = true; m.add(MARK.star, P.x, P.y, P.z - 0.2, HUE.ice, 0.16, { lie: face, from: 0.8, near: 0.4, par: 8 }); for (let i = 0; i < 12; i++) { const q = rnd(2, 6) * (i % 2 ? 1 : -1); s.one(P.x, P.y, P.z, wx * q + rnd(-0.8, 0.8), wy * q + rnd(-0.4, 1.6), h.speed * rnd(0.6, 1.2), rnd(0.25, 0.45), i % 3 ? HUE.ice : HUE.white, 0.05, 0.03, 0, 7); }
      this.free(P, 1); return;
    }
    this.gentle = false;
    if (thief) { const l = 1.7;   // the net draws its own cut
       this.lined = 0; this.lineA.set(P.x - wx * l, P.y - wy * l, P.z - 0.2); this.lineB.set(P.x + wx * l, P.y + wy * l, P.z - 0.2); }
    const n = web ? 16 : 26; for (let i = 0; i < n; i++) { const q = rnd(2, web ? 9 : 6) * (rnd() < 0.5 ? -1 : 1), along = web ? rnd(-2, 2) : 0; s.one(P.x + wx * along, P.y + wy * along, P.z, wx * q + rnd(-1, 1), wy * q + rnd(-0.6, 2), h.speed * rnd(0.5, 1.2), rnd(0.3, 0.65), i % 3 ? HUE.ice : HUE.white, 0.05, 0.03, 0, 7); }
    m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.17, { lie: face, from: thief ? 1.1 : 0.7, near: 0.4, par: 9 });   // no ring on the road
    const waits = thief && e.nth === e.of && (rigs.thief as Freed).freed !== undefined; if (waits) { this.holds = true; } else this.free(P, thief ? 3 : 2); if (thief) this.ring.hit(); this.lightning(thief ? 0.5 : 0.28);
  }
  private hit(e: Extract<RoadEvent, { type: 'hit' }>, v: RoadView, rigs: FxRigs) {
    const g = find(v, e.id), rig = rigs.recruit(e.id); if (!g || !rig) return; const h = v.hero, m = this.marks, s = this.sparks, d = Math.max(1.3, Math.hypot(g.x - h.x, g.z - h.z)), arm = ARMOUR[g.kind], deg = h.degrees * RAD, end = g.needs <= 0;
    F.set(g.x - h.x, 0, g.z - h.z).normalize(); R.set(-F.z, 0, F.x); rig.point('chest', P); P.addScaledVector(F, -0.35); this.ring.hit(); this.cutAge = 0; this.cutN = 1; this.last[0].copy(P);
    if (e.special) {
      this.landed = 0; this.wait = 0.5; this.slit.set(g.x - F.x * 0.5, 0, g.z - F.z * 0.5); m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.3, { lie: face, from: 1.9, near: 0.9, par: 14 }); m.add(MARK.crack, g.x, 0.07, g.z, HUE.ice, 1.8, { lie: floor, from: 2.6, to: 3.2 }); m.add(MARK.shock, g.x, 0.07, g.z, HUE.ice, 0.75, { lie: floor, from: 0.8, to: 7, par: 1.8 }); m.add(MARK.shock, g.x, 0.07, g.z, HUE.white, 0.55, { lie: floor, from: 0.5, to: 4.6 }, 0.09);
      for (const k of [1, -1]) { W.copy(UP).multiplyScalar(-1).addScaledVector(R, 0.5 * k).normalize(); Q.set(h.x, 1.3, h.z - this.ride); this.cuts.add(Q, F, W, d + 0.8, 1.5, 1.35, 0.5, HUE.ice, BLUE, NIGHT, 1.4, 0.4); }
      s.burst(P, 60, 12, HUE.ice, 0.065, 0.9, 0.35); s.burst(P, 22, 9, HUE.white, 0.055, 0.6, 0.6); s.flakes(P, 20, 7.5, STEEL, 0.1, 1.4, 11); s.flakes(P, 8, 6, arm, 0.1, 1.2, 11); s.dust(g.x, g.z, 22, 7.5, DUST, 0.6, 0.9, 0.6); for (let i = 1; i < 8; i++) { const q = i * 0.8; s.one(h.x + F.x * q, 0.1, h.z + F.z * q, rnd(-1, 1), rnd(4, 9), rnd(-1, 1), 0.7, HUE.ice, 0.09, 0.03, 0, 8); } this.lightning(1.1); return;
    }
    const size = end ? 1.35 : 0.95; W.copy(R).multiplyScalar(Math.cos(deg)).addScaledVector(UP, Math.sin(deg)).normalize(); Q.set(h.x, P.y - 0.5, h.z - this.ride); A.copy(F).addScaledVector(UP, 0.4).normalize(); this.cuts.add(Q, A, W, d + 0.35 * size, 0.5 + 0.45 * size, 0.85 + 0.35 * size, 0.26 + 0.07 * size, HUE.ice, BLUE, NIGHT, 0.4, 0.15);
    this.lined = 0; this.lineA.copy(P).addScaledVector(W, -1.9 * size); this.lineB.copy(P).addScaledVector(W, 1.9 * size); m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.18, { lie: face, from: 0.95 * size, near: 0.7, par: 9 });
    for (let i = 0; i < 24 * size; i++) { const q = rnd(3, 10); s.one(P.x, P.y + rnd(-0.2, 0.2), P.z, W.x * q + F.x * rnd(-1, 3), W.y * q + rnd(-1.4, 2.4), W.z * q + F.z * rnd(-1, 3), rnd(0.3, 0.6), i % 3 ? HUE.ice : HUE.white, 0.05, 0.032, 0, 7); } s.flakes(P, end ? 12 : 6, 5, arm, 0.09, 0.9, 13); this.lightning(end ? 0.75 : 0.45);
    if (end) { this.wait = 0.3; s.dust(g.x, g.z, 12, 4.5, DUST, 0.42, 0.65, 0.4); }
  }
}
function find(v: RoadView, id: number) { for (const g of v.recruits) if (g.id === id) return g; return null; }
export type { Object3D };
