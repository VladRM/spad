/**
 * The way to the city gate (docs/PUNTE.md) on the stage: its rules, stage, hud and sound, and what its life (src/comun/part-game.ts) does differently. Sibling of src/tobogan/game.ts, same renderer: only one of the games is awake at a time. Knows nothing about menus.
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordWin, type Stars } from '../comun/progress.ts';
import type { Level } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { Bridge } from './sim.ts';
import type { BridgeEvent, BridgeView, Part } from './types.ts';
import { BridgeHud } from './ui/hud.ts';
import { BridgeAudio } from './view/audio.ts';
import { BridgeShow } from './view/stage.ts';

export interface BridgeRun extends PartRun { /** the level this win counts for; without: nothing is kept (its own page) */ level?: Level; /** the fight with the beetle goes on from the last picture: `onEnd` comes at once, and keeps it */ seam?: boolean; /** begins with this part */ part?: Part; /** ends after it */ only?: boolean; /** the slower tempo for somebody who plays with his body; always on with the camera */ body?: boolean }
/** `part`: where he stands behind the cards. */
interface Scene extends PartScene { part?: Part }
/** ms from the end to the card: crater and startled beetle want to be seen; with `seam` the fight shows them itself. */
const WON = 1500, PIECE = 700, LOST = 1700;

export class BridgeGame extends PartGame<{ view: BridgeView; event: BridgeEvent; run: BridgeRun; scene: Scene; stage: BridgeShow; hud: BridgeHud; audio: BridgeAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, {
      audio: () => new BridgeAudio(), stage: () => new BridgeShow(on), hud: (r, o) => { const hud = new BridgeHud(r, o); hud.show(false); return hud; },
      name: 'punte', track: 'road', kept: 4000, playing: 'play', freesPointer: true, dropsAll: true,
    });
  }
  protected make(o: BridgeRun, seed: number) { return new Bridge({ seed, part: o.part, only: o.only, body: !!o.camera || !!o.body }); }
  /** Behind the cards he runs on for ever and nothing comes at him. */
  protected rest(o?: Scene) { const c = new Bridge({ seed: 1, part: o?.part ?? 0 }); c.start(absNow()); c.drain(); this.calm = c.view; this.stage.reset(); }
  protected override drift(c: BridgeView, now: number, dt: number) { c.now = now; c.time += dt; const h = c.hero; h.speed = 6; h.z += 6 * dt; const g = c.gaps[c.part]!; if (h.z > g.ring - 18) { h.z = c.begins[c.part] + 4; this.stage.reset(); } c.beetle.act = 'gone'; }
  protected clear() { this.stage.reset(); this.hud.reset(); }
  /** The hints name the key, or with a body the move. */
  private seam = false;
  protected override entered(o: BridgeRun) { this.seam = !!o.seam; this.stage.hero?.hand(o.hand); this.hud.keys = o.input.kind === 'keys'; }
  protected override again() { this.stage.reset(); this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }
  protected tellHud(e: BridgeEvent, v: BridgeView) { this.hud.onEvent(e, v); }
  protected drawHud(v: BridgeView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record(o: BridgeRun, v: BridgeView) { if (o.level) recordWin(o.level, v.stats.stars as Stars); }
  protected delay(how: 'won' | 'lost', v: BridgeView) { return how === 'lost' ? LOST : v.part < 2 ? PIECE : this.seam ? 0 : WON; }
}
export default BridgeGame;
