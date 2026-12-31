/** Lays out what stands still: the city of chapter 0 and the rubble of chapter 2. Pure; chance only from `rnd`. `m` = which side is the narrow one, +1 = +x. */
import { clamp } from '../../comun/util.ts';
import type { Tempo } from '../tuning.ts';
import { HIGH, LOW, WIDE, type Block, type BlockKind } from '../types.ts';

type Side = -1 | 1;
export interface Dot { x: number; y: number; z: number }
/** One of the two ways through a pattern, as a line through the air. */
export interface Way { easy: boolean; pattern: Pattern; points: Dot[] }
export interface Bite { z: number; side: Side }
export interface Course { walls: Block[]; sparks: Dot[]; cages: Dot[]; ways: Way[]; bites: Bite[]; /** where each pattern begins */ order: { name: Pattern; z: number }[]; /** the good line of chapter 2 */ line: Dot[]; end: number }
export type Pattern = 'split' | 'low' | 'bridge' | 'pillar' | 'canyon' | 'slalom' | 'weave';
export const PATTERNS: readonly Pattern[] = ['split', 'low', 'bridge', 'pillar', 'canyon', 'slalom', 'weave'];

/** Seconds of chapter 0 in which the middle stays free; how much shorter the pauses get towards its end. */
export const EARLY = 11.9, DENSE = 0.85;

/** Towers stand far below the tube; the tall ones cannot be flown over. */
export const FOOT = -14, TALL = 14;
type P3 = readonly [t: number, x: number, y: number];
const smooth = (k: number) => k * k * (3 - 2 * k);
/** The place on a line of points at `t`. */
function along(p: readonly P3[], t: number): [number, number] {
  if (t <= p[0][0]) return [p[0][1], p[0][2]];
  for (let i = 1; i < p.length; i++) if (t <= p[i][0]) { const a = p[i - 1], b = p[i], k = smooth((t - a[0]) / (b[0] - a[0])); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  const l = p[p.length - 1]; return [l[1], l[2]];
}
export const block = (kind: BlockKind, x: number, y: number, z: number, hx: number, hy: number, hz: number, seed: number): Block => ({ id: 0, kind, x, y, z, hx, hy, hz, tip: 0, seed });
const empty = (): Course => ({ walls: [], sparks: [], cages: [], ways: [], bites: [], order: [], line: [], end: 0 });

/** A deck without the same card twice in a row. */
function deck<T>(all: readonly T[], rnd: () => number): () => T {
  let left: T[] = [], last: T | null = null;
  return () => { if (!left.length) left = [...all]; let i = Math.floor(rnd() * left.length); if (left[i] === last) { if (left.length === 1) left.push(...all); i = left.findIndex(c => c !== last); } return last = left.splice(i, 1)[0]; };
}

/** Chapter 0: `z0` = where the chapter begins. */
export function city(rnd: () => number, T: Tempo, z0: number): Course {
  const c = empty(), v = T.speed[0], draw = deck(PATTERNS, rnd), long = T.long[0], at = (t: number) => z0 + t * v;
  let t = 4.1, n = 0, before: Pattern | null = null; const soft = deck<Pattern>(['split', 'low', 'pillar'], rnd);
  // The first cage hangs in the open: the sword is met before the walls.
  const s0: Side = rnd() < 0.5 ? -1 : 1; c.cages.push({ x: s0 * 1.8, y: 1, z: at(3.1) });
  for (let i = 0; i < 4; i++) c.sparks.push({ x: s0 * 0.45 * (i + 1), y: 0.2, z: at(2.3 + i * 0.2) });
  while (true) {
    // At first whoever does nothing yet flies past everything.
    const early = t < EARLY; let name = early ? soft() : draw(); while (name === before) name = draw(); before = name;
    const d = clamp((t - 4) / (long - 8)), m: Side = rnd() < 0.5 ? -1 : 1, R = T.room, z = (dt: number) => at(t + dt * R), j = (rnd() - 0.5) * 0.6;
    const tower = (dt: number, x: number, hx: number, top = TALL, hz = 2.2) => c.walls.push(block('tower', x * m, (top + FOOT) / 2, z(dt), hx, (top - FOOT) / 2, hz, rnd()));
    const way = (easy: boolean, lights: number, from: number, to: number, ...p: P3[]) => {
      c.ways.push({ easy, pattern: name, points: p.map(([dt, x, y]) => ({ x: x * m, y, z: z(dt) })) });
      for (let i = 0; i < lights; i++) { const dt = from + (to - from) * i / (lights - 1), [x, y] = along(p, dt); c.sparks.push({ x: x * m, y, z: z(dt) }); }
    };
    const cage = (dt: number, x: number, y: number) => { if (n < 3 || rnd() < T.cages) c.cages.push({ x: x * m, y, z: z(dt) }); };
    c.order.push({ name, z: z(0) });
    let len = 0.5;
    if (early && name === 'split') {
      tower(0, 2.9 + j * 0.5, 1.75); tower(0.05, 10.3, 2.1);
      way(false, 8, -0.8, 0.6, [-0.9, 4, 0], [-0.2, 6.5, 0.2], [0.7, 6.5, 0.6]); way(true, 4, -0.5, 0.3, [-0.7, -1, 0], [0, -2, 0], [0.4, -2, 0]); cage(0.75, 6.4, 1.6);
    } else if (early && name === 'low') {
      tower(0, 5.4, 4.2, 0.8 + j, 2.6);
      way(false, 8, -0.55, 0.75, [-0.6, 3.2, 0.2], [-0.05, 3.8, 3.7], [0.2, 3.8, 3.7], [0.9, 3.6, 0.8]); way(true, 4, -0.4, 0.4, [-0.6, -1, 0], [0, -1.8, 0], [0.5, -1.8, 0]); cage(0.75, 3.8, 2.6);
    } else if (name === 'split') {
      // A tower in the middle: wide on one side, a slit on the other.
      tower(0, -0.4 + j, 2.4); tower(0.05, 8.5 + j, 2.8 + 0.2 * d);
      if (d > 0.35) { tower(1.05, -7.9, 2.4); len = 1.3; }
      way(false, 8, -0.8, 0.6, [-0.9, 2.4, 0], [-0.2, 3.85 + j, 0.2], [0.7, 3.85 + j, 0.6]); way(true, 4, -0.5, 0.3, [-0.7, -4.6, 0], [0, -5.9, 0], [0.4, -5.4, 0], [1.05, -3.6, 0]); cage(0.75, 3.85 + j, 1.6);
    } else if (name === 'low') {
      // A broad house: round it, or over its roof with one beat of the wings.
      tower(0, 0.9, 4.6, 0.8 + j, 2.6); if (d > 0.5) { tower(1.2, -8.2, 2.6); len = 1.4; }
      way(false, 8, -0.55, 0.75, [-0.6, 0.9, 0.2], [-0.05, 0.9, 3.7], [0.2, 0.9, 3.7], [0.9, 0.9, 0.8]); way(true, 4, -0.4, 0.4, [-0.6, -5, 0], [0, -6.2, 0], [0.5, -5.8, 0], [1.2, -3.6, 0]); cage(0.75, 0.9, 2.6);
    } else if (name === 'bridge') {
      // A beam across: under it by a dive, over it by a beat of the wings.
      const y = 0.5 + j * 0.5; c.walls.push(block('bridge', 0, y, z(0), WIDE + 5, 1.3, 1.6, rnd()));
      if (d > 0.3) { tower(1.25, 0.8, 2.3); len = 1.5; }
      way(false, 7, -0.55, 0.6, [-0.6, -2.5, 0.2], [-0.05, -2.5, 3.8], [0.2, -2.5, 3.8], [0.9, -3.4, 0.8], [1.4, -3.6, 0]); way(true, 5, -0.35, 0.35, [-0.8, 2, 0], [-0.3, 2, -3.4], [0.3, 3, -3.4], [0.9, 5, -0.8], [1.25, 5.4, 0]); cage(0.7, -2.7, 2.7);
    } else if (name === 'pillar') {
      // A gate with a pillar in it.
      c.walls.push(block('arch', 0.9 * m, 0.2, z(0), 6.6, 4, 1.7, rnd())); tower(0, 2.5 + j * 0.5, 1.25, TALL, 1.5);
      if (d > 0.45) { tower(1.2, -3.6, 2.3); len = 1.4; }
      way(false, 8, -0.8, 0.6, [-0.9, 3.5, 0], [-0.2, 5.55, 0.2], [0.8, 5.55, 0.4]); way(true, 4, -0.5, 0.3, [-0.7, -1, 0], [0, -2.2, 0], [0.4, -1.2, 0], [1.2, 1, 0]); cage(0.75, 5.6, 1.4);
    } else if (name === 'canyon') {
      // Two long walls with a bend; outside there is air.
      const h = 0.46 * R * v; tower(0.5, -1.2, 2.2, TALL, h); tower(0.5, 8.1, 3.2, TALL, h); tower(1.52, 0.6, 2.6, TALL, h); tower(1.52, 10, 2.9, TALL, h); if (d > 0.3) tower(1.3, -7.7, 1.9);
      way(false, 12, -0.4, 1.95, [-0.6, 1.8, 0], [0, 2.95, 0], [0.7, 3, 0.2], [1.3, 5, 0.3], [2, 5.15, 0.4]); way(true, 5, -0.2, 1, [-0.5, -5, 0], [0, -6.4, 0], [0.6, -5.8, 0], [1.2, -4.1, 0], [2, -4, 0]); cage(2.25, 4.9, 1.4); len = 2.2;
    } else if (name === 'slalom') {
      // Sway between them, or straight on along the edge.
      const k = d > 0.5 ? 3 : 2; for (let i = 0; i < k; i++) tower(i * 1.3, (i % 2 ? -1 : 1) * 3.3, 3.5);
      way(false, 6 + 3 * k, -0.5, (k - 1) * 1.3 + 0.4, [-0.8, 6.8, 0], [-0.2, 8.05, 0], [(k - 1) * 1.3 + 0.5, 8.05, 0]); way(true, 4, -0.3, 0.9, [-0.5, -2.6, 0], [0, -3.4, 0], [1.3, 3.4, 0], ...(k > 2 ? [[2.6, -3.4, 0] as const] : [])); cage((k - 1) * 1.3 + 0.55, 7.4, 1.2); len = (k - 1) * 1.3 + 0.4;
    } else {
      // Roofs of half the width, one after the other: over both, or round them.
      tower(0, 4.7, 4.4, 0.7, 2.4); tower(1.55, -4.7, 4.4, 0.7, 2.4);
      way(false, 11, -0.5, 1.8, [-0.6, 1.4, 0.2], [-0.05, 1.4, 3.6], [0.2, 1.4, 3.6], [0.75, 0, 1], [1.45, -1.4, 3.6], [1.7, -1.4, 3.6], [2.3, -1.4, 1]); way(true, 3, -0.3, 0.4, [-0.6, -3, 0], [0, -4.2, 0], [0.4, -3.8, 0], [1.55, 4.2, 0]); cage(0.8, 0, 2.1); len = 1.9;
    }
    n++; t += len * R; const gap = (1.75 - DENSE * d) * R;
    if (t + gap + 0.8 * R > long) break;
    // Lone towers at the edge in the pauses: whoever hugs the edge must look, too.
    const e: Side = rnd() < 0.5 ? -1 : 1; if (n > 1 && name !== 'canyon' && name !== 'slalom') c.walls.push(block('tower', e * 9.4, 0, at(t + gap * 0.5), 1.7, TALL, 1.8, rnd()));
    t += gap;
  }
  c.end = at(Math.max(t + 1, long - 1.5));
  // Out of the city, up to the dragon: something to follow until he turns round.
  const e: Side = rnd() < 0.5 ? -1 : 1; for (let i = 0; i < 8; i++) c.sparks.push({ x: e * 3 * Math.sin(i * 0.45), y: -0.3, z: c.end + (i * 0.24 - 0.4) * v });
  return sort(c);
}

/**
 * Chapter 2: here the choice is the speed. Broad roofs hang at his height: a dive goes under them and falls faster, round them it is slow; floors lie below: no dive there; pillars he goes round.
 * `line` = the good line of somebody who dives. Laid for the longest fall; whoever is faster does not see the end of it.
 */
export function fall(rnd: () => number, T: Tempo, z0: number): Course {
  const c = empty(), v = T.speed[2], long = T.long[1], at = (t: number) => z0 + t * v, draw = deck<'roof' | 'floor' | 'post'>(['roof', 'floor', 'roof', 'post', 'roof', 'post', 'roof'], rnd);
  let t = 2.9, n = 0, x = 0, y = 0, bite = 7.5, side: Side = rnd() < 0.5 ? -1 : 1, last = '';
  c.line.push({ x, y, z: at(0) }, { x, y, z: at(1.6) });
  while (t < long) {
    const d = clamp((t - 3) / 22), wave = (1.45 - 0.3 * d) * T.room, px = x;
    if (t >= bite) {
      // Room on both sides of a bite: only the lights that show the safe half.
      if (rnd() < 0.7) side = -side as Side; x = side * (4.2 + rnd()); y = 0; const z = t + 0.2; c.bites.push({ z: at(z), side }); c.line.push({ x, y, z: at(z) });
      for (let i = 0; i < 5; i++) c.sparks.push({ x: px + (x - px) * smooth(Math.min(1, i / 3)), y: 0, z: at(z - 0.5 + i * 0.17) });
      bite = t + T.BITE.every; last = 'bite'; t = z + 1 + wave * 0.5; n++; continue;
    }
    let kind = n ? draw() : 'roof'; if (kind === 'floor' && last === 'roof' && rnd() < 0.5) kind = 'roof'; const z = at(t), free: Side = Math.abs(px) > 1.5 ? (px > 0 ? -1 : 1) : rnd() < 0.5 ? -1 : 1;
    if (kind === 'roof') {
      x = clamp(px, -4.2, 4.2); y = -3.4; c.walls.push(block('rubble', x - free * 0.5, 1.1, z, 3.1 + 0.6 * d, 1.5, 1.4, rnd()));
      for (let i = 0; i < 5; i++) c.sparks.push({ x, y, z: at(t + (i - 1.5) * 0.17) });
    } else if (kind === 'floor') { y = 0; c.walls.push(block('rubble', clamp(px, -4, 4), -3.7, z, 4 + d, 1.5, 1.4, rnd())); if (n % 2) for (let i = 0; i < 3; i++) c.sparks.push({ x, y: 0.4, z: at(t + (i - 1) * 0.17) }); }
    else { y = 0; const r = 2 + 0.3 * rnd(); x = clamp(px + free * (r + 2 + 0.6 * rnd()), -7, 7); c.walls.push(block('rubble', px, -1.5, z, r, 2.5, r * 0.7, rnd())); for (let i = 0; i < 4; i++) c.sparks.push({ x, y: 0, z: at(t + (i - 1.5) * 0.17) }); }
    c.line.push({ x, y, z });
    // Loose stones on the other side: the way round stays open.
    for (let i = 0, k = Math.round(d * 1.4 + rnd()); i < k; i++) {
      const r = 0.9 + 0.8 * rnd(), q = block('rubble', px - free * (4.8 + 3 * rnd()), LOW + 1 + rnd() * (HIGH - LOW - 2), at(t + (rnd() - 0.5) * 0.4), r, r, r * 0.8, rnd());
      if (Math.abs(q.x) < WIDE && Math.abs(q.x - x) > r + 1.6 && Math.abs(q.x - px) > r + 1.6) c.walls.push(q);
    }
    if (n === 3 || n === 9) c.cages.push({ x: x * 0.85, y: 2.2, z: at(t + wave * 0.5) });
    last = kind; n++; t += wave;
  }
  c.end = at(long); return sort(c);
}
/** Nothing to collect inside a wall: the lead-in of one pattern may reach the end of another. */
const buried = (c: Course, s: Dot) => c.walls.some(b => { if (Math.abs(s.z - b.z) > b.hz + 0.5) return false; const ax = Math.abs(s.x - b.x), ay = Math.abs(s.y - b.y); return b.kind === 'arch' ? ax > b.hx - 0.7 || ay > b.hy - 0.6 : ax < b.hx + 0.7 && ay < b.hy + 0.6; });
const sort = (c: Course) => { c.sparks = c.sparks.filter(s => !buried(c, s)); c.cages = c.cages.filter(s => !buried(c, s)); const by = (a: Dot, b: Dot) => a.z - b.z; c.walls.sort((a, b) => a.z - a.hz - (b.z - b.hz)); c.sparks.sort(by); c.cages.sort(by); return c; };
