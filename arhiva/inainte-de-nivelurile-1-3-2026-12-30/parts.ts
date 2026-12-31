/**
 * The parts of the action levels (4 and 5), each described once: its cards, its game, its bot, where it goes on after an interruption and what follows its end.
 * The page (main.ts) plays them one after another along a ROUTE and knows nothing else about them. A new part = one more entry here and its place in a route;
 * its game extends src/comun/part-game.ts.
 */
import { Vector3, type WebGLRenderer } from 'three';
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

export type PartId = 'road' | 'guards' | 'way' | 'boss' | 'bridge' | 'sun' | 'ball';
/** One after another. `usual` and `titan` belong to level 4 (`titan`: by link only, the way over the giant instead of road and guards), `dragon` to level 5 (`ball`: by link only, its older game of ball). */
export const ROUTES: Record<'usual' | 'titan' | 'dragon' | 'ball', readonly PartId[]> = { usual: ['road', 'guards', 'boss'], titan: ['way', 'boss'], dragon: ['bridge', 'sun'], ball: ['ball'] };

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
  begin(game: AnyPart, o: Start): void;
  ended(how: How, view: unknown, game: AnyPart, page: Page): void;
  checkpoint(view: unknown): { phase: number; arena?: boolean };
}

const GATE = new Vector3(), third = (phase: number) => Math.min(2, phase) as 0 | 1 | 2;

/** The cards are put on the page at once (their order is the order in which they lie there), the games only when they are needed. */
export function levelParts(root: HTMLElement): Record<PartId, LevelPart> {
  const boss = new ActCards(root), way = new TitanCards(root), guards = new GuardsCards(root), road = new RoadCards(root), ball = new SunCards(root), bridge = new PodCards(root), sun = new SolarCards(root);
  return {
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
