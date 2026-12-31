/** The models of titan/props.glb as the game cuts them: every piece must be made of closed shells, and no triangle or cubic unit may get lost. */
// @ts-expect-error the project has no types of node
import { readFileSync } from 'node:fs';
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { prepare, slice, volume } from './slice.ts';

type Gltf = { nodes: { name: string; mesh?: number }[]; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[]; accessors: { bufferView: number; byteOffset?: number; count: number; componentType: number }[]; bufferViews: { byteOffset?: number }[] };
const file = readFileSync(new URL('../../../public/models/joc/titan/props.glb', import.meta.url)), json = file.readUInt32LE(12), gltf = JSON.parse(file.subarray(20, 20 + json).toString()) as Gltf, bin = 28 + json;
function read(node: string): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const p of gltf.meshes[gltf.nodes.find((n) => n.name === node)!.mesh!].primitives) {
    const at = (i: number) => bin + (gltf.bufferViews[gltf.accessors[i].bufferView].byteOffset ?? 0) + (gltf.accessors[i].byteOffset ?? 0), a = p.attributes.POSITION, n = p.attributes.NORMAL, f = gltf.accessors[p.indices], b = pos.length / 3, wide = f.componentType === 5125;
    for (let i = 0; i < gltf.accessors[a].count * 3; i++) { pos.push(file.readFloatLE(at(a) + i * 4)); nor.push(file.readFloatLE(at(n) + i * 4)); }
    for (let i = 0; i < f.count; i++) idx.push(b + (wide ? file.readUInt32LE(at(p.indices) + i * 4) : file.readUInt16LE(at(p.indices) + i * 2)));
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx); return g;
}
/** Edges, seen by place, that have no partner running the other way. */
function torn(g: BufferGeometry) {
  const { weld, index, places } = prepare(g), e = new Map<number, number>();
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) { const a = weld[index[i + k]], b = weld[index[i + (k + 1) % 3]]; if (a !== b) { const key = Math.min(a, b) * places + Math.max(a, b); e.set(key, (e.get(key) ?? 0) + (a < b ? 1 : -1)); } }
  return [...e.values()].filter((n) => n).length;
}
const BUDGET = { mast: 3000, great: 5000, crate: 540, flea: 560, flea_eye: 140, flea_lid: 60, flea_spring_R: 60, flea_foot_R: 30 };

describe('titan/props.glb', () => {
  for (const [name, most] of Object.entries(BUDGET)) it(`${name}: closed, within budget, cut without loss at every angle`, () => {
    const g = read(name), all = volume(g), mid = new Vector3(); expect(g.index!.count / 3).toBeLessThanOrEqual(most); expect(torn(g)).toBe(0); expect(all).toBeGreaterThan(0);
    g.computeBoundingBox(); g.boundingBox!.getCenter(mid);
    const seen = new Set<string>(); let worst = 0;
    for (let d = 0; d < 180; d += 15) for (const lean of [0, 0.25]) for (const off of [0, 0.08]) {
      const a = d * Math.PI / 180, n = new Vector3(-Math.sin(a), Math.cos(a), lean).normalize(), s = slice(g, n, n.dot(mid) + off * g.boundingBox!.max.x)!; expect(s, `${d}`).not.toBeNull();
      const x = volume(s.front), y = volume(s.back); worst = Math.max(worst, Math.abs(x + y - all) / all); if (!lean && !off) seen.add(`${x.toFixed(5)} ${s.front.index!.count}`);
      expect(s.front.index!.count).toBeGreaterThan(s.face.index!.count / 2);
    }
    expect(worst).toBeLessThan(2e-3); if (most > 500) expect(seen.size).toBeGreaterThan(4);
  });
});
