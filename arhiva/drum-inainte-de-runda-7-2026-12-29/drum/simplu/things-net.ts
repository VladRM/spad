/** The net of live wires: whole it hums, cut it parts exactly along the line of the sword, not cut it tears and hangs on the hero. Every wire is a small rope. */
import { ROAD } from './types.ts';
import { type Bits, type Brush, clamp, GOLD, hash, Ink, LIGHT, mix, PALE, rnd, V, VIOLET, WHITE, type P3 } from './things-ink.ts';

export const POST = { x: ROAD / 2 + 0.3, high: 3.0 } as const;
const X = POST.x, SEG = 26, NODES = 13;
/** Height at the left and at the right post (left = +x), sag. */
const WIRES: readonly (readonly [number, number, number])[] = [
  [2.8, 2.8, 0.2], [2.32, 2.36, 0.17], [1.88, 1.84, 0.16], [1.4, 1.44, 0.15], [0.96, 0.92, 0.12], [0.45, 0.48, 0.08],
  [0.45, 2.36, 0.08], [2.36, 0.45, 0.08], [0.96, 2.8, 0.1], [2.8, 0.96, 0.1], [0.45, 1.44, 0.06], [1.4, 0.48, 0.06],
];
const wireAt = (w: number, k: number, out: P3, z: number) => { const [a, b, s] = WIRES[w]; return out.set(X * (1 - 2 * k), mix(a, b, k) - s * 4 * k * (1 - k), z); };
interface Rope { p: Float32Array; o: Float32Array; rest: number; /** first node held at a post */ held: boolean; /** node that hangs on the hero, -1 none */ hook: number; dx: number; dy: number; dz: number; w: number }
const P = V(), Q = V(), R = V(), LINE = new Float32Array(3 * 40);

export class Net {
  ropes: Rope[] = []; age = 0; torn = false; private readonly line = { x: 0, y: 0, dx: 0, dy: 0, on: false };
  constructor(readonly z: number, private readonly seed: number) {}
  get broken() { return this.ropes.length > 0; }

  whole(ink: Brush, bits: Bits, clock: number, near: number, dt: number) {
    const far = clamp(1.25 - (this.z - ink.eye.z) / 60, 0.55, 1), hum = 0.5 + 0.5 * Math.sin(clock * 21);
    for (let w = 0; w < WIRES.length; w++) {
      for (let i = 0; i <= SEG; i++) { const k = i / SEG; wireAt(w, k, P, this.z); const s = Math.sin(k * Math.PI); LINE[i * 3] = P.x; LINE[i * 3 + 1] = P.y + s * 0.025 * Math.sin(clock * 34 + w * 2 + k * 14); LINE[i * 3 + 2] = P.z + s * 0.04 * Math.sin(clock * 29 + w + k * 11); }
      ink.line(LINE, SEG + 1, 0.055 + near * 0.012, 0.055 + near * 0.012, near ? '#C4D4FF' : '#A98CFB', far * (0.85 + near * 0.15), 0.12 + 0.4 * hum * near, 0.7, 0.7);
      // a spark that runs along
      const k = (clock * (0.32 + 0.1 * hash(w, 3)) + hash(w, 1) + 2) % 1, d = w % 2 ? k : 1 - k; wireAt(w, d, P, this.z); ink.spot(Ink.glow, P, 0.26, PALE, 0.8 * far, 0.8); ink.spot(Ink.glint, P, 0.34, PALE, 0.7 * far);
      if (Math.random() < dt * 1.2) bits.one('spark', P, V(rnd(-1.5, 1.5), rnd(0, 2), rnd(-1, 0.5)), PALE, 0.05, 0.4);
    }
    // it jumps over from wire to wire
    for (let i = 0; i < 2; i++) { const s = Math.floor(clock * 15) + i * 31 + this.seed, on = hash(s, 4); if (on < 0) continue; const k = 0.5 + 0.42 * hash(s, 1), a = Math.floor((hash(s, 2) * 0.5 + 0.5) * 5); ink.bolt(wireAt(a, k, P, this.z), wireAt(a + 1, k + 0.05, Q, this.z), 5, 0.2, 0.035, s, PALE, VIOLET, far); }
  }

  private rope(w: number, a: number, b: number, held: boolean): Rope {
    const p = new Float32Array(NODES * 3), o = new Float32Array(NODES * 3); let long = 0;
    for (let i = 0; i < NODES; i++) { wireAt(w, mix(a, b, i / (NODES - 1)), P, this.z); p[i * 3] = P.x; p[i * 3 + 1] = P.y; p[i * 3 + 2] = P.z; if (i) long += P.distanceTo(Q); Q.copy(P); }
    o.set(p); const r = { p, o, rest: long / (NODES - 1), held, hook: -1, dx: 0, dy: 0, dz: 0, w }; this.ropes.push(r); return r;
  }
  /** `degrees` as in Intent.slash: 0 = to the right of the screen (-x), 90 = up. */
  cut(degrees: number, x: number, y: number, bits: Bits, drift: number) {
    const a = degrees * Math.PI / 180, dx = -Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx; Object.assign(this.line, { x, y, dx, dy, on: true }); this.age = 0;
    const side = (p: P3) => (p.x - x) * nx + (p.y - y) * ny;
    for (let w = 0; w < WIRES.length; w++) {
      let at = -1, close = 9, best = 0.5, last = side(wireAt(w, 0, P, this.z));
      for (let i = 1; i <= 60; i++) { const s = side(wireAt(w, i / 60, P, this.z)); if (s * last <= 0 && at < 0) at = (i - 1 + last / (last - s || 1)) / 60; last = s; if (Math.abs(s) < close) { close = Math.abs(s); best = i / 60; } }
      // a wire that runs along the cut is not touched by it: it comes off at a post and is flung aside whole
      if (at < 0.03 || at > 0.97) at = Math.abs(best - 0.5) < 0.42 ? best : w % 2 ? 0.04 : 0.96;
      wireAt(w, at, P, this.z); bits.burst('spark', P, 5, [WHITE, LIGHT, PALE], 5, R.set(0, 0.6, drift * 0.7), 0.07, 0.5);
      for (const [from, to] of [[0, at], [1, at]] as const) {
        if (Math.abs(to - from) < 0.05) continue; const r = this.rope(w, from, to, true); wireAt(w, mix(from, to, 0.7), Q, this.z);
        const s = Math.sign(side(Q)) || 1, out = Math.sign(Q.x) || 1, f = rnd(0.8, 1.25); r.dx = (nx * s * 4.5 + out * 4) * f; r.dy = (ny * s * 5.5 + 0.8) * f; r.dz = rnd(-0.5, 2.6);
      }
    }
  }
  tear(x: number, bits: Bits, drift: number) {
    this.age = 0; this.torn = true;
    for (let w = 0; w < WIRES.length; w++) {
      const k = clamp(0.5 - x / (2 * X), 0.2, 0.8), d = 0.17 + 0.05 * hash(w, 8), hang = w % 2 === 1 || w === 2; wireAt(w, k, P, this.z); bits.burst('spark', P, 4, [WHITE, PALE, VIOLET], 3.5, R.set(0, 0.5, drift * 0.8), 0.06, 0.45);
      for (const [from, to] of [[0, hang ? k - d : k], [1, hang ? k + d : k]] as const) { const r = this.rope(w, from, to, true); r.dx = (from ? -1 : 1) * rnd(1.5, 4); r.dy = rnd(0, 2); r.dz = rnd(1, 3.5); }
      if (hang) { const r = this.rope(w, k - d, k + d, false); r.hook = 5 + Math.round(1 + hash(w, 2)); r.dz = 2; }
    }
  }
  /** False when nothing is left of it. */
  parts(ink: Brush, bits: Bits, dt: number, hero: P3): boolean {
    this.age += dt; const life = this.torn ? 1.5 : 1.25, fade = 1 - clamp((this.age - life * 0.55) / (life * 0.45)); if (fade <= 0) return false;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps, a = this.age, free = this.torn ? '#B9A6F5' : LIGHT;
    for (const r of this.ropes) {
      const { p, o } = r, shrink = r.held ? mix(1, 0.42, clamp(a / 0.3)) : mix(1, 0.7, clamp(a / 0.3)), hooked = r.hook >= 0 && a < 0.95;
      for (let s = 0; s < steps && dt > 0; s++) {
        const push = a < 0.06 ? 1 : 0;
        for (let i = r.held ? 1 : 0; i < NODES; i++) {
          const k = i / (NODES - 1), j = i * 3; if (push && a <= dt + 1e-6 && s === 0) { o[j] = p[j] - r.dx * k * h; o[j + 1] = p[j + 1] - r.dy * k * h; o[j + 2] = p[j + 2] - r.dz * k * h; }
          const vx = (p[j] - o[j]) * 0.988, vy = (p[j + 1] - o[j + 1]) * 0.988, vz = (p[j + 2] - o[j + 2]) * 0.988, whip = r.held ? k * k * 60 * Math.exp(-a * 3.2) : 0, q = a * 23 + r.w * 1.7 - k * 5;
          o[j] = p[j]; o[j + 1] = p[j + 1]; o[j + 2] = p[j + 2]; p[j] += vx + Math.cos(q) * whip * h * h; p[j + 1] += vy + (Math.sin(q) * whip - 7) * h * h; p[j + 2] += vz + Math.sin(q * 0.7) * whip * 0.5 * h * h; if (p[j + 1] < 0.08) p[j + 1] = 0.08;
        }
        if (hooked) { const j = r.hook * 3; p[j] = hero.x + 0.12 * hash(r.w); p[j + 1] = hero.y + mix(0.55, 1.5, r.w / 11); p[j + 2] = hero.z + 0.26; }
        for (let n = 0; n < 5; n++) for (let i = 1; i < NODES; i++) {
          const x = (i - 1) * 3, y = i * 3, ex = p[y] - p[x], ey = p[y + 1] - p[x + 1], ez = p[y + 2] - p[x + 2], d = Math.hypot(ex, ey, ez) || 1e-4, f = (d - r.rest * shrink) / d, A = (r.held && i === 1) || (hooked && i - 1 === r.hook) ? 0 : hooked && i === r.hook ? 1 : 0.5, B = 1 - A;
          p[x] += ex * f * A; p[x + 1] += ey * f * A; p[x + 2] += ez * f * A; p[y] -= ex * f * B; p[y + 1] -= ey * f * B; p[y + 2] -= ez * f * B;
        }
      }
      ink.line(p, NODES, 0.05, 0.075, a < 0.12 ? WHITE : free, fade, 0.6, 0.6, 0.6); const e = (NODES - 1) * 3; P.set(p[e], p[e + 1], p[e + 2]);
      if (a < 0.7) { const g = 1 - a / 0.7; ink.spot(Ink.glow, P, 0.2 * g + 0.06, free, g * 0.75, 0.8); if (Math.random() < dt * 22 * g) bits.one('spark', P, V(rnd(-3, 3), rnd(-1, 3), rnd(0, 6)), free, 0.06, 0.4); }
    }
    // the line of the cut itself, for a blink
    const c = this.line; if (c.on && a < 0.2) { const k = a / 0.2, long = 3.6; for (let i = 0; i < 9; i++) { const s = (i / 8 * 2 - 1) * long; LINE[i * 3] = c.x + c.dx * s; LINE[i * 3 + 1] = c.y + c.dy * s; LINE[i * 3 + 2] = this.z - 0.05; } ink.line(LINE, 9, 0.24 * (1 - k), 0.24 * (1 - k), LIGHT, 1 - k * k, 1, 0.8); }
    return true;
  }
}
export { GOLD };
