/**
 * The sword on a mouse, a trackpad or a finger. The pointer leads the TIP: the blade always turns towards it as seen from the
 * chest, so every guard is simply "put the pointer over there", near or far. Quick strokes are cuts, recognised by the same
 * CutDetector as the real sword.
 */
import { CutDetector } from '../../track/cuts.ts';
import type { Hand, SaberState } from '../../track/types.ts';
import type { BattleView, Cut, SwordInput, SwordSample } from '../../joc/types.ts';

interface P { x: number; y: number }
export interface MouseOptions {
  /** Page pixels -> the plane of the duel, shoulder widths from the middle of the shoulders, y up. Asked again at every use, so it may change with the window. */
  clientToPlane: (x: number, y: number) => P;
  /** Where the pointer is listened to; the window by default. An element also gets touch-action: none. */
  target?: HTMLElement | Window;
  hand?: Hand;
}
const FRAME = 1000 / 60, RAD = Math.PI / 180;
/** Blade, shoulder widths: like the usual toy sword, so both inputs give alike samples. */
const LEN = 1.6;
/** The hand moves freely this far from the chest / never farther. */
const FREE = 0.5, LEASH = 1;
/** How quickly the blade turns to the pointer, 1/s. Closer to the chest than NEAR the direction means less and less. */
const TURN = 34, NEAR = 0.45;
/** A stroke is judged by what the wrist does, in pixels, not by the size of the window: so many pixels are one "shoulder width". */
const PX = 115;
/** Units per second. Slower than KNEE fades away quickly (that is only moving the pointer); faster than CAP is still a stroke. */
const KNEE = 6, CAP = 42;
/** ms: least distance between two points given to the detector; silence after which the pointer is known to rest. */
const STEP = 12, REST = 40;

const mod = (a: number) => ((a % 360) + 360) % 360;
const wrap = (a: number) => { const r = mod(a); return r > 180 ? r - 360 : r; };

export class MouseInput implements SwordInput {
  readonly kind = 'mouse';
  private readonly o: MouseOptions;
  private readonly chest: P;
  private readonly cuts = new CutDetector();
  /** Pointer path in pixels, not yet played. `jump`: a finger landed or the pointer came back: no stroke leads here. */
  private queue: { t: number; x: number; y: number; jump: boolean }[] = [];
  private at: { x: number; y: number } | null = null;
  private fed: { t: number; x: number; y: number } | null = null;
  private v: P = { x: 0, y: 0 };
  private cut: Cut | null = null;
  private t = NaN;
  private a: number; private w = 0;
  private left = false;
  /** The mouse has left the window. */
  outside = false;
  private undo: (() => void) | null = null;

  constructor(o: MouseOptions) {
    this.o = o;
    const m = o.hand === 'left' ? -1 : 1;
    this.chest = { x: 0.15 * m, y: -0.3 };
    this.a = m > 0 ? 65 : 115;
  }

  async start() {
    this.stop();
    const el = this.o.target ?? window, style = el instanceof HTMLElement ? el.style : document.documentElement.style, was = style.touchAction;
    const move = (e: Event) => {
      const p = e as PointerEvent;
      if (!p.isPrimary) return;
      // Everything the mouse did since the last picture, not only where it ended up.
      const all = p.getCoalescedEvents?.() ?? [];
      for (const q of all.length ? all : [p]) this.feed(performance.timeOrigin + q.timeStamp, q.clientX, q.clientY);
    };
    const down = (e: Event) => { const p = e as PointerEvent; if (p.isPrimary) this.feed(performance.timeOrigin + p.timeStamp, p.clientX, p.clientY, p.pointerType !== 'mouse'); };
    const out = (e: Event) => { const p = e as PointerEvent; if (!p.relatedTarget) { this.left = true; this.outside = p.pointerType === 'mouse'; } };
    const on = { pointermove: move, pointerdown: down, pointerout: out };
    style.touchAction = 'none';
    for (const [k, f] of Object.entries(on)) el.addEventListener(k, f, { passive: true });
    this.undo = () => { style.touchAction = was; for (const [k, f] of Object.entries(on)) el.removeEventListener(k, f); };
  }
  stop() {
    this.undo?.(); this.undo = null;
    this.queue = []; this.at = this.fed = null; this.cut = null; this.t = NaN; this.w = 0; this.left = this.outside = false;
    this.cuts.reset();
  }

  /** One pointer position: epoch ms, page pixels. The listeners call it; tests may too. */
  feed(t: number, x: number, y: number, jump = false) {
    this.queue.push({ t, x, y, jump: jump || this.left });
    this.left = this.outside = false;
    if (this.queue.length > 2000) this.queue.splice(0, 1000);
  }

  poll(now: number, _view?: BattleView | null): SwordSample[] {
    const out: SwordSample[] = [];
    if (Number.isNaN(this.t) || now - this.t > 500) this.t = now - FRAME;
    while (this.t + FRAME <= now + 0.01) {
      this.t += FRAME;
      this.follow(this.t);
      out.push(this.sample(this.t));
    }
    return out;
  }

  /** Plays the pointer up to time t and looks for strokes. */
  private follow(t: number) {
    const q = this.queue;
    let n = 0;
    for (; n < q.length && q[n].t <= t; n++) {
      const e = q[n];
      if (e.jump) { this.cuts.reset(); this.fed = null; }
      this.at = e;
      if (!this.fed || e.t - this.fed.t >= STEP) this.detect(e.t, e);
    }
    q.splice(0, n);
    // Between events the pointer rests; told to the detector only when it is sure, or a stroke would fall apart.
    if (this.at && this.fed && t - this.fed.t >= REST) this.detect(t, this.at);
  }

  private detect(t: number, p: { x: number; y: number }) {
    const f = this.fed;
    this.fed = { t, x: p.x, y: p.y };
    if (f) {
      const a = this.o.clientToPlane(f.x, f.y), b = this.o.clientToPlane(p.x, p.y), px = Math.hypot(p.x - f.x, p.y - f.y), d = Math.hypot(b.x - a.x, b.y - a.y);
      if (px > 0 && d > 0 && t > f.t) {
        // In a small window the strokes are smaller too.
        const units = Math.max(px / PX, d / 2.2), v = units / (t - f.t) * 1000;
        const k = units / d * (v > CAP ? CAP / v : v < KNEE ? (v / KNEE) ** 6 : 1);
        this.v = { x: this.v.x + (b.x - a.x) * k, y: this.v.y + (b.y - a.y) * k };
      }
    }
    const s: SaberState = { t, source: 'forearm', confidence: 1, hilt: { x: 0, y: 0 }, tip: this.v, angle: 0, omega: 0, tipV: { x: 0, y: 0 }, flat: 1, hand: null, u: 1 };
    this.cut = this.cuts.push(s) ?? this.cut;
  }

  private sample(t: number): SwordSample {
    const c = this.chest, p = this.at ? this.o.clientToPlane(this.at.x, this.at.y) : { x: c.x + LEN * Math.cos(this.a * RAD), y: c.y + LEN * Math.sin(this.a * RAD) };
    const dx = p.x - c.x, dy = p.y - c.y, far = Math.hypot(dx, dy), k = Math.min(1, far / NEAR), grip = k * k * (3 - 2 * k);
    // Critically damped turn, the short way round.
    const want = far > 1e-6 ? this.a + wrap(Math.atan2(dy, dx) / RAD - this.a) : this.a;
    for (let i = 0, h = FRAME / 4000; i < 4; i++) { this.w += (TURN * TURN * grip * (want - this.a) - 2 * TURN * this.w) * h; this.a += this.w * h; }
    const ux = Math.cos(this.a * RAD), uy = Math.sin(this.a * RAD);
    // The hand goes where the tip needs it, on its soft leash.
    let hx = p.x - ux * LEN - c.x, hy = p.y - uy * LEN - c.y;
    const m = Math.hypot(hx, hy);
    if (m > FREE) { const s = (FREE + (LEASH - FREE) * Math.tanh((m - FREE) / (LEASH - FREE))) / m; hx *= s; hy *= s; }
    const hilt = { x: c.x + hx, y: c.y + hy }, cut = this.cut;
    this.cut = null;
    return { t, angle: wrap(this.a), hilt, tip: { x: hilt.x + ux * LEN, y: hilt.y + uy * LEN }, ok: true, cut, trouble: null };
  }
}
