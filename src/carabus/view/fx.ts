/** All light and dust of the fight with the beetle. Gold comes at you, light blue is yours. Pools from src/comun/fx and src/garzi/view/fx; what lasts is read from the view, events add what bursts. */
import { Color, Group, Vector3, type PerspectiveCamera } from 'three';
import { clamp, damp, HUE, RAD, rnd, TAU } from '../../comun/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../comun/fx/marks.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import type { GuardsHeroRig } from '../../garzi/look.ts';
import type { GuardsView, GuardView } from '../../garzi/types.ts';
import { Ribbon } from '../../garzi/view/fx/ribbon.ts';
import { Crescents, NowMark } from '../../garzi/view/fx/shapes.ts';
import { GuardSigns, signShapes } from '../../garzi/view/fx/signs.ts';
import type { BeetleRig } from '../art/beetle.ts';
import { MOVES, PLACE, SWING } from '../tuning.ts';
import type { BeetleEvent, BeetleView } from '../types.ts';

const hex = (s: string) => new Color(s).convertLinearToSRGB(), NIGHT = hex('#0A1438'), BLUE = hex('#1F9EFF'), EMBER = hex('#7A2A06'), DUST = hex('#C7A9B4'), STONE = hex('#9789A2'), WOOD = hex('#8A5A50'), VIOLET = hex('#8D4FCE'), { floor, face } = LIE;
const P = new Vector3(), Q = new Vector3(), A = new Vector3(), B = new Vector3(), F = new Vector3(), W = new Vector3();
export class Fx {
  readonly root = new Group(); readonly time = { value: 0 }; readonly sparks = new Sparks(this.time, 1100); readonly marks = new Marks(this.time, 64); /** 1 = usual */ light = 1; sword = 1;
  private readonly signs: GuardSigns; private readonly cuts = new Crescents(5); private readonly now = new NowMark(this.time); private readonly blade = new Ribbon(this.time, HUE.ice, BLUE, NIGHT, 0.25); private readonly swish = [0, 1].map(() => new Ribbon(this.time, HUE.gold, HUE.deep, EMBER, 0.34)); private readonly was = [new Vector3(), new Vector3()]; private readonly ball = new Vector3();
  private flash = 0; private drip = 0; private steam = 0; private party = 0; private hits = 0; private hoof = 0; private readonly sign = { guards: [] as GuardView[], hero: { x: 0, z: 0 } };
  constructor() { const [arc, quad] = signShapes(); this.signs = new GuardSigns(this.time, arc, quad); this.root.add(this.signs.root, this.marks.mesh, this.sparks.mesh, this.cuts.root, this.now.mesh, this.blade.mesh, ...this.swish.map((s) => s.mesh)); }
  clear() { this.marks.clear(); this.sparks.clear(); this.cuts.clear(); this.now.clear(); this.blade.clear(); this.signs.clear(); for (const s of this.swish) s.clear(); this.flash = this.party = this.hits = 0; this.light = this.sword = 1; }

  update(v: BeetleView, events: readonly BeetleEvent[], hero: GuardsHeroRig, rig: BeetleRig, coming: GuardView, aim: Vector3, stone: Vector3, camera: PerspectiveCamera, dt: number) {
    this.time.value += dt; const t = this.time.value, s = this.sparks, b = v.beetle, h = v.hero; this.flash = damp(this.flash, 0, 10, dt); for (const e of events) this.react(e, v, rig, aim, stone);
    // ── the signs of what comes: a burning arc on the floor, a band in the air, his lane. For a stone the shield is told by the stone itself
    this.sign.hero.x = b.ask === 'charge' ? 0 : h.x; this.sign.hero.z = h.z; const signed = coming.blow && b.ask !== 'stone' ? coming : null; if (signed && b.ask !== 'charge') { signed.x = 0; signed.z = PLACE.sweep; } this.sign.guards[0] = coming; this.signs.update(this.sign as unknown as GuardsView, signed, dt);
    // ── the horns
    const sweep = (b.act === 'warn' || b.act === 'strike') && (b.ask === 'low' || b.ask === 'high'), fast = sweep && (b.act === 'strike' && b.since < 0.45 || b.left < 0.2); [rig.hornR, rig.hornL].forEach((tip, i) => {
      const old = this.was[i]!, speed = dt > 0 ? old.distanceTo(tip) / dt : 0; A.lerpVectors(rig.head, tip, 0.6); B.lerpVectors(rig.head, tip, 1.06); this.swish[i]!.push(A, B, fast ? clamp((speed - 5) / 12) : 0); this.swish[i]!.flush();
      if (sweep) { const k = clamp(b.since / 0.4); this.marks.live(i, MARK.glow, tip.x, tip.y, tip.z, HUE.gold, 0.35, face, 0.7 * k, 0.45); if (b.left > 0 && b.left < 0.5) this.marks.live(2 + i, MARK.star, tip.x, tip.y, tip.z, HUE.gold, 0.2, face, 1.2 * (1 - b.left / 0.5) + 0.3, 0.7, t * 2, 8);
        this.drip += dt * (b.ask === 'low' ? (fast ? 260 : 45) : fast ? 80 : 10); while (this.drip > 1) { this.drip--; if (b.ask === 'low') { s.one(tip.x + rnd(-0.3, 0.3), 0.08, tip.z + rnd(-0.3, 0.3), rnd(-2, 2), rnd(1, 4), rnd(-1, 2), rnd(0.2, 0.5), Math.random() < 0.3 ? HUE.white : HUE.gold, 0.05, 0.035, 0, 11); if (fast && Math.random() < 0.3) s.one(tip.x, 0.15, tip.z, rnd(-2, 2), rnd(1.5, 4.5), rnd(0, 3), rnd(0.5, 0.9), STONE, rnd(0.07, 0.15), 0, 2, 12); } else s.one(tip.x, tip.y, tip.z, rnd(-1, 1), rnd(-0.6, 0.8), rnd(-1, 1), rnd(0.25, 0.5), HUE.gold, 0.045, 0.03, 0, 2); } }
      old.copy(tip);
    });
    // ── he is about to run: steam from his nose, grit from under his feet; he runs: dust and streaks; he flies: a wheel of light
    const bull = b.act === 'warn' && b.ask === 'charge'; if (bull) { this.steam += dt * (b.final ? 46 : 26); while (this.steam > 1) { this.steam--; const e = Math.random() < 0.5 ? -1 : 1; s.one(rig.head.x + e * 0.25, rig.head.y - 0.45, rig.head.z + 0.6, e * rnd(0.6, 2.2), rnd(0.2, 1.2), rnd(0.6, 1.8), rnd(0.4, 0.8), HUE.cream, rnd(0.16, 0.3), 0, 1, -0.5); s.one(b.x + rnd(-1.6, 1.6), 0.1, b.z + 0.8, rnd(-1, 1), rnd(1, 4), rnd(-5, -1.5), rnd(0.4, 0.7), Math.random() < 0.5 ? STONE : DUST, rnd(0.08, 0.28), 0, 1, 2); } if (b.left < 0.75) this.marks.live(4, MARK.star, rig.head.x, rig.head.y, rig.head.z, HUE.gold, 0.2, face, 1.1 * (1 - b.left / 0.75) + 0.2, 1, t * 3, 8); }
    if (b.act === 'charge' || b.act === 'away') { this.hoof += dt * 60; while (this.hoof > 1) { this.hoof--; s.one(b.x + rnd(-1.4, 1.4), 0.2, b.z - 0.6, rnd(-1.5, 1.5), rnd(0.6, 2.4), rnd(-3, 0), rnd(0.4, 0.8), DUST, rnd(0.25, 0.5), 0, 1, -0.2); s.one(b.x + rnd(-1.6, 1.6), rnd(0.4, 2.6), b.z - 1, 0, 0, -rnd(6, 13), rnd(0.15, 0.3), Math.random() < 0.5 ? HUE.gold : HUE.cream, 0.04, 0.06, 0, 0); } }
    if (b.act === 'fly') { P.set(b.x, b.y + 1.35, b.z); if (this.ball.distanceTo(P) < 4) for (let i = 0; i < 4; i++) { const a = rnd(TAU); s.one(P.x + Math.sin(a) * 1.2, P.y + Math.cos(a) * 1.2, P.z, Math.cos(a) * 5, -Math.sin(a) * 5, rnd(2, 9), rnd(0.2, 0.4), i % 2 ? HUE.gold : VIOLET, 0.05, 0.05, 0, 2); } this.ball.copy(P); }
    // ── a stone on its way: a ring where it will touch, closing with the moment of the shield
    const o = v.stone; if (o.act === 'come') { this.marks.live(5, MARK.glow, stone.x, stone.y, stone.z, HUE.gold, 0.3, face, 1.0, 0.2); s.one(stone.x + rnd(-0.3, 0.3), stone.y + rnd(-0.3, 0.3), stone.z, 0, 0, -3, 0.35, DUST, 0.22, 0, 1, 0); if (b.left > 0) { const k = clamp(1 - b.left / 0.7); this.marks.live(6, MARK.under, h.x, 0.05, h.z - 0.6, HUE.ice, 0.3, floor, 2.4 - 1.4 * k); } } else if (o.act === 'back') { this.marks.live(5, MARK.glow, stone.x, stone.y, stone.z, HUE.ice, 0.3, face, 1.2, 0.2); for (let i = 0; i < 3; i++) s.one(stone.x + rnd(-0.3, 0.3), stone.y + rnd(-0.3, 0.3), stone.z, rnd(-1, 1), rnd(-1, 1), 6, 0.3, HUE.ice, 0.05, 0.05, 0, 0); } else if (o.act === 'held' && o.since < 0.4) { s.one(o.hole.x + rnd(-0.6, 0.6), 0.1, o.hole.z + rnd(-0.5, 0.5), rnd(-1.5, 1.5), rnd(2, 5), rnd(-1, 1.5), 0.7, STONE, 0.1, 0, 2, 12); }
    if (o.act === 'held') this.marks.live(5, MARK.glow, stone.x, stone.y, stone.z, HUE.gold, 0.3, face, 1.3, -0.4);
    if (b.act === 'gate' && Math.random() < dt * 24) { P.set(rnd(-1, 1), rnd(1, 3), PLACE.gate + 0.5); s.one(P.x, P.y, P.z, rnd(-1.5, 1.5), rnd(0, 2.5), rnd(1, 3), rnd(0.5, 0.9), WOOD, 0.08, 0, 2, 9); }
    // ── the blade
    const S = SWING[h.blow ?? 'plain'], cutting = h.act === 'slash', on = cutting ? (h.since > S.land - 0.07 && h.since < S.land + 0.07 ? 0.72 : 0) : 0; A.lerpVectors(hero.hilt, hero.tip, cutting ? 0.72 : 0.22); B.lerpVectors(hero.hilt, hero.tip, cutting ? 1.12 : 1.02); this.blade.push(A, B, on); this.blade.flush();
    // ── now!
    const c = v.state === 'play' ? v.chance : null; if (c) this.now.update(true, P.copy(aim), c.last ? 1 : Math.max(0.42, c.k), c.last, camera, dt, 0.95); else this.now.update(false, P, 0, false, camera, dt);
    // ── dizzy stars, and the feast
    if (rig.stars > 0.3) for (let i = 0; i < 4; i++) { const a = t * 3.6 + i * TAU / 4; if (b.act === 'gate') Q.set(0, 3.5, b.z + 0.6); else Q.copy(rig.head); this.marks.live(10 + i, MARK.stun, Q.x + 1.05 * Math.cos(a), Q.y + 0.95 + 0.1 * Math.sin(a * 2), Q.z + 0.75 * Math.sin(a), HUE.gold, 0.4, face, 0.27 * rig.stars, 0.1); }
    if (v.scene === 'friend' && v.sceneSince > 0.8 && (this.party -= dt) < 0) { this.party = 0.42; P.set(rnd(-7, 7), rnd(5, 8.5), rnd(-24, -17)); const q = [HUE.gold, HUE.ice, VIOLET, HUE.deep][Math.floor(rnd(4))]!; this.marks.add(MARK.star, P.x, P.y, P.z, q, 0.3, { lie: face, from: 1.8, to: 3, par: 9 }); s.burst(P, 34, 7, q, 0.1, 1.1, 0.3, 0, 0, 5); P.set(rnd(-4, 4), rnd(4.5, 6), rnd(-13, -9)); s.flakes(P, 9, 3, HUE.gold, 0.08, 1.8, 3.5); s.flakes(P, 9, 3, HUE.ice, 0.08, 1.8, 3.5); }
    this.light = 1 + 0.3 * Math.min(1, this.flash); this.sword = 1 + this.flash * 0.7 + (c ? 0.5 + 0.3 * Math.sin(t * 9) : 0); this.cuts.update(dt); this.marks.flush(); s.flush();
  }
  private react(e: BeetleEvent, v: BeetleView, rig: BeetleRig, aim: Vector3, stone: Vector3) {
    const s = this.sparks, m = this.marks, h = v.hero, b = v.beetle;
    const cut = (deg: number, size: number) => { const r = deg * RAD; W.set(Math.cos(r), Math.sin(r), 0); F.set(aim.x - h.x, 0.25, aim.z - h.z).normalize(); Q.set(h.x, Math.min(1.7, aim.y) - 0.25, h.z + 0.1); this.cuts.add(Q, F, W, 1.55 + 0.35 * size, 1.1 + 0.4 * size, 1.45, 0.34, HUE.ice, BLUE, NIGHT, 0.6, 0.35); };
    const thud = (x: number, z: number, k: number) => { m.add(MARK.shock, x, 0.06, z, HUE.cream, 0.45, { lie: floor, from: 0.6 * k, to: 3 * k, par: 1.6 }); s.dust(x, z, Math.round(18 * k), 5 * k, DUST, 0.5, 0.85, 0.8); };
    switch (e.type) {
      case 'landing': m.add(MARK.crack, 0, 0.04, 0, HUE.ice, 2.4, { lie: floor, from: 1.7, to: 2.1 }); m.add(MARK.shock, 0, 0.06, 0, HUE.ice, 0.75, { lie: floor, from: 0.8, to: 4.2, par: 1.4 }); s.dust(0, 0, 34, 5.5, DUST, 0.6, 1.3, 1.1); P.set(0, 0.2, 0); s.flakes(P, 26, 5, STONE, 0.13, 1.2, 11); s.burst(P, 40, 6, HUE.ice, 0.06, 0.6, 0.5); this.flash = 1; break;
      case 'pass': if (e.ask === 'low') { s.dust(0, 0, 10, 3, DUST, 0.4, 0.6, 0.4); for (let i = 0; i < 30; i++) s.one(rnd(-1, 1), 0.08, rnd(-0.4, 0.4), -b.from * rnd(4, 11), rnd(0.5, 3.6), rnd(-1, 2), rnd(0.2, 0.5), HUE.gold, 0.05, 0.04, 0, 9); } else if (e.ask === 'high') for (let i = 0; i < MOVES.duck.air; i++) s.one(b.from * rnd(-0.6, 1.8), rnd(1.3, 2.2), rnd(-0.5, 0.5), -b.from * rnd(9, 17), rnd(-0.4, 0.4), rnd(0, 1.5), rnd(0.14, 0.32), i % 3 ? HUE.cream : HUE.gold, 0.035, 0.07, 0, 0, rnd(0, 0.08)); else if (e.ask === 'charge') s.dust(b.x, 0, 20, 5, DUST, 0.55, 0.9, 0.8); break;
      case 'evade': if (e.perfect) m.add(MARK.shock, h.x, 0.06, h.z, HUE.ice, 0.45, { lie: floor, from: 0.4, to: 2.1 }); break;
      case 'land': s.dust(h.x, h.z, 7, 2, DUST, 0.26, 0.45, 0.2); break; case 'dash': s.dust(h.x, h.z, 8, 2.4, DUST, 0.28, 0.45, 0.2); break;
      case 'pluck': thud(b.x + 1.1, b.z + 1.9, 0.8); break; case 'throw': s.burst(stone, 14, 4, HUE.gold, 0.05, 0.4); break;
      case 'reflect': P.set(h.x, 1.1, h.z - 1); m.add(MARK.star, P.x, P.y, P.z, HUE.white, 0.24, { lie: face, from: 1.4, to: 2.4, near: 0.6, par: 9 }); m.add(MARK.shock, P.x, P.y, P.z, HUE.ice, 0.4, { lie: face, from: 0.5, to: 2.8, near: 0.3 }); s.burst(P, 46, 8, HUE.ice, 0.06, 0.6, 0.4); this.flash = 1; break;
      case 'stop': P.set(h.x, 1.1, h.z - 0.9); s.burst(P, 20, 4, HUE.gold, 0.05, 0.5); s.flakes(P, 18, 4, STONE, 0.12, 0.9, 12); break;
      case 'bonk': P.copy(rig.head); m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.28, { lie: face, from: 1.3, to: 2.2, near: 0.8, par: 9 }); m.add(MARK.shock, P.x, P.y, P.z, HUE.cream, 0.4, { lie: face, from: 0.4, to: 2.4, near: 0.6 }); s.flakes(P, 26, 5, STONE, 0.14, 1, 12); s.burst(P, 26, 6, HUE.gold, 0.055, 0.6, 0.6); this.flash = 0.7; break;
      case 'jam': thud(rig.head.x, rig.head.z + 0.8, 0.9); P.set(rig.head.x, 0.2, rig.head.z + 0.9); s.flakes(P, 28, 5, STONE, 0.14, 1, 12); m.add(MARK.star, P.x, 0.7, P.z, HUE.gold, 0.28, { lie: face, from: 1.2, near: 0.6, par: 9 }); break;
      case 'dizzy': thud(b.x, b.z, 0.9); break;
      case 'crash': { const k = e.final ? 1.9 : 1; P.set(0, 2.2, PLACE.gate + 0.6); m.add(MARK.star, 0, 2.2, P.z, HUE.white, 0.28, { lie: face, from: 2 * k, to: 3.4 * k, near: 1, par: 9 }); m.add(MARK.shock, 0, 2.2, P.z, HUE.gold, 0.5, { lie: face, from: 0.8, to: 4.4 * k, near: 0.4 }); s.burst(P, 60 * k, 9, HUE.gold, 0.075, 0.8, 0.5, 0, 0.6); s.flakes(P, 46 * k, 7, WOOD, 0.17, 1.4, 10); s.dust(0, PLACE.gate + 1.2, 26, 5 * k, DUST, 0.7, 1.1, 1.5); this.flash = e.final ? 1.6 : 1; break; }
      case 'open': if (v.scene === 'finale') this.flash = 0.6; break; case 'free': thud(b.x, b.z, 0.6); break;
      case 'hit': this.hits = 0; cut(e.degrees, e.last ? 1 : 0.4); m.add(MARK.star, aim.x, aim.y, aim.z, HUE.white, 0.24, { lie: face, from: 1.1, to: e.last ? 2.3 : 1.6, near: 0.6, par: 9 }); m.add(MARK.shock, aim.x, aim.y, aim.z, HUE.ice, 0.4, { lie: face, from: 0.3, to: e.last ? 2.6 : 1.6, near: 0.4 }); s.burst(aim, e.last ? 60 : 38, 8, HUE.gold, 0.06, 0.7, 0.8); s.burst(aim, 20, 6, HUE.ice, 0.05, 0.5, 0.6); s.flakes(aim, 20, 6, VIOLET, 0.11, 1.1, 12); this.flash = e.last ? 1 : 0.7; break;
      case 'shed': s.flakes(rig.mid, 16, 4, VIOLET, 0.1, 0.9, 12); break;
      case 'crack': this.hits++; cut(e.degrees, e.last ? 1.3 : 0.5 + 0.08 * this.hits); m.add(MARK.star, aim.x, aim.y, aim.z, HUE.white, 0.2, { lie: face, from: 1.1, to: 1.7 + 0.15 * this.hits, near: 0.6, par: 9 }); s.burst(aim, 30, 7, HUE.gold, 0.055, 0.6, 0.7); s.flakes(aim, 14, 6, HUE.ice, 0.1, 1, 11); this.flash = e.last ? 1.2 : 0.6; if (e.last) m.add(MARK.shock, aim.x, aim.y, aim.z, HUE.ice, 0.6, { lie: face, from: 0.4, to: 5, near: 0.6 }); break;
      case 'gift': P.copy(rig.head); m.add(MARK.shock, h.x, 1.7, h.z, VIOLET, 0.6, { lie: face, from: 0.4, to: 2.8, near: 0.4 }); P.set(h.x, 1.9, h.z); s.burst(P, 44, 5, HUE.gold, 0.06, 0.9, 0.8); break;
      case 'hurt': P.set(h.x, 1.1, h.z + 0.1); s.burst(P, 26, 5, HUE.deep, 0.055, 0.5, 0.7); m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.22, { lie: face, from: 1.3, to: 1.8, near: 0.5, par: 9 }); break;
    }
  }
  warm() { this.signs.warm(); this.blade.warm(); for (const s of this.swish) s.warm(); this.cuts.warm(HUE.ice); this.now.mesh.visible = this.marks.mesh.visible = this.sparks.mesh.visible = true; }
}
