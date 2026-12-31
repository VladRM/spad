/**
 * Shared contracts of the game. Nobody changes this file alone: everything in src/joc is written against it.
 *
 * ANGLES are those of src/track/types.ts: degrees, 0 = to the player's right, 90 = up, seen as in a mirror
 * (the player's right is the hero's right is the right of the screen). An attack LINE and a GUARD are undirected: 0..180.
 * TIME: epoch ms (absNow()). The core never reads a clock; it is driven by tick(now) and by the samples' capture time.
 */
import type { Cut, CutDir, Hand } from '../track/types.ts';
export type { Cut, CutDir, Hand } from '../track/types.ts';

export interface Text { ro: string; en: string }
export type EnemyId = 'dummy' | 'crab' | 'beetle' | 'scorpion' | 'dragon';
export type ArenaId = 'workshop' | 'falls' | 'hill' | 'storm' | 'bridge';

// ───────────────────────── level data (plain JSON-like, authored for a right-handed player; the core mirrors it for the left hand)
/** What the attack looks like; each enemy animates its own. The rules are the same for all. */
export type AttackId =
  | 'beam'      // dummy: training light
  | 'claw'      // crab: claw swipe
  | 'horn'      // beetle: horn ram
  | 'bolt'      // scorpion: lightning from the tail
  | 'fire'      // dragon: ribbon of fire
  | 'wing';     // dragon: wing slash
export type Beat =
  /** One short line of speech; the fight waits. */
  | { kind: 'say'; who: 'helper' | 'enemy'; text: Text; ms: number }
  /** The golden line comes; the sword must lie ACROSS it (at a right angle) at the moment of impact.
   *  `turn`: a feint, the line jumps to another angle after the share `at` (0..1) of the windup. */
  | { kind: 'block'; attack: AttackId; line: number; windup: number; turn?: { line: number; at: number } }
  /** A block that must be kept for `hold` ms after impact while the line slowly turns by `sweep` degrees (signed). */
  | { kind: 'hold'; attack: AttackId; line: number; windup: number; hold: number; sweep: number }
  /** The enemy is dizzy and shows golden plates: one swing per direction, one plate for each. `window` ms for each. */
  | { kind: 'cut'; dirs: CutDir[]; window: number }
  | { kind: 'rest'; ms: number };
/** A checkpoint: losing all hearts restarts the current phase with full hearts. */
export interface Phase { id: string; title: Text; beats: Beat[] }
export interface Level {
  id: EnemyId; n: 1 | 2 | 3 | 4 | 5; arena: ArenaId;
  title: Text; place: Text;
  /** The one new thing this level teaches, in words a six-year-old understands. */
  teaches: Text;
  /** Story card before / after. Two short sentences at most. */
  intro: Text; outro: Text;
  hearts: number;
  /** Accepted error of the guard, degrees either way. */
  blockTol: number;
  /** Accepted error of a cut, degrees either way (directions are 45 apart). */
  cutTol: number;
  /** Show a pale ghost of the sword where the guard should be: always / only after a failed block / never. */
  ghost: 'always' | 'afterMiss' | 'never';
  phases: Phase[];
  /** Part of the enemy that becomes gear in the workshop. */
  reward: { id: string; name: Text; does: Text };
}

// ───────────────────────── input
/** The player's sword at one instant. Positions in shoulder widths, origin = middle of the shoulders, x right, y up. */
export interface SwordSample {
  t: number;
  angle: number;
  hilt: { x: number; y: number }; tip: { x: number; y: number };
  /** Reliable enough to judge the player on. */
  ok: boolean;
  /** Swing recognised on this very sample. */
  cut: Cut | null;
  /** 'missing': nobody in the picture; 'close': too near the camera. */
  trouble: 'missing' | 'close' | null;
}
export interface SwordInput {
  readonly kind: 'mouse' | 'camera' | 'bot';
  start(): Promise<void>;
  stop(): void;
  /** Samples since the last call, oldest first. The bot looks at the view to decide what to do. */
  poll(now: number, view: BattleView): SwordSample[];
}

// ───────────────────────── what the core tells the picture and the sound
export type Mood =
  | 'intro'      // enters, shows off
  | 'idle'       // breathing, looking at the hero; also while someone speaks
  | 'windup'     // winding up an attack; k = 0..1
  | 'strike'     // sustained attack pressing on the sword (hold); k = 0..1
  | 'blocked'    // recoils from a good block
  | 'laugh'      // it hit the hero: a short friendly gloat
  | 'dizzy'      // plates open, wobbling; k = share of the window used
  | 'cut'        // a plate was just cut off: surprise
  | 'defeated';  // sits down, harmless, friendly
export interface EnemyView {
  mood: Mood;
  /** ms since this mood began / its progress 0..1 (0 when it has no fixed length). */
  since: number; k: number;
  /** While winding up or striking. `line` is the CURRENT line (it may turn). */
  attack: { id: AttackId; line: number } | null;
  /** Plates cut so far / in the whole level. */
  cut: number; plates: number;
}
export type BeatView =
  | { kind: 'say'; who: 'helper' | 'enemy'; text: Text }
  | { kind: 'block' | 'hold'; attack: AttackId; line: number; /** line + 90, 0..180 */ guard: number;
      /** Windup 0..1; stays 1 during the hold. */ k: number; impactAt: number;
      /** Hold progress 0..1, 0 for a plain block. */ held: number;
      /** The sword is across the line right now. */ aligned: boolean;
      ghost: boolean; /** It has already turned (feint). */ turned: boolean }
  | { kind: 'cut'; dir: CutDir; /** Share of the window left 1..0 */ left: number; step: number; of: number;
      /** After repeated misses any direction counts. */ any: boolean }
  | { kind: 'rest' };
export interface Stats { blocks: number; blocksOf: number; cuts: number; cutsMissed: number; heartsLost: number; retries: number; ms: number }
export interface BattleView {
  now: number;
  level: Level;
  state: 'intro' | 'fight' | 'paused' | 'won' | 'lost';
  why: 'missing' | 'close' | 'user' | null;
  phase: number;
  /** Counts beats that were started, never goes back: a new number = a new beat. */
  beatNo: number;
  beat: BeatView | null;
  hearts: number;
  enemy: EnemyView;
  hero: { mood: 'ready' | 'blocked' | 'hurt' | 'cut' | 'won'; since: number };
  sword: SwordSample | null;
  stats: Stats;
}
export type BattleEvent =
  | { type: 'phase'; index: number }
  | { type: 'say'; who: 'helper' | 'enemy'; text: Text }
  | { type: 'windup'; attack: AttackId; line: number; ms: number }
  | { type: 'turn'; line: number }
  | { type: 'blocked'; line: number; guard: number; perfect: boolean }
  | { type: 'holdEnd' }
  | { type: 'hit'; hearts: number }
  | { type: 'open'; dir: CutDir; step: number; of: number }
  | { type: 'cut'; dir: CutDir; degrees: number; left: number }
  | { type: 'missed'; /** a swing in the wrong direction, or time ran out */ why: 'direction' | 'time' }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

// ───────────────────────── what the picture is made of
import type { Color, Object3D, Vector3 } from 'three';
export interface EnemyRig {
  /** Origin on the ground, faces +z (towards the hero). Fits ENEMY_BOX of view/frame.ts. */
  root: Object3D;
  /** World position from which the golden attack starts / of the golden plate shown for plate number i. Valid after update(). */
  muzzle(attack: AttackId, out: Vector3): Vector3;
  plate(i: number, out: Vector3): Vector3;
  update(v: EnemyView, t: number, dt: number): void;
}
export interface HeroRig {
  root: Object3D;
  /** Blade ends in world space after update(). */
  hilt: Vector3; tip: Vector3;
  /** `reward`: ids of parts already won, worn by the hero. */
  update(v: BattleView, t: number, dt: number): void;
  wear(rewards: string[]): void;
}
export interface Arena {
  root: Object3D;
  /** Background colour of the far haze; also used for fog. */
  haze: Color; fog: { near: number; far: number };
  update(t: number, dt: number): void;
}
/** Models are made in Blender (blender/*.py -> public/models/joc/*.glb) and moved by code, so making one is async. */
export type MakeEnemy = () => Promise<EnemyRig>;
export type MakeHero = () => Promise<HeroRig>;
export type MakeArena = () => Promise<Arena>;
