/**
 * Trial of the epic leap (salt.html, docs/SALT.md): the way with three gaps in the life of all parts (src/comun/part-game.ts), so camera, pause and "I cannot see you" are those of the game.
 *   ?mode=mouse|camera|demo   &gap=1..3 (begins just before that gap)   &direct=1 (demo: jumps at the second ring without a crouch)   &hand=left   &lang=ro|en
 *   window.__salt = { view, events, frames, card, start, stage, camera, info } for tests
 */
import '../ui/kit.css';
import '../joc/ui/joc.css';
import '../act/ui/act.css';
import './salt.css';
import { stanceView } from '../act/ui/stance.ts';
import { initLang, t } from '../comun/i18n.ts';
import { ActCamera } from '../comun/input/camera.ts';
import { KeysInput } from '../comun/input/keys.ts';
import type { ActInput } from '../comun/input/types.ts';
import { PartGame, slide, type PartRun, type PartScene } from '../comun/part-game.ts';
import { errorCode, type ErrorCode } from '../comun/port.ts';
import { loadProgress, rewardsIn } from '../comun/progress.ts';
import { loadPlayer } from '../comun/store.ts';
import { tt } from '../comun/ui/text.ts';
import { calibrateView } from '../joc/ui/calview.ts';
import { fullButton } from '../ui/full.ts';
import { auto, bar, btn, h } from '../ui/kit.ts';
import { WalkSound } from './audio.ts';
import { WalkBot } from './bot.ts';
import { WalkHud } from './hud.ts';
import { acting, act, WalkStage } from './stage.ts';
import { Walk, type WalkEvent, type WalkView } from './walk.ts';
import { told, w } from './words.ts';

type Mode = 'mouse' | 'camera' | 'demo';
initLang(); fullButton(); const q = new URLSearchParams(location.search), root = document.querySelector<HTMLElement>('#app')!, canvas = h('canvas', 'scene'); root.append(canvas); document.title = w('title');
const first = q.has('gap') ? Math.min(2, Math.max(0, Number(q.get('gap')) - 1 || 0)) : undefined;
interface Run extends PartRun { gap?: number }
type Stage = WalkStage & { load(o: PartScene): Promise<void> };

class WalkGame extends PartGame<{ view: WalkView; event: WalkEvent; run: Run; scene: PartScene; stage: Stage; hud: WalkHud; audio: WalkSound }> {
  private readonly heard = acting(); private light = 0;
  constructor() { super(root, { audio: () => new WalkSound(), stage: () => { const s = new WalkStage(canvas), load = s.load.bind(s); s.load = (o: PartScene) => load(o, new Walk().view); return s as Stage; }, hud: (r, o) => new WalkHud(r, o), name: 'salt', track: 'road', kept: 2000, playing: 'play', dropsAll: true, freesPointer: true }); }
  protected make(o: Run) { return new Walk({ gap: o.gap }); }
  protected rest() { this.calm = new Walk().view; this.stage.reset(); }
  protected override drift(c: WalkView, now: number, dt: number) { c.now = now; c.time += dt; }
  protected clear() { this.stage.reset(); this.hud.reset(); this.light = 0; }
  protected override entered(o: Run) { this.stage.hero?.hand(o.hand); this.hud.keys = o.input.kind === 'keys'; }
  protected shift(on: boolean) { slide(canvas, this.stage.eye.camera, on); }
  protected release() {}
  protected override ticked(v: WalkView) { act(v, this.heard); this.light = Math.min(0.95, this.light + 0.0022); this.heard.light = this.light; }
  protected override tell(e: WalkEvent, v: WalkView) { this.audio.tellLeap(e, this.heard); this.audio.hear(e, v); this.hud.onEvent(e, v); }
  protected tellHud() {}
  protected drawHud(v: WalkView, dt: number) { this.hud.update(v, dt); this.audio.leap(v); }
  /** The sound knows the road, not the leap. */
  hear() { const a = this.audio, own = a.update.bind(a); a.update = ((_: unknown, dt: number) => own(this.heard, dt)) as typeof a.update; }
  protected delay() { return 3000; }
}
const game = new WalkGame(), keys = new KeysInput(); game.hear(); let cam: ActCamera | null = null, mode: Mode = 'mouse', input: ActInput | null = null, note: HTMLElement | null = null, card: string | null = null, undo: (() => void) | null = null, job = 0, ready = false;
game.onPause = pause; game.onEnd = (_how, v) => summary(v); game.onSilent = () => trouble('disconnected');

function tell(id: string, title: string, sub: string, ...rows: (Node | null)[]) { hush(); card = id; const big = h('h1', 'k-h1 dr-letter', title); big.dataset.t = title; note = h('main', 'k k-out dr-cover mn-note', big, sub ? h('p', 'k-lead', sub) : null, ...rows); root.append(note); note.querySelector<HTMLButtonElement>('.j-main')?.focus({ preventScroll: true }); }
function hush() { undo?.(); undo = null; note?.remove(); note = null; card = null; }
const row = (...b: Node[]) => h('div', 'k-row', ...b);
function menu() { job++; stop(); cam?.stop(); cam = null; tell('menu', w('title'), w('lead'), row(btn('gold', w('keys'), () => play('mouse'), { cls: 'j-main' }), btn('steel', w('camera'), () => void camera()), btn('steel', w('demo'), () => play('demo'))), h('p', 'k-lead', w('how'))); }
function play(m: Mode) {
  stop(); hush(); game.audio.unlock(); mode = m; input = m === 'mouse' ? keys : m === 'camera' ? cam! : new WalkBot({ direct: q.has('direct') }); if (m !== 'camera') void input.start();
  game.begin({ input, gap: first, hand: q.get('hand') === 'left' ? 'left' : m === 'demo' ? 'right' : m === 'camera' ? cam!.player.hand : loadPlayer().hand, camera: m === 'camera' ? cam! : undefined });
}
function stop() { if (input && input !== cam) input.stop(); input = null; game.quit(); }
/** As on the other trial pages (src/manechin/play.ts). */
async function camera() {
  const mine = ++job, live = () => mine === job, load = bar(); game.audio.unlock(); tell('start', t('start.title'), t('start.sub'), load, row(btn('steel', tt('back'), menu)));
  const c = cam = new ActCamera(); c.onProgress = (k) => load.set(k); c.onLost = (code) => { if (live()) trouble(code); }; try { await c.start(); } catch (e) { if (live()) trouble(errorCode(e)); return; } if (!live()) return;
  hush(); mode = 'camera'; if (!c.ready) { c.stand(); const ok = await calibrateView(root, c.sword, false).done; if (!live()) return; if (!ok) return menu(); }
  c.stand(); const ok = await stanceView(root, c, { hand: c.player.hand, quick: !!c.player.moves?.done }).done; if (!live()) return; if (ok) play('camera'); else menu();
}
function trouble(code: ErrorCode) { job++; stop(); cam?.stop(); cam = null; tell('trouble', t(`err.${code}`), t(`err.${code}.do`), row(btn('gold', t('err.retry'), () => void camera(), { cls: 'j-main' }), btn('steel', tt('back'), menu))); }
function pause() { if (!game.fighting || card || game.view?.state !== 'play') return; game.pause(); tell('pause', w('pause'), '', row(btn('gold', w('go'), () => { hush(); game.resume(); }, { cls: 'j-main' }), btn('steel', w('again'), () => play(mode)), btn('steel', w('menu'), menu))); }
function summary(v: WalkView) { const go = btn('gold', w('again'), () => play(mode), { cls: 'j-main' }); tell('won', w('done'), w('passed', { a: v.evaded, b: v.evaded + v.stumbles }), h('ol', 'st-log', ...v.log.map((r) => h('li', '', told(r)))), row(go, btn('steel', w('menu'), menu))); if (mode !== 'mouse') undo = auto(go, mode === 'camera' ? 20000 : 10000); }
window.addEventListener('keydown', (e) => { game.audio.unlock(); if ((e.code === 'Escape' || e.code === 'KeyP') && !card) { e.preventDefault(); pause(); } }); window.addEventListener('pointerdown', () => game.audio.unlock()); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
Object.assign(window, { __salt: { get view() { return game.view; }, get events() { return game.events; }, get frames() { return game.frames; }, get card() { return card; }, stage: game.stage, get camera() { return cam; }, get info() { return { ...game.info(), ready }; }, start: play } });

const loading = bar(); tell('loading', w('title'), w('loading'), loading); await game.prepare({ rewards: rewardsIn(loadProgress(), 'beetle'), hand: loadPlayer().hand, onProgress: (k) => loading.set(k) }); ready = true;
const want = q.get('mode'); if (want === 'camera') void camera(); else if (want === 'mouse' || want === 'demo') play(want); else menu();
