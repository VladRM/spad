/**
 * duel-fire.html: the fire of the duel on the real hero, the real dragon and the old bridge, played by hand on a clock (no rules).
 *   ?at=jet|block|catch|throw|wave|film  &t=1.4 (frozen at that second; without: again and again)  &hero=left  &cam=wide|low|side
 *   window.__fire.to(at, t, query) draws another moment (scripts/duel/fire.mjs).
 */
import { Color, Group, Mesh, PlaneGeometry, Vector3, type Object3D } from 'three';
import { HUE, lerp } from '../../comun/fx/glsl.ts';
import { FakeGame } from '../../dragon/view/fake.ts';
import { SunShow } from '../../dragon/view/stage.ts';
import type { AttackView, DuelEvent, DuelView } from '../types.ts';
import type { Spots } from '../view/parts.ts';
import { DuelFire } from './fire.ts';
import { over } from './parts.ts';
import { HEAT } from './march.ts';

type At = 'jet' | 'block' | 'catch' | 'throw' | 'wave' | 'film';
const q = new URLSearchParams(location.search), canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!, show = new SunShow(canvas), STEP = 1 / 60, fire = new DuelFire(), spots: Spots = { mouth: new Vector3(), aim: new Vector3(0, -0.2, 1), head: new Vector3(), chest: new Vector3(), claw: new Vector3(), tail: new Vector3(), plate: new Vector3(), hero: new Vector3(), hilt: new Vector3(), tip: new Vector3(), guard: new Vector3() };
const LONG: Record<At, number> = { jet: 3.2, block: 3.2, catch: 2.6, throw: 2, wave: 2.6, film: 12.4 };
const WARN = 1.05, COME = 0.25, BURN = 1.1, CAUGHT = 0.7;       // as the rules do it: who is hit is hit at once, who holds has caught it before the fire ends
interface Act { attack: AttackView | null; shield: boolean; heat: number; lit: boolean; slash: number; jump: number; hurt: number; blow: boolean; events: DuelEvent[] }
const BLUE = new Color(0.1, 0.45, 0.95), NIGHT = new Color(0.03, 0.08, 0.22), RED = new Color(0.4, 0.1, 0.03);
const none = (): Act => ({ attack: null, shield: false, heat: 0, lit: false, slash: -1, jump: -1, hurt: -1, blow: false, events: [] });
const told = new Set<string>(); let part = 0;
/** What happens at second t of a scene. */
function script(at: Exclude<At, 'film'>, t: number, o: Act) {
  const once = (n: string, ...e: DuelEvent[]) => { const k = `${part}${at}${n}`; if (!told.has(k)) { told.add(k); o.events.push(...e); } }, id = part * 10 + 1;
  const attack = (kind: 'breath' | 'wave', warn: number, come: number, burn: number): number => { const land = warn + come, s = t - land, stage = t < warn ? 'warn' : s < 0 ? 'come' : s < burn ? 'now' : 'over', since = stage === 'warn' ? t : stage === 'come' ? t - warn : stage === 'now' ? s : s - burn, long = stage === 'warn' ? warn : stage === 'come' ? come : stage === 'now' ? burn : 0.6; if (stage !== 'over' || since < 0.6) o.attack = { id, kind, stage, since, k: Math.min(1, since / long), left: -s, total: land, from: 1, lane: 0, nth: 1, of: 1, x: 0, y: 0, z: kind === 'wave' ? t < warn ? -8 : lerp(-8, 0, (t - warn) / come) : 0, answered: null, perfect: false }; if (t >= warn) once('c', { type: 'come', id, kind }); if (s >= 0) once('t', { type: 'touch', id, kind }); return s; };
  if (at === 'jet') { const s = attack('breath', WARN, COME, 0.05); if (s > 0.02 && s < 0.6) o.hurt = s; if (s > 0) once('h', { type: 'hurt', kind: 'breath', hearts: 4 }); }
  if (at === 'block' || at === 'catch') { const s = at === 'block' ? attack('breath', WARN, COME, BURN) : attack('breath', 0.1, 0.12, BURN); o.shield = s > -0.45 && s < BURN + 0.18; o.heat = s < 0 ? 0 : Math.min(1, s / CAUGHT); if (s > 0) once('b', { type: 'block' }); if (s > CAUGHT) { o.lit = true; once('l', { type: 'lit' }); } }
  if (at === 'throw') { o.lit = t < 0.62; const s = t - 0.55; if (s > 0 && s < 0.45) { o.slash = s; o.blow = true; once('s', { type: 'slash', degrees: 28 }); } if (s > 0.2) once('n', { type: 'counter', what: 'throw', plate: 8, power: 1 }); }
  if (at === 'wave') { const s = attack('wave', 0.8, 0.85, 0.12), u = (s + 0.36) / 0.72; if (u > 0 && u < 1) o.jump = u; }
}
const FILM: [Exclude<At, 'film'>, number][] = [['jet', 3.1], ['block', 2.75], ['catch', 2.1], ['throw', 1.9], ['wave', 2.5]];
const v = { now: 0, time: 0, pace: 1, state: 'play', why: null, act: 2, hero: { x: 0, y: 0, z: 0, act: 'stand', since: 0, k: 0, dir: 1, shield: false, shieldFor: 0, degrees: 28, blow: null, heat: 0, lit: false, hearts: 5, maxHearts: 5, safe: false, lean: 0 }, dragon: { act: 'idle', since: 0, k: 0, attack: null, chance: null, off: 8, hurt: { since: 9999, power: 0, by: 'throw' } }, loose: [], got: 0, need: 3, streak: 0, way: 0, great: null, hint: null, sword: null, stats: {} } as unknown as DuelView;
/** The old stage plays the bodies: its own fire is taken out, its view is told what the script says. */
const old = new FakeGame('idle', { still: false, from: 1, lane: 0, freed: 20, deg: 28 }), inner = show as unknown as { breath: () => void; stream: { set: () => void; root: Object3D }; waves: { set: () => void; root: Object3D }[]; guard: Mesh | null; mouth: Vector3; heart: Vector3; head: Object3D; lumps: unknown; marks: { live: () => void }; blade: { mesh: Mesh } };
const pools = Array.from({ length: 10 }, () => { const m = new Mesh(new PlaneGeometry(2, 2), over({ power: { value: 0 } }, 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `${HEAT} uniform float power; varying vec2 p; void main() { float k = max(0., 1. - length(p)); gl_FragColor = vec4(show(lin(1., .42, .08), power * k * k * .62).rgb, 0.); }`)); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 3; return m; }); let pool = 0;
const glow = (at: Vector3, power: number, radius: number) => { const m = pools[pool]; if (!m || power < 0.01) return; pool++; m.position.set(at.x, 0.03 + pool * 0.002, at.z); m.scale.setScalar(radius); ((m.material as unknown) as { uniforms: { power: { value: number } } }).uniforms.power.value = power; m.visible = true; };
let clock = 0; const EYES: Record<string, [Vector3, Vector3]> = { main: [new Vector3(1.75, 2.35, 5.3), new Vector3(-0.1, 1.95, -5)], wide: [new Vector3(1.2, 3, 6), new Vector3(0, 1.8, -5)], low: [new Vector3(2.2, 1.6, 5), new Vector3(-0.2, 2, -5)], side: [new Vector3(7, 2.4, -1), new Vector3(0, 1.6, -3)] };
function step(at: At, t: number, dt: number, p: URLSearchParams) {
  let scene = at as Exclude<At, 'film'>, u = t; if (at === 'film') { part = 0; while (part < FILM.length - 1 && u > FILM[part][1]) u -= FILM[part++][1]; scene = FILM[part][0]; }
  const o = none(); script(scene, u, o); clock += dt; const h = v.hero, a = o.attack; v.time = clock; v.now = clock * 1000; v.dragon.attack = a; h.shieldFor = o.shield ? h.shieldFor + dt : 0; h.shield = o.shield; h.heat = o.heat; h.lit = o.lit; h.blow = o.blow ? 'throw' : null; h.y = o.jump >= 0 ? 1.35 * 4 * o.jump * (1 - o.jump) : 0; h.act = o.slash >= 0 ? 'slash' : o.jump >= 0 ? 'jump' : o.hurt >= 0 ? 'hurt' : 'stand'; h.since = Math.max(o.slash, o.hurt, 0); v.dragon.hurt.since += dt * 1000; if (o.events.some((e) => e.type === 'counter')) v.dragon.hurt.since = 0;
  const g = old.view, G = g.hero, d = g.dragon; g.time = clock; g.now = clock * 1000; G.act = o.slash >= 0 ? 'slash' : o.jump >= 0 ? 'jump' : o.hurt >= 0 ? 'hurt' : 'move'; G.since = o.slash >= 0 ? o.slash : o.jump >= 0 ? o.jump * 0.72 : o.hurt >= 0 ? o.hurt : clock; G.k = o.jump >= 0 ? o.jump : o.hurt / 0.6; G.y = h.y; G.shield = o.shield; G.riposte = o.slash >= 0 ? 'return' : null; G.degrees = 28; d.hurt.since = v.dragon.hurt.since; d.doing = a ? a.kind === 'wave' ? 'wave' : 'fire' : null;
  const warm = a && (a.stage === 'warn' || a.stage === 'come' || a.stage === 'now' && a.k < 0.95); d.act = !warm ? v.dragon.hurt.since < 700 ? 'struck' : 'idle' : a.stage === 'warn' ? 'warn' : 'strike'; d.since = a?.since ?? clock; d.k = a?.k ?? 0; if (d.act === 'struck') { d.since = d.hurt.since / 1000; d.k = d.since / 0.7; }
  g.suns = []; g.dangers = []; show.step(g, o.slash >= 0 && o.slash <= dt * 1.5 ? [{ type: 'slash', degrees: 28 }] : [], dt); if (inner.guard) inner.guard.visible = false; inner.stream.root.visible = false;
  const rig = show.hero!; spots.mouth.copy(inner.mouth); spots.chest.copy(inner.heart); inner.head.getWorldPosition(spots.head); spots.hero.set(h.x, h.y, h.z); spots.hilt.copy(rig.hilt); spots.tip.copy(rig.tip); spots.guard.set(rig.root.position.x, 1.1, rig.root.position.z - 0.8); spots.plate.copy(spots.chest); spots.aim.set(0, 1, -7).sub(spots.mouth).setY(1 - spots.mouth.y + 0).normalize(); spots.aim.set(0, 1.1 - spots.mouth.y, -spots.mouth.z).normalize();
  const trail = (inner.blade.mesh.material as unknown as { uniforms: Record<string, { value: Color }> }).uniforms, hot = o.lit || o.slash >= 0; trail.tint.value = hot ? HUE.gold : HUE.ice; trail.deep.value = hot ? HUE.deep : BLUE; trail.dark.value = hot ? RED : NIGHT;
  for (const m of pools) m.visible = false; pool = 0; for (const e of o.events) fire.onEvent(e, v, spots);
  const [eye, aim] = EYES[p.get('cam') ?? 'main'], c = show.camera; c.position.copy(eye); c.lookAt(aim); if (c.fov !== 45) { c.fov = 45; c.updateProjectionMatrix(); } c.updateMatrixWorld(); fire.update(v, spots, c, clock, dt, glow);
}
function start() { told.clear(); part = 0; clock = 0; v.dragon.hurt.since = 9999; show.reset(); fire.reset(); }
function to(at: At, t: number, search = '') { const p = new URLSearchParams(search); start(); for (let i = 0; i < 40; i++) { step('throw', 1.9, STEP, p); } told.clear(); v.dragon.hurt.since = 9999; fire.reset(); let s = 0; while (s < t - 1e-6) { const d = Math.min(STEP, t - s); s += d; step(at, s, d, p); } show.draw(); return `${at} ${t.toFixed(3)}`; }
declare global { interface Window { __ready?: boolean; __error?: string; __fire?: unknown } }
try {
  fire.warm(); const all = new Group(); all.add(fire.root, ...pools); show.scene.add(all); await show.load({ rewards: q.get('wear')?.split(',') ?? ['crabShield', 'beetleHorns'], hand: q.get('hero') === 'left' ? 'left' : 'right' }); fire.reset();
  inner.breath = () => {}; inner.stream.set = () => {}; inner.marks.live = () => {}; for (const w of inner.waves) w.set = () => { w.root.visible = false; };
  const at = (q.get('at') ?? 'block') as At, frames: number[] = [], gpu: number[] = []; window.__fire = { to: (a: At, t: number, s?: string) => to(a, t, s ?? location.search), show, fire, frames, gpu, LONG, run: false };
  if (q.has('t')) info.textContent = to(at, Number(q.get('t'))); else if (!q.has('shots')) {
    let sum = 0, was = performance.now(); start(); const w = window.__fire as { run: boolean }; w.run = !q.has('wait'); if (q.has('film')) info.style.display = 'none';
    const go = (now: number) => { const dt = Math.min(0.05, (now - was) / 1000); frames.push(now - was); was = now; if (w.run) sum += dt; if (sum > LONG[at]) { sum = 0; start(); (window.__fire as { done?: boolean }).done = true; } step(at, sum, w.run ? dt : 0.0001, q); show.draw(); if (show.cost.gpu !== null) gpu.push(show.cost.gpu); info.textContent = `${at} ${sum.toFixed(2)}  gpu ${show.cost.gpu?.toFixed(1) ?? '?'} ms`; requestAnimationFrame(go); }; requestAnimationFrame(go); }
  addEventListener('resize', () => show.resize()); window.__ready = true;
} catch (e) { window.__error = String((e as Error).stack ?? e); console.error(e); }
