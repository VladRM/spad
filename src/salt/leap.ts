/**
 * The epic leap (docs/SALT.md): crouch before a wide gap, stand up, fly. One object for one gap; pure: no picture, no clock, no chance. For the ways of levels 3, 4 and 5.
 *   const leap = new Leap(place, { speed });   // z runs forward: ring < edge < far < land
 *   every sample:   const mine = leap.push(i);       // what it took must not also be a slide or a jump of the road
 *   every picture:  leap.tick(dt, z, y)              // real seconds; as long as leap.holds, z and y of the hero are leap.z, leap.y and the world runs at leap.pace
 *                   leap.drain()                     // what happened, once
 * RULE   Near the ring `duck` means: gather. When it ends he shoots off; `jump` comes about 0.17 s later or never, so nobody waits for it. Time slows down before the ring until he does it: there is no moment to miss, and he never falls.
 *        A jump without a crouch only just gets there: he catches the edge and climbs. No heart is lost.
 */
import type { Intent } from '../comun/input/types.ts';

export const LEAP = {
  /** So many seconds before the ring nothing else is asked: a crouch in them was meant for the ring. */
  clear: 2.8,
  /** Seconds before the ring (at full speed) from which duck means gather; from which a plain jump already is the leap; in which the world slows down. */
  zone: 1.5, hop: 0.8, slow: 0.45,
  /** The world at the ring: how fast it still runs; while he gathers. */
  still: 0.1, gather: 0.3,
  /** Least time of gathering, s: whoever stands up sooner starts when it is over. Time in which the light is complete. */
  least: 0.35, full: 0.9,
  /** Drawn to the ring while he gathers, so many times his speed; when he has stood up already: nobody is held back who was down in time. */
  draw: 2, late: 3,
  /** The flight: game seconds, height; how fast time runs as he shoots off, in the one slow breath over the edge, in the rush across the gap.
   *  Real seconds after the launch: until `kick` he shoots up, from `hush` time nearly stands, until `go`; at `rush` it runs at full speed. `lean`: how much of the way lies in the middle of the flight (0 = evenly): he rises, darts across, comes down softly. */
  epic: { time: 1.75, high: 5.6, up: 1.7, slow: 0.2, fast: 1.2, kick: 0.07, hush: 0.15, go: 0.4, rush: 0.52, lean: 0.75 },
  /** The poor one: feet end `hang` under the edge, `front` before the wall; seconds of hanging and climbing. */
  short: { time: 1.05, high: 2.1, up: 1.1, top: 0.6, down: 1.2, hang: 1.5, front: 0.4, hold: 0.6, climb: 0.75, on: 0.9 },
  /** After the touch: a stop, bent knees, then he runs on. s */
  stop: 0.09, down: 0.62,
  /** Seconds after the landing in which a duck is only bent knees. It stays deaf until that duck is over. */
  deaf: 1,
  /** Seconds of waiting at the ring until a sign says what to do; until it says "up" to somebody who stays down. */
  remind: 2.2, up: 1.3,
} as const;

/** z of the near ring, of both edges, of the ring where he lands. */
export interface LeapPlace { ring: number; edge: number; far: number; land: number }
/** What hero, camera, effects and sound need of a leap; a road puts it in its view (`leap`, null = none near). `k`: share of the climb. */
export interface LeapShow { readonly phase: LeapPhase; readonly kind: LeapKind; readonly at: LeapPlace; readonly z: number; readonly y: number; readonly u: number; readonly since: number; readonly light: number; readonly waited: number; readonly pace: number; readonly k: number; /** the rush across the gap, 0..1: wind, lines, lens */ readonly rush: number }
export type LeapPhase = 'far' | 'near' | 'gather' | 'air' | 'hang' | 'climb' | 'down' | 'done';
export type LeapKind = 'epic' | 'short';
/** What the reader of the body made of it. ms by capture times. */
export interface LeapReport {
  kind: LeapKind; /** what set him off */ from: 'rise' | 'jump';
  /** how long the crouch was read; from its end to the start (more than a picture only when it was shorter than `least` or far from the ring) */ squatMs: number; waitMs: number;
  /** a jump that was read after he had left, ms after the end of the crouch: what is thrown away */ jumpMs: number | null;
  /** misread: crouches that were over before the ring counted; crouches read again in the air; bent knees at the landing */ early: number; again: number; knees: number;
}
export type LeapEvent = { type: 'near' } | { type: 'gather' } | { type: 'full' } | { type: 'launch'; kind: LeapKind } | /** the slow breath is over: he darts off (only the epic one) */ { type: 'dart' } | { type: 'top' } | { type: 'grab' } | { type: 'climb' } | { type: 'touch'; kind: LeapKind } | { type: 'report'; report: LeapReport };

const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, soft = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;

export class Leap {
  phase: LeapPhase = 'far'; kind: LeapKind = 'epic';
  z = 0; y = 0;
  /** How fast the world runs, 1 = as always. */
  pace = 1;
  /** Real seconds in this phase; share of the flight 0..1; light he has gathered 0..1; seconds he has waited at the ring. */
  since = 0; u = 0; light = 0; waited = 0; rush = 0;
  private here = false;
  readonly report: LeapReport = { kind: 'epic', from: 'rise', squatMs: 0, waitMs: 0, jumpMs: null, early: 0, again: 0, knees: 0 };
  private readonly out: LeapEvent[] = []; private t = 0; private duck = false; private deaf = false; private from = 0; private y0 = 0; private z0 = 0;
  private free: number | null = null; private jumps = false; private sawTop = false; private darted = false; private wasFull = false; private told = false;
  constructor(readonly at: LeapPlace, private readonly o: { speed: number; /** seconds until the sign comes; sooner the first time */ remind?: number }) {}

  /** Share of the climb. */
  get k() { return this.phase === 'climb' ? clamp(this.since / LEAP.short.climb) : 0; }
  /** He moves by the leap and not by the road. */
  get holds() { return this.phase !== 'far' && this.phase !== 'done'; }
  get flying() { return this.phase === 'air'; }
  /** The word that would help now. */
  get ask(): 'duck' | 'up' | null { return this.phase === 'near' && !this.jumps && this.waited > (this.o.remind ?? LEAP.remind) ? 'duck' : this.phase === 'gather' && this.free === null && this.since > LEAP.up ? 'up' : null; }

  /** One sample, oldest first. True: its duck and jump belong to the leap. */
  push(i: Intent): boolean {
    if (i.trouble === 'missing') return this.holds;                                         // whoever is not seen has not stood up
    this.t = i.t; const began = i.duck && !this.duck, ended = !i.duck && this.duck, r = this.report; this.duck = i.duck;
    switch (this.phase) {
      case 'far': if (began) { this.from = i.t; this.here = this.at.ring - this.z < LEAP.clear * this.o.speed; } if (ended && this.here) r.early++; return false;   // a slide under a timber is no mistake
      case 'near':
        if (began) this.from = i.t;
        if (i.duck) { this.gather(); return true; }
        if (i.jump && this.at.ring - this.z < LEAP.hop * this.o.speed) { this.jumps = true; return true; }
        return this.jumps || this.pace < 0.9;
      case 'gather':
        if (ended) this.free = i.t;
        if (began) this.free = null;                                                        // down again before he was off: still gathering
        return true;
      case 'done': return this.listen(i, began);
      default:
        if (began) { if (this.phase === 'air') r.again++; else { r.knees++; } this.deaf = true; }
        if (i.jump && r.jumpMs === null && r.from === 'rise') r.jumpMs = Math.round(i.t - (this.free ?? i.t));
        if (!i.duck) this.deaf = false;
        return true;
    }
  }
  private listen(i: Intent, began: boolean) {
    if (began && this.since < LEAP.deaf) { this.report.knees++; this.deaf = true; }
    if (!i.duck) this.deaf = false;
    if (this.since >= LEAP.deaf && !this.told) this.tell();
    return this.deaf;
  }
  private tell() { if (this.told) return; this.told = true; this.out.push({ type: 'report', report: { ...this.report } }); }

  private enter(p: LeapPhase) { this.phase = p; this.since = 0; }
  private gather() { this.jumps = false; this.enter('gather'); this.free = null; this.out.push({ type: 'gather' }); }
  private launch(kind: LeapKind) {
    const r = this.report; this.kind = r.kind = kind; r.from = kind === 'epic' ? 'rise' : 'jump'; if (kind === 'epic') { r.squatMs = Math.round(this.free! - this.from); r.waitMs = Math.max(0, Math.round(this.t - this.free!)); }
    this.z0 = this.z; this.y0 = this.y; this.u = 0; this.enter('air'); this.out.push({ type: 'launch', kind });
  }

  /** dt: real seconds. z, y: where the road has him; asked only until the leap holds him. */
  tick(dt: number, z: number, y = 0) {
    const L = LEAP, at = this.at, v = this.o.speed; this.since += dt;
    if (this.phase === 'far') { this.z = z; this.y = y; this.pace = 1; if (at.ring - z > L.zone * v) return; this.enter('near'); this.out.push({ type: 'near' }); if (this.duck) this.gather(); }
    switch (this.phase) {
      case 'near': {
        const d = at.ring - this.z; this.y = Math.max(0, y);
        if (this.jumps) { this.pace = 1; this.z = Math.min(at.ring, this.z + v * 1.2 * dt); if (at.ring - this.z < 0.05) this.launch('short'); break; }
        this.pace = Math.max(L.still, clamp(d / (L.slow * v))); this.z += d > 0.02 ? Math.min(d, v * dt * clamp(d / (L.slow * v), 0.02)) : 0;
        if (d < 0.5) this.waited += dt; break;
      }
      case 'gather': {
        const d = at.ring - this.z, full = this.since >= L.full; this.z = Math.min(at.ring, this.z + Math.min(v * (this.free === null ? L.draw : L.late), 2.5 + d * 10) * dt); this.y *= Math.exp(-14 * dt); this.pace = mix(this.pace, L.gather, 1 - Math.exp(-10 * dt));
        this.light = clamp(this.since / L.full); if (full && !this.wasFull) { this.wasFull = true; this.out.push({ type: 'full' }); }
        if (this.free !== null && this.since >= L.least && d < 0.35) this.launch('epic'); break;
      }
      case 'air': {
        const e = this.kind === 'epic', u = this.u, T = this.since, E = L.epic, S = L.short;
        this.pace = e ? T < E.go ? mix(E.up, E.slow, soft((T - E.kick) / (E.hush - E.kick))) : mix(E.slow, E.fast, soft((T - E.go) / (E.rush - E.go))) : u < 0.45 ? mix(S.up, S.top, soft((u - 0.1) / 0.26)) : mix(S.top, S.down, soft((u - 0.6) / 0.22));
        if (e && T >= E.go && !this.darted) { this.darted = true; this.out.push({ type: 'dart' }); }
        const w = this.u = Math.min(1, u + dt * this.pace / (e ? E.time : S.time)), end = e ? at.land : at.far - S.front, low = e ? 0 : -S.hang; this.z = mix(this.z0, end, e ? mix(w, soft(w), E.lean) : w); this.y = 4 * (e ? E : S).high * w * (1 - w) + mix(this.y0, low, w * w);
        this.rush = e ? soft((T - E.go) / 0.16) * (1 - soft((w - 0.74) / 0.24)) : 0;
        if (w >= 0.45 && !this.sawTop) { this.sawTop = true; this.out.push({ type: 'top' }); }
        if (w >= 1) { if (e) this.touch(); else { this.enter('hang'); this.out.push({ type: 'grab' }); } } break;
      }
      case 'hang': this.pace = 0.8; this.y = -L.short.hang - 0.12 * Math.exp(-this.since * 5) * Math.sin(this.since * 16); this.light *= Math.exp(-3 * dt); if (this.since >= L.short.hold) { this.enter('climb'); this.out.push({ type: 'climb' }); } break;
      case 'climb': {
        const k = clamp(this.since / L.short.climb); this.pace = 1; this.y = mix(-L.short.hang, 0, soft(k / 0.72)) + 0.28 * Math.sin(Math.PI * clamp((k - 0.4) / 0.6)); this.z = mix(at.far - L.short.front, at.far + L.short.on, soft((k - 0.45) / 0.55)); if (k >= 1) this.touch(); break;
      }
      case 'down': { const s = this.kind === 'epic' ? 1 : 0.45; this.y = 0; this.pace = this.since < L.stop * s ? 0.05 : mix(0.75, 1, soft(this.since / L.down)); this.light *= Math.exp(-4 * dt); if (this.since >= L.down * s) { this.enter('done'); this.pace = 1; } break; }
      case 'done': this.light *= Math.exp(-4 * dt); if (this.since >= L.deaf) this.tell(); break;
    }
  }
  private touch() { this.y = 0; this.u = 1; this.rush = 0; this.enter('down'); this.out.push({ type: 'touch', kind: this.kind }); }
  drain(): LeapEvent[] { return this.out.splice(0); }
}
/** How often the gesture was taken for something else. */
export const misread = (r: LeapReport) => r.early + r.again + r.knees;
const OWN = new Set(['near', 'gather', 'full', 'launch', 'dart', 'top', 'grab', 'climb', 'touch', 'report']);
/** Among the events of a road: one of the leap. */
export const isLeap = (e: { type: string }): e is LeapEvent => OWN.has(e.type);
