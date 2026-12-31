/**
 * Before a fight with the camera, sibling of src/joc/ui/calview.ts (words on the left, the picture on the right, never covered): the player stands in the
 * outline, head to knees in the picture, still for one second; then, if they like, they try the six moves, one large at a time (each lights up, in any
 * order), and it goes on by itself. Either drive it from outside with update(), or let stanceView() do everything.
 */
import '../../joc/ui/joc.css';
import './act.css';
import { getLang } from '../../comun/i18n.ts';
import { absNow } from '../../track/types.ts';
import { tt } from '../../comun/ui/text.ts';
import { art, btn, h, icon, steps, text } from '../../ui/kit.ts';
import type { Intent } from '../types.ts';
import { Films, SIX } from './cards.ts';
import type { Hand, Move } from '../../comun/ui/figure.ts';
import { Picto } from './picto.ts';
import { at, type ActKey } from './text.ts';

/** The part of the camera input used here. `stance` as in input/body.ts. */
export interface StanceCamera {
  drawPicture(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): boolean;
  readonly stance: { hint: 'nobody' | 'center' | 'closer' | 'back' | 'still' | 'ok'; progress: number; done: boolean };
  /** as in input/body.ts: hands together before the chest but no X yet; the player is moving */
  readonly trying?: { almost: boolean; busy: boolean };
  /** the last picture; only its shape is used here */
  readonly last?: { aspect: number } | null;
}
export interface StanceOptions { onDone: () => void; onBack: () => void; hand?: Hand; /** without the corner for trying the moves */ quick?: boolean }
/** Seconds: standing quietly without a new move / at most, moving or not / after the last of the six / the word "I see you" when there is nothing to try. */
const IDLE = 8, MOST = 70, ALL = 1.4, QUICK = 0.7;
/** "Here we go!" belongs to the last part of the wait; whoever moves again gets that part back. */
const SOON = 0.72;
/** Seconds: hands together without an X before it is said how / how long that stays. */
const ALMOST = 0.6, TELL = 2.6;
/** A piece of advice stays this long, so that it can be read. */
const READ = 0.7;
/** A move that has just worked stays large this long before the next one takes its place. */
const JOY = 0.8;
/** Outline from the head to the knees, arms a little away from the body, one closed line, started at the top of the head. */
const BODY = 'M156 14c30 0 50 24 50 54 0 22-10 40-26 49v14c40 5 62 18 70 52l26 98c5 20-20 30-28 11l-34-86v64l12 134H172l-13-102h-6l-13 102H86l12-134v-64l-34 86c-8 19-33 9-28-11l26-98c8-34 30-47 70-52v-14c-16-9-26-27-26-49 0-30 20-54 50-54Z';

/** The same advice drawn, for whoever cannot read: the outline, the player in it, and which way to go. */
const arrow = (x: number, y: number, deg: number) => `<path transform="translate(${x} ${y}) rotate(${deg})" d="M-20 0H18M4-15 20 0 4 15"/>`;
const guide = () => art('a-guide', '0 0 300 230', `<g transform="translate(64 3) scale(.55)"><path class="a-who" d="${BODY}"/><path class="a-rim" d="${BODY}"/></g>
<g class="a-ways a-in">${arrow(30, 110, 0)}${arrow(270, 110, 180)}</g><g class="a-ways a-grow">${arrow(30, 110, 180)}${arrow(270, 110, 0)}</g>`);

export class StanceView {
  private readonly cv = h('canvas'); private readonly g = this.cv.getContext('2d')!;
  private readonly way = h('div'); private readonly title = h('h1', 'k-h1'); private readonly sub = h('p', 'k-lead');
  private readonly line = art('a-body', '0 0 312 400', `<path class="a-dark" d="${BODY}"/><path class="a-shape" d="${BODY}"/><path class="a-fill" d="${BODY}" pathLength="100" stroke-dasharray="0 200" visibility="hidden"/>`);
  private readonly fill = this.line.querySelector<SVGElement>('.a-fill')!;
  private readonly box = h('div', 'k-view', this.cv, this.line);
  private readonly tiles: { li: HTMLElement; pic: Picto; word: HTMLElement; how: HTMLElement; move: Move; key: (typeof SIX)[number]['word']; done: boolean }[];
  private readonly left = h('i', 'k-auto'); private readonly go: HTMLButtonElement; private readonly out: HTMLButtonElement; private readonly el: HTMLElement;
  private readonly films: Films;
  private lang = ''; private hint = ''; private hintFor = 9; private no = -1; private step = -1;
  private trying = false; private idle = 0; private total = 0; private got = 0; private over = false; private near = 0; private told = 0;
  /** The move that is large now; how long the one that has just worked still stays so. */
  private now: Move | null = null; private joy = 0;

  constructor(root: HTMLElement, private readonly cam: StanceCamera, private readonly o: StanceOptions) {
    this.tiles = SIX.map((m) => {
      const pic = new Picto(m.move, { hand: o.hand, size: 300 }), word = h('b'), how = h('span');
      return { li: h('li', 'k-tile', pic.el, h('div', '', word, how), icon('tick', 'a-tick')), pic, word, how, move: m.move, key: m.word, done: false };
    });
    this.films = new Films(() => this.tiles.map((t) => t.pic));
    this.go = btn('gold', '', () => this.finish(true), { cls: 'j-main' }); this.out = btn('plain', '', () => this.finish(false), { cls: 'j-second', icon: 'back' });
    this.go.append(this.left); this.go.hidden = true;
    this.el = h('main', 'k k-cam a-stance', h('div', 'k-side', this.way, this.title, this.sub, guide(), !o.quick && h('ul', 'a-try', ...this.tiles.map((t) => t.li)), h('div', 'k-fill'), h('div', 'k-row', this.go, this.out)), this.box);
    this.title.setAttribute('role', 'status'); this.el.dataset.hint = 'nobody';
    root.append(this.el);
  }
  dispose() { this.over = true; this.films.stop(); this.el.remove(); }
  private finish(ok: boolean) { if (this.over) return; this.dispose(); if (ok) this.o.onDone(); else this.o.onBack(); }
  /** The whole picture of the camera, nothing cut off; the outline stands on its lower edge. */
  private picture() {
    const { cv, box } = this, a = this.cam.last?.aspect || 4 / 3, wide = Math.floor(Math.min(box.clientWidth, box.clientHeight * a)), k = Math.min(devicePixelRatio || 1, 1.5);
    if (cv.style.width !== `${wide}px`) { const tall = Math.floor(wide / a); cv.style.width = `${wide}px`; cv.style.height = `${tall}px`; box.style.setProperty('--tall', `${tall}px`); }
    const w = Math.round(cv.clientWidth * k), hh = Math.round(cv.clientHeight * k);
    if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
    if (w && hh) this.cam.drawPicture(this.g, 0, 0, w, hh);
  }
  private where(step: number) {
    if (step === this.step) return;
    this.step = step; this.way.replaceChildren(steps([at('step.place'), ...(this.o.quick ? [] : [at('step.moves')]), at('step.fight')], step));
  }

  /** Once per picture; `dt` in seconds, `moves` = the intents that came since the last one. */
  update(moves: readonly Intent[], dt: number) {
    if (this.over) return;
    const s = this.cam.stance;
    this.picture();
    if (this.lang !== getLang()) {
      this.lang = getLang(); this.hint = this.line2 = ''; this.step = -1; text(this.out.lastElementChild!, tt('back')); text(this.go.querySelector('span')!, at('story.go'));
      for (const t of this.tiles) { t.word.textContent = at(t.key); t.how.textContent = at(`try.${t.move}` as ActKey); t.li.setAttribute('aria-label', at(t.key)); }
    }
    if (!this.trying) {
      this.where(0); this.hintFor += dt;
      if (s.done) {
        this.trying = true; this.el.classList.add('trying'); this.el.dataset.hint = 'ok';
        if (!this.o.quick) { this.go.hidden = false; this.go.focus({ preventScroll: true }); this.films.start(); this.turn(); }
      } else if (s.hint !== this.hint && (!this.hint || this.hintFor > READ || s.hint === 'ok')) {
        this.hint = s.hint; this.hintFor = 0; this.el.dataset.hint = s.hint;
        text(this.title, at('stance.title')); text(this.sub, at(`stance.${s.hint}`));
      }
      const k = s.done ? 100 : Math.round(s.progress * 100);
      if (k !== this.no) { this.no = k; this.fill.setAttribute('stroke-dasharray', `${k} 200`); this.fill.setAttribute('visibility', k ? 'visible' : 'hidden'); }
      if (!s.done) return;
    }
    this.where(1);
    if (this.hint !== 'try' && this.hint !== 'all') { this.hint = 'try'; text(this.title, at(this.o.quick ? 'stance.seen' : 'stance.try')); this.line2 = ''; }
    let away = false;
    for (const i of moves) {
      if (i.trouble) away = true;
      if (i.dash) this.light('side'); if (i.jump) this.light('jump'); if (i.duck) this.light('duck'); if (i.shield) this.light('shield'); if (i.slash) this.light('slash'); if (i.raise) this.light('epic');
    }
    if (away) return;                                           // wait for whoever stepped out
    const { almost = false, busy = false } = this.cam.trying ?? {};
    if (busy) this.idle = Math.min(this.idle, IDLE * SOON * 0.95); else this.idle += dt;
    this.total += dt; this.help(almost, dt);
    this.joy = Math.max(0, this.joy - dt); this.turn();
    const all = this.got === SIX.length, k = this.o.quick ? this.total / QUICK : all ? this.after / ALL : Math.max(this.idle / IDLE, this.total / MOST);
    if (all && this.hint !== 'all') { this.hint = 'all'; text(this.title, at('stance.all')); this.told = 0; }
    if (all) this.after += dt;
    const line = !this.o.quick && !all && this.told > 0 ? 'stance.x' : this.o.quick || all || k > SOON ? 'stance.soon' : 'stance.trySub';
    if (line !== this.line2) { this.line2 = line; text(this.sub, at(line)); }
    this.left.style.setProperty('--k', Math.min(1, k).toFixed(3));
    if (k >= 1) this.finish(true);
  }
  private line2: '' | 'stance.x' | 'stance.soon' | 'stance.trySub' = ''; private after = 0;
  /** The X is the one move that can nearly succeed: then its tile comes forward and one line says what is missing. */
  private help(almost: boolean, dt: number) {
    const x = this.tiles.find((t) => t.move === 'shield')!;
    this.near = almost ? this.near + dt : Math.max(0, this.near - dt * 0.5);
    if (x.done) this.told = 0; else if (this.near > ALMOST) { this.told = TELL; this.near = 0; } else this.told = Math.max(0, this.told - dt);
    x.li.classList.toggle('warn', this.told > 0);
  }
  /** Which move is large: the first one not done yet. All of the same size when all are done. */
  private turn() {
    if (this.joy > 0) return;
    const now = this.told > 0 ? 'shield' : this.tiles.find((t) => !t.done)?.move ?? null;
    if (now === this.now && now) return;
    this.now = now; this.el.classList.toggle('all', !now);
    for (const t of this.tiles) {
      const on = t.move === now; t.li.classList.toggle('now', on);
      if (on) { t.li.setAttribute('aria-current', 'step'); t.li.animate([{ opacity: 0.3, scale: 0.94 }, { opacity: 1, scale: 1 }], { duration: 220, easing: 'ease-out' }); } else t.li.removeAttribute('aria-current');
    }
  }
  private light(m: Move) {
    const t = this.tiles.find((x) => x.move === m)!;
    if (t.done) return;
    t.done = true; t.li.classList.add('lit'); this.got++; this.idle = 0; if (m === this.now) this.joy = JOY;
    t.li.animate([{ scale: 1 }, { scale: 1.08, offset: 0.35 }, { scale: 1 }], { duration: 350, easing: 'ease-out' });
  }
}
/** Runs by itself until the player is ready (true) or goes back (false). `poll` hands over the new intents. `back()` leaves from outside (Esc). */
export function stanceView(root: HTMLElement, cam: StanceCamera & { poll(now: number): Intent[] }, o: Omit<StanceOptions, 'onDone' | 'onBack'> = {}): { done: Promise<boolean>; back: () => void } {
  let raf = 0, last = performance.now(), view: StanceView, end!: (ok: boolean) => void;
  const done = new Promise<boolean>((r) => { end = (ok) => { cancelAnimationFrame(raf); view.dispose(); r(ok); }; });
  view = new StanceView(root, cam, { ...o, onDone: () => end(true), onBack: () => end(false) });
  const tick = () => { raf = requestAnimationFrame(tick); const p = performance.now(), dt = Math.min(0.1, (p - last) / 1000); last = p; view.update(cam.poll(absNow()), dt); };
  raf = requestAnimationFrame(tick);
  return { done, back: () => end(false) };
}
