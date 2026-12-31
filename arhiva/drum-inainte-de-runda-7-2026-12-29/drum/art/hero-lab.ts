/**
 * Film strips and measurements of the hero on the road (development only; nothing of the game imports it). In any page of the dev server:
 *   const lab = await (await import('/src/drum/art/hero-lab.ts')).heroLab({ hand: 'right', wear: [] });
 *   lab.film({ part: 0, seed: 4 }, { when: (v) => v.hero.act === 'jump', every: 3, count: 12, turn: 1.57 })   -> data URL of a sheet
 *   lab.check({ part: 0, seed: 4 })                                                                          -> feet that slide, snaps, not-a-numbers, cost
 */
import * as THREE from 'three';
import { Figure, guardPose } from '../../garzi/figures.ts';
import { GOOD, KID, RoadBot } from '../bot.ts';
import { Road } from '../sim.ts';
import type { Intent, Part, RoadEvent, RoadView, SwordSample } from '../types.ts';
import makeHero from './hero.ts';

export interface Run { part?: Part; seed?: number; kid?: boolean; body?: boolean; arena?: boolean; only?: boolean; /** what the bot does all the time */ always?: 'nothing' | 'slash' | 'jump' | 'duck' | 'side' | 'shield'; /** the player's sword */ sword?: (t: number) => number; light?: number; edit?: (i: Intent, t: number) => void; most?: number }
export interface Film { when?: (v: RoadView, e: readonly RoadEvent[]) => boolean; skip?: number; from?: number; every: number; count: number; cols?: number; w?: number; h?: number; /** radians around him; else the player's camera */ turn?: number; near?: number; /** height of the camera */ high?: number }
type Frame = { v: RoadView; e: RoadEvent[]; dt: number };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), smooth = (k: number) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

export async function heroLab(o: { hand?: 'left' | 'right'; wear?: string[] } = {}) {
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 100); s.background = new THREE.Color('#2E3158'); s.fog = new THREE.Fog('#2E3158', 14, 60); s.add(new THREE.HemisphereLight('#B9C2F5', '#4A4668', 1.5));
  const key = new THREE.DirectionalLight('#FFE3BE', 2.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = 0.03; const c = key.shadow.camera; c.left = c.bottom = -5; c.right = c.top = 5; s.add(key, key.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5E5A78', roughness: 0.95 })), grid = new THREE.GridHelper(40, 40, '#45426A', '#45426A').translateY(0.01); floor.receiveShadow = true; s.add(floor, grid);
  const hero = await makeHero(); hero.wear(o.wear ?? []); hero.hand(o.hand ?? 'right'); s.add(hero.root); const figs = new Map<number, Figure>(), eye = new THREE.Vector3(); let yaw = 0, arena = 0, fresh = true;

  function* source(q: Run): Generator<Frame> {
    const fps = 60, sim = new Road({ seed: q.seed ?? 4, part: q.part ?? 0, arena: q.arena, only: q.only ?? true, body: q.body }), bot = new RoadBot({ seed: q.seed ?? 4, skill: { ...(q.kid ? KID : GOOD), camera: !!q.body, ...(q.always ? { only: q.always } : {}) } }); let now = 1e6, over = 0; sim.start(now); bot.poll(now, sim.view);
    for (let i = 0; i < (q.most ?? 120) * fps && over < 3.5 * fps; i++) {
      now += 1000 / fps; const t = i / fps; for (const x of bot.poll(now, sim.view)) { if (q.sword) x.sword = { t: x.t, angle: q.sword(t), hilt: { x: 0.7, y: -0.35 }, tip: { x: 0, y: 0 }, ok: true, cut: null, trouble: null } as SwordSample; q.edit?.(x, t); sim.push(x); }
      sim.tick(now); if (sim.view.state === 'won') over++; if (sim.view.state === 'lost' && sim.view.hero.since > 1.2) sim.retry(now); if (q.light !== undefined) (sim.view as { light: number }).light = q.light; yield { v: sim.view, e: sim.drain(), dt: 1 / fps };
    }
  }
  function look(v: RoadView, dt: number, f: Film) {
    const h = v.hero, g = v.recruits.find((x) => x.id === v.focus && x.act !== 'beaten'), damp = (a: number, b: number, r: number) => fresh ? b : a + (b - a) * (1 - Math.exp(-r * dt)); yaw += wrap((g ? Math.atan2(g.x - h.x, g.z - h.z) * 0.6 : 0) - yaw) * (1 - Math.exp(-5 * dt));
    eye.set(damp(eye.x, h.x, 6.5), damp(eye.y, h.y, 9), damp(eye.z, h.z, h.speed > 1 ? 60 : 12)); arena = damp(arena, v.at === 'fight' ? 1 : 0, 2.5); fresh = false; const k = smooth(arena), up = eye.y * 0.3, F = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), R = new THREE.Vector3(-F.z, 0, F.x), me = new THREE.Vector3(eye.x, 0, eye.z);
    if (f.turn !== undefined) { const a = f.turn, r = 3.6 / (f.near ?? 1); cam.position.set(h.x - Math.sin(a) * r, f.high ?? 1.3, h.z - Math.cos(a) * r); cam.lookAt(h.x, 0.95 + h.y * 0.5, h.z); cam.fov = 47; }
    else { cam.position.set(eye.x * 0.66 + 0.95, 2.75 + up, eye.z - 4.5).lerp(me.clone().addScaledVector(F, -4.1).addScaledVector(R, -1.85).setY(2.55 + up), k); cam.lookAt(new THREE.Vector3(eye.x * 0.6 + 0.62, 1.2 + up * 0.6, eye.z + 8).lerp(me.clone().addScaledVector(F, 2.8).addScaledVector(R, -1).setY(1.2), k)); cam.fov = 60 - 13 * k; }
    if (f.near && f.turn === undefined) cam.fov /= f.near; cam.updateProjectionMatrix(); key.target.position.set(h.x, 0, h.z); key.position.set(h.x + 4, 9, h.z - 4); floor.position.z = h.z; grid.position.z = Math.round(h.z);
  }
  function put(x: Frame, f: Film) {
    hero.update(x.v, x.v.time, x.dt); look(x.v, x.dt, f); for (const g of figs.values()) g.root.visible = false;
    for (const g of x.v.recruits) { let y = figs.get(g.id); if (!y) { figs.set(g.id, y = new Figure(g.kind)); s.add(y.root); } y.root.visible = g.act !== 'beaten'; y.root.scale.setScalar(0.62); y.root.position.set(g.x, 0, g.z); y.root.rotation.y = g.yaw; y.pose(guardPose(g, x.v.time), 2); }
  }
  /** `count` pictures, every `every`th of 60 a second, from the moment asked for. */
  function film(q: Run, f: Film) {
    const w = f.w ?? 480, h = f.h ?? 270, cols = f.cols ?? 4, sheet = document.createElement('canvas'); sheet.width = w * cols; sheet.height = h * Math.ceil(f.count / cols); const g = sheet.getContext('2d')!; g.font = `${Math.max(9, w / 34)}px monospace`;
    gl.setPixelRatio(1); gl.setSize(w, h, false); cam.aspect = w / h; fresh = true; let on = false, i = 0, n = 0, skip = f.skip ?? 0, at = 0, been = false;
    for (const x of source(q)) {
      put(x, f); at += x.dt; if (!on) { const now = f.when ? f.when(x.v, x.e) : at >= (f.from ?? 0) - 1e-6; if (now && !been && skip-- <= 0) on = true; been = now && !!f.when; } if (!on || i++ % f.every) continue;
      gl.render(s, cam); const X = n % cols * w, Y = Math.floor(n / cols) * h, H = x.v.hero; g.drawImage(gl.domElement, X, Y); g.fillStyle = '#fff'; g.fillText(`${x.v.at} ${H.act} ${H.since.toFixed(2)} v${H.speed.toFixed(1)}${H.shield ? ' shield' : ''}${H.stumble ? ' stumble' : ''}${x.v.pace ? '' : ' stop'}`, X + 5, Y + h - 6); if (++n >= f.count) break;
    }
    return sheet.toDataURL('image/jpeg', 0.88);
  }
  /** How it moves, in numbers. A foot stands when its ball is at the ground; slide = its way over the ground meanwhile, units a second; `landing` = its way in the first picture on the ground, units; lifting off and the knee slide are left out. Snap = a joint that jumps against the figure from one picture to the next. */
  function check(q: Run) {
    const names = ['foot_R', 'foot_L'], ball = names.map(() => new THREE.Vector3(9, 9, 9)), low_ = [0, 0], step_ = [0, 0], p = new THREE.Vector3(), rel = new Map<string, THREE.Vector3>(), out = { frames: 0, bad: 0, stood: 0, slide: 0, landings: 0, landing: 0, worst: 0, far: [] as string[], under: 0, snaps: [] as string[], beat: [] as number[], ms: 0, top: 0, hits: [] as number[], calls: 0, triangles: 0 }; let was = '', total = 0;
    for (const x of source(q)) {
      const t0 = performance.now(); hero.update(x.v, x.v.time, x.dt); out.ms += performance.now() - t0; out.frames++; const h = x.v.hero; if (![hero.tip, hero.hilt, hero.chest, hero.guard].every((a) => Number.isFinite(a.x + a.y + a.z))) out.bad++; if (hero.tip.y < -0.03) out.under++;
      if (h.act !== 'slash' && h.act !== 'hurt') names.forEach((name, i) => { const f = hero.root.getObjectByName(name)!; p.set(0, -0.132, -0.12).applyMatrix4(f.matrixWorld); const low = p.y < 0.022 && h.y < 0.01, b = ball[i], stood = b.y < 0.022; const d = Math.hypot(p.x - b.x, p.z - b.z), n = low_[i] = low ? low_[i] + 1 : 0, prior = step_[i]; step_[i] = d;
        if (n > 2 && h.speed > 0.3 && h.act !== 'duck' && was !== 'duck' && prior < 1) { if (n === 3) { out.landings++; out.landing += prior; } else { out.stood++; total += prior; out.worst = Math.max(out.worst, prior); if (prior > 0.02 && out.far.length < 14) out.far.push(`${x.v.at} ${h.act} ${h.since.toFixed(2)} v${h.speed.toFixed(1)} ${name} ${prior.toFixed(3)}`); } }
        if (low && !stood && h.speed > 5 && h.act === 'move') out.beat.push(+(((x.v.time * 4.13333 + (i ? 0 : 1)) % 2 + 1) % 2 - 1).toFixed(2)); b.copy(p); });
      for (const name of ['head', 'chest', 'hips', 'hand_L', 'hand_R', 'foot_L', 'foot_R']) { p.setFromMatrixPosition(hero.root.getObjectByName(name)!.matrixWorld).sub(hero.root.position); const r = rel.get(name); if (!r) { rel.set(name, p.clone()); continue; } const d = p.distanceTo(r), most = name.startsWith('h') && name !== 'hand_R' && name !== 'hand_L' || name === 'chest' ? 0.16 : name === 'hand_R' && h.act === 'slash' ? 0.8 : 0.36; if (d > most && out.snaps.length < 30) out.snaps.push(`${was}>${x.v.at} ${h.act} ${h.since.toFixed(3)} ${h.riposte ?? ''} ${name} ${d.toFixed(2)}`); r.copy(p); } was = h.act;
      if (h.act === 'slash' && Math.abs(h.since - 0.1) < 0.012) for (const g of x.v.recruits) if (g.id === x.v.focus && x.v.at === 'fight') { let near = 9; for (let k = 0; k <= 1; k += 0.05) { p.lerpVectors(hero.hilt, hero.tip, k); near = Math.min(near, Math.hypot(p.x - g.x, p.z - g.z)); } out.hits.push(+near.toFixed(2)); }
      if (h.shield || h.act === 'raise') { let n = 0, calls = 0; hero.root.traverseVisible((y) => { const m = y as THREE.InstancedMesh; if (!m.isMesh) return; calls++; const g = m.geometry, k = Math.min(g.index?.count ?? g.attributes.position.count, g.drawRange.count); n += k / 3 * (m.isInstancedMesh ? m.count : 1); }); out.triangles = Math.max(out.triangles, Math.round(n)); out.calls = Math.max(out.calls, calls); }
    }
    out.ms = +(out.ms / out.frames).toFixed(3); out.slide = +(total / Math.max(1, out.stood) * 60).toFixed(4); out.landing = +(out.landing / Math.max(1, out.landings)).toFixed(4); out.beat = out.beat.filter((_, i) => i % 9 === 0).slice(0, 14); return out;
  }
  return { film, check, source, hero, dispose: () => gl.dispose() };
}
