/**
 * Look at one thing at a time. joc-lab.html?…  (development only, not part of the built game)
 *   enemy=crab  hero=1  arena=falls  model=NAME (the bare .glb, before its .ts exists); they combine
 *   enemy: mood=idle|windup|strike|blocked|laugh|dizzy|cut|defeated|intro|all  attack=claw line=45 k=0.6 since=400 cut=1 plates=5
 *   hero:  angle=45 hx=.4 hy=-.5 (hand, shoulder widths)  mood=ready|blocked|hurt|cut|won  wear=claw,tail
 *   view=game | front | side | top | back | three-quarter,  zoom=1.5 (closer), at=x,y,z (look there)
 *   t=1.2  simulate one second up to that time, draw once, stop (for pictures); without t it runs live, drag to turn (not in view=game)
 *   stats=1  triangles and draw calls   marks=1  golden hexagons at plate(i), a ball at muzzle(), the duel plane line   sun=x,y,z
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadModel } from '../comun/load.ts';
import type { Arena, AttackId, BattleView, EnemyRig, EnemyView, HeroRig, Level, MakeArena, MakeEnemy, MakeHero, Mood } from './types.ts';
import { BLADE, CAMERA, COLORS, DUEL_CENTRE, ENEMY_POS, FLOOR, HERO_POS, SW } from '../comun/frame.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => q.has(k) ? Number(q.get(k)) : d;
const info = document.querySelector<HTMLElement>('#info')!;
const DEFAULT_ATTACK: Record<string, AttackId> = { dummy: 'beam', crab: 'claw', beetle: 'horn', scorpion: 'bolt', dragon: 'fire' };
const MOODS: Mood[] = ['idle', 'windup', 'strike', 'blocked', 'laugh', 'dizzy', 'cut', 'defeated'];
/** How long a mood lasts when nobody says otherwise, ms. */
const LONG: Partial<Record<Mood, number>> = { windup: 1500, strike: 2000, dizzy: 4000, blocked: 700, laugh: 1200, cut: 600, intro: 2500, defeated: 2500, idle: 3000 };

const bare = <T,>(path: string): Promise<{ default: T }> => import(/* @vite-ignore */ path);
async function main() {
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(innerWidth, innerHeight);
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.0;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  document.body.append(gl.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(CAMERA.fov, innerWidth / innerHeight, 0.1, 400);
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3;

  let arena: Arena | null = null, enemy: EnemyRig | null = null, hero: HeroRig | null = null;
  const subjects: THREE.Object3D[] = [];
  const add = (o: THREE.Object3D, pos: readonly number[]) => { o.position.set(pos[0], pos[1], pos[2]); scene.add(o); subjects.push(o); };
  const [aName, eName, mName] = [q.get('arena'), q.get('enemy'), q.get('model')];
  if (aName) { arena = await (await bare<MakeArena>(`/src/joc/arena/${aName}.ts`)).default(); scene.add(arena.root); }
  if (eName) { enemy = await (await bare<MakeEnemy>(`/src/joc/art/${eName}.ts`)).default(); add(enemy.root, ENEMY_POS); }
  if (mName) add((await loadModel(mName)).root, ENEMY_POS);
  if (q.has('hero')) { hero = await (await bare<MakeHero>('/src/joc/art/hero.ts')).default(); if (q.has('wear')) hero.wear(q.get('wear')!.split(',')); add(hero.root, HERO_POS); }
  if (arena) { scene.background = arena.haze; scene.fog = new THREE.Fog(arena.haze, arena.fog.near, arena.fog.far); if (!subjects.length) subjects.push(arena.root); }
  else { scene.add(ground()); scene.background = new THREE.Color('#7F8896'); }
  lights(scene, arena ? 1 : 0.9);

  const view = q.get('view') ?? 'game', box = new THREE.Box3();
  for (const s of subjects) box.expandByObject(s);
  if (box.isEmpty()) box.setFromCenterAndSize(new THREE.Vector3(0, 2, -7), new THREE.Vector3(6, 4, 4));
  const mid = q.has('at') ? new THREE.Vector3(...q.get('at')!.split(',').map(Number)) : box.getCenter(new THREE.Vector3());
  if (view === 'game') { cam.position.set(...CAMERA.pos); cam.lookAt(...CAMERA.look); cam.zoom = num('zoom', 1); cam.updateProjectionMatrix(); }
  else {
    const dir = ({ front: [0, 0.08, 1], back: [0, 0.15, -1], side: [1, 0.08, 0], top: [0, 1, 0.01], 'three-quarter': [0.7, 0.4, 1] } as Record<string, number[]>)[view];
    if (!dir) throw new Error(`view "${view}"? game, front, back, side, top or three-quarter`);
    const s = box.getSize(new THREE.Vector3()), half = Math.max(s.y, Math.max(s.x, s.z) / Math.max(1, cam.aspect * 0.9)) / 2 * 1.12;
    cam.fov = 28; cam.updateProjectionMatrix();
    cam.position.set(dir[0], dir[1], dir[2]).normalize().multiplyScalar((half / Math.tan(14 * Math.PI / 180) + Math.min(s.x, s.z) / 2) / num('zoom', 1)).add(mid); cam.lookAt(mid);
  }

  const marks = q.has('marks') ? makeMarks(enemy, num('plates', 5)) : null; if (marks) scene.add(marks.root);
  const all = q.get('mood') === 'all', long = (m: Mood) => LONG[m] ?? 1000;
  /** The enemy as it is `ago` ms before the moment asked for. Earlier than the mood itself it was idle, or in the mood that leads to this one. */
  const enemyAt = (mood: Mood, since: number, k: number): EnemyView => {
    if (since < 0) {
      const was: Mood = mood === 'cut' || mood === 'defeated' ? 'dizzy' : mood === 'blocked' || mood === 'laugh' ? 'windup' : 'idle';
      return { ...enemyAt(was, Math.max(0, long(was) + since), was === 'idle' ? 0 : clamp(1 + since / long(was))) };
    }
    const id = (q.get('attack') ?? DEFAULT_ATTACK[eName ?? ''] ?? 'beam') as AttackId;
    return { mood, since, k, attack: mood === 'windup' || mood === 'strike' ? { id, line: num('line', 45) } : null, cut: num('cut', 0), plates: num('plates', 5) };
  };
  const wanted = (hero && !enemy ? 'idle' : q.get('mood') ?? 'idle') as Mood, timed = wanted === 'windup' || wanted === 'strike' || wanted === 'dizzy';
  const kEnd = q.has('k') ? num('k', 0) : q.has('since') && timed ? clamp(num('since', 0) / long(wanted)) : timed ? 0.6 : 0;
  const sinceEnd = num('since', timed ? kEnd * long(wanted) : wanted === 'idle' ? 3000 : wanted === 'defeated' ? 2000 : 300);
  const step = (t: number, dt: number, ago: number) => {
    const since = sinceEnd - ago, live = !q.has('t');
    let ev: EnemyView;
    if (!live) ev = enemyAt(wanted, since, since > 0 && sinceEnd > 0 ? kEnd * since / sinceEnd : 0);
    else {
      const list = all ? MOODS : wanted === 'blocked' || wanted === 'laugh' ? ['windup' as Mood, wanted] : wanted === 'cut' || wanted === 'defeated' ? ['dizzy' as Mood, wanted] : [wanted];
      let x = (t * 1000) % list.reduce((a, m) => a + long(m), 0), i = 0;
      while (x > long(list[i])) x -= long(list[i++]);
      ev = enemyAt(list[i], x, x / long(list[i]));
      if (all) info.textContent = list[i];
    }
    enemy?.update(ev, t, dt); hero?.update(battle(t * 1000, ev, ago), t, dt); arena?.update(t, dt); marks?.update();
  };
  const draw = () => gl.render(scene, cam);
  const stats = () => {
    const count = (root: THREE.Object3D) => { let tris = 0, calls = 0; root.traverseVisible((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry, n = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1; tris += (g.index?.count ?? g.attributes.position.count) / 3 * n; calls++; }); return `${Math.round(tris)} triangles, ${calls} draw calls`; };
    const line = [enemy && `${eName}: ${count(enemy.root)}`, mName && `${mName}: ${count(subjects[0])}`, hero && `hero: ${count(hero.root)}`, arena && `${aName}: ${count(arena.root)}`, `frame with shadows and floor: ${gl.info.render.triangles} triangles, ${gl.info.render.calls} draw calls`,
      (() => { const b = new THREE.Box3(), s = new THREE.Vector3(); for (const o of subjects) b.expandByObject(o); b.getSize(s); return `size ${s.x.toFixed(2)} x ${s.y.toFixed(2)} x ${s.z.toFixed(2)}`; })()].filter(Boolean).join('\n');
    (window as any).__stats = line; if (q.has('stats')) info.textContent = line;
  };
  if (q.has('t')) {
    const end = num('t', 1), n = 60;
    for (let i = n; i >= 0; i--) step(end - i / 60, 1 / 60, i * 1000 / 60);
    draw(); stats(); draw();
  } else {
    if (view !== 'game') { const o = new OrbitControls(cam, gl.domElement); o.target.copy(mid); o.update(); }
    let last = performance.now(); const t0 = last;
    gl.setAnimationLoop(() => { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; step((now - t0) / 1000, dt, 0); draw(); if (gl.info.render.frame % 60 === 5 && !all) stats(); });
    addEventListener('resize', () => { gl.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); });
  }
  (window as any).__lab = { scene, cam, gl, enemy, hero, arena };
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** Sane default light: warm sun with shadow from the upper right, cool light from behind, soft sky. The game has its own rig per level. */
function lights(scene: THREE.Scene, k: number) {
  const [x, y, z] = (q.get('sun') ?? '6,10,6').split(',').map(Number);
  const sun = new THREE.DirectionalLight('#FFEFD8', 2.5 * k); sun.position.set(x, y, z - 4); sun.target.position.set(0, 1, -4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 0.5, far: 40 });
  const rim = new THREE.DirectionalLight('#9FC8FF', 1.8 * k); rim.position.set(-6, 7, -18); rim.target.position.set(0, 2, -4);
  scene.add(sun, sun.target, rim, rim.target, new THREE.HemisphereLight('#CFE3FF', '#7A665C', 0.55 * k));
}
function ground() {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6E6A74', roughness: 0.9 }));
  m.receiveShadow = true; m.position.z = FLOOR.z; g.add(m);
  const r = new THREE.Mesh(new THREE.RingGeometry(FLOOR.r - 0.06, FLOOR.r, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#55525c' })); r.position.set(0, 0.01, FLOOR.z); g.add(r);
  return g;
}
function makeMarks(enemy: EnemyRig | null, n: number) {
  const root = new THREE.Group(), v = new THREE.Vector3(), a = num('line', 45) * Math.PI / 180;
  const gold = new THREE.MeshBasicMaterial({ color: COLORS.block, toneMapped: false }), white = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false });
  const hex = Array.from({ length: enemy ? n : 0 }, () => { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 6).rotateX(Math.PI / 2), gold); h.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.07, 0.12), white)); root.add(h); return h; });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15), white); if (enemy) root.add(ball);
  const line = new THREE.Mesh(new THREE.BoxGeometry(5, 0.05, 0.05), gold); line.position.set(...DUEL_CENTRE); line.rotation.z = a; root.add(line);
  const id = (q.get('attack') ?? DEFAULT_ATTACK[q.get('enemy') ?? ''] ?? 'beam') as AttackId;
  return { root, update() { hex.forEach((h, i) => h.position.copy(enemy!.plate(i, v))); if (enemy) ball.position.copy(enemy.muzzle(id, v)); } };
}
/** Just enough of a battle for the hero. */
function battle(now: number, enemy: EnemyView, ago: number): BattleView {
  const a = num('angle', 60) * Math.PI / 180, hilt = { x: num('hx', 0.45), y: num('hy', -0.35) }, L = BLADE / SW;
  const text = { ro: '', en: '' }, level = { id: 'dummy', n: 1, arena: 'workshop', title: text, place: text, teaches: text, intro: text, outro: text, hearts: 3, blockTol: 20, cutTol: 30, ghost: 'never', phases: [], reward: { id: '', name: text, does: text } } satisfies Level;
  const mood = q.get('hero') && !/^(1|true|)$/.test(q.get('hero')!) ? q.get('hero')! : !q.has('enemy') && ['ready', 'blocked', 'hurt', 'cut', 'won'].includes(q.get('mood') ?? '') ? q.get('mood')! : 'ready';
  const since = (q.has('since') ? num('since', 0) : 300) - ago;
  return {
    now, level, state: mood === 'won' ? 'won' : 'fight', why: null, phase: 0, beatNo: 1, beat: null, hearts: 3, enemy,
    hero: { mood: (since >= 0 ? mood : 'ready') as BattleView['hero']['mood'], since: since >= 0 ? since : 1000 + since },
    sword: { t: now, angle: num('angle', 60), hilt, tip: { x: hilt.x + Math.cos(a) * L, y: hilt.y + Math.sin(a) * L }, ok: true, cut: null, trouble: null },
    stats: { blocks: 0, blocksOf: 0, cuts: 0, cutsMissed: 0, heartsLost: 0, retries: 0, ms: 0 },
  };
}
main().then(() => { (window as any).__ready = true; }, (e) => { info.textContent = String(e?.stack ?? e); (window as any).__error = String(e?.message ?? e); throw e; });
