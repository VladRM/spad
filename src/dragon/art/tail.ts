/**
 * The dragon's tail as a weapon: his own armour plates and fan (the tail of the rig is hidden), much longer. It hangs behind him until he raises it like a club at one side, and then
 * goes across the bridge as a level bar over a ducking head: the tip leads, the rest follows, lower edge 1.55 at the hero (GUIDE.duck.tail and a little), higher everywhere else.
 */
import { Group, InstancedMesh, Matrix4, Vector3, type Object3D } from 'three';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import { GUIDE } from '../../comun/fx/guides.ts';

const N = 26, FROM = 10, OLD = 24, THICK = 0.3;
export interface TailPose { /** which side; 0 = at rest */ side: number; /** drawn back 0..1 */ load: number; /** swept across: tip at x = tipX, 0..1 how much of it is this pose */ sweep: number; tipX: number }
export class Tail {
  readonly root = new Group(); readonly tip = new Vector3(); private readonly meshes: InstancedMesh[] = []; private readonly old: InstancedMesh[] = []; private readonly fan: Object3D | null; private readonly rigFan: Object3D | null; private readonly body: Object3D;
  private readonly c = [0, 1, 2, 3].map(() => new Vector3()); private readonly rest = [0, 1, 2, 3].map(() => new Vector3()); private readonly back = [0, 1, 2, 3].map(() => new Vector3()); private readonly bar = [0, 1, 2, 3].map(() => new Vector3()); private readonly pts = Array.from({ length: N + 1 }, () => new Vector3());
  private readonly M = new Matrix4(); private readonly ZERO = new Matrix4().makeScale(0, 0, 0); private readonly ax = new Vector3(); private readonly ay = new Vector3(); private readonly az = new Vector3(); private readonly mid = new Vector3(); private readonly up = new Vector3(0, 1, 0); private side = 1; private load = 0; private sweep = 0;
  constructor(rig: Object3D) {
    rig.traverse((o) => { const q = o as InstancedMesh; if (q.isInstancedMesh && q.count === OLD) this.old.push(q); });
    for (const q of this.old) { const m = new InstancedMesh(q.geometry, q.material, N); m.castShadow = m.receiveShadow = q.castShadow; m.frustumCulled = false; this.meshes.push(m); this.root.add(m); }
    this.body = rig.getObjectByName('body') ?? rig; this.rigFan = rig.getObjectByName('i_fan') ?? null; this.fan = this.rigFan?.clone(true) ?? null; if (this.fan) { this.fan.scale.setScalar(0.62); this.root.add(this.fan); }
  }
  /** After the rig has moved. */
  update(p: TailPose, t: number, dt: number) {
    for (const q of this.old) { for (let i = FROM; i < OLD; i++) q.setMatrixAt(i, this.ZERO); q.instanceMatrix.needsUpdate = true; } if (this.rigFan) this.rigFan.visible = false;
    const { c, rest, back, bar, pts } = this; if (p.side && this.load < 0.1) this.side = p.side; const s = p.side || this.side; this.load = damp(this.load, p.load, p.load > this.load ? 7 : 3.2, dt); this.sweep = p.sweep > this.sweep ? damp(this.sweep, p.sweep, 30, dt) : damp(this.sweep, p.sweep, 5, dt);
    const hip = c[0]; this.body.updateWorldMatrix(true, false); hip.set(0.1, 0, -0.9).applyMatrix4(this.body.matrixWorld); hip.y = Math.max(0.9, hip.y); const hz = hip.z;
    // at rest: behind him, tip up
    rest[1].set(s * 3.4, 0.5, hz - 2.2); rest[2].set(s * 8.4, -0.4, hz - 1.2); rest[3].set(s * (7.2 + 0.5 * Math.sin(t * 1.1)), 3.6 + 0.35 * Math.sin(t * 1.6), hz + 0.6);
    // drawn back: swings out over the rail towards the hero, level, its tip trembling
    const shake = this.load * 0.12 * Math.sin(t * 31); back[1].set(s * 5.4, 3.6, hz + 0.2); back[2].set(s * 8.4, 3.6, -4.6); back[3].set(s * 4.2, 2.7 + shake, -1.1 + 0.2 * Math.sin(t * 3));
    // across: a level bar, tip first
    const y = GUIDE.duck.tail + THICK + 0.14, x = p.tipX, lag = s * clamp(4.6 + 0.35 * (s * -x), 3.5, 6.5); bar[1].set(s * 6.6, 3.4, hz + 0.4); bar[2].set(x + lag * 1.35, y + 0.25, 0.35); bar[3].set(x, y, -0.35);
    const a = ease(this.load), b = this.sweep; for (let i = 1; i < 4; i++) c[i].copy(rest[i]).lerp(back[i], a).lerp(bar[i], b);
    for (let i = 0; i <= N; i++) { const u = i / N, v = 1 - u; pts[i].set(0, 0, 0).addScaledVector(c[0], v * v * v).addScaledVector(c[1], 3 * v * v * u).addScaledVector(c[2], 3 * v * u * u).addScaledVector(c[3], u * u * u); pts[i].y = Math.max(lerp(0.4, 0.3, u), pts[i].y + (1 - b) * 0.14 * u * Math.sin(t * 2 - u * 6)); }
    for (let i = 0; i < N; i++) { const r = lerp(0.6, THICK * 0.86, Math.min(1, (i / (N - 1)) * 1.35) ** 0.8); this.lay(pts[i], pts[i + 1], this.up); this.M.makeBasis(this.ax, this.ay, this.az).scale(this.mid.set(r, r, pts[i].distanceTo(pts[i + 1]) * 1.14)).setPosition(this.mid.addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5)); for (const m of this.meshes) m.setMatrixAt(i, this.M); }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
    this.tip.copy(pts[N]); if (this.fan) { this.lay(pts[N - 1], pts[N], this.up); this.fan.quaternion.setFromRotationMatrix(this.M.makeBasis(this.ax, this.ay, this.az)); this.fan.position.copy(pts[N]).addScaledVector(this.az, 0.42); }
  }
  private lay(a: Vector3, b: Vector3, back: Vector3) { this.az.subVectors(b, a).normalize(); this.ax.crossVectors(back, this.az).normalize(); this.ay.crossVectors(this.az, this.ax); }
}
