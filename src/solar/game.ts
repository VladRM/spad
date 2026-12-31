/** The fight with the Sun Dragon on the stage (docs/SOLAR.md): its rules, stage, hud and sound; its life is src/comun/part-game.ts. Sibling of src/act/act.ts; knows nothing about menus. */
import type { WebGLRenderer } from 'three';
import { PartGame, slide, type PartRun, type PartScene } from '../comun/part-game.ts';
import { fakeView } from './fake.ts';
import { Fight } from './sim/sim.ts';
import type { Intent } from '../act/types.ts';
import { recordWin } from '../comun/progress.ts';
import type { Level } from '../joc/types.ts';
import type { SolarEvent, SolarView } from './types.ts';
import { SolarHud } from './ui/hud.ts';
import { solarStars } from './ui/text.ts';
import { SolarAudio } from './view/audio.ts';
import { SolarStage } from './view/stage.ts';

/** `level`: in joc.html, for the reward; without it (solar.html) nothing is kept. */
export interface SolarFight extends PartRun { phase?: 0 | 1 | 2; level?: Level }
/** ms from the end of the fight to the card. */
const WON = 1900, LOST = 1700;
/** ms from the last blow to the word and the fanfare of the victory: he has just hit the floor. The rules end the fight later, in slow motion. */
const CHEER = 1500;

export class SolarGame extends PartGame<{ view: SolarView; event: SolarEvent; run: SolarFight; scene: PartScene; stage: SolarStage; hud: SolarHud; audio: SolarAudio }> {
  private fell = 0; private cheered = false;

  constructor(root: HTMLElement, renderer: WebGLRenderer) {
    super(root, { audio: () => new SolarAudio(), stage: () => new SolarStage(renderer), hud: (r, o) => new SolarHud(r, o), name: 'solar', track: 'fight', kept: 400, playing: 'fight', lateEye: true });
  }
  protected make(o: SolarFight, seed: number) { return new Fight({ seed, hand: o.hand, phase: o.phase }); }

  /** The dragon waits, the hero stands ready, the weather goes on. */
  protected rest() {
    this.calm = fakeView({ boss: { yaw: 0.32 }, hero: { theta: -0.1, epic: { charge: 0, ready: false, raised: 0 } }, heat: 0.12 });
    this.clear();
  }
  protected override drift(c: SolarView, now: number, dt: number) { c.now = now; c.time += dt; c.boss.since += dt; c.hero.since += dt; }
  protected clear() { this.stage.reset(); }
  protected shift(on: boolean) { slide(this.canvas, this.stage.view.camera, on); }
  protected release() { this.stage.view.camera.clearViewOffset(); }
  /** The stage is told even while it sleeps. */
  protected override resized() { this.stage.resize(); if (this.awake) this.aside(this.moved); }

  /** Here a raised sword does not count by itself. */
  protected override seen(i: Intent) { return !!(i.sword?.ok || i.shield || i.trouble); }
  /** The victory is called while the enemy falls; the last blow keeps its own word. */
  protected override ticked(v: SolarView, now: number) {
    if (v.boss.act !== 'defeated') { this.fell = 0; this.cheered = false; } else if (!this.fell) this.fell = now; else if (!this.cheered && now - this.fell >= CHEER) this.cheer(v);
  }
  protected override tell(e: SolarEvent, v: SolarView) { if (e.type !== 'won') super.tell(e, v); else if (!this.cheered) this.cheer(v); }
  private cheer(v: SolarView) { this.cheered = true; super.tell({ type: 'won' }, v); }
  protected tellHud(e: SolarEvent, v: SolarView) { if (e.type !== 'epic' || v.boss.act !== 'final') this.hud.onEvent(e); }
  protected drawHud(v: SolarView, dt: number) { this.hud.update(v, dt); }
  protected override record(o: SolarFight, v: SolarView) { if (o.level) recordWin(o.level, solarStars(v.stats)); }
  protected delay(how: 'won' | 'lost') { return how === 'won' ? WON : LOST; }
}
