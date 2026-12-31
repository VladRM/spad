import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ActInput } from '../act/types.ts';
import { loadProgress } from '../comun/progress.ts';
import { absNow } from '../track/types.ts';
import { GOOD, RoadBot } from './bot.ts';
import { RoadGame, type RoadRun } from './road.ts';

/** Only the life of the game is looked at here: picture, words, sound and page are dummies that count. */
const log = vi.hoisted(() => ({ loads: 0, wakes: 0, sleeps: 0, renders: 0, music: [] as (string | null)[] }));
const el = vi.hoisted(() => () => ({ hidden: false, style: {}, textContent: '', width: 0, height: 0, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => ({}), append() {} }));
vi.mock('../comun/ui/dom.ts', () => ({ h: el })); vi.mock('../comun/ui/text.ts', () => ({ tt: (k: string) => k }));
vi.mock('../comun/ui/inset.ts', () => ({ ActInset: class { hand = ''; show() {} push() {} draw() {} } }));
vi.mock('./ui/hud.ts', () => ({ RoadHud: class { hand = ''; show() {} onEvent() {} update() {} reset() {} } }));
vi.mock('./view/audio-leap.ts', () => ({ LeapRoadAudio: class { live = 0; unlock() {} onEvent() {} update() {} setMusic(m: string | null) { log.music.push(m); } } }));
vi.mock('./view/stage.ts', () => ({ RoadShow: class {
  renderer = { domElement: el(), info: { render: {}, memory: {}, programs: [] }, getPixelRatio: () => 1, loop: null as null | (() => void), setAnimationLoop(f: null | (() => void)) { this.loop = f; } }; hero = { wear() {}, hand() {} }; spots = {}; cost = { gpu: null };
  async load(o: { onProgress?: (k: number) => void }) { log.loads++; await Promise.resolve(); o.onProgress?.(1); } wake() { log.wakes++; } sleep() { log.sleeps++; } aside() {} reset() {} resize() {} render() { log.renders++; }
} }));

let t = 0, kept: Map<string, string>;
beforeEach(() => {
  t = 1000; kept = new Map(); Object.assign(log, { loads: 0, wakes: 0, sleeps: 0, renders: 0, music: [] });
  vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  vi.spyOn(performance, 'now').mockImplementation(() => t); vi.spyOn(Date, 'now').mockImplementation(() => 1.7e12 + t);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const make = async () => { const g = new RoadGame({ append() {} } as unknown as HTMLElement, {} as HTMLCanvasElement); expect(await g.prepare({ rewards: [], hand: 'right' })).toBe(true); return g; };
const loop = (g: RoadGame) => (g.stage.renderer as unknown as { loop: null | (() => void) }).loop;
/** Pictures until `done`, at most `seconds`. */
const run = (g: RoadGame, seconds: number, done = () => false) => { for (let n = 0; n < seconds * 60 && !done(); n++) { t += 1000 / 60; loop(g)?.(); } };
const player = (kind: 'keys' | 'bot'): ActInput => { const b = new RoadBot({ seed: 4, skill: GOOD }); return { kind, start: () => b.start(), stop: () => b.stop(), poll: (now: number, v: never) => b.poll(now, v) } as unknown as ActInput; };
const still = { kind: 'keys', start: async () => {}, stop() {}, poll: () => [] } as unknown as ActInput;
const go = (g: RoadGame, o: Partial<RoadRun> = {}) => g.begin({ input: player('keys'), hand: 'right', seed: 4, ...o });

test('loads once, draws the calm town, sleeps and wakes again without loading', async () => {
  const g = await make(); run(g, 0.5); expect(log.renders).toBe(30); expect(g.view).toBeNull(); expect(g.awake).toBe(true); expect(g.info().built).toBe('road');
  g.sleep(); expect(loop(g)).toBeNull(); expect(g.awake).toBe(false); expect(await g.prepare({ rewards: [], hand: 'left' })).toBe(true); expect([log.loads, log.wakes, log.sleeps]).toEqual([1, 2, 1]);
});
test('who asks later wins: a prepare that was left behind says so', async () => {
  const g = new RoadGame({ append() {} } as unknown as HTMLElement, {} as HTMLCanvasElement), first = g.prepare({ rewards: [], hand: 'right' }); g.sleep(); const second = g.prepare({ rewards: [], hand: 'right' });
  expect(await first).toBe(false); expect(await second).toBe(true); expect(log.loads).toBe(1);
});
test('the whole road with keys: ends once at the open gate and is remembered', async () => {
  const g = await make(), ends: string[] = []; g.onEnd = (how, v) => ends.push(`${how} ${v.at}`); go(g); expect(log.music.at(-1)).toBe('road'); expect(g.fighting).toBe(true);
  run(g, 240, () => ends.length > 0); expect(g.fighting).toBe(false); run(g, 5); expect(ends).toEqual(['won gate']); expect(loadProgress().road).toBe(true); expect(g.events.filter((e) => e.type === 'part').length).toBe(3);
  g.quit(); expect(log.music.at(-1)).toBeNull(); expect(g.view).toBeNull();
}, 30000);
test('one piece alone, or watching, is not remembered as the whole road', async () => {
  const g = await make(); let ends = 0; g.onEnd = () => { ends++; };
  go(g, { arena: true, only: true }); run(g, 60, () => ends > 0); expect(ends).toBe(1); expect(loadProgress().road).toBeUndefined();
  go(g, { input: player('bot'), part: 2, arena: true }); run(g, 90, () => ends > 1); expect(ends).toBe(2); expect(loadProgress().road).toBeUndefined();
}, 30000);
test('pause stands still, goes on, and a covered scene is left alone', async () => {
  const g = await make(); go(g); run(g, 3); g.pause(); const at = g.view!.time; run(g, 2); expect(g.view!.state).toBe('paused'); expect(g.view!.time).toBeCloseTo(at, 1);
  g.resume(); run(g, 1); expect(g.view!.state).toBe('play'); expect(g.view!.time).toBeGreaterThan(at + 0.8); const n = log.renders; g.covered = true; run(g, 1); expect(log.renders).toBe(n);
});
test('nobody moves: the mini-arena is lost, and comes again with all hearts', async () => {
  const g = await make(), ends: string[] = []; g.onEnd = (how) => ends.push(how); go(g, { input: still, arena: true }); run(g, 120, () => ends.length > 0); expect(ends).toEqual(['lost']); expect(g.view!.hero.hearts).toBe(0);
  g.retry(); run(g, 1); expect(g.view!.state).toBe('play'); expect(g.view!.hero.hearts).toBe(g.view!.hero.maxHearts); expect(absNow()).toBeGreaterThan(0);
}, 30000);
