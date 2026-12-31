/**
 * The song of the bridge at sunset, pure: moment -> notes. Its theme is the one of the fight with the dragon (src/solar/view/audio.ts: a leap of a fifth and a walk down), at the speed
 * at which that fight begins, so the way there and the fight are one piece: on the first two stretches it shines in major, on plucked strings and horns; on the third the great dragon
 * is there, it is in minor, and the low brass has it before the trumpets of the fight take it over. Every light set free brings an instrument in.
 */
import { bar, BPM as FIGHT_BPM } from '../../solar/view/audio.ts';
import type { Kind } from '../../garzi/types.ts';
import { CAST, LIGHT } from '../tuning.ts';
import type { Part, RoadView } from '../types.ts';

/** As the first round of the fight with the dragon; level 4's road has 124. */
export const BPM = FIGHT_BPM[0];
/** Feet of the hero per second of the game: eighths of the song. Foot k is down at time k / FEET. The figure of the hero has to run at this rate, too. */
export const FEET = BPM / 30;
/** Semitones from D: every stretch climbs, the last one and the gate stand in the key of the fight. */
export const LIFT = [-4, -2, 0] as const, HOME = 0;
export interface Chord { root: number; notes: readonly number[]; /** in minor: what rings over it leaves the bright third out */ dark?: boolean }
type Bars = ReturnType<typeof bars>;
const bars = (...b: string[]) => b.map(bar), chord = (root: number, notes: readonly number[], dark = false): Chord => ({ root, notes, dark });
const D = chord(38, [57, 62, 66]), G = chord(43, [55, 59, 62]), Bm = chord(35, [54, 59, 62]), Em = chord(40, [55, 59, 64]), A = chord(33, [57, 61, 64]);
const Dm = chord(38, [57, 62, 65], true), Bb = chord(34, [58, 62, 65], true), C = chord(36, [55, 60, 64], true), Gm = chord(43, [55, 58, 62], true), F = chord(41, [57, 60, 65], true), Am = chord(33, [57, 61, 64], true);
/** The theme in the sun: the first half is what the fight plays while the epic blow is ready. */
const VERSE = bars('D4.3 A4.5 G4.2 F#4.2 G4.2 A4.2', 'B4.3 D5.5 C#5.2 B4.2 A4.2 B4.2', 'A4.3 E5.5 D5.2 C#5.2 D5.2 E5.2', 'F#5.6 E5.2 D5.4 A4.4', 'B4.3 F#5.5 E5.2 D5.2 C#5.2 D5.2', 'B4.3 D5.5 G5.2 F#5.2 E5.2 D5.2', 'E5.3 B4.3 E5.2 G5.4 F#5.2 E5.2', 'C#5.6 E5.2 A5.4 -.4');
/** Freed light: long notes that rise. */
const RISE = bars('B4.6 D5.2 G5.6 F#5.2', 'E5.8 C#5.4 E5.4', 'F#5.6 D5.2 F#5.4 B5.4', 'A5.8 F#5.4 D5.4', 'G5.6 B4.2 D5.4 G5.4', 'E5.6 G5.2 B5.4 G5.4', 'A5.6 G5.2 E5.4 C#5.4', 'C#5.4 E5.4 A5.8');
/** The theme of the dragon itself, and what the low brass plays before it. */
const HOOK = bars('D4.3 A4.5 G4.2 F4.2 G4.2 A4.2', 'E4.3 C4.3 E4.2 G4.8', 'D4.3 A#4.5 A4.2 G4.2 A4.2 A#4.2', 'A4.3 G4.3 E4.2 C#4.6 -.2', 'D4.3 A4.5 G4.2 F4.2 G4.2 A4.2', 'D5.3 A#4.3 A4.2 G4.4 A#4.4', 'A#4.2 C5.2 D5.4 F5.4 D5.4', 'C#5.6 A4.2 E5.4 -.4');
const RIFF = bars('D3.3 D3.3 F3.2 G3.3 F3.3 C3.2', 'D3.3 D3.3 F3.2 A3.3 G3.3 F3.2', 'A#2.3 A#2.3 D3.2 F3.3 D3.3 A#2.2', 'C3.3 C3.3 E3.2 G3.4 A3.4', 'D3.3 D3.3 F3.2 G3.3 F3.3 C3.2', 'D3.3 D3.3 F3.2 A3.3 G3.3 F3.2', 'G2.3 G2.3 A#2.2 D3.3 A#2.3 G2.2', 'A2.3 A2.3 C#3.2 E3.4 G3.4');
const CHEER = bar('D4.1 F#4.1 A4.1 D5.5 B4.2 C#5.2 D5.4'), CALM = bars('D4.3 A4.5 G4.2 F#4.6', 'F#4.3 D5.5 C#5.2 B4.6', 'G4.3 B4.5 A4.2 G4.6', 'A4.3 E4.5 G4.2 C#5.6');
export const SONG = { VERSE, RISE, HOOK, RIFF };
export const CHORDS = { verse: [D, G, A, D, Bm, G, Em, A], rise: [G, A, Bm, D, G, Em, A, A], hook: [Dm, C, Bb, Am, Dm, Gm, Bb, Am], riff: [Dm, Dm, Bb, C, Dm, Dm, Gm, Am], calm: [D, Bm, G, A], lost: [Bb, F, Gm, F] } as const;

export type Section = 'calm' | 'run' | 'free' | 'fight' | 'cheer' | 'home' | 'lost';
export interface Step {
  section: Section; part: Part; /** bars since the section began */ bar: number; /** sixteenth 0..15 */ s: number; /** 0..4: instruments the light has brought in on this stretch */ layer: number;
  /** The recruit who stands there. */ who: Kind | null; /** he can be struck: clap along */ open: boolean;
}
export type Lane = 'kick' | 'snare' | 'clap' | 'hat' | 'ring' | 'taiko' | 'crash' | 'riser' | 'bass' | 'tuba' | 'riff' | 'pad' | 'choir' | 'string' | 'stab' | 'pluck' | 'chime' | 'horn' | 'brass' | 'second' | 'soft';
export const DRUMS: ReadonlySet<Lane> = new Set<Lane>(['kick', 'snare', 'clap', 'hat', 'ring', 'taiko', 'crash', 'riser']);
const COLOUR: ReadonlySet<Lane> = new Set<Lane>(['string', 'stab', 'pluck', 'chime']);
export interface Note { v: Lane; m: number; /** sixteenths */ len: number; g: number }
/** The chord note at least a third under `m`: a second voice that is never wrong. */
function under(m: number, c: Chord) { for (let n = m - 3; ; n--) if (c.notes.some((x) => (x - n) % 12 === 0)) return n; }

/** The harmony under this moment. */
export function chordOf(section: Section, bar: number, part: Part = 0): Chord {
  const b = bar % 8;
  switch (section) {
    case 'run': return part === 2 ? (bar % 16 < 8 ? CHORDS.riff : CHORDS.hook)[b] : (bar % 16 < 8 ? CHORDS.verse : CHORDS.rise)[b];
    case 'free': return CHORDS.verse[b]; case 'fight': return CHORDS.hook[b]; case 'cheer': return bar ? A : D;
    case 'home': return bar < 4 ? CHORDS.verse[bar] : bar < 8 ? D : CHORDS.calm[bar % 4]; case 'lost': return CHORDS.lost[bar % 4]; default: return CHORDS.calm[bar % 4];
  }
}

export function score(st: Step): Note[] {
  const { section: sec, part, s, layer: L } = st, out: Note[] = [], add = (v: Lane, m = 0, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const ch = chordOf(sec, st.bar, part), [x, y, z] = ch.notes, beat = s % 4 === 0, eighth = s % 2 === 0, off = s % 4 === 2, back = s === 4 || s === 12, half = s % 8 === 0, b = st.bar % 8, last = b === 7;
  const pad = (g: number, v: Lane = 'pad') => { if (s === 0) for (const n of ch.notes) add(v, n, 16, g); }, find = (t: Bars, i: number) => { const n = t[i % t.length].get(s); if (n) tune = n.m; return n; };
  let tune = 0;
  /** Strings that bounce, as in the fight; the harp of the bridge, 3+3+2. */
  const strings = (g: number, fine: boolean) => { if (eighth || fine) add('string', [x, x, z, x, y, x, z, y][(fine ? s : s >> 1) % 8] + 12, 1, g * (beat ? 1.15 : eighth ? 0.9 : 0.6)); };
  const harp = (g: number, full: boolean) => { const i = [0, 3, 6, 8, 11, 14].indexOf(s), n = [x, z, x + 12, y, z, y + 12][i]; if (i >= 0) add('pluck', n + 12, 1.5, g * (s ? 0.8 : 1)); else if (full && eighth) add('pluck', z + 12, 1, g * 0.4); };
  const gallop = (g: number) => { if (s % 4 !== 1) add('bass', ch.root + (s === 14 ? 7 : s % 4 === 3 ? 12 : 0), beat ? 1.7 : 0.95, g * (beat ? 1 : 0.7)); }, roll = () => { if (last && s > 11) add('snare', 0, 1, 0.3 + (s - 12) * 0.18); };
  const skins = (g: number, more: boolean) => { if (s === 0 || s === 3 || s === 6 || (more && s === 11)) add('taiko', s === 6 ? 45 : s ? 38 : 43, 1, g); };
  if (sec === 'free' || (sec === 'run' && part < 2)) {
    const free = sec === 'free', rise = !free && st.bar % 16 > 7, n = find(rise ? RISE : VERSE, b);
    if (free) { // the light is his again: the whole band runs with him
      if (beat || s === 14) add('kick', 0, 1, beat ? 1 : 0.7); if (back) { add('snare'); add('clap', 0, 1, 0.7); } if (off) add('ring'); else if (eighth) add('hat', 0, 1, 0.6); skins(0.7, false); gallop(1); strings(0.8, true); pad(0.9); pad(0.9, 'choir'); if (s === 0 && b % 4 === 0) add('crash', 0, 1, b ? 0.7 : 1); roll();
      if (n) { add('brass', n.m, n.len, 1); add('second', under(n.m, ch), n.len, 0.9); add('chime', n.m + 12, n.len, 0.8); }
    } else if (part === 0) { // over the clouds: a harp, a light foot; then bows, a horn, trumpets
      harp(0.95, L > 1); if (half || (L > 1 && beat) || (L > 2 && s === 14)) add('kick', 0, 1, half ? 0.95 : beat ? 0.7 : 0.55); if (off) add('hat', 0, 1, L ? 1 : 0.7); else if (L && eighth) add('hat', 0, 1, 0.5);
      if (s === 0 || s === 6 || (L && s === 10)) add('bass', ch.root + (s === 6 ? 12 : s ? 7 : 0), s ? 2 : 4, s ? 0.65 : 0.95); if (L) strings(0.7, L > 3); if (L > 1) { pad(0.9); if (back) add('snare', 0, 1, L > 2 ? 0.9 : 0.55); if (s === 0 && b === 0) add('crash', 0, 1, 0.6); } if (L > 2) roll(); if (L > 3) pad(0.7, 'choir');
      if (n && (L || b % 4 < 2)) { add('horn', n.m, n.len, L ? 0.9 : 0.7); if (L > 1) add('chime', n.m + 12, n.len, 0.55); if (L > 2) add('second', under(n.m, ch), n.len, 0.7); if (L > 3) add('brass', n.m, n.len, 0.6); }
    } else { // the city of the sun: all bells of its towers, a kit that drives
      if (beat || (L > 1 && s === 14) || (L > 3 && s === 7)) add('kick', 0, 1, beat ? 1 : 0.65); if (back) add('snare', 0, 1, L ? 0.95 : 0.6); if (L > 2 && off) add('ring', 0, 1, 0.8); else if (eighth) add('hat', 0, 1, off ? 1 : 0.5); if (L > 1) skins(0.55, false);
      gallop(L ? 0.9 : 0.75); harp(0.6, false); if (eighth && s > 7) add('chime', [x, z, y, z, x + 12, z, y, z][s >> 1] + 24, 1.5, beat ? 0.6 : 0.45); if (L) strings(L > 1 ? 0.75 : 0.5, L > 3); pad(0.9); if (L > 3) pad(0.9, 'choir'); if (s === 0 && b === 0) add('crash', 0, 1, L > 1 ? 0.8 : 0.5); if (L > 1) roll();
      if (L > 2 && b % 2 && (s === 0 || s === 3 || s === 6)) for (const m of ch.notes) add('stab', m, 1.4, 0.9);
      if (n) { add('horn', n.m, n.len, 0.9); if (L > 1) add('second', under(n.m, ch), n.len, 0.8); if (L > 2) add('brass', n.m, n.len, 0.85); }
    }
  } else if (sec === 'run') { // the great dragon flies ahead: big skins and low brass, his own theme below; the light puts a trumpet over it
    const hook = st.bar % 16 > 7, n = find(hook ? HOOK : RIFF, b);
    if (beat || (L > 1 && s === 14) || (L > 3 && (s === 3 || s === 11))) add('kick', 0, 1, beat ? 1 : 0.7); if (back) { add('snare', 0, 1, 0.95); if (L > 2) add('clap', 0, 1, 0.7); } if (L > 2 && off) add('ring', 0, 1, 0.8); else if (eighth || L > 2) add('hat', 0, 1, off ? 1 : eighth ? 0.6 : 0.35);
    skins(0.85, true); if (s === 0 && b === 0) add('crash', 0, 1, 1); if (last && s === 0 && L > 1) add('riser', 0, 16, 0.7); roll(); gallop(0.75); pad(0.9); strings(0.85, L > 3); if (L > 2) pad(0.8, 'choir'); if (hook && b % 2 && L > 1 && (s === 0 || s === 3 || s === 6)) for (const m of ch.notes) add('stab', m, 1.4);
    if (n) { if (hook) { add('riff', n.m - 12, n.len, 1); add('horn', n.m, n.len, 0.75); if (L > 2) { add('brass', n.m, n.len, 0.6); add('second', under(n.m, ch), n.len, 0.7); } } else add('riff', n.m, n.len, 1.1); }
    if (!hook && b % 2 && s > 7 && eighth && L > 1) add('chime', [y, z, x + 12, z][(s - 8) >> 1] + 12, 2, 0.8); // a glint of sun answers
  } else if (sec === 'fight') { // skins, a pulse in the ground, and somebody who practises the tune of his master
    const w = st.who; if (st.bar === 0 && s === 0) add('crash');
    if (s === 0 || s === 6 || (part > 0 && s === 10)) add('kick', 0, 1, s ? 0.75 : 1.1); skins(0.95, part > 0); if (back) add('snare', 0, 1, part ? 1 : 0.8); if (off || part > 1) add('hat', 0, 1, off ? 0.9 : 0.4); if (b % 4 === 3 && s > 11) add('snare', 0, 1, 0.25 + (s - 12) * 0.16); if (st.open && beat) add('clap', 0, 1, 1.1);
    if (eighth) add('bass', ch.root + (s === 14 ? 12 : 0), 1.3, half ? 0.95 : 0.55); pad(0.9); if (part) strings(0.5, false);
    if (w && b % 2 === 0) { const n = find(HOOK, b); if (n) { if (w === 'hammer') { add('tuba', n.m - 24, n.len, 1); if (n.len > 2) add('chime', n.m, n.len, 0.8); } else if (w === 'bow') add('horn', n.m, n.len, 0.8); else { add('pluck', n.m, n.len, 0.95); if (n.len > 1) add('chime', n.m + 12, n.len, 0.5); } } }
    if (b % 2 && half) for (const m of ch.notes) add('stab', m, s ? 2 : 4, 0.9);
  } else if (sec === 'cheer') { // one phrase; then a drum roll in the next key for as long as it takes
    if (st.bar === 0) {
      if (s === 0) { add('crash'); add('tuba', ch.root, 6, 1); pad(1.1, 'choir'); } if (beat) add('kick'); if (back) add('clap'); if (s === 8) add('tuba', ch.root + 7, 5, 0.9);
      const n = CHEER.get(s); if (n) { add('brass', n.m, n.len, 1); add('second', under(n.m, ch), n.len, 0.9); add('chime', n.m + 12, n.len, 0.8); }
    } else { pad(1.1); if (beat) { add('bass', ch.root + 12, 1.5, 0.8); add('pluck', [x, y, z, x + 12][s >> 2] + 12, 2, 0.9); } if (eighth) add('taiko', 38 + s / 2, 1, 0.6); if (s > 7) add('snare', 0, 1, 0.15 + (s - 8) * 0.05); }
  } else if (sec === 'home' && st.bar < 4) { // the gate: the whole band, his theme in the sun
    const n = find(VERSE, st.bar), end = st.bar === 3; pad(1); pad(1, 'choir'); if (s === 0 && st.bar % 2 === 0) add('crash', 0, 1, 0.9); if (end ? half : beat) add('kick'); if (back && !(end && s > 4)) { add('snare'); add('clap', 0, 1, 0.7); } if (off) add('ring'); if (!end) skins(0.8, true); if (s === 0 || s === 8) add('tuba', ch.root + (s && ch.root < 40 ? 7 : 0), 4, 1); if (!end) strings(0.7, true);
    if (n) { add('brass', n.m, n.len, 1); add('second', under(n.m, ch), n.len, 0.9); add('chime', n.m + 12, n.len, 0.8); add('horn', n.m, n.len, 0.6); }
  } else if (sec === 'home' && st.bar < 8) { // the big calm chord, from the ground up; at its end the skins of the fight, far away
    if (st.bar === 4) {
      if (s === 0) { add('taiko', 38, 1, 1); add('crash', 0, 1, 0.6); add('tuba', 38, 30, 0.8); for (const n of [50, 57, 62, 66]) add('choir', n, 52, 1); for (const n of [38, 45, 50, 57, 62, 64]) add('pad', n, 56, 1.3); add('horn', 62, 20, 0.8); add('second', 57, 20, 0.8); }
      if (eighth) add('chime', [62, 69, 74, 78, 81, 86, 88, 90][s >> 1], 10, 0.85 - s * 0.02);
    } else if (st.bar === 5 && beat) add('horn', [66, 69, 74, 69][s >> 2], 4, 0.6); else if (st.bar > 5 && (s === 0 || s === 6 || s === 8)) add('taiko', s === 6 ? 43 : 38, 1, 0.6);
  } else if (sec === 'lost') { // warm, ends upwards
    if (s === 0) add('bass', ch.root, 7, 0.8); pad(1.1); if (beat) add('soft', [x, y, z, y][s >> 2], 4, 0.8); if (s === 12) add('chime', z + 24, 4, 0.6);
  } else { // before the road, or behind the last card: harp and horn
    if (s === 0) add('bass', ch.root, 7, 0.7); if (s === 8) add('bass', ch.root + 7, 5, 0.5); pad(1); if (eighth) add('pluck', [x, z, y, z, x + 12, z, y, z][s >> 1] + (s === 8 ? 0 : 12), 1, 0.5);
    const n = b > 3 ? find(CALM, st.bar) : undefined; if (n) { add('horn', n.m, n.len, 0.7); add('chime', n.m + 12, n.len, 0.6); }
  }
  // what only accompanies gets out of the way of a tune that passes a semitone beside it
  return tune ? out.filter((n) => !COLOUR.has(n.v) || Math.abs(n.m - tune) % 12 % 10 !== 1) : out;
}

/** The last recruit of this mini-arena has been thrown over the wall. */
const done = (v: RoadView) => { for (const r of v.recruits) if (r.act === 'beaten' && r.id % 100 === CAST[v.part].length) return true; return false; };
/** Which part of the song belongs to this moment. */
export function sectionOf(v: RoadView | null): Section {
  if (!v || !v.now) return 'calm'; if (v.state === 'lost') return 'lost'; if (v.state === 'won' || v.at === 'gate') return 'home';
  if (v.at === 'cheer' || (v.at === 'fight' && done(v))) return 'cheer'; if (v.at === 'fight') return 'fight';
  if (v.part === 2 && v.light > 0.999) return 'free'; // the dragon has let go of the light
  return 'run';
}
/** 0..4 from the light set free on this stretch (what is in the sword now, less what was in it at its beginning): every step of it brings something in. */
export function layerOf(gained: number, part: Part) { const all = (part < 2 ? LIGHT[part as 0 | 1] : 1) - (part ? LIGHT[part - 1] : 0), n = part === 2 ? 3 : 4; return Math.max(0, Math.min(4, Math.floor(n * gained / all + 0.02))) + (part === 2 ? 1 : 0); }
/** The n-th lamp in a row: up through the notes of the chord for two octaves, then back down, always inside the harmony. */
export function lampNote(chord: Chord, n: number, lift: number) {
  const low = 76, all: number[] = []; for (let m = low; all.length < 7; m++) if (chord.notes.some((x) => (m - x) % 12 === 0)) all.push(m); const i = n % 12; return all[i < 7 ? i : 12 - i] + lift;
}
/** The n-th step of the ladder on which struck pups ring: five notes to the octave from D, which rub against no chord of the song. */
export function rung(n: number, dark = false) { const i = Math.max(0, Math.min(14, Math.round(n))); return 62 + 12 * Math.floor(i / 5) + (dark ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9])[i % 5]; }
/** Time of the next small beat (a third of an eighth) for something that happens at `t`, at most 80 ms later. */
export function onGrid(t: number, beat: number, sixteenth: number) { const g = sixteenth * 2 / 3, at = beat + Math.ceil((t - beat) / g - 1e-6) * g; return Math.min(at, t + 0.08); }
