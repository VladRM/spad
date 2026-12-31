/**
 * The bridge to the dragon (docs/POD.md) on the stage: its rules, stage, hud and sound, and what its life (src/comun/part-game.ts) does differently. Same renderer as src/garzi/guards.ts:
 * only one of the games is awake at a time. Knows nothing about menus. Used by joc.html (level 5, before the dragon) and by pod.html (play.ts).
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordBridge } from '../comun/progress.ts';
import { absNow } from '../track/types.ts';
import { Road } from './sim.ts';
import type { Part, RoadEvent, RoadView } from './types.ts';
import { RoadHud } from './ui/hud.ts';
import { RoadAudio } from './view/audio.ts';
import { RoadShow } from './view/stage.ts';

export interface RoadRun extends PartRun {
  /** begins with this stretch */ part?: Part; /** in its mini-arena */ arena?: boolean; /** ends after it */ only?: boolean;
  /** the slower tempo for somebody who plays with his body; always on with the camera */ body?: boolean;
}
/** `part`: where the hero stands. */
interface Scene extends PartScene { part?: Part }
/** ms from the end to what comes next: the open gate, one piece alone, the last heart. */
const GATE = 2600, PIECE = 1600, LOST = 1700;

export class RoadGame extends PartGame<{ view: RoadView; event: RoadEvent; run: RoadRun; scene: Scene; stage: RoadShow; hud: RoadHud; audio: RoadAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, {
      audio: () => new RoadAudio(), stage: () => { const stage = new RoadShow(on); stage.bright = true; return stage; }, hud: (r, o) => { const hud = new RoadHud(r, o); hud.show(false); return hud; },
      name: 'bridge', track: 'road', kept: 4000, playing: 'play', freesPointer: true, dropsAll: true,
    });
  }
  protected make(o: RoadRun, seed: number) { return new Road({ seed, part: o.part, arena: o.arena, only: o.only, body: !!o.camera || !!o.body }); }

  /** The hero waits at the beginning of the road, every lamp is on: that is how it was before the light was stolen. */
  protected rest(o?: Scene) { const c = new Road({ seed: 1, part: o?.part ?? 0 }); c.start(absNow()); this.calm = c.view; this.stage.bright = true; this.stage.reset(); }
  protected override drift(c: RoadView, now: number, dt: number) { c.now = now; c.time += dt; }
  protected clear() { this.stage.bright = false; this.stage.reset(); this.hud.reset(); }
  protected override entered(o: RoadRun) { this.stage.hero?.hand(o.hand); }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }

  protected tellHud(e: RoadEvent, v: RoadView) { this.hud.onEvent(e, v); }
  protected drawHud(v: RoadView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  /** Only the whole way counts, not one piece alone. */
  protected override record(o: RoadRun) { if (!o.only) recordBridge(); }
  protected delay(how: 'won' | 'lost', v: RoadView) { return how === 'lost' ? LOST : v.at === 'gate' ? GATE : PIECE; }
}
