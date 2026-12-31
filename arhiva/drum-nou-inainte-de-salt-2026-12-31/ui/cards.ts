/** The cards of the road: story (six moves), pause, lost, won. Data in, callbacks out; the living town stays visible behind them. While a card is shown, Esc and Enter belong to it. Sibling of src/garzi/ui/cards.ts. */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import './drum-ui.css';
import '../drum.css';
import { at } from '../../act/ui/text.ts';
import type { Hand } from '../../comun/ui/figure.ts';
import { Reel } from '../../garzi/ui/picto.ts';
import { button, h, heart, helper, type Child } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { auto, icon } from '../../ui/kit.ts';
import type { RoadCard, RoadCarding } from '../look.ts';
import type { Part } from '../types.ts';
import { lamp, pic, picture, RoadFilm, TownFilm, type Lesson, type Pic } from './picto.ts';
import { facts, rt, type Fact, type RoadKey } from './text.ts';

type Of<A extends RoadCard['at']> = Extract<RoadCard, { at: A }>;
const SIX: { what: Lesson; keys: string[] }[] = [{ what: 'side', keys: ['A', 'D'] }, { what: 'jump', keys: ['@key.space'] }, { what: 'duck', keys: ['S'] }, { what: 'shield', keys: ['K'] }, { what: 'slash', keys: ['@key.click'] }, { what: 'special', keys: ['E'] }];
const CAST: Record<Part, Pic[]> = { 0: ['lance'], 1: ['lance', 'lance'], 2: ['bow', 'hammer'] };
const BULBS = 5;

const head = (t: string) => { const e = h('h1', 'k-h1 dr-letter', t); e.dataset.t = t; return e; };

export class RoadCards implements RoadCarding {
  private readonly el = h('div', 'k k-cover j-cover gz-cover dr-cover');
  private card: RoadCard | null = null; private stopAuto = () => {}; private hand: Hand = 'right';
  private readonly reel = new Reel(); private films: { draw(t: number): void }[] = [];
  private readonly onKey = (e: KeyboardEvent) => this.key(e);
  constructor(root: HTMLElement) { this.el.hidden = true; root.append(this.el); addEventListener('keydown', this.onKey, true); }
  get current() { return this.card?.at ?? null; }
  hide() { this.stopAuto(); this.stopAuto = () => {}; this.reel.stop(); this.films = []; this.card = null; this.el.hidden = true; this.el.replaceChildren(); }
  dispose() { this.hide(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
  /** Call again with the same card after a change of language. */
  show(c: RoadCard) {
    this.hide(); this.card = c; this.el.dataset.at = `drum-${c.at}`; if (c.at === 'story') this.hand = c.hand;
    this.el.replaceChildren(c.at === 'story' ? this.story(c) : c.at === 'pause' ? this.paused(c) : c.at === 'lost' ? this.lost(c) : this.won(c)); this.el.hidden = false; this.el.scrollTop = 0;
    if (this.films.length) this.reel.start((t) => { for (const f of this.films) f.draw(t); });
    const main = this.el.querySelector<HTMLButtonElement>('.j-main')!; main.focus({ preventScroll: true });
    if ('auto' in c && c.auto) this.stopAuto = auto(main, c.auto);
  }

  private story(c: Of<'story'>) {
    const keys = c.mode === 'keys', cap = (k: string) => h('kbd', '', k[0] === '@' ? rt(k.slice(1) as RoadKey) : k);
    const tile = ({ what, keys: ks }: (typeof SIX)[number]) => {
      const film = new RoadFilm(what, c.hand); this.films.push(film);
      return h('li', `k-tile${what === 'slash' || what === 'special' ? ' lit' : ''}`, film.el, h('b', '', rt(keys && what === 'shield' ? 'do.shieldKeys' : `do.${what}`)), keys && h('p', 'gz-keys', ...ks.map(cap), what === 'special' && rt('key.hold')));
    };
    return this.scene('dr-story', h('p', 'k-over', rt('place')), head(rt('title')), h('p', 'k-lead', rt('intro')), h('ul', 'k-tiles', ...SIX.map(tile)),
      c.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), at('story.stand')),
      this.row(button('j-main', c.go, rt(c.mode === 'demo' ? 'story.watch' : 'story.go')), !!c.skip && button('j-second', c.skip, rt('story.skip')), button('j-second', c.back, tt('back'))));
  }
  private paused(c: Of<'pause'>) {
    return this.scene('gz-pause', head(tt('pause.title')), h('div', 'k-col', button('j-main', c.go, icon('play'), tt('pause.go')), button('j-second', c.again, icon('again'), tt('pause.restart')), !!c.skip && button('j-second', c.skip, icon('sword'), rt('story.skip')), button('j-second', c.map, icon('map'), tt('pause.map'))));
  }
  private lost(c: Of<'lost'>) {
    return this.scene('gz-lost', h('div', 'gz-heads', helper(), ...CAST[c.part].map(pic)), head(rt('lost.title')), h('p', 'k-lead', rt(`lost.${c.part}`)),
      h('ul', 'k-tiles', h('li', 'k-tile', h('div', 'dr-here', icon('again')), h('span', '', rt('lost.here'))), h('li', 'k-tile', h('div', 'gz-hearts', heart(), heart(), heart()), h('span', '', rt('lost.hearts')))),
      this.row(button('j-main', c.again, icon('again'), rt('lost.go')), button('j-second', c.map, icon('map'), tt('won.map'))));
  }
  private won(c: Of<'won'>) {
    const s = c.stats, town = new TownFilm(this.hand); this.films.push(town);
    const move = (m: 'side' | 'jump') => { const p = picture(m); p.classList.add('on'); return p; };
    const drawing = (f: Fact): Child[] => (f.id === 'light' ? [h('span', 'dr-lamps', ...Array.from({ length: BULBS }, (_, i) => { const l = lamp(Math.min(1, Math.max(0, s.light / s.lightOf * BULBS - i))); l.style.setProperty('--i', String(i)); return l; }))] : f.id === 'hearts' ? [heart()] : f.id === 'perfect' ? [move('side')] : f.id === 'clean' ? [move('jump')] : f.id === 'time' ? [icon('clock')] : [helper()]);
    return this.scene('gz-won dr-won', town.el, head(rt('won.title')), h('p', 'k-lead', rt('won.lead')),
      h('ul', 'k-tiles', ...facts(s).map((f) => { const e = h('li', 'k-tile', h('div', 'gz-fact', ...drawing(f), !!f.value && h('b', '', f.value)), h('span', '', f.text)); e.dataset.id = f.id; return e; })),
      this.row(button('j-main', c.next, rt('won.go')), button('j-second', c.again, icon('again'), tt('won.again')), button('j-second', c.map, icon('map'), tt('won.map'))));
  }
  private scene(cls: string, ...kids: Child[]) { return h('main', `k-scene k-out ${cls}`, ...kids); }
  private row(...kids: Child[]) { return h('div', 'k-row j-row', ...kids); }
  private key(e: KeyboardEvent) {
    const c = this.card; if (!c || e.metaKey || e.ctrlKey || e.altKey) return;
    // A key still held down from the game must not press the golden button.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    const all = [...this.el.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], out = e.key === 'Escape' || (c.at === 'pause' && e.code === 'KeyP');
    if (!out && !d && !(e.key === 'Enter' && i < 0)) return;
    e.preventDefault(); e.stopImmediatePropagation();          // the menus of the page listen, too
    if (e.repeat) return;
    if (out) (c.at === 'story' ? c.back : c.at === 'pause' ? c.go : c.map)(); else if (d) all[(i + d + all.length) % all.length]!.focus(); else all[0]!.click();
  }
}
