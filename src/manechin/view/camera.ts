/** The eye straight behind the hero, always. It rises a little with a jump and sinks with a squat (tuning.ts, MOVES); otherwise it hardly moves: a nudge along each blow, a push from each arm that rushes by, a little back when the carousel runs. `aside` leaves room for a card. */
import { PerspectiveCamera, Vector3 } from 'three';
import { damp } from '../../comun/load.ts';
import { MOVES } from '../tuning.ts';
import type { DummyEvent, DummyView } from '../types.ts';

const RAD = Math.PI / 180;
type Shot = [number, number, number, number, number];
/** height and distance of the eye, height and depth of what it looks at, field of view */
const SHOTS: Record<'play' | 'whirl' | 'bare' | 'friend' | 'won', Shot> = { play: [2.95, 5.8, 1.82, -4, 47], whirl: [3.0, 6.0, 1.85, -4, 49], bare: [2.6, 5.7, 2.05, -4, 50], friend: [2.4, 5.3, 2.25, -4, 49], won: [2.3, 5.2, 2.3, -4, 50] };
export class DummyCamera {
  readonly camera = new PerspectiveCamera(47, 16 / 9, 0.1, 120); private readonly now: Shot = [...SHOTS.play]; private readonly push = new Vector3(); private shook = 0; private punch = 0; private side = 0; private sideTo = 0; private fresh = true; private t = 0; private x = 0; private roll = 0; private rise = 0; private wide = 0;
  snap() { this.fresh = true; this.shook = this.punch = this.roll = this.rise = this.wide = 0; this.push.set(0, 0, 0); }
  aside(on: boolean) { this.sideTo = on ? 1 : 0; }
  onEvent(e: DummyEvent, v: DummyView) {
    const kick = (d: number, k: number) => { this.push.x += Math.cos(d * RAD) * k; this.push.y += Math.sin(d * RAD) * k; };
    if (e.type === 'pass') { if (e.ask === 'piston') { this.shook = 1; this.push.y -= 0.16; } else { const a = v.arms.find((x) => x.id === e.arm); this.push.x -= (a?.from ?? 1) * 0.16; this.roll -= (a?.from ?? 1) * 0.018; this.shook = Math.max(this.shook, 0.25); } }
    else if (e.type === 'land') { this.shook = Math.max(this.shook, MOVES.jump.land); this.push.y -= MOVES.jump.dip; } else if (e.type === 'evade' && e.answer === 'duck') { this.push.z -= MOVES.duck.push; this.wide = 1; }
    else if (e.type === 'tear') { kick(e.degrees, e.last ? 0.2 : 0.12); this.punch = e.last ? 1.3 : 0.9; this.shook = Math.max(this.shook, e.last ? 0.7 : 0.35); } else if (e.type === 'crack') { kick(e.degrees, 0.11); this.punch = e.last ? 1.4 : 0.6; this.shook = Math.max(this.shook, 0.35); } else if (e.type === 'hurt') { this.shook = e.cost ? 1.2 : 0.7; this.push.z += 0.3; } else if (e.type === 'stuck') this.shook = Math.max(this.shook, 0.3); else if (e.type === 'stop') this.shook = 0.9;
  }
  update(v: DummyView, dt: number) {
    this.t += dt; const s = SHOTS[v.state === 'won' ? 'won' : v.scene === 'friend' || v.scene === 'stop' ? 'friend' : v.scene === 'bare' ? 'bare' : v.robot.whirl > 0.2 ? 'whirl' : 'play'], k = this.fresh ? 1 : 1 - Math.exp(-dt * 2.6), w = v.robot.whirl; this.fresh = false; for (let i = 0; i < 5; i++) this.now[i]! += (s[i]! - this.now[i]!) * k;
    this.x = damp(this.x, v.hero.x * 0.16 + (v.hero.lean || 0) * 0.1, 6, dt); this.side = damp(this.side, this.sideTo, 4, dt); { const h = v.hero, down = h.act === 'duck', to = down ? -MOVES.duck.sink * h.k : h.y * MOVES.jump.rise; this.rise = damp(this.rise, to, down ? MOVES.duck.follow : MOVES.jump.follow, dt); this.wide *= Math.exp(-dt * 6); } this.shook *= Math.exp(-dt * 7); this.punch *= Math.exp(-dt * 9); this.roll *= Math.exp(-dt * 5); this.push.multiplyScalar(Math.exp(-dt * 8));
    const c = this.camera, n = this.now, sh = this.shook * 0.1, a = this.t, sway = 0.05 * w; c.position.set(this.x + this.push.x + sh * Math.sin(a * 61) + sway * Math.sin(a * 2.7), n[0] + this.rise + this.push.y + sh * Math.sin(a * 53 + 1) + 0.02 * Math.sin(a * 0.9), n[1] + this.push.z - 0.14 * this.punch);
    c.lookAt(this.x * 0.7 - this.side * 1.9, n[2] + this.rise * 0.6 + this.push.y * 0.4, n[3]); c.rotateZ(this.roll + 0.008 * w * Math.sin(a * 2.7)); const fov = n[4] - 0.9 * this.punch + MOVES.duck.wider * this.wide + (c.aspect < 1.5 ? (1.5 - c.aspect) * 26 : 0); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  resize(w: number, h: number) { this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix(); }
}
