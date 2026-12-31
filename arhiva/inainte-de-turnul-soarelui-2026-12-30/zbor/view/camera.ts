/**
 * The eye of the flight. It flies the way he has flown, a third of a second later: so it lags softly, and never enters a wall he went round. It sits behind and above him, looks over his head down the way, leans into his curves (never more than LEAN), opens in a dive.
 *   under a roof    it comes down to him, so that no beam slides through the picture; beside a wall it stays on his side
 *   chapter 1       it frames him below and the dragon above        chapter 2  nearer behind him, looking down the fall
 *   scenes          takeoff: it rises over him and falls in behind; netbreak: it looks after the falling sun; caught: near him, then away over the city
 */
import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import type { FlightEvent, FlightView } from '../types.ts';
import { LIFT } from './part.ts';

const FOV = 57, LEAN = 8.5 * Math.PI / 180, TRACE = 64;
export class FlightCamera {
  readonly camera = new PerspectiveCamera(FOV, 16 / 9, 0.1, 420); /** 0..1, set by whoever wants a shove */ private jolt = 0; private readonly trace = Array.from({ length: TRACE }, () => new Vector3(0, 0, -1e9)); private at = 0;
  private x = 0; private y = 0; private back = 8; private up = 2.3; private roll = 0; private fov = FOV; private look = new Vector3(); private first = true; private t = 0; private kick = 0; /** he leaps ahead of the eye, and it comes after */ private lag = 0; /** a wall went by on this side: the eye leans away from it for a moment */ private brush = 0; private cap = 9; private wide = 16 / 9; private asideOn = false; private asideK = 0; private w = 1; private h = 1;
  snap() { this.first = true; this.jolt = this.kick = this.lag = this.brush = 0; }
  shake(k: number) { this.jolt = Math.min(1, Math.max(this.jolt, k)); }
  aside(on: boolean) { this.asideOn = on; }
  resize(w: number, h: number) { this.w = w; this.h = h; this.wide = w / h; this.camera.aspect = this.wide; this.offset(); this.camera.updateProjectionMatrix(); }
  private offset() { const k = this.asideK; if (k > 0.001) this.camera.setViewOffset(this.w, this.h, Math.round(-this.w * 0.17 * k), 0, this.w, this.h); else if (this.camera.view?.enabled) this.camera.clearViewOffset(); }
  /** Where he was when he passed z. */
  private then(z: number, o: Vector3) { let a = this.trace[(this.at + TRACE - 1) % TRACE]; for (let i = 2; i < TRACE; i++) { const b = this.trace[(this.at + TRACE - i) % TRACE]; if (b.z < -1e8 || b.z > a.z) break; if (b.z <= z) { const k = clamp((z - b.z) / Math.max(1e-4, a.z - b.z)); return o.lerpVectors(b, a, k); } a = b; } return o.copy(a); }
  update(v: FlightView, events: readonly FlightEvent[], dt: number) {
    const f = v.flyer, C = this.camera, y = f.y + LIFT, falling = v.chapter === 2, q = this.first; for (const e of events) { if (e.type === 'hurt') this.shake(0.9); else if (e.type === 'bump') this.shake(0.6); else if (e.type === 'chain') this.shake(0.55); else if (e.type === 'struck') this.shake(0.35); else if (e.type === 'dive' && e.on) { this.kick = falling ? 2.2 : 1; if (falling) this.lag = 1; } else if (e.type === 'near') { let s = 1; for (const b of v.blocks) if (b.id === e.id) s = Math.sign(b.kind === 'arch' ? f.x - b.x : b.x - f.x) || 1; this.brush = s; this.kick = 1.6; this.shake(0.42); } else if (e.type === 'flap') this.kick = Math.min(this.kick, -0.6); else if (e.type === 'scene' && e.what === 'netbreak') this.shake(1); }
    this.t += dt; const D = (a: number, b: number, r: number) => q ? b : damp(a, b, r, dt), t = this.t, scene = v.scene;
    if (q) for (const p of this.trace) p.set(f.x, y, -1e9); const last = this.trace[(this.at + TRACE - 1) % TRACE]; if (last.z < -1e8 || f.z - last.z > 0.25) { this.trace[this.at].set(f.x, y, f.z); this.at = (this.at + 1) % TRACE; }
    const fast = falling ? Math.max(f.rush ?? 0, f.dive * 0.4) : f.dive, takeoff = v.chapter === 0 && scene > 0 && scene < 1 ? 1 - ease(scene) : 0, caught = v.sun.state === 'caught' ? scene || 1 : 0, netbreak = v.chapter === 1 && scene > 0 ? scene : 0;
    let back = falling ? 7.2 - 0.9 * fast : 7.7 - 0.7 * fast, up = falling ? 2.0 : 2.35 + 0.25 * fast; if (takeoff) { back += 3.4 * takeoff; up += 3.6 * takeoff; } if (caught) { back = lerp(6.2, 11, ease((caught - 0.35) / 0.6)); up = lerp(1.3, 3.0, ease((caught - 0.3) / 0.6)); }
    this.lag = damp(this.lag, 0, 3.2, dt); this.brush = damp(this.brush, 0, 5, dt); back += 1.5 * this.lag;
    this.back = D(this.back, back, falling ? 7 : 4); const z = f.z - this.back, was = this.then(z, P);
    // roofs above the eye press it down, floors lift it
    let cap = 40, side = 0; for (const b of v.blocks) { if (b.broken !== undefined || b.kind === 'falling' && b.tip < 0.6) continue; const d = Math.abs(b.z - z) - b.hz; if (d > 6) continue; const k = 1 - ease((d - 1.2) / 4.8), by = b.y + LIFT, hy = b.hy, over = Math.abs(was.x - b.x) < b.hx + 1.2; if (b.kind === 'arch') { cap = Math.min(cap, lerp(40, by + hy - 0.7, k)); continue; } if (over && by > was.y) cap = Math.min(cap, lerp(Math.max(was.y + up, by - hy - 0.5), by - hy - 0.55, k)); else if (!over && Math.abs(was.y + 1 - by) < hy + 1.6) { const e = b.hx + 0.9 - Math.abs(was.x - b.x); if (e > 0) side += Math.sign(was.x - b.x) * e * k; } }
    const m = v.beam; if (m?.live && Math.abs(Math.cos(m.degrees * Math.PI / 180)) > 0.8 && m.y > f.y) cap = Math.min(cap, m.y + LIFT - m.half - 0.1);
    this.cap = D(this.cap, Math.min(40, cap - was.y), 11); this.up = D(this.up, up, 4); this.x = D(this.x, lerp(was.x, f.x, 0.25) * 0.94 + side, 13); this.y = D(this.y, lerp(was.y, y, 0.8), 13);
    C.position.set(this.x, Math.min(this.y + this.up, Math.max(was.y + 0.35, was.y + this.cap)), z);
    // he looks over his head down the way; in the chase up to the dragon
    const far = falling ? 26 : 24, lx = lerp(this.x, f.x, 0.62) + clamp(-f.vx * 0.05, -0.8, 0.8), high = v.chapter === 1 ? 1.5 : falling ? 0.75 : 1.1; L.set(lx, this.y + high - takeoff * 2.5 + (netbreak ? -1.2 * ease(netbreak * 2) : 0), f.z + far); if (caught) L.set(f.x, y + lerp(1.3, 0.8, caught), f.z + 6); this.look.x = D(this.look.x, L.x, 8); this.look.y = D(this.look.y, L.y, 9); this.look.z = L.z;
    this.roll = D(this.roll, clamp(f.bank, -1, 1) * LEAN, 5); C.up.set(0, 1, 0); C.lookAt(this.look); C.rotateZ(-this.roll - this.brush * 0.05); C.position.x -= this.brush * 0.28;
    this.jolt = Math.max(0, this.jolt - dt * 2.6); const j = this.jolt ** 2 * 0.17; if (j > 0) { C.position.x += j * Math.sin(t * 71); C.position.y += j * Math.sin(t * 83 + 1); C.rotateZ(j * 0.09 * Math.sin(t * 59)); }
    this.kick = damp(this.kick, 0, 5, dt); this.fov = D(this.fov, FOV + (falling ? 14 : 11) * fast + (falling ? 3 : 0) + 4 * this.kick, 5); const f0 = this.wide < 1.5 ? Math.min(80, 2 * Math.atan(Math.tan(this.fov * Math.PI / 360) * 1.5 / this.wide) * 180 / Math.PI) : this.fov;
    const k = damp(this.asideK, this.asideOn ? 1 : 0, 6, Math.max(dt, 1 / 120)); if (Math.abs(k - this.asideK) > 1e-4 || Math.abs(C.fov - f0) > 0.01) { this.asideK = k; C.fov = f0; this.offset(); C.updateProjectionMatrix(); } this.first = false; C.updateMatrixWorld();
  }
}
const P = new Vector3(), L = new Vector3();
