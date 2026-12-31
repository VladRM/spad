/** Full screens over the game: title, who plays, safety, map, story, won, lost, pause, messages; and the demo bar. Data in, callbacks out. */
import './joc.css';
import { getLang, setLang } from '../../comun/i18n.ts';
import { mirrorLevel } from '../core/battle.ts';
import type { EnemyId, Hand, Level, Stats } from '../types.ts';
import { auto, bar, icon, seg, type IconId } from '../../ui/kit.ts';
import { art, button, gear, h, helper, lessons, mouseArt, star, tick, type Child } from '../../comun/ui/dom.ts';
import { placeOf, starsOf, type Progress } from '../../comun/progress.ts';
import { cleanName, LONGEST_NAME, MOST_PLAYERS, PLAYER_COLOURS } from '../../comun/store.ts';
import { tt, tx, type UiKey } from '../../comun/ui/text.ts';

export type PlayMode = 'camera' | 'mouse' | 'demo';
type Do = () => void;
/** `auto` on a card: its main button presses itself after that many ms (demo, or a player who stands far from the keyboard). */
export type Screen =
  | { at: 'title'; camera: Do; mouse: Do; demo: Do; /** link to the sword trial page */ trial?: Do; /** who plays now, and the way to somebody else; without a name yet it only asks */ who?: { name: string; colour: string; go: Do } }
  /** Who plays. The only player without a name yet: straight to the form. After `edit` and `remove` call show() again with the new players; after `pick` and `add` go on. */
  | { at: 'who'; players: { id: string; name: string; colour: string; stars: number }[]; current: string; pick: (id: string) => void; add: (name: string, colour: string) => void; edit: (id: string, name: string, colour: string) => void; remove: (id: string) => void; back: Do }
  | { at: 'safety'; go: Do; back: Do }
  | { at: 'map'; levels: Level[]; progress: Progress; mode: PlayMode; pick: (l: Level) => void; back: Do; /** learn the colours of the sword again */ colours?: Do; /** measure the player's moves again */ moves?: Do; who?: { name: string; colour: string } }
  | { at: 'story'; level: Level; mode: PlayMode; hand: Hand; /** with the mouse the player says which hand; the camera learned it before */ setHand?: (h: Hand) => void; go: Do; back: Do; auto?: number }
  | { at: 'won'; level: Level; stats: Stats; /** null after the last level */ next: Do | null; again: Do; map: Do; auto?: number }
  | { at: 'lost'; level: Level; again: Do; map: Do; auto?: number }
  | { at: 'pause'; resume: Do; restart: Do; map: Do; exit?: Do }
  /** Loading or an error. Functions, so that the words follow the language. `share` 0..1 fills a bar; call progress() to move it. */
  | { at: 'message'; title: () => string; text?: () => string; bar?: boolean; main?: { label: () => string; go: Do }; back?: Do };

/** Parts of map.webp (1536 x 1024), measured in the picture. */
const MAP = { w: 1536, h: 1024, url: `${import.meta.env.BASE_URL}img/joc/map.webp` };
interface Isle { /** clickable box */ box: [number, number, number, number]; /** middle of the name tag */ tag: [number, number]; /** cut-out for the story card */ crop: [number, number, number]; /** dashes drawn in the picture from here to the next one */ path?: string }
const ISLES: Record<EnemyId, Isle> = {
  dummy: { box: [6, 690, 392, 328], tag: [200, 968], crop: [0, 688, 412], path: 'M410 908Q478 900 491 840' },
  crab: { box: [308, 538, 372, 312], tag: [494, 800], crop: [292, 536, 404], path: 'M674 755Q732 748 744 698' },
  beetle: { box: [622, 428, 346, 296], tag: [795, 680], crop: [600, 426, 390], path: 'M968 622Q1012 612 1020 566' },
  scorpion: { box: [866, 184, 366, 396], tag: [1072, 530], crop: [852, 176, 410], path: 'M1240 443Q1290 434 1298 386' },
  dragon: { box: [1184, 12, 348, 394], tag: [1350, 350], crop: [1124, 8, 412] },
};
const RATIO = 1.22;
const pc = (x: number, of: number) => `${(100 * x / of).toFixed(2)}%`;

function isle(id: EnemyId) {
  const [x, y, w] = ISLES[id].crop, hh = w / RATIO, e = h('div', 'j-isle');
  e.style.backgroundImage = `url("${MAP.url}")`;
  e.style.backgroundSize = `${pc(MAP.w, w)} ${pc(MAP.h, hh)}`;
  e.style.backgroundPosition = `${pc(x, MAP.w - w)} ${pc(y, MAP.h - hh)}`;
  return e;
}
const starRow = (n: number) => { const e = h('div', 'j-stars', ...[1, 2, 3].map((i) => star(i <= n))); e.setAttribute('role', 'img'); e.setAttribute('aria-label', tt('won.stars', { n })); return e; };
/** The round badge of a player: their colour and the first letter of the name. */
function badge(name: string, colour: string) { const e = h('i', 'j-badge', ([...name.trim()][0] ?? '?').toLocaleUpperCase()); e.style.setProperty('--c', colour); e.setAttribute('aria-hidden', 'true'); return e; }
const pencil = () => art('k-icon', '0 0 48 48', '<path d="M8 40l3-11L32 8l8 8-21 21ZM27 13l8 8" stroke="currentColor" stroke-width="4"/>');
type Who = Extract<Screen, { at: 'who' }>;
/** The form inside 'who'. `id` null: a new player. `first`: the only player says their name; there are no cards to go back to. `sure`: asks once more before removing. */
interface Form { id: string | null; name: string; colour: string; first?: true; sure?: boolean }

export class Screens {
  private readonly el = h('div', 'k k-cover j-cover');
  private now: Screen | null = null;
  private form: Form | null = null;
  private stopAuto: Do = () => {};
  private bar: ReturnType<typeof bar> | null = null;
  /** Esc while no screen is shown (in the middle of a fight). Use this instead of a second listener. */
  onIdleEsc: Do | null = null;
  /** The language was changed here; level texts elsewhere may need a refresh. */
  onLang: Do | null = null;
  /** Sound switch beside the languages. */
  sound: { get: () => boolean; set: (on: boolean) => void } | null = null;
  private readonly onKey = (e: KeyboardEvent) => this.key(e);

  constructor(root: HTMLElement) {
    this.el.hidden = true;
    root.append(this.el);
    window.addEventListener('keydown', this.onKey);
  }
  get current(): Screen['at'] | null { return this.now?.at ?? null; }
  dispose() { this.hide(); window.removeEventListener('keydown', this.onKey); this.el.remove(); }
  hide() { this.stopAuto(); this.now = null; this.bar = null; this.el.hidden = true; this.el.replaceChildren(); }
  /** Fills the bar of a 'message' screen. */
  progress(share: number) { this.bar?.set(share); }

  show(s: Screen) {
    // The same screen again (another language, a step inside it) keeps the form with what was typed; new data starts from the cards.
    if (s !== this.now) { const p = s.at === 'who' && s.players.length === 1 ? s.players[0] : null; this.form = p && !p.name ? { id: p.id, name: '', colour: p.colour, first: true } : null; }
    this.hide();
    this.now = s;
    this.el.dataset.at = s.at;
    this.el.replaceChildren(this.build(s), s.at === 'story' || s.at === 'map' ? '' : this.langs());
    this.el.hidden = false;
    const main = this.el.querySelector<HTMLButtonElement>('.j-main');
    (this.el.querySelector<HTMLInputElement>('.j-name') ?? main)?.focus({ preventScroll: true });
    if ('auto' in s && s.auto && main) this.stopAuto = auto(main, s.auto);
  }

  /** Sound and language: the same corner on every screen. */
  private langs() {
    const { sound } = this, e = h('div', 'k-tools k-row j-langs');
    if (sound) {
      const b = button('', () => { sound.set(!sound.get()); show(); }), show = () => { const on = sound.get(); b.replaceChildren(icon(on ? 'sound' : 'mute')); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('off', !on); };
      b.setAttribute('aria-label', tt('sound')); show(); e.append(b);
    }
    const s = seg(tt('lang'), ['ro', 'en'] as const, getLang(), (l) => l.toUpperCase(), (l) => { setLang(l); if (this.now) this.show(this.now); this.onLang?.(); });
    s.querySelectorAll('button').forEach((b) => { b.lang = b.dataset.value!; });
    e.append(s);
    return e;
  }
  private back(): Do | null {
    const s = this.now;
    if (!s) return this.onIdleEsc;
    switch (s.at) {
      case 'title': return null;
      case 'won': case 'lost': return s.map;
      case 'pause': return s.resume;
      case 'message': return s.back ?? null;
      case 'who': { const f = this.form; return !f || (f.first && !f.sure) ? s.back : () => { if (f.sure) f.sure = false; else this.form = null; this.show(s); }; }
      default: return s.back;
    }
  }
  private key(e: KeyboardEvent) {
    // Enter still held after the form must not also press the card that has the focus now.
    if (e.repeat && e.key === 'Enter' && this.now?.at === 'who') e.preventDefault();
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { const f = this.back(); if (f) { e.preventDefault(); f(); } return; }
    if (!this.now) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const all = [...this.el.querySelectorAll<HTMLButtonElement>('button:not(.j-langs button, .j-edit)')], i = all.indexOf(document.activeElement as HTMLButtonElement);
    if (step) {
      e.preventDefault();
      // The cards of the players stand in rows: up and down change the row, the last stop is the button under them.
      const cols = Number(this.el.querySelector<HTMLElement>('.j-seats')?.dataset.cols);
      if (cols && i >= 0 && e.key === 'ArrowDown') return all[Math.min(i + cols, all.length - 1)].focus();
      if (cols && i >= 0 && e.key === 'ArrowUp') return all[i === all.length - 1 ? i - 1 : i < cols ? i : i - cols]?.focus();
      // On the map the path climbs: up is forward, down is back.
      const s = this.now.at === 'map' && (e.key === 'ArrowUp' || e.key === 'ArrowDown') ? -step : step;
      all[i < 0 ? 0 : (i + s + all.length) % all.length]?.focus();
    } else if (e.key === 'Enter' && !this.el.contains(document.activeElement)) { e.preventDefault(); this.el.querySelector<HTMLButtonElement>('.j-main')?.click(); }
  }

  private build(s: Screen): HTMLElement {
    switch (s.at) {
      case 'title': {
        const pick = (cls: string, i: IconId, a: string, b: string, go: Do) => button(`j-pick ${cls}`, go, icon(i), h('span', '', h('b', '', a), h('small', '', b)));
        const words = tt('title').split(' '), light = words.splice(-2).join(' ');
        return h('main', 'j-title', h('h1', 'j-logo', h('span', '', words.join(' ')), ' ', h('em', '', light)), art('j-blade', '0 0 400 20', '<path d="M8 10H40" stroke="#2b2433" stroke-width="16"/><path d="M8 10H40" stroke="#6c6f80" stroke-width="9"/><path d="M52 10H380L396 10" stroke="#58dcf5" stroke-width="13" opacity=".45"/><path d="M52 10H392" stroke="#8FF4FF" stroke-width="8"/><path d="M54 10H390" stroke="#fff" stroke-width="3.500"/><path d="M46 1V19" stroke="#2b2433" stroke-width="11"/><path d="M46 2V18" stroke="#F27530" stroke-width="6"/>'),
          h('p', 'k-lead', tt('title.sub')),
          h('div', 'j-picks',
            pick('j-main', 'sword', tt('title.camera'), tt('title.cameraSub'), s.camera),
            pick('', 'mouse', tt('title.mouse'), tt('title.mouseSub'), s.mouse),
            pick('', 'eye', tt('title.demo'), tt('title.demoSub'), s.demo)),
          h('div', 'k-row j-under', !!s.who && button('j-chip', s.who.go, badge(s.who.name, s.who.colour), s.who.name ? h('span', '', `${tt('title.who')}: `, h('b', '', s.who.name)) : tt('who.title'), !!s.who.name && h('small', '', tt('title.change'))), !!s.trial && button('j-quiet', s.trial, icon('target'), tt('title.trial'))));
      }
      case 'safety': {
        const rule = (i: IconId, x: string) => h('li', 'k-tile', icon(i), h('span', '', x));
        return this.scene('j-safety', h('h1', 'k-h1', tt('safe.title')),
          h('ul', 'k-tiles j-rules', rule('sword', tt('safe.soft')), rule('space', tt('safe.space')), rule('alone', tt('safe.alone'))),
          h('p', 'k-soft j-small', icon('safe'), tt('safe.privacy')),
          this.row(button('j-main', s.go, icon('camera'), tt('safe.go')), button('j-second', s.back, tt('back'))));
      }
      case 'map': return this.map(s);
      case 'who': return this.form ? this.whoForm(s, this.form) : this.who(s);
      case 'story': {
        const { level: l, setHand } = s, moves = lessons(s.hand === 'left' ? mirrorLevel(l) : l, s.hand);
        return this.scene('j-story', h('p', 'k-over', `${tt('map.level', { n: l.n })} · ${tx(l.place)}`), h('h1', 'k-h1', tx(l.title)), h('p', 'k-lead', tx(l.intro)),
          h('ul', 'k-tiles', h('li', 'k-tile paper j-photo', isle(l.id)),
            ...moves.map((x) => h('li', 'k-tile j-lesson', h('div', '', ...x.pics), h('span', '', tt(x.key)))),
            s.mode === 'mouse' && h('li', 'k-tile j-mouse', mouseArt(), h('span', '', tt('story.mouse')), !!setHand && seg(tt('story.hand'), ['left', 'right'] as const, s.hand, (x) => tt(`hand.${x}`), (x) => { if (x === s.hand) return; setHand(x); this.show({ ...s, hand: x }); }))),
          h('div', 'j-teach', helper(), h('p', 'k-said', h('b', '', `${tt('story.learn')}: `), tx(l.teaches))),
          s.mode === 'camera' && h('p', 'k-soft j-small', icon('space'), tt('story.stand')),
          this.row(button('j-main', s.go, tt(s.mode === 'demo' ? 'story.watch' : 'story.go')), button('j-second', s.back, tt('back'))));
      }
      case 'won': {
        const { level: l } = s, fact = (n: number, x: string) => h('li', 'k-tile j-fact', h('b', '', String(n)), h('span', '', x));
        return this.scene('j-won', starRow(starsOf(s.stats)), h('p', 'k-over', `${tt('map.level', { n: l.n })} · ${tx(l.title)}`), h('h1', 'k-h1', tt(s.next ? 'won.title' : 'won.last')), h('p', 'k-lead', tx(l.outro)),
          h('ul', 'k-tiles', fact(s.stats.blocks, tt('won.blocks')), fact(s.stats.cuts, tt('won.cuts')), h('li', 'k-tile lit j-got', gear(l.id), h('p', '', h('small', '', tt('won.got')), h('b', '', tx(l.reward.name)), h('span', '', tx(l.reward.does))))),
          this.row(s.next ? button('j-main', s.next, tt('won.next')) : button('j-main', s.map, tt('won.map')), button('j-second', s.again, icon('again'), tt('won.again')), !!s.next && button('j-second', s.map, icon('map'), tt('won.map'))));
      }
      case 'lost':
        return this.scene('j-lost', helper(), h('h1', 'k-h1', tt('lost.title')), h('p', 'k-lead', tt('lost.sub')),
          this.row(button('j-main', s.again, icon('again'), tt('lost.again')), button('j-second', s.map, icon('map'), tt('won.map'))));
      case 'pause':
        return this.scene('j-pause', h('h1', 'k-h1', tt('pause.title')), h('div', 'k-col', button('j-main', s.resume, icon('play'), tt('pause.go')), button('j-second', s.restart, icon('again'), tt('pause.restart')),
          button('j-second', s.map, icon('map'), tt('pause.map')), !!s.exit && button('j-second', s.exit, icon('exit'), tt('pause.exit'))));
      case 'message': {
        this.bar = s.bar ? bar() : null;
        return this.scene('j-message', helper(), h('h1', 'k-h1', s.title()), !!s.text && h('p', 'k-lead', s.text()), this.bar,
          this.row(!!s.main && button('j-main', s.main.go, s.main.label()), !!s.back && button('j-second', s.back, tt('back'))));
      }
    }
  }
  /** Title, tiles, what to do now: the skeleton of every screen but the title and the map. */
  private scene(cls: string, ...kids: Child[]) { return h('main', `k-scene k-out ${cls}`, ...kids); }
  private row(...kids: Child[]) { return h('div', 'k-row j-row', ...kids); }

  private who(s: Who) {
    const room = s.players.length < MOST_PLAYERS, n = s.players.length + Number(room), cols = n <= 4 ? n : 3, open = (f: Form) => { this.form = f; this.show(s); };
    const card = (cls: string, go: Do, ...kids: Child[]) => { const b = h('button', `k-tile j-seat ${cls}`, ...kids); b.type = 'button'; b.onclick = go; return b; };
    const seats = h('ul', 'j-seats', ...s.players.map((p) => {
      const mine = p.id === s.current, name = p.name || tt('who.nameless'), b = card(mine ? 'lit j-main' : '', () => s.pick(p.id), badge(p.name, p.colour), h('b', '', name), h('span', 'j-count', star(true), String(p.stars)));
      b.setAttribute('aria-label', `${name}, ${tt('who.stars', { n: p.stars })}`); if (mine) b.setAttribute('aria-current', 'true');
      const e = button('j-quiet j-edit', () => open({ id: p.id, name: p.name, colour: p.colour }), pencil()); e.title = tt('who.editOf', { name }); e.setAttribute('aria-label', e.title);
      return h('li', '', b, e);
    }), room && h('li', '', card('j-newseat', () => open({ id: null, name: '', colour: PLAYER_COLOURS.find((c) => !s.players.some((p) => p.colour === c)) ?? PLAYER_COLOURS[0] }), h('i', 'j-badge', '+'), h('b', '', tt('who.new')))));
    seats.dataset.cols = String(cols); seats.style.setProperty('--cols', String(cols));
    return this.scene('j-who', h('h1', 'k-h1', tt('who.title')), seats, this.row(button('j-second', s.back, icon('back'), tt('back'))));
  }
  private whoForm(s: Who, f: Form) {
    const id = f.id, was = s.players.find((p) => p.id === id), step = (sure: boolean) => { f.sure = sure; this.show(s); }, back = () => this.back()?.();
    if (f.sure && was) return this.scene('j-who', badge(was.name, was.colour), h('h1', 'k-h1', tt('who.sure', { name: was.name })), h('p', 'k-lead', tt('who.lost')),
      this.row(button('j-main', () => step(false), tt('who.keep')), button('j-second', () => { this.form = null; s.remove(was.id); }, tt('who.yes'))));
    const face = h('div', 'j-face'), note = h('p', 'j-note'), name = h('input', 'j-name'); note.setAttribute('role', 'status');
    const paint = () => { face.replaceChildren(badge(f.name, f.colour)); swatches.forEach((b, i) => b.setAttribute('aria-pressed', String(PLAYER_COLOURS[i] === f.colour))); };
    const swatches = PLAYER_COLOURS.map((c, i) => { const b = h('button', 'j-swatch'); b.type = 'button'; b.style.setProperty('--c', c); b.setAttribute('aria-label', tt(`colour.${i}` as UiKey)); b.onclick = () => { f.colour = c; paint(); }; return b; });
    const done = () => {
      const x = cleanName(f.name);
      if (!x) { note.textContent = tt('who.empty'); name.setAttribute('aria-invalid', 'true'); name.focus(); return; }
      this.form = null; if (id === null) s.add(x, f.colour); else s.edit(id, x, f.colour);
    };
    Object.assign(name, { type: 'text', value: f.name, maxLength: LONGEST_NAME, autocomplete: 'off', spellcheck: false, placeholder: tt('who.name') }); name.setAttribute('aria-label', tt('who.name'));
    name.oninput = () => { f.name = name.value; note.textContent = ''; name.removeAttribute('aria-invalid'); paint(); };
    // What is typed stays here: the page listens on window for arrows, space and letters (these screens, the game, the sword on the keys).
    name.onkeyup = (e) => e.stopPropagation();
    name.onkeydown = (e) => { e.stopPropagation(); if (e.repeat || e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); done(); } else if (e.key === 'Escape') { e.preventDefault(); back(); } };
    const colours = h('div', 'j-swatches', ...swatches); colours.setAttribute('role', 'group'); colours.setAttribute('aria-label', tt('who.colour')); paint();
    return this.scene('j-who', h('h1', 'k-h1', tt(f.first ? 'who.first' : id === null ? 'who.new' : 'who.edit')), h('div', 'k-plate j-form', face, h('div', 'j-fields', name, note, colours)),
      this.row(button('j-main', done, tt('who.done')), button('j-second', back, tt('back')), !!was && s.players.length > 1 && button('j-quiet', () => step(true), tt('who.remove'))));
  }

  private map(s: Extract<Screen, { at: 'map' }>) {
    const list = [...s.levels].sort((a, b) => a.n - b.n);
    // The next one to play: the first that is not won yet.
    const next = list.find((l) => !s.progress.won[l.id]);
    const paths = list.map((l) => { const d = ISLES[l.id].path; return d && s.progress.won[l.id] ? `<path d="${d}" stroke="#2b2433" stroke-width="24"/><path d="${d}" stroke="#58dcf5" stroke-width="16"/><path d="${d}" stroke="#fff" stroke-width="4" stroke-dasharray="6 14"/>` : ''; }).join('');
    const sheet = h('div', 'j-sheet', art('j-paths', `0 0 ${MAP.w} ${MAP.h}`, paths));
    sheet.style.backgroundImage = `url("${MAP.url}")`;
    const won = list.filter((l) => s.progress.won[l.id]);
    sheet.append(h('div', 'j-maphead', h('h1', '', tt(s.mode === 'demo' ? 'map.demo' : 'map.title')), !!s.who?.name && h('p', 'j-mapwho', badge(s.who.name, s.who.colour), h('b', '', s.who.name)), !!won.length && h('div', 'j-shelf', ...won.map((l) => { const g = gear(l.id); g.title = tx(l.reward.name); return g; }))));
    for (const l of list) {
      const i = ISLES[l.id], [x, y, w, hh] = i.box, place = s.mode === 'demo' ? 'open' : placeOf(s.progress, l.id), stars = s.progress.won[l.id]?.stars ?? 0, here = l === next && s.mode !== 'demo';
      const tag = h('span', 'j-tag', h('i', '', String(l.n)), h('b', '', tx(l.title)));
      const b = h('button', `j-spot ${place}${here || (!next && l === list[0]) || (s.mode === 'demo' && l === list[0]) ? ' j-main' : ''}${here ? ' here' : ''}`,
        art('j-ring', '0 0 100 100', '<path d="M50 3c30-3 48 18 47 46S78 98 49 97 2 77 3 49 22 4 54 5"/>'),
        here && h('em', y < 60 ? 'low' : '', tt('map.next')), tag);
      b.type = 'button'; b.onclick = () => s.pick(l);
      if (place === 'won') tag.append(tick(), starRow(stars)); else if (place === 'locked') tag.append(h('small', '', tt('map.hard')));
      b.setAttribute('aria-label', `${tt('map.level', { n: l.n })}: ${tx(l.title)}, ${place === 'won' ? tt('map.won', { n: stars }) : tt(`map.${place}`)}`);
      Object.assign(b.style, { left: pc(x, MAP.w), top: pc(y, MAP.h), width: pc(w, MAP.w), height: pc(hh, MAP.h) });
      tag.style.left = pc(i.tag[0] - x, w); tag.style.top = pc(i.tag[1] - y, hh);
      sheet.append(b);
    }
    sheet.append(h('div', 'k-row j-mapback', this.langs(), !!s.colours && button('j-second', s.colours, icon('sword'), tt('map.colours')), !!s.moves && button('j-second', s.moves, icon('space'), tt('map.moves')), button('j-second', s.back, icon('back'), tt('back'))));
    return h('main', 'j-map', sheet);
  }
}

/** Shown while the bot plays: which level, and the ways out. Sits at the two bottom corners, the hero stays free. */
export class DemoBar {
  private readonly what = h('div', 'j-demowhat');
  private readonly keys = h('div', 'j-demokeys');
  private readonly el = h('div', 'k j-demo', this.what, this.keys);
  private made = ''; private level: Level | null = null;
  constructor(root: HTMLElement, private readonly o: { play: Do; next: Do; exit: Do }) { this.el.hidden = true; root.append(this.el); }
  /** Call again after a language change. `last`: there is no next level. */
  show(level: Level, last = level.n === 5) {
    const key = `${level.id}|${last}|${getLang()}`;
    this.el.hidden = false; document.body.classList.add('j-demoing');
    if (this.made === key && this.level === level) return;
    this.made = key; this.level = level;
    this.what.replaceChildren(h('b', '', tt('demo.tag')), h('span', '', `${tt('map.level', { n: level.n })} · ${tx(level.title)}`));
    this.keys.replaceChildren(button('j-main', this.o.play, icon('play'), tt('demo.play')), ...(last ? [] : [button('j-second', this.o.next, tt('demo.next'))]), button('j-second', this.o.exit, tt('demo.exit')));
  }
  hide() { this.el.hidden = true; document.body.classList.remove('j-demoing'); }
  dispose() { this.hide(); this.el.remove(); }
}
