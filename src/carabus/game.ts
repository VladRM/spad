/**
 * The fight of level 3, "the stubborn beetle" (docs/CARABUS.md), on the stage: its rules, picture, hud and sound, and what its life (src/comun/part-game.ts) does differently. Knows nothing about menus. Used by carabus.html (play.ts).
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordWin, type Stars } from '../comun/progress.ts';
import type { Level } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { Beetle } from './sim.ts';
import type { BeetleEvent, BeetleView, Round } from './types.ts';
import { BeetleHud } from './ui/hud.ts';
import { BeetleAudio } from './view/audio.ts';
import { BeetleShow } from './view/stage.ts';

export interface BeetleRun extends PartRun { /** the level this win counts for; without: nothing is kept (its own page) */ level?: Level; /** begins with this round */ part?: Round; /** ends after it */ only?: boolean; /** the slower tempo for a whole body; always on with the camera */ body?: boolean }
/** ms until the card comes: at the end the hero first dances with his new horns under the fireworks. */
const WON = 3600, PIECE = 1000, LOST = 1500;

export class BeetleGame extends PartGame<{ view: BeetleView; event: BeetleEvent; run: BeetleRun; scene: PartScene; stage: BeetleShow; hud: BeetleHud; audio: BeetleAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, { audio: () => new BeetleAudio(), stage: () => new BeetleShow(on), hud: (r, o) => { const hud = new BeetleHud(r, o); hud.show(false); return hud; }, name: 'carabus', track: 'carabus', kept: 3000, playing: 'play' });
  }
  protected make(o: BeetleRun, seed: number) { return new Beetle({ seed, round: o.part, only: o.only, body: !!o.camera || !!o.body }); }
  /** Behind the cards: the gate at dusk, the hero still on one knee, the beetle in the air with fright. */
  protected rest() { const c = new Beetle({ seed: 1 }); c.start(absNow()); this.calm = c.view; this.stage.reset(); }
  protected override drift(c: BeetleView, now: number, dt: number) { c.now = now; c.time += dt; c.sceneSince = Math.min(20, c.sceneSince + dt); }
  protected clear() { this.stage.reset(); this.hud.reset(); }
  protected override entered(o: BeetleRun) { this.stage.hero?.hand(o.hand); this.hud.keys = o.input.kind === 'keys'; }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }
  protected tellHud(e: BeetleEvent, v: BeetleView) { this.hud.onEvent(e, v); }
  protected drawHud(v: BeetleView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record(o: BeetleRun, v: BeetleView) { if (o.level) recordWin(o.level, v.stats.stars as Stars); }
  protected delay(how: 'won' | 'lost', v: BeetleView) { return how === 'lost' ? LOST : v.scene === 'friend' ? WON : PIECE; }
}
export default BeetleGame;
