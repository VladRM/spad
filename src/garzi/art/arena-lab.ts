/** Development only: the court with the prototype's camera and figures, real rules and a bot. scripts open it on a page of their own; window.__lab.go(seconds) runs on and draws. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GuardsBot, GOOD, KID } from '../bot.ts';
import { Guards } from '../sim.ts';
import { GuardsStage } from '../stage.ts';
import type { GuardsEvent, GuardsView } from '../types.ts';
import make from './arena.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), root = document.querySelector<HTMLElement>('#app')!, canvas = document.createElement('canvas'); canvas.className = 'scene'; root.append(canvas);
const stage = new GuardsStage(canvas, root) as unknown as { gl: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; hero: { root: THREE.Object3D }; view(v: GuardsView, dt: number): void; render(v: GuardsView, e: GuardsEvent[], dt: number): void; reset(): void; resize(): void };
const t0 = performance.now(), arena = await make(), loadMs = performance.now() - t0, gl = stage.gl, scene = stage.scene;
for (const o of [...scene.children]) { const m = o as THREE.Mesh; if ((o as THREE.Light).isLight && !(o as THREE.PointLight).isPointLight || (m.isMesh && (/^(Circle|Ring|Plane|Box)Geometry$/.test(m.geometry?.type ?? '') && (m.geometry.type !== 'PlaneGeometry' || (m as unknown as THREE.InstancedMesh).isInstancedMesh)))) scene.remove(o); }
scene.fog = null; scene.background = new THREE.Color('#222'); scene.add(arena.root); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; gl.setPixelRatio(num('dpr', 1));
if (q.has('bare')) root.classList.add('bare');
let sim = new Guards({ seed: num('seed', 4), round: num('round', 0) as 0 }), bot = new GuardsBot({ seed: num('seed', 4), skill: q.get('skill') === 'kid' ? KID : q.get('skill') === 'none' ? { ...KID, only: 'nothing' } : GOOD }), clock = 1e6; sim.start(clock);
const log: { type: string; at: number }[] = [], worst = { wall: 99, cam: 99, centre: 0, slip: 0 }; let on: GuardsEvent[] = [], started = 1e6;
const plain = stage.view.bind(stage); stage.view = (v, dt) => { plain(v, dt); for (const e of on) arena.onEvent(e, v); arena.update(v, stage.cam, dt); const c = arena.root.children[0].position, far = (x: number, z: number) => Math.hypot(x - c.x, z - c.z); if (v.time > 0.1 && arena.root.children[2].position.y < -1) { worst.centre = Math.max(worst.centre, far(v.hero.x, v.hero.z)); worst.cam = Math.min(worst.cam, 18 - far(stage.cam.position.x, stage.cam.position.z)); for (const g of v.guards) if (g.act !== 'beaten') worst.wall = Math.min(worst.wall, 15.6 - far(g.x, g.z)); } };
const step = (dt: number, draw: boolean) => {
  clock += dt * 1000; for (const i of bot.poll(clock, sim.view)) sim.push(i); sim.tick(clock); on = sim.drain(); for (const e of on) log.push({ type: e.type + ('index' in e ? e.index : ''), at: (clock - started) / 1000 }); if (sim.view.state === 'lost') { sim.retry(clock); on.push(...sim.drain()); }
  if (draw) stage.render(sim.view, on, dt); else { const r = gl.render; gl.render = () => {}; stage.render(sim.view, on, dt); gl.render = r; }
};
const go = (s: number, only = true) => { const n = Math.max(1, Math.round(s * 60)); for (let i = 0; i < n; i++) step(1 / 60, only ? i === n - 1 : true); const c = gl.info.render; return { calls: c.calls, tris: c.triangles, round: sim.view.round, state: sim.view.state }; };
/** Runs until an event, plus so many seconds. */
const until = (type: string, more = 0) => { const n = log.length; for (let i = 0; i < 60 * 150 && !log.slice(n).some((e) => e.type === type); i++) step(1 / 60, false); return more >= 0 ? go(more) : null; };
/** Only the arena's own share: calls and triangles without the fighters. */
const cost = () => { const was: THREE.Object3D[] = []; for (const o of scene.children) if (o !== arena.root && o.visible) { o.visible = false; was.push(o); } gl.render(scene, stage.cam); const c = { calls: gl.info.render.calls, tris: gl.info.render.triangles }; for (const o of was) o.visible = true; return c; };
const live = async (s: number) => { const ms: number[] = [], cpu: number[] = []; let last = performance.now(); const end = last + s * 1000; while (last < end) { const p = await new Promise<number>((r) => requestAnimationFrame(() => r(performance.now()))); ms.push(p - last); step(Math.min(0.05, (p - last) / 1000), true); cpu.push(performance.now() - p); last = p; } const f = [...ms].sort((a, b) => a - b), k = [...cpu].sort((a, b) => a - b); return { frames: f.length, p50: f[f.length >> 1], p99: f[Math.floor(f.length * 0.99)], max: f.at(-1), cpu50: k[k.length >> 1], cpuMax: k.at(-1), at: ms.indexOf(f.at(-1)!), log: log.filter((e) => /round|beaten/.test(e.type)).slice(-4) }; };
stage.resize(); gl.setPixelRatio(num('dpr', 1)); stage.resize(); gl.setPixelRatio(num('dpr', 1)); gl.setSize(innerWidth, innerHeight, false); step(1 / 60, true); if (q.has('play')) { let last = performance.now(); const loop = () => { requestAnimationFrame(loop); const p = performance.now(); step(Math.min(0.05, (p - last) / 1000), true); last = p; }; loop(); }
Object.assign(window, { __lab: { go, until, cost, live, log, worst, loadMs, arena, stage, get v() { return sim.view; } }, __ready: true });
