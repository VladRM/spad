/**
 * Everything written over the fight of the eclipse. Only reads the view, the events and two places on the screen (hero, whoever speaks). Sibling of src/zbor/ui/hud.ts, same glass and bronze.
 *   Top left = hearts, below them the pups with him. Top right = pause. No bar of life and no number for the dragon: his colours show it.
 *   Beside the hero = one small word with a picture, only when a move is new. Edges = a small ember arrow where shadows come from. Bottom left = the name of a part, for a moment.
 * The DOM is touched only when something changes; everything moves with transform, scale, translate and opacity; nothing is measured while playing.
 */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../eclipsa.css';
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import { getLang } from '../../comun/i18n.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { art, icon } from '../../ui/kit.ts';
import { FLOCK, HEARTS, type Act, type EclipseEvent, type EclipseView, type Text } from '../types.ts';
import { ACTS, ft, fx, GOALS, WORDS, type Ask } from './text.ts';

export interface Spots { hero: { x: number; y: number }; speaker: { x: number; y: number; shown: boolean } }
type Side = 'left' | 'right' | 'above';

/** Seconds: the ribbon of a part; a hint has so long, of which GUIDE.lasts is seen; an arrow at the edge. */
const TITLE = 3, HINT = 5, ARROW = 1.6;
/** Seconds after which a word counts as read. */
const KNOWN = 3;
/** Seconds a need lasts before its word comes. */
const STEADY = 0.25;
const INK = '#1c1526';
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

// ───────────────────────── drawings
const o = (d: string, fill: string, w = 3) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const line = (d: string, c: string, w: number) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
/** A beam of light: a dark rim, the light blue of the player, a white core. */
const beam = (d: string, w = 9) => line(d, INK, w + 6) + line(d, '#8ff4ff', w) + line(d, '#fff', w / 3);
/** A pup from the front, 64 x 64; `empty` = a place where nobody flies. */
export const pup = (empty = false) => art(`ec-pup${empty ? ' ec-empty' : ''}`, '0 0 64 64', empty ? '<path d="M12 6L27 14Q32 11 37 14L52 6L49 22C55 29 56 40 47 48C42 58 22 58 17 48C8 40 9 29 15 22Z" fill="#0b0f2e" fill-opacity=".6" stroke="#c98a35" stroke-opacity=".8" stroke-width="3.4"/>'
  : o('M12 6L27 14Q32 11 37 14L52 6L49 22C55 29 56 40 47 48C42 58 22 58 17 48C8 40 9 29 15 22Z', '#8b4fd0') + o('M20 45C24 39 40 39 44 45C42 55 22 55 20 45Z', '#f6e3c4', 2.4) + [23, 41].map((x) => `<circle cx="${x}" cy="31" r="7" fill="#fff" stroke="${INK}" stroke-width="2.4"/><circle cx="${x}" cy="32" r="3.6" fill="${INK}"/>`).join(''));
/** The sun behind its black disc. */
export const eclipse = (cls = '') => art(`ec-sun${cls && ` ${cls}`}`, '0 0 64 64', Array.from({ length: 12 }, (_, i) => `<path d="M32 1L35 14H29Z" transform="rotate(${i * 30} 32 32)" fill="#ffc02c" stroke="${INK}" stroke-width="1.6"/>`).join('') + `<circle cx="32" cy="32" r="20" fill="#ffd45a" stroke="${INK}" stroke-width="2.6"/><circle cx="34" cy="31" r="17" fill="#120c2a"/>`);

const arrow = (x: number, y: number, deg: number) => `<g transform="translate(${x} ${y}) rotate(${deg})">${line('M-9 -8L0 0L-9 8', INK, 9)}${line('M-9 -8L0 0L-9 8', '#8ff4ff', 4.6)}</g>`;
const rider = (x: number) => `<g transform="translate(${x} 66)">${o('M-6 0L-30 -14L-22 6ZM6 0L30 -14L22 6Z', '#59dcc8', 2.4)}${o('M0 -8C9 -8 9 10 0 20C-9 10 -9 -8 0 -8Z', '#8b4fd0', 2.4)}<circle cy="-14" r="7" fill="#f6ecd9" stroke="${INK}" stroke-width="2.4"/></g>`;
const hilt = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="8" fill="#e0a24a" stroke="${INK}" stroke-width="3"/>`;
const bat = (x: number, y: number) => `<g transform="translate(${x} ${y})">${o('M0 -4L6 -9L18 -4L12 0L14 6L5 3L0 8L-5 3L-14 6L-12 0L-18 -4L-6 -9Z', '#4a2a78', 2.4)}<circle cx="-4" cy="-1" r="2" fill="#ff8a2a"/><circle cx="4" cy="-1" r="2" fill="#ff8a2a"/></g>`;
const DRAW = {
  move: rider(60) + arrow(108, 60, 0) + arrow(12, 60, 180) + arrow(60, 14, -90) + arrow(60, 106, 90),
  aim: beam('M32 90L78 40') + hilt(30, 92) + '<circle cx="84" cy="34" r="13" fill="#e0283a" stroke="#1c1526" stroke-width="3"/><circle cx="81" cy="30" r="5" fill="#ffc02c"/>',
  mirror: beam('M22 96L66 56L40 24') + `<g transform="translate(70 56) rotate(10)">${o('M0 -24C18 -14 18 14 0 24C8 8 8 -8 0 -24Z', '#e0a24a')}</g>` + hilt(20, 98),
  slash: `<path d="M50 20C92 34 92 86 50 100C72 76 72 44 50 20Z" fill="#8ff4ff" stroke="${INK}" stroke-width="3"/>` + line('M60 34C76 50 76 70 60 86', '#fff', 3),
  sweep: beam('M30 96L52 34') + hilt(28, 98) + bat(82, 38) + bat(90, 70) + arrow(68, 26, 20),
  eyes: '<path d="M34 46Q46 38 56 50Q44 56 34 46ZM86 46Q74 38 64 50Q76 56 86 46Z" fill="#ff8a2a" stroke="#1c1526" stroke-width="3"/>' + beam('M36 98L58 66') + hilt(34, 100),
  shield: '<circle cx="60" cy="60" r="35" fill="#58dcf5" fill-opacity=".4"/>' + `<circle cx="60" cy="60" r="35" stroke="${INK}" stroke-width="9"/><circle cx="60" cy="60" r="35" stroke="#8FF4FF" stroke-width="5"/>` + line('M42 42L78 78M78 42L42 78', INK, 13) + line('M42 42L78 78M78 42L42 78', '#fff', 6),
  raise: beam('M60 80V20', 11) + line('M34 24L44 34M86 24L76 34M28 50H42M92 50H78', '#8ff4ff', 4) + hilt(60, 94) + o('M44 80H76V87H44Z', '#e0a24a', 2.4),
  left: rider(72) + arrow(16, 62, 180), right: rider(48) + arrow(104, 62, 0),
};
export type Sign = keyof typeof DRAW;
/** A small medallion of dark glass with a thin bronze rim, 120 x 120. */
export const sign = (what: Sign) => art('ec-sign', '0 0 120 120', `<circle cx="60" cy="60" r="56" fill="#0d1236" fill-opacity=".95"/><circle cx="60" cy="60" r="56" stroke="${INK}" stroke-width="7"/><circle cx="60" cy="60" r="56" stroke="#c98a35" stroke-width="3.6"/>${DRAW[what]}`);
const KEY: Record<Ask, () => string> = { aim: () => ft('key.mouse'), mirror: () => ft('key.mouse'), slash: () => ft('key.click'), sweep: () => ft('key.mouse'), eyes: () => ft('key.mouse'), shield: () => 'K', raise: () => `${ft('key.hold')} E`, left: () => 'A  ←', right: () => 'D  →' };
/** Arrows at the edge: where the shadows come from (ember rim, dark violet). */
const edge = (side: Side) => art(`ec-edge ec-${side}`, '0 0 60 60', `<g transform="rotate(${side === 'left' ? 180 : side === 'above' ? -90 : 0} 30 30)">${o('M14 8L50 30L14 52L24 30Z', '#4a2a78', 4)}${line('M14 8L50 30L14 52', '#ff8a2a', 3)}</g>`);
const letter = (e: HTMLElement, t: string) => { e.textContent = t; e.dataset.t = t; };

export class EclipseHud {
  /** He plays with keys: a hint also names the key. Without: the move of the body. */
  keys = true;
  hand: 'left' | 'right' = 'right';
  private readonly el = h('div', 'k j-hud gz-hud dr-hud ec-hud');
  private readonly hearts = h('div', 'j-hearts ec-hearts', ...Array.from({ length: HEARTS }, heart));
  private readonly flock = h('div', 'ec-flock', ...Array.from({ length: FLOCK }, () => h('span', '', pup(true), pup())));
  private readonly signs = (Object.keys(DRAW) as Sign[]).map((k) => [k, sign(k)] as const); private readonly word = h('b', 'k-shout'); private readonly cap = h('kbd'); private readonly hint = h('div', 'ec-hint', h('div', 'ec-signs', ...this.signs.map(([, e]) => e)), this.word, this.cap); private readonly brief = new Brief<Ask>(); private read: Partial<Record<Ask, number>> = {};
  private readonly edges = { left: edge('left'), right: edge('right'), above: edge('above') };
  private readonly said = h('p', 'k-said'); private readonly bubble = h('div', 'gz-say', this.said); private readonly line = h('span'); private readonly face = pup(); private readonly top = h('div', 'ec-line', this.face, this.line);
  private readonly count = h('small'); private readonly name = h('b', 'k-shout dr-letter'); private readonly goal = h('span', 'k-shout'); private readonly title = h('div', 'gz-title', h('div', 'gz-heads', eclipse()), h('div', '', this.count, this.name, this.goal));
  private readonly harm = h('div', 'gz-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;

  private w = 1; private high = 1; private u = 1; private lang = ''; private why = '';
  private left = -1; private mates = -1;
  private ask: Ask | null = null; private wanted: Ask | null = null; private askFor = 0; private hx = NaN; private hy = NaN; private side = 1;
  private titleLeft = 0; private act: Act | null = null; private edgeLeft = 0;
  private sayLeft = 0; private text: Text | null = null; private pups = false; private bx = NaN; private by = NaN; private away: -1 | 1 = 1;
  private readonly resize = () => { this.w = innerWidth; this.high = innerHeight; this.u = Math.min(innerWidth / 100, innerHeight / 56.25); this.bx = this.hx = NaN; };

  constructor(root: HTMLElement, on: { onPause?: () => void } = {}) {
    for (const e of [this.hearts, this.flock]) e.setAttribute('role', 'img');
    for (const e of [this.title, this.bubble, this.top, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => on.onPause?.(), icon('pause')); this.pause.hidden = !on.onPause;
    // Never keeps the focus: Space flies up. A press on it is no cut of the sword.
    for (const k of ['pointerdown', 'mousedown']) this.pause.addEventListener(k, (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('click', () => this.pause.blur());
    dress(this.hint); this.el.append(this.harm, ...Object.values(this.edges), this.hearts, this.flock, this.pause, this.bubble, this.top, this.title, this.hint, this.stop);
    this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  /** Forgets what was going on. */
  reset() {
    this.titleLeft = this.sayLeft = this.edgeLeft = 0; this.left = this.mates = -1; this.bx = this.hx = NaN; this.brief.clear(); this.wanted = this.ask = null; this.read = {};
    for (const e of [this.hint, this.title, this.bubble, this.top, ...Object.values(this.edges)]) toggle(e, 'on', false);
  }

  onEvent(e: EclipseEvent, _v: EclipseView) {
    switch (e.type) {
      case 'act': this.act = e.index; this.titleLeft = TITLE; this.letter(); break;
      case 'say': this.text = e.text; this.pups = e.who === 'pup'; this.said.textContent = this.line.textContent = fx(e.text); this.sayLeft = Math.max(1.4, e.ms / 1000); this.bx = NaN; break;
      case 'swarm': this.from(e.from); break;
      case 'warn': { const side = e.from ?? (e.what === 'rain' ? 'above' : null); if (side) this.from(side); break; }
      case 'mate': this.flock.animate([{ translate: '0' }, { translate: '-6px' }, { translate: '5px' }, { translate: '-3px' }, { translate: '0' }], { duration: 380 }); break;
      case 'hurt': this.harm.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.15 }, { opacity: 0 }], { duration: 850, easing: 'ease-out' }); break;
      case 'won': case 'lost': this.titleLeft = this.sayLeft = this.edgeLeft = 0; break;
      case 'retry': this.reset(); break;
    }
  }
  private from(side: Side) { this.edgeLeft = ARROW; for (const [k, e] of Object.entries(this.edges)) toggle(e, 'on', k === side); }
  private letter() { const n = this.act; if (n === null) return; this.count.textContent = ft('plate', { n: n + 1 }); letter(this.name, fx(ACTS[n])); this.goal.textContent = fx(GOALS[n]); }

  update(v: EclipseView, spots: Spots, dt: number) {
    if (this.el.hidden) return;
    const lang = getLang(), f = v.hero, paused = v.state === 'paused', calm = paused ? 0 : dt, play = v.state === 'play';
    if (lang !== this.lang) { this.lang = lang; this.why = '?'; this.left = this.mates = -1; this.pause.setAttribute('aria-label', ft('pause')); this.letter(); if (this.ask) this.write(this.ask); if (this.text) this.said.textContent = this.line.textContent = fx(this.text); }
    if (this.left !== f.hearts) { this.left = f.hearts; for (let i = 0; i < HEARTS; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= f.hearts); toggle(c, 'last', f.hearts === 1 && i === 0); } this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: f.hearts, of: HEARTS })); }
    if (this.mates !== f.mates) {
      if (this.mates >= 0 && f.mates > this.mates) this.flock.children[Math.min(FLOCK, f.mates) - 1]?.animate([{ scale: 0.4 }, { scale: 1.25, offset: 0.5 }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
      this.mates = f.mates; for (let i = 0; i < FLOCK; i++) toggle(this.flock.children[i]!, 'here', i < f.mates); this.flock.setAttribute('aria-label', ft('hud.flock', { n: f.mates, of: FLOCK }));
    }

    this.titleLeft -= calm; this.sayLeft -= calm; if (this.edgeLeft > 0 && (this.edgeLeft -= calm) <= 0) for (const e of Object.values(this.edges)) toggle(e, 'on', false);
    const why = paused && v.why !== 'user' ? v.why ?? '' : '', says = this.sayLeft > 0 && !why && (play || v.state === 'won' || paused), him = says && !this.pups && spots.speaker.shown && spots.speaker.x > 0 && spots.speaker.x < this.w;
    // The dragon speaks beside his head; the pups, and he when he is not in the picture, speak in a line at the top.
    if (him) this.follow(spots, calm); toggle(this.bubble, 'on', him); toggle(this.top, 'on', says && !him); toggle(this.top, 'his', !this.pups);
    toggle(this.title, 'on', this.titleLeft > 0 && !why);
    this.guide(v, spots, play, calm);
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }

  // ───────────── a move that is new to him, beside the hero
  private guide(v: EclipseView, spots: Spots, play: boolean, dt: number) {
    const asked: Ask | null = play ? v.hint : null, always = asked === 'raise' && v.act === 3;
    // Only at the first meetings: a word he has read for some seconds in this fight does not come back (after a loss it may).
    const want = asked && asked !== this.wanted && !always && (this.read[asked] ?? 0) > KNOWN ? null : asked;
    if (want !== this.wanted) { this.wanted = want; this.askFor = 0; this.brief.clear(); } else this.askFor += dt;
    // At the sunrise the sword up waits for him as long as it takes.
    // A need that is over at once gets no word: nothing blinks.
    const ask = this.askFor < STEADY ? null : this.brief.pass(want, always ? Infinity : HINT - this.askFor);
    if (ask !== this.ask) {
      this.ask = ask; this.hint.getAnimations().forEach((a) => a.cancel());
      if (!ask) { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000, easing: 'ease-out' }); return; }
      // A side points to itself; everything else stands on the outer side of the hero.
      this.side = ask === 'left' ? -1 : ask === 'right' ? 1 : spots.hero.x < this.w * 0.5 ? -1 : 1; this.hx = NaN;
      this.write(ask); this.hint.classList.add('on'); this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
    }
    if (!ask) return;
    this.read[ask] = (this.read[ask] ?? 0) + dt;
    const { u } = this, x = clamp(spots.hero.x + this.side * u * 11, u * 9, this.w - u * 9), y = clamp(spots.hero.y, u * 13, this.high - u * 8), first = Number.isNaN(this.hx), k = first ? 1 : 1 - Math.exp(-dt * 8);
    const nx = first ? x : this.hx + (x - this.hx) * k, ny = first ? y : this.hy + (y - this.hy) * k;
    if (first || Math.abs(nx - this.hx) > 0.05 || Math.abs(ny - this.hy) > 0.05) { this.hx = nx; this.hy = ny; this.hint.style.translate = `calc(-50% + ${nx.toFixed(1)}px) calc(-50% + ${ny.toFixed(1)}px)`; }
  }
  private write(ask: Ask) { for (const [k, e] of this.signs) toggle(e, 'on', k === ask); this.word.textContent = fx(WORDS[ask][this.keys ? 'keys' : 'body']); this.cap.textContent = KEY[ask](); this.cap.hidden = !this.keys; }

  // ───────────── the bubble beside the head of the dragon: never over the corners
  private follow(spots: Spots, dt: number) {
    const { u, w, high } = this, s = spots.speaker, first = Number.isNaN(this.bx);
    if (first) { this.away = s.x > w - u * 40 ? -1 : 1; toggle(this.bubble, 'left', this.away < 0); }
    const x = this.away > 0 ? clamp(s.x + u * 6, u * 20, w - u * 27) : clamp(s.x - u * 6, u * 27, w - u * 20), y = clamp(s.y, u * 10, high - u * 20), k = first ? 1 : 1 - Math.exp(-dt * 7);
    const nx = first ? x : this.bx + (x - this.bx) * k, ny = first ? y : this.by + (y - this.by) * k;
    if (first || Math.abs(nx - this.bx) > 0.05 || Math.abs(ny - this.by) > 0.05) { this.bx = nx; this.by = ny; this.bubble.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`; }
  }
}
