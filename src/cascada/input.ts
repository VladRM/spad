/**
 * Lines from a keyboard, a mouse or a finger. Not KeysInput: there a plain click strikes at an angle by chance and a stroke is judged after 22 px, and here the angle IS the move, so it has to be the one the hand has drawn.
 *   A ←  = \    D →  = /    W ↑ space = |    S ↓ = —    mouse or finger: pull a line; a quick free stroke of the mouse counts, too
 * Everything becomes the same Intent as with the camera: slash.degrees.
 */
import { MouseInput } from '../comun/input/mouse.ts';
import type { ActInput, Intent } from '../comun/input/types.ts';
import type { SwordSample } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { LINE } from './tuning.ts';

const DRAW: Record<string, number> = { KeyA: 180 - LINE.keys, ArrowLeft: 180 - LINE.keys, KeyD: LINE.keys, ArrowRight: LINE.keys, KeyW: 90, ArrowUp: 90, Space: 90, KeyS: 0, ArrowDown: 0 };
/** px: a pulled line is known after so much, a short one when it is let go. After a pulled line free strokes rest a while: the hand only comes back. */
const SURE = 64, SHORT = 18, REST = 260, /** ms: the sword of the picture stays with a resting mouse; how long it shows the stroke of a key */ IDLE = 4000, SHOW = 260, DEG = 180 / Math.PI;
const ui = (e: Event) => !!(e.target as Element | null)?.closest?.('button,a,input,select,textarea,label,[data-ui]');

export class StrokeInput implements ActInput {
  readonly kind = 'keys';
  private readonly mouse = new MouseInput({ clientToPlane: (x, y) => ({ x: (x / innerWidth - 0.5) * 3.4, y: (0.5 - y / innerHeight) * 2.6 + 0.35 }) });
  private out: Intent[] = []; private undo: (() => void)[] = []; private t = 0; private moved = -1e9; private drawn = -1e9; private keyed = -1e9; private sword: SwordSample | null = null; private from: { id: number; x: number; y: number; t: number; done: boolean } | null = null;

  async start() {
    this.stop(); const on = <E extends Event>(to: EventTarget, name: string, f: (e: E) => void) => { to.addEventListener(name, f as EventListener, { passive: false }); this.undo.push(() => to.removeEventListener(name, f as EventListener)); };
    on<KeyboardEvent>(window, 'keydown', (e) => this.key(e)); on<PointerEvent>(window, 'pointerdown', (e) => this.down(e)); on<PointerEvent>(window, 'pointermove', (e) => this.move(e)); on<PointerEvent>(window, 'pointerup', (e) => this.up(e)); on(window, 'pointercancel', () => { this.from = null; }); on(window, 'blur', () => { this.from = null; });
    on(window, 'contextmenu', (e) => { if (!ui(e)) e.preventDefault(); }); const style = document.documentElement.style, was = style.touchAction; style.touchAction = 'none'; this.undo.push(() => { style.touchAction = was; }); if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); // the button that started it must not take the space bar
  }
  stop() { for (const f of this.undo) f(); this.undo = []; this.out = []; this.from = null; this.sword = null; this.mouse.stop(); this.moved = this.drawn = this.keyed = -1e9; }
  poll(now: number): Intent[] {
    for (const s of this.mouse.poll(now)) { this.sword = s; if (s.cut && !this.from && s.cut.onset > this.drawn + REST) this.add(now, s.cut.degrees, now - s.cut.onset, (s.cut.peak - 6) / 30); }
    this.add(now); const o = this.out; this.out = []; return o;
  }
  private when(e: Event) { const now = absNow(), t = performance.timeOrigin + e.timeStamp; return t <= now && t > now - 250 ? t : now; }
  private add(t: number, degrees?: number, ago = 0, power = 0.7) {
    this.t = t > this.t ? t : this.t + 0.01; this.out.push({ t: this.t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: degrees === undefined ? null : { degrees, power: Math.min(1, Math.max(0.2, power)), ago }, sword: t - this.moved < IDLE && t - this.keyed > SHOW ? this.sword : null, trouble: null }); if (this.out.length > 200) this.out.shift();
  }
  private key(e: KeyboardEvent) {
    const d = DRAW[e.code]; if (d === undefined || e.ctrlKey || e.metaKey || e.altKey) return; const el = e.target as Element | null; if (el?.closest?.('input,textarea,select,[contenteditable]') || (e.code === 'Space' && el?.closest?.('button,a'))) return;
    e.preventDefault(); if (e.repeat) return; const t = this.when(e); this.keyed = t; this.add(t, d);
  }
  private down(e: PointerEvent) { if (!e.isPrimary || e.button || ui(e)) return; const t = this.when(e); this.from = { id: e.pointerId, x: e.clientX, y: e.clientY, t, done: false }; this.moved = t; this.mouse.feed(t, e.clientX, e.clientY, e.pointerType !== 'mouse'); }
  private move(e: PointerEvent) {
    if (!e.isPrimary) return; const t = this.when(e), all = e.getCoalescedEvents?.() ?? []; this.moved = t; for (const q of all.length ? all : [e]) this.mouse.feed(this.when(q), q.clientX, q.clientY); const f = this.from; if (f && !f.done && Math.hypot(e.clientX - f.x, e.clientY - f.y) > SURE) this.line(e, t);
  }
  private up(e: PointerEvent) { const f = this.from; if (!f || e.pointerId !== f.id) return; if (!f.done && Math.hypot(e.clientX - f.x, e.clientY - f.y) > SHORT) this.line(e, this.when(e)); this.from = null; this.drawn = Math.max(this.drawn, this.when(e) - (f.done ? 0 : REST)); }
  private line(e: PointerEvent, t: number) { const f = this.from!; f.done = true; this.drawn = t; this.add(t, Math.atan2(f.y - e.clientY, e.clientX - f.x) * DEG, Math.min(200, t - f.t)); }
}
