/**
 * Level 1, "cut and build" (docs/ATELIER.md), on the stage: its rules, picture, hud and sound, and what its life (src/comun/part-game.ts) does differently. Knows nothing about menus. Used by atelier.html (play.ts).
 */
import type { WebGLRenderer } from 'three';
import type { ActInput, Intent } from '../comun/input/types.ts';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { recordWin, type Stars } from '../comun/progress.ts';
import type { Level } from '../joc/types.ts';
import { absNow } from '../track/types.ts';
import { Atelier } from './sim.ts';
import type { AtelierEvent, AtelierView, Move, Part } from './types.ts';
import { AtelierHud } from './ui/hud.ts';
import { AtelierAudio } from './view/audio.ts';
import { AtelierShow } from './view/stage.ts';

export interface AtelierRun extends PartRun { /** the level this win counts for; without: nothing is kept (its own page) */ level?: Level; /** begins with this part */ part?: Part; /** ends after it */ only?: boolean; /** the slower tempo for a whole body; always on with the camera */ body?: boolean }
const WON = 700, LOST = 1500, /** directions a click or the key J get from KeysInput, having none of their own */ TURNS = [-150, -30, -90], /** px, as in KeysInput */ DRAG = 22;

/** Keys and mouse, and one thing more: which slashes had no direction of their own. The rules send those to the best line, a little beside it. */
export class PlainKeys implements ActInput {
  readonly kind = 'keys'; private readonly inner: ActInput; private x = 0; private y = 0; private far = 0;
  constructor(inner: ActInput) { this.inner = inner; }
  private readonly down = (e: PointerEvent) => { this.x = e.clientX; this.y = e.clientY; this.far = 0; };
  private readonly move = (e: PointerEvent) => { if (e.buttons & 1) this.far = Math.max(this.far, Math.hypot(e.clientX - this.x, e.clientY - this.y)); };
  private readonly key = (e: KeyboardEvent) => { if (e.code === 'KeyJ') this.far = 0; };
  listen(on: boolean) { const f = on ? 'addEventListener' : 'removeEventListener'; window[f]('pointerdown', this.down as EventListener, true); window[f]('pointermove', this.move as EventListener, true); window[f]('keydown', this.key as EventListener, true); }
  start() { return this.inner.start(); }
  stop() { this.listen(false); this.inner.stop(); }
  poll(now: number, view: unknown): Intent[] { const out = this.inner.poll(now, view as never); for (const i of out) if (i.slash && i.slash.power === 0.6 && this.far <= DRAG && TURNS.includes(i.slash.degrees)) (i as Move).plain = true; return out; }
}

export class AtelierGame extends PartGame<{ view: AtelierView; event: AtelierEvent; run: AtelierRun; scene: PartScene; stage: AtelierShow; hud: AtelierHud; audio: AtelierAudio }> {
  private plain: PlainKeys | null = null;
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, { audio: () => new AtelierAudio(), stage: () => { const stage = new AtelierShow(on); stage.bright = true; return stage; }, hud: (r, o) => { const hud = new AtelierHud(r, o); hud.show(false); return hud; }, name: 'atelier', track: 'atelier', kept: 3000, playing: 'play', freesPointer: true, dropsAll: true });
  }
  override begin(o: AtelierRun) { this.plain?.listen(false); this.plain = null; if (o.input.kind === 'keys') { this.plain = new PlainKeys(o.input); this.plain.listen(true); o = { ...o, input: this.plain }; } super.begin(o); }
  override quit() { this.plain?.listen(false); this.plain = null; super.quit(); }
  protected make(o: AtelierRun, seed: number) { return new Atelier({ seed, part: o.part, only: o.only, body: !!o.camera || !!o.body, hand: o.hand }); }
  /** Behind the cards: the workshop as it was before the light was stolen, the empty stand, the helper. */
  protected rest() { const c = new Atelier({ seed: 1 }); c.start(absNow()); this.calm = c.view; this.stage.bright = true; this.stage.reset(); }
  protected override drift(c: AtelierView, now: number, dt: number) { c.now = now; c.time += dt; }
  protected clear() { this.stage.bright = false; this.stage.reset(); this.hud.reset(); }
  protected override entered(o: AtelierRun) { this.stage.hero?.hand(o.hand); this.hud.keys = o.input.kind === 'keys'; }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }
  protected tellHud(e: AtelierEvent, v: AtelierView) { this.hud.onEvent(e, v); }
  protected drawHud(v: AtelierView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected override record(o: AtelierRun, v: AtelierView) { if (o.level) recordWin(o.level, v.stats.stars as Stars); }
  protected delay(how: 'won' | 'lost') { return how === 'lost' ? LOST : WON; }
}
export default AtelierGame;
