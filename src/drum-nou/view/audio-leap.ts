/** The sound of level 4's road: that of audio.ts, and over it the epic leap (docs/SALT.md). By itself, because other roads take audio.ts and bring the leap along on their own. */
import { isLeap } from '../../salt/leap.ts';
import { LeapSound, type SoundBox } from '../../salt/show/sound.ts';
import type { RoadEvent, RoadView } from '../types.ts';
import { RoadAudio } from './audio.ts';

export class LeapRoadAudio extends RoadAudio {
  private readonly high = new LeapSound(this as unknown as SoundBox); private roll = 0;
  protected override hush() { this.high?.hush(); super.hush(); }
  override update(v: RoadView, dt: number) {
    super.update(v, dt); this.high.update(v.leap ?? null, v.state === 'play');
    // the storm lives in the chasm of the second stretch: near it the thunder comes more often
    const g = v.gaps?.[1]; if (v.state === 'play' && v.at === 'run' && g && v.hero.z > g.edge - 32 && v.hero.z < g.far && this.ready() && (this.roll -= dt) < 0) { this.roll = 2.4 + 1.6 * Math.random(); this.fx('thunder', Math.random() < 0.5 ? -0.6 : 0.6, 0, 0.8); }
  }
  override onEvent(e: RoadEvent, v: RoadView) { if (isLeap(e)) { if (v.leap) this.high.onEvent(e, v.leap); return; } super.onEvent(e, v); }
}
