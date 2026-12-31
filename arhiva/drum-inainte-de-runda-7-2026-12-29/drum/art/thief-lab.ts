/**
 * Film strips of the little thief under the real rules (development only; nothing of the game imports it). In any page of the dev server:
 *   const lab = await (await import('/src/drum/art/thief-lab.ts')).thiefLab(); lab.film({ from: 4, every: 6, count: 12 }) -> data URL of a sheet
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ADULT, GOOD, KID, RoadBot, SLOW } from '../bot.ts';
import { Figure } from '../../garzi/figures.ts';
import { roadPose } from '../simplu/run.ts';
import { Road } from '../sim.ts';
import { Things } from '../simplu/things.ts';
import { ROAD, type RoadEvent, type RoadView } from '../types.ts';
import type { Act } from './thief-acts.ts';
import makeThief, { type Thief } from './thief.ts';

export interface Film { seed?: number; skill?: 'good' | 'kid' | 'slow' | 'adult' | 'none'; /** seconds */ from?: number; /** first picture when he begins this */ act?: Act; /** nth time */ nth?: number; skip?: number; every?: number; count?: number; cols?: number; w?: number; h?: number; /** a camera of its own close to him, turned so far round him */ close?: number; turn?: number; things?: boolean; stop?: boolean }
const F = 1 / 60;
export async function thiefLab() {
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = true;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 260), pm = new THREE.PMREMGenerator(gl); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.3; s.background = new THREE.Color('#2A2A50'); s.fog = new THREE.Fog('#2A2A50', 20, 90);
  const key = new THREE.DirectionalLight('#C9CCFF', 2.0), rim = new THREE.DirectionalLight('#FFB58A', 1.8), hemi = new THREE.HemisphereLight('#8F90D8', '#3A2F55', 1.1); key.castShadow = true; Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 60 }); s.add(key, key.target, rim, rim.target, hemi);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD, 900), new THREE.MeshStandardMaterial({ color: '#4B4870', roughness: 0.8 })); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; road.position.z = 300; const side = new THREE.Mesh(new THREE.PlaneGeometry(60, 900), new THREE.MeshStandardMaterial({ color: '#33315A' })); side.rotation.x = -Math.PI / 2; side.position.set(0, -0.05, 300); s.add(road, side);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 3.6, 8).translate(0, 1.8, 0), new THREE.MeshStandardMaterial({ color: '#6B5570' }), 200), heads = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.42).translate(0, 3.9, 0), new THREE.MeshBasicMaterial({ color: '#6E7CB8' }), 200); posts.frustumCulled = heads.frustumCulled = false; s.add(posts, heads);
  const hero = new Figure('hero'); s.add(hero.root); const thief = await makeThief() as Thief; s.add(thief.root); const things = new Things(); s.add(things.root); const M = new THREE.Matrix4(), at = new THREE.Vector3(), to = new THREE.Vector3(); let fresh = true, ex = 0, phase = 0;

  function look(v: RoadView, f: Film) {
    const h = v.hero; ex += (h.x - ex) * 0.1; if (f.close) { thief.point('body', to); to.z -= h.z; if (fresh) at.copy(to); fresh = false; at.lerp(to, 0.12); const hz = h.z; at.z += hz; const a = f.turn ?? 0; cam.position.set(at.x + Math.sin(a) * f.close, at.y + 0.5, at.z - Math.cos(a) * f.close); cam.lookAt(at.x, at.y + 0.35, at.z); cam.fov = 40; at.z -= hz; }
    else { cam.position.set(ex * 0.66 + 0.95, 2.75, h.z - 4.5); cam.lookAt(ex * 0.6 + 0.62, 1.2, h.z + 8); cam.fov = 60; } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); key.target.position.set(0, 0, h.z + 6); key.position.set(4, 14, h.z - 4); rim.target.position.set(0, 1, h.z + 6); rim.position.set(-5, 5, h.z + 26);
  }
  function film(f: Film = {}) {
    const w = f.w ?? 480, hh = f.h ?? 270, cols = f.cols ?? 4, count = f.count ?? 12, sheet = document.createElement('canvas'); sheet.width = w * cols; sheet.height = hh * Math.ceil(count / cols); const g = sheet.getContext('2d')!; g.font = `${Math.max(9, w / 32)}px monospace`; gl.setPixelRatio(1); gl.setSize(w, hh, false); cam.aspect = w / hh;
    const skill = { good: GOOD, kid: KID, slow: SLOW, adult: ADULT, none: { ...GOOD, only: 'nothing' as const } }[f.skill ?? 'good'], game = new Road({ seed: f.seed ?? 4, part: 2, body: skill.camera }), bot = new RoadBot({ seed: f.seed ?? 4, skill }); fresh = true; let now = 1e6, on = false, i = 0, k = 0, t0 = 0, nth = f.nth ?? 1, was: Act | null = null, skip = f.skip ?? 0; game.start(now); thief.reset(); things.reset(); const log: string[] = [], bad: string[] = []; let tris = 0, calls = 0;
    for (let n = 0; n < 60 * 90; n++) {
      now += F * 1000; for (const x of bot.poll(now, game.view)) game.push(x); game.tick(now); const v = game.view, ev: RoadEvent[] = game.drain(); const o = v.things.find((x) => x.kind === 'thief') ?? null; for (const e of ev) thief.onEvent(e, v); thief.update(v, o, v.time, F); t0 += F; thief.root.traverse((x) => { if (!Number.isFinite(x.position.x + x.scale.x + x.quaternion.x) && bad.length < 5) bad.push(`${x.name} ${thief.act} ${t0.toFixed(2)}`); });
      if (thief.act !== was) { was = thief.act; log.push(`${t0.toFixed(2)} ${was}`); if (f.act && was === f.act && --nth === 0) on = true; } if (!f.act && t0 >= (f.from ?? 0)) on = true;
      phase += v.hero.speed * F * 1.9; hero.root.position.set(v.hero.x, v.hero.y, v.hero.z); hero.root.rotation.y = v.hero.yaw; void roadPose; if (!f.close || f.things) things.update({ ...v, things: v.things.filter((x) => x.kind !== 'thief') } as never, ev.filter((e) => !('kind' in e && e.kind === 'thief')) as never, F, cam); things.root.visible = !f.close || !!f.things; hero.root.visible = !f.close; look(v, f);
      if (!on) continue; if (skip-- > 0) continue; if (f.stop && !thief.act) break; if (i++ % (f.every ?? 6)) continue;
      v.lamps.forEach((l, j) => { if (j < 200) { M.makeTranslation(-l.side * (ROAD / 2 + 0.6), 0, l.z); posts.setMatrixAt(j, M); heads.setMatrixAt(j, M); } }); posts.count = heads.count = Math.min(200, v.lamps.length); posts.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
      if (k === 0) { const vis = [things.root, hero.root, posts, heads, road, side].map((x) => { const q = x.visible; x.visible = false; return [x, q] as const; }); gl.render(s, cam); tris = gl.info.render.triangles; calls = gl.info.render.calls; for (const [x, q] of vis) x.visible = q; }
      gl.render(s, cam); const x = k % cols * w, y = Math.floor(k / cols) * hh; g.drawImage(gl.domElement, x, y); g.fillStyle = '#fff'; g.fillText(`${thief.act} ${t0.toFixed(2)} ${o?.mood ?? '-'} ${o?.hp ?? ''}`, x + 5, y + hh - 6); if (++k >= count) break;
    }
    return { url: sheet.toDataURL('image/jpeg', 0.9), log, bad, tris, calls };
  }
  return { film, thief, scene: s, camera: cam, renderer: gl };
}
