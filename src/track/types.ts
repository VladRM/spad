/**
 * Shared contracts of the tracking module.
 *
 * SCENE SPACE (every position outside planes.ts / color.ts / blobs.ts): mirrored like a mirror, y up, unit = image height.
 *   x = (1 - xImage/width) * aspect   (0 = left edge as the player sees it, aspect = right edge)
 *   y = 1 - yImage/height
 * ANGLE: direction hilt -> tip in scene space, degrees, 0 = to the player's right, 90 = tip up, range (-180, 180].
 * TIME: absolute epoch ms of the frame's CAPTURE, never "now". All logic is pure and driven by it.
 */
export interface Vec { x: number; y: number }
export type Hand = 'left' | 'right';
/** The two ends of the toy sword. */
export type Band = 'hilt' | 'tip';

/** One camera frame as separate planes, NOT mirrored, y down, full-range-agnostic 8 bit. Chroma neutral = 128. All three share one size. */
export interface Planes { w: number; h: number; y: Uint8Array; u: Uint8Array; v: Uint8Array }

/** What one coloured band looks like in this room. Plain JSON, stored in the player's profile. */
export interface ColorModel {
  /** Median chroma relative to neutral (u-128, v-128). */
  u: number; v: number;
  /** Median luma. */
  y: number;
  /** Half-width of accepted hue around atan2(v,u), radians. */
  hueTol: number;
  /** Least chroma magnitude accepted as a seed pixel / as a pixel that joins a seed (blurred edges). */
  chromaSeed: number; chromaJoin: number;
  yMin: number; yMax: number;
}
export interface SaberProfile {
  version: 1;
  hilt: ColorModel; tip: ColorModel;
  /** Distance between band centres, in shoulder widths, measured with the sword parallel to the picture. */
  length: number;
  /** Diameter-ish size of a band: sqrt(area), in shoulder widths. */
  bandSize: number;
  hand: Hand;
}

/** Pose of the same frame; 33 x (x, y, z, visibility), normalised image coordinates, not mirrored; null = nobody. */
export type Landmarks = Float32Array | null;

export type SaberSource =
  | 'bands'      // both bands measured in this frame
  | 'tip'        // tip band + hand
  | 'hilt'       // hilt band + hand + last motion
  | 'predicted'  // no band: hand + last motion, short-lived
  | 'forearm'    // no-sword mode
  | 'none';
export interface SaberState {
  t: number;
  source: SaberSource;
  /** 0..1. 0 exactly when source = 'none'. >= CONF_OK is good enough to judge the player on. */
  confidence: number;
  /** Centres of the two bands, scene space. Meaningless when source = 'none'. */
  hilt: Vec; tip: Vec;
  angle: number;
  /** deg/s, and the tip's velocity in image heights per second. */
  omega: number; tipV: Vec;
  /** Apparent length / expected length: 1 = parallel to the picture, small = pointing at the camera (angle unreliable). */
  flat: number;
  hand: Hand | null;
  /** Shoulder width in image heights (smoothed), 0 when never seen. */
  u: number;
}
export const CONF_OK = 0.5;

/** What the player is asked to line the sword up with; also used for the calibration outline. Scene space. */
export interface Outline { hilt: Vec; tip: Vec; /** radius of the area looked at around each band centre */ r: number }

export type CutDir = 'up' | 'down' | 'left' | 'right' | 'up-left' | 'up-right' | 'down-left' | 'down-right';
/** One recognised swing. Directions are those of the tip in scene space (so 'right' = to the player's right). */
export interface Cut {
  dir: CutDir;
  /** Direction of the chord, degrees, same convention as `angle`. */
  degrees: number;
  /** Tip path length in shoulder widths. */
  length: number;
  /** Peak tip speed, shoulder widths per second. */
  peak: number;
  onset: number; end: number;
  /** Capture time of the frame on which it was recognised. */
  t: number;
  confidence: number;
}

export type Delegate = 'GPU' | 'CPU';

// ───────────────────────── calibration (runs in the worker, because only the worker sees pixels)
export type CalPhase = 'background' | 'outline';
export type CalHint =
  | 'nobody'      // no person in the picture
  | 'hide'        // background phase running: keep the sword out of the picture
  | 'place'       // no strongly coloured patches inside the outline yet
  | 'hold'        // both seen: keep still
  | 'swap'        // the two colours are too alike
  | 'dull'        // colour too weak (dark room or pale tape)
  | 'done';
export type SwatchName = 'green' | 'pink' | 'orange' | 'yellow' | 'blue' | 'purple';
export interface ColorCheck {
  /** Pixels of this colour found outside the sword, as a fraction of one band's area. > 0.35 = conflict. */
  clutter: number;
  conflict: boolean;
  /** Scene position of the biggest wrong patch, when there is one. */
  at: Vec | null;
  /** On the player (clothes) rather than in the room. */
  onBody: boolean;
  /** Nearest named colour. */
  name: SwatchName;
}
export interface CalResult { profile: SaberProfile; hilt: ColorCheck; tip: ColorCheck; /** least present in this room, best first */ suggest: SwatchName[] }
/** Why a circle of the outline does not count as a band yet. */
export type ZoneReason =
  | 'ok' | 'empty'        // nothing coloured there
  | 'pale'                // coloured, but too weakly
  | 'dark'                // something black or nearly black: has no usable colour
  | 'grey'                // something new there, but without colour
  | 'skin'                // looks like a hand or face and nothing says otherwise
  | 'small' | 'background' /* was there before the sword */ | 'alike' /* same colour as the other band */;
export interface ZoneReport { reason: ZoneReason; /** the strongest colour found there, for showing it to the player */ color: { y: number; u: number; v: number } | null; at: Vec | null }
export interface CalState { phase: CalPhase; hint: CalHint; progress: number; result: CalResult | null; zones?: { hilt: ZoneReport; tip: ZoneReport } }
/** Answer to 'pick': the player clicked both bands on the frozen frame. */
export interface PickResult { result: CalResult | null; zones: { hilt: ZoneReport; tip: ZoneReport } }
/** What the tracker saw in this frame, for the "what the game sees" view. */
export interface DebugView {
  blobs: { band: Band; at: Vec; /** image heights */ r: number; used: boolean }[];
  /** Short machine word: why there is no (confident) sword: 'no-profile' | 'no-hilt' | 'no-tip' | 'no-bands' | 'too-far-from-hand' | 'bad-length' | 'waiting-motion' | 'no-pose' | '' */
  why: string;
}

// ───────────────────────── worker protocol
export interface InitMsg {
  type: 'init'; loaderUrl: string; wasmUrl: string; modelUrl: string;
  delegate?: Delegate;
  /** Test bench: read the 16-cell binary frame number painted in the top-left corner (raw image, 8 px cells at 640 wide scale). */
  probe?: boolean;
}
export type TrackMode = 'saber' | 'forearm';
export type ToWorker =
  | InitMsg
  | { type: 'stream'; readable: ReadableStream<VideoFrame> }
  | { type: 'frame'; frame: VideoFrame | ImageBitmap; capture: number; arrival: number }
  /** Without a profile, 'saber' mode reports source 'none'. */
  | { type: 'mode'; mode: TrackMode; profile: SaberProfile | null; hand?: Hand }
  /** Start/stop calibration. The background sample is remembered until the next 'background'. */
  | { type: 'calibrate'; phase: CalPhase | null; outline?: Outline }
  /** Keep a copy of the next analysed frame in memory (planes + landmarks); its TrackMsg has snap = true. Replaced by the next 'snap', dropped after 'pick' succeeds or on stop. */
  | { type: 'snap' }
  /** Learn the bands from two clicks on the kept frame. Answered by 'picked'. */
  | { type: 'pick'; hilt: Vec; tip: Vec }
  | { type: 'debug'; on: boolean }
  | { type: 'stop' };

export interface TrackMsg {
  type: 'track';
  capture: number; captureKnown: boolean; media: number; arrival: number; posted: number;
  /** Pose inference; reading the planes; finding bands + tracker. ms. */
  inferMs: number; readMs: number; saberMs: number;
  aspect: number;
  /** Mean luma of the frame, 0..255. */
  luma: number;
  lm: Landmarks;
  saber: SaberState;
  /** A swing that was recognised on this frame. */
  cut: Cut | null;
  cal: CalState | null;
  /** Camera frames thrown away since the previous message because a newer one was waiting. */
  skipped: number;
  probe?: number;
  /** This frame was kept for 'pick'. */
  snap?: boolean;
  debug?: DebugView;
  delegate: Delegate;
  /** The very frame that was analysed, so the page can draw the overlay on it with zero misalignment. The page MUST close() it. */
  frame: VideoFrame | ImageBitmap | null;
}
export type FromWorker =
  | { type: 'progress'; frac: number }
  | { type: 'ready'; delegate: Delegate; renderer: string }
  | { type: 'error'; stage: 'model' | 'wasm' | 'run'; message: string }
  | ({ type: 'picked' } & PickResult)
  | TrackMsg;

export const absNow = () => performance.timeOrigin + performance.now();
