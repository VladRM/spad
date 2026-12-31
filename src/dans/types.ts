/**
 * The dance duel with the stubborn beetle (docs/DANSUL.md). Contracts between rules and picture; nobody changes them alone.
 *
 * TIME of the rules is the BEAT: `view.beat` runs evenly from the simulation (never from the loudspeaker), every note, lamp and pose stands at an absolute beat, a bar has 4. The music is hung on it, not the other way round.
 * The hero MIRRORS the beetle on the screen: 'left' and 'right' are always sides of the SCREEN, for both.
 * `pos` 0..1 = where the two meet on the bridge: 0 = the hero's end (he falls into the hay), 1 = the end of the beetle.
 */
import type { Intent, ActInput } from '../comun/input/types.ts';
import type { SwordSample } from '../joc/types.ts';
export type { Intent, ActInput, SwordSample };
export interface Text { ro: string; en: string }

export const MOVES = ['left', 'right', 'jump', 'duck', 'shield', 'raise', 'slash'] as const;
export type Move = typeof MOVES[number];
export type Part = 0 | 1 | 2;

export type NoteState = 'wait' | 'perfect' | 'good' | 'miss';
/** One move of the player, at its beat. The lamps of the bridge show the notes of `view.lamps`. */
export interface Note { move: Move; at: number; state: NoteState; /** the lamp has been lit */ lit: boolean; /** its lamp goes out before the answer: this one has to be remembered */ dark: boolean; /** beat of the last wrong move at it, -99 = none */ wrong: number; /** beat at which it was hit */ hit: number }
/** How the beetle gets a stolen move wrong, from a small slip to a great fall. */
export type Flub = 'late' | 'wrongway' | 'knot' | 'horns' | 'spin' | 'bounce' | 'flop';
/** One move of the beetle, at its beat; `did` = what he really does. */
export interface Act { move: Move; did: Move; at: number; flub: Flub | null }

export type SegKind =
  | 'intro'     // he drums on his belly; then both
  | 'charge'    // a new part: he pushes the hero back to the middle, the hour of the day changes
  | 'call'      // he shows the phrase
  | 'answer'    // the player repeats it
  | 'together'  // both at once, all lamps lit
  | 'freeze'    // the music is cut: stand still. May have notes before the cut
  | 'lead'      // the player invents, the lamps wait for his moves
  | 'copy'      // the beetle tries to repeat them
  | 'belly'     // he lies on his back, his drum is free: hit it on the beat
  | 'hold'      // the player raises the sword and cuts the music: now the beetle has to stand still
  | 'finale'    // the drum, together
  | 'outro';    // nobody plays any more: the valley lights up
/** A stretch of the song: whole bars, from beat `at` for `len` beats. */
export interface Seg {
  id: number; kind: SegKind; part: Part; at: number; len: number; bpm: number;
  notes: Note[]; acts: Act[];
  /** 'freeze': the music stops at `cut`, he sneezes at `sneeze`, the blow that brings it back is due at `poc`. 'hold': `cut` = when the player raised the sword (Infinity until then), `sneeze` = when the beetle bursts. */
  cut: number; sneeze: number; poc: number; /** the beat on which the band comes back */ back: number;
  /** 'lead' only: beats from one lamp to the next. */ step: number;
}
/** What the picture and the band need to know of the moment. */
export type Mood = 'dance' | 'warn' | 'still' | 'caught' | 'sneeze' | 'over';

export interface HeroView {
  /** the last move and the beat it was made at */ move: Move | null; at: number; degrees: number;
  duck: boolean; shield: boolean; raise: boolean; lean: number; sword: SwordSample | null;
  /** beat of the last mistake, of the last shove he took */ oops: number; shoved: number;
}
export interface BeetleView {
  /** 0 = he dances with ease .. 1 = legs in a knot */ muddle: number; /** lies on his back */ down: boolean;
  /** beat of the last shove he took, of the last blow on his drum */ shoved: number; drum: number;
}
export interface Stats { notes: number; perfect: number; good: number; phrases: number; clean: number; still: number; caught: number; tangled: number; best: number; retries: number; seconds: number; /** 1..3 */ stars: number }
export interface DanceView {
  state: 'ready' | 'play' | 'paused' | 'won' | 'lost'; why: 'missing' | 'close' | 'user' | null;
  now: number; /** seconds played */ time: number;
  beat: number; bpm: number; part: Part;
  /** the stretch under way and, a little before it begins, the next one */ seg: Seg; next: Seg | null;
  mood: Mood;
  /** what the lamps show now; empty between two phrases */ lamps: Note[];
  pos: number; /** where pos is on its way to */ goal: number;
  hero: HeroView; beetle: BeetleView;
  /** a move he may not know yet, and only while he should do it */ hint: Move | 'still' | 'lead' | null;
  combo: number; stats: Stats; body: boolean; /** 0..2: lamps stay on, windows are wider */ help: number;
}
export type Grade = 'perfect' | 'good' | 'half' | 'weak';
export type DanceEvent =
  | { type: 'part'; part: Part } | { type: 'seg'; kind: SegKind }
  | { type: 'act'; move: Move; did: Move; flub: Flub | null; index: number }
  | { type: 'move'; move: Move }                                                   // whatever the player does
  | { type: 'hit'; move: Move; grade: 'perfect' | 'good'; index: number; /** beat of the note, for the music */ at: number; combo: number }
  | { type: 'along'; move: Move; at: number }                                      // he danced along while the beetle was showing
  | { type: 'wrong'; move: Move; index: number } | { type: 'miss'; index: number }
  | { type: 'phrase'; grade: Grade; combo: number }
  | { type: 'push'; by: 'hero' | 'beetle'; k: number }
  | { type: 'warn' } | { type: 'cut'; by: 'beetle' | 'hero' } | { type: 'caught' } | { type: 'sneeze' } | { type: 'poc'; big: boolean; perfect: boolean } | { type: 'music' }
  | { type: 'took'; index: number; move: Move; fresh: boolean }                     // a move of his own, taken by a lamp
  | { type: 'tangle'; k: number } | { type: 'copied' }
  | { type: 'say'; who: 'enemy' | 'helper'; text: Text; ms: number }
  | { type: 'pause' } | { type: 'resume' } | { type: 'retry' } | { type: 'fall' } | { type: 'lost' } | { type: 'won' };
export interface DanceOptions { seed: number; part?: Part; only?: boolean; body?: boolean }
