/**
 * Where the world stands while the great dragon is not on his tower. The eye and the plate never move (plate.ts), so the angle of the sword stays true in every stance: when the camera seems to pan, to step back or to look up, it is the world that goes the other way.
 *   coil air top sun   how much each stance holds now, together 1          rise   0 as always .. 1 the camera looks up at the black sun, the tip of the roof at the lower edge
 *   x y z              how far the tower is moved in the frame (city, clouds and sky follow with a share of it)          step   0..3 rings of the eclipse that are broken, softly
 */
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import type { Stance } from '../pose.ts';
import type { EclipseView } from '../types.ts';

/** Floor of the roof over the middle of the tower group, in the frame. */ export const ROOF = 4.65;
const KINDS = ['coil', 'air', 'top', 'sun'] as const;
export class Staging {
  coil = 1; air = 0; top = 0; sun = 0; rise = 0; x = 0; y = 0; z = 0; step = 0; /** the same on the plate for what is far away */ farX = 0; farY = 0; private fresh = true; private won = 0; private pan = 0;
  /** 1 = nothing of the coil is left */ get free() { return 1 - this.coil; }
  reset() { this.fresh = true; this.won = this.step = 0; }
  update(v: EclipseView, dt: number) {
    const d = v.dragon, now: Stance = d.stance ?? 'coil', was: Stance = d.was ?? now, b = now === was ? 1 : ease(clamp(d.blend ?? 1)), q = this.fresh, D = (a: number, to: number, r: number) => (q ? to : damp(a, to, r, dt)); this.fresh = false;
    for (const k of KINDS) this[k] = (k === now ? b : 0) + (k === was && was !== now ? 1 - b : 0);
    const px = d.px ?? 0, py = d.py ?? 0, size = d.size ?? 1; this.rise = D(this.rise, this.sun, 3.5);
    if (v.clash && v.act === 3) this.won = Math.max(this.won, v.clash.step ?? 0); if (v.scene?.what === 'sunrise' || v.state === 'won' || v.dragon.mood === 'friend' && v.act === 3) this.won = 3; this.step = D(this.step, this.won, 5);
    // in the air the tower keeps to the other side, slowly; on the roof it is right under his feet; before the sun it sinks away
    this.pan = D(this.pan, clamp(-px * 1.4, -11, 11), 0.9); const w = Math.max(this.air, 0), up = this.rise; /* the floor of the roof lies 4.65 over the group in the frame (tower.ts ROOF); his soles hang half a unit under the middle of his feet */ this.x = this.pan * w + px * this.top; this.y = lerp(-1.5 * w + (py - 3.1 * size - 0.5 - ROOF) * this.top, -16.3, up); this.z = -16 * w + 1.2 * this.top + 1.5 * this.sun;
    this.farX = this.pan * w * 0.3; this.farY = lerp(-0.4 * w + this.y * 0.12 * this.top, -6.4, up);
  }
}
