/**
 * Sound of the bridge to the dragon (docs/POD.md), all of it synthesised, no files, no voices. The song (audio-song.ts) grows with the light and keeps to the feet of the hero;
 * noises (audio-fx.ts) bend with hit-stop and slow motion; alarms are held voices hung on the moment of the touch, so they end exactly there however the clock is bent.
 */
import { isLeap } from '../../salt/leap.ts';
import { LeapSound, type SoundBox } from '../../salt/show/sound.ts';
import { knocks } from '../../garzi/view/audio.ts';
import type { Kind } from '../../garzi/types.ts';
import { clamp, type Held } from '../../comun/audio/synth.ts';
import { LAST, SPECIAL } from '../tuning.ts';
import type { RoadSounding } from '../look.ts';
import { type Part, type RoadEvent, type RoadView, type Thing } from '../types.ts';
import { ALARM, dangerShape, isDanger, quietAsk, RoadNoises, TIMBRE, TRIPS, type Alarm, type AlarmShape } from './audio-fx.ts';
import { BPM, chordOf, FEET, HOME, lampNote, layerOf, LIFT, onGrid, score, sectionOf, type Chord, type Section } from './audio-song.ts';
import { DESK, type Hum } from './audio-synth.ts';

const AHEAD = 0.2, SIXTEENTH = 15 / BPM, /** an alarm begins so long before the touch */ FROM = 1.8;
/** Loudness of the band by section; the run also grows with its layers. */
const MIX: Record<Section, number> = { calm: 0.85, run: 1, free: 0.88, fight: 0.82, cheer: 0.85, home: 0.85, lost: 1 };
/** Left-right place on the screen: right is -x. */
export const screenPan = (v: RoadView, x: number) => clamp((v.hero.x - x) / 3.6, -0.8, 0.8);
const SPLIT = ['splitL', 'splitR'] as const;
/** Beats of his wings at the beginning: when, how loud, where. */
const FLIGHT = [[0.08, 0.9, -0.4], [0.42, 2.4, -0.1], [0.8, 1.5, 0.1], [1.15, 1, 0.2], [2.3, 1.1, 0.1], [2.62, 1.2, -0.1], [2.94, 0.9, -0.25], [3.26, 0.6, -0.35], [3.58, 0.35, -0.4]] as const;
interface Warning { key: number; what: Alarm; voice: Held | null; total: number; /** game seconds until the touch; how fast they pass now, per second of sound */ left: number; rate: number; at: number; told: boolean; knocks: number[]; next: number; seen: boolean; sealed: boolean; pan: number }

export class RoadAudio extends RoadNoises implements RoadSounding {
  private seenAt = 0;
  // music
  private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private part: Part = 0; private layer = 0; /** light in the sword when this section began */ private had = 0; private boost = false; private loose = 0;
  private harmony = { from: 0, now: null as Chord | null, was: null as Chord | null, song: 0, before: 0 };
  private door = 1; private thinned = false; private bent = 0;
  // noises
  private warnings: Warning[] = []; private shape: AlarmShape = { m: 60, tone: 0, cut: 1000, air: 1000, wind: 0, pan: 0, k: 0 };
  /** clock of the game: the swallowed light comes free, as in the hud */ private freeAt = Infinity; private foot = -1; private lamp = { at: -9, n: 0 }; private mood: Thing['mood']; private place: RoadView['at'] = 'run'; private farAt = 9; /** wing beats and breaths of the great dragon so far, on the clock of the game */ private beats = -1; private pants = -1; /** a grain of fire cracks: how bright, for how long */ private pop = 0; private popFor = 0; private chirped = -9; /** pups struck in a row, without one that got away */ private combo = 0; private near = 0;

  /** The epic leap over a gap (docs/SALT.md). */ protected readonly high = new LeapSound(this as unknown as SoundBox);

  // ── held voices
  private end(w: Warning, fade = 0.04) { if (!w.sealed) w.voice?.close(fade); w.sealed = true; }
  protected hush() { this.high.hush(); if (!this.ctx) return; for (const w of this.warnings) this.end(w); this.warnings.length = 0; this.forget(); this.setBed(1); for (const k in this.held) this.drop(k as Hum, 0.1); }

  private heed(v: RoadView, key: number, what: Alarm, left: number, pan: number, t: number) {
    const all = this.warnings; let w: Warning | undefined; for (const o of all) if (o.key === key) { w = o; break; }
    if (!w) {
      if (left < 0.06) return;
      w = { key, what, voice: null, total: Math.min(left, FROM), left, rate: v.pace, at: t, told: false, knocks: knocks(Math.min(left, FROM)), next: 0, seen: true, sealed: false, pan }; all.push(w);
    }
    // whoever stumbles meets the next thing later: how fast it comes is measured
    if (t > w.at + 0.004) { const r = clamp((w.left - left) / (t - w.at), 0, 1.6); w.rate = Math.abs(r - w.rate) > 0.25 ? r : w.rate + (r - w.rate) * 0.3; w.left = left; w.at = t; }
    w.seen = true; w.pan = pan;
  }
  private feedWarnings(v: RoadView, t: number) {
    const all = this.warnings, play = v.state === 'play'; for (const w of all) w.seen = false;
    if (play) {
      for (const o of v.things) if (isDanger(o.kind) && o.left > 0 && (o.state === 'coming' || o.state === 'near')) { let p = 0; for (const q of o.places) p += q; this.heed(v, o.id, o.kind, o.left, o.kind === 'wheel' || o.kind === 'trolley' ? 0.45 * p : 0, t); }
      for (const r of v.recruits) if (r.blow && r.left > 0 && (r.act === 'warn' || r.act === 'strike')) this.heed(v, r.id * 1000 + r.nth, r.blow as Alarm, r.left, clamp(screenPan(v, r.x) + 0.25 * r.from, -0.6, 0.6), t);
    }
    // heard when it is due, not when the loudspeaker gets to it
    const late = this.late(); let soon = Infinity, first: Warning | null = null;
    for (const w of all) if (w.seen && !w.sealed && (!first || w.left < first.left)) first = w;
    for (let i = 0; i < all.length; i++) {
      const w = all[i], left = w.left - late * w.rate;
      if (!w.seen || w.left <= 0) { this.end(w, 0.05); all.splice(i--, 1); continue; } // the event `strike` tells the rest, if it was not told already
      const second = w === first ? 1 : 0.45;
      if (!w.told && (second === 1 || left < FROM)) { w.told = true; this.knock(w.what, 0, 0, 0.55 + 0.35 * (left < FROM ? 1 : 0), w.pan); }
      if (left > FROM) continue; soon = Math.min(soon, left); if (w.sealed || !v.pace) continue;
      w.voice ??= this.hold(...TIMBRE[w.what]); const s = dangerShape(w.what, clamp(1 - left / w.total), w.pan, this.shape); s.tone *= ALARM[w.what] * second; s.wind *= ALARM[w.what] * second; w.voice.set(s, t);
      const rate = Math.max(0.05, w.rate);
      for (; w.next < 3 && left - 0.06 * rate <= w.knocks[w.next]; w.next++) { const wait = left - w.knocks[w.next]; if (wait > -0.04) this.knock(w.what, w.next, Math.max(0, wait) / rate, second, w.pan); }
      // the last moment is written ahead, so that it does not hang on the beat of the pictures
      if (left / rate < 0.045) { w.sealed = true; const at = Math.max(0, left / rate); w.voice.close(0.018, t + at); this.fx(w.what, w.pan * 0.6, 0, 1, at); }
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
      const thin = play && v.pace < 0.8 && !ended, muffle = thin ? 1700 : v.state === 'paused' || v.state === 'lost' ? 700 : DESK.open;
      if (thin !== this.thinned) { this.thinned = thin; for (const g of [this.thinD.gain, this.thinK.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(thin ? 0.16 : 1, t, thin ? 0.03 : 0.07); } }
      this.muffle(muffle, t, 0.05);
    }
    this.pump(); this.due(t); this.tune(t); this.feedWarnings(v, t);
    if (v.at !== this.place) { if (v.at === 'gate') this.fx('gate'); this.place = v.at; }
    if (up && h.act === 'raise') { // everybody draws one breath, and holds it
      const k = clamp(h.since / 0.5); s.m = 55 + this.song; s.tone = 0.03 + 0.11 * k * (1 + 0.1 * Math.sin(t * 5)); s.cut = 500 + 1900 * k; s.air = 600 + 2600 * k; s.wind = 0.3 * Math.sin(Math.PI * clamp(h.since / 0.55)) + 0.05; s.pan = 0;
      (this.held.raise ??= this.hold(['sawtooth', 'sawtooth', 'sawtooth', 'triangle'], [1, 1.498, 2.004, 2.52], null, 0.5, 1.2)).set(s, t, 0.05);
    } else this.drop('raise', 0.08);
    if (play && h.shield) { s.m = 50 + this.song; s.tone = 0.045; s.cut = 1000; s.air = 1700; s.wind = 0.02; s.pan = 0; (this.held.shield ??= this.hold(['sawtooth', 'triangle', 'triangle'], [1, 1.5, 2.005], null, 0.25)).set(s, t, 0.05); } else this.drop('shield', 0.1);
    this.crack(dt); this.air(v, t, dt); this.dragon(v, t); this.lure(v, t); this.fire(v, t); this.feet(v); this.high.update(v.leap ?? null, play);
  }
  /** The grains that crack in every fire. */
  private crack(dt: number) { if ((this.popFor -= dt) <= 0) { this.popFor = 0.03 + 0.09 * Math.random(); this.pop = Math.random() < 0.45 ? 0.5 + 0.5 * Math.random() : 0; } }
  /** The wind up here, on the side of the music: it gives way to every danger. On the first two stretches the dragon is heard far away, when nothing else is to be heard. */
  private air(v: RoadView, t: number, dt: number) {
    if (v.state !== 'play' || v.at === 'gate') { this.drop('air', 0.9); return; }
    const gust = 0.5 + 0.28 * Math.sin(t * 0.61) + 0.22 * Math.sin(t * 1.37 + 2), s = this.shape; s.m = 74 + 4 * gust; s.tone = 0; s.cut = 1200; s.air = 480 + 620 * gust; s.wind = (v.at === 'run' ? 0.12 : 0.07) + 0.2 * gust; s.pan = 0.35 * Math.sin(t * 0.43);
    (this.held.air ??= this.hold(['sine'], [1], null, 0, 0.8, this.duck)).set(s, t, 0.12);
    this.farAt -= dt; if (this.farAt < 0 && this.near > 2.5 && v.at === 'run' && v.part < 2) { this.farAt = 11 + 6 * gust; this.fx('far', 0.7 * Math.sin(t * 7)); }
  }
  /** The great dragon ahead: beats of his wings, the fire in his chest; out of breath he pants. */
  private dragon(v: RoadView, t: number) {
    if (v.time >= this.freeAt) { this.freeAt = Infinity; this.fx('free'); }
    let o: Thing | null = null; for (const x of v.things) if (x.kind === 'dragon') o = x; const mood = o?.mood;
    if (mood !== this.mood) { const p = o ? screenPan(v, o.x) : 0; if (mood === 'throw') this.fx('throw', p); else if (mood === 'tired') this.fx('wing', p, 0, 1.4); else if (mood === 'down') this.fx('away', p * 0.5, 0, 1, 0.35); this.mood = mood; this.pants = -1; }
    if (!o || mood === 'down' || v.state !== 'play') { this.drop('dragon', 0.25); return; }
    const near = clamp(1 - (o.z - v.hero.z - 2) / 24), tired = mood === 'tired', /* he makes room for what he throws */ give = this.near < 1.8 ? 0.45 : 1, p = screenPan(v, o.x), s = this.shape, beat = Math.floor(v.time / (tired ? 0.52 : 0.66)); if (beat !== this.beats) { this.beats = beat; this.fx('wing', p * 0.7, 0, (0.35 + 0.65 * near) * give); }
    if (tired) { const n = Math.floor(v.time / 0.36); if (n !== this.pants) { this.pants = n; this.fx('pant', p * 0.7, n % 2); } }
    s.m = 38 + 4 * near + this.song; s.tone = (0.012 + 0.035 * near) * give; s.cut = 420 + 700 * near; s.air = 700 + 700 * near + 1500 * this.pop; s.wind = (0.03 + 0.1 * near) * give * (1 + 0.8 * this.pop); s.pan = p;
    (this.held.dragon ??= this.hold(['sawtooth', 'sawtooth'], [1, 1.503], { rate: 23, depth: 0.7 }, 0.2, 1)).set(s, t, 0.02);
  }
  /** Who is to be struck calls: a pup by the flutter of his wings and the hum of the light in his arms, the fat one by the crackle of his curtain; louder until he is in reach. */
  private lure(v: RoadView, t: number) {
    let o: Thing | null = null; if (v.state === 'play' && v.at === 'run') for (const x of v.things) if ((x.kind === 'pup' || x.kind === 'puff') && x.left > 0 && x.left < 1.6 && (x.state === 'coming' || x.state === 'near') && (!o || x.left < o.left)) o = x;
    if (!o) { this.drop('lure', 0.12); return; }
    const k = clamp(1 - o.left / 1.6), s = this.shape, fat = o.kind === 'puff', flap = Math.max(0, Math.sin(v.time * 2 * Math.PI * 8.5)) ** 2;
    if (fat) { s.m = 43 + 5 * k; s.tone = 0.03 + 0.05 * k; s.cut = 500 + 500 * k; s.air = 900 + 700 * k + 1900 * this.pop; s.wind = (0.12 + 0.3 * k) * (0.75 + 0.6 * this.pop); }
    else { s.m = this.chord.notes[2] + this.song + 24; s.tone = 0.045 * (0.3 + 0.7 * k); s.cut = 5200; s.air = 700 + 900 * flap; s.wind = (0.05 + 0.32 * k) * flap; }
    s.pan = screenPan(v, o.x) * 0.6; (this.held.lure ??= this.hold(fat ? ['sawtooth', 'sawtooth'] : ['sine', 'triangle'], [1, fat ? 1.51 : 1.003], { rate: fat ? 21 : 8.5, depth: 0.5 }, 0.3, 1)).set(s, t, 0.012);
  }
  /** The stolen fire: it hums and cracks on the blade (as in the fight; near its end it stutters), and what the shield has split rushes past both ears. */
  private fire(v: RoadView, t: number) {
    const s = this.shape, play = v.state === 'play', f = v.hero.fire;
    if (play && f > 0) { const low = f < 0.25 ? 0.55 + 0.45 * Math.sin(v.time * 21) : 1; s.m = 43 + this.song; s.tone = 0.035 * low; s.cut = 800; s.air = 1100 + 1900 * this.pop; s.wind = (0.08 + 0.06 * f + 0.2 * this.pop) * low; s.pan = 0.15; (this.held.fire ??= this.hold(['sawtooth', 'triangle'], [1, 2.004], null, 0.12, 1.1)).set(s, t, 0.008); } else this.drop('fire', 0.15);
    let by: Thing | null = null; if (play) for (const x of v.things) if (x.kind === 'blaze' && x.state === 'passed' && x.since < 0.7) by = x;
    for (const k of SPLIT) {
      if (!by) { this.drop(k, 0.14); continue; }
      const left = k === 'splitL', fade = 1 - by.since / 0.7; s.m = left ? 57 : 57.4; s.tone = 0.02 * fade; s.cut = 1800; s.air = (left ? 2300 : 2700) * (0.6 + 0.4 * fade) + 400 * Math.sin(v.time * (left ? 19 : 23)); s.wind = 0.42 * fade * (0.8 + 0.2 * Math.sin(v.time * (left ? 41 : 53))); s.pan = left ? -0.8 : 0.8;
      (this.held[k] ??= this.hold(['triangle'], [1], null, 0.15, 0.7)).set(s, t);
    }
  }
  /** His boots, on the grid of the game clock (FEET): written a picture ahead, so that they are even. */
  private feet(v: RoadView) {
    const h = v.hero, k = Math.ceil(v.time * FEET - 1e-6); if (v.state !== 'play' || (v.at !== 'run' && v.at !== 'gate') || h.y > 0.05 || h.speed < 1.5 || h.act === 'duck' || !v.pace) { this.foot = Math.max(this.foot, k - 1); return; }
    const wait = (k / FEET - v.time) / v.pace; if (k === this.foot || wait > 0.034) return;
    this.foot = k; this.fx('step', k % 2 ? 0.14 : -0.14, k % 2, clamp(1 - 0.4 * v.light, 0.55, 1), Math.max(0, wait));
  }

  onEvent(e: RoadEvent, v: RoadView) {
    this.view = v; if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry' || e.type === 'arena') this.hush();
    if (!this.ready()) return; if (isLeap(e)) { if (v.leap) this.high.onEvent(e, v.leap); return; }
    const who = (id: number): Kind => v.recruits.find((g) => g.id === id)?.kind ?? 'lance', pan = (id: number) => { const g = v.recruits.find((r) => r.id === id) ?? v.things.find((o) => o.id === id); return g ? screenPan(v, g.x) * 0.7 : 0; };
    const since = (n: Alarm) => this.ctx!.currentTime - (this.last[n] ?? -9);
    switch (e.type) {
      case 'part': this.foot = -1; this.freeAt = Infinity; this.farAt = 9; if (v.at === 'run') { if (!e.index && v.stats.seconds < 1 && v.hero.z < 3) this.flight(); else this.fx('part'); } break;
      case 'arena': this.fx('arena'); break;
      case 'seen': // the alarm tells the rest
        if (e.kind === 'dragon') this.fx('roar', pan(e.id), 0, 1, 0.25); else if (e.kind === 'blaze') this.fx('breathe', pan(e.id)); else if (e.kind === 'puff') this.fx('inflate', pan(e.id));
        else if (e.kind === 'pup') { const t = this.ctx!.currentTime; if (t - this.chirped > 0.7) { this.chirped = t; this.fx('chirp', pan(e.id), (e.id * 5) % 4); } }
        if (!quietAsk(e.ask)) this.near = Math.min(this.near, e.seconds); break;
      case 'dash': this.fx('dash', e.dir * 0.45); break;
      case 'land': this.fx('land'); break;
      case 'shield': this.fx(e.on ? 'shieldOn' : 'shieldOff'); break;
      case 'strike': if (isDanger(e.kind) && since(e.kind) > 0.3) this.fx(e.kind, pan(e.id)); break;
      case 'evade': if (e.ask === 'shield') this.fx(v.at === 'run' ? 'split' : 'block'); if (e.perfect) this.fx('perfect'); else if (e.ask !== 'shield') this.fx('evade'); break;
      case 'stumble': this.fx('stumble', 0, Math.max(0, TRIPS.indexOf(e.kind))); break;
      case 'slash': this.fx('swing', 0.25 * Math.cos(e.degrees * Math.PI / 180)); break;
      case 'cut':
        if (v.hero.fire > 0 && e.nth === 1) this.fx('burn', pan(e.id));
        if (e.kind === 'pup') { this.last.pup = undefined; this.fx('pup', pan(e.id), Math.min(9, this.combo++)); if (e.of > 1 && e.nth === e.of) this.fx('bloom', 0, Math.min(2, e.of - 2), 1, 0.1); }
        else if (e.kind === 'puff') { this.combo++; this.fx('puff', pan(e.id)); this.fx('bloom', 0, 1, 1, 0.12); }
        else { { if (e.nth >= e.of) this.freeAt = v.time + LAST.free; this.fx('caught', pan(e.id), e.nth); if (e.nth < e.of) this.fx('ouch', pan(e.id), 0, 1, 0.08); this.fx('bloom', 0, 2, 1, 0.12); } }
        break;
      case 'missed': this.combo = 0; if (e.kind === 'dragon') { this.fx('ouch', pan(e.id), 0, 0.6); break; } if (e.kind === 'puff') this.fx('missPuff'); this.fx('giggle', pan(e.id), 0, 1, e.kind === 'puff' ? 0.3 : 0); break;
      case 'ignite': this.fx('ignite', 0.15, 0, 1, 0.12); break;
      case 'cool': this.fx('cool', 0.15); break;
      case 'clank': this.fx('clank', pan(e.id), Math.max(0, TRIPS.indexOf(v.things.find((o) => o.id === e.id)?.kind ?? 'wheel'))); break;
      case 'lamp': this.ring(v.lamps[e.index]?.side ?? 1); break;
      case 'enter': this.fx('enter', pan(e.id), 0, 1, 0, who(e.id)); break;
      case 'swing': if (who(e.id) === 'bow') this.fx('shoot', pan(e.id)); break;
      case 'open': this.fx('open', pan(e.id)); break;
      case 'hit': if (e.special) { this.fx('specialHit'); this.fx('bellBurst', pan(e.id)); } else this.fx('hit', pan(e.id), e.nth, 1, 0, who(e.id)); break;
      case 'clang': this.fx('clang', pan(e.id), 0, 1, 0, who(e.id)); break;
      case 'beaten': this.fx('fling', pan(e.id), 0, 1, 0.16); break;
      case 'lost': this.fx('lost'); this.breakOff(0.9); break;
      case 'ready': this.fx('ready', 0, 0, 1, v.at === 'run' ? 1.3 : 0); break;
      case 'jump': case 'duck': case 'raise': case 'special': case 'hurt': case 'won': case 'retry': case 'pause': case 'resume': this.fx(e.type); break;
    }
  }
  /** The great dragon at the beginning, in time with cameo.ts (seconds): from behind over the head of the hero, 0.55; the lamps go out under him; he turns, stands in the air and roars fire, 1.5 .. 2.2; off into the sun. */
  private flight() {
    for (const [at, g, pan] of FLIGHT) this.fx('wing', pan, 0, g, at);
    this.fx('dark', 0.1, 0, 1, 0.42); this.fx('roar', 0.1, 0, 1, 1.2); this.fx('blaze', 0.15, 0, 0.5, 1.52);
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
  /** Schedule the music that starts in the next `ahead` seconds. */
  pump(ahead = AHEAD) {
    if (!this.wanted || !this.ready()) return;
    const now = this.ctx!.currentTime;
    if (!this.epoch) {
      this.epoch = this.startMusic(); this.origin = -1;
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
    if (s === 0 || song !== this.song) { const H = this.harmony; H.was = H.now; H.before = this.song; H.now = chordOf(sec, b, this.part); H.from = at; this.song = song; }
    // new instruments come in on a half bar, one at a time
    if (n % 8 === 0) { const to = v ? layerOf(v.light - this.had, this.part) : 0; this.layer = n ? Math.min(to, this.layer + 1) : to; const g = MIX[sec] * (sec === 'run' ? [0.72, 0.74, 0.72][this.part] + 0.05 * this.layer : 1); this.music.gain.setTargetAtTime(1.4 * g, at, 0.15); this.drums.gain.setTargetAtTime(0.8 * g, at, 0.15); }
    if (this.boost && step % 4 === 0) { this.boost = false; if (n) { this.play({ v: 'crash', m: 0, len: 1, g: 1 }, at, e); this.play({ v: 'kick', m: 0, len: 1, g: 1.1 }, at, e); } }
    let who: Kind | null = null; if (v) for (const r of v.recruits) if (r.act !== 'beaten' && r.act !== 'enter') who = r.kind;
    for (const x of score({ section: sec, part: this.part, bar: b, s, layer: this.layer, who, open: !!v?.chance })) this.play(x, at, e);
  }
}
