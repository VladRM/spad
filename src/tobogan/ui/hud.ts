/**
 * Everything written over the water slide. Only reads the view, the events and two places on the screen (hero, crab).
 *   Top left = hearts. Top middle = how far this part has gone; in the basin three pearls, one for each time his pearl went back. Top right = pause.
 *   Edges = one small word with a picture, only when a move is new or was missed (Brief, as with the guards); bottom left = the name of a part, for a moment. The middle stays empty.
 * The DOM is touched only when something changes; everything moves with transform and opacity.
 */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../tobogan.css';
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import { getLang } from '../../comun/i18n.ts';
import { Move } from '../../garzi/ui/picto.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { clamp } from '../../comun/util.ts';
import { icon } from '../../ui/kit.ts';
import { HEARTS, type SlideEvent, type SlideView, type Part, type Text } from '../types.ts';
import { crab, pearl } from './art.ts';
import { fx, GOALS, PARTS, st, WORDS, type Ask } from './text.ts';

export interface Spots { hero: { x: number; y: number }; speaker: { x: number; y: number; shown: boolean } }
/** Seconds: the ribbon of a part. */
const TITLE = 2.8;
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); }, letter = (e: HTMLElement, t: string) => { e.textContent = t; e.dataset.t = t; };
export class SlideHud {
  keys = true; hand: 'left' | 'right' = 'right';
  private readonly el = h('div', 'k j-hud gz-hud dr-hud tb-hud'); private readonly hearts = h('div', 'j-hearts tb-hearts', ...Array.from({ length: HEARTS }, heart));
  private readonly fill = h('i'); private readonly way = h('div', 'tb-way', this.fill); private readonly rally = h('div', 'tb-rally', pearl(), pearl(), pearl());
  private readonly pic = new Move('jump'); private readonly word = h('b', 'k-shout'); private readonly hint = h('div', 'gz-hint', this.pic.el, this.word); private readonly brief = new Brief<Ask>();
  private readonly said = h('p', 'k-said'); private readonly bubble = h('div', 'gz-say', this.said); private readonly line = h('span'); private readonly top = h('div', 'tb-line', crab(), this.line);
  private readonly count = h('small'); private readonly name = h('b', 'k-shout dr-letter'); private readonly goal = h('span', 'k-shout'); private readonly who = h('div', 'gz-heads'); private readonly title = h('div', 'gz-title', this.who, h('div', '', this.count, this.name, this.goal));
  private readonly harm = h('div', 'gz-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;
  private w = 1; private u = 1; private lang = ''; private why = ''; private left = -1; private far = -1; private back = -1; private ask: Ask | null = null; private asked = 0;
  private part: Part | null = null; private titleLeft = 0; private sayLeft = 0; private text: Text | null = null; private bx = NaN; private by = NaN; private away: -1 | 1 = 1;
  private readonly resize = () => { this.w = innerWidth; this.u = Math.min(innerWidth / 100, innerHeight / 56.25); this.bx = NaN; };

  constructor(root: HTMLElement, on: { onPause?: () => void } = {}) {
    for (const e of [this.hearts, this.way, this.rally]) e.setAttribute('role', 'img'); for (const e of [this.title, this.bubble, this.top, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => on.onPause?.(), icon('pause')); this.pause.hidden = !on.onPause; for (const k of ['pointerdown', 'mousedown']) this.pause.addEventListener(k, (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('click', () => this.pause.blur());
    dress(this.hint); this.el.append(this.harm, this.hearts, this.way, this.rally, this.pause, this.bubble, this.top, this.title, this.hint, this.stop); this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  reset() { this.titleLeft = this.sayLeft = 0; this.left = -1; this.far = this.back = -1; this.bx = NaN; this.brief.clear(); this.ask = null; for (const e of [this.hint, this.title, this.bubble, this.top]) toggle(e, 'on', false); }

  onEvent(e: SlideEvent, v: SlideView) {
    switch (e.type) {
      case 'part': this.part = e.index; this.titleLeft = TITLE; this.who.replaceChildren(e.index === 1 ? crab() : pearl()); this.letter(); break;
      case 'say': this.text = e.text; this.said.textContent = this.line.textContent = fx(e.text); this.sayLeft = Math.max(1.4, e.ms / 1000); this.bx = NaN; break;
      case 'hurt': this.harm.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.12 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); break;
      case 'reflect': if (v.part === 2) this.rally.children[v.rally - 1]?.animate([{ scale: 2 }, { scale: 1 }], { duration: 320, easing: 'ease-out' }); break;
      case 'won': case 'lost': this.titleLeft = this.sayLeft = 0; break;
      case 'retry': this.reset(); break;
    }
  }
  private letter() { const n = this.part; if (n === null) return; this.count.textContent = st('plate', { n: n + 1 }); letter(this.name, fx(PARTS[n])); this.goal.textContent = fx(GOALS[n]); }

  update(v: SlideView, spots: Spots, dt: number) {
    if (this.el.hidden) return; const lang = getLang(), paused = v.state === 'paused', calm = paused ? 0 : dt, play = v.state === 'play', { u, w } = this;
    if (lang !== this.lang) { this.lang = lang; this.why = '?'; this.left = -1; this.far = this.back = -1; this.pause.setAttribute('aria-label', st('pause')); this.letter(); if (this.ask) this.write(this.ask); if (this.text) this.said.textContent = this.line.textContent = fx(this.text); }
    if (this.left !== v.hero.hearts) { this.left = v.hero.hearts; for (let i = 0; i < HEARTS; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= this.left); toggle(c, 'last', this.left === 1 && i === 0); } this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: this.left, of: HEARTS })); }
    this.progress(v);
    this.titleLeft -= calm; this.sayLeft -= calm; const why = paused && v.why !== 'user' ? v.why ?? '' : '', says = this.sayLeft > 0 && !why, s = spots.speaker, him = says && s.shown && s.x > 0 && s.x < w && s.y < u * 40;
    if (him) { const first = Number.isNaN(this.bx); if (first) { this.away = s.x > w / 2 ? -1 : 1; toggle(this.bubble, 'left', this.away < 0); } const x = this.away > 0 ? clamp(s.x + u * 8, u * 20, w - u * 45) : clamp(s.x - u * 8, u * 45, w - u * 20), y = clamp(s.y - u * 6, u * 7, u * 26), k = first ? 1 : 1 - Math.exp(-calm * 7); this.bx = first ? x : this.bx + (x - this.bx) * k; this.by = first ? y : this.by + (y - this.by) * k; this.bubble.style.transform = `translate3d(${this.bx.toFixed(1)}px, ${this.by.toFixed(1)}px, 0)`; }
    toggle(this.bubble, 'on', him); toggle(this.top, 'on', says && !him); toggle(this.title, 'on', this.titleLeft > 0 && !why); this.guide(play ? v.hint : null, v, calm);
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }
  private progress(v: SlideView) {
    const pool = v.part === 2; toggle(this.el, 'pool', pool); toggle(this.rally, 'on', pool && v.scene === null); const k = Math.round(v.progress * 100); if (!pool && k !== this.far) { this.far = k; this.fill.style.transform = `scaleX(${k / 100})`; this.way.setAttribute('aria-label', st('hud.way', { n: v.part + 1, k })); }
    if (v.rally !== this.back) { this.back = v.rally; [...this.rally.children].forEach((e, i) => toggle(e, 'on', i < v.rally)); this.rally.setAttribute('aria-label', st('hud.rally', { n: v.rally })); }
  }
  private guide(want: Ask | null, v: SlideView, dt: number) {
    const ask = this.brief.pass(want, want === 'strike' ? (v.chance?.last ? Infinity : v.hintLeft) : v.hintLeft); this.asked += dt; if (this.ask) this.pic.draw(this.asked); if (ask === this.ask) return;
    this.ask = ask; this.hint.getAnimations().forEach((a) => a.cancel()); if (!ask) { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000, easing: 'ease-out' }); return; }
    this.asked = 0; this.hint.dataset.move = ask; this.pic.move = ask; this.pic.hand = this.hand; const log = v.things.find((o) => o.what === 'log' && (o.state === 'warn' || o.state === 'come')); this.pic.dir = log ? (-log.side as -1 | 1) : 0; this.pic.draw(0); this.write(ask); this.hint.classList.add('on'); this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
  }
  private write(ask: Ask) { this.word.textContent = fx(WORDS[ask]); }
}
