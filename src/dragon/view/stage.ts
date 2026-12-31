/**
 * The picture of level 5, behind one door (contract PartStage): the ball game with the dragon on the bridge above the clouds.
 *   const show = new SunShow(canvas); await show.load({ rewards, hand, onProgress });      // or with the WebGLRenderer of another game: then wake() before the first picture and sleep() after the last
 *   each picture:  show.render(game.view, game.drain(), dt);          // dt: real seconds; slow motion comes from view.time and view.pace
 * Borrowed: hero of src/garzi, dragon and bridge of src/joc (told what to do by adapt.ts), marks and sparks of src/comun/fx. Own: suns, coal, fires, tail, sky (../art).
 * Everything has one true size, at any distance.
 */
import { ACESFilmicToneMapping, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, PCFShadowMap, PMREMGenerator, PointLight, Scene, Vector3, WebGLRenderer, type Material, type Object3D, type ShaderMaterial, type Texture, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PartScene, PartStage } from '../../comun/part-game.ts';
import { clamp, damp, ease, HUE, rnd, u } from '../../comun/fx/glsl.ts';
import { LIE, MARK, Marks } from '../../comun/fx/marks.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import type { GuardsHeroRig } from '../../garzi/look.ts';
import { Ribbon } from '../../garzi/view/fx/ribbon.ts';
import makeHero from '../../garzi/art/hero.ts';
import makeBridge from '../../joc/arena/bridge.ts';
import makeDragon from '../../joc/art/dragon.ts';
import { Quality } from '../../joc/view/stage.ts';
import type { Arena, EnemyRig } from '../../joc/types.ts';
import { coalMaterial, makeCoal } from '../art/coal.ts';
import { Dawn } from '../art/dawn.ts';
import { Stream, Wave } from '../art/fire.ts';
import { SunBody, type SunFace } from '../art/sun.ts';
import { Tail } from '../art/tail.ts';
import { Trail } from '../art/trail.ts';
import { COAL_R, FIRE, PLACE, SUN_R } from '../tuning.ts';
import type { DangerView, SunEvent, SunGameView, SunView } from '../types.ts';
import { DragonWords, HeroWords } from './adapt.ts';
import { SunCamera } from './camera.ts';

const EXPOSURE = 1, SOOT = new Color(0.11, 0.1, 0.13), ASH = new Color(0.32, 0.3, 0.36), BLUE = new Color(0.1, 0.45, 0.95), NIGHT = new Color(0.03, 0.08, 0.22);
/** The rig stands a little behind the place of the rules: his muzzle reaches far forward. */
const BEHIND = 1.5, GREAT_R = 1.75;
interface Ball { body: SunBody; trail: Trail; off: Vector3; state: string }
interface Lump { mesh: Mesh; gone: { value: number }; id: number; turn: number; z: number; soot: number }

export class SunShow implements PartStage<SunGameView, SunEvent> {
  readonly renderer: WebGLRenderer; readonly scene = new Scene(); readonly view = new SunCamera(); readonly camera = this.view.camera; readonly spots = { hero: { x: 0, y: 0 }, dragon: { x: 0, y: 0 } };
  hero: GuardsHeroRig | null = null; dragon: EnemyRig | null = null; arena: Arena | null = null;
  /** The graphics card dropped the page: the game should wait / it is back. */
  onLost: () => void = () => {}; onRestored: () => void = () => {};
  private readonly own: boolean; private readonly canvas: HTMLCanvasElement; private was: Settings | null = null; private readonly quality: Quality; private gpu: GpuTimer; private env: WebGLRenderTarget | null = null; private w = 0; private h = 0; private last = 0; private job = 0; private clock = NaN; private dawnAt = 0;
  private readonly time = u(0); private readonly marks = new Marks(this.time, 72); private readonly sparks = new Sparks(this.time, 640); private readonly blade = new Ribbon(this.time, HUE.ice, BLUE, NIGHT, 0.22);
  private readonly key = new DirectionalLight('#FFD8A6', 2.5); private readonly rim = new DirectionalLight('#FF9A5C', 2.2); private readonly hemi = new HemisphereLight('#FFDCC2', '#6E4640', 0.65); private readonly glow = new PointLight('#8FF4FF', 1.6, 6, 1.8); private readonly warm = new PointLight('#FFB04A', 0, 9, 1.6);
  private readonly balls: Ball[] = Array.from({ length: 4 }, (_, i) => ({ body: new SunBody(SUN_R, i * 1.7), trail: new Trail(this.time), off: new Vector3(), state: '' })); private readonly great = new SunBody(GREAT_R, 5); private greatIn = 0; private sent = -1; private readonly greatAt = new Vector3(0, 1, -7);
  private readonly lumps: Lump[]; private readonly waves = [new Wave(), new Wave()]; private readonly stream = new Stream(); private streamAge = -1; private streamEnd = 0; private broken = 0; private tail: Tail | null = null; private readonly sky = new Dawn(); private readonly lair = new Group(); private readonly fx = new Group();
  private readonly heroWords = new HeroWords(); private readonly dragonWords = new DragonWords(); private readonly mouth = new Vector3(0, 4, -6); private readonly heart = new Vector3(0, 3, -8); private ember = 0; private quiet = true; private flash = 0; private readonly at = { x: 0, y: 0, shown: false }; private claw: Object3D | null = null; private chest: Object3D | null = null; private head: Object3D | null = null; private jaw: Object3D | null = null; private gape = 0; private tailX = 0; /** the hero's shield of light; the rig also throws it with every blow of a batter, which would only confuse here */ private guard: Object3D | null = null;

  constructor(on: HTMLCanvasElement | WebGLRenderer) {
    this.own = !(on instanceof WebGLRenderer); const gl = this.renderer = on instanceof WebGLRenderer ? on : new WebGLRenderer({ canvas: on, antialias: true, powerPreference: 'high-performance' }), canvas = this.canvas = gl.domElement; if (this.own) this.ours();
    this.quality = new Quality(Math.min(1.5, devicePixelRatio || 1)); this.gpu = new GpuTimer(gl.getContext() as WebGL2RenderingContext); this.surround(); const s = this.scene; s.environmentIntensity = 0.3; s.background = new Color('#CC8896'); s.fog = new Fog('#CC8896', 12, 96);
    const key = this.key; key.position.set(8, 9, 3); key.target.position.set(0, 1, -4); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 0.5, far: 40 }); this.rim.position.set(-8, 6, -17); this.rim.target.position.set(0, 1, -4);
    this.lumps = [3, 8].map((n) => { const gone = u(0); return { mesh: makeCoal(n, coalMaterial(gone)), gone, id: -1, turn: 0, z: 0, soot: 0 }; });
    this.fx.add(this.sky.root, this.marks.mesh, this.sparks.mesh, this.blade.mesh, this.great.root, this.stream.root, ...this.waves.map((x) => x.root), ...this.lumps.map((x) => x.mesh), ...this.balls.flatMap((b) => [b.body.root, b.trail.mesh]));
    s.add(key, key.target, this.rim, this.rim.target, this.hemi, this.glow, this.warm, this.lair, this.fx); canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored); this.resize();
  }
  private ours() { const gl = this.renderer; gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = EXPOSURE; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; }
  /** The renderer is ours from now on / belongs to the others again, exactly as they left it. */
  wake() { this.was ??= settings(this.renderer); this.ours(); this.last = 0; this.w = 0; this.resize(); }
  sleep() { const w = this.was, gl = this.renderer; this.was = null; if (!w) return; gl.toneMapping = w.tone; gl.toneMappingExposure = w.exposure; gl.shadowMap.enabled = w.shadow; gl.shadowMap.type = w.kind; gl.outputColorSpace = w.output; gl.setClearColor(w.clear, w.alpha); if (gl.getPixelRatio() !== w.ratio) gl.setPixelRatio(w.ratio); }
  private readonly lost = (e: Event) => { e.preventDefault(); this.onLost(); };
  private readonly restored = () => { this.env = null; this.surround(); this.gpu = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext); this.last = 0; this.onRestored(); };
  private surround() { this.env?.dispose(); const p = new PMREMGenerator(this.renderer); this.env = p.fromScene(new RoomEnvironment(), 0.04); p.dispose(); this.scene.environment = this.env.texture; }

  /** Loads everything once; a second call only changes rewards and hand, and starts the picture afresh. */
  async load(o: PartScene): Promise<void> {
    const job = ++this.job; let done = 0; const step = <T,>(p: Promise<T>) => p.then((x) => { if (job === this.job) o.onProgress?.(++done / 3 * 0.85); return x; }); o.onProgress?.(0);
    if (!this.hero) {
      const [arena, hero, dragon] = await Promise.all([step(makeBridge()), step(makeHero()), step(makeDragon())]); if (job !== this.job) { for (const x of [arena, hero, dragon]) scrap(x.root); return; }
      const turn = hero.hand; hero.hand = (h) => { turn.call(hero, h); this.sided(h); };      // the game changes the hand through the hero
      this.arena = arena; this.hero = hero; this.dragon = dragon; this.scene.background = arena.haze; this.scene.fog = new Fog(arena.haze, arena.fog.near, arena.fog.far); this.tail = new Tail(dragon.root); this.chest = dragon.root.getObjectByName('chest') ?? null; this.head = dragon.root.getObjectByName('head') ?? null; this.jaw = dragon.root.getObjectByName('jaw') ?? null; hero.root.traverse((x) => { const m = (x as Mesh).material as ShaderMaterial | undefined; if (m?.uniforms?.burst && m.uniforms.rise) { this.guard = x; x.renderOrder = 9; } }); this.lair.add(dragon.root); this.scene.add(arena.root, hero.root, this.tail.root);
    }
    this.hero.wear(o.rewards); this.hero.hand(o.hand);  this.reset();
    // every shader now, also of what is not seen yet
    const free: Object3D[] = [], hidden: Object3D[] = []; this.fx.traverse((x) => { if (!x.visible) { x.visible = true; hidden.push(x); } }); this.scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; free.push(x); } });
    await Promise.race([this.renderer.compileAsync(this.scene, this.camera).catch((e) => console.error('dragon stage: compile', e)), new Promise((r) => setTimeout(r, 8000))]); if (job !== this.job) return; o.onProgress?.(0.95);
    this.renderer.render(this.scene, this.camera); for (const x of free) x.frustumCulled = true; for (const x of hidden) x.visible = false; this.last = 0; o.onProgress?.(1);
  }
  /** Everything that keeps out of the way of the sword. */
  private sided(h: 'left' | 'right') { const side = this.heroWords.hand = this.view.hand = this.dragonWords.hand = h === 'left' ? -1 : 1; this.claw = this.dragon?.root.getObjectByName(side > 0 ? 'hand_L' : 'hand_R') ?? null; }
  /** A new game: nothing is left of the last one. */
  reset() {
    this.marks.clear(); this.sparks.clear(); this.blade.clear(); this.view.snap(); this.heroWords.reset(); this.dragonWords.reset(); this.sky.reset(); this.clock = NaN; this.quiet = true; this.flash = this.greatIn = 0; this.sent = this.streamAge = -1; this.great.end(); this.stream.root.visible = false;
    for (const b of this.balls) { b.body.end(); b.trail.clear(); b.state = ''; } for (const l of this.lumps) { l.id = -1; l.mesh.visible = false; } for (const w of this.waves) w.root.visible = false;
  }

  /** One picture. dt: real seconds since the last one. */
  render(v: SunGameView, events: readonly SunEvent[], dt: number) { this.step(v, events, dt); this.draw(); }
  /** Moves everything without drawing (for pictures of a given moment). */
  step(v: SunGameView, events: readonly SunEvent[], dt: number) {
    const { hero, dragon, arena } = this; if (!hero || !dragon || !arena) return; dt = v.state === 'paused' ? 0 : clamp(dt, 0, 0.1); if (v.time < this.clock - 0.01) this.reset();
    // the game has its own clock; light runs on a little faster in slow motion and through a hit-stop
    const t = v.time, bent = Number.isNaN(this.clock) ? 0 : clamp(t - this.clock, 0, 0.1); this.clock = t; this.time.value += dt * Math.max(0.35, Math.min(1, v.pace)); this.flash = damp(this.flash, 0, 9, dt);
    const h = this.heroWords.update(v, events); hero.update(h, t, dt); if (this.guard && !v.hero.shield) this.guard.visible = false; this.drake(v, t, bent); this.view.update(v, events, dt); arena.update(t, dt);
    this.suns(v, bent); this.things(v, events, t, bent); this.end(v, events, t, dt, bent); for (const e of events) this.on(e, v);
    const cut = h.hero.act === 'slash' && h.hero.since > 0.03 && h.hero.since < 0.3 || h.hero.act === 'special'; HILT.lerpVectors(hero.hilt, hero.tip, 0.35); this.blade.push(HILT, hero.tip, cut ? 1 : 0); this.blade.flush(); this.marks.flush(); this.sparks.flush(); this.glow.position.copy(hero.tip); this.glow.intensity = 1.6 + 5 * this.flash;
    this.screen(P.copy(hero.chest).setY(hero.chest.y + 0.3), this.at); this.spots.hero.x = this.at.x; this.spots.hero.y = this.at.y; this.screen(P.copy(this.heart).setY(this.heart.y + 1.4), this.at); this.spots.dragon.x = this.at.x; this.spots.dragon.y = this.at.y; this.quiet = false;
  }
  private drake(v: SunGameView, t: number, dt: number) {
    const rig = this.dragon!, w = this.dragonWords, g = this.lair, l = w.lean, d = v.dragon; w.update(v, dt); g.position.set(d.x + l.x, d.y + l.y, d.z - BEHIND + l.z); g.rotation.set(l.pitch, l.yaw, l.roll, 'YXZ'); this.chest?.scale.set(1 + l.swell, 1 + l.swell * 0.4, 1 + l.swell); rig.update(w.view, t, dt);
    // for the breath he lifts his chin and opens his mouth wide: one sees where the fire comes from
    const blow = d.doing === 'fire' && (d.act === 'strike' || d.act === 'warn' && d.k > 0.25); this.gape = damp(this.gape, blow ? 1 : 0, 9, dt); if (this.head && this.jaw) { this.head.rotation.x -= (d.act === 'strike' ? 0.4 : 0) * this.gape; this.jaw.rotation.x = Math.max(this.jaw.rotation.x, 0.95 * this.gape); } g.updateMatrixWorld(true);
    rig.muzzle('fire', this.mouth); this.heart.set(0, 3.0, 1.25).applyMatrix4(g.matrixWorld);
    let s: DangerView | null = null; for (const x of v.dangers) if (x.kind === 'tail') s = x; const going = s && (s.state === 'come' || s.state === 'over' && s.since < 0.22); if (s && going) this.tailX = s.state === 'come' ? s.x : damp(this.tailX, -s.from * 6.5, 14, dt);
    this.tail!.update({ side: s ? s.from : 0, load: s && s.state === 'warn' ? 1 : going ? 1 : 0, sweep: going ? 1 : 0, tipX: this.tailX }, t, dt);
  }

  // ── suns
  private suns(v: SunGameView, dt: number) {
    for (const b of this.balls) if (b.body.id >= 0 && !v.suns.some((s) => s.id === b.body.id)) b.body.end(); let near: Ball | null = null, best = 99;
    for (const s of v.suns) {
      let b = this.balls.find((x) => x.body.id === s.id); const fresh = !b; b ??= this.balls.find((x) => x.body.id < 0); if (!b) continue; if (fresh) { b.body.begin(s.id); b.trail.clear(); }
      // at the dragon's end the way leads to where he really holds and strikes it: hanging from his claw before the quiet floor, before his chin, before his heart
      const goal = s.state === 'serve' && this.claw ? this.claw.getWorldPosition(P).add(Q.set(0.15, -1.6, 1.7)).sub(Q.set(PLACE.mouth.x, PLACE.mouth.y, PLACE.mouth.z)) : s.state === 'final' ? P.copy(this.heart).sub(Q.set(PLACE.chest.x, PLACE.chest.y, PLACE.chest.z)) : P.set(this.mouth.x * 0.7, this.mouth.y - 0.85, this.mouth.z + 0.9).sub(Q.set(PLACE.mouth.x, PLACE.mouth.y, PLACE.mouth.z)); if (fresh || s.state === 'serve') b.off.copy(goal); else b.off.lerp(goal, 1 - Math.exp(-9 * dt));
      const w = ease((-1.5 - s.z) / 4.5); b.body.at.set(s.x, s.y, s.z).addScaledVector(b.off, w); if (s.state === 'serve') b.body.at.y += 0.08 * Math.sin(s.since * 9);
      const face: SunFace = s.state === 'out' || s.state === 'final' ? 'struck' : s.state === 'in' || s.state === 'past' ? 'fly' : 'show'; b.body.update(this.camera, face, s.hits, dt); b.state = s.state; b.trail.update(s.state === 'serve' ? null : b.body.at, this.camera.position, s.state === 'out' || s.state === 'final', SUN_R, 0.24); const far = Math.abs(s.z); if (far < best) { best = far; near = b; }
    }
    for (const b of this.balls) if (b.body.id < 0) b.trail.update(null, this.camera.position, b.state !== 'in', SUN_R);
    if (near) this.warm.position.copy(near.body.at).z += 0.5; this.warm.intensity = damp(this.warm.intensity, near ? 7 : 0, 8, Math.max(dt, 1e-3));
  }

  // ── what he has to get away from
  private things(v: SunGameView, events: readonly SunEvent[], t: number, dt: number) {
    for (const l of this.lumps) if (l.id >= 0 && !v.dangers.some((d) => d.id === l.id)) { l.id = -1; l.mesh.visible = false; } const mouth = this.mouth; let wave = 0, fire: DangerView | null = null;
    for (const d of v.dangers) {
      if (d.kind === 'coal') {
        let l = this.lumps.find((x) => x.id === d.id); if (!l) { l = this.lumps.find((x) => x.id < 0); if (!l) continue; l.id = d.id; l.turn = d.id * 1.3; l.z = d.z; l.soot = 0; }
        const hurt = d.evaded === false, z = d.state === 'over' && d.z < 1 ? d.z + d.since * 9 : d.z, warn = d.state === 'warn', drop = warn ? clamp(d.since / 0.5) : 1; l.turn += (z - l.z) / COAL_R; l.z = z; l.gone.value = d.state === 'over' ? clamp(d.since / 0.2) : 0; l.mesh.visible = !hurt && l.gone.value < 1; l.mesh.position.set(d.x, Math.max(COAL_R, d.y) + 2.2 * (1 - drop * drop) + (warn ? 0 : 0.05 * Math.abs(Math.sin(l.turn * 2.5))), z - 2 * (1 - drop)); l.mesh.rotation.set(l.turn, 0.25 * Math.sin(d.id), 0.1);
        l.soot -= dt; if (!hurt && dt > 0 && l.soot < 0 && d.state === 'come') { l.soot = 0.05; this.sparks.one(d.x + rnd(-0.8, 0.8), 0.2, z - 0.6, rnd(-0.4, 0.4), rnd(0.2, 0.8), -1, 0.6, SOOT, 0.42, 0, 1, -0.2); }
      } else if (d.kind === 'wave' && wave < 2) { const come = d.state === 'come', z = d.state === 'over' ? d.z + d.since * 4 : d.z; if (d.state === 'warn') this.waves[wave++].set(d.since > 0.12, Math.max(z, mouth.z + 0.3), 0.1 + 0.32 * ease(d.k * 1.6), 0.95, t); else this.waves[wave++].set(true, z, come ? 0.42 + 0.58 * clamp(d.since / 0.16) : 1, d.state === 'over' ? clamp(1 - d.since / 0.22) : 1, t); } else if (d.kind === 'fire') fire = d;
    }
    for (; wave < 2; wave++) this.waves[wave].root.visible = false;
    // the breath: runs to him, burns, breaks on the shield, dies away from the mouth
    if (fire && fire.state !== 'warn') { if (this.streamAge < 0) this.streamEnd = 0; this.streamAge = fire.left > 0 ? 0 : -fire.left; const front = fire.left > 0 ? clamp((fire.z - PLACE.mouth.z) / -PLACE.mouth.z) : 1; if (fire.state === 'over' || this.streamAge > FIRE.burn - 0.12) this.streamEnd += dt / 0.2; this.breath(v, front, t, dt); } else if (this.stream.root.visible && this.streamEnd < 1) { this.streamEnd += dt / 0.2; this.breath(v, 1, t, dt); } else {      // before it comes, a tongue of the same fire already licks out of the mouth
      this.streamAge = -1; const k = fire ? ease((fire.k - 0.3) / 0.7) : 0; this.broken = 0; this.stream.set(k > 0, mouth, P.set(0, 1.18, -0.2), 0.05 + 0.13 * k + 0.012 * Math.sin(t * 31), 0, 0, t);
    }
    // fire gathers in his mouth while he takes a breath
    const d = v.dragon; this.ember -= dt; if (d.act === 'warn' && (d.doing === 'fire' || d.doing === 'wave')) { const m = this.mouth, k = ease(d.k * 3); this.marks.live(0, MARK.glow, m.x, m.y, m.z, HUE.deep, 0.15, LIE.face, 0.5 + 0.9 * k, 0.4, 0, 1); if (d.doing === 'fire') { const p = this.heart; this.marks.live(1, MARK.glow, p.x, p.y + 0.2, p.z, HUE.gold, 0.1, LIE.face, (1.6 + 0.15 * Math.sin(t * 17)) * k, 0.8, 0, 1); this.marks.live(2, MARK.glow, (p.x + m.x) / 2, (p.y + m.y) / 2, (p.z + m.z) / 2, HUE.deep, 0.1, LIE.face, 1.3 * k, 0.8, 0, 1); } } if (this.ember < 0 && dt > 0 && d.act === 'warn' && (d.doing === 'fire' || d.doing === 'wave')) { this.ember = 0.03; const m = this.mouth; this.sparks.one(m.x + rnd(-1, 1), m.y + rnd(-0.8, 0.8), m.z + rnd(0, 0.8), 0, 0, 0, 0.35, HUE.gold, 0.07, 0, 3, -1); } void events;
  }
  private breath(v: SunGameView, front: number, t: number, dt: number) {
    const h = this.hero!, on = front >= 1 && this.streamEnd < 0.6, held = on && v.hero.shield ? 1 : 0; this.broken = damp(this.broken, held, 20, dt); P.set(h.root.position.x, 1.18, h.root.position.z - (v.hero.shield ? 0.95 : 0.2)); this.stream.set(true, this.mouth, P, Math.max(0.02, front), this.streamEnd, this.broken, t); this.warm.position.copy(P).z -= 0.6; if (on) this.warm.intensity = 12;
    if (held && dt > 0 && Math.random() < dt * 60) this.sparks.one(P.x + rnd(-0.7, 0.7), P.y + rnd(-0.6, 0.8), P.z, rnd(-6, 6), rnd(0, 5), rnd(-1, 2), 0.4, Math.random() < 0.3 ? HUE.ice : HUE.gold, 0.05, 0.03, 0, 6);
  }

  // ── the freed suns, the great one, the light of the evening
  private end(v: SunGameView, events: readonly SunEvent[], t: number, dt: number, bent: number) {
    for (const e of events) if (e.type === 'launch') this.sent = 0; if (v.state === 'won' && this.sent < 0) this.sent = this.quiet ? 9 : 0; const has = v.great || this.sent >= 0 || v.dragon.act === 'tired'; this.greatIn = has ? damp(this.greatIn, 1, 3, bent) : 0; const lift = v.great?.lift ?? (this.sent >= 0 ? 1 : 0), G = this.greatAt; if (this.sent >= 0) this.sent += bent;
    if (has) { if (this.great.id < 0) this.great.begin(1); const up = this.sent >= 0 ? this.sent / 2.2 : 0, k = clamp(up), e = k * k * (3 - 2 * k); G.set((-1.9 * (1 - e) - 3 * e) * this.view.hand, 2.3 + 2.8 * lift + 8 * e + 3 * Math.sin(Math.PI * k), -7.4 - 36 * e * e); this.great.at.copy(G); if (this.sent < 0) this.great.at.y += 0.07 * Math.sin(t * 2.2); this.great.update(this.camera, this.sent >= 0 ? 'struck' : lift > 0.3 ? 'show' : 'calm', 3 + 2 * lift, bent, this.sent >= 0 ? 1 : ease(this.greatIn * 1.1), 0.35 + 0.5 * e); if (!v.great && this.sent < 0) this.great.kick(0); } else if (this.great.id >= 0) this.great.end();
    const rise = Math.max(this.sent >= 0 ? ease(this.sent / 2.4) : 0, has ? 0.22 * lift : 0), day = v.freed / Math.max(1, v.all); this.dawnAt = damp(this.dawnAt, rise, this.quiet ? 1e3 : 6, Math.max(dt, 1e-4)); this.sky.update(v.freed, this.heart, day, this.dawnAt, has ? G : null, this.camera.position, t, bent, this.quiet);
    const w = this.sky.day, r = this.dawnAt; this.key.intensity = 2.1 + 0.7 * w + 0.8 * r; this.rim.intensity = 1.9 + 0.6 * w + 1.2 * r; this.hemi.intensity = 0.55 + 0.3 * w + 0.5 * r; this.renderer.toneMappingExposure = EXPOSURE * (0.9 + 0.12 * w + 0.16 * r); if (has) { this.warm.position.copy(G).z += 2.2; this.warm.intensity = 16 * (0.4 + 0.6 * lift) * (1 - clamp(this.sent)); }
  }

  // ── what bursts
  private on(e: SunEvent, v: SunGameView) {
    const s = this.sparks, m = this.marks, face = LIE.face, floor = LIE.floor, h = v.hero, ball = (id: number) => this.balls.find((b) => b.body.id === id);
    switch (e.type) {
      case 'return': { const b = ball(e.id), p = b ? b.body.at : P.set(h.x, PLACE.strike.y, h.z + PLACE.strike.z), big = e.perfect ? 1 : 0; b?.body.kick(-9 - 5 * big); this.flash = 0.6 + 0.4 * big; m.add(MARK.star, p.x, p.y, p.z, HUE.ice, 0.12 + 0.06 * big, { lie: face, from: 0.8 + 0.5 * big, to: 1.0 + 0.6 * big, near: 0.3, par: 9 }); if (big) m.add(MARK.shock, p.x, p.y, p.z, HUE.ice, 0.3, { lie: face, from: 0.4, to: 1.8, par: 0.4 }); s.burst(p, 14 + 16 * big, 8 + 3 * big, HUE.ice, 0.05, 0.42, 0.25, 0, -0.5); s.burst(p, 10 + 8 * big, 6, HUE.gold, 0.05, 0.5, 0.3, 0, -0.3); break; }
      case 'bat': { const b = ball(e.id), p = b ? b.body.at : this.mouth; b?.body.kick(-8); m.add(MARK.star, p.x, p.y, p.z, HUE.gold, 0.18, { lie: face, from: 1.3, to: 1.7, near: 1, par: 8 }); s.burst(p, 14, 7, HUE.gold, 0.07, 0.5, 0.2, 0, 0.3); break; }
      case 'struck': { const p = this.heart; this.flash = 1; m.add(MARK.shock, p.x, p.y, p.z, HUE.cream, 0.5, { lie: face, from: 0.8, to: 4.2, near: 1.5, par: 0.45 }); m.add(MARK.star, p.x, p.y, p.z, HUE.gold, 0.28, { lie: face, from: 2.4, to: 3.2, near: 1.6, par: 9 }); s.burst(p, 46, 11, HUE.gold, 0.09, 0.8, 0.35, 0, 0.5); s.burst(p, 16, 9, HUE.ice, 0.07, 0.6, 0.3, 0, 0.5); s.dust(0, v.dragon.z + 1, 14, 5, DUST, 0.6, 0.8, 1.2); break; }
      case 'hit': { const g = this.hero!.tip, p = P.copy(this.heart).lerp(g, 0.35); p.x += rnd(-0.3, 0.3); m.add(MARK.star, p.x, p.y, p.z, HUE.ice, 0.14, { lie: face, from: 0.8 + 0.7 * e.power, near: 0.6, par: 8 }); s.burst(p, 9 + Math.round(12 * e.power), 7, HUE.gold, 0.06, 0.45, 0.35, 0, 0.3); this.flash = Math.max(this.flash, 0.4); break; }
      case 'free': m.add(MARK.glow, this.heart.x, this.heart.y, this.heart.z, HUE.gold, 0.35, { lie: face, from: 0.9, to: 1.5, near: 1 }); break;
      case 'touch': if (e.kind === 'coal') s.dust(v.dangers.find((d) => d.id === e.id)?.x ?? 0, 0, 7, 2.6, ASH, 0.45, 0.6, 0.8); break;
      case 'hurt': { P.set(h.x, 1.1, h.z - 0.4); if (e.kind === 'coal') { for (let i = 0; i < 16; i++) s.one(P.x + rnd(-0.7, 0.7), rnd(0.3, 1.7), P.z, rnd(-3, 3), rnd(0, 3), rnd(-2, 1.5), rnd(0.6, 1.1), i % 3 ? SOOT : ASH, rnd(0.4, 0.7), 0, 1, -0.4); s.flakes(P, 18, 5, SOOT, 0.16, 1, 13); } else { m.add(MARK.star, P.x, P.y, P.z, HUE.gold, 0.2, { lie: face, from: 0.9, to: 1.2, near: 0.5, par: 8 }); s.burst(P, 22, 7, HUE.gold, 0.06, 0.5, 0.4); } break; }
      case 'evade': if (e.kind === 'wave') s.burst(P.set(h.x, 0.3, h.z), 8, 4, HUE.gold, 0.04, 0.4, 0.4); if (e.perfect) m.add(MARK.shock, h.x, 0.06, h.z, HUE.ice, 0.35, { lie: floor, from: 0.5, to: 1.5, par: 0.7 }); break;
      case 'miss': ball(e.id)?.body.kick(5); break;
      case 'throw': ball(e.id)?.body.kick(5); break;
      case 'launch': { const p = this.greatAt; this.great.kick(-7); this.flash = 1; m.add(MARK.star, p.x, p.y, p.z, HUE.ice, 0.3, { lie: face, from: 3, to: 4.5, near: 2, par: 9 }); s.burst(p, 70, 13, HUE.gold, 0.1, 1.2, 0.2); s.burst(p, 26, 10, HUE.ice, 0.08, 0.9, 0.2); break; }
    }
  }

  draw() {
    if (this.renderer.getPixelRatio() !== this.quality.ratio) this.size(); const now = performance.now(), gap = now - this.last; this.last = now; this.gpu.begin(); this.renderer.render(this.scene, this.camera); this.gpu.end();
    const gpu = this.gpu.ms, cpu = performance.now() - now, ms = gpu !== null ? gpu + cpu : gap > 20 ? gap : Math.min(cpu, 8); if (gap < 250) this.quality.frame(ms);
  }
  aside(on: boolean) { this.view.aside(on); }
  screen(p: Vector3, out: { x: number; y: number; shown: boolean }) { V.copy(p).project(this.camera); out.x = (V.x * 0.5 + 0.5) * this.w; out.y = (0.5 - V.y * 0.5) * this.h; out.shown = V.z < 1 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1; }
  get cost() { return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, gpu: this.gpu.ms, ratio: this.quality.ratio }; }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.view.resize(w, h); this.size(); }
  private size() { this.renderer.setPixelRatio(this.quality.ratio); this.renderer.setSize(this.w, this.h, false); }
  dispose() {
    this.job++; this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored);
    for (const o of [this.arena?.root, this.hero?.root, this.lair, this.tail?.root, this.fx]) if (o) { o.removeFromParent(); scrap(o); } this.arena = this.hero = this.dragon = null; this.env?.dispose(); this.gpu.dispose(); this.key.shadow.dispose(); if (this.own) this.renderer.dispose(); else this.sleep();
  }
}
const V = new Vector3(), P = new Vector3(), Q = new Vector3(), HILT = new Vector3(), DUST = HUE.dust;
/** What the games on one renderer share. */
type Settings = ReturnType<typeof settings>;
const settings = (gl: WebGLRenderer) => ({ tone: gl.toneMapping, exposure: gl.toneMappingExposure, shadow: gl.shadowMap.enabled, kind: gl.shadowMap.type, output: gl.outputColorSpace, clear: gl.getClearColor(new Color()), alpha: gl.getClearAlpha(), ratio: gl.getPixelRatio() });

/** Milliseconds on the graphics card, measured now and then where the browser can do it (as in src/garzi). */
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
/** Frees the graphics memory; what is shared is uploaded again when needed. */
function scrap(root: Object3D) { root.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() as Material[] : []) { for (const t of Object.values(x)) if ((t as Texture | null)?.isTexture) (t as Texture).dispose(); x.dispose(); } (o as { dispose?: () => void }).dispose?.(); }); }
