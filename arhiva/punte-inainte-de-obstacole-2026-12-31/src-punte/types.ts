/**
 * Level 3, the way to the city gate (docs/PUNTE.md): the old bridge, the hill of the windmills, the causeway to the moat. Contracts between rules, picture, words and sound.
 *
 * WORLD: that of src/drum-nou: hero 1.65 tall, y up, the road runs along +z, right on the screen is -x; x = -place * LANE. The camera is always straight behind him.
 * A BridgeView is a RoadView with more in it, so hero, thieves, things and sound of the road (src/drum-nou) read it as it is.
 * TIME: `now` and capture times are epoch ms (absNow()); `time` is the clock of the game in seconds, bent by the leap and by hit-stops.
 */
import type { Intent, Text } from '../act/types.ts';
import type { RoadStats, RoadView, Thing, ThingKind } from '../drum-nou/types.ts';
import type { Leap, LeapEvent, LeapPlace } from '../salt/leap.ts';
export type { Intent, SwordSample, Text } from '../act/types.ts';
export type { Thing, ThingKind } from '../drum-nou/types.ts';

export type Part = 0 | 1 | 2;
export const HEARTS = 5, STARS = 3;
/** The bridge breaks under him; the canal with the mill lying in it; the moat before the gate. */
export type GapKind = 'bridge' | 'canal' | 'moat';
export interface Gap extends LeapPlace { kind: GapKind; /** he is here when it breaks */ breaks: number; /** game seconds since then; below 0 = still whole */ since: number }
/** What the player is asked for. `charge`, `up`: the epic leap. */
export type Word = 'jump' | 'duck' | 'left' | 'right' | 'side' | 'shield' | 'slash' | 'charge' | 'up';
/** A torch the thief throws at his chest. come: on its way; back: the shield sent it home; fall: only stopped. */
export interface Shot { id: number; act: 'come' | 'back' | 'fall'; x: number; y: number; z: number; /** game seconds until it touches him; share of its way */ left: number; k: number; since: number }
/** The beetle runs ahead and breaks what he can. In the last part he waits before the gate. */
export interface Runner { act: 'gone' | 'flee' | 'stomp' | 'laugh' | 'wait' | 'startle'; since: number; x: number; y: number; z: number }
export interface BridgeStats extends RoadStats { /** thieves struck */ hits: number; hitsOf: number; dodged: number; dodgedOf: number; returned: number; leaps: number; stars: 1 | 2 | 3 }
export interface BridgeView extends Omit<RoadView, 'part' | 'hint' | 'leap' | 'stats'> {
  part: Part; leap: Leap; gaps: readonly Gap[]; shot: Shot | null; beetle: Runner;
  /** 0..1: how steeply it goes downhill; only for the picture and the speed. */ slope: number;
  /** z where each part begins. */ begins: readonly [number, number, number];
  hint: Word | null; /** seconds until the moment the hint is about; Infinity: it waits */ hintLeft: number; stats: BridgeStats;
}
export type BridgeEvent = LeapEvent
  | { type: 'part'; index: Part } | { type: 'break'; gap: number } | { type: 'seen'; id: number; kind: ThingKind; ask: Word | null; seconds: number } | { type: 'throw'; id: number }
  | { type: 'dash'; dir: -1 | 1 } | { type: 'jump' } | { type: 'land' } | { type: 'duck' } | { type: 'shield'; on: boolean } | { type: 'slash'; degrees: number }
  | { type: 'strike'; id: number; kind: ThingKind } | { type: 'evade'; ask: 'jump' | 'duck' | 'side' | 'shield'; perfect: boolean } | { type: 'stumble'; id: number; kind: ThingKind }
  | { type: 'cut'; id: number; kind: ThingKind; degrees: number; nth: number; of: number } | { type: 'missed'; id: number; kind: ThingKind }
  | { type: 'reflect' } | { type: 'stop' } /* too early: it only bursts */ | { type: 'bonk' } /* his own torch */ | { type: 'burn' } /* it hit the hero */
  | { type: 'hurt'; hearts: number } | { type: 'arrive' } /* on one knee before the beetle */ | { type: 'say'; text: Text; ms: number }
  | { type: 'won' } | { type: 'lost' } | { type: 'retry' } | { type: 'pause' } | { type: 'resume' };
export interface BridgeOptions { seed: number; part?: Part; /** ends after this part */ only?: boolean; /** tempo for a whole body */ body?: boolean }
export interface BridgeRules { readonly view: BridgeView; start(now: number): void; push(i: Intent): void; tick(now: number): void; drain(): BridgeEvent[]; pause(now: number, why: 'user'): void; resume(now: number): void; retry(now: number): void }
export type { Thing as RoadThing };
