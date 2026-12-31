/**
 * The beautiful version of the guards (docs/GARZI.md, docs/concept/garzi). Contracts between its parts; nobody changes them alone.
 * The plain prototype (stage.ts, figures.ts, effects.ts, sounds.ts) stays playable and untouched; world, angles and time are those of types.ts.
 * Colours: light blue #8FF4FF = the player's; gold #FFC02C = coming at you, only while there is danger; red only hearts and cape.
 */
import type { Camera, Color, Object3D, Vector3 } from 'three';
import type { GuardsEvent, GuardsPicture, GuardsView, GuardView, Kind } from './types.ts';

/** Names on the screen, Romanian / English. */
export const NAMES: Record<Kind, { ro: string; en: string }> = {
  lance: { ro: 'Felinarul', en: 'The Lantern' }, hammer: { ro: 'Cărăbușul', en: 'The Beetle' }, bow: { ro: 'Greierele', en: 'The Cricket' },
};
/** Height of the top of the helmet when he stands, units (hero 1.65). */
export const TALL: Record<Kind, number> = { lance: 3.0, hammer: 3.0, bow: 2.7 };

export interface GuardRig {
  /** update() places it at g.x, g.z and turns it by g.yaw. The model faces +z at yaw 0. */
  root: Object3D;
  /** World positions after update(). 'weapon' = the point that hits (tip of the lance, face of the hammer, arrow on the string); 'grip' = the hand on it. */
  point(what: 'head' | 'chest' | 'weapon' | 'grip', out: Vector3): Vector3;
  /** Everything he does himself: poses of all acts and blows, eye, plates that fly off when g.plates falls, white flash when hit. t = v.time, dt = seconds of the picture (runs on in a hit-stop). */
  update(v: GuardsView, g: GuardView, t: number, dt: number): void;
  /** Whole again, for a new round or a retry. */
  reset(): void;
}
/** src/garzi/art/{lance,hammer,bow}.ts, default export. */
export type MakeGuard = () => Promise<GuardRig>;

/** The living face of the Lantern, src/garzi/art/flame.ts: `export function makeFlame(): Flame`. It stands on the floor of the lantern: origin at the middle of its foot, up +y, face to +z, at power 1 about 0.36 wide and 0.52 high; always inside a cylinder of radius 0.24 and height 0.66. */
export type Mood = 'proud' | 'furious' | 'shocked' | 'dizzy' | 'laugh' | 'tired' | 'out';
export interface Flame {
  root: Object3D;
  /** Colour of his light now, for the glass and the light he throws; brightness 0..1.4 is in `power`. */
  readonly light: Color; readonly power: number;
  /** Every frame. mood blends by itself; power 0..1.4 height and brightness wanted; look -1..1 where the eyes go; lean = sideways bend from the motion of the head, units; talk 0..1 opens the mouth; danger 0..1 turns the light orange to gold; flash 0..1 white of a hit. */
  update(o: { mood: Mood; power: number; lookX: number; lookY: number; leanX: number; leanZ: number; talk: number; danger: number; flash: number }, dt: number): void;
  reset(): void;
}

export interface GuardsHeroRig {
  root: Object3D;
  /** World positions after update(). */
  hilt: Vector3; tip: Vector3; /** middle of the shield */ guard: Vector3; chest: Vector3;
  wear(rewards: string[]): void; hand(h: 'left' | 'right'): void;
  update(v: GuardsView, t: number, dt: number): void;
}
/** src/garzi/art/hero.ts, default export. */
export type MakeGuardsHero = () => Promise<GuardsHeroRig>;

export interface GuardsArena {
  /** Floor at y = 0, gates, sky, lights with the one shadow, everything around. */
  root: Object3D;
  /** Before every picture. It follows the fight wherever it goes, and changes with the round. */
  update(v: GuardsView, camera: Camera, dt: number): void;
  onEvent(e: GuardsEvent, v: GuardsView): void;
  reset(): void;
}
/** src/garzi/art/arena.ts, default export. */
export type MakeGuardsArena = () => Promise<GuardsArena>;

/** src/garzi/view/stage.ts: `export class GuardsShow implements GuardsShowing`, constructor(canvas). World, camera, effects, no words, no noises. */
export interface GuardsShowing extends Omit<GuardsPicture, 'unlock'> {
  load(o: { rewards: string[]; hand: 'left' | 'right'; onProgress?: (share: number) => void }): Promise<void>;
  /** Moves the picture to the right to leave room for a card. */
  aside(on: boolean): void;
  /** World point -> css px, for marks and words. */
  screen(p: Vector3, out: { x: number; y: number; shown: boolean }): void;
  /** Where the hero's shoulder and the focused guard's head are now, css px, for the interface. */
  spots: { hero: { x: number; y: number }; guard: { x: number; y: number } };
  readonly cost: { calls: number; triangles: number }; dispose(): void;
}
/** src/garzi/ui/hud.ts: `export class GuardsHud implements GuardsHudding`, constructor(root, { onPause }). */
export interface GuardsHudding {
  show(on: boolean): void; onEvent(e: GuardsEvent, v: GuardsView): void;
  update(v: GuardsView, spots: GuardsShowing['spots'], dt: number): void; reset(): void; dispose(): void;
}
/** src/garzi/ui/cards.ts: `export class GuardsCards implements GuardsCarding`, constructor(root). One card at a time; Enter takes the golden button; `auto` ms = it takes itself. */
export type GuardsCard =
  | { at: 'story'; mode: 'keys' | 'camera' | 'demo'; hand: 'left' | 'right'; go: () => void; back: () => void; auto?: number }
  | { at: 'pause'; go: () => void; again: () => void; map: () => void }
  | { at: 'lost'; round: 0 | 1 | 2 | 3; again: () => void; map: () => void; auto?: number }
  | { at: 'won'; stats: GuardsView['stats']; next: () => void; again: () => void; map: () => void; auto?: number };
export interface GuardsCarding { show(c: GuardsCard): void; hide(): void; readonly current: GuardsCard['at'] | null }
/** src/garzi/view/audio.ts: `export class GuardsAudio implements GuardsSounding`: music of its own and all noises; synthesised, no files. */
export interface GuardsSounding {
  unlock(): void; muted: boolean; /** records what is heard */ tap(): MediaStream; readonly live: number;
  onEvent(e: GuardsEvent, v: GuardsView): void; update(v: GuardsView, dt: number): void; setMusic(what: 'guards' | null): void; dispose(): void;
}
