/**
 * The beautiful version of the road to the guards (docs/DRUM.md, docs/concept/drum). Contracts between its parts; nobody changes them alone.
 * The plain prototype lives frozen in src/drum/simplu with its own rules; world, places and time are those of types.ts, the rules are sim.ts.
 * Colours: light blue #8FF4FF = the player's and freed light; captive light = pale violet-white; gold #FFC02C = coming at you, only while there is danger; red only hearts and cape.
 * Every `update` gets t = v.time (bent by slow motion) and dt = real seconds of the picture (0 while paused; it runs on through a hit-stop).
 */
import type { Camera, Color, Object3D, Vector3 } from 'three';
import type { GuardsHeroRig } from '../garzi/look.ts';
import type { Ask, Part, Recruit, RoadEvent, RoadPicture, RoadView, Thing } from './types.ts';

/** The town: road, houses, lamps, the three mini-arenas with their watchers, the gate, sky, weather, all lights and the one shadow. src/drum-nou/art/town.ts, default export. */
export interface RoadTown {
  root: Object3D;
  /** Colour of the air, for background and fog of the scene. */
  haze: Color; fog: { near: number; far: number };
  /** Menu picture: everything is lit. */
  bright: boolean;
  /** Before every picture. Follows the hero without end; lamps and windows show v.lamps; the opening wave of darkness, the gate, the dawn are its own. */
  update(v: RoadView, camera: Camera, dt: number): void;
  onEvent(e: RoadEvent, v: RoadView): void;
  /** World position of the light in lamp `index` of v.lamps; false when it is not built now. */
  bulb(index: number, out: Vector3): boolean;
  /** How far the gate is open, 0..1. */ readonly open: number;
  reset(): void;
}
export type MakeRoadTown = () => Promise<RoadTown>;

/** The robot insects, what they carry and what falls; lanterns and nets, also after the sword was there. src/drum-nou/art/things.ts, default export; one file for each in src/drum-nou/art/cast. NOT the comets to the lamps (view/fx). */
export interface RoadThings {
  root: Object3D;
  update(v: RoadView, t: number, dt: number, camera: Camera): void;
  onEvent(e: RoadEvent, v: RoadView): void;
  reset(): void;
}
export type MakeRoadThings = () => Promise<RoadThings>;

/** The flying thief with the stolen lantern. src/drum-nou/art/thief.ts, default export. */
export interface ThiefRig {
  root: Object3D;
  /** `t` null = he is not there now. He acts all moods himself, also between them: looks back, laughs, checks his lantern, flies into a lamp post, sits beside the road and waves at the end. */
  update(v: RoadView, thief: Thing | null, t: number, dt: number): void;
  /** World positions after update(). */
  point(what: 'head' | 'lantern' | 'body', out: Vector3): Vector3;
  onEvent(e: RoadEvent, v: RoadView): void;
  reset(): void;
}
export type MakeThief = () => Promise<ThiefRig>;

/** A recruit: one rig for one kind; src/drum-nou/art/{recruit-lance,recruit-bow,recruit-hammer}.ts, default export. The two lancers of the second arena come one after the other, never together. */
export interface RecruitRig {
  /** update() places it at g.x, g.z and turns it by g.yaw; the model faces +z at yaw 0. */
  root: Object3D;
  /** Top of the head when he stands, units (hero 1.65). */ readonly tall: number;
  /** 'weapon' = the point that hits, 'grip' = the hand on it. */
  point(what: 'head' | 'chest' | 'weapon' | 'grip', out: Vector3): Vector3;
  /** All acts and blows incl. jumping down from the wall ('enter') and flying back over it ('beaten'), armour that bursts, white flash when hit. */
  update(v: RoadView, g: Recruit, t: number, dt: number): void;
  reset(): void;
}
export type MakeRecruit = () => Promise<RecruitRig>;

/** The hero: the one of the guards, with running, jumping, squatting, stumbling and slashing on the run. src/drum-nou/art/hero.ts, default export. */
export interface RoadHeroRig extends Omit<GuardsHeroRig, 'update'> { update(v: RoadView, t: number, dt: number): void }
export type MakeRoadHero = () => Promise<RoadHeroRig>;

/** src/drum-nou/view/stage.ts: `export class RoadShow implements RoadShowing`, constructor(canvas | WebGLRenderer of the other games). World, camera, effects; no words, no noises. */
export interface RoadShowing extends Omit<RoadPicture, 'unlock'> {
  load(o: { rewards: string[]; hand: 'left' | 'right'; onProgress?: (share: number) => void }): Promise<void>;
  /** With a borrowed renderer: takes it over / gives it back exactly as it was. */ wake(): void; sleep(): void;
  /** Moves the picture to the right to leave room for a card. */ aside(on: boolean): void;
  /** World point -> css px. */ screen(p: Vector3, out: { x: number; y: number; shown: boolean }): void;
  /** css px, for the interface: the hero's shoulder; the head of who speaks now (thief or focused recruit). */
  readonly spots: { hero: { x: number; y: number }; speaker: { x: number; y: number; shown: boolean } };
  readonly cost: { calls: number; triangles: number; gpu: number | null }; dispose(): void;
}

/** src/drum-nou/ui/hud.ts: `export class RoadHud implements RoadHudding`, constructor(root, { onPause }). Hearts only in an arena; the sword that fills with light; the big word; speech bubble; titles; pause. */
export interface RoadHudding {
  hand: 'left' | 'right'; show(on: boolean): void; onEvent(e: RoadEvent, v: RoadView): void;
  update(v: RoadView, spots: RoadShowing['spots'], dt: number): void; reset(): void; dispose(): void;
}
/** src/drum-nou/ui/cards.ts: `export class RoadCards implements RoadCarding`, constructor(root). One card at a time; Enter takes the golden button; `auto` ms = it takes itself. */
export type RoadCard =
  | { at: 'story'; mode: 'keys' | 'camera' | 'demo'; hand: 'left' | 'right'; go: () => void; back: () => void; /** straight to the guards; offered once the road was finished before */ skip?: () => void; auto?: number }
  | { at: 'pause'; go: () => void; again: () => void; map: () => void; skip?: () => void }
  | { at: 'lost'; part: Part; again: () => void; map: () => void; auto?: number }
  | { at: 'won'; stats: RoadView['stats']; next: () => void; again: () => void; map: () => void; auto?: number };
export interface RoadCarding { show(c: RoadCard): void; hide(): void; readonly current: RoadCard['at'] | null }
/** src/drum-nou/ui/text.ts: `WORDS: Record<Ask, Text>`, `PARTS`, all other texts. */
export type RoadWords = Record<Ask, { ro: string; en: string }>;

/** src/drum-nou/view/audio.ts: `export class RoadAudio implements RoadSounding`: music of its own, which grows with the light, and all noises; synthesised, no files, no voices. */
export interface RoadSounding {
  unlock(): void; muted: boolean; /** records what is heard */ tap(): MediaStream; readonly live: number;
  onEvent(e: RoadEvent, v: RoadView): void; update(v: RoadView, dt: number): void; setMusic(what: 'road' | null): void; dispose(): void;
}
/** src/drum-nou/road.ts: `export class RoadGame`, sibling of GuardsGame (src/garzi/guards.ts), same public members: prepare, sleep, aside, begin({ input, hand, part?, arena?, only?, seed?, body?, camera? }), pause, resume, retry, quit, onEnd, onPause, onSay, onHush, onSilent, view, events, frames, awake, covered, info. */
