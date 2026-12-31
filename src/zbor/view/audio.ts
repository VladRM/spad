/**
 * Sound of the flight on the young dragon (docs/ZBOR.md): the song, pure (moment -> notes), and FlightAudio, which plays it and hangs the held voices on the view.
 * The noises and the instruments are in audio-fx.ts. The song keeps the key (D) and the tempo of the bridge and the fight: it soars over the city, drives in the chase,
 * and in the Tower of the Sun grows from stretch to stretch: floors (pulse, bass, plucked strings), fight (drums, dark brass; `jaws` tightens as they close, `free` lifts, `belly` waits for the burp),
 * clock (tick-tock, off the beat), dive (all narrows to a rising line, at last only wind and a heart), rise (wide, warm major, the theme and bells). The light in the sword brings instruments in.
 */
import { bar, BPM as FIGHT_BPM } from '../../solar/view/audio.ts';
import { SONG as BRIDGE } from '../../pod/view/audio-song.ts';
import { clamp } from '../../comun/audio/synth.ts';
import { WIDE, type FlightEvent, type FlightView } from '../types.ts';
import { DESK, FlightNoises, type Hum, type Lane, type Note } from './audio-fx.ts';

// ───────────────────────── the song
export type Section = 'calm' | 'city' | 'chase' | 'floors' | 'fight' | 'jaws' | 'belly' | 'free' | 'clock' | 'dive' | 'rise' | 'close' | 'lost';
export const TEMPO: Record<Section, number> = { calm: FIGHT_BPM[0], city: FIGHT_BPM[0], chase: FIGHT_BPM[1], floors: FIGHT_BPM[2], fight: FIGHT_BPM[2], jaws: FIGHT_BPM[2], belly: FIGHT_BPM[2], free: FIGHT_BPM[2], clock: FIGHT_BPM[2], dive: FIGHT_BPM[2], rise: FIGHT_BPM[0], close: FIGHT_BPM[0], lost: FIGHT_BPM[0] };
export interface Chord { root: number; notes: readonly number[] }
const chord = (root: number, ...notes: number[]): Chord => ({ root, notes }), bars = (...b: string[]) => b.map(bar);
const D = chord(38, 57, 62, 66), G = chord(43, 55, 59, 62), Bm = chord(35, 54, 59, 62), A = chord(33, 57, 61, 64), Dm = chord(38, 57, 62, 65), Bb = chord(34, 58, 62, 65), C = chord(36, 55, 60, 64), Gm = chord(43, 55, 58, 62), F = chord(41, 57, 60, 65), Am = chord(33, 57, 61, 64);
export const CHORDS = { city: [D, G, Bm, A, G, A, Bm, A], chase: [Dm, Bb, C, Am, Dm, Gm, Bb, A], hook: [Dm, C, Bb, Am, Dm, Gm, Bb, Am], floors: [Dm, Bb, F, C], fight: [Dm, Dm, Bb, Gm, Dm, Dm, Bb, A], jaws: [Dm], belly: [Gm], free: [Bb, C, D, D], clock: [Dm, Gm, Dm, A], dive: [A], rise: [D, G, D, A], lost: [Bb, F, Gm, F], calm: [D, Bm, G, A] } as const;
/** It soars: leaps upwards, long notes, a walk back. */
const SOAR = bars('D4.3 A4.5 F#4.2 A4.2 D5.4', 'B4.6 D5.2 G5.6 F#5.2', 'F#5.6 D5.2 B4.4 C#5.2 D5.2', 'E5.8 C#5.4 E5.4', 'D5.3 G5.5 F#5.4 E5.4', 'C#5.3 E5.5 A5.6 G5.2', 'F#5.4 B5.6 A5.2 F#5.4', 'E5.6 F#5.2 E5.4 -.4');
/** The low brass of the hunt. */
const HUNT = bars('D3.3 A3.5 G3.2 F3.2 G3.2 A3.2', 'A#2.3 F3.5 D3.4 F3.4', 'C3.3 G3.5 F3.2 E3.2 G3.4', 'A2.3 E3.5 C3.4 E3.4', 'D3.3 A3.5 G3.2 F3.2 G3.2 A3.2', 'G2.3 D3.5 A#2.4 D3.4', 'A#2.6 D3.2 F3.4 A#3.4', 'A2.6 C#3.2 E3.8');
/** Plucked, from floor to floor: down, and with a hop up again. */
const HOPS = bars('D5.2 A4.2 F4.2 D4.4 F4.2 A4.4', 'D5.2 A#4.2 F4.2 D4.4 F4.2 A#4.4', 'C5.2 A4.2 F4.2 C4.4 F4.2 A4.4', 'E5.2 C5.2 G4.2 E4.4 G4.2 C5.4');
/** The dragon wants his dessert: low brass, short and dark. */
const BITE = bars('D3.2 -.1 D3.1 F3.2 -.1 D3.1 G#3.4 G3.4', 'D3.2 -.1 D3.1 F3.2 G3.2 F3.4 C3.4', 'A#2.2 -.1 A#2.1 D3.2 -.1 A#2.1 F3.4 D3.4', 'G2.2 -.1 G2.1 A#2.2 D3.2 C#3.4 A#2.4', 'D3.2 -.1 D3.1 F3.2 -.1 D3.1 G#3.4 A3.4', 'D3.2 -.1 D3.1 F3.2 G3.2 A3.4 F3.4', 'A#2.2 -.1 A#2.1 D3.2 F3.2 A#3.4 G3.4', 'A2.2 -.1 A2.1 C#3.2 E3.2 G3.4 E3.4');
/** The sun is out of his mouth. */
const LIFT = bars('F4.2 A#4.2 D5.4 E5.2 G5.6', 'F#5.6 D5.2 A5.8');
/** What the wheels play: wood and plucked strings, beside the beat. */
const WHEELS = bars('D5.3 F5.3 D5.2 A4.3 G#4.3 A4.2', 'D5.3 G5.3 D5.2 A#4.3 A4.3 G4.2', 'D5.3 F5.3 A5.2 G#5.3 F5.3 D5.2', 'C#5.3 E5.3 G5.2 E5.3 C#5.3 A4.2');
/** The theme of the flight at its widest, for the way up into the sky. */
const HOME = bars('D4.2 A4.4 D5.2 F#5.4 A5.4', 'B5.6 A5.2 G5.4 D5.4', 'F#5.4 A5.4 D6.6 C#6.2', 'B5.4 A5.4 E5.4 A5.4');
/** The line of the last dive, a step up for every twelfth of the way. */
const CLIMB = [57, 58, 60, 62, 64, 65, 67, 69, 70, 72, 73, 76] as const;

export interface Step { section: Section; /** bars since the section began */ bar: number; s: number; /** 0..3: instruments the light has brought in */ layer: number; /** jaws: how far they are shut; dive: how much of it is behind him; 0..1 */ k?: number }
export function chordOf(section: Section, b: number): Chord {
  switch (section) {
    case 'chase': return b % 16 < 8 ? CHORDS.chase[b % 8] : CHORDS.hook[b % 8];
    case 'city': case 'close': return CHORDS.city[b % 8]; // the close sings the theme of the city, so it has its harmony
    case 'fight': return CHORDS.fight[b % 8]; case 'jaws': return CHORDS.jaws[0]; case 'belly': return CHORDS.belly[0]; case 'dive': return CHORDS.dive[0]; case 'rise': return b < 4 ? CHORDS.rise[b] : CHORDS.city[(b - 4) % 8];
    case 'free': return CHORDS.free[b % 2 * 2]; // the second half of its bar: see score()
    default: return CHORDS[section][b % 4];
  }
}
/** The fight climbs: a tone higher every eight bars, up to a major third. */
export const liftOf = (section: Section, b: number) => (section === 'fight' ? Math.min(4, 2 * Math.floor(b / 8)) : 0);
/** Of the way of the last dive: from here on there is only the wind, and a heart. */
export const HEART = 0.86;
const under = (m: number, c: Chord) => { for (let n = m - 3; ; n--) if (c.notes.some((x) => (x - n) % 12 === 0)) return n; };
const COLOUR: ReadonlySet<Lane> = new Set<Lane>(['string', 'pluck', 'chime']);

export function score({ section: sec, bar: at, s, layer: L, k = 0 }: Step): Note[] {
  const out: Note[] = [], add = (v: Lane, m = 0, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const ch = sec === 'free' && s > 7 ? CHORDS.free[at % 2 * 2 + 1] : chordOf(sec, at), [x, y, z] = ch.notes, beat = s % 4 === 0, eighth = s % 2 === 0, off = s % 4 === 2, back = s === 4 || s === 12, half = s % 8 === 0, b = at % 8;
  const pad = (g: number, v: Lane = 'pad') => { if (s === 0) for (const n of ch.notes) add(v, n, 16, g); };
  let tune = 0;
  const find = (t: ReturnType<typeof bars>, i: number) => { const n = t[i % t.length].get(s); if (n) tune = n.m; return n; };
  const harp = (g: number) => { const i = [0, 3, 6, 8, 11, 14].indexOf(s); if (i >= 0) add('pluck', [x, z, x + 12, y, z, y + 12][i] + 12, 1.5, g * (s ? 0.8 : 1)); };
  const strings = (g: number, fine: boolean) => { if (eighth || fine) add('string', [x, x, z, x, y, x, z, y][(fine ? s : s >> 1) % 8] + 12, 1, g * (beat ? 1.15 : eighth ? 0.9 : 0.6)); };
  if (sec === 'city') { // light and flowing: harp, a soft foot, the horn soars; the light brings bows, a kit, trumpets
    const n = find(SOAR, b); harp(0.95); if (half || (L > 1 && beat)) add('kick', 0, 1, half ? 0.85 : 0.6); if (off) add('hat', 0, 1, 0.8); else if (L && eighth) add('hat', 0, 1, 0.45);
    if (s === 0 || s === 6 || (L && s === 10)) add('bass', ch.root + (s === 6 ? 12 : s ? 7 : 0), s ? 2 : 4, s ? 0.6 : 0.85); pad(0.9); if (L) strings(0.6, L > 2); if (L > 1 && back) add('snare', 0, 1, 0.55); if (L > 2) pad(0.6, 'choir'); if (s === 0 && at % 8 === 0) add('crash', 0, 1, 0.5);
    if (n) { add('horn', n.m, n.len, 0.85); if (L) add('chime', n.m + 12, n.len, 0.45); if (L > 1) add('second', under(n.m, ch), n.len, 0.7); if (L > 2) add('brass', n.m, n.len, 0.6); }
  } else if (sec === 'chase') { // drums, low brass; the second half takes the dragon's own theme from the bridge
    const hook = at % 16 > 7, n = find(hook ? BRIDGE.HOOK : HUNT, b);
    if (beat || (L > 1 && s === 14) || (L > 2 && (s === 3 || s === 11))) add('kick', 0, 1, beat ? 1 : 0.7); if (back) { add('snare', 0, 1, 0.95); if (L > 1) add('clap', 0, 1, 0.7); } if (eighth || L > 1) add('hat', 0, 1, off ? 1 : eighth ? 0.6 : 0.35);
    if (s === 0 || s === 3 || s === 6 || s === 11) add('taiko', s === 6 ? 45 : s ? 38 : 43, 1, 0.85); if (s % 4 !== 1) add('bass', ch.root + (s === 14 ? 7 : s % 4 === 3 ? 12 : 0), beat ? 1.7 : 0.95, beat ? 0.8 : 0.55); pad(0.8); if (L) strings(0.7, L > 2); if (s === 0 && b === 0) add('crash'); if (b === 7 && s > 11) add('snare', 0, 1, 0.3 + (s - 12) * 0.18);
    if (n) { add('riff', hook ? n.m - 12 : n.m, n.len, 1.05); if (hook) add('horn', n.m, n.len, 0.75); if (L > 1) add('tuba', (hook ? n.m - 24 : n.m - 12), n.len, 0.6); if (hook && L > 2) add('brass', n.m, n.len, 0.6); }
  } else if (sec === 'floors') { // light feet on a fast pulse: bass and plucked strings, floor after floor; the bows only join with much light
    const n = find(HOPS, at); if (beat) add('kick', 0, 1, half ? 0.85 : 0.6); add('hat', 0, 1, off ? 0.75 : eighth ? 0.4 : 0.22); if (s % 4 !== 1) add('bass', ch.root + (s % 8 === 6 ? 12 : 0), beat ? 1.7 : 0.9, beat ? 0.85 : 0.5);
    if (n) { add('pluck', n.m, 2, 1.25); add('pluck', n.m - 12, 2, 0.6); if (L) add('chime', n.m + 12, 2, 0.4); } else if (eighth) add('pluck', [x, z, y, z][(s >> 1) % 4], 1, 0.5); pad(0.7); if (at > 1 || L > 1) strings(0.42, false); if (L > 1 && back) add('clap', 0, 1, 0.45);
    if (s === 0 && at % 4 === 0) add('taiko', 38, 1, 0.9); if (at % 4 === 3 && s === 0) add('riser', 0, 16, 0.55);
  } else if (sec === 'fight') { // now he is there: drums, and low brass that snaps
    const n = find(BITE, at); if (beat || s === 14 || (L > 1 && s === 11)) add('kick', 0, 1, beat ? 1 : 0.7); if (back) { add('snare', 0, 1, 0.95); add('clap', 0, 1, 0.5); } add('hat', 0, 1, off ? 0.95 : eighth ? 0.55 : 0.3); if (s === 0 || s === 3 || s === 6 || s === 10 || s === 11) add('taiko', s === 6 ? 45 : s ? 38 : 43, 1, 0.95);
    if (s % 4 !== 1) add('bass', ch.root + (s % 4 === 3 ? 12 : 0), beat ? 1.7 : 0.95, beat ? 0.85 : 0.55); pad(0.9); strings(0.55 + 0.1 * L, L > 1); if (s === 0 && at % 8 === 0) add('crash', 0, 1, 0.9); if (at % 8 === 7 && s > 11) add('snare', 0, 1, 0.3 + (s - 12) * 0.18);
    if (n) { add('riff', n.m, n.len, 1.15); add('tuba', n.m - 12, n.len, 0.6); if (L > 1) add('horn', n.m + 12, n.len, 0.5); if (L > 2) add('brass', n.m + 12, n.len, 0.45); }
  } else if (sec === 'jaws') { // they close: one low note under him, everything over it creeps up with them and beats faster
    const up = Math.floor(clamp(k) * 6); if (s === 0) add('tuba', 38, 15, 0.75); if (half || (k > 0.35 && beat) || (k > 0.7 && eighth)) add('taiko', half ? 38 : 43, 1, 0.75 + 0.3 * k); if (beat) add('kick', 0, 1, 0.75); if (eighth || k > 0.4) add('bass', 38 + (off ? 1 : 0), 0.9, beat ? 0.7 : 0.4);
    add('string', [62, 63, 62, 65][s % 4] + up + (k > 0.6 ? 12 : 0), 1, (beat ? 0.95 : 0.65) * (0.7 + 0.5 * k)); if (s === 0 || s === 6 || (k > 0.5 && s === 12)) { add('riff', 50 + up, 1.8, 0.95); add('second', 56 + up, 1.8, 0.8); } if (half) { add('choir', 50 + up, 8, 0.45 + 0.3 * k); add('choir', 56 + up, 8, 0.35 + 0.25 * k); } if (k > 0.55 && (eighth || k > 0.8)) add('snare', 0, 1, 0.16 + 0.5 * (k - 0.55)); add('hat', 0, 1, off ? 0.7 : 0.3);
  } else if (sec === 'belly') { // swallowed: a round tuba goes up and down like his belly, and the rest looks at it
    if (half) { add('tuba', s ? 37 : 43, 5, 0.95); add('taiko', 38, 1, 0.55); } if (s === 4 || s === 12) { add('pluck', s === 4 ? 58 : 55, 1, 0.8); add('pluck', s === 4 ? 62 : 61, 1, 0.8); add('kick', 0, 1, 0.4); } if (eighth) add('hat', 0, 1, 0.3); if (s === 0) add('riser', 0, 16, 0.5);
  } else if (sec === 'free') { // out of his mouth: two bars of open sky
    const n = find(LIFT, at); if (s === 0 || s === 8) { for (const m of ch.notes) { add('pad', m, 8, 1.2); add('choir', m, 8, 0.6); } } if (s === 0 && at % 2 === 0) add('crash'); if (beat || s === 14) add('kick', 0, 1, beat ? 1 : 0.7); if (back) { add('snare', 0, 1, 0.9); add('clap', 0, 1, 0.6); } add('hat', 0, 1, off ? 1 : eighth ? 0.6 : 0.3);
    if (eighth) add('bass', ch.root + (off ? 12 : 0), 1.7, 0.75); strings(0.8, true); if (n) { add('horn', n.m, n.len, 0.95); add('brass', n.m, n.len, 0.6); add('second', under(n.m, ch), n.len, 0.7); add('chime', n.m + 12, n.len, 0.6); }
  } else if (sec === 'clock') { // tick-tock: wood on every eighth, all the others beside the beat
    const n = find(WHEELS, at); if (eighth) add('tick', beat ? 86 : 79, 1, beat ? 1 : 0.75); if (s === 3 || s === 11 || (L > 1 && s === 13)) add('wood', s === 3 ? 74 : 70, 1, 0.8); if (s === 0 || s === 6 || s === 10) { add('kick', 0, 1, s ? 0.7 : 1); add('bass', ch.root + (s === 6 ? 12 : s ? 7 : 0), 2, s ? 0.75 : 0.95); } if (back) add('snare', 0, 1, 0.7); if (s % 4 === 3) add('hat', 0, 1, 0.6);
    if (n) { add('pluck', n.m, 1.5, 1.25); add('wood', n.m, 1, 0.55); if (L) add('pluck', n.m - 12, 1.5, 0.7); if (L > 1) add('chime', n.m + 12, 1.5, 0.45); } if (s === 6 || s === 14) for (const m of ch.notes) add('second', m, 1.2, 0.5); if (s === 0) add('tuba', ch.root + 12, 3, 0.6); if (s === 0 && at % 2 === 0) add('taiko', 38, 1, 1); pad(0.55); if (s === 0 && at % 4 === 0) add('ring', 0, 1, 1);
  } else if (sec === 'dive') { // the shaft is empty: a line that climbs over one held note, thinner and faster; then the wind and a heart
    if (k >= HEART) { if (half) add('heart', 0, 1, 1.15); if (s % 8 === 2) add('heart', 0, 1, 0.75); if (s === 0) add('riser', 0, 14, 0.6); }
    else {
      const m = CLIMB[Math.min(CLIMB.length - 1, Math.floor(k / HEART * CLIMB.length))], thin = 1 - 0.45 * k / HEART; if (beat || (k > 0.35 && eighth)) add('kick', 0, 1, beat ? 0.95 : 0.55); add('string', s % 2 ? 69 : m + 12, 1, (beat ? 1.15 : 0.8)); if (k > 0.2) add('string', s % 2 ? m : 57, 1, 0.6);
      if (eighth) add('bass', 33 + (off ? 12 : 0), 0.95, 0.75 * thin); if (half) { add('second', m, 7.5, 0.95); add('horn', m, 7.5, 0.6); add('choir', m - 12, 8, 0.55 * thin); } if (s === 0 && k < 0.5) add('taiko', 38, 1, 0.9); if (off) add('hat', 0, 1, 0.7 * thin); if (s === 0) add('riser', 0, 16, 0.6 + 0.4 * k); if (L > 1 && beat) add('chime', m + 24, 2, 0.35);
    }
  } else if (sec === 'rise') { // up and out: the widest it ever gets; after the way up it goes on as the close does
    const n = find(at < 4 ? HOME : SOAR, at < 4 ? at : at - 4), big = at < 4; if (s === 0 && at % 4 === 0) add('crash', 0, 1, big ? 1 : 0.6); if (s === 0) for (const m of ch.notes) { add('pad', m, 16, 1.25); add('choir', m, 16, big ? 0.85 : 0.6); }
    if (eighth) add('chime', [x, z, x + 12, y + 12, z + 12, y + 12, x + 12, z][s >> 1] + 12, 4, big ? 0.6 : 0.35); harp(big ? 0.85 : 0.7); if (half) add('bass', ch.root + (s ? 7 : 0), 6, 0.9); if (big) { if (beat) add('kick', 0, 1, half ? 0.95 : 0.6); if (s === 8) add('snare', 0, 1, 0.75); if (s === 0 || s === 6 || s === 14) add('taiko', s ? 38 : 43, 1, 0.8); if (off) add('ring', 0, 1, 0.8); if (s === 0) add('tuba', ch.root, 14, 0.6); strings(0.6, false); }
    if (n) { add('horn', n.m > 76 ? n.m - 12 : n.m, n.len, 0.95); add('second', under(n.m > 76 ? n.m - 12 : n.m, ch), n.len, 0.7); if (big) add('brass', n.m, n.len, 0.6); add('chime', n.m + (n.m > 80 ? 0 : 12), n.len, 0.6); }
  } else if (sec === 'close') { // the sun is caught: one great chord, then the theme soars, warm, bells over it
    if (at === 0) { if (s === 0) { add('crash'); add('taiko', 38); add('tuba', 38, 16, 0.8); pad(1.3, 'choir'); add('horn', 62, 14, 0.8); add('second', 57, 14, 0.8); } pad(1.2); if (eighth) add('chime', [62, 69, 74, 78, 81, 86, 88, 90][s >> 1], 10, 0.8 - s * 0.02); }
    else { const n = find(SOAR, b); pad(1.1); pad(0.7, 'choir'); harp(0.7); if (half) add('bass', ch.root + (s ? 7 : 0), 6, 0.75); if (s === 0 && at < 9) add('kick', 0, 1, 0.6); if (n) { add('horn', n.m, n.len, 0.85); add('second', under(n.m, ch), n.len, 0.6); add('chime', n.m + 12, n.len, 0.5); } }
  } else if (sec === 'lost') { if (s === 0) add('bass', ch.root, 7, 0.8); pad(1.1); if (beat) add('soft', [x, y, z, y][s >> 2], 4, 0.8); if (s === 12) add('chime', z + 24, 4, 0.6); }
  else { if (s === 0) add('bass', ch.root, 7, 0.7); pad(1); if (eighth) add('pluck', [x, z, y, z, x + 12, z, y, z][s >> 1] + 12, 1, 0.5); }
  // what only accompanies gets out of the way of a tune that passes a semitone beside it
  return tune ? out.filter((n) => !COLOUR.has(n.v) || Math.abs(n.m - tune) % 12 % 10 !== 1) : out;
}

/** Which part of the song belongs to this moment. */
export function sectionOf(v: FlightView | null): Section {
  if (!v || !v.now) return 'calm'; if (v.state === 'lost') return 'lost'; if (v.sun.state === 'caught' || v.stretch === 'rise') return 'rise'; if (v.state === 'won') return 'close';
  if (v.chapter < 2) return v.sun.state === 'falling' ? 'floors' : v.chapter ? 'chase' : 'city'; // the net breaks: down already
  if (v.gulp) return 'jaws'; return v.dragon.act === 'swallowed' ? 'belly' : v.stretch ?? 'floors';
}
/** The dive as the music counts it: its seconds; so many units before the water the sword is due. */
const END = { len: 7.5, water: 36 } as const;
/** How far something is that the music follows: the jaws, the dive. */
export function tightness(v: FlightView | null): number {
  if (v?.gulp) return clamp(v.gulp.k); if (v?.stretch !== 'dive' || v.bottom === undefined) return 0;
  const left = (v.bottom - END.water - v.flyer.z) / 44; return clamp(1 - left / END.len);
}
export const layerOf = (light: number) => Math.min(3, Math.floor(clamp(light) * 3.5));

// ───────────────────────── the player
const AHEAD = 0.2, MIX: Record<Section, number> = { calm: 0.8, city: 0.88, chase: 0.95, floors: 1, fight: 0.86, jaws: 0.86, belly: 0.9, free: 0.95, clock: 1.2, dive: 1.15, rise: 0.95, close: 0.9, lost: 1 };
/** Left-right place on the screen: right is -x. */
export const screenPan = (v: FlightView, x: number) => clamp((v.flyer.x - x) / WIDE, -0.8, 0.8);
const ALL_HUMS: readonly Hum[] = ['wind', 'chain', 'beam', 'shield', 'ray', 'raise', 'jaws'];

export class FlightAudio extends FlightNoises {
  private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private layer = 0;
  private thinned = false; private bent = 0; private beats = -1; /** a grain of fire cracks: how bright, for how long */ private pop = 0; private popFor = 0; /** the sun has just got out of the jaws: until then the music opens, on the clock of the game */ private freeTill = -1; /** the tail that has already swept past */ private tail = -1;
  private rockets = 0;
  private shape = { m: 60, tone: 0, cut: 1000, air: 1000, wind: 0, pan: 0 };

  protected hush() { if (!this.ctx) return; this.silenceAlarms(); this.setBed(1); for (const k of ALL_HUMS) this.drop(k, 0.1); }

  /** Call once per picture. */
  update(v: FlightView, dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return;
    const t = this.ctx!.currentTime, play = v.state === 'play';
    // the noises sink with slow motion, the beat does not; the band only steps back
    const cents = play && v.pace < 0.95 ? (v.pace ? clamp(520 * Math.log2(v.pace), -900, 0) : -600) : 0; if (cents !== this.bent) { this.bend.offset.cancelScheduledValues(t); this.bend.offset.setTargetAtTime(cents, t, cents < this.bent ? 0.03 : 0.05); this.bent = cents; }
    if (v.pace > 0 || !play) {
      const thin = play && v.pace < 0.8 && !v.scene; if (thin !== this.thinned) { this.thinned = thin; for (const g of [this.thinD.gain, this.thinK.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(thin ? 0.16 : 1, t, thin ? 0.03 : 0.07); } }
      this.muffle(thin ? 1700 : v.state === 'paused' || v.state === 'lost' ? 700 : v.stretch === 'dive' ? 9000 - 500 * Math.round(11 * tightness(v)) : DESK.open, t, 0.05);
    }
    this.pump();
    if (!play) { for (const k of ALL_HUMS) this.drop(k, k === 'wind' ? 0.6 : 0.15); this.setBed(1); return; }
    if ((this.popFor -= dt) <= 0) { this.popFor = 0.03 + 0.09 * Math.random(); this.pop = Math.random() < 0.45 ? 0.5 + 0.5 * Math.random() : 0; }
    this.air(v, t); this.chains(v, t); this.fire(v, t); this.jaws(v, t); this.sword(v, t); this.wings(v); this.sweep(v);
    // whatever he is about to do is heard over the band
    this.setBed(v.beam ? 0.6 : v.gulp ? 0.85 : v.dragon.act === 'stuck' ? 1 : v.dragon.act ? 0.75 : v.flyer.raise ? 0.75 : 1);
  }
  /** The wind: always there, low; it rises with speed and howls in a dive. */
  private air(v: FlightView, t: number) {
    const s = this.shape, f = v.flyer, fast = clamp((f.speed - 14) / 18), gust = 0.5 + 0.28 * Math.sin(t * 0.61) + 0.22 * Math.sin(t * 1.37 + 2), k = clamp(f.dive), end = v.stretch === 'dive' ? tightness(v) ** 2 : 0;
    s.m = 74; s.tone = 0; s.cut = 1200; s.air = 380 + 620 * fast + 260 * gust + 1100 * k + 500 * end; s.wind = 0.05 + 0.12 * fast + 0.06 * gust + 0.22 * k + 0.12 * end; s.pan = 0.3 * clamp(f.bank, -1, 1);
    (this.held.wind ??= this.hold(['sine'], [1], null, 0, 0.8, this.duck)).set(s, t, 0.12);
  }
  /** A hot chain hums; the hum climbs and flutters faster as its time runs out. */
  private chains(v: FlightView, t: number) {
    let c: FlightView['chains'][number] | null = null; for (const x of v.chains) if (x.hot > 0 && x.hp && (!c || x.hot > c.hot)) c = x;
    if (!c) { this.drop('chain', 0.12); return; }
    const s = this.shape, k = clamp(1 - c.hot), flutter = 1 - 0.35 * (0.5 + 0.5 * Math.sin(v.time * (18 + 30 * k)));
    s.m = 62 + 7 * k; s.tone = 0.04 * flutter; s.cut = 1400 + 1800 * k; s.air = 2600 + 1600 * k; s.wind = 0.05 * flutter; s.pan = screenPan(v, c.x) * 0.6;
    (this.held.chain ??= this.hold(['triangle', 'sine', 'sine'], [1, 2.76, 1.006], null, 0.3, 4)).set(s, t, 0.02);
  }
  /** The jaws round the sun: old hinges that creak slower and higher the tighter they are, and a hum that climbs with them. */
  private jaws(v: FlightView, t: number) {
    const g = v.gulp; if (!g) { this.drop('jaws', 0.1); return; }
    const s = this.shape, k = clamp(g.k), creak = Math.max(0, Math.sin(v.time * (34 - 16 * k)) + 0.5 * Math.sin(v.time * 9.3)) / 1.5;
    s.m = 45 + 12 * k; s.tone = 0.025 + 0.04 * k; s.cut = 500 + 1300 * k; s.air = 520 + 700 * k + 260 * creak; s.wind = (0.08 + 0.2 * k) * creak; s.pan = screenPan(v, v.sun.x) * 0.5;
    (this.held.jaws ??= this.hold(['sawtooth', 'triangle', 'sawtooth'], [1, 2.01, 1.414], { rate: 9, depth: 0.5 }, 0.25, 6)).set(s, t, 0.03);
  }
  /** His tail sweeps past: heard a little before it is there. */
  private sweep(v: FlightView) {
    if (v.chapter !== 2) return; const f = v.flyer; for (const b of v.blocks) if (b.kind === 'tail' && b.id !== this.tail && b.z > f.z && b.z - f.z < f.speed * 0.32) { this.tail = b.id; this.fx('tail', (b.spin ?? 1) < 0 ? 0.6 : -0.6); }
  }
  /** The jet: first it rises as a warning (k), then it roars while it burns. */
  private fire(v: FlightView, t: number) {
    const b = v.beam; if (!b) { this.drop('beam', 0.18); return; }
    const s = this.shape, k = clamp(b.k);
    if (b.live) { s.m = 38; s.tone = 0.09; s.cut = 800; s.air = 750 + 1900 * this.pop; s.wind = 0.42 * (0.8 + 0.3 * this.pop); }
    else { s.m = 36 + 14 * k; s.tone = 0.02 + 0.06 * k * k; s.cut = 350 + 900 * k; s.air = 300 + 2100 * k * k; s.wind = 0.03 + 0.2 * k * k; }
    s.pan = screenPan(v, b.x) * 0.6; (this.held.beam ??= this.hold(['sawtooth', 'sawtooth'], [1, 1.503], { rate: 23, depth: 0.7 }, 0.2, 0.9)).set(s, t, 0.02);
  }
  /** What is yours and held: the shield, the ray of light, the sword in the air. */
  private sword(v: FlightView, t: number) {
    const s = this.shape, f = v.flyer;
    if (f.shield) { s.m = 50; s.tone = 0.045; s.cut = 1000; s.air = 1700; s.wind = 0.02; s.pan = 0; (this.held.shield ??= this.hold(['sawtooth', 'triangle', 'triangle'], [1, 1.5, 2.005], null, 0.25)).set(s, t, 0.05); } else this.drop('shield', 0.1);
    if (f.ray > 0) { const low = f.ray < 0.25 ? 0.6 + 0.4 * Math.sin(v.time * 21) : 1; s.m = 62 + this.song; s.tone = 0.07 * low; s.cut = 3400; s.air = 2400 + 500 * Math.sin(v.time * 7); s.wind = 0.16 * low; s.pan = 0.2 * clamp(f.bank, -1, 1); (this.held.ray ??= this.hold(['sawtooth', 'sawtooth', 'triangle'], [1, 1.498, 2.004], { rate: 11, depth: 0.25 }, 0.35, 1)).set(s, t, 0.02); } else this.drop('ray', 0.2);
    // with no ray to give, the raised sword only sings quietly
    if (f.raise && f.ray <= 0) { const k = 0.4 + 0.6 * clamp(v.light); s.m = 67 + this.song; s.tone = 0.03 + 0.05 * k; s.cut = 900 + 2000 * k; s.air = 900 + 2600 * k; s.wind = 0.08 * k; s.pan = 0; (this.held.raise ??= this.hold(['triangle', 'triangle', 'sine'], [1, 1.498, 2.004], null, 0.5, 1.2)).set(s, t, 0.08); } else this.drop('raise', 0.1);
  }
  /** The great wings ahead, slow, on the clock of the game: louder the nearer. */
  private wings(v: FlightView) {
    const d = v.dragon, beat = Math.floor(v.time / 0.72); if (beat === this.beats) return; this.beats = beat;
    if (d.mood === 'gone' || d.mood === 'far' || v.scene) return;
    const near = clamp(1 - Math.abs(d.z - v.flyer.z) / 45); if (near > 0 && !v.gulp && d.act !== 'swallowed' && d.act !== 'stuck') this.fx('wing', screenPan(v, d.x) * 0.7, 0, 0.3 + 0.7 * near);
  }

  onEvent(e: FlightEvent, v: FlightView) {
    this.view = v; if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry' || e.type === 'chapter' || e.type === 'scene') this.hush();
    if (e.type === 'freed') this.freeTill = v.time + 3.1; else if (e.type === 'retry' || e.type === 'chapter') { this.freeTill = -1; this.tail = -1; }
    if (!this.ready()) return;
    const side = v.dragon.side * 0.7, at = (list: readonly { id: number; x: number }[], id: number) => { const o = list.find((q) => q.id === id); return o ? screenPan(v, o.x) : 0; };
    switch (e.type) {
      case 'chapter': if (e.index) this.fx('chapter'); break;
      case 'scene': this.fx(e.what); break;
      case 'flap': this.fx('flap'); break;
      case 'dive': if (e.on) this.fx('dive'); break;
      case 'slash': this.fx('swing', 0.3 * Math.cos(e.degrees * Math.PI / 180)); break;
      case 'shield': this.fx(e.on ? 'shieldOn' : 'shieldOff'); break;
      case 'spark': this.fx('spark', at(v.sparks, e.id) * 0.6, e.row); break;
      case 'cage': this.fx('cage', at(v.cages, e.id)); break;
      case 'join': this.fx('join', at(v.mates, e.id) * 0.6, e.count, 1, 0.12); break;
      case 'mate': this.fx('mate', at(v.mates, e.id)); break;
      case 'near': if (v.blocks.find((b) => b.id === e.id)?.kind !== 'tail') this.fx('near', Math.sign(at(v.blocks, e.id)) * 0.75); break;
      case 'pass': this.fx('pass'); break;
      case 'bump': this.fx('bump', at(v.blocks, e.id)); break;
      case 'hurt': this.fx('hurt', e.by === 'bite' ? side * 0.5 : 0); break;
      case 'warn': this.fx(e.act, e.act === 'bite' ? side : screenPan(v, v.dragon.x) * 0.5, clamp(e.seconds, 0.8, 1.8)); break;
      case 'act': // the jet needs nothing: its held voice starts to roar
        if (e.act === 'bite') this.fx('chomp', side); else if (e.act === 'balls') this.fx('spit', screenPan(v, v.dragon.x) * 0.5); else if (e.act === 'topple') this.fx('crash', screenPan(v, v.dragon.x) * 0.4); break;
      case 'evade': this.fx('evade'); break;
      case 'return': this.fx('return', at(v.balls, e.id)); break;
      case 'struck': this.fx('struck', screenPan(v, e.x), 0, e.by === 'shot' ? 0.6 : 1); break;
      case 'hot': this.fx('hot', at(v.chains, e.id) * 0.6); break;
      case 'chain': this.fx(e.hp ? 'chain' : 'snapped', at(v.chains, e.id) * 0.6, e.clean ? 1 : 0); break;
      // the tower
      case 'melt': this.fx('melt', at(v.blocks, e.id) * 0.6); break;
      case 'clean': this.fx('clean', at(v.blocks, e.id) * 0.4, e.row); break;
      case 'crash': this.fx('smash', at(v.blocks, e.id) * 0.4); break;
      case 'burst': this.fx('burst', e.from === 'left' ? -0.7 : e.from === 'right' ? 0.7 : 0); break;
      case 'gulp': this.fx('creak', screenPan(v, v.sun.x) * 0.5); break;
      case 'jaw': this.fx('jaw', screenPan(v, v.sun.x) * 0.5, e.needs); break;
      case 'freed': this.fx('freed', screenPan(v, e.x) * 0.5); break;
      case 'swallow': this.fx('swallow', screenPan(v, v.dragon.x) * 0.4); break;
      case 'spit': this.fx('burp', screenPan(v, v.dragon.x) * 0.4); break;
      case 'stuck': this.fx('stuck', screenPan(v, v.dragon.x) * 0.4); break;
      case 'stretch': if (e.name === 'clock') this.fx('clock', 0, 0, 1, 0.45); else if (e.name === 'rise') this.fx('updraft', 0, 0, 1, 0.7); break; // the others begin with a noise of their own
      case 'splash': this.fx('splash'); break;
      case 'firework': this.fx('firework', screenPan(v, e.x), this.rockets++); break;
      case 'ready': this.fx('ready'); break;
      case 'ray': this.fx(e.on ? 'rayOn' : 'rayOff'); break;
      case 'lost': this.fx('lost'); this.breakOff(0.9); break;
      case 'retry': this.fx('retry'); this.breakOff(0.3); break;
      case 'won': case 'pause': case 'resume': this.fx(e.type); break;
      case 'say': break;
    }
  }

  // ── music
  /** Schedule the music that starts in the next `ahead` seconds. */
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return;
    const now = this.ctx!.currentTime;
    if (!this.epoch) {
      this.epoch = this.startMusic(); this.origin = -1;
      if (this.cut) { while (this.next < now + this.cut || this.step % 4) { this.next += this.dur; this.step++; } this.cut = 0; } else { this.next = now + 0.06; this.step = 0; }
    }
    if (this.next < now - this.dur) { const skip = Math.ceil((now + 0.02 - this.next) / this.dur); this.next += skip * this.dur; this.step += skip; } // after a stall
    for (; this.next < now + ahead; this.next += this.dur, this.step++) this.playStep(this.step, this.next);
  }
  private playStep(step: number, at: number) {
    const v = this.view, e = this.epoch!; let want = sectionOf(v);
    // the sun got out: the lift begins on the next beat, before the clock it is shorter
    if (v && (want === 'fight' || want === 'clock') && v.time < this.freeTill - (want === 'clock' ? 1.4 : 0)) want = 'free';
    // changes happen on the beat
    if (this.origin < 0 || (step % 4 === 0 && want !== this.section)) { this.section = want; this.origin = step; this.layer = layerOf(v?.light ?? 0); this.dur = 15 / TEMPO[want]; }
    const n = step - this.origin, b = Math.floor(n / 16), s = n % 16, sec = this.section;
    if (s === 0) this.song = liftOf(sec, b); this.dark = v?.chapter === 2 && sec !== 'rise' && sec !== 'free';
    // new instruments come in on a half bar, one at a time
    if (n % 8 === 0) { const to = layerOf(v?.light ?? 0); this.layer = n ? this.layer + Math.sign(to - this.layer) : to; const g = MIX[sec] * (0.88 + 0.04 * this.layer); this.music.gain.setTargetAtTime(1.4 * g, at, 0.15); this.drums.gain.setTargetAtTime(DESK.drums * g, at, 0.15); }
    for (const x of score({ section: sec, bar: b, s, layer: this.layer, k: tightness(v) })) this.play(x, at, e);
  }
}
