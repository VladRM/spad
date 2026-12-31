/**
 * What all living thieves of the road share (docs/DRUM-NOU.md): "eyes and a light = hit him". Red enamel, a face in a cowl with two big white eyes, lids, brows and teeth, and below the chin, in their hands, one stolen street light: the brightest thing there is.
 * cast/bug.ts and cast/spider.ts draw with it; everybody uses the same eyes, lids, mouths, bones and hands, so a whole streak costs one draw call for each shape. Shapes: blender/cast_hoti.py; paint: thief-enamel.ts.
 * A head is a ball of radius 0.5 round its middle and looks to -z. Its light hangs at LAMP (space of the head). For every one of them: begin(), then any of the others.
 */
import { Euler, Matrix4, Quaternion } from 'three';
import type { Frame, Kit } from './cast/kit.ts';
import { enamel, piece } from './thief-enamel.ts';
import { clamp, mix, smooth, V, type P3, type Tone } from './things-ink.ts';
import { Many } from './things-solid.ts';
import { Color } from 'three';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
export const COOL = tone('#7FD8FF');
/** Where the light is held, below the chin and before the chest. */
export const LAMP = V(0, -0.72, -0.44);
export type Who = 'ladybird' | 'moth' | 'cricket' | 'bumble' | 'spider';
/** eye: right one, its radius, taller; mouth: wider, higher, all of it larger; cowl: colour of lids and bones; limbs: how thick. */
interface Looks { eye: readonly [number, number, number]; r: number; tall: number; mouth: readonly [number, number, number]; cowl: Tone; bone: Tone; thick: number }
export const LOOKS: Record<Who, Looks> = {
  ladybird: { eye: [0.208, 0.14, -0.33], r: 0.216, tall: 1.04, mouth: [1, 0.0, 1], cowl: tone('#EE2433'), bone: tone('#EE2433'), thick: 1.15 },
  moth: { eye: [0.205, 0.145, -0.33], r: 0.212, tall: 1.12, mouth: [0.9, 0.0, 0.94], cowl: tone('#B8142B'), bone: tone('#D41C36'), thick: 1 },
  cricket: { eye: [0.188, 0.18, -0.33], r: 0.198, tall: 1.28, mouth: [0.72, -0.04, 0.95], cowl: tone('#F0402A'), bone: tone('#FF6A2E'), thick: 0.85 },
  bumble: { eye: [0.212, 0.13, -0.33], r: 0.218, tall: 1, mouth: [0.92, 0.01, 0.92], cowl: tone('#FF4A3A'), bone: tone('#C41E30'), thick: 1.3 },
  spider: { eye: [0.215, 0.145, -0.33], r: 0.225, tall: 1.06, mouth: [1.04, 0.0, 1.02], cowl: tone('#EE2433'), bone: tone('#E8202F'), thick: 1.7 },
};
/** How he feels: alarm 0..1 "oh no"; laugh 0..1; dizzy = seconds since the blow or -1; seen 0..1 he has noticed the hero (before that he only has eyes for his light); wow: the start when he does. */
export interface Mood { alarm: number; laugh: number; dizzy: number; seen: number; wow: number }
export const mood = (): Mood => ({ alarm: 0, laugh: 0, dizzy: -1, seen: 1, wow: 0 });

const YY = V(0, 1, 0), FRONT = V(0, 0, -1), A = V(), B = V(), C = V(), G = V(), K = V(), S = V(), E = new Euler(0, 0, 0, 'YXZ'), QL = new Quaternion(), QI = new Quaternion(), LOCAL = new Matrix4(), M = new Matrix4(), MIRROR = new Matrix4().makeScale(-1, 1, 1);
const NODES = ['ladybird', 'moth', 'cricket', 'bumble', 'spider', 'shell', 'wing', 'sail', 'eye', 'lid', 'brow', 'grin', 'laugh', 'oh', 'rod', 'hand', 'lamp', 'cable', 'drop'] as const, MAX: Partial<Record<Node, number>> = { rod: 400, cable: 900, drop: 100, spider: 4 };
type Node = (typeof NODES)[number];
export class Kin {
  readonly many: Record<Node, Many>; private readonly head = new Matrix4(); private readonly q = new Quaternion(); private readonly p = V(); private readonly heart = V(); private lit = 0; private wide = 1; private tall = 1; private who: Who = 'moth'; private seed = 0; private swayX = 0; private swayY = 0; flash = 0;
  constructor(private readonly kit: Kit, model: Awaited<ReturnType<Kit['load']>>, private readonly paint = enamel()) {
    this.many = Object.fromEntries(NODES.map((n) => { const m = new Many(piece(model, n), paint, MAX[n] ?? 24); m.mesh.receiveShadow = false; m.mesh.renderOrder = 2; kit.many.push(m); kit.root.add(m.mesh); return [n, m]; })) as Record<Node, Many>;
  }
  /** Head at p, turned q. `lit`: his light is there and shines on him. sway: how far feelers and trunk trail. */
  begin(who: Who, f: Frame, p: P3, q: Quaternion, wide: number, tall: number, lit: number, seed: number, swayX = 0, swayY = 0) {
    this.who = who; this.p.copy(p); this.q.copy(q); this.wide = wide; this.tall = tall; this.lit = lit; this.seed = seed; this.swayX = swayX; this.swayY = swayY; this.flash = 0; this.head.compose(p, q, S.set(wide, tall, wide)); this.at(LAMP.x, LAMP.y, LAMP.z, this.heart); this.paint.uniforms.uTime.value = f.clock % 600;
  }
  /** Pressed along `dir` (world, length 1) to k of his length, wider across: everything after this. */
  press(dir: P3, k: number) {
    const w = 1 / Math.sqrt(k), e = LOCAL.elements, x = dir.x, y = dir.y, z = dir.z, d = k - w; e[0] = w + d * x * x; e[1] = e[4] = d * x * y; e[2] = e[8] = d * x * z; e[5] = w + d * y * y; e[6] = e[9] = d * y * z; e[10] = w + d * z * z; e[3] = e[7] = e[11] = 0; e[15] = 1;
    const p = this.p; for (let i = 0; i < 3; i++) e[12 + i] = p.getComponent(i) - (e[i] * p.x + e[4 + i] * p.y + e[8 + i] * p.z); this.head.premultiply(LOCAL);
  }
  /** From the space of the head into the world. */
  at(x: number, y: number, z: number, out: P3) { return out.set(x, y, z).applyMatrix4(this.head); }
  private set(n: Node, m: Matrix4, x = 0, y = 0, longer = 0) { const l = this.many[n], i = l.put(this.p, this.q); l.mesh.setMatrixAt(i, m); l.sever(i, this.heart, this.lit * this.wide / 4); l.light(i, x, y, this.flash, longer); return i; }
  /** A piece of the head: place, turn, size; side -1 = the mirror image of what is given for the right. */
  piece(n: Node, side: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy = sx, sz = sx) { LOCAL.compose(A.set(x, y, z), QL.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); M.copy(this.head); if (side < 0) M.multiply(MIRROR); return this.set(n, M.multiply(LOCAL)); }
  trunk() { this.set(this.who, this.head, this.swayX, this.swayY); }

  /** Eyes, lids, brows, mouth. `gaze`: what he looks at, in the world. */
  face(f: Frame, m: Mood, gaze: P3) {
    const l = LOOKS[this.who], [ex, ey, ez] = l.eye, dizzy = m.dizzy >= 0, d = dizzy ? 1 : 0, calm = 1 - Math.max(m.alarm, d), t = f.t, r = l.r * (1 + 0.16 * m.alarm + 0.12 * d + 0.08 * m.wow), blink = m.seen < 0.5 && calm > 0.9 && m.laugh < 0.1 && (t * 0.45 + this.seed * 0.37) % 1 > 0.965 ? 1 : 0; QI.copy(this.q).invert(); K.copy(gaze).lerp(this.heart, 1 - m.seen).sub(this.p).applyQuaternion(QI);
    for (const s of [-1, 1]) {
      const y = ey + 0.02 * m.alarm, dart = 0.05 * m.alarm * Math.sin(t * 37); B.copy(K); B.x -= ex * s * this.wide; B.y -= y * this.tall; B.normalize(); B.z = Math.min(B.z, -0.55); B.x = clamp(B.x * 0.85 - s * 0.03 + dart, -0.42, 0.42); B.y = clamp(B.y * 0.85, -0.42, 0.42); B.normalize();
      LOCAL.compose(A.set(ex * s, y, ez), QL.setFromUnitVectors(FRONT, B), S.set(r, r * l.tall, r)); const i = this.set('eye', M.multiplyMatrices(this.head, LOCAL)); this.many.eye.sever(i, G.set(s, 0, 0).add(this.heart).setX(s * (Math.abs(this.heart.x) + 0.1)), 0); this.many.eye.light(i, mix(0.43, 0.25, m.alarm) + 0.05 * m.wow, dizzy ? 1 + m.dizzy : 0);
      // lids: cheeky, low at the nose; wide open when he is afraid; laughing, both pressed together
      const odd = s * Math.sign(Math.sin(this.seed * 7 + 1)), up = mix(mix(1.12 + 0.08 * odd, 1.25, Math.max(m.alarm, 0.6 * m.wow)), 0.42, m.laugh) * (1 - blink) - 0.15 * blink + d * (0.55 + 0.25 * s), low = mix(mix(-1.18, -1.3, m.alarm), -0.12, m.laugh) - 0.3 * d, roll = mix(0.20, -0.10, Math.max(m.alarm, m.laugh)) * (1 - d);
      this.many.lid.color(this.piece('lid', s, ex, y, ez, up, 0, roll, r, r * l.tall), l.cowl); this.many.lid.color(this.piece('lid', s, ex, y, ez, low, 0, -0.10 * calm, r, -r * l.tall), l.cowl);
      const lift = r * l.tall * mix(mix(0.98 + 0.12 * odd, 1.28, m.alarm), 1.18, m.laugh) + 0.05 * m.wow + 0.03 * m.laugh * Math.abs(Math.sin(t * 19)), tilt = mix(mix(0.24 - 0.12 * odd, -0.42, m.alarm), -0.12, m.laugh) * (1 - d) - 0.35 * d * s; this.piece('brow', s, ex * 1.03, y + lift, ez - r * 0.86, 0, -0.22, tilt, r * 1.45);
    }
    const [mw, my, ms] = l.mouth, ha = Math.abs(Math.sin(t * 19)); if (dizzy || m.alarm > 0.5) { const w = dizzy ? 0.25 * Math.sin(m.dizzy * 26) : 0.06 * Math.sin(t * 47); this.mouth('oh', w * 0.4, ms * mw * (1.05 + w), ms * (1.05 - w), my); }
    else if (m.laugh > 0.4) this.mouth('laugh', 0, ms * mw, ms * (0.94 + 0.12 * ha), my); else this.mouth('grin', 0.09 * Math.sin(this.seed * 7 + 1), ms * mw * (1 + 0.05 * m.wow), ms, my);
  }

  private mouth(n: 'oh' | 'laugh' | 'grin', turn: number, wide: number, high: number, up: number) { this.many[n].light(this.piece(n, 1, 0, 0, 0, 0, 0, turn, 1), wide, high, this.flash, up - 2); }

  /** A bone from a to b, places in the world; its ball is at a. */
  bone(a: P3, b: P3, thick: number, c = LOOKS[this.who].bone) { K.subVectors(b, a); const l = K.length(), w = thick * this.wide * LOOKS[this.who].thick; if (l < 1e-3) return; M.compose(a, QL.setFromUnitVectors(YY, K.divideScalar(l)), S.set(w, w, w)); this.many.rod.color(this.set('rod', M, 0, 0, l / w - 1), c); }
  limb(a: P3, knee: P3, b: P3, thick: number, c?: Tone) { this.bone(a, knee, thick, c); this.bone(knee, b, thick * 0.84, c); }
  /** Both arms and hands round the light at LAMP; they hold it from the sides and from behind, so that it is seen whole, the more so the farther he is. */
  hug(squeeze = 0, far = 0) { const g = glass(far) * 0.95, back = -0.30 - 0.15 * far, cx = 0.338 * g * Math.cos(back), cz = -0.338 * g * Math.sin(back); for (const s of [-1, 1]) { this.piece('hand', s, LAMP.x, LAMP.y, LAMP.z, 0, back, 0.06 * Math.sin(squeeze), g); this.at(0.36 * s, -0.36, 0.0, A); this.at(0.50 * s, -0.60, -0.16, B); this.at(cx * s, LAMP.y - 0.03, LAMP.z + cz, C); this.limb(G.copy(A), S0.copy(B), C, 0.95); } }
  /** Empty arms: from the shoulder to a hand at (x, y, z) of the right side. */
  reach(s: number, x: number, y: number, z: number, turn: number) { this.at(0.36 * s, -0.36, 0.05, G); this.at((0.36 + x) * 0.5 * s + 0.10 * s, (y - 0.36) * 0.5 - 0.12, z * 0.5 + 0.05, S0); this.at(x * s, y, z, C); this.limb(G, S0, C, 0.95); const c = Math.cos(turn), k = Math.sin(turn); this.piece('hand', s, x - 0.33 * c, y - 0.33 * k, z, 0, 0, turn, 1); }
  /** The stolen light at LAMP: a glass, its glow behind him, a breath of it before, and its image on the wet road. far 0..1 */
  light(far: number, clock: number, grown = 1) {
    const p = this.heart, size = this.wide, k = 1 + 0.04 * Math.sin(clock * 7 + this.seed), { over, under } = this.kit; const g = size * glass(far) * grown; /* seen from afar the glass is larger than the fingers round it */ LOCAL.compose(p, this.q, S.set(g, g, g)); this.set('lamp', LOCAL); B.copy(p); B.z += 0.55 * size;
    under.spot(0, B, 1.15 * size * k * grown, COOL, mix(0.5, 0.62, far), 0.1); over.spot(0, p, mix(0.42, 0.46, far) * size * k * grown, COOL, mix(0.12, 0.3, far), 0.6, 0, 0, 0, 0.3 * size); under.floor(0, p.x, p.z - 0.6, 1.5 * size, 5.5 * size, COOL, 0.34, 0.1, 0, 0, 0.06);
  }
  /** Calms the street behind one who is still far (Kit.hush), but at the end of the street, so that it never darkens another thief behind this one. */
  hush(f: Frame, p: P3, wide: number, high: number, far: number, dark: number) { B.copy(p).sub(f.camera.position); const k = Math.max(1, 40 / B.length()); B.multiplyScalar(k).add(f.camera.position); this.kit.hush(B, wide * k, high * k, far, dark); }
}
const S0 = V();
/** CONTACT: so long after the event (real seconds) the blade is seen to cross him; until then he is only afraid. Then so long pressed, to so much of his size. */
export const CONTACT = 0.033, FLAT = 0.06, PRESS = 0.76;
/** As long as the rules still wait for the blade he does not run through the hero: from `knee` units on he slows down and stays `least` before him. */
export const hold = (dist: number, knee: number, least: number) => (dist > knee ? dist : least + (knee - least) * Math.exp((dist - knee) / (knee - least)));
const RIGHT = V(), UPW = V(), FWD = V(), REL = V();
/** One who was missed goes out of the picture past the lens on his side. `from`: where he would be now; `e` 0..1 = 1: wholly outside, whatever the screen's shape; `wide`: half of him with wings; `near`: how close he comes. */
export function sweep(out: P3, from: P3, f: Frame, way: number, e: number, wide: number, near: number) {
  const c = f.camera, k = c.projectionMatrix.elements, m = c.matrixWorld; RIGHT.setFromMatrixColumn(m, 0); UPW.setFromMatrixColumn(m, 1); FWD.setFromMatrixColumn(m, 2).negate(); REL.subVectors(from, c.position); const side = Math.sign(RIGHT.x) * way, d0 = Math.max(near, REL.dot(FWD)), d = mix(d0, near, smooth(e, 0, 0.8)), n0 = REL.dot(RIGHT) / d0 * k[0], n1 = side * (1.12 + Math.abs(k[8]) + wide * k[0] / near);
  return out.copy(c.position).addScaledVector(FWD, d).addScaledVector(RIGHT, mix(n0, n1, e * e * (1.6 - 0.6 * e)) * d / k[0]).addScaledVector(UPW, REL.dot(UPW) * mix(1, d / d0, 0.6));
}
/** How big the glass is, for hands and glow. */
const glass = (far: number) => 1.2 + 0.25 * far;
const all = new WeakMap<Kit, Promise<Kin>>();
export const kinOf = (kit: Kit) => { let k = all.get(kit); if (!k) all.set(kit, k = kit.load('drum/cast-hoti').then((m) => new Kin(kit, m))); return k; };
