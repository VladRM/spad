import { describe, expect, it } from 'vitest';
import { SaberTracker, wrapDeg } from './saber';
import { GREEN, PINK, Scene, hold, swing, type SceneOpts, type SwordPose } from './synth';
import type { Landmarks, SaberState } from './types';

const T0 = 1_000_000, FPS = 30;
type Opt = Parameters<Scene['render']>[2];
interface Row { t: number; s: SaberState; err: number; tipErr: number }
/** Runs `sec` seconds; pose times are in seconds from 0. */
function run(sc: Scene, tr: SaberTracker, pose: (t: number) => SwordPose | null, sec: number, opt: Opt & { from?: number; lm?: (i: number, lm: Landmarks) => Landmarks; each?: (t: number) => Opt } = {}): Row[] {
  const out: Row[] = [], n = Math.round(sec * FPS), from = opt.from ?? 0;
  for (let i = 0; i < n; i++) {
    const t = from + i / FPS, o = { ...opt, ...opt.each?.(t) };
    const p = sc.render(t, pose, o);
    let lm = o.nobody ? null : sc.landmarks(t, pose, o);
    if (opt.lm) lm = opt.lm(i, lm);
    const s = tr.update(p, lm, sc.aspect, T0 + t * 1000), q = pose(t), T = q && sc.truth(q);
    out.push({ t, s, err: T ? Math.abs(wrapDeg(s.angle - T.angle)) : 0, tipErr: T ? Math.hypot(s.tip.x - T.tip.x, s.tip.y - T.tip.y) / sc.u : 0 });
  }
  return out;
}
const make = (o: SceneOpts = {}, mode: 'saber' | 'forearm' = 'saber') => { const sc = new Scene(o), tr = new SaberTracker(); tr.setMode(mode, sc.profile()); return { sc, tr }; };
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] ?? NaN; };
const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const found = (r: Row[]) => r.filter(x => x.s.source !== 'none' && x.s.source !== 'predicted' && x.err < 25).length / r.length;
/** The first half second of a clip is the start-up check (a motionless pair could be furniture); it is timed separately. */
const START = 0.55;
const steady = (r: Row[]) => r.filter(x => x.t >= START);
const good = (r: Row[]) => r.filter(x => x.s.confidence >= 0.5).length / r.length;
const say = (name: string, r: Row[]) => console.log(`${name}: found ${(found(r) * 100).toFixed(0)}% ok ${(good(r) * 100).toFixed(0)}% err med ${median(r.map(x => x.err)).toFixed(1)} p90 ${pct(r.map(x => x.err), 0.9).toFixed(1)} tip ${median(r.map(x => x.tipErr)).toFixed(2)}u`);

const ANGLES = [0, 45, 90, 135, 180, -45, -90, -135];
const TOYS = [
  { x: 0.35, y: 0.3, r: 0.03, rgb: PINK }, { x: 0.6, y: 0.36, r: 0.028, rgb: GREEN }, { x: 1.35, y: 0.5, r: 0.03, rgb: GREEN }, { x: 1.4, y: 0.75, r: 0.025, rgb: PINK },
];

describe('held still', () => {
  for (const light of ['normal', 'warm', 'dim', 'bright'] as const) it(`eight angles, ${light} light`, () => {
    const all: Row[] = [];
    for (const a of ANGLES) { const { sc, tr } = make({ light, seed: 3 + a }); all.push(...steady(run(sc, tr, hold(sc, a), 1.6))); }
    say(`static ${light}`, all);
    expect(found(all)).toBeGreaterThanOrEqual(0.95);
    expect(median(all.map(r => r.err))).toBeLessThan(3);
    expect(good(all)).toBeGreaterThan(0.9);
  });
  it('among toys of the same colours', () => {
    const all: Row[] = [];
    for (const a of ANGLES) { const { sc, tr } = make({ objects: TOYS, seed: 20 + a }); all.push(...steady(run(sc, tr, hold(sc, a), 1.6))); }
    say('static clutter', all);
    expect(found(all)).toBeGreaterThanOrEqual(0.95);
    expect(median(all.map(r => r.err))).toBeLessThan(3);
  });
  it('start-up on a motionless sword takes about half a second', () => {
    const { sc, tr } = make();
    const at = run(sc, tr, hold(sc, 45), 1).find(x => x.s.source === 'bands')!.t;
    console.log(`start-up ${(at * 1000).toFixed(0)} ms`);
    expect(at).toBeLessThan(START);
  });
  it('and the same until it may be judged on', () => {
    const { sc, tr } = make();
    const at = run(sc, tr, hold(sc, 45), 1).find(x => x.s.confidence >= 0.5)!.t;
    expect(at).toBeLessThan(START);
  });
  it('left hand', () => {
    const { sc, tr } = make({ hand: 'left' });
    tr.setMode('saber', { ...sc.profile(), hand: 'right' }); // wrong prior on purpose
    const r = steady(run(sc, tr, hold(sc, 120, 1, { x: sc.o.cx - 0.6 * sc.u, y: 0.5 }), 1.6));
    say('left', r);
    expect(found(r)).toBeGreaterThan(0.9);
    expect(r.at(-1)!.s.hand).toBe('left');
  });
  it('pointing at the camera lowers the confidence', () => {
    const { sc, tr } = make();
    const r = run(sc, tr, t => ({ ...hold(sc, 60)(t), flat: t < 1 ? 1 : Math.max(0.08, 1 - (t - 1) * 2) }), 2.2);
    expect(r[25].s.confidence).toBeGreaterThan(0.8);
    const end = r.filter(x => x.t > 1.6);
    expect(Math.max(...end.map(x => x.s.confidence))).toBeLessThan(0.5);
    expect(Math.max(...end.map(x => x.s.flat))).toBeLessThan(0.4);
  });
});

describe('swings', () => {
  const swings = (o: SceneOpts, dur: number, sweep = 95) => {
    const mid: Row[] = [];
    for (const d of ANGLES) for (const turn of [1, -1] as const) {
      const { sc, tr } = make({ seed: d + 200 + turn, ...o });
      mid.push(...run(sc, tr, swing(sc, d, 0.8, dur, sweep, turn), 1 + dur).filter(r => r.t >= 0.8 && r.t <= 0.8 + dur));
    }
    return mid;
  };
  for (const [name, exposure, dur] of [['normal 1/60', 1 / 60, 0.4], ['normal 1/30', 1 / 30, 0.4], ['slow 1/30', 1 / 30, 0.8], ['fast 1/60', 1 / 60, 0.17], ['fast 1/30', 1 / 30, 0.17]] as const) it(name, () => {
    const r = swings({ exposure }, dur);
    say(`swing ${name}`, r);
    if (dur > 0.3) { expect(found(r)).toBeGreaterThan(0.8); expect(median(r.map(x => x.err))).toBeLessThan(10); }
    else expect(found(r)).toBeGreaterThan(0.5);
  });
  it('normal, 1/30, dim, with toys', () => { const r = swings({ exposure: 1 / 30, light: 'dim', objects: TOYS }, 0.4); say('swing dim clutter', r); expect(found(r)).toBeGreaterThan(0.6); });
});

describe('something missing', () => {
  const wave = (sc: Scene) => (t: number): SwordPose => ({ ...hold(sc, 70)(t), angle: 70 + 40 * Math.sin(t * 3) });
  it('hilt band covered', () => {
    const { sc, tr } = make();
    const r = run(sc, tr, wave(sc), 2.4, { each: t => t > 0.8 && t < 1.8 ? { hide: 'hilt' } : {} }), h = r.filter(x => x.t > 0.85 && x.t < 1.8);
    say('hilt covered', h);
    expect(h.every(x => x.s.source === 'tip')).toBe(true);
    expect(median(h.map(x => x.err))).toBeLessThan(10);
    expect(h[2].s.confidence).toBeGreaterThanOrEqual(0.5); expect(h[2].s.confidence).toBeLessThanOrEqual(0.7);
    expect(r.at(-1)!.s.source).toBe('bands');
  });
  it('tip band covered', () => {
    const { sc, tr } = make();
    const r = run(sc, tr, wave(sc), 2.4, { each: t => t > 0.8 && t < 1.8 ? { hide: 'tip' } : {} }), h = r.filter(x => x.t > 0.85 && x.t < 1.8);
    expect(h.every(x => x.s.confidence < 0.5)).toBe(true);
    expect(h.slice(0, 4).every(x => x.s.source === 'hilt')).toBe(true);
    expect(h.at(-1)!.s.source).toBe('none');
    expect(r.at(-1)!.s.source).toBe('bands');
  });
  it('pose lost or wrong for some frames', () => {
    const { sc, tr } = make();
    const r = steady(run(sc, tr, wave(sc), 3, { lm: (i, lm) => i % 30 > 22 ? null : i % 30 > 16 && lm ? lm.map((v, k) => k % 4 === 0 ? v + 0.25 : v) : lm }));
    say('pose dropouts', r);
    expect(found(r)).toBeGreaterThan(0.95);
  });
  it('sword gone: nothing for 30 s although the room holds both colours', () => {
    for (const [seed, sec] of [[1, 30], [2, 6], [3, 6]]) {
      const { sc, tr } = make({ objects: TOYS, seed });
      const w = hold(sc, 80);
      run(sc, tr, w, 1);
      const reach = (t: number) => ({ x: sc.o.cx + (0.7 + 1.9 * Math.sin(t * 1.3)) * sc.u, y: 0.42 + 0.2 * Math.sin(t * 0.9 + seed) });
      const other = (t: number) => ({ x: sc.o.cx + (-0.7 + 1.9 * Math.sin(t * 0.8 + seed)) * sc.u, y: 0.4 + 0.2 * Math.sin(t * 1.1) });
      const r: Row[] = [];
      for (let k = 0; k < sec; k++) { sc.sway = 0.15 * Math.sin(k * 0.7); r.push(...run(sc, tr, () => null, 1, { from: 1 + k, idle: reach, other })); }
      const bad = r.filter(x => x.t > 1.27 && x.s.source !== 'none');
      if (bad.length) console.log(`seed ${seed}: invented`, bad.length, bad.slice(0, 5).map(x => `${x.t.toFixed(2)} ${x.s.source} ${x.s.confidence.toFixed(2)}`));
      expect(bad.length).toBe(0);
      // Raised again from below: a sword that moves is believed at once.
      const from = 1 + sec, up = (t: number) => { const p = w(t), k = Math.max(0, 1 - (t - from) / 0.4); return { ...p, angle: p.angle - 70 * k, hand: { x: p.hand.x, y: p.hand.y - 0.12 * k } }; };
      const back = run(sc, tr, up, 1, { from });
      expect(back.findIndex(x => x.s.source === 'bands')).toBeLessThan(6);
    }
  }, 20000);
  it('never held a sword: toys near the hands are not one', () => {
    let bad = 0;
    for (const seed of [5, 6, 7, 8]) {
      const { sc, tr } = make({ objects: TOYS, seed });
      const reach = (t: number) => ({ x: sc.o.cx + (0.7 + 1.9 * Math.sin(t * 1.3 + seed)) * sc.u, y: 0.42 + 0.2 * Math.sin(t * 0.9 + seed) });
      bad += run(sc, tr, () => null, 6, { idle: reach }).filter(x => x.s.source !== 'none').length;
    }
    expect(bad).toBe(0);
  });
  it('sword put down in view is let go', () => {
    const { sc, tr } = make();
    const toys = new Scene({ objects: [{ x: 1.2, y: 0.3, r: 0.017, rgb: GREEN }, { x: 1.2, y: 0.6, r: 0.017, rgb: PINK }] });
    const still: SwordPose = { hand: { x: 1.2, y: 0.25 }, angle: 90 };
    run(sc, tr, () => still, 0.6);
    const r = run(toys, tr, () => null, 4, { from: 0.6, idle: t => ({ x: 1.2 - Math.min(0.4, (t - 0.6) * 0.6), y: 0.3 }) });
    expect(r.filter(x => x.t > 2.5).every(x => x.s.source === 'none')).toBe(true);
  });
});

describe('no sword mode', () => {
  it('the forearm is the blade', () => {
    const { sc, tr } = make({}, 'forearm');
    const tr2 = new SaberTracker(); tr2.setMode('forearm', null);
    const raised = () => ({ x: sc.o.cx + 0.9 * sc.u, y: sc.o.shoulderY + 0.8 * sc.u });
    const r = run(sc, tr2, () => null, 1, { idle: raised }).at(-1)!.s;
    expect(r.source).toBe('forearm'); expect(r.hand).toBe('right'); expect(r.confidence).toBeGreaterThan(0.5);
    expect(r.angle).toBeGreaterThan(20); expect(r.angle).toBeLessThan(160);
    expect(tr.update(sc.planes, null, sc.aspect, T0).source).toBe('none');
  });
});
it('without a profile there is no sword', () => {
  const { sc } = make(), tr = new SaberTracker();
  tr.setMode('saber', null);
  expect(run(sc, tr, hold(sc, 90), 0.3).every(r => r.s.source === 'none' && r.s.confidence === 0)).toBe(true);
});
it('speed at 640x360 with clutter', () => {
  const { sc, tr } = make({ w: 640, h: 360, objects: TOYS, light: 'dim' });
  const pose = hold(sc, 60), frames = Array.from({ length: 4 }, (_, i) => { const p = sc.render(i / 30, pose); return { p: { w: p.w, h: p.h, y: p.y.slice(), u: p.u.slice(), v: p.v.slice() }, lm: sc.landmarks(i / 30, pose) }; });
  const ms: number[] = [];
  for (let i = 0; i < 300; i++) { const f = frames[i % 4], t = performance.now(); tr.update(f.p, f.lm, sc.aspect, T0 + i * 33); ms.push(performance.now() - t); }
  console.log(`update() 640x360: median ${median(ms.slice(50)).toFixed(2)} ms, p95 ${pct(ms.slice(50), 0.95).toFixed(2)} ms`);
  expect(median(ms.slice(50))).toBeLessThan(3);
});
