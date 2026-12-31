/**
 * The road to the guards on a page of its own (drum.html, docs/DRUM.md): menu, camera and cards around RoadGame (road.ts), which joc.html uses, too. The plain prototype is drum-simplu.html (main.ts).
 *   ?mode=mouse|camera|demo  &auto=1 (no story card)  &part=0..2 (begins there)  &arena=1 (in its mini-arena)  &only=1 (only this piece)  &seed=n  &skill=good|kid|slow  &body=1 (tempo for the body, always on with the camera)  &rewards=all  &lang=ro|en
 *   window.__drum = { view, events, frames, card, start, show, audio, camera, cost, info } for tests
 */
import '../ui/kit.css';
import '../joc/ui/joc.css';
import '../act/ui/act.css';
import { getLang, initLang, t } from '../comun/i18n.ts';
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
import { GOOD, KID, RoadBot, SLOW } from './bot.ts';
import { RoadGame } from './road.ts';
import type { Part, RoadView } from './types.ts';
import { RoadCards } from './ui/cards.ts';
import { PARTS } from './ui/text.ts';

type Mode = 'mouse' | 'camera' | 'demo';
/** Where it begins and how much is played. */
interface From { part: Part; arena: boolean; only: boolean }
initLang(); fullButton();
const say = (ro: string, en: string) => (getLang() === 'en' ? en : ro);
const q = new URLSearchParams(location.search), root = document.querySelector<HTMLElement>('#app')!, seed = q.has('seed') ? Number(q.get('seed')) : undefined, all: From = { part: 0, arena: false, only: false };
const canvas = h('canvas', 'scene'); root.append(canvas);
const game = new RoadGame(root, canvas), cards = new RoadCards(root), keys = new KeysInput();
/** Where the address says to begin; the menu comes back to it. */
const asked: From = { part: Math.min(2, Math.max(0, Number(q.get('part')) || 0)) as Part, arena: q.has('arena'), only: q.has('only') };
let cam: ActCamera | null = null, mode: Mode = 'mouse', input: ActInput | null = null, note: HTMLElement | null = null, from: From = asked, job = 0, ready = false;
game.onPause = pause; game.onEnd = finish; game.onSilent = () => trouble('disconnected');

/** A plain word with buttons: menu, loading, camera trouble. */
function tell(title: string, sub: string, ...rows: (Node | string)[][]) {
  hush(); cards.hide(); note = h('main', 'k g-card', h('h1', 'k-h1', title), sub ? h('p', 'k-lead', sub) : null, ...rows.map((r) => h('div', 'k-row', ...r))); root.append(note); note.querySelector<HTMLButtonElement>('.j-main')?.focus({ preventScroll: true });
}
function hush() { note?.remove(); note = null; }
const TITLE = () => say('Drumul spre gărzi', 'The road to the guards');

function menu() {
  job++; stop(); cam?.stop(); cam = null; from = asked; game.aside(false);
  const one = (n: Part) => btn('plain', PARTS[n][getLang()], () => { from = { part: n, arena: false, only: true }; play('mouse'); });
  tell(TITLE(), '', [btn('gold', say('Joacă de la tastatură', 'Play with the keyboard'), () => story('mouse'), { cls: 'j-main' }), btn('steel', say('Cu camera și sabia', 'With camera and sword'), () => void camera()), btn('steel', say('Privește', 'Watch'), () => story('demo')), btn('plain', say('Culorile sabiei', 'Colours of the sword'), () => void camera(true), { icon: 'sword' })],
    [h('span', 'k-lead', say('Doar o bucată:', 'Only one piece:')), one(0), one(1), one(2)]);
}
const hand = () => (mode === 'demo' ? 'right' as const : mode === 'camera' && cam ? cam.player.hand : loadPlayer().hand);
const toGuards = () => { location.href = `joc.html?level=4&guards=1&mode=${mode}${mode === 'camera' ? '&auto=1' : ''}`; }; // with the camera nobody is at the keyboard: no card that waits for a click
function story(m: Mode) {
  hush(); game.audio.unlock(); mode = m; if (q.get('auto') === '1') return play(m);
  cards.show({ at: 'story', mode: m === 'mouse' ? 'keys' : m, hand: hand(), go: () => play(m), back: menu, ...(loadProgress().road && { skip: toGuards }), auto: m === 'demo' ? 8000 : m === 'camera' ? 16000 : undefined });
}
function play(m: Mode, f: From = from) {
  stop(); hush(); cards.hide(); game.audio.unlock(); mode = m; from = f;
  const skill = { good: GOOD, kid: KID, slow: SLOW, clumsy: SLOW }[q.get('skill') ?? ''] ?? GOOD;
  input = m === 'mouse' ? keys : m === 'camera' ? cam! : new RoadBot({ seed: seed ?? 4, skill });
  if (m !== 'camera') void input.start();
  game.begin({ input, hand: hand(), ...f, seed: seed ?? (m === 'demo' ? 4 : undefined), body: q.has('body') || (m === 'demo' && skill.camera), camera: m === 'camera' ? cam! : undefined });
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
/** The camera stops him on the way: afterwards the same stretch, or the same mini-arena, comes again. */
function trouble(code: ErrorCode) {
  const v = game.view; if (v && v.state !== 'won') from = { part: v.part, arena: v.at === 'fight', only: from.only };
  job++; stop(); cam?.stop(); cam = null; tell(t(`err.${code}`), t(`err.${code}.do`), [btn('gold', t('err.retry'), () => void camera(), { cls: 'j-main' }), btn('steel', tt('back'), menu)]);
}

function pause() {
  if (!game.fighting || cards.current || game.view?.state !== 'play') return;
  game.pause();
  cards.show({ at: 'pause', go: () => { cards.hide(); game.resume(); }, again: () => play(mode, from.only ? { ...from, arena: false } : all), map: menu, ...(loadProgress().road && { skip: toGuards }) });
}
window.addEventListener('keydown', (e) => { if ((e.code === 'Escape' || e.code === 'KeyP') && !cards.current) { e.preventDefault(); pause(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pointerdown', () => game.audio.unlock()); window.addEventListener('keydown', () => game.audio.unlock());

function finish(how: 'won' | 'lost', v: RoadView) {
  const auto = mode === 'camera' ? 14000 : mode === 'demo' ? 8000 : undefined;
  if (how === 'lost') cards.show({ at: 'lost', part: v.part, auto, map: menu, again: () => { cards.hide(); game.retry(); } });
  else cards.show({ at: 'won', stats: v.stats, auto, map: menu, again: () => play(mode), next: toGuards });
}
Object.assign(window, { __drum: {
  get view() { return game.view; }, get events() { return game.events; }, get frames() { return game.frames; }, audio: game.audio, show: game.stage, get camera() { return cam; },
  get card() { return cards.current ?? note?.querySelector('h1')?.textContent ?? null; }, get cost() { return game.stage.cost; }, get info() { return { ...game.info(), ready }; }, start: (m: Mode = 'mouse', f: Partial<From> = {}) => play(m, { ...all, ...f }),
} });

const loading = bar(); tell(TITLE(), say('Se aprind felinarele…', 'The lamps are being lit…'), [loading]);
const rewards = q.get('rewards') === 'all' ? levelsFor(false).filter((l) => l.n < 4).map((l) => l.reward.id) : rewardsIn(loadProgress(), 'scorpion');
await game.prepare({ rewards, hand: hand(), part: from.part, onProgress: (k) => loading.set(k) });
ready = true;
const first = q.get('mode'); if (first === 'camera') void camera(); else if (first === 'mouse' || first === 'demo') story(first); else menu();
