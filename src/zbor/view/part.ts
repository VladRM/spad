/** What the parts of the picture of the flight share. The rules put the tube of free air round y = 0; the picture draws everything LIFT higher, so that no cloth, wing or spark ever meets a floor at 0 and the sea of clouds lies far below. */
import type { Object3D, PerspectiveCamera, Vector3 } from 'three';
import type { Sparks } from '../../comun/fx/sparks.ts';
import type { TownUniforms } from '../../pod/art/town-look.ts';
import type { FlightEvent, FlightView } from '../types.ts';

export const LIFT = 8;
/** +x is LEFT on the screen: a direction in degrees as seen there, written in the world. */
export const side = (degrees: number) => -Math.cos(degrees * Math.PI / 180), rise = (degrees: number) => Math.sin(degrees * Math.PI / 180);

export interface Air {
  readonly camera: PerspectiveCamera; /** light, sky and air of the city: every stone reads them */ readonly s: TownUniforms;
  /** seconds of the picture: they run on a little in slow motion, stand in a pause */ t: number;
  /** places in the picture (y already lifted), written by the hero before the others move */ readonly hero: { feet: Vector3; chest: Vector3; hilt: Vector3; tip: Vector3 };
  /** the great dragon: written by himself */ readonly dragon: { mouth: Vector3; chest: Vector3; head: Vector3; shown: boolean };
  /** the stolen sun: middle in the picture, radius; `on` 0..1: how far it shines through what hangs before it (the fall) */ readonly sun: { at: Vector3; r: number; on: number };
  /** chapter 2, from the camera: `turn` 0 he falls head first down the tower .. 1 he shoots up out of it (+z is then up); `out` 0..1 over its rim, back under an open level sky */ readonly way: { turn: number; out: number };
  /** flying points of light for everybody; the pool runs on `t` */ readonly sparks: Sparks;
  /** the light in the picture gives way to a great flash: 0 none .. 1; each part may ask, the strongest wins */ flash: number;
  /** a shove for the camera, 0..1 */ shake(k: number): void;
}
export interface Part { readonly root: Object3D; onEvent?(e: FlightEvent, v: FlightView, a: Air): void; /** dt: seconds of the picture, like `a.t` */ update(v: FlightView, a: Air, dt: number): void; reset(): void; /** while everything is made ready: show one of each */ warm?(on: boolean): void }
