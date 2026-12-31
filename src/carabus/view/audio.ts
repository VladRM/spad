/**
 * Sound of the fight at the gate (docs/CARABUS.md): a march for a tuba with too much self-confidence, pure (moment -> notes), and the noises. All synthesised (src/comun/audio/synth.ts), no files, no voices.
 * Round one struts, round two stamps, round three is a gallop that has lost its armour; in the broken gate only a music box is left, then the feast of the city.
 * Every attack has its own noise before it comes: horns in the paving scrape, horns in the air whistle upwards, a run paws and snorts, a stone cracks out of the ground. He is iron: he rings like a pot, the gate answers with wood. The last bounce behind one's back is only heard.
 */
import { hz } from '../../comun/audio/level.ts';
import { clamp, Synth, type Desk, type Epoch, type Noise, type Out, type Tone } from '../../comun/audio/synth.ts';
import type { BeetleEvent, BeetleView } from '../types.ts';

const DESK: Desk = { limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 52, spare: 0.01, hall: { seconds: 1.5, bright: 0.5, decay: 4, level: 0.5 }, music: 0.34, drums: 0.8, open: 9000, crowd: { music: 48, all: 92, lead: 62 }, duck: { down: 0.01, up: 0.14, bed: 0.08 }, held: { verb: 0.12, follow: 0.016 }, wet: { keys: 0.14, lead: 0.14 }, leave: 0.4, doors: 'none', bends: true };
// ───────────────────────── the song
export type Section = 'calm' | 'strut' | 'angry' | 'gallop' | 'box' | 'feast';
export const TEMPO: Record<Section, number> = { calm: 92, strut: 114, angry: 132, gallop: 158, box: 84, feast: 132 };
type Lane = 'kick' | 'snap' | 'hat' | 'tick' | 'bass' | 'pad' | 'pluck' | 'box' | 'reed' | 'horn' | 'tuba';
export interface Note { v: Lane; m: number; len: number; g: number }
const Gm = [31, 55, 58, 62], Cm = [36, 55, 60, 63], D7 = [38, 54, 57, 60], Eb = [39, 55, 58, 63], G = [43, 55, 59, 62], C = [36, 55, 60, 64], D = [38, 54, 57, 62], Em = [40, 55, 59, 64], CH: Record<Section, number[][]> = { calm: [Gm, Cm], strut: [Gm, Gm, Cm, D7], angry: [Gm, Eb, Cm, D7], gallop: [Gm, D7, Gm, D7, Cm, Gm, D7, Gm], box: [G, C], feast: [G, C, D, G, Em, C, D, G] };
/** Steps of a sixteenth, null = silence. A tuba that struts, a stamp, a gallop, a feast. */
const _ = null, STRUT = [[55, _, _, 55, 58, _, 55, _, 62, _, _, _, 58, _, _, _], [55, _, _, 55, 58, _, 62, _, 67, _, _, _, 66, _, 67, _], [63, _, _, 63, 60, _, 63, _, 67, _, _, _, 63, _, 60, _], [62, _, 61, _, 62, _, 57, _, 54, _, _, _, 50, _, _, _]], GALLOP = [[67, _, 67, 67, 70, _, 67, _, 74, _, 70, _, 67, _, 70, _], [66, _, 66, 66, 69, _, 66, _, 74, _, 72, _, 69, _, 66, _], [67, _, 67, 67, 70, _, 74, _, 79, _, 74, _, 70, _, 67, _], [66, _, 69, _, 72, _, 74, _, 67, _, _, _, 67, _, _, _]], FEAST = [[74, _, _, 71, 74, _, 79, _, _, _, 78, _, 79, _, 74, _], [76, _, _, 72, 76, _, 79, _, _, _, 76, _, 74, _, 72, _], [74, _, _, 78, _, _, 81, _, 78, _, 74, _, 72, _, 69, _], [71, _, 74, _, 79, _, 83, _, 79, _, _, _, 79, _, _, _]];
/** `bare` 0..1: how much of his armour is off; the more, the more the hero's bells join in. */
export function score(sec: Section, bar: number, s: number, bare: number): Note[] {
  const out: Note[] = [], add = (v: Lane, m = 0, len = 1, g = 1) => { out.push({ v, m, len, g }); }, list = CH[sec], [root, x, y, z] = list[bar % list.length]! as [number, number, number, number], tune = (t: (number | null)[][], v: Lane, g: number, up = 0) => { const n = t[bar % 4]![s]; if (n) add(v, n + up, 2, g); };
  if (sec === 'box') { if (s % 4 === 0) add('box', [x, z, y, z][s >> 2]! + 12, 3, 0.7); if (s === 0) add('pad', x, 16, 0.6); return out; }
  const calm = sec === 'calm', gallop = sec === 'gallop', feast = sec === 'feast', angry = sec === 'angry'; if (calm) { if (s === 0) { add('bass', root + 12, 6, 0.4); add('pad', x, 16, 0.7); add('pad', z, 16, 0.6); } if (s % 8 === 4) add('pluck', y, 2, 0.35); return out; }
  if (s % 8 === 0) { add('kick', 0, 1, 1); add('bass', root < 36 ? root + 12 : root, 3, 1); add('tuba', root < 36 ? root + 12 : root, 3, 1); } if (s % 8 === 4) { add('snap', 0, 1, 0.8); add('tuba', (root < 36 ? root + 12 : root) - 5, 3, 0.8); }
  if (s % 4 === 2) for (const n of [x, y, z]) add('pluck', n, 1, 0.4); if (s % 4 === 2) add('hat', 0, 1, 0.8); if ((gallop || angry) && s % 4 === 3) add('snap', 0, 1, 0.24); if (gallop && s % 2) add('hat', 0, 1, 0.35); if (angry && (s === 0 || s === 3 || s === 6)) add('horn', root + 24, 2, 0.5); if (angry && s % 4 === 0) add('kick', 0, 1, 0.7);
  if (sec === 'strut' || angry) { tune(STRUT, 'reed', 0.95, -12); if (angry) tune(STRUT, 'horn', 0.45); if (bare > 0.2) tune(STRUT, 'box', 0.4, 12); } if (gallop) { tune(GALLOP, 'box', 0.75); tune(GALLOP, 'reed', 0.6, -12); } if (feast) { tune(FEAST, 'box', 0.8); tune(FEAST, 'horn', 0.9, -12); if (s === 0) for (const n of [x, y, z]) add('pad', n, 16, 0.7); } if (bar % 4 === 3 && s >= 12) add('snap', 0, 1, 0.3 + (s - 12) * 0.14);
  return out;
}
const sectionOf = (v: BeetleView | null): Section => (!v || v.state === 'lost' ? 'calm' : v.scene === 'friend' ? 'feast' : v.scene === 'finale' ? 'box' : v.state === 'won' ? 'calm' : v.scene === 'intro' && v.round === 0 && v.sceneSince < 1.2 ? 'calm' : (['strut', 'angry', 'gallop'] as const)[v.round]);

type Fx = 'swing' | 'scrape' | 'rise' | 'paw' | 'pluck' | 'throw' | 'run' | 'whoosh' | 'rush' | 'bounce' | 'crash' | 'burst' | 'jump' | 'dash' | 'duck' | 'shield' | 'reflect' | 'stopped' | 'bonk' | 'perfect' | 'jam' | 'dizzy' | 'free' | 'hit' | 'plate' | 'shed' | 'crack' | 'friend' | 'gift' | 'hurt' | 'laugh' | 'land' | 'round' | 'lost' | 'retry' | 'talk' | 'boom';
/** level, how far the music dips, for how long, echo */
const FX: Record<Fx, readonly [number, number, number, number]> = { swing: [1.4, 1, 0, 0.15], scrape: [1.1, 1, 0, 0.2], rise: [0.9, 1, 0, 0.3], paw: [1.1, 0.8, 0.5, 0.2], pluck: [1.3, 0.7, 0.3, 0.3], throw: [1.1, 0.8, 0.15, 0.2], run: [1.2, 0.7, 0.4, 0.2], whoosh: [1.5, 0.8, 0.15, 0.25], rush: [1.6, 0.45, 0.35, 0.25], bounce: [1.5, 0.35, 0.3, 0.7], crash: [1.7, 0.2, 0.6, 0.6], burst: [1.9, 0.1, 1.5, 0.7], jump: [0.7, 1, 0, 0.1], dash: [0.8, 1, 0, 0.1], duck: [0.5, 1, 0, 0.1], shield: [0.6, 1, 0, 0.3], reflect: [1.4, 0.4, 0.3, 0.5], stopped: [1.1, 0.7, 0.2, 0.3], bonk: [1.4, 0.4, 0.4, 0.4], perfect: [0.8, 0.9, 0.1, 0.5], jam: [1.3, 0.5, 0.3, 0.3], dizzy: [1, 0.7, 0.4, 0.4], free: [0.9, 1, 0, 0.2], hit: [1.4, 0.55, 0.25, 0.35], plate: [1.1, 0.8, 0.3, 0.4], shed: [0.9, 0.9, 0.2, 0.3], crack: [1.3, 0.7, 0.12, 0.3], friend: [1.1, 0.5, 0.5, 0.5], gift: [1.1, 0.5, 0.7, 0.5], hurt: [1.3, 0.45, 0.4, 0.15], laugh: [0.8, 0.9, 0.3, 0.2], land: [1.6, 0.3, 0.8, 0.5], round: [1, 0.75, 0.3, 0.4], lost: [0.9, 0.4, 1, 0.4], retry: [1, 0.8, 0.2, 0.2], talk: [0.5, 1, 0, 0.15], boom: [0.7, 1, 0, 0.5] };
const AHEAD = 0.12;
type Hum = 'horns' | 'ball';

export class BeetleAudio extends Synth<BeetleView, 'carabus', Hum> {
  private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private dur = 0.13; private bent = 0; private last: Partial<Record<Fx, number>> = {}; private booms = 0;
  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  protected hush() { if (!this.ctx) return; this.setBed(1); this.drop('horns', 0.1); this.drop('ball', 0.1); }

  update(v: BeetleView, _dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return; const t = this.ctx!.currentTime, play = v.state === 'play', cents = play && !v.pace ? -500 : 0; if (cents !== this.bent) { this.bend.offset.setTargetAtTime(cents, t, 0.03); this.bent = cents; }
    this.muffle(v.state === 'paused' || v.state === 'lost' ? 700 : DESK.open, t, 0.06); this.pump();
    const b = v.beetle, sweep = play && b.act === 'warn' && (b.ask === 'low' || b.ask === 'high'), low = b.ask === 'low';
    // the horns that wind up: heard from their side, higher the nearer they are
    if (sweep) { const k = clamp(1 - b.left / 1.5); (this.held.horns ??= this.hold(['sawtooth', 'square'], [1, 1.5], { rate: low ? 26 : 13, depth: 0.5 }, 0.08, 2)).set({ m: low ? 33 + 5 * k : 57 + 12 * k, tone: 0.02 + 0.035 * k, cut: low ? 500 + 500 * k : 1300 + 1500 * k, air: low ? 1800 : 3600, wind: low ? 0.05 + 0.09 * k : 0.02 + 0.03 * k, pan: b.from * 0.6 * (1 - k * 0.4) }, t, 0.04); } else this.drop('horns', 0.1);
    // the gallop, and the ball that comes back through the air
    const run = play && (b.act === 'charge' || b.act === 'away'), fly = play && b.act === 'fly'; if (run || fly) (this.held.ball ??= this.hold(['triangle', 'sawtooth'], [1, 2.01], { rate: 11, depth: 0.6 }, 0.06, 2)).set({ m: fly ? 64 - 22 * clamp(b.since / 0.55) : 30 + 9 * clamp(b.since / 0.5), tone: 0.09, cut: fly ? 1500 : 500, air: fly ? 2400 : 700, wind: 0.13, pan: clamp(b.x / 7, -0.7, 0.7) }, t, 0.04); else this.drop('ball', 0.08);
    if (v.scene === 'friend') { const n = Math.floor((v.sceneSince - 0.8) / 0.55); if (n > this.booms && n < 10) { this.booms = n; this.fx('boom', n); } } else this.booms = 0;
  }
  onEvent(e: BeetleEvent, v: BeetleView) {
    if (!this.ready()) return; const b = v.beetle;
    switch (e.type) {
      case 'landing': this.fx('land'); break; case 'round': if (e.index) this.fx('round', e.index); break; case 'warn': if (e.ask !== 'stone') this.fx(e.ask === 'low' ? 'scrape' : e.ask === 'high' ? 'rise' : 'paw', e.seconds, e.ask === 'charge' ? 0 : e.from * 0.6); break; case 'pluck': this.fx('pluck'); break; case 'throw': this.fx('throw'); break; case 'run': this.fx('run'); break;
      case 'pass': if (e.ask !== 'stone') this.fx(e.ask === 'charge' ? 'rush' : 'whoosh', e.ask === 'low' ? 0 : 1, e.ask === 'charge' ? b.past * 0.5 : 0); break; case 'jump': this.fx('jump'); break; case 'dash': this.fx('dash', 0, e.dir * 0.4); break; case 'duck': this.fx('duck'); break; case 'shield': if (e.on) this.fx('shield'); break; case 'evade': if (e.perfect) this.fx('perfect'); break;
      case 'reflect': this.fx('reflect'); if (e.perfect) this.fx('perfect'); break; case 'stop': this.fx('stopped'); break; case 'bonk': this.fx('bonk'); break; case 'bounce': this.fx('bounce', 0, b.past * 0.6); break; case 'crash': this.fx(e.final ? 'burst' : 'crash', e.nth); break; case 'jam': this.fx('jam'); break; case 'dizzy': this.fx('dizzy'); break; case 'free': this.fx('free'); break;
      case 'slash': this.fx('swing'); break; case 'hit': this.fx('hit', e.nth); if (e.last) this.fx('plate', e.nth); break; case 'shed': this.fx('shed'); break; case 'crack': this.fx('crack', e.nth); break; case 'beaten': this.fx('round', 2); break; case 'friend': this.fx('friend'); break; case 'gift': this.fx('gift'); break;
      case 'hurt': this.fx('hurt'); break; case 'lost': this.fx('lost'); break; case 'retry': this.fx('retry'); break; case 'say': this.fx(v.scene === 'friend' ? 'talk' : 'laugh'); break;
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
      case 'swing': sweep(900, 3800, 0.16, 0.24); break; case 'scrape': N({ dur: 0.45, gain: 0.18, attack: 0.03, filter: { type: 'bandpass', freq: 1200, to: 2300, q: 3 } }); clank(150, 0.05, 0.2); break; case 'rise': T({ type: 'triangle', freq: hz(57), to: hz(76), glide: 0.35, dur: 0.42, gain: 0.13 }); T({ type: 'square', freq: hz(69), dur: 0.05, gain: 0.04, attack: 0.001 }); break;
      case 'paw': for (let at = 0; at < x - 0.55; at += 0.37) { thump(120, 60, 0.12, 0.42, at); N({ dur: 0.16, gain: 0.13, attack: 0.01, filter: { type: 'bandpass', freq: 900, to: 500, q: 1 } }, at + 0.03); } for (const at of [0.2, 0.75]) N({ dur: 0.3, gain: 0.15, attack: 0.04, filter: { type: 'bandpass', freq: 2300, to: 900, q: 1.2 } }, at); break;
      case 'pluck': thump(90, 40, 0.35, 0.7); for (let i = 0; i < 5; i++) N({ dur: 0.05, gain: 0.3, attack: 0.001, filter: { type: 'bandpass', freq: 700 + 260 * i, q: 1.4 } }, i * 0.035); boing(43, 0.14, 0.12); break; case 'throw': sweep(300, 1500, 0.2, 0.42, 1); T({ type: 'triangle', freq: hz(74), to: hz(60), glide: 0.5, dur: 0.55, gain: 0.08 }, 0.05); break;
      case 'run': for (let i = 0; i < 7; i++) thump(110, 50, 0.1, 0.35 + 0.07 * i, i * 0.075); T({ type: 'sawtooth', freq: hz(43), to: hz(50), glide: 0.4, dur: 0.5, gain: 0.09, filter: { type: 'lowpass', freq: 900 } }); break;
      case 'whoosh': sweep(x ? 700 : 260, x ? 2600 : 1100, 0.14, 0.5, 0.9); sweep(x ? 2400 : 1000, 300, 0.26, 0.36, 0.9, 0.1); if (!x) N({ dur: 0.26, gain: 0.26, attack: 0.002, filter: { type: 'bandpass', freq: 2600, to: 1200, q: 2 } }); break; case 'rush': sweep(200, 1500, 0.12, 0.7, 0.8); sweep(1500, 160, 0.4, 0.55, 0.8, 0.1); thump(90, 40, 0.4, 0.6); break;
      case 'bounce': clank(98, 0.24, 1.0); thump(120, 45, 0.4, 0.8); boing(48, 0.3, 0.03); break;
      case 'crash': thump(130, 32, 0.8, 1); clank(108, 0.2, 0.9); for (let i = 0; i < 6; i++) wood(36 + i * 3, 0.5 - i * 0.06, i * 0.04); N({ dur: 0.4, gain: 0.5, attack: 0.001, filter: { type: 'lowpass', freq: 2200, to: 200 } }); [0.4, 0.62, 0.78].forEach((at, i) => boing(57 - i * 4, 0.12, at)); break;
      case 'burst': thump(150, 26, 1.4, 1); thump(80, 30, 0.9, 0.8, 0.12); clank(90, 0.24, 1.3); N({ dur: 1.1, gain: 0.6, attack: 0.001, filter: { type: 'lowpass', freq: 3200, to: 160 } }); for (let i = 0; i < 16; i++) wood(33 + Math.random() * 24, 0.45 * (1 - i / 20), 0.05 + i * 0.075 * (0.7 + 0.6 * Math.random())); [67, 71, 74, 79].forEach((m, i) => bell(m, 1.2, 0.12, 0.7 + i * 0.08)); break;
      case 'jump': sweep(300, 1100, 0.14, 0.16, 1.2); T({ type: 'triangle', freq: 260, to: 520, glide: 0.1, dur: 0.12, gain: 0.08 }); break; case 'dash': sweep(500, 1500, 0.14, 0.2, 1); break; case 'duck': thump(140, 80, 0.08, 0.2); break; case 'perfect': bell(86, 0.5, 0.12); bell(93, 0.5, 0.08, 0.05); break;
      case 'shield': T({ type: 'triangle', freq: hz(74), to: hz(86), glide: 0.12, dur: 0.3, gain: 0.12 }); glass(4, 0.02); break; case 'reflect': bell(79, 0.9, 0.24); bell(86, 0.8, 0.16, 0.03); bell(91, 0.7, 0.1, 0.06); glass(9, 0.04, 0.02); thump(200, 90, 0.18, 0.5); sweep(700, 4200, 0.25, 0.3, 1); break; case 'stopped': bell(67, 0.4, 0.16); thump(160, 70, 0.18, 0.5); for (let i = 0; i < 5; i++) wood(48 - i * 2, 0.24, 0.06 + i * 0.05); break;
      case 'bonk': clank(196, 0.22, 0.9); thump(210, 80, 0.2, 0.6); boing(55, 0.26, 0.04); for (let i = 0; i < 4; i++) wood(50 - i * 3, 0.2, 0.2 + i * 0.09); break; case 'jam': thump(120, 48, 0.3, 0.7); clank(170, 0.14, 0.5); N({ dur: 0.18, gain: 0.34, attack: 0.001, filter: { type: 'bandpass', freq: 1100, to: 500, q: 1 } }); boing(50, 0.26, 0.08); boing(47, 0.16, 0.3); break; case 'dizzy': thump(100, 45, 0.3, 0.55, 0.1); [79, 76, 81, 77].forEach((m, i) => T({ freq: hz(m), dur: 0.3, gain: 0.07, vib: { rate: 9, depth: 60, to: 20 } }, 0.2 + i * 0.13)); break;
      case 'free': boing(57, 0.2); clank(200, 0.07, 0.15, 0.1); break;
      case 'hit': sweep(5600, 1700, 0.12, 0.34, 1); clank(220 + 12 * (x % 6), 0.18, 0.45); thump(170, 60, 0.2, 0.55); bell(STEP[(x - 1) % 8]!, 0.7, 0.2, 0.01); break; case 'plate': thump(110, 40, 0.4, 0.5); [0.5, 0.68, 0.79, 0.86].forEach((at, i) => clank(300 - 14 * i, 0.09 - 0.018 * i, 0.3, at)); [67, 70, 74, 79].forEach((m, i) => bell(m, 0.7, 0.12, 0.08 + i * 0.07)); break; case 'shed': boing(52, 0.2); clank(260, 0.09, 0.3, 0.35); clank(240, 0.06, 0.3, 0.52); break;
      case 'crack': sweep(5400, 1700, 0.1, 0.3, 1); clank(180 + 14 * x, 0.14, 0.3); thump(180, 70, 0.16, 0.5); bell(STEP[x % 8]!, 0.5, 0.18); bell(STEP[x % 8]! + 7, 0.4, 0.08, 0.03); break;
      case 'friend': [67, 71, 74, 79, 83, 86].forEach((m, i) => bell(m, 0.9, 0.14, 0.2 + i * 0.07)); boing(55, 0.24, 0.1); break; case 'gift': [79, 83, 86, 91, 95].forEach((m, i) => bell(m, 1.1, 0.15, i * 0.06)); glass(12, 0.035, 0.1); boing(67, 0.2, 0.05); break;
      case 'hurt': thump(180, 60, 0.22, 0.6); clank(150, 0.1, 0.25); N({ dur: 0.12, gain: 0.3, attack: 0.001, filter: { type: 'lowpass', freq: 1400, to: 300 } }); [62, 58].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.16, gain: 0.15 }, 0.06 + i * 0.1)); break; case 'land': thump(140, 30, 0.9, 1); N({ dur: 0.7, gain: 0.45, attack: 0.001, filter: { type: 'lowpass', freq: 2400, to: 160 } }); glass(8, 0.03, 0.05); boing(62, 0.3, 0.12); boing(69, 0.2, 0.3); clank(180, 0.14, 0.6, 0.78); break;
      case 'laugh': toy([43, 47, 43, 47, 50], 0.1, 0.09); break; case 'talk': toy([55, 59, 62, 67], 0.09, 0.06); break; case 'round': [55, 58, 62, 67].forEach((m, i) => bell(m + 12 + x * 2, 0.5, 0.12, i * 0.07)); thump(120, 50, 0.3, 0.4); break;
      case 'lost': [67, 63, 60, 55].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.4, gain: 0.16 }, i * 0.2)); break; case 'retry': [62, 67, 74].forEach((m, i) => bell(m, 0.4, 0.15, i * 0.07)); break; case 'boom': thump(130, 48, 0.4, 0.34); glass(9, 0.03, 0.12); break;
    }
  }
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return; const now = this.ctx!.currentTime; if (!this.epoch) { this.epoch = this.startMusic(); this.origin = -1; this.next = now + 0.06; this.step = 0; }
    if (this.next < now - this.dur) { const skip = Math.ceil((now + 0.02 - this.next) / this.dur); this.next += skip * this.dur; this.step += skip; } for (; this.next < now + ahead; this.next += this.dur, this.step++) this.play(this.step, this.next, this.epoch);
  }
  private play(step: number, at: number, e: Epoch) {
    const v = this.view, want = sectionOf(v); if (this.origin < 0 || (step % 4 === 0 && want !== this.section)) { this.section = want; this.origin = step; this.dur = 15 / TEMPO[want]; }
    const n = step - this.origin; for (const x of score(this.section, Math.floor(n / 16), n % 16, v ? v.beetle.off / 15 : 0)) this.note(x, at, e);
  }
  private note({ v, m, len, g }: Note, t: number, e: Epoch) {
    const { drums: dr, low, keys, lead } = e, d = len * this.dur, f = hz(m);
    switch (v) {
      case 'kick': this.t(dr, t, { freq: 150, to: 50, glide: 0.08, dur: 0.2, gain: 0.7 * g, attack: 0.002, hold: 0.03 }); break; case 'snap': this.n(dr, t, { dur: 0.09, gain: 0.32 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1900, q: 0.9 } }); this.t(dr, t, { freq: 420, to: 260, dur: 0.05, gain: 0.2 * g }); break; case 'hat': this.n(dr, t, { dur: 0.04, gain: 0.14 * g, attack: 0.002, filter: { type: 'highpass', freq: 7200 } }); break;
      case 'tuba': this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: d * 0.8, gain: 0.13 * g, attack: 0.02, hold: d * 0.4, filter: { type: 'lowpass', freq: 380, to: 900, time: 0.06, q: 1.2 } }); break;
      case 'tick': this.t(dr, t, { freq: f, to: f * 0.8, glide: 0.02, dur: 0.035, gain: 0.13 * g, attack: 0.001 }); break; case 'bass': this.t(low, t, { type: 'triangle', freq: f, dur: d, gain: 0.36 * g, attack: 0.005, hold: d * 0.4 }); this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: Math.min(d, 0.3), gain: 0.1 * g, attack: 0.004, filter: { type: 'lowpass', freq: 1100, to: 300, q: 1.5 } }); break;
      case 'pad': for (const detune of [-8, 8]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.2, gain: 0.028 * g, attack: 0.25, hold: d * 0.6, filter: { type: 'lowpass', freq: 1300, q: 0.3 } }); break; case 'pluck': this.t(keys, t, { type: 'triangle', freq: f, dur: 0.28, gain: 0.2 * g, attack: 0.002 }); this.t(keys, t, { type: 'square', freq: f * 2, dur: 0.07, gain: 0.04 * g, attack: 0.001, filter: { type: 'lowpass', freq: 3000 } }); break;
      case 'box': this.t(lead, t, { freq: f * 2, dur: 0.55, gain: 0.1 * g, attack: 0.002 }); this.t(lead, t, { type: 'triangle', freq: f, dur: 0.4, gain: 0.11 * g, attack: 0.002 }); break; case 'reed': this.t(lead, t, { type: 'square', freq: f, dur: d, gain: 0.07 * g, attack: 0.012, hold: d * 0.5, filter: { type: 'lowpass', freq: 1500, q: 1 } }); break; case 'horn': this.t(lead, t, { type: 'sawtooth', freq: f, dur: d + 0.12, gain: 0.12 * g, attack: 0.03, hold: d * 0.6, filter: { type: 'lowpass', freq: 700, to: 1700, time: 0.08, q: 0.8 } }); break;
    }
  }
}
