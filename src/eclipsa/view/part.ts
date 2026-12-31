/** What the parts of the picture of the eclipse share. All places are in THE FRAME (art/plate.ts): x right, y up, z towards the eye, the plate at z = PLATE. */
import type { Object3D, PerspectiveCamera, Vector3 } from 'three';
import type { Sparks } from './sparks.ts';
import type { Lights } from '../art/light.ts';
import type { Staging } from '../art/staging.ts';
import type { EclipseEvent, EclipseView } from '../types.ts';

export interface Air {
  /** where the world stands: stances, looking up, broken rings (art/staging.ts) */ readonly stage: Staging;
  readonly camera: PerspectiveCamera; readonly lights: Lights; /** seconds of the picture: they run on a little in slow motion, stand in a pause */ t: number;
  /** written by the hero */ readonly hero: { feet: Vector3; chest: Vector3; hilt: Vector3; tip: Vector3 };
  /** written by the dragon; `eyes` 0..1 how far they are open, `patch(i)` = place of a piece of PATCHES on his skin */ readonly dragon: { mouth: Vector3; head: Vector3; chest: Vector3; eyeR: Vector3; eyeL: Vector3; eyes: number; shown: boolean; patch(i: number, o: Vector3): Vector3 };
  /** written by the tower: middle of the glass of a dish */ readonly dishes: { at: Vector3; id: number }[];
  /** written by the beam: its points in the frame, `n` of them; `k` strength */ readonly beam: { p: Vector3[]; n: number; k: number; end: Vector3 };
  /** flying points of light for everybody; the pool runs on `t` (one, burst, flakes). HUE of comun/fx/glsl.ts gives its colours */ readonly sparks: Sparks;
  /** the picture gives way to a great flash: 0..1 */ flash: number; /** a shove for the camera, 0..1 */ shake(k: number): void;
}
export interface Part { readonly root: Object3D; onEvent?(e: EclipseEvent, v: EclipseView, a: Air): void; /** dt: seconds of the picture, like `a.t` */ update(v: EclipseView, a: Air, dt: number): void; reset(): void; /** while everything is made ready: show one of each */ warm?(on: boolean): void }
