/**
 * The picture of the dance: renderer, camera, bridge, dancers and effects behind one door. Sibling of src/zbor/view/stage.ts, same outside:
 *   const show = new DanceShow(canvas); await show.load({ rewards, hand, onProgress });      // or with the WebGLRenderer of another game: then wake() before the first picture and sleep() after the last
 *   each picture:  show.render(dance.view, dance.drain(), dt);
 * The hour of the day grows with the parts: sunset, dusk, night; STAI takes all light away but his eyes and the sword.
 */
import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, HemisphereLight, Mesh, PCFShadowMap, PlaneGeometry, PMREMGenerator, PointLight, Scene, ShaderMaterial, Vector3, WebGLRenderer, type Light, type Material, type Object3D, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import { Quality } from '../../joc/view/stage.ts';
import { makeBeetle, type DancerBeetle } from '../art/beetle.ts';
import { makeBridge, type Bridge } from '../art/bridge.ts';
import { Folk } from '../art/folk.ts';
import { makeDancer, type Dancer } from '../art/hero.ts';
import { Garland } from '../art/lamps.ts';
import { air, PLACE, zOf } from '../art/look.ts';
import { makeSky, type Sky } from '../art/sky.ts';
import { DanceBot } from '../bot.ts';
import { Dance } from '../sim.ts';
import type { DanceEvent, DanceView, Part } from '../types.ts';
import { DanceCamera } from './camera.ts';
import { Fx } from './fx.ts';

const EXPOSURE = 1.02, ENV = 0.42;
/** [sun colour, strength, sky light, ground light, strength, haze, rim] at sunset, at night, in STAI. */
const hour = (sun: string, power: number, sky: string, ground: string, fill: number, haze: string, rim: string) => ({ sun: new Color(sun), power, sky: new Color(sky), ground: new Color(ground), fill, haze: new Color(haze), rim: new Color(rim) });
const SUNSET = hour('#FFA868', 4.0, '#B79AE6', '#8A5464', 1.45, '#B87A98', '#FFA860'), NIGHT = hour('#8FA8FF', 1.05, '#5C6CC8', '#4A3A5C', 1.15, '#27305E', '#7FB4FF'), HUSH = hour('#5C94FF', 1.25, '#2F6BE0', '#14307A', 0.95, '#1C4180', '#5FB0FF');
export class DanceShow {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view: DanceCamera; readonly spots = { hero: { x: 0, y: 0, shown: true }, speaker: { x: 0, y: 0, shown: false } };
  bridge: Bridge | null = null; sky: Sky | null = null; hero: Dancer | null = null; beetle: DancerBeetle | null = null; garland: Garland | null = null; folk: Folk | null = null; fx: Fx | null = null;
  /** Behind the cards: both only rock. */ resting = true;
  /** The graphics card dropped the page: the game should wait / it is back. */ onLost: () => void = () => {}; onRestored: () => void = () => {};
  private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private readonly time = { value: 0 }; private readonly sparks = new Sparks(this.time, 700);
  private readonly sun = new DirectionalLight('#fff', 3); private readonly fill = new HemisphereLight('#fff', '#444', 1); private readonly blade = new PointLight('#8FF4FF', 2, 7, 1.7); private readonly eyes = new PointLight('#FFE9B0', 0, 14, 1.4); private readonly warm = new PointLight('#FFAA50', 0, 11, 1.5); private readonly corners: Mesh;
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: Settings | null = null; private awake = true; private w = 0; private h = 0; private last = 0; private job = 0; private t = 0; private z = NaN; /** he who is pushed goes first, the other comes after */ private his = NaN; private way = 1; private wasPos = 0; private fell = -1; private lights = 0; private readonly mix = hour('#fff', 1, '#fff', '#fff', 1, '#fff', '#fff'); private readonly p = new Vector3();

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; this.view = new DanceCamera(canvas); this.awake = this.own; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = ENV; this.scene.background = new Color('#3a2a58'); this.scene.fog = new Fog('#B87A98', 34, 150);
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(1536, 1536); const c = s.shadow.camera; c.left = -9; c.right = 9; c.top = 9; c.bottom = -9; c.near = 4; c.far = 50; s.shadow.bias = -0.0006; s.shadow.normalBias = 0.035; this.scene.add(s, s.target, this.fill, this.blade, this.eyes, this.warm, this.sparks.mesh);
    this.corners = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { uHush: air.hush }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 q; uniform float uHush; void main() { float r = dot(q * vec2(.72, .78), q * vec2(.72, .78)); gl_FragColor = vec4(mix(vec3(.10, .03, .12), vec3(.0, .01, .05), uHush), smoothstep(.35, 1.35, r) * mix(.42, .85, uHush)); }' })); this.corners.frustumCulled = false; this.corners.renderOrder = 50; this.scene.add(this.corners);
    canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  /** The renderer is ours from now on / belongs to the others again, exactly as they left it. */
  wake() { this.was ??= settings(this.renderer); this.awake = true; this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!this.own) this.awake = false; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.outputColorSpace = w.output; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; this.onRestored(); };
  /** Light from around, for metal: drawn once. */
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  /** Loads everything once; a second call only changes rewards and hand, and starts the picture afresh. */
  async load(o: { rewards: string[]; hand: 'left' | 'right'; onProgress?: (share: number) => void }): Promise<void> {
    const job = ++this.job; let done = 0, fresh = false; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 3 * 0.7); return x; }); o.onProgress?.(0);
    if (!this.hero) {
      const [sky, hero, beetle] = await Promise.all([step(makeSky()), step(makeDancer()), step(makeBeetle())]); if (job !== this.job) { for (const x of [sky, hero, beetle]) scrap(x.root); return; } fresh = true;
      const bridge = makeBridge(), garland = new Garland(), folk = new Folk(), fx = new Fx(this.time, this.sparks); Object.assign(this, { sky, hero, beetle, bridge, garland, folk, fx }); this.scene.add(sky.root, bridge.root, hero.root, beetle.root, garland.root, folk.mesh, fx.root);
    }
    safely('hero', () => { this.hero!.wear(o.rewards); this.hero!.hand(o.hand); }); this.reset(); if (fresh) await this.prewarm(job, o.onProgress); if (job !== this.job) return; this.last = 0; o.onProgress?.(1);
  }
  /** Every shader, buffer and texture now, also of what is not seen yet. Drawn into two points of the canvas, so nobody sees it. */
  private async prewarm(job: number, tell?: (share: number) => void) {
    const gl = this.renderer, borrowed = !this.awake; if (borrowed) this.wake(); const hidden: Object3D[] = [], rest = this.resting; this.resting = false;
    try {
      gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2); const parts = ([0, 2] as Part[]).map((part) => { const d = new Dance({ seed: 3, part }), b = new DanceBot({ seed: 3 }); let now = 1e6; d.start(now); return () => { for (let i = 0; i < 24; i++) { now += 1000 / 30; for (const x of b.poll(now, d.view)) d.push(x); d.tick(now); } return d; }; });
      { const d = parts[0](); this.step(d.view, d.drain(), 0.03); } this.scene.traverse((x) => { if (!x.visible && !(x as Light).isLight && !(x as Mesh).isMesh) return; if (!x.visible && (x as Mesh).isMesh && !x.parent?.userData.piece && !(x.parent && x.parent !== this.fx?.root && x.parent !== this.scene)) { x.visible = true; hidden.push(x); } });
      await Promise.race([gl.compileAsync(this.scene, this.view.camera).catch((e) => console.error('dans stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; safely('first picture', () => gl.render(this.scene, this.view.camera)); for (const x of hidden) x.visible = false; hidden.length = 0; tell?.(0.85);
      for (const go of parts) { this.reset(); for (let i = 0; i < 12; i++) { const d = go(); this.step(d.view, d.drain(), 0.03); safely('first pictures', () => gl.render(this.scene, this.view.camera)); if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0)); if (job !== this.job) return; } }
    } finally { for (const x of hidden) x.visible = false; gl.setScissorTest(false); this.resting = rest; this.reset(); if (borrowed) this.sleep(); }
  }
  /** Nothing is left of the last dance. */
  reset() { this.view.snap(); this.z = NaN; this.fell = -1; this.lights = 0; air.hush.value = 0; air.night.value = -1; this.sparks.clear(); this.hero?.reset(); this.beetle?.reset(); this.garland?.reset(); this.folk?.reset(); this.fx?.reset(); }

  /** One picture. dt: real seconds since the last one. */
  render(v: DanceView, events: readonly DanceEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  /** Moves everything without drawing (for pictures of a given moment). */
  step(v: DanceView, events: readonly DanceEvent[], dt: number) {
    const { hero, beetle, garland, folk, fx, sky } = this; if (!hero || !beetle || !garland || !folk || !fx || !sky) return; dt = v.state === 'paused' ? 0 : clamp(dt, 0, 0.1); const t = this.t += dt; this.time.value = air.time.value = t;
    for (const e of events) { if (e.type === 'fall') this.fell = 0; if (e.type === 'retry') { this.fell = -1; this.z = NaN; this.view.snap(); } } if (this.fell >= 0) this.fell += dt;
    const z = zOf(v.pos), first = Number.isNaN(this.z); if (first) this.z = this.his = z; else { const back = v.pos < this.wasPos ? -1 : v.pos > this.wasPos ? 1 : 0; if (back) this.way = back; this.z = damp(this.z, z, this.way > 0 ? 5 : 14, dt); this.his = damp(this.his, z, this.way > 0 ? 14 : 5, dt); } this.wasPos = v.pos; const his = this.his - PLACE.gap, s = v.seg, end = s.kind === 'outro' && s.part === 2 && s.len > 4 && !this.resting, D = (x: number, to: number, r: number) => (first ? to : damp(x, to, r, dt));
    // ── the hour, the silence, the lanterns
    const still = v.mood === 'still' ? 1 : v.mood === 'warn' ? 0.35 * ease(1 - (s.cut - v.beat)) : 0, night = v.part === 0 ? 0.0 : v.part === 1 ? 0.42 : 1; const was = air.night.value; air.night.value = was < 0 ? night : damp(was, night, 0.55, dt); air.hush.value = D(air.hush.value, still, v.mood === 'still' ? 22 : 7);
    const n = air.night.value, h = air.hush.value, m = this.mix, blend = (k: 'sun' | 'sky' | 'ground' | 'haze' | 'rim') => m[k].copy(SUNSET[k]).lerp(NIGHT[k], n).lerp(HUSH[k], h); blend('sun'); blend('sky'); blend('ground'); blend('haze'); blend('rim'); this.sun.color.copy(m.sun); this.sun.intensity = lerp(lerp(SUNSET.power, NIGHT.power, n), HUSH.power, h); this.fill.color.copy(m.sky); this.fill.groundColor.copy(m.ground); this.fill.intensity = lerp(lerp(SUNSET.fill, NIGHT.fill, n), HUSH.fill, h); this.scene.environmentIntensity = ENV * (1 - 0.55 * n) * (1 - 0.6 * h); const fog = this.scene.fog as Fog; fog.color.copy(m.haze); fog.near = lerp(34, 18, h); (this.scene.background as Color).copy(m.haze); air.rim.value.copy(m.rim).multiplyScalar(lerp(1, 0.7, n));
    this.lights = D(this.lights, end || v.state === 'won' && v.part === 2 ? 1 : 0.25 * n, end ? 0.7 : 1); air.glow.value = lerp(0.42, 1, n) + 0.35 * this.lights; air.mid.value = this.resting ? -99 : his + PLACE.gap * 0.5; air.pulse.value = Math.exp(-(v.beat % 1) * 5);
    this.sun.target.position.set(0, 0, this.z - 3.5); this.sun.position.copy(this.sun.target.position).add(this.p.set(9, 13, -9)); this.sun.target.updateMatrixWorld();
    // ── the dancers
    safely('beetle', () => { for (const e of events) beetle.onEvent(e, v); beetle.update(v, his, t, dt, this.resting); }); safely('hero', () => { for (const e of events) hero.onEvent(e, v); hero.update(v, this.z, t, dt); }); safely('garland', () => garland.update(v, his + 0.7, t, dt)); garland.root.visible = !end || v.beat - s.at < 4;
    safely('folk', () => folk.update(v.beat, end || (v.state === 'won' && v.part === 2) ? 1 : v.part === 2 && !this.resting ? 0.35 + 0.35 * clamp((v.pos - 0.4) / 0.4) : v.part === 1 && !this.resting ? 0.17 : 0, end || v.beetle.down || v.state === 'won' ? 1 : v.mood === 'still' ? 0 : 0.12, this.z, dt));
    safely('fx', () => { for (const e of events) fx.onEvent(e, v, beetle, hero, garland); fx.update(v, beetle, hero, dt, end); }); this.view.update(v, this.z, hero.feet.x, this.fell, fx.shake, t, dt); sky.update(t, 0, this.view.camera.position.z, this.lights); this.sparks.flush();
    this.blade.position.copy(hero.hilt).lerp(hero.tip, 0.5); this.blade.intensity = (1.6 + 3.4 * h) * hero.blaze; this.eyes.position.copy(beetle.head).addScaledVector(beetle.look, 2.6).setY(0.9); this.eyes.intensity = 9 * beetle.glare; this.warm.position.set(0, 3.4, this.z - 1.2); this.warm.intensity = (0.2 + 0.8 * n) * 17 * (1 - h) * (1 + 0.2 * air.pulse.value);
    this.screen(this.p.copy(hero.chest), this.spots.hero); this.p.copy(beetle.head); this.p.y += 0.7; this.screen(this.p, this.spots.speaker); if (end && beetle.root.position.z < his - 7) this.spots.speaker.shown = false;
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
  dispose() { this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored); scrap(this.scene); this.scene.clear(); this.hero = null; this.env?.dispose(); this.gpu.dispose(); if (this.own) this.renderer.dispose(); else this.sleep(); }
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`dans stage: ${what}`, e); } } }
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }
