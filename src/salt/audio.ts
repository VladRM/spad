/** The song, boots and noises of the road (src/drum-nou/view/audio.ts), and over them the epic leap (show/sound.ts). */
import { RoadAudio } from '../drum-nou/view/audio.ts';
import type { RoadView } from '../drum-nou/types.ts';
import { isLeap } from './leap.ts';
import { LeapSound, type SoundBox } from './show/sound.ts';
import type { WalkEvent, WalkView } from './walk.ts';

export class WalkSound extends RoadAudio {
  private readonly high = new LeapSound(this as unknown as SoundBox);
  protected override hush() { this.high?.hush(); super.hush(); }
  /** After update() of the road. */
  leap(v: WalkView) { this.high.update(v.leap, v.state === 'play'); }
  tellLeap(e: WalkEvent, v: RoadView) {
    if (isLeap(e)) return; if (e.type === 'evade') { this.onEvent({ type: 'evade', ask: e.what === 'log' ? 'jump' : 'duck', perfect: false }, v); return; } if (e.type === 'stumble') { this.onEvent({ type: 'stumble', id: 0, kind: e.what }, v); return; }
    if (e.type !== 'lost') this.onEvent({ type: e.type } as never, v);
  }
  hear(e: WalkEvent, v: WalkView) { if (isLeap(e)) this.high.onEvent(e, v.leap); }
}
