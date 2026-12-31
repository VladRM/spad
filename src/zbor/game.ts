/**
 * The flight on the young dragon (docs/ZBOR.md) on the stage: its rules, stage, hud and sound, and what its life (src/comun/part-game.ts) does differently. Sibling of src/pod/game.ts, same renderer:
 * only one of the games is awake at a time. Knows nothing about menus. Used by zbor.html (play.ts).
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { absNow } from '../track/types.ts';
import { Flight } from './sim.ts';
import type { Chapter, FlightEvent, FlightView } from './types.ts';
import { FlightHud } from './ui/hud.ts';
import { FlightAudio } from './view/audio.ts';
import { FlightShow } from './view/stage.ts';

export interface FlightRun extends PartRun {
  /** begins with this chapter */ chapter?: Chapter; /** ends after it */ only?: boolean;
  /** the slower tempo for somebody who plays with his body; always on with the camera */ body?: boolean;
}
/** `chapter`: where the young dragon hovers behind the cards. */
interface Scene extends PartScene { chapter?: Chapter }
/** ms from the end to what comes next. The last scene has already been seen when the rules say `won`; the last heart needs a breath. */
const WON = 900, LOST = 1700;

export class FlightGamePart extends PartGame<{ view: FlightView; event: FlightEvent; run: FlightRun; scene: Scene; stage: FlightShow; hud: FlightHud; audio: FlightAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, {
      audio: () => new FlightAudio(), stage: () => { const stage = new FlightShow(on); stage.bright = true; return stage; }, hud: (r, o) => { const hud = new FlightHud(r, o); hud.show(false); return hud; },
      name: 'flight', track: 'flight', kept: 4000, playing: 'play', freesPointer: true, dropsAll: true,
    });
  }
  protected make(o: FlightRun, seed: number) { return new Flight({ seed, chapter: o.chapter, only: o.only, body: !!o.camera || !!o.body }); }

  /** Behind the cards he hovers at the beginning of a chapter; nothing comes at him, only the time goes on. */
  protected rest(o?: Scene) { const c = new Flight({ seed: 1, chapter: o?.chapter ?? 0 }); c.start(absNow()); this.calm = c.view; this.stage.bright = true; this.stage.reset(); }
  protected override drift(c: FlightView, now: number, dt: number) { c.now = now; c.time += dt; }
  protected clear() { this.stage.bright = false; this.stage.reset(); this.hud.reset(); }
  /** The hints name the key, or with a body the move. */
  protected override entered(o: FlightRun) { this.stage.hero?.hand(o.hand); this.hud.keys = o.input.kind === 'keys'; }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }

  protected tellHud(e: FlightEvent, v: FlightView) { this.hud.onEvent(e, v); }
  protected drawHud(v: FlightView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected delay(how: 'won' | 'lost') { return how === 'lost' ? LOST : WON; }
}
export default FlightGamePart;
