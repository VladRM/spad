import { describe, expect, it } from 'vitest';
import { fakeView } from '../fake.ts';
import type { ActEvent, AttackId } from '../types.ts';
import { ActAudio, bar, knocks, levelOf, score, screenPan, sectionOf, warnShape, type Section, type Shape, type Step } from './audio.ts';

const ATTACKS: AttackId[] = ['stab', 'sweep', 'wave', 'roll', 'bolt', 'charge', 'claw'];
const st = (c: Partial<Step>): Step => ({ section: 'fight', bar: 0, s: 0, level: 2, phase: 0, half: false, fill: 0, open: false, ...c });
const notes = (c: Partial<Step>, bars = 16) => Array.from({ length: bars * 16 }, (_, i) => score(st({ ...c, bar: i >> 4, s: i % 16 }))).flat();

describe('the song', () => {
  it('reads bars and refuses a crooked one', () => {
    expect([...bar('E4.4 -.4 F#5.8')]).toEqual([[0, { m: 64, len: 4 }], [8, { m: 78, len: 8 }]]);
    expect(() => bar('E4.4')).toThrow();
  });
  it('every section plays, inside a sensible range', () => {
    for (const section of ['intro', 'fight', 'hero', 'break', 'final', 'win', 'lost'] as Section[]) {
      const all = notes({ section, level: 4, phase: 2 });
      expect(all.length).toBeGreaterThan(20);
      for (const n of all) { expect(n.g).toBeGreaterThan(0); expect(n.g).toBeLessThan(1.3); if (n.m) { expect(n.m).toBeGreaterThan(30); expect(n.m).toBeLessThan(96); } }
    }
  });
  it('gains layers with heat, thins out in slow motion, rolls into the next section', () => {
    const count = [1, 2, 3, 4].map((level) => notes({ level }).length);
    for (let i = 1; i < 4; i++) expect(count[i]).toBeGreaterThan(count[i - 1]);
    expect(notes({ half: true }).filter((n) => n.v === 'kick').length).toBeLessThan(notes({}).filter((n) => n.v === 'kick').length / 2);
    expect(score(st({ section: 'break', s: 1, fill: 0.9 })).some((n) => n.v === 'snare')).toBe(true);
  });
  it('the hook is there from the first bar, in every phase', () => { for (const phase of [0, 1, 2]) expect(notes({ level: 1, phase }, 8).filter((n) => n.v === 'lead').length).toBeGreaterThan(30); });
  it('follows the fight', () => {
    expect(sectionOf(null)).toBe('intro');
    expect(sectionOf(fakeView())).toBe('fight');
    expect(sectionOf(fakeView({ hero: { epic: { charge: 1, ready: true, raised: 0 } } }))).toBe('hero');
    expect(sectionOf(fakeView({ boss: { act: 'break' } }))).toBe('break');
    expect(sectionOf(fakeView({ state: 'won', boss: { act: 'defeated' } }))).toBe('win');
  });
  it('layers do not flicker around a border', () => {
    let l = levelOf(0.1, 0, 1); const seen = new Set<number>();
    for (let i = 0; i < 40; i++) seen.add(l = levelOf(0.3 + 0.03 * (i % 2), 0, l));
    expect(seen.size).toBe(1);
    expect(levelOf(1, 2, 1)).toBe(4);
  });
});

describe('warnings', () => {
  const at = (id: AttackId, k: number) => warnShape(id, k, 1, false, {} as Shape), loud = (s: Shape) => s.tone + s.wind;
  it('grow until the hit and stay in range', () => {
    for (const id of ATTACKS) {
      expect(loud(at(id, 1))).toBeGreaterThan(loud(at(id, 0)) * 1.3);
      expect(at(id, 0.99).m).toBeGreaterThan(at(id, 0).m);
      for (let k = 0; k <= 1; k += 0.05) { const s = at(id, k); expect(Object.values(s).every(Number.isFinite)).toBe(true); expect(s.air).toBeLessThan(4500); expect(s.cut).toBeLessThan(4500); expect(Math.abs(s.pan)).toBeLessThanOrEqual(1); }
    }
  });
  it('over the head is high, along the floor is deep', () => { expect(at('sweep', 0.5).m).toBeGreaterThan(at('wave', 0.5).m + 20); });
  it('count evenly into the hit, whatever their length', () => {
    for (const id of ATTACKS) for (const sec of [0.5, 1.1, 1.8]) {
      const all = knocks(id, sec), [a, b, c] = all.filter((k) => k.pip).map((k) => k.before);
      expect(a - b).toBeCloseTo(c); expect(b - c).toBeCloseTo(c);
      for (let i = 0; i < all.length; i++) { expect(all[i].before).toBeLessThan(sec); if (i) expect(all[i].before).toBeLessThan(all[i - 1].before); }
    }
  });
});

it('puts sounds on the side where they are seen', () => {
  expect(screenPan(fakeView(), 3, 0)).toBeGreaterThan(0.3);
  expect(screenPan(fakeView({ hero: { theta: Math.PI } }), 3, 0)).toBeLessThan(-0.3); // from behind left and right change places
});

it('is silent and safe without WebAudio', () => {
  const a = new ActAudio(), v = fakeView();
  a.setMusic('fight'); a.unlock(); a.update(v, 0.016);
  for (const type of ['jump', 'won', 'lost', 'pause', 'retry', 'epic'] as const) a.onEvent({ type } as ActEvent, v);
  a.muted = true; expect(a.muted).toBe(true); a.setMusic(null); a.dispose();
});
