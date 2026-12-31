/** What the falling and the cut masts tell the effects and the camera in every picture (props.ts writes; fx, camera and stage read). Plate coordinates. Only for the picture: the rules know nothing of it. */
import { Vector3 } from 'three';
export interface FlyingHalf { live: boolean; /** middle of its glowing face, and where the face looks */ at: Vector3; out: Vector3; /** half the width of the face */ wide: number }
export const SHOW = {
  /** The player's eye and the axes of his picture. */
  eye: new Vector3(0, 3.6, 7.2), right: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0), ahead: new Vector3(0, 0, -1),
  /** Where the blow meets the falling mast, and the direction of his stroke there. */
  heart: new Vector3(0, 4, -5), along: new Vector3(1, 0, 0),
  halves: [0, 1].map((): FlyingHalf => ({ live: false, at: new Vector3(), out: new Vector3(), wide: 1 })) as [FlyingHalf, FlyingHalf],
  /** Seconds of the player since a mast was cut (99: none lately), and whether it was the great one. */
  age: 99, great: false,
  /** Something heavy has hit the plate: `n` counts them, the newest is described. */
  crash: { n: 0, at: new Vector3(), power: 0 },
};
export function crash(x: number, y: number, z: number, power: number) { const c = SHOW.crash; c.n++; c.at.set(x, y, z); c.power = power; }
