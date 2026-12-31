/**
 * Always behind the hero, never turned round him: his left is the player's left. Each place has its own framing: he stands low and left of the middle, about a quarter of the height; the dragon has the right and the top and may leave the picture;
 * between them, behind the sword, is sky. Within an exchange only small moves: a slow push while a plate stands open, a short kick when something lands; while a jump or a duck must be judged it is perfectly still.
 * Wide moves (`SHOTS`) only when nothing can happen to him: arrive, fall, the great sun, won.
 */
import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, ease, lerp, RAD } from '../../comun/fx/glsl.ts';
import type { Act, DuelEvent, DuelView } from '../types.ts';
import type { Spots } from './parts.ts';

/** eye and what it looks at, fov: for a picture of 16:9. */
interface Shot { x: number; y: number; z: number; ax: number; ay: number; az: number; fov: number }
const shot = (x: number, y: number, z: number, ax: number, ay: number, az: number, fov: number): Shot => ({ x, y, z, ax, ay, az, fov });
export const PLACES: readonly Shot[] = [shot(1.5, 2.35, 6.9, 1.75, 3.05, -6, 52), shot(1.35, 2.7, 7.1, 1.9, 3.2, -8, 52), shot(1.2, 2.3, 6.8, 1.5, 2.8, -7, 50)];
const SHOTS = {
  /** from below his feet up to what falls out of the sky */ arrive: [shot(-0.6, 1.0, 5.4, 2.6, 5.2, -7, 56), shot(-1.4, 1.5, 7.4, 2.4, 3.6, -8, 52), shot(-0.8, 0.9, 5.8, 2.4, 4.4, -8, 56)],
  fall: [shot(-0.8, 2.9, 8.2, 4.2, 1.8, -10, 54), shot(-0.4, 3.4, 8.6, 3.2, 3.0, -12, 54), shot(-0.6, 2.8, 8.4, 2.4, 2.6, -11, 54)], great: shot(0.9, 1.5, 7.6, 1.0, 3.7, -8, 54), won: shot(-1.9, 1.9, 8.8, 1.0, 3.5, -7, 52),
};
/** The great breath: out to the right and up, so that mouth, stream, split and the pocket with the hero lie side by side. */
const BREATH = shot(2.7, 2.9, 7.6, 1.55, 2.6, -6, 51);
const FIELDS = ['x', 'y', 'z', 'ax', 'ay', 'az', 'fov'] as const;

export class DuelCamera {
  readonly camera = new PerspectiveCamera(50, 16 / 9, 0.1, 400); private readonly now: Shot = { ...PLACES[0] }; private readonly speed: Shot = shot(0, 0, 0, 0, 0, 0, 0); private readonly aim = new Vector3(); private fresh = true; private w = 16; private h = 9; private hx = 0; private hy = 0; private hz = 0; private push = 0; private kick = 0; private kickV = 0; private shake = 0; private t = 0; private asideOn = 0; private asideNow = 0; private views = -1; private sx = 0; private sy = 0; private still = 0;
  resize(w: number, h: number) { this.w = w; this.h = h; this.camera.aspect = w / Math.max(1, h); this.views = -1; this.camera.updateProjectionMatrix(); }
  aside(on: boolean) { this.asideOn = on ? 1 : 0; }
  snap() { this.fresh = true; this.kick = this.kickV = this.shake = this.push = 0; for (const k of FIELDS) this.speed[k] = 0; }
  /** push > 0: towards what is struck; (x, y): the way of the blow on the screen. */
  hit(push: number, shake: number, x = 0, y = 0) { this.kickV += push * (1 - this.still); this.shake = Math.min(1, this.shake + shake * (1 - this.still)); this.sx = x; this.sy = y; }
  onEvent(e: DuelEvent) {
    switch (e.type) {
      case 'parry': this.hit(e.perfect ? 5 : 3, e.perfect ? 0.6 : 0.42, e.from, 0.4); break;
      case 'counter': this.hit(e.what === 'core' || e.what === 'sun' ? 8 : 6, 0.55 + 0.3 * e.power, 0, 1); break;
      case 'hurt': this.hit(-5, 0.7, 0, -1); break; case 'launch': this.hit(8, 0.6, 0, 1); break; case 'touch': if (e.kind === 'claw') this.hit(-0.8, 0.16, 0, -1); break;
    }
  }
  update(v: DuelView, _s: Spots, dt: number) {
    this.t += dt; const h = v.hero, d = v.dragon, c = this.camera, n = this.now, f = this.fresh, a = d.attack; const go = (from: number, to: number, r: number) => f ? to : damp(from, to, r, dt);
    let to = PLACES[v.act], stiff = 16; const wide = d.act === 'arrive' || d.act === 'fall';
    if (d.act === 'arrive') { const k = d.k; to = k < 0.62 ? SHOTS.arrive[v.act] : to; stiff = k < 0.62 ? 9 : 7; } else if (d.act === 'fall') { to = SHOTS.fall[v.act]; stiff = 7; } else if (v.act === 2 && a?.kind === 'breath' && (a.stage !== 'warn' || a.k > 0.2)) { to = BREATH; stiff = 9; } if (v.state === 'won') { to = SHOTS.won; stiff = 2.2; } else if (v.great || d.act === 'tired' || d.act === 'friend') { to = SHOTS.great; stiff = 4; }
    // he must judge its height or its distance: nothing moves
    const judge = d.act === 'attack' && a !== null && (a.kind === 'wave' || a.kind === 'tail') && a.left < 0.9 && a.left > -0.25; this.still = judge ? 1 : damp(this.still, 0, 8, dt);
    for (let i = Math.max(1, Math.ceil(dt / 0.01)), s = dt / i; i-- > 0;) for (const k of FIELDS) { this.speed[k] += ((to[k] - n[k]) * stiff - this.speed[k] * 2 * Math.sqrt(stiff)) * s; n[k] += this.speed[k] * s; } if (f) Object.assign(n, to);
    this.hx = go(this.hx, h.x, h.act === 'dash' ? 5 : 6); this.hy = go(this.hy, h.y, 8); this.hz = go(this.hz, h.z, 6); this.push = go(this.push, d.act === 'open' ? 1 : d.act === 'thrown' ? 0.4 : 0, d.act === 'open' ? 3.5 : 2.5);
    for (let i = Math.max(1, Math.ceil(dt / 0.009)), s = dt / i; i-- > 0;) { this.kickV += (-this.kick * 220 - this.kickV * 20) * s; this.kick += this.kickV * s; } this.shake = Math.max(0, this.shake - dt * 3.2);
    const q = this.shake * this.shake * 0.14, sx = q * (Math.sin(this.t * 58) * 0.7 + this.sx * Math.cos(this.t * 44)), sy = q * (Math.sin(this.t * 67 + 1) * 0.7 + this.sy * Math.cos(this.t * 49)), P = ease(this.push), narrow = clamp((1.72 - c.aspect) / 0.42), broad = clamp((c.aspect - 1.9) / 0.5);
    // a narrow picture steps back and goes nearer to the middle, a broad one lets him stand further out
    const x = lerp(n.x, 0.55, 0.55 * narrow) + 0.7 * broad, ax = lerp(n.ax, 0.9, 0.45 * narrow) + 0.7 * broad, track = wide ? 0.3 : 0.55;
    c.position.set(x + this.hx * track + sx, n.y + this.hy * 0.1 + sy, n.z + narrow * 1.7 + this.hz * 0.42 - 0.75 * P - this.kick * 1.1); this.aim.set(ax + this.hx * track * 0.8 - 0.35 * P + sx, n.ay + this.hy * 0.08 - 0.15 * P + sy * 0.6, n.az + this.hz * 0.3); c.lookAt(this.aim);
    const least = 2 * Math.atan(Math.tan(37 * RAD) / c.aspect) / RAD, fov = Math.max(n.fov - 2.5 * P - this.kick * 2.5, least); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
    this.asideNow = go(this.asideNow, this.asideOn, 5); if (this.asideNow < 0.002) this.asideNow = 0; if (this.asideNow !== this.views) { this.views = this.asideNow; if (this.asideNow) c.setViewOffset(this.w, this.h, -this.w * 0.17 * this.asideNow, 0, this.w, this.h); else c.clearViewOffset(); }
    c.updateMatrixWorld(); this.fresh = false;
  }
}
export type { Act };
