/**
 * The picture of level 1: renderer, room, robot, crystals, hero, effects behind one door. Same outside as src/zbor/view/stage.ts:
 *   const show = new AtelierShow(canvas | WebGLRenderer of another game); await show.load({ rewards, hand, onProgress });  show.render(view, events, dt);
 * All moves by the clock of the picture, which follows the time of the rules but still creeps in a hit-stop.
 */
import { ACESFilmicToneMapping, AdditiveBlending, Color, DirectionalLight, Fog, HemisphereLight, Mesh, PCFShadowMap, PMREMGenerator, PlaneGeometry, PointLight, Quaternion, Scene, ShaderMaterial, Vector3, WebGLRenderer, type Light, type Material, type Object3D, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HUE } from '../../comun/fx/glsl.ts';
import { damp } from '../../comun/load.ts';
import { Quality } from '../../joc/view/stage.ts';
import { Cutting } from '../art/cutting.ts';
import { makeHero, type Hero } from '../art/hero.ts';
import { makePieces } from '../art/pieces.ts';
import { makeRobot, type Robot } from '../art/robot.ts';
import { makeRoom, type Room } from '../art/room.ts';
import { ghostTime } from '../art/skin.ts';
import { AtelierBot, GOOD } from '../bot.ts';
import { Atelier } from '../sim.ts';
import type { AtelierEvent, AtelierView, Part } from '../types.ts';
import { AtelierCamera } from './camera.ts';
import { Fx } from './fx.ts';

export interface Spot { x: number; y: number; shown: boolean }
/** The arc of light from the sword to his heart: a tube that faces the eye, white in the middle. */
function makeArc() {
  const u = { a: { value: new Vector3() }, b: { value: new Vector3() }, t: { value: 0 }, power: { value: 0 } };
  const m = new Mesh(new PlaneGeometry(1, 2, 40, 1), new ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, uniforms: u,
    vertexShader: `uniform vec3 a, b; uniform float t; varying vec2 q; vec3 at(float k) { vec3 p = mix(a, b, k); float s = sin(k * 3.1416); p.y += s * .5; p.x += s * .14 * sin(k * 9. - t * 13.); p.y += s * .12 * sin(k * 17. + t * 17.); return p; }
      void main() { float k = position.x + .5; q = vec2(k, position.y); vec4 p = viewMatrix * vec4(at(k), 1.), n = viewMatrix * vec4(at(k + .02), 1.); vec2 d = normalize(n.xy - p.xy + 1e-5); p.xy += vec2(-d.y, d.x) * position.y * .34; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float t, power; varying vec2 q; void main() { float y = abs(q.y), run = .8 + .2 * sin(q.x * 30. - t * 40.); vec3 c = vec3(.1, .62, 1.) * exp(-y * 4.) * 1.1 + vec3(.6, .95, 1.) * smoothstep(.22, .08, y) + vec3(1.) * smoothstep(.12, .03, y); gl_FragColor = vec4(c * run * power * smoothstep(1., .6, y), 1.);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; return { mesh: m, u };
}

export class AtelierShow {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new AtelierCamera(); readonly spots: { helper: Spot; robot: Spot } = { helper: { x: 0, y: 0, shown: false }, robot: { x: 0, y: 0, shown: false } };
  hero: Hero | null = null; robot: Robot | null = null; room: Room | null = null; cutting: Cutting | null = null; onLost: () => void = () => {}; private fx = new Fx(); private readonly arc = makeArc();
  private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: ReturnType<typeof settings> | null = null; private awake = true; private w = 0; private h = 0; private last = 0; private job = 0; private lit = false; private bent = NaN; private t = 0; private side = -1; private readonly p = new Vector3(); private readonly q = new Quaternion(); private sprinkle = 0;
  private readonly key = new DirectionalLight('#FFDDB8', 2.1); private readonly rim = new DirectionalLight('#A9A2FF', 1.05); private readonly sky = new HemisphereLight('#C9C4F0', '#5A4038', 0.6); private readonly warm_ = new PointLight('#FFB060', 0, 9, 1.4); private readonly glow = new PointLight('#8FF4FF', 1.6, 6, 1.7);
  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; this.awake = this.own; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = 0.32; this.scene.background = new Color('#2B2438');
    const k = this.key; k.position.set(4, 9, 6); k.target.position.set(0, 1.2, -3.4); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.03; k.shadow.radius = 3; Object.assign(k.shadow.camera, { left: -7, right: 7, top: 7, bottom: -6, near: 0.5, far: 24 }); this.rim.position.set(-5, 7, -14); this.rim.target.position.set(0, 1, -3);
    this.scene.add(k, k.target, this.rim, this.rim.target, this.sky, this.warm_, this.glow, this.fx.root, this.arc.mesh);
    canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.08; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  wake() { this.was ??= settings(this.renderer); this.awake = true; this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!this.own) this.awake = false; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.outputColorSpace = w.output; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; };
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  async load(o: { rewards: string[]; hand: 'left' | 'right'; onProgress?: (share: number) => void }): Promise<void> {
    const job = ++this.job; let done = 0, fresh = false; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 4 * 0.7); return x; }); o.onProgress?.(0);
    if (!this.room) {
      const [room, pieces, hero] = await Promise.all([step(makeRoom()), step(makePieces()), step(makeHero())]); if (job !== this.job) return; const robot = makeRobot(pieces), cutting = await step(Cutting.make(pieces, robot, this.fx)); if (job !== this.job) return; fresh = true; Object.assign(this, { room, hero, robot, cutting });
      this.scene.add(room.root, robot.root, cutting.root, hero.root); this.scene.background = room.haze.clone().multiplyScalar(0.35); this.scene.fog = new Fog(room.haze.clone().multiplyScalar(0.45), room.fog.near, room.fog.far); room.bright = this.lit;
    }
    this.hero!.wear(o.rewards); this.hero!.hand(o.hand); this.side = o.hand === 'left' ? 1 : -1; this.reset(); if (fresh) await this.warm(job, o.onProgress); if (job !== this.job) return; this.last = 0; o.onProgress?.(1);
  }
  /** Every shader and buffer now, played by the bot into two points of the canvas: nothing stutters when it is seen for the first time. */
  private async warm(job: number, tell?: (share: number) => void) {
    const gl = this.renderer, borrowed = !this.awake; if (borrowed) this.wake(); const free: Object3D[] = [], hidden: Object3D[] = [], cam = this.view.camera, back = () => { for (const x of free) x.frustumCulled = true; for (const x of hidden) x.visible = false; free.length = hidden.length = 0; };
    try {
      gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2);
      for (const part of [0, 1, 2] as Part[]) {
        const g = new Atelier({ seed: 3, part }), b = new AtelierBot({ seed: 3, skill: GOOD }); let now = 1e6; g.start(now); this.reset();
        for (let i = 0; i < 14; i++) {
          for (let j = 0; j < (part === 2 ? 60 : 20); j++) { now += 1000 / 30; for (const x of b.poll(now, g.view)) g.push(x); g.tick(now); } this.step(g.view, g.drain(), 0.03);
          if (i === 5 || i === 11) { this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } if (!x.visible && !(x as Light).isLight) { x.visible = true; hidden.push(x); } }); await Promise.race([gl.compileAsync(this.scene, cam).catch((e) => console.error('atelier stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; safely('first picture', () => gl.render(this.scene, cam)); back(); }
          safely('first pictures', () => gl.render(this.scene, cam)); if (i % 5 === 0) await new Promise((r) => setTimeout(r, 0)); if (job !== this.job) return;
        } tell?.(0.8 + 0.06 * (part + 1));
      }
    } finally { back(); gl.setScissorTest(false); this.reset(); if (borrowed) this.sleep(); }
  }
  get bright() { return this.lit; } set bright(on: boolean) { this.lit = on; if (this.room) this.room.bright = on; }
  reset() { this.view.snap(); this.bent = NaN; this.fx.clear(); this.arc.mesh.visible = false; this.room?.reset(); this.robot?.reset(); this.cutting?.reset(); this.hero?.reset(); }

  render(v: AtelierView, events: readonly AtelierEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  step(v: AtelierView, events: readonly AtelierEvent[], dt: number) {
    const { hero, robot, room, cutting, fx } = this; if (!hero || !robot || !room || !cutting) return; dt = v.state === 'paused' ? 0 : Math.min(0.1, Math.max(0, dt)); for (const e of events) if (e.type === 'retry') this.reset();
    const gone = Number.isNaN(this.bent) || v.time < this.bent ? dt : v.time - this.bent; this.bent = v.time; const step = dt ? Math.min(0.1, Math.max(gone, dt * (v.state === 'won' ? 1 : 0.15))) : 0; this.t += step; fx.time.value = ghostTime.value = this.t; const t = this.t, side = this.side;
    safely('room', () => { for (const e of events) room.onEvent(e); room.update(v, t, step, side); });
    safely('robot', () => { for (const e of events) robot.onEvent(e, v); robot.update(v, t, step); });
    safely('cutting', () => { for (const e of events) cutting.onEvent(e, v); cutting.update(v, t, step, side); });
    safely('hero', () => { for (const e of events) hero.onEvent(e, v); hero.update(v, t, step); });
    safely('camera', () => { for (const e of events) this.view.onEvent(e); this.view.update(v, side, Math.max(step, dt * 0.5)); });
    safely('sparks', () => { for (const e of events) this.flash(e, v); this.light(v, t, step); });
    this.screen(this.p.copy(cutting.helperAt).setY(cutting.helperAt.y + 0.5), this.spots.helper); robot.point('head', this.p).y += 1.1; this.screen(this.p, this.spots.robot); fx.flush(t);
  }
  private flash(e: AtelierEvent, v: AtelierView) {
    const { fx, robot } = this, p = this.p; if (!robot) return;
    if (e.type === 'fit') { robot.place(e.piece, p, this.q); fx.ring(p, 0.9, true); fx.sparks.burst(p, 18, 2.6, HUE.gold, 0.045, 0.5); if (v.part < 2) fx.sparks.dust(v.robot.x, v.robot.z, 6, 1.6, HUE.dust, 0.3, 0.5, 1.2); }
    else if (e.type === 'bonk') { robot.point('head', p); fx.star(p, 1.5, true); fx.sparks.burst(p, 26, 4, HUE.gold, 0.055, 0.7); } else if (e.type === 'hurt') { p.set(0, 1.4, -0.7); fx.sparks.burst(p, 24, 3.4, HUE.deep, 0.05, 0.5); fx.star(p, 1); }
    else if (e.type === 'throw') { robot.point('hand', p); fx.sparks.burst(p, 8, 1.6, HUE.cream, 0.05, 0.4); } else if (e.type === 'kneel') fx.floor(v.robot.x, v.robot.z, 2.6); else if (e.type === 'spark') { fx.star(this.hero!.tip, 1.6); } else if (e.type === 'light') { robot.point('heart', p); fx.ring(p, 3, true, 0.8); fx.star(p, 2, true); fx.confetti(p, 50); fx.sparks.burst(p, 60, 6, HUE.gold, 0.06, 1); }
    else if (e.type === 'wake') { robot.point('lamp', p); fx.star(p, 1.2, true); }
  }
  private light(v: AtelierView, t: number, dt: number) {
    const lit = this.room!.lit, h = this.hero!, arc = this.arc, on = v.scene === 'spark' && v.hero.raise >= 1 || v.scene === 'light' && v.sceneSince < 0.5; arc.mesh.visible = on; if (on) { const s = v.scene === 'light' ? 1 - v.sceneSince / 0.5 : 1; arc.u.a.value.lerpVectors(h.hilt, h.tip, 0.28); this.robot!.point('heart', arc.u.b.value); arc.u.t.value = t; arc.u.power.value = s; if (Math.random() < dt * 60) this.fx.sparks.burst(arc.u.b.value, 3, 2.4, HUE.ice, 0.045, 0.35); }
    (this.scene.fog as Fog).color.copy(this.room!.haze).multiplyScalar(0.24 + 0.4 * lit); this.key.intensity = 1.65 + 1.0 * lit; this.sky.intensity = 0.42 + 0.5 * lit; this.scene.environmentIntensity = 0.24 + 0.1 * lit; this.glow.position.lerpVectors(h.hilt, h.tip, 0.6); this.glow.intensity = 1.5 + (v.hero.act === 'slash' ? 3 * Math.exp(-v.hero.since * 7) : 0) + 5 * Math.min(1, v.hero.raise) * (v.scene === 'spark' ? 1 : 0);
    // warm light from the stand; at the end from his heart
    if (v.scene === 'light' || v.state === 'won' && v.part === 2) { this.robot!.point('heart', this.warm_.position).z += 0.9; this.warm_.intensity = damp(this.warm_.intensity, 14, 5, dt); if (v.scene === 'light' && v.sceneSince < 4 && (this.sprinkle -= dt) < 0) { this.sprinkle = 0.45; this.p.set((Math.random() - 0.5) * 9, 4 + Math.random() * 1.6, -7); this.fx.fireworks(this.p, 1); this.fx.confetti(this.p, 8); } }
    else { this.warm_.position.set(this.side * 3.4, 3.6, -4.2); this.warm_.intensity = damp(this.warm_.intensity, v.part < 2 ? 9 : 5, 4, dt); }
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
/** Milliseconds on the graphics card, measured now and then (as in src/zbor). */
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`atelier stage: ${what}`, e); } } }
