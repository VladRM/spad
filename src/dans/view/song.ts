/**
 * The song of the dance (docs/DANSUL.md), pure: (stretch, beat) -> notes. A street band: tuba on the beat, squeezebox beside it, wood and skins; a clarinet asks, and the player answers.
 * Every move has a drum and a little melody of its own (`cell`). In the call the band plays it; in the answer the band leaves the place empty, and only the right move fills it: who dances well completes the tune.
 * Asked over the tonic, answered over the dominant, home on the last beat.
 */
import type { Move, Part, Seg } from '../types.ts';
export type Lane = 'kick' | 'snare' | 'clap' | 'hat' | 'tom' | 'tuba' | 'box' | 'reed' | 'pluck' | 'bell' | 'pad' | 'boom' | 'crash' | 'wood' | 'stomp' | 'clack' | 'brass';
/** `len` in sixteenths; `at` = sixteenths after the step (cells). */
export interface Note { v: Lane; m: number; len: number; g: number; at?: number }
export interface Chord { root: number; notes: readonly [number, number, number] }
const c = (root: number, a: number, b: number, d: number): Chord => ({ root, notes: [a, b, d] });
/** A minor, and A major when the bridge is free. */
const Am = c(33, 57, 60, 64), Dm = c(38, 57, 62, 65), E = c(40, 56, 59, 64), F = c(41, 57, 60, 65), G = c(43, 55, 59, 62), C = c(36, 55, 60, 64), A = c(33, 57, 61, 64), D = c(38, 57, 62, 66), E7 = c(40, 56, 62, 64), Fm = c(42, 57, 61, 66);
/** A tone up with every part: it gets hotter. */
export const LIFT: Record<Part, number> = { 0: 0, 1: 2, 2: 4 };
const ASK = [Am, Dm, F, Am, C, Dm, F, G] as const, LAST = [A, D, E, A, Fm, D, E, A] as const;
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** The chord at a beat of a stretch. */
export function chordAt(s: Seg, beat: number): Chord {
  const b = beat - s.at, bar = Math.floor(b / 4), end = s.at + s.len - beat;
  switch (s.kind) {
    case 'call': return bar ? Dm : ASK[mod(s.id >> 1, 8)];
    case 'answer': return end <= 2 ? Am : bar || s.len === 4 ? E : Dm;
    case 'together': return [Am, G][bar] ?? E;
    case 'lead': return bar ? G : F; case 'copy': return b < 2 ? G : E; case 'belly': return b < 2 ? D : E7;
    case 'finale': return bar ? E7 : D; case 'outro': return LAST[mod(bar, 8)]; case 'charge': return b < 2 ? F : E; case 'freeze': return b < s.cut - s.at ? Am : A;
    default: return Am;
  }
}
/** The little melody of a move over a chord, from its beat on. All fit into one beat, so any rhythm of the phrase is a tune. */
export function cell(m: Move, ch: Chord): Note[] {
  const [x, y, z] = ch.notes, n = (at: number, m: number, len: number, g = 1): Note => ({ v: 'reed', m: m + 12, len, g, at });
  switch (m) {
    case 'left': return [n(0, z, 2), n(2, y, 2, 0.85)]; case 'right': return [n(0, y, 2), n(2, z, 2, 0.9)];
    case 'jump': return [n(0, x, 1, 0.8), n(1, y, 1, 0.85), n(2, z, 1, 0.9), n(3, x + 12, 2)]; case 'duck': return [n(0, x, 1.5, 0.9), n(2, x - 5, 2.5)];
    case 'shield': return [n(0, x, 1, 0.9), n(1, x, 1, 0.7), n(2, z, 3)]; case 'raise': return [n(0, z, 1, 0.8), n(1, x + 12, 4)]; case 'slash': return [n(0, x + 12, 1.5, 1.1), n(2, z, 1.5, 0.7)];
  }
}
/** What his body does to the bridge with it: feet, belly, horns. */
export function drum(m: Move): Note[] {
  switch (m) {
    case 'left': return [{ v: 'stomp', m: 45, len: 1, g: 1 }, { v: 'stomp', m: 50, len: 1, g: 0.6, at: 1 }]; case 'right': return [{ v: 'stomp', m: 50, len: 1, g: 1 }, { v: 'stomp', m: 45, len: 1, g: 0.6, at: 1 }];
    case 'jump': return [{ v: 'tom', m: 57, len: 1, g: 0.8 }, { v: 'stomp', m: 38, len: 2, g: 1.2, at: 2 }]; case 'duck': return [{ v: 'stomp', m: 36, len: 3, g: 1.3 }];
    case 'shield': return [{ v: 'clack', m: 74, len: 1, g: 1 }, { v: 'clack', m: 79, len: 1, g: 0.6, at: 1 }]; case 'raise': return [{ v: 'brass', m: 57, len: 4, g: 0.8 }]; case 'slash': return [{ v: 'boom', m: 45, len: 3, g: 1 }];
  }
}
/** Is the band silent at this beat? */
export const silent = (s: Seg, beat: number) => (s.kind === 'freeze' || s.kind === 'hold') && beat >= s.cut - 0.01 && beat < s.back - 0.01;

/** All notes of one sixteenth; `step` counted from beat 0, `s` = the stretch it lies in. `heat` 0..1: how far back the beetle has been pushed. */
export function score(s: Seg, step: number, heat = 0.5): Note[] {
  const beat = step / 4; if (silent(s, beat)) return []; const out: Note[] = [], add = (v: Lane, m = 0, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const rel = step - s.at * 4, q = mod(rel, 16), i = q % 4, ch = chordAt(s, beat), last = s.len * 4 - rel, B = q >> 2;
  for (const a of s.acts) if (Math.abs(a.at * 4 - step) < 0.01 && !a.flub) { out.push(...drum(a.did)); if (s.kind === 'call' || s.kind === 'copy') out.push(...cell(a.move, ch)); }
  if (s.kind === 'freeze' && beat < s.cut) { // two rare beats: something is about to happen
    if (i === 0 && !s.notes.some((n) => n.at === beat)) { add('boom', B % 2 ? 40 : 45, 6, 1.1); add('pad', 57, 3, 0.7); } if (i === 2) add('wood', 70, 1, 0.5); return out;
  }
  if (s.kind === 'intro') { if (rel >= 16) { if (i === 0) add('kick'); if (i === 2) add('hat'); if (i === 0 && B % 2 === 0) add('tuba', ch.root, 3, 0.9); } else if (i === 0) add('wood', B ? 70 : 77, 1, 0.8); if (last <= 4) add('snare', 0, 1, 0.4 + 0.15 * (4 - last)); return out; }
  if (s.kind === 'charge') { if (i === 0 || i === 2) add('tuba', ch.root + (i ? 12 : 0), 1.6, 1); if (i === 0) { add('kick'); add('tom', 50 - B * 3, 2, 1); } add('hat', 0, 1, i ? 0.4 : 0.8); if (last <= 8) add('snare', 0, 1, 0.25 + 0.1 * (8 - last)); if (q === 0) add('crash', 0, 1, 0.7); return out; }
  if (s.kind === 'outro') { // the whole valley dances: wide, major, a tune of its own
    const tune = [76, 0, 73, 76, 78, 0, 76, 73, 74, 0, 78, 81, 80, 78, 76, 71][mod(rel >> 1, 16)]; if (i === 0) add('kick'); if (q === 4 || q === 12) { add('snare', 0, 1, 0.9); add('clap', 0, 1, 0.9); } add('hat', 0, 1, i === 2 ? 0.9 : 0.35); if (q % 8 === 0) add('tuba', ch.root + (q ? 7 : 0), 3, 1); if (i === 2) for (const n of ch.notes) add('box', n + 12, 1.2, 0.8); if (rel === 0) add('crash');
    if (rel % 2 === 0 && tune) { add('reed', tune, 2, 1); add('bell', tune + 12, 2, 0.6); } if (q === 0) for (const n of ch.notes) add('pad', n, 16, 1); return out;
  }
  // the groove: the more of the bridge is the player's, the fuller
  const thin = s.kind === 'answer', hot = s.part === 2 || heat > 0.6; if (i === 0) add('kick', 0, 1, B % 2 ? 0.75 : 1); if (hot && q === 14) add('kick', 0, 1, 0.6);
  if (B % 2 === 1 && i === 0) { add('snare', 0, 1, thin ? 0.55 : 0.8); if (hot || s.kind === 'together') add('clap', 0, 1, 0.7); } if (i === 2) add('hat', 0, 1, 0.85); else if (s.part > 0 || heat > 0.55) add('hat', 0, 1, i ? 0.3 : 0.45);
  if (i === 0) add('tuba', ch.root + (B % 2 ? 7 - (ch.root > 40 ? 12 : 0) : 0), 2.4, B % 2 ? 0.8 : 1); if (s.part > 0 && q === 11) add('tuba', ch.root + 12, 1, 0.6);
  if (i === 2) for (const n of ch.notes) add('box', n, 1.3, thin ? 0.6 : 0.9); if (hot && i === 3 && !thin) for (const n of ch.notes) add('box', n, 0.8, 0.4);
  if (s.kind === 'together' || s.kind === 'finale') { if (rel % 2 === 0) add('pluck', ch.notes[mod(rel >> 1, 3)] + 24, 1, 0.7); if (q === 0) for (const n of ch.notes) add('pad', n, 16, 0.8); }
  if (s.kind === 'lead' && rel % 2 === 0) add('pluck', ch.notes[[0, 1, 2, 1][(rel >> 1) % 4]] + 12, 1, 0.5); // only a carpet: the tune is his
  if (s.kind === 'finale' && last <= 12 && last > 4) add('snare', 0, 1, 0.3 + 0.08 * (12 - last));
  if (s.kind === 'call' && rel === 0 && s.part > 0) add('tom', 57, 1, 0.5); if (s.kind === 'call' && last <= 2) add('tom', last > 1 ? 57 : 52, 1, 0.8); // your turn
  return out;
}
