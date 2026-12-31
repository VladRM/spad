/**
 * The picture of level 5: renderer, bridge and sky, dragon, his back, thieves, hero, fire, light behind one door. Same outside as src/manechin/view/stage.ts:
 *   const show = new DawnShow(canvas | WebGLRenderer of another game); await show.load({ rewards, hand, onProgress });  show.render(view, events, dt);
 * All moves by the clock of the picture, which follows the time of the rules but still creeps in a hit-stop.
 */
import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, Mesh, PCFShadowMap, PMREMGenerator, PointLight, Scene, Vector3, WebGLRenderer, type Light, type Material, type Object3D, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Quality } from '../../joc/view/stage.ts';
import type { RoadView } from '../../pod/types.ts';
import { Back, Balloon } from '../art/back.ts';
import { Dragon, ROAD_K } from '../art/dragon.ts';
import { Fire } from '../art/fire.ts';
import { Hero } from '../art/hero.ts';
import { Thieves } from '../art/thieves.ts';
import makeWorld, { type World } from '../art/world.ts';
import { DawnBot, GOOD } from '../bot.ts';
import { Dawn } from '../sim.ts';
import { TIME } from '../tuning.ts';
import type { DawnEvent, DawnView, Part, Side } from '../types.ts';
import { DawnCamera } from './camera.ts';
import { Fx } from './fx.ts';

export interface Spot { x: number; y: number; shown: boolean }
const EXPOSURE = 1.08;

export class DawnShow {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new DawnCamera(); readonly spots: { dragon: Spot } = { dragon: { x: 0, y: 0, shown: false } };
  hero: Hero | null = null; dragon: Dragon | null = null; world: World | null = null; back: Back | null = null; thieves: Thieves | null = null; fire: Fire | null = null; readonly balloon = new Balloon(); onLost: () => void = () => {}; readonly fx = new Fx(); readonly aim = new Vector3();
  private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: ReturnType<typeof settings> | null = null; private awake = true; private w = 0; private h = 0; private last = 0; private job = 0; private bent = NaN; private t = 0; private readonly p = new Vector3();
  private readonly glow = new PointLight('#8FF4FF', 1.6, 7, 1.7); private readonly heat = new PointLight('#FF8A2A', 0, 26, 1.5); private readonly key = new DirectionalLight('#FFD9A0', 1.6); private side: Side = 1; private readonly from = new Vector3(); private readonly road = { hero: { x: 0, y: 0, z: 0, yaw: 0, speed: 0 }, lamps: [], arenas: [-900, -900, -900], end: 1e6, part: 0, at: 'run', state: 'play', time: 0, things: [], stats: { seconds: 99 } } as unknown as RoadView;
  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; this.awake = this.own; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = 0.5; this.scene.background = new Color('#3A2A58');
    this.key.position.set(5, 9, -9); this.scene.add(this.balloon.root, this.glow, this.heat, this.key, this.fx.root);
    canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  wake() { this.was ??= settings(this.renderer); this.awake = true; this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!this.own) this.awake = false; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.outputColorSpace = w.output; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; };
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  async load(o: { rewards: string[]; hand: 'left' | 'right'; onProgress?: (share: number) => void }): Promise<void> {
    const job = ++this.job; let done = 0, fresh = false; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 5 * 0.7); return x; }); o.onProgress?.(0);
    if (!this.world) {
      const [world, dragon, hero, thieves] = await Promise.all([step(makeWorld()), step(Dragon.make()), step(Hero.make()), step(Thieves.make())]); if (job !== this.job) return; fresh = true; const back = new Back(), fire = new Fire(); step(Promise.resolve()); Object.assign(this, { world, hero, dragon, thieves, back, fire });
      this.scene.add(world.root, dragon.root, back.root, thieves.root, hero.rig.root, fire.root); this.scene.background = world.haze; this.scene.fog = new Fog(world.haze, world.fog.near, world.fog.far);
    }
    this.hero!.wear(o.rewards); this.hero!.hand(o.hand); this.reset(); if (fresh) await this.warm(job, o.onProgress); if (job !== this.job) return; this.last = 0; o.onProgress?.(1);
  }
  /** Every shader and buffer now, played by the bot into two points of the canvas: nothing stutters when it is seen for the first time. */
  private async warm(job: number, tell?: (share: number) => void) {
    const gl = this.renderer, borrowed = !this.awake; if (borrowed) this.wake(); const free: Object3D[] = [], hidden: Object3D[] = [], cam = this.view.camera, back = () => { for (const x of free) x.frustumCulled = true; for (const x of hidden) x.visible = false; free.length = hidden.length = 0; };
    try {
      gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2);
      for (const part of [0, 1, 2] as Part[]) {
        const g = new Dawn({ seed: 3, part }), b = new DawnBot({ seed: 3, skill: GOOD }); let now = 1e6; g.start(now); this.reset();
        for (let i = 0; i < 10; i++) {
          for (let j = 0; j < 40; j++) { now += 1000 / 30; for (const x of b.poll(now, g.view)) g.push(x); g.tick(now); } this.step(g.view, g.drain(), 0.03);
          if (i === 5) { this.fx.warm(); this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } if (!x.visible && !(x as Light).isLight) { x.visible = true; hidden.push(x); } }); await Promise.race([gl.compileAsync(this.scene, cam).catch((e) => console.error('zori stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; safely('first picture', () => gl.render(this.scene, cam)); back(); }
          safely('first pictures', () => gl.render(this.scene, cam)); if (i % 5 === 0) await new Promise((r) => setTimeout(r, 0)); if (job !== this.job) return;
        } tell?.(0.8 + 0.06 * (part + 1));
      }
    } finally { back(); gl.setScissorTest(false); this.reset(); if (borrowed) this.sleep(); }
  }
  reset() { this.view.snap(); this.bent = NaN; this.fx.clear(); this.dragon?.reset(); this.back?.reset(); this.balloon.reset(); this.thieves?.reset(); this.fire?.reset(); this.hero?.reset(); this.world?.reset(); }

  render(v: DawnView, events: readonly DawnEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  step(v: DawnView, events: readonly DawnEvent[], dt: number) {
    const { hero, dragon, world, back, thieves, fire, fx } = this; if (!hero || !dragon || !world || !back || !thieves || !fire) return; dt = v.state === 'paused' ? 0 : Math.min(0.1, Math.max(0, dt)); for (const e of events) if (e.type === 'retry') { fire.reset(); thieves.reset(); }
    const gone = Number.isNaN(this.bent) || v.time < this.bent ? dt : v.time - this.bent; this.bent = v.time; const step = dt ? Math.min(0.1, Math.max(gone, dt * (v.state === 'won' ? 1 : 0.06))) : 0; this.t += step; const t = this.t, on = v.part === 2, real = Math.max(step, dt * 0.5), cam = this.view.camera;
    safely('back', () => { back.update(v, t, step); dragon.seat.set(0, -(8 + 3.9) * ROAD_K - 0.6 + 0.1 * Math.sin(t * 1.3), back.end.z - 0.4 * ROAD_K); });
    safely('dragon', () => { for (const e of events) dragon.onEvent(e, v); dragon.update(v, t, step); this.balloon.update(!on, dragon.hook(this.p), t, step); });
    // what the blade should reach
    safely('aim', () => { const r = v.ride, th = on ? v.thieves.find((x) => x.act === 'hold' && x.left < 1.5) ?? v.thieves.at(-1) : undefined; if (v.scene === 'last' || v.scene === 'sun') this.aim.copy(back.last); else if (on) { if (th) { if (!r || r.struck < 0) Thieves.place(th, t, this.aim); this.side = th.side; } } else if (r ? r.struck < 0 : v.dragon.ask) dragon.plate(dragon.next, this.aim); });
    safely('hero', () => hero.update(v, this.aim, this.side, t, Math.max(step, v.ride ? dt : 0)));
    safely('thieves', () => thieves.update(v, hero.at, cam, t, step));
    safely('fire', () => { let from: Vector3 | null = null; if (on) from = this.from.set(-2.2, 4.4, 17); fire.update(v, dragon, hero.at, from, t, step); });
    safely('camera', () => { for (const e of events) this.view.onEvent(e, v); this.view.update(v, hero.at, t, real); });
    safely('fx', () => fx.update(v, events, hero, dragon, fire, this.aim, cam, Math.max(step, dt * 0.35), step, dt));
    safely('world', () => {
      const r = hero.rig, w = this.road; w.hero.x = 0; w.hero.y = 0; w.hero.z = 0; w.time = v.time; world.flying = on; if (on) world.fly = v.run * 2.2 + t * 7; world.mood = on ? 1 : v.part === 1 ? 1 : 0; world.dawn = v.scene === 'sun' && v.sceneSince > 0.5 || v.scene === 'friend' || v.state === 'won' && on; world.update(w, cam, step); world.root.rotation.z = -this.view.bank; world.root.position.y = on ? -3 : 0;
      this.p.lerpVectors(r.hilt, r.tip, 0.6); this.glow.position.copy(this.p); this.glow.intensity = 1.8 * fx.sword; const wave = fire.waveZ, ball = v.ball.act === 'fly' || v.ball.act === 'back'; if (on) { this.heat.position.copy(back.sun); this.heat.intensity = 30 + 30 * back.free; } else if (ball) { this.heat.position.copy(fire.ballAt); this.heat.intensity = 22; } else if (!Number.isNaN(wave)) { this.heat.position.set(0, 1.6, wave + 1); this.heat.intensity = v.ride ? 3 : 22; } else { dragon.mouth(this.heat.position); this.heat.intensity = 18 * Math.max(dragon.heat, dragon.breath * 1.6); }
      const f = this.scene.fog as Fog; f.near = world.fog.near; f.far = world.fog.far; void TIME;
    });
    this.renderer.toneMappingExposure = EXPOSURE * fx.light; dragon.head(this.p).y += 1.8; this.screen(this.p, this.spots.dragon);
  }
  draw() {
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size(); const now = performance.now(), gap = now - this.last; this.last = now; this.gpu.begin(); this.renderer.render(this.scene, this.view.camera); this.gpu.end();
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8); if (gap < 250) this.quality.frame(ms);
  }
  aside(on: boolean) { this.view.aside(on); }
  screen(p: Vector3, out: Spot) { V.copy(p).project(this.view.camera); out.x = (V.x * 0.5 + 0.5) * this.w; out.y = (0.5 - V.y * 0.5) * this.h; out.shown = V.z < 1 && Math.abs(V.x) < 1.1 && Math.abs(V.y) < 1.1; }
  get cost() { const i = this.renderer.info.render; return { calls: i.calls, triangles: i.triangles, gpu: this.gpu.ms, ratio: this.quality.ratio }; }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.view.resize(w, h); if (this.awake) this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
  dispose() { this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored); this.scene.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const y of Object.values(x)) if ((y as Texture | null)?.isTexture) (y as Texture).dispose(); x.dispose(); } }); this.env?.dispose(); this.gpu.dispose(); if (this.own) this.renderer.dispose(); else this.sleep(); }
}
const V = new Vector3();
const settings = (gl: WebGLRenderer) => ({ tone: gl.toneMapping, exposure: gl.toneMappingExposure, shadow: gl.shadowMap.enabled, kind: gl.shadowMap.type, output: gl.outputColorSpace, clear: gl.getClearColor(new Color()), alpha: gl.getClearAlpha(), ratio: gl.getPixelRatio() });
/** Milliseconds on the graphics card, measured now and then (as in src/atelier). */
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`zori stage: ${what}`, e); } } }
