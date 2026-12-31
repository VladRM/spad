/** The way of the light on the plate: straight, and from dish to dish. Pure geometry, no state. */
import type { Mirror } from '../types.ts';
import { DISH } from '../tuning.ts';

export interface P { x: number; y: number }
export const RAD = Math.PI / 180;
/** Half of the plate, and a little. */
const W = 16.5, H = 9.5;
export const angleTo = (ax: number, ay: number, bx: number, by: number) => Math.atan2(by - ay, bx - ax) / RAD;
/** The short way from one direction to another, -180..180. */
export const turn = (from: number, to: number) => { const d = (((to - from) % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
/** How far along the ray a point lies; how far beside it. */
export const along = (o: P, degrees: number, p: P) => (p.x - o.x) * Math.cos(degrees * RAD) + (p.y - o.y) * Math.sin(degrees * RAD);
export const beside = (o: P, degrees: number, p: P) => Math.abs((p.y - o.y) * Math.cos(degrees * RAD) - (p.x - o.x) * Math.sin(degrees * RAD));
export const at = (o: P, degrees: number, d: number): P => ({ x: o.x + Math.cos(degrees * RAD) * d, y: o.y + Math.sin(degrees * RAD) * d });
/** Way to the edge of the plate. */
export function edge(o: P, degrees: number) {
  const c = Math.cos(degrees * RAD), s = Math.sin(degrees * RAD), x = Math.abs(c) < 1e-9 ? Infinity : ((c > 0 ? W : -W) - o.x) / c, y = Math.abs(s) < 1e-9 ? Infinity : ((s > 0 ? H : -H) - o.y) / s;
  return Math.max(0.5, Math.min(x, y));
}
/** Distance of a point from a piece of the way. */
export function off(a: P, b: P, p: P) {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k);
}
/** The first dish on a ray. From the hero only those before the tower; from a dish all the others. */
export function meets(dishes: readonly Mirror[], o: P, degrees: number, room: number, not: readonly number[], front: boolean): Mirror | null {
  let best: Mirror | null = null, least = Infinity;
  for (const m of dishes) { if (not.includes(m.id) || (front && !m.front)) continue; const d = along(o, degrees, m); if (d > 0.5 && d < least && beside(o, degrees, m) < m.size + room) { least = d; best = m; } }
  return best;
}
export interface Way { path: P[]; /** dishes it goes over, in order */ dishes: number[]; /** got to the one who hides */ found: boolean }
/** From the first dish on: each one throws the light in the direction of its `degrees`, at most three times. `him` = the piece of the dragon that can be found there. */
export function follow(dishes: readonly Mirror[], first: Mirror, him: P | null, near: number): Way {
  const way: Way = { path: [{ x: first.x, y: first.y }], dishes: [first.id], found: false }; let m = first;
  for (let n = 1; ; n++) {
    const next = n < DISH.jumps ? meets(dishes, m, m.degrees, 0, way.dishes, false) : null, d = him && beside(m, m.degrees, him) < near ? along(m, m.degrees, him) : -1;
    if (d > 0 && (!next || d < along(m, m.degrees, next))) { way.found = true; way.path.push({ x: him!.x, y: him!.y }); return way; }
    if (!next) { way.path.push(at(m, m.degrees, edge(m, m.degrees))); return way; }
    way.path.push({ x: next.x, y: next.y }); way.dishes.push(next.id); m = next;
  }
}
