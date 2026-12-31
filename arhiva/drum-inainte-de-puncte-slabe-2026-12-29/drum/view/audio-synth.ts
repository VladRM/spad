/**
 * The instrument under RoadAudio: mixer, limiter, one-shot and held voices, and the band. Same building blocks and levels as GuardsAudio (src/garzi/view/audio.ts,
 * where they are private), so that both sound as if they came from one desk.
 */
import { CEILING, hz } from '../../joc/view/audio.ts';
import type { Shape } from '../../act/view/audio.ts';
import type { Note } from './audio-song.ts';

const KEY = 'cavaler.sunet'; // the same switch as everywhere
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export interface Out { dest: AudioNode; live: Set<AudioScheduledSourceNode>; music: boolean; most?: number; onEmpty?: () => void }
interface Filt { type: BiquadFilterType; freq: number; to?: number; time?: number; q?: number }
export interface Wave { rate: number; depth: number; /** rate at the end */ to?: number }
interface Sound { dur: number; gain: number; attack?: number; /** seconds at full level after the attack */ hold?: number; filter?: Filt; /** loudness shakes; depth 0..1 */ trem?: Wave; /** stays in tune in a hit-stop */ pure?: boolean }
export interface Tone extends Sound { type?: OscillatorType; freq: number; to?: number; glide?: number; detune?: number; vib?: Wave }
export interface Noise extends Sound { rate?: number }
export interface Held { set(s: Shape, t: number, tc?: number): void; close(fade?: number, at?: number): void }
export interface Epoch { nodes: GainNode[]; pump: GainNode; drums: Out; low: Out; keys: Out; lead: Out }

/** More sources than this at once: first the music is thinned out, then the chatter; hits and warnings always find room. */
export const CROWD = 52, CHATTER = 80, FULL = 96;
const MUSIC = 0.34, LOUD = 0.8;
export const OPEN = 9000;

export class RoadSynth {
  protected ctx: BaseAudioContext | null = null; protected offline: boolean; protected isMuted = false;
  protected master!: GainNode; protected sfx!: GainNode; protected verb!: GainNode; protected noiseBuf!: AudioBuffer; protected out!: AudioNode;
  protected tone!: BiquadFilterNode; protected duck!: GainNode; protected gate!: GainNode; protected thinD!: GainNode; protected thinK!: GainNode; protected drums!: GainNode; protected music!: GainNode;
  /** One control for the pitch of every noise under way, in cents: hit-stop and slow motion pull it down. */
  protected bend!: ConstantSourceNode; protected film: MediaStreamAudioDestinationNode | null = null;
  /** Length of a sixteenth, transposition: written by the player of the song. */
  protected dur = 0.121; protected song = 0;
  /** Sources not yet freed, and the most there have been. */
  live = 0; peak = 0;

  constructor(ctx?: BaseAudioContext) { try { this.isMuted = localStorage.getItem(KEY) === 'off'; } catch { /* private mode */ } this.offline = !!ctx; if (ctx) this.build(ctx); }
  protected store(m: boolean) { this.isMuted = m; try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch { /* private mode */ } if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : LOUD, this.ctx.currentTime, 0.02); }
  protected ready() { return !!this.ctx && !this.isMuted && (this.offline || this.ctx.state === 'running'); }

  protected build(ctx: BaseAudioContext) {
    this.ctx = ctx; const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    // everything -> limiter -> soft clipper (hard guarantee against peaks)
    const clip = ctx.createWaveShaper(), curve = new Float32Array(2049), knee = 0.6, room = CEILING - 0.01 - knee; for (let i = 0; i < curve.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < knee ? a : knee + room * Math.tanh((a - knee) / room)); }
    clip.curve = curve; clip.connect(ctx.destination); this.out = clip;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.12; lim.connect(clip);
    // what no small loudspeaker can play would only push the limiter
    const floor = ctx.createBiquadFilter(); floor.type = 'highpass'; floor.frequency.value = 52; floor.Q.value = 0.6; floor.connect(lim); this.master = gain(this.isMuted ? 0 : LOUD, floor); this.sfx = gain(1, this.master);
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = OPEN; this.tone.Q.value = 0.4; this.tone.connect(gain(MUSIC, this.master));
    this.duck = gain(1, this.tone); this.gate = gain(1, this.duck); this.music = gain(1.4, this.gate); this.thinD = gain(1, this.gate); this.drums = gain(0.8, this.thinD); this.thinK = gain(1, this.music);
    // a street between houses: a little longer and darker than the courtyard of the guards
    const hall = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.5), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let soft = 0; for (let i = 0; i < len; i++) { soft += 0.36 * (Math.random() * 2 - 1 - soft); d[i] = soft * (1 - i / len) ** 3.8; } }
    hall.buffer = ir; hall.connect(gain(0.5, this.master)); this.verb = gain(1, hall);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const n = this.noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    this.bend = ctx.createConstantSource(); this.bend.offset.value = 0; this.bend.start();
  }

  // ── building blocks
  private voice(out: Out, src: AudioScheduledSourceNode, o: Sound, t: number, extra: AudioNode[] = []) {
    const ctx = this.ctx!, nodes = extra; let head: AudioNode = src;
    if (o.filter) {
      const f = ctx.createBiquadFilter(), c = o.filter; f.type = c.type; f.Q.value = c.q ?? 0.8; f.frequency.value = c.freq; f.frequency.setValueAtTime(c.freq, t);
      if (c.to) f.frequency.exponentialRampToValueAtTime(c.to, t + (c.time ?? o.dur)); head.connect(f); head = f; nodes.push(f);
    }
    if (o.trem) { const a = ctx.createGain(); a.gain.value = 1 - o.trem.depth / 2; this.lfo(out, o.trem, o.trem.depth / 2, a.gain, t, o.dur, nodes); head.connect(a); head = a; nodes.push(a); }
    const g = ctx.createGain(), a = Math.min(o.attack ?? 0.004, o.dur * 0.9);
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain, t + a); if (o.hold) g.gain.setValueAtTime(o.gain, t + Math.min(a + o.hold, o.dur * 0.95)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    head.connect(g); g.connect(out.dest); nodes.push(g); this.count(out, src, nodes); src.stop(t + o.dur + 0.02);
  }
  private lfo(out: Out, w: Wave, depth: number, to: AudioParam, t: number, dur: number, nodes: AudioNode[]) {
    const ctx = this.ctx!, l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = w.rate; if (w.to) { l.frequency.setValueAtTime(w.rate, t); l.frequency.exponentialRampToValueAtTime(w.to, t + dur); }
    d.gain.value = depth; l.connect(d); d.connect(to); l.start(t); l.stop(t + dur + 0.02); nodes.push(d); this.count(out, l, []);
  }
  private count(out: Out, src: AudioScheduledSourceNode, nodes: AudioNode[]) {
    out.live.add(src); this.peak = Math.max(this.peak, ++this.live);
    src.onended = () => { this.live--; src.disconnect(); for (const n of nodes) n.disconnect(); out.live.delete(src); if (!out.live.size) out.onEmpty?.(); };
  }
  private crowded(out: Out) { return this.live >= (out.most ?? (out.music ? CROWD : FULL)); }
  protected t(out: Out, at: number, o: Tone) {
    if (this.crowded(out)) return;
    const ctx = this.ctx!, t = Math.max(at, ctx.currentTime), osc = ctx.createOscillator(), extra: AudioNode[] = [];
    osc.type = o.type ?? 'sine'; osc.frequency.value = o.freq; osc.frequency.setValueAtTime(o.freq, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide ?? o.dur)); if (o.detune) osc.detune.value = o.detune;
    if (o.vib) this.lfo(out, o.vib, o.vib.depth, osc.detune, t, o.dur, extra);
    if (!out.music && !o.pure) this.bend.connect(osc.detune);
    osc.start(t); this.voice(out, osc, o, t, extra);
  }
  protected n(out: Out, at: number, o: Noise) {
    if (this.crowded(out)) return;
    const ctx = this.ctx!, t = Math.max(at, ctx.currentTime), src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; if (o.rate) src.playbackRate.value = o.rate;
    src.start(t, Math.random() * 1.8); this.voice(out, src, o, t);
  }
  /** Oscillators at fixed ratios under one lowpass + a band of noise, silent until set(). */
  protected hold(types: readonly OscillatorType[], ratios: readonly number[], shake: Wave | null = null, verb = 0.12, q = 2, dest: AudioNode = this.sfx): Held {
    const ctx = this.ctx!, t = ctx.currentTime, pan = ctx.createStereoPanner(), wet = ctx.createGain(), low = ctx.createBiquadFilter(), am = ctx.createGain(), tone = ctx.createGain(), band = ctx.createBiquadFilter(), wind = ctx.createGain(), src = ctx.createBufferSource();
    pan.connect(dest); if (verb) { pan.connect(wet); wet.connect(this.verb); } wet.gain.value = verb; low.type = 'lowpass'; low.Q.value = 1.5; band.type = 'bandpass'; band.Q.value = q; tone.gain.value = wind.gain.value = 0;
    low.connect(am); am.connect(tone); tone.connect(pan); band.connect(wind); wind.connect(pan); src.buffer = this.noiseBuf; src.loop = true; src.connect(band);
    const all: AudioNode[] = [low, am, tone, band, wind, wet, pan], out: Out = { dest: pan, live: new Set(), music: false, onEmpty: () => { for (const n of all) n.disconnect(); } };
    const oscs = types.map((type) => { const o = ctx.createOscillator(); o.type = type; o.connect(low); this.count(out, o, []); return o; }); this.count(out, src, []); src.start(t, Math.random());
    let rate: AudioParam | null = null; if (shake) { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = shake.rate; rate = l.frequency; d.gain.value = shake.depth / 2; am.gain.value = 1 - shake.depth / 2; l.connect(d); d.connect(am.gain); l.start(t); all.push(d); this.count(out, l, []); }
    let fresh = true; const go = (p: AudioParam, v: number, at: number, tc: number) => { if (fresh) p.setValueAtTime(v, at); else p.setTargetAtTime(v, at, tc); };
    return {
      set: (s, at, tc = 0.016) => {
        for (let i = 0; i < oscs.length; i++) go(oscs[i].frequency, hz(s.m) * ratios[i], at, tc);
        go(low.frequency, s.cut, at, tc); go(band.frequency, s.air, at, tc); go(pan.pan, s.pan, at, tc); if (fresh) { for (const o of oscs) o.start(at); fresh = false; }
        if (rate && shake?.to) rate.setTargetAtTime(shake.rate + (shake.to - shake.rate) * clamp((s as Shape & { k?: number }).k ?? 0), at, 0.03);
        tone.gain.setTargetAtTime(s.tone, at, tc); wind.gain.setTargetAtTime(s.wind, at, tc);
      },
      close: (fade = 0.03, at = ctx.currentTime) => {
        for (const g of [tone.gain, wind.gain]) { g.cancelScheduledValues(at); g.setTargetAtTime(0, at, fade / 3); }
        if (fresh) for (const o of oscs) o.start(at); for (const s of out.live) s.stop(at + fade * 2.5 + 0.02);
      },
    };
  }
  protected channel(gain: number, pan: number, verb: number): Out {
    const ctx = this.ctx!, g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain(); g.gain.value = gain; p.pan.value = pan; w.gain.value = verb; g.connect(p); p.connect(this.sfx); p.connect(w); w.connect(this.verb);
    return { dest: g, live: new Set(), music: false, onEmpty: () => { g.disconnect(); p.disconnect(); w.disconnect(); } };
  }

  // ── the band
  protected band(): Epoch {
    const ctx = this.ctx!, node = (to: AudioNode, v = 1) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const drums = node(this.drums), music = node(this.music), keys = node(this.thinK), wet = node(this.verb, 0.45), pump = node(music), nodes = [drums, music, keys, wet, pump];
    // the hall has its own door, because its way does not lead through the big one
    const send = (to: AudioNode, amount: number) => { const g = node(to), w = node(wet, amount * 0.3); g.connect(w); nodes.push(g, w); return g; }, out = (dest: AudioNode): Out => ({ dest, live: new Set(), music: true });
    return { nodes, pump, drums: out(drums), low: out(pump), keys: out(send(keys, 0.4)), /* the tune is the last to go */ lead: { ...out(send(music, 0.4)), most: CROWD + 14 } };
  }
  /** Everything under way falls silent within `fade` s and is freed. */
  protected disband(e: Epoch, fade: number) {
    const now = this.ctx!.currentTime, outs = [e.drums, e.low, e.keys, e.lead].filter((o) => o.live.size); let n = outs.length; const free = () => { for (const x of e.nodes) x.disconnect(); };
    for (const x of e.nodes) { x.gain.cancelScheduledValues(now); x.gain.setTargetAtTime(0, now, fade / 4); }
    if (!n) free(); for (const o of outs) { o.onEmpty = () => { if (!--n) free(); }; for (const s of o.live) s.stop(now + fade * 1.6); }
  }
  protected play(x: Note, t: number, e: Epoch) {
    const g = x.g, f = hz(x.m + this.song), d = x.len * this.dur, dr = e.drums, low = e.low, keys = e.keys, lead = e.lead;
    switch (x.v) {
      case 'kick': this.t(dr, t, { freq: 160, to: 50, glide: 0.08, dur: 0.22, gain: 0.85 * g, attack: 0.002, hold: 0.03 }); this.n(dr, t, { dur: 0.02, gain: 0.2 * g, attack: 0.001, filter: { type: 'highpass', freq: 2500 } }); e.pump.gain.setTargetAtTime(1 - 0.45 * Math.min(1, g), t, 0.005); e.pump.gain.setTargetAtTime(1, t + 0.04, 0.06); break;
      case 'snare': this.t(dr, t, { type: 'triangle', freq: 215, to: 165, dur: 0.1, gain: 0.36 * g }); this.n(dr, t, { dur: 0.16, gain: 0.38 * g, attack: 0.002, filter: { type: 'bandpass', freq: 2300, q: 0.6 } }); break;
      case 'brush': this.n(dr, t, { dur: 0.09, gain: 0.3 * g, attack: 0.008, filter: { type: 'bandpass', freq: 3200, q: 0.7 } }); break;
      case 'clap': for (let i = 0; i < 3; i++) this.n(dr, t + i * 0.011, { dur: i === 2 ? 0.13 : 0.02, gain: 0.3 * g, attack: 0.001, filter: { type: 'bandpass', freq: 1500, q: 1.1 } }); break;
      case 'hat': this.n(dr, t, { dur: 0.045, gain: 0.17 * g, attack: 0.002, filter: { type: 'highpass', freq: 7000 } }); break;
      case 'tom': this.t(dr, t, { freq: hz(x.m) * 1.6, to: hz(x.m), glide: 0.07, dur: 0.28, gain: 0.6 * g, attack: 0.002 }); this.n(dr, t, { dur: 0.05, gain: 0.16 * g, filter: { type: 'lowpass', freq: 1300 } }); break;
      case 'timp': this.t(dr, t, { freq: f * 1.12, to: f, glide: 0.04, dur: 0.4, gain: 0.5 * g, attack: 0.003 }); this.t(dr, t, { type: 'triangle', freq: f * 1.5, dur: 0.16, gain: 0.16 * g, attack: 0.002 }); break;
      case 'crash': this.n(dr, t, { dur: 1.2, gain: 0.2 * g, attack: 0.002, filter: { type: 'highpass', freq: 4200 } }); break;
      case 'mill': // wood on wood, two sizes
        this.t(dr, t, { type: 'triangle', freq: x.m ? 640 : 860, to: x.m ? 560 : 780, dur: 0.07, gain: 0.5 * g, attack: 0.001 }); this.n(dr, t, { dur: 0.05, gain: 1.5 * g, attack: 0.001, filter: { type: 'bandpass', freq: x.m ? 1300 : 1900, q: 6 } }); break;
      case 'bass': this.t(low, t, { type: 'triangle', freq: f, dur: Math.min(d, 0.9) + 0.08, gain: 0.42 * g, attack: 0.004 }); this.t(low, t, { type: 'sawtooth', freq: f * 2, dur: Math.min(d, 0.4), gain: 0.14 * g, attack: 0.003, filter: { type: 'lowpass', freq: 1700, to: 300, q: 1.5 } }); break; // plucked
      case 'tuba': // cheeks full of air: it scoops up into the note, and growls an octave higher for small loudspeakers
        this.t(low, t, { type: 'triangle', freq: f * 0.94, to: f, glide: 0.05, dur: d + 0.05, gain: 0.44 * g, attack: 0.022, hold: d * 0.5 });
        this.t(low, t, { type: 'sawtooth', freq: f * 0.94, to: f, glide: 0.05, dur: d + 0.05, gain: 0.2 * g, attack: 0.025, hold: d * 0.45, filter: { type: 'lowpass', freq: 260, to: 850, time: 0.07, q: 1.5 } }); break;
      case 'honk': this.t(low, t, { type: 'sawtooth', freq: f * 2 * 0.9, to: f * 2, glide: 0.04, dur: d + 0.05, gain: 0.3 * g, attack: 0.01, hold: d * 0.4, filter: { type: 'bandpass', freq: 380, to: 900, time: 0.05, q: 1.6 } }); break; // the clown's shoe
      case 'pad': for (const detune of [-8, 8]) this.t(low, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.2, gain: 0.03 * g, attack: 0.18, hold: d * 0.65, filter: { type: 'lowpass', freq: 1500, q: 0.3 } }); break;
      case 'choir': this.t(lead, t, { type: 'sawtooth', freq: f * 2, detune: x.m % 5 * 3 - 6, dur: d + 0.2, gain: 0.11 * g, attack: 0.15, hold: d * 0.6, filter: { type: 'bandpass', freq: 620, to: 1050, time: Math.min(2, d * 0.5), q: 1.6 } }); break;
      case 'pah': this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.14, gain: 0.1 * g, attack: 0.01, filter: { type: 'lowpass', freq: 700, to: 2200, time: 0.04, q: 1.2 } }); break;
      case 'pluck': this.t(keys, t, { type: 'triangle', freq: f, dur: 0.3, gain: 0.24 * g, attack: 0.002 }); this.t(keys, t, { type: 'sawtooth', freq: f, dur: 0.15, gain: 0.13 * g, attack: 0.002, filter: { type: 'lowpass', freq: 4600, to: 500, time: 0.1, q: 1.5 } }); break;
      case 'chime': this.t(keys, t, { freq: f, dur: Math.min(1.2, d + 0.25), gain: 0.24 * g, attack: 0.002 }); this.t(keys, t, { freq: f * 3.98, dur: 0.09, gain: 0.055 * g, attack: 0.001 }); break; // music box
      case 'glass': // a wet finger on the rim
        this.t(lead, t, { freq: f, dur: d + 0.35, gain: 0.2 * g, attack: 0.03, hold: d * 0.5, vib: { rate: 5.2, depth: 9 } }); this.t(lead, t, { type: 'triangle', freq: f * 2, dur: d * 0.7 + 0.15, gain: 0.05 * g, attack: 0.004 }); break;
      case 'wire': // steel: it starts sharp and falls into tune, and it buzzes
        this.t(keys, t, { type: 'sawtooth', freq: f * 1.025, to: f, glide: 0.035, dur: Math.min(d, 0.5) + 0.12, gain: 0.16 * g, attack: 0.001, filter: { type: 'bandpass', freq: Math.min(5200, f * 5), to: f * 2, time: 0.16, q: 1.1 } }); this.t(keys, t, { type: 'triangle', freq: f, dur: Math.min(d, 0.5) + 0.12, gain: 0.13 * g, attack: 0.002 }); break;
      case 'reed': // a bassoon that tries not to laugh
        this.t(lead, t, { type: 'square', freq: f * 0.96, to: f, glide: 0.03, dur: Math.max(0.09, d * 0.8), gain: 0.12 * g, attack: 0.008, hold: d * 0.4, filter: { type: 'bandpass', freq: 760, to: 1300, time: 0.04, q: 0.8 } }); this.t(lead, t, { type: 'triangle', freq: f, dur: Math.max(0.09, d * 0.8), gain: 0.12 * g, attack: 0.006, hold: d * 0.3 }); break;
      case 'fiddle': { // bow on gut: a slide into long notes, a body around 1 kHz
        const long = d > 0.3; this.t(lead, t, { type: 'sawtooth', freq: long ? f * 0.965 : f, to: f, glide: 0.05, dur: d + 0.05, gain: 0.2 * g, attack: long ? 0.03 : 0.012, hold: d * 0.7, vib: long ? { rate: 6, depth: 20 } : undefined, filter: { type: 'lowpass', freq: 2200, to: 4200, time: 0.05, q: 1.4 } });
        this.t(lead, t, { type: 'sawtooth', freq: f, detune: 9, dur: d + 0.03, gain: 0.12 * g, attack: 0.02, hold: d * 0.6, filter: { type: 'bandpass', freq: 1100, q: 1.5 } }); break;
      }
      case 'brass': for (const detune of [-7, 7]) this.t(lead, t, { type: 'sawtooth', freq: f, detune, dur: d + 0.05, gain: 0.115 * g, attack: 0.014, hold: d * 0.65, filter: { type: 'lowpass', freq: 800, to: 3400, time: 0.07, q: 1 } }); this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.05, gain: 0.1 * g, attack: 0.012, hold: d * 0.6 }); break;
      case 'second': this.t(lead, t, { type: 'sawtooth', freq: f, detune: -4, dur: d + 0.05, gain: 0.1 * g, attack: 0.02, hold: d * 0.6, filter: { type: 'lowpass', freq: 700, to: 2000, time: 0.08 } }); break;
      case 'soft': this.t(lead, t, { type: 'triangle', freq: f, dur: d + 0.12, gain: 0.24 * g, attack: 0.02, hold: d * 0.4 }); break;
    }
  }
}
