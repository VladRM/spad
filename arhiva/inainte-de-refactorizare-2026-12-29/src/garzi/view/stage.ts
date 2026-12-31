/**
 * The beautiful picture of the guards: renderer, camera, models and effects behind one door (contract: GuardsShowing in ../look.ts).
 *   const show = new GuardsShow(canvas); await show.load({ rewards, hand, onProgress });      // or with the WebGLRenderer of another game: then wake() before the first picture and sleep() after the last
 *   each picture:  show.render(fight.view, fight.drain(), dt);          // dt: real seconds; slow motion comes from view.time and view.pace
 * A part of src/garzi/art that is missing or broken is replaced by a figure of the prototype; what a part throws is reported once and never stops the picture.
 */
import { ACESFilmicToneMapping, Color, Fog, PCFShadowMap, PMREMGenerator, PointLight, Scene, Vector3, WebGLRenderer, type Material, type Mesh, type Object3D, type ShaderMaterial, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, damp } from '../../act/view/fx/glsl.ts';
import { Quality } from '../../joc/view/stage.ts';
import type { GuardRig, GuardsArena, GuardsHeroRig, GuardsShowing } from '../look.ts';
import type { GuardsEvent, GuardsView, GuardView, Kind } from '../types.ts';
import { GuardsCamera } from './camera.ts';
import { Fx, type MakeArrow } from './fx/index.ts';
import { noArena, noGuard, noHero } from './standin.ts';

const EXPOSURE = 1.05, ENV = 0.3, KINDS: readonly Kind[] = ['lance', 'hammer', 'bow'], GONE = 1.75;
type Module = { default?: unknown; makeArrow?: MakeArrow };
const art = import.meta.glob<Module>(['../art/{lantern,hammer,bow,hero,arena}.ts']);
/** The guard with the lance is the Lantern (art/lantern.ts); the Mosquito he replaced is still in art/lance*.ts. */
const FILE: Record<string, string> = { lance: 'lantern' };
/** Which parts are stand-ins now, for the preview. */
export const missing = new Set<string>();
async function bring<T>(name: string, instead: () => T, also?: (m: Module) => void): Promise<T> {
  try {
    // The list of files is fixed when the server first reads it; while developing, a file that came later is asked for by name.
    const file = FILE[name] ?? name, get = art[`../art/${file}.ts`] ?? (import.meta.env.DEV ? () => import(/* @vite-ignore */ `/src/garzi/art/${file}.ts`) as Promise<Module> : null); if (!get) throw new Error('no such module');
    const m = await get(), rig = await (m.default as () => Promise<T>)(); missing.delete(name); if (also) await also(m); return rig;
  } catch (e) { missing.add(name); console.warn(`garzi stage: ${name} is missing, a stand-in is shown.`, e); return instead(); }
}

export class GuardsShow implements GuardsShowing {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new GuardsCamera(); readonly fx = new Fx(); readonly spots = { hero: { x: 0, y: 0 }, guard: { x: 0, y: 0 } };
  readonly rigs: Partial<Record<Kind, GuardRig>> = {}; hero: GuardsHeroRig | null = null; arena: GuardsArena | null = null;
  /** The graphics card dropped the page: the fight should wait / it is back. */
  onLost: () => void = () => {}; onRestored: () => void = () => {};
  private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private readonly glow = new PointLight('#8FF4FF', 1.6, 6, 1.8); private lamp = this.glow; private lampBase = 1.6;
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: Settings | null = null;
  private w = 0; private h = 0; private last = 0; private job = 0; private clock = NaN; private readonly bright = { value: 1 };
  private readonly ids = new Map<number, Kind>(); private readonly before: { g: GuardView; on: boolean }[] = []; private readonly gone = new Set<number>(); private readonly see = Array.from({ length: 6 }, () => new Vector3()); private readonly seen: Vector3[] = []; private readonly p = new Vector3(); private readonly at = { x: 0, y: 0, shown: false };
  private readonly links = { hero: null as unknown as GuardsHeroRig, guard: (id: number) => { const k = this.ids.get(id); return k ? this.rigs[k] ?? null : null; }, camera: this.view.camera };

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; if (this.own) this.ours();
    // The camera tracking wants the same graphics card, and nobody sees finer points from three metres.
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = ENV; this.scene.background = new Color('#2B2E4A'); this.scene.fog = new Fog('#3A3B62', 18, 80); this.scene.add(this.glow, this.fx.root); this.fx.root.visible = false;
    canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  /** The renderer is ours from now on / belongs to the others again, exactly as they left it. */
  wake() { this.was ??= settings(this.renderer); this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.outputColorSpace = w.output; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; this.onRestored(); };
  /** Light from around, for metal: drawn once. */
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  /** Loads everything once; a second call only changes rewards and hand, and starts the picture afresh. */
  async load(o: { rewards: string[]; hand: 'left' | 'right'; onProgress?: (share: number) => void }): Promise<void> {
    const job = ++this.job; let done = 0; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 5 * 0.85); return x; }); o.onProgress?.(0);
    if (!this.hero) {
      const [arena, hero, ...guards] = await Promise.all([step(bring('arena', noArena)), step(bring('hero', noHero)), ...KINDS.map((k) => step(bring<GuardRig>(k, () => noGuard(k), k === 'bow' ? (m) => { if (m.makeArrow) this.fx.setArrows(m.makeArrow); } : undefined)))]) as [GuardsArena, GuardsHeroRig, ...GuardRig[]];
      if (job !== this.job) { for (const x of [arena, hero, ...guards]) scrap(x.root); return; }
      this.arena = arena; this.hero = this.links.hero = hero; KINDS.forEach((k, i) => { this.rigs[k] = guards[i]; guards[i].root.visible = false; this.scene.add(guards[i].root); }); this.dimmed(arena.root); this.scene.add(arena.root, hero.root);
      const air = arena as GuardsArena & { haze?: Color; fog?: { near: number; far: number } }; if (air.haze) { this.scene.background = air.haze; this.scene.fog = new Fog(air.haze, air.fog?.near ?? 18, air.fog?.far ?? 80); } if (arena.root.userData.env !== undefined) this.scene.environmentIntensity = arena.root.userData.env as number;
      let own: PointLight | null = null; hero.root.traverse((x) => { if ((x as PointLight).isPointLight) own ??= x as PointLight; }); if (own) { this.lamp = own; this.lampBase = Math.max(0.5, this.lamp.intensity); this.scene.remove(this.glow); }
    }
    const hero = this.hero; safely('hero', () => { hero.wear(o.rewards); hero.hand(o.hand); this.fx.setHero(hero); }); this.reset(); this.fx.root.visible = true;
    // Every shader and every texture now, also of what is not seen yet: nothing stutters when it is shown for the first time.
    const free: Object3D[] = []; this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } }); for (const k of KINDS) this.rigs[k]!.root.visible = true; this.fx.warm(true);
    await Promise.race([this.renderer.compileAsync(this.scene, this.view.camera).catch((e) => console.error('garzi stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; o.onProgress?.(0.95);
    this.renderer.render(this.scene, this.view.camera); for (const x of free) x.frustumCulled = true; for (const k of KINDS) this.rigs[k]!.root.visible = false; this.fx.warm(false); this.last = 0; o.onProgress?.(1);
  }
  /** What the arena paints itself knows nothing of the exposure: it gets the same factor, so that the whole world can step back behind a great light. */
  private dimmed(root: Object3D) {
    root.traverse((o) => { for (const m of (o as Mesh).material ? [(o as Mesh).material].flat() as ShaderMaterial[] : []) { if (!m.isShaderMaterial || m.uniforms.worldDim || !m.fragmentShader.includes('#include <colorspace_fragment>') || m.fragmentShader.includes('<tonemapping_fragment>')) continue; m.uniforms.worldDim = this.bright; m.fragmentShader = `uniform float worldDim;\n${m.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.rgb *= worldDim;\n#include <colorspace_fragment>')}`; m.needsUpdate = true; } });
  }
  /** A new fight: nothing is left of the last one. */
  reset() { this.fx.reset(); this.view.snap(); this.clock = NaN; this.bright.value = 1; this.ids.clear(); this.gone.clear(); this.before.length = 0; for (const k of KINDS) { const r = this.rigs[k]; if (r) { safely(k, () => r.reset()); r.root.visible = false; } } if (this.arena) safely('arena', () => this.arena!.reset()); }

  /** One picture. dt: real seconds since the last one. */
  render(v: GuardsView, events: readonly GuardsEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  /** Moves everything without drawing (for pictures of a given moment). */
  step(v: GuardsView, events: readonly GuardsEvent[], dt: number) {
    const { hero, arena } = this; if (!hero || !arena) return; dt = v.state === 'paused' ? 0 : clamp(dt, 0, 0.1); for (const e of events) if (e.type === 'round' || e.type === 'retry') { this.gone.clear(); for (const g of v.guards) { this.ids.set(g.id, g.kind); safely(g.kind, () => this.rigs[g.kind]!.reset()); } }
    // The fight has its own clock; the light runs on a little faster in slow motion, and through a hit-stop: the frozen moment still burns.
    const bent = Number.isNaN(this.clock) ? dt : clamp(v.time - this.clock, 0, 0.1), t = v.time; this.clock = t; const fast = dt * Math.max(0.35, Math.min(1, v.pace)); safely('hero', () => hero.update(v, t, dt)); this.guards(v, t, dt, bent);
    safely('camera', () => this.view.update(v, events, dt, this.look(v))); safely('fx', () => this.fx.update(v, events, this.links, fast));
    safely('arena', () => { for (const e of events) arena.onEvent(e, v); arena.update(v, this.view.camera, dt); });
    this.bright.value = damp(this.bright.value, this.fx.light, 30, Math.max(dt, 1e-4)); this.renderer.toneMappingExposure = EXPOSURE * this.bright.value; this.lamp.intensity = this.lampBase * this.fx.sword; if (this.lamp === this.glow) this.glow.position.copy(hero.tip);
    this.screen(this.p.copy(hero.chest).setY(hero.chest.y + 0.3), this.at); this.spots.hero.x = this.at.x; this.spots.hero.y = this.at.y; const rig = this.links.guard(v.focus); if (rig) { this.screen(rig.point('head', this.p), this.at); this.spots.guard.x = this.at.x; this.spots.guard.y = this.at.y; }
  }
  private guards(v: GuardsView, t: number, dt: number, bent: number) {
    for (const k of KINDS) this.rigs[k]!.root.visible = false;
    for (const b of this.before) b.on = false;
    v.guards.forEach((g, i) => {
      this.ids.set(g.id, g.kind); let b = null as (typeof this.before)[0] | null; for (const x of this.before) if (x.g.id === g.id) b = x; if (!b) this.before.push(b = { g: { ...g, hurt: { ...g.hurt } }, on: true }); const { hurt } = b.g; Object.assign(b.g, g); b.g.hurt = Object.assign(hurt, g.hurt); b.on = true; const rig = this.rigs[g.kind]!; if (this.gone.has(g.id)) { if (g.act === 'beaten') return; this.gone.delete(g.id); }
      rig.root.visible = true; safely(g.kind, () => rig.update(v, g, t, dt)); if (g.act === 'beaten' && g.since > GONE) { this.gone.add(g.id); rig.root.visible = false; this.fx.poof(rig.point('chest', this.p).x, this.p.z, g.kind); }
      if (g.act === 'stunned' && !rig.root.userData.stars) { rig.point('head', this.p); this.fx.dizzy(i, this.p.x, this.p.y, this.p.z); }
    });
    // Who is beaten and no longer in the rules stays a moment, then goes in smoke.
    for (let i = this.before.length; i--;) { const b = this.before[i]; if (b.on) continue; const g = b.g, rig = this.rigs[g.kind]!; let taken = this.gone.has(g.id) || g.act !== 'beaten'; for (const x of v.guards) if (x.kind === g.kind) taken = true; g.since += bent; g.k = Math.min(1, g.k + bent); if (taken || g.since > GONE) { if (!taken) this.fx.poof(rig.point('chest', this.p).x, this.p.z, g.kind); this.before.splice(i, 1); this.ids.delete(g.id); this.gone.delete(g.id); continue; } rig.root.visible = true; safely(g.kind, () => rig.update(v, g, t, dt)); }
  }
  /** What must be inside the picture: feet and head of the hero, head and weapon of every guard. */
  private look(v: GuardsView) { const s = this.see, h = v.hero; let n = 0; s[n++].set(h.x, h.y, h.z); s[n++].set(h.x, h.y + 1.7, h.z); for (const g of v.guards) if (g.act !== 'beaten' && g.act !== 'enter' && n < 5) { const r = this.rigs[g.kind]!; r.point('head', s[n]).y += 0.15; n++; r.point('weapon', s[n++]); } this.seen.length = n; for (let i = 0; i < n; i++) this.seen[i] = s[i]; return this.seen; }

  draw() {
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size();       // wipes the canvas, so just before drawing
    const now = performance.now(), gap = now - this.last; this.last = now; this.gpu.begin(); this.renderer.render(this.scene, this.view.camera); this.gpu.end();
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8); if (gap < 250) this.quality.frame(ms);
  }
  aside(on: boolean) { this.view.aside(on); }
  screen(p: Vector3, out: { x: number; y: number; shown: boolean }) { V.copy(p).project(this.view.camera); out.x = (V.x * 0.5 + 0.5) * this.w; out.y = (0.5 - V.y * 0.5) * this.h; out.shown = V.z < 1 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1; }
  get cost() { return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, gpu: this.gpu.ms, ratio: this.quality.ratio }; }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.view.resize(w, h); this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
  dispose() {
    this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored);
    for (const o of [this.arena?.root, this.hero?.root, ...KINDS.map((k) => this.rigs[k]?.root), this.fx.root]) if (o) { o.removeFromParent(); scrap(o); } this.arena = this.hero = null; this.env?.dispose(); this.gpu.dispose(); if (this.own) this.renderer.dispose(); else this.sleep();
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`garzi stage: ${what}`, e); } } }
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }
