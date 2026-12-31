/**
 * duel-place.html: the three places with the real hero and dragon standing in them, no rules.   ?at=terrace&t=2   ?at=dawn (runs)
 * Moments: terrace, terrace-wide, terrace-fall, bridge, bridge-1..4 (blows landed), bridge-wide, crown, crown-wide, lift, dawn, dawn-wide.   &fire=1 something burns  &mirror=0  &alone=1 (nobody)  &eye=x,y,z&look=x,y,z&fov=
 * window.__place.to(name, t, query) draws one picture (scripts/duel/place.mjs); .bench(name) measures the graphics time.
 */
import { ACESFilmicToneMapping, Group, PCFShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type InstancedMesh, type Mesh } from 'three';
import makeDragon from '../../../joc/art/dragon.ts';
import makeHero from '../../../garzi/art/hero.ts';
import { HeroWords } from '../../../dragon/view/adapt.ts';
import type { EnemyView } from '../../../joc/types.ts';
import type { Act, DuelView } from '../../types.ts';
import { makePlaces, VIEWS } from '../places.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!, gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }), scene = new Scene(), camera = new PerspectiveCamera(45, 16 / 9, 0.1, 500);
gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.setPixelRatio(1);
interface Moment { act: Act; got?: number; view: keyof typeof VIEWS; dragon?: [x: number, y: number, z: number, yaw?: number, roll?: number, pitch?: number]; great?: number; launch?: number; fall?: boolean; hero?: [number, number, number] }
const M: Record<string, Moment> = {
  terrace: { act: 0, view: 'play', dragon: [0.4, 0, -6] }, 'terrace-wide': { act: 0, view: 'wide0', dragon: [0.4, 0, -6] }, 'terrace-fall': { act: 0, view: 'play', dragon: [0, 1.5, -12, 0, 0.2], fall: true },
  bridge: { act: 1, view: 'play', dragon: [3.2, 1.8, -11, -0.35, 0.22] }, 'bridge-1': { act: 1, got: 1, view: 'play', dragon: [-4.5, 1.2, -9, 0.4, -0.2] }, 'bridge-2': { act: 1, got: 2, view: 'play', dragon: [4.5, 2.4, -13, -0.4, 0.3] }, 'bridge-3': { act: 1, got: 3, view: 'play', dragon: [-3, 2.4, -10, 0.2, -0.1] }, 'bridge-4': { act: 1, got: 4, view: 'play', dragon: [3, 2.8, -12, -0.2, 0.1] }, 'bridge-wide': { act: 1, got: 2, view: 'wide1', dragon: [9, 2.5, -15, -0.5, 0.35] },
  crown: { act: 2, view: 'play', dragon: [0.6, 0.2, -7.6] }, 'crown-wide': { act: 2, view: 'wide2', dragon: [0.6, 0.2, -7.6] }, lift: { act: 2, view: 'play', dragon: [3.4, 0, -6.5, -0.4], great: 1 }, dawn: { act: 2, view: 'play', dragon: [3.4, 0, -6.5, -0.4], launch: 5 }, 'dawn-wide': { act: 2, view: 'dawn', dragon: [5.2, 0, -4.5, -0.7], launch: 5 },
};
const loading = performance.now(), places = await makePlaces(), loaded = performance.now() - loading, [hero, dragon] = await Promise.all([makeHero(), makeDragon()]), lair = new Group(); lair.add(dragon.root); scene.add(places.root, hero.root, lair); hero.wear(['crabShield', 'beetleHorns']); hero.hand('right'); places.dress(gl, scene);
const words = new HeroWords().view, foe: EnemyView = { mood: 'idle', since: 0, k: 0, attack: null, cut: 0, plates: 14 }, triple = (x: string | null) => x?.split(',').map(Number) as [number, number, number] | undefined;
const base = (): DuelView => ({ now: 0, time: 0, pace: 1, state: 'play', why: null, act: 0, hero: { x: 0, y: 0, z: 0, act: 'stand', since: 1, k: 0, dir: 1, shield: false, shieldFor: 0, degrees: 30, blow: null, heat: 0, lit: false, hearts: 5, maxHearts: 5, safe: false, lean: 0 }, dragon: { act: 'idle', since: 0, k: 0, attack: null, chance: null, off: 0, hurt: { since: 9e3, power: 0, by: 'parry' } }, loose: [], got: 0, need: 4, streak: 0, way: 0, great: null, hint: null, sword: null, stats: { seconds: 0, exchanges: 0, parries: 0, perfect: 0, counters: 0, thrown: 0, evaded: 0, best: 0, heartsLost: 0, retries: 0 } });
const A = new Vector3(), triangles = { n: 0, calls: 0 };
function place(name: string, q: URLSearchParams) {
  const m = M[name] ?? M.terrace, v = base(); v.act = m.act; v.got = m.got ?? 0; v.way = v.got / 4; if (m.great) v.great = { lift: m.great, ready: true }; if (m.fall) v.dragon = { ...v.dragon, act: 'fall', k: 0.5 }; places.reset(); places.show(m.act); if (m.launch !== undefined) places.onEvent({ type: 'launch' }, v);
  const s = VIEWS[m.view], eye = triple(q.get('eye')) ?? s.eye, look = triple(q.get('look')) ?? s.look; camera.fov = Number(q.get('fov') ?? s.fov); camera.position.set(eye[0], eye[1], eye[2]); camera.lookAt(A.set(look[0], look[1], look[2])); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); const alone = q.has('alone'); hero.root.visible = lair.visible = !alone;
  const d = m.dragon ?? [0, 0, -6]; lair.position.set(d[0], d[1], d[2]); lair.rotation.set(d[5] ?? 0, d[3] ?? 0, d[4] ?? 0, 'YXZ'); places.mirror(q.get('mirror') !== '0'); return { v, m, fire: q.has('fire') };
}
function step(o: ReturnType<typeof place>, t: number, dt: number) {
  const { v } = o; v.time = t; v.now = t * 1000; if (o.m.launch !== undefined) v.state = 'won'; words.time = t; words.hero.degrees = 25; hero.update(words, t, dt); foe.since = t * 1000; dragon.update(foe, t, dt); if (o.fire) { places.glow(A.set(-1.8, 1, -3), 1.6, 4); places.glow(A.set(2.6, 0.5, -5.5), 1.2, 4); } places.update(v, camera, t, dt);
}
function draw() { gl.info.reset(); gl.render(scene, camera); triangles.n = gl.info.render.triangles; triangles.calls = gl.info.render.calls; }
gl.info.autoReset = false; const resize = () => { gl.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
/** Plays up to t without drawing, then one picture. */
function to(name: string, t: number, query = '') { const o = place(name, new URLSearchParams(query)); for (let x = 0; x < t; x += 1 / 60) step(o, 20 + x, 1 / 60); draw(); return `${name} ${t.toFixed(2)} ${(triangles.n / 1000).toFixed(0)}k ${triangles.calls} calls`; }
/** Graphics time in ms: median over many pictures; also without hero and dragon (alone). */
async function bench(name: string, query = '', TIMES = 6) {
  const c = gl.getContext() as WebGL2RenderingContext, x = c.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number } | null, o = place(name, new URLSearchParams(query)), all: number[] = [], cpu: number[] = []; if (!x) return null;
  for (let i = 0; i < 50; i++) { step(o, 20 + i / 60, 1 / 60); const q = c.createQuery()!, a = performance.now(); c.beginQuery(x.TIME_ELAPSED_EXT, q); for (let j = 0; j < TIMES; j++) draw(); c.endQuery(x.TIME_ELAPSED_EXT); cpu.push(performance.now() - a); while (!c.getQueryParameter(q, c.QUERY_RESULT_AVAILABLE)) await new Promise((r) => requestAnimationFrame(r)); if (i > 15) all.push(c.getQueryParameter(q, c.QUERY_RESULT) / 1e6 / TIMES); c.deleteQuery(q); }
  const mid = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1]; return { name, gpu: +mid(all).toFixed(2), cpu: +(mid(cpu) / TIMES).toFixed(2), low: +all[all.length >> 3].toFixed(2), triangles: triangles.n, calls: triangles.calls };
}
const sizes = () => { const o: Record<string, number> = {}; places.root.traverse((x) => { const m = x as InstancedMesh; if ((m as Mesh).isMesh) { const n = (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); o[`${m.id} ${m.visible}`] = n; } }); return o; };
declare global { interface Window { __ready?: boolean; __place?: unknown } }
window.__place = { to, bench, sizes, loaded, names: Object.keys(M), gl, scene, camera, places };
const q = new URLSearchParams(location.search), at = q.get('at') ?? 'terrace';
if (q.has('t')) info.textContent = to(at, Number(q.get('t')), location.search);
else if (!q.has('shots')) { const o = place(at, q); let was = performance.now(), t = 20; const go = (n: number) => { const dt = Math.min(0.05, (n - was) / 1000); was = n; t += dt; step(o, t, dt); draw(); info.textContent = `${at} ${(triangles.n / 1000).toFixed(0)}k ${triangles.calls} calls`; requestAnimationFrame(go); }; requestAnimationFrame(go); }
window.__ready = true;
