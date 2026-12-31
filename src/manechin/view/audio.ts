/**
 * Sound of level 1 (docs/MANECHIN.md): a march for a machine gone wrong, pure (moment -> notes), and the noises. All synthesised (src/comun/audio/synth.ts), no files, no voices.
 * The song begins with stamping and a bass that limps; every arm he loses takes an instrument away from him and gives one to the hero; the carousel turns it into a fairground waltz gone too fast; asleep only a music box is left, and his awakening is the feast.
 * Every danger has its own noise before it comes: the arm on the floor scrapes, the arm in the air whistles upwards, the piston hisses and ticks. What the sword does rings; his pieces are wood and tin.
 */
import { hz } from '../../comun/audio/level.ts';
import { clamp, Synth, type Desk, type Epoch, type Noise, type Out, type Tone } from '../../comun/audio/synth.ts';
import type { DummyEvent, DummyView } from '../types.ts';

const DESK: Desk = { limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 52, spare: 0.01, hall: { seconds: 1.5, bright: 0.5, decay: 4, level: 0.5 }, music: 0.34, drums: 0.8, open: 9000, crowd: { music: 48, all: 92, lead: 62 }, duck: { down: 0.01, up: 0.14, bed: 0.08 }, held: { verb: 0.12, follow: 0.016 }, wet: { keys: 0.14, lead: 0.14 }, leave: 0.4, doors: 'none', bends: true };
// ───────────────────────── the song
export type Section = 'calm' | 'warm' | 'press' | 'whirl' | 'bare' | 'sleep' | 'feast';
export const TEMPO: Record<Section, number> = { calm: 96, warm: 116, press: 126, whirl: 140, bare: 152, sleep: 80, feast: 128 };
type Lane = 'kick' | 'snap' | 'hat' | 'tick' | 'bass' | 'pad' | 'pluck' | 'box' | 'reed' | 'horn';
export interface Note { v: Lane; m: number; len: number; g: number }
const Dm = [38, 57, 62, 65], Gm = [43, 55, 58, 62], A = [33, 57, 61, 64], Bb = [34, 58, 62, 65], F = [41, 57, 60, 65], C = [36, 55, 60, 64], CH: Record<Section, number[][]> = { calm: [Dm, Gm, Dm, A], warm: [Dm, Dm, Gm, A], press: [Dm, Bb, Gm, A], whirl: [Dm, C, Bb, A], bare: [F, C, Bb, A], sleep: [F, C], feast: [F, C, Bb, C, F, C, Bb, F] };
/** Steps of a sixteenth, null = silence. A strut with one leg too short, a merry-go-round, a feast. */
const _ = null, STRUT = [[74, _, _, 74, 77, _, 76, _, 74, _, _, _, 69, _, _, _], [74, _, _, 74, 77, _, 81, _, 80, _, _, _, _, _, 81, _], [79, _, _, 79, 77, _, 74, _, 70, _, _, _, 74, _, _, _], [73, _, 76, _, 79, _, 76, _, 81, _, _, _, _, _, _, _]], TURN = [[74, _, 77, 81, _, 77, 74, _, 77, 81, _, 77, 86, _, 81, _], [72, _, 76, 79, _, 76, 72, _, 76, 79, _, 76, 84, _, 79, _], [70, _, 74, 77, _, 74, 70, _, 74, 77, _, 74, 82, _, 77, _], [69, _, 73, 76, _, 73, 79, _, 76, 81, _, 79, 85, _, 81, _]], FEAST = [[77, _, _, 81, _, _, 84, _, 81, _, 77, _, 79, _, 81, _], [79, _, _, 76, _, _, 72, _, 76, _, 79, _, 84, _, _, _], [82, _, _, 81, _, _, 77, _, 74, _, 77, _, 82, _, 81, _], [79, _, 81, _, 79, _, 76, _, 72, _, _, _, 72, _, 76, _]];
/** `layer` 0..4: how much the hero has taken off him. */
export function score(sec: Section, bar: number, s: number, layer: number): Note[] {
  const out: Note[] = [], add = (v: Lane, m = 0, len = 1, g = 1) => { out.push({ v, m, len, g }); }, list = CH[sec], [root, x, y, z] = list[bar % list.length]! as [number, number, number, number], beat = s % 4 === 0, eighth = s % 2 === 0, tune = (t: (number | null)[][], v: Lane, g: number, up = 0) => { const n = t[bar % 4]![s]; if (n) add(v, n + up, 2, g); };
  if (sec === 'sleep') { if (s % 4 === 0) add('box', [x, y, z, y][s >> 2]! + 12, 3, 0.7); if (s === 0) add('pad', x, 16, 0.6); return out; }
  const fast = sec === 'whirl' || sec === 'bare', feast = sec === 'feast', calm = sec === 'calm';
  if (beat && !calm) add('kick', 0, 1, s % 8 === 0 ? 1 : 0.7); if (s === 4 || s === 12) add('snap', 0, 1, calm ? 0.2 : 0.8); if (eighth) add('tick', beat ? 84 : 77, 1, calm ? 0.35 : 0.6);
  if (s === 0 || s === 6 || s === 8 || s === 14) add('bass', s === 6 || s === 14 ? root + 12 : s === 8 ? root + 7 : root, 2, calm ? 0.5 : 0.95); if (fast && s % 4 === 2) add('bass', root + 12, 1, 0.5);
  if (!calm && s % 4 === 2) add('hat', 0, 1, 0.8); if ((fast || layer > 2) && !eighth) add('hat', 0, 1, 0.35); if (sec === 'press' && (s === 0 || s === 10)) add('horn', root + 12, 3, 0.55);
  if (s % 8 === 2 || s % 8 === 5) add('pluck', [y, z, x][bar % 3]!, 2, 0.6); if (s === 0 && (layer > 1 || feast)) for (const n of [x, y, z]) add('pad', n, 16, 0.7);
  if (sec === 'warm' || sec === 'press') { tune(STRUT, 'reed', 0.8, -12); if (layer > 0) tune(STRUT, 'box', 0.5); } if (fast) { tune(TURN, 'box', 0.85); if (layer > 2 || sec === 'bare') tune(TURN, 'horn', 0.45, -12); } if (feast) { tune(FEAST, 'box', 0.8); tune(FEAST, 'horn', 0.9, -12); } if (calm && s === 0) add('reed', y, 6, 0.4); if (fast && bar % 4 === 3 && s >= 12) add('snap', 0, 1, 0.4 + (s - 12) * 0.15);
  return out;
}
const sectionOf = (v: DummyView | null): Section => (!v || v.state === 'lost' ? 'calm' : v.scene === 'friend' ? 'feast' : v.scene === 'stop' ? 'sleep' : v.scene === 'bare' ? 'bare' : v.state === 'won' ? 'calm' : (['warm', 'press', 'whirl'] as const)[v.part]);

type Fx = 'swing' | 'scrape' | 'rise' | 'hiss' | 'whoosh' | 'slam' | 'jump' | 'dash' | 'duck' | 'perfect' | 'jam' | 'free' | 'tear' | 'armoff' | 'junk' | 'crack' | 'stop' | 'friend' | 'hurt' | 'laugh' | 'part' | 'lost' | 'retry' | 'talk' | 'boom';
/** level, how far the music dips, for how long, echo */
const FX: Record<Fx, readonly [number, number, number, number]> = { swing: [1.4, 1, 0, 0.15], scrape: [1, 1, 0, 0.2], rise: [0.9, 1, 0, 0.3], hiss: [1, 0.9, 0.3, 0.3], whoosh: [1.5, 0.8, 0.15, 0.25], slam: [1.5, 0.4, 0.35, 0.5], jump: [0.7, 1, 0, 0.1], dash: [0.8, 1, 0, 0.1], duck: [0.5, 1, 0, 0.1], perfect: [0.8, 0.9, 0.1, 0.5], jam: [1.2, 0.6, 0.3, 0.3], free: [0.9, 1, 0, 0.2], tear: [1.4, 0.55, 0.25, 0.35], armoff: [1.3, 0.35, 0.7, 0.5], junk: [1.1, 0.8, 0.2, 0.3], crack: [1.3, 0.7, 0.12, 0.3], stop: [1.2, 0.3, 1.4, 0.4], friend: [1.1, 0.5, 0.5, 0.5], hurt: [1.3, 0.45, 0.4, 0.15], laugh: [0.8, 0.9, 0.3, 0.2], part: [1, 0.75, 0.3, 0.4], lost: [0.9, 0.4, 1, 0.4], retry: [1, 0.8, 0.2, 0.2], talk: [0.5, 1, 0, 0.15], boom: [0.7, 1, 0, 0.5] };
const AHEAD = 0.12;
type Hum = 'motor' | 'arm';

export class DummyAudio extends Synth<DummyView, 'manechin', Hum> {
  private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private dur = 0.13; private bent = 0; private last: Partial<Record<Fx, number>> = {}; private booms = 0;
  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  protected hush() { if (!this.ctx) return; this.setBed(1); this.drop('motor', 0.1); this.drop('arm', 0.1); }

  update(v: DummyView, _dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return; const t = this.ctx!.currentTime, play = v.state === 'play', cents = play && !v.pace ? -500 : 0; if (cents !== this.bent) { this.bend.offset.setTargetAtTime(cents, t, 0.03); this.bent = cents; }
    this.muffle(v.state === 'paused' || v.state === 'lost' ? 700 : DESK.open, t, 0.06); this.pump();
    // his motor: higher the faster he turns, and it dies with him
    const w = v.robot.whirl, dying = v.scene === 'stop' ? clamp(1 - v.sceneSince / 1.4) : 1; if (play && dying > 0.02 && v.scene !== 'friend') (this.held.motor ??= this.hold(['triangle', 'sawtooth'], [1, 2.01], { rate: 9, depth: 0.4 }, 0.1, 2)).set({ m: 31 + 17 * w - 14 * (1 - dying), tone: (0.035 + 0.035 * w) * dying, cut: 320 + 700 * w, air: 600 + 1500 * w, wind: (0.012 + 0.06 * w) * dying, pan: 0 }, t, 0.06); else this.drop('motor', 0.3);
    // the arm that comes: heard from its side, higher the nearer it is
    const a = play ? v.arms.find((x) => x.act === 'warn') : undefined; if (a) { const k = clamp(1 - a.left / 1.6); (this.held.arm ??= this.hold(['sawtooth', 'square'], [1, 1.5], { rate: a.ask === 'low' ? 26 : 13, depth: 0.5 }, 0.08, 2)).set({ m: a.ask === 'low' ? 33 + 5 * k : 57 + 12 * k, tone: 0.02 + 0.035 * k, cut: a.ask === 'low' ? 500 + 500 * k : 1300 + 1500 * k, air: a.ask === 'low' ? 1800 : 3600, wind: a.ask === 'low' ? 0.05 + 0.08 * k : 0.02 + 0.03 * k, pan: a.from * 0.7 * (1 - k * 0.4) }, t, 0.04); } else this.drop('arm', 0.1);
    if (v.scene === 'friend') { const b = Math.floor((v.sceneSince - 1) / 0.6); if (b > this.booms && b < 9) { this.booms = b; this.fx('boom', b); } } else this.booms = 0;
  }
  onEvent(e: DummyEvent, v: DummyView) {
    if (!this.ready()) return; const side = (id: number) => (v.arms.find((a) => a.id === id)?.from ?? 1);
    switch (e.type) {
      case 'warn': this.fx(e.ask === 'low' ? 'scrape' : e.ask === 'high' ? 'rise' : 'hiss', e.seconds, e.from * 0.6); break; case 'pass': this.fx(e.ask === 'piston' ? 'slam' : 'whoosh', e.ask === 'low' ? 0 : 1); break; case 'jump': this.fx('jump'); break; case 'dash': this.fx('dash', 0, e.dir * 0.4); break; case 'duck': this.fx('duck'); break; case 'evade': if (e.perfect) this.fx('perfect'); break;
      case 'stuck': this.fx('jam', 0, -side(e.arm) * 0.3); break; case 'free': this.fx('free'); break; case 'slash': this.fx('swing'); break; case 'tear': this.fx('tear', e.nth); if (e.last) this.fx('armoff', e.nth); break; case 'junk': this.fx('junk', e.arm); break; case 'crack': this.fx('crack', e.nth); break; case 'stop': this.fx('stop'); break; case 'friend': this.fx('friend'); break;
      case 'hurt': this.fx('hurt'); break; case 'part': this.fx('part', e.index); break; case 'lost': this.fx('lost'); break; case 'retry': this.fx('retry'); break; case 'say': this.fx(v.scene === 'friend' ? 'talk' : 'laugh'); break;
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
      case 'swing': sweep(900, 3800, 0.16, 0.24); break; case 'scrape': N({ dur: 0.35, gain: 0.14, attack: 0.03, filter: { type: 'bandpass', freq: 1500, to: 2300, q: 3 } }); clank(180, 0.05, 0.2); break; case 'rise': T({ type: 'triangle', freq: hz(57), to: hz(76), glide: 0.35, dur: 0.42, gain: 0.13 }); T({ type: 'square', freq: hz(69), dur: 0.05, gain: 0.04, attack: 0.001 }); break;
      case 'hiss': N({ dur: 0.7, gain: 0.2, attack: 0.02, filter: { type: 'highpass', freq: 3200 } }); for (let i = 0, at = 0.1; at < x - 0.1 && i < 9; i++, at += Math.max(0.09, 0.34 - i * 0.035)) T({ type: 'square', freq: 1100 + 60 * i, dur: 0.035, gain: 0.05, attack: 0.001, filter: { type: 'bandpass', freq: 2200, q: 2 } }, at); break;
      case 'whoosh': sweep(x ? 700 : 260, x ? 2600 : 1100, 0.14, 0.5, 0.9); sweep(x ? 2400 : 1000, 300, 0.26, 0.36, 0.9, 0.1); if (!x) N({ dur: 0.22, gain: 0.2, attack: 0.002, filter: { type: 'bandpass', freq: 2600, to: 1400, q: 2 } }); break;
      case 'slam': thump(150, 34, 0.6, 0.95); N({ dur: 0.3, gain: 0.5, attack: 0.001, filter: { type: 'lowpass', freq: 1900, to: 200 } }); clank(120, 0.16, 0.6, 0.01); N({ dur: 0.6, gain: 0.1, attack: 0.05, filter: { type: 'highpass', freq: 3000 } }, 0.25); break;
      case 'jump': sweep(300, 1100, 0.14, 0.16, 1.2); T({ type: 'triangle', freq: 260, to: 520, glide: 0.1, dur: 0.12, gain: 0.08 }); break; case 'dash': sweep(500, 1500, 0.14, 0.2, 1); break; case 'duck': thump(140, 80, 0.08, 0.2); break; case 'perfect': bell(86, 0.5, 0.12); bell(93, 0.5, 0.08, 0.05); break;
      case 'jam': clank(240, 0.16, 0.4); [0.08, 0.17, 0.25, 0.34].forEach((at, i) => clank(300 - i * 12, 0.05, 0.08, at)); boing(50, 0.24, 0.05); N({ dur: 0.6, gain: 0.12, attack: 0.05, filter: { type: 'highpass', freq: 2800 } }, 0.2); break;
      case 'free': boing(57, 0.2); clank(200, 0.07, 0.15, 0.1); break;
      case 'tear': sweep(5600, 1700, 0.12, 0.34, 1); wood(45, 0.6); thump(170, 60, 0.2, 0.55); N({ dur: 0.16, gain: 0.34, attack: 0.001, filter: { type: 'bandpass', freq: 900, to: 400, q: 0.7 } }); boing(62, 0.16, 0.06); bell(STEP[(x - 1) % 8]!, 0.7, 0.2, 0.01); [0.42, 0.58, 0.68].forEach((at, i) => wood(50 - i * 3, 0.2 - i * 0.05, at)); break;
      case 'armoff': thump(110, 40, 0.5, 0.6); clank(160, 0.12, 0.7); [69, 74, 77, 81].forEach((m, i) => bell(m, 0.7, 0.13, 0.08 + i * 0.07)); glass(7, 0.03, 0.2); break;
      case 'junk': boing(55 + x * 3, 0.24); clank([190, 230, 260, 210][x % 4]!, 0.1, 0.35, 0.09); wood(52, 0.3, 0.09); break; case 'crack': sweep(5400, 1700, 0.1, 0.3, 1); wood(44 + x, 0.55); thump(180, 70, 0.16, 0.5); bell(STEP[x % 8]!, 0.5, 0.18); bell(STEP[x % 8]! + 7, 0.4, 0.08, 0.03); break;
      case 'stop': T({ type: 'sawtooth', freq: 420, to: 46, glide: 1.4, dur: 1.6, gain: 0.12, filter: { type: 'lowpass', freq: 1600, to: 200 } }); thump(100, 40, 0.5, 0.6); [0.5, 0.85, 1.25].forEach((at, i) => boing(52 - i * 5, 0.14, at)); wood(38, 0.5, 1.6); break;
      case 'friend': [65, 69, 72, 77, 81, 84].forEach((m, i) => bell(m, 0.9, 0.14, 0.4 + i * 0.07)); boing(60, 0.24, 0.1); boing(67, 0.2, 0.95); break;
      case 'hurt': thump(180, 60, 0.22, 0.6); clank(150, 0.1, 0.25); N({ dur: 0.12, gain: 0.3, attack: 0.001, filter: { type: 'lowpass', freq: 1400, to: 300 } }); [62, 58].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.16, gain: 0.15 }, 0.06 + i * 0.1)); break;
      case 'laugh': toy([53, 57, 53, 57, 60], 0.09, 0.07); break; case 'talk': toy([77, 81, 84, 89], 0.08, 0.05); break; case 'part': [62, 65, 69, 74].forEach((m, i) => bell(m + x * 2, 0.5, 0.12, i * 0.07)); thump(120, 50, 0.3, 0.4); break;
      case 'lost': [65, 62, 58, 53].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.4, gain: 0.16 }, i * 0.2)); break; case 'retry': [62, 69, 74].forEach((m, i) => bell(m, 0.4, 0.15, i * 0.07)); break; case 'boom': thump(130, 48, 0.4, 0.34); glass(9, 0.03, 0.12); break;
    }
  }
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return; const now = this.ctx!.currentTime; if (!this.epoch) { this.epoch = this.startMusic(); this.origin = -1; this.next = now + 0.06; this.step = 0; }
    if (this.next < now - this.dur) { const skip = Math.ceil((now + 0.02 - this.next) / this.dur); this.next += skip * this.dur; this.step += skip; } for (; this.next < now + ahead; this.next += this.dur, this.step++) this.play(this.step, this.next, this.epoch);
  }
  private play(step: number, at: number, e: Epoch) {
    const v = this.view, want = sectionOf(v); if (this.origin < 0 || (step % 4 === 0 && want !== this.section)) { this.section = want; this.origin = step; this.dur = 15 / TEMPO[want]; }
    const n = step - this.origin; for (const x of score(this.section, Math.floor(n / 16), n % 16, v ? Math.min(4, Math.ceil(v.stats.pieces / 3)) : 0)) this.note(x, at, e);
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
