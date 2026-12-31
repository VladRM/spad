import { describe, expect, it } from 'vitest';
import { comboMidi, degree, dueSteps, GameAudio, hz, MUSIC, pips, SCALES, stepNotes } from './audio.ts';

describe('pitches', () => {
  it('walks a scale across octaves', () => {
    expect(hz(69)).toBe(440);
    expect(degree(60, SCALES.major, 5)).toBe(72);
    expect(degree(60, SCALES.major, -1)).toBe(57);
  });
  it('combo climbs and then stays', () => {
    for (let i = 1; i < 10; i++) expect(comboMidi(i)).toBeGreaterThan(comboMidi(i - 1));
    expect(comboMidi(30)).toBe(comboMidi(9));
  });
  it('count-in is evenly spaced and fits the windup', () => {
    for (const ms of [600, 1500, 4000]) {
      const [a, b, c] = pips(ms);
      expect(a).toBeLessThanOrEqual(ms);
      expect(a - b).toBeCloseTo(c);
      expect(b - c).toBeCloseTo(c);
    }
  });
});

describe('music', () => {
  it('every track has sensible notes, more of them when intense', () => {
    for (const spec of Object.values(MUSIC)) {
      const count = (k: number) => Array.from({ length: 64 }, (_, i) => stepNotes(spec, i, k)).flat();
      expect(count(2).length).toBeGreaterThan(count(0).length);
      for (const n of count(2)) { expect(n.midi).toBeGreaterThan(20); expect(n.midi).toBeLessThan(100); }
    }
  });
  it('scheduler covers each step once', () => {
    let next = 0, step = 0;
    const seen: number[] = [];
    for (let now = 0; now < 2; now += 0.06) {
      const r = dueSteps(next, step, now, 0.25, 0.3);
      next = r.next; step = r.step;
      seen.push(...r.due.map((d) => d.step));
    }
    expect(seen).toEqual(seen.map((_, i) => i));
    expect(next).toBeCloseTo(step * 0.3);
  });
  it('scheduler drops steps after a stall', () => {
    const r = dueSteps(0, 0, 10, 0.25, 0.3);
    expect(r.due.length).toBeLessThanOrEqual(1);
    expect(r.step).toBeGreaterThan(30);
  });
});

it('is silent and safe without WebAudio', () => {
  const a = new GameAudio();
  a.setMusic('crab');
  a.muted = true;
  expect(a.muted).toBe(true);
  a.pump();
});
