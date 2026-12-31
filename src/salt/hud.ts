/** One small word with its picture while a move is new, what the camera read at the bottom, a pause button. */
import '../manechin/ui/hud.ts';
import { Brief, COME, dress, GO, GUIDE } from '../comun/fx/guides.ts';
import { button, h } from '../comun/ui/dom.ts';
import { tt } from '../comun/ui/text.ts';
import { Move } from '../garzi/ui/picto.ts';
import { icon } from '../ui/kit.ts';
import type { WalkEvent, WalkView, Word } from './walk.ts';
import { told, w } from './words.ts';

const PIC = { jump: 'jump', duck: 'duck', charge: 'duck', up: 'jump' } as const, KEY = { jump: 'W', duck: 'S', charge: 'S', up: 'S ↑' } as const;
export class WalkHud {
  keys = true; private readonly pic = new Move('jump', { size: 300 }); private readonly word = h('b', 'k-shout'); private readonly cap = h('kbd'); private readonly hint = h('div', 'mn-hint', h('div', 'mn-signs', this.pic.el), this.word, this.cap); private readonly read = h('p', 'st-read'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly el: HTMLElement; private readonly brief = new Brief<Word>(); private ask: Word | null = null; private since = 0; private shown = 0;
  constructor(root: HTMLElement, on: { onPause: () => void }) { const b = button('j-pausebtn', on.onPause, icon('pause')); for (const k of ['pointerdown', 'mousedown']) b.addEventListener(k, (e) => { e.preventDefault(); e.stopPropagation(); }); b.setAttribute('aria-label', w('pause')); this.read.setAttribute('role', 'status'); dress(this.hint); this.el = h('div', 'k j-hud gz-hud dr-hud mn-hud', b, this.hint, this.read, this.stop); this.el.hidden = true; root.append(this.el); }
  set hand(x: 'left' | 'right') { this.pic.hand = x; }
  show(on: boolean) { this.el.hidden = !on; this.reset(); }
  reset() { this.brief.clear(); this.ask = null; this.hint.classList.remove('on'); this.shown = 0; this.read.classList.remove('on'); }
  onEvent(e: WalkEvent, v: WalkView) { if (e.type === 'report') { this.read.textContent = `${v.log.length}: ${told(e.report)}`; this.shown = 6; } }
  update(v: WalkView, dt: number) {
    const why = v.state === 'paused' && v.why !== 'user' ? v.why : null; this.stop.classList.toggle('on', !!why); if (why) { this.stop.children[0].textContent = tt(`stop.${why}`); this.stop.children[1].textContent = tt(`stop.${why}Sub`); }
    this.shown -= dt; this.read.classList.toggle('on', this.shown > 0); const ask = this.brief.pass(v.state === 'play' ? v.hint : null, v.hintLeft); if (ask) { this.since += dt; this.pic.draw(this.since); } if (ask === this.ask) return; this.ask = ask; for (const a of this.hint.getAnimations()) a.cancel();
    if (!ask) { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000 }); return; } this.since = 0; this.pic.move = PIC[ask]; this.pic.draw(0); this.word.textContent = w(ask); this.cap.textContent = KEY[ask]; this.cap.hidden = !this.keys; this.hint.classList.add('on'); this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
  }
}
