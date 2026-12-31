/**
 * The page of the road to the guards (drum-simplu.html, docs/DRUM.md): choose keys, camera or watching; play; which piece was the best?
 *   ?mode=mouse|camera|demo  &part=0..2 (begins there)  &arena=1 (in its mini-arena)  &only=1 (only this piece)  &seed=n  &skill=good|kid|slow  &lang=ro|en  &fake=[kind] (the picture without rules)
 *   window.__drum = { view, events, frames, card, start } for tests
 */
import '../../ui/kit.css';
import '../../joc/ui/joc.css';
import '../../act/ui/act.css';
import { initLang, t } from '../../comun/i18n.ts';
import { errorCode, type ErrorCode } from '../../comun/port.ts';
import { absNow } from '../../track/types.ts';
import { ActCamera } from '../../comun/input/camera.ts';
import { KeysInput } from '../../comun/input/keys.ts';
import type { ActInput, ActView } from '../../act/types.ts';
import { ActInset } from '../../comun/ui/inset.ts';
import { stanceView } from '../../act/ui/stance.ts';
import { calibrateView } from '../../joc/ui/calview.ts';
import { tt } from '../../comun/ui/text.ts';
import { fullButton } from '../../ui/full.ts';
import { auto, btn, h, icon } from '../../ui/kit.ts';
import { GOOD, KID, RoadBot, SLOW } from './bot.ts';
import { fakeEvents, fakeRoad } from './fake.ts';
import { L, PARTS, say } from './hud.ts';
import { Road } from './sim.ts';
import { RoadStage } from './stage.ts';
import type { Part, RoadEvent, RoadView } from './types.ts';

type Mode = 'mouse' | 'camera' | 'demo';
interface From { part: Part; arena: boolean; only: boolean }
initLang(); fullButton();
const q = new URLSearchParams(location.search), root = document.querySelector<HTMLElement>('#app')!, seed = q.has('seed') ? Number(q.get('seed')) : undefined, fake = q.has('fake'), all: From = { part: 0, arena: false, only: false };
const canvas = h('canvas', 'scene'); root.append(canvas);
const stage = new RoadStage(canvas, root), inset = new ActInset(root), keys = new KeysInput();
let cam: ActCamera | null = null, mode: Mode = 'mouse', from: From = { part: Math.min(2, Math.max(0, Number(q.get('part') ?? 0) || 0)) as Part, arena: q.has('arena'), only: q.has('only') }, rules: Road | null = null, input: ActInput | null = null, card: HTMLElement | null = null, undo: (() => void) | null = null;
let last = performance.now(), end = 0, silent = 0, job = 0; const events: (RoadEvent & { at: number })[] = [], frames: number[] = [];
/** Where the address says to begin; the menu comes back to it. */
const asked: From = { ...from };
/** The player is out of the picture: his picture and a word, so that the wait does not look like a crash. */
const eye = h('canvas'), eyeG = eye.getContext('2d')!, lostTitle = h('b'), lostSub = h('span'), lostEl = h('div', 'k-plate j-blind stopped', eye, lostTitle, lostSub), lostOver = h('div', 'k j-hud', lostEl); eye.width = 320; eye.height = 240; root.append(lostOver);
/** The calm road behind the first card. */
const calm: RoadView = { ...fakeRoad(0), things: [] }; calm.hero.speed = 0;

/** Beside the full screen button, while there is something to pause. */
const rest = h('button', 'k-btn j-pausebtn', icon('pause')), bar = h('div', 'k j-hud d-bar', rest); rest.type = 'button'; rest.title = say(L('Pauză', 'Pause')); rest.setAttribute('aria-label', rest.title); bar.hidden = true; bar.dataset.ui = '1'; root.append(bar);
rest.addEventListener('pointerdown', (e) => e.preventDefault()); rest.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); }); rest.addEventListener('click', () => { rest.blur(); pause(); });

type Button = [string, () => void];
/** One card at a time; the first button is taken by Enter, and by itself after `wait` ms. `more`: a second, small row under a line of text. */
function show(title: string, lines: (string | HTMLElement)[], buttons: Button[], more: { ask: string; cls?: string; buttons: Button[] } | null = null, wait = 0) {
  hide(); canvas.style.cursor = ''; const make = ([label, on]: Button, gold: boolean) => btn(gold ? 'gold' : 'steel', label, () => { hide(); on(); }, { cls: gold ? 'j-main' : '' }), row = buttons.map((b, i) => make(b, !i));
  card = h('main', 'k g-card', h('h1', 'k-h1', title), ...lines.map((l) => (typeof l === 'string' ? h('p', 'k-lead', l) : l)), h('div', 'k-row', ...row), more && h('p', `k-lead ${more.cls ?? ''}`, more.ask), more && h('div', 'k-row d-small', ...more.buttons.map((b) => make(b, false)))); card.dataset.ui = '1';
  root.append(card); if (wait) undo = auto(row[0], wait); row[0].focus({ preventScroll: true });
}
function hide() { undo?.(); undo = null; card?.remove(); card = null; }

function menu() {
  job++; stop(); cam?.stop(); cam = null; stage.reset(); stage.words(false); from = asked; const one = (n: Part): Button => [say(PARTS[n]), () => play('mouse', { part: n, arena: false, only: true })];
  show(say(L('Drumul spre gărzi', 'The road to the guards')), [say(L('Prototip cu forme simple. Eroul aleargă singur; tu eliberezi lumina cu sabia!', 'A prototype with plain shapes. The hero runs by himself; you set the light free with your sword!')), h('p', 'k-lead d-keys', say(L('A D = pas · Spațiu = sari · S = jos · K = scut · clic = taie · E ținut, apoi eliberat = special', 'A D = step · Space = jump · S = down · K = shield · click = cut · hold E, let go = special')))],
    [[say(L('Joacă de la tastatură', 'Play with the keyboard')), () => play('mouse')], [say(L('Cu camera și sabia', 'With camera and sword')), () => void camera()], [say(L('Privește', 'Watch')), () => play('demo')]], { ask: say(L('Doar o bucată:', 'Only one piece:')), buttons: [one(0), one(1), one(2)] });
}
function play(m: Mode, f: From = from) {
  stop(); hide(); stage.unlock(); stage.reset(); stage.words(true); mode = m; from = f; events.length = frames.length = 0; end = silent = 0;
  const skill = { good: GOOD, kid: KID, slow: SLOW }[q.get('skill') ?? ''] ?? GOOD, body = m === 'camera' || (m === 'demo' && skill.camera);
  input = m === 'mouse' ? keys : m === 'camera' ? cam : new RoadBot({ seed: seed ?? 4, skill }) as unknown as ActInput; if (m !== 'camera') void input!.start();
  inset.show(m === 'demo'); canvas.style.cursor = m === 'mouse' ? 'none' : '';
  const now = absNow(); rules = new Road({ seed: seed ?? Math.floor(Math.random() * 1e9), part: f.part, arena: f.arena, only: f.only, body }); rules.start(now); input!.poll(now, rules.view as unknown as ActView);
}
function stop() { if (input && input !== cam) input.stop(); lostEl.classList.remove('on'); input = null; rules = null; inset.show(false); canvas.style.cursor = ''; }

const BACK = () => say(L('Înapoi', 'Back')), EXIT = () => say(L('Ieșire', 'Exit'));
async function camera(f: From = from) {
  const me = ++job, live = () => me === job; stop(); cam?.stop(); stage.unlock(); stage.words(false); from = f;
  show(say(L('Pornesc camera…', 'Starting the camera…')), [t('start.sub')], [[BACK(), menu]]);
  const c = cam = new ActCamera(); c.onLost = (code) => { if (live()) trouble(code); };
  try { await c.start(); } catch (e) { if (live()) trouble(errorCode(e)); return; }
  if (!live()) return;
  hide();
  if (!c.ready) { c.stand(); const ok = await calibrateView(root, c.sword, false).done; if (!live()) return; if (!ok) return menu(); }
  c.stand(); const ok = await stanceView(root, c, { hand: c.player.hand, quick: !!c.player.moves?.done }).done; if (!live()) return;
  if (ok) play('camera'); else menu();
}
function trouble(code: ErrorCode) { job++; stop(); cam?.stop(); cam = null; const f = from; show(t(`err.${code}`), [t(`err.${code}.do`)], [[t('err.retry'), () => void camera(f)], [BACK(), menu]]); }

function pause() {
  if (!rules || end || card || rules.view.state !== 'play') return;
  rules.pause(absNow(), 'user'); const r = rules;
  show(say(L('Pauză', 'Pause')), [], [[say(L('Continuă', 'Go on')), () => { input?.poll(absNow(), r.view as unknown as ActView); r.resume(absNow()); if (mode === 'mouse') canvas.style.cursor = 'none'; }], [say(L('De la capăt', 'From the start')), () => play(mode, from.only ? { ...from, arena: false } : all)], [EXIT(), menu]]);
}
window.addEventListener('keydown', (e) => { if (e.code !== 'Escape' && e.code !== 'KeyP') return; if (card && rules?.view.state === 'paused') card.querySelector('button')?.click(); else pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('resize', () => stage.resize());

function over(v: RoadView) {
  const s = v.stats, wait = mode === 'camera' ? 14000 : mode === 'demo' ? 9000 : 0, again = say(L('Încă o dată', 'Once more'));
  if (v.state === 'lost') return show(say(L('Mai încerci?', 'Once more?')), [say(L('Reiei doar lupta asta, cu toate inimile.', 'Only this fight again, with all hearts.'))], [[again, () => { rules!.retry(absNow()); if (mode === 'mouse') canvas.style.cursor = 'none'; }], [EXIT(), menu]], null, wait);
  const sec = Math.round(s.seconds), time = sec < 60 ? `${sec} s` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, piece = (n: Part): Button => [say(PARTS[n]), () => play(mode, { part: n, arena: false, only: true })], f = from;
  show(from.only && v.part < 2 ? say(L('Lumina e liberă!', 'The light is free!')) : say(L('Drumul e luminat!', 'The road is bright!')), [`${say(L('Timp', 'Time'))}: ${time}${s.lightOf ? ` · ${say(L('Lumină eliberată', 'Light set free'))}: ${s.light}/${s.lightOf}` : ''}`],
    [[again, () => play(mode, f)], [say(L('Spre gărzi', 'To the guards')), () => { location.href = `garzi.html${mode === 'mouse' ? '' : `?mode=${mode}`}`; }], [EXIT(), menu]], { ask: say(L('Care ți-a plăcut cel mai mult?', 'Which one did you like best?')), cls: 'd-ask', buttons: [piece(0), piece(1), piece(2)] }, wait);
}

let pretend = 0, before = fakeRoad(0);
function frame() {
  requestAnimationFrame(frame); bar.hidden = !rules || !!card || !!end; const p = performance.now(), ms = p - last, dt = Math.min(0.1, ms / 1000), now = absNow(); last = p;
  if (fake) { pretend += dt; const v = fakeRoad(pretend, { only: (q.get('fake') || undefined) as never, good: !q.has('bad'), fight: q.has('arena') }); stage.render(v, fakeEvents(before, v), dt); before = v; frames.push(ms); return; }
  const r = rules; if (!r || !input) { calm.time += dt; calm.now += ms; stage.render(calm, [], dt); return; }
  if (frames.push(ms) > 20000) frames.splice(0, 10000);
  let i = null; for (i of input.poll(now, r.view as unknown as ActView)) { r.push(i); if (mode === 'demo') inset.push(i); }
  r.tick(now); const out = r.drain(), v = r.view;
  for (const e of out) { events.push({ ...e, at: now }); if (e.type === 'won' || e.type === 'lost') end = now + (e.type === 'lost' ? 1500 : v.part === 2 ? 4600 : 1600); }
  stage.render(v, out, dt);
  if (mode === 'demo') inset.draw(i, dt);
  if (mode === 'camera' && cam) {
    const why = v.state === 'paused' && v.why !== 'user' ? v.why : null; lostEl.classList.toggle('on', !!why);
    if (why) { cam.drawPicture(eyeG, 0, 0, eye.width, eye.height); lostTitle.textContent = tt(`stop.${why}`); lostSub.textContent = tt(`stop.${why}Sub`); }
    silent = cam.last && now - cam.last.capture > 900 ? silent + ms : 0; if (silent > 8000) { trouble('disconnected'); return; } }
  if (end && now >= end) { end = 0; over(v); }
}
Object.assign(window, { __drum: { get view() { return rules?.view ?? null; }, events, frames, get camera() { return cam; }, get card() { return card?.querySelector('h1')?.textContent ?? null; }, get cost() { return stage.cost; }, start: (m: Mode = 'mouse', f: Partial<From> = {}) => play(m, { ...all, ...f }) } });
stage.resize(); requestAnimationFrame(frame);
const first = q.get('mode'); if (fake) stage.words(true); else if (first === 'camera') void camera(); else if (first === 'mouse' || first === 'demo') play(first); else menu();
