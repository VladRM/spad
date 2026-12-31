/**
 * The effects on made-up moments of a fight. joc-fx.html?…  (development only)
 *   case=block|hold|cut|say|intro|won   enemy=dummy arena=workshop
 *   block, hold: attack=beam line=45 k=.7 aligned=0|1 ghost=1 held=.4 turn=135 (feint at turnAt=.5)     cut: dir=up-right left=.6 any=1 cut=2 (number of the plate)
 *   hold: sweep=45     say: who=enemy text=dance (what it says)
 *   ev=blocked|hit|cut|missed   what has just happened, `since` ms ago (degrees=38 for the cut)
 *   angle=135 (sword)   t=1 draws once and stops (for pictures: window.__ready); without t it runs round and round
 *   api: await window.__shot('case=…') draws another moment on the same page
 */
import type { ArenaId, AttackId, BattleEvent, BattleView, BeatView, CutDir, EnemyId, EnemyView, Level } from '../types.ts';
import { DIR_DEG, mod, undirected } from '../core/battle.ts';
import { Stage } from './stage.ts';

const ATTACK: Record<EnemyId, AttackId> = { dummy: 'beam', crab: 'claw', beetle: 'horn', scorpion: 'bolt', dragon: 'fire' };
const ARENA: Record<EnemyId, ArenaId> = { dummy: 'workshop', crab: 'falls', beetle: 'hill', scorpion: 'storm', dragon: 'bridge' };
const x = { ro: '', en: '' }, clamp = (k: number) => Math.min(1, Math.max(0, k)), LEN = 1600, WINDOW = 3000;
/** The moment `ms` (0 = the start of the beat) of the fight described by the query. */
function moment(q: URLSearchParams, ms: number, now: number): [BattleView, BattleEvent[]] {
  const num = (k: string, d: number) => q.has(k) ? Number(q.get(k)) : d, id = (q.get('enemy') ?? 'dummy') as EnemyId, kind = q.get('case') ?? 'block', attack = (q.get('attack') ?? ATTACK[id]) as AttackId, ev = q.get('ev'), end = endOf(q), after = ev ? ms - end : -1;
  const level: Level = { id, n: 1, arena: (q.get('arena') ?? ARENA[id]) as ArenaId, title: x, place: x, teaches: x, intro: x, outro: x, hearts: 3, blockTol: 20, cutTol: 30, ghost: 'never', phases: [], reward: { id: '', name: x, does: x } };
  if (kind === 'hold') level.phases = [{ id: '', title: x, beats: [{ kind: 'hold', attack, line: num('line', 45), windup: LEN, hold: 2000, sweep: num('sweep', 0) }] }];
  let beat: BeatView | null = null, enemy: EnemyView = { mood: 'idle', since: ms, k: 0, attack: null, cut: num('cut', 0), plates: num('plates', 6) }, line = num('line', 45), angle = num('angle', 70), hero: BattleView['hero'] = { mood: 'ready', since: ms }, state: BattleView['state'] = 'fight';
  const k = kind === 'hold' ? clamp(ms / LEN) : clamp(ms / LEN), turned = q.has('turn') && k >= num('turnAt', 0.5), events: BattleEvent[] = [];
  if (turned) line = num('turn', 0);
  if (kind === 'block' || kind === 'hold') {
    const held = kind === 'hold' ? clamp((ms - LEN) / 2000) : 0; line = mod(line + num('sweep', 0) * held, 180); const guard = mod(line + 90, 180); if (q.get('aligned') === '1' || held > 0 && q.get('aligned') !== '0') angle = guard + num('err', 4);
    beat = { kind, attack, line, guard, k, impactAt: now + LEN - ms, held, aligned: undirected(angle, guard) < 20, ghost: q.get('ghost') === '1', turned };
    enemy = { ...enemy, mood: held > 0 ? 'strike' : 'windup', k: held || k, attack: { id: attack, line } };
  } else if (kind === 'cut') { const left = clamp(1 - ms / WINDOW); beat = { kind: 'cut', dir: (q.get('dir') ?? 'up-right') as CutDir, left, step: 0, of: 3, any: q.get('any') === '1' }; enemy = { ...enemy, mood: 'dizzy', k: 1 - left }; }
  else if (kind === 'say') beat = { kind: 'say', who: q.get('who') === 'enemy' ? 'enemy' : 'helper', text: { ro: '', en: q.get('text') ?? '' } };
  else if (kind === 'intro') { state = 'intro'; enemy.mood = 'intro'; }
  else if (kind === 'won') { state = 'won'; enemy = { ...enemy, mood: 'defeated', cut: 6 }; hero = { mood: 'won', since: ms }; if (ms < 17) events.push({ type: 'won' }); }
  const deg = num('degrees', DIR_DEG[(q.get('dir') ?? 'up-right') as CutDir] + 8);
  if (ev === 'cut') angle = deg + 150 - 260 * clamp((after + 170) / 200);
  if (after >= 0) {
    beat = null; hero = { mood: ev === 'hit' ? 'hurt' : ev === 'cut' ? 'cut' : 'blocked', since: after }; enemy = { ...enemy, mood: ev === 'hit' ? 'laugh' : ev === 'cut' ? 'cut' : 'blocked', since: after, k: clamp(after / 600), attack: null, cut: enemy.cut + +(ev === 'cut') };
    if (after < 1000 / 60 - 1e-3) events.push(ev === 'cut' ? { type: 'cut', dir: 'up-right', degrees: deg, left: 0.5 } : ev === 'hit' ? { type: 'hit', hearts: 2 } : { type: 'blocked', line, guard: mod(line + 90, 180), perfect: true });
  }
  const a = angle * Math.PI / 180, hilt = { x: 0.4 - 0.25 * Math.cos(a), y: -0.4 };
  return [{ now, level, state, why: null, phase: 0, beatNo: after >= 0 ? 2 : 1, beat, hearts: 3, enemy, hero, sword: { t: now, angle: ((angle + 180) % 360 + 360) % 360 - 180, hilt, tip: { x: hilt.x + Math.cos(a) * 1.6, y: hilt.y + Math.sin(a) * 1.6 }, ok: true, cut: null, trouble: null }, stats: { blocks: 0, blocksOf: 0, cuts: 0, cutsMissed: 0, heartsLost: 0, retries: 0, ms: 0 } }, events];
}
/** When the thing asked for by `ev` happens. */
const endOf = (q: URLSearchParams) => q.get('case') === 'cut' ? 899 : LEN - 1;
function target(q: URLSearchParams) {
  const n = (k: string, d: number) => q.has(k) ? Number(q.get(k)) : d;
  if (q.has('ev')) return endOf(q) + n('since', 120);
  const c = q.get('case') ?? 'block'; return c === 'block' ? n('k', 0.7) * LEN : c === 'hold' ? LEN + n('held', 0.4) * 2000 : c === 'cut' ? (1 - n('left', 0.65)) * WINDOW : n('since', 1500);
}

const stage = new Stage(document.querySelector('canvas')!), info = document.querySelector<HTMLElement>('#info')!; let now = 1e6, loaded = '';
addEventListener('resize', () => stage.resize());
async function load(q: URLSearchParams) {
  const [v] = moment(q, 0, now), key = `${v.level.id} ${v.level.arena}`;
  if (key !== loaded) { await stage.load(v.level, { rewards: (q.get('wear') ?? '').split(',').filter(Boolean) }); loaded = key; } else stage.fx.reset();
}
async function shot(query: string) {
  const q = new URLSearchParams(query); await load(q);
  const calm = new URLSearchParams({ enemy: q.get('enemy') ?? 'dummy', case: 'none', angle: q.get('angle') ?? '70' });
  for (let i = 0; i < 30; i++) stage.step(...moment(calm, i * 16, now += 1000 / 60), 1 / 60);
  const end = target(q); let ms = 0;
  for (; ms < end; ms += 1000 / 60) stage.step(...moment(q, ms, now += 1000 / 60), 1 / 60);
  stage.draw(); stage.draw();
}
Object.assign(window, { __stage: stage, __shot: shot });
const q = new URLSearchParams(location.search);
(async () => {
  if (q.has('t')) { await shot(q.toString()); return; }
  await load(q); let last = performance.now(), ms = 0;
  stage.renderer.setAnimationLoop(() => {
    const p = performance.now(), dt = Math.min(50, p - last); last = p; ms += dt; if (ms > target(q) + 1200) { ms = 0; }
    stage.render(...moment(q, ms, now += dt), dt / 1000);
    if (stage.renderer.info.render.frame % 30 === 0) info.textContent = `${stage.renderer.info.render.calls} calls  ${stage.renderer.info.render.triangles} triangles  ratio ${stage.renderer.getPixelRatio().toFixed(2)}`;
  });
})().then(() => { (window as any).__ready = true; }, (e) => { info.textContent = String(e?.stack ?? e); (window as any).__error = String(e?.message ?? e); });
