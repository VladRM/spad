/** Behind the hero, in the middle of the bridge; it goes with him, a little late. In STAI it creeps closer, near his edge it rises so that the edge is seen, when he falls it steps back over the cart, at the end it opens wide over the dancing bridge. */
import { PerspectiveCamera, Vector3 } from 'three';
import { ease } from '../../comun/load.ts';
import { slide } from '../../comun/part-game.ts';
import { PLACE } from '../art/look.ts';
import type { DanceView } from '../types.ts';
const FOV = 47;
export class DanceCamera {
  readonly camera = new PerspectiveCamera(FOV, 16 / 9, 0.3, 420); private readonly at = new Vector3(); private readonly look = new Vector3(); private readonly to = new Vector3(); private readonly aim = new Vector3(); private fresh = true; private canvas: HTMLCanvasElement | null = null; private asideOn = false;
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; }
  snap() { this.fresh = true; }
  aside(on: boolean) { this.asideOn = on; if (this.canvas) slide(this.canvas, this.camera, on); }
  resize(w: number, h: number) { const c = this.camera; c.aspect = w / h; c.fov = c.aspect < 1.6 ? Math.min(74, FOV + (1.6 - c.aspect) * 34) : FOV; c.updateProjectionMatrix(); this.aside(this.asideOn); }
  update(v: DanceView, z: number, heroX: number, fell: number, shake: number, t: number, dt: number) {
    const s = v.seg, still = v.mood === 'still', near = ease((0.24 - v.pos) / 0.24), end = s.kind === 'outro' && s.part === 2 && v.state !== 'ready' && s.len > 4 ? ease((v.beat - s.at) / 7) : 0;
    this.to.set(heroX * 0.16, 3.45 + 0.9 * near, z + 7.5 + 0.5 * near); this.aim.set(heroX * 0.1, 2.5 - 0.75 * near, z - 4);
    if (still) { this.to.z -= 0.7; this.to.y += 0.1; this.aim.y -= 0.1; } if (s.kind === 'belly' || v.beetle.down) { this.to.y += 0.4; this.aim.y -= 0.35; }
    if (end) { this.to.y += 1.5 * end; this.to.z += 1.8 * end; this.aim.y += 0.9 * end; } if (fell >= 0) { const k = ease(fell / 0.7); this.to.lerp(_v.set(1.6, 2.3, PLACE.near + 12.5), k); this.aim.lerp(_v.set(0, 0.1, PLACE.near), k); }
    const k = this.fresh ? 1 : 1 - Math.exp(-(fell >= 0 ? 5 : 4.5) * dt); this.fresh = false; this.at.lerp(this.to, k); this.look.lerp(this.aim, k); const q = shake * shake * 0.11, c = this.camera; c.position.copy(this.at); c.position.x += q * Math.sin(t * 61); c.position.y += q * Math.sin(t * 73 + 1) - 0.018 * Math.exp(-(v.beat % 1) * 6) * (still ? 0 : 1); c.lookAt(this.look); c.updateMatrixWorld();
  }
}
const _v = new Vector3();
