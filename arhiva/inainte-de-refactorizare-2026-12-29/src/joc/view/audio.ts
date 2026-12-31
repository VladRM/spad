/** All game sound, synthesised with WebAudio: effects, enemy voices and a generative loop per level. */
import { SPOKEN } from '../../ui/voices.ts';
import type { AttackId, BattleEvent, BattleView, EnemyId, Level, Text } from '../types.ts';

export type MusicId = 'map' | EnemyId;
const KEY = 'cavaler.sunet';
/** Output never goes above this: the last node of the chain is a soft clipper. */
export const CEILING = 0.85;

// ───────────────────────── pure parts: pitches, music patterns, scheduler
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const SCALES = {
  major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10],
} as const;
/** Note of a scale by degree, any integer: degrees past the end go up an octave. */
export function degree(root: number, scale: readonly number[], d: number) {
  const n = scale.length, i = ((d % n) + n) % n;
  return root + scale[i] + 12 * Math.floor(d / n);
}
/** Pitch of the n-th success in a row (0 = first): climbs a pentatonic scale, then stays. */
export const comboMidi = (n: number) => degree(72, SCALES.major, Math.max(0, Math.min(9, n)));
/** Times of the three count-in pips before an impact `ms` away, as ms before it: "ta, ta, ta, clang". */
export function pips(ms: number) {
  const gap = Math.min(420, ms / 4);
  return [3 * gap, 2 * gap, gap];
}

export interface MusicSpec {
  bpm: number; root: number; scale: readonly number[];
  /** One chord (scale degree) per bar of 8 eighth notes. */
  chords: number[];
  /** Melody over two bars, degrees above the chord; null = silence. */
  tune: (number | null)[];
  lead: OscillatorType; drums: number;
}
const _ = null;
export const MUSIC: Record<MusicId, MusicSpec> = {
  map: { bpm: 84, root: 60, scale: SCALES.major, chords: [0, 3, 1, 2], lead: 'sine', drums: 0,
    tune: [2, _, 4, _, 5, _, 4, _, 2, _, 1, _, 0, _, _, _] },
  dummy: { bpm: 96, root: 60, scale: SCALES.mixo, chords: [0, 3, 0, 4], lead: 'triangle', drums: 1,
    tune: [0, _, 2, 2, 4, _, 2, _, 5, _, 4, _, 2, _, _, _] },
  crab: { bpm: 102, root: 57, scale: SCALES.lydian, chords: [0, 1, 0, 4], lead: 'sine', drums: 1,
    tune: [4, 2, _, 4, 7, _, _, _, 6, 4, _, 3, 2, _, _, _] },
  beetle: { bpm: 108, root: 55, scale: SCALES.dorian, chords: [0, 3, 0, 6], lead: 'triangle', drums: 2,
    tune: [0, _, 0, 2, _, 3, 4, _, 6, _, 4, _, 3, 2, _, _] },
  scorpion: { bpm: 116, root: 52, scale: SCALES.minor, chords: [0, 3, 2, 4], lead: 'square', drums: 2,
    tune: [0, 2, _, 4, _, 2, 5, _, 4, _, 3, 2, _, 4, _, _] },
  dragon: { bpm: 122, root: 50, scale: SCALES.dorian, chords: [0, 6, 3, 4], lead: 'triangle', drums: 2,
    tune: [0, _, 4, _, 7, 6, 4, _, 5, _, 4, 2, 4, _, _, _] },
};
export type VoiceId = 'bass' | 'pad' | 'arp' | 'lead' | 'kick' | 'hat';
export interface MusicNote { voice: VoiceId; midi: number; /** length in eighth notes */ len: number; vel: number }
/** What sounds on eighth note number `step`. `intensity` 0..2 follows the phase of the level. */
export function stepNotes(spec: MusicSpec, step: number, intensity: number): MusicNote[] {
  const inBar = step % 8, chord = spec.chords[Math.floor(step / 8) % spec.chords.length];
  const note = (voice: VoiceId, d: number, octave: number, len: number, vel: number) =>
    out.push({ voice, midi: degree(spec.root, spec.scale, d) + 12 * octave, len, vel });
  const out: MusicNote[] = [];
  if (inBar === 0) { note('bass', chord, -2, 3, 1); for (const i of [0, 2, 4]) note('pad', chord + i, 0, 8, 0.5); }
  if (inBar === 4) note('bass', chord + (intensity > 0 ? 4 : 0), -2, 3, 0.8);
  if (inBar % 2 === 1 || intensity > 1) note('arp', chord + [0, 2, 4, 2][Math.floor(inBar / 2)], 0, 1, 0.45);
  // the tune waits for every other pair of bars until the fight gets going
  const d = spec.tune[step % spec.tune.length];
  if (d !== null && (intensity > 0 || Math.floor(step / 16) % 2 === 1)) note('lead', chord + d, 1, 1.5, 0.8);
  const drums = spec.drums ? spec.drums + intensity : 0;
  if (drums && inBar % 4 === 0) note('kick', 0, -2, 1, 0.8);
  if (drums > 1 && inBar % 4 === 2) note('hat', 0, 0, 1, 0.6);
  if (drums > 3 && inBar % 2 === 1) note('hat', 0, 0, 1, 0.3);
  return out;
}
/** Look-ahead scheduler: which steps start before now+ahead. After a stall the missed steps are dropped, not played in a burst. */
export function dueSteps(next: number, step: number, now: number, ahead: number, dur: number) {
  if (next < now - dur) { const skip = Math.ceil((now - next) / dur); next += skip * dur; step += skip; }
  const due: { step: number; at: number }[] = [];
  for (; next < now + ahead; next += dur, step++) due.push({ step, at: next });
  return { due, next, step };
}

// ───────────────────────── enemy and helper voices: toy robot chirps
interface Voice { base: number; wave: OscillatorType; bend: number; syl: number; wobble: number }
const HELPER: Voice = { base: 79, wave: 'triangle', bend: 3, syl: 0.065, wobble: 0 };
export const VOICES: Record<EnemyId, Voice> = {
  dummy: { base: 62, wave: 'square', bend: -2, syl: 0.09, wobble: 0 },
  crab: { base: 67, wave: 'square', bend: 5, syl: 0.07, wobble: 14 },
  beetle: { base: 52, wave: 'sawtooth', bend: -4, syl: 0.11, wobble: 22 },
  scorpion: { base: 72, wave: 'square', bend: 7, syl: 0.055, wobble: 30 },
  dragon: { base: 47, wave: 'sawtooth', bend: 4, syl: 0.14, wobble: 8 },
};
/** Colour of the air moving while an attack winds up: centre of a band of noise at the start and at the end. */
const AIR: Record<AttackId, [number, number]> = {
  beam: [700, 1800], claw: [300, 900], horn: [160, 500], bolt: [1200, 3400], fire: [240, 1300], wing: [180, 1100],
};

// ───────────────────────── the synth
/** A set of sources that can be silenced and freed together. */
interface Group { out: GainNode; live: number; closed: boolean }
interface Blip {
  at: number; dur: number; gain?: number; attack?: number;
  type?: OscillatorType; f?: number; to?: number;
  filter?: BiquadFilterType; cut?: number; cutTo?: number; q?: number;
  wet?: number; group?: Group;
}
const LOW = 0.0001;
const AHEAD = 0.25;
const LOUD = 1.1;
const BED = 0.24; // music level, well under the effects

export class GameAudio {
  private ctx: BaseAudioContext | null = null;
  private offline: boolean;
  private master!: GainNode;
  private sfx!: GainNode;
  private music!: GainNode;
  private reverb!: GainNode;
  private noiseBuf!: AudioBuffer;
  /** Last node before the loudspeaker. */
  private out!: AudioNode;
  private film: MediaStreamAudioDestinationNode | null = null;
  /** When update() was last called (performance.now()). */
  private fed = 0;
  private isMuted = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private wanted: MusicId | null = null;
  private track: { id: MusicId; group: Group; next: number; step: number } | null = null;
  private intensity = 0;
  private wind: { group: Group; end: number } | null = null;
  private drone: { group: Group; oscs: OscillatorNode[]; filter: BiquadFilterNode } | null = null;
  private hum: { group: Group; oscs: OscillatorNode[]; filter: BiquadFilterNode } | null = null;
  private tip: { t: number; x: number; y: number } | null = null;
  private speed = 0;
  private combo = 0;
  private plate = 0;
  private enemy: EnemyId = 'dummy';
  /** Sources not yet freed. */
  live = 0;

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
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : LOUD, this.ctx.currentTime, 0.02);
    if (m) this.quiet();
  }

  private build(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    // master -> compressor -> soft clipper (hard guarantee against peaks)
    const clip = ctx.createWaveShaper(), curve = new Float32Array(2049), knee = 0.6, room = CEILING - knee;
    for (let i = 0; i < curve.length; i++) {
      const x = i / 1024 - 1, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < knee ? a : knee + room * Math.tanh((a - knee) / room));
    }
    clip.curve = curve;
    clip.connect(ctx.destination); this.out = clip;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -12; lim.knee.value = 8; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2;
    lim.connect(clip);
    this.master = gain(this.isMuted ? 0 : LOUD, lim);
    this.sfx = gain(1, this.master);
    this.music = gain(BED, this.master);
    // one small room shared by everything: decaying noise as impulse
    const room2 = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 0.9), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let soft = 0;
      for (let i = 0; i < len; i++) { soft += 0.45 * (Math.random() * 2 - 1 - soft); d[i] = soft * (1 - i / len) ** 3; }
    }
    room2.buffer = ir;
    room2.connect(gain(0.5, this.master));
    this.reverb = gain(1, room2);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  }

  private ready() { return !!this.ctx && !this.isMuted && (this.offline || this.ctx.state === 'running'); }

  // ── building blocks
  private group(to: AudioNode = this.sfx): Group {
    const out = this.ctx!.createGain();
    out.connect(to);
    return { out, live: 0, closed: false };
  }
  /** Fade a group out quickly and stop its sources; it frees itself when the last one ends. */
  private close(g: Group, sources: AudioScheduledSourceNode[] = [], fade = 0.03) {
    const t = this.ctx!.currentTime;
    g.closed = true;
    g.out.gain.setTargetAtTime(0, t, fade / 3);
    for (const s of sources) s.stop(t + fade * 2 + 0.02);
    if (!g.live) g.out.disconnect();
  }
  private run(src: AudioScheduledSourceNode, nodes: AudioNode[], group?: Group) {
    this.live++;
    if (group) group.live++;
    src.onended = () => {
      this.live--;
      for (const n of nodes) n.disconnect();
      if (group && --group.live === 0 && group.closed) group.out.disconnect();
    };
  }
  /** One enveloped sound: an oscillator (when f is given) or noise, optionally filtered and sent to the reverb. */
  private blip(b: Blip) {
    const ctx = this.ctx!, t0 = Math.max(b.at, ctx.currentTime), t1 = t0 + b.dur;
    const attack = Math.min(b.attack ?? 0.008, b.dur / 2);
    let src: AudioScheduledSourceNode;
    if (b.f !== undefined) {
      const o = ctx.createOscillator();
      o.type = b.type ?? 'triangle';
      o.frequency.setValueAtTime(b.f, t0);
      if (b.to) o.frequency.exponentialRampToValueAtTime(b.to, t1);
      src = o;
    } else {
      const s = ctx.createBufferSource();
      s.buffer = this.noiseBuf; s.loop = true;
      src = s;
    }
    const nodes: AudioNode[] = [src];
    let head: AudioNode = src;
    if (b.filter) {
      const f = ctx.createBiquadFilter();
      f.type = b.filter; f.Q.value = b.q ?? 0.8;
      f.frequency.setValueAtTime(b.cut ?? 1000, t0);
      if (b.cutTo) f.frequency.exponentialRampToValueAtTime(b.cutTo, t1);
      head.connect(f); nodes.push(f); head = f;
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(LOW, t0);
    g.gain.exponentialRampToValueAtTime(b.gain ?? 0.1, t0 + attack);
    g.gain.exponentialRampToValueAtTime(LOW, t1);
    head.connect(g); nodes.push(g);
    g.connect(b.group?.out ?? this.sfx);
    if (b.wet) { const w = ctx.createGain(); w.gain.value = b.wet; g.connect(w); w.connect(this.reverb); nodes.push(w); }
    this.run(src, nodes, b.group);
    src.start(t0); src.stop(t1 + 0.02);
  }
  /** A struck bell or bar: partials over one base pitch, the high ones dying first. */
  private bell(at: number, f: number, dur: number, gain: number, ratios = [1, 2.76, 5.4], wet = 0.4) {
    ratios.forEach((r, i) => { if (f * r < 9000) this.blip({ at, dur: dur / (1 + i * 0.8), f: f * r, type: 'sine', gain: gain / (1 + i * 1.6), wet }); });
  }
  private notes(at: number, midis: number[], gap: number, dur: number, gain: number, type: OscillatorType = 'triangle') {
    midis.forEach((m, i) => this.blip({ at: at + i * gap, dur, f: hz(m), type, gain, wet: 0.3 }));
  }
  /** `n` robot syllables in the given voice; `lift` in semitones, `slide` adds a melody over the syllables. */
  private chirp(v: Voice, at: number, n: number, lift = 0, slide = 0, gain = 0.07) {
    if (!SPOKEN) return;
    for (let i = 0; i < n; i++) {
      const t = at + i * v.syl * 1.15, m = v.base + lift + (slide ? slide * i : [0, 4, 2, 7, -1, 5][(i * 5 + n) % 6]);
      this.blip({ at: t, dur: v.syl, f: hz(m), to: hz(m + v.bend), type: v.wave, gain, filter: 'lowpass', cut: 2400, wet: 0.15 });
      // buzz: a slightly detuned partner beats against the first
      if (v.wobble) this.blip({ at: t, dur: v.syl, f: hz(m) + v.wobble, to: hz(m + v.bend) + v.wobble, type: v.wave, gain: gain * 0.5, filter: 'lowpass', cut: 1800 });
    }
  }

  // ── long sounds: windup, hold drone, sword hum
  private stopWind() { if (this.wind) { this.close(this.wind.group); this.wind = null; } }
  /** Rising tone plus three pips; all of it ends exactly at `end` (context time), the moment of impact. */
  private startWind(attack: AttackId, end: number) {
    this.stopWind();
    const t = this.ctx!.currentTime, dur = end - t;
    if (dur < 0.08) return;
    const group = this.group(), [a, b] = AIR[attack];
    this.blip({ at: t, dur: dur + 0.03, attack: dur - 0.01, f: hz(55), to: hz(79), type: 'triangle', gain: 0.11, group, wet: 0.15 });
    this.blip({ at: t, dur: dur + 0.03, attack: dur - 0.01, filter: 'bandpass', cut: a, cutTo: b, q: 2, gain: 0.09, group });
    pips(dur * 1000).forEach((before, i) =>
      this.blip({ at: end - before / 1000, dur: 0.11, f: hz([76, 79, 83][i]), type: 'sine', gain: 0.13, group }));
    this.wind = { group, end };
    // duck the music so the count-in is easy to hear
    this.music.gain.cancelScheduledValues(t);
    this.music.gain.setTargetAtTime(BED * 0.6, t, 0.1);
    this.music.gain.setTargetAtTime(BED, end + 0.2, 0.2);
  }
  private sustained(types: OscillatorType[], freqs: number[], cut: number) {
    const ctx = this.ctx!, group = this.group(), filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = cut; filter.Q.value = 2;
    filter.connect(group.out);
    group.out.gain.value = 0;
    const oscs = types.map((type, i) => {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = freqs[i];
      o.connect(filter);
      this.run(o, i === types.length - 1 ? [o, filter] : [o], group);
      o.start();
      return o;
    });
    return { group, oscs, filter };
  }
  private stopDrone() { if (this.drone) { this.close(this.drone.group, this.drone.oscs, 0.12); this.drone = null; } }
  private stopHum() { if (this.hum) { this.close(this.hum.group, this.hum.oscs, 0.15); this.hum = null; } this.tip = null; this.speed = 0; }
  /** Ends what sounds only as long as the fight feeds it: left without a word, it would hum on in the menus. */
  private hush() { if (this.wind || this.drone || this.hum) { this.stopWind(); this.stopDrone(); this.stopHum(); } }
  private quiet() {
    if (!this.ctx) return;
    this.hush(); this.stopTrack();
  }

  update(view: BattleView) {
    this.fed = performance.now();
    if (!this.ready()) return;
    const ctx = this.ctx!, t = ctx.currentTime, b = view.beat;
    this.enemy = view.level.id;
    this.intensity = Math.min(2, view.phase);
    this.pump();
    if (view.state !== 'fight') { this.stopWind(); this.stopDrone(); this.stopHum(); return; }

    // keep the windup glued to the core's impact time (this also restarts it after a pause)
    const attacking = b && (b.kind === 'block' || b.kind === 'hold') ? b : null;
    if (attacking && attacking.k < 1) {
      const latency = (ctx as AudioContext).outputLatency || 0;
      const end = t + (attacking.impactAt - view.now) / 1000 - latency;
      if (end - t > 0.15 && (!this.wind || Math.abs(this.wind.end - end) > 0.06)) this.startWind(attacking.attack, end);
    }
    if (this.wind && this.wind.end < t) this.stopWind();

    if (attacking?.kind === 'hold' && attacking.k >= 1 && attacking.held > 0 && attacking.held < 1) {
      this.drone ??= this.sustained(['sawtooth', 'sawtooth', 'sine'], [110, 111.5, 55], 500);
      const d = this.drone, up = 1 + attacking.held * 0.5;
      d.group.out.gain.setTargetAtTime(attacking.aligned ? 0.075 : 0.045, t, 0.08);
      d.oscs.forEach((o, i) => o.frequency.setTargetAtTime([110, 111.5, 55][i] * up, t, 0.08));
      d.filter.frequency.setTargetAtTime(attacking.aligned ? 1100 : 420, t, 0.08);
    } else this.stopDrone();

    const s = view.sword;
    if (s?.ok) {
      if (!this.tip || s.t > this.tip.t) {
        if (this.tip && s.t - this.tip.t < 250) {
          const v = Math.hypot(s.tip.x - this.tip.x, s.tip.y - this.tip.y) / ((s.t - this.tip.t) / 1000);
          this.speed += (Math.min(1, v / 9) - this.speed) * 0.45;
        }
        this.tip = { t: s.t, x: s.tip.x, y: s.tip.y };
      }
    } else this.speed *= 0.85;
    this.hum ??= this.sustained(['sawtooth', 'triangle'], [92, 138], 300);
    const h = this.hum, v = this.speed;
    h.group.out.gain.setTargetAtTime(s ? 0.012 + v * 0.07 : 0, t, 0.05);
    h.oscs[0].frequency.setTargetAtTime(92 + v * 70, t, 0.05);
    h.oscs[1].frequency.setTargetAtTime(138.6 + v * 108, t, 0.05);
    h.filter.frequency.setTargetAtTime(300 + v * 1500, t, 0.05);
  }

  private say(who: 'helper' | 'enemy', text: Text, at: number) {
    this.chirp(who === 'helper' ? HELPER : VOICES[this.enemy], at, Math.max(3, Math.min(12, Math.round(text.ro.length / 6))), 0, 0, 0.055);
  }

  onEvent(e: BattleEvent, level: Level) {
    this.enemy = level.id;
    if (e.type === 'phase' && e.index === 0 || e.type === 'retry' || e.type === 'lost' || e.type === 'hit') this.combo = 0;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry') { this.stopWind(); this.stopDrone(); this.stopHum(); }
    if (!this.ready()) return;
    const t = this.ctx!.currentTime, voice = VOICES[level.id];
    switch (e.type) {
      case 'phase':
        this.chirp(voice, t + 0.05, 3, 0, 3);
        break;
      case 'say':
        this.say(e.who, e.text, t);
        break;
      case 'windup':
        this.startWind(e.attack, t + e.ms / 1000 - ((this.ctx as AudioContext).outputLatency || 0));
        break;
      case 'turn':
        // feint: a wobbly "boing" down and up, unlike anything else
        this.blip({ at: t, dur: 0.16, f: hz(81), to: hz(69), type: 'square', gain: 0.09, filter: 'lowpass', cut: 2200 });
        this.blip({ at: t + 0.15, dur: 0.2, f: hz(69), to: hz(86), type: 'square', gain: 0.09, filter: 'lowpass', cut: 2600, wet: 0.3 });
        break;
      case 'blocked': {
        this.stopWind();
        const f = hz(comboMidi(this.combo) - 5) * (e.perfect ? 1.12 : 1);
        this.bell(t, f, e.perfect ? 0.8 : 0.55, 0.19, [1, 1.48, 2.02, 2.74, 4.1], 0.35);
        this.blip({ at: t, dur: 0.07, attack: 0.002, filter: 'bandpass', cut: 3200, q: 0.7, gain: 0.22 });
        this.blip({ at: t, dur: 0.16, f: 160, to: 70, type: 'sine', gain: 0.2 });
        // sparks: a few tiny grains, more and higher when perfect
        for (let i = 0; i < (e.perfect ? 7 : 4); i++)
          this.blip({ at: t + 0.02 + i * 0.028, dur: 0.035, attack: 0.003, filter: 'bandpass', cut: 4200 + ((i * 1700) % 3000), q: 4, gain: 0.09, wet: 0.4 });
        if (e.perfect) this.notes(t + 0.08, [comboMidi(this.combo) + 12, comboMidi(this.combo) + 19], 0.07, 0.35, 0.06, 'sine');
        else this.chirp(voice, t + 0.2, 1, 7, 0, 0.04);
        this.combo++;
        break;
      }
      case 'holdEnd':
        this.stopDrone();
        this.notes(t, [72, 79, 84], 0.06, 0.4, 0.09);
        break;
      case 'hit':
        this.stopWind(); this.stopDrone();
        this.blip({ at: t, dur: 0.28, f: 150, to: 55, type: 'sine', gain: 0.28 });
        this.blip({ at: t, dur: 0.18, filter: 'lowpass', cut: 600, cutTo: 150, gain: 0.2 });
        this.chirp(voice, t + 0.35, 4, 5, -1);
        break;
      case 'open':
        this.plate = e.step;
        this.bell(t, hz(comboMidi(e.step) + 4), 0.9, 0.14);
        this.bell(t + 0.11, hz(comboMidi(e.step) + 11), 0.8, 0.08);
        break;
      case 'cut': {
        this.blip({ at: t, dur: 0.22, attack: 0.07, filter: 'bandpass', cut: 500, cutTo: 3800, q: 1.4, gain: 0.3, wet: 0.2 });
        const f = hz(comboMidi(this.plate + this.combo) + 7);
        this.bell(t + 0.09, f, 0.5, 0.15, [1, 2.32, 3.9]);
        this.chirp(voice, t + 0.3, 2, 9, -3, 0.05);
        this.combo++;
        break;
      }
      case 'missed':
        // soft wood: no scolding sound
        this.blip({ at: t, dur: 0.13, f: 230, to: 180, type: 'sine', gain: 0.16, wet: 0.2 });
        this.blip({ at: t, dur: 0.05, filter: 'bandpass', cut: 900, q: 3, gain: 0.12 });
        if (e.why === 'time') this.blip({ at: t + 0.15, dur: 0.16, f: 180, to: 150, type: 'sine', gain: 0.11 });
        this.combo = 0;
        break;
      case 'won': {
        [67, 72, 76, 79].forEach((m, i) => this.notes(t + i * 0.13, [m], 0, 0.3, 0.13));
        for (const m of [72, 76, 79, 84]) this.blip({ at: t + 0.55, dur: 1.4, attack: 0.04, f: hz(m), gain: 0.06, wet: 0.5 });
        this.bell(t + 0.55, hz(96), 1.2, 0.05);
        this.chirp(voice, t + 1.6, 5, 4, -2, 0.05);
        break;
      }
      case 'lost':
        // slow and warm, ending upwards: "once more"
        [64, 60, 62, 67].forEach((m, i) => this.blip({ at: t + i * 0.32, dur: 0.8, attack: 0.05, f: hz(m), gain: 0.1, wet: 0.5 }));
        break;
      case 'retry':
        this.notes(t, [67, 72, 79], 0.09, 0.25, 0.1);
        break;
      case 'pause':
        this.notes(t, [69, 64], 0.13, 0.25, 0.08, 'sine');
        break;
      case 'resume':
        this.notes(t, [64, 69], 0.11, 0.22, 0.08, 'sine');
        break;
    }
  }

  // ── music
  private stopTrack() {
    if (!this.track) return;
    // notes already scheduled fade with the group and end by themselves
    this.close(this.track.group, [], 0.5);
    this.track = null;
  }
  setMusic(level: MusicId | null) {
    this.wanted = level;
    if (level !== this.track?.id) { this.intensity = 0; this.pump(); }
  }
  /** Schedule the music that starts in the next `ahead` seconds. */
  pump(ahead = AHEAD) {
    if (!this.ready()) return;
    const now = this.ctx!.currentTime;
    if (this.track && this.track.id !== this.wanted) this.stopTrack();
    if (!this.track) {
      if (!this.wanted) return;
      this.track = { id: this.wanted, group: this.group(this.music), next: now + 0.1, step: 0 };
    }
    const tr = this.track, spec = MUSIC[tr.id], dur = 30 / spec.bpm;
    const { due, next, step } = dueSteps(tr.next, tr.step, now, ahead, dur);
    tr.next = next; tr.step = step;
    for (const d of due) for (const n of stepNotes(spec, d.step, this.intensity)) this.play(n, spec, d.at, dur, tr.group);
  }
  private play(n: MusicNote, spec: MusicSpec, at: number, step: number, group: Group) {
    const dur = n.len * step, f = hz(n.midi), v = n.vel;
    switch (n.voice) {
      case 'bass': this.blip({ at, dur, f, type: 'triangle', gain: 0.17 * v, attack: 0.02, group }); break;
      case 'pad': this.blip({ at, dur: dur * 1.1, f, type: 'sawtooth', gain: 0.05 * v, attack: dur * 0.3, filter: 'lowpass', cut: 800, group, wet: 0.4 }); break;
      case 'arp': this.blip({ at, dur: dur * 0.9, f, type: 'sine', gain: 0.11 * v, group, wet: 0.3 }); break;
      case 'lead': this.blip({ at, dur, f, type: spec.lead, gain: (spec.lead === 'square' ? 0.05 : 0.11) * v, filter: 'lowpass', cut: 1900, group, wet: 0.3 }); break;
      case 'kick': this.blip({ at, dur: 0.16, f: 120, to: 48, type: 'sine', gain: 0.2 * v, group }); break;
      case 'hat': this.blip({ at, dur: 0.045, filter: 'bandpass', cut: 6000, q: 1.2, gain: 0.07 * v, group }); break;
    }
  }

  /** Stop everything and release the audio device. */
  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null; document.removeEventListener('visibilitychange', this.nap);
    this.quiet();
    if (this.ctx && !this.offline) void (this.ctx as AudioContext).close();
    this.ctx = this.film = null;
  }
}
