/**
 * solar-arena.html: the platform with the real hero and the Sun Dragon standing on it, no rules.   ?at=200&t=2 (camera's azimuth of the hero, degrees)   without t: turns slowly
 * Query: &phase=0..2 &burn=1 (breath, scythe, meteors) &wall=1 (dive into the bumpers) &fire=1 (glow) &sign=1 (golden sign on the floor) &won=6 (seconds after the victory) &alone=1 &box=1 (the still model of blender/dragon.py for a dragon) &fov= &eye=x,y,z &look=x,y,z
 * window.__arena.to(degrees, t, query) draws one picture (scripts/solar/arena.mjs); .bench(degrees, query) measures the graphics time.
 */
import { ACESFilmicToneMapping, Group, PCFShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { loadModel } from '../../comun/load.ts';
import makeHero from '../../act/art/hero.ts';
import { Signs } from '../../act/view/fx/signs.ts';
import { fakeView } from '../fake.ts';
import { CAM, HERO } from '../frame.ts';
import { likeAct } from '../like.ts';
import type { BossAttack, DragonRig, Hazard, MakeDragon, SolarView } from '../types.ts';
import makeArena from './arena.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!, gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }), scene = new Scene(), camera = new PerspectiveCamera(CAM.fov, 16 / 9, 0.1, 500);
gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.setPixelRatio(1); gl.info.autoReset = false;
const found = import.meta.glob<{ default: MakeDragon }>('./dragon.ts'), t0 = performance.now(), arena = await makeArena(gl, scene), loaded = performance.now() - t0; scene.add(arena.root);
const hero = await makeHero(), time = { value: 0 }, signs = new Signs(time); hero.wear(['crabShield', 'beetleHorns', 'scorpionTail']); hero.hand('right'); scene.add(hero.root, (signs as unknown as { root: Group }).root);
let dragon: DragonRig | null = null; try { dragon = await (await found['./dragon.ts']()).default(); scene.add(dragon.root); } catch (e) { console.log('no dragon yet', String(e)); }
const box = (await loadModel('dragon')).root; box.scale.setScalar(1.42); scene.add(box);
const triple = (x: string | null) => x?.split(',').map(Number) as [number, number, number] | undefined, A = new Vector3(), last = { triangles: 0, calls: 0 };
const attack = (c: Partial<BossAttack>): BossAttack => ({ id: 'breath', stage: 'hit', k: 0.5, left: 0.5, len: 1, side: 'R', nth: 1, of: 1, x: 0, z: 0, locked: true, dir: 0, blocked: false, ...c });

interface Play { v: SolarView; q: URLSearchParams; end: number }
function begin(deg: number, q: URLSearchParams, end: number): Play {
  const theta = deg * Math.PI / 180, v = fakeView({ phase: Number(q.get('phase') ?? 0) as 0 | 1 | 2, heat: 0.4, hero: { theta }, boss: { yaw: theta + Number(q.get('yaw') ?? 0) } }); arena.reset(); return { v, q, end };
}
function step(p: Play, t: number, dt: number, own = t) {
  const { v, q } = p, th = v.hero.theta, before = p.end - own; v.time = t; v.now = t * 1000; time.value = t; v.boss.attack = null; v.hazards = [] as Hazard[]; v.state = 'fight';
  if (q.has('burn')) {
    if (before < 1.6 && before > 0.25) v.boss.attack = attack({ id: 'breath', dir: th + 0.12, x: 13 * Math.sin(th + 0.12), z: 13 * Math.cos(th + 0.12) }); if (before < 3 && before > 1.7) v.boss.attack = attack({ id: 'scythe', dir: th - 1.2 + 1.9 * (3 - before) / 1.3 });
    for (const [at, x, z] of [[2.6, 6, 7], [1.4, -7, 6], [0.4, 3, 10]]) if (before < at && before + dt >= at) { const c = Math.cos(th), s = Math.sin(th); arena.onEvent({ type: 'strike', attack: 'rain', nth: 1, x: z * s + x * c, z: z * c - x * s }, v); }
  }
  if (q.has('wall') && before < 0.35 && before + dt >= 0.35) arena.onEvent({ type: 'strike', attack: 'charge', nth: 1, x: 7.4 * Math.sin(th - 0.9), z: 7.4 * Math.cos(th - 0.9) }, v);
  if (q.has('sign')) v.boss.attack = attack({ id: q.get('sign') as 'stab' || 'stab', stage: 'warn', k: 0.6, x: v.hero.x, z: v.hero.z, dir: th });
  if (q.has('won') && before < Number(q.get('won'))) v.state = 'won'; if (q.has('fire')) arena.glow(A.set(2.6 * Math.sin(th + 0.4), 2.6, 2.6 * Math.cos(th + 0.4)), 1.5, 6);
  const alone = q.has('alone'), plain = q.has('box') || !dragon; hero.root.visible = !alone; box.visible = !alone && plain; box.rotation.y = v.boss.yaw; if (dragon) dragon.root.visible = !alone && !plain;
  arena.update(v, t, dt); const a = likeAct(v); hero.update(a, t, dt); if (!plain) dragon!.update(v, t, dt); if (q.has('sign')) signs.update(a, dt); else { const was = v.boss.attack; v.boss.attack = null; signs.update(likeAct(v), dt); v.boss.attack = was; }
  // the camera of the game, without its springs
  const s = Math.sin(th), c = Math.cos(th), r = HERO.ring, eye = triple(q.get('eye')), look = triple(q.get('look')); camera.fov = Number(q.get('fov') ?? CAM.fov); if (eye) camera.position.set(...eye); else camera.position.set(s * (r + CAM.back), CAM.up, c * (r + CAM.back)); if (look) camera.lookAt(A.set(...look)); else camera.lookAt(A.set(s * (r - CAM.lookAhead), CAM.lookUp, c * (r - CAM.lookAhead))); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function draw() { gl.info.reset(); gl.render(scene, camera); last.triangles = gl.info.render.triangles; last.calls = gl.info.render.calls; }
const resize = () => { gl.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
function to(deg: number, t: number, query = '') { const p = begin(deg, new URLSearchParams(query), 20 + t); for (let x = 0; x < t; x += 1 / 60) step(p, 20 + x, 1 / 60); draw(); return `${deg} ${query} ${(last.triangles / 1000).toFixed(0)}k ${last.calls} calls`; }
/** Graphics time in ms: median over many pictures. */
async function bench(deg: number, query = '', ratio = 1.5, TIMES = 6) {
  gl.setPixelRatio(ratio); resize(); const c = gl.getContext() as WebGL2RenderingContext, x = c.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number } | null, p = begin(deg, new URLSearchParams(query), 23), all: number[] = [], cpu: number[] = []; if (!x) return null;
  for (let i = 0; i < 50; i++) { const a = performance.now(); step(p, 20 + i / 60, 1 / 60); cpu.push(performance.now() - a); const q = c.createQuery()!; c.beginQuery(x.TIME_ELAPSED_EXT, q); for (let j = 0; j < TIMES; j++) draw(); c.endQuery(x.TIME_ELAPSED_EXT); while (!c.getQueryParameter(q, c.QUERY_RESULT_AVAILABLE)) await new Promise((r) => requestAnimationFrame(r)); if (i > 15) all.push(c.getQueryParameter(q, c.QUERY_RESULT) / 1e6 / TIMES); c.deleteQuery(q); }
  gl.setPixelRatio(1); resize(); const mid = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1]; return { deg, query, gpu: +mid(all).toFixed(2), low: +all[all.length >> 3].toFixed(2), cpuStep: +mid(cpu).toFixed(2), triangles: last.triangles, calls: last.calls };
}
declare global { interface Window { __arena?: unknown } }
window.__arena = { to, bench, loaded, gl, scene, camera, arena };
const q = new URLSearchParams(location.search), at = Number(q.get('at') ?? 200);
if (q.has('t')) info.textContent = to(at, Number(q.get('t')), location.search);
else if (!q.has('shots')) { const p = begin(at, q, 1e9), start = performance.now(); let was = start; const go = (n: number) => { const dt = Math.min(0.05, (n - was) / 1000); was = n; const th = p.v.hero.theta = (at + (n - start) / 1000 * Number(q.get('turn') ?? 14)) * Math.PI / 180; p.v.hero.x = HERO.ring * Math.sin(th); p.v.hero.z = HERO.ring * Math.cos(th); p.v.boss.yaw = th; step(p, 20 + (n - start) / 1000, dt); draw(); info.textContent = `${Math.round(th * 180 / Math.PI) % 360}  ${(last.triangles / 1000).toFixed(0)}k ${last.calls} calls`; requestAnimationFrame(go); }; requestAnimationFrame(go); }
(window as unknown as { __ready?: boolean }).__ready = true;
