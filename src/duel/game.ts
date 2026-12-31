/**
 * The duel with the Sun Dragon on the stage: its rules, stage, hud and sound, and what their life (src/comun/part-game.ts) does differently. Knows nothing about menus.
 * Used by duel.html (play.ts); made after src/dragon/game.ts.
 */
import type { WebGLRenderer } from 'three';
import { recordWin } from '../comun/progress.ts';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import type { Level } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { Duel } from './sim.ts';
import { ARRIVE, LOST_MS, WON_MS } from './tuning.ts';
import type { Act, DuelEvent, DuelView } from './types.ts';
import { DuelHud } from './ui/hud.ts';
import { duelStars } from './ui/text.ts';
import { DuelAudio } from './view/audio.ts';
import { DuelShow } from './view/stage.ts';

export interface DuelRun extends PartRun { act?: Act; /** the slower tempo for somebody who plays with his body; always on with the camera */ body?: boolean; /** with it a victory is kept: stars and reward */ level?: Level }
interface Scene extends PartScene { act?: Act }
export class DuelPart extends PartGame<{ view: DuelView; event: DuelEvent; run: DuelRun; scene: Scene; stage: DuelShow; hud: DuelHud; audio: DuelAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, {
      audio: () => new DuelAudio(), stage: () => new DuelShow(on), hud: (r, o) => { const hud = new DuelHud(r, o); hud.show(false); return hud; },
      name: 'duel', track: 'dragon', kept: 4000, playing: 'play', freesPointer: true, dropsAll: true,
    });
  }
  protected make(o: DuelRun, seed: number) { return new Duel({ seed, act: o.act, body: !!o.camera || !!o.body }); }

  /** The dragon waits behind the cards: the rules run on until he has arrived and looks. */
  protected rest(o?: Scene) {
    const act = o?.act ?? 0, c = new Duel({ seed: 1, act }), t = absNow(); c.start(t);
    for (let ms = 100; ms <= ARRIVE[act] * 1000 + 100; ms += 100) c.tick(t + ms);
    this.calm = c.view; this.stage.reset();
  }
  protected clear() { this.stage.reset(); this.hud.reset(); }
  protected override entered(o: DuelRun) { this.stage.hero?.hand(o.hand); }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }

  protected tellHud(e: DuelEvent, v: DuelView) { this.hud.onEvent(e, v); }
  protected drawHud(v: DuelView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record(o: DuelRun, v: DuelView) { if (o.level) recordWin(o.level, duelStars(v.stats)); }
  protected delay(how: 'won' | 'lost') { return how === 'won' ? WON_MS : LOST_MS; }
}
