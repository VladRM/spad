import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrackMsg } from '../../track/types.ts';
import type { CameraSource } from './sword-camera.ts';
import { loadPlayer, type Player } from '../store.ts';
import type { Intent } from './types.ts';
import { ActCamera } from './camera.ts';
import { ARM, film, Script, type Shot } from './player.synth.ts';

vi.hoisted(() => { (globalThis as { matchMedia?: unknown }).matchMedia ??= () => ({ matches: false, addEventListener() {} }); });
const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v) };
beforeEach(() => mem.clear());
const player: Player = { name: '', hand: 'right', mode: 'forearm', profile: null, outline: 1.7, updated: 0 };

async function rig(script: Script, shot: Shot = {}, who: Partial<Player> = {}, before?: (c: ActCamera) => void) {
  let now = 0, open = 0;
  const src = { onTrack: (_: TrackMsg) => {}, onProgress: () => {}, onLost: () => {}, start: async () => {}, stop: () => {}, setMode: () => {}, calibrate: () => {} } as unknown as CameraSource;
  const cam = new ActCamera({ makeSource: async () => src, player: { ...player, ...who }, clock: () => now });
  await cam.start(); before?.(cam);
  const out: Intent[] = [], add = (v: Intent[]) => { out.push(...v); };
  for (const f of film(script, shot)) {
    now = f.t + 50; open++;
    src.onTrack({ type: 'track', capture: f.t, captureKnown: true, media: f.t, arrival: f.t, posted: f.t, inferMs: 1, readMs: 1, saberMs: 1, aspect: f.aspect, luma: 100, lm: f.lm, saber: f.saber!, cut: null, cal: null, skipped: 0, delegate: 'GPU', frame: { width: 4, height: 3, close: () => { open--; } } as unknown as ImageBitmap });
    add(cam.poll(now));
  }
  return { cam, out, add, open: () => open, wait: (ms: number) => { now += ms; add(cam.poll(now)); } };
}

describe('ActCamera', () => {
  it('one intent per frame, in order, with stance, moves and a sword that goes along', async () => {
    const s = new Script(); s.to(2.2, 0.5).to(3.4, 0).squat(4.6, 0.3).squat(5.6, 0);
    const r = await rig(s);
    expect(r.cam.stance.done).toBe(true); expect(r.open()).toBe(1);
    for (let i = 1; i < r.out.length; i++) expect(r.out[i].t).toBeGreaterThan(r.out[i - 1].t);
    expect(r.out.filter((i) => i.dash).map((i) => i.dash!.dir)).toEqual([1]);
    expect(r.out.some((i) => i.duck)).toBe(true); expect(r.out.every((i) => !i.trouble)).toBe(true);
    const x = r.out.slice(20).map((i) => i.sword?.hilt.x ?? 0.8), y = r.out.slice(20).map((i) => i.sword?.hilt.y ?? -0.5);
    expect(Math.max(...x) - Math.min(...x)).toBeLessThan(0.55); expect(Math.max(...y) - Math.min(...y)).toBeLessThan(0.5);
  });
  it('says missing when the player leaves and when the camera falls silent; everything is let go', async () => {
    const s = new Script(); s.squat(2, 0.3).both(2, 0.3, ARM.cross); s.gone.push([3, 5.5]); s.squat(4, 0).both(4, 0.3, ARM.hang).to(4, 0.4, 0.5).to(7, 0.9, 0.4);
    const r = await rig(s), at = (t: number) => r.out.filter((i) => i.t <= 1.7e12 + t * 1000).at(-1)!;
    expect(at(2.9)).toMatchObject({ duck: true, shield: true, trouble: null });
    expect(at(4)).toMatchObject({ duck: false, shield: false, trouble: 'missing' });
    // Back at another place: that is the new middle, and the next step counts from there.
    expect(at(6.9)).toMatchObject({ move: 0, trouble: null });
    expect(r.out.filter((i) => i.dash).map((i) => i.t > 1.7e12 + 7000)).toEqual([true]);
    r.wait(900); expect(r.out.at(-1)!.trouble).toBe('missing');
  });
  it('too close is trouble', async () => {
    const r = await rig(new Script().to(2, 0.01), { dist: 0.62, top: 0.6 });
    expect(r.out.at(-1)!.trouble).toBe('close'); expect(r.cam.stance).toMatchObject({ done: false, hint: 'back' });
  });
  it('measures the moves, keeps them with the player and tunes the reader; going back keeps nothing', async () => {
    const quiet = await rig(new Script().to(1, 0.01)); quiet.cam.startMoves(); quiet.cam.endMoves(true); expect(quiet.cam.player.moves).toBeUndefined(); expect(mem.size).toBe(0);
    // Shallow squats, which the usual thresholds do not see.
    const shy = () => { const s = new Script(); for (const t of [3, 5.4, 7.8]) s.squat(t, 0.55 * 0.265).squat(t + 1.1, 0, 0.4); return s; };
    const ducks = (o: Intent[]) => o.filter((i, n) => i.duck && !o[n - 1]?.duck).length, with_ = (p: Partial<Player>, before?: (c: ActCamera) => void) => rig(shy(), {}, p, before);
    expect(ducks((await with_({})).out)).toBe(0);
    for (const keep of [false, true]) {
      const r = await with_({ moves: { version: 1, side: 0.6, done: false } }, (c) => { c.startMoves(); c.probe('duck'); });
      expect(r.cam.count('duck')).toBe(3); r.cam.endMoves(keep);
      expect(r.cam.count('duck')).toBe(0);
      if (!keep) { expect(r.cam.player.moves).toEqual({ version: 1, side: 0.6, done: false }); expect(mem.size).toBe(0); }
    }
    const kept = loadPlayer().moves!; expect(kept).toEqual({ version: 1, side: 0.6, duck: expect.closeTo(0.57, 1), done: false });
    expect(ducks((await with_({ moves: kept })).out)).toBe(3);
    // Calibration.cancel() refills the player from the store: whatever is there then counts.
    expect(ducks((await with_({}, (c) => { Object.assign(c.player, loadPlayer(), { mode: 'forearm' }); })).out)).toBe(3);
  });
});
