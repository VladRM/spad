/**
 * Everything written over the fight with the beetle. Only reads the view, the events and one place on the screen (his head). Sibling of src/manechin/ui/hud.ts, whose sheet it shares.
 *   Top left = hearts. Left edge = one small word with a picture, while a move is new. Beside his head = his bubble. Under the hearts = a short cheer. Bottom left = the name of a round, for a moment. The middle stays empty.
 */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../../manechin/manechin.css';
import '../carabus.css';
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import { getLang } from '../../comun/i18n.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { Move } from '../../garzi/ui/picto.ts';
import { art, icon } from '../../ui/kit.ts';
import { HEARTS } from '../tuning.ts';
import type { BeetleEvent, BeetleView, Round, Text } from '../types.ts';
import { GOALS, ROUNDS, WORDS, wt, wx, type Ask } from './text.ts';

const TITLE = 2.4, CHEER = { perfect: 0.8, reflect: 1.2, crash: 1.3, finale: 1.6, open: 2 } as const, INK = '#1c1526';
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); }, clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const o = (d: string, fill: string, w = 3) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
/** His head: two toothed horns, a scowl. */
export const beetle = () => art('mn-face', '0 0 64 64', o('M20 30C6 28 1 14 9 2C10 9 14 12 18 13L15 17C19 19 23 21 25 25Z', '#8d4fce', 2.6) + o('M44 30C58 28 63 14 55 2C54 9 50 12 46 13L49 17C45 19 41 21 39 25Z', '#8d4fce', 2.6) + o('M32 22C48 22 55 32 55 43C55 55 45 62 32 62C19 62 9 55 9 43C9 32 19 22 32 22Z', '#6b3fa0', 3.2) + o('M32 22C38 22 42 24 45 27L32 34L19 27C22 24 26 22 32 22Z', '#e0a63a', 2.4) + `<circle cx="22" cy="42" r="7.4" fill="#fff6e0" stroke="${INK}" stroke-width="2.6"/><circle cx="42" cy="42" r="7.4" fill="#fff6e0" stroke="${INK}" stroke-width="2.6"/><circle cx="24" cy="43" r="3" fill="${INK}"/><circle cx="40" cy="43" r="3" fill="${INK}"/><path d="M11 33L29 40M53 33L35 40" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M24 55Q32 50 40 55" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`);
/** The prize: his horns, in a ring of light. */
export const horns = () => art('mn-prize', '0 0 160 160', `<defs><radialGradient id="cb-g"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#ffc02c" stop-opacity=".75"/><stop offset="1" stop-color="#ff8a2c" stop-opacity="0"/></radialGradient></defs><circle cx="80" cy="80" r="80" fill="url(#cb-g)" opacity=".6"/>${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 80 80)" d="M77 14L80 ${i % 2 ? 6 : 0}L83 14Z" fill="#fff1c0"/>`).join('')}${[1, -1].map((s) => `<g transform="translate(80 0) scale(${s} 1)"><path d="M10 122C52 122 68 74 46 26C44 44 36 52 25 56L32 66C22 72 14 84 10 98Z" fill="#8d4fce" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M50 44C56 72 44 100 22 113" fill="none" stroke="#c79af0" stroke-width="5" stroke-linecap="round"/><path d="M2 124H22V108H2Z" fill="#e0a63a" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>`).join('')}`);
const KEY: Record<Ask, string> = { jump: 'W', duck: 'S', side: 'A  D', shield: 'K', strike: 'J' };
const letter = (e: HTMLElement, t: string) => { e.textContent = t; e.dataset.t = t; };
export interface Spots { beetle: { x: number; y: number; shown: boolean } }

export class BeetleHud {
  keys = true;
  private readonly el = h('div', 'k j-hud gz-hud dr-hud mn-hud'); private readonly hearts = h('div', 'j-hearts mn-hearts on', ...Array.from({ length: HEARTS }, heart));
  private readonly pic = new Move('jump', { size: 300 }); private readonly word = h('b', 'k-shout'); private readonly cap = h('kbd'); private readonly hint = h('div', 'mn-hint', h('div', 'mn-signs', this.pic.el), this.word, this.cap); private readonly brief = new Brief<Ask>();
  private readonly cheer = h('div', 'k-shout dr-letter mn-cheer'); private readonly said = h('span'); private readonly bubble = h('div', 'mn-say his', this.said); private readonly count = h('small'); private readonly name = h('b', 'k-shout dr-letter'); private readonly goal = h('span', 'k-shout'); private readonly title = h('div', 'gz-title', h('div', 'gz-heads', beetle()), h('div', '', this.count, this.name, this.goal));
  private readonly harm = h('div', 'gz-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;
  private w = 1; private u = 1; private lang = ''; private why = ''; private left = -1; private ask: Ask | null = null; private askFor = 0; private titleLeft = 0; private part: Round | null = null; private cheerLeft = 0; private sayLeft = 0; private text: Text | null = null; private bx = NaN; private by = NaN;
  private readonly resize = () => { this.w = innerWidth; this.u = Math.min(innerWidth / 100, innerHeight / 56.25); this.bx = NaN; };
  constructor(root: HTMLElement, on: { onPause?: () => void } = {}) {
    this.hearts.setAttribute('role', 'img'); for (const e of [this.cheer, this.title, this.bubble, this.stop]) e.setAttribute('role', 'status'); this.pause = button('j-pausebtn', () => on.onPause?.(), icon('pause')); this.pause.hidden = !on.onPause; for (const k of ['pointerdown', 'mousedown']) this.pause.addEventListener(k, (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('click', () => this.pause.blur());
    dress(this.hint); this.el.append(this.harm, this.hearts, this.pause, this.cheer, this.bubble, this.title, this.hint, this.stop); this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  set hand(x: 'left' | 'right') { this.pic.hand = x; }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  reset() { this.titleLeft = this.cheerLeft = this.sayLeft = 0; this.left = -1; this.bx = NaN; this.brief.clear(); this.ask = null; for (const e of [this.hint, this.title, this.cheer, this.bubble]) toggle(e, 'on', false); }
  onEvent(e: BeetleEvent, _v: BeetleView) {
    switch (e.type) {
      case 'round': this.part = e.index; this.titleLeft = TITLE; this.letter(); break; case 'say': this.text = e.text; this.said.textContent = wx(e.text); this.sayLeft = e.ms / 1000; this.bx = NaN; break;
      case 'evade': if (e.perfect && this.cheerLeft <= 0) this.cry('perfect'); break; case 'reflect': this.cry('reflect'); break; case 'crash': if (!e.final) this.cry('crash'); break; case 'crack': if (e.nth === 1) this.cry('finale'); break; case 'friend': this.cry('open'); break;
      case 'hurt': this.harm.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.12 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); break; case 'lost': this.titleLeft = this.sayLeft = 0; break; case 'retry': this.reset(); break;
    }
  }
  private letter() { const n = this.part; if (n === null) return; this.count.textContent = wt('plate', { n: n + 1 }); letter(this.name, wx(ROUNDS[n])); this.goal.textContent = wx(GOALS[n]); }
  private cry(k: keyof typeof CHEER) { this.cheerLeft = CHEER[k]; letter(this.cheer, wt(`big.${k}`)); this.cheer.animate([{ scale: 0.6 }, { scale: 1 }], { duration: 200, easing: 'cubic-bezier(.2, 1.5, .4, 1)' }); }
  update(v: BeetleView, spots: Spots, dt: number) {
    if (this.el.hidden) return; const lang = getLang(), paused = v.state === 'paused', calm = paused ? 0 : dt; if (lang !== this.lang) { this.lang = lang; this.why = '?'; this.left = -1; this.pause.setAttribute('aria-label', wt('pause')); this.letter(); if (this.ask) this.write(this.ask); if (this.text) this.said.textContent = wx(this.text); }
    if (this.left !== v.hero.hearts) { this.left = v.hero.hearts; for (let i = 0; i < HEARTS; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= this.left); toggle(c, 'last', this.left === 1 && i === 0); } this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: this.left, of: HEARTS })); }
    this.titleLeft -= calm; this.cheerLeft -= calm; this.sayLeft -= calm; const why = paused && v.why !== 'user' ? v.why ?? '' : '', says = this.sayLeft > 0 && !why && !!this.text;
    if (says) this.follow(spots.beetle, calm); toggle(this.bubble, 'on', says); toggle(this.title, 'on', this.titleLeft > 0 && !why); toggle(this.cheer, 'on', this.cheerLeft > 0 && !why); this.guide(v, calm);
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }
  private guide(v: BeetleView, dt: number) {
    const ask = this.brief.pass(v.state === 'play' ? v.hint : null, v.hintLeft); if (ask) { this.askFor += dt; this.pic.dir = 0; this.pic.draw(this.askFor); }
    if (ask === this.ask) return; this.ask = ask; this.hint.getAnimations().forEach((a) => a.cancel()); if (!ask) { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000 }); return; } this.askFor = 0; this.pic.move = ask; this.pic.draw(0); this.write(ask); this.hint.classList.add('on'); this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
  }
  private write(ask: Ask) { this.word.textContent = wx(WORDS[ask]); this.cap.textContent = KEY[ask]; this.cap.hidden = !this.keys; }
  /** Beside his head, inside the picture. */
  private follow(s: { x: number; y: number }, dt: number) { const { u, w } = this, first = Number.isNaN(this.bx), x = clamp(s.x + u * 19, u * 13, w - u * 14), y = clamp(s.y + u * 5, u * 7.5, u * 24), k = first ? 1 : 1 - Math.exp(-dt * 9); this.bx = first ? x : this.bx + (x - this.bx) * k; this.by = first ? y : this.by + (y - this.by) * k; this.bubble.style.transform = `translate3d(${this.bx.toFixed(1)}px, ${this.by.toFixed(1)}px, 0) translate(-50%, -100%)`; }
}
