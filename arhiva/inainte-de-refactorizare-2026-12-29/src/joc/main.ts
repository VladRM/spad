/**
 * The game page: which screen comes after which. The fights themselves are in game.ts and, for level 4, in src/drum-nou/road.ts (first the road), src/garzi/guards.ts (then the guards) and src/act/act.ts (then the scorpion).
 *   ?level=1..5  &mode=demo|mouse|camera  &phase=0..  &auto=1 (no cards before the fight)  &rewards=all  &lang=ro|en  &fake (development: a cartoon player instead of the camera)
 *   level 4 only:  &seed=n  &skill=good|kid|clumsy (the player of the demo)  &body=1 (road and guards wait for the body, always so with the camera)  &guards=1 (straight to the guards)  &boss=1 (straight to the scorpion)
 *                  &phase belongs to the part that begins: stretch 0..2 of the road, round 0..3 of the guards, phase 0..2 of the scorpion
 *                  &clasic=1 (its first version, with the lines)  &titan=1 (the way over the back of the giant, src/titan, instead of road and guards; &phase is then the part of the way)
 *   window.__joc = { view, screen, part, events, fps, info, frames, audio, camera } for tests
 */
import { getLang, initLang, t } from '../proba/i18n.ts';
import { errorCode, type ErrorCode } from '../proba/port.ts';
import { loadPlayer, savePlayer } from '../proba/store.ts';
import { absNow } from '../track/types.ts';
import { demoBot, Game } from './game.ts';
import type { CameraInput } from './input/camera.ts';
import { MouseInput } from './input/mouse.ts';
import { isAct, levelsFor } from './levels/index.ts';
import { ActGame } from '../act/act.ts';
import { ActCamera } from '../act/input/camera.ts';
import { KeysInput } from '../act/input/keys.ts';
import { ActBot, CLUMSY, GOOD, KID } from '../act/sim/bot.ts';
import { ActCards, type Card } from '../act/ui/cards.ts';
import { stanceView } from '../act/ui/stance.ts';
import type { ActInput, ActView } from '../act/types.ts';
import { GOOD as ROAD_GOOD, KID as ROAD_KID, RoadBot, SLOW as ROAD_SLOW } from '../drum-nou/bot.ts';
import { GateLight } from '../drum-nou/road-light.ts';
import { RoadGame } from '../drum-nou/road.ts';
import type { RoadView } from '../drum-nou/types.ts';
import { RoadCards } from '../drum-nou/ui/cards.ts';
import type { RoadCard } from '../drum-nou/look.ts';
import { CLUMSY as GUARDS_CLUMSY, GOOD as GUARDS_GOOD, GuardsBot, KID as GUARDS_KID } from '../garzi/bot.ts';
import { GuardsGame, type Round } from '../garzi/guards.ts';
import type { GuardsView } from '../garzi/types.ts';
import { GuardsCards, type GuardsScreen } from '../garzi/ui/cards.ts';
import { TitanGame } from '../titan/titan.ts';
import { CLUMSY as TITAN_CLUMSY, GOOD as TITAN_GOOD, KID as TITAN_KID, TitanBot } from '../titan/sim/bot.ts';
import type { TitanView } from '../titan/types.ts';
import { TitanCards, type TitanCard } from '../titan/ui/cards.ts';
import { Vector3 } from 'three';
import type { Hand, Level } from './types.ts';
import { calibrateView } from './ui/calview.ts';
import { loadProgress, rewardsIn } from './ui/progress.ts';
import { fullButton } from '../ui/full.ts';
import { DemoBar, Screens, type PlayMode, type Screen } from './ui/screens.ts';
import { Voice } from './ui/voice.ts';

initLang(); fullButton();
const q = new URLSearchParams(location.search), root = document.querySelector<HTMLElement>('#app')!, all = q.get('rewards') === 'all', clasic = q.has('clasic'), titanic = q.has('titan') && !clasic;
const LEVELS = levelsFor(clasic), action = (l: Level) => isAct(l, clasic);
const screens = new Screens(root), cards = new ActCards(root), tcards = new TitanCards(root), gcards = new GuardsCards(root), rcards = new RoadCards(root), light = new GateLight(root);
/** One camera for all levels: the older ones use the sword it holds inside. */
let game: Game | null = null, cam: ActCamera | null = null, mode: PlayMode = 'mouse', level: Level = LEVELS[0];
/** A level chosen before the way of playing (link, "you play" in the demo). */
let wanted: Level | null = LEVELS.find((l) => String(l.n) === q.get('level')) ?? null;
/** The phase it starts from: the checkpoint, when the camera interrupted a fight. `direct`: without the card before it. */
let from = Math.max(0, Number(q.get('phase')) || 0), direct = q.get('auto') === '1';
/** Level 4 has three parts: the road, the guards (or instead of both, by link only, the way over the giant), then the scorpion. `part` = where he is now; `kept`: the checkpoint in `wanted` and `from` belongs to that one, `arena`: in the mini-arena of that stretch of road. */
type Part = 'road' | 'guards' | 'way' | 'boss';
const FIRST: Part = q.has('boss') ? 'boss' : titanic ? 'way' : q.has('guards') ? 'guards' : 'road'; let part = FIRST, kept = false, arena = false;
/** The fight that was asked for last, also while it still loads or the player looks for his place. */
let heading: number | null = null;
/** What the bar of the demo calls the parts before the scorpion: they have names of their own. */
const NAMED = { road: { ro: 'Drumul spre gărzi', en: 'The Road to the Guards' }, guards: { ro: 'Gărzile Scorpionului', en: 'The Scorpion’s Guards' }, way: { ro: 'Titanul furtunii', en: 'The Storm Titan' } }; const named: Partial<Record<Part, Level>> = {};
/** Every change of screen makes slower, older work useless. */
let job = 0;
const GATE = new Vector3();
const say = (ro: string, en: string) => () => (document.documentElement.lang === 'en' ? en : ro);
const hide = () => { for (const x of [screens, cards, tcards, gcards, rcards]) x.hide(); };
const show = (s: Screen) => { hide(); screens.show(s); }, card = (c: Card) => { hide(); cards.show(c); }, tcard = (c: TitanCard) => { hide(); tcards.show(c); }, gcard = (c: GuardsScreen) => { hide(); gcards.show(c); }, rcard = (c: RoadCard) => { hide(); rcards.show(c); };
const shown = () => screens.current ?? cards.current ?? tcards.current ?? gcards.current ?? rcards.current;
const after = (l: Level) => LEVELS.find((x) => x.n === l.n + 1) ?? null;

try { game = new Game(root); } catch (e) { console.error(e); }
if (!game) show({ at: 'message', title: () => t('err.browser'), text: () => t('err.browser.do') });
else run(game);

function run(g: Game) {
  const bar = new DemoBar(root, {
    play: () => { wanted = level; from = 0; kept = arena = false; title(); }, next: () => { if (action(level) && part === 'road') return toGuards(); if (action(level) && part !== 'boss') return scorpion(); const n = after(level); if (n) story(n); else map(); }, exit: () => title(),
  });
  const barFor = (l: Level) => bar.show(action(l) && part !== 'boss' ? named[part] ??= { ...l, title: NAMED[part] } : l);
  /** From the first part straight to the fight: no other card, and whoever stands in his place stays there. */
  const toGuards = () => { part = 'guards'; arena = false; void story(level); };
  const scorpion = () => { part = 'boss'; void play(level, 0, true); };
  const voice = new Voice(() => !g.audio.muted);
  const music = (on: boolean) => { if (on) g.audio.setMusic('map'); };
  // ───────────────────────── who has the stage: the older game or the action level. Never both.
  let act: ActGame | null = null, titan: TitanGame | null = null, guards: GuardsGame | null = null, road: RoadGame | null = null, moved = false;
  const onStage = () => (act?.awake ? act : guards?.awake ? guards : road?.awake ? road : titan?.awake ? titan : null);
  const aside = (on: boolean) => { moved = on; (onStage() ?? g).aside(on); };
  const fighting = () => onStage()?.fighting ?? g.fighting;
  function actGame() {
    if (act) return act;
    const a = act = new ActGame(root, g.stage.renderer);
    a.onPause = pause; a.onEnd = ended; a.onSay = (who, text) => voice.say(who, text, getLang()); a.onHush = () => voice.stop();
    a.onSilent = () => trouble('disconnected');
    return a;
  }
  function guardsGame() {
    if (guards) return guards;
    const a = guards = new GuardsGame(root, g.stage.renderer);
    a.onPause = pause; a.onEnd = passed; a.onSay = (who, text) => voice.say(who, text, getLang()); a.onHush = () => voice.stop();
    a.onSilent = () => trouble('disconnected');
    return a;
  }
  function roadGame() {
    if (road) return road;
    const a = road = new RoadGame(root, g.stage.renderer);
    a.onPause = pause; a.onEnd = reached; a.onSay = (who, text) => voice.say(who, text, getLang()); a.onHush = () => voice.stop();
    a.onSilent = () => trouble('disconnected');
    return a;
  }
  /** The arena of the guards is built behind the cards of the road, never while he runs: when the gate opens it only has to be shown. */
  const warm = (l: Level, onProgress?: (k: number) => void) => guardsGame().preload({ rewards: rewards(l), hand: hand(), onProgress });
  function titanGame() {
    if (titan) return titan;
    const a = titan = new TitanGame(root, g.stage.renderer);
    a.onPause = pause; a.onEnd = arrived; a.onSay = (who, text) => voice.say(who, text, getLang()); a.onHush = () => voice.stop();
    a.onSilent = () => trouble('disconnected');
    return a;
  }
  function prepare(l: Level, onProgress?: (k: number) => void) {
    const o = { rewards: rewards(l), hand: hand(), onProgress };
    if (action(l)) {
      const a = part === 'road' ? roadGame() : part === 'guards' ? guardsGame() : part === 'way' ? titanGame() : actGame(), was = onStage();
      if (was !== a) { if (was) was.sleep(); else g.sleep(); }
      const p = a.prepare(o); a.aside(moved); return p;
    }
    const was = onStage(); if (was) { was.sleep(); g.wake(); g.aside(moved); }
    return g.prepare(l, o);
  }
  screens.sound = { get: () => !g.audio.muted, set: (on) => { for (const x of [g, act, titan, guards, road]) if (x) { x.audio.unlock(); x.audio.muted = !on; } if (!on) voice.stop(); } };
  screens.onLang = () => { if (mode === 'demo' && (onStage() ?? g).view) barFor(level); };
  for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => { for (const x of [g, act, titan, guards, road]) x?.audio.unlock(); });

  const setHand = (x: Hand) => { const p = loadPlayer(); p.hand = x; if (p.profile) p.profile = { ...p.profile, hand: x }; savePlayer(p); void prepare(level); };
  const hand = () => (mode === 'demo' ? 'right' as const : mode === 'camera' && cam ? cam.player.hand : loadPlayer().hand);
  const rewards = (l: Level) => (all && l.id !== 'scorpion' ? LEVELS.map((x) => x.reward.id) : all || mode === 'demo' ? LEVELS.filter((x) => x.n < l.n).map((x) => x.reward.id) : rewardsIn(loadProgress(), l.id));
  /** Leaves whatever is going on. Returns a test: is this still the newest thing asked for? */
  const go = () => { const mine = ++job; stopInput?.(); stopInput = null; g.quit(); act?.quit(); titan?.quit(); guards?.quit(); road?.quit(); heading = null; voice.stop(); bar.hide(); screens.onIdleEsc = null; return () => mine === job; };
  let stopInput: (() => void) | null = null;

  // ───────────────────────── screens
  function title() {
    go(); cam?.stop(); cam = null; aside(true); music(true);
    mode = 'mouse'; direct = false; if (!kept) part = FIRST;
    void prepare(wanted ?? LEVELS.find((l) => !loadProgress().won[l.id]) ?? LEVELS[4]);
    show({ at: 'title', camera: () => choose('camera'), mouse: () => choose('mouse'), demo: () => choose('demo'), trial: () => { location.href = './index.html'; } });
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
    go(); part = FIRST; arena = false; music(true); aside(false);
    show({ at: 'map', levels: LEVELS, progress: loadProgress(), mode, pick: (l) => story(l), back: title, ...(mode === 'camera' && { colours: () => void colours(true) }) });
  }
  function story(l: Level, phase = 0) {
    const live = go(); level = l; music(true);
    const ready = prepare(l); tale(l, phase);
    if (action(l) && part === 'road') void ready.then((ok) => { if (ok && live()) setTimeout(() => { if (live()) warm(l).catch(console.error); }, 300); });
  }
  /** The card before a fight. `stay`: he comes from the part before and stands in his place. */
  function tale(l: Level, phase: number, stay = false) {
    if (action(l) && part === 'road') return rcard({
      at: 'story', mode: mode === 'mouse' ? 'keys' : mode, hand: hand(), go: () => void play(l, phase), back: () => (mode === 'demo' ? title() : map()), auto: mode === 'demo' ? 8000 : mode === 'camera' ? 16000 : undefined,
      ...(loadProgress().road && { skip: toGuards }),
    });
    if (action(l) && part === 'guards') return gcard({
      at: 'story', mode: mode === 'mouse' ? 'keys' : mode, hand: hand(), go: () => void play(l, phase, stay), back: () => (mode === 'demo' ? title() : map()), auto: mode === 'demo' ? 8000 : mode === 'camera' ? 16000 : undefined,
      ...(loadProgress().guards && { boss: () => { part = 'boss'; void play(l); } }),
    });
    if (action(l) && part === 'way') return tcard({ at: 'story', mode: mode === 'mouse' ? 'keys' : mode, hand: hand(), go: () => void play(l, phase), back: () => (mode === 'demo' ? title() : map()), auto: mode === 'demo' ? 8000 : mode === 'camera' ? 16000 : undefined });
    if (action(l)) return card({ at: 'story', mode: mode === 'mouse' ? 'keys' : mode, hand: hand(), go: () => void play(l, phase), back: () => (mode === 'demo' ? title() : map()), auto: mode === 'demo' ? 8000 : mode === 'camera' ? 16000 : undefined });
    show({ at: 'story', level: l, mode, hand: hand(), ...(mode === 'mouse' && { setHand }), go: () => void play(l, phase), back: () => (mode === 'demo' ? title() : map()), auto: mode === 'demo' ? 8000 : mode === 'camera' ? 16000 : undefined });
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
    if (c.ready) enter(); else await colours(false);
  }
  /** The camera stops a fight in the middle: afterwards the same level goes on from its checkpoint. */
  function keep() {
    const v = (onStage() ?? g).view; if (wanted) return;
    if (!v) { if (heading !== null) { wanted = level; from = heading; kept = true; } } // on the way into the fight
    else if (v.state !== 'won') { wanted = level; from = 'round' in v ? v.round : 'part' in v ? v.part : v.phase; arena = part === 'road' && (v as RoadView).at === 'fight'; kept = true; }
    else if ('round' in v || 'part' in v) { wanted = level; from = 0; part = part === 'road' ? 'guards' : 'boss'; kept = true; } // this part is behind him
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
    if (ok || (c.ready && wanted)) enter(); else if (c.ready) map(); else title();
  }

  // ───────────────────────── the fight
  async function play(l: Level, phase = 0, stay = false) {
    const live = go(); level = l; heading = phase;
    let shown = false;
    const wait = setTimeout(() => {
      if (!live()) return;
      shown = true; show({ at: 'message', title: say('Pregătim arena…', 'Getting the arena ready…'), bar: true, back: mode === 'demo' ? title : map });
    }, 250);
    hide();
    const first = action(l) && part === 'road', tell = (k: number) => { if (shown && live()) screens.progress(k); };
    const ok = await prepare(l, first ? (k) => tell(k * 0.6) : tell);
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
    const way = part === 'way' ? titanGame() : null, duels = part === 'guards' ? guardsGame() : null, run = part === 'road' ? roadGame() : null, c = mode === 'camera' ? cam : null, name = q.get('skill') ?? '';
    const skill = { good: GOOD, kid: KID, clumsy: CLUMSY }[name] ?? GOOD, seed = q.has('seed') ? Number(q.get('seed')) : undefined;
    if (c && !(stay && placed && c.stance.done) && !(await place(c, live))) { if (live()) map(); return; }
    if (!live()) return;
    const input = c ?? (mode !== 'demo' ? new KeysInput() : run ? new RoadBot({ seed: seed ?? 4, skill: { good: ROAD_GOOD, kid: ROAD_KID, clumsy: ROAD_SLOW }[name] ?? ROAD_GOOD }) as unknown as ActInput : duels ? new GuardsBot({ seed: seed ?? 4, skill: { good: GUARDS_GOOD, kid: GUARDS_KID, clumsy: GUARDS_CLUMSY }[name] ?? GUARDS_GOOD }) as unknown as ActInput : way ? new TitanBot({ seed: seed ?? 4, skill: { good: TITAN_GOOD, kid: TITAN_KID, clumsy: TITAN_CLUMSY }[name] ?? TITAN_GOOD }) : new ActBot({ seed: seed ?? 4, skill }));
    if (!c) { await input.start(); if (!live()) return input.stop(); stopInput = () => input.stop(); }
    // The scorpion's game is made here (sound and light, a sixth of a second), its models only behind the card at the end of the duels.
    const o = { input, hand: hand(), seed: seed ?? (mode === 'demo' ? 4 : undefined), camera: c ?? undefined }, at = Math.min(2, phase) as 0 | 1 | 2;
    g.audio.setMusic(null);
    if (run) { const body = q.has('body') || (mode === 'demo' && (name === 'kid' || name === 'clumsy')); run.audio.muted = g.audio.muted; run.begin({ ...o, part: at, arena, body }); arena = false; }
    else if (duels) { actGame(); duels.audio.muted = g.audio.muted; duels.begin({ ...o, round: Math.min(3, phase) as Round, body: q.has('body') }); }
    else if (way) { way.audio.muted = g.audio.muted; way.begin({ ...o, part: at }); }
    else { const a = actGame(); a.audio.muted = g.audio.muted; a.begin({ ...o, level: l, phase: at }); }
    if (mode === 'demo') barFor(l);
    screens.onIdleEsc = pause;
    if (document.hidden) pause();
  }
  let placed = false, placing = false;
  /** The outline: head to knees in the picture, standing still. False: back. */
  async function place(c: ActCamera, live: () => boolean) {
    const a = onStage() ?? actGame(); a.covered = placing = true; c.stand();
    const v = stanceView(root, c, { hand: hand(), quick: placed }), idle = screens.onIdleEsc;
    stopInput = screens.onIdleEsc = v.back;
    const ok = await v.done;
    placing = false;
    if (!live()) return false;                                  // somebody else has the stage now
    a.covered = false; stopInput = null; screens.onIdleEsc = idle; placed ||= ok;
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

  function ended(how: 'won' | 'lost', v: ActView) {
    const auto = mode === 'demo' ? 9000 : mode === 'camera' ? 16000 : undefined, l = level, n = after(l);
    if (how === 'lost') return card({ at: 'lost', phase: v.phase, auto, map, again: () => { hide(); act!.retry(); } });
    card({ at: 'won', stats: v.stats, next: n && (() => story(n)), again: () => void play(l), map, auto });
  }
  /** The end of the way over the giant: the scorpion jumps out of its head, without another card in between. */
  function arrived(how: 'won' | 'lost', v: TitanView) {
    const auto = mode === 'demo' ? 7000 : mode === 'camera' ? 12000 : undefined, l = level;
    if (how === 'lost') return tcard({ at: 'lost', part: v.part, auto, map, again: () => { hide(); titan!.retry(); } });
    tcard({ at: 'won', stats: v.stats, next: scorpion, again: () => void play(l), map, auto });
  }

  /** The end of the road: the light of the gate fills the picture, behind it the guards take the stage; it melts away over their arena, then comes their story card. */
  function reached(how: 'won' | 'lost', v: RoadView) {
    const auto = mode === 'demo' ? 7000 : mode === 'camera' ? 12000 : undefined, mine = job;
    if (how === 'lost') return rcard({ at: 'lost', part: v.part, auto, map, again: () => { hide(); road!.retry(); } });
    if (v.at !== 'gate') return toGuards();
    const at = { x: innerWidth / 2, y: innerHeight * 0.45, shown: false }; road!.stage.screen(GATE.set(0, 2.4, v.end), at); if (!at.shown) { at.x = innerWidth / 2; at.y = innerHeight * 0.45; }
    void light.grow(at).then(async () => {
      if (mine !== job) return;
      const live = go(), l = level; part = 'guards'; arena = false;
      if (!await prepare(l) || !live()) return;
      void light.melt(); music(true);
      setTimeout(() => { if (live()) tale(l, 0, true); }, 1700);  // first he sees where he has come to
    }).catch(console.error).finally(() => void light.melt());
  }

  /** The end of the duels with the guards. While he reads the card the scorpion is built behind it: a picture may come late there, never in a fight. */
  function passed(how: 'won' | 'lost', v: GuardsView) {
    const auto = mode === 'demo' ? 8000 : mode === 'camera' ? 14000 : undefined, l = level;
    if (how === 'lost') return gcard({ at: 'lost', round: v.round, auto, map, again: () => { hide(); guards!.retry(); } });
    gcard({ at: 'won', stats: v.stats, next: scorpion, again: () => void play(l), map, auto });
    const mine = job; setTimeout(() => { if (mine === job) actGame().preload({ rewards: rewards(l), hand: hand() }); }, 700);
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
