/** The paving stone he tears out: a chamfered lump with a slab side, and the pieces it breaks into. */
import { Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { srgb } from '../../comun/load.ts';
import { dice, Mason } from '../../dans/art/look.ts';
import { STONE } from '../tuning.ts';
import type { BeetleView } from '../types.ts';

export class StoneRig {
  readonly root = new Group(); private readonly rock: Mesh; private readonly bits: { m: Mesh; v: Vector3; w: Vector3 }[] = []; private broke = false; private at = 9;
  constructor() {
    const r = dice(9), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#ff9a3a', emissiveIntensity: 0.16 }), c = srgb('#efe0dc'), d = srgb('#cdb6c0'), s = STONE.size, M = new Mason(); M.block(0, 0, 0, s * 2.1, s * 1.5, s * 1.8, s * 0.42, c); M.block(s * 0.35, s * 0.25, s * 0.2, s * 1.5, s * 1.5, s * 1.4, s * 0.4, d); this.rock = new Mesh(M.build(), mat); this.rock.castShadow = true; this.root.add(this.rock);
    for (let i = 0; i < 8; i++) { const b = new Mason(), q = 0.12 + 0.14 * r(); b.block(0, 0, 0, q * 1.7, q * 1.2, q * 1.4, q * 0.35, i % 2 ? c : d); const m = new Mesh(b.build(), mat); m.castShadow = true; m.visible = false; this.root.add(m); this.bits.push({ m, v: new Vector3(), w: new Vector3() }); }
  }
  reset() { this.broke = false; this.at = 9; this.rock.visible = false; for (const b of this.bits) b.m.visible = false; }
  /** hands: where he holds it. */
  update(v: BeetleView, hands: Vector3, dt: number) {
    const s = v.stone, r = this.rock, on = s.act === 'held' || s.act === 'come' || s.act === 'back'; r.visible = on; if (on) this.broke = false;
    if (s.act === 'held') { r.position.copy(hands); r.position.y += 0.75; r.position.z += 0.25; r.position.lerp(_.set(s.hole.x, 0.1, s.hole.z), Math.max(0, 1 - s.k * 1.5)); r.rotation.set(0.3 * (1 - s.k), 0.4, 0.2); }
    else if (on) { r.position.set(s.x, s.y, s.z); const w = s.act === 'back' ? -17 : 7; r.rotateX(w * dt); r.rotateY(3 * dt); }
    if (s.act === 'fall' && !this.broke) { this.broke = true; this.at = 0; for (const b of this.bits) { b.m.visible = true; b.m.position.set(s.x, s.y, s.z); b.v.set(Math.random() * 7 - 3.5, 2 + Math.random() * 3.5, (Math.random() - 0.3) * 4); b.w.set(Math.random() * 16 - 8, Math.random() * 16 - 8, 0); } }
    if ((this.at += dt) < 2.4) for (const b of this.bits) { const p = b.m.position; b.v.y -= 14 * dt; p.addScaledVector(b.v, dt); if (p.y < 0.1) { p.y = 0.1; b.v.y *= -0.35; b.v.x *= 0.6; b.v.z *= 0.6; b.w.multiplyScalar(0.55); } const l = b.w.length(); if (l > 0.2) b.m.quaternion.premultiply(q.setFromAxisAngle(_.copy(b.w).divideScalar(l), l * dt)); b.m.scale.setScalar(Math.min(1, (2.4 - this.at) * 3)); } else for (const b of this.bits) b.m.visible = false;
  }
  get place() { return this.rock.position; }
}
const _ = new Vector3(), q = new Quaternion();
