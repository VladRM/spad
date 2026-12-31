/**
 * What is written over the way on the giant: hearts, the way itself, the energy of the masts, the storm and the sword, short words. Only reads the view and the events.
 *   hud.onEvent(e) for every event, then hud.update(view, dt) once per picture; dt = real seconds.
 * The DOM is touched only when something changes. The middle, where lightning strikes and masts fall, stays free: small words stand beside the hero, big ones above the masts
 * (beside the one that stands in the way in the first and the last part). Never more than two things to read at once.
 */
import { icon } from '../../ui/kit.ts';
import '../../joc/ui/joc.css';
import '../../act/ui/act.css';
import './titan.css';
import { getLang } from '../../comun/i18n.ts';
import { INK, type Hand } from '../../comun/ui/figure.ts';
import { at, ax, type ActKey } from '../../act/ui/text.ts';
import { art, button, h, heart, helper } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { MASTS, PLATE } from '../frame.ts';
import type { MastId, MastView, Part, Text, TitanEvent, TitanView } from '../types.ts';
import { TitanPicto } from './picto.ts';
import { wt, type TitanKey } from './text.ts';

/** Seconds: how long the shield arc stays after the last use; the title of a part. */
const ARC = 1.1, TITLE = 2.2, COMBO = 3, BOW = 100;
/** From this tilt on (radians) the edge that goes down is marked. */
const LEAN = 0.045;
/** How far one unit of the hero's x is on the screen, in vh (from CAM: the camera follows a part of the way). */
const VH = 7.6;
const EASE = 'cubic-bezier(.2, 1.5, .4, 1)';
const BOLT = 'M4 -15-11 4h8l-4 12L11-4H2L7-15Z', GIANT = [[52, 27], [81, 22], [109, 27]] as const;

/** The giant from the side, its head to the right: three plates of its back are the three parts of the way. */
const giant = () => art('t-giant', '0 0 156 74', `<g stroke="${INK}" stroke-width="3.500"><path d="M46 52 34 60 36 71M66 55 58 63 61 72M94 55 102 63 99 72M112 52 124 60 122 71" stroke-width="8"/><path d="M46 52 34 60 36 71M66 55 58 63 61 72M94 55 102 63 99 72M112 52 124 60 122 71" stroke="#6f82d9" stroke-width="3.500"/>
<path d="M44 45C26 50 10 42 9 27 8 14 18 7 28 10" stroke-width="13"/><path d="M44 45C26 50 10 42 9 27 8 14 18 7 28 10" stroke="#5767c4" stroke-width="7"/><path d="m24 3 15 9-13 7Z" fill="#FFC02C"/>
<path d="M120 36h15l9 9-6 12h-14l-8-8Z" fill="#5767c4"/><circle cx="131" cy="45" r="4.500" fill="#FFC02C" stroke-width="2.500"/><path d="M140 57c12 0 14-8 12-15-4 4-8 5-13 5Z" fill="#FFC02C" stroke-width="3"/>
<path class="t-p" d="M38 53 40 38 52 32 66 36 67 56Z"/><path class="t-p" d="M67 56 66 34 81 27 96 34 95 56Z"/><path class="t-p" d="M95 56 96 36 110 32 122 38 124 53Z"/></g>
<g class="t-me"><path d="M-6 3Q-17 7-19 14L-5 11Z" fill="#E2323A" stroke="${INK}" stroke-width="2.500"/><path d="M-4-13q-3-9 4-9t5 9Z" fill="#F27530" stroke="${INK}" stroke-width="2.500"/><rect x="-10" y="-13" width="20" height="17" rx="7.500" fill="#EFE3D0" stroke="${INK}" stroke-width="3"/><rect x="-5.500" y="-8.500" width="13" height="8" rx="4" fill="#232838"/><path d="M-1-6v3M4-6v3" stroke="#8FF4FF" stroke-width="2.500"/></g>`);

/** A mast's energy, where the mast stands: left, middle or right. The top of the great one (D) reaches the edge of the picture, so its energy stands just beside it. */
class Gauge {
  readonly el: HTMLElement;
  private readonly ghost = h('i', 'a-ghost'); private readonly fill = h('i'); private readonly bar = h('div', 'k-trough', h('span', '', this.ghost, this.fill));
  private hp = -1; private on = false; private lang = '';
  constructor(readonly id: MastId) {
    this.el = h('div', 't-mast', art('t-tower', '0 0 44 60', `<g class="t-loads"><circle cx="22" cy="14" r="21" fill="#FFC02C" opacity=".45"/></g><path d="M9 56 19 14h6l10 42M13 42l15-14M31 42 16 28" stroke="${INK}" stroke-width="8"/><path class="t-steel" d="M9 56 19 14h6l10 42M13 42l15-14M31 42 16 28" stroke-width="4"/><g class="t-rings"><ellipse cx="22" cy="19" rx="14" ry="4.500" stroke="${INK}" stroke-width="7"/><ellipse cx="22" cy="19" rx="14" ry="4.500" stroke="#ffe08a" stroke-width="3.500"/><ellipse cx="22" cy="9" rx="11" ry="4" stroke="${INK}" stroke-width="7"/><ellipse cx="22" cy="9" rx="11" ry="4" stroke="#ffe08a" stroke-width="3.500"/></g>`), this.bar, art('t-aim', '0 0 40 22', `<path d="M20 3 36 19H4Z" fill="#8FF4FF" stroke="${INK}" stroke-width="4"/>`));
    this.el.style.setProperty('--x', String(id === 'D' ? -12 : MASTS[id].x * 2)); this.el.setAttribute('role', 'img');
  }
  update(m: MastView, aimed: boolean) {
    const on = m.state !== 'asleep' && m.state !== 'gone', hp = Math.ceil(m.hp * 100) / 100, lang = getLang();
    if (on !== this.on) { this.on = on; toggle(this.el, 'on', on); }
    if (!on) return;
    toggle(this.el, 'dead', m.state === 'dead'); toggle(this.el, 'loads', m.state === 'awake' && m.load > 0); toggle(this.el, 'dizzy', m.state === 'stunned'); toggle(this.el, 'aimed', aimed && m.state !== 'dead');
    if (hp !== this.hp || lang !== this.lang) { this.hp = hp; this.lang = lang; this.fill.style.transform = this.ghost.style.transform = `scaleX(${hp})`; this.el.setAttribute('aria-label', wt('mast.label', { n: Math.round(hp * 100) })); }
  }
  hit(power: number) { this.el.animate([{ scale: 1 }, { scale: 1 + 0.08 * power, rotate: `${power}deg`, offset: 0.25 }, { rotate: `${-power}deg`, offset: 0.5 }, { scale: 1 }], { duration: 300 + power * 60, easing: 'ease-out' }); }
}

/** The storm above, the player's sword below it: the cloud fills, lightning gathers in the blade. */
class Storm {
  readonly el: HTMLElement; private readonly word = h('b', 'k-shout'); private readonly rain: SVGElement; private readonly slots: SVGElement[]; private readonly flash: SVGElement; private readonly sword: SVGElement;
  private sky = -1; private held = -1; private next = -1; private said = ''; private lang = '';
  constructor() {
    const c = 'M34 80C16 80 6 69 6 55 6 42 16 33 28 32 30 17 44 8 60 8 73 8 84 15 89 26 94 22 100 21 106 22 120 24 127 35 125 47 132 51 134 57 134 63 133 74 124 80 112 80Z', slot = (i: number) => `<g transform="translate(70 ${175 - i * 31})"><path class="t-slot" d="${BOLT}"/></g>`;
    const a = art('t-storm-art', '0 0 140 226', `<clipPath id="t-sky"><path d="${c}"/></clipPath><path d="${c}" fill="#1d2760" stroke="${INK}" stroke-width="11"/><g clip-path="url(#t-sky)"><rect class="t-rain" x="0" y="6" width="140" height="78"/></g><path class="t-cloud" d="${c}" stroke="#c9d6ff" stroke-width="4.500"/>
<g class="t-sword"><path d="M70 90 93 112V192H47V112Z" stroke="${INK}" stroke-width="13"/><path class="t-blade" d="M70 90 93 112V192H47V112Z" stroke="#8FF4FF" stroke-width="5"/>${slot(0)}${slot(1)}${slot(2)}<path d="M70 197v22" stroke="${INK}" stroke-width="22"/><path d="M70 197v22" stroke="#6c6f80" stroke-width="12"/><path d="M38 196h64" stroke="${INK}" stroke-width="18"/><path d="M38 196h64" stroke="#F27530" stroke-width="9"/></g>
<g class="t-flash"><path d="M84 40 60 68h17L64 98" stroke="${INK}" stroke-width="15"/><path d="M84 40 60 68h17L64 98" stroke="#8FF4FF" stroke-width="9"/><path d="M84 40 60 68h17L64 98" stroke="#fff" stroke-width="4"/></g>`);
    const q = (s: string) => a.querySelector<SVGElement>(s)!;
    this.rain = q('.t-rain'); this.flash = q('.t-flash'); this.sword = q('.t-sword'); this.slots = [...a.querySelectorAll<SVGElement>('.t-slot')]; this.el = h('div', 't-storm', a, this.word); this.el.setAttribute('role', 'img');
  }
  reset() { this.sky = this.held = this.next = -1; this.said = this.lang = ''; }
  get talks() { return this.said !== '' && this.said !== '-'; }
  /** `full`: enough is written elsewhere. The cloud begs for the sword without a word; only a sword that is ready to strike has one. */
  update(v: TitanView, full: boolean) {
    const { sky, held, next } = v.storm, act = v.hero.act, up = act === 'raise', free = v.state === 'play' && v.lurch === null && v.masts.some((m) => m.state === 'awake' || m.state === 'stunned'), lang = getLang();
    const s = Math.round(Math.min(1, sky) * 60) / 60, n = up && held < 3 ? Math.round(next * 20) / 20 : 0;
    if (s !== this.sky) { this.sky = s; this.rain.style.transform = `translateY(${((1 - s) * 78).toFixed(1)}px)`; toggle(this.el, 'ready', s >= 1); }
    if (held !== this.held || lang !== this.lang) { this.held = held; this.lang = lang; this.next = -1; this.said = '-'; this.slots.forEach((e, i) => { toggle(e, 'lit', i < held); toggle(e, 'comes', false); e.style.opacity = e.style.scale = ''; }); toggle(this.el, 'full', held === 3); this.el.setAttribute('aria-label', wt('storm.label', { n: held })); }
    if (n !== this.next && held < 3) { this.next = n; const e = this.slots[held]!; toggle(e, 'comes', n > 0); e.style.opacity = n ? String(0.35 + n * 0.65) : ''; e.style.scale = n ? String(0.5 + n * 0.5) : ''; }
    toggle(this.el, 'up', up);
    const beg = !free || up || act === 'throw' ? '' : held ? 'hint.throw' : s >= 1 ? 'hint.raise' : '', key = !full && free && act !== 'throw' && (up ? held === 3 : held > 0) ? 'hint.throw' : '';
    toggle(this.el, 'begs', beg === 'hint.raise'); toggle(this.el, 'waits', beg === 'hint.throw');
    if (key !== this.said) { this.said = key; if (key) this.word.textContent = wt(key as TitanKey); toggle(this.word, 'on', !!key); }
  }
  caught(n: number) {
    this.flash.animate([{ opacity: 1 }, { opacity: 0.2, offset: 0.3 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], { duration: 420 });
    this.slots[n - 1]?.animate([{ scale: 0.4 }, { scale: 1.7, offset: 0.4 }, { scale: 1 }], { duration: 420, easing: 'ease-out' }); pop(this.el, 1.1, 320);
  }
  thrown() { this.sword.animate([{ rotate: '0deg' }, { rotate: '34deg', offset: 0.3 }, { rotate: '0deg' }], { duration: 420, easing: 'ease-out' }); }
  spilt() { this.sword.animate([-7, 7, -5, 4, 0].map((d) => ({ rotate: `${d}deg` })), { duration: 420 }); }
}

class Bubble {
  readonly el: HTMLElement;
  private readonly words = h('p', 'k-said'); private left = 0;
  constructor(who: 'helper' | 'enemy') { this.el = h('div', `a-say a-${who}`, who === 'helper' && helper(), this.words); this.el.setAttribute('role', 'status'); }
  say(text: Text, ms: number) { this.words.textContent = ax(text); this.left = ms / 1000; this.el.classList.add('on'); }
  tick(dt: number) { if (this.left > 0 && (this.left -= dt) <= 0) this.hush(); }
  hush() { this.left = 0; this.el.classList.remove('on'); }
  get talks() { return this.left > 0; }
}

interface Shout { word: () => string; kind: 'cyan' | 'gold' | 'light'; rank: number; ms: number }
const own = (k: TitanKey) => () => wt(k), act = (k: ActKey) => () => at(k);
/** Rank 1, 2: small, beside the hero, the newest wins, and only while there is room. From 3 on: big, one after the other. */
const SHOUT = {
  perfect: { word: act('big.perfect'), kind: 'cyan', rank: 1, ms: 800 }, caught: { word: own('big.caught'), kind: 'cyan', rank: 1, ms: 750 }, caught2: { word: own('big.caught2'), kind: 'cyan', rank: 1, ms: 750 }, caught3: { word: own('big.caught3'), kind: 'light', rank: 2, ms: 950 },
  cut: { word: own('big.cut'), kind: 'cyan', rank: 1, ms: 800 }, stolen: { word: own('big.stolen'), kind: 'light', rank: 2, ms: 950 }, reflect: { word: act('big.reflect'), kind: 'cyan', rank: 2, ms: 1000 }, dizzy: { word: act('big.dizzy'), kind: 'gold', rank: 2, ms: 950 },
  triple: { word: own('big.triple'), kind: 'light', rank: 3, ms: 1200 }, mast: { word: own('big.mast'), kind: 'gold', rank: 4, ms: 1500 }, split: { word: own('big.cut'), kind: 'light', rank: 5, ms: 1300 }, lurch: { word: own('big.lurch'), kind: 'gold', rank: 4, ms: 1600 }, won: { word: own('big.won'), kind: 'gold', rank: 6, ms: 2600 },
} satisfies Record<string, Shout>;

export class TitanHud {
  private readonly el = h('div', 'k j-hud a-hud t-hud');
  private readonly hearts = h('div', 'j-hearts');
  private readonly way = giant(); private readonly plates = [...this.way.querySelectorAll('.t-p')]; private readonly me = this.way.querySelector<SVGElement>('.t-me')!;
  private readonly masts = (Object.keys(MASTS) as MastId[]).map((id) => new Gauge(id));
  private readonly storm = new Storm();
  private readonly bow = art('a-shield', '0 0 44 100', `<path d="M38 4Q2 50 38 96" stroke="#0b1030" stroke-width="10" opacity=".7"/><path class="a-bow" d="M38 4Q2 50 38 96" pathLength="${BOW}" stroke="#8FF4FF" stroke-width="5.500" stroke-dasharray="100 200"/>`);
  private readonly bowLine = this.bow.querySelector<SVGElement>('.a-bow')!;
  private readonly times = h('b', 'k-shout'); private readonly comboWord = h('span', 'k-shout'); private readonly combo = h('div', 'a-combo', this.times, this.comboWord);
  private readonly hintPic = new TitanPicto('jump', { size: 340 }); private readonly hintWord = h('b', 'k-shout'); private readonly hint = h('div', 'a-hint', this.hintPic.el, this.hintWord);
  private readonly lean = art('t-lean', '0 0 110 66', [0, 1, 2].map((i) => `<path d="M${10 + i * 32} 8 ${32 + i * 32} 30 ${10 + i * 32} 52" stroke="${INK}" stroke-width="19"/>`).join('') + [0, 1, 2].map((i) => `<path class="t-go" d="M${10 + i * 32} 8 ${32 + i * 32} 30 ${10 + i * 32} 52" stroke="#FFC02C" stroke-width="10"/>`).join(''));
  private readonly helper = new Bubble('helper'); private readonly enemy = new Bubble('enemy');
  private readonly big = h('div', 'k-shout a-big'); private readonly near = h('div', 'k-shout a-big t-near'); private readonly title = h('div', 'k-shout a-phase'); private readonly harm = h('div', 'a-harm');
  private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span'));
  private readonly pause: HTMLButtonElement;

  private made = ''; private left = -1; private arc = 0; private arcAt = -1; private bowAt = NaN; private n = 0; private heroX = 0; private part: Part = 0; private placed = ''; private wayAt = NaN;
  private hinted: TitanView['hint'] = null; private hintFor = 0; private side = ''; private stopped = '';
  private shout: Shout | null = null; private shoutLeft = 0; private nearLeft = 0; private next: Shout | null = null; private coming: Part | null = null; private titleWait = 0; private titleLeft = 0;

  constructor(root: HTMLElement, o: { onPause?: () => void } = {}) {
    this.hearts.setAttribute('role', 'img'); this.way.setAttribute('role', 'img'); this.way.removeAttribute('aria-hidden');
    for (const e of [this.big, this.near, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => o.onPause?.(), icon('pause')); this.pause.hidden = !o.onPause;
    this.el.append(this.harm, this.hearts, ...this.masts.map((m) => m.el), this.way, this.pause, this.storm.el, this.lean, this.bow, this.combo, this.hint, this.helper.el, this.enemy.el, this.title, this.near, this.big, this.stop);
    this.el.hidden = true; root.append(this.el);
  }
  set hand(x: Hand) { this.hintPic.hand = x; }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { this.el.remove(); }
  /** Forgets everything that was going on, for a new start. */
  reset() {
    this.made = ''; this.hinted = null; toggle(this.hint, 'on', false); this.helper.hush(); this.enemy.hush(); this.storm.reset();
    this.shout = this.next = this.coming = null; this.shoutLeft = this.nearLeft = this.titleLeft = this.titleWait = this.arc = 0; toggle(this.title, 'on', false);
    quiet(this.big); quiet(this.near);
  }

  onEvent(e: TitanEvent) {
    switch (e.type) {
      case 'say': this[e.who === 'helper' ? 'enemy' : 'helper'].hush(); this[e.who].say(e.text, e.ms); break; // one speaks, the other listens
      case 'part': this.coming = e.index; this.titleWait = 0.3; break;
      case 'catch': this.storm.caught(e.held); this.say(e.held === 3 ? 'caught3' : e.held === 2 ? 'caught2' : 'caught'); break;
      case 'steal': this.storm.caught(e.held); this.say('stolen'); break;
      case 'throw': this.storm.thrown(); if (e.power === 3 && e.to) this.say('triple'); break;
      case 'spill': this.storm.spilt(); break;
      case 'mastHit': this.masts.find((m) => m.id === e.mast)?.hit(e.power); if (e.loading) this.say('dizzy'); break;
      case 'mastDead': this.say('mast'); break;
      case 'cut': if (e.what === 'mast') this.say('split'); else if (e.combo < COMBO) this.say('cut'); break; // later the number says it
      case 'evade': if (e.perfect) this.say('perfect'); break;
      case 'reflect': this.say('reflect'); break;
      case 'lurch': this.say('lurch'); break;
      case 'won': this.say('won'); break;
      case 'tilt': if (Math.abs(e.to) > LEAN) pop(this.lean, 1.35, 450); break;
      case 'footfall': if (e.power > 0.3) this.way.animate([{ translate: '0 0' }, { translate: '0 5%' }, { translate: '0 0' }], { duration: 260 }); break;
      case 'heal': pop(this.hearts.children[e.hearts - 1], 1.5, 500); break;
      case 'hurt': this.harm.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], { duration: 750, easing: 'ease-out' }); break;
      case 'shieldBreak': this.bow.animate([{ rotate: '0deg' }, { rotate: '-7deg' }, { rotate: '6deg' }, { rotate: '0deg' }], { duration: 380 }); break;
      case 'retry': case 'lost': this.reset(); break;
    }
  }
  /** How much is there to read just now, gauges and the small words apart. At most two: a child has a sword to swing. */
  private get reading() { return (this.hinted ? 1 : 0) + (this.helper.talks || this.enemy.talks ? 1 : 0) + (this.shout || this.titleLeft > 0 ? 1 : 0) + (this.storm.talks ? 1 : 0); }
  private say(k: keyof typeof SHOUT) {
    const s = SHOUT[k];
    if (s.rank < 3) { // beside him, away from the hint
      if (this.reading > 1) return;
      const x = this.heroX * VH, way = this.heroX < -2.5 ? 1 : -1;
      this.near.style.left = `calc(50% + ${x.toFixed(1)}vh + var(--u) * ${way * 15})`; this.nearLeft = s.ms / 1000; this.put(this.near, s);
    } else if (this.shout && s.rank < this.shout.rank) this.next = s;
    else { this.shout = s; this.shoutLeft = s.ms / 1000; this.next = null; this.put(this.big, s); }
  }
  /** Something was added: what matters least goes. */
  private thin() {
    if (this.shout && this.titleLeft > 0) this.untitle();
    let n = this.reading + (this.nearLeft > 0 ? 1 : 0); if (n < 3) return;
    if (this.nearLeft > 0) { this.nearLeft = 0; quiet(this.near); if (--n < 3) return; }
    if (this.titleLeft > 0) { this.untitle(); if (--n < 3) return; }
    if (this.shout?.rank === 3) { this.shout = null; quiet(this.big); return; }
    this.helper.hush(); this.enemy.hush();
  }
  private untitle() { this.titleLeft = 0; toggle(this.title, 'on', false); }
  private put(e: HTMLElement, s: Shout) {
    e.textContent = s.word(); e.dataset.kind = s.kind; e.dataset.rank = String(s.rank);
    for (const a of e.getAnimations()) a.cancel();
    const a = Math.min(0.3, 180 / s.ms);
    e.animate([{ opacity: 0, scale: 0.45, easing: EASE }, { opacity: 1, scale: 1, offset: a, easing: 'linear' }, { opacity: 1, scale: 1.04, offset: 1 - a, easing: 'ease-in' }, { opacity: 0, scale: 1.04, translate: '-50% -45%' }], { duration: s.ms, fill: 'backwards' });
  }

  update(v: TitanView, dt: number) {
    if (this.el.hidden) return;
    const lang = getLang(), hero = v.hero, calm = v.state === 'paused' ? 0 : dt, key = `${lang}${hero.maxHearts}`;
    if (this.made !== key) this.make(hero.maxHearts, key);
    this.heroX = hero.x; this.part = v.part;
    if (this.left !== hero.hearts) {
      this.left = hero.hearts;
      for (let i = 0; i < this.hearts.children.length; i++) { const c = this.hearts.children[i]!.classList; c.toggle('gone', i >= hero.hearts); c.toggle('last', hero.hearts === 1 && i === 0); }
      this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: hero.hearts, of: hero.maxHearts }));
    }
    this.theWay(v, lang);
    for (const g of this.masts) for (const m of v.masts) if (m.id === g.id) g.update(m, v.storm.held > 0 && v.storm.aim === m.id);
    this.showHint(v.state === 'play' ? v.hint : null, v, calm);
    this.edge(v); this.shield(v, calm);
    if (this.n !== v.combo) {
      const on = v.combo >= COMBO;
      if (on) { this.times.textContent = `×${v.combo}`; if (v.combo > this.n) pop(this.times, 1.2 + Math.min(0.5, v.combo * 0.03), 260); }
      toggle(this.combo, 'on', on); toggle(this.combo, 'hot', v.combo >= 10); this.n = v.combo;
    }
    this.helper.tick(calm); this.enemy.tick(calm);
    if (this.shout && (this.shoutLeft -= calm) <= 0) { this.shout = null; if (this.next) { const s = this.next; this.next = null; this.shout = s; this.shoutLeft = s.ms / 1000; this.put(this.big, s); } }
    this.nearLeft = Math.max(0, this.nearLeft - calm);
    this.partTitle(calm, v.lurch !== null);
    this.storm.update(v, this.hinted !== null || this.reading - (this.storm.talks ? 1 : 0) > 1);
    this.thin();
    const why = v.state === 'paused' ? v.why ?? 'user' : '';
    if (this.stopped !== why + lang) {
      this.stopped = why + lang; toggle(this.stop, 'on', !!why);
      if (why) { this.stop.children[0]!.textContent = why === 'user' ? at('user') : tt(`stop.${why}`); this.stop.children[1]!.textContent = why === 'user' ? '' : tt(`stop.${why}Sub`); }
    }
    toggle(this.el, 't-calm', v.state === 'intro' || v.state === 'won' || v.lurch !== null);
    // The mast stands in the way of the words: a little to the right in the first part, right in the middle in the last.
    toggle(this.el, 't-aside', v.lurch === null && v.part !== 1);
  }

  private make(max: number, key: string) {
    this.made = key; this.left = this.arcAt = -1; this.n = 0; this.stopped = this.placed = ''; this.hinted = null; this.wayAt = this.bowAt = NaN;
    this.hearts.replaceChildren(...Array.from({ length: max }, heart)); this.comboWord.textContent = at('combo'); toggle(this.combo, 'on', false); this.pause.setAttribute('aria-label', at('user'));
  }
  /** Which plate he is on; in flight he crosses to it in a bow. */
  private theWay(v: TitanView, lang: string) {
    const key = `${lang}${v.part}${v.state === 'won'}`, k = v.lurch === null ? 1 : Math.round(v.lurch * 60) / 60;
    if (key !== this.placed) { this.placed = key; this.wayAt = NaN; this.plates.forEach((e, i) => { toggle(e, 'done', i < v.part || v.state === 'won'); toggle(e, 'now', i === v.part && v.state !== 'won'); }); this.way.setAttribute('aria-label', wt('way.label', { n: v.part + 1, name: wt(`part.${v.part}`) })); }
    if (k === this.wayAt) return;
    this.wayAt = k; const b = GIANT[v.part], a = GIANT[Math.max(0, v.part - 1) as Part];
    this.me.style.transform = `translate(${(a[0] + (b[0] - a[0]) * k).toFixed(1)}px, ${(a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * 12).toFixed(1)}px)`;
  }
  private showHint(want: TitanView['hint'], v: TitanView, dt: number) {
    if (want !== this.hinted) {
      this.hinted = want; toggle(this.hint, 'on', !!want);
      if (want) {
        // It stays where it appeared: beside him, never on him.
        this.side = want === 'left' || want === 'right' ? want : v.hero.x > 1.5 ? 'left' : 'right';
        this.hintFor = START[want]; this.hintPic.act = want; const aim = v.storm.aim, x = aim ? MASTS[aim].x : 0; this.hintPic.dir = x < 0 ? -1 : x > 0 ? 1 : 0;
        this.hintWord.textContent = want === 'raise' || want === 'throw' || want === 'cut' ? wt(`hint.${want}`) : at(`hint.${want}`); this.hint.dataset.move = want; this.hint.dataset.side = this.side;
        this.hint.animate([{ scale: 0.6 }, { scale: 1 }], { duration: 220, easing: EASE });
      }
    } else this.hintFor += dt;
    if (this.hinted) this.hintPic.draw(this.hintFor);
  }
  /** Golden arrows at the edge which goes down, a moment before it does. */
  private edge(v: TitanView) {
    const to = Math.abs(v.coming) >= Math.abs(v.tilt) ? v.coming : v.tilt, on = v.state === 'play' && v.lurch === null && Math.abs(to) > LEAN, way = to > 0 ? 'R' : 'L';
    toggle(this.lean, 'on', on); if (!on) return;
    if (this.lean.dataset.side !== way) this.lean.dataset.side = way;
    toggle(this.lean, 'steep', Math.abs(to) > PLATE.tilt * 0.6 || v.hero.x * Math.sign(to) > PLATE.edge * 0.65);
  }
  private shield(v: TitanView, dt: number) {
    const s = v.hero.shield, x = Math.round(v.hero.x * VH * 2) / 2;
    this.arc = s.on || s.broken ? ARC : Math.max(0, this.arc - dt);
    toggle(this.bow, 'on', this.arc > 0); if (this.arc <= 0) return;
    toggle(this.bow, 'broken', s.broken); toggle(this.bow, 'low', s.energy < 0.3);
    if (x !== this.bowAt) { this.bowAt = x; this.bow.style.transform = `translateX(${x}vh)`; }
    const e = Math.round(s.energy * 80) / 80;
    if (e !== this.arcAt) { this.arcAt = e; const l = e * BOW; this.bowLine.style.visibility = l < 0.5 ? 'hidden' : ''; this.bowLine.setAttribute('stroke-dasharray', `${l} 400`); this.bowLine.setAttribute('stroke-dashoffset', String((l - BOW) / 2)); }
  }
  /** After landing and after the big word, never together with it; it waits for a free moment. */
  private partTitle(dt: number, flying: boolean) {
    if (this.titleLeft > 0 && (this.titleLeft -= dt) <= 0) this.untitle();
    if (this.coming === null || this.shout || flying || (this.titleWait -= dt) > 0 || this.reading > 1) return;
    this.title.replaceChildren(h('small', '', `${this.coming + 1} / 3`), h('span', '', wt(`part.${this.coming}`))); this.coming = null; this.titleLeft = TITLE; toggle(this.title, 'on', true);
  }
}
/** The film of a hint begins where it matters: there is little time. */
const START: Record<NonNullable<TitanView['hint']>, number> = { left: 0.35, right: 0.35, side: 0.35, jump: 0.15, duck: 0.2, shield: 0.15, raise: 0.05, throw: 0.3, cut: 0.2 };
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
const quiet = (e: Element) => { for (const a of e.getAnimations()) a.cancel(); };
function pop(e: Element | undefined, size: number, ms: number) { e?.animate([{ scale: 1 }, { scale: size, offset: 0.3, easing: 'ease-out' }, { scale: 1 }], { duration: ms, easing: 'ease-out' }); }
