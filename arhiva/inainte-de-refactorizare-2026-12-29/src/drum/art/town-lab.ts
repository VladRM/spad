/** Development only: the town with the prototype's camera and figures, real rules and a bot; a script opens it on a page of its own. window.__lab.go(seconds) runs on and draws the last picture. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GOOD, RoadBot } from '../bot.ts';
import { Road } from '../sim.ts';
import { RoadStage } from '../simplu/stage.ts';
import type { Part, RoadEvent, RoadView } from '../types.ts';
import make from './town.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), root = document.querySelector<HTMLElement>('#app')!, canvas = document.createElement('canvas'); canvas.className = 'scene'; root.append(canvas);
interface Old { root: THREE.Object3D; open: number; bright: boolean; taken: THREE.Vector3[]; update(v: RoadView, dt: number, cam: THREE.Camera): void; reset(): void; bulb(i: number): THREE.Vector3 | null }
const stage = new RoadStage(canvas, root) as unknown as { gl: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; world: Old; render(v: RoadView, e: RoadEvent[], dt: number): void; reset(): void; resize(): void };
const t0 = performance.now(), town = await make(), loadMs = performance.now() - t0, gl = stage.gl, scene = stage.scene, old = stage.world;
for (const o of [...scene.children]) if (o === old.root || ((o as THREE.Light).isLight && !(o as THREE.PointLight).isPointLight)) scene.remove(o);
scene.add(town.root); scene.fog = new THREE.Fog(town.haze, town.fog.near, town.fog.far); scene.background = town.haze; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3;
scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent && !m.userData.town) { let p: THREE.Object3D | null = m; while (p && p !== town.root) p = p.parent; if (!p) m.castShadow = true; } });
if (q.has('bare')) root.classList.add('bare');
let sim: Road, bot: RoadBot, clock = 1e6, on: RoadEvent[] = [], cpu = 0;
const start = (part = num('part', 0), arena = q.has('arena')) => { sim = new Road({ seed: num('seed', 4), part: part as Part, arena, only: q.has('only') }); bot = new RoadBot({ seed: num('seed', 4), skill: GOOD }); clock += 1e5; sim.start(clock); stage.reset(); town.reset(); };
const at = new THREE.Vector3(); old.bulb = (i) => (town.bulb(i, at) ? at.clone() : null); old.reset = () => {}; old.update = (v, dt, cam) => { old.taken = []; for (const e of on) town.onEvent(e, v); const p = performance.now(); town.update(v, cam, dt); cpu = performance.now() - p; old.open = town.open; };
const step = (dt: number, draw: boolean) => { clock += dt * 1000; for (const i of bot.poll(clock, sim.view)) sim.push(i); sim.tick(clock); on = sim.drain(); if (draw) stage.render(sim.view, on, dt); else { const r = gl.render; gl.render = () => {}; stage.render(sim.view, on, dt); gl.render = r; } };
const cost = () => { const was: THREE.Object3D[] = []; for (const o of scene.children) if (o !== town.root && o.visible) { o.visible = false; was.push(o); } gl.render(scene, stage.cam); const c = { calls: gl.info.render.calls, tris: gl.info.render.triangles }; for (const o of was) o.visible = true; return c; };
const say = () => { const v = sim.view; return { z: Math.round(v.hero.z), part: v.part, at: v.at, state: v.state, t: +v.time.toFixed(1), light: `${v.stats.light}/${v.stats.lightOf}`, cpu: +cpu.toFixed(2) }; };
const go = (s: number) => { const n = Math.max(1, Math.round(s * 60)); for (let i = 0; i < n; i++) step(1 / 60, i === n - 1); return say(); };
/** Runs until something is so, plus so many seconds. */
const until = (f: (v: RoadView, e: RoadEvent[]) => boolean, more = 0, most = 160) => { for (let i = 0; i < 60 * most; i++) { step(1 / 60, false); if (f(sim.view, on)) break; } return go(more); };
const live = async (s: number) => { const ms: number[] = [], c: number[] = []; let last = performance.now(); const end = last + s * 1000; while (last < end) { const p = await new Promise<number>((r) => requestAnimationFrame(() => r(performance.now()))); ms.push(p - last); step(Math.min(0.05, (p - last) / 1000), true); c.push(cpu); last = p; } const f = ms.sort((a, b) => a - b); c.sort((a, b) => a - b); return { frames: f.length, p50: f[f.length >> 1], p99: f[Math.floor(f.length * 0.99)], max: f.at(-1), town50: c[c.length >> 1], town99: c[Math.floor(c.length * 0.99)], ...say() }; };
/** An own camera for one picture. */
const from = (x: number, y: number, z: number, tx: number, ty: number, tz: number, fov = 50) => { const c = stage.cam.clone(), h = sim.view.hero.z; c.position.set(x, y, z + h); c.fov = fov; c.updateProjectionMatrix(); c.lookAt(tx, ty, tz + h); c.updateMatrixWorld(); gl.render(scene, c); };
stage.resize(); gl.setPixelRatio(1); gl.setSize(innerWidth, innerHeight, false); start(); step(1 / 60, true);
Object.assign(window, { __lab: { go, until, cost, live, start, from, say, loadMs, town, stage, scene, get v() { return sim.view; } }, __ready: true });
