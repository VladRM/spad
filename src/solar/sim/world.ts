/** What the parts of the simulation see of each other. */
import type { SolarEvent, SolarStats } from '../types.ts';
import type { Attacks } from './attacks.ts';
import type { Boss } from './boss.ts';
import type { Director } from './director.ts';
import type { Hero } from './hero.ts';
import type { Tempo } from './tuning.ts';

export interface World {
  /** Real ms without the pauses, comparable with the (corrected) capture times. / Fight clock, s, bent by slow motion. */
  readonly real: number; readonly time: number;
  readonly rnd: () => number;
  /** Samples come from a camera: late, and with moves that began earlier. */
  readonly camera: boolean;
  /** Times that depend on whether fingers or a whole body play. */
  readonly me: Tempo;
  readonly retries: number;
  /** The fight is on: moves and damage count. */
  readonly live: boolean;
  phase: 0 | 1 | 2;
  /** Blows in a row on something soft. */
  combo: number;
  readonly hero: Hero; readonly boss: Boss; readonly attacks: Attacks; readonly director: Director;
  readonly stats: SolarStats;
  emit(e: SolarEvent): void;
  /** Hit-stop / slow motion for so many real ms. */
  stop(ms: number): void; slow(how: readonly [number, number]): void;
  lose(): void;
  /** Real seconds spent waiting for the last blow; negative = not yet. */
  readonly finalFor: number;
  finish(): void;
}
