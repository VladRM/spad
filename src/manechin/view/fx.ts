/** All light of level 1. Gold comes at you, light blue is yours. Pools from src/comun/fx and src/garzi/view/fx; what lasts is read from the view, events add what bursts. */
import { Color, Group, Vector3, type PerspectiveCamera } from 'three';
import { clamp, damp, HUE, RAD, rnd, TAU } from '../../comun/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../comun/fx/marks.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import type { GuardsHeroRig } from '../../garzi/look.ts';
import type { GuardsView, GuardView } from '../../garzi/types.ts';
import { Ribbon } from '../../garzi/view/fx/ribbon.ts';
import { Crescents, NowMark } from '../../garzi/view/fx/shapes.ts';
import { GuardSigns, signShapes } from '../../garzi/view/fx/signs.ts';
import type { Robot } from '../art/robot.ts';
import { MOVES, SWING } from '../tuning.ts';
import type { DummyEvent, DummyView } from '../types.ts';

const hex = (s: string) => new Color(s).convertLinearToSRGB(), NIGHT = hex('#0A1438'), BLUE = hex('#1F9EFF'), EMBER = hex('#7A2A06'), DUST = hex('#A796A8'), WOOD = hex('#B06A3C'), { floor, face } = LIE;
const P = new Vector3(), Q = new Vector3(), A = new Vector3(), B = new Vector3(), F = new Vector3(), W = new Vector3();
export class Fx {
  readonly root = new Group(); readonly time = { value: 0 }; readonly sparks = new Sparks(this.time, 900); readonly marks = new Marks(this.time, 64); /** 1 = usual */ light = 1; sword = 1;
  private readonly signs: GuardSigns; private readonly cuts = new Crescents(5); private readonly now = new NowMark(this.time); private readonly blade = new Ribbon(this.time, HUE.ice, BLUE, NIGHT, 0.25); private readonly swish = [0, 1, 2, 3].map(() => new Ribbon(this.time, HUE.gold, HUE.deep, EMBER, 0.34)); private readonly was = [0, 1, 2, 3].map(() => new Vector3());
  private flash = 0; private drip = 0; private steam = 0; private wind = 0; private stars = 0; private party = 0; private hits = 0; private readonly gone = new Set<number>(); private readonly sign = { guards: [] as GuardView[], hero: { x: 0, z: 0 } };
  constructor() { const [arc, quad] = signShapes(); this.signs = new GuardSigns(this.time, arc, quad); this.root.add(this.signs.root, this.marks.mesh, this.sparks.mesh, this.cuts.root, this.now.mesh, this.blade.mesh, ...this.swish.map((s) => s.mesh)); }
  clear() { this.marks.clear(); this.sparks.clear(); this.cuts.clear(); this.now.clear(); this.blade.clear(); this.signs.clear(); for (const s of this.swish) s.clear(); this.flash = this.party = this.hits = 0; this.gone.clear(); this.light = this.sword = 1; }

  update(v: DummyView, events: readonly DummyEvent[], hero: GuardsHeroRig, robot: Robot, coming: GuardView, aim: Vector3, camera: PerspectiveCamera, dt: number) {
    this.time.value += dt; const t = this.time.value, s = this.sparks; this.flash = damp(this.flash, 0, 10, dt); for (const e of events) this.react(e, v, robot, aim);
    // ── the signs of what comes: a burning arc on the floor, a band in the air with a hard lower edge
    const low = coming.blow === 'low' || coming.blow === 'high'; this.sign.guards[0] = coming; this.signs.update(this.sign as unknown as GuardsView, low ? coming : null, dt);
    // the guards whisper with these signs; here they are read by somebody who sees them for the first time, and stay bright while time waits
    const arc = this.signs.all.arc; if (low && arc.alpha > 0.01) arc.u.fade.value = clamp(coming.since / 0.25) * (coming.blow === 'low' ? 1 : 0.92); if (coming.blow === 'high') arc.u.high.value = 0.85;
    // ── the arms
    for (const a of v.arms) {
      const old = this.was[a.id]!; robot.tip(a.id, P); robot.joint(a.id, Q); const speed = dt > 0 ? old.distanceTo(P) / dt : 0, fast = a.act === 'sweep' || a.act === 'warn' && a.left < 0.42; A.lerpVectors(Q, P, 0.62); B.lerpVectors(Q, P, 1.1); if (a.act === 'gone') { this.swish[a.id]!.flush(); } else { this.swish[a.id]!.push(A, B, fast ? clamp((speed - 5) / 10) : v.robot.whirl > 0.3 ? 0.35 * v.robot.whirl : 0); this.swish[a.id]!.flush(); }
      if (a.act === 'warn' || fast) {
        const k = clamp(a.since / 0.4); this.marks.live(a.id, MARK.glow, P.x, P.y, P.z, HUE.gold, 0.35, face, 1.25 * k, 0.5); if (a.left > 0 && a.left < 0.5) this.marks.live(4 + a.id, MARK.star, P.x, P.y, P.z, HUE.gold, 0.2, face, 1.4 * (1 - a.left / 0.5) + 0.3, 0.7, t * 2, 8);
        this.drip += dt * (a.ask === 'low' ? (fast ? 220 : 60) : fast ? 90 : 16); while (this.drip > 1) { this.drip--; const back = (P.x - old.x) / Math.max(dt, 1e-3); if (a.ask === 'low') s.one(P.x + rnd(-0.3, 0.3), 0.08, P.z + rnd(-0.3, 0.3), -back * 0.2 + rnd(-1.6, 1.6), rnd(1, 3.8), rnd(-1.2, 1.6), rnd(0.2, 0.5), Math.random() < 0.3 ? HUE.white : HUE.gold, 0.05, 0.035, 0, 11); else s.one(P.x, P.y + rnd(-0.3, 0.3), P.z, rnd(-1, 1), rnd(-0.6, 0.8), rnd(-1, 1), rnd(0.25, 0.5), HUE.gold, 0.045, 0.03, 0, 2); }
      }
      if (a.act === 'stuck') { this.steam += dt * 16; while (this.steam > 1) { this.steam--; robot.socket(a.id, Q); s.one(Q.x + rnd(-0.2, 0.2), Q.y + 0.2, Q.z + 0.1, rnd(-0.7, 0.7), rnd(1, 2.2), rnd(-0.2, 0.7), rnd(0.5, 0.9), HUE.cream, rnd(0.18, 0.3), 0, 1, -0.6); s.one(P.x, P.y, P.z, rnd(-3, 3), rnd(0, 3.5), rnd(-1, 2), 0.35, HUE.gold, 0.045, 0.03, 0, 9); } }
      // a joint with nothing in it goes on spitting sparks to the end
      if ((a.act === 'gone' || v.scene === 'bare') && v.state === 'play' && Math.random() < dt * (v.scene === 'bare' ? 26 : 4.5)) { robot.socket(a.id, Q); const out = Math.sign(Q.x) || 1; for (let i = 0; i < 4; i++) s.one(Q.x, Q.y, Q.z, out * rnd(0.6, 3.2), rnd(0, 3), rnd(-0.5, 2), rnd(0.3, 0.6), HUE.gold, 0.05, 0.035, 0, 9); }
      old.copy(P);
    }
    // ── the carousel: wind and light round him
    const w = v.robot.whirl; if (w > 0.05 && v.state === 'play') { this.wind += dt * 75 * w; while (this.wind > 1) { this.wind--; const a = rnd(TAU), r = rnd(2.4, 4.2), y = rnd(0.5, 5), q = 9 + 7 * w; robot.point('wheel', Q); s.one(Q.x + Math.sin(a) * r, y, Q.z + Math.cos(a) * r, -Math.cos(a) * q, rnd(-0.2, 0.7), Math.sin(a) * q, rnd(0.18, 0.4), Math.random() < 0.6 ? HUE.gold : HUE.cream, 0.035, 0.05, 0, 0); } }
    // ── the piston
    if (v.piston.act === 'warn' && Math.random() < dt * 40) { const a = rnd(TAU); s.one(v.piston.x + Math.sin(a) * 1.05, 4.4, Math.cos(a), Math.sin(a) * 1.4, rnd(-1.6, -0.4), Math.cos(a) * 1.4, 0.6, HUE.cream, 0.24, 0, 1, 0); }
    // ── the blade
    const h = v.hero, S = SWING[h.blow ?? 'plain'], cutting = h.act === 'slash', on = cutting ? (h.since > S.land - 0.07 && h.since < S.land + 0.07 ? 0.72 : 0) : 0; A.lerpVectors(hero.hilt, hero.tip, cutting ? 0.72 : 0.22); B.lerpVectors(hero.hilt, hero.tip, cutting ? 1.12 : 1.02); this.blade.push(A, B, on); this.blade.flush();
    // ── now!
    const c = v.state === 'play' ? v.chance : null; if (c) { P.copy(aim); this.now.update(true, P, c.arm === null ? 1 : Math.max(0.42, c.k), c.arm === null, camera, dt, c.arm === null ? 1.1 : 0.95); } else this.now.update(false, P, 0, false, camera, dt);
    // ── dizzy stars, and the feast
    if (v.scene === 'bare' && v.sceneSince > 1 || v.scene === 'stop' || v.scene === 'friend' && v.sceneSince < 1.4) { robot.point('head', Q); for (let i = 0; i < 4; i++) { const a = t * 3.4 + i * TAU / 4; this.marks.live(10 + i, MARK.stun, Q.x + 1.35 * Math.cos(a), Q.y + 1.0 + 0.1 * Math.sin(a * 2), Q.z + 0.9 * Math.sin(a), HUE.gold, 0.4, face, 0.3, 0.1); } }
    if (v.scene === 'friend' && v.sceneSince > 1 && (this.party -= dt) < 0) { this.party = 0.5; P.set(rnd(-5, 5), rnd(4, 6), rnd(-8, -5)); s.flakes(P, 12, 4, HUE.gold, 0.09, 1.8, 4); s.flakes(P, 12, 4, HUE.ice, 0.08, 1.8, 4); s.burst(P, 22, 4, Math.random() < 0.5 ? HUE.gold : HUE.ice, 0.05, 0.8, 0.4); }
    this.light = 1 + 0.3 * Math.min(1, this.flash); this.sword = 1 + this.flash * 0.7 + (c ? 0.5 + 0.3 * Math.sin(t * 9) : 0); this.cuts.update(dt); this.marks.flush(); s.flush();
  }
  private react(e: DummyEvent, v: DummyView, robot: Robot, aim: Vector3) {
    const s = this.sparks, m = this.marks, h = v.hero;
    const cut = (deg: number, size: number) => { const r = deg * RAD; W.set(Math.cos(r), Math.sin(r), 0); F.set(aim.x - h.x, 0.3, aim.z).normalize(); Q.set(h.x, aim.y - 0.35, 0.1); this.cuts.add(Q, F, W, 1.55 + 0.35 * size, 1.1 + 0.4 * size, 1.45, 0.34, HUE.ice, BLUE, NIGHT, 0.6, 0.35); };
    switch (e.type) {
      case 'pass': {
        if (e.ask === 'piston') { const x = v.piston.x; P.set(x, 0.1, 0); m.add(MARK.crack, x, 0.04, 0, HUE.gold, 2.2, { lie: floor, from: 1.7, to: 2.0 }); m.add(MARK.shock, x, 0.06, 0, HUE.cream, 0.42, { lie: floor, from: 0.8, to: 3.8, par: 1.6 }); s.dust(x, 0, 26, 6.5, DUST, 0.55, 0.9, 1.0); for (let i = 0; i < 40; i++) { const a = rnd(TAU), q = rnd(3, 8); s.one(x + Math.sin(a) * 1.1, 0.15, Math.cos(a) * 1.1, Math.sin(a) * q, rnd(1, 5.5), Math.cos(a) * q, rnd(0.3, 0.6), HUE.gold, 0.055, 0.04, 0, 9); } s.flakes(P, 12, 5, DUST, 0.1, 1, 13); this.flash = 0.6; }
        else if (e.arm !== null) { robot.tip(e.arm, P); if (e.ask === 'low') { s.dust(0, 0, 10, 3, DUST, 0.4, 0.6, 0.4); const f = v.arms.find((a) => a.id === e.arm)?.from ?? 1; for (let i = 0; i < 30; i++) s.one(rnd(-1, 1), 0.08, rnd(-0.4, 0.4), -f * rnd(4, 11), rnd(0.5, 3.6), rnd(-1, 2), rnd(0.2, 0.5), HUE.gold, 0.05, 0.04, 0, 9); }
          else { const f = v.arms.find((a) => a.id === e.arm)?.from ?? 1; for (let i = 0; i < MOVES.duck.air; i++) s.one(f * rnd(-0.6, 1.8), rnd(1.3, 2.2), rnd(-0.5, 0.5), -f * rnd(9, 17), rnd(-0.4, 0.4), rnd(0, 1.5), rnd(0.14, 0.32), i % 3 ? HUE.cream : HUE.gold, 0.035, 0.07, 0, 0, rnd(0, 0.08)); } } break;
      }
      case 'evade': if (e.perfect) m.add(MARK.shock, h.x, 0.06, 0, HUE.ice, 0.45, { lie: floor, from: 0.4, to: 2.1 }); break;
      case 'land': s.dust(h.x, 0, 7, 2, DUST, 0.26, 0.45, 0.2); break; case 'dash': s.dust(h.x, 0, 8, 2.4, DUST, 0.28, 0.45, 0.2); break;
      case 'stuck': robot.socket(e.arm, P); m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.3, { lie: face, from: 1.2, near: 0.5, par: 9 }); s.burst(P, 26, 5, HUE.gold, 0.055, 0.6, 0.6); robot.tip(e.arm, P); s.burst(P, 16, 4, HUE.gold, 0.05, 0.5, 0.6); break;
      case 'free': robot.socket(e.arm, P); s.burst(P, 12, 3, HUE.gold, 0.05, 0.4); break;
      case 'tear': {
        this.hits = 0; P.copy(e.by === 'you' ? aim : robot.tip(e.arm, P)); if (e.by === 'you') cut(e.degrees, e.last ? 1 : 0.4); m.add(MARK.star, P.x, P.y, P.z, HUE.white, 0.24, { lie: face, from: 1.1, to: e.last ? 2.2 : 1.6, near: 0.6, par: 9 }); m.add(MARK.shock, P.x, P.y, P.z, HUE.ice, 0.4, { lie: face, from: 0.3, to: e.last ? 2.2 : 1.5, near: 0.4 }); s.burst(P, e.last ? 60 : 38, 8, HUE.gold, 0.06, 0.7, 0.8); s.burst(P, 20, 6, HUE.ice, 0.05, 0.5, 0.6); s.flakes(P, 22, 6, WOOD, 0.11, 1.1, 12); this.flash = e.last ? 1 : 0.7;
        if (e.last) { robot.socket(e.arm, Q); s.burst(Q, 40, 6, HUE.gold, 0.06, 0.8, 0.8); m.add(MARK.shock, Q.x, Q.y, Q.z, HUE.gold, 0.5, { lie: face, from: 0.3, to: 2.4, near: 0.4 }); } break;
      }
      case 'crack': this.hits++; cut(e.degrees, e.last ? 1.3 : 0.5 + 0.08 * this.hits); m.add(MARK.star, aim.x, aim.y, aim.z, HUE.white, 0.2, { lie: face, from: 1.1, to: 1.7 + 0.15 * this.hits, near: 0.6, par: 9 }); s.burst(aim, 30, 7, HUE.gold, 0.055, 0.6, 0.7); s.flakes(aim, 18, 6, WOOD, 0.11, 1, 12); this.flash = e.last ? 1.2 : 0.6; if (e.last) m.add(MARK.shock, aim.x, aim.y, aim.z, HUE.ice, 0.6, { lie: face, from: 0.4, to: 4.5, near: 0.6 }); break;
      case 'junk': robot.socket(e.arm, P); s.burst(P, 24, 4.5, HUE.gold, 0.055, 0.6, 0.6); m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.26, { lie: face, from: 1.3, near: 0.5, par: 9 }); break;
      case 'stop': robot.point('wheel', P); s.dust(P.x, P.z, 20, 4, DUST, 0.5, 0.9, 1); break;
      case 'friend': robot.point('head', P); m.add(MARK.shock, P.x, P.y, P.z, HUE.gold, 0.6, { lie: face, from: 0.5, to: 4, near: 0.3 }); s.burst(P, 50, 6, HUE.gold, 0.06, 1, 0.8); break;
      case 'hurt': P.set(h.x, 1.1, 0.1); s.burst(P, 26, 5, HUE.deep, 0.055, 0.5, 0.7); m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.22, { lie: face, from: 1.3, to: 1.8, near: 0.5, par: 9 }); break;
    }
  }
  warm() { this.signs.warm(); this.blade.warm(); for (const s of this.swish) s.warm(); this.cuts.warm(HUE.ice); this.now.mesh.visible = this.marks.mesh.visible = this.sparks.mesh.visible = true; }
}
