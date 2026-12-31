# src/track: module boundaries

| file | exports | owner |
|---|---|---|
| types.ts | contracts, scene space, worker messages | shared, do not change without telling the others |
| color.ts, blobs.ts, saber.ts, cuts.ts, calibrate.ts | pure logic, no DOM | core |
| planes.ts, track.worker.ts, source.ts | camera, worker | pipeline |

Pure core API used by the worker:

    class SaberTracker { constructor(); setMode(mode: TrackMode, profile: SaberProfile | null, hand?: Hand): void;
                         update(p: Planes, lm: Landmarks, aspect: number, t: number): SaberState }   // saber.ts
    class CutDetector  { push(s: SaberState): Cut | null; reset(): void }                             // cuts.ts
    class SaberCalibrator { start(phase: CalPhase, outline?: Outline): void; stop(): void; readonly active: boolean;
                         update(p: Planes, lm: Landmarks, aspect: number, t: number): CalState }     // calibrate.ts

Page API (source.ts):

    class TrackSource { video; info; onTrack(m: TrackMsg); onProgress(f); onLost(err: CameraErrorCode);
                        start(opts); stop(); setMode(mode, profile, hand?); calibrate(phase | null, outline?);
                        shortenExposure(): Promise<ExposureInfo> }

Added 28 Dec 2026, after the first real trial found no sword:

    SaberCalibrator: snap(p, lm, aspect): void   (copies)   pick(hilt: Vec, tip: Vec): PickResult
    SaberTracker:    debugOn: boolean; readonly debug: DebugView
    TrackSource:     snap(): void; pick(hilt, tip): Promise<PickResult>; debug(on: boolean): void
