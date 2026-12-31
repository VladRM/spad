import { describe, expect, it } from 'vitest';
import type { Moves } from '../store.ts';
import type { Intent } from './types.ts';
import { BodyReader } from './body.ts';
import { LOWEST, MoveMeter, REFERENCE, SIZED, scalesOf, type Raw, type Sized, USUAL } from './moves.ts';
import { ADULT, ARM, CHILD, film, Script, type Shot, type Who } from './player.synth.ts';

const A = 3;
/** The same four moves, three times each: `z` = size in u (jump: m for a child). */
type Make = (s: Script, who: Who) => void;
const step = (z: number, dur = 0.7): Make => (s, w) => { for (let i = 0; i < 3; i++) s.to(A + i * 2.6, (i % 2 ? -z : z) * w.u, dur).to(A + 1.5 + i * 2.6, 0, dur); };
const hop = (z: number): Make => (s, w) => { for (let i = 0; i < 3; i++) s.jump(A + i * 2.2, z * w.u / 0.27, 0.07); };
const squat = (z: number): Make => (s, w) => { for (let i = 0; i < 3; i++) s.squat(A + i * 2.4, z * w.u, 0.35).squat(A + 1.1 + i * 2.4, 0, 0.4); };
/** The arm hardly moves, the blade tips over slowly, no wind-up. */
const gentle = (z: number): Make => (s) => { for (let i = 0; i < 3; i++) { const t = A + i * 2.4; s.arm('right', t, 0.3, { w: [0.72 - 0.5 * z, -0.6 - 0.25 * z] }).turn(t, 0.3, 75 + [54, 90, 72][i] * z).arm('right', t + 0.6, 0.9, ARM.ready).turn(t + 0.6, 0.9, 75); } };
const cut = (dur: number): Make => (s) => { [-135, -90, 180].forEach((d, i) => s.swing(A + i * 1.8, d, dur)); };
const SHY: Record<Sized, Make> = { side: step(0.5), jump: hop(0.05), duck: squat(0.55), slash: gentle(0.65) };
const FIRM: Record<Sized, Make> = { side: step(0.95, 0.45), jump: hop(0.13), duck: squat(1.05), slash: cut(0.26) };

const runs: { who: Who; shot: Shot }[] = [CHILD, ADULT].flatMap((who) => [2, 3.2].flatMap((dist) => [15, 24, 30].map((fps) => ({ who, shot: { who, dist, fps, seed: fps + dist * 10 } }))));
function play(make: Make, who: Who, shot: Shot, r: BodyReader, m?: MoveMeter) {
  const s = new Script(), n: Record<Sized, number> = { side: 0, jump: 0, duck: 0, slash: 0 }; let was = false; make(s, who);
  for (const f of film(s, shot)) { const i = r.push(f); if (r.stance.done) m?.push(i, r.raw); if (i.dash) n.side++; if (i.jump) n.jump++; if (i.slash) n.slash++; if (i.duck && !was) n.duck++; was = i.duck; }
  return n;
}
const measure = (set: Record<Sized, Make>, who: Who, shot: Shot): Moves => {
  const all: Moves = { version: 1, done: false };
  for (const k of SIZED) { const r = new BodyReader(), m = new MoveMeter(); r.probe(k); play(set[k], who, shot, r, m); const x = m.moves()[k]; if (x) all[k] = x; }
  return all;
};

describe('scales', () => {
  it('nothing measured, usual and large moves: 1; small ones: down to the lowest', () => {
    expect(scalesOf(null)).toEqual(USUAL); expect(scalesOf({ version: 1, done: false })).toEqual(USUAL);
    expect(scalesOf({ version: 1, done: true, side: 1.3, jump: 9, duck: 1, slash: 40 })).toEqual(USUAL);
    expect(scalesOf({ version: 1, done: true, side: 0.1, jump: 0.1, duck: 0.1, slash: 0.1 })).toEqual(LOWEST);
    expect(scalesOf({ version: 1, done: false, duck: REFERENCE.duck * 0.8 })).toEqual({ ...USUAL, duck: expect.closeTo(0.8, 5) });
  });
  it('films: whoever moves as usual keeps the usual thresholds', () => { for (const { who, shot } of runs) expect(scalesOf(measure(FIRM, who, shot)), `${who.name} ${JSON.stringify(shot)}`).toEqual(USUAL); });
});

describe('a shy player', () => {
  const before = { side: 0, jump: 0, duck: 0, slash: 0 }, after = { ...before }; let extra = 0, idle = 0;
  it('is recognised clearly better once measured', () => {
    for (const { who, shot } of runs) {
      const own = measure(SHY, who, shot), other = { ...shot, seed: shot.seed! + 100 };
      const tuned = () => { const r = new BodyReader(); r.tune(own); r.restart(); return r; };
      for (const k of SIZED) {
        const a = play(SHY[k], who, other, new BodyReader()), b = play(SHY[k], who, other, tuned());
        before[k] += Math.min(3, a[k]); after[k] += Math.min(3, b[k]);
        for (const o of SIZED) extra += o === k ? Math.max(0, b[k] - 3) : b[o];
      }
      // Swaying, half dips and fidgeting arms of the same player.
      const n = play((s, w) => {
        for (let i = 0; i < 6; i++) s.to(A + i * 0.7, (i % 2 ? -0.18 : 0.18) * w.u, 0.65).squat(A + i * 0.7, i % 2 ? 0 : 0.26 * w.u, 0.35);
        s.to(A + 4.4, 0, 0.6); for (let i = 0; i < 4; i++) s.arm('right', A + 5 + i * 0.7, 0.5, i % 2 ? ARM.ready : { w: [0.6, -0.75] }).turn(A + 5 + i * 0.7, 0.5, i % 2 ? 75 : 95);
      }, who, other, tuned());
      idle += n.side + n.jump + n.duck + n.slash;
    }
    const all = runs.length * 3, pc = (n: typeof before) => SIZED.map((k) => `${k} ${Math.round(100 * n[k] / all)} %`).join(', ');
    console.log(`shy player before: ${pc(before)}; after: ${pc(after)}; extra ${extra}, while fidgeting ${idle} in ${runs.length}`);
    for (const k of SIZED) { expect.soft(before[k] / all, k).toBeLessThan(0.6); expect.soft(after[k] / all, k).toBeGreaterThan(0.85); }
    expect.soft(extra).toBeLessThanOrEqual(2); expect.soft(idle).toBeLessThanOrEqual(1);
  });
});

describe('MoveMeter', () => {
  const blank = (t: number): Intent => ({ t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null });
  function rig() { const m = new MoveMeter(); let t = 0; return { m, go(ms: number, i: Partial<Intent> = {}, r: Partial<Raw> = {}) { for (const to = t + ms; t < to;) { t += 50; m.push({ ...blank(t), ...i }, { side: 0, sideV: 0, drop: 0, rise: 0, cut: 0, ...r }); } } }; }
  const slash = { degrees: 0, power: 1, ago: 0 };
  it('a move counts when it is over, held ones once', () => {
    const { m, go } = rig(); go(200);
    go(50, { duck: true }, { drop: 0.7 }); go(300, { duck: true }, { drop: 1.1 }); expect(m.count('duck')).toBe(0); go(50); expect(m.count('duck')).toBe(1);
    go(50, { move: 1, dash: { dir: 1, ago: 0 } }, { side: 0.4, sideV: 3 }); go(500, { move: 1 }, { side: 0.9 }); expect(m.count('side')).toBe(0); go(500, { move: 1 }, { side: 0.8 }); expect(m.count('side')).toBe(1); go(300);
    go(50, { move: -1, dash: { dir: -1, ago: 0 } }, { side: -0.4, sideV: -3 }); go(100, { move: -1 }, { side: -0.7 }); go(50); expect(m.count('side')).toBe(2);
    go(600, { shield: true }); go(50); go(600, { raise: true }); expect([m.count('shield'), m.count('epic')]).toEqual([1, 1]);
    expect(m.moves()).toEqual({ version: 1, done: false, side: expect.closeTo(0.8, 5) }); // one squat is not enough
  });
  it('a jump: the fastest moment around the event; a blow: the real one, not its wind-up', () => {
    const { m, go } = rig();
    for (let i = 0; i < 2; i++) { go(100, {}, { rise: 2.6 }); go(50, { jump: { ago: 80 } }, { rise: 2.4 }); go(100, {}, { rise: 3.2 }); go(300); }
    for (let i = 0; i < 2; i++) { go(50, { slash }, { cut: 10 }); expect(m.count('slash')).toBe(i + 1); go(150); go(50, {}, { cut: 20 }); go(900); }
    expect(m.moves()).toMatchObject({ jump: 3.2, slash: 20 }); expect(m.count('slash')).toBe(2);
  });
  it('whoever leaves the picture in the middle of a move has not made it', () => {
    const { m, go } = rig(); go(300, { duck: true }, { drop: 1 }); go(200, { trouble: 'missing' }); go(200); expect(m.count('duck')).toBe(0);
  });
});
