/**
 * The instrument under FlightAudio (audio.ts): the desk, the band and every single noise of the flight (docs/ZBOR.md). All synthesised, no files, no voices.
 * The band has the voices of the bridge (src/pod/view/audio-synth.ts), so that level 5 and the fight after it sound as one. The pups chirp like toys of rubber and tin,
 * the great dragon is noise and low tones, what is yours rings, what comes at you crackles, groans and snaps.
 */
import { Synth, clamp, type Desk, type Epoch, type Noise, type Out, type Tone } from '../../comun/audio/synth.ts';
import { hz } from '../../comun/audio/level.ts';
import { rung } from '../../pod/view/audio-song.ts';
import type { FlightView } from '../types.ts';

/** One note of the band; `len` in sixteenths. */
export interface Note { v: Lane; m: number; len: number; g: number }
export type Lane = 'kick' | 'snare' | 'clap' | 'hat' | 'ring' | 'taiko' | 'crash' | 'riser' | 'bass' | 'tuba' | 'riff' | 'pad' | 'choir' | 'string' | 'pluck' | 'chime' | 'horn' | 'brass' | 'second' | 'soft' | 'tick' | 'wood' | 'heart';
export type Hum = 'wind' | 'chain' | 'beam' | 'shield' | 'ray' | 'raise' | 'jaws';

/** Sources at once from which on the chatter is left out; hits and warnings always find room. */
export const CHATTER = 80;
/** Open sky: wide and bright, little comes back. The levels of the bridge. */
export const DESK: Desk = {
  limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 52, spare: 0.01, hall: { seconds: 1.8, bright: 0.42, decay: 4, level: 0.5 },
  music: 0.34, drums: 0.8, open: 9000, crowd: { music: 52, all: 96, lead: 66 }, duck: { down: 0.01, up: 0.12, bed: 0.07 }, held: { verb: 0.12, follow: 0.016 }, wet: { keys: 0.4 * 0.3, lead: 0.4 * 0.3 }, leave: 0.4, doors: 'thin', bends: true,
};

export type Act = 'beam' | 'balls' | 'topple' | 'bite';
export type Fx = 'flap' | 'dive' | 'swing' | 'spark' | 'cage' | 'join' | 'mate' | 'near' | 'pass' | 'bump' | 'hurt' | 'evade' | 'return' | 'struck' | 'hot' | 'chain' | 'snapped' | 'ready' | 'rayOn' | 'rayOff'
  | 'wing' | 'shieldOn' | 'shieldOff' | 'chapter' | 'takeoff' | 'netbreak' | 'caught' | 'won' | 'lost' | 'retry' | 'pause' | 'resume' | 'beam' | 'balls' | 'topple' | 'bite' | 'spit' | 'crash' | 'chomp'
  // the Tower of the Sun
  | 'melt' | 'clean' | 'smash' | 'burst' | 'creak' | 'jaw' | 'freed' | 'swallow' | 'burp' | 'stuck' | 'clock' | 'tail' | 'splash' | 'updraft' | 'firework';
/** [level, how far the music dips (1 = not), seconds of the dip, reverb] */
export const FX: Record<Fx, readonly [number, number, number, number]> = {
  flap: [1.5, 1, 0, 0.12], dive: [1.3, 1, 0, 0.15], swing: [1.8, 1, 0, 0.15], spark: [0.6, 1, 0, 0.35], cage: [1.3, 0.6, 0.25, 0.3], join: [1.1, 0.75, 0.3, 0.25], mate: [1, 0.7, 0.35, 0.25], near: [1.8, 1, 0, 0.12], pass: [1.1, 1, 0, 0.5],
  bump: [1.3, 0.8, 0.2, 0.15], hurt: [1.4, 0.45, 0.4, 0.15], evade: [1.1, 0.85, 0.2, 0.3], return: [1.3, 0.75, 0.2, 0.3], struck: [1, 0.55, 0.35, 0.3], hot: [1.1, 0.55, 0.45, 0.4], chain: [1.2, 0.5, 0.3, 0.3], snapped: [1.3, 0.25, 0.9, 0.45], ready: [1.1, 0.5, 0.6, 0.35], rayOn: [1.1, 0.5, 0.5, 0.35], rayOff: [0.8, 1, 0, 0.25],
  wing: [0.35, 1, 0, 0.3], shieldOn: [1.1, 1, 0, 0.2], shieldOff: [1.8, 1, 0, 0.15], chapter: [1.1, 0.8, 0.3, 0.35], takeoff: [1.2, 0.8, 0.6, 0.3], netbreak: [1.2, 0.3, 1.4, 0.4], caught: [1.2, 0.35, 1.6, 0.5], won: [1.4, 0.8, 0.5, 0.5], lost: [0.9, 0.4, 1.1, 0.4], retry: [1, 0.8, 0.2, 0.2], pause: [0.85, 1, 0, 0.2], resume: [0.98, 1, 0, 0.2],
  beam: [1, 0.45, 1.3, 0.3], balls: [1.3, 0.45, 1.2, 0.2], topple: [1.1, 0.45, 1.3, 0.35], bite: [1.2, 0.45, 1.1, 0.2],
  spit: [1.1, 0.75, 0.2, 0.2], crash: [1.1, 0.55, 0.5, 0.3], chomp: [1.2, 0.6, 0.3, 0.2],
  melt: [0.8, 0.9, 0.2, 0.4], clean: [1.1, 1, 0, 0.35], smash: [1.2, 0.55, 0.4, 0.3], burst: [0.95, 0.45, 0.8, 0.4], creak: [1.1, 0.7, 0.4, 0.25], jaw: [1.5, 0.65, 0.18, 0.3], freed: [1.15, 0.5, 0.35, 0.4], swallow: [0.72, 0.35, 1, 0.25], burp: [0.9, 0.45, 0.7, 0.3], stuck: [0.9, 0.5, 1.6, 0.35],
  clock: [0.9, 0.8, 0.4, 0.5], tail: [1.15, 0.9, 0.2, 0.2], splash: [1, 0.4, 0.9, 0.45], updraft: [0.9, 1, 0, 0.4], firework: [0.68, 1, 0, 0.45],
};
const SMALL: ReadonlySet<Fx> = new Set<Fx>(['spark', 'wing', 'near', 'pass', 'flap', 'mate', 'melt', 'firework']);
/** The same noise twice within this is one noise: sparks and struck lights come in heaps. */
const ONCE = 0.045;
const RIFFS = [['sawtooth', 1, 0.2], ['triangle', 0.5, 0.18], ['sawtooth', 1.005, 0.14]] as const;

export abstract class FlightNoises extends Synth<FlightView, 'flight', Hum> {
  /** Length of a sixteenth, transposition: written by the player of the song. */
  protected dur = 0.11; protected song = 0; /** the band is in minor (the tower): what rings over it leaves the bright third out */ protected dark = false;
  protected last: Partial<Record<Fx, number>> = {};
  /** Warnings under way: long noises that must end when the game is paused or starts over. */
  private alarms = new Set<Out>();

  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  /** When it gets crowded the glitter goes first, then the ground, then the beat; the tune is the last. */
  protected override startMusic() { const e = super.startMusic(); e.keys.most = 48; e.low.most = 60; e.drums.most = 64; return e; }

  /** `x`: which one of a family (row of sparks, count of pups, seconds of a warning), `at` seconds from now. */
  protected fx(name: Fx, pan = 0, x = 0, gain = 1, at = 0) {
    const t = this.ctx!.currentTime + at, was = this.last[name]; if ((was !== undefined && Math.abs(t - was) < ONCE) || this.live >= DESK.crowd.all) return;
    this.last[name] = t; const [trim, depth, seconds, verb] = FX[name], out = this.channel(trim * gain, clamp(pan, -0.8, 0.8), verb); if (SMALL.has(name)) out.most = CHATTER; this.dipTo(depth, seconds + at);
    if (name === 'beam' || name === 'balls' || name === 'topple' || name === 'bite') { this.alarms.add(out); const free = out.onEmpty!; out.onEmpty = () => { this.alarms.delete(out); free(); }; }
    this.sound(name, out, t, x); if (!out.live.size) out.onEmpty!();
  }
  protected silenceAlarms() {
    const t = this.ctx!.currentTime;
    for (const o of this.alarms) { (o.dest as GainNode).gain.setTargetAtTime(0, t, 0.02); for (const s of o.live) s.stop(t + 0.1); }
    this.alarms.clear();
  }

  private sound(name: Fx, out: Out, t: number, x: number) {
    const v = 0.97 + Math.random() * 0.06, key = this.song, dark = this.dark, T = (o: Tone, at = 0) => this.t(out, t + at, o), N = (o: Noise, at = 0) => this.n(out, t + at, o);
    const bell = (m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m), dur, gain, attack: 0.003, pure: true }, at); T({ freq: hz(m) * 2.76, dur: dur * 0.4, gain: gain * 0.25, pure: true }, at); };
    const sweep = (from: number, to: number, dur: number, gain: number, q = 1.4, attack = 0.01, at = 0) => N({ dur, gain, attack, filter: { type: 'bandpass', freq: from * v, to: to * v, q } }, at);
    const thump = (from: number, to: number, dur: number, gain: number, at = 0) => T({ freq: from * v, to: to * v, glide: dur * 0.55, dur, gain, attack: 0.002, hold: dur * 0.12 }, at);
    const crunch = (freq: number, dur: number, gain: number, at = 0) => N({ dur, gain, attack: 0.001, rate: 0.6 * v, filter: { type: 'lowpass', freq: freq * v, to: freq * 0.22 } }, at);
    const snap = (gain: number, at = 0) => N({ dur: 0.05, gain: gain * 1.35, attack: 0.0015, filter: { type: 'bandpass', freq: 4800, q: 0.6 } }, at);
    const metal = (freqs: readonly number[], dur: number, gain: number, cut = 2600, at = 0) => freqs.forEach((f, i) => T({ type: 'square', freq: f * v, dur: dur * (1 - i * 0.13), gain: gain * (1 - i * 0.15), attack: 0.001, filter: { type: 'lowpass', freq: cut, to: cut * 0.35 } }, at));
    /** Bronze that was struck and hums on: partials that do not belong together. */
    const gong = (f: number, dur: number, gain: number, at = 0) => { for (const [r, g, d] of [[1, 1, 1], [2.02, 0.5, 0.7], [2.74, 0.34, 0.5], [4.1, 0.2, 0.3]]) T({ type: r > 2 ? 'sine' : 'triangle', freq: f * r * v, dur: dur * d, gain: gain * g, attack: 0.002, vib: r === 1 ? { rate: 5, depth: 9 } : undefined }, at); };
    const chord = (ms: readonly number[], dur: number, gain: number, at = 0, cut = 2600, attack = 0.02) => ms.forEach((m, i) => T({ type: 'sawtooth', freq: hz(m), detune: i * 5 - 6, dur, gain, attack, hold: dur * 0.3, pure: true, filter: { type: 'lowpass', freq: 700, to: cut, time: 0.12 + attack } }, at));
    const crackle = (n: number, span: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) N({ dur: 0.014 + 0.016 * Math.random(), gain: gain * (0.45 + 0.75 * Math.random()), attack: 0.0015, filter: { type: 'bandpass', freq: 1900 + 2600 * Math.random(), q: 2.2 } }, at + span * (i + 0.8 * Math.random()) / n); };
    /** Stones: `n` sharp grains over `span` seconds. */
    const rubble = (n: number, span: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) { const f = 280 + ((i * 7) % 5) * 210; N({ dur: 0.06, gain: gain * (1 - 0.5 * i / n), attack: 0.002, filter: { type: 'bandpass', freq: f, to: f * 0.6, q: 2.5 } }, at + (i + Math.random() * 0.6) * span / n); } };
    /** The great dragon: a saw that rattles, an octave of breath over it. */
    const growl = (from: number, to: number, dur: number, gain: number, at = 0, attack = 0.12) => {
      T({ type: 'sawtooth', freq: from * v, to: to * v, dur, gain, attack: dur * attack, hold: dur * 0.3, trem: { rate: 29, depth: 0.7 }, filter: { type: 'lowpass', freq: 1500, to: 420, q: 2 } }, at); T({ type: 'sawtooth', freq: from * 1.51 * v, to: to * 1.47 * v, dur: dur * 0.85, gain: gain * 0.5, attack: dur * attack, trem: { rate: 37, depth: 0.8 }, filter: { type: 'bandpass', freq: 1100, to: 520, q: 1.5 } }, at);
      N({ dur, gain: gain * 1.6, attack: dur * attack, trem: { rate: 31, depth: 0.8 }, filter: { type: 'bandpass', freq: 620, to: 300, q: 1.2 } }, at);
    };
    /** Wings of leather: air pushed down, then a soft slap. `size` 1 = the great dragon. */
    const wing = (gain: number, at = 0, gap = 0.3, size = 1) => { N({ dur: gap * 0.9, gain, attack: gap * 0.4, filter: { type: 'bandpass', freq: 220 / size, to: 850 / size, q: 1.2 } }, at); N({ dur: gap * 0.6, gain: gain * 1.1, attack: 0.012, filter: { type: 'lowpass', freq: 800 / size, to: 160 } }, at + gap * 0.4); thump(105 / size ** 0.5, 48, gap * 0.6, gain * 0.5, at + gap * 0.4); };
    /** A toy of rubber and tin: two quick bends; not a mouth. */
    const chirp = (m: number, gain: number, at = 0, dur = 0.07) => { T({ freq: hz(m) * v, to: hz(m + 8) * v, dur, gain, attack: 0.008, hold: dur * 0.35 }, at); T({ freq: hz(m) * 2.76 * v, dur: dur * 0.6, gain: gain * 0.14, attack: 0.002 }, at); };
    switch (name) {
      // ── flying
      case 'flap': wing(0.75, 0, 0.3, 0.75); break;
      case 'wing': wing(1, 0, 0.42, 1.3); break;
      case 'dive': sweep(2600, 500, 0.5, 0.55, 1.1, 0.12); wing(0.3, 0, 0.16, 0.8); break; // the wings fold
      case 'near': sweep(420, 3600, 0.17, 1.05, 1.6, 0.11); sweep(3200, 300, 0.36, 0.95, 1.3, 0.03, 0.12); thump(130, 50, 0.16, 0.45, 0.11); break; // past the ear: up, then away and down
      case 'pass': bell(74 + key, 0.9, 0.2, 0); bell(81 + key, 1.1, 0.12, 0.06); sweep(900, 2600, 0.3, 0.18, 1.6, 0.12); break;
      case 'spark': { const i = x % 24; T({ type: 'triangle', freq: hz(rung(i < 13 ? i : 24 - i, dark) + 12 + key), dur: 0.16, gain: 0.2, attack: 0.002, pure: true }); T({ freq: hz(rung(i < 13 ? i : 24 - i, dark) + 24 + key), dur: 0.07, gain: 0.05, pure: true }); break; }
      // ── the sword
      case 'swing': sweep(700, 3600, 0.22, 0.75, 1.6, 0.07); T({ freq: hz(69 + key), to: hz(81 + key), dur: 0.2, gain: 0.09, attack: 0.05 }); bell(86 + key, 0.18, 0.05, 0.05); break;
      case 'shieldOn': [62, 69, 74].forEach((m, i) => T({ type: 'triangle', freq: hz(m + key - 5), to: hz(m + key), glide: 0.08, dur: 0.32, gain: 0.2, attack: 0.012 }, i * 0.022)); sweep(700, 3200, 0.22, 0.24, 2, 0.07); break;
      case 'shieldOff': T({ type: 'triangle', freq: hz(69 + key), to: hz(62 + key), dur: 0.18, gain: 0.22, attack: 0.01 }); break;
      // ── the pups
      case 'cage': snap(0.8); metal([523, 831, 1397], 0.28, 0.16, 4600); gong(392, 0.6, 0.22); for (let i = 0; i < 5; i++) T({ freq: (1500 + 260 * ((i * 3) % 5)) * v, dur: 0.12, gain: 0.13 * 0.85 ** i, attack: 0.0015 }, 0.06 + i * 0.055); break; // the gold bursts and rains
      case 'join': { const m = 82 + 2 * Math.min(6, x); wing(0.3, 0, 0.14, 0.55); chirp(m, 0.26, 0.04); chirp(m + 4, 0.24, 0.13); chirp(m + 7, 0.22, 0.23, 0.11); bell(rung(x + 4) + key, 0.6, 0.14, 0.23); break; }
      case 'mate': chirp(90, 0.24, 0); T({ freq: hz(88) * v, to: hz(79), dur: 0.16, gain: 0.22, attack: 0.01 }, 0.1); T({ freq: hz(84) * v, to: hz(72), dur: 0.3, gain: 0.2, attack: 0.02, vib: { rate: 11, depth: 90 } }, 0.28); wing(0.25, 0.15, 0.14, 0.55); wing(0.18, 0.3, 0.14, 0.55); break;
      // ── blows
      case 'bump': thump(180, 70, 0.18, 0.7); crunch(1700, 0.16, 0.6); rubble(3, 0.18, 0.3, 0.04); break;
      case 'hurt': thump(155, 58, 0.28, 1); crunch(1100, 0.18, 0.7); snap(0.3); for (const d of [0, 1]) T({ type: 'triangle', freq: hz(62 + key + d), to: hz(50 + key + d), dur: 0.36, gain: 0.3, pure: true, filter: { type: 'lowpass', freq: 2200, to: 500 } }, 0.02); break;
      case 'evade': bell(74 + key, 0.16, 0.2); bell(81 + key, 0.32, 0.24, 0.075); break;
      case 'return': bell(81 + key, 0.25, 0.28); bell(88 + key, 0.45, 0.26, 0.06); sweep(1200, 4200, 0.24, 0.3, 2, 0.02); break; // back where it came from
      case 'struck': thump(130, 45, 0.45, 0.85); crunch(2400, 0.25, 0.7); crackle(6, 0.3, 0.55, 0.02); growl(260, 130, 0.55, 0.45, 0.07, 0.05); break;
      case 'hot': [86, 93, 98].forEach((m, i) => { T({ freq: hz(m + key), dur: 0.55, gain: 0.2 - 0.03 * i, attack: 0.004, trem: { rate: 14, depth: 0.5 }, pure: true }, i * 0.07); T({ freq: hz(m + key) * 2.76, dur: 0.08, gain: 0.05, pure: true }, i * 0.07); }); bell(86 + key, 0.7, 0.18, 0.26); break; // glass: now
      case 'chain': { const clean = x > 0.5; snap(clean ? 1 : 0.6); metal([330, 523, 831], clean ? 0.34 : 0.18, clean ? 0.22 : 0.16, clean ? 3800 : 2400); gong(clean ? 277 : 233, clean ? 0.9 : 0.45, clean ? 0.3 : 0.2); if (clean) { thump(170, 60, 0.3, 0.7); bell(81 + key, 0.6, 0.2, 0.03); } break; }
      case 'snapped': // the big break, then the whole net sags
        snap(1.1); thump(150, 42, 0.6, 1); gong(174.6, 1.6, 0.42); metal([311, 523, 830], 0.6, 0.14, 3000); crunch(3000, 0.4, 0.8); for (let i = 0; i < 7; i++) metal([(i % 3 ? 740 : 494) - 30 * i, 1175 - 50 * i], 0.11, 0.12 * 0.88 ** i, 3600, 0.16 + i * 0.09);
        T({ type: 'sawtooth', freq: 147, to: 62, dur: 1.3, gain: 0.2, attack: 0.08, hold: 0.4, vib: { rate: 7, to: 3, depth: 130 }, filter: { type: 'lowpass', freq: 900, to: 220, q: 2 } }, 0.2); if (x > 0.5) chord([62, 69, 74, 78].map((m) => m + key), 1.2, 0.07, 0.05, 3600); break;
      // ── light
      case 'ready': [62, 69, 74].forEach((m, i) => { bell(m + 12 + key, i > 1 ? 1 : 0.3, 0.22, i * 0.12); T({ type: 'sawtooth', freq: hz(m + key), dur: i > 1 ? 0.75 : 0.15, gain: 0.14, attack: 0.012, hold: i > 1 ? 0.32 : 0.05, pure: true, filter: { type: 'lowpass', freq: 900, to: 3200, time: 0.08 } }, i * 0.12); }); sweep(700, 4600, 0.5, 0.22, 1.5, 0.33); break; // the leap of the theme
      case 'rayOn': sweep(260, 5200, 0.3, 0.9, 1, 0.22); thump(110, 50, 0.6, 0.6, 0.22); chord([50, 57, 62, 66].map((m) => m + key), 1.2, 0.09, 0.2, 4200); for (let i = 0; i < 5; i++) bell(rung(6 + i) + 12 + key, 0.5, 0.1, 0.25 + i * 0.06); break;
      case 'rayOff': sweep(3600, 600, 0.45, 0.45, 1.2, 0.03); T({ type: 'triangle', freq: hz(74 + key), to: hz(62 + key), dur: 0.35, gain: 0.14, attack: 0.02 }); break;
      // ── warnings: one clear sign each; x = seconds until it happens
      case 'beam': // he draws breath: air and growl climb and climb
        N({ dur: x, gain: 0.85, attack: x * 0.9, filter: { type: 'bandpass', freq: 280, to: 2600, q: 1.6 } }); T({ type: 'sawtooth', freq: 62, to: 190, dur: x, gain: 0.34, attack: x * 0.75, trem: { rate: 17, to: 34, depth: 0.7 }, filter: { type: 'lowpass', freq: 380, to: 1700, q: 2 } }); N({ dur: x, gain: 0.4, attack: x * 0.6, trem: { rate: 26, depth: 0.8 }, filter: { type: 'bandpass', freq: 420, to: 700, q: 1.2 } }); break;
      case 'balls': // fire crackles in his throat, thicker and thicker
        crackle(9, x * 0.5, 0.6); crackle(16, x * 0.5, 0.95, x * 0.5); N({ dur: x, gain: 0.4, attack: x * 0.85, trem: { rate: 21, depth: 0.6 }, filter: { type: 'highpass', freq: 3200 } }); for (let i = 0; i < 3; i++) thump(120 + 45 * i, 70, 0.12, 0.5, i * x * 0.28); break;
      case 'topple': // stone that groans before it gives
        for (const [f, k] of [[92, 1], [139, 0.5]]) T({ type: 'sawtooth', freq: f * v, to: f * 0.62, dur: x, gain: 0.3 * k, attack: x * 0.35, hold: x * 0.35, vib: { rate: 6, to: 11, depth: 110 }, filter: { type: 'bandpass', freq: 340, to: 600, q: 2.6 } });
        N({ dur: x, gain: 0.8, attack: x * 0.6, rate: 0.4, filter: { type: 'lowpass', freq: 420, to: 160 } }); rubble(7, x * 0.8, 0.5, x * 0.15); gong(138, 0.9, 0.2); break;
      case 'bite': // jaws click twice beside you, then he snarls
        snap(0.8); snap(0.9, 0.16); thump(240, 90, 0.08, 0.5); thump(260, 90, 0.08, 0.6, 0.16); growl(120, 250, Math.max(0.5, x - 0.3), 0.55, 0.28, 0.6); break;
      // ── the attack itself: the warning has said what, this says now (the jet is a held voice)
      case 'spit': for (let i = 0; i < 3; i++) { thump(210, 80, 0.14, 0.6, i * 0.11); sweep(700, 2400, 0.22, 0.6, 1, 0.02, i * 0.11); crackle(3, 0.14, 0.4, i * 0.11); } break;
      case 'crash': thump(110, 40, 0.7, 1); crunch(1800, 0.7, 0.9); gong(139, 0.8, 0.18); rubble(8, 0.7, 0.55, 0.05); break; // the tower comes down
      case 'chomp': snap(1.1); thump(280, 75, 0.16, 0.85); crunch(2600, 0.12, 0.7); growl(230, 110, 0.35, 0.4, 0.04, 0.05); break;
      // ── the Tower of the Sun
      case 'melt': // the sun goes through a floor: gold that hisses, a warm gong under it
        N({ dur: 0.75, gain: 0.42, attack: 0.05, filter: { type: 'bandpass', freq: 3000 * v, to: 900, q: 0.8 } }); gong(146.8, 1.3, 0.3, 0.02); T({ type: 'triangle', freq: 220, dur: 1, gain: 0.12, attack: 0.05 }, 0.02); break;
      case 'clean': { // through the hole: the air closes behind him, and a chime, one step higher each time
        const i = Math.min(12, Math.max(0, x - 1)); sweep(500, 3400, 0.16, 0.7, 1.4, 0.1); sweep(3000, 380, 0.4, 0.6, 1.2, 0.03, 0.11); [0, 2, 4].forEach((d, n) => bell(rung(i + d + 1, dark) + 12 + key, n > 1 ? 0.75 : 0.3, 0.17, 0.07 + n * 0.065)); break; }
      case 'smash': // with his head through the stone: near, dull, then the pieces
        thump(150, 46, 0.5, 1); N({ dur: 0.34, gain: 1, attack: 0.002, rate: 0.5, filter: { type: 'lowpass', freq: 950, to: 180 } }); rubble(9, 0.6, 0.55, 0.06); T({ type: 'triangle', freq: 330 * v, dur: 0.35, gain: 0.12, vib: { rate: 9, depth: 60 } }, 0.05); break;
      case 'burst': // he comes through the wall, and roars into the shaft
        thump(125, 38, 0.8, 1); crunch(2100, 0.55, 0.9); rubble(12, 1, 0.6, 0.05); growl(105, 175, 1.25, 0.62, 0.22, 0.25); wing(0.6, 0.5, 0.42, 1.3); break;
      case 'creak': // the jaws open wide: a gate that wants oil
        for (const [f, d, a] of [[196, 0.42, 0], [233, 0.3, 0.38]]) T({ type: 'sawtooth', freq: f * v, to: f * 1.5, dur: d, gain: 0.24, attack: d * 0.3, hold: d * 0.4, trem: { rate: 24, to: 38, depth: 0.9 }, filter: { type: 'bandpass', freq: 700, to: 1200, q: 3 } }, a); snap(0.5, 0.02); growl(130, 95, 0.5, 0.35, 0.1, 0.1); break;
      case 'jaw': { // light on a tooth: plink; the fewer are left, the higher
        const m = 74 + 12 - 2.4 * Math.min(5, x); snap(0.7); thump(230, 110, 0.12, 0.5); sweep(1600, 4200, 0.14, 0.4, 1.6, 0.01); bell(Math.round(m) + key, 0.55, 0.3, 0.015); T({ freq: hz(Math.round(m) + 19 + key), dur: 0.12, gain: 0.1, attack: 0.001, pure: true }, 0.02); T({ type: 'triangle', freq: 190 * v, to: 250, dur: 0.14, gain: 0.16, vib: { rate: 22, depth: 80 } }, 0.05); break; }
      case 'freed': // pop, he yelps, and it rains light
        T({ freq: 260, to: 940, glide: 0.07, dur: 0.12, gain: 0.7, attack: 0.002 }); snap(0.7, 0.05); thump(190, 60, 0.3, 0.6, 0.04); T({ type: 'sawtooth', freq: 330 * v, to: 560, glide: 0.11, dur: 0.24, gain: 0.2, attack: 0.01, hold: 0.09, vib: { rate: 24, depth: 60 }, filter: { type: 'bandpass', freq: 800, to: 1300, q: 1.6 } }, 0.16); T({ type: 'sawtooth', freq: 520 * v, to: 250, dur: 0.34, gain: 0.17, attack: 0.02, vib: { rate: 13, depth: 90 }, filter: { type: 'bandpass', freq: 1200, to: 600, q: 1.6 } }, 0.38);
        for (let i = 0; i < 7; i++) bell(rung(5 + i, dark) + 12 + key, 0.55, 0.13, 0.08 + i * 0.05); break;
      case 'swallow': // GULP: it slides down his long neck, then his belly gurgles
        snap(0.6); thump(260, 80, 0.12, 0.8); T({ freq: 190, to: 520, glide: 0.11, dur: 0.15, gain: 0.75, attack: 0.008, hold: 0.06 }, 0.13); T({ freq: 560, to: 88, glide: 0.4, dur: 0.5, gain: 0.7, attack: 0.012, hold: 0.22 }, 0.28); thump(120, 50, 0.3, 0.8, 0.68);
        for (let i = 0; i < 7; i++) { const f = [150, 210, 128, 236, 165, 260, 140][i] * v; T({ freq: f, to: f * 1.7, glide: 0.07, dur: 0.11, gain: 0.3 - 0.02 * i, attack: 0.012, hold: 0.03 }, 0.95 + i * 0.095 + 0.03 * Math.random()); } break;
      case 'burp': // a burp, and out comes the fire with the sun
        for (const [r, g] of [[1, 0.42], [1.5, 0.2]]) T({ type: 'sawtooth', freq: 96 * r * v, to: 64 * r, dur: 0.55, gain: g, attack: 0.03, hold: 0.3, trem: { rate: 19, to: 11, depth: 0.85 }, filter: { type: 'lowpass', freq: 1100, to: 420, q: 2.5 } }); N({ dur: 1, gain: 0.95, attack: 0.16, filter: { type: 'bandpass', freq: 380, to: 1900, time: 0.35, q: 0.7 } }, 0.3); thump(130, 45, 0.5, 0.7, 0.32); crackle(12, 0.8, 0.5, 0.4); break;
      case 'stuck': // the wheels bite on his tail, slower, slower, stop; and a sad horn
        for (let i = 0, a = 0; i < 9; i++) { snap(0.55 - 0.02 * i, a); metal([196 - 9 * i, 311 - 12 * i], 0.1, 0.15, 1700, a); a += 0.055 + 0.013 * i; } T({ type: 'sawtooth', freq: 165, to: 58, dur: 1, gain: 0.26, attack: 0.03, hold: 0.45, trem: { rate: 30, to: 7, depth: 0.85 }, filter: { type: 'bandpass', freq: 900, to: 320, q: 1.5 } }); thump(120, 44, 0.4, 0.9, 1); gong(110, 0.9, 0.2, 1);
        [58, 57, 56, 55].forEach((m, i) => { const d = i > 2 ? 0.95 : 0.26; T({ type: 'sawtooth', freq: hz(m) * 0.97, to: hz(m), glide: 0.05, dur: d, gain: 0.27, attack: 0.025, hold: d * 0.55, vib: i > 2 ? { rate: 5.5, depth: 55 } : undefined, filter: { type: 'lowpass', freq: 420, to: 1250, time: 0.1, q: 2 } }, 1.2 + i * 0.3); }); break;
      case 'clock': gong(146.8, 1.9, 0.42); gong(220, 1.2, 0.14, 0.01); for (let i = 0; i < 5; i++) snap(0.22 + 0.05 * i, 0.5 + i * 0.075); break; // the great clock strikes, a ratchet runs
      case 'tail': sweep(160, 900, 0.3, 1, 1.1, 0.22); sweep(1000, 130, 0.5, 0.95, 1, 0.03, 0.27); thump(95, 45, 0.3, 0.5, 0.24); break; // heavy, slow, close
      case 'splash': // the lake stands up in a crown, falls back in drops, and light goes through it
        thump(110, 40, 0.7, 1); N({ dur: 1.5, gain: 0.85, attack: 0.02, filter: { type: 'lowpass', freq: 4200, to: 420 } }); sweep(500, 2600, 0.7, 0.55, 0.8, 0.25, 0.05); for (let i = 0; i < 9; i++) { const f = 620 + 170 * ((i * 5) % 7); T({ freq: f, to: f * 1.6, glide: 0.04, dur: 0.07, gain: 0.12, attack: 0.004 }, 0.55 + i * 0.09 + 0.04 * Math.random()); } chord([62, 66, 69, 74, 78], 1.8, 0.075, 0.38, 4200, 0.05); break;
      case 'updraft': sweep(260, 2600, 1.6, 0.6, 0.8, 1.1); for (let i = 0; i < 8; i++) bell(rung(2 + i) + 12, 0.7, 0.1, 0.35 + i * 0.11); break;
      case 'firework': { // up it goes, and opens; every third is another kind
        const kind = x % 3, up = 0.2 + 0.05 * kind; T({ freq: 520 * v, to: [1500, 1150, 1800][kind], glide: up, dur: up + 0.04, gain: 0.09, attack: 0.04, vib: { rate: 26, depth: 45 } }); sweep(900, 2600, up, 0.16, 2, up * 0.5); thump([170, 125, 210][kind], 55, 0.32, 0.75, up); N({ dur: 0.35, gain: 0.5, attack: 0.002, filter: { type: 'lowpass', freq: 2600, to: 320 } }, up);
        if (kind === 0) crackle(12, 0.7, 0.42, up + 0.1); else if (kind === 1) for (let i = 0; i < 6; i++) bell(rung(8 - i) + 12 + key, 0.5, 0.11, up + 0.05 + i * 0.07); else { crackle(5, 0.25, 0.35, up + 0.05); thump(240, 90, 0.16, 0.4, up + 0.3); crackle(7, 0.4, 0.35, up + 0.34); } break; }
      // ── moments
      case 'chapter': [62, 69, 74].forEach((m, i) => bell(m + 12 + key, 0.7, 0.2, i * 0.11)); sweep(500, 2600, 0.6, 0.24, 1.2, 0.35); break;
      case 'takeoff': for (let i = 0; i < 4; i++) wing(0.95 - 0.12 * i, 0.3 * i, 0.3, 0.8); sweep(300, 3000, 1.4, 0.45, 0.9, 0.9, 0.3); chirp(86, 0.18, 0.55); break;
      case 'netbreak': // the net tears, the sun drops through the clouds
        snap(1.1); gong(146.8, 1.8, 0.36); metal([311, 523, 830], 0.7, 0.14, 2600); growl(330, 98, 1.2, 0.45, 0.15, 0.05); for (let i = 0; i < 6; i++) snap(0.55 * 0.85 ** i, 0.1 + i * 0.09);
        T({ type: 'sawtooth', freq: hz(74), to: hz(38), dur: 1.8, gain: 0.14, attack: 0.1, hold: 0.6, filter: { type: 'lowpass', freq: 2600, to: 300 } }, 0.25); sweep(4800, 260, 1.8, 0.7, 0.9, 0.2, 0.25); break;
      case 'caught': // the sun in the sword: warm light over everything
        thump(120, 48, 0.8, 0.7); chord([38, 50, 57, 62, 66, 69, 74], 2.6, 0.085, 0.02, 4200, 0.12); for (let i = 0; i < 9; i++) bell(rung(4 + i) + 12, 0.9, 0.14, 0.1 + i * 0.09); sweep(900, 6500, 1.6, 0.2, 0.9, 0.7); break;
      case 'won': for (let i = 0; i < 9; i++) bell(rung(i + 3), 0.9, 0.15, i * 0.065); break;
      case 'lost': [62, 58, 60, 65].forEach((m, i) => { T({ type: 'triangle', freq: hz(m), dur: 0.8, gain: 0.3, attack: 0.04, pure: true }, i * 0.28); T({ freq: hz(m - 12), dur: 0.8, gain: 0.2, attack: 0.04, pure: true }, i * 0.28); }); break; // ends upwards: once more
      case 'retry': [62, 69, 74].forEach((m, i) => bell(m, 0.35, 0.3, i * 0.08)); break;
      case 'pause': [69, 62].forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008, pure: true }, i * 0.11)); break;
      case 'resume': [62, 69].forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008, pure: true }, i * 0.1)); break;
    }
  }

  // ── the band: the voices of the bridge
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
      case 'bass': this.t(low, t, { type: 'triangle', freq: f, dur: d, gain: 0.36 * g, attack: 0.005, hold: d * 0.5 }); this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: Math.min(d, 0.4), gain: 0.17 * g, attack: 0.004, hold: Math.min(d, 0.4) * 0.3, filter: { type: 'lowpass', freq: 1500, to: 320, q: 2 } }); break;
      case 'tuba': this.t(low, t, { type: 'triangle', freq: f * 0.94, to: f, glide: 0.05, dur: d + 0.05, gain: 0.44 * g, attack: 0.022, hold: d * 0.5 }); this.t(low, t, { type: 'sawtooth', freq: f * 0.94, to: f, glide: 0.05, dur: d + 0.05, gain: 0.2 * g, attack: 0.025, hold: d * 0.45, filter: { type: 'lowpass', freq: 260, to: 850, time: 0.07, q: 1.5 } }); break;
      case 'riff': for (const [type, k, l] of RIFFS) this.t(lead, t, { type, freq: f * k, dur: d + 0.03, gain: l * g, attack: 0.012, hold: d * 0.5, filter: { type: 'lowpass', freq: 380, to: 1900, time: 0.07, q: 1.6 } }); break; // low brass
      case 'pad': for (const detune of [-9, 9]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.2, gain: 0.03 * g, attack: 0.2, hold: d * 0.65, filter: { type: 'lowpass', freq: 1500, q: 0.3 } }); break;
      case 'choir': this.t(lead, t, { type: 'sawtooth', freq: f * 2, detune: x.m % 5 * 3 - 6, dur: d + 0.2, gain: 0.12 * g, attack: 0.16, hold: d * 0.6, filter: { type: 'bandpass', freq: 620, to: 1050, time: Math.min(2, d * 0.5), q: 1.6 } }); break;
      case 'string': this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.16, gain: 0.08 * g, attack: 0.008, filter: { type: 'lowpass', freq: 3600, to: 1100, time: 0.12, q: 0.8 } }); break;
      case 'pluck': this.t(keys, t, { type: 'triangle', freq: f, dur: 0.34, gain: 0.24 * g, attack: 0.002 }); this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.16, gain: 0.13 * g, attack: 0.002, filter: { type: 'lowpass', freq: 5200, to: 600, time: 0.1, q: 1.5 } }); break;
      case 'chime': this.t(keys, t, { freq: f, dur: Math.min(0.8, d + 0.2), gain: 0.22 * g, attack: 0.002 }); this.t(keys, t, { freq: f * 2.76, dur: 0.09, gain: 0.05 * g, attack: 0.001 }); break;
      case 'horn': this.t(lead, t, { type: 'sawtooth', freq: f * 0.985, to: f, glide: 0.04, dur: d + 0.08, gain: 0.17 * g, attack: 0.025, hold: d * 0.6, vib: d > 0.4 ? { rate: 5, depth: 9 } : undefined, filter: { type: 'lowpass', freq: 520, to: 1700, time: 0.09, q: 1 } }); this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.08, gain: 0.2 * g, attack: 0.02, hold: d * 0.6 }); break;
      case 'brass': for (const detune of [-6, 6]) this.t(lead, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.06, gain: 0.12 * g, attack: 0.016, hold: d * 0.65, filter: { type: 'lowpass', freq: 700, to: 3300, time: 0.08, q: 1.3 } }); this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.04, gain: 0.08 * g, hold: d * 0.6 }); break;
      case 'second': this.t(lead, t, { type: 'sawtooth', freq: f, detune: -4, dur: d + 0.05, gain: 0.1 * g, attack: 0.02, hold: d * 0.6, filter: { type: 'lowpass', freq: 650, to: 2000, time: 0.085 } }); break;
      case 'tick': this.t(dr, t, { freq: f, to: f * 0.94, dur: 0.05, gain: 0.3 * g, attack: 0.001 }); this.n(dr, t, { dur: 0.018, gain: 0.3 * g, attack: 0.001, filter: { type: 'bandpass', freq: f * 2.4, q: 3 } }); break; // a clock: dry and small
      case 'wood': this.t(dr, t, { type: 'triangle', freq: f * 1.04, to: f, glide: 0.015, dur: 0.085, gain: 0.34 * g, attack: 0.001 }); this.t(dr, t, { freq: f * 2.7, dur: 0.03, gain: 0.1 * g, attack: 0.001 }); break;
      case 'heart': this.t(dr, t, { freq: 98, to: 52, glide: 0.09, dur: 0.24, gain: 1.05 * g, attack: 0.006, hold: 0.04 }); this.t(dr, t, { type: 'triangle', freq: 150, to: 90, glide: 0.05, dur: 0.12, gain: 0.3 * g, attack: 0.004 }); break;
      case 'soft': this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.12, gain: 0.24 * g, attack: 0.02, hold: d * 0.4 }); break;
    }
  }
}
