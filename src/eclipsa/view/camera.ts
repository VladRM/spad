/** The eye of the eclipse. It stands still in the frame (art/plate.ts) and only breathes: a shove, a slow drift, a step back for a great blow. The plate stays the plate: x / 16, y / 9 on the screen. */
import { PerspectiveCamera } from 'three';
import { clamp, damp } from '../../comun/fx/glsl.ts';
import { EYE, EYE_Z, FOV, HALF_H } from '../art/plate.ts';
import type { EclipseEvent, EclipseView } from '../types.ts';

export class EclipseCamera {
  readonly camera = new PerspectiveCamera(FOV, 16 / 9, 0.5, 700); /** the shove can be turned off */ still = false; private jolt = 0; private tilt = 0; private tiltV = 0; private push = 0; private t = 0; private w = 16; private h = 9; private asideOn = false; private asideK = 0; private zoom = 0; private dirty = true;
  snap() { this.jolt = this.zoom = this.tilt = this.tiltV = this.push = 0; }
  shake(k: number) { this.jolt = Math.min(1, Math.max(this.jolt, k)); }
  aside(on: boolean) { this.asideOn = on; }
  resize(w: number, h: number) { this.w = w; this.h = h; this.dirty = true; }
  update(_v: EclipseView, events: readonly EclipseEvent[], dt: number) {
    const C = this.camera; for (const e of events) if (e.type === 'hurt') this.shake(0.8); else if (e.type === 'push') this.shake(0.35); else if (e.type === 'clash') this.shake(0.5); else if (e.type === 'clashWon' || e.type === 'clashLost') this.shake(1); else if (e.type === 'eyes') this.shake(0.4); else if (e.type === 'step') { this.shake(0.7 + 0.1 * e.step); this.push = 1; } else if (e.type === 'leap') this.shake(0.6); else if (e.type === 'pass') { this.shake(0.55); this.tiltV += e.side === 'left' ? 0.75 : -0.75; }
    this.t += dt; this.jolt = Math.max(0, this.jolt - dt * 2.4); this.push = damp(this.push, 0, 4, dt); this.tiltV += (-this.tilt * 60 - this.tiltV * 7) * Math.min(dt, 0.03); this.tilt += this.tiltV * Math.min(dt, 0.03); if (Math.abs(this.tilt) + Math.abs(this.tiltV) < 1e-4) this.tilt = this.tiltV = 0; const roll = this.still ? 0 : this.tilt, back = this.still || this.push < 0.01 ? 0 : this.push * 0.5; const j = this.still ? 0 : this.jolt ** 2 * 0.22, t = this.t; C.position.set(j * Math.sin(t * 71), EYE + j * Math.sin(t * 83 + 1), EYE_Z + j * 1.5 + back); C.rotation.set(0, 0, j * 0.03 * Math.sin(t * 59) + roll);
    const k = damp(this.asideK, this.asideOn ? 1 : 0, 6, Math.max(dt, 1 / 120)); if (Math.abs(k - this.asideK) > 1e-4) { this.asideK = k; this.dirty = true; }
    if (this.dirty) { this.dirty = false; const wide = this.w / this.h, more = Math.max(1, 1.5 / wide); C.aspect = wide; C.fov = 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * more) * 180 / Math.PI; C.setViewOffset(this.w, this.h, -this.w * 0.17 * clamp(this.asideK), EYE / (2 * HALF_H * more) * this.h, this.w, this.h); }
    C.updateMatrixWorld();
  }
}
