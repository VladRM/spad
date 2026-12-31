/** The eye straight behind the hero, always. With a jump and a squat it moves a little (tuning.ts, MOVES); in a ride it goes with him: over the back of the dragon, or down under his belly. He fills the picture then, and the world tears by. `aside` leaves room for a card. */
import { PerspectiveCamera, Vector3 } from 'three';
import { damp, ease } from '../../comun/load.ts';
import { MOVES } from '../tuning.ts';
import type { DawnEvent, DawnView } from '../types.ts';

const RAD = Math.PI / 180, A = new Vector3(), B = new Vector3();
/** height and distance of the eye, height and depth of what it looks at, field of view */
type Shot = [number, number, number, number, number];
const SHOTS: Record<'fight' | 'roar' | 'back' | 'last' | 'sun' | 'won', Shot> = { fight: [2.75, 5.9, 2.75, 9, 52], roar: [2.2, 6.0, 4.1, 12, 52], back: [3.35, 6.0, 2.3, 7, 56], last: [2.75, 5.4, 3.7, 9, 56], sun: [2.5, 6.4, 4.7, 11, 60], won: [2.4, 6.2, 4.0, 11, 56] };
export class DawnCamera {
  readonly camera = new PerspectiveCamera(52, 16 / 9, 0.1, 420); private readonly now: Shot = [...SHOTS.fight]; private readonly push = new Vector3(); private shook = 0; private punch = 0; private side = 0; private sideTo = 0; private fresh = true; private t = 0; private roll = 0; private rise = 0; private wide = 0; private over = 0; private under = 0; private readonly go = new Vector3(); bank = 0; private rush = 0; private lift = 0.5;
  snap() { this.fresh = true; this.shook = this.punch = this.roll = this.rise = this.wide = this.over = this.under = this.rush = 0; this.push.set(0, 0, 0); this.go.set(0, 0, 0); }
  aside(on: boolean) { this.sideTo = on ? 1 : 0; }
  onEvent(e: DawnEvent, _v: DawnView) {
    if (e.type === 'land') { this.shook = Math.max(this.shook, MOVES.jump.land); this.push.y -= MOVES.jump.dip; } else if (e.type === 'evade' && (e.ask === 'over' || e.ask === 'down')) { this.push.z += MOVES.duck.push; this.wide = 1; }
    else if (e.type === 'hit') { const a = e.degrees * RAD; this.push.x -= Math.cos(a) * 0.3; this.push.y += Math.sin(a) * 0.24; this.punch = 1.5; this.shook = Math.max(this.shook, 1.5); this.roll += Math.cos(a) * MOVES.ride.roll; } else if (e.type === 'pass' && (e.ask === 'skim' || e.ask === 'over')) { this.shook = Math.max(this.shook, 0.8); this.rush = 1; } else if (e.type === 'hurt') { this.shook = 1.8; this.push.z -= 0.4; } else if (e.type === 'stop') this.shook = Math.max(this.shook, 0.9); else if (e.type === 'return' || e.type === 'free') { this.shook = 1.4; this.punch = 1.2; } else if (e.type === 'dizzy') this.shook = Math.max(this.shook, 0.6); else if (e.type === 'loose') this.shook = Math.max(this.shook, 0.5);
  }
  update(v: DawnView, hero: Vector3, t: number, dt: number) {
    this.t += dt; const back = v.part === 2, s = SHOTS[v.state === 'won' || v.scene === 'friend' ? 'won' : v.scene === 'sun' ? 'sun' : v.scene === 'last' ? 'last' : back ? 'back' : v.scene === 'intro' ? 'roar' : 'fight'], k = this.fresh ? 1 : 1 - Math.exp(-dt * 2.4); this.fresh = false; for (let i = 0; i < 5; i++) this.now[i]! += (s[i]! - this.now[i]!) * k;
    const r = v.ride, h = v.hero, big = back ? 0.45 : 1, high = r && (r.ask === 'skim' || r.ask === 'up'), low = r && !high; { const with0 = high && r.struck < 0.62; this.over = damp(this.over, with0 ? 1 : 0, with0 ? 15 : 4.5, dt); } this.under = damp(this.under, low && (r.struck < 0 || r.struck < 0.62) ? 1 : 0, low ? 10 : 4, dt); this.side = damp(this.side, this.sideTo, 4, dt);
    { const down = h.act === 'duck' && !r, to = r ? 0 : down ? -MOVES.duck.sink * h.k : h.y * MOVES.jump.rise; this.rise = damp(this.rise, to, down ? MOVES.duck.follow : MOVES.jump.follow, dt); this.wide *= Math.exp(-dt * 6); } this.shook *= Math.exp(-dt * 6); this.punch *= Math.exp(-dt * 8); this.roll *= Math.exp(-dt * 4); this.rush *= Math.exp(-dt * 3); this.push.multiplyScalar(Math.exp(-dt * 8));
    this.go.lerp(hero, 1 - Math.exp(-(high ? 20 : r ? 13 : 9) * dt)); const g = this.go, lift = this.lift = damp(this.lift, r && r.struck >= 0 || !r ? 0.95 : back ? 0.8 : 0.5, 6, dt), up = g.y * (r || g.y > 1.6 ? lift : 0) * ease(this.over * 1.2), c = this.camera, n = this.now, sh = (this.shook + 0.35 * this.rush) * 0.1, a = this.t; this.bank = back ? 0.085 * Math.sin(t * 0.42) + 0.03 * Math.sin(t * 0.97) : 0;
    // never lower than a hand over the floor, never aside from him by more than he can be seen from behind
    c.position.set(g.x * 0.55 - this.push.x + sh * Math.sin(a * 61), Math.max(0.55, n[0] + this.rise + up + this.push.y + sh * Math.sin(a * 53 + 1) + 0.02 * Math.sin(a * 0.9) - 1.75 * this.under * (back ? 0.75 : 1)), -n[1] + g.z * 0.82 + this.push.z + 0.55 * this.punch + 0.5 * this.under);
    // up in the air: near behind him and a little below his head, he is whole in the lower middle and what he strikes stands over him
    const e = ease(this.over), R = MOVES.ride; A.set(g.x * 0.35 + this.side * 1.9, n[2] + this.rise * 0.6 + up * 1.0 + this.push.y * 0.4 + 0.75 * this.under * big, n[3] + g.z); if (e > 0.001) { const near = back ? R.near + 0.4 : R.near; B.set(g.x * 0.6 - this.push.x * 0.4 + sh * 0.6 * Math.sin(a * 61), Math.max(0.6, g.y + R.eye + sh * 0.6 * Math.sin(a * 53 + 1)), g.z - near + 0.25 * this.punch); c.position.lerp(B, e); B.set(g.x * 0.5, g.y + R.look, g.z + 4); A.lerp(B, e); }
    c.up.set(Math.sin(this.bank * 0.6 + this.roll), Math.cos(this.bank * 0.6 + this.roll), 0); c.lookAt(A);
    const fov = n[4] - 1.6 * this.punch + MOVES.duck.wider * this.wide + MOVES.ride.wider * Math.max(this.over * 0.6, this.under) * (back ? 0.5 : 1) + 5 * this.rush + (c.aspect < 1.5 ? (1.5 - c.aspect) * 26 : 0); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  resize(w: number, h: number) { this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix(); }
}
