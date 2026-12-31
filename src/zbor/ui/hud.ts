/**
 * Everything written over the flight. Only reads the view, the events and three places on the screen (hero, head of the great dragon, sun). Sibling of src/pod/ui/hud.ts, same glass and bronze.
 *   Top left = hearts, below them the flock (a pup is lost before a heart, so they stand together). Top right = the sword that fills with light, below it the four chains, only in the chase; pause.
 *   Round the sun = while the jaws close on it: a thin ring with a piece of light for every hit still needed; it draws together and turns warm as they shut. Beside it, the first time, the word for it.
 *   Edges = one small word with a picture, only when a move is new. Bottom left = the name of a chapter, for a moment. Middle and lower middle stay empty: there he flies, and there everything comes from.
 * The DOM is touched only when something changes; everything moves with transform, scale, translate and opacity; nothing is measured while playing.
 */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import '../../pod/ui/drum-ui.css';
import '../../pod/pod.css';
import '../zbor.css';
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import { getLang } from '../../comun/i18n.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { pic } from '../../pod/ui/picto.ts';
import { art, icon } from '../../ui/kit.ts';
import { LINES } from '../tuning.ts';
import { CHAINS, FLOCK, HEARTS, type Chapter, type FlightEvent, type FlightView, type Text } from '../types.ts';
import { CHAPTERS, ft, fx, GOALS, WORDS, type Ask } from './text.ts';

export interface Spots { hero: { x: number; y: number }; speaker: { x: number; y: number; shown: boolean }; sun?: { x: number; y: number; shown: boolean } }

/** Seconds: the ribbon of a chapter; a cheer; a hint has so long, of which GUIDE.lasts is seen (the sword held up: longer, he has to find the key). */
const TITLE = 3, CHEER = { clean: 1, caught: 2.4 }, HINT = 4, LONG = 9;
/** The rules give a hint only at the first meetings; `sword up` they give every time it is full, here it is said so many times. The last one, for the sun, always comes. */
const TWICE = 2;
/** In the tower everything is short, and round his head are the jaws and the sun: there all words stand at the top, so long, and a new grab ends them. */
const FALL = 2;
/** Its light: blue, cream, then the orange of danger. */
const HEAT = [[143, 244, 255], [255, 240, 192], [255, 138, 42]] as const, heat = (k: number) => { const i = k < 0.5 ? 0 : 1, q = k * 2 - i; return `rgb(${HEAT[i].map((a, n) => Math.round(a + (HEAT[i + 1][n] - a) * q)).join(' ')})`; };
/** The ring round the sun: half its size in u while the jaws are open / shut (its line stands at 0.84 of that), and how soon it is where the sun is. */
const RING = { open: 7.9, shut: 5.3, follow: 14 } as const;
const INK = '#1c1526', EASE = 'cubic-bezier(.2, 1.5, .4, 1)';
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Lines of the young dragon and of the pups: they fly below and behind, where nothing may be written, so their words stand at the top. All others are the great dragon's. */
const OURS = new Set<Text>([LINES.takeoff, LINES.cage, LINES.flock, LINES.dive, LINES.raise]);

// ───────────────────────── drawings
const o = (d: string, fill: string, w = 3) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const line = (d: string, c: string, w: number) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
const both = (f: string) => f + `<g transform="matrix(-1 0 0 1 64 0)">${f}</g>`;
/** Head of a young dragon from the front, 64 x 64: violet, turquoise crest, cream horns. `skin` 1 = the turquoise kind. */
export function head(skin: 0 | 1 = 0, cls = '') {
  const [a, b, c] = skin ? ['#2fb9ad', '#8b4fd0', '#8ff0df'] : ['#8b4fd0', '#3fc9bb', '#b98af0'];
  return art(`zb-head${cls && ` ${cls}`}`, '0 0 64 64', both(o('M17 19C9 15 7 8 9 2C15 5 23 9 26 15Z', '#f3dfb4') + o('M12 30L1 25L4 34L0 41L13 42Z', b))
    + o('M32 5L38 15L26 15Z', b) + o('M32 11C46 11 55 20 54 33C54 41 49 44 46 50C43 57 38 60 32 60S21 57 18 50C15 44 10 41 10 33C9 20 18 11 32 11Z', a, 3.4) + line('M18 23C20 18 24 16 28 15', c, 3)
    + o('M19 46C22 40 42 40 45 46C44 55 38 57.500 32 57.500S20 55 19 46Z', '#f6e3c4', 2.4) + both(`<circle cx="22" cy="32" r="7.600" fill="#fff" stroke="${INK}" stroke-width="2.600"/><circle cx="23.500" cy="33" r="4" fill="${INK}"/><circle cx="22" cy="31" r="1.500" fill="#fff"/><circle cx="28.500" cy="46" r="1.400" fill="${INK}"/>`) + line('M27 51Q32 55 37 51', INK, 2.4));
}
/** A place in the flock where nobody flies yet. */
const nobody = () => art('zb-head zb-empty', '0 0 64 64', '<path d="M12 5C17 7 22 10 25 14Q32 9 39 14C42 10 47 7 52 5C53 11 52 16 48 20C53 25 54 29 54 33C54 41 49 44 46 50C43 57 38 60 32 60S21 57 18 50C15 44 10 41 10 33C10 29 11 25 16 20C12 16 11 11 12 5Z" fill="#0b0f2e" fill-opacity=".62" stroke="#c98a35" stroke-opacity=".8" stroke-width="3.400"/>');
/** One chain: whole, cracked, in two pieces. The CSS shows one of the three. */
const link = (d: string) => line(d, INK, 13) + line(d, '#8f97ad', 7.5) + line(d, '#d6dcec', 2);
const CHAIN = `<g class="zb-c0">${link('M20 25A9 9 0 0 1 7 12')}${link('M41 23A9 9 0 0 1 57 38')}</g><g class="zb-c1">${link('M13 24A8 8 0 0 1 24 13L34 23A8 8 0 0 1 23 34Z')}${link('M32 42A8 8 0 0 1 43 31L52 41A8 8 0 0 1 41 52Z')}${line('M27 27L38 38', INK, 13)}${line('M27 27L38 38', '#c98a35', 7.5)}<path class="zb-crack" d="M38 17L29 28L38 34L27 48" stroke="${INK}" stroke-width="7"/><path class="zb-crack" d="M38 17L29 28L38 34L27 48" stroke="#8ff4ff" stroke-width="3.400"/></g>`;

/** The young dragon with his rider from behind, middle 0,0; `up` = how high the tips of the wings are. */
const flyer = (up: number, wide = 1) => [-1, 1].map((d) => `<g transform="scale(${d * wide} 1)">${o(`M3 -1L14 ${-5 - up * 0.6}L29 ${-1 - up}L23 ${4 - up * 0.5}L17 ${2 - up * 0.3}L13 ${7 - up * 0.2}L8 4L3 7Z`, '#59dcc8', 2.2)}${line(`M3 -1L14 ${-5 - up * 0.6}L29 ${-1 - up}`, INK, 5)}${line(`M3 -1L14 ${-5 - up * 0.6}L29 ${-1 - up}`, '#9a5fe0', 2.6)}</g>`).join('')
  + o('M0 -5C6 -5 7 1 6 6C5 11 2 14 0 17C-2 14 -5 11 -6 6C-7 1 -6 -5 0 -5Z', '#8b4fd0', 2.2) + o('M0 1L3 6L0 11L-3 6Z', '#59dcc8', 1.4) + o('M-4 -7L4 -7L6 1L-6 1Z', '#e0283a', 1.8) + `<circle cx="0" cy="-11" r="5.600" fill="#f6ecd9" stroke="${INK}" stroke-width="2.200"/><path d="M0 -16.500V-8" stroke="#F27530" stroke-width="3"/>`;
const at = (x: number, y: number, k: number, what: string, cls = '') => `<g transform="translate(${x} ${y}) scale(${k})"><g${cls ? ` class="${cls}"` : ''}>${what}</g></g>`;
/** A light arrow with its tip at x, y, pointing to `deg` (0 = right, 90 = down). */
const arrow = (x: number, y: number, deg: number) => `<g transform="translate(${x} ${y}) rotate(${deg})">${line('M-9 -8L0 0L-9 8', INK, 9)}${line('M-9 -8L0 0L-9 8', '#8ff4ff', 4.6)}</g>`;
const cut = `<path d="M14 -38C46 -20 46 20 14 38C32 16 32 -16 14 -38Z" fill="#8ff4ff" stroke="${INK}" stroke-width="3"/><path d="M20 -28C38 -13 38 13 20 28" stroke="#fff" stroke-width="2.600"/>`;
const BLADE = o('M-4 12V-26L0 -34L4 -26V12Z', '#dffcff', 2.6) + line('M0 8V-27', '#58dcf5', 2) + o('M-11 12H11V17H-11Z', '#e0a24a', 2.4) + o('M-3 17H3V29H-3Z', '#6b3f2a', 2.2) + `<circle cx="0" cy="31" r="3.800" fill="#e0a24a" stroke="${INK}" stroke-width="2"/>`;
const RAYS = [-60, -30, 0, 30, 60].map((a) => `<path d="M0 -41V-49" transform="rotate(${a} 0 -8)" stroke="#8ff4ff" stroke-width="4"/>`).join('');
const DRAW = {
  fly: at(60, 63, 1.36, flyer(3)) + arrow(111, 60, 0) + arrow(9, 60, 180), left: at(71, 63, 1.5, `<g transform="rotate(-12)">${flyer(3)}</g>`, 'zb-m-left') + arrow(12, 60, 180), right: at(49, 63, 1.5, `<g transform="rotate(12)">${flyer(3)}</g>`, 'zb-m-right') + arrow(108, 60, 0),
  down: at(60, 48, 1.75, flyer(16, 0.66), 'zb-m-down') + arrow(60, 107, 90), up: at(60, 74, 1.6, flyer(-6), 'zb-m-up') + arrow(60, 13, -90),
  slash: at(46, 60, 1.2, cut, 'zb-m-cut'), shield: '<circle cx="60" cy="60" r="35" fill="#58dcf5" fill-opacity=".4"/>' + `<circle cx="60" cy="60" r="35" stroke="${INK}" stroke-width="9"/><circle cx="60" cy="60" r="35" stroke="#8FF4FF" stroke-width="5"/>` + at(60, 63, 1.2, flyer(8, 0.74)),
  raise: at(60, 68, 1.16, RAYS + BLADE, 'zb-m-raise'),
  chain: '<g class="zb-turn"><path d="M8 60H112" stroke="#1c1526" stroke-width="17"/><path d="M10 60H110" stroke="#ffb43a" stroke-width="10" stroke-dasharray="15 9"/><path d="M10 60H110" stroke="#fff0c0" stroke-width="3" stroke-dasharray="15 9"/><g class="zb-m-across"><path d="M60 16V104" stroke="#1c1526" stroke-width="13"/><path d="M60 16V104" stroke="#8ff4ff" stroke-width="7.500"/><path d="M60 20V100" stroke="#fff" stroke-width="2.600"/></g></g>',
};
export type Sign = keyof typeof DRAW;
/** The ring round the sun, `of` pieces from the top on: a trace that stays, and over it the light that goes out with a hit. */
const ring = (of: number) => { const gap = of > 1 ? 0.13 : 0, p = (a: number) => `${(42 * Math.sin(a)).toFixed(2)} ${(-42 * Math.cos(a)).toFixed(2)}`; return Array.from({ length: of }, (_, i) => { const a = i / of * 2 * Math.PI + gap, b = (i + 1) / of * 2 * Math.PI - gap, m = (a + b) / 2, d = `M${p(a)}A42 42 0 0 1 ${p(m)}A42 42 0 0 1 ${p(b)}`; return `<path class="zb-trace" d="${d}" stroke="${INK}" stroke-width="2.4"/><g class="zb-seg">${line(d, INK, 6)}<path class="zb-lit" d="${d}" stroke-width="3.2"/></g>`; }).join(''); };
/** A small medallion of dark glass with a thin bronze rim, 120 x 120. */
export const sign = (what: Sign) => art('zb-sign', '0 0 120 120', `<circle cx="60" cy="60" r="56" fill="#0d1236" fill-opacity=".95"/><circle cx="60" cy="60" r="56" stroke="${INK}" stroke-width="7"/><circle cx="60" cy="60" r="56" stroke="#c98a35" stroke-width="3.600"/><path d="M15 38A50 50 0 0 1 76 13" stroke="#ffe2a8" stroke-width="2.200"/>${DRAW[what]}`);
const SIGN: Record<Ask, Sign> = { left: 'left', right: 'right', up: 'up', jump: 'up', down: 'down', slash: 'slash', chain: 'chain', strike: 'slash', raise: 'raise' };
const KEY: Record<Ask, () => string> = { left: () => 'A  ←', right: () => 'D  →', up: () => ft('key.space'), jump: () => ft('key.space'), down: () => 'S  ↓', slash: () => ft('key.click'), strike: () => ft('key.click'), chain: () => ft('key.drag'), raise: () => `${ft('key.hold')} E` };

/** Bronze hilt and a blade of dark glass, 230 x 44: the sword of the road, with ids of its own (a gradient inside a hidden drawing paints nothing). */
const HILT = '<defs><linearGradient id="zb-br" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a6"/><stop offset=".45" stop-color="#cf9240"/><stop offset="1" stop-color="#6e421c"/></linearGradient><linearGradient id="zb-gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3668"/><stop offset=".5" stop-color="#0b1030"/><stop offset="1" stop-color="#1b2455"/></linearGradient></defs>'
  + o('M43 12H211L228 22L211 32H43Z', INK, 5) + o('M43 12H211L228 22L211 32H43Z', 'url(#zb-br)', 0) + o('M44 14.500H210L223.500 22L210 29.500H44Z', 'url(#zb-gl)', 1.2) + o('M13 16.500H35V27.500H13Z', '#5b3326', 2.4) + line('M17 16.500L21 27.500M23 16.500L27 27.500M29 16.500L33 27.500', '#a9683f', 2)
  + `<circle cx="9" cy="22" r="8" fill="url(#zb-br)" stroke="${INK}" stroke-width="2.400"/><circle cx="9" cy="22" r="3.600" fill="#8FF4FF" stroke="${INK}" stroke-width="1.400"/>` + o('M34 3C41 3 46 6 46 10L44 16Q48 22 44 28L46 34C46 38 41 41 34 41C38 34 37 29 36 22C37 15 38 10 34 3Z', 'url(#zb-br)', 2.4) + o('M41 17L46 22L41 27L37 22Z', '#1f9b8c', 1.6);
/** Words with a gold or light face over a dark rim: the CSS draws the face from data-t. */
const letter = (e: HTMLElement, t: string) => { e.textContent = t; e.dataset.t = t; };

export class FlightHud {
  /** He plays with keys: a hint also names the key. Without: the move of the body. */
  keys = true;
  hand: 'left' | 'right' = 'right';
  private readonly el = h('div', 'k j-hud gz-hud dr-hud zb-hud');
  private readonly hearts = h('div', 'j-hearts zb-hearts', ...Array.from({ length: HEARTS }, heart));
  private readonly flock = h('div', 'zb-flock', ...Array.from({ length: FLOCK }, () => h('span', '', nobody(), head(0, 'zb-s0'), head(1, 'zb-s1'))));
  private readonly fill = h('i', 'dr-fill', h('u')); private readonly glow = h('i', 'dr-glow');
  private readonly sword = h('div', 'dr-sword', this.glow, art('dr-hilt', '0 0 230 44', HILT), h('span', 'dr-blade', this.fill, h('i', 'dr-shine')), h('i', 'dr-glint'));
  private readonly chains = h('div', 'zb-chains', ...Array.from({ length: CHAINS }, () => art('zb-chain', '0 0 64 64', CHAIN)));
  private readonly signs = (Object.keys(DRAW) as Sign[]).map((k) => [k, sign(k)] as const); private readonly word = h('b', 'k-shout'); private readonly cap = h('kbd'); private readonly hint = h('div', 'zb-hint', h('div', 'zb-signs', ...this.signs.map(([, e]) => e)), this.word, this.cap); private readonly brief = new Brief<Ask>();
  private readonly ring = art('zb-ring', '-50 -50 100 100', ''); private readonly jaws = h('div', 'zb-jaws', this.ring);
  private readonly cheer = h('div', 'k-shout dr-letter zb-cheer');
  private readonly said = h('p', 'k-said'); private readonly bubble = h('div', 'gz-say', this.said); private readonly line = h('span'); private readonly ours = h('div', 'zb-line', head(), this.line);
  private readonly count = h('small'); private readonly name = h('b', 'k-shout dr-letter'); private readonly goal = h('span', 'k-shout'); private readonly who = h('div', 'gz-heads'); private readonly title = h('div', 'gz-title', this.who, h('div', '', this.count, this.name, this.goal));
  private readonly harm = h('div', 'gz-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;

  private w = 1; private u = 1; private lang = ''; private why = '';
  private left = -1; private mates = '?'; private cut = '?';
  private light = 0; private drawn = -1; private percent = -1; private full = false; private fresh = true;
  private ask: Ask | null = null; private wanted: Ask | null = null; private askFor = 0; private readonly times = new Map<Ask, number>();
  /** the ring: how many pieces it has, how many still shine; where it stands; he has once struck the jaws */ private of = 0; private needs = -1; private warm = -1; private jx = NaN; private jy = NaN; private struck = false; private told = ''; private readonly met = new Map<string, number>();
  private titleLeft = 0; private chapter: Chapter | null = null; private cheerLeft = 0; private cheered: keyof typeof CHEER | null = null;
  private sayLeft = 0; private text: Text | null = null; private mine = false; private bx = NaN; private by = NaN; private away: -1 | 1 = 1;
  private readonly resize = () => { this.w = innerWidth; this.u = Math.min(innerWidth / 100, innerHeight / 56.25); this.bx = this.jx = NaN; };

  constructor(root: HTMLElement, on: { onPause?: () => void } = {}) {
    for (const e of [this.hearts, this.flock, this.sword, this.chains, this.jaws]) e.setAttribute('role', 'img');
    for (const e of [this.cheer, this.title, this.bubble, this.ours, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => on.onPause?.(), icon('pause')); this.pause.hidden = !on.onPause;
    // Never keeps the focus: Space beats the wings. A press on it is no cut of the sword.
    for (const k of ['pointerdown', 'mousedown']) this.pause.addEventListener(k, (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('click', () => this.pause.blur());
    dress(this.hint); this.el.append(this.harm, this.hearts, this.flock, this.sword, this.chains, this.pause, this.jaws, this.cheer, this.bubble, this.ours, this.title, this.hint, this.stop);
    this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  /** Forgets what was going on, also which hints were already given: after a loss they help again. */
  reset() {
    this.titleLeft = this.cheerLeft = this.sayLeft = 0; this.left = this.drawn = this.percent = -1; this.mates = this.cut = '?'; this.fresh = true; this.bx = NaN; this.cheered = null; this.times.clear(); this.brief.clear(); this.wanted = this.ask = null; this.needs = this.warm = -1; this.of = 0; this.jx = NaN; this.struck = false; this.told = ''; this.met.clear();
    toggle(this.hint, 'on', false); for (const e of [this.jaws, this.title, this.cheer, this.bubble, this.ours]) toggle(e, 'on', false);
  }

  onEvent(e: FlightEvent, v: FlightView) {
    switch (e.type) {
      case 'chapter': this.chapter = e.index; this.titleLeft = TITLE; this.who.replaceChildren(e.index === 0 ? head() : e.index === 1 ? pic('dragon') : sun()); this.letter(); break;
      case 'say': this.text = e.text; this.mine = OURS.has(e.text); this.said.textContent = this.line.textContent = fx(e.text); this.sayLeft = v.chapter === 2 ? FALL : Math.max(1.4, e.ms / 1000); this.bx = NaN; break;
      case 'burst': if (this.sayLeft < FALL - 0.1) this.sayLeft = 0; break;
      case 'chain': { const i = v.chains.findIndex((c) => c.id === e.id); this.chains.children[i]?.animate([{ scale: 1 }, { scale: 1.4, offset: 0.2 }, { scale: 1 }], { duration: 480, easing: 'ease-out' }); if (e.hp === 0 && e.clean) this.cry('clean'); break; }
      case 'scene': if (e.what === 'caught') this.cry('caught'); break;
      case 'join': this.flock.children[Math.min(FLOCK, e.count) - 1]?.animate([{ scale: 0.4 }, { scale: 1.25, offset: 0.5 }, { scale: 1 }], { duration: 420, easing: 'ease-out' }); break;
      case 'mate': this.flock.animate([{ translate: '0' }, { translate: '-6px' }, { translate: '5px' }, { translate: '-3px' }, { translate: '0' }], { duration: 380 }); break;
      // Red only when it was really a heart: a pup that flies off costs none.
      case 'hurt': if (this.left > e.hearts) this.harm.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.12 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); break;
      case 'ready': this.sword.animate([{ scale: 1 }, { scale: 1.1, offset: 0.3 }, { scale: 1 }], { duration: 460, easing: 'ease-out' }); break;
      case 'gulp': this.jx = NaN; break;
      case 'jaw': this.struck = true; this.ring.animate([{ scale: 1 }, { scale: 1.12, offset: 0.25 }, { scale: 1 }], { duration: 260, easing: 'ease-out' }); break;
      // Free: the ring bursts open. Swallowed: it is gone where the sun has gone.
      case 'freed': toggle(this.jaws, 'gone', false); break;
      case 'swallow': toggle(this.jaws, 'gone', true); break;
      case 'won': case 'lost': this.titleLeft = this.sayLeft = 0; break;
      case 'retry': this.reset(); break;
    }
  }
  private letter() { const n = this.chapter; if (n === null) return; this.count.textContent = ft('plate', { n: n + 1 }); letter(this.name, fx(CHAPTERS[n])); this.goal.textContent = fx(GOALS[n]); }
  private cry(k: keyof typeof CHEER) { this.cheered = k; this.cheerLeft = CHEER[k]; letter(this.cheer, ft(`big.${k}`)); this.cheer.animate([{ scale: 0.6 }, { scale: 1 }], { duration: 200, easing: EASE }); }

  update(v: FlightView, spots: Spots, dt: number) {
    if (this.el.hidden) return;
    const lang = getLang(), f = v.flyer, paused = v.state === 'paused', calm = paused ? 0 : dt, play = v.state === 'play';
    if (lang !== this.lang) { this.lang = lang; this.why = '?'; this.left = this.percent = -1; this.mates = this.cut = '?'; this.pause.setAttribute('aria-label', ft('pause')); this.letter(); if (this.ask) this.write(this.ask); if (this.cheered) letter(this.cheer, ft(`big.${this.cheered}`)); if (this.text) this.said.textContent = this.line.textContent = fx(this.text); }
    if (this.left !== f.hearts) { this.left = f.hearts; for (let i = 0; i < HEARTS; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= f.hearts); toggle(c, 'last', f.hearts === 1 && i === 0); } this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: f.hearts, of: HEARTS })); }
    this.friends(v); this.filling(Math.max(v.light, f.ray), v.light >= 0.995 || f.ray > 0, calm); this.net(v);

    this.titleLeft -= calm; this.cheerLeft -= calm; this.sayLeft -= calm;
    const why = paused && v.why !== 'user' ? v.why ?? '' : '', says = this.sayLeft > 0 && !why && (play || v.state === 'won' || paused), him = says && !this.mine && v.chapter !== 2 && spots.speaker.shown && spots.speaker.x > 0 && spots.speaker.x < this.w;
    // The great dragon speaks beside his head; when he is not in the picture his words stand at the top, with his face.
    if (him) this.follow(spots, calm); toggle(this.bubble, 'on', him); toggle(this.ours, 'on', says && !him); toggle(this.ours, 'his', !this.mine);
    toggle(this.title, 'on', this.titleLeft > 0 && !why); toggle(this.cheer, 'on', this.cheerLeft > 0 && !why);
    this.bite(v, spots, calm); this.guide(v, spots, play, calm);
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }

  // ───────────── the flock, the sword, the net
  private friends(v: FlightView) {
    let key = ''; for (const m of v.mates) if (m.state !== 'lost' && key.length < FLOCK) key += m.skin;
    if (key === this.mates) return; this.mates = key;
    for (let i = 0; i < FLOCK; i++) (this.flock.children[i] as HTMLElement).dataset.skin = key[i] ?? '';
    this.flock.setAttribute('aria-label', ft('hud.flock', { n: key.length, of: FLOCK }));
  }
  private filling(goal: number, full: boolean, dt: number) {
    if (this.fresh) { this.fresh = false; this.light = goal; } else this.light += (goal - this.light) * (1 - Math.exp(-dt * 9));
    if (Math.abs(goal - this.light) < 0.002) this.light = goal;
    if (this.light !== this.drawn) { this.drawn = this.light; this.fill.style.transform = `translate3d(${((this.light - 1) * 100).toFixed(2)}%, 0, 0)`; this.glow.style.opacity = (0.25 * Math.min(1, this.light * 4) + 0.4 * this.light).toFixed(2); }
    if (full !== this.full) { this.full = full; toggle(this.sword, 'full', full); }
    const n = Math.round(goal * 20) * 5; if (n !== this.percent) { this.percent = n; this.sword.setAttribute('aria-label', ft('hud.light', { n })); }
  }
  private net(v: FlightView) {
    let key = v.chapter === 1 ? '' : '-', left = 0; if (!key) for (const c of v.chains) { key += c.hp + (c.hot > 0 && c.hp ? 'h' : ' '); if (c.hp) left++; }
    if (key === this.cut) return; this.cut = key; toggle(this.chains, 'on', key !== '-' && key !== ''); if (key === '-') return;
    for (let i = 0; i < CHAINS; i++) { const e = this.chains.children[i] as HTMLElement; e.dataset.hp = key[i * 2] ?? '2'; toggle(e, 'hot', key[i * 2 + 1] === 'h'); }
    this.chains.setAttribute('aria-label', ft('hud.chains', { n: left }));
  }

  // ───────────── the jaws round the sun
  private bite(v: FlightView, spots: Spots, dt: number) {
    const g = v.gulp, s = spots.sun, on = !!g && !!s?.shown && (v.state === 'play' || v.state === 'paused'); toggle(this.jaws, 'on', on); if (!on) return;
    if (g.of !== this.of) { this.of = g.of; this.needs = -1; this.ring.firstElementChild!.innerHTML = ring(g.of); }
    if (g.needs !== this.needs) { this.needs = g.needs; toggle(this.jaws, 'gone', false); const all = this.ring.firstElementChild!.children; for (let i = 0; i < g.of; i++) toggle(all[i * 2 + 1]!, 'out', i >= g.needs); this.jaws.setAttribute('aria-label', ft('hud.jaws', { n: g.needs })); }
    const { u } = this, first = Number.isNaN(this.jx), k = first ? 1 : 1 - Math.exp(-dt * RING.follow), warm = Math.round(clamp((g.k - 0.3) / 0.5) * 20) / 20; this.jx = first ? s.x : this.jx + (s.x - this.jx) * k; this.jy = first ? s.y : this.jy + (s.y - this.jy) * k;
    if (warm !== this.warm) { this.warm = warm; this.jaws.style.setProperty('--lit', heat(warm)); toggle(this.jaws, 'soon', g.k > 0.78); }
    this.jaws.style.transform = `translate3d(${this.jx.toFixed(1)}px, ${this.jy.toFixed(1)}px, 0) scale(${(this.round(g.k) / 8).toFixed(3)})`;
    // the word stands over it, where neither he nor the hero is
    if (this.ask === 'strike') this.beside(g.k);
  }
  private round(k: number) { return RING.open + (RING.shut - RING.open) * clamp(k); }
  private beside(k: number) { this.hint.style.translate = `calc(-50% + ${this.jx.toFixed(1)}px) calc(-100% + ${(this.jy - this.u * this.round(k)).toFixed(1)}px)`; }

  // ───────────── a move that is new to him
  private guide(v: FlightView, spots: Spots, play: boolean, dt: number) {
    let want: Ask | null = play ? v.hint : null; if (!want) this.told = '';
    if (want === 'slash' && v.aim?.kind === 'chain') want = 'chain'; else if (want === 'up' && !this.keys) want = 'jump'; if (v.chapter === 2 && want) want = this.inTower(v, want);
    if (want !== this.wanted) { this.wanted = want; this.askFor = 0; this.brief.clear(); if (want) this.times.set(want, (this.times.get(want) ?? 0) + 1); } else this.askFor += dt;
    const last = want === 'raise' && v.chapter === 2, known = want === 'raise' && !last && this.times.get(want)! > TWICE;
    const ask = this.brief.pass(known ? null : want, last ? Infinity : (want === 'raise' || want === 'chain' || want === 'strike' ? LONG : HINT) - this.askFor);
    if (ask === this.ask) return;
    this.ask = ask; this.hint.getAnimations().forEach((a) => a.cancel());
    if (!ask) { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000, easing: 'ease-out' }); return; }
    toggle(this.hint, 'near', ask === 'strike'); if (ask === 'strike') this.beside(v.gulp?.k ?? 0); else this.hint.style.translate = '';
    // A side points to itself; everything else stands on the side where he is not.
    toggle(this.hint, 'right', ask === 'right' || ask !== 'left' && spots.hero.x < this.w * 0.42);
    if (ask === 'chain') { const c = v.chains.find((x) => x.hot > 0 && x.hp); this.hint.style.setProperty('--turn', `${-(c?.degrees ?? 0)}deg`); }
    this.write(ask); this.hint.classList.add('on'); this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
  }
  /** In the tower a word is said at the first meeting only: strike, until he has once struck the jaws; down, once for a low hole and once for the last dive; a side, twice, and twice more for the flame. */
  private inTower(v: FlightView, want: Ask): Ask | null {
    if (want === 'raise') return want; if (want === 'slash') return v.gulp && !Number.isNaN(this.jx) && !this.struck ? 'strike' : null;
    const key = want === 'down' ? (v.stretch === 'dive' ? 'dive' : 'low') : v.beam ? 'flame' : 'side', now = `${key} ${want}`; if (now !== this.told) { this.told = now; this.met.set(key, (this.met.get(key) ?? 0) + 1); }
    return this.met.get(key)! > (want === 'down' ? 1 : TWICE) ? null : want;
  }
  private write(ask: Ask) { const s = SIGN[ask]; for (const [k, e] of this.signs) toggle(e, 'on', k === s); this.word.textContent = fx(WORDS[ask]); toggle(this.hint, 'long', this.word.textContent.length > 10); this.cap.textContent = KEY[ask](); this.cap.hidden = !this.keys; }

  // ───────────── the bubble beside the head of the great dragon: always in the upper third, never over the corners; higher still while the ring and its word are there
  private follow(spots: Spots, dt: number) {
    const { u, w } = this, s = spots.speaker, first = Number.isNaN(this.bx);
    if (first) { this.away = s.x > w - u * 48 ? -1 : 1; toggle(this.bubble, 'left', this.away < 0); }
    const x = this.away > 0 ? clamp(s.x + u * 6, u * 20, w - u * 45) : clamp(s.x - u * 6, u * 45, w - u * 20), y = clamp(s.y, u * 8, u * (this.jaws.classList.contains('on') ? 13 : 17)), k = first ? 1 : 1 - Math.exp(-dt * 7);
    const nx = first ? x : this.bx + (x - this.bx) * k, ny = first ? y : this.by + (y - this.by) * k;
    if (first || Math.abs(nx - this.bx) > 0.05 || Math.abs(ny - this.by) > 0.05) { this.bx = nx; this.by = ny; this.bubble.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`; }
  }
}
/** The sun without his net, for the last chapter. */
export const sun = () => art('zb-head zb-sun', '0 0 64 64', Array.from({ length: 10 }, (_, i) => `<path d="M32 1L37 14H27Z" transform="rotate(${i * 36} 32 32)" fill="#ffc02c" stroke="${INK}" stroke-width="2.600"/>`).join('') + `<circle cx="32" cy="32" r="19" fill="#ffd45a" stroke="${INK}" stroke-width="3"/><circle cx="28" cy="27" r="9" fill="#fff3c0"/>`);
