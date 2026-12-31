/** What the pieces of the picture share. World = the plane of the rules (x, y); z to the camera: water at WATER, his feet at 0. */
import type { Camera, Vector3 } from 'three';
import type { Sparks } from '../../comun/fx/sparks.ts';
import { SLIDE } from '../tuning.ts';
export const WATER = -1;
/** The terrace of the last part stands before the pool and lower, so that he covers nothing of what the crab does. */
export const TERRACE = { z: 7.4, down: 1.9 };
/** The rim of the last fall above the lip; the towers beside it were built for one of 14.9. */
export const RIM = SLIDE.wheel + 1.3, SUNK = 14.9 - RIM;
export interface Air {
  camera: Camera; /** clock of the picture, s */ t: number; hero: { feet: Vector3; chest: Vector3; hilt: Vector3; tip: Vector3 }; crab: { head: Vector3; shown: boolean };
  sparks: Sparks; /** 0 dark gorge .. 1 the sunny top */ high: number; /** 0..1 the water runs golden, from `y` upwards; `far` 0..1 how far the light has come over the city */ gold: { k: number; y: number; far: number }; shake: (k: number) => void;
}
