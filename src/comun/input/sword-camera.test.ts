import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CalPhase, CalState, Outline, PickResult, Vec, SaberProfile, SaberState, TrackMode, TrackMsg } from '../../track/types.ts';
import type { Player } from '../store.ts';
import type { SwordSample } from '../../joc/types.ts';
import type { CameraSource } from './sword-camera.ts';

// The painter of the sword trial asks for this while loading; localStorage: the player's profile.
const mem = new Map<string, string>();
vi.stubGlobal('matchMedia', () => ({ matches: false }));
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) });
const { CameraInput } = await import('./sword-camera.ts');
const { Calibration, calWords } = await import('./calibrate.ts');
const { loadPlayer } = await import('../store.ts');

const T0 = 1_700_000_000_000, A = 4 / 3, U = 0.2, C = { x: 0.66, y: 0.6 };
const color = { u: -50, v: -60, y: 150, hueTol: 0.3, chromaSeed: 40, chromaJoin: 20, yMin: 30, yMax: 250 };
const profile: SaberProfile = { version: 1, hilt: color, tip: { ...color, u: 20, v: 80 }, length: 1.6, bandSize: 0.3, hand: 'right' };
const player = (o: Partial<Player> = {}): Player => ({ name: '', hand: 'right', mode: 'saber', profile, outline: 1.7, updated: 0, ...o });
const good = (conflict = false) => ({ clutter: conflict ? 1 : 0, conflict, at: null, onBody: false, name: 'green' as const });

class Cam implements CameraSource {
  onTrack: (m: TrackMsg) => void = () => {}; onProgress = () => {}; onLost: CameraSource['onLost'] = () => {};
  log: string[] = []; mode: TrackMode = 'saber'; profile: SaberProfile | null = null; phase: CalPhase | null = null; outline: Outline | null = null;
  open = 0; made = 0; fail: unknown = null; snapped = false; picks: Vec[][] = []; answer: PickResult['result'] = null;
  snap() { this.snapped = true; }
  async pick(...at: Vec[]) { this.picks.push(at); return { result: this.answer } as PickResult; }
  async start() { if (this.fail) throw this.fail; }
  stop() { this.log.push('stop'); }
  setMode(m: TrackMode, p: SaberProfile | null) { this.mode = m; this.profile = p; this.log.push(`mode ${m} ${p ? 'colours' : 'none'}`); }
  calibrate(p: CalPhase | null, o?: Outline) { this.phase = p; if (o) this.outline = o; this.log.push(`cal ${p}`); }
  /** One frame; `who` null = nobody there. */
  send(t: number, s: Partial<SaberState> = {}, o: { who?: { x: number; y: number; u: number } | null; cal?: CalState | null; cut?: TrackMsg['cut'] } = {}) {
    const who = o.who === undefined ? { ...C, u: U } : o.who, lm = who && new Float32Array(132);
    if (lm && who) for (const [i, k] of [[11, -1], [12, 1]]) { lm[i * 4] = 1 - (who.x + k * who.u / 2) / A; lm[i * 4 + 1] = 1 - who.y; lm[i * 4 + 3] = 0.9; }
    this.open++; this.made++;
    let closed = false; const snap = this.snapped; this.snapped = false;
    this.onTrack({
      type: 'track', capture: T0 + t, captureKnown: true, media: t, arrival: T0 + t + 10, posted: T0 + t + 20, inferMs: 1, readMs: 1, saberMs: 1, aspect: A, luma: 120, lm,
      saber: { t: T0 + t, source: 'bands', confidence: 0.9, hilt: { x: C.x + 0.2, y: C.y }, tip: { x: C.x + 0.2, y: C.y + 0.32 }, angle: 90, omega: 0, tipV: { x: 0, y: 0 }, flat: 1, hand: 'right', u: U, ...s },
      cut: o.cut ?? null, cal: o.cal ?? null, skipped: 0, snap: snap || undefined, delegate: 'GPU', frame: { width: 640, height: 480, close: () => { if (!closed) { closed = true; this.open--; } } } as unknown as ImageBitmap,
    });
  }
}
async function rig(p = player()) {
  const cam = new Cam(); let now = T0;
  const input = new CameraInput({ makeSource: async () => cam, player: p, clock: () => now });
  await input.start();
  /** Runs [from, to) at 30 fps, poll after every frame. */
  const run = (from: number, to: number, f: (t: number) => void = (t) => cam.send(t)): SwordSample[] => {
    const out: SwordSample[] = [];
    for (let t = from; t < to; t += 1000 / 30) { now = T0 + t + 40; f(t); out.push(...input.poll(now)); }
    return out;
  };
  return { cam, input, run, at: (t: number) => { now = T0 + t; } };
}
beforeEach(() => mem.clear());

describe('camera sword', () => {
  it('gives positions in shoulder widths around the shoulders', async () => {
    const { run, cam } = await rig(), s = run(0, 1000).at(-1)!;
    expect(cam.log[0]).toBe('mode saber colours');
    expect(s.hilt.x).toBeCloseTo(1); expect(s.hilt.y).toBeCloseTo(0); expect(s.tip.y).toBeCloseTo(1.6);
    expect([s.angle, s.ok, s.trouble]).toEqual([90, true, null]);
  });
  it('holds the last good angle for 120 ms, then admits it does not know', async () => {
    const { run, cam } = await rig();
    run(0, 600);
    const bad = run(600, 1000, (t) => cam.send(t, { source: 'predicted', confidence: 0.2, angle: 10 })), ok = bad.filter((s) => s.ok);
    expect(ok.length).toBeGreaterThan(1); expect(ok.at(-1)!.t - bad[0].t).toBeLessThanOrEqual(120);
    expect(ok.every((s) => s.angle === 90)).toBe(true); expect(bad.at(-1)!.ok).toBe(false);
    expect(run(1000, 1500, (t) => cam.send(t, { flat: 0.2, confidence: 0.6 })).at(-1)!.ok).toBe(false);
    const none = run(1500, 1800, (t) => cam.send(t, { source: 'none', confidence: 0, hilt: { x: 0, y: 0 }, tip: { x: 0, y: 0 } }));
    expect(none.every((s) => !s.ok && Math.abs(s.hilt.x - 1) < 0.01)).toBe(true);
  });
  it('swaying does not shake the sword; a step to the side glides', async () => {
    const { run, cam } = await rig();
    run(0, 1000);
    const sway = run(1000, 3000, (t) => cam.send(t, {}, { who: { x: C.x + 0.03 * Math.sin(t / 200), y: C.y, u: U } }));
    expect(Math.max(...sway.map((s) => Math.abs(s.hilt.x - 1)))).toBeLessThan(0.02);
    const step = run(3000, 5000, (t) => cam.send(t, { hilt: { x: C.x + 0.4, y: C.y }, tip: { x: C.x + 0.4, y: C.y + 0.32 } }, { who: { x: C.x + 0.2, y: C.y, u: U } }));
    for (let i = 1; i < step.length; i++) expect(Math.abs(step[i].hilt.x - step[i - 1].hilt.x)).toBeLessThan(0.25);
    expect(step.at(-1)!.hilt.x).toBeCloseTo(1, 1);
  });
  it('says missing and close, and passes the cuts on', async () => {
    const { run, cam } = await rig();
    run(0, 600);
    const gone = run(600, 1600, (t) => cam.send(t, { source: 'none', confidence: 0 }, { who: null }));
    expect(gone[3].trouble).toBeNull(); expect(gone.at(-1)!.trouble).toBe('missing');
    expect(run(1600, 2000).at(-1)!.trouble).toBeNull();
    const near = run(2000, 3000, (t) => cam.send(t, {}, { who: { ...C, u: 0.56 } })).at(-1)!;
    expect([near.trouble, near.ok]).toEqual(['close', false]);
    const cut = { dir: 'left' as const, degrees: 180, length: 2, peak: 9, onset: T0 + 2900, end: T0 + 3000, t: T0 + 3000, confidence: 0.9 };
    expect(run(3000, 3030, (t) => cam.send(t, {}, { cut }))[0].cut).toEqual(cut);
  });
  it('a silent camera is trouble, and time never goes back', async () => {
    const { run } = await rig();
    run(0, 600);
    const s = run(600, 2500, () => {});
    expect(s.length).toBeGreaterThan(8); expect(s.every((x) => x.trouble === 'missing' && !x.ok)).toBe(true);
    const all = [...s, ...run(2430, 3000)];
    for (let i = 1; i < all.length; i++) expect(all[i].t).toBeGreaterThan(all[i - 1].t);
  });
  it('closes every frame, also after stop and when nobody asks', async () => {
    const { run, input, cam } = await rig();
    run(0, 1000); expect(cam.open).toBe(1);
    for (let i = 0; i < 400; i++) cam.send(1000 + i * 33);
    expect(cam.open).toBe(1); expect(input.poll(T0 + 15000).length).toBeLessThanOrEqual(91);
    input.stop(); expect(cam.open).toBe(0);
    cam.send(20000); expect(cam.open).toBe(0); expect(input.poll(T0 + 21000)).toEqual([]);
  });
  it('reports a failed start and a lost camera', async () => {
    const cam = new Cam(); cam.fail = { code: 'denied' };
    const input = new CameraInput({ makeSource: async () => cam, player: player() });
    await expect(input.start()).rejects.toEqual({ code: 'denied' }); expect(input.source).toBeNull();
    cam.fail = null; await input.start();
    let lost = ''; input.onLost = (c) => { lost = c; };
    cam.onLost('disconnected'); expect(lost).toBe('disconnected'); expect(input.source).toBeNull();
    const slow = input.start(); input.stop(); await expect(slow).rejects.toMatchObject({ code: 'stopped' });
  });
});

describe('calibration', () => {
  /** Answers like the worker: 1 s for the room, 1 s for the outline. */
  const worker = (cam: Cam, conflict = false) => {
    let from = NaN, was: CalPhase | null = null;
    return (t: number) => {
      if (cam.phase !== was) { was = cam.phase; from = t; }
      const p = Math.min(1, (t - from) / 1000), out = cam.phase === 'outline';
      cam.send(t, { source: 'none', confidence: 0 }, { cal: cam.phase && { phase: cam.phase, hint: p >= 1 ? 'done' : out ? 'hold' : 'hide', progress: p, result: out && p >= 1 ? { profile, hilt: good(conflict), tip: good(), suggest: [] } : null } });
    };
  };
  it('stored colours are used at once', async () => {
    const { input, cam } = await rig();
    expect(input.ready).toBe(true); expect(input.calibrate().done).toBe(true); expect(cam.log.at(-1)).toBe('mode saber colours'); expect(cam.phase).toBeNull();
  });
  it('hide, outline, result, done, and remembers it', async () => {
    const { input, cam, run } = await rig(player({ profile: null })), steps: string[] = [];
    expect(input.ready).toBe(false);
    const c = input.calibrate({ onStep: (s) => steps.push(s) }), counts = new Set<number>(), hints = new Set<string>(), w = worker(cam);
    let outline: Outline | null = null;
    run(0, 13000, (t) => { w(t); c.tick(T0 + t + 40); const s = c.state; counts.add(s.count); hints.add(`${s.step} ${s.hint}`); outline ??= s.outline; expect(calWords(s).sub).toBeTruthy(); expect(s.progress).toBeGreaterThanOrEqual(0); expect(s.progress).toBeLessThanOrEqual(1); });
    expect(steps).toEqual(['hide', 'outline', 'result', 'done']);
    expect([...counts].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect([...hints]).toEqual(expect.arrayContaining(['hide wait', 'hide hide', 'outline hold', 'result done']));
    expect(outline!.hilt.x).toBeGreaterThan(C.x);
    expect(input.ready).toBe(true); expect(input.calibration).toBeNull(); expect(cam.phase).toBeNull(); expect(cam.profile).toMatchObject({ length: 1.6 });
    expect(loadPlayer().profile).toMatchObject({ length: 1.6, hand: 'right' });
  });
  it('waits for the player before counting', async () => {
    const { input, cam, run } = await rig(player({ profile: null })), c = input.calibrate();
    run(0, 9000, (t) => cam.send(t, { source: 'none' }, { who: null }));
    expect(c.state).toMatchObject({ step: 'hide', hint: 'nobody', count: 2 }); expect(cam.phase).toBeNull();
    run(9000, 11700, worker(cam)); expect(cam.phase).toBe('background');
  });
  it('a doubtful colour waits for a decision', async () => {
    const { input, cam, run } = await rig(player({ profile: null })), c = input.calibrate();
    run(0, 14000, worker(cam, true));
    expect(c.state).toMatchObject({ step: 'result', bad: true }); expect(loadPlayer().profile).toBeNull();
    c.accept(); expect(c.done).toBe(true); expect(loadPlayer().profile).not.toBeNull();
  });
  it('both bands seen but never taken for a pair: clicks on them itself, and only then', async () => {
    const at = { hilt: { x: 0.8, y: 0.6 }, tip: { x: 0.85, y: 0.9 } }, zones = (tip: 'ok' | 'empty') => ({ hilt: { reason: 'ok' as const, color: null, at: at.hilt }, tip: { reason: tip, color: null, at: at.tip } });
    for (const tip of ['ok', 'empty'] as const) {
      const { input, cam, run } = await rig(player({ profile: null })), c = input.calibrate(), w = worker(cam);
      cam.answer = { profile, hilt: good(), tip: good(), suggest: [] };
      run(0, 7000, (t) => (cam.phase === 'outline' ? cam.send(t, {}, { cal: { phase: 'outline', hint: 'place', progress: 0, result: null, zones: zones(tip) } }) : w(t)));
      expect(c.state.step).toBe('outline'); expect(cam.picks).toEqual([]);
      for (let t = 7000; t < 14000; t += 500) { run(t, t + 500, (x) => { if (cam.phase === 'outline') cam.send(x, {}, { cal: { phase: 'outline', hint: 'place', progress: 0, result: null, zones: zones(tip) } }); else cam.send(x); }); await Promise.resolve(); await Promise.resolve(); }
      if (tip === 'ok') { expect(cam.picks).toEqual([[at.hilt, at.tip]]); expect(['result', 'done']).toContain(c.state.step); } else { expect(cam.picks).toEqual([]); expect(c.state.step).toBe('outline'); }
    }
  });
  it('a camera slowed down by the dark asks for light, one of 24 or 30 pictures a second does not', async () => {
    for (const [fps, dim] of [[15, true], [24, false], [30, false]] as const) {
      const { input, cam, at } = await rig(player({ profile: null })), c = input.calibrate(), w = worker(cam);
      for (let t = 0; t < 12000 && c.state.step !== 'result'; t += 1000 / fps) { at(t + 40); w(t); }
      expect(c.state).toMatchObject({ step: 'result', dim }); expect(/lumină|light/.test(calWords(c.state).sub)).toBe(dim);
    }
  });
  it('arm instead of a sword, longer outline, other hand, cancel', async () => {
    const { input, cam, run } = await rig(player({ profile: null })), c = input.calibrate();
    run(0, 6500, worker(cam)); expect(c.state.step).toBe('outline');
    const len = () => Math.hypot(cam.outline!.tip.x - cam.outline!.hilt.x, cam.outline!.tip.y - cam.outline!.hilt.y), was = len();
    c.resize(-0.4); expect(len()).toBeLessThan(was);
    c.setHand('left'); expect(c.state.step).toBe('hide');
    c.forearm(); expect(c.done).toBe(true); expect(cam.mode).toBe('forearm'); expect(loadPlayer().mode).toBe('forearm'); expect(input.ready).toBe(true);
    const d = new Calibration(cam, { force: true }); expect(d.done).toBe(false); expect(cam.mode).toBe('saber'); d.cancel(); expect(cam.mode).toBe('forearm');
    for (let t = 7000; t < 15000; t += 33) d.push({ capture: T0 + t, aspect: A, lm: null, cal: null } as unknown as TrackMsg, T0 + t);
    expect(cam.phase).toBeNull();
  });
});
