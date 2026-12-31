/**
 * Everything written over the duels. Only reads the view, the events and two places on the screen (hero, guard who attacks).
 *   Left = what to do now. Right = praise. Top = gauges. Near the hero = the lights of his special. The middle belongs to the fighters.
 * The DOM is touched only when something changes; what follows the fighters moves with transform; nothing is measured while playing.
 */
import { Brief, COME, dress, GO, GUIDE } from '../../comun/fx/guides.ts';
import '../../joc/ui/joc.css';
import './garzi-ui.css';
import { getLang } from '../../comun/i18n.ts';
import type { Hand } from '../../comun/ui/figure.ts';
import { button, h, heart } from '../../comun/ui/dom.ts';
import { tt } from '../../comun/ui/text.ts';
import { art, icon } from '../../ui/kit.ts';
import type { GuardsHudding, GuardsShowing } from '../look.ts';
import { LINES } from '../tuning.ts';
import { ANSWERS, type Answer, type GuardsEvent, type GuardsView, type GuardView } from '../types.ts';
import { face, Move, type Big, type Mood } from './picto.ts';
import { bit, gt, gx, named, pick, tier, type GuardsKey, type Word } from './text.ts';

/** Seconds: a light on its way; the name of a round, and at least so long; a chain in large. */
const FLY = 0.42, TITLE = 2.6, TITLE_MIN = 0.9, CHAIN = 1.1;
/** Units (1% of the picture) from the shoulder to the lights; the size of the place of each light. */
const BESIDE = 11.5, SLOTS: readonly (readonly [number, number])[] = [[-1.4, 5], [0.6, 0], [-1.4, -5]];
const EASE = 'cubic-bezier(.2, 1.5, .4, 1)';
const B = { danger: bit('danger'), strike: bit('strike'), praise: bit('praise'), title: bit('title'), say: bit('say'), special: bit('special'), chain: bit('chain') } satisfies Record<Word, number>;
type Praise = 'perfect' | 'friend' | 'beaten' | 'won';
const PRAISE: Record<Praise, { rank: number; s: number }> = { perfect: { rank: 1, s: 0.8 }, friend: { rank: 2, s: 1.3 }, beaten: { rank: 3, s: 1.4 }, won: { rank: 4, s: 2.6 } };

const toggle = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
const pop = (e: Element, size: number, ms: number) => e.animate([{ scale: 1 }, { scale: size, offset: 0.3, easing: 'ease-out' }, { scale: 1 }], { duration: ms, easing: 'ease-out' });
const crack = '<path d="M46 0 38 13 50 20 36 32 48 40" stroke="#070b22" stroke-width="7"/><path d="M46 0 38 13 50 20 36 32 48 40" stroke="#c9d6ff" stroke-width="2"/>';

/** One guard: his face, his name, three plates of armour; each empties, then breaks off. */
class Foe {
  readonly el: HTMLElement;
  private readonly name = h('b', 'k-shout'); private readonly face: HTMLElement;
  private readonly plates = [0, 1, 2].map(() => { const ghost = h('i', 'gz-ghost'), fill = h('i'), shard = h('i', 'gz-shard'); return { el: h('span', '', h('u', '', ghost, fill), art('gz-crack', '0 0 86 40', crack), shard), ghost, fill, shard }; });
  private readonly row = h('div', 'gz-plates', ...this.plates.map((p) => p.el));
  private hp = -1; private left = -1; private mood: Mood | '' = ''; private lit = false; private hurt = 9999;
  constructor(readonly id: number, private readonly kind: GuardView['kind']) {
    this.face = face(kind); this.el = h('div', 'gz-foe', this.face, h('div', '', this.name, this.row)); this.el.dataset.kind = kind; this.el.setAttribute('role', 'img');
  }
  say() { this.name.textContent = named(this.kind); this.label(); }
  private label() { this.el.setAttribute('aria-label', gt('hud.energy', { who: named(this.kind), n: Math.max(0, this.left) })); }
  update(g: GuardView, lit: boolean) {
    const hp = Math.round(g.hp * 240) / 240;
    if (hp !== this.hp) { this.hp = hp; for (let i = 0; i < 3; i++) { const p = this.plates[i]!, k = `scaleX(${Math.min(1, Math.max(0, hp * 3 - i)).toFixed(3)})`; p.fill.style.transform = k; p.ghost.style.transform = k; } }
    if (g.plates !== this.left) {
      const had = this.left; this.left = g.plates; this.label();
      for (let i = 0; i < 3; i++) {
        const p = this.plates[i]!; toggle(p.el, 'gone', i >= g.plates);
        if (i < had && i >= g.plates) {
          p.shard.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translate(40%, -90%) rotate(50deg) scale(1.25)', offset: 0.3, easing: 'ease-in' }, { opacity: 0, transform: 'translate(120%, 420%) rotate(260deg) scale(.9)' }], { duration: 900, easing: 'ease-out' });
          p.el.animate([{ scale: 1 }, { scale: '1.25 1.5', offset: 0.2 }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
        }
      }
    }
    if (g.hurt.since < this.hurt && g.hurt.since < 200) { const far = 4 + 8 * g.hurt.power; this.face.animate([{ rotate: '0deg', translate: '0 0' }, { rotate: `${far}deg`, translate: `${far}% ${-far * 0.6}%`, offset: 0.2 }, { rotate: `${-far * 0.5}deg`, offset: 0.55 }, { rotate: '0deg', translate: '0 0' }], { duration: 340 }); }
    this.hurt = g.hurt.since;
    const mood: Mood = g.act === 'beaten' || g.act === 'open' ? 'out' : g.act === 'hurt' || g.act === 'stunned' ? 'ouch' : 'mad';
    if (mood !== this.mood) { this.mood = mood; this.face.dataset.mood = mood; }
    if (lit !== this.lit) { this.lit = lit; toggle(this.el, 'on', lit); }
    toggle(this.el, 'out', g.act === 'beaten'); toggle(this.el, 'warn', g.act === 'warn');
  }
}

export class GuardsHud implements GuardsHudding {
  private readonly el = h('div', 'k j-hud gz-hud');
  private readonly hearts = h('div', 'j-hearts'); private readonly foes = h('div', 'gz-foes'); private all: Foe[] = [];
  private readonly pic = new Move('jump'); private readonly hintWord = h('b', 'k-shout'); private readonly hint = h('div', 'gz-hint', this.pic.el, this.hintWord); private readonly brief = new Brief<NonNullable<GuardsView['hint']>>();
  private readonly praise = h('div', 'k-shout gz-praise');
  private readonly times = h('b', 'k-shout'); private readonly cheer = h('span', 'k-shout'); private readonly chain = h('div', 'gz-chain', art('gz-star', '-50 -50 100 100', Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30})" d="M-7 -26 0 -${i % 2 ? 40 : 49} 7 -26Z" fill="currentColor"/>`).join('')), this.times, this.cheer);
  private readonly lights = SLOTS.map(([x, y]) => { const e = h('i'); e.style.setProperty('--x', String(x)); e.style.setProperty('--y', String(y)); return e; });
  private readonly special = h('b', 'k-shout'); private readonly blade = h('div', 'gz-blade', art('gz-rays', '-50 -50 100 100', Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36})" d="M-5 -24 0 -${i % 2 ? 42 : 50} 5 -24Z" fill="#8FF4FF"/>`).join('')),
    art('gz-sword', '0 0 40 96', '<path d="M20 3 29 14V66H11V14Z" fill="#8FF4FF" stroke="#2b2433" stroke-width="5"/><path d="M20 9V62" stroke="#fff" stroke-width="6"/><path d="M4 68H36" stroke="#2b2433" stroke-width="13"/><path d="M4 68H36" stroke="#F27530" stroke-width="7"/><path d="M20 74V89" stroke="#2b2433" stroke-width="13"/><path d="M20 74V89" stroke="#9aa3c8" stroke-width="7"/>'), this.special);
  private readonly charge = h('div', 'gz-charge', ...this.lights, this.blade);
  private readonly sparks = [0, 1, 2].map(() => h('i', 'gz-spark'));
  private readonly said = h('p', 'k-said'); private readonly bubble = h('div', 'gz-say', this.said);
  private readonly count = h('small'); private readonly name = h('b', 'k-shout'); private readonly joke = h('span', 'k-shout'); private readonly heads = h('div', 'gz-heads'); private readonly title = h('div', 'gz-title', this.heads, h('div', '', this.count, this.name, this.joke));
  private readonly harm = h('div', 'gz-harm'); private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span')); private readonly pause: HTMLButtonElement;

  private w = 1; private high = 1; private u = 1;
  private lang = ''; private round = -1; private ids = -1; private n = 0; private most = -1; private left = -1;
  private shown = -1; private move: Big | null = null; private moveFor = 0; private done: Answer | null = null; private doneLeft = 0; private flip = false;
  private praiseLeft = 0; private praised: Praise | null = null; private links = 0; private chainLeft = 0; private rank = -1;
  private lit = 0; private readonly flying = [0, 0, 0]; private x = NaN; private y = NaN; private side = 1; private ready = false;
  private sayLeft = 0; private speaker = -1; private bx = NaN; private by = NaN; private away: -1 | 1 = 1; private readonly seats = new Map<number, { x: number; y: number }>(); private fallen = -1;
  private titleLeft = 0; private titled: 0 | 1 | 2 | 3 = 0; private place = false; private why = '';
  private readonly resize = () => { this.w = innerWidth; this.high = innerHeight; this.u = Math.min(this.w / 100, this.high / 56.25); this.x = this.bx = NaN; };

  constructor(root: HTMLElement, o: { onPause?: () => void } = {}) {
    for (const e of [this.hearts, this.charge]) e.setAttribute('role', 'img');
    for (const e of [this.praise, this.title, this.bubble, this.stop]) e.setAttribute('role', 'status');
    this.pause = button('j-pausebtn', () => o.onPause?.(), icon('pause')); this.pause.hidden = !o.onPause;
    dress(this.hint); this.el.append(this.harm, this.hearts, this.foes, this.pause, this.charge, ...this.sparks, this.chain, this.praise, this.bubble, this.title, this.hint, this.stop);
    this.el.hidden = true; root.append(this.el); this.resize(); addEventListener('resize', this.resize);
  }
  set hand(x: Hand) { this.pic.hand = x; }
  show(on: boolean) { this.el.hidden = !on; if (on) this.reset(); }
  dispose() { removeEventListener('resize', this.resize); this.el.remove(); }
  /** Forgets what was going on, for a new fight. */
  reset() {
    this.quiet(); this.ids = this.round = this.left = this.shown = this.rank = -1; this.links = 0; this.lit = 0; this.ready = false; this.x = this.bx = NaN; this.seats.clear(); this.titleLeft = 0; this.fallen = -1;
    this.flying.fill(0); for (const e of this.lights) e.classList.remove('on'); for (const s of this.sparks) s.getAnimations().forEach((a) => a.cancel()); this.charge.classList.remove('ready'); this.chain.classList.remove('has');
  }
  /** Every word off. */
  private quiet() { this.praiseLeft = this.sayLeft = this.chainLeft = this.doneLeft = 0; this.done = this.praised = null; }

  onEvent(e: GuardsEvent, v: GuardsView) {
    switch (e.type) {
      case 'round': this.quiet(); this.titled = e.index; this.titleLeft = TITLE; this.place = true; break;
      case 'say': {
        // The event does not name him: usually it is the one in front; the beaten one says goodbye, and the clumsy one says sorry.
        const t = e.text, bye = t === LINES.beaten || t === LINES.last; let who = v.focus;
        if (bye && this.fallen >= 0) who = this.fallen; else if (t === LINES.friend2) for (const g of v.guards) if (g.id !== v.focus) who = g.id;
        this.speaker = who; this.said.textContent = gx(t); this.sayLeft = Math.max(1.2, e.ms / 1000); this.bx = NaN; break;
      }
      case 'evade': this.doneLeft = 0; if (e.perfect) this.cry('perfect'); break;
      case 'hit': if (e.by === 'friend') this.cry('friend'); break;
      case 'beaten': this.fallen = e.id; this.cry('beaten'); break;
      case 'hurt': this.doneLeft = 0; this.praiseLeft = 0; this.harm.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); break;
      case 'won': this.cry('won'); break;
      case 'lost': this.quiet(); break;
      case 'retry': this.reset(); break;
    }
  }
  private cry(k: Praise) {
    if (this.praised && this.praiseLeft > 0 && PRAISE[k].rank < PRAISE[this.praised].rank) return;
    this.praised = k; this.praiseLeft = PRAISE[k].s; this.praise.textContent = gt(`big.${k}`); this.praise.dataset.kind = k;
    this.praise.animate([{ scale: 0.5 }, { scale: 1 }], { duration: 200, easing: EASE });
  }

  update(v: GuardsView, spots: GuardsShowing['spots'], dt: number) {
    if (this.el.hidden) return;
    const lang = getLang(), hero = v.hero, calm = v.state === 'paused' ? 0 : dt, play = v.state === 'play';
    if (lang !== this.lang || v.round !== this.round || v.guards.length !== this.n || (v.guards[0]?.id ?? -1) !== this.ids || hero.maxHearts !== this.most) this.make(v, lang);
    if (this.left !== hero.hearts) {
      this.left = hero.hearts; for (let i = 0; i < this.hearts.children.length; i++) { const c = this.hearts.children[i]!; toggle(c, 'gone', i >= hero.hearts); toggle(c, 'last', hero.hearts === 1 && i === 0); }
      this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: hero.hearts, of: hero.maxHearts }));
    }
    for (let i = 0; i < v.guards.length; i++) { const g = v.guards[i]!; this.all[i]?.update(g, g.id === v.focus || v.guards.length === 1); }
    if (spots.guard.x > -1e4 && spots.guard.x < 1e5) { let s = this.seats.get(v.focus); if (!s) this.seats.set(v.focus, s = { x: 0, y: 0 }); s.x = spots.guard.x; s.y = spots.guard.y; }

    const move = this.wanted(v, calm), danger = move !== null && move !== 'strike' && move !== 'special' && move !== 'down';
    this.praiseLeft -= calm; this.sayLeft -= calm; this.chainLeft -= calm; this.titleLeft -= calm;
    if (danger && this.titleLeft < TITLE - TITLE_MIN) this.titleLeft = 0;
    this.chaining(v.chain); this.charging(v, spots, calm);
    // At most two texts at a time, danger first. Who had to give way with his joke does not start again.
    const why = v.state === 'paused' && v.why !== 'user' ? v.why ?? '' : '';
    let want = (danger ? B.danger : move ? B.strike : 0) | (this.praiseLeft > 0 ? B.praise : 0) | (this.titleLeft > 0 ? B.title : 0) | (this.sayLeft > 0 ? B.say : 0) | (this.ready && play && move !== 'special' && move !== 'down' ? B.special : 0) | (this.chainLeft > 0 && v.chain > 1 ? B.chain : 0);
    if (why) want = 0;
    const shown = pick(want); if (want & B.say && !(shown & B.say)) this.sayLeft = 0;
    this.showMove(shown & (B.danger | B.strike) ? move : null, v, spots, calm);
    if (this.place && shown & B.title) { this.place = false; toggle(this.title, 'right', spots.hero.x < this.u * 44); }
    if (shown !== this.shown) {
      this.shown = shown; toggle(this.praise, 'on', !!(shown & B.praise)); toggle(this.bubble, 'on', !!(shown & B.say)); toggle(this.title, 'on', !!(shown & B.title)); toggle(this.blade, 'word', !!(shown & B.special)); toggle(this.chain, 'big', !!(shown & B.chain));
    }
    if (shown & B.say) this.follow(v, calm);
    if (why + lang !== this.why) { this.why = why + lang; toggle(this.stop, 'on', !!why); if (why === 'missing' || why === 'close') { this.stop.children[0]!.textContent = tt(`stop.${why}`); this.stop.children[1]!.textContent = tt(`stop.${why}Sub`); } }
  }
  private make(v: GuardsView, lang: string) {
    const same = this.all.length === v.guards.length && this.all.every((f, i) => f.id === v.guards[i]!.id) && this.ids >= 0;
    this.lang = lang; this.round = v.round; this.n = v.guards.length; this.ids = v.guards[0]?.id ?? -1; this.why = '?';
    if (this.most !== v.hero.maxHearts) { this.most = v.hero.maxHearts; this.hearts.replaceChildren(...Array.from({ length: this.most }, heart)); } this.left = -1;
    if (!same) { this.all = v.guards.map((g) => new Foe(g.id, g.kind)); this.foes.replaceChildren(...this.all.map((f) => f.el)); toggle(this.foes, 'two', this.all.length > 1); this.heads.replaceChildren(...v.guards.map((g) => face(g.kind))); toggle(this.title, 'two', this.all.length > 1); }
    for (const f of this.all) f.say();
    const n = v.round, kind = v.guards[0]?.kind; this.titled = n;
    this.count.textContent = n === 3 ? gt('plate.last') : gt('plate.n', { n: n + 1 }); this.name.textContent = n === 3 || !kind ? gt('name.3') : named(kind); this.joke.textContent = gt(`joke.${n}`);
    this.special.textContent = gt('special'); this.pause.setAttribute('aria-label', gt('pause')); if (this.move) this.hintWord.textContent = gt(`hint.${this.move}`); if (this.praised) this.praise.textContent = gt(`big.${this.praised}`); this.rank = -1;
    this.charge.setAttribute('aria-label', gt('hud.charge', { n: v.charge }));
  }

  // ───────────── what to do now
  /** The hint of the rules, gone as soon as the body does it. */
  private wanted(v: GuardsView, dt: number): Big | null {
    const hero = v.hero; let w = v.state === 'play' ? v.hint : null, left = Infinity; this.doneLeft -= dt;
    if (w === 'strike') left = v.chance?.left ?? Infinity; else if (w && w !== 'special') for (const g of v.guards) if (g.blow && ANSWERS[g.blow][0] === w && (g.act === 'warn' || g.act === 'strike')) left = Math.min(left, g.left);
    w = this.brief.pass(w, left);
    if (!w) return null;
    if (w === 'strike') return w;
    if (w === 'special') return hero.act === 'special' ? null : hero.act === 'raise' && hero.k >= 1 ? 'down' : 'special';
    let ok: readonly Answer[] | null = null; for (const g of v.guards) if (g.blow && ANSWERS[g.blow][0] === w) ok = ANSWERS[g.blow];
    const now: Answer | null = hero.act === 'jump' ? 'jump' : hero.act === 'dash' ? 'side' : hero.shield ? 'shield' : hero.act === 'duck' ? 'duck' : null;
    if (now && (now === w || ok?.includes(now))) { this.done = w; this.doneLeft = now === 'side' ? 0.75 : 0.12; }
    return this.doneLeft > 0 && this.done === w ? null : w;
  }
  private showMove(want: Big | null, v: GuardsView, spots: GuardsShowing['spots'], dt: number) {
    if (want !== this.move) {
      const was = this.move; this.move = want; this.moveFor = 0;
      if (want) {
        // On the left, unless somebody fights there; it never changes its side while it is read.
        if (!was) { const edge = this.u * 26, right = this.w - edge, flip = Math.min(spots.hero.x, spots.guard.x) < edge && Math.max(spots.hero.x, spots.guard.x) < right; if (flip !== this.flip) { this.flip = flip; toggle(this.el, 'flip', flip); } }
        // Two guards: the step that lets the one hit the other.
        this.pic.dir = 0; if (want === 'side' && v.guards.length > 1 && v.guards[0]!.act !== 'beaten' && v.guards[1]!.act !== 'beaten') this.pic.dir = v.guards[0]!.act === 'warn' && v.guards[0]!.blow && ANSWERS[v.guards[0]!.blow][0] === 'side' ? 1 : -1;
        this.pic.move = want; this.hintWord.textContent = gt(`hint.${want}`); this.hint.dataset.move = want; this.hint.classList.add('on'); this.hint.getAnimations().forEach((a) => a.cancel());
        this.hint.animate(COME, { duration: GUIDE.word.in * 1000, easing: 'ease-out' });
      } else { this.hint.classList.remove('on'); this.hint.animate(GO, { duration: GUIDE.word.out * 1000, easing: 'ease-out' }); }
    }
    if (want) { this.pic.draw(this.moveFor); this.moveFor += dt; }
  }

  // ───────────── praise
  private chaining(n: number) {
    const t = tier(n);
    if (n !== this.links) {
      const up = n > this.links; this.links = n;
      if (n > 1) { this.times.textContent = `×${n}`; if (up) { this.chainLeft = CHAIN; pop(this.times, 1.3 + Math.min(0.5, n * 0.04), 300); } }
      else if (!up) this.chain.animate([{ opacity: 1, visibility: 'visible' }, { opacity: 0, visibility: 'visible', translate: '0 60%', rotate: '14deg' }], { duration: 320, easing: 'ease-in' });
      toggle(this.chain, 'has', n > 1);
    }
    if (t !== this.rank) { this.rank = t; this.chain.dataset.tier = String(t); this.cheer.textContent = t > 1 ? gt(`chain.${t}` as GuardsKey) : ''; }
  }

  // ───────────── the lights of the special
  private charging(v: GuardsView, spots: GuardsShowing['spots'], dt: number) {
    const { u, w, high } = this, s = spots.hero;
    if (s.x > -1e4 && s.x < 1e5) {
      if (this.side > 0 ? s.x > w - u * 31 : s.x < w - u * 38) this.side = -this.side;
      const x = Math.min(w - u * 23, Math.max(u * 8, s.x + u * (this.side > 0 ? BESIDE : -BESIDE - 2.5))), y = Math.min(high - u * 10, Math.max(u * 17, s.y + u * 1.5)), k = Number.isNaN(this.x) ? 1 : 1 - Math.exp(-dt * 11);
      const nx = Number.isNaN(this.x) ? x : this.x + (x - this.x) * k, ny = Number.isNaN(this.y) ? y : this.y + (y - this.y) * k;
      if (!(Math.abs(nx - this.x) < 0.05 && Math.abs(ny - this.y) < 0.05)) { this.x = nx; this.y = ny; this.charge.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`; }
    }
    if (v.charge > this.lit) { const from = this.seats.get(v.focus); for (let i = this.lit; i < v.charge && i < 3; i++) { this.fly(i, from); this.flying[i] = FLY; } this.label(v.charge); }
    else if (v.charge < this.lit) { for (let i = v.charge; i < 3; i++) { this.flying[i] = 0; this.lights[i]!.classList.remove('on'); } this.label(v.charge); }
    this.lit = v.charge;
    for (let i = 0; i < 3; i++) if (this.flying[i]! > 0 && (this.flying[i]! -= dt) <= 0) { this.lights[i]!.classList.add('on'); pop(this.lights[i]!, 1.8, 320); }
    const ready = v.charge >= 3 && this.flying[0]! <= 0 && this.flying[1]! <= 0 && this.flying[2]! <= 0;
    if (ready !== this.ready) { this.ready = ready; toggle(this.charge, 'ready', ready); if (ready) this.blade.animate([{ scale: 0.2, opacity: 0 }, { scale: 1.35, opacity: 1, offset: 0.55 }, { scale: 1 }], { duration: 420, easing: 'ease-out' }); }
  }
  private label(n: number) { this.charge.setAttribute('aria-label', gt('hud.charge', { n })); }
  /** From the guard who was struck, in a bow, to its place beside the hero. */
  private fly(i: number, from: { x: number; y: number } | undefined) {
    if (!from || Number.isNaN(this.x)) return;
    const u = this.u, [dx, dy] = SLOTS[i]!, x = this.x + dx * u * this.side, y = this.y + dy * u, a = from.x, b = from.y + u * 7, put = (px: number, py: number, s: number) => `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${s})`;
    this.sparks[i]!.animate([{ opacity: 1, transform: put(a, b, 2.2), easing: 'ease-out' }, { opacity: 1, transform: put((a + x) / 2 + u * 3, Math.min(b, y) - u * 6, 1.4), offset: 0.5, easing: 'ease-in' }, { opacity: 1, transform: put(x, y, 1) }], { duration: FLY * 1000 });
  }

  // ───────────── his jokes
  private follow(v: GuardsView, dt: number) {
    const { u, w, high } = this, s = this.seats.get(this.speaker) ?? this.seats.get(v.focus); if (!s) return;
    if (Number.isNaN(this.bx)) { const first = v.guards.length > 1 && v.guards[0]!.id === this.speaker; this.away = first && s.x > u * 46 || s.x > w - u * 34 ? -1 : 1; toggle(this.bubble, 'left', this.away < 0); }
    const x = Math.min(w - u * 4, Math.max(u * 4, s.x + this.away * u * 6.5)), y = Math.min(high - u * 16, Math.max(u * 14.5, s.y - u * 3)), k = Number.isNaN(this.bx) ? 1 : 1 - Math.exp(-dt * 7);
    const nx = Number.isNaN(this.bx) ? x : this.bx + (x - this.bx) * k, ny = Number.isNaN(this.by) || k === 1 ? y : this.by + (y - this.by) * k;
    if (!(Math.abs(nx - this.bx) < 0.05 && Math.abs(ny - this.by) < 0.05)) { this.bx = nx; this.by = ny; this.bubble.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`; }
    const kind = this.all.find((f) => f.id === this.speaker)?.el.dataset.kind; if (kind && this.bubble.dataset.kind !== kind) this.bubble.dataset.kind = kind;
  }
}
