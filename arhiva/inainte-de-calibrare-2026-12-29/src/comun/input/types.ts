/** What the player does, the same for keys, camera and bots: every part of the action level (src/act, src/garzi, src/drum-nou, src/titan) is steered with this. */
import type { SwordSample } from '../../joc/types.ts';

/** What the player is doing at one instant (one per camera frame or per key change / display frame). `t` = capture time. */
export interface Intent {
  t: number;
  /** Where the body stands, -1..1, for the look of the hero only (0 = middle). */
  lean: number;
  /** Direction held: a step to the side that has not been taken back. */
  move: -1 | 0 | 1;
  duck: boolean; shield: boolean;
  /** Sword held up above the head. */
  raise: boolean;
  /** Edges, on this very sample. `ago` = ms since the movement began (the player acted that much earlier). */
  dash: { dir: -1 | 1; ago: number } | null;
  jump: { ago: number } | null;
  /** degrees as in src/track: direction in which the tip travelled on the screen; power 0..1. */
  slash: { degrees: number; power: number; ago: number } | null;
  /** The sword for the picture; null = invent a pose. */
  sword: SwordSample | null;
  trouble: 'missing' | 'close' | null;
}
export interface ActInput {
  readonly kind: 'keys' | 'camera' | 'bot';
  start(): Promise<void>; stop(): void;
  /** Oldest first. Keys and camera do not look at the view; the bot of a part knows the view of that part. */
  poll(now: number, view: unknown): Intent[];
}
