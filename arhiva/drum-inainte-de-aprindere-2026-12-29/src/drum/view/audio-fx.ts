/**
 * All noises of the road. By ear, the same language as with the guards: deep = along the ground (jump), high = over the head (duck), a creature in the middle = step aside,
 * a whistling pot = shield. Each creature is heard coming as what it is. Whatever is freed rings in the key of the song. No voices: the thief squeaks and giggles like a toy.
 */
import { degree, hz, SCALES } from '../../joc/view/audio.ts';
import { warnShape } from '../../garzi/view/audio.ts';
import type { Shape } from '../../act/view/audio.ts';
import type { Blow, Kind } from '../../garzi/types.ts';
import { LAND, type Ask, type ThingKind } from '../types.ts';
import { CHATTER, clamp, FULL, RoadSynth, type Noise, type Out, type Tone, type Wave } from './audio-synth.ts';
import type { Chord } from './audio-song.ts';

export type Danger = 'ball' | 'chimney' | 'centipede' | 'moth' | 'ladder' | 'loot';
const DANGERS: ReadonlySet<ThingKind> = new Set<Danger>(['ball', 'chimney', 'centipede', 'moth', 'ladder', 'loot']);
export const isDanger = (k: ThingKind): k is Danger => DANGERS.has(k);
export type Alarm = Danger | Extract<Blow, 'low' | 'high' | 'thrust' | 'arrow' | 'slam'>;
export interface AlarmShape extends Shape { /** 0..1: how near; speeds up the shaking of the voice */ k: number }
/** Every danger by ear; k = 0..1 up to the touch. All of them grow until the touch and rise; only the chimney, which is down at k = LAND, lies there quietly after. */
export function dangerShape(a: Alarm, k: number, from: number, out: AlarmShape): AlarmShape {
  const grow = 0.5 + 0.5 * k * k, set = (m: number, tone: number, cut: number, air: number, wind: number) => { out.m = m; out.tone = tone; out.cut = cut; out.air = air; out.wind = wind; out.pan = from; };
  out.k = k;
  switch (a) {
    // something heavy rolls: a rumble that trembles, slowly at first, then quickly
    case 'ball': { const w = Math.sin(2 * Math.PI * (1.2 * k + 3 * k * k)); set(43 + 9 * k, 0.34 * grow * (0.85 + 0.15 * w), 260 + 700 * k, 170 * 2.4 ** k * (1 + 0.2 * w), grow * (0.55 + 0.3 * w)); break; }
    // old bricks lean: stick, slip, stick, the creak climbs; once it lies on the road it only settles, low and quiet
    case 'chimney': {
      if (k < LAND) { const u = k / LAND, l = 0.15 + 0.85 * u * u, slip = Math.sin(2 * Math.PI * (4 * u + 5 * u * u)) > -0.1 ? 1 : 0.25; set(44 + 13 * u + 1.5 * slip, 0.26 * l * slip, 500 + 1300 * u, 500 + 900 * u, 0.3 * l * slip); }
      else { out.k = 0; set(48 + 4 * k, 0.04 + 0.07 * k, 380, 260, 0.08 + 0.08 * k); }
      break;
    }
    // many small feet on stone, deep and quick
    case 'centipede': { const step = Math.sin(2 * Math.PI * k * (11 + 7 * k)) > 0 ? 1 : 0.15; set(35 + 9 * k, 0.4 * grow, 350 + 750 * k, 700 + 900 * k, 0.7 * grow * step); break; }
    // big soft wings, high, fluttering; it swings less the nearer it comes
    case 'moth': { const p = 2 * Math.PI * (3 * k + 4 * k * k), w = 0.5 + 0.5 * Math.cos(p); set(68 + 11 * k, 0.08 * grow * (0.4 + 0.6 * w), 1500 + 1500 * k, 1400 * 2.2 ** k * (0.85 + 0.3 * w), grow * (0.12 + 0.7 * w * w)); out.pan = clamp(from + 0.4 * Math.cos(p / 2) * (1 - k), -0.8, 0.8); break; }
    // dry wood on two small shoulders: it creaks high and its rungs rattle
    case 'ladder': { const r = Math.sin(70 * k * (0.6 + k)) > 0.45 ? 1 : 0.1; set(74 + 9 * k + 0.8 * r, 0.14 * grow, 1800 + 1800 * k, 1900 + 1500 * k, 0.55 * grow * r); break; }
    // the pot whistles as it flies
    case 'loot': set(57 + 10 * k + 5 * k ** 3, 0.2 * grow, 1400 + 1800 * k, 900 + 2200 * k, 0.16 * grow); break;
    // the recruits do what their masters do, a fourth higher and with less behind it
    default: warnShape(a, k, from < 0 ? -1 : 1, false, out); out.m += a === 'low' || a === 'slam' ? 3 : 5; out.pan = from; break;
  }
  return out;
}
/** Voices, ratios, shaking, echo and width of the wind of an alarm. */
export const TIMBRE: Record<Alarm, readonly [readonly OscillatorType[], readonly number[], Wave | null, number?, number?]> = {
  ball: [['sawtooth', 'triangle', 'square'], [1, 1.5, 2.01], { rate: 4, to: 14, depth: 0.7 }, 0.1, 1], chimney: [['sawtooth', 'square'], [1, 1.063], { rate: 13, to: 26, depth: 0.85 }, 0.15, 4],
  centipede: [['square', 'triangle'], [1, 2.02], { rate: 15, to: 25, depth: 1 }, 0.1, 2.2], moth: [['triangle', 'sine'], [1, 1.5], { rate: 17, to: 26, depth: 0.8 }, 0.15, 1.2],
  ladder: [['triangle', 'sine'], [1, 2.76], { rate: 9, to: 21, depth: 0.9 }, 0.12, 5], loot: [['sine', 'triangle'], [1, 2.005], { rate: 7, to: 15, depth: 0.25 }, 0.15, 6],
  low: [['square', 'triangle'], [1, 2.005], { rate: 7, depth: 0.3 }, 0.12, 0.8], high: [['triangle', 'sine'], [1, 2.005], { rate: 11, depth: 0.3 }, 0.12, 1.1], thrust: [['square', 'triangle'], [1, 1.008], { rate: 9, depth: 0.2 }, 0.12, 1.1],
  arrow: [['triangle', 'sawtooth'], [1, 1.004], { rate: 19, depth: 0.25 }], slam: [['sawtooth', 'triangle', 'square'], [1, 2.005, 3.01], null],
};
/** Level of the held part of an alarm, from the measurements. */
export const ALARM: Record<Alarm, number> = { ball: 0.55, chimney: 0.9, centipede: 0.6, moth: 1.05, ladder: 1, loot: 0.9, low: 0.59, high: 0.59, thrust: 0.46, arrow: 0.79, slam: 0.38 };
export const ANSWER: Record<Alarm, 'jump' | 'duck' | 'side' | 'shield'> = { ball: 'side', chimney: 'side', centipede: 'jump', moth: 'duck', ladder: 'duck', loot: 'shield', low: 'jump', high: 'duck', thrust: 'side', arrow: 'shield', slam: 'side' };
/** The knocks say what to do, whatever comes; the same as with the guards. */
const COUNT = { jump: [43, 50], duck: [79, 86], side: [62, 69], shield: [71, 74] } as const;

export type Fx = Alarm | 'step' | 'dash' | 'jump' | 'land' | 'duck' | 'shieldOn' | 'shieldOff' | 'evade' | 'perfect' | 'block' | 'bong' | 'stumble' | 'swing' | 'zap' | 'bounce' | 'lantern' | 'web' | 'caught' | 'free' | 'bloom' | 'missLantern' | 'missWeb' | 'now'
  | 'throw' | 'squeak' | 'giggle' | 'ouch' | 'crash' | 'enter' | 'shoot' | 'open' | 'hit' | 'clang' | 'potBurst' | 'fling' | 'special' | 'specialHit' | 'ready' | 'raise' | 'hurt' | 'lost' | 'won' | 'retry' | 'pause' | 'resume' | 'part' | 'arena' | 'dark' | 'thunder' | 'gate';
/** [level trim from the measurements, how far the music dips (1 = not), seconds of the dip, reverb] */
export const FX: Record<Fx, readonly [number, number, number, number]> = {
  ball: [1.35, 0.6, 0.4, 0.15], chimney: [1.05, 0.4, 0.55, 0.3], centipede: [2.1, 0.75, 0.2, 0.1], moth: [2.6, 0.7, 0.18, 0.18], ladder: [2.2, 0.75, 0.2, 0.15], loot: [2, 0.75, 0.15, 0.2], zap: [1.6, 0.55, 0.3, 0.35], bounce: [2.7, 0.75, 0.12, 0.2], low: [3.24, 0.75, 0.12, 0.12], high: [2.19, 0.75, 0.12, 0.12], thrust: [1.97, 0.75, 0.12, 0.12], arrow: [3.94, 0.8, 0.1, 0.12], slam: [1.17, 0.55, 0.2, 0.2],
  step: [2.75, 1, 0, 0.05], dash: [2.45, 1, 0, 0.1], jump: [2.57, 1, 0, 0.1], land: [1.32, 1, 0, 0.1], duck: [1.64, 1, 0, 0.1], shieldOn: [1.14, 1, 0, 0.2], shieldOff: [2.11, 1, 0, 0.15], evade: [1.51, 1, 0, 0.18], perfect: [0.94, 0.55, 0.3, 0.35], block: [1.55, 0.55, 0.18, 0.25], bong: [1.85, 0.55, 0.18, 0.25], stumble: [2.04, 0.55, 0.35, 0.12],
  swing: [2, 1, 0, 0.1], lantern: [2.07, 0.6, 0.12, 0.35], web: [1.86, 0.4, 0.3, 0.3], caught: [1.27, 0.4, 0.3, 0.25], free: [1.62, 0.3, 0.9, 0.5], bloom: [1.41, 0.75, 0.4, 0.6], missLantern: [1.45, 0.9, 0.2, 0.2], missWeb: [1.3, 0.6, 0.3, 0.15], now: [1.72, 0.9, 0.1, 0.25],
  throw: [0.86, 0.85, 0.15, 0.15], squeak: [0.73, 0.9, 0.1, 0.12], giggle: [0.69, 0.8, 0.3, 0.15], ouch: [0.78, 0.85, 0.2, 0.15], crash: [1.01, 0.6, 0.6, 0.25], enter: [0.62, 0.75, 0.4, 0.2], shoot: [4.9, 0.75, 0.1, 0.12], open: [0.69, 0.75, 0.3, 0.2], hit: [1.36, 0.4, 0.22, 0.2], clang: [4.52, 0.75, 0.12, 0.2], potBurst: [1.38, 0.3, 0.6, 0.3], fling: [0.81, 0.75, 0.3, 0.3],
  special: [0.84, 0.4, 0.3, 0.3], specialHit: [1.3, 0.15, 0.8, 0.35], ready: [1.14, 0.5, 0.6, 0.35], raise: [1.04, 1, 0, 0.35], hurt: [1.53, 0.45, 0.35, 0.15], lost: [0.86, 0.4, 1.1, 0.4], won: [1.48, 0.8, 0.5, 0.5], retry: [1.06, 0.8, 0.2, 0.2], pause: [0.85, 1, 0, 0.2], resume: [0.98, 1, 0, 0.2],
  part: [1.15, 0.8, 0.3, 0.35], arena: [1.35, 0.6, 0.4, 0.3], dark: [1.01, 0.35, 1.4, 0.4], thunder: [0.46, 1, 0, 0.5], gate: [1.43, 0.85, 0.8, 0.5],
};
const SMALL: ReadonlySet<Fx> = new Set<Fx>(['step', 'giggle', 'squeak', 'ouch', 'throw', 'enter', 'open', 'fling', 'thunder', 'bloom', 'part', 'now']);
const ONCE = 0.04;
/** Which stumble: index into the kinds. */
export const TRIPS: readonly ThingKind[] = ['ball', 'chimney', 'centipede', 'moth', 'ladder', 'loot'];

export class RoadNoises extends RoadSynth {
  protected last: Partial<Record<Fx, number>> = {}; private later: { name: Fx; pan: number; x: number; gain: number; at: number; who: Kind }[] = []; private dip = { depth: 1, until: 0 }; private bed = 1;
  /** The harmony of this moment; RoadAudio keeps it in step with the song. */
  protected chord: Chord = { root: 43, notes: [55, 59, 62] };

  /** Lower the music for a moment; a weaker dip never cancels a deeper one. */
  protected dipTo(depth: number, seconds: number) {
    const t = this.ctx!.currentTime; if (depth >= 1 || (t < this.dip.until && depth > this.dip.depth)) return;
    this.dip.depth = depth; this.dip.until = t + seconds; const g = this.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(depth * this.bed, t, 0.01); g.setTargetAtTime(this.bed, t + seconds, 0.1);
  }
  protected setBed(b: number) {
    if (b === this.bed) return;
    this.bed = b; const t = this.ctx!.currentTime, g = this.duck.gain;
    if (t >= this.dip.until) { g.cancelScheduledValues(t); g.setTargetAtTime(b, t, 0.07); } else { g.cancelScheduledValues(this.dip.until); g.setTargetAtTime(b, this.dip.until, 0.1); }
  }
  /** `x`: which one of a family (link of the chain, number of the hit), `at` seconds from now; `who` for the recruits. What comes later is made later. */
  protected fx(name: Fx, pan = 0, x = 0, gain = 1, at = 0, who: Kind = 'lance') {
    if (at > 0.07) { this.later.push({ name, pan, x, gain, at: this.ctx!.currentTime + at, who }); return; }
    const t = this.ctx!.currentTime + at, was = this.last[name]; if ((was !== undefined && Math.abs(t - was) < ONCE) || this.live >= FULL) return;
    this.last[name] = t; const [trim, depth, seconds, verb] = FX[name], out = this.channel(trim * gain, clamp(pan, -0.8, 0.8), verb); if (SMALL.has(name)) out.most = CHATTER; this.dipTo(depth, seconds + at);
    this.sound(name, out, t, x, who); if (!out.live.size) out.onEmpty!();
  }
  protected due(t: number) { const q = this.later; for (let i = 0; i < q.length; i++) if (q[i].at <= t + 0.03) { const e = q.splice(i--, 1)[0]; this.fx(e.name, e.pan, e.x, e.gain, Math.max(0, e.at - t), e.who); } }
  protected forget() { this.later.length = 0; }

  /** One lamp catches light: a small bell that opens slowly, on its side of the street. */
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
    const v = 0.97 + Math.random() * 0.06, key = this.song, T = (o: Tone, at = 0) => this.t(out, t + at, o), N = (o: Noise, at = 0) => this.n(out, t + at, o);
    /** Ladder in the key of the moment; what rings after a cut climbs on it. */
    const rung = (n: number) => degree(67 + key, SCALES.major, clamp(n, 0, 12)), c = this.chord.notes, [c0, c1, c2] = [c[0] + key, c[1] + key, c[2] + key];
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
    const wood = (f: number, gain: number, at = 0) => { T({ type: 'triangle', freq: f * v, to: f * 0.8, dur: 0.11, gain, attack: 0.001 }, at); T({ freq: f * 2.4 * v, dur: 0.05, gain: gain * 0.4, attack: 0.001 }, at); };
    /** A steel string that lets go: up, then its loose end whips. */
    const twang = (m: number, gain: number, at = 0) => { T({ type: 'sawtooth', freq: hz(m) * 1.06, to: hz(m), glide: 0.05, dur: 0.42, gain, attack: 0.001, vib: { rate: 32, to: 9, depth: 90 }, filter: { type: 'bandpass', freq: 3600, to: 900, q: 1 } }, at); };
    const whistle = (from: number, to: number, dur: number, gain: number, at = 0) => T({ freq: from, to, dur, gain, attack: 0.03, hold: dur * 0.6, vib: { rate: 9, depth: 45 } }, at);
    /** Toy squeak: rubber, two quick bends; not a mouth. */
    const squeak = (m: number, gain: number, at = 0, dur = 0.1) => { T({ freq: hz(m) * v, to: hz(m + 9) * v, dur, gain, attack: 0.01, hold: dur * 0.4 }, at); T({ type: 'triangle', freq: hz(m) * 2 * v, to: hz(m + 9) * 2 * v, dur: dur * 0.8, gain: gain * 0.18, attack: 0.01 }, at); };
    switch (name) {
      // ── the danger goes by; the loudest moment is the touch itself
      case 'ball': // it rolls past, the stolen lamps in it knock together
        N({ dur: 0.7, gain: 1.1, attack: 0.02, hold: 0.12, rate: 0.5 * v, filter: { type: 'lowpass', freq: 700, to: 150 }, trem: { rate: 14, to: 6, depth: 0.7 } }); thump(130, 52, 0.3, 0.9); for (let i = 0; i < 5; i++) { thump(105 - 7 * i, 58, 0.11, 0.42 - 0.06 * i, 0.08 + i * 0.11); metal([620 + 170 * ((i * 3) % 5), 1490 + 90 * i], 0.1, 0.11 - 0.014 * i, 4200, 0.04 + i * 0.1 + 0.03 * Math.random()); } break;
      case 'chimney': // brick and iron hit the road, then bricks hop and its tin cap rolls
        punch(190, 44, 1.2); thump(92, 42, 0.7, 0.8); crunch(3200, 0.7, 1.1, 0.01); metal([174, 287, 455, 718], 0.8, 0.2, 2800, 0.02); for (let i = 0; i < 8; i++) { const at = 0.1 + i * 0.07 + 0.04 * Math.random(); wood(260 + 240 * Math.random(), 0.45 * 0.85 ** i, at); crunch(2400, 0.07, 0.4 * 0.85 ** i, at); } for (let i = 0; i < 3; i++) metal([880 - 60 * i], 0.14, 0.09 * 0.75 ** i, 4200, 0.55 + i * 0.12); break;
      case 'zap': // lightning on a roof: tearing crack, then the thunder of it
        snap(1.1); N({ dur: 0.11, gain: 1.3, attack: 0.001, filter: { type: 'highpass', freq: 1800 } }); crackle(5, 0.12, 0.8, 0.02); sweep(4800, 420, 0.3, 0.8, 0.6, 0.002, 0.03); N({ dur: 0.8, gain: 0.8, attack: 0.04, rate: 0.45, filter: { type: 'lowpass', freq: 700, to: 140 }, trem: { rate: 11, to: 5, depth: 0.6 } }, 0.07); break;
      case 'centipede': for (let i = 0; i < 16; i++) { const at = i * 0.026 + 0.008 * Math.random(), g = 0.5 * 0.89 ** i; thump(210 + 40 * (i % 3), 120, 0.04, g, at); N({ dur: 0.018, gain: g, attack: 0.001, filter: { type: 'bandpass', freq: 1300 + 300 * (i % 4), q: 2.5 } }, at); } break; // the legs patter off
      case 'moth': sweep(2800, 650, 0.3, 1, 0.9, 0.05); N({ dur: 0.55, gain: 0.8, attack: 0.04, filter: { type: 'bandpass', freq: 2100 * v, to: 900, q: 1.1 }, trem: { rate: 24, to: 13, depth: 1 } }, 0.05); T({ type: 'triangle', freq: hz(88), to: hz(76), dur: 0.3, gain: 0.08, attack: 0.04, trem: { rate: 24, to: 13, depth: 1 } }, 0.05); break;
      case 'ladder': for (let i = 0; i < 7; i++) { const at = i * 0.042 + 0.012 * Math.random(); wood(620 + 130 * ((i * 5) % 7), 0.55 - 0.05 * i, at); } T({ type: 'sawtooth', freq: 720 * v, to: 610, dur: 0.36, gain: 0.09, attack: 0.03, trem: { rate: 27, depth: 0.95 }, filter: { type: 'bandpass', freq: 2100, q: 3 } }, 0.04); break;
      case 'loot': // copper, hollow: it rings on as it goes
        snap(0.35); metal([415, 667, 1103], 0.3, 0.1, 3800); for (const [f, g] of [[554, 0.3], [1490, 0.12], [2305, 0.06]]) T({ freq: f * v, to: f * 0.97 * v, dur: 0.7, gain: g, attack: 0.002, vib: { rate: 11, to: 6, depth: 28 } }); break;
      case 'bounce': // the pot on the stones; x = which touch
        thump(230 + 40 * x, 120, 0.08, 0.45); snap(0.3); metal([494 + 90 * x, 784 + 130 * x, 1245 + 170 * x], 0.24, 0.14, 4200); T({ freq: (988 + 180 * x) * v, dur: 0.28, gain: 0.2, attack: 0.001, vib: { rate: 24, depth: 30 } }); break;
      case 'low': sweep(1900, 260, 0.26, 0.9, 1.1, 0.006); crackle(2, 0.18, 0.35, 0.08); break;
      case 'high': sweep(3600, 800, 0.26, 0.9, 1.4, 0.006); crackle(2, 0.18, 0.35, 0.08); break;
      case 'thrust': sweep(2400, 5200, 0.12, 0.7, 1.6, 0.004); sweep(4200, 700, 0.22, 0.6, 1.3, 0.004, 0.03); break;
      case 'arrow': sweep(4400, 1300, 0.16, 0.8, 2, 0.004); T({ freq: 1900 * v, to: 900, dur: 0.12, gain: 0.12 }); break;
      case 'slam': punch(210, 56, 0.9); metal([233, 392, 622], 0.4, 0.14, 1900); boing(45, 0.4, 0.2, 0.1); break;
      case 'shoot': T({ type: 'sawtooth', freq: 440 * v, to: 392, dur: 0.22, gain: 0.3, attack: 0.001, vib: { rate: 60, to: 30, depth: 70 }, filter: { type: 'lowpass', freq: 4200, to: 600 } }); snap(0.4); break;
      // ── the hero; wet stones under his boots
      case 'step': thump(150 + 25 * x, 85, 0.06, 0.4); N({ dur: 0.045, gain: 0.3, attack: 0.002, filter: { type: 'bandpass', freq: 1500 + 400 * x, q: 1.2 } }); N({ dur: 0.07, gain: 0.1, attack: 0.012, filter: { type: 'bandpass', freq: 4200 + 500 * x, q: 0.8 } }, 0.012); break;
      case 'jump': T({ type: 'triangle', freq: 250 * v, to: 620 * v, dur: 0.18, gain: 0.3 }); sweep(500, 1900, 0.18, 0.4, 1.4, 0.03); break;
      case 'land': thump(190, 85, 0.13, 0.55); crunch(2600, 0.09, 0.5); sweep(2600, 5200, 0.14, 0.24, 0.8, 0.02, 0.02); break;
      case 'dash': sweep(600, 2600, 0.19, 0.7, 1.3, 0.05); thump(170, 95, 0.07, 0.3); break;
      case 'duck': T({ type: 'triangle', freq: 420 * v, to: 180 * v, dur: 0.16, gain: 0.3 }); sweep(3200, 1400, 0.32, 0.4, 0.9, 0.03); break; // slides on his knees
      case 'shieldOn': [62, 67, 74].forEach((m, i) => T({ type: 'triangle', freq: hz(m + key - 5), to: hz(m + key), glide: 0.08, dur: 0.3, gain: 0.2, attack: 0.012, vib: { rate: 17, depth: 22 } }, i * 0.02)); sweep(800, 3200, 0.2, 0.22, 2, 0.06); break;
      case 'shieldOff': T({ type: 'triangle', freq: hz(71 + key), to: hz(62 + key), dur: 0.18, gain: 0.22, attack: 0.01 }); break;
      case 'evade': bell(74 + key, 0.16, 0.24); bell(79 + key, 0.32, 0.3, 0.075); break;
      case 'perfect': [74, 79, 83, 86].forEach((m, i) => bell(m + key, 0.5 + 0.12 * i, 0.22, i * 0.045)); T({ type: 'triangle', freq: hz(67 + key), to: hz(55 + key), glide: 0.3, dur: 0.5, gain: 0.24, attack: 0.01, hold: 0.12 }); sweep(3400, 420, 0.36, 0.5, 1.6, 0.02); break;
      case 'block': punch(220, 85, 0.7); metal([392, 587, 932, 1397], 0.34, 0.13, 4200); crackle(5, 0.25, 0.5, 0.02); bell(79 + key, 0.45, 0.2, 0.02); break;
      case 'bong': // BONG: a pot on a lid, big and wobbling, and the arm shakes after it
        punch(220, 85, 0.6); for (const [r, g, d] of [[1, 0.6, 1], [2.02, 0.26, 0.6], [2.98, 0.14, 0.4]]) T({ type: 'triangle', freq: 196 * r * 1.12, to: 196 * r, glide: 0.07, dur: d, gain: g, attack: 0.002, vib: { rate: 9, to: 5, depth: 70 } }); metal([392, 587, 932], 0.34, 0.11, 3600); boing(55, 0.4, 0.14, 0.12); break;
      case 'stumble': // what it was, then boots, elbows, and a helmet that settles
        if (x === 0) { thump(150, 55, 0.3, 1); metal([466, 698], 0.16, 0.12, 3200, 0.03); for (let i = 0; i < 3; i++) tink(1700 + 500 * i, 0.1, 0.15, 0.05 + i * 0.05); } // into the ball: a fat thud, lamps jingle
        else if (x === 1) { crunch(2800, 0.35, 0.9); for (let i = 0; i < 4; i++) wood(380 - 50 * i, 0.5 - 0.08 * i, 0.02 + i * 0.06); } // over the bricks
        else if (x === 2) { for (let i = 0; i < 6; i++) squeak(64 + (i % 3) * 4, 0.14, i * 0.045, 0.04); boing(46, 0.4, 0.4, 0.04); } // trips over all those legs
        else if (x === 3) { N({ dur: 0.45, gain: 1, attack: 0.02, filter: { type: 'bandpass', freq: 1700, to: 700, q: 0.8 }, trem: { rate: 28, to: 14, depth: 1 } }); thump(170, 90, 0.14, 0.4); } // a face full of wings
        else if (x === 4) { wood(470, 0.9); T({ freq: 1180 * v, to: 940, dur: 0.12, gain: 0.3, attack: 0.001 }); for (let i = 0; i < 4; i++) wood(820 - 90 * i, 0.3 - 0.05 * i, 0.07 + i * 0.05); for (let i = 0; i < 3; i++) T({ freq: 2100 + 280 * (i % 2), to: 2800, dur: 0.07, gain: 0.13, attack: 0.01 }, 0.42 + i * 0.1); } // head on a rung, birds
        else { for (const [f, g] of [[330, 0.4], [887, 0.18], [1640, 0.08]]) T({ freq: f * v, dur: 0.6, gain: g, attack: 0.002, vib: { rate: 8, depth: 40 } }); metal([330, 523], 0.22, 0.12, 2800); } // the pot, full on
        for (let i = 0; i < 3; i++) { wood([330, 262, 208][i], 0.42 - 0.07 * i, 0.12 + i * 0.1); crunch(2200, 0.05, 0.4, 0.12 + i * 0.1); } T({ type: 'triangle', freq: 320, to: 640, dur: 0.13, gain: 0.18, attack: 0.02 }, 0.46); break;
      // ── the sword sets light free
      case 'swing': sweep(600, 3000, 0.18, 0.8, 1.6, 0.06); T({ freq: hz(67 + key), to: hz(79 + key), dur: 0.16, gain: 0.07, attack: 0.05 }); break;
      case 'lantern': { // the sword strikes the lantern like a bell of warm glass, one note higher with every link; it swings, the cord creaks
        const f = hz(rung(x + 2)); snap(0.15); thump(240, 150, 0.07, 0.25); for (const [r, g, d] of [[1, 0.42, 1.1], [2.003, 0.12, 0.7], [2.76, 0.07, 0.3]]) T({ freq: f * r, dur: d, gain: g, attack: 0.006, pure: true }); T({ type: 'triangle', freq: f / 2, dur: 0.6, gain: 0.14, attack: 0.015, pure: true });
        T({ type: 'sawtooth', freq: 260 * v, to: 330, dur: 0.34, gain: 0.07, attack: 0.08, trem: { rate: 21, to: 12, depth: 0.95 }, filter: { type: 'bandpass', freq: 1100, to: 1500, q: 3 } }, 0.09); break;
      }
      case 'web': // four wires, one after the other, then their ends whip the ground
        snap(0.9); thump(210, 80, 0.18, 0.7); sweep(4600, 900, 0.22, 0.7, 1.1, 0.002); [c0, c1, c2, c0 + 12].forEach((m, i) => twang(m, 0.34, i * 0.035)); for (let i = 0; i < 3; i++) sweep(1400 + 500 * i, 5200, 0.09, 0.5, 1.6, 0.03, 0.16 + i * 0.07); crackle(6, 0.4, 0.5, 0.1); bell(rung(3), 0.6, 0.26, 0.03); bell(rung(5), 0.8, 0.26, 0.1); T({ freq: 700 * v, to: 3200, dur: 0.24, gain: 0.14, attack: 0.02, hold: 0.12, trem: { rate: 45, depth: 0.8 } }, 0.3); break; // and zip, the spider is up its thread
      case 'caught': punch(230, 84, 0.85); metal([523, 784, 1175, 1760], 0.26, 0.15, 5200); bell(rung(x * 2 + 1), 0.5, 0.34); bell(rung(x * 2 + 3), 0.6, 0.28, 0.07); break;
      case 'bloom': // the light itself: warm air that opens over the street, in the harmony of the moment; x = how much
        chord([c0, c1 + 12, c2, c0 + 24, c2 + 12].slice(0, 3 + Math.min(2, x)), 1.7 + 0.2 * x, 0.075, 0, 3000, 0.16); T({ freq: hz(c2 + 24), dur: 1.5, gain: 0.07, attack: 0.25, hold: 0.3, pure: true, vib: { rate: 5, depth: 12 } }, 0.1); sweep(1800, 6200, 0.9, 0.1, 1, 0.45); break;
      case 'free': // the stolen lantern: everything he had carried away comes back at once
        snap(0.7); thump(170, 60, 0.4, 0.8); chord([c0 - 12, c0, c2, c1 + 12, c0 + 24, c2 + 12], 2.3, 0.095, 0.02, 4200, 0.05); for (let i = 0; i < 7; i++) bell(rung(3 + i), 0.9, 0.2, 0.08 + i * 0.08); sweep(900, 6500, 1.3, 0.24, 0.9, 0.5); break;
      case 'missLantern': for (const [r, g] of [[1, 0.42], [2.4, 0.09]]) T({ freq: hz(59 + key) * r, to: hz(58 + key) * r, dur: 0.55, gain: g, attack: 0.014, filter: { type: 'lowpass', freq: 900, to: 300 } }); thump(130, 90, 0.1, 0.2); break; // a soft, dull dong
      case 'missWeb': for (let i = 0; i < 5; i++) twang(45 + 2 * i, 0.3, i * 0.055); sweep(700, 2600, 0.34, 0.6, 1.2, 0.2); boing(52, 0.36, 0.4, 0.3); break;
      case 'now': bell(86 + key, 0.22, 0.22); bell(91 + key, 0.3, 0.18, 0.05); break; // in reach
      // ── the thief: rubber, springs, tin
      case 'squeak': squeak(81 + x, 0.3); squeak(84 + x, 0.26, 0.12, 0.08); break;
      case 'giggle': for (let i = 0; i < 6; i++) squeak(88 - i + (i % 2) * 3, 0.26 - 0.02 * i, i * 0.088, 0.055); squeak(76, 0.24, 0.6, 0.16); break;
      case 'throw': squeak(79, 0.24); boing(57, 0.34, 0.4, 0.07); sweep(700, 2400, 0.22, 0.35, 1.5, 0.08, 0.07); break;
      case 'ouch': squeak(90, 0.32, 0.03, 0.12); T({ freq: hz(94), to: hz(76), dur: 0.3, gain: 0.26, attack: 0.02, vib: { rate: 19, depth: 130 } }, 0.16); boing(60, 0.4, 0.26, 0.2); break;
      case 'crash': // his propeller gives up; whistle, three hops, a wheel that rolls away
        whistle(1500, 330, 0.62, 0.24); T({ type: 'sawtooth', freq: 150, to: 45, dur: 0.6, gain: 0.2, trem: { rate: 26, to: 7, depth: 0.9 }, filter: { type: 'lowpass', freq: 1400, to: 500 } }); for (let i = 0; i < 3; i++) { wood(300 - 40 * i, 0.6 - 0.14 * i, 0.62 + i * 0.21); metal([523 + 60 * i], 0.14, 0.13 - 0.03 * i, 3600, 0.62 + i * 0.21); }
        boing(50, 0.3, 0.24, 0.64); for (let i = 0; i < 4; i++) tink(1900 + 40 * i, 0.06, 0.13 * 0.85 ** i, 1.24 + 0.4 * (1 - 0.68 ** i)); break;
      // ── recruits: small tin soldiers
      case 'enter': whistle(1250, 460, 0.42, 0.18); if (who === 'hammer') { punch(170, 60, 0.75, 0.46); metal([196, 330, 523], 0.6, 0.15, 1700, 0.46); boing(43, 0.4, 0.24, 0.54); } else { thump(200, 90, 0.16, 0.6, 0.46); metal([784, 1175], 0.12, 0.1, 3600, 0.46); for (let i = 0; i < 4; i++) tink(1500 - 90 * i, 0.06, 0.16 * 0.8 ** i, 0.56 + 0.36 * (1 - 0.7 ** i)); if (who === 'bow') T({ type: 'sawtooth', freq: hz(76 + key), to: hz(81 + key), dur: 0.2, gain: 0.12, attack: 0.03, filter: { type: 'bandpass', freq: 1900, q: 1 } }, 0.62); } break;
      case 'open': T({ freq: hz(84 + key), to: hz(67 + key), dur: 0.36, gain: 0.26, attack: 0.02, hold: 0.16, vib: { rate: 9, depth: 45 } }); for (let i = 0; i < 4; i++) T({ freq: 2100 + 280 * (i % 2), to: 2900, dur: 0.07, gain: 0.12, attack: 0.01 }, 0.36 + i * 0.11); break;
      case 'hit': // x = nth: the second one is the last and lands deeper
        punch(x > 1 ? 185 : 215, x > 1 ? 60 : 78, x > 1 ? 1.15 : 0.95); if (who === 'bow') { twang(62 + key, 0.4, 0.01); wood(520, 0.4); } else { metal([466, 740, 1175], 0.24, 0.15, 4200); for (let i = 0; i < 2; i++) tink([1870, 2795][i], 0.2, 0.24); } bell(rung(x * 2 + 1), 0.5, 0.32); if (x > 1) { bell(rung(5), 0.6, 0.26, 0.05); bell(rung(7), 0.7, 0.22, 0.1); } break;
      case 'clang': if (who === 'hammer') { metal([262, 415, 659, 1047], 0.6, 0.042, 2600); T({ freq: 262 * v, dur: 0.8, gain: 0.09, attack: 0.001, vib: { rate: 7, depth: 14 } }); snap(0.1); boing(55, 0.3, 0.04, 0.06); } else { metal([587, 932, 1397], 0.26, 0.14, 3800); T({ type: 'triangle', freq: 1480 * v, dur: 0.3, gain: 0.15, vib: { rate: 26, depth: 45 } }); snap(0.3); } break;
      case 'potBurst': punch(165, 50, 1.2); metal([196, 311, 523, 830], 0.9, 0.2, 2600); T({ freq: 196, dur: 1.1, gain: 0.4, attack: 0.001, vib: { rate: 6, depth: 18 } }); crunch(3600, 0.5, 0.8); for (let i = 0; i < 9; i++) metal([(i % 3 ? 740 : 494) + 45 * i, 1175], 0.09, 0.12 * 0.9 ** i, 4200, 0.3 + i * 0.075 + 0.03 * Math.random()); for (let i = 0; i < 6; i++) tink(1046 + 14 * i, 0.1, 0.16 * 0.85 ** i, 0.95 + 0.4 * (1 - 0.72 ** i)); break;
      case 'fling': whistle(620, 2100, 0.75, 0.2); sweep(700, 3200, 0.5, 0.4, 1.3, 0.1); tink(2790, 0.4, 0.16, 0.95); tink(3520, 0.5, 0.12, 1.02); break; // over the wall and far away
      // ── the special
      case 'special': sweep(260, 5200, 0.27, 1, 1, 0.22); T({ type: 'sawtooth', freq: hz(43 + key), to: hz(79 + key), dur: 0.26, gain: 0.22, attack: 0.16, filter: { type: 'lowpass', freq: 500, to: 5000 } }); [74, 79, 86].forEach((m, i) => bell(m + key, 0.3, 0.14, i * 0.06)); break;
      case 'specialHit': // a door of light slams open: the blow, the chord over it, and stars raining for a second
        thump(98, 58, 0.8, 0.45, 0.01); N({ dur: 1.3, gain: 0.4, attack: 0.03, hold: 0.2, filter: { type: 'bandpass', freq: 3800, to: 500, q: 0.6 } }, 0.04); chord([43, 55, 62, 67, 71, 74].map((m) => m + key), 1.6, 0.105, 0.03, 4200); for (let i = 0; i < 8; i++) T({ type: 'triangle', freq: hz(rung(11 - (i * 3) % 7 + (i >> 2)) + 12), dur: 0.5, gain: 0.12, attack: 0.003, pure: true }, 0.28 + i * 0.085); break;
      case 'ready': [67, 71, 74, 79].forEach((m, i) => { bell(m + key, i > 2 ? 0.9 : 0.25, 0.26, i * 0.085); T({ type: 'sawtooth', freq: hz(m + key), dur: i > 2 ? 0.6 : 0.12, gain: 0.1, attack: 0.008, hold: i > 2 ? 0.25 : 0.04, pure: true, filter: { type: 'lowpass', freq: 1000, to: 3600, time: 0.06 } }, i * 0.085); }); sweep(900, 5200, 0.5, 0.2, 1.6, 0.3); break;
      case 'raise': bell(79 + key, 0.8, 0.24); bell(86 + key, 0.9, 0.16, 0.05); break;
      // ── states
      case 'hurt': thump(160, 62, 0.28, 1); crunch(1100, 0.18, 0.7); snap(0.3); for (const d of [0, 1]) T({ type: 'triangle', freq: hz(64 + key + d), to: hz(52 + key + d), dur: 0.36, gain: 0.32, pure: true, filter: { type: 'lowpass', freq: 2200, to: 500 } }, 0.02); T({ type: 'sine', freq: 1500, to: 700, dur: 0.22, gain: 0.12 }, 0.1); break;
      case 'lost': [67, 64, 62, 67].forEach((m, i) => { T({ type: 'triangle', freq: hz(m), dur: 0.8, gain: 0.3, attack: 0.04, pure: true }, i * 0.28); T({ type: 'sine', freq: hz(m - 12), dur: 0.8, gain: 0.2, attack: 0.04, pure: true }, i * 0.28); }); break; // warm, ends upwards: once more
      case 'won': for (let i = 0; i < 8; i++) bell(degree(67, SCALES.major, i + 2), 0.9, 0.15, i * 0.07); break;
      case 'retry': [67, 74, 79].forEach((m, i) => bell(m + key, 0.35, 0.3, i * 0.08)); break;
      case 'pause': [74, 67].forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008, pure: true }, i * 0.11)); break;
      case 'resume': [67, 74].forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008, pure: true }, i * 0.1)); break;
      case 'part': [67, 74].forEach((m, i) => bell(m + key, 0.7, 0.24, i * 0.12)); sweep(500, 2600, 0.6, 0.24, 1.2, 0.35); break;
      case 'arena': punch(150, 60, 0.6); for (const m of [43, 50]) T({ type: 'sawtooth', freq: hz(m + key) * 0.97, to: hz(m + key), glide: 0.1, dur: 0.9, gain: 0.24, attack: 0.05, hold: 0.4, filter: { type: 'lowpass', freq: 500, to: 1500, time: 0.3 } }); break;
      case 'dark': // window after window goes out, down to nothing, and the wind comes in
        for (let i = 0; i < 9; i++) { const m = degree(91 + key, SCALES.minor, -i); T({ type: 'triangle', freq: hz(m), to: hz(m - 5), dur: 0.3, gain: 0.2 * 0.93 ** i, attack: 0.003 }, i * 0.11); } sweep(2600, 260, 1.5, 0.6, 0.8, 0.5); T({ type: 'sawtooth', freq: hz(55 + key), to: hz(35 + key), dur: 1.5, gain: 0.16, attack: 0.3, filter: { type: 'lowpass', freq: 900, to: 200 } }); break;
      case 'thunder': N({ dur: 1.9, gain: 0.7, attack: 0.25, rate: 0.35, filter: { type: 'lowpass', freq: 420, to: 130 }, trem: { rate: 5, to: 2.5, depth: 0.7 } }); break; // far behind the mountains
      case 'gate': for (let i = 0; i < 3; i++) T({ type: 'sawtooth', freq: 82 + 7 * i, to: 98 + 9 * i, dur: 0.5, gain: 0.16, attack: 0.1, vib: { rate: 11, to: 6, depth: 60 }, filter: { type: 'bandpass', freq: 420, to: 640, q: 2.5 } }, i * 0.4); N({ dur: 1.8, gain: 0.4, attack: 0.4, rate: 0.45, filter: { type: 'bandpass', freq: 220, to: 360, q: 1.2 } }); chord([55, 62, 67, 71].map((m) => m + key), 2.2, 0.08, 0.2, 3600, 0.6); sweep(700, 5200, 1.8, 0.16, 0.8, 1); break;
    }
  }
}
/** The big words that are dangers sound by themselves; nothing else needs a noise. */
export const quietAsk = (a: Ask | null) => a === null || a === 'slash' || a === 'special';
