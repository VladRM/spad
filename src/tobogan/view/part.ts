/** What the pieces of the picture share. World = the one of the rules, bent by view/way.ts. */
import type { Camera, Vector3 } from 'three';
import type { Sparks } from '../../comun/fx/sparks.ts';
import type { Drops } from './drops.ts';
import type { Way } from './way.ts';
export interface Air {
  camera: Camera; /** clock of the picture, s */ t: number; way: Way; sparks: Sparks; /** splashing water; things.ts brings it */ drops?: Drops; shake: (k: number) => void;
  hero: { feet: Vector3; chest: Vector3; hilt: Vector3; tip: Vector3; guard: Vector3 }; crab: { root: Vector3; head: Vector3; nose: Vector3; claws: [Vector3, Vector3] };
  /** 1..0 after a pearl was thrown back; 1..0 light of the shield */ flash: number; /** 0..1 he stands in the basin */ pool: number;
}
