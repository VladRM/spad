/**
 * The dance duel on a page of its own (dans.html, docs/DANSUL.md): menu, camera and cards around DanceGamePart (game.ts). Sibling of src/zbor/play.ts.
 *   ?mode=mouse|camera|demo  &auto=1 (no story card)  &part=0..2 (begins with that part)  &only=1 (only this part)  &seed=n  &skill=good|kid|slow  &body=1 (tempo for the body, always on with the camera)  &rewards=all  &lang=ro|en
 *   window.__dans = { view, events, frames, card, start, show, audio, camera, cost, info, end } for tests
 */
import '../ui/kit.css';
import '../joc/ui/joc.css';
import '../act/ui/act.css';
import { initLang, t } from '../comun/i18n.ts';
import { errorCode, type ErrorCode } from '../comun/port.ts';
import { loadPlayer } from '../comun/store.ts';
import { ActCamera } from '../comun/input/camera.ts';
import { KeysInput } from '../comun/input/keys.ts';
import type { ActInput } from '../act/types.ts';
import { stanceView } from '../act/ui/stance.ts';
import { levelsFor } from '../joc/levels/index.ts';
import { calibrateView } from '../joc/ui/calview.ts';
import { loadProgress, rewardsIn } from '../comun/progress.ts';
import { tt } from '../comun/ui/text.ts';
import { fullButton } from '../ui/full.ts';
import { bar, btn, h } from '../ui/kit.ts';
import { DanceBot, GOOD, KID, SLOW } from './bot.ts';
import { DanceGamePart } from './game.ts';
import type { DanceView, Part, Stats } from './types.ts';
import { DanceCards, moves } from './ui/cards.ts';
import { dt, dx, PARTS } from './ui/text.ts';

type Mode = 'mouse' | 'camera' | 'demo';
/** Where it begins and how much is played. */
interface From { part: Part; only: boolean }
initLang(); fullButton();
const q = new URLSearchParams(location.search), root = document.querySelector<HTMLElement>('#app')!, seed = q.has('seed') ? Number(q.get('seed')) : undefined, all: From = { part: 0, only: false };
const canvas = h('canvas', 'scene'); root.append(canvas); document.title = dt('title');
const game = new DanceGamePart(root, canvas), cards = new DanceCards(root), keys = new KeysInput();
/** Where the address says to begin; the menu comes back to it. */
const asked: From = { part: Math.min(2, Math.max(0, Math.floor(Number(q.get('part')) || 0))) as Part, only: q.has('only') };
let cam: ActCamera | null = null, mode: Mode = 'mouse', input: ActInput | null = null, note: HTMLElement | null = null, from: From = asked, job = 0, ready = false;
game.onPause = pause; game.onEnd = finish; game.onSilent = () => trouble('disconnected');

/** A plain word with buttons: menu, loading, camera trouble. A row of its own may come as an element. */
function tell(title: string, sub: string, ...rows: ((Node | string)[] | HTMLElement)[]) {
  hush(); cards.hide(); const big = h('h1', 'k-h1', title); big.dataset.t = title;
  note = h('main', 'k k-out dn-note', big, sub ? h('p', 'k-lead', sub) : null, ...rows.map((r) => (Array.isArray(r) ? h('div', 'k-row', ...r) : r))); root.append(note); note.querySelector<HTMLButtonElement>('.j-main')?.focus({ preventScroll: true });
}
function hush() { note?.remove(); note = null; }

function menu() {
  job++; stop(); cam?.stop(); cam = null; from = asked; game.aside(false);
  const one = (n: Part) => btn('plain', `${n + 1}. ${dx(PARTS[n])}`, () => { from = { part: n, only: true }; play('mouse'); });
  tell(dt('title'), '', [btn('gold', dt('menu.keys'), () => story('mouse'), { cls: 'j-main' }), btn('steel', dt('menu.camera'), () => void camera()), btn('steel', dt('menu.watch'), () => story('demo')), btn('plain', dt('menu.colours'), () => void camera(true), { icon: 'sword' })],
    moves(true), [h('span', 'k-lead', dt('menu.only')), one(0), one(1), one(2)]);
}
const hand = () => (mode === 'demo' ? 'right' as const : mode === 'camera' && cam ? cam.player.hand : loadPlayer().hand);
/** What comes after the bridge, until this level is wired into the game. */
const onwards = () => { location.href = 'joc.html'; };
function story(m: Mode) {
  hush(); game.audio.unlock(); mode = m; if (q.get('auto') === '1') return play(m);
  cards.show({ at: 'story', mode: m === 'mouse' ? 'keys' : m, go: () => play(m), back: menu, auto: m === 'demo' ? 8000 : m === 'camera' ? 16000 : undefined });
}
function play(m: Mode, f: From = from) {
  stop(); hush(); cards.hide(); game.audio.unlock(); mode = m; from = f;
  const skill = { good: GOOD, kid: KID, slow: SLOW }[q.get('skill') ?? ''] ?? GOOD, body = q.has('body') || m === 'camera';
  input = m === 'mouse' ? keys : m === 'camera' ? cam! : new DanceBot({ seed: seed ?? 4, skill, body });
  if (m !== 'camera') void input.start();
  game.begin({ input, hand: hand(), part: f.part, only: f.only, seed: seed ?? (m === 'demo' ? 4 : undefined), body, camera: m === 'camera' ? cam! : undefined });
}
function stop() { if (input && input !== cam) input.stop(); input = null; game.quit(); }

/** `colours`: learns the colours of the sword again, even when some are stored; then on as always. */
async function camera(colours = false) {
  const mine = ++job, live = () => mine === job, load = bar();
  game.audio.unlock(); tell(t('start.title'), t('start.sub'), [load, btn('steel', tt('back'), menu)]);
  const c = cam = new ActCamera(); c.onProgress = (k) => load.set(k); c.onLost = (code) => { if (live()) trouble(code); };
  try { await c.start(); } catch (e) { if (live()) trouble(errorCode(e)); return; }
  if (!live()) return;
  hush(); mode = 'camera';
  if (colours || !c.ready) { c.stand(); const ok = await calibrateView(root, c.sword, colours).done; if (!live()) return; if (!ok) return menu(); }
  c.stand(); const ok = await stanceView(root, c, { hand: c.player.hand, quick: !!c.player.moves?.done }).done; if (!live()) return;
  if (ok) story('camera'); else menu();
}
/** The camera stops him on the way: afterwards the same part comes again. */
function trouble(code: ErrorCode) {
  const v = game.view; if (v && v.state !== 'won') from = { part: v.part, only: from.only };
  job++; stop(); cam?.stop(); cam = null; tell(t(`err.${code}`), t(`err.${code}.do`), [btn('gold', t('err.retry'), () => void camera(), { cls: 'j-main' }), btn('steel', tt('back'), menu)]);
}

function pause() {
  if (!game.fighting || cards.current || game.view?.state !== 'play') return;
  game.pause();
  cards.show({ at: 'pause', go: () => { cards.hide(); game.resume(); }, again: () => play(mode, from.only ? from : all), map: menu });
}
window.addEventListener('keydown', (e) => { if ((e.code === 'Escape' || e.code === 'KeyP') && !cards.current) { e.preventDefault(); pause(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pointerdown', () => game.audio.unlock()); window.addEventListener('keydown', () => game.audio.unlock());

function finish(how: 'won' | 'lost', v: { part: Part; stats: Stats } | DanceView) {
  const auto = mode === 'camera' ? 14000 : mode === 'demo' ? 8000 : undefined, n = v.part;
  if (how === 'lost') cards.show({ at: 'lost', part: n, auto, map: menu, again: () => { cards.hide(); game.retry(); } });
  else if (from.only && n < 2) cards.show({ at: 'won', stats: v.stats, piece: n as 0 | 1, auto, map: menu, again: () => play(mode), next: () => play(mode, { part: (n + 1) as Part, only: true }) });
  else cards.show({ at: 'won', stats: v.stats, auto, map: menu, again: () => play(mode, from.only ? from : all), next: onwards });
}
Object.assign(window, { __dans: {
  get view() { return game.view; }, get events() { return game.events; }, get frames() { return game.frames; }, audio: game.audio, show: game.stage, get camera() { return cam; },
  get card() { return cards.current ?? note?.querySelector('h1')?.textContent ?? null; }, get cost() { return game.stage.cost; }, get info() { return { ...game.info(), ready }; }, start: (m: Mode = 'mouse', f: Partial<From> = {}) => play(m, { ...all, ...f }),
  /** Shows a card of the end as it would look now, for its picture. */ end: (how: 'won' | 'lost') => { const v = game.view; if (v) finish(how, { part: v.part, stats: { ...v.stats } }); },
} });

const loading = bar(); tell(dt('title'), dt('loading'), [loading]);
const rewards = q.get('rewards') === 'all' ? levelsFor(false).filter((l) => l.n < 3).map((l) => l.reward.id) : rewardsIn(loadProgress(), 'beetle');
await game.prepare({ rewards, hand: hand(), part: from.part, onProgress: (k) => loading.set(k) });
ready = true;
const first = q.get('mode'); if (first === 'camera') void camera(); else if (first === 'mouse' || first === 'demo') story(first); else menu();
