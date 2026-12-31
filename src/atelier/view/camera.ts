/** The eye behind the hero, in the middle. It hardly moves: a nudge along each blow, nearer when the robot wakes and kneels, back and up when the lamps come on. `aside` leaves room for a card. */
import { PerspectiveCamera, Vector3 } from 'three';
import { damp } from '../../comun/load.ts';
import type { AtelierEvent, AtelierView } from '../types.ts';

const RAD = Math.PI / 180;
type Shot = [number, number, number, number, number, number, number];
/** eye, target, field of view */
const SHOTS: Record<'work' | 'wake' | 'game' | 'heart' | 'spark' | 'light' | 'won', Shot> = {
  work: [0, 2.75, 5.0, 0, 2.18, -3.4, 47], wake: [0.35, 2.7, 4.2, 1.7, 2.3, -6, 44], game: [0, 2.8, 5.0, 0, 2.15, -4, 47], heart: [0, 2.75, 4.7, 0, 2.2, -4, 45], spark: [0, 2.6, 4.9, 0, 2.25, -4, 47], light: [0, 2.5, 5.2, 0, 2.6, -6, 51], won: [0, 2.2, 3.6, 0, 2.3, -5, 48],
};
export class AtelierCamera {
  readonly camera = new PerspectiveCamera(47, 16 / 9, 0.1, 400); private readonly now: Shot = [...SHOTS.work]; private readonly push = new Vector3(); private shook = 0; private side = 0; private sideTo = 0; private fresh = true; private t = 0; private punch = 0; private won = 0;
  snap() { this.fresh = true; this.won = 0; this.shook = this.punch = 0; this.push.set(0, 0, 0); }
  aside(on: boolean) { this.sideTo = on ? 1 : 0; }
  onEvent(e: AtelierEvent) {
    const kick = (d: number, k: number) => { this.push.x += Math.cos(d * RAD) * k; this.push.y += Math.sin(d * RAD) * k; };
    if (e.type === 'cut' && e.by === 'you') { kick(e.degrees, e.nth === e.of ? 0.1 : 0.06); this.punch = e.nth === e.of ? 1 : 0.5; } else if (e.type === 'snip') { kick(e.degrees, 0.08); this.punch = 0.6; } else if (e.type === 'hurt') { this.shook = 1; this.push.z += 0.25; } else if (e.type === 'spark') this.shook = 0.5; else if (e.type === 'bonk') this.shook = 0.35; else if (e.type === 'slip') kick(e.degrees, 0.03);
  }
  update(v: AtelierView, robotSide: number, dt: number) {
    this.t += dt; const s = SHOTS[v.state === 'won' && v.part === 2 ? 'light' : v.scene], mirror = v.scene === 'wake' ? robotSide : 1, k = this.fresh ? 1 : 1 - Math.exp(-dt * (v.scene === 'light' ? 1.6 : 3.2)); this.fresh = false;
    for (let i = 0; i < 7; i++) { const goal = s[i]! * (i === 0 || i === 3 ? mirror : 1); this.now[i]! += (goal - this.now[i]!) * k; }
    this.side = damp(this.side, this.sideTo, 4, dt); this.shook *= Math.exp(-dt * 7); this.punch *= Math.exp(-dt * 9); this.push.multiplyScalar(Math.exp(-dt * 8));
    const c = this.camera, n = this.now, sh = this.shook * 0.09, a = this.t; c.position.set(n[0] + this.push.x + sh * Math.sin(a * 61) + 0.03 * Math.sin(a * 0.5) + (v.hero.lean || 0) * 0.12, n[1] + this.push.y + sh * Math.sin(a * 53 + 1), n[2] + this.push.z - 0.12 * this.punch);
    this.won = damp(this.won, v.state === 'won' && v.part === 2 ? 1 : 0, 3, dt); c.lookAt(n[3] + (v.robot.x + 2.7 - n[3]) * this.won - this.side * (1 - this.won) * 0.6, n[4] + this.push.y * 0.4, n[5]); const fov = n[6] - 0.8 * this.punch + (c.aspect < 1.5 ? (1.5 - c.aspect) * 26 : 0); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
  }
  resize(w: number, h: number) { this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix(); }
}
