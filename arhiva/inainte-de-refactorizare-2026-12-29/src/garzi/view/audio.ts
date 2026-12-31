/**
 * Sound of the four duels with the guards, all of it synthesised. One tune for everybody, played by each guard on his own instrument, on a beat
 * that never bends; one-shot noises that do bend with hit-stop and slow motion; and "held" voices that the view drives frame by frame.
 * The warning of a blow is a held voice hung on the moment of the touch, so it ends exactly there however the clock is bent.
 * By ear: deep = along the floor (jump), high = over the head (duck), a siren in the middle = straight at you (step), a stretched string = arrow (shield).
 */
import { SPOKEN } from '../../ui/voices.ts';
import { CEILING, degree, hz, SCALES } from '../../joc/view/audio.ts';
import { bar, BPM as SCORPION_BPM, score as scorpion, type Shape } from '../../act/view/audio.ts';
import type { GuardsSounding } from '../look.ts';
import { BURST, NICK, SPECIAL } from '../tuning.ts';
import { ANSWERS, type Answer, type Blow, type GuardsEvent, type GuardsView, type GuardView, type Kind, type Riposte } from '../types.ts';

const KEY = 'cavaler.sunet'; // the same switch as everywhere
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ───────────────────────── the song, pure
export const BPM = 124;
/** Semitones from G major for each round; the last one climbs highest, the victory comes home to G / E minor, where the scorpion's theme begins. */
export const LIFT = [-2, -5, 0, 2] as const;
interface Chord { root: number; notes: readonly number[] }
const G: Chord = { root: 43, notes: [55, 59, 62] }, D: Chord = { root: 38, notes: [54, 57, 62] }, C: Chord = { root: 36, notes: [55, 60, 64] };
const Am: Chord = { root: 45, notes: [57, 60, 64] }, Em: Chord = { root: 40, notes: [55, 59, 64] }, B7: Chord = { root: 35, notes: [54, 59, 63] };
const bars = (...b: string[]) => b.map(bar);
/** The tune: a cheeky march, "pom-pa-POM paaam"; the same again one step higher, then a leap and an answer; the second half skips back down home. */
const THEME = bars('G4.3 G4.1 B4.4 D5.6 B4.2', 'A4.3 A4.1 C5.4 E5.6 C5.2', 'G4.3 G4.1 B4.4 D5.6 G5.2', 'F#5.4 E5.2 D5.2 A4.8',
  'E5.3 E5.1 G5.4 E5.4 C5.4', 'D5.3 D5.1 G5.4 D5.4 B4.4', 'A4.2 C5.2 B4.2 A4.2 F#4.4 A4.4', 'G4.4 D5.2 B4.2 G4.6 -.2');
/** Between two rounds of the tune every guard has eight bars for himself, all over the same chords, so that two can play at once. */
const OWN: Record<Kind, ReturnType<typeof bars>> = {
  lance: bars('E5.1 E5.1 -.1 E5.1 G5.2 F#5.2 E5.1 E5.1 -.1 B4.1 E5.4', 'E5.1 E5.1 -.1 E5.1 G5.2 E5.2 C5.1 C5.1 -.1 E5.1 G5.4', 'D5.1 D5.1 -.1 D5.1 G5.2 F#5.2 D5.1 D5.1 -.1 B4.1 D5.4', 'F#5.1 E5.1 D5.1 E5.1 F#5.2 D5.2 A4.4 -.4',
    'E5.1 E5.1 -.1 E5.1 G5.2 F#5.2 E5.1 E5.1 -.1 B4.1 E5.4', 'E5.1 E5.1 -.1 E5.1 G5.2 E5.2 C5.1 C5.1 -.1 E5.1 G5.4', 'A4.2 C5.2 E5.2 C5.2 A5.4 E5.4', 'F#5.1 F#5.1 -.1 F#5.1 E5.2 D5.2 F#5.4 A5.4'),
  hammer: bars('E3.4 E3.2 D3.2 E3.4 G3.4', 'C3.4 C3.2 B2.2 C3.4 E3.4', 'G2.4 G2.2 A2.2 B2.4 D3.4', 'D3.6 C3.2 A2.4 -.4', 'E3.4 E3.2 D3.2 E3.4 G3.4', 'C3.4 E3.4 G3.4 E3.4', 'A2.4 C3.4 E3.4 C3.4', 'D3.4 D3.4 F#3.4 A3.4'),
  bow: bars('E5.1 F#5.1 G5.1 E5.1 B4.1 E5.1 G5.1 E5.1 B5.2 A5.1 G5.1 F#5.1 E5.1 D5.1 F#5.1', 'E5.2 C5.1 E5.1 G5.2 E5.1 G5.1 C6.3 B5.1 G5.2 E5.2', 'D5.1 E5.1 G5.1 D5.1 B4.1 D5.1 G5.1 D5.1 B5.2 A5.1 G5.1 A5.1 G5.1 E5.1 G5.1', 'F#5.2 A5.1 F#5.1 D5.1 F#5.1 A5.1 F#5.1 D5.4 -.4',
    'E5.1 F#5.1 G5.1 E5.1 B4.1 E5.1 G5.1 E5.1 B5.2 A5.1 G5.1 F#5.1 E5.1 D5.1 F#5.1', 'G5.1 E5.1 C5.1 E5.1 G5.1 E5.1 C5.1 E5.1 C6.2 B5.1 A5.1 G5.2 E5.2', 'A5.1 G5.1 E5.1 G5.1 A5.1 G5.1 E5.1 C5.1 A4.1 C5.1 E5.1 A5.1 C6.4', 'A5.1 F#5.1 D5.1 F#5.1 A5.1 F#5.1 D5.1 F#5.1 A5.2 G5.2 F#5.2 A5.2'),
};
const FANFARE = bars('E5.3 E5.1 G5.4 C5.4 E5.4', 'F#5.3 F#5.1 A5.4 D5.4 F#5.4', 'G5.3 D5.1 B4.4 G4.4 B4.2 D5.2', 'G5.12 -.4');
/** The same tune looks over its shoulder: in minor, on the way to the scorpion. */
const FAREWELL = bars('E4.3 E4.1 G4.4 B4.6 G4.2', 'C5.3 B4.1 A4.4 G4.8', 'A4.3 A4.1 C5.4 B4.4 A4.4', 'B4.6 A4.2 F#4.4 D#4.4');
export const TUNES = { THEME, ...OWN, FANFARE, FAREWELL };

export type Section = 'calm' | 'gate' | 'fight' | 'cheer' | 'win' | 'lost';
export const CHORDS = { theme: [G, Am, G, D, C, G, D, G], own: [Em, C, G, D, Em, C, Am, D], fanfare: [C, D, G, G], farewell: [Em, C, Am, B7], calm: [G, Em, C, D], lost: [C, G, Am, D] };
const WAY = FANFARE.length + FAREWELL.length;
export interface Step {
  section: Section; round: 0 | 1 | 2 | 3; /** bars since the section began */ bar: number; /** sixteenth 0..15 */ s: number; /** 1..4: how many layers play */ level: number;
  /** Who still stands: a beaten guard takes his instrument with him. */ cast: readonly Kind[]; /** a guard is out of breath: clap along */ open: boolean; /** run-up to what comes next, 0..1 */ fill: number;
}
type Lane = 'kick' | 'snare' | 'brush' | 'clap' | 'hat' | 'tom' | 'timp' | 'crash' | 'bass' | 'tuba' | 'pad' | 'choir' | 'pah' | 'chop' | 'pluck' | 'chime' | 'tick' | 'fiddle' | 'brass' | 'second' | 'bone' | 'spark' | 'soft';
export interface Note { v: Lane; m: number; /** sixteenths */ len: number; g: number }
/** The chord note at least a third under `m`: a second voice that is never wrong. */
function under(m: number, c: Chord) { for (let n = m - 3; ; n--) if (c.notes.some((x) => (x - n) % 12 === 0)) return n; }
const ALL: Record<number, readonly Kind[]> = { 0: ['lance'], 1: ['hammer'], 2: ['bow'], 3: ['lance', 'hammer'] };

export function score(st: Step): Note[] {
  const { section: sec, round, s, level: lv, cast } = st, out: Note[] = [], add = (v: Lane, m: number, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const beat = s % 4 === 0, eighth = s % 2 === 0, off = s % 4 === 2;
  const sing = (b: ReturnType<typeof bar>, v: Lane, g = 1, lift = 0, at = s, long = 1) => { const n = b.get(at); if (n) add(v, n.m + lift, n.len * long, g); return n; };
  if (sec === 'fight') {
    // the beetle takes the tune at half speed: his round of it is twice as long
    const slow = round === 1, two = round === 3, len = slow ? 24 : 16, b = st.bar % len, own = b >= len - 8, i = own ? b - (len - 8) : slow ? b >> 1 : b, ch = (own ? CHORDS.own : CHORDS.theme)[i], last = b === len - 9 || b === len - 1;
    const lantern = cast.includes('lance'), beetle = cast.includes('hammer'), cricket = cast.includes('bow'), top = lv > 3, full = lv > 2;
    // ── drums
    if (slow) {
      if (s === 0 || (full && s === 10) || (top && s === 6)) add('kick', 0, 1, s ? 0.75 : 1.1); if (s === 8) { add('snare', 0, 1, 1.1); add('tom', 38, 1, 0.9); }
      if (s === 0) add('timp', ch.root - 12 < 30 ? ch.root : ch.root - 12, 1, 1); if (lv > 1 && beat) add('hat', 0, 1, 0.9); if (top && off) add('hat', 0, 1, 0.6); if (full && s === 14) add('tom', 43, 1, 0.8);
    } else {
      if (lv > 1 ? beat : s % 8 === 0) add('kick', 0); if (full && s === 14) add('kick', 0, 1, 0.65); if (top && s === 7) add('kick', 0, 1, 0.55);
      if (cricket) { if (off) add('brush', 0, 1, 1); if (full && !eighth) add('brush', 0, 1, 0.4); if (lv > 1 && (s === 4 || s === 12)) add('clap', 0, 1, 0.8); }
      else { if (lv > 1 && (s === 4 || s === 12)) add('snare', 0); if (two && full && (s === 7 || s === 9 || s === 15)) add('snare', 0, 1, 0.3); if (off || (lv > 1 && eighth) || top) add('hat', 0, 1, off ? 1 : eighth ? 0.55 : 0.35); }
      if (two && (s === 0 || s === 3 || s === 6 || (full && s === 11))) add('tom', s === 6 ? 45 : 40, 1, 0.85);
    }
    if (st.open && beat) add('clap', 0, 1, 1.1);
    if (s === 0 && (b === 0 || b === len - 8)) add('crash', 0, 1, st.bar ? 0.75 : 1);
    if (last && lv > 1 && s >= 12) add('snare', 0, 1, 0.35 + (s - 12) * 0.2);
    // ── ground
    if (beetle) { // oom - pah, and a little walk to the next chord
      if (own) sing(OWN.hammer[i], 'tuba', 1.05); else if (s === 0) add('tuba', ch.root, 3.5, 1.1); else if (s === 8) add('tuba', ch.root + (ch.root > 40 ? -5 : 7), 3, 1); else if (lv > 1 && s === 14 && st.bar % 2) add('tuba', ch.root + 2, 1.6, 0.8);
    } else if (s === 0 || s === 8 || (lv > 1 && (s === 6 || s === 14))) add('bass', ch.root + (s === 8 ? 7 : s === 6 || s === 14 ? 12 : 0), s % 8 ? 1.5 : 3, s % 8 ? 0.7 : 1);
    if (two && lv > 1 && off) add('bass', ch.root + 12, 1.4, 0.55);
    if (s === 0) for (const n of ch.notes) add('pad', n, 16, two ? 1.1 : 0.9);
    if (s === 0 && (two ? lv > 1 : top)) for (const n of ch.notes) add('choir', n, 16, two ? 1.1 : 0.8);
    if (beetle ? s === 4 || s === 12 : lv > 1 && off) for (const n of ch.notes) add(cricket ? 'chop' : 'pah', n, 1.3, beetle ? 1 : s === 2 || s === 10 ? 0.8 : 0.55);
    // ── each guard's own colour under the tune
    const [x, y, z] = ch.notes;
    if (lantern && !own && lv > 1) { const k = [z, z, 0, y, z, 0, x + 12, 0, z, z, 0, y, x + 12, 0, 0, 0][s]; if (k) add('pluck', k + 12, 1, beat ? 0.75 : 0.5); }
    if (lantern && !own && full && s >= 8 && eighth) add('chime', [x, y, z, y][(s - 8) >> 1] + 24, 2, 0.45); // a music box
    if (lantern && off) add('tick', s % 8 === 2 ? 1 : 0); // the clock of the night watchman
    if (cricket && !own && full && (s >= 8 || top)) add('fiddle', [x, y, z, y, x + 12, z, y, z][s % 8] + 12, 1, 0.3);
    // ── tunes
    if (own) {
      if (lantern) { const n = sing(OWN.lance[i], 'pluck', 1.25); if (n) { if (n.len > 3) add('chime', n.m + 12, n.len, 0.9); else if (full) add('chime', n.m + 12, n.len, 0.5); } }
      if (cricket) { sing(OWN.bow[i], 'fiddle', 1); if (full) { const n = THEME[i].get(s); if (n && s === 0) add('second', ch.notes[1], 12, 0.8); } }
      if (beetle && !two && beat && lv > 1) add('bone', ch.notes[[0, 1, 2, 1][s >> 2]], 3, 0.75);
      if (two && full && s % 8 === 0) add('brass', ch.notes[s ? 1 : 2] + (s ? 12 : 0), 7, 0.6);
    } else if (slow) { if (eighth) { const at = ((b & 1) * 16 + s) / 2, n = sing(THEME[i], 'bone', 1.1, -12, at, 2); if (n && full) add('brass', n.m, n.len * 2, 0.65); if (n && top) add('second', under(n.m, ch), n.len * 2, 0.7); } }
    else {
      const n = THEME[i].get(s);
      if (n) {
        add(cricket ? 'fiddle' : two ? 'brass' : 'pluck', n.m, n.len, cricket ? 1 : two ? 1.05 : 1.3);
        if (!two && !cricket) { add('soft', n.m, n.len, 0.6); if (n.len > 3) add('chime', n.m + 12, n.len, 0.6); }
        if (!two && full) add('brass', n.m, n.len, 0.6); if (two || full) add('second', under(n.m, ch), n.len, 0.8);
        if (top || (two && full)) add('spark', n.m + 12, n.len, 0.7);
      }
    }
  } else if (sec === 'gate') { // the gate goes up: a roll, the dominant, and the next guard tunes his instrument
    if (s === 0) { add('crash', 0, 1, 0.5); for (const n of D.notes) add('pad', n, 16, 1.2); }
    add('timp', eighth ? 38 : 33, 1, 0.35 + 0.5 * st.fill); if (beat) add('tom', 38 + s / 2, 1, 0.8); if (st.fill > 0.35) add('snare', 0, 1, 0.15 + 0.6 * st.fill);
    if (beat) { const m = D.notes[(s >> 2) % 3]; if (cast.includes('lance')) add('pluck', m + 24, 1, 0.9); if (cast.includes('hammer')) add('tuba', s % 8 ? 33 : 38, 3, 1); if (cast.includes('bow')) for (let k = 0; k < 2; k++) add('fiddle', m + 12 * k + 12, 1.8, 0.6); }
    if (cast.includes('lance') && eighth) { add('tick', beat ? 1 : 0, 1, 1); if (!beat) add('chime', 86, 2, 0.5); }
  } else if (sec === 'cheer') {
    if (s === 0) { add('crash', 0); add('kick', 0, 1, 1.1); add('tuba', G.root, 6, 1); for (const n of G.notes) add('choir', n, 10, 1.1); }
    const n = bar('G4.1 B4.1 D5.1 G5.5 D5.1 E5.1 F#5.1 G5.5').get(s); if (n && st.bar === 0) { add('brass', n.m, n.len, 1); add('second', under(n.m, G), n.len, 0.9); add('spark', n.m + 12, n.len, 0.8); }
    if (s >= 8 && eighth) add('tom', 38 + s - 8, 1, 0.8); if (s === 4 || s === 12) add('clap', 0);
  } else if (sec === 'win' && st.bar < WAY) {
    const cheer = st.bar < FANFARE.length, i = cheer ? st.bar : st.bar - FANFARE.length, ch = (cheer ? CHORDS.fanfare : CHORDS.farewell)[i];
    if (s === 0) { for (const n of ch.notes) { add('pad', n, 16, 1.1); if (cheer) add('choir', n, 16, 1.1); } if (cheer && i % 2 === 0) add('crash', 0, 1, 0.8); }
    if (cheer) { if (beat) add('kick', 0, 1, i === 3 && s ? 0 : 1); if (i < 3 && (s === 4 || s === 12)) { add('snare', 0); add('clap', 0, 1, 0.8); } if (i < 3 && off) add('hat', 0); if (s % 8 === 0) add('tuba', ch.root + (s ? 7 : 0), 4, 0.9); if (i === 2 && s > 11) add('snare', 0, 1, 0.3 + (s - 12) * 0.2); }
    else { if (s === 0 || s === 3) add('timp', ch.root, 1, s ? 0.5 : 0.8); if (s === 0) add('bass', ch.root, 8, 0.9); if (i > 1 && off) add('hat', 0, 1, 0.5); if (i === 3 && beat) add('tom', 36 + s / 2, 1, 0.7); }
    const n = (cheer ? FANFARE : FAREWELL)[i].get(s); if (n) { add(cheer ? 'brass' : 'soft', n.m, n.len); add(cheer ? 'second' : 'pluck', cheer ? under(n.m, ch) : n.m, n.len, cheer ? 0.9 : 0.6); if (cheer) add('spark', n.m + 12, n.len, 0.8); if (cheer && i < 3) add('fiddle', n.m, n.len, 0.45); }
  } else if (sec === 'win') { // already the scorpion's own tune, far away and on tiptoe
    const it = (section: 'intro' | 'fight') => scorpion({ section, bar: (st.bar - WAY) % 8, s, level: 1, phase: 0, half: false, fill: 0, open: false });
    for (const n of it('intro')) if (n.v === 'pad' || n.v === 'bass' || n.v === 'tom' || n.v === 'hat') add(n.v, n.m, n.len, n.g * (n.v === 'pad' ? 1 : 0.55));
    for (const n of it('fight')) if (n.v === 'lead') { add('soft', n.m, n.len, 0.9); add('pluck', n.m, n.len, 0.5); }
  } else { // before the first guard, or after the last heart: the tune hummed
    const lost = sec === 'lost', ch = (lost ? CHORDS.lost : CHORDS.calm)[st.bar % 4], [x, y, z] = ch.notes;
    if (s === 0) { add('bass', ch.root, 7, 0.8); for (const n of ch.notes) add('pad', n, 16, 1.1); }
    if (lost) { if (beat) add('soft', [x, y, z, y][s >> 2], 4, 0.8); if (s === 12) add('pluck', z + 12, 2, 0.6); }
    else { if (eighth) add('pluck', [x, z, y, z, x + 12, z, y, z][s >> 1], 1, 0.6); if (s === 8) add('bass', ch.root + 7, 5, 0.6); const n = bar(['G4.3 G4.1 B4.4 D5.8', 'B4.3 B4.1 A4.4 G4.8', 'E4.3 E4.1 G4.4 C5.8', 'B4.3 C5.1 A4.12'][st.bar % 4]).get(s); if (n && st.bar % 8 > 3) add('soft', n.m, n.len, 0.9); }
  }
  if (st.fill && sec === 'fight') add('snare', 0, 1, 0.2 + st.fill * 0.6);
  return out.filter((n) => n.g > 0);
}
/** Which part of the song belongs to this moment. */
export function sectionOf(v: GuardsView | null): Section {
  if (!v || !v.now) return 'calm';
  if (v.state === 'won') return 'win'; if (v.state === 'lost') return 'lost';
  return v.guards.every((g) => g.act === 'beaten') ? 'cheer' : v.guards.every((g) => g.act === 'enter') ? 'gate' : 'fight';
}
/** 0..1: grows with the chain and as the guards' energy runs out. */
export function heatOf(v: GuardsView) { let hp = 0; for (const g of v.guards) hp += g.hp / v.guards.length; return clamp(0.12 + 0.08 * Math.min(8, v.chain) + 0.55 * (1 - hp) ** 1.5 + (v.chance?.what === 'burst' ? 0.25 : 0)); }
/** Layers 1..4; `was` keeps it from flickering between two of them. */
export function levelOf(heat: number, was: number) { const want = 0.8 + heat * 3.4; return Math.abs(want - was) < 0.62 ? was : Math.round(clamp(want, 1, 4)); }
/** Beats per minute after `n` sixteenths of a section: even, until the victory gathers speed for the scorpion. */
export const tempo = (sec: Section, n: number) => (sec === 'win' ? lerp(BPM, SCORPION_BPM, clamp((n - 16 * FANFARE.length) / (16 * FAREWELL.length))) : BPM);

// ───────────────────────── warnings, pure
/** Left-right place on the screen (-0.8..0.8): the picture looks over the hero's shoulder. */
export function screenPan(v: GuardsView, x: number, z: number) { const h = v.hero, a = h.yaw; return clamp((-(x - h.x) * Math.cos(a) + (z - h.z) * Math.sin(a)) / 3.2, -0.8, 0.8); }
/** Fire is never still: 6 to 12 flutters a second, no two alike; slow enough not to buzz. */
const flicker = (k: number, depth: number) => 1 - depth * (0.5 + 0.28 * Math.sin(37 * k + 1) + 0.22 * Math.sin(61 * k * (0.7 + 0.5 * k)));
/** Every blow by ear. k = 0..1 up to the touch; `fly`: it has left the guard (arrow in the air, ring on the floor). All of them grow until the touch. */
export function warnShape(b: Blow, k: number, from: -1 | 1, fly: boolean, out: Shape): Shape {
  const grow = 0.42 + 0.58 * k * k; out.pan = 0.45 * from * (1 - 0.6 * k);
  const set = (m: number, tone: number, cut: number, air: number, wind: number) => { out.m = m; out.tone = tone; out.cut = cut; out.air = air; out.wind = wind; };
  switch (b) {
    // a flame that roars up, three ways: stays deep and swells at the end; leaps up at once and hisses there; draws breath, then shoots up
    case 'low': set(38 + 14 * k ** 2.4, 0.2 * grow, 380 + 700 * k, 230 * 4.4 ** k, 0.95 * grow * flicker(k, 0.45)); break;
    case 'high': set(68 + 13 * (1 - (1 - k) ** 2.2), 0.08 * grow, 1600 + 1900 * k, 1250 * 3.2 ** (1 - (1 - k) ** 1.6), 0.7 * grow * flicker(k, 0.25)); break;
    case 'thrust': { const m = 57 - 6 * Math.sin(Math.PI * Math.min(1, k / 0.7)) + 15 * k ** 4; set(m, 0.17 * grow, 700 + 2100 * k ** 2, 950 * 2.3 ** ((m - 57) / 10), 0.85 * grow * flicker(k, 0.2)); break; }
    // a ratchet: the pitch climbs in clicks, hangs at the top and trembles
    case 'slam': { const n = Math.min(7, k * 8.6), j = Math.floor(n) + (n % 1) ** 5; set(40 + 2.3 * j + (k > 0.82 ? 0.35 * Math.sin(k * 190) : 0), 0.32 * grow, 480 + 1300 * k, 260 * 4 ** k, 0.2 * grow); break; }
    case 'quake': set(31 + (fly ? 22 : 20) * k * k, 0.46 * grow * (0.7 + 0.3 * Math.sin(44 * k * k)), 200 + 800 * k, 130 * 4.2 ** k, 0.55 * grow); break;
    // goes round and round his head, faster and faster
    case 'spin': { const a = 2 * Math.PI * (1.2 * k + 2.4 * k * k), near = Math.cos(a); set(62 + 12 * k, 0.15 * grow * (0.75 + 0.25 * near), 1400 + 900 * k, 480 * 4.5 ** k * (1 + 0.2 * near), grow * (0.4 + 0.24 * near)); out.pan = 0.8 * Math.sin(a) * from; break; }
    case 'arrow': if (fly) { set(83 + 3 * k, 0.1 + 0.08 * k, 3600, 2600 + 900 * k, 0.4 * k); out.pan *= 0.5; } else set(59 + 9 * k, 0.2 * grow, 900 + 1900 * k, 2100, 0.16 * grow * (Math.sin(130 * k * (0.4 + k)) > 0.4 ? 1 : 0.15)); break;
    case 'heavy': if (fly) { set(57 + 12 * k, 0.26 + 0.14 * k, 1400 + 1500 * k, 500 + 1500 * k, 0.5 * k); out.pan *= 0.5; } else set(45 + 12 * k, 0.24 * grow, 600 + 2100 * k, 1500 + 900 * k, 0.16 * grow * (Math.sin(90 * k * (0.4 + k)) > 0.3 ? 1 : 0.2)); break;
  }
  return out;
}
/** Three even knocks and then the touch, as seconds before it: "ta, ta, ta, NOW". */
export const knocks = (seconds: number) => { const gap = Math.min(0.28, seconds / 4); return [3 * gap, 2 * gap, gap]; };

// ───────────────────────── the synth; same building blocks as ActAudio, where they are private
interface Out { dest: AudioNode; live: Set<AudioScheduledSourceNode>; music: boolean; most?: number; onEmpty?: () => void }
interface Filt { type: BiquadFilterType; freq: number; to?: number; time?: number; q?: number }
interface Wave { rate: number; depth: number; /** rate at the end */ to?: number }
interface Sound { dur: number; gain: number; attack?: number; /** seconds at full level after the attack */ hold?: number; filter?: Filt; /** loudness shakes; depth 0..1 */ trem?: Wave; /** stays in tune in a hit-stop */ pure?: boolean }
interface Tone extends Sound { type?: OscillatorType; freq: number; to?: number; glide?: number; detune?: number; vib?: Wave }
interface Noise extends Sound { rate?: number }
interface Held { set(s: Shape, t: number, tc?: number): void; close(fade?: number, at?: number): void }
interface Epoch { nodes: GainNode[]; pump: GainNode; drums: Out; low: Out; keys: Out; lead: Out }
interface Warning { id: number; blow: Blow; nth: number; voice: Held; /** seconds of the fight */ total: number; touch: number; fly: boolean; knocks: number[]; next: number; seen: boolean; sealed: boolean; pan: number }

/** More sources than this at once: first the music is thinned out, then the chatter; hits and warnings always find room. */
const CROWD = 52, CHATTER = 80, FULL = 90;
const AHEAD = 0.2, MUSIC = 0.34, LOUD = 0.8, OPEN = 9000, ONCE = 0.04;
/** Level of the Lantern's voice. */
const FLAME = 0.62;
type Mood = 'say' | 'cry' | 'laugh' | 'beaten';
type Fx = Blow | 'quakeHit' | 'shoot' | 'shootHeavy' | 'dash' | 'jump' | 'land' | 'duck' | 'step' | 'shieldOn' | 'shieldOff' | 'dodge' | 'perfect' | 'block' | 'swing' | 'swingSmash' | 'swingLegs' | 'swingFlank' | 'swingReturn'
  | Riposte | 'burst' | 'burstLast' | 'nick' | 'special' | 'specialHit' | 'friend' | 'clang' | 'plate' | 'tug' | 'pop' | 'open' | 'ready' | 'raise' | 'hurt' | 'fall' | 'enter' | 'won' | 'lost' | 'retry' | 'pause' | 'resume' | 'knock' | 'flare' | 'glass' | 'keys' | Mood;
/** [level trim from the measurements, how far the music dips (1 = not), seconds of the dip, reverb] */
const FX: Record<Fx, readonly [number, number, number, number]> = {
  low: [2.75, 0.75, 0.12, 0.12], high: [1.97, 0.75, 0.12, 0.12], thrust: [1.68, 0.75, 0.12, 0.12], slam: [1.98, 0.5, 0.25, 0.2], quake: [7.95, 0.8, 0.1, 0.15], spin: [2.46, 0.75, 0.15, 0.15], arrow: [3.94, 0.8, 0.1, 0.12], heavy: [2.39, 0.7, 0.15, 0.2],
  quakeHit: [1.46, 0.5, 0.25, 0.2], shoot: [4.26, 0.75, 0.1, 0.12], shootHeavy: [2.37, 0.65, 0.15, 0.2], dash: [2.37, 1, 0, 0.1], jump: [2.51, 1, 0, 0.1], land: [1.32, 1, 0, 0.1], duck: [2.98, 1, 0, 0.1], step: [1.41, 1, 0, 0.05], shieldOn: [1.12, 1, 0, 0.2], shieldOff: [2.02, 1, 0, 0.15],
  dodge: [1.53, 1, 0, 0.15], perfect: [0.93, 0.5, 0.3, 0.35], block: [1.71, 0.55, 0.18, 0.25], swing: [2.05, 1, 0, 0.1], swingSmash: [1.02, 0.85, 0.1, 0.12], swingLegs: [1.37, 0.85, 0.1, 0.12], swingFlank: [0.9, 0.85, 0.1, 0.12], swingReturn: [1.31, 0.85, 0.1, 0.12],
  smash: [2.52, 0.35, 0.28, 0.22], legs: [1.71, 0.42, 0.22, 0.18], flank: [1.59, 0.4, 0.24, 0.22], return: [2.09, 0.38, 0.26, 0.3], burst: [1.76, 0.6, 0.1, 0.15], burstLast: [3.8, 0.3, 0.35, 0.25], nick: [1.63, 0.7, 0.1, 0.12],
  special: [0.88, 0.4, 0.3, 0.3], specialHit: [2.23, 0.15, 0.8, 0.35], friend: [1.3, 0.3, 0.55, 0.25], clang: [4.09, 0.75, 0.12, 0.2], plate: [1.24, 0.7, 0.3, 0.3], tug: [1.05, 0.9, 0.1, 0.12], pop: [1.56, 0.9, 0.1, 0.15], open: [0.63, 0.75, 0.3, 0.2],
  ready: [1.09, 0.5, 0.6, 0.35], raise: [1.09, 1, 0, 0.35], hurt: [2.16, 0.45, 0.35, 0.15], fall: [2.51, 0.6, 0.4, 0.25], enter: [1.67, 0.8, 0.4, 0.25], won: [1.61, 0.6, 0.5, 0.4], lost: [0.84, 0.4, 1.1, 0.4], retry: [1.02, 0.8, 0.2, 0.2], pause: [0.85, 1, 0, 0.2], resume: [0.97, 1, 0, 0.2], knock: [1, 1, 0, 0.1], flare: [2.4, 1, 0, 0.12], glass: [2.1, 1, 0, 0.25], keys: [0.95, 1, 0, 0.2],
  say: [0.83, 0.85, 0.3, 0.12], cry: [0.78, 0.9, 0.1, 0.12], laugh: [0.98, 0.8, 0.3, 0.15], beaten: [0.82, 0.75, 0.5, 0.25],
};
/** Tuba and horns are loud on a laptop, a fiddle is not. */
const MIX = [1, 0.95, 1.18, 0.66] as const;
const SMALL: ReadonlySet<Fx> = new Set<Fx>(['say', 'laugh', 'cry', 'beaten', 'plate', 'fall', 'step', 'enter', 'tug', 'pop', 'open', 'flare', 'glass', 'keys']);
/** Level of the held part of a warning. */
const WARN: Record<Blow, number> = { low: 0.62, high: 0.8, thrust: 0.56, slam: 0.47, quake: 0.67, spin: 1.29, arrow: 0.91, heavy: 0.42 };
/** Voices, ratios, how fast the flame / the string shakes them; echo and width of the wind for a fire. */
const TIMBRE: Record<Blow, readonly [readonly OscillatorType[], readonly number[], Wave | null, number?, number?]> = {
  low: [['square', 'triangle'], [1, 2.005], { rate: 7, depth: 0.3 }, 0.12, 0.8], high: [['triangle', 'sine'], [1, 2.005], { rate: 11, depth: 0.3 }, 0.12, 1.1], thrust: [['square', 'triangle'], [1, 1.008], { rate: 9, depth: 0.2 }, 0.12, 1.1],
  slam: [['sawtooth', 'triangle', 'square'], [1, 2.005, 3.01], null], quake: [['sawtooth', 'sine'], [1, 2], null], spin: [['triangle', 'sawtooth'], [1, 0.5], null], arrow: [['triangle', 'sawtooth'], [1, 1.004], { rate: 19, depth: 0.25 }], heavy: [['sawtooth', 'triangle', 'triangle'], [1, 1.5, 2.007], { rate: 13, depth: 0.25 }],
};
/** The knocks say what to do, whoever strikes. */
const COUNT: Record<Answer, readonly [number, number]> = { jump: [43, 50], duck: [79, 86], side: [62, 69], shield: [71, 74] };
/** One syllable of the Lantern: seconds, notes from and to, vowel, level, and how much "h" stands before it. */
interface Word { at: number; dur: number; m: number; to: number; mouth: keyof typeof MOUTH; g: number; h: number }
/** Two formants each. */
const MOUTH = { u: [340, 760], o: [450, 860], a: [700, 1180], e: [480, 1650] } as const;
/** What he says without words. Pompous: he begins high, stretches every third syllable and comes down with weight at the end. */
function phrase(mood: Mood, n: number): Word[] {
  const w = (at: number, dur: number, m: number, to: number, mouth: Word['mouth'], g = 1, h = 0.7): Word => ({ at, dur, m, to, mouth, g, h });
  if (mood === 'cry') return [w(0, 0.11, 58, 66, 'e', 1.15, 1.2), w(0.12, 0.27, 64, 48, 'o', 1.15, 0.8)];
  if (mood === 'laugh') return [0, 1, 2, 3, 4].map((i) => w(i * 0.15, 0.115, 57 - i, 52 - i, i % 2 ? 'a' : 'o', 1 - 0.08 * i, 1.1));
  if (mood === 'beaten') return [w(0, 0.46, 60, 52, 'o'), w(0.48, 0.42, 53, 41, 'u', 0.85, 0.3)];
  const out: Word[] = []; let at = 0;
  for (let i = 0; i < n; i++) { const end = i === n - 1, dur = end ? 0.2 : i % 3 ? 0.1 : 0.15, m = 50 + 0.8 * [0, 4, 2, 7, -1, 5, 3][(i * 5 + n) % 7] + (i ? 0 : 2); out.push(w(at, dur, m, end ? m - 5 : m + (i % 2 ? -1.5 : 1.5), (['o', 'a', 'u', 'o', 'e'] as const)[(i * 3 + n) % 5], i % 3 ? 0.8 : 1)); at += dur + 0.016; }
  return out;
}
type Hum = 'raise' | 'shield' | 'shot';
const SWING: Record<Riposte, Fx> = { smash: 'swingSmash', legs: 'swingLegs', flank: 'swingFlank', return: 'swingReturn' };

export class GuardsAudio implements GuardsSounding {
  private ctx: BaseAudioContext | null = null; private offline: boolean;
  private master!: GainNode; private sfx!: GainNode; private verb!: GainNode; private noiseBuf!: AudioBuffer; private out!: AudioNode;
  private tone!: BiquadFilterNode; private duck!: GainNode; private gate!: GainNode; private thinD!: GainNode; private thinK!: GainNode; private drums!: GainNode; private music!: GainNode;
  /** One control for the pitch of every noise under way, in cents: hit-stop and slow motion pull it down. */
  private bend!: ConstantSourceNode;
  private film: MediaStreamAudioDestinationNode | null = null; private isMuted = false; private timer: ReturnType<typeof setInterval> | null = null; private fed = 0; private view: GuardsView | null = null;
  // music
  private wanted: 'guards' | null = null; private epoch: Epoch | null = null; private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private round: 0 | 1 | 2 | 3 = 0; private level = 1; private song: number = LIFT[0]; private cut = 0; private dur = 15 / BPM; private boost = false;
  private dip = { depth: 1, until: 0 }; private bed = 1; private door = 1; private thinned = false; private muffled = OPEN; private bent = 0;
  // noises
  private warnings: Warning[] = []; private held: Partial<Record<Hum, Held>> = {}; private shape: Shape = { m: 60, tone: 0, cut: 1000, air: 1000, wind: 0, pan: 0 };
  private last: Partial<Record<Fx, number>> = {}; private later: { name: Fx; pan: number; x: number; gain: number; at: number; who: Kind }[] = []; private bursts = 0; private nicks = 0; private spoke = 0; private stuck = false; private tugAt = 0; private at = { x: 0, z: 0, time: -1, way: 0, side: 1 };
  /** Sources not yet freed, and the most there have been. */
  live = 0; peak = 0;

  /** Pass a context only to render offline (tests); the game calls unlock() from a click. */
  constructor(ctx?: BaseAudioContext) { try { this.isMuted = localStorage.getItem(KEY) === 'off'; } catch { /* private mode */ } this.offline = !!ctx; if (ctx) this.build(ctx); }
  unlock() {
    try {
      if (!this.ctx) this.build(new AudioContext());
      if (!this.offline) {
        void (this.ctx as AudioContext).resume(); if (!this.timer) document.addEventListener('visibilitychange', this.nap);
        this.timer ??= setInterval(() => { this.pump(); if (performance.now() - this.fed > 400) this.hush(); }, 60);
      }
    } catch { /* no sound */ }
  }
  /** Everything that is heard, as a stream for a MediaRecorder. Call it after a click, like unlock(). */
  tap(): MediaStream {
    if (!this.ctx) this.build(new AudioContext());
    if (!this.film) this.out.connect(this.film = (this.ctx as AudioContext).createMediaStreamDestination());
    return this.film.stream;
  }
  /** Nobody listens to a hidden page. */
  private readonly nap = () => { const c = this.ctx as AudioContext | null; if (c) void (document.hidden ? c.suspend() : c.resume()); };
  get muted() { return this.isMuted; }
  set muted(m: boolean) {
    this.isMuted = m; try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch { /* private mode */ }
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m ? 0 : LOUD, this.ctx.currentTime, 0.02); if (m) { this.hush(); this.stopMusic(0.1); }
  }
  dispose() {
    if (this.timer) { clearInterval(this.timer); document.removeEventListener('visibilitychange', this.nap); }
    this.timer = null; this.wanted = null;
    if (this.ctx) { this.hush(); this.stopMusic(0.05); if (!this.offline) void (this.ctx as AudioContext).close(); }
    this.ctx = this.film = this.view = null;
  }

  private build(ctx: BaseAudioContext) {
    this.ctx = ctx; const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    // everything -> limiter -> soft clipper (hard guarantee against peaks)
    const clip = ctx.createWaveShaper(), curve = new Float32Array(2049), knee = 0.6, room = CEILING - 0.01 - knee; for (let i = 0; i < curve.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < knee ? a : knee + room * Math.tanh((a - knee) / room)); }
    clip.curve = curve; clip.connect(ctx.destination); this.out = clip;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.12; lim.connect(clip);
    // what no small loudspeaker can play would only push the limiter
    const floor = ctx.createBiquadFilter(); floor.type = 'highpass'; floor.frequency.value = 52; floor.Q.value = 0.6; floor.connect(lim); this.master = gain(this.isMuted ? 0 : LOUD, floor); this.sfx = gain(1, this.master);
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = OPEN; this.tone.Q.value = 0.4; this.tone.connect(gain(MUSIC, this.master));
    this.duck = gain(1, this.tone); this.gate = gain(1, this.duck); this.music = gain(1.4, this.gate); this.thinD = gain(1, this.gate); this.drums = gain(0.8, this.thinD); this.thinK = gain(1, this.music);
    // a courtyard of stone: short and bright
    const hall = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.1), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let soft = 0; for (let i = 0; i < len; i++) { soft += 0.42 * (Math.random() * 2 - 1 - soft); d[i] = soft * (1 - i / len) ** 3.4; } }
    hall.buffer = ir; hall.connect(gain(0.5, this.master)); this.verb = gain(1, hall);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const n = this.noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    this.bend = ctx.createConstantSource(); this.bend.offset.value = 0; this.bend.start();
  }
  private ready() { return !!this.ctx && !this.isMuted && (this.offline || this.ctx.state === 'running'); }

  // ── building blocks
  private voice(out: Out, src: AudioScheduledSourceNode, o: Sound, t: number, extra: AudioNode[] = []) {
    const ctx = this.ctx!, nodes = extra; let head: AudioNode = src;
    if (o.filter) {
      const f = ctx.createBiquadFilter(), c = o.filter; f.type = c.type; f.Q.value = c.q ?? 0.8; f.frequency.value = c.freq; f.frequency.setValueAtTime(c.freq, t);
      if (c.to) f.frequency.exponentialRampToValueAtTime(c.to, t + (c.time ?? o.dur)); head.connect(f); head = f; nodes.push(f);
    }
    if (o.trem) { const a = ctx.createGain(); a.gain.value = 1 - o.trem.depth / 2; this.lfo(out, o.trem, o.trem.depth / 2, a.gain, t, o.dur, nodes); head.connect(a); head = a; nodes.push(a); }
    const g = ctx.createGain(), a = Math.min(o.attack ?? 0.004, o.dur * 0.9);
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain, t + a); if (o.hold) g.gain.setValueAtTime(o.gain, t + Math.min(a + o.hold, o.dur * 0.95)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    head.connect(g); g.connect(out.dest); nodes.push(g); this.count(out, src, nodes); src.stop(t + o.dur + 0.02);
  }
  private lfo(out: Out, w: Wave, depth: number, to: AudioParam, t: number, dur: number, nodes: AudioNode[]) {
    const ctx = this.ctx!, l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = w.rate; if (w.to) { l.frequency.setValueAtTime(w.rate, t); l.frequency.exponentialRampToValueAtTime(w.to, t + dur); }
    d.gain.value = depth; l.connect(d); d.connect(to); l.start(t); l.stop(t + dur + 0.02); nodes.push(d); this.count(out, l, []);
  }
  private count(out: Out, src: AudioScheduledSourceNode, nodes: AudioNode[]) {
    out.live.add(src); this.peak = Math.max(this.peak, ++this.live);
    src.onended = () => { this.live--; src.disconnect(); for (const n of nodes) n.disconnect(); out.live.delete(src); if (!out.live.size) out.onEmpty?.(); };
  }
  private crowded(out: Out) { return this.live >= (out.most ?? (out.music ? CROWD : FULL)); }
  private t(out: Out, at: number, o: Tone) {
    if (this.crowded(out)) return;
    const ctx = this.ctx!, t = Math.max(at, ctx.currentTime), osc = ctx.createOscillator(), extra: AudioNode[] = [];
    osc.type = o.type ?? 'sine'; osc.frequency.value = o.freq; osc.frequency.setValueAtTime(o.freq, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide ?? o.dur)); if (o.detune) osc.detune.value = o.detune;
    if (o.vib) this.lfo(out, o.vib, o.vib.depth, osc.detune, t, o.dur, extra);
    if (!out.music && !o.pure) this.bend.connect(osc.detune);
    osc.start(t); this.voice(out, osc, o, t, extra);
  }
  private n(out: Out, at: number, o: Noise) {
    if (this.crowded(out)) return;
    const ctx = this.ctx!, t = Math.max(at, ctx.currentTime), src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; if (o.rate) src.playbackRate.value = o.rate;
    src.start(t, Math.random() * 1.8); this.voice(out, src, o, t);
  }
  /** Oscillators at fixed ratios under one lowpass + a band of noise, silent until set(). */
  private hold(types: readonly OscillatorType[], ratios: readonly number[], shake: Wave | null = null, verb = 0.12, q = 2): Held {
    const ctx = this.ctx!, t = ctx.currentTime, pan = ctx.createStereoPanner(), wet = ctx.createGain(), low = ctx.createBiquadFilter(), am = ctx.createGain(), tone = ctx.createGain(), band = ctx.createBiquadFilter(), wind = ctx.createGain(), src = ctx.createBufferSource();
    pan.connect(this.sfx); pan.connect(wet); wet.connect(this.verb); wet.gain.value = verb; low.type = 'lowpass'; low.Q.value = 1.5; band.type = 'bandpass'; band.Q.value = q; tone.gain.value = wind.gain.value = 0;
    low.connect(am); am.connect(tone); tone.connect(pan); band.connect(wind); wind.connect(pan); src.buffer = this.noiseBuf; src.loop = true; src.connect(band);
    const all: AudioNode[] = [low, am, tone, band, wind, wet, pan], out: Out = { dest: pan, live: new Set(), music: false, onEmpty: () => { for (const n of all) n.disconnect(); } };
    const oscs = types.map((type) => { const o = ctx.createOscillator(); o.type = type; o.connect(low); this.count(out, o, []); return o; }); this.count(out, src, []); src.start(t, Math.random());
    if (shake) { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = shake.rate; d.gain.value = shake.depth / 2; am.gain.value = 1 - shake.depth / 2; l.connect(d); d.connect(am.gain); l.start(t); all.push(d); this.count(out, l, []); }
    let fresh = true; const go = (p: AudioParam, v: number, at: number, tc: number) => { if (fresh) p.setValueAtTime(v, at); else p.setTargetAtTime(v, at, tc); };
    return {
      set: (s, at, tc = 0.016) => {
        for (let i = 0; i < oscs.length; i++) go(oscs[i].frequency, hz(s.m) * ratios[i], at, tc);
        go(low.frequency, s.cut, at, tc); go(band.frequency, s.air, at, tc); go(pan.pan, s.pan, at, tc); if (fresh) { for (const o of oscs) o.start(at); fresh = false; }
        tone.gain.setTargetAtTime(s.tone, at, tc); wind.gain.setTargetAtTime(s.wind, at, tc);
      },
      close: (fade = 0.03, at = ctx.currentTime) => {
        for (const g of [tone.gain, wind.gain]) { g.cancelScheduledValues(at); g.setTargetAtTime(0, at, fade / 3); }
        if (fresh) for (const o of oscs) o.start(at); for (const s of out.live) s.stop(at + fade * 2.5 + 0.02);
      },
    };
  }

  // ── one-shot noises
  /** Lower the music for a moment; a weaker dip never cancels a deeper one. */
  private dipTo(depth: number, seconds: number) {
    const t = this.ctx!.currentTime; if (depth >= 1 || (t < this.dip.until && depth > this.dip.depth)) return;
    this.dip.depth = depth; this.dip.until = t + seconds; const g = this.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(depth * this.bed, t, 0.01); g.setTargetAtTime(this.bed, t + seconds, 0.1);
  }
  private setBed(b: number) {
    if (b === this.bed) return;
    this.bed = b; const t = this.ctx!.currentTime, g = this.duck.gain;
    if (t >= this.dip.until) { g.cancelScheduledValues(t); g.setTargetAtTime(b, t, 0.07); } else { g.cancelScheduledValues(this.dip.until); g.setTargetAtTime(b, this.dip.until, 0.1); }
  }
  private channel(gain: number, pan: number, verb: number): Out {
    const ctx = this.ctx!, g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain(); g.gain.value = gain; p.pan.value = pan; w.gain.value = verb; g.connect(p); p.connect(this.sfx); p.connect(w); w.connect(this.verb);
    return { dest: g, live: new Set(), music: false, onEmpty: () => { g.disconnect(); p.disconnect(); w.disconnect(); } };
  }
  /** `x`: which one of a family (link of the chain, number of the hit), `at` seconds from now; `who` for voices. What comes later is made later. */
  private fx(name: Fx, pan = 0, x = 0, gain = 1, at = 0, who: Kind = 'lance') {
    if (at > 0.07) { this.later.push({ name, pan, x, gain, at: this.ctx!.currentTime + at, who }); return; }
    const t = this.ctx!.currentTime + at, was = this.last[name]; if ((was !== undefined && Math.abs(t - was) < ONCE) || this.live >= FULL) return;
    this.last[name] = t; const [trim, depth, seconds, verb] = FX[name], out = this.channel(trim * gain, clamp(pan, -0.8, 0.8), verb); if (SMALL.has(name)) out.most = CHATTER; this.dipTo(depth, seconds + at);
    this.sound(name, out, t, x, who); if (!out.live.size) out.onEmpty!();
  }
  private due(t: number) { const q = this.later; for (let i = 0; i < q.length; i++) if (q[i].at <= t + 0.03) { const e = q.splice(i--, 1)[0]; this.fx(e.name, e.pan, e.x, e.gain, Math.max(0, e.at - t), e.who); } }
  private sound(name: Fx, out: Out, t: number, x: number, who: Kind) {
    const v = 0.97 + Math.random() * 0.06, key = this.song, T = (o: Tone, at = 0) => this.t(out, t + at, o), N = (o: Noise, at = 0) => this.n(out, t + at, o);
    /** Note of the ladder of a chain, in the key of the moment. */
    const rung = (n: number) => degree(67 + key, SCALES.major, clamp(n, 0, 11));
    const bell = (m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m), dur, gain, attack: 0.003, pure: true }, at); T({ freq: hz(m) * 2.76, dur: dur * 0.4, gain: gain * 0.25, pure: true }, at); };
    const sweep = (from: number, to: number, dur: number, gain: number, q = 1.4, attack = 0.01, at = 0) => N({ dur, gain, attack, filter: { type: 'bandpass', freq: from * v, to: to * v, q } }, at);
    const thump = (from: number, to: number, dur: number, gain: number, at = 0) => T({ freq: from * v, to: to * v, glide: dur * 0.55, dur, gain, attack: 0.002, hold: dur * 0.12 }, at);
    const crunch = (freq: number, dur: number, gain: number, at = 0) => N({ dur, gain, attack: 0.001, rate: 0.6 * v, filter: { type: 'lowpass', freq: freq * v, to: freq * 0.22 } }, at);
    const snap = (gain: number, at = 0) => N({ dur: 0.05, gain: gain * 1.35, attack: 0.0015, filter: { type: 'bandpass', freq: 4800, q: 0.6 } }, at);
    const metal = (freqs: readonly number[], dur: number, gain: number, cut = 2600, at = 0) => freqs.forEach((f, i) => T({ type: 'square', freq: f * v, dur: dur * (1 - i * 0.13), gain: gain * (1 - i * 0.15), attack: 0.001, filter: { type: 'lowpass', freq: cut, to: cut * 0.35 } }, at));
    const boing = (m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m) * v, to: hz(m - 6), dur, gain, attack: 0.003, vib: { rate: 15, to: 8, depth: 420 } }, at); T({ type: 'sawtooth', freq: hz(m + 12) * v, to: hz(m + 6), dur: dur * 0.7, gain: gain * 0.25, attack: 0.003, vib: { rate: 15, to: 8, depth: 420 }, filter: { type: 'lowpass', freq: 2000, to: 500 } }, at); };
    const chord = (ms: readonly number[], dur: number, gain: number, at = 0, cut = 2600) => ms.forEach((m, i) => T({ type: 'sawtooth', freq: hz(m + key), detune: i * 5 - 6, dur, gain, attack: 0.02, hold: dur * 0.3, pure: true, filter: { type: 'lowpass', freq: 700, to: cut, time: 0.12 } }, at));
    /** What all good hits share: a crack, a fist in the belly, dust. */
    const punch = (from: number, to: number, w: number, at = 0) => { snap(1.05 * w, at); N({ dur: 0.075, gain: 1.15 * w, attack: 0.001, filter: { type: 'bandpass', freq: 1900 * v, to: 1100, q: 0.7 } }, at); thump(from, to, 0.2 + 0.14 * w, 0.72 * w, at); T({ type: 'triangle', freq: from * 2.1 * v, to: to * 1.6, glide: 0.07, dur: 0.13, gain: 0.5 * w, attack: 0.001 }, at); crunch(2600, 0.1 + 0.08 * w, 0.6 * w, at); };
    // ── what the Lantern is made of: fire, sparks, glass and tin, a rusty hinge, keys
    const fire = (from: number, to: number, dur: number, gain: number, at = 0, attack = 0.02) => N({ dur, gain, attack, rate: 0.6, filter: { type: 'bandpass', freq: from * v, to: to * v, q: 0.6 }, trem: { rate: 14, to: 8, depth: 0.5 } }, at);
    const crackle = (n: number, span: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) N({ dur: 0.014 + 0.016 * Math.random(), gain: gain * (0.45 + 0.75 * Math.random()), attack: 0.0015, filter: { type: 'bandpass', freq: 1900 + 2600 * Math.random(), q: 2.2 } }, at + span * (i + 0.8 * Math.random()) / n); };
    const tink = (f: number, dur: number, gain: number, at = 0) => T({ freq: f * v, dur, gain, attack: 0.0015 }, at);
    const hinge = (gain: number, at = 0) => { T({ type: 'triangle', freq: 1080 * v, to: 1620 * v, dur: 0.13, gain, attack: 0.03, hold: 0.04, vib: { rate: 13, to: 9, depth: 90 } }, at); T({ type: 'triangle', freq: 1520 * v, to: 1190 * v, dur: 0.1, gain: gain * 0.7, attack: 0.02 }, at + 0.15); };
    const jingle = (n: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) T({ type: 'triangle', freq: [2790, 3520, 3140, 4190][i % 4] * (0.96 + 0.08 * Math.random()), dur: 0.07 + 0.08 * Math.random(), gain: gain * (1 - 0.5 * i / n) * (0.6 + 0.5 * Math.random()), attack: 0.0015 }, at + 0.045 * i + 0.025 * Math.random()); };
    switch (name) {
      // ── the blow goes by; the loudest moment is the touch itself
      case 'low': sweep(1900, 260, 0.26, 0.9, 1.1, 0.006); fire(560, 170, 0.36, 0.75, 0, 0.006); crackle(2, 0.18, 0.35, 0.08); break;
      case 'high': sweep(3600, 800, 0.26, 0.9, 1.4, 0.006); fire(1700, 480, 0.34, 0.55, 0, 0.006); crackle(2, 0.18, 0.35, 0.08); break;
      case 'thrust': sweep(2400, 5200, 0.12, 0.7, 1.6, 0.004); sweep(4200, 700, 0.22, 0.6, 1.3, 0.004, 0.03); fire(1000, 260, 0.3, 0.7, 0, 0.005); crackle(2, 0.15, 0.35, 0.08); break;
      case 'slam': punch(190, 48, 1); crunch(1800, 0.42, 0.9); metal([117, 196, 311], 0.32, 0.13, 1500); for (let i = 0; i < 4; i++) N({ dur: 0.05, gain: 0.3 - i * 0.05, attack: 0.001, filter: { type: 'bandpass', freq: 900 + 500 * Math.random(), q: 3 } }, 0.12 + i * 0.07 + Math.random() * 0.03); break;
      case 'quakeHit': thump(170, 44, 0.5, 1); crunch(2200, 0.5, 0.9); metal([98, 147, 233], 0.3, 0.12, 1300); snap(0.4); break;
      case 'quake': sweep(260, 1300, 0.22, 0.8, 0.9, 0.01); thump(150, 90, 0.12, 0.14); break;
      case 'spin': sweep(2600, 300, 0.36, 1, 1, 0.006); thump(130, 70, 0.22, 0.4); break;
      case 'shoot': T({ type: 'sawtooth', freq: 330 * v, to: 294, dur: 0.24, gain: 0.3, attack: 0.001, vib: { rate: 60, to: 30, depth: 60 }, filter: { type: 'lowpass', freq: 4200, to: 500 } }); snap(0.4); sweep(1200, 3800, 0.14, 0.4, 2, 0.01); break;
      case 'shootHeavy': T({ type: 'sawtooth', freq: 147 * v, to: 124, dur: 0.42, gain: 0.42, attack: 0.001, vib: { rate: 44, to: 18, depth: 70 }, filter: { type: 'lowpass', freq: 3200, to: 300 } }); thump(170, 70, 0.24, 0.7); snap(0.5); bell(74 + key, 0.4, 0.16); break;
      case 'arrow': sweep(4400, 1300, 0.16, 0.8, 2, 0.004); T({ freq: 1900 * v, to: 900, dur: 0.12, gain: 0.12 }); break;
      case 'heavy': sweep(2600, 380, 0.3, 1, 1.1, 0.004); T({ type: 'sawtooth', freq: 330 * v, to: 140, dur: 0.24, gain: 0.16, filter: { type: 'lowpass', freq: 1800, to: 400 } }); break;
      // ── the hero moves
      case 'jump': T({ type: 'triangle', freq: 250 * v, to: 620 * v, dur: 0.18, gain: 0.3 }); sweep(500, 1900, 0.18, 0.4, 1.4, 0.03); break;
      case 'land': thump(190, 85, 0.13, 0.55); crunch(2600, 0.09, 0.5); for (let i = 0; i < 2; i++) T({ type: 'square', freq: (1900 + 700 * i) * v, dur: 0.05, gain: 0.035 }, 0.02 + i * 0.03); break;
      case 'dash': sweep(600, 2600, 0.19, 0.7, 1.3, 0.05); thump(170, 95, 0.07, 0.3); break;
      case 'duck': T({ type: 'triangle', freq: 420 * v, to: 180 * v, dur: 0.16, gain: 0.3 }); sweep(1500, 380, 0.2, 0.4, 1.3, 0.02); break;
      case 'step': thump(150 + 25 * x, 85, 0.06, 0.4); N({ dur: 0.04, gain: 0.25, attack: 0.002, filter: { type: 'bandpass', freq: 1600 + 300 * x, q: 1.2 } }); break;
      case 'shieldOn': [62, 67, 74].forEach((m, i) => T({ type: 'triangle', freq: hz(m + key - 5), to: hz(m + key), glide: 0.08, dur: 0.3, gain: 0.2, attack: 0.012, vib: { rate: 17, depth: 22 } }, i * 0.02)); sweep(800, 3200, 0.2, 0.22, 2, 0.06); break;
      case 'shieldOff': T({ type: 'triangle', freq: hz(71 + key), to: hz(62 + key), dur: 0.18, gain: 0.22, attack: 0.01 }); break;
      // ── out of the way: two notes that say "now you"
      case 'dodge': bell(74 + key, 0.16, 0.24); bell(79 + key, 0.32, 0.3, 0.075); break;
      case 'perfect': [74, 79, 83, 86].forEach((m, i) => bell(m + key, 0.5 + 0.12 * i, 0.22, i * 0.045)); T({ type: 'triangle', freq: hz(67 + key), to: hz(55 + key), glide: 0.3, dur: 0.5, gain: 0.24, attack: 0.01, hold: 0.12 }); sweep(3400, 420, 0.36, 0.5, 1.6, 0.02); break;
      case 'block': punch(220, 85, 0.75); metal([392, 587, 932, 1397], 0.34, 0.13, 4200); bell(79 + key, 0.45, 0.2, 0.02); break;
      // ── sword
      case 'swing': sweep(600, 3000, 0.18, 0.8, 1.6, 0.06); break;
      case 'swingSmash': T({ type: 'sawtooth', freq: 620, to: 180, dur: 0.24, gain: 0.12, attack: 0.05, filter: { type: 'lowpass', freq: 2400 } }); sweep(3600, 500, 0.26, 0.8, 1.2, 0.14); break;
      case 'swingLegs': sweep(420, 1500, 0.24, 0.9, 1.3, 0.13); T({ type: 'sawtooth', freq: 110, to: 220, dur: 0.22, gain: 0.14, attack: 0.1, filter: { type: 'lowpass', freq: 900 } }); break;
      case 'swingFlank': sweep(900, 4200, 0.2, 0.9, 1.8, 0.12); T({ type: 'sawtooth', freq: 220, to: 440, dur: 0.18, gain: 0.1, attack: 0.1, filter: { type: 'lowpass', freq: 1800 } }); break;
      case 'swingReturn': sweep(1200, 3400, 0.16, 0.8, 1.4, 0.09); snap(0.18, 0.13); metal([1175, 1760], 0.12, 0.09, 5000, 0.13); break;
      // ── four ripostes, four materials; the bell climbs with the chain
      case 'smash': punch(180, 58, 1.15); thump(105, 72, 0.42, 0.55, 0.01); crunch(5200, 0.24, 0.9); metal([349, 523, 932], 0.3, 0.16, 5200); bell(rung(x), 0.5, 0.34); bell(rung(x) - 12, 0.4, 0.2); break;
      case 'legs': punch(210, 80, 0.85); N({ dur: 0.05, gain: 0.7, attack: 0.001, filter: { type: 'bandpass', freq: 2200 * v, q: 1.2 } }); N({ dur: 0.08, gain: 1.1, attack: 0.001, filter: { type: 'bandpass', freq: 3400 * v, q: 1 } }, 0.055); T({ type: 'triangle', freq: hz(rung(x) - 12), to: hz(rung(x)), glide: 0.1, dur: 0.26, gain: 0.3, attack: 0.004, pure: true }, 0.03); bell(rung(x), 0.35, 0.24, 0.09); break;
      case 'flank': punch(230, 74, 0.95); sweep(5200, 1300, 0.2, 0.7, 1.4, 0.003); metal([587, 880, 1319, 2217], 0.4, 0.19, 8000); bell(rung(x), 0.5, 0.32); bell(rung(x + 2), 0.4, 0.18, 0.03); break;
      case 'return': punch(200, 70, 0.9); metal([440, 660, 990, 1480, 2640], 0.55, 0.16, 8000); T({ type: 'sawtooth', freq: hz(rung(x) - 24), to: hz(rung(x)), glide: 0.12, dur: 0.26, gain: 0.14, pure: true, filter: { type: 'lowpass', freq: 1200, to: 4200, time: 0.12 } }); [0, 2, 4].forEach((n, i) => bell(rung(x + n), 0.45, 0.2, 0.03 + i * 0.035)); break;
      case 'burst': punch(210 + 9 * x, 80, 0.75); metal([523 + 50 * x, 880 + 80 * x, 1661 + 90 * x], 0.16, 0.17, 7000); bell(rung(x), 0.24, 0.32); break;
      case 'burstLast': punch(170, 55, 1.2); thump(100, 66, 0.5, 0.6, 0.01); crunch(2600, 0.36, 0.7); metal([392, 523, 784, 1568], 0.45, 0.17, 7000); chord([55, 62, 67, 71], 0.6, 0.09, 0.01, 3600); [5, 6, 7].forEach((n, i) => bell(rung(n), 0.6, 0.22, i * 0.03)); break;
      case 'nick': punch(260, 110, 0.5); sweep(5200, 2200, 0.09, 0.5, 2, 0.002); bell(rung(x + 1), 0.18, 0.24); break;
      case 'clang': metal([466, 740, 1109, 1661], 0.24, 0.13, 3400); T({ type: 'triangle', freq: 1245 * v, dur: 0.3, gain: 0.16, vib: { rate: 26, depth: 45 } }); N({ dur: 0.04, gain: 0.5, attack: 0.001, filter: { type: 'bandpass', freq: 2600, q: 1.5 } }); break;
      // ── the special
      case 'special': sweep(260, 5200, 0.27, 1, 1, 0.22); T({ type: 'sawtooth', freq: hz(43 + key), to: hz(79 + key), dur: 0.26, gain: 0.22, attack: 0.16, filter: { type: 'lowpass', freq: 500, to: 5000 } }); [74, 79, 86].forEach((m, i) => bell(m + key, 0.3, 0.14, i * 0.06)); break;
      case 'specialHit': // a door of light slams open: the blow, the chord over it, and stars raining for a second
        punch(170, 50, 1.25); thump(98, 58, 0.8, 0.45, 0.01); crunch(3600, 0.7, 0.9); N({ dur: 1.3, gain: 0.4, attack: 0.03, hold: 0.2, filter: { type: 'bandpass', freq: 3800, to: 500, q: 0.6 } }, 0.04);
        chord([43, 55, 62, 67, 71, 74], 1.6, 0.105, 0.03, 4200); for (let i = 0; i < 8; i++) T({ type: 'triangle', freq: hz(rung(11 - (i * 3) % 7 + (i >> 2)) + 12), dur: 0.5, gain: 0.12, attack: 0.003, pure: true }, 0.28 + i * 0.085); break;
      case 'ready': [67, 71, 74, 79].forEach((m, i) => { bell(m + key, i > 2 ? 0.9 : 0.25, 0.26, i * 0.085); T({ type: 'sawtooth', freq: hz(m + key), dur: i > 2 ? 0.6 : 0.12, gain: 0.1, attack: 0.008, hold: i > 2 ? 0.25 : 0.04, pure: true, filter: { type: 'lowpass', freq: 1000, to: 3600, time: 0.06 } }, i * 0.085); }); sweep(900, 5200, 0.5, 0.2, 1.6, 0.3); break;
      case 'raise': bell(79 + key, 0.8, 0.24); bell(86 + key, 0.9, 0.16, 0.05); break;
      // ── the guards in trouble
      case 'friend': // the wrong head: coconut, spring, a whistle that goes down, birds
        punch(200, 70, 1); T({ type: 'triangle', freq: 520 * v, to: 400, dur: 0.16, gain: 0.6, attack: 0.001 }); T({ freq: 1180 * v, to: 980, dur: 0.09, gain: 0.3, attack: 0.001 }); metal([349, 554], 0.3, 0.1, 2400); boing(57, 0.7, 0.42, 0.08);
        T({ freq: 1500, to: 420, dur: 0.5, gain: 0.2, attack: 0.03, hold: 0.25, vib: { rate: 9, depth: 45 } }, 0.3); for (let i = 0; i < 4; i++) T({ freq: 2100 + 280 * (i % 2), to: 2900, dur: 0.07, gain: 0.13, attack: 0.01 }, 0.75 + i * 0.11); break;
      case 'plate': // off it flies, and rolls on its rim like a lid
        punch(240, 110, 0.6); metal([523, 784, 1175], 0.4, 0.14, 5200); T({ freq: 700, to: 1700, dur: 0.3, gain: 0.12, attack: 0.03, trem: { rate: 22, depth: 0.8 } }, 0.03); for (let i = 0; i < 6; i++) metal([(i % 2 ? 1046 : 740) + 18 * i], 0.1, 0.17 * 0.86 ** i, 5200, 0.38 + 0.34 * (1 - 0.72 ** i)); break;
      case 'tug': N({ dur: 0.2, gain: 0.5, attack: 0.1, filter: { type: 'bandpass', freq: 420 + 60 * x, to: 900, q: 7 } }); T({ type: 'sawtooth', freq: 92 * v, to: 138, dur: 0.24, gain: 0.26, attack: 0.05, trem: { rate: 23, depth: 0.6 }, filter: { type: 'bandpass', freq: 520, to: 800, q: 1.4 } }); boing(50 + 2 * (x % 3), 0.32, 0.3, 0.2); break;
      case 'pop': T({ type: 'triangle', freq: 240, to: 900, dur: 0.07, gain: 0.6, attack: 0.002 }); N({ dur: 0.05, gain: 0.4, attack: 0.001, filter: { type: 'bandpass', freq: 1200, q: 1.5 } }, 0.05); boing(62, 0.35, 0.2, 0.06); break;
      case 'open': T({ freq: hz(79 + key), to: hz(62 + key), dur: 0.42, gain: 0.26, attack: 0.02, hold: 0.2, vib: { rate: 8, depth: 40 } }); for (let i = 0; i < 2; i++) N({ dur: 0.26, gain: 0.45, attack: 0.09, filter: { type: 'bandpass', freq: 1300, to: 520, q: 1.6 } }, 0.32 + i * 0.36); break;
      case 'flare': fire(260, 1300, 0.2, 0.8, 0, 0.05); break; // his flame catches: a blow begins
      case 'glass': { // on top of the fist: a pane that sings, a tin hat, and what rattles inside; x = how big
        const w = 0.86 + 0.07 * x; for (let i = 0; i < 2 + (x > 1 ? 1 : 0); i++) tink([1870, 2795, 4180][i], 0.17 + 0.07 * x - 0.03 * i, 0.3 * w * (1 - 0.28 * i));
        metal([612, 1013], 0.1 + 0.03 * x, 0.17 * w, 2300); for (let i = 0; i < x; i++) tink(3340 - 420 * i, 0.06, 0.13 * w, 0.06 + 0.055 * i); break;
      }
      case 'keys': jingle(6, 0.32); break;
      case 'fall': punch(150, 55, 0.8); for (let i = 0; i < 6; i++) metal([[311, 466], [392, 622], [262, 415]][i % 3], 0.16, 0.13 * (1 - i * 0.1), 2600, 0.1 + i * 0.085 + Math.random() * 0.02); thump(130, 70, 0.2, 0.6, 0.42); break;
      case 'enter': // chains of the gate, and how he comes in
        for (let i = 0; i < 6; i++) metal([370 + 40 * (i % 2), 830], 0.07, 0.07, 3200, i * 0.09); N({ dur: 0.7, gain: 0.35, attack: 0.2, rate: 0.5, filter: { type: 'bandpass', freq: 240, to: 420, q: 2 } });
        if (who === 'hammer') for (let i = 0; i < 3; i++) { thump(150, 58, 0.26, 0.8, 0.35 + i * 0.3); crunch(1200, 0.14, 0.5, 0.35 + i * 0.3); } else if (who === 'lance') { // falls from above, lands with a clank, the keys dance, the flame flares up
          sweep(2600, 420, 0.4, 0.26, 1.2, 0.2); thump(170, 68, 0.22, 0.34, 0.38); metal([392, 612, 1013], 0.2, 0.045, 2600, 0.38); fire(280, 1200, 0.55, 0.22, 0.42, 0.16); jingle(6, 0.085, 0.42);
        }
        else for (let i = 0; i < 3; i++) T({ type: 'triangle', freq: hz(74 + key + [0, 5, 9][i]), dur: 0.2, gain: 0.26, attack: 0.02, vib: { rate: 6, depth: 20 } }, 0.35 + i * 0.13); break;
      // ── states
      case 'hurt': thump(160, 62, 0.28, 1); crunch(1100, 0.18, 0.7); snap(0.3); for (const d of [0, 1]) T({ type: 'triangle', freq: hz(64 + key + d), to: hz(52 + key + d), dur: 0.36, gain: 0.32, pure: true, filter: { type: 'lowpass', freq: 2200, to: 500 } }, 0.02); T({ type: 'sine', freq: 1500, to: 700, dur: 0.22, gain: 0.12 }, 0.1); break;
      case 'won': thump(150, 60, 0.4, 0.5); for (let i = 0; i < 10; i++) bell(degree(67, SCALES.major, i), 0.6, 0.17, 0.05 + i * 0.055); N({ dur: 1.3, gain: 0.14, attack: 0.02, filter: { type: 'bandpass', freq: 5200, to: 2800, q: 0.6 } }); break;
      case 'lost': [67, 64, 62, 67].forEach((m, i) => { T({ type: 'triangle', freq: hz(m), dur: 0.8, gain: 0.3, attack: 0.04, pure: true }, i * 0.28); T({ type: 'sine', freq: hz(m - 12), dur: 0.8, gain: 0.2, attack: 0.04, pure: true }, i * 0.28); }); break; // warm, ends upwards: once more
      case 'retry': [67, 74, 79].forEach((m, i) => bell(m + key, 0.35, 0.3, i * 0.08)); break;
      case 'pause': [74, 67].forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008, pure: true }, i * 0.11)); break;
      case 'resume': [67, 74].forEach((m, i) => T({ freq: hz(m), dur: 0.26, gain: 0.3, attack: 0.008, pure: true }, i * 0.1)); break;
      case 'say': case 'cry': case 'laugh': case 'beaten':
        if (who !== 'lance') { if (SPOKEN) this.speak(out, t, name, who, x); break; }
        if (SPOKEN) this.flame(out, t, phrase(name, x));
        if (name === 'cry') { for (let i = 0; i < 2; i++) tink([2380, 3170][i], 0.09, 0.13, 0.03 + 0.06 * i); hinge(0.13, 0.2); }
        else if (name === 'laugh') { crackle(9, 0.74, 0.5, 0.03); hinge(0.1, 0.62); }
        else if (name === 'beaten') { // blown out: "fff", a last spark, and the little roof falls shut
          N({ dur: 0.55, gain: 0.44, attack: 0.03, hold: 0.08, filter: { type: 'bandpass', freq: 3000, to: 620, q: 0.7 } }, 0.95); N({ dur: 0.3, gain: 0.13, attack: 0.02, filter: { type: 'highpass', freq: 4200 } }, 0.95); crackle(2, 0.2, 0.35, 1.3); hinge(0.12, 1.22); tink(2380, 0.16, 0.14, 1.5);
        }
        break;
      case 'knock': break; // see knock()
    }
  }
  /** The Lantern speaks: ONE breath and one hollow pipe for the whole sentence, shaped into syllables by a mouth; the panes around it hum along. */
  private flame(out: Out, t: number, words: readonly Word[]) {
    if (this.crowded(out)) return;
    const ctx = this.ctx!, nodes: AudioNode[] = [], node = <N extends AudioNode>(x: N, to?: AudioNode) => { nodes.push(x); if (to) x.connect(to); return x; }, gain = (v: number, to?: AudioNode) => { const g = node(ctx.createGain(), to); g.gain.value = v; return g; };
    const band = (f: number, q: number, level: number, from: AudioNode, to: AudioNode) => { const b = node(ctx.createBiquadFilter(), gain(level, to)); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; from.connect(b); return b; };
    const last = words[words.length - 1], end = last.at + last.dur, voice = gain(FLAME, out.dest), env = gain(0, voice), mix = gain(1), src = ctx.createBufferSource(), pipe = ctx.createOscillator(), v = 0.97 + Math.random() * 0.06;
    const f1 = band(MOUTH[words[0].mouth][0], 3, 1, mix, env), f2 = band(MOUTH[words[0].mouth][1], 4.5, 0.6, mix, env); band(1870, 26, 0.55, mix, env); band(2795, 30, 0.4, mix, env); // glass
    src.buffer = this.noiseBuf; src.loop = true; src.connect(gain(1.5, mix)); pipe.type = 'square'; pipe.connect(gain(0.36, mix)); this.bend.connect(pipe.detune);
    const puff = gain(0, voice); band(1900, 0.7, 1, src, puff); // the "h"
    env.gain.setValueAtTime(0, t); puff.gain.setValueAtTime(0, t);
    for (const w of words) {
      const a = t + w.at, z = a + w.dur, [x, y] = MOUTH[w.mouth]; pipe.frequency.setValueAtTime(hz(w.m) * v, a); pipe.frequency.exponentialRampToValueAtTime(hz(w.to) * v, z); f1.frequency.setTargetAtTime(x, a, 0.012); f2.frequency.setTargetAtTime(y, a, 0.018);
      env.gain.setValueAtTime(0, a); env.gain.linearRampToValueAtTime(w.g, a + Math.min(0.035, w.dur * 0.35)); env.gain.setValueAtTime(w.g, a + w.dur * 0.6); env.gain.linearRampToValueAtTime(0, z);
      puff.gain.setValueAtTime(0, a); puff.gain.linearRampToValueAtTime(0.4 * w.h * w.g, a + 0.018); puff.gain.linearRampToValueAtTime(0, a + Math.min(0.075, w.dur));
    }
    this.lfo(out, { rate: 9, to: 7, depth: 0 }, 0.16 * FLAME, voice.gain, t, end, nodes);
    this.count(out, src, nodes); this.count(out, pipe, []); src.start(t, Math.random()); pipe.start(t); src.stop(t + end + 0.03); pipe.stop(t + end + 0.03);
  }
  /** The others: a belly, a string. `n` syllables; one shaking hand for the whole sentence. */
  private speak(out: Out, t: number, mood: Mood, who: Exclude<Kind, 'lance'>, n: number) {
    const ctx = this.ctx!, say = mood === 'say', gasp = mood === 'cry', laugh = mood === 'laugh', w: Wave = who === 'hammer' ? { rate: 21, depth: 0.4 } : { rate: laugh ? 55 : 24, to: mood === 'beaten' ? 9 : undefined, depth: 0.95 };
    const am = ctx.createGain(), sub: Out = { ...out, dest: am, onEmpty: () => { am.disconnect(); out.onEmpty!(); } }; am.gain.value = 1 - w.depth / 2; am.connect(out.dest);
    const loud = { hammer: 1.25, bow: 0.95 }[who], v = 0.97 + Math.random() * 0.06, tune = (i: number) => [0, 4, 2, 7, -1, 5, 3][(i * 5 + n) % 7]; let end = 0;
    const T = (at: number, o: Tone) => { end = Math.max(end, at + o.dur); this.t(sub, t + at, { ...o, gain: o.gain * loud }); };
    if (who === 'hammer') {
      const mm = (at: number, m: number, to: number, dur: number, open = 800) => T(at, { type: 'sawtooth', freq: hz(m) * v, to: hz(to) * v, dur, gain: 0.5, attack: 0.02, hold: dur * 0.45, filter: { type: 'bandpass', freq: 420, to: open, q: 0.9 } });
      if (say) for (let i = 0; i < n; i++) mm(i * 0.14, 43 + tune(i), 41 + tune(i), 0.125); else if (gasp) mm(0, 57, 43, 0.3, 1200); else if (laugh) for (let i = 0; i < 4; i++) mm(i * 0.17, 50 - i, 45 - i, 0.13, 1000); else { mm(0, 52, 45, 0.3, 1000); mm(0.32, 47, 33, 0.8, 300); }
    } else { // three rubs of the wings make one chirp
      const cri = (at: number, m: number, dur = 0.125) => T(at, { type: 'triangle', freq: hz(m) * v, to: hz(m + 1.5) * v, dur, gain: 0.32, attack: 0.008, hold: dur * 0.6 });
      if (say) for (let i = 0; i < Math.ceil(n * 0.7); i++) cri(i * 0.17, 91 + tune(i) / 2); else if (gasp) { T(0, { type: 'sawtooth', freq: hz(76), to: hz(93), dur: 0.12, gain: 0.3, filter: { type: 'bandpass', freq: 2400, q: 1 } }); cri(0.13, 96, 0.16); } else if (laugh) for (let i = 0; i < 6; i++) cri(i * 0.085, 95 - (i % 3) * 2, 0.06);
      else { for (let i = 0; i < 6; i++) cri(0.09 * i + 0.022 * i * i, 95 - 2 * i, 0.09); this.t(out, t + 0.1, { type: 'sawtooth', freq: hz(79), to: hz(55), dur: 1.05, gain: 0.26, attack: 0.03, hold: 0.4, vib: { rate: 7, depth: 55 }, filter: { type: 'lowpass', freq: 2400, to: 700 } }); }
    }
    if (out.live.size) this.lfo(sub, w, w.depth / 2, am.gain, t, end + 0.03, []); else am.disconnect();
  }
  /** Who talks is not interrupted, except by pain. */
  private talk(mood: Mood, g: GuardView | undefined, v: GuardsView, n = 0, at = 0, sure = false) {
    if (!g) return; const now = this.ctx!.currentTime; if (!sure && now + at < this.spoke) return;
    this.spoke = now + at + (mood === 'say' ? n * 0.13 : 0.5);
    this.fx(mood, screenPan(v, g.x, g.z), n, 1, at, g.kind);
  }
  /** One knock: the first sign of a blow says at once which family it is; three more count down, and the third leads into the touch. */
  private knock(w: Warning, n: number, at: number, soft: number) {
    const out = this.channel(FX.knock[0] * soft, w.pan, FX.knock[3]), t = this.ctx!.currentTime + at, a = ANSWERS[w.blow][0], m = COUNT[a][n > 1 ? 1 : 0] + this.song, T = (o: Tone) => this.t(out, t, { ...o, pure: true });
    if (a === 'jump') { T({ freq: hz(m) * 1.7, to: hz(m), glide: 0.05, dur: 0.17, gain: 0.75, attack: 0.002 }); T({ type: 'triangle', freq: hz(m + 12), dur: 0.1, gain: 0.3 }); this.n(out, t, { dur: 0.04, gain: 0.3, attack: 0.001, filter: { type: 'bandpass', freq: 700, q: 1 } }); }
    else if (a === 'duck') { T({ type: 'triangle', freq: hz(m), dur: 0.13, gain: 0.34, attack: 0.002 }); T({ freq: hz(m) * 2.76, dur: 0.05, gain: 0.08 }); }
    else if (a === 'side') { T({ type: 'square', freq: hz(m), dur: 0.1, gain: 0.17, attack: 0.002, filter: { type: 'lowpass', freq: 2400, to: 900 } }); T({ type: 'triangle', freq: hz(m + 7), dur: 0.08, gain: 0.16 }); }
    else { this.n(out, t, { dur: 0.05, gain: 0.7, attack: 0.001, filter: { type: 'bandpass', freq: n > 1 ? 2600 : 1900, q: 4 } }); T({ type: 'triangle', freq: hz(m), dur: 0.09, gain: 0.26, attack: 0.002 }); }
  }

  // ── held voices
  private endWarning(w: Warning, fade = 0.04) { if (!w.sealed) w.voice.close(fade); w.sealed = true; }
  /** Ends what sounds only as long as the fight feeds it: left without a word, it would hum on in the menus. */
  private hush() { if (!this.ctx) return; for (const w of this.warnings) this.endWarning(w); this.warnings.length = this.later.length = 0; this.setBed(1); for (const k in this.held) this.drop(k as Hum, 0.1); }
  private drop(k: Hum, fade: number) { const h = this.held[k]; if (h) { h.close(fade); delete this.held[k]; } }

  private feedWarnings(v: GuardsView, t: number) {
    const all = this.warnings, play = v.state === 'play', pace = Math.max(0.05, v.pace);
    for (const w of all) w.seen = false;
    if (play) for (const g of v.guards) {
      if (!g.blow || g.left <= 0 || (g.act !== 'warn' && g.act !== 'strike')) continue;
      let w = all.find((o) => o.id === g.id && o.blow === g.blow && o.nth === g.nth);
      if (!w) { if (g.act !== 'warn' || g.left < 0.06) continue; const total = g.left + g.since; w = { id: g.id, blow: g.blow, nth: g.nth, voice: this.hold(...TIMBRE[g.blow]), total, touch: 0, fly: false, knocks: knocks(total), next: 0, seen: true, sealed: false, pan: 0 }; all.push(w); this.knock(w, 0, 0, 0.9); if (g.kind === 'lance') this.fx('flare', w.pan); }
      w.seen = true; w.touch = v.time + g.left; w.fly = g.act === 'strike'; w.pan = clamp((v.guards.length > 1 ? screenPan(v, g.x, g.z) : 0) + 0.3 * g.from, -0.8, 0.8);
    }
    let soon = Infinity;
    for (let i = 0; i < all.length; i++) {
      const w = all[i];
      // he draws the next arrow while this one is still in the air
      if (!w.seen && play && (w.blow === 'arrow' || w.blow === 'heavy') && w.fly && v.shots.some((s) => !s.mine)) w.seen = true;
      // heard when it is due, not when the loudspeaker gets to it
      const late = this.offline ? 0 : Math.min(0.12, (this.ctx as AudioContext).outputLatency || 0), left = w.touch - v.time - late * v.pace;
      if (left <= 0 || !w.seen) { if (left <= 0 && w.seen && !w.sealed) this.fx(w.blow, w.pan * 0.6); this.endWarning(w, left <= 0 ? 0.02 : 0.05); all.splice(i--, 1); continue; }
      soon = Math.min(soon, left); if (w.sealed || !v.pace) continue;
      const s = warnShape(w.blow, clamp(1 - left / w.total), v.guards.length > 1 ? (w.pan < 0 ? -1 : 1) : w.pan < 0 ? -1 : 1, w.fly, this.shape), second = all.some((o) => o !== w && !o.sealed && o.touch < w.touch) ? 0.6 : 1;
      s.tone *= WARN[w.blow] * second; s.wind *= WARN[w.blow] * second; s.pan = clamp(s.pan + (v.guards.length > 1 ? w.pan : 0), -0.9, 0.9); w.voice.set(s, t);
      for (; w.next < 3 && left - 0.06 * pace <= w.knocks[w.next]; w.next++) { const wait = left - w.knocks[w.next]; if (wait > -0.04) this.knock(w, w.next, Math.max(0, wait) / pace, second); }
      // the last moment is written ahead, so that it does not hang on the beat of the pictures
      if (left / pace < 0.045) { w.sealed = true; w.voice.close(0.018, t + left / pace); this.fx(w.blow, w.pan * 0.6, 0, 1, left / pace); }
    }
    // two guards at full strength play loudest of all, and still have to make way
    this.setBed(!play || soon === Infinity ? 1 : (soon < 0.5 ? 0.58 : 0.7) * (this.round === 3 && this.level > 2 ? 0.74 : 1));
  }

  /** Call once per frame. Warnings follow v.time, everything else the clock of the sound card; `dt` is not used. */
  update(v: GuardsView, _dt = 0) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return;
    const t = this.ctx!.currentTime, h = v.hero, play = v.state === 'play', s = this.shape, dead = v.guards.every((g) => g.act === 'beaten');
    // the noises sink with the clock, the beat does not; the band only steps back
    const cents = play && v.pace < 0.95 ? (v.pace ? clamp(520 * Math.log2(v.pace), -900, 0) : -600) : 0; if (cents !== this.bent) { this.bend.offset.cancelScheduledValues(t); this.bend.offset.setTargetAtTime(cents, t, cents < this.bent ? 0.03 : 0.05); this.bent = cents; }
    const up = play && (h.act === 'raise' || (h.act === 'special' && h.since < SPECIAL.land + 0.02)), door = up ? (h.act === 'raise' && h.since > 2.4 ? 0.35 : 0) : 1;
    if (door !== this.door) { if (door === 1 && !this.door) this.boost = true; this.door = door; const g = this.gate.gain; g.cancelScheduledValues(t); g.setTargetAtTime(door, t, door === 1 ? 0.03 : 0.07); }
    if (v.pace > 0 || !play) {
      const thin = play && v.pace < 0.8 && !dead, muffle = thin ? 1700 : v.state === 'paused' || v.state === 'lost' ? 700 : OPEN;
      if (thin !== this.thinned) { this.thinned = thin; for (const g of [this.thinD.gain, this.thinK.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(thin ? 0.16 : 1, t, thin ? 0.03 : 0.07); } }
      if (muffle !== this.muffled) { this.muffled = muffle; this.tone.frequency.cancelScheduledValues(t); this.tone.frequency.setTargetAtTime(muffle, t, 0.05); }
    }
    this.pump(); this.due(t); this.feedWarnings(v, t);
    if (up && h.act === 'raise') { // everybody draws one breath, and holds it
      const k = clamp(h.since / 0.5); s.m = 55 + this.song; s.tone = 0.03 + 0.11 * k * (1 + 0.1 * Math.sin(t * 5)); s.cut = 500 + 1900 * k; s.air = 600 + 2600 * k; s.wind = 0.3 * Math.sin(Math.PI * clamp(h.since / 0.55)) + 0.05; s.pan = 0;
      (this.held.raise ??= this.hold(['sawtooth', 'sawtooth', 'sawtooth', 'triangle'], [1, 1.498, 2.004, 2.52], null, 0.5, 1.2)).set(s, t, 0.05);
    } else this.drop('raise', 0.08);
    if (play && h.shield) { s.m = 50 + this.song; s.tone = 0.045; s.cut = 1000; s.air = 1700; s.wind = 0.02; s.pan = 0; (this.held.shield ??= this.hold(['sawtooth', 'triangle', 'triangle'], [1, 1.5, 2.005], null, 0.25)).set(s, t, 0.05); } else this.drop('shield', 0.1);
    const back = play ? v.shots.find((o) => o.mine) : undefined; // his own arrow on its way home
    if (back) { s.m = 76 + this.song; s.tone = 0.16; s.cut = 3600; s.air = 2400; s.wind = 0.3; s.pan = screenPan(v, back.x, back.z); (this.held.shot ??= this.hold(['triangle', 'sawtooth'], [1, 1.5], { rate: 25, depth: 0.5 })).set(s, t, 0.02); } else this.drop('shot', 0.03);
    // the hammer does not come out
    const g = v.guards.find((o) => o.kind === 'hammer'), stuck = play && g?.act === 'after' && g.blow === 'slam';
    if (stuck && g) { if (!this.stuck) this.tugAt = 0.38; if (g.since >= this.tugAt) { this.fx('tug', screenPan(v, g.x, g.z), Math.round(this.tugAt * 2)); this.tugAt += 0.55; } } else if (this.stuck && play && g?.act !== 'beaten' && g?.act !== 'hurt') this.fx('pop', g ? screenPan(v, g.x, g.z) : 0);
    this.stuck = stuck;
    // his feet, by the way they have gone
    const a = this.at, d = Math.hypot(h.x - a.x, h.z - a.z), dg = v.time - a.time; a.x = h.x; a.z = h.z; a.time = v.time;
    if (play && h.act === 'move' && h.y < 0.05 && dg > 0 && dg < 0.2 && d / dg > 0.7 && d < 0.6) { a.way += d; if (a.way > 0.62) { a.way = 0; a.side = -a.side; this.fx('step', a.side * 0.12, a.side > 0 ? 1 : 0); } } else a.way = 0.4;
  }

  onEvent(e: GuardsEvent, v: GuardsView) {
    this.view = v; if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry') this.hush();
    if (!this.ready()) return;
    const who = (id: number) => v.guards.find((g) => g.id === id), pan = (id: number) => { const g = who(id); return g ? screenPan(v, g.x, g.z) * 0.7 : 0; }, h = v.hero;
    switch (e.type) {
      case 'round': this.bursts = this.nicks = 0; if (e.index === 3) { this.fx('enter', 0, 0, 1, 0, 'hammer'); this.fx('keys', screenPan(v, v.guards[0].x, v.guards[0].z), 0, 1, 0.42); this.talk('laugh', v.guards[0], v, 0, 0.5, true); } else this.fx('enter', 0, 0, 1, 0, v.guards[0].kind); break;
      case 'warn': if (e.nth === 1) this.nicks = 0; break; // the view tells the same, and better
      case 'strike': if (e.blow === 'quake') this.fx('quakeHit', pan(e.id)); else if (e.blow === 'arrow') this.fx('shoot', pan(e.id)); else if (e.blow === 'heavy') this.fx('shootHeavy', pan(e.id)); break;
      case 'dash': this.fx('dash', e.dir * 0.45); break;
      case 'land': if (h.riposte !== 'smash') this.fx('land'); break;
      case 'shield': this.fx(e.on ? 'shieldOn' : 'shieldOff'); break;
      case 'evade': if (e.answer === 'shield') this.fx('block'); if (e.perfect) this.fx('perfect'); else if (e.answer !== 'shield') this.fx('dodge'); break;
      case 'slash': this.fx(h.riposte ? SWING[h.riposte] : 'swing', 0.25 * Math.cos(e.degrees * Math.PI / 180), 0, h.riposte || v.chance?.what !== 'burst' ? 1 : 0.6); break;
      case 'hit': this.hit(e, v, pan(e.id)); break;
      case 'clang': this.fx('clang', pan(e.id)); break;
      case 'open': this.bursts = 0; this.fx('open', pan(e.id)); break;
      case 'plate': this.fx('plate', pan(e.id) + 0.3, 0, 1, this.ctx.currentTime - (this.last.specialHit ?? -9) < 0.1 ? 0.34 : 0.09); break;
      case 'beaten': this.fx('fall', pan(e.id), 0, 1, 0.42); if (who(e.id)?.kind === 'lance') this.fx('keys', pan(e.id), 0, 1, 0.85); this.talk('beaten', who(e.id), v, 0, 0.6, true); break;
      case 'hurt': this.fx('hurt'); if (e.hearts > 0) this.talk('laugh', who(v.focus), v, 0, 0.3); break;
      case 'won': this.fx('won'); break;
      case 'lost': this.fx('lost'); this.breakOff(0.9); break;
      case 'say': this.talk('say', who(v.focus), v, clamp(Math.round(e.text.ro.length / 5), 3, 9), 0.1, true); break;
      case 'jump': case 'duck': case 'ready': case 'raise': case 'special': case 'retry': case 'pause': case 'resume': this.fx(e.type); break;
    }
  }
  private hit(e: Extract<GuardsEvent, { type: 'hit' }>, v: GuardsView, pan: number) {
    const g = v.guards.find((o) => o.id === e.id), rung = Math.max(0, e.chain - 1), cry = (at = 0.05) => this.talk('cry', g, v, 0, at);
    if (g?.kind === 'lance' && e.by !== 'special') this.fx('glass', pan, e.by !== 'burst' ? 2 : e.power >= BURST.lastPower ? 1 : 0);
    switch (e.by) {
      case 'burst':
        if (e.power === NICK.power) this.fx('nick', pan, this.nicks++); else if (e.power >= BURST.lastPower) { this.fx('burstLast', pan); this.bursts = 0; cry(0.08); } else { this.fx('burst', pan, this.bursts++); if (this.bursts % 2) cry(0.04); }
        break;
      case 'special': this.bursts = 0; this.fx('specialHit', pan * 0.5); cry(0.3); break;
      case 'friend': this.bursts = 0; this.fx('friend', pan); cry(0.22); { const o = v.guards.find((q) => q.id !== e.id); if (o) this.fx('say', screenPan(v, o.x, o.z), 2, 0.8, 0.9, o.kind); } break;
      default: this.fx(e.by, pan, Math.min(9, rung), 1); cry();
    }
  }

  // ── music
  setMusic(on: 'guards' | null) { this.wanted = on; if (!on) { if (this.ctx) this.stopMusic(0.4); } else this.pump(); }
  /** The band falls silent at once and comes back on a beat after `silence` s with what belongs to the new moment. */
  private breakOff(silence = 0.25) { if (this.epoch) { this.stopMusic(0.09); this.cut = silence; } }
  private stopMusic(fade: number) {
    const e = this.epoch; if (!e) return; this.epoch = null;
    const now = this.ctx!.currentTime, outs = [e.drums, e.low, e.keys, e.lead].filter((o) => o.live.size); let n = outs.length; const free = () => { for (const x of e.nodes) x.disconnect(); };
    for (const x of e.nodes) { x.gain.cancelScheduledValues(now); x.gain.setTargetAtTime(0, now, fade / 4); }
    if (!n) free(); for (const o of outs) { o.onEmpty = () => { if (!--n) free(); }; for (const s of o.live) s.stop(now + fade * 1.6); }
  }
  private startMusic(): Epoch {
    const ctx = this.ctx!, node = (to: AudioNode, v = 1) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const drums = node(this.drums), music = node(this.music), keys = node(this.thinK), wet = node(this.verb, 0.45), pump = node(music), nodes = [drums, music, keys, wet, pump];
    // the hall has its own door, because its way does not lead through the big one
    const send = (to: AudioNode, amount: number) => { const g = node(to), w = node(wet, amount * 0.3); g.connect(w); nodes.push(g, w); return g; }, out = (dest: AudioNode): Out => ({ dest, live: new Set(), music: true });
    return { nodes, pump, drums: out(drums), low: out(pump), keys: out(send(keys, 0.3)), /* the tune is the last to go */ lead: { ...out(send(music, 0.35)), most: CROWD + 14 } };
  }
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
    const v = this.view, e = this.epoch!, want = sectionOf(v), round = v?.round ?? 0;
    // changes happen on the beat
    if (this.origin < 0 || (step % 4 === 0 && (want !== this.section || (round !== this.round && want !== 'win')))) { this.section = want; this.round = round; this.song = want === 'win' || want === 'lost' || want === 'calm' ? 0 : LIFT[round]; this.origin = step; }
    const n = step - this.origin; this.dur = 15 / tempo(this.section, n);
    if (this.boost && step % 4 === 0) { this.boost = false; this.level = 4; if (n) { this.play({ v: 'crash', m: 0, len: 1, g: 1 }, at, e); this.play({ v: 'kick', m: 0, len: 1, g: 1.1 }, at, e); } }
    else if (n % 8 === 0) this.level = levelOf(v ? heatOf(v) : 0.2, this.level);
    if (n % 8 === 0) { const g = (0.72 + 0.09 * this.level) * (this.section === 'fight' ? MIX[this.round] : this.section === 'win' || this.section === 'cheer' ? 0.75 : 1); this.music.gain.setTargetAtTime(1.4 * g, at, 0.15); this.drums.gain.setTargetAtTime(0.8 * g, at, 0.15); }
    const cast = v ? v.guards.filter((g) => g.act !== 'beaten').map((g) => g.kind) : ALL[round];
    for (const x of score({ section: this.section, round: this.round, bar: Math.floor(n / 16), s: n % 16, level: this.level, cast: cast.length ? cast : ALL[round], open: v?.chance?.what === 'burst', fill: this.section === 'gate' && v ? clamp(v.guards[0].k) : 0 })) this.play(x, at, e);
  }
  private play(x: Note, t: number, e: Epoch) {
    const g = x.g, f = hz(x.m + this.song), d = x.len * this.dur, dr = e.drums, low = e.low, keys = e.keys, lead = e.lead;
    switch (x.v) {
      case 'kick': this.t(dr, t, { freq: 160, to: 50, glide: 0.08, dur: 0.22, gain: 0.85 * g, attack: 0.002, hold: 0.03 }); this.n(dr, t, { dur: 0.02, gain: 0.2 * g, attack: 0.001, filter: { type: 'highpass', freq: 2500 } }); e.pump.gain.setTargetAtTime(0.55, t, 0.005); e.pump.gain.setTargetAtTime(1, t + 0.04, 0.06); break;
      case 'snare': this.t(dr, t, { type: 'triangle', freq: 215, to: 165, dur: 0.1, gain: 0.36 * g }); this.n(dr, t, { dur: 0.16, gain: 0.38 * g, attack: 0.002, filter: { type: 'bandpass', freq: 2300, q: 0.6 } }); break;
      case 'brush': this.n(dr, t, { dur: 0.09, gain: 0.3 * g, attack: 0.008, filter: { type: 'bandpass', freq: 3200, q: 0.7 } }); break;
      case 'clap': for (let i = 0; i < 3; i++) this.n(dr, t + i * 0.011, { dur: i === 2 ? 0.13 : 0.02, gain: 0.3 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1500, q: 1.1 } }); break;
      case 'hat': this.n(dr, t, { dur: 0.045, gain: 0.17 * g, attack: 0.002, filter: { type: 'highpass', freq: 7000 } }); break;
      case 'tom': this.t(dr, t, { freq: hz(x.m) * 1.6, to: hz(x.m), glide: 0.07, dur: 0.28, gain: 0.6 * g, attack: 0.002 }); this.n(dr, t, { dur: 0.05, gain: 0.16 * g, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'timp': this.t(dr, t, { freq: f * 1.12, to: f, glide: 0.04, dur: 0.34, gain: 0.5 * g, attack: 0.003 }); this.t(dr, t, { type: 'triangle', freq: f * 1.5, dur: 0.16, gain: 0.16 * g, attack: 0.002 }); break;
      case 'crash': this.n(dr, t, { dur: 1.2, gain: 0.2 * g, attack: 0.002, filter: { type: 'highpass', freq: 4200 } }); break;
      case 'bass': this.t(low, t, { type: 'triangle', freq: f, dur: Math.min(d, 0.6) + 0.08, gain: 0.42 * g, attack: 0.004 }); this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: Math.min(d, 0.4), gain: 0.14 * g, attack: 0.003, filter: { type: 'lowpass', freq: 1700, to: 300, q: 1.5 } }); break; // plucked
      case 'tuba': // cheeks full of air: it scoops up into the note, and growls an octave higher for small loudspeakers
        this.t(low, t, { type: 'triangle', freq: f * 0.94, to: f, glide: 0.05, dur: d + 0.05, gain: 0.44 * g, attack: 0.022, hold: d * 0.5 });
        this.t(low, t, { type: 'sawtooth', freq: f * 0.94, to: f, glide: 0.05, dur: d + 0.05, gain: 0.2 * g, attack: 0.025, hold: d * 0.45, filter: { type: 'lowpass', freq: 260, to: 850, time: 0.07, q: 1.5 } }); break;
      case 'pad': for (const detune of [-8, 8]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.2, gain: 0.03 * g, attack: 0.18, hold: d * 0.65, filter: { type: 'lowpass', freq: 1500, q: 0.3 } }); break;
      case 'choir': this.t(lead, t, { type: 'sawtooth', freq: f * 2, detune: x.m % 5 * 3 - 6, dur: d + 0.2, gain: 0.11 * g, attack: 0.15, hold: d * 0.6, filter: { type: 'bandpass', freq: 620, to: 1050, time: d * 0.5, q: 1.6 } }); break;
      case 'pah': this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.14, gain: 0.1 * g, attack: 0.01, filter: { type: 'lowpass', freq: 700, to: 2200, time: 0.04, q: 1.2 } }); break;
      case 'chop': this.t(keys, t, { type: 'sawtooth', freq: f * 2, dur: 0.08, gain: 0.08 * g, attack: 0.004, filter: { type: 'bandpass', freq: 1700, q: 0.9 } }); break;
      case 'pluck': this.t(keys, t, { type: 'triangle', freq: f, dur: 0.24, gain: 0.24 * g, attack: 0.002 }); this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.15, gain: 0.13 * g, attack: 0.002, filter: { type: 'lowpass', freq: 4600, to: 500, time: 0.1, q: 1.5 } }); break;
      case 'chime': this.t(keys, t, { freq: f, dur: Math.min(0.6, d + 0.25), gain: 0.24 * g, attack: 0.002 }); this.t(keys, t, { freq: f * 3.98, dur: 0.09, gain: 0.055 * g, attack: 0.001 }); break; // music box
      case 'tick': this.n(dr, t, { dur: 0.06, gain: 3 * g, attack: 0.001, filter: { type: 'bandpass', freq: x.m ? 2350 : 1650, q: 8 } }); break;
      case 'fiddle': { // bow on gut: a slide into long notes, a body around 1 kHz, rosin on top
        const long = d > 0.3; this.t(lead, t, { type: 'sawtooth', freq: long ? f * 0.965 : f, to: f, glide: 0.05, dur: d + 0.05, gain: 0.2 * g, attack: long ? 0.03 : 0.012, hold: d * 0.7, vib: long ? { rate: 6, depth: 20 } : undefined, filter: { type: 'lowpass', freq: 2200, to: 4200, time: 0.05, q: 1.4 } });
        this.t(lead, t, { type: 'sawtooth', freq: f, detune: 9, dur: d + 0.03, gain: 0.12 * g, attack: 0.02, hold: d * 0.6, filter: { type: 'bandpass', freq: 1100, q: 1.5 } }); if (long) this.n(lead, t, { dur: 0.09, gain: 0.07 * g, attack: 0.01, filter: { type: 'bandpass', freq: 3400, q: 1 } }); break;
      }
      case 'brass': for (const detune of [-7, 7]) this.t(lead, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.05, gain: 0.115 * g, attack: 0.014, hold: d * 0.65, filter: { type: 'lowpass', freq: 800, to: 3400, time: 0.07, q: 1 } }); this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.05, gain: 0.1 * g, attack: 0.012, hold: d * 0.6 }); break;
      case 'second': this.t(lead, t, { type: 'sawtooth', freq: f, detune: -4, dur: d + 0.05, gain: 0.1 * g, attack: 0.02, hold: d * 0.6, filter: { type: 'lowpass', freq: 700, to: 2000, time: 0.08 } }); break;
      case 'bone': for (const detune of [-6, 6]) this.t(lead, t, { type: 'sawtooth', freq: f * 0.96, to: f, glide: 0.06, detune, dur: d + 0.06, gain: 0.12 * g, attack: 0.025, hold: d * 0.65, filter: { type: 'lowpass', freq: 420, to: 2000, time: 0.09, q: 1.4 } }); break;
      case 'spark': this.t(keys, t, { type: 'triangle', freq: f, dur: Math.min(d, 0.3) + 0.08, gain: 0.1 * g, attack: 0.003 }); break;
      case 'soft': this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.12, gain: 0.24 * g, attack: 0.02, hold: d * 0.4 }); break;
    }
  }
}
