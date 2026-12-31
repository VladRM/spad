/**
 * The stage: renderer, camera, light, and whatever stands in front of it.
 *   const stage = new Stage(canvas);
 *   await stage.load(level, { rewards: ['crabShield'], hand: 'right', onProgress: (k) => bar(k) });
 *   each picture:  stage.render(battle.view, battle.drain(), dt);        // dt in seconds
 *   mouse:         new MouseInput({ clientToPlane: stage.clientToPlane })
 */
import {
  ACESFilmicToneMapping, BoxGeometry, CapsuleGeometry, CircleGeometry, Color, Fog, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PCFShadowMap, PerspectiveCamera, PMREMGenerator,
  Scene, SphereGeometry, Vector3, WebGLRenderer, type Material, type Texture, type WebGLRenderTarget,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Arena, ArenaId, BattleEvent, BattleView, EnemyId, EnemyRig, Hand, HeroRig, Level, MakeArena, MakeEnemy, MakeHero } from '../types.ts';
import { BLADE, CAMERA, COLORS, DUEL_Z, ENEMY_BOX, ENEMY_POS, FLOOR, HERO_POS, SW } from '../../comun/frame.ts';
import { Fx, type Bounds } from './fx.ts';
import { setupLights, type Lights } from './lights.ts';

export interface LoadOptions { rewards?: string[]; hand?: Hand; /** 0..1 */ onProgress?: (k: number) => void }
interface Helper { root: Object3D; update(t: number, dt: number, talking: boolean, mood: 'calm' | 'happy' | 'worried'): void }
type HeroPlus = HeroRig & { hand?(h: Hand): void; readonly left?: boolean; speaker?: Object3D | null };
/** An enemy may act what it says: gets its line (English) in every picture while it speaks, otherwise null. */
type EnemyPlus = EnemyRig & { says?(line: string | null): void };

const RAD = Math.PI / 180, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

// ───────────────────────── pure parts
const POS = new Vector3(...CAMERA.pos), AIM = new Vector3(...CAMERA.look).sub(POS).normalize();
/** Half widths that must be seen, at a depth: the lines of the duel, the front of the enemy. */
const NEED = [{ x: 3.75, z: DUEL_Z }, { x: ENEMY_BOX.w / 2 + 0.2, z: ENEMY_POS[2] + ENEMY_BOX.d / 2 }];
/** Camera for a window: 16:9 as in frame.ts; when narrower first a wider lens (up to 58 degrees), then a step back along the view. */
export function cameraFor(aspect: number): { fov: number; back: number } {
  const lack = (fov: number) => Math.max(...NEED.map((n) => (n.x / (Math.tan(fov / 2 * RAD) * aspect) - (POS.z - n.z)) / -AIM.z));
  let fov: number = CAMERA.fov;
  while (fov < 58 && lack(fov) > 0) fov++;
  return { fov, back: Math.max(0, lack(fov)) };
}
/** The visible part of the duel plane, a little inside the edges; its top is below the name and the plates of the enemy (an eighth of the picture). */
export function boundsFor(aspect: number): Bounds {
  const { fov, back } = cameraFor(aspect), t = Math.tan(fov / 2 * RAD), z = POS.z - AIM.z * back - DUEL_Z, y = POS.y - AIM.y * back, tilt = Math.atan2(-AIM.y, -AIM.z);
  return { x: Math.min(4.9, t * aspect * z * 0.94), y0: 0.12, y1: Math.min(6.2, y + z * Math.tan(Math.atan(0.76 * t) - tilt)) };
}
/** World height of the middle of the shoulders, where SwordSample positions start. */
export const CHEST = 1.85;

/** Pixel ratio that follows the cost of a picture: down when it is dear, carefully up when it has been cheap for long. */
export class Quality {
  ratio: number; private cost = 8; private wait = 90; private good = 0; private roof: number; private readonly max: number; private readonly min: number;
  constructor(max: number) { this.max = this.roof = Math.min(2, max); this.min = Math.min(0.8, this.max); this.ratio = this.max; }
  /** ms: work for one picture (page + graphics card). True when the ratio has changed. */
  frame(ms: number): boolean {
    if (ms > 250) return false;                                 // a hidden tab, a debugger
    this.cost += (Math.min(ms, 60) - this.cost) * 0.08;
    if (--this.wait > 0) return false;
    if (this.cost > 14 && this.ratio > this.min) { this.roof = this.ratio; return this.go(this.ratio * clamp(Math.sqrt(12 / this.cost), 0.65, 0.9), 60); }
    this.good = this.cost < 7 ? this.good + 1 : 0;
    if (this.good > 300 && this.ratio * 1.12 < this.roof) return this.go(this.ratio * 1.12, 120);
    return false;
  }
  private go(r: number, wait: number) { this.ratio = clamp(r, this.min, this.max); this.wait = wait; this.good = 0; this.cost = 10; return true; }
}

// ───────────────────────── modules by name; a missing file is only missing, it does not break the build
const art = import.meta.glob<{ default: unknown }>(['../art/{dummy,crab,beetle,scorpion,dragon,hero,helper}.ts']), arenas = import.meta.glob<{ default: unknown }>(['../arena/*.ts', '!../arena/*.test.ts']);
async function bring<T>(from: typeof art, path: string, instead: () => T): Promise<T> {
  try {
    const get = from[path]; if (!get) throw new Error('no such module');
    return await ((await get()).default as () => Promise<T>)();
  } catch (e) { console.error(`stage: ${path} failed, a stand-in is shown.`, e); return instead(); }
}

export class Stage {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly camera = new PerspectiveCamera(CAMERA.fov, 16 / 9, 0.1, 400);
  /** Of the last load; null before it. */
  enemy: EnemyPlus | null = null; hero: HeroPlus | null = null; helper: Helper | null = null; arena: Arena | null = null;
  readonly fx = new Fx();
  private readonly canvas: HTMLCanvasElement; private readonly quality: Quality; private gpu: GpuTimer; private env!: WebGLRenderTarget;
  private lights: Lights; private readonly home = new PerspectiveCamera(CAMERA.fov, 16 / 9, 0.1, 400);
  private w = 0; private h = 0; private t = 0; private job = 0; private stop = 0; private shake = 0; private lean = 0; private leanY = 0; private push = 0; private orbit = 0; private wonAt = 0; private last = 0; private helperIn = 0;
  private readonly aim = new Vector3(); private readonly off = new Vector3(); private readonly ray = new Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    gl.toneMapping = ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.info.autoReset = true;
    this.quality = new Quality(devicePixelRatio || 1); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext);
    this.surround(); canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored);
    this.scene.background = new Color('#2B2E3C'); this.lights = setupLights(this.scene, 'workshop'); this.scene.environmentIntensity = this.lights.env;
    this.fx.root.visible = false; this.scene.add(this.fx.root); this.resize();
  }

  /** Called when the graphics card has dropped the page: nothing can be drawn for a while, the fight should wait. */
  onLost: () => void = () => {};
  private readonly lost = () => this.onLost();
  /** three.js sends shapes and textures again by itself; what was drawn once (the light from around) and the timer are ours. */
  private readonly restored = () => { this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; };
  private surround() { const pm = new PMREMGenerator(this.renderer); this.env = pm.fromScene(new RoomEnvironment(), 0.04); pm.dispose(); this.scene.environment = this.env.texture; }

  /** Builds everything for a level. The hero and the helper stay from one level to the next. A newer call wins over an older one. */
  async load(level: Pick<Level, 'id' | 'arena'>, o: LoadOptions = {}): Promise<void> {
    const job = ++this.job; let done = 0; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 5 * 0.95); return x; });
    o.onProgress?.(0);
    const [arena, enemy, hero, helper] = await Promise.all([
      step(bring<Arena>(arenas, `../arena/${level.arena satisfies ArenaId}.ts`, noArena as () => Awaited<ReturnType<MakeArena>>)),
      step(bring<EnemyRig>(art, `../art/${level.id satisfies EnemyId}.ts`, noEnemy as () => Awaited<ReturnType<MakeEnemy>>)),
      step(this.hero ? Promise.resolve(this.hero) : bring<HeroPlus>(art, '../art/hero.ts', noHero as () => Awaited<ReturnType<MakeHero>>)),
      step(this.helper ? Promise.resolve(this.helper) : bring<Helper>(art, '../art/helper.ts', noHelper)),
    ]);
    if (job !== this.job) { scrap(arena.root, this.renderer); scrap(enemy.root, this.renderer); return; }
    this.clear();
    this.arena = arena; this.enemy = enemy; this.hero = hero; this.helper = helper;
    enemy.root.position.set(...ENEMY_POS); hero.root.position.set(...HERO_POS); helper.root.position.set(-6, 2.4, -1.4);
    this.scene.add(arena.root, enemy.root, hero.root, helper.root);
    safely('hero', () => { hero.wear(o.rewards ?? []); hero.hand?.(o.hand ?? 'right'); if ('speaker' in hero) hero.speaker = helper.root; });
    this.lights.dispose(); this.lights = setupLights(this.scene, level.arena); this.lights.adopt(hero.root);
    this.scene.background = arena.haze; this.scene.fog = new Fog(arena.haze, arena.fog.near, arena.fog.far); this.scene.environmentIntensity = this.lights.env; this.renderer.toneMappingExposure = this.lights.exposure;
    this.fx.reset(); this.fx.root.visible = true; this.t = this.stop = this.shake = this.push = this.lean = this.leanY = this.wonAt = this.helperIn = 0; this.orbit = 1;
    this.frameCamera(0);
    // All shaders now, the invisible effects included, so that the first attack does not stutter.
    await Promise.race([this.renderer.compileAsync(this.scene, this.camera).catch((e) => console.error('stage: compile', e)), new Promise((r) => setTimeout(r, 6000))]);
    if (job !== this.job) return;
    this.renderer.render(this.scene, this.camera); this.last = 0;     // sends textures and shapes to the graphics card too
    o.onProgress?.(1);
  }

  /** One picture. dt in seconds since the last one. */
  render(view: BattleView, events: BattleEvent[], dt: number) { this.step(view, events, dt); this.draw(); }

  /** Moves everything without drawing (for pictures of a given moment). */
  step(view: BattleView, events: BattleEvent[], dt: number) {
    dt = clamp(dt, 0, 0.05); const { enemy, hero, arena, helper } = this; if (!enemy || !hero) return;
    for (const e of events) {
      if (e.type === 'cut') { this.stop = 0.075; this.shake = 0.6; }
      else if (e.type === 'blocked') this.shake = Math.max(this.shake, e.perfect ? 0.7 : 0.55);
      else if (e.type === 'hit') this.shake = 1;
      else if (e.type === 'won') this.wonAt = 1e-3;
    }
    // Hit-stop: for a moment the picture stands still; the fight itself goes on.
    const still = this.stop > 0; this.stop = Math.max(0, this.stop - dt); const d = still && this.stop > 0 ? 0 : dt; this.t += d;
    if (d > 0 || events.length) {
      safely('enemy', () => { enemy.says?.(view.beat?.kind === 'say' && view.beat.who === 'enemy' ? view.beat.text.en : null); enemy.update(view.enemy, this.t, d); }); safely('hero', () => hero.update(view, this.t, d));
      if (arena) safely('arena', () => arena.update(this.t, d));
      if (helper) safely('helper', () => this.moveHelper(helper, view, d));
    }
    this.moveCamera(view, dt);
    safely('fx', () => this.fx.update(view, events, { hero, enemy, camera: this.camera }, d)); this.lights.update(this.fx.gold, this.fx.flash);
  }
  draw() {
    // A new size wipes the canvas, so it is taken just before drawing, never after: otherwise one picture without the scene is shown.
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.applySize();
    const now = performance.now(), gap = now - this.last; this.last = now;
    this.gpu.begin(); this.renderer.render(this.scene, this.camera); this.gpu.end();
    // Without a timer on the graphics card only missed pictures tell: more than 20 ms from one to the next.
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8);
    if (gap < 250) this.quality.frame(ms);
  }

  /** Call when the window changes; the size is that of the canvas on the page (or of the window before it has one). */
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; const a = w / Math.max(1, h), { fov, back } = cameraFor(a);
    for (const c of [this.camera, this.home]) { c.aspect = a; c.fov = fov; c.updateProjectionMatrix(); }
    this.home.position.copy(POS).addScaledVector(AIM, -back); this.home.lookAt(this.aim.copy(POS).add(AIM)); this.home.updateMatrixWorld(); this.fx.bounds = boundsFor(a); this.applySize();
  }
  private applySize() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }

  /** Page pixels -> plane of the duel, in shoulder widths from the middle of the shoulders, y up. Uses the resting camera, so it does not shake. */
  clientToPlane = (x: number, y: number): { x: number; y: number } => {
    const r = this.canvas.getBoundingClientRect(), p = this.ray.set((x - r.left) / Math.max(1, r.width) * 2 - 1, 1 - (y - r.top) / Math.max(1, r.height) * 2, 0.5).unproject(this.home), o = this.home.position;
    const k = (DUEL_Z - o.z) / (p.z - o.z); return { x: (o.x + (p.x - o.x) * k) / SW, y: (o.y + (p.y - o.y) * k - CHEST) / SW };
  };

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored);
    this.job++; this.clear(); for (const o of [this.hero?.root, this.helper?.root]) if (o) { o.removeFromParent(); scrap(o, this.renderer); }
    this.hero = null; this.helper = null; this.fx.dispose(); this.lights.dispose(); this.env.dispose(); this.gpu.dispose(); this.renderer.dispose();
  }
  private clear() {
    for (const o of [this.arena?.root, this.enemy?.root]) if (o) { o.removeFromParent(); scrap(o, this.renderer); }
    this.arena = null; this.enemy = null; this.hero?.root.removeFromParent(); this.helper?.root.removeFromParent();
  }

  // ───────────────────────── camera and helper
  private moveCamera(v: BattleView, dt: number) {
    const s = v.sword && !v.sword.trouble ? v.sword : null, attack = v.beat?.kind === 'block' || v.beat?.kind === 'hold' ? v.beat : null;
    this.lean = damp(this.lean, s ? clamp(Math.cos(s.angle * RAD) * 0.5 + s.hilt.x * 0.3, -1, 1) : 0, 3.5, dt); this.leanY = damp(this.leanY, s ? clamp(Math.sin(s.angle * RAD), -1, 1) : 0, 3.5, dt);
    this.push = damp(this.push, attack ? 0.15 + 0.5 * ease(attack.k) : v.beat?.kind === 'cut' ? 0.45 : 0, attack ? 5 : 3, dt);
    this.shake *= Math.exp(-8 * dt); if (v.state === 'won') this.wonAt += dt; else this.wonAt = 0;
    const intro = v.state === 'intro' ? 1 - ease(v.enemy.since / 2300) : 0; this.orbit = dt > 0 ? damp(this.orbit, intro, intro > this.orbit ? 60 : 9, dt) : intro;
    this.frameCamera(this.orbit);
  }
  /** After the victory it moves round to the side of the free hand, so that hero and sword leave the face of the new friend free. */
  private frameCamera(intro: number) {
    const cam = this.camera, base = this.home.position, turn = 0.42 * intro - (this.hero?.left ? -0.3 : 0.3) * ease(this.wonAt / 3) * Math.sin(this.wonAt * 0.32), t = this.t, k = this.shake * this.shake;
    this.aim.copy(POS).addScaledVector(AIM, 8.2);                // = CAMERA.look
    this.off.copy(base).sub(this.aim); this.off.y += 1.1 * intro + 0.35 * ease(this.wonAt / 3); this.off.applyAxisAngle(UP, turn);
    cam.position.copy(this.aim).add(this.off).addScaledVector(AIM, this.push);
    cam.position.x += this.lean * 0.13 + k * 0.10 * Math.sin(t * 71); cam.position.y += this.leanY * 0.05 + k * 0.08 * Math.sin(t * 57 + 1);
    this.aim.x += this.lean * 0.05; cam.lookAt(this.aim); cam.updateMatrixWorld();
  }
  /** In the training he is always near, on the left; elsewhere he flies in only to say something. Out of the way of lines and plates. */
  private moveHelper(h: Helper, v: BattleView, dt: number) {
    const talks = v.beat?.kind === 'say' && v.beat.who === 'helper' && v.state !== 'paused', here = v.level.id === 'dummy' || talks || v.state === 'won', far = this.fx.bounds.x;
    this.helperIn = damp(this.helperIn, talks ? 2 : here ? 1 : 0, 4, dt); const k = this.helperIn, near = clamp(k - 1), p = h.root.position; h.root.visible = k > 0.03;
    p.set(-(far + 1.8) + (clamp(k) * 2.3 + near * 1.5) * (far / 4.9), 2.3 + 0.5 * (1 - clamp(k)) - 0.1 * near, -1.7 + 0.9 * near); h.root.rotation.y = 0.45 - 0.15 * near;
    h.update(this.t, dt, talks, v.state === 'won' || v.hero.mood === 'blocked' || v.hero.mood === 'cut' ? 'happy' : v.hero.mood === 'hurt' || v.state === 'lost' ? 'worried' : 'calm');
  }
}
const UP = new Vector3(0, 1, 0);

/** Milliseconds on the graphics card, measured now and then where the browser can do it. */
class GpuTimer {
  ms: number | null = null; private readonly gl: WebGL2RenderingContext; private readonly ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private q: WebGLQuery | null = null; private on = false; private n = 0;
  constructor(gl: WebGL2RenderingContext) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); }
  begin() {
    if (!this.ext) return; const { gl, ext } = this;
    if (this.q) {
      if (!gl.getQueryParameter(this.q, gl.QUERY_RESULT_AVAILABLE)) return;
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { const x = gl.getQueryParameter(this.q, gl.QUERY_RESULT) / 1e6; if (x > 0 && x < 500) this.ms = x; }
      gl.deleteQuery(this.q); this.q = null;
    }
    if (++this.n % 6 === 0) { this.q = gl.createQuery(); if (this.q) { gl.beginQuery(ext.TIME_ELAPSED_EXT, this.q); this.on = true; } }
  }
  end() { if (this.on && this.ext) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.on = false; } }
  dispose() { if (this.q) this.gl.deleteQuery(this.q); this.q = null; }
}

const said = new Set<string>();
/** One broken part must not stop the picture; it is reported once. */
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`stage: ${what}`, e); } } }
/** Frees the graphics memory. What is shared or kept in a cache is simply uploaded again when needed. */
function scrap(root: Object3D, gl: WebGLRenderer) {
  const mats = new Set<Material>();
  root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() : []) mats.add(x); (o as unknown as { dispose?: () => void }).dispose?.(); });
  for (const m of mats) { for (const x of Object.values(m)) if ((x as Texture | null)?.isTexture) (x as Texture).dispose(); for (const x of pictures(gl, m)) x.dispose(); m.dispose(); }
}

/** Pictures that a material uses only inside its own shader code (skies, water): three.js keeps them in the uniforms. */
function pictures(gl: WebGLRenderer, m: Material): Texture[] {
  const own = (gl.properties.get(m) as { uniforms?: Record<string, { value?: unknown }> }).uniforms ?? {};
  return Object.values(own).map((x) => x?.value as Texture | null).filter((x): x is Texture => !!x?.isTexture && [HTMLCanvasElement, HTMLImageElement, ImageBitmap].some((k) => x.image instanceof k));
}

// ───────────────────────── stand-ins
const flat = (color: string) => new MeshStandardMaterial({ color, roughness: 0.6 });
const solid = (g: CapsuleGeometry | BoxGeometry | SphereGeometry, c: string, x: number, y: number, z: number, to: Object3D) => { const m = new Mesh(g, flat(c)); m.position.set(x, y, z); m.castShadow = true; to.add(m); return m; };
function noArena(): Arena {
  const root = new Group(), f = new Mesh(new CircleGeometry(60, 48).rotateX(-Math.PI / 2), flat('#6E6A74')); f.receiveShadow = true; f.position.z = FLOOR.z; root.add(f);
  return { root, haze: new Color('#7F8896'), fog: { near: 20, far: 60 }, update() {} };
}
function noEnemy(): EnemyRig {
  const root = new Group(), body = new Group(); root.add(body); solid(new BoxGeometry(4, 3.6, 2.4), COLORS.stone, 0, 2.2, 0, body);
  for (const s of [-1, 1]) solid(new SphereGeometry(0.45), '#FFFFFF', s * 0.9, 3, 1.1, body);
  return {
    root, muzzle: (_a, out) => out.set(0, 4.2, 1.3).applyMatrix4(body.matrixWorld), plate: (i, out) => out.set((i % 3 - 1) * 1.2, 2, 1.4).applyMatrix4(body.matrixWorld),
    update(v, t) { body.rotation.z = v.mood === 'dizzy' ? 0.12 * Math.sin(t * 3) : 0; body.position.set(0, v.mood === 'defeated' ? -0.8 : 0.05 * Math.sin(t * 2), v.mood === 'windup' ? v.k * 0.6 : 0); root.updateWorldMatrix(true, true); },
  };
}
function noHero(): HeroRig {
  const root = new Group(), sword = new Group(); root.add(sword); solid(new CapsuleGeometry(0.34, 0.6), COLORS.heroCream, 0, 0.75, -0.4, root); solid(new SphereGeometry(0.4), COLORS.heroCream, 0, 1.5, -0.4, root);
  const blade = new Mesh(new BoxGeometry(0.2, BLADE, 0.06), new MeshBasicMaterial({ color: COLORS.light, toneMapped: false })); blade.position.y = BLADE / 2; sword.add(blade);
  const hilt = new Vector3(), tip = new Vector3(); let a = 60;
  return { root, hilt, tip, wear() {}, update(v) { if (v.sword && !v.sword.trouble) a = v.sword.angle; sword.position.set(0.5, 1.6, DUEL_Z); sword.rotation.z = (a - 90) * RAD; root.updateWorldMatrix(true, true); hilt.set(0, 0, 0).applyMatrix4(sword.matrixWorld); tip.set(0, BLADE, 0).applyMatrix4(sword.matrixWorld); } };
}
function noHelper(): Helper { const root = new Group(); solid(new SphereGeometry(0.3), COLORS.heroOrange, 0, 0, 0, root); return { root, update() {} }; }
