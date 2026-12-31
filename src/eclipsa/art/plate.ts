/**
 * Where things are in the picture. THE FRAME: the plate of the rules (types.ts) itself: x right on the screen, y up, 0,0 = middle of the picture, z towards the eye; the axis of the tower is x = z = 0, the plate stands at z = PLATE.
 * The eye never moves in it: the tower and the world turn and sink before it (`orbit`, `height`). It stands at EYE, below the middle of the picture, and the lens is shifted up, so that the plate stays parallel to the screen (upright walls stay upright)
 * and a point of the plate is seen exactly where the rules have it: screen = x / HALF_W, y / HALF_H. The hero stands on the ray through his point of the plate, NEAR times nearer, so he is seen NEAR times as large as at the tower.
 */
import { Vector3 } from 'three';
import { TOWER } from '../types.ts';

export const RAD = Math.PI / 180, PLATE = TOWER, HALF_H = 9, HALF_W = 16, FOV = 36, /** from the eye to the plate */ FAR = HALF_H / Math.tan(FOV / 2 * RAD), NEAR = 2, /** height of the eye on the plate */ EYE = -2.4, EYE_Z = PLATE + FAR, /** z of the plane in which the hero flies */ HERO_Z = EYE_Z - FAR / NEAR;
/** A point that is seen at x, y of the plate and lies at depth z. */
export function at(o: Vector3, x: number, y: number, z: number) { const k = (EYE_Z - z) / FAR; return o.set(x * k, EYE + (y - EYE) * k, z); }
/** Depth of the ball between the two fires: from before the hero to his jaws, which lie at depth `jaws`. */
export const clashZ = (k: number, jaws: number) => HERO_Z - 5 + (jaws + 0.8 - HERO_Z + 5) * Math.max(0, Math.min(1, k));
/** Where a point is seen on the plate. */
export function seen(o: { x: number; y: number }, p: Vector3) { const k = FAR / Math.max(0.01, EYE_Z - p.z); o.x = p.x * k; o.y = EYE + (p.y - EYE) * k; return o; }
/** A round wall must be so thick to look r wide from here. */
export const thick = (r: number) => EYE_Z * Math.sin(Math.atan(r / FAR));
/** Depth on a round wall that looks r wide, for a thing the rules put at x (plate), before or behind the axis: the ray through x meets that wall. */
export function deep(x: number, r: number, front: boolean) {
  const R = thick(Math.max(r, Math.abs(x) + 1e-3)), s = x / FAR, a = 1 + s * s, b = -EYE_Z * s * s, c = s * s * EYE_Z * EYE_Z - R * R, d = Math.sqrt(Math.max(0, b * b - a * c));
  return (-b + (front ? d : -d)) / a;
}
/** A thing of the rules on the tower: seen at x, y, at distance r from the axis. `more` nearer to the eye. */
export const onTower = (o: Vector3, x: number, y: number, r: number, front: boolean, more = 0) => at(o, x, y, deep(x, r, front) + more);
