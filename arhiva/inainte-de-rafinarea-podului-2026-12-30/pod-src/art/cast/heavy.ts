/**
 * What the dead, heavy things of the road share (docs/POD.md: "It's a thing? Get out of its way."; after src/drum-nou/art/cast/heavy.ts): wheel, trolley, column, girder. No eyes, no lamp, no glow: matte stone, dull bronze.
 * How they look: heavy-mat.ts and blender/pod_cast.py; here is the way they come: tumbling when thrown, the bump of the landing, the knock.
 * Every thing has ONE size from the first sight to the last (Vlad, 2026-12-29: larger far away "looks silly"); it grows on the screen only because it comes nearer. art/size.test.ts keeps it so.
 */
import { Matrix4, type Quaternion } from 'three';
import { LANDS } from '../../types.ts';
import { clamp, DUST, hash, mix, rnd, smooth, type P3, type Tone } from '../../../drum-nou/art/things-ink.ts';
import { Many } from '../../../drum-nou/art/things-solid.ts';
import { Memory, V, type Frame, type Kit, type Thing } from './kit.ts';

/** Splinters: broken stone, dull bronze. */
export const GRAVEL: Tone = [0.30, 0.27, 0.34], SCRAP: Tone = [0.24, 0.12, 0.06];
const M = new Matrix4(), S = V();
/** Draws one, stretched by its own three axes: `long` along x, `thick` across. */
export const place = (m: Many, p: P3, q: Quaternion, long: number, thick = long) => { const i = m.put(p, q, 1); m.mesh.setMatrixAt(i, M.compose(p, q, S.set(long, thick, thick))); return i; };

/** `turn` = how far it has rolled, `was` = where it was then. */
export interface Mind { seed: number; puff: number; landed: number; hit: boolean; hz: number; side: -1 | 1; z0: number; turn: number; was: number; foot: number; falling: boolean; /** where it was last seen before it was decided, and how much the hero held it up */ vx: number; vz: number; vyaw: number; held: number; /** 1 = his shield is between them */ guard: number; /** how much he stands in its way, softened */ on: number; /** real seconds since the touch; how long the rules wait after it */ late: number; wait: number; /** how fast it came */ v: number }
export const memory = () => new Memory<Mind>(() => ({ seed: 0, puff: 0, landed: -1, hit: false, hz: 0, side: 1, z0: 0, turn: 0, was: 0, foot: 0, falling: false, vx: 0, vz: 0, vyaw: 0, held: 0, guard: 0, on: 0, late: 0, wait: 0, v: 6 }), (m, o) => { m.seed = hash(o.id, 5) * 3 + 3; m.puff = 0; m.landed = o.thrown && o.k < LANDS ? -1 : 9; m.hit = false; m.hz = 0; m.side = o.x > 0.1 ? 1 : o.x < -0.1 ? -1 : o.id % 2 ? 1 : -1; m.z0 = m.was = o.z; m.turn = m.seed; m.foot = 0; m.falling = false; m.vx = o.x; m.vz = o.z; m.vyaw = m.held = m.guard = m.on = m.late = 0; m.wait = 0.26; m.v = 6; });
/** Turns as far as it has moved, without slipping; `r` = its radius on the screen now. */
export const roll = (m: Mind, z: number, r: number) => { m.turn += (z - m.was) / Math.max(0.05, r); m.was = z; return m.turn; };
/** The same for what comes by itself (`m.z0` = where the rules had it): braked before him it still turns towards him. */
export const onward = (o: Thing, m: Mind, z: number, r: number) => { if (o.state === 'passed' || o.state === 'hit') return roll(m, z, r); m.turn += (o.z - m.z0) / Math.max(0.05, r); m.z0 = o.z; m.was = z; return m.turn; };
/** 1 far away .. 0: from 0.95 s before the touch on the street behind it is no longer calmed. Never for sizes. */
export const distant = (o: Thing) => (o.state === 'coming' || o.state === 'near' ? smooth(o.left, 0.95, 2.4) : 0);
/** The same for the things in one lane: 1 until 1.3 s before the touch, 0 from 0.7 s on. Never for sizes. */
export const remote = (o: Thing) => (o.state === 'coming' || o.state === 'near' ? smooth(o.left, 0.7, 1.3) : 0);
/** Thrown and still in the air: 1 at the hand .. 0 at the landing. */
export const flying = (o: Thing) => (o.thrown && o.k < LANDS && o.state === 'coming' ? 1 - clamp(o.k / LANDS) : 0);
/** After the landing it rocks and comes to rest: -1..1, fading. */
export const settling = (m: Mind) => (m.landed >= 0 && m.landed < 1.1 ? Math.sin(m.landed * 15) * Math.exp(-m.landed * 4.2) : 0);
const P = V();
/** Dust along the ground, `wide` = half its width. */
export const dust = (kit: Kit, x: number, z: number, wide: number, n: number, size: number, on = 0) => { for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1; kit.bits.puff(P.set(x + u * wide, 0.1 + size * 0.45, z - 0.2), u * 2 + rnd(-0.5, 0.5), rnd(0.3, 1), on + rnd(-1, 0.5), DUST, size * rnd(0.6, 1.3), rnd(0.35, 0.6)); } };
/** The first picture after the landing: a heavy bump. Returns the hop that follows, in units. */
export const landing = (kit: Kit, o: Thing, m: Mind, f: Frame, wide: number, chips: Tone | null, weight = 1) => {
  if (flying(o) > 0) return 0; if (m.landed < 0) { m.landed = 0; dust(kit, o.x, o.z, wide, 14, 0.5 * weight); if (chips) kit.chips.burst(P.set(o.x, 0.2, o.z - 0.2), 12, chips, 3.4, 3, 0, 0.1, 0.8, 0, wide * 0.6); } else m.landed += f.g;
  // heavy: it comes down once more, sooner than one thinks
  const s = m.landed; return s < 0.22 ? Math.sin(s / 0.22 * Math.PI) * 0.2 : s < 0.34 ? Math.sin((s - 0.22) / 0.12 * Math.PI) * 0.06 : 0;
};
/** He ran into it: once, splinters and dust; from there the thing is thrown aside. */
export const knock = (kit: Kit, o: Thing, m: Mind, f: Frame, y: number, chips: Tone) => {
  if (m.hit) return; m.hit = true; m.hz = m.vz; const d = o.x - f.hero.x; if (Math.abs(d) > 0.2) m.side = d > 0 ? 1 : -1;
  kit.chips.burst(P.set(f.hero.x, y, Math.max(m.hz - 0.5, f.hero.z + 0.2)), 16, chips, 4.5, 2.5, f.speed * 0.5, 0.13, 0.7, 0, 0.3); for (let i = 0; i < 5; i++) kit.bits.puff(P.set(f.hero.x + rnd(-0.9, 0.9), rnd(0.05, 0.35), m.hz), rnd(-2, 2), rnd(0.3, 1.2), f.speed * 0.5, DUST, rnd(0.25, 0.42), 0.5);
};
/**
 * The rules decide a little after the touch (a move just after it still counts), and until then the thing must not run through him. So from `reach` on it is braked softly, once, and then the gap closes evenly:
 * it is `stop` before him exactly when they decide. `on` 0..1 = how much he stands in its way now.
 * From there it goes on without a jump: past him when he got away, back from him when not. Returns where it is seen.
 */
export const press = (o: Thing, m: Mind, f: Frame, reach: number, stop: number, on: number) => {
  if (o.state === 'passed') return o.z + m.held * (1 - smooth(o.since, 0, 0.14)); if (o.state === 'hit') return m.vz;
  const d = o.z - f.hero.z; m.on = d > reach ? on : m.on + (on - m.on) * Math.min(1, f.dt * (on < m.on ? /* let go softly: no leap under him when he jumps */ 11 : 22)); if (o.left <= 0) m.late += f.dt; else if (d > reach) { m.v = d / o.left; m.wait = f.speed > 6.3 ? 0.04 : 0.26; }
  let z = o.z; if (d < reach && m.on > 0.001) {
    // `u` = the share of the time that is left, 1 at `reach` .. 0 at the decision
    const v = m.v, whole = reach / v + m.wait, u = clamp((o.left > 0 ? o.left + m.wait : m.wait - m.late) / whole), b = clamp((v * whole / (reach - stop) - 1) / 5);
    z = mix(o.z, Math.max(o.z, f.hero.z + stop + (reach - stop) * ((1 - b) * u + b * u ** 6)), m.on);
  }
  m.held = z - o.z; m.vz = z; m.vx = o.x; return z;
};
/** How far off his shield keeps it, `room` when it is up. */
export const guarded = (m: Mind, f: Frame, room: number) => (m.guard += ((f.v.hero.shield ? 1 : 0) - m.guard) * Math.min(1, f.g * 14)) * room;
/** 0..1 in the first fifth of a second: it comes out of the haze (the girder: down from above). What is thrown comes from a hand. */
/** 1 = another heavy thing rolls right before it: it stays deep in the haze, or it would seem to lie on top of that one. */
export const covered = (o: Thing, f: Frame) => { let c = 0; if (o.state === 'coming') for (const x of f.v.things) if (x !== o && (x.kind === 'wheel' || x.kind === 'trolley') && x.state !== 'passed' && x.state !== 'hit' && x.z < o.z - 4) c = Math.max(c, 1 - smooth(Math.abs(x.x - o.x), 1.2, 2.2)); return c * smooth(o.left, 1, 1.4); };
export const appear = (o: Thing) => (o.state === 'coming' && !o.thrown ? smooth(o.since, -0.02, 0.2) : 1);
/** Its shadow leaves with it: 1 .. 0 as it falls behind him, `z` = where it is seen. */
export const leaving = (o: Thing, f: Frame, z: number) => (o.state === 'passed' || o.state === 'hit' ? smooth(z - f.hero.z, -2, -0.5) * (1 - (o.state === 'hit' ? smooth(o.since, 0.45, 0.8) : smooth(o.since, 0.15, 0.35))) : 1);
/** 0..1: how hard it is pressing against him now; it trembles with it. */
export const strain = (o: Thing, m: Mind) => (o.state === 'passed' || o.state === 'hit' ? 0 : smooth(m.held, 0.3, 1.6));
/** How much he stands in the way of a thing in a lane, `half` = half its width. */
export const inWay = (o: Thing, f: Frame, half: number) => (o.left < 1.2 ? 1 - smooth(Math.abs(o.x - f.hero.x), half * 0.55, half + 0.35) : 0);
/** Two shadows: a wide soft one, a dark tight one where it touches the stones. */
export const ground = (kit: Kit, x: number, z: number, wide: number, long: number, high: number, dark = 1) => { kit.shade(x, z, wide, long, high, dark * 0.7); kit.shade(x, z, wide * 0.78, long * 0.55, high * 3, dark); kit.shade(x, z, wide * 0.6, long * 0.34, high * 5, dark); };
export const GONE = 0.9;
