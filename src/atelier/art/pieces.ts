/** What the robot is made of (public/models/joc/dummy.glb), taken apart: every piece one closed geometry round its own middle, already in the size it has on the robot. Also the crystals in which they come. */
import { IcosahedronGeometry, SphereGeometry, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Matrix4, Mesh, TorusGeometry, Vector3 } from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { loadModel, type Model } from '../../comun/load.ts';
import { random } from '../../comun/util.ts';
import { prepare } from '../../titan/art/slice.ts';
import { BOX, SCALE } from '../tuning.ts';
import { PIECES, type Piece } from '../types.ts';
import { codeOf, join, tint } from './skin.ts';

/** Node of the model, and how much bigger it is worn: ears and lamp were made for a more distant look. */
const NODE: Record<Exclude<Piece, 'heart'>, [string, number]> = { base: ['base', 1], foot_R: ['foot_R', 1], foot_L: ['foot_L', 1], body: ['body', 1], arm_R: ['arm_R', 1], arm_L: ['arm_L', 1], spring: ['spring', 1], hand_R: ['hand_R', 1], hand_L: ['hand_L', 1], head: ['head', 1], ear_R: ['plate_3', 1.5], ear_L: ['plate_4', 1.5], lamp: ['lamp', 1.25] };
export interface Cast { geometry: BufferGeometry; /** its middle from its joint, on the robot */ at: Vector3 }
export interface Pieces { model: Model; cast: Record<Piece, Cast>; /** simple shell of a piece, for its outline */ hull: Record<Piece, BufferGeometry>; crystal: Record<Piece, BufferGeometry> }

const meshes = (model: Model, name: string) => { const from = model.part(name), out: Mesh[] = []; if ((from as Mesh).isMesh) out.push(from as Mesh); for (const c of from.children) if ((c as Mesh).isMesh && c.userData.piece) out.push(c as Mesh); return out; };
export async function makePieces(): Promise<Pieces> {
  const model = await loadModel('dummy'), cast = {} as Record<Piece, Cast>, crystal = {} as Record<Piece, BufferGeometry>, hull = {} as Record<Piece, BufferGeometry>;
  for (const p of PIECES) {
    if (p === 'heart') { const g = coilHeart(); prepare(g); cast[p] = { geometry: g, at: new Vector3() }; }
    else {
      const [node, big] = NODE[p], list = meshes(model, node).map((m) => ({ g: m.geometry, code: codeOf(m) })); if (p === 'lamp') { const at = new Matrix4().setPosition(model.rest('lens')); for (const m of meshes(model, 'lens')) list.push({ g: m.geometry, code: codeOf(m), m: at } as never); }
      const inner = core(p, list.map((x) => x.g)); if (inner) list.push(inner as never); const g = join(list); g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new Vector3()); g.translate(-c.x, -c.y, -c.z); g.scale(SCALE * big, SCALE * big, SCALE * big); g.computeBoundingBox(); g.computeBoundingSphere(); prepare(g); cast[p] = { geometry: g, at: c.multiplyScalar(SCALE * (p === 'lamp' ? big : 1)) };
    }
    { const a = cast[p].geometry.attributes.position, pts: Vector3[] = []; for (let i = 0; i < a.count; i += 2) pts.push(new Vector3().fromBufferAttribute(a, i)); hull[p] = new ConvexGeometry(pts); }
    prepare(crystal[p] = makeBlock(BOX[p], PIECES.indexOf(p) * 17 + 3));
  }
  return { model, cast, hull, crystal };
}

/** The model is made of thin plates: a crooked blow would open a hollow shell. So the round pieces get a solid core, a little under their skin. */
function core(p: Piece, from: BufferGeometry[]) {
  const wood = p === 'body', size: Partial<Record<Piece, [number, number, number]>> = { hand_R: [0.9, 0.9, 0.9], hand_L: [0.9, 0.9, 0.9], foot_R: [0.86, 0.86, 0.86], foot_L: [0.86, 0.86, 0.86], head: [0.88, 0.88, 0.55], base: [0.88, 0.8, 0.88] }; if (wood) return { g: new CylinderGeometry(0.84, 0.84, 1.4, 14).translate(0, 0.93, 0), code: 1, tint: tint('#7a4426') };
  const k = size[p]; if (!k) return null; const pts: Vector3[] = [], c = new Vector3(), lo = new Vector3(9, 9, 9), hi = new Vector3(-9, -9, -9); for (const g of from) for (let i = 0; i < g.attributes.position.count; i++) { const v = new Vector3().fromBufferAttribute(g.attributes.position, i); if (p === 'head' && (v.y > 1.32 || v.z > 0.5)) continue; pts.push(v); lo.min(v); hi.max(v); } c.lerpVectors(lo, hi, 0.5); for (const v of pts) v.sub(c).set(v.x * k[0], v.y * k[1], v.z * k[2]).add(c); return { g: new ConvexGeometry(pts), code: 1, tint: tint(p === 'head' || p[0] === 'f' ? '#e08a4a' : '#e6dcc8') };
}

/** A rough gem round a box: flat before and behind, chamfered and chipped at the edges. Closed, so that it can be sliced. */
export function makeBlock([a, b, c]: readonly [number, number, number], seed: number): BufferGeometry {
  const rnd = random(seed), pts: Vector3[] = [], j = (x: number) => x * (0.9 + 0.2 * rnd());
  for (const z of [-1, 1]) for (const x of [-1, 1]) for (const y of [-1, 1]) { const u = j(0.3), w = j(0.32); pts.push(new Vector3(x * (a - u * a * 0.95), y * b * j(0.95), z * c * 0.66), new Vector3(x * a * j(0.95), y * (b - w * b * 1.1), z * c * 0.62), new Vector3(x * (a - u * a * 1.15), y * (b - w * b * 1.05), z * c)); }
  for (const x of [-1, 1]) pts.push(new Vector3(x * a * 1.06, b * (rnd() - 0.5) * 0.4, c * 0.1 * (rnd() - 0.5))); for (const y of [-1, 1]) pts.push(new Vector3(a * (rnd() - 0.5) * 0.5, y * b * 1.05, 0));
  const g = new ConvexGeometry(pts), n = g.attributes.position.count, col = new Float32Array(n * 4).fill(1); g.setAttribute('color', new BufferAttribute(col, 4)); if (g.attributes.uv) g.deleteAttribute('uv'); return g;
}

/** A spring wound into the shape of a heart: closed rings threaded on its outline. */
function coilHeart() {
  const list: Parameters<typeof join>[0] = [], dark = tint('#6a6472'), pale = tint('#a49cae'), at = (u: number) => { const s = Math.sin(u); return new Vector3(16 * s * s * s, 13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u) + 2.5, 0).multiplyScalar(0.0205); }, N = 26, X = new Vector3(0, 0, 1);
  for (let i = 0; i < N; i++) { const u = (i + 0.5) / N * Math.PI * 2, p = at(u), q = at(u + 0.02).sub(p).normalize(), m = new Matrix4().lookAt(q, new Vector3(), X).setPosition(p); list.push({ g: new TorusGeometry(0.085, 0.024, 6, 12), code: 0.8, m, tint: i % 2 ? dark : pale }); }
  return join(list);
}

// ───────────────────────── what he throws: closed shells, the crate of planks, the wheel of gold, the spring
export function makeThings(): Record<'crate' | 'wheel' | 'coil' | 'ball', BufferGeometry> {
  const wood = ['#a0643a', '#8a5230', '#b57444'].map(tint), rim = tint('#6e3f24'), gold = tint('#f0b23c'), dull = tint('#c98a35'), steel = tint('#aab0c0'), box = (w: number, h: number, d: number, x: number, y: number, z: number, c: Color, code = 1, rz = 0) => ({ g: new BoxGeometry(w, h, d), code, m: new Matrix4().makeRotationZ(rz).setPosition(x, y, z), tint: c });
  const crate: Parameters<typeof join>[0] = [], S = 0.4; crate.push(box(S * 1.88, S * 1.88, S * 1.88, 0, 0, 0, wood[1]!));
  for (const z of [-1, 1]) { for (const i of [-1, 0, 1]) crate.push(box(S * 0.56, S * 1.9, 0.02, i * S * 0.6, 0, z * S * 0.95, wood[(i + 4) % 3]!)); crate.push(box(S * 2.2, S * 0.2, 0.05, 0, 0, z * S, rim, 1, z * 0.78)); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { crate.push(box(S * 2, S * 0.3, S * 0.3, 0, a * S * 0.88, b * S * 0.88, rim), box(S * 0.3, S * 2, S * 0.3, a * S * 0.88, 0, b * S * 0.88, rim), box(S * 0.3, S * 0.3, S * 2, a * S * 0.88, b * S * 0.88, 0, rim)); for (const c of [-1, 1]) crate.push(box(S * 0.38, S * 0.38, S * 0.38, a * S * 0.9, b * S * 0.9, c * S * 0.9, gold, 0.8)); }
  const flat = new Matrix4().makeRotationX(Math.PI / 2), wheel: Parameters<typeof join>[0] = [{ g: new CylinderGeometry(0.4, 0.4, 0.2, 20), code: 0.8, m: flat, tint: gold }, { g: new CylinderGeometry(0.15, 0.15, 0.3, 12), code: 0.8, m: flat, tint: dull }, { g: new TorusGeometry(0.3, 0.035, 6, 20), code: 0.8, m: new Matrix4().setPosition(0, 0, 0.1), tint: dull }];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; wheel.push(box(0.2, 0.17, 0.19, Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0, gold, 0.8, a)); }
  const coil: Parameters<typeof join>[0] = []; for (let i = 0; i < 7; i++) coil.push({ g: new TorusGeometry(0.24, 0.055, 7, 18), code: 0.8, m: new Matrix4().makeRotationX(Math.PI / 2 + 0.22).setPosition(0, (i - 3) * 0.135, 0), tint: i === 0 || i === 6 ? gold : steel });
  // what can be sent back is a ball, the only round and shining thing he throws: dark blue, so that the white line reads on it, with studs in the light of the sword
  const ball: Parameters<typeof join>[0] = [{ g: new SphereGeometry(0.47, 22, 16), code: 0.8, tint: tint('#1f4f86') }], ico = new IcosahedronGeometry(0.44).attributes.position, spots = new Set<string>(); for (let i = 0; i < ico.count; i++) { const at = new Vector3().fromBufferAttribute(ico, i), key = at.toArray().map((x) => x.toFixed(2)).join(); if (spots.has(key)) continue; spots.add(key); ball.push({ g: new SphereGeometry(0.115, 10, 8), code: 0.1, m: new Matrix4().setPosition(at), tint: tint('#25c4ff') }); }
  const out = { ball: join(ball), crate: join(crate), wheel: join(wheel), coil: join(coil) }; for (const g of Object.values(out)) { g.computeBoundingSphere(); prepare(g); } return out;
}
/** His flower pot: what must not be cut. */
export function makePot() {
  const clay = tint('#c8683c'), dark = tint('#a04e2a'), leaf = tint('#4f9a52'), pink = tint('#ff9ec4'), list: Parameters<typeof join>[0] = [{ g: new CylinderGeometry(0.34, 0.24, 0.42, 14), code: 1, m: new Matrix4().setPosition(0, -0.35, 0), tint: clay }, { g: new CylinderGeometry(0.39, 0.39, 0.12, 14), code: 1, m: new Matrix4().setPosition(0, -0.12, 0), tint: dark }, { g: new CylinderGeometry(0.035, 0.035, 0.5, 6), code: 1, m: new Matrix4().setPosition(0, 0.15, 0), tint: leaf }, { g: new CylinderGeometry(0.11, 0.11, 0.1, 10), code: 1, m: new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.46, 0.03), tint: tint('#ffd45a') }];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; list.push({ g: new CylinderGeometry(0.11, 0.08, 0.05, 8), code: 1, m: new Matrix4().makeRotationX(Math.PI / 2).setPosition(Math.cos(a) * 0.17, 0.46 + Math.sin(a) * 0.17, 0), tint: pink }); }
  for (const s of [-1, 1]) list.push({ g: new BoxGeometry(0.28, 0.05, 0.14), code: 1, m: new Matrix4().makeRotationZ(s * 0.6).setPosition(s * 0.13, 0.12, 0), tint: leaf });
  const g = join(list); prepare(g); return g;
}
