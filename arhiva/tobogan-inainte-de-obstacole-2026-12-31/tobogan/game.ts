/**
 * The water slide (docs/TOBOGAN.md) on the stage: its rules, stage, hud and sound, and what its life (src/comun/part-game.ts) does differently. Sibling of src/cascada/game.ts, same renderer: only one of the games is awake at a time. Knows nothing about menus.
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordWin, type Stars } from '../comun/progress.ts';
import type { Level } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { Slide } from './sim.ts';
import type { SlideEvent, SlideView, Part } from './types.ts';
import { SlideHud } from './ui/hud.ts';
import { SlideAudio } from './view/audio.ts';
import { SlideShow } from './view/stage.ts';

export interface SlideRun extends PartRun { /** the level this win counts for; without: nothing is kept (its own page) */ level?: Level; /** begins with this part */ part?: Part; /** ends after it */ only?: boolean; /** the slower tempo for somebody who plays with his body; always on with the camera */ body?: boolean }
/** `part`: where he stands behind the cards. */
interface Scene extends PartScene { part?: Part }
/** ms from the end to the card: the last scene has already been seen when the rules say `won`. */
const WON = 700, LOST = 1700;

export class SlideGame extends PartGame<{ view: SlideView; event: SlideEvent; run: SlideRun; scene: Scene; stage: SlideShow; hud: SlideHud; audio: SlideAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, {
      audio: () => new SlideAudio(), stage: () => new SlideShow(on), hud: (r, o) => { const hud = new SlideHud(r, o); hud.show(false); return hud; },
      name: 'tobogan', track: 'cascade', kept: 4000, playing: 'play', freesPointer: true, dropsAll: true,
    });
  }
  protected make(o: SlideRun, seed: number) { return new Slide({ seed, part: o.part, only: o.only, body: !!o.camera || !!o.body }); }
  /** Behind the cards he slides on for ever and nothing comes at him. */
  protected rest(o?: Scene) { const c = new Slide({ seed: 1, part: o?.part ?? 0 }); c.start(absNow()); c.drain(); this.calm = c.view; this.stage.reset(); }
  protected override drift(c: SlideView, now: number, dt: number) { c.now = now; c.time += dt; if (c.end === Infinity) c.run += c.speed * dt; const w = c.crab; w.since += dt; w.x = Math.sin(c.time * 0.9) * 0.9; if (w.act === 'laugh' && w.since > 1.6) { w.act = 'slide'; w.since = 0; } }
  protected clear() { this.stage.reset(); this.hud.reset(); }
  /** The hints name the key, or with a body the move. */
  protected override entered(o: SlideRun) { this.stage.hero?.hand(o.hand); this.hud.keys = o.input.kind === 'keys'; }
  protected override again() { this.stage.reset(); this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }
  protected tellHud(e: SlideEvent, v: SlideView) { this.hud.onEvent(e, v); }
  protected drawHud(v: SlideView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record(o: SlideRun, v: SlideView) { if (o.level) recordWin(o.level, v.stats.stars as Stars); }
  protected delay(how: 'won' | 'lost') { return how === 'lost' ? LOST : WON; }
}
export default SlideGame;
