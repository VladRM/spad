/**
 * The young dragon that carries him: the body of the great one (src/solar/art/dragon-rig.ts) a third of its size, with a bigger head, in violet and teal (mount-coat.ts). He is seen from behind, so back, wings and tail do the talking:
 *   glide   wings wide, a slow beat now and then     flap   one deep beat for every flap of the rules     dive   wings drawn in, neck long, he points down     bank   he rolls into the curve, the inner wing lower, his tail swings out
 *   near a wall the wings on that side are drawn up, so that they pass where the rules let him pass
 * The rig works in a place of its own (it thinks in world units and knows a floor); `frame` carries it into the picture, his back under the feet of the hero. `deck` = where one stands on him.
 */
import { Group, Matrix4, Quaternion, Vector3, type InstancedMesh, type Mesh, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import { def, I, makeRig, N, type Rig, type Want } from '../../solar/art/dragon-rig.ts';
import { AHEAD, live, toward } from '../../pod/art/flyer-poses.ts';
import type { FlightEvent, FlightView } from '../types.ts';
import { LIFT, type Air, type Part } from '../view/part.ts';
import { Coat } from './mount-coat.ts';

/** Size against the great one. Where the rig stands in its own place. */
const SIZE = 0.3, HIGH = 9;
/** His back lies so far under the point of the rules (the middle of both). */
export const BACK = 0.42;
const GLIDE = def(AHEAD, { bp: 1.12, cp: 0.08, hx: 0, hy: 0.55, hz: 2.6, hp: 0.0, look: 0, nx: 0, ny: 0.9, nz: 0.6, jaw: 0.12, lid: 0.12, low: 0, brow: -0.1, rx: 1.5, ry: 0.9, rz: 1.6, rp: 0.8, rk: 0.6, lx: -1.5, ly: 0.9, lz: 1.6, lp: 0.8, lk: 0.6,
  uR: 0.42, fR: 0.22, sR: 0.02, pR: -0.25, uL: 0.42, fL: 0.22, sL: 0.02, pL: -0.25, tR: -1.1, tL: -1.1, Ax: 0, Ay: 1.5, Az: -3.0, Bx: 0, By: 1.2, Bz: -5.0, Cx: 0, Cy: 1.4, Cz: -7.4, wag: 0.8, sun: 0.4, mouth: 0.1 });
const DIVE = def(GLIDE, { bp: 1.22, hy: 0.2, hz: 3.0, uR: 0.62, fR: 0.0, oR: 0.3, sR: -0.85, uL: 0.62, fL: 0.0, oL: 0.3, sL: -0.85, tR: -1.35, tL: -1.35, By: 1.5, Cy: 1.7, Cz: -8, wag: 0.4, brow: 0.25, lid: 0.3 });
const CLIMB = def(GLIDE, { bp: 0.92, hy: 0.9, hz: 2.2, Cy: 0.2, By: 0.7 });
const SORE = def(GLIDE, { hx: 0.7, hy: 1.0, hz: 1.8, jaw: 0.7, lid: 0.55, brow: -0.35, cr: 0.2, uR: 1.1, uL: 0.8, fR: 0.9, fL: 0.5 });
const CHEER = def(GLIDE, { bp: 0.7, hy: 1.4, hz: 1.7, hp: -0.4, jaw: 0.8, lid: 0.5, uR: 0.9, uL: 0.9, fR: 0.7, fL: 0.7 });
/** Joints that never move against the plate beside them are drawn with it (as src/pod/art/flyer.ts). */
export function slim(root: Object3D) {
  const all: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh) all.push(o as Mesh); }); const name = (m: Mesh) => (m.material as { name: string }).name, join = (a?: Mesh, b?: Mesh) => { if (!a || !b) return; const g = mergeGeometries([a.geometry, b.geometry]); if (g) { a.geometry = g; b.removeFromParent(); } };
  for (const k of ['i_seg', 'i_sleeve']) join(all.find((m) => name(m) === `dragon_paint_${k}`), all.find((m) => name(m) === `dragon_joint_${k}`));
  join(all.find((m) => m.parent?.name === 'head' && name(m) === 'dragon_paint' && m.name === 'head_1'), all.find((m) => m.parent?.name === 'head' && name(m) === 'dragon_joint'));
  for (const k of ['R', 'L']) { const b = all.find((m) => m.name === `piece_5_${k}`), a = all.find((m) => m.name === `thigh_${k}_1`); if (a && b && name(a) === name(b)) { b.updateMatrix(); const g = b.geometry.clone().applyMatrix4(b.matrix); b.geometry = g; join(a, b); } }
}
const V = new Vector3(), W = new Vector3(), M = new Matrix4(), Q = new Quaternion(), ONE = new Vector3(1, 1, 1);

export class Mount implements Part {
  readonly root = new Group(); /** where one stands on him, turned as he is turned (his axes: +z ahead, +x left on the screen) */ readonly deck = new Matrix4(); readonly head = new Vector3(); /** 0..1 how folded the wings are */ fold = 0;
  private readonly p = new Float64Array(N); private readonly coat: Coat; private readonly chest: Object3D; private phase = 0; private beat = 0; private dive = 0; private bank = 0; private climb = 0; private sore = 0; private glad = 0; private pitch = 0; private readonly room = { R: 0, L: 0 }; private first = true; private roll = 0; private spin = 0; private readonly saddle = new Vector3();
  private readonly want: Want = { x: 0, y: HIGH, z: 0, yaw: 0, tip: { R: new Vector3(), L: new Vector3() }, tipOn: { R: 0, L: 0 }, stand: { hands: { R: false, L: false }, feet: false }, look: new Vector3(0, HIGH, 40), mouth: new Vector3(), mouthOn: 0, tail: { on: 0, turn: () => Math.PI, far: 8.4, y: 5, lift: 0, arch: 0.5 }, intake: 0, hot: { R: 0, L: 0 }, cell: { R: 1, L: 1 }, call: { R: 0, L: 0 }, torn: { R: false, L: false }, open: 0, core: 0, stiff: 1.6 };
  constructor(private readonly rig: Rig) {
    this.root.name = 'mount'; this.root.matrixAutoUpdate = false; slim(rig.root); this.coat = new Coat(rig.root); this.coat.seal(); this.root.add(rig.root); this.chest = rig.root.getObjectByName('chest')!;
    rig.root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const n = (m.material as { name: string }).name; if (/dragon_(gold|cells|cracks|flame)$/.test(n)) m.visible = false; m.castShadow = /i_seg|dragon_body/.test(n); if ((m as InstancedMesh).isInstancedMesh && /web/.test(n)) m.castShadow = false; });
    for (const [n, k] of [['head', 1.34], ['hand_R', 0.8], ['hand_L', 0.8], ['foot_R', 0.85], ['foot_L', 0.85]] as const) rig.root.getObjectByName(n)?.scale.multiplyScalar(k);
  }
  reset() { this.first = true; this.rig.reset(); this.phase = this.beat = this.sore = this.glad = this.spin = 0; }
  onEvent(e: FlightEvent) { if (e.type === 'flap') this.beat = 1; else if (e.type === 'hurt' || e.type === 'bump') { this.sore = 1; this.rig.jolt.roll.hit(0, 3); this.rig.jolt.pitch.hit(0, -2); } else if (e.type === 'pass' || e.type === 'join') this.glad = 1; else if (e.type === 'near') this.spin = 1; }
  update(v: FlightView, a: Air, dt: number) {
    const f = v.flyer, p = this.p, t = a.t, quick = this.first, D = (x: number, to: number, r: number) => quick ? to : damp(x, to, r, dt), falling = v.chapter === 2;
    // how much room there is on each side, so that no wing goes through a wall
    let R = 0, L = 0; for (const b of v.blocks) { if (b.kind === 'rubble' && b.broken !== undefined || b.kind === 'falling' && b.tip < 0.5) continue; const d = b.z - f.z; if (d > b.hz + 7 || d < -b.hz - 1.5) continue; if (b.kind === 'arm' || b.kind === 'gear' || b.kind === 'tail') { R = Math.max(R, 0.6); L = Math.max(L, 0.6); continue; } if (b.kind === 'arch' || b.kind === 'floor') { if (b.broken !== undefined) continue; if (Math.abs(f.y - b.y) < b.hy) { L = Math.max(L, 1 - (b.x + b.hx - f.x - 1.4) / 2); R = Math.max(R, 1 - (f.x - b.x + b.hx - 1.4) / 2); } continue; } if (Math.abs(f.y - b.y) > b.hy + 1.2) continue; const gap = Math.abs(b.x - f.x) - b.hx; const k = 1 - (gap - 0.9) / 2; if (b.x > f.x) L = Math.max(L, k); else R = Math.max(R, k); }
    this.room.L = D(this.room.L, clamp(L), 9); this.room.R = D(this.room.R, clamp(R), 9);
    this.dive = D(this.dive, falling ? Math.max(FOLD[v.stretch ?? 'floors'], f.dive) : f.dive, v.stretch === 'rise' ? 3 : 8); this.bank = D(this.bank, f.bank, 7); this.climb = D(this.climb, clamp(f.vy / 9, -1, 1), 7); this.sore = Math.max(0, this.sore - dt * 1.5); this.glad = Math.max(0, this.glad - dt * 0.9); this.spin = Math.max(0, this.spin - dt * 2); this.beat = Math.max(0, this.beat - dt / 0.55);
    const dive = ease(this.dive); this.fold = dive; p.set(GLIDE); toward(p, CLIMB, Math.max(0, this.climb) * 0.8); toward(p, SORE, ease(this.sore)); toward(p, DIVE, dive); if (v.chapter !== 2) toward(p, CHEER, 0.5 * ease(this.glad)); live(p, t, 0.35);
    // wings: a slow beat for himself, a deep one when he is asked for it
    const calm = (1 - dive) * (v.scene > 0 && v.scene < 1 && v.chapter === 0 ? 1 : 0.42 + 0.3 * Math.max(0, this.climb)); this.phase += dt * lerp(5.6, 9, Math.max(this.beat, 0)); const s = Math.sin(this.phase + 0.45 * Math.sin(this.phase)), w = this.beat, down = w > 0 ? Math.sin((1 - w) * Math.PI * 1.5) * (w > 0.33 ? 1 : 1) : 0;      // down hard, then up again
    const arm = 0.42 * s * calm * (1 - w) - 0.95 * down * w ** 0.3, tip = 0.34 * Math.sin(this.phase - 0.95) * calm * (1 - w) - 0.7 * Math.sin((1 - w) * Math.PI * 1.5 - 0.7) * (w > 0 ? w ** 0.3 : 0); p[I.uR] += arm; p[I.uL] += arm; p[I.fR] += tip; p[I.fL] += tip; p[I.Y] -= 0.3 * s * calm - 0.5 * down * w;
    // R is +x of the figure: LEFT on the screen
    const lift = (side: 'R' | 'L', k: number) => { const u = side === 'R' ? I.uR : I.uL, g = side === 'R' ? I.fR : I.fL, o = side === 'R' ? I.oR : I.oL, sw = side === 'R' ? I.sR : I.sL; p[u] += (1.18 - p[u]) * k; p[g] += (0.75 - p[g]) * k; p[o] += (0.72 - p[o]) * k; p[sw] += (-0.5 - p[sw]) * k; }; lift('R', this.room.L * (1 - dive * 0.6)); lift('L', this.room.R * (1 - dive * 0.6));
    const b = this.bank; p[I.uR] += 0.22 * b; p[I.uL] -= 0.22 * b; p[I.hx] -= 0.9 * b; p[I.hw] -= 0.3 * b; p[I.Bx] += 1.1 * b; p[I.Cx] += 2.6 * b; p[I.Cy] -= 0.9 * this.climb; p[I.br] += 0.12 * b;
    this.rig.update(p, this.want, t, dt); this.first = false;
    // ── into the picture: his back under the feet, turned about it
    const wild = this.sore > 0 ? this.sore * 0.25 * Math.sin(t * 34) : 0, tilt = falling ? 0.18 - 0.1 * this.climb : -0.24 * this.climb + 0.2 * dive * (this.climb < 0 ? 1 : 0.3); this.roll = D(this.roll, b * 0.5, 9); this.pitch = D(this.pitch, tilt, 9); this.chest.updateWorldMatrix(true, false);
    // the point between his shoulders, as the pose has it: taken steadily, so that the hero rides on the beat but is not shaken
    V.set(0, HIGH + 3.95, 0.35); this.saddle.copy(V); Q.setFromAxisAngle(W.set(0, 0, 1), this.roll + wild); M.makeRotationFromQuaternion(Q); const turn = Q2.setFromAxisAngle(W.set(1, 0, 0), this.pitch); Q.multiply(turn); Q.premultiply(Q2.setFromAxisAngle(W.set(0, 1, 0), -b * 0.22));
    const bob = (-0.06 * s * calm + 0.16 * down * w) * (1 - dive); W.set(f.x, f.y + LIFT - BACK + bob, f.z); this.deck.compose(W, Q, ONE); const r = this.root; r.matrix.copy(this.deck).multiply(M.makeScale(SIZE, SIZE, SIZE)).multiply(M.makeTranslation(-V.x, -V.y, -V.z)); r.matrixWorldNeedsUpdate = true; r.updateMatrixWorld(true);
    this.rig.chest(V); this.coat.update(V, this.rig.mouth(W), 0.35, t); this.rig.head(this.head);
  }
}
/** Down the tower his wings are laid back, more or less; on the way up they are wide. */
const Q2 = new Quaternion(), FOLD = { floors: 0.6, fight: 0.3, clock: 0.55, dive: 0.9, rise: 0 } as const;
export const makeMount = async () => new Mount(await makeRig());
