/**
 * All the light of the fight. Gold comes at you, blue is yours. What lasts is drawn from the view, so any moment can be shown alone; events add what bursts.
 * Everything comes from pools made once: signs (up to 6 meshes, one or two seen), rings, the epic blade, the sky, and four instanced pools (marks, arcs, sparks, flying pieces of art/props.ts).
 */
import { Color, Group, Mesh, PlaneGeometry, Vector3, type Camera } from 'three';
import { HERO, SWEEP_Y } from '../../frame.ts';
import type { ActEvent, ActView, AttackId, BossRig, HeroActRig } from '../../types.ts';
import type { ActProps, Barrel } from '../../art/props.ts';
import { Arcs } from './arcs.ts';
import { clamp, damp, ease, HUE, light, RAD, rnd, TAU, u, type U } from '../../../comun/fx/glsl.ts';
import { fading, GUIDE } from '../../../comun/fx/guides.ts';
import { Travellers } from './hazards.ts';
import { LIE, MARK, Marks } from '../../../comun/fx/marks.ts';
import { Signs } from './signs.ts';
import { Sparks } from '../../../comun/fx/sparks.ts';

export interface FxRigs { hero: HeroActRig; boss: BossRig; camera: Camera }
const { floor, face, stand } = LIE, BARRELS = 4;
/** Places of the live marks. */
const ORB = 0, UNDER = 6, STUN = 12, AIM = 17, READY = 18, SLASH = 19, TIP = 20;
/** Size of the balls of light that sit on the boss himself. */
const BALL = 0.85;
/** Edge of the picture: warm when hurt, cool in slow time, lines that run outwards at speed. Drawn only while it is seen. */
const EDGE_V = 'varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }';
const EDGE_F = `varying vec2 p; uniform float hurt, cool, rush, time; void main() { float r = length(p * vec2(.86, .92)), e = smoothstep(.62, 1.3, r), a = atan(p.y, p.x) / TAU; vec4 o = vec4(0.);
  over(o, vec3(1., .30, .16), e * .62 * hurt); over(o, vec3(.20, .62, 1.), e * .42 * cool); if (rush > 0.) { float n = hash(floor(a * 90.) + floor(time * 24.) * 3.); over(o, vec3(.88, .98, 1.), rush * .55 * step(.72, n) * smoothstep(.75 + .3 * n, 1.25, r) * smoothstep(.5, .2, abs(fract(a * 90.) - .5))); } gl_FragColor = o; }`;

export class Fx {
  readonly root = new Group(); readonly time = u(0);
  readonly signs = new Signs(this.time); readonly marks = new Marks(this.time); readonly arcs = new Arcs(this.time); readonly sparks = new Sparks(this.time); readonly travel = new Travellers(this.time);
  /** For the lights: share of gold in the light near the hero, and a flash of the whole sky, both 0..1. */
  gold = 0; flash = 0;
  private props: ActProps | null = null; private readonly barrels: Barrel[] = [];
  private readonly edge: Mesh; private readonly eu: U = { hurt: u(0), cool: u(0), rush: u(0), time: this.time };
  private readonly a = new Vector3(); private readonly b = new Vector3(); private readonly c = new Vector3(); private readonly tip = new Vector3(); private readonly side = new Vector3();
  private slashAge = 9; private slashN = 1; private slashTurn = 0; private readonly slashAt = new Vector3(); private stuckAt = 0; private done = false; private fell = false; private tick = 0; private readonly beatAt = new Float32Array(8); private ghosts = 0; private puff = 0; private ghostWait = 0; private readonly seen = new Set<number>();
  constructor() {
    this.edge = new Mesh(new PlaneGeometry(2, 2), light(this.eu, EDGE_V, EDGE_F, { depth: false })); this.edge.frustumCulled = false; this.edge.renderOrder = 20; this.edge.visible = false;
    this.root.add(this.signs.root, this.travel.root, this.marks.mesh, this.arcs.mesh, this.sparks.mesh, this.edge); this.root.name = 'fx';
  }
  /** Barrels and flying pieces from art/props.ts. */
  adopt(props: ActProps) { this.props = props; this.root.add(props.root); for (let i = 0; i < BARRELS; i++) { const b = props.barrel(); b.root.visible = false; this.barrels.push(b); this.root.add(b.root); } }
  reset() { this.signs.clear(); this.marks.clear(); this.arcs.clear(); this.sparks.clear(); this.travel.clear(); this.props?.clear(); for (const b of this.barrels) b.root.visible = false; this.eu.hurt.value = this.eu.cool.value = this.eu.rush.value = 0; this.edge.visible = false; this.slashAge = 9; this.gold = this.flash = this.ghosts = 0; this.seen.clear(); }
  /** Shows one of everything, for compiling. */
  warm(on: boolean) { this.signs.warm(on); this.travel.warm(on); this.edge.visible = on; for (const m of [this.marks.mesh, this.arcs.mesh, this.sparks.mesh]) m.visible = true; for (const b of this.barrels) b.root.visible = on; if (on) this.props?.burst(0, -5, 0, { n: 12 }); else this.props?.clear(); }

  /** dt: seconds of the fight (bent by slow motion), real: seconds of the player. */
  update(v: ActView, events: readonly ActEvent[], rigs: FxRigs, dt: number, real: number) {
    this.time.value += dt; this.flash = damp(this.flash, 0, 9, real); this.travel.begin();
    for (const e of events) this.event(e, v, rigs);
    this.signs.update(v, dt); this.hazards(v, rigs, dt); this.lasting(v, rigs, dt);
    this.travel.end(real); this.props?.update(dt);
    const eu = this.eu; eu.hurt.value = damp(eu.hurt.value, 0, 2.6, real); eu.cool.value = damp(eu.cool.value, v.state === 'fight' && v.pace > 0.02 && v.pace < 0.8 ? 1 : 0, 9, real); const h = v.hero.act; eu.rush.value = damp(eu.rush.value, h === 'dash' ? 0.65 : h === 'epic' ? 1 : 0, 10, real); this.edge.visible = eu.hurt.value + eu.cool.value + eu.rush.value > 0.02;
    const at = v.boss.attack; this.gold = damp(this.gold, at && at.stage !== 'after' ? 0.35 + 0.5 * (at.stage === 'hit' ? 1 : at.k) : 0, 8, real);
    this.marks.flush(); this.arcs.flush(); this.sparks.flush();
  }

  // ───────────────────────── what is there as long as the view says so
  private hazards(v: ActView, { hero, boss }: FxRigs, dt: number) {
    let orb = 0, barrel = 0; const m = this.marks, s = this.sparks;
    for (const h of v.hazards) {
      if (h.kind === 'ring') {
        this.travel.ring(h);
        if (this.every(0, 0.03, dt)) { const a = Math.atan2(v.hero.x - h.x, v.hero.z - h.z) + rnd(-1.1, 1.1); s.one(h.x + Math.sin(a) * h.r, h.h, h.z + Math.cos(a) * h.r, Math.sin(a) * 2, rnd(1.5, 4), Math.cos(a) * 2, 0.45, HUE.cream, 0.045, 0.03, 0, 9); }
      } else if (h.kind === 'barrel') {
        const b = this.barrels[barrel]; if (b) { b.root.visible = true; b.set(h, 0.6 + 0.4 * Math.sin(this.time.value * 20)); }
        // Gold frame on the floor under it and a spray of sparks behind it: seen even when the boss is dark behind it.
        const sn = Math.sin(h.dir), cs = Math.cos(h.dir); if (barrel < 3) { m.live(UNDER + barrel, MARK.under, h.x, 0.05, h.z, HUE.gold, 0.5, floor, h.len * 0.72); const e = h.len * 0.5, slot = 6 + barrel; this.a.set(h.x + cs * e, h.r * 1.5, h.z - sn * e); this.b.set(h.x - cs * e, h.r * 1.5, h.z + sn * e); this.arcs.live(slot, this.a, this.b, HUE.gold, 0.05, 0.55); }
        if (this.every(1 + Math.min(barrel, 2), 0.02, dt)) { const e = rnd(-0.5, 0.5) * h.len; s.one(h.x + cs * e, 0.06, h.z - sn * e, -sn * rnd(1, 4) + rnd(-1, 1), rnd(1, 3.4), -cs * rnd(1, 4) + rnd(-1, 1), 0.4, rnd() < 0.5 ? HUE.gold : HUE.cream, 0.045, 0.035, 0, 9); }
        barrel++;
      } else if (h.kind === 'bolt') {
        const c = h.mine ? HUE.ice : HUE.gold; if (orb < 6) { m.live(ORB + orb, MARK.orb, h.x, h.y, h.z, c, 0.5, face, h.mine ? 0.95 : 0.8, 0.4, 0); m.live(UNDER + 3 + orb % 3, MARK.under, h.x, 0.05, h.z, c, 0.5, floor, 0.55); }
        if (this.every(4 + orb % 2, 0.012, dt)) s.one(h.x + rnd(-0.1, 0.1), h.y + rnd(-0.1, 0.1), h.z + rnd(-0.1, 0.1), rnd(-0.7, 0.7), rnd(-0.5, 0.7), rnd(-0.7, 0.7), 0.35, c, 0.17, 0, 3, 0);
        if (!h.mine && !this.seen.has(h.id)) { this.seen.add(h.id); this.muzzle(v, boss); }
        orb++;
      } else { this.travel.fly(h, hero.root.position.x, hero.root.position.z, Math.hypot(h.x - v.boss.x, h.z - v.boss.z)); if (this.every(6, 0.012, dt)) { const w = rnd(-1, 1) * h.size; s.one(h.x + Math.cos(h.dir) * w, rnd(0.1, h.size * 4), h.z - Math.sin(h.dir) * w, rnd(-1, 1), rnd(0, 3), rnd(-1, 1), 0.7, rnd() < 0.5 ? HUE.ice : HUE.white, 0.2, 0, 3, 0); } }
    }
    for (let i = barrel; i < this.barrels.length; i++) this.barrels[i].root.visible = false;
  }
  private lasting(v: ActView, r: FxRigs, dt: number) {
    const { boss: B, hero: H } = v, m = this.marks, s = this.sparks, A = B.attack;
    if (A && A.id === 'bolt' && A.stage === 'warn') {
      // Three lines close in on the chest, a little thicker; the mark on the hero closes with them. Before the shot only a trace of them is left.
      const k = A.k, from = r.boss.point('cannon', this.a), to = this.b.copy(r.hero.chest), off = 0.55 * (1 - ease(k)), seen = fading(k); this.side.set(Math.cos(H.theta), 0, -Math.sin(H.theta));
      for (let i = -1; i <= 1; i++) this.arcs.live(i + 1, from, this.c.copy(to).addScaledVector(this.side, i * off).setY(to.y + (i ? -0.15 : 0.35) * off), HUE.gold, ((i ? 0.018 : 0.026) + 0.05 * k * k) * GUIDE.line, 0, seen);
      m.live(AIM, MARK.aim, to.x, to.y, to.z, HUE.gold, ease(k), face, 1.05 * GUIDE.mark.size, 1.2, 0, seen);
      m.live(READY, MARK.orb, from.x, from.y, from.z, HUE.gold, 0.5, face, (0.35 + 0.75 * k) * BALL, 0.5); if (this.every(7, 0.03, dt)) this.gather(from, 1.6, HUE.gold);
    }
    // The end of the tail glows while it aims, so that the eye knows where the blow will come from.
    if (A && (A.id === 'stab' || A.id === 'sweep') && A.stage !== 'after') { const t = r.boss.point('stinger', this.a); m.live(TIP, MARK.orb, t.x, t.y, t.z, HUE.gold, 0.5, face, (0.5 + 0.5 * (A.stage === 'hit' ? 1 : A.k)) * BALL, 0.6); }
    if (A && A.id === 'wave' && A.stage === 'warn') for (let i = 0; i < 2; i++) { const c = r.boss.point(i ? 'clawR' : 'clawL', this.a); m.live(TIP + i, MARK.orb, c.x, c.y, c.z, HUE.gold, 0.5, face, (0.4 + 0.7 * A.k) * BALL, 0.8); if (!i) this.b.copy(c); else this.arcs.live(3, this.b, c, HUE.gold, 0.03 + 0.06 * A.k, 1.3); }
    if (A && A.id === 'charge' && A.stage === 'hit' && this.every(7, 0.02, dt)) { s.dust(B.x, B.z, 2, 2, HUE.dust, 0.6, 0.7, 1.6); this.a.set(B.x, 0.1, B.z); s.burst(this.a, 3, 6, HUE.gold, 0.05, 0.4, 0.6); }

    if (B.act === 'stunned') { const c = r.boss.point('head', this.a); for (let i = 0; i < 5; i++) { const a = this.time.value * 2.6 + i / 5 * TAU; m.live(STUN + i, MARK.stun, c.x + Math.sin(a) * 1.55, c.y + 1.15 + 0.12 * Math.sin(a * 2), c.z + Math.cos(a) * 1.55, HUE.gold, 0.5, face, 0.5 * clamp(B.since * 5), 0.3); } }
    if (B.act === 'stuck') { const t = r.boss.point('stinger', this.a); if (this.every(7, 0.09, dt)) { this.b.set(t.x + rnd(-1.5, 1.5), 0.08, t.z + rnd(-1.5, 1.5)); this.c.set(t.x, 0.5, t.z); this.arcs.bolt(this.c, this.b, HUE.gold, 0.035, 0.5, 0.16); } if (this.time.value - this.stuckAt > 0.25 && B.k < 0.85) { this.stuckAt = this.time.value; s.one(t.x, 0.3, t.z, rnd(-0.6, 0.6), 1.2, rnd(-0.6, 0.6), 1, HUE.smoke, 0.5, 0, 1, -0.4); } }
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
      m.live(SLASH, MARK.slash, this.slashAt.x, this.slashAt.y, this.slashAt.z, HUE.ice, this.slashAge / (n === 3 ? 0.34 : 0.27), face, n === 3 ? 3.1 : n === 2 ? 2.6 : 2.35, near, this.slashTurn, n); this.slashAge += dt;
    }
    if (this.ghosts > 0 && (this.ghostWait -= dt) <= 0) { this.ghosts--; this.ghostWait = HERO.dashTime / 4; m.add(MARK.ghost, P.x, P.y + 0.88, P.z, HUE.ice, 0.42, { lie: stand, from: 0.95, near: -0.3, seed: clamp(-H.v * 0.12, -1, 1) }); }
    if (H.act === 'move' && Math.abs(H.v) > 2 && this.every(5, 0.13, dt)) s.one(P.x, 0.15, P.z, rnd(-0.5, 0.5), 0.5, rnd(-0.5, 0.5), 0.5, HUE.dust, 0.28, 0, 1, -0.2);
    if (B.act === 'defeated' && !this.done) this.triumph(v, r); this.done = B.act === 'defeated'; if (B.act === 'defeated' && B.since > 0.25 && !this.fell) { m.add(MARK.shock, B.x, 0.05, B.z, HUE.cream, 0.7, { lie: floor, from: 1.5, to: 8 }); s.dust(B.x, B.z, 30, 7, HUE.dust, 0.9, 1.2, 2.4); } this.fell = B.act === 'defeated' && B.since > 0.25;
    if ((v.state === 'won' || B.act === 'defeated' && B.since > 0.4) && this.every(4, 0.02, dt)) { const a = rnd(TAU), d = rnd(1, 9), c = rnd(); s.one(P.x + Math.sin(a) * d, rnd(6, 9), P.z + Math.cos(a) * d, rnd(-0.5, 0.5), -0.5, rnd(-0.5, 0.5), 3.4, c < 0.45 ? HUE.ice : c < 0.8 ? HUE.gold : HUE.white, rnd(0.06, 0.12), 0, 2, 0.8); }
  }

  // ───────────────────────── what bursts
  private event(e: ActEvent, v: ActView, r: FxRigs) {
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
      case 'absorb': { const g = r.hero.guard; m.add(MARK.shield, g.x, g.y, g.z, HUE.ice, 0.55, { lie: face, from: 1, to: 2.3, near: 0.8 }); m.add(MARK.star, g.x, g.y, g.z, HUE.gold, 0.22, { lie: face, from: 0.8, to: 1.2, near: 1, par: 11 }); s.burst(g, 22, 7, HUE.gold, 0.055, 0.5, 0.4, Math.sin(H.theta) * 0.4, Math.cos(H.theta) * 0.4); s.dust(H.x, H.z, 6, 2.5, HUE.dust, 0.3, 0.5); this.flash = Math.max(this.flash, 0.35); break; }
      case 'reflect': { const g = r.hero.guard, dx = -Math.sin(H.theta), dz = -Math.cos(H.theta); m.add(MARK.shield, g.x, g.y, g.z, HUE.ice, 0.55, { lie: face, from: 1.2, to: 3, near: 0.8 }); m.add(MARK.star, g.x, g.y, g.z, HUE.ice, 0.26, { lie: face, from: 0.9, to: 1.6, near: 0.2, par: 13 }); m.add(MARK.time, P.x, 0.06, P.z, HUE.ice, 0.6, { lie: floor, from: 0.5, to: 3.6 }); s.burst(g, 34, 10, HUE.ice, 0.06, 0.55, 0.2, dx * 0.9, dz * 0.9, 3); this.flash = Math.max(this.flash, 0.6); break; }
      case 'shieldBreak': { const g = r.hero.guard; m.add(MARK.star, g.x, g.y, g.z, HUE.ice, 0.3, { lie: face, from: 1, to: 1.7, near: 1, par: 9 }); s.flakes(g, 34, 5, HUE.ice, 0.1, 0.9, 9); break; }
      case 'slash': this.slashAge = 0; this.slashN = e.n; this.slashTurn = e.degrees * RAD; break;
      case 'hit': this.hit(e.part === 'armour', e.power, e.n, e.x, e.y, e.z, H.theta); break;
      case 'epicReady': m.add(MARK.time, P.x, 0.06, P.z, HUE.ice, 0.7, { lie: floor, from: 0.4, to: 2.4 }); m.add(MARK.ray, P.x, 0, P.z, HUE.blue, 0.8, { lie: stand, from: 2, to: 3, near: -0.5 }); for (let i = 0; i < 16; i++) s.one(P.x + rnd(-0.8, 0.8), rnd(0.1, 1.4), P.z + rnd(-0.8, 0.8), 0, rnd(1.5, 3.5), 0, 0.9, HUE.ice, 0.2, 0, 3, 0); break;
      case 'raise': m.add(MARK.shock, P.x, 0.05, P.z, HUE.ice, 0.5, { lie: floor, from: 0.4, to: 3 }); m.add(MARK.ray, P.x, 0, P.z, HUE.ice, 0.7, { lie: stand, from: 5, to: 7, near: -0.6 }); s.dust(P.x, P.z, 12, 4, HUE.dust, 0.4, 0.7); break;
      case 'epic': this.epic(P, H.theta); break;
      case 'stun': { r.boss.point('head', a); m.add(MARK.star, a.x, a.y, a.z, HUE.gold, 0.35, { lie: face, from: 1.5, to: 2.4, near: 2, par: 12 }); s.burst(a, 26, 8, HUE.gold, 0.06, 0.7, 0.5); this.flash = Math.max(this.flash, 0.5); break; }
      case 'break': this.burst(r.boss.point(e.part, a), B.x, B.z, e.part === 'core'); break;
      case 'hurt': this.eu.hurt.value = 1; a.set(P.x, P.y + 1, P.z); m.add(MARK.star, a.x, a.y, a.z, HUE.gold, 0.28, { lie: face, from: 1, to: 1.7, near: 1, par: 10 }); s.burst(a, 24, 7, HUE.gold, 0.055, 0.55, 0.5); for (let i = 0; i < 4; i++) { b.set(a.x + rnd(-0.8, 0.8), a.y + rnd(-0.9, 0.9), a.z + rnd(-0.8, 0.8)); c.set(a.x + rnd(-0.8, 0.8), a.y + rnd(-0.9, 0.9), a.z + rnd(-0.8, 0.8)); this.arcs.bolt(b, c, HUE.gold, 0.035, 0.6, 0.3, i * 0.07); } break;
      case 'heal': for (let i = 0; i < 18; i++) { const w = i / 18 * TAU; s.one(P.x + Math.sin(w) * 0.8, 0.2 + i * 0.05, P.z + Math.cos(w) * 0.8, -Math.cos(w), 1.6, Math.sin(w), 1.1, i % 2 ? HUE.ice : HUE.white, 0.22, 0, 3, 0, i * 0.02); } break;
      case 'phase': if (e.index > 0) this.storm(B.x, B.z, 5); break;
      case 'final': s.dust(B.x, B.z, 24, 6, HUE.dust, 0.9, 1.1, 2); this.flash = Math.max(this.flash, 0.7); break;
      case 'won': m.add(MARK.time, P.x, 0.07, P.z, HUE.ice, 1.2, { lie: floor, from: 1, to: 8 }); a.set(P.x, 2, P.z); s.flakes(a, 40, 8, HUE.ice, 0.1, 2.4, 4); s.flakes(a, 30, 8, HUE.gold, 0.1, 2.4, 4); break;
      default: break;
    }
  }
  /** The last blow has landed: the storm bursts into light. */
  private triumph(v: ActView, r: FxRigs) {
    const m = this.marks, s = this.sparks, B = v.boss, a = r.boss.point('core', this.a); this.flash = 1; m.add(MARK.shock, B.x, 0.05, B.z, HUE.ice, 1.1, { lie: floor, from: 1, to: 13 }); m.add(MARK.time, B.x, 0.07, B.z, HUE.white, 1.5, { lie: floor, from: 1, to: 11 }, 0.15); m.add(MARK.star, a.x, a.y, a.z, HUE.ice, 0.55, { lie: face, from: 2.6, to: 4.4, near: 2, par: 15 }); m.add(MARK.ray, B.x, 0, B.z, HUE.ice, 1.4, { lie: stand, from: 9, to: 15, near: -1 });
    s.burst(a, 60, 13, HUE.ice, 0.07, 1, 0.5); s.flakes(a, 50, 10, HUE.ice, 0.11, 2.4, 4); s.flakes(a, 50, 10, HUE.gold, 0.11, 2.4, 4); this.props?.burst(a.x, a.y, a.z, { n: 14, power: 1, mix: ['plate', 'gold', 'nut', 'coil'] });
  }
  private strike(id: AttackId, x: number, z: number, v: ActView, r: FxRigs) {
    const m = this.marks, s = this.sparks, B = v.boss, { a, b, c } = this;
    switch (id) {
      case 'stab': m.add(MARK.crack, x, 0.04, z, HUE.gold, 2.9, { lie: floor, from: 2.1 }); m.add(MARK.shock, x, 0.06, z, HUE.gold, 0.5, { lie: floor, from: 0.6, to: 4.2 }); a.set(x, 0.4, z); m.add(MARK.star, x, 0.6, z, HUE.gold, 0.26, { lie: face, from: 1.2, to: 1.9, near: 0.6, par: 12 });
        for (let i = 0; i < 5; i++) { const w = i / 5 * TAU + rnd(); b.set(x + Math.sin(w) * rnd(1.4, 2.4), 0.06, z + Math.cos(w) * rnd(1.4, 2.4)); this.arcs.bolt(a, b, HUE.gold, 0.055, 0.7, 0.35, i * 0.02); } s.burst(a, 30, 8, HUE.gold, 0.06, 0.6, 0.8); s.dust(x, z, 14, 4.5, HUE.dust, 0.55, 0.8); this.props?.burst(x, 0.1, z, BITS_FLOOR); this.flash = Math.max(this.flash, 0.55); break;
      case 'sweep': for (let i = 0; i < 16; i++) { const w = B.yaw + (i / 15 * 2 - 1) * 1.5, d = v.hero.r + rnd(-0.6, 0.6), t = (v.boss.attack?.side === 'L' ? i : 15 - i) / 15 * 0.3; s.one(B.x + Math.sin(w) * d, SWEEP_Y + rnd(-0.1, 0.3), B.z + Math.cos(w) * d, rnd(-3, 3), rnd(0, 3), rnd(-3, 3), 0.5, HUE.gold, 0.05, 0.05, 0, 6, t); } break;
      case 'wave': m.add(MARK.shock, B.x, 0.05, B.z, HUE.cream, 0.5, { lie: floor, from: 1.5, to: 5.5 }); s.dust(B.x, B.z, 16, 5, HUE.dust, 0.6, 0.8, 2.6);
        for (let i = 0; i < 2; i++) { r.boss.point(i ? 'clawR' : 'clawL', a); a.y = 0.15; m.add(MARK.crack, a.x, 0.04, a.z, HUE.gold, 1.3, { lie: floor, from: 1.4 }); m.add(MARK.star, a.x, 0.4, a.z, HUE.gold, 0.25, { lie: face, from: 1, to: 1.6, near: 1, par: 10 }); s.burst(a, 12, 7, HUE.gold, 0.055, 0.5, 0.9); for (let j = 0; j < 2; j++) { b.set(a.x + rnd(-2, 2), 7 + rnd(3), a.z + rnd(-2, 2)); this.arcs.bolt(b, a, HUE.gold, 0.10, 1.6, 0.3, j * 0.05); } } this.flash = Math.max(this.flash, 0.7); break;
      case 'roll': { const d = Math.atan2(x - B.x, z - B.z), px = B.x + Math.sin(d) * 2.8, pz = B.z + Math.cos(d) * 2.8; s.dust(px, pz, 9, 3, HUE.dust, 0.45, 0.6); a.set(px, 0.4, pz); s.burst(a, 14, 6, HUE.gold, 0.05, 0.5, 0.6, Math.sin(d) * 0.6, Math.cos(d) * 0.6); break; }
      case 'bolt': a.set(x, 0.5, z); m.add(MARK.star, x, 0.5, z, HUE.gold, 0.2, { lie: face, from: 0.6, to: 1, near: 0.4, par: 8 }); s.burst(a, 10, 5, HUE.gold, 0.045, 0.4, 0.6); break;
      case 'charge': a.set(x, 0.9, z); m.add(MARK.star, x, 1.1, z, HUE.gold, 0.4, { lie: face, from: 2, to: 3.2, near: 2, par: 14 }); m.add(MARK.shock, x, 0.05, z, HUE.gold, 0.6, { lie: floor, from: 1, to: 6.5 }); m.add(MARK.crack, x, 0.04, z, HUE.gold, 2, { lie: floor, from: 2.6 }); s.burst(a, 44, 11, HUE.gold, 0.07, 0.8, 0.5); s.dust(x, z, 26, 6, HUE.dust, 0.9, 1.1, 1); this.props?.burst(x, 0.8, z, BITS_WALL); for (let i = 0; i < 5; i++) { b.set(x + rnd(-3, 3), rnd(0.1, 3), z + rnd(-3, 3)); this.arcs.bolt(a, b, HUE.gold, 0.07, 1, 0.4, i * 0.04); } this.flash = Math.max(this.flash, 0.7); break;
      case 'claw': { const w = B.yaw, d = 3.9, side = v.boss.attack?.side === 'L' ? 1 : -1; m.add(MARK.claw, B.x + Math.sin(w) * d, 1.2, B.z + Math.cos(w) * d, HUE.gold, 0.32, { lie: face, from: 2, near: 1.2, turn: side < 0 ? Math.PI - 0.35 : 0.35 }); c.set(B.x + Math.sin(w) * d, 0.3, B.z + Math.cos(w) * d); s.burst(c, 14, 6, HUE.gold, 0.05, 0.45, 0.7); s.dust(c.x, c.z, 8, 3, HUE.dust, 0.4, 0.6); break; }
    }
  }
  /** A ball leaves the cannon. */
  private muzzle(v: ActView, boss: BossRig) {
    const a = boss.point('cannon', this.a), h = v.hero; this.marks.add(MARK.star, a.x, a.y, a.z, HUE.gold, 0.22, { lie: face, from: 0.9, to: 1.6, near: 1, par: 9 }); this.sparks.burst(a, 12, 7, HUE.cream, 0.05, 0.35, 0.1, Math.sin(h.theta) * 0.8, Math.cos(h.theta) * 0.8, 2); this.flash = Math.max(this.flash, 0.25);
  }
  /** Blows on armour only ring; on a weak place they flash blue, more with every blow of the combination. */
  private hit(armour: boolean, power: number, n: number, x: number, y: number, z: number, theta: number) {
    const m = this.marks, s = this.sparks, p = this.a.set(x, y, z), dx = Math.sin(theta), dz = Math.cos(theta);
    if (armour) { m.add(MARK.star, x, y, z, HUE.grey, 0.18, { lie: face, from: 0.5, to: 0.85, near: 1.6, par: 7 }); s.burst(p, 12, 6, HUE.cream, 0.04, 0.4, 0.4, dx * 0.8, dz * 0.8); return; }
    // How far his guard was down (0 awake .. 1 helpless): the rules add 0.2 for every blow of the three. An opening must look like an opening.
    const open = n === 0 ? 1 : clamp((power - 0.2 * n - 0.15) / 0.3), big = n === 0 ? 1.5 * clamp(0.35 + 0.65 * power) : (0.5 + 0.07 * n) + open * (0.36 + 0.13 * n);
    m.add(MARK.star, x, y, z, HUE.ice, 0.22 + 0.12 * big, { lie: face, from: 1 * big, to: 2.1 * big, near: 2.2, par: n === 3 || n === 0 ? 14 : 10 }); m.add(MARK.glow, x, y, z, HUE.blue, 0.25, { lie: face, from: 1.6 * big, to: 2.6 * big, near: 2, par: 0 });
    s.burst(p, Math.round(8 + 26 * big), 6 + 5 * big, HUE.ice, 0.055, 0.55, 0.3, dx * 0.5, dz * 0.5); s.burst(p, Math.round(4 + 16 * big * open), 6 + 3 * open, HUE.gold, 0.05 + 0.015 * open, 0.6, 0.6, dx * 0.4, dz * 0.4);
    if (open > 0.5 && n > 0 && n < 3) { m.add(MARK.shock, x, y, z, HUE.cream, 0.22, { lie: face, from: 0.5, to: 2 * big, near: 2, par: 0.3 }); for (let i = 0; i < n; i++) { this.b.set(x + rnd(-1.5, 1.5), y + rnd(-0.8, 1.3), z + rnd(-1.5, 1.5)); this.arcs.bolt(p, this.b, HUE.gold, 0.05, 0.7, 0.24, i * 0.05); } this.props?.burst(x, y, z, BITS_SOFT); this.flash = Math.max(this.flash, 0.16 + 0.05 * n); }
    if (n === 3 || n === 0) { m.add(MARK.shock, x, y, z, HUE.ice, 0.24, { lie: face, from: 0.6, to: 2.6 * big, near: 2, par: 0.3 }); if (open > 0.5) m.add(MARK.shock, x, 0.05, z, HUE.cream, 0.4, { lie: floor, from: 0.8, to: 4.4 }); for (let i = 0; i < 2 + 3 * open; i++) { this.b.set(x + rnd(-1.6, 1.6), y + rnd(-1, 1.4), z + rnd(-1.6, 1.6)); this.arcs.bolt(p, this.b, HUE.gold, 0.05, 0.7, 0.3, i * 0.05); } this.props?.burst(x, y, z, open > 0.5 ? BITS_HIT : BITS_SOFT); this.flash = Math.max(this.flash, 0.3 * big); }
  }
  private epic(P: Vector3, theta: number) {
    const m = this.marks, s = this.sparks, dir = theta + Math.PI; this.flash = 1; this.travel.split(P.x, P.z, dir);
    m.add(MARK.ray, P.x, 0, P.z, HUE.ice, 0.6, { lie: stand, from: 9, to: 13, near: -0.8 }); m.add(MARK.shock, P.x, 0.05, P.z, HUE.ice, 0.6, { lie: floor, from: 0.8, to: 7.5 }); m.add(MARK.star, P.x + Math.sin(dir) * 1.4, 1.4, P.z + Math.cos(dir) * 1.4, HUE.ice, 0.3, { lie: face, from: 2, to: 3.2, near: 0.5, par: 14 });
    this.a.set(P.x, 1.2, P.z); s.burst(this.a, 40, 12, HUE.ice, 0.06, 0.7, 0.2, Math.sin(dir) * 0.8, Math.cos(dir) * 0.8, 2); s.dust(P.x, P.z, 22, 7, HUE.dust, 0.6, 0.9);
  }
  /** A battery goes: white, then glass, then rings and smoke. */
  private burst(p: Vector3, bx: number, bz: number, core: boolean) {
    const m = this.marks, s = this.sparks, w = Math.atan2(p.x - bx, p.z - bz), dx = Math.sin(w), dz = Math.cos(w); this.flash = 1;
    m.add(MARK.star, p.x, p.y, p.z, HUE.gold, 0.45, { lie: face, from: 2.4, to: 4.2, near: 2.5, par: 16 }); m.add(MARK.glow, p.x, p.y, p.z, HUE.gold, 0.6, { lie: face, from: 4, to: 6, near: 2, par: 1 }); m.add(MARK.shock, p.x, p.y, p.z, HUE.cream, 0.55, { lie: face, from: 0.8, to: 5, near: 2 }, 0.06); m.add(MARK.shock, p.x, 0.05, p.z, HUE.gold, 0.8, { lie: floor, from: 1, to: 8 }, 0.05);
    s.burst(p, 50, 13, HUE.gold, 0.07, 0.9, 0.4, dx * 0.6, dz * 0.6); s.burst(p, 30, 9, HUE.white, 0.05, 0.7, 0.5, dx * 0.4, dz * 0.4); s.flakes(p, 36, 7, HUE.glass, 0.11, 1.5, 9); for (let i = 0; i < 12; i++) s.one(p.x + rnd(-0.6, 0.6), p.y + rnd(-0.4, 0.6), p.z + rnd(-0.6, 0.6), dx * rnd(3), rnd(0.5, 2), dz * rnd(3), rnd(0.9, 1.6), HUE.smoke, rnd(0.6, 1.1), 0, 1, -0.6, 0.12);
    for (let i = 0; i < 9; i++) { this.b.set(p.x + rnd(-3, 3) + dx, Math.max(0.05, p.y + rnd(-2.4, 2.8)), p.z + rnd(-3, 3) + dz); this.arcs.bolt(p, this.b, HUE.gold, 0.08, 1.2, 0.35, i * 0.06); }
    this.props?.burst(p.x, p.y, p.z, core ? { n: 14, power: 0.8, mix: BATTERY } : { n: 26, power: 1.35, mix: BATTERY, dir: w });
  }
  private storm(x: number, z: number, n: number) { for (let i = 0; i < n; i++) { const w = i / n * TAU + rnd(), d = rnd(11, 14); this.a.set(x + Math.sin(w) * d, 16, z + Math.cos(w) * d); this.b.set(this.a.x + rnd(-1, 1), 0.1, this.a.z + rnd(-1, 1)); this.arcs.bolt(this.a, this.b, HUE.gold, 0.16, 3, 0.4, 0.15 + i * 0.13); } this.flash = 0.9; }
  /** One mote that flies into the point. */
  private gather(p: Vector3, from: number, c: Color) { const w = rnd(TAU), h = rnd(-1, 1), q = Math.sqrt(1 - h * h), life = 0.4, x = Math.cos(w) * q * from, y = h * from, z = Math.sin(w) * q * from, k = 1.1 / (1 - Math.exp(-1.1 * life)); this.sparks.one(p.x + x, Math.max(0.1, p.y + y), p.z + z, -x * k, -y * k, -z * k, life, c, 0.15, 0, 3, 0); }
  /** True once in `gap` seconds; slot 0..7. */
  private every(slot: number, gap: number, dt: number) { if ((this.beatAt[slot] += dt) < gap) return false; this.beatAt[slot] = Math.min(this.beatAt[slot] - gap, gap); return true; }
}
const STEAM = ['batteryR', 'batteryL', 'tail'] as const;
const BITS_FLOOR = { n: 7, power: 0.8, mix: ['nut', 'plate', 'nut'] as ('nut' | 'plate')[], size: 0.7 }, BITS_WALL = { n: 16, power: 1.2, mix: ['plate', 'nut', 'coil', 'gold'] as ('plate' | 'nut' | 'coil' | 'gold')[] }, BITS_SOFT = { n: 3, power: 0.8, mix: ['gold', 'nut', 'plate'] as ('plate' | 'gold' | 'nut')[], size: 0.65 }, BITS_HIT = { n: 8, power: 0.9, mix: ['plate', 'gold', 'nut'] as ('plate' | 'gold' | 'nut')[], size: 0.8 }, BATTERY: ('glass' | 'shard' | 'coil' | 'nut' | 'plate')[] = ['glass', 'shard', 'glass', 'coil', 'nut', 'plate'];
