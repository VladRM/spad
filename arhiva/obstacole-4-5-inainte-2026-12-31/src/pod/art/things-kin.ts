/**
 * What all living ones on the road to the dragon share (docs/POD.md): "eyes and a light = hit him". Baby dragons of the great one: lacquered plates, a cream belly, golden horns, wings of amber skin (or teal), two big white eyes with lids and brows, a soft muzzle whose jaw drops,
 * and in their arms a piece of the stolen sun: cold white, the brightest thing there is. cast/pup.ts and cast/puff.ts draw with it; everybody uses the same shapes, so a whole streak costs one draw call for each shape. Shapes: blender/pod_cast.py; paint: things-coat.ts.
 * A head is a ball of radius 0.5 round its middle and looks to -z. For every one of them: begin(), then any of the others. After src/drum-nou/art/thief-kin.ts.
 */
import { Color, Euler, Matrix4, Quaternion } from 'three';
import { clamp, Ink, mix, smooth, V, type P3, type Tone } from '../../drum-nou/art/things-ink.ts';
import { Many } from '../../drum-nou/art/things-solid.ts';
import type { Frame, Kit } from './cast/kit.ts';
import { coat, piece } from './things-coat.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
/** The light they stole: pale violet-white. Never blue (the player's), never gold (danger). */
export const COOL = tone('#E2D8FF');
export type Who = 'pup0' | 'pup1' | 'puff';
/** eye: right one, its radius, taller; sun: where he holds it, how big; arm: shoulder, elbow, how thick; tint: plates that were left white; wing: which, its root, how big. */
interface Looks { eye: readonly [number, number, number]; r: number; tall: number; mouth: number; tint: Tone; dark: Tone; sun: readonly [number, number, number]; ball: number; shoulder: readonly [number, number, number]; elbow: readonly [number, number, number]; thick: number; wing: 'wing0' | 'wing1'; root: readonly [number, number, number]; span: number; hip: readonly [number, number, number]; foot: number; rump: readonly [number, number, number]; tail: number }
export const LOOKS: Record<Who, Looks> = {
  pup0: { eye: [0.232, 0.165, -0.335], r: 0.222, tall: 1.08, mouth: 1, tint: tone('#DE3A52'), dark: tone('#7A1530'), sun: [0, -0.80, -0.47], ball: 0.23, shoulder: [0.30, -0.50, 0.02], elbow: [0.52, -0.66, -0.14], thick: 1, wing: 'wing0', root: [0.26, -0.42, 0.30], span: 0.92, hip: [0.21, -0.94, 0.10], foot: 1, rump: [0, -0.84, 0.46], tail: 0.80 },
  pup1: { eye: [0.218, 0.185, -0.315], r: 0.225, tall: 1.16, mouth: 0.9, tint: tone('#7A4CE0'), dark: tone('#33186E'), sun: [0, -0.86, -0.40], ball: 0.215, shoulder: [0.23, -0.55, 0.04], elbow: [0.47, -0.72, -0.12], thick: 0.85, wing: 'wing1', root: [0.18, -0.50, 0.28], span: 0.92, hip: [0.15, -1.08, 0.10], foot: 0.92, rump: [0, -1.0, 0.36], tail: 0.92 },
  puff: { eye: [0.182, 0.205, -0.365], r: 0.160, tall: 1.08, mouth: 1, tint: tone('#DE3A52'), dark: tone('#7A1530'), sun: [0, -0.40, -0.555], ball: 0.17, shoulder: [0.44, -0.20, -0.16], elbow: [0.46, -0.36, -0.40], thick: 0.72, wing: 'wing0', root: [0.44, 0.10, 0.24], span: 0.56, hip: [0.22, -0.50, -0.02], foot: 0.72, rump: [0, -0.22, 0.52], tail: 0.5 },
};
/** How he feels: alarm 0..1 "oh no"; laugh 0..1; dizzy = seconds since the blow or -1; seen 0..1 he has noticed the hero (before that he only has eyes for his light); wow: the start when he does; blow: he spits fire. */
export interface Mood { alarm: number; laugh: number; dizzy: number; seen: number; wow: number; blow: number }
export const mood = (): Mood => ({ alarm: 0, laugh: 0, dizzy: -1, seen: 1, wow: 0, blow: 0 });

const YY = V(0, 1, 0), FRONT = V(0, 0, -1), A = V(), B = V(), C = V(), G = V(), K = V(), S = V(), S0 = V(), E = new Euler(0, 0, 0, 'YXZ'), QL = new Quaternion(), QI = new Quaternion(), LOCAL = new Matrix4(), M = new Matrix4(), MIRROR = new Matrix4().makeScale(-1, 1, 1);
const NODES = ['pup0', 'pup1', 'puff', 'wing0', 'wing1', 'eye', 'lid', 'brow', 'grin', 'laugh', 'oh', 'blow', 'arm', 'paw', 'foot', 'tail', 'sun'] as const, MAX: Partial<Record<Node, number>> = { puff: 4, lid: 72, arm: 80, blow: 4 };
type Node = (typeof NODES)[number];
export class Kin {
  readonly many: Record<Node, Many>; private readonly head = new Matrix4(); private readonly q = new Quaternion(); private readonly p = V(); private readonly heart = V(); private lit = 0; private wide = 1; private tall = 1; private who: Who = 'pup0'; private seed = 0; private swayX = 0; private swayY = 0; flash = 0;
  constructor(private readonly kit: Kit, model: Awaited<ReturnType<Kit['load']>>) {
    this.many = Object.fromEntries(NODES.map((n) => { const m = new Many(piece(model, n), kit.coat, MAX[n] ?? 40, n === 'pup0' || n === 'pup1' || n === 'puff' || n === 'wing0' || n === 'wing1'); m.mesh.receiveShadow = false; m.mesh.renderOrder = 2; kit.many.push(m); kit.root.add(m.mesh); return [n, m]; })) as Record<Node, Many>;
  }
  /** Head at p, turned q. `lit`: his light is there and shines on him. sway: how far tail and trunk trail. */
  begin(who: Who, p: P3, q: Quaternion, wide: number, tall: number, lit: number, seed: number, swayX = 0, swayY = 0) {
    this.who = who; this.p.copy(p); this.q.copy(q); this.wide = wide; this.tall = tall; this.lit = lit; this.seed = seed; this.swayX = swayX; this.swayY = swayY; this.flash = 0; this.head.compose(p, q, S.set(wide, tall, wide)); const s = LOOKS[who].sun; this.at(s[0], s[1], s[2], this.heart);
  }
  /** Pressed along `dir` (world, length 1) to k of his length, wider across: everything after this. */
  press(dir: P3, k: number) {
    const w = 1 / Math.sqrt(k), e = LOCAL.elements, x = dir.x, y = dir.y, z = dir.z, d = k - w; e[0] = w + d * x * x; e[1] = e[4] = d * x * y; e[2] = e[8] = d * x * z; e[5] = w + d * y * y; e[6] = e[9] = d * y * z; e[10] = w + d * z * z; e[3] = e[7] = e[11] = 0; e[15] = 1;
    const p = this.p; for (let i = 0; i < 3; i++) e[12 + i] = p.getComponent(i) - (e[i] * p.x + e[4 + i] * p.y + e[8 + i] * p.z); this.head.premultiply(LOCAL);
  }
  /** From the space of the head into the world. */
  at(x: number, y: number, z: number, out: P3) { return out.set(x, y, z).applyMatrix4(this.head); }
  private set(n: Node, m: Matrix4, x = 0, y = 0, longer = 0, tint: Tone = LOOKS[this.who].tint) { const l = this.many[n], i = l.put(this.p, this.q); l.mesh.setMatrixAt(i, m); l.sever(i, this.heart, this.lit * this.wide / 4); l.light(i, x, y, this.flash, longer); l.color(i, tint); return i; }
  /** A piece of the head: place, turn, size; side -1 = the mirror image of what is given for the right. */
  piece(n: Node, side: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy = sx, sz = sx, swayX = 0, swayY = 0, tint?: Tone) { LOCAL.compose(A.set(x, y, z), QL.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); M.copy(this.head); if (side < 0) M.multiply(MIRROR); return this.set(n, M.multiply(LOCAL), swayX, swayY, 0, tint); }
  trunk() { this.set(this.who, this.head, this.swayX, this.swayY); }
  /** `up` = angle of the right wing (0 level, > 0 raised), `fold` 0..1 back. */
  wings(up: number, fold = 0, k = 1) { const l = LOOKS[this.who], [x, y, z] = l.root; for (const s of [-1, 1]) this.piece(l.wing, s, x, y, z, 0, -0.25 - 0.9 * fold, up, l.span * k); }
  /** Little feet that dangle, `kick` 0..1 running in the air; the tail behind. */
  legs(t: number, kick: number, sway: number) {
    const l = LOOKS[this.who], [x, y, z] = l.hip; for (const s of [-1, 1]) { const g = Math.sin(t * mix(5, 29, kick) + this.seed + s * 1.4); this.piece('foot', s, x, y, z, 0.25 + (0.16 + 0.55 * kick) * g + 0.3 * sway, 0, 0.14 + 0.08 * kick * g, l.foot); }
    const [a, b, c] = l.rump, w = Math.sin(t * mix(4.4, 21, kick) + this.seed); this.piece('tail', 1, a, b, c, -0.45 + 0.12 * w, 0.75 * Math.sin(this.seed * 3 + 0.8) + 0.45 * w, 0, l.tail, l.tail, l.tail, this.swayX + 0.35 * w, this.swayY * 0.6);
  }

  /** Eyes, lids, brows, muzzle. `gaze`: what he looks at, in the world. */
  face(f: Frame, m: Mood, gaze: P3) {
    const l = LOOKS[this.who], [ex, ey, ez] = l.eye, dizzy = m.dizzy >= 0, d = dizzy ? 1 : 0, calm = 1 - Math.max(m.alarm, d), t = f.t, r = l.r * (1 + 0.14 * m.alarm + 0.12 * d + 0.08 * m.wow), blink = m.seen < 0.5 && calm > 0.9 && m.laugh < 0.1 && (t * 0.45 + this.seed * 0.37) % 1 > 0.965 ? 1 : 0; QI.copy(this.q).invert(); K.copy(gaze).lerp(this.heart, 1 - m.seen).sub(this.p).applyQuaternion(QI);
    for (const s of [-1, 1]) {
      const y = ey + 0.02 * m.alarm, dart = 0.05 * m.alarm * Math.sin(t * 37); B.copy(K); B.x -= ex * s * this.wide; B.y -= y * this.tall; B.normalize(); B.z = Math.min(B.z, -0.55); B.x = clamp(B.x * 0.85 - s * 0.05 + dart, -0.42, 0.42); B.y = clamp(B.y * 0.85, -0.42, 0.42); B.normalize();
      LOCAL.compose(A.set(ex * s, y, ez), QL.setFromUnitVectors(FRONT, B), S.set(r, r * l.tall, r)); const i = this.set('eye', M.multiplyMatrices(this.head, LOCAL)); this.many.eye.light(i, mix(0.44, 0.24, m.alarm) + 0.06 * m.wow, dizzy ? 1 + m.dizzy : 0, 0, s);
      // lids: cheeky, low at the nose; wide open when he is afraid; laughing, both pressed together; blowing, narrowed with the effort
      const odd = s * Math.sign(Math.sin(this.seed * 7 + 1)), up = mix(mix(mix(1.10 + 0.08 * odd, 1.28, Math.max(m.alarm, 0.6 * m.wow)), 0.42, m.laugh), 0.72, m.blow * calm) * (1 - blink) - 0.15 * blink + d * (0.55 + 0.25 * s), low = mix(mix(mix(-1.20, -1.32, m.alarm), -0.12, m.laugh), -0.62, m.blow * calm) - 0.3 * d, roll = mix(0.20, -0.10, Math.max(m.alarm, m.laugh)) * (1 - d);
      this.piece('lid', s, ex, y, ez, up, 0, roll, r, r * l.tall); this.piece('lid', s, ex, y, ez, low, 0, -0.10 * calm, r, -r * l.tall);
      const lift = r * l.tall * mix(mix(0.94 + 0.12 * odd, 1.24, m.alarm), 1.14, m.laugh) + 0.05 * m.wow + 0.03 * m.laugh * Math.abs(Math.sin(t * 19)), tilt = mix(mix(0.26 - 0.12 * odd, -0.40, m.alarm), -0.12, m.laugh) * (1 - d) - 0.35 * d * s; this.piece('brow', s, ex * 1.03, y + lift, ez - r * 0.84, 0, -0.22, tilt, r * 1.25, r * 1.25, r * 1.25, 0, 0, l.dark);
    }
    const k = l.mouth, ha = Math.abs(Math.sin(t * 19)), puff = this.who === 'puff', n = puff ? 0.62 : 1, y = puff ? 0.0 : 0, z = puff ? -0.14 : 0; if (dizzy || m.alarm > 0.5) { const w = dizzy ? 0.22 * Math.sin(m.dizzy * 26) : 0.05 * Math.sin(t * 47); this.piece('oh', 1, 0, y, z, 0, 0, w * 0.3, n * k * (1.02 + w * 0.5), n * k * (1.02 - w * 0.5), n * k); }
    else if (m.blow > 0.5) this.piece('blow', 1, 0, 0, -0.02, 0, 0, 0, 1 + 0.03 * Math.sin(t * 51), 1, 1);
    else if (m.laugh > 0.4) this.piece('laugh', 1, 0, y, z, -0.06 * ha, 0, 0, n * k, n * k * (0.94 + 0.12 * ha), n * k); else this.piece('grin', 1, 0, y, z, 0, 0, 0.07 * Math.sin(this.seed * 7 + 1), n * k * (1 + 0.05 * m.wow), n * k, n * k);
  }

  /** A bone from a to b, places in the world. */
  bone(a: P3, b: P3, thick: number) { K.subVectors(b, a); const l = K.length(), w = thick * this.wide * LOOKS[this.who].thick; if (l < 1e-3) return; M.compose(a, QL.setFromUnitVectors(YY, K.divideScalar(l)), S.set(w, w, w)); this.set('arm', M, 0, 0, l / w - 1 || 1e-4); }
  /** Both arms and paws round the light; they hold it from the sides and from behind, so that it is seen whole, the more so the farther he is. */
  hug(squeeze = 0, far = 0) {
    const l = LOOKS[this.who], g = l.ball * 1.02, back = -0.30 - 0.30 * far, cx = 1.12 * g * Math.cos(back), cz = -1.12 * g * Math.sin(back), [x, y, z] = l.sun;
    for (const s of [-1, 1]) { this.piece('paw', s, x, y, z, 0, back, 0.10 + 0.05 * Math.sin(squeeze), g); this.at(l.shoulder[0] * s, l.shoulder[1], l.shoulder[2], G); this.at(l.elbow[0] * s, l.elbow[1], l.elbow[2], S0); this.at(cx * s, y - 0.02, z + cz + 0.02, C); this.bone(G, S0, 1); this.bone(S0, C, 0.88); }
  }
  /** Empty arms: from the shoulder to a paw at (x, y, z) of the right side. */
  reach(s: number, x: number, y: number, z: number, turn: number) { const l = LOOKS[this.who], [a, b, c] = l.shoulder; this.at(a * s, b, c, G); this.at((a + x) * 0.5 * s + 0.06 * s, (y + b) * 0.5 - 0.08, (z + c) * 0.5, S0); this.at(x * s, y, z, C); this.bone(G, S0, 1); this.bone(S0, C, 0.88); const g = l.ball * 0.9; this.piece('paw', s, x - 1.1 * g * Math.cos(turn), y - 1.1 * g * Math.sin(turn), z, 0, 0, turn, g); }
  /** The stolen piece of the sun: a glass ball, its glow behind him, a breath of it before, a slow star, and its image on the wet road. far 0..1 */
  light(far: number, clock: number, grown = 1) {
    const l = LOOKS[this.who], p = this.heart, size = this.wide * l.ball / 0.285, k = 1 + 0.04 * Math.sin(clock * 7 + this.seed), { over, under } = this.kit, g = this.wide * l.ball * grown; LOCAL.compose(p, QL.copy(this.q).multiply(QI.setFromAxisAngle(YY, clock * 0.9 + this.seed)), S.set(g, g, g)); this.set('sun', LOCAL);
    B.copy(p); B.z += 0.55 * size; under.spot(Ink.glow, B, 1.25 * size * k * grown, COOL, mix(0.34, 0.55, far), 0.1); over.spot(Ink.glow, p, 0.55 * size * k * grown, COOL, mix(0.10, 0.24, far), 0.3, 0, 0, 0, 0.35 * size); over.spot(Ink.glint, p, mix(0.42, 0.80, far) * size * k * grown, COOL, mix(0.10, 0.34, far), 0, 0, 0, clock * 0.5 + this.seed, 0.4 * size);
    under.floor(Ink.glow, p.x, p.z - 0.6, 1.6 * size, 5 * size, COOL, 0.32, 0.1, 0, 0, 0.06);
  }
  /** Where his light is, after begin(). */
  get lamp() { return this.heart; }
  /** Calms the road behind one who is still far (Kit.hush), but at the end of the road, so that it never darkens another one behind him. */
  hush(f: Frame, p: P3, wide: number, high: number, far: number, dark: number) { B.copy(p).sub(f.camera.position); const k = Math.max(1, 40 / B.length()); B.multiplyScalar(k).add(f.camera.position); this.kit.hush(B, wide * k, high * k, far, dark); }
}
/** CONTACT: so long after the event (real seconds) the blade is seen to cross him; until then he is only afraid. Then so long pressed, to so much of his size. */
export const CONTACT = 0.033, FLAT = 0.06, PRESS = 0.74;
/** As long as the rules still wait for the blade he does not run through the hero: from `knee` units on he slows down and stays `least` before him. */
export const hold = (dist: number, knee: number, least: number) => (dist > knee ? dist : least + (knee - least) * Math.exp((dist - knee) / (knee - least)));
const RIGHT = V(), UPW = V(), FWD = V(), REL = V();
/** One who was missed goes out of the picture past the lens on his side. `from`: where he would be now; `e` 0..1 = 1: wholly outside, whatever the screen's shape; `wide`: half of him with wings; `near`: how close he comes. */
export function sweep(out: P3, from: P3, f: Frame, way: number, e: number, wide: number, near: number) {
  const c = f.camera, k = c.projectionMatrix.elements, m = c.matrixWorld; RIGHT.setFromMatrixColumn(m, 0); UPW.setFromMatrixColumn(m, 1); FWD.setFromMatrixColumn(m, 2).negate(); REL.subVectors(from, c.position); const side = Math.sign(RIGHT.x) * way, d0 = Math.max(near, REL.dot(FWD)), d = mix(d0, near, smooth(e, 0, 0.8)), n0 = REL.dot(RIGHT) / d0 * k[0], n1 = side * (1.12 + Math.abs(k[8]) + wide * k[0] / near);
  return out.copy(c.position).addScaledVector(FWD, d).addScaledVector(RIGHT, mix(n0, n1, e * e * (1.6 - 0.6 * e)) * d / k[0]).addScaledVector(UPW, REL.dot(UPW) * mix(1, d / d0, 0.6));
}
const all = new WeakMap<Kit, Promise<Kin>>();
export const kinOf = (kit: Kit) => { let k = all.get(kit); if (!k) all.set(kit, k = kit.load('pod/cast').then((m) => new Kin(kit, m))); return k; };
