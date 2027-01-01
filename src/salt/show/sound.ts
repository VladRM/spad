/** The sound of the epic leap over the music of a road: a breath that is held, a bang, one moment of thin air, a rush that grows across the gap, a landing. */
import { clamp, type Held } from '../../comun/audio/synth.ts';
import type { RoadAudio } from '../../drum-nou/view/audio.ts';
import type { LeapEvent, LeapShow } from '../leap.ts';

/** What it needs of a road's sound; protected there, so the road hands it over: `new LeapSound(this as unknown as SoundBox)`. */
export interface SoundBox { ctx: AudioContext | null; ready(): boolean; hold: RoadAudio['hold']; dipTo: RoadAudio['dipTo']; t: RoadAudio['t']; n: RoadAudio['n']; channel: RoadAudio['channel'] }
export class LeapSound {
  private charge: Held | null = null; private wind: Held | null = null;
  constructor(private readonly box: SoundBox) {}
  /** The road falls silent (its own hush). */
  hush() { this.charge?.close(0.1); this.wind?.close(0.2); this.charge = this.wind = null; }
  /** After the road's own update(). */
  update(l: LeapShow | null, play: boolean) {
    const b = this.box; if (!b.ready()) return; const t = b.ctx!.currentTime; if (!l) { this.hush(); return; }
    if (play && l.phase === 'gather') { const k = l.light; b.dipTo(0.12, 0.12); (this.charge ??= b.hold(['sawtooth', 'triangle', 'sine'], [1, 1.5, 2.01], null, 0.35, 1.4)).set({ m: 40 + 17 * k + 2.5 * clamp((l.since - 0.9) / 2), tone: 0.05 + 0.15 * k, cut: 260 + 2300 * k * k, air: 500 + 2600 * k, wind: 0.10 + 0.22 * k, pan: 0 }, t, 0.04); } else if (this.charge) { this.charge.close(0.05); this.charge = null; }
    if (play && l.phase === 'air' && l.kind === 'epic') { const r = l.rush, u = l.u; b.dipTo(0.4 - 0.25 * r, 0.08); (this.wind ??= b.hold(['sine', 'sine'], [1, 1.498], null, 0.5, 0.9)).set({ m: 62 + 16 * u, tone: 0.02 + 0.03 * r, cut: 3000, air: 600 + 3800 * r * (0.35 + 0.65 * u), wind: 0.08 + 0.85 * r * (0.55 + 0.45 * u), pan: 0 }, t, 0.04); }
    else if (play && l.phase === 'air') { const u = l.u, top = clamp(1 - Math.abs(u - 0.45) / 0.22), fall = clamp((u - 0.62) / 0.3), k = l.kind === 'epic' ? 1 : 0.45; b.dipTo(0.18 + 0.3 * top, 0.1); (this.wind ??= b.hold(['sine', 'sine'], [1, 1.498], null, 0.5, 0.9)).set({ m: 74 - 10 * fall, tone: 0.035 * top * k, cut: 3000, air: 700 + 900 * (1 - top) + 2200 * fall, wind: k * (0.2 + 0.55 * (1 - top)), pan: 0 }, t, 0.06); } else if (this.wind) { this.wind.close(0.08); this.wind = null; }
  }
  onEvent(e: LeapEvent, l: LeapShow) {
    const b = this.box; if (!b.ready()) return; const t = b.ctx!.currentTime, out = b.channel(1, 0, 0.45), low = (f: number, to: number, dur: number, gain: number) => b.t(out, t, { freq: f, to, glide: dur * 0.5, dur, gain, attack: 0.002, pure: true }), hiss = (from: number, to: number, dur: number, gain: number, at = 0, attack = 0.004) => b.n(out, t + at, { dur, gain, attack, filter: { type: 'bandpass', freq: from, to, time: dur, q: 0.7 } });
    const chord = (notes: number[], gain: number, dur: number, gap = 0.05) => notes.forEach((m, i) => b.t(out, t + i * gap, { type: 'triangle', freq: 440 * 2 ** ((m - 69) / 12), dur, gain, attack: 0.01, pure: true }));
    if (e.type === 'full') chord([81, 88], 0.12, 0.7, 0.06); else if (e.type === 'launch') { const k = e.kind === 'epic' ? 1 : 0.4; low(210, 48, 0.6, 0.95 * k); hiss(350, 5200, 0.55, 0.85 * k); b.n(out, t, { dur: 0.06, gain: 0.8 * k, attack: 0.001, filter: { type: 'highpass', freq: 1800 } }); if (k === 1) { chord([57, 64, 69, 76, 81], 0.16, 1.2, 0.045); chord([88, 93], 0.07, 0.7, 0.12); } }
    else if (e.type === 'dart') { hiss(420, 6800, 0.75, 0.95, 0, 0.26); hiss(1800, 300, 0.5, 0.5); low(70, 170, 0.5, 0.5); }
    else if (e.type === 'touch') { const k = e.kind === 'epic' ? 1 : 0.35; low(170, 34, 0.85, 1 * k); if (k === 1) b.n(out, t, { dur: 0.07, gain: 0.7, attack: 0.001, filter: { type: 'lowpass', freq: 1400 } }); hiss(2400, 260, 0.6, 0.9 * k); hiss(4200, 1500, 0.35, 0.3 * k, 0.12); for (let i = 0; i < 7 * k; i++) b.n(out, t + 0.18 + i * 0.07 + 0.04 * Math.random(), { dur: 0.05, gain: 0.25, attack: 0.001, filter: { type: 'bandpass', freq: 900 + 1800 * Math.random(), q: 4 } }); }
    else if (e.type === 'grab') { low(180, 90, 0.18, 0.7); hiss(1800, 700, 0.2, 0.6); } else if (e.type === 'climb') hiss(500, 1900, 0.35, 0.35, 0, 0.08);
  }
}
