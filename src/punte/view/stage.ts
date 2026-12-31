/**
 * The picture of the way to the gate behind one door. Same outside as src/carabus/view/stage.ts, whose light and tone it shares, so that the fight can go on from its last picture:
 *   const show = new BridgeShow(canvas | WebGLRenderer of another game); await show.load({ rewards, hand, onProgress });  show.render(view, events, dt);
 * Hero, thief and the small thieves: src/drum-nou/art; what must be dodged: art/things.ts; the epic leap: src/salt/show; the beetle: src/carabus/art. They stay as they are.
 */
import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, PCFShadowMap, PMREMGenerator, PointLight, Scene, Vector3, WebGLRenderer, type Light, type Material, type Object3D, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BeetleRig } from '../../carabus/art/beetle.ts';
import { Beetle } from '../../carabus/sim.ts';
import type { BeetleAct, BeetleView } from '../../carabus/types.ts';
import makeHero from '../../drum-nou/art/hero.ts';
import makeThief from '../../drum-nou/art/thief.ts';
import makeThings from '../../drum-nou/art/things.ts';
import type { RoadHeroRig, RoadThings, ThiefRig } from '../../drum-nou/look.ts';
import type { RoadEvent, RoadView } from '../../drum-nou/types.ts';
import { Quality } from '../../joc/view/stage.ts';
import { isLeap } from '../../salt/leap.ts';
import { LeapFx } from '../../salt/show/fx.ts';
import { isHeavy, makeHeavy, type Heavy } from '../art/things.ts';
import { Bubble, Torch } from '../art/torch.ts';
import { makeWorld, type World } from '../art/world.ts';
import { BridgeBot, GOOD } from '../bot.ts';
import { Bridge } from '../sim.ts';
import { HOME } from '../tuning.ts';
import type { BridgeEvent, BridgeView, Part, Runner, Thing } from '../types.ts';
import { BridgeCamera } from './camera.ts';
import { Fx } from './fx.ts';

export interface Spot { x: number; y: number; shown: boolean }
const EXPOSURE = 1.08, ACT: Record<Runner['act'], BeetleAct> = { gone: 'idle', flee: 'charge', stomp: 'idle', laugh: 'laugh', wait: 'idle', startle: 'startle' };

/** The beetle of the fight on the road: he runs ahead of the hero, or stands beyond a gap and faces him. His own world is turned as that of the fight. */
class Ahead {
  readonly cage = new Group(); readonly rig: BeetleRig; private readonly v: BeetleView = structuredClone(new Beetle({ seed: 1, round: 0 }).view); private act: Runner['act'] = 'gone'; private lastZ = 0;
  constructor(rig: BeetleRig) { this.rig = rig; this.cage.add(rig.root, rig.floor); this.cage.visible = false; // dark violet before a violet gate in violet air: he keeps his own colours, however far he is
    rig.root.traverse((o) => { for (const m of [(o as Mesh).material ?? []].flat() as (Material & { fog?: boolean })[]) if (m.fog) { m.fog = false; m.needsUpdate = true; } }); }
  reset() { this.act = 'gone'; this.rig.reset(); this.cage.visible = false; }
  update(v: BridgeView, t: number, dt: number) {
    const b = v.beetle, far = b.z - v.hero.z; this.cage.visible = b.act !== 'gone' && far < 75 && far > -8; if (!this.cage.visible) { this.act = 'gone'; return; } const away = b.act === 'flee', was = this.act;
    if (was !== b.act) { this.act = b.act; if (was === 'gone' || away !== (was === 'flee') || Math.abs(b.z - this.lastZ) > 3) this.rig.reset(); if (away) this.cage.position.z = b.z; else this.cage.position.z = b.z - HOME; this.cage.rotation.y = away ? 0 : Math.PI; }
    this.lastZ = b.z; const q = this.v, x = q.beetle; q.time = t; q.state = 'play'; q.scene = b.act === 'stomp' || b.act === 'wait' ? 'intro' : 'play'; q.round = 0; x.act = ACT[b.act]; x.since = b.since; x.past = 1; x.ask = 'charge'; x.x = away ? 0.5 * Math.sin(b.since * 2) : 0; x.y = b.act === 'stomp' || b.act === 'wait' ? 0.9 * Math.abs(Math.sin(b.since * 7)) : 0; x.z = away ? b.z - this.cage.position.z : -HOME; this.rig.update(q, t, dt);
  }
}

export class BridgeShow {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new BridgeCamera(); readonly spots: { speaker: Spot } = { speaker: { x: 0, y: 0, shown: false } };
  hero: RoadHeroRig | null = null; things: RoadThings | null = null; heavy: Heavy | null = null; private readonly small: { v: RoadView; things: Thing[] } = { v: null as unknown as RoadView, things: [] }; thief: ThiefRig | null = null; world: World | null = null; ahead: Ahead | null = null; onLost: () => void = () => {}; readonly fx = new Fx(); readonly high = new LeapFx({ lamp: false }); private readonly torch = new Torch(); private readonly bubble = new Bubble(); /** lifts the beaten thief off a wall that has just fallen */ private readonly lift = new Group(); /** 0 .. 1: he moves over to the wall at the right; the sign of the leap stands at the left */ private over = 0; private beaten = false;
  private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: ReturnType<typeof settings> | null = null; private awake = true; private w = 0; private h = 0; private last = 0; private job = 0; private bent = NaN; private t = 0; private readonly p = new Vector3(); private gleam = 1.6;
  private readonly key = new DirectionalLight('#FFBE90', 1.75); private readonly rim = new DirectionalLight('#FF7FA0', 1.7); private readonly sky = new HemisphereLight('#8E7AD8', '#4A2A44', 0.62); private readonly door = new PointLight('#FFA850', 0, 26, 1.3); private readonly glow = new PointLight('#8FF4FF', 1.6, 7, 1.7);
  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; this.awake = this.own; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); this.scene.environmentIntensity = 0.17; this.scene.background = new Color('#3a1f4e');
    const k = this.key; k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.03; k.shadow.radius = 3; Object.assign(k.shadow.camera, { left: -9, right: 9, top: 9, bottom: -8, near: 0.5, far: 34 });
    this.scene.add(k, k.target, this.rim, this.rim.target, this.sky, this.door, this.glow, this.fx.root, this.high.root, this.torch.root, this.bubble.mesh);
    canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  wake() { this.was ??= settings(this.renderer); this.awake = true; this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!this.own) this.awake = false; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.outputColorSpace = w.output; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; };
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  async load(o: { rewards: string[]; hand: 'left' | 'right'; onProgress?: (share: number) => void }): Promise<void> {
    const job = ++this.job; let done = 0, fresh = false; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 6 * 0.7); return x; }); o.onProgress?.(0);
    if (!this.world) {
      const [world, rig, hero, things, thief, heavy] = await Promise.all([step(makeWorld()), step(BeetleRig.make()), step(makeHero()), step(makeThings()), step(makeThief()), step(makeHeavy()), this.torch.load()]); if (job !== this.job) return; fresh = true; Object.assign(this, { world, hero, things, heavy, thief, ahead: new Ahead(rig) });
      this.scene.add(world.root, this.ahead!.cage, things.root, heavy.root, this.lift, hero.root); this.scene.background = world.haze; this.scene.fog = new Fog(world.haze, 30, 150); this.lift.add(thief.root); this.high.follow(hero.root);
    }
    this.hero!.wear(o.rewards); this.hero!.hand(o.hand); this.reset(); if (fresh) await this.warm(job, o.onProgress); if (job !== this.job) return; this.last = 0; o.onProgress?.(1);
  }
  /** Every shader and buffer now, played by the bot into two points of the canvas: nothing stutters when it is seen for the first time. */
  private async warm(job: number, tell?: (share: number) => void) {
    const gl = this.renderer, borrowed = !this.awake; if (borrowed) this.wake(); const free: Object3D[] = [], hidden: Object3D[] = [], cam = this.view.camera, back = () => { for (const x of free) x.frustumCulled = true; for (const x of hidden) x.visible = false; free.length = hidden.length = 0; };
    try {
      gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2);
      for (const part of [0, 1, 2] as Part[]) {
        const g = new Bridge({ seed: 3, part, only: true }), b = new BridgeBot({ seed: 3, skill: GOOD }); let now = 1e6; g.start(now); this.reset();
        for (let i = 0; i < 9; i++) {
          for (let j = 0; j < 100; j++) { now += 1000 / 30; for (const x of b.poll(now, g.view)) g.push(x); g.tick(now); } this.step(g.view, g.drain(), 0.03);
          if (i === 4) { this.fx.warm(); this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } if (!x.visible && !(x as Light).isLight) { x.visible = true; hidden.push(x); } }); await Promise.race([gl.compileAsync(this.scene, cam).catch((e) => console.error('punte stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; safely('first picture', () => gl.render(this.scene, cam)); back(); }
          safely('first pictures', () => gl.render(this.scene, cam)); if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0)); if (job !== this.job) return;
        } tell?.(0.8 + 0.06 * (part + 1));
      }
    } finally { back(); gl.setScissorTest(false); this.reset(); if (borrowed) this.sleep(); }
  }
  reset() { this.beaten = false; this.over = 0; this.view.snap(); this.bent = NaN; this.fx.clear(); this.high.reset(); this.bubble.reset(); this.things?.reset(); this.heavy?.reset(); this.thief?.reset(); this.ahead?.reset(); this.world?.reset(); }

  render(v: BridgeView, events: readonly BridgeEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  step(v: BridgeView, events: readonly BridgeEvent[], dt: number) {
    const { hero, things, thief, world, ahead, fx } = this; if (!hero || !things || !thief || !world || !ahead) return; dt = v.state === 'paused' ? 0 : Math.min(0.1, Math.max(0, dt)); const cam = this.view.camera, road = v as unknown as RoadView, h = v.hero;
    const first = Number.isNaN(this.bent), gone = first || v.time < this.bent ? dt : v.time - this.bent; this.bent = v.time; const step = dt ? Math.min(0.1, Math.max(gone, dt * (v.state === 'won' ? 1 : 0.12))) : 0; this.t += step; const t = this.t, own = events.filter((e) => !isLeap(e)) as unknown as RoadEvent[];
    safely('world', () => { world.lay(v); for (const e of events) world.onEvent(e, v); this.p.lerpVectors(hero.hilt, hero.tip, 0.6); world.update(v, t, step, this.p, 0.9 + fx.flash); });
    safely('hero', () => { hero.update(road, t, step); });
    safely('things', () => { const q = this.small; q.things.length = 0; for (const o of v.things) if (!isHeavy(o)) q.things.push(o); q.v = Object.assign(Object.create(null) as RoadView, road, { things: q.things }); for (const e of own) if (!('kind' in e) || !isHeavy(e as unknown as Thing)) things.onEvent(e, q.v); things.update(q.v, t, step, cam); });
    safely('heavy', () => { for (const e of events) this.heavy!.onEvent(e); this.heavy!.update(v, t, step, cam); });
    safely('thief', () => { for (const e of own) thief.onEvent(e, road); thief.update(road, v.things.find((o) => o.kind === 'thief') ?? null, t, step); const g = v.gaps[v.part]!, over = g.since > 0.3 && !v.things.some((o) => o.kind === 'thief') && thief.point('body', this.p).z > g.edge - 1.5; this.lift.position.y = over ? this.lift.position.y + step * (1.5 + 2.5 * this.lift.position.y) : 0; this.lift.visible = this.lift.position.y < 12;
      for (const e of events) if (e.type === 'bonk') { this.beaten = true; this.over = 0; } else if (e.type === 'part') { this.beaten = false; this.over = 0; } if (this.beaten && (this.over > 0 || thief.point('body', this.p).x > 0.7)) this.over = Math.min(1, this.over + step / 0.8); const k = this.over * this.over * (3 - 2 * this.over); this.lift.position.x = -2 * 4.78 * k; this.lift.position.y += 2.2 * Math.sin(Math.PI * k) * (over ? 0 : 1); });
    safely('beetle', () => ahead.update(v, t, step));
    safely('camera', () => { for (const e of events) this.view.onEvent(e, v); this.view.update(v, dt || 1e-5, !!world.splashAt); });
    safely('leap', () => { for (const e of events) if (isLeap(e)) this.high.onEvent(e, v.leap); this.high.update(v.leap, dt, this.view.leap, cam.aspect); });
    safely('shield', () => { for (const e of events) this.bubble.onEvent(e); this.bubble.update(v, hero.chest, t, dt, cam); this.torch.update(v, t, cam); });
    safely('fx', () => fx.update(v, events, hero, world, Math.max(step, dt * 0.35)));
    safely('light', () => {
      const z = h.z, l = v.leap, L = world.late, up = l.flying ? Math.max(0, h.y) : 0; this.key.position.set(-5.5, 10 + up, z - 6); this.key.target.position.set(0, 1 + up, z + 5); this.rim.position.set(-9, 6, z + 15); this.rim.target.position.set(0, 1.5, z + 4); this.key.color.set('#FFC08A').lerp(C.set('#FFBE90'), L); this.key.intensity = 2.15 - 0.4 * L; this.sky.intensity = 0.8 - 0.18 * L;
      const end = v.gaps[2]!.land; this.door.position.set(0, 3.2, end + 14.6); this.door.intensity = 34 * world.gate.warm; this.p.lerpVectors(hero.hilt, hero.tip, 0.6); this.gleam += ((l.phase === 'gather' ? 5 + 22 * l.light : l.flying && l.kind === 'epic' ? 9 : 1.6 * (1 + fx.flash)) - this.gleam) * (1 - Math.exp(-9 * dt)); this.glow.intensity = this.gleam; this.glow.position.copy(this.p);
      const f = this.scene.fog as Fog; f.near = world.fog.near; f.far = world.fog.far;
    });
    this.renderer.toneMappingExposure = EXPOSURE * (1 + 0.25 * Math.min(1, fx.flash)); const b = v.beetle, who = v.things.find((o) => o.kind === 'thief'); if (who) this.p.set(who.x, who.y + 0.7, who.z); else this.p.set(0, 3.6, b.z); this.screen(this.p, this.spots.speaker); if (!who && (b.act === 'gone' || b.z - h.z > 60)) this.spots.speaker.shown = false;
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
const C = new Color();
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
function safely(what: string, f: () => void) { try { f(); } catch (e) { if (!said.has(what)) { said.add(what); console.error(`punte stage: ${what}`, e); } } }
