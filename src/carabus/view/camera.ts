/** The eye straight behind the hero, always; it runs with him to the gate and back. Every step of the beetle shakes it, every blow nudges it; a jump lifts it a little, a squat sinks it (tuning.ts, MOVES). `aside` leaves room for a card. */
import { PerspectiveCamera, Vector3 } from 'three';
import { damp } from '../../comun/load.ts';
import { MOVES } from '../tuning.ts';
import type { BeetleEvent, BeetleView } from '../types.ts';

const RAD = Math.PI / 180;
type Shot = [number, number, number, number, number];
/** Height and distance of the eye, height and depth of what it looks at, field of view; all from where the hero stands. */
const SHOTS: Record<'land' | 'play' | 'strike' | 'finale' | 'friend' | 'won', Shot> = { land: [2.3, 5.6, 2.35, -6, 50], play: [2.95, 6.0, 1.95, -4.4, 48], strike: [2.75, 5.0, 1.65, -3, 47], finale: [2.7, 5.2, 1.9, -3.4, 50], friend: [2.3, 5.6, 2.35, -4, 51], won: [2.2, 5.5, 2.4, -4, 52] };
export class BeetleCamera {
  readonly camera = new PerspectiveCamera(48, 16 / 9, 0.1, 420); private readonly now: Shot = [...SHOTS.land]; private readonly push = new Vector3(); private shook = 0; private punch = 0; private side = 0; private sideTo = 0; private fresh = true; private t = 0; private x = 0; private z = 0; private roll = 0; private rise = 0; private wide = 0; private step = 0;
  snap() { this.fresh = true; this.shook = this.punch = this.roll = this.rise = this.wide = 0; this.push.set(0, 0, 0); }
  aside(on: boolean) { this.sideTo = on ? 1 : 0; }
  onEvent(e: BeetleEvent, v: BeetleView) {
    const kick = (d: number, k: number) => { this.push.x += Math.cos(d * RAD) * k; this.push.y += Math.sin(d * RAD) * k; }, shake = (k: number) => { this.shook = Math.max(this.shook, k); }, b = v.beetle;
    switch (e.type) {
      case 'landing': shake(1.3); this.push.y -= 0.25; break; case 'round': if (e.index) shake(0.3); break; case 'pluck': shake(0.7); break; case 'throw': shake(0.35); break; case 'run': shake(0.5); break;
      case 'pass': if (e.ask === 'charge') { shake(1.2); this.push.x += b.past * 0.25; this.roll += b.past * 0.025; } else if (e.ask !== 'stone') { this.push.x -= b.from * 0.16; this.roll -= b.from * 0.018; shake(0.35); } break;
      case 'land': shake(MOVES.jump.land); this.push.y -= MOVES.jump.dip; break; case 'evade': if (e.answer === 'duck') { this.push.z -= MOVES.duck.push; this.wide = 1; } break;
      case 'reflect': this.punch = 1.2; shake(0.6); this.push.z += 0.16; break; case 'stop': shake(0.5); this.push.z += 0.12; break; case 'bonk': this.punch = 0.8; shake(0.4); break; case 'bounce': shake(1); break; case 'crash': shake(e.final ? 2.4 : 1.6); this.push.z -= 0.3; this.punch = 1; break; case 'jam': case 'dizzy': shake(0.6); break;
      case 'hit': kick(e.degrees, e.last ? 0.2 : 0.12); this.punch = e.last ? 1.4 : 0.9; shake(e.last ? 0.8 : 0.4); break; case 'crack': kick(e.degrees, 0.11); this.punch = e.last ? 1.4 : 0.6; shake(0.35); break; case 'hurt': shake(1.2); this.push.z += 0.3; break;
    }
  }
  update(v: BeetleView, dt: number) {
    this.t += dt; const b = v.beetle, h = v.hero, name = v.state === 'won' ? 'won' : v.scene === 'friend' ? 'friend' : v.scene === 'finale' ? 'finale' : h.z < -0.6 || v.chance ? 'strike' : v.scene === 'intro' && v.round === 0 && v.sceneSince < 1.3 ? 'land' : 'play', s = SHOTS[name], k = this.fresh ? 1 : 1 - Math.exp(-dt * (name === 'strike' ? 5 : 3)); for (let i = 0; i < 5; i++) this.now[i]! += (s[i]! - this.now[i]!) * k;
    this.z = this.fresh ? h.z : damp(this.z, h.z, 11, dt); this.fresh = false;
    // the trembling ground: his gallop
    if ((b.act === 'charge' || b.act === 'away') && v.state === 'play') { this.step += dt * 11; if (this.step > 1) { this.step--; this.shook = Math.max(this.shook, 0.55); } } else if (b.act === 'warn' && b.ask === 'charge') { this.step += dt * 5; if (this.step > 1) { this.step--; this.shook = Math.max(this.shook, 0.22); } }
    this.x = damp(this.x, (v.scene === 'friend' ? h.x * 0.3 : h.x * 0.16) + (h.lean || 0) * 0.1, 6, dt); this.side = damp(this.side, this.sideTo, 4, dt); { const down = h.act === 'duck', to = down ? -MOVES.duck.sink * h.k : h.y * MOVES.jump.rise; this.rise = damp(this.rise, to, down ? MOVES.duck.follow : MOVES.jump.follow, dt); this.wide *= Math.exp(-dt * 6); } this.shook *= Math.exp(-dt * 7); this.punch *= Math.exp(-dt * 9); this.roll *= Math.exp(-dt * 5); this.push.multiplyScalar(Math.exp(-dt * 8));
    const c = this.camera, n = this.now, sh = this.shook * 0.1, a = this.t; c.position.set(this.x + this.push.x + sh * Math.sin(a * 61), n[0] + this.rise + this.push.y + sh * Math.sin(a * 53 + 1) + 0.02 * Math.sin(a * 0.9), this.z + n[1] + this.push.z - 0.14 * this.punch);
    c.lookAt(this.x * 0.7 - this.side * 1.9, n[2] + this.rise * 0.6 + this.push.y * 0.4, this.z + n[3]); c.rotateZ(this.roll); const fov = n[4] - 0.9 * this.punch + MOVES.duck.wider * this.wide + (c.aspect < 1.5 ? (1.5 - c.aspect) * 26 : 0); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  resize(w: number, h: number) { this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix(); }
}
