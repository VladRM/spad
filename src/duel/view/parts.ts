/** What the pieces of the picture ask of each other. stage.ts puts them together. */
import type { Group, PerspectiveCamera, Vector3 } from 'three';
import type { Act, DuelEvent, DuelView } from '../types.ts';

/** Where things are now, world units; written by the dragon and the hero every picture, read by fire, camera and hud. */
export interface Spots { mouth: Vector3; /** direction of the open mouth */ aim: Vector3; head: Vector3; chest: Vector3; claw: Vector3; tail: Vector3; /** the plate that stands open */ plate: Vector3; hero: Vector3; hilt: Vector3; tip: Vector3; /** middle of the shield */ guard: Vector3 }
/** view/places.ts: `export async function makePlaces(): Promise<Places>`: floor, rails, city, clouds, sky, all lights and shadows of the three places. */
export interface Places {
  root: Group;
  /** Shows this place at once. */ show(act: Act): void;
  update(v: DuelView, camera: PerspectiveCamera, t: number, dt: number): void;
  /** Warm light of something burning, on floor and rails; asked again for every picture in which it burns. Several at once. */ glow(at: Vector3, power: number, radius: number): void;
  onEvent(e: DuelEvent, v: DuelView): void;
  warm(): void;
}
/** fx/fire.ts: `export class DuelFire implements Fire`: jet, wave, shield, fire on the sword, thrown fire. */
export interface Fire { root: Group; update(v: DuelView, s: Spots, camera: PerspectiveCamera, t: number, dt: number, glow: Places['glow']): void; onEvent(e: DuelEvent, v: DuelView, s: Spots): void; reset(): void; warm(): void }
