/**
 * The instrument under EclipseAudio (audio.ts): the desk, the band and every single noise of the eclipse (docs/ECLIPSA.md). All synthesised, no files, no voices.
 * What is yours rings and breathes, the shadows rustle and pop into glitter, the great dragon is air and low tones. Nothing high is loud.
 */
import { Synth, clamp, type Desk, type Epoch, type Noise, type Out, type Tone } from '../../comun/audio/synth.ts';
import { hz } from '../../comun/audio/level.ts';
import { rung } from '../../pod/view/audio-song.ts';
import type { EclipseView } from '../types.ts';

/** One note of the band; `len` in sixteenths. */
export interface Note { v: Lane; m: number; len: number; g: number }
export type Lane = 'kick' | 'snare' | 'hat' | 'taiko' | 'crash' | 'heart' | 'drone' | 'bass' | 'pad' | 'choir' | 'string' | 'pluck' | 'chime' | 'horn' | 'soft';
/** `beam` the body of the ray, `wideL`/`wideR` what power and pups add at the sides, `sing` the chord while he is painted, `glass` on a mirror, `fire` the dark fire of a clash, `wing` his slow beat in the dark. */
export type Hum = 'beam' | 'wideL' | 'wideR' | 'sing' | 'glass' | 'fire' | 'shield' | 'raise' | 'wing';

/** The night over the city: the levels of the flight, a little more room. */
export const DESK: Desk = {
  limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 46, spare: 0.01, hall: { seconds: 2.2, bright: 0.38, decay: 4, level: 0.5 },
  music: 0.34, drums: 0.8, open: 9000, crowd: { music: 48, all: 92, lead: 62 }, duck: { down: 0.02, up: 0.2, bed: 0.12 }, held: { verb: 0.14, follow: 0.05 }, wet: { keys: 0.45 * 0.3, lead: 0.45 * 0.3 }, leave: 0.4, doors: 'thin', bends: true,
};

export type Fx = 'lit' | 'dimmed' | 'mirrorOn' | 'mirrorOff' | 'turn' | 'behind' | 'swarm' | 'shade' | 'bitten' | 'warnBreath' | 'warnSwarm' | 'warnRain' | 'clash' | 'push' | 'clashWon' | 'clashLost'
  | 'eyes' | 'rain' | 'blocked' | 'hurt' | 'mate' | 'mateLost' | 'slash' | 'flap' | 'raise' | 'sunrise' | 'act' | 'eclipse' | 'mirrors' | 'dark' | 'last' | 'won' | 'lost' | 'retry' | 'pause' | 'resume'
  | 'inhale' | 'breath' | 'startled' | 'friend' | 'ascend' | 'leap' | 'pass' | 'step';
/** [level, how far the music dips (1 = not), seconds of the dip, reverb] */
export const FX: Record<Fx, readonly [number, number, number, number]> = {
  lit: [1, 0.8, 0.3, 0.4], dimmed: [1, 1, 0, 0.4], mirrorOn: [0.9, 1, 0, 0.45], mirrorOff: [0.7, 1, 0, 0.35], turn: [1.3, 0.8, 0.2, 0.25], behind: [1.1, 0.6, 0.5, 0.45], swarm: [1.3, 0.75, 0.6, 0.25], shade: [0.8, 1, 0, 0.35], bitten: [1.3, 0.6, 0.3, 0.2],
  warnBreath: [1.1, 0.4, 1.3, 0.3], warnSwarm: [1.2, 0.45, 1.1, 0.3], warnRain: [1.2, 0.45, 1.2, 0.35], clash: [1.1, 0.6, 0.5, 0.3], push: [1.2, 0.7, 0.2, 0.2], clashWon: [1.2, 0.35, 1.4, 0.5], clashLost: [1.1, 0.35, 1, 0.4],
  eyes: [1.1, 0.6, 0.5, 0.45], rain: [1, 1, 0, 0.35], blocked: [1.3, 0.8, 0.2, 0.2], hurt: [1.3, 0.45, 0.4, 0.15], mate: [1, 0.8, 0.3, 0.25], mateLost: [1, 0.7, 0.35, 0.25], slash: [1.6, 1, 0, 0.15], flap: [1.4, 1, 0, 0.12], raise: [1, 0.8, 0.3, 0.3], sunrise: [1.2, 0.4, 1.8, 0.55],
  act: [1, 0.8, 0.3, 0.4], eclipse: [1.1, 0.6, 1.2, 0.45], mirrors: [1, 0.8, 0.4, 0.45], dark: [1.1, 0.4, 1.4, 0.5], last: [1, 0.7, 0.6, 0.45], won: [1.3, 0.8, 0.5, 0.5], lost: [0.9, 0.4, 1.1, 0.4], retry: [1, 0.8, 0.2, 0.2], pause: [0.85, 1, 0, 0.2], resume: [0.95, 1, 0, 0.2],
  inhale: [0.8, 1, 0, 0.3], breath: [1, 0.6, 0.6, 0.3], startled: [1.1, 0.7, 0.3, 0.3], friend: [1.1, 0.6, 1, 0.45],
  ascend: [1.1, 0.55, 3, 0.55], leap: [1.3, 0.75, 0.5, 0.3], pass: [1.3, 0.7, 0.9, 0.25], step: [1.2, 0.45, 1.1, 0.55],
};
/** The same noise again within so many seconds is one noise (else 45 ms). */
const ONCE: Partial<Record<Fx, number>> = { shade: 0.09, inhale: 0.5, breath: 0.5, startled: 0.4, friend: 1, sunrise: 4, blocked: 0.08, dimmed: 0.25 };

export abstract class EclipseNoises extends Synth<EclipseView, 'eclipse', Hum> {
  /** Length of a sixteenth: written by the player of the song. */
  protected dur = 0.11;
  private last: Partial<Record<Fx, number>> = {};
  /** Warnings under way: long noises that must end when the game is paused or starts over. */
  private alarms = new Set<Out>();
  /** The last pop of a shadow, so that the next is another. */
  private popped = -1;

  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  /** When it gets crowded the glitter goes first, then the ground, then the beat; the tune is the last. */
  protected override startMusic() { const e = super.startMusic(); e.keys.most = 44; e.low.most = 56; e.drums.most = 60; return e; }

  /** `x`: which one of a family (rung of a chime, seconds of a warning), `at` seconds from now. */
  protected fx(name: Fx, pan = 0, x = 0, gain = 1, at = 0) {
    const t = this.ctx!.currentTime + at, was = this.last[name]; if ((was !== undefined && Math.abs(t - was) < (ONCE[name] ?? 0.045)) || this.live >= DESK.crowd.all) return;
    this.last[name] = t; const [trim, depth, seconds, verb] = FX[name], p = clamp(pan, -0.8, 0.8), out = this.channel(trim * gain, p, verb, t, name === 'pass' ? -p : p, name === 'pass' ? 1.1 : 0); /* what flies by crosses over */ if (name === 'shade' || name === 'flap' || name === 'rain') out.most = 72; this.dipTo(depth, seconds + at);
    if (name === 'warnBreath' || name === 'warnSwarm' || name === 'warnRain') { this.alarms.add(out); const free = out.onEmpty!; out.onEmpty = () => { this.alarms.delete(out); free(); }; }
    this.sound(name, out, t, x); if (!out.live.size) out.onEmpty!();
  }
  protected silenceAlarms() {
    const t = this.ctx!.currentTime;
    for (const o of this.alarms) { (o.dest as GainNode).gain.setTargetAtTime(0, t, 0.02); for (const s of o.live) s.stop(t + 0.1); }
    this.alarms.clear();
  }

  private sound(name: Fx, out: Out, t: number, x: number) {
    const v = 0.97 + Math.random() * 0.06, T = (o: Tone, at = 0) => this.t(out, t + at, o), N = (o: Noise, at = 0) => this.n(out, t + at, o);
    const bell = (m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m), dur, gain, attack: 0.004, pure: true }, at); T({ freq: hz(m) * 2.76, dur: dur * 0.35, gain: gain * 0.16, attack: 0.003, pure: true }, at); };
    const sweep = (from: number, to: number, dur: number, gain: number, q = 1.4, attack = 0.01, at = 0) => N({ dur, gain, attack, filter: { type: 'bandpass', freq: from * v, to: to * v, q } }, at);
    const thump = (from: number, to: number, dur: number, gain: number, at = 0) => T({ freq: from * v, to: to * v, glide: dur * 0.55, dur, gain, attack: 0.003, hold: dur * 0.12 }, at);
    const crunch = (freq: number, dur: number, gain: number, at = 0) => N({ dur, gain, attack: 0.002, rate: 0.6 * v, filter: { type: 'lowpass', freq: freq * v, to: freq * 0.22 } }, at);
    const metal = (freqs: readonly number[], dur: number, gain: number, cut: number, at = 0) => freqs.forEach((f, i) => T({ type: 'square', freq: f * v, dur: dur * (1 - i * 0.13), gain: gain * (1 - i * 0.15), attack: 0.002, filter: { type: 'lowpass', freq: cut, to: cut * 0.35 } }, at));
    const chord = (ms: readonly number[], dur: number, gain: number, at = 0, cut = 2600, attack = 0.03) => ms.forEach((m, i) => T({ type: 'sawtooth', freq: hz(m), detune: i * 4 - 6, dur, gain, attack, hold: dur * 0.3, pure: true, filter: { type: 'lowpass', freq: 600, to: cut, time: 0.15 + attack } }, at));
    /** The great dragon: a saw that rattles and air around it. */
    const growl = (from: number, to: number, dur: number, gain: number, at = 0, attack = 0.15) => {
      T({ type: 'sawtooth', freq: from * v, to: to * v, dur, gain, attack: dur * attack, hold: dur * 0.3, trem: { rate: 27, depth: 0.7 }, filter: { type: 'lowpass', freq: 1200, to: 380, q: 2 } }, at); T({ type: 'sawtooth', freq: from * 1.51 * v, to: to * 1.47 * v, dur: dur * 0.85, gain: gain * 0.4, attack: dur * attack, trem: { rate: 35, depth: 0.8 }, filter: { type: 'bandpass', freq: 900, to: 450, q: 1.5 } }, at);
      N({ dur, gain: gain * 1.5, attack: dur * attack, trem: { rate: 30, depth: 0.8 }, filter: { type: 'bandpass', freq: 560, to: 280, q: 1.2 } }, at);
    };
    const wing = (gain: number, at = 0, gap = 0.3, size = 1) => { N({ dur: gap * 0.9, gain, attack: gap * 0.4, filter: { type: 'bandpass', freq: 220 / size, to: 850 / size, q: 1.2 } }, at); N({ dur: gap * 0.6, gain: gain * 1.1, attack: 0.012, filter: { type: 'lowpass', freq: 800 / size, to: 160 } }, at + gap * 0.4); };
    const flutter = (n: number, span: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) wing(gain * (0.6 + 0.4 * Math.random()), at + span * (i + 0.6 * Math.random()) / n, 0.1 + 0.05 * Math.random(), 0.45 + 0.2 * Math.random()); };
    /** A toy of rubber and tin: two quick bends; not a mouth. */
    const chirp = (m: number, gain: number, at = 0, dur = 0.07) => { T({ freq: hz(m) * v, to: hz(m + 8) * v, dur, gain, attack: 0.008, hold: dur * 0.35 }, at); };
    switch (name) {
      // ── the light
      case 'lit': { const m = rung(x) + 12; bell(m, 0.8, 0.2); bell(rung(x + 2) + 12, 0.7, 0.13, 0.07); sweep(2200, 4200, 0.3, 0.1, 2, 0.12); break; }
      case 'dimmed': T({ type: 'triangle', freq: hz(69), to: hz(62), glide: 0.45, dur: 0.6, gain: 0.14, attack: 0.08, vib: { rate: 5, depth: 25 } }); sweep(1500, 350, 0.6, 0.14, 1.2, 0.15); break;
      case 'mirrorOn': bell(81, 0.9, 0.17); bell(88, 0.7, 0.09, 0.05); break;
      case 'mirrorOff': bell(76, 0.3, 0.09); break;
      case 'turn': for (let i = 0; i < 5; i++) { N({ dur: 0.028, gain: 0.55, attack: 0.002, filter: { type: 'bandpass', freq: 2100 + 90 * i, q: 3 } }, i * 0.055); thump(300, 180, 0.04, 0.16, i * 0.055); } metal([392, 988], 0.2, 0.07, 3000, 0.3); bell(74, 1.1, 0.2, 0.3); bell(81, 0.9, 0.1, 0.32); break;
      case 'behind': [86, 90, 93, 98].forEach((m, i) => bell(m, 0.45, 0.13, i * 0.055)); sweep(1800, 5200, 0.45, 0.14, 1.5, 0.25); break;
      // ── shadows
      case 'swarm': flutter(9, 0.8, 0.55); T({ type: 'triangle', freq: hz(50), to: hz(53), dur: 0.7, gain: 0.12, attack: 0.25, trem: { rate: 14, depth: 0.8 } }); break;
      case 'shade': { let k = Math.floor(Math.random() * 8); if (k === this.popped) k = (k + 1) % 8; this.popped = k;
        T({ freq: (260 + 45 * k) * v, to: (620 + 70 * k) * v, dur: 0.07, gain: 0.17, attack: 0.004 });
        for (let i = 0, n = 2 + (k % 3); i < n; i++) T({ freq: hz(rung(6 + ((k + i * (2 + k % 2)) % 8)) + 12), dur: 0.14 + 0.1 * Math.random(), gain: 0.06 * (1 - 0.18 * i), attack: 0.003, pure: true }, 0.04 + i * (0.028 + 0.02 * Math.random()));
        break; }
      case 'bitten': N({ dur: 0.05, gain: 0.7, attack: 0.002, filter: { type: 'bandpass', freq: 2600, q: 0.9 } }); thump(260, 80, 0.16, 0.6); crunch(1800, 0.12, 0.5); flutter(3, 0.25, 0.3, 0.08); break;
      // ── warnings: x = seconds until it happens; each climbs all the way
      case 'warnBreath': // air is drawn in, the fire in him climbs
        N({ dur: x, gain: 0.8, attack: x * 0.9, filter: { type: 'bandpass', freq: 260, to: 2200, q: 1.6 } }); T({ type: 'sawtooth', freq: 55, to: 165, dur: x, gain: 0.3, attack: x * 0.8, trem: { rate: 14, to: 30, depth: 0.7 }, filter: { type: 'lowpass', freq: 340, to: 1500, q: 2 } }); for (let i = 0; i < 3; i++) bell(62 + 5 * i, 0.3, 0.1 + 0.03 * i, x * (0.2 + 0.28 * i)); break;
      case 'warnSwarm': // wings gather, three calls that get nearer
        flutter(12, x * 0.9, 0.35, 0.05); for (let i = 0; i < 3; i++) T({ type: 'triangle', freq: hz(69 + 2 * i), to: hz(74 + 2 * i), dur: 0.22, gain: 0.13 + 0.05 * i, attack: 0.03, trem: { rate: 18, depth: 0.7 } }, x * (0.04 + 0.31 * i)); break;
      case 'warnRain': // drops of darkness, falling faster
        for (let i = 0, n = 9; i < n; i++) { const at = x * (1 - (1 - i / n) ** 1.7); T({ type: 'triangle', freq: hz(86 - i), to: hz(74 - i), dur: 0.14, gain: 0.08 + 0.013 * i, attack: 0.004, pure: true }, at); } N({ dur: x, gain: 0.45, attack: x * 0.9, filter: { type: 'bandpass', freq: 3200, to: 1100, q: 1.2 } }); break;
      // ── the clash
      case 'clash': growl(130, 82, 1.1, 0.4, 0, 0.1); thump(120, 42, 0.6, 0.8); sweep(400, 3000, 0.35, 0.35, 1, 0.2); bell(74, 0.8, 0.16, 0.05); break;
      case 'push': thump(170, 46, 0.3, 0.95); crunch(2200, 0.2, 0.5); sweep(600, 3600, 0.2, 0.4, 1.3, 0.05); bell(rung(2 + Math.round(x * 8)) + 12, 0.35, 0.14, 0.02); break;
      case 'clashWon': thump(120, 40, 0.9, 0.9); chord([38, 50, 57, 62, 66, 69, 74], 2.2, 0.07, 0.02, 3800, 0.06); for (let i = 0; i < 9; i++) bell(rung(3 + i) + 12, 0.9, 0.11, 0.08 + i * 0.075); sweep(800, 5500, 1.3, 0.2, 0.9, 0.4); crunch(2600, 0.9, 0.4); break;
      case 'clashLost': thump(100, 38, 0.8, 0.8); N({ dur: 1.1, gain: 0.7, attack: 0.1, rate: 0.5, filter: { type: 'lowpass', freq: 1600, to: 140 } }); T({ type: 'sawtooth', freq: 147, to: 58, dur: 1.1, gain: 0.18, attack: 0.05, hold: 0.3, filter: { type: 'lowpass', freq: 900, to: 180, q: 2 } }); break;
      // ── moments of the fight
      case 'eyes': T({ freq: hz(74), to: hz(93), glide: 0.1, dur: 0.2, gain: 0.2, attack: 0.008, hold: 0.05 }); bell(93, 0.6, 0.12, 0.1); bell(86, 0.5, 0.1, 0.2); break;
      case 'rain': for (let i = 0; i < 8; i++) { const at = i * 0.09 + Math.random() * 0.05; sweep(2600 - 150 * i, 900, 0.12, 0.2, 3, 0.01, at); } break;
      case 'blocked': thump(230, 110, 0.14, 0.5); metal([466, 740], 0.16, 0.08, 2600); bell(81, 0.35, 0.13, 0.01); break;
      case 'hurt': thump(155, 55, 0.3, 1); crunch(1100, 0.18, 0.65); for (const d of [0, 1]) T({ type: 'triangle', freq: hz(62 + d), to: hz(50 + d), dur: 0.36, gain: 0.24, attack: 0.008, pure: true, filter: { type: 'lowpass', freq: 2000, to: 500 } }, 0.02); break;
      case 'mate': wing(0.3, 0, 0.14, 0.55); chirp(84, 0.2, 0.05); chirp(88, 0.19, 0.14); chirp(91, 0.17, 0.24, 0.11); break;
      case 'mateLost': chirp(88, 0.18); T({ freq: hz(86) * v, to: hz(76), dur: 0.18, gain: 0.17, attack: 0.012 }, 0.11); T({ freq: hz(82) * v, to: hz(70), dur: 0.3, gain: 0.15, attack: 0.02, vib: { rate: 11, depth: 90 } }, 0.3); wing(0.25, 0.15, 0.14, 0.55); break;
      // ── the hero
      case 'slash': sweep(700, 3400, 0.22, 0.7, 1.6, 0.07); T({ freq: hz(69), to: hz(81), dur: 0.2, gain: 0.08, attack: 0.05 }); break;
      case 'flap': wing(0.7, 0, 0.3, 0.75); break;
      case 'raise': [62, 69, 74].forEach((m, i) => bell(m + 12, 0.7, 0.15, i * 0.09)); sweep(600, 4200, 0.7, 0.2, 1.3, 0.45); break;
      // ── scenes
      case 'sunrise': thump(110, 44, 1, 0.6); chord([38, 50, 57, 62, 66, 69, 74, 78], 4.5, 0.055, 0.05, 4200, 1.4); for (let i = 0; i < 12; i++) bell(rung(2 + i) + 12, 1.2, 0.09, 0.5 + i * 0.16); sweep(300, 6000, 3, 0.25, 0.9, 1.8); break;
      case 'act': [62, 69, 74].forEach((m, i) => bell(m + 12, 0.7, 0.14, i * 0.11)); sweep(500, 2400, 0.6, 0.18, 1.2, 0.35); break;
      case 'eclipse': growl(98, 55, 1.8, 0.28, 0, 0.4); sweep(3000, 200, 1.8, 0.4, 1, 0.5); T({ type: 'triangle', freq: hz(74), to: hz(50), dur: 1.6, gain: 0.14, attack: 0.2, hold: 0.3, pure: true }); break;
      case 'mirrors': [74, 77, 81, 86, 89].forEach((m, i) => bell(m, 0.8, 0.12, i * 0.12)); break;
      case 'dark': N({ dur: 1.6, gain: 0.6, attack: 0.3, rate: 0.5, filter: { type: 'lowpass', freq: 2400, to: 90 } }); thump(90, 34, 1.4, 0.7, 0.1); break;
      case 'last': [62, 65, 69].forEach((m, i) => bell(m + 12, 0.9, 0.14, i * 0.22)); thump(100, 45, 0.7, 0.4); break;
      case 'won': for (let i = 0; i < 9; i++) bell(rung(i + 3), 0.9, 0.13, i * 0.07); break;
      case 'lost': [62, 58, 60, 65].forEach((m, i) => { T({ type: 'triangle', freq: hz(m), dur: 0.8, gain: 0.26, attack: 0.04, pure: true }, i * 0.28); T({ freq: hz(m - 12), dur: 0.8, gain: 0.18, attack: 0.04, pure: true }, i * 0.28); }); break; // ends upwards: once more
      case 'retry': [62, 69, 74].forEach((m, i) => bell(m, 0.35, 0.25, i * 0.08)); break;
      case 'pause': [69, 62].forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008, pure: true }, i * 0.11)); break;
      case 'resume': [62, 69].forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008, pure: true }, i * 0.1)); break;
      // ── his flights. leap: x = 0 off to the tower, 1 into the air or the sun (deeper), 2 onto the stone of the top
      case 'leap': { const size = x === 1 ? 1.6 : 1.15; wing(1, 0, 0.42, size); N({ dur: 0.07, gain: 0.8, attack: 0.002, filter: { type: 'bandpass', freq: 1500 / size, q: 1.1 } }, 0.17); thump(150 / size, 48, 0.3, 0.5, 0.17);
        if (x === 2) { thump(95, 36, 0.7, 0.9, 0.5); crunch(1300, 0.45, 0.55, 0.5); } break; }
      case 'pass': sweep(300, 2400, 0.65, 0.8, 1.3, 0.5); sweep(2000, 260, 0.75, 0.6, 1.3, 0.12, 0.5); wing(0.45, 0.3, 0.34, 1.3); break;
      case 'ascend': // wind that rises and a low choir that swells while he climbs before the black sun
        sweep(180, 2200, 4, 0.6, 1.2, 3); [38, 45, 50, 57, 62].forEach((m, i) => T({ type: 'sawtooth', freq: hz(m), detune: i * 5 - 10, dur: 4.2, gain: 0.085, attack: 2.8, hold: 0.6, vib: { rate: 4.4, depth: 10 }, filter: { type: 'bandpass', freq: 500, to: 1000, q: 1.4 } }, i * 0.12)); for (let i = 0; i < 4; i++) wing(0.3 + 0.05 * i, 0.2 + i * 0.85, 0.5, 1.5); break;
      case 'step': { // a ring of the eclipse breaks: a crack of glass and a gong, D then A, each higher and larger
        const k = clamp(x, 0, 3), m = [62, 69, 74, 81][k], big = 1 + 0.18 * k;
        N({ dur: 0.09, gain: 0.55 * big, attack: 0.002, filter: { type: 'highpass', freq: 3000 } }); crunch(3600, 0.25 * big, 0.45); thump(110, 40, 0.8 * big, 0.6 * big);
        for (const [r, g] of [[0.5, 0.2], [1, 0.16], [1.498, 0.08], [2.76, 0.04]]) T({ freq: hz(m) * r, dur: 1.4 * big, gain: g * big, attack: 0.004, pure: true });
        for (let i = 0; i < 3 + 2 * k; i++) bell(m + 12 + [0, 7, 12][i % 3], 0.5, 0.07, 0.04 + i * 0.05); break; }
      // ── the dragon's own noises
      case 'inhale': sweep(220, 1300, 0.8, 0.55, 2, 0.6); T({ type: 'sawtooth', freq: 70 * v, to: 112, dur: 0.8, gain: 0.12, attack: 0.55, trem: { rate: 24, depth: 0.8 }, filter: { type: 'lowpass', freq: 500, to: 900 } }); break;
      case 'breath': growl(190, 90, 1.3, 0.34, 0, 0.08); N({ dur: 1.3, gain: 0.5, attack: 0.08, filter: { type: 'lowpass', freq: 2200, to: 500 } }); break;
      case 'startled': T({ type: 'triangle', freq: 210 * v, to: 520 * v, glide: 0.12, dur: 0.24, gain: 0.22, attack: 0.012, filter: { type: 'lowpass', freq: 1400 } }); sweep(1200, 300, 0.4, 0.4, 1.4, 0.02, 0.18); break; // a hiccup, then a snort
      case 'friend': // a great cat that purrs, and a hop upwards
        for (const at of [0, 0.75]) { T({ type: 'sawtooth', freq: 62 * v, to: 74 * v, dur: 0.65, gain: 0.22, attack: 0.18, hold: 0.2, trem: { rate: 24, depth: 0.95 }, filter: { type: 'lowpass', freq: 420, q: 1.5 } }, at); N({ dur: 0.65, gain: 0.25, attack: 0.2, trem: { rate: 24, depth: 0.95 }, filter: { type: 'bandpass', freq: 320, q: 1.4 } }, at); }
        T({ type: 'triangle', freq: hz(62), to: hz(69), glide: 0.2, dur: 0.35, gain: 0.14, attack: 0.04 }, 1.45); T({ type: 'triangle', freq: hz(66), to: hz(74), glide: 0.25, dur: 0.6, gain: 0.14, attack: 0.04 }, 1.75); break;
    }
  }

  // ── the band
  protected play(x: Note, t: number, e: Epoch) {
    const g = x.g, f = hz(x.m), d = x.len * this.dur, dr = e.drums, low = e.low, keys = e.keys, lead = e.lead;
    switch (x.v) {
      case 'kick': this.t(dr, t, { freq: 150, to: 46, glide: 0.085, dur: 0.23, gain: 0.8 * g, attack: 0.003, hold: 0.03 }); e.pump.gain.setTargetAtTime(1 - 0.4 * Math.min(1, g), t, 0.008); e.pump.gain.setTargetAtTime(1, t + 0.04, 0.065); break;
      case 'snare': this.t(dr, t, { type: 'triangle', freq: 210, to: 160, dur: 0.11, gain: 0.3 * g }); this.n(dr, t, { dur: 0.15, gain: 0.3 * g, attack: 0.002, filter: { type: 'bandpass', freq: 2100, q: 0.65 } }); break;
      case 'hat': this.n(dr, t, { dur: 0.045, gain: 0.14 * g, attack: 0.002, filter: { type: 'highpass', freq: 7200 } }); break;
      case 'taiko': this.t(dr, t, { type: 'triangle', freq: f * 2.2, to: f * 1.15, glide: 0.09, dur: 0.34, gain: 0.5 * g, attack: 0.003 }); this.n(dr, t, { dur: 0.09, gain: 0.2 * g, filter: { type: 'lowpass', freq: 1000 } }); break;
      case 'crash': this.n(dr, t, { dur: 1.25, gain: 0.14 * g, attack: 0.004, filter: { type: 'highpass', freq: 4200 } }); break;
      case 'heart': this.t(dr, t, { freq: 92, to: 50, glide: 0.08, dur: 0.22, gain: 0.55 * g, attack: 0.008 }); this.t(dr, t, { type: 'triangle', freq: 138, to: 80, glide: 0.06, dur: 0.11, gain: 0.14 * g, attack: 0.008 }); break;
      case 'drone': for (const detune of [-7, 7]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.6, gain: 0.07 * g, attack: 0.5, hold: d * 0.7, filter: { type: 'lowpass', freq: 320, q: 1 } }); this.t(low, t, { freq: f, dur: d + 0.6, gain: 0.14 * g, attack: 0.5, hold: d * 0.7 }); break;
      case 'bass': this.t(low, t, { type: 'triangle', freq: f, dur: d, gain: 0.34 * g, attack: 0.008, hold: d * 0.5 }); this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: Math.min(d, 0.4), gain: 0.11 * g, attack: 0.006, hold: Math.min(d, 0.4) * 0.3, filter: { type: 'lowpass', freq: 1200, to: 300, q: 2 } }); break;
      case 'pad': for (const detune of [-9, 9]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.3, gain: 0.028 * g, attack: 0.35, hold: d * 0.65, filter: { type: 'lowpass', freq: 1300, q: 0.3 } }); break;
      case 'choir': this.t(lead, t, { type: 'sawtooth', freq: f * 2, detune: x.m % 5 * 3 - 6, dur: d + 0.25, gain: 0.1 * g, attack: 0.25, hold: d * 0.6, filter: { type: 'bandpass', freq: 620, to: 1050, time: Math.min(2, d * 0.5), q: 1.6 } }); break;
      case 'string': this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.16, gain: 0.07 * g, attack: 0.01, filter: { type: 'lowpass', freq: 3000, to: 1000, time: 0.12, q: 0.8 } }); break;
      case 'pluck': this.t(keys, t, { type: 'triangle', freq: f, dur: 0.5, gain: 0.2 * g, attack: 0.003 }); this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.16, gain: 0.07 * g, attack: 0.003, filter: { type: 'lowpass', freq: 4200, to: 600, time: 0.1, q: 1.5 } }); break;
      case 'chime': this.t(keys, t, { freq: f, dur: Math.min(1.1, d + 0.4), gain: 0.16 * g, attack: 0.003 }); this.t(keys, t, { freq: f * 2.76, dur: 0.09, gain: 0.03 * g, attack: 0.002 }); break;
      case 'horn': this.t(lead, t, { type: 'sawtooth', freq: f * 0.985, to: f, glide: 0.05, dur: d + 0.1, gain: 0.13 * g, attack: 0.04, hold: d * 0.6, vib: d > 0.4 ? { rate: 5, depth: 9 } : undefined, filter: { type: 'lowpass', freq: 500, to: 1500, time: 0.12, q: 1 } }); this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.1, gain: 0.17 * g, attack: 0.035, hold: d * 0.6 }); break;
      case 'soft': this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.15, gain: 0.24 * g, attack: 0.05, hold: d * 0.45, vib: d > 0.5 ? { rate: 4.6, depth: 8 } : undefined }); break;
    }
  }
}
