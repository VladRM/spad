/**
 * The director of the fight with the guards. Behind the hero, a little to his left, close; it glides round after a step to the side.
 * On top of that come short moves of its own: lower and wider while somebody winds up, a push at a hit, a short arc at the special, nearer on a guard who is open,
 * further to the side, higher and a little back while he is in the air, so that he never stands before the guard he is looking at,
 * a quick entrance at every round (behind the hero all the time, so that nothing is missed), and a slow walk round him at the end.
 * No roll, limited speed of turning; whoever has to be seen is kept inside by stepping back.
 */
import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, ease, lerp, RAD, wrap } from '../../act/view/fx/glsl.ts';
import type { GuardsEvent, GuardsView } from '../types.ts';

const TURN = 2.7, ENTER = 0.95;
const P = new Vector3();
export class GuardsCamera {
  readonly camera = new PerspectiveCamera(47, 16 / 9, 0.1, 260);
  /** Direction of view, radians; the way from the camera to the hero is (sin, cos). */
  yaw = 0;
  private readonly eye = new Vector3(); private readonly aim = new Vector3(); private far = 3; private wide = 0; private fresh = true; private aspect = 16 / 9;
  private kick = 0; private kickV = 0; private shake = 0; private t = 0; private low = 0; private near = 0; private arc = 0; private arcV = 0; private round = 9; private out = 0; private end = 0; private side = 0; private lift = 0; private down = 0; private air = 0;
  private asideOn = 0; private asideNow = 0; private w = 16; private h = 9; private views = -1;

  resize(w: number, h: number) { this.w = w; this.h = h; this.aspect = w / Math.max(1, h); this.camera.aspect = this.aspect; this.views = -1; this.camera.updateProjectionMatrix(); }
  aside(on: boolean) { this.asideOn = on ? 1 : 0; }
  /** The next picture is where it should be, without a way there. */
  snap() { this.fresh = true; this.kick = this.kickV = this.shake = this.low = this.near = this.arc = this.arcV = this.out = this.end = this.lift = this.down = this.air = 0; this.round = 9; }
  private hit(push: number, shake: number) { this.kickV += push; this.shake = Math.min(1, this.shake + shake); }
  private feel(e: GuardsEvent, v: GuardsView) {
    switch (e.type) {
      case 'round': this.round = 0; this.side = e.index % 2 ? -1 : 1; break;
      case 'strike': if (e.blow === 'slam' || e.blow === 'quake') this.hit(-2.2, 0.55); else if (e.blow === 'heavy') this.hit(-1, 0.2); break;
      case 'evade': if (e.answer === 'shield') this.hit(-3, 0.3); else if (e.perfect) this.hit(2.4, 0); break;
      case 'hit': if (e.by === 'special') this.hit(12, 0.9); else if (e.by === 'friend') this.hit(-4, 0.6); else if (e.by === 'burst') this.hit(1.6 + 5 * e.power, 0.1 + 0.35 * e.power); else this.hit(5 + 3 * e.power, 0.3 + 0.2 * e.power); break;
      case 'clang': this.hit(-1.4, 0.12); break;
      case 'special': this.hit(-3, 0.1); break;
      case 'hurt': this.hit(-6, 0.75); break;
      case 'beaten': this.hit(4, 0.4); break;
      case 'won': this.end = 0; break;
    }
    void v;
  }
  update(v: GuardsView, events: readonly GuardsEvent[], dt: number, see: readonly Vector3[]) {
    for (const e of events) this.feel(e, v); this.t += dt; const h = v.hero, c = this.camera; let f = v.guards[0]; for (const g of v.guards) if (g.id === v.focus) f = g;
    let tx = f ? f.x : h.x + Math.sin(h.yaw) * 3, tz = f ? f.z : h.z + Math.cos(h.yaw) * 3, wide = 0; for (const g of v.guards) if (g !== f && g.act !== 'beaten') { tx = lerp(tx, g.x, 0.34); tz = lerp(tz, g.z, 0.34); wide = 1; }
    const yaw = Math.atan2(tx - h.x, tz - h.z), far = f ? Math.hypot(f.x - h.x, f.z - h.z) : 3;
    if (this.fresh) { this.yaw = yaw; this.far = far; this.wide = wide; this.eye.set(h.x, 0, h.z); }
    this.yaw = wrap(this.yaw + clamp(wrap(yaw - this.yaw) * (1 - Math.exp(-dt * 5.5)), -TURN * dt, TURN * dt)); this.far = damp(this.far, far, 5, dt); this.wide = damp(this.wide, wide, 3, dt);
    const chase = 8 + 7 * Math.hypot(h.x - this.eye.x, h.z - this.eye.z); this.eye.x = damp(this.eye.x, h.x, chase, dt); this.eye.z = damp(this.eye.z, h.z, chase, dt); this.lift = damp(this.lift, h.y, 12, dt);
    // ── what he adds himself
    const warn = f?.act === 'warn' ? ease(f.k * 1.3) : f?.act === 'strike' ? 1 : 0, open = v.chance?.what === 'burst' ? 1 : v.chance ? 0.4 : 0, raised = h.act === 'raise' || h.act === 'special' ? 1 : 0;
    this.low = damp(this.low, warn, warn ? 4 : 7, dt); this.near = damp(this.near, open, 5, dt); this.down = damp(this.down, raised, raised ? 7 : 3.2, dt);
    const n = Math.max(1, Math.ceil(dt / 0.009)), s = dt / n; for (let i = 0; i < n; i++) { this.kickV += (-this.kick * 210 - this.kickV * 19) * s; this.kick += this.kickV * s; this.arcV += (((raised ? 0.34 : 0) - this.arc) * 26 - this.arcV * 9.5) * s; this.arc += this.arcV * s; }
    const flying = h.act === 'jump' || h.riposte === 'smash' ? 1 : 0; this.air = damp(this.air, flying, flying ? 11 : 4, dt);
    this.shake = Math.max(0, this.shake - dt * 2.6); this.round += dt; if (v.state === 'won') this.end += dt; else this.end = 0;
    const enter = 1 - ease(this.round / ENTER), won = ease(this.end / 1.6), lost = v.state === 'lost' ? 1 : 0; this.side = this.side || 1; if (lost) this.down = damp(this.down, 1, 2, dt);
    // ── place it: the distances of the prototype, longer lens for the archer
    const bow = ease((this.far - 4.8) / 1.8), turn = this.yaw + this.arc * (1 - won) + enter * 0.42 * this.side + won * 0.62 * Math.sin(this.end * 0.42 - 0.9), F0 = Math.sin(turn), F1 = Math.cos(turn), R0 = -F1, R1 = F0;
    const back = Math.max(2.1, lerp(4.05, 7.6, bow) + this.wide * 1.05 + this.low * 0.3 * (1 - bow * 0.5) - this.near * 0.38 - this.down * 0.35 + enter * 0.7 - this.kick * 1.6 + this.out + this.air * 0.4) * (1 - won) + won * 4.4;
    const off = -(1.6 + this.air * 0.7) * (1 - this.wide * 0.4) * (1 - won) * (1 - enter * 0.3), up = lerp(lerp(2.5, 2.75, bow) + this.wide * 0.35 - this.low * 0.32 - this.down * 0.45 - enter * 0.75 + this.lift * 0.55 + this.out * 0.12, 1.5, won);
    const q = this.shake * this.shake * 0.085, t = this.t, ax = Math.sin(t * 61) * q, ay = Math.sin(t * 73 + 1) * q;
    c.position.set(this.eye.x - F0 * back + R0 * (off + ax), up + ay, this.eye.z - F1 * back + R1 * (off + ax));
    const ahead = lerp(lerp(2.6, 5.5, bow), 0, won), look = lerp(lerp(1.42, 1.4, bow) + this.low * 0.1 + this.down * 0.22 + enter * 0.45 + this.lift * 0.5, 1.05, won); this.aim.set(this.eye.x + F0 * ahead + R0 * off * 0.42, look + ay * 0.5, this.eye.z + F1 * ahead + R1 * off * 0.42); c.lookAt(this.aim);
    const least = 2 * Math.atan(Math.tan(34 * RAD) / this.aspect) / RAD, fov = Math.max(lerp(lerp(47, 27, bow) + this.wide * 3 + this.low * 1.6 - this.near * 1.5 + this.down * 3 - this.kick * 4.5, 40, won), least * lerp(1, 0.6, bow)); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
    this.asideNow = this.fresh ? this.asideOn : damp(this.asideNow, this.asideOn, 5, dt); if (this.asideNow < 0.002) this.asideNow = 0; if (this.asideNow !== this.views) { this.views = this.asideNow; if (this.asideNow) c.setViewOffset(this.w, this.h, -this.w * 0.17 * this.asideNow, 0, this.w, this.h); else c.clearViewOffset(); }
    c.updateMatrixWorld();
    // ── step back until everybody fits
    let most = 0; for (const p of see) { P.copy(p).project(c); if (P.z < 1) most = Math.max(most, Math.abs(P.x - 0.34 * this.asideNow) / 0.97, P.y / 0.95, -P.y / 1.02); } const want = v.state === 'play' ? clamp((most - 1) * 5 + (most > 0.93 ? this.out : 0), 0, 2.2) : 0; this.out = damp(this.out, want, want > this.out ? 5 : 1.6, dt);
    this.fresh = false;
  }
}
