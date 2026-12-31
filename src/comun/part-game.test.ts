import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ActCamera } from './input/camera.ts';
import type { ActInput, Intent } from './input/types.ts';
import { PartGame, slide, type PartAudio, type PartHud, type PartRules, type PartRun, type PartScene, type PartStage, type PartView } from './part-game.ts';

/** The shared life alone, with rules that do what the test tells them. What is special in each part is looked at in its own tests. */
const el = vi.hoisted(() => () => { const on = new Set<string>(); return { hidden: false, style: { cursor: '' }, textContent: '', width: 0, height: 0, on, classList: { add: (c: string) => on.add(c), remove: (c: string) => on.delete(c), toggle: (c: string, is: boolean) => (is ? on.add(c) : on.delete(c)) }, getContext: () => ({}), append() {} }; });
const made = vi.hoisted(() => [] as { cls?: string; hidden: boolean; on: Set<string> }[]);
vi.mock('./ui/dom.ts', () => ({ h: (_tag: string, cls?: string) => { const e = Object.assign(el(), { cls }); made.push(e); return e; } })); vi.mock('./ui/text.ts', () => ({ tt: (k: string) => k }));
vi.mock('./ui/inset.ts', () => ({ ActInset: class { hand = ''; show() {} push() {} draw() {} } }));

type Event = { type: string; who?: 'helper'; text?: { ro: string; en: string } };
type Run = PartRun & { free?: boolean };
class Rules implements PartRules<PartView, Event> {
  readonly view: PartView = { state: 'play', why: null }; out: Event[] = []; pushed: Intent[] = []; ticks = 0; retries = 0;
  start() {} push(i: Intent) { this.pushed.push(i); } tick() { this.ticks++; } drain() { const e = this.out; this.out = []; return e; }
  pause() { this.view.state = 'paused'; } resume() { this.view.state = 'play'; } retry() { this.view.state = 'play'; this.retries++; }
  finish(how: 'won' | 'lost') { this.view.state = how; this.out.push({ type: how }); }
}
const DELAY = { won: 2000, lost: 1000 };
let t = 0, log: string[] = [], loads: { done: () => void; fail: () => void; progress?: (k: number) => void }[] = [], loop: (() => void) | null = null, resize: () => void = () => {};
const canvas = el(), count = (what: string) => log.filter((x) => x === what).length;
const renderer = { domElement: canvas, setAnimationLoop(f: (() => void) | null) { loop = f; }, info: { render: { calls: 1, triangles: 2 }, memory: { geometries: 3, textures: 4 }, programs: [] }, getPixelRatio: () => 1 };
class Part extends PartGame<{ view: PartView; event: Event; run: Run; scene: PartScene; stage: PartStage; hud: PartHud; audio: PartAudio }> {
  now!: Rules; seeds: number[] = [];
  constructor(more: { freesPointer?: boolean; dropsAll?: boolean } = {}) {
    super({ append() {} } as unknown as HTMLElement, {
      audio: () => ({ live: 0, unlock() {}, setMusic: (m) => { log.push(`music ${m}`); }, onEvent: (e) => { log.push(`sound ${e.type}`); }, update() {} }),
      stage: () => ({ renderer, hero: null, cost: { gpu: null }, onLost: () => {}, wake: () => { log.push('wake'); }, resize: () => { log.push('resize'); }, render: () => { log.push('render'); },
        load: (o: PartScene) => new Promise<void>((done, no) => { loads.push({ done, fail: () => no(new Error('broken')), progress: o.onProgress }); }) }) as unknown as PartStage,
      hud: () => ({ hand: 'right', show() {} }), name: 'test', track: 'song', kept: 5, playing: 'play', ...more,
    });
  }
  protected make(_o: Run, seed: number) { this.seeds.push(seed); return this.now = new Rules(); }
  protected rest(o?: PartScene) { log.push(o ? 'rest for' : 'rest'); this.calm = { state: 'calm', why: null }; }
  protected clear() { log.push('clear'); } protected shift(on: boolean) { log.push(`shift ${on}`); } protected release() { log.push('release'); }
  protected override again() { log.push('again'); } protected override record() { log.push('record'); }
  protected tellHud(e: Event) { log.push(`word ${e.type}`); } protected drawHud() {}
  protected delay(how: 'won' | 'lost') { return DELAY[how]; }
}
beforeEach(() => {
  t = 1000; log = []; loads = []; loop = null; made.length = 0; canvas.style.cursor = '';
  vi.stubGlobal('addEventListener', (_: string, f: () => void) => { resize = f; }); vi.spyOn(performance, 'now').mockImplementation(() => t);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const ask = (onProgress?: (k: number) => void): PartScene => ({ rewards: [], hand: 'right', onProgress });
const ready = async (more = {}) => { const g = new Part(more), p = g.prepare(ask()); loads[0].done(); expect(await p).toBe(true); return g; };
/** Pictures of 20 ms. */
const run = (seconds: number, before: () => void = () => {}) => { for (let k = 0; k < Math.round(seconds * 50); k++) { t += 20; before(); loop?.(); } };
const input = (kind: 'keys' | 'bot' | 'camera' = 'keys', poll: () => Intent[] = () => []) => ({ kind, poll: vi.fn(poll) }) as unknown as ActInput & { poll: ReturnType<typeof vi.fn> };
const abs = () => performance.timeOrigin + t;
const seen = (more: Partial<Intent> = {}): Intent => ({ t: abs(), lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null, ...more });
const film = (poll?: () => Intent[]) => Object.assign(input('camera', poll), { last: { capture: abs() }, drawPicture: vi.fn() });
const blind = () => made.find((e) => e.cls?.includes('j-blind'))!.on.has('on'), me = () => made.find((e) => e.cls === 'j-me')!;

test('prepare: the newer job wins, one loading for both, the last who asked hears the progress', async () => {
  const g = new Part(), a: number[] = [], b: number[] = [], first = g.prepare(ask((k) => a.push(k))); loads[0].progress!(0.3); run(0.1); expect(count('render')).toBe(0);
  const second = g.prepare(ask((k) => b.push(k))); loads[0].progress!(0.7); loads[0].done();
  expect([await first, await second]).toEqual([false, true]); expect(loads.length).toBe(1); expect([a, b]).toEqual([[0, 0.3], [0.3, 0.7]]); expect([count('wake'), count('rest for')]).toEqual([1, 1]);
  run(0.1); expect(count('render')).toBe(5); expect(g.info().built).toBe('test'); expect(await g.prepare(ask((k) => b.push(k)))).toBe(true); expect(b.at(-1)).toBe(1); expect(loads.length).toBe(1);
});
test('prepare left behind by sleep() says so; a loading that failed can be tried again', async () => {
  const g = new Part(), first = g.prepare(ask()); g.sleep(); expect([g.awake, loop, log.at(-1)]).toEqual([false, null, 'release']); loads[0].fail(); await expect(first).rejects.toThrow('broken');
  const early = g.preload(ask()); expect(g.awake).toBe(false); loads[1].done(); await early; expect(await g.prepare(ask())).toBe(true); expect(loads.length).toBe(2); await g.preload(ask()); expect(loads.length).toBe(2);
});
test('begin needs prepare, starts everything anew, and quit leaves the calm scene', async () => {
  const cold = new Part(); expect(() => cold.begin({ input: input(), hand: 'right' })).toThrow('prepare() first'); log = []; loads = [];
  const g = await ready(); g.aside(true); log = []; const keys = input(); g.begin({ input: keys, hand: 'left', seed: 7 }); expect(log).toEqual(['shift false', 'clear', 'music song']); expect(keys.poll).toHaveBeenCalledTimes(1);
  expect([g.seeds, g.hud.hand, g.fighting, canvas.style.cursor]).toEqual([[7], 'left', true, 'none']); g.now.out.push({ type: 'x' }); run(0.1); expect(g.events.length).toBe(1); expect(g.frames.length).toBe(5);
  const was = g.now; g.begin({ input: keys, hand: 'left', seed: 8 }); expect(g.now).not.toBe(was); expect([g.events, g.frames]).toEqual([[], []]);
  g.covered = true; log = []; g.quit(); expect(log).toEqual(['music null', 'rest']); expect([g.view, g.fighting, g.covered, canvas.style.cursor]).toEqual([null, false, false, '']); log = []; g.quit(); expect(log).toEqual([]);
});
test('the card comes after the delay, once; not after quit; retry goes on with the same rules', async () => {
  const g = await ready(), ends: string[] = []; g.onEnd = (how) => ends.push(how); g.begin({ input: input(), hand: 'right' });
  g.now.finish('lost'); run(0.02); expect(g.fighting).toBe(false); run(0.98); expect(ends).toEqual([]); run(0.02); expect(ends).toEqual(['lost']); run(3); expect(ends).toEqual(['lost']);
  g.retry(); expect(g.now.retries).toBe(1); expect(log.at(-1)).toBe('again'); expect(g.fighting).toBe(true); g.now.finish('won'); run(1.9); expect(ends.length).toBe(1); run(0.2); expect(ends).toEqual(['lost', 'won']); expect(count('record')).toBe(1);
  g.begin({ input: input('bot'), hand: 'right' }); g.now.finish('won'); run(0.5); g.quit(); run(3); expect(ends.length).toBe(2); expect(count('record')).toBe(1);
});
test('only the last events are kept, with their time; who speaks', async () => {
  const g = await ready(), said: string[] = []; g.onSay = (who, x) => said.push(`${who} ${x.en}`); g.begin({ input: input(), hand: 'right' }); run(1);
  for (let k = 0; k < 8; k++) { g.now.out.push({ type: `e${k}` }); run(0.02); } expect(g.events.map((e) => e.type)).toEqual(['e3', 'e4', 'e5', 'e6', 'e7']); expect(g.events[0].t).toBe(1080); expect(g.events[0].at).toBeCloseTo(abs() - 80, 1);
  g.now.out.push({ type: 'say', who: 'helper', text: { ro: 'da', en: 'yes' } }, { type: 'say', text: { ro: 'nu', en: 'no' } }); run(0.02); expect(said).toEqual(['helper yes', 'enemy no']); expect(log.slice(-5, -1)).toEqual(['sound say', 'word say', 'sound say', 'word say']);
});
test('covered: no picture, no input, no rules; the calm scene, too', async () => {
  const g = await ready(); g.covered = true; run(0.1); expect(count('render')).toBe(0); const keys = input(); g.begin({ input: keys, hand: 'right' }); expect(g.covered).toBe(false); g.covered = true; run(0.5); expect([count('render'), g.now.ticks, g.frames.length]).toEqual([0, 0, 0]); expect(keys.poll).toHaveBeenCalledTimes(1);
  g.covered = false; run(0.1); expect(g.now.ticks).toBe(5);
});
test('pause and resume: the pointer and the input as the kit says; a lost graphics card asks for a pause only when awake', async () => {
  for (const more of [{}, { freesPointer: true, dropsAll: true }]) {
    loads = []; const g = await ready(more), keys = input(), own = 'dropsAll' in more; let hush = 0, asked = 0; g.onHush = () => { hush++; }; g.onPause = () => { asked++; };
    g.begin({ input: keys, hand: 'right' }); g.pause(); expect([g.view!.state, canvas.style.cursor, hush]).toEqual(['paused', own ? '' : 'none', 1]);
    g.resume(); expect([g.view!.state, canvas.style.cursor]).toEqual(['play', 'none']); expect(keys.poll).toHaveBeenCalledTimes(own ? 2 : 1);
    g.stage.onLost(); expect(asked).toBe(1); log = []; resize(); expect(count('resize')).toBe(1); g.sleep(); g.stage.onLost(); resize(); expect([asked, count('resize')]).toEqual([1, 1]); g.resume(); g.retry(); expect(g.view).toBeNull();
  }
});
test('the camera: his picture while he is lost, the word when the sword is not seen, the call when no pictures come', async () => {
  const g = await ready(); let calls = 0, sight: () => Intent[] = () => [seen({ sword: { ok: true } as Intent['sword'] })]; g.onSilent = () => { calls++; };
  const cam = film(() => sight()), live = () => { cam.last.capture = abs(); }; g.begin({ input: cam, camera: cam as unknown as ActCamera, hand: 'right' });
  run(5, live); expect([blind(), me().hidden]).toEqual([false, true]); g.now.view.why = 'missing'; run(0.02, live); expect(me().hidden).toBe(false); expect(cam.drawPicture).toHaveBeenCalledTimes(1); g.now.view.why = null; run(0.02, live); expect(me().hidden).toBe(true);
  sight = () => [seen({ raise: true })]; run(5, live); expect(blind()).toBe(false); sight = () => [seen()]; run(3.9, live); expect(blind()).toBe(false); run(0.3, live); expect(blind()).toBe(true);
  g.pause(); run(0.02, live); expect(blind()).toBe(false); g.resume(); run(0.02, live); expect(blind()).toBe(true); sight = () => [seen({ shield: true })]; run(0.02, live); expect(blind()).toBe(false);
  run(8.8); expect(calls).toBe(0); run(0.3); expect(calls).toBe(1); run(7); expect(calls).toBe(1); g.resume(); run(7.9); expect(calls).toBe(1); run(0.3); expect(calls).toBe(2);
});
test('slide: only where there is room beside the scene', () => {
  const c = { setViewOffset: vi.fn(), clearViewOffset: vi.fn() }, at = (w: number, h: number) => ({ clientWidth: w, clientHeight: h }) as HTMLCanvasElement;
  slide(at(1000, 500), c, true); expect(c.setViewOffset).toHaveBeenCalledWith(1000, 500, -210, 0, 1000, 500); slide(at(500, 1000), c, true); slide(at(1000, 500), c, false); expect(c.clearViewOffset).toHaveBeenCalledTimes(2);
});
