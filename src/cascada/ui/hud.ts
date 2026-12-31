/**
 * Everything written over the waterfall. Only reads the view, the events and two places on the screen (hero, crab).
 *   Top left = hearts. Left edge = how high he is: a thin fall of water with him on it, the crab below him, a wheel where each one hangs (lit ones golden). Top right = pause. In the last part, over the crab: as many small ramps as he needs in one go.
 *   Edges = one small word with a picture, only when a move is new; bottom left = the name of a part, for a moment. The middle stays empty.
 * The DOM is touched only when something changes; everything moves with transform and opacity.
 */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../cascada.css';
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import { getLang } from '../../comun/i18n.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { clamp } from '../../comun/util.ts';
import { art, icon } from '../../ui/kit.ts';
import { HEARTS, type CascadeEvent, type CascadeView, type Part, type Text } from '../types.ts';
import { crab, INK, sign, SIGNS, wheel, type Sign } from './art.ts';
import { ct, fx, GOALS, PARTS, WORDS, type Ask } from './text.ts';

export interface Spots { hero: { x: number; y: number }; speaker: { x: number; y: number; shown: boolean } }
/** Seconds: the ribbon of a part; longest a hint waits. */
const TITLE = 2.8, LONG = 9;
const SIGN: Record<Ask, Sign> = { draw: 'draw', roof: 'roof', aside: 'aside', under: 'under', again: 'again' }, KEY: Record<Ask, string> = { draw: 'A   D', roof: 'S  ↓', aside: 'A   D', under: 'A   D', again: 'A   D' };
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); }, letter = (e: HTMLElement, t: string) => { e.textContent = t; e.dataset.t = t; };
const chip = () => art('cs-chip', '0 0 40 30', `<path d="M5 25L35 6" stroke="${INK}" stroke-width="12"/><path class="cs-ice" d="M5 25L35 6" stroke-width="7"/>`);

export class CascadeHud {
  keys = true; hand: 'left' | 'right' = 'right';
  private readonly el = h('div', 'k j-hud gz-hud dr-hud cs-hud'); private readonly hearts = h('div', 'j-hearts cs-hearts', ...Array.from({ length: HEARTS }, heart));
  private readonly him = h('i', 'cs-him'); private readonly foe = h('i', 'cs-foe', crab()); private readonly marks = h('span', 'cs-marks'); private readonly gauge = h('div', 'cs-gauge', h('i', 'cs-fall'), this.marks, this.foe, this.him);
  private readonly chips = h('div', 'cs-chips');
  private readonly signs = SIGNS.map((k) => [k, sign(k)] as const); private readonly word = h('b', 'k-shout'); private readonly cap = h('kbd'); private readonly hint = h('div', 'cs-hint', h('div', 'cs-signs', ...this.signs.map(([, e]) => e)), this.word, this.cap); private readonly brief = new Brief<Ask>();
  private readonly said = h('p', 'k-said'); private readonly bubble = h('div', 'gz-say', this.said); private readonly line = h('span'); private readonly top = h('div', 'cs-line', crab(), this.line);
  private readonly count = h('small'); private readonly name = h('b', 'k-shout dr-letter'); private readonly goal = h('span', 'k-shout'); private readonly who = h('div', 'gz-heads'); private readonly title = h('div', 'gz-title', this.who, h('div', '', this.count, this.name, this.goal));
  private readonly harm = h('div', 'gz-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;
  private w = 1; private u = 1; private lang = ''; private why = ''; private left = -1; private lit = '?'; private chain = '?'; private ask: Ask | null = null; private wanted: Ask | null = null; private askFor = 0;
  private part: Part | null = null; private titleLeft = 0; private sayLeft = 0; private text: Text | null = null; private bx = NaN; private by = NaN; private away: -1 | 1 = 1;
  private readonly resize = () => { this.w = innerWidth; this.u = Math.min(innerWidth / 100, innerHeight / 56.25); this.bx = NaN; };

  constructor(root: HTMLElement, on: { onPause?: () => void } = {}) {
    for (const e of [this.hearts, this.gauge, this.chips]) e.setAttribute('role', 'img'); for (const e of [this.title, this.bubble, this.top, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => on.onPause?.(), icon('pause')); this.pause.hidden = !on.onPause; for (const k of ['pointerdown', 'mousedown']) this.pause.addEventListener(k, (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('click', () => this.pause.blur());
    dress(this.hint); this.el.append(this.harm, this.hearts, this.gauge, this.chips, this.pause, this.bubble, this.top, this.title, this.hint, this.stop); this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  reset() { this.titleLeft = this.sayLeft = 0; this.left = -1; this.lit = this.chain = '?'; this.bx = NaN; this.brief.clear(); this.wanted = this.ask = null; for (const e of [this.hint, this.title, this.bubble, this.top, this.chips]) toggle(e, 'on', false); }

  onEvent(e: CascadeEvent, _v: CascadeView) {
    switch (e.type) {
      case 'part': this.part = e.index; this.titleLeft = TITLE; this.who.replaceChildren(e.index === 0 ? sign('ramp') : e.index === 1 ? sign('aside') : crab()); this.letter(); break;
      case 'say': this.text = e.text; this.said.textContent = this.line.textContent = fx(e.text); this.sayLeft = Math.max(1.4, e.ms / 1000); this.bx = NaN; break;
      case 'hurt': this.harm.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.12 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); break;
      case 'slide': this.chips.children[e.linked - 1]?.animate([{ scale: 1.8 }, { scale: 1 }], { duration: 260, easing: 'ease-out' }); break;
      case 'wheel': this.gauge.animate([{ scale: 1 }, { scale: 1.05, offset: 0.3 }, { scale: 1 }], { duration: 360 }); break;
      case 'won': case 'lost': this.titleLeft = this.sayLeft = 0; break;
      case 'retry': this.reset(); break;
    }
  }
  private letter() { const n = this.part; if (n === null) return; this.count.textContent = ct('plate', { n: n + 1 }); letter(this.name, fx(PARTS[n])); this.goal.textContent = fx(GOALS[n]); }

  update(v: CascadeView, spots: Spots, dt: number) {
    if (this.el.hidden) return; const lang = getLang(), paused = v.state === 'paused', calm = paused ? 0 : dt, play = v.state === 'play', { u, w } = this;
    if (lang !== this.lang) { this.lang = lang; this.why = '?'; this.left = -1; this.lit = this.chain = '?'; this.pause.setAttribute('aria-label', ct('pause')); this.letter(); if (this.ask) this.write(this.ask); if (this.text) this.said.textContent = this.line.textContent = fx(this.text); }
    if (this.left !== v.hero.hearts) { this.left = v.hero.hearts; for (let i = 0; i < HEARTS; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= this.left); toggle(c, 'last', this.left === 1 && i === 0); } this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: this.left, of: HEARTS })); }
    this.height(v); this.needs(v, spots);
    this.titleLeft -= calm; this.sayLeft -= calm; const why = paused && v.why !== 'user' ? v.why ?? '' : '', says = this.sayLeft > 0 && !why, s = spots.speaker, him = says && s.shown && s.x > 0 && s.x < w && s.y < u * 40;
    if (him) { const first = Number.isNaN(this.bx); if (first) { this.away = s.x > w / 2 ? -1 : 1; toggle(this.bubble, 'left', this.away < 0); } const x = this.away > 0 ? clamp(s.x + u * 8, u * 20, w - u * 45) : clamp(s.x - u * 8, u * 45, w - u * 20), y = clamp(s.y - u * 6, u * 7, u * 26), k = first ? 1 : 1 - Math.exp(-calm * 7); this.bx = first ? x : this.bx + (x - this.bx) * k; this.by = first ? y : this.by + (y - this.by) * k; this.bubble.style.transform = `translate3d(${this.bx.toFixed(1)}px, ${this.by.toFixed(1)}px, 0)`; }
    toggle(this.bubble, 'on', him); toggle(this.top, 'on', says && !him); toggle(this.title, 'on', this.titleLeft > 0 && !why); this.guide(play ? v.hint : null, spots, calm);
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }
  /** The way up as a thin fall: 0..100 of the whole climb. */
  private height(v: CascadeView) {
    const up = v.part < 2, at = (y: number) => `translateY(${(-clamp(y / v.lip) * 30 * this.u).toFixed(1)}px)`; toggle(this.gauge, 'on', up); if (!up) return; this.him.style.transform = at(v.hero.y); toggle(this.foe, 'on', v.crab.act !== 'hidden'); this.foe.style.transform = at(v.crab.y);
    const way = v.wheels.filter((q) => q.y < v.lip), key = way.map((q) => (q.lit ? 1 : 0)).join('') + this.u.toFixed(1); if (key === this.lit) return; this.lit = key; this.marks.replaceChildren(...way.map((q) => { const e = h('i', '', wheel(q.lit)); e.style.transform = at(q.y); return e; })); this.gauge.setAttribute('aria-label', ct('hud.wheels', { n: way.filter((q) => q.lit).length, of: way.length }));
  }
  /** Over the crab: a small ramp for each he needs, lit as he slides. */
  private needs(v: CascadeView, spots: Spots) {
    const c = v.crab, on = v.part === 2 && v.scene === 0 && spots.speaker.shown && ['climb', 'slide', 'air', 'bonk', 'jet', 'dance'].includes(c.act) && c.needs > 1; toggle(this.chips, 'on', on); if (!on) return;
    const key = `${c.linked}/${c.needs}`; if (key !== this.chain) { this.chain = key; while (this.chips.children.length < c.needs) this.chips.append(chip()); while (this.chips.children.length > c.needs) this.chips.lastChild!.remove(); [...this.chips.children].forEach((e, i) => toggle(e, 'on', i < c.linked)); this.chips.setAttribute('aria-label', ct('hud.needs', { n: Math.min(c.linked, c.needs), of: c.needs })); }
    this.chips.style.transform = `translate3d(${spots.speaker.x.toFixed(1)}px, ${Math.max(this.u * 4, spots.speaker.y - this.u * 5).toFixed(1)}px, 0)`;
  }
  private guide(want: Ask | null, spots: Spots, dt: number) {
    if (want !== this.wanted) { this.wanted = want; this.askFor = 0; this.brief.clear(); } else this.askFor += dt; const ask = this.brief.pass(want, want === 'draw' || want === 'under' ? Infinity : LONG * 0.4 - this.askFor); if (ask === this.ask) return;
    this.ask = ask; this.hint.getAnimations().forEach((a) => a.cancel()); if (!ask) { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000, easing: 'ease-out' }); return; }
    toggle(this.hint, 'right', spots.hero.x < this.w * 0.5 || ask === 'draw'); this.write(ask); this.hint.classList.add('on'); this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
  }
  private write(ask: Ask) { for (const [k, e] of this.signs) toggle(e, 'on', k === SIGN[ask]); this.word.textContent = fx(WORDS[ask]); toggle(this.hint, 'long', this.word.textContent.length > 10); this.cap.textContent = KEY[ask]; this.cap.hidden = !this.keys; }
}
