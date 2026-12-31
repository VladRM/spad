/**
 * What the moth and the looters' cart carry: a small street lamp of this town (teal roof, six panes), and one limb for legs, ropes and the hook it hung on. Three shapes, shared by both: at most three draw calls.
 * The lamp hangs from its ring at the origin and is .96 long. Captive it is pale lilac; free it burns warm. Never a globe in a golden cage: that is what the sword touches (lantern.ts).
 */
import { BufferGeometry, Color, Float32BufferAttribute, Quaternion } from 'three';
import { Ink, mix, PALE, V, VIOLET, WARM, type P3, type Tone } from '../things-ink.ts';
import { Many } from '../things-solid.ts';
import type { Kit } from './kit.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const TEAL = tone('#2FA79B'), DEEP = tone('#1C6A6A'), IRON = tone('#6A4A3C'), /** brighter than white: it shines by itself */ GLASS: Tone = [3.4, 2.7, 3.6], /** a warm flame behind it */ GOLDEN: Tone = [1.9, 0.62, 0.1], ASH: Tone = [1, 1, 1];
/** Kinds of things-solid.ts */ const PAINT = 0, METAL = 2, HOT = 4;
const CREAM = tone('#FFDFA0'), DOWN = V(0, -1, 0), A = V(), B = V(), C = V(), Q = new Quaternion();

/** Flat faces turned round the y axis from a profile of [radius, height]. */
export function turned(parts: readonly { line: readonly (readonly [number, number])[]; n: number; col: Tone; kind: number; x?: number; z?: number }[]) {
  const at: number[] = [], nor: number[] = [], col: number[] = [], kind: number[] = [];
  for (const p of parts) {
    const mid = p.line.reduce((s, [, y]) => s + y, 0) / p.line.length, ox = p.x ?? 0, oz = p.z ?? 0;
    const face = (a: P3, b: P3, c: P3) => {
      const n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.lengthSq() < 1e-10) return; n.normalize(); const out = a.clone().add(b).add(c).divideScalar(3); out.y -= mid; const flip = n.dot(out) < 0; if (flip) n.negate();
      for (const v of flip ? [a, c, b] : [a, b, c]) { at.push(v.x + ox, v.y, v.z + oz); nor.push(n.x, n.y, n.z); col.push(...p.col); kind.push(p.kind); }
    };
    const point = (r: number, y: number, i: number) => V(Math.cos(i / p.n * Math.PI * 2) * r, y, Math.sin(i / p.n * Math.PI * 2) * r);
    for (let l = 1; l < p.line.length; l++) for (let i = 0; i < p.n; i++) { const [r0, y0] = p.line[l - 1], [r1, y1] = p.line[l], a = point(r0, y0, i), b = point(r0, y0, i + 1), c = point(r1, y1, i + 1), d = point(r1, y1, i); face(a, b, c); face(a, c, d); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(at, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('aKind', new Float32BufferAttribute(kind, 1)); return g;
}
const corner = (i: number, r: number) => ({ x: Math.cos(i / 6 * Math.PI * 2) * r, z: Math.sin(i / 6 * Math.PI * 2) * r });
const lampShape = (glass: Tone) => turned([
  { line: [[0, 0.02], [0.05, 0], [0.05, -0.12], [0, -0.14]], n: 5, col: IRON, kind: METAL },
  { line: [[0, -0.1], [0.11, -0.14], [0.2, -0.24], [0.43, -0.38], [0.43, -0.43], [0, -0.43]], n: 6, col: TEAL, kind: PAINT },
  { line: [[0.27, -0.43], [0.2, -0.84]], n: 6, col: glass, kind: HOT },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ line: [[0.028, -0.42], [0.028, -0.86]] as const, n: 4, col: DEEP, kind: PAINT, ...corner(i, 0.24) })),
  { line: [[0, -0.83], [0.25, -0.83], [0.23, -0.9], [0.08, -0.93], [0, -0.98]], n: 6, col: DEEP, kind: PAINT },
]);
/** One long, from the origin down. */
const rodShape = () => turned([{ line: [[0, 0], [0.05, 0], [0.05, -1], [0, -1]], n: 6, col: ASH, kind: PAINT }]);

export interface Plunder {
  /** Its ring at p, hanging by q. free 0..1: from captive lilac to warm and burning. halo 0..1: how much light round it. */
  lamp(p: P3, q: Quaternion, size: number, free: number, halo?: number, /** its glass is amber: the warm ones in a heap */ amber?: boolean): void;
  /** A limb or a taut rope from a to b, .1 thick times `thick`. */
  rod(a: P3, b: P3, thick: number, col: Tone): void;
}
const known = new WeakMap<Kit, Plunder>(), TINT: [number, number, number] = [0, 0, 0], FREE: Tone = [1.05, 0.9, 0.8];
export function plunder(kit: Kit): Plunder {
  const old = known.get(kit); if (old) return old;
  const add = (g: BufferGeometry, max: number, shadow: boolean) => { const m = new Many(g, kit.body.material, max, shadow); kit.many.push(m); kit.root.add(m.mesh); return m; }, lamps = add(lampShape(GLASS), 40, false), ambers = add(lampShape(GOLDEN), 40, false), rods = add(rodShape(), 90, false);
  const made: Plunder = {
    lamp(p, q, size, free, halo = 1, amber = false) { const many = amber ? ambers : lamps;
      for (let i = 0; i < 3; i++) TINT[i] = amber ? 0.95 : mix(0.95, FREE[i], free); const j = many.put(p, q, size); many.color(j, TINT); /* free, the glass has its own warm colour: the cyan light of the street would turn it green */ many.light(j, amber ? 0 : 0.5 * (1 - free), 0, amber ? 0.6 : 0.85 * free);
      A.set(0, -0.63 * size, 0).applyQuaternion(q).add(p); B.copy(kit.over.eye).sub(A).normalize(); A.addScaledVector(B, 0.3 * size);
      kit.over.spot(Ink.glow, A, mix(0.8, 1.15, free) * size, amber ? WARM : free > 0.5 ? CREAM : VIOLET, mix(0.3, 0.45, free) * halo); kit.over.spot(Ink.glow, A, mix(0.34, 0.45, free) * size, free > 0.5 ? WARM : PALE, mix(0.25, 0.12, free) * halo);
    },
    rod(a, b, thick, col) { C.copy(b).sub(a); const long = C.length(); if (long < 1e-3) return; Q.setFromUnitVectors(DOWN, C.divideScalar(long)); rods.color(rods.put(a, Q, thick, long), col); },
  };
  known.set(kit, made); return made;
}
