/**
 * Sound of the duel with the Sun Dragon (docs/DUEL.md), all of it synthesised: no files, no speech (he growls and breathes).
 * Every attack can be told apart with closed eyes from its first instant:
 *   claw = metal scraping, rising to the touch · coal = stone tearing, then heavy bounces · wave = a jaw clacks, then fire rips ·
 *   tail = a creaking coil, then a whoosh from its side · breath = air drawn in, a silence, a crack, a steady rush.
 * What has to end at the touch (scrape, intake, bounces) follows `left` of the view, so slow motion and hit-stop bend it too.
 */
import { clamp, Synth, type Desk, type Epoch, type Out, type Shape } from '../../comun/audio/synth.ts';
import { hz } from '../../comun/audio/level.ts';
import type { Attack, DuelEvent, DuelView } from '../types.ts';

// ───────────────────────── the music, pure: one theme, a mood for every act
export type Mood = 'terrace' | 'bridge' | 'crown' | 'great' | 'dawn' | 'lost';
export const BPM: Record<Mood, number> = { terrace: 96, bridge: 136, crown: 108, great: 72, dawn: 92, lost: 72 };

export function moodOf(v: DuelView | null): Mood {
  if (!v) return 'terrace';
  if (v.state === 'won' || v.dragon.act === 'friend') return 'dawn';
  if (v.state === 'lost') return 'lost';
  if (v.great) return v.great.ready && v.great.lift >= 1 && v.hero.act === 'won' ? 'dawn' : 'great';
  return (['terrace', 'bridge', 'crown'] as const)[v.act];
}

type Bar = ReadonlyMap<number, { m: number; len: number }>;
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "D4.4 F#4.2 -.10": note.length in sixteenths, '-' is a rest. */
function bar(src: string): Bar {
  const out = new Map<number, { m: number; len: number }>();
  let at = 0;
  for (const tok of src.split(' ')) {
    const [name, l] = tok.split('.'), n = /^([A-G])(#?)(\d)$/.exec(name);
    if (n) out.set(at, { m: 12 * (Number(n[3]) + 1) + PC[n[1]] + (n[2] ? 1 : 0), len: Number(l) });
    at += Number(l);
  }
  return out;
}
/** The dragon's theme: a fifth up and a slow walk down. */
const THEME = ['D4.4 A4.6 G4.2 F4.4', 'E4.4 F4.2 G4.2 A4.8', 'A#4.4 A4.4 G4.4 F4.4', 'E4.6 F4.2 D4.8',
  'D4.4 A4.6 G4.2 F4.4', 'G4.4 A4.2 A#4.2 C5.8', 'D5.6 C5.2 A#4.4 A4.4', 'G4.4 E4.4 C#4.8'].map(bar);
const ANSWER = ['F4.2 G4.2 A4.4 D5.8', 'C5.2 A#4.2 A4.4 G4.8', 'A#4.2 C5.2 D5.4 F5.4 D5.4', 'C#5.8 A4.6 -.2'].map(bar);
/** The same theme in major, for the sunrise. */
const SUNRISE = ['D4.4 A4.6 G4.2 F#4.4', 'E4.4 F#4.2 G4.2 A4.8', 'B4.4 A4.4 G4.4 F#4.4', 'E4.6 F#4.2 D4.8',
  'D4.4 A4.6 B4.2 C#5.4', 'D5.4 E5.2 F#5.2 G5.8', 'F#5.6 E5.2 D5.4 C#5.4', 'D5.16'].map(bar);

/** Root (bass) of a chord and the three notes above. */
type Chord = readonly [number, number, number, number];
const Dm: Chord = [38, 57, 62, 65], Am: Chord = [33, 57, 60, 64], Bb: Chord = [34, 58, 62, 65], C: Chord = [36, 55, 60, 64], Gm: Chord = [31, 55, 58, 62];
const A: Chord = [33, 57, 61, 64], D: Chord = [38, 57, 62, 66], G: Chord = [31, 55, 59, 62], Bm: Chord = [35, 54, 59, 62];
/** Sixteen bars: the theme, four bars of riff without it, the answer. */
const ROUND: readonly Chord[] = [Dm, Am, Bb, Dm, Dm, C, Bb, A, Dm, Bb, C, A, Dm, Gm, Bb, A];
const BRIGHT: readonly Chord[] = [D, A, G, D, Bm, G, A, D];

type Lane = 'kick' | 'taiko' | 'snare' | 'hat' | 'crash' | 'bass' | 'pad' | 'arp' | 'brass' | 'lead' | 'strings' | 'bell';
export interface Note { v: Lane; m: number; /** sixteenths */ len: number; g: number }

/** `n`: sixteenths since the mood began. */
export function score(mood: Mood, n: number): Note[] {
  const s = n % 16, bars = Math.floor(n / 16), b = bars % 16, round = Math.floor(bars / 16) % 2, out: Note[] = [];
  const add = (v: Lane, m: number, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const ch = mood === 'dawn' ? BRIGHT[bars % 8] : mood === 'great' ? [D, G, D, A][bars % 4] : mood === 'lost' ? [Dm, Bb, Gm, A][bars % 4] : ROUND[b];
  const [root, x, y, z] = ch, beat = s % 4 === 0, riff = b >= 8 && b < 12;
  const line = b < 8 ? THEME[b] : b >= 12 ? ANSWER[b - 12] : null;
  const sing = (from: Bar | null, v: Lane, up = 0, g = 1) => { const t = from?.get(s); if (t) add(v, t.m + up, t.len, g); };
  if (s === 0) for (const m of [x, y, z]) add('pad', m, 16, mood === 'crown' || mood === 'great' ? 1.2 : 0.8);
  // a run-up at the end of every eight bars
  const fill = b % 8 === 7 && s >= 12;
  switch (mood) {
    case 'terrace':
      if (s === 0 || s === 10 || (b % 4 === 3 && s === 14)) add('kick', 0, 1, s ? 0.75 : 1);
      if (s === 6 || s === 8 || (b % 2 === 1 && s === 3)) add('taiko', s === 8 ? 38 : 43, 1, s === 8 ? 1 : 0.7);
      if (s === 4 || s === 12) add('snare', 0, 1, 0.6);
      if (beat && b >= 4) add('hat', 0, 1, 0.5);
      if (s === 0 || s === 6 || s === 10) add('bass', root, s ? 4 : 5.5);
      if (riff) { if (s === 0 || s === 3 || s === 6 || s === 12) add('brass', root + (s === 6 ? 15 : 12), 3, 0.9); }
      else sing(line, 'brass', -12);
      if (round && !riff) sing(line, 'strings', 0, 0.6);
      break;
    case 'bridge':
      if (beat || (b % 4 === 3 && s === 14)) add('kick', 0, 1, beat ? 0.9 : 0.6);
      if (s === 4 || s === 12) add('snare', 0);
      if (s % 2 === 0 || b % 8 >= 4) add('hat', 0, 1, s % 4 === 2 ? 1 : 0.45);
      if (s % 2 === 0) add('bass', root + (s % 8 === 6 ? 12 : 0), 1.6, beat ? 1 : 0.7);
      if (riff || b >= 4) add('arp', [x, y, z, x + 12, z, y][(s + b) % 6] + 12, 1, riff ? 1 : 0.55);
      sing(line, 'lead', round ? 12 : 0);
      if (b >= 12) sing(line, 'brass', -12, 0.7);
      if (riff && (s === 0 || s === 6 || s === 11)) add('brass', y, 3, 0.7);
      break;
    case 'crown':
      if (s === 0 || s === 3) add('taiko', 36, 1, s ? 0.6 : 1);
      if (s === 8) add('snare', 0, 1, 0.8);
      if (b % 4 >= 2 && s % 2 === 0) add('hat', 0, 1, 0.35);
      if (s === 0 || s === 8) add('bass', root, 8, 0.9);
      // tense: the low strings saw, the theme lies wide above them
      if (s % 2 === 0) add('arp', (s % 8 === 6 ? y : x) - 12 + (s % 4 === 2 ? 1 : 0), 1, 0.7);
      sing(line, 'strings', round ? 12 : 0);
      sing(line, 'brass', -12, 0.65);
      if (riff && beat) add('brass', root + 12 + [0, 1, 0, 3][s >> 2], 4, 0.8);
      break;
    case 'great':
      if (s === 0 || s === 3) add('kick', 0, 1, s ? 0.35 : 0.55);
      if (beat) add('bell', [x, y, z, y][s >> 2] + 12, 4, 0.7);
      if (s === 0) add('bass', root, 16, 0.6);
      break;
    case 'dawn':
      if (s === 0 || s === 8) add('taiko', 38, 1, 0.8);
      if (bars % 8 === 0 && s === 0) add('crash', 0);
      if (s === 0 || s === 8) add('bass', root, 8, 0.8);
      sing(SUNRISE[bars % 8], 'brass'); sing(SUNRISE[bars % 8], 'strings', 12, 0.7);
      if (s % 2 === 0) add('bell', [x, y, z, x + 12][(s >> 1) % 4] + 12, 2, 0.45);
      return out;
    case 'lost':
      if (beat) add('bell', [x, y, z, y][s >> 2], 4, 0.6);
      return out;
  }
  if (mood !== 'great') {
    if (fill) { add('taiko', 50 - (s - 12) * 3, 1, 0.6 + (s - 12) * 0.13); add('snare', 0, 1, 0.4 + (s - 12) * 0.15); }
    if (s === 0 && b % 8 === 0 && (bars || mood === 'bridge')) add('crash', 0, 1, 0.8);
  }
  return out;
}

// ───────────────────────── the noises and the band
const DESK: Desk = {
  limiter: { threshold: -9, ratio: 14, attack: 0.002, release: 0.13 }, floor: 55, spare: 0.01, hall: { seconds: 1.6, bright: 0.38, decay: 3.4, level: 0.5 },
  music: 0.24, drums: 0.75, open: 8500, crowd: { music: 70, all: 130 }, duck: { down: 0.012, up: 0.22, bed: 0.1 }, held: { verb: 0.12, follow: 0.02 }, wet: { keys: 0.2, lead: 0.25 }, leave: 0.6, doors: 'none', bends: false,
};
/** The breath: the intake stops so long before the touch; the silence before the crack. */
export const HUSH = 0.24;
/** The coal hits the floor when so many seconds are left. */
export const BOUNCES = [0.9, 0.58, 0.32, 0.12] as const;

type Hum = 'scrape' | 'intake' | 'rush' | 'sun' | 'shield' | 'blade' | 'raise';

export class DuelAudio extends Synth<DuelView, 'dragon', Hum> {
  private next = 0; private step = 0; private origin = -1; private mood: Mood = 'terrace';
  /** Sixteenths of a fill still to play, since a plate opened. */
  private flourish = 0;
  /** The attack that is being told, its bounces heard, and whether its held part is over. */
  private tell = -1; private bounced = 0; private sealed = false;

  /** Pass a context only to render offline (tests). */
  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }

  protected hush() { if (!this.ctx) return; for (const k in this.held) this.drop(k as Hum, 0.08); this.tell = -1; this.setBed(1); }

  // ── small tools: `at` = seconds from now
  /** A place for one effect; freed when its last source ends. */
  private on(build: (o: Out) => void, gain = 1, pan = 0, verb = 0.18, to = pan, over = 0) {
    const t = this.ctx!.currentTime, o = this.channel(gain, clamp(pan, -0.85, 0.85), verb, t, clamp(to, -0.85, 0.85), over);
    build(o); if (!o.live.size) o.onEmpty!();
  }
  private note(o: Out, at: number, m: number, dur: number, gain: number, type: OscillatorType = 'sine', attack = 0.003) { this.t(o, this.ctx!.currentTime + at, { type, freq: hz(m), dur, gain, attack }); }
  private glide(o: Out, at: number, from: number, to: number, dur: number, gain: number, type: OscillatorType = 'sine', attack = 0.005) { this.t(o, this.ctx!.currentTime + at, { type, freq: from, to, dur, gain, attack }); }
  private air(o: Out, at: number, type: BiquadFilterType, freq: number, to: number, dur: number, gain: number, attack = 0.008, q = 1, hold = 0) { this.n(o, this.ctx!.currentTime + at, { dur, gain, attack, hold, filter: { type, freq, to, q } }); }
  private rip(o: Out, at: number, freq: number, to: number, dur: number, gain: number, rate: number, q = 0.9, attack = 0.03) { this.n(o, this.ctx!.currentTime + at, { dur, gain, attack, hold: dur * 0.5, trem: { rate, depth: 0.85, to: rate * 1.6 }, filter: { type: 'bandpass', freq, to, q } }); }
  private chord(o: Out, at: number, notes: readonly number[], dur: number, gain: number, spread = 0, attack = 0.02, type: OscillatorType = 'triangle') { notes.forEach((m, i) => this.note(o, at + i * spread, m, dur, gain, type, attack)); }
  /** Weight: a falling low note with its octaves, so that a laptop has it too. */
  private punch(o: Out, at: number, gain: number, freq = 190, dur = 0.26) {
    this.glide(o, at, freq, freq * 0.3, dur, gain, 'sine', 0.002); this.glide(o, at, freq * 2.3, freq * 0.9, dur * 0.5, gain * 0.5, 'triangle', 0.002);
    this.air(o, at, 'lowpass', 1600, 300, dur * 0.55, gain * 0.8, 0.002);
  }
  /** Struck metal: partials that do not belong together. */
  private metal(o: Out, at: number, base: number, dur: number, gain: number) {
    [1, 1.483, 2.137, 2.71].forEach((k, i) => this.note(o, at, 69 + 12 * Math.log2(base * k / 440), dur * (1 - i * 0.16), gain * (1 - i * 0.15), i < 2 ? 'square' : 'sine', 0.001));
  }
  private knock(o: Out, at: number, freq: number, gain: number) { this.glide(o, at, freq * 1.25, freq, 0.07, gain, 'triangle', 0.001); this.air(o, at, 'bandpass', freq * 2.6, freq * 2, 0.035, gain * 1.4, 0.001, 3); }
  /** Stones: `n` sharp grains over `span` seconds. */
  private rubble(o: Out, at: number, n: number, span: number, gain: number) {
    for (let i = 0; i < n; i++) { const f = 260 + ((i * 7) % 5) * 190; this.air(o, at + (i + Math.random() * 0.6) * span / n, 'bandpass', f, f * 0.6, 0.06, gain, 0.002, 2.5); }
  }
  private growl(o: Out, at: number, from: number, to: number, dur: number, gain: number) {
    this.t(o, this.ctx!.currentTime + at, { type: 'sawtooth', freq: from, to, dur, gain, attack: dur * 0.2, trem: { rate: 26, depth: 0.7 }, filter: { type: 'lowpass', freq: 900, to: 350 } });
    this.rip(o, at, 420, 240, dur, gain * 0.7, 31, 1.2, dur * 0.2);
  }
  private wings(o: Out, at: number, n: number, gain: number, gap = 0.34) { for (let i = 0; i < n; i++) { this.air(o, at + i * gap, 'bandpass', 200, 750, gap * 0.85, gain, gap * 0.45, 1.3); this.air(o, at + i * gap + gap * 0.4, 'lowpass', 700, 180, gap * 0.5, gain * 0.8, 0.02); } }

  // ── tells: the first instant of each
  private warn(kind: Attack, seconds: number, from: -1 | 1) {
    const side = from * 0.7;
    this.setBed(0.55);
    switch (kind) {
      case 'claw': // a blade drawn over stone and steel: high, rough, metallic
        this.on((o) => { this.rip(o, 0, 2300, 3100, 0.34, 0.9, 55, 5, 0.004); this.metal(o, 0, 1240, 0.3, 0.075); this.air(o, 0, 'highpass', 4200, 6000, 0.12, 0.3, 0.001); }, 1.15, side, 0.2); break;
      case 'coal': // the lip of a furnace breaks off: a low crack and tumbling grit
        this.on((o) => { this.punch(o, 0, 0.5, 130, 0.2); this.air(o, 0, 'lowpass', 2600, 250, 0.22, 0.9, 0.001); this.rubble(o, 0.05, 10, 0.55, 0.85); this.glide(o, 0, 110, 58, 0.5, 0.25, 'sawtooth', 0.04); }, 1.1, 0, 0.2); break;
      case 'wave': // clack! of his jaws, clack, and one tick of the paving
        this.on((o) => { this.knock(o, 0, 640, 0.75); this.knock(o, 0.12, 470, 0.85); this.punch(o, 0.12, 0.25, 150, 0.12); this.note(o, 0.34, 100, 0.06, 0.16, 'sine', 0.001); this.air(o, 0.34, 'highpass', 3500, 3500, 0.025, 0.4, 0.001); }, 1.15, 0, 0.3); break;
      case 'tail': { // a coil wound tighter: slow wooden creaks that come quicker
        const d = clamp(seconds - 0.35, 0.5, 1.5);
        this.on((o) => {
          this.n(o, this.ctx!.currentTime, { dur: d, gain: 1.5, attack: 0.004, hold: d * 0.7, trem: { rate: 11, depth: 1, to: 34 }, filter: { type: 'bandpass', freq: 520, to: 1050, q: 9 } });
          this.t(o, this.ctx!.currentTime, { type: 'sawtooth', freq: 150, to: 340, dur: d, gain: 0.2, attack: 0.004, hold: d * 0.6, trem: { rate: 11, depth: 1, to: 34 }, filter: { type: 'bandpass', freq: 750, to: 1300, q: 3 } });
          this.knock(o, 0, 330, 0.4);
        }, 1.15, side, 0.12); break;
      }
      case 'breath': // he draws air in: nothing but wind that rises (the held intake does the rest)
        this.on((o) => { this.air(o, 0, 'bandpass', 300, 800, 0.4, 0.75, 0.05, 2.2); this.glide(o, 0, 180, 330, 0.4, 0.16, 'sine', 0.06); }, 2.4, 0, 0.15); break;
      case 'sun': // glassy, wobbling, not of the dragon
        this.on((o) => { [86, 93, 98].forEach((m, i) => this.t(o, this.ctx!.currentTime + i * 0.07, { freq: hz(m), dur: 0.8, gain: 0.14, vib: { rate: 9, depth: 45 } })); }, 1, 0, 0.45); break;
    }
  }
  private come(kind: Attack, id: number, v: DuelView) {
    const a = v.dragon.attack?.id === id ? v.dragon.attack : null, left = a ? Math.max(0.15, a.left) : undefined, from = a?.from ?? 1;
    switch (kind) {
      case 'claw': this.on((o) => this.air(o, 0, 'bandpass', 500, 1500, (left ?? 0.34) + 0.05, 0.4, 0.2, 1.3), 1, from * 0.7); break;
      case 'coal': this.on((o) => this.air(o, 0, 'lowpass', 220, 700, (left ?? 1) + 0.1, 0.55, (left ?? 1) * 0.8), 1); break;
      case 'wave': { const d = (left ?? 0.85) + 0.3; this.on((o) => { this.punch(o, 0, 0.35, 140, 0.16); this.rip(o, 0, 380, 1700, d, 1.2, 19, 0.8, d * 0.6); this.rip(o, 0.04, 1500, 2600, d - 0.04, 0.55, 43, 1.4, d * 0.6); }, 1.1); break; }
      case 'tail': { const d = (left ?? 0.34) + 0.28; this.on((o) => { this.air(o, 0, 'bandpass', 240, 1600, d, 1.5, d * 0.55, 2); this.air(o, 0, 'lowpass', 300, 900, d, 0.5, d * 0.6); }, 1.2, from * 0.85, 0.15, -from * 0.85, d); break; }
      case 'sun': this.on((o) => this.air(o, 0, 'bandpass', 1500, 3800, (left ?? 1.4) + 0.05, 0.25, (left ?? 1.4) * 0.9, 3), 1); break;
      case 'breath': break;
    }
  }
  private touch(kind: Attack) {
    switch (kind) {
      case 'claw': this.on((o) => this.air(o, 0, 'bandpass', 2600, 500, 0.18, 0.55, 0.01, 1.6), 1); break;
      case 'coal': this.on((o) => { this.punch(o, 0, 0.6, 160); this.rubble(o, 0.02, 5, 0.2, 0.6); }, 1); break;
      case 'wave': this.on((o) => this.air(o, 0, 'bandpass', 1300, 500, 0.4, 0.55, 0.02, 0.8), 1); break;
      case 'tail': this.on((o) => this.air(o, 0, 'bandpass', 1400, 350, 0.2, 0.6, 0.01, 1.8), 1); break;
      case 'breath': // ignition: a dry crack and pressure
        this.on((o) => { this.air(o, 0, 'highpass', 1800, 900, 0.07, 1.4, 0.001); this.punch(o, 0, 0.7, 210); this.rip(o, 0.01, 700, 1100, 0.35, 0.8, 37); this.growl(o, 0, 120, 92, 0.6, 0.22); }, 1.2);
        this.dipTo(0.35, 0.5); break;
      case 'sun': this.on((o) => this.note(o, 0, 98, 0.2, 0.12), 1); break;
    }
  }

  private counter(e: Extract<DuelEvent, { type: 'counter' }>, hero: number) {
    const p = clamp(e.power), big = e.what === 'core' || e.what === 'throw';
    if (e.what === 'throw') this.on((o) => { this.air(o, 0, 'bandpass', 500, 3000, 0.22, 0.9, 0.05, 1.3); this.rip(o, 0.12, 1200, 300, 0.9, 1, 29, 0.7, 0.01); }, 1, hero);
    if (e.what === 'sun') this.on((o) => { this.chord(o, 0.02, [74, 81, 86, 90], 1.3, 0.11, 0.05, 0.004, 'sine'); this.air(o, 0, 'bandpass', 600, 4000, 0.9, 0.3, 0.3, 2); }, 1, 0, 0.45);
    // the blow itself, the plate that cracks, the pieces that fall
    this.on((o) => {
      this.punch(o, 0, 0.75 + 0.2 * p, 230, 0.45); this.air(o, 0, 'highpass', 1500, 700, 0.08, 1.2, 0.001); this.air(o, 0, 'bandpass', 900, 250, 0.35, 0.9, 0.002, 0.8);
      this.metal(o, 0, 330, 0.55, 0.11); this.metal(o, 0.012, 590, 0.3, 0.07); this.rubble(o, 0.03, 4, 0.1, 0.7);
      for (let i = 0; i < (big ? 9 : 6); i++) { const at = 0.2 + i * 0.085 + Math.random() * 0.05, g = 1 - i / 12; this.metal(o, at, 420 + ((i * 5) % 7) * 130, 0.12, 0.045 * g); this.knock(o, at, 300 + ((i * 3) % 5) * 90, 0.3 * g); }
      if (big) { this.punch(o, 0.16, 0.6, 140, 0.6); this.chord(o, 0.03, [50, 57, 62, 66], 1.2, 0.1, 0.01, 0.004, 'sawtooth'); }
    }, 1.25, 0, 0.3);
    this.on((o) => this.growl(o, 0.18, big ? 190 : 230, big ? 80 : 140, big ? 1 : 0.55, 0.24), 1);
    this.dipTo(0.2, big ? 1.4 : 0.8);
  }

  onEvent(e: DuelEvent, v: DuelView) {
    this.view = v; if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry') this.hush();
    if (!this.ready()) return;
    const hero = clamp(v.hero.x / 3.6, -0.6, 0.6), fx = (build: (o: Out) => void, gain = 1, verb = 0.18) => this.on(build, gain, hero, verb);
    switch (e.type) {
      case 'act': // he arrives: wings, weight, a growl
        this.on((o) => { this.wings(o, 0, e.index === 0 ? 4 : 5, 0.8); this.punch(o, 1.45, 0.8, 150, 0.6); this.rubble(o, 1.5, 7, 0.4, 0.5); this.growl(o, 1.75, 150, 95, 1.1, 0.3); }, 1.1, 0, 0.35);
        this.dipTo(0.55, 2.6); break;
      case 'warn': this.drop('scrape', 0.03); this.drop('intake', 0.03); this.drop('sun', 0.03); this.tell = e.id; this.bounced = 0; this.sealed = false; this.warn(e.kind, e.seconds, e.from); break;
      case 'come': this.come(e.kind, e.id, v); break;
      case 'touch':
        if (e.kind === 'claw') this.drop('scrape', 0.04);
        if (e.kind === 'breath') { this.drop('intake', 0.01); this.sealed = true; }
        this.touch(e.kind); break;
      case 'over': if (e.kind === 'breath') this.drop('rush', 0.12); this.drop('scrape', 0.04); this.drop('sun', 0.08); this.setBed(1); break;
      case 'dash': this.on((o) => { this.air(o, 0, 'bandpass', 600, 1700, 0.15, 0.4, 0.05, 1.3); this.air(o, 0.14, 'lowpass', 800, 250, 0.07, 0.4, 0.003); }, 2.2, e.dir * 0.45, 0.08); break;
      case 'jump': fx((o) => { this.glide(o, 0, 230, 500, 0.17, 0.18, 'triangle'); this.air(o, 0, 'bandpass', 700, 1900, 0.18, 0.3, 0.05, 1.3); }, 2.3); break;
      case 'land': fx((o) => this.punch(o, 0, 0.35, 130, 0.13), 1.6); break;
      case 'duck': fx((o) => { this.air(o, 0, 'lowpass', 1500, 300, 0.17, 0.45, 0.02); this.glide(o, 0, 300, 150, 0.14, 0.14, 'triangle'); }, 2.3); break;
      case 'shield':
        if (e.on) fx((o) => { this.knock(o, 0, 1150, 0.35); this.chord(o, 0.01, [69, 76, 81], 0.3, 0.09, 0.02, 0.01); }, 1.9);
        else fx((o) => this.glide(o, 0, 620, 390, 0.15, 0.12, 'triangle', 0.01), 2.2);
        break;
      case 'slash': this.on((o) => { this.air(o, 0, 'bandpass', 800, 3200, 0.16, 0.55, 0.06, 1.8); this.note(o, 0.02, 93, 0.12, 0.035); }, 2.2, hero + 0.2 * Math.cos(e.degrees * Math.PI / 180), 0.08); break;
      case 'parry': // a hard bright clash that rings, and a low punch
        this.on((o) => {
          this.air(o, 0, 'highpass', 3000, 2000, 0.05, 1.3, 0.001); this.metal(o, 0, 880, 0.55, 0.14); this.note(o, 0, 93, 0.9, 0.13, 'sine', 0.001); this.note(o, 0.004, 93.15, 0.9, 0.09, 'sine', 0.001);
          this.punch(o, 0, 0.7, 200);
          if (e.perfect) this.chord(o, 0.08, [86, 90, 93, 98], 0.4, 0.07, 0.045, 0.003, 'sine');
        }, 1.2, e.from * 0.35, 0.35);
        this.drop('scrape', 0.02); this.dipTo(0.3, 0.45); break;
      case 'evade':
        if (e.answer === 'shield' || e.answer === 'strike') { if (e.answer === 'strike') { this.drop('sun', 0.02); this.on((o) => { this.punch(o, 0, 0.6); this.metal(o, 0, 700, 0.4, 0.1); this.glide(o, 0.04, 700, 2100, 0.55, 0.14, 'sine', 0.05); }, 1.2, hero, 0.4); this.dipTo(0.35, 0.6); } break; }
        fx((o) => { this.air(o, 0, 'bandpass', 2400, 900, 0.2, 0.25, 0.06, 2); this.note(o, 0.04, 81, 0.16, 0.11, 'triangle'); this.note(o, 0.12, 86, 0.22, 0.11, 'triangle'); if (e.perfect) this.note(o, 0.2, 93, 0.3, 0.09); }, 1.9, 0.3); break;
      case 'block': // a ceramic knock, then the stream splits to both sides
        fx((o) => { this.knock(o, 0, 980, 0.9); this.note(o, 0, 86.3, 0.16, 0.2, 'sine', 0.001); this.punch(o, 0, 0.45, 170, 0.18); }, 1.2, 0.25);
        for (const side of [-1, 1]) this.on((o) => this.air(o, 0.02, 'bandpass', 3200, 2000, 0.95, 0.75, 0.03, 0.6, 0.5), 1.1, side * 0.75, 0.2);
        this.dipTo(0.45, 0.9); break;
      case 'lit': // fire leaps up the blade
        fx((o) => { this.rip(o, 0, 350, 2800, 0.5, 1.1, 24, 1.1, 0.12); this.glide(o, 0, 220, 880, 0.45, 0.2, 'sawtooth', 0.08); this.chord(o, 0.3, [74, 81, 86], 0.7, 0.1, 0.03, 0.01); }, 1.2, 0.35); break;
      case 'open': // come on, strike: a clear chime that climbs
        this.on((o) => { [74, 78, 81, 86].forEach((m, i) => { this.note(o, 0.1 + i * 0.085, m, i === 3 ? 0.9 : 0.35, 0.19, 'sine', 0.002); this.note(o, 0.1 + i * 0.085, m + 19.02, 0.12, 0.05, 'sine', 0.001); }); this.note(o, 0.36, 86.12, 0.8, 0.09); }, 1.6, e.side * 0.45, 0.4);
        this.flourish = 6; this.setBed(1); break;
      case 'counter': this.counter(e, hero); break;
      case 'close': this.on((o) => { this.glide(o, 0, 440, 165, 0.3, 0.2, 'triangle', 0.02); this.knock(o, 0.28, 220, 0.5); }, 1); break;
      case 'hurt':
        this.drop('scrape', 0.04); this.drop('intake', 0.04); this.drop('rush', 0.1); this.drop('sun', 0.05); this.tell = -1; this.setBed(1);
        fx((o) => { this.punch(o, 0, 0.9, 210, 0.35); this.air(o, 0, 'bandpass', 700, 250, 0.22, 0.9, 0.002, 1.2); this.glide(o, 0.04, 350, 140, 0.42, 0.22, 'sawtooth', 0.01); }, 1.2);
        this.dipTo(0.3, 0.7); break;
      case 'fall': // weight, the rail tears, wings carry him off
        this.on((o) => { this.punch(o, 0, 0.9, 150, 0.8); this.growl(o, 0.05, 260, 85, 1.2, 0.3); this.rubble(o, 0.1, 12, 0.9, 0.7); this.metal(o, 0.35, 190, 0.7, 0.1); this.metal(o, 0.55, 260, 0.5, 0.07); this.wings(o, 1.25, 4, 0.75, 0.3); }, 1.15, 0, 0.35);
        this.dipTo(0.3, 2.2); break;
      case 'advance': // running feet, and a collector wakes
        for (let i = 0; i < 6; i++) this.on((o) => { this.air(o, i * 0.22, 'lowpass', 1500, 300, 0.08, 0.45, 0.002); this.glide(o, i * 0.22, 170, 80, 0.08, 0.2); }, 1, i % 2 ? 0.15 : -0.15, 0.08);
        this.on((o) => { this.glide(o, 0.7, 147, 294, 0.9, 0.2, 'triangle', 0.3); this.chord(o, 1.1, [62, 69, 74], 0.9, 0.07, 0.06, 0.05); }, 1, 0, 0.4); break;
      case 'great': this.drop('rush', 0.2); this.on((o) => this.chord(o, 0, [50, 57, 62, 66, 69, 74], 2.6, 0.1, 0.14, 0.5), 1, 0, 0.5); this.dipTo(0.5, 2); break;
      case 'raise': fx((o) => { this.air(o, 0, 'bandpass', 500, 2600, 0.6, 0.25, 0.3, 1.5); this.note(o, 0.05, 74, 0.6, 0.12, 'triangle', 0.08); this.note(o, 0.15, 81, 0.6, 0.09, 'triangle', 0.1); }, 1, 0.4); break;
      case 'launch':
        this.drop('raise', 0.3);
        this.on((o) => { this.punch(o, 0, 0.85, 170, 0.6); this.air(o, 0, 'bandpass', 300, 4200, 1.6, 0.5, 0.6, 1.2); this.glide(o, 0, 196, 1175, 1.4, 0.16, 'triangle', 0.15); this.chord(o, 0.1, [50, 62, 66, 69, 74, 78], 2.4, 0.09, 0.07, 0.04); this.chord(o, 0.8, [81, 86, 90, 93], 1.4, 0.05, 0.1, 0.005, 'sine'); }, 1.15, 0, 0.55);
        this.dipTo(0.3, 2); break;
      case 'won': this.on((o) => { [62, 66, 69, 74].forEach((m, i) => this.note(o, i * 0.15, m, 0.4, 0.17, 'triangle', 0.01)); this.chord(o, 0.62, [62, 66, 69, 74, 81], 2.2, 0.09); }, 1, 0, 0.45); this.dipTo(0.45, 2); break;
      case 'lost': this.on((o) => [69, 65, 62, 57].forEach((m, i) => this.note(o, i * 0.24, m, 0.55, 0.17, 'triangle', 0.02)), 1, 0, 0.4); break;
      case 'retry': case 'resume': this.on((o) => { this.note(o, 0, 69, 0.14, 0.14, 'triangle'); this.note(o, 0.1, 74, 0.25, 0.14, 'triangle'); }); break;
      case 'pause': this.on((o) => { this.note(o, 0, 74, 0.14, 0.14, 'triangle'); this.note(o, 0.1, 69, 0.25, 0.14, 'triangle'); }); break;
      case 'say': break; // words are read, never voiced
    }
  }

  // ── held voices
  private feed(k: Hum, make: () => ReturnType<DuelAudio['hold']>, s: Shape, t: number) { (this.held[k] ??= make()).set(s, t, 0.03); }
  /** The tell under way: what rises with it and ends with it. */
  private follow(v: DuelView, t: number) {
    const a = v.state === 'play' ? v.dragon.attack : null, coming = a && (a.stage === 'warn' || a.stage === 'come') ? a : null;
    if (coming && coming.id !== this.tell) { this.tell = coming.id; this.bounced = BOUNCES.filter((b) => coming.left < b).length; this.sealed = false; }
    const left = coming ? coming.left - this.late() * v.pace : 0, k = coming ? clamp(1 - left / Math.max(0.1, coming.total)) : 0, side = coming ? coming.from * 0.6 : 0;
    if (coming?.kind === 'claw' && left > 0) this.feed('scrape', () => this.hold(['sawtooth', 'square'], [1, 1.483], null, 0.15, 9), { m: 74 + 19 * k * k, tone: 0.012 + 0.05 * k * k, cut: 2000 + 2500 * k, air: 1500 + 1900 * k, wind: (0.35 + 0.75 * k) * (0.6 + 0.4 * Math.abs(Math.sin(70 * k * k + 30 * k))), pan: side }, t);
    else this.drop('scrape', 0.04);
    if (coming?.kind === 'breath' && left > HUSH && !this.sealed) this.feed('intake', () => this.hold(['sine', 'triangle'], [1, 1.5], null, 0.1, 3.5), { m: 55 + 17 * k, tone: 0.02 + 0.07 * k, cut: 900 + 2500 * k, air: 500 + 2300 * k * k, wind: 0.2 + 1.1 * k * k, pan: 0 }, t);
    else {
      this.drop('intake', 0.02);
      if (coming?.kind === 'breath' && !this.sealed) { this.sealed = true; this.dipTo(0.08, Math.max(0.1, left)); } // the silence before the fire
    }
    if (a?.kind === 'breath' && a.stage === 'now') {
      const flick = 0.85 + 0.15 * Math.sin(v.time * 47) * Math.sin(v.time * 29);
      this.feed('rush', () => this.hold(['sawtooth', 'sawtooth'], [1, 1.012], null, 0.15, 0.7), { m: 46, tone: 0.075 * flick, cut: 1100, air: v.hero.shield ? 1500 : 950, wind: 0.85 * flick, pan: 0 }, t);
    } else this.drop('rush', 0.15);
    if (coming?.kind === 'sun' && left > 0) this.feed('sun', () => this.hold(['sine', 'sine'], [1, 1.498], null, 0.2, 2), { m: 74 + 12 * k, tone: 0.02 + 0.08 * k + 0.015 * Math.sin(v.time * 24), cut: 5000, air: 2000 + 2000 * k, wind: 0.02 + 0.15 * k, pan: clamp(coming.x / 4, -0.6, 0.6) }, t);
    else this.drop('sun', 0.05);
    // the coal bounces, closer and heavier
    if (coming?.kind === 'coal' && coming.stage === 'come') {
      while (this.bounced < BOUNCES.length && left <= BOUNCES[this.bounced]) {
        const i = this.bounced++, g = 0.4 + 0.2 * i;
        this.on((o) => { this.punch(o, 0, g, 120 + 25 * i, 0.19); this.knock(o, 0, 250, g * 0.8); this.rubble(o, 0.01, 3, 0.09, g); }, 1.1, coming.lane * 0.6 * (i / 3), 0.15);
      }
    }
  }

  /** Call once per picture. */
  update(v: DuelView, _dt?: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return;
    const t = this.ctx!.currentTime, play = v.state === 'play', hero = clamp(v.hero.x / 3.6, -0.7, 0.7);
    this.muffle(v.state === 'paused' || v.state === 'lost' ? 700 : DESK.open, t, 0.08);
    this.pump();
    this.follow(v, t);
    if (play && v.hero.shield) this.feed('shield', () => this.hold(['triangle', 'triangle'], [1, 1.503], null, 0.25), { m: 57, tone: 0.035, cut: 1500, air: 2400, wind: 0.02, pan: hero }, t); else this.drop('shield', 0.1);
    if (play && v.hero.lit) this.feed('blade', () => this.hold(['sawtooth', 'triangle'], [1, 2.01], null, 0.15, 0.8), { m: 50, tone: 0.025, cut: 900, air: 1700, wind: 0.16 * (0.75 + 0.25 * Math.sin(v.time * 37) * Math.sin(v.time * 23)), pan: hero }, t); else this.drop('blade', 0.12);
    // the great sun swells with the sword
    const g = play && v.great && v.dragon.act !== 'friend' ? v.great.lift : 0;
    if (g > 0.01 && v.hero.act !== 'won') this.feed('raise', () => this.hold(['sawtooth', 'triangle', 'triangle', 'sine'], [1, 1.5, 2.003, 2.52], null, 0.5, 1.2), { m: 50 + 12 * g, tone: 0.02 + 0.08 * g, cut: 500 + 2800 * g, air: 600 + 3000 * g, wind: 0.02 + 0.14 * g, pan: 0 }, t);
    else this.drop('raise', 0.3);
  }

  // ── music
  pump(ahead = 0.2) {
    if (!this.wanted || !this.ready()) return;
    const now = this.ctx!.currentTime;
    if (!this.epoch) { this.epoch = this.startMusic(); this.next = now + 0.06; this.step = 0; this.origin = -1; }
    let dur = 15 / BPM[this.mood];
    if (this.next < now - dur) { const skip = Math.ceil((now - this.next) / dur); this.next += skip * dur; this.step += skip; }
    while (this.next < now + ahead) {
      const want = moodOf(this.view);
      if (this.origin < 0 || (want !== this.mood && this.step % 4 === 0)) { this.mood = want; this.origin = this.step; dur = 15 / BPM[want]; this.flourish = 0; }
      for (const x of score(this.mood, this.step - this.origin)) this.play(x, this.next, dur, this.epoch);
      if (this.flourish > 0) { // a plate stands open: the drums run up to it
        const i = 6 - this.flourish--;
        this.play({ v: 'taiko', m: 43 + i * 2, len: 1, g: 0.45 + i * 0.08 }, this.next, dur, this.epoch);
        this.play({ v: 'bell', m: [74, 76, 78, 81, 83, 86][i], len: 1.5, g: 0.55 }, this.next, dur, this.epoch);
      }
      this.next += dur; this.step++;
    }
  }
  private play(x: Note, at: number, step: number, e: Epoch) {
    const f = hz(x.m), d = x.len * step, g = x.g, dr = e.drums;
    switch (x.v) {
      case 'kick': this.t(dr, at, { freq: 160, to: 48, glide: 0.09, dur: 0.24, gain: 0.7 * g }); this.n(dr, at, { dur: 0.03, gain: 0.25 * g, filter: { type: 'bandpass', freq: 1400, q: 0.7 } }); break;
      case 'taiko': this.t(dr, at, { type: 'triangle', freq: f * 2.4, to: f * 1.3, glide: 0.09, dur: 0.34, gain: 0.55 * g }); this.n(dr, at, { dur: 0.1, gain: 0.3 * g, filter: { type: 'lowpass', freq: 1100 } }); break;
      case 'snare': this.n(dr, at, { dur: 0.16, gain: 0.34 * g, filter: { type: 'bandpass', freq: 1900, q: 0.7 } }); this.t(dr, at, { type: 'triangle', freq: 230, to: 160, dur: 0.09, gain: 0.25 * g }); break;
      case 'hat': this.n(dr, at, { dur: 0.045, gain: 0.12 * g, filter: { type: 'highpass', freq: 7000 } }); break;
      case 'crash': this.n(dr, at, { dur: 1.3, gain: 0.16 * g, attack: 0.002, filter: { type: 'highpass', freq: 3800 } }); break;
      case 'bass':
        this.t(e.low, at, { type: 'triangle', freq: f * 2, dur: d, gain: 0.26 * g, attack: 0.008, hold: d * 0.5 });
        this.t(e.low, at, { type: 'sawtooth', freq: f * 4, dur: d * 0.8, gain: 0.05 * g, filter: { type: 'lowpass', freq: 900, to: 350 } }); break;
      case 'pad': for (const detune of [-8, 8]) this.t(e.keys, at, { type: 'sawtooth', freq: f, detune, dur: d, gain: 0.028 * g, attack: 0.25, hold: d * 0.6, filter: { type: 'lowpass', freq: 1500 } }); break;
      case 'arp': this.t(e.keys, at, { type: 'square', freq: f, dur: Math.max(0.09, d * 0.9), gain: 0.07 * g, filter: { type: 'lowpass', freq: 2600, to: 700 } }); break;
      case 'brass': for (const detune of [-6, 6]) this.t(e.lead, at, { type: 'sawtooth', freq: f, detune, dur: d * 0.98, gain: 0.11 * g, attack: 0.03, hold: d * 0.6, filter: { type: 'lowpass', freq: 500, to: 2200, time: 0.09, q: 1.3 } }); break;
      case 'lead': this.t(e.lead, at, { type: 'square', freq: f, dur: d, gain: 0.095 * g, attack: 0.008, hold: d * 0.5, filter: { type: 'lowpass', freq: 3200 } }); this.t(e.lead, at, { type: 'triangle', freq: f, dur: d, gain: 0.14 * g, hold: d * 0.5 }); break;
      case 'strings': for (const detune of [-10, 10]) this.t(e.lead, at, { type: 'sawtooth', freq: f, detune, dur: d + 0.12, gain: 0.06 * g, attack: 0.1, hold: d * 0.7, filter: { type: 'lowpass', freq: 2600 }, vib: d > 0.5 ? { rate: 5.5, depth: 14 } : undefined }); break;
      case 'bell': this.t(e.keys, at, { freq: f, dur: Math.min(d, 0.9) + 0.1, gain: 0.16 * g, attack: 0.004 }); this.t(e.keys, at, { freq: f * 2.76, dur: 0.12, gain: 0.03 * g }); break;
    }
  }
}
