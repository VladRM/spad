/**
 * The stage of the action level: renderer, light, camera, models and effects behind one door.
 *   const stage = new ActStage(canvas);                                  // or an existing WebGLRenderer
 *   await stage.load({ rewards: ['crabShield'], hand: 'right', onProgress: (k) => bar(k) });
 *   each picture:  stage.render(fight.view, fight.drain(), dt);          // dt: real seconds since the last picture; slow motion comes from view.time
 *   on resize:     stage.resize();     at the end: stage.dispose();
 * What a rig throws is reported once and never stops the picture; a model that cannot be loaded is replaced by a simple figure.
 */
import {
  ACESFilmicToneMapping, BoxGeometry, CapsuleGeometry, CircleGeometry, Color, ConeGeometry, Fog, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PCFShadowMap, PMREMGenerator, Scene, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer,
  type BufferGeometry, type Material, type Texture, type WebGLRenderTarget,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Arena } from '../../joc/types.ts';
import { Quality } from '../../joc/view/stage.ts';
import { ARENA } from '../frame.ts';
import type { ActArena } from '../art/arena.ts';
import type { ActProps } from '../art/props.ts';
import type { ActEvent, ActView, BossRig, HeroActRig } from '../types.ts';
import { ActCamera } from './camera.ts';
import { Cutaway } from './fx/cutaway.ts';
import { clamp, damp } from '../../comun/fx/glsl.ts';
import { Fx } from './fx/index.ts';
import { ActLights, ENV, EXPOSURE } from './fx/lights.ts';

export interface ActLoad { rewards?: string[]; hand?: 'left' | 'right'; /** 0..1 */ onProgress?: (k: number) => void }
type ArenaPlus = Arena & { react?(e: ActEvent): void; heat?(k: number): void } & Partial<Pick<ActArena, 'shine' | 'shade' | 'stand'>>;

const art = import.meta.glob<{ default: unknown }>(['../art/{arena,scorpion,hero,props}.ts']);
async function bring<T>(name: string, instead: () => T): Promise<T> {
  try { const get = art[`../art/${name}.ts`]; if (!get) throw new Error('no such module'); return await ((await get()).default as () => Promise<T>)(); }
  catch (e) { console.warn(`act stage: ${name} is missing, a stand-in is shown.`, e); return instead(); }
}

export class ActStage {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new ActCamera(); readonly fx = new Fx();
  boss: BossRig | null = null; hero: HeroActRig | null = null; arena: ArenaPlus | null = null;
  /** The graphics card dropped the page: the fight should wait / it is back. */
  onLost: () => void = () => {}; onRestored: () => void = () => {};
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private readonly quality: Quality; private readonly lights: ActLights; private env: WebGLRenderTarget | null = null; private gpu: GpuTimer; private readonly mid = new Vector3(); private readonly cut = new Cutaway(); private readonly goal = new Vector3();
  private w = 0; private h = 0; private last = 0; private t = 0; private clock = NaN; private job = 0; private state: ActView['state'] = 'intro';

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }); this.canvas = gl.domElement;
    gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap;
    // The camera tracking wants the same graphics card, and nobody sees finer points from three metres.
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = ENV; this.scene.background = new Color('#2B2E3C');
    this.lights = new ActLights(this.scene); this.fx.root.visible = false; this.scene.add(this.fx.root); this.canvas.addEventListener('webglcontextlost', this.lost); this.canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private readonly lost = () => this.onLost();
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; this.onRestored(); };
  /** Light from around, for metal: drawn once. */
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  /** Another scene has used the renderer meanwhile: its size and exposure are ours again. */
  wake() { this.renderer.toneMappingExposure = EXPOSURE; this.last = 0; this.w = 0; this.resize(); }
  /** Loads everything once; a second call only changes rewards and hand, and starts the picture afresh. */
  async load(o: ActLoad = {}): Promise<void> {
    const job = ++this.job; let done = 0; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 4 * 0.9); return x; }); o.onProgress?.(0);
    if (!this.hero || !this.boss || !this.arena) {
      const [arena, boss, hero, props] = await Promise.all([step(bring<ArenaPlus>('arena', noArena)), step(bring<BossRig>('scorpion', noBoss)), step(bring<HeroActRig>('hero', noHero)), step(bring<ActProps | null>('props', () => null))]);
      if (job !== this.job) { for (const x of [arena, boss, hero, props]) if (x) scrap(x.root); return; }
      this.arena = arena; this.boss = boss; this.hero = hero; this.scene.add(arena.root, boss.root, hero.root); this.scene.background = arena.haze; this.scene.fog = new Fog(arena.haze, arena.fog.near, arena.fog.far); if (props) this.fx.adopt(props); this.lights.adopt(hero.root); safely('cutaway', () => this.cut.apply(boss.root, [arena.root, hero.root, this.fx.root]));
    }
    const hero = this.hero; safely('hero', () => { hero.wear(o.rewards ?? []); hero.hand(o.hand ?? 'right'); });
    this.fx.reset(); this.fx.root.visible = true; this.view.snap(); this.clock = NaN; this.t = 0;
    // All shaders now, the effects that are not seen yet included, so that the first attack does not stutter.
    this.fx.warm(true); await Promise.race([this.renderer.compileAsync(this.scene, this.view.camera).catch((e) => console.error('act stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return;
    this.renderer.render(this.scene, this.view.camera); this.fx.warm(false); this.fx.reset(); this.last = 0; o.onProgress?.(1);
  }

  /** One picture. dt: real seconds since the last one. */
  render(view: ActView, events: readonly ActEvent[], dt: number) { this.step(view, events, dt); this.draw(); }
  /** Moves everything without drawing (for pictures of a given moment). */
  step(v: ActView, events: readonly ActEvent[], dt: number) {
    const { boss, hero, arena } = this; if (!boss || !hero) return; dt = clamp(dt, 0, 0.1);
    // The fight has its own clock. Its steps are what the rigs and the effects live by; the camera and the clouds keep the player's time.
    const bent = Number.isNaN(this.clock) ? dt : clamp(v.time - this.clock, 0, 0.1); this.clock = v.time; const frozen = v.pace <= 0.02; this.t += bent;
    safely('boss', () => boss.update(v, this.t, bent)); safely('hero', () => hero.update(v, this.t, bent));
    // The rules only know where the blade meets the body; the sparks belong halfway to the part that is really hit.
    for (const e of events) if (e.type === 'hit' && e.part !== 'armour') { const p = boss.point(e.part, this.goal); e.x += (p.x - e.x) / 2; e.y += (p.y - e.y) / 2; e.z += (p.z - e.z) / 2; }
    if (arena) safely('arena', () => { if (arena.react) for (const e of events) arena.react(e); arena.heat?.(v.heat); arena.update(this.real += dt, dt); });
    if (v.state !== this.state && this.state === 'lost') this.view.snap(); this.state = v.state;
    safely('camera', () => { const [l, r, t] = this.solid; boss.point('clawL', l); boss.point('clawR', r); boss.point('stinger', t); if (t.y > 2.5) t.set(0, 0, 99); this.view.update(v, events, v.state === 'paused' ? 0 : dt, this.solid); });
    const weak = v.boss.exposed; const seen = hero.root.position, raging = v.boss.attack?.id === 'charge' && v.boss.attack.stage !== 'warn'; this.cut.update(seen.x, seen.y + 0.85, seen.z, weak === 'batteryL' || weak === 'batteryR' ? boss.point(weak, this.goal) : null, this.view.camera, dt, raging || v.hero.act === 'hurt');
    safely('fx', () => this.fx.update(v, events, { hero, boss, camera: this.view.camera }, frozen ? 0 : Math.max(bent, dt * 0.55), dt));
    const m = this.mid, k = 0.45; m.set(v.hero.x + (v.boss.x - v.hero.x) * k, 0, v.hero.z + (v.boss.z - v.hero.z) * k); this.lx = damp(this.lx, m.x, 6, dt); this.lz = damp(this.lz, m.z, 6, dt);
    if (arena?.shine && arena.shade) {
      // What the wet floor gives back: the blade, the end of the tail, and the weakest place that glows.
      const a = v.boss.attack, p = this.goal.lerpVectors(hero.hilt, hero.tip, 0.55); arena.shine(0, p.x, p.y, p.z, 0.75 + 0.9 * Math.max(v.hero.epic.raised, v.hero.act === 'epic' ? 1 : 0)); boss.point('cannon', p); arena.shine(1, p.x, p.y, p.z, a && a.stage !== 'after' ? 0.35 + 0.9 * a.k : 0.3);
      const w = v.phase === 2 ? 'core' : v.boss.exposed === 'batteryL' || v.boss.parts.batteryR <= 0 ? 'batteryL' : 'batteryR'; boss.point(w, p); arena.shine(2, p.x, p.y, p.z, v.boss.parts[w] > 0 ? 0.7 : 0.1); arena.shade(v.boss.x, v.boss.z); arena.stand?.(v.hero.x, v.hero.y, v.hero.z);
    }
    this.lights.update(this.lx, this.lz, this.view.yaw, this.fx.gold, this.fx.flash, hero.tip.x, hero.tip.y, hero.tip.z);
  }
  private readonly solid = [new Vector3(), new Vector3(), new Vector3()]; private real = 0; private lx = 0; private lz = 0;
  draw() {
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size();       // wipes the canvas, so just before drawing
    const now = performance.now(), gap = now - this.last; this.last = now; this.gpu.begin(); this.renderer.render(this.scene, this.view.camera); this.gpu.end();
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8); if (gap < 250) this.quality.frame(ms);
  }
  /** Milliseconds of the last measured picture on the graphics card, or null; and what it cost. For the preview and the options page. */
  get cost() { return { gpu: this.gpu.ms, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, ratio: this.quality.ratio }; }

  /** Size of the canvas on the page, or of the window before it has one. */
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.view.resize(w / Math.max(1, h)); this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
  dispose() {
    this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored);
    for (const o of [this.arena?.root, this.boss?.root, this.hero?.root, this.fx.root]) if (o) { o.removeFromParent(); scrap(o); } this.arena = this.boss = this.hero = null; this.lights.dispose(); this.env?.dispose(); this.gpu.dispose(); if (this.own) this.renderer.dispose();
  }
}

/** Milliseconds on the graphics card, measured now and then where the browser can do it (as in src/joc). */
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`act stage: ${what}`, e); } } }
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }

// ───────────────────────── stand-ins
const flat = (color: string) => new MeshStandardMaterial({ color, roughness: 0.55 });
const solid = (g: BufferGeometry, c: string, x: number, y: number, z: number, to: Object3D) => { const m = new Mesh(g, flat(c)); m.position.set(x, y, z); m.castShadow = true; to.add(m); return m; };
export function noArena(): ArenaPlus {
  const root = new Group(), f = new Mesh(new CircleGeometry(ARENA.floor, 72).rotateX(-Math.PI / 2), flat('#4A4E63')); f.receiveShadow = true; root.add(f); const rail = new Mesh(new TorusGeometry(ARENA.floor, 0.18, 6, 72).rotateX(Math.PI / 2), flat('#A87B4F')); rail.position.y = 0.6; root.add(rail);
  for (let i = 0; i < 12; i++) solid(new BoxGeometry(0.7, 0.3, 0.3), '#D9A23A', Math.sin(i * Math.PI / 6) * 7.4, 0.12, Math.cos(i * Math.PI / 6) * 7.4, root).rotation.y = i * Math.PI / 6;
  return { root, haze: new Color('#4B5270'), fog: { near: 30, far: 90 }, update() {} };
}
export function noBoss(): BossRig {
  const root = new Group(), body = new Group(), tail = new Group(), at: Record<string, Object3D> = {}; root.add(body); body.add(tail); solid(new SphereGeometry(1.5, 20, 12).scale(1.2, 0.7, 1.2), '#4A55B0', 0, 1.5, 0, body); at.head = solid(new BoxGeometry(1.6, 0.9, 0.9), '#4A55B0', 0, 1.7, 1.7, body); at.core = solid(new SphereGeometry(0.4), '#FDC02C', 0, 1.1, 1.9, body);
  for (const s of [-1, 1]) { at[s < 0 ? 'clawL' : 'clawR'] = solid(new SphereGeometry(0.7), '#FDC02C', s * 2, 0.8, 2.2, body); at[s < 0 ? 'batteryL' : 'batteryR'] = solid(new CapsuleGeometry(0.4, 0.7), '#FFC02C', s * 1.9, 1.8, -0.2, body); solid(new BoxGeometry(0.3, 0.25, 0.1), '#FFFFFF', s * 0.45, 1.9, 2.15, body); }
  at.tail = solid(new SphereGeometry(0.5), '#4A55B0', 0, 2, -1.6, body); for (let i = 1; i < 7; i++) solid(new SphereGeometry(0.42), '#4A55B0', 0, 2 + 3 * Math.sin(i / 6 * 2), -1.9 + i * 0.35 - 0.5 * Math.sin(i / 2), tail); at.stinger = solid(new ConeGeometry(0.4, 1), '#FDC02C', 0, 4.9, 0.9, tail); at.stinger.rotation.x = 2; at.cannon = at.stinger;
  return {
    root, point: (w, out) => at[w].getWorldPosition(out),
    update(v, t) { const b = v.boss, a = b.attack; root.position.set(b.x, 0, b.z); root.rotation.y = b.yaw; body.position.y = b.act === 'final' || b.act === 'defeated' ? -0.6 : 0.05 * Math.sin(t * 3); body.rotation.z = b.act === 'stunned' ? 0.1 * Math.sin(t * 5) : 0; tail.rotation.x = a?.id === 'stab' ? (a.stage === 'warn' ? -0.3 * a.k : 0.9) : b.act === 'stuck' ? 0.9 : 0; tail.rotation.y = a?.id === 'sweep' && a.stage === 'hit' ? (a.side === 'R' ? 1 : -1) * (1.6 - 3.2 * a.k) : 0; at.batteryL.visible = b.parts.batteryL > 0; at.batteryR.visible = b.parts.batteryR > 0; root.updateWorldMatrix(true, true); },
  };
}
export function noHero(): HeroActRig {
  const root = new Group(), body = new Group(), sword = new Group(), hilt = new Vector3(), tip = new Vector3(), guard = new Vector3(), chest = new Vector3(); root.add(body); body.add(sword); solid(new CapsuleGeometry(0.33, 0.5), '#EFE3D0', 0, 0.62, 0, body); solid(new SphereGeometry(0.36), '#EFE3D0', 0, 1.32, 0, body); solid(new BoxGeometry(0.1, 0.24, 0.5), '#F27530', 0, 1.7, 0, body); solid(new BoxGeometry(0.6, 0.8, 0.06), '#CA282E', 0, 0.75, 0.36, body);
  const blade = new Mesh(new BoxGeometry(0.16, 1.7, 0.05), new MeshBasicMaterial({ color: '#8FF4FF', toneMapped: false })); blade.position.y = 0.85; sword.add(blade); sword.position.set(0.45, 0.9, -0.3);
  return { root, hilt, tip, guard, chest, wear() {}, hand(h) { sword.position.x = h === 'left' ? -0.45 : 0.45; },
    update(v) { const h = v.hero; root.position.set(h.x, h.y, h.z); root.rotation.set(0, h.theta, 0); body.scale.y = h.act === 'duck' ? 0.58 : 1; body.rotation.z = -h.v * 0.05; sword.rotation.set(h.act === 'epic' ? -1.4 : 0, 0, h.act === 'raise' || h.act === 'epic' ? 0 : h.act === 'slash' ? 2 - 3.6 * clamp(h.k * 2) : -0.6); root.updateWorldMatrix(true, true); hilt.set(0, 0, 0).applyMatrix4(sword.matrixWorld); tip.set(0, 1.7, 0).applyMatrix4(sword.matrixWorld); chest.set(0, 0.85, 0).applyMatrix4(body.matrixWorld); guard.set(0, 0.95, -0.55).applyMatrix4(body.matrixWorld); } };
}
