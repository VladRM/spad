/** What is written over the fight: hearts, plates left, speech, the word for the next move, stop banners. Only reads the view. */
import './joc.css';
import { getLang } from '../../comun/i18n.ts';
import type { BattleView, BeatView, Hand, Stats, Text } from '../types.ts';
import { bar, icon } from '../../ui/kit.ts';
import { blockArt, button, cutArt, ENEMY_COLOR, h, heart, helper, plate, stepArt, upcoming } from '../../comun/ui/dom.ts';
import { tt, tx } from '../../comun/ui/text.ts';

/** After a miss the word comes back until this move works again; in level 1 it stays for the first few. */
const LEARN = 3;
/** ms of moves asked for while the camera does not see the sword: it is said, then the fight stops. / Seen again for this long: on we go. / A camera silent for this long will not come back alone. */
const BLIND = 1800, BLIND_STOP = 5000, SEEN = 600, SILENT = 8000;
type Move = 'block' | 'cut';
/** What the page does for the words over the fight. */
export interface HudHooks {
  /** Somebody begins to speak / the line is over or cut short. */
  say?: (who: 'helper' | 'enemy', text: Text) => void; hush?: () => void;
  /** The real sword cannot be seen: stop the fight / it is back: go on / learn its colours again. */
  blind?: () => void; seen?: () => void; colours?: () => void;
  /** No pictures from the camera for a long time. */
  silent?: () => void;
}
/** The part of CameraInput used here: the player's picture, and ms since the last one arrived. */
export interface HudCamera { draw(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): boolean; age(): number }

export class Hud {
  private readonly el = h('div', 'k j-hud');
  private readonly hearts = h('div', 'j-hearts');
  private readonly name = h('b', 'k-shout');
  private readonly plates = h('div', 'k-trough j-plates');
  private readonly foe = h('div', 'j-foe', this.name, this.plates);
  private readonly words = h('p');
  private readonly pics = h('div', 'j-pics');
  private readonly who = h('b');
  private readonly bubble = h('div', 'j-bubble', helper(), h('div', 'k-said j-said', this.who, this.pics, this.words));
  private readonly hintArt = h('div', 'j-hintart');
  private readonly hintWord = h('b', 'k-shout');
  private readonly held = bar();
  private readonly hint = h('div', 'k-plate j-hint', this.hintWord, this.hintArt, h('div', 'j-held', this.held));
  private readonly stop = h('div', 'k-plate k-stop j-stop', h('b'), h('span'));
  private readonly part = h('div', 'k-shout j-part');
  private readonly me = h('canvas'); private readonly blindSub = h('span');
  private readonly blindEl = h('div', 'k-plate j-blind', this.me, h('b'), this.blindSub, button('j-second', () => this.on.colours?.(), h('span')));
  private readonly pause: HTMLButtonElement;
  private made = ''; private lost = -1; private cut = -1; private said = ''; private hinted = ''; private stopped = '';
  private last: Stats | null = null;
  private readonly missed = { block: false, cut: false };
  /** New moves already shown in this fight. */
  private readonly known = new Set<string>(); private at = ''; private fresh = false; private beatNo = 0;
  private phase = -1; private blind = 0; private lostSword = false; private silent = 0;
  hand: Hand = 'right'; camera: HudCamera | null = null; on: HudHooks = {};

  constructor(root: HTMLElement, o: { onPause?: () => void } = {}) {
    this.bubble.setAttribute('role', 'status'); this.stop.setAttribute('role', 'status');
    this.hearts.setAttribute('role', 'img'); this.plates.setAttribute('role', 'img');
    this.pause = button('j-pausebtn', () => o.onPause?.(), icon('pause'));
    this.pause.hidden = !o.onPause;
    this.el.append(this.hearts, this.foe, this.pause, this.hint, this.bubble, this.part, this.blindEl, this.stop);
    this.me.width = 320; this.me.height = 240;
    this.el.hidden = true;
    root.append(this.el);
  }
  show(on: boolean) { this.el.hidden = !on; if (!on) { this.made = ''; this.on.hush?.(); } }
  dispose() { this.el.remove(); }

  update(v: BattleView, dt: number) {
    const key = `${v.level.id}|${v.level.hearts}|${v.enemy.plates}|${getLang()}`;
    if (this.made !== key) this.make(v, key);
    if (this.lost !== v.hearts) {
      [...this.hearts.children].forEach((e, i) => e.classList.toggle('gone', i >= v.hearts));
      this.lost = v.hearts; this.hearts.setAttribute('aria-label', tt('hud.hearts', { n: v.hearts, of: v.level.hearts }));
    }
    if (this.cut !== v.enemy.cut) {
      // Plates disappear from the right, so what is left stays in one group.
      const left = v.enemy.plates - v.enemy.cut;
      [...this.plates.children].forEach((e, i) => e.classList.toggle('gone', i >= left));
      this.cut = v.enemy.cut; this.plates.setAttribute('aria-label', tt('hud.plates', { n: left }));
    }
    this.speak(v, v.state === 'paused' ? null : v.beat);
    this.announce(v);
    this.learn(v.stats);
    this.teach(v);
    this.look(v, dt);
    const why = v.state !== 'paused' || this.lostSword ? '' : v.why === 'user' || !v.why ? 'user' : this.silent > 0 ? 'stalled' : v.sword?.trouble ?? 'ready';
    if (this.stopped !== why) {
      this.stopped = why;
      this.stop.classList.toggle('on', !!why);
      if (why) {
        this.stop.children[0]!.textContent = why === 'user' ? tt('pause.title') : tt(`stop.${why}`);
        this.stop.children[1]!.textContent = why === 'user' ? '' : tt(`stop.${why}Sub`);
      }
    }
  }
  /** Is the sword in the picture, and does the camera still send any? */
  private look(v: BattleView, dt: number) {
    const s = v.sword, k = v.beat?.kind, paused = v.state === 'paused';
    this.silent = this.camera && this.camera.age() > 900 ? this.silent + dt : 0;
    if (this.silent > SILENT) { this.silent = 0; return this.on.silent?.(); }
    if (v.state === 'fight') this.lostSword = false;
    if (s?.ok) this.blind = Math.max(0, this.blind - dt * 3);
    else if (s && !s.trouble && (paused || k === 'block' || k === 'hold' || k === 'cut')) this.blind = Math.min(BLIND_STOP, this.blind + dt);
    if (v.state === 'fight' && this.blind >= BLIND_STOP && this.on.blind) { this.lostSword = true; this.blind = SEEN * 3; this.on.blind(); }
    else if (this.lostSword) { this.blind = Math.min(this.blind, SEEN * 3); if (!this.blind) { this.lostSword = false; this.on.seen?.(); } }
    const on = this.lostSword || (v.state === 'fight' && this.blind >= BLIND);
    this.blindEl.classList.toggle('on', on); this.blindEl.classList.toggle('stopped', this.lostSword);
    if (!on) return;
    this.camera?.draw(this.me.getContext('2d')!, 0, 0, this.me.width, this.me.height);
    this.blindEl.children[1]!.textContent = tt('blind.title'); this.blindSub.textContent = tt(this.lostSword ? 'blind.long' : 'blind.sub'); this.blindEl.children[3]!.textContent = tt('map.colours');
  }
  /** The title of a phase, until its first beat. */
  private announce(v: BattleView) {
    if (v.state === 'intro' || v.state === 'lost') this.phase = -1;
    const on = v.state === 'fight' && !v.beat && this.phase !== v.phase;
    if (on) { const t = tx(v.level.phases[v.phase]!.title); if (this.part.textContent !== t) this.part.textContent = t; }
    else if (v.beat) this.phase = v.phase;
    this.part.classList.toggle('on', on);
  }
  private make(v: BattleView, key: string) {
    this.made = key; this.lost = this.cut = -1; this.said = this.hinted = '-'; this.stopped = '-'; this.last = null;
    this.missed.block = this.missed.cut = false; this.known.clear(); this.at = ''; this.beatNo = 0; this.phase = -1; this.blind = this.silent = 0; this.lostSword = false;
    this.el.hidden = false;
    this.el.style.setProperty('--foe', ENEMY_COLOR[v.level.id]);
    this.hearts.replaceChildren(...Array.from({ length: v.level.hearts }, heart));
    this.name.textContent = v.level.id === 'dummy' ? tt('hud.dummy') : tx(v.level.title); // level 1 is named after the lesson
    this.plates.style.setProperty('--n', String(Math.max(9, v.enemy.plates)));
    this.plates.replaceChildren(...Array.from({ length: v.enemy.plates }, plate));
    this.pause.setAttribute('aria-label', tt('pause.title'));
  }
  private speak(v: BattleView, b: BeatView | null) {
    const key = b?.kind === 'say' ? `${b.who}:${tx(b.text)}` : '';
    if (this.said === key) return;
    this.said = key;
    this.bubble.classList.toggle('on', !!key);
    if (b?.kind !== 'say') { if (v.state === 'paused') this.on.hush?.(); return; } // the old words stay while it fades out
    this.bubble.dataset.who = b.who;
    this.who.textContent = b.who === 'helper' ? tt('hud.helper') : this.name.textContent;
    this.words.textContent = tx(b.text);
    // Whoever cannot read sees the same thing drawn: the moves that come next.
    const beats = v.level.phases[v.phase]?.beats ?? [], i = beats.findIndex((x) => x.kind === 'say' && x.text === b.text), steps = b.who === 'helper' && i >= 0 ? upcoming(beats, i) : [];
    this.pics.replaceChildren(...steps.map((x) => stepArt(x, this.hand))); this.pics.style.setProperty('--n', String(steps.length));
    this.on.say?.(b.who, b.text);
  }
  /** Remembers which of the two moves went wrong last. */
  private learn(s: Stats) {
    const p = this.last;
    if (p) {
      if (s.blocks > p.blocks) this.missed.block = false; else if (s.heartsLost > p.heartsLost) this.missed.block = true;
      if (s.cuts > p.cuts) this.missed.cut = false; else if (s.cutsMissed > p.cutsMissed) this.missed.cut = true;
    }
    if (!p || p.blocks !== s.blocks || p.heartsLost !== s.heartsLost || p.cuts !== s.cuts || p.cutsMissed !== s.cutsMissed) this.last = { ...s };
  }
  private teach(v: BattleView) {
    const b = v.state === 'fight' ? v.beat : null;
    const move: Move | null = b?.kind === 'block' || b?.kind === 'hold' ? 'block' : b?.kind === 'cut' ? 'cut' : null;
    if (v.beatNo < this.beatNo) { this.known.clear(); this.missed.block = this.missed.cut = false; }          // the same level from the start
    this.beatNo = v.beatNo;
    const at = move ? `${v.beatNo}/${b?.kind === 'cut' ? b.step : ''}` : '';
    if (this.at !== at) {
      this.at = at;
      // Level 2 has no ghost any more: every new line is drawn once. Later only a new kind of move is.
      const kind = b?.kind === 'hold' ? 'hold' : v.level.n > 2 ? '' : b?.kind === 'cut' ? b.dir : b?.kind === 'block' ? `${Math.round(b.line)}` : '';
      this.fresh = !!kind && !this.known.has(kind);
      if (kind) this.known.add(kind);
    }
    const early = this.fresh || (v.level.n === 1 && !!move && (move === 'block' ? v.stats.blocks : v.stats.cuts) < LEARN);
    let key = '';
    if (move && (early || this.missed[move])) key = b?.kind === 'cut' ? `cut${b.dir}` : b?.kind === 'block' || b?.kind === 'hold' ? `${b.kind}${b.kind === 'hold' && b.held > 0 ? '+' : Math.round(b.line)}` : '';
    if (b?.kind === 'hold') this.held.set(b.held);
    if (this.hinted === key) return;
    this.hinted = key;
    this.hint.classList.toggle('on', !!key);
    if (!key || !b) return;
    if (b.kind === 'cut') { this.hint.dataset.move = 'cut'; this.hintWord.textContent = tt('hint.cut'); this.hintArt.replaceChildren(cutArt(b.dir)); }
    else if (b.kind === 'block' || b.kind === 'hold') {
      this.hint.dataset.move = b.kind; this.hintWord.textContent = tt(b.kind === 'hold' && b.held > 0 ? 'hint.hold' : 'hint.block');
      this.hintArt.replaceChildren(blockArt(b.line, { hand: this.hand }));
    }
  }
}
