/**
 * The song of the road, pure: moment -> notes. It is the march of the guards (src/garzi/view/audio.ts) that has lost its light: the same rhythm in minor,
 * at the same speed, on almost nothing; every light set free brings an instrument back, and at the gate it is the march itself, in major.
 * Three colours: glass; steel wires over the wooden beat of a mill; the thief with his clown's bass. In a mini-arena the recruit tries the tune of his master.
 */
import { bar } from '../../act/view/audio.ts';
import { BPM as GUARDS_BPM, CHORDS as GUARDS, TUNES } from '../../garzi/view/audio.ts';
import type { Kind } from '../../garzi/types.ts';
import { CAST, LIGHT } from '../tuning.ts';
import type { Part, RoadView } from '../types.ts';

export const BPM = GUARDS_BPM;
/** Feet of the hero per second of the game: eighths of the song. Foot k is down at time k / FEET. */
export const FEET = BPM / 30;
/** Semitones from G major: every stretch a step higher, the gate at home; from there the first guard is one dominant away. */
export const LIFT = [-5, -3, -2] as const, HOME = 0;
export interface Chord { root: number; notes: readonly number[] }
const [Em, C, G, D, , , Am] = GUARDS.own as readonly Chord[];
const bars = (...b: string[]) => b.map(bar);
type Bars = ReturnType<typeof bars>;
/** The march in the dark. */
const VERSE = bars('E4.3 E4.1 G4.4 B4.6 G4.2', 'E4.3 E4.1 G4.4 C5.6 B4.2', 'D5.3 D5.1 B4.4 G4.6 B4.2', 'A4.4 D5.4 A4.6 -.2', 'G4.3 G4.1 B4.4 E5.6 D5.2', 'C5.3 C5.1 E5.4 G5.6 E5.2', 'E5.2 D5.2 C5.4 A4.4 C5.4', 'D5.4 F#5.4 A5.4 -.4');
/** Freed light: long notes that rise. */
const RISE = bars('G4.6 E4.2 G4.4 C5.4', 'D5.8 C5.4 A4.4', 'B4.6 G4.2 B4.4 D5.4', 'E5.8 D5.4 B4.4', 'E5.6 D5.2 C5.4 E5.4', 'F#5.8 E5.4 D5.4', 'G5.6 F#5.2 G5.4 D5.4', 'A4.4 D5.4 F#5.4 A5.4');
/** On tiptoe, with a wink in semitones. */
const THIEF = bars('B4.2 E5.2 -.2 E5.1 F#5.1 G5.2 E5.2 B4.4', 'C5.2 E5.2 -.2 D#5.1 E5.1 G5.2 E5.2 C5.4', 'B4.2 D5.2 -.2 C#5.1 D5.1 G5.2 D5.2 B4.4', 'A4.1 B4.1 C5.1 C#5.1 D5.2 F#5.2 A5.2 F#5.2 D5.4',
  'B4.2 E5.2 -.2 D#5.1 E5.1 B5.2 G5.2 E5.4', 'G5.2 E5.2 -.2 D#5.1 E5.1 C5.2 E5.2 G5.4', 'A5.2 E5.2 C5.2 E5.2 A4.2 C5.2 E5.4', 'F#5.1 -.1 F#5.1 -.1 E5.1 -.1 D5.1 -.1 A4.2 B4.2 C5.2 C#5.2');
/** At the gate: beginning and end of the march of the guards. */
const MARCH = [0, 1, 6, 7].map((i) => TUNES.THEME[i]), CHEER = bar('G4.1 B4.1 D5.1 G5.5 E5.2 F#5.2 G5.4'), CALM = bars('G4.3 G4.1 B4.4 D5.8', 'B4.3 B4.1 A4.4 G4.8', 'E4.3 E4.1 G4.4 C5.8', 'B4.3 C5.1 A4.12');
export const SONG = { VERSE, RISE, THIEF, MARCH };
export const CHORDS = { verse: [Em, C, G, D, Em, C, Am, D], rise: [C, D, G, Em, C, D, G, D], march: [G, Am, D, G], calm: [G, Em, C, D], lost: [C, G, Am, D] } as const;

export type Section = 'calm' | 'run' | 'free' | 'fight' | 'cheer' | 'home' | 'lost';
export interface Step {
  section: Section; part: Part; /** bars since the section began */ bar: number; /** sixteenth 0..15 */ s: number; /** 0..4: instruments the light has brought back on this stretch */ layer: number;
  /** The recruit who stands there. */ who: Kind | null; /** he can be struck: clap along */ open: boolean;
}
export type Lane = 'kick' | 'snare' | 'brush' | 'clap' | 'hat' | 'tom' | 'timp' | 'crash' | 'mill' | 'bass' | 'tuba' | 'pad' | 'choir' | 'pah' | 'pluck' | 'chime' | 'glass' | 'wire' | 'reed' | 'honk' | 'fiddle' | 'brass' | 'second' | 'soft';
export const DRUMS: ReadonlySet<Lane> = new Set<Lane>(['kick', 'snare', 'brush', 'clap', 'hat', 'tom', 'timp', 'crash', 'mill']);
export interface Note { v: Lane; m: number; /** sixteenths */ len: number; g: number }
/** The chord note at least a third under `m`: a second voice that is never wrong. */
function under(m: number, c: Chord) { for (let n = m - 3; ; n--) if (c.notes.some((x) => (x - n) % 12 === 0)) return n; }

/** The harmony under this moment. */
export function chordOf(section: Section, bar: number): Chord {
  switch (section) {
    case 'run': return bar % 16 < 8 ? CHORDS.verse[bar % 8] : CHORDS.rise[bar % 8];
    case 'free': return CHORDS.rise[(bar + 4) % 8]; case 'fight': return CHORDS.verse[bar % 8];
    case 'cheer': return bar ? D : G; case 'home': return bar < 4 ? CHORDS.march[bar] : bar < 8 ? G : CHORDS.calm[bar % 4];
    case 'lost': return CHORDS.lost[bar % 4]; default: return CHORDS.calm[bar % 4];
  }
}

export function score(st: Step): Note[] {
  const { section: sec, part, s, layer: L } = st, out: Note[] = [], add = (v: Lane, m = 0, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const ch = chordOf(sec, st.bar), [x, y, z] = ch.notes, beat = s % 4 === 0, eighth = s % 2 === 0, off = s % 4 === 2, back = s === 4 || s === 12, half = s % 8 === 0;
  const pad = (g: number, v: Lane = 'pad') => { if (s === 0) for (const n of ch.notes) add(v, n, 16, g); }, find = (b: Bars, i: number) => b[i % b.length].get(s);
  if (sec === 'run' || sec === 'free') {
    const free = sec === 'free', b = free ? st.bar + 4 : st.bar % 8, rise = free || st.bar % 16 > 7, last = b % 8 === 7;
    if (part === 0) { // glass: one plucked figure in the dark, then a music box, a heart, a tune
      const fig = { 0: x + 12, 6: z + 12, 12: y + 12 }[s], fill = { 2: y + 12, 8: x + 24, 10: z + 12 }[s]; if (fig) add('pluck', fig, 1, s ? 0.75 : 0.95); if (fill && L > 1) add('pluck', fill, 1, 0.5);
      if (s === 0) add('bass', ch.root, L ? 6 : 10, L ? 0.8 : 0.55); if (L && s === 10) add('bass', ch.root + 7, 3, 0.6);
      if (L && eighth && (s > 7 || L > 2)) add('chime', [x, y, z, y, x + 12, z, y, z][s >> 1] + 24, 2, s > 7 ? 0.5 : 0.35);
      if (L > 1) { if (half) add('kick', 0, 1, 0.75); if (off) add('hat', 0, 1, 0.7); } if (L > 2) { pad(0.9); if (back) add('brush', 0, 1, 1); if (s === 14) add('kick', 0, 1, 0.45); }
      if (L > 3) { if (s === 4 || s === 12) add('kick', 0, 1, 0.55); if (!eighth) add('hat', 0, 1, 0.35); if (s === 0 && b === 0) add('crash', 0, 1, 0.6); }
      const n = find(rise ? RISE : VERSE, b); if (n && (L > 2 || (L === 2 && b % 4 < 2))) { add('glass', n.m + 12, n.len, 0.85); if (L > 2) add('soft', n.m, n.len, 0.8); if (L > 3) { add('second', under(n.m, ch), n.len, 0.7); add('pluck', n.m, n.len, 0.7); } }
    } else if (part === 1) { // a mill that turns, wires that ring
      const m = [2, 0, 0, 1, 0, 0, 1, 0, 2, 0, 1, 0, 0, 1, 0, L > 2 ? 1 : 0][s]; if (m) add('mill', m - 1, 1, m > 1 ? 1 : 0.65);
      if (half || (L > 1 && s === 6) || (L > 3 && s === 14)) add('kick', 0, 1, half ? 1 : 0.6); if (L > 2 && back) add('snare', 0, 1, 0.9); if (L && off) add('hat', 0, 1, 0.9); if (L > 3 && !eighth) add('hat', 0, 1, 0.4);
      if (s === 0 || s === 6 || s === 8 || (L > 1 && s === 14)) add('bass', ch.root + (s === 8 ? 7 : s ? 12 : 0), s ? 1.6 : 3, s ? 0.7 : 1);
      const w = [x, 0, z, 0, x + 12, 0, z, y, 0, x + 12, 0, z, y, 0, z, 0][s]; if (w) add('wire', w + 12, 1.5, s % 4 ? 0.42 : 0.6); if (L) pad(0.9); if (L > 3) pad(0.8, 'choir');
      if (s === 0 && b === 0 && L > 1) add('crash', 0, 1, 0.7); if (last && L > 2 && s > 11) add('snare', 0, 1, 0.3 + (s - 12) * 0.18);
      const n = find(rise ? RISE : VERSE, b); if (n && L > 1) { add('wire', n.m + 12, n.len, 1.15); add('soft', n.m, n.len, 0.7); if (L > 2) add('second', under(n.m, ch), n.len, 0.8); if (L > 3) add('fiddle', n.m, n.len, 0.7); }
    } else { // oom-pah behind the one who runs away
      const song = !free && st.bar % 16 < 8, top = free || L > 2; if (s === 0) add('tuba', ch.root, 2.2, 1.1); else if (s === 8) add('tuba', ch.root + (ch.root > 40 ? -5 : 7), 2.2, 1); else if (!free && s === 14 && b % 2) add('honk', ch.root + 11, 0.9, 0.8); else if (!free && s === 15 && b % 2) add('honk', ch.root + 12, 0.9, 0.9);
      if (back || (off && L > 1)) for (const n of ch.notes) add('pah', n, 1.2, back ? 0.95 : 0.5); if (free ? beat : half) add('kick', 0, 1, 1); if (back) add('snare', 0, 1, L ? 0.95 : 0.6); if (off || (L && eighth)) add('hat', 0, 1, off ? 1 : 0.5); if (!free && (s === 3 || s === 11)) add('mill', 1, 1, 0.7);
      if (L > 1 || free) { if (s === 14) add('kick', 0, 1, 0.6); pad(0.9); } if (top) pad(0.9, 'choir'); if (s === 0 && b % 8 === (free ? 4 : 0)) add('crash', 0, 1, free ? 1 : 0.7); if (last && s > 11) add('snare', 0, 1, 0.3 + (s - 12) * 0.18);
      const n = song ? find(THIEF, b) : find(rise ? RISE : VERSE, b);
      if (n) { if (song) { add('reed', n.m, Math.min(n.len, 1.6), 1.1); if (L > 1) add('pluck', n.m + 12, 1, 0.55); } else if (free) { add('brass', n.m, n.len, 1); add('second', under(n.m, ch), n.len, 0.9); add('chime', n.m + (n.m > 74 ? 12 : 24), n.len, 0.7); add('fiddle', n.m, n.len, 0.5); } else { add('reed', n.m - 12, n.len, 0.8); add('fiddle', n.m, n.len, 0.75); if (L > 1) add('second', under(n.m, ch), n.len, 0.8); } }
    }
  } else if (sec === 'fight') { // drums, a pulse in the ground, and somebody who practises
    const b = st.bar % 8, w = st.who; if (st.bar === 0 && s === 0) add('crash', 0, 1, 1);
    if (s === 0 || s === 6 || (part > 0 && s === 10)) add('kick', 0, 1, s ? 0.75 : 1.1); if (s === 0) add('timp', ch.root < 40 ? ch.root : ch.root - 12); if (s === 3 || s === 11 || s === 14) add('tom', s === 14 ? 45 : 40, 1, s === 14 ? 0.7 : 0.9); if (back) add('snare', 0, 1, part ? 1 : 0.8); if (off || part > 1) add('hat', 0, 1, off ? 0.9 : 0.4); if (part === 1 && (s === 0 || s === 3 || s === 6)) add('mill', s ? 0 : 1, 1, 0.8);
    if (eighth) add('bass', ch.root + (s === 14 ? 12 : 0), 1.3, half ? 0.95 : 0.55); pad(0.9); if (st.open && beat) add('clap', 0, 1, 1.1); if (b % 4 === 3 && s > 11) add('snare', 0, 1, 0.25 + (s - 12) * 0.16);
    if (w && b % 2 === 0) { const n = TUNES[w][b].get(s); if (n) { if (w === 'hammer') { add('tuba', n.m, n.len, 0.9); add('reed', n.m + 12, n.len, 0.6); } else if (w === 'bow') add('fiddle', n.m, n.len, 0.7); else { add('pluck', n.m, n.len, 0.9); if (n.len > 1) add('chime', n.m + 12, n.len, 0.6); } } }
    if (b % 2 && half) add('brass', ch.notes[s ? 1 : 2], s ? 3 : 6, 0.5);
  } else if (sec === 'cheer') { // one phrase; then a drum roll in the next key for as long as it takes
    if (st.bar === 0) {
      if (s === 0) { add('crash'); add('tuba', ch.root, 6, 1); for (const n of ch.notes) add('choir', n, 12, 1.1); } if (beat) add('kick', 0, 1, 1); if (back) add('clap', 0, 1, 1); if (s === 8) add('tuba', ch.root + 7, 5, 0.9);
      const n = CHEER.get(s); if (n) { add('brass', n.m, n.len, 1); add('second', under(n.m, ch), n.len, 0.9); add('chime', n.m + 12, n.len, 0.8); }
    } else { if (s === 0) for (const n of ch.notes) add('pad', n, 16, 1.1); if (beat) { add('tuba', ch.root, 1.5, 0.8); add('pluck', [x, y, z, x + 12][s >> 2] + 12, 2, 0.9); } if (eighth) add('tom', 38 + s / 2, 1, 0.6); if (s > 7) add('snare', 0, 1, 0.15 + (s - 8) * 0.05); }
  } else if (sec === 'home' && st.bar < 4) { // the whole band under a lit sky
    const n = MARCH[st.bar].get(s), end = st.bar === 3; if (s === 0) { pad(1.1); pad(1.1, 'choir'); if (st.bar % 2 === 0) add('crash', 0, 1, 0.9); }
    if (end ? half : beat) add('kick'); if (back && !(end && s > 4)) { add('snare', 0); add('clap', 0, 1, 0.7); } if (off) add('hat', 0); if (s === 0) add('tuba', ch.root, 4, 1); else if (s === 8) add('tuba', ch.root + (ch.root > 40 ? -5 : 7), 4, 0.9); if (off && !end) for (const m of ch.notes) add('pah', m, 1.2, 0.6);
    if (n) { add('brass', n.m, n.len, 1); add('second', under(n.m, ch), n.len, 0.9); add('chime', n.m + 24, n.len, 0.7); add('fiddle', n.m, n.len, 0.5); add('glass', n.m + 12, n.len, 0.5); } if (eighth && !end) add('chime', [x, z, y, z, x + 12, z, y, z][s >> 1] + 24, 1, 0.3);
  } else if (sec === 'home' && st.bar < 8) { // the big calm chord: from the ground up, and it rings
    if (st.bar === 4) {
      if (s === 0) { add('timp', 43, 1, 1); add('crash', 0, 1, 0.6); add('tuba', 43, 30, 0.8); for (const n of [55, 62, 67, 71]) add('choir', n - 12 < 45 ? n : n - 12, 52, 1); for (const n of [43, 50, 55, 59, 62, 69]) add('pad', n, 56, 1.4); add('brass', 67, 20, 0.7); add('second', 62, 20, 0.8); }
      if (eighth) add('chime', [67, 74, 79, 83, 86, 91, 93, 95][s >> 1], 10, 0.85 - s * 0.02);
    } else if (st.bar === 5 && s % 4 === 0) add('glass', [83, 81, 79, 74][s >> 2], 6, 0.7); else if (st.bar === 6 && s === 0) add('glass', 79, 16, 0.7);
  } else if (sec === 'lost') { // warm, ends upwards
    if (s === 0) add('bass', ch.root, 7, 0.8); pad(1.1); if (beat) add('soft', [x, y, z, y][s >> 2], 4, 0.8); if (s === 12) add('glass', z + 24, 4, 0.6);
  } else { // before the road, or behind the last card: a music box
    if (s === 0) add('bass', ch.root, 7, 0.7); if (s === 8) add('bass', ch.root + 7, 5, 0.5); pad(1); if (eighth) add('pluck', [x, z, y, z, x + 12, z, y, z][s >> 1] + (s === 8 ? 0 : 12), 1, 0.5);
    const n = st.bar % 8 > 3 ? find(CALM, st.bar) : undefined; if (n) { add('chime', n.m + 12, n.len, 0.9); add('soft', n.m, n.len, 0.6); }
  }
  return out;
}

/** The last recruit of this mini-arena has been thrown over the wall. */
const done = (v: RoadView) => { for (const r of v.recruits) if (r.act === 'beaten' && r.id % 100 === CAST[v.part].length) return true; return false; };
/** Which part of the song belongs to this moment. */
export function sectionOf(v: RoadView | null): Section {
  if (!v || !v.now) return 'calm'; if (v.state === 'lost') return 'lost'; if (v.state === 'won' || v.at === 'gate') return 'home';
  if (v.at === 'cheer' || (v.at === 'fight' && done(v))) return 'cheer'; if (v.at === 'fight') return 'fight';
  if (v.part === 2 && v.light > 0.999) return 'free'; // the thief is down, the lantern is his again
  return 'run';
}
/** 0..4 from the light set free on this stretch (what is in the sword now, less what was in it at its beginning): every step of it brings something back. */
export function layerOf(gained: number, part: Part) { const all = (part < 2 ? LIGHT[part as 0 | 1] : 1) - (part ? LIGHT[part - 1] : 0), n = part === 2 ? 3 : 4; return Math.max(0, Math.min(4, Math.floor(n * gained / all + 0.02))) + (part === 2 ? 1 : 0); }
/** The n-th lamp in a row: up through the notes of the chord for two octaves, then back down, always inside the harmony. */
export function lampNote(chord: Chord, n: number, lift: number) {
  const low = 76, all: number[] = []; for (let m = low; all.length < 7; m++) if (chord.notes.some((x) => (m - x) % 12 === 0)) all.push(m); const i = n % 12; return all[i < 7 ? i : 12 - i] + lift;
}
/** Time of the next small beat (a third of an eighth) for something that happens at `t`, at most 80 ms later. */
export function onGrid(t: number, beat: number, sixteenth: number) { const g = sixteenth * 2 / 3, at = beat + Math.ceil((t - beat) / g - 1e-6) * g; return Math.min(at, t + 0.08); }
