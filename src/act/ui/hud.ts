/**
 * What is written over the action: hearts, the energy of the boss, the epic meter, the shield, short words. Only reads the view and the events.
 *   hud.onEvent(e) for every event, then hud.update(view, dt) once per picture; dt = real seconds.
 * The DOM is touched only when something changes. The middle of the picture stays free: only the big words cross it, for a moment.
 */
import { icon } from '../../ui/kit.ts';
import '../../joc/ui/joc.css';
import './act.css';
import { getLang } from '../../comun/i18n.ts';
import { art, button, h, heart, helper } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { LINES } from '../sim/lines.ts';
import { ATTACK, HINT as SAID } from '../sim/tuning.ts';
import type { ActEvent, ActView, Part, Text } from '../types.ts';
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import { INK, type Move } from '../../comun/ui/figure.ts';
import { Picto } from './picto.ts';
import { Stand } from './stand.ts';
import { at, ax, type ActKey } from './text.ts';

/** Seconds: how long the shield arc stays after the last use; a hint is shown at least this long; quiet before the title of a new phase. */
const ARC = 1.1, HINT = 0.55 * GUIDE.lasts;
const COMBO = 3;
/** The title of a phase stays this long, and at least so long when an attack begins under it. */
const TITLE = 2, READ = 1;
/** Length of the two circles drawn with dashes. */
const RING = 2 * Math.PI * 45, BOW = 100;

const battery = (s: 'L' | 'R') => art(`a-part a-bat a-${s}`, '0 0 64 64', `<path d="M20 2H44L62 20V44L44 62H20L2 44V20Z" fill="#121a45" stroke="#c9d6ff" stroke-opacity=".6" stroke-width="3"/><path class="a-ringed" d="M21 4H43L60 21V43L43 60H21L4 43V21Z" stroke="#8FF4FF" stroke-width="5"/>
<g class="a-whole" transform="translate(32 32) scale(1.18) translate(-32 -31)"><path d="M27 10h10v6H27Z" fill="#c9ccd8" stroke="${INK}" stroke-width="3"/><rect x="19" y="15" width="26" height="37" rx="5" fill="#39407a" stroke="${INK}" stroke-width="3.500"/><g class="a-level"><rect x="21.500" y="17.500" width="21" height="32" rx="3" fill="#FFC02C"/></g><path d="M34 20 25 35h6l-2 12 10-16h-6l3-11Z" fill="#fff6d8" stroke="#8a5a00" stroke-width="2"/></g>
<g class="a-broken" transform="translate(32 32) scale(1.12) translate(-32 -33)"><path d="M19 34 25 29 30 36 36 28 45 33V47a5 5 0 0 1-5 5H24a5 5 0 0 1-5-5Z" fill="#97a0c0" stroke="${INK}" stroke-width="3.500"/><path d="M20 26 25 21 31 27 37 19 45 23V17a4 4 0 0 0-4-4H24a4 4 0 0 0-4 4Z" transform="rotate(16 32 20) translate(4 -4)" fill="#97a0c0" stroke="${INK}" stroke-width="3.500"/><path d="m12 26 5 3M50 40l5 2M14 42l4-2" stroke="#8FF4FF" stroke-width="3.500"/></g>`);
const core = () => art('a-part a-core', '0 0 64 64', `<path d="M32 2 58 17V47L32 62 6 47V17Z" fill="#121a45" stroke="#c9d6ff" stroke-opacity=".6" stroke-width="3"/><path class="a-ringed" d="M32 5 55.500 18.500V45.500L32 59 8.500 45.500V18.500Z" stroke="#8FF4FF" stroke-width="5"/>
<g class="a-whole"><g class="a-level"><path d="M32 14 47 23V41L32 50 17 41V23Z" fill="#FFC02C" stroke="#fff0b8" stroke-width="3"/></g><circle cx="32" cy="32" r="7" fill="#fff"/></g>
<g class="a-broken"><path d="M32 14 47 23V41L32 50 17 41V23Z" fill="#97a0c0" stroke="${INK}" stroke-width="3.500"/><path d="m24 18 8 11-6 6 8 13" stroke="${INK}" stroke-width="4"/></g>
<path class="a-lock" d="M24 31v-5a8 8 0 0 1 16 0v5M21 31h22v14H21Z" fill="#aab2d8" stroke="${INK}" stroke-width="4"/>`);

/** Five cells; the one that goes out cracks. */
const CELLS = 5, crack = () => art('a-crack', '0 0 40 56', `<path d="m24 0-11 17 9 7-12 14 10 5-5 13" stroke="${INK}" stroke-width="8"/><path d="m24 0-11 17 9 7-12 14 10 5-5 13" stroke="#8FF4FF" stroke-width="3.500"/>`);
/** Large, for a moment after a blow: what is left of the part that was hit. The white rest is what the blow has just taken. */
class Gauge {
  readonly el: HTMLElement;
  private readonly cells = Array.from({ length: CELLS }, () => { const ghost = h('i', 'a-ghost'), fill = h('i'); return { el: h('span', '', ghost, fill, crack()), ghost, fill }; });
  private part: Part | null = null; private left = 0;
  constructor() { this.el = h('div', 'k-trough a-gauge', ...this.cells.map((c) => c.el)); this.el.setAttribute('aria-hidden', 'true'); }
  /** `from`, `to`: 0..1 of the part before and after; `hard`: a blow into an opening. */
  show(part: Part, from: number, to: number, hard: boolean) {
    const fresh = this.part !== part || !this.left; this.left = to > 0 ? 2.4 : 1.5; this.el.classList.add('on'); this.el.classList.toggle('a-core5', part === 'core');
    if (fresh) { this.part = part; this.put(from, true); void this.el.offsetWidth; }
    this.put(to, false);
    for (let i = 0; i < CELLS; i++) if (from * CELLS > i + 0.01 && to * CELLS <= i + 0.01) this.cells[i]!.el.animate([{ scale: 1 }, { scale: 1.45, rotate: '-7deg', offset: 0.25 }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
    if (hard) this.el.animate([{ translate: '0 0' }, { translate: '-3% 5%' }, { translate: '2% -4%' }, { translate: '0 0' }], { duration: 240 });
  }
  private put(k: number, now: boolean) {
    this.cells.forEach((c, i) => {
      const x = `scaleX(${Math.min(1, Math.max(0, k * CELLS - i)).toFixed(3)})`; c.ghost.style.transition = now ? 'none' : ''; c.fill.style.transform = c.ghost.style.transform = x;
      c.el.classList.toggle('out', k * CELLS <= i + 0.01);
    });
  }
  tick(dt: number) { if (this.left > 0 && (this.left -= dt) <= 0) this.hide(); }
  hide() { this.left = 0; this.part = null; this.el.classList.remove('on'); }
}

interface Shout { key: ActKey; kind: string; rank: number; ms: number }
const SHOUT = {
  perfect: { key: 'big.perfect', kind: 'cyan', rank: 1, ms: 800 }, dizzy: { key: 'big.dizzy', kind: 'gold', rank: 1, ms: 950 }, reflect: { key: 'big.reflect', kind: 'cyan', rank: 2, ms: 1000 }, epic: { key: 'big.epic', kind: 'light', rank: 3, ms: 1100 },
  battery: { key: 'big.battery', kind: 'gold', rank: 4, ms: 1500 }, core: { key: 'big.core', kind: 'gold', rank: 4, ms: 1500 }, stand: { key: 'big.stand', kind: 'storm', rank: 4, ms: 1700 }, final: { key: 'big.final', kind: 'light', rank: 5, ms: 1800 }, won: { key: 'big.won', kind: 'gold', rank: 6, ms: 2600 },
} satisfies Record<string, Shout>;
/** 'slash' is our own: the sword is up long enough, now it must come down. */
type Hint = NonNullable<ActView['hint']> | 'slash';
const EASE = 'cubic-bezier(.2, 1.5, .4, 1)';

class Bubble {
  readonly el: HTMLElement;
  private readonly words = h('p', 'k-said'); private left = 0;
  constructor(who: 'helper' | 'enemy') { this.el = h('div', `a-say a-${who}`, who === 'helper' && helper(), this.words); this.el.setAttribute('role', 'status'); }
  say(text: Text, ms: number) { this.words.textContent = ax(text); this.left = ms / 1000; this.el.classList.add('on'); }
  get on() { return this.left > 0; }
  tick(dt: number) { if (this.left > 0 && (this.left -= dt) <= 0) this.hush(); }
  hush() { this.left = 0; this.el.classList.remove('on'); }
}

export class ActHud {
  private readonly el = h('div', 'k j-hud a-hud');
  private readonly hearts = h('div', 'j-hearts');
  private readonly name = h('b', 'k-shout');
  private readonly cells = [0, 1, 2].map(() => ({ ghost: h('i', 'a-ghost'), fill: h('i') }));
  private readonly parts: Record<Part, HTMLElement> = { batteryL: battery('L'), batteryR: battery('R'), core: core() };
  private readonly bar = h('div', 'k-trough a-bar', ...this.cells.map((c) => h('span', '', c.ghost, c.fill)));
  private readonly boss = h('div', 'a-boss', this.name, h('div', 'a-row', this.parts.batteryL, this.bar, this.parts.batteryR), this.parts.core);
  private readonly epicPic = new Picto('epic', { size: 280 }); private readonly liquid = h('i', 'a-liquid'); private readonly epicWord = h('b', 'k-shout');
  private readonly ring = art('a-ring', '0 0 100 100', `<circle cx="50" cy="50" r="45" stroke="#0b1030" stroke-width="10"/><circle class="a-charge" cx="50" cy="50" r="45" stroke="#58dcf5" stroke-width="7" stroke-dasharray="0 400"/><circle class="a-raised" cx="50" cy="50" r="45" stroke="#fff" stroke-width="9" stroke-dasharray="0 400"/>`);
  private readonly charge = this.ring.querySelector<SVGElement>('.a-charge')!; private readonly raised = this.ring.querySelector<SVGElement>('.a-raised')!;
  private readonly epic = h('div', 'a-epic', art('a-rays', '-50 -50 100 100', Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36})" d="M-5 -30 0 -${i % 2 ? 44 : 50} 5 -30Z" fill="#8FF4FF"/>`).join('')), h('div', 'a-orb', this.liquid, this.epicPic.el), this.ring, this.epicWord);
  private readonly bow = art('a-shield', '0 0 44 100', `<path d="M38 4Q2 50 38 96" stroke="#0b1030" stroke-width="10" opacity=".7"/><path class="a-bow" d="M38 4Q2 50 38 96" pathLength="${BOW}" stroke="#8FF4FF" stroke-width="5.500" stroke-dasharray="100 200"/>`);
  private readonly bowLine = this.bow.querySelector<SVGElement>('.a-bow')!;
  private readonly times = h('b', 'k-shout'); private readonly comboWord = h('span', 'k-shout'); private readonly combo = h('div', 'a-combo', this.times, this.comboWord);
  private readonly hintPic = new Picto('jump', { size: 340 }); private readonly hintWord = h('b', 'k-shout'); private readonly hint = h('div', 'a-hint', this.hintPic.el, this.hintWord);
  private readonly gauge = new Gauge();
  private readonly helper = new Bubble('helper'); private readonly enemy = new Bubble('enemy');
  private readonly big = h('div', 'k-shout a-big'); private readonly part = h('div', 'k-shout a-phase'); private readonly harm = h('div', 'a-harm');
  private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span'));
  private readonly pause: HTMLButtonElement;

  private made = ''; private left = -1; private hp = -1; private readonly energy = { batteryL: -1, batteryR: -1, core: -1 }; private exposed: string | null = ''; private locked = false;
  private charged = -1; private rose = -1; private ready = false; private arc = 0; private arcAt = -1; private n = 0; private hinted: Hint | null = null; private hintFor = 0;
  /** Lets the word go before its moment. `asked`: what the rules want said and since when; `over`: the word that has gone, and what was left then. */
  private readonly brief = new Brief<Hint>(); private asked: Hint | null = null; private askedAt = 0; private left0 = 0; private over: Hint | null = null; private overAt = 0;
  private stopped = ''; private t = 0; private epicDrawn = -1; private armed = false;
  private shout: Shout | null = null; private shoutLeft = 0; private next: Shout | null = null;
  private readonly stand = new Stand();
  /** As of the last picture: he cannot defend himself; the sword is up or coming down. Blows into openings in a row; the most energy each part has had. */
  private open = false; private high = false; private run = 0; private readonly full = { batteryL: 1, batteryR: 1, core: 1 }; private hard = false; private asks = false;
  private title: 0 | 1 | 2 | null = null; private titleWait = 0; private titleLeft = 0;

  constructor(root: HTMLElement, o: { onPause?: () => void } = {}) {
    for (const e of [this.hearts, this.bar, this.epic]) e.setAttribute('role', 'img');
    this.big.setAttribute('role', 'status'); this.stop.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => o.onPause?.(), icon('pause')); this.pause.hidden = !o.onPause;
    this.el.append(this.harm, this.hearts, this.boss, this.pause, this.epic, this.bow, this.gauge.el, this.combo, this.hint, this.helper.el, this.enemy.el, this.part, this.big, this.stop);
    dress(this.hint); this.el.hidden = true; root.append(this.el);
  }
  set hand(x: 'left' | 'right') { this.hintPic.hand = this.epicPic.hand = x; this.epicDrawn = -1; }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { this.el.remove(); }
  /** Forgets everything that was going on, for a new fight. */
  reset() {
    this.made = ''; this.hinted = this.asked = this.over = null; this.brief.clear(); this.hint.classList.remove('on'); this.gauge.hide(); this.run = 0; this.open = this.high = this.asks = this.hard = false; this.helper.hush(); this.enemy.hush();
    this.shout = this.next = this.title = null; this.shoutLeft = this.titleLeft = this.titleWait = this.arc = 0; this.big.getAnimations().forEach((a) => a.cancel()); this.part.classList.remove('on');
  }

  onEvent(e: ActEvent) {
    switch (e.type) {
      // What is being done, or stands beside the hero already, is not said once more. (The voice says it all the same.)
      case 'say': if (e.text === LINES.final.text) { this.helper.hush(); break; } this.asks = e.text === LINES.epicReady.text; if (!this.asks || !this.high) this[e.who].say(e.text, e.ms); break;
      case 'raise': this.high = true; if (this.asks) this.helper.hush(); break;
      case 'phase': this.title = e.index; this.titleWait = 0.35; break;
      case 'evade': if (e.perfect) this.say('perfect'); break;
      case 'reflect': this.say('reflect'); break;
      case 'stun': if (e.why === 'wall') this.say('dizzy'); break; // the other two have their own words
      case 'epic': this.high = true; this.helper.hush(); this.say('epic'); break;
      case 'epicReady': pop(this.epic, 1.35, 600); break;
      case 'break': this.say(e.part === 'core' ? 'core' : 'battery'); pop(this.parts[e.part], 1.7, 700); break;
      case 'final': this.say('final'); break;
      case 'won': this.say('won'); break;
      case 'heal': pop(this.hearts.children[e.hearts - 1], 1.5, 500); break;
      case 'hurt': this.harm.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], { duration: 750, easing: 'ease-out' }); break;
      case 'hit': if (e.n && e.part !== 'armour' && this.open) this.run++; this.hard = this.open && e.part !== 'armour' || !e.n; if (e.power > 0.45 && e.part !== 'armour') this.bar.animate([{ translate: '0 0' }, { translate: '0 14%' }, { translate: '0 0' }], { duration: 180 }); break;
      case 'shieldBreak': this.bow.animate([{ rotate: '0deg' }, { rotate: '-7deg' }, { rotate: '6deg' }, { rotate: '0deg' }], { duration: 380 }); break;
      case 'retry': case 'lost': this.reset(); break;
    }
  }
  private say(k: keyof typeof SHOUT) {
    const s = SHOUT[k];
    if (this.shout && s.rank < this.shout.rank) { if (s.rank > 1) this.next = s; return; } // small praise does not wait
    this.call(s);
  }
  private call(s: Shout) {
    this.shout = s; this.shoutLeft = s.ms / 1000; this.next = null;
    const e = this.big; e.textContent = at(s.key); e.dataset.kind = s.kind; e.dataset.rank = String(s.rank);
    e.getAnimations().forEach((a) => a.cancel());
    const a = Math.min(0.3, 180 / s.ms);
    e.animate([{ opacity: 0, scale: 0.45, easing: EASE }, { opacity: 1, scale: 1, offset: a, easing: 'linear' }, { opacity: 1, scale: 1.04, offset: 1 - a, easing: 'ease-in' }, { opacity: 0, scale: 1.04, translate: '-50% -45%' }], { duration: s.ms, fill: 'backwards' });
    if (s.kind === 'storm') e.animate([-3, -5.5, -0.5, -5, -1.5, -4, -3].map((d) => ({ rotate: `${d}deg` })), { duration: 520, delay: 140 });
  }

  update(v: ActView, dt: number) {
    if (this.el.hidden) return;
    const lang = getLang(), boss = v.boss, hero = v.hero;
    if (this.made !== `${lang}${hero.maxHearts}`) this.make(v, `${lang}${hero.maxHearts}`);
    const calm = v.state === 'paused' ? 0 : dt;
    this.t += calm;
    if (this.left !== hero.hearts) {
      this.left = hero.hearts;
      for (let i = 0; i < this.hearts.children.length; i++) { const c = this.hearts.children[i]!.classList; c.toggle('gone', i >= hero.hearts); c.toggle('last', hero.hearts === 1 && i === 0); }
      this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: hero.hearts, of: hero.maxHearts }));
    }
    this.enemyBar(v);
    if (this.stand.update(v)) this.say('stand');
    toggle(this.boss, 'storm', this.stand.on);
    this.epicMeter(v);
    // The arc of the shield: while it is used and a moment longer.
    const s = hero.shield;
    this.arc = s.on || s.broken ? ARC : Math.max(0, this.arc - calm);
    toggle(this.bow, 'on', this.arc > 0); toggle(this.bow, 'broken', s.broken); toggle(this.bow, 'low', s.energy < 0.3);
    const e = this.arc > 0 ? Math.round(s.energy * 80) / 80 : this.arcAt;
    if (e !== this.arcAt) { this.arcAt = e; const l = e * BOW; dash(this.bowLine, l); this.bowLine.setAttribute('stroke-dashoffset', String((l - BOW) / 2)); }
    // Combo
    // Only blows into an opening count here: those on a scorpion that fights back hardly scratch him.
    if (!v.combo || v.state === 'won' || boss.act === 'defeated') this.run = 0;
    this.open = boss.act === 'stuck' || boss.act === 'open' || boss.act === 'stunned'; this.high = hero.epic.raised > 0 || hero.act === 'epic';
    const n = this.run;
    if (this.n !== n) {
      const on = n >= COMBO;
      if (on) { this.times.textContent = `×${n}`; if (n > this.n) pop(this.times, 1.2 + Math.min(0.5, n * 0.03), 260); }
      toggle(this.combo, 'on', on); toggle(this.combo, 'hot', n >= 10); this.n = n;
    }
    // The sword wants to go up: one thing says so at a time. The helper, then the picture beside the hero until he has done it once, then the badge.
    const w = v.state !== 'fight' ? null : v.hint, epic = w === 'epic' || w === 'finish', known = v.stats.epics > 0, told = this.asks && this.helper.on;
    const want = hero.act === 'epic' && epic ? null : armed(v) && (!w || epic) ? (known && w !== 'finish' ? null : 'slash') : w === 'epic' && (known || told) ? null : w;
    this.showHint(this.timed(want, v), calm);
    toggle(this.epic, 'quiet', hero.act === 'epic' || told || boss.act === 'final' || this.hinted !== null); // no second word in the corner while one beside the hero says what to do
    this.helper.tick(calm); this.enemy.tick(calm); this.gauge.tick(calm);
    if (this.shout && (this.shoutLeft -= calm) <= 0) { this.shout = null; if (this.next) this.call(this.next); }
    this.phaseTitle(calm, !!boss.attack);
    const why = v.state === 'paused' ? v.why ?? 'user' : '';
    if (this.stopped !== why + lang) {
      this.stopped = why + lang; toggle(this.stop, 'on', !!why);
      if (why) { this.stop.children[0]!.textContent = why === 'user' ? at('user') : tt(`stop.${why}`); this.stop.children[1]!.textContent = why === 'user' ? '' : tt(`stop.${why}Sub`); }
    }
    toggle(this.el, 'a-calm', v.state === 'intro' || boss.act === 'final' || v.state === 'won');
    toggle(this.el, 'a-over', v.state === 'intro' || boss.act === 'defeated' || v.state === 'won');
  }

  private make(v: ActView, key: string) {
    this.made = key; this.left = this.hp = this.charged = this.rose = this.arcAt = this.epicDrawn = -1; this.exposed = ''; this.energy.batteryL = this.energy.batteryR = this.energy.core = -1; this.n = 0; this.stopped = ''; this.hinted = null;
    this.hearts.replaceChildren(...Array.from({ length: v.hero.maxHearts }, heart));
    this.name.textContent = at('boss'); this.comboWord.textContent = at('combo'); this.epicWord.textContent = at('epic.ready'); this.armed = false;
    this.combo.classList.remove('on'); this.locked = false; toggle(this.parts.core, 'locked', false); this.pause.setAttribute('aria-label', at('user'));
  }
  private enemyBar(v: ActView) {
    const hp = Math.round(v.boss.hp * 300) / 300;
    if (hp !== this.hp) {
      this.hp = hp;
      for (let i = 0; i < 3; i++) { const k = `scaleX(${Math.min(1, Math.max(0, hp * 3 - i)).toFixed(3)})`, c = this.cells[i]!; c.fill.style.transform = k; c.ghost.style.transform = k; }
      this.bar.setAttribute('aria-label', at('boss.label', { n: Math.round(hp * 100) }));
    }
    for (const p of PARTS) {
      const k = Math.round(v.boss.parts[p] * 100) / 100;
      if (k === this.energy[p]) continue;
      const had = this.energy[p]; if (had < 0) this.full[p] = Math.max(k, 0.01); else if (k > this.full[p]) this.full[p] = k;
      if (had > k && v.state === 'fight') this.gauge.show(p, had / this.full[p], k / this.full[p], this.hard);
      this.energy[p] = k; const e = this.parts[p];
      toggle(e, 'gone', k <= 0); e.style.setProperty('--k', String(k));
    }
    const locked = v.boss.parts.batteryL > 0 || v.boss.parts.batteryR > 0;
    if (locked !== this.locked) { this.locked = locked; toggle(this.parts.core, 'locked', locked); }
    if (v.boss.exposed !== this.exposed) { this.exposed = v.boss.exposed; for (const p of PARTS) toggle(this.parts[p], 'open', this.exposed === p); }
  }
  private epicMeter(v: ActView) {
    const { charge, ready, raised } = v.hero.epic, c = Math.round(charge * 100) / 100, r = Math.round(raised * 40) / 40;
    if (c !== this.charged) {
      this.charged = c; dash(this.charge, c * RING); this.liquid.style.transform = `translateY(${((1 - c) * 100).toFixed(0)}%)`;
      this.epic.setAttribute('aria-label', ready ? at('epic.ready') : at('epic.label', { n: Math.round(c * 100) }));
    }
    if (r !== this.rose) { this.rose = r; dash(this.raised, r * RING); }
    if (armed(v) !== this.armed) { this.armed = armed(v); this.epicWord.textContent = at(this.armed ? 'hint.slash' : 'epic.ready'); if (this.armed) pop(this.epic, 1.25, 350); }
    if (ready !== this.ready) { this.ready = ready; toggle(this.epic, 'ready', ready); this.epicDrawn = -1; }
    // The little film runs only when the sword is ready, 30 pictures a second.
    const no = ready ? Math.floor(this.t * 30) : 0;
    if (no !== this.epicDrawn) { this.epicDrawn = no; this.epicPic.draw(this.t, !ready); }
  }
  /** The word, or null once it has been seen long enough. It does not come back for the same blow, but always for the next one: then there is more time left again. */
  private timed(want: Hint | null, v: ActView): Hint | null {
    if (want !== this.asked) { this.asked = want; this.askedAt = v.time; }
    if (want === null) return this.brief.pass(null, 0);
    const left = this.left0 = this.until(want, v);
    if (want === this.over) { if (left <= this.overAt + 0.2) { this.overAt = Math.min(this.overAt, left); return null; } this.over = null; }
    const now = this.brief.pass(want, left); if (now === null) { this.over = want; this.overAt = left; } return now;
  }
  /** Seconds until the moment a word is about; Infinity: it waits for the player. */
  private until(want: Hint, v: ActView): number {
    if (want === 'finish' || want === 'slash') return Infinity;
    const a = v.boss.attack, B = v.boss, H = v.hero, been = v.time - this.askedAt;
    if (want === 'epic') return B.k > 0 && B.since > 0 && this.open ? B.since / B.k - B.since - 0.9 : SAID.epicShow - been;
    if (!a) return SAID.way[1] - been;
    // The shield stays up for the whole salvo: one word for all of its balls.
    if (a.id === 'bolt' && a.of > 1) { const more = (a.of - a.nth) * (ATTACK.again.bolt! + ATTACK.hit.bolt); return a.stage === 'warn' ? a.left + more : a.stage === 'hit' ? a.left - ATTACK.hit.bolt + more : Math.max(0, more - ATTACK.hit.bolt); }
    if (want !== 'jump') return a.stage === 'warn' ? a.left : 0;
    // A jump is about the ring or the barrel, not about the blow that sends it: the word may come only when that has nearly landed.
    let s = Infinity; const ring = a.id === 'wave';
    if (a.stage === 'warn') s = a.left + (ring ? (H.r - ATTACK.ringStart) / ATTACK.ringSpeed : (H.r - ATTACK.barrelStart) / ATTACK.barrelSpeed);
    for (const h of v.hazards) { if (h.kind !== 'ring' && h.kind !== 'barrel') continue; const d = Math.hypot(H.x - h.x, H.z - h.z), t = h.kind === 'ring' ? (d - h.r) / ATTACK.ringSpeed : ((H.x - h.x) * Math.sin(h.dir) + (H.z - h.z) * Math.cos(h.dir)) / ATTACK.barrelSpeed; if (t > 0) s = Math.min(s, t); }
    return s === Infinity ? this.left0 : s;
  }
  private showHint(want: Hint | null, dt: number) {
    this.hintFor += dt;
    if (want !== this.hinted && (want || this.hintFor >= HINT || this.hinted === 'slash')) {
      this.hinted = want; toggle(this.hint, 'on', !!want);
      if (want) {
        this.hintFor = 0; this.hintPic.move = want satisfies Move; this.hintWord.textContent = at(`hint.${want}`); this.hint.dataset.move = want;
        this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
      } else this.hint.animate(GO, { duration: GUIDE.word.out * 1000, easing: 'ease-in' });
    }
    if (this.hinted) this.hintPic.draw(this.hintFor + START[this.hinted]);
  }
  /** After the big word, never together with it. It makes room as soon as he attacks: his tail is the warning. */
  private phaseTitle(dt: number, danger: boolean) {
    if (this.titleLeft > 0 && ((this.titleLeft -= dt) <= 0 || danger && this.titleLeft <= TITLE - READ)) { this.titleLeft = 0; toggle(this.part, 'on', false); }
    if (this.title === null || this.shout || (this.titleWait -= dt) > 0) return;
    this.part.replaceChildren(h('small', '', `${this.title + 1} / 3`), at(`phase.${this.title}`)); this.title = null; this.titleLeft = TITLE; toggle(this.part, 'on', true);
  }
}
const PARTS: Part[] = ['batteryL', 'batteryR', 'core'];
/** The film of a hint begins where the danger is already near: there is little time. */
const START: Record<Hint, number> = { left: 0.35, right: 0.35, side: 0.35, jump: 0.15, duck: 0.2, shield: 0.15, epic: 0, finish: 0, slash: 0 };
const armed = (v: ActView) => v.state === 'fight' && v.hero.epic.raised >= 1;
const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
/** Shows the first `l` of a line. Nothing at all is hidden, or the round end would leave a dot. */
const dash = (e: SVGElement, l: number) => { e.style.visibility = l < 0.5 ? 'hidden' : ''; e.setAttribute('stroke-dasharray', `${l} 400`); };
function pop(e: Element | undefined, size: number, ms: number) { e?.animate([{ scale: 1 }, { scale: size, offset: 0.3, easing: 'ease-out' }, { scale: 1 }], { duration: ms, easing: 'ease-out' }); }
