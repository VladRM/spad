/**
 * The eye of the climb: behind him and a little below, looking up the wall, so that the fall towers over him and the way he will draw is always in the picture. It rises with him, softly when he floats, at once when he runs; when the crab is near it sinks and opens so that both are seen.
 * The last part: from behind the terrace, him below, the crab before him, the great wheel above.
 */
import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import type { CascadeEvent, CascadeView } from '../types.ts';
import { SCENE } from '../tuning.ts';
import { TERRACE } from './part.ts';

const FOV = 50;
export class CascadeCamera {
  readonly camera = new PerspectiveCamera(FOV, 16 / 9, 0.1, 420); private x = 0; private y = 0; private low = 0; private top = 0; private jolt = 0; private first = true; private t = 0; private wide = 16 / 9; private asideOn = false; private asideK = 0; private w = 1; private h = 1; private fov = FOV; private push = 0; private focus = 0; private high = 0; private shut = 0;
  snap() { this.first = true; this.jolt = this.push = 0; }
  shake(k: number) { this.jolt = Math.min(1, Math.max(this.jolt, k)); }
  aside(on: boolean) { this.asideOn = on; }
  resize(w: number, h: number) { this.w = w; this.h = h; this.wide = w / h; this.camera.aspect = this.wide; this.offset(); this.camera.updateProjectionMatrix(); }
  private offset() { const k = this.asideK; if (k > 0.001) this.camera.setViewOffset(this.w, this.h, Math.round(-this.w * 0.17 * k), 0, this.w, this.h); else if (this.camera.view?.enabled) this.camera.clearViewOffset(); }
  update(v: CascadeView, events: readonly CascadeEvent[], dt: number) {
    for (const e of events) { if (e.type === 'hurt') this.shake(0.9); else if (e.type === 'bump' || e.type === 'thud') this.shake(e.type === 'bump' ? 0.6 : 0.3); else if (e.type === 'clang') this.shake(e.plate ? 0.85 : 0.45); else if (e.type === 'splash') this.shake(e.great ? 1 : 0.5); else if (e.type === 'snap') this.shake(0.5); else if (e.type === 'wheel') this.push = 0.6; }
    const C = this.camera, h = v.hero, q = this.first, D = (a: number, b: number, r: number) => q ? b : damp(a, b, r, dt); this.t += dt; const run = h.act === 'run' || h.act === 'link' || h.act === 'jet';
    const d = v.crab.act === 'hidden' ? 9 : h.y - v.crab.y, near = v.part < 2 ? ease(1 - (d - 2.2) / 3.6) : 0; this.low = D(this.low, near, 3); this.x = D(this.x, h.x * 0.5, 3.5); this.y = D(this.y, h.y + (run ? 0.35 : 0) + (h.act === 'tossed' ? 1.5 : 0), h.act === 'tossed' ? 5 : 6.5);
    const last = v.part === 2 ? 1 : v.what === 'over' ? ease((v.scene - 0.15) / 0.85) : 0; this.top = v.part === 2 && !q && this.top > 0.9 ? 1 : last; this.push = damp(this.push, 0, 4, dt);
    // climb
    const lo = this.low; P.set(this.x * 0.9, this.y + lerp(0.1, 0.9, lo), lerp(8.6, 9.7, lo)); L.set(this.x, this.y + lerp(2.35, 0.75, lo), -1);
    if (this.top > 0) {
      // the great wheel above and he himself below are always in the picture, the crab as large as that allows; it steps back a little when he gets near the wheel
      const c = v.crab, y = v.lip; let shut = 0; const up = this.high = D(this.high, c.act === 'hidden' ? 0.3 : c.act === 'wheel' ? 1 : ease((c.y - y - 4.5) / 4.5), 2.2); this.focus = D(this.focus, c.act === 'slide' || c.act === 'air' ? c.x * 0.14 : 0, 3); A.set(this.focus * 0.4, y + 1.6, TERRACE.z + 7.2 + 1.3 * up); B.set(this.focus * 0.8, y + 3.1 + 0.25 * up, -1);
      // the end: wide while the light runs down; then to the two of them; then up and away over the golden fall
      if (v.what === 'end') { const s = v.scene * SCENE.end, out = ease(s / 0.8), two = ease((s - 2.7) / 1.1), away = ease((s - 5.2) / 2.2); A.lerp(E.set(0.8, y + 1.7, TERRACE.z + 8.9), out).lerp(E.set(2.3, y + 1.0, TERRACE.z + 7), two).lerp(E.set(1.4, y + 2.6, TERRACE.z + 10.4), away); B.lerp(E.set(0, y + 3.4, -1), out).lerp(E.set(0.5, y + 1.7, -1), two).lerp(E.set(0, y + 3.7, -1), away); shut = 6 * two * (1 - away); }
      P.lerp(A, this.top); L.lerp(B, this.top); this.shut = shut;
    }
    C.position.copy(P); C.up.set(0, 1, 0); C.lookAt(L); this.jolt = Math.max(0, this.jolt - dt * 2.6); const j = this.jolt ** 2 * 0.2; if (j > 0) { C.position.x += j * Math.sin(this.t * 71); C.position.y += j * Math.sin(this.t * 83 + 1); C.rotateZ(j * 0.07 * Math.sin(this.t * 59)); }
    this.fov = D(this.fov, FOV + 5 * h.flow * (1 - this.top) + (12 - this.shut) * this.top - 2.5 * this.push, 4); const f0 = this.wide < 1.5 ? Math.min(84, 2 * Math.atan(Math.tan(this.fov * Math.PI / 360) * 1.5 / this.wide) * 180 / Math.PI) : this.fov;
    this.asideK = damp(this.asideK, this.asideOn ? 1 : 0, 6, Math.max(dt, 1 / 120)); C.fov = clamp(f0, 20, 84); this.offset(); C.updateProjectionMatrix(); this.first = false; C.updateMatrixWorld();
  }
}
const P = new Vector3(), L = new Vector3(), A = new Vector3(), B = new Vector3(), E = new Vector3();
