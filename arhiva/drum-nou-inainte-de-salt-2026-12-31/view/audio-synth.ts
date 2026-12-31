/**
 * The instrument under RoadAudio: its desk and its band. The desk has the levels of the guards (src/garzi/view/audio.ts), so that both sound as if they came from one.
 */
import { hz } from '../../joc/view/audio.ts';
import { Synth, type Desk, type Epoch } from '../../comun/audio/synth.ts';
import type { RoadView } from '../types.ts';
import type { Note } from './audio-song.ts';

/** Sources at once from which on the chatter is left out, too; hits and warnings always find room. */
export const CHATTER = 80;
/** A street between houses: a little longer and darker than the courtyard of the guards. */
export const DESK: Desk = {
  limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 52, spare: 0.01, hall: { seconds: 1.5, bright: 0.36, decay: 3.8, level: 0.5 },
  music: 0.34, drums: 0.8, open: 9000, crowd: { music: 52, all: 96, lead: 66 }, duck: { down: 0.01, up: 0.1, bed: 0.07 }, held: { verb: 0.12, follow: 0.016 }, wet: { keys: 0.4 * 0.3, lead: 0.4 * 0.3 }, leave: 0.4, doors: 'thin', bends: true,
};
export type Hum = 'raise' | 'shield' | 'storm' | 'thief' | 'lure';

export abstract class RoadSynth extends Synth<RoadView, 'road', Hum> {
  /** Length of a sixteenth, transposition: written by the player of the song. */
  protected dur = 0.121; protected song = 0;

  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  protected play(x: Note, t: number, e: Epoch) {
    const g = x.g, f = hz(x.m + this.song), d = x.len * this.dur, dr = e.drums, low = e.low, keys = e.keys, lead = e.lead;
    switch (x.v) {
      case 'kick': this.t(dr, t, { freq: 160, to: 50, glide: 0.08, dur: 0.22, gain: 0.85 * g, attack: 0.002, hold: 0.03 }); this.n(dr, t, { dur: 0.02, gain: 0.2 * g, attack: 0.001, filter: { type: 'highpass', freq: 2500 } }); e.pump.gain.setTargetAtTime(1 - 0.45 * Math.min(1, g), t, 0.005); e.pump.gain.setTargetAtTime(1, t + 0.04, 0.06); break;
      case 'snare': this.t(dr, t, { type: 'triangle', freq: 215, to: 165, dur: 0.1, gain: 0.36 * g }); this.n(dr, t, { dur: 0.16, gain: 0.38 * g, attack: 0.002, filter: { type: 'bandpass', freq: 2300, q: 0.6 } }); break;
      case 'brush': this.n(dr, t, { dur: 0.09, gain: 0.3 * g, attack: 0.008, filter: { type: 'bandpass', freq: 3200, q: 0.7 } }); break;
      case 'clap': for (let i = 0; i < 3; i++) this.n(dr, t + i * 0.011, { dur: i === 2 ? 0.13 : 0.02, gain: 0.3 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1500, q: 1.1 } }); break;
      case 'hat': this.n(dr, t, { dur: 0.045, gain: 0.17 * g, attack: 0.002, filter: { type: 'highpass', freq: 7000 } }); break;
      case 'tom': this.t(dr, t, { freq: hz(x.m) * 1.6, to: hz(x.m), glide: 0.07, dur: 0.28, gain: 0.6 * g, attack: 0.002 }); this.n(dr, t, { dur: 0.05, gain: 0.16 * g, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'timp': this.t(dr, t, { freq: f * 1.12, to: f, glide: 0.04, dur: 0.4, gain: 0.5 * g, attack: 0.003 }); this.t(dr, t, { type: 'triangle', freq: f * 1.5, dur: 0.16, gain: 0.16 * g, attack: 0.002 }); break;
      case 'crash': this.n(dr, t, { dur: 1.2, gain: 0.2 * g, attack: 0.002, filter: { type: 'highpass', freq: 4200 } }); break;
      case 'mill': // wood on wood, two sizes
        this.t(dr, t, { type: 'triangle', freq: x.m ? 640 : 860, to: x.m ? 560 : 780, dur: 0.07, gain: 0.5 * g, attack: 0.001 }); this.n(dr, t, { dur: 0.05, gain: 1.5 * g, attack: 0.001, filter: { type: 'bandpass', freq: x.m ? 1300 : 1900, q: 6 } }); break;
      case 'bass': this.t(low, t, { type: 'triangle', freq: f, dur: Math.min(d, 0.9) + 0.08, gain: 0.42 * g, attack: 0.004 }); this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: Math.min(d, 0.4), gain: 0.14 * g, attack: 0.003, filter: { type: 'lowpass', freq: 1700, to: 300, q: 1.5 } }); break; // plucked
      case 'tuba': // cheeks full of air: it scoops up into the note, and growls an octave higher for small loudspeakers
        this.t(low, t, { type: 'triangle', freq: f * 0.94, to: f, glide: 0.05, dur: d + 0.05, gain: 0.44 * g, attack: 0.022, hold: d * 0.5 });
        this.t(low, t, { type: 'sawtooth', freq: f * 0.94, to: f, glide: 0.05, dur: d + 0.05, gain: 0.2 * g, attack: 0.025, hold: d * 0.45, filter: { type: 'lowpass', freq: 260, to: 850, time: 0.07, q: 1.5 } }); break;
      case 'honk': this.t(low, t, { type: 'sawtooth', freq: f * 2 * 0.9, to: f * 2, glide: 0.04, dur: d + 0.05, gain: 0.3 * g, attack: 0.01, hold: d * 0.4, filter: { type: 'bandpass', freq: 380, to: 900, time: 0.05, q: 1.6 } }); break; // the clown's shoe
      case 'pad': for (const detune of [-8, 8]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.2, gain: 0.03 * g, attack: 0.18, hold: d * 0.65, filter: { type: 'lowpass', freq: 1500, q: 0.3 } }); break;
      case 'choir': this.t(lead, t, { type: 'sawtooth', freq: f * 2, detune: x.m % 5 * 3 - 6, dur: d + 0.2, gain: 0.11 * g, attack: 0.15, hold: d * 0.6, filter: { type: 'bandpass', freq: 620, to: 1050, time: Math.min(2, d * 0.5), q: 1.6 } }); break;
      case 'pah': this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.14, gain: 0.1 * g, attack: 0.01, filter: { type: 'lowpass', freq: 700, to: 2200, time: 0.04, q: 1.2 } }); break;
      case 'pluck': this.t(keys, t, { type: 'triangle', freq: f, dur: 0.3, gain: 0.24 * g, attack: 0.002 }); this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.15, gain: 0.13 * g, attack: 0.002, filter: { type: 'lowpass', freq: 4600, to: 500, time: 0.1, q: 1.5 } }); break;
      case 'chime': this.t(keys, t, { freq: f, dur: Math.min(1.2, d + 0.25), gain: 0.24 * g, attack: 0.002 }); this.t(keys, t, { freq: f * 3.98, dur: 0.09, gain: 0.055 * g, attack: 0.001 }); break; // music box
      case 'glass': // a wet finger on the rim
        this.t(lead, t, { freq: f, dur: d + 0.35, gain: 0.2 * g, attack: 0.03, hold: d * 0.5, vib: { rate: 5.2, depth: 9 } }); this.t(lead, t, { type: 'triangle', freq: f * 2, dur: d * 0.7 + 0.15, gain: 0.05 * g, attack: 0.004 }); break;
      case 'wire': // steel: it starts sharp and falls into tune, and it buzzes
        this.t(keys, t, { type: 'sawtooth', freq: f * 1.025, to: f, glide: 0.035, dur: Math.min(d, 0.5) + 0.12, gain: 0.16 * g, attack: 0.001, filter: { type: 'bandpass', freq: Math.min(5200, f * 5), to: f * 2, time: 0.16, q: 1.1 } }); this.t(keys, t, { type: 'triangle', freq: f, dur: Math.min(d, 0.5) + 0.12, gain: 0.13 * g, attack: 0.002 }); break;
      case 'reed': // a bassoon that tries not to laugh
        this.t(lead, t, { type: 'square', freq: f * 0.96, to: f, glide: 0.03, dur: Math.max(0.09, d * 0.8), gain: 0.12 * g, attack: 0.008, hold: d * 0.4, filter: { type: 'bandpass', freq: 760, to: 1300, time: 0.04, q: 0.8 } }); this.t(lead, t, { type: 'triangle', freq: f, dur: Math.max(0.09, d * 0.8), gain: 0.12 * g, attack: 0.006, hold: d * 0.3 }); break;
      case 'fiddle': { // bow on gut: a slide into long notes, a body around 1 kHz
        const long = d > 0.3; this.t(lead, t, { type: 'sawtooth', freq: long ? f * 0.965 : f, to: f, glide: 0.05, dur: d + 0.05, gain: 0.2 * g, attack: long ? 0.03 : 0.012, hold: d * 0.7, vib: long ? { rate: 6, depth: 20 } : undefined, filter: { type: 'lowpass', freq: 2200, to: 4200, time: 0.05, q: 1.4 } });
        this.t(lead, t, { type: 'sawtooth', freq: f, detune: 9, dur: d + 0.03, gain: 0.12 * g, attack: 0.02, hold: d * 0.6, filter: { type: 'bandpass', freq: 1100, q: 1.5 } }); break;
      }
      case 'brass': for (const detune of [-7, 7]) this.t(lead, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.05, gain: 0.115 * g, attack: 0.014, hold: d * 0.65, filter: { type: 'lowpass', freq: 800, to: 3400, time: 0.07, q: 1 } }); this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.05, gain: 0.1 * g, attack: 0.012, hold: d * 0.6 }); break;
      case 'second': this.t(lead, t, { type: 'sawtooth', freq: f, detune: -4, dur: d + 0.05, gain: 0.1 * g, attack: 0.02, hold: d * 0.6, filter: { type: 'lowpass', freq: 700, to: 2000, time: 0.08 } }); break;
      case 'soft': this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.12, gain: 0.24 * g, attack: 0.02, hold: d * 0.4 }); break;
    }
  }
}
