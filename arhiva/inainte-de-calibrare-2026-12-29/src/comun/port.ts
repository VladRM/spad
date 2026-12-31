/** What this page needs from a camera source; TrackSource and the dev-only fake both fit. */
import type { CalPhase, Hand, Outline, PickResult, SaberProfile, TrackMode, TrackMsg, Vec } from '../track/types.ts';

export const ERROR_CODES = ['denied', 'none', 'busy', 'start', 'worker', 'model', 'browser', 'noAccess', 'stopped', 'disconnected'] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
export const errorCode = (e: unknown): ErrorCode => {
  const c = typeof e === 'string' ? e : (e as { code?: unknown } | null)?.code;
  return ERROR_CODES.find((k) => k === c) ?? 'start';
};
export interface Exposure { supported: boolean; applied: boolean; exposureMs?: number | null; reason?: string | null }
export interface Info { delegate: string; path: string; width: number; height: number }
export interface Source {
  readonly video: HTMLVideoElement;
  info: Info | null;
  onTrack: (m: TrackMsg) => void;
  onProgress: (frac: number) => void;
  onLost: (code: ErrorCode) => void;
  start(): Promise<unknown>;
  stop(): void;
  setMode(mode: TrackMode, profile: SaberProfile | null, hand?: Hand): void;
  calibrate(phase: CalPhase | null, outline?: Outline): void;
  /** Keep the next analysed frame; its message has snap = true. */
  snap(): void;
  pick(hilt: Vec, tip: Vec): Promise<PickResult>;
  debug(on: boolean): void;
  shortenExposure(): Promise<Exposure>;
}
/** Asks the camera itself, without changing anything. */
export function exposureSupported(s: Source): boolean {
  const track = (s.video.srcObject as MediaStream | null)?.getVideoTracks?.()[0];
  const c = (track?.getCapabilities?.() ?? {}) as { exposureMode?: string[]; exposureTime?: unknown };
  return !!c.exposureTime && !!c.exposureMode?.includes('manual');
}
