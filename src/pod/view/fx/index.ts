/**
 * All light of the road that does not belong to a thing. Gold comes at you, light blue is yours and is freed light. What lasts (signs, trail, ring, growing sword) is drawn from the view; events add what bursts.
 * Everything is made once; most of it are the systems of the guards (src/garzi/view/fx) and of the scorpion (src/act/view/fx). New here: comets (freed light), strikes (a hit, a lamp that catches its light), the edge of the blade on the road, the chance ring, the rush of air.
 * On the road nothing is round and nothing lies on the stones: no rings, small dust, fine drops. The arena keeps the signs of the guards.
 * On the run the trail and the crescents go with the hero (`ride`), else they would fly into the lens.
 */
import { Color, Group, Mesh, Vector3, type Object3D, type PerspectiveCamera, type ShaderMaterial } from 'three';
import { clamp, damp, ease, HUE, RAD, rnd, TAU, u } from '../../../comun/fx/glsl.ts';
import { GUIDE } from '../../../comun/fx/guides.ts';
import { LIE, MARK, Marks } from '../../../comun/fx/marks.ts';
import { Sparks } from '../../../comun/fx/sparks.ts';
import type { GuardsView, Kind } from '../../../garzi/types.ts';
import { Ribbon } from '../../../garzi/view/fx/ribbon.ts';
import { BEAM, Beams, Crescents, Echo } from '../../../garzi/view/fx/shapes.ts';
import { GuardSigns, signShapes } from '../../../garzi/view/fx/signs.ts';
import type { RecruitRig, RoadHeroRig, RoadTown, FlyerRig } from '../../look.ts';
import { FLY, SPECIAL } from '../../tuning.ts';
import type { Recruit, RoadEvent, RoadView, Thing } from '../../types.ts';
import { Blaze } from './blaze.ts';
import { Comets, type Landing } from './comets.ts';
import { Edge } from './edge.ts';
import { Impacts, Swirl } from './impact.ts';
import { ChanceRing } from './ring.ts';
import { Rush } from './rush.ts';
import { FireBall } from '../../art/recruit-fire.ts';
import { Strikes } from './strike.ts';

export interface FxRigs { hero: RoadHeroRig; town: RoadTown; flyer: FlyerRig; recruit(id: number): RecruitRig | null; camera: PerspectiveCamera }
const c = (hex: string) => new Color(hex).convertLinearToSRGB(), { floor, face, stand } = LIE, UP = new Vector3(0, 1, 0);
const ARMOUR = { lance: c('#E3A233'), hammer: c('#B8743A'), bow: c('#B23A52') } as Record<Kind, Color>, STEEL = c('#8C93AE'), NIGHT = c('#0A1438'), BLUE = c('#1F9EFF'), SEA = c('#0A3FA8'), EMBER = c('#7A2A06'), DUST = c('#E2CDBF'), MIST = c('#C8A9B4'), DROP = c('#F3D9BC'), BRONZE = c('#D9883A'), SCALE = c('#B23A52'), PALE = c('#C9B8FF'), RED = c('#E2323A'), JOY = [HUE.ice, HUE.white, c('#FFE3D0'), PALE, HUE.blue], /** a streak: from hit to hit a little richer */ STREAK = [HUE.ice, c('#A6FFF0'), c('#B9E4FF'), c('#E4FFFF')];
// places of the live marks and beams
const GLINT = 0, AIM = 1, HALO = 2, RAY = 3, POOL = 4, SHOT = 5, RIPPLE = 6, RIPPLE2 = 7, STARS = 8, FLYING = 8, W_GLOW = 16, W_STAR = 17, W_RING = 18, W_CORE = 19, SPILL = 20, B_AIM = 0, B_SHOT = 1, B_BLADE = 2, B_BIG = 3, B_SLIT = 4, B_LINE = 5, B_RAYS = 8, RAYS = 7;
/** Real milliseconds from the event of a cut to the moment the blade is seen in the flyer (contract of the road's parts). */
const CONTACT = 33;
/** What the real flyer says more than the contract. */
type Freed = FlyerRig & { readonly freed?: boolean };
const NOBODY: readonly Recruit[] = [];
const P = new Vector3(), Q = new Vector3(), F = new Vector3(), R = new Vector3(), W = new Vector3(), A = new Vector3(), B = new Vector3(), O = new Vector3();
interface Star { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number }

export class Fx {
  readonly root = new Group(); readonly time = u(0);
  /** For the lights and the picture: how bright the world is, 1 = usual; strength of the sword's light. */
  light = 1; sword = 1;
  private readonly signs: GuardSigns; private readonly marks = new Marks(this.time, 84); private readonly sparks = new Sparks(this.time, 820); private readonly beams = new Beams(this.time, B_RAYS + RAYS); private readonly cuts = new Crescents(4); private readonly ring = new ChanceRing(this.time); private readonly comets = new Comets(this.time); private readonly strikes = new Strikes(this.time); private readonly blaze = new Blaze(this.time, this.sparks);
  private readonly blade = new Ribbon(this.time, HUE.ice, BLUE, NIGHT, 0.2); private readonly edge = new Edge(HUE.ice, BLUE); private readonly swish = new Ribbon(this.time, HUE.gold, HUE.deep, EMBER, 0.22); private readonly at = new Vector3(); private readonly rush = new Rush(this.at); private readonly embers = new Rush(this.at, 44, true); private readonly impacts = new Impacts(this.time); private readonly swirl = new Swirl(); /** the wound of the great dragon: how long ago, which one; his great light is on its way along the lamps until then */ private wound = 9; private woundN = 0; private sweep = -9; private echo: Echo | null = null; /** what the second guard spits: a ball of dragon fire */ private readonly ball = new FireBall(); private readonly dart: Mesh = this.ball.mesh;
  private readonly stars: Star[] = Array.from({ length: FLYING }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 9, life: 1, size: 0 })); private readonly fight = { hero: null as unknown, guards: [] as readonly Recruit[] };
  private flash = 0; private flashed = 9; private dark = 0; private dip = 0; private raised = 0; private special = 9; private landed = 9; private lined = 9; private rippled = 9; private won = 0; private grand = false; private star1 = 0; private motes = 0; private steps = 0; private foot = 1; private speed = 0; private ride = 0; private clock = NaN; private wait = 0; private pulse = 0; private cutAge = 9; private cutN = 0; /** hits in a row; the lamp that got its light last and when: from there it hops on */ private row = 0; private town: RoadTown | null = null; private chain = -1; private chainAt = -9; private hero1 = 0; /** where the lantern gave its light free, and when */ private readonly gave = new Vector3(); private gaveAt = -9; /** the hit that is waiting for the blade: CONTACT ms after the event */ private readonly due = { at: Infinity, id: 0, kind: 'pup' as Thing['kind'], degrees: 0, row: 1, last: false, great: false, /** by the burning sword */ hot: false, p: new Vector3() }; /** way of the blade's outer half in the picture, last true movement */ private readonly mid = new Vector3(); private readonly went = new Vector3(); private stroke = 9; /** seconds since he stumbled on the road */ private dizzy = 9; private nowWas = 0; /** when the crescent of the big flyer must be gone (he is, by then); the side his second light takes, away from his flight */ private hung = Infinity; private off = 0;
  private touched = false; private dropped = true; private readonly seenAt = new Vector3(); private readonly loose = new Vector3(); private readonly slit = new Vector3(); private readonly tipWas = new Vector3(); private readonly lineA = new Vector3(); private readonly lineB = new Vector3(); private readonly last = Array.from({ length: 5 }, () => new Vector3());
  private readonly there: (l: Landing) => void;

  constructor() {
    const [arc, quad] = signShapes(); this.signs = new GuardSigns(this.time, arc, quad); this.signs.root.position.y = 0.05; for (const m of [this.blade.mesh, this.edge.mesh, ...this.cuts.root.children as Mesh[]]) { const s = m.material as ShaderMaterial; s.vertexShader = s.vertexShader.replace('viewMatrix * vec4(', 'modelViewMatrix * vec4('); }
    // before the bright evening sky added light is washed out: the glow of blades, beams and crescents covers instead, in a deep blue
    const paint = (o: Object3D, pairs: readonly (readonly [string, string])[]) => { const s = (o as Mesh).material as ShaderMaterial; for (const [a, b] of pairs) { if (!s.fragmentShader.includes(a)) console.warn(`fx: no "${a}"`); s.fragmentShader = s.fragmentShader.replace(a, b); } }, WATER = 'vec3(.04, .30, .82)';
    paint(this.beams.mesh, [['add(o, BLUE, k * .85 * exp', `over(o, ${WATER}, k * .60 * exp`], ['over(o, BLUE, k * .85 * smoothstep(w + .16', `over(o, ${WATER}, k * smoothstep(w + .16`], ['add(o, c, k * .7 * exp', `over(o, ${WATER}, k * .55 * exp`], ['over(o, BLUE, k * smoothstep(w * .5 + .06', `over(o, ${WATER}, k * smoothstep(w * .5 + .10`]]);
    for (const m of this.cuts.root.children) paint(m, [['over(o, dark, .45', 'over(o, dark, .75']]);
    this.root.add(this.signs.root, this.marks.mesh, this.sparks.mesh, this.beams.mesh, this.cuts.root, this.ring.mesh, this.comets.mesh, this.strikes.mesh, this.blade.mesh, this.edge.mesh, this.swish.mesh, this.rush.mesh, this.embers.mesh, this.impacts.mesh, this.swirl.mesh, this.dart, this.blaze.root);
    this.there = (l) => this.caught(l);
  }
  setHero(hero: RoadHeroRig) { this.echo?.dispose(); this.echo = new Echo(hero.root, this.time); this.root.add(this.echo.root); for (const m of this.echo.root.children as Mesh[]) { const s = m.material as ShaderMaterial; s.vertexShader = s.vertexShader.replace('projectionMatrix * viewMatrix * w', 'projectionMatrix * modelViewMatrix * w'); } }
  reset() {
    this.marks.clear(); this.sparks.clear(); this.cuts.clear(); this.ring.clear(); this.comets.clear(); this.strikes.clear(); this.blade.clear(); this.edge.clear(); this.swish.clear(); this.rush.clear(); this.embers.clear(); this.impacts.clear(); this.swirl.clear(); this.wound = 9; this.sweep = -9; this.blaze.reset(); this.echo?.clear(); this.signs.clear(); for (const s of this.stars) s.age = 9; this.dart.visible = false;
    this.flash = this.dark = this.dip = this.raised = this.won = this.wait = this.pulse = this.ride = 0; this.special = this.landed = this.lined = this.rippled = this.flashed = this.cutAge = 9; this.light = 1; this.clock = NaN; this.grand = this.holds = false; this.dropped = true; this.due.at = this.hung = Infinity; this.edge.end(); this.stroke = this.dizzy = 9; this.row = 0; this.chain = -1; this.chainAt = this.gaveAt = -9; this.wayOf = -1; this.touched = false;
  }
  /** Everything visible once, so that every shader exists before the road begins. */
  warm(on: boolean) { if (!on) { this.reset(); return; } this.signs.warm(); this.blade.warm(); this.edge.warm(); this.swish.warm(); this.echo?.warm(); this.cuts.warm(HUE.ice); for (const m of [this.ring, this.marks, this.sparks, this.beams, this.comets, this.strikes, this.rush, this.embers, this.impacts, this.swirl]) m.mesh.visible = true; this.dart.visible = true; this.blaze.warm(); }
  private holds = false; private kept = 0; private keep() { this.echo?.keep(); this.kept = this.ride; }
  /** At most three great flashes a second; what comes too early is only a glimmer. */
  private lightning(k: number) { if (this.flashed < 0.34) k = Math.min(k, 0.18); else if (k > 0.3) this.flashed = 0; this.flash = Math.max(this.flash, k); }

  /** dt: seconds of the effects (a little of slow motion is in them, a hit-stop does not stop them). */
  update(v: RoadView, events: readonly RoadEvent[], rigs: FxRigs, dt: number) {
    this.time.value += dt; const h = v.hero, { hero, camera } = rigs, bent = Number.isNaN(this.clock) ? 0 : clamp(v.time - this.clock, 0, 0.1); this.clock = v.time; this.ride += h.speed * bent; this.town = rigs.town; this.hero1 = h.z; this.cuts.root.position.z = this.blade.mesh.position.z = this.edge.mesh.position.z = this.ride; this.at.set(h.x, h.y, h.z); if (this.echo) this.echo.root.position.z += h.speed * bent * 0.82;
    this.flash = damp(this.flash, 0, 11, dt); this.flashed += dt; this.dip = damp(this.dip, 0, 5, dt); this.pulse = damp(this.pulse, 0, 7, dt); this.special += dt; this.landed += dt; this.lined += dt; this.rippled += dt; this.cutAge += dt; this.wait = Math.max(0, this.wait - dt);
    F.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)); R.set(-F.z, 0, F.x); for (const e of events) this.react(e, v, rigs);
    // ── danger in the arena
    let foe = null as Recruit | null; for (const g of v.recruits) if (g.id === v.focus) foe = g; const rig = foe && rigs.recruit(foe.id); this.fight.hero = h; this.fight.guards = foe && rig ? this.shown : NOBODY; if (foe && rig) this.sided(foe, rig, v, camera.position); this.signs.update(this.fight as unknown as GuardsView, foe && foe.act !== 'beaten' ? this.shown[0] : null, dt); if (foe && rig) this.foe(foe, v, rig, dt); else { this.swish.flush(); this.dart.visible = false; }
    // ── the blade: its true way through the air
    const slash = h.act === 'slash' || h.act === 'special', land = h.act === 'special' ? SPECIAL.land : 0.09, fast = dt > 0 ? this.tipWas.distanceTo(P.copy(hero.tip).sub(hero.root.position)) / dt : 0; this.speed = damp(this.speed, fast, 16, dt); this.tipWas.copy(P);
    const power = slash ? (h.since > land * 0.35 && h.since < land + 0.15 ? 1 : 0) : v.sword?.ok && h.act !== 'raise' ? clamp((this.speed - 7) / 9) * 0.7 : 0; O.set(0, 0, this.ride); A.lerpVectors(hero.hilt, hero.tip, 0.5).sub(O); B.lerpVectors(hero.hilt, hero.tip, slash ? 1.12 : 1.03).sub(O); const road = v.at === 'run'; this.blade.push(A, B, road ? 0 : power * 0.8); if (road) { this.stroke += dt; if (!slash && power > 0.25 && this.edge.idle && this.stroke > 0.3) { this.stroke = 0; this.edge.begin(); } A.copy(hero.hilt).sub(O); B.copy(hero.tip).sub(O); this.edge.follow(A, B, clamp((v.now - this.nowWas) / 1000, 0, 0.1)); B.lerpVectors(hero.hilt, hero.tip, 0.75).sub(hero.root.position); W.subVectors(B, this.mid); this.mid.copy(B); if (W.lengthSq() > 4e-4) this.went.copy(W); if (v.now >= this.due.at) this.contact(v, rigs); if (v.now >= this.hung) { this.hung = Infinity; this.strikes.snuff(); } } else this.edge.end(); this.nowWas = v.now; this.edge.tint.lerp(h.fire > 0 ? HUE.gold : STREAK[road && this.cutAge < 0.3 ? clamp(this.row - 1, 0, 3) : 0], 1 - Math.exp(-dt * 40)); this.edge.flush(); this.blade.flush();
    this.blaze.update(v, hero, this.ride, h.speed * bent, dt); if (this.blaze.burn > 0.1) this.beams.put(B_BLADE, hero.hilt, hero.tip, HUE.ice, 0.15, BEAM.blade, this.blaze.burn, 0.45); /* the flames are round the light, never instead of it */ this.raise(v, hero, dt); this.epic(v); if (this.lined < 0.2) { const k = this.lined / 0.2; this.beams.put(B_LINE, this.lineA, this.lineB, HUE.ice, 0.24 * (1 - k) + 0.03, BEAM.slit, Math.min(1, (1 - k) * 1.8), 0.3); }
    if (this.rippled < 0.62) { const k = this.rippled / 0.62; this.marks.live(RIPPLE, MARK.time, h.x, 0.07, h.z, HUE.ice, k, floor, 1.8 * (0.6 + 0.4 * k)); this.marks.live(RIPPLE2, MARK.glow, h.x, 0.07, h.z, HUE.ice, k, floor, 2.2); }
    this.now(v, foe, rig, rigs, camera, dt); this.feet(v, dt); const go = v.at === 'run' ? clamp((h.speed - 5) / 2) * (1 - h.stumble) : 0; this.rush.update(this.ride, go * (1 + clamp((h.speed - 9.5) / 3)), dt); this.embers.update(this.ride, 0.45 + 0.55 * go, dt); this.bleed(v, rigs, dt);
    this.swirl.update(hero.hilt, hero.tip, this.raised > 0.05 ? 1 : 0, clamp(this.blaze.burn * 2), 1 + 0.5 * this.raised, dt); this.impacts.flush();
    // the blade lights the tiles under it, the more the lower it is held
    A.lerpVectors(hero.hilt, hero.tip, 0.6); this.marks.live(SPILL, MARK.glow, A.x, 0.07, A.z, this.blaze.burn > 0.3 ? HUE.gold : HUE.ice, 0.62 + 0.2 * clamp(A.y / 2), floor, 1.5);
    // two small stars go round his own head after a stumble, nothing flies into the road
    this.dizzy += dt; if (this.dizzy < 0.75 && v.at === 'run') { const k = clamp(this.dizzy * 9) * clamp((0.75 - this.dizzy) * 6); for (let i = 0; i < 2; i++) { const a = this.dizzy * 8 + i * Math.PI; this.marks.live(STARS + i, MARK.stun, hero.chest.x + Math.cos(a) * 0.3, hero.chest.y + 0.68, hero.chest.z + Math.sin(a) * 0.2, HUE.white, 0.5, face, 0.085 * k, 0.3, a * 0.5); } }
    this.fly(dt); if (v.state === 'won' || v.at === 'cheer') this.party(v, dt); else this.won = 0;
    this.comets.update(this.there); if (this.pulse > 0.05) this.marks.live(HALO, MARK.glow, hero.tip.x, hero.tip.y, hero.tip.z, HUE.ice, 1 - Math.sqrt(this.pulse) * 0.75, face, 0.9, 0.3);
    if (this.holds && (rigs.flyer as Freed).freed) this.shower(v, rigs);
    // ── the world steps back behind the light that matters
    const want = this.special < SPECIAL.land + 0.02 ? 1 : h.act === 'raise' ? 0.85 * clamp(h.since / 0.25) : 0; this.dark = damp(this.dark, want, want > this.dark ? 12 : 4, dt); this.light = (1 - 0.5 * this.dark) * (1 - 0.28 * this.dip) * (1 + 0.34 * Math.min(1.1, this.flash));
    const calm = v.at === 'cheer' || v.state === 'won' ? 0.42 : 1; /* he is seen from the front there: the light must not eat his face */ this.sword = calm * (1 + 0.35 * v.light) + 0.6 * this.raised + (this.special < 0.5 ? 0.6 : 0) + this.flash * 0.5 + this.pulse * 0.8 + (v.light >= 0.995 ? calm * (0.25 + 0.25 * Math.sin(this.time.value * 9)) : 0);
    this.cuts.update(dt); this.echo?.update(dt); this.marks.flush(); this.beams.flush(); this.sparks.flush(); this.strikes.flush();
  }

  // ───────────────────────── running
  private feet(v: RoadView, dt: number) {
    const h = v.hero, s = this.sparks, on = h.y < 0.05 && h.speed > 2 && v.state === 'play', bent = dt * Math.min(1, v.pace); if (!on) return; const slide = h.act === 'duck' ? 1 : h.stumble > 0 ? 0.5 : 0; this.steps += bent * (slide ? 26 : 5.2);
    while (this.steps > 1) {
      this.steps--; this.foot = -this.foot; const x = h.x + this.foot * 0.14;
      if (slide) { this.drops(x, h.z - 0.2, 1, 1.6, h.speed * 0.4, this.foot); if (rnd() < 0.3) this.mist(x, h.z - 0.3, this.foot * rnd(0.3, 0.8), h.speed * 0.5, 0.13); }
      else { this.drops(x, h.z - 0.12, 3, 1, h.speed * 0.55, this.foot * 0.5); for (let i = 0; i < 2; i++) this.mist(x, h.z - 0.18, this.foot * rnd(0.2, 0.7), h.speed * rnd(0.45, 0.7), 0.15); }
    }
  }
  /** The stones are wet: fine drops that jump up and are gone. */
  private drops(x: number, z: number, n: number, high: number, vz: number, out = 0) { for (let i = 0; i < n; i++) { const a = rnd(TAU); this.sparks.one(x + rnd(-0.08, 0.08), 0.06, z + rnd(-0.08, 0.08), Math.sin(a) * 0.9 * high + out, rnd(0.9, 1.9) * high, Math.cos(a) * 0.7 * high + vz, rnd(0.16, 0.28), DROP, rnd(0.016, 0.028), 0.016, 0, 11); } }
  /** A breath of dust, close to the colour of the stones. */
  private mist(x: number, z: number, vx: number, vz: number, size: number) { this.sparks.one(x, 0.09, z, vx, rnd(0.2, 0.5), vz, rnd(0.22, 0.34), MIST, size * rnd(0.8, 1.25), 0, 1, -0.2); }

  /** A lamp has its light: it swells, its neighbours answer one after the other, further in a streak. */
  private caught(l: Landing) {
    const s = this.sparks, tint = STREAK[Math.round(l.rich * 3)], k = 0.8 + 0.3 * l.rich, far = 1 + Math.round(l.rich * 2); this.strikes.lamp(l.x, l.y, l.z, HUE.ice, k); W.set(l.x, l.y, l.z - 0.3); this.impacts.bloom(W, (this.time.value < this.sweep ? 1.6 : 1.0) * (0.9 + 0.2 * l.rich), HUE.ice, SEA); if (l.lamp >= 0 && this.town) for (let n = 1; n <= far; n++) for (const d of [n, -n]) if (l.lamp + d >= 0 && this.town.bulb(l.lamp + d, W) && W.z > this.hero1 + 2) this.strikes.lamp(W.x, W.y, W.z, HUE.ice, k * (0.62 - 0.12 * n), 0.02 + n * 0.08);
    const great = this.time.value < this.sweep; if (great) { this.marks.add(MARK.glow, l.x * 0.5, 0.08, l.z, HUE.ice, 0.7, { lie: floor, from: 2, to: 3.6 }); }
    for (let i = 0; i < (great ? 16 : 5); i++) { const a = rnd(TAU); s.one(l.x, l.y, l.z, Math.cos(a) * rnd(0.6, 1.3), rnd(0.2, 1.4), Math.sin(a) * rnd(0.6, 1.3), rnd(0.3, 0.5), i % 2 ? tint : HUE.white, rnd(0.03, 0.05), 0, 3, 3); }
  }
  /** The light goes home: from him who was struck; the next lamps of the same blow get it from the last one, hop by hop. */
  private home(index: number, v: RoadView, rigs: FxRigs) {
    const h = v.hero, t = this.time.value, own = this.cutAge < 0.6 && this.cutN > 0, rich = own && v.at === 'run' ? clamp((this.row - 1) / 3) : 0; if (!rigs.town.bulb(index, Q)) return; if (v.at === 'run' && Q.z < h.z + 4.5) { if (Q.z > h.z - 1) this.strikes.lamp(Q.x, Q.y, Q.z, HUE.ice, 0.6, 0.1); return; }
    if (this.chain >= 0 && t < this.chainAt + 0.3 && rigs.town.bulb(this.chain, B) && B.z > h.z - 1) { const wait = Math.max(0, this.chainAt - 0.04 - t); if (wait < 0.9) { this.chainAt = t + this.comets.send(B, Q, { lamp: index, tint: HUE.ice, size: t < this.sweep ? 1.7 : 0.8, rich: t < this.sweep ? 1 : 0, wait, hop: true, off: this.cutAge < 1.2 ? this.off : 0 }); this.chain = index; } else this.strikes.lamp(Q.x, Q.y, Q.z, HUE.ice, 0.7, 0.3); return; }
    if (own) B.copy(this.last[0]); else if (t < this.gaveAt + 1.5 && this.gave.z > h.z + 1) B.copy(this.gave); else B.copy(rigs.hero.tip); this.chain = index; this.chainAt = t + this.comets.send(B, Q, { lamp: index, wait: own ? 0.033 : 0, tint: STREAK[Math.round(rich * 3)], size: own ? 1.15 + 0.2 * rich : 0.85, rich, run: h.speed, off: own ? this.off : 0 });
  }

  /** The greatest hit of the road: from him the light runs along both rows of lamps, away from the hero and past him. */
  private street(z: number, town: RoadTown, lamps: number) { let n = 0; for (let i = 0; i < lamps && n < 14; i++) if (town.bulb(i, W) && W.z > this.hero1 + 3 && W.z < z + 46) { const far = Math.abs(W.z - z); n++; this.strikes.lamp(W.x, W.y, W.z, HUE.ice, 1.7 - 0.5 * clamp(far / 46), 0.04 + far / 75); } }
  /** He has let go of the lantern: now everything he had stolen flies home. */
  private shower(v: RoadView, rigs: FxRigs) {
    this.holds = false; rigs.flyer.point('lantern', P); this.gave.copy(P); this.gaveAt = this.time.value; const h = v.hero; let n = 0; for (let i = 0; i < v.lamps.length && n < 6; i++) { const z = v.lamps[i].z; if (z < h.z + 7 || z > h.z + 45 || !rigs.town.bulb(i, Q)) continue; this.comets.send(P, Q, { lamp: i, tint: STREAK[n % 4], size: 1, rich: n < 2 ? 0.67 : 0.34, wait: n++ * 0.09 }); }
    this.pulse = 0.7;
  }

  // ───────────────────────── one recruit
  /** The rig begins a sweep on the side which the hero does not hide; the signs believe the weapon, not the rules. Seen while he winds up, kept through the blow. */
  private homing = false; private readonly shown = [{} as Recruit]; private way: 1 | -1 = 1; private wayOf = -1; private sure = false; private warned = false;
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
    // the ball of fire: a line to the chest that is full when he lets go, an aim that closes until it arrives, then the ball on the same line
    const fly = FLY.arrow ?? 0.4, shot = blow === 'arrow' && g.act === 'strike' && g.left > 0; this.dart.visible = shot; if (blow === 'arrow' && (g.act === 'warn' || shot)) {
      B.set(h.x, clamp(1.1 + h.y, 0.5, 2.6), h.z).addScaledVector(F, h.shield ? 0.55 : 0.1); if (g.act === 'warn') { this.loose.copy(P); this.beams.put(B_AIM, P, B, HUE.gold, 0.08 + 0.035 * g.k, BEAM.aim, g.k); } this.marks.live(AIM, MARK.aim, B.x, B.y, B.z, HUE.gold, g.act === 'warn' ? g.k * 0.85 : 1 - 0.15 * g.left / fly, face, 0.8 * GUIDE.mark.size, 0.7);
      if (shot) { const k = 1 - clamp(g.left / fly); this.dart.position.lerpVectors(this.loose, B, k); this.ball.set(0.15, 1, W.subVectors(B, this.loose).normalize(), dt); A.lerpVectors(this.loose, B, Math.max(0, k - 0.4)); this.beams.put(B_SHOT, A, this.dart.position, HUE.deep, 0.2, BEAM.trail); this.marks.live(SHOT, MARK.glow, this.dart.position.x, 0.08, this.dart.position.z, HUE.gold, 0.35, floor, 0.8); this.motes += dt * 60; while (this.motes > 1) { this.motes--; const q = this.dart.position; this.sparks.one(q.x, q.y, q.z, rnd(-1.2, 1.2), rnd(-0.6, 1.4), rnd(-1.2, 1.2), rnd(0.2, 0.4), HUE.gold, 0.045, 0.03, 0, 4); } }
    }
    // turned round by the shield it is his: light blue, and it flies home by itself (the rig carries it)
    if (g.kind === 'bow' && blow === 'arrow' && g.act === 'after' && h.act !== 'hurt') { if (!this.homing) { this.homing = true; this.loose.copy(P); this.marks.add(MARK.shock, B.x, B.y, B.z, HUE.ice, 0.3, { lie: face, from: 0.3, to: 1.5, near: 0.3 }); this.sparks.burst(B, 22, 6, HUE.ice, 0.05, 0.45, 0.4); } const home = clamp(g.since / 0.42), up = (k: number) => 4 * k * (1 - k); B.set(h.x, 1.15, h.z).lerp(P, 0.14); A.lerpVectors(B, P, Math.max(0, home - 0.3)); A.y += up(Math.max(0, home - 0.3)); W.lerpVectors(B, P, home); W.y += up(home); this.beams.put(B_SHOT, A, W, HUE.ice, 0.22, BEAM.trail); this.marks.live(SHOT, MARK.glow, W.x, W.y, W.z, HUE.ice, 0.5, face, 0.7); this.sparks.one(W.x, W.y, W.z, rnd(-0.8, 0.8), rnd(-0.6, 1), rnd(-0.8, 0.8), rnd(0.2, 0.4), HUE.ice, 0.045, 0.03, 0, 4); } else this.homing = false;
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
      case 'dash': this.keep(); for (let i = 0; i < 3; i++) this.mist(h.x, h.z, -R.x * e.dir * rnd(0.6, 2), h.speed * 0.6, 0.13); this.drops(h.x, h.z, 7, 1.3, h.speed * 0.6, -R.x * e.dir * 1.4); break;
      case 'jump': this.keep(); if (v.at !== 'run') { s.dust(h.x, h.z, 8, 2.6, DUST, 0.28, 0.45, 0.2); break; } this.drops(h.x, h.z, 7, 1.3, h.speed * 0.5); for (let i = 0; i < 2; i++) this.mist(h.x, h.z, i ? 0.7 : -0.7, h.speed * 0.5, 0.13); break;
      case 'duck': this.keep(); break;
      case 'land': for (let i = 0; i < 14; i++) { const d = i % 2 ? 1 : -1; s.one(h.x + d * rnd(0.05, 0.2), 0.06, h.z + rnd(-0.1, 0.15), d * rnd(1.4, 3.4), rnd(0.7, 1.5), h.speed * 0.85 + rnd(-0.6, 0.8), rnd(0.16, 0.28), DROP, rnd(0.02, 0.034), 0.018, 0, 11); } for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; this.mist(h.x + Math.cos(a) * 0.2, h.z + Math.sin(a) * 0.15, Math.cos(a) * rnd(1.6, 2.8), h.speed * 0.75 + Math.sin(a) * rnd(1, 2), 0.22); } for (let i = 0; i < 12; i++) { const d = i % 2 ? 1 : -1; s.one(h.x + d * 0.14, 0.07, h.z - 0.05, d * rnd(0.8, 3), rnd(0.8, 2.6), h.speed * rnd(0.35, 0.8), rnd(0.2, 0.42), i % 3 ? HUE.gold : HUE.cream, 0.03, 0.026, 0, 9); } break;
      case 'shield': if (e.on) { this.keep(); P.copy(hero.guard); m.add(MARK.shock, P.x, P.y, P.z + h.speed * 0.08, HUE.ice, 0.2, { lie: face, from: 0.3, to: 0.95, near: 0.3 }); } break;
      case 'evade': this.evade(e.ask === 'shield', e.perfect, v, hero); break;
      case 'stumble': this.row = 0; P.set(h.x, 0.9 + h.y, h.z + 0.3); for (let i = 0; i < 5; i++) this.mist(h.x, h.z + 0.4, rnd(-1.6, 1.6), h.speed * 0.8, 0.2); s.burst(P, 8, 4, HUE.grey, 0.03, 0.3, 0.6, 0, 0.8); if (v.at === 'run') this.dizzy = 0; else this.stars5(P, 3, 1.6, 0.15); break;
      case 'ignite': this.blaze.ignite(); this.swirl.gain(0.45); this.lightning(0.3); break;
      case 'cool': this.blaze.cool(hero, h.speed); break;
      case 'clank': { let o = null as Thing | null; for (const x of v.things) if (x.id === e.id) o = x; if (!o) break; P.copy(hero.tip); this.strikes.cut(P, 0.6, 0.4, HUE.grey, 0.12); s.burst(P, 7, 4, HUE.grey, 0.026, 0.24, 0.4, 0, 0.8); break; }
      case 'missed': this.row = 0; if (v.at === 'run') this.dip = Math.max(this.dip, 0.3); if (e.kind === 'puff') { P.set(h.x, 1, h.z + 0.5); s.burst(P, 20, 6, PALE, 0.045, 0.45, 0.3, 0, 0.8); } break;
      case 'slash': if (v.at === 'run') { this.edge.begin(); this.stroke = 0; } break;
      case 'cut': this.cut(e, v, rigs); break;
      case 'lamp': if (!this.holds) this.home(e.index, v, rigs); break;
      case 'clang': { const rig = rigs.recruit(e.id); if (!rig) break; rig.point('chest', P); P.lerp(Q.set(h.x, 1.25, h.z), 0.3); m.add(MARK.star, P.x, P.y, P.z, HUE.grey, 0.17, { lie: face, from: 0.5, near: 0.5, par: 7 }); m.add(MARK.shield, P.x, P.y, P.z, HUE.grey, 0.32, { lie: face, from: 0.4, to: 0.8, near: 0.4 }); s.burst(P, 14, 6, HUE.white, 0.035, 0.35, 0.4, -F.x * 0.7, -F.z * 0.7); break; }
      case 'open': { const rig = rigs.recruit(e.id); if (!rig) break; rig.point('head', P); for (let i = 0; i < 6; i++) s.one(P.x, P.y, P.z, rnd(-2, 2), rnd(0.8, 2.2), rnd(-1, 1), rnd(0.4, 0.8), HUE.grey, 0.3, 0, 1, -0.4); break; }
      case 'hit': this.hit(e, v, rigs); break;
      case 'ready': this.swirl.gain(0.65); if (v.at !== 'run') this.rippled = 0; this.burstUp(h.x, h.z, v.at === 'run' ? 12 : 26); m.add(MARK.ray, h.x, 2.6, h.z, HUE.ice, 0.7, { lie: stand, from: 2.6 }); this.lightning(0.4); break;
      case 'raise': this.swirl.gain(0.25); m.add(MARK.shock, h.x, 0.07, h.z, HUE.ice, 0.4, { lie: floor, from: 0.4, to: 3, par: 1.4 }); this.burstUp(h.x, h.z, 16); break;
      case 'special': this.special = 0; break;
      case 'hurt': P.set(h.x, 1.05, h.z); m.add(MARK.star, P.x, P.y, P.z, HUE.deep, 0.22, { lie: face, from: 1.05, near: 0.6, par: 9 }); s.burst(P, 18, 7, HUE.deep, 0.05, 0.5, 0.4); s.flakes(P, 9, 3.6, RED, 0.12, 1.1, 8); s.dust(h.x, h.z, 9, 3, DUST, 0.4, 0.6, 0.3); this.dip = 1; break;
      case 'beaten': { const rig = rigs.recruit(e.id), g = find(v, e.id); if (!g || !rig) break; rig.point('chest', P); m.add(MARK.shock, g.x, 0.07, g.z, HUE.ice, 0.45, { lie: floor, from: 0.5, to: 2.8 }); s.flakes(P, 14, 6.5, ARMOUR[g.kind], 0.1, 1.3, 11); s.burst(P, 26, 10, HUE.ice, 0.055, 0.7, 0.4); this.stars5(P, 4, 2.8); break; }
      case 'won': m.add(MARK.shock, h.x, 0.07, h.z, HUE.ice, 0.7, { lie: floor, from: 0.5, to: 4 }); this.burstUp(h.x, h.z, 24); this.won = 0.5; break;
    }
  }
  private burstUp(x: number, z: number, n: number) { for (let i = 0; i < n; i++) { const a = i / n * TAU, r = rnd(0.5, 1); this.sparks.one(x + Math.sin(a) * r, rnd(0.1, 0.6), z + Math.cos(a) * r, Math.sin(a) * 0.8, rnd(2, 5), Math.cos(a) * 0.8, rnd(0.5, 0.9), i % 3 ? HUE.ice : HUE.white, rnd(0.05, 0.1), 0, 3, 1.5); } }
  private evade(shield: boolean, perfect: boolean, v: RoadView, hero: RoadHeroRig) {
    const h = v.hero, m = this.marks, s = this.sparks, go = h.speed * 0.12;
    if (shield) { P.copy(hero.guard); P.z += go; m.add(MARK.shield, P.x, P.y, P.z, HUE.ice, 0.5, { lie: face, from: 0.9, to: perfect ? 1.7 : 1.3, near: 0.5 }); m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.15, { lie: face, from: 0.75, near: 0.6, par: 9 }); s.burst(P, 22, 7, HUE.gold, 0.045, 0.4, 0.4, F.x * 0.6, F.z * 0.9); s.burst(P, 12, 5, HUE.ice, 0.045, 0.4, 0.3, 0, 0.8); this.lightning(0.35); if (perfect) this.rippled = 0; return; }
    if (v.at === 'run') { if (perfect) { for (let i = 0; i < 7; i++) s.one(h.x + rnd(-0.4, 0.4), 0.5 + h.y + rnd(0, 0.8), h.z, rnd(-0.6, 0.6), rnd(0.6, 1.8), h.speed * 0.9, rnd(0.25, 0.45), i % 2 ? HUE.ice : HUE.white, rnd(0.03, 0.05), 0, 3, 1); } return; }
    if (!perfect) { m.add(MARK.shock, h.x, 0.07, h.z + go, HUE.ice, 0.3, { lie: floor, from: 0.5, to: 1.4 }); return; }
    if (this.echo) { this.echo.root.position.z = (this.ride - this.kept) * 0.9; this.echo.show(false, 0.36); } this.rippled = 0; this.dip = 0.8; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; s.one(h.x, 1 + h.y, h.z, Math.cos(a) * 4, Math.sin(a) * 4, h.speed * 1.4, rnd(0.35, 0.6), i % 2 ? HUE.ice : HUE.white, 0.06, 0, 3, 0); }
  }
  /** The rules have struck: the row is counted, the ball of light comes with `lamp`; what is seen of the blow waits for the blade. */
  private cut(e: Extract<RoadEvent, { type: 'cut' }>, v: RoadView, rigs: FxRigs) {
    let o = null as Thing | null; for (const x of v.things) if (x.id === e.id) o = x; if (!o) return; if (v.now < this.due.at && this.due.at < Infinity) this.contact(v, rigs); const flyer = e.kind === 'dragon', d = this.due;
    if (e.kind === 'pup' && v.hero.fire > 0 && e.nth === 1) this.blaze.launch(o, e.of, e.degrees, v); if (this.cutAge > 3) this.row = 0; this.row = Math.min(9, this.row + 1); this.cutAge = 0; this.cutN = 1; this.chain = -1;
    if (flyer) rigs.flyer.point('lantern', P); else P.set(o.x, o.y - (e.kind === 'puff' ? 0.1 : 0.35), o.z - 0.2); this.last[0].copy(P); this.off = 0; if (flyer && e.nth === 2) { rigs.flyer.point('body', W); this.off = W.x > -0.3 ? -1 : 1; } if (!flyer) P.set(o.x, o.y + (e.kind === 'puff' ? 0.15 : 0.15), o.z - 0.45);
    d.at = v.now + CONTACT; d.id = e.id; d.kind = e.kind; d.degrees = e.degrees; d.row = clamp(this.row, 1, 4); d.last = e.kind === 'pup' && e.nth === e.of && e.of > 1 && this.row >= e.of; d.great = flyer && e.nth === e.of; d.hot = v.hero.fire > 0 && !flyer; d.p.copy(P); if (flyer && e.nth === e.of && (rigs.flyer as Freed).freed !== undefined) this.holds = true;
  }
  /** The blade is in the flyer: a small sharp crescent on him alone, along the true way of the blade, a few warm shards and fine sparks, a breath of dust. From hit to hit in a row a little richer, the last one of a streak is a feast of half a second. */
  private contact(v: RoadView, rigs: FxRigs) {
    const d = this.due, h = v.hero, s = this.sparks, flyer = d.kind === 'dragon', web = d.kind === 'puff', row = d.row, tint = STREAK[row - 1], c = rigs.camera; d.at = Infinity; P.copy(d.p); if (flyer) { rigs.flyer.point('body', P); P.z -= 0.5; }
    // the way in the picture: the outer half of the blade, a step before and now; without a movement the player's own direction
    c.updateMatrixWorld(); Q.copy(this.mid).add(rigs.hero.root.position); W.copy(Q).sub(this.went); O.copy(P).project(c); Q.project(c); W.project(c); let x = (Q.x - W.x) * c.aspect, y = Q.y - W.y; const l = Math.hypot(x, y); if (l > 0.01) { x /= l; y /= l; } else { x = Math.cos(d.degrees * RAD); y = Math.sin(d.degrees * RAD); }
    W.copy(rigs.hero.hilt).project(c); const flip = x * (O.y - W.y) - y * (O.x - W.x) * c.aspect < 0 ? -1 : 1, angle = Math.atan2(y, x), wx = -x, wy = y;
    if (d.hot) this.blaze.pop(P, web ? 1.7 : 1.35, h.speed * 0.8); this.impacts.hit(P, angle, d.great ? 3.2 : flyer ? 2.6 : (web ? 1.55 : 1.0 + 0.1 * row) * (d.hot ? 1.1 : 1), flyer || d.hot ? HUE.gold : tint, flyer || d.hot ? EMBER : SEA, flyer ? 0.36 : 0.24, h.speed * (flyer ? 1 : 0.85)); if (d.last || d.great) this.swirl.gain(0.4);
    if (flyer) this.hung = v.now + 190; this.strikes.cut(P, angle, d.great ? 3.2 : flyer ? 2.6 : web ? 1.3 : 0.92 + 0.07 * row, flyer ? HUE.gold : tint, flyer ? 0.17 : 0.14, flip); if (d.great) this.street(P.z, rigs.town, v.lamps.length); this.strikes.shards(P, angle, d.great ? 3 : flyer ? 2.4 : web ? 1 : 0.72 + 0.05 * row, tint, rnd()); this.pulse = Math.max(this.pulse, 0.25 + 0.08 * row);
    const n = flyer ? 14 : web ? 11 : 5 + row; for (let i = 0; i < n; i++) { const q = rnd(4, flyer ? 11 : 8.5); s.one(P.x, P.y, P.z, wx * q + rnd(-1.3, 1.3), wy * q + rnd(-1.1, 1.5), h.speed * rnd(0.8, 1.2), rnd(0.12, 0.2), i % 3 ? tint : HUE.white, 0.026, 0.026, 0, 5); }
    if (flyer) this.great(P, angle, wx, wy, d.great, h.speed);
    else { for (let i = 0; i < 7 + 2 * row; i++) s.one(P.x, P.y, P.z, wx * rnd(1, 5) + rnd(-2.4, 2.4), rnd(0.8, 4.4), h.speed * rnd(0.5, 1.1), rnd(0.5, 0.85), i % 3 ? SCALE : BRONZE, rnd(0.06, 0.11), 0, 2, 11); }
    for (let i = 0; i < 2; i++) s.one(P.x, P.y - 0.1, P.z + 0.2, wx * rnd(1, 2.5), rnd(0.2, 0.8), h.speed, 0.2, MIST, 0.13, 0, 1, 0);
    if (d.last) for (let i = 0; i < 12; i++) { const b = (i + rnd()) / 12 * TAU; s.one(P.x, P.y + 0.1, P.z, Math.cos(b) * rnd(1.2, 2.8), rnd(2, 4.2), h.speed + Math.sin(b) * 1.5, rnd(0.35, 0.55), STREAK[i % 4], rnd(0.045, 0.075), 0, 3, 5); }
    if (flyer) this.lightning(d.great ? 0.6 : 0.32);
  }
  /** The great dragon is struck: gold along the cut, bronze and scales fly, a short ring; his chest is open for a moment. */
  private great(p: Vector3, angle: number, wx: number, wy: number, last: boolean, speed: number) {
    const s = this.sparks, big = last ? 1.35 : 1; this.wound = 0; this.woundN = last ? 3 : 1;
    for (let i = 0; i < 46 * big; i++) { const q = rnd(4, 15), a = rnd(TAU); s.one(p.x + rnd(-0.3, 0.3), p.y + rnd(-0.3, 0.3), p.z - 0.2, wx * q + Math.cos(a) * rnd(5), wy * q + Math.sin(a) * rnd(5) + 1.5, speed + rnd(-5, 3), rnd(0.35, 0.8), i % 4 === 0 ? HUE.cream : i % 2 ? HUE.gold : BRONZE, rnd(0.05, 0.085), 0.034, 0, 10); }
    for (let i = 0; i < 8 * big; i++) { const a = rnd(TAU), q = rnd(1.5, 6); s.one(p.x, p.y, p.z, Math.cos(a) * q + wx * 2, Math.sin(a) * q * 0.7 + 3, speed + rnd(-2, 2.5), rnd(0.8, 1.3), i % 2 ? SCALE : BRONZE, rnd(0.09, 0.16), 0, 2, 11); }
    for (let i = 0; i < 18; i++) { const a = rnd(TAU), q = rnd(2, 7); s.one(p.x, p.y - 0.2, p.z - 0.3, Math.cos(a) * q, Math.sin(a) * q + 1, speed + rnd(-3, 2), rnd(0.5, 0.95), i % 3 ? HUE.ice : HUE.white, rnd(0.07, 0.12), 0, 3, 1); }
  }
  /** Light streams out of his chest: long after the last blow, until it is free. All of it stays on him, wherever he flies. */
  private bleed(v: RoadView, rigs: FxRigs, dt: number) {
    const last = this.woundN === 3, long = last ? 1.35 : 0.85; if (this.wound >= long) return; if (dt > 0) this.wound += dt; const w = this.wound, f = clamp(1 - w / long), t = this.time.value, m = this.marks; rigs.flyer.point('lantern', P); rigs.flyer.point('body', Q); if (P.z < v.hero.z) return;
    /* from then on his own ball of light is seen */ const k = Math.min(1, w * 14) * (last ? clamp((0.5 - w) / 0.25) : f ** 0.7), beat = 0.9 + 0.1 * Math.sin(t * 43); m.live(W_GLOW, MARK.glow, P.x, P.y, P.z, HUE.ice, 1 - Math.sqrt(k), face, 2.6 * beat * (last ? 1.3 : 1), 0.9); m.live(W_CORE, MARK.glow, P.x, P.y, P.z, HUE.white, 1 - Math.sqrt(k * 0.9), face, 1.0 * beat, 1);
    if (w < 0.24) m.live(W_STAR, MARK.star, Q.x, Q.y, Q.z, HUE.cream, w / 0.24, face, last ? 3.1 : 2.4, 1.2, 0.3, 13); if (w < 0.36) m.live(W_RING, MARK.shock, Q.x, Q.y, Q.z, HUE.gold, w / 0.36, face, (last ? 4.2 : 3.2) * (0.25 + 0.75 * (1 - (1 - w / 0.36) ** 3)), 0.8, 0, 0.8);
    for (let i = 0; i < RAYS; i++) { const a = i / RAYS * TAU + t * 0.8 + Math.sin(i * 7.7) * 0.4, l = (2.1 + 1.5 * Math.abs(Math.sin(i * 3.1 + t * 5))) * (last ? 1.5 : 1.1) * Math.min(1, w * 9); B.set(P.x + Math.cos(a) * l, P.y + Math.sin(a) * l, P.z - 0.6 - 0.8 * Math.abs(Math.sin(i * 5.3))); this.beams.put(B_RAYS + i, B, P, HUE.ice, 0.5 * k, BEAM.trail, 1, 0.8); }
    if (k > 0 && rnd() < dt * 45) this.sparks.one(P.x, P.y, P.z, rnd(-2.5, 2.5), rnd(-1, 3), v.hero.speed + rnd(-1, 1), rnd(0.5, 0.9), HUE.ice, rnd(0.07, 0.12), 0, 3, -0.5);
    if (last) { this.gave.copy(P); this.gaveAt = t; this.sweep = t + 5; }
  }
  private hit(e: Extract<RoadEvent, { type: 'hit' }>, v: RoadView, rigs: FxRigs) {
    const g = find(v, e.id), rig = rigs.recruit(e.id); if (!g || !rig) return; const h = v.hero, m = this.marks, s = this.sparks, d = Math.max(1.3, Math.hypot(g.x - h.x, g.z - h.z)), arm = ARMOUR[g.kind], deg = h.degrees * RAD, end = g.needs <= 0;
    F.set(g.x - h.x, 0, g.z - h.z).normalize(); R.set(-F.z, 0, F.x); rig.point('chest', P); P.addScaledVector(F, -0.35); this.ring.hit(); this.cutAge = 0; this.cutN = 1; this.last[0].copy(P);
    if (e.special) {
      this.landed = 0; this.wait = 0.5; this.slit.set(g.x - F.x * 0.5, 0, g.z - F.z * 0.5); m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.3, { lie: face, from: 1.9, near: 0.9, par: 14 }); m.add(MARK.crack, g.x, 0.07, g.z, HUE.ice, 1.8, { lie: floor, from: 2.6, to: 3.2 }); m.add(MARK.shock, g.x, 0.07, g.z, HUE.ice, 0.75, { lie: floor, from: 0.8, to: 7, par: 1.8 }); m.add(MARK.shock, g.x, 0.07, g.z, HUE.white, 0.55, { lie: floor, from: 0.5, to: 4.6 }, 0.09);
      for (const k of [1, -1]) { W.copy(UP).multiplyScalar(-1).addScaledVector(R, 0.5 * k).normalize(); Q.set(h.x, 1.3, h.z - this.ride); this.cuts.add(Q, F, W, d + 0.8, 1.5, 1.35, 0.5, HUE.ice, BLUE, NIGHT, 1.4, 0.4); }
      s.burst(P, 60, 12, HUE.ice, 0.065, 0.9, 0.35); s.burst(P, 22, 9, HUE.white, 0.055, 0.6, 0.6); s.flakes(P, 20, 7.5, STEEL, 0.1, 1.4, 11); s.flakes(P, 8, 6, arm, 0.1, 1.2, 11); s.dust(g.x, g.z, 22, 7.5, DUST, 0.6, 0.9, 0.6); for (let i = 1; i < 8; i++) { const q = i * 0.8; s.one(h.x + F.x * q, 0.1, h.z + F.z * q, rnd(-1, 1), rnd(4, 9), rnd(-1, 1), 0.7, HUE.ice, 0.09, 0.03, 0, 8); } this.lightning(1.1); return;
    }
    if (g.hurt.by === 'return') { this.lined = 9; m.add(MARK.star, P.x, P.y + 0.4, P.z, HUE.ice, 0.22, { lie: face, from: 1.2, near: 0.7, par: 9 }); m.add(MARK.shock, P.x, P.y + 0.4, P.z, HUE.ice, 0.3, { lie: face, from: 0.3, to: 1.6 }); P.y += 0.4; s.burst(P, 26, 7, HUE.ice, 0.055, 0.55, 0.5); s.flakes(P, 8, 5, arm, 0.09, 0.9, 13); this.lightning(0.35); return; }   // his own shot: no blade was there
    const size = end ? 1.35 : 0.95; W.copy(R).multiplyScalar(Math.cos(deg)).addScaledVector(UP, Math.sin(deg)).normalize(); Q.set(h.x, P.y - 0.5, h.z - this.ride); A.copy(F).addScaledVector(UP, 0.4).normalize(); this.cuts.add(Q, A, W, d + 0.35 * size, 0.5 + 0.45 * size, 0.85 + 0.35 * size, 0.26 + 0.07 * size, HUE.ice, BLUE, NIGHT, 0.4, 0.15);
    Q.copy(P).project(rigs.camera); W.add(P).project(rigs.camera); this.impacts.hit(P, Math.atan2(W.y - Q.y, (W.x - Q.x) * rigs.camera.aspect), end ? 2.3 : 1.7, HUE.ice, SEA, end ? 0.34 : 0.26); W.copy(R).multiplyScalar(Math.cos(deg)).addScaledVector(UP, Math.sin(deg)).normalize(); this.lined = 0; this.lineA.copy(P).addScaledVector(W, -1.9 * size); this.lineB.copy(P).addScaledVector(W, 1.9 * size); m.add(MARK.star, P.x, P.y, P.z, HUE.ice, 0.18, { lie: face, from: 0.95 * size, near: 0.7, par: 9 });
    for (let i = 0; i < 24 * size; i++) { const q = rnd(3, 10); s.one(P.x, P.y + rnd(-0.2, 0.2), P.z, W.x * q + F.x * rnd(-1, 3), W.y * q + rnd(-1.4, 2.4), W.z * q + F.z * rnd(-1, 3), rnd(0.3, 0.6), i % 3 ? HUE.ice : HUE.white, 0.05, 0.032, 0, 7); } s.flakes(P, end ? 12 : 6, 5, arm, 0.09, 0.9, 13); this.lightning(end ? 0.75 : 0.45);
    if (end) { this.wait = 0.3; s.dust(g.x, g.z, 12, 4.5, DUST, 0.42, 0.65, 0.4); }
  }
}
function find(v: RoadView, id: number) { for (const g of v.recruits) if (g.id === id) return g; return null; }
export type { Object3D };
