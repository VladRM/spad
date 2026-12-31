/**
 * Everything written over the road. Only reads the view, the events and two places on the screen (hero, who speaks).
 *   Top = the sword that fills with freed light; hearts only in an arena. Left = the one word that says what to do. Right = praise. Below = titles. The middle belongs to the road.
 * One big text at a time (pick in text.ts). The DOM is touched only when something changes; everything moves with transform, scale, translate and opacity; nothing is measured while playing.
 */
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import './drum-ui.css';
import '../pod.css';
import { getLang } from '../../comun/i18n.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { Move, type Big } from '../../garzi/ui/picto.ts';
import { art, icon } from '../../ui/kit.ts';
import type { RoadHudding, RoadShowing } from '../look.ts';
import { LAST } from '../tuning.ts';
import type { Ask, Part, RoadEvent, RoadView } from '../types.ts';
import { pic, picture, SHOWN, type Pic, type Shown } from './picto.ts';
import { ARENAS, bit, PARTS, pick, rt, rx, WORDS } from './text.ts';

/** Seconds: a drop of light on its way; titles, and at least so long; from one small praise to the next; how long the joke waits for its speaker to be seen. */
const FLY = 0.5, TITLE = { part: 1.9, /** the flyer is there at once and has something to say */ chase: 1, arena: 1.5 }, TITLE_MIN = 0.7, REST = 6, PATIENCE = 2, READY = 2;
/** The sword, in units (1% of the picture): its width, where the blade begins and how long it is, its middle from the top. */
const SWORD = 23, BLADE = 4.6, LONG = 17.6, MIDDLE = 3.1;
/** Room that the big word takes at its edge; half height of the largest bubble. */
const WORD = 19, EASE = 'cubic-bezier(.2, 1.5, .4, 1)';
type Cheer = 'perfect' | 'chain' | 'dragon' | 'dragon2' | 'free' | 'fire' | 'beaten' | 'won';
/** `free` ones are said every time, the others only after a REST. */
const CHEER: Record<Cheer, { rank: number; s: number; free?: boolean }> = { perfect: { rank: 1, s: 0.8 }, chain: { rank: 1, s: 0.9 }, dragon: { rank: 2, s: 0.9, free: true }, dragon2: { rank: 2, s: 0.9, free: true }, fire: { rank: 2, s: 1, free: true }, beaten: { rank: 2, s: 1.1, free: true }, free: { rank: 3, s: 1.6, free: true }, won: { rank: 4, s: 3, free: true } };
const MOVES: Record<Ask, Big> = { left: 'side', right: 'side', side: 'side', jump: 'jump', duck: 'duck', shield: 'shield', slash: 'strike', special: 'special' };
const PICS: { part: Record<Part, Pic[]>; arena: Record<Part, Pic[]> } = { part: { 0: ['pup'], 1: ['puff'], 2: ['dragon'] }, arena: { 0: ['lance'], 1: ['lance', 'lance'], 2: ['bow', 'hammer'] } };
const B = { word: bit('word'), title: bit('title'), say: bit('say'), cheer: bit('cheer'), ready: bit('ready') };

const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Bronze hilt and a blade of dark glass, 230 x 44 (a tenth of a unit each). */
const BR = '<linearGradient id="dr-br" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a6"/><stop offset=".45" stop-color="#cf9240"/><stop offset="1" stop-color="#6e421c"/></linearGradient><linearGradient id="dr-gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3668"/><stop offset=".5" stop-color="#0b1030"/><stop offset="1" stop-color="#1b2455"/></linearGradient>';
const solid = (d: string, fill: string, w = 2.4) => `<path d="${d}" fill="${fill}" stroke="#1c1526" stroke-width="${w}"/>`;
const HILT = `<defs>${BR}</defs>` + solid('M43 12H211L228 22L211 32H43Z', '#1c1526', 5) + solid('M43 12H211L228 22L211 32H43Z', 'url(#dr-br)', 0) + solid('M44 14.500H210L223.500 22L210 29.500H44Z', 'url(#dr-gl)', 1.2)
  + solid('M13 16.500H35V27.500H13Z', '#5b3326') + '<path d="M17 16.500L21 27.500M23 16.500L27 27.500M29 16.500L33 27.500" stroke="#a9683f" stroke-width="2"/>'
  + '<circle cx="9" cy="22" r="8" fill="url(#dr-br)" stroke="#1c1526" stroke-width="2.400"/><circle cx="9" cy="22" r="3.600" fill="#8FF4FF" stroke="#1c1526" stroke-width="1.400"/><circle cx="7.800" cy="20.800" r="1.200" fill="#fff"/>'
  + solid('M34 3C41 3 46 6 46 10L44 16Q48 22 44 28L46 34C46 38 41 41 34 41C38 34 37 29 36 22C37 15 38 10 34 3Z', 'url(#dr-br)') + solid('M41 17L46 22L41 27L37 22Z', '#1f9b8c', 1.6);
/** Words with a gold or light face over a dark rim: the CSS draws the face from data-t. */
const letter = (e: HTMLElement, t: string) => { e.textContent = t; e.dataset.t = t; };

export class RoadHud implements RoadHudding {
  private readonly el = h('div', 'k j-hud gz-hud dr-hud');
  private readonly hearts = h('div', 'j-hearts dr-hearts');
  private readonly fill = h('i', 'dr-fill', h('u')); private readonly glow = h('i', 'dr-glow'); private readonly shine = h('i', 'dr-shine'); private readonly full = h('b', 'k-shout');
  private readonly sword = h('div', 'dr-sword', this.glow, art('dr-hilt', '0 0 230 44', HILT), h('span', 'dr-blade', this.fill, this.shine), h('i', 'dr-glint'), this.full);
  private readonly drops = Array.from({ length: 8 }, () => h('i', 'gz-spark')); private readonly due = new Float32Array(8);
  private readonly pic = new Move('jump'); private readonly word = h('b', 'k-shout dr-letter'); private readonly medals = SHOWN.map(picture); private readonly medal = h('div', 'dr-art', ...this.medals); private readonly hint = h('div', 'gz-hint', this.pic.el, this.medal, this.word); private readonly brief = new Brief<Ask>();
  private readonly cheer = h('div', 'k-shout gz-praise dr-letter');
  private readonly said = h('p', 'k-said'); private readonly bubble = h('div', 'gz-say', this.said);
  private readonly count = h('small'); private readonly name = h('b', 'k-shout dr-letter'); private readonly joke = h('span', 'k-shout'); private readonly heads = h('div', 'gz-heads'); private readonly title = h('div', 'gz-title', this.heads, h('div', '', this.count, this.name, this.joke));
  private readonly harm = h('div', 'gz-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;

  private w = 1; private u = 1; private high = 1; private lang = '';
  private most = -1; private left = -1; private shown = -1; private why = '';
  /** On the clock of the game: the flyer is gone, now the lantern he has lost is free. */ private freeAt = Infinity;
  /** struck one after the other in this streak */ private row = 0; private light = 0; private goal = 0; private drawn = -1; private next = 0; private percent = -1; private fresh = true; private isFull = false;
  private move: Big | null = null; private ask: Ask | null = null; private moveFor = 0; private flip = false;
  private titleLeft = 0; private titleFor = 0; private titled: { at: 'part' | 'arena'; n: Part } | null = null;
  private cheerLeft = 0; private cheered: Cheer | null = null; private calm = 0; private readyLeft = 0;
  private sayLeft = 0; private waits = 0; private bx = NaN; private by = NaN; private away: -1 | 1 = 1;
  private readonly resize = () => { this.w = innerWidth; this.high = innerHeight; this.u = Math.min(this.w / 100, this.high / 56.25); this.bx = NaN; };

  constructor(root: HTMLElement, o: { onPause?: () => void } = {}) {
    for (const e of [this.hearts, this.sword]) e.setAttribute('role', 'img');
    for (const e of [this.cheer, this.title, this.bubble, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => o.onPause?.(), icon('pause')); this.pause.hidden = !o.onPause;
    // Never keeps the focus: Space jumps. A press on it is no cut of the sword.
    this.pause.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('click', () => this.pause.blur());
    dress(this.hint); this.el.append(this.harm, this.sword, this.hearts, this.pause, ...this.drops, this.cheer, this.bubble, this.title, this.hint, this.stop);
    this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  set hand(x: 'left' | 'right') { this.pic.hand = x; }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  /** Forgets what was going on. */
  reset() {
    this.quiet(); this.left = this.shown = this.drawn = -1; this.calm = 0; this.fresh = true; this.bx = NaN; this.titled = null; this.freeAt = Infinity; this.due.fill(0);
    for (const d of this.drops) d.getAnimations().forEach((a) => a.cancel()); toggle(this.hearts, 'on', false);
  }
  private quiet() { this.titleLeft = this.cheerLeft = this.readyLeft = this.sayLeft = this.waits = 0; this.cheered = null; }

  onEvent(e: RoadEvent, v: RoadView) {
    switch (e.type) {
      case 'part': if (v.at === 'run') this.enter('part', e.index); break;
      case 'arena': this.enter('arena', e.index); break;
      case 'say': this.said.textContent = rx(e.text); this.sayLeft = Math.max(1.4, e.ms / 1000); this.waits = PATIENCE; this.bx = NaN; this.bubble.dataset.kind = v.at === 'run' ? 'dragon' : v.recruits.find((g) => g.id === v.focus)?.kind ?? 'lance'; break;
      case 'cut': {
        if (e.kind === 'dragon' && e.nth >= e.of) { this.quiet(); this.freeAt = v.time + LAST.free; break; }
        const n = e.kind === 'pup' ? 1 : e.kind === 'puff' ? 3 : 4; for (let i = 0; i < n; i++) this.fly(i, e.nth, e.kind === 'dragon');
        if (e.kind === 'pup') { this.row = e.nth === 1 ? 1 : this.row + 1; if (e.of > 2 && this.row === e.of && v.part < 2) this.cry('chain'); } else if (e.kind === 'dragon') this.cry(e.nth > 1 ? 'dragon2' : 'dragon');
        break;
      }
      case 'ignite': this.cry('fire'); break;
      case 'evade': /* in the chase only the strikes are praised: one thing at a time */ if (e.perfect && (v.part < 2 || v.at !== 'run')) this.cry('perfect'); break;
      case 'ready': this.readyLeft = READY; break;
      case 'special': this.readyLeft = 0; break;
      case 'beaten': this.cry('beaten'); break;
      case 'hurt': this.cheerLeft = 0; this.harm.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); break;
      case 'won': this.quiet(); this.cry('won'); break;
      case 'lost': this.quiet(); break;
      case 'retry': this.reset(); break;
    }
  }
  private enter(at: 'part' | 'arena', n: Part) {
    this.titled = { at, n }; this.titleLeft = at === 'part' && n === 2 ? TITLE.chase : TITLE[at]; this.titleFor = 0; this.cheerLeft = 0;
    this.heads.replaceChildren(...PICS[at][n].map(pic)); toggle(this.title, 'two', PICS[at][n].length > 1); this.title.dataset.at = at; this.letter();
  }
  private letter() { const t = this.titled; if (!t) return; this.count.textContent = rt(`plate.${t.at}`, { n: t.n + 1 }); letter(this.name, rx((t.at === 'part' ? PARTS : ARENAS)[t.n])); this.joke.textContent = rt(`${t.at}.${t.n}`); }
  private cry(k: Cheer) {
    const c = CHEER[k]; if (this.cheered && this.cheerLeft > 0 && c.rank < CHEER[this.cheered].rank || !c.free && this.calm > 0) return;
    this.cheered = k; this.cheerLeft = c.s; this.calm = REST; letter(this.cheer, rt(`big.${k}`)); this.cheer.dataset.kind = k === 'dragon2' ? 'dragon' : k; this.cheer.animate([{ scale: 0.5 }, { scale: 1 }], { duration: 200, easing: EASE });
  }

  update(v: RoadView, spots: RoadShowing['spots'], dt: number) {
    if (this.el.hidden) return;
    const lang = getLang(), hero = v.hero, paused = v.state === 'paused', calm = paused ? 0 : dt, play = v.state === 'play';
    if (lang !== this.lang) { this.lang = lang; this.why = '?'; this.percent = -1; this.full.textContent = rt('ready'); this.pause.setAttribute('aria-label', rt('pause')); this.letter(); if (this.ask) { letter(this.word, rx(WORDS[this.ask!])); this.hint.classList.toggle('long', rx(WORDS[this.ask!]).length > 6); } if (this.cheered) letter(this.cheer, rt(`big.${this.cheered}`)); this.left = -1; }
    if (hero.maxHearts !== this.most) { this.most = hero.maxHearts; this.hearts.replaceChildren(...Array.from({ length: this.most }, heart)); this.left = -1; }
    if (this.left !== hero.hearts) {
      this.left = hero.hearts; for (let i = 0; i < this.most; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= hero.hearts); toggle(c, 'last', hero.hearts === 1 && i === 0); }
      this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: hero.hearts, of: hero.maxHearts }));
    }
    toggle(this.hearts, 'on', v.at === 'fight' || v.at === 'cheer');
    if (v.time >= this.freeAt) { this.freeAt = Infinity; this.spots = spots; for (let i = 0; i < 6; i++) this.fly(i, 3, true); this.cry('free'); }
    this.filling(v, calm);

    // The hint of the rules; with the sword up long enough: now down.
    const ask = this.brief.pass(play ? v.hint : null, until(v)), move: Big | null = !ask ? null : ask !== 'special' ? MOVES[ask] : hero.act === 'special' ? null : hero.act === 'raise' && hero.k >= 1 ? 'down' : 'special';
    this.calm -= calm; this.cheerLeft -= calm; if (this.titleLeft > 0) { this.titleLeft -= calm; this.titleFor += calm; if (move && this.titleFor > TITLE_MIN) this.titleLeft = 0; }
    // The joke waits for the title, and a moment for its speaker to be seen.
    const seen = spots.speaker.shown && spots.speaker.x > 0 && spots.speaker.x < this.w && spots.speaker.y > -this.u * 4 && spots.speaker.y < this.high;
    if (this.sayLeft > 0 && this.titleLeft <= 0) { if (seen) this.sayLeft -= calm; else if ((this.waits -= calm) <= 0) this.sayLeft = 0; }
    // As soon as something has to be answered he has finished talking.
    if (this.sayLeft > 0 && v.at === 'run' && v.things.some((t) => t.kind !== 'dragon' && t.state === 'coming' && t.since > 0.4)) this.sayLeft = 0;
    const why = paused && v.why !== 'user' ? v.why ?? '' : '';
    let want = (move ? B.word : 0) | (this.titleLeft > 0 ? B.title : 0) | (this.sayLeft > 0 && seen && v.state !== 'lost' ? B.say : 0) | (this.cheerLeft > 0 ? B.cheer : 0) | (this.readyLeft > 0 && play ? B.ready : 0); if (why) want = 0;
    let shown = pick(want); 
    // Said once: interrupted while it stands there, it does not come back.
    if (shown & B.ready) this.readyLeft -= calm; else if (this.shown > 0 && this.shown & B.ready) this.readyLeft = 0;
    this.showMove(shown & B.word ? move : null, ask, v, spots, calm);
    if (shown & B.say) { this.follow(spots, calm); if (shown & B.word && this.meets()) { this.sayLeft = 0; shown &= ~B.say; } }
    if (shown !== this.shown) { this.shown = shown; toggle(this.cheer, 'on', !!(shown & B.cheer)); toggle(this.bubble, 'on', !!(shown & B.say)); toggle(this.title, 'on', !!(shown & B.title)); toggle(this.sword, 'word', !!(shown & B.ready)); }
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }

  // ───────────── the sword that fills with light
  private filling(v: RoadView, dt: number) {
    let flying = false; for (let i = 0; i < this.due.length; i++) if (this.due[i]! > 0) { if ((this.due[i]! -= dt) <= 0) { this.goal = v.light; this.sword.animate([{ scale: '1 1.14' }, { scale: '1 1' }], { duration: 260, easing: 'ease-out' }); if (!this.isFull) this.shine.animate([{ transform: 'translateX(-110%)', opacity: 0.8 }, { transform: 'translateX(420%)', opacity: 0.8 }], { duration: 480, easing: 'ease-out' }); this.glow.animate([{ opacity: 1 }, { opacity: 0.25 + 0.4 * v.light }], { duration: 420, easing: 'ease-out' }); } else flying = true; }
    if (!flying || v.light < this.goal) this.goal = v.light;
    if (this.fresh) { this.fresh = false; this.light = this.goal; } else this.light += (this.goal - this.light) * (1 - Math.exp(-dt * 8));
    if (Math.abs(this.goal - this.light) < 0.002) this.light = this.goal;
    if (Math.abs(this.light - this.drawn) > 0.001 || this.light === this.goal && this.drawn !== this.goal) { this.drawn = this.light; this.fill.style.transform = `translate3d(${((this.light - 1) * 100).toFixed(2)}%, 0, 0)`; this.glow.style.opacity = (0.25 * Math.min(1, this.light * 4) + 0.4 * this.light).toFixed(2); }
    const full = this.light >= 0.995; if (full !== this.isFull) { this.isFull = full; toggle(this.sword, 'full', full); if (full) this.sword.animate([{ scale: 1 }, { scale: 1.14, offset: 0.3 }, { scale: 1 }], { duration: 460, easing: 'ease-out' }); }
    const n = Math.round(this.goal * 100); if (n !== this.percent) { this.percent = n; this.sword.setAttribute('aria-label', rt('hud.light', { n })); }
  }
  /** A drop of light, in a bow, to the edge of what is already full. */
  private spots: RoadShowing['spots'] | null = null;
  private fly(i: number, nth: number, flyer: boolean) {
    const s = this.spots; if (!s || s.hero.x < -1e4 || s.hero.x > 1e5) return;
    const { u } = this, d = this.next, wide = ((i * 2 + nth) % 5 - 2) * u * 4.2, from = flyer && s.speaker.shown ? s.speaker : s.hero, a = clamp(from.x + wide, u * 3, this.w - u * 3), b = clamp(from.y - (flyer ? 0 : u * 5) - (i + nth) % 3 * u * 2, u * 14, this.high - u * 8);
    const x = this.w / 2 + u * (BLADE - SWORD / 2 + LONG * clamp(this.goal + 0.02, 0, 0.97)), y = u * MIDDLE, late = i * 0.07, put = (px: number, py: number, k: number) => `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${k})`;
    this.next = (d + 1) % this.drops.length; this.due[d] = FLY + late;
    this.drops[d]!.animate([{ opacity: 0, transform: put(a, b, 0.6) }, { opacity: 1, transform: put(a + wide * 0.4, b - u * 2, 1.7), offset: 0.22, easing: 'ease-in' }, { opacity: 1, transform: put(x, y, 0.8) }], { duration: FLY * 1000, delay: late * 1000, easing: 'ease-out' });
  }

  // ───────────── what to do now
  private showMove(want: Big | null, ask: Ask | null, v: RoadView, spots: RoadShowing['spots'], dt: number) {
    this.spots = spots; const dir = want === 'side' ? (ask === 'left' ? -1 : ask === 'right' ? 1 : 0) : 0;
    if (want !== this.move || want && dir !== this.pic.dir) {
      const was = this.move; this.move = want; this.moveFor = 0;
      if (want) {
        // On the left, unless the hero or the recruit is there and the right has more room; it never changes its side while it is read.
        if (!was) { const room = this.u * WORD, foe = v.at === 'fight' && spots.speaker.shown ? spots.speaker.x : spots.hero.x, left = Math.min(spots.hero.x, foe) - room, right = this.w - room - Math.max(spots.hero.x, foe), flip = left < this.u * 6 && right > left; if (flip !== this.flip) { this.flip = flip; toggle(this.el, 'flip', flip); } }
        this.ask = want === 'down' ? 'slash' : ask; this.pic.dir = dir; this.pic.move = want; const say = rx(rises(v, this.ask!) ? UP : WORDS[this.ask!]); letter(this.word, say);
        // On the road the medallion shows what comes; in an arena the move, as with the guards.
        const k = v.at === 'run' && !v.leap?.waited && v.leap?.phase !== 'gather' ? SHOWN.indexOf(want as Shown) : -1; this.medals.forEach((m, i) => toggle(m, 'on', i === k)); toggle(this.hint, 'road', k >= 0); toggle(this.medal, 'mirror', dir < 0); this.hint.classList.toggle('long', say.length > 6); this.hint.dataset.move = want; this.hint.classList.add('on'); this.hint.getAnimations().forEach((a) => a.cancel());
        this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
      } else { this.ask = null; this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000, easing: 'ease-out' }); }
    }
    if (want) { this.pic.draw(this.moveFor); this.moveFor += dt; }
  }

  // ───────────── the jokes
  private follow(spots: RoadShowing['spots'], dt: number) {
    const { u, w, high } = this, s = spots.speaker;
    if (Number.isNaN(this.bx)) { this.away = s.x > w - u * (this.flip && this.move ? 58 : 34) ? -1 : 1; toggle(this.bubble, 'left', this.away < 0); }
    const x = clamp(s.x + this.away * u * 6.5, u * 26, w - u * 26), y = clamp(s.y - u * 2, u * 16, high - u * 17), k = Number.isNaN(this.bx) ? 1 : 1 - Math.exp(-dt * 7);
    const nx = Number.isNaN(this.bx) ? x : this.bx + (x - this.bx) * k, ny = Number.isNaN(this.by) || k === 1 ? y : this.by + (y - this.by) * k;
    if (!(Math.abs(nx - this.bx) < 0.05 && Math.abs(ny - this.by) < 0.05)) { this.bx = nx; this.by = ny; this.bubble.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`; }
  }
  /** Would the bubble lie on the big word? */
  private meets() { const { u, w, bx } = this, a = this.away > 0 ? bx : bx - u * 23, b = this.away > 0 ? bx + u * 23 : bx; return this.flip ? b > w - u * WORD : a < u * WORD; }
}
/** Seconds until the moment the word of the rules is about; the special waits for the player. */
/** Down in the ring for long enough: now up, the word is another one than before a trunk. */
const rises = (v: RoadView, ask: Ask) => ask === 'jump' && v.leap?.phase === 'gather', UP = { ro: 'SUS!', en: 'UP!' };
function until(v: RoadView): number {
  if (!v.hint || v.hint === 'special' || v.leap && (v.leap.phase === 'near' || v.leap.phase === 'gather')) return Infinity; let left = Infinity;
  if (v.at === 'fight') { for (const g of v.recruits) if (g.id === v.focus) left = g.act === 'warn' || g.act === 'strike' ? g.left : v.chance?.left ?? Infinity; return left; }
  for (const t of v.things) if (t.kind !== 'dragon' && (t.state === 'coming' || t.state === 'near')) left = Math.min(left, t.left); return left;
}
