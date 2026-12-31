/**
 * The pups in the tower (chapter 2): where they are and how they turn. flock.ts draws them.
 *   fall    they fall with him, half a second ahead and to both sides, near the wall: small because they are farther, never over the hole, the sun or him. As skydivers do: now in profile, wings laid close, now on their backs with their faces to us, a somersault in between
 *   holes   every floor and every arm of the clock leaves them only the room it leaves him: the nearer it is, the more they draw together, through it, and apart again
 *   fight   out of the way of the great dragon; when the sword strikes they dart ahead and spit light, too
 *   rise    all in one wide ring round him, up and up, faces to us, each on a thread of light; now and then one loops
 * Places are x, y of the picture and z as seen from him.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, hash, mix, smooth } from '../../drum-nou/art/things-ink.ts';
import type { Block, FlightView, Mate, Shot } from '../types.ts';
import { LIFT, rise, side, type Air } from '../view/part.ts';

const /** the wall, and the middle of the shaft */ ROOM = 11.2, MID = LIFT + 0.5, F = new Vector3(), U = new Vector3(), X = new Vector3(), M = new Matrix4(), TURN = new Quaternion(), ACROSS = new Vector3(1, 0, 0);
/** On the screen, row by row: how far to the side, how high (-1..1), how deep before the eye. */
const ROWS = [[0.60, 0.10, 13.4], [0.68, -0.32, 12.2], [0.60, 0.48, 14.6]] as const;
/** Where the picture has them, by place in the flock: their shots begin there (view/fx-ribbon.ts). */
const SEEN = Array.from({ length: 6 }, () => new Vector3());
export function saw(m: Mate, p: Vector3) { SEEN[m.slot % 6].copy(p); }
export const seen = (m: Mate, o: Vector3) => o.copy(SEEN[m.slot % 6]);
/** The one who has shot this: the nearest by the rules. */
export function shooter(v: FlightView, q: Shot, o: Vector3) { let best: Mate | null = null, d = Infinity; for (const m of v.mates) { const e = Math.abs(m.x - q.x) + Math.abs(m.y - q.y); if (m.state !== 'lost' && e < d) { d = e; best = m; } } if (!best) return false; o.copy(SEEN[best.slot % 6]); return true; }

/** Where he wants to be. `k` 0 falling .. 1 rising; i of n: his number in the ring. */
export function station(m: Mate, i: number, n: number, v: FlightView, a: Air, k: number, seed: number, o: Vector3) {
  const f = v.flyer, c = a.camera, e = c.matrixWorld.elements, s = m.slot % 2 ? 1 : -1, row = ROWS[(m.slot >> 1) % 3], t = a.t, high = Math.tan(c.fov * Math.PI / 360), wide = high * c.aspect; let x: number = row[0], y: number = row[1], d: number = row[2], over = 1;
  // the great dragon has his side for himself: they all go over to the other
  const from = v.gulp?.from; if (from) x += 0.14; if (from === 'below') { y = Math.max(y, 0) + 0.18; if ((a.sun.at.x > f.x) === (s > 0)) { over = -1; x -= 0.17; y += 0.14; } } else if (from && (from === 'left') === (s > 0)) { over = -1; x -= 0.17; y += 0.14; }
  x = s * over * (x + 0.05 * Math.sin(t * 0.9 + seed)); y += 0.07 * Math.sin(t * 1.3 + seed * 2.1); d += 0.8 * Math.sin(t * 0.7 + seed * 1.3) - 0.4 * (v.stretch === 'dive' ? 1 : 0);
  // the axes of the eye: right is -x of the world, he looks along his own -z
  for (;;) { o.set(c.position.x - e[0] * x * wide * d + e[4] * y * high * d - e[8] * d, c.position.y - e[1] * x * wide * d + e[5] * y * high * d - e[9] * d, c.position.z - e[2] * x * wide * d + e[6] * y * high * d - e[10] * d - f.z); if (d < 6 || Math.hypot(o.x, o.y - MID) < ROOM) break; d -= 0.7; }
  if (k > 0) { const w = angle(i, n, t), out = a.way.out; X.set(f.x * 0.55 + Math.cos(w) * (6.9 + 3 * out), f.y * 0.5 + LIFT + 1.9 + Math.sin(w) * (4.3 + 2 * out), 3.6 + 2.2 * Math.sin(w * 0.5 + seed)); o.lerp(X, k); } return o;
}
const angle = (i: number, n: number, t: number) => t * 1.25 + i / Math.max(1, n) * Math.PI * 2;

/** What stands in the way leaves less and less room the nearer it is. o: x, y of the picture, z as seen from him. */
export function squeeze(v: FlightView, o: Vector3) {
  const f = v.flyer, z = f.z + o.z; for (const b of v.blocks) { const far = Math.abs(b.z - z); if (far > 13 || b.broken !== undefined) continue; const by = b.y + LIFT, x = o.x - b.x, y = o.y - by, more = Math.max(0, far - b.hz - 0.6);
    if (b.kind === 'floor') { /* along the lower rim: over his head he must see where the sun goes on */ const r = b.hx - 0.8 + 0.62 * more, w = Math.min(y, Math.max(y - 4, -0.9 + 0.55 * more)), d = Math.hypot(x, w); if (d > r) { o.x = b.x + x / d * r; o.y = by + w / d * r; } else o.y = by + w; }
    else if (b.kind === 'arm' || b.kind === 'tail') beam(b, f.x, f.y + LIFT, by, more, o);
    else if (b.kind === 'gear') { const r = b.hx + 0.8 - 0.75 * more; if (Math.hypot(x, y) < r) { const u = (f.x - b.x) + x * 0.4, w = (f.y + LIFT - by) * 0.5 + y * 0.8, l = Math.hypot(u, w) || 1; o.x = b.x + u / l * r; o.y = by + w / l * r; } } }
  const d = Math.hypot(o.x, o.y - MID); if (d > ROOM) { o.x *= ROOM / d; o.y = MID + (o.y - MID) * ROOM / d; }
}
/** To the side of the beam on which he goes through. */
function beam(b: Block, hx: number, hy: number, by: number, more: number, o: Vector3) { const t = b.turn ?? 0, nx = -rise(t), ny = side(t), on = (hx - b.x) * nx + (hy - by) * ny < 0 ? -1 : 1, d = ((o.x - b.x) * nx + (o.y - by) * ny) * on, need = b.hy + 1.0 - 0.7 * more; if (d < need) { o.x += nx * on * (need - d); o.y += ny * on * (need - d); } }

/** One who falls, for this moment. face 0 profile .. 1 on his back, his face to us; flip 0..1 through a somersault */
export interface Trick { face: number; flip: number }
/** Everyone by a clock of his own: profile, over, a while on his back, over. In the last dive nobody plays. */
export function trick(t: number, seed: number, busy: number, o: Trick) { const len = 4.6 + 1.2 * Math.abs(hash(seed, 5)), k = (t + seed * 2.7) % len, over = 0.55; o.flip = k < over ? smooth(k / over) : 0; o.face = (1 - smooth(k, len * 0.62, len * 0.62 + 0.5)) * smooth(k, 0.1, 0.45); o.face *= 1 - busy; if (busy > 0.5) o.flip = 0; return o; }
/** s: on which side he is; high: -1..1 how far above the way: he points to where it vanishes. */
export function pose(k: Trick, s: number, dive: number, high: number, vx: number, t: number, seed: number, q: Quaternion) {
  // which way his nose points: towards the middle and down the shaft / at us, a little towards him
  const yaw = mix(s * (2.05 + 0.3 * dive), s * 0.42, k.face), tilt = mix(-0.25 - 0.75 * high, 0.30, k.face) + 0.10 * Math.sin(t * 2.1 + seed), roll = clamp(vx * 0.05, -0.5, 0.5) + 0.16 * Math.sin(t * 1.7 + seed * 1.9) * (1 + k.face);
  F.set(-Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), -Math.cos(yaw) * Math.cos(tilt)); U.set(Math.sin(roll), Math.cos(roll), 0); face(F, U, q); if (k.flip > 0 && k.flip < 1) q.multiply(TURN.setFromAxisAngle(ACROSS, -k.flip * Math.PI * 2)); return q;
}
/** In the ring of the rise: along it, but the face to us. */
export function circle(i: number, n: number, t: number, loop: number, q: Quaternion) { const w = angle(i, n, t); F.set(-Math.sin(w), Math.cos(w) * 0.72, -0.62).normalize(); U.set(Math.cos(w) * 0.25, 1 + 0.25 * Math.sin(w), 0.35); face(F, U, q); if (loop > 0 && loop < 1) q.multiply(TURN.setFromAxisAngle(ACROSS, loop * Math.PI * 2)); return q; }
/** The head looks to -z of its own. */
function face(f: Vector3, up: Vector3, q: Quaternion) { X.crossVectors(f, up).normalize(); U.crossVectors(X, f); return q.setFromRotationMatrix(M.makeBasis(X, U, F.copy(f).negate())); }
