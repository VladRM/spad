/** Straight behind the hero, always. Fine with a jump and a slide; the epic leap has its own (show/eye.ts), laid over this one. */
import { PerspectiveCamera } from 'three';
import { damp } from '../comun/load.ts';
import { LeapEye, type Shot } from './show/eye.ts';
import { isLeap } from './leap.ts';
import type { WalkEvent, WalkView } from './walk.ts';

const RUN: Shot = [5.7, 2.75, 1.25, 7, 54, 3.2], END: Shot = [5.4, 1.7, 1.9, 8, 54, 1.4];
export class WalkCamera {
  readonly camera = new PerspectiveCamera(54, 16 / 9, 0.1, 420); readonly leap = new LeapEye(); private readonly now = [...RUN]; private y = 0; private z = NaN; private t = 0; private shook = 0; private dip = 0; private punch = 0; private side = 0; private sideTo = 0;
  aside(on: boolean) { this.sideTo = on ? 1 : 0; }
  snap() { this.leap.reset(); this.z = NaN; this.y = this.shook = this.dip = this.punch = 0; for (let i = 0; i < 6; i++) this.now[i] = RUN[i]; }
  onEvent(e: WalkEvent) { if (isLeap(e)) this.leap.onEvent(e); else if (e.type === 'land') { this.shook = 0.22; this.dip = -0.13; } else if (e.type === 'stumble') { this.shook = 0.8; this.dip = -0.2; } else if (e.type === 'evade' && e.what === 'beam') this.punch = 0.25; }
  update(v: WalkView, dt: number) {
    const h = v.hero, n = this.now, s = v.state === 'won' ? END : RUN, k = 1 - Math.exp(-dt * s[5]); this.t += dt; for (let i = 0; i < 5; i++) n[i] += (s[i] - n[i]) * k;
    // an ordinary jump lifts it a little, a slide takes it down with him
    this.y = damp(this.y, h.act === 'duck' ? -0.62 : Math.max(0, Math.min(2, h.y)) * 0.42, h.act === 'duck' ? 9 : 8, dt); if (Number.isNaN(this.z) || Math.abs(h.z - this.z) > 12) this.z = h.z; this.z = damp(this.z, h.z, 14, dt); this.shook *= Math.exp(-dt * 6.5); this.dip = damp(this.dip, 0, 7, dt); this.punch *= Math.exp(-dt * 5); this.side = damp(this.side, this.sideTo, 4, dt);
    const c = this.camera, a = this.t, sh = this.shook * 0.1; c.position.set(sh * Math.sin(a * 61) + 0.05 * -h.lean, n[1] + this.y + this.dip + sh * Math.sin(a * 53 + 1), this.z - n[0] + 0.45); c.lookAt(sh * 0.5 * Math.sin(a * 47) + this.side * 1.9, n[2] + this.y + this.dip * 0.5, this.z + n[3]);
    const fov = n[4] + 3 * this.punch + (c.aspect < 1.5 ? (1.5 - c.aspect) * 24 : 0); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); } this.leap.update(v.leap, h.z, dt); this.leap.mix(c); c.updateMatrixWorld();
  }
  resize(w: number, h: number) { this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix(); }
}
