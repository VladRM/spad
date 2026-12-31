/**
 * The picture of the fight at the gate: renderer, gate, beetle, stone, hero, effects behind one door. Same outside as src/manechin/view/stage.ts:
 *   const show = new BeetleShow(canvas | WebGLRenderer of another game); await show.load({ rewards, hand, onProgress });  show.render(view, events, dt);
 * All moves by the clock of the picture, which follows the time of the rules but still creeps in a hit-stop.
 */
import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, HemisphereLight, Mesh, PCFShadowMap, PMREMGenerator, PointLight, Scene, SpotLight, Vector3, WebGLRenderer, type Light, type Material, type Object3D, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Quality } from '../../joc/view/stage.ts';
import { BeetleRig } from '../art/beetle.ts';
import { makeGate, type Gate } from '../art/gate.ts';
import { coming, guard, Hero } from '../art/hero.ts';
import { StoneRig } from '../art/stone.ts';
import { BeetleBot, GOOD } from '../bot.ts';
import { Beetle } from '../sim.ts';
import type { BeetleEvent, BeetleView, Round } from '../types.ts';
import { BeetleCamera } from './camera.ts';
import { Fx } from './fx.ts';

export interface Spot { x: number; y: number; shown: boolean }
const EXPOSURE = 1.08;

export class BeetleShow {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new BeetleCamera(); readonly spots: { beetle: Spot } = { beetle: { x: 0, y: 0, shown: false } };
  hero: Hero | null = null; beetle: BeetleRig | null = null; gate: Gate | null = null; stone: StoneRig | null = null; onLost: () => void = () => {}; readonly fx = new Fx(); private readonly sign = guard(); readonly aim = new Vector3();
  private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: ReturnType<typeof settings> | null = null; private awake = true; private w = 0; private h = 0; private last = 0; private job = 0; private bent = NaN; private t = 0; private readonly p = new Vector3();
  private readonly key = new DirectionalLight('#FFBE90', 1.75); private readonly rim = new DirectionalLight('#FF7FA0', 1.7); private readonly sky = new HemisphereLight('#8E7AD8', '#4A2A44', 0.62); private readonly door = new PointLight('#FFA850', 0, 26, 1.3); private readonly glow = new PointLight('#8FF4FF', 1.6, 6, 1.7); private readonly shine = new PointLight('#8FF4FF', 0, 7, 1.6);
  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; this.awake = this.own; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = 0.17; this.scene.background = new Color('#3a1f4e');
    const k = this.key; k.position.set(5.5, 10, 6); k.target.position.set(0, 1.0, -5); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.03; k.shadow.radius = 3; Object.assign(k.shadow.camera, { left: -9, right: 9, top: 9, bottom: -8, near: 0.5, far: 34 }); this.rim.position.set(9, 6, -15); this.rim.target.position.set(0, 1.5, -4);
    this.door.position.set(0, 3.2, -14.6); this.scene.add(k, k.target, this.rim, this.rim.target, this.sky, this.door, this.glow, this.shine, this.fx.root);
    canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  wake() { this.was ??= settings(this.renderer); this.awake = true; this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!this.own) this.awake = false; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.outputColorSpace = w.output; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; };
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  async load(o: { rewards: string[]; hand: 'left' | 'right'; onProgress?: (share: number) => void }): Promise<void> {
    const job = ++this.job; let done = 0, fresh = false; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 3 * 0.7); return x; }); o.onProgress?.(0);
    if (!this.gate) {
      const [gate, beetle, hero] = await Promise.all([step(makeGate()), step(BeetleRig.make()), step(Hero.make())]); if (job !== this.job) return; fresh = true; const stone = new StoneRig(); Object.assign(this, { gate, hero, beetle, stone });
      this.scene.add(gate.root, beetle.root, beetle.floor, stone.root, hero.root); this.scene.background = gate.haze; this.scene.fog = new Fog(gate.haze, 16, 70);
    }
    this.hero!.wear(o.rewards); this.hero!.hand(o.hand); this.reset(); if (fresh) await this.warm(job, o.onProgress); if (job !== this.job) return; this.last = 0; o.onProgress?.(1);
  }
  /** Every shader and buffer now, played by the bot into two points of the canvas: nothing stutters when it is seen for the first time. */
  private async warm(job: number, tell?: (share: number) => void) {
    const gl = this.renderer, borrowed = !this.awake; if (borrowed) this.wake(); const free: Object3D[] = [], hidden: Object3D[] = [], cam = this.view.camera, back = () => { for (const x of free) x.frustumCulled = true; for (const x of hidden) x.visible = false; free.length = hidden.length = 0; };
    try {
      gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2);
      for (const part of [0, 1, 2] as Round[]) {
        const g = new Beetle({ seed: 3, round: part }), b = new BeetleBot({ seed: 3, skill: GOOD }); let now = 1e6; g.start(now); this.reset();
        for (let i = 0; i < 10; i++) {
          for (let j = 0; j < 40; j++) { now += 1000 / 30; for (const x of b.poll(now, g.view)) g.push(x); g.tick(now); } this.step(g.view, g.drain(), 0.03);
          if (i === 5) { this.fx.warm(); this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } if (!x.visible && !(x as Light).isLight) { x.visible = true; hidden.push(x); } }); await Promise.race([gl.compileAsync(this.scene, cam).catch((e) => console.error('carabus stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; safely('first picture', () => gl.render(this.scene, cam)); back(); }
          safely('first pictures', () => gl.render(this.scene, cam)); if (i % 5 === 0) await new Promise((r) => setTimeout(r, 0)); if (job !== this.job) return;
        } tell?.(0.8 + 0.06 * (part + 1));
      }
    } finally { back(); gl.setScissorTest(false); this.reset(); if (borrowed) this.sleep(); }
  }
  reset() { this.view.snap(); this.bent = NaN; this.fx.clear(); this.beetle?.reset(); this.gate?.clear(); this.stone?.reset(); this.hero?.reset(); }

  render(v: BeetleView, events: readonly BeetleEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  step(v: BeetleView, events: readonly BeetleEvent[], dt: number) {
    const { hero, beetle, gate, stone, fx } = this; if (!hero || !beetle || !gate || !stone) return; dt = v.state === 'paused' ? 0 : Math.min(0.1, Math.max(0, dt));
    const first = Number.isNaN(this.bent), gone = first || v.time < this.bent ? dt : v.time - this.bent; this.bent = v.time; const step = dt ? Math.min(0.1, Math.max(gone, dt * (v.state === 'won' ? 1 : 0.12))) : 0; this.t += step; const t = this.t;
    if (first) gate.set(v.gate.cracks, v.gate.open);
    safely('gate', () => {
      for (const e of events) {
        if (e.type === 'landing') { gate.scar('crater', 0, 0); gate.jolt(1.1); } else if (e.type === 'pluck') gate.scar('hole', v.stone.hole.x, v.stone.hole.z, Math.random() * 6); else if (e.type === 'crash') { gate.jolt(e.final ? 1.6 : 0.9); if (e.final) gate.burst(); else gate.crack(e.nth); } else if (e.type === 'pass' && e.ask === 'low') gate.scar('furrow', 0, -2.6, (Math.random() - 0.5) * 0.3);
        else if (e.type === 'jam') gate.scar('hole', beetle.head.x, beetle.head.z + 0.8, Math.random() * 6, 0.9); else if (e.type === 'bounce' || e.type === 'pass' && e.ask === 'charge') gate.jolt(0.5); else if (e.type === 'gift') hero.crown();
      }
      gate.city = v.scene === 'friend' ? Math.min(1, 0.45 + v.sceneSince) : v.gate.open ? 0.45 : 0;
    });
    safely('beetle', () => { for (const e of events) beetle.onEvent(e, v); beetle.update(v, t, step); beetle.hands(this.p); stone.update(v, this.p, step); });
    if (v.chance) beetle.target(v, this.aim); else if (v.hero.act !== 'slash') this.aim.set(0, 1.3, v.hero.z - 1.5);
    safely('hero', () => { for (const e of events) hero.onEvent(e, v); hero.update(v, this.aim, this.view.camera, t, step); });
    safely('camera', () => { for (const e of events) this.view.onEvent(e, v); this.view.update(v, Math.max(step, dt * 0.5)); });
    safely('fx', () => fx.update(v, events, hero.rig, beetle, coming(v, this.sign), this.aim, stone.place, this.view.camera, Math.max(step, dt * 0.35)));
    safely('light', () => { const r = hero.rig; this.p.lerpVectors(r.hilt, r.tip, 0.6); gate.sword.set(this.p.x, this.p.y, this.p.z, 0.9 * fx.sword); this.glow.position.copy(this.p); this.glow.intensity = 1.6 * fx.sword; this.shine.position.set(v.hero.x, 1.3, v.hero.z - 1.4); this.shine.intensity = 9 * hero.glow; gate.update(t, step); this.door.intensity = 34 * gate.warm; this.key.position.z = 6 + v.hero.z * 0.5; this.key.target.position.z = -5 + v.hero.z * 0.5; });
    this.renderer.toneMappingExposure = EXPOSURE * fx.light; this.p.copy(beetle.head).y += 0.9; this.screen(this.p, this.spots.beetle);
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`carabus stage: ${what}`, e); } } }
