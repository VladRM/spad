/**
 * The beautiful picture of the road: renderer, camera, models and effects behind one door (contract: RoadShowing in ../look.ts). Sibling of src/garzi/view/stage.ts.
 *   const show = new RoadShow(canvas); await show.load({ rewards, hand, onProgress });      // or with the WebGLRenderer of another game: then wake() before the first picture and sleep() after the last
 *   each picture:  show.render(road.view, road.drain(), dt);          // dt: real seconds; slow motion comes from view.time and view.pace
 *   show.bright = true                                                 // menu: every lamp and window is lit
 * A part of src/drum-nou/art that is missing or broken is replaced by a figure of the prototype; what a part throws is reported once and never stops the picture.
 */
import { AdditiveBlending, Color, CustomToneMapping, Fog, PCFShadowMap, PMREMGenerator, PointLight, Scene, Vector3, WebGLRenderer, type Light, type Material, type Mesh, type Object3D, type ShaderMaterial, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, damp } from '../../comun/fx/glsl.ts';
import type { Kind } from '../../garzi/types.ts';
import { Quality } from '../../joc/view/stage.ts';
import { FAKE_ALL, fakeEvents, fakeRoad } from '../fake.ts';
import type { RecruitRig, RoadHeroRig, RoadShowing, RoadThings, RoadTown, ThiefRig } from '../look.ts';
import type { Recruit, RoadEvent, RoadView, Thing } from '../types.ts';
import { isLeap } from '../../salt/leap.ts';
import { LeapEye } from '../../salt/show/eye.ts';
import { LeapFx } from '../../salt/show/fx.ts';
import { makeRings, type Rings } from '../../salt/show/ring.ts';
import { Cameo } from './cameo.ts';
import { RoadCamera } from './camera.ts';
import { Fx } from './fx/index.ts';
import { Grade, GRADE } from './grade.ts';
import { noHero, noRecruit, noThief, noThings, noTown } from './standin.ts';

/** Metres behind the hero after which he who sits beside the road is forgotten. */
const BEHIND = -1.5, EXPOSURE = 1.05, ENV = 0.3, KINDS: readonly Kind[] = ['lance', 'bow', 'hammer'];
type Module = { default?: unknown };
const art = import.meta.glob<Module>(['../art/{town,things,thief,recruit-lance,recruit-bow,recruit-hammer,hero}.ts']);
/** Which parts are stand-ins now, for the preview. */
export const missing = new Set<string>();
async function bring<T>(name: string, instead: () => T): Promise<T> {
  try {
    // The list of files is fixed when the server first reads it; while developing, a file that came later is asked for by name.
    const get = art[`../art/${name}.ts`] ?? (import.meta.env.DEV ? () => import(/* @vite-ignore */ `/src/drum-nou/art/${name}.ts`) as Promise<Module> : null); if (!get) throw new Error('no such module');
    const rig = await ((await get()).default as () => Promise<T>)(); missing.delete(name); return rig;
  } catch (e) { missing.add(name); console.warn(`drum stage: ${name} is missing, a stand-in is shown.`, e); return instead(); }
}
/** One rig of a recruit and who wears it now. */
interface Seat { kind: Kind; rig: RecruitRig; id: number; on: boolean }

export class RoadShow implements RoadShowing {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new RoadCamera(); readonly fx = new Fx(); readonly spots = { hero: { x: 0, y: 0 }, speaker: { x: 0, y: 0, shown: false } };
  town: RoadTown | null = null; things: RoadThings | null = null; thief: ThiefRig | null = null; hero: RoadHeroRig | null = null; /** two lancers: the second one enters while the first still flies */ readonly seats: Seat[] = [];
  private readonly cameo = new Cameo(); private readonly grade = new Grade(this.scene);
  /** The epic leap (docs/SALT.md): its camera over that of the road, its light and wind, two rings at every gap. */
  private readonly eye = new LeapEye(); private readonly high = new LeapFx({ lamp: false }); private readonly rings = [0, 1, 2].map(() => makeRings({ ring: -500, edge: -499, far: -483, land: -480 })); private leapt = 0;
  /** The graphics card dropped the page: the road should wait / it is back. */
  onLost: () => void = () => {}; onRestored: () => void = () => {};
  private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private readonly glow = new PointLight('#8FF4FF', 1.6, 6, 1.8); private lamp = this.glow; private lampBase = 1.6;
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: Settings | null = null; private awake = true;
  private w = 0; private h = 0; private last = 0; private job = 0; private clock = NaN; private readonly dim = { value: 1 }; private lit = false; private down = false;
  private readonly see = Array.from({ length: 4 }, () => new Vector3()); private readonly seen: Vector3[] = []; private readonly p = new Vector3(); private readonly at = { x: 0, y: 0, shown: false };
  private readonly links = { hero: null as unknown as RoadHeroRig, town: null as unknown as RoadTown, thief: null as unknown as ThiefRig, recruit: (id: number) => { for (const s of this.seats) if (s.id === id) return s.rig; return null; }, camera: this.view.camera };

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; this.awake = this.own; if (this.own) this.ours();
    // The camera tracking wants the same graphics card, and nobody sees finer points from three metres.
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = ENV; this.scene.background = new Color('#2B2E4A'); this.scene.fog = new Fog('#3A3B62', 22, 90); this.scene.add(this.glow, this.fx.root, this.high.root, ...this.rings.map((r) => r.root)); this.high.root.visible = false; this.fx.root.visible = false;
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
    const job = ++this.job; let done = 0; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 8 * 0.8); return x; }); o.onProgress?.(0); let fresh = false;
    if (!this.hero) {
      const kinds: Kind[] = ['lance', 'lance', 'bow', 'hammer'], [town, things, thief, hero, rigs] = await Promise.all([step(bring('town', noTown)), step(bring('things', noThings)), step(bring('thief', noThief)), step(bring('hero', noHero)), Promise.all(kinds.map((k) => step(bring(`recruit-${k}`, () => noRecruit(k)))))]);
      if (job !== this.job) { for (const x of [town, things, thief, hero, ...rigs]) scrap(x.root); return; } fresh = true;
      this.town = this.links.town = town; this.things = things; this.thief = this.links.thief = thief; this.hero = this.links.hero = hero; rigs.forEach((rig, i) => { this.seats.push({ kind: kinds[i], rig, id: -1, on: false }); rig.root.visible = false; this.scene.add(rig.root); }); this.grade.take(town.root); this.dimmed(town.root); this.slim(hero.root); this.grade.coat(hero.root); this.scene.add(town.root, things.root, thief.root, hero.root); town.bright = this.lit;
      this.scene.background = town.haze; this.scene.fog = new Fog(town.haze, town.fog.near, town.fog.far); if (town.root.userData.env !== undefined) this.scene.environmentIntensity = town.root.userData.env as number;
      let own: PointLight | null = null; hero.root.traverse((x) => { if ((x as PointLight).isPointLight) own ??= x as PointLight; }); if (own) { this.lamp = own; this.lampBase = Math.max(0.5, this.lamp.intensity); this.scene.remove(this.glow); }
    }
    const hero = this.hero; safely('hero', () => { hero.wear(o.rewards); hero.hand(o.hand); this.fx.setHero(hero); this.high.follow(hero.root); }); this.reset(); this.fx.root.visible = this.high.root.visible = true; if (fresh) await this.warm(job); if (job !== this.job) return; this.last = 0; o.onProgress?.(1);
  }
  /** Every shader, every buffer and every texture now, also of what is not seen yet: nothing stutters when it is shown for the first time. Drawn into two points of the canvas, so nobody sees it. */
  private async warm(job: number) {
    const gl = this.renderer, borrowed = !this.awake; if (borrowed) this.wake(); this.fx.warm(true); for (const s of this.seats) s.rig.root.visible = true; const free: Object3D[] = [], hidden: Object3D[] = [], off: Light[] = [];
    // Lamps that are out stay out: their number is part of every shader.
    this.scene.traverse((x) => { if ((x as Light).isLight) { let on = true; for (let q: Object3D | null = x; q; q = q.parent) if (!q.visible) on = false; if (!on && x.visible) off.push(x as Light); } }); this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } if (!x.visible && !(x as Light).isLight) { x.visible = true; hidden.push(x); } }); for (const x of off) x.visible = false;
    const back = () => { for (const x of free) x.frustumCulled = true; for (const x of hidden) x.visible = false; for (const x of off) x.visible = true; free.length = hidden.length = off.length = 0; };
    try {
      await Promise.race([gl.compileAsync(this.scene, this.view.camera).catch((e) => console.error('drum stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2); safely('first picture', () => gl.render(this.scene, this.view.camera)); back(); this.fx.warm(false);
      // Then a road that never was: every thing, the fight, the gate, each for a moment.
      let old: RoadView | null = null; const show = (v: RoadView) => { this.step(v, old ? fakeEvents(old, v) : [], 0.03); safely('first pictures', () => gl.render(this.scene, this.view.camera)); old = v; }; for (let t = 0.5; t < FAKE_ALL; t += 0.6) { show(fakeRoad(t)); if (t % 3 < 0.6) await new Promise((r) => setTimeout(r, 0)); if (job !== this.job) return; }
      const v = fakeRoad(0, { fight: true }), g = v.recruits[0], all = [g, { ...g, id: 2, kind: 'bow', blow: 'arrow' }, { ...g, id: 3, kind: 'hammer', blow: 'slam', armour: true }] as Recruit[]; old = null; for (const x of all) { v.recruits = [x]; v.focus = x.id; for (const act of ['warn', 'strike', 'open', 'beaten'] as const) { x.act = act; v.time += 0.05; show(v); } } v.at = 'gate'; v.recruits = []; v.end = v.hero.z + 12; v.part = 2; for (let i = 0; i < 4; i++) { v.time += 0.1; show(v); }
    } finally { back(); gl.setScissorTest(false); this.reset(); if (borrowed) this.sleep(); }
  }
  /** What the town paints itself knows nothing of the exposure: it gets the same factor, so that the whole world can step back behind a great light. */
  private dimmed(root: Object3D) {
    root.traverse((o) => { for (const m of (o as Mesh).material ? [(o as Mesh).material].flat() as ShaderMaterial[] : []) { if (!m.isShaderMaterial || m.uniforms.worldDim || !m.fragmentShader.includes('#include <colorspace_fragment>') || m.fragmentShader.includes('<tonemapping_fragment>')) continue; m.uniforms.worldDim = this.dim; const light = m.blending === AdditiveBlending; m.fragmentShader = `uniform float worldDim;${light ? '' : GRADE}\n${m.fragmentShader.replaceAll('#include <colorspace_fragment>', `gl_FragColor.rgb = ${light ? 'gl_FragColor.rgb' : 'roadGrade(gl_FragColor.rgb)'} * worldDim;\n#include <colorspace_fragment>`)}`; m.needsUpdate = true; } });
  }
  /** The sword that is full of light: its core grows, its halo hardly, or it would cover a fifth of the picture. */
  private slim(root: Object3D) { root.traverse((o) => { for (const m of (o as Mesh).material ? [(o as Mesh).material].flat() as ShaderMaterial[] : []) { const old = 'd = length(vec2(x, y)) / wide;'; if (!m.isShaderMaterial || !m.uniforms.wide || !m.fragmentShader.includes(old)) continue; m.fragmentShader = m.fragmentShader.replace(old, 'd = length(vec2(x, y)) / mix(1., wide, .2) * mix(1., 1.35, clamp((wide - 1.) * 3., 0., 1.));'); m.needsUpdate = true; } }); }
  /** Menu picture: every light of the town is on. */
  get bright() { return this.lit; } set bright(on: boolean) { this.lit = on; if (this.town) this.town.bright = on; }
  /** A new road: nothing is left of the last one. */
  reset() { this.eye.reset(); this.high.reset(); this.cameo.stop(); this.grade.reset(); this.fx.reset(); this.view.snap(); this.clock = NaN; this.dim.value = 1; this.down = false; for (const s of this.seats) this.free(s); for (const what of ['town', 'things', 'thief'] as const) { const r = this[what]; if (r) safely(what, () => r.reset()); } }
  private free(s: Seat) { s.id = -1; s.rig.root.visible = false; safely(s.kind, () => s.rig.reset()); }

  /** One picture. dt: real seconds since the last one. */
  render(v: RoadView, events: readonly RoadEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  /** Moves everything without drawing (for pictures of a given moment). */
  step(v: RoadView, events: readonly RoadEvent[], dt: number) {
    const { hero, town, things, thief } = this; if (!hero || !town || !things || !thief) return; dt = v.state === 'paused' ? 0 : clamp(dt, 0, 0.1);
    for (const e of events) if (e.type === 'retry') { for (const s of this.seats) this.free(s); this.view.snap(); this.eye.reset(); this.high.reset(); } else if (v.leap && isLeap(e)) { this.eye.onEvent(e); this.high.onEvent(e, v.leap); }
    // The road has its own clock; the light runs on a little faster in slow motion, and through a hit-stop: the frozen moment still burns.
    const t = v.time; this.clock = t; const fast = dt * Math.max(0.35, Math.min(1, v.pace)); let robber = null as Thing | null; for (const o of v.things) if (o.kind === 'thief') robber = o;
    safely('hero', () => hero.update(v, t, dt)); this.recruits(v, t, dt); safely('thief', () => { for (const e of events) { thief.onEvent(e, v); this.cameo.onEvent(e, v, thief); } thief.update(v, this.cameo.who(v, robber), t, dt); town.root.userData.theft = this.cameo.tell(); }); safely('camera', () => { this.view.update(v, events, dt, this.look(v), this.beside(v, robber)); this.eye.update(v.leap ?? null, v.hero.z, dt); this.eye.mix(this.view.camera); });
    safely('things', () => { for (const e of events) things.onEvent(e, v); things.update(v, t, dt, this.view.camera); }); safely('town', () => { for (const e of events) town.onEvent(e, v); town.update(v, this.view.camera, dt); this.grade.update(v, hero, thief, this.fx.sword, dt); (this.scene.fog as Fog).color.copy(town.haze); }); safely('fx', () => this.fx.update(v, events, this.links, fast)); safely('leap', () => this.leap(v, dt));
    this.dim.value = damp(this.dim.value, this.fx.light, 30, Math.max(dt, 1e-4)); this.renderer.toneMappingExposure = EXPOSURE * this.dim.value; this.lamp.intensity = this.lampBase * this.fx.sword; if (this.lamp === this.glow) this.glow.position.copy(hero.tip);
    this.screen(this.p.copy(hero.chest).setY(hero.chest.y + 0.3), this.at); this.spots.hero.x = this.at.x; this.spots.hero.y = this.at.y; const who = this.links.recruit(v.focus), s = this.spots.speaker; s.shown = false; if (robber) thief.point('head', this.p); else if (who) who.point('head', this.p); if (robber || who) { this.p.y += 0.25; this.screen(this.p, s); }
  }
  private leap(v: RoadView, dt: number) { this.leapt += dt; this.high.update(v.leap ?? null, dt, this.eye, this.view.camera.aspect); for (let i = 0; i < 3; i++) { const g = v.gaps?.[i], r = this.rings[i]; r.root.visible = !!g; if (g) { r.place(g); r.update(v.leap && v.leap.at === g ? v.leap : null, v.hero.z, this.leapt, v.hero.z > g.far); } } }
  private recruits(v: RoadView, t: number, dt: number) {
    for (const s of this.seats) s.on = false;
    for (const g of v.recruits) { let seat = null as Seat | null; for (const s of this.seats) if (s.id === g.id) seat = s; if (!seat) { for (const s of this.seats) if (!seat && s.kind === g.kind && s.id < 0) seat = s; if (!seat) for (const s of this.seats) if (!seat && s.kind === g.kind) seat = s; if (!seat) continue; this.free(seat); seat.id = g.id; } seat.on = true; const { rig } = seat; rig.root.visible = true; safely(g.kind, () => rig.update(v, g, t, dt)); }
    for (const s of this.seats) if (!s.on && s.id >= 0) this.free(s);
  }
  /** The thief who has lost his lantern sits beside the road and waves: the camera glances at him. */
  private beside(v: RoadView, robber: Thing | null) { if (robber) this.down = robber.mood === 'down'; if (!this.down || !this.thief || v.at !== 'run' || !this.thief.root.visible) return null; const p = this.thief.point('body', G); if (p.z < v.hero.z + BEHIND) this.down = false; return p; }
  /** What must be inside the picture of a fight: feet and head of the hero, head and weapon of the recruit. */
  private look(v: RoadView) { const s = this.see, h = v.hero; let n = 0; if (v.at === 'fight') { s[n++].set(h.x, h.y, h.z); s[n++].set(h.x, h.y + 1.7, h.z); for (const g of v.recruits) if (g.id === v.focus && g.act !== 'beaten' && g.act !== 'enter') { const r = this.links.recruit(g.id); if (r) { r.point('head', s[n]).y += 0.1; n++; r.point('weapon', s[n++]); } } } this.seen.length = n; for (let i = 0; i < n; i++) this.seen[i] = s[i]; return this.seen; }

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
    this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored);
    for (const o of [this.town?.root, this.things?.root, this.thief?.root, this.hero?.root, ...this.seats.map((s) => s.rig.root), this.fx.root]) if (o) { o.removeFromParent(); scrap(o); } this.town = this.things = this.thief = this.hero = null; this.seats.length = 0; scrap(this.grade.corners); this.env?.dispose(); this.gpu.dispose(); if (this.own) this.renderer.dispose(); else this.sleep();
  }
}
const V = new Vector3(), G = new Vector3();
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`drum stage: ${what}`, e); } } }
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }
