/** Screen <-> scene, for clicks on the frozen frame. Pure. */
import type { Vec } from '../track/types.ts';

export interface Box { left: number; top: number; width: number; height: number }
/** The part of `box` a picture fills when shown whole: centred, bars at the sides or above and below. */
export function contain(box: Box, aspect: number): Box {
  const height = Math.min(box.height, box.width / aspect), width = height * aspect;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
}
/**
 * Page position -> scene position. `box` is the element the picture is centred in; the picture on it is already
 * mirrored, as the player sees it, so x only needs scaling. Null outside the picture.
 */
export function sceneAt(x: number, y: number, box: Box, aspect: number): Vec | null {
  const p = contain(box, aspect);
  if (!(p.width > 0 && p.height > 0)) return null;
  const fx = (x - p.left) / p.width, fy = (y - p.top) / p.height;
  return fx < 0 || fx > 1 || fy < 0 || fy > 1 ? null : { x: fx * aspect, y: 1 - fy };
}
export function pageAt(v: Vec, box: Box, aspect: number): { x: number; y: number } {
  const p = contain(box, aspect);
  return { x: p.left + v.x / aspect * p.width, y: p.top + (1 - v.y) * p.height };
}
