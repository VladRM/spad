/**
 * The young dragon that carries him: the body of the great one (src/solar/art/dragon-rig.ts) a third of its size, with a bigger head, in violet and teal (mount-coat.ts). He is seen from behind, so back, wings and tail do the talking:
 *   float   wings wide, a slow beat     flap   one deep beat for every flap of the rules     duck   wings drawn in, he sinks     bank   he rolls into the curve, the inner wing lower, his tail swings out
 * Copy of src/zbor/art/mount.ts without its tower and walls; here he hovers before the great one, a little upright, so that his back is seen from above (the eye of this fight stands level with him).
 * The rig works in a place of its own; `frame` carries it into the picture, his back under the feet of the hero. `deck` = where one stands on him.
 */
import { Group, Matrix4, Quaternion, Vector3, type InstancedMesh, type Mesh, type SkinnedMesh, type Object3D } from 'three';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import { def, I, makeRig, N, type Rig, type Want } from '../../solar/art/dragon-rig.ts';
import { AHEAD, live, toward } from '../../pod/art/flyer-poses.ts';
import { slim } from '../../zbor/art/mount.ts';
import { Coat } from '../../zbor/art/mount-coat.ts';
import type { EclipseEvent, EclipseView } from '../types.ts';
import { at, HERO_Z } from './plate.ts';
import type { Air } from '../view/part.ts';

/** Size against the great one. Where the rig stands in its own place. */
const SIZE = 0.3, HIGH = 9;
/** His back lies so far under the point of the rules (on the plate). He holds himself so much upright. */
const BACK = 1.0, UPRIGHT = 0.3;
const GLIDE = def(AHEAD, { bp: 1.12, cp: 0.08, hx: 3.3, hy: 1.7, hz: 1.7, hp: -0.1, hw: 0.95, look: 0, nx: 1.8, ny: 1.0, nz: 0.4, jaw: 0.12, lid: 0.12, low: 0, brow: -0.1, rx: 1.5, ry: 0.9, rz: 1.6, rp: 0.8, rk: 0.6, lx: -1.5, ly: 0.9, lz: 1.6, lp: 0.8, lk: 0.6,
  uR: 0.42, fR: 0.22, sR: 0.02, pR: -0.25, uL: 0.42, fL: 0.22, sL: 0.02, pL: -0.25, tR: -1.1, tL: -1.1, Ax: 0, Ay: 1.5, Az: -3.0, Bx: 0, By: 1.2, Bz: -5.0, Cx: 0, Cy: 1.4, Cz: -7.4, wag: 0.8, sun: 0.4, mouth: 0.1 });
const DIVE = def(GLIDE, { bp: 1.22, hy: 0.8, hz: 2.4, uR: 0.62, fR: 0.0, oR: 0.3, sR: -0.85, uL: 0.62, fL: 0.0, oL: 0.3, sL: -0.85, tR: -1.35, tL: -1.35, By: 1.5, Cy: 1.7, Cz: -8, wag: 0.4, brow: 0.25, lid: 0.3 });
const CLIMB = def(GLIDE, { bp: 0.92, hy: 1.7, hz: 1.7, Cy: 0.2, By: 0.7 });
const SORE = def(GLIDE, { hx: 3.4, hy: 1.6, hz: 1.8, jaw: 0.7, lid: 0.55, brow: -0.35, cr: 0.2, uR: 1.1, uL: 0.8, fR: 0.9, fL: 0.5 });
const CHEER = def(GLIDE, { bp: 0.7, hy: 1.4, hz: 1.7, hp: -0.4, jaw: 0.8, lid: 0.5, uR: 0.9, uL: 0.9, fR: 0.7, fL: 0.7 });
const V = new Vector3(), W = new Vector3(), M = new Matrix4(), Q = new Quaternion(), ONE = new Vector3(1, 1, 1);

export class Mount {
  readonly root = new Group(); /** where one stands on him, turned as he is turned (his axes: +z ahead, +x left on the screen) */ readonly deck = new Matrix4(); readonly head = new Vector3(); /** 0..1 how folded the wings are */ fold = 0;
  private readonly p = new Float64Array(N); private readonly coat: Coat; private readonly chest: Object3D; private phase = 0; private beat = 0; private dive = 0; private bank = 0; private climb = 0; private sore = 0; private glad = 0; private pitch = 0; private first = true; private roll = 0; private readonly saddle = new Vector3();
  private readonly want: Want = { x: 0, y: HIGH, z: 0, yaw: 0, tip: { R: new Vector3(), L: new Vector3() }, tipOn: { R: 0, L: 0 }, stand: { hands: { R: false, L: false }, feet: false }, look: new Vector3(0, HIGH, 40), mouth: new Vector3(), mouthOn: 0, tail: { on: 0, turn: () => Math.PI, far: 8.4, y: 5, lift: 0, arch: 0.5 }, intake: 0, hot: { R: 0, L: 0 }, cell: { R: 1, L: 1 }, call: { R: 0, L: 0 }, torn: { R: false, L: false }, open: 0, core: 0, stiff: 1.6 };
  constructor(private readonly rig: Rig) {
    this.root.name = 'mount'; this.root.matrixAutoUpdate = false; slim(rig.root); this.coat = new Coat(rig.root); this.coat.u.cSun.value.set(0.12, 0.34, -1).normalize(); this.coat.seal(); rig.root.traverse((o) => { const s = o as SkinnedMesh; if (s.isSkinnedMesh) s.bindMode = 'attached'; });  // the place of this root counts once only
    this.root.add(rig.root); this.chest = rig.root.getObjectByName('chest')!;
    rig.root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const n = (m.material as { name: string }).name; if (/dragon_(gold|cells|cracks|flame)$/.test(n)) m.visible = false; m.castShadow = /i_seg|dragon_body/.test(n); if ((m as InstancedMesh).isInstancedMesh && /web/.test(n)) m.castShadow = false; });
    for (const [n, k] of [['head', 1.34], ['hand_R', 0.8], ['hand_L', 0.8], ['foot_R', 0.85], ['foot_L', 0.85]] as const) rig.root.getObjectByName(n)?.scale.multiplyScalar(k);
  }
  reset() { this.first = true; this.rig.reset(); this.phase = this.beat = this.sore = this.glad = 0; }
  onEvent(e: EclipseEvent) { if (e.type === 'flap') this.beat = 1; else if (e.type === 'hurt') { this.sore = 1; this.rig.jolt.roll.hit(0, 3); this.rig.jolt.pitch.hit(0, -2); } else if (e.type === 'clashWon' || e.type === 'eyes' || e.type === 'sunrise') this.glad = 1; }
  update(v: EclipseView, a: Air, dt: number) {
    const f = v.hero, p = this.p, t = a.t, quick = this.first, D = (x: number, to: number, r: number) => quick ? to : damp(x, to, r, dt);
    this.dive = D(this.dive, f.dive * 0.7, 8); this.bank = D(this.bank, f.bank, 7); this.climb = D(this.climb, clamp(f.vy / 9, -1, 1), 7); this.sore = Math.max(0, this.sore - dt * 1.5); this.glad = Math.max(0, this.glad - dt * 0.6); this.beat = Math.max(0, this.beat - dt / 0.55);
    const dive = ease(this.dive); this.fold = dive; p.set(GLIDE); toward(p, CLIMB, Math.max(0, this.climb) * 0.8); toward(p, SORE, ease(this.sore)); toward(p, DIVE, dive); toward(p, CHEER, 0.5 * ease(this.glad)); live(p, t, 0.35);
    // wings: a slow beat for himself, a deep one when he is asked for it
    const calm = (1 - dive) * (0.62 + 0.3 * Math.max(0, this.climb)); this.phase += dt * lerp(5.6, 9, Math.max(this.beat, 0)); const s = Math.sin(this.phase + 0.45 * Math.sin(this.phase)), w = this.beat, down = w > 0 ? Math.sin((1 - w) * Math.PI * 1.5) * (w > 0.33 ? 1 : 1) : 0;      // down hard, then up again
    const arm = 0.42 * s * calm * (1 - w) - 0.95 * down * w ** 0.3, tip = 0.34 * Math.sin(this.phase - 0.95) * calm * (1 - w) - 0.7 * Math.sin((1 - w) * Math.PI * 1.5 - 0.7) * (w > 0 ? w ** 0.3 : 0); p[I.uR] += arm; p[I.uL] += arm; p[I.fR] += tip; p[I.fL] += tip; p[I.Y] -= 0.3 * s * calm - 0.5 * down * w;
    const b = this.bank; p[I.uR] += 0.22 * b; p[I.uL] -= 0.22 * b; p[I.hx] -= 0.9 * b; p[I.hw] -= 0.3 * b; p[I.Bx] += 1.1 * b; p[I.Cx] += 2.6 * b; p[I.Cy] -= 0.9 * this.climb; p[I.br] += 0.12 * b;
    this.rig.update(p, this.want, t, dt); this.first = false;
    // ── into the picture: his back under the feet, turned about it
    const wild = this.sore > 0 ? this.sore * 0.25 * Math.sin(t * 34) : 0, tilt = -UPRIGHT - 0.2 * this.climb + 0.15 * dive; this.roll = D(this.roll, b * 0.5, 9); this.pitch = D(this.pitch, tilt, 9); this.chest.updateWorldMatrix(true, false);
    // the point between his shoulders, as the pose has it: taken steadily, so that the hero rides on the beat but is not shaken
    V.set(0, HIGH + 3.95, 0.35); this.saddle.copy(V); Q.setFromAxisAngle(W.set(0, 0, 1), this.roll + wild); M.makeRotationFromQuaternion(Q); const turn = Q2.setFromAxisAngle(W.set(1, 0, 0), this.pitch); Q.multiply(turn); Q.premultiply(Q2.setFromAxisAngle(W.set(0, 1, 0), -b * 0.22));
    const bob = (-0.06 * s * calm + 0.16 * down * w) * (1 - dive); at(W, f.x, f.y - BACK, HERO_Z).y += bob; Q.premultiply(Q2.setFromAxisAngle(UP, Math.PI)); this.deck.compose(W, Q, ONE); const r = this.root; r.matrix.copy(this.deck).multiply(M.makeScale(SIZE, SIZE, SIZE)).multiply(M.makeTranslation(-V.x, -V.y, -V.z)); r.matrixWorldNeedsUpdate = true; r.updateMatrixWorld(true);
    this.rig.chest(V); this.coat.update(V, this.rig.mouth(W), 0.35, t); this.rig.head(this.head);
  }
}
const Q2 = new Quaternion(), UP = new Vector3(0, 1, 0);
export const makeMount = async () => new Mount(await makeRig());
