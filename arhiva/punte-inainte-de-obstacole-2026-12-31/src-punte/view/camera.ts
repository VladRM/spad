/** The eye of the road: straight behind him, always. It leans into the way down, trembles when stones fall, and gives way to the eye of the leap (src/salt/show/eye.ts); the last picture is the first one of the fight (src/carabus/view/camera.ts, `land`). */
import { PerspectiveCamera } from 'three';
import { damp } from '../../comun/load.ts';
import { isLeap } from '../../salt/leap.ts';
import { LeapEye } from '../../salt/show/eye.ts';
import type { BridgeEvent, BridgeView } from '../types.ts';

/** distance, height, height of what it looks at, how far ahead that is, lens */
type Shot = readonly [number, number, number, number, number];
const RUN: Shot = [5.7, 2.75, 1.25, 7, 54], DOWN: Shot = [5.9, 3.05, 0.75, 8, 59], END: Shot = [5.6, 2.3, 2.35, 6, 50];
export class BridgeCamera {
  readonly camera = new PerspectiveCamera(54, 16 / 9, 0.1, 480); readonly leap = new LeapEye(); private readonly now = [...RUN]; private x = 0; private z = NaN; private t = 0; private shook = 0; private punch = 0; private rise = 0; private side = 0; private sideTo = 0; private bump = 0;
  snap() { this.z = NaN; this.shook = this.punch = this.rise = this.bump = 0; this.leap.reset(); } aside(on: boolean) { this.sideTo = on ? 1 : 0; }
  onEvent(e: BridgeEvent, v: BridgeView) {
    if (isLeap(e)) this.leap.onEvent(e); const shake = (k: number) => { this.shook = Math.max(this.shook, k); };
    switch (e.type) { case 'cut': this.punch = e.kind === 'thief' ? 1.3 : e.nth === e.of ? 1 : 0.7; shake(0.35); break; case 'reflect': this.punch = 1.2; shake(0.6); break; case 'stop': shake(0.5); break; case 'hurt': shake(1.2); this.bump = 0.3; break; case 'stumble': shake(0.7); break; case 'break': shake(v.part === 2 ? 0.7 : 1.3); break; case 'land': shake(0.18); break; }
  }
  update(v: BridgeView, dt: number, splash: boolean) {
    const h = v.hero, won = v.state === 'won' && v.part === 2, s = won ? END : RUN, k = Number.isNaN(this.z) ? 1 : 1 - Math.exp(-dt * 2.6), g = v.part === 0 && v.gaps[0]!.since >= 0 && !v.leap.flying && h.z < v.gaps[0]!.edge; this.t += dt; if (splash) this.shook = Math.max(this.shook, 1);
    for (let i = 0; i < 5; i++) this.now[i]! += (s[i]! + (won ? 0 : (DOWN[i]! - RUN[i]!) * v.slope) - this.now[i]!) * k; if (g) this.shook = Math.max(this.shook, 0.3); this.z = Number.isNaN(this.z) || Math.abs(this.z - h.z) > 12 ? h.z : damp(this.z, h.z, 14, dt);
    this.x = damp(this.x, h.x * 0.42, 6, dt); this.rise = damp(this.rise, h.act === 'duck' ? 0.22 : v.leap.holds ? 0 : h.y * 0.32, 9, dt); this.side = damp(this.side, this.sideTo, 4, dt); this.shook *= Math.exp(-dt * 7); this.punch *= Math.exp(-dt * 9); this.bump *= Math.exp(-dt * 6);
    const c = this.camera, n = this.now, sh = this.shook * 0.09, a = this.t, step = v.leap.holds || h.speed < 3 ? 0 : 0.018 * Math.abs(Math.sin(v.time * 9)); c.position.set(this.x + sh * Math.sin(a * 61), n[1]! + this.rise + step + sh * Math.sin(a * 53 + 1), this.z - n[0]! - this.bump + 0.16 * this.punch); c.lookAt(this.x * 0.75 + this.side * 1.9, n[2]! + this.rise * 0.6, this.z + n[3]!);
    const fov = n[4]! - 1.1 * this.punch + (c.aspect < 1.5 ? (1.5 - c.aspect) * 26 : 0); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); this.leap.update(v.leap, h.z, dt); this.leap.mix(c);
  }
  resize(w: number, h: number) { this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix(); }
}
