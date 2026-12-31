/** Light and dust of the road to the gate; the leap has its own (src/salt/show/fx.ts). Gold is theirs, light blue is the player's. */
import { Color, Group, Vector3 } from 'three';
import { HUE, RAD, rnd } from '../../comun/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../comun/fx/marks.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import type { RoadHeroRig } from '../../drum-nou/look.ts';
import { Ribbon } from '../../garzi/view/fx/ribbon.ts';
import { Crescents } from '../../garzi/view/fx/shapes.ts';
import type { World } from '../art/world.ts';
import type { BridgeEvent, BridgeView, Thing } from '../types.ts';

const hex = (s: string) => new Color(s).convertLinearToSRGB(), NIGHT = hex('#0A1438'), BLUE = hex('#1F9EFF'), DUST = hex('#C7A9B4'), STONE = hex('#9789A2'), WOOD = hex('#9A6A44'), WATER = hex('#9FC6E8'), P = new Vector3(), Q = new Vector3(), A = new Vector3(), B = new Vector3(), F = new Vector3(0, 0.1, 1), W = new Vector3();
export class Fx {
  readonly root = new Group(); readonly time = { value: 0 }; readonly sparks = new Sparks(this.time, 1100); readonly marks = new Marks(this.time, 48); private readonly cuts = new Crescents(4); private readonly blade = new Ribbon(this.time, HUE.ice, BLUE, NIGHT, 0.24); flash = 0; private drip = 0; private wind = 0;
  constructor() { this.root.add(this.marks.mesh, this.sparks.mesh, this.cuts.root, this.blade.mesh); }
  clear() { this.marks.clear(); this.sparks.clear(); this.cuts.clear(); this.blade.clear(); this.flash = 0; }
  warm() { this.blade.warm(); this.cuts.warm(HUE.ice); this.marks.mesh.visible = this.sparks.mesh.visible = true; }
  update(v: BridgeView, events: readonly BridgeEvent[], hero: RoadHeroRig, world: World, dt: number) {
    this.time.value += dt; const s = this.sparks, m = this.marks, h = v.hero; this.flash *= Math.exp(-dt * 9); for (const e of events) this.react(e, v);
    // stones of the road that let go: dust where they were
    for (const f of world.fresh) if (Math.random() < 0.7) { if (f.z > v.gaps[0]!.edge) s.one(f.x, 0.3, f.z, rnd(-1.5, 1.5), rnd(2, 5), rnd(-1, 1), rnd(0.7, 1.2), DUST, rnd(0.7, 1.3), 0, 1, 1); s.one(f.x + rnd(-0.5, 0.5), 0.1, f.z, rnd(-1, 1), rnd(0.4, 1.8), rnd(-1, 1), rnd(0.6, 1.1), DUST, rnd(0.5, 0.9), 0, 1, -0.2); s.one(f.x, 0.2, f.z, rnd(-2, 2), rnd(1, 4), rnd(-1, 2), 0.8, STONE, rnd(0.07, 0.16), 0, 2, 11); }
    if (world.splashAt) { const z = world.splashAt.z; for (let i = 0; i < 70; i++) s.one(rnd(-7, 7), 0, z + rnd(-6, 6), rnd(-2.5, 2.5), rnd(3, 10), rnd(-1.5, 1.5), rnd(0.7, 1.3), i % 3 ? WATER : HUE.white, rnd(0.08, 0.3), 0, i % 4 ? 1 : 2, 9); this.flash = 0.4; }
    // the torch
    const o = v.shot; if (o) { this.drip += dt * 70; const c = o.act === 'back' ? HUE.ice : HUE.gold; for (; this.drip > 1; this.drip--) s.one(o.x + rnd(-0.15, 0.15), o.y + rnd(-0.1, 0.3), o.z, rnd(-0.6, 0.6), rnd(0, 1.4), o.act === 'back' ? -3 : 3, rnd(0.25, 0.55), Math.random() < 0.4 ? HUE.deep : c, 0.055, 0.03, 0, 1); if (o.act === 'come' && o.left < 0.8 && o.left > 0) m.live(0, MARK.under, h.x, 0.05, h.z + 0.5, HUE.ice, 0.3, LIE.floor, 1 + 1.6 * o.left); }
    // speed: grit that the wind carries past him on the way down
    if (v.slope > 0.3 && !v.leap.holds && v.pace > 0.5) { this.wind += dt * 26 * v.slope; for (; this.wind > 1; this.wind--) { const e = Math.random() < 0.5 ? -1 : 1; s.one(e * rnd(2.8, 6), rnd(0.4, 3.4), h.z + rnd(8, 16), rnd(-0.4, 0.4), rnd(-0.2, 0.2), -rnd(8, 15), rnd(0.4, 0.8), HUE.cream, 0.022, 0.05, 0, 0); } }
    const cutting = h.act === 'slash' && h.since < 0.22; A.lerpVectors(hero.hilt, hero.tip, 0.3); B.lerpVectors(hero.hilt, hero.tip, 1.05); this.blade.push(A, B, cutting ? 0.7 : 0); this.blade.flush(); this.cuts.update(dt); m.flush(); s.flush();
  }
  private react(e: BridgeEvent, v: BridgeView) {
    const s = this.sparks, m = this.marks, h = v.hero, of = (id: number): Thing | undefined => v.things.find((t) => t.id === id);
    switch (e.type) {
      case 'cut': { const t = of(e.id); if (!t) break; const last = e.nth === e.of, big = e.kind === 'thief', r = e.degrees * RAD; P.set(t.x, t.y, Math.max(t.z, h.z + 1.2)); W.set(-Math.cos(r), Math.sin(r), 0); Q.set(h.x, 1.1, h.z); if (!big) this.cuts.add(Q, F.set((t.x - h.x) * 0.4, 0.1, 1).normalize(), W, 1.6 + (last ? 0.3 : 0), 1.2, 1.45, 0.32, HUE.ice, BLUE, NIGHT, 0.7, 0.8);
        m.add(MARK.star, P.x, P.y, P.z, HUE.white, 0.22, { lie: LIE.face, from: 1.1, to: last || big ? 2.2 : 1.6, near: 0.6, par: 9 }); m.add(MARK.shock, P.x, P.y, P.z, HUE.ice, 0.36, { lie: LIE.face, from: 0.3, to: last || big ? 2.4 : 1.6, near: 0.4 }); s.burst(P, last || big ? 44 : 26, 8, HUE.gold, 0.06, 0.65, 0.7, 0, 0.5); s.flakes(P, big ? 26 : 14, 6, HUE.ice, 0.1, 1, 11); this.flash = last || big ? 0.9 : 0.6; break; }
      case 'evade': if (e.ask === 'shield') break; m.add(MARK.shock, h.x, 0.05, h.z, e.perfect ? HUE.ice : HUE.cream, 0.45, { lie: LIE.floor, from: 0.4, to: e.perfect ? 2.4 : 1.6 }); break;
      case 'reflect': P.set(h.x, 1.15, h.z + 0.9); m.add(MARK.star, P.x, P.y, P.z, HUE.white, 0.24, { lie: LIE.face, from: 1.4, to: 2.4, near: 0.6, par: 9 }); m.add(MARK.shock, P.x, P.y, P.z, HUE.ice, 0.4, { lie: LIE.face, from: 0.5, to: 2.8, near: 0.3 }); s.burst(P, 46, 8, HUE.ice, 0.06, 0.6, 0.4); this.flash = 1; break;
      case 'stop': P.set(h.x, 1.1, h.z + 0.8); s.burst(P, 26, 5, HUE.gold, 0.05, 0.5); m.add(MARK.shock, P.x, P.y, P.z, HUE.ice, 0.3, { lie: LIE.face, from: 0.4, to: 1.6, near: 0.3 }); break;
      case 'burn': case 'hurt': P.set(h.x, 1.1, h.z + 0.2); s.burst(P, 26, 5, HUE.deep, 0.055, 0.5, 0.7); m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.22, { lie: LIE.face, from: 1.3, to: 1.8, near: 0.5, par: 9 }); break;
      case 'stumble': { const t = of(e.id); P.set(h.x, 0.6, h.z + 0.7); s.flakes(P, 16, 4, t?.kind === 'barrel' || t?.kind === 'cart' || t?.kind === 'log' ? WOOD : STONE, 0.13, 1, 11); break; }
      case 'land': s.dust(h.x, h.z, 8, 2.2, DUST, 0.28, 0.45, 0.2); break; case 'dash': s.dust(h.x, h.z, 7, 2.4, DUST, 0.28, 0.45, 0.2); break;
      case 'break': { const z = v.beetle.z; m.add(MARK.shock, 0, 0.06, z, HUE.gold, 0.7, { lie: LIE.floor, from: 1, to: 6 }); s.dust(0, z, 24, 6, DUST, 0.8, 1.1, 1); break; }
      case 'arrive': for (let i = 0; i < 24; i++) s.one(rnd(-1.5, 1.5), 0.2, h.z + rnd(-1, 1), rnd(-3, 3), rnd(2, 6), rnd(-1, 4), rnd(0.7, 1.2), STONE, rnd(0.08, 0.2), 0, 2, 11); this.flash = 1; break;
    }
  }
}
