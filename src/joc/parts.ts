/**
 * The parts of the levels, each described once: its cards, its game, its bot, where it goes on after an interruption and what follows its end.
 * The page (main.ts) plays them one after another along a ROUTE and knows nothing else about them. A new part = one more entry here and its place in a route;
 * its game extends src/comun/part-game.ts.
 */
import { Vector3, type WebGLRenderer } from 'three';
import { AtelierBot, GOOD as CUT_GOOD, KID as CUT_KID, SLOW as CUT_SLOW } from '../atelier/bot.ts';
import { AtelierGame } from '../atelier/game.ts';
import type { AtelierView } from '../atelier/types.ts';
import { AtelierCards } from '../atelier/ui/cards.ts';
import { CascadeBot, GOOD as CLIMB_GOOD, KID as CLIMB_KID, SLOW as CLIMB_SLOW } from '../cascada/bot.ts';
import { CascadeGame } from '../cascada/game.ts';
import { StrokeInput } from '../cascada/input.ts';
import type { CascadeView } from '../cascada/types.ts';
import { CascadeCards } from '../cascada/ui/cards.ts';
import { DanceBot, GOOD as DANCE_GOOD, KID as DANCE_KID, SLOW as DANCE_SLOW } from '../dans/bot.ts';
import { DanceGamePart } from '../dans/game.ts';
import type { DanceView } from '../dans/types.ts';
import { DanceCards } from '../dans/ui/cards.ts';
import { DummyBot, GOOD as WILD_GOOD, KID as WILD_KID, SLOW as WILD_SLOW } from '../manechin/bot.ts';
import { DummyGame } from '../manechin/game.ts';
import type { DummyView } from '../manechin/types.ts';
import { DummyCards } from '../manechin/ui/cards.ts';
import { GOOD as SLIDE_GOOD, KID as SLIDE_KID, SlideBot, SLOW as SLIDE_SLOW } from '../tobogan/bot.ts';
import { SlideGame } from '../tobogan/game.ts';
import type { SlideView } from '../tobogan/types.ts';
import { SlideCards } from '../tobogan/ui/cards.ts';
import { BeetleBot, GOOD as RAM_GOOD, KID as RAM_KID, SLOW as RAM_SLOW } from '../carabus/bot.ts';
import { BeetleGame } from '../carabus/game.ts';
import type { BeetleView } from '../carabus/types.ts';
import { BeetleCards } from '../carabus/ui/cards.ts';
import { DawnBot, GOOD as DAWN_GOOD, KID as DAWN_KID, SLOW as DAWN_SLOW } from '../zori/bot.ts';
import { DawnGame } from '../zori/game.ts';
import type { DawnView } from '../zori/types.ts';
import { DawnCards } from '../zori/ui/cards.ts';
import { BridgeBot, GOOD as STONE_GOOD, KID as STONE_KID, SLOW as STONE_SLOW } from '../punte/bot.ts';
import { BridgeGame } from '../punte/game.ts';
import type { BridgeView } from '../punte/types.ts';
import { BridgeCards } from '../punte/ui/cards.ts';
import { ActGame } from '../act/act.ts';
import { ActBot, CLUMSY, GOOD, KID } from '../act/sim/bot.ts';
import { ActCards, type ActMode } from '../act/ui/cards.ts';
import type { ActView } from '../act/types.ts';
import type { ActCamera } from '../comun/input/camera.ts';
import type { ActInput } from '../comun/input/types.ts';
import type { PartGame } from '../comun/part-game.ts';
import { loadProgress } from '../comun/progress.ts';
import { CLUMSY as SUN_CLUMSY, GOOD as SUN_GOOD, KID as SUN_KID, SunBot } from '../dragon/bot.ts';
import { SunBallGame } from '../dragon/game.ts';
import type { SunGameView } from '../dragon/types.ts';
import { SunCards } from '../dragon/ui/cards.ts';
import { GOOD as ROAD_GOOD, KID as ROAD_KID, RoadBot, SLOW as ROAD_SLOW } from '../drum-nou/bot.ts';
import { RoadGame } from '../drum-nou/road.ts';
import type { RoadView } from '../drum-nou/types.ts';
import { RoadCards } from '../drum-nou/ui/cards.ts';
import { CLUMSY as GUARDS_CLUMSY, GOOD as GUARDS_GOOD, GuardsBot, KID as GUARDS_KID } from '../garzi/bot.ts';
import { GuardsGame, type Round } from '../garzi/guards.ts';
import type { GuardsView } from '../garzi/types.ts';
import { GuardsCards } from '../garzi/ui/cards.ts';
import { CLUMSY as TITAN_CLUMSY, GOOD as TITAN_GOOD, KID as TITAN_KID, TitanBot } from '../titan/sim/bot.ts';
import { TitanGame } from '../titan/titan.ts';
import type { TitanView } from '../titan/types.ts';
import { TitanCards } from '../titan/ui/cards.ts';
import { GOOD as POD_GOOD, KID as POD_KID, RoadBot as PodBot, SLOW as POD_SLOW } from '../pod/bot.ts';
import { RoadGame as PodGame } from '../pod/game.ts';
import type { RoadView as PodView } from '../pod/types.ts';
import { RoadCards as PodCards } from '../pod/ui/cards.ts';
import { SolarGame } from '../solar/game.ts';
import { ActBot as SolarBot, GOOD as SOLAR_GOOD, KID as SOLAR_KID } from '../solar/sim/bot.ts';
import type { SolarView } from '../solar/types.ts';
import { SolarCards } from '../solar/ui/cards.ts';
import type { Hand, Level, Text } from './types.ts';

export type PartId = 'wild' | 'slide' | 'stone' | 'ram' | 'dawn' | 'build' | 'climb' | 'dance' | 'road' | 'guards' | 'way' | 'boss' | 'bridge' | 'sun' | 'ball';
/** One after another. `dummy`, `crab` and `beetle` are the levels 1 to 3, of one part each (`dummyOld`, `crabOld`, `beetleOld`: by link only, the workshop where he cuts crystals, the waterfall he climbs, the dance). `usual` and `titan` belong to level 4 (`titan`: by link only, the way over the giant instead of road and guards), `dragon` to level 5 (`ball`: by link only, its older game of ball). */
export const ROUTES: Record<'dummy' | 'dummyOld' | 'crab' | 'crabOld' | 'beetle' | 'beetleOld' | 'usual' | 'titan' | 'dragon' | 'dragonOld' | 'ball', readonly PartId[]> = { dummy: ['wild'], dummyOld: ['build'], crab: ['slide'], crabOld: ['climb'], beetle: ['stone', 'ram'], beetleOld: ['dance'], usual: ['road', 'guards', 'boss'], titan: ['way', 'boss'], dragon: ['bridge', 'dawn'], dragonOld: ['bridge', 'sun'], ball: ['ball'] };

/** The page holds any of them; each entry below knows its own. */
export type AnyPart = PartGame<any>;
type How = 'won' | 'lost';
type Do = () => void;

/** What an entry may ask of the page. */
export interface Page {
  hide: Do; map: Do;
  /** This part from its beginning. */ again: Do;
  /** To the next part, as after a victory. */ onward: Do;
  /** To the next part from the story card, before this one was played. */ skip: Do;
  /** To the next part through the light that grows from this point of the picture (css px). */ through(at: { x: number; y: number }): void;
  /** The story of the next level; null after the last one. */ leave(): Do | null;
  /** ms after which a card takes its golden button by itself: nobody is at the keyboard. */ auto(demo: number, camera: number): number | undefined;
}
export interface Start {
  input: ActInput; hand: Hand; seed?: number; camera?: ActCamera; level: Level; /** the checkpoint it begins from; 0 = its beginning */ phase: number;
  /** road: in the mini-arena of that stretch */ arena: boolean; /** ?body: the slower tempo */ body: boolean; /** ?skill, only when the bot plays */ skill: string | null;
}
export interface LevelPart {
  /** Its name in the bar of the demo; without: the one of the level. */
  readonly name?: Text;
  /** How one comes into it from the part before: over its story card, or straight into the fight. */
  readonly enters: 'card' | 'fight';
  /** When the part after it is built. `early`: already behind the story card and before he starts, for there is no card at the end. `late`: behind the card at the end. */
  readonly warms?: 'early' | 'late';
  readonly cards: { hide(): void; readonly current: string | null };
  build(root: HTMLElement, renderer: WebGLRenderer): AnyPart;
  story(c: { mode: ActMode; hand: Hand; go: Do; back: Do; auto?: number }, page: Page): void;
  /** `body`: he moves as slowly as in front of the camera (?body). */
  bot(skill: string, seed: number, body: boolean): ActInput;
  /** Keyboard and mouse, when this part reads them in its own way; without: KeysInput. */
  keys?(): ActInput;
  begin(game: AnyPart, o: Start): void;
  ended(how: How, view: unknown, game: AnyPart, page: Page): void;
  checkpoint(view: unknown): { phase: number; arena?: boolean };
}

const GATE = new Vector3(), third = (phase: number) => Math.min(2, phase) as 0 | 1 | 2;

/** The cards are put on the page at once (their order is the order in which they lie there), the games only when they are needed. */
export function levelParts(root: HTMLElement): Record<PartId, LevelPart> {
  const wild = new DummyCards(root), slide = new SlideCards(root), ram = new BeetleCards(root), dawn = new DawnCards(root), stone = new BridgeCards(root), build = new AtelierCards(root), climb = new CascadeCards(root), dance = new DanceCards(root);
  const boss = new ActCards(root), way = new TitanCards(root), guards = new GuardsCards(root), road = new RoadCards(root), ball = new SunCards(root), bridge = new PodCards(root), sun = new SolarCards(root);
  return {
    /** Levels 1 to 3: one part each, with its own story, checkpoints 0..2 and end. */
    wild: {
      enters: 'card', cards: wild,
      build: (r, renderer) => new DummyGame(r, renderer),
      story(c) { wild.show({ at: 'story', ...c }); },
      bot: (skill, seed, body) => new DummyBot({ seed, body, skill: { good: WILD_GOOD, kid: WILD_KID, clumsy: WILD_SLOW }[skill] ?? WILD_GOOD }),
      begin(game: DummyGame, { phase, arena: _a, skill: _s, ...o }) { game.begin({ ...o, part: third(phase) }); },
      ended(how, v: DummyView, game: DummyGame, page) {
        const auto = page.auto(9000, 16000);
        if (how === 'lost') wild.show({ at: 'lost', auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else wild.show({ at: 'won', stats: v.stats, next: page.leave() ?? page.map, again: page.again, map: page.map, auto });
      },
      checkpoint: (v: DummyView) => ({ phase: v.part }),
    },
    slide: {
      enters: 'card', cards: slide,
      build: (r, renderer) => new SlideGame(r, renderer),
      story(c) { slide.show({ at: 'story', ...c }); },
      bot: (skill, seed, body) => new SlideBot({ seed, body, skill: { good: SLIDE_GOOD, kid: SLIDE_KID, clumsy: SLIDE_SLOW }[skill] ?? SLIDE_GOOD }),
      begin(game: SlideGame, { phase, arena: _a, skill: _s, ...o }) { game.begin({ ...o, part: third(phase) }); },
      ended(how, v: SlideView, game: SlideGame, page) {
        const auto = page.auto(9000, 16000);
        if (how === 'lost') slide.show({ at: 'lost', part: v.part, auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else slide.show({ at: 'won', stats: v.stats, next: page.leave() ?? page.map, again: page.again, map: page.map, auto });
      },
      checkpoint: (v: SlideView) => ({ phase: v.part }),
    },
    stone: {
      name: { ro: 'Podul vechi', en: 'The Old Bridge' }, enters: 'card', warms: 'early', cards: stone,
      build: (r, renderer) => new BridgeGame(r, renderer),
      story(c) { stone.show({ at: 'story', ...c }); },
      bot: (skill, seed, body) => new BridgeBot({ seed, body, skill: { good: STONE_GOOD, kid: STONE_KID, clumsy: STONE_SLOW }[skill] ?? STONE_GOOD }),
      begin(game: BridgeGame, { level: _, phase, arena: _a, skill: _s, ...o }) { game.begin({ ...o, part: third(phase), seam: true }); },
      /** His landing is the first picture of the fight. */
      ended(how, v: BridgeView, game: BridgeGame, page) {
        if (how === 'lost') return stone.show({ at: 'lost', part: v.part, auto: page.auto(7000, 12000), map: page.map, again: () => { page.hide(); game.retry(); } });
        page.onward();
      },
      checkpoint: (v: BridgeView) => ({ phase: v.part }),
    },
    ram: {
      enters: 'fight', cards: ram,
      build: (r, renderer) => new BeetleGame(r, renderer),
      story(c) { ram.show({ at: 'story', ...c }); },
      bot: (skill, seed, body) => new BeetleBot({ seed, body, skill: { good: RAM_GOOD, kid: RAM_KID, clumsy: RAM_SLOW }[skill] ?? RAM_GOOD }),
      begin(game: BeetleGame, { phase, arena: _a, skill: _s, ...o }) { game.begin({ ...o, part: third(phase) }); },
      ended(how, v: BeetleView, game: BeetleGame, page) {
        const auto = page.auto(9000, 16000);
        if (how === 'lost') ram.show({ at: 'lost', auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else ram.show({ at: 'won', stats: v.stats, next: page.leave() ?? page.map, again: page.again, map: page.map, auto });
      },
      checkpoint: (v: BeetleView) => ({ phase: v.round }),
    },
    build: {
      enters: 'card', cards: build,
      build: (r, renderer) => new AtelierGame(r, renderer),
      story(c) { build.show({ at: 'story', ...c }); },
      bot: (skill, seed, body) => new AtelierBot({ seed, body, skill: { good: CUT_GOOD, kid: CUT_KID, clumsy: CUT_SLOW }[skill] ?? CUT_GOOD }),
      begin(game: AtelierGame, { phase, arena: _a, skill: _s, ...o }) { game.begin({ ...o, part: third(phase) }); },
      ended(how, v: AtelierView, game: AtelierGame, page) {
        const auto = page.auto(9000, 16000);
        if (how === 'lost') build.show({ at: 'lost', auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else build.show({ at: 'won', stats: v.stats, next: page.leave() ?? page.map, again: page.again, map: page.map, auto });
      },
      checkpoint: (v: AtelierView) => ({ phase: v.part }),
    },
    climb: {
      enters: 'card', cards: climb,
      build: (r, renderer) => new CascadeGame(r, renderer),
      story(c) { climb.show({ at: 'story', ...c }); },
      bot: (skill, seed, body) => new CascadeBot({ seed, body, skill: { good: CLIMB_GOOD, kid: CLIMB_KID, clumsy: CLIMB_SLOW }[skill] ?? CLIMB_GOOD }),
      keys: () => new StrokeInput(),
      begin(game: CascadeGame, { phase, arena: _a, skill: _s, ...o }) { game.begin({ ...o, part: third(phase) }); },
      ended(how, v: CascadeView, game: CascadeGame, page) {
        const auto = page.auto(9000, 16000);
        if (how === 'lost') climb.show({ at: 'lost', part: v.part, auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else climb.show({ at: 'won', stats: v.stats, next: page.leave() ?? page.map, again: page.again, map: page.map, auto });
      },
      checkpoint: (v: CascadeView) => ({ phase: v.part }),
    },
    dance: {
      enters: 'card', cards: dance,
      build: (r, renderer) => new DanceGamePart(r, renderer),
      story(c) { dance.show({ at: 'story', ...c }); },
      bot: (skill, seed, body) => new DanceBot({ seed, body, skill: { good: DANCE_GOOD, kid: DANCE_KID, clumsy: DANCE_SLOW }[skill] ?? DANCE_GOOD }),
      begin(game: DanceGamePart, { phase, arena: _a, skill: _s, ...o }) { game.begin({ ...o, part: third(phase) }); },
      ended(how, v: DanceView, game: DanceGamePart, page) {
        const auto = page.auto(9000, 16000);
        if (how === 'lost') dance.show({ at: 'lost', part: v.part, auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else dance.show({ at: 'won', stats: v.stats, next: page.leave() ?? page.map, again: page.again, map: page.map, auto });
      },
      checkpoint: (v: DanceView) => ({ phase: v.part }),
    },
    road: {
      name: { ro: 'Drumul spre gărzi', en: 'The Road to the Guards' }, enters: 'card', warms: 'early', cards: road,
      build: (r, renderer) => new RoadGame(r, renderer),
      story(c, page) { road.show({ at: 'story', ...c, ...(loadProgress().road && { skip: page.skip }) }); },
      bot: (skill, seed) => new RoadBot({ seed, skill: { good: ROAD_GOOD, kid: ROAD_KID, clumsy: ROAD_SLOW }[skill] ?? ROAD_GOOD }),
      begin(game: RoadGame, { level: _, phase, skill, body, ...o }) { game.begin({ ...o, part: third(phase), body: body || skill === 'kid' || skill === 'clumsy' }); },
      /** The light of the gate fills the picture, behind it the guards take the stage. */
      ended(how, v: RoadView, game: RoadGame, page) {
        if (how === 'lost') return road.show({ at: 'lost', part: v.part, auto: page.auto(7000, 12000), map: page.map, again: () => { page.hide(); game.retry(); } });
        if (v.at !== 'gate') return page.onward();
        const at = { x: innerWidth / 2, y: innerHeight * 0.45, shown: false }; game.stage.screen(GATE.set(0, 2.4, v.end), at); if (!at.shown) { at.x = innerWidth / 2; at.y = innerHeight * 0.45; }
        page.through(at);
      },
      checkpoint: (v: RoadView) => ({ phase: v.part, arena: v.at === 'fight' }),
    },
    guards: {
      name: { ro: 'Gărzile Scorpionului', en: 'The Scorpion’s Guards' }, enters: 'card', warms: 'late', cards: guards,
      build: (r, renderer) => new GuardsGame(r, renderer),
      story(c, page) { guards.show({ at: 'story', ...c, ...(loadProgress().guards && { boss: page.skip }) }); },
      bot: (skill, seed) => new GuardsBot({ seed, skill: { good: GUARDS_GOOD, kid: GUARDS_KID, clumsy: GUARDS_CLUMSY }[skill] ?? GUARDS_GOOD }),
      begin(game: GuardsGame, { level: _, arena: _a, skill: _s, phase, ...o }) { game.begin({ ...o, round: Math.min(3, phase) as Round }); },
      ended(how, v: GuardsView, game: GuardsGame, page) {
        const auto = page.auto(8000, 14000);
        if (how === 'lost') guards.show({ at: 'lost', round: v.round, auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else guards.show({ at: 'won', stats: v.stats, next: page.onward, again: page.again, map: page.map, auto });
      },
      checkpoint: (v: GuardsView) => ({ phase: v.round }),
    },
    way: {
      name: { ro: 'Titanul furtunii', en: 'The Storm Titan' }, enters: 'card', cards: way,
      build: (r, renderer) => new TitanGame(r, renderer),
      story(c) { way.show({ at: 'story', ...c }); },
      bot: (skill, seed) => new TitanBot({ seed, skill: { good: TITAN_GOOD, kid: TITAN_KID, clumsy: TITAN_CLUMSY }[skill] ?? TITAN_GOOD }),
      begin(game: TitanGame, { input, hand, seed, camera, phase }) { game.begin({ input, hand, seed, camera, part: third(phase) }); },
      /** The scorpion jumps out of the giant's head, without another card in between. */
      ended(how, v: TitanView, game: TitanGame, page) {
        const auto = page.auto(7000, 12000);
        if (how === 'lost') way.show({ at: 'lost', part: v.part, auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else way.show({ at: 'won', stats: v.stats, next: page.onward, again: page.again, map: page.map, auto });
      },
      checkpoint: (v: TitanView) => ({ phase: v.part }),
    },
    boss: {
      enters: 'fight', cards: boss,
      build: (r, renderer) => new ActGame(r, renderer),
      story(c) { boss.show({ at: 'story', ...c }); },
      bot: (skill, seed) => new ActBot({ seed, skill: { good: GOOD, kid: KID, clumsy: CLUMSY }[skill] ?? GOOD }),
      begin(game: ActGame, { input, hand, seed, camera, level, phase }) { game.begin({ input, hand, seed, camera, level, phase: third(phase) }); },
      ended(how, v: ActView, game: ActGame, page) {
        const auto = page.auto(9000, 16000);
        if (how === 'lost') boss.show({ at: 'lost', phase: v.phase, auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else boss.show({ at: 'won', stats: v.stats, next: page.leave(), again: page.again, map: page.map, auto });
      },
      checkpoint: (v: ActView) => ({ phase: v.phase }),
    },
    bridge: {
      name: { ro: 'Drumul către dragon', en: 'The Road to the Dragon' }, enters: 'card', warms: 'early', cards: bridge,
      build: (r, renderer) => new PodGame(r, renderer),
      story(c, page) { bridge.show({ at: 'story', ...c, ...(loadProgress().bridge && { skip: page.skip }) }); },
      bot: (skill, seed) => new PodBot({ seed, skill: { good: POD_GOOD, kid: POD_KID, clumsy: POD_SLOW }[skill] ?? POD_GOOD }),
      begin(game: PodGame, { level: _, phase, skill, body, ...o }) { game.begin({ ...o, part: third(phase), body: body || skill === 'kid' || skill === 'clumsy' }); },
      /** The light of the gate fills the picture, behind it stands the dragon. */
      ended(how, v: PodView, game: PodGame, page) {
        if (how === 'lost') return bridge.show({ at: 'lost', part: v.part, auto: page.auto(7000, 12000), map: page.map, again: () => { page.hide(); game.retry(); } });
        if (v.at !== 'gate') return page.onward();
        const at = { x: innerWidth / 2, y: innerHeight * 0.45, shown: false }; game.stage.screen(GATE.set(0, 2.4, v.end), at); if (!at.shown) { at.x = innerWidth / 2; at.y = innerHeight * 0.45; }
        page.through(at);
      },
      checkpoint: (v: PodView) => ({ phase: v.part, arena: v.at === 'fight' }),
    },
    dawn: {
      enters: 'fight', cards: dawn,
      build: (r, renderer) => new DawnGame(r, renderer),
      story(c) { dawn.show({ at: 'story', ...c }); },
      bot: (skill, seed, body) => new DawnBot({ seed, body, skill: { good: DAWN_GOOD, kid: DAWN_KID, clumsy: DAWN_SLOW }[skill] ?? DAWN_GOOD }),
      begin(game: DawnGame, { phase, arena: _a, skill: _s, ...o }) { game.begin({ ...o, part: third(phase) }); },
      ended(how, v: DawnView, game: DawnGame, page) {
        const auto = page.auto(9000, 16000);
        if (how === 'lost') dawn.show({ at: 'lost', auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else dawn.show({ at: 'won', stats: v.stats, next: page.leave() ?? page.map, again: page.again, map: page.map, auto });
      },
      checkpoint: (v: DawnView) => ({ phase: v.part }),
    },
    sun: {
      enters: 'fight', cards: sun,
      build: (r, renderer) => new SolarGame(r, renderer),
      story(c) { sun.show({ at: 'story', ...c }); },
      bot: (skill, seed, body) => new SolarBot({ seed, camera: body, skill: { good: SOLAR_GOOD, kid: SOLAR_KID, clumsy: SOLAR_KID }[skill] ?? SOLAR_GOOD }),
      begin(game: SolarGame, { input, hand, seed, camera, level, phase }) { game.begin({ input, hand, seed, camera, level, phase: third(phase) }); },
      ended(how, v: SolarView, game: SolarGame, page) {
        const auto = page.auto(9000, 16000);
        if (how === 'lost') sun.show({ at: 'lost', phase: v.phase, auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else sun.show({ at: 'won', reward: true, stats: v.stats, next: page.leave(), again: page.again, map: page.map, auto });
      },
      checkpoint: (v: SolarView) => ({ phase: v.phase }),
    },
    /** The older game of level 5, a game of ball with the dragon (?minge=1). */
    ball: {
      enters: 'card', cards: ball,
      build: (r, renderer) => new SunBallGame(r, renderer),
      story(c) { ball.show({ at: 'story', ...c }); },
      bot: (skill, seed, body) => new SunBot({ seed, camera: body, skill: { good: SUN_GOOD, kid: SUN_KID, clumsy: SUN_CLUMSY }[skill] ?? SUN_GOOD }),
      begin(game: SunBallGame, { input, hand, seed, camera, level, phase, body }) { game.begin({ input, hand, seed, camera, level, body, phase: third(phase) }); },
      ended(how, v: SunGameView, game: SunBallGame, page) {
        const auto = page.auto(9000, 16000);
        if (how === 'lost') ball.show({ at: 'lost', phase: v.phase, auto, map: page.map, again: () => { page.hide(); game.retry(); } });
        else ball.show({ at: 'won', stats: v.stats, hand: game.hud.hand, again: page.again, map: page.map, auto });
      },
      checkpoint: (v: SunGameView) => ({ phase: v.phase }),
    },
  };
}
