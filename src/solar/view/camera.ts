/**
 * The camera of the fight: behind the hero, looking at the boss, on springs. It always looks along -dir(yaw), and yaw follows hero.theta with a lag and a speed limit,
 * so a dash first throws the hero to the side and then the world swings after him, and nothing ever cuts. All other changes are a handful of numbers (Shot) that glide.
 *   const c = new SolarCamera(); c.resize(aspect); c.snap(view); each picture: c.update(view, events, realSeconds); renderer.render(scene, c.camera)
 */
import { PerspectiveCamera, Vector3 } from 'three';
import { ARENA, CAM, HERO } from '../frame.ts';
import type { SolarEvent, SolarView } from '../types.ts';
import { clamp, damp, ease, RAD, wrap } from '../../comun/fx/glsl.ts';

/** Distance and height, where it looks (ahead of the hero, height), lens, angle beside the line hero-boss, share of the way from the hero to the boss at which it circles. */
export interface Shot { back: number; up: number; ahead: number; lookUp: number; fov: number; turn: number; mid: number }
export const LIMIT = { /** rad/s */ yaw: 2.2, /** rad */ roll: 0.045, /** the hero may leave the middle by this much */ lag: 1.15, /** distance from the middle of the arena */ out: 18.2, /** the same after the victory: nothing of the rail before the winner */ rail: 12.6, /** nearest to the middle of the boss */ boss: 6.4 } as const;
const KEYS = ['back', 'up', 'ahead', 'lookUp', 'fov', 'turn', 'mid'] as const;
/** CAM, with the hero a little higher in the picture, so that a circle around his feet is seen whole. */
const calm = (): Shot => ({ back: CAM.back + 1.1, up: CAM.up + 0.25, ahead: CAM.lookAhead, lookUp: CAM.lookUp - 0.5, fov: CAM.fov, turn: 0, mid: 0 });

/** What the moment asks for. Returns how quickly to go there (1/s). `t`: seconds in the present state of the fight. */
export function shotFor(v: SolarView, t: number, s: Shot): number {
  const h = v.hero, b = v.boss, a = b.attack; let rate = 4;
  Object.assign(s, BASE);
  const far = clamp(h.r - HERO.ring, -2.5, 8); s.back += far > 0 ? 0.24 * far : 0.12 * far; s.up += far > 0 ? 0.1 * far : 0;
  if (a && a.stage !== 'after') {
    const k = a.stage === 'warn' ? ease(a.k * 1.6) : 1, beside = a.id === 'wave' ? clamp((Math.abs(wrap(h.theta - b.yaw)) - 0.4) / 0.6) * (a.stage === 'warn' ? 1 : 0.5) : 0;
    // Beside him the lifted claw is near: room above the hero.
    s.back += 0.9 * beside; s.up += 0.45 * beside; s.lookUp += 0.25 * beside;
    if (a.id === 'charge') { s.back += 1.7 * k; s.up += 0.9 * k; s.fov += 3 * k; }
    else if (a.id === 'stab') { s.up += 0.5 * k; s.back += 1.2 * k; s.lookUp += 0.05 * k; s.fov += 3.5 * k; }
    else if (a.id === 'wave') { s.up += 0.35 * k; s.back += 0.4 * k; }
    else if (a.id === 'sweep') { s.up -= 0.25 * k; s.back += 0.35 * k; }
    else if (a.id === 'bolt') { s.fov -= 2 * k; s.back -= 0.2 * k; }
    else if (a.id === 'breath') { s.back += 0.7 * k; s.up += 0.35 * k; s.fov += (a.stage === 'warn' ? -1.5 : 3) * k; }
    else if (a.id === 'scythe') { s.back += 0.8 * k; s.up += 0.7 * k; s.fov += 2 * k; }
    else if (a.id === 'rain') { s.back += 0.9 * k; s.up += 0.3 * k; s.fov += 3 * k; }
  }
  // In the air he must stay in the picture: look up after him, the floor before the hero still seen.
  if (b.y > 0.2) { const k = clamp(b.y / 7); s.lookUp += 2.5 * k; s.back += 1.4 * k; s.up -= 0.7 * k; s.fov += 4 * k; }
  if (h.act === 'duck') { s.up -= 0.85; s.lookUp -= 0.15; s.back -= 0.25; rate = 9; }
  else if (h.act === 'hurt' && a?.id === 'charge') { s.back += 2.2; s.up += 0.5; s.ahead -= 2.2; s.lookUp -= 0.9; rate = 14; }          // thrown towards the camera: room for him and for the face above him
  else if (h.act === 'jump' || h.y > 0.05) { s.up += 0.35 + 0.4 * h.y; s.back += 0.5; s.lookUp += 0.12 * h.y; rate = 8; }
  else if (h.act === 'slash') { s.back -= 0.4; s.fov -= 2; s.up -= 0.35; s.lookUp -= 0.4; rate = 10; }
  else if (h.act === 'raise') { const k = ease(0.35 + h.epic.raised); s.back -= 0.7 * k; s.up -= 1.75 * k; s.lookUp += 0.4 * k; s.fov -= 1 * k; s.turn = 0.40 * k; rate = 5; }
  else if (h.act === 'epic') { const k = ease((h.k - 0.12) * 3); s.back += -0.4 + 1.5 * k; s.up -= 1.3 - 1.3 * k; s.lookUp += 0.7; s.fov += 6 * k; s.turn = 0.30 * (1 - k); rate = 7; }
  if (b.act === 'stunned' && h.act !== 'raise' && h.act !== 'epic') { if (b.exposed === 'core') { s.back += 1; s.lookUp += 0.5; s.up += 0.25; } else s.back -= 0.35; }          // before the open chest he towers over the picture: room for his face
  else if (b.act === 'break') { const k = Math.sin(Math.PI * clamp(b.k || b.since / 2.6)); s.turn += 0.42 * k; s.mid = 0.3 * k; s.back += 2.2 * k; s.up -= 0.9 * k; s.ahead -= 0.5 * k; s.lookUp += 0.1 * k; s.fov -= 4 * k; rate = 3.5; }
  else if (b.act === 'final' && h.act !== 'raise' && h.act !== 'epic') { s.turn = 0.22 * Math.sin(t * 0.5); s.up -= 0.9; s.back -= 0.1; s.lookUp -= 0.1; s.fov -= 3; rate = 2; }
  if (v.state === 'intro' || b.act === 'intro') { const k = ease(b.act === 'intro' ? b.k || b.since / 2.6 : t / 2.6); s.turn = 1.05 * (1 - k); s.mid = 0.8 * (1 - k); s.back += 3.4 * (1 - k); s.up -= 1.9 * (1 - k); s.ahead *= k; s.lookUp += 0.2 * (1 - k); s.fov -= 5 * (1 - k); rate = 12; }
  else if (v.state === 'won' || b.act === 'defeated' && h.act !== 'epic') { const k = ease(t / 3); s.turn = 0.75 * Math.sin(t * 0.33) * k; s.mid = 0.4 * k; s.back += 2.6 * k; s.up -= 1.1 * k; s.ahead *= 1 - 0.4 * k; s.fov -= 3 * k; rate = 2; }
  else if (v.state === 'lost') { s.back += 0.8; s.up += 0.6; rate = 1.5; }
  return rate;
}
const BASE = calm(), NONE: readonly Vector3[] = [];

export class SolarCamera {
  readonly camera = new PerspectiveCamera(CAM.fov, 16 / 9, 0.1, 400);
  /** Direction from the hero to the camera, and its speed (without shaking). */
  yaw = 0; yawV = 0;
  private readonly now = calm(); private readonly want = calm(); private x = 0; private z = 0; private vx = 0; private vz = 0; private roll = 0; private push = 0; private pushV = 0; private tilt = 0; private tiltV = 0; private trauma = 0;
  private t = 0; private at = 0; private state: SolarView['state'] = 'intro'; private act = ''; private sign = 0; private fresh = true; private aspect = 16 / 9; private lift = 0; private clear = 0; private crash = 0; private wide = 0; private round = 0; private readonly eye = new Vector3(); private readonly aim = new Vector3();

  resize(aspect: number) { this.aspect = aspect; this.camera.aspect = aspect; this.lens(); }
  /** Goes straight to the right place at the next update: after loading, after a retry far away. */
  snap() { this.fresh = true; }
  /** dt: seconds of the player, not of the fight: slow motion does not slow the camera. */
  /** `solid`: points of the boss (claws, tail) that must not stand between the camera and the hero; it moves aside for them. */
  update(v: SolarView, events: readonly SolarEvent[], dt: number, solid: readonly Vector3[] = NONE) {
    dt = clamp(dt, 0, 0.05); for (const e of events) this.feel(e);
    this.t += dt; this.at += dt; const mark = v.boss.act === 'defeated' ? 'defeated' : v.state === 'fight' ? v.boss.act : v.state; if (mark !== this.act) { this.act = mark; this.at = 0; } this.state = v.state;
    const h = v.hero, b = v.boss, s = this.now, w = this.want, rate = shotFor(v, this.at, w);
    // The boss must stay in the picture, also when he has run past: step back until he is.
    const half = Math.atan(Math.tan(this.camera.fov * RAD / 2) * this.aspect), d = wrap(h.theta - this.yaw), side = Math.abs(h.r * Math.sin(d)), deep = s.back + h.r * Math.cos(d), out = Math.atan2(side, deep) - half * 0.66; if (out > 0) w.back += Math.min(3.4, out * 7);
    w.turn += this.clear = damp(this.clear, v.state === 'fight' ? this.dodge(h.x, h.z, h.theta + w.turn, s.back, solid) : 0, 6, dt);
    // He has run past the hero: until a moment after the crash the picture belongs to both, so that the reward of the dodge is seen.
    const a = b.attack; if (a?.id === 'charge' && a.stage !== 'warn' && h.act !== 'hurt' && Math.abs(wrap(h.theta - b.yaw)) > 0.9) this.crash = 0.65; else this.crash = Math.max(0, this.crash - dt);
    const wide = this.wide = damp(this.wide, this.crash > 0 ? 1 : 0, this.crash > 0 ? 9 : 4, dt); w.mid += (0.5 - w.mid) * wide; w.back += 2 * wide;
    if (v.state === 'won' || b.act === 'defeated') { w.turn += this.round = this.inside(h.x + (b.x - h.x) * w.mid, h.z + (b.z - h.z) * w.mid, h.theta + w.turn, w.back); } else this.round = 0;
    if (this.fresh) { Object.assign(s, w); this.fresh = false; this.yaw = h.theta + w.turn; this.yawV = this.vx = this.vz = this.roll = 0; this.x = h.x; this.z = h.z; }
    else {
      for (const k of KEYS) if (k !== 'turn') s[k] = damp(s[k], w[k], rate, dt); s.turn = damp(s.turn, w.turn, Math.min(rate, 5), dt);
      this.swing(h.theta + s.turn, v.state === 'intro' ? 8 : 5.2, dt); this.follow(h.x, h.z, dt);
    }
    // ── place it
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), mx = this.x + (b.x - this.x) * s.mid, mz = this.z + (b.z - this.z) * s.mid; this.push += this.pushV * dt; this.pushV += (-this.push * 190 - this.pushV * 17) * dt; this.tilt += this.tiltV * dt; this.tiltV += (-this.tilt * 210 - this.tiltV * 16) * dt;
    const e = this.eye.set(mx + sn * (s.back + this.push), s.up, mz + cs * (s.back + this.push)); const o = Math.hypot(e.x, e.z); if (o > LIMIT.out) { e.x *= LIMIT.out / o; e.z *= LIMIT.out / o; e.y += (o - LIMIT.out) * 0.35; }
    // Never inside the boss: he passes under the camera.
    const near = Math.hypot(e.x - b.x, e.z - b.z); this.lift = damp(this.lift, clamp((LIMIT.boss - near) * 1.1, 0, 5), 7, dt); e.y += this.lift;
    const lat = (h.x - this.x) * cs - (h.z - this.z) * sn; this.roll = damp(this.roll, clamp(-lat * 0.045, -LIMIT.roll, LIMIT.roll), 9, dt);
    this.aim.set(mx - sn * s.ahead, s.lookUp + this.lift * 0.12, mz - cs * s.ahead); this.aim.x += ((h.x + b.x) / 2 - this.aim.x) * 0.85 * wide; this.aim.z += ((h.z + b.z) / 2 - this.aim.z) * 0.85 * wide;
    // ── shake: square of the trauma, slow enough to be seen as a blow and not as noise
    this.trauma = Math.max(0, this.trauma - dt * 1.7); const q = Math.min(1, this.trauma) ** 2, t = this.t;
    e.x += q * 0.15 * Math.sin(t * 67) * cs; e.z -= q * 0.15 * Math.sin(t * 67) * sn; e.y += q * 0.13 * Math.sin(t * 79 + 1);
    this.aim.x += q * 0.10 * Math.sin(t * 59 + 2) * cs; this.aim.z -= q * 0.10 * Math.sin(t * 59 + 2) * sn; this.aim.y += q * 0.12 * Math.sin(t * 53 + 4);
    e.y = Math.max(0.7, e.y); const c = this.camera; c.position.copy(e); c.lookAt(this.aim); c.rotateZ(this.roll + this.tilt + q * 0.018 * Math.sin(t * 47)); this.lens(); c.updateMatrixWorld();
  }
  /** The least angle to go round so that the camera stands inside the rail; the side once chosen is kept. */
  private inside(x: number, z: number, yaw: number, back: number) {
    let best = 0, least = 1e9; for (let i = 0; i <= 14; i++) for (const k of [1, -1]) { const turn = i * 0.12 * k, out = Math.hypot(x + Math.sin(yaw + turn) * back, z + Math.cos(yaw + turn) * back), cost = Math.max(0, out - LIMIT.rail) * 10 + i * 0.12 + (this.round * k < 0 ? 1 : 0); if (cost < least - 1e-6) { least = cost; best = turn; } }
    return best;
  }
  /** Angle to go round what stands in the way; to the side where less is to go. */
  private dodge(x: number, z: number, yaw: number, back: number, solid: readonly Vector3[]) {
    const s = Math.sin(yaw), c = Math.cos(yaw); let most = 0;
    for (const p of solid) { const dx = p.x - x, dz = p.z - z, deep = dx * s + dz * c, lat = dx * c - dz * s, wide = 1.9; if (deep < 0.2 || deep > back + 1 || Math.abs(lat) > wide) continue; const need = (wide - Math.abs(lat)) / Math.max(1.6, deep) * (lat > 0 ? -1 : 1) * clamp(deep * 1.5); if (Math.abs(need) > Math.abs(most)) most = need; }
    return clamp(most, -0.7, 0.7);
  }
  /** Critically damped, with a top speed. When the boss has run past, the way round is chosen once and kept. */
  private swing(to: number, w: number, dt: number) {
    let d = wrap(to - this.yaw); if (Math.abs(d) > 2.5) { if (!this.sign) this.sign = Math.sign(d) || 1; if (Math.sign(d) !== this.sign) d += Math.PI * 2 * this.sign; } else this.sign = 0;
    const n = Math.ceil(dt / 0.009) || 1, h = dt / n; for (let i = 0; i < n; i++) { this.yawV += (w * w * d - 2 * w * this.yawV) * h; this.yawV = clamp(this.yawV, -LIMIT.yaw, LIMIT.yaw); this.yaw += this.yawV * h; d -= this.yawV * h; }
    this.yaw = wrap(this.yaw);
  }
  private follow(x: number, z: number, dt: number) {
    const w = 10, n = Math.ceil(dt / 0.009) || 1, h = dt / n; for (let i = 0; i < n; i++) { this.vx += (w * w * (x - this.x) - 2 * w * this.vx) * h; this.vz += (w * w * (z - this.z) - 2 * w * this.vz) * h; this.x += this.vx * h; this.z += this.vz * h; }
    const dx = this.x - x, dz = this.z - z, l = Math.hypot(dx, dz); if (l > LIMIT.lag) { this.x = x + dx * LIMIT.lag / l; this.z = z + dz * LIMIT.lag / l; }
  }
  /** A wider lens in a narrow window, so that hero and boss both fit. */
  private lens() { const c = this.camera, least = 2 * Math.atan(Math.tan(35 * RAD) / this.aspect) / RAD, fov = clamp(Math.max(this.now.fov, least + (this.now.fov - CAM.fov)), 25, 84); if (Math.abs(fov - c.fov) > 1e-3 || c.userData.a !== this.aspect) { c.fov = fov; c.userData.a = this.aspect; c.updateProjectionMatrix(); } }
  private hit(trauma: number, push = 0, tilt = 0) { this.trauma = Math.min(1, this.trauma + trauma); this.pushV += push; this.tiltV += tilt * (Math.random() < 0.5 ? -1 : 1); }
  private feel(e: SolarEvent) {
    switch (e.type) {
      case 'strike': { const x = e.attack; if (x === 'charge') this.hit(0.75, 5); else if (x === 'stab' || x === 'wave') this.hit(0.45, 2); else if (x === 'rain') this.hit(0.4, 1.5); else if (x === 'breath') this.hit(0.5, 3); else if (x === 'scythe') this.hit(0.3, 1.5); else if (x === 'claw' || x === 'sweep') this.hit(0.22, 1); else this.hit(0.12); break; }
      case 'hit': if (e.part === 'armour') this.hit(0.12, 0.8); else this.hit(0.18 + 0.3 * e.power + (e.n === 3 ? 0.18 : 0) + (e.n === 0 ? 0.3 : 0), -4.5 - 5 * e.power, 0.25 + 0.35 * e.power); break;
      case 'hurt': this.hit(0.65, 7, 0.8); break;
      case 'absorb': this.hit(0.4, 5); break;
      case 'reflect': this.hit(0.4, -6, 0.4); break;
      case 'parry': this.hit(0.45, -5, 0.6); break;
      case 'ignite': this.hit(0.3, -3); break;
      case 'takeoff': this.hit(0.3, 2); break;
      case 'touchdown': this.hit(0.4, 2); break;
      case 'shieldBreak': this.hit(0.5, 5, 0.6); break;
      case 'evade': if (e.perfect) this.pushV -= 5; break;
      case 'land': this.hit(0.14); break;
      case 'stun': this.hit(0.4); break;
      case 'epic': this.hit(0.7, 8); break;
      case 'break': this.hit(1, -6, 1); break;
      case 'phase': if (e.index) this.hit(0.3); break;
      case 'final': this.hit(0.7); break;
      case 'won': this.hit(0.8); break;
      default: break;
    }
  }
}
