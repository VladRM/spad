/**
 * What all living thieves of the road share (docs/DRUM-NOU.md): "eyes and a light = hit him". Hot red skin, two big white eyes, a cheeky grin, and below the chin, in their arms, one stolen street light: the brightest thing there is.
 * cast/bug.ts and cast/spider.ts draw with it; both use the same shapes, so a whole streak costs one draw call for each shape.
 * A head is a ball of radius 0.5 round its middle and looks to -z. Its light hangs at LAMP (space of the head).
 */
import { BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, Euler, Float32BufferAttribute, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry } from 'three';
import type { Frame, Kit } from './cast/kit.ts';
import { clamp, mix, V, WHITE, type P3, type Tone } from './things-ink.ts';
import { makeBody, Many } from './things-solid.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
export const HOTRED = tone('#FF2A45'), CORAL = tone('#FF6A4D'), MAGENTA = tone('#FF3E93'), WINE = tone('#6E0B2C'), DARK = tone('#2A0716'), BLUSH = tone('#FFC2CC'), COOL = tone('#A9DCFF');
/** Where the light is held, below the chin and before the chest. */
export const LAMP = V(0, -0.66, -0.36);
/** Kinds in this material: 3 keeps its exact colour (eyes, teeth, the light); 9 skin: hot, lit from below by the light (third number of light()). */
const OWN = 3, SKIN = 9;
type Part = readonly [BufferGeometry, Tone, number];
function joined(parts: readonly Part[]) {
  const at: number[] = [], nor: number[] = [], col: number[] = [], kind: number[] = [];
  for (const [g, c, k] of parts) { const f = g.index ? g.toNonIndexed() : g, p = f.getAttribute('position'), n = f.getAttribute('normal'); for (let i = 0; i < p.count; i++) { at.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(...c); kind.push(k); } }
  const g = new BufferGeometry(); for (const [name, list, n] of [['position', at, 3], ['normal', nor, 3], ['color', col, 3], ['aKind', kind, 1]] as const) g.setAttribute(name, new Float32BufferAttribute(list, n)); return g;
}
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, fine = 20) => new SphereGeometry(r, fine, Math.round(fine * 0.7)).scale(sx, sy, sz).translate(x, y, z);
const tube = (pts: P3[], r: number) => new TubeGeometry(new CatmullRomCurve3(pts), 14, r, 6);
/** A patch on the front of the head: `at(u, v)` gives x, y; u -1..1, v 0..1. */
function patch(r: number, nu: number, nv: number, at: (u: number, v: number) => readonly [number, number]) {
  const p: number[] = [], put = (u: number, v: number) => { const [x, y] = at(u, v); p.push(x, y, -Math.sqrt(Math.max(0.01, r * r - x * x - y * y))); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i / nu * 2 - 1, b = (i + 1) / nu * 2 - 1, c = j / nv, d = (j + 1) / nv; put(a, c); put(b, c); put(b, d); put(a, c); put(b, d); put(a, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(p.map((x) => x / r), 3)); return g;
}
const mouth = (w: number, up: number, deep: number, from = 0, to = 1) => (u: number, v: number) => { const y = -0.15 + up * u * u; return [u * w, y - deep * (1 - u * u) ** 0.7 * mix(from, to, v)] as const; };
const grin = () => joined([[patch(0.512, 18, 5, (u, v) => { const [x, y] = mouth(0.3, 0.12, 0.225)(u, v); return [x * 1.1, y + 0.025]; }), DARK, OWN], [patch(0.522, 18, 3, mouth(0.28, 0.12, 0.17, 0, 0.62)), [1, 1, 1], OWN], ...[-0.14, 0, 0.14].map((x): Part => [ball(0.011, x, -0.19 + x * x * 1.4, -0.515, 1, 5, 1, 6), DARK, OWN]), [ball(0.07, 0, -0.325, -0.4, 1.3, 0.5, 0.7, 10), tone('#FF7C9C'), OWN]]);
const oh = () => joined([[ball(0.1, 0, -0.235, -0.44, 0.95, 1.15, 0.6), DARK, OWN], [ball(0.05, 0, -0.285, -0.485, 1.1, 0.6, 0.5, 10), tone('#FF7C9C'), OWN]]);
const swirl = () => { const p: P3[] = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI * 4.4, r = 0.015 + 0.135 * i / 26; p.push(V(Math.cos(a) * r, Math.sin(a) * r, 0.05 * (r / 0.15) ** 2)); } return joined([[new TubeGeometry(new CatmullRomCurve3(p), 60, 0.019, 5), DARK, OWN]]); };
const stalk = (s: number, tip: Tone): Part[] => [[tube([V(0.14 * s, 0.44, -0.1), V(0.24 * s, 0.68, -0.16), V(0.42 * s, 0.8, -0.3)], 0.03), WINE, SKIN], [ball(0.075, 0.42 * s, 0.8, -0.3, 1, 1, 1, 10), tip, SKIN]];
const belly = (skin: Tone, band: Tone): Part[] => [[ball(0.3, 0, -0.5, 0.2, 1, 1.15, 1), skin, SKIN], ...[-0.36, -0.55, -0.72].map((y): Part => [new TorusGeometry(0.29 * Math.sqrt(Math.max(0.1, 1 - ((y + 0.5) / 0.36) ** 2)), 0.03, 6, 18).rotateX(Math.PI / 2).translate(0, y, 0.2), band, SKIN])];
/** The round beetle: a dark open shell like a hood round his face. */
const beetle = () => joined([[ball(0.5), HOTRED, SKIN], [ball(0.56, 0, 0.05, 0.17, 1.06, 1, 0.95), WINE, SKIN], ...[-1, 1].flatMap((s) => stalk(s, CORAL)), ...belly(CORAL, WINE)]);
/** The moth: a collar of fur, feathers for feelers. */
const moth = () => joined([[ball(0.5), HOTRED, SKIN], ...Array.from({ length: 16 }, (_, i): Part => { const a = i / 16 * Math.PI * 2; return [new ConeGeometry(0.13, 0.3, 6).translate(0, 0.52, 0).rotateZ(a).translate(0, 0, 0.1), i % 2 ? BLUSH : MAGENTA, SKIN]; }),
  ...[-1, 1].flatMap((s): Part[] => [[tube([V(0.12 * s, 0.44, -0.1), V(0.22 * s, 0.74, -0.14), V(0.4 * s, 0.98, -0.16)], 0.028), WINE, SKIN], ...[0, 1, 2, 3].map((i): Part => [new CylinderGeometry(0.02, 0.012, 0.3 - i * 0.03, 5).rotateZ(-s * 0.95).translate((0.2 + i * 0.065) * s, 0.68 + i * 0.09, -0.14), BLUSH, SKIN])]), ...belly(MAGENTA, BLUSH)]);
/** The spider: a big striped sack behind the face, two small fangs. */
const spider = () => joined([[ball(0.5), HOTRED, SKIN], [ball(0.6, 0, 0.22, 0.6, 1.08, 1, 0.9), WINE, SKIN], ...[-0.3, 0, 0.3].map((x): Part => [new TorusGeometry(0.6 * Math.sqrt(1 - x * x), 0.045, 6, 24).rotateY(Math.PI / 2).scale(1, 1, 0.92).translate(x, 0.22, 0.6), CORAL, SKIN]), ...[-1, 1].map((s): Part => [new ConeGeometry(0.04, 0.12, 7).rotateX(Math.PI).translate(0.17 * s, -0.33, -0.4), [1, 1, 1], OWN])]);
const wingOf = (big: boolean) => big
  ? joined([[ball(0.5, 0.42, 0.22, 0, 0.92, 0.84, 0.05), MAGENTA, SKIN], [ball(0.34, 0.45, 0.25, 0, 0.92, 0.84, 0.1), HOTRED, SKIN], [ball(0.17, 0.52, 0.3, 0, 1, 0.9, 0.24), BLUSH, SKIN], [ball(0.34, 0.3, -0.28, 0.02, 0.9, 1, 0.06), MAGENTA, SKIN], [ball(0.2, 0.32, -0.3, 0.02, 0.9, 1, 0.14), BLUSH, SKIN]])
  : joined([[ball(0.4, 0.4, 0.1, 0, 1, 0.52, 0.05), BLUSH, SKIN], [ball(0.26, 0.42, 0.1, 0, 1, 0.5, 0.1), CORAL, SKIN]]);
const lampOf = () => joined([[ball(0.21, 0, 0, 0, 1, 1.05, 1), tone('#DDF3FF'), OWN], [new ConeGeometry(0.21, 0.15, 10).translate(0, 0.25, 0), DARK, SKIN], [ball(0.04, 0, 0.34, 0, 1, 1, 1, 8), WINE, SKIN], [new CylinderGeometry(0.12, 0.15, 0.07, 10).translate(0, -0.22, 0), DARK, SKIN]]);

export type Who = 'beetle' | 'moth' | 'spider';
/** How he feels: alarm 0..1 "oh no", laugh 0..1, dizzy = seconds since the blow or -1; legs kick with `kick`. */
export interface Mood { alarm: number; laugh: number; dizzy: number }
const FRONT = V(0, 0, -1), YY = V(0, 1, 0), A = V(), B = V(), C = V(), D = V(), G = V(), K = V(), E = new Euler(0, 0, 0, 'YXZ'), QL = new Quaternion(), QP = new Quaternion(), SPIN = new Quaternion();
export class Kin {
  private readonly eye: Many; private readonly pupil: Many; private readonly grin: Many; private readonly oh: Many; private readonly swirl: Many; private readonly rods: Many; private readonly lamps: Many; private readonly body: Record<Who, Many>; private readonly wing: Record<'beetle' | 'moth', Many>;
  constructor(private readonly kit: Kit) {
    const own = makeBody(), base = own.material.onBeforeCompile; own.material.customProgramCacheKey = () => 'drum-kin';
    own.material.onBeforeCompile = (sh, gl) => { base.call(own.material, sh, gl); sh.fragmentShader = sh.fragmentShader.replace('// what shines keeps its exact colour', `{ vec3 n = normalize(normal), eye = normalize(vViewPosition); float up = .5 + .5 * n.y, rim = pow(1. - clamp(abs(dot(n, eye)), 0., 1.), 2.6), below = pow(max(0., dot(n, normalize(vec3(0., -.8, .6)))), 1.6) * vFx.z; vec3 c = vColor.rgb * vTint;
        if (IS(9.) > .5) gl_FragColor.rgb = mix(gl_FragColor.rgb, c * (.55 + .6 * up) + vec3(.40, .70, 1.) * below * .55 + vec3(1., .55, .5) * rim * .30, .82);
        if (IS(3.) > .5) gl_FragColor.rgb = c * mix(.80 + .2 * up, 1.25, vFx.z); }
        // what shines keeps its exact colour`); };
    const many = (g: BufferGeometry, max: number) => { const m = new Many(g, own.material, max); kit.many.push(m); kit.root.add(m.mesh); return m; };
    this.eye = many(joined([[ball(0.215), [1, 1, 1], OWN], [ball(0.232, 0, 0, 0.045), DARK, OWN]]), 40); this.pupil = many(joined([[ball(0.105, 0, 0, 0, 1, 1.12, 0.5), tone('#12040C'), OWN], [ball(0.036, 0.036, 0.045, -0.045), [1, 1, 1], OWN]]), 40);
    this.grin = many(grin(), 20); this.oh = many(oh(), 20); this.swirl = many(swirl(), 40); this.rods = many(joined([[new CylinderGeometry(0.05, 0.05, 1, 7).translate(0, 0.5, 0), [1, 1, 1], SKIN]]), 420); this.lamps = many(lampOf(), 24);
    this.body = { beetle: many(beetle(), 20), moth: many(moth(), 20), spider: many(spider(), 4) }; this.wing = { beetle: many(wingOf(false), 40), moth: many(wingOf(true), 40) };
  }
  rod(a: P3, b: P3, thick: number, c: Tone) { K.subVectors(b, a); const l = K.length(); if (l < 1e-3) return; this.rods.color(this.rods.put(a, QL.setFromUnitVectors(YY, K.divideScalar(l)), thick, l), c); }
  /** Two bones with a knee, all in the world. */
  limb(a: P3, knee: P3, b: P3, thick: number, c: Tone, c2 = c) { this.rod(a, knee, thick, c); this.rod(knee, b, thick * 0.85, c2); }
  /** From the space of the head into the world. */
  at(x: number, y: number, z: number, p: P3, q: Quaternion, wide: number, tall: number, out: P3) { return out.set(x * wide, y * tall, z * wide).applyQuaternion(q).add(p); }

  /** Head and face at p. `gaze`: what he looks at. `lit`: his light is there and shines on him. */
  head(who: Who, f: Frame, p: P3, q: Quaternion, wide: number, tall: number, gaze: P3, m: Mood, lit: number) {
    this.body[who].light(this.body[who].put(p, q, wide, tall), 0, 0, lit); const dizzy = m.dizzy >= 0, big = 1 + 0.24 * m.alarm + (dizzy ? 0.15 : 0);
    for (const s of [-1, 1]) {
      this.at(0.205 * s, 0.15 + 0.03 * m.alarm, -0.35, p, q, wide, tall, A); this.eye.put(A, q, wide * big, tall * big * mix(1, 0.55, m.laugh));
      C.copy(gaze).sub(A).normalize(); D.copy(FRONT).applyQuaternion(q); C.lerp(D, 0.55).normalize(); QP.setFromUnitVectors(K.copy(D), C).multiply(q);
      if (dizzy) { B.copy(A).addScaledVector(D, 0.2 * wide * big); this.swirl.put(B, QP.copy(q).multiply(SPIN.setFromAxisAngle(FRONT, m.dizzy * 16 * s)), wide * big); }
      else { B.copy(A).addScaledVector(C, mix(0.185, 0.2, m.alarm) * wide * big); this.pupil.put(B, QP, wide * mix(1, 0.7, m.alarm), tall * mix(1, 0.7, m.alarm) * mix(1, 0.6, m.laugh)); }
      // the brow: cheeky, low at the nose; frightened, high at the nose
      const inner = mix(0.385, 0.53, m.alarm) + 0.06 * m.laugh, outer = mix(0.47, 0.43, m.alarm); this.at(0.07 * s, inner, -0.46, p, q, wide, tall, A); this.at(0.38 * s, outer, -0.34, p, q, wide, tall, B); this.rod(A, B, 0.85 * wide, DARK);
    }
    if (m.alarm > 0.5 || dizzy) this.oh.put(p, q, wide, tall); else { const k = 1 + 0.12 * m.laugh * Math.abs(Math.sin(f.clock * 19)); this.grin.put(p, q, wide, tall * k); }
  }
  /** One pair of wings; beat -1..1. fold 0 flat to him .. 1 far back. */
  wings(who: 'beetle' | 'moth', p: P3, q: Quaternion, size: number, beat: number, fold: number) {
    for (const s of [-1, 1]) { this.at(0.3 * s, 0.12, 0.3, p, q, size, size, A); const w = this.wing[who]; QL.setFromEuler(E.set(0, s > 0 ? -fold : Math.PI + fold, 0)); SPIN.setFromAxisAngle(FRONT, -s * beat); w.put(A, QP.copy(q).multiply(SPIN).multiply(QL), size); }
  }
  /** The stolen light, middle at p: the brightest thing on the road, with a halo behind him and a little one before. far 0..1 */
  light(p: P3, q: Quaternion, size: number, far: number, clock: number, seed: number) {
    this.lamps.light(this.lamps.put(p, q, size), 0, 0, 1); const k = 1 + 0.05 * Math.sin(clock * 9 + seed), { over, under } = this.kit; G.copy(p); G.z += 0.5 * size; under.spot(0, G, 1.75 * size * k, COOL, mix(0.6, 0.5, far), 0.1); over.spot(0, p, 0.5 * size * k, COOL, 0.8, 0.8, 0, 0, 0, 0.3 * size); over.spot(0, p, 1.0 * size * k, COOL, 0.22, 0, 0, 0, 0, 0.3 * size);
    under.floor(0, p.x, p.z, 2.2 * size, 2.2 * size, COOL, 0.18, 0, 0, 0, 0.06);
  }
  /** Both arms round the light; the hands at its sides. */
  hug(p: P3, q: Quaternion, wide: number, tall: number, lamp: P3) { for (const s of [-1, 1]) { this.at(0.4 * s, -0.27, -0.08, p, q, wide, tall, A); this.at(0.46 * s, -0.58, -0.3, p, q, wide, tall, B); C.set(0.19 * s * wide, -0.06 * wide, -0.06 * wide).applyQuaternion(q).add(lamp); this.limb(A, B, C, 1.1 * wide, HOTRED, CORAL); } }
  /** The short flash when it is knocked out of his arms. since 0 .. 0.12 s */
  flash(p: P3, since: number) { const k = clamp(1 - since / 0.12); if (k > 0) { this.kit.over.spot(0, p, 0.7 + since * 6, COOL, 0.9 * k, 0.9, 0, 0, 0, 0.1); this.kit.over.spot(6, p, 1.3 * k, WHITE, k, 0, 0, 0, since * 8, 0.1); } }
}
const all = new WeakMap<Kit, Kin>();
export const kinOf = (kit: Kit) => { let k = all.get(kit); if (!k) all.set(kit, k = new Kin(kit)); return k; };
