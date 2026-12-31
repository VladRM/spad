import { describe, expect, it } from 'vitest';
import type { Shape } from '../../act/view/audio.ts';
import { fakeTitan } from '../fake.ts';
import { MASTS } from '../frame.ts';
import type { Threat, ThreatId, TitanEvent } from '../types.ts';
import { CHORDS, eta, footSteps, LIFT, pulled, score, screenPan, sectionOf, TitanAudio, TUNES, warnShape, type Section, type Step } from './audio.ts';

const THREATS: ThreatId[] = ['zap', 'crate', 'wave', 'tail', 'flea', 'fall'], SECTIONS: Section[] = ['calm', 'walk', 'fall', 'full', 'fly', 'win', 'lost'];
const st = (c: Partial<Step>): Step => ({ section: 'walk', bar: 0, s: 0, p: (c.s ?? 0) % 16, foot: 16, level: 2, part: 0, fill: 0, fresh: false, air: false, ...c });
const notes = (c: Partial<Step>, bars = 16) => Array.from({ length: bars * 16 }, (_, i) => score(st({ ...c, bar: i >> 4, s: i % 16, p: i % (c.foot === 32 ? 32 : 16) }))).flat();
const base = { id: 1, stage: 'warn' as const, k: 0, left: 1 };

describe('the song', () => {
  it('every section plays, inside a sensible range', () => {
    for (const section of SECTIONS) for (const n of notes({ section, level: 4, part: 2 })) { expect(n.g).toBeGreaterThan(0); expect(n.g).toBeLessThan(1.5); if (n.m > 1) { expect(n.m).toBeGreaterThan(30); expect(n.m).toBeLessThan(96); } }
  });
  it('one footfall = one accent, for short and long legs', () => {
    for (const foot of [8, 16, 32] as const) expect(notes({ foot }).filter((n) => n.v === 'boom' && n.g > 0.8).length).toBe(256 / foot);
  });
  it('bars of the melodies begin on a note of their chord', () => {
    for (const [tune, chords] of [[TUNES.THEME, CHORDS.walk], [TUNES.FULL, CHORDS.full]] as const) tune.forEach((b, i) => { const m = b.get(0)!.m; expect(chords[i].notes.some((n) => (n - m) % 12 === 0), `bar ${i}`).toBe(true); });
  });
  it('grows with heat and from part to part, and ends in the key of the scorpion', () => {
    const heat = [1, 2, 3, 4].map((level) => notes({ level }).length), part = [0, 1, 2].map((p) => notes({ part: p }).length);
    for (let i = 1; i < 4; i++) expect(heat[i]).toBeGreaterThan(heat[i - 1]);
    for (let i = 1; i < 3; i++) expect(part[i]).toBeGreaterThan(part[i - 1]);
    expect(LIFT[2]).toBe(0);
  });
  it('no drums in the air', () => { expect(notes({ section: 'full', air: true }).some((n) => ['boom', 'snare', 'taiko', 'hat'].includes(n.v))).toBe(false); });
  it('knows the moment', () => {
    const fall: Threat = { ...base, kind: 'fall', mast: 'A', x: 0, angle: 0, half: 1 };
    expect(sectionOf(null)).toBe('calm'); expect(sectionOf(fakeTitan())).toBe('walk'); expect(sectionOf(fakeTitan({ threats: [fall] }))).toBe('fall');
    expect(sectionOf(fakeTitan(), true)).toBe('full'); expect(sectionOf(fakeTitan({ lurch: 0.4 }))).toBe('fly'); expect(sectionOf(fakeTitan({ state: 'won' }), true)).toBe('win');
  });
  it('any walk gives a sensible tempo, and we bend towards the giant only a little', () => {
    for (let f = 0.9; f < 6; f += 0.1) { const one = f / footSteps(f); expect(one).toBeGreaterThan(0.085); expect(one).toBeLessThan(0.235); }
    expect(pulled(0.1, 1)).toBeLessThan(0.1); expect(pulled(0.1, -1)).toBeGreaterThan(0.1); expect(pulled(0.1, 50)).toBeGreaterThan(0.085);
  });
});

describe('warnings', () => {
  const at = (id: ThreatId, k: number) => warnShape(id, k, false, {} as Shape), loud = (s: Shape) => s.tone + s.wind;
  it('grow until the hit and stay in range', () => {
    for (const id of THREATS) {
      const mean = (from: number) => Array.from({ length: 21 }, (_, i) => loud(at(id, from + i * 0.01))).reduce((a, b) => a + b) / 21; // they tremble
      expect(mean(0.79)).toBeGreaterThan(mean(0) * 1.3); expect(at(id, 0.99).m).toBeGreaterThan(at(id, 0).m);
      for (let k = 0; k <= 1; k += 0.05) { const s = at(id, k); expect(Object.values(s).every(Number.isFinite)).toBe(true); expect(s.air).toBeLessThan(4500); expect(s.cut).toBeLessThan(4500); }
    }
  });
  it('over the head is high, along the floor is deep', () => { expect(at('tail', 0.5).m).toBeGreaterThan(at('wave', 0.5).m + 20); });
  it('count the way that comes after the warning', () => {
    const v = fakeTitan(), wave: Threat = { ...base, kind: 'wave', z: -9, h: 0.5, side: 'L' }, crate: Threat = { ...base, kind: 'crate', x: 6.9, v: 0, size: 0.95, spin: 0 };
    expect(eta(wave, v)).toBeGreaterThan(1.9); expect(eta({ ...wave, stage: 'hit', z: 0 }, v)).toBeCloseTo(0);
    expect(eta(crate, v)).toBeGreaterThan(2); expect(eta({ ...crate, stage: 'hit', x: 0.7, v: -5 }, v)).toBeCloseTo(0);
    expect(eta({ ...base, kind: 'zap', mast: 'A', x: 0, r: 1, locked: false }, v)).toBe(1);
  });
});

it('puts sounds on the side where they are seen', () => {
  const v = fakeTitan(); expect(screenPan(v, 3)).toBeGreaterThan(0.3); expect(screenPan(v, -3)).toBeLessThan(-0.3); expect(screenPan(v, 0)).toBe(0);
  expect(screenPan(v, MASTS.B.x, MASTS.B.z)).toBeLessThan(-0.35); expect(screenPan(v, MASTS.C.x, MASTS.C.z)).toBeGreaterThan(0.35);
});

it('is silent and safe without WebAudio', () => {
  const a = new TitanAudio(), v = fakeTitan();
  a.setMusic('titan'); a.unlock(); a.update(v, 0.016);
  for (const type of ['jump', 'won', 'lost', 'pause', 'retry', 'raise'] as const) a.onEvent({ type } as TitanEvent, v);
  a.muted = true; expect(a.muted).toBe(true); a.setMusic(null); a.dispose();
});
