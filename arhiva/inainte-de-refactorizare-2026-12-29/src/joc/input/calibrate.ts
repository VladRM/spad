/**
 * Learning the colours of the sword, the same steps as src/proba/main.ts: hide it, hold it inside the outline, look at the result;
 * or play with the bare arm. The flow has no DOM and no clock: push(m) every tracked frame, tick(now) every picture, read `state`.
 * drawCalibration paints one picture of it.
 */
import type { Band, CalHint, CalResult, CalState, Hand, Outline, TrackMsg, ZoneReport } from '../../track/types.ts';
import { Stage, type Overlay, type ZoneLabel } from '../../proba/draw.ts';
import { calOutline, shoulders, SteadyAnchor, TOO_CLOSE } from '../../proba/geom.ts';
import { getLang, t, type Key } from '../../proba/i18n.ts';
import type { Source } from '../../proba/port.ts';
import { loadPlayer, savePlayer, type Player } from '../../proba/store.ts';

export type CalStep =
  | 'hide'     // sword behind the back: countdown, then a look at the room
  | 'outline'  // sword inside the outline
  | 'result'   // colours learned; goes on alone when they are good
  | 'done';    // the player can play
export interface CalibrationState {
  step: CalStep;
  /** What to tell the player now. 'nobody' and 'close' come before everything else; 'wait' = countdown or nothing seen yet. */
  hint: CalHint | 'close' | 'wait';
  /** Of the current step, 0..1. */
  progress: number;
  /** Seconds left before we look at the room (5..1), 0 = no countdown. */
  count: number;
  outline: Outline | null;
  /** What is found in the two circles of the outline, for the notes beside them. */
  zones: NonNullable<CalState['zones']> | null;
  /** In 'result': what was learned; `bad`: a colour is also found elsewhere, ask to change it or go on anyway. */
  result: CalResult | null; bad: boolean;
  /** It takes long: show the advice about length and light. */
  slow: boolean;
  /** So few pictures a second that quick swings get lost: the camera wants more light. */
  dim: boolean;
}
export interface CalibrationOptions {
  player?: Player;
  /** Ask again although colours are stored. */
  force?: boolean;
  hideMs?: number;
  /** Good result: go on by itself after this long, because the child is far from the keyboard. Infinity = wait for accept(). */
  acceptMs?: number;
  onStep?: (step: CalStep) => void;
}
type CalSource = Pick<Source, 'setMode' | 'calibrate'> & Partial<Pick<Source, 'snap' | 'pick'>>;
/** Nobody seen for this long / the outline takes longer than this. */
const GONE = 700, SLOW = 20000;
/** Both circles show a band most of the time, yet the outline is not done after this long: we click on the two bands ourselves / the next try. */
const CLICK = 5000, CLICK_AGAIN = 3000;
/** Pictures a second below which the camera needs light. */
const DIM = 20;

export const isReady = (p: Player) => p.mode === 'forearm' || !!p.profile;

export class Calibration {
  readonly player: Player;
  onStep: (step: CalStep) => void;
  private step: CalStep = 'hide';
  private readonly hideMs: number; private readonly acceptMs: number;
  private anchor = new SteadyAnchor();
  private outline: Outline | null = null;
  private result: CalResult | null = null;
  private seen: TrackMsg['cal'] = null;
  private running = false;
  private now = 0; private from = NaN; private body = NaN; private aspect = 4 / 3;
  private close = false;
  /** How often both circles were good lately, 0..1; when we last asked for a picture to click on; the click that counts. */
  private both = 0; private asked = NaN; private click = 0;
  /** Usual time between two pictures of the camera, ms; 0 = not known yet. */
  private frame = 0; private capture = NaN;
  /** Given up with cancel(); no frame or tick changes it any more. */
  cancelled = false;

  /** With stored colours (or in the no-sword mode) it is 'done' at once and the source is already set. */
  constructor(private readonly source: CalSource, o: CalibrationOptions = {}) {
    this.player = o.player ?? loadPlayer();
    this.hideMs = o.hideMs ?? 5000; this.acceptMs = o.acceptMs ?? 2600;
    this.onStep = o.onStep ?? (() => {});
    if (isReady(this.player) && !o.force) { this.step = 'done'; this.apply(); } else this.again();
  }

  get done() { return this.step === 'done'; }
  get state(): CalibrationState {
    const { step, now, seen, result } = this, since = now - this.from, active = step === 'hide' || step === 'outline';
    const nobody = !(now - this.body < GONE), bad = !!result && (result.hilt.conflict || result.tip.conflict);
    return {
      step, outline: step === 'outline' ? this.outline : null, zones: (step === 'outline' && seen?.zones) || null, result: step === 'result' ? result : null, bad,
      hint: !active ? 'done' : nobody ? 'nobody' : this.close ? 'close' : seen?.hint ?? (step === 'hide' && this.running ? 'hide' : 'wait'),
      progress: step === 'done' ? 1 : step === 'result' ? (bad ? 0 : Math.min(1, since / this.patience) || 0) : seen?.progress ?? 0,
      count: step === 'hide' && !this.running ? Math.max(1, Math.ceil((this.hideMs - (since || 0)) / 1000)) : 0,
      slow: step === 'outline' && since > SLOW, dim: this.frame > 1000 / DIM,
    };
  }

  // ───────────────────────── driven from outside
  tick(now: number) {
    if (this.cancelled) return;
    this.now = Math.max(this.now, now);
    if (Number.isNaN(this.from)) this.from = this.now;
    if (this.step === 'result' && !this.state.bad && this.now - this.from >= this.patience) this.accept();
  }
  /** The advice about light needs time to be read. */
  private get patience() { return this.frame > 1000 / DIM ? this.acceptMs * 2 : this.acceptMs; }

  /** Every tracked frame, also those never drawn. Does not touch m.frame. */
  push(m: TrackMsg, now: number) {
    if (this.step === 'done' || this.cancelled) return;
    this.tick(now);
    const body = shoulders(m.lm, m.aspect), moved = this.anchor.push(body, m.capture);
    this.aspect = m.aspect;
    const gap = (m.capture - this.capture) / (m.skipped + 1); this.capture = m.capture;
    if (gap > 0 && gap < 500) this.frame += (gap - this.frame) * (this.frame ? 0.04 : 1);
    if (body) { this.body = this.now; this.close = body.u > (this.close ? TOO_CLOSE * 0.92 : TOO_CLOSE); }
    if (this.step === 'hide') {
      if (!this.running) {
        // The countdown waits until someone is there, at the right distance.
        if (!body || this.close) this.from = Math.max(this.from, this.now - this.hideMs * 0.6);
        else if (this.now - this.from >= this.hideMs) { this.running = true; this.source.calibrate('background'); }
      } else if (m.cal?.phase === 'background') {
        this.seen = m.cal;
        if (m.cal.hint === 'done') this.go('outline');
      }
    } else if (this.step === 'outline') {
      if (this.anchor.at && (moved || !this.running)) this.place();
      if (m.cal?.phase !== 'outline') return;
      this.seen = m.cal;
      if (m.cal.result) this.learned(m.cal.result); else this.help(m);
    }
  }
  private learned(r: CalResult) {
    this.result = r;
    this.source.calibrate(null);
    this.source.setMode('saber', r.profile, this.player.hand); // the light comes on at once
    this.go('result');
  }
  /** In poor light the two bands are seen but not taken for a pair. The outline says where they are, so we click on them, as a grown-up can in the sword trial. */
  private help(m: TrackMsg) {
    const s = this.source, z = m.cal!.zones, h = z?.hilt.reason === 'ok' && z.hilt.at, p = z?.tip.reason === 'ok' && z.tip.at;
    this.both += ((h && p ? 1 : 0) - this.both) * 0.05;
    if (!s.snap || !s.pick || this.both < 0.6 || this.now - this.from < CLICK) return;
    if (m.snap && h && p) {
      const no = ++this.click;
      s.pick(h, p).then((r) => { if (no === this.click && this.step === 'outline' && !this.cancelled && r.result) this.learned(r.result); }, () => {});
    } else if (!(this.now - this.asked < CLICK_AGAIN)) { this.asked = this.now; s.snap(); }
  }

  // ───────────────────────── what the player can choose
  /** From the beginning. */
  again() {
    this.player.mode = 'saber';
    this.source.calibrate(null);
    this.source.setMode('saber', null, this.player.hand);
    this.result = null; this.outline = null;
    this.go('hide');
  }
  setHand(hand: Hand) {
    if (hand === this.player.hand) return;
    this.player.hand = hand;
    if (this.step === 'done') { if (this.player.profile) this.player.profile = { ...this.player.profile, hand }; savePlayer(this.player); this.apply(); } else this.again();
  }
  /** Longer or shorter outline, for another sword; shoulder widths. */
  resize(by: number) {
    this.player.outline = Math.min(3, Math.max(0.9, Math.round((this.player.outline + by) * 10) / 10));
    if (this.step === 'outline' && this.anchor.at) this.place();
  }
  /** Keep what was learned, good or not. */
  accept() {
    if (this.step !== 'result' || !this.result) return;
    this.player.profile = { ...this.result.profile, hand: this.player.hand };
    this.finish('saber');
  }
  /** Play without a sword: the forearm is the blade. */
  forearm() { this.finish('forearm'); }
  /** Leave it as it was; the source goes back to the stored player. */
  cancel() { this.cancelled = true; Object.assign(this.player, loadPlayer()); this.source.calibrate(null); this.apply(); }

  // ───────────────────────── inside
  private finish(mode: Player['mode']) { this.source.calibrate(null); this.player.mode = mode; savePlayer(this.player); this.apply(); this.go('done'); }
  private apply() { const p = this.player; this.source.setMode(p.mode, p.mode === 'saber' ? p.profile : null, p.hand); }
  private go(step: CalStep) { this.step = step; this.from = this.now || NaN; this.running = false; this.seen = null; this.both = 0; this.asked = NaN; this.click++; this.onStep(step); }
  private place() {
    this.outline = calOutline(this.anchor.at!, this.player.hand, this.player.outline, this.aspect);
    this.running = true;
    this.source.calibrate('outline', this.outline);
  }
}

/** Title and one line of advice for the state, in the current language. */
export function calWords(s: CalibrationState): { title: string; sub: string } {
  if (s.dim && s.step === 'result' && !s.bad) return { title: t('res.ok'), sub: getLang() === 'ro' ? 'E cam întuneric pentru cameră. Mai aprinde o lumină!' : 'It is a bit dark for the camera. Turn on another light!' };
  if (s.step === 'result' || s.step === 'done') return { title: t(s.bad ? 'res.bad' : 'res.ok'), sub: s.bad ? t(s.result?.hilt.onBody || s.result?.tip.onBody ? 'res.body' : 'res.room') : t('hint.done') };
  const wait: Key = s.step === 'hide' ? 'cal.hideSub' : 'cal.outlineSub';
  const sub: Key = s.hint === 'wait' ? wait : s.hint === 'close' ? 'warn.closeSub' : s.step === 'outline' && s.hint === 'hide' ? wait : `hint.${s.hint}`;
  return { title: t(s.step === 'hide' ? 'cal.hide' : 'cal.outline'), sub: t(sub) };
}

// ───────────────────────── picture
/** The painter of the sword trial, working on a canvas of its own that is copied to ours. */
const painters = new WeakMap<HTMLCanvasElement | OffscreenCanvas, { stage: Stage; box: HTMLElement; size: { w: number; h: number } }>();
function painter(canvas: HTMLCanvasElement | OffscreenCanvas) {
  let p = painters.get(canvas);
  if (!p) {
    const box = document.createElement('div'), size = { w: 0, h: 0 };
    // Never in the page, so it has no size of its own: it gets that of our canvas.
    const px = (v: number) => v / Math.min(devicePixelRatio || 1, 1.5);
    Object.defineProperties(box, { clientWidth: { get: () => px(size.w) }, clientHeight: { get: () => px(size.h) } });
    painters.set(canvas, p = { stage: new Stage(box), box, size });
  }
  if (p.size.w !== canvas.width || p.size.h !== canvas.height) { p.size.w = canvas.width; p.size.h = canvas.height; p.stage['fit'](); }
  return p.stage;
}
const css = ({ y, u, v }: { y: number; u: number; v: number }) => {
  const k = (x: number) => Math.round(Math.min(255, Math.max(0, x)));
  return `rgb(${k(y + 1.402 * v)},${k(y - 0.344 * u - 0.714 * v)},${k(y + 1.772 * u)})`;
};
/** The learned colour of a band, for the page. */
export const bandColour = (r: CalResult, b: Band) => css(r.profile[b]);
/** Why a circle does not count yet, two or three words. */
const ZONE: Record<string, [string, string]> = {
  ok: ['se vede bine', 'looks good'], empty: ['nimic colorat', 'nothing coloured'], pale: ['prea palid', 'too pale'], dark: ['prea întunecat', 'too dark'], grey: ['fără culoare', 'no colour'],
  skin: ['seamănă cu pielea', 'looks like skin'], small: ['prea mică', 'too small'], background: ['era acolo și înainte', 'was there before'], alike: ['la fel ca cealaltă', 'same as the other'],
};
const label = (b: Band, z: ZoneReport | undefined): ZoneLabel => ({
  name: t(b === 'hilt' ? 'cal.ringHilt' : 'cal.ringTip'), found: z?.color ? css(z.color) : null, note: (z && ZONE[z.reason]?.[getLang() === 'ro' ? 0 : 1]) ?? '', ok: z?.reason === 'ok',
});

/** Mirrored camera picture with the outline and the light sword, fitted into the whole canvas. False: no picture was drawn. */
export function drawCalibration(ctx: CanvasRenderingContext2D, m: TrackMsg | null, s: CalibrationState): boolean {
  if (!m) return false;
  const stage = painter(ctx.canvas), r = s.result;
  const o: Overlay = s.step === 'hide' ? { dim: 0.2 }
    : s.step === 'outline' ? { dim: 0.12, outline: s.outline ? { o: s.outline, kind: 'cal', zones: { hilt: label('hilt', s.zones?.hilt), tip: label('tip', s.zones?.tip) }, good: s.hint === 'hold' } : undefined }
      : { dim: 0.3, sword: true, marks: r ? (['hilt', 'tip'] as const).flatMap((b) => (r[b].conflict && r[b].at ? [{ at: r[b].at, color: css(r.profile[b]) }] : [])) : [] };
  // A frame is only lent to us; if it was taken back, the next one is a few ms away.
  try { stage.draw(m, o); } catch (e) { if ((e as DOMException).name !== 'InvalidStateError') throw e; return false; }
  const c = stage.canvas, W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(c, Math.round((W - c.width) / 2), Math.round((H - c.height) / 2));
  return true;
}
