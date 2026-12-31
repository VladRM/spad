/**
 * Sound of the action level, all of it synthesised: an adaptive score on a beat grid, one-shot effects, and "held" voices that the
 * view drives frame by frame. The warning of an attack is a held voice: its pitch follows the time that is left, so it ends exactly
 * at the hit even when slow motion or a hit-stop bends the clock.
 */
import { SPOKEN } from '../../ui/voices.ts';
import { CEILING, comboMidi, degree, dueSteps, hz, SCALES, VOICES } from '../../joc/view/audio.ts';
import { Stand } from '../ui/stand.ts';
import type { ActEvent, ActView, AttackId, Hazard, Text } from '../types.ts';

const KEY = 'cavaler.sunet'; // the same switch as in src/joc

// ───────────────────────── the song, pure: section, bar and sixteenth -> notes
export const BPM = 132;
const STEP = 15 / BPM; // seconds per sixteenth
const BAR = 16 * STEP;
/** The song climbs with the phases; pitched effects follow it. */
const LIFT = [0, 2, 4], keyOf = (phase: number, storm: boolean) => LIFT[phase] + (storm ? 2 : 0);

interface Chord { root: number; notes: readonly number[] }
const Em: Chord = { root: 40, notes: [55, 59, 64] }, C: Chord = { root: 36, notes: [55, 60, 64] }, G: Chord = { root: 43, notes: [55, 59, 62] };
const D: Chord = { root: 38, notes: [54, 57, 62] }, Am: Chord = { root: 45, notes: [57, 60, 64] }, B7: Chord = { root: 35, notes: [54, 59, 63] };

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
type Bar = ReadonlyMap<number, { m: number; len: number }>;
/** "E4.3 F#4.2 -.4": note.length in sixteenths, '-' is a rest. */
export function bar(src: string): Bar {
  const out = new Map<number, { m: number; len: number }>();
  let at = 0;
  for (const tok of src.split(' ')) {
    const [name, l] = tok.split('.'), n = /^([A-G])(#?)(\d)$/.exec(name);
    if (n) out.set(at, { m: 12 * (Number(n[3]) + 1) + PC[n[1]] + (n[2] ? 1 : 0), len: Number(l) });
    at += Number(l);
  }
  if (at !== 16) throw new Error(`bar of ${at}: ${src}`);
  return out;
}
/** The hook: a leap of a fifth that falls back one step at a time, with the limp (3+3+2) of something with many legs. */
const HOOK = ['E4.3 B4.3 A4.2 G4.2 A4.2 B4.4', 'G4.3 E4.3 D4.2 E4.8', 'D4.3 B4.3 A4.2 G4.2 A4.2 D5.4', 'A4.3 F#4.3 E4.2 F#4.6 -.2',
  'E4.3 B4.3 A4.2 G4.2 A4.2 B4.4', 'C5.3 B4.3 G4.2 E4.4 G4.4', 'A4.2 B4.2 C5.2 B4.2 A4.2 G4.2 F#4.2 E4.2', 'F#4.6 D#4.2 B4.4 -.4'].map(bar);
/** While the epic blow is ready: the same leap, in major. */
const HERO = ['G4.3 D5.3 D5.2 B4.2 C5.2 D5.4', 'A4.3 D5.3 C5.2 B4.4 A4.4', 'B4.3 E5.3 D5.2 B4.2 D5.2 G5.4', 'E5.6 D5.2 C5.4 D5.4'].map(bar);
/** Low brass between two rounds of the hook, and the little sparks that answer it. */
const RIFF = ['E3.3 E3.3 G3.2 A3.3 G3.3 D3.2', 'E3.3 E3.3 G3.2 B3.3 A3.3 G3.2', 'C3.3 C3.3 E3.2 G3.3 E3.3 C3.2', 'D3.3 D3.3 F#3.2 A3.4 B3.4', 'B2.3 B2.3 D#3.2 F#3.4 A3.4'].map(bar);
const ANSWER = ['-.8 B4.2 E5.2 G5.2 E5.2', '-.16', '-.8 C5.2 E5.2 G5.2 E5.2', '-.8 D5.2 F#5.2 A5.4', '-.8 D#5.2 F#5.2 B5.4'].map(bar);
const FANFARE = ['G4.2 G4.1 G4.1 C5.4 E5.4 C5.4', 'A4.2 A4.1 A4.1 D5.4 F#5.4 D5.4', 'G5.6 D5.2 G5.8', '-.8 B4.2 D5.2 G5.4'].map(bar);
const HOME = ['G4.3 D5.3 C5.2 B4.8', 'E4.3 B4.3 A4.2 G4.8', 'C5.3 B4.3 A4.2 G4.4 E4.4', 'D4.3 A4.3 G4.2 F#4.4 A4.4'].map(bar);

/** Three low strokes and the leap of the hook again and again, higher each time: the last stand. */
const STORM = ['E5.3 B4.3 E5.2 G5.3 F#5.3 E5.2', 'E5.3 C5.3 E5.2 G5.3 A5.3 G5.2', 'F#5.3 D5.3 F#5.2 A5.3 G5.3 F#5.2', 'B4.2 D#5.2 F#5.2 A5.2 B5.8'].map(bar);

export type Section = 'intro' | 'fight' | 'hero' | 'storm' | 'break' | 'final' | 'win' | 'lost';
const CHORDS: Record<Section, readonly Chord[]> = {
  intro: [Em, Em, C, B7], fight: [Em, C, G, D, Em, C, Am, B7, Em, Em, C, D, Em, Em, C, B7], hero: [G, D, Em, C], storm: [Em, C, D, B7], break: [Em, C, Am, B7],
  final: [Em, C, D, B7], win: [G, Em, C, D], lost: [C, G, Am, G],
};
const CHEER = [C, D, G, G];
export interface Step {
  section: Section; /** bars since it began */ bar: number; /** sixteenth 0..15 */ s: number;
  /** 1..4: how many layers play. */
  level: number; phase: number;
  /** Slow motion: drums at half speed. */
  half: boolean;
  /** 0, or how far the run-up to the next section is, 0..1. */
  fill: number;
  /** The scorpion is dizzy: clap along. */
  open: boolean;
}
type Lane = 'kick' | 'snare' | 'clap' | 'hat' | 'ring' | 'tom' | 'crash' | 'riser' | 'bass' | 'pad' | 'choir' | 'arp' | 'stab' | 'lead' | 'second' | 'spark' | 'riff' | 'soft';
export interface Note { v: Lane; m: number; /** sixteenths */ len: number; g: number }
/** The chord note at least a third under `m`: a second voice that is never wrong. */
function under(m: number, c: Chord) { for (let n = m - 3; ; n--) if (c.notes.some((x) => (x - n) % 12 === 0)) return n; }

export function score(st: Step): Note[] {
  const { section: sec, s, level, half } = st, cheer = sec === 'win' && st.bar < 4, chords = cheer ? CHEER : CHORDS[sec], ch = chords[st.bar % chords.length];
  const out: Note[] = [], add = (v: Lane, m: number, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const drive = sec === 'fight' || sec === 'hero' || sec === 'storm', storm = sec === 'storm', beat = s % 4 === 0, eighth = s % 2 === 0, tune = sec === 'fight' && st.bar % 16 < 8, last = st.bar % (storm ? 4 : 8) === (storm ? 3 : 7);
  // ── drums
  if (drive && half) { if (s === 0) add('kick', 0); if (s === 8) add('snare', 0); if (beat) add('hat', 0, 1, 0.6); }
  else if (drive) {
    const roll = last && s >= 12;
    if (beat || (level > 1 && s === 14) || (level > 2 && s === 7) || (level > 3 && (s === 3 || s === 11))) add('kick', 0, 1, beat ? 1 : 0.7);
    if (s === 4 || s === 12) { add('snare', 0); if (level > 2) add('clap', 0, 1, 0.8); } else if (roll) add('snare', 0, 1, 0.4 + (s - 12) * 0.18);
    else if (level > 3 && (s === 9 || s === 15)) add('snare', 0, 1, 0.22);
    if (level > 2 && s % 4 === 2) add('ring', 0, 1, 0.8); else if (eighth || level > 1) add('hat', 0, 1, s % 4 === 2 ? 1 : eighth ? 0.6 : 0.35);
    if (!tune && sec === 'fight' && (s === 3 || s === 6 || s === 11)) add('tom', s === 6 ? 48 : 43, 1, 0.8);
    if (st.open && beat) add('clap', 0);
    if (storm && (s === 0 || s === 3 || s === 6)) add('tom', 36 + s, 1, 1.1);
    if (s === 0 && st.bar % (storm ? 2 : 8) === 0) add('crash', 0, 1, st.bar ? 0.7 : 1);
    if (last && s === 0) add('riser', 0, 16, 0.8);
  } else if (sec === 'intro') {
    if (s === 0 || s === 6 || s === 8) add('tom', s === 6 ? 43 : 38, 1, 0.9);
    if (st.bar > 0 && eighth) add('hat', 0, 1, 0.5);
    if (st.bar > 1 && beat) add('kick', 0, 1, 0.8);
  } else if (sec === 'break' || sec === 'final') {
    // a heart beating
    if (s === 0 || s === 3) add('kick', 0, 1, s ? 0.5 : 0.8);
    if (sec === 'final' && s === 8) add('tom', 38, 1, 0.9);
  } else if (cheer) {
    if (st.bar < 2 ? beat : s === 0) add('kick', 0);
    if (st.bar < 2 && (s === 4 || s === 12 || (st.bar === 1 && s > 12))) add('snare', 0, 1, 0.8);
    if (s === 0 && (st.bar === 0 || st.bar === 2)) add('crash', 0);
  } else if (sec === 'win') { if (s === 0 || s === 8) add('kick', 0, 1, 0.6); if (s === 4 || s === 12) add('clap', 0, 1, 0.5); if (s % 4 === 2) add('hat', 0, 1, 0.6); }
  if (st.fill) { add('snare', 0, 1, 0.2 + st.fill * 0.75); if (beat) add('tom', 38 + Math.round(st.fill * 12), 1, 0.7 + st.fill * 0.3); }
  // ── bass
  if (drive && !half) {
    if (s % 4 !== 1) add('bass', ch.root + (s === 14 ? 7 : s % 4 === 3 ? 12 : 0), s % 4 === 0 ? 1.7 : 0.95, s % 4 === 0 ? 1 : 0.75);
  } else if (sec === 'intro' || cheer && st.bar < 2) { if (eighth) add('bass', ch.root, 1.6, 0.8); }
  else if (sec === 'win' ? s === 0 || s === 10 : sec !== 'lost' && (s === 0 || (half && s === 8))) add('bass', ch.root, sec === 'win' ? 6 : 8, 0.8);
  // ── harmony
  if (s === 0) {
    for (const n of ch.notes) add('pad', n, 16, drive ? 0.8 : 1.15);
    if (sec === 'final' || sec === 'hero' || storm || (drive && st.phase > 1)) for (const n of ch.notes) add('choir', n, 16, sec === 'final' || storm ? 1.2 : 0.8);
  }
  if ((drive && level > 1 && (level > 2 || eighth)) || (sec === 'final' && eighth) || (sec === 'win' && !cheer && eighth)) {
    const [a, b, c] = ch.notes, i = level > 2 && drive ? s : s >> 1;
    add('arp', [a, b, c, a + 12, c, b, c, a + 12][i % 8] + 12, 1, (drive ? 0.8 : 0.9) * (eighth ? 1 : 0.6));
  }
  if (drive && !half && level > 2 && (s === 0 || s === 3 || s === 6) && st.bar % 2 === 1) for (const n of ch.notes) add('stab', n, 1.4);
  // ── tunes
  const line = ch === B7 ? 4 : st.bar % 4;
  const sing = (b: Bar, v: Lane, g = 1) => { const n = b.get(s); if (n) add(v, n.m, n.len, g); return n; };
  if (storm) {
    const n = sing(STORM[st.bar % 4], 'lead'); if (n) { add('second', under(n.m, ch), n.len, 0.9); add('spark', n.m, n.len, 0.7); }
    if (!half && [0, 3, 6, 8, 11, 14].includes(s)) add('riff', ch.root + 12, s === 6 || s === 14 ? 2 : 3, 0.9);
  } else if (tune || sec === 'hero' || cheer) {
    const n = sing(tune ? HOOK[st.bar % 8] : cheer ? FANFARE[st.bar] : HERO[st.bar % 4], 'lead');
    if (n && (sec !== 'fight' || st.phase > 0 || level > 2)) add('second', under(n.m, ch), n.len, 0.8);
    if (n && (level > 3 || sec === 'hero')) add('spark', n.m + 12, n.len, 0.6);
  } else if (sec === 'fight') { sing(RIFF[line], 'riff'); if (level > 1) sing(ANSWER[line], 'spark'); }
  else if (sec === 'intro' && st.bar > 1) sing(RIFF[line], 'riff', 0.8);
  else if (sec === 'win') sing(HOME[st.bar % 4], 'soft');
  else if (sec === 'lost' && beat) add('soft', ch.notes[[0, 1, 2, 1][s >> 2]], 4, 0.8);
  return out;
}
/** Which part of the song belongs to this moment. */
export function sectionOf(v: ActView | null): Section {
  if (!v || v.state === 'intro') return 'intro';
  if (v.state === 'won') return 'win';
  if (v.state === 'lost') return 'lost';
  return v.boss.act === 'break' || v.boss.act === 'defeated' ? 'break' : v.boss.act === 'final' ? 'final' : v.hero.epic.ready ? 'hero' : 'fight';
}
/** Layers 1..4 out of heat and phase; `was` keeps it from flickering between two of them. */
export function levelOf(heat: number, phase: number, was: number) {
  const want = Math.min(4, Math.max(1, 0.7 + heat * 2.8 + phase * 0.4));
  return Math.abs(want - was) < 0.65 ? was : Math.round(want);
}
/** How deep a blow went, 0..1, out of its power (Boss.struck adds 0.2 for each blow of the chain): under a half = the plates of an awake boss, 1 = an opening. */
export const weightOf = (power: number, n: number) => clamp((power - 0.2 * n - 0.15) / 0.3);
/** Seconds left of an act that has a length, from its age and share; Infinity when it has none. */
const actLeft = (since: number, k: number) => (k > 0.02 && k < 1 ? since * (1 - k) / k : Infinity);

// ───────────────────────── warnings, pure
/** What a held voice sounds like at one instant: a tone (midi, level, lowpass) and moving air (band, level), and its place left-right. */
export interface Shape { m: number; tone: number; cut: number; air: number; wind: number; pan: number }
const shape = (): Shape => ({ m: 60, tone: 0, cut: 1000, air: 1000, wind: 0, pan: 0 });
/**
 * Every attack by ear, k = 0..1 of the warning. High and airy = over your head (duck), deep = along the floor (jump), a siren = step
 * aside, an electric staircase = shield. They all grow until the hit.
 */
export function warnShape(id: AttackId, k: number, nth: number, locked: boolean, out: Shape): Shape {
  const grow = 0.35 + 0.65 * k * k; out.pan = 0;
  const set = (m: number, tone: number, cut: number, air: number, wind: number) => { out.m = m; out.tone = tone; out.cut = cut; out.air = air; out.wind = wind; };
  switch (id) {
    case 'stab': set(57 + 19 * k ** 1.6 + (locked ? 0.5 * Math.sin(k * 90) : 0), 0.17 * grow, 700 + 2100 * k, 1300 + 1500 * k, 0.08 * grow); break;
    case 'sweep': {
      // goes round your head, faster and faster, loudest in front
      const a = 2 * Math.PI * (k + 1.7 * k * k), near = Math.cos(a);
      set(64 + 12 * k, 0.05 * grow, 1500, 420 * 6 ** k * (1 + 0.2 * near), grow * (0.42 + 0.26 * near)); out.pan = 0.85 * Math.sin(a); break;
    }
    case 'wave': set(28 + 22 * k * k, 0.42 * grow * (0.7 + 0.3 * Math.sin(40 * k * k)), 200 + 700 * k, 130 * 4 ** k, 0.5 * grow); break;
    case 'roll': set(38 + 9 * k, 0.24 * grow, 420 + 300 * k, 260 * 3 ** k, 0.22 * grow); break;
    case 'bolt': set([52, 55, 59, 64, 67, 71][Math.min(5, Math.floor(k * 6))] + 2 * (nth - 1), 0.15 * grow, 1100 + 1900 * k, 2200 + 1800 * k, 0.08 * grow * (1 + Math.sin(k * 160))); break;
    case 'charge': { const r = Math.min(2, Math.floor(k * 3)), rev = k * 3 - r; set(31 + 3 * r + 12 * rev, 0.34 * (0.4 + 0.6 * rev) * (0.6 + 0.4 * k), 300 + 900 * rev * (0.3 + k), 220 * 3 ** k, 0.18 * grow); break; }
    case 'claw': set(50 + 9 * k, 0.13 * grow, 900, 900 + 1100 * k, 0.12 * grow); break;
  }
  return out;
}
/** Knocks inside a warning, as seconds before the hit, first ones first. The last three are always an even "ta, ta, ta" and then the hit. */
export function knocks(id: AttackId, seconds: number): { before: number; pip: number }[] {
  const gap = Math.min(0.3, seconds / 4), out = [3, 2, 1].map((n) => ({ before: n * gap, pip: 4 - n }));
  // a ratchet that winds up (barrel), a claw that snaps
  const own = id === 'roll' ? 7 : id === 'claw' ? 4 : 0, room = seconds - 3.5 * gap;
  for (let i = 0; i < own; i++) { const b = seconds - room * Math.sqrt((i + 0.5) / own); if (b > 3.2 * gap) out.push({ before: b, pip: 0 }); }
  return out.sort((a, b) => b.before - a.before);
}
/** Left-right place on the screen (-0.8..0.8) of a point of the arena; the camera looks from behind the hero at the scorpion. */
export function screenPan(v: ActView, x: number, z: number) {
  const h = v.hero, p = ((x - h.x) * Math.cos(h.theta) - (z - h.z) * Math.sin(h.theta)) / 5;
  return Math.max(-0.8, Math.min(0.8, p));
}

// ───────────────────────── the synth
interface Out { dest: AudioNode; live: Set<AudioScheduledSourceNode>; music: boolean; onEmpty?: () => void }
interface Filt { type: BiquadFilterType; freq: number; to?: number; time?: number; q?: number }
interface Sound { dur: number; gain: number; attack?: number; /** seconds at full level after the attack */ hold?: number; filter?: Filt }
interface Tone extends Sound { type?: OscillatorType; freq: number; to?: number; glide?: number; detune?: number; vib?: { rate: number; depth: number } }
interface Noise extends Sound { rate?: number }
/** A voice that sounds as long as the view feeds it. */
interface Held { set(s: Shape, t: number, tc?: number): void; close(fade?: number): void }
interface Epoch { nodes: GainNode[]; pump: GainNode; drums: Out; low: Out; keys: Out; lead: Out }
interface Warning { id: AttackId; nth: number; seconds: number; left: number; pan: number; voice: Held; knocks: { before: number; pip: number }[]; next: number }

const AHEAD = 0.2;
/** More sources than this at once: first the music, then the effects are thinned out. */
const CROWD = 100, FULL = 150;
const MUSIC = 0.24, LOUD = 0.8;

type Fx = 'stab' | 'sweep' | 'wave' | 'roll' | 'bolt' | 'charge' | 'claw' | 'lock' | 'stuck' | 'jump' | 'land' | 'dash' | 'duck' | 'shieldOn' | 'shieldOff' | 'absorb' | 'reflect'
  | 'shieldBreak' | 'slash1' | 'slash2' | 'slash3' | 'armour' | 'battery' | 'core' | 'tail' | 'blast' | 'scratch' | 'deep' | 'storm' | 'miss' | 'evade' | 'perfect' | 'epicReady' | 'raise' | 'epic' | 'stun' | 'tweet' | 'break'
  | 'hurt' | 'heal' | 'final' | 'won' | 'lost' | 'retry' | 'pause' | 'resume' | 'phase' | 'step' | 'say' | 'knock';
/** [level trim from the measurements, how far the music dips (1 = not), seconds of the dip, reverb] */
const FX: Record<Fx, readonly [number, number, number, number]> = {
  stab: [1.84, 0.6, 0.15, 0.15], sweep: [2.21, 0.75, 0.15, 0.15], wave: [1.8, 0.55, 0.25, 0.2], roll: [2.43, 0.75, 0.15, 0.15], bolt: [4.95, 0.75, 0.1, 0.15], charge: [1.95, 0.55, 0.25, 0.2], claw: [6.53, 0.75, 0.1, 0.1],
  lock: [3.24, 0.9, 0.05, 0.2], stuck: [0.89, 0.75, 0.4, 0.2], jump: [2.63, 1, 0, 0.1], land: [2.45, 1, 0, 0.1], dash: [2.37, 1, 0, 0.1], duck: [2.85, 1, 0, 0.1],
  shieldOn: [1.3, 0.85, 0.1, 0.25], shieldOff: [2.09, 1, 0, 0.2], absorb: [2.09, 0.65, 0.15, 0.2], reflect: [1.57, 0.5, 0.3, 0.35], shieldBreak: [1.41, 0.55, 0.3, 0.25],
  slash1: [2.29, 1, 0, 0.12], slash2: [1.72, 1, 0, 0.12], slash3: [1.17, 0.85, 0.1, 0.15], armour: [4.37, 0.75, 0.08, 0.12], battery: [1.43, 0.65, 0.12, 0.25], core: [1.68, 0.6, 0.15, 0.3], tail: [2.19, 0.7, 0.1, 0.2], blast: [1.88, 0.35, 0.5, 0.25], scratch: [2, 0.85, 0.06, 0.12], deep: [1.6, 0.5, 0.16, 0.25], storm: [1, 0.3, 0.9, 0.35],
  miss: [2.99, 1, 0, 0.1], evade: [1.84, 1, 0, 0.15], perfect: [1, 0.45, 0.35, 0.35], epicReady: [1.07, 0.6, 0.6, 0.35], raise: [1.4, 0.8, 0.2, 0.3], epic: [1.08, 0.2, 1.1, 0.3],
  stun: [1.41, 0.7, 0.4, 0.25], tweet: [0.5, 1, 0, 0.3], break: [1.48, 0.3, 1, 0.3], hurt: [1.93, 0.5, 0.3, 0.15], heal: [0.79, 0.7, 0.4, 0.35], final: [1.05, 0.4, 0.8, 0.4], won: [1.45, 0.6, 0.6, 0.4], lost: [0.9, 0.4, 1.2, 0.4],
  retry: [0.98, 0.8, 0.2, 0.2], pause: [0.82, 1, 0, 0.2], resume: [0.94, 1, 0, 0.2], phase: [1.35, 0.7, 0.6, 0.35], step: [1, 1, 0, 0.05], say: [1.82, 1, 0, 0.12], knock: [1, 1, 0, 0.12],
};
/** Level of the held part of a warning. */
const WARN: Record<AttackId, number> = { stab: 1.6, sweep: 1.7, wave: 0.8, roll: 0.9, bolt: 1.35, charge: 0.75, claw: 1.3 };
const ONCE = 0.045; // the same effect twice within this time is one effect
const clamp = (x: number) => Math.min(1, Math.max(0, x));

export class ActAudio {
  private ctx: BaseAudioContext | null = null;
  private offline: boolean;
  private master!: GainNode; private sfx!: GainNode; private verb!: GainNode;
  private tone!: BiquadFilterNode; private duck!: GainNode; private drums!: GainNode; private music!: GainNode;
  private noiseBuf!: AudioBuffer;
  /** Last node before the loudspeaker. */
  private out!: AudioNode;
  private film: MediaStreamAudioDestinationNode | null = null;
  private isMuted = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private fed = 0; private clock = 0;
  private view: ActView | null = null;
  // music
  private readonly stand = new Stand();
  private wanted: 'fight' | null = null;
  private epoch: Epoch | null = null;
  private next = 0; private step = 0; private origin = 0;
  private section: Section = 'intro'; private level = 1; private phase = 0; private song = 0;
  private cut = 0; private slow = false;
  private dip = { depth: 1, until: 0 }; private bed = 1;
  // held voices
  private warning: Warning | null = null;
  private held: Partial<Record<'ring' | 'barrel' | 'bolt' | 'shield' | 'raise', Held>> = {};
  private shape = shape(); private near = { ring: shape(), barrel: shape(), bolt: shape() }; private best = { ring: 0, barrel: 0, bolt: 0 };
  private turns = 0; private walked = 0; private birds = 0; private foot = 1;
  private last: Partial<Record<Fx, number>> = {};
  /** Sources not yet freed, and the most there have been. */
  live = 0; peak = 0;

  /** Pass a context only to render offline (tests); the game calls unlock() from a click. */
  constructor(ctx?: BaseAudioContext) {
    try { this.isMuted = localStorage.getItem(KEY) === 'off'; } catch { /* private mode */ }
    this.offline = !!ctx;
    if (ctx) this.build(ctx);
  }
  unlock() {
    try {
      if (!this.ctx) this.build(new AudioContext());
      if (!this.offline) {
        void (this.ctx as AudioContext).resume();
        if (!this.timer) document.addEventListener('visibilitychange', this.nap);
        this.timer ??= setInterval(() => { this.pump(); if (performance.now() - this.fed > 400) this.hush(); }, 60);
      }
    } catch { /* no sound */ }
  }
  /** Everything that is heard, as a stream for a MediaRecorder; the loudspeaker goes on. Call it after a click, like unlock(). */
  tap(): MediaStream {
    if (!this.ctx) this.build(new AudioContext());
    if (!this.film) this.out.connect(this.film = (this.ctx as AudioContext).createMediaStreamDestination());
    return this.film.stream;
  }
  /** Nobody listens to a hidden page. */
  private readonly nap = () => { const c = this.ctx as AudioContext | null; if (c) void (document.hidden ? c.suspend() : c.resume()); };
  get muted() { return this.isMuted; }
  set muted(m: boolean) {
    this.isMuted = m;
    try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch { /* private mode */ }
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m ? 0 : LOUD, this.ctx.currentTime, 0.02);
    if (m) { this.hush(); this.stopMusic(0.1); }
  }
  /** Stop everything and release the audio device. */
  dispose() {
    if (this.timer) { clearInterval(this.timer); document.removeEventListener('visibilitychange', this.nap); }
    this.timer = null; this.wanted = null;
    if (this.ctx) { this.hush(); this.stopMusic(0.05); if (!this.offline) void (this.ctx as AudioContext).close(); }
    this.ctx = this.film = this.view = null;
  }

  private build(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    // everything -> limiter -> soft clipper (hard guarantee against peaks)
    const clip = ctx.createWaveShaper(), curve = new Float32Array(2049), knee = 0.6, room = CEILING - knee;
    for (let i = 0; i < curve.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < knee ? a : knee + room * Math.tanh((a - knee) / room)); }
    clip.curve = curve; clip.connect(ctx.destination); this.out = clip;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.14;
    lim.connect(clip);
    this.master = gain(this.isMuted ? 0 : LOUD, lim);
    this.sfx = gain(1, this.master);
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = OPEN; this.tone.Q.value = 0.4;
    this.tone.connect(gain(MUSIC, this.master));
    this.duck = gain(1, this.tone);
    this.music = gain(1.4, this.duck); this.drums = gain(0.75, this.duck);
    // one room for everything: decaying soft noise as impulse
    const hall = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let soft = 0; for (let i = 0; i < len; i++) { soft += 0.4 * (Math.random() * 2 - 1 - soft); d[i] = soft * (1 - i / len) ** 3; } }
    hall.buffer = ir; hall.connect(gain(0.5, this.master)); this.verb = gain(1, hall);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = this.noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  }
  private ready() { return !!this.ctx && !this.isMuted && (this.offline || this.ctx.state === 'running'); }

  // ── building blocks
  private voice(out: Out, src: AudioScheduledSourceNode, o: Sound, t: number, extra: AudioNode[] = []) {
    const ctx = this.ctx!, nodes = extra; let head: AudioNode = src;
    if (o.filter) {
      const f = ctx.createBiquadFilter(), c = o.filter;
      f.type = c.type; f.Q.value = c.q ?? 0.8; f.frequency.value = c.freq; f.frequency.setValueAtTime(c.freq, t);
      if (c.to) f.frequency.exponentialRampToValueAtTime(c.to, t + (c.time ?? o.dur));
      head.connect(f); head = f; nodes.push(f);
    }
    const g = ctx.createGain(), a = Math.min(o.attack ?? 0.004, o.dur * 0.9);
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain, t + a);
    if (o.hold) g.gain.setValueAtTime(o.gain, t + Math.min(a + o.hold, o.dur * 0.95));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    head.connect(g); g.connect(out.dest); nodes.push(g);
    this.count(out, src, nodes);
    src.stop(t + o.dur + 0.02);
  }
  private count(out: Out, src: AudioScheduledSourceNode, nodes: AudioNode[]) {
    out.live.add(src); this.peak = Math.max(this.peak, ++this.live);
    src.onended = () => { this.live--; src.disconnect(); for (const n of nodes) n.disconnect(); out.live.delete(src); if (!out.live.size) out.onEmpty?.(); };
  }
  private crowded(out: Out) { return this.live >= (out.music ? CROWD : FULL); }
  private t(out: Out, at: number, o: Tone) {
    if (this.crowded(out)) return;
    const ctx = this.ctx!, t = Math.max(at, ctx.currentTime), osc = ctx.createOscillator(), extra: AudioNode[] = [];
    osc.type = o.type ?? 'sine'; osc.frequency.value = o.freq; osc.frequency.setValueAtTime(o.freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide ?? o.dur));
    if (o.detune) osc.detune.value = o.detune;
    if (o.vib) {
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = o.vib.rate; depth.gain.value = o.vib.depth; lfo.connect(depth); depth.connect(osc.detune);
      lfo.start(t); lfo.stop(t + o.dur + 0.02); extra.push(lfo, depth);
    }
    osc.start(t); this.voice(out, osc, o, t, extra);
  }
  private n(out: Out, at: number, o: Noise) {
    if (this.crowded(out)) return;
    const ctx = this.ctx!, t = Math.max(at, ctx.currentTime), src = ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true; if (o.rate) src.playbackRate.value = o.rate;
    src.start(t, Math.random() * 1.8); this.voice(out, src, o, t);
  }
  /** Oscillators at fixed ratios under one lowpass + a band of noise, silent until set(). */
  private hold(types: OscillatorType[], ratios: number[], verb = 0.15, q = 2): Held {
    const ctx = this.ctx!, t = ctx.currentTime, pan = ctx.createStereoPanner(), wet = ctx.createGain(), low = ctx.createBiquadFilter(), tone = ctx.createGain(), band = ctx.createBiquadFilter(), wind = ctx.createGain(), src = ctx.createBufferSource();
    pan.connect(this.sfx); pan.connect(wet); wet.connect(this.verb); wet.gain.value = verb;
    low.type = 'lowpass'; low.Q.value = 1.5; band.type = 'bandpass'; band.Q.value = q; tone.gain.value = wind.gain.value = 0;
    low.connect(tone); tone.connect(pan); band.connect(wind); wind.connect(pan); src.buffer = this.noiseBuf; src.loop = true; src.connect(band);
    const all = [low, tone, band, wind, wet, pan], out: Out = { dest: pan, live: new Set(), music: false, onEmpty: () => { for (const n of all) n.disconnect(); } };
    const oscs = types.map((type) => { const o = ctx.createOscillator(); o.type = type; o.connect(low); this.count(out, o, []); return o; });
    this.count(out, src, []); src.start(t, Math.random());
    let fresh = true;
    const go = (p: AudioParam, v: number, at: number, tc: number) => { if (fresh) p.setValueAtTime(v, at); else p.setTargetAtTime(v, at, tc); };
    return {
      set: (s, at, tc = 0.018) => {
        for (let i = 0; i < oscs.length; i++) go(oscs[i].frequency, hz(s.m) * ratios[i], at, tc);
        go(low.frequency, s.cut, at, tc); go(band.frequency, s.air, at, tc); go(pan.pan, s.pan, at, tc);
        if (fresh) { for (const o of oscs) o.start(at); fresh = false; }
        tone.gain.setTargetAtTime(s.tone, at, tc); wind.gain.setTargetAtTime(s.wind, at, tc);
      },
      close: (fade = 0.03) => {
        const now = ctx.currentTime;
        for (const g of [tone.gain, wind.gain]) { g.cancelScheduledValues(now); g.setTargetAtTime(0, now, fade / 3); }
        if (fresh) for (const o of oscs) o.start(now);
        for (const s of out.live) s.stop(now + fade * 2.5 + 0.02);
      },
    };
  }

  // ── one-shot effects
  /** Lower the music for a moment; a weaker dip never cancels a deeper one. */
  private dipTo(depth: number, seconds: number) {
    const t = this.ctx!.currentTime;
    if (depth >= 1 || (t < this.dip.until && depth > this.dip.depth)) return;
    this.dip.depth = depth; this.dip.until = t + seconds;
    const g = this.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(depth * this.bed, t, 0.012); g.setTargetAtTime(this.bed, t + seconds, 0.16);
  }
  private setBed(b: number) {
    if (b === this.bed) return;
    this.bed = b;
    const t = this.ctx!.currentTime, g = this.duck.gain;
    if (t >= this.dip.until) { g.cancelScheduledValues(t); g.setTargetAtTime(b, t, 0.08); } else { g.cancelScheduledValues(this.dip.until); g.setTargetAtTime(b, this.dip.until, 0.16); }
  }
  private channel(gain: number, pan: number, verb: number): Out {
    const ctx = this.ctx!, g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain();
    g.gain.value = gain; p.pan.value = pan; w.gain.value = verb; g.connect(p); p.connect(this.sfx); p.connect(w); w.connect(this.verb);
    return { dest: g, live: new Set(), music: false, onEmpty: () => { g.disconnect(); p.disconnect(); w.disconnect(); } };
  }
  /** `x`: which one of a family (blow of the combo, nth, attack), `at` seconds from now. */
  private fx(name: Fx, pan = 0, x = 0, gain = 1, at = 0) {
    const t = this.ctx!.currentTime + at, was = this.last[name];
    if (was !== undefined && Math.abs(t - was) < ONCE || this.live >= FULL) return;
    this.last[name] = t;
    const [trim, depth, seconds, verb] = FX[name], out = this.channel(trim * gain, pan, verb);
    this.dipTo(depth, seconds + at);
    this.sound(name, out, t, x);
    if (!out.live.size) out.onEmpty!();
  }
  private sound(name: Fx, out: Out, t: number, x: number) {
    const v = 0.97 + Math.random() * 0.06, key = this.song;
    const T = (o: Tone, at = 0) => this.t(out, t + at, o), N = (o: Noise, at = 0) => this.n(out, t + at, o);
    const bell = (m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m), dur, gain, attack: 0.003 }, at); T({ freq: hz(m) * 2.76, dur: dur * 0.45, gain: gain * 0.22 }, at); };
    const sweep = (from: number, to: number, dur: number, gain: number, q = 1.5, attack = 0.01, at = 0) => N({ dur, gain, attack, filter: { type: 'bandpass', freq: from * v, to: to * v, q } }, at);
    const thump = (from: number, to: number, dur: number, gain: number, at = 0) => T({ freq: from * v, to: to * v, glide: dur * 0.6, dur, gain, attack: 0.002 }, at);
    const crunch = (freq: number, dur: number, gain: number, at = 0) => N({ dur, gain, attack: 0.001, rate: 0.5 * v, filter: { type: 'lowpass', freq: freq * v, to: freq * 0.25 } }, at);
    const metal = (freqs: number[], dur: number, gain: number, cut = 2200, at = 0) => freqs.forEach((f, i) => T({ type: 'square', freq: f * v, dur: dur * (1 - i * 0.14), gain: gain * (1 - i * 0.16), attack: 0.001, filter: { type: 'lowpass', freq: cut, to: cut * 0.35 } }, at));
    const glass = (n: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) T({ freq: (1500 + Math.random() * 1700), dur: 0.09 + Math.random() * 0.12, gain: gain * (1 - i / n * 0.6), attack: 0.001 }, at + i * 0.022 + Math.random() * 0.015); };
    const zap = (from: number, to: number, dur: number, gain: number, at = 0) => T({ type: 'sawtooth', freq: from * v, to: to * v, dur, gain, vib: { rate: 47, depth: 260 }, filter: { type: 'lowpass', freq: 3000, to: 900 } }, at);
    const robot = (n: number, lift: number, slide: number, gain: number, at = 0) => {
      if (!SPOKEN) return;
      const w = VOICES.scorpion;
      for (let i = 0; i < n; i++) { const m = w.base - 5 + lift + (slide ? slide * i : [0, 4, 2, 7, -1, 5][(i * 5 + n) % 6]), a = at + i * w.syl * 1.2; for (const f of [0, w.wobble]) T({ type: 'square', freq: hz(m) + f, to: hz(m + w.bend) + f, dur: w.syl, gain: f ? gain * 0.5 : gain, filter: { type: 'lowpass', freq: 2100 } }, a); }
    };
    const chord = (ms: number[], dur: number, gain: number, at = 0, cut = 2200) => ms.forEach((m, i) => T({ type: 'sawtooth', freq: hz(m + key), detune: i * 5 - 6, dur, gain, attack: 0.03, hold: dur * 0.35, filter: { type: 'lowpass', freq: 600, to: cut, time: 0.12 } }, at));
    switch (name) {
      // ── attacks that land
      case 'stab': thump(230, 42, 0.32, 0.9); crunch(2600, 0.2, 0.6); metal([311, 523, 784], 0.22, 0.12); break;
      case 'sweep': sweep(2600, 260, 0.34, 0.95, 1.1, 0.03); thump(120, 60, 0.2, 0.35, 0.02); break;
      case 'wave': thump(150, 34, 0.5, 0.7); crunch(2600, 0.45, 1); metal([196, 311, 466], 0.3, 0.17, 1700); metal([233, 349], 0.25, 0.12, 1700, 0.06); sweep(900, 300, 0.5, 0.5, 0.8, 0.05); break;
      case 'roll': thump(180, 60, 0.2, 0.7); metal([147, 233, 392], 0.35, 0.16, 1500); metal([165, 262, 440], 0.25, 0.1, 1500, 0.12); break;
      case 'bolt': zap(1500 + 150 * x, 260, 0.2, 0.32); crunch(3400, 0.08, 0.55); thump(200, 80, 0.12, 0.45); break;
      case 'charge': thump(170, 40, 0.4, 0.75); crunch(2800, 0.4, 0.9); metal([110, 175, 294, 466], 0.7, 0.18, 1800); for (let i = 0; i < 4; i++) metal([370 + 90 * i], 0.12, 0.1, 2400, 0.18 + i * 0.07); break;
      case 'claw': N({ dur: 0.05, gain: 0.9, attack: 0.001, filter: { type: 'bandpass', freq: 1900 * v, q: 2 } }); metal([415, 698], 0.12, 0.14); thump(190, 90, 0.1, 0.5); break;
      case 'lock': bell(83 + key, 0.22, 0.2); bell(83 + key, 0.2, 0.14, 0.07); break;
      case 'stuck': // a tail that goes "sproing"
        T({ type: 'triangle', freq: 165 * v, to: 118, dur: 0.95, gain: 0.5, attack: 0.003, vib: { rate: 13, depth: 420 } }); T({ type: 'sawtooth', freq: 330 * v, to: 236, dur: 0.7, gain: 0.12, attack: 0.003, vib: { rate: 13, depth: 420 }, filter: { type: 'lowpass', freq: 1800, to: 400 } }); break;
      // ── the hero moves
      case 'jump': T({ type: 'triangle', freq: 250 * v, to: 640 * v, dur: 0.2, gain: 0.3 }); sweep(500, 1900, 0.2, 0.4, 1.4, 0.03); break;
      case 'land': thump(230, 90, 0.12, 0.4); crunch(2600, 0.1, 0.6); break;
      case 'dash': sweep(500, 2400, 0.22, 0.7, 1.3, 0.06); thump(170, 90, 0.08, 0.3); break;
      case 'duck': T({ type: 'triangle', freq: 420 * v, to: 170 * v, dur: 0.18, gain: 0.3 }); sweep(1500, 350, 0.22, 0.45, 1.3, 0.02); break;
      case 'step': thump(150 + 25 * x, 80, 0.06, 0.4); N({ dur: 0.04, gain: 0.25, attack: 0.002, filter: { type: 'bandpass', freq: 1500 + 300 * x, q: 1.2 } }); break;
      // ── shield
      case 'shieldOn': [64, 71, 76].forEach((m, i) => T({ type: 'triangle', freq: hz(m + key - 5), to: hz(m + key), glide: 0.1, dur: 0.34, gain: 0.2, attack: 0.015, vib: { rate: 17, depth: 25 } }, i * 0.025)); sweep(700, 3200, 0.25, 0.25, 2, 0.08); break;
      case 'shieldOff': T({ type: 'triangle', freq: hz(71 + key), to: hz(64 + key), dur: 0.2, gain: 0.22, attack: 0.01 }); break;
      case 'absorb': thump(200, 65, 0.25, 0.7); T({ type: 'triangle', freq: hz(52 + key), dur: 0.5, gain: 0.35, attack: 0.004, vib: { rate: 21, depth: 60 } }); bell(71 + key, 0.4, 0.2); zap(700, 200, 0.18, 0.12); break;
      case 'reflect': // caught, then sent back: down into the spring and up out of it
        thump(240, 60, 0.25, 0.7); T({ type: 'sawtooth', freq: hz(52 + key), to: hz(88 + key), dur: 0.42, gain: 0.2, attack: 0.02, filter: { type: 'lowpass', freq: 900, to: 3600 } }, 0.05);
        [76, 80, 83, 88].forEach((m, i) => bell(m + key, 0.6, 0.22, 0.05 + i * 0.05)); break;
      case 'shieldBreak': thump(200, 45, 0.35, 0.8); crunch(3000, 0.15, 0.6); glass(12, 0.16, 0.02); T({ type: 'triangle', freq: hz(71 + key), to: hz(50 + key), dur: 0.6, gain: 0.3, vib: { rate: 9, depth: 60 } }, 0.05); break;
      // ── sword
      case 'slash1': sweep(500, 2900, 0.2, 0.8, 1.6, 0.07); T({ type: 'sawtooth', freq: 130, to: 260, dur: 0.16, gain: 0.12, attack: 0.05, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'slash2': sweep(2900, 600, 0.22, 0.8, 1.6, 0.05); T({ type: 'sawtooth', freq: 280, to: 160, dur: 0.17, gain: 0.12, attack: 0.04, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'slash3': sweep(320, 3300, 0.32, 1, 1.2, 0.14); T({ type: 'sawtooth', freq: 98, to: 330, dur: 0.3, gain: 0.2, attack: 0.13, filter: { type: 'lowpass', freq: 500, to: 2200 } }); T({ type: 'triangle', freq: hz(64 + key), to: hz(76 + key), dur: 0.3, gain: 0.14, attack: 0.12 }); break;
      case 'miss': sweep(1300, 420, 0.18, 0.4, 1.2, 0.04); break;
      // dull: this is the wrong place to hit
      case 'armour': metal([185, 293, 497], 0.2, 0.17, 1100); thump(130, 70, 0.12, 0.6); N({ dur: 0.04, gain: 0.35, attack: 0.001, filter: { type: 'bandpass', freq: 1100, q: 1.5 } }); break;
      case 'battery': thump(220, 60, 0.2, 0.75); crunch(3800, 0.09, 0.5); glass(5, 0.13, 0.01); zap(900, 240, 0.2, 0.16, 0.02); bell(comboMidi(x) + 4 + key - 12, 0.45, 0.32); bell(comboMidi(x + 2) + 4 + key - 12, 0.4, 0.2, 0.07); break;
      case 'core': thump(180, 45, 0.3, 0.9); crunch(3000, 0.12, 0.5); T({ type: 'triangle', freq: hz(52 + key), dur: 0.5, gain: 0.3, vib: { rate: 12, depth: 70 } }); for (const i of [0, 2, 4]) bell(comboMidi(x + i) + 4 + key - 12, 0.55, 0.2, i * 0.02); break;
      case 'tail': thump(200, 70, 0.18, 0.75); N({ dur: 0.06, gain: 0.7, attack: 0.001, filter: { type: 'bandpass', freq: 1500 * v, q: 1.5 } }); T({ type: 'sawtooth', freq: 240, to: 150, dur: 0.24, gain: 0.16, vib: { rate: 24, depth: 180 }, filter: { type: 'lowpass', freq: 1500 } }, 0.03); bell(comboMidi(x) + 4 + key - 12, 0.4, 0.3); break;
      // awake it holds its plates close: the blade skids off; helpless: the blow goes in, with the weight of the whole hero behind it
      case 'scratch': N({ dur: 0.12, gain: 0.5, attack: 0.002, filter: { type: 'bandpass', freq: 2600 * v, to: 1500, q: 3 } }); metal([523, 831], 0.1, 0.1, 2600); bell(comboMidi(x) + 4 + key - 12, 0.18, 0.12); break;
      case 'deep': thump(150, 36, 0.42, 1); crunch(1500, 0.22, 0.8); T({ type: 'sawtooth', freq: hz(40 + key), dur: 0.32, gain: 0.22, attack: 0.004, filter: { type: 'lowpass', freq: 1400, to: 200 } }); break;
      case 'blast': thump(160, 34, 0.7, 0.7); thump(260, 60, 0.2, 0.5); crunch(2600, 0.6, 0.85); zap(600, 120, 0.4, 0.14, 0.05); for (const i of [0, 2, 4, 6]) bell(degree(64, SCALES.major, i) + key, 0.8, 0.16, 0.04 + i * 0.025); break;
      // ── advantage
      case 'evade': sweep(2200, 700, 0.24, 0.55, 2, 0.08); bell(76 + key, 0.25, 0.14, 0.06); break;
      case 'perfect': // time stretches: everything sinks, hangs, and springs back
        T({ type: 'triangle', freq: hz(76 + key), to: hz(52 + key), glide: 0.4, dur: 0.62, gain: 0.26, attack: 0.01, hold: 0.2 }); sweep(3000, 260, 0.45, 0.8, 1.6, 0.03); sweep(300, 2600, 0.3, 0.5, 1.8, 0.22, 0.42);
        [76, 83, 88].forEach((m, i) => bell(m + key, 0.7, 0.2, i * 0.055)); break;
      case 'epicReady': // the first notes of the hero's tune
        [67, 74, 79].forEach((m, i) => { T({ type: 'sawtooth', freq: hz(m + key), dur: i > 1 ? 0.8 : 0.16, gain: 0.17, attack: 0.012, hold: i > 1 ? 0.35 : 0.06, filter: { type: 'lowpass', freq: 900, to: 3000, time: 0.08 } }, i * 0.13); bell(m + key, i > 1 ? 1 : 0.3, 0.2, i * 0.13); });
        sweep(500, 3600, 0.5, 0.25, 1.5, 0.35); break;
      case 'raise': bell(76 + key, 0.7, 0.22); bell(83 + key, 0.8, 0.14, 0.03); sweep(900, 3400, 0.4, 0.3, 3, 0.2); break;
      case 'epic': // a falling star: the whoosh, the blow deep under it, a major chord opening above
        sweep(300, 2600, 0.24, 0.8, 1, 0.2); thump(175, 28, 1.4, 0.75, 0.14); crunch(2400, 0.9, 0.9, 0.14); N({ dur: 1.5, gain: 0.5, attack: 0.05, hold: 0.35, filter: { type: 'bandpass', freq: 1500, to: 240, q: 0.7 } }, 0.16);
        chord([52, 59, 64, 68, 71], 1.7, 0.12, 0.16, 2600); [76, 80, 83, 88, 92].forEach((m, i) => bell(m + key, 0.8, 0.09, 0.35 + i * 0.07)); break;
      case 'stun': for (const [i, m] of [71, 66, 69, 62].entries()) T({ type: 'triangle', freq: hz(m), to: hz(m - 6), dur: 0.24, gain: 0.32, vib: { rate: 8, depth: 120 } }, i * 0.15); robot(4, 2, -2, 0.07, 0.1); break;
      case 'tweet': for (let i = 0; i < 2 + x; i++) T({ freq: 1900 + 260 * x, to: 2700 + 160 * i, dur: 0.07, gain: 0.3, attack: 0.012 }, i * 0.085); break;
      case 'break': // glass, short circuit, thunder, and the machine sighs as it runs down
        thump(180, 32, 0.9, 0.7); crunch(4200, 0.35, 1); glass(18, 0.15); for (let i = 0; i < 6; i++) zap(1300 - i * 130, 220, 0.11, 0.2, 0.12 + i * 0.09 + Math.random() * 0.03);
        N({ dur: 2.2, gain: 0.7, attack: 0.1, hold: 0.4, rate: 0.35, filter: { type: 'lowpass', freq: 520, to: 90 } }, 0.25); T({ type: 'sawtooth', freq: hz(59 + key), to: hz(28 + key), dur: 1.3, gain: 0.22, attack: 0.03, hold: 0.5, vib: { rate: 11, depth: 90 }, filter: { type: 'lowpass', freq: 1800, to: 250 } }, 0.15); break;
      // ── states
      case 'hurt': thump(140, 42, 0.3, 0.9); crunch(900, 0.2, 0.6); for (const d of [0, 1]) T({ type: 'triangle', freq: hz(64 + d), to: hz(52 + d), dur: 0.36, gain: 0.28, filter: { type: 'lowpass', freq: 1800, to: 500 } }, 0.02); robot(3, 5, 2, 0.06, 0.4); break;
      case 'heal': [64, 68, 71, 76].forEach((m, i) => { T({ freq: hz(m + key), dur: 0.7, gain: 0.26, attack: 0.03 }, i * 0.08); bell(m + key + 12, 0.5, 0.08, i * 0.08); }); break;
      case 'phase': // thunder rolls and the scorpion says something cheeky
        N({ dur: 2, gain: 0.55, attack: 0.06, hold: 0.25, rate: 0.5, filter: { type: 'lowpass', freq: 1300, to: 110 } }); thump(95, 34, 1, 0.35, 0.05); robot(5, 0, 2, 0.16, 0.12); break;
      case 'storm': // the sky tears open, and a horn call climbs out of it
        thump(120, 30, 1.1, 0.7); crunch(4200, 0.3, 0.8); for (let i = 0; i < 5; i++) zap(1500 - i * 170, 260, 0.1, 0.16, 0.05 + i * 0.08); N({ dur: 1.8, gain: 0.6, attack: 0.05, hold: 0.4, rate: 0.4, filter: { type: 'lowpass', freq: 900, to: 90 } }, 0.05);
        [52, 59, 64].forEach((m, i) => { for (const d of [0, 12]) T({ type: 'sawtooth', freq: hz(m + d + key), detune: d - 6, dur: i > 1 ? 0.85 : 0.2, gain: d ? 0.12 : 0.2, attack: 0.015, hold: i > 1 ? 0.45 : 0.1, filter: { type: 'lowpass', freq: 700, to: 2600, time: 0.1, q: 1.2 } }, 0.12 + i * 0.17); }); break;
      case 'final': thump(140, 32, 1, 0.45); crunch(2400, 0.5, 0.5); T({ type: 'sawtooth', freq: hz(64 + key), to: hz(40 + key), dur: 1.3, gain: 0.3, attack: 0.04, hold: 0.5, vib: { rate: 10, depth: 80 }, filter: { type: 'lowpass', freq: 2200, to: 500 } }); chord([52, 59, 64, 68], 2, 0.11, 0.7, 2200); break;
      case 'won': thump(150, 40, 0.6, 0.4); N({ dur: 1.6, gain: 0.16, attack: 0.02, filter: { type: 'bandpass', freq: 4200, to: 2600, q: 0.6 } }); for (let i = 0; i < 9; i++) bell(degree(64, SCALES.major, i) + key, 0.7, 0.17, 0.12 + i * 0.06); robot(5, 0, -2, 0.05, 1.1); break;
      case 'lost': [64, 60, 62, 67].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.85, gain: 0.3, attack: 0.05 }, i * 0.3)); break; // warm, ends upwards: once more
      case 'retry': [64, 71, 76].forEach((m, i) => bell(m + key, 0.35, 0.3, i * 0.08)); break;
      case 'pause': [71, 64].forEach((m, i) => T({ freq: hz(m), dur: 0.28, gain: 0.3, attack: 0.008 }, i * 0.12)); break;
      case 'resume': [64, 71].forEach((m, i) => T({ freq: hz(m), dur: 0.28, gain: 0.3, attack: 0.008 }, i * 0.1)); break;
      case 'say': // x > 0: the helper, x < 0: the scorpion; as long as the sentence
        if (!SPOKEN) break; if (x < 0) robot(-x, 0, 0, 0.1); else for (let i = 0; i < x; i++) { const m = 79 + [0, 4, 2, 7, -1, 5][(i * 5 + x) % 6]; T({ type: 'triangle', freq: hz(m), to: hz(m + 3), dur: 0.065, gain: 0.16, attack: 0.008 }, i * 0.075); }
        break;
      case 'knock': break; // see knock()
    }
  }
  /** One knock of a warning, in the material of the attack; `pip` 1..3 is the count before the hit, 0 the rest. */
  private knock(w: Warning, pip: number, at: number) {
    const out = this.channel(FX.knock[0], w.pan, FX.knock[3]), t = this.ctx!.currentTime + at, up = pip === 3, soft = pip ? 1 : 0.6, key = this.song;
    const T = (o: Tone) => this.t(out, t, o), N = (freq: number, q: number, dur: number, gain: number) => this.n(out, t, { dur, gain: gain * soft, attack: 0.002, filter: { type: 'bandpass', freq, q } });
    switch (w.id) {
      case 'stab': T({ type: 'triangle', freq: hz((up ? 83 : 76) + key), dur: 0.13, gain: 0.32 }); T({ freq: hz(76 + key) * 2.76, dur: 0.05, gain: 0.05 }); break;
      case 'sweep': T({ freq: hz((up ? 78 : 71) + key), to: hz((up ? 83 : 74) + key), dur: 0.12, gain: 0.34, attack: 0.01 }); break;
      case 'wave': T({ freq: up ? 190 : 140, to: up ? 95 : 70, dur: 0.17, gain: 0.75, attack: 0.002 }); N(500, 1, 0.06, 0.35); break;
      case 'roll': N(up ? 1100 : 760, 4, 0.06, 1); T({ type: 'square', freq: up ? 330 : 233, dur: 0.09, gain: 0.13 * soft, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'bolt': T({ type: 'square', freq: hz((up ? 83 : 76) + key + 2 * (w.nth - 1)), dur: 0.08, gain: 0.13, vib: { rate: 60, depth: 200 }, filter: { type: 'lowpass', freq: 2800 } }); break;
      case 'charge': for (const m of [52, 56]) T({ type: 'square', freq: hz(m + key + (up ? 5 : 0)), dur: 0.13, gain: 0.15, hold: 0.06, filter: { type: 'lowpass', freq: 1500 } }); break; // honk
      case 'claw': N(up ? 2100 : 1500, 2.5, 0.045, 0.9); T({ type: 'triangle', freq: up ? 620 : 440, dur: 0.05, gain: 0.25 * soft }); break;
    }
  }

  // ── held voices
  private warn(id: AttackId, seconds: number, nth: number, pan: number) {
    const was = this.warning;
    if (was?.id === id && Math.abs(was.left - seconds) < 0.12 && was.seconds - was.left < 0.12) { was.pan = pan; was.nth = nth; return; } // the view told us first
    this.stopWarn();
    if (seconds < 0.08) return;
    this.warning = { id, nth, seconds, left: seconds, pan, voice: this.hold(...TIMBRE[id]), knocks: knocks(id, seconds), next: 0 };
    this.setBed(0.55);
  }
  private stopWarn(fade = 0.03) { if (this.warning) { this.warning.voice.close(fade); this.warning = null; this.setBed(1); } }
  /** Ends what sounds only as long as the fight feeds it: left without a word, it would hum on in the menus. */
  private hush() {
    if (!this.ctx) return;
    this.stopWarn();
    for (const k in this.held) this.drop(k as keyof typeof this.held, 0.1);
  }
  private drop(k: keyof typeof this.held, fade: number) { const h = this.held[k]; if (h) { h.close(fade); delete this.held[k]; } }

  private feedWarning(v: ActView, t: number, dt: number) {
    const a = v.boss.attack, coming = v.state === 'fight' && a?.stage === 'warn' ? a : null;
    let w = this.warning;
    if (v.state !== 'fight') return this.stopWarn();
    // after a pause the event is long gone: pick the warning up from the view
    if (coming && (!w || w.id !== coming.id || Math.abs(w.left - coming.left) > 0.2) && coming.left > 0.15) { this.warn(coming.id, coming.left / Math.max(0.05, 1 - coming.k), coming.nth, 0); w = this.warning; }
    if (!w) return;
    const same = coming?.id === w.id;
    if (same) w.left = coming.left; else w.left -= dt * v.pace;
    // heard when it is due, not when the loudspeaker gets to it
    const late = this.offline ? 0 : Math.min(0.12, (this.ctx as AudioContext).outputLatency || 0), left = w.left - late * v.pace;
    if (left <= 0) { if (!same) this.stopWarn(); return; }
    w.pan = same && (w.id === 'stab' || w.id === 'bolt') ? screenPan(v, coming.x, coming.z) * 0.5 : w.id === 'sweep' || w.id === 'claw' ? w.pan : screenPan(v, v.boss.x, v.boss.z) * 0.6;
    const s = warnShape(w.id, clamp(1 - left / w.seconds), w.nth, !!coming?.locked, this.shape);
    s.m += w.id === 'bolt' ? this.song : 0; s.tone *= WARN[w.id]; s.wind *= WARN[w.id]; s.pan = Math.max(-0.9, Math.min(0.9, s.pan + w.pan * 0.5));
    w.voice.set(s, t);
    for (; w.next < w.knocks.length && left - 0.07 <= w.knocks[w.next].before; w.next++) {
      const k = w.knocks[w.next], wait = left - k.before;
      if (wait > -0.04) this.knock(w, k.pip, Math.max(0, wait) / Math.max(0.3, v.pace));
    }
  }
  /** Waves, barrels and bolts under way: one voice for each kind, the one that is closest. */
  private feedHazards(v: ActView, t: number) {
    const h = v.hero, best = this.best, on = v.state === 'fight'; let spin = 0;
    best.ring = best.barrel = best.bolt = 0;
    for (const z of on ? v.hazards : NONE) {
      if (z.kind === 'blade') continue;
      const d = Math.hypot(h.x - z.x, h.z - z.z), c = z.kind === 'ring' ? Math.exp(-Math.abs(d - z.r) / 1.7) : Math.exp(-Math.max(0, d - 0.8) / 3.2);
      if (c <= best[z.kind]) continue;
      best[z.kind] = c;
      const s = this.near[z.kind];
      s.pan = z.kind === 'ring' ? 0 : screenPan(v, z.x, z.z);
      if (z.kind === 'ring') { s.m = 33 + 14 * c; s.tone = 0.2 * c; s.cut = 250 + 500 * c; s.air = 260 + 900 * c; s.wind = 0.5 * c; }
      else if (z.kind === 'barrel') { spin = z.spin; s.m = 34 + 8 * c; s.tone = 0.2 * c * (0.75 + 0.25 * Math.sin(2 * z.spin)); s.cut = 350 + 500 * c; s.air = 260 + 400 * c; s.wind = 0.5 * c; }
      else { s.m = (z.mine ? 74 : 62) + 12 * c; s.tone = 0.13 * c; s.cut = 1400 + 1400 * c; s.air = 1800 + 1200 * c; s.wind = 0.16 * c; }
    }
    for (const k of KINDS) {
      if (best[k] <= 0.02) { this.drop(k, 0.08); continue; }
      (this.held[k] ??= k === 'ring' ? this.hold(['sawtooth', 'sine'], [1, 2], 0.15, 1) : k === 'barrel' ? this.hold(['sawtooth', 'triangle'], [1, 1.51], 0.12, 1) : this.hold(['sawtooth', 'square'], [1, 1.02])).set(this.near[k], t, 0.03);
    }
    // the barrel clonks once every half turn
    const turn = Math.floor(Math.abs(spin) / Math.PI);
    if (best.barrel > 0.05 && turn !== this.turns) this.fx('roll', this.near.barrel.pan, 0, 0.5 * best.barrel);
    this.turns = turn;
  }

  /** Call once per frame. The sound keeps its own time, so `dt` is not used. */
  update(v: ActView, _dt = 0) {
    this.fed = performance.now(); this.view = v;
    if (!this.ready()) return;
    const t = this.ctx!.currentTime, dt = Math.min(0.1, Math.max(0, t - this.clock)); this.clock = t;
    if (this.stand.update(v)) { this.song = keyOf(v.phase, true); this.fx('storm'); this.breakOff(0.7); }
    const fight = v.state === 'fight', b = v.boss, h = v.hero;
    // slow motion: the music sinks under water; a hit-stop is too short for that
    const slow = fight && v.pace > 0 && v.pace < 0.8 && b.act !== 'final', deep = v.state === 'paused' || v.state === 'lost';
    const muffle = slow ? 900 : deep ? 480 : OPEN;
    if (v.pace > 0 && muffle !== this.muffled) { this.tone.frequency.cancelScheduledValues(t); this.tone.frequency.setTargetAtTime(muffle, t, slow ? 0.03 : 0.15); this.muffled = muffle; }
    if (v.pace > 0) this.slow = slow;
    this.pump();
    this.feedWarning(v, t, dt);
    this.feedHazards(v, t);
    const s = this.shape;
    if (fight && h.shield.on) {
      const e = h.shield.energy, tired = e < 0.35 ? 0.5 + 0.5 * Math.sin(v.time * 34) : 1;
      s.m = 52 + this.song - (1 - e) * 3; s.tone = 0.05 * (0.5 + 0.5 * tired); s.cut = 500 + 700 * e; s.air = 1700; s.wind = 0.03 * tired; s.pan = 0;
      (this.held.shield ??= this.hold(['sawtooth', 'triangle', 'triangle'], [1, 1.5, 2.005], 0.25)).set(s, t, 0.05);
    } else this.drop('shield', 0.12);
    const up = h.epic.raised;
    if (fight && up > 0 && h.act !== 'epic') {
      // many voices drawing breath: the chord climbs an octave while the light gathers
      s.m = 52 + this.song + 12 * up; s.tone = 0.04 + 0.1 * up; s.cut = 450 + 1900 * up; s.air = 500 + 2300 * up; s.wind = 0.06 + 0.24 * up; s.pan = 0;
      (this.held.raise ??= this.hold(['sawtooth', 'sawtooth', 'sawtooth', 'triangle'], [1, 1.498, 2.008, 2.52], 0.5, 1.2)).set(s, t, 0.05);
    } else this.drop('raise', 0.12);
    if (fight && h.act === 'move' && h.y < 0.05 && Math.abs(h.v) > 0.15) { this.walked += dt * v.pace; if (this.walked > 0.25) { this.walked = 0; this.foot = 1 - this.foot; this.fx('step', this.foot * 0.3 - 0.15, this.foot); } } else this.walked = 0.2;
    // birds round its head
    if (fight && b.act === 'stunned') { this.birds += dt * v.pace; if (this.birds > 0.42) { this.birds = 0; const n = Math.floor(b.since / 0.42); this.fx('tweet', Math.max(-0.8, Math.min(0.8, screenPan(v, b.x, b.z) + 0.55 * Math.sin(n * 1.3))), n % 2); } } else this.birds = 0;
  }
  private muffled = OPEN;

  onEvent(e: ActEvent, v: ActView) {
    this.view = v;
    if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry') this.hush();
    if (!this.ready()) return;
    const b = v.boss, mid = screenPan(v, b.x, b.z), side = (s: 'L' | 'R') => { const k = s === 'R' ? 2 : -2; return screenPan(v, b.x + k * Math.cos(b.yaw), b.z - k * Math.sin(b.yaw)); };
    switch (e.type) {
      case 'warn': this.warn(e.attack, e.seconds, e.nth, e.attack === 'sweep' || e.attack === 'claw' ? side(e.side) : mid); break;
      case 'lock': this.fx('lock', this.warning?.pan ?? mid); break;
      case 'strike': if (this.warning?.id === e.attack && this.warning.left < 0.12) this.stopWarn(0.05); this.fx(e.attack, screenPan(v, e.x, e.z), e.nth); break;
      case 'dash': this.fx('dash', e.dir * 0.45); break;
      case 'evade': this.fx(e.perfect ? 'perfect' : 'evade'); break;
      case 'shield': this.fx(e.on ? 'shieldOn' : 'shieldOff'); break;
      case 'absorb': case 'reflect': case 'shieldBreak': case 'jump': case 'land': case 'duck': case 'miss': case 'epicReady': case 'raise': case 'heal': case 'retry': case 'pause': case 'resume': this.fx(e.type); break;
      case 'slash': this.fx(`slash${e.n}`, 0.25 * Math.cos(e.degrees * Math.PI / 180)); break;
      case 'hit': {
        const pan = screenPan(v, e.x, e.z), name = e.part === 'batteryL' || e.part === 'batteryR' ? 'battery' : e.part;
        if (!e.n) { this.fx('blast', pan, 0, 0.6 + 0.4 * clamp(e.power)); break; }
        const third = e.n === 3 ? 1.2 : 1, x = Math.max(0, e.combo - 1), w = weightOf(e.power, e.n);
        if (name === 'armour') { this.fx(name, pan, x, third); break; }
        this.fx(name, pan, x, third * (0.44 + 0.66 * w)); if (w < 0.5) this.fx('scratch', pan, x, third); else this.fx('deep', pan, x, third * w); break;
      }
      case 'epic': this.stopWarn(); this.fx('epic'); break;
      case 'stun': this.stopWarn(); this.fx('stun', mid, 0, 1, 0.12); break;
      case 'stuck': this.fx('stuck', mid, 0, 1, 0.05); break;
      case 'break': this.stopWarn(); this.fx('break', side(e.part === 'batteryR' ? 'R' : 'L')); this.breakOff(); break;
      case 'hurt': this.fx('hurt'); break;
      case 'phase': this.fx('phase', 0, 0, e.index ? 1 : 0.8); break;
      case 'final': this.stopWarn(); this.fx('final'); this.breakOff(); break;
      case 'won': this.fx('won'); this.breakOff(); break;
      case 'lost': this.fx('lost'); this.breakOff(); break;
      case 'say': this.say(e.who, e.text); break;
    }
  }
  private say(who: 'helper' | 'enemy', text: Text) { const n = Math.max(3, Math.min(12, Math.round(text.ro.length / 6))); this.fx('say', 0, who === 'helper' ? n : -n); }

  // ── music
  setMusic(on: 'fight' | null) {
    this.wanted = on;
    if (!on) { if (this.ctx) this.stopMusic(0.5); } else this.pump();
  }
  /** The band falls silent at once and comes back on a beat after `silence` s with what belongs to the new moment. */
  private breakOff(silence = 0.25) { if (this.epoch) { this.stopMusic(0.09); this.cut = silence; } }
  private stopMusic(fade: number) {
    const e = this.epoch; if (!e) return;
    this.epoch = null;
    const now = this.ctx!.currentTime, outs = [e.drums, e.low, e.keys, e.lead].filter((o) => o.live.size); let n = outs.length;
    const free = () => { for (const x of e.nodes) x.disconnect(); };
    for (const x of e.nodes) { x.gain.cancelScheduledValues(now); x.gain.setTargetAtTime(0, now, fade / 4); }
    if (!n) free();
    for (const o of outs) { o.onEmpty = () => { if (!--n) free(); }; for (const s of o.live) s.stop(now + fade * 1.6); }
  }
  private startMusic(): Epoch {
    const ctx = this.ctx!, node = (to: AudioNode, v = 1) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const drums = node(this.drums), music = node(this.music), wet = node(this.verb, 0.45), pump = node(music), nodes = [drums, music, wet, pump];
    const send = (amount: number) => { const g = node(music), w = node(wet, amount); g.connect(w); nodes.push(g, w); return g; }, out = (dest: AudioNode): Out => ({ dest, live: new Set(), music: true });
    return { nodes, pump, drums: out(drums), low: out(pump), keys: out(send(0.3)), lead: out(send(0.25)) };
  }
  /** Schedule the music that starts in the next `ahead` seconds. */
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return;
    const now = this.ctx!.currentTime;
    if (!this.epoch) {
      this.epoch = this.startMusic();
      if (this.cut) { // keep the grid: wait for a beat a little later
        while (this.next < now + this.cut || this.step % 4) { this.next += STEP; this.step++; }
        this.cut = 0;
      } else { this.next = now + 0.06; this.step = 0; }
      this.origin = -1;
    }
    const { due, next, step } = dueSteps(this.next, this.step, now, ahead, STEP);
    this.next = next; this.step = step;
    for (const d of due) this.playStep(d.step, d.at);
  }
  private playStep(step: number, at: number) {
    const v = this.view, e = this.epoch!, now = this.ctx!.currentTime;
    // changes happen on the beat; the hero's tune waits for the bar, it is only a change of melody
    const want = this.stand.on ? 'storm' : sectionOf(v), begun = this.stand.begun, calm = (want === 'hero' || want === 'fight') && (this.section === 'hero' || this.section === 'fight');
    const phase = v?.phase ?? 0, first = this.origin < 0;
    if (first || (step % 4 === 0 && (want !== this.section || phase !== this.phase) && (!calm || phase !== this.phase || (step - this.origin) % 16 === 0))) { this.section = want; this.phase = phase; this.song = keyOf(phase, begun); this.origin = step; }
    const n = step - this.origin;
    if (n % 8 === 0) {
      this.level = levelOf(v?.heat ?? 0.3, phase, this.level);
      const g = (0.7 + 0.12 * this.level) * (this.section === 'storm' ? 0.88 : 1); this.music.gain.setTargetAtTime(1.4 * g, at, 0.2); this.drums.gain.setTargetAtTime(0.75 * g, at, 0.2);
    }
    // run-up into the next section when its time is known
    const wait = this.section === 'intro' || this.section === 'break' ? (v && v.pace > 0 ? actLeft(v.boss.since, v.boss.k) - (at - now) : Infinity) : Infinity;
    const fill = wait > 0 && wait < BAR ? 1 - wait / BAR : 0;
    for (const x of score({ section: this.section, bar: Math.floor(n / 16), s: n % 16, level: this.level, phase, half: this.slow, fill, open: v?.boss.act === 'stunned' })) this.play(x, at, e);
  }
  private play(x: Note, t: number, e: Epoch) {
    const g = x.g, m = x.m + this.song, f = hz(m), d = x.len * STEP, dr = e.drums, low = e.low;
    switch (x.v) {
      case 'kick':
        this.t(dr, t, { freq: 155, to: 46, glide: 0.09, dur: 0.24, gain: 0.8 * g, attack: 0.002, hold: 0.03 }); this.n(dr, t, { dur: 0.018, gain: 0.16 * g, attack: 0.001, filter: { type: 'highpass', freq: 2500 } });
        e.pump.gain.setTargetAtTime(0.45, t, 0.005); e.pump.gain.setTargetAtTime(1, t + 0.04, 0.07); break;
      case 'snare': this.t(dr, t, { type: 'triangle', freq: 220, to: 160, dur: 0.11, gain: 0.36 * g }); this.n(dr, t, { dur: 0.17, gain: 0.36 * g, filter: { type: 'bandpass', freq: 2100, q: 0.7 } }); break;
      case 'clap': for (let i = 0; i < 3; i++) this.n(dr, t + i * 0.011, { dur: i === 2 ? 0.14 : 0.02, gain: 0.28 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1500, q: 1.1 } }); break;
      case 'hat': this.n(dr, t, { dur: 0.045, gain: 0.14 * g, attack: 0.002, filter: { type: 'highpass', freq: 7500 } }); break;
      case 'ring': this.n(dr, t, { dur: 0.17, gain: 0.12 * g, attack: 0.002, filter: { type: 'highpass', freq: 6200 } }); break;
      case 'tom': this.t(dr, t, { freq: hz(x.m) * 1.6, to: hz(x.m), glide: 0.08, dur: 0.32, gain: 0.6 * g, attack: 0.002 }); this.n(dr, t, { dur: 0.06, gain: 0.14 * g, filter: { type: 'lowpass', freq: 1200 } }); break;
      case 'crash': this.n(dr, t, { dur: 1.3, gain: 0.17 * g, attack: 0.002, filter: { type: 'highpass', freq: 4200 } }); break;
      case 'riser': this.n(dr, t, { dur: d, gain: 0.12 * g, attack: d * 0.92, filter: { type: 'bandpass', freq: 500, to: 5000, q: 1.5 } }); break;
      case 'bass': // a gut string with a bite, an octave of growl on top so that small loudspeakers have it too
        this.t(low, t, { type: 'triangle', freq: f, dur: d, gain: 0.36 * g, attack: 0.005, hold: d * 0.5 });
        this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: d, gain: 0.17 * g, attack: 0.004, hold: d * 0.3, filter: { type: 'lowpass', freq: 1500, to: 320, q: 2 } }); break;
      case 'pad': for (const detune of [-9, 9]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.25, gain: 0.03 * g, attack: 0.25, hold: d * 0.65, filter: { type: 'lowpass', freq: 1500, q: 0.3 } }); break;
      case 'choir': this.t(e.lead, t, { type: 'sawtooth', freq: hz(m + 12), detune: x.m % 5 * 3 - 6, dur: d + 0.2, gain: 0.13 * g, attack: 0.18, hold: d * 0.6, vib: { rate: 5.2, depth: 14 }, filter: { type: 'bandpass', freq: 620, to: 1050, time: d * 0.5, q: 1.6 } }); break;
      case 'arp': this.t(e.keys, t, { type: 'square', freq: f, dur: 0.17, gain: 0.06 * g, filter: { type: 'lowpass', freq: 3200, to: 600, time: 0.11, q: 2 } }); break;
      case 'stab': this.t(e.keys, t, { type: 'sawtooth', freq: f, dur: d, gain: 0.07 * g, attack: 0.012, hold: d * 0.4, filter: { type: 'lowpass', freq: 700, to: 2800, time: 0.04, q: 1.2 } }); break;
      case 'lead': {
        const vib = d > 0.4 ? { rate: 5.5, depth: 13 } : undefined;
        for (const detune of [-7, 7]) this.t(e.lead, t, { type: 'sawtooth', freq: f, detune, vib, dur: d + 0.06, gain: 0.115 * g, attack: 0.012, hold: d * 0.65, filter: { type: 'lowpass', freq: 900, to: 3400, time: 0.06, q: 1 } });
        this.t(e.lead, t, { type: 'square', freq: f, dur: d + 0.04, gain: 0.05 * g, hold: d * 0.6, filter: { type: 'lowpass', freq: 3000 } }); break;
      }
      case 'second': this.t(e.lead, t, { type: 'sawtooth', freq: f, detune: -4, dur: d + 0.05, gain: 0.1 * g, attack: 0.02, hold: d * 0.6, filter: { type: 'lowpass', freq: 700, to: 2000, time: 0.08 } }); break;
      case 'spark': this.t(e.keys, t, { type: 'triangle', freq: f, dur: Math.min(d, 0.3) + 0.08, gain: 0.11 * g, attack: 0.003 }); this.t(e.keys, t, { freq: f * 2, dur: 0.09, gain: 0.03 * g }); break;
      case 'riff': for (const [type, k, l] of RIFFS) this.t(low, t, { type, freq: f * k, dur: d + 0.03, gain: l * g, attack: 0.008, hold: d * 0.5, filter: { type: 'lowpass', freq: 420, to: 1900, time: 0.06, q: 1.6 } }); break;
      case 'soft': this.t(e.lead, t, { type: 'triangle', freq: f, dur: d + 0.15, gain: 0.24 * g, attack: 0.02, hold: d * 0.4 }); break;
    }
  }
}
const TIMBRE: Record<AttackId, [OscillatorType[], number[]]> = {
  stab: [['triangle', 'sawtooth'], [1, 1.005]], sweep: [['sine'], [1]], wave: [['sawtooth', 'sine'], [1, 2]], roll: [['sawtooth', 'triangle'], [1, 2.01]],
  bolt: [['square', 'sawtooth'], [1, 1.01]], charge: [['sawtooth', 'sawtooth'], [1, 2.02]], claw: [['triangle'], [1]],
};
const OPEN = 7500, NONE: readonly Hazard[] = [], KINDS = ['ring', 'barrel', 'bolt'] as const;
const RIFFS = [['sawtooth', 1, 0.2], ['square', 0.5, 0.12], ['sawtooth', 1.005, 0.14]] as const;
