import { describe, expect, it } from 'vitest';
import { undirected } from '../../joc/core/battle.ts';
import type { Cut, SwordSample } from '../../joc/types.ts';
import { MouseInput } from './mouse.ts';

const T0 = 1_700_000_000_000, W = 1280, H = 800, DIRS = [0, 45, 90, 135, 180, 225, 270, 315];
const NAMES = ['right', 'up-right', 'up', 'up-left', 'left', 'down-left', 'down', 'down-right'];
/** Pixels per shoulder width of a window of 800 px / of a small one. */
const plane = (k: number) => (x: number, y: number) => ({ x: (x - W / 2) / k, y: (H * 0.72 - y) / k });
const mj = (s: number) => { s = Math.max(0, Math.min(1, s)); return s * s * s * (10 - 15 * s + 6 * s * s); };
const eases: Record<string, (s: number) => number> = { smooth: mj, even: (s) => Math.max(0, Math.min(1, s)), late: (s) => mj(Math.max(0, Math.min(1, s)) ** 1.5) };
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Plays a pointer path: events at `hz` only while it moves, pictures at `fps`, both unsteady. */
function play(path: (t: number) => [number, number], ms: number, o: { hz?: number; fps?: number; k?: number; seed?: number; hand?: 'left' | 'right' } = {}) {
  const m = new MouseInput({ clientToPlane: plane(o.k ?? 84), hand: o.hand }), r = random(o.seed ?? 7), out: SwordSample[] = [];
  let e = 0, last = '';
  for (let f = 0; f < ms; f += 1000 / (o.fps ?? 60) * (0.8 + 0.4 * r())) {
    for (; e <= f; e += 1000 / (o.hz ?? 125) * (0.7 + 0.6 * r())) { const p = path(e).map(Math.round) as [number, number]; if (String(p) !== last) m.feed(T0 + e, ...p); last = String(p); }
    out.push(...m.poll(T0 + f));
  }
  return out;
}
const cuts = (s: SwordSample[]): Cut[] => s.flatMap((x) => (x.cut ? [x.cut] : []));
const stroke = (deg: number, px: number, ms: number, ease = mj, cx = W / 2, cy = H * 0.5, bow = 0) => (t: number): [number, number] => {
  const a = deg * Math.PI / 180, s = ease((t - 400) / ms), d = (s - 0.5) * px, b = bow * px * 4 * s * (1 - s);
  return [cx + d * Math.cos(a) - b * Math.sin(a), cy - d * Math.sin(a) - b * Math.cos(a)];
};

describe('mouse sword', () => {
  it('every guard is easy to hold: pointer 1..4 shoulder widths out, either end, give or take 20 px', () => {
    const r = random(3);
    let n = 0, good = 0;
    for (const g of [0, 45, 90, 135]) for (const side of [0, 180]) for (const far of [130, 170, 250, 340]) for (let i = 0; i < 6; i++) {
      const a = (g + side) * Math.PI / 180, x = W / 2 + 13 + far * Math.cos(a) + (r() - 0.5) * 40, y = H * 0.72 + 25 - far * Math.sin(a) + (r() - 0.5) * 40;
      const s = play((t) => (t < 50 ? [900, 200] : [x, y]), 500).at(-1)!;
      n++; if (undirected(s.angle, g) <= 10) good++;
    }
    console.log(`guards within 10 degrees: ${good}/${n}`);
    expect(good / n).toBeGreaterThan(0.95);
  });
  it('turns quickly but never faster than the eye: a quarter turn within 150 ms, no overshoot', () => {
    const s = play((t) => (t < 300 ? [W / 2 + 13, 300] : [W / 2 + 200, H * 0.72 + 25]), 700), i = s.findIndex((x) => x.t >= T0 + 450);
    expect(Math.abs(s[i].angle)).toBeLessThan(12);
    expect(Math.min(...s.map((x) => x.angle))).toBeGreaterThan(-3);
  });
  it('blade has one length and the hand stays near the chest', () => {
    for (const s of play((t) => [W / 2 + 600 * Math.sin(t / 170), H / 2 + 390 * Math.cos(t / 230)], 4000)) {
      expect(Math.hypot(s.tip.x - s.hilt.x, s.tip.y - s.hilt.y)).toBeCloseTo(1.6, 3);
      expect(Math.hypot(s.hilt.x, s.hilt.y)).toBeLessThan(1.4);
    }
  });
  it('the tip is where the pointer is when it is within reach', () => {
    const s = play(() => [W / 2 + 130, H * 0.72 - 110], 500).at(-1)!, p = plane(84)(W / 2 + 130, H * 0.72 - 110);
    expect(Math.hypot(s.tip.x - p.x, s.tip.y - p.y)).toBeLessThan(0.05);
  });

  for (const [name, o] of Object.entries({ usual: {}, 'office mouse, 60 Hz': { hz: 60 }, 'gaming mouse, 1000 Hz': { hz: 1000 }, 'slow computer, 30 fps': { fps: 30 }, 'small window': { k: 50 }, 'huge window': { k: 170 } })) it(`strokes in 8 directions: ${name}`, () => {
    let n = 0, right = 0, one = 0, late = 0; const bad: string[] = [];
    for (const [i, d] of DIRS.entries()) for (const px of [200, 250, 300]) for (const ms of [150, 220, 300]) for (const [e, ease] of Object.entries(eases)) for (const bow of [-0.08, 0.08]) {
      const c = cuts(play(stroke(d, px, ms, ease, W / 2, H / 2, bow), 1300, { ...o, seed: n + 1 }));
      n++; if (c.length === 1) one++;
      if (c[0]?.dir === NAMES[i]) { right++; late = Math.max(late, c[0].t - T0 - 400 - ms); } else bad.push(`${d}/${px}/${ms}/${e}: ${c.map((x) => x.degrees.toFixed(0)) || 'none'}`);
    }
    console.log(`${name}: direction ${right}/${n}, exactly one ${one}/${n}, at the latest ${late.toFixed(0)} ms after the end`, bad.slice(0, 6).join('; '));
    expect(right / n).toBeGreaterThan(0.97); expect(one / n).toBeGreaterThan(0.97); expect(late).toBeLessThan(120);
  });
  it('a wild flick still counts', () => {
    for (const [i, d] of DIRS.entries()) expect(cuts(play(stroke(d, 700, 90), 1000, { hz: 1000 })).map((c) => c.dir)).toEqual([NAMES[i]]);
  });
  it('a slow approach that ends in a stroke is that stroke', () => {
    for (const [i, d] of DIRS.entries()) {
      const a = d * Math.PI / 180, c = cuts(play((t) => { const s = Math.min(1, t / 800) * 120 + mj((t - 780) / 200) * 260; return [W / 2 + s * Math.cos(a), H / 2 - s * Math.sin(a)]; }, 1400));
      expect(c.map((x) => x.dir)).toEqual([NAMES[i]]);
    }
  });
  it('moving the pointer to another place is not a cut', () => {
    for (const k of [50, 84, 170]) for (const d of DIRS) for (const [px, ms] of [[150, 600], [300, 1000], [500, 1600]] as const)
      expect(cuts(play(stroke(d, px, ms), 2600, { k })), `${px} px in ${ms} ms, ${d} deg, ${k}`).toEqual([]);
  });
  it('resting, trembling and a landing finger are not cuts', () => {
    expect(cuts(play((t) => [700 + 6 * Math.sin(t / 25), 300 + 6 * Math.cos(t / 31)], 3000))).toEqual([]);
    const m = new MouseInput({ clientToPlane: plane(84) }), out: SwordSample[] = [];
    m.feed(T0, 300, 300, true); out.push(...m.poll(T0 + 20));
    for (let t = 40; t < 200; t += 16) out.push(...m.poll(T0 + t));
    m.feed(T0 + 200, 900, 500, true);
    for (let t = 210; t < 600; t += 16) out.push(...m.poll(T0 + t));
    expect(cuts(out)).toEqual([]);
  });
  it('delivers 60 samples a second, also without any event', () => {
    const m = new MouseInput({ clientToPlane: plane(84) });
    let n = 0, last = 0;
    for (let f = 0; f <= 2000; f += 1000 / 30) for (const s of m.poll(T0 + f)) { n++; expect(s.t).toBeGreaterThan(last); expect(s.ok).toBe(true); last = s.t; }
    expect(n).toBeGreaterThan(117); expect(n).toBeLessThan(123);
  });
});
