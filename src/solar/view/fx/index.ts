/**
 * All the light of the fight with the Sun Dragon. Fire comes at you, blue is yours. What lasts is drawn from the view, so any moment can be shown alone; events add what bursts.
 * Everything comes from pools made once: signs (signs.ts), the great fire and what is sucked in before it (breath.ts), the jet along the floor (scythe.ts), waves and the epic blade (hazards.ts), suns and the cloak of the dive (suns.ts), impacts and burning floor (blast.ts),
 * the burning sword (blade.ts), burning air (ribbon.ts), and the instanced pools of level 4 (marks, aiming lines, sparks). What happens on his body when he is struck is in wounds.ts.
 * What burns begins at the moment of the rules, never earlier than a short flight (LEAD) that arrives in time, and is as wide and high as they say.
 */
import { Group, Mesh, PlaneGeometry, Vector3 } from 'three';
import { ARENA, DIVE, HERO, JET, SWEEP_Y } from '../../frame.ts';
import { ATTACK } from '../../sim/tuning.ts';
import type { AttackId, DragonRig, SolarEvent, SolarFx, SolarRigs, SolarView } from '../../types.ts';
import { Arcs } from './arcs.ts';
import { clamp, damp, ease, HUE, lerp, light, RAD, rnd, TAU, u, type U } from '../../../comun/fx/glsl.ts';
import { fading, GUIDE } from '../../../comun/fx/guides.ts';
import { LIE, MARK, Marks } from '../../../comun/fx/marks.ts';
import { Sparks } from '../../../comun/fx/sparks.ts';
import { Blast, Craters, Halos, Stones } from './blast.ts';
import { Burning, FireSlash } from './blade.ts';
import { Draught, FLOW, Jet, POCKET, WING } from './breath.ts';
import { Travellers } from './hazards.ts';
import { Ribbon } from './ribbon.ts';
import { FROM, Scythe } from './scythe.ts';
import { Signs } from './signs.ts';
import { Cloak, Sun } from './suns.ts';

type FxRigs = SolarRigs;
const { floor, face, stand } = LIE;
/** Places of the live marks. */
const UNDER = 6, STUN = 12, AIM = 17, READY = 18, SLASH = 19, TIP = 20;
/** Size of the balls of light that sit on the boss himself. */
const BALL = 0.85;
/** Seconds: the tip of the great fire is on its way before the moment of the rules; so quickly it ends. The same for the jet along the floor. */
const LEAD = 0.2, SHUT = 30, POUR = 0.16;
/** A sun falls from so far behind and so high above its circle; radius of its ball, of the small ones. */
const FALL = { back: 13, high: 12.5, ball: 0.62, long: 6 } as const, SMALL = { ball: 0.34, long: 3 } as const;
/** Edge of the picture: warm when hurt, cool in slow time, lines that run outwards at speed. Drawn only while it is seen. */
const EDGE_V = 'varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }';
const EDGE_F = `varying vec2 p; uniform float hurt, cool, rush, time; void main() { float r = length(p * vec2(.86, .92)), e = smoothstep(.62, 1.3, r), a = atan(p.y, p.x) / TAU; vec4 o = vec4(0.);
  over(o, vec3(1., .30, .16), e * .62 * hurt); over(o, vec3(.20, .62, 1.), e * .42 * cool); if (rush > 0.) { float n = hash(floor(a * 90.) + floor(time * 24.) * 3.); over(o, vec3(.88, .98, 1.), rush * .55 * step(.72, n) * smoothstep(.75 + .3 * n, 1.25, r) * smoothstep(.5, .2, abs(fract(a * 90.) - .5))); } gl_FragColor = o; }`;

/** While he breathes in, the light of the world goes to him: dark towards the edges, streaks towards his mouth. Under all signs. */
const DUSK_F = `varying vec2 p; uniform vec2 focus; uniform float dusk, wide, time; void main() { vec2 e = (p - focus) * vec2(wide, 1.); float r = length(e), a = atan(e.y, e.x) / TAU, n = n2(vec2(a * 46., r * 1.3 + time * 3.2)) * .6 + n2(vec2(a * 17. + 9., r * .7 + time * 2.)) * .6; vec4 o = vec4(0.);
  over(o, vec3(.10, .03, .12), dusk * (.62 * smoothstep(.12, 1.25, r))); over(o, vec3(1., .62, .20), dusk * .34 * smoothstep(.66, .95, n) * smoothstep(.10, .30, r) * smoothstep(1.7, .5, r)); add(o, vec3(1., .55, .15), dusk * .30 * exp(-r * 5.)); gl_FragColor = o; }`;

export class Fx implements SolarFx {
  readonly root = new Group(); readonly time = u(0);
  readonly signs = new Signs(this.time); readonly marks = new Marks(this.time); readonly arcs = new Arcs(this.time); readonly sparks = new Sparks(this.time, 900); readonly travel = new Travellers(this.time);
  private readonly jet = new Jet(); private readonly draught = new Draught(); private readonly scythe = new Scythe(); private readonly cloak = new Cloak(); private readonly suns = Array.from({ length: 5 }, () => new Sun()); private readonly blasts = Array.from({ length: 4 }, () => new Blast());
  private readonly stones = new Stones(this.time); private readonly craters = new Craters(this.time); private readonly halos = new Halos(28); private readonly burning = new Burning(); private readonly fireSlash = new FireSlash();
  /** tail, two wing tips, claw, two that climb onto the sword */
  private readonly ribbons = Array.from({ length: 6 }, () => new Ribbon());
  private readonly edge: Mesh; private readonly eu: U = { hurt: u(0), cool: u(0), rush: u(0), time: this.time }; private readonly dusk: Mesh; private readonly du: U = { focus: u({ x: 0, y: 0 }), dusk: u(0), wide: u(1.78), time: this.time };
  private readonly a = new Vector3(); private readonly b = new Vector3(); private readonly c = new Vector3(); private readonly d = new Vector3(); private readonly tip = new Vector3(); private readonly side = new Vector3(); private readonly glowAt = new Vector3();
  private slashAge = 9; private slashN = 1; private slashTurn = 0; private slashHot = false; private readonly slashAt = new Vector3(); private stuckAt = 0; private done = false; private fell = false; private readonly beatAt = new Float32Array(8); private puff = 0; private ghosts = 0; private ghostWait = 0; private readonly seen = new Set<number>();
  /** The fire of the breath: how far it is, where it ends, whether somebody holds it. */
  private readonly fire = { on: false, front: 0, tail: -1, dir: 0, lat: 0, spared: false, len: 6 }; private readonly reap = { on: false, dir: 0, power: 0, way: 1, front: 0 };
  /** The dive: where he was, his way, how much he burns. */
  private readonly dive = { x: 0, y: 0, z: 0, power: 0 }; private readonly way = new Vector3(0, 0, 1); private flare = 0; private flareReach = 5; private readonly flareAt = new Vector3(); private used = 0; private climb = 9; private rise = 9; private readonly riseAt = new Vector3(); private readonly stab = new Vector3();
  constructor() {
    this.edge = new Mesh(new PlaneGeometry(2, 2), light(this.eu, EDGE_V, EDGE_F, { depth: false })); this.edge.frustumCulled = false; this.edge.renderOrder = 20; this.edge.visible = false;
    this.dusk = new Mesh(new PlaneGeometry(2, 2), light(this.du, EDGE_V, DUSK_F, { depth: false })); this.dusk.frustumCulled = false; this.dusk.renderOrder = 0; this.dusk.visible = false;
    this.root.add(this.dusk, this.signs.root, this.travel.root, this.craters.mesh, this.stones.mesh, this.jet.volume.mesh, this.jet.embers, this.draught.mesh, this.scythe.volume.mesh, this.cloak.volume.mesh, ...this.suns.map((s) => s.volume.mesh), ...this.blasts.map((b) => b.volume.mesh), this.burning.volume.mesh, this.fireSlash.mesh, ...this.ribbons.map((r) => r.mesh), this.halos.mesh, this.marks.mesh, this.arcs.mesh, this.sparks.mesh, this.edge); this.root.name = 'fx';
  }
  reset() {
    this.signs.clear(); this.marks.clear(); this.arcs.clear(); this.sparks.clear(); this.travel.clear(); this.jet.off(); this.draught.mesh.visible = this.scythe.volume.mesh.visible = this.cloak.volume.mesh.visible = this.fireSlash.mesh.visible = false; for (const s of this.suns) s.off(); for (const b of this.blasts) b.reset(); this.stones.clear(); this.craters.clear(); this.burning.reset(); for (const r of this.ribbons) r.clear(); this.halos.begin(); this.halos.end();
    this.eu.hurt.value = this.eu.cool.value = this.eu.rush.value = this.du.dusk.value = 0; this.edge.visible = this.dusk.visible = false; this.slashAge = this.climb = this.rise = 9; this.ghosts = this.flare = 0; this.fire.on = this.reap.on = false; this.reap.power = this.dive.power = 0; this.seen.clear();
  }
  /** Shows one of everything, for compiling. */
  warm(on: boolean) { for (const c of this.root.children) if (c !== this.signs.root && c !== this.travel.root) c.visible = on; this.signs.warm(on); this.travel.warm(on); }

  /** dt: seconds of the fight (bent by slow motion), real: seconds of the player. */
  update(v: SolarView, events: readonly SolarEvent[], rigs: FxRigs, dt: number, real: number) {
    const t = this.time.value += dt; this.travel.begin(); this.halos.begin(); this.used = 0; this.flare = damp(this.flare, 0, 7, real);
    const parried = events.some(isParry); for (const e of events) if (!(parried && e.type === 'strike' && e.attack === 'claw')) this.event(e, v, rigs);
    this.signs.update(v, dt); this.breath(v, rigs, dt); this.reaping(v, rigs, dt); this.diving(v, rigs, dt); this.hazards(v, rigs, dt); this.lasting(v, rigs, dt); this.sword(v, rigs, dt);
    for (let i = this.used; i < this.suns.length; i++) this.suns[i].off();
    for (const b of this.blasts) { b.update(t, dt, rigs.hero.root.position); if (b.left > 0) { this.halos.add(b.at, b.big * 2.2, 0.5 * b.left * b.left, 0.75); this.glow(rigs, b.at, 1.6 * b.left * Math.min(1.4, b.big / 1.8), b.big * 3); } }
    if (this.flare > 0.03) this.glow(rigs, this.flareAt, this.flare, this.flareReach);
    this.travel.end(real); for (const r of this.ribbons) r.update(t);
    const eu = this.eu; eu.hurt.value = damp(eu.hurt.value, 0, 2.6, real); eu.cool.value = damp(eu.cool.value, v.state === 'fight' && v.pace > 0.02 && v.pace < 0.8 ? 1 : 0, 9, real); const h = v.hero.act; eu.rush.value = damp(eu.rush.value, h === 'dash' ? 0.65 : h === 'epic' ? 1 : 0, 10, real); this.edge.visible = eu.hurt.value + eu.cool.value + eu.rush.value > 0.02;
    this.fireSlash.flush(); this.halos.end(); this.stones.flush(); this.craters.flush(); this.marks.flush(); this.arcs.flush(); this.sparks.flush();
  }
  private glow(r: FxRigs, at: Vector3, power: number, reach: number) { r.arena.glow(this.glowAt.copy(at).setY(Math.max(0.5, at.y)), power, reach); }
  /** A beat of light that dies away. */
  private light(at: Vector3, power: number, reach = 6) { if (power < this.flare) return; this.flare = power; this.flareReach = reach; this.flareAt.copy(at); }
  private blast(x: number, y: number, z: number, big: number, life?: number) { let best = this.blasts[0]; for (const b of this.blasts) if (b.left < best.left) best = b; best.start(x, y, z, big, life); }

  // ───────────────────────── the great fire
  private breath(v: SolarView, r: FxRigs, dt: number) {
    const A = v.boss.attack?.id === 'breath' ? v.boss.attack : null, F = this.fire, B = v.boss, H = v.hero, t = this.time.value, P = r.hero.root.position; let pull = 0;
    if (A?.stage === 'warn') { pull = ease(A.k * 2.2) * (0.55 + 0.45 * A.k) * clamp((A.left - LEAD * 0.4) / 0.1); F.dir = A.dir; }
    const mouth = r.boss.point('mouth', this.a);
    this.draught.set(mouth, B.x, B.z, pull, t);
    this.du.dusk.value = damp(this.du.dusk.value, pull, pull > this.du.dusk.value ? 6 : 16, dt); this.dusk.visible = this.du.dusk.value > 0.02;
    if (this.dusk.visible) { this.b.copy(mouth).project(r.camera); this.du.focus.value.x = clamp(this.b.x, -1.2, 1.2); this.du.focus.value.y = clamp(this.b.y, -1.2, 1.2); this.du.wide.value = r.camera.aspect; }
    if (pull > 0) {
      const p = 0.8 + 0.2 * Math.sin(t * 31); this.halos.add(mouth, (0.5 + 1.5 * pull) * p, 0.9 * pull, 0.4 + 0.6 * A!.k); r.boss.point('core', this.b); for (let i = 1; i < 4; i++) { const c = i / 4; this.c.lerpVectors(this.b, mouth, c); this.halos.add(this.c, 0.9, 0.5 * ease((A!.k - 0.2 - 0.4 * c) / 0.2), 0.6); }
      this.glow(r, mouth, 0.7 * pull * p, 5); if (this.every(7, 0.05, dt)) { const w = rnd(TAU), d = rnd(4, 9), x = B.x + Math.sin(w) * d, z = B.z + Math.cos(w) * d; this.sparks.one(x, 0.2, z, (mouth.x - x) * 1.6, rnd(1, 2.4), (mouth.z - z) * 1.6, 0.7, HUE.dust, 0.55, 0, 1, -1.5); }
    }
    // Where it goes: along the lane; a hero who stands in it is what it is aimed at.
    const s = Math.sin(F.dir), c = Math.cos(F.dir), hx = P.x - B.x, hz = P.z - B.z, along = hx * s + hz * c, lat = hx * c - hz * s, inWay = along > 1 && Math.abs(lat) < JET + ATTACK.body;
    if (A?.stage === 'warn' && A.left < LEAD) { if (!F.on) { F.on = true; F.tail = -1; F.spared = false; F.lat = inWay ? clamp(lat, -0.7, 0.7) : 0; this.muzzle(mouth, s, c, 2.2); } F.front = F.len * (1 - A.left / LEAD); }
    else if (A?.stage === 'hit') { if (!F.on) { F.on = true; F.tail = -1; F.spared = false; F.front = F.len; } F.front = Math.max(F.front, F.len) + FLOW * 1.2 * dt; if (A.blocked) F.spared = true; if (A.left < 0.08) F.tail = Math.max(0, F.tail) + SHUT * dt; }
    else if (F.on) { F.front += FLOW * dt; F.tail = Math.max(0, F.tail) + SHUT * dt; if (F.tail > F.len + 9) F.on = false; }
    if (!F.on) { this.jet.off(); if (A?.stage === 'warn') F.len = Math.max(2.5, Math.hypot(B.x + s * clamp(along, 4.4, 9) - mouth.x, B.z + c * clamp(along, 4.4, 9) - mouth.z)); return; }
    F.lat = damp(F.lat, inWay ? clamp(lat, -0.7, 0.7) : 0, 8, dt); const reach = inWay ? clamp(along, 3.2, 11) : HERO.ring, tx = B.x + s * reach + c * F.lat, tz = B.z + c * reach - s * F.lat, dx = tx - mouth.x, dz = tz - mouth.z, len = F.len = Math.max(2, Math.hypot(dx, dz)), X = dx / len, Z = dz / len;
    const held = inWay && (F.spared || H.shield.on), hurt = inWay && !held, past = hurt ? 3.2 : Math.max(2.5, rim(tx, tz, X, Z) + 0.6);
    this.jet.set(mouth, X, Z, len, past, inWay ? 1.05 : 0.35, F.front, F.tail, P, inWay, held, t, dt);
    const lit = clamp(1 - (F.tail - 1) / len), flick = 0.9 + 0.07 * Math.sin(t * 47) + 0.05 * Math.sin(t * 71), there = F.front >= len - 0.5 && F.tail < len;
    if (F.tail < 1) this.halos.add(mouth, 1.3 * flick, 0.8, 0.9);
    const m = Math.min(F.front, held ? len - 1.2 : len * 0.9); this.b.set(mouth.x + X * m, 1, mouth.z + Z * m); this.glow(r, this.b, 1.7 * lit * flick, 8);
    if (held && there) {
      // It breaks on the shield: light, sparks to both sides, ripples.
      const g = this.b.set(P.x - X * POCKET, P.y + 1.15, P.z - Z * POCKET); this.halos.add(g, 1.5 * flick, 0.55, 0.9); if (this.every(6, 0.2, dt)) { const q = r.hero.guard; this.marks.add(MARK.shield, q.x, q.y, q.z, HUE.ice, 0.4, { lie: face, from: 0.8, to: 1.9, near: 0.8 }); }
      if (this.every(5, 0.012, dt)) { const e = rnd() < 0.5 ? -1 : 1; this.sparks.one(g.x + rnd(-0.3, 0.3), g.y + rnd(-0.6, 0.5), g.z + rnd(-0.3, 0.3), Z * e * rnd(4, 10) + X * rnd(3), rnd(-1, 5), -X * e * rnd(4, 10) + Z * rnd(3), rnd(0.3, 0.6), rnd() < 0.2 ? HUE.ice : HUE.gold, 0.045, 0.03, 0, 7); }
      for (const e of SIDES) { this.c.set(P.x + Z * e * 2.6 + X * WING * 0.3, 0.9, P.z - X * e * 2.6 + Z * WING * 0.3); this.halos.add(this.c, 1.6, 0.18, 0.4); }
    } else if (there && this.every(5, 0.02, dt)) { const d = rnd(0, past); this.sparks.one(tx + X * d + Z * rnd(-1, 1), 0.3, tz + Z * d - X * rnd(-1, 1), X * rnd(3, 9) + rnd(-3, 3), rnd(1, 4), Z * rnd(3, 9) + rnd(-3, 3), rnd(0.3, 0.7), HUE.gold, 0.045, 0.03, 0, 5); }
  }

  // ───────────────────────── the jet along the floor
  private reaping(v: SolarView, r: FxRigs, dt: number) {
    const A = v.boss.attack?.id === 'scythe' ? v.boss.attack : null, R = this.reap, B = v.boss, t = this.time.value, far = Math.max(8, ARENA.floor - Math.hypot(B.x, B.z) * 0.5); if (A) R.dir = A.dir;
    if (A?.stage === 'warn') { R.way = A.side === 'R' ? -1 : 1; const k = ease(A.k * 1.4), m = r.boss.point('mouth', this.a); if (A.left > POUR) { this.halos.add(m, 0.5 + 0.9 * k, 0.8 * k, 0.5 + 0.4 * k); if (this.every(7, 0.03, dt)) this.gather(m, 2.4, HUE.gold); } else { if (!R.on) { R.on = true; R.front = 0; this.muzzle(m, Math.sin(A.dir), Math.cos(A.dir), 1.4); } R.front = far * (1 - A.left / POUR); } R.power = R.on ? 1 : 0; }
    else if (A?.stage === 'hit') { if (!R.on) { R.on = true; R.way = A.side === 'R' ? -1 : 1; } R.front = far; R.power = 1; }
    else if (R.on) { R.power -= dt / 0.16; if (R.power <= 0) R.on = false; }
    const m = r.boss.point('mouth', this.a), from = clamp((m.x - B.x) * Math.sin(R.dir) + (m.z - B.z) * Math.cos(R.dir) + 0.5 * m.y - 0.3, FROM, 6); this.scythe.set(R.on, m, B.x, B.z, R.dir, R.way, from, far, R.front + 1.5, clamp(R.power), t); if (!R.on) return;
    const s = Math.sin(R.dir), c = Math.cos(R.dir);
    this.halos.add(m, 1, 0.7 * R.power, 0.85); this.b.set(B.x + s * 6, 0.6, B.z + c * 6); this.glow(r, this.b, 1.5 * R.power, 7); this.b.set(B.x + s * from, 0.4, B.z + c * from); this.halos.add(this.b, 1.3, 0.5 * R.power, 0.8);
    if (this.every(5, 0.01, dt)) { const d = rnd(from, far), w = R.way; this.sparks.one(B.x + s * d, rnd(0.2, 0.6), B.z + c * d, c * w * rnd(1, 6) + s * rnd(2, 7), rnd(1, 4.5), -s * w * rnd(1, 6) + c * rnd(2, 7), rnd(0.3, 0.7), HUE.gold, 0.045, 0.03, 0, 7); }
  }

  // ───────────────────────── the dive
  private diving(v: SolarView, r: FxRigs, dt: number) {
    const A = v.boss.attack?.id === 'charge' ? v.boss.attack : null, B = v.boss, D = this.dive, t = this.time.value, run = A?.stage === 'hit';
    if (A?.stage === 'warn') { const s = A.x - B.x, c = A.z - B.z, L = Math.hypot(s, c) || 1; this.way.set(s / L, -0.45, c / L).normalize(); }
    else if (run && dt > 1e-4) { this.a.set(B.x - D.x, B.y - D.y, B.z - D.z); if (this.a.lengthSq() > 1e-5) this.way.lerp(this.a.normalize(), 1 - Math.exp(-14 * dt)).normalize(); }
    const want = run ? 1 : A?.stage === 'warn' ? ease((A.k - 0.72) / 0.28) * 0.8 : 0; D.power = damp(D.power, want, want > D.power ? 12 : 9, dt); if (D.power < 0.03) D.power = 0; D.x = B.x; D.y = B.y; D.z = B.z;
    if (!D.power) { this.cloak.volume.mesh.visible = false; return; }
    r.boss.point('core', this.a); const nose = clamp(r.boss.point('mouth', this.b).sub(this.a).dot(this.way), 2, 6); this.a.y += 0.6; this.cloak.set(true, this.a, this.way, nose, D.power, run ? 12 : 5, t);
    this.glow(r, this.a, 1.8 * D.power, 9);
    if (run) {
      for (let i = 0; i < 2; i++) this.ribbons[1 + i].add(r.boss.point(i ? 'wingR' : 'wingL', this.b), t, 0.42, 0.32);
      if (this.every(7, 0.016, dt)) { if (B.y < 1.5 && rnd() < 0.4) this.sparks.dust(B.x - this.way.x * 2, B.z - this.way.z * 2, 1, 5, HUE.dust, 0.6, 0.6, 2.4); for (let i = 0; i < 3; i++) { const e = rnd() < 0.5 ? -1 : 1, w = this.way; this.sparks.one(B.x + w.z * e * rnd(1, 2.4), B.y + rnd(0.3, 3.6), B.z - w.x * e * rnd(1, 2.4), w.z * e * rnd(2, 6) - w.x * 3, rnd(0, 4), -w.x * e * rnd(2, 6) - w.z * 3, rnd(0.4, 0.8), HUE.gold, 0.06, 0.03, 0, 5); } } if (B.y < 1.2 && this.every(6, 0.05, dt)) this.stones.burst(B.x, B.z, 2, 6, 0.13, null, 0.1, 2);
    } else if (this.every(7, 0.03, dt)) this.gather(this.a, 4, HUE.gold);
  }

  // ───────────────────────── what travels
  private hazards(v: SolarView, r: FxRigs, dt: number) {
    const m = this.marks, s = this.sparks, t = this.time.value, B = v.boss; let orb = 0;
    for (const h of v.hazards) {
      if (h.kind === 'ring') {
        this.travel.ring(h); const a = Math.atan2(v.hero.x - h.x, v.hero.z - h.z) + rnd(-1.4, 1.4), x = h.x + Math.sin(a) * h.r, z = h.z + Math.cos(a) * h.r;
        if (this.every(0, 0.012, dt)) s.one(x, rnd(0.2, h.h), z, Math.sin(a) * rnd(2, 6), rnd(1.5, 4.5), Math.cos(a) * rnd(2, 6), rnd(0.35, 0.7), HUE.gold, 0.045, 0.03, 0, 8);
        if (this.every(1, 0.05, dt)) { this.stones.burst(x, z, 1, 5, 0.11); s.one(x, 0.2, z, Math.sin(a) * 2, 1, Math.cos(a) * 2, 0.6, HUE.dust, 0.5, 0, 1, -0.3); }
        const q = Math.atan2(v.hero.x - h.x, v.hero.z - h.z); this.a.set(h.x + Math.sin(q) * h.r, 0.6, h.z + Math.cos(q) * h.r); this.glow(r, this.a, 1.1, 6);
      } else if (h.kind === 'meteor') {
        // Down a slope from behind him, so that it is in the picture all the way; its size never changes.
        const dx = B.x - h.x, dz = B.z - h.z, L = Math.hypot(dx, dz) || 1, X = dx / L, Z = dz / L, k = Math.pow(h.k, 1.2), up = 1 - k, sun = this.suns[this.used++]; if (!sun) continue;
        this.a.set(h.x + X * FALL.back * up, FALL.ball * 0.6 + FALL.high * up, h.z + Z * FALL.back * up); this.b.set(-X * FALL.back, -FALL.high, -Z * FALL.back).normalize(); sun.set(this.a, this.b, FALL.ball, FALL.long, false, t); this.halos.add(this.a, 1.9, 0.6, 0.8); this.c.set(h.x, 0.5, h.z); this.glow(r, this.c, 1.2 * k * k, 4);
        if (this.every(3, 0.016, dt)) s.one(this.a.x + rnd(-0.4, 0.4), this.a.y + rnd(-0.3, 0.5), this.a.z + rnd(-0.4, 0.4), -this.b.x * rnd(2, 7) + rnd(-1.5, 1.5), rnd(0, 4), -this.b.z * rnd(2, 7) + rnd(-1.5, 1.5), rnd(0.4, 0.8), HUE.gold, 0.06, 0.03, 0, 3);
      } else if (h.kind === 'bolt') {
        const sun = this.suns[this.used++], c = h.mine ? HUE.ice : HUE.gold; if (!sun) continue; this.a.set(h.x, h.y, h.z); if (h.mine) r.boss.point('core', this.b).sub(this.a); else this.b.copy(r.hero.chest).sub(this.a); if (this.b.lengthSq() < 0.3 || !h.mine && this.b.dot(this.side.set(h.x - B.x, 0, h.z - B.z)) < 0) this.b.set(h.x - B.x, -0.3, h.z - B.z); this.b.normalize();
        sun.set(this.a, this.b, SMALL.ball * (h.mine ? 1.25 : 1), SMALL.long, h.mine, t); this.halos.add(this.a, 1.5, 0.9, 0.85, h.mine); if (h.mine) this.halos.add(this.a, 0.7, 0.6, 0.8); if (orb < 3) m.live(UNDER + 3 + orb, MARK.under, h.x, 0.05, h.z, c, 0.5, floor, 0.55); this.glow(r, this.a, 0.8, 4); orb++;
        if (this.every(4, 0.012, dt)) s.one(h.x + rnd(-0.1, 0.1), h.y + rnd(-0.1, 0.1), h.z + rnd(-0.1, 0.1), rnd(-1.2, 1.2) - this.b.x * 2, rnd(-0.5, 1.5), rnd(-1.2, 1.2) - this.b.z * 2, 0.45, rnd() < 0.4 && h.mine ? HUE.gold : c, 0.045, 0.03, 0, 3);
        if (!h.mine && !this.seen.has(h.id)) { this.seen.add(h.id); this.muzzle(r.boss.point('mouth', this.a), Math.sin(v.hero.theta), Math.cos(v.hero.theta), 1); }
      } else { this.travel.fly(h, r.hero.root.position.x, r.hero.root.position.z, Math.hypot(h.x - B.x, h.z - B.z)); if (this.every(6, 0.012, dt)) { const w = rnd(-1, 1) * h.size; s.one(h.x + Math.cos(h.dir) * w, rnd(0.1, h.size * 4), h.z - Math.sin(h.dir) * w, rnd(-1, 1), rnd(0, 3), rnd(-1, 1), 0.7, rnd() < 0.5 ? HUE.ice : HUE.white, 0.2, 0, 3, 0); } }
    }
    // He spits a sun up into the sky before each of them falls.
    if (this.rise < 0.5) { const was = this.rise; this.rise += dt; if (was < 0 && this.rise >= 0) { r.boss.point('mouth', this.riseAt); this.spit(); } }
    if (this.rise >= 0 && this.rise < 0.5) { const sun = this.suns[this.used++]; if (sun) { this.a.copy(this.riseAt).setY(this.riseAt.y + 34 * this.rise); sun.set(this.a, this.b.set(0, 1, 0), 0.45, 4, false, t); this.halos.add(this.a, 1.5, 0.7, 0.8); } }
  }
  /** The caught fire: it climbs onto the blade, burns there, lights the hero. */
  private sword(v: SolarView, r: FxRigs, dt: number) {
    const H = v.hero, { hilt, tip } = r.hero, t = this.time.value, lit = H.fire > 0 && H.act !== 'epic';
    this.burning.update(lit && this.climb > 0.2, 0.7 + 0.3 * clamp(H.fire * 4), hilt, tip, t, dt);
    if (this.climb < 0.55) { this.climb += dt; const k = clamp(this.climb / 0.5), g = r.hero.guard; this.side.copy(tip).sub(hilt).normalize(); this.c.set(this.side.y, -this.side.x, 0.3).cross(this.side).normalize(); this.d.crossVectors(this.side, this.c); const up = clamp((k - 0.3) / 0.7), wide = lerp(1.1, 0.16, ease(k * 1.4));
      for (let i = 0; i < 2; i++) { const w = i * Math.PI + k * 15; this.a.lerpVectors(g, hilt, ease(k / 0.35)).lerp(tip, up * 0.98).addScaledVector(this.c, Math.cos(w) * wide).addScaledVector(this.d, Math.sin(w) * wide); this.ribbons[4 + i].add(this.a, t, 0.17, 0.26); this.halos.add(this.a, 0.5, 0.6, 0.8); } }
    if (this.burning.power > 0.1) { const p = this.burning.power; this.a.lerpVectors(hilt, tip, 0.55); this.halos.add(this.a, 1.0, 0.32 * p, 0.7); this.glow(r, this.a, 0.55 * p, 3.5); if (this.every(2, 0.035, dt)) { this.a.lerpVectors(hilt, tip, rnd(0.2, 1)); this.sparks.one(this.a.x, this.a.y, this.a.z, rnd(-0.7, 0.7), rnd(0.9, 2.6), rnd(-0.7, 0.7), rnd(0.35, 0.8), HUE.gold, 0.035, 0.028, 0, -1.5); } }
  }
  private lasting(v: SolarView, r: FxRigs, dt: number) {
    const { boss: B, hero: H } = v, m = this.marks, s = this.sparks, A = B.attack;
    if (A && A.id === 'bolt' && A.stage === 'warn') {
      // Three lines close in on the chest, a little thicker; the mark on the hero closes with them. Before the shot only a trace of them is left.
      const k = A.k, from = r.boss.point('mouth', this.a), to = this.b.copy(r.hero.chest), off = 0.55 * (1 - ease(k)), seen = fading(k); this.side.set(Math.cos(H.theta), 0, -Math.sin(H.theta));
      for (let i = -1; i <= 1; i++) this.arcs.live(i + 1, from, this.c.copy(to).addScaledVector(this.side, i * off).setY(to.y + (i ? -0.15 : 0.35) * off), HUE.gold, ((i ? 0.018 : 0.026) + 0.05 * k * k) * GUIDE.line, 0, seen);
      m.live(AIM, MARK.aim, to.x, to.y, to.z, HUE.gold, ease(k), face, 1.05 * GUIDE.mark.size, 1.2, 0, seen);
      m.live(READY, MARK.orb, from.x, from.y, from.z, HUE.gold, 0.5, face, (0.35 + 0.75 * k) * BALL, 0.5); if (this.every(7, 0.03, dt)) this.gather(from, 1.6, HUE.gold);
    }
    // The great fire asks for the shield, too: the same mark on the chest.
    if (A && A.id === 'breath' && A.stage === 'warn') { const to = r.hero.chest; m.live(AIM, MARK.aim, to.x, to.y, to.z, HUE.gold, ease(A.k), face, 1.05 * GUIDE.mark.size, 1.2, 0, fading(A.k)); }
    // What will strike glows while it aims, so that the eye knows where the blow will come from.
    if (A && (A.id === 'stab' || A.id === 'sweep') && A.stage !== 'after') { const t = r.boss.point(A.id === 'sweep' ? 'stinger' : A.side === 'R' ? 'clawR' : 'clawL', this.a), k = A.stage === 'hit' ? 1 : A.k; this.halos.add(t, (0.6 + 0.6 * k) * BALL, 0.75 * k, 0.5 + 0.4 * k); if (this.every(7, 0.04, dt)) s.one(t.x + rnd(-0.3, 0.3), t.y + rnd(-0.3, 0.3), t.z + rnd(-0.3, 0.3), rnd(-0.6, 0.6), rnd(0.5, 2), rnd(-0.6, 0.6), 0.5, HUE.gold, 0.04, 0.03, 0, 0); if (A.stage === 'hit' || A.left < 0.12) this.ribbons[A.id === 'sweep' ? 0 : 3].add(t, this.time.value, A.id === 'sweep' ? 0.62 : 0.5, A.id === 'sweep' ? 0.34 : 0.25); }
    if (A && A.id === 'claw' && A.stage !== 'after' && (A.stage === 'hit' || A.left < 0.2)) this.ribbons[3].add(r.boss.point(A.side === 'R' ? 'clawR' : 'clawL', this.a), this.time.value, 0.42, 0.22);
    if (A && A.id === 'wave' && A.stage === 'warn') for (let i = 0; i < 2; i++) { const c = r.boss.point(i ? 'clawR' : 'clawL', this.a); this.halos.add(c, (0.5 + 0.8 * A.k) * BALL, 0.8 * A.k, 0.5 + 0.4 * A.k); if (this.every(6 + i, 0.05, dt)) this.gather(c, 1.4, HUE.gold); }
    if (B.act === 'stunned') { const c = r.boss.point('head', this.a); for (let i = 0; i < 5; i++) { const a = this.time.value * 2.6 + i / 5 * TAU; m.live(STUN + i, MARK.stun, c.x + Math.sin(a) * 1.55, c.y + 1.15 + 0.12 * Math.sin(a * 2), c.z + Math.cos(a) * 1.55, HUE.gold, 0.5, face, 0.5 * clamp(B.since * 5), 0.3); } }
    if (B.act === 'stuck') { const c = this.b.copy(r.boss.point('clawL', this.a)), d = r.boss.point('clawR', this.a), t = c.distanceToSquared(this.stab) < d.distanceToSquared(this.stab) ? c : d; this.a.set(t.x, 0.15, t.z); this.halos.add(this.a, 1.1, 0.5 * (1 - 0.7 * B.k), 0.55); if (this.time.value - this.stuckAt > 0.5 && B.k < 0.8) { this.stuckAt = this.time.value; this.craters.add(t.x, t.z, 1.25, 1.1); s.one(t.x, 0.3, t.z, rnd(-0.6, 0.6), 1.4, rnd(-0.6, 0.6), 1, HUE.smoke, 0.5, 0, 1, -0.4); } if (this.every(7, 0.06, dt)) s.one(t.x + rnd(-0.7, 0.7), 0.1, t.z + rnd(-0.7, 0.7), rnd(-0.5, 0.5), rnd(0.8, 2.4), rnd(-0.5, 0.5), 0.7, HUE.gold, 0.035, 0.03, 0, 0); }
    if (B.act === 'open' && B.k > 0 && B.since / B.k > 0.9 && B.k < 0.8 && this.every(7, 0.05, dt)) { const p = r.boss.point(STEAM[this.puff = (this.puff + 1) % 3], this.a), w = Math.atan2(p.x - B.x, p.z - B.z); s.one(p.x + rnd(-0.3, 0.3), p.y + 0.3, p.z + rnd(-0.3, 0.3), Math.sin(w) * rnd(0.5, 1.6), rnd(1.6, 3), Math.cos(w) * rnd(0.5, 1.6), rnd(0.6, 1), HUE.grey, rnd(0.45, 0.8), 0, 1, -0.6); }
    // A weak place that is open calls with a soft light, in the colour of the player: here you may strike. From the front it is the battery on the nearer side.
    const helpless = B.act === 'stuck' || B.act === 'open' || B.act === 'stunned', nearer = B.parts.batteryR <= 0 ? 'batteryL' : B.parts.batteryL <= 0 ? 'batteryR' : Math.sin(H.theta - B.yaw) < 0 ? 'batteryL' : 'batteryR', call = B.exposed ?? (B.parts[nearer] > 0 ? nearer : null);
    if (call && helpless && H.act !== 'epic') { const p = r.boss.point(call, this.a), calm = clamp((B.hurt.since - 220) / 200), breath = Math.sin(this.time.value * 3); m.live(AIM, MARK.aim, p.x, p.y, p.z, HUE.ice, 0.6 + 0.08 * breath, face, 1.15 * GUIDE.mark.size * calm, 2.4); }

    // ── the hero
    const P = r.hero.root.position, tip = this.tip.copy(r.hero.tip);
    if (H.act === 'raise') { const k = clamp(H.epic.raised); if (this.every(6, 0.035 - 0.02 * k, dt)) this.gather(tip, 2.4, HUE.ice); m.live(READY, MARK.orb, tip.x, tip.y, tip.z, HUE.ice, 0.5, face, 0.35 + 0.8 * k, 0.3); if (this.every(5, 0.15, dt)) { m.add(MARK.ray, P.x, 0, P.z, HUE.blue, 0.4, { lie: stand, from: 1.6 + 1.4 * k, to: 2.4 + 2 * k, near: -1 }); this.b.set(tip.x + rnd(-1, 1), tip.y + rnd(3, 6), tip.z + rnd(-1, 1)); if (k > 0.3) this.arcs.bolt(this.b, tip, HUE.ice, 0.05, 0.7, 0.16); } }
    else if (H.epic.ready && H.act !== 'epic' && v.state === 'fight' && this.every(6, 0.16, dt)) { this.a.lerpVectors(r.hero.hilt, tip, rnd()); s.one(this.a.x, this.a.y, this.a.z, 0, 0.7, 0, 0.6, HUE.ice, 0.16, 0, 3, 0); }
    if (H.epic.raised > 0 && H.act === 'raise' && B.act === 'final') m.live(STUN + 4, MARK.glow, P.x, 1, P.z, HUE.blue, 0.2, face, 3, -1.5);
    // The slash stays in front of the moving hero until it is drawn, then it hangs in the air.
    if (this.slashAge < 0.34) {
      if (this.slashAge < 0.1) { const f = this.slashN === 3 ? 1.7 : 1.35; this.slashAt.set(P.x - Math.sin(H.theta) * f, P.y + 1.35 + (this.slashN === 3 && Math.cos(this.slashTurn) < 0 ? 0.55 : 0), P.z - Math.cos(H.theta) * f); }
      // Drawn nearer than it is, so that the boss does not swallow it, but always behind the hero: he is never hidden by his own blow.
      const n = this.slashN, eye = r.camera.matrixWorldInverse, near = clamp(this.a.set(P.x, P.y + 0.8, P.z).applyMatrix4(eye).z - this.b.copy(this.slashAt).applyMatrix4(eye).z - 0.75, -0.4, 1.4);
      if (this.slashHot) this.fireSlash.set(this.slashAt, this.slashAge / (n === 3 ? 0.36 : 0.29), n === 3 ? 3.2 : n === 2 ? 2.75 : 2.5, near, this.slashTurn, n, this.time.value);
      else m.live(SLASH, MARK.slash, this.slashAt.x, this.slashAt.y, this.slashAt.z, HUE.ice, this.slashAge / (n === 3 ? 0.34 : 0.27), face, n === 3 ? 3.1 : n === 2 ? 2.6 : 2.35, near, this.slashTurn, n); this.slashAge += dt;
    }
    if (this.ghosts > 0 && (this.ghostWait -= dt) <= 0) { this.ghosts--; this.ghostWait = HERO.dashTime / 4; m.add(MARK.ghost, P.x, P.y + 0.88, P.z, HUE.ice, 0.42, { lie: stand, from: 0.95, near: -0.3, seed: clamp(-H.v * 0.12, -1, 1) }); }
    if (H.act === 'move' && Math.abs(H.v) > 2 && this.every(5, 0.13, dt)) s.one(P.x, 0.15, P.z, rnd(-0.5, 0.5), 0.5, rnd(-0.5, 0.5), 0.5, HUE.dust, 0.28, 0, 1, -0.2);
    if (B.act === 'defeated' && !this.done) this.triumph(v, r); this.done = B.act === 'defeated'; if (B.act === 'defeated' && B.since > 0.25 && !this.fell) { m.add(MARK.shock, B.x, 0.05, B.z, HUE.cream, 0.7, { lie: floor, from: 1.5, to: 8 }); s.dust(B.x, B.z, 30, 7, HUE.dust, 0.9, 1.2, 2.4); } this.fell = B.act === 'defeated' && B.since > 0.25;
    if ((v.state === 'won' || B.act === 'defeated' && B.since > 0.4) && this.every(4, 0.02, dt)) { const a = rnd(TAU), d = rnd(1, 9), c = rnd(); s.one(P.x + Math.sin(a) * d, rnd(6, 9), P.z + Math.cos(a) * d, rnd(-0.5, 0.5), -0.5, rnd(-0.5, 0.5), 3.4, c < 0.45 ? HUE.ice : c < 0.8 ? HUE.gold : HUE.white, rnd(0.06, 0.12), 0, 2, 0.8); }
  }

  // ───────────────────────── what bursts
  private event(e: SolarEvent, v: SolarView, r: FxRigs) {
    const m = this.marks, s = this.sparks, H = v.hero, B = v.boss, P = r.hero.root.position, { a, b, c } = this;
    switch (e.type) {
      case 'strike': this.strike(e.attack, e.x, e.z, v, r); break;
      case 'dash': this.ghosts = 4; this.ghostWait = 0; s.dust(H.x, H.z, 5, 2.5, HUE.dust, 0.35, 0.5); break;
      case 'jump': m.add(MARK.shock, H.x, 0.05, H.z, HUE.ice, 0.35, { lie: floor, from: 0.3, to: 1.5 }); s.dust(H.x, H.z, 7, 2.6, HUE.dust, 0.35, 0.5); break;
      case 'land': m.add(MARK.shock, H.x, 0.05, H.z, HUE.white, 0.3, { lie: floor, from: 0.3, to: 1.8 }); s.dust(H.x, H.z, 12, 4, HUE.dust, 0.42, 0.6); break;
      case 'duck': s.dust(H.x, H.z, 5, 1.8, HUE.dust, 0.3, 0.45); break;
      case 'evade':
        if (e.perfect) {
          m.add(MARK.time, P.x, 0.06, P.z, HUE.ice, 0.75, { lie: floor, from: 0.6, to: 4.6 }); m.add(MARK.time, P.x, P.y + 1, P.z, HUE.ice, 0.5, { lie: face, from: 0.4, to: 2.3, near: -0.8 }); a.set(P.x, P.y + 1, P.z); s.burst(a, 14, 6, HUE.ice, 0.05, 0.5, 0.1, 0, 0, 0);
        } else m.add(MARK.shock, H.x, 0.06, H.z, HUE.ice, 0.35, { lie: floor, from: 0.4, to: 1.7 });
        break;
      case 'shield': if (e.on) { const g = r.hero.guard; m.add(MARK.shield, g.x, g.y, g.z, HUE.ice, 0.3, { lie: face, from: 0.5, to: 1.15, near: 0.3 }); } break;
      case 'absorb': { const g = r.hero.guard; m.add(MARK.shield, g.x, g.y, g.z, HUE.ice, 0.55, { lie: face, from: 1, to: 2.3, near: 0.8 }); m.add(MARK.star, g.x, g.y, g.z, HUE.gold, 0.22, { lie: face, from: 0.8, to: 1.2, near: 1, par: 11 }); s.burst(g, 22, 7, HUE.gold, 0.055, 0.5, 0.4, Math.sin(H.theta) * 0.4, Math.cos(H.theta) * 0.4); s.dust(H.x, H.z, 6, 2.5, HUE.dust, 0.3, 0.5); this.light(g, 1, 4); if (e.attack === 'bolt') this.blast(g.x - Math.sin(H.theta) * 0.7, g.y, g.z - Math.cos(H.theta) * 0.7, 0.75, 0.32); break; }
      case 'reflect': { const g = r.hero.guard, dx = -Math.sin(H.theta), dz = -Math.cos(H.theta); m.add(MARK.shield, g.x, g.y, g.z, HUE.ice, 0.55, { lie: face, from: 1.2, to: 3, near: 0.8 }); m.add(MARK.star, g.x, g.y, g.z, HUE.ice, 0.26, { lie: face, from: 0.9, to: 1.6, near: 0.2, par: 13 }); m.add(MARK.time, P.x, 0.06, P.z, HUE.ice, 0.6, { lie: floor, from: 0.5, to: 3.6 }); s.burst(g, 34, 10, HUE.ice, 0.06, 0.55, 0.2, dx * 0.9, dz * 0.9, 3); s.burst(g, 18, 9, HUE.gold, 0.06, 0.55, 0.2, dx * 0.9, dz * 0.9, 3); this.light(g, 1.2); break; }
      case 'shieldBreak': { const g = r.hero.guard; m.add(MARK.star, g.x, g.y, g.z, HUE.ice, 0.3, { lie: face, from: 1, to: 1.7, near: 1, par: 9 }); s.flakes(g, 34, 5, HUE.ice, 0.1, 0.9, 9); break; }
      case 'slash': this.slashHot = H.fire > 0; this.slashAge = 0; this.slashN = e.n; this.slashTurn = e.degrees * RAD; break;
      case 'hit': this.hit(e.part === 'armour', e.power, e.n, e.fire, e.x, e.y, e.z, H.theta); break;
      case 'epicReady': m.add(MARK.time, P.x, 0.06, P.z, HUE.ice, 0.7, { lie: floor, from: 0.4, to: 2.4 }); m.add(MARK.ray, P.x, 0, P.z, HUE.blue, 0.8, { lie: stand, from: 2, to: 3, near: -0.5 }); for (let i = 0; i < 16; i++) s.one(P.x + rnd(-0.8, 0.8), rnd(0.1, 1.4), P.z + rnd(-0.8, 0.8), 0, rnd(1.5, 3.5), 0, 0.9, HUE.ice, 0.2, 0, 3, 0); break;
      case 'raise': m.add(MARK.shock, P.x, 0.05, P.z, HUE.ice, 0.5, { lie: floor, from: 0.4, to: 3 }); m.add(MARK.ray, P.x, 0, P.z, HUE.ice, 0.7, { lie: stand, from: 5, to: 7, near: -0.6 }); s.dust(P.x, P.z, 12, 4, HUE.dust, 0.4, 0.7); break;
      case 'epic': this.epic(P, H.theta); break;
      case 'stun': { if (e.why === 'parry') break; r.boss.point('head', a); m.add(MARK.star, a.x, a.y, a.z, HUE.gold, 0.35, { lie: face, from: 1.5, to: 2.4, near: 2, par: 12 }); s.burst(a, 26, 8, HUE.gold, 0.06, 0.7, 0.5); break; }
      case 'break': r.boss.point(e.part, a); this.light(a, 2.2, 10); m.add(MARK.glow, a.x, a.y, a.z, HUE.gold, 0.6, { lie: face, from: 4, to: 6, near: 2, par: 1 }); m.add(MARK.shock, B.x, 0.05, B.z, HUE.gold, 0.8, { lie: floor, from: 1, to: 8 }, 0.05); s.dust(B.x, B.z, 18, 6, HUE.dust, 0.7, 0.9, 2); break;
      case 'hurt': this.eu.hurt.value = 1; a.set(P.x, P.y + 1, P.z); m.add(MARK.star, a.x, a.y, a.z, HUE.gold, 0.28, { lie: face, from: 1, to: 1.7, near: 1, par: 10 }); s.burst(a, 30, 7, HUE.gold, 0.055, 0.55, 0.5); this.light(a, 1.2, 5); for (let i = 0; i < 5; i++) s.one(a.x + rnd(-0.4, 0.4), a.y + rnd(-0.6, 0.4), a.z + rnd(-0.4, 0.4), rnd(-0.8, 0.8), rnd(0.8, 1.8), rnd(-0.8, 0.8), rnd(0.6, 1), HUE.smoke, 0.4, 0, 1, -0.6, i * 0.07); break;
      case 'heal': for (let i = 0; i < 18; i++) { const w = i / 18 * TAU; s.one(P.x + Math.sin(w) * 0.8, 0.2 + i * 0.05, P.z + Math.cos(w) * 0.8, -Math.cos(w), 1.6, Math.sin(w), 1.1, i % 2 ? HUE.ice : HUE.white, 0.22, 0, 3, 0, i * 0.02); } break;
      case 'phase': if (e.index > 0) { a.set(B.x, 2.5, B.z); this.light(a, 2.4, 12); m.add(MARK.shock, B.x, 0.05, B.z, HUE.gold, 1, { lie: floor, from: 2, to: 13 }); s.dust(B.x, B.z, 24, 8, HUE.dust, 0.8, 1, 2.5); } break;
      case 'final': s.dust(B.x, B.z, 24, 6, HUE.dust, 0.9, 1.1, 2); a.set(B.x, 2.5, B.z); this.light(a, 1.6, 9); break;
      case 'warn': if (e.attack === 'rain') { r.boss.point('mouth', this.riseAt); this.rise = e.nth === 1 ? -0.45 : 0; if (this.rise === 0) this.spit(); } break;
      case 'takeoff': m.add(MARK.shock, B.x, 0.05, B.z, HUE.cream, 0.6, { lie: floor, from: 1.5, to: 7.5 }); s.dust(B.x, B.z, 30, 9, HUE.dust, 0.85, 1, 1.8); s.dust(B.x, B.z, 16, 5, HUE.dust, 1, 1.2, 1); this.stones.burst(B.x, B.z, 10, 6, 0.12, null, 0.1, 2.4); break;
      case 'touchdown': m.add(MARK.shock, e.x, 0.05, e.z, HUE.gold, 0.5, { lie: floor, from: 1.5, to: 5.5 }); s.dust(e.x, e.z, 22, 7, HUE.dust, 0.8, 0.9, 2); this.stones.burst(e.x, e.z, 10, 7, 0.14, null, 0.1, 2); a.set(e.x, 1, e.z); this.light(a, 1, 7); break;
      case 'ignite': { const g = r.hero.guard; this.climb = 0; for (let i = 0; i < 44; i++) { const w = rnd(TAU), q = rnd(0.5, 1.7), x = Math.cos(H.theta) * Math.cos(w) * q, z = -Math.sin(H.theta) * Math.cos(w) * q, y = Math.sin(w) * q; s.one(g.x + x, Math.max(0.1, g.y + y), g.z + z, (r.hero.hilt.x - g.x - x) * 3.4, (r.hero.hilt.y - g.y - y) * 3.4, (r.hero.hilt.z - g.z - z) * 3.4, 0.4, i % 3 ? HUE.gold : HUE.cream, 0.055, 0.035, 0, 0, rnd(0.16)); } m.add(MARK.shield, g.x, g.y, g.z, HUE.gold, 0.45, { lie: face, from: 2.2, to: 0.7, near: 0.8 }); m.add(MARK.time, P.x, 0.06, P.z, HUE.gold, 0.6, { lie: floor, from: 0.5, to: 3 }, 0.3); this.light(r.hero.tip, 1.6, 6); break; }
      case 'fireOut': for (let i = 0; i < 9; i++) { a.lerpVectors(r.hero.hilt, r.hero.tip, (i + rnd()) / 9); s.one(a.x, a.y, a.z, rnd(-0.5, 0.5), rnd(0.7, 1.5), rnd(-0.5, 0.5), rnd(0.6, 1), HUE.smoke, 0.24, 0, 1, -0.6); s.one(a.x, a.y, a.z, rnd(-1.5, 1.5), rnd(0.5, 2.5), rnd(-1.5, 1.5), 0.5, HUE.gold, 0.04, 0.03, 0, 4); } break;
      case 'parry': {
        // Sword against claw: gold and blue fly apart, a ring, a beat of light.
        const p = r.boss.point(e.side === 'R' ? 'clawR' : 'clawL', a), dx = Math.sin(H.theta), dz = Math.cos(H.theta); p.lerp(b.set(P.x - dx * 0.9, 1.5, P.z - dz * 0.9), 0.55); if (p.y < 1.3) p.y = 1.3;
        m.add(MARK.star, p.x, p.y, p.z, HUE.gold, 0.34, { lie: face, from: 1.7, to: 3, near: 1.4, par: 14 }); m.add(MARK.star, p.x, p.y, p.z, HUE.ice, 0.26, { lie: face, from: 1, to: 2.1, near: 1.6, par: 9 }); m.add(MARK.shock, p.x, p.y, p.z, HUE.ice, 0.4, { lie: face, from: 0.5, to: 3.4, near: 1.4, par: 0.5 }); m.add(MARK.shock, p.x, p.y, p.z, HUE.cream, 0.32, { lie: face, from: 0.3, to: 2.2, near: 1.4, par: 0.4 }, 0.06); m.add(MARK.shock, p.x, 0.05, p.z, HUE.gold, 0.5, { lie: floor, from: 0.6, to: 5 }); m.add(MARK.glow, p.x, p.y, p.z, HUE.gold, 0.45, { lie: face, from: 2.4, to: 3.6, near: 1.2, par: 1 });
        s.burst(p, 46, 12, HUE.gold, 0.07, 0.75, 0.5, -dx * 0.4, -dz * 0.4); s.burst(p, 40, 11, HUE.ice, 0.06, 0.65, 0.4, dx * 0.3, dz * 0.3); s.dust(P.x, P.z, 8, 4, HUE.dust, 0.35, 0.5); this.light(p, 2.4, 8); break; }
      case 'won': m.add(MARK.time, P.x, 0.07, P.z, HUE.ice, 1.2, { lie: floor, from: 1, to: 8 }); a.set(P.x, 2, P.z); s.flakes(a, 40, 8, HUE.ice, 0.1, 2.4, 4); s.flakes(a, 30, 8, HUE.gold, 0.1, 2.4, 4); break;
      default: break;
    }
  }
  /** The last blow has landed: everything bursts into light. */
  private triumph(v: SolarView, r: FxRigs) {
    const m = this.marks, s = this.sparks, B = v.boss, a = r.boss.point('core', this.a); this.light(a, 3, 14); m.add(MARK.shock, B.x, 0.05, B.z, HUE.ice, 1.1, { lie: floor, from: 1, to: 13 }); m.add(MARK.time, B.x, 0.07, B.z, HUE.white, 1.5, { lie: floor, from: 1, to: 11 }, 0.15); m.add(MARK.star, a.x, a.y, a.z, HUE.ice, 0.55, { lie: face, from: 2.6, to: 4.4, near: 2, par: 15 }); m.add(MARK.ray, B.x, 0, B.z, HUE.ice, 1.4, { lie: stand, from: 9, to: 15, near: -1 });
    s.burst(a, 60, 13, HUE.ice, 0.07, 1, 0.5); s.flakes(a, 50, 10, HUE.ice, 0.11, 2.4, 4); s.flakes(a, 50, 10, HUE.gold, 0.11, 2.4, 4);
  }
  private strike(id: AttackId, x: number, z: number, v: SolarView, r: FxRigs) {
    const m = this.marks, s = this.sparks, B = v.boss, { a, c } = this;
    switch (id) {
      case 'stab': this.stab.set(x, 0, z); this.craters.add(x, z, 2.3, 2.4); this.blast(x, 0.35, z, 0.95, 0.4); m.add(MARK.shock, x, 0.06, z, HUE.gold, 0.5, { lie: floor, from: 0.6, to: 4.4 }); a.set(x, 0.5, z); m.add(MARK.star, x, 0.6, z, HUE.gold, 0.22, { lie: face, from: 1.3, to: 2.1, near: 0.6, par: 12 }); s.burst(a, 34, 9, HUE.gold, 0.06, 0.65, 0.8); s.dust(x, z, 12, 5, HUE.dust, 0.4, 0.7, 1.2); this.stones.burst(x, z, 16, 9, 0.17); this.light(a, 1.5, 6); break;
      case 'sweep': for (let i = 0; i < 26; i++) { const w = B.yaw + (i / 25 * 2 - 1) * ATTACK.sweepArc, d = v.hero.r + rnd(-1.6, 0.4), t = (v.boss.attack?.side === 'L' ? i : 25 - i) / 25 * ATTACK.hit.sweep, q = v.boss.attack?.side === 'L' ? 1 : -1; s.one(B.x + Math.sin(w) * d, SWEEP_Y + rnd(0.1, 0.5), B.z + Math.cos(w) * d, Math.cos(w) * q * rnd(3, 7), rnd(0, 2.5), -Math.sin(w) * q * rnd(3, 7), 0.5, HUE.gold, 0.055, 0.04, 0, 5, t); } break;
      case 'wave': m.add(MARK.shock, B.x, 0.05, B.z, HUE.cream, 0.5, { lie: floor, from: 1.5, to: 6 }); s.dust(B.x, B.z, 26, 7, HUE.dust, 0.75, 0.9, 2.6); this.stones.burst(B.x, B.z, 26, 10, 0.18, null, 0.1, 3); a.set(B.x, 1, B.z); this.light(a, 2.2, 10);
        for (let i = 0; i < 2; i++) { r.boss.point(i ? 'clawR' : 'clawL', a); a.y = 0.3; this.craters.add(a.x, a.z, 1.9, 2); this.blast(a.x, 0.3, a.z, 0.9, 0.4); m.add(MARK.star, a.x, 0.5, a.z, HUE.gold, 0.22, { lie: face, from: 1.1, to: 1.8, near: 1, par: 10 }); s.burst(a, 20, 9, HUE.gold, 0.06, 0.6, 0.9); } break;
      case 'charge': { const w = Math.atan2(this.way.x, this.way.z), sx = Math.sin(w), sz = Math.cos(w); a.set(x - sx * 0.6, 1.2, z - sz * 0.6); this.blast(a.x, 1.5, a.z, 3.3, 0.9); this.blast(x + sz * 2.8, 0.8, z - sx * 2.8, 1.9, 0.7); this.blast(x - sz * 2.8, 0.8, z + sx * 2.8, 1.9, 0.7); this.craters.add(a.x, a.z, 3.2, 2.8); m.add(MARK.star, a.x, 1.6, a.z, HUE.gold, 0.3, { lie: face, from: 2.4, to: 3.8, near: 2, par: 14 }); m.add(MARK.shock, a.x, 0.05, a.z, HUE.gold, 0.7, { lie: floor, from: 1, to: 8 }); s.burst(a, 70, 14, HUE.gold, 0.075, 0.95, 0.5); s.dust(x, z, 20, 8, HUE.smoke, 0.8, 1.1, 2.4); this.stones.burst(a.x, a.z, 34, 12, 0.2, w + Math.PI, 0.6, 1.5); this.light(a, 3, 13); break; }
      case 'rain': a.set(x, 0.5, z); this.blast(x, 0.6, z, 1.7, 0.6); this.craters.add(x, z, 2.5, 2.2); m.add(MARK.shock, x, 0.06, z, HUE.gold, 0.5, { lie: floor, from: 0.6, to: 4.6 }); s.burst(a, 40, 10, HUE.gold, 0.06, 0.75, 0.9); s.dust(x, z, 12, 6, HUE.smoke, 0.5, 0.8, 1.4); this.stones.burst(x, z, 18, 10.5, 0.18); this.light(a, 2, 8); break;
      case 'bolt': a.set(x, 0.5, z); this.blast(x, 0.4, z, 0.6, 0.35); s.burst(a, 12, 5, HUE.gold, 0.045, 0.4, 0.6); break;
      case 'claw': { const w = B.yaw, d = 3.9, side = v.boss.attack?.side === 'L' ? 1 : -1; m.add(MARK.claw, B.x + Math.sin(w) * d, 1.2, B.z + Math.cos(w) * d, HUE.gold, 0.32, { lie: face, from: 2, near: 1.2, turn: side < 0 ? Math.PI - 0.35 : 0.35 }); c.set(B.x + Math.sin(w) * d, 0.3, B.z + Math.cos(w) * d); s.burst(c, 18, 7, HUE.gold, 0.05, 0.5, 0.7); s.dust(c.x, c.z, 8, 3, HUE.dust, 0.4, 0.6); break; }
    }
  }
  /** Fire leaves his mouth. */
  private muzzle(p: Vector3, dx: number, dz: number, big: number) { this.marks.add(MARK.star, p.x, p.y, p.z, HUE.gold, 0.2, { lie: face, from: 0.9 * big, to: 1.5 * big, near: 1, par: 9 }); this.sparks.burst(p, Math.round(12 * big), 7 + 2 * big, HUE.cream, 0.05, 0.4, 0.1, dx * 0.8, dz * 0.8, 2); this.light(p, 0.7 * big, 6); }
  private spit() { const p = this.riseAt; this.marks.add(MARK.star, p.x, p.y, p.z, HUE.gold, 0.22, { lie: face, from: 1.2, to: 2, near: 1, par: 9 }); this.sparks.burst(p, 18, 8, HUE.gold, 0.055, 0.6, 1.2, 0, 0, 3); this.light(p, 1.2, 8); }
  /** Only the flash that all blows have in common; what it does to him is in wounds.ts. */
  private hit(armour: boolean, power: number, n: number, fire: boolean, x: number, y: number, z: number, theta: number) {
    const m = this.marks, s = this.sparks, p = this.a.set(x, y, z), dx = Math.sin(theta), dz = Math.cos(theta), hue = fire ? HUE.gold : HUE.ice;
    if (armour) { m.add(MARK.star, x, y, z, HUE.grey, 0.12, { lie: face, from: 0.34, to: 0.57, near: 1.6, par: 7 }); s.burst(p, 8, 6, HUE.cream, 0.04, 0.4, 0.4, dx * 0.8, dz * 0.8); return; }
    const big = n === 0 ? 1.3 : 0.6 + 0.12 * n + 0.3 * clamp(power); m.add(MARK.star, x, y, z, hue, 0.12, { lie: face, from: 0.6 * big, to: 1.13 * big, near: 2.2, par: n === 3 || n === 0 ? 14 : 10 }); this.light(p, (fire ? 1.1 : 0.4) * big, 5);
  }
  private epic(P: Vector3, theta: number) {
    const m = this.marks, s = this.sparks, dir = theta + Math.PI; this.travel.split(P.x, P.z, dir);
    m.add(MARK.ray, P.x, 0, P.z, HUE.ice, 0.6, { lie: stand, from: 9, to: 13, near: -0.8 }); m.add(MARK.shock, P.x, 0.05, P.z, HUE.ice, 0.6, { lie: floor, from: 0.8, to: 7.5 }); m.add(MARK.star, P.x + Math.sin(dir) * 1.4, 1.4, P.z + Math.cos(dir) * 1.4, HUE.ice, 0.3, { lie: face, from: 2, to: 3.2, near: 0.5, par: 14 });
    this.a.set(P.x, 1.2, P.z); s.burst(this.a, 40, 12, HUE.ice, 0.06, 0.7, 0.2, Math.sin(dir) * 0.8, Math.cos(dir) * 0.8, 2); s.dust(P.x, P.z, 22, 7, HUE.dust, 0.6, 0.9);
  }
  /** One mote that flies into the point. */
  private gather(p: Vector3, from: number, c: typeof HUE.gold) { const w = rnd(TAU), h = rnd(-1, 1), q = Math.sqrt(1 - h * h), life = 0.4, x = Math.cos(w) * q * from, y = h * from, z = Math.sin(w) * q * from, k = 1.1 / (1 - Math.exp(-1.1 * life)); this.sparks.one(p.x + x, Math.max(0.1, p.y + y), p.z + z, -x * k, -y * k, -z * k, life, c, 0.15, 0, 3, 0); }
  /** True once in `gap` seconds; slot 0..7. */
  private every(slot: number, gap: number, dt: number) { if ((this.beatAt[slot] += dt) < gap) return false; this.beatAt[slot] = Math.min(this.beatAt[slot] - gap, gap); return true; }
}
const STEAM = ['batteryR', 'batteryL', 'tail'] as const, SIDES = [-1, 1] as const, isParry = (e: SolarEvent) => e.type === 'parry';
/** From (x, z) along (dx, dz) to the edge of the floor. */
function rim(x: number, z: number, dx: number, dz: number) { const b = x * dx + z * dz, c = x * x + z * z - ARENA.floor * ARENA.floor; return -b + Math.sqrt(Math.max(0, b * b - c)); }
