/**
 * The fight of level 5, "the dragon of the sun" (docs/ZORI.md), on the stage: its rules, picture, hud and sound, and what its life (src/comun/part-game.ts) does differently. Knows nothing about menus. Used by zori.html (play.ts).
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordWin, type Stars } from '../comun/progress.ts';
import type { Level } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { Dawn } from './sim.ts';
import type { DawnEvent, DawnView, Part } from './types.ts';
import { DawnHud } from './ui/hud.ts';
import { DawnAudio } from './view/audio.ts';
import { DawnShow } from './view/stage.ts';

export interface DawnRun extends PartRun { /** the level this win counts for; without: nothing is kept (its own page) */ level?: Level; /** begins with this part */ part?: Part; /** ends after it */ only?: boolean; /** the slower tempo for a whole body; always on with the camera */ body?: boolean }
/** ms until the card comes: at the end it is morning first, and he looks back at us. */
const WON = 4600, PIECE = 1200, LOST = 1500;

export class DawnGame extends PartGame<{ view: DawnView; event: DawnEvent; run: DawnRun; scene: PartScene; stage: DawnShow; hud: DawnHud; audio: DawnAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, { audio: () => new DawnAudio(), stage: () => new DawnShow(on), hud: (r, o) => { const hud = new DawnHud(r, o); hud.show(false); return hud; }, name: 'zori', track: 'zori', kept: 3000, playing: 'play' });
  }
  protected make(o: DawnRun, seed: number) { return new Dawn({ seed, part: o.part, only: o.only, body: !!o.camera || !!o.body }); }
  /** Behind the cards: the bridge at dusk, and he hangs over it on slow wings. */
  protected rest() { const c = new Dawn({ seed: 1 }); c.start(absNow()); this.calm = c.view; this.stage.reset(); }
  protected override drift(c: DawnView, now: number, dt: number) { c.now = now; c.time += dt; c.sceneSince = Math.min(2.4, c.sceneSince + dt); }
  protected clear() { this.stage.reset(); this.hud.reset(); }
  protected override entered(o: DawnRun) { this.stage.hero?.hand(o.hand); this.hud.keys = o.input.kind === 'keys'; }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }
  protected tellHud(e: DawnEvent, v: DawnView) { this.hud.onEvent(e, v); }
  protected drawHud(v: DawnView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record(o: DawnRun, v: DawnView) { if (o.level) recordWin(o.level, v.stats.stars as Stars); }
  protected delay(how: 'won' | 'lost', v: DawnView) { return how === 'lost' ? LOST : v.scene === 'friend' ? WON : PIECE; }
}
export default DawnGame;
