/** The sound of the road (src/drum-nou/view/audio.ts) and of the epic leap (src/salt/show/sound.ts), with what only this way has: falling stones, a mill in the water, a torch, a beetle who stamps. No voices. */
import { RoadAudio } from '../../drum-nou/view/audio.ts';
import type { RoadEvent, RoadView } from '../../drum-nou/types.ts';
import { isLeap } from '../../salt/leap.ts';
import { LeapSound, type SoundBox } from '../../salt/show/sound.ts';
import type { BridgeEvent, BridgeView } from '../types.ts';

export class BridgeAudio extends RoadAudio {
  private readonly high = new LeapSound(this as unknown as SoundBox); /** the same evening without rain and thunder: they go with the light */ private readonly heard = {} as BridgeView; private grind = 0; private stamp = 0;
  private like(v: BridgeView) { const h = Object.assign(this.heard, v); h.light = 0.91 + 0.08 * v.progress; return h as unknown as RoadView; }
  protected override hush() { super.hush(); this.high?.hush(); }
  override update(x: RoadView | BridgeView, dt: number) { const v = x as BridgeView; super.update(this.like(v), dt); this.high.update(v.leap, v.state === 'play'); this.scene(v, dt); }
  override onEvent(x: RoadEvent | BridgeEvent, y: RoadView | BridgeView) {
    const e = x as BridgeEvent, v = y as BridgeView;
    if (isLeap(e)) { this.high.onEvent(e, v.leap); return; } super.onEvent(e as unknown as RoadEvent, this.like(v)); if (!this.ready()) return;
    if (e.type === 'break') { this.low(130, 34, 0.9, 0.95); this.crumble(e.gap === 2 ? 3 : 12); if (e.gap === 1) { this.creak(); this.splash(1.3); } } else if (e.type === 'reflect') { this.chime([76, 83, 88], 0.16); this.low(320, 140, 0.15, 0.6); } else if (e.type === 'stop') { this.low(190, 90, 0.2, 0.7); this.air(1800, 500, 0.3, 0.4); } else if (e.type === 'burn') this.air(2600, 400, 0.45, 0.6); else if (e.type === 'bonk') { this.low(260, 70, 0.3, 0.9); this.chime([69, 64, 57], 0.12, 0.08); }
    else if (e.type === 'arrive') { this.crumble(9); this.chime([50, 57, 62, 66], 0.14, 0.02); }
  }
  private scene(v: BridgeView, dt: number) {
    if (!this.ready() || v.state !== 'play') return; const g = v.gaps[0]!; if (v.part === 0 && g.since >= 0 && v.hero.z < g.edge && (this.grind -= dt * v.pace) < 0) { this.grind = 0.16; this.crumble(1); }
    const b = v.beetle; if (b.act !== 'gone' && b.act !== 'wait' && Math.abs(b.z - v.hero.z) < 40 && (this.stamp -= dt * v.pace) < 0) { this.stamp = b.act === 'flee' ? 0.17 : 0.34; const far = Math.min(1, Math.abs(b.z - v.hero.z) / 40); this.low(95, 45, 0.14, 0.45 * (1 - far)); }
  }
  private low(from: number, to: number, dur: number, gain: number, at = 0) { this.t(this.channel(1, 0, 0.35), this.ctx!.currentTime + at, { freq: from, to, glide: dur * 0.5, dur, gain, attack: 0.002, pure: true }); }
  private air(from: number, to: number, dur: number, gain: number, at = 0) { this.n(this.channel(1, 0, 0.35), this.ctx!.currentTime + at, { dur, gain, attack: 0.005, filter: { type: 'bandpass', freq: from, to, time: dur, q: 0.7 } }); }
  private chime(notes: number[], gain: number, gap = 0.03) { const o = this.channel(1, 0, 0.5), t = this.ctx!.currentTime; notes.forEach((m, i) => this.t(o, t + i * gap, { type: 'triangle', freq: 440 * 2 ** ((m - 69) / 12), dur: 0.9, gain, attack: 0.005, pure: true })); }
  private crumble(n: number) { const o = this.channel(1, 0, 0.3), t = this.ctx!.currentTime; for (let i = 0; i < n; i++) { const at = t + i * 0.075 + 0.05 * Math.random(); this.n(o, at, { dur: 0.09, gain: 0.34, attack: 0.001, filter: { type: 'bandpass', freq: 300 + 900 * Math.random(), q: 1.8 } }); if (i % 2 === 0) this.t(o, at, { freq: 120 + 50 * Math.random(), to: 50, glide: 0.1, dur: 0.16, gain: 0.35, attack: 0.002, pure: true }); } }
  private creak() { const o = this.channel(1, 0.2, 0.3), t = this.ctx!.currentTime; for (let i = 0; i < 7; i++) this.t(o, t + 0.05 + i * 0.1, { type: 'sawtooth', freq: 190 - 12 * i, to: 150 - 12 * i, glide: 0.08, dur: 0.1, gain: 0.07, attack: 0.01 }); }
  private splash(at: number) { this.low(120, 36, 0.7, 0.9, at); this.air(1400, 320, 1.1, 0.8, at); this.air(4200, 1600, 0.8, 0.35, at + 0.08); }
}
