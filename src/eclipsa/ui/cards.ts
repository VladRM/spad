/** The cards of the eclipse: story, pause, lost, won; and the small row with all moves, which the menu shows, too. Data in, callbacks out. While a card is shown, Esc and Enter belong to it. Sibling of src/zbor/ui/cards.ts. */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../eclipsa.css';
import { at } from '../../act/ui/text.ts';
import { button, h, heart, type Child } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { art, auto, icon } from '../../ui/kit.ts';
import type { Stats } from '../types.ts';
import { eclipse, pup, sign, type Sign } from './hud.ts';
import { facts, ft, howFar, type EclipseKey, type Fact } from './text.ts';

export type EclipseCard =
  | { at: 'story'; mode: 'keys' | 'camera' | 'demo'; go: () => void; back: () => void; auto?: number }
  | { at: 'pause'; go: () => void; again: () => void; map: () => void }
  | { at: 'lost'; /** how much of him has its colours again, 0..1 */ lit: number; again: () => void; map: () => void; auto?: number }
  | { at: 'won'; stats: Stats; hearts: number; /** only one part was played: not yet the sunrise */ part?: boolean; next: () => void; again: () => void; map: () => void; auto?: number };
type Of<A extends EclipseCard['at']> = Extract<EclipseCard, { at: A }>;

const FIVE: { id: 'move' | 'aim' | 'slash' | 'shield' | 'raise'; sign: Sign; keys: string[] }[] = [{ id: 'move', sign: 'move', keys: ['A', 'D', 'S', '@key.space'] }, { id: 'aim', sign: 'aim', keys: ['@key.mouse'] }, { id: 'slash', sign: 'slash', keys: ['J', '@key.click'] }, { id: 'shield', sign: 'shield', keys: ['K'] }, { id: 'raise', sign: 'raise', keys: ['~key.hold', 'E'] }];
/** All moves in one small row: what happens, and the keys for it, or what the body does. */
export function moves(keys: boolean) {
  const cap = (k: string) => (k[0] === '~' ? h('small', '', ft(k.slice(1) as EclipseKey)) : h('kbd', '', k[0] === '@' ? ft(k.slice(1) as EclipseKey) : k));
  return h('ul', 'ec-moves', ...FIVE.map((m) => h('li', '', sign(m.sign), h('b', '', ft(`do.${m.id}`)), keys ? h('p', '', ...m.keys.map(cap)) : h('span', '', ft(`body.${m.id}`)))));
}
/** The whole story in one picture: the sun is covered, your sword holds the last light. */
const picture = () => h('div', 'ec-story', eclipse(), art('ec-dash', '0 0 90 40', '<path d="M4 34L82 8" stroke="#8ff4ff" stroke-width="7"/><path d="M4 34L82 8" stroke="#fff" stroke-width="2.4"/>'), pup());
const title = (t: string) => { const e = h('h1', 'k-h1 dr-letter', t); e.dataset.t = t; return e; };

export class EclipseCards {
  private readonly el = h('div', 'k k-cover j-cover gz-cover dr-cover ec-cover'); private card: EclipseCard | null = null; private stopAuto = () => {};
  private readonly onKey = (e: KeyboardEvent) => this.key(e);
  constructor(root: HTMLElement) { this.el.hidden = true; root.append(this.el); addEventListener('keydown', this.onKey, true); }
  get current() { return this.card?.at ?? null; }
  hide() { this.stopAuto(); this.stopAuto = () => {}; this.card = null; this.el.hidden = true; this.el.replaceChildren(); }
  dispose() { this.hide(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
  /** Call again with the same card after a change of language. */
  show(c: EclipseCard) {
    this.hide(); this.card = c; this.el.dataset.at = `eclipsa-${c.at}`;
    this.el.replaceChildren(c.at === 'story' ? this.story(c) : c.at === 'pause' ? this.paused(c) : c.at === 'lost' ? this.lost(c) : this.won(c)); this.el.hidden = false; this.el.scrollTop = 0;
    const main = this.el.querySelector<HTMLButtonElement>('.j-main')!; main.focus({ preventScroll: true });
    if ('auto' in c && c.auto) this.stopAuto = auto(main, c.auto);
  }

  private story(c: Of<'story'>) {
    return this.scene('ec-tale', picture(), h('p', 'k-over', ft('place')), title(ft('title')), h('p', 'k-lead', ft('intro')), moves(c.mode === 'keys'), c.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), at('story.stand')),
      this.row(button('j-main', c.go, ft(c.mode === 'demo' ? 'story.watch' : 'story.go')), button('j-second', c.back, tt('back'))));
  }
  private paused(c: Of<'pause'>) {
    return this.scene('gz-pause', title(tt('pause.title')), h('div', 'k-col', button('j-main', c.go, icon('play'), tt('pause.go')), button('j-second', c.again, icon('again'), tt('pause.restart')), button('j-second', c.map, icon('back'), tt('back'))));
  }
  /** Stands at the bottom: the half painted dragon above it shows how far he came. */
  private lost(c: Of<'lost'>) {
    return this.scene('ec-lost', title(ft('lost.title')), h('p', 'k-lead', ft(howFar(c.lit))), h('p', 'k-soft', ft('lost.here')),
      this.row(button('j-main', c.again, icon('again'), ft('lost.go')), button('j-second', c.map, icon('back'), tt('back'))));
  }
  private won(c: Of<'won'>) {
    const drawing = (f: Fact): Child => (f.id === 'time' ? icon('clock') : f.id === 'hearts' ? heart() : sign(f.id === 'shades' ? 'sweep' : 'aim'));
    return this.scene('gz-won ec-won', h('div', 'ec-story', eclipse(c.part ? '' : 'ec-free'), pup()), title(ft(c.part ? 'part.title' : 'won.title')), h('p', 'k-lead', ft(c.part ? 'part.lead' : 'won.lead')),
      h('ul', 'k-tiles', ...facts(c.stats, c.hearts).map((f) => { const e = h('li', 'k-tile', h('div', 'gz-fact', drawing(f), h('b', '', f.value)), h('span', '', f.text)); e.dataset.id = f.id; return e; })),
      this.row(button('j-main', c.next, ft('won.go')), button('j-second', c.again, icon('again'), tt('won.again'))));
  }
  private scene(cls: string, ...kids: Child[]) { return h('main', `k-scene k-out ${cls}`, ...kids); }
  private row(...kids: Child[]) { return h('div', 'k-row j-row', ...kids); }
  private key(e: KeyboardEvent) {
    const c = this.card; if (!c || e.metaKey || e.ctrlKey || e.altKey) return;
    // A key still held down from the fight must not press the golden button.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    const all = [...this.el.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], out = e.key === 'Escape' || (c.at === 'pause' && e.code === 'KeyP');
    if (!out && !d && !(e.key === 'Enter' && i < 0)) return;
    e.preventDefault(); e.stopImmediatePropagation();          // the menus of the page listen, too
    if (e.repeat) return;
    if (out) (c.at === 'story' ? c.back : c.at === 'pause' ? c.go : c.map)(); else if (d) all[(i + d + all.length) % all.length]!.focus(); else all[0]!.click();
  }
}
