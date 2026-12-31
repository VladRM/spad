/**
 * The eye: always straight behind him, low over the water, so that the canal runs to a point and the crab towers over him. It leans into the bends, falls a moment later than he does over a step, opens with the speed.
 * When the crab lies before him it rises a little, so that his face is seen over the hero's head. In the basin it stands still and lower; at the end it goes round them only as far as his shoulder.
 */
import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import { FEEL, SPEED } from '../tuning.ts';
import type { SlideEvent, SlideView } from '../types.ts';
import type { Way } from './way.ts';

const FOV = 56;
export class SlideCamera {
  readonly camera = new PerspectiveCamera(FOV, 16 / 9, 0.1, 640); private x = 0; private y = 0; private low = 0; private jolt = 0; private first = true; private t = 0; private wide = 16 / 9; private asideOn = false; private asideK = 0; private w = 1; private h = 1; private fov = FOV; private push = 0; private near = 0; private roll = 0; private pool = 0; private ball = 0; private gift = 0; private open = 0;
  snap() { this.first = true; this.jolt = this.push = 0; }
  shake(k: number) { this.jolt = Math.min(1, Math.max(this.jolt, k)); }
  aside(on: boolean) { this.asideOn = on; }
  resize(w: number, h: number) { this.w = w; this.h = h; this.wide = w / h; this.camera.aspect = this.wide; this.offset(); this.camera.updateProjectionMatrix(); }
  private offset() { const k = this.asideK; if (k > 0.001) this.camera.setViewOffset(this.w, this.h, Math.round(-this.w * 0.17 * k), 0, this.w, this.h); else if (this.camera.view?.enabled) this.camera.clearViewOffset(); }
  update(v: SlideView, events: readonly SlideEvent[], way: Way, dt: number) {
    for (const e of events) { if (e.type === 'hurt') this.shake(0.9); else if (e.type === 'reflect') { this.shake(0.35 + 0.12 * e.nth); this.push = 1; } else if (e.type === 'hit') { this.shake(e.last ? 0.95 : 0.5); this.push = 0.5; } else if (e.type === 'bonk') this.shake(0.6); else if (e.type === 'land' && e.deep) this.shake(0.75); else if (e.type === 'land') this.shake(FEEL.thud); else if (e.type === 'evade' && e.what === 'claw') this.open = 1; else if (e.type === 'splash') this.shake(0.35); else if (e.type === 'go' && e.what === 'wave') this.shake(0.5); else if (e.type === 'stop') this.shake(0.3); }
    const C = this.camera, h = v.hero, c = v.crab, q = this.first, D = (a: number, b: number, r: number) => (q ? b : damp(a, b, r, dt)); this.t += dt; const down = c.act === 'dizzy' || c.act === 'nose' || c.act === 'beaten' || v.scene === 'end'; this.x = D(this.x, h.x, 7); const fly = h.act === 'fly'; this.y = D(this.y, way.y(0) + (fly ? h.y * 0.75 : h.y * FEEL.rise), fly ? 10 : 9);
    this.near = D(this.near, down ? 1 : 0, 4); this.pool = D(this.pool, v.end < Infinity && v.run > v.end - 2 ? 1 : 0, 2.2); this.push = damp(this.push, 0, 5, dt); this.roll = D(this.roll, way.lean * 0.055 - (h.x - this.x) * 0.02, 4); const high = v.things.find((o) => o.what === 'pearl' && o.state === 'warn' && o.nth > 1); this.ball = D(this.ball, high && high.y > 5 ? 1 : 0, 3); this.gift = D(this.gift, v.scene === 'end' && v.sceneT > 3 ? 1 : 0, 2);
    const n = ease(this.near), p = ease(this.pool), g = ease(this.gift), speed = Math.min(1.2, v.speed / SPEED[1]); this.open = damp(this.open, 0, 3.2, dt); this.low = D(this.low, h.act === 'duck' ? 1 : 0, 9);
    P.set(this.x * 0.45 + g * 1.0, this.y + lerp(2.5, 2.95, n) + 0.15 * p - FEEL.sink * this.low - 0.35 * g, lerp(4.5, 4.75, n) + 0.5 * p - 0.28 * this.push - 0.2 * g); L.set(this.x * 0.3 + way.x(-9) * 0.55 * (1 - n) + 0.15 * g, this.y + lerp(1.72, 1.62, n) + 0.05 * p - 0.2 * FEEL.sink * this.low + 1.0 * this.ball + 0.1 * g, -6);
    C.position.copy(P); C.up.set(0, 1, 0); C.lookAt(L); C.rotateZ(-this.roll * (1 - p)); this.jolt = Math.max(0, this.jolt - dt * 2.6); const j = this.jolt ** 2 * 0.2, r = speed * 0.006; if (j > 0 || r > 0) { C.position.x += j * Math.sin(this.t * 71) + r * Math.sin(this.t * 31); C.position.y += j * Math.sin(this.t * 83 + 1) + r * Math.sin(this.t * 43); C.rotateZ(j * 0.07 * Math.sin(this.t * 59)); }
    this.fov = D(this.fov, FOV + 5 * speed + (fly ? 5 : 0) + FEEL.open * this.open - 3 * this.push - 3 * n * (1 - p), 5); const f0 = this.wide < 1.5 ? Math.min(84, 2 * Math.atan(Math.tan(this.fov * Math.PI / 360) * 1.5 / this.wide) * 180 / Math.PI) : this.fov;
    this.asideK = damp(this.asideK, this.asideOn ? 1 : 0, 6, Math.max(dt, 1 / 120)); C.fov = clamp(f0, 20, 84); this.offset(); C.updateProjectionMatrix(); this.first = false; C.updateMatrixWorld();
  }
}
const P = new Vector3(), L = new Vector3();
