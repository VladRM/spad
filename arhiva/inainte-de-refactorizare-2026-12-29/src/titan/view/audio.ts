/**
 * Sound of "Spinarea", all of it synthesised. The giant is the drummer: the score hangs on v.stride, one footfall = one downbeat, so slow
 * motion stretches the music by itself. On top of it one-shot effects and "held" voices that the view drives frame by frame; the warning
 * of a threat is a held voice whose pitch follows the time that is left, so it ends at the hit even when the clock is bent.
 */
import { SPOKEN } from '../../ui/voices.ts';
import { CEILING, comboMidi, hz, VOICES } from '../../joc/view/audio.ts';
import { bar, BPM, knocks, levelOf, score as actScore, type Shape } from '../../act/view/audio.ts';
import type { AttackId } from '../../act/types.ts';
import { THREAT } from '../sim/tuning.ts';
import type { MastId, Side, Text, Threat, ThreatId, TitanEvent, TitanView } from '../types.ts';

const KEY = 'cavaler.sunet'; // the same switch as everywhere
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), frac = (x: number) => x - Math.floor(x);

// ───────────────────────── the song, pure
/** Semitones for each part: the climb ends in E minor, where the scorpion's theme begins. */
export const LIFT = [-4, -2, 0] as const;
interface Chord { root: number; notes: readonly number[] }
const Em: Chord = { root: 40, notes: [55, 59, 64] }, C: Chord = { root: 36, notes: [55, 60, 64] }, G: Chord = { root: 43, notes: [55, 59, 62] };
const D: Chord = { root: 38, notes: [54, 57, 62] }, Am: Chord = { root: 45, notes: [57, 60, 64] }, B7: Chord = { root: 35, notes: [54, 59, 63] };
const bars = (...b: string[]) => b.map(bar);
/** The walk: a fourth up into the open, long notes like a horizon. */
const THEME = bars('B3.4 E4.8 F#4.4', 'G4.10 F#4.2 E4.4', 'D4.4 G4.8 A4.4', 'A4.6 B4.2 A4.4 F#4.4', 'B3.4 E4.4 G4.4 B4.4', 'C5.10 B4.2 G4.4', 'A4.6 B4.2 C5.4 A4.4', 'B4.12 -.4');
/** Low brass calls, something far away answers. */
const CALL = bars('E3.6 G3.2 B3.8', '-.16', 'C3.6 E3.2 G3.8', 'D3.4 F#3.4 A3.8', 'E3.6 G3.2 B3.8', '-.8 G3.4 B3.4', 'A3.6 C4.2 E4.8', 'B2.4 D#3.4 F#3.4 B3.4');
const ANSWER = bars('-.16', '-.4 B4.4 A4.2 G4.2 E4.4', '-.16', '-.8 F#4.4 A4.4', '-.16', 'G4.4 B4.4 D5.8', '-.16', '-.8 B4.4 D#5.4');
/** After the great cut: the same leap a sixth higher, in the light. */
const FULL = bars('G4.4 C5.8 D5.4', 'D5.6 E5.2 D5.4 A4.4', 'B4.4 E5.8 F#5.4', 'G5.10 F#5.2 D5.4', 'E5.4 C5.4 G4.4 C5.4', 'D5.6 E5.2 F#5.8', 'G5.4 F#5.2 E5.2 B4.8', 'D5.8 B4.4 D5.4');
const FAR = bars('B3.4 E4.12', '-.16', 'B3.4 E4.4 G4.8', '-.16'), SOAR = bars('G4.8 C5.8', 'A4.8 D5.8', 'B4.8 F#5.8');
const FANFARE = bars('G4.3 C5.1 E5.4 G5.8', 'A4.3 D5.1 F#5.4 A5.8', 'B4.4 D5.4 G5.8', 'G5.12 -.4');

export type Section = 'calm' | 'walk' | 'fall' | 'full' | 'fly' | 'win' | 'lost';
export const CHORDS: Record<Section, readonly Chord[]> = {
  calm: [Em, Em, C, D], walk: [Em, C, G, D, Em, C, Am, B7, Em, Em, C, D, Em, G, Am, B7], fall: [Em, Am, B7, B7], full: [C, D, Em, G, C, D, Em, G], fly: [C, D, B7], win: [C, D, G, G, B7], lost: [C, G, Am, G],
};
export const TUNES = { THEME, FULL };
export interface Step {
  section: Section; /** bars and sixteenths since the section began */ bar: number; s: number;
  /** sixteenths since a footfall, and how many there are from one to the next */
  p: number; foot: 8 | 16 | 32;
  /** 1..4: how many layers play */ level: number; part: number;
  /** 0, or how far the run-up is, 0..1 */ fill: number;
  /** The band comes in here: long notes start now, wherever the bar is. */ fresh: boolean;
  /** In flight between two plates: nobody's feet touch the ground, the drums wait. */ air: boolean;
}
type Lane = 'boom' | 'snare' | 'taiko' | 'hat' | 'crash' | 'kick' | 'tom' | 'bass' | 'pad' | 'choir' | 'swell' | 'ost' | 'stab' | 'lead' | 'second' | 'high' | 'riff' | 'soft';
export interface Note { v: Lane; m: number; /** sixteenths */ len: number; g: number }
/** The chord note at least a third under `m`. */
const under = (m: number, c: Chord) => { for (let n = m - 3; ; n--) if (c.notes.some((x) => (x - n) % 12 === 0)) return n; };
/** Bars of the win that belong to the giant; after them the scorpion's drums. */
export const FAREWELL = 5;

export function score(st: Step): Note[] {
  const { section: sec, s, p, foot, level, part } = st;
  if (sec === 'win' && st.bar >= FAREWELL) return actScore({ section: 'intro', bar: (st.bar - FAREWELL) % 4, s, level: 2, phase: 0, half: false, fill: 0, open: false }) as Note[];
  const chords = CHORDS[sec], ch = chords[st.bar % chords.length], out: Note[] = [], add = (v: Lane, m: number, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const step = p % foot === 0, q = p % 16, first = st.bar === 0 && s === 0, long = s === 0 || st.fresh, len = 16 - s, walk = sec === 'walk', full = sec === 'full', drive = !st.air && (walk || full || (sec === 'win' && st.bar < 3)), tune = walk && st.bar % 16 < 8;
  // ── the giant and those who march with it
  if (sec !== 'lost' && !st.air && (step || (first && (full || sec === 'win')))) add('boom', p % (foot * 2) ? 1 : 0, 1, sec === 'calm' || sec === 'fly' ? 0.7 : full || sec === 'win' ? 1.1 : 0.9);
  else if (drive && foot === 32 && p === 16) add('boom', 1, 1, 0.5);
  if (drive) {
    const lv = full ? Math.max(3, level) : level;
    if (p % foot === foot / 2 && (lv > 1 || part > 0)) add('snare', 0, 1, lv > 2 ? 1 : 0.7);
    const hit = q === 6 || q === 14 ? 2 : q === 3 || q === 10 ? 3 : q === 11 || q === 13 || q === 15 ? 4 : 9;
    if (lv >= hit) add('taiko', [43, 40, 45][p % 3], 1, hit === 4 ? 0.55 : hit === 3 ? 0.7 : 0.9);
    if (lv > 3 || (lv > 2 && s % 2 === 0)) add('hat', 0, 1, s % 4 === 2 ? 1 : s % 2 ? 0.45 : 0.7);
    if (first && st.bar === 0 && (full || walk) || (full && s === 0 && st.bar % 4 === 0)) add('crash', 0, 1, full ? 1 : 0.7);
    if (st.bar % 8 === 7 && s >= 12 && lv > 1) add('snare', 0, 1, 0.25 + (s - 12) * 0.15);
  } else if (sec === 'fall') {
    // a heart that beats slower and slower because time does
    if (s % 8 === 0 && !step) add('taiko', 36, 1, 1); if (s % 8 === 3) add('taiko', 36, 1, 0.6);
    if (st.bar > 0 && s % 2 === 1) add('taiko', 40, 1, Math.min(0.5, 0.15 + st.bar * 0.1));
  }
  if (st.fill) { add('snare', 0, 1, 0.15 + st.fill * 0.7); if (s % 4 === 0) add('taiko', 38 + Math.round(st.fill * 12), 1, 0.6 + st.fill * 0.4); }
  // ── ground
  if (long) add('bass', ch.root, drive && level > 1 ? Math.min(len, 7) : len, sec === 'calm' ? 0.7 : 0.9);
  if (drive && level > 1 && s === 8) add('bass', ch.root, 5, 0.8); if (drive && level > 1 && s === 14) add('bass', ch.root + 7, 2, 0.7);
  if (long && sec !== 'lost') for (const n of ch.notes) add('pad', n, len, sec === 'calm' || sec === 'fly' ? 1.2 : 1);
  if (long && (full || sec === 'fall' || sec === 'fly' || sec === 'win' || (walk && (part > 1 || level > 3 || (part > 0 && !tune))))) for (const n of ch.notes) add('choir', n, len, full || sec === 'fly' ? 1.1 : 0.8);
  // low brass breathes in, and the foot comes down on the end of it
  if (s === 8 && (walk ? level > 2 || st.bar % 2 === 1 : sec !== 'lost' && sec !== 'win')) { const next = chords[(st.bar + 1) % chords.length]; for (const m of [next.root, next.root + 7, next.root + 12]) add('swell', m, 8, 0.7 + 0.12 * level + 0.1 * part); }
  if (drive && (full || level > 2 || (part > 0 && level > 1)) && (s % 2 === 0 || level > 3)) { const [a, b, c] = ch.notes; add('ost', [a, a, b, a, c, a, b, a][(level > 3 ? s : s >> 1) % 8], 1, s % 4 === 0 ? 1 : s % 2 ? 0.55 : 0.75); }
  if (drive && level > 3 && st.bar % 2 === 1 && (s === 0 || s === 3 || s === 6)) for (const n of ch.notes) add('stab', n, 1.5);
  // ── tunes
  const sing = (b: ReturnType<typeof bar>, v: Lane, g = 1) => { const n = b.get(s); if (n) add(v, n.m, n.len, g); return n; };
  if (tune || full || sec === 'fly' || (sec === 'win' && st.bar < 4)) {
    const n = sing(tune ? THEME[st.bar % 8] : full ? FULL[st.bar % 8] : sec === 'fly' ? SOAR[st.bar % 3] : FANFARE[st.bar], 'lead', tune ? 0.85 + 0.08 * part : 1);
    if (n && (!tune || part > 0 || level > 2)) add('second', under(n.m, ch), n.len, 0.8);
    if (n && (full || sec === 'win' || (tune && (part > 1 || level > 3)))) add('high', n.m + 12, n.len, full ? 0.9 : 0.6);
  } else if (walk) { sing(CALL[st.bar % 8], 'riff'); sing(ANSWER[st.bar % 8], level > 2 ? 'lead' : 'soft', 0.8); }
  else if (sec === 'calm') sing(FAR[st.bar % 4], 'soft', 0.9);
  else if (sec === 'lost' && s % 4 === 0) add('soft', ch.notes[[0, 1, 2, 1][s >> 2]], 4, 0.8);
  return out;
}
/** Which part of the song belongs to this moment; `freed`: a mast has just been cut in two. */
export function sectionOf(v: TitanView | null, freed = false): Section {
  if (!v || v.state === 'intro') return 'calm';
  if (v.state === 'won') return 'win';
  if (v.state === 'lost') return 'lost';
  return freed ? 'full' : v.lurch !== null ? 'fly' : v.threats.some((t) => t.kind === 'fall' && t.stage === 'warn') ? 'fall' : 'walk';
}
/** Sixteenths from footfall to footfall, so that a giant of any pace gives a tempo between 65 and 160. */
export function footSteps(seconds: number, was: 8 | 16 | 32 = 16): 8 | 16 | 32 {
  const one = seconds / was;
  return one >= 0.09 && one <= 0.23 ? was : seconds < 1.45 ? 8 : seconds < 3.4 ? 16 : 32;
}
/** Seconds of the next sixteenth: `base`, pulled gently towards the giant when it is `err` sixteenths ahead of us (+) or behind (-). */
export const pulled = (base: number, err: number) => base / (1 + clamp(err * 0.12, -0.14, 0.14));

// ───────────────────────── warnings, pure
/** Left-right place on the screen of a point of the plate; wider than the picture, the ear is coarse. */
export function screenPan(v: TitanView, x: number, z = 0) {
  const r = (x - v.hero.x * 0.55) / (Math.max(2, 7.2 - z) * 0.87);
  return clamp(Math.sign(r) * 0.85 * Math.abs(r) ** 0.6, -0.85, 0.85);
}
/** Seconds of the game until it touches the hero where he stands, out of the same numbers as the rules; the travelling ones come after their warning. */
export function eta(z: Threat, v: TitanView): number {
  const left = z.stage === 'warn' ? z.left : 0, x = v.hero.x;
  switch (z.kind) {
    case 'wave': return left - z.z / THREAT.wave.speed;
    case 'tail': return left + (x - z.x) * (z.side === 'L' ? 1 : -1) * THREAT.tail.time / (2 * THREAT.tail.from);
    case 'flea': return z.stage === 'warn' ? left + THREAT.flea.flight : z.left;
    case 'crate': { // gathers speed, then rolls evenly
      const { speed, grip } = THREAT.crate, dir = Math.sign(z.v) || (z.x > 0 ? -1 : 1), d = Math.max(0, (x - z.x) * dir - z.size / 2 - THREAT.body), u = Math.min(speed, Math.abs(z.v)), run = (speed * speed - u * u) / 2 / grip;
      return left + (d < run ? (Math.sqrt(u * u + 2 * grip * d) - u) / grip : (speed - u) / grip + (d - run) / speed);
    }
    default: return left;
  }
}
/** Every threat by ear, k = 0..1 up to the hit: electric stairs = step, rolling wood = jump, deep ground = jump, high air = duck, small chirps = cut, groaning steel = cut. */
export function warnShape(id: ThreatId, k: number, locked: boolean, out: Shape): Shape {
  const grow = 0.3 + 0.7 * k * k; out.pan = 0;
  const set = (m: number, tone: number, cut: number, air: number, wind: number) => { out.m = m; out.tone = tone; out.cut = cut; out.air = air; out.wind = wind; };
  switch (id) {
    case 'zap': set([52, 55, 59, 62, 64, 67, 71][Math.min(6, Math.floor(k * 7))], 0.16 * grow, 900 + 1900 * k, 1900 + 1500 * k, 0.09 * grow * (1 + Math.sin(k * (locked ? 260 : 150)))); break;
    case 'crate': { const turn = 0.6 + 0.4 * Math.sin(60 * k * (0.5 + k)); set(38 + 8 * k, 0.24 * grow * turn, 400 + 400 * k, 280 * 2.8 ** k, 0.36 * grow * turn); break; }
    case 'wave': set(27 + 21 * k * k, 0.42 * grow * (0.72 + 0.28 * Math.sin(38 * k * k)), 180 + 700 * k, 120 * 4 ** k, 0.52 * grow); break;
    case 'tail': set(62 + 12 * k, 0.05 * grow, 1500, 380 * 6 ** k, 0.62 * grow); break;
    case 'flea': set(66 + 14 * k * k, 0.12 * grow, 1500 + 900 * k, 1500 + 900 * k, 0.06 * grow); break;
    // steel bends in jerks: the pitch sticks, then slips
    case 'fall': { const n = k * 9, j = Math.floor(n) + (n % 1) ** 4; set(30 + 1.7 * j, 0.34 * grow * (0.75 + 0.25 * Math.sin(n * 6.3)), 380 + 900 * k, 240 * 3 ** k, 0.26 * grow); break; }
  }
  return out;
}
/** Whose count each threat borrows from the fight: three even knocks and then the hit, some with a ratchet before. */
const COUNT: Record<ThreatId, AttackId> = { zap: 'bolt', crate: 'roll', wave: 'wave', tail: 'sweep', flea: 'claw', fall: 'charge' };

// ───────────────────────── the synth; same building blocks as ActAudio, where they are private
interface Out { dest: AudioNode; live: Set<AudioScheduledSourceNode>; music: boolean; onEmpty?: () => void }
interface Filt { type: BiquadFilterType; freq: number; to?: number; time?: number; q?: number }
interface Sound { dur: number; gain: number; attack?: number; /** seconds at full level after the attack */ hold?: number; filter?: Filt }
interface Tone extends Sound { type?: OscillatorType; freq: number; to?: number; glide?: number; detune?: number; vib?: { rate: number; depth: number } }
interface Noise extends Sound { rate?: number }
interface Held { set(s: Shape, t: number, tc?: number): void; close(fade?: number): void }
interface Epoch { nodes: GainNode[]; pump: GainNode; drums: Out; low: Out; keys: Out; lead: Out }
interface Warning { kind: ThreatId; voice: Held; /** game seconds from the first sign to the hit, and what is left of them */ total: number; eta: number; pan: number; knocks: { before: number; pip: number }[]; next: number; seen: boolean; over: boolean }

const AHEAD = 0.2, CROWD = 100, FULLHOUSE = 150, MUSIC = 0.24, LOUD = 0.8, OPEN = 7500, ONCE = 0.045;
type Fx = ThreatId | 'foot' | 'creak' | 'lock' | 'jump' | 'land' | 'dash' | 'duck' | 'step' | 'shieldOn' | 'shieldOff' | 'absorb' | 'reflect' | 'shieldBreak' | 'evade' | 'perfect'
  | 'raise' | 'catch1' | 'catch2' | 'catch3' | 'steal' | 'throw1' | 'throw2' | 'throw3' | 'mastHit' | 'loadHit' | 'mastDead' | 'slash1' | 'slash2' | 'slash3' | 'cutCrate' | 'cutFlea' | 'cutMast'
  | 'spill' | 'hurt' | 'edge' | 'heal' | 'part' | 'lurch' | 'touch' | 'won' | 'lost' | 'retry' | 'pause' | 'resume' | 'say' | 'knock';
/** [level trim from the measurements, how far the music dips (1 = not), seconds of the dip, reverb] */
const FX: Record<Fx, readonly [number, number, number, number]> = {
  zap: [1.36, 0.55, 0.2, 0.25], crate: [1, 0.7, 0.15, 0.15], wave: [1, 0.5, 0.3, 0.2], tail: [1, 0.7, 0.2, 0.2], flea: [1, 0.8, 0.1, 0.12], fall: [2.16, 0.35, 0.6, 0.3],
  foot: [1.41, 1, 0, 0.3], creak: [1.3, 0.85, 0.3, 0.3], lock: [2.99, 0.9, 0.05, 0.2], jump: [2.6, 1, 0, 0.1], land: [2.54, 1, 0, 0.1], dash: [2.43, 1, 0, 0.1], duck: [2.88, 1, 0, 0.1], step: [1, 1, 0, 0.05],
  shieldOn: [1.11, 0.85, 0.1, 0.25], shieldOff: [1.93, 1, 0, 0.2], absorb: [2.4, 0.65, 0.15, 0.2], reflect: [1.53, 0.5, 0.3, 0.35], shieldBreak: [1.35, 0.55, 0.3, 0.25], evade: [1.51, 1, 0, 0.15], perfect: [0.82, 0.45, 0.35, 0.35],
  raise: [1.64, 1, 0, 0.35], catch1: [0.75, 0.5, 0.5, 0.35], catch2: [0.99, 0.4, 0.7, 0.4], catch3: [1.02, 0.3, 1, 0.45], steal: [1.07, 0.35, 0.8, 0.4], throw1: [1.95, 0.7, 0.2, 0.25], throw2: [1.86, 0.6, 0.25, 0.3], throw3: [2, 0.45, 0.35, 0.35],
  mastHit: [1.43, 0.55, 0.3, 0.3], loadHit: [1.45, 0.35, 0.6, 0.35], mastDead: [1.58, 0.3, 1, 0.35], slash1: [2.09, 1, 0, 0.12], slash2: [1.58, 1, 0, 0.12], slash3: [1.14, 0.85, 0.1, 0.15],
  cutCrate: [2, 0.55, 0.2, 0.2], cutFlea: [1.38, 0.65, 0.2, 0.25], cutMast: [1.3, 0.2, 0.9, 0.4], spill: [1.2, 0.6, 0.3, 0.3], hurt: [1.97, 0.5, 0.3, 0.15], edge: [0.58, 0.5, 0.5, 0.2], heal: [0.73, 0.7, 0.4, 0.35],
  part: [1.06, 0.8, 0.3, 0.35], lurch: [1.64, 0.35, 0.7, 0.35], touch: [1, 0.35, 0.5, 0.3], won: [1.15, 0.6, 0.6, 0.4], lost: [0.89, 0.4, 1.2, 0.4], retry: [0.92, 0.8, 0.2, 0.2], pause: [0.81, 1, 0, 0.2], resume: [0.97, 1, 0, 0.2], say: [1.84, 1, 0, 0.12], knock: [1, 1, 0, 0.12],
};
/** Level of the held part of a warning. */
const WARN: Record<ThreatId, number> = { zap: 0.82, crate: 0.89, wave: 0.79, tail: 1.20, flea: 0.91, fall: 0.76 };
const TIMBRE: Record<ThreatId, [OscillatorType[], number[]]> = {
  zap: [['square', 'sawtooth'], [1, 1.01]], crate: [['sawtooth', 'triangle'], [1, 2.01]], wave: [['sawtooth', 'sine'], [1, 2]], tail: [['sine'], [1]], flea: [['triangle', 'square'], [1, 1.5]], fall: [['sawtooth', 'sawtooth', 'triangle'], [1, 1.41, 2.76]],
};
/** Notes over the root that the raised sword sings: alone, then one more for each lightning. */
const RAISED = [52, 59, 64, 68] as const;
type Hum = 'wind' | 'shield' | 'swell' | 'v0' | 'v1' | 'v2' | 'v3';
const VS = ['v0', 'v1', 'v2', 'v3'] as const;
const RIFFS = [['sawtooth', 1, 0.2], ['square', 0.5, 0.12], ['sawtooth', 1.005, 0.14]] as const;

export class TitanAudio {
  private ctx: BaseAudioContext | null = null;
  private offline: boolean;
  private master!: GainNode; private sfx!: GainNode; private verb!: GainNode;
  private tone!: BiquadFilterNode; private duck!: GainNode; private gate!: GainNode; private drums!: GainNode; private music!: GainNode;
  private noiseBuf!: AudioBuffer;
  private out!: AudioNode;
  private film: MediaStreamAudioDestinationNode | null = null;
  private isMuted = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private fed = 0; private view: TitanView | null = null;
  // music
  private wanted: 'titan' | null = null;
  private epoch: Epoch | null = null;
  private next = 0; private step = 0; private p = 0; private origin = 0; private begun = false; private fresh = true;
  private section: Section = 'calm'; private level = 1; private song: number = LIFT[0]; private cut = 0; private freed = false; private release = 0; private lastDur = 0.15;
  /** The giant's walk: feet put down so far, where in it the foot lands, and feet per game second as a fading sum. */
  private walk = { stride: -1, feet: 0, at: 0, off: 0, seen: 0, num: 0, den: 0 }; private foot: 8 | 16 | 32 = 16;
  private dip = { depth: 1, until: 0 }; private bed = 1; private muffled = OPEN; private raised = false;
  // held voices
  private warnings = new Map<number, Warning>();
  private held: Partial<Record<Hum, Held>> = {};
  private shape: Shape = { m: 60, tone: 0, cut: 1000, air: 1000, wind: 0, pan: 0 };
  private time = -1; private walked = 0; private side = 1; private lean = 0; private flew = false;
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
  /** Everything that is heard, as a stream for a MediaRecorder. Call it after a click, like unlock(). */
  tap(): MediaStream {
    if (!this.ctx) this.build(new AudioContext());
    if (!this.film) this.out.connect(this.film = (this.ctx as AudioContext).createMediaStreamDestination());
    return this.film.stream;
  }
  private readonly nap = () => { const c = this.ctx as AudioContext | null; if (c) void (document.hidden ? c.suspend() : c.resume()); };
  get muted() { return this.isMuted; }
  set muted(m: boolean) {
    this.isMuted = m;
    try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch { /* private mode */ }
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m ? 0 : LOUD, this.ctx.currentTime, 0.02);
    if (m) { this.hush(); this.stopMusic(0.1); }
  }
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
    lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.14; lim.connect(clip);
    this.master = gain(this.isMuted ? 0 : LOUD, lim); this.sfx = gain(1, this.master);
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = OPEN; this.tone.Q.value = 0.4; this.tone.connect(gain(MUSIC, this.master));
    this.duck = gain(1, this.tone); this.gate = gain(1, this.duck); this.music = gain(1.4, this.gate); this.drums = gain(0.8, this.gate);
    // one great open room: longer than the arena of the fight, and darker
    const hall = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.9), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let soft = 0; for (let i = 0; i < len; i++) { soft += 0.28 * (Math.random() * 2 - 1 - soft); d[i] = soft * (1 - i / len) ** 3; } }
    hall.buffer = ir; hall.connect(gain(0.55, this.master)); this.verb = gain(1, hall);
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
  private crowded(out: Out) { return this.live >= (out.music ? CROWD : FULLHOUSE); }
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
  private hold(types: readonly OscillatorType[], ratios: readonly number[], verb = 0.15, q = 2): Held {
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
  /** `to`, `over`: the sound travels to another side in so many seconds. */
  private channel(gain: number, pan: number, verb: number, at = 0, to = pan, over = 0): Out {
    const ctx = this.ctx!, g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain();
    g.gain.value = gain; p.pan.value = pan; if (over) { p.pan.setValueAtTime(pan, at); p.pan.linearRampToValueAtTime(to, at + over); }
    w.gain.value = verb; g.connect(p); p.connect(this.sfx); p.connect(w); w.connect(this.verb);
    return { dest: g, live: new Set(), music: false, onEmpty: () => { g.disconnect(); p.disconnect(); w.disconnect(); } };
  }
  /** `x`: which one of a family (combo, pip, syllables), `at` seconds from now. */
  private fx(name: Fx, pan = 0, x = 0, gain = 1, at = 0, to = pan, over = 0) {
    const t = this.ctx!.currentTime + at, was = this.last[name];
    if (was !== undefined && Math.abs(t - was) < ONCE || this.live >= FULLHOUSE) return;
    this.last[name] = t;
    const [trim, depth, seconds, verb] = FX[name], out = this.channel(trim * gain, pan, verb, t, to, over);
    this.dipTo(depth, seconds + at); this.sound(name, out, t, x);
    if (!out.live.size) out.onEmpty!();
  }
  private sound(name: Fx, out: Out, t: number, x: number) {
    const v = 0.97 + Math.random() * 0.06, key = this.song;
    const T = (o: Tone, at = 0) => this.t(out, t + at, o), N = (o: Noise, at = 0) => this.n(out, t + at, o);
    const bell = (m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m), dur, gain, attack: 0.003 }, at); T({ freq: hz(m) * 2.76, dur: dur * 0.45, gain: gain * 0.22 }, at); };
    const sweep = (from: number, to: number, dur: number, gain: number, q = 1.5, attack = 0.01, at = 0) => N({ dur, gain, attack, filter: { type: 'bandpass', freq: from * v, to: to * v, q } }, at);
    const thump = (from: number, to: number, dur: number, gain: number, at = 0) => T({ freq: from * v, to: to * v, glide: dur * 0.6, dur, gain, attack: 0.002 }, at);
    const crunch = (freq: number, dur: number, gain: number, at = 0) => N({ dur, gain, attack: 0.001, rate: 0.5 * v, filter: { type: 'lowpass', freq: freq * v, to: freq * 0.25 } }, at);
    const metal = (freqs: number[], dur: number, gain: number, cut = 2200, at = 0) => freqs.forEach((f, i) => T({ type: 'square', freq: f * v, dur: dur * (1 - i * 0.12), gain: gain * (1 - i * 0.14), attack: 0.001, filter: { type: 'lowpass', freq: cut, to: cut * 0.35 } }, at));
    const wood = (f: number, dur: number, gain: number, at = 0) => { N({ dur, gain, attack: 0.001, filter: { type: 'bandpass', freq: f * v, q: 5 } }, at); T({ type: 'triangle', freq: f * 0.5 * v, to: f * 0.36, dur, gain: gain * 0.5, attack: 0.001 }, at); };
    const glass = (n: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) T({ freq: 1300 + Math.random() * 1500, dur: 0.09 + Math.random() * 0.12, gain: gain * (1 - i / n * 0.6), attack: 0.001 }, at + i * 0.024 + Math.random() * 0.015); };
    const zap = (from: number, to: number, dur: number, gain: number, at = 0) => T({ type: 'sawtooth', freq: from * v, to: to * v, dur, gain, vib: { rate: 47, depth: 240 }, filter: { type: 'lowpass', freq: 2600, to: 800 } }, at);
    /** Thunder: a soft crack, the blow under it, the sky rolling away. */
    const thunder = (size: number, gain: number, at = 0) => { crunch(2300 - 300 * size, 0.14 + 0.06 * size, gain * 0.8, at); thump(130, 30, 0.5 + 0.35 * size, gain, at); N({ dur: 0.8 + 0.6 * size, gain: gain * 0.95, attack: 0.05, hold: 0.12 * size, rate: 0.42, filter: { type: 'lowpass', freq: 800, to: 90 } }, at + 0.03); N({ dur: 0.6 + 0.4 * size, gain: gain * 0.5, attack: 0.16, rate: 0.36, filter: { type: 'lowpass', freq: 600, to: 100 } }, at + 0.2 + 0.08 * size); };
    /** Dry wood or steel that sticks and slips: slow pulses through three resonances. */
    const creak = (from: number, to: number, dur: number, gain: number, body: number, at = 0) => { for (const [r, g] of [[1, 1], [2.1, 0.6], [3.7, 0.3]]) T({ type: 'sawtooth', freq: from * v, to: to * v, dur, gain: gain * g, attack: dur * 0.25, hold: dur * 0.4, vib: { rate: 7.3, depth: 170 }, filter: { type: 'bandpass', freq: body * r, to: body * r * 1.15, q: 7 } }, at); };
    const robot = (n: number, lift: number, slide: number, gain: number, at = 0) => {
      if (!SPOKEN) return;
      const w = VOICES.scorpion;
      for (let i = 0; i < n; i++) { const m = w.base - 5 + lift + (slide ? slide * i : [0, 4, 2, 7, -1, 5][(i * 5 + n) % 6]), a = at + i * w.syl * 1.2; for (const f of [0, w.wobble]) T({ type: 'square', freq: hz(m) + f, to: hz(m + w.bend) + f, dur: w.syl, gain: f ? gain * 0.5 : gain, filter: { type: 'lowpass', freq: 2100 } }, a); }
    };
    const brass = (ms: number[], dur: number, gain: number, at = 0, cut = 2000, attack = 0.03) => ms.forEach((m, i) => T({ type: 'sawtooth', freq: hz(m + key), detune: i * 5 - 6, dur, gain, attack, hold: dur * 0.35, filter: { type: 'lowpass', freq: 500, to: cut, time: attack + 0.1 } }, at));
    switch (name) {
      // ── what lands
      case 'zap': thunder(0.5, 0.7); zap(1300, 220, 0.24, 0.22); break;
      case 'crate': thump(190, 60, 0.18, 0.7); wood(420, 0.12, 0.8); wood(640, 0.09, 0.5, 0.07); metal([147, 233, 392], 0.25, 0.1, 1500); break;
      case 'wave': thump(140, 32, 0.55, 0.8); crunch(2000, 0.5, 0.9); metal([98, 156, 233], 0.4, 0.15, 1300); sweep(800, 260, 0.55, 0.5, 0.8, 0.05); break;
      case 'tail': sweep(2300, 220, 0.45, 1, 0.9, 0.04); thump(110, 48, 0.3, 0.45, 0.03); break;
      case 'flea': thump(320, 130, 0.12, 0.5); T({ type: 'triangle', freq: 700 * v, to: 380, dur: 0.16, gain: 0.3, vib: { rate: 28, depth: 160 } }); break;
      case 'fall': thump(120, 26, 1.2, 0.9); crunch(2200, 0.8, 0.9); metal([82, 131, 208, 330], 1.1, 0.16, 1500); metal([110, 175], 0.6, 0.12, 1300, 0.12); break;
      case 'lock': bell(83 + key, 0.2, 0.2); bell(83 + key, 0.18, 0.14, 0.07); break;
      case 'knock': break; // see knock()
      // ── the giant
      case 'foot': thump(88, 26, 0.55 + 0.6 * x, 0.9); T({ type: 'triangle', freq: 130 * v, to: 52, glide: 0.1, dur: 0.22, gain: 0.35, attack: 0.002 }); N({ dur: 0.5 + 0.9 * x, gain: 0.7, attack: 0.012, rate: 0.4, filter: { type: 'lowpass', freq: 420 + 700 * x, to: 80 } }); if (x > 0.6) { metal([73, 117], 0.7, 0.12, 700, 0.03); crunch(1300, 0.4, 0.5); } break;
      case 'creak': creak(24, 41, 0.75, 0.9, 260); creak(33, 27, 0.5, 0.5, 390, 0.55); N({ dur: 1, gain: 0.25, attack: 0.4, rate: 0.5, filter: { type: 'lowpass', freq: 200, to: 420 } }); break;
      case 'lurch': // the whole mountain jumps: spring down, then up and away
        thump(100, 25, 0.9, 0.9); crunch(1700, 0.5, 0.8); creak(20, 60, 0.7, 0.6, 220); sweep(240, 1900, 0.9, 0.7, 0.9, 0.5, 0.1); brass([40, 47, 52], 0.9, 0.16, 0.04, 1500); break;
      case 'touch': thump(120, 28, 0.9, 1); crunch(1900, 0.55, 0.9); metal([98, 147, 220], 0.6, 0.12, 1300); brass([52, 59, 64], 1, 0.13, 0.02, 2200); N({ dur: 1.4, gain: 0.35, attack: 0.03, hold: 0.2, rate: 0.4, filter: { type: 'lowpass', freq: 700, to: 90 } }, 0.05); break;
      case 'part': [64, 71, 76].forEach((m, i) => bell(m + key, 0.7, 0.24, i * 0.1)); break;
      // ── the hero moves
      case 'jump': T({ type: 'triangle', freq: 250 * v, to: 640 * v, dur: 0.2, gain: 0.3 }); sweep(500, 1900, 0.2, 0.4, 1.4, 0.03); break;
      case 'land': thump(230, 90, 0.12, 0.4); crunch(2400, 0.1, 0.6); break;
      case 'dash': sweep(500, 2400, 0.22, 0.7, 1.3, 0.06); thump(170, 90, 0.08, 0.3); break;
      case 'duck': T({ type: 'triangle', freq: 420 * v, to: 170 * v, dur: 0.18, gain: 0.3 }); sweep(1500, 350, 0.22, 0.45, 1.3, 0.02); break;
      case 'step': thump(150 + 25 * x, 80, 0.06, 0.4); N({ dur: 0.04, gain: 0.25, attack: 0.002, filter: { type: 'bandpass', freq: 1300 + 300 * x, q: 1.2 } }); break;
      // ── shield
      case 'shieldOn': [64, 71, 76].forEach((m, i) => T({ type: 'triangle', freq: hz(m + key - 5), to: hz(m + key), glide: 0.1, dur: 0.34, gain: 0.2, attack: 0.015, vib: { rate: 17, depth: 25 } }, i * 0.025)); sweep(700, 3000, 0.25, 0.25, 2, 0.08); break;
      case 'shieldOff': T({ type: 'triangle', freq: hz(71 + key), to: hz(64 + key), dur: 0.2, gain: 0.22, attack: 0.01 }); break;
      case 'absorb': thump(200, 65, 0.25, 0.7); T({ type: 'triangle', freq: hz(52 + key), dur: 0.5, gain: 0.35, attack: 0.004, vib: { rate: 21, depth: 60 } }); bell(71 + key, 0.4, 0.2); break;
      case 'reflect': thump(240, 60, 0.25, 0.7); T({ type: 'sawtooth', freq: hz(52 + key), to: hz(88 + key), dur: 0.42, gain: 0.2, attack: 0.02, filter: { type: 'lowpass', freq: 900, to: 3200 } }, 0.05); [76, 80, 83, 88].forEach((m, i) => bell(m + key, 0.6, 0.22, 0.05 + i * 0.05)); break;
      case 'shieldBreak': thump(200, 45, 0.35, 0.8); crunch(2700, 0.15, 0.6); glass(12, 0.15, 0.02); T({ type: 'triangle', freq: hz(71 + key), to: hz(50 + key), dur: 0.6, gain: 0.3, vib: { rate: 9, depth: 60 } }, 0.05); break;
      case 'evade': sweep(2200, 700, 0.24, 0.55, 2, 0.08); bell(76 + key, 0.25, 0.14, 0.06); break;
      case 'perfect': T({ type: 'triangle', freq: hz(76 + key), to: hz(52 + key), glide: 0.4, dur: 0.62, gain: 0.26, attack: 0.01, hold: 0.2 }); sweep(2700, 260, 0.45, 0.8, 1.6, 0.03); [76, 83, 88].forEach((m, i) => bell(m + key, 0.7, 0.2, i * 0.055)); break;
      // ── the sky's own lightning: each one longer, deeper and higher at once
      case 'raise': bell(76 + key, 0.7, 0.2); sweep(700, 2600, 0.5, 0.3, 2.5, 0.25); break;
      case 'catch1': case 'catch2': case 'catch3': {
        const n = Number(name[5]); thunder(n * 0.75, 0.62 + 0.1 * n); zap(700 + 200 * n, 240, 0.18, 0.1 + 0.02 * n);
        const m = [64, 71, 76][n - 1] + key; bell(m, 0.8 + 0.3 * n, 0.3, 0.05); if (n > 1) bell(m - 5, 0.8, 0.2, 0.05); if (n > 2) { bell(m + 4, 1.2, 0.2, 0.11); bell(m + 7, 1.3, 0.2, 0.17); brass([52, 59, 64, 68], 1.5, 0.1, 0.05, 2400, 0.08); } break;
      }
      case 'steal': // gold turns blue: the thunder runs backwards into the sword, then the chord opens
        N({ dur: 0.26, gain: 0.9, attack: 0.23, filter: { type: 'bandpass', freq: 300, to: 2200, q: 1 } }); thunder(1.6, 0.72, 0.22); T({ type: 'sawtooth', freq: hz(76 + key), to: hz(64 + key), glide: 0.24, dur: 0.6, gain: 0.14, attack: 0.02, vib: { rate: 19, depth: 60 }, filter: { type: 'lowpass', freq: 2200 } });
        [64, 71, 76, 80, 83].forEach((m, i) => bell(m + key, 1, 0.22, 0.24 + i * 0.045)); break;
      case 'throw1': case 'throw2': case 'throw3': {
        const n = Number(name[5]); sweep(420, 2300, 0.26 + 0.05 * n, 0.55 + 0.12 * n, 1.2, 0.08); thump(170 - 20 * n, 45, 0.2 + 0.1 * n, 0.5 + 0.12 * n); zap(500, 1000 + 250 * n, 0.3 + 0.06 * n, 0.12 + 0.03 * n, 0.02);
        for (let i = 0; i < n; i++) T({ type: 'sawtooth', freq: hz([64, 71, 76][i] + key), to: hz([64, 71, 76][i] + key + 5), dur: 0.45, gain: 0.13, attack: 0.02, filter: { type: 'lowpass', freq: 900, to: 2600 } }, i * 0.05); break;
      }
      // ── masts: big hollow steel
      case 'mastHit': thump(170, 40, 0.35 + 0.12 * x, 0.8); crunch(2300, 0.12 + 0.05 * x, 0.6); metal([110, 174, 277, 415].slice(0, 2 + Math.min(2, x)), 0.7 + 0.2 * x, 0.15, 1900); bell(comboMidi(x) - 8 + key, 0.5, 0.2); break;
      case 'loadHit': // it chokes on its own lightning
        thunder(0.8, 0.75); metal([87, 139, 220, 349], 1, 0.15, 2000); [71, 66, 69, 62].forEach((m, i) => T({ type: 'triangle', freq: hz(m + key), to: hz(m + key - 6), dur: 0.22, gain: 0.26, vib: { rate: 9, depth: 120 } }, 0.2 + i * 0.13)); for (let i = 0; i < 4; i++) zap(1100 - i * 130, 220, 0.1, 0.13, 0.08 + i * 0.09); break;
      case 'mastDead': thump(150, 30, 0.9, 0.8); crunch(2700, 0.4, 0.7); T({ type: 'sawtooth', freq: hz(59 + key), to: hz(28 + key), dur: 1.4, gain: 0.24, attack: 0.03, hold: 0.5, vib: { rate: 11, depth: 90 }, filter: { type: 'lowpass', freq: 1600, to: 220 } }, 0.1); glass(10, 0.1, 0.05); creak(30, 18, 0.9, 0.6, 210, 0.9); break;
      // ── sword
      case 'slash1': sweep(500, 2700, 0.2, 0.8, 1.6, 0.07); T({ type: 'sawtooth', freq: 130, to: 260, dur: 0.16, gain: 0.12, attack: 0.05, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'slash2': sweep(2700, 600, 0.22, 0.8, 1.6, 0.05); T({ type: 'sawtooth', freq: 280, to: 160, dur: 0.17, gain: 0.12, attack: 0.04, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'slash3': sweep(320, 3000, 0.32, 1, 1.2, 0.14); T({ type: 'sawtooth', freq: 98, to: 330, dur: 0.3, gain: 0.2, attack: 0.13, filter: { type: 'lowpass', freq: 500, to: 2000 } }); break;
      case 'cutCrate': // planks and a band of iron: crack, two halves fall apart
        N({ dur: 0.05, gain: 1, attack: 0.001, filter: { type: 'bandpass', freq: 1500 * v, q: 1 } }); wood(520, 0.13, 1); wood(330, 0.16, 0.9, 0.03); metal([392, 622, 988], 0.35, 0.1, 2600, 0.01); thump(200, 70, 0.16, 0.6); wood(450, 0.09, 0.6, 0.2); wood(290, 0.12, 0.6, 0.29); bell(comboMidi(x) - 8 + key, 0.4, 0.24, 0.02); break;
      case 'cutFlea': // a small spring that has had enough: pling, and off it goes
        T({ freq: hz(83 + key), to: hz(86 + key), dur: 0.7, gain: 0.4, attack: 0.001, vib: { rate: 15, depth: 190 } }); T({ type: 'triangle', freq: hz(71 + key), dur: 0.35, gain: 0.3, attack: 0.001, vib: { rate: 15, depth: 260 } }); T({ freq: hz(88 + key), to: hz(64 + key), dur: 0.35, gain: 0.22, attack: 0.02 }, 0.22); [0, 2].forEach((i) => bell(comboMidi(x + i) - 8 + key, 0.35, 0.2, 0.05 + i * 0.04)); thump(260, 110, 0.08, 0.4); break;
      case 'cutMast': // the blade sings, a tower comes apart, and the chord opens above it
        sweep(400, 2800, 0.16, 0.8, 1.2, 0.12); thump(150, 24, 1.7, 1, 0.07); crunch(2600, 0.7, 1, 0.07); metal([65, 104, 165, 262, 392, 587], 2, 0.13, 2300, 0.07); creak(70, 22, 1.3, 0.7, 300, 0.15); T({ type: 'sawtooth', freq: 1100 * v, to: 180, dur: 0.6, gain: 0.12, attack: 0.02, vib: { rate: 31, depth: 120 }, filter: { type: 'lowpass', freq: 2300, to: 500 } }, 0.08);
        brass([48, 55, 60, 64, 67], 1.6, 0.11, 0.2, 2400); N({ dur: 1.9, gain: 0.5, attack: 0.1, hold: 0.4, rate: 0.4, filter: { type: 'lowpass', freq: 900, to: 90 } }, 0.2); thump(110, 32, 0.6, 0.7, 0.75); break;
      // ── good and bad news
      case 'spill': zap(1200, 180, 0.4, 0.16); [76, 71, 64, 59].forEach((m, i) => bell(m + key, 0.35, 0.22, i * 0.07)); glass(6, 0.1, 0.05); break;
      case 'hurt': thump(140, 42, 0.3, 0.9); crunch(900, 0.2, 0.6); for (const d of [0, 1]) T({ type: 'triangle', freq: hz(64 + d), to: hz(52 + d), dur: 0.36, gain: 0.28, filter: { type: 'lowpass', freq: 1800, to: 500 } }, 0.02); break;
      case 'edge': // whoops... caught... and heave
        T({ freq: hz(79 + key), to: hz(59 + key), dur: 0.42, gain: 0.34, attack: 0.01, hold: 0.25, vib: { rate: 7, depth: 40 } }); thump(180, 80, 0.12, 0.7, 0.42); wood(480, 0.08, 0.6, 0.42); T({ freq: hz(59 + key), to: hz(71 + key), dur: 0.35, gain: 0.26, attack: 0.05 }, 0.62); break;
      case 'heal': [64, 68, 71, 76].forEach((m, i) => { T({ freq: hz(m + key), dur: 0.7, gain: 0.26, attack: 0.03 }, i * 0.08); bell(m + key + 12, 0.5, 0.08, i * 0.08); }); break;
      case 'won': thump(150, 36, 0.9, 0.6); brass([52, 59, 64, 68, 71], 1.8, 0.11, 0, 2500, 0.05); for (let i = 0; i < 8; i++) bell([64, 68, 71, 76, 80, 83, 88, 92][i] + key, 0.8, 0.15, 0.12 + i * 0.07); break;
      case 'lost': [64, 60, 62, 67].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.85, gain: 0.3, attack: 0.05 }, i * 0.3)); break; // warm, ends upwards: once more
      case 'retry': [64, 71, 76].forEach((m, i) => bell(m + key, 0.35, 0.3, i * 0.08)); break;
      case 'pause': [71, 64].forEach((m, i) => T({ freq: hz(m), dur: 0.28, gain: 0.3, attack: 0.008 }, i * 0.12)); break;
      case 'resume': [64, 71].forEach((m, i) => T({ freq: hz(m), dur: 0.28, gain: 0.3, attack: 0.008 }, i * 0.1)); break;
      case 'say': // x > 0: the helper, x < 0: the scorpion; as long as the sentence
        if (!SPOKEN) break; if (x < 0) robot(-x, 0, 0, 0.1); else for (let i = 0; i < x; i++) { const m = 79 + [0, 4, 2, 7, -1, 5][(i * 5 + x) % 6]; T({ type: 'triangle', freq: hz(m), to: hz(m + 3), dur: 0.065, gain: 0.16, attack: 0.008 }, i * 0.075); }
        break;
    }
  }
  /** One knock of a warning in its own material; `pip` 1..3 is the count before the hit, 0 the rest. */
  private knock(kind: ThreatId, pan: number, pip: number, at: number) {
    const t = this.ctx!.currentTime + at, out = this.channel(FX.knock[0], pan, FX.knock[3]), up = pip === 3, soft = pip ? 1 : 0.6, key = this.song;
    const T = (o: Tone) => this.t(out, t, o), N = (freq: number, q: number, dur: number, gain: number) => this.n(out, t, { dur, gain: gain * soft, attack: 0.002, filter: { type: 'bandpass', freq, q } });
    switch (kind) {
      case 'zap': T({ type: 'square', freq: hz((up ? 83 : 76) + key), dur: 0.08, gain: 0.13, vib: { rate: 60, depth: 200 }, filter: { type: 'lowpass', freq: 2600 } }); break;
      case 'crate': N(up ? 900 : 620, 4, 0.07, 1.1); T({ type: 'triangle', freq: up ? 300 : 210, to: 140, dur: 0.09, gain: 0.35 * soft }); break;
      case 'wave': T({ freq: up ? 190 : 140, to: up ? 95 : 70, dur: 0.17, gain: 0.75, attack: 0.002 }); N(500, 1, 0.06, 0.35); break;
      case 'tail': T({ freq: hz((up ? 78 : 71) + key), to: hz((up ? 83 : 74) + key), dur: 0.12, gain: 0.34, attack: 0.01 }); break;
      case 'flea': for (const d of [0, 0.045]) this.t(out, t + d, { freq: hz((up ? 88 : 83) + key), to: hz((up ? 93 : 87) + key), dur: 0.045, gain: 0.26 * soft, attack: 0.006 }); break; // chirp
      case 'fall': T({ freq: up ? 130 : 95, to: 42, dur: 0.3, gain: 0.8, attack: 0.002 }); T({ type: 'square', freq: up ? 233 : 175, dur: 0.22, gain: 0.12, filter: { type: 'lowpass', freq: 1200, to: 300 } }); N(700, 2, 0.08, 0.5); break;
    }
    if (!out.live.size) out.onEmpty!();
  }

  // ── held voices
  private endWarning(id: number, fade = 0.03) { const w = this.warnings.get(id); if (w) { if (!w.over) w.voice.close(fade); this.warnings.delete(id); if (!this.warnings.size) this.setBed(1); } }
  /** Ends what sounds only as long as the game feeds it. */
  private hush() {
    if (!this.ctx) return;
    for (const id of [...this.warnings.keys()]) this.endWarning(id);
    for (const k in this.held) this.drop(k as Hum, 0.1);
    this.setGate(false);
  }
  private drop(k: Hum, fade: number) { const h = this.held[k]; if (h) { h.close(fade); delete this.held[k]; } }

  private feedThreats(v: TitanView, t: number) {
    const late = this.offline ? 0 : Math.min(0.12, (this.ctx as AudioContext).outputLatency || 0) * v.pace;
    for (const w of this.warnings.values()) w.seen = false;
    if (v.state === 'play' && v.lurch === null) for (const z of v.threats) {
      if (z.stage === 'after') continue;
      const due = eta(z, v); let w = this.warnings.get(z.id);
      if (!w) {
        if (this.warnings.size > 3 || due < 0.08) continue;
        const total = due + (z.stage === 'warn' && z.k < 1 ? z.left * z.k / (1 - z.k) : 0);
        // two of a kind that land together count with one voice
        let twin = false; for (const o of this.warnings.values()) twin ||= o.kind === z.kind && Math.abs(o.eta - due) < 0.15;
        w = { kind: z.kind, voice: this.hold(...TIMBRE[z.kind], 0.15, z.kind === 'tail' || z.kind === 'crate' ? 1.1 : 2), total, eta: due, pan: 0, knocks: twin ? [] : knocks(COUNT[z.kind], total), next: 0, seen: true, over: false };
        while (w.next < w.knocks.length && w.knocks[w.next].before > due) w.next++;
        this.warnings.set(z.id, w); this.setBed(0.55);
      }
      w.seen = true;
      if (w.over) continue;
      w.eta = due;
      if (z.stage === 'hit' && due <= late) {
        // here it is; it goes on without us, lower and softer
        w.over = true; const s = warnShape(z.kind, 1, false, this.shape); s.m -= 7; s.tone *= 0.4 * WARN[z.kind]; s.wind *= 0.4 * WARN[z.kind]; s.air *= 0.6; s.pan = clamp(-w.pan, -0.9, 0.9); w.voice.set(s, t, 0.08); w.voice.close(z.kind === 'zap' || z.kind === 'flea' ? 0.05 : 0.35);
        if (z.kind !== 'zap' && z.kind !== 'fall') this.fx(z.kind, w.pan * 0.4); continue;
      }
      const left = Math.max(0, w.eta - late), k = clamp(1 - left / w.total);
      w.pan = z.kind === 'zap' ? screenPan(v, z.x) * 0.6 : z.kind === 'wave' ? (z.side === 'L' ? -0.5 : 0.5) * (1 - k) : z.kind === 'tail' ? screenPan(v, z.x) : z.kind === 'fall' ? screenPan(v, z.x) * 0.5 : screenPan(v, z.x, z.kind === 'flea' ? z.z : 0);
      const s = warnShape(z.kind, k, z.kind === 'zap' && z.locked, this.shape);
      if (z.kind === 'zap') s.m += this.song;
      // the flea holds its breath, then springs
      if (z.kind === 'flea') { if (z.stage === 'warn') s.tone *= 0.35 * (0.5 + 0.5 * Math.sin(k * 60)); else s.m += 7 * (1 - left / THREAT.flea.flight); }
      // the last mast hangs over him and waits: it only trembles
      if (z.kind === 'fall' && z.left <= 0) { s.tone *= 0.35 + 0.1 * Math.sin(t * 9); s.wind *= 0.4; }
      s.tone *= WARN[z.kind]; s.wind *= WARN[z.kind]; s.pan = clamp(w.pan, -0.9, 0.9); w.voice.set(s, t);
      for (; w.next < w.knocks.length && left - 0.07 * Math.max(0.3, v.pace) <= w.knocks[w.next].before; w.next++) {
        const c = w.knocks[w.next], wait = left - c.before;
        if (wait > -0.04) this.knock(z.kind, w.pan, c.pip, Math.max(0, wait) / Math.max(0.3, v.pace));
      }
    }
    for (const [id, w] of this.warnings) if (!w.seen) { if (w.over) { this.warnings.delete(id); if (!this.warnings.size) this.setBed(1); } else this.endWarning(id, 0.05); }
  }
  /** Quiet while the sword is up: the music waits behind a door. */
  private setGate(shut: boolean) {
    if (shut === this.raised) return;
    this.raised = shut; const g = this.gate.gain, t = this.ctx!.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(shut ? 0 : 1, t, shut ? 0.09 : 0.03);
    if (!shut) this.fresh = true;
  }

  /** Call once per frame. Warnings and beat follow v.time and v.stride, so `dt` is not used. */
  update(v: TitanView, _dt = 0) {
    this.fed = performance.now(); this.view = v;
    if (!this.ready()) return;
    const t = this.ctx!.currentTime, dg = this.time < 0 ? 0 : clamp(v.time - this.time, 0, 0.25), h = v.hero, play = v.state === 'play', s = this.shape; this.time = v.time;
    // the giant's walk
    const w = this.walk; let d = 2 * (v.stride - w.stride); d -= 2 * Math.round(d / 2);
    if (w.stride < 0) { w.feet = 2 * v.stride; d = 0; } else w.feet += d;
    w.stride = v.stride; w.at = t; if (dg > 0 && d >= 0 && d < 0.3) { const f = Math.exp(-dg / 1.2); w.num = w.num * f + d; w.den = w.den * f + dg; }
    // slow motion opens nothing: the sound goes under a cloud until the cut lets it out
    const muffle = play && v.pace > 0 && v.pace < 0.8 ? 1500 : v.state === 'paused' || v.state === 'lost' ? 480 : OPEN;
    if (v.pace > 0 && muffle !== this.muffled) { this.tone.frequency.cancelScheduledValues(t); this.tone.frequency.setTargetAtTime(muffle, t, muffle === 1500 ? 0.06 : 0.12); this.muffled = muffle; }
    const up = play && v.lurch === null && h.act === 'raise'; this.setGate(up);
    if (this.flew && v.lurch === null && play) { this.fx('touch'); this.freed = false; this.breakOff(0.12); }
    this.flew = v.lurch !== null;
    this.pump();
    this.feedThreats(v, t);
    // wind: always there, stronger on a slope, in flight, and when everything else holds its breath
    const gust = 0.5 + 0.3 * Math.sin(t * 0.63) + 0.2 * Math.sin(t * 1.71 + 1), fly = v.lurch === null ? 0 : Math.sin(Math.PI * clamp(v.lurch));
    if (v.state !== 'paused') { s.m = 40; s.tone = 0; s.cut = 300; s.air = 330 + 260 * gust + 500 * fly + (up ? 160 : 0); s.wind = (0.11 + 0.11 * gust) * (1 + 3 * Math.abs(v.tilt)) + (up ? 0.13 : 0) + 0.25 * fly; s.pan = 0.35 * Math.sin(t * 0.37); (this.held.wind ??= this.hold([], [], 0.3, 0.9)).set(s, t, 0.15); } else this.drop('wind', 0.4);
    // the flight to the next plate: an octave and a half up, then a moment without weight
    if (play && v.lurch !== null) { const u = clamp(v.lurch), k = Math.min(1, u / 0.82), hang = u > 0.82 ? 1 - 0.75 * (u - 0.82) / 0.18 : 1; s.m = 47 + this.song + 17 * k; s.tone = 0.16 * (0.25 + 0.75 * k * k) * hang; s.cut = 350 + 2000 * k; s.air = 400 + 1900 * k; s.wind = 0.22 * k * hang; s.pan = 0; (this.held.swell ??= this.hold(['sawtooth', 'sawtooth', 'sawtooth', 'triangle'], [1, 1.498, 2.006, 0.5], 0.5, 1)).set(s, t, 0.05); } else this.drop('swell', 0.05);
    // the held note, and one more voice for each lightning; the next one is already on its way
    const st = v.storm;
    for (let i = 0; i < 4; i++) {
      const full = i === 0 ? 1 : i <= st.held ? 1 : i === st.held + 1 && up ? 0.45 * st.next : 0, on = play && v.lurch === null && full > 0 && (up || (i > 0 && st.held > 0));
      if (!on) { this.drop(VS[i], 0.12); continue; }
      s.m = RAISED[i] + this.song; s.pan = [0, -0.35, 0.35, 0][i]; s.tone = (up ? 0.07 : 0.022) * full * (1 + 0.12 * Math.sin(t * (3 + i))); s.cut = up ? 700 + 350 * i + 700 * st.next : 900; s.air = 1500 + 400 * i; s.wind = 0;
      (this.held[VS[i]] ??= this.hold(['sawtooth', 'triangle'], [1, 2.004], 0.6)).set(s, t, 0.07);
    }
    if (play && h.shield.on) { const e = h.shield.energy, tired = e < 0.35 ? 0.5 + 0.5 * Math.sin(v.time * 34) : 1; s.m = 52 + this.song - (1 - e) * 3; s.tone = 0.05 * (0.5 + 0.5 * tired); s.cut = 500 + 700 * e; s.air = 1700; s.wind = 0.03 * tired; s.pan = 0; (this.held.shield ??= this.hold(['sawtooth', 'triangle', 'triangle'], [1, 1.5, 2.005], 0.25)).set(s, t, 0.05); } else this.drop('shield', 0.12);
    // the hull complains before it goes over, on the side that will sink
    const turn = v.coming - v.tilt;
    if (play && v.lurch === null && Math.abs(turn) > 0.05 && Math.sign(turn) !== this.lean) { this.lean = Math.sign(turn); this.creak(v.coming, turn); } else if (Math.abs(turn) < 0.02) this.lean = 0;
    if (play && h.act === 'move' && h.y < 0.05 && Math.abs(h.v) > 0.15) { this.walked += dg; if (this.walked > 0.25) { this.walked = 0; this.side = 1 - this.side; this.fx('step', this.side * 0.3 - 0.15, this.side); } } else this.walked = 0.2;
  }
  private creaked = -9;
  private creak(to: number, by: number) {
    const t = this.ctx!.currentTime; if (t - this.creaked < 1.2) return;
    this.creaked = t; this.fx('creak', Math.abs(to) > 0.03 ? 0.75 * Math.sign(to) : 0.75 * Math.sign(by), 0, 0.6 + 0.4 * clamp(Math.abs(by) / 0.2));
  }

  onEvent(e: TitanEvent, v: TitanView) {
    this.view = v;
    if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry') this.hush();
    if (!this.ready()) return;
    const mast = (m: MastId) => { const o = v.masts.find((x) => x.id === m); return o ? screenPan(v, o.x, o.z) : 0; }, sided = (s: Side) => (s === 'L' ? -0.3 : 0.3);
    switch (e.type) {
      case 'warn': break; // the view tells the same, and better
      case 'lock': this.fx('lock', this.warnings.get(e.id)?.pan ?? 0); break;
      // the crest is only born here: the foot is what is heard, and the voice of the crest goes on
      case 'strike': if (e.threat !== 'wave') { this.endWarning(e.id, 0.05); this.fx(e.threat, screenPan(v, e.x, e.z)); } break;
      case 'tilt': if (Math.abs(e.to - v.tilt) > 0.04) this.creak(e.to, e.to - v.tilt); break;
      case 'footfall': { const w = this.walk, off = frac(2 * v.stride) - w.off, d = off - Math.round(off); if (e.power < 0.9 && (w.seen < 2 || Math.abs(d) < 0.15)) { w.off = frac(w.off + d * (w.seen < 2 ? 1 : 0.2)); w.seen++; } this.fx('foot', sided(e.side), e.power, 0.4 + 0.6 * e.power); if (e.power > 0.6) this.dipTo(0.6, 0.2); break; }
      case 'dash': this.fx('dash', e.dir * 0.45); break;
      case 'evade': this.fx(e.perfect ? 'perfect' : 'evade'); break;
      case 'shield': this.fx(e.on ? 'shieldOn' : 'shieldOff'); break;
      case 'reflect': this.fx('reflect', 0, 0, 1, 0, mast(e.mast), 0.35); break;
      case 'absorb': case 'shieldBreak': case 'jump': case 'land': case 'duck': case 'raise': case 'spill': case 'heal': case 'part': case 'lurch': case 'retry': case 'pause': case 'resume': this.fx(e.type); if (e.type === 'retry') { this.freed = false; this.breakOff(0.3); } break;
      case 'catch': this.fx(`catch${e.held}`); break;
      case 'steal': this.fx('steal', mast(e.mast), 0, 1, 0, 0, 0.24); break;
      case 'throw': this.fx(`throw${e.power}`, 0, 0, 1, 0, e.to ? mast(e.to) : 0.6 * Math.cos(e.degrees * Math.PI / 180), 0.3); break;
      case 'mastHit': this.fx(e.loading ? 'loadHit' : 'mastHit', mast(e.mast), e.power, 0.8 + 0.1 * e.power); break;
      case 'mastDead': this.fx('mastDead', mast(e.mast)); this.freed = false; this.release = 0; this.breakOff(0.5); break;
      case 'slash': this.fx(`slash${e.n}`, 0.25 * Math.cos(e.degrees * Math.PI / 180)); break;
      case 'cut': {
        const pan = screenPan(v, e.x, e.z); this.endWarning(e.id, 0.04);
        if (e.what === 'mast') { this.fx('cutMast', pan * 0.5); this.freed = true; this.release = this.ctx.currentTime + 1.4; this.breakOff(0.3); } else this.fx(e.what === 'crate' ? 'cutCrate' : 'cutFlea', pan, Math.max(0, e.combo - 1)); break;
      }
      case 'hurt': this.fx(e.threat === 'edge' ? 'edge' : 'hurt', e.threat === 'edge' ? 0.7 * Math.sign(v.hero.x) : 0); break;
      case 'won': this.fx('won'); if (this.section !== 'full') this.breakOff(0.4); this.freed = false; break;
      case 'lost': this.fx('lost'); this.breakOff(); break;
      case 'say': this.say(e.who, e.text); break;
    }
  }
  private say(who: 'helper' | 'enemy', text: Text) { const n = Math.max(3, Math.min(12, Math.round(text.ro.length / 6))); this.fx('say', 0, who === 'helper' ? n : -n); }

  // ── music
  setMusic(on: 'titan' | null) {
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
    // the wet way does not go through the door, so it has its own: the hall keeps ringing when the sword goes up
    const send = (amount: number) => { const g = node(music), w = node(wet, amount * 0.3); g.connect(w); nodes.push(g, w); return g; }, out = (dest: AudioNode): Out => ({ dest, live: new Set(), music: true });
    return { nodes, pump, drums: out(drums), low: out(pump), keys: out(send(0.3)), lead: out(send(0.35)) };
  }
  /** Feet of the giant per second right now (the great cut lets the music go before the time does), and its place in the bar at time `at`, in sixteenths. */
  private pace() { const w = this.walk, r = w.den > 0.3 && w.num / w.den > 0.12 ? w.num / w.den : 1 / 2.4, p = this.ctx!.currentTime < this.release ? 1 : this.view?.pace ?? 1; return r * (p > 0 ? clamp(p, 0.2, 1.5) : 1); }
  private where(at: number) { const w = this.walk, cycle = Math.max(16, this.foot), n = cycle / this.foot; return frac((w.feet - w.off + this.pace() * (at - w.at)) / n) * cycle; }
  private free() { const v = this.view; return !v || v.state === 'won' || v.state === 'lost' || v.state === 'paused' || this.walk.den < 0.3; }
  /** Schedule the music that starts in the next `ahead` seconds. */
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return;
    const now = this.ctx!.currentTime;
    if (!this.epoch) { this.epoch = this.startMusic(); this.seat(now + Math.max(0.06, this.cut)); this.cut = 0; this.begun = false; }
    if (this.next < now - 0.3) this.seat(now + 0.03); // after a stall
    for (let i = 0; this.next < now + ahead && i < 400; i++) this.next += this.playStep(this.next);
  }
  /** Sit down on the first beat after `at` on the giant's own grid. */
  private seat(at: number) {
    this.foot = footSteps(1 / this.pace() * Math.min(1, this.view?.pace || 1), this.foot);
    const cycle = Math.max(16, this.foot), x = this.free() ? 0 : this.where(at), p = Math.ceil(x / 4 - 0.01) * 4, shift = (this.step - this.origin) % 16;
    this.next = at + (p - x) / (this.pace() * this.foot); this.p = p % cycle; this.origin += shift - this.p % 16; this.fresh = true;
  }
  private playStep(at: number): number {
    const v = this.view, e = this.epoch!, now = this.ctx!.currentTime, cycle = Math.max(16, this.foot), want = sectionOf(v, this.freed), part = v?.part ?? 0, first = !this.begun;
    if (first || (this.step % 4 === 0 && (want !== this.section || LIFT[part] !== this.song))) {
      // the great theme may start on any beat, everything else stays with the giant's bar
      this.section = want; this.begun = true; this.song = LIFT[part]; this.origin = want === 'full' || want === 'win' || want === 'lost' ? this.step : this.step - this.p % 16; this.fresh = true;
    }
    const n = this.step - this.origin, bar16 = Math.floor(n / 16), s = n % 16, win = this.section === 'win';
    if (this.freed && bar16 >= 8 && v?.lurch == null) this.freed = false;
    if (n % 8 === 0) { this.level = levelOf(v?.heat ?? 0.3, part, this.level); const g = 0.68 + 0.1 * this.level + 0.05 * part; this.music.gain.setTargetAtTime(1.4 * g, at, 0.2); this.drums.gain.setTargetAtTime(0.8 * g, at, 0.2); }
    const left = v?.lurch != null && v.lurch > 0.5 ? clamp((v.lurch - 0.5) * 2) : win && bar16 === FAREWELL - 1 ? (s + 1) / 16 : 0;
    // behind the door only the silence is written
    if (!this.raised) { for (const x of score({ section: this.section, bar: bar16, s, p: this.p, foot: this.foot, level: this.level, part, fill: left, fresh: this.fresh, air: v?.lurch != null })) this.play(x, at, e); this.fresh = false; }
    // ── how long this sixteenth is
    let dur = 1 / (this.pace() * this.foot);
    if (win) { const goal = 15 / BPM, k = clamp((n - 48) / 28); dur = this.lastDur = n < 48 ? clamp(this.lastDur, 0.1, 0.19) : this.lastDur + (goal - this.lastDur) * (k >= 1 ? 1 : 0.12 + 0.4 * k); }
    else if (!this.free()) {
      const x = this.where(at) - this.p, err = x - cycle * Math.round(x / cycle);
      if (Math.abs(err) > 3 && !this.freed && this.step % 4 === 3 && at - now < 0.4) { this.step++; this.p = (Math.round(this.where(at + dur) / 4) * 4) % cycle; this.origin = this.step - this.p % 16 - 16 * bar16; return dur; } // lost: jump to where it is
      dur = pulled(dur, err); this.lastDur = dur;
    } else this.lastDur = dur = clamp(dur, 0.09, 0.2);
    this.step++; this.p = (this.p + 1) % cycle;
    return dur;
  }
  private play(x: Note, t: number, e: Epoch) {
    const g = x.g, m = x.m + this.song, f = hz(m), d = x.len * this.lastDur, dr = e.drums, low = e.low;
    switch (x.v) {
      case 'boom': // the foot of the giant, as a drum
        this.t(dr, t, { freq: x.m ? 84 : 92, to: x.m ? 30 : 33, glide: 0.14, dur: 0.95, gain: 0.95 * g, attack: 0.003, hold: 0.06 }); this.t(dr, t, { type: 'triangle', freq: 170, to: 62, glide: 0.07, dur: 0.24, gain: 0.45 * g, attack: 0.002 }); this.n(dr, t, { dur: 0.55, gain: 0.34 * g, attack: 0.004, rate: 0.5, filter: { type: 'lowpass', freq: 900, to: 110 } });
        e.pump.gain.setTargetAtTime(0.5, t, 0.006); e.pump.gain.setTargetAtTime(1, t + 0.06, 0.1); break;
      case 'snare': this.t(dr, t, { type: 'triangle', freq: 185, to: 120, dur: 0.18, gain: 0.42 * g, attack: 0.002 }); this.n(dr, t, { dur: 0.3, gain: 0.4 * g, attack: 0.002, filter: { type: 'bandpass', freq: 1500, q: 0.6 } }); break;
      case 'taiko': case 'tom': this.t(dr, t, { freq: hz(x.m) * 1.6, to: hz(x.m), glide: 0.07, dur: 0.3, gain: 0.55 * g, attack: 0.002 }); this.n(dr, t, { dur: 0.06, gain: 0.2 * g, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'kick': this.t(dr, t, { freq: 155, to: 46, glide: 0.09, dur: 0.24, gain: 0.8 * g, attack: 0.002, hold: 0.03 }); e.pump.gain.setTargetAtTime(0.45, t, 0.005); e.pump.gain.setTargetAtTime(1, t + 0.04, 0.07); break;
      case 'hat': this.n(dr, t, { dur: 0.05, gain: 0.12 * g, attack: 0.004, filter: { type: 'bandpass', freq: 5800, q: 0.8 } }); break;
      case 'crash': this.n(dr, t, { dur: 1.7, gain: 0.2 * g, attack: 0.004, filter: { type: 'bandpass', freq: 4300, to: 2800, q: 0.5 } }); break;
      case 'bass': this.t(low, t, { type: 'triangle', freq: f, dur: d + 0.05, gain: 0.34 * g, attack: 0.012, hold: d * 0.6 }); this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: d + 0.05, gain: 0.12 * g, attack: 0.02, hold: d * 0.4, filter: { type: 'lowpass', freq: 900, to: 260, q: 1.4 } }); break;
      case 'pad': for (const detune of [-9, 9]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.3, gain: 0.03 * g, attack: Math.min(0.3, d * 0.3), hold: d * 0.65, filter: { type: 'lowpass', freq: 1300, q: 0.3 } }); break;
      case 'choir': this.t(e.lead, t, { type: 'sawtooth', freq: hz(m + 12), detune: x.m % 5 * 3 - 6, dur: d + 0.25, gain: 0.12 * g, attack: Math.min(0.3, d * 0.3), hold: d * 0.6, vib: { rate: 5.1, depth: 14 }, filter: { type: 'bandpass', freq: 600, to: 1000, time: d * 0.5, q: 1.6 } }); break;
      case 'swell': for (const detune of [-6, 7]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.12, gain: 0.085 * g, attack: d * 0.88, filter: { type: 'lowpass', freq: 160, to: 1250, time: d, q: 0.9 } }); break;
      case 'ost': this.t(e.keys, t, { type: 'sawtooth', freq: f, dur: 0.15, gain: 0.1 * g, attack: 0.008, filter: { type: 'lowpass', freq: 1900, to: 500, time: 0.12, q: 1.2 } }); break;
      case 'stab': this.t(e.keys, t, { type: 'sawtooth', freq: f, dur: d, gain: 0.08 * g, attack: 0.014, hold: d * 0.4, filter: { type: 'lowpass', freq: 600, to: 2300, time: 0.05, q: 1.1 } }); break;
      case 'lead': { // horns with wind in them
        const vib = d > 0.4 ? { rate: 4.9, depth: 12 } : undefined;
        for (const detune of [-8, 8]) this.t(e.lead, t, { type: 'sawtooth', freq: f, detune, vib, dur: d + 0.1, gain: 0.125 * g, attack: 0.035, hold: d * 0.65, filter: { type: 'lowpass', freq: 600, to: 2700, time: 0.14, q: 0.9 } });
        this.t(e.lead, t, { type: 'triangle', freq: f, dur: d + 0.1, gain: 0.12 * g, attack: 0.03, hold: d * 0.6 }); if (d > 0.5) this.n(e.lead, t, { dur: d + 0.15, gain: 0.1 * g, attack: d * 0.4, filter: { type: 'bandpass', freq: f * 2, q: 6 } }); break;
      }
      case 'second': this.t(e.lead, t, { type: 'sawtooth', freq: f, detune: -4, dur: d + 0.08, gain: 0.12 * g, attack: 0.04, hold: d * 0.6, filter: { type: 'lowpass', freq: 500, to: 1700, time: 0.14 } }); break;
      case 'high': this.t(e.keys, t, { type: 'triangle', freq: f, dur: Math.min(d, 0.7) + 0.1, gain: 0.075 * g, attack: 0.01, hold: Math.min(d, 0.7) * 0.3 }); break;
      case 'riff': for (const [type, k, l] of RIFFS) this.t(low, t, { type, freq: f * k, dur: d + 0.04, gain: l * g, attack: 0.02, hold: d * 0.5, filter: { type: 'lowpass', freq: 380, to: 1600, time: 0.1, q: 1.4 } }); break;
      case 'soft': this.t(e.lead, t, { type: 'triangle', freq: f, dur: d + 0.2, gain: 0.24 * g, attack: 0.03, hold: d * 0.4 }); break;
    }
  }
}
