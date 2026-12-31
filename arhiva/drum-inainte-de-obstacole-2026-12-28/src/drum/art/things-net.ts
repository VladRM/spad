/**
 * The net of live wires between two posts: whole it hums; cut, every wire parts exactly where the line of the sword crosses it, the ends turn light blue and whip back to the posts;
 * not cut it tears off and hangs on the hero for a second. A true net: points, links between them, no more. Pooled: begin() makes an old one new.
 */
import { ROAD } from '../types.ts';
import { type Bits, type Brush, clamp, COPPER, hash, Ink, LIGHT, mix, PALE, rnd, SKY, smooth, V, VIOLET, WHITE, type P3, type Tone } from './things-ink.ts';

export const POST = ROAD / 2 + 0.45;
const END = POST - 0.33, ROWS = [0.52, 0.98, 1.42, 1.82, 2.29, 2.62] as const, COLS = 15, R = ROWS.length, GRID = COLS * R, MIDS = 7 * (R - 1), MAX = GRID + MIDS + 70, LINKS = 320;
const P = V(), Q = V(), SPARK: readonly Tone[] = [WHITE, LIGHT, SKY], TORN: readonly Tone[] = [WHITE, PALE, VIOLET], SEG = new Float32Array(6), DEAD: Tone = [0.10, 0.07, 0.16];
export class Net {
  live = false; state: 'whole' | 'cut' | 'torn' = 'whole'; z = 0; age = 0;
  private x = new Float32Array(MAX * 3); private o = new Float32Array(MAX * 3); /** 0 free, 1 held at a post, 2 on the hero */ private held = new Uint8Array(MAX); /** just cut: 1 */ private end = new Float32Array(MAX); private n = 0;
  private a = new Int16Array(LINKS); private b = new Int16Array(LINKS); private rest = new Float32Array(LINKS); private short = new Float32Array(LINKS); /** along the cut: 1 */ private rim = new Uint8Array(LINKS); private links = 0;
  private seed = 0; private zl = 0; private zr = 0; private hook = new Float32Array(MAX * 3); private carry = 0;

  /** The posts may stand a little nearer or farther than the net, clear of what is there already. */
  begin(z: number, zl: number, zr: number, seed: number) {
    this.live = true; this.state = 'whole'; this.z = z; this.zl = zl; this.zr = zr; this.seed = seed; this.age = 0; this.n = 0; this.links = 0; this.held.fill(0); this.rim.fill(0); this.end.fill(0); this.carry = 0;
    for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) { this.spot(r, c / (COLS - 1), P); const i = this.point(P); if (c === 0 || c === COLS - 1) this.held[i] = 1; if (c) this.link(i - 1, i); }
    for (let c = 1; c < COLS; c += 2) for (let r = 0; r < R - 1; r++) { const a = r * COLS + c, b = a + COLS; this.get(a, P); this.get(b, Q); P.add(Q).multiplyScalar(0.5); P.x += 0.05 * hash(c, r); const m = this.point(P); this.link(a, m); this.link(m, b); }
  }
  private spot(r: number, k: number, out: P3) { const s = 4 * k * (1 - k); return out.set(END * (1 - 2 * k), ROWS[r] - s * (0.08 + 0.1 * r / R) + 0.02 * hash(r, Math.round(k * 14)) * s, mix(this.zl, this.zr, k)); }
  private point(p: P3) { const i = Math.min(this.n, MAX - 1); this.n = i + 1; this.x[i * 3] = this.o[i * 3] = p.x; this.x[i * 3 + 1] = this.o[i * 3 + 1] = p.y; this.x[i * 3 + 2] = this.o[i * 3 + 2] = p.z; this.held[i] = 0; this.end[i] = 0; return i; }
  private get(i: number, out: P3) { return out.set(this.x[i * 3], this.x[i * 3 + 1], this.x[i * 3 + 2]); }
  private link(a: number, b: number) { if (this.links >= LINKS) return; const i = this.links++; this.a[i] = a; this.b[i] = b; const x = this.x; this.rest[i] = Math.hypot(x[a * 3] - x[b * 3], x[a * 3 + 1] - x[b * 3 + 1], x[a * 3 + 2] - x[b * 3 + 2]); this.short[i] = 0; }
  private kick(i: number, vx: number, vy: number, vz: number) { const h = 1 / 120; this.o[i * 3] -= vx * h; this.o[i * 3 + 1] -= vy * h; this.o[i * 3 + 2] -= vz * h; }
  /** Parts link i at share k of its length; both ends are loose. */
  private part(i: number, k: number, bits: Bits, drift: number, colors: readonly Tone[], sparks: number) {
    const a = this.a[i], b = this.b[i]; this.get(a, P); this.get(b, Q); P.lerp(Q, k); const u = this.point(P), w = this.point(P), full = this.rest[i]; this.end[u] = this.end[w] = 1; this.b[i] = u; this.rest[i] = Math.max(0.04, full * k); this.link(w, b); this.rest[this.links - 1] = Math.max(0.04, full * (1 - k)); bits.burst(P, sparks, colors, 4.5, 0.6, drift * 0.7, 0.07, 0.5);
  }

  /** `degrees` as in Intent.slash: 0 = to the right of the screen (-x), 90 = up. */
  cut(degrees: number, x: number, y: number, bits: Bits, drift: number) {
    this.state = 'cut'; this.age = 0; const a = degrees * Math.PI / 180, dx = -Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, side = (i: number) => (this.x[i * 3] - x) * nx + (this.x[i * 3 + 1] - y) * ny, n = this.links; let rows = 0;
    for (let i = 0; i < n; i++) {
      const s = side(this.a[i]), e = side(this.b[i]); if (s * e > 0 || s === e) continue; const flat = this.a[i] < GRID && this.b[i] < GRID, k = clamp(s / (s - e), 0.03, 0.97), r = Math.floor(this.a[i] / COLS);
      this.get(this.a[i], P); if (flat && Math.abs(P.x - x) < 1.3) rows |= 1 << r; this.part(i, k, bits, drift, SPARK, flat ? 4 : 2);
    }
    // a wire along the cut is hardly touched by it: the tear runs on, up and down from him, so that the road is free
    for (let r = 0; r < R; r++) if (!(rows >> r & 1)) { const c = clamp(Math.round((0.5 - (x + hash(r, this.seed) * 0.7) / (2 * END)) * (COLS - 1) - 0.5), 1, COLS - 3); this.part(r * (COLS - 1) + c, 0.5, bits, drift, SPARK, 4); }
    for (let i = 0; i < this.links; i++) { const own = (this.a[i] < GRID && this.b[i] < GRID) || this.end[this.a[i]] || this.end[this.b[i]]; const d = Math.min(Math.abs(side(this.a[i])), Math.abs(side(this.b[i]))); this.rim[i] = this.end[this.a[i]] || this.end[this.b[i]] || d < 0.3 ? 1 : 0; this.short[i] = this.rim[i] ? 0.45 : own ? 0.74 : 0.5; }   // the rest pulls itself back to the posts: the road is free
    for (let i = 0; i < this.n; i++) { if (this.held[i]) continue; const px = this.x[i * 3], s = Math.sign(side(i)) || 1, out = Math.sign(px) || 1, near = Math.exp(-Math.abs(side(i)) * 0.8), f = rnd(0.8, 1.2) * (this.end[i] ? 1.35 : 1); this.kick(i, (nx * s * 3.2 + out * 6) * near * f, (ny * s * 4 + 0.8) * near * f, rnd(-0.4, 2.2) * near); }
  }
  tear(hero: P3, bits: Bits, drift: number) {
    this.state = 'torn'; this.age = 0; const n = this.links, wide = 0.95, inside = (i: number) => Math.abs(this.x[i * 3] - hero.x) < wide;
    for (let i = 0; i < n; i++) if (inside(this.a[i]) !== inside(this.b[i])) this.part(i, 0.5, bits, drift, TORN, 3);
    for (let i = 0; i < this.links; i++) { const own = inside(this.a[i]) && inside(this.b[i]); this.short[i] = own ? 0.25 : 0.6; }
    // a few knots hold on to his head and shoulders, the rest hangs down around him
    for (let i = 0; i < GRID; i++) { const r = Math.floor(i / COLS), dx = this.x[i * 3] - hero.x; if (r < 2 || Math.abs(dx) > 0.62) continue; if (r === 5 && Math.abs(dx) < 0.3) this.pin(i, dx * 0.4, 1.68, 0.05); else if (r === 3 && Math.abs(dx) > 0.2) this.pin(i, Math.sign(dx) * 0.42, 1.12, 0.1); else if (r === 4) this.pin(i, dx * 0.5, 1.5, 0.34); }
    for (let i = 0; i < this.n; i++) if (!this.held[i]) this.kick(i, rnd(-0.6, 0.6), rnd(-0.5, 1.2), drift * (inside(i) ? 0.8 : 0.3));
  }
  private pin(i: number, x: number, y: number, z: number) { this.held[i] = 2; this.hook[i * 3] = x; this.hook[i * 3 + 1] = y; this.hook[i * 3 + 2] = z; }

  private sim(dt: number, hero: P3) {
    this.carry = Math.min(0.1, this.carry + dt); const h = 1 / 120, x = this.x, o = this.o, a = this.age, hold = this.state === 'torn' && a < 0.95, pull = this.state === 'cut' ? smooth(a, 0, 0.26) : smooth(a, 0.02, 0.5);
    if (this.state === 'torn' && a >= 0.95) for (let i = 0; i < this.n; i++) if (this.held[i] === 2) { this.held[i] = 0; this.kick(i, Math.sign(x[i * 3] - hero.x || 1) * rnd(2, 4), rnd(2, 4), rnd(-3, 1)); }
    while (this.carry >= h) {
      this.carry -= h;
      for (let i = 0; i < this.n; i++) {
        const j = i * 3; if (this.held[i] === 1) continue; if (this.held[i] === 2 && hold) { const w = Math.sin(a * 24 + i) * 0.05; x[j] += (hero.x + this.hook[j] + w - x[j]) * 0.4; x[j + 1] += (hero.y + this.hook[j + 1] - x[j + 1]) * 0.4; x[j + 2] += (hero.z + this.hook[j + 2] - x[j + 2]) * 0.4; o[j] = x[j]; o[j + 1] = x[j + 1]; o[j + 2] = x[j + 2]; continue; }
        const vx = (x[j] - o[j]) * 0.985, vy = (x[j + 1] - o[j + 1]) * 0.985, vz = (x[j + 2] - o[j + 2]) * 0.985, whip = this.end[i] ? 85 * Math.exp(-a * 2.6) : 0, q = a * 22 + i * 1.7; o[j] = x[j]; o[j + 1] = x[j + 1]; o[j + 2] = x[j + 2];
        x[j] += vx + Math.cos(q) * whip * h * h; x[j + 1] += vy + (Math.sin(q) * whip - 8) * h * h; x[j + 2] += vz + Math.sin(q * 0.7) * whip * 0.5 * h * h; if (x[j + 1] < 0.09) { x[j + 1] = 0.09; o[j] = mix(o[j], x[j], 0.3); o[j + 2] = mix(o[j + 2], x[j + 2], 0.3); }
        if (hold) { const ex = x[j] - hero.x, ez = x[j + 2] - hero.z, d = Math.hypot(ex, ez); if (d < 0.4 && d > 1e-3 && x[j + 1] < hero.y + 1.6) { x[j] = hero.x + ex / d * 0.4; x[j + 2] = hero.z + ez / d * 0.4; } }
      }
      for (let k = 0; k < 5; k++) for (let i = 0; i < this.links; i++) {
        const a_ = this.a[i], b_ = this.b[i], j = a_ * 3, l = b_ * 3, ex = x[l] - x[j], ey = x[l + 1] - x[j + 1], ez = x[l + 2] - x[j + 2], d = Math.hypot(ex, ey, ez) || 1e-4, rest = this.rest[i] * (1 - this.short[i] * pull); if (d < rest) continue;
        const f = (d - rest) / d, ha = this.held[a_], hb = this.held[b_]; if (ha && hb) continue; const A = ha ? 0 : hb ? 1 : 0.5, B = 1 - A; x[j] += ex * f * A; x[j + 1] += ey * f * A; x[j + 2] += ez * f * A; x[l] -= ex * f * B; x[l + 1] -= ey * f * B; x[l + 2] -= ez * f * B;
      }
    }
  }

  /** `dt` of the game for its moves. */
  draw(ink: Brush, bits: Bits, clock: number, near: number, show: number, dt: number, hero: P3) {
    this.age += dt; const whole = this.state === 'whole', cut = this.state === 'cut', a = this.age, x = this.x, far = clamp(1.3 - (this.z - ink.eye.z) / 60, 0.6, 1) * show;
    if (!whole) this.sim(dt, hero);
    const dim = whole ? 1 : mix(1, 0.16, smooth(a, 0.35, 1.3)), blue = cut ? 1 - 0.55 * smooth(a, 0.5, 1.4) : 0, body = whole ? PALE : blue ? LIGHT : PALE, halo = whole ? (near ? PALE : VIOLET) : blue ? SKY : VIOLET, hum = whole ? 0.03 + near * 0.03 : 0;
    // cut: only the two edges along the cut keep their light for a while, the rest is thin and goes dark at once, so that the road is seen
    const rest = cut ? 0.5 * (1 - smooth(a, 0.02, 0.26)) : dim, edge = cut ? 1 - smooth(a, 0.35, 0.9) : dim, thin = cut ? 0.6 : 1;
    for (let i = 0; i < this.links; i++) {
      const j = this.a[i] * 3, l = this.b[i] * 3; SEG[0] = x[j]; SEG[1] = x[j + 1]; SEG[2] = x[j + 2]; SEG[3] = x[l]; SEG[4] = x[l + 1]; SEG[5] = x[l + 2];
      if (hum) { const u = Math.sin(clock * 31 + SEG[0] * 5 + SEG[1] * 3) * hum, w = Math.sin(clock * 31 + SEG[3] * 5 + SEG[4] * 3) * hum; SEG[2] += this.held[this.a[i]] ? 0 : u; SEG[5] += this.held[this.b[i]] ? 0 : w; SEG[1] += this.held[this.a[i]] ? 0 : u * 0.4; SEG[4] += this.held[this.b[i]] ? 0 : w * 0.4; }
      // current that runs through it: brighter and darker places wander along; copper underneath
      const lit = this.rim[i] ? edge : rest, slim = this.rim[i] ? 1 : thin;
      const run = 0.62 + 0.38 * Math.sin(clock * 9 + SEG[0] * 2.4 + SEG[1] * 1.7 + this.seed), glow = far * lit * (whole ? mix(0.55 + 0.4 * run, 1, near) : 1);
      ink.line(SEG, 2, 0.12 * slim, 0.12 * slim, halo, glow * (0.5 + near * 0.15), 0, 0.9, 0); if (cut) ink.line(SEG, 2, 0.03, 0.03, DEAD, far * 0.8 * (1 - lit), 0, 0, 1);
      ink.line(SEG, 2, 0.034 * slim, 0.034 * slim, !cut && dim < 0.5 ? COPPER : body, far * (cut ? lit : mix(0.45, 0.95, dim)) * (whole ? 0.75 + 0.25 * run : 1), 0.5 * lit, 0.3, 0.8);
    }
    // knots
    for (let r = 0; r < R; r++) for (let c = 1; c < COLS; c += 2) { const i = r * COLS + c; this.get(i, P); ink.spot(Ink.glow, P, 0.105, cut || whole || dim > 0.4 ? body : COPPER, far * (cut ? rest : mix(0.5, 1, dim)), 1, 0, 0.7); }
    if (whole) {
      // beads of light that hurry along, sparks that jump from wire to wire
      for (let r = 0; r < R; r++) { const k = (clock * (0.34 + 0.1 * hash(r, 3)) + hash(r, 1) + 2) % 1, u = r % 2 ? k : 1 - k; this.spot(r, u, P); ink.spot(Ink.glow, P, 0.24, PALE, 0.8 * far, 0.8); if (r % 2) ink.spot(Ink.glint, P, 0.3, PALE, 0.6 * far); }
      for (let i = 0; i < 3; i++) { const s = Math.floor(clock * 14) + i * 31 + this.seed; if (hash(s, 4) < 0) continue; const k = 0.5 + 0.42 * hash(s, 1), r = Math.min(R - 2, Math.floor((hash(s, 2) * 0.5 + 0.5) * (R - 1))); this.spot(r, k, P); this.spot(r + 1, k + 0.05, Q); ink.bolt(P, Q, 5, 0.22, 0.035 + near * 0.01, s, WHITE, VIOLET, far); }
      if (dt > 0 && Math.random() < dt * 9) { this.spot(Math.floor(rnd(0, R)), rnd(0.1, 0.9), P); bits.one(P, rnd(-1.5, 1.5), rnd(0, 2), rnd(-1, 0.5), PALE, 0.05, 0.45); }
    } else if (a < 0.8) {
      const g = 1 - a / 0.8, c = blue ? LIGHT : PALE, grow = smooth(a, 0, 0.06) * (blue ? 1 : 0.4); for (let i = GRID + MIDS; i < this.n; i++) { this.get(i, P); ink.spot(Ink.glow, P, 0.11 * g + 0.05, c, g * grow * (i % 2 ? 0.9 : 0.5), 0.6); if (dt > 0 && Math.random() < dt * 9 * g) bits.one(P, rnd(-3, 3), rnd(-1, 3), rnd(0, 5), c, 0.055, 0.4); }
    }
  }
}
