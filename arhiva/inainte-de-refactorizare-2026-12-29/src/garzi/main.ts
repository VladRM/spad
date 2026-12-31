/**
 * The page of the prototype (garzi.html, docs/GARZI.md): choose keys, camera or watching; play; again.
 *   ?mode=mouse|camera|demo  &round=0..3  &seed=n  &skill=good|kid|clumsy     window.__garzi = { view, events, frames } for tests
 */
import '../ui/kit.css';
import '../joc/ui/joc.css';
import '../act/ui/act.css';
import { initLang, t } from '../proba/i18n.ts';
import { errorCode, type ErrorCode } from '../proba/port.ts';
import { absNow } from '../track/types.ts';
import { ActCamera } from '../act/input/camera.ts';
import { KeysInput } from '../act/input/keys.ts';
import type { ActInput, ActView } from '../act/types.ts';
import { ActInset } from '../act/ui/inset.ts';
import { stanceView } from '../act/ui/stance.ts';
import { calibrateView } from '../joc/ui/calview.ts';
import { auto, btn, h } from '../ui/kit.ts';
import { CLUMSY, GOOD, GuardsBot, KID } from './bot.ts';
import { Guards } from './sim.ts';
import { GuardsStage } from './stage.ts';
import type { GuardsEvent, GuardsView } from './types.ts';

type Mode = 'mouse' | 'camera' | 'demo';
initLang();
const q = new URLSearchParams(location.search), root = document.querySelector<HTMLElement>('#app')!, seed = q.has('seed') ? Number(q.get('seed')) : undefined;
const canvas = h('canvas', 'scene'); root.append(canvas);
const stage = new GuardsStage(canvas, root), inset = new ActInset(root), keys = new KeysInput();
let cam: ActCamera | null = null, mode: Mode = 'mouse', rules: Guards | null = null, input: ActInput | null = null, card: HTMLElement | null = null, undo: (() => void) | null = null;
let last = performance.now(), end = 0, silent = 0, job = 0; const events: (GuardsEvent & { at: number })[] = [], frames: number[] = [];
/** The calm picture behind the first card. */
const calm = new Guards({ seed: 1 }); calm.start(absNow());

/** One card at a time, with its buttons; the first is taken by Enter, and by itself after `wait` ms. */
function show(title: string, lines: string[], buttons: [string, () => void][], wait = 0) {
  hide();
  const all = buttons.map(([label, on], i) => btn(i ? 'steel' : 'gold', label, () => { hide(); on(); }, { cls: i ? '' : 'j-main' }));
  card = h('main', 'k g-card', h('h1', 'k-h1', title), ...lines.map((l) => h('p', 'k-lead', l)), h('div', 'k-row', ...all)); card.dataset.ui = '1';
  root.append(card); if (wait) undo = auto(all[0], wait); all[0].focus({ preventScroll: true });
}
function hide() { undo?.(); undo = null; card?.remove(); card = null; }

function menu() {
  job++; stop(); cam?.stop(); cam = null;
  show('Gărzile Scorpionului', ['Prototip cu forme simple. Ferește-te, apoi lovește imediat!', 'A D = pas · Spațiu = sari · S = jos · K = scut · clic = lovește · E ținut, apoi eliberat = special'],
    [['Joacă de la tastatură', () => play('mouse')], ['Cu camera și sabia', () => void camera()], ['Privește', () => play('demo')]]);
}
function play(m: Mode, round = Number(q.get('round') ?? 0) as 0 | 1 | 2 | 3) {
  stop(); hide(); stage.unlock(); stage.reset(); mode = m; events.length = frames.length = 0; end = silent = 0;
  const skill = { good: GOOD, kid: KID, clumsy: CLUMSY }[q.get('skill') ?? ''] ?? GOOD;
  input = m === 'mouse' ? keys : m === 'camera' ? cam : new GuardsBot({ seed: seed ?? 4, skill }) as unknown as ActInput;
  if (m !== 'camera') void input!.start();
  inset.show(m === 'demo'); canvas.style.cursor = m === 'mouse' ? 'none' : '';
  const now = absNow(); rules = new Guards({ seed: seed ?? Math.floor(Math.random() * 1e9), round, ...{ body: m === 'camera' } }); rules.start(now); input!.poll(now, rules.view as unknown as ActView);
}
function stop() { if (input && input !== cam) input.stop(); input = null; rules = null; inset.show(false); canvas.style.cursor = ''; }

async function camera() {
  const me = ++job, live = () => me === job;
  show('Pornesc camera…', [t('start.sub')], [['Înapoi', menu]]);
  const c = cam = new ActCamera(); c.onLost = (code) => { if (live()) trouble(code); };
  try { await c.start(); } catch (e) { if (live()) trouble(errorCode(e)); return; }
  if (!live()) return;
  hide();
  if (!c.ready) { c.stand(); const ok = await calibrateView(root, c.sword, false).done; if (!live()) return; if (!ok) return menu(); }
  c.stand(); const ok = await stanceView(root, c, { hand: c.player.hand }).done; if (!live()) return;
  if (ok) play('camera'); else menu();
}
function trouble(code: ErrorCode) { job++; stop(); cam?.stop(); cam = null; show(t(`err.${code}`), [t(`err.${code}.do`)], [[t('err.retry'), () => void camera()], ['Înapoi', menu]]); }

function pause() {
  if (!rules || end || card || rules.view.state !== 'play') return;
  rules.pause(absNow(), 'user');
  const r = rules; canvas.style.cursor = '';
  show('Pauză', [], [['Continuă', () => { input?.poll(absNow(), r.view as unknown as ActView); r.resume(absNow()); if (mode === 'mouse') canvas.style.cursor = 'none'; }], ['De la capăt', () => play(mode, 0)], ['Ieșire', menu]]);
}
window.addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { if (card && rules?.view.state === 'paused') card.querySelector('button')?.click(); else pause(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('resize', () => stage.resize());

function over(v: GuardsView) {
  const s = v.stats, wait = mode === 'camera' ? 12000 : mode === 'demo' ? 8000 : 0; canvas.style.cursor = '';
  if (v.state === 'lost') return show('Mai încerci?', ['O iei de la garda asta, cu toate inimile.'], [['Încă o dată', () => { rules!.retry(absNow()); if (mode === 'mouse') canvas.style.cursor = 'none'; }], ['Ieșire', menu]], wait);
  show('Drumul e liber!', [`${Math.round(s.seconds)} secunde · cel mai lung lanț ×${s.best} · ${s.perfect} feriri perfecte`, 'Aici ar urma lupta cu Scorpionul.'],
    [['Încă o dată', () => play(mode, 0)], ['Spre Scorpion', () => { location.href = `joc.html?level=4&boss=1&mode=${mode}`; }], ['Ieșire', menu]], wait);
}

function frame() {
  requestAnimationFrame(frame);
  const p = performance.now(), ms = p - last, dt = Math.min(0.1, ms / 1000), now = absNow(); last = p;
  const r = rules;
  if (!r || !input) { stage.render(calm.view, [], dt); return; }
  if (frames.push(ms) > 20000) frames.splice(0, 10000);
  let i = null;
  for (i of input.poll(now, r.view as unknown as ActView)) { r.push(i); if (mode === 'demo') inset.push(i); }
  r.tick(now);
  const out = r.drain(), v = r.view;
  for (const e of out) { events.push({ ...e, at: now }); if (e.type === 'won' || e.type === 'lost') end = now + (e.type === 'won' ? 2600 : 1500); }
  stage.render(v, out, dt);
  if (mode === 'demo') inset.draw(i, dt);
  if (mode === 'camera' && cam) { silent = cam.last && now - cam.last.capture > 900 ? silent + ms : 0; if (silent > 8000) { trouble('disconnected'); return; } }
  if (end && now >= end) { end = 0; over(v); }
}
Object.assign(window, { __garzi: { get view() { return rules?.view ?? null; }, events, frames, get camera() { return cam; }, get card() { return card?.querySelector('h1')?.textContent ?? null; } } });
stage.resize(); requestAnimationFrame(frame);
const first = q.get('mode'); if (first === 'camera') void camera(); else if (first === 'mouse' || first === 'demo') play(first); else menu();
