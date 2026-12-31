import { describe, expect, it } from 'vitest';
import { bar, BPM as SCORPION_BPM, type Shape } from '../../act/view/audio.ts';
import { BLOWS, FakeFight } from '../fake.ts';
import type { Blow, GuardsEvent, GuardsView, Kind } from '../types.ts';
import { BPM, CHORDS, GuardsAudio, heatOf, knocks, levelOf, LIFT, score, screenPan, sectionOf, tempo, TUNES, warnShape, type Note, type Section, type Step } from './audio.ts';

const CAST: Record<number, readonly Kind[]> = { 0: ['lance'], 1: ['hammer'], 2: ['bow'], 3: ['lance', 'hammer'] }, ROUNDS = [0, 1, 2, 3] as const, SECTIONS: Section[] = ['calm', 'gate', 'fight', 'cheer', 'win', 'lost'];
const st = (c: Partial<Step>): Step => ({ section: 'fight', round: 0, bar: 0, s: 0, level: 2, cast: CAST[c.round ?? 0], open: false, fill: 0, ...c });
const steps = (c: Partial<Step>, bars = 24) => Array.from({ length: bars * 16 }, (_, i) => score(st({ ...c, bar: i >> 4, s: i % 16 }))), notes = (c: Partial<Step>, bars = 24) => steps(c, bars).flat();
const view = (c: Partial<GuardsView> = {}): GuardsView => { const v = new FakeFight({ blows: ['low'], wind: 1, still: true, then: null, from: 1, two: false, deg: 0, hint: false, charge: 0 }).view; return Object.assign(v, { now: 1 }, c); };
const DRUM = new Set(['kick', 'snare', 'brush', 'clap', 'hat', 'tom', 'timp', 'crash', 'tick']), TUNE = new Set(['pluck', 'bone', 'fiddle', 'brass', 'soft']);

describe('the song', () => {
  it('plays in every section, inside a sensible range', () => {
    for (const section of SECTIONS) for (const round of ROUNDS) for (const n of notes({ section, round, level: 4, fill: 0.5 })) { expect(n.g).toBeGreaterThan(0); expect(n.g).toBeLessThan(1.5); expect(n.len).toBeGreaterThan(0); if (!DRUM.has(n.v)) { expect(n.m, n.v).toBeGreaterThan(30); expect(n.m, n.v).toBeLessThan(97); } }
  });
  it('bars of the tune begin on a note of their chord', () => {
    for (const [tune, chords] of [[TUNES.THEME, CHORDS.theme], [TUNES.lance, CHORDS.own], [TUNES.hammer, CHORDS.own], [TUNES.bow, CHORDS.own], [TUNES.FANFARE, CHORDS.fanfare], [TUNES.FAREWELL, CHORDS.farewell]] as const) tune.forEach((b, i) => { const m = b.get(0)!.m; expect(chords[i].notes.some((n) => (n - m) % 12 === 0), `bar ${i}`).toBe(true); });
  });
  it('nobody rubs against the others by a semitone on a beat, both tunes at once included', () => {
    for (const round of ROUNDS) for (const section of ['fight', 'cheer', 'win'] as const) steps({ round, section, level: 4 }, section === 'win' ? 8 : 24).forEach((now, i) => {
      if (i % 4) return; const tones = now.filter((n) => !DRUM.has(n.v));
      for (const a of tones) for (const b of tones) expect(Math.abs(a.m - b.m) % 12 === 1 || Math.abs(a.m - b.m) % 12 === 11, `${section} round ${round} bar ${i >> 4} step ${i % 16}: ${a.v} ${a.m} / ${b.v} ${b.m}`).toBe(false);
    });
  });
  it('grows with every level', () => { for (const round of ROUNDS) { const n = [1, 2, 3, 4].map((level) => notes({ round, level }).length); for (let i = 1; i < 4; i++) expect(n[i], `round ${round}`).toBeGreaterThan(n[i - 1]); } });
  it('gives every guard his own instrument and takes it away with him', () => {
    const has = (c: Partial<Step>, v: Note['v']) => notes(c).some((n) => n.v === v);
    expect(has({ round: 0 }, 'pluck')).toBe(true); expect(has({ round: 1 }, 'tuba')).toBe(true); expect(has({ round: 2 }, 'fiddle')).toBe(true); expect(has({ round: 3 }, 'pluck') && has({ round: 3 }, 'tuba')).toBe(true);
    for (const v of ['chime', 'tick'] as const) for (const round of [0, 3] as const) { expect(has({ round }, v), v).toBe(true); expect(has({ round: 3, cast: ['hammer'] }, v), v).toBe(false); }
    expect(has({ round: 3, cast: ['lance'] }, 'tuba')).toBe(false); expect(has({ round: 3, cast: ['hammer'] }, 'pluck')).toBe(false);
  });
  it('carries the same tune in all four rounds, the beetle at half speed', () => {
    const lead = (round: 0 | 1 | 2 | 3) => steps({ round, level: 1 }, 1).map((s) => s.find((n) => TUNE.has(n.v) && n.g > 0.8)).filter((n) => n).map((n) => n!.m % 12);
    expect(lead(0)).toEqual(lead(3)); expect(lead(2)).toEqual(lead(0)); expect(lead(0).slice(0, lead(1).length)).toEqual(lead(1));
  });
  it('ends in the key and at the speed of the scorpion', () => {
    expect(tempo('fight', 999)).toBe(BPM); expect(tempo('win', 0)).toBe(BPM); expect(tempo('win', 8 * 16)).toBe(SCORPION_BPM); expect(LIFT).toHaveLength(4);
    const hook = bar('E4.3 B4.3 A4.2 G4.2 A4.2 B4.4'); for (const [s, n] of hook) expect(score(st({ section: 'win', bar: 8, s })).some((x) => x.v === 'soft' && x.m === n.m)).toBe(true);
  });
  it('knows the moment', () => {
    const v = view(); expect(sectionOf(null)).toBe('calm'); expect(sectionOf(v)).toBe('fight'); v.guards[0].act = 'enter'; expect(sectionOf(v)).toBe('gate'); v.guards[0].act = 'beaten'; expect(sectionOf(v)).toBe('cheer');
    expect(sectionOf(view({ state: 'won' }))).toBe('win'); expect(sectionOf(view({ state: 'lost' }))).toBe('lost');
  });
  it('heats up with the chain and with the end of the energy, without flicker', () => {
    const a = view(), b = view({ chain: 6 }), c = view(); c.guards[0].hp = 0.1; expect(heatOf(b)).toBeGreaterThan(heatOf(a)); expect(heatOf(c)).toBeGreaterThan(heatOf(a));
    expect(levelOf(0.1, 1)).toBe(1); expect(levelOf(1, 1)).toBe(4); expect(levelOf(0.45, 2)).toBe(2); expect(levelOf(0.45, 3)).toBe(2); expect(levelOf(0.5, 3)).toBe(3);
  });
});

describe('warnings', () => {
  const at = (b: Blow, k: number, fly = false) => ({ ...warnShape(b, k, 1, fly, {} as Shape) }), loud = (s: Shape) => s.tone + s.wind;
  it('grow until the touch and stay in range', () => {
    for (const b of BLOWS) {
      const mean = (from: number) => Array.from({ length: 21 }, (_, i) => loud(at(b, from + i * 0.01))).reduce((x, y) => x + y) / 21; // they tremble
      expect(mean(0.79), b).toBeGreaterThan(mean(0) * 1.3); expect(at(b, 0.98).m).toBeGreaterThan(at(b, 0).m + 5);
      for (const fly of [false, true]) for (let k = 0; k <= 1; k += 0.05) { const s = at(b, k, fly); expect(Object.values(s).every(Number.isFinite)).toBe(true); expect(s.cut).toBeLessThan(4500); expect(s.air).toBeLessThan(5200); expect(Math.abs(s.pan)).toBeLessThanOrEqual(0.9); }
    }
  });
  it('along the floor is deep, over the head is high, straight at you is between', () => {
    const mid = (b: Blow) => at(b, 0.5).m; for (const deep of ['low', 'quake'] as const) for (const high of ['high', 'spin'] as const) { expect(mid(high)).toBeGreaterThan(mid(deep) + 18); expect(mid('thrust')).toBeGreaterThan(mid(deep)); expect(mid('thrust')).toBeLessThan(mid(high)); }
  });
  it('three blows of the Lantern, three ways up: late, at once, down first', () => {
    const way = (b: Blow) => (at(b, 0.4).m - at(b, 0).m) / (at(b, 1).m - at(b, 0).m); expect(way('low')).toBeLessThan(0.2); expect(way('low')).toBeGreaterThan(0); expect(way('high')).toBeGreaterThan(0.6); expect(way('thrust')).toBeLessThan(-0.2);
  });
  it('count three even knocks', () => { for (const s of [0.8, 1.15, 1.8]) { const [a, b, c] = knocks(s); expect(a - b).toBeCloseTo(b - c); expect(b - c).toBeCloseTo(c); expect(a).toBeLessThan(s); } });
});

it('puts sounds on the side where they are seen', () => {
  const v = view(); Object.assign(v.hero, { x: 0, z: 3, yaw: Math.PI }); expect(screenPan(v, 0, 0)).toBeCloseTo(0); expect(screenPan(v, 2, 0)).toBeGreaterThan(0.3); expect(screenPan(v, -2, 0)).toBeLessThan(-0.3);
});

it('is silent and safe without WebAudio', () => {
  const a = new GuardsAudio(), v = view(); a.setMusic('guards'); a.unlock(); a.update(v, 0.016);
  for (const type of ['jump', 'won', 'lost', 'pause', 'retry', 'raise', 'special'] as const) a.onEvent({ type } as GuardsEvent, v);
  a.muted = true; expect(a.muted).toBe(true); expect(a.live).toBe(0); a.setMusic(null); a.dispose();
});
