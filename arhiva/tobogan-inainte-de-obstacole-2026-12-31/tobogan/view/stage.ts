/**
 * The picture of the water slide: renderer, camera, place, figures and effects behind one door. Sibling of src/cascada/view/stage.ts, same outside:
 *   const show = new SlideShow(canvas); await show.load({ rewards, hand, onProgress });      // or with the WebGLRenderer of another game: then wake() before the first picture and sleep() after the last
 *   each picture:  show.render(slide.view, slide.drain(), dt);
 * Moves by the clock of the picture (`air.t`), which follows the time of the rules but never quite stands still in a hit-stop. What a part throws is reported once and never stops the picture.
 */
import { Color, CustomToneMapping, PCFShadowMap, PMREMGenerator, PointLight, Scene, Vector3, WebGLRenderer, type Light, type Material, type Mesh, type Object3D, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp } from '../../comun/fx/glsl.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import { Quality } from '../../joc/view/stage.ts';
import { feel } from '../../pod/art/town-look.ts';
import { Grade } from '../../pod/view/grade.ts';
import { makeCrabRig, type CrabRig } from '../art/crab.ts';
import { makeRider, type HeroRig } from '../art/hero.ts';
import { Things } from '../art/things.ts';
import { Water } from '../art/water.ts';
import { makeWorld, type World } from '../art/world.ts';
import { GOOD, SlideBot } from '../bot.ts';
import { Slide } from '../sim.ts';
import type { Part, SlideEvent, SlideView } from '../types.ts';
import { SlideCamera } from './camera.ts';
import { Fx } from './fx.ts';
import type { Air } from './part.ts';
import { Way } from './way.ts';

const EXPOSURE = 1.05, ENV = 0.45;
interface Load { rewards: string[]; hand: 'left' | 'right'; part?: Part; onProgress?: (share: number) => void }
export class SlideShow {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new SlideCamera(); readonly spots = { hero: { x: 0, y: 0 }, speaker: { x: 0, y: 0, shown: false } }; hero: HeroRig | null = null; crab: CrabRig | null = null; world: World | null = null; private water: Water | null = null; readonly way = new Way(); private things: Things | null = null; private readonly fx = new Fx();
  onLost: () => void = () => {}; onRestored: () => void = () => {};
  private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private readonly glow = new PointLight('#8FF4FF', 1.6, 5, 1.8); private readonly grade = new Grade(this.scene); private readonly time = { value: 0 }; private readonly sparks = new Sparks(this.time, 1500);
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: Settings | null = null; private awake = true; private w = 0; private h = 0; private last = 0; private job = 0; private air: Air | null = null; private bent = NaN; private readonly at = { x: 0, y: 0, shown: false }; private readonly p = new Vector3(); private rewards: string[] = []; private gift = false;

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; this.awake = this.own; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = ENV; this.scene.background = new Color('#a9d3ea'); this.scene.add(this.glow);
    canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = CustomToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  /** The renderer is ours from now on / belongs to the others again, exactly as they left it. */
  wake() { this.was ??= settings(this.renderer); this.awake = true; this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!this.own) this.awake = false; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.outputColorSpace = w.output; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; this.onRestored(); };
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  /** Loads everything once; a second call only changes rewards and hand, and starts the picture afresh. */
  async load(o: Load): Promise<void> {
    const job = ++this.job; let done = 0, fresh = false; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 3 * 0.7); return x; }); o.onProgress?.(0);
    if (!this.world) {
      const water = new Water(this.way), [world, hero, crab] = await Promise.all([step(makeWorld(this.scene, this.way, water.tex)), step(makeRider()), step(makeCrabRig())]); if (job !== this.job) { for (const x of [world, hero, crab]) scrap(x.root); return; } fresh = true;
      const things = new Things(); Object.assign(this, { world, hero, crab, things, water }); this.grade.coat(hero.root); crab.root.traverse((x) => { const m = x as Mesh; if (m.isMesh && m.castShadow) { m.geometry.computeBoundingSphere(); m.castShadow = m.geometry.boundingSphere!.radius > 0.6; } }); // forty small parts: only the big ones throw a shadow
      this.scene.add(world.root, water.canal, water.basin, ...water.waves, hero.root, crab.root, crab.bits, things.root, this.sparks.mesh);
      this.air = { camera: this.view.camera, t: 0, way: this.way, sparks: this.sparks, shake: (k) => this.view.shake(k), hero: { feet: new Vector3(), chest: hero.rig.chest, hilt: hero.rig.hilt, tip: hero.rig.tip, guard: hero.rig.guard }, crab: { root: new Vector3(), head: new Vector3(), nose: new Vector3(), claws: [new Vector3(), new Vector3()] }, flash: 0, pool: 0 };
    }
    const hero = this.hero!; safely('hero', () => { this.rewards = o.rewards; hero.wear(o.rewards); hero.hand(o.hand); }); this.reset(); if (fresh) await this.warm(job, o.onProgress); if (job !== this.job) return; this.last = 0; o.onProgress?.(1);
  }
  /** Every shader, buffer and texture now, also of what is not seen yet: nothing stutters when it is shown for the first time. Drawn into two points of the canvas, so nobody sees it. */
  private async warm(job: number, tell?: (share: number) => void) {
    const gl = this.renderer, borrowed = !this.awake; if (borrowed) this.wake(); const free: Object3D[] = [], hidden: Object3D[] = [], back = () => { for (const x of free) x.frustumCulled = true; for (const x of hidden) x.visible = false; free.length = hidden.length = 0; };
    const runs = ([0, 1, 2] as Part[]).map((part) => { const f = new Slide({ seed: 3, part }), b = new SlideBot({ seed: 3, skill: GOOD }); let now = 1e6; f.start(now); return (n: number) => { for (let i = 0; i < n; i++) { now += 1000 / 30; for (const x of b.poll(now, f.view)) f.push(x); f.tick(now); } return f; }; });
    try {
      gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2); this.step(runs[2](1).view, [], 0.03); this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } if (!x.visible && !(x as Light).isLight && !x.layers.isEnabled(1)) { x.visible = true; hidden.push(x); } });
      await Promise.race([gl.compileAsync(this.scene, this.view.camera).catch((e) => console.error('tobogan stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; safely('first picture', () => gl.render(this.scene, this.view.camera)); back(); tell?.(0.85);
      for (const [c, n, every] of [[0, 14, 30], [1, 12, 30], [2, 14, 40]] as const) { this.reset(); for (let i = 0; i < n; i++) { const f = runs[c](every); this.step(f.view, f.drain(), 0.03); safely('first pictures', () => gl.render(this.scene, this.view.camera)); if (i % 6 === 0) await new Promise((r) => setTimeout(r, 0)); if (job !== this.job) return; } tell?.(0.85 + 0.05 * (c + 1)); }
    } finally { back(); gl.setScissorTest(false); this.reset(); if (borrowed) this.sleep(); }
  }
  /** From the beginning: nothing is left of the last time. */
  reset() { this.view.snap(); this.bent = NaN; this.sparks.clear(); this.grade.reset(); this.fx.reset(); this.way.reset(); this.hero?.reset(); this.crab?.reset(); this.things?.reset(); if (this.gift) { this.gift = false; safely('hero', () => this.hero?.wear(this.rewards)); } }

  render(v: SlideView, events: readonly SlideEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  /** Moves everything without drawing. */
  step(v: SlideView, events: readonly SlideEvent[], dt: number) {
    const { world, hero, crab, water, things, air } = this; if (!world || !hero || !crab || !water || !things || !air) return; dt = v.state === 'paused' ? 0 : clamp(dt, 0, 0.1); for (const e of events) if (e.type === 'retry') this.reset();
    const gone = Number.isNaN(this.bent) || v.time < this.bent ? dt : v.time - this.bent; this.bent = v.time; const step = dt ? clamp(Math.max(gone, dt * (v.state === 'won' ? 1 : 0.12)), 0, 0.1) : 0; air.t += step; this.time.value = air.t; air.pool = v.end < Infinity ? clamp((v.run - v.end + 6) / 10) : 0;
    this.way.update(v, air.t, step); safely('camera', () => this.view.update(v, events, this.way, dt)); air.hero.feet.set(v.hero.x, this.way.y(0) + v.hero.y, 0);
    safely('hero', () => { for (const e of events) { hero.onEvent(e); if (e.type === 'gift') { this.gift = true; hero.wear([...this.rewards.filter((x) => x !== 'crabShield'), 'crabShield']); } } hero.update(v, air, step); }); safely('crab', () => { for (const e of events) crab.onEvent(e); crab.update(v, air, step); }); safely('world', () => world.update(v, air, step)); safely('water', () => water.update(v, air)); safely('things', () => things.update(v, air, step)); safely('fx', () => { for (const e of events) this.fx.onEvent(e, v, air, crab); this.fx.update(v, air, step); });
    this.sparks.flush(); feel.uHilt.value.copy(air.hero.hilt); feel.uTip.value.copy(air.hero.tip); feel.uBladeK.value = clamp(hero.blaze + air.flash * 0.5, 0, 1.6); this.glow.position.copy(air.hero.guard).lerp(air.hero.tip, air.flash > 0.4 ? 0 : 0.6); this.glow.intensity = 0.5 + 5 * air.flash;
    this.screen(this.p.copy(air.hero.chest).setY(air.hero.chest.y + 0.3), this.at); this.spots.hero.x = this.at.x; this.spots.hero.y = this.at.y; const s = this.spots.speaker; this.p.copy(air.crab.head).y += 0.3; this.screen(this.p, s);
  }
  draw() {
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size(); const now = performance.now(), gap = now - this.last; this.last = now; this.gpu.begin(); this.renderer.render(this.scene, this.view.camera); this.gpu.end();
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8); if (gap < 250) this.quality.frame(ms);
  }
  aside(on: boolean) { this.view.aside(on); }
  screen(p: Vector3, out: { x: number; y: number; shown: boolean }) { V.copy(p).project(this.view.camera); out.x = (V.x * 0.5 + 0.5) * this.w; out.y = (0.5 - V.y * 0.5) * this.h; out.shown = V.z < 1 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1; }
  get cost() { return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, gpu: this.gpu.ms, ratio: this.quality.ratio }; }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.view.resize(w, h); if (this.awake) this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
  dispose() {
    this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored); for (const o of [this.world?.root, this.hero?.root, this.crab?.root, this.crab?.bits, this.things?.root, this.water?.canal, this.water?.basin, ...(this.water?.waves ?? []), this.sparks.mesh]) if (o) { o.removeFromParent(); scrap(o); }
    this.water?.tex.dispose(); this.world = this.hero = this.crab = this.things = this.water = null; scrap(this.grade.corners); this.env?.dispose(); this.gpu.dispose(); if (this.own) this.renderer.dispose(); else this.sleep();
  }
}
const V = new Vector3();
/** What the games on one renderer share. */
type Settings = ReturnType<typeof settings>;
const settings = (gl: WebGLRenderer) => ({ tone: gl.toneMapping, exposure: gl.toneMappingExposure, shadow: gl.shadowMap.enabled, kind: gl.shadowMap.type, output: gl.outputColorSpace, clear: gl.getClearColor(new Color()), alpha: gl.getClearAlpha(), ratio: gl.getPixelRatio() });
/** Milliseconds on the graphics card, measured now and then where the browser can do it (as in src/act). */
class GpuTimer {
  ms: number | null = null; private readonly gl: WebGL2RenderingContext; private readonly ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private q: WebGLQuery | null = null; private on = false; private n = 0;
  constructor(gl: WebGL2RenderingContext) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); }
  begin() {
    if (!this.ext) return; const { gl, ext } = this;
    if (this.q) { if (!gl.getQueryParameter(this.q, gl.QUERY_RESULT_AVAILABLE)) return; if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { const x = gl.getQueryParameter(this.q, gl.QUERY_RESULT) / 1e6; if (x > 0 && x < 500) this.ms = x; } gl.deleteQuery(this.q); this.q = null; }
    if (++this.n % 6 === 0) { this.q = gl.createQuery(); if (this.q) { gl.beginQuery(ext.TIME_ELAPSED_EXT, this.q); this.on = true; } }
  }
  end() { if (this.on && this.ext) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.on = false; } }
  dispose() { if (this.q) this.gl.deleteQuery(this.q); this.q = null; }
}
const said = new Set<string>();
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`tobogan stage: ${what}`, e); } } }
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }
