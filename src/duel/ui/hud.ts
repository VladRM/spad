/**
 * Everything written over the duel, as little as possible. Only reads the view, the events and where hero and dragon are on the screen.
 *   Hearts top left. One small mark at the top: the plates of the three places, gold until broken. One word beside the hero, only when the rules hint.
 *   The name of the dragon only when a place begins; what he says, small, bottom left. While something big happens the rest almost disappears.
 * The DOM is touched only when something changes; what follows the hero moves with transform.
 */
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import '../../joc/ui/joc.css';
import './duel-ui.css';
import { getLang } from '../../comun/i18n.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import type { Hand } from '../../comun/ui/figure.ts';
import { tt } from '../../comun/ui/text.ts';
import { icon } from '../../ui/kit.ts';
import { NEED } from '../tuning.ts';
import { ANSWERS, type DuelEvent, type DuelView } from '../types.ts';
import { dt, dx } from './text.ts';

type Hint = NonNullable<DuelView['hint']>;
/** Screen pixels. */
export interface Spots { hero: { x: number; y: number }; dragon: { x: number; y: number } }
/** Seconds: the name of a place. */
const TITLE = 2.6;
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
const ALL = NEED.reduce((a, b) => a + b, 0);

export class DuelHud {
  private readonly el = h('div', 'k j-hud du-hud');
  private readonly hearts = h('div', 'j-hearts');
  private readonly plates = Array.from({ length: ALL }, () => h('i'));
  private readonly mark = h('div', 'du-mark', ...NEED.map((n, a) => h('span', '', ...this.plates.slice(NEED.slice(0, a).reduce((x, y) => x + y, 0), NEED.slice(0, a + 1).reduce((x, y) => x + y, 0)))));
  private readonly word = h('b', 'k-shout'); private readonly hint = h('div', 'du-hint', this.word); private readonly brief = new Brief<Hint>();
  private readonly over = h('small'); private readonly heading = h('b', 'k-shout'); private readonly title = h('div', 'du-title', this.over, this.heading);
  private readonly said = h('p', 'k-said'); private readonly bubble = h('div', 'du-say', this.said);
  private readonly harm = h('div', 'du-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;

  private lang = ''; private off = -1; private now = -1; private most = -1; private left = -1; private why = '';
  private move: Hint | null = null; private done = false; private x = NaN; private y = NaN; private hx = 0; private hy = 0; private dx = -1e6; private dy = -1e6;
  private sayLeft = 0; private titleLeft = 0;
  private w = 1; private high = 1; private u = 1;
  private readonly resize = () => { this.w = innerWidth; this.high = innerHeight; this.u = Math.min(this.w / 100, this.high / 56.25); this.x = NaN; };
  /** The word stands on the side without the sword. */
  hand: Hand = 'right';

  constructor(root: HTMLElement, o: { onPause?: () => void } = {}) {
    for (const e of [this.hearts, this.mark]) e.setAttribute('role', 'img');
    for (const e of [this.title, this.bubble, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => o.onPause?.(), icon('pause')); this.pause.hidden = !o.onPause;
    dress(this.hint); this.el.append(this.harm, this.hearts, this.mark, this.pause, this.bubble, this.title, this.hint, this.stop);
    this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  /** Forgets what was going on, for a new game. */
  reset() {
    this.sayLeft = this.titleLeft = 0; this.done = false; this.off = this.now = this.left = -1; this.x = NaN; this.brief.clear(); this.why = '?';
    this.move = null; this.hint.classList.remove('on'); for (const e of [this.title, this.bubble, this.stop]) e.classList.remove('on'); this.el.classList.remove('quiet');
  }

  onEvent(e: DuelEvent, v: DuelView) {
    switch (e.type) {
      case 'act': this.sayLeft = 0; this.heads(dt('title'), dt(`act.${e.index}`)); break;
      case 'great': this.sayLeft = 0; this.heads('', dt('great')); break;
      case 'say': this.said.textContent = dx(e.text); this.bubble.dataset.who = e.who ?? 'enemy'; this.sayLeft = Math.max(1.2, e.ms / 1000); break;
      case 'slash': if (this.move === 'strike' || this.move === 'counter' || this.move === 'throw') this.done = true; break;
      case 'parry': if (e.perfect) this.glint(v.dragon.off); break;
      case 'evade': if (e.perfect) this.glint(v.dragon.off); break;
      case 'counter': this.glint(v.dragon.off - 1); break;
      case 'hurt': this.harm.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); break;
      case 'won': case 'lost': this.sayLeft = e.type === 'won' ? this.sayLeft : 0; this.done = false; break;
      case 'retry': this.reset(); break;
    }
  }
  private heads(small: string, big: string) { this.over.textContent = small; this.heading.textContent = big; this.titleLeft = TITLE; }
  private glint(i: number) {
    this.plates[Math.max(0, Math.min(ALL - 1, i))]!.animate([{ scale: 1, filter: 'brightness(1)' }, { scale: 1.9, filter: 'brightness(3)', offset: 0.3 }, { scale: 1, filter: 'brightness(1)' }], { duration: 480, easing: 'ease-out' });
  }

  update(v: DuelView, spots: Spots, step: number) {
    if (this.el.hidden) return;
    const lang = getLang(), hero = v.hero, calm = v.state === 'paused' ? 0 : step;
    if (lang !== this.lang || hero.maxHearts !== this.most) this.make(v, lang);
    if (this.left !== hero.hearts) {
      this.left = hero.hearts; for (let i = 0; i < this.hearts.children.length; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= hero.hearts); toggle(c, 'last', hero.hearts === 1 && i === 0); }
      this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: hero.hearts, of: hero.maxHearts }));
    }
    const off = v.dragon.off, now = v.dragon.chance?.plate ?? off;
    if (off !== this.off || now !== this.now) {
      this.off = off; this.now = now; this.plates.forEach((p, i) => { toggle(p, 'broken', i < off); toggle(p, 'now', i === now && i >= off); });
      this.mark.setAttribute('aria-label', dt('hud.plates', { n: off, of: ALL }));
    }
    const s = spots.hero; if (s.x > -1e4 && s.x < 1e5) { this.hx = s.x; this.hy = s.y; }
    this.dx = spots.dragon.x; this.dy = spots.dragon.y;
    const move = this.wanted(v);
    this.sayLeft -= calm; this.titleLeft -= calm;
    const why = v.state === 'paused' && v.why !== 'user' ? v.why ?? '' : '', calmWords = !why && v.state !== 'lost';
    toggle(this.el, 'quiet', v.dragon.act === 'arrive' || v.dragon.act === 'fall' || !!v.great || v.state === 'won');
    toggle(this.title, 'on', calmWords && this.titleLeft > 0);
    toggle(this.bubble, 'on', calmWords && this.sayLeft > 0);
    this.showMove(why ? null : move, v, calm);
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }
  private make(v: DuelView, lang: string) {
    this.lang = lang; this.why = '?'; this.off = -1;
    if (this.most !== v.hero.maxHearts) { this.most = v.hero.maxHearts; this.hearts.replaceChildren(...Array.from({ length: this.most }, heart)); } this.left = -1;
    this.pause.setAttribute('aria-label', dt('pause'));
    if (this.move) this.word.textContent = dt(`hint.${this.move}`);
  }

  // ───────────── what to do now
  /** The hint of the rules; it goes when it has been read, or as soon as the body does it. */
  private wanted(v: DuelView): Hint | null {
    const hero = v.hero; let w = v.state === 'play' ? v.hint : null, left = Infinity;
    const a = v.dragon.attack;
    if (a && a.stage !== 'over' && w && w !== 'counter' && w !== 'throw' && w !== 'raise' && ANSWERS[a.kind][0] === w) left = a.left;
    w = this.brief.pass(w, left);
    if (!w) { this.done = false; return null; }
    if (w !== this.move) this.done = false;
    if (w === 'jump' && hero.act === 'jump' || w === 'side' && hero.act === 'dash' || w === 'shield' && hero.shield || w === 'duck' && hero.act === 'duck' || (w === 'counter' || w === 'throw') && hero.act === 'counter') this.done = true;
    // Under the ducking hero's own word stays: it is the sign that he is low enough while the tail is there. The last blow waits for the player.
    return this.done && w !== 'duck' && !(w === 'strike' && left === Infinity) ? null : w;
  }
  private showMove(want: Hint | null, v: DuelView, step: number) {
    if (want !== this.move) {
      this.move = want;
      if (want) {
        this.word.textContent = dt(`hint.${want}`); this.hint.dataset.move = want; this.hint.classList.add('on'); this.hint.getAnimations().forEach((a) => a.cancel()); this.x = NaN;
        this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
      } else { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000, easing: 'ease-out' }); }
    }
    if (!want) return;
    // Beside him, at the height of his hips: away from a claw that comes, else away from the sword. 'duck' stands above his lowered head.
    const { u, w, high } = this, over = want === 'duck', a = v.dragon.attack;
    let side = a && a.kind === 'claw' && a.stage !== 'over' ? -a.from : v.hero.x > 0.5 ? -1 : v.hero.x < -0.5 || this.hand === 'left' ? 1 : -1;
    const y = Math.min(high - u * 4, Math.max(u * 12, this.hy + u * (over ? -9 : 4)));
    // Never over the dragon's head.
    if (!over && Math.abs(this.hx + side * u * 14 - this.dx) < u * 12 && y - this.dy < u * 16) side = -side;
    const x = Math.min(w - u * 9, Math.max(u * 9, this.hx + (over ? 0 : side * u * 14)));
    const k = Number.isNaN(this.x) ? 1 : 1 - Math.exp(-step * 12), nx = k === 1 ? x : this.x + (x - this.x) * k, ny = k === 1 ? y : this.y + (y - this.y) * k;
    if (!(Math.abs(nx - this.x) < 0.05 && Math.abs(ny - this.y) < 0.05)) { this.x = nx; this.y = ny; this.hint.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`; }
  }
}
