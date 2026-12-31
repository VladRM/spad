/**
 * The duels with the guards of the scorpion on a page of their own (garzi.html): menu, camera and cards around GuardsGame (guards.ts), which joc.html uses, too.
 *   &mode=mouse|camera|demo  &auto=1 (no story card)  &round=0..3  &seed=n  &skill=good|kid|clumsy  &body=1 (tempo for the body, always on with the camera)  &rewards=all  &lang=ro|en
 *   window.__garzi = { view, events, frames, card, camera, audio, info } for tests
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
import { CLUMSY, GOOD, GuardsBot, KID } from './bot.ts';
import { GuardsGame, type Round } from './guards.ts';
import type { GuardsView } from './types.ts';
import { GuardsCards } from './ui/cards.ts';
import { gt } from './ui/text.ts';

type Mode = 'mouse' | 'camera' | 'demo';
initLang(); fullButton();
const q = new URLSearchParams(location.search), root = document.querySelector<HTMLElement>('#app')!, seed = q.has('seed') ? Number(q.get('seed')) : undefined;
const canvas = h('canvas', 'scene'); root.append(canvas);
const game = new GuardsGame(root, canvas), cards = new GuardsCards(root), keys = new KeysInput();
let cam: ActCamera | null = null, mode: Mode = 'mouse', input: ActInput | null = null, note: HTMLElement | null = null, from = Number(q.get('round') ?? 0) as Round, job = 0, ready = false;
game.onPause = pause; game.onEnd = finish; game.onSilent = () => trouble('disconnected');

/** A plain word with buttons: loading, camera trouble. */
function tell(title: string, sub: string, ...more: (Node | string)[]) { hush(); cards.hide(); note = h('main', 'k g-card', h('h1', 'k-h1', title), h('p', 'k-lead', sub), h('div', 'k-row', ...more)); root.append(note); }
function hush() { note?.remove(); note = null; }

function menu() {
  job++; stop(); cam?.stop(); cam = null; from = 0; hush(); game.aside(false);
  tell('Gărzile Scorpionului', '', btn('gold', 'Joacă de la tastatură', () => story('mouse'), { cls: 'j-main' }), btn('steel', 'Cu camera și sabia', () => void camera()), btn('steel', 'Privește', () => story('demo')), btn('plain', gt('menu.colours'), () => void camera(true), { icon: 'sword' }));
}
function story(m: Mode) {
  hush(); game.audio.unlock(); mode = m; if (q.get('auto') === '1') return play(m, from);
  cards.show({ at: 'story', mode: m === 'mouse' ? 'keys' : m, hand: hand(), go: () => play(m, from), back: menu, auto: m === 'demo' ? 8000 : m === 'camera' ? 16000 : undefined });
}
const hand = () => (mode === 'demo' ? 'right' as const : mode === 'camera' && cam ? cam.player.hand : loadPlayer().hand);
function play(m: Mode, round: Round) {
  stop(); hush(); cards.hide(); game.audio.unlock(); mode = m;
  const skill = { good: GOOD, kid: KID, clumsy: CLUMSY }[q.get('skill') ?? ''] ?? GOOD;
  input = m === 'mouse' ? keys : m === 'camera' ? cam! : new GuardsBot({ seed: seed ?? 4, skill });
  if (m !== 'camera') void input.start();
  game.begin({ input, hand: hand(), round, seed, body: q.has('body'), camera: m === 'camera' ? cam! : undefined });
}
function stop() { if (input && input !== cam) input.stop(); input = null; game.quit(); }

/** `colours`: learns the colours of the sword again, even when some are stored; then on as always. */
async function camera(colours = false) {
  const mine = ++job, live = () => mine === job, load = bar();
  game.audio.unlock(); tell(t('start.title'), t('start.sub'), load, btn('steel', tt('back'), menu));
  const c = cam = new ActCamera(); c.onProgress = (k) => load.set(k); c.onLost = (code) => { if (live()) trouble(code); };
  try { await c.start(); } catch (e) { if (live()) trouble(errorCode(e)); return; }
  if (!live()) return;
  hush(); mode = 'camera';
  if (colours || !c.ready) { c.stand(); const ok = await calibrateView(root, c.sword, colours).done; if (!live()) return; if (!ok) return menu(); }
  c.stand(); const ok = await stanceView(root, c, { hand: c.player.hand, quick: !!c.player.moves?.done }).done; if (!live()) return;
  if (ok) story('camera'); else menu();
}
/** The camera stops a duel in the middle: afterwards the same guard comes again. */
function trouble(code: ErrorCode) {
  const v = game.view; if (v && v.state !== 'won') from = v.round;
  job++; stop(); cam?.stop(); cam = null; tell(t(`err.${code}`), t(`err.${code}.do`), btn('gold', t('err.retry'), () => void camera(), { cls: 'j-main' }), btn('steel', tt('back'), menu));
}

function pause() {
  if (!game.fighting || cards.current || game.view?.state !== 'play') return;
  game.pause();
  cards.show({ at: 'pause', go: () => { cards.hide(); game.resume(); }, again: () => play(mode, 0), map: menu });
}
window.addEventListener('keydown', (e) => { if ((e.code === 'Escape' || e.code === 'KeyP') && !cards.current) { e.preventDefault(); pause(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pointerdown', () => game.audio.unlock()); window.addEventListener('keydown', () => game.audio.unlock());

function finish(how: 'won' | 'lost', v: GuardsView) {
  const auto = mode === 'camera' ? 14000 : mode === 'demo' ? 8000 : undefined;
  if (how === 'lost') cards.show({ at: 'lost', round: v.round, auto, map: menu, again: () => { cards.hide(); game.retry(); } });
  else cards.show({ at: 'won', stats: v.stats, auto, map: menu, again: () => play(mode, 0), next: () => { location.href = `joc.html?level=4&boss=1&mode=${mode}`; } });
}
Object.assign(window, { __garzi: {
  get view() { return game.view; }, get events() { return game.events; }, get frames() { return game.frames; }, audio: game.audio, show: game.stage, get camera() { return cam; },
  get card() { return cards.current ?? note?.querySelector('h1')?.textContent ?? null; }, get info() { return { ...game.stage.cost, sources: game.audio.live, ready }; },
} });

const loading = bar(); tell('Gărzile Scorpionului', 'Se adună gărzile…', loading);
const rewards = q.get('rewards') === 'all' ? levelsFor(false).filter((l) => l.n < 4).map((l) => l.reward.id) : rewardsIn(loadProgress(), 'scorpion');
await game.prepare({ rewards, hand: hand(), round: from, onProgress: (k) => loading.set(k) });
ready = true;
const first = q.get('mode'); if (first === 'camera') void camera(); else if (first === 'mouse' || first === 'demo') story(first); else menu();
