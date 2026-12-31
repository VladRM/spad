/** The cards of the dance: story, pause, lost, won; and the row with all moves, which the menu shows, too. Data in, callbacks out; the bridge stays visible behind them. While a card is shown, Esc and Enter belong to it. Sibling of src/zbor/ui/cards.ts. */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../dans.css';
import { at } from '../../act/ui/text.ts';
import { button, h, star, type Child } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { auto, icon } from '../../ui/kit.ts';
import type { Move, Part, Stats } from '../types.ts';
import { beetleHead, heroHead, sign } from './hud.ts';
import { dt, facts, type DanceKey, type Fact } from './text.ts';

export type DanceCard =
  | { at: 'story'; mode: 'keys' | 'camera' | 'demo'; go: () => void; back: () => void; auto?: number }
  | { at: 'pause'; go: () => void; again: () => void; map: () => void }
  | { at: 'lost'; part: Part; again: () => void; map: () => void; auto?: number }
  | { at: 'won'; stats: Stats; /** only this part was played: not yet the whole bridge */ piece?: 0 | 1; next: () => void; again: () => void; map: () => void; auto?: number };
type Of<A extends DanceCard['at']> = Extract<DanceCard, { at: A }>;
const SIX: readonly { id: string; signs: readonly Move[]; keys: readonly string[] }[] = [{ id: 'step', signs: ['left', 'right'], keys: ['A', 'D'] }, { id: 'jump', signs: ['jump'], keys: ['W', '@key.space'] }, { id: 'duck', signs: ['duck'], keys: ['S'] }, { id: 'shield', signs: ['shield'], keys: ['K'] }, { id: 'raise', signs: ['raise'], keys: ['E'] }, { id: 'slash', signs: ['slash'], keys: ['J', '@key.click'] }];

export function moves(keys: boolean) { return h('ul', 'dn-moves', ...SIX.map((m) => h('li', '', h('div', 'dn-pair2', ...m.signs.map(sign)), h('b', '', dt(`do.${m.id}` as DanceKey)), keys ? h('p', '', ...m.keys.map((k) => h('kbd', '', k[0] === '@' ? dt(k.slice(1) as DanceKey) : k))) : h('span', '', dt(`body.${m.id}` as DanceKey))))); }
const title = (t: string) => { const e = h('h1', 'k-h1', t); e.dataset.t = t; return e; };

export class DanceCards {
  private readonly el = h('div', 'k k-cover j-cover gz-cover dn-cover'); private card: DanceCard | null = null; private stopAuto = () => {};
  private readonly onKey = (e: KeyboardEvent) => this.key(e);
  constructor(root: HTMLElement) { this.el.hidden = true; root.append(this.el); addEventListener('keydown', this.onKey, true); }
  get current() { return this.card?.at ?? null; }
  hide() { this.stopAuto(); this.stopAuto = () => {}; this.card = null; this.el.hidden = true; this.el.replaceChildren(); }
  dispose() { this.hide(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
  show(c: DanceCard) {
    this.hide(); this.card = c; this.el.dataset.at = `dans-${c.at}`; this.el.replaceChildren(c.at === 'story' ? this.story(c) : c.at === 'pause' ? this.paused(c) : c.at === 'lost' ? this.lost(c) : this.won(c)); this.el.hidden = false; this.el.scrollTop = 0;
    const main = this.el.querySelector<HTMLButtonElement>('.j-main')!; main.focus({ preventScroll: true }); if ('auto' in c && c.auto) this.stopAuto = auto(main, c.auto);
  }
  private story(c: Of<'story'>) {
    return this.scene('dn-story', h('div', 'dn-faces', heroHead(), sign('right'), sign('jump'), sign('left'), beetleHead()), h('p', 'k-over', dt('place')), title(dt('title')), h('p', 'k-lead', dt('intro')), moves(c.mode === 'keys'), h('p', 'dn-stai', dt('stai')), c.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), at('story.stand')),
      this.row(button('j-main', c.go, dt(c.mode === 'demo' ? 'story.watch' : 'story.go')), button('j-second', c.back, tt('back'))));
  }
  private paused(c: Of<'pause'>) { return this.scene('gz-pause', title(tt('pause.title')), h('div', 'k-col', button('j-main', c.go, icon('play'), tt('pause.go')), button('j-second', c.again, icon('again'), tt('pause.restart')), button('j-second', c.map, icon('back'), tt('back')))); }
  private lost(c: Of<'lost'>) {
    return this.scene('gz-lost', h('div', 'dn-faces', beetleHead()), title(dt('lost.title')), h('p', 'k-lead', dt(c.part === 2 ? 'lost.2' : 'lost.lead')),
      h('ul', 'k-tiles', h('li', 'k-tile', h('div', 'dn-here', icon('again')), h('span', '', dt('lost.here'))), h('li', 'k-tile', h('div', 'dn-here', icon('light')), h('span', '', dt('lost.help')))), this.row(button('j-main', c.again, icon('again'), dt('lost.go')), button('j-second', c.map, icon('back'), tt('back'))));
  }
  private won(c: Of<'won'>) {
    const p = c.piece, n = c.stats.stars, stars = h('div', 'j-stars', ...[1, 2, 3].map((i) => star(i <= n))); stars.setAttribute('role', 'img'); stars.setAttribute('aria-label', tt('won.stars', { n }));
    const drawing = (f: Fact): Child => (f.id === 'time' ? icon('clock') : f.id === 'tangled' ? beetleHead('gz-face') : f.id === 'still' ? heroHead('gz-face') : sign(f.id === 'steps' ? 'right' : 'jump'));
    return this.scene('gz-won dn-won', p === undefined ? stars : h('div', 'dn-faces', heroHead(), beetleHead()), title(dt(p === undefined ? 'won.title' : 'piece.title')), h('p', 'k-lead', dt(p === undefined ? 'won.lead' : `piece.${p}`)),
      h('ul', 'k-tiles', ...facts(c.stats).map((f) => { const e = h('li', 'k-tile', h('div', 'gz-fact', drawing(f), !!f.value && h('b', '', f.value)), h('span', '', f.text)); e.dataset.id = f.id; return e; })),
      this.row(button('j-main', c.next, dt(p === undefined ? 'won.go' : 'piece.go')), button('j-second', c.again, icon('again'), tt('won.again')), button('j-second', c.map, icon('back'), tt('back'))));
  }
  private scene(cls: string, ...kids: Child[]) { return h('main', `k-scene k-out ${cls}`, ...kids); }
  private row(...kids: Child[]) { return h('div', 'k-row j-row', ...kids); }
  private key(e: KeyboardEvent) {
    const c = this.card; if (!c || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); return; } // a key still held down from the dance must not press the golden button
    const all = [...this.el.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], out = e.key === 'Escape' || (c.at === 'pause' && e.code === 'KeyP');
    if (!out && !d && !(e.key === 'Enter' && i < 0)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    if (out) (c.at === 'story' ? c.back : c.at === 'pause' ? c.go : c.map)(); else if (d) all[(i + d + all.length) % all.length]!.focus(); else all[0]!.click();
  }
}
