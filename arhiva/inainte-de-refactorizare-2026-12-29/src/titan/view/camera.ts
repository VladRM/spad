/**
 * The camera of Spinarea: behind the hero, the head of the giant and the masts in the upper half, he in the lower third. It stands in the world, not on the plate: of the tilt it takes only PLATE.camera, slowly.
 * It sways heavily with the stride, is kicked by steps, catches, throws and cuts, and flies back and up once per part, when the giant throws him on to the next plate.
 * Nothing ever cuts or whips: the direction turns at most LIMIT.turn, everything else glides (Shot).
 *   const c = new TitanCamera(); c.resize(aspect); c.snap(); each picture: c.update(view, events, realSeconds, plate); renderer.render(scene, c.camera)
 */
import { PerspectiveCamera, Vector3, type Object3D } from 'three';
import { clamp, damp, ease, RAD, TAU } from '../../act/view/fx/glsl.ts';
import { CAM, PLATE } from '../frame.ts';
import { SHOW } from '../art/show.ts';
import type { TitanEvent, TitanView } from '../types.ts';

/** Distance and height over the plate, beside the hero, pitch and yaw in degrees (up, right > 0), lens, share of the hero's x it follows, how much it sways. */
export interface Shot { back: number; up: number; side: number; pitch: number; yaw: number; fov: number; x: number; sway: number }
export const LIMIT = { /** rad/s, without the short shaking */ turn: 0.85, /** rad */ roll: 0.09 } as const;
const KEYS = ['back', 'up', 'side', 'pitch', 'yaw', 'fov', 'x', 'sway'] as const;
/** CAM, a little lower and turned down, so that a circle around his feet is seen whole. */
const calm = (): Shot => ({ back: CAM.back + 0.3, up: CAM.up - 0.3, side: 0, pitch: -3.8, yaw: 0, fov: CAM.fov, x: CAM.x, sway: 1 });
const BASE = calm();

/** What the moment asks for. Returns how quickly to go there (1/s). `t`: seconds in the present state of the game. */
export function shotFor(v: TitanView, t: number, s: Shot): number {
  const h = v.hero, held = v.storm.held; let rate = 3.6; Object.assign(s, BASE);
  if (v.part === 2) { s.back += 0.5; s.pitch += 0.9; s.up += 0.1; }          // the great mast needs room above
  for (const x of v.threats) {
    if (x.stage === 'after') continue; const k = x.stage === 'warn' ? ease(x.k * 1.6) : 1;
    if (x.kind === 'fall') { s.back -= 0.9 * k; s.up -= 1.65 * k; s.pitch += 9 * k; s.fov += 4 * k; s.sway *= 1 - 0.8 * k; }          // low and near: the mast comes down over both
    else if (x.kind === 'wave') { s.up += 0.35 * k; s.back += 0.4 * k; } else if (x.kind === 'tail') { s.up -= 0.35 * k; s.back += 0.3 * k; s.pitch += 0.8 * k; }
    else if (x.kind === 'zap') { s.back += 0.35 * k; s.up += 0.2 * k; } else if (x.kind === 'crate') { s.back += 0.6 * k; s.up += 0.2 * k; s.x -= 0.12 * k; }
  }
  if (SHOW.age < (SHOW.great ? 2.5 : 1.7) && v.lurch === null) { s.back -= 0.9; s.up -= 1.65; s.pitch += 8; s.fov += 5; s.sway = 0.2; if (h.act !== 'slash') rate = 2.6; }          // two halves of a mast fly past: it stays low and looks
  const low = -Math.sin(v.tilt) * h.x; s.up += 0.55 * low; s.pitch += (low < 0 ? 3 : 1) * low;          // the plate carries him down or up at its sides
  if (h.act === 'duck') { s.up -= 0.7; s.pitch += 1; s.back -= 0.2; rate = 8; }
  else if (h.act === 'jump' || h.y > 0.05 && v.lurch === null) { s.up += 0.25 + 0.3 * h.y; s.back += 0.35; rate = 7; }
  else if (h.act === 'raise') { const k = 0.35 + 0.65 * clamp((held + v.storm.next) / 3); s.back -= 1.2 * k; s.up -= 1.9 * k; s.pitch += 15 * k; s.sway *= 1 - 0.6 * k; s.fov += 7 * k; rate = 4; }
  else if (h.act === 'throw') { s.back -= 0.3; s.up -= 0.9; s.pitch += 4.5; s.fov += 3; rate = 5; }
  else if (h.act === 'slash') { s.back -= 0.35; s.up -= 0.25; s.fov -= 1.5; rate = 8; }
  else if (h.act === 'over') { s.x = 0.86; s.back += 1.2; s.up += 0.2; s.pitch -= 5.5; rate = 5; }
  else if (h.act === 'down') { s.back -= 1; s.up -= 0.8; s.pitch += 1; rate = 1.5; }
  if (v.state === 'intro') { const k = ease(t / 3); far(s, 1 - k, 0.8); rate = 9; }
  if (v.lurch !== null) { const l = clamp(v.lurch); far(s, ease(l / 0.42) * (1 - ease((l - 0.52) / 0.46)), 1); rate = 7; }
  if (v.state === 'won') { const k = ease(t / 4); far(s, 0.35 * k, 1); s.side = 3 * k * Math.sin(t * 0.3); s.yaw = -s.side * 4; rate = 2; }
  return rate;
}
/** Back and up until the whole giant is in the picture. */
function far(s: Shot, k: number, big: number) { s.back += 25 * k * big; s.up += 17 * k * big; s.pitch += (-24 - s.pitch) * k * big; s.sway *= 1 - k; s.x += (0.3 - s.x) * k; s.fov += 4 * k; }

export class TitanCamera {
  readonly camera = new PerspectiveCamera(CAM.fov, 16 / 9, 0.1, 900);
  /** Where it looks, without shaking, and how fast it turns (rad/s). */
  pitch = 0; yaw = 0; turning = 0;
  private readonly now = calm(); private readonly want = calm(); private x = 0; private vx = 0; private roll = 0; private push = 0; private pushV = 0; private drop = 0; private dropV = 0; private tilt = 0; private tiltV = 0; private trauma = 0; private pitchV = 0; private yawV = 0;
  private crashes = -1; private t = 0; private at = 0; private state = ''; private fresh = true; private aspect = 16 / 9; private readonly base = new Vector3(); private readonly p = new Vector3();
  resize(aspect: number) { this.aspect = aspect; this.camera.aspect = aspect; this.lens(); }
  /** Goes straight to the right place at the next update. */
  snap() { this.fresh = true; }
  /** dt: seconds of the player: slow motion does not slow the camera. plate: gives the place of the plate in the world; without it the plate lies at the origin. */
  update(v: TitanView, events: readonly TitanEvent[], dt: number, plate: Object3D | null = null) {
    dt = clamp(dt, 0, 0.05); for (const e of events) this.feel(e); if (this.crashes !== SHOW.crash.n) { if (this.crashes >= 0) this.hit(0.38 * SHOW.crash.power, 0, 2.2 * SHOW.crash.power, 0.25); this.crashes = SHOW.crash.n; } this.t += dt; this.at += dt; if (v.state !== this.state) { if (v.state !== 'paused' && this.state !== 'paused') this.at = 0; this.state = v.state; }
    const s = this.now, w = this.want, rate = shotFor(v, this.at, w), h = v.hero; if (plate) this.p.setFromMatrixPosition(plate.matrixWorld); else this.p.set(0, 0, 0);
    // The plate breathes under him; the camera follows it softly, but never lets it get away.
    if (this.fresh) { Object.assign(s, w); this.base.copy(this.p); this.x = h.x * s.x; this.pitch = w.pitch * RAD; this.yaw = w.yaw * RAD; this.vx = this.pitchV = this.yawV = this.trauma = this.push = this.pushV = this.drop = this.dropV = this.tilt = this.tiltV = 0; this.roll = -v.tilt * PLATE.camera; this.fresh = false; }
    else {
      for (const k of KEYS) s[k] = damp(s[k], w[k], rate, dt); this.base.x = damp(this.base.x, this.p.x, 5, dt); this.base.y = damp(this.base.y, this.p.y, 5, dt); this.base.z = damp(this.base.z, this.p.z, 5, dt); const gap = this.base.distanceTo(this.p); if (gap > 0.7) this.base.lerp(this.p, 1 - 0.7 / gap);
      const n = Math.ceil(dt / 0.009) || 1, q = dt / n; for (let i = 0; i < n; i++) { this.vx += (36 * (h.x * s.x - this.x) - 12 * this.vx) * q; this.x += this.vx * q; this.pushV += (-this.push * 190 - this.pushV * 17) * q; this.push += this.pushV * q; this.dropV += (-this.drop * 120 - this.dropV * 11) * q; this.drop += this.dropV * q; this.tiltV += (-this.tilt * 210 - this.tiltV * 16) * q; this.tilt += this.tiltV * q; }
      this.roll = damp(this.roll, -v.tilt * PLATE.camera, 2.6, dt);
    }
    // Looks a little back to the middle when the hero is at the side: the masts stay where they are.
    const c = this.camera, toMid = Math.atan2(this.x + s.side - h.x * CAM.x * 0.6 * (s.x / CAM.x), s.back + 12), before = [this.pitch, this.yaw];
    this.steer(s.pitch * RAD, s.yaw * RAD + toMid, rate, dt); this.turning = dt > 0 ? Math.hypot(this.pitch - before[0], this.yaw - before[1]) / dt : 0;
    const a = v.stride * TAU, sway = s.sway, q = Math.min(1, this.trauma) ** 2, t = this.t; this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const y = s.up + this.drop + sway * 0.085 * Math.sin(a * 2) + q * 0.13 * Math.sin(t * 79 + 1), x = this.x + s.side + sway * 0.17 * Math.sin(a) + q * 0.14 * Math.sin(t * 67);
    c.position.set(this.base.x + x, this.base.y + Math.max(0.8, y), this.base.z + s.back + this.push); c.rotation.set(this.pitch + sway * 0.004 * Math.sin(a * 2 + 0.6) + q * 0.010 * Math.sin(t * 53 + 4), this.yaw + q * 0.008 * Math.sin(t * 59 + 2), clamp(this.roll + sway * 0.007 * Math.sin(a - 0.5), -LIMIT.roll, LIMIT.roll) + this.tilt + q * 0.016 * Math.sin(t * 47), 'YXZ'); this.lens(); c.updateMatrixWorld();
  }
  /** Critically damped, with a top speed: it may arrive late, it never whips. */
  private steer(pitch: number, yaw: number, rate: number, dt: number) {
    const w = Math.min(7, rate * 1.6), n = Math.ceil(dt / 0.009) || 1, q = dt / n, top = LIMIT.turn * 0.7;
    for (let i = 0; i < n; i++) { this.pitchV = clamp(this.pitchV + (w * w * (pitch - this.pitch) - 2 * w * this.pitchV) * q, -top, top); this.pitch += this.pitchV * q; this.yawV = clamp(this.yawV + (w * w * (yaw - this.yaw) - 2 * w * this.yawV) * q, -top, top); this.yaw += this.yawV * q; }
  }
  /** A wider lens in a narrow window, so that the plate still fits. */
  private lens() { const c = this.camera, least = 2 * Math.atan(Math.tan(34 * RAD) / this.aspect) / RAD, fov = clamp(Math.max(this.now.fov, least + (this.now.fov - CAM.fov)), 25, 86); if (Math.abs(fov - c.fov) > 1e-3 || c.userData.a !== this.aspect) { c.fov = fov; c.userData.a = this.aspect; c.updateProjectionMatrix(); } }
  /** trauma: shaking; push: back (+) or forwards; drop: down, the whole ground gives way; tilt: a short roll. */
  private hit(trauma: number, push = 0, drop = 0, tilt = 0) { this.trauma = Math.min(1, this.trauma + trauma); this.pushV += push; this.dropV -= drop; this.tiltV += tilt * (Math.random() < 0.5 ? -1 : 1); }
  private feel(e: TitanEvent) {
    switch (e.type) {
      case 'footfall': this.hit(0.08 + 0.42 * e.power, 0, 0.5 + 2.2 * e.power); break;
      case 'strike': if (e.threat === 'zap') this.hit(0.5, 2.5); else if (e.threat === 'fall') this.hit(0.8, 4, 2); else if (e.threat === 'wave') this.hit(0.45, 1, 1.5); else this.hit(0.25, 1); break;
      case 'catch': this.hit(0.34 + 0.13 * e.held, 2 + 1.4 * e.held, -0.4 * e.held); break;
      case 'steal': this.hit(0.65, 5); break;
      case 'throw': this.hit(0.2 + 0.14 * e.power, -3 - 2.2 * e.power, 0, 0.2 * e.power); break;
      case 'mastHit': this.hit(0.12 + 0.07 * Math.min(e.power, 4)); break;
      case 'mastDead': this.hit(0.55, 3); break;
      case 'cut': if (e.what === 'mast') this.hit(0.7, -2.5, -0.6, 0.8); else this.hit(0.24, -2.6, 0, 0.3); break;
      case 'hurt': this.hit(0.6, 6, 0, 0.7); break;
      case 'absorb': this.hit(0.35, 4); break;
      case 'reflect': this.hit(0.4, -5, 0, 0.3); break;
      case 'shieldBreak': this.hit(0.45, 4, 0, 0.5); break;
      case 'evade': if (e.perfect) this.pushV -= 4; break;
      case 'land': this.hit(0.12); break;
      case 'lurch': this.hit(0.9, 3, 3); break;
      case 'part': if (e.index) this.hit(0.4, 0, 2); break;
      case 'won': this.hit(0.4); break;
      default: break;
    }
  }
}
