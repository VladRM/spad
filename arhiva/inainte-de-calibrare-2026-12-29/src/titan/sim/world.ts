/** What the parts of the simulation see of each other. */
import type { Part, TitanEvent, TitanStats } from '../types.ts';
import type { Director } from './director.ts';
import type { Hero } from './hero.ts';
import type { Masts } from './masts.ts';
import type { Storm } from './storm.ts';
import type { Threats } from './threats.ts';
import type { Tilt } from './tilt.ts';

export interface World {
  /** Real ms without the pauses, comparable with the (corrected) capture times. / Game clock, s, bent by slow motion. */
  readonly real: number; readonly time: number;
  readonly rnd: () => number;
  /** Samples come from a camera: late, and with moves that began earlier. */
  readonly camera: boolean;
  readonly retries: number;
  /** On a plate: moves and damage count. */
  readonly live: boolean;
  /** ... and masts work, threats may come (not while a dead mast falls). */
  readonly open: boolean;
  readonly part: Part;
  /** Things cut in a row. */
  combo: number;
  readonly hero: Hero; readonly storm: Storm; readonly masts: Masts; readonly threats: Threats; readonly tilt: Tilt; readonly director: Director;
  readonly stats: TitanStats;
  emit(e: TitanEvent): void;
  /** Hit-stop / slow motion for so many real ms. */
  stop(ms: number): void; slow(how: readonly [number, number]): void;
  lose(): void;
  /** Real seconds the last mast has been waiting for the blow; negative = not. */
  readonly finalFor: number;
}
