/**
 * Everything written over the game of ball, small and quiet. Only reads the view, the events and where hero and dragon are on the screen.
 *   Hearts top left, with the blows of the rally under them. The suns set free: a low arc at the top. One word beside the hero (above him when he ducks).
 * The sky between them belongs to the dragon and the sun. The DOM is touched only when something changes; what follows the hero moves with transform.
 */
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import '../../joc/ui/joc.css';
import './dragon-ui.css';
import { getLang } from '../../comun/i18n.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import type { Hand } from '../../comun/ui/figure.ts';
import { tt } from '../../comun/ui/text.ts';
import { icon } from '../../ui/kit.ts';
import { ANSWER, type SunEvent, type SunGameView } from '../types.ts';
import { dt, dx } from './text.ts';

type Hint = NonNullable<SunGameView['hint']>;
export interface Spots { hero: { x: number; y: number }; dragon: { x: number; y: number } }
/** Seconds: the name of a phase; 'Perfect!'. */
const TITLE = 2.4, PRAISE = 0.8;
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
const pop = (e: Element, size: number, ms: number) => e.animate([{ scale: 1 }, { scale: size, offset: 0.3 }, { scale: 1 }], { duration: ms, easing: 'ease-out' });

export class SunHud {
  private readonly el = h('div', 'k j-hud dg-hud');
  private readonly hearts = h('div', 'j-hearts');
  private readonly name = h('b', 'k-shout'); private readonly row = h('div', 'dg-suns'); private readonly sky = h('div', 'dg-sky', this.row, this.name);
  private readonly rally = h('b', 'k-shout dg-rally');
  private readonly word = h('b', 'k-shout'); private readonly hint = h('div', 'dg-hint', this.word); private readonly brief = new Brief<Hint>();
  private readonly praise = h('div', 'k-shout dg-praise');
  private readonly count = h('small'); private readonly heading = h('b', 'k-shout'); private readonly title = h('div', 'dg-title', this.count, this.heading);
  private readonly said = h('p', 'k-said'); private readonly bubble = h('div', 'dg-say', this.said);
  private readonly harm = h('div', 'dg-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;

  private lang = ''; private phase = -1; private need = -1; private got = 0; private most = -1; private left = -1; private rallied = '';
  private move: Hint | null = null; private done = false; private x = NaN; private y = NaN; private hx = 0; private hy = 0;
  private praiseLeft = 0; private sayLeft = 0; private titleLeft = 0; private great = false; private why = '';
  private w = 1; private high = 1; private u = 1;
  private readonly resize = () => { this.w = innerWidth; this.high = innerHeight; this.u = Math.min(this.w / 100, this.high / 56.25); this.x = NaN; };
  /** The word stands on the side without the sword. */
  hand: Hand = 'right';

  constructor(root: HTMLElement, o: { onPause?: () => void } = {}) {
    for (const e of [this.hearts, this.sky, this.rally]) e.setAttribute('role', 'img');
    for (const e of [this.praise, this.title, this.bubble, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => o.onPause?.(), icon('pause')); this.pause.hidden = !o.onPause;
    dress(this.hint); this.el.append(this.harm, this.hearts, this.rally, this.sky, this.pause, this.praise, this.bubble, this.title, this.hint, this.stop);
    this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  /** Forgets what was going on, for a new game. */
  reset() {
    this.quiet(); this.phase = this.need = this.left = -1; this.got = 0; this.rallied = '?'; this.titleLeft = 0; this.great = false; this.x = NaN; this.brief.clear();
    this.move = null; this.hint.classList.remove('on'); for (const e of [this.praise, this.title, this.bubble, this.stop]) e.classList.remove('on'); this.why = '?';
  }
  private quiet() { this.praiseLeft = this.sayLeft = 0; this.done = false; }

  onEvent(e: SunEvent, v: SunGameView) {
    switch (e.type) {
      case 'phase': this.quiet(); this.heads(dt('phase.n', { n: e.index + 1 }), dt(`phase.${e.index}`)); break;
      case 'great': this.quiet(); this.great = true; this.heads('', dt('great')); break;
      case 'say': this.said.textContent = dx(e.text); this.bubble.dataset.who = e.who ?? 'enemy'; this.sayLeft = Math.max(1.2, e.ms / 1000); break;
      case 'return': if (e.perfect) this.cry('perfect'); break;
      case 'evade': if (e.perfect) this.cry('perfect'); break;
      case 'slash': if (this.move === 'strike') this.done = true; break;
      case 'hurt': this.praiseLeft = 0; this.harm.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); break;
      case 'won': this.quiet(); this.cry('won'); break;
      case 'lost': this.quiet(); break;
      case 'retry': this.reset(); break;
    }
  }
  private heads(small: string, big: string) { this.count.textContent = small; this.heading.textContent = big; this.titleLeft = TITLE; }
  private cry(k: 'perfect' | 'won') {
    this.praiseLeft = k === 'won' ? 2.6 : PRAISE; this.praise.textContent = dt(k); this.praise.dataset.kind = k;
    this.praise.animate([{ scale: 0.6 }, { scale: 1 }], { duration: 180, easing: 'ease-out' });
  }

  update(v: SunGameView, spots: Spots, step: number) {
    if (this.el.hidden) return;
    const lang = getLang(), hero = v.hero, calm = v.state === 'paused' ? 0 : step;
    if (lang !== this.lang || v.phase !== this.phase || v.need !== this.need || hero.maxHearts !== this.most) this.make(v, lang);
    if (this.left !== hero.hearts) {
      this.left = hero.hearts; for (let i = 0; i < this.hearts.children.length; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= hero.hearts); toggle(c, 'last', hero.hearts === 1 && i === 0); }
      this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: hero.hearts, of: hero.maxHearts }));
    }
    if (v.got !== this.got) this.fill(v.got, v.need);
    const r = v.rally && v.rally.of > 1 ? v.rally : null, rallied = r ? `${r.n}/${r.of}` : '';
    if (rallied !== this.rallied) {
      this.rallied = rallied; toggle(this.rally, 'on', !!r);
      if (r) { this.rally.textContent = dt('rally', { n: r.n, of: r.of }); this.rally.setAttribute('aria-label', dt('hud.rally', { n: r.n, of: r.of })); if (r.n) pop(this.rally, 1.3, 260); }
    }
    const s = spots.hero; if (s.x > -1e4 && s.x < 1e5) { this.hx = s.x; this.hy = s.y; }
    const move = this.wanted(v);
    this.praiseLeft -= calm; this.sayLeft -= calm; this.titleLeft -= calm;
    const why = v.state === 'paused' && v.why !== 'user' ? v.why ?? '' : '', calmWords = !why && v.state !== 'lost';
    toggle(this.praise, 'on', calmWords && this.praiseLeft > 0);
    toggle(this.title, 'on', calmWords && this.titleLeft > 0);
    toggle(this.bubble, 'on', calmWords && this.sayLeft > 0);
    this.showMove(why ? null : move, v, calm);
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }
  private make(v: SunGameView, lang: string) {
    this.lang = lang; this.phase = v.phase; this.why = '?'; this.rallied = '?';
    if (this.most !== v.hero.maxHearts) { this.most = v.hero.maxHearts; this.hearts.replaceChildren(...Array.from({ length: this.most }, heart)); } this.left = -1;
    if (this.need !== v.need) {
      this.need = v.need; this.got = 0; this.row.style.setProperty('--n', String(v.need));
      // A low arc: highest in the middle.
      this.row.replaceChildren(...Array.from({ length: v.need }, (_, i) => { const e = h('i'), k = v.need > 1 ? i / (v.need - 1) * 2 - 1 : 0; e.style.setProperty('--y', (k * k).toFixed(3)); return e; }));
      this.fill(v.got, v.need);
    }
    this.name.textContent = dt('title'); this.pause.setAttribute('aria-label', dt('pause')); this.sky.setAttribute('aria-label', dt('hud.suns', { n: v.got, of: v.need }));
    if (this.move) this.word.textContent = dt(`hint.${this.move}`);
  }
  private fill(got: number, need: number) {
    const dots = this.row.children;
    for (let i = 0; i < dots.length; i++) { toggle(dots[i]!, 'on', i < got); if (i >= this.got && i < got) pop(dots[i]!, 2, 380); }
    this.got = got; this.sky.setAttribute('aria-label', dt('hud.suns', { n: got, of: need }));
  }

  // ───────────── what to do now
  /** The hint of the rules; it goes when it has been read, or as soon as the body does it. */
  private wanted(v: SunGameView): Hint | null {
    const hero = v.hero; let w = v.state === 'play' ? v.hint : null, left = Infinity;
    if (w === 'strike') { if (v.open === null && !v.great) for (const s of v.suns) if (s.state === 'in') left = Math.min(left, s.left); }
    else if (w && w !== 'raise') for (const d of v.dangers) if (d.state !== 'over' && ANSWER[d.kind] === w) left = Math.min(left, d.left);
    w = this.brief.pass(w, left);
    if (!w) { this.done = false; return null; }
    if (w !== this.move) this.done = false;
    if (w === 'jump' && hero.act === 'jump' || w === 'side' && hero.act === 'dash' || w === 'shield' && hero.shield || w === 'duck' && hero.act === 'duck') this.done = true;
    // Under the ducking hero's own word stays: it is the sign that he is low enough while the tail is there.
    return this.done && w !== 'duck' && !(w === 'strike' && left === Infinity) ? null : w;
  }
  private showMove(want: Hint | null, v: SunGameView, step: number) {
    if (want !== this.move) {
      this.move = want;
      if (want) {
        this.word.textContent = dt(`hint.${want}`); this.hint.dataset.move = want; this.hint.classList.add('on'); this.hint.getAnimations().forEach((a) => a.cancel()); this.x = NaN;
        this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
      } else { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000, easing: 'ease-out' }); }
    }
    if (!want) return;
    // Beside him, away from the middle where the sun flies; 'duck' stands clearly above his head.
    const { u, w, high } = this, over = want === 'duck', side = v.hero.x > 0.5 ? -1 : v.hero.x < -0.5 || this.hand === 'left' ? 1 : -1;       // away from the sword
    const x = Math.min(w - u * 9, Math.max(u * 9, this.hx + (over ? 0 : side * u * 14))), y = Math.min(high - u * 4, Math.max(u * 12, this.hy - (over ? u * 9 : -u * 2)));
    const k = Number.isNaN(this.x) ? 1 : 1 - Math.exp(-step * 12), nx = k === 1 ? x : this.x + (x - this.x) * k, ny = k === 1 ? y : this.y + (y - this.y) * k;
    if (!(Math.abs(nx - this.x) < 0.05 && Math.abs(ny - this.y) < 0.05)) { this.x = nx; this.y = ny; this.hint.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`; }
  }
}
