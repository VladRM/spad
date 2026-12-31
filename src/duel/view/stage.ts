/**
 * The picture of level 5, second version, behind one door (contract PartStage): the duel with the Sun Dragon.
 *   const show = new DuelShow(canvas); await show.load({ rewards, hand, onProgress });      // or with the WebGLRenderer of another game: then wake() before the first picture and sleep() after the last
 *   each picture:  show.render(game.view, game.drain(), dt);          // dt: real seconds; slow motion comes from view.time and view.pace
 * Dragon: ../art/dragon.ts (acting) and dragon-rig.ts (body). Hero, camera, what bursts: beside this file. Places with all lights: places.ts. Fire: ../fx/fire.ts. They meet only in `spots3` (parts.ts).
 */
import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, Group, HemisphereLight, type InstancedMesh, type Material, type Mesh, type MeshStandardMaterial, type Object3D, PCFShadowMap, PMREMGenerator, PointLight, Scene, type Texture, Vector3, WebGLRenderer, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PartScene, PartStage } from '../../comun/part-game.ts';
import { clamp, u } from '../../comun/fx/glsl.ts';
import makeHeroRig from '../../garzi/art/hero.ts';
import { Quality } from '../../joc/view/stage.ts';
import { makeDragon, type Dragon } from '../art/dragon.ts';
import type { Act, DuelEvent, DuelView } from '../types.ts';
import { DuelCamera } from './camera.ts';
import { DuelFx } from './fx.ts';
import { DuelHero } from './hero.ts';
import type { Fire as PlainFire, Places, Spots } from './parts.ts';
import type { DuelPlaces } from './places.ts';

type Fire = PlainFire & { tint?: { dragon: number; hero: number; mouth: number } };
const EXPOSURE = 1, NOGLOW: Places['glow'] = () => {};
const spots = (): Spots => ({ mouth: new Vector3(), aim: new Vector3(0, 0, 1), head: new Vector3(), chest: new Vector3(), claw: new Vector3(), tail: new Vector3(), plate: new Vector3(), hero: new Vector3(), hilt: new Vector3(), tip: new Vector3(), guard: new Vector3(0, 1.1, -0.8) });
/** Only while the real ones are not there: the old bridge with two lights, and no fire. */
async function plainPlaces(): Promise<Places> {
  const arena = await (await import('../../joc/arena/bridge.ts')).default(), root = new Group(), key = new DirectionalLight('#FFD8A6', 2.6), rim = new DirectionalLight('#FF9A5C', 2.4), warm = new PointLight('#FFB04A', 0, 10, 1.6); let hot = 0;
  key.position.set(8, 11, 4); key.target.position.set(1, 1, -4); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -10, near: 0.5, far: 44 }); rim.position.set(-8, 7, -17); rim.target.position.set(0, 1, -4); root.add(arena.root, key, key.target, rim, rim.target, warm, new HemisphereLight('#FFDCC2', '#6E4640', 0.75)); root.userData.haze = arena.haze; root.userData.fog = arena.fog;
  return { root, show() {}, update(_v, _c, t, dt) { arena.update(t, dt); warm.intensity = hot; hot = 0; }, glow(at, power) { if (power * 14 > hot) { hot = power * 14; warm.position.copy(at); warm.position.y += 0.6; } }, onEvent() {}, warm() {} };
}
const found: Partial<Record<string, () => Promise<unknown>>> = import.meta.glob('./places.ts'), burning: Partial<Record<string, () => Promise<unknown>>> = import.meta.glob('../fx/fire.ts');

export class DuelShow implements PartStage<DuelView, DuelEvent> {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new DuelCamera(); readonly camera = this.view.camera; readonly spots = { hero: { x: 0, y: 0 }, dragon: { x: 0, y: 0 } }; /** the same things in the world */ readonly spots3 = spots();
  hero: DuelHero | null = null; dragon: Dragon | null = null; places: Places | null = null; fire: Fire | null = null;
  /** The graphics card dropped the page: the game should wait / it is back. */
  onLost: () => void = () => {}; onRestored: () => void = () => {};
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: Settings | null = null; private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private w = 0; private h = 0; private last = 0; private job = 0; private clock = NaN; private act: Act | -1 = -1;
  private readonly time = u(0); private readonly fx = new DuelFx(this.time); private readonly palm = new Vector3(); private readonly at = { x: 0, y: 0, shown: false }; private readonly glow: Places['glow'] = (p, k, r) => (this.places?.glow ?? NOGLOW).call(this.places, p, k, r);
  private undress: (() => void) | null = null;

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = 0.32; this.scene.background = new Color('#CC8896'); this.scene.add(this.fx.root);
    canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  /** The renderer is ours from now on / belongs to the others again, exactly as they left it. */
  wake() { this.was ??= settings(this.renderer); this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.outputColorSpace = w.output; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.env = null; this.surround(); this.dress(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; this.onRestored(); };
  private readonly warmed: { m: MeshStandardMaterial; hero: boolean }[] = [];
  /** Copies of the materials of his head, jaws and chest, and of the hero's metal and joints, which the fire may warm. */
  private warmable(root: Object3D, hero: boolean) {
    const mine = new Map<Material, MeshStandardMaterial>();
    root.traverse((o) => { const x = o as Mesh, m = x.material as MeshStandardMaterial; if (!x.isMesh || (x as unknown as InstancedMesh).isInstancedMesh || !m?.isMeshStandardMaterial || m.emissive.getHex() !== 0) return; let c = mine.get(m); if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = () => m.onBeforeCompile.toString() + m.name; c.emissive.set('#FF4A08'); c.emissiveIntensity = 0; mine.set(m, c); this.warmed.push({ m: c, hero }); } x.material = c; });
  }
  private warm(dragon: number, hero: number) { const f = 0.92 + 0.08 * Math.sin(this.time.value * 41); for (const w of this.warmed) w.m.emissiveIntensity = (w.hero ? 0.16 * hero : 0.13 * dragon) * f; }
  /** The places bring air and reflections of their own. */
  private dress() { const p = this.places as DuelPlaces | null; this.undress?.(); this.undress = p && 'dress' in p ? p.dress(this.renderer, this.scene) : null; }
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  /** Loads everything once; a second call only changes rewards and hand, and starts the picture afresh. */
  async load(o: PartScene): Promise<void> {
    const job = ++this.job; let done = 0; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 4 * 0.85); return x; }); o.onProgress?.(0);
    if (!this.hero) {
      const real = found['./places.ts'], burn = burning['../fx/fire.ts'];
      const [places, rig, dragon, fire] = await Promise.all([step(real ? real().then((m) => (m as { makePlaces(): Promise<Places> }).makePlaces()) : plainPlaces()), step(makeHeroRig()), step(makeDragon()), step(burn ? burn().then((m) => new (m as { DuelFire: new () => Fire }).DuelFire()) : Promise.resolve(null))]);
      if (job !== this.job) { for (const x of [places.root, rig.root, dragon.rig.root]) scrap(x); return; }
      this.places = places; this.hero = new DuelHero(rig, this.time); this.dragon = dragon; this.fire = fire; if (real) this.dress(); else { const h = places.root.userData; this.scene.background = h.haze; this.scene.fog = new Fog(h.haze, h.fog.near, h.fog.far); }
      for (const k of ['head', 'chest', 'body']) { const o = dragon.rig.root.getObjectByName(k); if (o) this.warmable(o, false); } this.warmable(rig.root, true);
      this.scene.add(places.root, this.hero.root, this.hero.trail.mesh, this.hero.fireTrail.mesh, dragon.rig.root); if (fire) this.scene.add(fire.root);
    }
    this.hero.wear(o.rewards); this.hero.hand(o.hand); this.reset(); this.places!.show(0);
    // every shader now, also of what is not seen yet
    const free: Object3D[] = [], hidden: Object3D[] = []; this.scene.traverse((x) => { if (!x.visible) hidden.push(x); }); this.places!.warm(); this.fire?.warm(); this.fx.warm(); for (const x of hidden) x.visible = true; this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } });
    await Promise.race([this.renderer.compileAsync(this.scene, this.camera).catch((e) => console.error('duel stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; o.onProgress?.(0.95);
    this.renderer.render(this.scene, this.camera); for (const x of free) x.frustumCulled = true; for (const x of hidden) x.visible = false; this.last = 0; o.onProgress?.(1);
  }
  /** A new game: nothing is left of the last one. */
  reset() { this.view.snap(); this.fx.reset(); this.hero?.reset(); this.dragon?.reset(0); this.fire?.reset(); (this.places as DuelPlaces | null)?.reset?.(); this.clock = NaN; this.act = -1; }

  /** One picture. dt: real seconds since the last one. */
  render(v: DuelView, events: readonly DuelEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  /** Moves everything without drawing (for pictures of a given moment). */
  step(v: DuelView, events: readonly DuelEvent[], dt: number) {
    const { hero, dragon, places, fire, spots3: s } = this; if (!hero || !dragon || !places) return; dt = v.state === 'paused' ? 0 : clamp(dt, 0, 0.1); if (v.time < this.clock - 0.01) this.reset();
    if (Number.isNaN(this.clock)) dragon.reset(v.dragon.off); if (v.act !== this.act) { this.act = v.act; places.show(v.act); }
    // the game has its own clock; sparks run on a little faster in slow motion and through a hit-stop
    const t = v.time, bent = Number.isNaN(this.clock) ? 0 : clamp(t - this.clock, 0, 0.1); this.clock = t; this.time.value += dt * Math.max(0.3, Math.min(1, v.pace));
    for (const e of events) { dragon.onEvent(e, v); this.view.onEvent(e); }
    hero.update(v, dt, s); dragon.fire = fire?.tint?.mouth ?? 0; dragon.update(v, bent, s); for (const e of events) { this.fx.onEvent(e, v, s); fire?.onEvent(e, v, s); places.onEvent(e, v); }
    dragon.thuds(this.thud); if (dragon.puff) { this.fx.snort(s.mouth, s.aim, dragon.puff); dragon.puff = 0; } this.view.update(v, s, dt); this.fx.update(v, s, dragon.holds ? dragon.rig.palm(dragon.hand, this.palm) : null, this.camera, t, bent, this.glow); fire?.update(v, s, this.camera, t, bent, this.glow); places.update(v, this.camera, t, dt); this.warm(fire?.tint?.dragon ?? 0, fire?.tint?.hero ?? 0);
    this.screen(P.copy(s.hero).setY(s.hero.y + 1.3), this.at); this.spots.hero.x = this.at.x; this.spots.hero.y = this.at.y; this.screen(P.copy(s.head).setY(s.head.y + 1.2), this.at); this.spots.dragon.x = this.at.x; this.spots.dragon.y = this.at.y;
  }
  private readonly thud = (x: number, z: number, k: number) => { this.fx.thud(x, z, k); if (k > 0.5) this.view.hit(-1.5 * k, 0.55 * k, 0, -1); };

  draw() {
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size(); const now = performance.now(), gap = now - this.last; this.last = now; this.gpu.begin(); this.renderer.render(this.scene, this.camera); this.gpu.end();
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8); if (gap < 250) this.quality.frame(ms);
  }
  aside(on: boolean) { this.view.aside(on); }
  screen(p: Vector3, out: { x: number; y: number; shown: boolean }) { V.copy(p).project(this.camera); out.x = (V.x * 0.5 + 0.5) * this.w; out.y = (0.5 - V.y * 0.5) * this.h; out.shown = V.z < 1 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1; }
  get cost() { return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, gpu: this.gpu.ms, ratio: this.quality.ratio }; }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.view.resize(w, h); this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
  dispose() {
    this.job++; this.undress?.(); this.undress = null; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored);
    for (const o of [this.places?.root, this.hero?.root, this.dragon?.rig.root, this.fire?.root, this.fx.root]) if (o) { o.removeFromParent(); scrap(o); } this.places = this.hero = this.dragon = this.fire = null; this.env?.dispose(); this.gpu.dispose(); if (this.own) this.renderer.dispose(); else this.sleep();
  }
}
const V = new Vector3(), P = new Vector3();
/** What the games on one renderer share. */
type Settings = ReturnType<typeof settings>;
const settings = (gl: WebGLRenderer) => ({ tone: gl.toneMapping, exposure: gl.toneMappingExposure, shadow: gl.shadowMap.enabled, kind: gl.shadowMap.type, output: gl.outputColorSpace, clear: gl.getClearColor(new Color()), alpha: gl.getClearAlpha(), ratio: gl.getPixelRatio() });

/** Milliseconds on the graphics card, measured now and then where the browser can do it (as in src/garzi). */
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
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }
