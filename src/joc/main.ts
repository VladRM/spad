/**
 * The game page: which screen comes after which. The levels are made of parts, and parts.ts says what each of them is: the workshop, the waterfall, the dance; the road, the guards and the scorpion; the bridge and the dragon. game.ts plays only the first versions, with the lines (clasic).
 *   ?level=1..5  &mode=demo|mouse|camera  &phase=0.. (levels 1 to 3: part 0..2)  &auto=1 (no cards before the fight)  &rewards=all  &lang=ro|en  &fake (development: a cartoon player instead of the camera)
 *   all levels:  &seed=n  &skill=good|kid|clumsy (the player of the demo)  &body=1 (the tempo for the body, always so with the camera)  &clasic=1 (their first versions, with the lines)
 *   levels 1 to 3 and 5:  &vechi=1 (the fight with the dragon in his arena, src/solar; the workshop where he cuts crystals, src/atelier; the waterfall he climbs, src/cascada; the dance, src/dans)
 *   level 4 only:  &guards=1 (straight to the guards)    level 5 only:  &minge=1 (its older game of ball)    both:  &boss=1 (straight to the scorpion / to the dragon; level 3: to the beetle)
 *                  &phase belongs to the part that begins: stretch 0..2 of the road, round 0..3 of the guards, phase 0..2 of the scorpion (or of the dragon)
 *                  &titan=1 (the way over the back of the giant, src/titan, instead of road and guards; &phase is then the part of the way)
 *   window.__joc = { view, screen, part, events, fps, info, frames, audio, camera } for tests
 */
import { getLang, initLang, t } from '../comun/i18n.ts';
import { errorCode, type ErrorCode } from '../comun/port.ts';
import { addPlayer, choosePlayer, currentPlayer, listPlayers, loadPlayer, removePlayer, renamePlayer, savePlayer } from '../comun/store.ts';
import { absNow } from '../track/types.ts';
import { demoBot, Game } from './game.ts';
import type { CameraInput } from '../comun/input/sword-camera.ts';
import { MouseInput } from '../comun/input/mouse.ts';
import { isAct, levelsFor } from './levels/index.ts';
import { ActCamera } from '../comun/input/camera.ts';
import { KeysInput } from '../comun/input/keys.ts';
import { stanceView } from '../act/ui/stance.ts';
import { GateLight } from '../drum-nou/road-light.ts';
import { levelParts, ROUTES, type AnyPart, type Page, type PartId } from './parts.ts';
import type { BattleView, Hand, Level } from './types.ts';
import { calibrateView } from './ui/calview.ts';
import { forget, loadProgress, progressOf, rewardsIn } from '../comun/progress.ts';
import { fullButton } from '../ui/full.ts';
import { DemoBar, Screens, type PlayMode, type Screen } from './ui/screens.ts';
import { Voice } from './ui/voice.ts';

initLang(); fullButton();
const q = new URLSearchParams(location.search), root = document.querySelector<HTMLElement>('#app')!, all = q.get('rewards') === 'all', clasic = q.has('clasic'), titanic = q.has('titan') && !clasic, ball = q.has('minge') && !clasic, old = q.has('vechi') && !clasic;
const LEVELS = levelsFor(clasic, old), action = (l: Level) => isAct(l, clasic);
const screens = new Screens(root), parts = levelParts(root), light = new GateLight(root);
/** One camera for all levels: the older ones use the sword it holds inside. */
let game: Game | null = null, cam: ActCamera | null = null, mode: PlayMode = 'mouse', level: Level = LEVELS[0];
/** A level chosen before the way of playing (link, "you play" in the demo). */
let wanted: Level | null = LEVELS.find((l) => String(l.n) === q.get('level')) ?? null;
/** The phase it starts from: the checkpoint, when the camera interrupted a fight. `direct`: without the card before it. */
let from = Math.max(0, Number(q.get('phase')) || 0), direct = q.get('auto') === '1';
/** The action levels have parts, played one after another. `part` = where he is now; `kept`: the checkpoint in `wanted` and `from` belongs to that one, `arena`: in the mini-arena of that stretch of road. */
const routeOf = (l: Level) => ROUTES[l.id === 'dummy' ? old ? 'dummyOld' : 'dummy' : l.id === 'crab' ? old ? 'crabOld' : 'crab' : l.id === 'beetle' ? old ? 'beetleOld' : 'beetle' : l.id === 'dragon' ? ball ? 'ball' : old ? 'dragonOld' : 'dragon' : titanic ? 'titan' : 'usual'], firstOf = (l: Level): PartId => (l.id === 'beetle' && q.has('boss') && !old ? 'ram' : l.n < 4 ? routeOf(l)[0]! : l.id === 'dragon' ? !ball && q.has('boss') ? old ? 'sun' : 'dawn' : routeOf(l)[0]! : q.has('boss') ? 'boss' : !titanic && q.has('guards') ? 'guards' : routeOf(l)[0]!);
let part = firstOf(level), kept = false, arena = false;
/** The part belongs to this level; coming from another one he begins with its first. */
const settle = (l: Level) => { if (action(l) && !routeOf(l).includes(part)) { part = firstOf(l); arena = false; } };
const following = (l = level): PartId | undefined => { const r = routeOf(l), i = r.indexOf(part); return i < 0 ? undefined : r[i + 1]; };
/** The fight that was asked for last, also while it still loads or the player looks for his place. */
let heading: number | null = null;
/** The level as the bar of the demo names it, for the parts with a name of their own. */
const named: Partial<Record<PartId, Level>> = {};
/** Every change of screen makes slower, older work useless. */
let job = 0;
const say = (ro: string, en: string) => () => (document.documentElement.lang === 'en' ? en : ro);
const decks = Object.values(parts).map((p) => p.cards);
const hide = () => { screens.hide(); for (const x of decks) x.hide(); };
const show = (s: Screen) => { hide(); screens.show(s); };
const shown = () => screens.current ?? decks.find((x) => x.current)?.current ?? null;
const after = (l: Level) => LEVELS.find((x) => x.n === l.n + 1) ?? null;

try { game = new Game(root); } catch (e) { console.error(e); }
if (!game) show({ at: 'message', title: () => t('err.browser'), text: () => t('err.browser.do') });
else run(game);

function run(g: Game) {
  const bar = new DemoBar(root, {
    play: () => { wanted = level; from = 0; kept = arena = false; title(); }, next: () => { if (action(level) && following()) return onward(); const n = after(level); if (n) story(n); else map(); }, exit: () => title(),
  });
  const barFor = (l: Level) => { const { name } = parts[part]; bar.show(action(l) && name ? named[part] ??= { ...l, title: name } : l); };
  /** From one part to the next. Into a fight without another card, and whoever stands in his place stays there. */
  function onward() { part = following() ?? part; arena = false; if (parts[part].enters === 'card') story(level); else void play(level, 0, true); }
  const voice = new Voice(() => !g.audio.muted);
  const music = (on: boolean) => { if (on) g.audio.setMusic('map'); };
  // ───────────────────────── who has the stage: the older game or the action level. Never both.
  const games: Partial<Record<PartId, AnyPart>> = {}, made = () => Object.values(games); let moved = false;
  const onStage = () => made().find((x) => x.awake) ?? null;
  const aside = (on: boolean) => { moved = on; (onStage() ?? g).aside(on); };
  const fighting = () => onStage()?.fighting ?? g.fighting;
  /** The game of a part, built when it is asked for first: sound and light, a sixth of a second. Its models come with prepare() or preload(). */
  function gameOf(id: PartId) {
    const old = games[id]; if (old) return old;
    const a = games[id] = parts[id].build(root, g.stage.renderer);
    a.onPause = pause; a.onEnd = (how, v) => { hide(); parts[id].ended(how, v, a, page); if (how === 'won' && parts[id].warms === 'late') later(); }; a.onSay = (who, text) => voice.say(who, text, getLang()); a.onHush = () => voice.stop();
    a.onSilent = () => trouble('disconnected');
    return a;
  }
  /** The scene of the next part is built behind cards, never while he plays: then it only has to be shown. */
  const warm = (l: Level, onProgress?: (k: number) => void) => { const next = following(l); return next ? gameOf(next).preload({ rewards: rewards(l), hand: hand(), onProgress }) : Promise.resolve(); };
  /** While he reads the card at the end: a picture may come late there, never in a fight. */
  const later = () => { const mine = job, l = level; setTimeout(() => { if (mine === job) void warm(l); }, 700); };
  const page: Page = {
    hide, map, again: () => void play(level), onward, through,
    skip: () => { const next = following(); if (!next || parts[next].enters === 'card') return onward(); part = next; void play(level); },
    leave: () => { const n = after(level); return n && (() => story(n)); },
    auto: (demo, camera) => (mode === 'demo' ? demo : mode === 'camera' ? camera : undefined),
  };
  function prepare(l: Level, onProgress?: (k: number) => void, cut = false) {
    settle(l);
    const o = { rewards: rewards(l), hand: hand(), onProgress, cut };
    if (action(l)) {
      const a = gameOf(part), was = onStage();
      if (was !== a) { if (was) was.sleep(); else g.sleep(); }
      const p = a.prepare(o); a.aside(moved); return p;
    }
    const was = onStage(); if (was) { was.sleep(); g.wake(); g.aside(moved); }
    return g.prepare(l, o);
  }
  screens.sound = { get: () => !g.audio.muted, set: (on) => { for (const x of [g, ...made()]) { x.audio.unlock(); x.audio.muted = !on; } if (!on) voice.stop(); } };
  screens.onLang = () => { if (mode === 'demo' && (onStage() ?? g).view) barFor(level); };
  for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => { for (const x of [g, ...made()]) x.audio.unlock(); });

  const setHand = (x: Hand) => { const p = loadPlayer(); p.hand = x; if (p.profile) p.profile = { ...p.profile, hand: x }; savePlayer(p); void prepare(level); };
  const hand = () => (mode === 'demo' ? 'right' as const : mode === 'camera' && cam ? cam.player.hand : loadPlayer().hand);
  const rewards = (l: Level) => (all && l.id !== 'scorpion' ? LEVELS.map((x) => x.reward.id) : all || mode === 'demo' ? LEVELS.filter((x) => x.n < l.n).map((x) => x.reward.id) : rewardsIn(loadProgress(), l.id));
  /** Leaves whatever is going on. Returns a test: is this still the newest thing asked for? */
  const go = () => { const mine = ++job; stopInput?.(); stopInput = null; g.quit(); for (const x of made()) x.quit(); heading = null; voice.stop(); bar.hide(); screens.onIdleEsc = null; return () => mine === job; };
  let stopInput: (() => void) | null = null;

  // ───────────────────────── screens
  function title() {
    go(); cam?.stop(); cam = null; aside(true); music(true);
    mode = 'mouse'; direct = false; if (!kept) part = firstOf(wanted ?? level);
    void prepare(wanted ?? LEVELS.find((l) => !loadProgress().won[l.id]) ?? LEVELS[4]);
    show({ at: 'title', camera: () => ask('camera'), mouse: () => ask('mouse'), demo: () => choose('demo'), trial: () => { location.href = './index.html'; }, ...(loadPlayer().name && { who: { ...seat(), go: () => who(title) } }) });
  }
  const seat = () => { const p = loadPlayer(); return { name: p.name, colour: p.colour! }; };
  /** Who plays is asked once per visit, and only when it is not clear. */
  function ask(m: PlayMode) { if (seated || (loadPlayer().name && listPlayers().length === 1)) choose(m); else who(() => choose(m)); }
  let seated = false;
  function who(then: () => void) {
    const sit = (change: () => void) => {
      const was = currentPlayer(); change(); seated = true;
      if (currentPlayer() !== was) { placed = false; if (kept) { wanted = null; from = 0; part = firstOf(level); kept = arena = false; } } // the interrupted fight was somebody else's
      then();
    };
    show({
      at: 'who', current: currentPlayer(), back: title,
      players: listPlayers().map(({ id, player: p }) => ({ id, name: p.name, colour: p.colour!, stars: Object.values(progressOf(id).won).reduce((n, w) => n + w.stars, 0) })),
      pick: (id) => sit(() => choosePlayer(id)), add: (name, colour) => sit(() => { addPlayer(name, colour); }),
      edit: (id, name, colour) => { const first = !loadPlayer().name && listPlayers().length === 1; renamePlayer(id, name, colour); if (first) sit(() => {}); else who(then); },
      remove: (id) => { if (removePlayer(id)) { forget(id); placed = false; } who(then); },
    });
  }
  function choose(m: PlayMode) {
    mode = m; aside(false);
    if (m === 'camera') return show({ at: 'safety', go: () => void camera(), back: title });
    enter();
  }
  function enter() {
    const l = wanted ?? (mode === 'demo' || direct ? LEVELS[0] : null), phase = from, now = direct;
    wanted = null; from = 0; direct = kept = false;
    if (l && now) void play(l, phase); else if (l) story(l, phase); else map();
  }
  function map() {
    go(); part = firstOf(level); arena = false; music(true); aside(false);
    show({ at: 'map', levels: LEVELS, progress: loadProgress(), mode, pick: (l) => story(l), back: title, ...(mode === 'camera' && { colours: () => void colours(true), moves: () => void moves() }), ...(mode !== 'demo' && loadPlayer().name && { who: seat() }) });
  }
  function story(l: Level, phase = 0) {
    const live = go(); level = l; settle(l); music(true);
    const ready = prepare(l); tale(l, phase);
    if (action(l) && parts[part].warms === 'early') void ready.then((ok) => { if (ok && live()) setTimeout(() => { if (live()) warm(l).catch(console.error); }, 300); });
  }
  /** The card before a fight. `stay`: he comes from the part before and stands in his place. */
  function tale(l: Level, phase: number, stay = false) {
    const c = { hand: hand(), go: () => void play(l, phase, stay), back: () => (mode === 'demo' ? title() : map()), auto: page.auto(8000, 16000) };
    if (action(l)) { hide(); return parts[part].story({ ...c, mode: mode === 'mouse' ? 'keys' : mode }, page); }
    show({ at: 'story', level: l, mode, ...(mode === 'mouse' && { setHand }), ...c });
  }

  // ───────────────────────── the camera
  async function camera() {
    const live = go();
    cam?.stop();
    const c = cam = new ActCamera();
    c.onProgress = (k) => { if (live()) screens.progress(k); };
    c.onLost = (code) => { if (cam === c) trouble(code); };
    show({ at: 'message', title: () => t('start.title'), text: () => t('start.sub'), bar: true, back: title });
    try { await c.start(); } catch (e) { if (live()) { console.warn('camera', e); trouble(errorCode(e)); } return; }
    if (!live()) return;
    if (c.ready) await meet(c); else await colours(false);
  }
  /** The first time with this player: how do they move? Whoever goes back plays all the same and is asked again before level 4 or 5. */
  async function meet(c: ActCamera) {
    if (direct || placed || c.player.moves?.done) return enter();
    const live = go(); hide(); await place(c, live, true);
    if (live()) enter();
  }
  /** From the map: measure the moves again. */
  async function moves() {
    const c = cam; if (!c?.sword.source) return title();
    const live = go(); hide(); await place(c, live, true);
    if (live()) map();
  }
  /** The camera stops a fight in the middle: afterwards the same level goes on from its checkpoint. */
  function keep() {
    const on = onStage(), v = (on ?? g).view; if (wanted) return;
    if (!v) { if (heading !== null) { wanted = level; from = heading; kept = true; } return; } // on the way into the fight
    if (v.state !== 'won') { const at = on ? parts[part].checkpoint(v) : { phase: (v as BattleView).phase }; wanted = level; from = at.phase; arena = !!('arena' in at && at.arena); kept = true; }
    else if (on && following()) { wanted = level; from = 0; part = following()!; kept = true; } // this part is behind him
  }
  function trouble(code: ErrorCode) {
    keep();
    go(); cam?.stop(); cam = null;
    show({ at: 'message', title: () => t(`err.${code}`), text: () => t(`err.${code}.do`), main: { label: () => t('err.retry'), go: () => void camera() }, back: title });
  }
  async function colours(force: boolean) {
    const live = go(), c = cam;
    if (!c?.sword.source) return title();
    hide();
    c.stand();
    const v = calibrateView(root, c.sword, force);
    screens.onIdleEsc = v.back;
    const ok = await v.done;
    if (!live()) return;
    if (ok && !force) await meet(c); else if (ok || (c.ready && wanted)) enter(); else if (c.ready) map(); else title();
  }

  // ───────────────────────── the fight
  async function play(l: Level, phase = 0, stay = false) {
    const live = go(); level = l; settle(l); heading = phase;
    let shown = false;
    const wait = setTimeout(() => {
      if (!live()) return;
      shown = true; show({ at: 'message', title: say('Pregătim arena…', 'Getting the arena ready…'), bar: true, back: mode === 'demo' ? title : map });
    }, stay ? 1500 : 250);                                       // from part to part the last picture stays, no card in between
    hide();
    const first = action(l) && parts[part].warms === 'early', tell = (k: number) => { if (shown && live()) screens.progress(k); };
    const ok = await prepare(l, first ? (k) => tell(k * 0.6) : tell, stay);
    if (ok && first && live()) await Promise.race([warm(l, (k) => tell(0.6 + 0.4 * k)).catch(console.error), new Promise((r) => setTimeout(r, 12000))]);
    clearTimeout(wait);
    if (!ok || !live()) return;
    hide();
    if (action(l)) return void brawl(l, phase, live, stay);
    const sword = cam?.sword;
    const input = mode === 'demo' ? demoBot(l) : mode === 'camera' && sword ? sword : new MouseInput({ clientToPlane: g.stage.clientToPlane, hand: hand() });
    if (input !== sword) { await input.start(); if (!live()) return input.stop(); stopInput = () => input.stop(); }
    g.hud.hand = hand(); g.hud.camera = input === sword && sword ? camera2d(sword) : null;
    g.begin({ input, hand: hand(), phase, camera: input === sword ? sword : undefined });
    if (mode === 'demo') barFor(l);
    screens.onIdleEsc = pause;
    if (document.hidden) pause();
  }
  /** The action level. With the camera the player first finds his place; whoever has done that once goes on quickly. */
  async function brawl(l: Level, phase: number, live: () => boolean, stay: boolean) {
    const id = part, p = parts[id], a = gameOf(id), c = mode === 'camera' ? cam : null, skill = mode === 'demo' ? q.get('skill') ?? '' : null, seed = q.has('seed') ? Number(q.get('seed')) : undefined;
    if (c && !(stay && placed && c.stance.done) && !(await place(c, live))) { if (live()) map(); return; }
    if (!live()) return;
    const input = c ?? (skill === null ? p.keys?.() ?? new KeysInput() : p.bot(skill, seed ?? 4, q.has('body')));
    if (!c) { await input.start(); if (!live()) return input.stop(); stopInput = () => input.stop(); }
    if (p.warms === 'late') gameOf(following()!);              // the game of the next part is made here, its models only behind the card at the end of this one
    g.audio.setMusic(null); a.audio.muted = g.audio.muted;
    p.begin(a, { input, hand: hand(), seed: seed ?? (mode === 'demo' ? 4 : undefined), camera: c ?? undefined, level: l, phase, arena, body: q.has('body'), skill }); arena = false;
    if (mode === 'demo') barFor(l);
    screens.onIdleEsc = pause;
    if (document.hidden) pause();
  }
  let placed = false, placing = false;
  /** The outline: head to knees in the picture, standing still; then, with somebody new or when asked to `learn`, the moves are measured. False: back. */
  async function place(c: ActCamera, live: () => boolean, learn = false) {
    const a = onStage(); placing = true; if (a) a.covered = true; c.stand();
    const v = stanceView(root, c, { hand: hand(), quick: !learn && (placed || !!c.player.moves?.done), ...(learn && { goLabel: say('Gata', 'Done'), lastStep: say('Jocul', 'The game') }) }), idle = screens.onIdleEsc;
    stopInput = screens.onIdleEsc = v.back;
    const ok = await v.done;
    placing = false;
    if (!live()) return false;                                  // somebody else has the stage now
    if (a) a.covered = false; stopInput = null; screens.onIdleEsc = idle; placed ||= ok;
    return ok;
  }
  function goOn() {
    hide();
    if (!onStage()) return g.resume();
    const mine = job, live = () => mine === job;
    // Somebody has just been at the keyboard: the fight waits until the player is back in his place.
    if (mode === 'camera' && cam) void place(cam, live).then((ok) => { if (live()) { if (ok) onStage()?.resume(); else pause(); } }); else onStage()!.resume();
  }
  const camera2d = (c: CameraInput) => ({ draw: c.drawPicture.bind(c), age: () => (c.last ? absNow() - c.last.capture : 0) });
  g.hud.on = {
    say: (who, text) => voice.say(who, text, getLang()), hush: () => voice.stop(),
    blind: () => g.pause(), seen: () => { if (!shown()) g.resume(); }, colours: () => { keep(); void colours(true); },
    silent: () => trouble('disconnected'),
  };
  function pause() {
    if (!fighting() || shown() || placing) return;
    (onStage() ?? g).pause();
    show({
      at: 'pause', resume: goOn, restart: () => void play(level), map, exit: title,
    });
  }
  g.onPause = pause;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  // Another window is in front: the pointer is there, too.
  addEventListener('blur', () => { if (mode === 'mouse') pause(); });
  // No browser menu over a fight.
  addEventListener('contextmenu', (e) => { if (fighting() && !shown()) e.preventDefault(); });

  g.onEnd = (how, v) => {
    music(true);
    const auto = mode === 'demo' ? 9000 : mode === 'camera' ? 16000 : undefined, l = level, n = after(l);
    if (how === 'lost') return show({ at: 'lost', level: l, auto, map, again: () => { hide(); g.audio.setMusic(l.id); g.retry(); } });
    show({ at: 'won', level: l, stats: v.stats, next: n && (() => story(n)), again: () => void play(l), map, auto });
  };

  /** The light grows from here until it fills the picture; behind it the next part takes the stage, it melts away over the new scene, then comes the story card. */
  function through(at: { x: number; y: number }) {
    const mine = job;
    void light.grow(at).then(async () => {
      if (mine !== job) return;
      const live = go(), l = level; part = following() ?? part; arena = false;
      if (!await prepare(l) || !live()) return;
      void light.melt(); music(true);
      setTimeout(() => { if (live()) if (parts[part].enters === 'card') tale(l, 0, true); else void play(l, 0, true); }, parts[part].enters === 'card' ? 1700 : 500);  // first he sees where he has come to
    }).catch(console.error).finally(() => void light.melt());
  }

  // ───────────────────────── tests, and the way in
  const fps = () => { const f = (onStage() ?? g).frames.slice(-120), s = f.reduce((a, b) => a + b, 0); return s ? Math.round(1000 * f.length / s) : 0; };
  Object.defineProperty(window, '__joc', { value: {
    get view() { return (onStage() ?? g).view; }, get screen() { return shown(); }, get part() { return action(level) ? part : null; }, get events() { return (onStage() ?? g).events; }, get fps() { return fps(); }, get info() { return (onStage() ?? g).info(); }, get frames() { return (onStage() ?? g).frames; }, get mode() { return mode; }, get audio() { return (onStage() ?? g).audio; }, /** camera and body reader, for the simulated player */ get camera() { return cam; },
  } });

  const asked = q.get('mode');
  if (asked !== 'demo' && asked !== 'mouse' && asked !== 'camera') return title();
  mode = asked;
  if (mode !== 'camera') enter(); else if (direct) void camera(); else choose('camera');
}
