/**
 * Everything written over the road. Only reads the view, the events and two places on the screen (hero, who speaks).
 *   Top = the sword that fills with freed light; hearts only in an arena. Left = the one word that says what to do. Right = praise. Below = titles. The middle belongs to the road.
 * One big text at a time (pick in text.ts). The DOM is touched only when something changes; everything moves with transform, scale, translate and opacity; nothing is measured while playing.
 */
import '../../joc/ui/joc.css';
import '../../garzi/ui/garzi-ui.css';
import './drum-ui.css';
import { getLang } from '../../proba/i18n.ts';
import { button, h, heart } from '../../joc/ui/dom.ts';
import { tt } from '../../joc/ui/text.ts';
import { Move, type Big } from '../../garzi/ui/picto.ts';
import { art, icon } from '../../ui/kit.ts';
import type { RoadHudding, RoadShowing } from '../look.ts';
import { LAST } from '../tuning.ts';
import type { Ask, Part, RoadEvent, RoadView } from '../types.ts';
import { pic, type Pic } from './picto.ts';
import { ARENAS, bit, CATCH, KINDLE, PARTS, pick, rt, rx, WORDS } from './text.ts';

/** Seconds: a drop of light on its way; titles, and at least so long; from one small praise to the next; how long the joke waits for its speaker to be seen. */
const FLY = 0.5, TITLE = { part: 2.1, /** the thief is there at once and has something to say */ chase: 1, arena: 1.5 }, TITLE_MIN = 0.7, REST = 6, PATIENCE = 2, READY = 2;
/** The sword, in units (1% of the picture): its width, where the blade begins and how long it is, its middle from the top. */
const SWORD = 38, BLADE = 7.6, LONG = 29.6, MIDDLE = 4.4;
/** Room that the big word takes at its edge; half height of the largest bubble. */
const WORD = 25.5, EASE = 'cubic-bezier(.2, 1.5, .4, 1)';
type Cheer = 'perfect' | 'chain' | 'thief' | 'thief2' | 'free' | 'beaten' | 'won';
/** `free` ones are said every time, the others only after a REST. */
const CHEER: Record<Cheer, { rank: number; s: number; free?: boolean }> = { perfect: { rank: 1, s: 0.8 }, chain: { rank: 1, s: 0.9 }, thief: { rank: 2, s: 0.9, free: true }, thief2: { rank: 2, s: 0.9, free: true }, beaten: { rank: 2, s: 1.1, free: true }, free: { rank: 3, s: 1.6, free: true }, won: { rank: 4, s: 3, free: true } };
const MOVES: Record<Ask, Big> = { left: 'side', right: 'side', side: 'side', jump: 'jump', duck: 'duck', shield: 'shield', slash: 'strike', special: 'special' };
const PICS: { part: Record<Part, Pic[]>; arena: Record<Part, Pic[]> } = { part: { 0: ['lantern'], 1: ['web'], 2: ['thief'] }, arena: { 0: ['lance'], 1: ['lance', 'lance'], 2: ['bow', 'hammer'] } };
const B = { word: bit('word'), title: bit('title'), say: bit('say'), cheer: bit('cheer'), ready: bit('ready') };

const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const HILT = '<path d="M18 37H60" stroke="#2b2433" stroke-width="33"/><path d="M18 37H60" stroke="#8d95bd" stroke-width="22"/><path d="M20 31H58" stroke="#c6cdec" stroke-width="4"/><path d="M29 27V47M39 27V47M49 27V47" stroke="#3a3f63" stroke-width="4"/><circle cx="14" cy="37" r="12" fill="#EFE3D0" stroke="#2b2433" stroke-width="5"/><circle cx="14" cy="37" r="4.500" fill="#8FF4FF"/><path d="M66 11V63" stroke="#2b2433" stroke-width="25"/><path d="M66 11V63" stroke="#F27530" stroke-width="15"/><path d="M62 12V40" stroke="#ffb98a" stroke-width="4"/>'
  + '<path d="M78 21H342L372 37 342 53H78Z" fill="#0b1030" stroke="#2b2433" stroke-width="13"/><path d="M78 21H342L372 37 342 53H78Z" stroke="#e6ecff" stroke-width="5"/>';

export class RoadHud implements RoadHudding {
  private readonly el = h('div', 'k j-hud gz-hud dr-hud');
  private readonly hearts = h('div', 'j-hearts dr-hearts');
  private readonly fill = h('i', 'dr-fill', h('u')); private readonly glow = h('i', 'dr-glow'); private readonly full = h('b', 'k-shout');
  private readonly sword = h('div', 'dr-sword', this.glow, art('dr-hilt', '0 0 380 74', HILT), h('span', 'dr-blade', this.fill, h('i', 'dr-shine')), this.full);
  private readonly drops = Array.from({ length: 8 }, () => h('i', 'gz-spark')); private readonly due = new Float32Array(8);
  private readonly pic = new Move('jump'); private readonly word = h('b', 'k-shout'); private readonly hint = h('div', 'gz-hint', this.pic.el, this.word);
  private readonly cheer = h('div', 'k-shout gz-praise');
  private readonly said = h('p', 'k-said'); private readonly bubble = h('div', 'gz-say', this.said);
  private readonly count = h('small'); private readonly name = h('b', 'k-shout'); private readonly joke = h('span', 'k-shout'); private readonly heads = h('div', 'gz-heads'); private readonly title = h('div', 'gz-title', this.heads, h('div', '', this.count, this.name, this.joke));
  private readonly harm = h('div', 'gz-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;

  private w = 1; private u = 1; private high = 1; private lang = '';
  private most = -1; private left = -1; private shown = -1; private why = '';
  /** On the clock of the game: the thief is gone, now the lantern he has lost is free. */ private freeAt = Infinity;
  private light = 0; private goal = 0; private drawn = -1; private next = 0; private percent = -1; private fresh = true; private isFull = false;
  private move: Big | null = null; private ask: Ask | null = null; private moveFor = 0; private flip = false;
  private titleLeft = 0; private titleFor = 0; private titled: { at: 'part' | 'arena'; n: Part } | null = null; private place = false;
  private cheerLeft = 0; private cheered: Cheer | null = null; private calm = 0; private readyLeft = 0;
  private sayLeft = 0; private waits = 0; private bx = NaN; private by = NaN; private away: -1 | 1 = 1;
  private readonly resize = () => { this.w = innerWidth; this.high = innerHeight; this.u = Math.min(this.w / 100, this.high / 56.25); this.bx = NaN; };

  constructor(root: HTMLElement, o: { onPause?: () => void } = {}) {
    for (const e of [this.hearts, this.sword]) e.setAttribute('role', 'img');
    for (const e of [this.cheer, this.title, this.bubble, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => o.onPause?.(), icon('pause')); this.pause.hidden = !o.onPause;
    // Never keeps the focus: Space jumps. A press on it is no cut of the sword.
    this.pause.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); }); this.pause.addEventListener('click', () => this.pause.blur());
    this.el.append(this.harm, this.sword, this.hearts, this.pause, ...this.drops, this.cheer, this.bubble, this.title, this.hint, this.stop);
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
      case 'say': this.said.textContent = rx(e.text); this.sayLeft = Math.max(1.4, e.ms / 1000); this.waits = PATIENCE; this.bx = NaN; this.bubble.dataset.kind = v.at === 'run' ? 'thief' : v.recruits.find((g) => g.id === v.focus)?.kind ?? 'lance'; break;
      case 'cut': {
        if (e.kind === 'thief' && e.nth >= e.of) { this.quiet(); this.freeAt = v.time + LAST.free; break; }
        const n = e.kind === 'lantern' ? 1 : e.kind === 'web' ? 3 : 4; for (let i = 0; i < n; i++) this.fly(i, e.nth, e.kind === 'thief');
        if (e.kind === 'lantern') { if (e.of > 2 && e.nth === e.of && v.part < 2) this.cry('chain'); } else if (e.kind === 'thief') this.cry(e.nth > 1 ? 'thief2' : 'thief');
        break;
      }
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
    this.titled = { at, n }; this.titleLeft = at === 'part' && n === 2 ? TITLE.chase : TITLE[at]; this.titleFor = 0; this.place = true; this.cheerLeft = 0;
    this.heads.replaceChildren(...PICS[at][n].map(pic)); toggle(this.title, 'two', PICS[at][n].length > 1); this.title.dataset.at = at; this.letter();
  }
  private letter() { const t = this.titled; if (!t) return; this.count.textContent = rt(`plate.${t.at}`, { n: t.n + 1 }); this.name.textContent = rx((t.at === 'part' ? PARTS : ARENAS)[t.n]); this.joke.textContent = rt(`${t.at}.${t.n}`); }
  private cry(k: Cheer) {
    const c = CHEER[k]; if (this.cheered && this.cheerLeft > 0 && c.rank < CHEER[this.cheered].rank || !c.free && this.calm > 0) return;
    this.cheered = k; this.cheerLeft = c.s; this.calm = REST; this.cheer.textContent = rt(`big.${k}`); this.cheer.dataset.kind = k === 'thief2' ? 'thief' : k; this.cheer.animate([{ scale: 0.5 }, { scale: 1 }], { duration: 200, easing: EASE });
  }

  update(v: RoadView, spots: RoadShowing['spots'], dt: number) {
    if (this.el.hidden) return;
    const lang = getLang(), hero = v.hero, paused = v.state === 'paused', calm = paused ? 0 : dt, play = v.state === 'play';
    if (lang !== this.lang) { this.lang = lang; this.why = '?'; this.percent = -1; this.full.textContent = rt('ready'); this.pause.setAttribute('aria-label', rt('pause')); this.letter(); if (this.ask) { this.word.textContent = rx(this.said_(v)); this.hint.classList.toggle('long', this.word.textContent.length > 6); } if (this.cheered) this.cheer.textContent = rt(`big.${this.cheered}`); this.left = -1; }
    if (hero.maxHearts !== this.most) { this.most = hero.maxHearts; this.hearts.replaceChildren(...Array.from({ length: this.most }, heart)); this.left = -1; }
    if (this.left !== hero.hearts) {
      this.left = hero.hearts; for (let i = 0; i < this.most; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= hero.hearts); toggle(c, 'last', hero.hearts === 1 && i === 0); }
      this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: hero.hearts, of: hero.maxHearts }));
    }
    toggle(this.hearts, 'on', v.at === 'fight' || v.at === 'cheer');
    if (v.time >= this.freeAt) { this.freeAt = Infinity; this.spots = spots; for (let i = 0; i < 6; i++) this.fly(i, 3, true); this.cry('free'); }
    this.filling(v, calm);

    // The hint of the rules; with the sword up long enough: now down.
    const ask = play ? v.hint : null, move: Big | null = !ask ? null : ask !== 'special' ? MOVES[ask] : hero.act === 'special' ? null : hero.act === 'raise' && hero.k >= 1 ? 'down' : 'special';
    this.calm -= calm; this.cheerLeft -= calm; if (this.titleLeft > 0) { this.titleLeft -= calm; this.titleFor += calm; if (move && this.titleFor > TITLE_MIN) this.titleLeft = 0; }
    // The joke waits for the title, and a moment for its speaker to be seen.
    const seen = spots.speaker.shown && spots.speaker.x > 0 && spots.speaker.x < this.w && spots.speaker.y > -this.u * 4 && spots.speaker.y < this.high;
    if (this.sayLeft > 0 && this.titleLeft <= 0) { if (seen) this.sayLeft -= calm; else if ((this.waits -= calm) <= 0) this.sayLeft = 0; }
    // As soon as something has to be answered he has finished talking.
    if (this.sayLeft > 0 && v.at === 'run' && v.things.some((t) => t.kind !== 'thief' && t.state === 'coming' && t.since > 0.4)) this.sayLeft = 0;
    const why = paused && v.why !== 'user' ? v.why ?? '' : '';
    let want = (move ? B.word : 0) | (this.titleLeft > 0 ? B.title : 0) | (this.sayLeft > 0 && seen && v.state !== 'lost' ? B.say : 0) | (this.cheerLeft > 0 ? B.cheer : 0) | (this.readyLeft > 0 && play ? B.ready : 0); if (why) want = 0;
    let shown = pick(want); 
    // Said once: interrupted while it stands there, it does not come back.
    if (shown & B.ready) this.readyLeft -= calm; else if (this.shown > 0 && this.shown & B.ready) this.readyLeft = 0;
    this.showMove(shown & B.word ? move : null, ask, v, spots, calm);
    if (shown & B.say) { this.follow(spots, calm); if (shown & B.word && this.meets()) { this.sayLeft = 0; shown &= ~B.say; } }
    if (this.place && shown & B.title) { this.place = false; toggle(this.title, 'right', spots.hero.x < this.w / 2 - this.u * 8); }
    if (shown !== this.shown) { this.shown = shown; toggle(this.cheer, 'on', !!(shown & B.cheer)); toggle(this.bubble, 'on', !!(shown & B.say)); toggle(this.title, 'on', !!(shown & B.title)); toggle(this.sword, 'word', !!(shown & B.ready)); }
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }

  // ───────────── the sword that fills with light
  private filling(v: RoadView, dt: number) {
    let flying = false; for (let i = 0; i < this.due.length; i++) if (this.due[i]! > 0) { if ((this.due[i]! -= dt) <= 0) { this.goal = v.light; this.sword.animate([{ scale: '1 1.16' }, { scale: '1 1' }], { duration: 260, easing: 'ease-out' }); this.glow.animate([{ opacity: 1 }, { opacity: 0.25 + 0.4 * v.light }], { duration: 420, easing: 'ease-out' }); } else flying = true; }
    if (!flying || v.light < this.goal) this.goal = v.light;
    if (this.fresh) { this.fresh = false; this.light = this.goal; } else this.light += (this.goal - this.light) * (1 - Math.exp(-dt * 8));
    if (Math.abs(this.goal - this.light) < 0.002) this.light = this.goal;
    if (Math.abs(this.light - this.drawn) > 0.001 || this.light === this.goal && this.drawn !== this.goal) { this.drawn = this.light; this.fill.style.transform = `translate3d(${((this.light - 1) * 100).toFixed(2)}%, 0, 0)`; this.glow.style.opacity = (0.25 * Math.min(1, this.light * 4) + 0.4 * this.light).toFixed(2); }
    const full = this.light >= 0.995; if (full !== this.isFull) { this.isFull = full; toggle(this.sword, 'full', full); if (full) this.sword.animate([{ scale: 1 }, { scale: 1.14, offset: 0.3 }, { scale: 1 }], { duration: 460, easing: 'ease-out' }); }
    const n = Math.round(this.goal * 100); if (n !== this.percent) { this.percent = n; this.sword.setAttribute('aria-label', rt('hud.light', { n })); }
  }
  /** A drop of light, in a bow, to the edge of what is already full. */
  private spots: RoadShowing['spots'] | null = null;
  private fly(i: number, nth: number, thief: boolean) {
    const s = this.spots; if (!s || s.hero.x < -1e4 || s.hero.x > 1e5) return;
    const { u } = this, d = this.next, wide = ((i * 2 + nth) % 5 - 2) * u * 4.2, from = thief && s.speaker.shown ? s.speaker : s.hero, a = clamp(from.x + wide, u * 3, this.w - u * 3), b = clamp(from.y - (thief ? 0 : u * 5) - (i + nth) % 3 * u * 2, u * 14, this.high - u * 8);
    const x = this.w / 2 + u * (BLADE - SWORD / 2 + LONG * clamp(this.goal + 0.02, 0, 0.97)), y = u * MIDDLE, late = i * 0.07, put = (px: number, py: number, k: number) => `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${k})`;
    this.next = (d + 1) % this.drops.length; this.due[d] = FLY + late;
    this.drops[d]!.animate([{ opacity: 0, transform: put(a, b, 0.6) }, { opacity: 1, transform: put(a + wide * 0.4, b - u * 2, 1.7), offset: 0.22, easing: 'ease-in' }, { opacity: 1, transform: put(x, y, 0.8) }], { duration: FLY * 1000, delay: late * 1000, easing: 'ease-out' });
  }

  // ───────────── what to do now
  /** A lantern is not cut: the sword lights it. */
  private said_(v: RoadView) { const next = v.at === 'run' && this.ask === 'slash' ? v.things.filter((t) => t.kind === 'thief' ? t.state === 'near' : t.state === 'near' || t.state === 'coming').sort((a, b) => a.left - b.left)[0] : null; return next?.kind === 'lantern' ? KINDLE : next?.kind === 'thief' ? CATCH : WORDS[this.ask!]; }
  private showMove(want: Big | null, ask: Ask | null, v: RoadView, spots: RoadShowing['spots'], dt: number) {
    this.spots = spots; const dir = want === 'side' ? (ask === 'left' ? -1 : ask === 'right' ? 1 : 0) : 0;
    if (want !== this.move || want && dir !== this.pic.dir) {
      const was = this.move; this.move = want; this.moveFor = 0;
      if (want) {
        // On the left, unless the hero or the recruit is there and the right has more room; it never changes its side while it is read.
        if (!was) { const run = v.at === 'run', room = this.u * (WORD + (run ? 10 : 0)), foe = v.at === 'fight' && spots.speaker.shown ? spots.speaker.x : spots.hero.x, left = Math.min(spots.hero.x, foe) - room, right = this.w - room - Math.max(spots.hero.x, foe), flip = left < this.u * 6 && right > left; this.hint.classList.toggle('near', run); if (flip !== this.flip) { this.flip = flip; toggle(this.el, 'flip', flip); } }
        this.ask = want === 'down' ? 'slash' : ask; this.pic.dir = dir; this.pic.move = want; const say = rx(this.said_(v)); this.word.textContent = say; this.hint.classList.toggle('long', say.length > 6); this.hint.dataset.move = want; this.hint.classList.add('on'); this.hint.getAnimations().forEach((a) => a.cancel());
        this.hint.animate([{ scale: 1.5, opacity: 0.4 }, { scale: 0.94, opacity: 1, offset: 0.55 }, { scale: 1 }], { duration: 170, easing: 'ease-out' });
      } else { this.ask = null; this.hint.classList.remove('on'); this.hint.animate([{ opacity: 1, visibility: 'visible', scale: 1 }, { opacity: 0, visibility: 'visible', scale: 1.2 }], { duration: 100, easing: 'ease-out' }); }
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
