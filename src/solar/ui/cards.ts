/** The cards of the action level: before the fight (six moves at one glance), won, lost. Data in, callbacks out; the living arena stays visible behind them.
 *  Pause, loading and errors use Screens of src/joc. While a card is shown, Esc and Enter belong to it. */
import { auto, icon } from '../../ui/kit.ts';
import '../../joc/ui/joc.css';
import '../../act/ui/act.css';
import { art, button, gear, h, heart, helper, star, type Child } from '../../comun/ui/dom.ts';
import { tt, tx } from '../../comun/ui/text.ts';
import dragon from '../../joc/levels/dragon.ts';
import type { SolarView } from '../types.ts';
import { INK, type Hand, type Move } from '../../comun/ui/figure.ts';
import { Picto } from '../../act/ui/picto.ts';
import { at, facts, solarStars, type Fact, type SolarKey } from './text.ts';

type Do = () => void;
export type SolarMode = 'camera' | 'keys' | 'demo';
/** `auto`: the main button presses itself after that many ms (the player stands far from the keyboard). */
export type Card =
  | { at: 'story'; mode: SolarMode; hand?: Hand; go: Do; back: Do; auto?: number }
  | { at: 'won'; stats: SolarView['stats']; next: Do | null; /** the piece of armour he has won: only in joc.html, where it is kept */ reward?: boolean; again: Do; map: Do; auto?: number }
  | { at: 'pause'; go: Do; again: Do; map: Do; auto?: number }
  | { at: 'lost'; /** the phase that starts again */ phase: 0 | 1 | 2; again: Do; map: Do; auto?: number };

/** The six moves, in the order in which the hands and feet learn them, with their keys. */
export const SIX: { move: Move; word: SolarKey; keys: string[] }[] = [
  { move: 'side', word: 'move.step', keys: ['A', 'D'] }, { move: 'jump', word: 'move.jump', keys: ['W', '@key.or', '@key.space'] }, { move: 'duck', word: 'move.duck', keys: ['S'] },
  { move: 'shield', word: 'move.shield', keys: ['K', '@key.or', '@key.right'] }, { move: 'slash', word: 'move.slash', keys: ['J', '@key.or', '@key.click'] }, { move: 'epic', word: 'move.epic', keys: ['E'] },
];
const FILM: Partial<Record<Fact['id'], Move>> = { jumps: 'jump', ducks: 'duck', dashes: 'side', best: 'slash', perfect: 'side', reflected: 'shield', epics: 'epic' };
const clockArt = () => art('a-clock', '0 0 64 64', `<path d="M26 5h12M32 5v7M50 13l5 5" stroke="${INK}" stroke-width="7"/><path d="M26 5h12M32 5v7M50 13l5 5" stroke="#FFC02C" stroke-width="3"/><circle cx="32" cy="36" r="23" fill="#fffaf0" stroke="${INK}" stroke-width="9"/><circle cx="32" cy="36" r="23" stroke="#FFC02C" stroke-width="4"/><path d="M32 36V21M32 36l10 6" stroke="${INK}" stroke-width="5"/>`);

/** Plays a set of small films together, 30 pictures a second, until stopped. */
export class Films {
  private raf = 0; private no = -1;
  constructor(private readonly all: () => readonly Picto[]) {}
  start() {
    const t0 = performance.now(); cancelAnimationFrame(this.raf); this.no = -1;
    const go = () => { this.raf = requestAnimationFrame(go); const s = (performance.now() - t0) / 1000, no = Math.floor(s * 30); if (no === this.no) return; this.no = no; this.all().forEach((p, i) => p.draw(s + 0.5 + i * 0.23)); };
    go();
  }
  stop() { cancelAnimationFrame(this.raf); }
}

export class SolarCards {
  private readonly el = h('div', 'k k-cover j-cover a-cover');
  private card: Card | null = null; private stopAuto: Do = () => {}; private pics: Picto[] = [];
  private readonly films = new Films(() => this.pics);
  private readonly onKey = (e: KeyboardEvent) => this.key(e);
  constructor(root: HTMLElement) { this.el.hidden = true; root.append(this.el); addEventListener('keydown', this.onKey, true); }
  get current(): Card['at'] | null { return this.card?.at ?? null; }
  hide() { this.stopAuto(); this.films.stop(); this.pics = []; this.card = null; this.el.hidden = true; this.el.replaceChildren(); }
  dispose() { this.hide(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
  /** Call again with the same card after a change of language. */
  show(c: Card) {
    this.hide(); this.card = c; this.el.dataset.at = `act-${c.at}`;
    this.el.replaceChildren(c.at === 'story' ? this.story(c) : c.at === 'won' ? this.won(c) : c.at === 'pause' ? this.paused(c) : this.lost(c));
    this.el.hidden = false; this.films.start();
    const main = this.el.querySelector<HTMLButtonElement>('.j-main')!;
    main.focus({ preventScroll: true });
    if (c.auto) this.stopAuto = auto(main, c.auto);
  }
  private film(move: Move, hand?: Hand) { const p = new Picto(move, { hand, size: 300 }); this.pics.push(p); return p.el; }

  private story(c: Extract<Card, { at: 'story' }>) {
    const keys = (k: string[]) => h('span', 'a-keys', ...k.map((x) => (x === '@key.or' ? h('span', '', at('key.or')) : h('kbd', '', x[0] === '@' ? at(x.slice(1) as SolarKey) : x))));
    return this.scene('a-story', h('p', 'k-over', at('place')), h('h1', 'k-h1', at('title')), h('p', 'k-lead', at('intro')),
      h('ul', 'k-tiles', ...SIX.map((m) => h('li', `k-tile${m.move === 'epic' ? ' lit' : ''}`, this.film(m.move, c.hand), h('b', '', at(m.word)), c.mode === 'keys' && keys(m.keys)))),
      c.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), at('story.stand')),
      this.row(button('j-main', c.go, at(c.mode === 'demo' ? 'story.watch' : 'story.go')), button('j-second', c.back, tt('back'))));
  }
  private won(c: Extract<Card, { at: 'won' }>) {
    const n = solarStars(c.stats), stars = h('div', 'j-stars', ...[1, 2, 3].map((i) => star(i <= n))); stars.setAttribute('role', 'img'); stars.setAttribute('aria-label', tt('won.stars', { n }));
    const fact = (f: Fact) => { const m = FILM[f.id]; return h('li', 'k-tile a-fact', h('div', '', m ? this.film(m) : f.id === 'hearts' ? heart() : clockArt(), f.id !== 'hearts' && h('b', '', f.value)), h('span', '', f.text)); };
    return this.scene('j-won a-won', stars, h('p', 'k-over', at('won.over')), h('h1', 'k-h1', at(`rank.${n}`)), h('p', 'k-lead', at('outro')),
      h('ul', 'k-tiles', ...facts(c.stats).map(fact), !!c.reward && h('li', 'k-tile lit a-got', gear('dragon'), h('p', '', h('small', '', tt('won.got')), h('b', '', tx(dragon.reward.name))))),
      this.row(c.next ? button('j-main', c.next, tt('won.next')) : button('j-main', c.map, tt('won.map')), button('j-second', c.again, icon('again'), tt('won.again')), !!c.next && button('j-second', c.map, icon('map'), tt('won.map'))));
  }
  private paused(c: Extract<Card, { at: 'pause' }>) { return this.scene('j-lost', h('h1', 'k-h1', at('user')), this.row(button('j-main', c.go, at('pause.go')), button('j-second', c.again, icon('again'), at('pause.again')), button('j-second', c.map, tt('back')))); }
  private lost(c: Extract<Card, { at: 'lost' }>) {
    return this.scene('j-lost', helper(), h('h1', 'k-h1', at('lost.title')), h('p', 'k-lead', at(`lost.sub.${c.phase}`)),
      this.row(button('j-main', c.again, icon('again'), at('lost.go')), button('j-second', c.map, icon('map'), tt('won.map'))));
  }
  /** The same skeleton as Screens.scene. */
  private scene(cls: string, ...kids: Child[]) { return h('main', `k-scene k-out ${cls}`, ...kids); }
  private row(...kids: Child[]) { return h('div', 'k-row j-row', ...kids); }
  private key(e: KeyboardEvent) {
    const c = this.card;
    if (!c || e.metaKey || e.ctrlKey || e.altKey) return;
    const all = [...this.el.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (e.key !== 'Escape' && !d && !(e.key === 'Enter' && i < 0)) return;
    e.preventDefault(); e.stopImmediatePropagation();          // the menus of the page listen, too
    if (e.repeat) return;
    if (e.key === 'Escape') (c.at === 'story' ? c.back : c.at === 'pause' ? c.go : c.map)(); else if (d) all[(i + d + all.length) % all.length]!.focus(); else all[0]!.click();
  }
}
