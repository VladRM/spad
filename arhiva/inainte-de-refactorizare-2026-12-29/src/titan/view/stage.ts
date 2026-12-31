/**
 * The stage of Spinarea: renderer, light, camera, giant, props, hero and effects behind one door.
 *   const stage = new TitanStage(canvas);                                 // or an existing WebGLRenderer
 *   await stage.load({ rewards: ['crabShield'], hand: 'right', onProgress: (k) => bar(k) });
 *   each picture:  stage.render(rules.view, rules.drain(), dt);           // dt: real seconds since the last picture; slow motion comes from view.time
 *   on resize:     stage.resize();     another scene used the renderer: stage.wake();     at the end: stage.dispose();
 * What a part throws is reported once and never stops the picture; what cannot be loaded is replaced by a simple stand-in.
 */
import {
  ACESFilmicToneMapping, BoxGeometry, Color, ConeGeometry, CylinderGeometry, Fog, Group, IcosahedronGeometry, Matrix4, Mesh, MeshStandardMaterial, PCFShadowMap, PMREMGenerator, Scene, Vector3, WebGLRenderer,
  type BufferGeometry, type Material, type Object3D, type Texture, type WebGLRenderTarget,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { HeroActRig } from '../../act/types.ts';
import { clamp, damp } from '../../act/view/fx/glsl.ts';
import { ActLights, ENV, EXPOSURE } from '../../act/view/fx/lights.ts';
import { noHero } from '../../act/view/stage.ts';
import { Quality } from '../../joc/view/stage.ts';
import { MASTS, PLATE } from '../frame.ts';
import type { MastId, TitanEvent, TitanProps, TitanView, TitanWorld } from '../types.ts';
import { SHOW } from '../art/show.ts';
import { TitanCamera } from './camera.ts';
import { Fx } from './fx/index.ts';
import { TitanHeroRig } from './hero.ts';

export interface TitanLoad { rewards?: string[]; hand?: 'left' | 'right'; /** 0..1 */ onProgress?: (k: number) => void; /** stand-ins instead of giant and props (preview) */ plain?: boolean }
const art = import.meta.glob<{ default: unknown }>(['../art/{world,props}.ts', '../../act/art/hero.ts']);
async function bring<T>(path: string, instead: () => T): Promise<T> {
  try { const get = art[path]; if (!get) throw new Error('no such module'); return await ((await get()).default as () => Promise<T>)(); }
  catch (e) { console.warn(`titan stage: ${path} is missing, a stand-in is shown.`, e); return instead(); }
}

export class TitanStage {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new TitanCamera(); readonly fx = new Fx();
  world: TitanWorld | null = null; props: TitanProps | null = null; hero: TitanHeroRig | null = null;
  /** The graphics card dropped the page: the game should wait / it is back. */
  onLost: () => void = () => {}; onRestored: () => void = () => {};
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private readonly quality: Quality; private readonly lights: ActLights; private env: WebGLRenderTarget | null = null; private gpu: GpuTimer; private readonly p = new Vector3(); private readonly m = new Matrix4();
  private w = 0; private h = 0; private last = 0; private t = 0; private real = 0; private clock = NaN; private job = 0; private lx = 0; private state = '';

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }); this.canvas = gl.domElement;
    gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap;
    // The camera tracking wants the same graphics card, and nobody sees finer points from three metres.
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = ENV; this.scene.background = new Color('#2B2E3C');
    this.lights = new ActLights(this.scene); this.canvas.addEventListener('webglcontextlost', this.lost); this.canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private readonly lost = () => this.onLost();
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; this.onRestored(); };
  /** Light from around, for metal: drawn once. */
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }
  /** Another scene has used the renderer meanwhile: its size and exposure are ours again. */
  wake() { this.renderer.toneMappingExposure = EXPOSURE; this.last = 0; this.w = 0; this.resize(); }

  /** Loads everything once; a second call only changes rewards and hand, and starts the picture afresh. */
  async load(o: TitanLoad = {}): Promise<void> {
    const job = ++this.job; let done = 0; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 3 * 0.9); return x; }); o.onProgress?.(0);
    if (!this.world || !this.props || !this.hero) {
      const [world, props, rig] = await Promise.all([step(o.plain ? Promise.resolve(noWorld()) : bring<TitanWorld>('../art/world.ts', noWorld)), step(o.plain ? Promise.resolve(noProps()) : bring<TitanProps>('../art/props.ts', noProps)), step(bring<HeroActRig>('../../act/art/hero.ts', noHero))]);
      if (job !== this.job) { for (const x of [world, props, rig]) scrap(x.root); return; }
      this.world = world; this.props = props; this.hero = new TitanHeroRig(rig); this.scene.add(world.root); world.plate.add(props.root, this.hero.root, this.fx.root); this.scene.background = world.haze; this.scene.fog = new Fog(world.haze, world.fog.near, world.fog.far); this.lights.adopt(rig.root);
    }
    const hero = this.hero; safely('hero', () => { hero.wear(o.rewards ?? []); hero.hand(o.hand ?? 'right'); });
    this.fx.reset(); this.view.snap(); this.clock = NaN; this.t = 0;
    // All shaders now, the effects that are not seen yet included, so that the first lightning does not stutter.
    this.fx.warm(true); await Promise.race([this.renderer.compileAsync(this.scene, this.view.camera).catch((e) => console.error('titan stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return;
    this.renderer.render(this.scene, this.view.camera); this.fx.warm(false); this.fx.reset(); this.last = 0; o.onProgress?.(1);
  }

  /** One picture. dt: real seconds since the last one. */
  render(view: TitanView, events: readonly TitanEvent[], dt: number) { this.step(view, events, dt); this.draw(); }
  /** Moves everything without drawing (for pictures of a given moment). */
  step(v: TitanView, events: readonly TitanEvent[], dt: number) {
    const { world, props, hero, fx } = this; if (!world || !props || !hero) return; dt = clamp(dt, 0, 0.1);
    // The game has its own clock. Its steps are what figures and effects live by; the camera keeps the player's time.
    const bent = Number.isNaN(this.clock) ? dt : clamp(v.time - this.clock, 0, 0.1), frozen = v.pace <= 0.02; this.clock = v.time; this.t += bent; this.real += v.state === 'paused' ? 0 : dt;
    if (this.state === 'lost' && v.state !== 'lost') this.view.snap(); this.state = v.state;
    safely('world', () => { for (const e of events) world.react(e); world.update(v, this.t, bent); world.root.updateMatrixWorld(); });
    safely('hero', () => { for (const e of events) hero.react(e); hero.update(v, this.t, bent, fx.shine); });
    safely('props', () => { for (const e of events) props.react(e); props.update(v, this.t, bent); });
    safely('fx', () => fx.update(v, events, { hero, props }, frozen ? 0 : v.state === 'paused' ? 0 : Math.max(bent, dt * 0.5), dt));
    safely('camera', () => this.view.update(v, events, v.state === 'paused' ? 0 : dt, world.plate));
    this.look(world.plate);
    // The shadow map follows the hero over the plate, wherever the plate is.
    const p = this.p.setFromMatrixPosition(world.plate.matrixWorld); this.lx = damp(this.lx, v.hero.x * 0.6, 5, dt); this.lights.update(p.x + this.lx, p.z - 2.5, 0, fx.gold, Math.min(1, fx.flash), hero.tip.x, hero.tip.y, hero.tip.z);
  }
  /** Tells the props where the player's eye is, in plate coordinates: a cut runs exactly along his stroke. */
  private look(plate: Object3D) { const c = this.view.camera.matrixWorld, m = this.m.copy(plate.matrixWorld).invert().multiply(c), e = m.elements; SHOW.right.set(e[0], e[1], e[2]); SHOW.up.set(e[4], e[5], e[6]); SHOW.ahead.set(-e[8], -e[9], -e[10]); SHOW.eye.set(e[12], e[13], e[14]); }
  draw() {
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size();       // wipes the canvas, so just before drawing
    const now = performance.now(), gap = now - this.last; this.last = now; this.gpu.begin(); this.renderer.render(this.scene, this.view.camera); this.gpu.end();
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8); if (gap < 250) this.quality.frame(ms);
  }
  /** Milliseconds of the last measured picture on the graphics card, or null; and what it cost. */
  get cost() { return { gpu: this.gpu.ms, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, ratio: this.quality.ratio }; }

  /** Size of the canvas on the page, or of the window before it has one. */
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.view.resize(w / Math.max(1, h)); this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
  dispose() {
    this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored); const root = this.world?.root ?? this.fx.root; root.removeFromParent(); scrap(root); this.world = this.props = this.hero = null;
    this.lights.dispose(); this.env?.dispose(); this.gpu.dispose(); if (this.own) this.renderer.dispose();
  }
}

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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`titan stage: ${what}`, e); } } }
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }

// ───────────────────────── stand-ins
const solid = (g: BufferGeometry, color: string, x: number, y: number, z: number, to: Object3D) => { const m = new Mesh(g, new MeshStandardMaterial({ color, roughness: 0.6 })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
export function noWorld(): TitanWorld {
  const root = new Group(), plate = new Group(), body = new Group(); root.add(body, plate); solid(new BoxGeometry(PLATE.half * 2, 0.5, PLATE.back - PLATE.front), '#5E6274', 0, -0.25, (PLATE.back + PLATE.front) / 2, plate);
  solid(new BoxGeometry(24, 3, 34), '#4A55B0', 0, -2.4, -24, body); const head = solid(new IcosahedronGeometry(6, 1), '#4A55B0', 0, 3, -44, body); solid(new BoxGeometry(2.4, 1, 1), '#FDC02C', -2.5, 3, 5.4, head); solid(new BoxGeometry(2.4, 1, 1), '#FDC02C', 2.5, 3, 5.4, head); for (const s of [-1, 1]) solid(new ConeGeometry(3, 12, 6), '#FDC02C', s * 17, 1, -40, body).rotation.x = -1;
  return { root, plate, haze: new Color('#565F86'), fog: { near: 40, far: 160 }, update(v) { plate.rotation.z = -v.tilt; }, react() {} };
}
export function noProps(): TitanProps {
  const root = new Group(), masts = new Map<MastId, Group>(), crates = [0, 1].map(() => solid(new BoxGeometry(1, 1, 1), '#A87B4F', 0, 0, 0, root)), fleas = [0, 1, 2].map(() => solid(new IcosahedronGeometry(0.42, 1), '#4A55B0', 0, 0, 0, root));
  for (const id of Object.keys(MASTS) as MastId[]) { const m = MASTS[id], g = new Group(); g.position.set(m.x, 0, m.z); root.add(g); solid(new CylinderGeometry(0.25 * m.size, 0.9 * m.size, m.height, 6), '#C99A3A', 0, m.height / 2, 0, g); masts.set(id, g); }
  return {
    root, top: (m, out) => { const g = masts.get(m)!; return out.set(0, MASTS[m].height, 0).applyEuler(g.rotation).add(g.position); }, react() {},
    update(v) {
      let c = 0, f = 0; for (const m of v.masts) { const g = masts.get(m.id)!; g.visible = m.state !== 'gone' && m.state !== 'asleep'; g.rotation.set(0, 0, 0); }
      for (const t of v.threats) if (t.kind === 'crate' && crates[c]) { const m = crates[c++]; m.scale.setScalar(t.size); m.position.set(t.x, t.size / 2, 0); } else if (t.kind === 'flea' && fleas[f]) fleas[f++].position.set(t.x, t.y + 0.4, t.z); else if (t.kind === 'fall') masts.get(t.mast)!.rotation.x = t.angle * 1.5;
      crates.forEach((m, i) => { m.visible = i < c; }); fleas.forEach((m, i) => { m.visible = i < f; });
    },
  };
}
