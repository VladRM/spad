/** The cards of "Spinarea": before the way (three new things as moving pictures, the known ones small), won, lost. Same use as ActCards: data in, callbacks out, the living world stays visible behind.
 *  While a card is shown, Esc and Enter belong to it. */
import { auto, icon } from '../../ui/kit.ts';
import '../../joc/ui/joc.css';
import '../../act/ui/act.css';
import './titan.css';
import { Films, type ActMode } from '../../act/ui/cards.ts';
import type { Hand } from '../../comun/ui/figure.ts';
import { at, type ActKey } from '../../act/ui/text.ts';
import { button, h, heart, helper, type Child } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import type { Part, TitanStats } from '../types.ts';
import { TitanPicto, type TitanMove } from './picto.ts';
import { titanFacts, wt, type TitanFact, type TitanKey } from './text.ts';

type Do = () => void;
/** `auto`: the main button presses itself after that many ms (the player stands far from the keyboard). */
export type TitanCard =
  | { at: 'story'; mode: ActMode; hand?: Hand; go: Do; back: Do; auto?: number }
  | { at: 'won'; stats: TitanStats; /** to the Scorpion */ next: Do | null; again: Do; map: Do; auto?: number }
  | { at: 'lost'; /** the part that starts again */ part: Part; again: Do; map: Do; auto?: number };

/** What is new, with its keys: '#…' = words of ours, '@…' = words of the act level, the rest are keys. */
const NEW: { move: 'raise' | 'throw' | 'cut'; keys: string[] }[] = [{ move: 'raise', keys: ['#key.hold', 'E'] }, { move: 'throw', keys: ['#key.free', 'E'] }, { move: 'cut', keys: ['@key.click'] }];
const KNOWN: { move: TitanMove; word: ActKey; keys: string[] }[] = [{ move: 'side', word: 'move.step', keys: ['A', 'D'] }, { move: 'jump', word: 'move.jump', keys: ['@key.space'] }, { move: 'duck', word: 'move.duck', keys: ['S'] }, { move: 'shield', word: 'move.shield', keys: ['K'] }];
const FILM: Record<Exclude<TitanFact['id'], 'hearts'>, TitanMove> = { triples: 'throw', stolen: 'raise', caught: 'raise', reflected: 'shield', cuts: 'cut', perfect: 'side', jumps: 'jump', ducks: 'duck', dashes: 'side' };

export class TitanCards {
  private readonly el = h('div', 'k k-cover j-cover a-cover t-cover');
  private card: TitanCard | null = null; private stopAuto: Do = () => {}; private pics: TitanPicto[] = [];
  private readonly films = new Films(() => this.pics);
  private readonly onKey = (e: KeyboardEvent) => this.key(e);
  constructor(root: HTMLElement) { this.el.hidden = true; root.append(this.el); addEventListener('keydown', this.onKey, true); }
  get current(): TitanCard['at'] | null { return this.card?.at ?? null; }
  hide() { this.stopAuto(); this.stopAuto = () => {}; this.films.stop(); this.pics = []; this.card = null; this.el.hidden = true; this.el.replaceChildren(); }
  dispose() { this.hide(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
  /** Call again with the same card after a change of language. */
  show(c: TitanCard) {
    this.hide(); this.card = c; this.el.dataset.at = `titan-${c.at}`;
    this.el.replaceChildren(c.at === 'story' ? this.story(c) : c.at === 'won' ? this.won(c) : this.lost(c));
    this.el.hidden = false; this.films.start();
    const main = this.el.querySelector<HTMLButtonElement>('.j-main')!;
    main.focus({ preventScroll: true });
    if (c.auto) this.stopAuto = auto(main, c.auto);
  }
  private film(move: TitanMove, hand?: Hand, size = 300) { const p = new TitanPicto(move, { hand, size }); this.pics.push(p); return p.el; }

  private story(c: Extract<TitanCard, { at: 'story' }>) {
    const keys = (all: string[]) => c.mode === 'keys' && h('span', 'a-keys', ...all.map((x) => (x[0] === '#' ? h('span', '', wt(x.slice(1) as TitanKey)) : h('kbd', '', x[0] === '@' ? at(x.slice(1) as ActKey) : x))));
    return this.scene('t-story', h('p', 'k-over', wt('place')), h('h1', 'k-h1', wt('title')), h('p', 'k-lead', wt('intro')),
      h('ul', 'k-tiles t-new', ...NEW.map((m) => h('li', 'k-tile lit', this.film(m.move, c.hand, 420), h('p', '', h('b', '', wt(`new.${m.move}`)), h('span', '', wt(`new.${m.move}Sub`))), keys(m.keys)))),
      h('div', 't-known', h('span', '', wt('known')), h('ul', '', ...KNOWN.map((m) => h('li', '', this.film(m.move, c.hand, 160), h('div', '', h('b', '', at(m.word)), keys(m.keys)))))),
      c.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), at('story.stand')),
      this.row(button('j-main', c.go, wt(c.mode === 'demo' ? 'story.watch' : 'story.go')), button('j-second', c.back, tt('back'))));
  }
  private won(c: Extract<TitanCard, { at: 'won' }>) {
    const fact = (f: TitanFact) => h('li', 'k-tile a-fact', h('div', '', f.id === 'hearts' ? heart() : this.film(FILM[f.id]), f.id !== 'hearts' && h('b', '', f.value)), h('span', '', f.text));
    return this.scene('a-won t-won', h('p', 'k-over', wt('won.over')), h('h1', 'k-h1', wt('won.title')), h('p', 'k-lead', wt('won.sub')),
      h('ul', 'k-tiles', ...titanFacts(c.stats).map(fact)),
      this.row(c.next ? button('j-main', c.next, wt('won.next')) : button('j-main', c.map, tt('won.map')), button('j-second', c.again, icon('again'), tt('won.again')), !!c.next && button('j-second', c.map, icon('map'), tt('won.map'))));
  }
  private lost(c: Extract<TitanCard, { at: 'lost' }>) {
    return this.scene('j-lost', helper(), h('h1', 'k-h1', wt('lost.title')), h('p', 'k-lead', wt(`lost.sub.${c.part}`)),
      this.row(button('j-main', c.again, icon('again'), wt('lost.go')), button('j-second', c.map, icon('map'), tt('won.map'))));
  }
  private scene(cls: string, ...kids: Child[]) { return h('main', `k-scene k-out ${cls}`, ...kids); }
  private row(...kids: Child[]) { return h('div', 'k-row j-row', ...kids); }
  private key(e: KeyboardEvent) {
    const c = this.card;
    if (!c || e.metaKey || e.ctrlKey || e.altKey) return;
    const all = [...this.el.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (e.key !== 'Escape' && !d && !(e.key === 'Enter' && i < 0)) return;
    e.preventDefault(); e.stopImmediatePropagation();          // the menus of the page listen, too
    if (e.repeat) return;
    if (e.key === 'Escape') (c.at === 'story' ? c.back : c.map)(); else if (d) all[(i + d + all.length) % all.length]!.focus(); else all[0]!.click();
  }
}
