/**
 * Film strips of the hero of the duels (development only; nothing of the game imports it). In any page of the dev server:
 *   const lab = await (await import('/src/garzi/art/hero-lab.ts')).heroLab({ hand: 'right', wear: [] });
 *   lab.film(lab.script([{ act: 'jump', len: .4 }, { act: 'slash', riposte: 'smash', len: .5 }]), { from: .3, every: 2, count: 12 })   -> data URL of a sheet
 *   lab.film(lab.real({ round: 0, seed: 4 }), { when: (v) => v.hero.riposte === 'legs' && v.hero.act === 'slash', every: 2, count: 12 })
 */
import * as THREE from 'three';
import { Guards } from '../sim.ts';
import { GOOD, GuardsBot, KID } from '../bot.ts';
import { Figure, guardPose } from '../figures.ts';
import { BURST, HERO, NICK, RIPOSTES } from '../tuning.ts';
import type { Answer, Blow, GuardsEvent, GuardsView, HeroAct, Kind, Riposte } from '../types.ts';
import makeHero from './hero.ts';

export interface Beat { act: HeroAct; len: number; riposte?: Riposte; quick?: boolean; deg?: number; dir?: -1 | 1; shield?: boolean; chance?: Answer | 'burst'; blow?: Blow; guard?: GuardsView['guards'][number]['act']; kind?: Kind; vx?: number; sword?: number; charge?: number; pace?: number }
export interface Film { from?: number; when?: (v: GuardsView, e: GuardsEvent[]) => boolean; skip?: number; every: number; count: number; cols?: number; w?: number; h?: number; side?: number; near?: number; turn?: number; trail?: boolean; note?: string }
type Source = Generator<{ v: GuardsView; e: GuardsEvent[]; dt: number }>;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k, soft = (k: number) => 1 - (1 - k) ** 3, F = 1 / 60;

export async function heroLab(o: { hand?: 'left' | 'right'; wear?: string[] } = {}) {
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(47, 16 / 9, 0.1, 100); s.background = new THREE.Color('#3E3F63'); s.add(new THREE.HemisphereLight('#C9CCF2', '#4A4668', 1.5));
  const key = new THREE.DirectionalLight('#FFE3BE', 2.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = 0.03; const c = key.shadow.camera; c.left = c.bottom = -6; c.right = c.top = 6; s.add(key, key.target);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6A6480', roughness: 0.95 })); floor.receiveShadow = true; s.add(floor, new THREE.PolarGridHelper(20, 24, 14, 64, '#575270', '#575270').translateY(0.01));
  const hero = await makeHero(); hero.wear(o.wear ?? []); hero.hand(o.hand ?? 'right'); s.add(hero.root); const lamp = new THREE.PointLight('#8FF4FF', 3, 5, 1.8); s.add(lamp);
  const figs = new Map<Kind, Figure>(), figure = (k: Kind) => { let f = figs.get(k); if (!f) { figs.set(k, f = new Figure(k)); s.add(f.root); } return f; };
  const LONG = 7, P = new Float32Array(LONG * 6), ribbon = new THREE.BufferGeometry(); ribbon.setAttribute('position', new THREE.BufferAttribute(P, 3)); const idx: number[] = []; for (let i = 0; i < LONG - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); ribbon.setIndex(idx);
  const trail = new THREE.Mesh(ribbon, new THREE.MeshBasicMaterial({ color: '#8FF4FF', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })); trail.frustumCulled = false; s.add(trail);
  const eye = new THREE.Vector3(); let yaw = 0, fresh = true;

  function look(v: GuardsView, dt: number, f: Film) {
    const h = v.hero, g = v.guards.find((x) => x.id === v.focus)!, want = Math.atan2(g.x - h.x, g.z - h.z), k = fresh ? 1 : 1 - Math.exp(-dt * 5.5), m = fresh ? 1 : 1 - Math.exp(-dt * 9); fresh = false;
    yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * k; eye.x += (h.x - eye.x) * m; eye.z += (h.z - eye.z) * m;
    const y = yaw + (f.turn ?? 0), fx = Math.sin(y), fz = Math.cos(y), rx = -fz, rz = fx, side = f.side ?? -1.35, back = 3.6 / (f.near ?? 1); cam.position.set(eye.x - fx * back + rx * side, 2.3 + h.y * 0.3, eye.z - fz * back + rz * side);
    if (f.turn) cam.lookAt(eye.x, 1, eye.z); else cam.lookAt(eye.x + fx * 2.6 + rx * side * 0.55, 1.55, eye.z + fz * 2.6 + rz * side * 0.55);
    key.target.position.set(h.x, 0, h.z); key.position.set(h.x - fx * 5 - rx * 5, 11, h.z - fz * 5 - rz * 5);
  }
  function put(v: GuardsView, dt: number, f: Film) {
    hero.update(v, v.time, dt); look(v, dt, f); for (const x of figs.values()) x.root.visible = false;
    for (const g of v.guards) { if (g.act === 'beaten' && g.k > 0.6) continue; const x = figure(g.kind); x.root.visible = true; x.root.position.set(g.x, 0, g.z); x.root.rotation.y = g.yaw; x.pose(guardPose(g, v.time), Math.hypot(g.x - v.hero.x, g.z - v.hero.z)); }
    lamp.position.lerpVectors(hero.hilt, hero.tip, 0.45); P.copyWithin(6, 0); hero.hilt.lerp(hero.tip, 0.25).toArray(P, 0); hero.tip.toArray(P, 3); ribbon.attributes.position.needsUpdate = true; trail.visible = f.trail !== false && (v.hero.act === 'slash' || v.hero.act === 'special');
  }
  /** Runs a source and draws `count` pictures, every `every`th of 60 a second, from the moment asked for. */
  function film(src: Source, f: Film) {
    const w = f.w ?? 480, h = f.h ?? 270, cols = f.cols ?? 4, sheet = document.createElement('canvas'); sheet.width = w * cols; sheet.height = h * Math.ceil(f.count / cols); const g = sheet.getContext('2d')!; g.font = `${Math.max(9, w / 34)}px monospace`;
    gl.setPixelRatio(1); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fresh = true; let on = false, i = 0, n = 0, skip = f.skip ?? 0, at = 0, been = false;
    for (const { v, e, dt } of src) {
      put(v, dt, f); at += dt; if (!on) { const now = f.when ? f.when(v, e) : at >= (f.from ?? 0) - 1e-6; if (now && !been && skip-- <= 0) on = true; been = now && !!f.when; } if (!on) { if (at > 200) break; continue; }
      if (i++ % f.every) continue; gl.render(s, cam); const x = n % cols * w, y = Math.floor(n / cols) * h; g.drawImage(gl.domElement, x, y); g.fillStyle = '#fff'; g.fillText(`${v.hero.act} ${v.hero.riposte ?? ''} ${v.hero.since.toFixed(3)}${v.pace ? '' : ' stop'}`, x + 5, y + h - 6); if (++n >= f.count) break;
    }
    return sheet.toDataURL('image/jpeg', 0.88);
  }
  const blank = (kind: Kind): GuardsView => ({ now: 0, time: 0, pace: 1, state: 'play', why: null, round: 0, guards: [{ id: 1, kind, x: 0, z: 0, yaw: 0, act: 'idle', since: 0, k: 0, blow: null, nth: 1, of: 1, left: 0, from: 1, hp: 1, plates: 3, hurt: { since: 9999, power: 0, by: 'burst' } }], focus: 1,
    hero: { x: 0, y: 0, z: 4.4, yaw: Math.PI, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: -140, hearts: 5, maxHearts: 5, safe: false, lean: 0 }, shots: [], chance: null, chain: 0, charge: 0, hint: null, sword: null, stats: { seconds: 0, links: 0, best: 0, perfect: 0, heartsLost: 0, specials: 0, friends: 0, retries: 0 } });
  /** Beats one after another, with the paths of the rules. Half a second of standing first. */
  function* script(beats: Beat[]): Source {
    const v = blank(beats[0]?.kind ?? 'lance'), h = v.hero, g = v.guards[0]; let th = 0, r = 4.4, ago = 9999; const home = beats[0]?.kind === 'bow' ? 8 : 4.4; r = home;
    for (const b of [{ act: 'move', len: 0.5, sword: beats[0]?.sword, charge: beats[0]?.charge } as Beat, ...beats]) {
      const R = b.riposte ? RIPOSTES[b.riposte] : null, land = R?.land ?? (b.quick ? NICK.land : BURST.land), far = b.riposte === 'return' && home > 5, y0 = h.y, r0 = r; let t = 0, hit = false; if (b.dir) h.dir = b.dir; if (b.deg !== undefined) h.degrees = b.deg;
      while (t < b.len - 1e-6) {
        const was = t, pace = b.pace ?? 1; t += F * pace; v.time += F * pace; v.now += F * 1000; ago += F * 1000; h.act = b.act; h.since = t; h.k = Math.min(1, t / (b.act === 'raise' ? 0.3 : b.act === 'duck' ? 0.15 : b.act === 'jump' ? HERO.airtime : b.act === 'dash' ? HERO.dashTime : b.act === 'down' ? 1.2 : b.act === 'hurt' ? HERO.hurt : b.len)); h.riposte = b.riposte ?? null; h.shield = !!b.shield; v.charge = b.charge ?? 0;
        v.sword = b.sword === undefined ? null : { t: 0, angle: b.sword, hilt: { x: 0.7, y: -0.35 }, tip: { x: 0, y: 0 }, ok: true, cut: null, trouble: null };
        v.chance = b.chance ? { what: b.chance as 'burst', left: 1, k: 1 } : null; g.act = b.guard ?? 'idle'; g.blow = b.blow ?? null; g.since = t; g.k = t / b.len; g.left = Math.max(0, b.len - t);
        if (b.act === 'dash') th += h.dir * HERO.dash / r * (soft(Math.min(1, t / HERO.dashTime)) - soft(was / HERO.dashTime));
        if (b.act === 'jump') { const k = Math.min(1, t / HERO.airtime); h.y = 4 * HERO.jump * k * (1 - k); } else if (b.act !== 'slash') h.y = Math.max(0, h.y - 6 * F);
        if (b.act === 'slash') {
          const k = Math.min(1, t / land), w = Math.min(1, was / land), to = R ? R.reach : b.quick ? NICK.reach : HERO.close; if (!far && k < 1) r = lerp(r0, to, soft(k)); if (b.riposte === 'legs') th += (k - w) * h.dir; if (b.riposte === 'flank') th += (k - w) * 0.65 * h.dir; if (b.riposte === 'smash') h.y = k < 1 ? y0 * (1 - k) + 5 * k * (1 - k) : 0; else h.y = 0;
          if (!hit && t >= land) { hit = true; ago = 0; for (let i = 0; i < 4; i++) { v.pace = 0; g.hurt.since = ago; h.x = r * Math.sin(th); h.z = r * Math.cos(th); h.yaw = th + Math.PI; yield { v, e: [], dt: F }; v.now += F * 1000; ago += F * 1000; } v.pace = 1; }
        }
        if (b.vx) th += b.vx * F / r; if (b.act !== 'slash' || (R || b.quick) && t > land + 0.1) r += Math.min((home - r) * (1 - Math.exp(-9 * F)), 15 * F); g.hurt.since = b.guard === 'idle' ? 9999 : ago;
        h.x = r * Math.sin(th); h.z = r * Math.cos(th); h.yaw = th + Math.PI; yield { v, e: [], dt: F };
      }
    }
  }
  function* real(q: { round: 0 | 1 | 2 | 3; seed: number; kid?: boolean }): Source {
    const sim = new Guards({ seed: q.seed, round: q.round }), bot = new GuardsBot({ seed: q.seed, skill: q.kid ? KID : GOOD }); let now = 1e6; sim.start(now); bot.poll(now, sim.view);
    for (let i = 0; i < 60 * 240 && sim.view.state !== 'won'; i++) { now += 1000 / 60; for (const x of bot.poll(now, sim.view)) sim.push(x); sim.tick(now); if (sim.view.state === 'lost' && sim.view.hero.since > 1.1) sim.retry(now); yield { v: sim.view, e: sim.drain(), dt: F }; }
    for (let i = 0; i < 300; i++) { now += 1000 / 60; sim.tick(now); yield { v: sim.view, e: sim.drain(), dt: F }; }
  }
  /** How it moves, in numbers: the largest step of hilt and tip between two pictures outside of blows, not-a-numbers, blade far from the guard at the instant of a hit. */
  function check(q: Parameters<typeof real>[0]) {
    const out = { frames: 0, nan: 0, jumps: [] as string[], under: 0, hits: {} as Record<string, number[]>, ms: 0 }, a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), H = new THREE.Vector3(), Q = new THREE.Vector3(); let ready = false, act = '';
    for (const { v, e, dt } of real(q)) {
      const t0 = performance.now(); hero.update(v, v.time, dt); out.ms += performance.now() - t0; out.frames++; const h = v.hero; if (![hero.tip, hero.hilt, hero.chest, hero.guard].every((x) => Number.isFinite(x.x + x.y + x.z))) out.nan++;
      if (hero.tip.y < -0.05) out.under++; H.copy(hero.hilt).sub(hero.root.position); Q.copy(hero.chest).sub(hero.root.position);
      if (ready && (Q.distanceTo(b) > 0.42 || h.act !== 'slash' && h.act !== 'special' && h.act !== 'hurt' && H.distanceTo(a) > 0.62)) out.jumps.push(`${act}>${h.act} ${h.riposte ?? ''} ${h.since.toFixed(2)} chest ${Q.distanceTo(b).toFixed(2)} hand ${H.distanceTo(a).toFixed(2)}`); a.copy(H); b.copy(Q); ready = true; act = h.act;
      for (const x of e) if (x.type === 'hit' && (h.act === 'slash' || h.act === 'special')) { const g = v.guards.find((y) => y.id === x.id)!; let near = 9; for (let k = 0; k <= 1; k += 0.05) { d.lerpVectors(hero.hilt, hero.tip, k); near = Math.min(near, Math.hypot(d.x - g.x, d.z - g.z)); } (out.hits[x.by] ??= []).push(+near.toFixed(2)); }
    }
    out.ms /= out.frames; return out;
  }
  const cost = () => { gl.info.reset(); let n = 0, calls = 0; hero.root.traverseVisible((x) => { const m = x as THREE.InstancedMesh; if (!m.isMesh) return; calls++; const g = m.geometry, k = Math.min(g.index?.count ?? g.attributes.position.count, g.drawRange.count); n += k / 3 * (m.isInstancedMesh ? m.count : 1); }); return { triangles: Math.round(n), calls }; };
  return { film, script, real, check, cost, hero, dispose: () => gl.dispose() };
}
