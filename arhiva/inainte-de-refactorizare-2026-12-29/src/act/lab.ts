/**
 * Look at one thing of the action level at a time. act-lab.html?…  (development only); pictures: node scripts/act/shot.mjs "<query>" out.png
 *   boss=1 hero=1 arena=1 model=act/NAME (a bare .glb); they combine
 *   bact=idle|attack|stuck|open|stunned|break|final|defeated|intro  attack=stab|sweep|wave|roll|bolt|charge|claw stage=warn|hit|after k=.5 since=1 side=L|R nth=1 of=3 tx= tz= yaw= (degrees) bx= bz= hp= L= R= core= (0..1) phase=0..2
 *   hact=move|dash|jump|duck|slash|raise|epic|hurt|down|won|intro  hk= hsince= theta= (degrees) r= y= v= lean= shield=seconds n=1..3 deg= raised= wear=a,b hand=left
 *   view=game | front | back | side | top | quarter   zoom=   at=x,y,z   stats=1
 *   t=1.2: runs one second up to that moment, draws once, stops; since, k and hk grow linearly to the values asked for. Without t it is live (drag to turn).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadModel } from '../joc/art/load.ts';
import type { Arena } from '../joc/types.ts';
import { setupLights } from '../joc/view/lights.ts';
import { fakeView } from './fake.ts';
import { ARENA, CAM } from './frame.ts';
import type { ActView, AttackId, BossAct, BossRig, HeroAct, HeroActRig, Side } from './types.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), info = document.querySelector<HTMLElement>('#info')!, RAD = Math.PI / 180;
const bring = async <T,>(path: string) => ((await import(/* @vite-ignore */ path)) as { default: () => Promise<T> }).default();

function view(share: number, ago: number): ActView {
  const attack = q.get('attack') as AttackId | null, bact = (q.get('bact') ?? (attack ? 'attack' : 'idle')) as BossAct, k = num('k', 0.5) * share, since = Math.max(0, num('since', 1) - ago);
  const theta = num('theta', 0) * RAD, r = num('r', 6.4), tx = num('tx', r * Math.sin(theta)), tz = num('tz', r * Math.cos(theta)), hact = (q.get('hact') ?? 'move') as HeroAct;
  return fakeView({
    phase: num('phase', 0) as 0 | 1 | 2, heat: num('phase', 0) / 2,
    boss: { x: num('bx', 0), z: num('bz', 0), yaw: num('yaw', 0) * RAD, act: bact, since, k, hp: num('hp', 1), parts: { batteryL: num('L', 1), batteryR: num('R', 1), core: num('core', 1) },
      attack: attack ? { id: attack, stage: (q.get('stage') ?? 'warn') as 'warn', k, left: 1 - k, side: (q.get('side') ?? 'R') as Side, nth: num('nth', 1), of: num('of', 1), x: tx, z: tz, locked: q.has('locked') } : null },
    hero: { theta, r, y: num('y', 0), v: num('v', 0), lean: num('lean', 0), act: hact, since: Math.max(0, num('hsince', 0.3) - ago), k: num('hk', 0.5) * share, shield: { on: q.has('shield') && num('shield', 1) > ago, since: Math.max(0, num('shield', 0) - ago), energy: 0.8, broken: false },
      slash: hact === 'slash' ? { n: num('n', 1) as 1, degrees: num('deg', -135) } : null, epic: { charge: num('raised', 0) ? 1 : 0.4, ready: num('raised', 0) > 0, raised: num('raised', 0) * share } },
  });
}
async function main() {
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(innerWidth, innerHeight); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  document.body.append(gl.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(CAM.fov, innerWidth / innerHeight, 0.1, 500), light = setupLights(scene, 'storm');
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = light.env; gl.toneMappingExposure = light.exposure;
  const arena = q.has('arena') ? await bring<Arena>('/src/act/art/arena.ts') : null, boss = q.has('boss') ? await bring<BossRig>('/src/act/art/scorpion.ts') : null, hero = q.has('hero') ? await bring<HeroActRig>('/src/act/art/hero.ts') : null;
  const things: THREE.Object3D[] = [];
  if (boss) things.push(boss.root); if (hero) { things.push(hero.root); if (q.has('wear')) hero.wear(q.get('wear')!.split(',')); if (q.get('hand') === 'left') hero.hand('left'); }
  if (q.has('model')) things.push((await loadModel(q.get('model')!)).root);
  if (arena) { scene.add(arena.root); scene.background = arena.haze; scene.fog = new THREE.Fog(arena.haze, arena.fog.near, arena.fog.far); if (!things.length) things.push(arena.root); }
  else {
    scene.background = new THREE.Color('#7F8896');
    const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA.floor, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5E6274', roughness: 0.9 })); floor.receiveShadow = true; scene.add(floor);
  }
  scene.add(...things);
  const end = num('t', 1);
  const step = (t: number, dt: number, ago: number) => { const v = view(Math.max(0, 1 - ago), ago); v.time = t; boss?.update(v, t, dt); hero?.update(v, t, dt); arena?.update(t, dt); };
  if (q.has('t')) for (let i = 60; i >= 0; i--) step(end - i / 60, 1 / 60, i / 60); else step(0, 1 / 60, 0);
  const how = q.get('view') ?? 'game', mid = new THREE.Vector3();
  if (how === 'game') {
    const a = num('theta', 0) * RAD, r = num('r', 6.4), bx = num('bx', 0), bz = num('bz', 0), d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    cam.position.set(bx, CAM.up, bz).addScaledVector(d, r + CAM.back); mid.set(bx, CAM.lookUp, bz).addScaledVector(d, r - CAM.lookAhead); cam.lookAt(mid); cam.zoom = num('zoom', 1);
  } else {
    const box = new THREE.Box3(); for (const o of things) box.expandByObject(o);
    if (q.has('at')) mid.set(...(q.get('at')!.split(',').map(Number) as [number, number, number])); else box.getCenter(mid);
    const dir = ({ front: [0, 0.15, 1], back: [0, 0.2, -1], side: [1, 0.15, 0], top: [0, 1, 0.01], quarter: [0.8, 0.45, 1] } as Record<string, [number, number, number]>)[how], s = box.getSize(new THREE.Vector3());
    if (!dir) throw new Error(`view "${how}"?`);
    cam.fov = 30; cam.position.set(...dir).normalize().multiplyScalar(Math.max(s.x / cam.aspect, s.y, s.z / cam.aspect) * 2.4 / num('zoom', 1)).add(mid); cam.lookAt(mid);
  }
  cam.updateProjectionMatrix();
  const draw = () => gl.render(scene, cam), count = (o: THREE.Object3D) => { let n = 0, c = 0; o.traverseVisible((x) => { const m = x as THREE.InstancedMesh; if (!m.isMesh) return; c++; n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); }); return `${Math.round(n)} triangles, ${c} draw calls`; };
  const stats = () => { const s = [boss && `boss: ${count(boss.root)}`, hero && `hero: ${count(hero.root)}`, arena && `arena: ${count(arena.root)}`, `frame: ${gl.info.render.triangles} triangles, ${gl.info.render.calls} draw calls`].filter(Boolean).join('\n'); (window as any).__stats = s; if (q.has('stats')) info.textContent = s; };
  draw(); stats(); draw();
  if (!q.has('t')) {
    if (how !== 'game') { const o = new OrbitControls(cam, gl.domElement); o.target.copy(mid); o.update(); }
    let last = performance.now(); const t0 = last;
    gl.setAnimationLoop(() => { const now = performance.now(), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now; const loop = num('loop', 2), at = t % loop; step(t, dt, Math.max(0, 1 - at)); draw(); });
  }
  Object.assign(window, { __lab: { scene, cam, gl, boss, hero, arena } });
}
main().then(() => { (window as any).__ready = true; }, (e) => { info.textContent = String(e?.stack ?? e); (window as any).__error = String(e?.message ?? e); throw e; });
