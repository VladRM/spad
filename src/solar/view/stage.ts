/**
 * The stage of the fight with the Sun Dragon behind one door (contract PartStage); made after src/act/view/stage.ts. Hero and cut-away view are those of level 4; dragon, arena, attacks and wounds are this fight's own.
 *   const show = new SolarStage(canvas or renderer); await show.load({ rewards, hand, onProgress });   each picture: show.render(fight.view, fight.drain(), dt);   // dt: real seconds; slow motion comes from view.time
 * What a part throws is reported once and never stops the picture.
 */
import { ACESFilmicToneMapping, Color, PCFShadowMap, Scene, Vector3, WebGLRenderer, type Material, type Mesh, type Object3D, type Texture } from 'three';
import type { PartScene, PartStage } from '../../comun/part-game.ts';
import { clamp } from '../../comun/fx/glsl.ts';
import { Quality } from '../../joc/view/stage.ts';
import makeHero from '../../act/art/hero.ts';
import { Cutaway } from '../../act/view/fx/cutaway.ts';
import makeArena from '../art/arena.ts';
import makeDragon from '../art/dragon.ts';
import { likeAct } from '../like.ts';
import type { DragonRig, HeroActRig, SolarArena, SolarEvent, SolarRigs, SolarView } from '../types.ts';
import { SolarCamera } from './camera.ts';
import { Fx } from './fx/index.ts';
import { Wounds } from './fx/wounds.ts';

const EXPOSURE = 1;
export class SolarStage implements PartStage<SolarView, SolarEvent> {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new SolarCamera(); readonly fx = new Fx(); wounds: Wounds | null = null;
  boss: DragonRig | null = null; hero: HeroActRig | null = null; arena: SolarArena | null = null;
  /** The graphics card dropped the page: the fight should wait / it is back. */
  onLost: () => void = () => {}; onRestored: () => void = () => {};
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private readonly quality: Quality; private gpu: GpuTimer; private readonly cut = new Cutaway(); private rigs: SolarRigs | null = null; private was: Settings | null = null;
  private w = 0; private h = 0; private last = 0; private t = 0; private clock = NaN; private job = 0; private state: SolarView['state'] = 'intro'; private readonly goal = new Vector3(); private readonly solid = [new Vector3(), new Vector3(), new Vector3()];

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }); this.canvas = gl.domElement; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.scene.background = new Color('#CC8896'); this.fx.root.visible = false; this.scene.add(this.fx.root);
    this.canvas.addEventListener('webglcontextlost', this.lost); this.canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  /** The renderer is ours from now on / belongs to the others again, exactly as they left it. */
  wake() { this.was ??= settings(this.renderer); this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; this.onRestored(); };
  get camera() { return this.view.camera; }

  /** Loads everything once; a second call only changes rewards and hand, and starts the picture afresh. */
  async load(o: PartScene): Promise<void> {
    const job = ++this.job; let done = 0; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 3 * 0.85); return x; }); o.onProgress?.(0);
    if (!this.hero || !this.boss || !this.arena) {
      const [arena, boss, hero] = await Promise.all([step(makeArena(this.renderer, this.scene)), step(makeDragon()), step(makeHero())]);
      if (job !== this.job) { for (const x of [arena, boss, hero]) scrap(x.root); return; }
      this.arena = arena; this.boss = boss; this.hero = hero; this.scene.add(arena.root, boss.root, hero.root); this.rigs = { hero, boss, arena, camera: this.view.camera };
      safely('wounds', () => { this.wounds = new Wounds(boss); this.scene.add(this.wounds.root); });          // changes his materials: before they are copied and cut
      safely('cutaway', () => this.cut.apply(boss.root, [arena.root, hero.root, this.fx.root]));
    }
    const hero = this.hero; safely('hero', () => { hero.wear(o.rewards ?? []); hero.hand(o.hand ?? 'right'); });
    this.reset(); this.fx.root.visible = true;
    // All shaders now, the effects that are not seen yet included, so that the first attack does not stutter.
    this.fx.warm(true); this.wounds?.warm(true); await Promise.race([this.renderer.compileAsync(this.scene, this.camera).catch((e) => console.error('solar stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return;
    this.renderer.render(this.scene, this.camera); this.fx.warm(false); this.wounds?.warm(false); this.reset(); o.onProgress?.(1);
  }
  /** A new fight: nothing is left of the last one. */
  reset() { this.fx.reset(); this.wounds?.reset(); this.boss?.reset(); this.arena?.reset(); this.view.snap(); this.clock = NaN; this.t = 0; this.last = 0; }

  render(v: SolarView, events: readonly SolarEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  /** Moves everything without drawing (for pictures of a given moment). */
  step(v: SolarView, events: readonly SolarEvent[], dt: number) {
    const { boss, hero, arena, rigs } = this; if (!boss || !hero || !arena || !rigs) return; dt = v.state === 'paused' ? 0 : clamp(dt, 0, 0.1);
    // The fight has its own clock. Its steps are what the rigs and the effects live by; the camera and the clouds keep the player's time.
    const bent = Number.isNaN(this.clock) ? dt : clamp(v.time - this.clock, 0, 0.1), frozen = v.pace <= 0.02; this.clock = v.time; this.t += bent;
    safely('boss', () => { for (const e of events) boss.onEvent(e, v); boss.update(v, this.t, bent); }); safely('hero', () => hero.update(likeAct(v), this.t, bent));
    // The rules only know where the blade meets the body; what bursts belongs near the part that is really hit.
    for (const e of events) if (e.type === 'hit' && e.part !== 'armour') { const p = boss.point(e.part, this.goal); e.x += (p.x - e.x) * 0.8; e.y += (p.y - e.y) * 0.8; e.z += (p.z - e.z) * 0.8; }
    if (v.state !== this.state && this.state === 'lost') this.view.snap(); this.state = v.state;
    safely('camera', () => { const [l, r, t] = this.solid; boss.point('clawL', l); boss.point('clawR', r); boss.point('stinger', t); for (const p of this.solid) if (p.y > 2.8) p.set(0, 0, 99); this.view.update(v, events, dt, this.solid); });
    const weak = v.boss.exposed, seen = hero.root.position, raging = v.boss.attack?.id === 'charge' && v.boss.attack.stage !== 'warn';
    safely('cut', () => this.cut.update(seen.x, seen.y + 0.85, seen.z, weak === 'batteryL' || weak === 'batteryR' ? boss.point(weak, this.goal) : null, this.camera, dt, raging || v.hero.act === 'hurt'));
    const live = frozen ? 0 : Math.max(bent, dt * 0.55);
    safely('fx', () => this.fx.update(v, events, rigs, live, dt)); safely('wounds', () => this.wounds?.update(v, events, rigs, live, dt));
    safely('arena', () => { for (const e of events) arena.onEvent(e, v); arena.update(v, this.t, dt); });
  }
  draw() {
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size();       // wipes the canvas, so just before drawing
    const now = performance.now(), gap = now - this.last; this.last = now; this.gpu.begin(); this.renderer.render(this.scene, this.camera); this.gpu.end();
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8); if (gap < 250) this.quality.frame(ms);
  }
  get cost() { return { gpu: this.gpu.ms, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, ratio: this.quality.ratio }; }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.view.resize(w / Math.max(1, h)); this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
  dispose() {
    this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored);
    for (const o of [this.arena?.root, this.boss?.root, this.hero?.root, this.fx.root, this.wounds?.root]) if (o) { o.removeFromParent(); scrap(o); } this.arena = this.boss = this.hero = this.wounds = null; this.gpu.dispose(); if (this.own) this.renderer.dispose(); else this.sleep();
  }
}
type Settings = ReturnType<typeof settings>;
const settings = (gl: WebGLRenderer) => ({ tone: gl.toneMapping, exposure: gl.toneMappingExposure, shadow: gl.shadowMap.enabled, kind: gl.shadowMap.type, clear: gl.getClearColor(new Color()), alpha: gl.getClearAlpha(), ratio: gl.getPixelRatio() });

/** Milliseconds on the graphics card, measured now and then where the browser can do it (as in src/joc). */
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`solar stage: ${what}`, e); } } }
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }
