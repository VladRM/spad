/**
 * The road to the guards on the stage, from the first picture to the last: input -> rules -> picture, sound and words. Sibling of src/garzi/guards.ts, same life, same renderer:
 * only one of the games is awake at a time. Knows nothing about menus. Used by joc.html (level 4, before the guards) and by drum.html (play.ts).
 */
import type { WebGLRenderer } from 'three';
import type { ActCamera } from '../act/input/camera.ts';
import type { ActInput, ActView, Intent } from '../act/types.ts';
import { ActInset } from '../act/ui/inset.ts';
import { h } from '../joc/ui/dom.ts';
import { recordRoad } from '../joc/ui/progress.ts';
import { tt } from '../joc/ui/text.ts';
import { absNow, type Hand } from '../track/types.ts';
import { Road } from './sim.ts';
import type { Part, RoadEvent, RoadView } from './types.ts';
import { RoadHud } from './ui/hud.ts';
import { RoadAudio } from './view/audio.ts';
import { RoadShow } from './view/stage.ts';

export interface RoadRun {
  input: ActInput; hand: Hand; /** begins with this stretch */ part?: Part; /** in its mini-arena */ arena?: boolean; /** ends after it */ only?: boolean; seed?: number;
  /** the slower tempo for somebody who plays with his body; always on with the camera */ body?: boolean; /** picture of the player */ camera?: ActCamera;
}
/** ms from the end to what comes next: the open gate, one piece alone, the last heart; the sword not seen before it is said; a camera silent for this long will not come back alone. */
const GATE = 2600, PIECE = 1600, LOST = 1700, BLIND = 4000, SILENT = 8000;
const NONE: readonly RoadEvent[] = [];

export class RoadGame {
  readonly stage: RoadShow; readonly audio = new RoadAudio(); readonly hud: RoadHud; readonly inset: ActInset;
  /** One object, written again for every picture. */
  view: RoadView | null = null;
  /** The last 4000, `t` = ms since the beginning. */
  events: (RoadEvent & { t: number; at: number })[] = [];
  frames: number[] = [];
  awake = false;
  /** Something opaque lies over the scene: nothing is drawn and the input is left alone. */
  covered = false;
  onEnd: (how: 'won' | 'lost', view: RoadView) => void = () => {};
  onPause: () => void = () => {};
  onSay: (who: 'helper' | 'enemy', text: { ro: string; en: string }) => void = () => {}; onHush: () => void = () => {};
  onSilent: () => void = () => {};
  private readonly canvas: HTMLCanvasElement; private readonly renderer: WebGLRenderer;
  private readonly me = h('canvas', 'j-me'); private readonly meG = this.me.getContext('2d')!;
  private readonly eye = h('canvas'); private readonly eyeG = this.eye.getContext('2d')!; private readonly blindTitle = h('b'); private readonly blindSub = h('span');
  private readonly blindEl = h('div', 'k-plate j-blind', this.eye, this.blindTitle, this.blindSub); private readonly over = h('div', 'k j-hud', this.blindEl);
  private rules: Road | null = null; private o: RoadRun | null = null; private calm: RoadView | null = null;
  private built = false; private loading: Promise<void> | null = null; private progress?: (k: number) => void; private share = 0; private job = 0; private last = 0; private began = 0; private moved = false;
  private seenAt = 0; private blind = 0; private silent = 0;
  private end: { at: number; how: 'won' | 'lost' } | null = null;

  constructor(root: HTMLElement, on: HTMLCanvasElement | WebGLRenderer) {
    this.stage = new RoadShow(on); this.stage.bright = true; this.renderer = this.stage.renderer; this.canvas = this.renderer.domElement; this.stage.onLost = () => { if (this.awake) this.onPause(); };
    this.hud = new RoadHud(root, { onPause: () => this.onPause() }); this.hud.show(false); this.inset = new ActInset(root);
    this.me.width = this.eye.width = 320; this.me.height = this.eye.height = 240; this.me.hidden = this.over.hidden = true; root.append(this.me, this.over);
    addEventListener('resize', () => { if (this.awake) this.stage.resize(); });
    if (navigator.userActivation?.hasBeenActive) this.audio.unlock();
  }

  /** Takes over the picture and shows the bright town behind the cards; `part`: where the hero stands. False when something newer was asked for meanwhile. */
  async prepare(o: { rewards: string[]; hand: Hand; part?: Part; onProgress?: (k: number) => void }): Promise<boolean> {
    const job = ++this.job;
    if (!this.awake) { this.awake = true; this.canvas.classList.remove('on'); this.last = performance.now(); this.stage.wake(); this.renderer.setAnimationLoop(() => this.frame()); }
    if (!this.built) {
      this.progress = o.onProgress; o.onProgress?.(this.share);
      this.loading ??= this.stage.load({ rewards: o.rewards, hand: o.hand, onProgress: (k) => { this.share = k; this.progress?.(k); } }).then(() => { this.built = true; }).finally(() => { this.loading = null; });
      await this.loading; if (job !== this.job) return false;
    } else o.onProgress?.(1);
    this.stage.hero?.wear(o.rewards); this.stage.hero?.hand(o.hand);
    if (!this.rules) this.rest(o.part);
    this.aside(this.moved); this.canvas.classList.add('on');
    return true;
  }
  /** Gives the picture back. The models stay in memory: coming back is immediate. */
  sleep() { this.quit(); this.job++; this.awake = false; this.renderer.setAnimationLoop(null); this.stage.sleep(); }
  /** Moves the scene to the right, to leave room for the menu. */
  aside(on: boolean) { this.moved = on; this.stage.aside(on); }
  /** The hero waits at the beginning of the road, every lamp is on: that is how it was before the light was stolen. */
  private rest(part: Part = 0) { const c = new Road({ seed: 1, part }); c.start(absNow()); this.calm = c.view; this.stage.bright = true; this.stage.reset(); }

  begin(o: RoadRun) {
    if (!this.built) throw new Error('prepare() first');
    this.quit(); this.aside(false); this.o = o; this.events = []; this.frames = []; this.blind = this.silent = 0; this.seenAt = absNow(); this.stage.bright = false; this.stage.reset(); this.hud.reset();
    const now = absNow(), r = this.rules = new Road({ seed: o.seed ?? Math.floor(Math.random() * 1e9), part: o.part, arena: o.arena, only: o.only, body: !!o.camera || !!o.body });
    r.start(now); this.poll(now, r.view);                       // what came in before does not count
    this.began = now; this.view = r.view;
    this.stage.hero?.hand(o.hand); this.hud.hand = this.inset.hand = o.hand; this.hud.show(true); this.inset.show(o.input.kind === 'bot'); this.over.hidden = !o.camera;
    this.canvas.style.cursor = o.input.kind === 'keys' ? 'none' : '';
    this.audio.setMusic('road');
  }
  /** Keys and camera do not look at the view; the bot of the road knows this one. */
  private poll(now: number, v: RoadView): Intent[] { return this.o!.input.poll(now, v as unknown as ActView); }
  get fighting() { return !!this.rules && !this.end && this.view?.state !== 'won' && this.view?.state !== 'lost'; }
  pause() { if (this.fighting) { this.rules!.pause(absNow(), 'user'); this.canvas.style.cursor = ''; this.onHush(); } }
  resume() { this.silent = 0; if (!this.rules || !this.o) return; this.poll(absNow(), this.rules.view); this.rules.resume(absNow()); this.hide(); }
  /** The same mini-arena again, full hearts. */
  retry() { this.end = null; this.hud.reset(); this.rules?.retry(absNow()); this.hide(); }
  private hide() { if (this.o?.input.kind === 'keys') this.canvas.style.cursor = 'none'; }
  /** Leaves the road; the scene stays, calm. */
  quit() {
    if (this.rules) { this.audio.setMusic(null); this.rules = null; this.rest(); }
    this.o = null; this.view = null; this.end = null; this.covered = false; this.me.hidden = this.over.hidden = true;
    this.hud.show(false); this.inset.show(false); this.canvas.style.cursor = '';
  }

  private frame() {
    const p = performance.now(), ms = p - this.last, dt = Math.min(0.1, ms / 1000), now = absNow(); this.last = p;
    if (!this.built || this.covered) return;
    const r = this.rules, o = this.o;
    if (!r || !o) { const c = this.calm; if (c) { c.now = now; c.time += dt; this.stage.render(c, NONE, dt); } return; }
    if (this.frames.push(ms) > 20000) this.frames.splice(0, 10000);
    const v = r.view; let i: Intent | null = null;
    for (i of this.poll(now, v)) { r.push(i); if (o.input.kind === 'bot') this.inset.push(i); if (i.sword?.ok || i.shield || i.raise || i.trouble) this.seenAt = i.t; } // a raised sword may leave the picture
    r.tick(now);
    const events = r.drain();
    for (const e of events) {
      this.audio.onEvent(e, v); this.hud.onEvent(e, v);
      this.events.push({ ...e, t: Math.round(now - this.began), at: now });
      if (e.type === 'say') this.onSay('enemy', e.text);
      if (e.type === 'won' && !o.only && o.input.kind !== 'bot') recordRoad();        // at once: the page may be closed while the gate opens
      if (e.type === 'won' || e.type === 'lost') this.end = { at: now + (e.type === 'lost' ? LOST : v.at === 'gate' ? GATE : PIECE), how: e.type };
    }
    if (this.events.length > 4000) this.events.splice(0, this.events.length - 4000);
    this.stage.render(v, events, dt);
    this.audio.update(v, dt); this.hud.update(v, this.stage.spots, dt);
    if (o.input.kind === 'bot') this.inset.draw(i, dt);
    if (o.camera) this.picture(o.camera, v, now, ms);
    if (this.end && now >= this.end.at) { const { how } = this.end; this.end = null; this.canvas.style.cursor = ''; this.onEnd(how, v); }
  }
  /** The player before the camera: his picture when he is lost, the word when his sword is. */
  private picture(cam: ActCamera, v: RoadView, now: number, ms: number) {
    const lost = v.why === 'missing' || v.why === 'close', age = cam.last ? now - cam.last.capture : 0;
    if (lost) cam.drawPicture(this.meG, 0, 0, this.me.width, this.me.height);
    this.me.hidden = !lost;
    this.silent = age > 900 ? this.silent + ms : 0;
    if (this.silent > SILENT) { this.silent = 0; this.onSilent(); return; }
    this.blind = v.state === 'play' && now - this.seenAt > BLIND ? this.blind + ms : 0;
    if (this.blind > 0) {
      cam.drawPicture(this.eyeG, 0, 0, this.eye.width, this.eye.height);
      const a = tt('blind.title'), b = tt('blind.sub'); if (this.blindTitle.textContent !== a) { this.blindTitle.textContent = a; this.blindSub.textContent = b; }
    }
    this.blindEl.classList.toggle('on', this.blind > 0);
  }
  /** Numbers for the tests. */
  info() { const { render, memory, programs } = this.renderer.info; return { calls: render.calls, triangles: render.triangles, ratio: this.renderer.getPixelRatio(), gpu: this.stage.cost.gpu, geometries: memory.geometries, textures: memory.textures, programs: programs?.length ?? 0, sources: this.audio.live, built: this.built ? 'road' : '' }; }
}
