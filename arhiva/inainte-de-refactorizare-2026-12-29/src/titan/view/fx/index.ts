/**
 * All the light of Spinarea. Gold comes at you, blue is yours. What lasts is drawn from the view, so any moment can be shown alone; events add what bursts.
 * The root hangs on the plate: every number here is in plate coordinates and tilts with it. Everything comes from pools made once; the marks, arcs and sparks are those of the fight with the scorpion.
 */
import { Group, Mesh, PlaneGeometry, Vector3, type Color, type IUniform } from 'three';
import { Arcs } from '../../../act/view/fx/arcs.ts';
import { clamp, damp, ease, HUE, light, RAD, rnd, TAU, u, type U } from '../../../act/view/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../../act/view/fx/marks.ts';
import { Sparks } from '../../../act/view/fx/sparks.ts';
import { HERO, MASTS, PLATE } from '../../frame.ts';
import type { MastId, Threat, ThreatId, TitanEvent, TitanProps, TitanView } from '../../types.ts';
import { SHOW } from '../../art/show.ts';
import type { TitanHeroRig } from '../hero.ts';
import { Bolts } from './bolts.ts';
import { PlateFx } from './plate.ts';
import { Signs } from './signs.ts';

export interface FxRigs { hero: TitanHeroRig; props: Pick<TitanProps, 'top'> }
const { floor, face, stand } = LIE;
/** Places of the live marks. */
const ORB = 0, HEAD = 5, UNDER = 8, AIM = 12, TIP = 13, SLASH = 14, READY = 15, HALO = 16;
/** Edge of the picture: warm when hurt, cool in slow time, lines that run outwards when he is thrown. Drawn only while it is seen. */
const EDGE_V = 'varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }';
const EDGE_F = `varying vec2 p; uniform float hurt, cool, rush, time; void main() { float r = length(p * vec2(.86, .92)), e = smoothstep(.62, 1.3, r), a = atan(p.y, p.x) / TAU; vec4 o = vec4(0.);
  over(o, vec3(1., .30, .16), e * .62 * hurt); over(o, vec3(.20, .62, 1.), e * .42 * cool); if (rush > 0.) { float n = hash(floor(a * 90.) + floor(time * 24.) * 3.); over(o, vec3(.88, .98, 1.), rush * .5 * step(.72, n) * smoothstep(.75 + .3 * n, 1.25, r) * smoothstep(.5, .2, abs(fract(a * 90.) - .5))); } gl_FragColor = o; }`;
/** The effects of the fight are written in world coordinates; here they shall live on the plate. */
function onPlate(m: Mesh, change?: [string, string]) {
  const s = m.material as unknown as { vertexShader: string; fragmentShader: string }; s.vertexShader = s.vertexShader.replace(/\bviewMatrix\b/g, 'modelViewMatrix'); if (change) s.vertexShader = s.vertexShader.replace(...change);
  s.fragmentShader = s.fragmentShader.replace(/over\(o, SHADE/g, 'over(o, (c.b > c.r ? NIGHT : SHADE)'); return m;          // blue light has a blue edge against the sky, not a brown one
}
const falls = (t: Threat) => t.kind === 'fall';
const lane = (t: Threat) => t.kind === 'crate' && t.stage !== 'after';
const SIZE: Record<ThreatId, number> = { zap: 1, crate: 0.7, wave: 0.5, tail: 0.8, flea: 0.6, fall: 1.6 };

export class Fx {
  readonly root = new Group(); readonly time: IUniform<number> = u(0);
  readonly signs = new Signs(this.time); readonly marks = new Marks(this.time, 72); readonly arcs = new Arcs(this.time, 44); readonly sparks = new Sparks(this.time, 760); readonly bolts = new Bolts(this.time); readonly plate = new PlateFx(this.time);
  /** For the lights: share of gold near the hero, a flash of the whole sky, both 0..1; and light that bursts on the hero alone. */
  gold = 0; flash = 0; shine = 0;
  private readonly edge: Mesh; private readonly eu: U = { hurt: u(0), cool: u(0), rush: u(0), time: this.time };
  private readonly a = new Vector3(); private readonly b = new Vector3(); private readonly c = new Vector3(); private readonly d = new Vector3(); private readonly up = new Vector3();
  private crashes = 0;
  /** The golden lightning of this picture: 1 = caught by the shield, 2 = by the sword, which draws its own. */
  private soft = 0; private slashAge = 9; private slashN = 1; private slashTurn = 0; private readonly slashAt = new Vector3(); private ghosts = 0; private ghostWait = 0; private readonly beatAt = new Float32Array(10);
  /** Direction of the last throw, and the way of the bolts that are flying: the picture bends them, the rules only know how far they are. */
  private thrown = 60; private readonly ways = Array.from({ length: 4 }, () => ({ id: -1, seen: false, power: 1, to: null as MastId | null, from: new Vector3(), mid: new Vector3(), end: new Vector3() }));
  constructor() {
    this.edge = new Mesh(new PlaneGeometry(2, 2), light(this.eu, EDGE_V, EDGE_F, { depth: false })); this.edge.frustumCulled = false; this.edge.renderOrder = 20; this.edge.visible = false;
    onPlate(this.sparks.mesh, ['at.y < .04 && kind != 1.', `at.y < .04 && kind != 1. && abs(at.x) < ${(PLATE.half + 0.1).toFixed(1)} && at.z > ${(PLATE.front - 0.3).toFixed(1)}`]);
    this.root.add(this.signs.root, this.plate.root, onPlate(this.marks.mesh), onPlate(this.arcs.mesh), this.sparks.mesh, this.bolts.mesh, this.edge); this.root.name = 'fx';
  }
  reset() { this.signs.clear(); this.plate.clear(); for (const x of [this.marks, this.arcs, this.sparks, this.bolts]) x.clear(); this.eu.hurt.value = this.eu.cool.value = this.eu.rush.value = 0; this.edge.visible = false; this.slashAge = 9; this.crashes = SHOW.crash.n; this.gold = this.flash = this.shine = this.ghosts = 0; for (const w of this.ways) w.id = -1; }
  /** Shows one of everything, for compiling. */
  warm(on: boolean) { this.signs.warm(on); this.plate.warm(on); this.edge.visible = on; for (const m of [this.marks.mesh, this.arcs.mesh, this.sparks.mesh, this.bolts.mesh]) m.visible = true; }

  /** dt: seconds of the game (bent by slow motion), real: seconds of the player. */
  update(v: TitanView, events: readonly TitanEvent[], r: FxRigs, dt: number, real: number) {
    this.time.value += dt; let soft = 0; for (const e of events) if (e.type === 'steal') soft = 2; else if (e.type === 'reflect' || e.type === 'absorb') soft = Math.max(soft, 1); this.soft = soft; this.flash = damp(this.flash, 0, 8, real); this.shine = damp(this.shine, 0, 5, real);
    for (const e of events) this.event(e, v, r);
    this.signs.update(v, dt); this.plate.update(v.lurch === null ? v.tilt : 0, v.hero.slip, v.hero.x, v.threats.some(lane), dt); this.threats(v, r, dt); this.mine(v, r, dt); this.around(v, r, dt); this.show(dt);
    const eu = this.eu, h = v.hero.act; eu.hurt.value = damp(eu.hurt.value, 0, 2.6, real); eu.cool.value = damp(eu.cool.value, v.state === 'play' && v.pace > 0.02 && v.pace < 0.8 ? (SHOW.age < 2 || v.threats.some(falls) ? 0.35 : 1) : 0, 9, real); eu.rush.value = damp(eu.rush.value, h === 'dash' ? 0.6 : v.lurch !== null ? 0.8 * Math.sin(Math.PI * v.lurch) : 0, 8, real); this.edge.visible = eu.hurt.value + eu.cool.value + eu.rush.value > 0.02;
    let near = 0; for (const t of v.threats) if (t.stage !== 'after') near = Math.max(near, 0.3 + 0.5 * (t.stage === 'hit' ? 1 : t.k)); this.gold = damp(this.gold, near * (1 - 0.3 * v.storm.held), 8, real);
    this.marks.flush(); this.arcs.flush(); this.sparks.flush(); this.bolts.flush();
  }

  // ───────────────────────── what is there as long as the view says so
  private threats(v: TitanView, { hero, props }: FxRigs, dt: number) {
    const m = this.marks, s = this.sparks, { a, b } = this; let orb = 0, flea = 0;
    // A mast that loads: a ball of gold grows on its top, motes fly into it.
    for (const x of v.masts) if (x.load > 0.02 && x.state === 'awake') {
      props.top(x.id, a); if (orb < 3) m.live(ORB + orb, MARK.orb, a.x, a.y, a.z, HUE.gold, 0.5, face, (0.7 + 1.5 * x.load) * (x.id === 'D' ? 1.6 : 1), 1.5); orb++; if (this.every(0, 0.03, dt)) this.gather(a, 3.4, HUE.gold, 0.28);
    } else if (x.state === 'stunned' && this.every(1, 0.12, dt)) { props.top(x.id, a); b.set(a.x + rnd(-2, 2), a.y - rnd(0.5, 4), a.z + rnd(-0.5, 1.5)); this.arcs.bolt(a, b, HUE.ice, 0.07, 0.9, 0.2); }
    for (const t of v.threats) {
      if (t.stage === 'after') continue;
      if (t.kind === 'flea') {
        // A dashed line shows its leap; in the air only the rest of it is left.
        const x = this.signs.landing(t, v.hero.x); if (flea < 3) { a.set(t.x, t.y + 0.35, t.z); b.set(x, t.stage === 'warn' ? 0.9 : 0.7, 0); this.arcs.live(flea, a, b, HUE.gold, 0.035 + 0.03 * (t.stage === 'warn' ? t.k : 1), 0, true); m.live(UNDER + flea, MARK.under, t.x, 0.05, t.z, HUE.gold, 0.5, floor, 0.55); } flea++;
      } else if (t.kind === 'wave') {
        if (t.stage === 'hit' && this.every(2, 0.016, dt)) { const x = rnd(-PLATE.half, PLATE.half); s.one(x, t.h, t.z, rnd(-0.6, 0.6), rnd(1.5, 4), rnd(1, 3), 0.45, HUE.cream, 0.05, 0.03, 0, 9); if (rnd() < 0.4) s.one(x, 0.2, t.z - 0.4, 0, 0.6, -1, 0.6, HUE.dust, 0.5, 0, 1, -0.2); }
      } else if (t.kind === 'crate') {
        if (this.every(3, 0.02, dt) && Math.abs(t.v) > 0.3) s.one(t.x - Math.sign(t.v) * t.size * 0.45, 0.06, rnd(-0.5, 0.5) * t.size, -t.v * rnd(0.1, 0.5), rnd(0.8, 3), rnd(-1, 1), 0.4, rnd() < 0.6 ? HUE.gold : HUE.cream, 0.045, 0.035, 0, 9);
      } else if (t.kind === 'zap') {
        // While it is locked the air above the place already crackles: from there it will fall.
        if (t.locked && t.stage === 'warn' && this.every(4, 0.05, dt)) { a.set(t.x + rnd(-1, 1) * t.r, 0.06, rnd(-1, 1) * t.r); b.set(a.x + rnd(-0.3, 0.3), rnd(0.8, 2), a.z); this.arcs.bolt(a, b, HUE.gold, 0.03, 0.4, 0.14); }
      } else if (t.kind === 'tail') { if (t.stage === 'hit' && this.every(5, 0.014, dt)) s.one(t.x + rnd(-1.6, 1.6), t.y + rnd(0, 0.5), rnd(-1, 0.6), (t.side === 'L' ? 1 : -1) * rnd(4, 9), rnd(-0.5, 1.5), rnd(-1, 1), 0.4, HUE.gold, 0.05, 0.05, 0, 4); }
      else if (this.every(6, 0.04, dt)) { props.top(t.mast, a); s.one(a.x + rnd(-1, 1), a.y - rnd(0, 3), a.z + rnd(-1, 1), rnd(-2, 2), rnd(-1, 2), rnd(-1, 3), 0.7, rnd() < 0.5 ? HUE.gold : HUE.cream, 0.09, 0.04, 0, 7); if (rnd() < 0.3) s.one(a.x + rnd(-1, 1), a.y - 2, a.z, rnd(-1, 1), 1, 1, 1.1, HUE.smoke, 1.3, 0, 1, -0.4); }
    }
    void hero;
  }
  /** The storm above him, the lightning in his blade, the one he has thrown. */
  private mine(v: TitanView, { hero, props }: FxRigs, dt: number) {
    const m = this.marks, s = this.sparks, H = v.hero, S = v.storm, { a, b, c } = this, tip = hero.tip, hilt = hero.hilt, held = S.held, playing = v.state === 'play' && v.lurch === null;
    if (held > 0) {
      // The blade is alive: lightning winds along it, light around him, and sparks leave towards the mast he would hit.
      const w = 0.013 + 0.006 * held; a.lerpVectors(hilt, tip, 0.06); b.lerpVectors(hilt, tip, 1.05); this.arcs.live(4, a, b, HUE.ice, w, 0.26 + 0.1 * held); if (held > 1) this.arcs.live(5, a, b, HUE.ice, w * 0.8, 0.4 + 0.14 * held); if (held > 2) this.arcs.live(6, b, a, HUE.white, w * 0.7, 1.1);
      m.live(TIP, MARK.orb, tip.x, tip.y, tip.z, HUE.ice, 0.5, face, 0.2 + 0.1 * held, 0.2); m.live(HALO, MARK.glow, hero.chest.x, hero.chest.y + 0.1, -0.5, HUE.blue, 0.5 - 0.08 * held, face, 1.2 + 0.55 * held, -0.5, 0, 0); m.live(UNDER + 3, MARK.glow, H.x, 0.05, 0, HUE.blue, 0.42 - 0.06 * held, floor, 1.4 + 0.7 * held, 0, 0, 0);
      if (this.every(7, 0.2 / held, dt)) { a.lerpVectors(hilt, tip, rnd(0.3, 1)); b.set(a.x + rnd(-0.9, 0.9), a.y + rnd(-0.8, 0.8), a.z + rnd(-0.6, 0.3)); this.arcs.bolt(a, b, HUE.ice, 0.014 + 0.004 * held, 0.5, 0.16); }
      if (held === 3 && this.every(8, 0.12, dt)) { const w3 = rnd(TAU); a.set(H.x + Math.cos(w3) * 0.3, 0.3, Math.sin(w3) * 0.3); b.set(H.x + Math.cos(w3) * rnd(1, 2), 0.05, Math.sin(w3) * rnd(1, 1.8)); this.arcs.bolt(a, b, HUE.ice, 0.03, 0.5, 0.18); }
      if (S.aim && this.every(6, 0.045, dt)) { props.top(S.aim, a).sub(tip).normalize(); const f = rnd(5, 11); s.one(tip.x, tip.y, tip.z, a.x * f + rnd(-0.6, 0.6), a.y * f + rnd(-0.6, 0.6), a.z * f, 0.5, HUE.ice, 0.05, 0.035, 0, 0); }
      if (S.aim) { props.top(S.aim, a); m.live(AIM, MARK.aim, a.x, a.y, a.z, HUE.ice, 0.55 + 0.35 * Math.sin(this.time.value * 7), face, S.aim === 'D' ? 3 : 2.1, 2); }
    }
    if (H.act === 'raise') {
      const k = Math.max(S.next, S.sky * 0.3); if (this.every(9, 0.03 - 0.012 * k, dt)) this.gather(tip, 2.6, HUE.ice, 0.16); if (!held) m.live(TIP, MARK.orb, tip.x, tip.y, tip.z, HUE.ice, 0.5, face, 0.2 + 0.35 * k, 0.2);
      // Thin feelers from the clouds: the next one is on its way, more and thicker the nearer it is.
      if (S.next > 0.25 && this.every(8, 0.17 - 0.11 * S.next, dt)) { b.copy(tip); a.set(tip.x + rnd(-4, 4), 15, -9); this.arcs.bolt(a, b.lerp(a, rnd(0.02, 0.5) * (1 - S.next)), HUE.ice, 0.018 + 0.03 * S.next, 1.4, 0.13); }
    } else if (playing && !held && S.sky > 0.05 && (H.act === 'move' || H.act === 'dash' || H.act === 'jump' || H.act === 'duck')) {
      // The storm waits for him: a soft ring at his feet, motes that rise along the blade, now and then a small spark that reaches for the sky.
      const k = ease(S.sky), beat = 0.5 + 0.5 * Math.sin(this.time.value * 3.2); m.live(READY, MARK.glow, H.x, 0.05, 0, HUE.blue, 0.62 - 0.1 * beat * k, floor, 1.35 * k, 0, 0, 0);
      if (this.every(9, 0.16 / k, dt)) { const w = rnd(TAU); s.one(H.x + Math.cos(w) * 0.8, rnd(0.1, 0.5), Math.sin(w) * 0.8, 0, rnd(1.4, 2.6), 0, 0.8, HUE.ice, 0.12, 0, 3, 0); }
      if (S.sky >= 1 && this.every(7, 0.42, dt)) { a.copy(tip); b.set(tip.x + rnd(-0.8, 0.8), tip.y + rnd(1.2, 2.2), tip.z - 0.6); this.arcs.bolt(a, b, HUE.ice, 0.024, 0.45, 0.2); m.add(MARK.glow, tip.x, tip.y, tip.z, HUE.blue, 0.35, { lie: face, from: 0.6, to: 0.9, par: 0.3 }); }
      if (S.sky >= 1 && this.every(8, 1.5, dt)) { const x = rnd(-22, 22); a.set(x, 34, -52); b.set(x + rnd(-7, 7), 15 + rnd(5), -50); this.bolts.strike(a, b, HUE.ice, { width: 0.1, jag: 4, life: 0.35, twigs: 2, reach: 7 }); }
    }
    // ── thrown lightning
    for (const w of this.ways) w.seen = false; let slot = 0;
    for (const x of v.bolts) {
      let w = this.ways.find((y) => y.id === x.id); if (!w) { w = this.ways.find((y) => y.id < 0 || !v.bolts.some((z) => z.id === y.id)) ?? this.ways[0]; w.id = x.id; w.from.set(x.from.x, x.from.y, -0.7); this.route(w, x.to, x.power, props); }
      w.seen = true; if (x.to) props.top(x.to, w.end); const size = 0.10 + 0.075 * x.power, k = ease(x.k) * 0.4 + x.k * 0.6, tail = Math.max(0, k * 1.12 - 0.42), head = Math.min(1, 0.06 + k * 0.94); if (slot > 3) continue;
      this.bolts.fly(slot, w.from, w.end, w.mid, HUE.ice, HUE.ice, size * 1.15, head, tail); this.along(w, head, c); m.live(HEAD + slot % 3, MARK.orb, c.x, c.y, c.z, HUE.ice, 0.5, face, (0.55 + 0.4 * x.power) * (1 + 0.8 * k), 0.8);
      for (let i = 0; i < x.power; i++) if (this.every(5, 0.01, dt)) { this.along(w, rnd(tail, head), a); s.one(a.x + rnd(-0.2, 0.2), a.y + rnd(-0.2, 0.2), a.z, rnd(-1.5, 1.5), rnd(-1.5, 1.5), rnd(-1.5, 1.5), 0.5, HUE.ice, 0.12 + 0.14 * k, 0, 3, 0); } slot++;
    }
    // Arrived: for a blink its whole way is lit.
    for (const w of this.ways) if (w.id >= 0 && !w.seen) { w.id = -1; if (w.to) this.bolts.strike(w.from, w.end, HUE.ice, { width: 0.04 + 0.03 * w.power, jag: 1.6, life: 0.3, bend: w.mid, twigs: 2 * w.power, reach: 2.5 + w.power }); }
  }
  /** Out along the blow first, then round to its goal; without a goal away into the clouds. */
  private route(w: Fx['ways'][number], to: MastId | null, power: number, props: FxRigs['props']) {
    const d = this.thrown * RAD, x = Math.cos(d), y = Math.sin(d); w.power = power; w.to = to; if (to) props.top(to, w.end); else w.end.set(w.from.x + x * 34, w.from.y + y * 16 + 14, -46);
    w.mid.lerpVectors(w.from, w.end, 0.38); w.mid.x += x * 7.5; w.mid.y = Math.max(0.6, w.mid.y + y * 5);
  }
  private along(w: Fx['ways'][number], k: number, out: Vector3) { const p = 1 - k; return out.set(0, 0, 0).addScaledVector(w.from, p * p).addScaledVector(w.mid, 2 * p * k).addScaledVector(w.end, k * k); }
  private around(v: TitanView, { hero }: FxRigs, dt: number) {
    const m = this.marks, s = this.sparks, H = v.hero, P = hero.feet;
    if (this.slashAge < 0.34) {
      // In front of the moving hero until it is drawn, then it hangs in the air.
      const n = this.slashN; if (this.slashAge < 0.1) this.slashAt.set(P.x, P.y + 1.35 + (n === 3 && Math.cos(this.slashTurn) < 0 ? 0.45 : 0), n === 3 ? -1.7 : -1.35);
      m.live(SLASH, MARK.slash, this.slashAt.x, this.slashAt.y, this.slashAt.z, HUE.ice, this.slashAge / (n === 3 ? 0.34 : 0.27), face, n === 3 ? 3.1 : n === 2 ? 2.6 : 2.35, 0.3, this.slashTurn, n); this.slashAge += dt;
    }
    if (this.ghosts > 0 && (this.ghostWait -= dt) <= 0) { this.ghosts--; this.ghostWait = HERO.dashTime / 4; m.add(MARK.ghost, P.x, P.y + 0.88, 0, HUE.ice, 0.42, { lie: stand, from: 0.95, near: -0.3, seed: clamp(-H.v * 0.12, -1, 1) }); }
    if (Math.abs(H.slip) > 0.15 && H.act !== 'over' && H.y < 0.05 && this.every(4, 0.03, dt)) { const w = -Math.sign(H.slip); s.one(P.x + rnd(-0.35, 0.35), 0.07, rnd(-0.2, 0.3), w * rnd(0.5, 2.5), rnd(0.5, 1.8), rnd(-0.5, 0.5), 0.35, rnd() < 0.6 ? HUE.cream : HUE.gold, 0.035, 0.035, 0, 8); }          // his feet scrape
    else if (H.act === 'move' && Math.abs(H.v) > 2 && this.every(4, 0.13, dt)) s.one(P.x, 0.15, 0, rnd(-0.5, 0.5), 0.5, rnd(-0.5, 0.5), 0.5, HUE.dust, 0.28, 0, 1, -0.2);
    if (H.act === 'over') { const x = Math.sign(H.x || 1) * (PLATE.half - 0.1); this.a.set(x, 0.12, 0); this.b.copy(hero.chest); if (this.b.y < 0.5) this.arcs.live(7, this.a, this.b, HUE.ice, 0.045, 0.1, true); m.live(READY, MARK.orb, x, 0.15, 0, HUE.ice, 0.5, face, 0.38, 0.3); }      // held by a thread of his own light
    if (v.lurch !== null && this.every(3, 0.02, dt)) s.one(P.x + rnd(-0.4, 0.4), P.y + rnd(0.2, 1.4), P.z + 0.3, rnd(-1, 1), rnd(-1, 1), rnd(1, 4), 0.9, HUE.ice, 0.34, 0, 3, 0);
    if (v.state === 'won' && this.every(3, 0.02, dt)) { const c = rnd(); s.one(P.x + rnd(-8, 8), rnd(6, 9), rnd(-6, 2), rnd(-0.5, 0.5), -0.5, rnd(-0.5, 0.5), 3.4, c < 0.45 ? HUE.ice : c < 0.8 ? HUE.gold : HUE.white, rnd(0.06, 0.12), 0, 2, 0.8); }
  }

  // ───────────────────────── what bursts
  private event(e: TitanEvent, v: TitanView, r: FxRigs) {
    const m = this.marks, s = this.sparks, H = v.hero, P = r.hero.feet, { a, b, c } = this;
    switch (e.type) {
      case 'lock': this.signs.lock(); break;
      case 'strike': this.strike(e.threat, e.id, e.x, e.z, v, r); break;
      case 'footfall': { this.plate.shake(0.35 + e.power); const w = e.side === 'L' ? -1 : 1; for (let i = 0; i < 10 + 16 * e.power; i++) s.one(w * (PLATE.half - 0.2), 0.1, rnd(PLATE.front, 2), w * rnd(-0.6, 1.6), rnd(0.6, 2.4) * (0.5 + e.power), rnd(-0.6, 0.6), rnd(0.7, 1.2), HUE.dust, rnd(0.35, 0.8) * (0.6 + 0.6 * e.power), 0, 1, -0.1); break; }
      case 'dash': this.ghosts = 4; this.ghostWait = 0; s.dust(H.x, 0, 5, 2.5, HUE.dust, 0.35, 0.5); break;
      case 'jump': m.add(MARK.shock, H.x, 0.06, 0, HUE.ice, 0.35, { lie: floor, from: 0.3, to: 1.5 }); s.dust(H.x, 0, 7, 2.6, HUE.dust, 0.35, 0.5); break;
      case 'land': m.add(MARK.shock, H.x, 0.06, 0, HUE.white, 0.3, { lie: floor, from: 0.3, to: 1.8 }); s.dust(H.x, 0, 12, 4, HUE.dust, 0.42, 0.6); break;
      case 'duck': s.dust(H.x, 0, 5, 1.8, HUE.dust, 0.3, 0.45); break;
      case 'evade':
        if (e.perfect) { m.add(MARK.time, H.x, 0.07, 0, HUE.ice, 0.75, { lie: floor, from: 0.6, to: 4.6 }); m.add(MARK.time, H.x, P.y + 1, 0, HUE.ice, 0.5, { lie: face, from: 0.4, to: 2.3, near: -0.8 }); a.set(H.x, P.y + 1, 0); s.burst(a, 14, 6, HUE.ice, 0.05, 0.5, 0.1, 0, 0, 0); }
        else m.add(MARK.shock, H.x, 0.07, 0, HUE.ice, 0.35, { lie: floor, from: 0.4, to: 1.7 });
        break;
      case 'shield': if (e.on) { const g = r.hero.guard; m.add(MARK.shield, g.x, g.y, g.z, HUE.ice, 0.3, { lie: face, from: 0.5, to: 1.15, near: 0.3 }); } break;
      case 'absorb': { const g = r.hero.guard; m.add(MARK.shield, g.x, g.y, g.z, HUE.ice, 0.55, { lie: face, from: 1, to: 2.3, near: 0.8 }); m.add(MARK.star, g.x, g.y, g.z, HUE.gold, 0.22, { lie: face, from: 0.8, to: 1.2, near: 1, par: 11 }); s.burst(g, 22, 7, HUE.gold, 0.055, 0.5, 0.4, 0, 0.4); s.dust(H.x, 0, 6, 2.5, HUE.dust, 0.3, 0.5); this.flash = Math.max(this.flash, 0.35); break; }
      case 'reflect': { const g = r.hero.guard; r.props.top(e.mast, a); m.add(MARK.shield, g.x, g.y, g.z, HUE.ice, 0.55, { lie: face, from: 1.2, to: 3, near: 0.8 }); m.add(MARK.star, g.x, g.y, g.z, HUE.ice, 0.26, { lie: face, from: 0.9, to: 1.6, near: 0.2, par: 13 }); m.add(MARK.time, H.x, 0.07, 0, HUE.ice, 0.6, { lie: floor, from: 0.5, to: 3.6 });
        this.bolts.strike(g, a, HUE.ice, { width: 0.17, jag: 1.3, life: 0.5, twigs: 4, bend: b.set((g.x + a.x) / 2, Math.max(g.y, a.y) + 3, (g.z + a.z) / 2) }); s.burst(g, 34, 10, HUE.ice, 0.06, 0.55, 0.2, 0, -0.9, 3); this.flash = Math.max(this.flash, 0.6); break; }
      case 'shieldBreak': { const g = r.hero.guard; m.add(MARK.star, g.x, g.y, g.z, HUE.ice, 0.3, { lie: face, from: 1, to: 1.7, near: 1, par: 9 }); s.flakes(g, 34, 5, HUE.ice, 0.1, 0.9, 9); break; }
      case 'slash': this.slashAge = 0; this.slashN = e.n; this.slashTurn = e.degrees * RAD; break;
      case 'raise': m.add(MARK.shock, H.x, 0.06, 0, HUE.ice, 0.5, { lie: floor, from: 0.4, to: 3 }); s.dust(H.x, 0, 10, 3.5, HUE.dust, 0.38, 0.6); break;
      case 'catch': this.caught(e.held, r.hero.tip, H.x, P.y); break;
      case 'steal': this.stolen(e.held, r.props.top(e.mast, a), r.hero.tip, H.x); break;
      case 'throw': { this.bolts.hush(); this.thrown = e.degrees; this.slashAge = 0; this.slashN = 3; this.slashTurn = e.degrees * RAD; const t = r.hero.tip, k = e.power, dx = Math.cos(e.degrees * RAD), dy = Math.sin(e.degrees * RAD);
        m.add(MARK.star, H.x + dx * 0.9, 1.4 + dy * 0.6, -1.2, HUE.ice, 0.14, { lie: face, from: 0.5, to: 0.8 + 0.15 * k, near: 0, par: 9 + 2 * k }); m.add(MARK.shock, H.x, 0.06, 0, HUE.ice, 0.45, { lie: floor, from: 0.6, to: 2.4 + 1.6 * k }); if (k > 1) m.add(MARK.shock, H.x, 1.3, -1, HUE.ice, 0.35, { lie: face, from: 0.6, to: 1.4 + k, near: 0, par: 0.4 });
        for (let i = 0; i < 12 + 10 * k; i++) { const f = rnd(5, 9 + 3 * k); s.one(t.x, t.y, t.z, dx * f + rnd(-2, 2), dy * f + rnd(-2, 2), -rnd(2, 8), 0.5, HUE.ice, 0.055, 0.035, 0, 2); } s.dust(H.x, 0, 8 + 5 * k, 3 + 1.5 * k, HUE.dust, 0.45, 0.7); this.flash = Math.max(this.flash, 0.22 + 0.2 * k); this.shine = 0.6; break; }
      case 'spill': for (let i = 0; i < 6; i++) { a.copy(r.hero.tip); b.set(H.x + rnd(-3, 3), 0.06, rnd(-1.5, 1.5)); this.arcs.bolt(a, b, HUE.ice, 0.05, 0.8, 0.35, i * 0.04); } s.burst(r.hero.tip, 26, 6, HUE.ice, 0.05, 0.7, 0.5); break;
      case 'mastHit': this.mastHit(r.props.top(e.mast, a), e.power, e.loading, e.mast === 'D' ? 1.5 : 1); break;
      case 'mastDead': { r.props.top(e.mast, a); const k = e.mast === 'D' ? 1.6 : 1; m.add(MARK.star, a.x, a.y, a.z, HUE.gold, 0.5, { lie: face, from: 3 * k, to: 6 * k, near: 2, par: 16 }); m.add(MARK.glow, a.x, a.y, a.z, HUE.gold, 0.7, { lie: face, from: 5 * k, to: 8 * k, near: 1, par: 1 }); m.add(MARK.shock, a.x, a.y, a.z, HUE.cream, 0.7, { lie: face, from: 1, to: 8 * k, near: 1 }, 0.06); s.burst(a, 60, 13, HUE.gold, 0.13, 1.1, 0.3); s.flakes(a, 30, 8, HUE.glass, 0.2, 1.6, 8); for (let i = 0; i < 12; i++) s.one(a.x + rnd(-1, 1), a.y - rnd(0, 3), a.z + rnd(-1, 1), rnd(-1, 1), rnd(0.5, 2), rnd(0, 1), rnd(1, 1.8), HUE.smoke, rnd(1, 2), 0, 1, -0.6, 0.15);
        for (let i = 0; i < 6; i++) { b.set(a.x + rnd(-4, 4), Math.max(0, a.y - rnd(1, 7)), a.z + rnd(-1, 2)); this.arcs.bolt(a, b, HUE.gold, 0.12, 1.5, 0.4, i * 0.07); } this.flash = 1; break; }
      case 'cut': { const p = e.what === 'mast' ? a.copy(SHOW.heart) : a.set(e.x, e.y, e.z), w = e.degrees * RAD; b.copy(SHOW.right).multiplyScalar(Math.cos(w)).addScaledVector(SHOW.up, Math.sin(w)); this.cut(e.what, b.x, b.y, b.z, p.x, p.y, p.z, e.combo); break; }          // along the axes of his picture: exactly his stroke
      case 'hurt': this.eu.hurt.value = 1; if (e.threat === 'edge') { s.dust(Math.sign(H.x) * PLATE.half, 0, 14, 3, HUE.dust, 0.5, 0.8); break; } a.set(H.x, P.y + 1, 0); m.add(MARK.star, a.x, a.y, a.z, HUE.gold, 0.28, { lie: face, from: 1, to: 1.7, near: 1, par: 10 }); s.burst(a, 24, 7, HUE.gold, 0.055, 0.55, 0.5); for (let i = 0; i < 4; i++) { b.set(a.x + rnd(-0.8, 0.8), a.y + rnd(-0.9, 0.9), rnd(-0.8, 0.8)); c.set(a.x + rnd(-0.8, 0.8), a.y + rnd(-0.9, 0.9), rnd(-0.8, 0.8)); this.arcs.bolt(b, c, HUE.gold, 0.035, 0.6, 0.3, i * 0.07); } break;
      case 'heal': for (let i = 0; i < 18; i++) { const w = i / 18 * TAU; s.one(H.x + Math.sin(w) * 0.8, 0.2 + i * 0.05, Math.cos(w) * 0.8, -Math.cos(w), 1.6, Math.sin(w), 1.1, i % 2 ? HUE.ice : HUE.white, 0.22, 0, 3, 0, i * 0.02); } break;
      case 'lurch': this.plate.shake(2.4); s.dust(H.x, 0, 26, 8, HUE.dust, 0.9, 1.1, 0.8); m.add(MARK.shock, H.x, 0.06, 0, HUE.white, 0.7, { lie: floor, from: 0.8, to: 7 }); this.flash = Math.max(this.flash, 0.4); break;
      case 'part': if (v.lurch === null) { m.add(MARK.time, H.x, 0.07, 0, HUE.ice, 0.8, { lie: floor, from: 0.5, to: 4 }); s.dust(H.x, 0, 18, 6, HUE.dust, 0.6, 0.9); } break;
      case 'won': m.add(MARK.time, H.x, 0.07, 0, HUE.ice, 1.2, { lie: floor, from: 1, to: 8 }); a.set(H.x, 2, 0); s.flakes(a, 40, 8, HUE.ice, 0.1, 2.4, 4); s.flakes(a, 30, 8, HUE.gold, 0.1, 2.4, 4); break;
      default: break;
    }
  }
  /** The moment of the level: the sky comes down into his sword. Every one of the three is bigger. */
  private caught(held: number, tip: Vector3, x: number, y: number) {
    const m = this.marks, s = this.sparks, side = held === 2 ? 1 : -1, k = held - 1, from = this.up.set(x + side * (4.5 - k), 19, -13), bend = this.c.set(x + side * (1.4 + k * 0.6), 9, -4);
    this.bolts.strike(from, tip, HUE.ice, { width: 0.13 + 0.05 * k, jag: 1.7 + 0.3 * k, life: 0.65 + 0.15 * k, bend, twigs: 6 + 3 * k, reach: 4.5 + 1.5 * k });
    for (let i = 0; i < k; i++) { this.d.set(x + (i ? 8 : -side * 8), 19, -16); this.bolts.strike(this.d, tip, HUE.ice, { width: 0.075, jag: 1.8, life: 0.4, wait: 0.06 + 0.05 * i, twigs: 3, reach: 3.5 }); }
    this.flash = Math.max(this.flash, 0.65 + 0.15 * k); this.shine = 1; const big = 1 + 0.35 * k;
    m.add(MARK.star, tip.x, tip.y, tip.z, HUE.ice, 0.3 + 0.05 * k, { lie: face, from: 0.6 * big, to: 1.05 * big, near: 0.2, par: 11 + 2 * k }); m.add(MARK.glow, x, y + 1, -0.6, HUE.blue, 0.55, { lie: face, from: 2.4 * big, to: 3.6 * big, near: -0.6, par: 0 }); m.add(MARK.glow, x, 0.05, 0, HUE.blue, 0.5, { lie: floor, from: 2.2 * big, to: 3.4 * big, par: 0 });
    // Rings: one around the blade as in the drawing, the others over the plate.
    m.add(MARK.shock, x, 0.07, 0, HUE.ice, 0.6, { lie: floor, from: 0.5, to: 3.6 * big }); for (let i = 0; i <= k; i++) m.add(MARK.shock, x, y + 1.9 + 0.45 * i, 0, HUE.ice, 0.5, { lie: floor, from: 0.5, to: 1.5 * big + 0.3 * i, par: 0.45 }, 0.05 + 0.08 * i); if (held === 3) m.add(MARK.time, x, 0.08, 0, HUE.ice, 0.9, { lie: floor, from: 1, to: 6.5 }, 0.05);
    s.burst(tip, 18 + 12 * k, 8 + 2 * k, HUE.ice, 0.055, 0.6, 0.1); s.dust(x, 0, 10 + 5 * k, 4 + k, HUE.dust, 0.45, 0.7);
    for (let i = 0; i < 4 + 3 * k; i++) { const w = (i + rnd()) / (4 + 3 * k) * TAU, d = rnd(1.2, 2.2) * big; this.a.set(x + Math.cos(w) * 0.3, y + 0.5, Math.sin(w) * 0.3); this.b.set(x + Math.cos(w) * d, 0.06, Math.sin(w) * d); this.arcs.bolt(this.a, this.b, HUE.ice, 0.04, 0.6, 0.35, 0.03 + i * 0.03); }
  }
  /** Golden lightning that was meant for him bends into the blade and is blue when it arrives. */
  private stolen(held: number, top: Vector3, tip: Vector3, x: number) {
    const m = this.marks, s = this.sparks, bend = this.c.set(tip.x + (top.x >= tip.x ? 5.5 : -5.5), tip.y + 3.4, -5);
    this.bolts.strike(top, tip, HUE.gold, { width: 0.24, jag: 1.5, life: 0.75, bend, twigs: 9, reach: 4.5, to: HUE.ice }); this.bolts.strike(top, tip, HUE.gold, { width: 0.1, jag: 2.6, life: 0.55, bend, twigs: 0, to: HUE.ice, wait: 0.05 });
    this.flash = Math.max(this.flash, 0.85); this.shine = 1; m.add(MARK.star, tip.x, tip.y, tip.z, HUE.gold, 0.22, { lie: face, from: 0.8, to: 1.3, near: 0.2, par: 12 }); m.add(MARK.star, tip.x, tip.y, tip.z, HUE.ice, 0.4, { lie: face, from: 0.8, to: 1.6, near: 0.4, par: 14 }, 0.1);
    m.add(MARK.glow, x, 0.05, 0, HUE.ice, 0.7, { lie: floor, from: 2.5, to: 4.5, par: 0 }); m.add(MARK.shock, x, 0.07, 0, HUE.gold, 0.45, { lie: floor, from: 0.6, to: 3 }); m.add(MARK.time, x, 0.08, 0, HUE.ice, 0.8, { lie: floor, from: 0.6, to: 5 }, 0.1); for (let i = 0; i < 2; i++) m.add(MARK.shock, x, 1.9 + 0.5 * i, 0, HUE.ice, 0.5, { lie: floor, from: 0.5, to: 2.8 + 0.4 * i, par: 0.45 }, 0.1 + 0.08 * i);
    s.burst(tip, 20, 9, HUE.gold, 0.055, 0.45, 0.1); s.burst(tip, 34, 8, HUE.ice, 0.055, 0.7, 0.2); void held;
  }
  private mastHit(p: Vector3, power: number, loading: boolean, big: number) {
    const m = this.marks, s = this.sparks, k = clamp(power, 1, 6), f = big * (0.75 + 0.3 * Math.min(k, 3) + (loading ? 0.35 : 0)); this.flash = Math.max(this.flash, 0.25 + 0.15 * Math.min(k, 3));
    m.add(MARK.star, p.x, p.y, p.z, HUE.ice, 0.3 + 0.06 * k, { lie: face, from: 1.8 * f, to: 3.6 * f, near: 2, par: 10 + 2 * Math.min(3, k) }); m.add(MARK.glow, p.x, p.y, p.z, HUE.blue, 0.45, { lie: face, from: 3 * f, to: 5 * f, near: 1.5, par: 0 }); m.add(MARK.shock, p.x, p.y, p.z, HUE.ice, 0.5, { lie: face, from: 1, to: 4.6 * f, near: 1.5, par: 0.6 }, 0.04);
    s.burst(p, Math.round(20 + 16 * Math.min(k, 3)), 9 + 2 * k, HUE.ice, 0.11, 0.8, 0.2); s.burst(p, Math.round(12 + 8 * Math.min(k, 3)), 8 + k, HUE.gold, 0.11, 0.9, 0.4); const n = Math.min(8, 2 + 2 * k); for (let i = 0; i < n; i++) { this.b.set(p.x + rnd(-1.4, 1.4), Math.max(0, p.y - rnd(2, 7)), p.z + rnd(-0.5, 1.5)); this.arcs.bolt(p, this.b, HUE.ice, 0.10, 1.2, 0.4, i * 0.05); }
    if (loading) { m.add(MARK.star, p.x, p.y, p.z, HUE.gold, 0.5, { lie: face, from: 2.5 * f, to: 4.5 * f, near: 1.8, par: 16 }, 0.07); s.flakes(p, 24, 8, HUE.glass, 0.18, 1.4, 8); }
  }
  /** The line of the blow stays in the air, sparks run out along it, the halves are flown by art/props.ts. */
  private cut(what: 'crate' | 'flea' | 'mast', dx: number, dy: number, dz: number, x: number, y: number, z: number, combo: number) {
    const m = this.marks, s = this.sparks, mast = what === 'mast', big = mast ? 2.1 : what === 'crate' ? 1 : 0.85, at = this.a.set(x, y, z), d = Math.atan2(dy, dx), n = mast ? 60 : 22, way = this.d.set(dx, dy, dz), near = this.c.copy(at).lerp(SHOW.eye, mast ? 0.12 : 0.04); this.flash = Math.max(this.flash, mast ? 0.5 : 0.2);
    // A mast: the line is there for a blink, over the whole picture; then the glowing faces take over.
    if (mast) { this.bolts.line(near, way, 13, HUE.ice, 0.11, 0.30); this.bolts.line(near, way, 4.6, HUE.ice, 0.16, 0.36); this.shine = 0.6; } else this.bolts.line(near, way, 2.5 * big, HUE.ice, 0.075 * big, 0.34);
    m.add(MARK.star, x, y, z, HUE.ice, 0.16 + 0.05 * big, { lie: face, from: 0.7, to: mast ? 2.2 : 1.2, near: 0.8, par: 10 }); if (combo > 1 && !mast) m.add(MARK.shock, x, y, z, HUE.ice, 0.35, { lie: face, from: 0.5, to: 1.4 + 0.8 * big, near: 0.6, par: 0.3, turn: d });
    for (let i = 0; i < n; i++) { const w = i % 2 ? 1 : -1, f = rnd(3, 10) * (0.7 + 0.4 * big), t = rnd(-1, 1) * 1.2 * big; s.one(x + dx * t, y + dy * t, z + dz * t + 0.2, dx * f * w + dy * rnd(-1.5, 1.5), dy * f * w + dx * rnd(-1.5, 1.5) + 0.8, rnd(-1, 3), rnd(0.35, 0.75), i % 3 ? HUE.gold : HUE.ice, 0.05 * (0.7 + 0.4 * big), 0.035, 0, 8); }
    if (what === 'flea') s.burst(at, 10, 5, HUE.gold, 0.05, 0.5, 0.4); else if (!mast) s.dust(x, 0, 8, 3, HUE.dust, 0.5, 0.9);
  }
  /** The halves of a mast: gold sparks spray off the glowing faces; where something heavy hits the plate, a fan of sparks, a wall of dust, a crack. */
  private show(dt: number) {
    const s = this.sparks, m = this.marks, S = SHOW, c = S.crash;
    if (S.age < (S.great ? 2 : 1.3)) for (const h of S.halves) if (h.live) {
      const k = 1 - S.age / (S.great ? 2 : 1.3); for (let i = 0, n = Math.min(6, dt * 260 * k * k + (rnd() < dt * 60 * k ? 1 : 0)); i < n; i++) { const w = rnd(TAU), q = h.wide * Math.sqrt(rnd(0.3, 1)), x = Math.cos(w) * q, y = Math.sin(w) * q, f = rnd(2, 8); s.one(h.at.x + x * (1 - Math.abs(h.out.x)), h.at.y + y * (1 - Math.abs(h.out.y)), h.at.z + x * Math.abs(h.out.x), h.out.x * f + rnd(-2, 2), h.out.y * f + rnd(-1.5, 2.5), h.out.z * f + rnd(-2, 2), rnd(0.3, 0.7), rnd() < 0.8 ? HUE.gold : HUE.cream, 0.055, 0.05, 0, 9); }
    }
    if (c.n === this.crashes) return; this.crashes = c.n; const k = c.power, p = this.a.copy(c.at); p.y += 0.25; const side = Math.sign(p.x) * (Math.abs(p.x) > 4 ? 1 : 0);
    s.burst(p, Math.round(34 * k), 8 + 3 * k, HUE.gold, 0.08, 0.8, 0.6, 0, -side * 0.4, 1); s.dust(p.x, p.z, Math.round(16 * k), 5.5 * k, HUE.dust, 0.8 * k, 1.1, 0.6); for (let i = 0; i < 9 * k; i++) s.one(p.x + rnd(-1.6, 1.6), rnd(0, 0.6), p.z + rnd(-1, 1), rnd(-1.5, 1.5) - side, rnd(1.5, 4.5) * k, rnd(-0.5, 2), rnd(0.8, 1.5), HUE.smoke, rnd(0.7, 1.4) * k, 0, 1, 1.2, 0.04);
    m.add(MARK.star, p.x, p.y + 0.5, p.z, HUE.gold, 0.22, { lie: face, from: 1.2 * k, to: 2.4 * k, near: 1, par: 12 }); m.add(MARK.shock, p.x, 0.07, p.z, HUE.cream, 0.5, { lie: floor, from: 0.8, to: 4.5 * k }); if (Math.abs(p.x) < PLATE.half + 0.5) m.add(MARK.crack, clamp(p.x, -6, 6), 0.05, p.z, HUE.gold, 1.6, { lie: floor, from: 1.6 * k }); this.plate.shake(k); this.flash = Math.max(this.flash, 0.25 * k);
  }
  private strike(id: ThreatId, of: number, x: number, z: number, v: TitanView, r: FxRigs) {
    const m = this.marks, s = this.sparks, { a, b, c } = this, k = SIZE[id];
    switch (id) {
      case 'zap': {
        if (this.soft === 2) break;
        // Up from the top of the mast, through the clouds, down on the place.
        const t = v.threats.find((y) => y.id === of), mast = t?.kind === 'zap' ? t.mast : v.masts.find((y) => y.load > 0 || y.state === 'awake')?.id ?? 'A'; r.props.top(mast, a); if (this.soft) b.copy(r.hero.guard); else b.set(x, 0.05, z); c.set((a.x + x) / 2, 26, -13);
        this.bolts.strike(a, c, HUE.gold, { width: 0.2, jag: 1.6, life: 0.45, twigs: 4, reach: 4 }); a.set(x + rnd(1.5, 3) * (a.x > x ? 1 : -1), 17, -7); this.bolts.strike(a, b, HUE.gold, { width: 0.25, jag: 1.9, life: 0.55, wait: 0.02, twigs: 8, reach: 4 }); this.bolts.strike(a, b, HUE.gold, { width: 0.09, jag: 2.8, life: 0.4, wait: 0.06, twigs: 0 });
        this.flash = Math.max(this.flash, 0.7); this.gold = 1; if (this.soft) break; m.add(MARK.crack, x, 0.05, z, HUE.gold, 2.4, { lie: floor, from: 1.7 }); m.add(MARK.shock, x, 0.07, z, HUE.gold, 0.5, { lie: floor, from: 0.6, to: 4 }); m.add(MARK.star, x, 0.7, z, HUE.gold, 0.28, { lie: face, from: 1.2, to: 2, near: 0.5, par: 12 }); m.add(MARK.glow, x, 0.06, z, HUE.gold, 0.5, { lie: floor, from: 2.5, to: 3.5, par: 0 });
        for (let i = 0; i < 5; i++) { const w = i / 5 * TAU + rnd(); a.set(x, 0.4, z); b.set(x + Math.sin(w) * rnd(1.4, 2.4), 0.07, z + Math.cos(w) * rnd(1.2, 2)); this.arcs.bolt(a, b, HUE.gold, 0.055, 0.7, 0.35, i * 0.02); } a.set(x, 0.4, z); s.burst(a, 30, 8, HUE.gold, 0.06, 0.6, 0.8); s.dust(x, z, 14, 4.5, HUE.dust, 0.5, 0.8); break; }
      case 'wave': s.dust(x, PLATE.front + 0.6, 22, 5, HUE.dust, 0.9, 1, 1); for (let i = 0; i < 12; i++) s.one(rnd(-PLATE.half, PLATE.half), 0.2, z || PLATE.front, rnd(-1, 1), rnd(2, 6), rnd(0, 2), 0.7, HUE.gold, 0.07, 0.035, 0, 9); this.flash = Math.max(this.flash, 0.3); break;
      case 'tail': for (let i = 0; i < 12; i++) s.one(v.hero.x + rnd(-1, 1), rnd(1.2, 1.7), rnd(-0.5, 0.5), rnd(-3, 3), rnd(0, 3), rnd(-2, 2), 0.5, HUE.gold, 0.05, 0.05, 0, 6); break;
      default: a.set(x, 0.35, z); m.add(MARK.star, x, 0.5 * k + 0.2, z, HUE.gold, 0.26, { lie: face, from: k, to: 1.7 * k, near: 0.6, par: 10 }); m.add(MARK.shock, x, 0.07, z, HUE.gold, 0.45, { lie: floor, from: 0.5, to: 3 * k }); s.burst(a, Math.round(20 * k), 7, HUE.gold, 0.055, 0.55, 0.7); s.dust(x, z, Math.round(14 * k), 4.5 * k, HUE.dust, 0.55 * k, 0.8); if (id === 'fall') { m.add(MARK.crack, x, 0.05, z, HUE.gold, 2, { lie: floor, from: 2.4 }); this.flash = Math.max(this.flash, 0.6); }
    }
  }
  /** One mote that flies into the point. */
  private gather(p: Vector3, from: number, c: Color, size: number) { const w = rnd(TAU), h = rnd(-1, 1), q = Math.sqrt(1 - h * h), life = 0.4, x = Math.cos(w) * q * from, y = h * from, z = Math.sin(w) * q * from, k = 1.1 / (1 - Math.exp(-1.1 * life)); this.sparks.one(p.x + x, Math.max(0.1, p.y + y), p.z + z, -x * k, -y * k, -z * k, life, c, size, 0, 3, 0); }
  /** True once in `gap` seconds; slot 0..9. */
  private every(slot: number, gap: number, dt: number) { if ((this.beatAt[slot] += dt) < gap) return false; this.beatAt[slot] = Math.min(this.beatAt[slot] - gap, gap); return true; }
}
