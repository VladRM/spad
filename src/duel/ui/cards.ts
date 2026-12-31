/** The cards of the duel: story (the rule in two rows), pause, lost, won; the look of the cards of the guards. Data in, callbacks out; while a card is shown, Esc and Enter belong to it. */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import './duel-ui.css';
import { at } from '../../act/ui/text.ts';
import type { Hand } from '../../comun/ui/figure.ts';
import { button, h, heart, helper, star, type Child } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { Move, Reel, type Big } from '../../garzi/ui/picto.ts';
import { auto, icon } from '../../ui/kit.ts';
import { ANSWERS, type Act, type Attack, type DuelStats } from '../types.ts';
import { thing, type Thing } from './picto.ts';
import { dt, duelStars, facts, type DuelKey, type Fact } from './text.ts';

export type DuelCard =
  | { at: 'story'; mode: 'keys' | 'camera' | 'demo'; hand: Hand; go: () => void; back: () => void; auto?: number }
  | { at: 'pause'; go: () => void; again: () => void; map: () => void }
  | { at: 'lost'; act: Act; again: () => void; map: () => void; auto?: number }
  | { at: 'won'; stats: DuelStats; hand: Hand; again: () => void; map: () => void; auto?: number };
type Of<A extends DuelCard['at']> = Extract<DuelCard, { at: A }>;
const GOLD: Thing[] = ['claw', 'sun', 'plate'];
const DANGERS: { what: Exclude<Attack, 'claw' | 'sun'>; keys: string[] }[] = [{ what: 'coal', keys: ['A', 'D'] }, { what: 'wave', keys: ['@key.space'] }, { what: 'tail', keys: ['S'] }, { what: 'breath', keys: ['K'] }];

export class DuelCards {
  private readonly el = h('div', 'k k-cover j-cover gz-cover');
  private card: DuelCard | null = null; private stopAuto = () => {}; private hand: Hand = 'right';
  private readonly reel = new Reel(); private moves: Move[] = [];
  private readonly onKey = (e: KeyboardEvent) => this.key(e);
  constructor(root: HTMLElement) { this.el.hidden = true; root.append(this.el); addEventListener('keydown', this.onKey, true); }
  get current() { return this.card?.at ?? null; }
  hide() { this.stopAuto(); this.stopAuto = () => {}; this.reel.stop(); this.moves = []; this.card = null; this.el.hidden = true; this.el.replaceChildren(); }
  dispose() { this.hide(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
  /** Call again with the same card after a change of language. */
  show(c: DuelCard) {
    this.hide(); this.card = c; this.el.dataset.at = `duel-${c.at}`; if (c.at === 'story' || c.at === 'won') this.hand = c.hand;
    this.el.replaceChildren(c.at === 'story' ? this.story(c) : c.at === 'pause' ? this.paused(c) : c.at === 'lost' ? this.lost(c) : this.won(c)); this.el.hidden = false;
    if (this.moves.length) this.reel.start((t) => this.moves.forEach((m, i) => m.draw(t + i * 0.13)));
    const main = this.el.querySelector<HTMLButtonElement>('.j-main')!; main.focus({ preventScroll: true });
    if ('auto' in c && c.auto) this.stopAuto = auto(main, c.auto);
  }
  private move(m: Big) { const p = new Move(m, { hand: this.hand, size: 220 }); this.moves.push(p); return p.el; }

  private story(c: Of<'story'>) {
    const keys = c.mode === 'keys', cap = (k: string) => h('kbd', '', k[0] === '@' ? dt(k.slice(1) as DuelKey) : k);
    const gold = h('div', 'k-tile lit du-gold', ...GOLD.map((k) => h('div', 'du-one', thing(k), h('span', '', dt(`thing.${k}` as DuelKey)))),
      h('div', 'du-one du-strike', this.move('strike'), keys && h('p', 'gz-keys', cap('J'), cap('@key.click'))));
    const tile = ({ what, keys: ks }: (typeof DANGERS)[number]) => h('li', 'k-tile', h('div', 'du-pair', thing(what), this.move(ANSWERS[what][0])), h('span', '', dt(`thing.${what}`)), keys && h('p', 'gz-keys', ...ks.map(cap)));
    return this.scene('du-story', h('p', 'k-over', dt('place')), h('h1', 'k-h1', dt('title')),
      h('h2', 'du-rule', dt('rule.gold')), gold,
      h('h2', 'du-rule', dt('rule.rest')), h('ul', 'k-tiles', ...DANGERS.map(tile)),
      h('p', 'k-lead', dt('loop')),
      c.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), at('story.stand')),
      this.row(button('j-main', c.go, dt(c.mode === 'demo' ? 'story.watch' : 'story.go')), button('j-second', c.back, tt('back'))));
  }
  private paused(c: Of<'pause'>) {
    return this.scene('gz-pause', h('h1', 'k-h1', tt('pause.title')), h('div', 'k-col', button('j-main', c.go, icon('play'), tt('pause.go')), button('j-second', c.again, icon('again'), tt('pause.restart')), button('j-second', c.map, icon('map'), tt('pause.map'))));
  }
  private lost(c: Of<'lost'>) {
    return this.scene('gz-lost', h('div', 'gz-heads du-heads', helper(), thing('plate')), h('h1', 'k-h1', dt('lost.title')), h('p', 'k-lead', dt('lost.lead')),
      h('ul', 'k-tiles', h('li', 'k-tile', h('div', 'gz-hearts', thing('plate'), thing('plate'), thing('plate')), h('span', '', dt('lost.plates'))), h('li', 'k-tile', h('div', 'gz-hearts', heart(), heart(), heart()), h('span', '', dt('lost.hearts')))),
      this.row(button('j-main', c.again, icon('again'), dt('lost.go')), button('j-second', c.map, icon('map'), tt('won.map'))));
  }
  private won(c: Of<'won'>) {
    const n = duelStars(c.stats), stars = h('div', 'j-stars', ...[1, 2, 3].map((i) => star(i <= n))); stars.setAttribute('role', 'img'); stars.setAttribute('aria-label', tt('won.stars', { n }));
    const pic = (f: Fact): Child => (f.id === 'perfect' ? this.move('strike') : f.id === 'plates' ? thing('plate') : f.id === 'parries' ? thing('claw') : f.id === 'thrown' ? thing('breath') : f.id === 'hearts' ? heart() : icon('clock'));
    return this.scene('j-won gz-won', stars, h('p', 'k-over', dt('won.over')), h('h1', 'k-h1', dt('won.title')), h('p', 'k-lead', dt('won.lead')),
      h('ul', 'k-tiles', ...facts(c.stats).map((f) => h('li', 'k-tile', h('div', 'gz-fact', pic(f), f.id !== 'hearts' && h('b', '', f.value)), h('span', '', f.text)))),
      this.row(button('j-main', c.again, icon('again'), tt('won.again')), button('j-second', c.map, icon('map'), tt('won.map'))));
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
