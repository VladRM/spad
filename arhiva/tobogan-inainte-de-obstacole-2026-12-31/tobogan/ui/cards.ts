/** The cards of the water slide: story, pause, lost, won; and the small row with the moves, which the menu shows, too. Data in, callbacks out; the living water stays visible behind them. While a card is shown, Esc and Enter belong to it. Sibling of src/cascada/ui/cards.ts. */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../tobogan.css';
import { at } from '../../act/ui/text.ts';
import { button, h, heart, star, type Child } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { auto, icon } from '../../ui/kit.ts';
import { STARS, type SlideStats, type Part } from '../types.ts';
import { crab, pearl, sign, type Sign } from './art.ts';
import { facts, st, type Fact, type Key } from './text.ts';

export type SlideCard =
  | { at: 'story'; mode: 'keys' | 'camera' | 'demo'; go: () => void; back: () => void; auto?: number }
  | { at: 'pause'; go: () => void; again: () => void; map: () => void }
  | { at: 'lost'; part: Part; again: () => void; map: () => void; auto?: number }
  | { at: 'won'; stats: SlideStats; /** only this part was played */ piece?: 0 | 1; next: () => void; again: () => void; map: () => void; auto?: number };
type Of<A extends SlideCard['at']> = Extract<SlideCard, { at: A }>;

const FIVE: { id: Sign; keys: string[] }[] = [{ id: 'jump', keys: ['W', '↑'] }, { id: 'duck', keys: ['S', '↓'] }, { id: 'side', keys: ['A', 'D'] }, { id: 'shield', keys: ['K'] }, { id: 'strike', keys: ['J'] }];
/** The five moves in one small row: what they are for, and the key for each, or what the body does. */
export function moves(keys: boolean) { return h('div', 'tb-moves', h('ul', '', ...FIVE.map((m) => h('li', '', sign(m.id), h('b', '', st(`do.${m.id}` as Key)), keys ? h('p', '', ...m.keys.map((k) => h('kbd', '', k))) : h('span', '', st(`body.${m.id}` as Key)))))); }
/** The whole story in one picture: he throws, the shield sends it back. */
const tale = () => h('div', 'tb-tale', crab(), pearl(), sign('shield'));
const title = (t: string) => { const e = h('h1', 'k-h1 dr-letter', t); e.dataset.t = t; return e; };

export class SlideCards {
  private readonly el = h('div', 'k k-cover j-cover gz-cover dr-cover tb-cover'); private card: SlideCard | null = null; private stopAuto = () => {};
  private readonly onKey = (e: KeyboardEvent) => this.key(e);
  constructor(root: HTMLElement) { this.el.hidden = true; root.append(this.el); addEventListener('keydown', this.onKey, true); }
  get current() { return this.card?.at ?? null; }
  hide() { this.stopAuto(); this.stopAuto = () => {}; this.card = null; this.el.hidden = true; this.el.replaceChildren(); }
  dispose() { this.hide(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
  /** Call again with the same card after a change of language. */
  show(c: SlideCard) {
    this.hide(); this.card = c; this.el.dataset.at = `tobogan-${c.at}`;
    this.el.replaceChildren(c.at === 'story' ? this.story(c) : c.at === 'pause' ? this.paused(c) : c.at === 'lost' ? this.lost(c) : this.won(c)); this.el.hidden = false; this.el.scrollTop = 0;
    const main = this.el.querySelector<HTMLButtonElement>('.j-main')!; main.focus({ preventScroll: true });
    if ('auto' in c && c.auto) this.stopAuto = auto(main, c.auto);
  }

  private story(c: Of<'story'>) {
    return this.scene('tb-story', tale(), h('p', 'k-over', st('place')), title(st('title')), h('p', 'k-lead', st('intro')), moves(c.mode === 'keys'), c.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), at('story.stand')),
      this.row(button('j-main', c.go, st(c.mode === 'demo' ? 'story.watch' : 'story.go')), button('j-second', c.back, tt('back'))));
  }
  private paused(c: Of<'pause'>) { return this.scene('gz-pause', title(tt('pause.title')), h('div', 'k-col', button('j-main', c.go, icon('play'), tt('pause.go')), button('j-second', c.again, icon('again'), tt('pause.restart')), button('j-second', c.map, icon('back'), tt('back')))); }
  private lost(c: Of<'lost'>) {
    return this.scene('gz-lost', h('div', 'tb-faces', crab(), pearl()), title(st('lost.title')), h('p', 'k-lead', st(`lost.${c.part}`)),
      h('ul', 'k-tiles', h('li', 'k-tile', h('div', 'dr-here', icon('again')), h('span', '', st('lost.here'))), h('li', 'k-tile', h('div', 'gz-hearts', heart(), heart(), heart(), heart(), heart()), h('span', '', st('lost.hearts')))),
      this.row(button('j-main', c.again, icon('again'), st('lost.go')), button('j-second', c.map, icon('back'), tt('back'))));
  }
  private won(c: Of<'won'>) {
    const p = c.piece, drawing = (f: Fact): Child => (f.id === 'pearls' ? pearl() : f.id === 'dodged' ? sign('side') : f.id === 'hearts' ? heart() : crab());
    return this.scene('gz-won tb-won', p === undefined ? h('div', 'tb-stars', ...Array.from({ length: STARS }, (_, i) => star(i < c.stats.stars))) : h('div', 'tb-faces', pearl()), title(st(p === undefined ? 'won.title' : 'piece.title')), h('p', 'k-lead', st(p === undefined ? 'won.lead' : `piece.${p}`)),
      h('ul', 'k-tiles', ...facts(c.stats).map((f) => { const e = h('li', 'k-tile', h('div', 'gz-fact', drawing(f), !!f.value && h('b', '', f.value)), h('span', '', f.text)); e.dataset.id = f.id; return e; })),
      this.row(button('j-main', c.next, st(p === undefined ? 'won.go' : 'piece.go')), button('j-second', c.again, icon('again'), tt('won.again')), button('j-second', c.map, icon('back'), tt('back'))));
  }
  private scene(cls: string, ...kids: Child[]) { return h('main', `k-scene k-out ${cls}`, ...kids); }
  private row(...kids: Child[]) { return h('div', 'k-row j-row', ...kids); }
  private key(e: KeyboardEvent) {
    const c = this.card; if (!c || e.metaKey || e.ctrlKey || e.altKey) return;
    // A key still held down from the slide must not press the golden button.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    const all = [...this.el.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], out = e.key === 'Escape' || (c.at === 'pause' && e.code === 'KeyP');
    if (!out && !d && !(e.key === 'Enter' && i < 0)) return;
    e.preventDefault(); e.stopImmediatePropagation();          // the menus of the page listen, too
    if (e.repeat) return;
    if (out) (c.at === 'story' ? c.back : c.at === 'pause' ? c.go : c.map)(); else if (d) all[(i + d + all.length) % all.length]!.focus(); else all[0]!.click();
  }
}
