/** Turns the log of a guided test into numbers and verdicts. Pure. */
import { CONF_OK, type Cut, type CutDir, type SaberSource, type TrackMode } from '../track/types.ts';
import { shares } from './diag.ts';
import { angleOf, sectors, wrap } from './geom.ts';
import type { Sample, StepRecord, TestLog } from './guide.ts';

export const TARGET = { stillFound: 0.95, stillDev: 10, cutFound: 0.8, cutDir: 0.9 };
/** Slowest tip movement that belongs to a swing (shoulder widths/s) and the least a swing must cover (shoulder widths). */
const MOVING = 1.5, TRAVEL = 0.8;
/** A swing may begin a little before "NOW", and be recognised a little after the window. */
const EARLY = 400, LATE = 400;
/** Lost frames right next to the visible part of a swing count as lost during it, up to this long. */
const EDGE = 250;

/** Seen in this very frame, as opposed to guessed from the past. */
export const measured = (s: SaberSource) => s !== 'none' && s !== 'predicted';

/** `sure` = share of the same frames with confidence >= CONF_OK: what a duel may judge the player on. Always reported next to `found`. */
export interface StillResult { id: string; frames: number; found: number; sure: number; dev: number | null; devP95: number | null; jitter: number | null; flipped: number }
export interface CutResult {
  id: string; dir: CutDir; speed: 'slow' | 'fast';
  moved: boolean;
  /** Whole window from "NOW": share of frames measured / only predicted. */
  windowFrames: number; windowMeasured: number; windowPredicted: number;
  /** Only while the sword moved. All 0 when no movement was seen: that is a failure, not a gap in the data. */
  swingFrames: number; swingMeasured: number; swingPredicted: number; swingSure: number;
  got: CutDir | null; exact: boolean; near: boolean;
  /** Movement onset -> frame it was recognised on; and -> on screen. ms. */
  delay: number | null; delayShown: number | null;
  /** Other swings reported in the same window (wind-up, way back). */
  extra: number;
}
export interface CutGroup { count: number; moved: number; window: number; found: number; sure: number; predicted: number; exact: number; near: number }
export interface HiddenResult { frames: number; invented: number; inventedMs: number; longestMs: number; seconds: number }
export interface General {
  seconds: number; cameraFps: number; analysedFps: number; analysed: number; skipped: number;
  latMed: number | null; latP95: number | null; captureKnown: number;
  poseMs: number; readMs: number; saberMs: number; luma: number; u: number;
  /** Share of all visible-sword steps in which each band was seen. */
  hiltSeen: number; tipSeen: number;
}
export type ItemKey = 'stillFound' | 'stillAngle' | 'cutFound' | 'cutDir' | 'hidden';
export interface Item { key: ItemKey; ok: boolean }
export type Tip = 'light' | 'colour' | 'wider' | 'closer' | 'farther' | 'recalibrate' | 'flat' | 'bigger' | 'clearRoom' | 'swapped';
export interface Results {
  mode: TrackMode; still: StillResult[]; cuts: CutResult[]; slow: CutGroup; fast: CutGroup; all: CutGroup;
  stillFound: number; stillDev: number | null; stillJitter: number | null;
  delayMed: number | null; delayShownMed: number | null;
  hidden: HiddenResult | null; general: General; restarts: number;
  /** Share of each reason for "no sure sword" while it was held still. */
  stillWhy: [string, number][]; items: Item[]; tips: Tip[];
}

export const quantile = (v: number[], q: number): number | null => {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b), i = (s.length - 1) * q, lo = Math.floor(i);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
};
export const median = (v: number[]) => quantile(v, 0.5);
const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const share = <T>(v: T[], f: (x: T) => boolean) => (v.length ? v.filter(f).length / v.length : 0);
const sure = (s: Sample) => s.confidence >= CONF_OK;
const between = (all: Sample[], a: number, b: number) => all.filter((s) => s.t >= a && s.t <= b);

export function judgeStill(r: StepRecord, all: Sample[]): StillResult {
  const w = between(all, r.from, r.to), ok = w.filter((s) => s.source === 'bands' || s.confidence >= CONF_OK);
  const goal = r.target ? angleOf(r.target) : 0;
  const off = ok.map((s) => wrap(s.angle - goal)), dev = off.map(Math.abs), m = median(off);
  return {
    id: r.step.id, frames: w.length, found: w.length ? ok.length / w.length : 0, sure: share(w, sure),
    dev: median(dev), devP95: quantile(dev, 0.95),
    jitter: m === null ? null : Math.sqrt(mean(off.map((d) => wrap(d - m) ** 2))),
    flipped: share(dev, (d) => d > 90),
  };
}

/** The strongest stretch of one-way tip movement, from frames where the sword was really seen. Blind to the asked direction. */
export function findSwing(w: Sample[], u: number): { start: number; end: number } | null {
  const p = w.filter((s) => measured(s.source));
  let best: { start: number; end: number } | null = null, score = 0, i0 = -1, dx0 = 0, dy0 = 0;
  const close = (i1: number) => {
    if (i0 < 0) return;
    const a = p[i0], b = p[i1], chord = Math.hypot(b.tip.x - a.tip.x, b.tip.y - a.tip.y) / u, s = chord * chord / Math.max(1, b.t - a.t);
    if (chord >= TRAVEL && s > score) { score = s; best = { start: a.t, end: b.t }; }
    i0 = -1;
  };
  for (let i = 1; i < p.length; i++) {
    const dx = p[i].tip.x - p[i - 1].tip.x, dy = p[i].tip.y - p[i - 1].tip.y, d = Math.hypot(dx, dy);
    const fast = d / u / Math.max(1e-3, (p[i].t - p[i - 1].t) / 1000) > MOVING;
    // Turning back ends one movement and starts the next.
    if (i0 >= 0 && (!fast || dx * dx0 + dy * dy0 < -0.17 * d * Math.hypot(dx0, dy0))) close(i - 1);
    if (fast) { if (i0 < 0) i0 = i - 1; dx0 = dx; dy0 = dy; }
  }
  close(p.length - 1);
  return best;
}

export function judgeCut(r: StepRecord, all: Sample[], u: number): CutResult {
  if (r.step.kind !== 'cut') throw new Error('not a cut');
  const { id, dir, speed } = r.step;
  const w = between(all, r.from, r.to), wide = between(all, r.from - EARLY, r.to);
  const cuts = between(all, r.from - EARLY, r.to + LATE).filter((s): s is Sample & { cut: Cut } => !!s.cut && s.cut.end >= r.from - EARLY && s.cut.onset <= r.to);
  let swing = findSwing(wide, u);
  if (!swing && cuts.length) swing = { start: cuts[0].cut.onset, end: cuts[0].cut.end };
  const out: CutResult = {
    id, dir, speed, moved: !!swing,
    windowFrames: w.length, windowMeasured: share(w, (s) => measured(s.source)), windowPredicted: share(w, (s) => s.source === 'predicted'),
    swingFrames: 0, swingMeasured: 0, swingPredicted: 0, swingSure: 0, got: null, exact: false, near: false, delay: null, delayShown: null, extra: cuts.length,
  };
  if (!swing) return out;
  let { start, end } = swing;
  for (const s of all) { if (s.t <= swing.end) continue; if (measured(s.source) || s.t > swing.end + EDGE) break; end = s.t; }
  for (let i = all.length - 1; i >= 0; i--) { const s = all[i]; if (s.t >= swing.start) continue; if (measured(s.source) || s.t < swing.start - EDGE) break; start = s.t; }
  const during = between(all, start, end);
  out.swingFrames = during.length;
  out.swingMeasured = share(during, (s) => measured(s.source));
  out.swingPredicted = share(during, (s) => s.source === 'predicted');
  out.swingSure = share(during, sure);
  const lap = (c: Cut) => Math.min(c.end, swing!.end) - Math.max(c.onset, swing!.start);
  const hit = cuts.filter((s) => lap(s.cut) > -100).sort((a, b) => lap(b.cut) - lap(a.cut))[0];
  if (hit) {
    out.got = hit.cut.dir; out.extra--;
    const n = sectors(hit.cut.dir, dir);
    out.exact = n === 0; out.near = n <= 1;
    out.delay = Math.max(0, hit.t - swing.start);
    out.delayShown = hit.lat === null ? null : out.delay + hit.lat;
  }
  return out;
}

function group(c: CutResult[]): CutGroup {
  return {
    count: c.length, moved: c.filter((x) => x.moved).length,
    window: mean(c.map((x) => x.windowMeasured)), found: mean(c.map((x) => x.swingMeasured)), sure: mean(c.map((x) => x.swingSure)), predicted: mean(c.map((x) => x.swingPredicted)),
    exact: c.filter((x) => x.exact).length, near: c.filter((x) => x.near).length,
  };
}

export function judgeHidden(r: StepRecord, all: Sample[]): HiddenResult {
  const w = between(all, r.from, r.to);
  let invented = 0, inventedMs = 0, longestMs = 0, run = 0;
  w.forEach((s, i) => {
    if (s.source === 'none') { run = 0; return; }
    const d = i + 1 < w.length ? w[i + 1].t - s.t : i ? s.t - w[i - 1].t : 0; // how long this frame stayed the newest
    invented++; inventedMs += d; run += d; longestMs = Math.max(longestMs, run);
  });
  return { frames: w.length, invented, inventedMs, longestMs, seconds: (r.to - r.from) / 1000 };
}

function general(log: TestLog, visible: Sample[]): General {
  const s = log.samples;
  let ms = 0;
  for (let i = 1; i < s.length; i++) { const d = s[i].t - s[i - 1].t; if (d > 0 && d < 500) ms += d; }
  const sec = ms / 1000, skipped = s.slice(1).reduce((a, x) => a + x.skipped, 0), lat = s.flatMap((x) => (x.lat === null ? [] : [x.lat]));
  const per = (n: number) => (sec > 0 ? n / sec : 0);
  return {
    seconds: sec, analysed: s.length, skipped, analysedFps: per(s.length - 1), cameraFps: per(s.length - 1 + skipped),
    latMed: median(lat), latP95: quantile(lat, 0.95), captureKnown: share(s, (x) => x.captureKnown),
    poseMs: median(s.map((x) => x.pose)) ?? 0, readMs: median(s.map((x) => x.read)) ?? 0, saberMs: median(s.map((x) => x.saber)) ?? 0,
    luma: median(s.map((x) => x.luma)) ?? 0, u: median(s.flatMap((x) => (x.body ? [x.body.u] : []))) ?? 0,
    hiltSeen: share(visible, (x) => x.source === 'bands' || x.source === 'hilt'), tipSeen: share(visible, (x) => x.source === 'bands' || x.source === 'tip'),
  };
}

export function judge(log: TestLog): Results {
  const rec = log.records.filter((r) => !r.aborted), all = log.samples;
  const visible = rec.filter((r) => r.step.kind !== 'hidden').flatMap((r) => between(all, r.from, r.to));
  const g = general(log, visible), u = g.u || 0.2;
  const still = rec.filter((r) => r.step.kind === 'still').map((r) => judgeStill(r, all));
  const cuts = rec.filter((r) => r.step.kind === 'cut').map((r) => judgeCut(r, all, u));
  const h = rec.find((r) => r.step.kind === 'hidden');
  const hidden = h ? judgeHidden(h, all) : null;
  const nums = (v: (number | null)[]) => v.filter((x): x is number => x !== null);
  // A pose in which the sword was never found leaves no angle, and must not improve the average.
  const devs = nums(still.map((s) => s.dev));
  const stillFound = mean(still.map((s) => s.found)), stillDev = devs.length ? mean(devs) : null;
  const slow = group(cuts.filter((c) => c.speed === 'slow')), fast = group(cuts.filter((c) => c.speed === 'fast')), every = group(cuts);
  const items: Item[] = [
    { key: 'stillFound', ok: still.length > 0 && stillFound >= TARGET.stillFound },
    { key: 'stillAngle', ok: devs.length === still.length && still.length > 0 && still.every((s) => s.dev! < TARGET.stillDev) },
    { key: 'cutFound', ok: slow.count > 0 && slow.found >= TARGET.cutFound },
    { key: 'cutDir', ok: every.count > 0 && every.exact / every.count >= TARGET.cutDir },
  ];
  if (hidden) items.push({ key: 'hidden', ok: hidden.frames > 0 && hidden.invented === 0 });
  const r: Results = {
    mode: log.mode, still, cuts, slow, fast, all: every, stillFound, stillDev, stillJitter: median(nums(still.map((s) => s.jitter))),
    delayMed: median(nums(cuts.map((c) => c.delay))), delayShownMed: median(nums(cuts.map((c) => c.delayShown))),
    stillWhy: shares(rec.filter((r) => r.step.kind === 'still').flatMap((r) => between(all, r.from, r.to)).map((s) => s.why ?? null)),
    hidden, general: g, restarts: log.records.length - rec.length, items, tips: [],
  };
  r.tips = advise(r);
  return r;
}

/** What to try, most likely first, at most three. */
function advise(r: Results): Tip[] {
  const bad = new Set(r.items.filter((i) => !i.ok).map((i) => i.key)), g = r.general, tips: Tip[] = [];
  if (!bad.size) return tips;
  const add = (t: Tip, when: boolean) => { if (when && !tips.includes(t)) tips.push(t); };
  const lost = bad.has('stillFound') || bad.has('cutFound'), saber = r.mode === 'saber';
  add('light', g.luma < 70 || (g.cameraFps > 0 && g.cameraFps < 24));
  add('closer', g.u > 0 && g.u < 0.13);
  add('farther', g.u > 0.36);
  add('clearRoom', bad.has('hidden'));
  add('swapped', saber && r.still.some((s) => s.flipped > 0.3));
  add('light', lost);
  add('wider', lost && saber);
  add('colour', saber && (lost || bad.has('hidden')));
  add('flat', bad.has('stillAngle'));
  add('bigger', bad.has('cutDir'));
  add('recalibrate', saber);
  return tips.slice(0, 3);
}
