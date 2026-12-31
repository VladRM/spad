/**
 * The fight of the eclipse (docs/ECLIPSA.md) on the stage: its rules, stage, hud and sound, and what its life (src/comun/part-game.ts) does differently. Sibling of src/zbor/game.ts, same renderer:
 * only one of the games is awake at a time. Knows nothing about menus. Used by eclipsa.html (play.ts).
 */
import type { WebGLRenderer } from 'three';
import { PartGame, type PartRun, type PartScene } from '../comun/part-game.ts';
import { absNow } from '../track/types.ts';
import { Rules } from './art/rules.ts';
import { FLY } from './tuning.ts';
import type { Act, EclipseEvent, EclipseView, Intent } from './types.ts';
import { EclipseHud } from './ui/hud.ts';
import { EclipseAudio } from './view/audio.ts';
import { EclipseShow } from './view/stage.ts';

export interface EclipseRun extends PartRun {
  /** begins with this part */ act?: Act; /** ends after it */ only?: boolean;
  /** the slower tempo for somebody who plays with his body; always on with the camera */ body?: boolean;
}
/** `act`: where the fight stands behind the cards. */
interface Scene extends PartScene { act?: Act }
/** ms from the end to what comes next. The sunrise has already been seen when the rules say `won`; the last heart needs a breath. */
const WON = 900, LOST = 1700;
/** ms a resting mouse still leads the light; then he aims by himself, as for somebody who only has keys. */
const RESTS = 12000;

/**
 * The rules, played with keys and a mouse: the light goes from his shoulder, wherever he flies, through the cursor. (KeysInput measures its angle from the middle of the window, which is right where the hero stands there; its angle is replaced here.)
 * `shoulder` tells where his shoulder is seen now, CSS px of the window. The sword of a camera or of the bot never comes here.
 */
export class MouseAim {
  private x = 0; private y = 0; private at = -Infinity; private last: Intent['sword'] = null; private readonly s = { x: 0, y: 0 };
  constructor(private readonly shoulder: (o: { x: number; y: number }) => void) { window.addEventListener('pointermove', (e: PointerEvent) => { if (e.pointerType !== 'touch' && e.isPrimary) { this.x = e.clientX; this.y = e.clientY; this.at = absNow(); } }, { passive: true }); }
  /** A new run: where the mouse was before does not count. */ clear() { this.at = -Infinity; this.last = null; }
  turn(i: Intent): Intent {
    if (i.sword) this.last = i.sword; const was = i.sword ?? this.last; if (!was || absNow() - this.at > RESTS) return i;
    this.shoulder(this.s); const dx = this.x - this.s.x, dy = this.s.y - this.y; if (Math.hypot(dx, dy) < 6) return i; return { ...i, sword: { ...was, ok: true, trouble: null, angle: Math.atan2(dy, dx) * 180 / Math.PI } };
  }
}

export class EclipseGamePart extends PartGame<{ view: EclipseView; event: EclipseEvent; run: EclipseRun; scene: Scene; stage: EclipseShow; hud: EclipseHud; audio: EclipseAudio }> {
  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    super(root, {
      audio: () => new EclipseAudio(), stage: () => { const stage = new EclipseShow(on); stage.bright = true; return stage; }, hud: (r, o) => { const hud = new EclipseHud(r, o); hud.show(false); return hud; },
      name: 'eclipse', track: 'eclipse', kept: 4000, playing: 'play', freesPointer: true, dropsAll: true,
    });
  }
  private aim: MouseAim | null = null;
  protected make(o: EclipseRun, seed: number) {
    const f = new Rules({ seed, act: o.act, only: o.only, body: !!o.camera || !!o.body }); if (o.input.kind !== 'keys') return f;
    const aim = this.aim ??= new MouseAim((s) => { const v = this.view; if (v) this.stage.onPlate(v.hero.x, v.hero.y + FLY.hand, s); }), push = f.push.bind(f); aim.clear(); f.push = (i) => push(aim.turn(i)); return f;
  }

  /** Behind the cards the beginning of a part; nothing comes at him, only the time goes on. */
  protected rest(o?: Scene) { const c = new Rules({ seed: 1, act: o?.act ?? 0 }); c.start(absNow()); this.calm = c.view; this.stage.bright = true; this.stage.reset(); }
  protected override drift(c: EclipseView, now: number, dt: number) { c.now = now; c.time += dt; }
  protected clear() { this.stage.bright = false; this.stage.reset(); this.hud.reset(); }
  /** The hints name the key, or with a body the move. */
  protected override entered(o: EclipseRun) { this.stage.hero?.hand(o.hand); this.hud.keys = o.input.kind === 'keys'; }
  protected override again() { this.hud.reset(); }
  protected shift(on: boolean) { this.stage.aside(on); }
  protected release() { this.stage.sleep(); }

  protected tellHud(e: EclipseEvent, v: EclipseView) { this.hud.onEvent(e, v); }
  protected drawHud(v: EclipseView, dt: number) { this.hud.update(v, this.stage.spots, dt); }
  protected delay(how: 'won' | 'lost') { return how === 'lost' ? LOST : WON; }
}
export default EclipseGamePart;
