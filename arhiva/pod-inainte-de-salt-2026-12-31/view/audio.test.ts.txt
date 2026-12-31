import { describe, expect, it } from 'vitest';
import { BPM as FIGHT_BPM, score as fight } from '../../solar/view/audio.ts';
import { BPM as ROAD_BPM } from '../../drum-nou/view/audio-song.ts';
import type { Kind } from '../../garzi/types.ts';
import { fakeRoad } from '../fake.ts';
import type { Part, RoadEvent, RoadView } from '../types.ts';
import { ALARM, dangerShape, FX, type Alarm, type AlarmShape } from './audio-fx.ts';
import { BPM, chordOf, DRUMS, FEET, lampNote, layerOf, LIFT, onGrid, rung, score, sectionOf, SONG, CHORDS, type Section, type Step } from './audio-song.ts';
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
  it('has the speed at which the fight begins, faster than the road before; two feet of the hero to a beat', () => { expect(BPM).toBe(FIGHT_BPM[0]); expect(BPM).toBeGreaterThan(ROAD_BPM); expect(FEET).toBeCloseTo(2 * BPM / 60); });
  it('is made of the theme of the fight', () => {
    const theirs = (section: 'fight' | 'hero', v: string, i: number) => Array.from({ length: 16 }, (_, s) => fight({ section, bar: i, s, level: 4, phase: 0, half: false, fill: 0, open: false }).filter((n) => n.v === v).map((n) => [s, n.m, n.len])).flat();
    const ours = (b: (typeof SONG.VERSE)[number]) => [...b].map(([s, n]) => [s, n.m, n.len]);
    for (let i = 0; i < 4; i++) expect(ours(SONG.VERSE[i])).toEqual(theirs('hero', 'lead', i)); for (let i = 0; i < 8; i++) expect(ours(SONG.HOOK[i])).toEqual(theirs('fight', 'lead', i)); for (const [mine, bar] of [[0, 8], [1, 9], [2, 10], [3, 11], [6, 14], [7, 15]]) expect(ours(SONG.RIFF[mine])).toEqual(theirs('fight', 'riff', bar));
  });
  it('runs from the first bar and gains with every step of light and every stretch', () => {
    const many = (part: Part, layer: number) => steps({ part, layer }).flat().length; expect(many(0, 0)).toBeLessThan(many(1, 0)); expect(many(1, 0)).toBeLessThan(many(2, 1)); expect(steps({ layer: 0 }).flat().some((n) => n.v === 'kick')).toBe(true);
    for (const part of PARTS) for (let layer = part === 2 ? 2 : 1; layer < 5; layer++) expect(steps({ part, layer }).flat().length, `part ${part} layer ${layer}`).toBeGreaterThan(steps({ part, layer: layer - 1 }).flat().length);
  });
  it('gives every stretch its colour', () => {
    const has = (part: Part, v: string) => steps({ part }).flat().some((n) => n.v === v);
    expect(PARTS.map((p) => has(p, 'pluck'))).toEqual([true, true, false]); expect(PARTS.map((p) => has(p, 'stab'))).toEqual([false, true, true]); expect(PARTS.map((p) => has(p, 'riff'))).toEqual([false, false, true]); expect(PARTS.map((part) => chordOf('run', 0, part).dark)).toEqual([false, false, true]);
  });
  it('tunes begin their bars on a note of the chord', () => {
    for (const [tune, chords] of [[SONG.VERSE, CHORDS.verse], [SONG.RISE, CHORDS.rise], [SONG.HOOK, CHORDS.hook], [SONG.RIFF, CHORDS.riff]] as const) tune.forEach((b, i) => { const m = b.get(0)!.m; expect(chords[i].notes.some((n) => (n - m) % 12 === 0), `bar ${i}`).toBe(true); });
  });
  it('nobody rubs against the others by a semitone on a beat', () => {
    for (const section of ['run', 'free', 'fight', 'cheer', 'home'] as const) for (const part of PARTS) for (const who of KINDS) steps({ section, part, who }).forEach((now, i) => {
      if (i % 4 || (section === 'home' && i >= 64 && i < 128)) return; const tones = now.filter((n) => !DRUMS.has(n.v) && n.v !== 'bass'); /* the theme of the fight leans on its bass */ // the last chord is a wide one, its ninth is meant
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
  it('ring on a note of the chord that sounds', () => { for (const s of SECTIONS) for (let b = 0; b < 16; b++) for (let n = 0; n < 30; n++) for (const lift of LIFT) for (const part of PARTS) { const c = chordOf(s, b, part), m = lampNote(c, n, lift) - lift; expect(c.notes.some((x) => (x - m) % 12 === 0)).toBe(true); expect(m).toBeGreaterThan(72); expect(m).toBeLessThan(106); } });
  it('climb, one after the other', () => { for (let n = 1; n < 7; n++) expect(lampNote(CHORDS.verse[0], n, 0)).toBeGreaterThan(lampNote(CHORDS.verse[0], n - 1, 0)); });
  it('wait for the next small beat, never longer than 80 ms', () => { for (let t = 5; t < 7; t += 0.0037) for (const next of [4.9, 6, 7.1]) { const at = onGrid(t, next, 15 / BPM); expect(at - t).toBeGreaterThanOrEqual(-1e-5); expect(at - t).toBeLessThanOrEqual(0.0800001); } });
});

it('struck pups climb a ladder in the colour of the moment', () => { for (const dark of [false, true]) for (let n = 1; n < 15; n++) expect(rung(n, dark)).toBeGreaterThan(rung(n - 1, dark)); expect(rung(2)).toBe(66); expect(rung(1, true)).toBe(65); });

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
    for (const step of ['wheel', 'trolley'] as const) { expect(m('column'), step).toBeLessThan(m(step)); expect(m(step), step).toBeLessThan(m('girder')); } expect(m('girder')).toBeGreaterThan(m('column') + 18); });
});

it('puts sounds on the side where they are seen', () => { const v = view(); v.hero.x = 0; expect(screenPan(v, 0)).toBeCloseTo(0); expect(screenPan(v, -1.7)).toBeGreaterThan(0.3); expect(screenPan(v, 1.7)).toBeLessThan(-0.3); });
it('has a level for every noise', () => { for (const a of ['wheel', 'trolley', 'column', 'girder', 'blaze', 'pup', 'puff', 'clank', 'giggle', 'block', 'split', 'stumble', 'missPuff', 'ignite', 'cool', 'roar'] as const) expect(FX[a], a).toBeDefined(); for (const [name, [trim, dip, , verb]] of Object.entries(FX)) { expect(trim, name).toBeGreaterThan(0); expect(dip).toBeLessThanOrEqual(1); expect(verb).toBeLessThan(1); } });
/** Stands for the sound card (as in src/duel/view/audio.test.ts): refuses what WebAudio refuses, ends sources when their time has passed, counts connected nodes until they are let go. */
function fake() {
  const ok = (x: number) => { if (!Number.isFinite(x)) throw new Error('not finite'); };
  const made = { sources: 0 }, wired = new Set<object>(), sources = new Set<{ end: number; onended?: () => void }>();
  const param = () => ({ value: 0, setValueAtTime: ok, setTargetAtTime: ok, linearRampToValueAtTime: ok, cancelScheduledValues: ok, exponentialRampToValueAtTime: (x: number) => { ok(x); if (x <= 0) throw new Error('ramp to zero'); } });
  const node = () => {
    const n = {
      gain: param(), frequency: param(), detune: param(), Q: param(), pan: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), offset: param(), playbackRate: param(), end: Infinity, onended: undefined as (() => void) | undefined,
      connect() { wired.add(n); }, disconnect() { wired.delete(n); }, start() { made.sources++; sources.add(n); }, stop(t: number) { ok(t); n.end = Math.min(n.end, t); },
    };
    return n;
  };
  const ctx = new Proxy({ currentTime: 1, sampleRate: 800, state: 'running', destination: {}, createBuffer: (_: number, len: number) => { const d = new Float32Array(len); return { getChannelData: () => d }; } } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? node });
  const raw = ctx as unknown as { currentTime: number };
  const pass = (s: number) => { raw.currentTime += s; for (const n of [...sources]) if (n.end <= raw.currentTime) { sources.delete(n); n.onended?.(); } };
  return { ctx: ctx as unknown as BaseAudioContext, made, wired, pass };
}

const KIND_LIST = ['pup', 'puff', 'dragon', 'wheel', 'trolley', 'column', 'girder', 'blaze'] as const;
const EVENTS: RoadEvent[] = [
  ...KIND_LIST.flatMap((kind): RoadEvent[] => [{ type: 'seen', id: 1, kind, ask: null, seconds: 3 }, { type: 'missed', id: 1, kind }, { type: 'cut', id: 1, kind, degrees: 30, nth: 1, of: 3 }, { type: 'cut', id: 1, kind, degrees: 30, nth: 3, of: 3 }, { type: 'stumble', id: 1, kind }]),
  ...(['wheel', 'trolley', 'column', 'girder', 'blaze'] as const).map((kind): RoadEvent => ({ type: 'strike', id: 1, kind })), ...(['jump', 'shield'] as const).flatMap((ask): RoadEvent[] => [{ type: 'evade', ask, perfect: false }, { type: 'evade', ask, perfect: true }]),
  { type: 'part', index: 0 }, { type: 'part', index: 1 }, { type: 'arena', index: 1 }, { type: 'dash', dir: 1 }, { type: 'jump' }, { type: 'land' }, { type: 'duck' }, { type: 'shield', on: true }, { type: 'shield', on: false }, { type: 'slash', degrees: 40 }, { type: 'clank', id: 1 }, { type: 'lamp', index: 2 },
  { type: 'enter', id: 1 }, { type: 'open', id: 1 }, { type: 'hit', id: 1, nth: 1, special: false }, { type: 'hit', id: 1, nth: 2, special: false }, { type: 'hit', id: 1, nth: 1, special: true }, { type: 'clang', id: 1 }, { type: 'beaten', id: 1 }, { type: 'ignite' }, { type: 'cool' }, { type: 'ready' }, { type: 'raise' }, { type: 'special' }, { type: 'hurt', hearts: 2 }, { type: 'won' }, { type: 'lost' }, { type: 'retry' }, { type: 'pause' }, { type: 'resume' },
];
it('sounds for every event, and lets every node go', () => {
  for (const e of EVENTS) for (const kind of ['lance', 'bow', 'hammer'] as const) {
    const { ctx, made, wired, pass } = fake(), a = new RoadAudio(ctx), rest = wired.size, before = made.sources, v = view({ recruits: [{ ...fakeRoad(1, { fight: true }).recruits[0], kind }] }); v.hero.fire = 0.5;
    a.onEvent(e, v); if (e.type === 'part' && e.index === 0) a.onEvent(e, view({ stats: { ...v.stats, seconds: 0 }, hero: { ...v.hero, z: 0 } }));
    for (let i = 0; i < 100; i++) { a.update(view({ time: 1, pace: 0, things: [], hero: { ...v.hero, fire: 0 } }), 0.05); pass(0.05); } expect(made.sources, JSON.stringify(e)).toBeGreaterThan(before);
    a.update(view({ state: 'paused', things: [] }), 0.05); a.setMusic(null); pass(30); expect(a.live, JSON.stringify(e)).toBe(0); expect(wired.size, JSON.stringify(e)).toBeLessThanOrEqual(rest + 1); a.dispose(); // + the bend, wired to its first noise
  }
});
it('leaves nothing behind when the music is switched off in the middle of everything', () => {
  const { ctx, wired, pass } = fake(), a = new RoadAudio(ctx), rest = wired.size; a.setMusic('road');
  for (let i = 0; i < 700; i++) {
    const t = i / 20, v = fakeRoad(t, { good: i % 3 > 0 }), k = t % 3 / 3, blaze = { ...v.things[0], id: 9000 + Math.floor(t / 3), kind: 'blaze' as const, left: 3 * (0.8 - k), k, state: k > 0.8 ? 'passed' as const : 'coming' as const, since: 3 * (k - 0.8) };
    v.part = Math.min(2, Math.floor(t / 12)) as Part; v.things = [...v.things, blaze]; v.hero.fire = 1 - k; v.hero.shield = k > 0.6; a.update(v, 0.05); a.onEvent(EVENTS[(i * 7) % EVENTS.length], v); pass(0.05);
  }
  expect(a.peak).toBeLessThan(190); a.setMusic(null); a.update(view({ state: 'paused', things: [] }), 0.05); pass(30); expect(a.live).toBe(0); expect(wired.size).toBeLessThanOrEqual(rest + 1); a.dispose();
});
it('is silent and safe without WebAudio', () => {
  const a = new RoadAudio(), v = view(); a.setMusic('road'); a.unlock(); a.update(v, 0.016);
  for (const type of ['jump', 'land', 'won', 'lost', 'pause', 'retry', 'raise', 'special', 'ready', 'ignite', 'cool'] as const) a.onEvent({ type } as RoadEvent, v);
  a.onEvent({ type: 'lamp', index: 3 }, v); a.muted = true; expect(a.muted).toBe(true); expect(a.live).toBe(0); a.setMusic(null); a.dispose();
});
