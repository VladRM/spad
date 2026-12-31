/**
 * Sound of the fight with the Sun Dragon (docs/SOLAR.md), all of it synthesised: no files, no voices (he growls, breathes, beats his wings).
 * Built like the sound of level 4 (src/act/view/audio.ts): a score on a beat grid that climbs with the fight, one-shot effects, and "held" voices that the view
 * drives picture by picture. The warning of an attack is a held voice whose pitch follows the time that is left: it ends exactly at the touch, whatever slow motion and hit-stop do.
 * Told apart with closed eyes, from the first instant to the last:
 *   stab = a claw scrapes upwards, metal on stone · sweep = a coil creaks, then it whirls round your head · wave = he rears up, a growl out of the floor ·
 *   bolt = an ember staircase, then three spits, each higher · charge = wing beats, then a cry that falls down on you · claw = a short snarl ·
 *   breath = air drawn in, a silence, a crack, a roaring jet · scythe = a pilot flame hisses on one side, then the jet travels · rain = high whistles that fall, explosions.
 */
import { comboMidi, degree, hz, SCALES } from '../../joc/view/audio.ts';
import { clamp, Synth, type Desk, type Epoch, type Held, type Noise, type Out, type Shape, type Tone } from '../../comun/audio/synth.ts';
import { wrap } from '../../comun/util.ts';
import { DIRECTOR } from '../sim/tuning.ts';
import type { AttackId, Hazard, Side, SolarEvent, SolarView } from '../types.ts';

export type { Shape } from '../../comun/audio/synth.ts';

// ───────────────────────── the song, pure: section, bar and sixteenth -> notes
/** Faster and higher with every phase. */
export const BPM = [136, 140, 144] as const;
const LIFT = [0, 2, 3], keyOf = (phase: number, storm: boolean) => LIFT[phase] + (storm ? 2 : 0);

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
type Bar = ReadonlyMap<number, { m: number; len: number }>;
/** "D4.3 F#4.2 -.4": note.length in sixteenths, '-' is a rest. */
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
/** `riff`: what the low brass plays over it. */
interface Chord { root: number; notes: readonly number[]; riff: Bar }
const chord = (root: number, notes: readonly number[], riff: string): Chord => ({ root, notes, riff: bar(riff) });
const Dm = chord(38, [57, 62, 65], 'D3.3 D3.3 F3.2 G3.3 F3.3 C3.2'), Dm2 = chord(38, [57, 62, 65], 'D3.3 D3.3 F3.2 A3.3 G3.3 F3.2');
const Bb = chord(34, [58, 62, 65], 'A#2.3 A#2.3 D3.2 F3.3 D3.3 A#2.2'), C = chord(36, [55, 60, 64], 'C3.3 C3.3 E3.2 G3.4 A3.4'), Gm = chord(43, [55, 58, 62], 'G2.3 G2.3 A#2.2 D3.3 A#2.3 G2.2');
const A = chord(33, [57, 61, 64], 'A2.3 A2.3 C#3.2 E3.4 G3.4'), F = chord(41, [57, 60, 65], 'F3.3 F3.3 A3.2 C4.3 A3.3 F3.2');
const D = chord(38, [57, 62, 66], 'D3.3 D3.3 F#3.2 A3.4 F#3.4'), G = chord(43, [55, 59, 62], 'G2.3 G2.3 B2.2 D3.4 B2.4'), Bm = chord(35, [54, 59, 62], 'B2.3 B2.3 D3.2 F#3.4 D3.4');

/** The theme of the dragon, as in the duel: a fifth up and a slow walk down; here it runs, 3+5 and four steps. */
const HOOK = ['D4.3 A4.5 G4.2 F4.2 G4.2 A4.2', 'E4.3 C4.3 E4.2 G4.8', 'D4.3 A#4.5 A4.2 G4.2 A4.2 A#4.2', 'A4.3 G4.3 E4.2 C#4.6 -.2',
  'D4.3 A4.5 G4.2 F4.2 G4.2 A4.2', 'D5.3 A#4.3 A4.2 G4.4 A#4.4', 'A#4.2 C5.2 D5.4 F5.4 D5.4', 'C#5.6 A4.2 E5.4 -.4'].map(bar);
/** While the epic blow is ready the sun is on our side: the same theme in major. */
const HERO = ['D4.3 A4.5 G4.2 F#4.2 G4.2 A4.2', 'B4.3 D5.5 C#5.2 B4.2 A4.2 B4.2', 'A4.3 E5.5 D5.2 C#5.2 D5.2 E5.2', 'F#5.6 E5.2 D5.4 A4.4'].map(bar);
/** The great fire: the leap again and again, higher each time. */
const STORM = ['D5.3 A4.3 D5.2 F5.3 E5.3 D5.2', 'D5.3 A#4.3 D5.2 F5.3 G5.3 F5.2', 'E5.3 C5.3 E5.2 G5.3 F5.3 E5.2', 'A4.2 C#5.2 E5.2 G5.2 A5.8'].map(bar);
const FANFARE = ['D4.2 D4.1 D4.1 G4.4 B4.4 G4.4', 'E4.2 E4.1 E4.1 A4.4 C#5.4 A4.4', 'D5.6 A4.2 D5.8', '-.8 F#4.2 A4.2 D5.4'].map(bar);
const HOME = ['D4.3 A4.5 G4.2 F#4.6', 'G4.3 B4.5 A4.2 G4.6', 'F#4.3 D5.5 C#5.2 B4.6', 'A4.3 E4.5 G4.2 C#5.6'].map(bar);

export type Section = 'intro' | 'fight' | 'hero' | 'storm' | 'break' | 'final' | 'win' | 'lost';
const CHORDS: Record<Section, readonly Chord[]> = {
  intro: [Dm, Dm2, Bb, A], fight: [Dm, C, Bb, A, Dm, Gm, Bb, A, Dm, Dm2, Bb, C, Dm, Dm2, Gm, A], hero: [D, G, A, D], storm: [Dm, Bb, C, A], break: [Dm, Bb, Gm, A],
  final: [Dm, Bb, C, A], win: [D, G, Bm, A], lost: [Bb, F, Gm, F],
};
const CHEER = [G, A, D, D];
export interface Step {
  section: Section; /** bars since it began */ bar: number; /** sixteenth 0..15 */ s: number;
  /** 1..4: how many layers play. */
  level: number; phase: number;
  /** Slow motion: drums at half speed. */
  half: boolean;
  /** 0, or how far the run-up to the next section is, 0..1. */
  fill: number;
  /** The dragon is helpless: clap along. */
  open: boolean;
}
type Lane = 'kick' | 'snare' | 'clap' | 'hat' | 'ring' | 'taiko' | 'crash' | 'riser' | 'bass' | 'pad' | 'choir' | 'string' | 'stab' | 'lead' | 'second' | 'bell' | 'riff' | 'soft';
export interface Note { v: Lane; m: number; /** sixteenths */ len: number; g: number }
/** The chord note at least a third under `m`: a second voice that is never wrong. */
function under(m: number, c: Chord) { for (let n = m - 3; ; n--) if (c.notes.some((x) => (x - n) % 12 === 0)) return n; }

export function score(st: Step): Note[] {
  const { section: sec, s, level, half } = st, cheer = sec === 'win' && st.bar < 4, chords = cheer ? CHEER : CHORDS[sec], ch = chords[st.bar % chords.length];
  const out: Note[] = [], add = (v: Lane, m: number, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const storm = sec === 'storm', drive = sec === 'fight' || sec === 'hero' || storm, beat = s % 4 === 0, eighth = s % 2 === 0, tune = sec === 'fight' && st.bar % 16 < 8, last = st.bar % (storm ? 4 : 8) === (storm ? 3 : 7);
  // ── drums: a kit, and big skins that answer it 3+3+2
  if (drive && half) { if (s === 0) { add('kick', 0); add('taiko', 38); } if (s === 8) add('snare', 0); if (beat) add('hat', 0, 1, 0.6); }
  else if (drive) {
    const roll = last && s >= 12;
    if (beat || (level > 1 && s === 14) || (level > 2 && s === 7) || (level > 3 && (s === 3 || s === 11))) add('kick', 0, 1, beat ? 1 : 0.7);
    if (s === 4 || s === 12) { add('snare', 0); if (level > 2) add('clap', 0, 1, 0.8); } else if (roll) add('snare', 0, 1, 0.4 + (s - 12) * 0.18);
    else if (level > 3 && (s === 9 || s === 15)) add('snare', 0, 1, 0.22);
    if (level > 2 && s % 4 === 2) add('ring', 0, 1, 0.8); else if (eighth || level > 1) add('hat', 0, 1, s % 4 === 2 ? 1 : eighth ? 0.6 : 0.35);
    if (s === 0 || s === 3 || s === 6 || (!tune && s === 11)) add('taiko', [43, 0, 0, 38, 0, 0, 45, 0, 0, 0, 0, 43][s] - (storm ? 5 : 0), 1, (tune ? 0.65 : 0.95) * (storm ? 1.15 : 1));
    if (st.open && beat) add('clap', 0);
    if (s === 0 && st.bar % (storm ? 2 : 8) === 0) add('crash', 0, 1, st.bar ? 0.7 : 1);
    if (last && s === 0) add('riser', 0, 16, 0.8);
  } else if (sec === 'intro') {
    if (s === 0 || s === 6 || s === 8) add('taiko', s === 6 ? 43 : 38, 1, 1);
    if (st.bar > 0 && eighth) add('hat', 0, 1, 0.5);
    if (st.bar > 1 && beat) add('kick', 0, 1, 0.8);
  } else if (sec === 'break' || sec === 'final') {
    // a big heart beating
    if (s === 0 || s === 3) add('kick', 0, 1, s ? 0.5 : 0.8);
    if (sec === 'final' && s === 8) add('taiko', 38, 1, 0.9);
  } else if (cheer) {
    if (st.bar < 2 ? beat : s === 0) add('kick', 0);
    if (st.bar < 2 && (s === 4 || s === 12 || (st.bar === 1 && s > 12))) add('snare', 0, 1, 0.8);
    if (s === 0 && (st.bar === 0 || st.bar === 2)) { add('crash', 0); add('taiko', 38); }
  } else if (sec === 'win') { if (s === 0 || s === 8) add('kick', 0, 1, 0.6); if (s === 4 || s === 12) add('clap', 0, 1, 0.5); if (s % 4 === 2) add('hat', 0, 1, 0.6); }
  if (st.fill) { add('snare', 0, 1, 0.2 + st.fill * 0.75); if (beat) add('taiko', 38 + Math.round(st.fill * 12), 1, 0.7 + st.fill * 0.3); }
  // ── bass
  if (drive && !half) {
    if (s % 4 !== 1) add('bass', ch.root + (s === 14 ? 7 : s % 4 === 3 ? 12 : 0), s % 4 === 0 ? 1.7 : 0.95, s % 4 === 0 ? 1 : 0.75);
  } else if (sec === 'intro' || (cheer && st.bar < 2)) { if (eighth) add('bass', ch.root, 1.6, 0.8); }
  else if (sec === 'win' ? s === 0 || s === 10 : sec !== 'lost' && (s === 0 || (half && s === 8))) add('bass', ch.root, sec === 'win' ? 6 : 8, 0.8);
  // ── harmony
  if (s === 0) {
    for (const n of ch.notes) add('pad', n, 16, drive ? 0.8 : 1.15);
    if (sec === 'final' || sec === 'hero' || storm || (drive && st.phase > 1)) for (const n of ch.notes) add('choir', n, 16, sec === 'final' || storm ? 1.2 : 0.8);
  }
  if ((drive && level > 1 && (level > 2 || eighth)) || (sec === 'final' && eighth) || (sec === 'win' && !cheer && eighth)) {
    const [a, b, c] = ch.notes, i = level > 2 && drive ? s : s >> 1;
    add('string', [a, a, c, a, b, a, c, b][i % 8] + 12, 1, (drive ? 0.8 : 0.9) * (beat ? 1.15 : eighth ? 0.9 : 0.6));
  }
  if (drive && !half && level > 2 && (s === 0 || s === 3 || s === 6) && st.bar % 2 === 1) for (const n of ch.notes) add('stab', n, 1.4);
  // ── tunes
  const sing = (b: Bar, v: Lane, g = 1) => { const n = b.get(s); if (n) add(v, n.m, n.len, g); return n; };
  if (storm) {
    const n = sing(STORM[st.bar % 4], 'lead'); if (n) { add('second', under(n.m, ch), n.len, 0.9); add('bell', n.m, n.len, 0.7); }
    if (!half && [0, 3, 6, 8, 11, 14].includes(s)) add('riff', ch.root + 12, s === 6 || s === 14 ? 2 : 3, 0.9);
  } else if (tune || sec === 'hero' || cheer) {
    const n = sing(tune ? HOOK[st.bar % 8] : cheer ? FANFARE[st.bar] : HERO[st.bar % 4], 'lead');
    if (n && (sec !== 'fight' || st.phase > 0 || level > 2)) add('second', under(n.m, ch), n.len, 0.8);
    if (n && (level > 3 || sec === 'hero')) add('bell', n.m + 12, n.len, 0.6);
  } else if (sec === 'fight') {
    sing(ch.riff, 'riff');
    if (level > 1 && st.bar % 2 && s >= 8 && eighth) add('bell', [ch.notes[1], ch.notes[2], ch.notes[0] + 12, ch.notes[2]][(s - 8) >> 1] + 12, 2, 0.9); // a glint of sun answers
  } else if (sec === 'intro' && st.bar > 1) sing(ch.riff, 'riff', 0.8);
  else if (sec === 'win') sing(HOME[st.bar % 4], 'soft');
  else if (sec === 'lost' && beat) add('soft', ch.notes[[0, 1, 2, 1][s >> 2]], 4, 0.8);
  return out;
}
/** Which part of the song belongs to this moment; the last stand is not known here (see Stand). */
export function sectionOf(v: SolarView | null): Section {
  if (!v || v.state === 'intro') return 'intro';
  if (v.state === 'won') return 'win';
  if (v.state === 'lost') return 'lost';
  return v.boss.act === 'break' || v.boss.act === 'defeated' ? 'break' : v.boss.act === 'final' ? 'final' : v.hero.epic.ready ? 'hero' : 'fight';
}
/** Layers 1..4 out of heat and phase; `was` keeps it from flickering between two of them. */
export function levelOf(heat: number, phase: number, was: number) {
  const want = Math.min(4, Math.max(1, 0.9 + heat * 2.8 + phase * 0.4));
  return Math.abs(want - was) < 0.65 ? was : Math.round(want);
}
/** "The great fire", his last stand, has no event; the view tells it: the sun in his chest stays at exactly that much until it is over (as src/act/ui/stand.ts). */
class Stand {
  /** He throws everything he has. */
  on = false;
  /** Over, or going on: the fight will not calm down any more. */
  begun = false;
  private spent = false;
  /** Once per picture. True at the moment it begins. */
  update(v: SolarView): boolean {
    const was = this.on, core = v.boss.parts.core, { from } = DIRECTOR.stand, { act } = v.boss;
    this.begun = v.phase === 2 && core <= from;
    if (!this.begun || v.state === 'lost') this.on = this.spent = false;
    else if (core < from || act === 'stunned' || act === 'final' || act === 'defeated') { this.on = false; this.spent = true; }
    else if (!this.spent) this.on = true;
    return this.on && !was;
  }
}
/** How much a blow at something soft weighs, 0..1, out of its power (Boss.struck adds 0.2 for each blow of the chain): under a half = the scales of an awake dragon, 1 = an opening. */
export const weightOf = (power: number, n: number) => clamp((power - 0.2 * n - 0.15) / 0.3);
/** Seconds left of an act that has a length, from its age and share; Infinity when it has none. */
const actLeft = (since: number, k: number) => (k > 0.02 && k < 1 ? since * (1 - k) / k : Infinity);

// ───────────────────────── warnings, pure
/** The intake of the breath stops so long before the touch: the silence before the crack. */
export const HUSH = 0.2;
const shape = (): Shape => ({ m: 60, tone: 0, cut: 1000, air: 1000, wind: 0, pan: 0 });
/** Every attack by ear, k = 0..1 of the warning. They all grow until the touch, except the breath, which holds its silence (`left` seconds). `pan` comes on top of the place of the attack. */
export function warnShape(id: AttackId, k: number, nth: number, locked: boolean, left: number, out: Shape): Shape {
  const grow = 0.35 + 0.65 * k * k; out.pan = 0;
  const set = (m: number, tone: number, cut: number, air: number, wind: number) => { out.m = m; out.tone = tone; out.cut = cut; out.air = air; out.wind = wind; };
  switch (id) {
    case 'stab': set(57 + 20 * k ** 1.6 + (locked ? 0.4 * Math.sin(k * 90) : 0), 0.1 * grow, 900 + 2300 * k, 1500 + 1900 * k, 0.75 * grow * (0.6 + 0.4 * Math.abs(Math.sin(60 * k * k + 24 * k)))); break;
    case 'sweep': {
      // goes round your head, faster and faster, loudest in front
      const a = 2 * Math.PI * (k + 1.7 * k * k), near = Math.cos(a);
      set(64 + 12 * k, 0.05 * grow, 1500, 420 * 6 ** k * (1 + 0.2 * near), grow * (0.42 + 0.26 * near)); out.pan = 0.85 * Math.sin(a); break;
    }
    case 'wave': set(27 + 23 * k * k, 0.42 * grow * (0.65 + 0.35 * Math.sin(70 * k + 30 * k * k)), 260 + 750 * k, 130 * 4 ** k, 0.5 * grow); break;
    case 'bolt': set([50, 53, 57, 62, 65, 69][Math.min(5, Math.floor(k * 6))] + 2 * (nth - 1), 0.17 * grow, 900 + 1900 * k, 700 + 1500 * k, 0.3 * grow); break;
    // the only one that falls together with the rain; this one roars, that one whistles
    case 'charge': set(86 - 36 * k ** 1.3, 0.13 * grow, 1500 + 1200 * k, 260 + 900 * k, 0.75 * grow * (k < 0.4 ? 0.5 + 0.5 * Math.sin(k * 60) : 1)); break;
    case 'claw': set(47 + 14 * k, 0.24 * grow * (0.6 + 0.4 * Math.sin(k * 100)), 700 + 900 * k, 1300 + 900 * k, 0.3 * grow); break;
    case 'breath': { const on = left > HUSH ? 1 : 0; set(50 + 19 * k, 0.09 * grow * on, 900 + 2300 * k, 420 + 2300 * k * k, on * (0.25 + 1.1 * k * k)); break; }
    case 'scythe': set(31 + 9 * k, 0.24 * grow, 300 + 500 * k, 2600 + 1300 * k, 0.45 * grow * (0.8 + 0.2 * Math.sin(k * 150))); break;
    case 'rain': set(101 - 25 * k ** 1.2, 0.13 * grow, 4200, 3600 - 1900 * k, 0.12 * grow); break;
  }
  return out;
}
/** Knocks inside a warning, as seconds before the touch, first ones first. The last three are always an even "ta, ta, ta" and then the touch; only the breath keeps quiet. */
export function knocks(id: AttackId, seconds: number): { before: number; pip: number }[] {
  if (id === 'breath') return [];
  const gap = Math.min(0.28, seconds / 4), out = [3, 2, 1].map((n) => ({ before: n * gap, pip: 4 - n }));
  // wings that beat quicker and quicker, a pilot flame that ticks
  const own = id === 'charge' ? 4 : id === 'scythe' ? 6 : 0, room = seconds - 3.5 * gap;
  for (let i = 0; i < own; i++) { const b = seconds - room * Math.sqrt((i + 0.5) / own); if (b > 3.2 * gap) out.push({ before: b, pip: 0 }); }
  return out.sort((a, b) => b.before - a.before);
}
/** Left-right place on the screen (-0.8..0.8) of a point of the arena; the camera looks from behind the hero at the dragon. */
export function screenPan(v: SolarView, x: number, z: number) {
  const h = v.hero, p = ((x - h.x) * Math.cos(h.theta) - (z - h.z) * Math.sin(h.theta)) / 5;
  return clamp(p, -0.8, 0.8);
}

// ───────────────────────── the noises and the band
interface Warning { id: AttackId; nth: number; seconds: number; left: number; lost: number; pan: number; voice: Held; knocks: { before: number; pip: number }[]; next: number }

const AHEAD = 0.2;
const DESK: Desk = {
  limiter: { threshold: -10, ratio: 14, attack: 0.002, release: 0.14 }, spare: 0, hall: { seconds: 1.4, bright: 0.4, decay: 3.2, level: 0.5 },
  music: 0.24, drums: 0.75, open: 7500, crowd: { music: 88, all: 150 }, duck: { down: 0.012, up: 0.16, bed: 0.08 }, held: { verb: 0.15, follow: 0.018 }, wet: { keys: 0.3, lead: 0.28 }, leave: 0.5, doors: 'none', bends: false,
};

type Fx = AttackId | `tell-${AttackId}` | 'spit' | 'lock' | 'stuck' | 'jump' | 'land' | 'dash' | 'duck' | 'step' | 'shieldOn' | 'shieldOff' | 'absorb' | 'reflect' | 'shieldBreak'
  | 'slash1' | 'slash2' | 'slash3' | 'miss' | 'armour' | 'collector' | 'core' | 'tail' | 'scratch' | 'deep' | 'burn' | 'blast' | 'growl' | 'parry' | 'ignite' | 'fireOut' | 'takeoff' | 'touchdown' | 'flap' | 'pant'
  | 'evade' | 'perfect' | 'epicReady' | 'raise' | 'epic' | 'stun' | 'break' | 'hurt' | 'heal' | 'phase' | 'storm' | 'final' | 'defeated' | 'won' | 'lost' | 'retry' | 'pause' | 'resume';
/** [level trim from the measurements, how far the music dips (1 = not), seconds of the dip, reverb] */
const FX: Record<Fx, readonly [number, number, number, number]> = {
  stab: [1.81, 0.55, 0.15, 0.15], sweep: [1.64, 0.75, 0.15, 0.15], wave: [1.62, 0.5, 0.3, 0.2], bolt: [2.4, 0.75, 0.1, 0.15], charge: [1.7, 0.4, 0.45, 0.25], claw: [5.46, 0.75, 0.1, 0.1], breath: [1.82, 0.35, 0.4, 0.25], scythe: [1.88, 0.5, 0.25, 0.2], rain: [1.65, 0.5, 0.25, 0.25],
  'tell-stab': [4.4, 0.8, 0.1, 0.2], 'tell-sweep': [1.98, 0.8, 0.1, 0.12], 'tell-wave': [0.82, 0.7, 0.15, 0.25], 'tell-bolt': [1.72, 0.85, 0.1, 0.2], 'tell-charge': [1.03, 0.7, 0.2, 0.35], 'tell-claw': [1.14, 0.8, 0.1, 0.1], 'tell-breath': [1.4, 0.8, 0.1, 0.15], 'tell-scythe': [0.89, 0.8, 0.1, 0.15], 'tell-rain': [1.16, 0.85, 0.1, 0.35],
  spit: [2.52, 0.75, 0.1, 0.2], lock: [3.12, 0.9, 0.05, 0.2], stuck: [0.95, 0.75, 0.4, 0.2], jump: [2.65, 1, 0, 0.1], land: [2.48, 1, 0, 0.1], dash: [2.49, 1, 0, 0.1], duck: [2.9, 1, 0, 0.1], step: [1.01, 1, 0, 0.05],
  shieldOn: [1.31, 0.85, 0.1, 0.25], shieldOff: [2.08, 1, 0, 0.2], absorb: [1.56, 0.65, 0.15, 0.2], reflect: [1.48, 0.5, 0.3, 0.35], shieldBreak: [1.39, 0.55, 0.3, 0.25],
  slash1: [2.28, 1, 0, 0.12], slash2: [1.75, 1, 0, 0.12], slash3: [1.19, 0.85, 0.1, 0.15], miss: [3.02, 1, 0, 0.1], armour: [3.64, 0.75, 0.08, 0.12], collector: [1.58, 0.65, 0.12, 0.25], core: [1.54, 0.6, 0.15, 0.3], tail: [2.55, 0.7, 0.1, 0.2],
  scratch: [2.23, 0.85, 0.06, 0.12], deep: [1.75, 0.5, 0.16, 0.25], burn: [0.9, 0.55, 0.2, 0.25], blast: [1.41, 0.35, 0.5, 0.25], growl: [1.16, 0.8, 0.15, 0.25],
  parry: [2.29, 0.3, 0.4, 0.35], ignite: [1.58, 0.45, 0.45, 0.3], fireOut: [0.84, 1, 0, 0.2], takeoff: [0.84, 0.7, 0.3, 0.2], touchdown: [1.04, 0.6, 0.2, 0.2], flap: [0.46, 1, 0, 0.2], pant: [1, 1, 0, 0.15],
  evade: [1.75, 1, 0, 0.15], perfect: [1.03, 0.45, 0.35, 0.35], epicReady: [1.18, 0.6, 0.6, 0.35], raise: [1.49, 0.8, 0.2, 0.3], epic: [0.94, 0.2, 1.1, 0.3], stun: [0.95, 0.7, 0.4, 0.25], break: [1.26, 0.3, 1, 0.3],
  hurt: [1.93, 0.5, 0.3, 0.15], heal: [0.89, 0.7, 0.4, 0.35], phase: [0.97, 0.6, 0.7, 0.35], storm: [1.17, 0.3, 0.9, 0.35], final: [1.01, 0.4, 0.8, 0.4], defeated: [0.96, 0.3, 1.2, 0.4], won: [1.03, 0.6, 0.6, 0.4], lost: [0.88, 0.4, 1.2, 0.4],
  retry: [0.98, 0.8, 0.2, 0.2], pause: [0.82, 1, 0, 0.2], resume: [0.95, 1, 0, 0.2],
};
/** Level of the held part of a warning. */
const WARN: Record<AttackId, number> = { stab: 1.45, sweep: 1.7, wave: 0.9, bolt: 1.5, charge: 1, claw: 1.05, breath: 1, scythe: 0.85, rain: 1.35 };
/** Level of a knock. */
const KNOCK = 1;
const ONCE = 0.045; // the same effect twice within this time is one effect
type Hum = 'ring' | 'bolt' | 'meteor' | 'dive' | 'jet' | 'splitL' | 'splitR' | 'fire' | 'shield' | 'raise';

export class SolarAudio extends Synth<SolarView, 'fight', Hum> {
  private clock = 0;
  // music
  private readonly stand = new Stand();
  private next = 0; private step = 0; private origin = 0; private len = 15 / BPM[0]; // s per sixteenth
  private section: Section = 'intro'; private level = 1; private phase = 0; private song = 0;
  private slow = false;
  // held voices
  private warning: Warning | null = null;
  private shape = shape(); private near = { ring: shape(), bolt: shape(), meteor: shape() }; private best = { ring: 0, bolt: 0, meteor: 0 };
  /** The newest little sun that has been heard leaving his mouth. */
  private spat = 0; private walked = 0; private foot = 1; private beats = 0; private pants = 0; private groaned = -9; private pop = 0; private popFor = 0;
  private last: Partial<Record<Fx, number>> = {};

  /** Pass a context only to render offline (tests); the game calls unlock() from a click. */
  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }

  // ── one-shot effects
  /** `x`: which one of a family (blow of the combo, nth, size), `at` seconds from now. */
  private fx(name: Fx, pan = 0, x = 0, gain = 1, at = 0) {
    const t = this.ctx!.currentTime + at, was = this.last[name];
    if (was !== undefined && Math.abs(t - was) < ONCE || this.live >= DESK.crowd.all) return;
    this.last[name] = t;
    const [trim, depth, seconds, verb] = FX[name], out = this.channel(trim * gain, pan, verb);
    this.dipTo(depth, seconds + at);
    this.sound(name, out, t, x);
    if (!out.live.size) out.onEmpty!();
  }
  private sound(name: Fx, out: Out, t: number, x: number) {
    /** What is written in E, as in level 4, sounds in the key of this song: D and up. */
    const v = 0.97 + Math.random() * 0.06, key = this.song - 2;
    const T = (o: Tone, at = 0) => this.t(out, t + at, o), N = (o: Noise, at = 0) => this.n(out, t + at, o);
    const bell = (m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m), dur, gain, attack: 0.003 }, at); T({ freq: hz(m) * 2.76, dur: dur * 0.45, gain: gain * 0.22 }, at); };
    const sweep = (from: number, to: number, dur: number, gain: number, q = 1.5, attack = 0.01, at = 0) => N({ dur, gain, attack, filter: { type: 'bandpass', freq: from * v, to: to * v, q } }, at);
    const thump = (from: number, to: number, dur: number, gain: number, at = 0) => T({ freq: from * v, to: to * v, glide: dur * 0.6, dur, gain, attack: 0.002 }, at);
    const crunch = (freq: number, dur: number, gain: number, at = 0) => N({ dur, gain, attack: 0.001, rate: 0.5 * v, filter: { type: 'lowpass', freq: freq * v, to: freq * 0.25 } }, at);
    /** Gold and steel: partials that do not belong together. */
    const metal = (freqs: number[], dur: number, gain: number, cut = 2200, at = 0) => freqs.forEach((f, i) => T({ type: i % 2 ? 'triangle' : 'square', freq: f * v, dur: dur * (1 - i * 0.14), gain: gain * (1 - i * 0.16), attack: 0.001, filter: { type: 'lowpass', freq: cut, to: cut * 0.35 } }, at));
    const glass = (n: number, gain: number, at = 0, gap = 0.022) => { for (let i = 0; i < n; i++) T({ freq: 1500 + Math.random() * 1900, dur: 0.09 + Math.random() * 0.14, gain: gain * (1 - i / n * 0.6), attack: 0.001 }, at + i * gap + Math.random() * 0.015); };
    /** Fire that tears: noise that flutters. */
    const rip = (freq: number, to: number, dur: number, gain: number, rate = 27, q = 0.8, attack = 0.03, at = 0) => N({ dur, gain, attack, hold: dur * 0.35, trem: { rate, depth: 0.8, to: rate * 1.6 }, filter: { type: 'bandpass', freq: freq * v, to, q } }, at);
    /** Stones: `n` sharp grains over `span` seconds. */
    const rubble = (n: number, span: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) { const f = 280 + ((i * 7) % 5) * 210; N({ dur: 0.06, gain: gain * (1 - 0.5 * i / n), attack: 0.002, filter: { type: 'bandpass', freq: f, to: f * 0.6, q: 2.5 } }, at + (i + Math.random() * 0.6) * span / n); } };
    /** His throat: a saw that rattles, an octave of breath over it. */
    const growl = (from: number, to: number, dur: number, gain: number, at = 0, attack = 0.12) => {
      T({ type: 'sawtooth', freq: from * v, to: to * v, dur, gain, attack: dur * attack, hold: dur * 0.3, trem: { rate: 29, depth: 0.7 }, filter: { type: 'lowpass', freq: 1500, to: 420, q: 2 } }, at);
      T({ type: 'sawtooth', freq: from * 1.51 * v, to: to * 1.47 * v, dur: dur * 0.85, gain: gain * 0.5, attack: dur * attack, trem: { rate: 37, depth: 0.8 }, filter: { type: 'bandpass', freq: 1100, to: 520, q: 1.5 } }, at);
      N({ dur, gain: gain * 1.6, attack: dur * attack, trem: { rate: 31, depth: 0.8 }, filter: { type: 'bandpass', freq: 620, to: 300, q: 1.2 } }, at);
    };
    const wing = (gain: number, at = 0, gap = 0.3) => { N({ dur: gap * 0.9, gain, attack: gap * 0.4, filter: { type: 'bandpass', freq: 220, to: 850, q: 1.2 } }, at); N({ dur: gap * 0.6, gain: gain * 1.1, attack: 0.012, filter: { type: 'lowpass', freq: 800, to: 160 } }, at + gap * 0.4); thump(105, 48, gap * 0.6, gain * 0.55, at + gap * 0.4); };
    const horns = (ms: number[], dur: number, gain: number, at = 0, cut = 2200) => ms.forEach((m, i) => T({ type: 'sawtooth', freq: hz(m + key), detune: i * 5 - 6, dur, gain, attack: 0.03, hold: dur * 0.35, filter: { type: 'lowpass', freq: 600, to: cut, time: 0.12 } }, at));
    const ping = (m: number, dur: number, gain: number, at = 0) => bell(m + key, dur, gain, at);
    switch (name) {
      // ── the first instant of a warning: which one it is
      case 'tell-stab': N({ dur: 0.3, gain: 0.8, attack: 0.004, trem: { rate: 55, depth: 0.8 }, filter: { type: 'bandpass', freq: 2300, to: 3200, q: 4 } }); metal([620, 919], 0.28, 0.08, 3200); break;
      case 'tell-sweep': N({ dur: 0.5, gain: 1.4, attack: 0.004, hold: 0.3, trem: { rate: 13, depth: 1, to: 36 }, filter: { type: 'bandpass', freq: 520, to: 1100, q: 8 } }); T({ type: 'sawtooth', freq: 150, to: 330, dur: 0.5, gain: 0.25, attack: 0.004, hold: 0.25, trem: { rate: 13, depth: 1, to: 36 }, filter: { type: 'bandpass', freq: 750, to: 1300, q: 3 } }); break;
      case 'tell-wave': thump(120, 50, 0.3, 0.6); growl(62, 98, 0.6, 0.4, 0, 0.25); rubble(4, 0.3, 0.6, 0.05); break;
      case 'tell-bolt': [62, 69, 74].forEach((m, i) => ping(m, 0.22, 0.2, i * 0.05)); sweep(600, 1900, 0.3, 0.4, 2, 0.12); break;
      case 'tell-charge': growl(300, 190, 0.45, 0.32, 0, 0.1); T({ type: 'sawtooth', freq: hz(88 + key), to: hz(83 + key), dur: 0.4, gain: 0.1, attack: 0.03, hold: 0.15, vib: { rate: 11, depth: 60 }, filter: { type: 'lowpass', freq: 3000 } }); break;
      case 'tell-claw': growl(190, 260, 0.28, 0.5, 0, 0.06); N({ dur: 0.07, gain: 0.6, attack: 0.001, filter: { type: 'bandpass', freq: 2500, q: 3 } }); break;
      case 'tell-breath': sweep(300, 900, 0.45, 0.9, 2, 0.08); T({ freq: 170, to: 330, dur: 0.4, gain: 0.2, attack: 0.08 }); break;
      case 'tell-scythe': for (const i of [0, 1, 2]) N({ dur: 0.03, gain: 0.8, attack: 0.001, filter: { type: 'bandpass', freq: 3200, q: 2 } }, i * 0.07); rip(500, 2600, 0.35, 0.8, 24, 1, 0.02, 0.21); thump(110, 55, 0.2, 0.4, 0.21); break;
      case 'tell-rain': [0, 1, 2].forEach((i) => T({ freq: hz(83 + 4 * i + key), to: hz(95 + 4 * i + key), dur: 0.26, gain: 0.16, attack: 0.02 }, i * 0.08)); sweep(700, 3800, 0.4, 0.35, 2, 0.15); break;
      // ── attacks that land
      case 'stab': thump(220, 38, 0.36, 0.95); crunch(2600, 0.24, 0.8); metal([311, 461, 784], 0.24, 0.11); rubble(6, 0.28, 0.7, 0.04); break;
      case 'sweep': sweep(2400, 240, 0.36, 1.1, 1.1, 0.03); sweep(700, 160, 0.3, 0.7, 1, 0.03, 0.03); thump(120, 55, 0.22, 0.45, 0.02); break;
      case 'wave': thump(150, 32, 0.6, 0.8); crunch(2200, 0.45, 1); rubble(8, 0.4, 0.7, 0.04); rip(450, 1500, 0.8, 0.9, 21, 0.8, 0.06, 0.06); growl(130, 74, 0.5, 0.22); break;
      case 'spit': // out of his mouth, each one higher than the one before
        thump(170 + 30 * x, 70, 0.14, 0.6); N({ dur: 0.05, gain: 0.9, attack: 0.001, filter: { type: 'bandpass', freq: 900 + 250 * x, q: 1.2 } }); rip(600 + 220 * x, 2200 + 300 * x, 0.3, 0.7, 30, 1, 0.01); T({ type: 'triangle', freq: hz([57, 62, 65, 69][Math.min(3, x)] + this.song), to: hz([64, 69, 72, 76][Math.min(3, x)] + this.song), dur: 0.24, gain: 0.32, attack: 0.006 }); break;
      case 'bolt': thump(210, 70, 0.16, 0.55); crunch(3400, 0.1, 0.6); rip(1700, 500, 0.24, 0.5, 34, 0.9, 0.004); break;
      case 'charge': // the bumpers of the crown, his whole weight, stones
        thump(170, 32, 0.65, 0.95); crunch(2600, 0.5, 1); metal([110, 163, 294, 436], 0.8, 0.16, 1800); rubble(10, 0.7, 0.8, 0.08); rip(900, 250, 0.7, 0.7, 23, 0.7, 0.01); break;
      case 'claw': sweep(2900, 700, 0.14, 1, 1.8, 0.012); metal([523, 775], 0.1, 0.1, 3000); thump(190, 90, 0.1, 0.5); break;
      case 'breath': // it catches: a dry crack, pressure, a roar
        N({ dur: 0.07, gain: 1.3, attack: 0.001, filter: { type: 'highpass', freq: 1800, to: 900 } }); thump(210, 40, 0.45, 0.9); rip(600, 1300, 0.45, 1, 37, 0.8, 0.01); growl(150, 98, 0.6, 0.3); break;
      case 'scythe': N({ dur: 0.05, gain: 0.9, attack: 0.001, filter: { type: 'bandpass', freq: 2400, q: 1 } }); thump(150, 48, 0.35, 0.7); rip(350, 1700, 0.5, 1, 26, 0.9, 0.05); break;
      case 'rain': thump(190, 34, 0.5, 0.95); crunch(3200, 0.4, 0.9); rip(1300, 300, 0.5, 0.7, 28, 0.8, 0.005); rubble(5, 0.3, 0.6, 0.08); break;
      case 'lock': ping(83, 0.22, 0.2); ping(83, 0.2, 0.14, 0.07); break;
      case 'stuck': // the claw sits in the stone, and he pulls
        for (const i of [0, 1, 2]) { N({ dur: 0.14, gain: 0.8, attack: 0.02, trem: { rate: 34, depth: 0.9 }, filter: { type: 'bandpass', freq: 620 + 130 * i, to: 900 + 130 * i, q: 5 } }, i * 0.19); thump(130, 80, 0.1, 0.35, i * 0.19 + 0.1); } growl(175, 235, 0.55, 0.3, 0.05); break;
      // ── he moves
      case 'takeoff': wing(1, 0, 0.32); wing(0.8, 0.34, 0.28); rubble(4, 0.25, 0.5, 0.12); break;
      case 'flap': wing(1, 0, 0.34); break;
      case 'touchdown': thump(140, 34, 0.45, 0.95); crunch(1500, 0.25, 0.8); rubble(6, 0.3, 0.7, 0.04); wing(0.35, 0.02, 0.26); break;
      case 'pant': N({ dur: 0.3, gain: 0.7, attack: 0.12, filter: { type: 'bandpass', freq: x ? 520 : 760, to: x ? 380 : 980, q: 1.6 } }); if (x) growl(98, 82, 0.28, 0.2); break;
      case 'growl': // it hurts: short, from high down; x = how big, 0..2
        growl(250 + 40 * Math.random() - 25 * x, 150 - 24 * x, 0.24 + 0.13 * x, 0.5, 0, 0.05); break;
      // ── the hero moves
      case 'jump': T({ type: 'triangle', freq: 250 * v, to: 640 * v, dur: 0.2, gain: 0.3 }); sweep(500, 1900, 0.2, 0.4, 1.4, 0.03); break;
      case 'land': thump(230, 90, 0.12, 0.4); crunch(2600, 0.1, 0.6); break;
      case 'dash': sweep(500, 2400, 0.22, 0.7, 1.3, 0.06); thump(170, 90, 0.08, 0.3); break;
      case 'duck': T({ type: 'triangle', freq: 420 * v, to: 170 * v, dur: 0.18, gain: 0.3 }); sweep(1500, 350, 0.22, 0.45, 1.3, 0.02); break;
      case 'step': thump(150 + 25 * x, 80, 0.06, 0.4); N({ dur: 0.04, gain: 0.25, attack: 0.002, filter: { type: 'bandpass', freq: 1500 + 300 * x, q: 1.2 } }); break;
      // ── shield
      case 'shieldOn': [64, 71, 76].forEach((m, i) => T({ type: 'triangle', freq: hz(m + key - 5), to: hz(m + key), glide: 0.1, dur: 0.34, gain: 0.2, attack: 0.015 }, i * 0.025)); sweep(700, 3200, 0.25, 0.25, 2, 0.08); break;
      case 'shieldOff': T({ type: 'triangle', freq: hz(71 + key), to: hz(64 + key), dur: 0.2, gain: 0.22, attack: 0.01 }); break;
      case 'absorb': thump(200, 65, 0.25, 0.7); T({ type: 'triangle', freq: hz(52 + key), dur: 0.5, gain: 0.35, attack: 0.004 }); ping(71, 0.4, 0.22); sweep(2600, 900, 0.3, 0.5, 0.8, 0.01); break;
      case 'reflect': // caught, then sent back: down into the spring and up out of it
        thump(240, 60, 0.25, 0.7); T({ type: 'sawtooth', freq: hz(52 + key), to: hz(88 + key), dur: 0.42, gain: 0.2, attack: 0.02, filter: { type: 'lowpass', freq: 900, to: 3600 } }, 0.05); rip(600, 2800, 0.4, 0.5, 30, 1, 0.05, 0.05);
        [76, 80, 83, 88].forEach((m, i) => ping(m, 0.6, 0.22, 0.05 + i * 0.05)); break;
      case 'shieldBreak': thump(200, 45, 0.35, 0.8); crunch(3000, 0.15, 0.6); glass(12, 0.16, 0.02); T({ type: 'triangle', freq: hz(71 + key), to: hz(50 + key), dur: 0.6, gain: 0.3, vib: { rate: 9, depth: 60 } }, 0.05); break;
      // ── sword
      case 'slash1': sweep(500, 2900, 0.2, 0.8, 1.6, 0.07); T({ type: 'sawtooth', freq: 130, to: 260, dur: 0.16, gain: 0.12, attack: 0.05, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'slash2': sweep(2900, 600, 0.22, 0.8, 1.6, 0.05); T({ type: 'sawtooth', freq: 280, to: 160, dur: 0.17, gain: 0.12, attack: 0.04, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'slash3': sweep(320, 3300, 0.32, 1, 1.2, 0.14); T({ type: 'sawtooth', freq: 98, to: 330, dur: 0.3, gain: 0.2, attack: 0.13, filter: { type: 'lowpass', freq: 500, to: 2200 } }); T({ type: 'triangle', freq: hz(64 + key), to: hz(76 + key), dur: 0.3, gain: 0.14, attack: 0.12 }); break;
      case 'miss': sweep(1300, 420, 0.18, 0.4, 1.2, 0.04); break;
      // dull and dry: this is the wrong place to hit
      case 'armour': metal([196, 291, 497], 0.16, 0.16, 1000); thump(130, 70, 0.11, 0.55); N({ dur: 0.04, gain: 0.4, attack: 0.001, filter: { type: 'bandpass', freq: 900, q: 1.5 } }); break;
      // awake he holds his scales close: the blade skids off
      case 'scratch': N({ dur: 0.12, gain: 0.5, attack: 0.002, filter: { type: 'bandpass', freq: 2600 * v, to: 1500, q: 3 } }); metal([523, 831], 0.1, 0.1, 2600); ping(comboMidi(x) - 8, 0.18, 0.12); break;
      case 'collector': thump(220, 60, 0.2, 0.75); crunch(3800, 0.09, 0.5); glass(7, 0.14, 0.01); ping(comboMidi(x) - 8, 0.45, 0.32); ping(comboMidi(x + 2) - 8, 0.4, 0.2, 0.07); break;
      case 'core': thump(180, 45, 0.3, 0.9); crunch(3000, 0.12, 0.5); rip(1500, 500, 0.35, 0.5, 26, 0.9, 0.005); T({ type: 'triangle', freq: hz(52 + key), dur: 0.5, gain: 0.3 }); for (const i of [0, 2, 4]) ping(comboMidi(x + i) - 8, 0.55, 0.2, i * 0.02); break;
      case 'tail': thump(200, 70, 0.18, 0.75); N({ dur: 0.06, gain: 0.7, attack: 0.001, filter: { type: 'bandpass', freq: 1500 * v, q: 1.5 } }); rubble(3, 0.12, 0.6, 0.02); ping(comboMidi(x) - 8, 0.4, 0.3); break;
      // the blow goes in, with the weight of the whole hero behind it
      case 'deep': thump(150, 34, 0.42, 1); crunch(1500, 0.22, 0.85); T({ type: 'sawtooth', freq: hz(40 + key), dur: 0.32, gain: 0.22, attack: 0.004, filter: { type: 'lowpass', freq: 1400, to: 200 } }); break;
      case 'burn': // a blow of fire: whoosh into it, burst out of it; x = 1 for the third
        rip(500, 2600, 0.2, 0.8, 34, 0.9, 0.02); thump(240, 38, 0.4 + 0.15 * x, 0.9, 0.035); crunch(3600, 0.32 + 0.2 * x, 1, 0.035); rip(1900, 320, 0.5 + 0.2 * x, 0.9, 25, 0.7, 0.01, 0.05); for (let i = 0; i < 3 + 2 * x; i++) N({ dur: 0.02, gain: 0.7, attack: 0.001, filter: { type: 'bandpass', freq: 1800 + 1500 * Math.random(), q: 3 } }, 0.14 + i * 0.05 + 0.03 * Math.random()); break;
      case 'blast': thump(160, 34, 0.7, 0.7); thump(260, 60, 0.2, 0.5); crunch(2600, 0.6, 0.85); rip(1500, 260, 0.7, 0.8, 23, 0.7, 0.01); for (const i of [0, 2, 4, 6]) ping(degree(64, SCALES.major, i), 0.8, 0.16, 0.04 + i * 0.025); break;
      case 'parry': // claw against blade: hard, bright, and it rings
        N({ dur: 0.05, gain: 1.3, attack: 0.001, filter: { type: 'highpass', freq: 3000 } }); metal([880, 1305, 1880, 2385], 0.6, 0.13, 6000); for (const d of [0, 0.12]) T({ freq: hz(95 + key + d), dur: 0.95, gain: 0.13, attack: 0.001 }); thump(210, 50, 0.3, 0.9); sweep(1200, 4200, 0.3, 0.5, 1.6, 0.03, 0.04);
        [76, 83, 88].forEach((m, i) => ping(m, 0.5, 0.16, 0.06 + i * 0.045)); break;
      case 'ignite': // fire leaps up the blade, and the horns see it
        rip(320, 2900, 0.6, 1.1, 24, 1, 0.1); thump(130, 60, 0.3, 0.6, 0.08); T({ type: 'sawtooth', freq: hz(52 + key), to: hz(76 + key), glide: 0.35, dur: 0.6, gain: 0.18, attack: 0.08, filter: { type: 'lowpass', freq: 700, to: 3000 } }); horns([64, 68, 71], 0.7, 0.12, 0.3, 2800); [76, 80, 83].forEach((m, i) => ping(m, 0.7, 0.13, 0.3 + i * 0.04)); break;
      case 'fireOut': rip(1500, 350, 0.45, 0.6, 21, 1, 0.01); N({ dur: 0.4, gain: 0.25, attack: 0.03, filter: { type: 'highpass', freq: 3800 } }, 0.05); T({ type: 'triangle', freq: hz(64 + key), to: hz(57 + key), dur: 0.35, gain: 0.16, attack: 0.02 }); break;
      // ── advantage
      case 'evade': sweep(2200, 700, 0.24, 0.55, 2, 0.08); ping(76, 0.25, 0.14, 0.06); break;
      case 'perfect': // time stretches: everything sinks, hangs, and springs back
        T({ type: 'triangle', freq: hz(76 + key), to: hz(52 + key), glide: 0.4, dur: 0.62, gain: 0.26, attack: 0.01, hold: 0.2 }); sweep(3000, 260, 0.45, 0.8, 1.6, 0.03); sweep(300, 2600, 0.3, 0.5, 1.8, 0.22, 0.42);
        [76, 83, 88].forEach((m, i) => ping(m, 0.7, 0.2, i * 0.055)); break;
      case 'epicReady': // the leap of the theme
        [64, 71, 76].forEach((m, i) => { T({ type: 'sawtooth', freq: hz(m + key), dur: i > 1 ? 0.8 : 0.16, gain: 0.17, attack: 0.012, hold: i > 1 ? 0.35 : 0.06, filter: { type: 'lowpass', freq: 900, to: 3000, time: 0.08 } }, i * 0.13); ping(m, i > 1 ? 1 : 0.3, 0.2, i * 0.13); });
        sweep(500, 3600, 0.5, 0.25, 1.5, 0.35); break;
      case 'raise': ping(76, 0.7, 0.22); ping(83, 0.8, 0.14, 0.03); sweep(900, 3400, 0.4, 0.3, 3, 0.2); break;
      case 'epic': // a falling star: the whoosh, the blow deep under it, a major chord opening above
        sweep(300, 2600, 0.24, 0.8, 1, 0.2); thump(175, 28, 1.4, 0.75, 0.14); crunch(2400, 0.9, 0.9, 0.14); N({ dur: 1.5, gain: 0.5, attack: 0.05, hold: 0.35, filter: { type: 'bandpass', freq: 1500, to: 240, q: 0.7 } }, 0.16);
        horns([52, 59, 64, 68, 71], 1.7, 0.12, 0.16, 2600); [76, 80, 83, 88, 92].forEach((m, i) => ping(m, 0.8, 0.09, 0.35 + i * 0.07)); break;
      case 'stun': // x: 0 = claw thrown back, a yelp; 1 = his own fire; 2 = the wall, the epic blow: he sways and sinks
        growl(330, 190, 0.3, 0.5, 0, 0.05); if (x) { growl(200, 110, 0.6, 0.42, 0.28, 0.2); for (const [i, m] of [71, 66, 69, 62].entries()) T({ type: 'triangle', freq: hz(m - 2), to: hz(m - 8), dur: 0.24, gain: 0.22, vib: { rate: 8, depth: 120 } }, 0.1 + i * 0.15); } if (x > 1) { thump(120, 38, 0.4, 0.6, 0.5); rubble(6, 0.4, 0.5, 0.5); } break;
      case 'break': // a golden sun of glass bursts, and he roars
        thump(180, 32, 0.9, 0.7); crunch(4200, 0.35, 1); glass(20, 0.16, 0, 0.03); metal([196, 291, 523], 0.7, 0.12, 2000, 0.03); rip(2200, 300, 1.1, 0.9, 22, 0.7, 0.01, 0.03);
        growl(330, 98, 1.3, 0.55, 0.18, 0.08); glass(8, 0.08, 0.7, 0.07); rubble(7, 0.8, 0.5, 0.5); break;
      // ── states
      case 'hurt': thump(140, 42, 0.3, 0.9); crunch(900, 0.2, 0.6); for (const d of [0, 1]) T({ type: 'triangle', freq: hz(64 + d), to: hz(52 + d), dur: 0.36, gain: 0.28, filter: { type: 'lowpass', freq: 1800, to: 500 } }, 0.02); break;
      case 'heal': [64, 68, 71, 76].forEach((m, i) => { T({ freq: hz(m + key), dur: 0.7, gain: 0.26, attack: 0.03 }, i * 0.08); ping(m + 12, 0.5, 0.08, i * 0.08); }); break;
      case 'phase': // he shows how big he is
        growl(140, 175, 0.4, 0.4, 0, 0.3); growl(175, 70, 1.3, 0.55, 0.36, 0.06); N({ dur: 1.8, gain: 0.5, attack: 0.1, hold: 0.3, rate: 0.5, filter: { type: 'lowpass', freq: 1300, to: 110 } }, 0.2); thump(95, 34, 1, 0.4, 0.36); wing(0.6, 0.05, 0.36); break;
      case 'storm': // the sun in his chest flares up, and a horn call climbs out of it
        thump(120, 30, 1.1, 0.7); crunch(4200, 0.3, 0.8); rip(300, 2600, 1.4, 0.9, 19, 0.7, 0.5); growl(120, 62, 1.5, 0.45, 0.05);
        [52, 59, 64].forEach((m, i) => { for (const d of [0, 12]) T({ type: 'sawtooth', freq: hz(m + d + key), detune: d - 6, dur: i > 1 ? 0.85 : 0.2, gain: d ? 0.12 : 0.2, attack: 0.015, hold: i > 1 ? 0.45 : 0.1, filter: { type: 'lowpass', freq: 700, to: 2600, time: 0.1, q: 1.2 } }, 0.12 + i * 0.17); }); break;
      case 'final': thump(140, 32, 1, 0.45); crunch(2400, 0.5, 0.5); growl(260, 74, 1.4, 0.5, 0.02, 0.05); rubble(8, 0.7, 0.5, 0.4); horns([52, 59, 64, 68], 2, 0.11, 0.7, 2200); break;
      case 'defeated': thump(150, 28, 1.3, 0.9); crunch(2200, 0.7, 0.9); growl(230, 50, 1.9, 0.5, 0.1, 0.05); rubble(10, 1.2, 0.6, 0.3); rip(1600, 200, 1.6, 0.7, 17, 0.7, 0.02, 0.05); break;
      case 'won': thump(150, 40, 0.6, 0.4); N({ dur: 1.6, gain: 0.16, attack: 0.02, filter: { type: 'bandpass', freq: 4200, to: 2600, q: 0.6 } }); horns([52, 59, 64, 68], 1.2, 0.1, 0.02); for (let i = 0; i < 9; i++) ping(degree(64, SCALES.major, i), 0.7, 0.17, 0.12 + i * 0.06); break;
      case 'lost': [62, 58, 60, 65].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.85, gain: 0.3, attack: 0.05 }, i * 0.3)); break; // warm, ends upwards: once more
      case 'retry': [64, 71, 76].forEach((m, i) => ping(m, 0.35, 0.3, i * 0.08)); break;
      case 'pause': [71, 64].forEach((m, i) => T({ freq: hz(m), dur: 0.28, gain: 0.3, attack: 0.008 }, i * 0.12)); break;
      case 'resume': [64, 71].forEach((m, i) => T({ freq: hz(m), dur: 0.28, gain: 0.3, attack: 0.008 }, i * 0.1)); break;
    }
  }
  /** One knock of a warning, in the material of the attack; `pip` 1..3 is the count before the touch, 0 the rest. */
  private knock(w: Warning, pip: number, at: number) {
    const out = this.channel(KNOCK, w.pan, 0.12), t = this.ctx!.currentTime + at, up = pip === 3, soft = pip ? 1 : 0.6, key = this.song - 2;
    const T = (o: Tone) => this.t(out, t, o), N = (freq: number, q: number, dur: number, gain: number, to?: number, attack = 0.002) => this.n(out, t, { dur, gain: gain * soft, attack, filter: { type: 'bandpass', freq, to, q } });
    switch (w.id) {
      case 'stab': T({ type: 'triangle', freq: hz((up ? 83 : 76) + key), dur: 0.12, gain: 0.3 }); N(up ? 2600 : 1900, 3, 0.05, 0.6); break; // the tip of a claw on stone
      case 'sweep': T({ freq: hz((up ? 78 : 71) + key), to: hz((up ? 83 : 74) + key), dur: 0.12, gain: 0.34, attack: 0.01 }); break;
      case 'wave': T({ freq: up ? 190 : 140, to: up ? 95 : 70, dur: 0.17, gain: 0.75, attack: 0.002 }); N(500, 1, 0.06, 0.35); break;
      case 'bolt': T({ type: 'triangle', freq: hz((up ? 81 : 74) + this.song + 2 * (w.nth - 1)), dur: 0.09, gain: 0.32 }); N(1500, 1.5, 0.05, 0.4); break;
      case 'charge': N(240, 1.2, pip ? 0.16 : 0.24, 1.3, up ? 1100 : 800, 0.05); T({ freq: up ? 150 : 120, to: 60, dur: 0.14, gain: 0.5 * soft }); break; // a beat of the wings
      case 'claw': N(up ? 2300 : 1600, 2.5, 0.045, 0.9); T({ type: 'triangle', freq: up ? 620 : 440, dur: 0.05, gain: 0.25 }); break;
      case 'scythe': N(up ? 3400 : 2700, 2, 0.03, 0.9); if (pip) T({ freq: up ? 180 : 135, to: 70, dur: 0.12, gain: 0.55, attack: 0.002 }); break;
      case 'rain': T({ freq: hz((up ? 88 : 81) + key), dur: 0.14, gain: 0.26, attack: 0.002 }); T({ freq: hz((up ? 88 : 81) + key) * 2.76, dur: 0.05, gain: 0.05 }); break;
      case 'breath': break;
    }
    if (!out.live.size) out.onEmpty!();
  }

  // ── held voices
  private warn(id: AttackId, seconds: number, nth: number, pan: number) {
    const was = this.warning;
    if (was?.id === id && Math.abs(was.left - seconds) < 0.12 && was.seconds - was.left < 0.12) { was.pan = pan; was.nth = nth; return; } // the view told us first
    this.stopWarn();
    if (seconds < 0.08) return;
    const [types, ratios, q] = TIMBRE[id];
    this.warning = { id, nth, seconds, left: seconds, lost: 0, pan, voice: this.hold(types, ratios, null, 0.15, q), knocks: knocks(id, seconds), next: 0 };
    this.setBed(0.55);
  }
  private stopWarn(fade = 0.03) { if (this.warning) { this.warning.voice.close(fade); this.warning = null; this.setBed(1); } }
  protected hush() {
    if (!this.ctx) return;
    this.stopWarn();
    for (const k in this.held) this.drop(k as Hum, 0.1);
  }
  override setMusic(on: 'fight' | null) { super.setMusic(on); if (!on) this.hush(); }

  /** Place of his left or right side on the screen. */
  private side(v: SolarView, s: Side) { const b = v.boss, k = s === 'R' ? 2.4 : -2.4; return screenPan(v, b.x + k * Math.cos(b.yaw), b.z - k * Math.sin(b.yaw)); }
  private feedWarning(v: SolarView, t: number, dt: number) {
    const a = v.boss.attack, coming = v.state === 'fight' && a?.stage === 'warn' ? a : null;
    let w = this.warning;
    if (v.state !== 'fight') return this.stopWarn();
    // after a pause the event is long gone: pick the warning up from the view
    if (coming && (!w || w.id !== coming.id || Math.abs(w.left - coming.left) > 0.2) && coming.left > 0.15) { this.warn(coming.id, coming.left / Math.max(0.05, 1 - coming.k), coming.nth, this.side(v, coming.side)); w = this.warning; }
    if (!w) return;
    const same = coming?.id === w.id;
    if (same) { w.left = coming.left; w.lost = 0; } else { w.left -= dt * v.pace; w.lost += dt; }
    // heard when it is due, not when the loudspeaker gets to it
    const left = w.left - this.late() * v.pace;
    if (left <= 0 || w.lost > 0.1) { if (!same) this.stopWarn(); return; } // broken off: nothing comes any more
    const sided = w.id === 'sweep' || w.id === 'claw' || w.id === 'scythe';
    if (!sided) w.pan = same && (w.id === 'stab' || w.id === 'bolt' || w.id === 'rain') ? screenPan(v, coming.x, coming.z) * 0.6 : screenPan(v, v.boss.x, v.boss.z) * 0.6;
    const s = warnShape(w.id, clamp(1 - left / w.seconds), w.nth, !!coming?.locked, left, this.shape);
    s.m += w.id === 'bolt' ? this.song : 0; s.tone *= WARN[w.id]; s.wind *= WARN[w.id]; s.pan = clamp(s.pan + w.pan * (w.id === 'scythe' ? 1 : 0.5), -0.9, 0.9);
    // a sun that already falls whistles for itself
    if (w.id === 'rain' && this.best.meteor > 0) s.tone = s.wind = 0;
    w.voice.set(s, t, w.id === 'breath' && left <= HUSH ? 0.008 : undefined);
    if (w.id === 'breath' && left <= HUSH && !w.next) { w.next = 1; this.dipTo(0.12, Math.max(0.08, left)); }
    for (; w.next < w.knocks.length && left - 0.07 <= w.knocks[w.next].before; w.next++) {
      const k = w.knocks[w.next], wait = left - k.before;
      if (wait > -0.04) this.knock(w, k.pip, Math.max(0, wait) / Math.max(0.3, v.pace));
    }
  }
  /** Fire rings, little suns and suns that fall: one voice for each kind, the one that is closest (of those that fall: the one that lands next). */
  private feedHazards(v: SolarView, t: number) {
    const h = v.hero, best = this.best, on = v.state === 'fight', flick = 0.85 + 0.15 * Math.sin(v.time * 47) * Math.sin(v.time * 29);
    best.ring = best.bolt = best.meteor = 0;
    if (!v.hazards.some((z) => z.kind === 'bolt')) this.spat = 0; // another fight counts anew
    for (const z of on ? v.hazards : NONE) {
      if (z.kind === 'blade') continue;
      if (z.kind === 'bolt' && !z.mine && z.id > this.spat) { this.spat = z.id; const a = v.boss.attack; this.fx('spit', screenPan(v, z.x, z.z), clamp((a?.id === 'bolt' ? a.nth : 1) - 1, 0, 3)); }
      const d = Math.hypot(h.x - z.x, h.z - z.z), c = z.kind === 'ring' ? Math.exp(-Math.abs(d - z.r) / 1.7) : z.kind === 'meteor' ? 0.05 + 0.95 * clamp(z.k) : Math.exp(-Math.max(0, d - 0.8) / 3.2);
      if (c <= best[z.kind]) continue;
      best[z.kind] = c;
      const s = this.near[z.kind];
      s.pan = z.kind === 'ring' ? 0 : screenPan(v, z.x, z.z);
      if (z.kind === 'ring') { s.m = 33 + 14 * c; s.tone = 0.18 * c; s.cut = 250 + 500 * c; s.air = 320 + 1300 * c; s.wind = 0.6 * c * flick; }
      else if (z.kind === 'meteor') { const k = clamp(z.k), g = 0.3 + 0.7 * k * k; s.m = 101 - 25 * k ** 1.2; s.tone = 0.16 * g; s.cut = 4200; s.air = 3200 - 2300 * k; s.wind = 0.4 * g * g; }
      else { s.m = (z.mine ? 69 : 57) + 12 * c; s.tone = 0.1 * c; s.cut = 1200 + 1200 * c; s.air = 700 + 1300 * c; s.wind = 0.4 * c * flick; }
    }
    for (const k of KINDS) {
      if (best[k] <= 0.02) { this.drop(k, k === 'meteor' ? 0.03 : 0.08); continue; }
      (this.held[k] ??= k === 'ring' ? this.hold(['sawtooth', 'sine'], [1, 2], null, 0.15, 1) : k === 'meteor' ? this.hold(['sine', 'triangle'], [1, 1.007], null, 0.3, 1.5) : this.hold(['triangle', 'sawtooth'], [1, 0.5], null, 0.15, 1)).set(this.near[k], t, 0.03);
    }
  }
  /** What burns and roars as long as the attack is dangerous: the dive, the great fire (whole, or split on the shield), the scythe. */
  private feedJets(v: SolarView, t: number) {
    const a = v.state === 'fight' && v.boss.attack?.stage === 'hit' ? v.boss.attack : null, s = this.shape, h = v.hero, b = v.boss, flick = 0.84 + 0.16 * Math.sin(v.time * 47) * Math.sin(v.time * 29);
    if (a?.id === 'charge') {
      // comes, passes, goes: the pitch sinks as he goes by
      const ahead = (h.x - b.x) * Math.sin(a.dir) + (h.z - b.z) * Math.cos(a.dir), near = Math.exp(-Math.hypot(h.x - b.x, h.z - b.z) / 7);
      s.m = 46 + 7 * Math.tanh(ahead / 3); s.tone = 0.1 + 0.2 * near; s.cut = 700 + 1100 * near; s.air = 500 + 700 * near; s.wind = (0.45 + 0.75 * near) * flick; s.pan = screenPan(v, b.x, b.z);
      (this.held.dive ??= this.hold(['sawtooth', 'sawtooth'], [1, 1.51], null, 0.2, 0.7)).set(s, t);
    } else this.drop('dive', 0.06);
    if (a?.id === 'breath' || a?.id === 'scythe') {
      const split = a.id === 'breath' && a.blocked, turn = a.id === 'scythe', near = turn ? Math.exp(-Math.abs(wrap(h.theta - a.dir)) / 0.55) : 1, reach = turn ? 5 : 0;
      s.m = split ? 40 : turn ? 41 + 5 * near : 45; s.tone = (split ? 0.05 : turn ? 0.06 + 0.08 * near : 0.125) * flick; s.cut = split ? 500 : turn ? 700 + 700 * near : 1200;
      s.air = split ? 450 : turn ? 800 + 900 * near : 950; s.wind = (split ? 0.28 : turn ? 0.35 + 0.6 * near : 0.88) * flick; s.pan = turn ? screenPan(v, b.x + reach * Math.sin(a.dir), b.z + reach * Math.cos(a.dir)) : 0;
      (this.held.jet ??= this.hold(['sawtooth', 'sawtooth'], [1, 1.012], null, 0.15, 0.7)).set(s, t);
      // on the shield it hisses past both ears
      for (const k of SPLIT) {
        if (!split) { this.drop(k, 0.08); continue; }
        const left = k === 'splitL'; s.m = left ? 69 : 69.4; s.tone = 0.018; s.cut = 2500; s.air = (left ? 3000 : 3500) + 400 * Math.sin(v.time * (left ? 19 : 23)); s.wind = 0.32 * (0.8 + 0.2 * Math.sin(v.time * (left ? 41 : 53))); s.pan = left ? -0.8 : 0.8;
        (this.held[k] ??= this.hold(['triangle'], [1], null, 0.15, 0.7)).set(s, t);
      }
    } else { this.drop('jet', 0.14); this.drop('splitL', 0.1); this.drop('splitR', 0.1); }
  }

  /** Call once per frame. The sound keeps its own time, so `dt` is not used. */
  update(v: SolarView, _dt = 0) {
    this.fed = performance.now(); this.view = v;
    if (!this.ready()) return;
    const t = this.ctx!.currentTime, dt = clamp(t - this.clock, 0, 0.1); this.clock = t;
    if (this.stand.update(v)) { this.song = keyOf(v.phase, true); this.fx('storm'); this.breakOff(0.7); }
    const fight = v.state === 'fight', b = v.boss, h = v.hero;
    // slow motion: the music sinks under water; a hit-stop is too short for that
    const slow = fight && v.pace > 0 && v.pace < 0.8 && b.act !== 'final', deep = v.state === 'paused' || v.state === 'lost';
    if (v.pace > 0 || deep) { this.muffle(slow ? 900 : deep ? 480 : DESK.open, t, slow ? 0.03 : 0.15); this.slow = slow; }
    this.pump();
    this.feedHazards(v, t);
    this.feedWarning(v, t, dt);
    this.feedJets(v, t);
    const s = this.shape;
    if (fight && h.shield.on) {
      const e = h.shield.energy, tired = e < 0.35 ? 0.5 + 0.5 * Math.sin(v.time * 34) : 1;
      s.m = 50 + this.song - (1 - e) * 3; s.tone = 0.05 * (0.5 + 0.5 * tired); s.cut = 500 + 700 * e; s.air = 1700; s.wind = 0.03 * tired; s.pan = 0;
      (this.held.shield ??= this.hold(['sawtooth', 'triangle', 'triangle'], [1, 1.5, 2.005], null, 0.25)).set(s, t, 0.05);
    } else this.drop('shield', 0.12);
    if (fight && h.fire > 0) {
      // small fire on the blade: a breath of it, and grains that crack; near its end it stutters
      if ((this.popFor -= dt) <= 0) { this.popFor = 0.03 + 0.09 * Math.random(); this.pop = Math.random() < 0.45 ? 0.5 + 0.5 * Math.random() : 0; }
      const low = h.fire < 0.25 ? 0.55 + 0.45 * Math.sin(v.time * 21) : 1;
      s.m = 45 + this.song; s.tone = 0.02 * low; s.cut = 700; s.air = 1100 + 1900 * this.pop; s.wind = (0.07 + 0.05 * h.fire + 0.2 * this.pop) * low; s.pan = 0.15;
      (this.held.fire ??= this.hold(['sawtooth'], [1], null, 0.12, 1.1)).set(s, t, 0.008);
    } else this.drop('fire', 0.15);
    const up = h.epic.raised;
    if (fight && up > 0 && h.act !== 'epic') {
      // many voices drawing breath: the chord climbs an octave while the light gathers
      s.m = 50 + this.song + 12 * up; s.tone = 0.04 + 0.1 * up; s.cut = 450 + 1900 * up; s.air = 500 + 2300 * up; s.wind = 0.06 + 0.24 * up; s.pan = 0;
      (this.held.raise ??= this.hold(['sawtooth', 'sawtooth', 'sawtooth', 'triangle'], [1, 1.498, 2.008, 2.52], null, 0.5, 1.2)).set(s, t, 0.05);
    } else this.drop('raise', 0.12);
    if (fight && h.act === 'move' && h.y < 0.05 && Math.abs(h.v) > 0.15) { this.walked += dt * v.pace; if (this.walked > 0.25) { this.walked = 0; this.foot = 1 - this.foot; this.fx('step', this.foot * 0.3 - 0.15, this.foot); } } else this.walked = 0.2;
    // he hangs in the air on his wings (the dive has its own beats in its warning)
    if (fight && b.y > 1.5 && b.attack?.id !== 'charge') { this.beats += dt * v.pace; if (this.beats > 0.46) { this.beats = 0; this.fx('flap', screenPan(v, b.x, b.z) * 0.6); } } else this.beats = 0;
    // helpless: he pants, in and out
    if (fight && (b.act === 'stunned' || b.act === 'stuck')) { this.pants += dt * v.pace; if (this.pants > 0.5) { this.pants = 0; this.fx('pant', screenPan(v, b.x, b.z) * 0.7, Math.floor(b.since / 0.5) % 2); } } else this.pants = 0;
  }

  onEvent(e: SolarEvent, v: SolarView) {
    this.view = v;
    if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry') this.hush();
    if (!this.ready()) return;
    const b = v.boss, mid = screenPan(v, b.x, b.z);
    switch (e.type) {
      case 'warn': {
        const pan = this.side(v, e.side); this.warn(e.attack, e.seconds, e.nth, pan);
        // the next one of a row is only counted in
        if (e.nth <= 1) this.fx(`tell-${e.attack}`, e.attack === 'stab' || e.attack === 'sweep' || e.attack === 'claw' || e.attack === 'scythe' ? pan : mid * 0.6); break;
      }
      case 'lock': this.fx('lock', this.warning?.pan ?? mid); break;
      case 'strike': if (this.warning?.id === e.attack && this.warning.left < 0.12) this.stopWarn(0.05); this.fx(e.attack, screenPan(v, e.x, e.z), e.nth); break;
      case 'dash': this.fx('dash', e.dir * 0.45); break;
      case 'evade': this.fx(e.perfect ? 'perfect' : 'evade'); break;
      case 'shield': this.fx(e.on ? 'shieldOn' : 'shieldOff'); break;
      case 'absorb': case 'reflect': case 'shieldBreak': case 'jump': case 'land': case 'duck': case 'miss': case 'epicReady': case 'raise': case 'heal': case 'retry': case 'pause': case 'resume': case 'ignite': case 'fireOut': this.fx(e.type); break;
      case 'slash': this.fx(`slash${e.n}`, 0.25 * Math.cos(e.degrees * Math.PI / 180)); break;
      case 'hit': this.hit(e, v); break;
      case 'parry': this.stopWarn(); this.fx('parry', this.side(v, e.side) * 0.6); break;
      case 'takeoff': this.fx('takeoff', mid * 0.6); break;
      case 'touchdown': this.fx('touchdown', screenPan(v, e.x, e.z)); break;
      case 'epic': this.stopWarn(); this.fx('epic'); break;
      case 'stun': this.stopWarn(); this.fx('stun', mid, e.why === 'parry' ? 0 : e.why === 'reflect' ? 1 : 2, 1, 0.12); break;
      case 'stuck': this.fx('stuck', mid, 0, 1, 0.12); break;
      case 'break': this.stopWarn(); this.fx('break', e.part === 'core' ? mid : this.side(v, e.part === 'batteryR' ? 'R' : 'L')); this.breakOff(); break;
      case 'hurt': this.fx('hurt'); break;
      case 'phase': this.fx('phase', 0, 0, e.index ? 1 : 0.8); break;
      case 'final': this.stopWarn(); this.fx('final'); this.breakOff(); break;
      case 'won': this.fx('won'); this.breakOff(); break;
      case 'lost': this.fx('lost'); this.breakOff(); break;
      case 'say': break; // words are read, never voiced
    }
  }
  /** What the sword hits: dull scales, a scratch on something soft, or deep into it; fire bursts on top; he answers when it hurts. */
  private hit(e: Extract<SolarEvent, { type: 'hit' }>, v: SolarView) {
    const pan = screenPan(v, e.x, e.z), third = e.n === 3 ? 1.25 : 1, x = Math.max(0, e.combo - 1), t = this.ctx!.currentTime, last = v.boss.act === 'defeated';
    if (last) this.fx('defeated', pan, 0, 1, 0.05);
    if (!e.n) { this.fx('blast', pan, 0, 0.6 + 0.4 * clamp(e.power)); if (e.fire) this.fx('burn', pan, 1); }
    else {
      const name = e.part === 'batteryL' || e.part === 'batteryR' ? 'collector' : e.part;
      if (name === 'armour') this.fx('armour', pan, x, third);
      else {
        const w = e.deep ? Math.max(0.75, weightOf(e.power, e.n)) : weightOf(e.power, e.n);
        this.fx(name, pan, x, third * (0.44 + 0.66 * w)); if (w < 0.5) this.fx('scratch', pan, x, third); else this.fx('deep', pan, x, third * w);
      }
      if (e.fire) this.fx('burn', pan, e.n === 3 ? 1 : 0, (name === 'armour' ? 0.65 : 1) * third);
    }
    // never two cries over each other; the third blow always gets one
    const pain = e.n === 0 || e.n === 3 ? 2 : e.fire ? 1 : 0;
    if (!last && e.part !== 'armour' && (e.deep || e.fire || !e.n) && (pain === 2 || t - this.groaned > 0.6)) { this.groaned = t; this.fx('growl', pan, pain, 1, 0.07); }
  }

  // ── music
  /** Schedule the music that starts in the next `ahead` seconds. */
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return;
    const now = this.ctx!.currentTime;
    if (!this.epoch) {
      this.epoch = this.startMusic();
      if (this.cut) { // keep the grid: wait for a beat a little later
        while (this.next < now + this.cut || this.step % 4) { this.next += this.len; this.step++; }
        this.cut = 0;
      } else { this.next = now + 0.06; this.step = 0; }
      this.origin = -1;
    }
    if (this.next < now - this.len) { const skip = Math.ceil((now - this.next) / this.len); this.next += skip * this.len; this.step += skip; }
    // one step at a time: a new phase changes how long a step is
    while (this.next < now + ahead) { this.playStep(this.step, this.next); this.next += this.len; this.step++; }
  }
  private playStep(step: number, at: number) {
    const v = this.view, e = this.epoch!, now = this.ctx!.currentTime;
    // changes happen on the beat; the hero's tune waits for the bar, it is only a change of melody
    const want = this.stand.on ? 'storm' : sectionOf(v), calm = (want === 'hero' || want === 'fight') && (this.section === 'hero' || this.section === 'fight');
    const phase = v?.phase ?? 0, first = this.origin < 0;
    if (first || (step % 4 === 0 && (want !== this.section || phase !== this.phase) && (!calm || phase !== this.phase || (step - this.origin) % 16 === 0))) { this.section = want; this.phase = phase; this.song = keyOf(phase, this.stand.begun); this.origin = step; this.len = 15 / BPM[phase]; }
    const n = step - this.origin;
    if (n % 8 === 0) {
      this.level = levelOf(v?.heat ?? 0.3, phase, this.level);
      const g = (0.7 + 0.12 * this.level) * (this.section === 'storm' ? 0.88 : 1); this.music.gain.setTargetAtTime(1.4 * g, at, 0.2); this.drums.gain.setTargetAtTime(0.75 * g, at, 0.2);
    }
    // run-up into the next section when its time is known
    const bars = 16 * this.len, wait = this.section === 'intro' || this.section === 'break' ? (v && v.pace > 0 ? actLeft(v.boss.since, v.boss.k) - (at - now) : Infinity) : Infinity;
    const fill = wait > 0 && wait < bars ? 1 - wait / bars : 0, act = v?.boss.act;
    for (const x of score({ section: this.section, bar: Math.floor(n / 16), s: n % 16, level: this.level, phase, half: this.slow, fill, open: act === 'stunned' || act === 'stuck' })) this.play(x, at, e);
  }
  private play(x: Note, t: number, e: Epoch) {
    const g = x.g, m = x.m + this.song, f = hz(m), d = x.len * this.len, dr = e.drums, low = e.low;
    switch (x.v) {
      case 'kick':
        this.t(dr, t, { freq: 155, to: 46, glide: 0.09, dur: 0.24, gain: 0.8 * g, attack: 0.002, hold: 0.03 }); this.n(dr, t, { dur: 0.018, gain: 0.16 * g, attack: 0.001, filter: { type: 'highpass', freq: 2500 } });
        e.pump.gain.setTargetAtTime(0.45, t, 0.005); e.pump.gain.setTargetAtTime(1, t + 0.04, 0.07); break;
      case 'snare': this.t(dr, t, { type: 'triangle', freq: 220, to: 160, dur: 0.11, gain: 0.36 * g }); this.n(dr, t, { dur: 0.17, gain: 0.36 * g, filter: { type: 'bandpass', freq: 2100, q: 0.7 } }); break;
      case 'clap': for (let i = 0; i < 3; i++) this.n(dr, t + i * 0.011, { dur: i === 2 ? 0.14 : 0.02, gain: 0.28 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1500, q: 1.1 } }); break;
      case 'hat': this.n(dr, t, { dur: 0.045, gain: 0.14 * g, attack: 0.002, filter: { type: 'highpass', freq: 7500 } }); break;
      case 'ring': this.n(dr, t, { dur: 0.17, gain: 0.12 * g, attack: 0.002, filter: { type: 'highpass', freq: 6200 } }); break;
      case 'taiko': this.t(dr, t, { type: 'triangle', freq: hz(x.m) * 2.2, to: hz(x.m) * 1.15, glide: 0.09, dur: 0.34, gain: 0.55 * g, attack: 0.002 }); this.n(dr, t, { dur: 0.09, gain: 0.24 * g, filter: { type: 'lowpass', freq: 1100 } }); break;
      case 'crash': this.n(dr, t, { dur: 1.3, gain: 0.17 * g, attack: 0.002, filter: { type: 'highpass', freq: 4200 } }); break;
      case 'riser': this.n(dr, t, { dur: d, gain: 0.12 * g, attack: d * 0.92, filter: { type: 'bandpass', freq: 500, to: 5000, q: 1.5 } }); break;
      case 'bass': // a gut string with a bite, an octave of growl on top so that small loudspeakers have it too
        this.t(low, t, { type: 'triangle', freq: f, dur: d, gain: 0.36 * g, attack: 0.005, hold: d * 0.5 });
        this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: d, gain: 0.17 * g, attack: 0.004, hold: d * 0.3, filter: { type: 'lowpass', freq: 1500, to: 320, q: 2 } }); break;
      case 'pad': for (const detune of [-9, 9]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.25, gain: 0.03 * g, attack: 0.25, hold: d * 0.65, filter: { type: 'lowpass', freq: 1500, q: 0.3 } }); break;
      case 'choir': this.t(e.lead, t, { type: 'sawtooth', freq: hz(m + 12), detune: x.m % 5 * 3 - 6, dur: d + 0.2, gain: 0.13 * g, attack: 0.18, hold: d * 0.6, vib: { rate: 5.2, depth: 14 }, filter: { type: 'bandpass', freq: 620, to: 1050, time: d * 0.5, q: 1.6 } }); break;
      case 'string': this.t(e.keys, t, { type: 'sawtooth', freq: f, dur: 0.16, gain: 0.075 * g, attack: 0.008, filter: { type: 'lowpass', freq: 2800, to: 900, time: 0.12, q: 0.8 } }); break; // bows that bounce
      case 'stab': this.t(e.keys, t, { type: 'sawtooth', freq: f, dur: d, gain: 0.075 * g, attack: 0.014, hold: d * 0.4, filter: { type: 'lowpass', freq: 600, to: 2600, time: 0.05, q: 1.2 } }); break;
      case 'lead': { // trumpets: the filter opens after the attack
        const vib = d > 0.4 ? { rate: 5.5, depth: 12 } : undefined;
        for (const detune of [-6, 6]) this.t(e.lead, t, { type: 'sawtooth', freq: f, detune, vib, dur: d + 0.06, gain: 0.125 * g, attack: 0.016, hold: d * 0.65, filter: { type: 'lowpass', freq: 700, to: 3300, time: 0.08, q: 1.3 } });
        this.t(e.lead, t, { type: 'triangle', freq: f, dur: d + 0.04, gain: 0.08 * g, hold: d * 0.6 }); break;
      }
      case 'second': this.t(e.lead, t, { type: 'sawtooth', freq: f, detune: -4, dur: d + 0.05, gain: 0.1 * g, attack: 0.02, hold: d * 0.6, filter: { type: 'lowpass', freq: 600, to: 2000, time: 0.09, q: 1.2 } }); break;
      case 'bell': this.t(e.keys, t, { type: 'triangle', freq: f, dur: Math.min(d, 0.3) + 0.12, gain: 0.11 * g, attack: 0.003 }); this.t(e.keys, t, { freq: f * 2.76, dur: 0.09, gain: 0.03 * g }); break;
      case 'riff': for (const [type, k, l] of RIFFS) this.t(low, t, { type, freq: f * k, dur: d + 0.03, gain: l * g, attack: 0.012, hold: d * 0.5, filter: { type: 'lowpass', freq: 380, to: 1900, time: 0.07, q: 1.6 } }); break;
      case 'soft': this.t(e.lead, t, { type: 'triangle', freq: f, dur: d + 0.15, gain: 0.24 * g, attack: 0.02, hold: d * 0.4 }); break;
    }
  }
}
/** Oscillators of a warning, their ratios, how narrow its air is. */
const TIMBRE: Record<AttackId, [OscillatorType[], number[], number]> = {
  stab: [['sawtooth', 'triangle'], [1, 1.483], 6], sweep: [['sine'], [1], 2], wave: [['sawtooth', 'sine'], [1, 2], 2], bolt: [['triangle', 'sawtooth'], [1, 0.5], 1.5], charge: [['sawtooth', 'triangle'], [1, 1.006], 0.9],
  claw: [['sawtooth', 'sawtooth'], [1, 1.51], 2], breath: [['sine', 'triangle'], [1, 1.5], 3], scythe: [['sawtooth', 'sine'], [1, 2], 0.9], rain: [['sine', 'triangle'], [1, 1.007], 1.5],
};
const NONE: readonly Hazard[] = [], KINDS = ['ring', 'bolt', 'meteor'] as const, SPLIT = ['splitL', 'splitR'] as const;
const RIFFS = [['sawtooth', 1, 0.2], ['triangle', 0.5, 0.18], ['sawtooth', 1.005, 0.14]] as const;
