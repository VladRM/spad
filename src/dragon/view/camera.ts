/**
 * Behind the hero and well above him: he stands in the lower third, the dragon fills the rest, and whatever comes is seen over his head all the way. It follows a step only in part, comes along when he runs to the dizzy dragon,
 * looks up with the great sun and after a high ball, and steps up and to the side while a lump of coal rolls at him, so that it is seen beside his head.
 * While the tail is drawn back and swept it glides down to his chest and looks up: a bar at head height is then seen above the horizon, over his head, and never as something on the floor. For the broad breath of fire it goes a little down, so that the jet is seen coming at him from the mouth. Small pushes and shakes for weight; no roll, no turning.
 */
import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, ease, lerp, RAD } from '../../comun/fx/glsl.ts';
import type { SunEvent, SunGameView } from '../types.ts';

const FOV = 45, EYE = { y: 3.7, z: 6.2 }, AIM = { y: 1.72, z: -6 };
export class SunCamera {
  readonly camera = new PerspectiveCamera(FOV, 16 / 9, 0.1, 400); private readonly aim = new Vector3(); private fresh = true; private w = 16; private h = 9; private x = 0; private z = 0; private y = 0; private kick = 0; private kickV = 0; private shake = 0; private t = 0; private up = 0; private back = 0; private low = 0; private rock = 0; private high = 0; private duck = 0; /** 1 = right-handed: the camera steps away from the sword */ hand: 1 | -1 = 1; private asideOn = 0; private asideNow = 0; private views = -1;
  resize(w: number, h: number) { this.w = w; this.h = h; this.camera.aspect = w / Math.max(1, h); this.views = -1; this.camera.updateProjectionMatrix(); }
  aside(on: boolean) { this.asideOn = on ? 1 : 0; }
  snap() { this.fresh = true; this.kick = this.kickV = this.shake = this.up = this.back = this.low = this.rock = this.high = this.duck = 0; }
  hit(push: number, shake: number) { this.kickV += push; this.shake = Math.min(1, this.shake + shake); }
  private feel(e: SunEvent) {
    switch (e.type) {
      case 'return': this.hit(e.perfect ? 6 : 3.4, (e.perfect ? 0.3 : 0.16) + (e.last ? 0.2 : 0)); break;
      case 'struck': this.hit(6, 0.6); break;
      case 'hit': this.hit(1.5 + 2.5 * e.power, 0.14 + 0.2 * e.power); break;
      case 'bat': this.hit(-0.8, 0.05); break;
      case 'touch': if (e.kind === 'coal') this.hit(-0.8, 0.3); else if (e.kind === 'tail') this.hit(-0.8, 0.15); else if (e.kind === 'fire') this.hit(-2, 0.3); break;
      case 'evade': if (e.perfect) this.hit(1.8, 0); break;
      case 'hurt': this.hit(-6, 0.75); break;
      case 'launch': this.hit(9, 0.7); break;
    }
  }
  update(v: SunGameView, events: readonly SunEvent[], dt: number) {
    for (const e of events) this.feel(e); this.t += dt; const h = v.hero, c = this.camera, f = this.fresh, go = (a: number, b: number, r: number) => f ? b : damp(a, b, r, dt);
    this.x = go(this.x, h.x * 0.55, 6); this.z = go(this.z, h.z < -0.6 ? h.z * 0.8 : 0, 5); this.y = go(this.y, h.y, 10); this.low = go(this.low, v.open !== null ? 1 : 0, 4);
    let rock = 0, high = 0, duck = 0; for (const d of v.dangers) if (d.kind === 'coal' && d.state !== 'over') rock = 1; else if (d.kind === 'tail' && (d.state !== 'over' || d.since < 0.15)) duck = 1; else if (d.kind === 'fire' && d.state !== 'over') duck = Math.max(duck, 0.3); if (duck) rock = 0; this.duck = go(this.duck, duck, duck ? 5 : 3); for (const s of v.suns) if (s.lob && s.state === 'in') high = Math.max(high, clamp((s.y - 4.6) / 2)); this.rock = go(this.rock, rock, rock ? 4.5 : 3); this.high = go(this.high, high, 6); const R = ease(this.rock), D = this.duck, side = -2.3 * R * this.hand;
    const won = v.state === 'won', great = v.great !== null || v.dragon.act === 'tired' || won; this.up = go(this.up, great ? 0.35 + 0.65 * (v.great?.lift ?? 1) : 0, great ? 2.2 : 4); this.back = go(this.back, won ? 1 : 0, 1.1);
    const n = Math.max(1, Math.ceil(dt / 0.009)), s = dt / n; for (let i = 0; i < n; i++) { this.kickV += (-this.kick * 210 - this.kickV * 19) * s; this.kick += this.kickV * s; } this.shake = Math.max(0, this.shake - dt * 2.8);
    const q = this.shake * this.shake * 0.09, ax = Math.sin(this.t * 61) * q, ay = Math.sin(this.t * 73 + 1) * q, narrow = clamp((1.6 - c.aspect) / 0.6);
    c.position.set(this.x + side + ax, EYE.y - 2.6 * D + 1.3 * R - 0.45 * this.low - 1.0 * ease(this.up) + this.y * 0.12 + ay, EYE.z + this.z - this.kick * 1.4 + 0.6 * this.up + 1.6 * ease(this.back) + narrow * 2.5); this.aim.set(this.x * 0.72 + side * 0.12 + ax, lerp(AIM.y + 1.2 * D + 0.9 * this.high - 0.25 * R, 3.9, ease(this.up)) + this.y * 0.1 + ay * 0.5, AIM.z + this.z); c.lookAt(this.aim);
    const least = 2 * Math.atan(Math.tan(35 * RAD) / c.aspect) / RAD, fov = Math.max(FOV - this.kick * 3 + this.up * 3 + this.high * 5, least); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
    this.asideNow = go(this.asideNow, this.asideOn, 5); if (this.asideNow < 0.002) this.asideNow = 0; if (this.asideNow !== this.views) { this.views = this.asideNow; if (this.asideNow) c.setViewOffset(this.w, this.h, -this.w * 0.17 * this.asideNow, 0, this.w, this.h); else c.clearViewOffset(); }
    c.updateMatrixWorld(); this.fresh = false;
  }
}
