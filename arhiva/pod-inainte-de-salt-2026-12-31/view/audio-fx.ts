/**
 * All noises of the bridge. By ear, the same language as on level 4's road and with the guards: deep = along the ground (jump), high = over the head (duck), in the middle = step aside,
 * a roar with a ringing string in it = shield. Heavy things are stone and bronze, whatever lives flaps, the fire of the great dragon crackles. Whatever is freed rings in the key of the song.
 * No voices: the pups chirp like toys of rubber and tin, the dragon is noise and low tones.
 */
import { hz } from '../../joc/view/audio.ts';
import { warnShape } from '../../garzi/view/audio.ts';
import { clamp, type Noise, type Out, type Shape, type Tone, type Wave } from '../../comun/audio/synth.ts';
import type { Blow, Kind } from '../../garzi/types.ts';
import { type Ask, type ThingKind } from '../types.ts';
import { CHATTER, DESK, RoadSynth } from './audio-synth.ts';
import { CHORDS, rung as ladder, type Chord } from './audio-song.ts';

export type Danger = 'wheel' | 'trolley' | 'column' | 'girder' | 'blaze';
const DANGERS: ReadonlySet<ThingKind> = new Set<Danger>(['wheel', 'trolley', 'column', 'girder', 'blaze']);
export const isDanger = (k: ThingKind): k is Danger => DANGERS.has(k);
export type Alarm = Danger | Extract<Blow, 'low' | 'high' | 'thrust' | 'arrow' | 'slam'>;
export interface AlarmShape extends Shape { /** 0..1: how near; speeds up the shaking of the voice */ k: number }
/** Fire flutters; `t` in any clock. */
const flicker = (t: number, depth: number) => 1 - depth * (0.5 + 0.5 * Math.sin(t * 47) * Math.sin(t * 29 + 1));
/** Every danger by ear; k = 0..1 up to the touch. All of them grow until the touch and rise. */
export function dangerShape(a: Alarm, k: number, from: number, out: AlarmShape): AlarmShape {
  const grow = 0.5 + 0.5 * k * k, set = (m: number, tone: number, cut: number, air: number, wind: number) => { out.m = m; out.tone = tone; out.cut = cut; out.air = air; out.wind = wind; out.pan = from; };
  out.k = k;
  switch (a) {
    // a sun wheel of bronze: clank, clank, tooth after tooth on the stone, slowly at first, then quickly
    case 'wheel': { const p = k * (4 + 6 * k) % 1, tooth = Math.exp(-p * 7); set(43 + 9 * k, 0.36 * grow * (0.5 + 0.6 * tooth), 260 + 560 * k + 1500 * tooth, 170 * 2.4 ** k + 900 * tooth, grow * (0.25 + 0.7 * tooth)); break; }
    // a golden dish spins like a top: it rings and wavers, faster and higher as it comes, its foot scrapes sparks out of the slabs
    case 'trolley': { const w = Math.sin(2 * Math.PI * k * (4 + 5 * k)), spark = Math.sin(97 * k) * Math.sin(61 * k + 1) > 0.1 ? 1 : 0.35; set(57 + 9 * k + 0.7 * w, grow * (0.24 + 0.09 * w), 1500 + 2100 * k + 500 * w, 3100 + 1600 * k, grow * (0.1 + 0.3 * k) * spark); break; }
    // a spire rolls across the whole road: a deep rumble, and a thump whenever one of its bands comes down
    case 'column': { const p = k * (3.5 + 4.5 * k) % 1, down = Math.exp(-p * 6); set(35 + 9 * k, 0.44 * grow * (0.6 + 0.5 * down), 300 + 620 * k + 200 * down, 240 + 420 * k, grow * (0.5 + 0.4 * down)); break; }
    // the arm of an orrery up there: a high hum, gears that ratchet it round, click by click
    case 'girder': { const n = k * (9 + 9 * k), click = Math.exp(-(n % 1) * 6); set(74 + 9 * (Math.floor(n) + Math.min(1, (n % 1) * 5)) / 18, 0.15 * grow, 1700 + 1900 * k, 2500 + 1400 * k, 0.62 * grow * (0.08 + 0.92 * click)); break; }
    // a wave of fire: a far whoosh that opens and climbs until it is all there is; in it the string that means shield
    case 'blaze': set(52 + 10 * k ** 1.5, 0.17 * grow, 650 + 2600 * k * k, 360 * 5.5 ** k, (0.22 + 0.9 * k * k) * flicker(k * 1.8, 0.35)); break;
    // the recruits do what the guards do, a fourth higher and with less behind it
    default: warnShape(a, k, from < 0 ? -1 : 1, false, out); out.m += a === 'low' || a === 'slam' ? 3 : 5; out.pan = from; break;
  }
  return out;
}
/** Voices, ratios, shaking, echo and width of the wind of an alarm. */
export const TIMBRE: Record<Alarm, readonly [readonly OscillatorType[], readonly number[], Wave | null, number?, number?]> = {
  wheel: [['sawtooth', 'triangle', 'square'], [1, 2.01, 5.43], null, 0.12, 1.4], trolley: [['triangle', 'triangle', 'sine'], [1, 1.012, 2.76], { rate: 5, to: 17, depth: 0.55 }, 0.3, 2.2],
  column: [['sawtooth', 'triangle'], [1, 2.02], { rate: 9, to: 17, depth: 0.5 }, 0.12, 0.9], girder: [['triangle', 'sine', 'sine'], [1, 2.76, 1.006], { rate: 6, to: 21, depth: 0.7 }, 0.2, 5],
  blaze: [['sawtooth', 'triangle', 'triangle'], [0.5, 2, 2.008], { rate: 19, depth: 0.35 }, 0.15, 0.7],
  low: [['square', 'triangle'], [1, 2.005], { rate: 7, depth: 0.3 }, 0.12, 0.8], high: [['triangle', 'sine'], [1, 2.005], { rate: 11, depth: 0.3 }, 0.12, 1.1], thrust: [['square', 'triangle'], [1, 1.008], { rate: 9, depth: 0.2 }, 0.12, 1.1],
  arrow: [['triangle', 'sawtooth'], [1, 1.004], { rate: 19, depth: 0.25 }], slam: [['sawtooth', 'triangle', 'square'], [1, 2.005, 3.01], null],
};
/** Level of the held part of an alarm, from the measurements. */
export const ALARM: Record<Alarm, number> = { wheel: 0.6, trolley: 0.68, column: 0.84, girder: 0.9, blaze: 0.8, low: 0.59, high: 0.59, thrust: 0.46, arrow: 0.79, slam: 0.38 };
export const ANSWER: Record<Alarm, 'jump' | 'duck' | 'side' | 'shield'> = { wheel: 'side', trolley: 'side', column: 'jump', girder: 'duck', blaze: 'shield', low: 'jump', high: 'duck', thrust: 'side', arrow: 'shield', slam: 'side' };
/** The knocks say what to do, whatever comes; the same as with the guards, here from A to D. */
const COUNT = { jump: [45, 50], duck: [81, 86], side: [62, 69], shield: [69, 74] } as const;

export type Fx = Alarm | 'step' | 'dash' | 'jump' | 'land' | 'duck' | 'shieldOn' | 'shieldOff' | 'evade' | 'perfect' | 'block' | 'split' | 'stumble' | 'swing' | 'pup' | 'puff' | 'burn' | 'clank' | 'caught' | 'free' | 'bloom' | 'missPuff'
  | 'chirp' | 'giggle' | 'inflate' | 'breathe' | 'ignite' | 'cool' | 'wing' | 'roar' | 'far' | 'throw' | 'pant' | 'ouch' | 'away' | 'enter' | 'shoot' | 'open' | 'hit' | 'clang' | 'bellBurst' | 'fling'
  | 'special' | 'specialHit' | 'ready' | 'raise' | 'hurt' | 'lost' | 'won' | 'retry' | 'pause' | 'resume' | 'part' | 'arena' | 'dark' | 'gate';
/** [level trim from the measurements, how far the music dips (1 = not), seconds of the dip, reverb] */
export const FX: Record<Fx, readonly [number, number, number, number]> = {
  wheel: [1.19, 0.6, 0.4, 0.15], trolley: [1.65, 0.45, 0.5, 0.25], column: [1.4, 0.75, 0.2, 0.15], girder: [2.1, 0.75, 0.2, 0.25], blaze: [1.32, 0.5, 0.4, 0.25], low: [2.15, 0.75, 0.12, 0.12], high: [1.68, 0.75, 0.12, 0.12], thrust: [1.58, 0.75, 0.12, 0.12], arrow: [1.7, 0.8, 0.1, 0.12], slam: [1.17, 0.55, 0.2, 0.2],
  step: [2.75, 1, 0, 0.05], dash: [2.45, 1, 0, 0.1], jump: [2.57, 1, 0, 0.1], land: [1.32, 1, 0, 0.1], duck: [1.64, 1, 0, 0.1], shieldOn: [1.14, 1, 0, 0.2], shieldOff: [2.11, 1, 0, 0.15], evade: [1.51, 1, 0, 0.18], perfect: [0.94, 0.55, 0.3, 0.35], block: [1.55, 0.55, 0.18, 0.25], split: [1.2, 0.45, 0.4, 0.3], stumble: [2.04, 0.55, 0.35, 0.12],
  swing: [2, 1, 0, 0.1], pup: [1.7, 0.6, 0.12, 0.3], puff: [1.2, 0.45, 0.35, 0.25], burn: [0.67, 0.6, 0.2, 0.2], clank: [2.6, 0.8, 0.1, 0.15], caught: [1.27, 0.4, 0.3, 0.25], free: [1.62, 0.3, 0.9, 0.5], bloom: [1.41, 0.75, 0.4, 0.6], missPuff: [1.3, 0.6, 0.3, 0.15],
  chirp: [0.8, 1, 0, 0.2], giggle: [0.93, 0.8, 0.3, 0.15], inflate: [1, 0.85, 0.3, 0.15], breathe: [0.73, 0.7, 0.5, 0.45], ignite: [0.88, 0.55, 0.5, 0.3], cool: [0.58, 1, 0, 0.25], wing: [0.35, 1, 0, 0.25], roar: [0.8, 0.55, 0.7, 0.4], far: [0.28, 1, 0, 0.8], throw: [0.54, 0.8, 0.2, 0.2], pant: [1.25, 1, 0, 0.15], ouch: [0.9, 0.7, 0.3, 0.3], away: [0.9, 0.6, 0.8, 0.45],
  enter: [0.62, 0.75, 0.4, 0.2], shoot: [1.5, 0.75, 0.1, 0.12], open: [0.77, 0.75, 0.3, 0.2], hit: [1.36, 0.4, 0.22, 0.2], clang: [1.6, 0.75, 0.12, 0.35], bellBurst: [1.3, 0.3, 0.7, 0.4], fling: [0.81, 0.75, 0.3, 0.3],
  special: [0.84, 0.4, 0.3, 0.3], specialHit: [1.3, 0.15, 0.8, 0.35], ready: [1.14, 0.5, 0.6, 0.35], raise: [1.04, 1, 0, 0.35], hurt: [1.53, 0.45, 0.35, 0.15], lost: [0.86, 0.4, 1.1, 0.4], won: [1.48, 0.8, 0.5, 0.5], retry: [1.06, 0.8, 0.2, 0.2], pause: [0.85, 1, 0, 0.2], resume: [0.98, 1, 0, 0.2],
  part: [1.15, 0.8, 0.3, 0.35], arena: [1.35, 0.6, 0.4, 0.3], dark: [1.1, 0.5, 1.2, 0.4], gate: [1.25, 0.85, 0.8, 0.5],
};
const SMALL: ReadonlySet<Fx> = new Set<Fx>(['step', 'chirp', 'giggle', 'inflate', 'wing', 'pant', 'far', 'throw', 'enter', 'open', 'fling', 'bloom', 'part', 'burn']);
const ONCE = 0.04;
/** Which stumble: index into the kinds. */
export const TRIPS: readonly ThingKind[] = ['wheel', 'trolley', 'column', 'girder', 'blaze'];

export abstract class RoadNoises extends RoadSynth {
  protected last: Partial<Record<Fx, number>> = {}; private later: { name: Fx; pan: number; x: number; gain: number; at: number; who: Kind }[] = [];
  /** The harmony of this moment; RoadAudio keeps it in step with the song. */
  protected chord: Chord = CHORDS.verse[0];

  /** `x`: which one of a family (link of the chain, number of the hit), `at` seconds from now; `who` for the recruits. What comes later is made later. */
  protected fx(name: Fx, pan = 0, x = 0, gain = 1, at = 0, who: Kind = 'lance') {
    if (at > 0.07) { this.later.push({ name, pan, x, gain, at: this.ctx!.currentTime + at, who }); return; }
    const t = this.ctx!.currentTime + at, was = this.last[name]; if ((was !== undefined && Math.abs(t - was) < ONCE) || this.live >= DESK.crowd.all) return;
    this.last[name] = t; const [trim, depth, seconds, verb] = FX[name], out = this.channel(trim * gain, clamp(pan, -0.8, 0.8), verb); if (SMALL.has(name)) out.most = CHATTER; this.dipTo(depth, seconds + at);
    this.sound(name, out, t, x, who); if (!out.live.size) out.onEmpty!();
  }
  protected due(t: number) { const q = this.later; for (let i = 0; i < q.length; i++) if (q[i].at <= t + 0.03) { const e = q.splice(i--, 1)[0]; this.fx(e.name, e.pan, e.x, e.gain, Math.max(0, e.at - t), e.who); } }
  protected forget() { this.later.length = 0; }

  /** One lamp catches light: a small bell that opens slowly, on its side of the bridge. */
  protected lampBell(m: number, at: number, pan: number, gain: number) {
    const out = this.channel(0.62 * gain, pan, 0.75), f = hz(m); out.most = CHATTER;
    this.t(out, at, { freq: f, dur: 1.1, gain: 0.3, attack: 0.004, pure: true }); this.t(out, at, { type: 'triangle', freq: f * 2.003, dur: 0.5, gain: 0.07, attack: 0.012, pure: true }); this.t(out, at, { freq: f * 5.4, dur: 0.07, gain: 0.045, attack: 0.001, pure: true });
    if (!out.live.size) out.onEmpty!();
  }
  /** One knock: the first sign of a danger says at once which family it is; three more count down, and the third leads into the touch. */
  protected knock(a: Alarm, n: number, at: number, soft: number, pan: number) {
    const out = this.channel(soft, pan, 0.1), t = this.ctx!.currentTime + at, what = ANSWER[a], m = COUNT[what][n > 1 ? 1 : 0] + this.song, T = (o: Tone) => this.t(out, t, { ...o, pure: true });
    if (what === 'jump') { T({ freq: hz(m) * 1.7, to: hz(m), glide: 0.05, dur: 0.17, gain: 0.75, attack: 0.002 }); T({ type: 'triangle', freq: hz(m + 12), dur: 0.1, gain: 0.3 }); this.n(out, t, { dur: 0.04, gain: 0.3, attack: 0.001, filter: { type: 'bandpass', freq: 700, q: 1 } }); }
    else if (what === 'duck') { T({ type: 'triangle', freq: hz(m), dur: 0.13, gain: 0.34, attack: 0.002 }); T({ freq: hz(m) * 2.76, dur: 0.05, gain: 0.08 }); }
    else if (what === 'side') { T({ type: 'square', freq: hz(m), dur: 0.1, gain: 0.17, attack: 0.002, filter: { type: 'lowpass', freq: 2400, to: 900 } }); T({ type: 'triangle', freq: hz(m + 7), dur: 0.08, gain: 0.16 }); }
    else { this.n(out, t, { dur: 0.05, gain: 0.7, attack: 0.001, filter: { type: 'bandpass', freq: n > 1 ? 2600 : 1900, q: 4 } }); T({ type: 'triangle', freq: hz(m), dur: 0.09, gain: 0.26, attack: 0.002 }); }
    if (!out.live.size) out.onEmpty!();
  }

  private sound(name: Fx, out: Out, t: number, x: number, who: Kind) {
    const v = 0.97 + Math.random() * 0.06, key = this.song, dark = !!this.chord.dark, T = (o: Tone, at = 0) => this.t(out, t + at, o), N = (o: Noise, at = 0) => this.n(out, t + at, o);
    /** Ladder in the key of the moment; what rings after a cut climbs on it. `third`: of D, in the colour of the moment. */
    const rung = (n: number) => ladder(n, dark) + key, third = dark ? 65 : 66, c = this.chord.notes, [c0, c1, c2] = [c[0] + key, c[1] + key, c[2] + key];
    const bell = (m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m), dur, gain, attack: 0.003, pure: true }, at); T({ freq: hz(m) * 2.76, dur: dur * 0.4, gain: gain * 0.25, pure: true }, at); };
    const sweep = (from: number, to: number, dur: number, gain: number, q = 1.4, attack = 0.01, at = 0) => N({ dur, gain, attack, filter: { type: 'bandpass', freq: from * v, to: to * v, q } }, at);
    const thump = (from: number, to: number, dur: number, gain: number, at = 0) => T({ freq: from * v, to: to * v, glide: dur * 0.55, dur, gain, attack: 0.002, hold: dur * 0.12 }, at);
    const crunch = (freq: number, dur: number, gain: number, at = 0) => N({ dur, gain, attack: 0.001, rate: 0.6 * v, filter: { type: 'lowpass', freq: freq * v, to: freq * 0.22 } }, at);
    const snap = (gain: number, at = 0) => N({ dur: 0.05, gain: gain * 1.35, attack: 0.0015, filter: { type: 'bandpass', freq: 4800, q: 0.6 } }, at);
    const metal = (freqs: readonly number[], dur: number, gain: number, cut = 2600, at = 0) => freqs.forEach((f, i) => T({ type: 'square', freq: f * v, dur: dur * (1 - i * 0.13), gain: gain * (1 - i * 0.15), attack: 0.001, filter: { type: 'lowpass', freq: cut, to: cut * 0.35 } }, at));
    const boing = (m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m) * v, to: hz(m - 6), dur, gain, attack: 0.003, vib: { rate: 15, to: 8, depth: 420 } }, at); T({ type: 'sawtooth', freq: hz(m + 12) * v, to: hz(m + 6), dur: dur * 0.7, gain: gain * 0.25, attack: 0.003, vib: { rate: 15, to: 8, depth: 420 }, filter: { type: 'lowpass', freq: 2000, to: 500 } }, at); };
    const chord = (ms: readonly number[], dur: number, gain: number, at = 0, cut = 2600, attack = 0.02) => ms.forEach((m, i) => T({ type: 'sawtooth', freq: hz(m), detune: i * 5 - 6, dur, gain, attack, hold: dur * 0.3, pure: true, filter: { type: 'lowpass', freq: 700, to: cut, time: 0.12 + attack } }, at));
    /** What all good hits share: a crack, a fist in the belly, dust. */
    const punch = (from: number, to: number, w: number, at = 0) => { snap(1.05 * w, at); N({ dur: 0.075, gain: 1.15 * w, attack: 0.001, filter: { type: 'bandpass', freq: 1900 * v, to: 1100, q: 0.7 } }, at); thump(from, to, 0.2 + 0.14 * w, 0.72 * w, at); T({ type: 'triangle', freq: from * 2.1 * v, to: to * 1.6, glide: 0.07, dur: 0.13, gain: 0.5 * w, attack: 0.001 }, at); crunch(2600, 0.1 + 0.08 * w, 0.6 * w, at); };
    const crackle = (n: number, span: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) N({ dur: 0.014 + 0.016 * Math.random(), gain: gain * (0.45 + 0.75 * Math.random()), attack: 0.0015, filter: { type: 'bandpass', freq: 1900 + 2600 * Math.random(), q: 2.2 } }, at + span * (i + 0.8 * Math.random()) / n); };
    const tink = (f: number, dur: number, gain: number, at = 0) => T({ freq: f * v, dur, gain, attack: 0.0015 }, at);
    const knock = (f: number, gain: number, at = 0) => { T({ type: 'triangle', freq: f * v, to: f * 0.8, dur: 0.11, gain, attack: 0.001 }, at); T({ freq: f * 2.4 * v, dur: 0.05, gain: gain * 0.4, attack: 0.001 }, at); };
    /** Stones: `n` sharp grains over `span` seconds. */
    const rubble = (n: number, span: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) { const f = 280 + ((i * 7) % 5) * 210; N({ dur: 0.06, gain: gain * (1 - 0.5 * i / n), attack: 0.002, filter: { type: 'bandpass', freq: f, to: f * 0.6, q: 2.5 } }, at + (i + Math.random() * 0.6) * span / n); } };
    /** Bronze that was struck and hums on: partials that do not belong together. */
    const gong = (f: number, dur: number, gain: number, at = 0) => { for (const [r, g, d] of [[1, 1, 1], [2.02, 0.5, 0.7], [2.74, 0.34, 0.5], [4.1, 0.2, 0.3]]) T({ type: r > 2 ? 'sine' : 'triangle', freq: f * r * v, dur: dur * d, gain: gain * g, attack: 0.002, vib: r === 1 ? { rate: 5, depth: 9 } : undefined }, at); };
    /** Fire that tears: noise that flutters. */
    const rip = (freq: number, to: number, dur: number, gain: number, rate = 27, q = 0.8, attack = 0.03, at = 0) => N({ dur, gain, attack, hold: dur * 0.35, trem: { rate, depth: 0.8, to: rate * 1.6 }, filter: { type: 'bandpass', freq: freq * v, to, q } }, at);
    /** The great dragon, as in the fight: a saw that rattles, an octave of breath over it. */
    const growl = (from: number, to: number, dur: number, gain: number, at = 0, attack = 0.12) => {
      T({ type: 'sawtooth', freq: from * v, to: to * v, dur, gain, attack: dur * attack, hold: dur * 0.3, trem: { rate: 29, depth: 0.7 }, filter: { type: 'lowpass', freq: 1500, to: 420, q: 2 } }, at); T({ type: 'sawtooth', freq: from * 1.51 * v, to: to * 1.47 * v, dur: dur * 0.85, gain: gain * 0.5, attack: dur * attack, trem: { rate: 37, depth: 0.8 }, filter: { type: 'bandpass', freq: 1100, to: 520, q: 1.5 } }, at);
      N({ dur, gain: gain * 1.6, attack: dur * attack, trem: { rate: 31, depth: 0.8 }, filter: { type: 'bandpass', freq: 620, to: 300, q: 1.2 } }, at);
    };
    const wing = (gain: number, at = 0, gap = 0.3) => { N({ dur: gap * 0.9, gain, attack: gap * 0.4, filter: { type: 'bandpass', freq: 220, to: 850, q: 1.2 } }, at); N({ dur: gap * 0.6, gain: gain * 1.1, attack: 0.012, filter: { type: 'lowpass', freq: 800, to: 160 } }, at + gap * 0.4); thump(105, 48, gap * 0.6, gain * 0.55, at + gap * 0.4); };
    /** Small wings of leather. */
    const flap = (gain: number, at = 0) => { sweep(700, 1700, 0.07, gain, 1.3, 0.02, at); N({ dur: 0.05, gain: gain * 0.9, attack: 0.003, filter: { type: 'lowpass', freq: 900, to: 300 } }, at + 0.045); };
    /** Toy of rubber and tin: two quick bends; not a mouth. */
    const chirp = (m: number, gain: number, at = 0, dur = 0.07) => { T({ freq: hz(m) * v, to: hz(m + 8) * v, dur, gain, attack: 0.008, hold: dur * 0.35 }, at); T({ freq: hz(m) * 2.76 * v, dur: dur * 0.6, gain: gain * 0.14, attack: 0.002 }, at); };
    switch (name) {
      // ── the danger goes by; the loudest moment is the touch itself
      case 'wheel': // it rolls past: the last teeth bite into the slabs, chips fly, the disc hums on
        thump(125, 48, 0.34, 1); N({ dur: 0.6, gain: 0.8, attack: 0.02, hold: 0.1, rate: 0.45 * v, filter: { type: 'lowpass', freq: 640, to: 130 } }); gong(207, 0.8, 0.2, 0.01); for (let i = 0; i < 4; i++) { metal([330, 523 + 40 * i], 0.11, 0.17 * 0.8 ** i, 2800, i * 0.115); knock(190, 0.55 * 0.8 ** i, i * 0.115); } rubble(5, 0.45, 0.45, 0.05); break;
      case 'trolley': // it whirls past his ear, wobbling, in a fountain of sparks
        T({ type: 'triangle', freq: 660 * v, to: 440, dur: 0.7, gain: 0.3, attack: 0.004, trem: { rate: 19, to: 11, depth: 0.7 } }); T({ freq: 1821 * v, to: 1214, dur: 0.55, gain: 0.14, attack: 0.004, trem: { rate: 19, to: 11, depth: 0.8 } }); sweep(3800, 1100, 0.3, 0.7, 1.2, 0.006); N({ dur: 0.4, gain: 0.45, attack: 0.004, trem: { rate: 43, depth: 0.7 }, filter: { type: 'highpass', freq: 3600 } }); crackle(8, 0.55, 0.6, 0.04); thump(150, 60, 0.2, 0.7); break;
      case 'column': // tons of stone go through under him, band after band
        thump(108, 44, 0.42, 1); N({ dur: 0.8, gain: 1, attack: 0.02, hold: 0.15, rate: 0.4 * v, filter: { type: 'lowpass', freq: 520, to: 110 }, trem: { rate: 9, to: 5, depth: 0.5 } }); crunch(1500, 0.25, 0.7); gong(139, 0.5, 0.16, 0.01); for (let i = 0; i < 3; i++) thump(96 - 8 * i, 50, 0.14, 0.5 - 0.13 * i, 0.17 + i * 0.16); rubble(5, 0.5, 0.45, 0.08); break;
      case 'girder': // the gears lock, heavy; the planets go over his head
        metal([233, 370, 622], 0.16, 0.24, 2400); thump(170, 66, 0.2, 0.55); snap(0.35); for (let i = 0; i < 3; i++) sweep(2600 - 400 * i, 620, 0.24, 0.62 - 0.14 * i, 1.2, 0.07, 0.02 + i * 0.1); gong(311, 0.7, 0.2, 0.02); break;
      case 'blaze': rip(900, 2600, 0.5, 1.1, 23, 0.7, 0.012); N({ dur: 0.7, gain: 0.8, attack: 0.01, hold: 0.12, rate: 0.6, filter: { type: 'lowpass', freq: 1500, to: 190 } }); thump(130, 48, 0.36, 0.8); crackle(6, 0.6, 0.6, 0.08); break;
      case 'low': rip(1500, 300, 0.26, 0.75, 34, 1, 0.006); sweep(1900, 260, 0.26, 0.6, 1.1, 0.006); metal([392, 622], 0.12, 0.07, 2600); crackle(2, 0.18, 0.35, 0.08); break;
      case 'high': rip(2900, 900, 0.26, 0.7, 38, 1.2, 0.006); sweep(3600, 800, 0.26, 0.6, 1.4, 0.006); metal([784, 1245], 0.12, 0.06, 4200); crackle(2, 0.18, 0.35, 0.08); break;
      case 'thrust': sweep(2400, 5200, 0.12, 0.7, 1.6, 0.004); rip(3600, 700, 0.24, 0.6, 36, 1.2, 0.004, 0.03); metal([587, 932], 0.14, 0.07, 3600, 0.02); break;
      case 'arrow': rip(3200, 900, 0.2, 0.85, 40, 1.3, 0.004); thump(300, 110, 0.12, 0.3); crackle(3, 0.2, 0.4, 0.04); break;
      case 'slam': punch(210, 56, 0.9); gong(196, 0.8, 0.3); rubble(4, 0.25, 0.4, 0.05); break;
      case 'shoot': thump(230, 80, 0.13, 0.55); rip(700, 2600, 0.28, 0.8, 30, 1, 0.01); N({ dur: 0.05, gain: 0.7, attack: 0.001, filter: { type: 'bandpass', freq: 1100, q: 1.2 } }); T({ type: 'triangle', freq: hz(69 + key), to: hz(76 + key), dur: 0.2, gain: 0.16, attack: 0.006 }); break; // a little sun is spat out
      // ── the hero; dry slabs under his boots
      case 'step': thump(150 + 25 * x, 82, 0.06, 0.42); N({ dur: 0.04, gain: 0.3, attack: 0.002, filter: { type: 'bandpass', freq: 1500 + 350 * x, q: 1.2 } }); break;
      case 'jump': T({ type: 'triangle', freq: 250 * v, to: 630 * v, dur: 0.18, gain: 0.3 }); sweep(500, 1900, 0.18, 0.4, 1.4, 0.03); break;
      case 'land': thump(200, 85, 0.13, 0.5); crunch(2600, 0.1, 0.6); break;
      case 'dash': sweep(600, 2600, 0.19, 0.7, 1.3, 0.05); thump(170, 95, 0.07, 0.3); break;
      case 'duck': T({ type: 'triangle', freq: 420 * v, to: 180 * v, dur: 0.16, gain: 0.3 }); sweep(3200, 1400, 0.32, 0.4, 0.9, 0.03); break; // slides on his knees
      case 'shieldOn': [62, 69, 74].forEach((m, i) => T({ type: 'triangle', freq: hz(m + key - 5), to: hz(m + key), glide: 0.08, dur: 0.32, gain: 0.2, attack: 0.012 }, i * 0.022)); sweep(700, 3200, 0.22, 0.24, 2, 0.07); break;
      case 'shieldOff': T({ type: 'triangle', freq: hz(69 + key), to: hz(62 + key), dur: 0.18, gain: 0.22, attack: 0.01 }); break;
      case 'evade': bell(74 + key, 0.16, 0.24); bell(81 + key, 0.32, 0.3, 0.075); break;
      case 'perfect': [74, third + 12, 81, 86].forEach((m, i) => bell(m + key, 0.5 + 0.12 * i, 0.22, i * 0.045)); T({ type: 'triangle', freq: hz(74 + key), to: hz(50 + key), glide: 0.34, dur: 0.55, gain: 0.24, attack: 0.01, hold: 0.14 }); sweep(3200, 360, 0.4, 0.6, 1.6, 0.02); break;
      case 'block': punch(220, 85, 0.7); gong(392, 0.4, 0.2); crackle(5, 0.25, 0.5, 0.02); bell(81 + key, 0.45, 0.2, 0.02); break;
      case 'split': // the wave breaks on the shield: it takes the blow, holds, and the roar tears in two past him
        thump(200, 58, 0.34, 0.95); T({ type: 'triangle', freq: hz(50 + key), dur: 0.7, gain: 0.34, attack: 0.004 }); bell(69 + key, 0.6, 0.26); bell(74 + key, 0.7, 0.22, 0.05); rip(1000, 3000, 0.75, 1, 25, 0.8, 0.02); N({ dur: 0.7, gain: 0.45, attack: 0.05, hold: 0.25, filter: { type: 'highpass', freq: 3200 } }, 0.03); break;
      case 'stumble': // what it was, then boots, elbows, and a helmet that settles
        if (x === 0) { thump(150, 50, 0.32, 1); gong(207, 0.7, 0.26, 0.01); knock(190, 0.5, 0.03); } // into the teeth of the wheel
        else if (x === 1) { gong(440, 0.9, 0.42); crackle(5, 0.35, 0.6, 0.03); thump(150, 60, 0.2, 0.7); } // a dish as big as he is
        else if (x === 2) { crunch(1600, 0.2, 0.9); thump(120, 58, 0.22, 0.9); rubble(4, 0.25, 0.5, 0.05); } // shins on a spire
        else if (x === 3) { gong(311, 0.9, 0.42); for (let i = 0; i < 3; i++) T({ freq: 2100 + 280 * (i % 2), to: 2800, dur: 0.07, gain: 0.13, attack: 0.01 }, 0.42 + i * 0.1); } // head on a planet, birds
        else { rip(1800, 400, 0.6, 0.9, 25, 0.8, 0.01); thump(150, 55, 0.3, 0.8); N({ dur: 0.5, gain: 0.25, attack: 0.05, filter: { type: 'highpass', freq: 4200 } }, 0.3); } // through the fire; the cape smokes
        for (let i = 0; i < 3; i++) { knock([330, 262, 208][i], 0.42 - 0.07 * i, 0.12 + i * 0.1); crunch(2200, 0.05, 0.4, 0.12 + i * 0.1); } T({ type: 'triangle', freq: 320, to: 640, dur: 0.13, gain: 0.18, attack: 0.02 }, 0.46); break;
      // ── the sword sets light free
      case 'swing': sweep(600, 3000, 0.18, 0.8, 1.6, 0.06); T({ freq: hz(62 + key), to: hz(74 + key), dur: 0.16, gain: 0.07, attack: 0.05 }); break;
      case 'pup': { // bonk on a hollow little helmet, head over heels, then the light rings, one step higher with every one in a row
        punch(300, 120, 0.65); T({ type: 'triangle', freq: 520 * v, to: 390, glide: 0.05, dur: 0.14, gain: 0.5, attack: 0.001 }); T({ freq: 1240 * v, to: 980, dur: 0.06, gain: 0.2, attack: 0.001 }); const f = hz(rung(x + 3)); for (const [r, g, d] of [[1, 0.36, 0.9], [2, 0.1, 0.6], [3, 0.03, 0.3]]) T({ freq: f * r, dur: d, gain: g, attack: 0.006, pure: true }, 0.03); break;
      }
      case 'puff': // the curtain goes out, and a balloon that has got loose whizzes all over the sky
        punch(230, 80, 0.8); boing(52, 0.3, 0.3, 0.01); rip(1900, 400, 0.35, 0.6, 26, 0.9, 0.005); bell(rung(5), 0.6, 0.26, 0.04); bell(rung(7), 0.8, 0.26, 0.11);
        T({ type: 'sawtooth', freq: 330 * v, to: 1250, dur: 1.05, gain: 0.17, attack: 0.04, hold: 0.5, trem: { rate: 34, to: 52, depth: 0.9 }, vib: { rate: 3.4, to: 6, depth: 380 }, filter: { type: 'bandpass', freq: 900, to: 2700, q: 1.2 } }, 0.14); N({ dur: 1, gain: 0.34, attack: 0.05, hold: 0.4, trem: { rate: 6, to: 9, depth: 0.6 }, filter: { type: 'bandpass', freq: 2400, to: 4800, q: 1.2 } }, 0.14); break;
      case 'burn': rip(500, 2600, 0.22, 0.8, 34, 0.9, 0.02); thump(230, 52, 0.36, 0.7, 0.03); crunch(3400, 0.3, 0.8, 0.03); crackle(5, 0.4, 0.6, 0.1); break; // the burning sword goes through the whole row
      case 'clank': // the sword on a dead thing; x = which, as with the stumble: a dull thick disc, a dish that sings, stone, a beam between its gears
        snap(0.25); if (x === 0) { metal([330, 523, 831], 0.16, 0.16, 2600); knock(190, 0.4); } else if (x === 1) { gong(622, 0.6, 0.13); metal([988], 0.1, 0.08, 4200); } else if (x === 2) { knock(230, 0.5); N({ dur: 0.07, gain: 0.5, attack: 0.001, filter: { type: 'bandpass', freq: 1700 * v, to: 900, q: 1.5 } }); rubble(3, 0.14, 0.35, 0.03); } else { gong(392, 0.35, 0.18); metal([622, 1175], 0.09, 0.1, 3400); tink(1900, 0.04, 0.12, 0.07); } break;
      case 'caught': punch(210, 70, 1); gong(277, 0.7, 0.28); metal([523, 831, 1245], 0.2, 0.1, 4600); bell(rung(x * 2 + 1), 0.5, 0.34); bell(rung(x * 2 + 3), 0.6, 0.28, 0.07); break; // on a horn as thick as a tree
      case 'bloom': // the light itself: warm air that opens over the bridge, in the harmony of the moment; x = how much
        chord([c0, c1 + 12, c2, c0 + 24, c2 + 12].slice(0, 3 + Math.min(2, x)), 1.5 + 0.2 * x, 0.075, 0, 3000, 0.14); T({ freq: hz(c2 + 24), dur: 1.4, gain: 0.07, attack: 0.25, hold: 0.3, pure: true }, 0.1); sweep(1800, 6200, 0.9, 0.1, 1, 0.45); break;
      case 'free': // the swallowed sun: everything he had carried away comes back at once
        snap(0.7); thump(170, 55, 0.4, 0.8); chord([c0 - 12, c0, c2, c1 + 12, c0 + 24, c2 + 12], 2.3, 0.095, 0.02, 4200, 0.05); for (let i = 0; i < 7; i++) bell(rung(4 + i), 0.9, 0.2, 0.08 + i * 0.08); sweep(900, 6500, 1.3, 0.24, 0.9, 0.5); break;
      case 'missPuff': rip(700, 2600, 0.5, 1, 24, 0.8, 0.06); N({ dur: 0.5, gain: 0.3, attack: 0.04, filter: { type: 'highpass', freq: 4200 } }, 0.25); boing(50, 0.34, 0.3, 0.1); break; // through the flames, off his belly
      // ── the pups
      case 'chirp': flap(0.5); chirp(84 + x, 0.22, 0.05); chirp(88 + x, 0.2, 0.13); break;
      case 'giggle': for (let i = 0; i < 6; i++) chirp(88 - i + (i % 2) * 3, 0.26 - 0.02 * i, i * 0.082, 0.052); for (let i = 0; i < 3; i++) flap(0.4 - 0.1 * i, 0.1 + i * 0.13); break;
      case 'inflate': // three gulps of air, the skin creaks tighter each time, and he bounces
        for (let i = 0; i < 3; i++) { sweep(420 + 160 * i, 1100 + 420 * i, 0.17, 0.7, 1.8, 0.12, i * 0.2); T({ type: 'triangle', freq: hz(50 + 4 * i), to: hz(57 + 4 * i), dur: 0.17, gain: 0.3, attack: 0.03, vib: { rate: 24, depth: 60 } }, i * 0.2); } boing(62, 0.26, 0.2, 0.62); break;
      // ── fire
      case 'breathe': // far ahead he draws breath, and lets go
        N({ dur: 0.26, gain: 0.5, attack: 0.2, filter: { type: 'bandpass', freq: 420, to: 1900, q: 1.6 } }); growl(150, 82, 1, 0.42, 0.22, 0.05); N({ dur: 1.4, gain: 0.7, attack: 0.05, hold: 0.4, rate: 0.6, trem: { rate: 17, depth: 0.5 }, filter: { type: 'lowpass', freq: 1700, to: 420 } }, 0.24); break;
      case 'ignite': // fire leaps up the blade, and the horns see it: as in the fight
        rip(320, 2900, 0.6, 1.1, 24, 1, 0.1); thump(130, 60, 0.3, 0.6, 0.08); T({ type: 'sawtooth', freq: hz(50 + key), to: hz(74 + key), glide: 0.35, dur: 0.6, gain: 0.18, attack: 0.08, filter: { type: 'lowpass', freq: 700, to: 3000 } }); chord([62, third, 69].map((m) => m + key), 0.7, 0.12, 0.28, 2800); [74, third + 12, 81].forEach((m, i) => bell(m + key, 0.7, 0.13, 0.28 + i * 0.04)); break;
      case 'cool': rip(1500, 350, 0.45, 0.5, 21, 1, 0.01); N({ dur: 0.7, gain: 0.4, attack: 0.03, hold: 0.1, filter: { type: 'highpass', freq: 3800 } }, 0.04); T({ type: 'triangle', freq: hz(62 + key), to: hz(57 + key), dur: 0.35, gain: 0.14, attack: 0.02 }); break;
      // ── the great dragon
      case 'wing': wing(1, 0, 0.34); break;
      case 'roar': growl(140, 170, 0.35, 0.4, 0, 0.3); growl(172, 68, 1.15, 0.55, 0.3, 0.06); N({ dur: 1.5, gain: 0.5, attack: 0.1, hold: 0.3, rate: 0.5, filter: { type: 'lowpass', freq: 1300, to: 110 } }, 0.2); thump(95, 38, 0.9, 0.4, 0.3); break; // he shows how big he is
      case 'far': growl(118, 62, 1.6, 0.4, 0, 0.2); wing(0.6, 0.5, 0.5); wing(0.4, 1.15, 0.5); break; // somewhere among the towers
      case 'throw': wing(1, 0, 0.26); growl(190, 110, 0.32, 0.4, 0.05, 0.08); rubble(5, 0.35, 0.6, 0.14); break; // his tail sweeps something off the wall
      case 'pant': N({ dur: 0.3, gain: 0.8, attack: 0.12, filter: { type: 'bandpass', freq: x ? 520 : 760, to: x ? 380 : 980, q: 1.6 } }); if (x) growl(98, 82, 0.26, 0.2); break; // out, in
      case 'ouch': growl(270, 130, 0.5, 0.55, 0, 0.05); wing(0.7, 0.2, 0.24); wing(0.6, 0.46, 0.24); break;
      case 'away': // the light tears out of him; furious he beats his way up to his terrace
        growl(330, 98, 1.2, 0.55, 0, 0.05); rip(2200, 300, 0.9, 0.8, 22, 0.7, 0.01); for (let i = 0; i < 6; i++) wing(0.95 - 0.13 * i, 0.5 + 0.34 * i, 0.32); growl(150, 78, 1, 0.3, 1.6, 0.1); break;
      // ── the young guards: small wings, bronze too big for them
      case 'enter': for (let i = 0; i < 4; i++) flap(0.5 + 0.1 * i, i * 0.1); if (who === 'hammer') { punch(165, 55, 0.75, 0.46); gong(174.6, 1.2, 0.34, 0.46); } else { thump(200, 90, 0.16, 0.6, 0.46); gong(587, 0.4, 0.14, 0.47); if (who === 'bow') rip(600, 1900, 0.24, 0.5, 30, 1, 0.02, 0.6); else for (let i = 0; i < 3; i++) tink(1500 - 90 * i, 0.06, 0.16 * 0.8 ** i, 0.56 + 0.1 * i); } break;
      case 'open': T({ freq: hz(81 + key), to: hz(66 + key), dur: 0.34, gain: 0.24, attack: 0.02, hold: 0.14, vib: { rate: 9, depth: 45 } }); for (let i = 0; i < 4; i++) T({ freq: 2100 + 280 * (i % 2), to: 2900, dur: 0.07, gain: 0.12, attack: 0.01 }, 0.34 + i * 0.11); for (let i = 0; i < 2; i++) N({ dur: 0.2, gain: 0.3, attack: 0.08, filter: { type: 'bandpass', freq: 1300 - 300 * i, q: 1.6 } }, 0.3 + 0.26 * i); break;
      case 'hit': // x = nth: the second one is the last and lands deeper
        punch(x > 1 ? 185 : 215, x > 1 ? 60 : 78, x > 1 ? 1.15 : 0.95); gong(x > 1 ? 392 : 466, 0.35, 0.2); metal([740, 1175], 0.2, 0.1, 4200); chirp(90, 0.12, 0.08, 0.09); bell(rung(x * 2 + 1), 0.5, 0.32); if (x > 1) { bell(rung(5), 0.6, 0.26, 0.05); bell(rung(7), 0.7, 0.22, 0.1); } break;
      case 'clang': if (who === 'hammer') { snap(0.3); gong(220, 1.3, 0.42); knock(330, 0.3); } else { metal([587, 932, 1397], 0.22, 0.24, 3800); gong(587, 0.35, 0.32); snap(0.5); } break; // his armour is a bell: it only rings
      case 'bellBurst': punch(165, 48, 1.2); gong(196, 1.5, 0.5); metal([311, 523, 830], 0.6, 0.14, 2600); crunch(3600, 0.5, 0.8); for (let i = 0; i < 8; i++) metal([(i % 3 ? 740 : 494) + 45 * i, 1175], 0.09, 0.12 * 0.9 ** i, 4200, 0.28 + i * 0.075 + 0.03 * Math.random()); for (let i = 0; i < 5; i++) tink(1046 + 14 * i, 0.1, 0.16 * 0.85 ** i, 0.95 + 0.4 * (1 - 0.72 ** i)); break; // it cracks, falls apart, the last piece spins on the slabs
      case 'fling': T({ freq: 620, to: 2100, dur: 0.75, gain: 0.2, attack: 0.03, hold: 0.45, vib: { rate: 9, depth: 45 } }); for (let i = 0; i < 4; i++) flap(0.5 - 0.1 * i, i * 0.11); sweep(700, 3200, 0.5, 0.4, 1.3, 0.1); tink(2790, 0.4, 0.16, 0.95); tink(3520, 0.5, 0.12, 1.02); break; // over the rail and far away
      // ── the special
      case 'special': sweep(260, 5200, 0.27, 1, 1, 0.22); T({ type: 'sawtooth', freq: hz(38 + key), to: hz(74 + key), dur: 0.26, gain: 0.22, attack: 0.16, filter: { type: 'lowpass', freq: 500, to: 5000 } }); [74, 81, 86].forEach((m, i) => bell(m + key, 0.3, 0.14, i * 0.06)); break;
      case 'specialHit': // a door of light slams open: the blow, the chord over it, and stars raining for a second
        thump(98, 50, 0.8, 0.45, 0.01); N({ dur: 1.3, gain: 0.4, attack: 0.03, hold: 0.2, filter: { type: 'bandpass', freq: 3800, to: 500, q: 0.6 } }, 0.04); chord([38, 50, 57, 62, third, 69].map((m) => m + key), 1.6, 0.105, 0.03, 4200); for (let i = 0; i < 8; i++) T({ type: 'triangle', freq: hz(rung(14 - (i * 3) % 7 + (i >> 2))), dur: 0.5, gain: 0.12, attack: 0.003, pure: true }, 0.28 + i * 0.085); break;
      case 'ready': // the leap of the theme
        [62, 69, 74].forEach((m, i) => { bell(m + key, i > 1 ? 1 : 0.3, 0.24, i * 0.12); T({ type: 'sawtooth', freq: hz(m + key), dur: i > 1 ? 0.75 : 0.15, gain: 0.14, attack: 0.012, hold: i > 1 ? 0.32 : 0.05, pure: true, filter: { type: 'lowpass', freq: 900, to: 3200, time: 0.08 } }, i * 0.12); }); sweep(700, 4600, 0.5, 0.22, 1.5, 0.33); break;
      case 'raise': bell(74 + key, 0.8, 0.24); bell(81 + key, 0.9, 0.16, 0.05); break;
      // ── states
      case 'hurt': thump(155, 58, 0.28, 1); crunch(1100, 0.18, 0.7); snap(0.3); for (const d of [0, 1]) T({ type: 'triangle', freq: hz(62 + key + d), to: hz(50 + key + d), dur: 0.36, gain: 0.32, pure: true, filter: { type: 'lowpass', freq: 2200, to: 500 } }, 0.02); break;
      case 'lost': [62, 58, 60, 65].forEach((m, i) => { T({ type: 'triangle', freq: hz(m), dur: 0.8, gain: 0.3, attack: 0.04, pure: true }, i * 0.28); T({ freq: hz(m - 12), dur: 0.8, gain: 0.2, attack: 0.04, pure: true }, i * 0.28); }); break; // warm, ends upwards: once more
      case 'won': for (let i = 0; i < 9; i++) bell(ladder(i + 3) + key, 0.9, 0.15, i * 0.065); break;
      case 'retry': [62, 69, 74].forEach((m, i) => bell(m + key, 0.35, 0.3, i * 0.08)); break;
      case 'pause': [69, 62].forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008, pure: true }, i * 0.11)); break;
      case 'resume': [62, 69].forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008, pure: true }, i * 0.1)); break;
      case 'part': [62, 69, 74].forEach((m, i) => bell(m + key, 0.7, 0.24, i * 0.11)); sweep(500, 2600, 0.6, 0.24, 1.2, 0.35); break;
      case 'arena': punch(150, 55, 0.6); for (const m of [38, 45, 50]) T({ type: 'sawtooth', freq: hz(m + key) * 0.97, to: hz(m + key), glide: 0.1, dur: 0.9, gain: 0.2, attack: 0.05, hold: 0.4, filter: { type: 'lowpass', freq: 500, to: 1700, time: 0.3 } }); break;
      case 'dark': // the light of the lamps is drunk up, one after the other
        for (let i = 0; i < 9; i++) { const m = rung(13 - i); T({ type: 'triangle', freq: hz(m), to: hz(m + 5), dur: 0.26, gain: 0.2 * 0.93 ** i, attack: 0.02, hold: 0.06 }, i * 0.09); } sweep(500, 3600, 0.9, 0.45, 1.4, 0.8); break;
      case 'gate': // two wings of bronze, taller than a house
        for (let i = 0; i < 3; i++) T({ type: 'sawtooth', freq: 78 + 7 * i, to: 92 + 9 * i, dur: 0.55, gain: 0.16, attack: 0.1, vib: { rate: 11, to: 6, depth: 60 }, filter: { type: 'bandpass', freq: 420, to: 640, q: 2.5 } }, i * 0.42); N({ dur: 1.9, gain: 0.45, attack: 0.4, rate: 0.4, filter: { type: 'bandpass', freq: 200, to: 340, q: 1.2 } }); gong(146.8, 2.4, 0.3, 0.05); chord([50, 57, 62, 66].map((m) => m + key), 2.2, 0.08, 0.2, 3600, 0.6); sweep(700, 5200, 1.8, 0.16, 0.8, 1); break;
    }
  }
}
/** The big words that are dangers sound by themselves; nothing else needs a noise. */
export const quietAsk = (a: Ask | null) => a === null || a === 'slash' || a === 'special';
