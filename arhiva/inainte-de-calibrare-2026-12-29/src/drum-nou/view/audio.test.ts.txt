import { describe, expect, it } from 'vitest';
import { BPM as GUARDS_BPM } from '../../garzi/view/audio.ts';
import type { Kind } from '../../garzi/types.ts';
import { fakeRoad } from '../fake.ts';
import type { Part, RoadEvent, RoadView } from '../types.ts';
import { ALARM, dangerShape, FX, type Alarm, type AlarmShape } from './audio-fx.ts';
import { BPM, chordOf, DRUMS, FEET, lampNote, layerOf, LIFT, onGrid, score, sectionOf, SONG, CHORDS, type Section, type Step } from './audio-song.ts';
import { RoadAudio, screenPan } from './audio.ts';

const SECTIONS: Section[] = ['calm', 'run', 'free', 'fight', 'cheer', 'home', 'lost'], PARTS: Part[] = [0, 1, 2], KINDS: (Kind | null)[] = [null, 'lance', 'bow', 'hammer'];
const steps = (c: Partial<Step>, bars = 16) => Array.from({ length: bars * 16 }, (_, i) => score({ section: 'run', part: 0, layer: 4, who: null, open: false, ...c, bar: i >> 4, s: i % 16 }));
const view = (c: Partial<RoadView> = {}): RoadView => ({ ...fakeRoad(1), ...c });

describe('the song of the road', () => {
  it('plays in every section, inside a sensible range', () => {
    for (const section of SECTIONS) for (const part of PARTS) for (const who of KINDS) for (const n of steps({ section, part, who, open: true }).flat()) {
      expect(n.g).toBeGreaterThan(0); expect(n.g).toBeLessThan(1.5); expect(n.len).toBeGreaterThan(0); if (!DRUMS.has(n.v)) { expect(n.m, `${section} ${part} ${n.v}`).toBeGreaterThan(30); expect(n.m, `${section} ${part} ${n.v}`).toBeLessThan(101); }
    }
  });
  it('has the speed of the guards, two feet of the hero to a beat', () => { expect(BPM).toBe(GUARDS_BPM); expect(FEET).toBeCloseTo(2 * BPM / 60); });
  it('begins almost empty and gains with every step of light', () => {
    expect(new Set(steps({ layer: 0 }).flat().map((n) => n.v))).toEqual(new Set(['pluck', 'bass']));
    for (const part of PARTS) for (let layer = 1; layer < 5; layer++) if (part < 2 || layer < 4) expect(steps({ part, layer }).flat().length, `part ${part} layer ${layer}`).toBeGreaterThan(steps({ part, layer: layer - 1 }).flat().length);
  });
  it('gives every stretch its colour', () => {
    const has = (part: Part, v: string) => steps({ part }).flat().some((n) => n.v === v);
    expect(PARTS.map((p) => has(p, 'glass'))).toEqual([true, false, false]); expect(PARTS.map((p) => has(p, 'wire'))).toEqual([false, true, false]); expect(PARTS.map((p) => has(p, 'honk'))).toEqual([false, false, true]);
  });
  it('tunes begin their bars on a note of the chord', () => {
    for (const [tune, chords] of [[SONG.VERSE, CHORDS.verse], [SONG.THIEF, CHORDS.verse], [SONG.RISE, CHORDS.rise], [SONG.MARCH, CHORDS.march]] as const) tune.forEach((b, i) => { const m = b.get(0)!.m; expect(chords[i].notes.some((n) => (n - m) % 12 === 0), `bar ${i}`).toBe(true); });
  });
  it('nobody rubs against the others by a semitone on a beat', () => {
    for (const section of ['run', 'free', 'fight', 'cheer', 'home'] as const) for (const part of PARTS) for (const who of KINDS) steps({ section, part, who }).forEach((now, i) => {
      if (i % 4 || (section === 'home' && i >= 64 && i < 128)) return; const tones = now.filter((n) => !DRUMS.has(n.v)); // the last chord is a wide one, its seventh is meant
      for (const a of tones) for (const b of tones) expect([1, 11], `${section} ${part} ${who} bar ${i >> 4} step ${i % 16}: ${a.v} ${a.m} / ${b.v} ${b.m}`).not.toContain(Math.abs(a.m - b.m) % 12);
    });
  });
  it('knows the moment', () => {
    const r = (id: number, act: string) => ({ ...fakeRoad(1, { fight: true }).recruits[0], id, act }) as RoadView['recruits'][number];
    expect(sectionOf(null)).toBe('calm'); expect(sectionOf(view())).toBe('run'); expect(sectionOf(view({ part: 2, light: 0.9 }))).toBe('run'); expect(sectionOf(view({ part: 2, light: 1 }))).toBe('free'); expect(sectionOf(view({ at: 'gate' }))).toBe('home'); expect(sectionOf(view({ state: 'won' }))).toBe('home'); expect(sectionOf(view({ state: 'lost' }))).toBe('lost');
    expect(sectionOf(view({ part: 1, at: 'fight', recruits: [r(201, 'beaten')] }))).toBe('fight'); expect(sectionOf(view({ part: 1, at: 'fight', recruits: [r(202, 'beaten')] }))).toBe('cheer'); expect(sectionOf(view({ at: 'cheer' }))).toBe('cheer');
  });
  it('counts the light of its own stretch', () => {
    for (const p of [0, 1] as const) expect([0, 0.075, 0.15, 0.225, 0.3].map((l) => layerOf(l, p))).toEqual([0, 1, 2, 3, 4]); expect([0, 0.4 / 3, 0.8 / 3, 0.4].map((l) => layerOf(l, 2))).toEqual([1, 2, 3, 4]);
  });
});

describe('lamps', () => {
  it('ring on a note of the chord that sounds', () => { for (const s of SECTIONS) for (let b = 0; b < 16; b++) for (let n = 0; n < 30; n++) for (const lift of LIFT) { const c = chordOf(s, b), m = lampNote(c, n, lift) - lift; expect(c.notes.some((x) => (x - m) % 12 === 0)).toBe(true); expect(m).toBeGreaterThan(72); expect(m).toBeLessThan(106); } });
  it('climb, one after the other', () => { for (let n = 1; n < 7; n++) expect(lampNote(CHORDS.verse[0], n, 0)).toBeGreaterThan(lampNote(CHORDS.verse[0], n - 1, 0)); });
  it('wait for the next small beat, never longer than 80 ms', () => { for (let t = 5; t < 7; t += 0.0037) for (const next of [4.9, 6, 7.1]) { const at = onGrid(t, next, 15 / BPM); expect(at - t).toBeGreaterThanOrEqual(-1e-5); expect(at - t).toBeLessThanOrEqual(0.0800001); } });
});

describe('alarms', () => {
  const ALL = Object.keys(ALARM) as Alarm[], at = (a: Alarm, k: number) => ({ ...dangerShape(a, k, 0, {} as AlarmShape) });
  it('grow and rise until the touch and stay in range', () => {
    for (const a of ALL) {
      const mean = (from: number) => Array.from({ length: 21 }, (_, i) => at(a, from + i * 0.01)).reduce((x, s) => x + s.tone + s.wind, 0) / 21; // they tremble
      expect(mean(0.79), a).toBeGreaterThan(mean(0) * 1.3); expect(at(a, 0.98).m, a).toBeGreaterThan(at(a, 0).m + 5);
      for (let k = 0; k <= 1; k += 0.02) { const s = at(a, k); expect(Object.values(s).every(Number.isFinite)).toBe(true); expect(s.cut).toBeLessThan(4600); expect(s.air).toBeLessThan(5600); expect(Math.abs(s.pan)).toBeLessThanOrEqual(0.9); }
    }
  });
  it('deep = jump, high = duck, between = step', () => { const m = (a: Alarm) => at(a, 0.5).m;
    for (const step of ['barrel', 'cart'] as const) { expect(m('log'), step).toBeLessThan(m(step)); expect(m(step), step).toBeLessThan(m('beam')); } expect(m('beam')).toBeGreaterThan(m('log') + 18); });
});

it('puts sounds on the side where they are seen', () => { const v = view(); v.hero.x = 0; expect(screenPan(v, 0)).toBeCloseTo(0); expect(screenPan(v, -1.7)).toBeGreaterThan(0.3); expect(screenPan(v, 1.7)).toBeLessThan(-0.3); });
it('has a level for every noise', () => { for (const a of ['barrel', 'cart', 'log', 'beam', 'bug', 'clank', 'giggle', 'block', 'stumble', 'web', 'missWeb'] as const) expect(FX[a], a).toBeDefined(); for (const [name, [trim, dip, , verb]] of Object.entries(FX)) { expect(trim, name).toBeGreaterThan(0); expect(dip).toBeLessThanOrEqual(1); expect(verb).toBeLessThan(1); } });
it('is silent and safe without WebAudio', () => {
  const a = new RoadAudio(), v = view(); a.setMusic('road'); a.unlock(); a.update(v, 0.016);
  for (const type of ['jump', 'land', 'won', 'lost', 'pause', 'retry', 'raise', 'special', 'ready'] as const) a.onEvent({ type } as RoadEvent, v);
  a.onEvent({ type: 'lamp', index: 3 }, v); a.muted = true; expect(a.muted).toBe(true); expect(a.live).toBe(0); a.setMusic(null); a.dispose();
});
