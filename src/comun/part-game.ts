/**
 * The life of one part of a level on the stage, from the first picture to the last: input -> rules -> picture, sound and words. The same for the road (src/drum-nou/road.ts), the guards
 * (src/garzi/guards.ts), the giant (src/titan/titan.ts) and the scorpion (src/act/act.ts); what is their own stands in their PartKit (constants) and in the protected hooks below.
 * All parts draw with one renderer (and its canvas): only one of them is awake, whoever is asked to prepare takes over the picture loop. Knows nothing about menus.
 *   const part = new RoadGame(root, renderer);
 *   other.sleep(); await part.prepare({ rewards, hand }); part.begin({ input, hand, … });      … part.quit();   part.sleep(); other.wake();
 */
import type { WebGLRenderer } from 'three';
import type { ActCamera } from './input/camera.ts';
import type { ActInput, Intent } from './input/types.ts';
import { ActInset } from './ui/inset.ts';
import { h } from './ui/dom.ts';
import { tt } from './ui/text.ts';
import { absNow, type Hand } from '../track/types.ts';

type How = 'won' | 'lost';
type Who = 'helper' | 'enemy';
interface Words { ro: string; en: string }

// ───────────────────────── what the life needs from the pieces of a part. Methods, not arrow fields: a piece may know its own view and events better.
export interface PartView { state: string; why: 'missing' | 'close' | 'user' | null }
/** The life itself understands 'won', 'lost' and 'say'; a `say` without `who` is spoken by the enemy. */
export interface PartEvent { type: string }
export interface PartRun { input: ActInput; hand: Hand; seed?: number; /** picture of the player */ camera?: ActCamera }
export interface PartScene { /** the picture changes at once, without fading in: this part goes on where the last one ended */ cut?: boolean; rewards: string[]; hand: Hand; onProgress?: (k: number) => void }
export interface PartRules<V, E> {
  /** One object, written again by every tick. */
  readonly view: V;
  start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): E[];
  pause(now: number, why: 'user'): void; resume(now: number): void; retry(now: number): void;
}
export interface PartStage<V = PartView, E = PartEvent> {
  readonly renderer: WebGLRenderer; readonly hero: { wear(rewards: string[]): void; hand(hand: Hand): void } | null; readonly cost: { gpu: number | null };
  /** The graphics card dropped the page. */
  onLost: () => void;
  wake(): void; load(o: PartScene): Promise<void>; resize(): void; render(v: V, events: readonly E[], dt: number): void;
}
/** Its onEvent() and update() differ from part to part: see tellHud() and drawHud(). */
export interface PartHud { hand: Hand; show(on: boolean): void }
export interface PartAudio<V = PartView, E = PartEvent> { readonly live: number; unlock(): void; setMusic(track: string | null): void; onEvent(e: E, v: V): void; update(v: V, dt: number): void }

/** The types of one part, in one parameter. */
export interface PartTypes { view: PartView; event: PartEvent; /** for begin() */ run: PartRun; /** for prepare() */ scene: PartScene; stage: PartStage; hud: PartHud; audio: PartAudio }

/** How a part is built, and its constants. Handed to super(): the constructor of the life runs before the fields of the part exist, so nothing here may ask for `this`. */
export interface PartKit<K extends PartTypes> {
  /** Called once each, in this order. */
  audio: () => K['audio']; stage: () => K['stage']; hud: (root: HTMLElement, o: { onPause: () => void }) => K['hud'];
  /** Name in info().built, for the tests. */
  name: string;
  /** Music while it is played. */
  track: string;
  /** How many of the last events stay in `events`. */
  kept: number;
  /** view.state while he plays: only then a sword that is not seen is worth a word. */
  playing: string;
  /** The mouse pointer comes back in a pause and at the end, and hides again when the keys go on. Without: hidden from begin() to quit(). */
  freesPointer?: boolean;
  /** resume() throws away what came in during the pause from every input. Without: only from the camera. */
  dropsAll?: boolean;
  /** The canvas in the blind plate gets its context when it is drawn, not at once. */
  lateEye?: boolean;
}
/** ms: the sword not seen before it is said; a camera silent for this long will not come back alone. */
const BLIND = 4000, SILENT = 8000;
const NONE: readonly never[] = [];

export abstract class PartGame<K extends PartTypes> {
  readonly stage: K['stage']; readonly audio: K['audio']; readonly hud: K['hud']; readonly inset: ActInset;
  /** One object, written again for every picture. */
  view: K['view'] | null = null;
  /** The last ones (`kept`), `t` = ms since the beginning. */
  events: (K['event'] & { t: number; at: number })[] = [];
  /** Length of the last pictures while playing, ms. */
  frames: number[] = [];
  /** The picture loop belongs to this part. */
  awake = false;
  /** Something opaque lies over the scene (the player looks for his place): nothing is drawn and the input is left alone. */
  covered = false;
  onEnd: (how: How, view: K['view']) => void = () => {};
  onPause: () => void = () => {};
  onSay: (who: Who, text: Words) => void = () => {}; onHush: () => void = () => {};
  /** No pictures from the camera for a long time. */
  onSilent: () => void = () => {};
  protected readonly canvas: HTMLCanvasElement; protected calm: K['view'] | null = null; protected built = false; protected loading: Promise<void> | null = null; protected moved = false;
  private readonly kit: PartKit<K>; private readonly renderer: WebGLRenderer;
  private readonly me: HTMLCanvasElement; private readonly meG: CanvasRenderingContext2D; private readonly eye: HTMLCanvasElement; private readonly eyeG: CanvasRenderingContext2D | null;
  private readonly blindTitle: HTMLElement; private readonly blindSub: HTMLElement; private readonly blindEl: HTMLElement; private readonly over: HTMLElement;
  private rules: PartRules<K['view'], K['event']> | null = null; private o: K['run'] | null = null;
  private progress?: (k: number) => void; private share = 0; private job = 0; private last = 0; private began = 0;
  private seenAt = 0; private blind = 0; private silent = 0;
  private end: { at: number; how: How } | null = null;

  constructor(root: HTMLElement, kit: PartKit<K>) {
    this.kit = kit; this.audio = kit.audio();
    this.me = h('canvas', 'j-me'); this.meG = this.me.getContext('2d')!;
    this.eye = h('canvas'); this.eyeG = kit.lateEye ? null : this.eye.getContext('2d')!; this.blindTitle = h('b'); this.blindSub = h('span');
    this.blindEl = h('div', 'k-plate j-blind', this.eye, this.blindTitle, this.blindSub); this.over = h('div', 'k j-hud', this.blindEl);
    this.stage = kit.stage(); this.renderer = this.stage.renderer; this.canvas = this.renderer.domElement; this.stage.onLost = () => { if (this.awake) this.onPause(); };
    this.hud = kit.hud(root, { onPause: () => this.onPause() }); this.inset = new ActInset(root);
    this.me.width = this.eye.width = 320; this.me.height = this.eye.height = 240; this.me.hidden = this.over.hidden = true; root.append(this.me, this.over);
    addEventListener('resize', () => this.resized());
    if (navigator.userActivation?.hasBeenActive) this.audio.unlock();
  }

  // ───────────────────────── what every part says for itself
  /** New rules for this run. */
  protected abstract make(o: K['run'], seed: number): PartRules<K['view'], K['event']>;
  /** Sets `calm`, the view behind the cards, and puts the stage back for it. `o`: what prepare() was asked for; nothing when he leaves a run. */
  protected abstract rest(o?: K['scene']): void;
  /** Before a run: whatever is left on the stage (and in the hud) from before goes away. */
  protected abstract clear(): void;
  /** Moves the scene to the right (or back), to leave room for the menu. */
  protected abstract shift(on: boolean): void;
  /** Gives the renderer back as the others want to find it. */
  protected abstract release(): void;
  protected abstract tellHud(e: K['event'], v: K['view']): void;
  protected abstract drawHud(v: K['view'], dt: number): void;
  /** ms from the end to onEnd(), which brings the card. */
  protected abstract delay(how: How, v: K['view']): number;
  // ───────────────────────── what a part may say differently
  /** The window has another size; asked of sleeping parts, too. */
  protected resized() { if (this.awake) this.stage.resize(); }
  /** The rules have started, the hud is not shown yet. */
  protected entered(_o: K['run']) {}
  /** The same again after a loss, before the rules hear of it. */
  protected again() {}
  /** Lets the time of the calm view go on. */
  protected drift(_calm: K['view'], _now: number, _dt: number) {}
  /** Is he surely seen, or excused? A raised sword may leave the picture. */
  protected seen(i: Intent) { return !!(i.sword?.ok || i.shield || i.raise || i.trouble); }
  /** Once for every picture, after the rules and before their events are told. */
  protected ticked(_v: K['view'], _now: number) {}
  /** One event for sound and hud. */
  protected tell(e: K['event'], v: K['view']) { this.audio.onEvent(e, v); this.tellHud(e, v); }
  /** Won by a player, not by the bot. Called at once: the page may be closed during the celebration. */
  protected record(_o: K['run'], _v: K['view']) {}

  // ───────────────────────── the scene
  /** Takes over the picture and shows the scene calm behind the cards. False when something newer was asked for meanwhile. */
  async prepare(o: K['scene']): Promise<boolean> {
    const job = ++this.job;
    if (!this.awake) { this.awake = true; if (!(o.cut && this.built)) this.canvas.classList.remove('on'); this.last = performance.now(); this.stage.wake(); this.renderer.setAnimationLoop(() => this.frame()); }
    if (!this.built) { await this.join(o); if (job !== this.job) return false; } else o.onProgress?.(1);
    this.stage.hero?.wear(o.rewards); this.stage.hero?.hand(o.hand);
    if (!this.rules) this.rest(o);
    this.aside(this.moved); this.canvas.classList.add('on');
    return true;
  }
  /** Builds everything while another part still has the picture, so that prepare() finds it ready. */
  preload(o: PartScene): Promise<void> { return this.built ? Promise.resolve() : this.join(o); }
  /** Whoever asks last hears the progress. */
  private join(o: PartScene) { this.progress = o.onProgress; o.onProgress?.(this.share); return this.load(o); }
  /** One loading for all who ask meanwhile: whoever starts before it is over must not begin it anew. */
  protected load(o: PartScene): Promise<void> {
    return this.loading ??= this.stage.load({ rewards: o.rewards, hand: o.hand, onProgress: (k) => { this.share = k; this.progress?.(k); } }).then(() => { this.built = true; }).finally(() => { this.loading = null; });
  }
  /** Gives the picture back. The models stay in memory: coming back is immediate. */
  sleep() { this.quit(); this.job++; this.awake = false; this.renderer.setAnimationLoop(null); this.release(); }
  /** Moves the scene to the right, to leave room for the menu. */
  aside(on: boolean) { this.moved = on; this.shift(on); }

  // ───────────────────────── the run
  begin(o: K['run']) {
    if (!this.built) throw new Error('prepare() first');
    this.quit(); this.aside(false); this.o = o; this.events = []; this.frames = []; this.blind = this.silent = 0; this.seenAt = absNow(); this.clear();
    const now = absNow(), r = this.rules = this.make(o, o.seed ?? Math.floor(Math.random() * 1e9));
    r.start(now); o.input.poll(now, r.view);                    // what came in before does not count
    this.began = now; this.view = r.view;
    this.entered(o); this.hud.hand = this.inset.hand = o.hand; this.hud.show(true); this.inset.show(o.input.kind === 'bot'); this.over.hidden = !o.camera;
    this.canvas.style.cursor = o.input.kind === 'keys' ? 'none' : '';
    this.audio.setMusic(this.kit.track);
  }
  get fighting() { return !!this.rules && !this.end && this.view?.state !== 'won' && this.view?.state !== 'lost'; }
  pause() { if (this.fighting) { this.rules!.pause(absNow(), 'user'); this.free(); this.onHush(); } }
  resume() {
    this.silent = 0; const r = this.rules, o = this.o; if (!r || !o) return;
    if (o.camera || this.kit.dropsAll) o.input.poll(absNow(), r.view);
    r.resume(absNow()); this.hide();
  }
  /** The same piece again, full hearts. */
  retry() { this.end = null; this.again(); this.rules?.retry(absNow()); this.hide(); }
  private free() { if (this.kit.freesPointer) this.canvas.style.cursor = ''; }
  private hide() { if (this.kit.freesPointer && this.o?.input.kind === 'keys') this.canvas.style.cursor = 'none'; }
  /** Leaves the run; the scene stays, calm. */
  quit() {
    if (this.rules) { this.audio.setMusic(null); this.rules = null; this.rest(); }
    this.o = null; this.view = null; this.end = null; this.covered = false; this.me.hidden = this.over.hidden = true;
    this.hud.show(false); this.inset.show(false); this.canvas.style.cursor = '';
  }

  private frame() {
    const p = performance.now(), ms = p - this.last, dt = Math.min(0.1, ms / 1000), now = absNow(); this.last = p;
    if (!this.built || this.covered) return;
    const r = this.rules, o = this.o;
    if (!r || !o) { const c = this.calm; if (c) { this.drift(c, now, dt); this.stage.render(c, NONE, dt); } return; }
    if (this.frames.push(ms) > 20000) this.frames.splice(0, 10000);
    const v = r.view, bot = o.input.kind === 'bot', { kept } = this.kit; let i: Intent | null = null;
    for (i of o.input.poll(now, v)) { r.push(i); if (bot) this.inset.push(i); if (this.seen(i)) this.seenAt = i.t; }
    r.tick(now);
    const events = r.drain();
    this.ticked(v, now);
    for (const e of events) {
      this.tell(e, v);
      this.events.push({ ...e, t: Math.round(now - this.began), at: now });
      if (e.type === 'say') { const { who = 'enemy', text } = e as unknown as { who?: Who; text: Words }; this.onSay(who, text); }
      if (e.type === 'won' && !bot) this.record(o, v);
      if (e.type === 'won' || e.type === 'lost') this.end = { at: now + this.delay(e.type, v), how: e.type };
    }
    if (this.events.length > kept) this.events.splice(0, this.events.length - kept);
    this.stage.render(v, events, dt);
    this.audio.update(v, dt); this.drawHud(v, dt);
    if (bot) this.inset.draw(i, dt);
    if (o.camera) this.picture(o.camera, v, now, ms);
    if (this.end && now >= this.end.at) { const { how } = this.end; this.end = null; this.free(); this.onEnd(how, v); }
  }
  /** The player before the camera: his picture when he is lost, the word when his sword is. Behind crossed arms and in quick swings it need not be seen. */
  private picture(cam: ActCamera, v: K['view'], now: number, ms: number) {
    const lost = v.why === 'missing' || v.why === 'close', age = cam.last ? now - cam.last.capture : 0;
    if (lost) cam.drawPicture(this.meG, 0, 0, this.me.width, this.me.height);
    this.me.hidden = !lost;
    this.silent = age > 900 ? this.silent + ms : 0;
    if (this.silent > SILENT) { this.silent = 0; this.onSilent(); return; }
    this.blind = v.state === this.kit.playing && now - this.seenAt > BLIND ? this.blind + ms : 0;
    if (this.blind > 0) {
      cam.drawPicture(this.eyeG ?? this.eye.getContext('2d')!, 0, 0, this.eye.width, this.eye.height);
      const a = tt('blind.title'), b = tt('blind.sub'); if (this.blindTitle.textContent !== a) { this.blindTitle.textContent = a; this.blindSub.textContent = b; }
    }
    this.blindEl.classList.toggle('on', this.blind > 0);
  }
  /** Numbers for the tests. */
  info() { const { render, memory, programs } = this.renderer.info; return { calls: render.calls, triangles: render.triangles, ratio: this.renderer.getPixelRatio(), gpu: this.stage.cost.gpu, geometries: memory.geometries, textures: memory.textures, programs: programs?.length ?? 0, sources: this.audio.live, built: this.built ? this.kit.name : '' }; }
}

/** shift() for a stage that cannot do it itself: the camera looks past the scene. Only in landscape is there room beside it. */
export function slide(canvas: HTMLCanvasElement, camera: { setViewOffset(w: number, h: number, x: number, y: number, a: number, b: number): void; clearViewOffset(): void }, on: boolean) {
  const w = canvas.clientWidth || innerWidth, hh = canvas.clientHeight || innerHeight;
  if (on && w > hh) camera.setViewOffset(w, hh, -w * 0.21, 0, w, hh); else camera.clearViewOffset();
}
