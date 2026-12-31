/** The cards of the duels: story (out of the way, then strike), pause, lost, won. Data in, callbacks out; the living arena stays visible behind them. While a card is shown, Esc and Enter belong to it. */
import '../../joc/ui/joc.css';
import './garzi-ui.css';
import { at } from '../../act/ui/text.ts';
import type { Hand } from '../../comun/ui/figure.ts';
import { button, h, heart, helper, star, type Child } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { auto, icon } from '../../ui/kit.ts';
import type { GuardsCard, GuardsCarding } from '../look.ts';
import type { Kind } from '../types.ts';
import { face, LinkFilm, Move, Reel, type Big, type Link } from './picto.ts';
import { facts, gt, guardStars, type Fact, type GuardsKey } from './text.ts';

type Of<A extends GuardsCard['at']> = Extract<GuardsCard, { at: A }>;
/** `boss`: whoever has already beaten the guards may go straight to the scorpion; a quieter button on the story card. */
export type GuardsScreen = GuardsCard & { boss?: () => void };
const FIVE: { what: Link; keys: string[] }[] = [{ what: 'jump', keys: ['@key.space'] }, { what: 'duck', keys: ['S'] }, { what: 'side', keys: ['A', 'D'] }, { what: 'shield', keys: ['K'] }, { what: 'special', keys: ['E'] }];
const CAST: readonly (readonly Kind[])[] = [['lance'], ['hammer'], ['bow'], ['lance', 'hammer']];
const FILM: Partial<Record<Fact['id'], Big>> = { best: 'strike', perfect: 'side', specials: 'special', links: 'strike' };

export class GuardsCards implements GuardsCarding {
  private readonly el = h('div', 'k k-cover j-cover gz-cover');
  private card: GuardsScreen | null = null; private stopAuto = () => {}; private hand: Hand = 'right';
  private readonly reel = new Reel(); private moves: Move[] = []; private films: { film: LinkFilm; tile: HTMLElement; second: boolean }[] = [];
  private readonly onKey = (e: KeyboardEvent) => this.key(e);
  constructor(root: HTMLElement) { this.el.hidden = true; root.append(this.el); addEventListener('keydown', this.onKey, true); }
  get current() { return this.card?.at ?? null; }
  hide() { this.stopAuto(); this.stopAuto = () => {}; this.reel.stop(); this.moves = []; this.films = []; this.card = null; this.el.hidden = true; this.el.replaceChildren(); }
  dispose() { this.hide(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
  /** Call again with the same card after a change of language. */
  show(c: GuardsScreen) {
    this.hide(); this.card = c; this.el.dataset.at = `garzi-${c.at}`; if (c.at === 'story') this.hand = c.hand;
    this.el.replaceChildren(c.at === 'story' ? this.story(c) : c.at === 'pause' ? this.paused(c) : c.at === 'lost' ? this.lost(c) : this.won(c)); this.el.hidden = false;
    if (this.moves.length || this.films.length) this.reel.start((t) => this.draw(t));
    const main = this.el.querySelector<HTMLButtonElement>('.j-main')!; main.focus({ preventScroll: true });
    if ('auto' in c && c.auto) this.stopAuto = auto(main, c.auto);
  }
  private draw(t: number) {
    this.moves.forEach((m, i) => m.draw(t + i * 0.13));
    // All five in step: first everybody gets out of the way, then everybody strikes.
    this.films.forEach((f) => { f.film.draw(t); if (f.film.second !== f.second) { f.second = f.film.second; f.tile.classList.toggle('second', f.second); } });
  }

  private story(c: Of<'story'> & { boss?: () => void }) {
    const keys = c.mode === 'keys', cap = (k: string) => h('kbd', '', k[0] === '@' ? gt(k.slice(1) as GuardsKey) : k), line = (n: string, k: GuardsKey) => h('p', 'gz-line', h('i', '', n), h('span', '', gt(k)));
    const tile = ({ what, keys: ks }: (typeof FIVE)[number]) => {
      const film = new LinkFilm(what, c.hand), special = what === 'special';
      const e = h('li', `k-tile${special ? ' lit' : ''}`, film.el, line('1', keys && what === 'shield' ? 'do.shieldKeys' : `do.${what}`), line('2', `then.${what}`),
        keys && h('p', 'gz-keys', ...ks.map(cap), ...(special ? [gt('key.hold')] : what === 'shield' ? [] : ['›', cap('@key.click')])));
      this.films.push({ film, tile: e, second: false }); return e;
    };
    return this.scene('gz-story', h('p', 'k-over', gt('place')), h('h1', 'k-h1', gt('title')), h('p', 'k-lead', gt('intro')), h('ul', 'k-tiles', ...FIVE.map(tile)),
      c.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), at('story.stand')),
      this.row(button('j-main', c.go, gt(c.mode === 'demo' ? 'story.watch' : 'story.go')), !!c.boss && button('j-second', c.boss, gt('story.boss')), button('j-second', c.back, tt('back'))));
  }
  private paused(c: Of<'pause'>) {
    return this.scene('gz-pause', h('h1', 'k-h1', tt('pause.title')), h('div', 'k-col', button('j-main', c.go, icon('play'), tt('pause.go')), button('j-second', c.again, icon('again'), tt('pause.restart')), button('j-second', c.map, icon('map'), tt('pause.map'))));
  }
  private lost(c: Of<'lost'>) {
    const tired = CAST[c.round]!.map((k) => { const f = face(k); f.dataset.mood = 'out'; return f; }), shed = h('div', 'gz-shed', h('i'), h('i'), h('i')); shed.dataset.kind = CAST[c.round]![0];
    return this.scene('gz-lost', h('div', 'gz-heads', helper(), ...tired), h('h1', 'k-h1', gt(c.round === 3 ? 'lost.title3' : 'lost.title')), h('p', 'k-lead', gt(`lost.${c.round}`)),
      h('ul', 'k-tiles', h('li', 'k-tile', shed, h('span', '', gt('lost.armour'))), h('li', 'k-tile', h('div', 'gz-hearts', heart(), heart(), heart()), h('span', '', gt('lost.hearts')))),
      this.row(button('j-main', c.again, icon('again'), gt('lost.go')), button('j-second', c.map, icon('map'), tt('won.map'))));
  }
  private won(c: Of<'won'>) {
    const n = guardStars(c.stats), stars = h('div', 'j-stars', ...[1, 2, 3].map((i) => star(i <= n))); stars.setAttribute('role', 'img'); stars.setAttribute('aria-label', tt('won.stars', { n }));
    const pic = (f: Fact): Child[] => { const m = FILM[f.id]; if (m) { const p = new Move(m, { hand: this.hand, size: 220 }); this.moves.push(p); return [p.el]; } return f.id === 'hearts' ? [heart()] : f.id === 'friends' ? [...CAST[3]!.map((k, i) => { const e = face(k); e.dataset.mood = i ? 'ouch' : 'mad'; return e; })] : [icon('clock')]; };
    return this.scene('j-won gz-won', stars, h('p', 'k-over', gt('won.over')), h('h1', 'k-h1', gt('won.title')), h('p', 'k-lead', gt('won.lead')),
      h('ul', 'k-tiles', ...facts(c.stats).map((f) => h('li', 'k-tile', h('div', 'gz-fact', ...pic(f), f.id !== 'hearts' && h('b', '', f.value)), h('span', '', f.text)))),
      this.row(button('j-main', c.next, gt('won.go')), button('j-second', c.again, icon('again'), tt('won.again')), button('j-second', c.map, icon('map'), tt('won.map'))));
  }
  private scene(cls: string, ...kids: Child[]) { return h('main', `k-scene k-out ${cls}`, ...kids); }
  private row(...kids: Child[]) { return h('div', 'k-row j-row', ...kids); }
  private key(e: KeyboardEvent) {
    const c = this.card; if (!c || e.metaKey || e.ctrlKey || e.altKey) return;
    const all = [...this.el.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], out = e.key === 'Escape' || (c.at === 'pause' && e.code === 'KeyP');
    if (!out && !d && !(e.key === 'Enter' && i < 0)) return;
    e.preventDefault(); e.stopImmediatePropagation();          // the menus of the page listen, too
    if (e.repeat) return;
    if (out) (c.at === 'story' ? c.back : c.at === 'pause' ? c.go : c.map)(); else if (d) all[(i + d + all.length) % all.length]!.focus(); else all[0]!.click();
  }
}
