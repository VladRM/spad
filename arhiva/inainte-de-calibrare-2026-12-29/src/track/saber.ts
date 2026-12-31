/**
 * Finds the sword in one frame: best pair of coloured bands, given the hands and the recent past.
 * All state lives in the instance, so two trackers with different profiles can read the same planes.
 */
import { BlobFinder, type Blob } from './blobs';
import { ColorTable, JOIN, changeModel, chromaOf, hueDiff, hueOf, shifted, skinOf, type Skin } from './color';
import { OneEuro } from './filter';
import type { DebugView, Hand, Landmarks, Planes, SaberProfile, SaberSource, SaberState, TrackMode, Vec } from './types';

/** After the last measured band the sword is only guessed for this long, ms. */
const GRACE = 250;
/** One band alone is followed for at most this long. */
const TIP_ALONE = 3000, HILT_ALONE = 600;
/** Something that has not moved for this long is furniture. */
const STATIC_AFTER = 700, STATIC_KEEP = 20000;
const FOREARM_LEN = 2;
const CAND = 10;

const LIMBS: Record<Hand, [number, number, number]> = { left: [11, 13, 15], right: [12, 14, 16] };
const HANDS: Hand[] = ['left', 'right'];
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
const ramp = (x: number, a: number, b: number) => clamp((x - a) / (b - a), 0, 1);
const DEG = 180 / Math.PI;
export const wrapDeg = (a: number) => { a %= 360; return a > 180 ? a - 360 : a <= -180 ? a + 360 : a; };

interface Arm { seen: boolean; vis: number; wrist: Vec; elbow: Vec; /** unit elbow -> wrist */ dir: Vec; fore: number }
interface Cand { x: number; y: number; /** size against the expected one, 1 = as calibrated */ r: number; q: number; cost: number; still: boolean; /** a blurred streak */ faint: boolean; blob: Blob }
interface Spot { band: number; x0: number; y0: number; x1: number; y1: number; cx: number; cy: number; first: number; last: number; fixed: boolean }

/** A smoothed point with its velocity. */
class Point {
  private fx = new OneEuro(3, 15, 9); private fy = new OneEuro(3, 15, 9);
  get x() { return this.fx.x; } get y() { return this.fy.x; }
  get vx() { return this.fx.v; } get vy() { return this.fy.v; }
  push(x: number, y: number, t: number) { this.fx.push(x, t); this.fy.push(y, t); }
  reset() { this.fx.reset(); this.fy.reset(); }
}

export class SaberTracker {
  /** Fill `debug` on every frame. */
  debugOn = false;
  private view: DebugView = { blobs: [], why: '' };
  get debug(): DebugView { return this.view; }

  private mode: TrackMode = 'saber';
  private profile: SaberProfile | null = null;
  private prior: Hand | null = null;
  private table: ColorTable | null = null;
  /** Colours of the difference to the previous frame, and that frame. */
  private change: ColorTable | null = null;
  private prev: Planes | null = null; private prevT = -Infinity; private diff: Planes | null = null;
  private finder = new BlobFinder(); private local = new BlobFinder();
  private cands: [Cand[], Cand[]] = [[], []];
  private spots: Spot[] = [];

  private u = 0; private uOdd = 0;
  private arms: Record<Hand, Arm> = { left: arm(), right: arm() };
  private skin: Skin | null = null; private skinAge = 0;
  /** How the light has changed the bands since calibration: hue turn (radians) and strength; and what the table was built with. */
  private light = [{ hue: 0, k: 1 }, { hue: 0, k: 1 }]; private built = { hue: [0, 0], k: [1, 1], skin: null as Skin | null, age: 0 };
  private hand: Hand | null = null;
  private swaps = 0;

  // The track.
  private live = false;
  private hilt = new Point(); private tip = new Point();
  /** Last frame with any band / with both. */
  private tAny = -Infinity; private tPair = -Infinity;
  /** Last frame with a band that was not just a streak. */
  private tSolid = -Infinity;
  private last = { angle: 0, omega: 0, len: 0, t: 0 };
  /** Wrist -> hilt band in the sword's frame (along, across), shoulder widths, learned while both are seen. */
  private grip = { along: 0.35, across: 0 };
  /** Hand displacement since the last measurement. */
  private wristAt: Vec | null = null;
  private handFar = 0; private stillSpot = 0;
  /** Where the tip last stood still, and where the hand was then. */
  private rest = { tx: 0, ty: 0, t: 0, wrist: null as Vec | null, away: 0 };
  /** The same for a tip seen alone. */
  private solo = { x: 0, y: 0, wrist: null as Vec | null, away: 0 };
  /** Is it held? Known once both bands and the hand have moved together, or have stayed together for a while; until then nobody is judged on it. */
  private trust = { ok: false, t: 0, hx: 0, hy: 0, tx: 0, ty: 0, wrist: null as Vec | null, away: 0 };
  // Acquisition.
  private pend = { n: 0, hx: 0, hy: 0, tx: 0, ty: 0, t: 0, t0: 0, moved: false, from: null as { hx: number; hy: number; tx: number; ty: number } | null, wrist: null as Vec | null };
  private tFirst = NaN; private tPrev = NaN;

  constructor() {}

  setMode(mode: TrackMode, profile: SaberProfile | null, hand?: Hand) {
    this.mode = mode; this.profile = profile;
    this.prior = hand ?? profile?.hand ?? null;
    this.table = profile ? new ColorTable(profile.hilt, profile.tip) : null;
    if (profile) {
      const tol = Math.min(0.6, 0.45 * Math.abs(hueDiff(hueOf(profile.hilt), hueOf(profile.tip))));
      this.change = new ColorTable(changeModel(profile.hilt, tol), changeModel(profile.tip, tol));
    }
    this.prevT = -Infinity;
    this.skin = null; this.skinAge = 0; this.forgetLight();
    this.hand = null; this.spots.length = 0; this.tFirst = NaN; this.tPrev = NaN;
    this.drop();
  }

  update(p: Planes, lm: Landmarks, aspect: number, t: number): SaberState {
    if (Number.isNaN(this.tFirst)) this.tFirst = t;
    // A long gap (hidden tab, lost camera): the past says nothing.
    if (t - this.tPrev > 500 || t < this.tPrev) this.drop();
    const dt = clamp((t - this.tPrev) / 1000 || 0, 0, 0.5);
    this.tPrev = t;
    this.readPose(lm, aspect);
    if (this.mode === 'forearm') { if (this.debugOn) this.view = { blobs: [], why: '' }; return this.forearm(t); }
    if (!this.profile || !this.table || !this.u) { if (this.debugOn) this.view = { blobs: [], why: this.profile ? 'no-pose' : 'no-profile' }; return this.none(t); }
    this.tune(p, lm, aspect, t);
    const out = this.track(p, aspect, t, dt);
    this.remember(p, t);
    if (this.debugOn) this.explain(out, p, aspect);
    return out;
  }

  // ───────────── pose
  private readPose(lm: Landmarks, aspect: number) {
    for (const h of HANDS) this.arms[h].seen = false;
    if (!lm) return;
    const P = (i: number): Vec => ({ x: (1 - lm[i * 4]) * aspect, y: 1 - lm[i * 4 + 1] });
    const V = (i: number) => lm[i * 4 + 3];
    if (V(11) > 0.5 && V(12) > 0.5) {
      const a = P(11), b = P(12), w = Math.hypot(a.x - b.x, a.y - b.y);
      if (w > 0.02) {
        if (!this.u) this.u = w;
        else if ((w < this.u * 0.6 || w > this.u * 1.6) && ++this.uOdd < 15) { /* a glitch, or the player turned sideways */ }
        else {
          // Turning narrows the shoulders for a moment: follow growth quickly, shrinking slowly.
          this.uOdd = 0;
          this.u += (w > this.u ? 0.15 : 0.03) * (w - this.u);
        }
      }
    }
    for (const h of HANDS) {
      const [, e, w] = LIMBS[h], a = this.arms[h];
      a.vis = Math.min(1, V(w));
      if (V(w) < 0.4) continue;
      a.seen = true; a.wrist = P(w); a.elbow = P(e);
      const dx = a.wrist.x - a.elbow.x, dy = a.wrist.y - a.elbow.y, d = Math.hypot(dx, dy);
      a.fore = V(e) > 0.4 ? d : 0;
      a.dir = d > 1e-4 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 };
    }
  }

  // ───────────── light
  private forgetLight() { this.light = [{ hue: 0, k: 1 }, { hue: 0, k: 1 }]; this.built = { hue: [0, 0], k: [1, 1], skin: null, age: 0 }; }

  /** Keeps the colour table in step with the player's skin and with slow changes of light. */
  private tune(p: Planes, lm: Landmarks, aspect: number, t: number) {
    const L = this.light, B = this.built, pr = this.profile!;
    if (this.skinAge-- <= 0) {
      const s = skinOf(p, lm, aspect), o = this.skin;
      if (s) this.skin = o ? { a: o.a + 0.4 * (s.a - o.a), b: o.b + 0.4 * (s.b - o.b), r: o.r + 0.4 * (s.r - o.r) } : s;
      this.skinAge = s ? 5 : 2;
    }
    // Without a sword for long the last light means nothing: back to the calibrated colours.
    if (t - this.tPair > 3000) for (const l of L) { l.hue = 0; l.k = 1; }
    if (++B.age < 6 && B.skin) return;
    const s = this.skin, o = B.skin;
    const moved = [0, 1].some(b => Math.abs(L[b].hue - B.hue[b]) > 0.05 || Math.abs(L[b].k / B.k[b] - 1) > 0.08) || (!!s && (!o || Math.hypot(s.a - o.a, s.b - o.b) > 0.015 || Math.abs(s.r - o.r) > 0.012));
    if (!moved) return;
    this.table!.build(shifted(pr.hilt, L[0].hue, L[0].k), shifted(pr.tip, L[1].hue, L[1].k), s);
    this.built = { hue: L.map(l => l.hue), k: L.map(l => l.k), skin: s, age: 0 };
  }

  /** The colours of an accepted pair pull the light estimate along, about half a second behind. */
  private seeLight(b: Pair, p: Planes) {
    if (b.h.faint || b.q.faint || b.h.still || b.q.still || b.ratio < 0.4 || b.far || b.cost > 1.5) return;
    const pr = this.profile!;
    for (const [i, c, m] of [[0, b.h, pr.hilt], [1, b.q, pr.tip]] as const) {
      const o = c.blob, l = this.light[i];
      if (o.area < 6 || c.r > 1.8) continue;
      l.hue = clamp(l.hue + 0.08 * (hueDiff(Math.atan2(o.mv, o.mu), hueOf(m)) - l.hue), -0.42, 0.42);
      // Strength is read in the middle: the mean of the blob falls with the threshold, which follows the strength, and so on down.
      // Only a burnt-out middle is paler than the whole.
      const x = clamp(Math.round(o.cx), 1, p.w - 2), y = clamp(Math.round(o.cy), 1, p.h - 2);
      let su = 0, sv = 0;
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const n = (y + j) * p.w + x + k; su += p.u[n] - 128; sv += p.v[n] - 128; }
      l.k = clamp(l.k + 0.08 * (Math.max(Math.hypot(su, sv) / 9, Math.hypot(o.mu, o.mv)) / chromaOf(m) - l.k), 0.45, 1.5);
    }
  }

  private explain(s: SaberState, p: Planes, aspect: number) {
    const at = (b: 0 | 1) => this.cands[b].map(c => ({ band: b ? 'tip' as const : 'hilt' as const, at: { x: c.x, y: c.y }, r: 0.5 * Math.sqrt(c.blob.area) / p.h, used: s.t === this.tAny && Math.hypot(c.x - (b ? s.tip.x : s.hilt.x), c.y - (b ? s.tip.y : s.hilt.y)) < 0.25 * this.u }));
    let why = '';
    if (s.confidence < 0.5) {
      const [H, Q] = this.cands, hands = HANDS.filter(h => this.arms[h].seen), L = this.profile!.length * this.u;
      const pairs = H.flatMap(h => Q.map(q => ({ h, d: Math.hypot(h.x - q.x, h.y - q.y) / L })));
      const fits = pairs.filter(x => x.d > 0.2 && x.d < 1.2);
      why = !H.length && !Q.length ? 'no-bands' : !H.length ? 'no-hilt' : !Q.length ? 'no-tip' : !hands.length ? 'no-pose'
        : !fits.length ? 'bad-length' : !fits.some(x => hands.some(k => Math.hypot(x.h.x - this.arms[k].wrist.x, x.h.y - this.arms[k].wrist.y) < 0.95 * this.u)) ? 'too-far-from-hand'
          : s.source === 'none' || !this.trust.ok ? 'waiting-motion' : 'bad-length';
    }
    this.view = { blobs: [...at(0), ...at(1)], why };
  }

  // ───────────── saber mode
  private track(p: Planes, aspect: number, t: number, dt: number): SaberState {
    const pr = this.profile!, tab = this.table!, u = this.u, L = pr.length * u, H = p.h;
    const bandPx = Math.max(1.5, pr.bandSize * u * H);
    const minArea = Math.max(2, 0.05 * bandPx * bandPx);
    this.finder.scan(p, tab, JOIN, minArea);
    for (const b of [0, 1] as const) {
      const full = bandPx * bandPx * tab.chroma[b];
      this.finder.merge(b, 0.7 * bandPx, 2 * full, tab.chroma[b]);
      this.cands[b].length = 0;
      this.addCands(this.finder, b, p, aspect, bandPx, full);
    }

    const tracking = this.live;
    const k = Math.min(dt, 0.1);
    const pred = { hx: this.hilt.x + this.hilt.vx * k, hy: this.hilt.y + this.hilt.vy * k, tx: this.tip.x + this.tip.vx * k, ty: this.tip.y + this.tip.vy * k };
    const gh = 0.35 * u + 0.7 * Math.hypot(this.hilt.vx, this.hilt.vy) * k + 0.1 * L;
    const gt = 0.35 * u + 0.7 * Math.hypot(this.tip.vx, this.tip.vy) * k + 0.2 * L;

    let best = this.bestPair(L, pred, gh, gt, tracking);
    if (!best && this.prevT > t - 150 && this.prev!.w === p.w && this.prev!.h === p.h) {
      // Look for bands thinned out by motion blur: around the prediction, or around a hilt in a hand.
      let more = 0;
      if (tracking) more = this.blurred(0, p, aspect, bandPx, pred.hx, pred.hy, gh * 1.6) + this.blurred(1, p, aspect, bandPx, pred.tx, pred.ty, gt * 1.6);
      else for (const h of this.cands[0]) {
        if (h.still || !HANDS.some(s => this.arms[s].seen && this.handCost(this.arms[s], h.x, h.y, Infinity, 0) < 0.6)) continue;
        more += this.blurred(1, p, aspect, bandPx, h.x, h.y, 1.2 * L);
        break;
      }
      if (more) best = this.bestPair(L, pred, gh, gt, tracking);
    }

    let out: SaberState | null = null;
    if (best) out = tracking ? this.usePair(p, best, L, t, bandPx, H) : this.acquire(p, best, L, t, bandPx, H, aspect);
    else if (!tracking) this.pend.n = 0;
    if (!out && this.live) out = this.single(L, pred, gh, gt, t, H) ?? this.guess(L, t);
    // The accepted pair, or one under examination in a hand, is not furniture.
    this.learnSpots(p, t, bandPx, best && (t === this.tPair || t === this.pend.t) ? best : null);
    return out ?? this.none(t);
  }

  private addCands(f: BlobFinder, b: 0 | 1, p: Planes, aspect: number, bandPx: number, full: number) {
    const list = this.cands[b];
    for (let i = 0; i < f.count[b]; i++) {
      const o = f.found[b][i], r = Math.sqrt(o.mass / full);
      if (r < 0.2 || r > 2.6) continue;
      const lr = Math.log(r);
      const still = this.isStill(b, o, bandPx);
      const cost = (r < 1 ? 0.5 : 1.3) * lr * lr + 0.8 * Math.max(0, 0.7 - o.q) + (still ? 2.5 : 0);
      list.push({ x: (1 - (o.cx + 0.5) / p.w) * aspect, y: 1 - (o.cy + 0.5) / p.h, r, q: o.q, cost, still, faint: false, blob: o });
    }
    // A floor or a wall of nearly the same colour can fill the list: keep what a hand could be holding.
    if (list.length > CAND * 2) {
      const u = this.u, reach = b ? 1.3 * this.profile!.length + 0.6 : 1.1, old = b ? this.tip : this.hilt;
      const key = (c: Cand) => {
        let d = this.live ? Math.hypot(c.x - old.x, c.y - old.y) / u : Infinity;
        for (const s of HANDS) if (this.arms[s].seen) d = Math.min(d, Math.max(0, Math.hypot(c.x - this.arms[s].wrist.x, c.y - this.arms[s].wrist.y) / u - reach));
        return c.cost + 2 * Math.min(3, d);
      };
      list.sort((a, c) => key(a) - key(c)); list.length = CAND * 2;
    }
  }

  private remember(p: Planes, t: number) {
    if (!this.prev || this.prev.w !== p.w || this.prev.h !== p.h) {
      const n = p.w * p.h, make = (): Planes => ({ w: p.w, h: p.h, y: new Uint8Array(n), u: new Uint8Array(n), v: new Uint8Array(n) });
      this.prev = make(); this.diff = make();
    }
    this.prev.u.set(p.u); this.prev.v.set(p.v); this.prevT = t;
  }

  /**
   * A fast band is a pale streak, mixed with what is behind it. The change since the previous frame has the band's own hue
   * again and leaves out everything that stands still.
   */
  private blurred(b: 0 | 1, p: Planes, aspect: number, bandPx: number, x: number, y: number, rad: number): number {
    const { w, h } = p, D = this.diff!, P = this.prev!, tab = this.change!, full = bandPx * bandPx * tab.chroma[b];
    const px = (1 - x / aspect) * w, py = (1 - y) * h, ry = rad * h + bandPx, rx = ry * w / (aspect * h);
    const x0 = Math.max(1, Math.floor(px - rx)), x1 = Math.min(w - 1, Math.ceil(px + rx)), y0 = Math.max(1, Math.floor(py - ry)), y1 = Math.min(h - 1, Math.ceil(py + ry));
    if (x1 - x0 < 3 || y1 - y0 < 3) return 0;
    // 3x3 mean of the difference: noise is of the same order as the thinnest streaks.
    for (const [now, old, out] of [[p.u, P.u, D.u], [p.v, P.v, D.v]] as const) for (let j = y0; j < y1; j++) {
      let i = j * w + x0;
      const col = (k: number) => now[k - w] - old[k - w] + now[k] - old[k] + now[k + w] - old[k + w];
      let l = col(i - 1), m = col(i);
      for (const end = j * w + x1; i < end; i++) { const r = col(i + 1); out[i] = clamp(128.5 + (l + m + r) / 9, 0, 255); l = m; m = r; }
    }
    this.local.scan(D, tab, JOIN, Math.max(3, 0.25 * bandPx * bandPx), true, x0, y0, x1, y1);
    this.local.merge(b, 0.7 * bandPx, 2 * full, tab.chroma[b]);
    let n = 0;
    for (let i = 0; i < this.local.count[b]; i++) {
      const o = this.local.found[b][i], r = Math.sqrt(o.mass / full), lr = Math.log(r);
      if (r < 0.35 || r > 1.6 || o.area > 9 * bandPx * bandPx) continue;
      if (this.cands[b].some(c => !c.faint && c.blob.cx >= o.x0 && c.blob.cx <= o.x1 && c.blob.cy >= o.y0 && c.blob.cy <= o.y1)) continue;
      // The pool is reused by the next scan: copy.
      this.cands[b].push({ x: (1 - (o.cx + 0.5) / w) * aspect, y: 1 - (o.cy + 0.5) / h, r, q: o.q, cost: 0.8 * lr * lr + 0.6, still: false, faint: true, blob: { ...o } });
      n++;
    }
    return n;
  }

  /** How badly a hilt band at (x, y) with its tip at (tx, ty) fits this hand. 0 = perfect. */
  private handCost(a: Arm, x: number, y: number, tx: number, ty: number): number {
    const u = this.u, dx = x - a.wrist.x, dy = y - a.wrist.y, d = Math.hypot(dx, dy) / u;
    const far = Math.max(0, d - 0.4) / 0.4;
    let c = far * far;
    // The hilt is the end next to the hand.
    const dt = Math.hypot(tx - a.wrist.x, ty - a.wrist.y) / u;
    if (dt < d - 0.12) c += 1 + 3 * (d - dt);
    // ... and on the far side of the wrist as seen from the elbow.
    if (a.fore > 0.25 * u && (dx * a.dir.x + dy * a.dir.y) / u < -0.4) c += 0.6;
    return c;
  }

  private bestPair(L: number, pred: { hx: number; hy: number; tx: number; ty: number }, gh: number, gt: number, tracking: boolean): Pair | null {
    let best: Pair | null = null;
    for (const h of this.cands[0]) for (const q of this.cands[1]) {
      if (h.still && q.still) continue;
      const ratio = Math.hypot(h.x - q.x, h.y - q.y) / L;
      // A streak is a blade sweeping across the picture, hence not foreshortened; pale patches near the arm are the arm's.
      if (ratio > 1.3 || ((h.faint || q.faint) && ratio < 0.6)) continue;
      let c = h.cost + q.cost;
      if (ratio > 1.1) c += ((ratio - 1.1) / 0.1) ** 2;
      if (ratio < 0.35) c += 0.5 * (0.35 - ratio) / 0.35;
      if (tracking) {
        c += 0.5 * Math.min(4, ((h.x - pred.hx) ** 2 + (h.y - pred.hy) ** 2) / (gh * gh));
        c += 0.5 * Math.min(4, ((q.x - pred.tx) ** 2 + (q.y - pred.ty) ** 2) / (gt * gt));
      } else if (h.still || q.still) continue;
      if (best && c >= best.cost) continue; // the hand term only adds
      // Which hand?
      let hand: Hand | null = null, hc = Infinity;
      for (const s of HANDS) {
        const a = this.arms[s];
        if (!a.seen) continue;
        const v = this.handCost(a, h.x, h.y, q.x, q.y) + (this.hand ? (s === this.hand ? 0 : 0.35) : s === this.prior ? 0 : 0.15);
        if (v < hc) { hc = v; hand = s; }
      }
      const far = hc > 2.5;
      // The pose may be missing or wrong for a few frames: a good track is not thrown away for it.
      if (tracking) c += hand ? Math.min(hc, 1.5) : 0.4;
      else c += hand ? hc : 1;
      if (!best || c < best.cost) best = { h, q, hand, far: far || !hand, cost: c, ratio };
    }
    return best && best.cost < (tracking ? 4.5 : 3) ? best : null;
  }

  private usePair(p: Planes, b: Pair, L: number, t: number, bandPx: number, H: number): SaberState | null {
    const { h, q } = b, u = this.u;
    // One end replaced by furniture: only for a moment, else a sword that left would live on in the background.
    if (h.still || q.still) { if (!this.stillSpot) this.stillSpot = t; if (t - this.stillSpot > GRACE) { this.drop(); return null; } }
    else this.stillSpot = 0;
    // No hand anywhere near: put down, or the pose is lost.
    const posed = this.arms.left.seen || this.arms.right.seen;
    if (b.far) { if (!this.handFar) this.handFar = t; if (t - this.handFar > (posed ? 500 : 2000)) { this.drop(); return null; } }
    else this.handFar = 0;
    if (this.leftBehind(b, t, bandPx / H) || this.notHeld(b, t, bandPx / H)) return null;

    if (b.hand && !b.far) {
      if (!this.hand) this.hand = b.hand;
      else if (b.hand !== this.hand) { if (++this.swaps >= 5) { this.hand = b.hand; this.swaps = 0; } }
      else this.swaps = 0;
    }
    if (this.trust.ok) this.seeLight(b, p);
    this.hilt.push(h.x, h.y, t); this.tip.push(q.x, q.y, t);
    this.tAny = this.tPair = t; this.solo.wrist = null;
    if (!h.faint || !q.faint) this.tSolid = t;

    const a = this.hand ? this.arms[this.hand] : null;
    const dx = q.x - h.x, dy = q.y - h.y, d = Math.hypot(dx, dy) || 1e-6;
    if (a?.seen && !b.far && b.ratio > 0.5) {
      const wx = h.x - a.wrist.x, wy = h.y - a.wrist.y;
      this.grip.along += 0.12 * (clamp((wx * dx + wy * dy) / d / u, -0.3, 1) - this.grip.along);
      this.grip.across += 0.12 * (clamp((wy * dx - wx * dy) / d / u, -0.5, 0.5) - this.grip.across);
    }
    this.wristAt = a?.seen ? { ...a.wrist } : null;

    const px = Math.min(Math.sqrt(h.blob.area), Math.sqrt(q.blob.area));
    // A blurred band is pale by nature; there the right distance to the other band vouches for it.
    const faint = h.faint || q.faint, fits = b.ratio > 0.75 && b.ratio < 1.2;
    let c = 0.97 * (0.4 + 0.6 * ramp(px, 1.5, 4)) * (faint ? (fits ? 0.62 : 0.42) : 0.5 + 0.5 * ramp(Math.min(h.q, q.q), 0.2, 0.55));
    c *= 0.12 + 0.88 * ramp(b.ratio, 0.1, 0.42);
    if (b.ratio > 1.15) c *= 0.8;
    if (h.still || q.still) c *= 0.5;
    if (b.far) c *= posed ? 0.7 : 0.85;
    c *= 1 - 0.25 * ramp(b.cost, 2, 4.5);
    // Cut off by the edge of the picture: the centre is not where it seems.
    if (cutOff(h.blob, this.prev, H) || cutOff(q.blob, this.prev, H)) c *= 0.75;
    if (!this.trust.ok) c = Math.min(c, 0.45);
    return this.emit(t, 'bands', c, L);
  }

  /** The tip stays frozen while the hand goes away: the sword was put down, or never was one. (An arm passing in front can make a toy hilt seem to move.) */
  private leftBehind(b: Pair, t: number, band: number): boolean {
    const r = this.rest, tol = 0.12 * band + 0.002;
    const a = this.hand ? this.arms[this.hand] : null;
    if (!r.t || Math.hypot(b.q.x - r.tx, b.q.y - r.ty) > tol) {
      Object.assign(r, { tx: b.q.x, ty: b.q.y, t, wrist: a?.seen ? { ...a.wrist } : null, away: 0 });
      return false;
    }
    if (a?.seen) {
      if (!r.wrist) r.wrist = { ...a.wrist };
      r.away = Math.hypot(a.wrist.x - r.wrist.x, a.wrist.y - r.wrist.y) > 0.4 * this.u ? r.away + 1 : 0;
    }
    if (t - r.t < 200 || r.away < 5) return false;
    this.addSpot(0, b.h.blob, t, t, true); this.addSpot(1, b.q.blob, t, t, true);
    this.drop();
    return true;
  }

  /** Until trusted: hand gone while the bands stay = toys. */
  private notHeld(b: Pair, t: number, band: number): boolean {
    const T = this.trust, { h, q } = b;
    if (T.ok) return false;
    const a = b.hand ? this.arms[b.hand] : null;
    if (!a?.seen) return false;
    if (!T.wrist) { Object.assign(T, { t, hx: h.x, hy: h.y, tx: q.x, ty: q.y, wrist: { ...a.wrist }, away: 0 }); return false; }
    const hx = h.x - T.hx, hy = h.y - T.hy, off = Math.hypot(a.wrist.x - T.wrist.x - hx, a.wrist.y - T.wrist.y - hy) / this.u;
    const least = Math.min(Math.hypot(hx, hy), Math.hypot(q.x - T.tx, q.y - T.ty));
    // A held sword sways by more than the noise. Some hands are too steady for that: then time will do, close to the fist.
    // Toys that were there before the hand came are known by now and do not get this far.
    const rests = t - T.t >= 600 && this.handCost(a, h.x, h.y, q.x, q.y) < 0.6;
    // A shirt or a handle of nearly the band's colour is weaker than the band was a moment ago.
    const strong = Math.min(h.q, q.q) > 0.68 && !h.faint && !q.faint;
    if (strong && (least > 0.05 * band + 0.0015 || rests) && off < 0.15 && !h.still && !q.still) { T.ok = true; return false; }
    T.away = off > 0.25 ? T.away + 1 : 0;
    if (T.away < 3) return false;
    this.addSpot(0, h.blob, t, t, true); this.addSpot(1, q.blob, t, t, true);
    this.drop();
    return true;
  }

  private acquire(p: Planes, b: Pair, L: number, t: number, bandPx: number, H: number, aspect: number): SaberState | null {
    const { h, q } = b, u = this.u, P = this.pend;
    const recent = t - this.tPair < 1000;
    const sane = b.ratio > 0.2 && b.ratio < 1.2 && h.r > 0.25 && q.r > 0.25 && h.r < 2.2 && q.r < 2.2;
    // Without a hand only a sword lost a moment ago may come back, and near where it was.
    const near = recent && Math.hypot(h.x - this.hilt.x, h.y - this.hilt.y) < 1.2 * u;
    if (!sane || (b.far && !near)) { P.n = 0; return null; }
    const dh = Math.hypot(h.x - P.hx, h.y - P.hy), dq = Math.hypot(q.x - P.tx, q.y - P.ty);
    if (t - P.t < 150 && dh < 0.9 * u && dq < 1.6 * u) {
      P.n++; // may restart at 1 after a missed frame; t0 stays
      // Both ends must travel: a toy coming out from behind the player seems to move at one end only.
      const f = P.from!;
      if (Math.min(Math.hypot(h.x - f.hx, h.y - f.hy), Math.hypot(q.x - f.tx, q.y - f.ty)) > 0.3 * bandPx / H + 0.003) P.moved = true;
    } else { P.n = 1; P.moved = false; P.t0 = t; P.wrist = b.hand ? { ...this.arms[b.hand].wrist } : null; P.from = { hx: h.x, hy: h.y, tx: q.x, ty: q.y }; }
    P.hx = h.x; P.hy = h.y; P.tx = q.x; P.ty = q.y; P.t = t;
    // How easily could this be clutter? Not known yet at the start; other patches around ask for a second look.
    const rivals = this.cands[0].length + this.cands[1].length > 2 || this.spots.some(s => s.fixed);
    const edge = [h, q].some(c => c.x < 0.03 || c.x > aspect - 0.03 || c.y < 0.03 || c.y > 0.97);
    if (P.n < (b.far ? 3 : rivals || edge || !P.moved ? 2 : 1)) return null;
    if (!P.moved) {
      // Appeared motionless: furniture coming into view, unless the hand rests with it. Sooner if a sword was just here.
      const a = b.hand ? this.arms[b.hand] : null;
      if (a?.seen) {
        if (!P.wrist) P.wrist = { ...a.wrist };
        else if (Math.hypot(a.wrist.x - P.wrist.x, a.wrist.y - P.wrist.y) > 0.15 * u) { P.n = 0; P.t = -Infinity; return null; }
      }
      if (t - P.t0 < (recent ? 60 : 450)) return null;
    }
    P.n = 0;
    this.hilt.reset(); this.tip.reset();
    this.live = true; this.handFar = this.stillSpot = 0; this.rest.t = 0;
    if (!recent && b.hand) this.hand = b.hand;
    this.trust.wrist = null;
    // Lost for a moment only: still the same sword. Otherwise compare with where it was first seen.
    if (!recent) {
      this.trust.ok = false;
      if (P.wrist) Object.assign(this.trust, { ...P.from, t: P.t0, wrist: P.wrist, away: 0 });
    }
    return this.usePair(p, b, L, t, bandPx, H);
  }

  /** One band and the hand. */
  private single(L: number, pred: { hx: number; hy: number; tx: number; ty: number }, gh: number, gt: number, t: number, H: number): SaberState | null {
    const u = this.u, a = this.hand ? this.arms[this.hand] : null;
    const since = t - this.tPair;
    if (since < TIP_ALONE) {
      let best: Cand | null = null, bc = 2.6;
      for (const q of this.cands[1]) {
        if (q.still || (q.faint && t - this.tSolid > 150)) continue;
        if (!q.faint && q.r < 0.35 && q.q < 0.6) continue; // a pale sliver: the edge of something else
        const far = ((q.x - pred.tx) ** 2 + (q.y - pred.ty) ** 2) / (gt * gt);
        if (far > 4) continue;
        if (a?.seen && Math.hypot(q.x - a.wrist.x, q.y - a.wrist.y) > 1.2 * L + 0.6 * u) continue;
        if (q.faint && a?.seen && Math.hypot(q.x - a.wrist.x, q.y - a.wrist.y) < 0.6 * L) continue;
        const c = q.cost + 0.5 * far;
        if (c < bc) { bc = c; best = q; }
      }
      // Without the hand there is nothing to pin the other end to, beyond a very short while.
      if (best && a?.seen) {
        // A tip that stays put while the hand moves is a toy that happened to be there.
        const o = this.solo, tol = 0.12 * Math.sqrt(best.blob.area) / H + 0.002;
        if (!o.wrist || Math.hypot(best.x - o.x, best.y - o.y) > tol) this.solo = { x: best.x, y: best.y, wrist: { ...a.wrist }, away: 0 };
        else if (Math.hypot(a.wrist.x - o.wrist.x, a.wrist.y - o.wrist.y) > 0.2 * u && ++o.away >= 2) { this.addSpot(1, best.blob, t, t, true); this.drop(); return null; }
      }
      if (best && (a?.seen || since < 150)) {
        let hx: number, hy: number;
        if (a?.seen) {
          // Solve hilt = wrist + along * dir + across * normal, with dir pointing at the tip.
          const dx = best.x - a.wrist.x, dy = best.y - a.wrist.y, d = Math.hypot(dx, dy) || 1e-6;
          const n = this.grip.across * u, th = Math.atan2(dy, dx) - Math.asin(clamp(n / d, -0.9, 0.9));
          const c = Math.cos(th), s = Math.sin(th), al = Math.min(this.grip.along * u, 0.8 * d);
          hx = a.wrist.x + al * c - n * s; hy = a.wrist.y + al * s + n * c;
        } else { hx = pred.hx; hy = pred.hy; }
        this.tip.push(best.x, best.y, t); this.hilt.push(hx, hy, t);
        if (!best.faint) this.tSolid = t;
        this.tAny = t; this.wristAt = a?.seen ? { ...a.wrist } : null;
        const flat = Math.hypot(this.tip.x - this.hilt.x, this.tip.y - this.hilt.y) / L;
        let conf = 0.68 * (1 - 0.4 * ramp(since, 300, 1800)) * (0.12 + 0.88 * ramp(flat, 0.15, 0.5));
        conf *= 0.6 + 0.4 * ramp(best.q, 0.2, 0.55);
        if (best.faint) conf *= 0.85;
        if (!a?.seen) conf *= 0.8;
        if (!this.trust.ok) conf = Math.min(conf, 0.45);
        return this.emit(t, 'tip', conf, L);
      }
    }
    if (since < HILT_ALONE) {
      let best: Cand | null = null, bc = 2.6;
      for (const h of this.cands[0]) {
        if (h.still || (h.faint && t - this.tSolid > 150)) continue;
        const far = ((h.x - pred.hx) ** 2 + (h.y - pred.hy) ** 2) / (gh * gh);
        if (far > 4 || (a?.seen && Math.hypot(h.x - a.wrist.x, h.y - a.wrist.y) > 1.1 * u)) continue;
        const c = h.cost + 0.5 * far;
        if (c < bc) { bc = c; best = h; }
      }
      if (best) {
        this.hilt.push(best.x, best.y, t);
        if (!best.faint) this.tSolid = t;
        this.tAny = t; this.wristAt = a?.seen ? { ...a.wrist } : null;
        return this.turned(t, 'hilt', 0.48 * (1 - since / HILT_ALONE), this.hilt.x, this.hilt.y);
      }
    }
    return null;
  }

  /** No band at all: carried by the hand and by the last motion. */
  private guess(L: number, t: number): SaberState | null {
    const age = t - this.tAny;
    if (age >= GRACE) { this.drop(); return null; }
    const a = this.hand ? this.arms[this.hand] : null;
    let x: number, y: number;
    if (a?.seen && this.wristAt) { x = this.hilt.x + a.wrist.x - this.wristAt.x; y = this.hilt.y + a.wrist.y - this.wristAt.y; }
    else { const k = 0.08 * (1 - Math.exp(-age / 80)); x = this.hilt.x + this.hilt.vx * k; y = this.hilt.y + this.hilt.vy * k; }
    return this.turned(t, 'predicted', 0.45 * (1 - age / GRACE), x, y);
  }

  /** The blade keeps turning for a moment as it did when last measured. */
  private turned(t: number, source: SaberSource, conf: number, x: number, y: number): SaberState {
    const s = (t - this.last.t) / 1000, tau = 0.09, f = Math.exp(-s / tau);
    const ang = (this.last.angle + this.last.omega * tau * (1 - f)) / DEG, om = this.last.omega * f, l = this.last.len;
    const c = Math.cos(ang), n = Math.sin(ang), L = this.profile!.length * this.u;
    return {
      t, source, confidence: clamp(conf, 0.01, 1), hilt: { x, y }, tip: { x: x + l * c, y: y + l * n }, angle: wrapDeg(ang * DEG), omega: om,
      tipV: { x: -l * n * om / DEG, y: l * c * om / DEG }, flat: l / L, hand: this.hand, u: this.u,
    };
  }

  private emit(t: number, source: SaberSource, conf: number, L: number): SaberState {
    const h = this.hilt, q = this.tip, dx = q.x - h.x, dy = q.y - h.y, d2 = Math.max(1e-6, dx * dx + dy * dy);
    const angle = wrapDeg(Math.atan2(dy, dx) * DEG);
    // A foreshortened blade turns wildly in the picture: cap what is passed on.
    const omega = clamp((dx * (q.vy - h.vy) - dy * (q.vx - h.vx)) / d2 * DEG, -3000, 3000);
    const len = Math.sqrt(d2);
    this.last = { angle, omega, len, t };
    return {
      t, source, confidence: clamp(conf, 0.01, 1), hilt: { x: h.x, y: h.y }, tip: { x: q.x, y: q.y }, angle, omega,
      tipV: { x: q.vx, y: q.vy }, flat: len / L, hand: this.hand, u: this.u,
    };
  }

  private none(t: number): SaberState { return { t, source: 'none', confidence: 0, hilt: { x: 0, y: 0 }, tip: { x: 0, y: 0 }, angle: 0, omega: 0, tipV: { x: 0, y: 0 }, flat: 0, hand: null, u: this.u }; }

  private drop() {
    this.live = false; this.pend.n = 0; this.swaps = 0; this.handFar = this.stillSpot = 0; this.rest.t = 0; this.solo.wrist = null;
    this.wristAt = null; this.fore = null; this.votes = 0;
  }

  // ───────────── furniture of the same colour
  private isStill(b: number, o: Blob, bandPx: number) {
    const m = 0.35 * bandPx + 1;
    for (const s of this.spots) if (s.fixed && s.band === b && o.x0 >= s.x0 - m && o.x1 <= s.x1 + m && o.y0 >= s.y0 - m && o.y1 <= s.y1 + m) return true;
    return false;
  }

  private addSpot(band: number, o: Blob, first: number, last: number, fixed: boolean) {
    if (this.spots.length >= 96) {
      let k = -1;
      this.spots.forEach((s, i) => { if (!s.fixed && (k < 0 || s.last < this.spots[k].last)) k = i; });
      if (k < 0) return;
      this.spots.splice(k, 1);
    }
    this.spots.push({ band, x0: o.x0, y0: o.y0, x1: o.x1, y1: o.y1, cx: o.cx, cy: o.cy, first, last, fixed });
  }

  private learnSpots(p: Planes, t: number, bandPx: number, used: Pair | null) {
    const tol = 0.12 * bandPx + 0.6;
    for (const b of [0, 1] as const) for (let i = 0; i < this.finder.count[b]; i++) {
      const o = this.finder.found[b][i];
      if (used && (used.h.blob === o || used.q.blob === o)) continue;
      let hit = false;
      for (const s of this.spots) {
        if (s.band !== b || Math.abs(o.cx - s.cx) > tol || Math.abs(o.cy - s.cy) > tol) continue;
        s.last = t; hit = true;
        if (!s.fixed && t - s.first >= STATIC_AFTER) s.fixed = true;
        if (s.x0 > o.x0) s.x0 = o.x0; if (s.y0 > o.y0) s.y0 = o.y0; if (s.x1 < o.x1) s.x1 = o.x1; if (s.y1 < o.y1) s.y1 = o.y1;
        break;
      }
      if (!hit) this.addSpot(b, o, t, t, false);
    }
    this.spots = this.spots.filter(s => t - s.last < (s.fixed ? STATIC_KEEP : 200));
  }

  // ───────────── no sword: the forearm is the blade
  private fore: Hand | null = null; private votes = 0;
  private forearm(t: number): SaberState {
    const u = this.u, A = this.arms;
    if (!u) return this.none(t);
    const ok = (h: Hand) => A[h].seen && A[h].fore > 0;
    let pick = this.prior ?? this.fore;
    if (!this.prior) {
      const up: Hand | null = ok('left') && ok('right') ? (A.left.wrist.y > A.right.wrist.y ? 'left' : 'right') : ok('left') ? 'left' : ok('right') ? 'right' : null;
      const o = pick && up ? A[up].wrist.y - A[pick].wrist.y : 0;
      if (!pick) pick = up;
      else if (up && up !== pick && (!ok(pick) || o > 0.3 * u)) { if (++this.votes > 5) { pick = up; this.votes = 0; this.live = false; } }
      else this.votes = 0;
    }
    this.fore = this.hand = pick;
    const L = (this.profile?.length ?? FOREARM_LEN) * u;
    const a = pick ? A[pick] : null;
    if (!a || !pick || !ok(pick)) {
      const age = t - this.tAny;
      if (!this.live || age >= GRACE) { this.live = false; return this.none(t); }
      const h = this.hilt, q = this.tip;
      return { t, source: 'predicted', confidence: Math.max(0.01, 0.45 * (1 - age / GRACE)), hilt: { x: h.x, y: h.y }, tip: { x: q.x, y: q.y }, angle: this.last.angle, omega: 0, tipV: { x: 0, y: 0 }, flat: this.last.len / L, hand: pick, u };
    }
    if (!this.live) { this.hilt.reset(); this.tip.reset(); this.live = true; }
    this.tAny = t;
    const x = a.wrist.x + 0.2 * u * a.dir.x, y = a.wrist.y + 0.2 * u * a.dir.y;
    this.hilt.push(x, y, t); this.tip.push(x + L * a.dir.x, y + L * a.dir.y, t);
    const s = this.emit(t, 'forearm', 1, L);
    // The arm's own foreshortening, not that of the made-up blade.
    s.flat = clamp(a.fore / (0.75 * u), 0, 1.2);
    s.confidence = clamp(0.95 * ramp(a.vis, 0.3, 0.8) * (0.12 + 0.88 * ramp(s.flat, 0.15, 0.5)), 0.01, 1);
    return s;
  }
}

interface Pair { h: Cand; q: Cand; hand: Hand | null; far: boolean; cost: number; ratio: number }
const cutOff = (o: Blob, p: Planes | null, H: number) => o.y0 <= 1 || o.y1 >= H - 2 || o.x0 <= 1 || (!!p && o.x1 >= p.w - 2);
const arm = (): Arm => ({ seen: false, vis: 0, wrist: { x: 0, y: 0 }, elbow: { x: 0, y: 0 }, dir: { x: 0, y: 0 }, fore: 0 });
