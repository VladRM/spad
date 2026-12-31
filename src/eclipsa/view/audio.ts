/**
 * Sound of the eclipse (docs/ECLIPSA.md): the song, pure (moment -> notes), and EclipseAudio, which plays it and hangs the held voices on the view, first of all the beam.
 * The noises and the instruments are in audio-fx.ts. The song keeps the key (D) and the tempo of the flight with a theme of its own: sparse and minor in the dark of the corona,
 * bells and harp for the mirrors, nearly nothing but a heart in the dark, driving in the clashes, and the same theme in a warm major at sunrise. The paint on the dragon brings instruments in.
 */
import { bar, BPM as FIGHT_BPM } from '../../solar/view/audio.ts';
import { rung } from '../../pod/view/audio-song.ts';
import { clamp, type Shape } from '../../comun/audio/synth.ts';
import { FLOCK, type EclipseEvent, type EclipseView, type Mood } from '../types.ts';
import { DESK, EclipseNoises, type Hum, type Lane, type Note } from './audio-fx.ts';

// ───────────────────────── the song
export type Section = 'calm' | 'wonder' | 'mirrors' | 'dark' | 'clash' | 'sunrise' | 'lost';
export const TEMPO: Record<Section, number> = { calm: FIGHT_BPM[0], wonder: FIGHT_BPM[0], mirrors: FIGHT_BPM[0], dark: FIGHT_BPM[0], clash: FIGHT_BPM[1], sunrise: FIGHT_BPM[0], lost: FIGHT_BPM[0] };
export interface Chord { root: number; notes: readonly number[] }
const chord = (root: number, ...notes: number[]): Chord => ({ root, notes }), bars = (...b: string[]) => b.map(bar);
const D = chord(38, 57, 62, 66), G = chord(43, 55, 59, 62), Bm = chord(35, 54, 59, 62), A = chord(33, 57, 61, 64), Dm = chord(38, 57, 62, 65), Bb = chord(34, 58, 62, 65), C = chord(36, 55, 60, 64), Gm = chord(43, 55, 58, 62), F = chord(41, 57, 60, 65), Am = chord(33, 57, 60, 64);
export const CHORDS: Record<Section, readonly Chord[]> = {
  calm: [Dm, Dm, Bb, Gm], wonder: [Dm, Bb, Gm, A, Dm, Bb, Gm, A], mirrors: [Dm, F, C, Gm, Dm, F, Bb, A], dark: [Dm, Dm, Bb, Bb],
  clash: [Dm, Bb, C, Am, Dm, Gm, Bb, A], sunrise: [D, G, Bm, A, G, A, D, D], lost: [Bb, F, Gm, F],
};
/** The theme of the eclipse, asking: a fifth up in the dark and a step back. */
const WONDER = bars('D4.6 A4.2 G4.2 F4.6', 'F4.6 D5.2 C5.8', 'D5.6 A#4.2 G4.8', 'E4.6 C#4.2 E4.4 -.4', 'D4.6 A4.2 D5.4 F5.4', 'F5.6 D5.2 A#4.8', 'A#4.4 D5.4 G5.8', 'E5.12 -.4');
/** The same, answered: in the major, over the city that lights up. */
const DAWN = bars('D4.6 A4.2 G4.2 F#4.6', 'G4.6 D5.2 B4.8', 'D5.6 B4.2 F#4.8', 'E4.6 C#4.2 E4.4 A4.4', 'B4.6 D5.2 G5.8', 'E5.6 A5.2 C#5.8', 'D5.4 F#5.4 A5.8', 'D5.12 -.4');
/** Light against fire: short and pushing. */
const DRIVE = bars('D4.3 A4.3 G4.2 F4.4 G4.4', 'F4.3 D5.3 C5.2 A#4.8', 'E4.3 C5.3 A#4.2 G4.8', 'A4.6 E5.2 C5.8', 'D5.3 A5.3 G5.2 F5.4 D5.4', 'D5.3 G5.3 F5.2 D5.8', 'F5.6 D5.2 A#4.4 D5.4', 'E5.8 C#5.4 E5.4');

export interface Step { section: Section; /** bars since the section began */ bar: number; s: number; /** 0..3: instruments the paint has brought in */ layer: number }
export const chordOf = (section: Section, b: number): Chord => CHORDS[section][b % CHORDS[section].length];
const under = (m: number, c: Chord) => { for (let n = m - 3; ; n--) if (c.notes.some((x) => (x - n) % 12 === 0)) return n; };
const COLOUR: ReadonlySet<Lane> = new Set<Lane>(['string', 'pluck', 'chime']);

export function score({ section: sec, bar: at, s, layer: L }: Step): Note[] {
  const out: Note[] = [], add = (v: Lane, m = 0, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const ch = chordOf(sec, at), [x, y, z] = ch.notes, beat = s % 4 === 0, eighth = s % 2 === 0, off = s % 4 === 2, b = at % 8;
  const pad = (g: number, v: Lane = 'pad') => { if (s === 0) for (const n of ch.notes) add(v, n, 16, g); };
  let tune = 0;
  const find = (t: ReturnType<typeof bars>) => { const n = t[b % t.length].get(s); if (n) tune = n.m; return n; };
  if (sec === 'wonder') { // sparse: a low note, a breathy tune that pauses; paint adds harp, bows, a heart of a beat
    const n = find(WONDER); pad(0.7 + 0.1 * L); if (s === 0) add('bass', ch.root, 14, 0.55);
    if (L === 0 && (s === 6 || s === 14)) add('chime', (s === 6 ? z : y) + 12, 4, 0.35);
    if (n && (L > 0 || at % 16 < 8)) { add('soft', n.m, n.len, 0.85); if (L > 1) add('horn', n.m - 12, n.len, 0.6); if (L > 2) add('chime', n.m + 12, n.len, 0.45); }
    if (L > 0 && (s % 4 === 0 || (L > 1 && off))) add('pluck', [x, z, y, z, x + 12, z, y, z][s >> 1] + 12, 1, 0.4);
    if (L > 1 && (s === 0 || s === 10)) add('kick', 0, 1, s ? 0.4 : 0.6); if (L > 2) { pad(0.5, 'choir'); if (off) add('hat', 0, 1, 0.55); }
  } else if (sec === 'mirrors') { // bells and harp run up and down the chord, one mirror to the next
    const n = find(WONDER); pad(0.65 + 0.1 * L); if (s === 0 || s === 8) add('bass', ch.root + (s ? 7 : 0), 8, 0.6);
    if (eighth) add('pluck', [x, y, z, x + 12, y + 12, x + 12, z, y][s >> 1] + 12, 1.5, beat ? 0.7 : 0.5);
    if (s === 2 || s === 8 || s === 14) add('chime', (s === 2 ? y : s === 8 ? z : x + 12) + 24, 4, 0.4);
    if (n && L > 0) { add('soft', n.m, n.len, 0.7); if (L > 1) add('horn', n.m - 12, n.len, 0.65); }
    if (L > 1 && (s === 0 || s === 8)) add('kick', 0, 1, 0.6); if (L > 1 && off) add('hat', 0, 1, 0.6); if (L > 2) { pad(0.6, 'choir'); if (s === 4 || s === 12) add('snare', 0, 1, 0.3); }
  } else if (sec === 'dark') { // the heart, the drone, a note now and then; the beam has the word
    if (s === 0 || s === 8) add('heart', 0, 1, 0.9); if (s === 3 || s === 11) add('heart', 0, 1, 0.55);
    if (s === 0 && at % 2 === 0) add('drone', ch.root, 32, 0.8);
    if (s === 8 && at % 2 === 1) add('chime', [74, 69, 77, 70][(at >> 1) % 4], 8, 0.45);
    if (L > 1 && s === 0 && at % 4 === 2) add('choir', x, 24, 0.4);
  } else if (sec === 'clash') {
    const n = find(DRIVE); if (beat || (L > 1 && s === 14)) add('kick', 0, 1, beat ? 0.95 : 0.6); if (s === 4 || s === 12) add('snare', 0, 1, 0.75); if (eighth) add('hat', 0, 1, off ? 0.85 : 0.5);
    if (s === 0 || s === 3 || s === 6 || s === 11) add('taiko', s === 6 ? 45 : s ? 38 : 43, 1, 0.75); if (s % 4 !== 1) add('bass', ch.root + (s % 4 === 3 ? 12 : 0), beat ? 1.7 : 0.95, beat ? 0.7 : 0.45);
    pad(0.8); if (eighth) add('string', [x, x, z, x, y, x, z, y][s >> 1] + 12, 1, beat ? 0.95 : 0.7); if (L > 2) pad(0.55, 'choir'); if (s === 0 && b === 0) add('crash', 0, 1, 0.6);
    if (n) { add('horn', n.m, n.len, 0.85); if (L > 0) add('horn', under(n.m, ch), n.len, 0.45); if (L > 1) add('chime', n.m + 12, n.len, 0.4); }
  } else if (sec === 'sunrise') { // everything that was withheld: the theme in major, full and warm
    const n = find(DAWN); pad(1.1); pad(0.75, 'choir'); if (s === 0 || s === 8) add('bass', ch.root + (s ? 7 : 0), 8, 0.7);
    if (eighth) add('pluck', [x, y, z, x + 12, y + 12, x + 12, z, y][s >> 1] + 12, 1.5, 0.5); if (s === 0) add('taiko', ch.root, 1, 0.6); if (s === 0 && at % 8 === 0) add('crash', 0, 1, 0.55);
    if (n) { add('horn', n.m, n.len, 0.95); add('horn', under(n.m, ch), n.len, 0.45); add('chime', n.m + 12, n.len, 0.45); }
  } else if (sec === 'lost') { if (s === 0) add('bass', ch.root, 14, 0.6); pad(0.9); if (beat) add('soft', [x, y, z, y][s >> 2], 4, 0.6); }
  else { if (s === 0) add('bass', ch.root, 14, 0.5); pad(0.8); if (beat && at % 2 === 0) add('pluck', [x, z, y, z][s >> 2] + 12, 2, 0.5); }
  // what only accompanies gets out of the way of a tune that passes a semitone beside it
  return tune ? out.filter((n) => !COLOUR.has(n.v) || Math.abs(n.m - tune) % 12 % 10 !== 1) : out;
}

/** Which part of the song belongs to this moment. */
export function sectionOf(v: EclipseView | null): Section {
  if (!v || !v.now) return 'calm'; if (v.state === 'lost') return 'lost'; if (v.state === 'won' || v.scene?.what === 'sunrise') return 'sunrise';
  if (v.clash) return 'clash'; if (v.act === 2) return 'dark'; return v.act === 0 ? 'wonder' : 'mirrors';
}
export const layerOf = (lit: number) => Math.min(3, Math.floor(clamp(lit) * 3.5));

// ───────────────────────── the player
const AHEAD = 0.2, MIX: Record<Section, number> = { calm: 0.8, wonder: 0.85, mirrors: 0.85, dark: 0.75, clash: 0.92, sunrise: 0.95, lost: 0.95 };
/** Left-right place: the plate's x is the screen's. */
export const screenPan = (x: number) => clamp(x / 16, -0.75, 0.75);
const ALL_HUMS: readonly Hum[] = ['beam', 'wideL', 'wideR', 'sing', 'glass', 'fire', 'shield', 'raise', 'wing'];
const WING_WAVE: readonly OscillatorType[] = ['sine'], WING_RATIO: readonly number[] = [1];
/** Seconds within which the next piece painted rings a step higher. */
export const CLIMB = 4;

export class EclipseAudio extends EclipseNoises {
  private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private layer = 0; private bent = 0;
  private shape: Shape = { m: 60, tone: 0, cut: 1000, air: 1000, wind: 0, pan: 0 };
  /** A grain of stone or of sizzle: how strong, for how long. */
  private grain = 0; private grainFor = 0;
  /** The ladder of chimes: rung and when the last one rang. */
  private climb = 0; private litAt = -99;

  protected hush() { if (!this.ctx) return; this.silenceAlarms(); this.setBed(1); for (const k of ALL_HUMS) this.drop(k, 0.12); }

  /** Call once per picture. */
  update(v: EclipseView, dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return;
    const t = this.ctx!.currentTime, play = v.state === 'play';
    const cents = play && v.pace < 0.95 ? (v.pace ? clamp(520 * Math.log2(v.pace), -900, 0) : -600) : 0; if (cents !== this.bent) { this.bend.offset.cancelScheduledValues(t); this.bend.offset.setTargetAtTime(cents, t, 0.05); this.bent = cents; }
    this.muffle(v.state === 'paused' || v.state === 'lost' ? 700 : DESK.open, t, 0.06);
    this.pump();
    if (!play) { for (const k of ALL_HUMS) this.drop(k, 0.15); this.setBed(1); return; }
    if ((this.grainFor -= dt) <= 0) { this.grainFor = 0.035 + 0.08 * Math.random(); this.grain = Math.random(); }
    this.ray(v, t); this.fire(v, t); this.own(v, t); this.wings(v, t);
    this.setBed(v.clash || v.dragon.mood === 'inhale' ? 0.8 : v.hero.raise ? 0.75 : v.rest != null ? 0.7 : 1);
  }

  private say(k: Hum, m: number, tone: number, cut: number, air: number, wind: number, pan: number, tc: number, t: number, types: readonly OscillatorType[], ratios: readonly number[], q = 2) {
    const s = this.shape; s.m = m; s.tone = tone; s.cut = cut; s.air = air; s.wind = wind; s.pan = pan;
    (this.held[k] ??= this.hold(types, ratios, null, 0.2, q)).set(s, t, tc);
  }
  /** The beam: always there while it is on. What it meets changes its colour, never with a jump. */
  private ray(v: EclipseView, t: number) {
    const b = v.beam; if (!b.on || !b.path.length) { for (const k of ['beam', 'wideL', 'wideR', 'sing', 'glass'] as const) this.drop(k, 0.18); return; }
    const h = b.hits, pan = screenPan(b.path[b.path.length - 1].x) * 0.7, g = this.grain, breathe = 0.9 + 0.1 * Math.sin(v.time * 1.9);
    const power = clamp(b.power), wide = clamp(0.35 * power + 0.65 * v.hero.mates / FLOCK), rough = h === 'breath', at = v.clash ? clamp(v.clash.at) : 0.5;
    // the body: D, a fifth and the octave
    let m = 62, tone = 0.022, cut = 1100, air = 2600, wind = 0.032; // sky: airy
    if (h === 'tower') { m = 50; tone = 0.024; cut = 520; air = 420 + 380 * g; wind = 0.03 + 0.09 * g * g; }
    else if (h === 'patch') { tone = 0.022; cut = 1600; air = 3800; wind = 0.014; }
    else if (h === 'mirror') { m = 74; tone = 0.012; cut = 3200; air = 5200; wind = 0.012; }
    else if (h === 'shade') { tone = 0.018; cut = 1200; air = 3600 + 2200 * g; wind = 0.025 + 0.085 * g * g; }
    else if (rough) { m = 50 + 7 * at; tone = 0.028 + 0.022 * g; cut = 900 + 1400 * g; air = 900 + 900 * g; wind = 0.06 + 0.07 * g; }
    const k = (0.75 + 0.25 * power) * breathe * (v.act === 2 ? 1.7 : 1.25); // in the dark it is the main voice
    this.say('beam', m, tone * k, cut, air, wind * k, pan, rough ? 0.03 : h === 'tower' || h === 'shade' ? 0.045 : 0.14, t, ['triangle', 'sine', 'triangle'], [1, 1.498, 2.004], 1.6);
    const side = 0.014 * wide * breathe;
    this.say('wideL', m + 12, side, 1200 + 1600 * power, 1000, 0, -0.65, 0.2, t, ['triangle', 'sine'], [0.994, 1.49]);
    this.say('wideR', m + 12, side, 1200 + 1600 * power, 1000, 0, 0.65, 0.2, t, ['triangle', 'sine'], [1.006, 1.506]);
    // the joy of painting: an open chord that climbs with the piece under the light
    let p: EclipseView['patches'][number] | null = null;
    if (h === 'patch') for (const q of v.patches) if (q.glow > 0 && (!p || q.glow > p.glow)) p = q;
    const lit = clamp(p ? p.lit : v.dragon.lit), sm = rung(Math.round(lit * 9), v.act < 3), full = p && p.lit >= 1 ? 0.55 : 1;
    this.say('sing', sm, h === 'patch' ? (0.024 + 0.022 * lit) * full * (0.92 + 0.08 * Math.sin(v.time * 31)) : 0, 1400 + 2600 * lit, 2000, 0, pan, h === 'patch' ? 0.09 : 0.2, t, ['triangle', 'sine', 'sine', 'sine'], [1, 1.498, 2.004, 2.245]);
    this.say('glass', 86, h === 'mirror' ? 0.02 * (0.85 + 0.15 * Math.sin(v.time * 13)) : 0, 9000, 2000, 0, pan, 0.1, t, ['sine', 'sine', 'sine'], [1, 1.004, 2.76]);
  }
  /** Dark fire against the hum: it rises as you push it home and weighs more the nearer it is to you. */
  private fire(v: EclipseView, t: number) {
    const c = v.clash; if (!c) { this.drop('fire', 0.2); return; }
    const at = clamp(c.at), near = 1 - at, push = clamp(c.push), rumble = 0.75 + 0.25 * this.grain;
    this.say('fire', 34 + 14 * at + 2 * push, (0.035 + 0.035 * near) * rumble * (c.big ? 1.15 : 1), 320 + 500 * near + 900 * push, 500 + 1500 * push + 500 * this.grain, (0.08 + 0.1 * near) * rumble, screenPan(c.x) * 0.6, 0.04, t, ['sawtooth', 'sawtooth'], [1, 1.503], 0.9);
  }
  private own(v: EclipseView, t: number) {
    const h = v.hero;
    if (h.shield) this.say('shield', 50, 0.035, 1000, 1700, 0.018, 0, 0.05, t, ['triangle', 'triangle', 'sine'], [1, 1.5, 2.005]); else this.drop('shield', 0.12);
    if (h.raise) this.say('raise', 69, 0.028 + 0.02 * clamp(v.dragon.lit), 2400, 3000, 0.025, 0, 0.12, t, ['triangle', 'triangle', 'sine'], [1, 1.498, 2.004]); else this.drop('raise', 0.15);
  }

  /** In the dark, while he is in the air: a very soft slow wing beat from where he is, louder the nearer. Helps to find him by ear. */
  private wings(v: EclipseView, t: number) {
    const d = v.dragon; if (!(v.gloom > 0.5) || d.stance !== 'air' || v.scene) { this.drop('wing', 0.3); return; }
    const beat = Math.max(0, Math.sin(v.time * 5)) ** 3, size = d.size ?? 1;
    this.say('wing', 38, 0, 400, 180 + 380 * beat, 0.07 * size * size * beat, clamp((d.px ?? 0) / 16, -0.8, 0.8), 0.06, t, WING_WAVE, WING_RATIO, 1.2);
  }

  onEvent(e: EclipseEvent, v: EclipseView) {
    this.view = v; if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry' || e.type === 'act' || e.type === 'scene') this.hush();
    if (!this.ready()) return;
    const head = screenPan(v.dragon.x) * 0.7;
    switch (e.type) {
      case 'lit': {
        const now = this.ctx.currentTime, at = Math.max(now, this.litAt + 0.09); // pieces that light together ring one after another
        this.climb = at - this.litAt < CLIMB ? Math.min(12, this.climb + 1) : 2; this.litAt = at; this.fx('lit', screenPan(e.x) * 0.6, this.climb, 1, at - now); break;
      }
      case 'dimmed': { const p = v.patches.find((q) => q.name === e.patch); this.fx('dimmed', p ? screenPan(p.x) * 0.6 : 0); break; }
      case 'mirror': this.fx(e.on ? 'mirrorOn' : 'mirrorOff', screenPan(v.mirrors.find((q) => q.id === e.id)?.x ?? 0)); break;
      case 'turn': this.fx('turn', screenPan(v.mirrors.find((q) => q.id === e.id)?.x ?? 0)); break;
      case 'swarm': this.fx('swarm', e.from === 'left' ? -0.75 : e.from === 'right' ? 0.75 : 0); break;
      case 'shade': this.fx('shade', screenPan(e.x)); break;
      case 'clash': this.fx('clash', head, 0, e.big ? 1.15 : 1); break;
      case 'push': this.fx('push', screenPan(v.clash?.x ?? 0) * 0.5, clamp(e.at)); break;
      case 'clashWon': this.fx('clashWon', screenPan(e.x) * 0.5); break;
      case 'warn': this.fx(e.what === 'breath' ? 'warnBreath' : e.what === 'swarm' ? 'warnSwarm' : 'warnRain', e.from === 'left' ? -0.75 : e.from === 'right' ? 0.75 : !e.from && e.what === 'breath' ? head * 0.6 : 0, clamp(e.seconds, 0.8, 3)); break;
      case 'leap': this.fx('leap', head * 0.6, e.to === 'air' || e.to === 'sun' ? 1 : e.to === 'top' ? 2 : 0); break;
      case 'pass': this.fx('pass', e.side === 'left' ? -0.8 : 0.8); break;
      case 'step': this.fx('step', 0, e.step); break;
      case 'mood': this.mood(e.mood, head); break;
      case 'slash': this.fx('slash', 0.3 * Math.cos(e.degrees * Math.PI / 180)); break;
      case 'mate': this.fx(e.lost > 0 ? 'mateLost' : 'mate', screenPan(v.hero.x) * 0.6); break;
      case 'flap': this.fx('flap', screenPan(v.hero.x) * 0.5); break;
      case 'scene': this.fx(e.what); break;
      case 'act': if (e.index) this.fx('act'); break;
      case 'lost': this.fx('lost'); this.breakOff(0.9); break;
      case 'retry': this.litAt = -99; this.fx('retry'); this.breakOff(0.3); break;
      case 'say': break;
      default: this.fx(e.type); // behind, bitten, clashLost, eyes, rain, blocked, hurt, raise, sunrise, won, pause, resume
    }
  }
  private mood(m: Mood, pan: number) { if (m === 'inhale' || m === 'breath' || m === 'startled' || m === 'friend') this.fx(m, pan); }

  // ── music
  /** Schedule the music that starts in the next `ahead` seconds. */
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return;
    const now = this.ctx!.currentTime;
    if (!this.epoch) {
      this.epoch = this.startMusic(); this.origin = -1;
      if (this.cut) { this.next = now + this.cut; this.step = 0; this.cut = 0; } else { this.next = now + 0.06; this.step = 0; }
    }
    if (this.next < now - this.dur) { const skip = Math.ceil((now + 0.02 - this.next) / this.dur); this.next += skip * this.dur; this.step += skip; } // after a stall
    for (; this.next < now + ahead; this.next += this.dur, this.step++) this.playStep(this.step, this.next);
  }
  private playStep(step: number, at: number) {
    const v = this.view, e = this.epoch!, want = sectionOf(v);
    // changes happen on the beat
    if (this.origin < 0 || (step % 4 === 0 && want !== this.section)) { this.section = want; this.origin = step; this.layer = layerOf(v?.dragon.lit ?? 0); this.dur = 15 / TEMPO[want]; }
    const n = step - this.origin, b = Math.floor(n / 16), s = n % 16, sec = this.section;
    // new instruments come in on a half bar, one at a time
    if (n % 8 === 0) { const to = layerOf(v?.dragon.lit ?? 0); this.layer = n ? this.layer + Math.sign(to - this.layer) : to; const g = MIX[sec] * (0.88 + 0.04 * this.layer); this.music.gain.setTargetAtTime(1.4 * g, at, 0.15); this.drums.gain.setTargetAtTime(DESK.drums * g, at, 0.15); }
    for (const x of score({ section: sec, bar: b, s, layer: this.layer })) this.play(x, at, e);
  }
}
