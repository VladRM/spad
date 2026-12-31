/**
 * The spider's net over the whole road (cast/spider.ts), after things-net.ts: spokes, rings that hang through between them, ropes to the houses that sag under their own weight, dew on the threads. It gives way under the spider (`pull`)
 * and its feet find the threads (grip()). Struck, every thread parts where the line of the sword crosses it, and the ends whip to the sides, so that the way is free at once; not struck it stretches over the hero and tears.
 * Pooled: begin() makes an old one new. Pipes with real thickness, all of them one draw call.
 */
import { Quaternion } from 'three';
import { type Bits, clamp, hash, LIGHT, mix, PALE, rnd, SKY, smooth, V, VIOLET, WHITE, type P3, type Tone } from './things-ink.ts';
import type { Many } from './things-solid.ts';


/** Middle of the web; half of its width, how far up and down; spokes; rings; the houses its ropes go to. */
export const MID = V(0, 1.45, 0), SPOKES = 12, RINGS = 5;
const WIDE = 3.3, UP = 1.75, DOWN = 1.33, AT = [0.15, 0.32, 0.5, 0.68, 0.86] as const, HUB = SPOKES * RINGS, MIDS = HUB + 1, OUT = MIDS + SPOKES * RINGS, TIE = OUT + SPOKES;
/** Ropes: the spoke they go on from, where they end (x, y). */
const ROPES: readonly (readonly [number, number, number])[] = [[1, 5.4, 4.5], [5, -5.4, 4.5], [0, 5.3, 1.75], [6, -5.3, 1.75], [7, -4.9, 0.12], [11, 4.9, 0.12]], BASE = TIE + ROPES.length, MAX = BASE + 260, LINKS = 460;
/** The little lamps that are caught: ring, spoke. */
export const CAUGHT: readonly (readonly [number, number])[] = [[3, 1], [2, 5], [3, 7], [2, 10], [4, 4], [1, 8]];
const enum Of { ring, spoke, frame }
const THICK = [0.017, 0.022, 0.030] as const, P = V(), Q = V(), D = V(), YY = V(0, 1, 0), R = new Quaternion(), SPARK: readonly Tone[] = [WHITE, LIGHT, SKY], TORN: readonly Tone[] = [WHITE, PALE, VIOLET];

const SHADE: Tone = [1, 1, 1];
export class Net {
  live = false; state: 'whole' | 'cut' | 'torn' = 'whole'; z = 0; age = 0;
  private x = new Float32Array(MAX * 3); private o = new Float32Array(MAX * 3); /** 0 free, 1 tied to a house, 2 on the hero */ private held = new Uint8Array(MAX); /** a loose end */ private end = new Uint8Array(MAX); /** side it belongs to, once cut */ private way = new Int8Array(MAX); private n = 0;
  private a = new Int16Array(LINKS); private b = new Int16Array(LINKS); private rest = new Float32Array(LINKS); private short = new Float32Array(LINKS); private of = new Uint8Array(LINKS); /** last ring: its place in the order it is drawn, 0..1; otherwise -1 */ private turn = new Float32Array(LINKS); /** at the cut: 1 */ private rim = new Uint8Array(LINKS); private links = 0;
  private hook = new Float32Array(MAX * 3); private carry = 0; /** the hero wears it so long (age) */ private keep = 0.95; private x0 = 0;

  begin(z: number, seed: number) {
    this.live = true; this.state = 'whole'; this.z = z; this.age = 0; this.n = 0; this.links = 0; this.held.fill(0); this.rim.fill(0); this.end.fill(0); this.carry = 0;
    for (let s = 0; s < SPOKES; s++) for (let r = 0; r < RINGS; r++) this.point(this.on(s, AT[r] + 0.018 * hash(s + seed, r), P));
    this.point(P.set(0, MID.y, z));
    for (let s = 0; s < SPOKES; s++) for (let r = 0; r < RINGS; r++) { this.get(s * RINGS + r, P); this.get((s + 1) % SPOKES * RINGS + r, Q); P.lerp(Q, 0.5); P.x += (0 - P.x) * 0.10; P.y += (MID.y - P.y) * 0.10 - 0.025 - 0.022 * r; this.point(P); }
    for (let s = 0; s < SPOKES; s++) this.point(this.on(s, 1, P));
    for (const [, x, y] of ROPES) this.held[this.point(P.set(x, y, z))] = 1;
    for (let s = 0; s < SPOKES; s++) {
      this.link(HUB, s * RINGS, Of.spoke); for (let r = 1; r < RINGS; r++) this.link(s * RINGS + r - 1, s * RINGS + r, Of.spoke); this.link(s * RINGS + RINGS - 1, OUT + s, Of.spoke); this.link(OUT + s, OUT + (s + 1) % SPOKES, Of.frame);
      // the last ring grows over the top, from one side to the other: spokes 0..6, there the spider is at work
      for (let r = 0; r < RINGS; r++) { const m = MIDS + s * RINGS + r, late = r === RINGS - 1 && s < 6; this.link(s * RINGS + r, m, Of.ring, late ? s / 6 : -1); this.link(m, (s + 1) % SPOKES * RINGS + r, Of.ring, late ? (s + 0.5) / 6 : -1); }
    }
    for (let i = 0; i < ROPES.length; i++) this.link(OUT + ROPES[i][0], TIE + i, Of.frame);
  }
  /** Spoke s, share k of its length. The web is a rounded box, wider than high. */
  private on(s: number, k: number, out: P3) { const a = (s / SPOKES) * Math.PI * 2 + 0.06 * hash(s, 5) * (s % 6 ? 1 : 0), c = Math.cos(a), d = Math.sin(a), h = d > 0 ? UP : DOWN, l = (Math.abs(c / WIDE) ** 4 + Math.abs(d / h) ** 4) ** -0.25; return out.set(c * l * k, MID.y + d * l * k, this.z); }
  /** Where the last ring has got to, `k` 0..1. */
  tip(k: number, out: P3) { const u = clamp(k) * 6, s = Math.min(5, Math.floor(u)), f = (u - s) * 2; this.get(s * RINGS + RINGS - 1, P); this.get(MIDS + s * RINGS + RINGS - 1, Q); if (f > 1) { P.copy(Q); this.get((s + 1) * RINGS + RINGS - 1, Q); } return out.lerpVectors(P, Q, f > 1 ? f - 1 : f); }
  /** Point where a lamp hangs / a rope is tied (0..5 at the houses, then the corners of the frame). */
  lampAt(i: number, out: P3) { const [r, s] = CAUGHT[i]; return this.get(s * RINGS + r, out); }
  knotAt(i: number, out: P3) { return this.get(i < ROPES.length ? OUT + ROPES[i][0] : HUB, out); }
  private point(p: P3) { const i = Math.min(this.n, MAX - 1); this.n = i + 1; this.x[i * 3] = this.o[i * 3] = p.x; this.x[i * 3 + 1] = this.o[i * 3 + 1] = p.y; this.x[i * 3 + 2] = this.o[i * 3 + 2] = p.z; this.held[i] = 0; this.end[i] = 0; this.way[i] = p.x < 0 ? -1 : 1; return i; }
  private get(i: number, out: P3) { return out.set(this.x[i * 3], this.x[i * 3 + 1], this.x[i * 3 + 2]); }
  private link(a: number, b: number, of: Of, turn = -1) { if (this.links >= LINKS) return -1; const i = this.links++, x = this.x; this.a[i] = a; this.b[i] = b; this.of[i] = of; this.turn[i] = turn; this.rim[i] = 0; this.short[i] = 0; this.rest[i] = Math.hypot(x[a * 3] - x[b * 3], x[a * 3 + 1] - x[b * 3 + 1], x[a * 3 + 2] - x[b * 3 + 2]); return i; }
  private kick(i: number, vx: number, vy: number, vz: number) { const h = 1 / 120; this.o[i * 3] -= vx * h; this.o[i * 3 + 1] -= vy * h; this.o[i * 3 + 2] -= vz * h; }
  /** Parts link i at share k of its length; both ends are loose. */
  private part(i: number, k: number, bits: Bits, drift: number, colors: readonly Tone[], sparks: number) {
    const a = this.a[i], b = this.b[i], full = this.rest[i]; this.get(a, P); this.get(b, Q); P.lerp(Q, k); const u = this.point(P), w = this.point(P); this.end[u] = this.end[w] = 1; this.way[u] = this.way[a]; this.way[w] = this.way[b];
    this.b[i] = u; this.rest[i] = Math.max(0.03, full * k); const l = this.link(w, b, this.of[i]); if (l >= 0) this.rest[l] = Math.max(0.03, full * (1 - k)); if (sparks) bits.burst(P, sparks, colors, 4.5, 0.6, drift * 0.7, 0.06, 0.45);
  }

  /** `degrees` as in Intent.slash: 0 = to the right of the screen (-x), 90 = up. */
  cut(degrees: number, x: number, y: number, bits: Bits, drift: number) {
    this.state = 'cut'; this.age = 0; this.x0 = x; for (let i = 0; i < this.n; i++) if (this.held[i] === 2) this.held[i] = 0; const a = degrees * Math.PI / 180, dx = -Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, side = (i: number) => (this.x[i * 3] - x) * nx + (this.x[i * 3 + 1] - y) * ny;
    // besides the line of the sword a jagged tear runs up and down from him: whatever the direction of the cut, each half has only one side of the street to hold on to
    const tear = (i: number) => this.x[i * 3] - x - 0.28 * Math.sin(this.x[i * 3 + 1] * 5); for (let i = 0; i < this.n; i++) this.way[i] = tear(i) < 0 ? -1 : 1;
    for (let pass = 0; pass < 2; pass++) for (let i = 0, n = this.links; i < n; i++) { const f = pass ? tear : side, s = f(this.a[i]), e = f(this.b[i]); if (s * e >= 0 || (pass && this.way[this.a[i]] === this.way[this.b[i]])) continue; this.part(i, clamp(s / (s - e), 0.05, 0.95), bits, drift, SPARK, pass ? 1 : 3); }
    for (let i = 0; i < this.links; i++) { this.rim[i] = this.end[this.a[i]] || this.end[this.b[i]] ? 1 : 0; this.short[i] = this.of[i] === Of.frame ? 0.45 : 0.6; }
    for (let i = 0; i < this.n; i++) { if (this.held[i]) continue; const s = Math.sign(side(i)) || 1, near = Math.exp(-Math.abs(tear(i)) * 0.55), f = rnd(0.8, 1.2) * (this.end[i] ? 1.3 : 1); this.kick(i, (nx * s * 2 + this.way[i] * 11) * near * f, (ny * s * 4 + 1) * near * f, rnd(0, 3) * near); }
  }
  /** He was caught for good: from now on he wears it for the usual time. */
  stay() { this.keep = this.age + 0.95; }
  tear(hero: P3, bits: Bits, drift: number) {
    this.state = 'torn'; this.age = 0; this.keep = 1.6; this.x0 = hero.x; const inside = (i: number) => Math.abs(this.x[i * 3] - hero.x) < 0.95;
    for (let i = 0; i < this.n; i++) this.way[i] = this.x[i * 3] < hero.x ? -1 : 1;
    for (let i = 0, n = this.links; i < n; i++) if (inside(this.a[i]) !== inside(this.b[i])) this.part(i, 0.5, bits, drift, TORN, 1);
    for (let i = 0; i < this.links; i++) this.short[i] = inside(this.a[i]) && inside(this.b[i]) ? 0.3 : 0.55;
    // a few knots hold on to his head and shoulders, the rest hangs down around him
    for (let i = 0; i < OUT; i++) { const dx = this.x[i * 3] - hero.x, y = this.x[i * 3 + 1]; if (Math.abs(dx) > 0.7 || y < 0.9) continue; if (y > 1.9) this.pin(i, dx * 0.5, 1.72, 0.0); else if (y > 1.35) this.pin(i, dx * 0.6, 1.5, 0.36); else this.pin(i, (Math.sign(dx) || 1) * 0.42, 1.1, 0.12); }
    for (let i = 0; i < this.n; i++) if (!this.held[i]) this.kick(i, inside(i) ? rnd(-0.6, 0.6) : this.way[i] * 5, rnd(-0.5, 1.2), drift * (inside(i) ? 0.8 : 0.3));
  }
  private pin(i: number, x: number, y: number, z: number) { this.held[i] = 2; this.hook[i * 3] = x; this.hook[i * 3 + 1] = y; this.hook[i * 3 + 2] = z; }

  private sim(dt: number, hero: P3) {
    this.carry = Math.min(0.1, this.carry + dt); const h = 1 / 120, x = this.x, o = this.o, a = this.age, torn = this.state === 'torn', hold = torn && a < this.keep, pull = torn ? smooth(a, 0.02, 0.5) : smooth(a, 0, 0.22), push = (torn ? 25 : 90) * Math.exp(-a * 2.5);
    if (torn && !hold) for (let i = 0; i < this.n; i++) if (this.held[i] === 2) { this.held[i] = 0; this.kick(i, Math.sign(x[i * 3] - hero.x || 1) * rnd(2, 4), rnd(2, 4), rnd(-3, 1)); }
    while (this.carry >= h) {
      this.carry -= h;
      for (let i = 0; i < this.n; i++) {
        const j = i * 3; if (this.held[i] === 1) continue; if (this.held[i] === 2 && hold) { const w = Math.sin(a * 24 + i) * 0.05; x[j] += (hero.x + this.hook[j] + w - x[j]) * 0.4; x[j + 1] += (hero.y + this.hook[j + 1] - x[j + 1]) * 0.4; x[j + 2] += (hero.z + this.hook[j + 2] - x[j + 2]) * 0.4; o[j] = x[j]; o[j + 1] = x[j + 1]; o[j + 2] = x[j + 2]; continue; }
        const vx = (x[j] - o[j]) * 0.985, vy = (x[j + 1] - o[j + 1]) * 0.985, vz = (x[j + 2] - o[j + 2]) * 0.985, whip = this.end[i] ? 70 * Math.exp(-a * 2.6) : 0, q = a * 22 + i * 1.7, out = this.way[i] * x[j] < 2.7 && !(torn && Math.abs(x[j] - hero.x) < 0.95) ? push * this.way[i] : 0; o[j] = x[j]; o[j + 1] = x[j + 1]; o[j + 2] = x[j + 2];
        x[j] += vx + (Math.cos(q) * whip + out) * h * h; x[j + 1] += vy + (Math.sin(q) * whip - 8) * h * h; x[j + 2] += vz + Math.sin(q * 0.7) * whip * 0.5 * h * h; if (x[j + 1] < 0.09) { x[j + 1] = 0.09; o[j] = mix(o[j], x[j], 0.3); o[j + 2] = mix(o[j + 2], x[j + 2], 0.3); }
        if (hold) { const ex = x[j] - hero.x, ez = x[j + 2] - hero.z, d = Math.hypot(ex, ez); if (d < 0.4 && d > 1e-3 && x[j + 1] < hero.y + 1.6) { x[j] = hero.x + ex / d * 0.4; x[j + 2] = hero.z + ez / d * 0.4; } }
      }
      for (let k = 0; k < 5; k++) for (let i = 0; i < this.links; i++) {
        const a_ = this.a[i], b_ = this.b[i], j = a_ * 3, l = b_ * 3, ex = x[l] - x[j], ey = x[l + 1] - x[j + 1], ez = x[l + 2] - x[j + 2], d = Math.hypot(ex, ey, ez) || 1e-4, rest = this.rest[i] * (1 - this.short[i] * pull); if (d < rest) continue;
        const f = (d - rest) / d, ha = this.held[a_], hb = this.held[b_]; if (ha && hb) continue; const A = ha ? 0 : hb ? 1 : 0.5, B = 1 - A; x[j] += ex * f * A; x[j + 1] += ey * f * A; x[j + 2] += ez * f * A; x[l] -= ex * f * B; x[l + 1] -= ey * f * B; x[l + 2] -= ez * f * B;
      }
    }
  }
  /** How far the middle has given way under the spider. */
  readonly pull = V(); /** 0..1: at first sight the threads grow out of nothing */ grown = 1;
  /** The wind in the whole web, and how it trembles when he is near: moves p, a point of it at rest. */
  breathe(p: P3, clock: number, near: number) { const e = 1 - clamp((Math.abs(p.x) - 2.2) / 2.6), g = Math.exp(-(p.x * p.x + (p.y - MID.y) ** 2) * 0.55), w = Math.sin(clock * 1.7 + p.x * 0.7 + p.y * 0.5) * 0.08 + Math.sin(clock * 38 + p.x * 4 + p.y * 3) * 0.03 * near; p.x += this.pull.x * g; p.y += this.pull.y * g + (Math.sin(clock * 1.3 + p.x) * 0.018 + Math.sin(clock * 43 + p.x * 5) * 0.014 * near) * e; p.z += (w + 0.10) * e + this.pull.z * g; return p; }
  /** The point of spoke s so far from the middle: where a foot stands. */
  grip(s: number, far: number, clock: number, near: number, out: P3) { this.get(HUB, out); for (let r = 0; r <= RINGS; r++) { this.get(r < RINGS ? s * RINGS + r : OUT + s, Q); const d = Math.hypot(Q.x, Q.y - MID.y); if (d >= far || r === RINGS) { const e = Math.hypot(out.x, out.y - MID.y); out.lerp(Q, clamp((far - e) / Math.max(1e-3, d - e))); break; } out.copy(Q); } return this.breathe(out, clock, near); }
  /** Drop i of DEW, false = none there now. */
  dew(i: number, clock: number, near: number, out: P3) { if (this.state !== 'whole') return false; const s = i * 5 % SPOKES, r = 1 + (i * 7 + Math.floor(i / SPOKES)) % (RINGS - 1); this.get(i % 3 ? MIDS + s * RINGS + r : s * RINGS + r, out); this.breathe(out, clock, near); return true; }

  step(dt: number, hero: P3) { this.age += dt; if (this.state !== 'whole') this.sim(dt, hero); }
  /** `eye` = the camera: far threads are drawn a little thicker, so that they stay a net. */
  draw(pipe: Many, eye: P3, clock: number, near: number) {
    const whole = this.state === 'whole', cut = this.state === 'cut', a = this.age, cool = 1 - smooth(a, 0.25, 0.8);
    for (let i = 0; i < this.links; i++) {
      this.get(this.a[i], P); this.get(this.b[i], Q); if (whole) { this.breathe(P, clock, near); this.breathe(Q, clock, near); }
      const rope = whole && this.held[this.b[i]] === 1, n = rope ? 7 : 1, thick = Math.max(THICK[this.of[i]] * (whole || (cut && this.rim[i]) ? 1 : 0.8), P.distanceTo(eye) * 0.00125) * this.grown, lit = whole ? 0.12 * Math.sin(clock * 3 + P.x * 1.4 + P.y) : cut && this.rim[i] ? 1.1 * cool : 0.3 * cool; END.copy(Q); START.copy(P);
      for (let k = 0; k < n; k++) {
        if (rope) { const u = k / n, w = (k + 1) / n; P.lerpVectors(START, END, u); P.y -= 0.9 * u * (1 - u); Q.lerpVectors(START, END, w); Q.y -= 0.9 * w * (1 - w); }
        D.subVectors(Q, P); const long = D.length(); if (long < 0.004) continue; const j = pipe.put(P, R.setFromUnitVectors(YY, D.multiplyScalar(1 / long)), thick, long + thick * 0.5); pipe.light(j, lit);
      }
    }
  }
}
/** Drops of dew on a net. */
export const DEW = 30;
const START = V(), END = V();
