import { describe, expect, it } from 'vitest';
import { DanceBot, GOOD } from '../bot.ts';
import { Dance } from '../sim.ts';
import type { DanceView } from '../types.ts';
import { Conductor } from './conductor.ts';
import { cell, chordAt, score } from './song.ts';

/** The page with a real audio clock: pictures tremble, the audio clock starts anywhere and is read in blocks, the band is asked for the next 0.2 s. */
function perform(o: { seed: number; pause?: number; body?: boolean; seconds?: number }) {
  const g = new Dance({ seed: o.seed, body: o.body }), b = new DanceBot({ seed: o.seed, skill: GOOD, body: o.body }), c = new Conductor(), T0 = 1e12, clock = (ms: number) => Math.floor(((ms - T0) / 1000 + 7.3) * 48000 / 512) * 512 / 48000;
  let r = 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; let now = T0, run = 0, planned: { run: number; part: number; step: number; t: number; v: DanceView }[] = [], paused = false; const heard: typeof planned = [], real: { part: number; bar: number; t: number }[] = []; g.start(now);
  let was = -1, part = -1;
  while (now - T0 < (o.seconds ?? 140) * 1000 && g.view.state !== 'won') {
    now += 8 + rnd() * 20; if (rnd() < 0.004) now += 180; const v = g.view;
    const note = () => { if (v.part !== part) { part = v.part; if (was < 0) was = Math.floor(v.beat * 4); } for (let k = was + 1; k <= Math.floor(v.beat * 4); k++) real.push({ part, bar: k, t: clock(now) - (v.beat - k / 4) * 60 / v.bpm }); was = Math.floor(v.beat * 4); };
    if (o.pause && !paused && now - T0 > o.pause) { paused = true; g.pause(now); note(); c.stop(clock(now)); planned = planned.filter((x) => { if (x.t < clock(now)) heard.push(x); return false; }); now += 5432.1; g.resume(now); run++; }
    for (const i of b.poll(now, v)) g.push(i); g.tick(now); g.drain();
    note();
    const t = clock(now); c.feed(t, v.beat, v.bpm, v.next && v.next.bpm !== v.bpm ? { beat: v.next.at, bpm: v.next.bpm } : null); c.due(t + 0.2, (step, at) => planned.push({ run, part: v.next && step / 4 >= v.next.at ? v.next.part : v.part, step, t: at, v }));
    planned = planned.filter((x) => { if (x.t > t) return true; heard.push(x); return false; });
  }
  return { heard, real, view: g.view };
}
describe('band and beat', () => {
  const check = (o: Parameters<typeof perform>[0]) => {
    const { heard, real } = perform(o), at = new Map(real.map((x) => [x.bar, x.t])); let worst = 0, n = 0; const seen = new Map<number, number>();
    for (const h of heard) { const t = at.get(h.step); if (t === undefined) continue; worst = Math.max(worst, Math.abs(h.t - t)); n++; seen.set(h.step, (seen.get(h.step) ?? 0) + 1); }
    const steps = [...seen.keys()].sort((a, b) => a - b); return { worst, n, twice: [...seen.values()].filter((x) => x > 1).length, holes: steps.filter((s, i) => i && s !== steps[i - 1] + 1).length };
  };
  it('every note sounds within 25 ms of its beat, none twice, none left out, over all tempo changes', () => {
    for (const seed of [1, 2, 3]) for (const body of [false, true]) { const r = check({ seed, body, seconds: 170 }); expect(r.n).toBeGreaterThan(700); expect(r.worst).toBeLessThan(0.025); expect(r.twice).toBe(0); expect(r.holes).toBe(0); }
  });
  it('after a pause the band goes on in the same bar, on the beat', () => {
    for (const pause of [9000, 21333, 47777, 80001]) { const r = check({ seed: 4, pause }); expect(r.worst).toBeLessThan(0.025); expect(r.twice).toBe(0); expect(r.holes).toBe(0); }
  });
});
it('the band plays his moves in the call and leaves their place empty in the answer; in STAI it is silent', () => {
  const g = new Dance({ seed: 2 }), b = new DanceBot({ seed: 2 }); let now = 1e12, still = 0; const done = new Set<number>(); g.start(now);
  while (g.view.state === 'play') {
    now += 16; for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); const s = g.view.seg; if (done.has(s.id)) continue; done.add(s.id);
    const reed = (at: number) => score(s, at * 4).filter((n) => n.v === 'reed').length;
    if (s.kind === 'call') for (const a of s.acts) expect(reed(a.at)).toBe(cell(a.move, chordAt(s, a.at)).length); if (s.kind === 'answer') for (const n of s.notes) expect(reed(n.at)).toBe(0);
    if (s.kind === 'freeze') { still++; for (let k = Math.ceil(s.cut * 4); k < s.back * 4; k++) expect(score(s, k)).toEqual([]); }
  }
  expect(still).toBe(2);
});
