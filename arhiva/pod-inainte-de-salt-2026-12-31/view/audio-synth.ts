/**
 * The instrument under RoadAudio: its desk and its band. The desk has the levels of level 4's road, the band the voices of the fight with the dragon (src/solar/view/audio.ts), so that the way there and the fight sound as if they came from one.
 */
import { hz } from '../../joc/view/audio.ts';
import { Synth, type Desk, type Epoch } from '../../comun/audio/synth.ts';
import type { RoadView } from '../types.ts';
import type { Note } from './audio-song.ts';

/** Sources at once from which on the chatter is left out, too; hits and warnings always find room. */
export const CHATTER = 80;
/** A bridge high in the air: wide and bright, little comes back. */
export const DESK: Desk = {
  limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 52, spare: 0.01, hall: { seconds: 1.6, bright: 0.42, decay: 4, level: 0.5 },
  music: 0.34, drums: 0.8, open: 9000, crowd: { music: 52, all: 96, lead: 66 }, duck: { down: 0.01, up: 0.1, bed: 0.07 }, held: { verb: 0.12, follow: 0.016 }, wet: { keys: 0.4 * 0.3, lead: 0.4 * 0.3 }, leave: 0.4, doors: 'thin', bends: true,
};
export type Hum = 'raise' | 'shield' | 'air' | 'dragon' | 'lure' | 'fire' | 'splitL' | 'splitR';

const RIFFS = [['sawtooth', 1, 0.2], ['triangle', 0.5, 0.18], ['sawtooth', 1.005, 0.14]] as const;

export abstract class RoadSynth extends Synth<RoadView, 'road', Hum> {
  /** Length of a sixteenth, transposition: written by the player of the song. */
  protected dur = 0.11; protected song = 0;

  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  /** When it gets crowded the glitter goes first, then the ground, then the beat; the tune is the last. */
  protected override startMusic() { const e = super.startMusic(); e.keys.most = 48; e.low.most = 60; e.drums.most = 64; return e; }
  protected play(x: Note, t: number, e: Epoch) {
    const g = x.g, f = hz(x.m + this.song), d = x.len * this.dur, dr = e.drums, low = e.low, keys = e.keys, lead = e.lead;
    switch (x.v) {
      case 'kick': this.t(dr, t, { freq: 158, to: 48, glide: 0.085, dur: 0.23, gain: 0.85 * g, attack: 0.002, hold: 0.03 }); this.n(dr, t, { dur: 0.02, gain: 0.2 * g, attack: 0.001, filter: { type: 'highpass', freq: 2500 } }); e.pump.gain.setTargetAtTime(1 - 0.5 * Math.min(1, g), t, 0.005); e.pump.gain.setTargetAtTime(1, t + 0.04, 0.065); break;
      case 'snare': this.t(dr, t, { type: 'triangle', freq: 218, to: 162, dur: 0.11, gain: 0.36 * g }); this.n(dr, t, { dur: 0.16, gain: 0.37 * g, attack: 0.002, filter: { type: 'bandpass', freq: 2200, q: 0.65 } }); break;
      case 'clap': for (let i = 0; i < 3; i++) this.n(dr, t + i * 0.011, { dur: i === 2 ? 0.13 : 0.02, gain: 0.29 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1500, q: 1.1 } }); break;
      case 'hat': this.n(dr, t, { dur: 0.045, gain: 0.18 * g, attack: 0.002, filter: { type: 'highpass', freq: 7200 } }); break;
      case 'ring': this.n(dr, t, { dur: 0.17, gain: 0.14 * g, attack: 0.002, filter: { type: 'highpass', freq: 6200 } }); break;
      case 'taiko': this.t(dr, t, { type: 'triangle', freq: hz(x.m) * 2.2, to: hz(x.m) * 1.15, glide: 0.09, dur: 0.34, gain: 0.55 * g, attack: 0.002 }); this.n(dr, t, { dur: 0.09, gain: 0.24 * g, filter: { type: 'lowpass', freq: 1100 } }); break;
      case 'crash': this.n(dr, t, { dur: 1.25, gain: 0.19 * g, attack: 0.002, filter: { type: 'highpass', freq: 4200 } }); break;
      case 'riser': this.n(dr, t, { dur: d, gain: 0.12 * g, attack: d * 0.92, filter: { type: 'bandpass', freq: 500, to: 5000, q: 1.5 } }); break;
      case 'bass': // a gut string with a bite, an octave of growl on top so that small loudspeakers have it too
        this.t(low, t, { type: 'triangle', freq: f, dur: d, gain: 0.36 * g, attack: 0.005, hold: d * 0.5 }); this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: Math.min(d, 0.4), gain: 0.17 * g, attack: 0.004, hold: Math.min(d, 0.4) * 0.3, filter: { type: 'lowpass', freq: 1500, to: 320, q: 2 } }); break;
      case 'tuba': // it scoops up into the note
        this.t(low, t, { type: 'triangle', freq: f * 0.94, to: f, glide: 0.05, dur: d + 0.05, gain: 0.44 * g, attack: 0.022, hold: d * 0.5 }); this.t(low, t, { type: 'sawtooth', freq: f * 0.94, to: f, glide: 0.05, dur: d + 0.05, gain: 0.2 * g, attack: 0.025, hold: d * 0.45, filter: { type: 'lowpass', freq: 260, to: 850, time: 0.07, q: 1.5 } }); break;
      case 'riff': for (const [type, k, l] of RIFFS) this.t(lead, t, { type, freq: f * k, dur: d + 0.03, gain: l * g, attack: 0.012, hold: d * 0.5, filter: { type: 'lowpass', freq: 380, to: 1900, time: 0.07, q: 1.6 } }); break; // the low brass of the fight
      case 'pad': for (const detune of [-9, 9]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.2, gain: 0.03 * g, attack: 0.2, hold: d * 0.65, filter: { type: 'lowpass', freq: 1500, q: 0.3 } }); break;
      case 'choir': this.t(lead, t, { type: 'sawtooth', freq: f * 2, detune: x.m % 5 * 3 - 6, dur: d + 0.2, gain: 0.12 * g, attack: 0.16, hold: d * 0.6, filter: { type: 'bandpass', freq: 620, to: 1050, time: Math.min(2, d * 0.5), q: 1.6 } }); break; // bows, high and wide
      case 'string': this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.16, gain: 0.08 * g, attack: 0.008, filter: { type: 'lowpass', freq: 3600, to: 1100, time: 0.12, q: 0.8 } }); break; // bows that bounce
      case 'stab': this.t(keys, t, { type: 'sawtooth', freq: f, dur: d, gain: 0.075 * g, attack: 0.014, hold: d * 0.4, filter: { type: 'lowpass', freq: 600, to: 2600, time: 0.05, q: 1.2 } }); break;
      case 'pluck': this.t(keys, t, { type: 'triangle', freq: f, dur: 0.34, gain: 0.24 * g, attack: 0.002 }); this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.16, gain: 0.13 * g, attack: 0.002, filter: { type: 'lowpass', freq: 5200, to: 600, time: 0.1, q: 1.5 } }); break; // a harp with steel strings
      case 'chime': this.t(keys, t, { freq: f, dur: Math.min(0.8, d + 0.2), gain: 0.22 * g, attack: 0.002 }); this.t(keys, t, { freq: f * 2.76, dur: 0.09, gain: 0.05 * g, attack: 0.001 }); break; // bronze, small
      case 'horn': // round and warm, from across the valley
        this.t(lead, t, { type: 'sawtooth', freq: f * 0.985, to: f, glide: 0.04, dur: d + 0.08, gain: 0.17 * g, attack: 0.025, hold: d * 0.6, vib: d > 0.4 ? { rate: 5, depth: 9 } : undefined, filter: { type: 'lowpass', freq: 520, to: 1700, time: 0.09, q: 1 } }); this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.08, gain: 0.2 * g, attack: 0.02, hold: d * 0.6 }); break;
      case 'brass': for (const detune of [-6, 6]) this.t(lead, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.06, gain: 0.12 * g, attack: 0.016, hold: d * 0.65, filter: { type: 'lowpass', freq: 700, to: 3300, time: 0.08, q: 1.3 } }); this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.04, gain: 0.08 * g, hold: d * 0.6 }); break; // the trumpets of the fight
      case 'second': this.t(lead, t, { type: 'sawtooth', freq: f, detune: -4, dur: d + 0.05, gain: 0.1 * g, attack: 0.02, hold: d * 0.6, filter: { type: 'lowpass', freq: 650, to: 2000, time: 0.085 } }); break;
      case 'soft': this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.12, gain: 0.24 * g, attack: 0.02, hold: d * 0.4 }); break;
    }
  }
}
