/**
 * Sound of the dance duel: the street band (song.ts) hung on the beat of the rules (conductor.ts), and every noise on the bridge. All synthesised, no files, no voices.
 * The right move plays the melody that the band has left out: early on its beat, late at once. In STAI everything is cut in the middle of the note.
 */
import { hz } from '../../comun/audio/level.ts';
import { clamp, Synth, type Desk, type Noise, type Out, type Tone } from '../../comun/audio/synth.ts';
import type { DanceEvent, DanceView, Move, Seg } from '../types.ts';
import { Conductor } from './conductor.ts';
import { cell, chordAt, drum, LIFT, score, silent, type Lane, type Note } from './song.ts';

/** A stone bridge in the open: dry and near, with a short echo from the valley. */
const DESK: Desk = {
  limiter: { threshold: -9, ratio: 12, attack: 0.003, release: 0.12 }, floor: 48, spare: 0.01, hall: { seconds: 1.5, bright: 0.45, decay: 4.5, level: 0.5 },
  music: 0.42, drums: 0.85, open: 9500, crowd: { music: 60, all: 104, lead: 80 }, duck: { down: 0.012, up: 0.14, bed: 0.08 }, held: { verb: 0.15, follow: 0.02 }, wet: { keys: 0.16, lead: 0.22 }, leave: 0.4, doors: 'none', bends: false,
};
const AHEAD = 0.2;
type Hum = 'raise' | 'shield' | 'eyes';
export class DanceAudio extends Synth<DanceView, 'dance', Hum> {
  private readonly cond = new Conductor(); private quiet = false; private state = ''; private seen: Seg | null = null;
  private readonly shape = { m: 60, tone: 0, cut: 1000, air: 1000, wind: 0, pan: 0 };
  constructor(ctx?: BaseAudioContext) { super(DESK, ctx); }
  protected hush() { for (const k of ['raise', 'shield', 'eyes'] as const) this.drop(k, 0.1); }

  /** Call once per picture. */
  update(v: DanceView, _dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return; const t = this.ctx!.currentTime, play = v.state === 'play';
    if (v.state !== this.state) { this.state = v.state; if (!play) { this.cond.stop(t); this.stopMusic(v.state === 'won' ? 1.2 : 0.12); this.hush(); } }
    if (!play) return;
    const n = v.next; this.cond.feed(t, v.beat, v.bpm, n && n.bpm !== v.bpm ? { beat: n.at, bpm: n.bpm } : null); this.seen = v.seg;
    // the cut: whatever still rings is choked at once
    const q = silent(v.seg, v.beat); if (q && !this.quiet) this.stopMusic(0.05); this.quiet = q; this.held3(v, t); this.pump();
  }
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready() || !this.cond.on || !this.view || this.view.state !== 'play' || performance.now() - this.fed > 400) return; const v = this.view, t = this.ctx!.currentTime, late = this.late();
    this.cond.due(t + ahead + late, (step, at) => { const s = v.next && step / 4 >= v.next.at ? v.next : v.seg; if (step / 4 >= s.at + s.len) return; const all = score(s, step, v.pos); if (!all.length) return; const e = this.epoch ??= this.startMusic(), d = 15 / s.bpm, up = LIFT[s.part]; for (const n of all) this.note(e, n, Math.max(t, at - late + (n.at ?? 0) * d), d, up); });
  }

  // ── the band
  private note(e: NonNullable<typeof this.epoch>, n: Note, t: number, d: number, up: number) { const L = LANE[n.v], out = L === 'd' ? e.drums : L === 'l' ? e.low : L === 'k' ? e.keys : e.lead; this.play(out, n, t, d, up); }
  private play(out: Out, { v, m, len, g }: Note, t: number, d: number, up: number) {
    const dur = len * d, f = hz(m + up), T = (o: Tone, at = 0) => this.t(out, t + at, o), N = (o: Noise, at = 0) => this.n(out, t + at, o);
    switch (v) {
      case 'kick': T({ freq: 128, to: 46, glide: 0.07, dur: 0.22, gain: 0.85 * g, attack: 0.002 }); N({ dur: 0.02, gain: 0.22 * g, attack: 0.001, filter: { type: 'lowpass', freq: 2400 } }); break;
      case 'snare': N({ dur: 0.13, gain: 0.42 * g, attack: 0.001, filter: { type: 'bandpass', freq: 2100, q: 0.7 } }); T({ type: 'triangle', freq: 215, to: 160, dur: 0.09, gain: 0.32 * g, attack: 0.001 }); break;
      case 'clap': for (const x of [0, 0.011, 0.024]) N({ dur: x ? 0.09 : 0.03, gain: 0.32 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1350, q: 1.3 } }, x); break;
      case 'hat': N({ dur: 0.045, gain: 0.17 * g, attack: 0.001, filter: { type: 'highpass', freq: 7200 } }); break;
      case 'tom': T({ freq: f * 1.5, to: f, glide: 0.06, dur: 0.22, gain: 0.5 * g, attack: 0.002 }); N({ dur: 0.03, gain: 0.16 * g, filter: { type: 'bandpass', freq: 900 } }); break;
      case 'boom': T({ freq: hz(m) * 1.7, to: hz(m) * 0.92, glide: 0.09, dur: 0.6, gain: 0.95 * g, attack: 0.002, hold: 0.04 }); T({ type: 'triangle', freq: hz(m + 12), to: hz(m + 11), dur: 0.25, gain: 0.25 * g }); N({ dur: 0.05, gain: 0.5 * g, attack: 0.001, filter: { type: 'lowpass', freq: 1400, to: 300 } }); break;
      case 'stomp': T({ freq: hz(m) * 1.6, to: hz(m) * 0.8, glide: 0.05, dur: 0.17, gain: 0.75 * g, attack: 0.002 }); N({ dur: 0.07, gain: 0.45 * g, attack: 0.001, filter: { type: 'bandpass', freq: 520, to: 260, q: 1 } }); break;
      case 'wood': T({ type: 'triangle', freq: f, to: f * 0.9, dur: 0.07, gain: 0.4 * g, attack: 0.001 }); T({ freq: f * 2.6, dur: 0.03, gain: 0.16 * g }); break;
      case 'clack': T({ type: 'square', freq: f, dur: 0.05, gain: 0.16 * g, attack: 0.001, filter: { type: 'bandpass', freq: 2300, q: 2 } }); T({ type: 'triangle', freq: f * 0.5, dur: 0.12, gain: 0.35 * g, attack: 0.001 }); break;
      case 'crash': N({ dur: 1.1, gain: 0.17 * g, attack: 0.002, filter: { type: 'highpass', freq: 4300 } }); break;
      case 'tuba': T({ type: 'sawtooth', freq: f, dur: dur * 0.95, gain: 0.34 * g, attack: 0.018, hold: dur * 0.45, filter: { type: 'lowpass', freq: 260, to: 520, time: 0.05, q: 1.6 } }); T({ freq: f, dur, gain: 0.42 * g, attack: 0.012, hold: dur * 0.4 }); break;
      case 'box': for (const x of [-7, 6]) T({ type: 'sawtooth', freq: f, detune: x, dur: dur * 1.1, gain: 0.05 * g, attack: 0.01, hold: dur * 0.4, filter: { type: 'lowpass', freq: 2300, q: 0.7 } }); break;
      case 'pad': T({ type: 'triangle', freq: f, dur: dur * 1.05, gain: 0.06 * g, attack: dur * 0.15, hold: dur * 0.5 }); T({ type: 'sawtooth', freq: f, detune: 7, dur, gain: 0.018 * g, attack: dur * 0.2, hold: dur * 0.4, filter: { type: 'lowpass', freq: 1100 } }); break;
      case 'pluck': T({ type: 'triangle', freq: f, dur: 0.24, gain: 0.17 * g, attack: 0.002 }); T({ freq: f * 2, dur: 0.1, gain: 0.05 * g }); break;
      case 'bell': T({ freq: f, dur: 0.6, gain: 0.11 * g, attack: 0.002 }); T({ freq: f * 2.76, dur: 0.22, gain: 0.03 * g }); break;
      case 'brass': for (const x of [0, 7]) T({ type: 'sawtooth', freq: hz(m + up + x), dur: dur * 1.1, gain: 0.11 * g, attack: 0.025, hold: dur * 0.5, filter: { type: 'lowpass', freq: 600, to: 2600, time: 0.09, q: 1 } }); break;
      case 'reed': T({ type: 'square', freq: f, dur: dur * 1.15, gain: 0.12 * g, attack: 0.012, hold: dur * 0.6, vib: { rate: 5.6, depth: 12 }, filter: { type: 'lowpass', freq: 2100, q: 0.9 } }); T({ type: 'triangle', freq: f, dur: dur * 1.1, gain: 0.13 * g, attack: 0.008, hold: dur * 0.5 }); break;
    }
  }
  /** The melody of the player: brighter than the band's, with a bell over it when it is perfect. */
  private answer(m: Move, at: number, perfect: boolean, combo: number) {
    const v = this.view!, s = this.seen ?? v.seg, now = this.ctx!.currentTime, t0 = this.cond.on ? Math.max(now, Math.min(now + 0.35, this.cond.timeOf(at) - this.late())) : now, d = 15 / v.bpm, up = LIFT[v.part], out = this.channel(1.05, 0, 0.3); out.most = 100;
    for (const n of cell(m, chordAt(s, Math.max(s.at, Math.min(s.at + s.len - 0.1, at))))) { const t = t0 + (n.at ?? 0) * d, f = hz(n.m + up), dur = n.len * d * 1.2; this.t(out, t, { type: 'triangle', freq: f, dur, gain: 0.3 * n.g, attack: 0.004, hold: dur * 0.5 }); this.t(out, t, { type: 'square', freq: f, dur, gain: 0.07 * n.g, attack: 0.006, hold: dur * 0.4, filter: { type: 'lowpass', freq: 2600 } }); if (perfect) this.t(out, t, { freq: f * 2, dur: 0.5, gain: 0.12 * n.g, attack: 0.002 }); }
    for (const n of drum(m)) if (n.v !== 'brass') this.play(out, { ...n, g: n.g * 0.5 }, t0 + (n.at ?? 0) * d, d, 0); if (perfect && combo > 5) this.t(out, t0, { freq: hz(88 + up), dur: 0.7, gain: 0.05, attack: 0.002 }); if (!out.live.size) out.onEmpty!();
  }

  // ── what is held
  private held3(v: DanceView, t: number) {
    const s = this.shape, h = v.hero, hum = v.seg.kind === 'hold' && v.mood === 'still';
    if (h.shield) { s.m = 50; s.tone = 0.05; s.cut = 1000; s.air = 1700; s.wind = 0.02; (this.held.shield ??= this.hold(['sawtooth', 'triangle'], [1, 1.5], null, 0.25)).set(s, t, 0.05); } else this.drop('shield', 0.1);
    if (h.raise || hum) { s.m = 69; s.tone = 0.05; s.cut = 2400; s.air = 2600; s.wind = 0.05; (this.held.raise ??= this.hold(['triangle', 'sine'], [1, 1.498], null, 0.5)).set(s, t, 0.08); } else this.drop('raise', 0.12);
    // STAI: two headlights that hum, and the silence between
    if (v.mood === 'still' && !hum) { const k = clamp((v.beat - v.seg.cut) / 3.5); s.m = 34; s.tone = 0.05 + 0.03 * Math.sin(v.time * 7); s.cut = 260 + 200 * k; s.air = 300; s.wind = 0.03; (this.held.eyes ??= this.hold(['sawtooth', 'sawtooth'], [1, 1.02], null, 0.3, 1)).set(s, t, 0.05); } else this.drop('eyes', 0.06);
  }

  // ── every single noise
  onEvent(e: DanceEvent, v: DanceView) {
    this.view = v; if (!this.ready()) return; const t = this.ctx!.currentTime, up = LIFT[v.part], fx = (gain: number, verb: number, f: (o: Out, T: (o: Tone, at?: number) => void, N: (o: Noise, at?: number) => void) => void, pan = 0) => { const o = this.channel(gain, pan, verb); f(o, (x, at = 0) => this.t(o, t + at, x), (x, at = 0) => this.n(o, t + at, x)); if (!o.live.size) o.onEmpty!(); };
    const thump = (T: (o: Tone, at?: number) => void, N: (o: Noise, at?: number) => void, g: number, at = 0) => { T({ freq: 150, to: 44, glide: 0.1, dur: 0.4, gain: g, attack: 0.002 }, at); N({ dur: 0.12, gain: g * 0.7, attack: 0.001, filter: { type: 'lowpass', freq: 1300, to: 200 } }, at); };
    switch (e.type) {
      case 'move': fx(0.8, 0.15, (_o, T, N) => { // his feet, his blade
        if (e.move === 'left' || e.move === 'right') { N({ dur: 0.07, gain: 0.3, attack: 0.002, filter: { type: 'bandpass', freq: 1500, to: 700, q: 1 } }); T({ freq: 180, to: 90, dur: 0.08, gain: 0.3 }); } else if (e.move === 'jump') N({ dur: 0.22, gain: 0.35, attack: 0.05, filter: { type: 'bandpass', freq: 500, to: 2200, q: 1.3 } }); else if (e.move === 'duck') N({ dur: 0.2, gain: 0.35, attack: 0.02, filter: { type: 'bandpass', freq: 1400, to: 350, q: 1.3 } });
        else if (e.move === 'shield') [62, 69, 74].forEach((m, i) => T({ type: 'triangle', freq: hz(m), dur: 0.25, gain: 0.14, attack: 0.01 }, i * 0.02)); else if (e.move === 'raise') T({ type: 'triangle', freq: hz(76 + up), to: hz(88 + up), dur: 0.3, gain: 0.13, attack: 0.03 }); else { N({ dur: 0.2, gain: 0.6, attack: 0.05, filter: { type: 'bandpass', freq: 800, to: 3800, q: 1.5 } }); T({ freq: hz(81 + up), dur: 0.15, gain: 0.06, attack: 0.04 }); }
      }); break;
      case 'hit': this.answer(e.move, e.at, e.grade === 'perfect', e.combo); break;
      case 'took': this.answer(e.move, v.beat, e.fresh, 0); break;
      case 'along': fx(0.5, 0.3, (_o, T) => { T({ freq: hz(81 + up), dur: 0.25, gain: 0.16, attack: 0.002 }); T({ freq: hz(88 + up), dur: 0.3, gain: 0.1, attack: 0.002 }, 0.06); }); break;
      case 'wrong': fx(0.8, 0.1, (_o, T, N) => { T({ type: 'square', freq: hz(50 + up), to: hz(46 + up), dur: 0.16, gain: 0.13, filter: { type: 'lowpass', freq: 900 } }); N({ dur: 0.06, gain: 0.2, filter: { type: 'bandpass', freq: 700 } }); }); break;
      case 'miss': if (v.seg.kind !== 'intro') fx(0.6, 0.15, (_o, T) => T({ type: 'triangle', freq: hz(57 + up), to: hz(54 + up), dur: 0.14, gain: 0.16 })); break;
      case 'act': if (!e.flub) break; fx(1, 0.25, (_o, T, N) => { // it goes wrong: every slip has a noise of its own
        const boing = (m: number, at = 0) => { T({ freq: hz(m), to: hz(m + 14), glide: 0.12, dur: 0.38, gain: 0.32, vib: { rate: 22, depth: 160, to: 9 } }, at); }, slide = (a: number, b: number, d: number, at = 0) => T({ type: 'triangle', freq: hz(a), to: hz(b), dur: d, gain: 0.32, attack: 0.01, vib: { rate: 8, depth: 40 } }, at), rattle = (n: number, at = 0) => { for (let i = 0; i < n; i++) T({ type: 'triangle', freq: hz(62 + ((i * 5) % 7) * 2), dur: 0.05, gain: 0.32, attack: 0.001 }, at + i * 0.045); };
        if (e.flub === 'wrongway') { slide(74, 66, 0.2); rattle(2, 0.18); } else if (e.flub === 'late') { slide(66, 71, 0.18, 0.25); T({ freq: 120, to: 60, dur: 0.15, gain: 0.5 }, 0.42); } else if (e.flub === 'knot') rattle(7); else if (e.flub === 'horns') { rattle(3); T({ freq: hz(91), dur: 0.5, gain: 0.16 }, 0.14); T({ freq: hz(98), dur: 0.5, gain: 0.1 }, 0.2); } else if (e.flub === 'spin') { slide(66, 86, 0.42); slide(86, 72, 0.25, 0.42); } else if (e.flub === 'bounce') { boing(52); boing(57, 0.2); } else { slide(88, 52, 0.4); thump(T, N, 1, 0.38); rattle(5, 0.5); }
      }); break;
      case 'push': if (Math.abs(e.k) < 0.02) break; fx(0.7 + clamp(e.k * 3) * 0.5, 0.2, (_o, T, N) => { N({ dur: 0.45, gain: 0.35, attack: 0.02, trem: { rate: 34, depth: 0.8 }, filter: { type: 'bandpass', freq: e.by === 'hero' ? 620 : 380, to: 240, q: 1.4 } }); T({ freq: 95, to: 55, dur: 0.25, gain: 0.4 }); }); break;
      case 'cut': fx(1, 0.5, (_o, T, N) => { if (e.by === 'beetle') { N({ dur: 0.16, gain: 0.5, attack: 0.001, filter: { type: 'highpass', freq: 1800 } }); T({ freq: 70, to: 38, dur: 0.7, gain: 0.7 }); T({ type: 'sawtooth', freq: hz(58), to: hz(33), dur: 0.35, gain: 0.16, filter: { type: 'lowpass', freq: 1500, to: 200 } }); } else for (const [i, m] of [81, 88, 93].entries()) T({ freq: hz(m), dur: 1.4, gain: 0.16, attack: 0.002 }, i * 0.04); }); break;
      case 'caught': fx(1.1, 0.25, (_o, T, N) => { for (const [i, m] of [52, 51, 50].entries()) T({ type: 'sawtooth', freq: hz(m), dur: i === 2 ? 0.4 : 0.13, gain: 0.26, attack: 0.01, filter: { type: 'lowpass', freq: 1200 } }, i * 0.14); thump(T, N, 0.7); }); break;
      case 'sneeze': fx(1.15, 0.35, (_o, T, N) => { N({ dur: 0.2, gain: 0.2, attack: 0.15, filter: { type: 'bandpass', freq: 900, to: 2600, q: 2 } }); N({ dur: 0.45, gain: 1, attack: 0.004, filter: { type: 'bandpass', freq: 2600, to: 420, q: 0.8 } }, 0.2); T({ type: 'sawtooth', freq: 330, to: 90, dur: 0.35, gain: 0.25, filter: { type: 'lowpass', freq: 1400 } }, 0.2); }); break;
      case 'poc': fx(e.big ? 1.3 : 0.95, 0.4, (_o, T, N) => { this.play(_o, { v: 'boom', m: e.big ? 40 : 47, len: 4, g: 1 }, t, 0.14, 0); N({ dur: 0.05, gain: 0.5, attack: 0.001, filter: { type: 'bandpass', freq: 3200, q: 0.8 } }); if (e.big) { for (const m of [69, 76, 81, 85]) T({ type: 'triangle', freq: hz(m + up), dur: 0.8, gain: 0.12, attack: 0.002 }); T({ freq: 60, to: 34, dur: 0.8, gain: 0.7 }); } }); break;
      case 'tangle': if (e.k > 0.6) fx(0.8, 0.4, (_o, T) => { for (let i = 0; i < 6; i++) T({ freq: hz(88 + [0, 4, 7, 12, 7, 4][i]), dur: 0.3, gain: 0.1, attack: 0.002 }, 0.1 + i * 0.09); }); break;
      case 'copied': fx(0.8, 0.2, (_o, T) => { for (const [i, m] of [64, 68, 71].entries()) T({ type: 'sawtooth', freq: hz(m - 12 + up), dur: 0.16, gain: 0.14, attack: 0.012, filter: { type: 'lowpass', freq: 1300 } }, i * 0.09); }); break;
      case 'fall': fx(1.1, 0.3, (_o, T, N) => { T({ type: 'triangle', freq: hz(84), to: hz(50), dur: 0.75, gain: 0.3, vib: { rate: 7, depth: 50 } }, 0.15); N({ dur: 0.7, gain: 0.8, attack: 0.02, filter: { type: 'bandpass', freq: 2600, to: 900, q: 0.6 } }, 0.95); thump(T, N, 0.5, 0.93); }); break;
      case 'seg': if (e.kind === 'outro' && v.part === 2) fx(0.8, 0.5, (_o, T, N) => { for (let i = 0; i < 6; i++) { N({ dur: 0.5, gain: 0.2, attack: 0.003, filter: { type: 'bandpass', freq: 1500 + 500 * (i % 3), q: 0.6 } }, 1 + i * 1.1); T({ freq: hz(84 + 3 * (i % 4)), dur: 0.7, gain: 0.07 }, 1 + i * 1.1); } }); break;
      case 'retry': case 'resume': case 'pause': fx(0.6, 0.2, (_o, T) => T({ type: 'triangle', freq: hz(e.type === 'pause' ? 69 : 76), dur: 0.2, gain: 0.2 })); break;
    }
  }
}
const LANE: Record<Lane, 'd' | 'l' | 'k' | 't'> = { kick: 'd', snare: 'd', clap: 'd', hat: 'd', tom: 'd', boom: 'd', crash: 'd', wood: 'd', stomp: 'd', clack: 'd', tuba: 'l', box: 'k', pluck: 'k', bell: 't', pad: 'k', brass: 't', reed: 't' };
