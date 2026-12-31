/**
 * Everything written over the dance; reads only the view, the events and two places on the screen. Same glass and bronze as the other levels.
 *   Top = the bridge: blue is the hero's, gold the beetle's, their heads where they stand. Left = one small word with a picture, only while a move is new. Right = a word of praise. Bottom left = the name of a part, for a moment.
 * The steps themselves are never written here: they shine on the lamps of the bridge. The DOM is touched only when something changes.
 */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../dans.css';
import { COME, dress, GO } from '../../comun/fx/guides.ts';
import { getLang } from '../../comun/i18n.ts';
import { button, h } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { art, icon } from '../../ui/kit.ts';
import type { DanceEvent, DanceView, Move, Part, Text } from '../types.ts';
import { LINES } from '../tuning.ts';
import { svg } from './signs.ts';
import { dt as word, dx, GOALS, KEYS, PARTS, WORDS, type DanceKey } from './text.ts';

export interface Spots { hero: { x: number; y: number }; speaker: { x: number; y: number; shown: boolean } }
type Ask = Move | 'still' | 'lead';
const INK = '#1c1526', TITLE = 2.8, CHEER = 0.75;
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
const letter = (e: HTMLElement, t: string) => { e.textContent = t; e.dataset.t = t; };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export const heroHead = (cls = '') => art(`dn-face ${cls}`, '0 0 64 64', `<path d="M31 14Q36 1 55 5Q48 9 47 18Z" fill="#e2323a" stroke="${INK}" stroke-width="3"/><path d="M9 38Q8 13 32 12Q56 13 55 38V50Q44 59 32 59Q20 59 9 50Z" fill="#c9d3ee" stroke="${INK}" stroke-width="4"/><path d="M14 31H50V45Q32 52 14 45Z" fill="#17203f" stroke="${INK}" stroke-width="2"/><path d="M21 37V42M43 37V42" stroke="#8ff4ff" stroke-width="6" stroke-linecap="round"/><path d="M32 12V31" stroke="#d9a23a" stroke-width="5"/>`);
export const beetleHead = (cls = '') => art(`dn-face ${cls}`, '0 0 64 64', `<path d="M20 24Q3 18 12 2Q16 12 26 14ZM44 24Q61 18 52 2Q48 12 38 14Z" fill="#d9a23a" stroke="${INK}" stroke-width="3"/><path d="M8 38Q8 15 32 15Q56 15 56 38Q56 58 32 58Q8 58 8 38Z" fill="#7a46b5" stroke="${INK}" stroke-width="4"/><circle cx="22" cy="36" r="8" fill="#ffe9a8" stroke="${INK}" stroke-width="3"/><circle cx="42" cy="36" r="8" fill="#ffe9a8" stroke="${INK}" stroke-width="3"/><circle cx="24" cy="37" r="3" fill="${INK}"/><circle cx="40" cy="37" r="3" fill="${INK}"/><path d="M12 26L28 31M52 26L36 31" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M23 50Q32 46 41 50" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`);
export const sign = (m: Move) => { const e = h('span', 'dn-sign'); e.innerHTML = svg(m); return e; };

export class DanceHud {
  /** He plays with keys: a hint also names the key. */ keys = true; hand: 'left' | 'right' = 'right';
  private readonly el = h('div', 'k j-hud gz-hud dn-hud');
  private readonly fill = h('i'); private readonly pair = h('div', 'dn-pair', heroHead('dn-me'), beetleHead('dn-him')); private readonly bridge = h('div', 'dn-bridge', h('div', 'dn-way', this.fill), this.pair);
  private readonly pic = h('span', 'dn-sign'); private readonly word = h('b', 'k-shout'); private readonly cap = h('kbd'); private readonly hint = h('div', 'dn-hint', this.pic, this.word, this.cap);
  private readonly cheer = h('div', 'k-shout dn-cheer');
  private readonly said = h('p', 'k-said'); private readonly bubble = h('div', 'gz-say', this.said);
  private readonly count = h('small'); private readonly name = h('b', 'k-shout dr-letter'); private readonly goal = h('span', 'k-shout'); private readonly title = h('div', 'gz-title', h('div', 'gz-heads', beetleHead('gz-face')), h('div', '', this.count, this.name, this.goal));
  private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;
  private w = 1; private u = 1; private lang = ''; private why = ''; private pos = -1; private ask: Ask | null = null; private part: Part | null = null; private titleLeft = 0; private cheerLeft = 0; private sayLeft = 0; private text: Text | null = null; private bx = NaN; private by = NaN;
  private readonly resize = () => { this.w = innerWidth; this.u = Math.min(innerWidth / 100, innerHeight / 56.25); this.bx = NaN; };

  constructor(root: HTMLElement, on: { onPause?: () => void } = {}) {
    this.bridge.setAttribute('role', 'img'); for (const e of [this.cheer, this.title, this.bubble, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => on.onPause?.(), icon('pause')); this.pause.hidden = !on.onPause;
    for (const k of ['pointerdown', 'mousedown']) this.pause.addEventListener(k, (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('click', () => this.pause.blur()); // never keeps the focus: Space is a jump
    dress(this.hint); this.el.append(this.bridge, this.pause, this.cheer, this.bubble, this.title, this.hint, this.stop); this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  reset() { this.titleLeft = this.cheerLeft = this.sayLeft = 0; this.pos = -1; this.ask = null; this.bx = NaN; for (const e of [this.hint, this.title, this.cheer, this.bubble]) toggle(e, 'on', false); }

  onEvent(e: DanceEvent, _v: DanceView) {
    switch (e.type) {
      case 'part': this.part = e.part; this.titleLeft = TITLE; this.letter(); break;
      case 'say': this.text = e.text; this.said.textContent = dx(e.text); this.sayLeft = e.ms / 1000; this.bx = NaN; toggle(this.bubble, 'loud', e.text === LINES.still); break;
      case 'phrase': if (e.grade === 'perfect' || e.grade === 'good') this.cry(`cheer.${e.grade}`, 'good'); break;
      case 'tangle': if (e.k >= 0.66) this.cry('cheer.tangle', 'tangle'); break; case 'sneeze': if (_v.seg.kind === 'freeze') this.cry('cheer.still', 'good'); break;
      case 'push': this.bridge.animate([{ translate: '-50% 0' }, { translate: `calc(-50% + ${e.by === 'hero' ? 6 : -6}px) 0`, offset: 0.25 }, { translate: '-50% 0' }], { duration: 320, easing: 'ease-out' }); break;
      case 'won': case 'lost': this.titleLeft = this.sayLeft = 0; break; case 'retry': this.reset(); break;
    }
  }
  private letter() { const n = this.part; if (n === null) return; this.count.textContent = word('plate', { n: n + 1 }); letter(this.name, dx(PARTS[n])); this.goal.textContent = dx(GOALS[n]); }
  private cry(k: DanceKey, kind: string) { this.cheer.dataset.kind = kind; this.cheer.textContent = word(k); this.cheerLeft = CHEER; this.cheer.animate([{ scale: 0.75 }, { scale: 1 }], { duration: 160, easing: 'cubic-bezier(.2, 1.5, .4, 1)' }); }

  update(v: DanceView, spots: Spots, dt: number) {
    if (this.el.hidden) return; const lang = getLang(), paused = v.state === 'paused', calm = paused ? 0 : dt, u = this.u;
    if (lang !== this.lang) { this.lang = lang; this.why = '?'; this.pause.setAttribute('aria-label', word('pause')); this.letter(); if (this.ask) this.write(this.ask); if (this.text) this.said.textContent = dx(this.text); }
    const p = Math.round(clamp(v.pos) * 200) / 200; if (p !== this.pos) { this.pos = p; const x = 0.06 + 0.88 * p; this.fill.style.transform = `scaleX(${x.toFixed(3)})`; this.pair.style.transform = `translateX(${(x * 100).toFixed(1)}%)`; this.bridge.setAttribute('aria-label', word('hud.bridge', { n: Math.round(p * 100) })); toggle(this.bridge, 'low', p < 0.16); }
    this.titleLeft -= calm; this.cheerLeft -= calm; this.sayLeft -= calm; const why = paused && v.why !== 'user' ? v.why ?? '' : '', s = spots.speaker, says = this.sayLeft > 0 && !why && s.shown;
    if (says) { const x = clamp(s.x + u * 9, u * 20, this.w - u * 26), y = clamp(s.y, u * 9, u * 20), k = Number.isNaN(this.bx) ? 1 : 1 - Math.exp(-calm * 6), nx = k === 1 ? x : this.bx + (x - this.bx) * k, ny = k === 1 ? y : this.by + (y - this.by) * k; if (!(Math.abs(nx - this.bx) < 0.05 && Math.abs(ny - this.by) < 0.05)) { this.bx = nx; this.by = ny; this.bubble.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`; } }
    toggle(this.bubble, 'on', says); toggle(this.title, 'on', this.titleLeft > 0 && !why && v.state !== 'won'); toggle(this.cheer, 'on', this.cheerLeft > 0 && !why);
    const ask = v.state === 'play' && this.titleLeft <= 0.4 ? v.hint : null; if (ask !== this.ask) { const was = this.ask; this.ask = ask; if (ask) { this.write(ask); if (!was) this.hint.animate(COME, { duration: 180, easing: 'ease-out' }); } else this.hint.animate(GO, { duration: 120 }); toggle(this.hint, 'on', !!ask); }
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }
  private write(a: Ask) { this.hint.dataset.ask = a; const m = a === 'still' || a === 'lead' ? null : a; this.pic.innerHTML = m ? svg(m) : ''; this.word.textContent = dx(WORDS[a]); this.cap.textContent = m && this.keys ? KEYS[m].map((k) => (k[0] === '@' ? word(k === '@space' ? 'key.space' : 'key.click') : k)).join('   ') : ''; }
}
