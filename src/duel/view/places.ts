/**
 * The three places of the duel in one world (docs/DUEL.md): 0 the furnace terrace, 1 the bridge of the collectors, 2 the crown; then the morning. Contract: `Places` in parts.ts. What it needs from the stage: `DuelPlaces` below.
 *   places/look.ts   colours and strengths of the light of every place; shared uniforms
 *   places/world.ts  where everything stands            places/stone.ts  solid things      places/floor.ts  slabs, shadow, mirror
 *   places/sky.ts    dome, clouds, halos, falls         places/great.ts  the great sun      models: blender/duel_*.py
 * Everything here is painted by its own shaders and never tone mapped; only hero, dragon and what the others bring use the lights, the fog and the reflections (dress).
 */
import { BackSide, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, type PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Scene, ShaderMaterial, SphereGeometry, Vector3, type Vector4, type WebGLRenderer } from 'three';
import { clamp01, damp, ease, lerp, srgb } from '../../comun/load.ts';
import type { Act, DuelEvent, DuelView } from '../types.ts';
import type { Places } from './parts.ts';
import { Mirror } from './places/floor.ts';
import { CRADLE, GREAT_R, GreatSun, HOME, LIFTED } from './places/great.ts';
import { copyLook, DAWN, GLOWS, LOOKS, mixLook, OWN, SKY, uniforms } from './places/look.ts';
import { Halos, makeDome } from './places/sky.ts';
import { GOLDEN, makeWorld, type Smash } from './places/world.ts';

export interface DuelPlaces extends Places {
  /** Once, before the shaders are compiled: gives the scene its air and its reflections. The function it returns takes them back and frees them. The renderer itself is left as it was. */
  dress(gl: WebGLRenderer, scene: Scene): () => void;
  /** The great sun of the crown: where it is now (world), its radius. It is drawn here. */ readonly great: { readonly at: Vector3; readonly r: number };
  /** 0..1: how much of the morning has come. */ readonly day: number;
  /* warm(): makes every place visible, for compiling the shaders and one picture; then show(act). */
  /** New game or retry: rail whole again, sun in its cradle. */ reset(): void;
  /** The real reflection in the floor; off saves about 0.5-1 ms. */ mirror(on: boolean): void;
}
/** Good places for a camera, for the wide pictures of each act. Playing: 5-6 behind the hero, 1.8-3 up, a little to the left, looking at (0.6, 1.9, -6). */
export const VIEWS = { play: { eye: [-0.9, 2.35, 5.6], look: [0.55, 2.05, -6], fov: 45 }, wide0: { eye: [-7.5, 3.0, 8.2], look: [2.5, 2.4, -9], fov: 50 }, wide1: { eye: [-3.4, 5.4, 9.5], look: [4, 0.4, -16], fov: 52 }, wide2: { eye: [5.5, 4.4, 9.5], look: [-3.2, 3.8, -16], fov: 54 }, dawn: { eye: [4.5, 7.4, 16.5], look: [8.6, 4.2, -24], fov: 58 } } as const;

/** Per place: where the light of the front comes from, the sun as light, the sun as seen. */
const DIRS = ([[[0.62, 0.62, 0.62], [0.72, 0.52, -0.52], [0.40, 0.075, -1]], [[0.55, 0.7, 0.6], [0.74, 0.55, -0.46], [0.46, 0.13, -1]], [[0.5, 0.72, 0.66], [-0.62, 0.5, -0.66], [-0.24, 0.17, -1]]] as const).map((x) => x.map((v) => new Vector3(...v).normalize()));
const BLACK = new Color(0, 0, 0), UP = new Vector3(0, 1, 0);

export async function makePlaces(): Promise<Places & DuelPlaces> {
  const s = uniforms(), { u, now } = s, mirror = new Mirror(), root = new Group(), [{ places }, dome] = await Promise.all([makeWorld(s, mirror), makeDome(s)]), halos = new Halos(24), great = new GreatSun(s); root.name = 'duel_places';
  root.add(dome, halos.mesh, great.root, ...places.map((p) => p.root));

  // ───────────── lights for hero, dragon and everything the others bring
  const front = new DirectionalLight('#FFE8CC', 2.4), sun = new DirectionalLight('#FFB060', 3), sky = new HemisphereLight('#A9B4EA', '#6A4A58', 0.8), fire = new PointLight('#FFA040', 0, 12, 1.5); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035; sun.shadow.radius = 3.5;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 44 }); root.add(front, front.target, sun, sun.target, sky, fire); const MID = new Vector3(0, 1, -4); front.target.position.copy(MID); sun.target.position.copy(MID);
  const fog = new Fog('#CC8896', 16, 150), look = copyLook(LOOKS[0]), aim = DIRS[0].map((d) => d.clone()), glows = Array.from({ length: GLOWS }, () => ({ at: new Vector3(), k: 0, r: 1, on: false })), fires = u.uFire.value as Vector4[], fireC = u.uFireC.value as Color[]; let next = 0;
  let act: Act = 0, day = 0, launched = -1, edge = 0, flash = 0, gone = false;

  function light() {
    mixLook(now, look, DAWN, ease(day)); u.uHaze.value = now.haze; u.uDisc.value = now.disc * (act === 2 ? 0 : 1); u.uLamp.value = now.lamp; u.uPaint.value = now.paint; u.uWet.value = now.wet; u.uSunK.value = now.gleam; u.uDay.value = day;
    const f = u.uFrontDir.value as Vector3, d = u.uSunDir.value as Vector3, a = u.uSunAt.value as Vector3; f.copy(aim[0]); d.copy(aim[1]); a.copy(aim[2]).applyAxisAngle(UP, u.uTurn.value as number);
    if (act === 2) { a.copy(great.at).sub(EYE).normalize(); if (day > 0) d.lerp(DAY, day).normalize(); }
    front.position.copy(MID).addScaledVector(f, 20); sun.position.copy(MID).addScaledVector(d, 22); front.color.copy(now.front).lerp(WHITE, 0.55); sun.color.copy(now.sun); sky.color.copy(now.up).lerp(WHITE, 0.25); sky.groundColor.copy(now.down); front.intensity = now.frontK; sun.intensity = now.sunK; sky.intensity = now.skyK;
    if (dressed) { dressed.environmentIntensity = now.envK; } fog.color.copy(now.low).lerp(now.sea, 0.45);
  }
  const EYE = new Vector3(0, 2.4, 5.6), WHITE = srgb('#FFFFFF'), DAY = new Vector3(0.12, 0.5, -0.85).normalize(); let dressed: Scene | null = null;

  const show = (a: Act) => { act = a; places.forEach((p, i) => { p.root.visible = i === a; }); mixLook(look, LOOKS[a], LOOKS[a], 0); DIRS[a].forEach((d, i) => aim[i].copy(d)); u.uTurn.value = 0; great.root.visible = a === 2; places[a].reset(); (u.uFrom.value as Vector3).copy(CRADLE); if (a !== 2) { day = 0; launched = -1; flash = 0; great.at.copy(CRADLE); } light(); };
  const P = new Vector3(), Q = new Vector3();
  const api: DuelPlaces = {
    root, show, great: { get at() { return great.at; }, r: GREAT_R }, get day() { return day; },
    update(v, camera, t, dt) {
      if (v.act !== act) show(v.act); u.uT.value = t % 3600; dome.position.setFromMatrixPosition(camera.matrixWorld); EYE.copy(dome.position); dt = v.state === 'paused' ? 0 : Math.min(0.1, dt); halos.begin();
      if (act === 0 && v.dragon.act === 'fall' && v.dragon.k > 0.12) (places[0] as Smash).smash();
      if (act === 2) {
        const won = v.state === 'won' || v.dragon.act === 'friend'; if (won && launched < 0) launched = gone ? 0 : 6; if (launched >= 0) launched += dt; const lift = v.great?.lift ?? (launched >= 0 ? 1 : 0), up = launched >= 0 ? clamp01(launched / 3.2) : 0, e = up * up * (3 - 2 * up);
        P.lerpVectors(CRADLE, LIFTED, ease(lift)); if (up > 0) { Q.copy(P).lerp(HOME, e * e); Q.y += 34 * Math.sin(Math.PI * e) * (1 - e); P.copy(Q); } P.y += 0.12 * Math.sin(t * 1.3) * (1 - up); great.set(P, lerp(GREAT_R, 8.5, e), 0.25 * lift + 0.75 * up);
        day = launched >= 0 ? clamp01((launched - 0.7) / 3.4) : 0.10 * lift; edge = launched >= 0 ? Math.max(0, launched - 0.5) * 48 : 0; flash = launched > 0.5 ? 1.5 * clamp01(1 - (launched - 0.5) / 3.6) : 0; u.uEdge.value = edge; u.uFlash.value = flash;
        const o = places[2].own[0]; o.at.set(-8, 3.5 + 4 * lift, -16); o.k = (1.1 + 0.5 * lift) * (1 - 0.8 * e); places[2].own[1].at.copy(CRADLE).setY(3 + 7 * lift); places[2].own[1].k = 2.2 * (1 - 0.7 * e); halos.put(P, great.root.scale.x * 5.2, GLARE.copy(GOLDEN).lerp(PALE, e), (0.3 + 0.15 * lift) * (1 - 0.85 * e));
      }
      light(); const w = places[act]; w.update({ t, dt, way: v.way, got: v.got, day, halos, lamp: now.lamp });
      for (let i = 0; i < OWN; i++) { const o = w.own[i]; fires[GLOWS + i].set(o.at.x, o.at.y, o.at.z, o.r); fireC[GLOWS + i].copy(GOLDEN).multiplyScalar(o.k); }
      // burning things: asked for between two pictures; what is not asked for again goes out quickly
      let best = 0, bx = glows[0]; glows.forEach((g, i) => { if (!g.on) g.k = damp(g.k, 0, 14, Math.max(dt, 0.008)); g.on = false; const k = g.k * (0.93 + 0.07 * Math.sin(t * 23 + i * 2)); fires[i].set(g.at.x, g.at.y, g.at.z, Math.max(0.3, g.r)); if (k > 0.003) fireC[i].copy(WARM).multiplyScalar(k * 3); else fireC[i].copy(BLACK); if (k > best) { best = k; bx = g; } }); next = 0;
      fire.position.copy(bx.at); fire.intensity = best * 9; fire.distance = Math.max(4, bx.r * 2.2); if (act === 0 && best < 0.02) { fire.position.set(0, 3, -9.4); }
      halos.end();
    },
    glow(at, power, radius) { let i = glows.findIndex((g) => !g.on && g.k > 0.003 && g.at.distanceToSquared(at) < 2.5); if (i < 0) i = glows.findIndex((g) => !g.on); if (i < 0) { i = next++ % GLOWS; if (glows[i].k > power) return; } const g = glows[i]; g.at.copy(at); g.k = power; g.r = radius; g.on = true; },
    onEvent(e) { if (e.type === 'act') show(e.index); else if (e.type === 'launch') { gone = true; launched = 0; } else if (e.type === 'retry') places[act].reset(); },
    reset() { day = 0; launched = -1; gone = false; edge = flash = 0; for (const g of glows) g.k = 0; for (const p of places) p.reset(); show(0); },
    warm() { for (const p of places) p.root.visible = true; great.root.visible = true; },
    mirror(on) { mirror.on = on; },
    dress(gl, scene) {
      const was = { env: scene.environment, k: scene.environmentIntensity, bg: scene.background, fog: scene.fog }, world = new Scene(), v = new ShaderMaterial({ uniforms: u, side: BackSide, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `${SKY} varying vec3 vD; void main() { vec3 d = normalize(vD); gl_FragColor = vec4(skyCol(d) * .8, 1.); }` });
      const ball = new Mesh(new SphereGeometry(20, 24, 16), v), lamp = (x: number, y: number, z: number, w: number, h: number, c: string, k: number) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: srgb(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); world.add(m); return m; };
      world.add(ball, lamp(9, 9, 9, 7, 5, '#FFE2BC', 7), lamp(-10, 5, 6, 3, 8, '#9FB4FF', 3), lamp(11, 4, -9, 5, 5, '#FF9A40', 14), lamp(-11, 3, -9, 4, 6, '#FF7A48', 4), lamp(0, -9, 0, 14, 14, '#5A3A44', 1)); const p = new PMREMGenerator(gl), env = p.fromScene(world, 0.03); p.dispose(); world.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); (m.material as ShaderMaterial | undefined)?.dispose(); });
      dressed = scene; scene.environment = env.texture; scene.background = null; scene.fog = fog; light();
      return () => { dressed = null; scene.environment = was.env; scene.environmentIntensity = was.k; scene.background = was.bg; scene.fog = was.fog; env.dispose(); mirror.dispose(); };
    },
  };
  show(0); return api;
}
const WARM = srgb('#FF9030'), PALE = srgb('#FFF2C8'), GLARE = new Color();
