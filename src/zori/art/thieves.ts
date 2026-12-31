/** The thieves on his back: those of the road (src/drum-nou/art/thief-kin.ts), with a stolen light in their arms. up: the moth hangs over a row of spikes; down: the ladybird sits low, under a taut chain. Struck he spins away over the clouds with stars in his eyes; when the sun is free they all come back and wave. */
import { Group, Quaternion, Euler, Vector3, type Camera } from 'three';
import { clamp, ease } from '../../comun/fx/glsl.ts';
import { Kit, type Frame } from '../../drum-nou/art/cast/kit.ts';
import { Kin, mood } from '../../drum-nou/art/thief-kin.ts';
import type { RoadView } from '../../drum-nou/types.ts';
import { TIME } from '../tuning.ts';
import type { DawnView, ThiefView } from '../types.ts';

type Who = 'ladybird' | 'moth' | 'bumble';
const SIZE = 1.25, MOOD = mood(), E = new Euler(0, 0, 0, 'YXZ'), Q = new Quaternion(), P = new Vector3(), A = new Vector3(), B = new Vector3(), C = new Vector3(), EYE = new Vector3();
export class Thieves {
  readonly root = new Group(); private readonly kit = new Kit(this.root); private kin!: Kin; private readonly f: Frame = { v: null as unknown as RoadView, clock: 0, t: 0, g: 0, dt: 0, hero: new Vector3(), speed: 0, camera: null as unknown as Camera };
  static async make() { const o = new Thieves(); o.kin = new Kin(o.kit, await o.kit.load('drum/cast-hoti')); return o; }
  reset() { this.kit.under.mesh.visible = this.kit.over.mesh.visible = this.kit.orbs.mesh.visible = false; for (const m of this.kit.many) { m.begin(); m.end(); } }
  /** Where he is, also where the blade finds him. */
  static place(o: ThiefView, t: number, out: Vector3) { const z = o.left * TIME.speed + 1.5; return o.ask === 'up' ? out.set(-o.side * 0.75, 3.35 + 1.3 * ease((0.4 - o.left) / 0.4) + 0.12 * Math.sin(t * 4 + o.id), z + 0.6) : out.set(1.45, 0.98 + 0.04 * Math.sin(t * 7 + o.id), z + 1.0); }
  private one(who: Who, p: Vector3, turn: number, roll: number, seed: number, lit: number, kick: number, size = SIZE) {
    const kin = this.kin, f = this.f, c = f.t, w = Math.sin(c * (who === 'moth' ? 13 : 50) + seed); kin.begin(who, f, p, Q.setFromEuler(E.set(-0.1, turn, roll)), size, size, lit, seed); kin.trunk(); kin.face(f, MOOD, EYE);
    for (const s of [-1, 1]) {
      if (who === 'ladybird') { const open = 0.17 + 0.05 * Math.sin(c * 5.2 + seed) + 0.16 * kick; kin.piece('shell', s, 0.04, 0.6, 0.12, -0.62 + 0.25 * kick, -0.3 * open, open, 1); kin.piece('wing', s, 0.34, 0.02, 0.3, 0, -0.3, -0.28 + 0.62 * w, 1.08); } else if (who === 'bumble') kin.piece('wing', s, 0.26, -0.02, 0.36, 0, -0.35, 0.42 + 0.5 * w, 0.92, 1.25); else kin.piece('sail', s, 0.2, 0, 0.26, 0, 0.46 * w - 0.28, 0.1 * w, 1.25);
      for (let i = 0; i < 2; i++) { const g = Math.sin(c * (6 + 25 * kick) + seed + i * 1.9 + s), low = i * 0.16; kin.at(0.17 * s, -0.62 - low, 0.12 + 0.08 * i, A); kin.at((0.34 + 0.02 * g) * s, -0.76 - low + kick * 0.16 * g, 0.1 + 0.12 * i, B); kin.at((0.29 + 0.03 * g) * s, -0.97 - low * 0.8 + kick * 0.16 * g, 0.26 + 0.12 * i, C); kin.limb(A, B, C, 0.72); }
      if (!lit) { const g = Math.sin(c * 14 + s * 1.3 + seed); kin.reach(s, 0.86, 0.1 + 0.3 * g, -0.1, 0.5 + 0.7 * g); }
    }
    if (lit) { kin.hug(kick * c * 40, 0); kin.light(0, f.clock, 1); }
  }
  update(v: DawnView, hero: Vector3, camera: Camera, t: number, dt: number) {
    const f = this.f; f.g = f.dt = dt; f.t = t; f.clock += Math.max(dt, 1e-6); f.camera = camera; f.hero.copy(hero); EYE.set(hero.x, hero.y + 1.4, hero.z); camera.updateMatrixWorld(); this.kit.begin(f);
    if (v.part === 2) for (const o of v.thieves) {
      Thieves.place(o, t, P); if (P.z > 46 || P.z < -6) continue; const x = o.since, near = clamp(1 - (o.left - 0.2) / 1.1); MOOD.alarm = MOOD.laugh = MOOD.wow = 0; MOOD.dizzy = -1; let roll = 0, turn = 0, lit = 1, kick = 0;
      if (o.act === 'hit' || o.act === 'free') { if (o.act === 'hit') { const g = x; if (g > 2.2) continue; const d = o.side; P.set(-d * (0.75 + 5 * g), P.y + 4.4 * g - 1.4 * g * g, 3 + 9 * g); roll = d * g * 9 * Math.exp(-g * 0.5); MOOD.dizzy = g; kick = 1; } else { P.y += 3 * x; P.x -= o.side * 2 * x; MOOD.alarm = 1; } lit = 0; }
      else if (o.act === 'laugh') { MOOD.laugh = 1; P.y += 0.08 * Math.abs(Math.sin(t * 15)); } else { MOOD.alarm = ease(near); kick = near * 0.6; turn = 0.12 * Math.sin(t * 2 + o.id); }
      if (P.z < 1.2 && o.act !== 'hit') continue; this.one(o.ask === 'up' ? 'moth' : 'ladybird', P, turn, roll, o.id, lit, kick);
    }
    if (v.scene === 'friend' || v.state === 'won' && v.part === 2) { const k = ease((v.sceneSince - 0.5) / 1); MOOD.alarm = MOOD.wow = 0; MOOD.dizzy = -1; MOOD.laugh = 1; (['moth', 'ladybird', 'bumble'] as const).forEach((w, i) => this.one(w, P.set([-3.4, -5.4, -7.6][i]! * (2 - k), 3.4 + i * 0.7 + 0.25 * Math.sin(t * 3 + i * 2), 9 + i * 1.5), 0, 0.12 * Math.sin(t * 4 + i), i * 3 + 1, 0, 0.2, 1.1)); }
    this.kit.end();
  }
}
