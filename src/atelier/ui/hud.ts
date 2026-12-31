/**
 * Everything written over level 1. Only reads the view, the events and two places on the screen (helper, robot). Sibling of src/zbor/ui/hud.ts.
 *   Top left = hearts, only when he throws. Edge = one small word with a picture, when a move is new. Beside who speaks = a bubble. Under the top, at the side of the hearts = a short cheer. Bottom left = the name of a part, for a moment. The middle stays empty: there the blocks are.
 */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../atelier.css';
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import { getLang } from '../../comun/i18n.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { art, icon } from '../../ui/kit.ts';
import { lineAngle } from '../sim.ts';
import { HEARTS, type Ask, type AtelierEvent, type AtelierView, type Part, type Text } from '../types.ts';
import { GOALS, PARTS, WORDS, wt, wx } from './text.ts';

export interface Spots { helper: { x: number; y: number; shown: boolean }; robot: { x: number; y: number; shown: boolean } }
const TITLE = 2.8, CHEER = { breath: 1.2, back: 1.1, clean: 0.7, spark: 2.2 } as const, HINT = 6, INK = '#1c1526';
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); }, clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const o = (d: string, fill: string, w = 3) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`, line = (d: string, c: string, w: number) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
const GEM = 'M34 30L60 18L88 32L96 62L82 90L50 98L26 80L22 52Z', gem = o(GEM, '#e9dcf0', 3.4) + '<path d="M34 30L52 48L60 18M52 48L88 32M52 48L50 98M52 48L22 52M52 48L96 62" stroke="#b9a2cc" stroke-width="2"/><circle cx="60" cy="62" r="13" fill="#ffb43a" opacity=".85"/>';
/** The helper's face, 64 x 64. */
export const bolt = () => art('at-face', '0 0 64 64', line('M32 14V5', INK, 7) + line('M32 14V5', '#c98a35', 3.4) + `<circle cx="32" cy="5" r="4" fill="#8ff4ff" stroke="${INK}" stroke-width="2.4"/>` + o('M32 11C48 11 56 22 56 35C56 50 46 58 32 58S8 50 8 35C8 22 16 11 32 11Z', '#e2a63e', 3.4) + `<circle cx="32" cy="35" r="17" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="34" cy="36" r="8.500" fill="${INK}"/><circle cx="31" cy="32" r="3" fill="#fff"/>`);
/** The robot's head as he laughs. */
export const robo = () => art('at-face', '0 0 64 64', line('M32 14V6', INK, 8) + `<circle cx="32" cy="6" r="5" fill="#ff9a2a" stroke="${INK}" stroke-width="2.6"/>` + o('M10 18H54L58 50Q32 60 6 50Z', '#f3e6cf', 3.4) + line('M15 33Q21 24 27 33M37 33Q43 24 49 33', INK, 4) + o('M20 41Q32 45 44 41Q42 53 32 53Q22 53 20 41Z', '#5a2230', 2.6));
const SIGNS: Record<Ask, string> = {
  line: `<g class="at-turn">${gem}<path d="M6 60H114" stroke="${INK}" stroke-width="13"/><path d="M8 60H112" stroke="#fff" stroke-width="7"/><g class="at-run"><circle cx="14" cy="60" r="9" fill="#8ff4ff" stroke="${INK}" stroke-width="3"/></g></g>`,
  any: `<g transform="translate(34 60) scale(1.25)"><g class="at-cut">${o('M0 -38C36 -20 36 20 0 38C20 16 20 -16 0 -38Z', '#8ff4ff')}</g></g>`, wait: o('M46 34H54V86H46ZM66 34H74V86H66Z', '#ffd45a', 3) + `<circle cx="60" cy="60" r="41" stroke="#ffd45a" stroke-width="5"/>`,
  raise: `<g transform="translate(60 70) scale(1.2)" class="at-up">${[-60, -30, 0, 30, 60].map((a) => `<path d="M0 -41V-49" transform="rotate(${a} 0 -8)" stroke="#8ff4ff" stroke-width="4"/>`).join('')}${o('M-4 12V-26L0 -34L4 -26V12Z', '#dffcff', 2.6)}${o('M-11 12H11V17H-11Z', '#e0a24a', 2.4)}${o('M-3 17H3V29H-3Z', '#6b3f2a', 2.2)}</g>`,
};
export const sign = (what: Ask) => art('at-sign', '0 0 120 120', `<circle cx="60" cy="60" r="56" fill="#0d1236" fill-opacity=".95"/><circle cx="60" cy="60" r="56" stroke="${INK}" stroke-width="7"/><circle cx="60" cy="60" r="56" stroke="#c98a35" stroke-width="3.600"/>${SIGNS[what]}`);
const KEY: Record<Ask, () => string> = { line: () => wt('key.drag'), any: () => `${wt('key.click')} / J`, wait: () => '', raise: () => `${wt('key.hold')} E` };
const letter = (e: HTMLElement, t: string) => { e.textContent = t; e.dataset.t = t; };

export class AtelierHud {
  keys = true; hand: 'left' | 'right' = 'right';
  private readonly el = h('div', 'k j-hud gz-hud dr-hud at-hud'); private readonly hearts = h('div', 'j-hearts at-hearts', ...Array.from({ length: HEARTS }, heart));
  private readonly signs = (Object.keys(SIGNS) as Ask[]).map((k) => [k, sign(k)] as const); private readonly word = h('b', 'k-shout'); private readonly cap = h('kbd'); private readonly hint = h('div', 'at-hint', h('div', 'at-signs', ...this.signs.map(([, e]) => e)), this.word, this.cap); private readonly brief = new Brief<Ask>();
  private readonly cheer = h('div', 'k-shout dr-letter at-cheer'); private readonly said = h('span'); private readonly bubble = h('div', 'at-say', this.said); private readonly count = h('small'); private readonly name = h('b', 'k-shout dr-letter'); private readonly goal = h('span', 'k-shout'); private readonly who = h('div', 'gz-heads'); private readonly title = h('div', 'gz-title', this.who, h('div', '', this.count, this.name, this.goal));
  private readonly harm = h('div', 'gz-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;
  private w = 1; private u = 1; private lang = ''; private why = ''; private left = -1; private ask: Ask | null = null; private wanted: Ask | null = null; private askFor = 0; private titleLeft = 0; private part: Part | null = null; private cheerLeft = 0; private sayLeft = 0; private text: Text | null = null; private him: 'helper' | 'enemy' = 'helper'; private bx = NaN; private by = NaN; private turn = '';
  private readonly resize = () => { this.w = innerWidth; this.u = Math.min(innerWidth / 100, innerHeight / 56.25); this.bx = NaN; };
  constructor(root: HTMLElement, on: { onPause?: () => void } = {}) {
    this.hearts.setAttribute('role', 'img'); for (const e of [this.cheer, this.title, this.bubble, this.stop]) e.setAttribute('role', 'status'); this.pause = button('j-pausebtn', () => on.onPause?.(), icon('pause')); this.pause.hidden = !on.onPause; for (const k of ['pointerdown', 'mousedown']) this.pause.addEventListener(k, (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('click', () => this.pause.blur());
    dress(this.hint); this.el.append(this.harm, this.hearts, this.pause, this.cheer, this.bubble, this.title, this.hint, this.stop); this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  reset() { this.titleLeft = this.cheerLeft = this.sayLeft = 0; this.left = -1; this.bx = NaN; this.brief.clear(); this.wanted = this.ask = null; for (const e of [this.hint, this.title, this.cheer, this.bubble]) toggle(e, 'on', false); }
  onEvent(e: AtelierEvent, _v: AtelierView) {
    switch (e.type) {
      case 'part': this.part = e.index; this.titleLeft = TITLE; this.who.replaceChildren(e.index === 2 ? robo() : bolt()); this.letter(); break; case 'say': this.text = e.text; this.him = e.who; this.said.textContent = wx(e.text); this.sayLeft = Math.max(1.3, e.ms / 1000); this.bx = NaN; toggle(this.bubble, 'his', e.who === 'enemy'); break;
      case 'done': if (e.breath) this.cry('breath'); break; case 'cut': if (e.clean && e.by === 'you' && this.cheerLeft <= 0 && e.of === 1) this.cry('clean'); break; case 'snip': if (e.clean) this.cry('back'); break; case 'light': this.cry('spark'); break;
      case 'hurt': this.harm.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.12 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); break; case 'won': case 'lost': this.titleLeft = this.sayLeft = 0; break; case 'retry': this.reset(); break;
    }
  }
  private letter() { const n = this.part; if (n === null) return; this.count.textContent = wt('plate', { n: n + 1 }); letter(this.name, wx(PARTS[n])); this.goal.textContent = wx(GOALS[n]); }
  private cry(k: keyof typeof CHEER) { this.cheerLeft = CHEER[k]; letter(this.cheer, wt(`big.${k}`)); this.cheer.animate([{ scale: 0.6 }, { scale: 1 }], { duration: 200, easing: 'cubic-bezier(.2, 1.5, .4, 1)' }); }
  update(v: AtelierView, spots: Spots, dt: number) {
    if (this.el.hidden) return; const lang = getLang(), paused = v.state === 'paused', calm = paused ? 0 : dt, play = v.state === 'play'; if (lang !== this.lang) { this.lang = lang; this.why = '?'; this.left = -1; this.pause.setAttribute('aria-label', wt('pause')); this.letter(); if (this.ask) this.write(this.ask); if (this.text) this.said.textContent = wx(this.text); }
    if (this.left !== v.hero.hearts) { this.left = v.hero.hearts; for (let i = 0; i < HEARTS; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= this.left); toggle(c, 'last', this.left === 1 && i === 0); } this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: this.left, of: HEARTS })); } toggle(this.hearts, 'on', v.part === 2 && v.scene !== 'light');
    this.titleLeft -= calm; this.cheerLeft -= calm; this.sayLeft -= calm; const why = paused && v.why !== 'user' ? v.why ?? '' : '', s = this.him === 'enemy' ? spots.robot : spots.helper, says = this.sayLeft > 0 && !why && !!this.text;
    if (says) this.follow(s, calm); toggle(this.bubble, 'on', says); toggle(this.title, 'on', this.titleLeft > 0 && !why); toggle(this.cheer, 'on', this.cheerLeft > 0 && !why); this.guide(v, play, calm);
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }
  private guide(v: AtelierView, play: boolean, dt: number) {
    const want = play ? v.hint : null; if (want !== this.wanted) { this.wanted = want; this.askFor = 0; this.brief.clear(); } else this.askFor += dt; const ask = this.brief.pass(want, want === 'raise' ? Infinity : HINT - this.askFor);
    if (ask === 'line') { const b = v.blocks.find((x) => x.state !== 'done'), l = b?.lines.find((x) => !x.cut); if (b && l) { const a = `${Math.round(-lineAngle(b, l) / 5) * 5}deg`; if (a !== this.turn) this.hint.style.setProperty('--turn', this.turn = a); } }
    if (ask === this.ask) return; this.ask = ask; this.hint.getAnimations().forEach((a) => a.cancel()); if (!ask) { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000 }); return; } this.write(ask); this.hint.classList.add('on'); this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
  }
  private write(ask: Ask) { for (const [k, e] of this.signs) toggle(e, 'on', k === ask); this.word.textContent = wx(WORDS[ask]); this.cap.textContent = KEY[ask](); this.cap.hidden = !this.keys || !this.cap.textContent; }
  /** Beside the head of who speaks, inside the picture, above the middle. */
  private follow(s: { x: number; y: number }, dt: number) { const { u, w } = this, first = Number.isNaN(this.bx), x = clamp(s.x, u * 13, w - u * 13), y = clamp(s.y - u * 1.2, u * 7.5, u * 22), k = first ? 1 : 1 - Math.exp(-dt * 9); this.bx = first ? x : this.bx + (x - this.bx) * k; this.by = first ? y : this.by + (y - this.by) * k; this.bubble.style.transform = `translate3d(${this.bx.toFixed(1)}px, ${this.by.toFixed(1)}px, 0) translate(-50%, -100%)`; }
}
