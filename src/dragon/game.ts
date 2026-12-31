/**
 * The game of ball with the dragon on the stage: its rules, stage, hud and sound, and what their life (src/comun/part-game.ts) does differently. Knows nothing about menus.
 * Used by dragon.html (play.ts) and as level 5 by joc.html (src/joc/parts.ts); made after src/garzi/guards.ts.
 */
import type { WebGLRenderer } from 'three';
import { recordWin } from '../comun/progress.ts';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import type { Level } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { SunGame } from './sim.ts';
import { LOST_MS, WON_MS } from './tuning.ts';
import type { SunEvent, SunGameView } from './types.ts';
import { SunHud } from './ui/hud.ts';
import { sunStars } from './ui/text.ts';
import { SunAudio } from './view/audio.ts';
import { SunShow } from './view/stage.ts';

export type Phase = SunGameView['phase'];
export interface SunRun extends PartRun { phase?: Phase; /** the slower tempo for somebody who plays with his body; always on with the camera */ body?: boolean; /** with it a victory is kept: stars and reward */ level?: Level }
interface Scene extends PartScene { phase?: Phase }
export class SunBallGame extends PartGame<{ view: SunGameView; event: SunEvent; run: SunRun; scene: Scene; stage: SunShow; hud: SunHud; audio: SunAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, {
      audio: () => new SunAudio(), stage: () => new SunShow(on), hud: (r, o) => { const hud = new SunHud(r, o); hud.show(false); return hud; },
      name: 'dragon', track: 'dragon', kept: 4000, playing: 'play', freesPointer: true, dropsAll: true,
    });
  }
  protected make(o: SunRun, seed: number) { return new SunGame({ seed, phase: o.phase, body: !!o.camera || !!o.body }); }

  /** The dragon waits behind the cards. */
  protected rest(o?: Scene) { const c = new SunGame({ seed: 1, phase: o?.phase ?? 0 }); c.start(absNow()); this.calm = c.view; this.stage.reset(); }
  protected clear() { this.stage.reset(); this.hud.reset(); }
  protected override entered(o: SunRun) { this.stage.hero?.hand(o.hand); }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }

  protected tellHud(e: SunEvent, v: SunGameView) { this.hud.onEvent(e, v); }
  protected drawHud(v: SunGameView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record(o: SunRun, v: SunGameView) { if (o.level) recordWin(o.level, sunStars(v.stats)); }
  protected delay(how: 'won' | 'lost') { return how === 'won' ? WON_MS : LOST_MS; }
}
