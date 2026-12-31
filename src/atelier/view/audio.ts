/**
 * Sound of level 1 (docs/ATELIER.md): the song of the workshop, pure (moment -> notes), and the noises. All synthesised (src/comun/audio/synth.ts), no files, no voices.
 * The song is built like the robot: it begins with a ticking and a plucked string, and every few pieces on him bring in one instrument more. When he plays it becomes a chase of toys; when he kneels only a music box is left; with the lamps the whole band comes in.
 * What the sword does rings (the next line of a block a step higher), crystal is glass, his pieces are wood and tin, what slips squeaks.
 */
import { hz } from '../../comun/audio/level.ts';
import { clamp, Synth, type Desk, type Epoch, type Noise, type Out, type Tone } from '../../comun/audio/synth.ts';
import type { AtelierEvent, AtelierView } from '../types.ts';

const DESK: Desk = { limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 52, spare: 0.01, hall: { seconds: 1.5, bright: 0.5, decay: 4, level: 0.5 }, music: 0.34, drums: 0.8, open: 9000, crowd: { music: 48, all: 92, lead: 62 }, duck: { down: 0.01, up: 0.14, bed: 0.08 }, held: { verb: 0.12, follow: 0.016 }, wet: { keys: 0.14, lead: 0.14 }, leave: 0.4, doors: 'none', bends: true };
// ───────────────────────── the song
export type Section = 'work' | 'wild' | 'wake' | 'game' | 'heart' | 'spark' | 'light' | 'calm';
export const TEMPO: Record<Section, number> = { calm: 104, work: 112, wild: 122, wake: 112, game: 138, heart: 88, spark: 100, light: 126 };
type Lane = 'kick' | 'snap' | 'hat' | 'tick' | 'bass' | 'pad' | 'pluck' | 'box' | 'reed' | 'horn';
export interface Note { v: Lane; m: number; len: number; g: number }
const D = [38, 57, 62, 66], G = [43, 55, 59, 62], A = [33, 57, 61, 64], B = [35, 54, 59, 62], E = [40, 55, 59, 64], CH: Record<Section, number[][]> = { calm: [D, G, D, A], work: [D, G, D, A, B, G, E, A], wild: [B, G, D, A, B, G, E, A], wake: [G, A], game: [D, D, G, A, B, G, E, A], heart: [B, G, D, A], spark: [G, A], light: [D, G, B, A, D, G, A, D] };
/** Two bars each; steps of a sixteenth, null = silence. A tune that hops like somebody with one shoe too big. */
const _ = null, HOP = [[74, _, _, 78, _, _, 81, _, 78, _, 74, _, 76, _, _, _], [71, _, _, 74, _, _, 79, _, 78, _, 76, _, 74, _, _, _], [74, _, _, 78, _, _, 81, _, 83, _, 81, _, 78, _, 76, _], [76, _, _, 73, _, _, 76, _, 69, _, _, _, _, _, _, _]], TAG = [[78, _, 78, 76, _, 74, _, _, 78, _, 78, 81, _, 78, _, _], [79, _, 79, 78, _, 76, _, _, 81, _, 79, _, 78, _, 76, _], [83, _, 81, _, 79, _, 78, _, 79, _, 78, _, 76, _, 74, _], [76, _, 73, _, 76, _, 79, _, 81, _, _, _, 81, _, 79, _]], SLOW = [[78, _, _, _, _, _, 74, _, 71, _, _, _, _, _, _, _], [79, _, _, _, _, _, 74, _, 71, _, _, _, _, _, _, _], [78, _, _, _, _, _, 81, _, 74, _, _, _, _, _, _, _], [76, _, _, _, _, _, 73, _, 69, _, _, _, _, _, _, _]];
/** `layer` 0..4: how much of him is there. */
export function score(sec: Section, bar: number, s: number, layer: number): Note[] {
  const out: Note[] = [], add = (v: Lane, m = 0, len = 1, g = 1) => { out.push({ v, m, len, g }); }, list = CH[sec], ch = list[bar % list.length]!, [root, x, y, z] = ch as [number, number, number, number], beat = s % 4 === 0, eighth = s % 2 === 0, tune = (t: (number | null)[][], v: Lane, g: number, up = 0) => { const n = t[bar % 4]![s]; if (n) add(v, n + up, 2, g); };
  if (sec === 'heart' || sec === 'spark') { if (s === 0) for (const n of [x, y, z]) add('pad', n, 16, sec === 'spark' ? 1.2 : 0.8); tune(SLOW, 'box', 1); if (s % 8 === 0) add('bass', root, 7, 0.5); if (sec === 'spark') { if (eighth) add('pluck', [x, y, z, y][(s >> 1) % 4]! + 12, 1, 0.4 + s / 30); if (beat) add('kick', 0, 1, 0.5); } return out; }
  const full = sec === 'light' || sec === 'game', L = full ? 4 : sec === 'wild' ? Math.max(2, layer) : layer;
  if (eighth) add('tick', beat ? 86 : 79, 1, beat ? 0.8 : 0.5); if (s === 0 || s === 6 || s === 10) add('pluck', [y, z, x][s === 0 ? 0 : s === 6 ? 1 : 2]! , 2, 0.8); if (s === 3 || s === 13) add('pluck', x + 12, 1, 0.4);
  if (L > 0 || sec === 'calm') { if (s === 0 || s === 8 || (full && s === 14)) add('bass', s === 8 ? root + 7 : root + (s ? 12 : 0), 3, 0.85); }
  if (L > 0) { if (s === 0 || s === 8 || (full && beat)) add('kick', 0, 1, 0.85); if (s === 4 || s === 12) add('snap', 0, 1, L > 2 ? 0.9 : 0.5); }
  if (L > 1) { tune(sec === 'game' || sec === 'wild' ? TAG : HOP, 'box', 0.75); if (s % 4 === 2) add('hat', 0, 1, 0.8); }
  if (L > 2) { if (s === 0) for (const n of [x, y, z]) add('pad', n, 16, 0.8); tune(sec === 'game' ? TAG : HOP, 'reed', 0.6, -12); if (!eighth) add('hat', 0, 1, 0.35); }
  if (sec === 'light') { tune(HOP, 'horn', 0.9, -12); if (eighth) add('box', [x, y, z, y + 12][(s >> 1) % 4]! + 12, 1, 0.35); } if (sec === 'game' && s >= 12 && bar % 4 === 3) add('snap', 0, 1, 0.4 + (s - 12) * 0.15);
  return out;
}
const sectionOf = (v: AtelierView | null): Section => (!v || v.state === 'lost' ? 'calm' : v.state === 'won' ? (v.part === 2 ? 'light' : 'calm') : v.scene === 'work' ? (v.part ? 'wild' : 'work') : v.scene);

type Fx = 'swing' | 'cut' | 'clean' | 'chunk' | 'slip' | 'breath' | 'fit' | 'puff' | 'push' | 'chain' | 'oops' | 'wake' | 'throw' | 'snip' | 'bonk' | 'hurt' | 'laugh' | 'kneel' | 'raise' | 'spark' | 'light' | 'lamp' | 'boom' | 'part' | 'lost' | 'retry' | 'talk';
/** level, how far the music dips, for how long, echo */
const FX: Record<Fx, readonly [number, number, number, number]> = { swing: [1.5, 1, 0, 0.15], cut: [1.2, 0.8, 0.12, 0.35], clean: [1, 0.75, 0.2, 0.5], chunk: [0.9, 1, 0, 0.3], slip: [1, 0.8, 0.2, 0.2], breath: [1, 0.55, 0.5, 0.5], fit: [1.2, 0.75, 0.15, 0.2], puff: [0.9, 1, 0, 0.2], push: [0.9, 1, 0, 0.2], chain: [0.7, 1, 0, 0.3], oops: [1.1, 0.55, 0.5, 0.3], wake: [1.1, 0.4, 0.9, 0.4], throw: [0.9, 1, 0, 0.2], snip: [1.2, 0.8, 0.12, 0.3], bonk: [1.2, 0.5, 0.5, 0.3], hurt: [1.3, 0.45, 0.4, 0.15], laugh: [0.8, 0.9, 0.3, 0.2], kneel: [1.2, 0.4, 0.8, 0.3], raise: [0.9, 0.7, 0.4, 0.4], spark: [1.1, 0.35, 0.9, 0.5], light: [1.2, 0.6, 0.6, 0.6], lamp: [0.7, 1, 0, 0.6], boom: [0.7, 1, 0, 0.5], part: [1, 0.75, 0.3, 0.4], lost: [0.9, 0.4, 1, 0.4], retry: [1, 0.8, 0.2, 0.2], talk: [0.5, 1, 0, 0.15] };
const AHEAD = 0.12;
type Hum = 'machine' | 'spark';

export class AtelierAudio extends Synth<AtelierView, 'atelier', Hum> {
  private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private dur = 0.13; private bent = 0; private last: Partial<Record<Fx, number>> = {}; private lamps = 0; private booms = 0;
  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  protected hush() { if (!this.ctx) return; this.setBed(1); this.drop('machine', 0.1); this.drop('spark', 0.1); }

  update(v: AtelierView, _dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return; const t = this.ctx!.currentTime, play = v.state === 'play', cents = play && !v.pace ? -500 : 0; if (cents !== this.bent) { this.bend.offset.setTargetAtTime(cents, t, 0.03); this.bent = cents; }
    this.muffle(v.state === 'paused' || v.state === 'lost' ? 700 : DESK.open, t, 0.06); this.pump();
    // the machine hums; when it goes wild it rattles
    if (play && v.scene === 'work') { const wild = v.part === 1 ? 1 : 0; (this.held.machine ??= this.hold(['triangle', 'sawtooth'], [1, 2.01], { rate: 7 + 6 * wild, depth: 0.5 }, 0.1, 2)).set({ m: 38 + 5 * wild, tone: 0.03 + 0.03 * wild, cut: 420 + 300 * wild, air: 700 + 500 * wild * Math.abs(Math.sin(v.time * 12)), wind: 0.015 + 0.03 * wild, pan: 0.4 }, t, 0.05); } else this.drop('machine', 0.3);
    if (play && v.scene === 'spark' && v.hero.raise > 0) { const k = clamp(v.hero.raise); (this.held.spark ??= this.hold(['sine', 'triangle', 'sine'], [1, 1.5, 2.01], { rate: 16, depth: 0.25 }, 0.4, 3)).set({ m: 62 + 12 * k, tone: 0.09 * k, cut: 1600 + 2600 * k, air: 3200, wind: 0.07 * k, pan: 0 }, t, 0.04); } else this.drop('spark', 0.2);
    if (v.scene === 'light' && play) { const n = Math.floor(v.sceneSince / 0.2); if (n > this.lamps && n < 13) { this.lamps = n; this.fx('lamp', n); } const b = Math.floor((v.sceneSince - 1) / 0.6); if (b > this.booms) { this.booms = b; this.fx('boom', b); } } else this.lamps = this.booms = 0;
    this.setBed(v.scene === 'spark' ? 0.8 : 1);
  }
  onEvent(e: AtelierEvent, v: AtelierView) {
    if (!this.ready()) return; const at = (id: number) => { const b = v.blocks.find((x) => x.id === id) ?? v.things.find((x) => x.id === id); return b ? b.x * 0.22 : 0; };
    switch (e.type) {
      case 'slash': this.fx('swing'); break; case 'cut': this.fx(e.clean ? 'clean' : 'cut', e.nth, at(e.id)); this.fx('chunk', 0, at(e.id)); break; case 'slip': this.fx('slip', 0, at(e.id)); break; case 'done': if (e.breath) this.fx('breath'); break;
      case 'fit': this.fx('fit', Object.values(v.robot.pieces).filter((p) => p.on).length, v.robot.x * 0.15); break; case 'block': this.fx('puff', 0, 0.5); break; case 'push': this.fx('push'); break; case 'pass': this.fx('chain'); break; case 'oops': this.fx('oops', e.what === 'pot' ? 1 : 0); break;
      case 'wake': this.fx('wake'); break; case 'throw': this.fx('throw', 0, at(e.id)); break; case 'snip': this.fx('snip', e.clean ? 2 : e.marked ? 1 : 0, at(e.id)); break; case 'bonk': this.fx('bonk'); break; case 'hurt': this.fx('hurt'); break; case 'kneel': this.fx('kneel'); break; case 'raise': this.fx('raise'); break; case 'spark': this.fx('spark'); break; case 'light': this.fx('light'); break;
      case 'part': this.fx('part', e.index); break; case 'lost': this.fx('lost'); break; case 'retry': this.fx('retry'); break; case 'say': if (e.who === 'enemy') this.fx('laugh', 0, v.robot.x * 0.15); else this.fx('talk', 0, 0.4); break;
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
    const STEP = [74, 78, 81, 86];
    switch (name) {
      case 'swing': sweep(900, 3600, 0.16, 0.22); break;
      case 'cut': sweep(5200, 1500, 0.12, 0.3, 1); N({ dur: 0.05, gain: 0.32, attack: 0.001, filter: { type: 'highpass', freq: 4200 } }); bell((STEP[x - 1] ?? 86) - 1, 0.35, 0.13); break;                // a little out of tune: it was crooked
      case 'clean': sweep(6200, 1800, 0.12, 0.3, 1); N({ dur: 0.05, gain: 0.3, attack: 0.001, filter: { type: 'highpass', freq: 5000 } }); bell(STEP[x - 1] ?? 86, 0.8, 0.22); bell((STEP[x - 1] ?? 86) + 12, 0.5, 0.08, 0.03); break;
      case 'chunk': glass(6, 0.05, 0.05); thump(150, 70, 0.12, 0.2, 0.02); break; case 'slip': T({ type: 'sawtooth', freq: 1500 * v, to: 2300, glide: 0.09, dur: 0.12, gain: 0.05, filter: { type: 'bandpass', freq: 2400, q: 3 } }); bell(66, 0.12, 0.1, 0.05); break;
      case 'breath': [74, 78, 81, 86, 90].forEach((m, i) => bell(m, 0.6, 0.15, 0.05 + i * 0.055)); glass(8, 0.03, 0.2); break;
      case 'fit': wood(50 + (x % 5) * 2, 0.4); wood(57, 0.22, 0.07); boing(50 + x, 0.16, 0.05); bell(74 + [0, 2, 4, 7, 9][x % 5]!, 0.4, 0.1, 0.08); break;
      case 'puff': thump(120, 60, 0.16, 0.3); sweep(500, 1500, 0.25, 0.2, 0.8); glass(3, 0.025, 0.2); break; case 'push': sweep(400, 900, 0.3, 0.14, 1); toy([72, 76], 0.08, 0.05); break; case 'chain': for (let i = 0; i < 6; i++) T({ type: 'square', freq: (1300 + 500 * (i % 2)) * v, dur: 0.04, gain: 0.03, attack: 0.001, filter: { type: 'bandpass', freq: 2500, q: 2 } }, i * 0.13); break;
      case 'oops': if (x) { glass(5, 0.07); wood(45, 0.35); } else { boing(70, 0.2); T({ type: 'square', freq: 1700, dur: 0.05, gain: 0.05, attack: 0.001 }); } [69, 66, 62].forEach((m, i) => T({ type: 'triangle', freq: hz(m), to: hz(m - 1), dur: 0.16, gain: 0.12 }, 0.18 + i * 0.13)); break;
      case 'wake': [50, 57, 62, 66, 69, 74].forEach((m, i) => bell(m + 12, 0.7, 0.14, 0.3 + i * 0.08)); T({ type: 'sawtooth', freq: 90, to: 260, glide: 0.5, dur: 0.6, gain: 0.07, filter: { type: 'lowpass', freq: 500, to: 2200 } }); boing(55, 0.25, 0.95); break;
      case 'throw': boing(48, 0.14); sweep(350, 1100, 0.2, 0.2, 1); break; case 'snip': sweep(5200, 1600, 0.12, 0.32, 1); wood(48 + x * 4, 0.32, 0.01); if (x) bell(x > 1 ? 86 : 78, 0.5, x > 1 ? 0.2 : 0.1, 0.02); break;
      case 'bonk': thump(260, 110, 0.18, 0.4); for (const f of [523, 787, 1190]) T({ type: 'square', freq: f, dur: 0.35, gain: 0.05, attack: 0.001, filter: { type: 'lowpass', freq: 2600, to: 700 } }); [81, 78, 81, 78, 74].forEach((m, i) => bell(m, 0.2, 0.08, 0.2 + i * 0.1)); break;
      case 'hurt': thump(180, 60, 0.22, 0.5); N({ dur: 0.12, gain: 0.3, attack: 0.001, filter: { type: 'lowpass', freq: 1400, to: 300 } }); [62, 58].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.16, gain: 0.15 }, 0.06 + i * 0.1)); break;
      case 'laugh': toy([76, 79, 76, 79, 83], 0.085, 0.06); break; case 'talk': toy([84, 88, 86], 0.06, 0.03); break; case 'kneel': T({ type: 'triangle', freq: hz(62), to: hz(43), glide: 0.7, dur: 0.8, gain: 0.2 }); thump(110, 50, 0.3, 0.5, 0.65); wood(43, 0.4, 0.68); boing(62, 0.2, 1); break;
      case 'raise': sweep(700, 4200, 0.5, 0.16, 2); bell(74, 0.8, 0.12); break; case 'spark': N({ dur: 0.4, gain: 0.3, attack: 0.001, filter: { type: 'highpass', freq: 3000 } }); T({ type: 'sawtooth', freq: 300, to: 1900, glide: 0.35, dur: 0.45, gain: 0.08, filter: { type: 'lowpass', freq: 3200 } }); [74, 81, 86].forEach((m, i) => bell(m, 0.9, 0.14, i * 0.06)); break;
      case 'light': thump(90, 45, 0.6, 0.5); [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => bell(m, 1.4, 0.13, i * 0.05)); break; case 'lamp': bell(74 + [0, 4, 7, 12, 16, 19][x % 6]!, 0.7, 0.13); N({ dur: 0.03, gain: 0.1, attack: 0.001, filter: { type: 'bandpass', freq: 2500, q: 1 } }); break;
      case 'boom': thump(130, 48, 0.4, 0.34); glass(9, 0.03, 0.12); break; case 'part': [62, 66, 69, 74].forEach((m, i) => bell(m + (x ? 5 : 0), 0.5, 0.12, i * 0.07)); break; case 'lost': [66, 62, 59, 54].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.4, gain: 0.16 }, i * 0.2)); break; case 'retry': [62, 69, 74].forEach((m, i) => bell(m, 0.4, 0.15, i * 0.07)); break;
    }
  }
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return; const now = this.ctx!.currentTime; if (!this.epoch) { this.epoch = this.startMusic(); this.origin = -1; this.next = now + 0.06; this.step = 0; }
    if (this.next < now - this.dur) { const skip = Math.ceil((now + 0.02 - this.next) / this.dur); this.next += skip * this.dur; this.step += skip; } for (; this.next < now + ahead; this.next += this.dur, this.step++) this.play(this.step, this.next, this.epoch);
  }
  private play(step: number, at: number, e: Epoch) {
    const v = this.view, want = sectionOf(v); if (this.origin < 0 || (step % 4 === 0 && want !== this.section)) { this.section = want; this.origin = step; this.dur = 15 / TEMPO[want]; } let on = 0; if (v) for (const k in v.robot.pieces) if (v.robot.pieces[k as keyof typeof v.robot.pieces].on) on++;
    const n = step - this.origin; for (const x of score(this.section, Math.floor(n / 16), n % 16, Math.min(4, Math.ceil(on / 2.5)))) this.note(x, at, e);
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
