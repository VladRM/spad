/**
 * The desk that all parts of the way share: mixer, limiter, one-shot and held voices, the way the music makes room, and the life of the audio device.
 * What a part sounds like stays with the part: its song, its instruments, its noises, its warnings. How its desk is built is said once, in a `Desk`.
 */
import { CEILING, hz } from './level.ts';

const KEY = 'cavaler.sunet'; // the same switch as everywhere
const LOUD = 0.8;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ───────────────────────── what is asked of the desk
/** What a held voice sounds like at one instant: a tone (midi, level, lowpass) and moving air (band, level), and its place left-right. */
export interface Shape { m: number; tone: number; cut: number; air: number; wind: number; pan: number }
/** Where sources go, and which of them still sound. `most`: its own limit of sources instead of the one of the desk. */
export interface Out { dest: AudioNode; live: Set<AudioScheduledSourceNode>; music: boolean; most?: number; onEmpty?: () => void }
interface Filt { type: BiquadFilterType; freq: number; to?: number; time?: number; q?: number }
export interface Wave { rate: number; depth: number; /** rate at the end */ to?: number }
export interface Sound { dur: number; gain: number; attack?: number; /** seconds at full level after the attack */ hold?: number; filter?: Filt; /** loudness shakes; depth 0..1 */ trem?: Wave; /** stays in tune in a hit-stop */ pure?: boolean }
export interface Tone extends Sound { type?: OscillatorType; freq: number; to?: number; glide?: number; detune?: number; vib?: Wave }
export interface Noise extends Sound { rate?: number }
/** A voice that sounds as long as the view feeds it. */
export interface Held { set(s: Shape, t: number, tc?: number): void; close(fade?: number, at?: number): void }
/** The band from one start to the next silence: its own doors, so that it can fade out while the next one begins. */
export interface Epoch { nodes: GainNode[]; pump: GainNode; drums: Out; low: Out; keys: Out; lead: Out }

/** What differs between the desks of the parts. */
export interface Desk {
  limiter: { threshold: number; ratio: number; attack: number; release: number };
  /** Hz under which nothing passes: what no small loudspeaker can play would only push the limiter. */ floor?: number;
  /** How far under CEILING the clipper stays. */ spare: number;
  /** The room: seconds, how bright its noise is (0..1), how steeply it dies away, level. */ hall: { seconds: number; bright: number; decay: number; level: number };
  /** Level of the band, and of its drums. */ music: number; drums: number;
  /** Lowpass over the band when nothing muffles it, Hz. */ open: number;
  /** More sources than this at once: first the music is thinned out, then the noises. `lead`: the tune is the last of the music to go. */ crowd: { music: number; all: number; lead?: number };
  /** Seconds: the band steps back, comes back after a dip, follows a new bed. */ duck: { down: number; up: number; bed: number };
  /** Of a held voice, when nothing is said: echo, and seconds in which it follows. */ held: { verb: number; follow: number };
  /** How much of the keys and of the lead goes into the room. */ wet: { keys: number; lead: number };
  /** Seconds in which the band goes when the music is switched off. */ leave: number;
  /** `gate`: a door before the whole band. `thin`: also one for the drums and one for the keys, which slow motion half closes. */ doors: 'none' | 'gate' | 'thin';
  /** Noises bend with the clock (`bend`). What shakes a voice is then a source of its own: it counts, and held voices have a stage for it. */ bends: boolean;
}

/** `View`: what the part shows; `Tune`: what setMusic() takes; `Hum`: names of the held voices. */
export abstract class Synth<View, Tune extends string, Hum extends string> {
  protected ctx: BaseAudioContext | null = null; private readonly offline: boolean; private isMuted = false;
  protected master!: GainNode; protected sfx!: GainNode; protected verb!: GainNode; protected noiseBuf!: AudioBuffer;
  /** Last node before the loudspeaker. */
  private out!: AudioNode; private film: MediaStreamAudioDestinationNode | null = null;
  protected tone!: BiquadFilterNode; protected duck!: GainNode; protected drums!: GainNode; protected music!: GainNode;
  /** Only where Desk.doors has them. */
  protected gate!: GainNode; protected thinD!: GainNode; protected thinK!: GainNode;
  /** Only where Desk.bends: one control for the pitch of every noise under way, in cents; hit-stop and slow motion pull it down. */
  protected bend!: ConstantSourceNode;
  private timer: ReturnType<typeof setInterval> | null = null; /** when update() last came, ms */ protected fed = 0; protected view: View | null = null;
  protected wanted: Tune | null = null; protected epoch: Epoch | null = null; /** silence before the band comes back, s */ protected cut = 0;
  private dip = { depth: 1, until: 0 }; private bed = 1; private muffled: number;
  protected held: Partial<Record<Hum, Held>> = {};
  /** Sources not yet freed, and the most there have been. */
  live = 0; peak = 0;

  /** Pass a context only to render offline (tests); the game calls unlock() from a click. */
  constructor(private readonly desk: Desk, ctx?: BaseAudioContext) {
    try { this.isMuted = localStorage.getItem(KEY) === 'off'; } catch { /* private mode */ }
    this.muffled = desk.open; this.offline = !!ctx; if (ctx) this.build(ctx);
  }

  // ── what every part does in its own way
  /** Schedule the music that starts in the next `ahead` seconds. */
  abstract pump(ahead?: number): void;
  /** Ends what sounds only as long as the game feeds it: left without a word, it would hum on in the menus. */
  protected abstract hush(): void;

  // ── life
  unlock() {
    try {
      if (!this.ctx) this.build(new AudioContext());
      if (!this.offline) {
        void (this.ctx as AudioContext).resume(); if (!this.timer) document.addEventListener('visibilitychange', this.nap);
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
    this.isMuted = m; try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch { /* private mode */ }
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m ? 0 : LOUD, this.ctx.currentTime, 0.02); if (m) { this.hush(); this.stopMusic(0.1); }
  }
  /** Stop everything and release the audio device. */
  dispose() {
    if (this.timer) { clearInterval(this.timer); document.removeEventListener('visibilitychange', this.nap); }
    this.timer = null; this.wanted = null;
    if (this.ctx) { this.hush(); this.stopMusic(0.05); if (!this.offline) void (this.ctx as AudioContext).close(); }
    this.ctx = this.film = this.view = null;
  }
  protected ready() { return !!this.ctx && !this.isMuted && (this.offline || this.ctx.state === 'running'); }
  /** Seconds from the desk to the ear: a warning is heard when it is due, not when the loudspeaker gets to it. */
  protected late() { return this.offline ? 0 : Math.min(0.12, (this.ctx as AudioContext).outputLatency || 0); }

  private build(ctx: BaseAudioContext) {
    this.ctx = ctx; const { limiter, floor, spare, hall: room, doors, ...d } = this.desk, gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    // everything -> limiter -> soft clipper (hard guarantee against peaks)
    const clip = ctx.createWaveShaper(), curve = new Float32Array(2049), knee = 0.6, top = CEILING - spare - knee;
    for (let i = 0; i < curve.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < knee ? a : knee + top * Math.tanh((a - knee) / top)); }
    clip.curve = curve; clip.connect(ctx.destination); this.out = clip;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = limiter.threshold; lim.knee.value = 6; lim.ratio.value = limiter.ratio; lim.attack.value = limiter.attack; lim.release.value = limiter.release; lim.connect(clip);
    let end: AudioNode = lim; if (floor) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = floor; f.Q.value = 0.6; f.connect(lim); end = f; }
    this.master = gain(this.isMuted ? 0 : LOUD, end); this.sfx = gain(1, this.master);
    // the band: drums and the rest -> doors -> duck -> muffler
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = d.open; this.tone.Q.value = 0.4; this.tone.connect(gain(d.music, this.master));
    this.duck = gain(1, this.tone); let door = this.duck; if (doors !== 'none') door = this.gate = gain(1, this.duck);
    this.music = gain(1.4, door); if (doors === 'thin') { this.thinD = gain(1, door); this.thinK = gain(1, this.music); } this.drums = gain(d.drums, doors === 'thin' ? this.thinD : door);
    // one room for everything: decaying soft noise as impulse
    const hall = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * room.seconds), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const s = ir.getChannelData(c); let soft = 0; for (let i = 0; i < len; i++) { soft += room.bright * (Math.random() * 2 - 1 - soft); s[i] = soft * (1 - i / len) ** room.decay; } }
    hall.buffer = ir; hall.connect(gain(room.level, this.master)); this.verb = gain(1, hall);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const n = this.noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    if (d.bends) { this.bend = ctx.createConstantSource(); this.bend.offset.value = 0; this.bend.start(); }
  }

  // ── building blocks
  /** From the source through filter and tremolo to its envelope; everything is freed when it ends. */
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
  protected lfo(out: Out, w: Wave, depth: number, to: AudioParam, t: number, dur: number, nodes: AudioNode[]) {
    const ctx = this.ctx!, l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = w.rate; if (w.to) { l.frequency.setValueAtTime(w.rate, t); l.frequency.exponentialRampToValueAtTime(w.to, t + dur); }
    d.gain.value = depth; l.connect(d); d.connect(to); l.start(t); l.stop(t + dur + 0.02); nodes.push(d); if (this.desk.bends) this.count(out, l, []); else nodes.push(l);
  }
  protected count(out: Out, src: AudioScheduledSourceNode, nodes: AudioNode[]) {
    out.live.add(src); this.peak = Math.max(this.peak, ++this.live);
    src.onended = () => { this.live--; src.disconnect(); for (const n of nodes) n.disconnect(); out.live.delete(src); if (!out.live.size) out.onEmpty?.(); };
  }
  protected crowded(out: Out) { const { music, all } = this.desk.crowd; return this.live >= (out.most ?? (out.music ? music : all)); }
  /** One tone at `at`. */
  protected t(out: Out, at: number, o: Tone) {
    if (this.crowded(out)) return;
    const ctx = this.ctx!, t = Math.max(at, ctx.currentTime), osc = ctx.createOscillator(), extra: AudioNode[] = [];
    osc.type = o.type ?? 'sine'; osc.frequency.value = o.freq; osc.frequency.setValueAtTime(o.freq, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide ?? o.dur)); if (o.detune) osc.detune.value = o.detune;
    if (o.vib) this.lfo(out, o.vib, o.vib.depth, osc.detune, t, o.dur, extra);
    if (this.desk.bends && !out.music && !o.pure) this.bend.connect(osc.detune);
    osc.start(t); this.voice(out, osc, o, t, extra);
  }
  /** One breath of noise at `at`, from anywhere in the buffer. */
  protected n(out: Out, at: number, o: Noise) {
    if (this.crowded(out)) return;
    const ctx = this.ctx!, t = Math.max(at, ctx.currentTime), src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; if (o.rate) src.playbackRate.value = o.rate;
    src.start(t, Math.random() * 1.8); this.voice(out, src, o, t);
  }
  /** Oscillators at fixed ratios under one lowpass + a band of noise, silent until set(). With shake.to the shaking follows `k` of the shape (0..1). */
  protected hold(types: readonly OscillatorType[], ratios: readonly number[], shake: Wave | null = null, verb = this.desk.held.verb, q = 2, dest: AudioNode = this.sfx): Held {
    const ctx = this.ctx!, t = ctx.currentTime, pan = ctx.createStereoPanner(), wet = ctx.createGain(), low = ctx.createBiquadFilter(), tone = ctx.createGain(), band = ctx.createBiquadFilter(), wind = ctx.createGain(), src = ctx.createBufferSource();
    pan.connect(dest); if (verb) { pan.connect(wet); wet.connect(this.verb); } wet.gain.value = verb; low.type = 'lowpass'; low.Q.value = 1.5; band.type = 'bandpass'; band.Q.value = q; tone.gain.value = wind.gain.value = 0;
    tone.connect(pan); band.connect(wind); wind.connect(pan); src.buffer = this.noiseBuf; src.loop = true; src.connect(band);
    const all: AudioNode[] = [low, tone, band, wind, wet, pan], out: Out = { dest: pan, live: new Set(), music: false, onEmpty: () => { for (const n of all) n.disconnect(); } };
    const oscs = types.map((type) => { const o = ctx.createOscillator(); o.type = type; o.connect(low); this.count(out, o, []); return o; }); this.count(out, src, []); src.start(t, Math.random());
    let rate: AudioParam | null = null;
    if (this.desk.bends) {
      const am = ctx.createGain(); low.connect(am); am.connect(tone); all.push(am);
      if (shake) { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = shake.rate; rate = l.frequency; d.gain.value = shake.depth / 2; am.gain.value = 1 - shake.depth / 2; l.connect(d); d.connect(am.gain); l.start(t); all.push(d); this.count(out, l, []); }
    } else low.connect(tone);
    let fresh = true; const go = (p: AudioParam, v: number, at: number, tc: number) => { if (fresh) p.setValueAtTime(v, at); else p.setTargetAtTime(v, at, tc); };
    return {
      set: (s, at, tc = this.desk.held.follow) => {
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
  protected drop(k: Hum, fade: number) { const h = this.held[k]; if (h) { h.close(fade); delete this.held[k]; } }
  /** The way of one noise: level, place, echo. `to`, `over`: from `at` on it travels to another side in so many seconds. */
  protected channel(gain: number, pan: number, verb: number, at = 0, to = pan, over = 0): Out {
    const ctx = this.ctx!, g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain(); g.gain.value = gain; p.pan.value = pan; if (over) { p.pan.setValueAtTime(pan, at); p.pan.linearRampToValueAtTime(to, at + over); }
    w.gain.value = verb; g.connect(p); p.connect(this.sfx); p.connect(w); w.connect(this.verb);
    return { dest: g, live: new Set(), music: false, onEmpty: () => { g.disconnect(); p.disconnect(); w.disconnect(); } };
  }

  // ── the band makes room
  /** Lower the music for a moment; a weaker dip never cancels a deeper one. */
  protected dipTo(depth: number, seconds: number) {
    const t = this.ctx!.currentTime, { down, up } = this.desk.duck; if (depth >= 1 || (t < this.dip.until && depth > this.dip.depth)) return;
    this.dip.depth = depth; this.dip.until = t + seconds; const g = this.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(depth * this.bed, t, down); g.setTargetAtTime(this.bed, t + seconds, up);
  }
  /** How loud the band is as long as nothing dips it: lower under a warning. */
  protected setBed(b: number) {
    if (b === this.bed) return;
    this.bed = b; const t = this.ctx!.currentTime, g = this.duck.gain, { up, bed } = this.desk.duck;
    if (t >= this.dip.until) { g.cancelScheduledValues(t); g.setTargetAtTime(b, t, bed); } else { g.cancelScheduledValues(this.dip.until); g.setTargetAtTime(b, this.dip.until, up); }
  }
  /** The band under water: lowpass at `freq` Hz (Desk.open = clear). */
  protected muffle(freq: number, t: number, tc: number) { if (freq === this.muffled) return; this.muffled = freq; const f = this.tone.frequency; f.cancelScheduledValues(t); f.setTargetAtTime(freq, t, tc); }

  // ── music
  setMusic(on: Tune | null) { this.wanted = on; if (!on) { if (this.ctx) this.stopMusic(this.desk.leave); } else this.pump(); }
  /** The band falls silent at once and comes back on a beat after `silence` s with what belongs to the new moment. */
  protected breakOff(silence = 0.25) { if (this.epoch) { this.stopMusic(0.09); this.cut = silence; } }
  protected startMusic(): Epoch {
    const ctx = this.ctx!, { doors, wet: { keys, lead }, crowd } = this.desk, node = (to: AudioNode, v = 1) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    // the room has its own door, because its way does not lead through the big one
    const drums = node(this.drums), music = node(this.music), wet = node(this.verb, 0.45), pump = node(music), nodes = [drums, music, wet, pump]; let hands = music; if (doors === 'thin') nodes.push(hands = node(this.thinK));
    const send = (to: AudioNode, amount: number) => { const g = node(to), w = node(wet, amount); g.connect(w); nodes.push(g, w); return g; }, out = (dest: AudioNode, most?: number): Out => ({ dest, live: new Set(), music: true, most });
    return { nodes, pump, drums: out(drums), low: out(pump), keys: out(send(hands, keys)), lead: out(send(music, lead), crowd.lead) };
  }
  /** Everything of the band under way falls silent within `fade` s and is freed. */
  protected stopMusic(fade: number) {
    const e = this.epoch; if (!e) return; this.epoch = null;
    const now = this.ctx!.currentTime, outs = [e.drums, e.low, e.keys, e.lead].filter((o) => o.live.size); let n = outs.length; const free = () => { for (const x of e.nodes) x.disconnect(); };
    for (const x of e.nodes) { x.gain.cancelScheduledValues(now); x.gain.setTargetAtTime(0, now, fade / 4); }
    if (!n) free(); for (const o of outs) { o.onEmpty = () => { if (!--n) free(); }; for (const s of o.live) s.stop(now + fade * 1.6); }
  }
}
