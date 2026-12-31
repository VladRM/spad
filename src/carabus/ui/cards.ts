/** The cards of the fight with the beetle: story, pause, lost, won. Data in, callbacks out; the gate stays visible behind them. Same shape as DummyCards (src/manechin/ui/cards.ts), whose sheet they share. */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../../manechin/manechin.css';
import '../carabus.css';
import { at } from '../../act/ui/text.ts';
import { button, h, heart, type Child } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { Move } from '../../garzi/ui/picto.ts';
import { art, auto, icon } from '../../ui/kit.ts';
import type { BeetleStats } from '../types.ts';
import { beetle, horns } from './hud.ts';
import { facts, wt, type Ask, type Fact } from './text.ts';

export type BeetleCard =
  | { at: 'story'; mode: 'keys' | 'camera' | 'demo'; hand?: 'left' | 'right'; go: () => void; back: () => void; auto?: number }
  | { at: 'pause'; go: () => void; again: () => void; map: () => void }
  | { at: 'lost'; again: () => void; map: () => void; auto?: number }
  | { at: 'won'; stats: BeetleStats; /** only this round was played */ piece?: 0 | 1; next: () => void; again: () => void; map: () => void; auto?: number };
type Of<A extends BeetleCard['at']> = Extract<BeetleCard, { at: A }>;
const KEYS: Record<Ask, string[]> = { jump: ['W'], duck: ['S'], side: ['A', 'D'], shield: ['K', '>'], strike: ['J', '~'] }, still = (m: Ask, hand?: 'left' | 'right') => { const p = new Move(m, { hand, size: 220 }); p.dir = m === 'side' ? 1 : 0; p.draw(0.12); return p.el; };
/** The five moves in one small row. */
export const moves = (keys: boolean, hand?: 'left' | 'right') => h('ul', 'mn-moves', ...(['jump', 'duck', 'side', 'shield', 'strike'] as const).map((m) => h('li', '', still(m, hand), h('b', '', wt(`do.${m}`)), keys && h('p', '', ...KEYS[m].map((k) => (k === '~' || k === '>' ? h('small', '', wt(k === '~' ? 'key.click' : 'key.right')) : h('kbd', '', k)))))));
const title = (t: string) => { const e = h('h1', 'k-h1 dr-letter', t); e.dataset.t = t; return e; };
const star = (on: boolean) => art(`mn-star${on ? ' on' : ''}`, '0 0 48 48', `<path d="M24 3L30 17L45 18L33.500 28L37 43L24 35L11 43L14.500 28L3 18L18 17Z" fill="${on ? '#ffc02c' : '#2a2350'}" stroke="#1c1526" stroke-width="3.400" stroke-linejoin="round"/>`);

export class BeetleCards {
  private readonly el = h('div', 'k k-cover j-cover gz-cover dr-cover mn-cover cb-cover'); private card: BeetleCard | null = null; private stopAuto = () => {}; private readonly onKey = (e: KeyboardEvent) => this.key(e);
  constructor(root: HTMLElement) { this.el.hidden = true; root.append(this.el); addEventListener('keydown', this.onKey, true); }
  get current() { return this.card?.at ?? null; }
  hide() { this.stopAuto(); this.stopAuto = () => {}; this.card = null; this.el.hidden = true; this.el.replaceChildren(); }
  dispose() { this.hide(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
  show(c: BeetleCard) {
    this.hide(); this.card = c; this.el.dataset.at = c.at === 'won' && c.piece === undefined ? 'carabus-won' : `carabus-${c.at}-part`; this.el.replaceChildren(c.at === 'story' ? this.story(c) : c.at === 'pause' ? this.paused(c) : c.at === 'lost' ? this.lost(c) : this.won(c)); this.el.hidden = false; this.el.scrollTop = 0; const main = this.el.querySelector<HTMLButtonElement>('.j-main')!; main.focus({ preventScroll: true }); if ('auto' in c && c.auto) this.stopAuto = auto(main, c.auto);
  }
  private story(c: Of<'story'>) { return this.scene('mn-story', h('div', 'mn-faces', beetle()), h('p', 'k-over', wt('place')), title(wt('title')), h('p', 'k-lead', wt('intro')), moves(c.mode === 'keys', c.hand), c.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), at('story.stand')), this.row(button('j-main', c.go, wt(c.mode === 'demo' ? 'story.watch' : 'story.go')), button('j-second', c.back, tt('back')))); }
  private paused(c: Of<'pause'>) { return this.scene('gz-pause', title(tt('pause.title')), h('div', 'k-col', button('j-main', c.go, icon('play'), tt('pause.go')), button('j-second', c.again, icon('again'), tt('pause.restart')), button('j-second', c.map, icon('back'), tt('back')))); }
  private lost(c: Of<'lost'>) { return this.scene('gz-lost', h('div', 'mn-faces', beetle()), title(wt('lost.title')), h('p', 'k-lead', wt('lost.lead')), h('ul', 'k-tiles', h('li', 'k-tile', h('div', 'dr-here', icon('again')), h('span', '', wt('lost.here'))), h('li', 'k-tile', h('div', 'gz-hearts', heart(), heart(), heart()), h('span', '', wt('lost.hearts')))), this.row(button('j-main', c.again, icon('again'), wt('lost.go')), button('j-second', c.map, icon('back'), tt('back')))); }
  private won(c: Of<'won'>) {
    const p = c.piece, s = c.stats, pic = (f: Fact): Child => (f.id === 'hearts' ? heart() : f.id === 'plates' ? still('strike') : f.id === 'returned' ? still('shield') : still('jump'));
    return this.scene('gz-won mn-won', p === undefined ? h('div', 'mn-prizes', h('div', 'mn-stars', star(true), star(s.stars > 1), star(s.stars > 2)), horns()) : h('div', 'mn-faces', beetle()), title(wt(p === undefined ? 'won.title' : 'piece.title')), h('p', 'k-lead', wt(p === undefined ? 'won.lead' : `piece.${p}`)),
      h('ul', 'k-tiles', ...facts(s).map((f) => { const e = h('li', 'k-tile', h('div', 'gz-fact', pic(f), !!f.value && h('b', '', f.value)), h('span', '', f.text)); e.dataset.id = f.id; return e; })), this.row(button('j-main', c.next, wt('won.go')), button('j-second', c.again, icon('again'), tt('won.again')), button('j-second', c.map, icon('back'), tt('back'))));
  }
  private scene(cls: string, ...kids: Child[]) { return h('main', `k-scene k-out ${cls}`, ...kids); }
  private row(...kids: Child[]) { return h('div', 'k-row j-row', ...kids); }
  private key(e: KeyboardEvent) {
    const c = this.card; if (!c || e.metaKey || e.ctrlKey || e.altKey) return; if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); return; }        // a key still held down from the game must not press the golden button
    const all = [...this.el.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], out = e.key === 'Escape' || (c.at === 'pause' && e.code === 'KeyP'); if (!out && !d && !(e.key === 'Enter' && i < 0)) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (out) (c.at === 'story' ? c.back : c.at === 'pause' ? c.go : c.map)(); else if (d) all[(i + d + all.length) % all.length]!.focus(); else all[0]!.click();
  }
}
