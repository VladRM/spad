/**
 * The emerald crab (docs/CASCADA.md) on the stage: its rules, stage, hud and sound, and what its life (src/comun/part-game.ts) does differently. Sibling of src/zbor/game.ts, same renderer: only one of the games is awake at a time. Knows nothing about menus.
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordWin, type Stars } from '../comun/progress.ts';
import type { Level } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { Cascade } from './sim.ts';
import type { CascadeEvent, CascadeView, Part } from './types.ts';
import { CascadeHud } from './ui/hud.ts';
import { CascadeAudio } from './view/audio.ts';
import { CascadeShow } from './view/stage.ts';

export interface CascadeRun extends PartRun { /** the level this win counts for; without: nothing is kept (its own page) */ level?: Level; /** begins with this part */ part?: Part; /** ends after it */ only?: boolean; /** the slower tempo for somebody who plays with his body; always on with the camera */ body?: boolean }
/** `part`: where he stands behind the cards. */
interface Scene extends PartScene { part?: Part }
/** ms from the end to the card: the last scene has already been seen when the rules say `won`. */
const WON = 700, LOST = 1700;

export class CascadeGame extends PartGame<{ view: CascadeView; event: CascadeEvent; run: CascadeRun; scene: Scene; stage: CascadeShow; hud: CascadeHud; audio: CascadeAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, {
      audio: () => new CascadeAudio(), stage: () => new CascadeShow(on), hud: (r, o) => { const hud = new CascadeHud(r, o); hud.show(false); return hud; },
      name: 'cascade', track: 'cascade', kept: 4000, playing: 'play', freesPointer: true, dropsAll: true,
    });
  }
  protected make(o: CascadeRun, seed: number) { return new Cascade({ seed, part: o.part, only: o.only, body: !!o.camera || !!o.body }); }
  /** Behind the cards he stands at the foot of the fall and only the water moves. */
  protected rest(o?: Scene) { const c = new Cascade({ seed: 1, part: o?.part ?? 0 }); c.start(absNow()); c.drain(); this.calm = c.view; this.stage.reset(); }
  protected override drift(c: CascadeView, now: number, dt: number) { c.now = now; c.time += dt; }
  protected clear() { this.stage.reset(); this.hud.reset(); }
  /** The hints name the key, or with a body the move. */
  protected override entered(o: CascadeRun) { this.stage.hero?.hand(o.hand); this.hud.keys = o.input.kind === 'keys'; }
  protected override again() { this.stage.reset(); this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }
  protected tellHud(e: CascadeEvent, v: CascadeView) { this.hud.onEvent(e, v); }
  protected drawHud(v: CascadeView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record(o: CascadeRun, v: CascadeView) { if (o.level) recordWin(o.level, v.stats.stars as Stars); }
  protected delay(how: 'won' | 'lost') { return how === 'lost' ? LOST : WON; }
}
export default CascadeGame;
