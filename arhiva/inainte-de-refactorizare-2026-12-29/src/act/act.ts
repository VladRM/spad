/**
 * One action fight on the stage, from the first picture to the last: input -> rules -> picture, sound and words. Sibling of src/joc/game.ts; knows nothing about menus.
 * It draws with the renderer (and the canvas) of that Game. Only one of the two is awake: whoever is asked to prepare a level takes over the picture loop.
 *   const act = new ActGame(root, game.stage.renderer);
 *   game.sleep(); await act.prepare({ rewards, hand }); act.begin({ input, level, … });      … act.quit();   act.sleep(); game.wake();
 */
import { h } from '../joc/ui/dom.ts';
import { recordWin } from '../joc/ui/progress.ts';
import { tt } from '../joc/ui/text.ts';
import type { Level } from '../joc/types.ts';
import { absNow, type Hand } from '../track/types.ts';
import type { WebGLRenderer } from 'three';
import { fakeView } from './fake.ts';
import type { ActCamera } from './input/camera.ts';
import { Fight } from './sim/sim.ts';
import type { ActEvent, ActInput, ActView, Intent } from './types.ts';
import { ActHud } from './ui/hud.ts';
import { ActInset } from './ui/inset.ts';
import { actStars } from './ui/text.ts';
import { ActAudio } from './view/audio.ts';
import { ActStage } from './view/stage.ts';

export interface ActFight { input: ActInput; hand: Hand; level: Level; phase?: 0 | 1 | 2; seed?: number; /** picture of the player */ camera?: ActCamera }
/** ms from the end of the fight to the card. */
const WON = 1900, LOST = 1700;
/** ms from the last blow to the word and the fanfare of the victory: he has just hit the floor. The rules end the fight later, in slow motion. */
const CHEER = 1500;
/** ms: the sword not seen before it is said; a camera silent for this long will not come back alone. */
const BLIND = 4000, SILENT = 8000;

export class ActGame {
  readonly stage: ActStage; readonly audio = new ActAudio(); readonly hud: ActHud; readonly inset: ActInset;
  /** One object, written again for every picture. */
  view: ActView | null = null;
  /** The last 400, `t` = ms since the fight began. */
  events: (ActEvent & { t: number; at: number })[] = [];
  /** Length of the last pictures of the fight, ms. */
  frames: number[] = [];
  /** The picture loop belongs to this game. */
  awake = false;
  /** Something opaque lies over the scene (the player looks for his place): nothing is drawn and the input is left alone. */
  covered = false;
  onEnd: (how: 'won' | 'lost', view: ActView) => void = () => {};
  onPause: () => void = () => {};
  onSay: (who: 'helper' | 'enemy', text: { ro: string; en: string }) => void = () => {}; onHush: () => void = () => {};
  /** No pictures from the camera for a long time. */
  onSilent: () => void = () => {};
  private readonly canvas: HTMLCanvasElement; private readonly renderer: WebGLRenderer;
  private readonly me = h('canvas', 'j-me'); private readonly meG = this.me.getContext('2d')!;
  private readonly eye = h('canvas'); private readonly blindTitle = h('b'); private readonly blindSub = h('span'); private readonly blindEl = h('div', 'k-plate j-blind', this.eye, this.blindTitle, this.blindSub); private readonly over = h('div', 'k j-hud', this.blindEl);
  private fight: Fight | null = null; private o: ActFight | null = null; private calm: ActView | null = null;
  private built = false; private loading: Promise<void> | null = null; private progress?: (k: number) => void; private share = 0; private job = 0; private last = 0; private began = 0; private blind = 0; private silent = 0; private moved = false;
  private fell = 0; private cheered = false;
  private end: { at: number; how: 'won' | 'lost' } | null = null;

  constructor(root: HTMLElement, renderer: WebGLRenderer) {
    this.renderer = renderer; this.canvas = renderer.domElement;
    this.stage = new ActStage(renderer); this.stage.onLost = () => { if (this.awake) this.onPause(); };
    this.hud = new ActHud(root, { onPause: () => this.onPause() }); this.inset = new ActInset(root);
    this.me.width = this.eye.width = 320; this.me.height = this.eye.height = 240; this.me.hidden = true; this.over.hidden = true; root.append(this.me, this.over);
    addEventListener('resize', () => { this.stage.resize(); if (this.awake) this.aside(this.moved); });
    if (navigator.userActivation?.hasBeenActive) this.audio.unlock();
  }

  /** Takes over the picture and shows the scene calm behind the cards. False when something newer was asked for meanwhile. */
  async prepare(o: { rewards: string[]; hand: Hand; onProgress?: (k: number) => void }): Promise<boolean> {
    const job = ++this.job;
    if (!this.awake) { this.awake = true; this.canvas.classList.remove('on'); this.last = performance.now(); this.stage.wake(); this.renderer.setAnimationLoop(() => this.frame()); }
    if (!this.built) {
      // One loading for all who ask meanwhile: whoever starts the fight before it is over must not begin it anew.
      this.progress = o.onProgress; o.onProgress?.(this.share);
      await this.load(o); if (job !== this.job) return false;
    } else o.onProgress?.(1);
    this.stage.hero?.wear(o.rewards); this.stage.hero?.hand(o.hand);
    if (!this.fight) this.rest();
    this.aside(this.moved); this.canvas.classList.add('on');
    return true;
  }
  private load(o: { rewards: string[]; hand: Hand }) { return this.loading ??= this.stage.load({ ...o, onProgress: (k) => { this.share = k; this.progress?.(k); } }).then(() => { this.built = true; }).finally(() => { this.loading = null; }); }
  /** Builds the scene while another game still has the picture, so that prepare() finds it ready. */
  preload(o: { rewards: string[]; hand: Hand }) { if (!this.built && !this.loading) void this.load(o); }
  /** Gives the picture back. The models stay in memory: coming back is immediate. */
  sleep() { this.quit(); this.job++; this.awake = false; this.renderer.setAnimationLoop(null); this.stage.view.camera.clearViewOffset(); }
  /** Moves the scene to the right, to leave room for the menu. */
  aside(on: boolean) {
    this.moved = on;
    const w = this.canvas.clientWidth || innerWidth, hh = this.canvas.clientHeight || innerHeight, c = this.stage.view.camera;
    if (on && w > hh) c.setViewOffset(w, hh, -w * 0.21, 0, w, hh); else c.clearViewOffset();
  }
  /** The scorpion waits, the hero stands ready, the weather goes on. */
  private rest() {
    this.calm = fakeView({ boss: { yaw: 0.32 }, hero: { theta: -0.1, epic: { charge: 0, ready: false, raised: 0 } }, heat: 0.12 });
    this.fresh();
  }
  private fresh() { const { stage } = this; stage.fx.reset(); stage.view.snap(); stage.arena?.react?.({ type: 'retry' }); stage.arena?.react?.({ type: 'phase', index: 0 }); }

  begin(o: ActFight) {
    if (!this.built) throw new Error('prepare() first');
    this.quit(); this.aside(false); this.o = o; this.events = []; this.frames = []; this.blind = this.silent = 0; this.seenAt = absNow(); this.fresh();
    const now = absNow(), f = this.fight = new Fight({ seed: o.seed ?? Math.floor(Math.random() * 1e9), hand: o.hand, phase: o.phase });
    f.start(now); o.input.poll(now, f.view);                    // what came in before does not count
    this.began = now; this.view = f.view;
    this.hud.hand = this.inset.hand = o.hand; this.hud.show(true); this.inset.show(o.input.kind === 'bot'); this.over.hidden = !o.camera;
    this.canvas.style.cursor = o.input.kind === 'keys' ? 'none' : '';
    this.audio.setMusic('fight');
  }
  get fighting() { return !!this.fight && !this.end && this.view?.state !== 'won' && this.view?.state !== 'lost'; }
  pause() { if (this.fighting) { this.fight!.pause(absNow(), 'user'); this.onHush(); } }
  resume() { this.silent = 0; if (this.o?.camera) this.o.input.poll(absNow(), this.fight!.view); this.fight?.resume(absNow()); }
  retry() { this.end = null; this.fight?.retry(absNow()); }
  /** Leaves the fight; the scene stays, calm. */
  quit() {
    if (this.fight) { this.audio.setMusic(null); this.fight = null; this.rest(); }
    this.o = null; this.view = null; this.end = null; this.covered = false; this.me.hidden = this.over.hidden = true;
    this.hud.show(false); this.inset.show(false); this.canvas.style.cursor = '';
  }

  private frame() {
    const p = performance.now(), ms = p - this.last, dt = Math.min(0.1, ms / 1000), now = absNow(); this.last = p;
    const f = this.fight, o = this.o, v = f?.view;
    if (!this.built) return;
    if (!f || !o || !v) {
      const c = this.calm; if (!c || this.covered) return;
      c.now = now; c.time += dt; c.boss.since += dt; c.hero.since += dt; this.stage.render(c, NONE, dt);
      return;
    }
    if (this.covered) return;
    if (this.frames.push(ms) > 20000) this.frames.splice(0, 10000);
    let i: Intent | null = null;
    for (i of o.input.poll(now, v)) { f.push(i); if (o.input.kind === 'bot') this.inset.push(i); this.look(i); }
    f.tick(now);
    const events = f.drain();
    // The victory is called while the enemy falls; the last blow keeps its own word.
    if (v.boss.act !== 'defeated') { this.fell = 0; this.cheered = false; } else if (!this.fell) this.fell = now; else if (!this.cheered && now - this.fell >= CHEER) this.cheer(v);
    for (const e of events) {
      if (e.type === 'won') { if (!this.cheered) this.cheer(v); } else { this.audio.onEvent(e, v); if (e.type !== 'epic' || v.boss.act !== 'final') this.hud.onEvent(e); }
      this.events.push({ ...e, t: Math.round(now - this.began), at: now });
      if (e.type === 'say') this.onSay(e.who, e.text);
      if (e.type === 'won' && o.input.kind !== 'bot') recordWin(o.level, actStars(v.stats)); // at once: the page may be closed during the celebration
      if (e.type === 'won' || e.type === 'lost') this.end = { at: now + (e.type === 'won' ? WON : LOST), how: e.type };
    }
    if (this.events.length > 400) this.events.splice(0, this.events.length - 400);
    this.stage.render(v, events, dt);
    this.audio.update(v, dt); this.hud.update(v, dt);
    if (o.input.kind === 'bot') this.inset.draw(i, dt);
    if (o.camera) this.picture(o.camera, v, now, ms);
    if (this.end && now >= this.end.at) { const { how } = this.end; this.end = null; this.onEnd(how, v); }
  }
  private cheer(v: ActView) { this.cheered = true; this.audio.onEvent({ type: 'won' }, v); this.hud.onEvent({ type: 'won' }); }
  // ───────────────────────── the player before the camera
  private seenAt = 0;
  /** Is the sword seen? Behind crossed arms and in quick swings it need not be. */
  private look(i: Intent) { if (i.sword?.ok || i.shield || i.trouble) this.seenAt = i.t; }
  private picture(cam: ActCamera, v: ActView, now: number, ms: number) {
    const lost = v.why === 'missing' || v.why === 'close', age = cam.last ? now - cam.last.capture : 0;
    if (lost) cam.drawPicture(this.meG, 0, 0, this.me.width, this.me.height);
    this.me.hidden = !lost;
    this.silent = age > 900 ? this.silent + ms : 0;
    if (this.silent > SILENT) { this.silent = 0; this.onSilent(); return; }
    this.blind = v.state === 'fight' && now - this.seenAt > BLIND ? this.blind + ms : 0;
    if (this.blind > 0) {
      cam.drawPicture(this.eye.getContext('2d')!, 0, 0, this.eye.width, this.eye.height);
      const a = tt('blind.title'), b = tt('blind.sub'); if (this.blindTitle.textContent !== a) { this.blindTitle.textContent = a; this.blindSub.textContent = b; }
    }
    this.blindEl.classList.toggle('on', this.blind > 0);
  }
  /** Numbers for the tests. */
  info() { const { render, memory, programs } = this.renderer.info; return { calls: render.calls, triangles: render.triangles, ratio: this.renderer.getPixelRatio(), gpu: this.stage.cost.gpu, geometries: memory.geometries, textures: memory.textures, programs: programs?.length ?? 0, sources: this.audio.live, built: this.built ? 'act' : '' }; }
}
const NONE: readonly ActEvent[] = [];
