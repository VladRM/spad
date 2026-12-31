/**
 * Loose things of the arena (blender/act_arena.py -> act/props.glb), made for the effects:
 *   const props = await makeProps(); scene.add(props.root);           // root holds the debris only
 *   const b = props.barrel(); scene.add(b.root); b.set(hazard, hot);  // hot 0..1: how brightly the coil glows
 *   props.burst(x, y, z, { n: 14, power: 1 });  props.update(dt);     // pieces fly, bounce on the floor, shrink away
 * Nothing allocates after making (keep the options object of burst() out of per-frame code). A barrel is 2 draw calls and 900 triangles; the whole debris pool is 6 draw calls while something flies, else 0.
 */
import { CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3, type Object3D } from 'three';
import { bump, clamp01, loadModel } from '../../joc/art/load.ts';
import type { Hazard } from '../types.ts';

type Rolling = Pick<Extract<Hazard, { kind: 'barrel' }>, 'x' | 'z' | 'dir' | 'r' | 'len' | 'spin'>;
export interface Barrel { /** hide it with root.visible */ root: Group; set(h: Rolling, hot?: number): void }
export type Bit = 'glass' | 'shard' | 'coil' | 'plate' | 'gold' | 'nut';
/** glass and shards: a battery; plates and gold: armour; coils and nuts: machines, barrels. */
export const MIX: Record<'battery' | 'armour' | 'barrel', Bit[]> = { battery: ['glass', 'shard', 'glass', 'coil', 'nut', 'plate'], armour: ['plate', 'gold', 'nut'], barrel: ['coil', 'plate', 'nut', 'gold', 'coil'] };
export interface Burst { /** number of pieces, default 12 */ n?: number; /** default 1: about 5 units/s */ power?: number; mix?: Bit[]; /** main direction on the floor (world angle, radians); without it, all around */ dir?: number; size?: number }
export interface ActProps { root: Group; barrel(): Barrel; crate(): Object3D; burst(x: number, y: number, z: number, o?: Burst): void; update(dt: number): void; clear(): void }

const EACH = 28, BITS: Bit[] = ['glass', 'shard', 'coil', 'plate', 'gold', 'nut'], GRAVITY = 15;
/** Numbers kept per piece. */
const X = 0, Y = 1, Z = 2, VX = 3, VY = 4, VZ = 5, SPIN = 6, ANGLE = 7, LIFE = 8, SIZE = 9, AX = 10, AZ = 11, WIDE = 12;

/** Throws the shadow of a barrel: the ribs are not seen in it, 1500 triangles are saved. */
const ROUND = new CylinderGeometry(0.53, 0.53, 3.3, 14).rotateZ(Math.PI / 2), DARK = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });

export default async function makeProps(): Promise<ActProps> {
  const model = await loadModel('act/props'), root = new Group(); root.name = 'debris';
  const meshOf = (name: string): Mesh => { let m: Mesh | null = null; model.part(name).traverse((o) => { if ((o as Mesh).isMesh) m ??= o as Mesh; }); if (!m) throw new Error(`props: "${name}" is empty`); return m; };

  // ── debris: per kind an instanced mesh and a flat array of numbers; the oldest piece is replaced first
  const pool = BITS.map((b) => {
    const src = meshOf(`bit_${b}`), mesh = new InstancedMesh(src.geometry, src.material, EACH);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.visible = false; mesh.count = 0; mesh.castShadow = false; root.add(mesh);
    return { mesh, at: new Float32Array(EACH * WIDE), next: 0, live: 0 };
  });
  const mat = new Matrix4(), pos = new Vector3(), quat = new Quaternion(), axis = new Vector3(), scale = new Vector3();

  return {
    root,
    barrel() {
      const out = new Group(), roll = model.part('barrel').clone(true), light = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      roll.position.set(0, 0, 0); out.add(roll); out.name = 'barrel';
      roll.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; if ((m.material as MeshBasicMaterial).name === 'glow') m.material = light; else m.castShadow = false; });
      const shade = new Mesh(ROUND, DARK); shade.castShadow = true; roll.add(shade);
      return { root: out, set(h, hot = 0.6) {
        out.position.set(h.x, h.r, h.z); out.rotation.y = h.dir; out.scale.set(h.len / 3.4, h.r / 0.55, h.r / 0.55); roll.rotation.x = h.spin;
        light.color.setScalar(0.55 + 0.75 * clamp01(hot));
      } };
    },
    crate() { const c = model.part('crate').clone(true); c.position.set(0, 0, 0); return c; },
    burst(x, y, z, { n = 12, power = 1, mix = MIX.barrel, dir, size = 1 } = {}) {
      for (let i = 0; i < n; i++) {
        const p = pool[BITS.indexOf(mix[i % mix.length])], o = p.next * WIDE, d = p.at, a = dir === undefined ? (i + Math.random()) / n * Math.PI * 2 : dir + (Math.random() - 0.5) * 2, v = power * (2 + Math.random() * 4);
        p.next = (p.next + 1) % EACH;
        d[o + X] = x + Math.sin(a) * 0.2; d[o + Y] = y; d[o + Z] = z + Math.cos(a) * 0.2; d[o + VX] = Math.sin(a) * v; d[o + VZ] = Math.cos(a) * v; d[o + VY] = power * (3 + Math.random() * 4.5);
        d[o + SPIN] = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 11); d[o + ANGLE] = Math.random() * 6.3; d[o + LIFE] = 1.3 + Math.random() * 0.9; d[o + SIZE] = size * (0.75 + Math.random() * 0.7);
        d[o + AX] = Math.cos(a) * 0.9; d[o + AZ] = -Math.sin(a) * 0.9; p.live = 1;
      }
    },
    update(dt) {
      for (const p of pool) {
        if (!p.live) continue;
        const d = p.at; let n = 0;
        for (let o = 0; o < d.length; o += WIDE) {
          if (d[o + LIFE] <= 0) continue;
          d[o + LIFE] -= dt; d[o + VY] -= GRAVITY * dt; d[o + X] += d[o + VX] * dt; d[o + Y] += d[o + VY] * dt; d[o + Z] += d[o + VZ] * dt; d[o + ANGLE] += d[o + SPIN] * dt;
          const s = d[o + SIZE] * clamp01(d[o + LIFE] / 0.3), low = 0.1 * d[o + SIZE];
          if (d[o + Y] < low && d[o + X] * d[o + X] + d[o + Z] * d[o + Z] < 220) { d[o + Y] = low; d[o + VY] = Math.abs(d[o + VY]) * 0.42; d[o + VX] *= 0.62; d[o + VZ] *= 0.62; d[o + SPIN] *= 0.6; }
          axis.set(d[o + AX], 0.43, d[o + AZ]).normalize(); quat.setFromAxisAngle(axis, d[o + ANGLE]);
          p.mesh.setMatrixAt(n++, mat.compose(pos.set(d[o + X], d[o + Y], d[o + Z]), quat, scale.setScalar(Math.max(0.001, s))));
        }
        p.live = n; p.mesh.count = n; p.mesh.visible = n > 0; p.mesh.instanceMatrix.needsUpdate = true;
      }
    },
    clear() { for (const p of pool) { p.at.fill(0); p.live = 0; p.mesh.count = 0; p.mesh.visible = false; } },
  };
}
/** Shape of a pulse for a barrel that is about to be thrown: k 0..1 of the warning. */
export const barrelHot = (k: number, t: number) => clamp01(0.35 + 0.65 * k) * (0.8 + 0.2 * bump((t * 3) % 1));
