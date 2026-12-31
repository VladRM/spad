/**
 * The fight with the scorpion on the stage: its rules, stage, hud and sound, and what its life (src/comun/part-game.ts) does differently. Sibling of src/joc/game.ts; knows nothing about menus.
 * It draws with the renderer (and the canvas) of that Game. Only one of the two is awake: whoever is asked to prepare a level takes over the picture loop.
 *   const act = new ActGame(root, game.stage.renderer);
 *   game.sleep(); await act.prepare({ rewards, hand }); act.begin({ input, level, … });      … act.quit();   act.sleep(); game.wake();
 */
import type { WebGLRenderer } from 'three';
import { PartGame, slide, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordWin } from '../comun/progress.ts';
import type { Level } from '../joc/types.ts';
import { fakeView } from './fake.ts';
import { Fight } from './sim/sim.ts';
import type { ActEvent, ActView, Intent } from './types.ts';
import { ActHud } from './ui/hud.ts';
import { actStars } from './ui/text.ts';
import { ActAudio } from './view/audio.ts';
import { ActStage } from './view/stage.ts';

export interface ActFight extends PartRun { level: Level; phase?: 0 | 1 | 2 }
/** ms from the end of the fight to the card. */
const WON = 1900, LOST = 1700;
/** ms from the last blow to the word and the fanfare of the victory: he has just hit the floor. The rules end the fight later, in slow motion. */
const CHEER = 1500;

export class ActGame extends PartGame<{ view: ActView; event: ActEvent; run: ActFight; scene: PartScene; stage: ActStage; hud: ActHud; audio: ActAudio }> {
  private fell = 0; private cheered = false;

  constructor(root: HTMLElement, renderer: WebGLRenderer) {
    super(root, { audio: () => new ActAudio(), stage: () => new ActStage(renderer), hud: (r, o) => new ActHud(r, o), name: 'act', track: 'fight', kept: 400, playing: 'fight', lateEye: true });
  }
  protected make(o: ActFight, seed: number) { return new Fight({ seed, hand: o.hand, phase: o.phase }); }
  /** Nobody waits for it, and the progress stays with whoever does wait for the scene. */
  override preload(o: PartScene) { if (!this.built && !this.loading) void this.load(o); return Promise.resolve(); }

  /** The scorpion waits, the hero stands ready, the weather goes on. */
  protected rest() {
    this.calm = fakeView({ boss: { yaw: 0.32 }, hero: { theta: -0.1, epic: { charge: 0, ready: false, raised: 0 } }, heat: 0.12 });
    this.clear();
  }
  protected override drift(c: ActView, now: number, dt: number) { c.now = now; c.time += dt; c.boss.since += dt; c.hero.since += dt; }
  protected clear() { const { stage } = this; stage.fx.reset(); stage.view.snap(); stage.arena?.react?.({ type: 'retry' }); stage.arena?.react?.({ type: 'phase', index: 0 }); }
  protected shift(on: boolean) { slide(this.canvas, this.stage.view.camera, on); }
  protected release() { this.stage.view.camera.clearViewOffset(); }
  /** The stage is told even while it sleeps. */
  protected override resized() { this.stage.resize(); if (this.awake) this.aside(this.moved); }

  /** Here a raised sword does not count by itself. */
  protected override seen(i: Intent) { return !!(i.sword?.ok || i.shield || i.trouble); }
  /** The victory is called while the enemy falls; the last blow keeps its own word. */
  protected override ticked(v: ActView, now: number) {
    if (v.boss.act !== 'defeated') { this.fell = 0; this.cheered = false; } else if (!this.fell) this.fell = now; else if (!this.cheered && now - this.fell >= CHEER) this.cheer(v);
  }
  protected override tell(e: ActEvent, v: ActView) { if (e.type !== 'won') super.tell(e, v); else if (!this.cheered) this.cheer(v); }
  private cheer(v: ActView) { this.cheered = true; super.tell({ type: 'won' }, v); }
  protected tellHud(e: ActEvent, v: ActView) { if (e.type !== 'epic' || v.boss.act !== 'final') this.hud.onEvent(e); }
  protected drawHud(v: ActView, dt: number) { this.hud.update(v, dt); }
  protected override record(o: ActFight, v: ActView) { recordWin(o.level, actStars(v.stats)); }
  protected delay(how: 'won' | 'lost') { return how === 'won' ? WON : LOST; }
}
