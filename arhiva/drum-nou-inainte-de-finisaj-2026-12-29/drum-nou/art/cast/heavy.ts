/**
 * What the dead, heavy things of the road share (docs/DRUM-NOU.md: "It's a thing? Dodge it."): barrel, cart, log, beam. No eyes, no lamp, no glow: thick timber, stone, dark iron, a dull gold hoop.
 * Solid = a geometry of flat faces, built once; Heavy = the way a thing comes: larger far away, tumbling when thrown, the bump of the landing, the knock.
 */
import { BufferGeometry, Color, Euler, Float32BufferAttribute, Matrix4, Quaternion } from 'three';
import { LANDS } from '../../types.ts';
import { clamp, DUST, hash, rnd, smooth, WHITE, type P3, type Tone } from '../things-ink.ts';
import { Many } from '../things-solid.ts';
import { Memory, V, type Frame, type Kit, type Thing } from './kit.ts';

const tone = (hex: string): Tone => { const c = new Color(hex); return [c.r, c.g, c.b]; };
/** Timber (its worn edges, its pale cut ends), stone (always lighter than the road), iron; GILT = the only accent. */
export const OAK = tone('#86705F'), PINE = tone('#A08B78'), BARK = tone('#665549'), WORN = tone('#CDAF88'), CUTWOOD = tone('#E9DABD'), RING = tone('#A48B70'), STONE = tone('#948B93'), PALESTONE = tone('#BBB0AC'), DARKSTONE = tone('#6A6474'), IRON = tone('#3A3546'), STEEL = tone('#6C667C'), GILT = tone('#D99A3A');
/** Kinds of things-solid.ts */ export const PAINT = 0, METAL = 2, WOOD = 7;
const M = new Matrix4(), S = V();
/** Draws one, stretched by its own three axes: `long` along x, `thick` across. */
export const place = (m: Many, p: P3, q: Quaternion, long: number, thick = long) => { const i = m.put(p, q, 1); m.mesh.setMatrixAt(i, M.compose(p, q, S.set(long, thick, thick))); return i; };

/** Flat faces, one geometry. */
export class Solid {
  private readonly at: number[] = []; private readonly nor: number[] = []; private readonly col: number[] = []; private readonly kind: number[] = [];
  /** A flat polygon, turned away from `mid`. */
  face(p: readonly P3[], mid: P3, col: Tone, kind: number) {
    const n = V(), c = V(); for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); c.add(a); }
    if (n.lengthSq() < 1e-12) return; n.normalize(); c.divideScalar(p.length); const flip = n.dot(c.sub(mid)) < 0; if (flip) n.negate();
    for (let i = 1; i < p.length - 1; i++) for (const v of flip ? [p[0], p[i + 1], p[i]] : [p[0], p[i], p[i + 1]]) { this.at.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z); this.col.push(...col); this.kind.push(kind); }
  }
  /** Middle, size, turned by (rx, ry, rz); `edge` = a worn, lighter bevel of that width along all edges. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: Tone, kind = WOOD, rx = 0, ry = 0, rz = 0, edge: Tone | null = null, bevel = 0.05, ends: Tone | null = null) {
    const q = new Quaternion().setFromEuler(new Euler(rx, ry, rz)), m = V(x, y, z), half = [w / 2, h / 2, d / 2], b = edge ? bevel : 0, at = (v: number[]) => V(v[0], v[1], v[2]).applyQuaternion(q).add(m);
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const u = (a + 1) % 3, v = (a + 2) % 3, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = [0, 0, 0]; p[a] = s * half[a]; p[u] = i * (half[u] - b); p[v] = j * (half[v] - b); return at(p); }); this.face(c, m, a === 0 && ends ? ends : col, a === 0 && ends ? PAINT : kind);
      if (b) for (const t of [-1, 1]) { const e = (k: number, side: boolean) => { const p = [0, 0, 0]; p[a] = s * (half[a] - (side ? b : 0)); p[u] = t * (half[u] - (side ? 0 : b)); p[v] = k * (half[v] - b); return at(p); }; this.face([e(-1, false), e(1, false), e(1, true), e(-1, true)], m, edge!, kind); }
    }
    if (b) for (let i = 0; i < 8; i++) { const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1], c = [0, 1, 2].map((a) => at([0, 1, 2].map((k) => s[k] * (half[k] - (k === a ? 0 : b))))); this.face(c, m, edge!, kind); }
    return this;
  }
  /** Turned round the x axis through (y, z) from a profile of [x, radius]; the colour may differ for each side and each piece. */
  turn(line: readonly (readonly [number, number])[], n: number, col: (side: number, piece: number) => Tone, kind: number, y = 0, z = 0, rough = 0, off = 0) {
    const p = (x: number, r: number, i: number) => { const a = (i % n + off) / n * Math.PI * 2, b = r * (1 + rough * hash(i % n, Math.round(x * 3))); return V(x, y + Math.cos(a) * b, z + Math.sin(a) * b); };
    for (let l = 1; l < line.length; l++) { const [x0, r0] = line[l - 1], [x1, r1] = line[l], end = Math.abs(x1 - x0) < 0.02, mid = V(end ? x0 - Math.sign(x0) * 0.3 : (x0 + x1) / 2, y, z); for (let i = 0; i < n; i++) this.face(r1 < 0.001 ? [p(x0, r0, i), p(x0, r0, i + 1), V(x1, y, z)] : r0 < 0.001 ? [V(x0, y, z), p(x1, r1, i), p(x1, r1, i + 1)] : [p(x0, r0, i), p(x0, r0, i + 1), p(x1, r1, i + 1), p(x1, r1, i)], mid, col(i, l - 1), kind); } return this;
  }
  /** A rough boulder: a ball of few faces, dented by its seed; pale where it looks up. */
  rock(x: number, y: number, z: number, r: number, seed: number, flat = 0.85) {
    const m = V(x, y, z), rows = 4, n = 7, p = (l: number, i: number) => { const a = (i % n + (l % 2) * 0.5) / n * Math.PI * 2 + seed, b = l / rows * Math.PI, k = r * (1 + 0.16 * hash(l * 7 + (l % rows ? i % n : 0), seed)); return V(x + Math.sin(b) * Math.cos(a) * k, y + Math.cos(b) * k * flat, z + Math.sin(b) * Math.sin(a) * k); };
    for (let l = 0; l < rows; l++) for (let i = 0; i < n; i++) { const c = l === 0 ? PALESTONE : l === 1 ? (i + Math.round(seed)) % 3 ? STONE : PALESTONE : l === 2 ? (i % 2 ? STONE : DARKSTONE) : DARKSTONE; this.face(l === 0 ? [p(0, 0), p(1, i), p(1, i + 1)] : l === rows - 1 ? [p(l, i), p(l, i + 1), p(rows, 0)] : [p(l, i), p(l, i + 1), p(l + 1, i + 1), p(l + 1, i)], m, c, PAINT); } return this;
  }
  done() { const g = new BufferGeometry(); for (const [n, a, k] of [['position', this.at, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['aKind', this.kind, 1]] as const) g.setAttribute(n, new Float32BufferAttribute(a, k)); return g; }
}
/** One more shape for the kit: one draw call. */
export const shape = (kit: Kit, s: Solid, max: number, shadow = false) => { const m = new Many(s.done(), kit.body.material, max, shadow); kit.many.push(m); kit.root.add(m.mesh); return m; };

export interface Mind { seed: number; puff: number; landed: number; hit: boolean; hz: number; side: -1 | 1; z0: number }
export const memory = () => new Memory<Mind>(() => ({ seed: 0, puff: 0, landed: -1, hit: false, hz: 0, side: 1, z0: 0 }), (m, o) => { m.seed = hash(o.id, 5) * 3 + 3; m.puff = 0; m.landed = o.thrown && o.k < LANDS ? -1 : 9; m.hit = false; m.hz = 0; m.side = o.x > 0.1 ? 1 : o.x < -0.1 ? -1 : o.id % 2 ? 1 : -1; m.z0 = o.z; });
/** 1 far away .. 0: from 0.95 s before the touch on it has its true size. */
export const distant = (o: Thing) => (o.state === 'coming' || o.state === 'near' ? smooth(o.left, 0.95, 2.4) : 0);
/** The things in one lane are small far away: 1 until 1.3 s before the touch, true size from 0.7 s on. */
export const grown = (o: Thing) => (o.state === 'coming' || o.state === 'near' ? smooth(o.left, 0.7, 1.3) : 0);
/** The shared material lifts what is far out of the dusk; pale stone would turn white and look like a lamp: so much of its colour is left. */
export const dim = (z: number, f: Frame, least: number) => 1 - (1 - least) * smooth(z - f.hero.z, 4, 14);
/** Thrown and still in the air: 1 at the hand .. 0 at the landing. */
export const flying = (o: Thing) => (o.thrown && o.k < LANDS && o.state === 'coming' ? 1 - clamp(o.k / LANDS) : 0);
const P = V();
/** Dust along the ground, `wide` = half its width. */
export const dust = (kit: Kit, x: number, z: number, wide: number, n: number, size: number, on = 0) => { for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1; kit.bits.puff(P.set(x + u * wide, 0.14, z - 0.2), u * 2 + rnd(-0.5, 0.5), rnd(0.4, 1.2), on + rnd(-1, 0.5), DUST, size * rnd(0.7, 1.3), rnd(0.4, 0.65)); } };
/** The first picture after the landing: a heavy bump. Returns the hop that follows, in units. */
export const landing = (kit: Kit, o: Thing, m: Mind, f: Frame, wide: number, chips: Tone, weight = 1) => {
  if (flying(o) > 0) return 0; if (m.landed < 0) { m.landed = 0; dust(kit, o.x, o.z, wide, 12, 0.5 * weight); kit.chips.burst(P.set(o.x, 0.3, o.z - 0.2), 8, chips, 3, 3, 0, 0.12, 0.7, 0, wide * 0.6); } else m.landed += f.g;
  const s = m.landed; return s < 0.3 ? Math.sin(s / 0.3 * Math.PI) * 0.28 : s < 0.48 ? Math.sin((s - 0.3) / 0.18 * Math.PI) * 0.09 : 0;
};
/** He ran into it: once, splinters and dust; from there the thing is thrown aside. */
export const knock = (kit: Kit, o: Thing, m: Mind, f: Frame, y: number, chips: Tone) => {
  if (m.hit) return; m.hit = true; m.hz = Math.max(o.z, f.hero.z + 0.7); const d = o.x - f.hero.x; if (Math.abs(d) > 0.2) m.side = d > 0 ? 1 : -1;
  kit.chips.burst(P.set(f.hero.x, y, m.hz - 0.3), 16, chips, 4.5, 2.5, f.speed * 0.5, 0.13, 0.7, 0, 0.3); for (let i = 0; i < 8; i++) kit.bits.puff(P.set(f.hero.x + rnd(-0.8, 0.8), rnd(0.2, y + 0.2), m.hz), rnd(-2, 2), rnd(0.3, 1.2), f.speed * 0.5, DUST, rnd(0.35, 0.6), 0.6);
};
export const GONE = 0.9;
export { WHITE };
