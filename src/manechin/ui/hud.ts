/**
 * Everything written over level 1. Only reads the view, the events and one place on the screen (the robot). Sibling of src/atelier/ui/hud.ts.
 *   Top left = hearts. Left edge = one small word with a picture, while a move is new. Over the robot = his bubble. Under the hearts = a short cheer. Bottom left = the name of a part, for a moment. The middle stays empty.
 */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../manechin.css';
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import { getLang } from '../../comun/i18n.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { Move } from '../../garzi/ui/picto.ts';
import { art, icon } from '../../ui/kit.ts';
import { HEARTS } from '../tuning.ts';
import type { DummyEvent, DummyView, Part, Text } from '../types.ts';
import { GOALS, PARTS, WORDS, wt, wx, type Ask } from './text.ts';

const TITLE = 2.4, CHEER = { arm: 1.3, perfect: 0.8, bare: 1.6, stop: 2 } as const, INK = '#1c1526';
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); }, clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const o = (d: string, fill: string, w = 3) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const helm = (eyes: string) => art('mn-face', '0 0 64 64', o('M27 12L29 2H38L39 12Z', '#f0671f', 2.6) + `<path d="M8 34H2V26H8M56 34H62V26H56" fill="#f0a41e" stroke="${INK}" stroke-width="2.6"/>` + o('M32 9C50 9 57 22 57 36V54Q32 61 7 54V36C7 22 14 9 32 9Z', '#efe3d0', 3.4) + o('M14 28Q32 21 50 28V44Q32 50 14 44Z', '#17131f', 2.6) + eyes);
/** His head. */
export const wild = () => helm('<path d="M18 29L29 35Q27 42 21 40Q18 36 18 29ZM46 29L35 35Q37 42 43 40Q46 36 46 29Z" fill="#ffc62c"/>');
/** The prize: a shield made of light. */
export const shield = () => art('mn-prize', '0 0 160 160', `<defs><radialGradient id="mn-g"><stop offset="0" stop-color="#eaffff"/><stop offset=".45" stop-color="#8ff4ff" stop-opacity=".85"/><stop offset="1" stop-color="#1f9eff" stop-opacity="0"/></radialGradient></defs><circle cx="80" cy="80" r="80" fill="url(#mn-g)" opacity=".55"/>${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 80 80)" d="M77 14L80 ${i % 2 ? 6 : 0}L83 14Z" fill="#dffcff"/>`).join('')}<path d="M80 26L126 42V82C126 110 106 128 80 138C54 128 34 110 34 82V42Z" fill="#8ff4ff" fill-opacity=".5" stroke="#eaffff" stroke-width="6" stroke-linejoin="round"/><path d="M80 42L112 53V82C112 101 99 114 80 122C61 114 48 101 48 82V53Z" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/><path d="M85 56L66 86H79L74 108L96 76H82Z" fill="#fff"/>`);
const KEY: Record<Ask, string> = { jump: 'W', duck: 'S', side: 'A  D', strike: 'J' };
const letter = (e: HTMLElement, t: string) => { e.textContent = t; e.dataset.t = t; };
export interface Spots { robot: { x: number; y: number; shown: boolean } }

export class DummyHud {
  keys = true;
  private readonly el = h('div', 'k j-hud gz-hud dr-hud mn-hud'); private readonly hearts = h('div', 'j-hearts mn-hearts on', ...Array.from({ length: HEARTS }, heart));
  private readonly pic = new Move('jump', { size: 300 }); private readonly word = h('b', 'k-shout'); private readonly cap = h('kbd'); private readonly hint = h('div', 'mn-hint', h('div', 'mn-signs', this.pic.el), this.word, this.cap); private readonly brief = new Brief<Ask>();
  private readonly cheer = h('div', 'k-shout dr-letter mn-cheer'); private readonly said = h('span'); private readonly bubble = h('div', 'mn-say his', this.said); private readonly count = h('small'); private readonly name = h('b', 'k-shout dr-letter'); private readonly goal = h('span', 'k-shout'); private readonly title = h('div', 'gz-title', h('div', 'gz-heads', wild()), h('div', '', this.count, this.name, this.goal));
  private readonly harm = h('div', 'gz-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;
  private w = 1; private u = 1; private lang = ''; private why = ''; private left = -1; private ask: Ask | null = null; private askFor = 0; private titleLeft = 0; private part: Part | null = null; private cheerLeft = 0; private sayLeft = 0; private text: Text | null = null; private bx = NaN; private by = NaN;
  private readonly resize = () => { this.w = innerWidth; this.u = Math.min(innerWidth / 100, innerHeight / 56.25); this.bx = NaN; };
  constructor(root: HTMLElement, on: { onPause?: () => void } = {}) {
    this.hearts.setAttribute('role', 'img'); for (const e of [this.cheer, this.title, this.bubble, this.stop]) e.setAttribute('role', 'status'); this.pause = button('j-pausebtn', () => on.onPause?.(), icon('pause')); this.pause.hidden = !on.onPause; for (const k of ['pointerdown', 'mousedown']) this.pause.addEventListener(k, (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('click', () => this.pause.blur());
    dress(this.hint); this.el.append(this.harm, this.hearts, this.pause, this.cheer, this.bubble, this.title, this.hint, this.stop); this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  set hand(x: 'left' | 'right') { this.pic.hand = x; }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  reset() { this.titleLeft = this.cheerLeft = this.sayLeft = 0; this.left = -1; this.bx = NaN; this.brief.clear(); this.ask = null; for (const e of [this.hint, this.title, this.cheer, this.bubble]) toggle(e, 'on', false); }
  onEvent(e: DummyEvent, v: DummyView) {
    switch (e.type) {
      case 'part': this.part = e.index; this.titleLeft = TITLE; this.letter(); break; case 'say': this.text = e.text; this.said.textContent = wx(e.text); this.sayLeft = e.ms / 1000; this.bx = NaN; break;
      case 'tear': if (e.last && e.by === 'you') this.cry('arm'); break; case 'evade': if (e.perfect && this.cheerLeft <= 0) this.cry('perfect'); break; case 'crack': if (e.nth === 1) this.cry('bare'); break; case 'stop': if (v.robot.cracks >= 6) this.cry('stop'); break;
      case 'hurt': if (e.cost) this.harm.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.12 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); break; case 'lost': this.titleLeft = this.sayLeft = 0; break; case 'retry': this.reset(); break;
    }
  }
  private letter() { const n = this.part; if (n === null) return; this.count.textContent = wt('plate', { n: n + 1 }); letter(this.name, wx(PARTS[n])); this.goal.textContent = wx(GOALS[n]); }
  private cry(k: keyof typeof CHEER) { this.cheerLeft = CHEER[k]; letter(this.cheer, wt(`big.${k}`)); this.cheer.animate([{ scale: 0.6 }, { scale: 1 }], { duration: 200, easing: 'cubic-bezier(.2, 1.5, .4, 1)' }); }
  update(v: DummyView, spots: Spots, dt: number) {
    if (this.el.hidden) return; const lang = getLang(), paused = v.state === 'paused', calm = paused ? 0 : dt; if (lang !== this.lang) { this.lang = lang; this.why = '?'; this.left = -1; this.pause.setAttribute('aria-label', wt('pause')); this.letter(); if (this.ask) this.write(this.ask); if (this.text) this.said.textContent = wx(this.text); }
    if (this.left !== v.hero.hearts) { this.left = v.hero.hearts; for (let i = 0; i < HEARTS; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= this.left); toggle(c, 'last', this.left === 1 && i === 0); } this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: this.left, of: HEARTS })); }
    this.titleLeft -= calm; this.cheerLeft -= calm; this.sayLeft -= calm; const why = paused && v.why !== 'user' ? v.why ?? '' : '', says = this.sayLeft > 0 && !why && !!this.text;
    if (says) this.follow(spots.robot, calm); toggle(this.bubble, 'on', says); toggle(this.title, 'on', this.titleLeft > 0 && !why); toggle(this.cheer, 'on', this.cheerLeft > 0 && !why); this.guide(v, calm);
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }
  private guide(v: DummyView, dt: number) {
    const ask = this.brief.pass(v.state === 'play' ? v.hint : null, v.hintLeft); if (ask) { this.askFor += dt; this.pic.dir = ask === 'side' ? (v.piston.x > 0 ? -1 : 1) : 0; this.pic.draw(this.askFor); }
    if (ask === this.ask) return; this.ask = ask; this.hint.getAnimations().forEach((a) => a.cancel()); if (!ask) { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000 }); return; } this.askFor = 0; this.pic.move = ask; this.pic.draw(0); this.write(ask); this.hint.classList.add('on'); this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
  }
  private write(ask: Ask) { this.word.textContent = wx(WORDS[ask]); this.cap.textContent = KEY[ask]; this.cap.hidden = !this.keys; }
  /** Beside his head, inside the picture. */
  private follow(s: { x: number; y: number }, dt: number) { const { u, w } = this, first = Number.isNaN(this.bx), x = clamp(s.x + u * 19, u * 13, w - u * 14), y = clamp(s.y + u * 5, u * 7.5, u * 24), k = first ? 1 : 1 - Math.exp(-dt * 9); this.bx = first ? x : this.bx + (x - this.bx) * k; this.by = first ? y : this.by + (y - this.by) * k; this.bubble.style.transform = `translate3d(${this.bx.toFixed(1)}px, ${this.by.toFixed(1)}px, 0) translate(-50%, -100%)`; }
}
