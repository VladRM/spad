/**
 * Sound of the climb (docs/CASCADA.md), all synthesised: the roar of the fall that never stops, a crystal note for every line, one step higher for every line drawn without a stop, bronze for the wheels and the plates.
 * The song: plucked strings and a light foot while he climbs; the rhythm of the lines (LINE.beat) lives in it; the light he has gathered brings instruments in; with the crab at his heels low brass joins;
 *   in the last part he runs on nothing to a round tuba and wood blocks, that is a joke and sounds like one.
 */
import { bar } from '../../solar/view/audio.ts';
import { hz } from '../../comun/audio/level.ts';
import { Synth, clamp, type Desk, type Epoch, type Noise, type Out, type Tone } from '../../comun/audio/synth.ts';
import { WIDE, type CascadeEvent, type CascadeView } from '../types.ts';

const DESK: Desk = {
  limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 52, spare: 0.01, hall: { seconds: 2.1, bright: 0.5, decay: 3.6, level: 0.5 },
  music: 0.56, drums: 0.8, open: 9000, crowd: { music: 52, all: 96, lead: 66 }, duck: { down: 0.01, up: 0.12, bed: 0.07 }, held: { verb: 0.12, follow: 0.016 }, wet: { keys: 0.14, lead: 0.12 }, leave: 0.4, doors: 'none', bends: false,
};
type Hum = 'fall' | 'jet' | 'claw' | 'wheel' | 'ice';
type Section = 'calm' | 'gorge' | 'chase' | 'city' | 'crab' | 'slide' | 'close' | 'lost';
const TEMPO: Record<Section, number> = { calm: 100, gorge: 120, chase: 132, city: 126, crab: 120, slide: 132, close: 120, lost: 100 };
type Chord = readonly [number, number, number, number]; // root, then three voices
const G: Chord = [43, 59, 62, 67], D: Chord = [38, 57, 62, 66], Em: Chord = [40, 59, 64, 67], C: Chord = [36, 60, 64, 67], Am: Chord = [33, 57, 60, 64], B7: Chord = [35, 57, 63, 66], F: Chord = [41, 57, 60, 65];
const CHORDS: Record<Section, readonly Chord[]> = { calm: [G, Em, C, D], gorge: [Em, C, G, D, Em, C, Am, B7], chase: [Em, Em, C, D, Em, Em, Am, B7], city: [G, D, Em, C, G, D, C, D], crab: [Em, B7, Em, B7], slide: [Em, B7, C, B7], close: [G, C, G, D], lost: [Em, C, G, D] };
const bars = (...b: string[]) => b.map(bar);
/** He climbs: always up a step, a short look down. */
const UP = bars('E4.2 G4.2 B4.4 A4.2 B4.6', 'C5.4 B4.2 G4.2 E4.8', 'D4.2 G4.2 B4.4 D5.4 B4.4', 'A4.6 F#4.2 D4.8', 'E4.2 G4.2 B4.4 E5.4 D5.4', 'C5.4 G4.4 E5.4 C5.4', 'A4.2 C5.2 E5.4 D5.4 C5.4', 'B4.6 A4.2 F#4.4 D#4.4');
/** The white city: the same steps in the sun. */
const SUN = bars('B4.4 D5.4 G5.6 F#5.2', 'E5.4 F#5.4 A5.8', 'G5.4 E5.4 B4.6 D5.2', 'E5.4 G5.4 C5.8', 'B4.2 D5.2 G5.4 B5.6 A5.2', 'A5.4 F#5.4 D5.8', 'E5.4 G5.4 C6.4 B5.4', 'A5.8 F#5.4 D5.4');
/** The claws at his heels. */
const HEEL = bars('E3.2 -.1 E3.1 G3.2 E3.2 A#3.4 A3.4', 'E3.2 -.1 E3.1 G3.2 A3.2 B3.4 G3.4', 'C3.2 -.1 C3.1 E3.2 G3.2 A3.4 E3.4', 'D3.2 -.1 D3.1 F#3.2 A3.2 C4.4 B3.4', 'E3.2 -.1 E3.1 G3.2 E3.2 A#3.4 A3.4', 'E3.2 -.1 E3.1 G3.2 B3.2 D4.4 B3.4', 'A2.2 -.1 A2.1 C3.2 E3.2 G3.4 E3.4', 'B2.2 -.1 B2.1 D#3.2 F#3.2 A3.4 F#3.4');
/** A big crab on small feet. */
const FEET = bars('E3.2 -.2 B2.2 -.2 E3.2 G3.2 F#3.2 E3.2', 'D#3.2 -.2 B2.2 -.2 D#3.2 F#3.2 E3.2 D#3.2', 'C3.2 -.2 G2.2 -.2 C3.2 E3.2 D3.2 C3.2', 'B2.2 -.2 D#3.2 -.2 F#3.2 A3.2 B3.4');
const TIP = bars('-.4 B5.1 -.1 B5.1 -.5 G5.1 -.3', '-.4 A5.1 -.1 A5.1 -.5 F#5.1 -.3', '-.4 G5.1 -.1 G5.1 -.5 E5.1 -.3', '-.4 F#5.1 -.1 A5.1 -.1 B5.1 -.1 D#6.1 -.5');
/** Notes a line rings with: pentatonic, so that they fit every chord. */
const RING = [0, 3, 5, 7, 10], ring = (n: number) => 64 + 12 * Math.floor(n / 5) + RING[((n % 5) + 5) % 5];

function sectionOf(v: CascadeView | null): Section {
  if (!v || !v.now) return 'calm'; if (v.state === 'lost') return 'lost'; if (v.state === 'won' || v.what === 'end') return 'close'; if (v.part === 2) return v.crab.act === 'enter' || v.crab.act === 'climb' || v.crab.act === 'splash' ? 'crab' : 'slide'; if (v.what === 'over') return 'city';
  return v.crab.act === 'chase' && v.hero.y - v.crab.y < 5.5 ? 'chase' : v.hero.y > v.lip * 0.45 ? 'city' : 'gorge';
}
export class CascadeAudio extends Synth<CascadeView, 'cascade', Hum> {
  private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private dur = 0.12; private layer = 0; private last: Record<string, number> = {}; private slow = false;
  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  protected hush() { if (!this.ctx) return; this.setBed(1); for (const k of ['fall', 'jet', 'claw', 'wheel', 'ice'] as const) this.drop(k, 0.1); }

  update(v: CascadeView, _dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return; const t = this.ctx!.currentTime, play = v.state === 'play', muffled = v.state === 'paused' || v.state === 'lost'; if (muffled !== this.slow) { this.slow = muffled; this.muffle(muffled ? 700 : DESK.open, t, 0.06); } this.pump();
    const h = v.hero, S = { m: 40, tone: 0, cut: 600, air: 700, wind: 0, pan: 0 };
    // the fall: a wide low roar, brighter where he hangs in it, lower in the menu
    S.air = 520 + 160 * Math.sin(t * 0.5) + (h.act === 'slip' ? 700 : 0) + (v.part === 2 ? -120 : 0); S.wind = play ? 0.13 + (h.act === 'slip' ? 0.09 : 0) : 0.06; (this.held.fall ??= this.hold(['sine'], [1], null, 0, 0.45, this.duck)).set(S, t, 0.15);
    if (play && h.act === 'jet') { S.air = 900 + 1500 * h.k; S.wind = 0.22 * (1 - 0.6 * h.k); S.m = 57 + 12 * h.k; S.tone = 0.03; S.cut = 1600; S.pan = this.pan(h.x); (this.held.jet ??= this.hold(['triangle', 'sine'], [1, 1.5], null, 0.2, 1)).set(S, t, 0.03); } else this.drop('jet', 0.2);
    // under his soles the ice sings, faster and higher with the flow
    if (play && h.act === 'run') { S.m = 76 + 7 * h.flow; S.tone = 0.012 + 0.02 * h.flow; S.cut = 3200; S.air = 4200 + 1800 * h.flow; S.wind = 0.035 + 0.03 * h.flow; S.pan = this.pan(h.x); (this.held.ice ??= this.hold(['sine', 'sine'], [1, 1.007], null, 0.3, 2)).set(S, t, 0.04); } else this.drop('ice', 0.12);
    // the claw grinds behind the water; the sound climbs until it strikes
    const c = v.claw; if (play && c?.state === 'warn') { const k = c.k; S.m = 38 + 14 * k; S.tone = 0.09 + 0.06 * k; S.cut = 500 + 1400 * k; S.air = 700 + 1100 * k; S.wind = 0.1 + 0.18 * k * (0.5 + 0.5 * Math.sin(t * (24 + 20 * k))); S.pan = c.side * 0.75; (this.held.claw ??= this.hold(['sawtooth', 'square'], [1, 1.414], null, 0.2, 3)).set(S, t, 0.02); this.setBed(0.65); } else { this.drop('claw', 0.05); this.setBed(1); }
    if (play && v.crab.act === 'wheel') { const k = v.crab.k; S.m = 36 + 5 * k; S.tone = 0.1; S.cut = 900; S.air = 420 + 300 * Math.max(0, Math.sin(t * 13)); S.wind = 0.2 * Math.max(0, Math.sin(t * 13)); S.pan = 0; (this.held.wheel ??= this.hold(['sawtooth', 'triangle'], [1, 1.5], null, 0.3, 5)).set(S, t, 0.03); } else this.drop('wheel', 0.15);
  }
  private pan(x: number) { return clamp(x / WIDE * 0.6, -0.8, 0.8); }

  onEvent(e: CascadeEvent, v: CascadeView) {
    if (!this.ready()) return; const now = this.ctx!.currentTime, once = (gap = 0.05) => { const k = e.type; if (now - (this.last[k] ?? -9) < gap) return false; this.last[k] = now; return true; };
    const go = (level: number, pan: number, verb: number, f: (T: (o: Tone, at?: number) => void, N: (o: Noise, at?: number) => void) => void) => { if (this.live >= DESK.crowd.all) return; const out: Out = this.channel(level, clamp(pan, -0.8, 0.8), verb); f((o, at = 0) => this.t(out, now + at, o), (o, at = 0) => this.n(out, now + at, o)); if (!out.live.size) out.onEmpty!(); };
    type TT = (o: Tone, at?: number) => void; type NN = (o: Noise, at?: number) => void;
    const bell = (T: TT, m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m), dur, gain, attack: 0.002 }, at); T({ freq: hz(m) * 2.76, dur: dur * 0.4, gain: gain * 0.28, attack: 0.001 }, at); if (m < 100) T({ freq: hz(m) * 5.4, dur: dur * 0.18, gain: gain * 0.12, attack: 0.001 }, at); };
    const thump = (T: TT, a: number, b: number, dur: number, gain: number, at = 0) => T({ freq: a, to: b, glide: dur * 0.5, dur, gain, attack: 0.002, hold: dur * 0.1 }, at);
    const splash = (N: NN, k: number, at = 0) => { N({ dur: 0.35 + 0.5 * k, gain: 0.45 * k, attack: 0.006, filter: { type: 'bandpass', freq: 1700, to: 420, q: 0.6 } }, at); N({ dur: 0.2 + 0.3 * k, gain: 0.25 * k, attack: 0.01, filter: { type: 'highpass', freq: 3800 } }, at + 0.03); };
    const gong = (T: TT, f: number, dur: number, gain: number, at = 0) => { for (const [r, g, d] of [[1, 1, 1], [2.02, 0.5, 0.7], [2.74, 0.36, 0.5], [4.1, 0.2, 0.3], [5.9, 0.1, 0.18]]) T({ type: r > 2 ? 'sine' : 'triangle', freq: f * r, dur: dur * d, gain: gain * g, attack: 0.002 }, at); };
    const crab = v.crab;
    switch (e.type) {
      // the heart of it: water that freezes under the blade, and a clear note
      case 'line': { const mine = e.whose === 'hero', n = mine ? Math.min(14, e.row) : 4 + e.row * 2; go(1.15, this.pan(e.x), 0.4, (T, N) => { N({ dur: 0.13, gain: 0.4, attack: 0.004, filter: { type: 'bandpass', freq: 1400, to: 6500, q: 1.1 } }); if (e.kind === 'jet') { N({ dur: 0.5, gain: 0.5, attack: 0.03, filter: { type: 'bandpass', freq: 500, to: 2800, q: 0.8 } }); thump(T, 90, 260, 0.3, 0.4); bell(T, ring(n) + 12, 0.5, 0.2, 0.03); return; } bell(T, ring(n), 0.7, 0.34, 0.02); bell(T, ring(n) + (e.ahead ? 7 : 12), 0.45, 0.13, 0.06); for (let i = 0; i < 5; i++) N({ dur: 0.018, gain: 0.32 * (1 - i * 0.14), attack: 0.001, filter: { type: 'bandpass', freq: 3200 + 900 * ((i * 7) % 4), q: 4 } }, 0.03 + i * 0.022); }); break; }
      case 'step': if (once(0.09)) go(0.5, this.pan(v.hero.x), 0.2, (T, N) => { T({ type: 'triangle', freq: hz(88), to: hz(86), dur: 0.05, gain: 0.18, attack: 0.001 }); N({ dur: 0.035, gain: 0.3, attack: 0.001, filter: { type: 'bandpass', freq: 2600, q: 1.5 } }); }); break;
      case 'leap': if (once(0.12)) go(0.8, this.pan(e.x), 0.2, (T, N) => { N({ dur: 0.28, gain: 0.35, attack: 0.05, filter: { type: 'bandpass', freq: 700, to: 2200, q: 0.9 } }); T({ freq: 300, to: 620, dur: 0.14, gain: 0.12, attack: 0.01 }); }); break;
      case 'thud': go(0.9, e.side * 0.6, 0.2, (T, N) => { thump(T, 140, 60, 0.18, 0.5); splash(N, 0.4); }); break;
      case 'slip': if (once(0.4)) go(0.8, this.pan(v.hero.x), 0.2, (T, N) => { N({ dur: 0.45, gain: 0.35, attack: 0.05, filter: { type: 'bandpass', freq: 2200, to: 700, q: 0.8 } }); T({ freq: 520, to: 260, dur: 0.3, gain: 0.14, attack: 0.02 }); }); break;
      case 'break': go(0.8, this.pan(e.x), 0.35, (T, N) => { for (let i = 0; i < 7; i++) { bell(T, 88 - i * 2 + (i % 3) * 5, 0.16, 0.12, i * 0.028); N({ dur: 0.03, gain: 0.3, attack: 0.001, filter: { type: 'bandpass', freq: 5200 - 500 * i, q: 2 } }, i * 0.028); } }); break;
      case 'spark': go(0.55, this.pan(v.hero.x), 0.4, (T) => { bell(T, ring(7 + Math.min(9, e.row % 10)), 0.32, 0.26); }); break;
      case 'wheel': this.dipTo(0.6, 0.35); go(1.1, this.pan(e.x), 0.5, (T, N) => { gong(T, e.great ? 98 : 196, e.great ? 3 : 1.5, 0.4); splash(N, e.great ? 1 : 0.5); for (let i = 0; i < (e.great ? 10 : 5); i++) bell(T, 67 + [0, 4, 7, 12, 16, 19, 24, 28, 31, 36][i], 0.6, 0.15, 0.1 + i * 0.075); for (let i = 0; i < 6; i++) T({ type: 'square', freq: 170 + 20 * i, dur: 0.05, gain: 0.07, attack: 0.002, filter: { type: 'lowpass', freq: 900 } }, 0.05 + i * 0.1); }); break;
      case 'warn': if (e.what === 'drop') { this.dipTo(0.7, 0.3); go(1, e.side * 0.5, 0.25, (T) => { for (let i = 0; i < 2; i++) { T({ type: 'triangle', freq: hz(81), to: hz(74), glide: 0.14, dur: 0.16, gain: 0.34, attack: 0.004 }, i * 0.2); T({ type: 'square', freq: hz(69), to: hz(62), glide: 0.14, dur: 0.14, gain: 0.08, attack: 0.004, filter: { type: 'lowpass', freq: 1800 } }, i * 0.2); } }); } else { this.dipTo(0.55, 0.4); go(1, e.side * 0.75, 0.25, (T, N) => { splash(N, 0.7); T({ type: 'sawtooth', freq: 70, to: 110, dur: 0.4, gain: 0.3, attack: 0.04, trem: { rate: 24, depth: 0.6 }, filter: { type: 'lowpass', freq: 900 } }); }); } break;
      case 'bump': go(1, this.pan(v.hero.x), 0.2, (T, N) => { thump(T, 190, 70, 0.25, 0.7); T({ type: 'triangle', freq: 420, to: 330, dur: 0.12, gain: 0.35, attack: 0.001 }); splash(N, 0.6, 0.03); }); break;
      case 'block': go(1, this.pan(e.x), 0.35, (T, N) => { T({ type: 'triangle', freq: 360, to: 300, dur: 0.12, gain: 0.45, attack: 0.001 }); bell(T, 83, 0.5, 0.25, 0.02); N({ dur: 0.08, gain: 0.4, attack: 0.001, filter: { type: 'bandpass', freq: 2100, q: 1 } }); }); break;
      case 'near': if (once(0.3)) go(0.9, this.pan(v.hero.x), 0.15, (_T, N) => N({ dur: 0.3, gain: 0.45, attack: 0.08, filter: { type: 'bandpass', freq: 500, to: 1500, q: 1.2 } })); break;
      case 'snap': this.dipTo(0.5, 0.25); go(1.2, e.side * 0.35, 0.3, (T, N) => { N({ dur: 0.05, gain: 0.8, attack: 0.001, filter: { type: 'bandpass', freq: 3000, q: 0.7 } }); T({ type: 'square', freq: 210, to: 150, dur: 0.1, gain: 0.3, attack: 0.001, filter: { type: 'lowpass', freq: 2600 } }); gong(T, 330, 0.5, 0.2, 0.01); splash(N, 0.7, 0.02); }); break;
      case 'crab': if (e.what === 'comes') { this.dipTo(0.45, 0.7); go(1.1, this.pan(crab.x), 0.35, (T, N) => { splash(N, 1); for (let i = 0; i < 3; i++) thump(T, 120 - i * 10, 48, 0.3, 0.6, i * 0.17); for (let i = 0; i < 2; i++) this.clack(T, N, 0.5 + i * 0.13); }); } else if (e.what === 'toss') go(1.1, this.pan(v.hero.x), 0.3, (T, N) => { splash(N, 0.9); T({ freq: 170, to: 900, glide: 0.45, dur: 0.5, gain: 0.35, attack: 0.02 }); }); else { this.dipTo(0.5, 0.35); go(1.1, this.pan(crab.x), 0.35, (T, N) => { gong(T, 262, 0.9, 0.35); thump(T, 170, 55, 0.3, 0.6); splash(N, 0.7, 0.05); }); } break;
      case 'hurt': this.dipTo(0.45, 0.4); go(1.1, this.pan(v.hero.x), 0.25, (T, N) => { thump(T, 220, 60, 0.35, 0.8); T({ type: 'triangle', freq: hz(62), to: hz(50), dur: 0.4, gain: 0.35, attack: 0.004 }); splash(N, 0.6, 0.04); }); break;
      case 'enter': go(1, 0, 0.35, (T, N) => { splash(N, 0.9); for (let i = 0; i < 4; i++) this.clack(T, N, 0.12 + i * 0.12); }); break;
      // his way down: a whistle, small feet, then the plate
      case 'slide': go(0.9, this.pan(crab.x), 0.3, (T) => { T({ freq: 950 + 160 * e.linked, to: 520 + 160 * e.linked, glide: 0.55, dur: 0.6, gain: 0.24, attack: 0.03, vib: { rate: 9, depth: 30 } }); }); break;
      case 'clang': this.dipTo(e.plate ? 0.3 : 0.6, e.plate ? 0.6 : 0.25); go(1.25, e.side * 0.6, 0.5, (T, N) => { gong(T, e.plate ? 175 : 233, e.plate ? 2.2 : 1, 0.5); thump(T, 180, 52, 0.35, 0.8); splash(N, 0.8, 0.04); if (e.plate) for (let i = 0; i < 7; i++) bell(T, 79 + [0, 4, 7, 12, 7, 16, 19][i], 0.4, 0.16, 0.12 + i * 0.07); }); break;
      case 'stopped': go(0.9, this.pan(crab.x), 0.2, (T, N) => { for (let i = 0; i < 3; i++) this.clack(T, N, i * 0.1); }); break;
      case 'hop': go(0.8, this.pan(crab.x), 0.2, (T) => T({ freq: 180, to: 420, glide: 0.16, dur: 0.2, gain: 0.3, attack: 0.01 })); break;
      case 'splash': this.dipTo(0.4, e.great ? 1 : 0.5); go(1.2, this.pan(e.x), 0.45, (T, N) => { thump(T, 120, 42, 0.5, 0.9); splash(N, e.great ? 2 : 1.2); if (e.great) splash(N, 1, 0.55); for (let i = 0; i < 6; i++) T({ freq: 260 + 60 * ((i * 5) % 7), to: 520 + 70 * ((i * 3) % 5), dur: 0.08, gain: 0.12, attack: 0.01 }, 0.4 + i * 0.09); }); break;
      case 'part': go(0.9, 0, 0.45, (T) => { [67, 71, 74, 79].forEach((m, i) => bell(T, m, 0.6, 0.22, i * 0.09)); }); break;
      case 'won': go(1.2, 0, 0.5, (T) => { [67, 71, 74, 79, 83, 86, 91].forEach((m, i) => bell(T, m, 0.9, 0.2, i * 0.08)); }); break;
      case 'lost': go(0.9, 0, 0.4, (T) => { [64, 60, 62, 67].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.8, gain: 0.3, attack: 0.04 }, i * 0.28)); }); break;
      case 'retry': go(1, 0, 0.2, (T) => { [64, 71, 76].forEach((m, i) => bell(T, m, 0.35, 0.3, i * 0.08)); }); break;
      case 'pause': case 'resume': { const up = e.type === 'resume'; go(0.9, 0, 0.2, (T) => { (up ? [64, 71] : [71, 64]).forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008 }, i * 0.1)); }); break; }
    }
  }
  /** Two halves of a claw. */
  private clack(T: (o: Tone, at?: number) => void, N: (o: Noise, at?: number) => void, at: number) { T({ type: 'triangle', freq: 640, to: 480, dur: 0.05, gain: 0.32, attack: 0.001 }, at); N({ dur: 0.025, gain: 0.35, attack: 0.001, filter: { type: 'bandpass', freq: 2400, q: 1.5 } }, at); }

  // ── the band
  pump(ahead = 0.2) {
    if (!this.wanted || !this.ready()) return; const now = this.ctx!.currentTime;
    if (!this.epoch) { this.epoch = this.startMusic(); this.epoch.keys.most = 48; this.epoch.low.most = 60; this.epoch.drums.most = 64; this.origin = -1; this.next = now + 0.06 + this.cut; this.step = 0; this.cut = 0; }
    if (this.next < now - this.dur) { const skip = Math.ceil((now + 0.02 - this.next) / this.dur); this.next += skip * this.dur; this.step += skip; }
    for (; this.next < now + ahead; this.next += this.dur, this.step++) this.beat(this.step, this.next, this.epoch);
  }
  private beat(step: number, at: number, e: Epoch) {
    const v = this.view, want = sectionOf(v); if (this.origin < 0 || (step % 4 === 0 && want !== this.section)) { this.section = want; this.origin = step; this.dur = 15 / TEMPO[want]; } const i = step - this.origin, s = i % 16, b = Math.floor(i / 16), sec = this.section, ch = CHORDS[sec][b % CHORDS[sec].length], [root, x, y, z] = ch;
    if (i % 8 === 0) { const st = v?.stats, k = st && st.sparksOf ? st.sparks / st.sparksOf * 1.6 + (v!.hero.flow > 0.5 ? 0.25 : 0) : 0; this.layer = Math.min(3, Math.floor(k * 3.4)); } const L = this.layer, on = s % 4 === 0, eighth = s % 2 === 0, off = s % 4 === 2, back = s === 4 || s === 12, d = this.dur;
    const { drums: dr, low, keys, lead } = e, T = (o: Out, t: Tone) => this.t(o, at, t), N = (n: Noise) => this.n(dr, at, n);
    const kick = (g = 1) => { T(dr, { freq: 158, to: 48, glide: 0.085, dur: 0.23, gain: 0.85 * g, attack: 0.002, hold: 0.03 }); e.pump.gain.setTargetAtTime(1 - 0.45 * g, at, 0.005); e.pump.gain.setTargetAtTime(1, at + 0.04, 0.065); }, hat = (g = 1) => N({ dur: 0.045, gain: 0.17 * g, attack: 0.002, filter: { type: 'highpass', freq: 7200 } }), clap = (g = 1) => { N({ dur: 0.13, gain: 0.3 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1500, q: 1.1 } }); T(dr, { type: 'triangle', freq: 218, to: 162, dur: 0.1, gain: 0.25 * g }); }, drum = (m: number, g = 1) => { T(dr, { type: 'triangle', freq: hz(m) * 2.2, to: hz(m) * 1.15, glide: 0.09, dur: 0.34, gain: 0.55 * g, attack: 0.002 }); }, wood = (m: number, g = 1) => T(dr, { type: 'triangle', freq: hz(m) * 1.04, to: hz(m), glide: 0.015, dur: 0.085, gain: 0.34 * g, attack: 0.001 });
    const bass = (m: number, len: number, g = 1) => { T(low, { type: 'triangle', freq: hz(m), dur: len * d, gain: 0.36 * g, attack: 0.005, hold: len * d * 0.5 }); T(low, { type: 'sawtooth', freq: hz(m + 12), dur: Math.min(len * d, 0.4), gain: 0.15 * g, attack: 0.004, filter: { type: 'lowpass', freq: 1500, to: 320, q: 2 } }); }, tuba = (m: number, len: number, g = 1) => { T(low, { type: 'triangle', freq: hz(m) * 0.94, to: hz(m), glide: 0.05, dur: len * d + 0.05, gain: 0.46 * g, attack: 0.02, hold: len * d * 0.4 }); T(low, { type: 'sawtooth', freq: hz(m) * 0.94, to: hz(m), glide: 0.05, dur: len * d, gain: 0.2 * g, attack: 0.02, filter: { type: 'lowpass', freq: 300, to: 950, time: 0.07, q: 1.5 } }); };
    const pad = (g = 1) => { if (s === 0) for (const m of [x, y, z]) for (const detune of [-9, 9]) T(low, { type: 'sawtooth', freq: hz(m), detune, dur: 16 * d + 0.2, gain: 0.03 * g, attack: 0.2, hold: 10 * d, filter: { type: 'lowpass', freq: 1500, q: 0.3 } }); }, pluck = (m: number, g = 1) => { T(keys, { type: 'triangle', freq: hz(m), dur: 0.34, gain: 0.24 * g, attack: 0.002 }); T(keys, { type: 'sawtooth', freq: hz(m), dur: 0.16, gain: 0.11 * g, attack: 0.002, filter: { type: 'lowpass', freq: 5200, to: 600, time: 0.1, q: 1.5 } }); }, horn = (m: number, len: number, g = 1) => { const l = len * d; T(lead, { type: 'sawtooth', freq: hz(m) * 0.985, to: hz(m), glide: 0.04, dur: l + 0.08, gain: 0.15 * g, attack: 0.025, hold: l * 0.6, vib: l > 0.4 ? { rate: 5, depth: 9 } : undefined, filter: { type: 'lowpass', freq: 520, to: 1800, time: 0.09, q: 1 } }); T(lead, { type: 'triangle', freq: hz(m), dur: l + 0.08, gain: 0.2 * g, attack: 0.02, hold: l * 0.6 }); }, brass = (m: number, len: number, g = 1) => { for (const detune of [-6, 6]) T(lead, { type: 'sawtooth', freq: hz(m), detune, dur: len * d + 0.04, gain: 0.15 * g, attack: 0.012, hold: len * d * 0.5, filter: { type: 'lowpass', freq: 380, to: 1900, time: 0.07, q: 1.6 } }); }, chime = (m: number, g = 1) => { T(keys, { freq: hz(m), dur: 0.5, gain: 0.2 * g, attack: 0.002 }); T(keys, { freq: hz(m) * 2.76, dur: 0.09, gain: 0.05 * g, attack: 0.001 }); };
    const arp = [x, z, y, z, x + 12, z, y + 12, z][s >> 1];
    switch (sec) {
      case 'gorge': case 'city': { const n = (sec === 'gorge' ? UP : SUN)[b % 8].get(s), sun = sec === 'city'; if (on) kick(s % 8 ? 0.6 : 0.9); if (off) hat(0.8); else if (L && !eighth) hat(0.35); if (eighth) pluck(arp + 12, on ? 0.7 : 0.5); if (s === 0 || s === 6 || s === 10) bass(root + (s === 6 ? 12 : s ? 7 : 0), s ? 2 : 4, s ? 0.6 : 0.9); pad(sun ? 1.1 : 0.9); if (L > 1 && back) clap(0.7); if (n && (b > 1 || sun)) { horn(n.m, n.len, sun ? 0.85 : 0.75); if (sun || L > 1) chime(n.m + 12, 0.6); } if (L > 2 && !eighth) pluck(arp + 24, 0.25); break; }
      case 'chase': { const n = HEEL[b % 8].get(s); if (on || s === 14) kick(on ? 1 : 0.7); if (back) clap(0.8); hat(off ? 0.9 : eighth ? 0.5 : 0.3); if (s === 0 || s === 3 || s === 6 || s === 11) drum(s === 6 ? 45 : s ? 38 : 43, 0.8); if (eighth) bass(root + (off ? 12 : 0), 1.6, on ? 0.8 : 0.5); if (eighth) pluck(arp, 0.4); pad(0.7); if (n) { brass(n.m, n.len); tuba(n.m - 12, n.len, 0.45); } break; }
      case 'crab': { if (s % 8 === 0) drum(38, 0.9); if (s === 4 || s === 12) wood(74, 0.8); if (s === 0) tuba(root + 12, 5, 0.9); if (s === 6 || s === 7) pluck(z, 0.5); if (s === 10) tuba(root + 7, 3, 0.7); if (off) hat(0.5); pad(0.8); break; }
      case 'slide': { const n = FEET[b % 4].get(s), q = TIP[b % 4].get(s); if (n) tuba(n.m, n.len, 1); if (q) pluck(q.m, 0.9); if (off) { pluck(x, 0.45); pluck(z, 0.4); } if (eighth) wood(s % 8 === 6 ? 81 : off ? 76 : 69, 0.7); if (s % 8 === 0) kick(0.85); if (back) clap(0.55); if (!eighth) hat(0.35); break; }
      case 'close': { const n = SUN[b % 8].get(s); if (s === 0 && b % 4 === 0) N({ dur: 1.2, gain: 0.18, attack: 0.002, filter: { type: 'highpass', freq: 4200 } }); if (n) { horn(n.m, n.len, 0.95); chime(n.m + 12, 0.7); } if (eighth) pluck(arp + 12, 0.7); if (s % 8 === 0) { bass(root + (s ? 7 : 0), 6, 0.9); kick(0.8); } if (back && b) clap(0.5); pad(1.4); break; }
      case 'lost': pad(1.1); if (on) pluck([x, y, z, y][s >> 2] + 12, 0.7); if (s === 0) bass(root, 7, 0.8); break;
      default: pad(1); if (eighth) pluck(arp + 12, 0.45); if (s === 0) bass(root, 7, 0.7);
    }
  }
}
