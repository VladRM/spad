/**
 * The picture of the eclipse: renderer, eye, place, figures and light behind one door. Sibling of src/zbor/view/stage.ts, same outside:
 *   const show = new EclipseShow(canvas); await show.load({ rewards, hand, onProgress });      // or with the WebGLRenderer of another game: then wake() before the first picture and sleep() after the last
 *   each picture:  show.render(fight.view, fight.drain(), dt);          // dt: real seconds; slow motion comes from view.time
 * Everything stands in the frame (art/plate.ts): the plate of the rules is parallel to the screen, a point of it is seen where the rules have it (`check()` proves it). What a part throws is reported once and never stops the picture.
 */
import { Color, CustomToneMapping, DirectionalLight, HemisphereLight, PCFShadowMap, PMREMGenerator, PointLight, Scene, Vector3, WebGLRenderer, type Light, type Material, type Mesh, type Object3D, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { feel } from '../../pod/art/town-look.ts';
import { Grade } from '../../pod/view/grade.ts';
import { clamp, damp, HUE, rnd } from '../../comun/fx/glsl.ts';
import { srgb } from '../../comun/load.ts';
import { Sparks } from './sparks.ts';
import { Quality } from '../../joc/view/stage.ts';
import { makeDragon, type ShadowDragon } from '../art/dragon.ts';
import { makeFlock } from '../art/flock.ts';
import { makeRider, type Rider } from '../art/hero.ts';
import { ICE, Lights } from '../art/light.ts';
import { makeMount, type Mount } from '../art/mount.ts';
import { makePlace } from '../art/place.ts';
import { HALF_H, HALF_W, HERO_Z, PLATE } from '../art/plate.ts';
import { Staging } from '../art/staging.ts';
import { EclipseBot, GOOD, Rules } from '../art/rules.ts';
import type { Act, EclipseEvent, EclipseView } from '../types.ts';
import { makeBeam } from './beam.ts';
import { EclipseCamera } from './camera.ts';
import { makeFoes } from './foes.ts';
import type { Air, Part } from './part.ts';

const EXPOSURE = 1.05, ENV = 0.24, WHITE = new Color(1, 1, 1), MOON = srgb('#A9B4FF'), CORONA = srgb('#FF9A4A');
export class EclipseShow {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new EclipseCamera(); readonly lights = new Lights(); readonly spots = { hero: { x: 0, y: 0 }, speaker: { x: 0, y: 0, shown: false } };
  mount: Mount | null = null; hero: Rider | null = null; dragon: ShadowDragon | null = null; parts: [string, Part][] = [];
  /** The graphics card dropped the page: the game should wait / it is back. */ onLost: () => void = () => {}; onRestored: () => void = () => {}; /** menu: a little more light on everything */ bright = false;
  private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private readonly glow = new PointLight('#8FF4FF', 1.6, 6, 1.8); private readonly grade = new Grade(this.scene); private readonly time = { value: 0 }; readonly staging = new Staging(); private readonly sparks = new Sparks(this.time, 1100);
  private readonly key = new DirectionalLight(WHITE, 2); private readonly fill = new DirectionalLight(MOON, 1); private readonly rim = new DirectionalLight(CORONA, 2); private readonly sky = new HemisphereLight(WHITE, WHITE, 0.8);
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: Settings | null = null; private awake = true; private w = 0; private h = 0; private last = 0; private job = 0; private air: Air | null = null; private bent = NaN; private readonly at = { x: 0, y: 0, shown: false }; private readonly p = new Vector3(); private day = 1; private dawn = 0; private gloom = 0; private lit = 0; private calm = 0;

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; this.awake = this.own; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.background = new Color('#120C2A'); this.scene.add(this.glow, this.key, this.key.target, this.fill, this.fill.target, this.rim, this.rim.target, this.sky);
    // hero and mount alone throw a shadow, on each other
    const k = this.key; k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.bias = -0.0006; k.shadow.normalBias = 0.03; k.shadow.radius = 3; Object.assign(k.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 30 });
    canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = CustomToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  /** The renderer is ours from now on / belongs to the others again, exactly as they left it. */
  wake() { this.was ??= settings(this.renderer); this.awake = true; this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!this.own) this.awake = false; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.outputColorSpace = w.output; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; this.onRestored(); };
  /** Light from around, for metal: drawn once. */
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  /** Loads everything once; a second call only changes rewards and hand, and starts the picture afresh. */
  async load(o: { rewards: string[]; hand: 'left' | 'right'; onProgress?: (share: number) => void }): Promise<void> {
    const job = ++this.job; let done = 0, fresh = false; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 5 * 0.7); return x; }); o.onProgress?.(0);
    if (!this.dragon) {
      const l = this.lights, [place, mount, hero, dragon, flock] = await Promise.all([step(makePlace(l)), step(makeMount()), step(makeRider()), step(makeDragon(l)), step(makeFlock(l))]); if (job !== this.job) { for (const x of [place, mount, hero, dragon, flock]) scrap(x.root); return; } fresh = true;
      const beam = makeBeam(l), foes = makeFoes(l), V3 = () => new Vector3(); Object.assign(this, { mount, hero, dragon });
      this.air = { stage: this.staging, camera: this.view.camera, lights: l, t: 0, hero: { feet: V3(), chest: V3(), hilt: V3(), tip: V3() }, dragon: { mouth: V3(), head: V3(), chest: V3(), eyeR: V3(), eyeL: V3(), eyes: 1, shown: false, patch: (i, p) => dragon.patch(i, p) }, dishes: [], beam: { p: [V3(), V3(), V3(), V3(), V3(), V3()], n: 0, k: 0, end: V3() }, sparks: this.sparks, flash: 0, shake: (k) => this.view.shake(k) };
      // in this order: whoever reads a place comes after the one who writes it
      this.parts = [['place', place], ['dragon', dragon], ['beam', beam], ['foes', foes], ['flock', flock]]; for (const x of [mount, hero, ...this.parts.map((q) => q[1])]) this.scene.add(x.root); this.scene.add(this.sparks.mesh); this.grade.coat(hero.root);
    }
    const hero = this.hero!; safely('hero', () => { hero.wear(o.rewards); hero.hand(o.hand); }); this.reset(); if (fresh) await this.warm(job, o.onProgress); if (job !== this.job) return; this.last = 0; o.onProgress?.(1);
  }
  /** Every shader, buffer and texture now, also of what is not seen yet: nothing stutters when it is shown for the first time. Drawn into two points of the canvas, so nobody sees it. */
  private async warm(job: number, tell?: (share: number) => void) {
    const gl = this.renderer, borrowed = !this.awake; if (borrowed) this.wake(); const free: Object3D[] = [], hidden: Object3D[] = []; for (const [, p] of this.parts) p.warm?.(true);
    const back = () => { for (const x of free) x.frustumCulled = true; for (const x of hidden) x.visible = false; free.length = hidden.length = 0; };
    // a fight that never was: each act for a moment, played by itself
    const fights = ([0, 1, 2, 3] as Act[]).map((act) => { const f = new Rules({ seed: 3, act }), b = new EclipseBot({ seed: 3, skill: GOOD }); let now = 1e6; f.start(now); return (n: number) => { for (let i = 0; i < n; i++) { now += 1000 / 30; for (const x of b.poll(now, f.view)) f.push(x); f.tick(now); } return f; }; });
    try {
      gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2); this.step(fights[1](1).view, [], 0.03); this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } if (!x.visible && !(x as Light).isLight && !x.layers.isEnabled(1)) { x.visible = true; hidden.push(x); } });
      await Promise.race([gl.compileAsync(this.scene, this.view.camera).catch((e) => console.error('eclipsa stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; safely('first picture', () => gl.render(this.scene, this.view.camera)); back(); tell?.(0.85);
      for (const [c, n, every] of [[0, 12, 60], [1, 10, 50], [2, 10, 60], [3, 14, 50]] as const) { this.reset(); for (let i = 0; i < n; i++) { const f = fights[c](every); this.step(f.view, f.drain(), 0.03); safely('first pictures', () => gl.render(this.scene, this.view.camera)); if (i % 6 === 0) await new Promise((r) => setTimeout(r, 0)); if (job !== this.job) return; } tell?.(0.85 + 0.035 * (c + 1)); }
    } finally { back(); for (const [, p] of this.parts) p.warm?.(false); gl.setScissorTest(false); this.reset(); if (borrowed) this.sleep(); }
  }
  /** A new fight: nothing is left of the last one. */
  reset() { this.view.snap(); this.staging.reset(); this.bent = NaN; this.sparks.clear(); this.grade.reset(); this.mount?.reset(); this.hero?.reset(); for (const [n, p] of this.parts) safely(n, () => p.reset()); }

  /** One picture. dt: real seconds since the last one. */
  render(v: EclipseView, events: readonly EclipseEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  /** Moves everything without drawing (for pictures of a given moment). */
  step(v: EclipseView, events: readonly EclipseEvent[], dt: number) {
    const { mount, hero, air, lights: l } = this; if (!mount || !hero || !air) return; dt = v.state === 'paused' ? 0 : clamp(dt, 0, 0.1);
    for (const e of events) if (e.type === 'retry') this.reset();
    // the clock of the picture: that of the rules, but in a hit-stop it still creeps, so that light burns on
    const quick = Number.isNaN(this.bent), gone = quick || v.time < this.bent ? dt : v.time - this.bent; this.bent = v.time; const step = dt ? clamp(Math.max(gone, dt * (v.state === 'won' || v.state === 'lost' ? 1 : 0.18)), 0, 0.1) : 0; air.t += step; this.time.value = air.t; air.flash = damp(air.flash, 0, 5, dt);
    // ── the hour: the light of everything
    const D = (a: number, b: number, r: number) => quick ? b : damp(a, b, r, step), end = v.act === 3 && (v.dragon.mood === 'friend' || v.state === 'won'); this.day = D(this.day, clamp(1 - v.eclipse), 9); this.dawn = end ? 1 : 0; this.gloom = D(this.gloom, clamp(v.gloom), 5); this.lit = D(this.lit, v.dragon.lit, 2.5); l.mix(this.day, this.dawn, this.gloom);
    // a true rest: the corona swells and grains of its gold drift by, nothing else happens
    this.calm = D(this.calm, v.rest != null && v.state === 'play' ? 1 : 0, 2.2); if (this.calm > 0.01) { l.u.uSunC.value.multiplyScalar(1 + 0.45 * this.calm); if (step > 0 && Math.random() < step * 30 * this.calm) this.sparks.one(rnd(-14, 14), rnd(-8, 4), rnd(4, 18), rnd(-0.3, 0.3), rnd(0.5, 1.2), 0, rnd(1.8, 3.2), HUE.gold, rnd(0.05, 0.11), 0, 3, 0); }
    this.staging.update(v, step); l.u.uRise.value = this.staging.rise; l.u.uStep.value = this.staging.step; l.u.uT.value = air.t; l.u.uLit.value = this.lit; l.u.uOrbit.value = v.orbit * Math.PI / 180; l.u.uHeight.value = v.height; l.u.uFlash.value = air.flash;
    safely('camera', () => this.view.update(v, events, dt)); safely('mount', () => { for (const e of events) mount.onEvent(e); mount.update(v, air, step); }); safely('hero', () => { for (const e of events) hero.onEvent(e); hero.update(v, air, step, mount.deck); });
    for (const [n, p] of this.parts) safely(n, () => { for (const e of events) p.onEvent?.(e, v, air); p.update(v, air, step); });
    this.shed(air, hero); this.sparks.flush(); this.screen(this.p.copy(hero.chest).setY(hero.chest.y + 0.3), this.at); this.spots.hero.x = this.at.x; this.spots.hero.y = this.at.y; const s = this.spots.speaker; s.shown = false; if (air.dragon.shown) { this.p.copy(air.dragon.head).y += 1.2; this.screen(this.p, s); }
  }
  /** Light on the figures: a cool moonlike one from the front, the corona from behind, more of both by day. */
  private shed(a: Air, hero: Rider) {
    const l = this.lights.u, d = this.day, dim = 1 - 0.88 * this.gloom, more = this.bright ? 1.2 : 1, x = hero.chest.x, y = hero.chest.y; this.key.target.position.set(x, y, HERO_Z); this.key.position.set(x - 9, y + 10, HERO_Z + 4); this.key.color.copy(MOON).lerp(l.uSunC.value, 0.75 * d).lerp(WHITE, 0.35); this.key.intensity = (2.3 + 1.3 * d) * dim * more;
    this.fill.target.position.set(0, 0, 0); this.fill.position.set(7, -3, 14); this.fill.color.copy(MOON).lerp(WHITE, 0.3 + 0.5 * d); this.fill.intensity = (0.75 + 0.7 * d) * dim * more; this.rim.target.position.set(0, 0, 0); this.rim.position.set(5, 9, -14); this.rim.color.copy(l.uSunC.value); this.rim.intensity = (2.6 + 1.2 * d) * dim; this.sky.color.copy(l.uSkyC.value).lerp(WHITE, 0.2); this.sky.groundColor.copy(l.uCloudD.value); this.sky.intensity = (0.95 + 0.4 * d) * (1 - 0.3 * this.gloom); this.scene.environmentIntensity = ENV * (0.75 + 0.5 * d) * dim;
    feel.uHilt.value.copy(hero.hilt); feel.uTip.value.copy(hero.tip); feel.uBladeK.value = clamp(hero.blaze, 0, 1.6); this.glow.color.copy(ICE); this.glow.position.copy(hero.tip); this.glow.position.z += 0.35; this.glow.intensity = 3.2 * hero.blaze; this.renderer.toneMappingExposure = EXPOSURE * (1 - 0.25 * a.flash);
  }
  /** Proof that rules and picture agree: how far (in units of the plate) and by how many degrees what is drawn is away from what the rules say. */
  check(v: EclipseView) {
    const C = this.view.camera, p = this.p, on = (q: Vector3) => { V.copy(q).project(C); return { x: V.x * HALF_W * C.aspect * 9 / 16, y: V.y * HALF_H }; }, a = this.air!, deg = (p0: { x: number; y: number }, p1: { x: number; y: number }) => Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180 / Math.PI; let plate = 0; for (const [x, y] of [[-15, -8], [15, 8], [0, 0], [9, -4], [-7, 6]]) { const s = on(p.set(x, y, PLATE)); plate = Math.max(plate, Math.hypot(s.x - x, s.y - y)); }
    const patches = v.patches.map((q, i) => { const s = on(a.dragon.patch(i, p)); return [q.name, +Math.hypot(s.x - q.x, s.y - q.y).toFixed(2)]; }), b = a.beam;
    return { plate, rules: v.beam.degrees, sword: deg(on(a.hero.hilt), on(a.hero.tip)), beam: b.n > 1 && b.p[0].distanceTo(b.p[1]) > 0.1 ? deg(on(b.p[0]), on(b.p[1])) : null, end: b.n > 1 ? (() => { const s = on(b.p[b.n - 1]), e = v.beam.path[v.beam.path.length - 1]; return +Math.hypot(s.x - e.x, s.y - e.y).toFixed(2); })() : null, patches };
  }
  draw() {
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size();       // wipes the canvas, so just before drawing
    const now = performance.now(), gap = now - this.last; this.last = now; this.gpu.begin(); this.renderer.render(this.scene, this.view.camera); this.gpu.end();
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8); if (gap < 250) this.quality.frame(ms);
  }
  aside(on: boolean) { this.view.aside(on); }
  /** Where a point of the plate is seen, CSS px of the window. */
  onPlate(x: number, y: number, out: { x: number; y: number }) { const b = this.canvas.getBoundingClientRect(); this.screen(this.p.set(x, y, PLATE), this.at); out.x = b.left + this.at.x; out.y = b.top + this.at.y; return out; }
  screen(p: Vector3, out: { x: number; y: number; shown: boolean }) { V.copy(p).project(this.view.camera); out.x = (V.x * 0.5 + 0.5) * this.w; out.y = (0.5 - V.y * 0.5) * this.h; out.shown = V.z < 1 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1; }
  get cost() { return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, gpu: this.gpu.ms, ratio: this.quality.ratio }; }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.view.resize(w, h); if (this.awake) this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
  dispose() {
    this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored); for (const o of [this.mount?.root, this.hero?.root, ...this.parts.map((q) => q[1].root), this.sparks.mesh]) if (o) { o.removeFromParent(); scrap(o); }
    this.mount = this.hero = this.dragon = null; this.parts = []; scrap(this.grade.corners); this.env?.dispose(); this.gpu.dispose(); if (this.own) this.renderer.dispose(); else this.sleep();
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`eclipsa stage: ${what}`, e); } } }
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }
