/**
 * Spinarea on the stage: its rules, stage, hud and sound, and what its life (src/comun/part-game.ts) does differently. Same renderer as src/act/act.ts:
 * only one of the games is awake at a time. Knows nothing about menus.
 */
import type { WebGLRenderer } from 'three';
import { PartGame, slide, type PartRun, type PartScene } from '../comun/part-game.ts';
import { fakeTitan } from './fake.ts';
import { Titan } from './sim/sim.ts';
import type { Part, TitanEvent, TitanView } from './types.ts';
import { TitanHud } from './ui/hud.ts';
import { TitanAudio } from './view/audio.ts';
import { TitanStage } from './view/stage.ts';

export interface TitanRun extends PartRun { part?: Part }
/** ms from the end to the card. */
const WON = 3200, LOST = 1700;

export class TitanGame extends PartGame<{ view: TitanView; event: TitanEvent; run: TitanRun; scene: PartScene; stage: TitanStage; hud: TitanHud; audio: TitanAudio }> {
  constructor(root: HTMLElement, renderer: WebGLRenderer) {
    super(root, {
      audio: () => new TitanAudio(), stage: () => new TitanStage(renderer), hud: (r, o) => { const hud = new TitanHud(r, o); hud.show(false); return hud; },
      name: 'titan', track: 'titan', kept: 400, playing: 'play',
    });
  }
  protected make(o: TitanRun, seed: number) { return new Titan({ seed, hand: o.hand, part: o.part }); }

  protected rest() { this.calm = fakeTitan({ heat: 0.1, storm: { sky: 0.3 } }); this.clear(); }
  /** The giant walks on, slowly. */
  protected override drift(c: TitanView, now: number, dt: number) { c.now = now; c.time += dt; c.stride = (c.time / 6) % 1; c.hero.since += dt; }
  protected clear() { this.stage.fx.reset(); this.stage.view.snap(); }
  protected shift(on: boolean) { slide(this.canvas, this.stage.view.camera, on); }
  protected release() { this.stage.view.camera.clearViewOffset(); }
  protected override resized() { if (this.awake) { this.stage.resize(); this.aside(this.moved); } }

  protected tellHud(e: TitanEvent) { this.hud.onEvent(e); }
  protected drawHud(v: TitanView, dt: number) { this.hud.update(v, dt); }
  protected delay(how: 'won' | 'lost') { return how === 'won' ? WON : LOST; }
}
