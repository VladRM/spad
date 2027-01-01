/** His fire: the wave that runs before him over the floor, the ball, the breath. All three from the clocks of the rules; their shapes are in flames.ts. */
import { Group, Vector3 } from 'three';
import { clamp, ease, lerp } from '../../comun/fx/glsl.ts';
import { paintJet } from '../../pod/art/jet-look.ts';
import { Halos } from '../../solar/view/fx/blast.ts';
import { Jet } from '../../solar/view/fx/breath.ts';
import type { DawnView } from '../types.ts';
import { COME, type Dragon } from './dragon.ts';
import { Ball, Shine, Skim } from './flames.ts';

const V = new Vector3(), W = new Vector3(), D = new Vector3();
export class Fire {
  readonly root = new Group(); private readonly ball = new Ball(); private readonly jet = new Jet(); private readonly halos = new Halos(16); private readonly wave = new Skim(); private readonly shine = new Shine(); /** where the wave is; NaN: there is none */ waveZ = NaN; readonly ballAt = new Vector3(); private readonly from = new Vector3(0, 6, 20); private flying = false;
  constructor() { paintJet(this.jet, 0.3, 1.1); this.root.add(this.shine.mesh, this.wave.mesh, this.ball.mesh, this.jet.volume.mesh, this.jet.embers, this.halos.mesh); }
  reset() { this.wave.off(); this.ball.off(); this.jet.off(); this.shine.off(); this.flying = false; this.waveZ = NaN; this.halos.begin(); this.halos.end(); }
  warm() { for (const o of this.root.children) o.visible = true; }
  update(v: DawnView, dragon: Dragon, hero: Vector3, thrower: Vector3 | null, t: number, dt: number) {
    const d = v.dragon; this.halos.begin(); this.shine.off();
    // ── the wave: at his feet exactly at the touch
    const l = d.ask === 'skim' ? d.left : d.was === 'skim' ? -d.gone : 9, on = v.part < 2 && l < 2.3 && l > -0.7; this.waveZ = on ? COME * l : NaN;
    if (on) { const k = ease((2.3 - l) / 0.5) * (1 - ease((-l - 0.35) / 0.35)); this.wave.set(this.waveZ, k, t); this.shine.set(0, this.waveZ - 0.5, 4, 3.4, 0.75 * k); for (let i = -1; i < 2; i++) this.halos.add(V.set(i * 2.5, 0.4, this.waveZ), 3.2, 0.32 * k, 0.5); } else this.wave.off();
    // ── between his teeth it gathers
    if (dragon.heat > 0.02) { dragon.mouth(V); this.halos.add(V, 1.2 + 3.2 * dragon.heat, 0.9 * dragon.heat * (0.9 + 0.1 * Math.sin(t * 37)), 0.7); }
    // ── the ball: from his mouth to the shield, and back
    const b = v.ball; if (b.act === 'fly') { if (!this.flying) { this.flying = true; if (thrower) this.from.copy(thrower); else dragon.mouth(this.from); } const all = Math.max(0.2, b.since + b.left), k = clamp(b.since / all); W.set(hero.x, 1.25, hero.z + 0.9); this.ballAt.lerpVectors(this.from, W, k); this.ballAt.y += (v.part === 2 ? 0.8 : 1.1) * Math.sin(Math.PI * k); D.copy(W).sub(this.from).normalize(); this.ball.set(this.ballAt, D, v.part === 2 ? 0.42 : 0.72, Math.min(1.8, 0.6 * this.ballAt.distanceTo(this.from)), false, t); this.halos.add(this.ballAt, 3, 0.55, 0.6); }
    else if (b.act === 'back' && b.since < 0.55) { this.flying = false; if (thrower) V.copy(thrower); else dragon.head(V); const k = clamp(b.since / 0.5); W.set(hero.x, 1.35, hero.z + 0.9); this.ballAt.lerpVectors(W, V, k); D.copy(V).sub(W).normalize(); this.ball.set(this.ballAt, D, 0.75, 5, true, t); this.halos.add(this.ballAt, 3.4, 0.7, 0.7, true); }
    else { this.flying = false; this.ball.off(); }
    // ── the breath: it breaks on the ball of light round his shield
    const j = v.jet, soon = d.ask === 'jet' && d.left < 0.33 ? 0.33 - d.left : j >= 0 ? 0.33 + j : -1; if (soon >= 0 && soon < 1.75) { dragon.mouth(V); const len = Math.max(4, Math.hypot(V.x - hero.x, V.z - hero.z)), dx = (hero.x - V.x) / len, dz = (hero.z - V.z) / len, front = soon * len / 0.33, tail = Math.max(-1, (soon - 1.2) * 60); this.jet.set(V, dx, dz, len, 4, 1.1, front, tail, W.set(hero.x, 0, hero.z), true, v.hero.shield, t, dt); if (front > len && tail < len) this.shine.set(hero.x, hero.z, 4, 4.5, 0.5); this.halos.add(V, 4, 0.7, 0.8); if (v.hero.shield && front > len) this.halos.add(W.set(hero.x, 1.1, hero.z + 1.1), lerp(2, 2.6, Math.sin(t * 40) * 0.5 + 0.5), 0.6, 0.9); } else this.jet.off();
    this.halos.end();
  }
}
