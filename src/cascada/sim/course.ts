/** The way up, laid out from the seed: a winding thread of sparks (one good way, never the only one), wheels where it turns, rocks that part the water, and in part 1 what comes at him and at which height. Pure. */
import { clamp, random } from '../../comun/util.ts';
import { LINE, SLIDE, type Tempo } from '../tuning.ts';
import { WIDE, type Rock, type Spark, type Wheel, type Whirl } from '../types.ts';

/** Something that begins when he gets to `y`. */
export type Danger = 'log' | 'pot' | 'claw';
/** `then`: and this one on its heels, so that two answers follow each other. */
export interface Threat { y: number; kind: Danger; then?: Danger }
export interface Course { mid: number; lip: number; /** the crab shows himself */ comes: number; sparks: Spark[]; wheels: Wheel[]; rocks: Rock[]; whirls: Whirl[]; threats: Threat[] }

export function lay(seed: number, T: Tempo): Course {
  const rnd = random(seed * 131 + 7), mid = T.high[0], lip = mid + T.high[1], sparks: Spark[] = [], wheels: Wheel[] = [], rocks: Rock[] = [], whirls: Whirl[] = [], threats: Threat[] = []; let id = 1;
  const wheel = (x: number, y: number, r = 1.25, great = false) => wheels.push({ id: id++, x, y, r, lit: false, since: 0, great });
  const inside = (x: number, y: number) => rocks.some((r) => x > r.x0 - 0.5 && x < r.x1 + 0.5 && y > r.y0 - 0.5 && y < r.y1 + 0.5);
  const spark = (x: number, y: number) => { if (!inside(x, y)) sparks.push({ id: id++, x, y, got: false, since: 0 }); };
  /** Points along the way from corner to corner; it swings a little instead of being drawn with a ruler. */
  const thread = (at: readonly (readonly [number, number])[], gap: number) => {
    for (let i = 1; i < at.length; i++) { const [ax, ay] = at[i - 1], [bx, by] = at[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / gap)); for (let k = i === 1 ? 0 : 1; k <= n; k++) { const q = k / n; spark(ax + (bx - ax) * q, ay + (by - ay) * q + 0.35 * Math.sin(Math.PI * q)); } }
  };
  /** Corners of a zigzag from (x, y) up to `to`; `wide` how far to each side. */
  const zigzag = (x: number, y: number, to: number, wide: number, side: 1 | -1) => {
    const at: [number, number][] = [[x, y]]; for (let s = side; y < to - 2; s = -s as 1 | -1) { const nx = clamp(s * wide * (0.7 + 0.45 * rnd()), -3.9, 3.9), dy = Math.min(to - y, Math.abs(nx - x) * (0.95 + 0.35 * rnd()) + 0.9); at.push([x = nx, y += dy]); } return at;
  };
  const nearest = (at: [number, number][], y: number) => at.reduce((b, p) => (Math.abs(p[1] - y) < Math.abs(b[1] - y) ? p : b), at[0]);

  // ── part 0: wide turns; a wheel at a corner; the water parts round a rock: broad and quiet, or narrow, bright and with the second wheel at its end
  const s0 = rnd() < 0.5 ? 1 : -1, fork = mid * 0.34, top = fork + Math.min(15, mid * 0.2), narrow = rnd() < 0.5 ? 1 : -1;
  const a = zigzag(0.6 * s0, 3, fork - 4, 3, s0), corner = nearest(a, mid * 0.18); wheel(corner[0], corner[1] + 1);
  rocks.push({ id: id++, x0: narrow > 0 ? 0.8 : -2, x1: narrow > 0 ? 2 : -0.8, y0: fork, y1: top });
  thread(a, 1.5); const door = a[a.length - 1]; thread([door, [3.5 * narrow, fork - 0.5], [3 * narrow, fork + 3], [4 * narrow, fork + 6], [3 * narrow, Math.max(fork + 8, top - 5)], [4 * narrow, top - 2]], 0.95); thread([[-2.6 * narrow, fork + 1.5], [-1.4 * narrow, top - 2]], 3.2);
  wheel(3.2 * narrow, top + 0.6);
  // further up a pillar: on one side only sparks; on the other a whirl that pulls whoever floats, and a wheel right above it
  const pier = mid * 0.72, bold = rnd() < 0.5 ? 1 : -1, tall = Math.min(10, mid * 0.12); thread([...zigzag(3 * narrow, top + 2.4, pier - 2, 2.8, -narrow as 1 | -1), [-2.6 * bold, pier + 1.5], [-3.6 * bold, pier + tall * 0.55], [-2 * bold, pier + tall]], 1.6);
  rocks.push({ id: id++, x0: -0.65, x1: 0.65, y0: pier, y1: pier + tall }); whirls.push({ id: id++, x: 3 * bold, y: pier + tall * 0.45, r: 1.3 }); wheel(3.1 * bold, pier + tall * 0.45 + 2.9); thread([[2 * bold, pier - 0.5], [3.4 * bold, pier + tall * 0.4]], 1.1);
  thread(zigzag(-2 * bold, pier + tall + 1.5, mid - 1, 2.8, bold), 1.6);

  // ── part 1: logs and pots, the claw, whirls, one more rock, three wheels
  const len = lip - mid, b = zigzag(0, mid + 3, lip - 3, 3, -s0 as 1 | -1), r2 = mid + len * 0.62, off = rnd() < 0.5 ? -1 : 1; rocks.push({ id: id++, x0: off * 1.7 - 0.75, x1: off * 1.7 + 0.75, y0: r2, y1: r2 + 5.5 });
  for (const q of [0.24, 0.52, 0.84]) { const p = nearest(b, mid + len * q); wheel(clamp(p[0], -3.6, 3.6), p[1] + 1); }
  for (const q of [0.4, 0.8]) whirls.push({ id: id++, x: (rnd() < 0.5 ? -1 : 1) * (2 + rnd()), y: mid + len * q, r: 1.3 });
  { const p = nearest(b, mid + len * 0.7), x = p[0] < 0 ? 3 : -3; whirls.push({ id: id++, x, y: p[1], r: 1.3 }); wheel(x * 1.05, p[1] + 3); } // off the way: the pull of the whirl, and the wheel behind it
  thread(b, 1.7);
  const order: readonly (Danger | readonly [Danger, Danger])[] = ['log', 'log', 'claw', 'pot', 'log', ['log', 'claw'], 'pot', 'log', ['claw', 'log'], 'pot', 'log', 'pot', ['log', 'claw'], 'log', 'pot', ['claw', 'pot'], 'log', 'log', 'claw', 'pot'], n = Math.round(order.length / T.every);
  for (let i = 0; i < n; i++) { const o = order[i % order.length], [kind, then] = typeof o === 'string' ? [o] : o; threats.push({ y: mid + 2 + (len - 12) * (i / n) + rnd() * 1.2, kind, then }); }

  // ── the last fall: the great wheel, and three at the cliffs which the crab starts on his way down
  wheel(0, lip + SLIDE.wheel + 1.4, 2, true); wheel(WIDE + 0.5, lip + 4.6, 1.2); wheel(-WIDE - 0.5, lip + 8.1, 1.2); wheel(WIDE + 0.5, lip + 1.5, 1.2);
  return { mid, lip, comes: mid * 0.46, sparks, wheels, rocks, whirls, threats };
}

export interface Hit { len: number; /** a side, or the underside of a rock */ hit: 'x' | 'y' | null }
/** How far a line from (x, y) gets before cliff or rock. */
export function cast(x: number, y: number, degrees: number, len: number, rocks: readonly Rock[]): Hit {
  const a = degrees * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), S = LINE.skin; let best = len, hit: Hit['hit'] = null;
  const span = (p: number, d: number, lo: number, hi: number): [number, number] => (Math.abs(d) < 1e-6 ? (p > lo && p < hi ? [-Infinity, Infinity] : [Infinity, -Infinity]) : d > 0 ? [(lo - p) / d, (hi - p) / d] : [(hi - p) / d, (lo - p) / d]);
  if (Math.abs(dx) > 1e-6) { const w = ((dx > 0 ? WIDE - S : S - WIDE) - x) / dx; if (w < best) { best = Math.max(0, w); hit = 'x'; } }
  for (const r of rocks) {
    const [ax, bx] = span(x, dx, r.x0 - S, r.x1 + S), [ay, by] = span(y, dy, r.y0 - 1.5, r.y1), near = Math.max(ax, ay), far = Math.min(bx, by);
    if (near > far || far < 1e-3 || near >= best) continue; best = Math.max(0, near); hit = ax >= ay ? 'x' : 'y';
  }
  return { len: best, hit };
}
/** Any stroke as a line: -90 < degrees <= 90, 0 = level. A line has two ends: it does not matter which way it was drawn. */
export const lineOf = (degrees: number) => { const d = ((degrees % 180) + 180) % 180; return d > 90 ? d - 180 : d; };
