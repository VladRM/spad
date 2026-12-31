/** Numbers shared by the rules and the picture of Spinarea. Units, seconds, radians. */
import type { MastId } from './types.ts';
export const PLATE = {
  /** The hero may stand at |x| up to `edge`; the plate itself ends at `half`. */
  edge: 6.4, half: 7.2, front: -9, back: 3.5,
  /** Steepest tilt. The camera takes `camera` of it. */
  tilt: 0.21, camera: 0.33,
} as const;
/** Masts in plate coordinates; height above the plate. They stand on the giant beyond the front of the plate. */
export const MASTS: Record<MastId, { part: 0 | 1 | 2; x: number; z: number; height: number; size: number }> = {
  A: { part: 0, x: 3.2, z: -15, height: 8, size: 1 },
  B: { part: 1, x: -8.5, z: -15, height: 9, size: 1.1 },
  C: { part: 1, x: 8.5, z: -15, height: 9, size: 1.1 },
  D: { part: 2, x: 0, z: -19, height: 14, size: 2 },
};
export const HERO = { tall: 1.65, ducked: 0.95, jump: 1.35, airtime: 0.72, dash: 2.4, dashTime: 0.3, run: 4.2 } as const;
/** Lower edge of the tail: a ducked hero fits below. */
export const TAIL_Y = 1.2;
export const CAM = { fov: 52, x: 0.55 /* share of the hero's x it follows */, back: 7.2, up: 3.6, look: [0, 3.1, -12] } as const;
