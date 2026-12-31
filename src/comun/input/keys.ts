/**
 * The whole hero on a keyboard, a mouse or two thumbs (docs/LUPTA.md). Every change of a key is a sample of its own, so nothing
 * gets lost between two pictures; poll() adds one for now. Keys are taken by place (event.code), so any layout works.
 *   A D arrows: press = dash, hold = run   W up space: jump   S down: duck   K, right button: shield
 *   J, click, quick stroke: slash          E L: sword up while held, letting go strikes
 *   Touch, left half: swipe and hold = the same as the arrows. Right half: tap or swipe = slash, hold = shield, two fingers = sword up.
 */
import { MouseInput } from './mouse.ts';
import { absNow } from '../../track/types.ts';
import type { SwordSample } from '../../joc/types.ts';
import type { ActInput, Intent } from './types.ts';

type Held = 'left' | 'right' | 'duck' | 'shield' | 'raise';
const HELD: Record<string, Held> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyS: 'duck', ArrowDown: 'duck', KeyK: 'shield', KeyE: 'raise', KeyL: 'raise' };
const JUMP = new Set(['KeyW', 'ArrowUp', 'Space']);
/** Directions of slashes that have none of their own: across, back, down. */
const TURNS = [-150, -30, -90];
/** px a press must travel to have a direction; ms it may take. */
const DRAG = 22, WAIT = 90;
/** Touch: px of a swipe, ms of a hold. */
const SWIPE = 26, HOLD = 190;
/** ms the sword of the picture keeps following a resting mouse. */
const IDLE = 5000;
const DEG = 180 / Math.PI;

interface Finger { x: number; y: number; t: number; left: boolean; act: '' | 'slash' | Held | 'jump' }
export interface KeysOptions { /** where to listen; the window by default */ target?: EventTarget; clock?: () => number; size?: () => { w: number; h: number } }

export class KeysInput implements ActInput {
  readonly kind = 'keys';
  private readonly o: KeysOptions;
  private readonly clock: () => number;
  private readonly size: () => { w: number; h: number };
  private readonly mouse: MouseInput;
  private out: Intent[] = [];
  /** What holds each move down: key codes, 'mouse', fingers. */
  private held: Record<Held, Set<string>> = { left: new Set(), right: new Set(), duck: new Set(), shield: new Set(), raise: new Set() };
  private dir: -1 | 0 | 1 = 0;
  private t = 0; private polled = NaN; private lean = 0; private turn = 0;
  private press: { t: number; x: number; y: number } | null = null; private struck = -1e9;
  private moved = -1e9; private sword: SwordSample | null = null;
  private fingers = new Map<number, Finger>();
  private undo: (() => void)[] = [];

  constructor(o: KeysOptions = {}) {
    this.o = o; this.clock = o.clock ?? absNow;
    this.size = o.size ?? (() => ({ w: innerWidth, h: innerHeight }));
    // The sword follows the pointer lightly: the whole window is a little more than its reach.
    this.mouse = new MouseInput({ clientToPlane: (x, y) => { const { w, h } = this.size(); return { x: (x / w - 0.5) * 3.4, y: (0.5 - y / h) * 2.6 + 0.35 }; } });
  }

  async start() {
    this.stop();
    const el = this.o.target ?? window;
    const on = (to: EventTarget, name: string, f: (e: never) => void) => { to.addEventListener(name, f as EventListener, { passive: false }); this.undo.push(() => to.removeEventListener(name, f as EventListener)); };
    on(el, 'keydown', (e: KeyboardEvent) => this.key(e, true)); on(el, 'keyup', (e: KeyboardEvent) => this.key(e, false));
    on(el, 'mousedown', (e: MouseEvent) => this.button(e)); on(el, 'mouseup', (e: MouseEvent) => this.unbutton(e));
    on(el, 'pointermove', (e: PointerEvent) => this.point(e)); on(el, 'pointerdown', (e: PointerEvent) => this.touch(e));
    on(el, 'pointerup', (e: PointerEvent) => this.lift(e)); on(el, 'pointercancel', (e: PointerEvent) => this.lift(e, true));
    on(el, 'contextmenu', (e: Event) => { if (!ui(e)) e.preventDefault(); });
    on(el, 'blur', (e: Event) => { if (e.target === el) this.free(); });
    if (typeof document !== 'undefined') {
      on(document, 'visibilitychange', () => { if (document.hidden) this.free(); });
      const style = document.documentElement.style, was = style.touchAction;
      style.touchAction = 'none'; this.undo.push(() => { style.touchAction = was; });
      // The button that started the fight must not take the space bar.
      if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
    }
  }
  stop() { for (const f of this.undo) f(); this.undo = []; this.free(); this.out = []; this.mouse.stop(); this.sword = null; this.polled = NaN; this.lean = 0; this.moved = this.struck = -1e9; }

  /** Lets go of everything, without striking. */
  free() {
    let any = false;
    for (const k in this.held) { const s = this.held[k as Held]; any ||= s.size > 0; s.clear(); }
    this.press = null; this.fingers.clear(); this.dir = 0;
    if (any) this.add(this.clock());
  }

  poll(now: number, _view?: unknown): Intent[] {
    if (this.press && now - this.press.t >= WAIT) this.click(now);
    for (const [id, f] of this.fingers) if (!f.left && !f.act && now - f.t > HOLD) { f.act = 'shield'; this.hold('shield', `f${id}`, true, now); }
    for (const s of this.mouse.poll(now)) {
      this.sword = s;
      // A stroke that is the rest of a click, or made behind the shield, is no second slash.
      if (s.cut && s.cut.onset > this.struck + 150 && !this.held.shield.size) this.slash(now, s.cut.degrees, (s.cut.peak - 6) / 30, now - s.cut.onset);
    }
    const dt = Math.min(100, now - this.polled || 0);
    this.polled = now;
    this.lean += (this.dir * 0.8 - this.lean) * (1 - Math.exp(-dt / 90));
    this.add(now);
    const out = this.out; this.out = [];
    return out;
  }

  // ───────────────────────── samples
  private add(t: number, edge?: Partial<Pick<Intent, 'dash' | 'jump' | 'slash'>>) {
    this.t = t > this.t ? t : this.t + 0.01;
    const h = this.held;
    this.out.push({
      t: this.t, lean: this.lean, move: this.dir, duck: h.duck.size > 0, shield: h.shield.size > 0, raise: h.raise.size > 0,
      dash: null, jump: null, slash: null, sword: t - this.moved < IDLE ? this.sword : null, trouble: null, ...edge,
    });
    if (this.out.length > 200) this.out.shift();
  }
  private slash(t: number, degrees = TURNS[this.turn++ % 3], power = 0.6, ago = 0) { this.add(t, { slash: { degrees, power: Math.min(1, Math.max(0.2, power)), ago } }); }
  private hold(what: Held, by: string, on: boolean, t: number) {
    const s = this.held[what], had = s.size > 0;
    if (on === s.has(by)) return;
    if (on) s.add(by); else s.delete(by);
    const has = s.size > 0;
    if (what === 'left' || what === 'right') {
      // The last pressed one leads; letting it go gives way to the other, without a dash.
      const me = what === 'left' ? -1 : 1, other = this.held[what === 'left' ? 'right' : 'left'].size > 0;
      if (on) { this.dir = me; this.add(t, { dash: { dir: me, ago: 0 } }); }
      else if (!has) { this.dir = other ? (-me as 1 | -1) : 0; this.add(t); }
    } else if (had !== has) {
      if (what === 'raise' && !has) this.slash(t, -90, 1); else this.add(t);
    }
  }

  // ───────────────────────── keyboard
  private key(e: KeyboardEvent, down: boolean) {
    // With the command key held, the system swallows key-ups.
    if (e.code === 'MetaLeft' || e.code === 'MetaRight') { this.free(); return; }
    const what = HELD[e.code], jump = JUMP.has(e.code);
    if (!what && !jump && e.code !== 'KeyJ') return;
    if (down && (e.ctrlKey || e.metaKey || e.altKey)) return;
    const el = e.target as Element | null;
    if (el?.closest?.('input,textarea,select,[contenteditable]') || (e.code === 'Space' && el?.closest?.('button,a'))) return;
    e.preventDefault();
    const t = this.when(e);
    if (what) { if (!e.repeat) this.hold(what, e.code, down, t); return; }
    if (!down || e.repeat) return;
    if (jump) this.add(t, { jump: { ago: 0 } }); else this.slash(t);
  }
  private when(e: Event) { const now = this.clock(), t = performance.timeOrigin + e.timeStamp; return t <= now && t > now - 250 ? t : now; }

  // ───────────────────────── mouse
  private button(e: MouseEvent) {
    if (ui(e)) return;
    const t = this.when(e);
    if (e.button === 2 || (e.button === 0 && e.ctrlKey)) this.hold('shield', 'mouse', true, t);
    else if (e.button === 0) this.press = { t, x: e.clientX, y: e.clientY };
  }
  private unbutton(e: MouseEvent) {
    const t = this.when(e);
    if (e.button === 0 && this.press) this.click(t);
    if (e.button === 2 || !e.buttons) this.hold('shield', 'mouse', false, t);
  }
  /** The press becomes a slash; it counts from the moment of the press. */
  private click(t: number, degrees?: number) { const p = this.press!; this.press = null; this.struck = t; this.slash(t, degrees, 0.6, Math.max(0, t - p.t)); }
  private point(e: PointerEvent) {
    if (e.pointerType === 'touch') { this.drag(e); return; }
    if (!e.isPrimary) return;
    const all = e.getCoalescedEvents?.() ?? [], t = this.when(e), p = this.press;
    this.moved = t;
    for (const q of all.length ? all : [e]) this.mouse.feed(this.when(q), q.clientX, q.clientY);
    if (!(e.buttons & 3)) this.hold('shield', 'mouse', false, t); // let go outside of the window
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > DRAG) this.click(t, Math.atan2(p.y - e.clientY, e.clientX - p.x) * DEG);
  }

  // ───────────────────────── fingers
  private touch(e: PointerEvent) {
    if (e.pointerType !== 'touch' || ui(e)) return;
    e.preventDefault(); // no mouse events after it
    const t = this.when(e), f: Finger = { x: e.clientX, y: e.clientY, t, left: e.clientX < this.size().w * 0.45, act: '' };
    this.fingers.set(e.pointerId, f);
    if (f.left) return;
    for (const [id, g] of this.fingers) if (g !== f && !g.left && (!g.act || g.act === 'shield')) {
      this.hold('shield', `f${id}`, false, t); g.act = f.act = 'raise'; this.hold('raise', 'two', true, t); return;
    }
  }
  private drag(e: PointerEvent) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y, far = Math.hypot(dx, dy), t = this.when(e), by = `f${e.pointerId}`;
    if (!f.left) { if (!f.act && far > SWIPE) { f.act = 'slash'; this.slash(t, Math.atan2(-dy, dx) * DEG, 0.7, Math.min(200, t - f.t)); } return; }
    if (far <= SWIPE) return;
    const want = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'duck';
    // The middle comes along with the thumb, so turning back needs only a short way.
    const k = 1 - SWIPE / far; f.x += dx * k; f.y += dy * k;
    if (want === f.act) return;
    if (f.act && f.act !== 'jump' && f.act !== 'slash') this.hold(f.act, by, false, t);
    f.act = want;
    if (want === 'jump') this.add(t, { jump: { ago: 0 } }); else this.hold(want, by, true, t);
  }
  private lift(e: PointerEvent, lost = false) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    this.fingers.delete(e.pointerId);
    const t = this.when(e);
    if (f.act === 'raise') { if (lost) this.held.raise.clear(); this.hold('raise', 'two', false, t); for (const g of this.fingers.values()) if (g.act === 'raise') g.act = 'slash'; }
    else if (f.act === '') { if (!f.left && !lost) this.slash(t); }
    else if (f.act !== 'jump' && f.act !== 'slash') this.hold(f.act, `f${e.pointerId}`, false, t);
  }
}
/** On a button or anything marked data-ui. */
const ui = (e: Event) => !!(e.target as Element | null)?.closest?.('button,a,input,select,textarea,label,[data-ui]');
