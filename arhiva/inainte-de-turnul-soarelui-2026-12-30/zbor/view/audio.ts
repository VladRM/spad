/**
 * Sound of the flight on the young dragon (docs/ZBOR.md): the song, pure (moment -> notes), and FlightAudio, which plays it and hangs the held voices on the view.
 * The noises and the instruments are in audio-fx.ts. The song keeps the key (D) and the tempo of the bridge and the fight: it soars over the city, drives in the chase,
 * races upwards in the fall and opens into a warm major when the sun is caught. The light in the sword brings instruments in.
 */
import { bar, BPM as FIGHT_BPM } from '../../solar/view/audio.ts';
import { SONG as BRIDGE } from '../../pod/view/audio-song.ts';
import { clamp } from '../../comun/audio/synth.ts';
import { WIDE, type FlightEvent, type FlightView } from '../types.ts';
import { DESK, FlightNoises, type Hum, type Lane, type Note } from './audio-fx.ts';

// ───────────────────────── the song
export type Section = 'calm' | 'city' | 'chase' | 'fall' | 'close' | 'lost';
export const TEMPO: Record<Section, number> = { calm: FIGHT_BPM[0], city: FIGHT_BPM[0], chase: FIGHT_BPM[1], fall: FIGHT_BPM[2], close: FIGHT_BPM[0], lost: FIGHT_BPM[0] };
export interface Chord { root: number; notes: readonly number[] }
const chord = (root: number, ...notes: number[]): Chord => ({ root, notes }), bars = (...b: string[]) => b.map(bar);
const D = chord(38, 57, 62, 66), G = chord(43, 55, 59, 62), Bm = chord(35, 54, 59, 62), A = chord(33, 57, 61, 64), Dm = chord(38, 57, 62, 65), Bb = chord(34, 58, 62, 65), C = chord(36, 55, 60, 64), Gm = chord(43, 55, 58, 62), F = chord(41, 57, 60, 65), Am = chord(33, 57, 61, 64);
export const CHORDS = { city: [D, G, Bm, A, G, A, Bm, A], chase: [Dm, Bb, C, Am, Dm, Gm, Bb, A], hook: [Dm, C, Bb, Am, Dm, Gm, Bb, Am], fall: [Dm, Bb, Gm, A], lost: [Bb, F, Gm, F], calm: [D, Bm, G, A] } as const;
/** It soars: leaps upwards, long notes, a walk back. */
const SOAR = bars('D4.3 A4.5 F#4.2 A4.2 D5.4', 'B4.6 D5.2 G5.6 F#5.2', 'F#5.6 D5.2 B4.4 C#5.2 D5.2', 'E5.8 C#5.4 E5.4', 'D5.3 G5.5 F#5.4 E5.4', 'C#5.3 E5.5 A5.6 G5.2', 'F#5.4 B5.6 A5.2 F#5.4', 'E5.6 F#5.2 E5.4 -.4');
/** The low brass of the hunt. */
const HUNT = bars('D3.3 A3.5 G3.2 F3.2 G3.2 A3.2', 'A#2.3 F3.5 D3.4 F3.4', 'C3.3 G3.5 F3.2 E3.2 G3.4', 'A2.3 E3.5 C3.4 E3.4', 'D3.3 A3.5 G3.2 F3.2 G3.2 A3.2', 'G2.3 D3.5 A#2.4 D3.4', 'A#2.6 D3.2 F3.4 A#3.4', 'A2.6 C#3.2 E3.8');
/** High bows while he falls: always a step further up. */
const PLUNGE = bars('D5.8 E5.4 F5.4', 'F5.8 G5.4 A#5.4', 'A#5.8 A5.4 G5.4', 'A5.6 C#6.2 E6.8');

export interface Step { section: Section; /** bars since the section began */ bar: number; s: number; /** 0..3: instruments the light has brought in */ layer: number }
export function chordOf(section: Section, b: number): Chord {
  switch (section) {
    case 'chase': return b % 16 < 8 ? CHORDS.chase[b % 8] : CHORDS.hook[b % 8];
    case 'city': case 'close': return CHORDS.city[b % 8]; // the close sings the theme of the city, so it has its harmony
    default: return CHORDS[section][b % 4];
  }
}
/** The fall climbs: a tone higher every four bars, up to a major third, then it stays up there. */
export const liftOf = (section: Section, b: number) => (section === 'fall' ? Math.min(4, 2 * Math.floor(b / 4)) : 0);
const under = (m: number, c: Chord) => { for (let n = m - 3; ; n--) if (c.notes.some((x) => (x - n) % 12 === 0)) return n; };
const COLOUR: ReadonlySet<Lane> = new Set<Lane>(['string', 'pluck', 'chime']);

export function score({ section: sec, bar: at, s, layer: L }: Step): Note[] {
  const out: Note[] = [], add = (v: Lane, m = 0, len = 1, g = 1) => { out.push({ v, m, len, g }); };
  const ch = chordOf(sec, at), [x, y, z] = ch.notes, beat = s % 4 === 0, eighth = s % 2 === 0, off = s % 4 === 2, back = s === 4 || s === 12, half = s % 8 === 0, b = at % 8;
  const pad = (g: number, v: Lane = 'pad') => { if (s === 0) for (const n of ch.notes) add(v, n, 16, g); };
  let tune = 0;
  const find = (t: ReturnType<typeof bars>, i: number) => { const n = t[i % t.length].get(s); if (n) tune = n.m; return n; };
  const harp = (g: number) => { const i = [0, 3, 6, 8, 11, 14].indexOf(s); if (i >= 0) add('pluck', [x, z, x + 12, y, z, y + 12][i] + 12, 1.5, g * (s ? 0.8 : 1)); };
  const strings = (g: number, fine: boolean) => { if (eighth || fine) add('string', [x, x, z, x, y, x, z, y][(fine ? s : s >> 1) % 8] + 12, 1, g * (beat ? 1.15 : eighth ? 0.9 : 0.6)); };
  if (sec === 'city') { // light and flowing: harp, a soft foot, the horn soars; the light brings bows, a kit, trumpets
    const n = find(SOAR, b); harp(0.95); if (half || (L > 1 && beat)) add('kick', 0, 1, half ? 0.85 : 0.6); if (off) add('hat', 0, 1, 0.8); else if (L && eighth) add('hat', 0, 1, 0.45);
    if (s === 0 || s === 6 || (L && s === 10)) add('bass', ch.root + (s === 6 ? 12 : s ? 7 : 0), s ? 2 : 4, s ? 0.6 : 0.85); pad(0.9); if (L) strings(0.6, L > 2); if (L > 1 && back) add('snare', 0, 1, 0.55); if (L > 2) pad(0.6, 'choir'); if (s === 0 && at % 8 === 0) add('crash', 0, 1, 0.5);
    if (n) { add('horn', n.m, n.len, 0.85); if (L) add('chime', n.m + 12, n.len, 0.45); if (L > 1) add('second', under(n.m, ch), n.len, 0.7); if (L > 2) add('brass', n.m, n.len, 0.6); }
  } else if (sec === 'chase') { // drums, low brass; the second half takes the dragon's own theme from the bridge
    const hook = at % 16 > 7, n = find(hook ? BRIDGE.HOOK : HUNT, b);
    if (beat || (L > 1 && s === 14) || (L > 2 && (s === 3 || s === 11))) add('kick', 0, 1, beat ? 1 : 0.7); if (back) { add('snare', 0, 1, 0.95); if (L > 1) add('clap', 0, 1, 0.7); } if (eighth || L > 1) add('hat', 0, 1, off ? 1 : eighth ? 0.6 : 0.35);
    if (s === 0 || s === 3 || s === 6 || s === 11) add('taiko', s === 6 ? 45 : s ? 38 : 43, 1, 0.85); if (s % 4 !== 1) add('bass', ch.root + (s === 14 ? 7 : s % 4 === 3 ? 12 : 0), beat ? 1.7 : 0.95, beat ? 0.8 : 0.55); pad(0.8); if (L) strings(0.7, L > 2); if (s === 0 && b === 0) add('crash'); if (b === 7 && s > 11) add('snare', 0, 1, 0.3 + (s - 12) * 0.18);
    if (n) { add('riff', hook ? n.m - 12 : n.m, n.len, 1.05); if (hook) add('horn', n.m, n.len, 0.75); if (L > 1) add('tuba', (hook ? n.m - 24 : n.m - 12), n.len, 0.6); if (hook && L > 2) add('brass', n.m, n.len, 0.6); }
  } else if (sec === 'fall') { // a fast pulse under the feet that are not there, high bows that climb
    const n = find(PLUNGE, at); if (beat || (L > 1 && s % 8 === 6)) add('kick', 0, 1, beat ? 0.95 : 0.6); add('hat', 0, 1, off ? 0.9 : eighth ? 0.55 : 0.3); add('bass', ch.root + (eighth ? 0 : 12), 0.95, beat ? 0.75 : 0.45);
    add('string', [x, y, z, y][s % 4] + 12 + (s > 7 ? 12 : 0), 1, beat ? 0.95 : 0.65); if (s === 0 || s === 6 || s === 10) add('taiko', s ? 38 : 43, 1, 0.75); pad(1); if (L > 1) pad(0.7, 'choir'); if (s === 0 && at % 4 === 0) add('crash', 0, 1, 0.6); if (at % 4 === 3 && s === 0) add('riser', 0, 16, 0.8);
    if (n) { add('choir', n.m - 24, n.len, 0.7); add('brass', n.m - 12, n.len, 0.7); add('chime', n.m, n.len, 0.7); if (L > 2) add('second', under(n.m - 12, ch), n.len, 0.8); }
  } else if (sec === 'close') { // the sun is caught: one great chord, then the theme soars, warm, bells over it
    if (at === 0) { if (s === 0) { add('crash'); add('taiko', 38); add('tuba', 38, 16, 0.8); pad(1.3, 'choir'); add('horn', 62, 14, 0.8); add('second', 57, 14, 0.8); } pad(1.2); if (eighth) add('chime', [62, 69, 74, 78, 81, 86, 88, 90][s >> 1], 10, 0.8 - s * 0.02); }
    else { const n = find(SOAR, b); pad(1.1); pad(0.7, 'choir'); harp(0.7); if (half) add('bass', ch.root + (s ? 7 : 0), 6, 0.75); if (s === 0 && at < 9) add('kick', 0, 1, 0.6); if (n) { add('horn', n.m, n.len, 0.85); add('second', under(n.m, ch), n.len, 0.6); add('chime', n.m + 12, n.len, 0.5); } }
  } else if (sec === 'lost') { if (s === 0) add('bass', ch.root, 7, 0.8); pad(1.1); if (beat) add('soft', [x, y, z, y][s >> 2], 4, 0.8); if (s === 12) add('chime', z + 24, 4, 0.6); }
  else { if (s === 0) add('bass', ch.root, 7, 0.7); pad(1); if (eighth) add('pluck', [x, z, y, z, x + 12, z, y, z][s >> 1] + 12, 1, 0.5); }
  // what only accompanies gets out of the way of a tune that passes a semitone beside it
  return tune ? out.filter((n) => !COLOUR.has(n.v) || Math.abs(n.m - tune) % 12 % 10 !== 1) : out;
}

/** Which part of the song belongs to this moment. */
export function sectionOf(v: FlightView | null): Section {
  if (!v || !v.now) return 'calm'; if (v.state === 'lost') return 'lost'; if (v.state === 'won' || v.sun.state === 'caught') return 'close';
  if (v.sun.state === 'falling') return 'fall'; return (['city', 'chase', 'fall'] as const)[v.chapter];
}
export const layerOf = (light: number) => Math.min(3, Math.floor(clamp(light) * 3.5));

// ───────────────────────── the player
const AHEAD = 0.2, MIX: Record<Section, number> = { calm: 0.8, city: 0.88, chase: 0.95, fall: 0.95, close: 0.9, lost: 1 };
/** Left-right place on the screen: right is -x. */
export const screenPan = (v: FlightView, x: number) => clamp((v.flyer.x - x) / WIDE, -0.8, 0.8);
const ALL_HUMS: readonly Hum[] = ['wind', 'chain', 'beam', 'shield', 'ray', 'raise'];

export class FlightAudio extends FlightNoises {
  private next = 0; private step = 0; private origin = -1; private section: Section = 'calm'; private layer = 0;
  private thinned = false; private bent = 0; private beats = -1; /** a grain of fire cracks: how bright, for how long */ private pop = 0; private popFor = 0;
  private shape = { m: 60, tone: 0, cut: 1000, air: 1000, wind: 0, pan: 0 };

  protected hush() { if (!this.ctx) return; this.silenceAlarms(); this.setBed(1); for (const k of ALL_HUMS) this.drop(k, 0.1); }

  /** Call once per picture. */
  update(v: FlightView, dt: number) {
    this.fed = performance.now(); this.view = v; if (!this.ready()) return;
    const t = this.ctx!.currentTime, play = v.state === 'play';
    // the noises sink with slow motion, the beat does not; the band only steps back
    const cents = play && v.pace < 0.95 ? (v.pace ? clamp(520 * Math.log2(v.pace), -900, 0) : -600) : 0; if (cents !== this.bent) { this.bend.offset.cancelScheduledValues(t); this.bend.offset.setTargetAtTime(cents, t, cents < this.bent ? 0.03 : 0.05); this.bent = cents; }
    if (v.pace > 0 || !play) {
      const thin = play && v.pace < 0.8 && !v.scene; if (thin !== this.thinned) { this.thinned = thin; for (const g of [this.thinD.gain, this.thinK.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(thin ? 0.16 : 1, t, thin ? 0.03 : 0.07); } }
      this.muffle(thin ? 1700 : v.state === 'paused' || v.state === 'lost' ? 700 : DESK.open, t, 0.05);
    }
    this.pump();
    if (!play) { for (const k of ALL_HUMS) this.drop(k, k === 'wind' ? 0.6 : 0.15); this.setBed(1); return; }
    if ((this.popFor -= dt) <= 0) { this.popFor = 0.03 + 0.09 * Math.random(); this.pop = Math.random() < 0.45 ? 0.5 + 0.5 * Math.random() : 0; }
    this.air(v, t); this.chains(v, t); this.fire(v, t); this.sword(v, t); this.wings(v);
    // whatever he is about to do is heard over the band
    this.setBed(v.beam ? 0.6 : v.dragon.act ? 0.75 : v.flyer.raise ? 0.75 : 1);
  }
  /** The wind: always there, low; it rises with speed and howls in a dive. */
  private air(v: FlightView, t: number) {
    const s = this.shape, f = v.flyer, fast = clamp((f.speed - 14) / 18), gust = 0.5 + 0.28 * Math.sin(t * 0.61) + 0.22 * Math.sin(t * 1.37 + 2), k = clamp(f.dive);
    s.m = 74; s.tone = 0; s.cut = 1200; s.air = 380 + 620 * fast + 260 * gust + 1100 * k; s.wind = 0.05 + 0.12 * fast + 0.06 * gust + 0.22 * k; s.pan = 0.3 * clamp(f.bank, -1, 1);
    (this.held.wind ??= this.hold(['sine'], [1], null, 0, 0.8, this.duck)).set(s, t, 0.12);
  }
  /** A hot chain hums; the hum climbs and flutters faster as its time runs out. */
  private chains(v: FlightView, t: number) {
    let c: FlightView['chains'][number] | null = null; for (const x of v.chains) if (x.hot > 0 && x.hp && (!c || x.hot > c.hot)) c = x;
    if (!c) { this.drop('chain', 0.12); return; }
    const s = this.shape, k = clamp(1 - c.hot), flutter = 1 - 0.35 * (0.5 + 0.5 * Math.sin(v.time * (18 + 30 * k)));
    s.m = 62 + 7 * k; s.tone = 0.04 * flutter; s.cut = 1400 + 1800 * k; s.air = 2600 + 1600 * k; s.wind = 0.05 * flutter; s.pan = screenPan(v, c.x) * 0.6;
    (this.held.chain ??= this.hold(['triangle', 'sine', 'sine'], [1, 2.76, 1.006], null, 0.3, 4)).set(s, t, 0.02);
  }
  /** The jet: first it rises as a warning (k), then it roars while it burns. */
  private fire(v: FlightView, t: number) {
    const b = v.beam; if (!b) { this.drop('beam', 0.18); return; }
    const s = this.shape, k = clamp(b.k);
    if (b.live) { s.m = 38; s.tone = 0.09; s.cut = 800; s.air = 750 + 1900 * this.pop; s.wind = 0.42 * (0.8 + 0.3 * this.pop); }
    else { s.m = 36 + 14 * k; s.tone = 0.02 + 0.06 * k * k; s.cut = 350 + 900 * k; s.air = 300 + 2100 * k * k; s.wind = 0.03 + 0.2 * k * k; }
    s.pan = screenPan(v, b.x) * 0.6; (this.held.beam ??= this.hold(['sawtooth', 'sawtooth'], [1, 1.503], { rate: 23, depth: 0.7 }, 0.2, 0.9)).set(s, t, 0.02);
  }
  /** What is yours and held: the shield, the ray of light, the sword in the air. */
  private sword(v: FlightView, t: number) {
    const s = this.shape, f = v.flyer;
    if (f.shield) { s.m = 50; s.tone = 0.045; s.cut = 1000; s.air = 1700; s.wind = 0.02; s.pan = 0; (this.held.shield ??= this.hold(['sawtooth', 'triangle', 'triangle'], [1, 1.5, 2.005], null, 0.25)).set(s, t, 0.05); } else this.drop('shield', 0.1);
    if (f.ray > 0) { const low = f.ray < 0.25 ? 0.6 + 0.4 * Math.sin(v.time * 21) : 1; s.m = 62 + this.song; s.tone = 0.07 * low; s.cut = 3400; s.air = 2400 + 500 * Math.sin(v.time * 7); s.wind = 0.16 * low; s.pan = 0.2 * clamp(f.bank, -1, 1); (this.held.ray ??= this.hold(['sawtooth', 'sawtooth', 'triangle'], [1, 1.498, 2.004], { rate: 11, depth: 0.25 }, 0.35, 1)).set(s, t, 0.02); } else this.drop('ray', 0.2);
    // with no ray to give, the raised sword only sings quietly
    if (f.raise && f.ray <= 0) { const k = 0.4 + 0.6 * clamp(v.light); s.m = 67 + this.song; s.tone = 0.03 + 0.05 * k; s.cut = 900 + 2000 * k; s.air = 900 + 2600 * k; s.wind = 0.08 * k; s.pan = 0; (this.held.raise ??= this.hold(['triangle', 'triangle', 'sine'], [1, 1.498, 2.004], null, 0.5, 1.2)).set(s, t, 0.08); } else this.drop('raise', 0.1);
  }
  /** The great wings ahead, slow, on the clock of the game: louder the nearer. */
  private wings(v: FlightView) {
    const d = v.dragon, beat = Math.floor(v.time / 0.72); if (beat === this.beats) return; this.beats = beat;
    if (d.mood === 'gone' || d.mood === 'far' || v.scene) return;
    const near = clamp(1 - Math.abs(d.z - v.flyer.z) / 45); if (near > 0) this.fx('wing', screenPan(v, d.x) * 0.7, 0, 0.3 + 0.7 * near);
  }

  onEvent(e: FlightEvent, v: FlightView) {
    this.view = v; if (!this.ctx) return;
    if (e.type === 'pause' || e.type === 'won' || e.type === 'lost' || e.type === 'retry' || e.type === 'chapter' || e.type === 'scene') this.hush();
    if (!this.ready()) return;
    const side = v.dragon.side * 0.7, at = (list: readonly { id: number; x: number }[], id: number) => { const o = list.find((q) => q.id === id); return o ? screenPan(v, o.x) : 0; };
    switch (e.type) {
      case 'chapter': if (e.index) this.fx('chapter'); break;
      case 'scene': this.fx(e.what); break;
      case 'flap': this.fx('flap'); break;
      case 'dive': if (e.on) this.fx('dive'); break;
      case 'slash': this.fx('swing', 0.3 * Math.cos(e.degrees * Math.PI / 180)); break;
      case 'shield': this.fx(e.on ? 'shieldOn' : 'shieldOff'); break;
      case 'spark': this.fx('spark', at(v.sparks, e.id) * 0.6, e.row); break;
      case 'cage': this.fx('cage', at(v.cages, e.id)); break;
      case 'join': this.fx('join', at(v.mates, e.id) * 0.6, e.count, 1, 0.12); break;
      case 'mate': this.fx('mate', at(v.mates, e.id)); break;
      case 'near': this.fx('near', Math.sign(at(v.blocks, e.id)) * 0.75); break;
      case 'pass': this.fx('pass'); break;
      case 'bump': this.fx('bump', at(v.blocks, e.id)); break;
      case 'hurt': this.fx('hurt', e.by === 'bite' ? side * 0.5 : 0); break;
      case 'warn': this.fx(e.act, e.act === 'bite' ? side : screenPan(v, v.dragon.x) * 0.5, clamp(e.seconds, 0.8, 1.8)); break;
      case 'act': // the jet needs nothing: its held voice starts to roar
        if (e.act === 'bite') this.fx('chomp', side); else if (e.act === 'balls') this.fx('spit', screenPan(v, v.dragon.x) * 0.5); else if (e.act === 'topple') this.fx('crash', screenPan(v, v.dragon.x) * 0.4); break;
      case 'evade': this.fx('evade'); break;
      case 'return': this.fx('return', at(v.balls, e.id)); break;
      case 'struck': this.fx('struck', screenPan(v, e.x), 0, e.by === 'shot' ? 0.6 : 1); break;
      case 'hot': this.fx('hot', at(v.chains, e.id) * 0.6); break;
      case 'chain': this.fx(e.hp ? 'chain' : 'snapped', at(v.chains, e.id) * 0.6, e.clean ? 1 : 0); break;
      case 'ready': this.fx('ready'); break;
      case 'ray': this.fx(e.on ? 'rayOn' : 'rayOff'); break;
      case 'lost': this.fx('lost'); this.breakOff(0.9); break;
      case 'retry': this.fx('retry'); this.breakOff(0.3); break;
      case 'won': case 'pause': case 'resume': this.fx(e.type); break;
      case 'say': break;
    }
  }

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
    for (; this.next < now + ahead; this.next += this.dur, this.step++) this.playStep(this.step, this.next);
  }
  private playStep(step: number, at: number) {
    const v = this.view, e = this.epoch!, want = sectionOf(v);
    // changes happen on the beat
    if (this.origin < 0 || (step % 4 === 0 && want !== this.section)) { this.section = want; this.origin = step; this.layer = layerOf(v?.light ?? 0); this.dur = 15 / TEMPO[want]; }
    const n = step - this.origin, b = Math.floor(n / 16), s = n % 16, sec = this.section;
    if (s === 0) this.song = liftOf(sec, b);
    // new instruments come in on a half bar, one at a time
    if (n % 8 === 0) { const to = layerOf(v?.light ?? 0); this.layer = n ? this.layer + Math.sign(to - this.layer) : to; const g = MIX[sec] * (0.88 + 0.04 * this.layer); this.music.gain.setTargetAtTime(1.4 * g, at, 0.15); this.drums.gain.setTargetAtTime(DESK.drums * g, at, 0.15); }
    for (const x of score({ section: sec, bar: b, s, layer: this.layer })) this.play(x, at, e);
  }
}
