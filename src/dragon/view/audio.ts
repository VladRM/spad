/**
 * Sound of the ball game with the dragon, all of it synthesised, no files, no voices. The heart is the blow back: a bright tock that climbs a scale with
 * every blow of the rally, the dragon answers low and wooden. The tune is the one of the 'dragon' level (joc/view/audio.ts).
 */
import { clamp, Synth, type Desk, type Epoch, type Out } from '../../comun/audio/synth.ts';
import { hz } from '../../comun/audio/level.ts';
import { degree, dueSteps, MUSIC, SCALES, stepNotes, type MusicNote } from '../../joc/view/audio.ts';
import type { Danger, SunEvent, SunGameView, SunView } from '../types.ts';

const SPEC = MUSIC.dragon;
const DESK: Desk = {
  limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 52, spare: 0.01, hall: { seconds: 1.5, bright: 0.36, decay: 3.6, level: 0.55 },
  music: 0.24, drums: 0.7, open: 9000, crowd: { music: 40, all: 90 }, duck: { down: 0.012, up: 0.18, bed: 0.1 }, held: { verb: 0.15, follow: 0.02 }, wet: { keys: 0.14, lead: 0.2 }, leave: 0.5, doors: 'none', bends: false,
};
/** The whoosh of a sun begins so many seconds before the touch. */
const NEAR = 1;
/** Pitch of the n-th blow of a rally (1 = first): climbs a pentatonic scale in the key of the tune, then stays. */
export const tockMidi = (n: number) => degree(SPEC.root + 24, SCALES.minor, clamp(n - 1, 0, 11));
export const tempo = (phase: number) => SPEC.bpm * (1 + 0.04 * phase);
/** The sun whose moment is to be heard: the one that arrives first. */
export function incoming(suns: readonly SunView[]) {
  let first: SunView | null = null;
  for (const s of suns) if (s.state === 'in' && s.left > 0 && s.left <= NEAR && (!first || s.left < first.left)) first = s;
  return first;
}

type Hum = 'sun' | 'great' | 'shield';
export class SunAudio extends Synth<SunGameView, 'dragon', Hum> {
  private next = 0; private step = 0; private sun = -1; private sealed = -1;

  /** Pass a context only to render offline (tests). */
  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }

  protected hush() { if (!this.ctx) return; for (const k in this.held) this.drop(k as Hum, 0.08); this.sun = -1; }

  // ── small tools: `at` = seconds from now
  private ch(gain = 1, pan = 0, verb = 0.18) { return this.channel(gain, clamp(pan, -0.8, 0.8), verb); }
  private note(o: Out, at: number, m: number, dur: number, gain: number, type: OscillatorType = 'sine', attack = 0.003) { this.t(o, this.ctx!.currentTime + at, { type, freq: hz(m), dur, gain, attack }); }
  private glide(o: Out, at: number, from: number, to: number, dur: number, gain: number, type: OscillatorType = 'sine', attack = 0.006) { this.t(o, this.ctx!.currentTime + at, { type, freq: from, to, dur, gain, attack }); }
  private air(o: Out, at: number, type: BiquadFilterType, freq: number, to: number, dur: number, gain: number, attack = 0.01, q = 1) { this.n(o, this.ctx!.currentTime + at, { dur, gain, attack, filter: { type, freq, to, q } }); }
  private chord(o: Out, at: number, notes: readonly number[], dur: number, gain: number, spread = 0, attack = 0.02) { notes.forEach((m, i) => this.note(o, at + i * spread, m, dur, gain, 'triangle', attack)); }
  private thump(o: Out, at: number, gain: number, freq = 150) { this.glide(o, at, freq, 46, 0.24, gain, 'sine', 0.002); this.air(o, at, 'lowpass', 900, 200, 0.12, gain * 0.5, 0.002); }

  /** The blow back: a hard click, a clear bell on the note of the rally, a little body. */
  private tock(n: number, perfect: boolean, pan: number) {
    const o = this.ch(1, pan, 0.25), m = tockMidi(n);
    this.air(o, 0, 'bandpass', 3200, 1800, 0.035, 0.45, 0.001, 1.4);
    this.note(o, 0, m, 0.34, 0.34, 'sine', 0.001); this.note(o, 0, m - 12, 0.14, 0.22, 'triangle', 0.001); this.note(o, 0, m + 19.02, 0.09, 0.1, 'sine', 0.001);
    this.thump(o, 0, 0.3, 220);
    if (perfect) for (let i = 0; i < 4; i++) this.note(o, 0.05 + i * 0.045, m + [12, 19, 24, 31][i], 0.22, 0.09);
  }
  /** The wing of the dragon: the same knock, low and wooden. */
  private bat(lob: boolean, pan: number) {
    const o = this.ch(1, pan, 0.3);
    this.glide(o, 0, 240, 150, 0.16, 0.4, 'triangle', 0.001); this.note(o, 0, SPEC.root + 3, 0.1, 0.14, 'square', 0.001); this.air(o, 0, 'bandpass', 700, 450, 0.07, 0.35, 0.001, 2.5);
    if (lob) this.lob();
  }
  /** High into the arch: a long falling whistle. */
  private lob() { const o = this.ch(0.8, 0, 0.35); this.glide(o, 0.05, 1500, 420, 1.3, 0.13, 'sine', 0.25); this.air(o, 0.05, 'bandpass', 2600, 600, 1.3, 0.14, 0.3, 3); }

  /** Each thing has its own shape, none of them a pure rising tone like the sun. `g`: louder when it sets off. */
  private danger(kind: Danger, g: number) {
    const o = this.ch(g, 0, 0.2);
    switch (kind) {
      case 'coal': // stones knocking over a deep growl
        this.t(o, this.ctx!.currentTime, { type: 'sawtooth', freq: 62, to: 55, dur: 0.7, gain: 0.3, attack: 0.04, trem: { rate: 17, depth: 0.9 }, filter: { type: 'lowpass', freq: 320 } });
        for (let i = 0; i < 6; i++) this.air(o, i * 0.1 + (i % 2) * 0.025, 'bandpass', 380 - (i % 3) * 90, 160, 0.07, 0.55, 0.002, 3);
        break;
      case 'wave': // a low flame that climbs
        this.air(o, 0, 'lowpass', 180, 1500, 0.75, 0.6, 0.5, 1.5); this.glide(o, 0, 70, 180, 0.75, 0.25, 'triangle', 0.4);
        break;
      case 'tail': // two heavy swishes
        for (const at of [0, 0.3]) { this.air(o, at, 'bandpass', 250, 1100, 0.14, 0.7, 0.1, 2.2); this.air(o, at + 0.13, 'bandpass', 1100, 200, 0.18, 0.55, 0.01, 2.2); }
        break;
      case 'fire': // a breath drawn in, crackling
        this.air(o, 0, 'highpass', 600, 4200, 0.62, 0.32, 0.55, 0.8);
        for (let i = 0; i < 11; i++) this.air(o, 0.05 + i * 0.05 + (i % 3) * 0.012, 'highpass', 3000 + (i % 4) * 900, 2500, 0.018, 0.22 + 0.025 * i, 0.001);
        break;
    }
  }

  onEvent(e: SunEvent, v: SunGameView) {
    this.view = v; if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry') this.hush();
    if (!this.ready()) return;
    const pan = (id: number) => (v.suns.find((s) => s.id === id)?.x ?? v.hero.x) / 4, hero = v.hero.x / 3.6, fx = () => this.ch(1, hero);
    switch (e.type) {
      case 'phase': this.chord(this.ch(0.8), 0, [62, 69, 74, 77].map((m) => m + e.index * 2), 0.8, 0.11, 0.09); this.thump(this.ch(), 0, 0.3); this.dipTo(0.6, 0.6); break;
      case 'serve': { const o = this.ch(0.7, pan(e.id), 0.35); this.note(o, 0, 81, 0.3, 0.14); this.note(o, 0.11, 86, 0.4, 0.14); break; }
      case 'throw': if (e.lob) this.lob(); else this.air(this.ch(0.8, pan(e.id)), 0, 'bandpass', 500, 1600, 0.28, 0.3, 0.08, 1.5); break;
      case 'bat': this.bat(e.lob, pan(e.id)); this.dipTo(0.65, 0.2); break;
      case 'return':
        this.drop('sun', 0.02); this.sun = -1; this.tock(e.n, e.perfect, pan(e.id)); this.dipTo(0.45, 0.25);
        if (e.last) { const o = this.ch(1, 0, 0.45); this.chord(o, 0.03, [tockMidi(e.n) - 12, tockMidi(e.n), tockMidi(e.n) + 7], 0.7, 0.09); this.air(o, 0, 'bandpass', 800, 3500, 0.6, 0.25, 0.2, 2); }
        break;
      case 'miss': { this.drop('sun', 0.05); const o = this.ch(0.8, pan(e.id)); this.air(o, 0, 'bandpass', 2000, 500, 0.35, 0.25, 0.02, 2); this.note(o, 0.12, 69, 0.18, 0.13, 'triangle'); this.note(o, 0.28, 65, 0.3, 0.13, 'triangle'); break; }
      case 'struck': { const o = this.ch(1.1, 0, 0.5); this.thump(o, 0, 0.75); this.chord(o, 0, [50, 57, 62, 66, 69], 1.1, 0.13, 0.012, 0.005); this.note(o, 0.05, 86, 0.6, 0.08); this.dipTo(0.3, 0.8); break; }
      case 'warn': this.danger(e.kind, 0.9); this.dipTo(0.55, 0.8); break;
      case 'come': this.danger(e.kind, 1.05); this.dipTo(0.6, 0.5); break;
      case 'touch': if (e.kind === 'fire') this.air(this.ch(), 0, 'lowpass', 2400, 700, 0.85, 0.45, 0.06); break;
      case 'slash': this.air(this.ch(0.7, 0.2 * Math.cos(e.degrees * Math.PI / 180), 0.08), 0, 'bandpass', 900, 3000, 0.13, 0.3, 0.05, 1.8); break;
      case 'open': { const o = this.ch(0.8, 0, 0.4); this.chord(o, 0, [74, 78, 81, 86], 0.45, 0.09, 0.06, 0.004); break; }
      case 'hit': { const o = fx(); this.thump(o, 0, 0.3 + 0.35 * e.power, 170 + 20 * e.n); this.note(o, 0, degree(62, SCALES.minor, Math.min(9, e.n)), 0.16, 0.22, 'triangle', 0.001); this.air(o, 0, 'bandpass', 2400, 900, 0.07, 0.3, 0.001); this.dipTo(0.5, 0.2); break; }
      case 'free': { const o = this.ch(0.8, 0, 0.45), m = degree(SPEC.root + 36, SCALES.minor, e.n % 8); this.note(o, 0.08, m, 0.4, 0.11); this.note(o, 0.16, m + 7, 0.5, 0.09); break; }
      case 'close': this.glide(this.ch(), 0, 220, 110, 0.35, 0.2, 'triangle', 0.02); break;
      case 'dash': this.air(this.ch(0.6, e.dir * 0.4), 0, 'bandpass', 500, 1400, 0.16, 0.3, 0.04); break;
      case 'jump': this.glide(fx(), 0, 220, 470, 0.17, 0.11, 'triangle'); break;
      case 'land': this.thump(fx(), 0, 0.25, 110); break;
      case 'duck': this.air(fx(), 0, 'lowpass', 900, 250, 0.16, 0.22, 0.02); break;
      case 'shield': if (e.on) { const o = fx(); this.note(o, 0, 62, 0.25, 0.14, 'triangle'); this.note(o, 0, 69.1, 0.25, 0.1, 'triangle'); } break;
      case 'evade': { const o = fx(); if (e.kind === 'fire') this.chord(o, 0, [62, 69], 0.3, 0.14, 0, 0.002); this.note(o, 0, 81, 0.14, 0.1, 'triangle'); this.note(o, 0.08, 86, 0.22, 0.1, 'triangle'); if (e.perfect) this.note(o, 0.16, 93, 0.3, 0.09); break; }
      case 'hurt': { const o = fx(); this.thump(o, 0, 0.6, 190); this.glide(o, 0.02, 330, 130, 0.4, 0.22, 'sawtooth'); this.dipTo(0.35, 0.6); break; }
      case 'great': this.chord(this.ch(0.9, 0, 0.5), 0, [50, 57, 62, 66, 74], 2.2, 0.09, 0.12, 0.5); this.dipTo(0.5, 2); break;
      case 'raise': this.air(this.ch(), 0, 'bandpass', 400, 2400, 0.7, 0.25, 0.4, 1.5); break;
      case 'launch': { const o = this.ch(1, 0, 0.5); this.thump(o, 0, 0.7); this.air(o, 0, 'bandpass', 400, 5000, 1.4, 0.4, 0.5, 1.5); this.glide(o, 0, 200, 1600, 1.3, 0.18, 'triangle', 0.1); this.chord(o, 0.1, [62, 66, 69, 74, 78], 1.8, 0.1, 0.07); this.dipTo(0.3, 1.8); break; }
      case 'won': { const o = this.ch(0.9, 0, 0.4); [62, 66, 69, 74].forEach((m, i) => this.note(o, i * 0.14, m, 0.35, 0.18, 'triangle')); this.chord(o, 0.6, [62, 69, 74, 78, 81], 1.8, 0.1); this.dipTo(0.35, 2.2); break; }
      case 'lost': { const o = this.ch(0.9, 0, 0.4); [69, 65, 62, 57].forEach((m, i) => this.note(o, i * 0.22, m, 0.5, 0.15, 'triangle', 0.02)); break; }
      case 'retry': case 'resume': this.note(this.ch(0.7), 0, 74, 0.2, 0.15, 'triangle'); break;
      case 'pause': this.note(this.ch(0.7), 0, 69, 0.2, 0.15, 'triangle'); break;
      case 'say': break; // words are read, never voiced
    }
  }

  /** Call once per picture. */
  update(v: SunGameView, _dt?: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return;
    const t = this.ctx!.currentTime, play = v.state === 'play';
    this.muffle(v.state === 'paused' || v.state === 'lost' ? 700 : DESK.open, t, 0.08);
    this.pump();
    // the sun that comes: air and a tone that rise and stop at the very touch
    const s = play ? incoming(v.suns) : null;
    if (!s || s.id !== this.sun) { if (this.sun !== -1 && this.sun !== this.sealed) this.drop('sun', 0.05); this.sun = -1; }
    if (s && s.id !== this.sealed && v.pace > 0) {
      const k = clamp(1 - s.left / NEAR), h = (this.held.sun ??= this.hold(['sine', 'sine'], [1, 1.5], null, 0.1, 1.5)); this.sun = s.id;
      h.set({ m: 62 + 14 * k, tone: 0.01 + 0.07 * k * k, cut: 800 + 3000 * k, air: 400 + 3200 * k * k, wind: 0.04 + 0.3 * k * k, pan: clamp(s.x / 4, -0.6, 0.6) }, t);
      // the end is written ahead, so that it does not hang on the beat of the pictures
      if (s.left / v.pace < 0.05) { h.close(0.015, t + s.left / v.pace); delete this.held.sun; this.sealed = s.id; this.sun = -1; }
    }
    if (!v.suns.some((x) => x.id === this.sealed && x.state === 'in')) this.sealed = -1;
    // the great sun swells with the sword
    if (play && v.great) { const k = v.great.lift; (this.held.great ??= this.hold(['sawtooth', 'triangle', 'triangle', 'sine'], [1, 1.5, 2.003, 2.52], null, 0.5)).set({ m: 50 + 12 * k, tone: 0.02 + 0.09 * k, cut: 400 + 2800 * k, air: 600 + 3000 * k, wind: 0.02 + 0.12 * k, pan: 0 }, t, 0.06); } else this.drop('great', 0.3);
    if (play && v.hero.shield) (this.held.shield ??= this.hold(['triangle', 'triangle'], [1, 1.503], null, 0.25)).set({ m: 50, tone: 0.05, cut: 1100, air: 1700, wind: 0.02, pan: clamp(v.hero.x / 3.6, -0.8, 0.8) }, t, 0.04); else this.drop('shield', 0.1);
  }

  // ── music
  pump(ahead = 0.2) {
    if (!this.wanted || !this.ready()) return;
    const now = this.ctx!.currentTime, v = this.view, phase = v?.phase ?? 0, dur = 30 / tempo(phase);
    if (!this.epoch) { this.epoch = this.startMusic(); this.next = now + 0.06; this.step = 0; }
    const run = dueSteps(this.next, this.step, now, ahead, dur); this.next = run.next; this.step = run.step;
    for (const d of run.due) for (const x of stepNotes(SPEC, d.step, phase)) this.play(x, d.at, dur, this.epoch);
  }
  private play(x: MusicNote, at: number, eighth: number, e: Epoch) {
    const f = hz(x.midi), d = x.len * eighth, g = x.vel;
    switch (x.voice) {
      case 'bass': this.t(e.low, at, { type: 'triangle', freq: f * 2, dur: d, gain: 0.28 * g }); break;
      case 'pad': this.t(e.keys, at, { type: 'triangle', freq: f, dur: d, gain: 0.14 * g, attack: 0.2 }); break;
      case 'arp': this.t(e.keys, at, { type: 'sine', freq: f, dur: d, gain: 0.2 * g }); break;
      case 'lead': this.t(e.lead, at, { type: SPEC.lead, freq: f, dur: d, gain: 0.24 * g, attack: 0.012 }); break;
      case 'kick': this.t(e.drums, at, { freq: 140, to: 50, glide: 0.08, dur: 0.18, gain: 0.45 * g }); break;
      case 'hat': this.n(e.drums, at, { dur: 0.04, gain: 0.12 * g, filter: { type: 'highpass', freq: 7000 } }); break;
    }
  }
}
