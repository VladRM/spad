/** Spray, splinters and stars: everything short that answers an event, thrown into the common sparks; and what always flies: the water his feet throw up, drops that rush past the eye. Water itself is thrown by drops.ts. Light blue = his light, gold = the crab's, white = water. */
import { Color, Vector3 } from 'three';
import { HUE, rnd } from '../../comun/fx/glsl.ts';
import { LAND } from '../art/things.ts';
import type { CrabRig } from '../art/crab.ts';
import type { SlideEvent, SlideView } from '../types.ts';
import { DROP, FAN, PUFF, RING } from './drops.ts';
import type { Air } from './part.ts';

const FOAM = new Color('#e6f9ff'), STONE = new Color('#d8ccb8'), LEAF = new Color('#86c04a'), P = new Vector3();
export class Fx {
  private feet = 0; private rush = 0; private legs = 0; private stars = 0; /** the tower that has already come down */ private landed = -1;
  reset() { this.feet = this.rush = this.legs = this.stars = 0; this.landed = -1; }
  /** Water thrown up: a few sheets that stand up, round drops in arcs, balls of foam, a ring on the surface. `back`: the speed of the water carries it to the eye. */
  private spray(a: Air, x: number, y: number, z: number, k: number, up = 1, dx = 0, back = 2, wide = 1) {
    const s = a.drops!, w = 0.5 * k * wide, n = Math.round(2 + 1.5 * k);
    for (let i = 0; i < n; i++) { const q = n > 1 ? i / (n - 1) * 2 - 1 : 0; s.one(FAN, x + q * w, y, z + rnd(-0.2, 0.2), q * 1.3 * wide + dx * 0.5, rnd(1.0, 1.7) * up, rnd(0.2, 0.8) * back, rnd(0.38, 0.6), rnd(0.38, 0.6) * (0.6 + 0.4 * k)); }
    for (let i = 0; i < 15 * k; i++) { const q = rnd(-1, 1); s.one(DROP, x + q * w, y + 0.1, z + rnd(-0.3, 0.3), q * 2.8 * wide + dx + rnd(-0.5, 0.5), rnd(2, 6) * up * (1 - 0.35 * Math.abs(q)), rnd(0, 2) * back, rnd(0.5, 0.95), rnd() ** 2 * 0.07 + 0.035, 13); }
    for (let i = 0; i < 5 * k; i++) s.one(PUFF, x + rnd(-1.5, 1.5) * w, y + rnd(0.05, 0.3), z + rnd(-0.3, 0.3), rnd(-1.4, 1.4) + dx * 0.4, rnd(0.4, 1.6) * up, rnd(0, 1) * back, rnd(0.45, 0.85), rnd(0.28, 0.5) * (0.7 + 0.3 * k));
    s.one(RING, x, y + 0.09, z, 0, 0, back * 0.8, 0.7, 0.9 * (0.5 + 0.5 * k) * wide);
  }
  onEvent(e: SlideEvent, v: SlideView, a: Air, crab: CrabRig) {
    const s = a.sparks, h = v.hero, c = v.crab, y0 = a.way.y(0), yc = a.way.y(c.z), xc = a.crab.root.x;
    switch (e.type) {
      case 'go': if (e.what === 'wave') { for (const q of [-2.6, 0, 2.6]) this.spray(a, xc + q, yc, c.z + 2.6, 1.7, 1.25, q * 0.6, 1); for (let i = 0; i < 34; i++) s.one(xc + rnd(-3.4, 3.4), yc + 0.3, c.z + 3, rnd(-3, 3), rnd(2, 6), rnd(0, 3), rnd(0.4, 0.8), i % 3 ? HUE.gold : HUE.cream, rnd(0.04, 0.08), 0.04, 0, 9); } else if (e.what === 'log') { this.spray(a, e.side * 3.6, yc, c.z + 1, 1.6, 1.1, -e.side * 2); s.flakes(P.set(e.side * 4.4, yc + 2.4, c.z + 1), 22, 4, STONE, 0.15, 1.1, 10); s.flakes(P, 8, 4, LEAF, 0.12, 1.3, 6); } else if (e.what === 'pearl') { s.burst(P.set(xc, yc + 2.9, c.z + 1.8), 16, 4, HUE.gold, 0.05, 0.5, 0.1); } break;
      case 'evade': if (e.what === 'wave') this.spray(a, h.x, y0, 0.3, 0.9, 0.9, 0, 2, 1.8); else if (e.what === 'claw') for (let i = 0; i < 30; i++) s.one(e.side * rnd(-2, 2.4), y0 + rnd(1.6, 2.2), -0.4, -e.side * rnd(6, 13), rnd(-0.5, 2), rnd(0, 2), rnd(0.25, 0.5), i % 3 ? FOAM : HUE.gold, rnd(0.035, 0.07), 0.05, 0, 6); else this.spray(a, e.side * 1.4, y0, 0.2, 0.8); break;
      case 'dash': this.spray(a, h.x - e.dir * 0.4, y0, 0.2, 0.8, 0.8, -e.dir * 3.4, 1.5); break;
      case 'jump': this.spray(a, h.x, y0, 0.2, 0.6, 0.75); break;
      case 'land': this.spray(a, h.x, y0, 0.1, e.deep ? 2.2 : 0.9, e.deep ? 1.25 : 0.8, 0, 1.5, e.deep ? 1.7 : 1.2); break;
      case 'splash': for (const q of [-2.4, 0, 2.4]) this.spray(a, xc + q, yc, c.z + 0.6, 1.5 + e.deep * 0.25, 1.5, q, 1.2); break;
      case 'reflect': P.copy(a.hero.guard); for (let i = 0; i < 30 + 22 * e.nth; i++) { const g = rnd(6.283), q = rnd(3, 8 + 1.8 * e.nth); s.one(P.x + Math.cos(g) * 0.5, P.y + Math.sin(g) * 0.5, P.z - 0.2, Math.cos(g) * q, Math.sin(g) * q + 0.5, rnd(-4, 0.5), rnd(0.25, 0.6), i % 3 ? HUE.ice : HUE.white, rnd(0.04, 0.085), 0.05, 0, 4); } this.spray(a, h.x, y0, -0.7, 1.3, 1.1, 0, 0.4, 2); break;
      case 'stop': P.copy(a.hero.guard); s.burst(P, 12, 3, HUE.ice, 0.045, 0.4); this.spray(a, h.x, y0, -1, 0.8); break;
      case 'bonk': P.copy(a.crab.nose); s.burst(P, 40, 7, HUE.gold, 0.075, 0.7, 0.3, 0, 0.3); s.burst(P, 18, 6, HUE.ice, 0.06, 0.5); for (let i = 0; i < 12; i++) s.one(P.x, P.y, P.z + 0.3, rnd(-4, 4), rnd(2, 6), rnd(0, 2), rnd(0.8, 1.3), HUE.gold, rnd(0.13, 0.22), 0, 3, 7); break;
      case 'swat': P.copy(a.crab.claws[c.side > 0 ? 1 : 0]); s.burst(P, 26, 6, HUE.gold, 0.06, 0.5, 0.5); this.spray(a, xc, yc, c.z + 1, 1.4, 1.5); break;
      case 'hit': crab.piece(e.piece, P); if (e.piece < 0) P.copy(a.crab.nose); P.z += 0.4; s.burst(P, e.last ? 60 : 30, e.last ? 8 : 6, HUE.ice, 0.07, 0.6, 0.3, 0, 0.3); s.burst(P, e.piece >= 0 ? 26 : 10, 6, HUE.gold, 0.065, 0.7, 0.4, 0, 0.3); s.flakes(P, e.piece >= 0 ? 14 : 5, 5, HUE.gold, 0.14, 1.1, 10); break;
      case 'hurt': if (e.what === 'log') { s.flakes(P.set(h.x, y0 + 1.6, -0.5), 30, 5, STONE, 0.17, 1, 11); this.spray(a, h.x, y0, -0.5, 1.6, 1.3, 0, 1, 2); } s.burst(a.hero.chest, 20, 5, HUE.gold, 0.055, 0.5); this.spray(a, h.x, y0 + 0.4, 0.2, 1.6); break;
      case 'gift': for (let i = 0; i < 50; i++) { const g = rnd(6.283), q = rnd(1, 4.5); s.one(a.hero.chest.x, a.hero.chest.y, a.hero.chest.z - 0.2, Math.cos(g) * q, Math.sin(g) * q + 1.5, rnd(-1, 1), rnd(0.7, 1.4), i % 2 ? HUE.gold : HUE.ice, rnd(0.05, 0.1), 0, 3, 3); } break;
      case 'won': for (let i = 0; i < 60; i++) s.one(rnd(-6, 6), y0 + rnd(1, 7), rnd(-6, 1), rnd(-0.6, 0.6), rnd(-0.4, 1), 0, rnd(1.5, 3), rnd() < 0.5 ? HUE.gold : HUE.ice, rnd(0.05, 0.1), 0, 3, 0.4, rnd(0, 1.2)); break;
    }
  }
  update(v: SlideView, a: Air, dt: number) {
    const s = a.sparks, h = v.hero, c = v.crab, y0 = a.way.y(0), yc = a.way.y(c.z), xc = a.crab.root.x, fast = Math.min(1, v.speed / 14);
    // his feet plough: water opens to both sides in low sheets and arcs, and stays behind
    const w = a.drops!; if (h.y < 0.05 && v.speed > 1.5) { this.feet += dt * 92 * fast; while (this.feet > 1) { this.feet--; const q = rnd() < 0.5 ? -1 : 1, r = rnd(); if (r < 0.72) w.one(DROP, h.x + q * rnd(0.2, 0.42), y0 + 0.08, rnd(-0.15, 0.35), q * rnd(0.7, 2.9), rnd(1, 3.4), rnd(1.5, 5) * fast, rnd(0.35, 0.65), 0.024 + 0.04 * rnd() ** 2, 12); else if (r < 0.86) w.one(FAN, h.x + q * rnd(0.28, 0.4), y0 + 0.02, rnd(-0.1, 0.25), q * rnd(1.2, 2.2), rnd(0.9, 1.5), rnd(2, 3.5) * fast, rnd(0.26, 0.4), rnd(0.2, 0.32)); else w.one(PUFF, h.x + q * 0.42, y0 + 0.12, 0.3, q * 1.5, rnd(0.3, 0.9), 4 * fast, 0.5, rnd(0.16, 0.28)); } }
    // drops that rush past
    if (v.speed > 3) { this.rush += dt * 22 * fast; while (this.rush > 1) { this.rush--; const q = rnd() < 0.5 ? -1 : 1, x = q * rnd(2.6, 5.4); w.one(DROP, x, y0 + rnd(0.3, 3), rnd(-16, -6), 0, rnd(0, 1.2), v.speed * rnd(1.1, 1.6), rnd(0.6, 1), rnd(0.025, 0.05), 1.5); } }
    // the crab's legs beat the water
    if (c.y < 0.2) { this.legs += dt * (52 * fast + 16); while (this.legs > 1) { this.legs--; const q = rnd() < 0.5 ? -1 : 1, x = xc + q * rnd(2, 3.5), z = c.z + rnd(-0.4, 1.4), r = rnd(); if (r < 0.6) w.one(DROP, x, yc + 0.1, z, q * rnd(-0.8, 2.6), rnd(1.8, 5), rnd(0.5, 4), rnd(0.45, 0.9), 0.04 + 0.06 * rnd() ** 2, 12); else if (r < 0.8) w.one(FAN, x, yc, z, q * rnd(-0.6, 1.6), rnd(1, 1.7), rnd(0.3, 1.5), rnd(0.35, 0.55), rnd(0.38, 0.62)); else if (r < 0.94) w.one(PUFF, x, yc + 0.15, z, q * rnd(0, 1.5), rnd(0.4, 1.3), rnd(0, 2), rnd(0.5, 0.8), rnd(0.3, 0.5)); else w.one(RING, x, yc + 0.09, z, 0, 0, v.speed * 0.3, 0.9, rnd(0.9, 1.4)); } }
    // stars round his eyes
    if (c.act === 'dizzy' || c.act === 'nose' || c.act === 'beaten') { this.stars += dt * 16; while (this.stars > 1) { this.stars--; const g = a.t * 4 + rnd(6.283); s.one(a.crab.head.x + Math.cos(g) * 1.3, a.crab.head.y + 0.1, a.crab.head.z + Math.sin(g) * 0.7, -Math.sin(g) * 2.4, 0.2, Math.cos(g) * 1.2, 0.6, rnd() < 0.3 ? HUE.cream : HUE.gold, rnd(0.09, 0.16), 0, 3, 0); } }
    // waves lose drops from the crest
    for (const o of v.things) if (o.what === 'wave' && o.state === 'come') for (let n = dt * 80; n > rnd(); n--) { const x = rnd(-4, 4), y = a.way.y(o.z), r = rnd(); if (r < 0.66) w.one(DROP, x, y + rnd(1.0, 1.2), o.z + 0.3, rnd(-0.8, 0.8), rnd(0.8, 3), rnd(2, 6), rnd(0.35, 0.65), rnd(0.03, 0.07), 10, rnd() < 0.3 ? 1 : 0); else w.one(PUFF, x, y + rnd(0.1, 0.3), o.z + 1, rnd(-0.6, 0.6), rnd(0.3, 0.9), rnd(3, 7), 0.5, rnd(0.2, 0.38)); } else if (o.what === 'log' && o.state === 'warn' && o.k > 0.18) { // crumbs and water run off it while it is lifted
      for (let n = dt * 70; n > rnd(); n--) { const x = o.side * rnd(5, 9), y = a.way.y(o.z) + rnd(1.6, 3), z = o.z + 0.9; if (rnd() < 0.4) s.one(x, y, z, rnd(-0.6, 0.6), rnd(-0.5, 1), rnd(0, 1), rnd(0.5, 0.9), STONE, rnd(0.05, 0.12), 0.03, 2, 11); else w.one(DROP, x, y, z, rnd(-0.6, 0.6), rnd(-0.5, 1), rnd(0, 1), rnd(0.5, 0.9), rnd(0.035, 0.08), 11); }
    } else if (o.what === 'log' && o.state === 'come' && o.k > 0.46 + LAND * 0.96) {
      const y = a.way.y(o.z), at = (q: number) => o.x + o.side * q, d = -o.side; // q: from its edge at the free side (-3.1) to the bank (2.4)
      if (this.landed !== o.id) { this.landed = o.id; a.shake(0.55); for (const q of [-2.6, -0.4, 1.8]) this.spray(a, at(q), y, o.z + 1.2, 1.7, 1.35, q < -2 ? d * 2.4 : 0, 1.2); s.flakes(P.set(at(-2), y + 1, o.z + 1), 12, 3.5, STONE, 0.12, 0.9, 11); }
for (let n = dt * 80; n > rnd(); n--) { const q = -3.1 + 5.5 * rnd() ** 1.7, edge = q < -2 ? 1 : 0, r = rnd(), x = at(q), z = o.z + 1.3, vx = rnd(-0.8, 0.8) + d * edge * rnd(1, 4); if (r < 0.66) w.one(DROP, x, y + rnd(0.1, 0.4), z, vx, rnd(1.6, 4.2), rnd(1, 4), rnd(0.4, 0.7), 0.035 + 0.05 * rnd() ** 2, 12); else if (r < 0.86) w.one(FAN, x, y, z, vx * 0.6, rnd(0.9, 1.6), rnd(0.5, 2), rnd(0.3, 0.5), rnd(0.35, 0.6)); else w.one(PUFF, x, y + 0.2, z, vx * 0.5, rnd(0.6, 1.5), 2, 0.55, rnd(0.28, 0.45)); }
    }
    w.flush();
  }
}
