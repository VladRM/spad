/**
 * Noises of the road to the guards, all synthesised: a light beat under the run, one rising warning per obstacle (its pitch hangs on the time
 * that is left, so it ends exactly at the touch, in slow motion too) and short one-shots. No voices: `say` is silent.
 * Everything goes through a compressor and a soft clipper, which keeps the peak under 0.9.
 */
import type { Part, Recruit, RoadEvent, RoadView, Thing, ThingKind } from './types.ts';

const KEY = 'cavaler.sunet'; // the same switch as everywhere
/** Sources alive at once: the beat gives way first, warnings last. */
export const LIMIT = { bed: 32, fx: 44, warn: 50 } as const;
type Rank = keyof typeof LIMIT;
export const BPM = 112;
const STEP = 60 / BPM / 4, AHEAD = 0.15, WARN_FROM = 2.4 /* s before the touch */, LAMP_GAP = 1 / 6;
const PENTA = [0, 2, 4, 7, 9];
/** The n-th step (from 0) of a pentatonic scale over `base`. */
export const penta = (base: number, n: number) => base * 2 ** ((12 * Math.floor(n / 5) + PENTA[n % 5]) / 12);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** Bass of the four bars of the beat, one per half bar. */
const BASS = [98, 98, 131, 147, 82.4, 98, 110, 147];

type Alarm = 'bolt' | 'cable' | 'blade' | 'spark' | 'recruit';
const ALARMS: Partial<Record<ThingKind, Alarm>> = { bolt: 'bolt', cable: 'cable', blade: 'blade', spark: 'spark' };
/** from, to (Hz of the tone or of the noise band), wave or noise, trembling from, to (Hz), its depth, loudness at the touch. */
const SHAPE: Record<Alarm, { f: [number, number]; type: OscillatorType | 'noise'; am: [number, number]; shake: OscillatorType; depth: number; loud: number }> = {
  bolt: { f: [85, 370], type: 'sawtooth', am: [18, 48], shake: 'square', depth: 0.8, loud: 0.5 },
  cable: { f: [62, 190], type: 'sawtooth', am: [3.5, 13], shake: 'sine', depth: 0.9, loud: 0.7 },
  blade: { f: [350, 1600], type: 'noise', am: [2.5, 10], shake: 'sine', depth: 0.85, loud: 3.4 },
  spark: { f: [1800, 5200], type: 'noise', am: [23, 61], shake: 'square', depth: 1, loud: 1.8 },
  recruit: { f: [210, 630], type: 'triangle', am: [6, 16], shake: 'sine', depth: 0.6, loud: 0.65 },
};

/** One source and what hangs on it; `amp` is what is faded before a stop. */
interface Voice { src: AudioScheduledSourceNode; amp: AudioParam | null; nodes: AudioNode[] }
interface Held { main: Voice; lfo: Voice; freq: AudioParam; level: GainNode; filter: BiquadFilterNode }

export class RoadSounds {
  private ctx: AudioContext | null = null; private out!: GainNode; private bed!: GainNode; private noise!: AudioBuffer;
  private voices = new Set<Voice>(); private warnings = new Map<string, Held>(); private purr: Held | null = null;
  private next = 0; private step = 0; private was: RoadView['state'] = 'play'; private mood: Thing['mood'] = undefined; private lampAt = -1; private lampNth = 0;

  /** Sources not yet ended. */
  get live() { return this.voices.size; }

  unlock(): void {
    try {
      if (!this.ctx) {
        const c = new AudioContext(), clip = c.createWaveShaper(), curve = new Float32Array(1025), press = c.createDynamicsCompressor();
        for (let i = 0; i < 1025; i++) curve[i] = Math.tanh((i / 512 - 1) * 1.6) * 0.8; clip.curve = curve;
        press.threshold.value = -12; press.ratio.value = 6; press.attack.value = 0.002; press.release.value = 0.12;
        this.out = c.createGain(); this.out.gain.value = 0.55; this.bed = c.createGain(); this.bed.gain.value = 0.5;
        this.bed.connect(this.out); this.out.connect(press).connect(clip).connect(c.destination);
        this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.ctx = c;
      }
      void this.ctx.resume();
    } catch { /* no sound on this device */ }
  }

  quiet(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const v of this.voices) this.cut(v, t);
    this.warnings.clear(); this.purr = null; this.next = 0; this.step = 0; this.mood = undefined; this.lampAt = -1; this.lampNth = 0;
  }

  render(v: RoadView, events: readonly RoadEvent[], _dt: number): void {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (this.off) { this.quiet(); return; }
    if (v.state !== this.was) { this.was = v.state; if (v.state !== 'play') this.quiet(); }
    let cuts = 0;
    for (const e of events) this.play(e, v, e.type === 'cut' && e.kind === 'globe' ? cuts++ : 0);
    if (v.state !== 'play') return;
    this.alarms(v); this.thief(v); this.beat(v);
  }

  private get off() { try { return localStorage.getItem(KEY) === 'off'; } catch { return false; } }

  // ── sources
  private cut(v: Voice, t: number) {
    if (v.amp) { v.amp.cancelScheduledValues(t); v.amp.setTargetAtTime(0, t, 0.008); }
    try { v.src.stop(t + 0.05); } catch { /* already stopped */ }
  }
  private track(src: AudioScheduledSourceNode, amp: AudioParam | null, nodes: AudioNode[]): Voice {
    const v: Voice = { src, amp, nodes }; this.voices.add(v);
    src.onended = () => { this.voices.delete(v); src.disconnect(); for (const n of nodes) n.disconnect(); };
    return v;
  }
  private full(rank: Rank, n = 1) { return this.voices.size + n > LIMIT[rank]; }
  /** Rise, fall to nothing, stop: no clicks at either end. */
  private shot(src: AudioScheduledSourceNode, first: AudioNode | null, t: number, long: number, loud: number, rise: number, to: AudioNode) {
    const a = this.ctx!.createGain(); a.gain.value = 0;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(loud, t + rise); a.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(long, rise + 0.01));
    if (first) { src.connect(first); first.connect(a); } else src.connect(a);
    a.connect(to); this.track(src, a.gain, first ? [first, a] : [a]);
  }
  /** A tone that slides from f to g. */
  private tone(f: number, g: number, long: number, loud: number, type: OscillatorType = 'sine', wait = 0, rise = 0.004, to: AudioNode = this.out, rank: Rank = 'fx') {
    if (this.full(rank)) return;
    const c = this.ctx!, t = c.currentTime + wait, o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, g), t + long);
    this.shot(o, null, t, long, loud, rise, to); o.start(t); o.stop(t + Math.max(long, rise + 0.01) + 0.02);
  }
  /** Noise through a band that slides from f to g. */
  private hiss(f: number, g: number, long: number, loud: number, q = 1, wait = 0, rise = 0.004, to: AudioNode = this.out, rank: Rank = 'fx') {
    if (this.full(rank)) return;
    const c = this.ctx!, t = c.currentTime + wait, s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = this.noise; s.loop = true;
    b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(g, t + long);
    this.shot(s, b, t, long, loud, rise, to); s.start(t, Math.random() * 0.5); s.stop(t + Math.max(long, rise + 0.01) + 0.02);
  }
  private glass(f: number, loud: number, wait = 0) { this.tone(f, f, 0.5, loud, 'sine', wait); this.tone(f * 2.76, f * 2.75, 0.25, loud * 0.4, 'sine', wait); this.hiss(7000, 4500, 0.05, loud * 0.8, 1, wait); }
  private pot(f: number, long: number, loud: number, wait = 0) { for (const [r, g] of [[1, 1], [2.32, 0.6], [3.9, 0.35]]) this.tone(f * r, f * r * 0.98, long / Math.sqrt(r), loud * g, 'sine', wait); this.hiss(3000, 1800, 0.04, loud, 2, wait); }
  private boing(f: number, loud: number, wait = 0) { this.tone(f, f * 2.6, 0.09, loud, 'triangle', wait); this.tone(f * 2.6, f * 1.2, 0.22, loud * 0.8, 'triangle', wait + 0.09); }

  // ── one-shots
  private play(e: RoadEvent, v: RoadView, jump: number) {
    switch (e.type) {
      case 'part': this.tone(392, 392, 0.3, 0.2, 'triangle'); this.tone(587, 587, 0.4, 0.2, 'triangle', 0.13); break;
      case 'arena': this.tone(98, 98, 0.45, 0.35, 'triangle'); this.tone(147, 147, 0.45, 0.3, 'triangle', 0.16); break;
      case 'dash': this.hiss(700, 1700, 0.14, 0.35, 1.2, 0, 0.03); break;
      case 'jump': this.tone(230, 480, 0.15, 0.3, 'triangle'); break;
      case 'land': this.tone(120, 60, 0.09, 0.4); break;
      case 'duck': this.tone(380, 170, 0.12, 0.28, 'triangle'); break;
      case 'shield': if (e.on) this.tone(500, 760, 0.12, 0.25); break;
      case 'slash': this.hiss(900, 3800, 0.16, 0.5, 1.6, 0, 0.05); break;
      case 'strike':
        if (e.kind === 'bolt') { this.hiss(5200, 700, 0.14, 1.1, 0.6); this.tone(140, 40, 0.3, 0.7); this.hiss(400, 90, 0.35, 0.5, 0.8, 0.04); }
        else if (e.kind === 'cable') { this.hiss(1800, 250, 0.16, 0.6, 2); this.tone(160, 55, 0.18, 0.4, 'sawtooth'); }
        else if (e.kind === 'blade') { this.hiss(1600, 280, 0.28, 0.9, 1.8, 0, 0.05); this.tone(110, 60, 0.2, 0.3, 'triangle'); }
        else if (e.kind === 'spark') for (let i = 0; i < 3; i++) this.hiss(5000 - i * 900, 2500, 0.05, 0.6, 3, i * 0.035);
        break;
      case 'evade':
        this.hiss(600, 2600, 0.24, 0.45, 1.4, 0, 0.09); this.tone(520, 880, 0.18, 0.15);
        if (e.perfect) [1568, 2093, 2637].forEach((f, i) => this.tone(f, f, 0.25, 0.14, 'sine', 0.07 + i * 0.05));
        break;
      case 'stumble': [430, 330, 260].forEach((f, i) => { this.tone(f, f * 0.7, 0.07, 0.5, 'triangle', i * 0.09); this.hiss(f * 3, f * 2, 0.05, 0.5, 4, i * 0.09); }); break;
      case 'cut':
        if (e.kind === 'globe') { if (jump === 0) this.hiss(900, 3800, 0.1, 0.4, 1.6); this.glass(penta(880, e.nth - 1), 0.3, jump * 0.09); }
        else if (e.kind === 'web') { [220, 294, 370, 494].forEach((f, i) => this.tone(f * 1.5, f, 0.3, 0.25, 'triangle', i * 0.04)); this.hiss(6000, 1500, 0.18, 0.6, 1.2, 0.05); }
        else { this.pot(620, 0.3, 0.2); this.hiss(2600, 500, 0.09, 0.5, 0.7); }
        break;
      case 'missed': this.tone(260, 190, 0.18, 0.18, 'triangle'); break;
      case 'lamp': {
        const t = this.ctx!.currentTime; if (t - this.lampAt < LAMP_GAP) break;
        this.lampNth = t - this.lampAt > 1.2 ? 0 : (this.lampNth + 1) % 10; this.lampAt = t;
        const f = penta(1047, this.lampNth); this.tone(f, f, 0.45, 0.09); this.tone(f * 2.76, f * 2.76, 0.18, 0.03); break;
      }
      case 'enter': this.tone(120, 38, 0.32, 0.9); this.hiss(500, 110, 0.22, 0.6, 0.8); break;
      case 'swing': this.hiss(800, 2600, 0.22, 0.75, 1.4, 0, 0.06); break;
      case 'open': this.tone(520, 180, 0.4, 0.25, 'triangle'); break;
      case 'hit': if (v.recruits.some((r: Recruit) => r.id === e.id)) { this.pot(e.special ? 300 : 410 * 1.12 ** e.nth, 0.35, 0.4); this.tone(130, 50, 0.16, 0.6); } break;
      case 'clang': this.pot(1100, 0.35, 0.3); break;
      case 'beaten': this.tone(1400, 260, 0.6, 0.3, 'sine', 0, 0.04); this.pot(240, 0.6, 0.4, 0.62); break;
      case 'ready': [262, 330, 392, 523].forEach((f, i) => this.tone(f, f, 1.1, 0.16, 'triangle', i * 0.03, 0.09)); break;
      case 'raise': this.tone(220, 880, 0.5, 0.35, 'triangle'); this.hiss(500, 4000, 0.5, 0.2, 3, 0, 0.3); break;
      case 'special':
        this.hiss(300, 7000, 0.55, 0.8, 1.2, 0, 0.4); this.tone(110, 1320, 0.55, 0.35, 'sawtooth', 0, 0.3);
        this.tone(100, 26, 1.1, 1.2, 'sine', 0.5); this.hiss(2800, 70, 1.3, 1, 0.5, 0.5, 0.02); this.hiss(500, 90, 0.9, 0.7, 0.7, 0.85, 0.1); break;
      case 'hurt': this.tone(210, 70, 0.3, 0.8, 'square'); this.hiss(700, 200, 0.2, 0.6); break;
      case 'retry': [330, 440, 587].forEach((f, i) => this.tone(f, f, 0.22, 0.25, 'triangle', i * 0.09)); break;
      case 'won': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, f, i === 5 ? 1 : 0.3, 0.3, 'triangle', [0, 0.13, 0.26, 0.39, 0.62, 0.75][i])); break;
      case 'lost': [392, 330, 294, 392].forEach((f, i) => this.tone(f, i === 3 ? 440 : f, i === 3 ? 0.8 : 0.35, 0.2, 'triangle', i * 0.24, 0.03)); break;
    }
  }

  // ── held voices
  private hold(a: Alarm | 'purr', rank: Rank): Held | null {
    if (this.full(rank, 2)) return null;
    const c = this.ctx!, s = a === 'purr' ? null : SHAPE[a], type = s ? s.type : 'sawtooth', depth = s ? s.depth : 0.8;
    const filter = c.createBiquadFilter(), am = c.createGain(), level = c.createGain(), lfo = c.createOscillator(), dive = c.createGain();
    let src: AudioScheduledSourceNode, freq: AudioParam;
    if (type === 'noise') { const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; src = n; filter.type = 'bandpass'; filter.Q.value = 1.2; freq = filter.frequency; }
    else { const o = c.createOscillator(); o.type = type; src = o; filter.type = 'lowpass'; filter.Q.value = 3; freq = o.frequency; o.frequency.value = s ? s.f[0] : 58; }
    if (!s) filter.frequency.value = 420;
    am.gain.value = 1 - depth / 2; dive.gain.value = depth / 2; lfo.type = s ? s.shake : 'sine'; lfo.frequency.value = s ? s.am[0] : 21;
    level.gain.value = 0; src.connect(filter).connect(am).connect(level).connect(this.out); lfo.connect(dive).connect(am.gain);
    const h: Held = { main: this.track(src, level.gain, [filter, am, level]), lfo: this.track(lfo, null, [dive]), freq, level, filter };
    src.start(); lfo.start(); return h;
  }
  private release(h: Held) { const t = this.ctx!.currentTime; this.cut(h.main, t); this.cut(h.lfo, t); }

  private alarms(v: RoadView) {
    const live = new Set<string>(), t = this.ctx!.currentTime;
    const feed = (id: string, a: Alarm, left: number) => {
      if (!(left > 0 && left <= WARN_FROM)) return;
      let h = this.warnings.get(id);
      if (!h) { const made = this.hold(a, 'warn'); if (!made) return; this.warnings.set(id, (h = made)); }
      live.add(id);
      const s = SHAPE[a], k = 1 - left / WARN_FROM, f = s.f[0] * (s.f[1] / s.f[0]) ** (k * k);
      h.freq.setTargetAtTime(f, t, 0.012); (h.lfo.src as OscillatorNode).frequency.setTargetAtTime(s.am[0] + (s.am[1] - s.am[0]) * k, t, 0.02);
      if (s.type !== 'noise') h.filter.frequency.setTargetAtTime(500 + 3500 * k, t, 0.02);
      h.level.gain.setTargetAtTime(s.loud * (0.65 + 0.35 * k) * (v.pace ? 1 : 0.3), t, 0.015);
    };
    for (const o of v.things) { const a = ALARMS[o.kind]; if (a && (o.state === 'coming' || o.state === 'near')) feed(`t${o.id}`, a, o.left); }
    for (const r of v.recruits) if (r.act === 'warn') feed(`r${r.id}`, 'recruit', r.left);
    for (const [id, h] of this.warnings) if (!live.has(id)) { this.release(h); this.warnings.delete(id); }
    this.bed.gain.setTargetAtTime(live.size ? 0.3 : 0.5, t, 0.08);
  }

  private thief(v: RoadView) {
    const o = v.things.find((x) => x.kind === 'thief'), mood = o?.mood;
    if (mood !== this.mood) {
      if (mood === 'throw') this.boing(260, 0.3);
      else if (mood === 'hurt') { this.boing(420, 0.4); this.boing(330, 0.3, 0.16); }
      else if (mood === 'down') { this.tone(900, 120, 0.6, 0.3, 'triangle'); [0, 1, 2].forEach((i) => this.boing(200 - i * 40, 0.35 - i * 0.09, 0.6 + i * 0.22)); }
      this.mood = mood;
    }
    if (!o || mood === 'down') { if (this.purr) { this.release(this.purr); this.purr = null; } return; }
    this.purr ??= this.hold('purr', 'fx'); if (!this.purr) return;
    const near = clamp(1 - (Math.abs(o.z - v.hero.z) - 2) / 25), t = this.ctx!.currentTime;
    this.purr.level.gain.setTargetAtTime(0.025 + 0.13 * near * near, t, 0.08); this.purr.freq.setTargetAtTime(50 + 24 * near, t, 0.1);
  }

  // ── the beat
  private beat(v: RoadView) {
    if (v.at === 'gate') { this.next = 0; return; }
    const t = this.ctx!.currentTime;
    if (this.next < t) this.next = t + 0.02;
    for (; this.next < t + AHEAD; this.next += STEP, this.step++) this.note(this.step, this.next - t, v.part, v.at !== 'run');
  }
  private note(step: number, wait: number, part: Part, thin: boolean) {
    const s = step % 16, root = BASS[Math.floor(step / 8) % BASS.length], b = this.bed;
    if (thin ? s === 0 : s === 0 || s === 8) this.tone(115, 45, 0.16, 0.3, 'sine', wait, 0.008, b, 'bed');
    if (thin ? s === 0 : s === 0 || s === 6 || s === 10) this.tone(root * (s === 10 ? 1.5 : 1), root * (s === 10 ? 1.5 : 1), 0.22, 0.18, 'triangle', wait, 0.006, b, 'bed');
    if (thin ? s === 8 : s % 4 === 2) this.hiss(8000, 7000, 0.035, 0.09, 1.5, wait, 0.002, b, 'bed');
    if (thin) return;
    if (part >= 1 && (s === 4 || s === 12)) this.hiss(1900, 1500, 0.06, 0.14, 3, wait, 0.002, b, 'bed');
    if (part >= 2 && (s === 2 || s === 7 || s === 11 || s === 14)) { const f = root * 4 * (s === 7 ? 1.5 : s === 11 ? 2 : 1); this.tone(f, f, 0.14, 0.09, 'sine', wait, 0.004, b, 'bed'); }
  }
}
