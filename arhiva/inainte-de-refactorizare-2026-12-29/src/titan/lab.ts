/**
 * One thing of Spinarea at a time. titan-lab.html?…  (development only); pictures: node scripts/titan/shot.mjs "<query>" out.png
 *   world=1 props=1 model=titan/NAME (a bare .glb); they combine
 *   v={…} JSON given to fakeTitan (src/titan/fake.ts), URL-encoded or not: part, tilt, stride, lurch, masts, threats, storm, hero…
 *   ev=[{…},…] JSON: events given to react() `ago` seconds before the end (default 0.3), e.g. a cut or a footfall
 *   view=game | front | back | side | top | quarter   at=x,y,z  size=20 (height of the picture in units, not in game view)   stats=1
 *   t=1.2: runs one second up to that moment, draws once, stops. Without t it is live, drag to turn.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadModel } from '../joc/art/load.ts';
import { setupLights } from '../joc/view/lights.ts';
import { fakeTitan } from './fake.ts';
import { CAM, PLATE } from './frame.ts';
import type { TitanEvent, TitanProps, TitanWorld } from './types.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), info = document.querySelector<HTMLElement>('#info')!;
const bring = async <T,>(path: string) => ((await import(/* @vite-ignore */ path)) as { default: () => Promise<T> }).default();
async function main() {
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(innerWidth, innerHeight); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; document.body.append(gl.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(CAM.fov, innerWidth / innerHeight, 0.1, 900), light = setupLights(scene, 'storm');
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = light.env; gl.toneMappingExposure = light.exposure; scene.background = new THREE.Color('#5A6286');
  const world = q.has('world') ? await bring<TitanWorld>('/src/titan/art/world.ts') : null, props = q.has('props') ? await bring<TitanProps>('/src/titan/art/props.ts') : null;
  const plate = world?.plate ?? new THREE.Group();
  if (world) { scene.add(world.root); scene.background = world.haze; scene.fog = new THREE.Fog(world.haze, world.fog.near, world.fog.far); }
  else {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(PLATE.half * 2, 0.4, PLATE.back - PLATE.front).translate(0, -0.2, (PLATE.back + PLATE.front) / 2), new THREE.MeshStandardMaterial({ color: '#5E6274', roughness: 0.9 })); floor.receiveShadow = true; plate.add(floor); scene.add(plate);
  }
  if (props) plate.add(props.root);
  if (q.has('model')) plate.add((await loadModel(q.get('model')!)).root);
  const v = fakeTitan(JSON.parse(q.get('v') ?? '{}')), events = JSON.parse(q.get('ev') ?? '[]') as TitanEvent[], ago = num('ago', 0.3), end = num('t', 1);
  let told = false;
  const step = (t: number, dt: number, left: number) => {
    v.time = t; if (!world) plate.rotation.z = -v.tilt;
    if (!told && left <= ago) { told = true; for (const e of events) { world?.react(e); props?.react(e); } }
    world?.update(v, t, dt); props?.update(v, t, dt);
  };
  if (q.has('t')) for (let i = 60; i >= 0; i--) step(end - i / 60, 1 / 60, i / 60);
  const how = q.get('view') ?? 'game', mid = new THREE.Vector3(...(q.get('at') ?? '0,2,-6').split(',').map(Number) as [number, number, number]);
  if (how === 'game') { cam.position.set(v.hero.x * CAM.x, CAM.up, CAM.back); cam.lookAt(v.hero.x * CAM.x * 0.6 + CAM.look[0], CAM.look[1], CAM.look[2]); }
  else {
    const dir = ({ front: [0, 0.15, 1], back: [0, 0.2, -1], side: [1, 0.15, 0], top: [0, 1, 0.01], quarter: [0.8, 0.45, 1] } as Record<string, [number, number, number]>)[how]; if (!dir) throw new Error(`view "${how}"?`);
    cam.fov = 30; cam.updateProjectionMatrix(); cam.position.set(...dir).normalize().multiplyScalar(num('size', 20) / 2 / Math.tan(Math.PI / 12)).add(mid); cam.lookAt(mid);
  }
  const count = (o: THREE.Object3D) => { let n = 0, c = 0; o.traverseVisible((x) => { const m = x as THREE.InstancedMesh; if (!m.isMesh) return; c++; n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); }); return `${Math.round(n)} triangles, ${c} draw calls`; };
  const draw = () => gl.render(scene, cam), stats = () => { const s = [world && `world: ${count(world.root)}`, props && `props: ${count(props.root)}`, `frame: ${gl.info.render.triangles} triangles, ${gl.info.render.calls} draw calls`].filter(Boolean).join('\n'); (window as any).__stats = s; if (q.has('stats')) info.textContent = s; };
  draw(); stats(); draw();
  if (!q.has('t')) {
    const o = new OrbitControls(cam, gl.domElement); if (how !== 'game') o.target.copy(mid); else o.target.set(0, 1, 0); if (how !== 'game') o.update();
    let last = performance.now(); const t0 = last;
    gl.setAnimationLoop(() => { const now = performance.now(), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now; v.stride = (t / 6) % 1; if (t % 3 < dt) told = false; step(t, dt, 0); draw(); });
  }
  Object.assign(window, { __lab: { scene, cam, gl, world, props, v } });
}
main().then(() => { (window as any).__ready = true; }, (e) => { info.textContent = String(e?.stack ?? e); (window as any).__error = String(e?.message ?? e); throw e; });
