/**
 * The picture of the flight: renderer, camera, world, figures and effects behind one door. Sibling of src/pod/view/stage.ts, same outside:
 *   const show = new FlightShow(canvas); await show.load({ rewards, hand, onProgress });      // or with the WebGLRenderer of another game: then wake() before the first picture and sleep() after the last
 *   each picture:  show.render(flight.view, flight.drain(), dt);          // dt: real seconds; slow motion comes from view.time and view.pace
 * Everything is a Part (part.ts) and moves by the clock of the picture (`air.t`), which follows the bent time of the rules but never quite stands still in a hit-stop. What a part throws is reported once and never stops the picture.
 */
import { AdditiveBlending, Color, CustomToneMapping, Fog, PCFShadowMap, PMREMGenerator, PointLight, Scene, Vector3, WebGLRenderer, type Light, type Material, type Mesh, type Object3D, type ShaderMaterial, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { feel } from '../../pod/art/town-look.ts';
import { Grade, GRADE } from '../../pod/view/grade.ts';
import { clamp, damp } from '../../comun/fx/glsl.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import { Quality } from '../../joc/view/stage.ts';
import { FlightBot, GOOD } from '../bot.ts';
import { Flight } from '../sim.ts';
import type { Chapter, FlightEvent, FlightPicture, FlightView } from '../types.ts';
import { Blocks } from '../art/blocks.ts';
import { makeDragon, type GreatDragon } from '../art/dragon.ts';
import { makeFlock, type Flock } from '../art/flock.ts';
import { makeRider, type Rider } from '../art/hero.ts';
import { makeMount, type Mount } from '../art/mount.ts';
import { makeSun } from '../art/sun.ts';
import { makePit, type Pit } from '../art/pit.ts';
import { makeWorld, type World } from '../art/world.ts';
import { makeShaft, type Shaft } from '../art/shaft.ts';
import { FlightCamera } from './camera.ts';
import { Fx } from './fx.ts';
import type { Air, Part } from './part.ts';

const EXPOSURE = 1.05, ENV = 0.5, DUSK = 0.075;
export class FlightShow implements FlightPicture {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new FlightCamera(); readonly spots = { hero: { x: 0, y: 0 }, speaker: { x: 0, y: 0, shown: false }, /** the sun, where the jaws close */ sun: { x: 0, y: 0, shown: false } };
  world: World | null = null; blocks: Blocks | null = null; mount: Mount | null = null; hero: Rider | null = null; dragon: GreatDragon | null = null; flock: Flock | null = null; pit: Pit | null = null; shaft: Shaft | null = null; fx: Fx | null = null; private parts: [string, Part][] = [];
  /** The graphics card dropped the page: the game should wait / it is back. */ onLost: () => void = () => {}; onRestored: () => void = () => {};
  private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private readonly glow = new PointLight('#8FF4FF', 1.6, 5, 1.8); private readonly grade = new Grade(this.scene); private readonly time = { value: 0 }; private readonly sparks = new Sparks(this.time, 900);
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: Settings | null = null; private awake = true; private w = 0; private h = 0; private last = 0; private job = 0; private readonly dim = { value: 1 }; /** the same for the tower alone */ private readonly night = { value: 1 }; private focus = 0; private lit = false; private air: Air | null = null; private bent = NaN; private readonly at = { x: 0, y: 0, shown: false }; /** before a great light a moment of dusk: what waits, seconds of it left, seconds since the last one */ private readonly dusk = { flash: 0, left: 0, since: 9 }; private readonly p = new Vector3();

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; this.awake = this.own; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = ENV; this.scene.background = new Color('#6A4A80'); this.scene.fog = new Fog('#6A4A80', 60, 300); this.scene.add(this.glow);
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
    if (!this.world) {
      const [world, mount, hero, dragon, flock] = await Promise.all([step(makeWorld()), step(makeMount()), step(makeRider()), step(makeDragon()), step(makeFlock())]); if (job !== this.job) { for (const x of [world, mount, hero, dragon, flock]) scrap(x.root); return; } fresh = true;
      const s = world.s, blocks = new Blocks(s), pit = makePit(s), fx = new Fx(s), shaft = makeShaft(s); Object.assign(this, { world, mount, hero, dragon, flock, blocks, pit, shaft, fx });
      this.air = { camera: this.view.camera, s, t: 0, hero: { feet: new Vector3(), chest: new Vector3(), hilt: new Vector3(), tip: new Vector3() }, dragon: { mouth: new Vector3(), chest: new Vector3(), head: new Vector3(), shown: false }, sun: { at: new Vector3(), r: 1, on: 0 }, way: { turn: 0, out: 0 }, sparks: this.sparks, flash: 0, shake: (k) => this.view.shake(k) };
      this.parts = [['sun', makeSun()], ['dragon', dragon], ['blocks', blocks], ['flock', flock], ['pit', pit], ['shaft', shaft], ['fx', fx]]; for (const x of [world, mount, hero, ...this.parts.map((q) => q[1])]) this.scene.add(x.root); this.scene.add(this.sparks.mesh);
      this.dimmed(world.root); this.dimmed(blocks.root); this.dimmed(pit.root); this.dimmed(shaft.root, this.night); this.dimmed(flock.root); this.grade.take(world.root); this.grade.coat(hero.root); this.slim(hero.root); this.scene.background = world.haze; this.scene.fog = new Fog(world.haze, world.fog.near, world.fog.far); world.bright = this.lit;
    }
    const hero = this.hero!; safely('hero', () => { hero.wear(o.rewards); hero.hand(o.hand); }); this.reset(); if (fresh) await this.warm(job, o.onProgress); if (job !== this.job) return; this.last = 0; o.onProgress?.(1);
  }
  /** Every shader, buffer and texture now, also of what is not seen yet: nothing stutters when it is shown for the first time. Drawn into two points of the canvas, so nobody sees it. */
  private async warm(job: number, tell?: (share: number) => void) {
    const gl = this.renderer, borrowed = !this.awake; if (borrowed) this.wake(); const free: Object3D[] = [], hidden: Object3D[] = []; for (const [, p] of this.parts) p.warm?.(true);
    const back = () => { for (const x of free) x.frustumCulled = true; for (const x of hidden) x.visible = false; free.length = hidden.length = 0; };
    // a flight that never was: each chapter for a moment, its end, its scenes, played by the bot
    const flights = ([0, 1, 2] as Chapter[]).map((chapter) => { const f = new Flight({ seed: 3, chapter }), b = new FlightBot({ seed: 3, skill: GOOD }); let now = 1e6; f.start(now); return (n: number) => { for (let i = 0; i < n; i++) { now += 1000 / 30; for (const x of b.poll(now, f.view)) f.push(x); f.tick(now); } return f; }; });
    try {
      gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2); this.step(flights[1](1).view, [], 0.03); const show = () => this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } if (!x.visible && !(x as Light).isLight && !x.layers.isEnabled(1)) { x.visible = true; hidden.push(x); } }); show();
      await Promise.race([gl.compileAsync(this.scene, this.view.camera).catch((e) => console.error('zbor stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; safely('first picture', () => gl.render(this.scene, this.view.camera)); back(); tell?.(0.85);
      for (const [c, n, every] of [[0, 14, 30], [1, 26, 24], [2, 16, 24]] as const) { this.reset(); for (let i = 0; i < n; i++) { const f = flights[c](every); this.step(f.view, f.drain(), 0.03); safely('first pictures', () => gl.render(this.scene, this.view.camera)); if (i % 6 === 0) await new Promise((r) => setTimeout(r, 0)); if (job !== this.job) return; } tell?.(0.85 + 0.05 * (c + 1)); }
    } finally { back(); for (const [, p] of this.parts) p.warm?.(false); gl.setScissorTest(false); this.reset(); if (borrowed) this.sleep(); }
  }
  /** What paints itself knows nothing of the exposure: it gets the same factor and curve, so that the whole world can step back behind a great light. */
  private dimmed(root: Object3D, by = this.dim) {
    root.traverse((o) => { for (const m of (o as Mesh).material ? [(o as Mesh).material].flat() as ShaderMaterial[] : []) this.dimOne(m, by); }); const b = root === this.blocks?.root ? this.blocks : null; if (b) for (const m of b.materials) this.dimOne(m, by);
  }
  private dimOne(m: ShaderMaterial, by: { value: number }) { if (!m.isShaderMaterial || m.uniforms.worldDim || !m.fragmentShader.includes('#include <colorspace_fragment>') || m.fragmentShader.includes('<tonemapping_fragment>')) return; m.uniforms.worldDim = by; const light = m.blending === AdditiveBlending; m.fragmentShader = `uniform float worldDim;${light ? '' : GRADE}\n${m.fragmentShader.replaceAll('#include <colorspace_fragment>', `gl_FragColor.rgb = ${light ? 'gl_FragColor.rgb' : 'roadGrade(gl_FragColor.rgb)'} * worldDim;\n#include <colorspace_fragment>`)}`; m.needsUpdate = true; }
  /** The sword that is full of light: its core grows, its halo hardly. */
  private slim(root: Object3D) { root.traverse((o) => { for (const m of (o as Mesh).material ? [(o as Mesh).material].flat() as ShaderMaterial[] : []) { const old = 'd = length(vec2(x, y)) / wide;'; if (!m.isShaderMaterial || !m.uniforms.wide || !m.fragmentShader.includes(old)) continue; m.fragmentShader = m.fragmentShader.replace(old, 'd = length(vec2(x, y)) / mix(1., wide, .2) * mix(1., 1.35, clamp((wide - 1.) * 3., 0., 1.));'); m.needsUpdate = true; } }); }
  /** Menu picture: every light of the city is on. */
  get bright() { return this.lit; } set bright(on: boolean) { this.lit = on; if (this.world) this.world.bright = on; }
  /** A new flight: nothing is left of the last one. */
  reset() { this.view.snap(); this.bent = NaN; this.dim.value = this.night.value = 1; this.focus = 0; this.dusk.flash = 0; this.dusk.since = 9; this.sparks.clear(); this.grade.reset(); this.world?.reset(); this.mount?.reset(); this.hero?.reset(); for (const [n, p] of this.parts) safely(n, () => p.reset()); }

  /** One picture. dt: real seconds since the last one. */
  render(v: FlightView, events: readonly FlightEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  /** Moves everything without drawing (for pictures of a given moment). */
  step(v: FlightView, events: readonly FlightEvent[], dt: number) {
    const { world, mount, hero, air, pit, shaft, fx } = this; if (!world || !mount || !hero || !air || !pit || !shaft || !fx) return; dt = v.state === 'paused' ? 0 : clamp(dt, 0, 0.1);
    for (const e of events) if (e.type === 'retry') this.reset();
    // the clock of the picture: that of the rules, but in a hit-stop it still creeps, so that light burns on
    const gone = Number.isNaN(this.bent) || v.time < this.bent ? dt : v.time - this.bent; this.bent = v.time; const step = dt ? clamp(Math.max(gone, dt * (v.state === 'won' ? 1 : 0.18)), 0, 0.1) : 0; air.t += step; this.time.value = air.t; air.flash = damp(air.flash, 0, 5, dt); const before = air.flash;
    safely('mount', () => { for (const e of events) mount.onEvent(e); mount.update(v, air, step); }); safely('hero', () => { for (const e of events) hero.onEvent(e); hero.update(v, air, step, mount.deck); }); safely('camera', () => this.view.update(v, events, dt)); air.way.turn = this.view.turn; air.way.out = this.view.out;
    shaft.force = pit.shown; world.down = pit.shown || v.chapter === 2; world.tip = pit.tip; world.end = air.way.turn > 0.5; safely('world', () => world.update(v, this.view.camera, step)); for (const [n, p] of this.parts) safely(n, () => { for (const e of events) p.onEvent?.(e, v, air); p.update(v, air, step); });
    // a great light comes after a breath of dusk, and never more than three in a second
    const q = this.dusk; q.since += dt; if (air.flash - before > 0.35) { if (q.since < 0.34) air.flash = Math.max(before, 0.25); else { q.flash = air.flash; q.left = DUSK; q.since = 0; air.flash = before; } } if (q.flash) { q.left -= dt; if (q.left <= 0) { air.flash = q.flash; q.flash = 0; } }
    this.dim.value = damp(this.dim.value, q.flash ? 0.58 : 1 - 0.35 * clamp(air.flash), q.flash ? 45 : 20, Math.max(dt, 1e-4)); this.renderer.toneMappingExposure = EXPOSURE * this.dim.value; /* while he grabs at the sun the tower steps back into dusk: only they two are bright */ this.focus = damp(this.focus, v.dragon.act === 'gulp' || v.dragon.act === 'swallowed' ? 1 : 0, v.gulp ? 7 : 4, dt); this.night.value = this.dim.value * (1 - 0.5 * this.focus); this.sparks.flush(); feel.uHilt.value.copy(hero.hilt); feel.uTip.value.copy(hero.tip); feel.uBladeK.value = clamp(hero.blaze, 0, 1.6); this.glow.position.copy(hero.hilt).lerp(hero.tip, 0.5); this.glow.intensity = 1.5 * hero.blaze;
    this.screen(this.p.copy(hero.chest).setY(hero.chest.y + 0.3), this.at); this.spots.hero.x = this.at.x; this.spots.hero.y = this.at.y; const s = this.spots.speaker; s.shown = false; if (air.dragon.shown) { this.p.copy(air.dragon.head).y += 0.6; this.screen(this.p, s); } this.screen(air.sun.at, this.spots.sun);
  }
  draw() {
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size();       // wipes the canvas, so just before drawing
    const now = performance.now(), gap = now - this.last; this.last = now; this.gpu.begin(); this.renderer.render(this.scene, this.view.camera); this.gpu.end();
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8); if (gap < 250) this.quality.frame(ms);
  }
  aside(on: boolean) { this.view.aside(on); }
  screen(p: Vector3, out: { x: number; y: number; shown: boolean }) { V.copy(p).project(this.view.camera); out.x = (V.x * 0.5 + 0.5) * this.w; out.y = (0.5 - V.y * 0.5) * this.h; out.shown = V.z < 1 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1; }
  get cost() { return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, gpu: this.gpu.ms, ratio: this.quality.ratio }; }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.view.resize(w, h); if (this.awake) this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
  dispose() {
    this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored); for (const o of [this.world?.root, this.mount?.root, this.hero?.root, ...this.parts.map((q) => q[1].root), this.sparks.mesh]) if (o) { o.removeFromParent(); scrap(o); }
    this.world = this.mount = this.hero = this.dragon = this.flock = this.blocks = this.pit = this.shaft = this.fx = null; this.parts = []; scrap(this.grade.corners); this.env?.dispose(); this.gpu.dispose(); if (this.own) this.renderer.dispose(); else this.sleep();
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`zbor stage: ${what}`, e); } } }
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }
