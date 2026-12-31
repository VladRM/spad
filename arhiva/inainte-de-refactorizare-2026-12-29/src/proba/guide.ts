/**
 * The guided test as a pure state machine: no DOM, no clock of its own. tick(now) moves it on, push(sample) feeds it.
 * It only logs; metrics.ts judges. Samples are matched to steps by capture time, so late frames land where they belong.
 */
import type { Cut, CutDir, Hand, Outline, SaberSource, TrackMode, TrackMsg, Vec } from '../track/types.ts';
import { SteadyAnchor, TOO_CLOSE, shoulders, stillOutline, type Anchor, type StillPose } from './geom.ts';

export interface Sample {
  t: number; source: SaberSource; confidence: number; angle: number; hilt: Vec; tip: Vec; flat: number;
  /** Shoulder width, image heights; 0 = unknown. */
  u: number;
  body: Anchor | null; aspect: number; cut: Cut | null;
  skipped: number; luma: number; pose: number; read: number; saber: number; captureKnown: boolean;
  /** Capture -> drawn, ms; null = never drawn because a newer frame was ready. */
  lat: number | null;
  /** Why there is no sure sword, in the tracker's words; '' = there is one, null = it did not say. */
  why?: string | null;
  /** Step id + phase when it arrived, for the saved trace only. */
  phase: string;
}
export function sampleOf(m: TrackMsg): Sample {
  const s = m.saber, body = shoulders(m.lm, m.aspect);
  return {
    t: m.capture, source: s.source, confidence: s.confidence, angle: s.angle, hilt: s.hilt, tip: s.tip, flat: s.flat,
    u: s.u || body?.u || 0, body, aspect: m.aspect, cut: m.cut, skipped: m.skipped, luma: m.luma,
    pose: m.inferMs, read: m.readMs, saber: m.saberMs, captureKnown: m.captureKnown, lat: null, why: m.debug?.why ?? null, phase: '',
  };
}

export type Step =
  | { id: string; kind: 'still'; pose: StillPose }
  | { id: string; kind: 'cut'; dir: CutDir; speed: 'slow' | 'fast' }
  | { id: string; kind: 'hidden' };
export type Phase = 'intro' | 'ready' | 'settle' | 'measure' | 'go' | 'paused' | 'finish' | 'done';
export type Trouble = 'missing' | 'close' | 'stalled';

export const TIMING = {
  intro: 5000, stillReady: 2000, settle: 1500, still: 3000, cutReady: 1800, slow: 1800, fast: 1500,
  hideReady: 4000, grace: 1000, hidden: 30000,
  /** Room for frames still on their way at the end. */
  finish: 600,
  /** Trouble must last this long to pause; all clear this long to go on. */
  badAfter: 600, goodAfter: 1200, stallAfter: 1500,
};
export type Timing = typeof TIMING;
/** Everything but the reaction times shortened, for screenshots. */
export const hurried = (k: number): Timing => ({
  ...TIMING, intro: 5000 * k, stillReady: 2000 * k, settle: 1500 * k, still: 3000 * k, cutReady: 1800 * k, hideReady: 4000 * k, hidden: 30000 * k,
});

export interface StepRecord {
  step: Step; attempt: number;
  /** Judged interval (after settling / from "NOW" / after the grace second), capture time. */
  from: number; to: number;
  target: Outline | null;
  aborted: boolean;
}
export interface TestLog { mode: TrackMode; hand: Hand; samples: Sample[]; records: StepRecord[] }

export function steps(mode: TrackMode, hand: Hand): Step[] {
  const flip = (d: CutDir) => (hand === 'right' ? d
    : d.includes('left') ? d.replace('left', 'right') : d.replace('right', 'left')) as CutDir;
  const still = (pose: StillPose): Step => ({ id: `still-${pose}`, kind: 'still', pose });
  const cut = (speed: 'slow' | 'fast') => (d: CutDir, i: number): Step => ({ id: `cut-${speed}-${i + 1}`, kind: 'cut', dir: flip(d), speed });
  const all = [
    still('vertical'), still('horizontal'), still('diagonal'),
    ...(['down', 'right', 'left', 'down-left'] as CutDir[]).map(cut('slow')),
    ...(['left', 'down', 'right', 'down-left', 'up', 'down-right'] as CutDir[]).map(cut('fast')),
  ];
  if (mode === 'saber') all.push({ id: 'hidden', kind: 'hidden' });
  return all;
}

export interface GuideOptions { mode: TrackMode; hand: Hand; /** drawn sword length, shoulder widths */ length: number; timing?: Timing }

export class Guide {
  readonly list: Step[];
  readonly log: TestLog;
  index = 0;
  phase: Phase = 'intro';
  trouble: Trouble | null = null;
  target: Outline | CutDir | null = null;
  attempt = 1;
  readonly T: Timing;
  private began = NaN;
  private until = NaN;
  private lastTick = NaN;
  private last: Sample | null = null;
  private bad: { why: Trouble; since: number } | null = null;
  private okSince = NaN;
  private anchor = new SteadyAnchor();
  private aspect = 4 / 3;
  private rec: StepRecord | null = null;

  constructor(private readonly o: GuideOptions) {
    this.T = o.timing ?? TIMING;
    this.list = steps(o.mode, o.hand);
    this.log = { mode: o.mode, hand: o.hand, samples: [], records: [] };
  }
  get step(): Step | null { return this.phase === 'done' || this.phase === 'finish' ? null : this.list[this.index] ?? null; }
  /** ms left in this phase. */
  left(now: number) { return Number.isNaN(this.until) ? 0 : Math.max(0, this.until - now); }
  /** Whole-test progress 0..1. */
  get progress() { return this.phase === 'done' ? 1 : this.index / this.list.length; }

  push(s: Sample) {
    if (this.phase === 'done') return;
    this.last = s; this.aspect = s.aspect;
    const why: Trouble | null = !s.body ? 'missing' : s.body.u > (this.trouble === 'close' ? TOO_CLOSE * 0.92 : TOO_CLOSE) ? 'close' : null;
    if (why) { if (this.bad?.why !== why) this.bad = { why, since: s.t }; this.okSince = NaN; }
    else { this.bad = null; if (Number.isNaN(this.okSince)) this.okSince = s.t; }
    this.anchor.push(s.body, s.t);
    s.phase = `${this.step?.id ?? 'end'}/${this.phase}`;
    this.log.samples.push(s);
  }

  tick(now: number) {
    if (this.phase === 'done') return;
    if (Number.isNaN(this.began)) { this.began = now; this.until = now + this.T.intro; }
    const gap = now - this.lastTick; this.lastTick = now;
    const silent = now - (this.last?.t ?? this.began) > this.T.stallAfter;
    const why: Trouble | null = silent || gap > this.T.stallAfter ? 'stalled'
      : this.bad && this.last!.t - this.bad.since >= this.T.badAfter ? this.bad.why : null;

    if (this.phase === 'finish') { if (now >= this.until) { this.phase = 'done'; this.until = NaN; } return; }
    if (why) {
      this.trouble = why;
      if (this.phase === 'intro') { this.until = now + Math.min(this.T.intro, 3000); return; }
      if (this.phase !== 'paused') {
        this.phase = 'paused'; this.until = NaN; this.target = null;
        if (this.rec) { this.rec.aborted = true; this.rec = null; }
      }
      return;
    }
    if (this.phase === 'paused') {
      if (!this.bad && this.last && this.last.t - this.okSince >= this.T.goodAfter) { this.attempt++; this.enter(now); }
      return;
    }
    if (!this.bad) this.trouble = null;
    const st = this.list[this.index];
    if (this.phase === 'ready' && st.kind === 'still') this.aim(st.pose);
    if (now < this.until) return;
    // Phases follow the schedule, not the moment the tick happened to come.
    const at = this.until, T = this.T;
    if (this.phase === 'intro') { if (this.anchor.at) this.enter(now); else this.trouble = 'missing'; return; }
    if (this.phase === 'ready') {
      if (st.kind === 'still') { this.go('settle', at + T.settle); this.open(st, at + T.settle, at + T.settle + T.still); }
      else if (st.kind === 'cut') { const d = T[st.speed]; this.go('go', at + d); this.open(st, at, at + d); }
      else { this.go('measure', at + T.grace + T.hidden); this.open(st, at + T.grace, at + T.grace + T.hidden); }
    } else if (this.phase === 'settle') this.go('measure', at + T.still);
    else {
      this.rec = null; this.index++; this.attempt = 1; this.target = null;
      if (this.index < this.list.length) this.enter(at);
      else this.go('finish', at + T.finish);
    }
  }

  private enter(at: number) {
    const st = this.list[this.index];
    this.trouble = null;
    this.go('ready', at + (st.kind === 'still' ? this.T.stillReady : st.kind === 'cut' ? this.T.cutReady : this.T.hideReady));
    this.target = st.kind === 'cut' ? st.dir : null;
    if (st.kind === 'still') this.aim(st.pose);
  }
  private aim(pose: StillPose) {
    if (this.anchor.at) this.target = stillOutline(pose, this.anchor.at, this.o.hand, this.o.length, this.aspect);
  }
  private go(p: Phase, until: number) { this.phase = p; this.until = until; }
  private open(step: Step, from: number, to: number) {
    this.rec = { step, attempt: this.attempt, from, to, target: typeof this.target === 'string' ? null : this.target, aborted: false };
    this.log.records.push(this.rec);
  }
}
