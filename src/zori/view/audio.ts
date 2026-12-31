/**
 * Sound of level 5 (docs/ZORI.md): a hunt on big drums with horns, pure (moment -> notes), and the noises. All synthesised (src/comun/audio/synth.ts), no files, no voices.
 * The song starts with drums and a bass; every plate he loses gives an instrument to the hero; on his back it gallops; before the last chain only a heartbeat is left; the free sun is the feast, in major.
 * Every danger has its own noise before it comes: the wave of fire crackles along the floor and rises, the low flight is a deep wind that falls, the ball is a breath drawn in. His wings are heard, slow and large. What the sword does rings.
 */
import { hz } from '../../comun/audio/level.ts';
import { clamp, Synth, type Desk, type Epoch, type Noise, type Out, type Tone } from '../../comun/audio/synth.ts';
import type { DawnEvent, DawnView } from '../types.ts';

const DESK: Desk = { limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 52, spare: 0.01, hall: { seconds: 1.5, bright: 0.5, decay: 4, level: 0.5 }, music: 0.34, drums: 0.8, open: 9000, crowd: { music: 48, all: 92, lead: 62 }, duck: { down: 0.01, up: 0.14, bed: 0.08 }, held: { verb: 0.12, follow: 0.016 }, wet: { keys: 0.14, lead: 0.14 }, leave: 0.4, doors: 'none', bends: true };
// ───────────────────────── the song
export type Section = 'calm' | 'first' | 'hunt' | 'ride' | 'hush' | 'feast';
export const TEMPO: Record<Section, number> = { calm: 84, first: 112, hunt: 126, ride: 138, hush: 80, feast: 126 };
type Lane = 'kick' | 'snap' | 'hat' | 'tick' | 'bass' | 'pad' | 'pluck' | 'box' | 'reed' | 'horn';
export interface Note { v: Lane; m: number; len: number; g: number }
const Dm = [38, 57, 62, 65], Gm = [43, 55, 58, 62], A = [33, 57, 61, 64], Bb = [34, 58, 62, 65], C = [36, 55, 60, 64], F = [41, 57, 60, 65], D = [38, 57, 62, 66], G = [43, 55, 59, 62], A7 = [33, 57, 61, 64], Hm = [35, 54, 59, 62], CH: Record<Section, number[][]> = { calm: [Dm, Bb, Gm, A], first: [Dm, Dm, Bb, C], hunt: [Dm, Bb, F, C], ride: [Dm, C, Bb, C, Dm, F, Gm, A], hush: [Bb, A], feast: [D, A7, Hm, G, D, A7, G, D] };
/** Steps of a sixteenth, null = silence. A call of horns, the gallop, the morning. */
const _ = null, CALL = [[62, _, _, _, 65, _, 69, _, _, _, 67, _, 65, _, 64, _], [62, _, _, _, _, _, 57, _, 62, _, _, _, _, _, _, _], [65, _, _, _, 67, _, 70, _, _, _, 69, _, 67, _, 65, _], [67, _, _, _, _, _, 64, _, 60, _, _, _, 64, _, _, _]], GALLOP = [[74, _, 74, 74, 77, _, 74, _, 81, _, _, _, 79, _, 77, _], [76, _, 76, 76, 79, _, 76, _, 84, _, _, _, 82, _, 79, _], [77, _, 77, 77, 82, _, 77, _, 86, _, _, _, 84, _, 82, _], [79, _, 79, 79, 84, _, 81, _, 79, _, 76, _, 72, _, 76, _]], FEAST = [[74, _, _, 74, 78, _, 81, _, _, _, 78, _, 81, _, 83, _], [81, _, _, _, 76, _, 73, _, 76, _, _, _, 81, _, _, _], [83, _, _, 81, 78, _, 74, _, _, _, 78, _, 81, _, 83, _], [86, _, _, 83, 79, _, 83, _, 81, _, _, _, _, _, 78, _]];
/** `layer` 0..4: how much the hero has taken off him. */
export function score(sec: Section, bar: number, s: number, layer: number): Note[] {
  const out: Note[] = [], add = (v: Lane, m = 0, len = 1, g = 1) => { out.push({ v, m, len, g }); }, list = CH[sec], [root, x, y, z] = list[bar % list.length]! as [number, number, number, number], eighth = s % 2 === 0, tune = (t: (number | null)[][], v: Lane, g: number, up = 0) => { const n = t[bar % 4]![s]; if (n) add(v, n + up, 2, g); };
  if (sec === 'calm') { if (s === 0) { add('pad', x, 16, 0.8); add('pad', z, 16, 0.6); add('bass', root, 8, 0.5); } if (s === 0 || s === 10) add('kick', 0, 1, 0.45); if (s % 8 === 4) add('box', y + 12, 3, 0.35); return out; }
  if (sec === 'hush') { if (s === 0 || s === 3) add('kick', 0, 1, s ? 0.5 : 0.9); if (s === 0) { add('pad', x, 16, 0.9); add('pad', y, 16, 0.7); } if (s % 8 === 6) add('box', z + 12, 2, 0.4); return out; }
  const ride = sec === 'ride', feast = sec === 'feast', hunt = sec === 'hunt';
  // the big drums: three and three and two
  if (s === 0 || s === 6 || s === 12) add('kick', 0, 1, s ? 0.75 : 1); if (hunt && s === 10) add('kick', 0, 1, 0.5); if (s === 4 || s === 12) add('snap', 0, 1, ride || feast ? 0.9 : 0.6); if (bar % 4 === 3 && s > 11) add('snap', 0, 1, 0.35 + (s - 12) * 0.12);
  if (ride) { if (s % 4 !== 1) add('tick', s % 4 === 0 ? 72 : 66, 1, 0.5); if (s % 4 !== 1) add('bass', s % 4 === 3 ? root + 12 : root, 1, 0.75); } else { if (eighth) add('tick', 65, 1, 0.35); if (s === 0 || s === 6 || s === 8 || s === 14) add('bass', s === 14 ? root + 7 : root, 2, 0.95); }
  if ((hunt || feast) && s % 4 === 2) add('hat', 0, 1, 0.7); if (ride && eighth) add('hat', 0, 1, s % 4 === 2 ? 0.8 : 0.3); if (s === 0) for (const n of [x, y, z]) add('pad', n, 16, feast ? 0.9 : 0.6 + 0.1 * layer); if (layer > 0 && s % 4 === 2) add('pluck', [y, z, x][(bar + (s >> 2)) % 3]! + 12, 2, 0.4 + 0.08 * layer);
  if (!feast && !ride) { if (bar % 8 > 3 || hunt) tune(CALL, 'horn', 0.75, -12); if (layer > 2) tune(CALL, 'box', 0.4, 12); } if (ride) { tune(GALLOP, 'box', 0.6); if (bar % 8 > 3) tune(GALLOP, 'horn', 0.6, -12); } if (feast) { tune(FEAST, 'box', 0.8); tune(FEAST, 'horn', 0.9, -12); }
  return out;
}
const sectionOf = (v: DawnView | null): Section => (!v || v.state === 'lost' ? 'calm' : v.scene === 'sun' || v.scene === 'friend' ? 'feast' : v.scene === 'last' ? 'hush' : v.state === 'won' ? 'calm' : (['first', 'hunt', 'ride'] as const)[v.part]);

type Fx = 'swing' | 'crackle' | 'dive' | 'draw' | 'rush' | 'jump' | 'duck' | 'evade' | 'perfect' | 'hit' | 'thief' | 'loose' | 'spit' | 'ring' | 'dizzy' | 'block' | 'jet' | 'free' | 'dawn' | 'hurt' | 'laugh' | 'roar' | 'part' | 'lost' | 'retry' | 'talk';
/** level, how far the music dips, for how long, echo */
const FX: Record<Fx, readonly [number, number, number, number]> = { swing: [1.3, 1, 0, 0.15], crackle: [1, 1, 0, 0.25], dive: [1.1, 1, 0, 0.35], draw: [1, 0.85, 0.4, 0.3], rush: [1.6, 0.55, 0.4, 0.35], jump: [0.8, 1, 0, 0.1], duck: [0.6, 1, 0, 0.1], evade: [0.9, 0.8, 0.3, 0.6], perfect: [0.8, 0.9, 0.1, 0.5], hit: [1.6, 0.3, 0.5, 0.5], thief: [1.4, 0.5, 0.3, 0.4], loose: [1, 0.8, 0.2, 0.3], spit: [1.3, 0.7, 0.2, 0.3], ring: [1.4, 0.45, 0.4, 0.5], dizzy: [1.2, 0.6, 0.4, 0.4], block: [1.3, 0.6, 0.25, 0.3], jet: [1.3, 0.55, 1.1, 0.3], free: [1.5, 0.15, 1.6, 0.7], dawn: [1.1, 0.6, 0.6, 0.6], hurt: [1.3, 0.45, 0.4, 0.15], laugh: [0.8, 0.9, 0.3, 0.2], roar: [1.4, 0.5, 1.0, 0.6], part: [1, 0.75, 0.3, 0.4], lost: [0.9, 0.4, 1, 0.4], retry: [1, 0.8, 0.2, 0.2], talk: [0.6, 1, 0, 0.15] };
const AHEAD = 0.12;
type Hum = 'wind' | 'near';

export class DawnAudio extends Synth<DawnView, 'zori', Hum> {
  private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private dur = 0.13; private bent = 0; private last: Partial<Record<Fx, number>> = {}; private flapped = 0;
  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  protected hush() { if (!this.ctx) return; this.setBed(1); this.drop('wind', 0.1); this.drop('near', 0.1); }

  update(v: DawnView, _dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return; const t = this.ctx!.currentTime, play = v.state === 'play', cents = play && !v.pace ? -500 : 0; if (cents !== this.bent) { this.bend.offset.setTargetAtTime(cents, t, 0.03); this.bent = cents; }
    this.muffle(v.state === 'paused' || v.state === 'lost' ? 700 : DESK.open, t, 0.06); this.pump();
    // the wind up here; louder on his back, and it holds its breath with the hero in a ride
    const on = v.part === 2, slow = v.ride && v.ride.struck < 0 ? 0.35 : 1; if (play) (this.held.wind ??= this.hold(['triangle', 'sine'], [1, 1.5], { rate: 0.7, depth: 0.5 }, 0.3, 2)).set({ m: 26, tone: 0.008, cut: 240, air: on ? 900 : 520, wind: (on ? 0.075 : 0.035) * slow, pan: 0 }, t, 0.12); else this.drop('wind', 0.4);
    // what comes: a crackle low on the floor that rises, or a deep wind overhead that falls; louder the nearer it is
    const d = v.dragon, l = d.ask === 'skim' || d.ask === 'over' ? d.left : 9; if (play && l < 2.4) { const k = clamp(1 - l / 2.4), low = d.ask === 'skim'; (this.held.near ??= this.hold(['sawtooth', 'square'], [1, 1.5], { rate: 11, depth: 0.45 }, 0.08, 2)).set({ m: low ? 38 + 14 * k : 45 - 14 * k, tone: 0.012 + 0.04 * k * k, cut: low ? 600 + 1500 * k : 500 - 200 * k, air: low ? 2600 + 1500 * k : 1100 - 600 * k, wind: 0.02 + 0.16 * k * k, pan: 0 }, t, 0.05); } else this.drop('near', 0.14);
    // his wings
    const beat = Math.floor(v.time / (on ? 1.6 : 0.85)); if (play && beat !== this.flapped && (on || l > 1.2)) { this.flapped = beat; const o = this.channel(on ? 0.7 : 0.45, 0, 0.3); this.n(o, t, { dur: 0.4, gain: 0.3, attack: 0.1, filter: { type: 'lowpass', freq: 420, to: 130 } }); }
  }
  onEvent(e: DawnEvent, v: DawnView) {
    if (!this.ready()) return;
    switch (e.type) {
      case 'warn': this.fx(e.ask === 'skim' ? 'crackle' : e.ask === 'over' ? 'dive' : e.ask === 'ball' || e.ask === 'jet' ? 'draw' : e.ask === 'up' ? 'crackle' : 'dive', e.ask === 'up' || e.ask === 'down' ? 1 : 0); break; case 'pass': if (e.ask === 'skim' || e.ask === 'over') this.fx('rush', e.ask === 'over' ? 1 : 0); else if (e.ask === 'jet') this.fx('jet'); break;
      case 'jump': this.fx('jump'); break; case 'duck': this.fx('duck'); break; case 'evade': this.fx('evade'); if (e.perfect) this.fx('perfect'); break; case 'slash': this.fx('swing'); break; case 'hit': this.fx(e.ask === 'up' || e.ask === 'down' ? 'thief' : 'hit', e.nth); break; case 'loose': this.fx('loose'); break;
      case 'spit': this.fx('spit'); break; case 'return': this.fx('ring'); break; case 'dizzy': this.fx('dizzy'); break; case 'stop': case 'spared': this.fx('block'); break; case 'free': this.fx('free'); break; case 'dawn': this.fx('dawn'); break; case 'hurt': this.fx('hurt'); break; case 'part': this.fx('part', e.index); if (e.index < 2) this.fx('roar'); break; case 'lost': this.fx('lost'); break; case 'retry': this.fx('retry'); break; case 'say': this.fx(v.scene === 'friend' ? 'talk' : 'laugh'); break;
    }
  }
  private fx(name: Fx, x = 0, pan = 0) {
    const t = this.ctx!.currentTime, was = this.last[name]; if ((was !== undefined && Math.abs(t - was) < 0.045) || this.live >= DESK.crowd.all) return; this.last[name] = t; const [level, depth, seconds, verb] = FX[name], out = this.channel(level, clamp(pan, -0.8, 0.8), verb); this.dipTo(depth, seconds); this.sound(name, out, t, x); if (!out.live.size) out.onEmpty?.();
  }
  private sound(name: Fx, out: Out, t: number, x: number) {
    const v = 0.97 + Math.random() * 0.06, T = (o: Tone, at = 0) => this.t(out, t + at, o), N = (o: Noise, at = 0) => this.n(out, t + at, o);
    const bell = (m: number, dur: number, gain: number, at = 0) => { T({ type: 'triangle', freq: hz(m), dur, gain, attack: 0.003, pure: true }, at); T({ freq: hz(m) * 2.76, dur: dur * 0.4, gain: gain * 0.25, pure: true }, at); };
    const glass = (n: number, gain: number, at = 0) => { for (let i = 0; i < n; i++) T({ freq: 2100 + 3600 * Math.random(), dur: 0.08 + 0.14 * Math.random(), gain: gain * (0.5 + 0.5 * Math.random()), attack: 0.001 }, at + i * 0.018 * (0.6 + Math.random())); };
    const sweep = (from: number, to: number, dur: number, gain: number, q = 1.4, at = 0) => N({ dur, gain, attack: 0.008, filter: { type: 'bandpass', freq: from * v, to: to * v, q } }, at), thump = (from: number, to: number, dur: number, gain: number, at = 0) => T({ freq: from * v, to: to * v, glide: dur * 0.55, dur, gain, attack: 0.002, hold: dur * 0.12 }, at), wood = (m: number, gain: number, at = 0) => { T({ freq: hz(m) * v, to: hz(m) * 0.94, glide: 0.04, dur: 0.09, gain, attack: 0.001 }, at); N({ dur: 0.02, gain: gain * 0.5, attack: 0.001, filter: { type: 'bandpass', freq: 1900, q: 1 } }, at); };
    const boing = (m: number, gain: number, at = 0) => T({ type: 'triangle', freq: hz(m), to: hz(m + 9), glide: 0.12, dur: 0.34, gain, vib: { rate: 15, depth: 60, to: 6 } }, at), toy = (list: number[], gap: number, gain: number) => list.forEach((m, i) => T({ type: 'square', freq: hz(m), to: hz(m + 2), glide: 0.04, dur: 0.07, gain, attack: 0.004, filter: { type: 'lowpass', freq: 2600 } }, i * gap));
    const STEP = [74, 77, 79, 81, 84, 86, 89, 91], clank = (f: number, gain: number, dur = 0.3, at = 0) => { for (const k of [1, 1.506, 2.31, 3.17]) T({ type: 'square', freq: f * k * v, dur: dur / k, gain: gain / k, attack: 0.001, filter: { type: 'lowpass', freq: 4200, to: 900 } }, at); };
    switch (name) {
      case 'swing': sweep(900, 4200, 0.17, 0.26); break; case 'crackle': for (let i = 0; i < 12; i++) N({ dur: 0.03, gain: 0.05 + 0.02 * (i % 3), attack: 0.001, filter: { type: 'bandpass', freq: 1500 + 2400 * Math.random(), q: 3 } }, i * 0.05 * (0.6 + Math.random())); T({ type: 'triangle', freq: hz(45), to: hz(57), glide: 0.4, dur: 0.5, gain: 0.13 }); if (x) clank(520, 0.05, 0.15); break;
      case 'dive': T({ type: 'triangle', freq: hz(64), to: hz(43), glide: 0.55, dur: 0.7, gain: 0.16 }); sweep(1500, 240, 0.7, 0.2, 0.9); if (x) [0, 0.07, 0.15].forEach((at) => clank(700, 0.05, 0.1, at)); break; case 'draw': N({ dur: 0.9, gain: 0.26, attack: 0.7, filter: { type: 'bandpass', freq: 300, to: 1900, q: 1.2 } }); T({ type: 'sawtooth', freq: hz(33), to: hz(45), glide: 0.9, dur: 0.95, gain: 0.08, attack: 0.5, filter: { type: 'lowpass', freq: 500, to: 1500 } }); break;
      case 'rush': thump(x ? 90 : 120, 30, 0.9, 0.9); sweep(x ? 1100 : 1700, 160, 0.9, 0.75, 0.6); N({ dur: 0.9, gain: 0.5, attack: 0.05, filter: { type: 'lowpass', freq: 900, to: 120 } }); if (!x) sweep(3600, 900, 0.5, 0.25, 0.8, 0.05); break;
      case 'jump': sweep(300, 1500, 0.2, 0.2, 1.1); T({ type: 'triangle', freq: 240, to: 620, glide: 0.13, dur: 0.16, gain: 0.1 }); break; case 'duck': thump(150, 70, 0.1, 0.24); sweep(1800, 600, 0.22, 0.14, 1); break; case 'evade': T({ freq: hz(74), to: hz(62), glide: 0.5, dur: 0.7, gain: 0.12, attack: 0.02 }); N({ dur: 0.55, gain: 0.12, attack: 0.01, filter: { type: 'bandpass', freq: 3200, to: 500, q: 1.4 } }); break; case 'perfect': bell(86, 0.6, 0.12); bell(93, 0.6, 0.08, 0.05); break;
      case 'hit': sweep(6000, 1500, 0.16, 0.42, 0.9); thump(190, 36, 0.6, 0.95); clank(210, 0.2, 0.7); clank(330, 0.12, 0.5, 0.03); N({ dur: 0.35, gain: 0.45, attack: 0.001, filter: { type: 'lowpass', freq: 3400, to: 260 } }); bell(STEP[(x - 1) % 8]!, 1.1, 0.24, 0.01); bell(STEP[(x - 1) % 8]! + 7, 0.9, 0.12, 0.05); glass(10, 0.045, 0.1); T({ type: 'sawtooth', freq: 190, to: 120, glide: 0.5, dur: 0.6, gain: 0.1, vib: { rate: 24, depth: 90, to: 10 }, filter: { type: 'lowpass', freq: 900 } }, 0.12); break;
      case 'thief': sweep(5600, 1700, 0.13, 0.36, 1); thump(170, 60, 0.25, 0.6); [0, 0.05, 0.11, 0.18].forEach((at, i) => clank(640 - i * 60, 0.08, 0.16, at)); bell(STEP[(x - 1) % 8]!, 0.8, 0.2, 0.01); boing(74, 0.16, 0.1); break; case 'loose': clank(230, 0.12, 0.4); boing(50, 0.2, 0.1); break;
      case 'spit': thump(120, 50, 0.35, 0.7); sweep(900, 300, 0.4, 0.4, 0.8); break; case 'ring': bell(81, 1.1, 0.26); bell(88, 0.9, 0.16, 0.02); clank(900, 0.05, 0.4); thump(200, 80, 0.2, 0.5); sweep(700, 3400, 0.4, 0.3, 1, 0.03); break;
      case 'dizzy': thump(140, 40, 0.5, 0.8); clank(170, 0.14, 0.5); [79, 84, 79, 84, 79].forEach((m, i) => T({ freq: hz(m), dur: 0.16, gain: 0.06 }, 0.2 + i * 0.14)); boing(45, 0.24, 0.1); break; case 'block': thump(150, 60, 0.3, 0.7); N({ dur: 0.4, gain: 0.35, attack: 0.001, filter: { type: 'lowpass', freq: 2200, to: 300 } }); bell(69, 0.4, 0.12); break; case 'jet': N({ dur: 1.2, gain: 0.5, attack: 0.04, filter: { type: 'bandpass', freq: 700, to: 480, q: 0.6 } }); T({ type: 'sawtooth', freq: 62, dur: 1.15, gain: 0.14, attack: 0.05, filter: { type: 'lowpass', freq: 420 } }); break;
      case 'free': sweep(6400, 1400, 0.2, 0.4, 0.9); clank(300, 0.2, 1.0); clank(220, 0.18, 1.2, 0.05); thump(110, 30, 1.1, 1); for (let i = 0; i < 9; i++) clank(520 + 60 * (i % 4), 0.06, 0.2, 0.1 + i * 0.06); [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => bell(m, 1.8, 0.16, 0.35 + i * 0.09)); glass(16, 0.04, 0.2); break; case 'dawn': [74, 78, 81, 86, 90].forEach((m, i) => bell(m, 1.4, 0.13, i * 0.08)); break;
      case 'roar': T({ type: 'sawtooth', freq: 74, to: 128, glide: 0.35, dur: 1.2, gain: 0.26, attack: 0.08, vib: { rate: 31, depth: 160, to: 60 }, filter: { type: 'lowpass', freq: 500, to: 1300, q: 2 } }, 0.35); T({ type: 'square', freq: 111, to: 70, glide: 0.9, dur: 1.2, gain: 0.08, attack: 0.1, vib: { rate: 23, depth: 120, to: 60 }, filter: { type: 'lowpass', freq: 900 } }, 0.4); N({ dur: 1.2, gain: 0.3, attack: 0.15, filter: { type: 'bandpass', freq: 420, to: 800, q: 0.8 } }, 0.35); break;
      case 'hurt': thump(180, 60, 0.22, 0.6); clank(150, 0.1, 0.25); N({ dur: 0.12, gain: 0.3, attack: 0.001, filter: { type: 'lowpass', freq: 1400, to: 300 } }); [62, 58].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.16, gain: 0.15 }, 0.06 + i * 0.1)); break;
      case 'laugh': toy([53, 57, 53, 57, 60], 0.09, 0.07); break; case 'talk': toy([77, 81, 84, 89], 0.08, 0.05); break; case 'part': [62, 65, 69, 74].forEach((m, i) => bell(m + x * 2, 0.5, 0.12, i * 0.07)); thump(120, 50, 0.3, 0.4); break;
      case 'lost': [65, 62, 58, 53].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.4, gain: 0.16 }, i * 0.2)); break; case 'retry': [62, 69, 74].forEach((m, i) => bell(m, 0.4, 0.15, i * 0.07)); break;
    }
  }
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return; const now = this.ctx!.currentTime; if (!this.epoch) { this.epoch = this.startMusic(); this.origin = -1; this.next = now + 0.06; this.step = 0; }
    if (this.next < now - this.dur) { const skip = Math.ceil((now + 0.02 - this.next) / this.dur); this.next += skip * this.dur; this.step += skip; } for (; this.next < now + ahead; this.next += this.dur, this.step++) this.play(this.step, this.next, this.epoch);
  }
  private play(step: number, at: number, e: Epoch) {
    const v = this.view, want = sectionOf(v); if (this.origin < 0 || (step % 4 === 0 && want !== this.section)) { this.section = want; this.origin = step; this.dur = 15 / TEMPO[want]; }
    const n = step - this.origin; for (const x of score(this.section, Math.floor(n / 16), n % 16, v ? Math.min(4, Math.ceil(v.dragon.plates / 2.5)) : 0)) this.note(x, at, e);
  }
  private note({ v, m, len, g }: Note, t: number, e: Epoch) {
    const { drums: dr, low, keys, lead } = e, d = len * this.dur, f = hz(m);
    switch (v) {
      case 'kick': this.t(dr, t, { freq: 150, to: 50, glide: 0.08, dur: 0.2, gain: 0.7 * g, attack: 0.002, hold: 0.03 }); break; case 'snap': this.n(dr, t, { dur: 0.09, gain: 0.32 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1900, q: 0.9 } }); this.t(dr, t, { freq: 420, to: 260, dur: 0.05, gain: 0.2 * g }); break; case 'hat': this.n(dr, t, { dur: 0.04, gain: 0.14 * g, attack: 0.002, filter: { type: 'highpass', freq: 7200 } }); break;
      case 'tick': this.t(dr, t, { freq: f, to: f * 0.8, glide: 0.02, dur: 0.035, gain: 0.13 * g, attack: 0.001 }); break; case 'bass': this.t(low, t, { type: 'triangle', freq: f, dur: d, gain: 0.36 * g, attack: 0.005, hold: d * 0.4 }); this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: Math.min(d, 0.3), gain: 0.1 * g, attack: 0.004, filter: { type: 'lowpass', freq: 1100, to: 300, q: 1.5 } }); break;
      case 'pad': for (const detune of [-8, 8]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.2, gain: 0.028 * g, attack: 0.25, hold: d * 0.6, filter: { type: 'lowpass', freq: 1300, q: 0.3 } }); break; case 'pluck': this.t(keys, t, { type: 'triangle', freq: f, dur: 0.28, gain: 0.2 * g, attack: 0.002 }); this.t(keys, t, { type: 'square', freq: f * 2, dur: 0.07, gain: 0.04 * g, attack: 0.001, filter: { type: 'lowpass', freq: 3000 } }); break;
      case 'box': this.t(lead, t, { freq: f * 2, dur: 0.55, gain: 0.1 * g, attack: 0.002 }); this.t(lead, t, { type: 'triangle', freq: f, dur: 0.4, gain: 0.11 * g, attack: 0.002 }); break; case 'reed': this.t(lead, t, { type: 'square', freq: f, dur: d, gain: 0.07 * g, attack: 0.012, hold: d * 0.5, filter: { type: 'lowpass', freq: 1500, q: 1 } }); break; case 'horn': this.t(lead, t, { type: 'sawtooth', freq: f, dur: d + 0.12, gain: 0.12 * g, attack: 0.03, hold: d * 0.6, filter: { type: 'lowpass', freq: 700, to: 1700, time: 0.08, q: 0.8 } }); break;
    }
  }
}
