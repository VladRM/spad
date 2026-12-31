/**
 * Sound of the road to the guards, all of it synthesised, no files, no voices. The song (audio-song.ts) grows with the light and keeps to the feet of the hero;
 * noises (audio-fx.ts) bend with hit-stop and slow motion; alarms are held voices hung on the moment of the touch, so they end exactly there however the clock is bent.
 */
import { knocks } from '../../garzi/view/audio.ts';
import type { Kind } from '../../garzi/types.ts';
import { LAST, SPECIAL } from '../tuning.ts';
import type { RoadSounding } from '../look.ts';
import { BOUNCE, type Part, type RoadEvent, type RoadView, type Thing } from '../types.ts';
import { ALARM, dangerShape, isDanger, quietAsk, RoadNoises, TIMBRE, TRIPS, type Alarm, type AlarmShape } from './audio-fx.ts';
import { BPM, chordOf, FEET, HOME, lampNote, layerOf, LIFT, onGrid, score, sectionOf, type Chord, type Section } from './audio-song.ts';
import { clamp, OPEN, type Epoch, type Held } from './audio-synth.ts';

const AHEAD = 0.2, SIXTEENTH = 15 / BPM, /** an alarm begins so long before the touch */ FROM = 1.8;
/** Loudness of the band by section; the run also grows with its layers. */
const MIX: Record<Section, number> = { calm: 0.85, run: 1, free: 0.95, fight: 0.9, cheer: 0.9, home: 0.95, lost: 1 };
/** Left-right place on the screen: right is -x. */
export const screenPan = (v: RoadView, x: number) => clamp((v.hero.x - x) / 3.6, -0.8, 0.8);
interface Warning { key: number; what: Alarm; voice: Held | null; total: number; /** game seconds until the touch; how fast they pass now, per second of sound */ left: number; rate: number; at: number; told: boolean; knocks: number[]; next: number; seen: boolean; sealed: boolean; pan: number }
type Hum = 'raise' | 'shield' | 'storm' | 'thief' | 'lure';

export class RoadAudio extends RoadNoises implements RoadSounding {
  private timer: ReturnType<typeof setInterval> | null = null; private fed = 0; private view: RoadView | null = null; private seenAt = 0;
  // music
  private wanted: 'road' | null = null; private epoch: Epoch | null = null; private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private part: Part = 0; private layer = 0; /** light in the sword when this section began */ private had = 0; private cut = 0; private boost = false; private loose = 0;
  private harmony = { from: 0, now: null as Chord | null, was: null as Chord | null, song: 0, before: 0 };
  private door = 1; private thinned = false; private muffled = OPEN; private bent = 0;
  // noises
  private warnings: Warning[] = []; private held: Partial<Record<Hum, Held>> = {}; private shape: AlarmShape = { m: 60, tone: 0, cut: 1000, air: 1000, wind: 0, pan: 0, k: 0 };
  /** clock of the game: the lost lantern sets its light free, as in the hud */ private freeAt = Infinity; private foot = -1; private lamp = { at: -9, n: 0 }; private mood: Thing['mood']; private place: RoadView['at'] = 'run'; private rumble = 7; /** touches of the ground already heard, by pot */ private bounced = new Map<number, number>(); private near = 0; private quiet = 0;

  unlock() {
    try {
      if (!this.ctx) this.build(new AudioContext());
      if (!this.offline) {
        void (this.ctx as AudioContext).resume(); if (!this.timer) document.addEventListener('visibilitychange', this.nap);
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
  /** Nobody listens to a hidden page. */
  private readonly nap = () => { const c = this.ctx as AudioContext | null; if (c) void (document.hidden ? c.suspend() : c.resume()); };
  get muted() { return this.isMuted; }
  set muted(m: boolean) { this.store(m); if (this.ctx && m) { this.hush(); this.stopMusic(0.1); } }
  dispose() {
    if (this.timer) { clearInterval(this.timer); document.removeEventListener('visibilitychange', this.nap); }
    this.timer = null; this.wanted = null;
    if (this.ctx) { this.hush(); this.stopMusic(0.05); if (!this.offline) void (this.ctx as AudioContext).close(); }
    this.ctx = this.film = this.view = null;
  }

  // ── held voices
  private end(w: Warning, fade = 0.04) { if (!w.sealed) w.voice?.close(fade); w.sealed = true; }
  /** Ends what sounds only as long as the game feeds it: left without a word, it would hum on in the menus. */
  private hush() { if (!this.ctx) return; for (const w of this.warnings) this.end(w); this.warnings.length = 0; this.forget(); this.setBed(1); for (const k in this.held) this.drop(k as Hum, 0.1); }
  private drop(k: Hum, fade: number) { const h = this.held[k]; if (h) { h.close(fade); delete this.held[k]; } }

  private heed(v: RoadView, key: number, what: Alarm, left: number, pan: number, t: number, /** the chimney: all the seconds from its first sight, so that it creaks from there and is down when the game says so */ whole?: number) {
    const all = this.warnings; let w: Warning | undefined; for (const o of all) if (o.key === key) { w = o; break; }
    if (!w) {
      if (left < 0.06) return;
      w = { key, what, voice: null, total: whole ?? Math.min(left, FROM), left, rate: v.pace, at: t, told: false, knocks: knocks(Math.min(left, FROM)), next: 0, seen: true, sealed: false, pan }; all.push(w);
    }
    // whoever stumbles meets the next thing later: how fast it comes is measured
    if (t > w.at + 0.004) { const r = clamp((w.left - left) / (t - w.at), 0, 1.6); w.rate = Math.abs(r - w.rate) > 0.25 ? r : w.rate + (r - w.rate) * 0.3; w.left = left; w.at = t; }
    w.seen = true; w.pan = pan;
  }
  private feedWarnings(v: RoadView, t: number) {
    const all = this.warnings, play = v.state === 'play'; for (const w of all) w.seen = false;
    if (play) {
      for (const o of v.things) if (isDanger(o.kind) && o.left > 0 && (o.state === 'coming' || o.state === 'near')) { let p = 0; for (const q of o.places) p += q; this.heed(v, o.id, o.kind, o.left, o.kind === 'loot' ? screenPan(v, o.x) * 0.5 : o.kind === 'ball' || o.kind === 'chimney' ? 0.45 * p : 0, t, o.kind === 'chimney' ? o.left / Math.max(0.01, 1 - o.k) : undefined); }
      for (const r of v.recruits) if (r.blow && r.left > 0 && (r.act === 'warn' || r.act === 'strike')) this.heed(v, r.id * 1000 + r.nth, r.blow as Alarm, r.left, clamp(screenPan(v, r.x) + 0.25 * r.from, -0.6, 0.6), t);
    }
    // heard when it is due, not when the loudspeaker gets to it
    const late = this.offline ? 0 : Math.min(0.12, (this.ctx as AudioContext).outputLatency || 0); let soon = Infinity, first: Warning | null = null;
    for (const w of all) if (w.seen && !w.sealed && (!first || w.left < first.left)) first = w;
    for (let i = 0; i < all.length; i++) {
      const w = all[i], left = w.left - late * w.rate;
      if (!w.seen || w.left <= 0) { this.end(w, 0.05); all.splice(i--, 1); continue; } // the event `strike` tells the rest, if it was not told already
      const second = w === first ? 1 : 0.45;
      if (!w.told && (second === 1 || left < FROM)) { w.told = true; this.knock(w.what, 0, 0, 0.55 + 0.35 * (left < FROM ? 1 : 0), w.pan); }
      if (left > FROM && (w.what !== 'chimney' || left > w.total)) continue; if (left <= FROM) soon = Math.min(soon, left); if (w.sealed || !v.pace) continue;
      w.voice ??= this.hold(...TIMBRE[w.what]); const s = dangerShape(w.what, clamp(1 - left / w.total), w.pan, this.shape); s.tone *= ALARM[w.what] * second; s.wind *= ALARM[w.what] * second; w.voice.set(s, t);
      const rate = Math.max(0.05, w.rate);
      for (; w.next < 3 && left - 0.06 * rate <= w.knocks[w.next]; w.next++) { const wait = left - w.knocks[w.next]; if (wait > -0.04) this.knock(w.what, w.next, Math.max(0, wait) / rate, second, w.pan); }
      // the last moment is written ahead, so that it does not hang on the beat of the pictures
      if (left / rate < 0.045) { w.sealed = true; const at = Math.max(0, left / rate); w.voice.close(0.018, t + at); if (w.what !== 'chimney') this.fx(w.what, w.pan * 0.6, 0, 1, at); } // the chimney was heard when it fell
    }
    this.near = soon; this.setBed(!play || soon === Infinity ? 1 : soon < 0.6 ? 0.5 : 0.6);
  }

  /** Call once per picture. Alarms and feet follow the clock of the game, everything else that of the sound card. */
  update(v: RoadView, dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return;
    const t = this.ctx!.currentTime, h = v.hero, play = v.state === 'play', s = this.shape, ended = v.recruits.some((r) => r.act === 'beaten'); this.seenAt = t; s.k = 0;
    // the noises sink with the clock, the beat does not; the band only steps back
    const cents = play && v.pace < 0.95 ? (v.pace ? clamp(520 * Math.log2(v.pace), -900, 0) : -600) : 0; if (play && v.at === 'run' && v.pace > 0 && v.pace < 0.8) this.loose = t + 1.2; if (cents !== this.bent) { this.bend.offset.cancelScheduledValues(t); this.bend.offset.setTargetAtTime(cents, t, cents < this.bent ? 0.03 : 0.05); this.bent = cents; }
    const up = play && (h.act === 'raise' || (h.act === 'special' && h.since < SPECIAL.land + 0.02)), door = up ? (h.act === 'raise' && h.since > 2.4 ? 0.35 : 0) : 1;
    if (door !== this.door) { if (door === 1 && !this.door) this.boost = true; this.door = door; const g = this.gate.gain; g.cancelScheduledValues(t); g.setTargetAtTime(door, t, door === 1 ? 0.03 : 0.07); }
    if (v.pace > 0 || !play) {
      const thin = play && v.pace < 0.8 && !ended, muffle = thin ? 1700 : v.state === 'paused' || v.state === 'lost' ? 700 : OPEN;
      if (thin !== this.thinned) { this.thinned = thin; for (const g of [this.thinD.gain, this.thinK.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(thin ? 0.16 : 1, t, thin ? 0.03 : 0.07); } }
      if (muffle !== this.muffled) { this.muffled = muffle; this.tone.frequency.cancelScheduledValues(t); this.tone.frequency.setTargetAtTime(muffle, t, 0.05); }
    }
    this.pump(); this.due(t); this.tune(t); this.feedWarnings(v, t); this.bounces(v);
    if (v.at !== this.place) { if (v.at === 'gate') this.fx('gate'); this.place = v.at; }
    if (up && h.act === 'raise') { // everybody draws one breath, and holds it
      const k = clamp(h.since / 0.5); s.m = 55 + this.song; s.tone = 0.03 + 0.11 * k * (1 + 0.1 * Math.sin(t * 5)); s.cut = 500 + 1900 * k; s.air = 600 + 2600 * k; s.wind = 0.3 * Math.sin(Math.PI * clamp(h.since / 0.55)) + 0.05; s.pan = 0;
      (this.held.raise ??= this.hold(['sawtooth', 'sawtooth', 'sawtooth', 'triangle'], [1, 1.498, 2.004, 2.52], null, 0.5, 1.2)).set(s, t, 0.05);
    } else this.drop('raise', 0.08);
    if (play && h.shield) { s.m = 50 + this.song; s.tone = 0.045; s.cut = 1000; s.air = 1700; s.wind = 0.02; s.pan = 0; (this.held.shield ??= this.hold(['sawtooth', 'triangle', 'triangle'], [1, 1.5, 2.005], null, 0.25)).set(s, t, 0.05); } else this.drop('shield', 0.1);
    this.storm(v, t, dt); this.thief(v, t, dt); this.lure(v, t); this.feet(v);
  }
  private bounces(v: RoadView) {
    if (v.state !== 'play') return;
    for (const o of v.things) { if (o.kind !== 'loot' || o.state !== 'coming') continue; const n = o.k >= BOUNCE[1] ? 2 : o.k >= BOUNCE[0] ? 1 : 0; if (n > (this.bounced.get(o.id) ?? 0)) { this.bounced.set(o.id, n); this.fx('bounce', screenPan(v, o.x) * 0.7, n - 1); } }
  }
  /** Wind and rain, on the side of the music: they give way to every danger, and go as the light comes back. */
  private storm(v: RoadView, t: number, dt: number) {
    const dark = 1 - 0.8 * v.light; if (v.state !== 'play' || v.at === 'gate') { this.drop('storm', 0.9); return; }
    const gust = 0.5 + 0.28 * Math.sin(t * 0.61) + 0.22 * Math.sin(t * 1.37 + 2), s = this.shape; s.m = 74 + 4 * gust; s.tone = 0.006 * dark * gust; s.cut = 1200; s.air = 420 + 520 * gust; s.wind = dark * (0.22 + 0.42 * gust); s.pan = 0.35 * Math.sin(t * 0.43);
    (this.held.storm ??= this.hold(['sine'], [1], null, 0, 0.8, this.duck)).set(s, t, 0.12);
    this.rumble -= dt; if (this.rumble < 0 && this.near > 2.5 && v.at === 'run') { this.rumble = 9 + 6 * gust; if (v.light < 0.9) this.fx('thunder', 0.7 * Math.sin(t * 7), 0, dark); }
  }
  private thief(v: RoadView, t: number, dt: number) {
    if (v.time >= this.freeAt) { this.freeAt = Infinity; this.fx('free'); }
    let o: Thing | null = null; for (const x of v.things) if (x.kind === 'thief') o = x; const mood = o?.mood;
    if (mood !== this.mood) { const p = o ? screenPan(v, o.x) : 0; if (mood === 'throw') this.fx('throw', p); else if (mood === 'tired') this.fx('squeak', p, -5); else if (mood === 'down') this.fx('crash', p, 0, 1, 0.55); this.mood = mood; this.quiet = 0; }
    if (!o || mood === 'down' || v.state !== 'play') { this.drop('thief', 0.25); return; }
    this.quiet += dt; if (mood === 'flee' && this.quiet > 3.4 && this.near > 1.2) { this.quiet = 0; this.fx('giggle', screenPan(v, o.x), 0, 0.7); }
    // his propeller: far and thin, near and out of breath
    const near = clamp(1 - (o.z - v.hero.z - 2) / 24), tired = mood === 'tired' ? 1 : 0, s = this.shape; s.m = 50 + 5 * near - 6 * tired + 1.2 * Math.sin(t * (tired ? 13 : 5)); s.tone = 0.05 + 0.11 * near; s.cut = 700 + 1500 * near; s.air = 1100 + 900 * near; s.wind = 0.06 + 0.16 * near; s.pan = screenPan(v, o.x); s.k = tired ? 0 : 1;
    (this.held.thief ??= this.hold(['sawtooth', 'square'], [1, 1.503], { rate: 11, to: 23, depth: 0.85 }, 0.15, 1.2)).set(s, t, 0.05); s.k = 0;
  }
  /** Captive light calls: a rim of glass or a humming wire in the harmony of the moment, louder until it is in reach. */
  private lure(v: RoadView, t: number) {
    let o: Thing | null = null; if (v.state === 'play' && v.at === 'run') for (const x of v.things) if ((x.kind === 'lantern' || x.kind === 'web') && x.left > 0 && x.left < 1.6 && (x.state === 'coming' || x.state === 'near') && (!o || x.left < o.left)) o = x;
    if (!o) { this.drop('lure', 0.12); return; }
    const k = clamp(1 - o.left / 1.6), s = this.shape, web = o.kind === 'web'; s.m = this.chord.notes[2] + this.song + (web ? 0 : 24); s.tone = (web ? 0.07 : 0.05) * (0.3 + 0.7 * k); s.cut = web ? 900 + 1500 * k : 5200; s.air = web ? 2400 : 5200; s.wind = (web ? 0.09 : 0.03) * k; s.pan = screenPan(v, o.x) * 0.6;
    (this.held.lure ??= this.hold(web ? ['sawtooth', 'sawtooth', 'triangle'] : ['sine', 'triangle'], web ? [1, 1.004, 2] : [1, 1.003], { rate: web ? 25 : 8, depth: web ? 0.5 : 0.7 }, 0.4, 2)).set(s, t, 0.04);
  }
  /** His boots, on the grid of the game clock (FEET): written a picture ahead, so that they are even. */
  private feet(v: RoadView) {
    const h = v.hero, k = Math.ceil(v.time * FEET - 1e-6); if (v.state !== 'play' || (v.at !== 'run' && v.at !== 'gate') || h.y > 0.05 || h.speed < 1.5 || h.act === 'duck' || !v.pace) { this.foot = Math.max(this.foot, k - 1); return; }
    const wait = (k / FEET - v.time) / v.pace; if (k === this.foot || wait > 0.034) return;
    this.foot = k; this.fx('step', k % 2 ? 0.14 : -0.14, k % 2, clamp(1.15 - 0.55 * v.light, 0.5, 1.1), Math.max(0, wait));
  }

  onEvent(e: RoadEvent, v: RoadView) {
    this.view = v; if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry' || e.type === 'arena') this.hush();
    if (!this.ready()) return;
    const who = (id: number): Kind => v.recruits.find((g) => g.id === id)?.kind ?? 'lance', pan = (id: number) => { const g = v.recruits.find((r) => r.id === id) ?? v.things.find((o) => o.id === id); return g ? screenPan(v, g.x) * 0.7 : 0; };
    const since = (n: Alarm) => this.ctx!.currentTime - (this.last[n] ?? -9);
    switch (e.type) {
      case 'part': this.foot = -1; this.freeAt = Infinity; if (v.at === 'run') { this.fx(e.index ? 'part' : 'dark'); /* the thief at the beginning: cameo.ts */ if (!e.index && v.stats.seconds < 1 && v.hero.z < 3) this.fx('giggle', -0.3, 0, 1, 0.72); } break;
      case 'arena': this.fx('arena'); break;
      case 'seen': if (e.kind === 'thief') this.fx('giggle', pan(e.id), 0, 1, 0.25); else { if (e.kind === 'chimney') this.fx('zap', pan(e.id)); if (!quietAsk(e.ask)) this.near = Math.min(this.near, e.seconds); } break; // the alarm tells the rest
      case 'dash': this.fx('dash', e.dir * 0.45); break;
      case 'land': this.fx('land'); break;
      case 'shield': this.fx(e.on ? 'shieldOn' : 'shieldOff'); break;
      case 'strike': if (isDanger(e.kind) && since(e.kind) > 0.3) this.fx(e.kind, pan(e.id)); break;
      case 'evade': if (e.ask === 'shield') this.fx(v.at === 'run' ? 'bong' : 'block'); if (e.perfect) this.fx('perfect'); else if (e.ask !== 'shield') this.fx('evade'); break;
      case 'stumble': this.fx('stumble', 0, Math.max(0, TRIPS.indexOf(e.kind))); if (v.part === 2) this.fx('giggle', 0.2, 0, 1, 0.55); break;
      case 'slash': this.fx('swing', 0.25 * Math.cos(e.degrees * Math.PI / 180)); break;
      case 'cut':
        if (e.kind === 'lantern') { this.last.lantern = undefined; this.fx('lantern', pan(e.id), Math.min(5, e.nth - 1)); if (e.nth === e.of) this.fx('bloom', 0, Math.min(2, e.of - 2)); }
        else if (e.kind === 'web') { this.fx('web'); this.fx('bloom', 0, 1, 1, 0.12); }
        else { { if (e.nth >= e.of) this.freeAt = v.time + LAST.free; this.fx('caught', pan(e.id), e.nth); this.fx('ouch', pan(e.id), 0, 1, 0.08); this.fx('bloom', 0, 2, 1, 0.12); } }
        break;
      case 'missed': if (e.kind === 'web') this.fx('missWeb'); else if (e.kind === 'thief') this.fx('giggle', pan(e.id)); else this.fx('missLantern', pan(e.id)); break;
      case 'lamp': this.ring(v.lamps[e.index]?.side ?? 1); break;
      case 'enter': this.fx('enter', pan(e.id), 0, 1, 0, who(e.id)); break;
      case 'swing': if (who(e.id) === 'bow') this.fx('shoot', pan(e.id)); break;
      case 'open': this.fx('open', pan(e.id)); break;
      case 'hit': if (e.special) { this.fx('specialHit'); this.fx('potBurst', pan(e.id)); } else this.fx('hit', pan(e.id), e.nth, 1, 0, who(e.id)); break;
      case 'clang': this.fx('clang', pan(e.id), 0, 1, 0, who(e.id)); break;
      case 'beaten': this.fx('fling', pan(e.id), 0, 1, 0.16); break;
      case 'lost': this.fx('lost'); this.breakOff(0.9); break;
      case 'ready': this.fx('ready', 0, 0, 1, v.at === 'run' ? 1.3 : 0); break;
      case 'jump': case 'duck': case 'raise': case 'special': case 'hurt': case 'won': case 'retry': case 'pause': case 'resume': this.fx(e.type); break;
    }
  }
  /** Lamps climb through the chord, each on the next third of an eighth: the lightning runs from lamp to lamp in time with the song. */
  private ring(side: -1 | 1) {
    const t = this.ctx!.currentTime, l = this.lamp; l.n = t - l.at > 0.7 ? 0 : l.n + 1;
    const at = Math.max(this.epoch ? onGrid(t, this.next, SIXTEENTH) : t, l.at + 0.03), H = this.harmony, old = at < H.from && !!H.was, chord = (old ? H.was : H.now) ?? this.chord; l.at = Math.min(at, t + 0.08);
    this.lampBell(lampNote(chord, l.n, old ? H.before : this.song), l.at, side * 0.55, 1 - 0.3 * Math.min(1, l.n / 24)); if (l.n % 6 === 0) this.dipTo(0.8, 0.4);
  }
  /** What the noises are tuned to: the chord that sounds now, not the one already written for the next bar. */
  private tune(t: number) { const H = this.harmony; if (H.now) this.chord = t < H.from && H.was ? H.was : H.now; }

  // ── music
  setMusic(on: 'road' | null) { this.wanted = on; if (!on) { if (this.ctx) this.stopMusic(0.4); } else this.pump(); }
  /** The band falls silent at once and comes back on a beat after `silence` s with what belongs to the new moment. */
  private breakOff(silence: number) { if (this.epoch) { this.stopMusic(0.09); this.cut = silence; } }
  private stopMusic(fade: number) { const e = this.epoch; if (e) { this.epoch = null; this.disband(e, fade); } }
  /** Schedule the music that starts in the next `ahead` seconds. */
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return;
    const now = this.ctx!.currentTime;
    if (!this.epoch) {
      this.epoch = this.band(); this.origin = -1;
      if (this.cut) { while (this.next < now + this.cut || this.step % 4) { this.next += this.dur; this.step++; } this.cut = 0; } else { this.next = now + 0.06; this.step = 0; }
    }
    if (this.next < now - this.dur) { const skip = Math.ceil((now + 0.02 - this.next) / this.dur); this.next += skip * this.dur; this.step += skip; } // after a stall
    for (; this.next < now + ahead; this.next += this.dur, this.step++) { this.lean(); this.playStep(this.step, this.next); }
  }
  /** The song leans towards the feet of the hero: a little always; right after slow motion it draws one long breath, and they are together again. */
  private lean() {
    if (this.step % 2) return; const v = this.view; this.dur = SIXTEENTH; if (!v || v.state !== 'play' || v.at !== 'run' || v.pace < 0.99 || this.ctx!.currentTime - this.seenAt > 0.1) return;
    const p = (v.time + this.next - this.seenAt) * FEET, off = p - Math.round(p), most = this.next < this.loose ? 0.12 : 0.03; this.dur = SIXTEENTH * (1 - clamp(off * 0.4, -most, most));
  }
  private playStep(step: number, at: number) {
    const v = this.view, e = this.epoch!, want = sectionOf(v), part = v?.part ?? 0;
    // changes happen on the beat; the roll after a mini-arena leads into the key of the next stretch
    if (this.origin < 0 || (step % 4 === 0 && (want !== this.section || (part !== this.part && want === 'run')))) { this.section = want; this.part = part; this.origin = step; this.layer = 0; this.had = v?.light ?? 0; }
    const n = step - this.origin, b = Math.floor(n / 16), s = n % 16, sec = this.section, song = sec === 'home' || sec === 'calm' || sec === 'lost' ? HOME : sec === 'cheer' && b ? (this.part < 2 ? LIFT[this.part + 1] : HOME) : LIFT[this.part];
    if (s === 0 || song !== this.song) { const H = this.harmony; H.was = H.now; H.before = this.song; H.now = chordOf(sec, b); H.from = at; this.song = song; }
    // new instruments come in on a half bar, one at a time
    if (n % 8 === 0) { const to = v ? layerOf(v.light - this.had, this.part) : 0; this.layer = n ? Math.min(to, this.layer + 1) : to; const g = MIX[sec] * (sec === 'run' ? [0.8, 0.98, 0.84][this.part] + 0.07 * this.layer : 1); this.music.gain.setTargetAtTime(1.4 * g, at, 0.15); this.drums.gain.setTargetAtTime(0.8 * g, at, 0.15); }
    if (this.boost && step % 4 === 0) { this.boost = false; if (n) { this.play({ v: 'crash', m: 0, len: 1, g: 1 }, at, e); this.play({ v: 'kick', m: 0, len: 1, g: 1.1 }, at, e); } }
    let who: Kind | null = null; if (v) for (const r of v.recruits) if (r.act !== 'beaten' && r.act !== 'enter') who = r.kind;
    for (const x of score({ section: sec, part: this.part, bar: b, s, layer: this.layer, who, open: !!v?.chance })) this.play(x, at, e);
  }
}
