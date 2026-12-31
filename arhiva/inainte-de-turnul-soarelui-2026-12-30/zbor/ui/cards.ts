/** The cards of the flight: story, pause, lost, won; and the small row with all moves, which the menu shows, too. Data in, callbacks out; the living sky stays visible behind them. While a card is shown, Esc and Enter belong to it. Sibling of src/pod/ui/cards.ts. */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../zbor.css';
import { at } from '../../act/ui/text.ts';
import { button, h, heart, type Child } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { pic } from '../../pod/ui/picto.ts';
import { art, auto, icon } from '../../ui/kit.ts';
import type { Chapter, FlightStats } from '../types.ts';
import { head, sign, sun, type Sign } from './hud.ts';
import { facts, ft, type Fact, type FlightKey } from './text.ts';

export type FlightCard =
  | { at: 'story'; mode: 'keys' | 'camera' | 'demo'; go: () => void; back: () => void; /** straight to the fight; offered to who has been there before */ skip?: () => void; auto?: number }
  | { at: 'pause'; go: () => void; again: () => void; map: () => void; skip?: () => void }
  | { at: 'lost'; chapter: Chapter; again: () => void; map: () => void; auto?: number }
  | { at: 'won'; stats: FlightStats; /** only this chapter was played: not yet the sun */ piece?: 0 | 1; next: () => void; again: () => void; map: () => void; auto?: number };
type Of<A extends FlightCard['at']> = Extract<FlightCard, { at: A }>;

const SIX: { id: 'fly' | 'dive' | 'flap' | 'slash' | 'shield' | 'raise'; sign: Sign; keys: string[] }[] = [{ id: 'fly', sign: 'fly', keys: ['A', 'D', '←', '→'] }, { id: 'dive', sign: 'down', keys: ['S', '↓'] }, { id: 'flap', sign: 'up', keys: ['W', '@key.space'] }, { id: 'slash', sign: 'slash', keys: ['J', '@key.click'] }, { id: 'shield', sign: 'shield', keys: ['K'] }, { id: 'raise', sign: 'raise', keys: ['~key.hold', 'E'] }];
/** All six moves in one small row: what happens, and the keys for it, or what the body does. */
export function moves(keys: boolean) {
  const cap = (k: string) => (k[0] === '~' ? h('small', '', ft(k.slice(1) as FlightKey)) : h('kbd', '', k[0] === '@' ? ft(k.slice(1) as FlightKey) : k));
  return h('ul', 'zb-moves', ...SIX.map((m) => h('li', '', sign(m.sign), h('b', '', ft(`do.${m.id}`)), keys ? h('p', '', ...m.keys.map(cap)) : h('span', '', ft(`body.${m.id}`)))));
}
/** The whole story in one picture: he flees with the sun in his net, you are behind him. */
const chase = () => h('div', 'zb-chase', head(0), art('zb-dash', '0 0 90 40', '<path d="M4 20H62M20 8H50M20 32H50" stroke="#8ff4ff" stroke-width="5" opacity=".8"/>'), h('div', 'zb-net', sun(), art('', '0 0 64 64', [['M14 -4Q8 30 18 62', 0], ['M50 -4Q56 30 46 62', 0], ['M2 22Q32 34 62 22', 0], ['M4 46Q32 56 60 46', 0]].map(([d]) => `<path d="${d}" stroke="#1c1526" stroke-width="7"/><path d="${d}" stroke="#aeb4c8" stroke-width="3.600" stroke-dasharray="6 4.500"/>`).join(''))), pic('dragon'));
const title = (t: string) => { const e = h('h1', 'k-h1 dr-letter', t); e.dataset.t = t; return e; };

export class FlightCards {
  private readonly el = h('div', 'k k-cover j-cover gz-cover dr-cover zb-cover'); private card: FlightCard | null = null; private stopAuto = () => {};
  private readonly onKey = (e: KeyboardEvent) => this.key(e);
  constructor(root: HTMLElement) { this.el.hidden = true; root.append(this.el); addEventListener('keydown', this.onKey, true); }
  get current() { return this.card?.at ?? null; }
  hide() { this.stopAuto(); this.stopAuto = () => {}; this.card = null; this.el.hidden = true; this.el.replaceChildren(); }
  dispose() { this.hide(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
  /** Call again with the same card after a change of language. */
  show(c: FlightCard) {
    this.hide(); this.card = c; this.el.dataset.at = `zbor-${c.at}`;
    this.el.replaceChildren(c.at === 'story' ? this.story(c) : c.at === 'pause' ? this.paused(c) : c.at === 'lost' ? this.lost(c) : this.won(c)); this.el.hidden = false; this.el.scrollTop = 0;
    const main = this.el.querySelector<HTMLButtonElement>('.j-main')!; main.focus({ preventScroll: true });
    if ('auto' in c && c.auto) this.stopAuto = auto(main, c.auto);
  }

  private story(c: Of<'story'>) {
    return this.scene('zb-story', chase(), h('p', 'k-over', ft('place')), title(ft('title')), h('p', 'k-lead', ft('intro')), moves(c.mode === 'keys'), c.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), at('story.stand')),
      this.row(button('j-main', c.go, ft(c.mode === 'demo' ? 'story.watch' : 'story.go')), !!c.skip && button('j-second', c.skip, ft('story.skip')), button('j-second', c.back, tt('back'))));
  }
  private paused(c: Of<'pause'>) {
    return this.scene('gz-pause', title(tt('pause.title')), h('div', 'k-col', button('j-main', c.go, icon('play'), tt('pause.go')), button('j-second', c.again, icon('again'), tt('pause.restart')), !!c.skip && button('j-second', c.skip, icon('sword'), ft('story.skip')), button('j-second', c.map, icon('back'), tt('back'))));
  }
  private lost(c: Of<'lost'>) {
    return this.scene('gz-lost', h('div', 'zb-faces', head(0), c.chapter ? sun() : head(1)), title(ft('lost.title')), h('p', 'k-lead', ft(`lost.${c.chapter}`)),
      h('ul', 'k-tiles', h('li', 'k-tile', h('div', 'dr-here', icon('again')), h('span', '', ft('lost.here'))), h('li', 'k-tile', h('div', 'gz-hearts', heart(), heart(), heart()), h('span', '', ft('lost.hearts')))),
      this.row(button('j-main', c.again, icon('again'), ft('lost.go')), button('j-second', c.map, icon('back'), tt('back'))));
  }
  private won(c: Of<'won'>) {
    const p = c.piece, drawing = (f: Fact): Child => (f.id === 'pups' ? head(0) : f.id === 'sparks' ? icon('light') : f.id === 'hearts' ? heart() : f.id === 'time' ? icon('clock') : f.id === 'chains' ? sign('chain') : sign('slash'));
    return this.scene('gz-won zb-won', p === undefined ? h('div', 'zb-faces', head(1), sun(), head(0)) : h('div', 'zb-faces', head(0)), title(ft(p === undefined ? 'won.title' : 'piece.title')), h('p', 'k-lead', ft(p === undefined ? 'won.lead' : `piece.${p}`)),
      h('ul', 'k-tiles', ...facts(c.stats).map((f) => { const e = h('li', 'k-tile', h('div', 'gz-fact', drawing(f), !!f.value && h('b', '', f.value)), h('span', '', f.text)); e.dataset.id = f.id; return e; })),
      this.row(button('j-main', c.next, ft(p === undefined ? 'won.go' : 'piece.go')), button('j-second', c.again, icon('again'), tt('won.again')), button('j-second', c.map, icon('back'), tt('back'))));
  }
  private scene(cls: string, ...kids: Child[]) { return h('main', `k-scene k-out ${cls}`, ...kids); }
  private row(...kids: Child[]) { return h('div', 'k-row j-row', ...kids); }
  private key(e: KeyboardEvent) {
    const c = this.card; if (!c || e.metaKey || e.ctrlKey || e.altKey) return;
    // A key still held down from the flight must not press the golden button.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    const all = [...this.el.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], out = e.key === 'Escape' || (c.at === 'pause' && e.code === 'KeyP');
    if (!out && !d && !(e.key === 'Enter' && i < 0)) return;
    e.preventDefault(); e.stopImmediatePropagation();          // the menus of the page listen, too
    if (e.repeat) return;
    if (out) (c.at === 'story' ? c.back : c.at === 'pause' ? c.go : c.map)(); else if (d) all[(i + d + all.length) % all.length]!.focus(); else all[0]!.click();
  }
}
