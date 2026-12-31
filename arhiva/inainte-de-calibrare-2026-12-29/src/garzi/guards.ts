/**
 * The duels with the guards on the stage: their rules, stage, hud and sound, and what their life (src/comun/part-game.ts) does differently. Same renderer as src/act/act.ts:
 * only one of the games is awake at a time. Knows nothing about menus. Used by joc.html (level 4, before the scorpion) and by garzi.html (play.ts).
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordGuards } from '../comun/progress.ts';
import { absNow } from '../track/types.ts';
import { Guards } from './sim.ts';
import type { GuardsEvent, GuardsView } from './types.ts';
import { GuardsHud } from './ui/hud.ts';
import { GuardsAudio } from './view/audio.ts';
import { GuardsShow } from './view/stage.ts';

export type Round = GuardsView['round'];
export interface GuardsRun extends PartRun { round?: Round; /** the slower tempo for somebody who plays with his body; always on with the camera */ body?: boolean }
/** `round`: who stands there. */
interface Scene extends PartScene { round?: Round }
/** ms from the end to the card. */
const WON = 3400, LOST = 1700;

export class GuardsGame extends PartGame<{ view: GuardsView; event: GuardsEvent; run: GuardsRun; scene: Scene; stage: GuardsShow; hud: GuardsHud; audio: GuardsAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, {
      audio: () => new GuardsAudio(), stage: () => new GuardsShow(on), hud: (r, o) => { const hud = new GuardsHud(r, o); hud.show(false); return hud; },
      name: 'guards', track: 'guards', kept: 4000, playing: 'play', freesPointer: true, dropsAll: true,
    });
  }
  protected make(o: GuardsRun, seed: number) { return new Guards({ seed, round: o.round, body: !!o.camera || !!o.body }); }

  /** The guard waits at his gate. No drift(): the time of his view stands still. */
  protected rest(o?: Scene) { const c = new Guards({ seed: 1, round: o?.round ?? 0 }); c.start(absNow()); this.calm = c.view; this.stage.reset(); }
  protected clear() { this.stage.reset(); this.hud.reset(); }
  protected override entered(o: GuardsRun) { this.stage.hero?.hand(o.hand); }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }

  protected tellHud(e: GuardsEvent, v: GuardsView) { this.hud.onEvent(e, v); }
  protected drawHud(v: GuardsView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record() { recordGuards(); }
  protected delay(how: 'won' | 'lost') { return how === 'won' ? WON : LOST; }
}
