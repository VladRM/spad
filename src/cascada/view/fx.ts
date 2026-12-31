/** Splinters, spray and stars: everything short that answers an event, thrown into the common sparks. Light blue = his light, gold = the crab's weakness and the wheels, white = water. */
import { Color, Vector3 } from 'three';
import { HUE, rnd } from '../../comun/fx/glsl.ts';
import type { CascadeEvent, CascadeView } from '../types.ts';
import type { Air } from './part.ts';

const FOAM = new Color('#dff6f8'), SPRAY = new Color('#9fd4da'), WOOD = new Color('#8a5a34'), CLAY = new Color('#c8784a'), P = new Vector3();
export class Fx {
  private run = 0; private drip = 0; private fall = 0; private readonly broken = new Set<number>();
  reset() { this.run = this.drip = this.fall = 0; this.broken.clear(); }
  /** A cloud of spray: drops that fly and a few soft puffs. */
  private spray(a: Air, x: number, y: number, z: number, k: number, up = 1, dx = 0) {
    const s = a.sparks; for (let i = 0; i < 16 * k; i++) s.one(x + rnd(-0.4, 0.4) * k, y, z, rnd(-3.4, 3.4) * k + dx, rnd(1, 6) * up * (0.6 + 0.4 * k), rnd(0.2, 3.5), rnd(0.5, 1), FOAM, rnd(0.03, 0.07), 0.05, 0, 13);
    for (let i = 0; i < 5 * k; i++) s.one(x + rnd(-0.7, 0.7) * k, y + rnd(-0.2, 0.4), z + rnd(0.2, 0.8), rnd(-1.4, 1.4) + dx * 0.4, rnd(0.2, 1.6) * up, rnd(0, 0.8), rnd(0.5, 0.9), SPRAY, rnd(0.4, 0.75) * (0.7 + 0.3 * k), 0, 1, 1);
  }
  private along(v: CascadeView, id: number, f: (x: number, y: number) => void, n: number) { const l = v.lines.find((q) => q.id === id); if (l) for (let i = 0; i < n; i++) { const k = (i + rnd()) / n; f(l.x0 + (l.x1 - l.x0) * k, l.y0 + (l.y1 - l.y0) * k); } }
  onEvent(e: CascadeEvent, v: CascadeView, a: Air) {
    const s = a.sparks, h = v.hero, by = a.hero.chest;
    switch (e.type) {
      case 'line': this.along(v, e.id, (x, y) => { s.one(x, y + 0.05, rnd(0, 0.5), rnd(-1.3, 1.3), rnd(0.6, 3.4), rnd(0, 1.6), rnd(0.3, 0.65), rnd() < 0.4 ? HUE.white : HUE.ice, rnd(0.03, 0.06), 0.03, 0, 7); }, e.whose === 'crab' ? 34 : 24); this.along(v, e.id, (x, y) => s.one(x, y + 0.15, 0.1, 0, 0.7, 0.4, 0.45, SPRAY, 0.4, 0, 1, 0), 5); break;
      case 'break': for (let i = 0; i < 26; i++) s.one(e.x + rnd(-1.4, 1.4), e.y + rnd(-0.3, 0.3), rnd(-0.3, 0.5), rnd(-3, 3), rnd(0, 4), rnd(0, 2.5), rnd(0.6, 1.1), i % 3 ? HUE.ice : HUE.white, rnd(0.06, 0.13), 0, 2, 11); break;
      case 'melt': this.along(v, e.id, (x, y) => s.one(x, y - 0.2, rnd(0, 0.4), 0, -0.6, 0.1, rnd(0.5, 0.9), HUE.ice, 0.035, 0.05, 0, 10), 9); break;
      case 'leap': this.spray(a, e.x, e.y, 0.2, 0.35); s.burst(P.set(e.x, e.y, 0.2), 8, 3, HUE.ice, 0.04, 0.4, 0.2, 0, 0, 6); break;
      case 'thud': this.spray(a, e.x + e.side * 0.3, e.y + 0.8, 0.2, 0.5, 0.6, -e.side * 2); break;
      case 'slip': this.spray(a, h.x, h.y, 0.1, 0.35, 0.6); break;
      case 'spark': s.burst(a.hero.tip, 7, 2.6, HUE.ice, 0.045, 0.4, 0.2, 0, 0, 2); break;
      case 'wheel': P.set(e.x, e.y, 0); for (let i = 0; i < (e.great ? 70 : 34); i++) { const g = rnd(6.283), r = e.great ? 1.9 : 0.8; s.one(e.x + Math.cos(g) * r, e.y + Math.sin(g) * r, rnd(-0.4, 0.4), -Math.sin(g) * rnd(3, 7), Math.cos(g) * rnd(3, 7) + 1, rnd(0, 2), rnd(0.5, 1.1), rnd() < 0.3 ? HUE.cream : HUE.gold, rnd(0.04, 0.085), 0.035, 0, 8); } this.spray(a, e.x, e.y - 0.3, 0.2, e.great ? 2 : 0.8); break;
      case 'warn': if (e.what === 'claw') this.spray(a, e.side * 5, h.y + 2, 0.3, 0.7, 0.8, -e.side * 1.5); break;
      case 'bump': this.spray(a, h.x, h.y + 1.2, 0.3, 0.8); s.flakes(P.copy(by).setY(by.y + 0.6), 9, 4, WOOD, 0.09, 0.8, 11); break;
      case 'block': { const pot = v.drops.find((d) => d.id === e.id)?.kind === 'pot'; s.flakes(P.set(e.x, e.y, 0.2), 14, 4.4, pot ? CLAY : WOOD, 0.1, 0.8, 11); s.burst(P, 12, 4, HUE.ice, 0.045, 0.45); this.spray(a, e.x, e.y, 0.2, 0.5); break; }
      case 'snap': this.spray(a, e.side * 1.6, e.y, 0.3, 1.1, 0.8, -e.side * 2); break;
      case 'crab': if (e.what === 'comes') this.spray(a, v.crab.x, v.crab.y + 0.5, 0.5, 2); else if (e.what === 'bonk') { P.set(v.crab.x, v.crab.y + 1, 0.8); s.burst(P, 22, 5, HUE.gold, 0.06, 0.6, 0.4); this.spray(a, v.crab.x, v.crab.y + 0.6, 0.6, 1.2); } else this.spray(a, h.x, h.y, 0.4, 1.6, 1.3); break;
      case 'hurt': s.burst(by, 20, 5, HUE.gold, 0.055, 0.5); this.spray(a, h.x, h.y + 0.4, 0.4, 1.2); break;
      case 'clang': P.set(e.x + e.side * 0.9, e.y + 0.6, 0.7); s.burst(P, e.plate ? 44 : 18, e.plate ? 7 : 4.5, HUE.gold, 0.07, 0.8, 0.35, -e.side * 0.5, 0.2, 9); s.burst(P, 10, 5, HUE.white, 0.05, 0.4); if (e.plate) { s.flakes(P, 9, 6, HUE.gold, 0.26, 1.5, 9); s.flakes(P, 8, 5, HUE.deep, 0.12, 1.2, 9); } this.spray(a, e.x + e.side, e.y, 0.4, e.plate ? 1.4 : 0.8, 1, -e.side * 2.5); break;
      case 'splash': this.fall = e.great ? 1.2 : 0.5; for (let i = 0; i < (e.great ? 90 : 34); i++) { const g = rnd(6.283), r = rnd(1.2, 4) * (e.great ? 1.35 : 0.9); s.one(e.x + Math.cos(g) * 0.9, v.lip - 0.3, 0.8 + Math.sin(g) * 0.6, Math.cos(g) * r, rnd(4, e.great ? 13 : 8), Math.sin(g) * r * 0.7 + 1, rnd(0.8, 1.6), rnd() < 0.25 ? HUE.ice : FOAM, rnd(0.05, 0.11), 0.05, 0, 13); } for (let i = 0; i < (e.great ? 20 : 8); i++) s.one(e.x + rnd(-2, 2), v.lip + rnd(-0.2, 1), rnd(0.6, 2.4), rnd(-2, 2), rnd(0.8, 4), rnd(0, 1.5), rnd(0.8, 1.5), SPRAY, rnd(0.8, 1.5), 0, 1, 1.4); break;
      case 'won': for (let i = 0; i < 60; i++) s.one(rnd(-6, 6), v.lip + rnd(1, 9), rnd(0, 5), rnd(-0.6, 0.6), rnd(-0.4, 1), 0, rnd(1.5, 3), rnd() < 0.5 ? HUE.gold : HUE.ice, rnd(0.05, 0.1), 0, 3, 0.4, rnd(0, 1.2)); break;
    }
  }
  update(v: CascadeView, a: Air, dt: number) {
    const s = a.sparks, h = v.hero, c = v.crab, feet = a.hero.feet;
    // his feet throw light and spray backwards off the ramp; a hot blade drips
    if (v.part < 2 && (h.act === 'run' || h.act === 'slip')) { this.run += dt * (h.act === 'run' ? 26 + 30 * h.flow : 18); while (this.run > 1) { this.run--; s.one(feet.x, feet.y + 0.05, rnd(-0.1, 0.3), -h.vx * 0.2 + rnd(-0.6, 0.6), rnd(0.6, 2.4), rnd(0, 0.9), rnd(0.2, 0.5), rnd() < 0.5 ? HUE.ice : FOAM, rnd(0.025, 0.05), 0.04, 0, 8); } if (h.flow > 0.5 && rnd() < dt * 26 * h.flow) s.one(a.hero.chest.x, a.hero.chest.y, -0.1, -h.vx * 0.1, -h.vy * 0.1, 0.1, 0.4, HUE.ice, 0.05, 0, 3, 0); }
    if (h.act === 'jet' || h.act === 'tossed') for (let n = dt * 60; n > rnd(); n--) s.one(h.x + rnd(-0.4, 0.4), h.y + rnd(-1, 0.2), 0.1, rnd(-1, 1), rnd(-4, 1), rnd(0, 1), 0.5, h.act === 'jet' ? HUE.ice : FOAM, 0.05, 0.05, 0, 8);
    // the crab ploughs through the foam; on ice his feet strike sparks
    if (v.part < 2 && c.act === 'chase' && h.y - c.y < 9) { this.drip += dt * 22; while (this.drip > 1) { this.drip--; const g = rnd(-1.8, 1.8); s.one(c.x + g, c.y + 0.2, 0.8, g * 1.2, rnd(1.5, 4.5), rnd(0, 2), rnd(0.4, 0.8), FOAM, rnd(0.04, 0.08), 0.05, 0, 12); } }
    if (v.part === 2 && (c.act === 'slide' || c.act === 'dance')) for (let n = dt * 70; n > rnd(); n--) s.one(c.x + rnd(-0.9, 0.9), c.y + 0.05, rnd(0, 0.9), -c.dir * rnd(1, 4), rnd(0.8, 3), rnd(0, 1.4), rnd(0.25, 0.5), rnd() < 0.5 ? HUE.ice : FOAM, rnd(0.03, 0.06), 0.045, 0, 9);
    if (v.what === 'end' && a.gold.k > 0.2 && a.gold.y > v.lip - 1) for (let n = dt * 150; n > rnd(); n--) s.one(rnd(-5, 5), a.gold.y + rnd(-0.5, 0.5), rnd(-0.6, 0.6), rnd(-1.5, 1.5), rnd(-7, -1), rnd(0.5, 3), rnd(0.5, 1.1), rnd() < 0.35 ? HUE.cream : HUE.gold, rnd(0.05, 0.11), 0.04, 0, 5); // the front of the golden light throws sparks
    if (this.fall > 0) { this.fall -= dt; for (let n = dt * 40; n > rnd(); n--) s.one(rnd(-5, 5), v.lip + rnd(5, 9), rnd(1, 5), 0, -2, 0, 1, FOAM, 0.045, 0.06, 0, 9); } // it rains for a moment
    if (rnd() < dt * 5) s.one(rnd(-4.8, 4.8), h.y + rnd(-3, 7), rnd(0, 1.5), rnd(-0.2, 0.2), rnd(-0.3, 0.3), 0.1, rnd(1.4, 2.6), a.gold.k > 0.3 ? HUE.gold : FOAM, rnd(0.03, 0.05), 0, 3, 0.1);
  }
}
