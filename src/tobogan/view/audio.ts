/**
 * Sound of the water slide (docs/TOBOGAN.md), all synthesised: water that rushes with the speed, big round warnings, and the shield: a deep bronze gong with a glass chord over it, one step higher for every pearl.
 * The song: a quick bouncing tune in C for the slide; broken chords and drums for the steps; in the basin a march of tuba and wood blocks that climbs a tone with every pearl returned; open brass when he lies dizzy.
 */
import { bar } from '../../solar/view/audio.ts';
import { hz } from '../../comun/audio/level.ts';
import { Synth, clamp, type Desk, type Epoch, type Noise, type Out, type Tone } from '../../comun/audio/synth.ts';
import { WIDE, type SlideEvent, type SlideView } from '../types.ts';

const DESK: Desk = {
  limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 52, spare: 0.01, hall: { seconds: 2.1, bright: 0.5, decay: 3.6, level: 0.5 },
  music: 0.56, drums: 0.8, open: 9000, crowd: { music: 52, all: 96, lead: 66 }, duck: { down: 0.01, up: 0.12, bed: 0.07 }, held: { verb: 0.12, follow: 0.016 }, wet: { keys: 0.14, lead: 0.12 }, leave: 0.4, doors: 'none', bends: false,
};
type Hum = 'water' | 'blow' | 'pearl' | 'glass';
type Section = 'calm' | 'slide' | 'steps' | 'pool' | 'open' | 'close' | 'lost';
const TEMPO: Record<Section, number> = { calm: 104, slide: 138, steps: 144, pool: 126, open: 138, close: 126, lost: 100 };
type Chord = readonly [number, number, number, number]; // root, then three voices
const C: Chord = [36, 60, 64, 67], F: Chord = [41, 60, 65, 69], G: Chord = [43, 59, 62, 67], Am: Chord = [33, 57, 60, 64], Dm: Chord = [38, 57, 62, 65], Em: Chord = [40, 59, 64, 67];
const CHORDS: Record<Section, readonly Chord[]> = { calm: [C, Am, F, G], slide: [C, F, C, G, Am, F, Dm, G], steps: [Am, F, C, G, Am, F, Dm, Em], pool: [C, C, F, G, C, Am, Dm, G], open: [F, G], close: [C, F, G, C, Am, F, G, C], lost: [Am, F, C, G] };
const bars = (...b: string[]) => b.map(bar);
/** Down the slide: it skips like a flat stone on water. */
const SKIP = bars('G4.2 C5.2 E5.2 G5.4 E5.2 C5.4', 'A4.2 C5.2 F5.4 E5.2 C5.6', 'G4.2 C5.2 E5.2 G5.4 A5.2 G5.4', 'D5.4 B4.2 D5.4 G4.6', 'C5.2 E5.2 A5.4 G5.2 E5.6', 'F5.4 E5.2 C5.4 A4.6', 'D5.2 F5.2 A5.4 F5.2 D5.6', 'G5.4 F5.2 D5.4 B4.6');
/** The steps: long notes over running strings. */
const FALLS = bars('A5.6 E5.4 C5.6', 'F5.6 C5.4 A4.6', 'G5.6 E5.4 G5.6', 'D5.10 B4.6', 'C6.6 A5.4 E5.6', 'A5.6 F5.4 C5.6', 'D5.4 F5.4 A5.8', 'G#5.8 B5.8');
/** Tennis in the basin: he struts. */
const STRUT = bars('C3.2 -.2 G2.2 -.2 C3.2 E3.2 G3.2 E3.2', 'C3.2 -.2 G2.2 -.2 E3.2 D3.2 C3.4', 'F3.2 -.2 C3.2 -.2 F3.2 A3.2 G3.2 F3.2', 'G3.2 -.2 D3.2 -.2 B2.2 D3.2 G3.4', 'C3.2 -.2 G2.2 -.2 C3.2 E3.2 G3.2 E3.2', 'A2.2 -.2 E3.2 -.2 A3.2 G3.2 E3.4', 'D3.2 -.2 A2.2 -.2 F3.2 E3.2 D3.4', 'G2.2 -.2 B2.2 -.2 D3.2 F3.2 G3.4');
const PIP = bars('-.4 E5.1 -.1 E5.1 -.5 G5.1 -.3', '-.4 G5.1 -.1 G5.1 -.5 E5.1 -.3', '-.4 A5.1 -.1 A5.1 -.5 F5.1 -.3', '-.4 G5.1 -.1 B5.1 -.1 D6.1 -.7');
/** Glass over the gong: open chords, each a step up. */
const GLASS = [0, 2, 4, 5, 7, 9, 11, 12];

function sectionOf(v: SlideView | null): Section {
  if (!v || !v.now) return 'calm'; if (v.state === 'lost') return 'lost'; if (v.state === 'won' || v.scene === 'end') return 'close'; if (v.chance) return 'open'; return v.part === 2 ? v.scene === 'arrive' ? 'steps' : 'pool' : v.part === 1 ? 'steps' : 'slide';
}
export class SlideAudio extends Synth<SlideView, 'cascade', Hum> {
  private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private dur = 0.12; private last: Record<string, number> = {}; private slow = false; private row = 0;
  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  protected hush() { if (!this.ctx) return; this.setBed(1); for (const k of ['water', 'blow', 'pearl', 'glass'] as const) this.drop(k, 0.1); }

  update(v: SlideView, _dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return; const t = this.ctx!.currentTime, play = v.state === 'play', muffled = v.state === 'paused' || v.state === 'lost'; if (muffled !== this.slow) { this.slow = muffled; this.muffle(muffled ? 700 : DESK.open, t, 0.06); } this.pump();
    const h = v.hero, S = { m: 40, tone: 0, cut: 600, air: 700, wind: 0, pan: 0 }, fast = clamp(v.speed / 17);
    // the water under him: brighter when fast, thin while he is in the air
    const air = h.act === 'jump' || h.act === 'fly'; S.air = 420 + 900 * fast + 160 * Math.sin(t * 0.7) + (h.act === 'duck' ? 500 : 0) + (air ? 900 : 0); S.wind = (play ? 0.07 + 0.11 * fast : 0.06) * (air ? 0.45 : 1); (this.held.water ??= this.hold(['sine'], [1], null, 0, 0.45, this.duck)).set(S, t, 0.08);
    // what is coming: a swelling rush for wave and tower, a hiss of steel for the claw
    const o = play ? v.things.find((q) => q.what !== 'pearl' && (q.state === 'warn' || q.state === 'come')) : undefined, near = o ? clamp(1 - o.left / 1.6) : 0;
    if (o && near > 0) { const claw = o.what === 'claw'; S.m = (claw ? 57 : o.what === 'log' ? 36 : 33) + 10 * near; S.tone = 0.09 * near; S.cut = 400 + 1500 * near; S.air = claw ? 1800 + 2400 * near : 300 + 900 * near; S.wind = (claw ? 0.14 : 0.26) * near; S.pan = o.what === 'wave' ? 0 : o.side * 0.6; (this.held.blow ??= this.hold(['sawtooth', 'triangle'], [1, 1.5], null, 0.2, 1.5)).set(S, t, 0.03); this.setBed(0.75); } else { this.drop('blow', 0.12); this.setBed(1); }
    // the pearl sings, and its note climbs to the moment for the shield
    const p = play ? v.things.find((q) => q.what === 'pearl' && (q.state === 'come' || q.state === 'back')) : undefined;
    if (p) { const back = p.state === 'back', k = back ? 1 : clamp(1 - p.left / 1.4); S.m = 64 + 15 * k; S.tone = 0.05 + 0.07 * k; S.cut = 3000; S.air = 2600 + 2000 * k; S.wind = 0.03 + 0.05 * k; S.pan = 0; (this.held.pearl ??= this.hold(['sine', 'triangle'], [1, 2.003], null, 0.35, 2)).set(S, t, 0.025); } else this.drop('pearl', 0.08);
    if (play && h.shield) { S.m = 72; S.tone = 0.022; S.cut = 2600; S.air = 3000; S.wind = 0.012; S.pan = 0; (this.held.glass ??= this.hold(['sine', 'sine'], [1, 1.503], null, 0.4, 2)).set(S, t, 0.04); } else this.drop('glass', 0.15);
  }
  private pan(x: number) { return clamp(x / WIDE * 0.6, -0.8, 0.8); }

  onEvent(e: SlideEvent, v: SlideView) {
    if (!this.ready()) return; const now = this.ctx!.currentTime, once = (gap = 0.05) => { const k = e.type; if (now - (this.last[k] ?? -9) < gap) return false; this.last[k] = now; return true; };
    const go = (level: number, pan: number, verb: number, f: (T: (o: Tone, at?: number) => void, N: (o: Noise, at?: number) => void) => void) => { if (this.live >= DESK.crowd.all) return; const out: Out = this.channel(level, clamp(pan, -0.8, 0.8), verb); f((o, at = 0) => this.t(out, now + at, o), (o, at = 0) => this.n(out, now + at, o)); if (!out.live.size) out.onEmpty!(); };
    type TT = (o: Tone, at?: number) => void; type NN = (o: Noise, at?: number) => void;
    const bell = (T: TT, m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m), dur, gain, attack: 0.002 }, at); T({ freq: hz(m) * 2.76, dur: dur * 0.4, gain: gain * 0.28, attack: 0.001 }, at); if (m < 100) T({ freq: hz(m) * 5.4, dur: dur * 0.18, gain: gain * 0.12, attack: 0.001 }, at); };
    const thump = (T: TT, a: number, b: number, dur: number, gain: number, at = 0) => T({ freq: a, to: b, glide: dur * 0.5, dur, gain, attack: 0.002, hold: dur * 0.1 }, at);
    const splash = (N: NN, k: number, at = 0) => { N({ dur: 0.35 + 0.5 * k, gain: 0.45 * k, attack: 0.006, filter: { type: 'bandpass', freq: 1700, to: 420, q: 0.6 } }, at); N({ dur: 0.2 + 0.3 * k, gain: 0.25 * k, attack: 0.01, filter: { type: 'highpass', freq: 3800 } }, at + 0.03); };
    const gong = (T: TT, f: number, dur: number, gain: number, at = 0) => { for (const [r, g, d] of [[1, 1, 1], [2.02, 0.5, 0.7], [2.74, 0.36, 0.5], [4.1, 0.2, 0.3], [5.9, 0.1, 0.18]]) T({ type: r > 2 ? 'sine' : 'triangle', freq: f * r, dur: dur * d, gain: gain * g, attack: 0.002 }, at); };
    const crab = v.crab, me = this.pan(v.hero.x), him = this.pan(crab.x);
    switch (e.type) {
      // each warning has its own voice: two drums, a snip, creaking wood, a round bell
      case 'warn': if (e.what === 'wave') go(1, 0, 0.3, (T, N) => { for (let i = 0; i < 2; i++) thump(T, 130, 60, 0.26, 0.6, i * 0.2); T({ freq: 160, to: 330, glide: 0.5, dur: 0.6, gain: 0.25, attack: 0.1 }); splash(N, 0.4, 0.2); }); else if (e.what === 'claw') go(1, e.side * 0.5, 0.25, (T, N) => { for (let i = 0; i < 3; i++) this.clack(T, N, i * 0.13); }); else if (e.what === 'log') go(1, e.side * 0.6, 0.25, (T, N) => { T({ type: 'sawtooth', freq: 95, to: 150, dur: 0.45, gain: 0.3, attack: 0.03, trem: { rate: 26, depth: 0.7 }, filter: { type: 'lowpass', freq: 1100 } }); N({ dur: 0.09, gain: 0.5, attack: 0.001, filter: { type: 'bandpass', freq: 900, q: 1 } }, 0.42); }); else { this.dipTo(0.65, 0.4); go(1, 0, 0.45, (T) => { bell(T, 76, 0.7, 0.3); bell(T, 83, 0.9, 0.3, 0.16); }); } break;
      case 'go': go(1.1, e.what === 'log' ? e.side * 0.5 : him, 0.3, (T, N) => { if (e.what === 'pearl') { T({ freq: 260, to: 740, glide: 0.18, dur: 0.24, gain: 0.35, attack: 0.004 }); N({ dur: 0.2, gain: 0.3, attack: 0.01, filter: { type: 'bandpass', freq: 1800, q: 1 } }); } else { thump(T, 150, 44, 0.4, 0.9); splash(N, e.what === 'claw' ? 0.5 : 1); } }); break;
      case 'jump': go(0.8, me, 0.2, (T, N) => { T({ freq: 260, to: 620, dur: 0.18, gain: 0.2, attack: 0.008 }); splash(N, 0.45); }); break;
      case 'land': go(1, me, 0.25, (T, N) => { thump(T, 120, 48, 0.24, 0.45 + 0.12 * e.deep); splash(N, 0.5 + 0.25 * e.deep); }); break;
      case 'dash': go(0.8, e.dir * 0.35, 0.2, (_T, N) => N({ dur: 0.34, gain: 0.5, attack: 0.03, filter: { type: 'bandpass', freq: 900, to: 2600, q: 0.8 } })); break;
      case 'duck': if (once(0.2)) go(0.7, me, 0.15, (T, N) => { T({ freq: 420, to: 210, dur: 0.14, gain: 0.18, attack: 0.008 }); N({ dur: 0.3, gain: 0.35, attack: 0.02, filter: { type: 'highpass', freq: 3200 } }); }); break;
      case 'shield': if (e.on && once(0.12)) go(0.8, me, 0.45, (T) => { [72, 79, 84].forEach((m, i) => bell(T, m, 0.35, 0.13, i * 0.03)); }); break;
      case 'slash': go(0.8, me, 0.15, (_T, N) => N({ dur: 0.17, gain: 0.45, attack: 0.02, filter: { type: 'bandpass', freq: 1100, to: 3600, q: 1.2 } })); break;
      case 'evade': go(0.9, e.what === 'wave' ? 0 : e.side * 0.7, 0.25, (T, N) => { N({ dur: 0.32, gain: e.near ? 0.55 : 0.35, attack: 0.05, filter: { type: 'bandpass', freq: 1600, to: 420, q: 1 } }); bell(T, 79 + GLASS[this.row++ % 5], 0.3, 0.14, 0.05); }); break;
      // the sound the level is for
      case 'reflect': { this.dipTo(0.25, 0.7); const up = GLASS[Math.min(7, e.nth)]; go(1.4, me, 0.6, (T, N) => { gong(T, hz(48 + up), 2.6, 0.5); thump(T, 210, 50, 0.32, 0.9); for (const [i, m] of [72, 76, 79, 84, 88, 91].entries()) bell(T, m + up, 1.5 - i * 0.12, 0.17, 0.012 + i * 0.034); if (e.perfect) bell(T, 96 + up, 1.4, 0.2, 0.25); N({ dur: 0.4, gain: 0.35, attack: 0.002, filter: { type: 'highpass', freq: 5200 } }); T({ freq: 500, to: 1500, glide: 0.4, dur: 0.45, gain: 0.16, attack: 0.02 }, 0.03); }); break; }
      case 'stop': go(1, me, 0.35, (T, N) => { thump(T, 180, 80, 0.2, 0.5); bell(T, 67, 0.4, 0.25); splash(N, 0.5, 0.2); T({ freq: 520, to: 230, dur: 0.16, gain: 0.16, attack: 0.01 }, 0.26); }); break;
      case 'bonk': this.dipTo(0.35, 0.6); go(1.3, him, 0.4, (T, N) => { gong(T, 196, 1.4, 0.45); T({ type: 'triangle', freq: 720, to: 250, dur: 0.13, gain: 0.5, attack: 0.001 }); thump(T, 170, 46, 0.4, 0.9); splash(N, 0.8, 0.05); for (let i = 0; i < 6; i++) T({ freq: 900 + 220 * (i % 3), dur: 0.09, gain: 0.1, attack: 0.01 }, 0.35 + i * 0.1); }); break;
      case 'swat': go(1.2, him, 0.35, (T, N) => { this.clack(T, N, 0); gong(T, 262 + 40 * e.nth, 0.9, 0.35, 0.01); T({ freq: 400, to: 1100 + 200 * e.nth, glide: 0.4, dur: 0.45, gain: 0.22, attack: 0.01 }, 0.02); }); break;
      case 'chance': go(1, 0, 0.4, (T) => { (e.last ? [67, 72, 76, 79, 84] : [72, 76, 79]).forEach((m, i) => bell(T, m, 0.45, 0.24, i * 0.06)); }); break;
      case 'hit': { this.dipTo(0.45, 0.25); go(1.25, him, 0.3, (T, N) => { N({ dur: 0.05, gain: 0.8, attack: 0.001, filter: { type: 'bandpass', freq: 3200, q: 0.7 } }); gong(T, 294 + 34 * e.n, 0.6, 0.3); thump(T, 190, 56, 0.26, 0.85); if (e.piece >= 0) for (let i = 0; i < 5; i++) { bell(T, 91 - i * 3, 0.2, 0.12, 0.05 + i * 0.05); this.clack(T, N, 0.14 + i * 0.11); } if (e.last) bell(T, 96, 1.2, 0.25, 0.05); }); break; }
      case 'escape': go(0.9, him, 0.3, (T, N) => { splash(N, 0.9); for (let i = 0; i < 4; i++) this.clack(T, N, 0.1 + i * 0.09); }); break;
      case 'edge': this.dipTo(0.5, 0.45); go(1.1, 0, 0.5, (T, N) => { N({ dur: 0.7, gain: 0.55, attack: 0.09, filter: { type: 'bandpass', freq: 600, to: 2600, q: 0.7 } }); T({ freq: 700, to: 300, glide: 0.5, dur: 0.6, gain: 0.16, attack: 0.05 }); }); break;
      case 'splash': go(1.1, him, 0.4, (T, N) => { thump(T, 120, 40, 0.5, 0.9); splash(N, 0.8 + 0.3 * e.deep); }); break;
      case 'hurt': this.dipTo(0.45, 0.4); go(1.1, me, 0.25, (T, N) => { thump(T, 220, 60, 0.35, 0.8); T({ type: 'triangle', freq: hz(62), to: hz(50), dur: 0.4, gain: 0.35, attack: 0.004 }); splash(N, 0.7, 0.04); }); break;
      case 'gift': go(1.2, 0, 0.6, (T) => { gong(T, hz(48), 2.4, 0.35); [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => bell(T, m, 0.9, 0.2, 0.1 + i * 0.08)); }); break;
      case 'part': go(0.9, 0, 0.45, (T) => { [67, 72, 76, 79].forEach((m, i) => bell(T, m, 0.6, 0.22, i * 0.09)); }); break;
      case 'won': go(1.2, 0, 0.5, (T) => { [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => bell(T, m, 0.9, 0.2, i * 0.08)); }); break;
      case 'lost': go(0.9, 0, 0.4, (T) => { [64, 60, 57, 60].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.8, gain: 0.3, attack: 0.04 }, i * 0.28)); }); break;
      case 'retry': go(1, 0, 0.2, (T) => { [64, 72, 76].forEach((m, i) => bell(T, m, 0.35, 0.3, i * 0.08)); }); break;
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
    const v = this.view, want = sectionOf(v); if (this.origin < 0 || (step % 4 === 0 && want !== this.section)) { this.section = want; this.origin = step; this.dur = 15 / TEMPO[want]; } const i = step - this.origin, s = i % 16, b = Math.floor(i / 16), sec = this.section, lift = sec === 'pool' ? 2 * (v?.rally ?? 0) : 0, [root, x, y, z] = CHORDS[sec][b % CHORDS[sec].length].map((m) => m + lift);
    const on = s % 4 === 0, eighth = s % 2 === 0, off = s % 4 === 2, back = s === 4 || s === 12, d = this.dur;
    const { drums: dr, low, keys, lead } = e, T = (o: Out, t: Tone) => this.t(o, at, t), N = (n: Noise) => this.n(dr, at, n);
    const kick = (g = 1) => { T(dr, { freq: 158, to: 48, glide: 0.085, dur: 0.23, gain: 0.85 * g, attack: 0.002, hold: 0.03 }); e.pump.gain.setTargetAtTime(1 - 0.45 * g, at, 0.005); e.pump.gain.setTargetAtTime(1, at + 0.04, 0.065); }, hat = (g = 1) => N({ dur: 0.045, gain: 0.17 * g, attack: 0.002, filter: { type: 'highpass', freq: 7200 } }), clap = (g = 1) => { N({ dur: 0.13, gain: 0.3 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1500, q: 1.1 } }); T(dr, { type: 'triangle', freq: 218, to: 162, dur: 0.1, gain: 0.25 * g }); }, drum = (m: number, g = 1) => { T(dr, { type: 'triangle', freq: hz(m) * 2.2, to: hz(m) * 1.15, glide: 0.09, dur: 0.34, gain: 0.55 * g, attack: 0.002 }); }, wood = (m: number, g = 1) => T(dr, { type: 'triangle', freq: hz(m) * 1.04, to: hz(m), glide: 0.015, dur: 0.085, gain: 0.34 * g, attack: 0.001 });
    const bass = (m: number, len: number, g = 1) => { T(low, { type: 'triangle', freq: hz(m), dur: len * d, gain: 0.36 * g, attack: 0.005, hold: len * d * 0.5 }); T(low, { type: 'sawtooth', freq: hz(m + 12), dur: Math.min(len * d, 0.4), gain: 0.15 * g, attack: 0.004, filter: { type: 'lowpass', freq: 1500, to: 320, q: 2 } }); }, tuba = (m: number, len: number, g = 1) => { T(low, { type: 'triangle', freq: hz(m) * 0.94, to: hz(m), glide: 0.05, dur: len * d + 0.05, gain: 0.46 * g, attack: 0.02, hold: len * d * 0.4 }); T(low, { type: 'sawtooth', freq: hz(m) * 0.94, to: hz(m), glide: 0.05, dur: len * d, gain: 0.2 * g, attack: 0.02, filter: { type: 'lowpass', freq: 300, to: 950, time: 0.07, q: 1.5 } }); };
    const pad = (g = 1) => { if (s === 0) for (const m of [x, y, z]) for (const detune of [-9, 9]) T(low, { type: 'sawtooth', freq: hz(m), detune, dur: 16 * d + 0.2, gain: 0.03 * g, attack: 0.2, hold: 10 * d, filter: { type: 'lowpass', freq: 1500, q: 0.3 } }); }, pluck = (m: number, g = 1) => { T(keys, { type: 'triangle', freq: hz(m), dur: 0.34, gain: 0.24 * g, attack: 0.002 }); T(keys, { type: 'sawtooth', freq: hz(m), dur: 0.16, gain: 0.11 * g, attack: 0.002, filter: { type: 'lowpass', freq: 5200, to: 600, time: 0.1, q: 1.5 } }); }, horn = (m: number, len: number, g = 1) => { const l = len * d; T(lead, { type: 'sawtooth', freq: hz(m) * 0.985, to: hz(m), glide: 0.04, dur: l + 0.08, gain: 0.15 * g, attack: 0.025, hold: l * 0.6, vib: l > 0.4 ? { rate: 5, depth: 9 } : undefined, filter: { type: 'lowpass', freq: 520, to: 1800, time: 0.09, q: 1 } }); T(lead, { type: 'triangle', freq: hz(m), dur: l + 0.08, gain: 0.2 * g, attack: 0.02, hold: l * 0.6 }); }, brass = (m: number, len: number, g = 1) => { for (const detune of [-6, 6]) T(lead, { type: 'sawtooth', freq: hz(m), detune, dur: len * d + 0.04, gain: 0.15 * g, attack: 0.012, hold: len * d * 0.5, filter: { type: 'lowpass', freq: 380, to: 1900, time: 0.07, q: 1.6 } }); }, chime = (m: number, g = 1) => { T(keys, { freq: hz(m), dur: 0.5, gain: 0.2 * g, attack: 0.002 }); T(keys, { freq: hz(m) * 2.76, dur: 0.09, gain: 0.05 * g, attack: 0.001 }); };
    const arp = [x, z, y, z, x + 12, z, y + 12, z][s >> 1];
    switch (sec) {
      case 'slide': { const n = SKIP[b % 8].get(s); if (on) kick(s % 8 ? 0.6 : 0.95); if (back) clap(0.7); hat(off ? 0.9 : eighth ? 0.4 : 0.25); if (s === 0 || s === 6 || s === 8 || s === 14) bass(root + (s === 6 || s === 14 ? 12 : s ? 7 : 0), 2, s ? 0.7 : 0.95); if (off) { pluck(x + 12, 0.5); pluck(z + 12, 0.45); } if (n) { chime(n.m, 0.9); pluck(n.m, 0.8); if (b > 7) horn(n.m - 12, n.len, 0.5); } pad(0.7); break; }
      case 'steps': { const n = FALLS[b % 8].get(s); if (on || s === 14) kick(on ? 0.9 : 0.6); if (back) clap(0.8); if (s === 0 || s === 3 || s === 6 || s === 11) drum(s === 6 ? 45 : s ? 38 : 43, 0.75); hat(off ? 0.8 : 0.3); pluck(eighth ? arp + 12 : arp, on ? 0.6 : 0.38); if (s === 0 || s === 8) bass(root + (s ? 12 : 0), 6, 0.9); if (n) { horn(n.m, n.len, 0.85); chime(n.m, 0.5); } pad(1); break; }
      case 'pool': { const n = STRUT[b % 8].get(s), q = PIP[b % 4].get(s), hot = v?.rally ?? 0; if (n) tuba(n.m + lift, n.len, 1); if (q) pluck(q.m + lift, 0.9); if (off) { pluck(x, 0.45); pluck(z, 0.4); } if (eighth) wood(s % 8 === 6 ? 81 : off ? 76 : 69, 0.65); if (s % 8 === 0 || (hot && on)) kick(0.85); if (back) clap(0.55 + 0.15 * hot); if (hot && !eighth) hat(0.4); if (hot > 1 && (s === 3 || s === 6 || s === 11)) drum(43, 0.7); if (hot) pad(0.7); break; }
      case 'open': if (s === 0 || s === 6 || s === 10) { brass(x, 2, 0.7); brass(z, 2, 0.7); } if (on) kick(1); if (off) hat(1); if (back) clap(0.9); if (eighth) bass(root + (off ? 12 : 0), 1.6, 0.8); pluck(arp + 12, 0.45); break;
      case 'close': { const n = SKIP[b % 8].get(s); if (s === 0 && b % 4 === 0) N({ dur: 1.2, gain: 0.18, attack: 0.002, filter: { type: 'highpass', freq: 4200 } }); if (n) { horn(n.m, n.len, 0.9); chime(n.m + 12, 0.7); } if (eighth) pluck(arp + 12, 0.6); if (s % 8 === 0) { bass(root + (s ? 7 : 0), 6, 0.9); kick(0.8); } if (back) clap(0.5); pad(1.3); break; }
      case 'lost': pad(1.1); if (on) pluck([x, y, z, y][s >> 2] + 12, 0.7); if (s === 0) bass(root, 7, 0.8); break;
      default: pad(1); if (eighth) pluck(arp + 12, 0.45); if (s === 0) bass(root, 7, 0.7);
    }
  }
}
