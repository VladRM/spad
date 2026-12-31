/**
 * The storeys of the tower, each one ring of H units high and BAYS bays round, built once near (`fine`) and once for afar. The same ring stands in many places, turned by a few bays, so no two look alike.
 *   hall     tall arched windows between pilasters, a balcony with lamps and plants, long banners, golden mouths of water, one arch open to the sky
 *   library  cases full of books in deep niches, glowing doors, teal cloths, broader balconies
 *   clock    bronze pipes, great dials of light, plates with rivets; its wheels are turned by shaft-works.ts
 *   smooth   polished stone with tall slits of light, thin rings of gold
 *   crown    the rim of the tower under the open sky: parapet, sun lamps, spires (only in the rise)
 */
import { BAY, BAYS, dice, H, INK, K, Relief, AROUND } from './shaft-kit.ts';

export type Storey = 'hall' | 'library' | 'clock' | 'smooth' | 'crown';
export const STOREYS: readonly Storey[] = ['hall', 'library', 'clock', 'smooth', 'crown'];
/** Bays of a storey from which water falls (before the ring is turned): bay, height of the lip, width. */
export const MOUTHS: Record<Storey, readonly (readonly [number, number, number])[]> = { hall: [[3, 6.1, 2.7], [11, 6.1, 2.7]], library: [[6, 6.1, 2.4]], clock: [], smooth: [], crown: [] };
/** Bays with a lamp at their left edge (before turning): every second. */
export const LAMP = { every: 2, h: 2.12, d: 2.45, r: 0.44 } as const;
const HALL = 'WbWfWoWbWwWfWbWo', LIB = 'BdBbBdfdBdBbBdBd';

/** Balcony round the tower with its rail; `d` how far it comes out. */
function balcony(m: Relief, fine: boolean, d: number, rnd: () => number, plants: number) {
  m.box(0, AROUND, -0.55, 0.12, 0, d - 0.35, INK.mauve, K.SLAB, { round: true, slope: 0.3 }); m.box(0, AROUND, 0.12, 0.5, 0, d, INK.gold, K.GOLD, { round: true, top: INK.pale, topKind: K.FLOOR });
  m.box(0, AROUND, 1.42, 1.64, d - 0.34, d - 0.1, INK.gold, K.GOLD, { round: true, shade: 0 });
  m.bays((i, at) => {
    /* small lights under the balcony, for the way up */ for (const x of fine ? [1.6, 3.14, 4.7] : [3.14]) m.face([at + x - 0.55, -0.57, d - 1.95], [at + x + 0.55, -0.57, d - 1.95], [at + x + 0.55, -0.57, d - 0.85], [at + x - 0.55, -0.57, d - 0.85], [0, -1, 0], INK.mauve, K.SPOT);
    const lamp = i % LAMP.every === 0; m.box(at - 0.27, at + 0.27, 0.5, lamp ? 1.72 : 1.78, d - 0.5, d + 0.04, INK.gold, K.GOLD, { shade: 0, low: false }); if (fine) m.box(at - 0.4, at + 0.4, -1.5, -0.5, 0, d * 0.72, INK.rich, K.GOLD, { slope: 1.1, shade: 0 });
    if (fine) for (let j = 1; j < 6; j++) { const x = at + j * BAY / 6; m.box(x - 0.07, x + 0.07, 0.5, 1.42, d - 0.29, d - 0.15, INK.rich, K.GOLD, { shade: 0, low: false }); }
    if (lamp) { if (fine) m.box(at - 0.38, at + 0.38, 1.72, 1.86, d - 0.6, d + 0.14, INK.gold, K.GOLD, { shade: 0 }); m.ball(at, LAMP.h, LAMP.d - 2.67 + d, LAMP.r, INK.glass, K.LAMP, fine ? 10 : 6, fine ? 6 : 3); }
    if (rnd() < plants) { const x = at + (0.25 + 0.5 * rnd()) * BAY; m.plant(x, 0.75, d - 0.25, 1.25, 2.6, fine ? 46 : 11, rnd); }
  });
}
function pilasters(m: Relief, fine: boolean, h0: number, h1: number, d: number, w: number) {
  m.bays((_, at) => { m.box(at - w / 2, at + w / 2, h0, h1 - 0.7, 0, d, INK.pale, K.SLAB, { low: false }); m.box(at - w / 2 - 0.16, at + w / 2 + 0.16, h1 - 0.7, h1, 0, d + 0.2, INK.gold, K.GOLD, { shade: 0 }); if (fine) { m.box(at - w / 2 - 0.1, at + w / 2 + 0.1, h0, h0 + 0.5, 0, d + 0.14, INK.gold, K.GOLD, { shade: 0 }); m.box(at - w * 0.2, at + w * 0.2, h0 + 1, h1 - 1.2, d, d + 0.08, INK.mauve, K.SLAB, { shade: 0, low: false }); } });
}
function hall(m: Relief, fine: boolean) {
  const r = dice(3), n = fine ? 8 : 4; balcony(m, fine, 2.75, r, 0.5); pilasters(m, fine, 0.5, 8.6, 0.62, 0.95);
  m.box(0, AROUND, 8.6, 8.95, 0, 0.75, INK.mauve, K.SLAB, { round: true }); m.box(0, AROUND, 8.95, 9.3, 0, 1.15, INK.gold, K.GOLD, { round: true });
  m.bays((i, at) => {
    const mid = at + BAY / 2, k = HALL[i];
    if (k === 'o') { m.window(mid, 1.1, 3.3, 6.2, INK.white, K.OUT, { n, gold: 0.3, stone: 0.5, deep: 0.55, spill: 0.9 }); }
    else if (k === 'f') { m.window(mid, 3.6, 2.9, 4.1, INK.dark, K.BRONZE, { n, gold: 0.42, stone: 0.34, deep: 1.25, spill: 0 }); m.box(mid - 2.1, mid + 2.1, 3.1, 3.6, 0, 1.7, INK.gold, K.GOLD, { slope: 0.4 }); }
    else { m.window(mid, k === 'W' ? 1.35 : 2.0, k === 'W' ? 2.75 : 2.3, k === 'W' ? 5.7 : 4.5, INK.amber, K.PANE, { n, gold: 0.26, stone: 0.42 }); if (k === 'b') m.banner(at, 8.3, 1.9, 5.0, i % 4 === 3 ? INK.teal : INK.violet, 1.0, 1.9, fine); if (fine && k === 'W' && r() < 0.5) m.plant(mid, 1.35, 0.85, 1.5, 1.4, 20, r); }
    for (const s of [-1, 1]) m.window(mid + s * 1.35, 9.75, 0.95, 1.55, INK.amber, K.PANE, { n: fine ? 4 : 2, gold: 0.16, stone: fine ? 0.2 : 0, deep: 0.3, sill: false, spill: 0.6 });
  });
  if (fine) m.wall(0, AROUND, -0.6, H, BAY / 5, 1, INK.wall, K.STONE); else m.wall(0, AROUND, 0, H, BAY / 2, 2, INK.wall, K.STONE); return m;
}
function library(m: Relief, fine: boolean) {
  const r = dice(11), n = fine ? 8 : 4; balcony(m, fine, 3.1, r, 0.3); pilasters(m, fine, 0.5, 9.7, 0.95, 0.8); m.box(0, AROUND, 9.7, 10.1, 0, 1.3, INK.gold, K.GOLD, { round: true }); m.box(0, AROUND, 11.2, 11.45, 0, 0.5, INK.mauve, K.SLAB, { round: true });
  m.bays((i, at) => {
    const mid = at + BAY / 2, k = LIB[i];
    if (k === 'd') { m.window(mid, 0.55, 2.7, 6.6, INK.amber, K.PANE, { n, gold: 0.34, stone: 0.5, deep: 0.7, sill: false }); if (fine) { m.box(mid - 0.45, mid + 0.45, 7.5, 8.5, 0.3, 1.0, INK.gold, K.GOLD); m.ball(mid, 8.85, 0.8, 0.34, INK.amber, K.LAMP, 8, 4); } }
    else if (k === 'f') { m.window(mid, 3.6, 2.6, 4.1, INK.dark, K.BRONZE, { n, gold: 0.42, stone: 0.34, deep: 1.25, spill: 0 }); m.box(mid - 1.9, mid + 1.9, 3.1, 3.6, 0, 1.7, INK.gold, K.GOLD, { slope: 0.4 }); }
    else { // a case of books behind a golden frame
      const x = 2.15; m.face([mid - x, 0.8, 0.12], [mid + x, 0.8, 0.12], [mid + x, 8.6, 0.12], [mid - x, 8.6, 0.12], [0, 0, 1], INK.book, K.BOOKS); for (const s of [-1, 1]) m.box(mid + s * x - 0.16, mid + s * x + 0.16, 0.5, 8.75, 0, 0.95, INK.bronze, K.BRONZE, { low: false }); m.box(mid - x - 0.3, mid + x + 0.3, 8.6, 9.1, 0, 1.15, INK.gold, K.GOLD);
      for (let j = 0; j < 5; j++) m.box(mid - x, mid + x, 0.62 + j * 1.6, 0.8 + j * 1.6, 0.1, 0.85, INK.bronze, K.BRONZE, { shade: 0, low: fine }); m.glow(mid, 4.6, x, 3.4, 0.35); if (k === 'b') m.banner(at, 9.3, 1.8, 5.4, INK.teal, 1.35, 2.2, fine);
    }
    if (fine) m.window(mid, 10.25, 3.4, 0.8, INK.amber, K.SLIT, { n: 2, gold: 0.12, stone: 0, deep: 0.25, sill: false, spill: 0.5 });
  });
  if (fine) m.wall(0, AROUND, -0.6, H, BAY / 5, 1, INK.wall, K.STONE); else m.wall(0, AROUND, 0, H, BAY / 2, 2, INK.wall, K.STONE); return m;
}
function clock(m: Relief, fine: boolean) {
  const n = fine ? 20 : 10; m.box(0, AROUND, -0.2, 0.35, 0, 1.5, INK.steel, K.SLAB, { round: true }); m.box(0, AROUND, 0.35, 0.65, 0, 1.75, INK.gold, K.GOLD, { round: true, top: INK.steel, topKind: K.FLOOR }); m.box(0, AROUND, 8.3, 8.6, 0, 0.8, INK.gold, K.GOLD, { round: true }); m.pipe(0, AROUND, 9.9, 9.9, 0.95, 0.34, INK.copper, K.BRONZE, fine ? 8 : 5); m.pipe(0, AROUND, 11.0, 11.0, 0.7, 0.24, INK.steel, K.BRONZE, fine ? 6 : 4);
  m.bays((i, at) => {
    const mid = at + BAY / 2; if (i % 4 === 0) m.dial(mid, 4.5, 2.35, INK.amber, K.DIAL, n + 4, 0.6, 0.42); else if (i % 4 === 2) m.window(mid, 1.5, 2.2, 5.6, INK.amber, K.PANE, { n: fine ? 8 : 4, gold: 0.34, stone: 0.3 });
    else { m.box(mid - 2.1, mid + 2.1, 1.3, 7.7, 0, 0.35, INK.steel, K.SLAB); if (fine) for (const x of [-1.75, 1.75]) for (const h of [1.7, 4.5, 7.3]) m.ball(mid + x, h, 0.36, 0.2, INK.gold, K.GOLD, 6, 3); m.dial(mid, i % 4 === 1 ? 5.4 : 3.6, 1.0, INK.amber, K.DIAL, fine ? 14 : 8, 0.62, 0.26); }
    // pipes stand in twos and threes between the bays
    const three = i % 2 === 0; m.pipe(at, at, -0.2, H + 0.2, 0.75, 0.42, INK.copper, K.BRONZE, fine ? 8 : 5); m.pipe(at - 0.75, at - 0.75, 0, H, 0.5, 0.26, INK.steel, K.BRONZE, fine ? 7 : 4); if (three && fine) m.pipe(at + 0.72, at + 0.72, 0, H, 0.5, 0.22, INK.rich, K.BRONZE, 6);
    for (const h of fine ? [2.6, 6.4] : [4.5]) m.box(at - 0.55, at + 0.55, h, h + 0.5, 0, 1.3, INK.gold, K.GOLD, { shade: 0 }); if (fine && i % 4 === 0) { m.ball(at, 9.9, 1.05, 0.62, INK.gold, K.GOLD, 10, 6); m.ball(at, 9.9, 1.5, 0.3, INK.amber, K.LAMP, 8, 4); }
  });
  if (fine) m.wall(0, AROUND, -0.6, H, BAY / 5, 1, INK.cool, K.STONE); else m.wall(0, AROUND, 0, H, BAY / 2, 2, INK.cool, K.STONE); return m;
}
function smooth(m: Relief, fine: boolean) {
  m.box(0, AROUND, -0.1, 0.32, 0, 0.85, INK.gold, K.GOLD, { round: true }); m.bays((i, at) => { const mid = at + BAY / 2, tall = i % 2 ? 7.4 : 10.4; m.window(mid, (H - tall) / 2 + 0.2, 0.85, tall, INK.amber, K.SLIT, { n: fine ? 4 : 2, gold: 0.2, stone: fine ? 0.24 : 0, deep: 0.36, sill: false, spill: 1 }); m.box(at - 0.5, at + 0.5, 0.32, H, 0, 0.5, INK.mauve, K.SLAB, { low: false }); if (fine) m.box(at - 0.1, at + 0.1, 0.32, H, 0.5, 0.62, INK.gold, K.GOLD, { shade: 0, low: false }); });
  if (fine) m.wall(0, AROUND, -0.6, H, BAY / 4, 2, INK.cool, K.BLOCK); else m.wall(0, AROUND, 0, H, BAY / 2, 4, INK.cool, K.BLOCK); return m;
}
/** The rim: seen from inside and below, against the sky. */
function crown(m: Relief, fine: boolean) {
  const r = dice(5); m.box(0, AROUND, 0, 0.5, 0, 1.6, INK.gold, K.GOLD, { round: true }); m.box(0, AROUND, 4.2, 4.8, -0.6, 1.5, INK.pale, K.SLAB, { round: true }); m.box(0, AROUND, 4.8, 5.2, -0.6, 1.8, INK.gold, K.GOLD, { round: true });
  m.bays((i, at) => { const mid = at + BAY / 2; m.window(mid, 1.0, 2.2, 2.6, INK.amber, K.PANE, { n: fine ? 6 : 3, stone: 0.3 }); m.box(at - 0.6, at + 0.6, 5.2, 7.0, -0.5, 0.7, INK.pale, K.SLAB); m.box(at - 0.75, at + 0.75, 7.0, 7.3, -0.6, 0.9, INK.gold, K.GOLD); if (i % 2) m.ball(at, 8.1, 0.1, 0.8, INK.amber, K.LAMP, 12, 7); else for (const s of [-1, 1]) m.face([at - 0.3, 7.3, 0.1 + s * 0.3], [at + 0.3, 7.3, 0.1 + s * 0.3], [at + 0.03, 9.6, 0.1], [at - 0.03, 9.6, 0.1], [0, 0.2, s], INK.gold, K.GOLD); if (r() < 0.6) m.plant(mid, 5.2, 1.6, 1.6, 2.6, fine ? 40 : 12, r); if (i % 4 === 1) m.banner(at, 4, 1.8, 4.6, INK.violet, 1.2, 1.8, fine); });
  m.wall(0, AROUND, -0.6, 4.4, BAY / 4, 1, INK.wall, K.STONE); return m;
}
const MAKE = { hall, library, clock, smooth, crown };
export function ring(s: Storey, fine: boolean) { return MAKE[s](new Relief(fine ? BAY / 3 : BAY / 1.5), fine); }
export { BAYS };
