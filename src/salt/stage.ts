/** The picture of the trial: bridge (world.ts), camera (camera.ts), the hero of the road (src/drum-nou/art/hero.ts) and what the leap does to the air round him. */
import { STRETCH } from '../pod/art/town-look.ts';
import { Color, CustomToneMapping, PCFShadowMap, PMREMGenerator, Scene, Vector3, WebGLRenderer, type Object3D } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp01 } from '../comun/load.ts';
import { HUE } from '../comun/fx/glsl.ts';
import { Sparks } from '../comun/fx/sparks.ts';
import makeHero from '../drum-nou/art/hero.ts';
import { fakeRoad } from '../drum-nou/fake.ts';
import type { RoadHeroRig } from '../drum-nou/look.ts';
import type { RoadView, Thing } from '../drum-nou/types.ts';
import { Quality } from '../joc/view/stage.ts';
import { WalkCamera } from './camera.ts';
import { isLeap } from './leap.ts';
import { LeapFx } from './show/fx.ts';
import { SPEED, type WalkEvent, type WalkView } from './walk.ts';
import { makeWorld, type World } from './world.ts';

type Loose<T> = { -readonly [K in keyof T]: T[K] };
export type Acting = Loose<Omit<RoadView, 'things'>> & { things: Thing[] };
/** The view of the road, written from that of the trial: the hero and the sound of the road know nothing else. */
export const acting = (): Acting => { const r = fakeRoad(0); return { ...r, things: [], lamps: [], hero: { ...r.hero } }; };
export function act(v: WalkView, o: Acting) {
  const h = v.hero, l = v.leap, H = o.hero; o.now = v.now; o.time = v.time; o.pace = v.pace; o.state = v.state === 'lost' ? 'play' : v.state; o.why = v.why; o.part = 0; o.at = v.state === 'won' ? 'gate' : 'run'; o.progress = clamp01(h.z / v.end); o.sword = v.sword; o.light = Math.min(0.99, l.light);
  H.x = 0; H.z = h.z; H.y = Math.max(0, h.y); H.speed = h.speed; H.stumble = h.stumble; H.lean = h.lean; H.act = h.act; H.since = h.since; H.k = h.u;
  if (h.act === 'jump') H.since = h.u * 0.72;
  if (v.state === 'won') { H.act = 'won'; H.since = h.since; }
  o.leap = l; if (l.holds && l.phase !== 'near') { H.y = h.y; H.act = 'move'; H.speed = 0; }
  o.things.length = 0; for (let i = 0; i < v.bars.length; i++) { const b = v.bars[i], left = (b.z - h.z) / SPEED; if (left > 3 || left < -1) continue; o.things.push({ id: i + 1, kind: b.kind, x: 0, y: b.kind === 'log' ? 0.35 : 1.6, z: b.z, places: [-1, 0, 1], group: i, left: b.state === 'coming' ? left : Math.min(left, -0.01), k: clamp01(1 - left / 3), state: b.state === 'coming' ? 'coming' : b.state, since: Math.max(0, -left), degrees: 0 }); }
}

const DUST = new Color(0.72, 0.62, 0.70), P = new Vector3();
export class WalkStage {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly eye = new WalkCamera(); hero: RoadHeroRig | null = null; world: World | null = null; onLost: () => void = () => {};
  readonly road = acting(); private readonly quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); private readonly time = { value: 0 }; private readonly sparks = new Sparks(this.time, 300); private readonly high = new LeapFx();
  private w = 0; private h = 0; private last = 0;
  constructor(canvas: HTMLCanvasElement) {
    const gl = this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.toneMapping = CustomToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; const p = new PMREMGenerator(gl); this.scene.environment = p.fromScene(new RoomEnvironment(), 0.04).texture; p.dispose(); this.scene.environmentIntensity = 0.5; this.scene.background = STRETCH[1].mid.clone();
    this.scene.add(this.sparks.mesh, this.high.root); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.onLost(); }); this.resize();
  }
  async load(o: { rewards: string[]; hand: 'left' | 'right'; onProgress?: (k: number) => void }, v: WalkView) {
    const [hero, world] = await Promise.all([makeHero(), makeWorld(v)]); o.onProgress?.(0.7); this.hero = hero; this.world = world; hero.wear(o.rewards); hero.hand(o.hand); this.scene.add(hero.root, world.root); this.high.follow(hero.root);
    this.render(v, [], 0.016); const free: Object3D[] = []; this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } }); await this.renderer.compileAsync(this.scene, this.eye.camera).catch(() => {}); this.render(v, [], 0.016); for (const x of free) x.frustumCulled = true; o.onProgress?.(1);
  }
  wake() {} sleep() {}
  reset() { this.eye.snap(); this.sparks.clear(); this.high.reset(); this.world?.reset(); }
  aside(on: boolean) { this.eye.aside(on); }

  private event(e: WalkEvent, v: WalkView) {
    const z = v.hero.z, s = this.sparks; if (isLeap(e)) this.high.onEvent(e, v.leap);
    else if (e.type === 'land') s.dust(0, z, 7, 2.4, DUST, 0.35, 0.6); else if (e.type === 'stumble') { s.burst(P.set(0, e.what === 'log' ? 0.4 : 1.6, z + 0.4), 14, 5, HUE.cream, 0.05, 0.4); }
  }
  render(v: WalkView, events: readonly WalkEvent[], dt: number) {
    const { hero, world } = this; if (!hero || !world) return; dt = v.state === 'paused' ? 0 : Math.min(0.1, dt); this.time.value += dt * Math.max(0.2, v.pace); for (const e of events) this.event(e, v);
    act(v, this.road); hero.update(this.road, this.road.time, dt);
    for (const e of events) this.eye.onEvent(e); this.eye.update(v, dt || 1e-4); this.high.update(v.leap, dt, this.eye.leap, this.w / Math.max(1, this.h)); world.update(v, this.time.value, dt, hero, this.eye.camera); this.sparks.flush(); this.draw();
  }
  private draw() { if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size(); const t = performance.now(), gap = t - this.last; this.last = t; this.renderer.render(this.scene, this.eye.camera); if (gap < 250) this.quality.frame(gap > 20 ? gap : Math.min(performance.now() - t, 8)); }
  get cost() { const i = this.renderer.info.render; return { gpu: null, calls: i.calls, triangles: i.triangles }; }
  resize() { const w = this.renderer.domElement.clientWidth || innerWidth, h = this.renderer.domElement.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.eye.resize(w, h); this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
}
