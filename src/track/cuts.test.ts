import { describe, expect, it } from 'vitest';
import { CutDetector, dirOf } from './cuts';
import { SaberTracker } from './saber';
import { Scene, hold, rng, swing, type SceneOpts } from './synth';
import type { Cut, SaberState } from './types';

const T0 = 1_000_000, U = 0.17, DIRS = [0, 45, 90, 135, 180, -45, -90, -135];
const state = (t: number, x: number, y: number, o: Partial<SaberState> = {}): SaberState => ({
  t: T0 + t * 1000, source: 'bands', confidence: 0.95, hilt: { x: 0.9, y: 0.5 }, tip: { x, y }, angle: 0, omega: 0, tipV: { x: 0, y: 0 }, flat: 1, hand: 'right', u: U, ...o,
});
const mj = (s: number) => { s = Math.max(0, Math.min(1, s)); return s * s * s * (10 - 15 * s + 6 * s * s); };
/** Tip path of `len` u along an arc of radius 2.2 u whose middle points to `dir`. */
const arc = (dir: number, len: number, turn: number) => (k: number) => {
  const R = 2.2, a = (dir - turn * 90 + turn * (k - 0.5) * len / R * 57.29578) / 57.29578, m = (dir - turn * 90) / 57.29578;
  return { x: 0.9 + U * R * (Math.cos(a) - Math.cos(m)), y: 0.5 + U * R * (Math.sin(a) - Math.sin(m)) };
};
function play(f: (t: number) => { x: number; y: number }, sec: number, o: { fps?: number; lost?: (i: number) => boolean; noise?: number; seed?: number } = {}): Cut[] {
  const d = new CutDetector(), r = rng(o.seed ?? 1), n = o.noise ?? 0.002, out: Cut[] = [];
  for (let i = 0; i < sec * (o.fps ?? 30); i++) {
    const t = i / (o.fps ?? 30), p = f(t), c = d.push(state(t, p.x + n * r.gauss(), p.y + n * r.gauss(), o.lost?.(i) ? { source: 'predicted', confidence: 0.2 } : {}));
    if (c) out.push(c);
  }
  return out;
}

describe('tip paths', () => {
  for (const [name, len, dur, lost] of [['gentle', 2.5, 0.8, 0], ['short gentle', 2, 0.8, 0], ['normal', 3, 0.35, 0], ['fast', 3, 0.15, 0], ['fast, frames lost', 3, 0.17, 0.2]] as const) it(name, () => {
    let one = 0, right = 0, n = 0, late = 0;
    const r = rng(9);
    for (const d of DIRS) for (const turn of [1, -1]) for (let k = 0; k < 6; k++) {
      const a = arc(d, len, turn), t0 = 0.4 + k / 180, c = play(t => a(mj((t - t0) / dur)), 1.6, { seed: k + 3, lost: () => r.next() < lost });
      n++; if (c.length === 1) one++; if (c[0]?.dir === dirOf(d)) right++; if (c[0]) late += (c[0].t - T0) / 1000 - t0 - dur;
    }
    console.log(`${name}: one ${one}/${n}, direction ${right}/${n}, reported ${(late / n * 1000).toFixed(0)} ms after the end`);
    expect(right / n).toBeGreaterThanOrEqual(0.9);
    expect(one / n).toBeGreaterThanOrEqual(0.9);
  });
  it('trembling, waiting and slow moves are not cuts', () => {
    expect(play(t => ({ x: 0.9 + 0.03 * Math.sin(t * 40), y: 0.5 + 0.03 * Math.cos(t * 33) }), 5)).toEqual([]);
    expect(play(() => ({ x: 0.9, y: 0.5 }), 5, { noise: 0.006 })).toEqual([]);
    for (const d of DIRS) expect(play(t => arc(d, 2, 1)(mj((t - 0.3) / 2)), 3)).toEqual([]);
  });
  it('a single wrong blob is not a cut', () => {
    expect(play(t => ({ x: Math.abs(t - 1) < 0.01 ? 1.3 : 0.9, y: 0.5 }), 2)).toEqual([]);
  });
  it('there and back are two cuts, not one', () => {
    for (const d of DIRS) {
      const a = arc(d, 3, 1), c = play(t => a(mj((t - 0.3) / 0.35) - mj((t - 0.65) / 0.35)), 1.6);
      expect(c.map(x => x.dir)).toEqual([dirOf(d), dirOf(d + 180)]);
    }
  });
});

describe('through the tracker', () => {
  const trial = (o: SceneOpts, dir: number, turn: 1 | -1, dur: number, sweep: number) => {
    const sc = new Scene({ seed: dir + 400 + turn, ...o }), tr = new SaberTracker(), cd = new CutDetector(), out: Cut[] = [];
    tr.setMode('saber', sc.profile());
    const pose = swing(sc, dir, 0.8, dur, sweep, turn);
    for (let i = 0; i < (1.2 + dur) * 30; i++) { const t = i / 30, c = cd.push(tr.update(sc.render(t, pose), sc.landmarks(t, pose), sc.aspect, T0 + t * 1000)); if (c) out.push(c); }
    return out;
  };
  for (const [name, exposure, dur, sweep, want] of [['normal 1/60', 1 / 60, 0.4, 95, 0.9], ['normal 1/30', 1 / 30, 0.4, 95, 0.9], ['gentle 1/30', 1 / 30, 0.8, 65, 0.9], ['fast 1/60', 1 / 60, 0.17, 95, 0.7], ['fast 1/30', 1 / 30, 0.17, 95, 0.5]] as const) it(name, () => {
    let ok = 0, n = 0, one = 0; const bad: string[] = [];
    for (const d of DIRS) for (const turn of [1, -1] as const) {
      const c = trial({ exposure }, d, turn, dur, sweep); n++;
      if (c.length === 1) one++;
      if (c[0]?.dir === dirOf(d)) ok++; else bad.push(`${d}/${turn}: ${c.map(x => x.degrees.toFixed(0)).join(',') || 'none'}`);
    }
    console.log(`tracked ${name}: direction ${ok}/${n}, exactly one ${one}/${n}`, bad.join('; '));
    expect(ok / n).toBeGreaterThanOrEqual(want);
  });
  it('an adult 2.5 m away (u = 0.24), swings partly outside the picture', () => {
    let ok = 0, n = 0; const off: string[] = [];
    for (const length of [1.3, 1.7]) for (const d of DIRS) for (const turn of [1, -1] as const) {
      const c = trial({ u: 0.24, length, exposure: 1 / 30 }, d, turn, 0.4, 95); n++;
      if (c[0]?.dir === dirOf(d)) ok++;
      // What is not right must at least not be sure of itself.
      else for (const x of c) { off.push(`${length} ${d}/${turn}: ${x.degrees.toFixed(0)} conf ${x.confidence.toFixed(2)}`); expect(x.confidence).toBeLessThan(0.5); }
    }
    console.log(`u 0.24: direction ${ok}/${n}`, off.join('; '));
    expect(ok / n).toBeGreaterThanOrEqual(0.9);
  });
  it('holding still for 6 s gives no cut', () => {
    const sc = new Scene({ seed: 77 }), tr = new SaberTracker(), cd = new CutDetector(), p = hold(sc, 70);
    tr.setMode('saber', sc.profile());
    for (let i = 0; i < 180; i++) expect(cd.push(tr.update(sc.render(i / 30, p), sc.landmarks(i / 30, p), sc.aspect, T0 + i * 33.3))).toBeNull();
  });
});
