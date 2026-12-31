/**
 * One fight on the stage, from the first picture to the last: input -> rules -> picture, sound and words. Knows nothing about menus.
 *   await game.prepare(level, …) builds the scene and shows it calm; begin() starts the fight; the shell hears about its end in onEnd.
 */
import { absNow, type Hand } from '../track/types.ts';
import { Battle } from './core/battle.ts';
import { Bot, GOOD } from './core/bot.ts';
import type { CameraInput } from '../comun/input/sword-camera.ts';
import { MouseInput } from '../comun/input/mouse.ts';
import type { BattleEvent, BattleView, Level, SwordInput } from './types.ts';
import { h } from '../comun/ui/dom.ts';
import { Hud } from './ui/hud.ts';
import { PlayerInset } from './ui/inset.ts';
import { recordWin, starsOf } from '../comun/progress.ts';
import { GameAudio } from './view/audio.ts';
import { Stage } from './view/stage.ts';

export interface FightOptions { input: SwordInput; hand: Hand; phase?: number; /** picture of the player and the restart after a pause */ camera?: CameraInput }
/** ms from the last cut to the card with the stars / from the last hit. */
const WON = 3600, LOST = 500;
/** ms the mouse may be out of the window before the fight waits for it. */
const OUT = 1000;

/** The demo player: good, but in the first two levels it gets one early move wrong, so that everybody sees that nothing bad happens: the move comes again and is done right. */
export function demoBot(level: Level): Bot {
  const beats = level.phases[0].beats, nth = (kind: string, n: number) => beats.map((b, i) => (b.kind === kind ? i + 1 : 0)).filter(Boolean)[n];
  const no = level.n === 1 ? nth('block', 1) : level.n === 2 ? nth('cut', 0) : undefined;
  return new Bot({ hand: 'right', seed: 10 + level.n, skill: GOOD, mistakes: no ? [no] : [] });
}

export class Game {
  readonly canvas = h('canvas', 'j-stage');
  readonly stage: Stage; readonly audio = new GameAudio(); readonly hud: Hud; readonly inset: PlayerInset;
  view: BattleView | null = null;
  /** The last 200, `t` = ms since the fight began. */
  events: (BattleEvent & { t: number; at: number })[] = [];
  /** Length of the last pictures of the fight, ms. */
  frames: number[] = [];
  onEnd: (how: 'won' | 'lost', view: BattleView) => void = () => {};
  onPause: () => void = () => {};
  private readonly me = h('canvas', 'j-me'); private readonly meG = this.me.getContext('2d')!;
  private battle: Battle | null = null; private o: FightOptions | null = null;
  private level: Level | null = null; private calm: BattleView | null = null; private rest = new Bot({ hand: 'right', seed: 3, skill: GOOD });
  private built = ''; private job = 0; private last = 0; private began = 0; private out = 0;
  private end: { at: number; how: 'won' | 'lost' } | null = null;

  constructor(root: HTMLElement) {
    root.append(this.canvas);
    this.stage = new Stage(this.canvas); this.stage.onLost = () => this.onPause();
    this.hud = new Hud(root, { onPause: () => this.onPause() }); this.inset = new PlayerInset(root);
    this.me.width = 320; this.me.height = 240; this.me.hidden = true; root.append(this.me);
    addEventListener('resize', () => { this.stage.resize(); this.aside(this.moved); });
    // Whoever has read the line goes on. A finger on the screen may be the sword, so only the mouse and the keyboard.
    this.canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.button) this.skip(); });
    addEventListener('keydown', (e: KeyboardEvent) => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLButtonElement)) this.skip(); });
    this.wake();
  }
  /** The renderer has one picture loop; src/act/act.ts takes it over for its level. The one that sleeps gives back the shapes of its last level. */
  wake() { this.last = performance.now(); this.stage.renderer.setAnimationLoop(() => this.frame()); }
  sleep() { this.quit(); this.job++; this.built = ''; this.calm = null; this.stage['job']++; this.stage['clear'](); this.stage.renderer.setAnimationLoop(null); this.canvas.classList.remove('on'); }

  /** Scene of a level, shown calm behind the cards. False when something newer was asked for meanwhile. */
  async prepare(level: Level, o: { rewards: string[]; hand: Hand; onProgress?: (k: number) => void }): Promise<boolean> {
    const job = ++this.job;
    if (this.built !== level.id) {
      this.canvas.classList.remove('on'); this.built = ''; this.calm = null;
      await this.stage.load(level, o);
      if (job !== this.job) return false;
      this.built = level.id;
    } else o.onProgress?.(1);
    this.stage.hero?.wear(o.rewards); this.stage.hero?.hand?.(o.hand);
    const v = new Battle(level, { hand: o.hand }).view; this.rest = new Bot({ hand: o.hand, seed: 3, skill: GOOD });
    this.level = level; this.calm = { ...v, state: 'fight', enemy: { ...v.enemy, mood: 'idle' } };
    this.canvas.classList.add('on');
    return true;
  }
  /** Moves the scene to the right, to leave room for the menu. */
  aside(on: boolean) {
    this.moved = on;
    const w = this.canvas.clientWidth || innerWidth, hh = this.canvas.clientHeight || innerHeight, c = this.stage.camera;
    if (on && w > hh) c.setViewOffset(w, hh, -w * 0.21, 0, w, hh); else c.clearViewOffset();
  }
  private moved = false;

  begin(o: FightOptions) {
    const level = this.level;
    if (!level || !this.calm) throw new Error('prepare() first');
    this.quit(); this.aside(false);
    this.o = o; this.events = []; this.frames = []; this.out = 0;
    this.stage.fx.reset();
    const now = absNow();
    o.input.poll(now, this.calm);                               // what came in before does not count
    this.battle = new Battle(level, { hand: o.hand, startPhase: o.phase });
    this.battle.start(now); this.began = now; this.view = this.battle.view;
    this.hud.show(true); this.inset.hand = o.hand; this.inset.show(o.input.kind === 'bot');
    this.canvas.style.cursor = o.input.kind === 'mouse' ? 'none' : '';
    this.audio.setMusic(level.id);
  }
  get fighting() { return !!this.battle && !this.end && this.view?.state !== 'won' && this.view?.state !== 'lost'; }
  /** Ends the line being spoken. */
  skip() { if (this.fighting && this.view?.state === 'fight' && this.view.beat?.kind === 'say') { this.battle!.skipSay(absNow()); this.hud.on.hush?.(); } }
  pause() { if (this.fighting) this.battle!.pause(absNow(), 'user'); }
  resume() {
    this.out = 0;
    // With the camera somebody has just been at the keyboard: the fight waits until the player is back in place. Either way the whole move is given again.
    if (this.o?.camera) this.battle?.pause(absNow(), 'close'); else this.battle?.resume(absNow());
  }
  retry() { this.end = null; this.battle?.retry(absNow()); }
  /** Leaves the fight; the scene stays, calm. */
  quit() {
    this.battle = null; this.o = null; this.view = null; this.end = null; this.me.hidden = true;
    this.hud.show(false); this.inset.show(false); this.canvas.style.cursor = '';
  }

  private frame() {
    const p = performance.now(), ms = p - this.last, dt = Math.min(0.1, ms / 1000), now = absNow(); this.last = p;
    const b = this.battle, o = this.o;
    if (!b || !o) {
      if (!this.calm) return;
      const s = this.rest.poll(now, this.calm).at(-1);
      this.calm = { ...this.calm, now, sword: s ?? this.calm.sword, enemy: { ...this.calm.enemy, since: this.calm.enemy.since + dt * 1000 } };
      this.stage.render(this.calm, [], dt);
      return;
    }
    if (this.frames.push(ms) > 20000) this.frames.splice(0, 10000);
    for (const s of o.input.poll(now, b.view)) b.push(s);
    b.tick(now);
    const events = b.drain(), v = this.view = b.view;
    for (const e of events) {
      this.audio.onEvent(e, v.level);
      this.events.push({ ...e, t: Math.round(now - this.began), at: now });
      if (e.type === 'won' && o.input.kind !== 'bot') recordWin(v.level, starsOf(v.stats)); // at once: the page may be closed during the celebration
      if (e.type === 'won' || e.type === 'lost') this.end = { at: now + (e.type === 'won' ? WON : LOST), how: e.type };
    }
    if (this.events.length > 200) this.events.splice(0, this.events.length - 200);
    this.stage.render(v, events, dt);
    this.audio.update(v); this.hud.update(v, dt * 1000);
    if (o.input.kind === 'bot') this.inset.draw(v.sword, v.beat?.kind === 'cut' ? { dir: v.beat.dir } : v.beat?.kind === 'block' || v.beat?.kind === 'hold' ? { guard: v.beat.guard } : {});
    if (o.camera) this.picture(o.camera, v);
    this.out = o.input instanceof MouseInput && o.input.outside && v.state === 'fight' ? this.out + ms : 0;
    if (this.out > OUT) { this.out = 0; this.onPause(); }
    if (this.end && now >= this.end.at) { const { how } = this.end; this.end = null; this.onEnd(how, v); }
  }
  /** The player sees himself while he looks for his place. */
  private picture(cam: CameraInput, v: BattleView) {
    const on = v.state === 'intro' || v.why === 'missing' || v.why === 'close';
    if (on) cam.drawPicture(this.meG, 0, 0, this.me.width, this.me.height);
    this.me.hidden = !on;
  }
  /** Numbers for the tests. */
  info() { const { render, memory, programs } = this.stage.renderer.info; return { calls: render.calls, triangles: render.triangles, ratio: this.stage.renderer.getPixelRatio(), geometries: memory.geometries, textures: memory.textures, programs: programs?.length ?? 0, built: this.built }; }
}
