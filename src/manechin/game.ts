/**
 * Level 1, "the dummy that ran wild" (docs/MANECHIN.md), on the stage: its rules, picture, hud and sound, and what its life (src/comun/part-game.ts) does differently. Knows nothing about menus. Used by manechin.html (play.ts).
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordWin, type Stars } from '../comun/progress.ts';
import type { Level } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { Dummy } from './sim.ts';
import type { DummyEvent, DummyView, Part } from './types.ts';
import { DummyHud } from './ui/hud.ts';
import { DummyAudio } from './view/audio.ts';
import { DummyShow } from './view/stage.ts';

export interface DummyRun extends PartRun { /** the level this win counts for; without: nothing is kept (its own page) */ level?: Level; /** begins with this part */ part?: Part; /** ends after it */ only?: boolean; /** the slower tempo for a whole body; always on with the camera */ body?: boolean }
/** ms until the card comes: at the end he first wakes up, waves and lets the confetti fall. */
const WON = 4200, PIECE = 1000, LOST = 1500;

export class DummyGame extends PartGame<{ view: DummyView; event: DummyEvent; run: DummyRun; scene: PartScene; stage: DummyShow; hud: DummyHud; audio: DummyAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, { audio: () => new DummyAudio(), stage: () => new DummyShow(on), hud: (r, o) => { const hud = new DummyHud(r, o); hud.show(false); return hud; }, name: 'manechin', track: 'manechin', kept: 3000, playing: 'play' });
  }
  protected make(o: DummyRun, seed: number) { return new Dummy({ seed, part: o.part, only: o.only, body: !!o.camera || !!o.body }); }
  /** Behind the cards: the hall at dusk, and he turns his head, still asleep on his feet. */
  protected rest() { const c = new Dummy({ seed: 1 }); c.start(absNow()); this.calm = c.view; this.stage.reset(); }
  protected override drift(c: DummyView, now: number, dt: number) { c.now = now; c.time += dt; c.sceneSince = Math.min(20, c.sceneSince + dt); }
  protected clear() { this.stage.reset(); this.hud.reset(); }
  protected override entered(o: DummyRun) { this.stage.hero?.hand(o.hand); if (this.stage.robot) this.stage.robot.away = o.hand === 'left' ? -1.95 : -0.9; this.hud.keys = o.input.kind === 'keys'; }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }
  protected tellHud(e: DummyEvent, v: DummyView) { this.hud.onEvent(e, v); }
  protected drawHud(v: DummyView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record(o: DummyRun, v: DummyView) { if (o.level) recordWin(o.level, v.stats.stars as Stars); }
  protected delay(how: 'won' | 'lost', v: DummyView) { return how === 'lost' ? LOST : v.scene === 'friend' ? WON : PIECE; }
}
export default DummyGame;
