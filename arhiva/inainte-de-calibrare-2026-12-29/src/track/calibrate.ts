/**
 * Learns the two band colours in the player's own light and checks them against the room and the clothes.
 * What matters is that a coloured patch is NEW since the background sample, in line with the sword hand and unlike the
 * player's own skin; which colour it is, or how pale, hardly does. Everything stays in memory and is overwritten.
 */
import { BlobFinder, type Blob } from './blobs';
import { ColorTable, JOIN, SWATCH_NAMES, hueDiff, hueOf, makeModel, nearestSwatch, nominalModel, skinDist, skinOf, type Skin } from './color';
import type { CalHint, CalPhase, CalResult, CalState, ColorCheck, ColorModel, Hand, Landmarks, Outline, PickResult, Planes, SaberProfile, Vec, ZoneReason, ZoneReport } from './types';

const BG_MS = 1200, HOLD_MS = 1000;
/** Patches may vanish this long before the hold starts over; nobody seen for this long = 'nobody'. */
const LAPSE = 350, NOBODY = 300;
/** The same strong pair in the circles for this long is believed even if the background sample already had it. */
const STUBBORN = 1500;
/** Coarse grid: cells, hue bins of 10 degrees, chroma levels. */
const GX = 48, GY = 27, HB = 36, LEVELS = [9, 13, 16, 20, 25, 31, 38, 46, 55, 66, 80], NL = LEVELS.length;
const RAD = Math.PI / 180;
/** Least chroma: of a pixel to look at, of a band that is new here, of a band without that proof. */
const COLOURED = 12, NEW_BAND = 18, FAR_BAND = 22, OLD_BAND = 26;
/** Chroma change that counts as new. */
const NEW = 11;
/** The tracker tells the bands apart by hue only. */
const MIN_GAP = 28 * RAD, PICK_GAP = 22 * RAD;
/** Most people, most light; used until the face has been seen. */
const ANY_SKIN: Skin = { a: -0.11, b: 0.14, r: 0.085 };

const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const quant = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0; };
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;

/** Colour counts of a scene. */
class Census {
  private n = new Float32Array(GX * GY * HB * NL);
  private body = new Float32Array(GX * GY);
  frames = 0; w = 1; h = 1; aspect = 1;
  clear() { this.n.fill(0); this.body.fill(0); this.frames = 0; }

  add(p: Planes, lm: Landmarks, aspect: number, skin: Skin | null, skip: ((x: number, y: number) => boolean) | null = null) {
    this.w = p.w; this.h = p.h; this.aspect = aspect; this.frames++;
    const { w, h, y: Y, u: U, v: V } = p, low = LEVELS[0] ** 2;
    // Every second pixel each way is plenty for a count.
    for (let y = 0; y < h; y += 2) {
      const gy = (y * GY / h | 0) * GX;
      for (let x = 0; x < w; x += 2) {
        const i = y * w + x, u = U[i] - 128, v = V[i] - 128, c2 = u * u + v * v;
        if (c2 < low || (skip && skip(x, y))) continue;
        const c = Math.sqrt(c2), hb = Math.min(HB - 1, (Math.atan2(v, u) / Math.PI + 1) * HB / 2 | 0);
        if (skin && skinDist(skin, Y[i], u, v) < skin.r) continue;
        let l = NL - 1; while (c < LEVELS[l]) l--;
        this.n[((gy + (x * GX / w | 0)) * HB + hb) * NL + l] += 4;
      }
    }
    if (lm) for (let g = 0; g < GX * GY; g++) if (onBody(lm, ((g % GX) + 0.5) / GX, ((g / GX | 0) + 0.5) / GY, aspect)) this.body[g]++;
  }

  /** Pixels per frame of this colour in one cell, at least `min` strong. */
  cell(g: number, m: ColorModel, min = m.chromaJoin): number {
    const hue = hueOf(m), tol = m.hueTol + 0.05; let s = 0;
    for (let b = 0; b < HB; b++) {
      if (Math.abs(hueDiff((b + 0.5) / HB * 2 * Math.PI - Math.PI, hue)) > tol) continue;
      for (let l = 0; l < NL; l++) if (LEVELS[l] >= min * 0.93) s += this.n[(g * HB + b) * NL + l];
    }
    return s / Math.max(1, this.frames);
  }

  /** All of this colour, ignoring scattered pixels; the densest place; whether that is on the player. */
  look(m: ColorModel): { px: number; at: Vec | null; body: boolean } {
    const c = new Float32Array(GX * GY); let px = 0, top = -1, best = 0;
    const cellPx = this.w * this.h / (GX * GY), least = Math.max(2, cellPx * 0.04);
    // As in the tracker, pale pixels only count next to strong ones: a dull plant is not neon tape.
    const seed = c.map((_, g) => this.cell(g, m, m.chromaSeed));
    for (let g = 0; g < c.length; g++) {
      let s = 0; around(g, k => { s = Math.max(s, seed[k]); });
      if (s < least) continue;
      const v = this.cell(g, m); if (v >= least) { c[g] = v; px += v; }
    }
    for (let g = 0; g < c.length; g++) {
      if (!c[g]) continue;
      let s = 0; around(g, k => { s += c[k]; });
      if (s > best) { best = s; top = g; }
    }
    if (top < 0) return { px: 0, at: null, body: false };
    let x = 0, y = 0, s = 0, b = 0;
    around(top, k => { x += c[k] * ((k % GX) + 0.5); y += c[k] * ((k / GX | 0) + 0.5); s += c[k]; b += c[k] * this.body[k]; });
    return { px, at: { x: (1 - x / s / GX) * this.aspect, y: 1 - y / s / GY }, body: b / s > this.frames / 2 };
  }
}
function around(g: number, f: (k: number) => void) {
  const x = g % GX, y = g / GX | 0;
  for (let j = Math.max(0, y - 1); j <= Math.min(GY - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(GX - 1, x + 1); i++) f(j * GX + i);
}

/** Is this point (normalised image) on the player's torso, limbs or head? */
function onBody(lm: Float32Array, nx: number, ny: number, aspect: number): boolean {
  const X = (i: number) => lm[4 * i] * aspect, Y = (i: number) => lm[4 * i + 1], x = nx * aspect, y = ny;
  const u = Math.hypot(X(11) - X(12), Y(11) - Y(12));
  const seg = (a: number, b: number, r: number) => {
    if (lm[4 * a + 3] < 0.3 || lm[4 * b + 3] < 0.3) return false;
    const dx = X(b) - X(a), dy = Y(b) - Y(a), k = Math.max(0, Math.min(1, ((x - X(a)) * dx + (y - Y(a)) * dy) / (dx * dx + dy * dy || 1e-9)));
    return Math.hypot(x - X(a) - k * dx, y - Y(a) - k * dy) < r * u;
  };
  // Torso as a fat line between the middles of shoulders and hips.
  const mx = (X(11) + X(12)) / 2, my = (Y(11) + Y(12)) / 2, hx = (X(23) + X(24)) / 2, hy = (Y(23) + Y(24)) / 2, dx = hx - mx, dy = hy - my;
  const k = Math.max(0, Math.min(1, ((x - mx) * dx + (y - my) * dy) / (dx * dx + dy * dy || 1e-9)));
  if (Math.hypot(x - mx - k * dx, y - my - k * dy) < 0.62 * u || Math.hypot(x - X(0), y - Y(0)) < 0.55 * u) return true;
  return seg(11, 13, 0.25) || seg(13, 15, 0.22) || seg(12, 14, 0.25) || seg(14, 16, 0.22) || seg(23, 25, 0.3) || seg(24, 26, 0.3) || seg(25, 27, 0.25) || seg(26, 28, 0.25);
}

/** What the player wears, and where: a sleeve that comes up with the arm is new, coloured and near the hand, but no band. */
class Clothes {
  private tones: { u: number; v: number; r: number }[] = [];
  private segs: number[][] = []; private r = 0; private aspect: number;
  constructor(p: Planes, lm: Float32Array, aspect: number, u: number) {
    this.aspect = aspect; this.r = 0.24 * u;
    const at = (i: number) => [lm[4 * i] * aspect, lm[4 * i + 1]], seen = (i: number) => lm[4 * i + 3] >= 0.3;
    const line = (a: number[], b: number[], k = 1) => this.segs.push([a[0], a[1], (b[0] - a[0]) * k, (b[1] - a[1]) * k]);
    for (const s of [11, 12]) {
      if (seen(s) && seen(s + 2)) line(at(s), at(s + 2));
      if (seen(s + 2) && seen(s + 4)) line(at(s + 2), at(s + 4), 0.8);
    }
    const L = at(11), R = at(12), l = seen(23) ? at(23) : [L[0], L[1] + 1.5 * u], r = seen(24) ? at(24) : [R[0], R[1] + 1.5 * u];
    for (let k = 0; k <= 4; k++) line([L[0] + (R[0] - L[0]) * k / 4, L[1] + (R[1] - L[1]) * k / 4], [l[0] + (r[0] - l[0]) * k / 4, l[1] + (r[1] - l[1]) * k / 4]);
    // A pattern has several colours: a few samples over the chest, each the mean of 3x3.
    for (let j = 1; j <= 4; j++) for (let i = 0; i <= 4; i++) {
      const a = 0.1 + 0.2 * i, b = j / 6, x = Math.round((L[0] + (R[0] - L[0]) * a + (l[0] - L[0]) * b) / aspect * p.w), y = Math.round((L[1] + (R[1] - L[1]) * a + (l[1] - L[1]) * b) * p.h);
      if (x < 1 || y < 1 || x > p.w - 2 || y > p.h - 2) continue;
      let u = 0, v = 0;
      for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const q = (y + m) * p.w + x + n; u += (p.u[q] - 128) / 9; v += (p.v[q] - 128) / 9; }
      if (!this.tones.some(t => Math.hypot(t.u - u, t.v - v) < 0.5 * t.r)) this.tones.push({ u, v, r: 10 + 0.25 * Math.hypot(u, v) });
    }
  }
  near(px: number, py: number, r = this.r) {
    const x = px * this.aspect;
    return this.segs.some(([a, b, dx, dy]) => { const k = clamp(((x - a) * dx + (py - b) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a - k * dx, py - b - k * dy) < r; });
  }
  has(px: number, py: number, u: number, v: number) { return this.tones.some(t => Math.hypot(t.u - u, t.v - v) < t.r) && this.near(px, py); }
}

/** Mean of the background frames, every second pixel each way. */
class Still {
  private y = new Float32Array(0); private u = new Float32Array(0); private v = new Float32Array(0); private hid = new Uint8Array(0);
  private w = 0; private n = 0;
  clear() { this.n = 0; }
  fits(p: Planes) { return this.w === (p.w + 1) >> 1 && this.y.length === this.w * ((p.h + 1) >> 1); }
  add(p: Planes) {
    const w = (p.w + 1) >> 1, h = (p.h + 1) >> 1;
    if (this.y.length !== w * h || !this.n) { this.y = new Float32Array(w * h); this.u = new Float32Array(w * h); this.v = new Float32Array(w * h); this.hid = new Uint8Array(w * h); this.w = w; this.n = 0; }
    this.n++;
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
      const i = 2 * y * p.w + 2 * x;
      this.y[k] += (p.y[i] - this.y[k]) / this.n; this.u[k] += (p.u[i] - 128 - this.u[k]) / this.n; this.v[k] += (p.v[i] - 128 - this.v[k]) / this.n;
    }
  }
  /** Where the player stood: what was behind them is not known, and shows up when an arm is raised. */
  hide(lm: Float32Array, wear: Clothes, aspect: number, u: number) {
    const w = this.w, h = this.y.length / w, nx = lm[0] * aspect, ny = lm[1];
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
      if (this.hid[k]) continue;
      const px = (x + 0.5) / w, py = (y + 0.5) / h;
      if (Math.hypot(px * aspect - nx, py - ny) < 0.65 * u || wear.near(px, py, 0.34 * u)) this.hid[k] = 1;
    }
  }
  hidden(x: number, y: number) { return this.hid[(y >> 1) * this.w + (x >> 1)] === 1; }
  /**
   * How far a colour is from what was here before, or right beside (a camera that trembles or refocuses moves every
   * edge a little), or from the same colour in shade or under another exposure.
   */
  chroma(x: number, y: number, u: number, v: number, enough = 0) {
    const at = (k: number) => { const a = this.u[k], b = this.v[k], g = clamp((u * a + v * b) / (a * a + b * b || 1), 0.5, 1.4); return Math.hypot(u - g * a, v - g * b); };
    const d = at((y >> 1) * this.w + (x >> 1));
    return d < enough ? d : this.least(x, y, at);
  }
  luma(x: number, y: number, l: number) { return this.least(x, y, k => Math.abs(l - this.y[k])); }
  private least(x: number, y: number, f: (k: number) => number) {
    const X = x >> 1, Y = y >> 1, h = this.y.length / this.w; let d = Infinity;
    for (let j = Math.max(0, Y - 1); j <= Math.min(h - 1, Y + 1); j++) for (let i = Math.max(0, X - 1); i <= Math.min(this.w - 1, X + 1); i++) d = Math.min(d, f(j * this.w + i));
    return d;
  }
}
/** Mean chroma of 3x3 pixels: single pixels are too noisy to call anything new. */
function calm(p: Planes, x: number, y: number) {
  let a = 0, b = 0, n = 0;
  for (let j = Math.max(0, y - 1); j <= Math.min(p.h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(p.w - 1, x + 1); i++) { const k = j * p.w + i; a += p.u[k]; b += p.v[k]; n++; }
  return { u: a / n - 128, v: b / n - 128 };
}

interface Patch { chroma: number; u: number; v: number; y: number; at: Vec; area: number; hueDev: number; /** full extent along its long axis, image heights */ long: number; /** share of it where the background sample saw the player instead of the room */ hid?: number }
/** A hand and the middle of its fist; `sure` = knuckles seen, not only the wrist. */
interface Grip { hand: Hand; x: number; y: number; wrist: Vec; sure: boolean }
function grips(lm: Float32Array, aspect: number): Grip[] {
  const out: Grip[] = [], at = (i: number) => ({ x: (1 - lm[4 * i]) * aspect, y: 1 - lm[4 * i + 1] });
  for (const [hand, i] of [['left', 15], ['right', 16]] as const) {
    if (lm[4 * i + 3] < 0.4) continue;
    const wrist = at(i), sure = lm[4 * (i + 2) + 3] >= 0.4 && lm[4 * (i + 4) + 3] >= 0.4, a = at(i + 2), b = at(i + 4);
    out.push({ hand, wrist, sure, x: sure ? (a.x + b.x) / 2 : wrist.x, y: sure ? (a.y + b.y) / 2 : wrist.y });
  }
  return out;
}
interface Sample { a: Patch; b: Patch; u: number; hand: Hand | null; /** other strong colours on the sword */ rivals: Patch[] }
interface Found { a: Patch; b: Patch; hand: Hand | null; rivals: Patch[] }
interface Zones { hilt: ZoneReport; tip: ZoneReport }

export class SaberCalibrator {
  private phase: CalPhase = 'background';
  private on = false;
  private outline: Outline | null = null;
  /** The last finished background sample; survives stop(). */
  private bg = new Census(); private still = new Still(); private bgReady = false;
  private now = new Census();
  private skin: Skin = ANY_SKIN; private wear: Clothes | null = null;
  private held = 0; private tPrev = NaN; private tGood = NaN; private tBody = NaN;
  private samples: Sample[] = [];
  /** Since when a pair that is not new has been standing in the circles. */
  private stubborn = { t: NaN, last: NaN, ha: 0, hb: 0 };
  /** Where the wrists and the coloured patches were lately: what stays while the hand moves is not held. */
  private past: { t: number; left: Vec | null; right: Vec | null; at: { x: number; y: number; hue: number }[] }[] = [];
  private zones: Zones | undefined;
  private done: CalState | null = null;
  private finder = new BlobFinder();
  private shot: { p: Planes; lm: Landmarks; aspect: number } | null = null;

  get active() { return this.on; }

  start(phase: CalPhase, outline?: Outline) {
    this.on = true; this.phase = phase; this.done = null; this.zones = undefined;
    if (outline) this.outline = outline;
    if (phase === 'background') { this.bg.clear(); this.still.clear(); this.bgReady = false; }
    this.tPrev = this.tGood = this.tBody = this.stubborn.t = NaN; this.held = 0; this.samples.length = 0;
    if (phase === 'background') this.past.length = 0;
  }
  /** Interrupted or finished; the background sample stays for the next 'outline'. */
  stop() { this.on = false; this.done = null; this.samples.length = 0; }

  update(p: Planes, lm: Landmarks, aspect: number, t: number): CalState {
    if (this.done) return this.done;
    if (Number.isNaN(this.tBody)) this.tBody = t;
    const dt = Number.isNaN(this.tPrev) ? 0 : clamp(t - this.tPrev, 0, 100);
    this.tPrev = t;
    if (lm) { this.tBody = t; this.learnSkin(p, lm, aspect); }
    const say = (hint: CalHint, progress: number): CalState => ({ phase: this.phase, hint, progress: clamp(progress, 0, 1), result: null, zones: this.zones });

    if (this.phase === 'background') {
      if (!lm) return say(t - this.tBody > NOBODY || !this.bg.frames ? 'nobody' : 'hide', this.held / BG_MS);
      this.bg.add(p, lm, aspect, this.skin); this.still.add(p);
      if (this.bg.frames % 6 === 1) { const u = shoulders(lm, aspect); this.still.hide(lm, new Clothes(p, lm, aspect, u), aspect, u); }
      this.remember(t, grips(lm, aspect), []);
      this.held += dt;
      if (this.held < BG_MS) return say('hide', this.held / BG_MS);
      this.bgReady = true;
      return this.done = { phase: 'background', hint: 'done', progress: 1, result: null };
    }

    const o = this.outline, S = this.samples;
    if (!o || t - this.tBody > NOBODY || (!lm && !S.length)) { this.held = 0; S.length = 0; this.zones = undefined; return say('nobody', 0); }
    if (!lm) return say('hold', this.held / HOLD_MS);
    const u = shoulders(lm, aspect);
    const before = this.zones, found = this.look(p, lm, aspect, u, o, t);
    if (!found) {
      // A few lost frames do not spoil a hold.
      if (S.length && t - this.tGood < LAPSE) { this.zones = before; return say('hold', this.held / HOLD_MS); }
      this.held = 0; S.length = 0;
      const r = [this.zones!.hilt.reason, this.zones!.tip.reason];
      return say(r.includes('alike') ? 'swap' : r.includes('pale') ? 'dull' : 'place', 0);
    }
    const prev = S[S.length - 1], lim = 0.3 * u + 0.01;
    // A jump or another pair: count again from here. Swaying slowly is fine.
    if (prev && (dist(prev.a.at, found.a.at) > lim || dist(prev.b.at, found.b.at) > lim || turn(prev.a, found.a) > 30 * RAD || turn(prev.b, found.b) > 30 * RAD)) { this.held = 0; S.length = 0; }
    else if (prev) this.held += dt;
    this.tGood = t;
    S.push({ ...found, u });
    if (S.length > 90) S.splice(1, 1);
    if (this.held < HOLD_MS) return say('hold', this.held / HOLD_MS);
    return this.done = { phase: 'outline', hint: 'done', progress: 1, result: this.learn(p, lm, aspect, S), zones: this.zones };
  }

  // ───────────── a click on each band of a kept frame
  snap(p: Planes, lm: Landmarks, aspect: number) {
    this.shot = { p: { w: p.w, h: p.h, y: p.y.slice(), u: p.u.slice(), v: p.v.slice() }, lm: lm && lm.slice(), aspect };
    this.learnSkin(p, lm, aspect);
  }
  dropSnap() { this.shot = null; }

  /** The player says where the bands are, so no colour is refused except none at all, or twice the same. */
  pick(hilt: Vec, tip: Vec): PickResult {
    const none = (reason: ZoneReason): ZoneReport => ({ reason, color: null, at: null });
    if (!this.shot) return { result: null, zones: { hilt: none('empty'), tip: none('empty') } };
    const { p, lm, aspect } = this.shot;
    // Without a pose the size is guessed from the sword itself.
    const u = (lm && shoulders(lm, aspect)) || Math.max(0.03, dist(hilt, tip) / 1.6);
    const a = this.clicked(p, aspect, hilt, u), b = this.clicked(p, aspect, tip, u);
    const report = (q: Patch): ZoneReport => ({ reason: q.chroma >= 10 ? 'ok' : q.y < 55 ? 'dark' : 'grey', color: { y: q.y, u: q.u, v: q.v }, at: q.at });
    const zones: Zones = { hilt: report(a), tip: report(b) };
    if (zones.hilt.reason !== 'ok' || zones.tip.reason !== 'ok') return { result: null, zones };
    if (turn(a, b) < PICK_GAP) { zones.hilt.reason = zones.tip.reason = 'alike'; return { result: null, zones }; }
    const result = this.learn(p, lm, aspect, [{ a, b, u, hand: lm && nearestHand(lm, aspect, a.at), rivals: [] }]);
    this.shot = null;
    return { result, zones };
  }

  private clicked(p: Planes, aspect: number, at: Vec, u: number): Patch {
    const { w, h, u: U, v: V } = p, cx = clamp((1 - at.x / aspect) * w - 0.5, 1, w - 2), cy = clamp((1 - at.y) * h - 0.5, 1, h - 2);
    // 3x3 mean, so that a noisy pixel is not taken for the best one.
    const mean = (x: number, y: number) => {
      let a = 0, b = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (y + j) * w + x + i; a += U[k] - 128; b += V[k] - 128; }
      return { u: a / 9, v: b / 9, c: Math.hypot(a, b) / 9 };
    };
    let bx = Math.round(cx), by = Math.round(cy), best = mean(bx, by).c;
    // Clearly on something black: do not wander off to what is behind it.
    const known = this.bgReady && this.still.fits(p), black = p.y[by * w + bx] < 55 && best < 10, R = Math.max(3, (black && !known ? 0.05 : 0.12) * u * h);
    for (let y = Math.max(1, Math.ceil(cy - R)); y <= Math.min(h - 2, cy + R); y++) for (let x = Math.max(1, Math.ceil(cx - R)); x <= Math.min(w - 2, cx + R); x++) {
      const d = Math.hypot(x - cx, y - cy) / R;
      if (d > 1) continue;
      // Farther pixels must be clearly better: the neighbour may be the coloured handle.
      const c = mean(x, y).c * (1 - 0.45 * d);
      // A painted wall has a little colour too; only a real one draws the click away.
      if (c > best && c >= 16 && !(known && this.still.chroma(x, y, U[y * w + x] - 128, V[y * w + x] - 128) < NEW)) { best = c; bx = x; by = y; }
    }
    if (best < 16 && known) {
      // Colourless around here: the wall right beside a black tip is not what was meant.
      let most = 0;
      for (let y = Math.max(1, Math.ceil(cy - R)); y <= Math.min(h - 2, cy + R); y++) for (let x = Math.max(1, Math.ceil(cx - R)); x <= Math.min(w - 2, cx + R); x++) {
        const d = Math.hypot(x - cx, y - cy) / R, i = y * w + x;
        if (d > 1) continue;
        const e = (this.still.luma(x, y, p.y[i]) + 2 * this.still.chroma(x, y, U[i] - 128, V[i] - 128)) * (1 - 0.45 * d);
        if (e > Math.max(24, most)) { most = e; bx = x; by = y; }
      }
    }
    const m = mean(bx, by), hue = Math.atan2(m.v, m.u), tol = hueReach(m.c), far = Math.max(4, 0.4 * u * h);
    if (m.c < 10) { const px: number[] = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (by + j) * w + bx + i; if (Math.abs(p.y[k] - p.y[by * w + bx]) < 40) px.push(k); } return measure(p, aspect, px); }
    const seen = new Set<number>([by * w + bx]), stack = [by * w + bx], px: number[] = [];
    while (stack.length) {
      const i = stack.pop()!, x = i % w, y = (i / w) | 0; px.push(i);
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
        const X = x + k, Y = y + j, n = Y * w + X;
        if (X < 0 || Y < 0 || X >= w || Y >= h || seen.has(n) || Math.hypot(X - bx, Y - by) > far) continue;
        const du = U[n] - 128, dv = V[n] - 128, c = Math.hypot(du, dv);
        if (c < 0.45 * m.c || Math.abs(hueDiff(Math.atan2(dv, du), hue)) > tol) continue;
        seen.add(n); stack.push(n);
      }
    }
    return measure(p, aspect, px);
  }

  // ───────────── the sword in the outline
  private learnSkin(p: Planes, lm: Landmarks, aspect: number) {
    const s = skinOf(p, lm, aspect);
    if (!s) return;
    const k = this.skin === ANY_SKIN ? 1 : 0.2, o = this.skin;
    this.skin = { a: o.a + k * (s.a - o.a), b: o.b + k * (s.b - o.b), r: o.r + k * (s.r - o.r) };
  }

  private look(p: Planes, lm: Float32Array, aspect: number, u: number, o: Outline, t: number): Found | null {
    this.wear = new Clothes(p, lm, aspect, u);
    const all = this.patches(p, aspect, u, o, this.bgReady), hands = grips(lm, aspect);
    const inside = (q: Patch, at: Vec) => dist(q.at, at) < 1.6 * o.r;
    const still = new Set(all.filter(q => hands.some(H => this.stays(q, H, u))));
    const good = all.filter(q => !still.has(q) && q.chroma >= (this.bgReady ? NEW_BAND : OLD_BAND)
      // Outside the circles, or where the player hid the room before, it takes more to be believed.
      && (inside(q, o.hilt) || inside(q, o.tip) ? !(q.hid! > 0.4) || (q.chroma >= OLD_BAND && hands.some(H => this.came(q, H, u))) : q.chroma >= FAR_BAND && !(q.hid! > 0.4)));
    let pair = this.pair(good, hands, u, o, !this.bgReady);
    const s = this.stubborn; let was: Patch[] = [];
    if (!pair && this.bgReady) {
      // Perhaps the sword was not put away for the background sample. Only inside the circles, only strong colours.
      was = this.patches(p, aspect, u, o, false);
      const old = this.pair(was.filter(q => q.chroma >= OLD_BAND && !hands.some(H => this.stays(q, H, u))), hands, u, o, true);
      if (old) {
        if (!(t - s.last < LAPSE) || Math.abs(hueDiff(hueOf(old.a), s.ha)) > 25 * RAD || Math.abs(hueDiff(hueOf(old.b), s.hb)) > 25 * RAD) s.t = t;
        s.last = t; s.ha = hueOf(old.a); s.hb = hueOf(old.b);
        if (t - s.t >= STUBBORN) pair = old;
      }
    }
    this.remember(t, hands, was.length ? all.concat(was) : all);
    const ok = (q: Patch): ZoneReport => ({ reason: 'ok', color: { y: q.y, u: q.u, v: q.v }, at: q.at });
    if (pair) { this.zones = { hilt: ok(pair.a), tip: ok(pair.b) }; return pair; }
    const z = this.zones = { hilt: this.zone(p, aspect, o.hilt, o.r, all), tip: this.zone(p, aspect, o.tip, o.r, all) };
    if (z.hilt.reason === 'ok' && z.tip.reason === 'ok' && Math.abs(hueDiff(hueOf(z.hilt.color!), hueOf(z.tip.color!))) < MIN_GAP) z.hilt.reason = z.tip.reason = 'alike';
    return null;
  }

  private remember(t: number, hands: Grip[], list: Patch[]) {
    const spot = (h: Hand) => hands.find(x => x.hand === h)?.wrist ?? null, past = this.past;
    past.push({ t, left: spot('left'), right: spot('right'), at: list.map(q => ({ x: q.at.x, y: q.at.y, hue: hueOf(q) })) });
    while (t - past[0].t > 8000) past.shift();
  }
  private seen(q: Patch, H: Grip, u: number) {
    let there = 0, gone = 0;
    for (const f of this.past) {
      const w = f[H.hand];
      if (!w || dist(w, H.wrist) < 0.3 * u) continue;
      if (f.at.some(z => Math.hypot(z.x - q.at.x, z.y - q.at.y) < 0.09 * u && Math.abs(hueDiff(z.hue, hueOf(q))) < 25 * RAD)) there++; else gone++;
    }
    return { there, gone };
  }
  /** It was right there while the hand was elsewhere. */
  private stays(q: Patch, H: Grip, u: number) { return this.seen(q, H, u).there >= 3; }
  /** It was not there while the hand was elsewhere. */
  private came(q: Patch, H: Grip, u: number) { return this.seen(q, H, u).gone >= 3; }

  /** Coloured patches around the outline, unlike skin and (with `fresh`) not there before. */
  private patches(p: Planes, aspect: number, u: number, o: Outline, fresh: boolean): Patch[] {
    const { w, h, y: Y, u: U, v: V } = p, skin = this.skin, low = fresh ? COLOURED : 0.8 * OLD_BAND;
    const len = dist(o.hilt, o.tip), dir = Math.atan2(o.tip.y - o.hilt.y, o.tip.x - o.hilt.x), near = 2.2 * o.r + 0.4 * u, far = 1.9 * len + o.r;
    const hx = (1 - o.hilt.x / aspect) * w, hy = (1 - o.hilt.y) * h;
    const x0 = Math.max(0, Math.floor(hx - far * h)), x1 = Math.min(w, Math.ceil(hx + far * h)), y0 = Math.max(0, Math.floor(hy - far * h)), y1 = Math.min(h, Math.ceil(hy + far * h));
    const bw = x1 - x0, bh = y1 - y0;
    if (bw < 3 || bh < 3) return [];
    // Around the hilt, and in a wide fan towards the tip.
    const hues = new Float32Array(bw * bh).fill(NaN), sat = new Float32Array(bw * bh), hist = new Float32Array(72);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * w + x, a = U[i] - 128, b = V[i] - 128, c2 = a * a + b * b;
      if (c2 < low * low) continue;
      const dx = (hx - x - 0.5) / h, dy = (hy - y - 0.5) / h, d = Math.hypot(dx, dy);
      if (!fresh && this.bgReady && d > 2.2 * o.r && Math.hypot(dx - o.tip.x + o.hilt.x, dy - o.tip.y + o.hilt.y) > 2.2 * o.r) continue;
      if (d > far || (d > near && Math.abs(hueDiff(Math.atan2(dy, dx), dir)) > 45 * RAD)) continue;
      if (skinDist(skin, Y[i], a, b) < skin.r) continue;
      if (fresh) { const m = calm(p, x, y); if (this.still.chroma(x, y, m.u, m.v, NEW) < NEW) continue; }
      if (this.wear!.has((x + 0.5) / w, (y + 0.5) / h, a, b)) continue;
      const hue = Math.atan2(b, a);
      hues[(y - y0) * bw + x - x0] = hue; sat[(y - y0) * bw + x - x0] = Math.log(Math.sqrt(c2) / Math.max(24, Y[i]));
      hist[Math.min(71, (hue / Math.PI + 1) * 36 | 0)] += Math.sqrt(c2);
    }
    const out: Patch[] = [], least = Math.max(5, (0.045 * u * h) ** 2), mark = new Uint8Array(bw * bh);
    for (let n = 0; n < 8; n++) {
      let bk = 0, bv = 0;
      for (let k = 0; k < 72; k++) { let s = 0; for (let j = -2; j <= 2; j++) s += hist[(k + j + 72) % 72]; if (s > bv) { bv = s; bk = k; } }
      if (bv < least * low) break;
      let sx = 0, sy = 0;
      for (let j = -2; j <= 2; j++) { const a = ((bk + j + 0.5) / 36 - 1) * Math.PI, m = hist[(bk + j + 72) % 72]; sx += m * Math.cos(a); sy += m * Math.sin(a); }
      const hue = Math.atan2(sy, sx), groups: number[][] = [], tone = new Map<number[], number>();
      // Stronger colours scatter less around their hue. The strength is not known before the pixels are; take a middle value.
      const tol = 17 * RAD;
      for (let s = 0; s < mark.length; s++) {
        if (mark[s] || !(Math.abs(hueDiff(hues[s], hue)) <= tol)) continue;
        const set: number[] = [], stack = [s]; let mean = sat[s]; mark[s] = 1;
        while (stack.length) {
          const k = stack.pop()!, x = k % bw, y = (k / bw) | 0; set.push((y + y0) * w + x + x0); mean += (sat[k] - mean) / Math.min(40, set.length);
          for (let j = Math.max(0, y - 1); j <= Math.min(bh - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(bw - 1, x + 1); i++) {
            const q = j * bw + i;
            // A dark red handle next to a washed pink band: same hue, not the same thing.
            if (!mark[q] && Math.abs(hueDiff(hues[q], hue)) <= tol && Math.abs(sat[q] - mean) < 0.7) { mark[q] = 1; stack.push(q); }
          }
        }
        if (set.length >= 3) { groups.push(set); tone.set(set, mean); }
      }
      for (let k = 0; k < 72; k++) if (Math.abs(hueDiff(((k + 0.5) / 36 - 1) * Math.PI, hue)) <= tol) hist[k] = 0;
      // The two rims of a burnt-out band, or the halves on both sides of a finger, are one.
      groups.sort((a, b) => b.length - a.length); groups.length = Math.min(groups.length, 12);
      const box = groups.map(g => bounds(g, w)), gap = Math.max(1.5, 0.09 * u * h);
      for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
        const a = box[i], b = box[j];
        if (Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1) > gap || Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1) > gap || Math.abs(tone.get(groups[i])! - tone.get(groups[j])!) > 0.5) continue;
        const all = groups[i].concat(groups[j]); tone.set(all, tone.get(groups[i])!); groups[i] = all; box[i] = bounds(groups[i], w);
        groups.splice(j, 1); box.splice(j, 1); j = i;
      }
      for (const g of groups) if (g.length >= 4) { const q = measure(p, aspect, g); if (fresh) q.hid = g.filter(i => this.still.hidden(i % w, (i / w) | 0)).length / g.length; out.push(q); }
    }
    return out;
  }

  /** The two patches that look most like a sword in a hand, hilt first. `strict`: only inside the drawn circles. */
  private pair(list: Patch[], hands: Grip[], u: number, o: Outline, strict: boolean): Found | null {
    const least = (0.06 * u) ** 2, P = list.filter(q => q.area >= least);
    const want = Math.atan2(o.tip.y - o.hilt.y, o.tip.x - o.hilt.x);
    // Slivers of mixed colour line the edge of every patch: among acceptable pairs the substantial one wins.
    const mass = (q: Patch) => q.area * q.chroma, top = Math.max(...P.map(mass));
    let best: Found | null = null, bc = Infinity;
    for (const a of P) for (const b of P) {
      if (a === b || turn(a, b) < MIN_GAP) continue;
      const dx = b.at.x - a.at.x, dy = b.at.y - a.at.y, d = Math.hypot(dx, dy), oh = dist(a.at, o.hilt), ot = dist(b.at, o.tip);
      if (d < 0.6 * u || d > 3.2 * u || oh > 0.85 * u || (strict && (oh > 1.6 * o.r || ot > 1.6 * o.r))) continue;
      const tilt = Math.abs(hueDiff(Math.atan2(dy, dx), want));
      if (tilt > 45 * RAD) continue;
      let c = 0.5 * (tilt / (45 * RAD)) ** 2 + 0.6 * (oh / u) ** 2 + 0.15 * (ot / u) ** 2;
      // Two bands with something in between, not a coloured blade with one band.
      c += 5 * Math.max(0, Math.max(a.long, b.long) / d - 0.38);
      c += 0.25 * Math.max(0, Math.abs(Math.log(a.area / b.area)) - 1.4) + 6 / a.chroma + 6 / b.chroma;
      let hand: Hand | null = null, hc = hands.length ? Infinity : 0.8;
      for (const H of hands) {
        const wx = H.x - a.at.x, wy = H.y - a.at.y, k = H.sure ? 0.7 : 1, r = Math.hypot(wx, wy) / u, along = (wx * dx + wy * dy) / d / u, off = Math.abs(wx * dy - wy * dx) / d / u;
        if (r > (strict ? 0.95 : 1.15) * (H.sure ? 0.85 : 1) || off > 0.5 * k || along > 0.28 * k) continue;
        // The handle under the fist may be coloured too: prefer what is clear of the hand.
        const v = 0.5 * (r / 1.2) ** 2 + (off / 0.55) ** 2 * 0.5 + 0.8 * Math.max(0, 0.42 + along) / 0.42 + 6 * Math.max(0, along);
        if (v < hc) { hc = v; hand = H.hand; }
      }
      c += hc;
      if (c > 2.6) continue;
      c += 0.4 * Math.log(top * top / mass(a) / mass(b));
      if (c < bc) { bc = c; best = { a, b, hand, rivals: [] }; }
    }
    if (!best) return null;
    const { a, b } = best, dx = b.at.x - a.at.x, dy = b.at.y - a.at.y, l2 = dx * dx + dy * dy;
    best.rivals = P.filter(q => q !== a && q !== b && q.chroma > 0.5 * Math.min(a.chroma, b.chroma) && (() => {
      const k = clamp(((q.at.x - a.at.x) * dx + (q.at.y - a.at.y) * dy) / l2, -0.6, 1.3);
      return Math.hypot(q.at.x - a.at.x - k * dx, q.at.y - a.at.y - k * dy) < 0.25 * u;
    })());
    return best;
  }

  /** What is in one circle, in words. */
  private zone(p: Planes, aspect: number, at: Vec, r: number, list: Patch[]): ZoneReport {
    const near = list.filter(q => dist(q.at, at) < 1.5 * r + 0.3 * q.long).sort((a, b) => b.area * b.chroma - a.area * a.chroma);
    const { w, h, y: Y, u: U, v: V } = p, cx = (1 - at.x / aspect) * w, cy = (1 - at.y) * h, R = r * h, least = Math.max(5, 0.02 * Math.PI * R * R);
    const say = (reason: ZoneReason, q: Patch): ZoneReport => ({ reason, color: { y: q.y, u: q.u, v: q.v }, at: q.at });
    const strong = near.find(q => q.chroma >= (this.bgReady ? NEW_BAND : OLD_BAND) && q.area * h * h >= least);
    if (strong) return say('ok', strong);
    const pale = near.find(q => q.area * h * h >= least);
    if (pale) return say('pale', pale);
    if (near.length && near[0].chroma >= NEW_BAND) return say('small', near[0]);
    const px: Record<'dark' | 'grey' | 'skin' | 'background', number[]> = { dark: [], grey: [], skin: [], background: [] };
    for (let y = Math.max(0, Math.ceil(cy - R)); y < Math.min(h, cy + R); y++) for (let x = Math.max(0, Math.ceil(cx - R)); x < Math.min(w, cx + R); x++) {
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > R) continue;
      const i = y * w + x, a = U[i] - 128, b = V[i] - 128, c = Math.hypot(a, b);
      if (this.wear!.has((x + 0.5) / w, (y + 0.5) / h, a, b)) continue;
      const changed = this.bgReady && (this.still.luma(x, y, Y[i]) > 24 || this.still.chroma(x, y, a, b) > 11);
      const human = c >= 9 && skinDist(this.skin, Y[i], a, b) < this.skin.r;
      if (changed && Y[i] < 60 && c < 14) px.dark.push(i);
      else if (human && (changed || !this.bgReady)) px.skin.push(i);
      else if (changed && c < COLOURED) px.grey.push(i);
      else if (!changed && !human && c >= 20) px.background.push(i);
    }
    // Something new says more than what always hung there.
    // A black tip is short: a third as much of it as of the grey blade is enough.
    const top = (['dark', 'grey', 'skin'] as const).map(k => ({ k, n: px[k].length * (k === 'dark' ? 3 : 1) })).sort((a, b) => b.n - a.n)[0];
    if (px[top.k].length >= 1.5 * least) return say(top.k, measure(p, aspect, px[top.k]));
    if (px.background.length >= least) return say('background', measure(p, aspect, px.background));
    return { reason: 'empty', color: null, at: null };
  }

  // ───────────── the profile
  private learn(p: Planes, lm: Landmarks, aspect: number, S: Sample[]): CalResult {
    const u = Math.max(0.02, median(S.map(s => s.u))), last = S[S.length - 1];
    const model = (k: 'a' | 'b') => { const q = S.map(s => s[k]); return makeModel(median(q.map(x => x.u)), median(q.map(x => x.v)), median(q.map(x => x.y)), median(q.map(x => x.hueDev))); };
    const hilt = model('a'), tip = model('b');
    // The two tolerances must not meet, nor reach far into a coloured blade or handle.
    const gap = Math.abs(hueDiff(hueOf(hilt), hueOf(tip)));
    for (const m of [hilt, tip]) {
      m.hueTol = Math.min(m.hueTol, 0.45 * gap);
      for (const r of last.rivals) { const g = Math.abs(hueDiff(hueOf(m), hueOf(r))); if (g > 12 * RAD) m.hueTol = Math.min(m.hueTol, Math.max(0.2, 0.6 * g)); }
    }

    // Measure the bands with the very table the tracker will use.
    const A = last.a.at, B = last.b.at, d = dist(A, B) || 1, dx = (B.x - A.x) / d, dy = (B.y - A.y) / d;
    /** Beside the sword, from the handle to beyond the tip? */
    const onSword = (x: number, y: number, pad: number) => {
      const qx = (1 - (x + 0.5) / p.w) * aspect - A.x, qy = 1 - (y + 0.5) / p.h - A.y, k = clamp(qx * dx + qy * dy, -0.9 * u, d + 0.5 * u);
      return Math.hypot(qx - k * dx, qy - k * dy) < pad;
    };
    // A wall in warm light can be a weak yellow: the bands must not run into it.
    this.above(p, [hilt, tip], (x, y) => onSword(x, y, 0.25 * u));
    const tab = new ColorTable(hilt, tip, this.skin), H = p.h, rough = Math.sqrt((last.a.area + last.b.area) / 2) * H;
    this.finder.scan(p, tab, JOIN, 3);
    const own = ([0, 1] as const).map(b => {
      const q = b ? last.b : last.a, x = (1 - q.at.x / aspect) * p.w, y = (1 - q.at.y) * H, full = q.area * H * H * tab.chroma[b]; let best: Blob | null = null;
      this.finder.merge(b, 0.7 * rough, 2.5 * full, tab.chroma[b]);
      for (let i = 0; i < this.finder.count[b]; i++) { const f = this.finder.found[b][i]; if (Math.hypot(f.cx - x, f.cy - y) < 0.5 * q.long * H + 2 && (!best || f.area > best.area)) best = f; }
      return best ? best.area : q.area * H * H;
    });
    // A band half under the fist says little about the size of a band.
    const bandPx = Math.sqrt(Math.min(own[0], own[1]) < 0.5 * Math.max(own[0], own[1]) ? 0.8 * Math.max(own[0], own[1]) : (own[0] + own[1]) / 2);

    // This frame without the sword (from the handle to beyond the tip): covers what the background sample missed, or replaces it.
    const pad = 0.8 * bandPx / H + 0.12 * u;
    this.now.clear();
    this.now.add(p, lm, aspect, this.skin, (x, y) => onSword(x, y, pad));
    const votes = S.map(s => s.hand).filter(Boolean) as Hand[], left = votes.filter(h => h === 'left').length;
    const profile: SaberProfile = { version: 1, hilt, tip, length: median(S.map(s => dist(s.a.at, s.b.at))) / u, bandSize: bandPx / H / u, hand: left * 2 > votes.length ? 'left' : 'right' };
    const area = bandPx * bandPx;
    const rank = SWATCH_NAMES.map((n, i) => ({ n, c: this.clutter(nominalModel(n), area).clutter + i * 1e-3 })).sort((a, b) => a.c - b.c);
    return { profile, hilt: this.check(hilt, area), tip: this.check(tip, area), suggest: rank.map(x => x.n) };
  }

  /** Lifts the join level over any weak colour of the same hue that covers more than half a percent of the picture. */
  private above(p: Planes, models: ColorModel[], skip: (x: number, y: number) => boolean) {
    for (const m of models) {
      const c = Math.hypot(m.u, m.v), hue = hueOf(m), hist = new Uint32Array(64); let n = 0;
      for (let y = 0; y < p.h; y += 2) for (let x = 0; x < p.w; x += 2) {
        const i = y * p.w + x, u = p.u[i] - 128, v = p.v[i] - 128, k = (u * m.u + v * m.v) / c; n++;
        if (k < 0.25 * c || k > 0.65 * c || Math.abs(hueDiff(Math.atan2(v, u), hue)) > m.hueTol + 0.05 || skip(x, y)) continue;
        hist[Math.min(63, (k / c) * 64 | 0)]++;
      }
      let sum = 0, k = 63;
      for (; k > 0; k--) { sum += hist[k]; if (sum > 0.005 * n) break; }
      const join = Math.min(0.62, (k + 2) / 64) * c;
      if (k > 0 && join > m.chromaJoin) { m.chromaJoin = join; m.chromaSeed = Math.max(m.chromaSeed, join + 0.08 * c); }
    }
  }

  private clutter(m: ColorModel, area: number) {
    // Only what is nearly as strong as the band can be mistaken for it; the tracker prefers the stronger one.
    const c = Math.hypot(m.u, m.v), strict = { ...m, hueTol: Math.min(m.hueTol, 0.3), chromaSeed: 0.7 * c, chromaJoin: 0.42 * c };
    const now = this.now.look(strict), was = this.bgReady ? this.bg.look(strict) : null, w = was && was.px >= now.px ? was : now;
    return { clutter: w.px / area, at: w.at, onBody: w.body };
  }
  private check(m: ColorModel, area: number): ColorCheck {
    const c = this.clutter(m, area);
    return { ...c, clutter: Math.round(c.clutter * 100) / 100, conflict: c.clutter > 0.35, name: nearestSwatch(m) };
  }
}

/** Robust colour, place and size of a set of pixels. */
function measure(p: Planes, aspect: number, px: number[]): Patch {
  const { w, h, y: Y, u: U, v: V } = p, ch = px.map(i => Math.hypot(U[i] - 128, V[i] - 128));
  // Edges are mixed with what is behind: learn the colour from the solid part.
  const top = quant(ch, 0.85), core = px.filter((_, k) => ch[k] >= 0.65 * top);
  const u = median(core.map(i => U[i] - 128)), v = median(core.map(i => V[i] - 128)), hm = Math.atan2(v, u);
  let mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
  for (const i of px) { const x = i % w, y = (i / w) | 0; mx += x; my += y; xx += x * x; yy += y * y; xy += x * y; }
  const n = px.length; mx /= n; my /= n; xx = xx / n - mx * mx; yy = yy / n - my * my; xy = xy / n - mx * my;
  return {
    u, v, y: median(core.map(i => Y[i])), chroma: Math.hypot(u, v), area: n / h / h,
    hueDev: quant(core.map(i => Math.abs(hueDiff(Math.atan2(V[i] - 128, U[i] - 128), hm))), 0.9),
    at: { x: (1 - (mx + 0.5) / w) * aspect, y: 1 - (my + 0.5) / h },
    long: Math.sqrt(12 * (xx + yy + Math.hypot(xx - yy, 2 * xy)) / 2) / h,
  };
}
const bounds = (g: number[], w: number) => {
  const b = { x0: Infinity, y0: Infinity, x1: -1, y1: -1 };
  for (const i of g) { const x = i % w, y = (i / w) | 0; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; }
  return b;
};
/** Noise turns the hue of a pale colour more. */
const hueReach = (c: number) => clamp(12 + 160 / Math.max(4, c), 14, 30) * RAD;
const turn = (a: Patch, b: Patch) => Math.abs(hueDiff(hueOf(a), hueOf(b)));
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
const shoulders = (lm: Float32Array, aspect: number) => Math.hypot((lm[44] - lm[48]) * aspect, lm[45] - lm[49]);
function nearestHand(lm: Float32Array, aspect: number, at: Vec): Hand | null {
  const d = (i: number) => lm[4 * i + 3] < 0.4 ? Infinity : Math.hypot((1 - lm[4 * i]) * aspect - at.x, 1 - lm[4 * i + 1] - at.y);
  const l = d(15), r = d(16);
  return l === Infinity && r === Infinity ? null : l < r ? 'left' : 'right';
}
