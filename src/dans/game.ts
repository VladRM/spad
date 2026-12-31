/**
 * The dance duel (docs/DANSUL.md) on the stage: its rules, stage, hud and sound, and what its life (src/comun/part-game.ts) does differently. Sibling of src/zbor/game.ts, same renderer: only one of the games is awake at a time. Used by dans.html (play.ts).
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordWin, type Stars } from '../comun/progress.ts';
import type { Level } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { Dance } from './sim.ts';
import type { DanceEvent, DanceView, Part } from './types.ts';
import { DanceHud } from './ui/hud.ts';
import { DanceAudio } from './view/audio.ts';
import { DanceShow } from './view/stage.ts';

export interface DanceRun extends PartRun { /** the level this win counts for; without: nothing is kept (its own page) */ level?: Level; /** begins with this part */ part?: Part; /** ends after it */ only?: boolean; /** slower, for somebody who plays with his body; always on with the camera */ body?: boolean }
interface Scene extends PartScene { part?: Part }
/** ms from the end to the card: he has to land in the hay first. */
const WON = 500, LOST = 2300;

export class DanceGamePart extends PartGame<{ view: DanceView; event: DanceEvent; run: DanceRun; scene: Scene; stage: DanceShow; hud: DanceHud; audio: DanceAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, { audio: () => new DanceAudio(), stage: () => new DanceShow(on), hud: (r, o) => { const hud = new DanceHud(r, o); hud.show(false); return hud; }, name: 'dance', track: 'dance', kept: 4000, playing: 'play', freesPointer: true, dropsAll: true });
  }
  protected make(o: DanceRun, seed: number) { return new Dance({ seed, part: o.part, only: o.only, body: !!o.camera || !!o.body }); }
  /** Behind the cards both rock on the spot. */
  protected rest(o?: Scene) { const c = new Dance({ seed: 1, part: o?.part ?? 0 }); c.start(absNow()); this.calm = c.view; this.calm.lamps = []; this.stage.resting = true; this.stage.reset(); }
  protected override drift(c: DanceView, now: number, dt: number) { c.now = now; c.time += dt; c.beat += dt * c.bpm / 60 * 0.8; }
  protected clear() { this.stage.resting = false; this.stage.reset(); this.hud.reset(); }
  protected override entered(o: DanceRun) { this.stage.hero?.hand(o.hand); this.hud.keys = o.input.kind === 'keys'; }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }
  protected tellHud(e: DanceEvent, v: DanceView) { this.hud.onEvent(e, v); }
  protected drawHud(v: DanceView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record(o: DanceRun, v: DanceView) { if (o.level) recordWin(o.level, v.stats.stars as Stars); }
  protected delay(how: 'won' | 'lost') { return how === 'lost' ? LOST : WON; }
}
export default DanceGamePart;
