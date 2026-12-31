/**
 * Contracts of "Spinarea", the way to the scorpion on the back of a walking giant (docs/TITAN.md). Nobody changes this file alone.
 *
 * WORLD: units, hero 1.65 tall. Everything the rules know lives in the frame of the PLATE under the hero: x to the player's right, y up from the plate,
 * z towards the player; the hero stands on z = 0 and moves only in x. The masts stand at negative z. `tilt` turns the plate about the z axis through its middle:
 * positive = the RIGHT side goes down, so things slide to +x. The picture turns the plate; the rules only use the number.
 * TIME: `now` and capture times are epoch ms; `time` is the clock of the game in seconds, bent by slow motion.
 */
import type { Intent, SwordSample, Text } from '../act/types.ts';
export type { ActInput, Intent, SwordSample, Text } from '../act/types.ts';

export type Side = 'L' | 'R';
export type MastId = 'A' | 'B' | 'C' | 'D';        // A: part 1. B (left), C (right): part 2. D, the great one: part 3
export type ThreatId = 'zap' | 'crate' | 'wave' | 'tail' | 'flea' | 'fall';
export type Part = 0 | 1 | 2;

export interface MastView {
  id: MastId; x: number; z: number; height: number;
  /** asleep: belongs to a later part; awake; stunned (hit while it was loading: double damage); dead: burnt out, about to fall; gone. */
  state: 'asleep' | 'awake' | 'stunned' | 'dead' | 'gone';
  hp: number;                                      // 0..1
  /** 0..1 while it loads its own lightning (part of the zap's warning). */
  load: number;
  /** ms since the last hit, its strength 1..3. */
  hurt: { since: number; power: number };
}
/** Everything that can hurt. `stage` as in the fight: warn = still time, hit = dangerous now, after = over, harmless. */
interface Common { id: number; stage: 'warn' | 'hit' | 'after'; /** share 0..1 and seconds left of this stage */ k: number; left: number }
export type Threat = Common & (
  /** Lightning of a mast on a spot of the plate. `locked`: no longer follows the hero. */
  | { kind: 'zap'; mast: MastId; x: number; r: number; locked: boolean }
  /** Loose crate sliding along x at the hero's z. */
  | { kind: 'crate'; x: number; v: number; size: number; spin: number }
  /** Crest over the whole width, travelling in z from the front towards the hero; `h` = its height. During `warn` the giant's leg on `side` is rising, z = its start. */
  | { kind: 'wave'; z: number; h: number; side: Side }
  /** The giant's tail passing over the plate at head height, from `side` to the other; `y` = its lower edge; `x` = where its middle is now. */
  | { kind: 'tail'; side: Side; x: number; y: number }
  /** Storm flea: warn = it has climbed over the edge, crouches; hit = in the air towards the hero. */
  | { kind: 'flea'; x: number; y: number; z: number; from: Side }
  /** A dead mast falling towards the hero: angle 0 = upright .. 1 = lying on him; `half` = half width of the strip it covers. */
  | { kind: 'fall'; mast: MastId; x: number; angle: number; half: number }
);
/** Player's lightning on its way to a mast. */
export interface Bolt { id: number; from: { x: number; y: number }; to: MastId | null; power: 1 | 2 | 3; k: number }

export type HeroAct = 'intro' | 'move' | 'dash' | 'jump' | 'duck' | 'slash' | 'raise' | 'throw' | 'hurt' | 'over' /* hangs from the edge, is pulled back */ | 'fly' /* thrown on to the next plate */ | 'down' | 'won';
export interface TitanHero {
  x: number; y: number; v: number; act: HeroAct; since: number; k: number; lean: number;
  /** Sliding downhill against his will, signed units/s. */
  slip: number;
  shield: { on: boolean; since: number; energy: number; broken: boolean };
  slash: { n: 1 | 2 | 3; degrees: number } | null;
  hearts: number; maxHearts: number; safe: boolean;
}
export interface TitanStats { seconds: number; heartsLost: number; perfect: number; caught: number; stolen: number; triples: number; cuts: number; reflected: number; jumps: number; ducks: number; dashes: number; retries: number; best: number }
export interface TitanView {
  now: number; time: number; /** 1 normal, less = slow motion, 0 = hit-stop */ pace: number;
  state: 'intro' | 'play' | 'paused' | 'lost' | 'won'; why: 'missing' | 'close' | 'user' | null;
  part: Part;
  /** Flight to the next plate: 0..1, null while on a plate. `part` is already the new one. */
  lurch: number | null;
  /** Radians, see above; `coming`: where it will be in about a second (creaking, the shoulder rises). */
  tilt: number; coming: number;
  /** Walk of the giant, 0..1 for a whole stride of both sides: for the swing of its body, legs, claws. */
  stride: number;
  hero: TitanHero; masts: readonly MastView[]; threats: readonly Threat[]; bolts: readonly Bolt[];
  /** The storm above the hero: `sky` 0..1 = 1 when lightning is ready to come to the sword; `held` lightnings in the sword 0..3; `next` 0..1 on the way to one more while raised. */
  storm: { sky: number; held: 0 | 1 | 2 | 3; next: number; /** where a blow would send it now: the mast that is loading or, without a direction, the nearest awake one */ aim: MastId | null };
  heat: number; combo: number;
  hint: 'left' | 'right' | 'side' | 'jump' | 'duck' | 'shield' | 'raise' | 'throw' | 'cut' | null;
  sword: SwordSample | null; stats: TitanStats;
}
export type TitanEvent =
  | { type: 'part'; index: Part } | { type: 'say'; who: 'helper' | 'enemy'; text: Text; ms: number }
  | { type: 'warn'; threat: ThreatId; id: number; seconds: number; side: Side; x: number } | { type: 'lock'; id: number }
  | { type: 'strike'; threat: ThreatId; id: number; x: number; z: number }
  | { type: 'tilt'; to: number; seconds: number } | { type: 'footfall'; side: Side; power: number }   // power 0..1; every step of the giant, most are only seen and heard
  | { type: 'dash'; dir: -1 | 1 } | { type: 'jump' } | { type: 'land' } | { type: 'duck' }
  | { type: 'evade'; threat: ThreatId; perfect: boolean }
  | { type: 'shield'; on: boolean } | { type: 'absorb'; threat: ThreatId; energy: number } | { type: 'reflect'; mast: MastId } | { type: 'shieldBreak' }
  | { type: 'raise' } | { type: 'catch'; held: 1 | 2 | 3 } | { type: 'steal'; held: 1 | 2 | 3; mast: MastId }
  | { type: 'throw'; to: MastId | null; power: 1 | 2 | 3; degrees: number } | { type: 'spill' /* hurt with lightning in the sword: it is gone */ }
  | { type: 'mastHit'; mast: MastId; power: number; loading: boolean } | { type: 'mastDead'; mast: MastId }
  | { type: 'slash'; n: 1 | 2 | 3; degrees: number }
  /** Something is cut in two along the line of the blow: the plane contains the z axis direction and the line at `degrees` on the screen through (x, y). */
  | { type: 'cut'; what: 'crate' | 'flea' | 'mast'; id: number; mast?: MastId; degrees: number; x: number; y: number; z: number; combo: number }
  | { type: 'hurt'; threat: ThreatId | 'edge'; hearts: number } | { type: 'heal'; hearts: number }
  | { type: 'lurch'; part: Part } | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };

/** The rules. Same life as Fight in src/act/sim/sim.ts: start, then push/tick/drain for every picture. */
export interface TitanRules {
  readonly view: TitanView;
  start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): TitanEvent[];
  pause(now: number, why: 'missing' | 'close' | 'user'): void; resume(now: number): void; retry(now: number): void;
}

// ───────────────────────── the picture
import type { BufferGeometry, Color, Object3D, Vector3 } from 'three';
/** The giant, its plates and the world going by. */
export interface TitanWorld {
  root: Object3D;
  /** Child of root that tilts and holds everything in plate coordinates: hero, masts, threats are added to it by the stage. */
  plate: Object3D;
  haze: Color; fog: { near: number; far: number };
  /** Moves the giant (head, claws, legs, tail), the plate and the clouds and islands. */
  update(v: TitanView, t: number, dt: number): void; react(e: TitanEvent): void;
}
/** Masts, crates, fleas; also cuts them. Lives in plate coordinates. */
export interface TitanProps {
  root: Object3D;
  /** Top of a mast, in plate coordinates: lightning leaves and arrives there. */
  top(m: MastId, out: Vector3): Vector3;
  update(v: TitanView, t: number, dt: number): void; react(e: TitanEvent): void;
}
export type Slice = (geometry: BufferGeometry, normal: Vector3, distance: number) => { front: BufferGeometry; back: BufferGeometry; /** the two flat faces of the cut, in geometry coordinates */ face: BufferGeometry } | null;
